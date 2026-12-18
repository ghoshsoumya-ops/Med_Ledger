from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_patient, get_current_user, verify_active_doctor_consent
from app.models import (
    Allergy,
    AudioRecord,
    ConsentGrant,
    ConsentRequest,
    Consultation,
    Diagnosis,
    DoctorProfile,
    Document,
    DocumentExtraction,
    EmergencyProfile,
    Followup,
    Investigation,
    InvestigationResult,
    MedicationEvent,
    Medicine,
    PatientProfile,
    TreatmentOutcome,
    User,
)
from app.schemas.all import ForgetMeRequest, MemoryCorrectRequest, MemoryRecallRequest
from app.services import memory, supabase_service
from app.services.audit import log_audit_event

router = APIRouter(prefix="/memory", tags=["Geniffy Memory"])


def _resolve_memory_patient(
    db: Session, user: User, patient_id: Optional[uuid.UUID]
) -> PatientProfile:
    if user.role == "patient":
        p = (
            db.query(PatientProfile)
            .filter(PatientProfile.user_id == user.id, PatientProfile.deleted_at.is_(None))
            .first()
        )
        if not p:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found.")
        return p
    if user.role == "doctor":
        if not patient_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="patient_id is required.")
        doc = db.query(DoctorProfile).filter(DoctorProfile.user_id == user.id).first()
        if not doc or doc.verification_status != "verified":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Verified doctor required.")
        p = (
            db.query(PatientProfile)
            .filter(PatientProfile.id == patient_id, PatientProfile.deleted_at.is_(None))
            .first()
        )
        if not p:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found.")
        verify_active_doctor_consent(db, doc, p.id)
        return p
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")


@router.post("/recall")
def recall_memory(
    payload: MemoryRecallRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    patient = _resolve_memory_patient(db, user, payload.patient_id)
    return memory.recall(db, patient_id=patient.id, query=payload.query, limit=payload.limit)


@router.get("/context")
def get_memory_context(
    cue: str = Query(min_length=1),
    patient_id: Optional[uuid.UUID] = Query(default=None),
    limit: int = Query(default=12, ge=1, le=50),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    patient = _resolve_memory_patient(db, user, patient_id)
    return memory.get_context(db, patient_id=patient.id, cue=cue, limit=limit)


@router.post("/correct")
def correct_memory(
    payload: MemoryCorrectRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    patient = _resolve_memory_patient(db, user, payload.patient_id)
    res = memory.correct_memory(
        db,
        patient_id=patient.id,
        original_record_id=payload.original_record_id,
        geniffy_memory_id=payload.geniffy_memory_id,
        corrected_text=payload.corrected_text,
        correction_reason=payload.correction_reason,
        actor_name=user.full_name,
        actor_role=user.role,
    )
    log_audit_event(
        db,
        actor_user_id=user.id,
        actor_role=user.role,
        event_type="memory_corrected",
        target_type="memory_record",
        target_id=res["record_id"],
        patient_id=patient.id,
        summary=f"Memory correction recorded by {user.role} ({user.full_name}).",
    )
    db.commit()
    return res


@router.delete("/forget")
def forget_me(
    payload: ForgetMeRequest,
    patient: PatientProfile = Depends(get_current_patient),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Patient-initiated Forget Me: revokes consents, deletes Geniffy space, removes files & medical records."""
    if payload.confirmation_phrase.strip().upper() != "FORGET MY MEDICAL MEMORY":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please type 'FORGET MY MEDICAL MEMORY' to confirm complete deletion.",
        )

    # 1. Delete Geniffy space first — report honest failure if live Geniffy fails
    geniffy_res = memory.forget_memory(db, patient_id=patient.id)
    if not geniffy_res.get("geniffy_deleted"):
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to delete Geniffy memory space: {geniffy_res.get('error')}. Database records were not erased.",
        )

    # 2. Revoke active consent grants & requests
    now = datetime.now(timezone.utc)
    for grant in db.query(ConsentGrant).filter(ConsentGrant.patient_id == patient.id).all():
        grant.status = "revoked"
        grant.revoked_at = now
        db.add(grant)
    for req in db.query(ConsentRequest).filter(ConsentRequest.patient_id == patient.id, ConsentRequest.status == "pending").all():
        req.status = "rejected"
        req.responded_at = now
        db.add(req)

    # 3. Delete uploaded document & audio files from storage
    files_deleted = 0
    file_errors: list[str] = []
    for doc in db.query(Document).filter(Document.patient_id == patient.id).all():
        try:
            if doc.storage_backend == "supabase":
                if supabase_service.delete_private_file(doc.storage_path):
                    files_deleted += 1
                else:
                    file_errors.append(f"Supabase Document {doc.id}: delete failed")
            else:
                p = Path(doc.storage_path)
                if p.exists():
                    p.unlink()
                files_deleted += 1
        except OSError as exc:
            file_errors.append(f"Document {doc.id}: {exc}")

    for aud in db.query(AudioRecord).filter(AudioRecord.patient_id == patient.id).all():
        try:
            if aud.storage_backend == "supabase":
                if supabase_service.delete_private_file(aud.storage_path):
                    files_deleted += 1
                else:
                    file_errors.append(f"Supabase Audio {aud.id}: delete failed")
            else:
                p = Path(aud.storage_path)
                if p.exists():
                    p.unlink()
                files_deleted += 1
        except OSError as exc:
            file_errors.append(f"Audio {aud.id}: {exc}")

    # 4. Delete structured clinical records from PostgreSQL
    for model_cls in (
        InvestigationResult,
        Investigation,
        MedicationEvent,
        TreatmentOutcome,
        Medicine,
        Diagnosis,
        Allergy,
        Followup,
        Consultation,
        DocumentExtraction,
        Document,
        AudioRecord,
        EmergencyProfile,
    ):
        db.query(model_cls).filter(model_cls.patient_id == patient.id).delete(synchronize_session=False)

    # 5. Anonymize patient profile & deactivate user while preserving audit trail
    patient.is_anonymized = True
    patient.deleted_at = now
    patient.address = None
    patient.emergency_contact_name = None
    patient.emergency_contact_phone = None
    patient.blood_group = None
    patient.blood_group_confirmed = False
    user.is_active = False
    user.full_name = "Erased Patient"
    user.phone = None
    db.add(patient)
    db.add(user)

    log_audit_event(
        db,
        actor_user_id=user.id,
        actor_role="patient",
        event_type="patient_forget_me_completed",
        patient_id=patient.id,
        summary="Patient executed Forget Me: Geniffy space deleted, consents revoked, clinical records and files purged.",
        metadata={"file_errors": file_errors, "geniffy_mode": geniffy_res["mode"]},
    )
    db.commit()

    return {
        "deleted": len(file_errors) == 0,
        "partial_errors": file_errors,
        "geniffy": geniffy_res,
        "files_deleted": files_deleted,
        "consents_revoked": True,
        "account_deactivated": True,
    }
