from datetime import datetime, timedelta, timezone
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import create_access_token, generate_secure_token, hash_password, hash_token, verify_password
from app.dependencies.auth import get_current_user
from app.models import DoctorProfile, EmergencyProfile, Hospital, PatientProfile, User
from app.schemas.all import (
    DoctorRegisterRequest,
    LoginRequest,
    PasswordResetConfirm,
    PasswordResetRequest,
    PatientRegisterRequest,
    PreferencesUpdate,
)
from app.services import memory
from app.services.audit import log_audit_event

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _serialize_user_session(user: User, db: Session) -> dict:
    data: dict = {
        "id": str(user.id),
        "email": user.email,
        "phone": user.phone,
        "role": user.role,
        "full_name": user.full_name,
        "preferred_language": user.preferred_language,
    }
    if user.role == "patient":
        profile = db.query(PatientProfile).filter(PatientProfile.user_id == user.id).first()
        if profile:
            data["patient_profile"] = {
                "id": str(profile.id),
                "medledger_patient_code": profile.medledger_patient_code,
                "district": profile.district,
                "blood_group": profile.blood_group,
                "blood_group_confirmed": profile.blood_group_confirmed,
                "geniffy_space_id": profile.geniffy_space_id,
            }
    elif user.role == "doctor":
        doc = db.query(DoctorProfile).filter(DoctorProfile.user_id == user.id).first()
        if doc:
            data["doctor_profile"] = {
                "id": str(doc.id),
                "hospital_name": doc.hospital_name,
                "speciality": doc.speciality,
                "medical_registration_number": doc.medical_registration_number,
                "verification_status": doc.verification_status,
            }
    return data


@router.post("/patient/register", status_code=status.HTTP_201_CREATED)
def register_patient(payload: PatientRegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == payload.email.lower()).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")

    user = User(
        email=payload.email.lower(),
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role="patient",
        full_name=payload.full_name.strip(),
        preferred_language=payload.preferred_language if payload.preferred_language in ("en", "bn") else "en",
    )
    db.add(user)
    db.flush()

    patient_code = f"ML-WB-{datetime.now(timezone.utc).year}-{secrets.randbelow(9000) + 1000}"
    while db.query(PatientProfile).filter(PatientProfile.medledger_patient_code == patient_code).first():
        patient_code = f"ML-WB-{datetime.now(timezone.utc).year}-{secrets.randbelow(90000) + 10000}"

    profile = PatientProfile(
        user_id=user.id,
        medledger_patient_code=patient_code,
        date_of_birth=payload.date_of_birth,
        gender=payload.gender,
        blood_group=payload.blood_group,
        blood_group_confirmed=payload.blood_group_confirmed,
        district=payload.district,
        emergency_contact_name=payload.emergency_contact_name,
        emergency_contact_phone=payload.emergency_contact_phone,
        geniffy_space_id="pending",
    )
    db.add(profile)
    db.flush()
    profile.geniffy_space_id = memory.space_for(profile.id)
    db.add(profile)

    db.add(EmergencyProfile(patient_id=profile.id))
    log_audit_event(
        db,
        actor_user_id=user.id,
        actor_role="patient",
        event_type="patient_registered",
        target_type="patient_profile",
        target_id=str(profile.id),
        patient_id=profile.id,
        summary=f"Patient registered with code {patient_code}.",
    )
    db.commit()

    memory.ensure_patient_space_metadata(profile.id, user.full_name, profile.district)
    token = create_access_token(str(user.id), user.role)
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user_session(user, db)}


@router.post("/doctor/register", status_code=status.HTTP_201_CREATED)
def register_doctor(payload: DoctorRegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == payload.email.lower()).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")
    if db.query(DoctorProfile).filter(DoctorProfile.medical_registration_number == payload.medical_registration_number.strip()).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Medical registration number already registered.")

    user = User(
        email=payload.email.lower(),
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role="doctor",
        full_name=payload.full_name.strip(),
        preferred_language=payload.preferred_language if payload.preferred_language in ("en", "bn") else "en",
    )
    db.add(user)
    db.flush()

    hospital = db.query(Hospital).filter(Hospital.name == payload.hospital_name.strip()).first()
    if not hospital:
        hospital = Hospital(name=payload.hospital_name.strip(), state="West Bengal")
        db.add(hospital)
        db.flush()

    doctor = DoctorProfile(
        user_id=user.id,
        hospital_id=hospital.id,
        hospital_name=payload.hospital_name.strip(),
        medical_registration_number=payload.medical_registration_number.strip(),
        speciality=payload.speciality.strip(),
        verification_status="pending",
    )
    db.add(doctor)
    log_audit_event(
        db,
        actor_user_id=user.id,
        actor_role="doctor",
        event_type="doctor_registered",
        target_type="doctor_profile",
        target_id=str(doctor.id),
        summary=f"Doctor {user.full_name} registered (pending verification).",
    )
    db.commit()

    token = create_access_token(str(user.id), user.role)
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user_session(user, db)}


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower(), User.is_active.is_(True)).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    if user.role == "patient":
        profile = db.query(PatientProfile).filter(PatientProfile.user_id == user.id).first()
        if profile and profile.deleted_at is not None:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This patient account was erased via Forget Me.")

    log_audit_event(
        db,
        actor_user_id=user.id,
        actor_role=user.role,
        event_type="user_login",
        summary=f"{user.role} signed in.",
    )
    db.commit()

    token = create_access_token(str(user.id), user.role)
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user_session(user, db)}


@router.post("/password-reset/request")
def request_password_reset(payload: PasswordResetRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower(), User.is_active.is_(True)).first()
    if not user:
        return {"message": "If an account exists for that email, recovery instructions have been generated."}

    raw_token = generate_secure_token(20)
    user.reset_token_hash = hash_token(raw_token)
    user.reset_token_expires_at = datetime.now(timezone.utc) + timedelta(minutes=30)
    db.add(user)
    db.commit()
    return {
        "message": "Recovery token generated (development preview shown below; configure SMTP for email delivery).",
        "dev_reset_token": raw_token,
    }


@router.post("/password-reset/confirm")
def confirm_password_reset(payload: PasswordResetConfirm, db: Session = Depends(get_db)):
    digest = hash_token(payload.token.strip())
    user = db.query(User).filter(User.reset_token_hash == digest).first()
    if not user or not user.reset_token_expires_at:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token.")
    exp = user.reset_token_expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp <= datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset token has expired.")

    user.password_hash = hash_password(payload.new_password)
    user.reset_token_hash = None
    user.reset_token_expires_at = None
    db.add(user)
    db.commit()
    return {"message": "Password updated successfully."}


@router.get("/me")
def get_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _serialize_user_session(user, db)


@router.patch("/me/preferences")
def update_preferences(
    payload: PreferencesUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user.preferred_language = payload.preferred_language
    db.add(user)
    db.commit()
    return _serialize_user_session(user, db)
