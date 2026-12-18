from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, verify_active_doctor_consent
from app.models import DoctorProfile, PatientProfile, User
from app.schemas.all import BriefingRequest
from app.services import briefing as briefing_service
from app.services.audit import log_access

router = APIRouter(tags=["Medical Briefing"])


@router.post("/briefing")
def generate_briefing(
    payload: BriefingRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if user.role == "patient":
        patient = (
            db.query(PatientProfile)
            .filter(PatientProfile.user_id == user.id, PatientProfile.deleted_at.is_(None))
            .first()
        )
        if not patient:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found.")
        patient_user = user
        log_access(
            db,
            patient_id=patient.id,
            actor_user_id=user.id,
            actor_name=user.full_name,
            actor_role="patient",
            reason_for_access=f"Patient briefing preview: {payload.reason_for_consultation}",
            categories_accessed=["briefing"],
            consent_status="self_access",
            endpoint="/briefing",
        )
    elif user.role == "doctor":
        if not payload.patient_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="patient_id is required.")
        doctor = db.query(DoctorProfile).filter(DoctorProfile.user_id == user.id).first()
        if not doctor or doctor.verification_status != "verified":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Verified doctor required.")
        patient = (
            db.query(PatientProfile)
            .filter(PatientProfile.id == payload.patient_id, PatientProfile.deleted_at.is_(None))
            .first()
        )
        if not patient:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found.")

        grant = verify_active_doctor_consent(db, doctor, patient.id)
        patient_user = db.query(User).filter(User.id == patient.user_id).first() or user
        log_access(
            db,
            patient_id=patient.id,
            doctor_id=doctor.id,
            actor_user_id=user.id,
            actor_name=user.full_name,
            actor_role="doctor",
            hospital_name=doctor.hospital_name,
            reason_for_access=payload.reason_for_consultation,
            categories_accessed=grant.allowed_categories,
            consent_grant_id=grant.id,
            consent_status="granted",
            endpoint="/briefing",
        )
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Role not permitted to generate patient briefing.")

    db.commit()
    return briefing_service.build_medical_briefing(
        db,
        patient=patient,
        patient_user=patient_user,
        reason_for_consultation=payload.reason_for_consultation,
    )
