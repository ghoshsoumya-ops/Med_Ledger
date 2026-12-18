from typing import Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, verify_active_doctor_consent
from app.models import DoctorProfile, PatientProfile, User
from app.schemas.all import CheckAllergyRequest, CheckInvestigationRequest
from app.services import clinical_engine

router = APIRouter(prefix="/clinical", tags=["Clinical Safety Engine"])


def _resolve_patient_id_for_read(
    db: Session, user: User, patient_id: Optional[uuid.UUID]
) -> uuid.UUID:
    if user.role == "patient":
        p = db.query(PatientProfile).filter(PatientProfile.user_id == user.id, PatientProfile.deleted_at.is_(None)).first()
        if not p:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found.")
        return p.id
    if user.role == "doctor":
        if not patient_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="patient_id is required.")
        doc = db.query(DoctorProfile).filter(DoctorProfile.user_id == user.id).first()
        if not doc or doc.verification_status != "verified":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Verified doctor required.")
        verify_active_doctor_consent(db, doc, patient_id)
        return patient_id
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized.")


@router.post("/check-allergy")
def check_allergy(
    payload: CheckAllergyRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pid = _resolve_patient_id_for_read(db, user, payload.patient_id)
    return clinical_engine.check_allergy_for_medicine(
        db, patient_id=pid, proposed_medicine=payload.proposed_medicine
    )


@router.post("/check-investigation")
def check_investigation(
    payload: CheckInvestigationRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pid = _resolve_patient_id_for_read(db, user, payload.patient_id)
    return clinical_engine.check_repeated_investigation(
        db,
        patient_id=pid,
        test_name=payload.test_name,
        lookback_days=payload.lookback_days,
    )


@router.get("/discrepancies")
def get_discrepancies(
    patient_id: Optional[uuid.UUID] = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pid = _resolve_patient_id_for_read(db, user, patient_id)
    findings = clinical_engine.detect_discrepancies_and_conflicts(db, patient_id=pid)
    return {"patient_id": str(pid), "findings": findings}
