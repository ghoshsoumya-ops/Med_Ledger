import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_access_token
from app.models import ConsentGrant, DoctorProfile, PatientProfile, User

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided.",
        )

    payload = decode_access_token(credentials.credentials)
    if not payload or "sub" not in payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        )

    try:
        user_id = uuid.UUID(str(payload["sub"]))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token subject.") from exc

    user = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user account not found or inactive.",
        )
    return user


def require_roles(*roles: str):
    def _checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{user.role}' is not authorized for this resource.",
            )
        return user

    return _checker


def get_current_patient(
    user: User = Depends(require_roles("patient")),
    db: Session = Depends(get_db),
) -> PatientProfile:
    profile = (
        db.query(PatientProfile)
        .filter(PatientProfile.user_id == user.id, PatientProfile.deleted_at.is_(None))
        .first()
    )
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found.")
    return profile


def get_current_doctor(
    user: User = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
) -> DoctorProfile:
    profile = db.query(DoctorProfile).filter(DoctorProfile.user_id == user.id).first()
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found.")
    return profile


def get_verified_doctor(
    doctor: DoctorProfile = Depends(get_current_doctor),
) -> DoctorProfile:
    if doctor.verification_status != "verified":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Doctor account is pending admin verification and cannot access patient records.",
        )
    return doctor


def verify_active_doctor_consent(
    db: Session,
    doctor: DoctorProfile,
    patient_id: uuid.UUID,
    required_category: Optional[str] = None,
) -> ConsentGrant:
    now = datetime.now(timezone.utc)
    grants = (
        db.query(ConsentGrant)
        .filter(
            ConsentGrant.patient_id == patient_id,
            ConsentGrant.doctor_id == doctor.id,
            ConsentGrant.status == "active",
        )
        .order_by(ConsentGrant.granted_at.desc())
        .all()
    )

    for grant in grants:
        expires_at = grant.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at <= now:
            grant.status = "expired"
            db.add(grant)
            continue
        if required_category and grant.allowed_categories:
            if "all" not in grant.allowed_categories and required_category not in grant.allowed_categories:
                continue
        db.commit()
        return grant

    db.commit()
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="No active patient consent grant found for this doctor.",
    )
