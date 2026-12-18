from datetime import datetime, timezone
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import (
    get_current_doctor,
    get_current_user,
    get_verified_doctor,
    require_roles,
    verify_active_doctor_consent,
)
from app.models import (
    AccessLog,
    Allergy,
    ConsentGrant,
    Consultation,
    DoctorProfile,
    Document,
    Followup,
    Investigation,
    Medicine,
    PatientProfile,
    TreatmentOutcome,
    User,
)
from app.schemas.all import DoctorVerifyRequest
from app.services import clinical_engine
from app.services.audit import create_notification, log_access, log_audit_event
from app.api.routes.patients import build_chronological_journey

router = APIRouter(prefix="/doctors", tags=["Doctors"])


@router.get("/me")
def get_doctor_me(
    doctor: DoctorProfile = Depends(get_current_doctor),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    recent_logs = (
        db.query(AccessLog)
        .filter(AccessLog.doctor_id == doctor.id, AccessLog.consent_status == "granted")
        .order_by(AccessLog.accessed_at.desc())
        .limit(10)
        .all()
    )
    active_grants = (
        db.query(ConsentGrant)
        .filter(ConsentGrant.doctor_id == doctor.id, ConsentGrant.status == "active")
        .all()
    )
    return {
        "id": str(doctor.id),
        "user_id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "preferred_language": user.preferred_language,
        "hospital_name": doctor.hospital_name,
        "speciality": doctor.speciality,
        "medical_registration_number": doctor.medical_registration_number,
        "verification_status": doctor.verification_status,
        "verified_at": doctor.verified_at.isoformat() if doctor.verified_at else None,
        "active_consent_count": len(active_grants),
        "recent_consultations": [
            {
                "id": str(l.id),
                "patient_id": str(l.patient_id),
                "reason_for_access": l.reason_for_access,
                "accessed_at": l.accessed_at.isoformat(),
            }
            for l in recent_logs
        ],
    }


@router.get("/patients/search")
def search_patients_for_consent(
    q: str = Query(min_length=2),
    doctor: DoctorProfile = Depends(get_verified_doctor),
    db: Session = Depends(get_db),
):
    """Search patients by patient code or name solely to initiate a consent request (no medical data returned)."""
    term = q.strip().lower()
    rows = (
        db.query(PatientProfile, User)
        .join(User, PatientProfile.user_id == User.id)
        .filter(PatientProfile.deleted_at.is_(None), User.is_active.is_(True))
        .all()
    )
    results = []
    now = datetime.now(timezone.utc)
    for p, u in rows:
        if term in p.medledger_patient_code.lower() or term in u.full_name.lower() or term in u.email.lower():
            active_grant = (
                db.query(ConsentGrant)
                .filter(
                    ConsentGrant.patient_id == p.id,
                    ConsentGrant.doctor_id == doctor.id,
                    ConsentGrant.status == "active",
                    ConsentGrant.expires_at > now,
                )
                .first()
            )
            results.append(
                {
                    "patient_id": str(p.id),
                    "medledger_patient_code": p.medledger_patient_code,
                    "full_name": u.full_name,
                    "district": p.district,
                    "has_active_consent": active_grant is not None,
                }
            )
    return results


@router.get("/patients/{patient_id}/workspace")
def get_doctor_patient_workspace(
    patient_id: uuid.UUID,
    doctor: DoctorProfile = Depends(get_verified_doctor),
    doctor_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    patient = (
        db.query(PatientProfile)
        .filter(PatientProfile.id == patient_id, PatientProfile.deleted_at.is_(None))
        .first()
    )
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found.")
    patient_user = db.query(User).filter(User.id == patient.user_id).first()

    try:
        grant = verify_active_doctor_consent(db, doctor, patient.id)
    except HTTPException:
        log_access(
            db,
            patient_id=patient.id,
            doctor_id=doctor.id,
            actor_user_id=doctor_user.id,
            actor_name=doctor_user.full_name,
            actor_role="doctor",
            hospital_name=doctor.hospital_name,
            reason_for_access="Attempted workspace access without active consent",
            categories_accessed=[],
            consent_status="denied",
            endpoint=f"/doctors/patients/{patient.id}/workspace",
        )
        db.commit()
        raise

    log_access(
        db,
        patient_id=patient.id,
        doctor_id=doctor.id,
        actor_user_id=doctor_user.id,
        actor_name=doctor_user.full_name,
        actor_role="doctor",
        hospital_name=doctor.hospital_name,
        reason_for_access=grant.reason_for_access,
        categories_accessed=grant.allowed_categories,
        consent_grant_id=grant.id,
        consent_status="granted",
        endpoint=f"/doctors/patients/{patient.id}/workspace",
    )
    db.commit()

    allergies = db.query(Allergy).filter(Allergy.patient_id == patient.id).order_by(Allergy.recorded_date.desc()).all()
    medicines = db.query(Medicine).filter(Medicine.patient_id == patient.id).order_by(Medicine.prescribed_date.desc()).all()
    investigations = db.query(Investigation).filter(Investigation.patient_id == patient.id).order_by(Investigation.ordered_date.desc()).all()
    outcomes = db.query(TreatmentOutcome).filter(TreatmentOutcome.patient_id == patient.id).order_by(TreatmentOutcome.recorded_date.desc()).all()
    followups = db.query(Followup).filter(Followup.patient_id == patient.id).order_by(Followup.due_date.asc()).all()
    docs = db.query(Document).filter(Document.patient_id == patient.id).order_by(Document.created_at.desc()).all()
    journey = build_chronological_journey(db, patient_id=patient.id)
    conflicts = clinical_engine.detect_discrepancies_and_conflicts(db, patient_id=patient.id)

    return {
        "patient": {
            "id": str(patient.id),
            "full_name": patient_user.full_name if patient_user else "Patient",
            "medledger_patient_code": patient.medledger_patient_code,
            "gender": patient.gender,
            "blood_group": patient.blood_group,
            "blood_group_confirmed": patient.blood_group_confirmed,
            "district": patient.district,
        },
        "consent_grant": {
            "id": str(grant.id),
            "reason_for_access": grant.reason_for_access,
            "allowed_categories": grant.allowed_categories,
            "expires_at": grant.expires_at.isoformat(),
        },
        "journey": journey,
        "allergies": [
            {
                "id": str(a.id),
                "allergen": a.allergen,
                "reaction": a.reaction,
                "severity": a.severity,
                "recorded_date": a.recorded_date.isoformat(),
                "source_type": a.source_type,
                "author_name": a.author_name,
                "verification_status": a.verification_status,
            }
            for a in allergies
        ],
        "medicines": [
            {
                "id": str(m.id),
                "name": m.name,
                "dosage": m.dosage,
                "frequency": m.frequency,
                "duration": m.duration,
                "prescribed_date": m.prescribed_date.isoformat(),
                "prescribing_doctor": m.prescribing_doctor,
                "hospital_name": m.hospital_name,
                "status": m.status,
                "side_effects": m.side_effects,
                "patient_response": m.patient_response,
                "doctor_outcome": m.doctor_outcome,
                "source_type": m.source_type,
                "verification_status": m.verification_status,
            }
            for m in medicines
        ],
        "investigations": [
            {
                "id": str(inv.id),
                "test_name": inv.test_name,
                "ordered_date": inv.ordered_date.isoformat(),
                "hospital_or_lab": inv.hospital_or_lab,
                "status": inv.status,
                "results": [
                    {
                        "parameter_name": r.parameter_name,
                        "result_value": r.result_value,
                        "unit": r.unit,
                        "reference_range": r.reference_range,
                        "abnormal_flag": r.abnormal_flag,
                    }
                    for r in inv.results
                ],
            }
            for inv in investigations
        ],
        "treatment_outcomes": [
            {
                "id": str(o.id),
                "treatment_name": o.treatment_name,
                "outcome_status": o.outcome_status,
                "side_effects": o.side_effects,
                "patient_feedback": o.patient_feedback,
                "doctor_notes": o.doctor_notes,
                "recorded_date": o.recorded_date.isoformat(),
            }
            for o in outcomes
        ],
        "followups": [
            {
                "id": str(f.id),
                "title": f.title,
                "due_date": f.due_date.isoformat(),
                "hospital_name": f.hospital_name,
                "instructions": f.instructions,
                "status": f.status,
            }
            for f in followups
        ],
        "documents": [
            {
                "id": str(d.id),
                "file_name": d.file_name,
                "document_type": d.document_type,
                "extraction_status": d.extraction_status,
                "created_at": d.created_at.isoformat(),
            }
            for d in docs
        ],
        "conflicts": conflicts,
    }


@router.get("/access-history")
def get_doctor_access_history(
    doctor: DoctorProfile = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    logs = (
        db.query(AccessLog)
        .filter(AccessLog.doctor_id == doctor.id)
        .order_by(AccessLog.accessed_at.desc())
        .limit(100)
        .all()
    )
    return [
        {
            "id": str(l.id),
            "patient_id": str(l.patient_id),
            "reason_for_access": l.reason_for_access,
            "categories_accessed": l.categories_accessed,
            "consent_status": l.consent_status,
            "endpoint": l.endpoint,
            "accessed_at": l.accessed_at.isoformat(),
        }
        for l in logs
    ]


@router.post("/verify")
def verify_doctor(
    payload: DoctorVerifyRequest,
    admin_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    doc = db.query(DoctorProfile).filter(DoctorProfile.id == payload.doctor_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found.")
    doc.verification_status = payload.status
    doc.verification_notes = payload.notes
    doc.verified_by_admin_id = admin_user.id
    doc.verified_at = datetime.now(timezone.utc) if payload.status == "verified" else None
    db.add(doc)

    create_notification(
        db,
        user_id=doc.user_id,
        notification_type="doctor_verification",
        title_en=f"Doctor verification updated: {payload.status}",
        title_bn=f"ডাক্তার যাচাইকরণের অবস্থা: {payload.status}",
        message_en=payload.notes or f"Your MedLedger verification status is now {payload.status}.",
        message_bn=payload.notes or f"আপনার MedLedger যাচাইকরণ অবস্থা এখন {payload.status}।",
        link_path="/doctor",
    )
    log_audit_event(
        db,
        actor_user_id=admin_user.id,
        actor_role="admin",
        event_type="doctor_verification_updated",
        target_type="doctor_profile",
        target_id=str(doc.id),
        summary=f"Admin set doctor {doc.medical_registration_number} status to {payload.status}.",
    )
    db.commit()
    return {"doctor_id": str(doc.id), "verification_status": doc.verification_status}
