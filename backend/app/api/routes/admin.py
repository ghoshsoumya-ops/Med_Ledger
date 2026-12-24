from datetime import datetime, timezone
from pathlib import Path
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.dependencies.auth import require_roles
from app.models import AccessLog, AuditEvent, ConsentGrant, DoctorProfile, PatientProfile, User
from app.schemas.all import DoctorVerifyRequest
from app.services import gemini_service, memory, supabase_service
from app.services.audit import create_notification, log_audit_event
from app.services.seed import seed_synthetic_demo

router = APIRouter(prefix="/admin", tags=["Administration"])


@router.get("/overview")
def get_admin_overview(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return {
        "patients_count": db.query(PatientProfile).filter(PatientProfile.deleted_at.is_(None)).count(),
        "doctors_total": db.query(DoctorProfile).count(),
        "doctors_pending": db.query(DoctorProfile).filter(DoctorProfile.verification_status == "pending").count(),
        "doctors_verified": db.query(DoctorProfile).filter(DoctorProfile.verification_status == "verified").count(),
        "active_consent_grants": db.query(ConsentGrant).filter(ConsentGrant.status == "active").count(),
        "denied_access_attempts": db.query(AccessLog).filter(AccessLog.consent_status == "denied").count(),
    }


@router.get("/doctors")
def list_doctors_for_admin(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(DoctorProfile, User)
        .join(User, DoctorProfile.user_id == User.id)
        .order_by(DoctorProfile.created_at.desc())
        .all()
    )
    return [
        {
            "id": str(doc.id),
            "full_name": u.full_name,
            "email": u.email,
            "phone": u.phone,
            "hospital_name": doc.hospital_name,
            "state": getattr(doc, "state", None),
            "district": getattr(doc, "district", None),
            "speciality": doc.speciality,
            "medical_registration_number": doc.medical_registration_number,
            "verification_status": doc.verification_status,
            "verification_notes": doc.verification_notes,
            "has_evidence": bool(getattr(doc, "evidence_storage_path", None)),
            "evidence_file_name": getattr(doc, "evidence_file_name", None),
            "verified_at": doc.verified_at.isoformat() if doc.verified_at else None,
            "created_at": doc.created_at.isoformat(),
        }
        for doc, u in rows
    ]


@router.get("/doctors/{doctor_id}/evidence")
def admin_view_doctor_evidence(
    doctor_id: uuid.UUID,
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    """Return a short-lived signed URL (or authenticated bytes) for doctor verification evidence. Admin only."""
    doc = db.query(DoctorProfile).filter(DoctorProfile.id == doctor_id).first()
    if not doc or not getattr(doc, "evidence_storage_path", None):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No verification evidence uploaded.")

    log_audit_event(
        db,
        actor_user_id=admin.id,
        actor_role="admin",
        event_type="doctor_evidence_viewed",
        target_type="doctor_profile",
        target_id=str(doc.id),
        summary=f"Admin inspected verification evidence for registration {doc.medical_registration_number}.",
    )
    db.commit()

    if doc.evidence_storage_backend == "supabase":
        signed_url = supabase_service.create_signed_download_url(doc.evidence_storage_path, expires_in=300)
        if signed_url:
            return {
                "mode": "signed",
                "url": signed_url,
                "file_name": doc.evidence_file_name,
                "mime_type": doc.evidence_mime_type,
                "expires_in": 300,
            }
    local_path = Path(doc.evidence_storage_path)
    if local_path.exists():
        return Response(
            content=local_path.read_bytes(),
            media_type=doc.evidence_mime_type or "application/octet-stream",
            headers={"Content-Disposition": f'inline; filename="{doc.evidence_file_name or "evidence"}"'},
        )
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence file not found in storage.")


@router.post("/doctors/{doctor_id}/verify")
def admin_verify_doctor(
    doctor_id: uuid.UUID,
    payload: DoctorVerifyRequest,
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    doc = db.query(DoctorProfile).filter(DoctorProfile.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found.")
    doc.verification_status = payload.status
    doc.verification_notes = payload.notes
    doc.verified_by_admin_id = admin.id
    doc.verified_at = datetime.now(timezone.utc) if payload.status == "verified" else None
    db.add(doc)

    create_notification(
        db,
        user_id=doc.user_id,
        notification_type="doctor_verification",
        title_en=f"Doctor verification status: {payload.status}",
        title_bn=f"ডাক্তার যাচাইকরণের অবস্থা: {payload.status}",
        message_en=payload.notes or f"Your verification status was updated to {payload.status}.",
        message_bn=payload.notes or f"আপনার যাচাইকরণ অবস্থা {payload.status} করা হয়েছে।",
        link_path="/doctor",
    )
    log_audit_event(
        db,
        actor_user_id=admin.id,
        actor_role="admin",
        event_type="doctor_verification_updated",
        target_type="doctor_profile",
        target_id=str(doc.id),
        summary=f"Admin set doctor {doc.medical_registration_number} to {payload.status}.",
    )
    db.commit()
    return {"id": str(doc.id), "verification_status": doc.verification_status}


@router.get("/audit-logs")
def get_admin_audit_overview(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    """Admins can audit access & suspicious attempts without reading clinical details."""
    access_rows = db.query(AccessLog).order_by(AccessLog.accessed_at.desc()).limit(100).all()
    audit_rows = db.query(AuditEvent).order_by(AuditEvent.created_at.desc()).limit(100).all()
    return {
        "access_logs": [
            {
                "id": str(a.id),
                "actor_name": a.actor_name,
                "actor_role": a.actor_role,
                "hospital_name": a.hospital_name,
                "consent_status": a.consent_status,
                "endpoint": a.endpoint,
                "accessed_at": a.accessed_at.isoformat(),
                "suspicious": a.consent_status == "denied",
            }
            for a in access_rows
        ],
        "audit_events": [
            {
                "id": str(ev.id),
                "actor_role": ev.actor_role,
                "event_type": ev.event_type,
                "summary": ev.summary,
                "created_at": ev.created_at.isoformat(),
            }
            for ev in audit_rows
        ],
    }


@router.post("/demo/seed")
def admin_seed_demo(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return seed_synthetic_demo(db, sync_memory=True)


@router.get("/health")
@router.get("/integrations/status")
def get_system_health(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    db_ok = True
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    geniffy_status = memory.check_geniffy_connection()
    gemini_status = gemini_service.check_gemini_connection()
    supabase_status = supabase_service.check_supabase_connection()

    app_mode = "LIVE" if geniffy_status["status"] == "Connected" else "MOCK"
    return {
        "status": "healthy" if db_ok else "degraded",
        "application_mode": app_mode,
        "database_connected": db_ok,
        "database_dialect": db.bind.dialect.name if db.bind else "unknown",
        "geniffy_mode": "live" if geniffy_status["status"] == "Connected" else ("error" if geniffy_status["status"] == "Error" else "mock"),
        "gemini_mode": "live" if gemini_status["status"] == "Connected" else ("error" if gemini_status["status"] == "Error" else "fallback"),
        "storage_backend": "supabase" if supabase_status["storage_ok"] else "local",
        "integrations": {
            "geniffy": geniffy_status,
            "gemini": gemini_status,
            "supabase": supabase_status,
        },
    }
