"""API routes for MedLedger Smart Share (patient-controlled search, resolve, PDF export & audit)."""
from __future__ import annotations

from datetime import date, datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_patient, get_current_user
from app.models import PatientProfile, User
from app.services import smart_share_service
from app.services.audit import log_audit_event

router = APIRouter(prefix="/smart-share", tags=["MedLedger Smart Share"])


class SmartShareItemRef(BaseModel):
    category: str = Field(min_length=2, max_length=32)
    record_id: str = Field(min_length=8, max_length=64)


class SmartShareResolveRequest(BaseModel):
    items: list[SmartShareItemRef] = Field(default_factory=list, max_length=40)


class SmartShareExportRequest(BaseModel):
    items: list[SmartShareItemRef] = Field(min_length=1, max_length=40)
    language: str = Field(default="en", max_length=8)
    recipient_name: Optional[str] = Field(default=None, max_length=140)
    recipient_hospital: Optional[str] = Field(default=None, max_length=180)
    recipient_email: Optional[str] = Field(default=None, max_length=160)
    recipient_note: Optional[str] = Field(default=None, max_length=600)
    confirmed_by_patient: bool = Field(default=False)


class SmartShareAuditRequest(BaseModel):
    channel: str = Field(default="native_share", max_length=40)
    record_count: int = Field(default=0, ge=0, le=100)
    outcome: str = Field(default="initiated", max_length=32)


@router.get("/search")
def smart_share_search(
    q: str = Query(default="", max_length=300),
    category: Optional[str] = Query(default=None, max_length=32),
    hospital: Optional[str] = Query(default=None, max_length=200),
    specialty: Optional[str] = Query(default=None, max_length=100),
    date_from: Optional[date] = Query(default=None),
    date_to: Optional[date] = Query(default=None),
    patient: PatientProfile = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    """Search ONLY the authenticated patient's records. Returns empty when no query/filter is given."""
    return smart_share_service.search_shareable_records(
        db,
        patient=patient,
        query=q,
        category=category,
        hospital=hospital,
        specialty=specialty,
        date_from=date_from,
        date_to=date_to,
        limit=30,
    )


@router.post("/resolve-records")
def resolve_smart_share_records(
    payload: SmartShareResolveRequest,
    patient: PatientProfile = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    """Validate ownership and hydrate records handed off from Nexa AI."""
    try:
        records = smart_share_service.resolve_selected_records(
            db,
            patient=patient,
            items=[it.model_dump() for it in payload.items],
        )
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    return {"records": records}


@router.post("/export-pdf")
def export_smart_share_pdf(
    payload: SmartShareExportRequest,
    patient: PatientProfile = Depends(get_current_patient),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Generate an authenticated, patient-confirmed medical summary PDF in memory (never public)."""
    if not payload.confirmed_by_patient:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please confirm the selected records before generating the PDF.",
        )
    try:
        records = smart_share_service.resolve_selected_records(
            db,
            patient=patient,
            items=[it.model_dump() for it in payload.items],
        )
        pdf_bytes = smart_share_service.generate_summary_pdf(
            patient=patient,
            user=user,
            records=records,
            language="bn" if payload.language == "bn" else "en",
            recipient_name=(payload.recipient_name or "").strip() or None,
            recipient_hospital=(payload.recipient_hospital or "").strip() or None,
            recipient_email=(payload.recipient_email or "").strip() or None,
            recipient_note=(payload.recipient_note or "").strip() or None,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    # Minimal non-PHI audit event (record count & categories only — zero PDF bytes or medical values!)
    categories = sorted({r["category"] for r in records})
    log_audit_event(
        db,
        actor_user_id=user.id,
        actor_role=user.role,
        event_type="smart_share_pdf_export",
        target_type="patient_summary_pdf",
        target_id=patient.medledger_patient_code,
        patient_id=patient.id,
        summary=f"Patient exported Smart Share PDF containing {len(records)} selected record(s).",
        metadata={"record_count": len(records), "categories": categories},
    )
    db.commit()

    ts = datetime.now().strftime("%Y-%m-%d_%H%M%S")
    filename = f"MedLedger_Medical_Summary_{ts}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store, max-age=0",
            "X-Smart-Share-Filename": filename,
            "Access-Control-Expose-Headers": "Content-Disposition, X-Smart-Share-Filename",
        },
    )


@router.post("/log-share-attempt")
def log_share_attempt(
    payload: SmartShareAuditRequest,
    patient: PatientProfile = Depends(get_current_patient),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Record a minimal non-PHI audit event when the patient opens or cancels a share action."""
    safe_outcome = payload.outcome if payload.outcome in ("initiated", "cancelled", "downloaded", "printed", "fallback") else "initiated"
    log_audit_event(
        db,
        actor_user_id=user.id,
        actor_role=user.role,
        event_type="smart_share_action",
        target_type="smart_share",
        target_id=patient.medledger_patient_code,
        patient_id=patient.id,
        summary=f"Patient Smart Share action ({payload.channel}: {safe_outcome}, {payload.record_count} record(s)).",
        metadata={"channel": payload.channel, "outcome": safe_outcome, "record_count": payload.record_count},
    )
    db.commit()
    return {"logged": True, "outcome": safe_outcome}
