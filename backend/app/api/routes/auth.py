from datetime import datetime, timedelta, timezone
from pathlib import Path
import secrets
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
import httpx
import jwt
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    generate_secure_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.dependencies.auth import get_current_patient, get_current_user
from app.models import DoctorProfile, EmergencyProfile, Hospital, PatientProfile, User
from app.schemas.all import (
    DemoLoginRequest,
    DoctorRegisterRequest,
    LoginRequest,
    OAuthExchangeRequest,
    PasswordResetConfirm,
    PasswordResetRequest,
    PatientOnboardingCompleteRequest,
    PatientRegisterRequest,
    PreferencesUpdate,
)
from app.services import memory, supabase_service
from app.services.audit import log_audit_event

router = APIRouter(prefix="/auth", tags=["Authentication"])

ALLOWED_EVIDENCE_MIMES = {"application/pdf", "image/jpeg", "image/jpg", "image/png"}
MAX_EVIDENCE_BYTES = 10 * 1024 * 1024


def _serialize_user_session(user: User, db: Session) -> dict:
    data: dict = {
        "id": str(user.id),
        "email": user.email,
        "phone": user.phone,
        "role": user.role,
        "full_name": user.full_name,
        "preferred_language": user.preferred_language,
        "avatar_url": getattr(user, "avatar_url", None),
        "auth_provider": getattr(user, "auth_provider", "email"),
    }
    if user.role == "patient":
        profile = db.query(PatientProfile).filter(PatientProfile.user_id == user.id).first()
        if profile:
            missing_fields = [
                f for f, v in [("phone", user.phone), ("state", getattr(profile, "state", None)), ("district", profile.district)]
                if not v or not str(v).strip()
            ]
            data["needs_profile_completion"] = bool(missing_fields)
            data["missing_profile_fields"] = missing_fields
            data["patient_profile"] = {
                "id": str(profile.id),
                "medledger_patient_code": profile.medledger_patient_code,
                "state": getattr(profile, "state", None),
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
                "state": getattr(doc, "state", None),
                "district": getattr(doc, "district", None),
                "speciality": doc.speciality,
                "medical_registration_number": doc.medical_registration_number,
                "verification_status": doc.verification_status,
                "verification_notes": doc.verification_notes,
                "evidence_file_name": getattr(doc, "evidence_file_name", None),
            }
    return data


def _verify_supabase_oauth_token(access_token: str) -> dict:
    """Verify a Supabase Auth OAuth access token server-side via Supabase /auth/v1/user."""
    settings = get_settings()
    base_url = settings.supabase_url_clean
    pub_key = settings.supabase_publishable_key
    if not base_url or not pub_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase Auth is not configured on the server.",
        )
    try:
        with httpx.Client(timeout=10.0) as client:
            r = client.get(
                f"{base_url}/auth/v1/user",
                headers={"apikey": pub_key, "Authorization": f"Bearer {access_token}"},
            )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Unable to reach Supabase Auth to verify Google session ({type(exc).__name__}).",
        ) from exc

    if r.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Google/Supabase authentication session.",
        )
    data = r.json()
    if not data.get("email"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google account did not return a verified email address.",
        )
    return data


def _create_doctor_onboarding_token(email: str, full_name: str, avatar_url: Optional[str]) -> str:
    settings = get_settings()
    payload = {
        "purpose": "doctor_oauth_onboarding",
        "email": email.lower(),
        "full_name": full_name,
        "avatar_url": avatar_url,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=30),
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def _decode_doctor_onboarding_token(token: str) -> dict:
    settings = get_settings()
    try:
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google verification session expired. Please click Continue with Google again.",
        ) from exc
    if payload.get("purpose") != "doctor_oauth_onboarding" or not payload.get("email"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid onboarding session.")
    return payload


@router.get("/providers")
def get_auth_providers():
    """Honestly report whether Google OAuth is enabled in Supabase and whether Demo Access is active."""
    settings = get_settings()
    google_enabled = False
    google_status_note = "Google provider is not yet enabled in Supabase Auth."
    if settings.supabase_url_clean and settings.supabase_publishable_key:
        try:
            with httpx.Client(timeout=5.0) as client:
                r = client.get(
                    f"{settings.supabase_url_clean}/auth/v1/settings",
                    headers={"apikey": settings.supabase_publishable_key},
                )
                if r.status_code == 200:
                    ext = r.json().get("external") or {}
                    google_enabled = bool(ext.get("google"))
                    if google_enabled:
                        google_status_note = "Google OAuth enabled via Supabase Auth."
        except Exception:
            google_status_note = "Unable to probe Supabase Auth settings right now."
    return {
        "email_enabled": True,
        "google_enabled": google_enabled,
        "google_note": google_status_note,
        "demo_access_enabled": settings.is_demo_access_allowed,
    }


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
        auth_provider="email",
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
        state=(payload.state or "West Bengal").strip(),
        district=(payload.district or "").strip() or None,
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
        auth_provider="email",
    )
    db.add(user)
    db.flush()

    state_val = (payload.state or "West Bengal").strip()
    district_val = (payload.district or "").strip() or None
    hospital = db.query(Hospital).filter(Hospital.name == payload.hospital_name.strip()).first()
    if not hospital:
        hospital = Hospital(name=payload.hospital_name.strip(), state=state_val, district=district_val)
        db.add(hospital)
        db.flush()

    doctor = DoctorProfile(
        user_id=user.id,
        hospital_id=hospital.id,
        hospital_name=payload.hospital_name.strip(),
        state=state_val,
        district=district_val,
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


@router.post("/oauth/supabase/exchange")
def exchange_supabase_oauth(payload: OAuthExchangeRequest, db: Session = Depends(get_db)):
    """Bridge a verified Supabase Google OAuth session into a MedLedger role-enforced JWT session."""
    sb_user = _verify_supabase_oauth_token(payload.supabase_access_token)
    email = str(sb_user["email"]).strip().lower()
    meta = sb_user.get("user_metadata") or {}
    full_name = str(meta.get("full_name") or meta.get("name") or email.split("@")[0]).strip()
    avatar_url = str(meta.get("avatar_url") or meta.get("picture") or "").strip() or None
    intended_role = payload.intended_role

    existing = db.query(User).filter(User.email == email).first()
    if existing:
        if existing.role == "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Admin accounts cannot sign in with Google. Please use the dedicated Admin Login.",
            )
        if intended_role and existing.role != intended_role:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"This email is already registered as a {existing.role}. Please use the {existing.role.title()} Login page.",
            )
        if not existing.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This account is inactive.")
        if avatar_url and not existing.avatar_url:
            existing.avatar_url = avatar_url
        if existing.role == "patient":
            prof = db.query(PatientProfile).filter(PatientProfile.user_id == existing.id).first()
            if prof and prof.deleted_at is not None:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This patient account was erased via Forget Me.")
        log_audit_event(
            db,
            actor_user_id=existing.id,
            actor_role=existing.role,
            event_type="oauth_google_login",
            summary=f"{existing.role} signed in via Google OAuth.",
        )
        db.commit()
        token = create_access_token(str(existing.id), existing.role)
        return {
            "status": "authenticated",
            "is_new_user": False,
            "access_token": token,
            "token_type": "bearer",
            "user": _serialize_user_session(existing, db),
        }

    # New Google identity
    if intended_role == "doctor":
        onboarding_token = _create_doctor_onboarding_token(email, full_name, avatar_url)
        return {
            "status": "doctor_onboarding_required",
            "is_new_user": True,
            "onboarding_token": onboarding_token,
            "email": email,
            "full_name": full_name,
            "avatar_url": avatar_url,
        }

    # Default or explicit patient Google sign-up
    user = User(
        email=email,
        phone=None,
        password_hash=hash_password(secrets.token_urlsafe(32)),
        role="patient",
        full_name=full_name,
        preferred_language=payload.preferred_language if payload.preferred_language in ("en", "bn") else "en",
        avatar_url=avatar_url,
        auth_provider="google",
    )
    db.add(user)
    db.flush()

    patient_code = f"ML-WB-{datetime.now(timezone.utc).year}-{secrets.randbelow(9000) + 1000}"
    while db.query(PatientProfile).filter(PatientProfile.medledger_patient_code == patient_code).first():
        patient_code = f"ML-WB-{datetime.now(timezone.utc).year}-{secrets.randbelow(90000) + 10000}"

    profile = PatientProfile(
        user_id=user.id,
        medledger_patient_code=patient_code,
        state=None,
        district=None,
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
        event_type="patient_registered_google",
        target_type="patient_profile",
        target_id=str(profile.id),
        patient_id=profile.id,
        summary=f"Patient registered via Google OAuth ({patient_code}).",
    )
    db.commit()

    memory.ensure_patient_space_metadata(profile.id, user.full_name, None)
    token = create_access_token(str(user.id), user.role)
    return {
        "status": "authenticated",
        "is_new_user": True,
        "access_token": token,
        "token_type": "bearer",
        "user": _serialize_user_session(user, db),
    }


@router.post("/patient/complete-onboarding")
def complete_patient_onboarding(
    payload: PatientOnboardingCompleteRequest,
    patient: PatientProfile = Depends(get_current_patient),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user.phone = payload.phone.strip()
    patient.state = payload.state.strip()
    patient.district = payload.district.strip()
    db.add(user)
    db.add(patient)
    db.commit()
    memory.ensure_patient_space_metadata(patient.id, user.full_name, patient.district)
    return {"user": _serialize_user_session(user, db)}


@router.post("/doctor/oauth-complete", status_code=status.HTTP_201_CREATED)
async def complete_doctor_oauth_registration(
    onboarding_token: str = Form(...),
    hospital_name: str = Form(...),
    state: str = Form(...),
    district: str = Form(...),
    medical_registration_number: str = Form(...),
    speciality: str = Form(...),
    phone: Optional[str] = Form(default=None),
    preferred_language: str = Form(default="en"),
    evidence: Optional[UploadFile] = File(default=None),
    db: Session = Depends(get_db),
):
    """Stage 2 doctor professional submission after Google identity verification. Always sets status='pending'."""
    claims = _decode_doctor_onboarding_token(onboarding_token)
    email = str(claims["email"]).lower()
    full_name = str(claims.get("full_name") or email.split("@")[0]).strip()
    avatar_url = claims.get("avatar_url")

    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")
    reg_num = medical_registration_number.strip()
    if len(reg_num) < 3:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please enter a valid medical registration number.")
    if db.query(DoctorProfile).filter(DoctorProfile.medical_registration_number == reg_num).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Medical registration number already registered.")

    ev_file_name = None
    ev_storage_path = None
    ev_storage_backend = None
    ev_mime = None
    if evidence is not None and evidence.filename:
        raw = await evidence.read()
        if raw:
            mime = (evidence.content_type or "").lower()
            if mime not in ALLOWED_EVIDENCE_MIMES:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Verification evidence must be PDF, JPG, JPEG, or PNG.")
            if len(raw) > MAX_EVIDENCE_BYTES:
                raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Verification evidence exceeds 10 MB limit.")
            safe_name = Path(evidence.filename).name.replace(" ", "_")
            obj_path = f"doctor-verification/{uuid.uuid4().hex}_{safe_name}"
            uploaded = supabase_service.upload_private_file(obj_path, raw, mime)
            if uploaded:
                ev_storage_path = uploaded
                ev_storage_backend = "supabase"
            else:
                settings = get_settings()
                local_dir = Path(settings.LOCAL_STORAGE_DIR) / "doctor-verification"
                local_dir.mkdir(parents=True, exist_ok=True)
                local_file = local_dir / f"{uuid.uuid4().hex}_{safe_name}"
                local_file.write_bytes(raw)
                ev_storage_path = str(local_file)
                ev_storage_backend = "local"
            ev_file_name = safe_name
            ev_mime = mime

    user = User(
        email=email,
        phone=(phone or "").strip() or None,
        password_hash=hash_password(secrets.token_urlsafe(32)),
        role="doctor",
        full_name=full_name,
        preferred_language=preferred_language if preferred_language in ("en", "bn") else "en",
        avatar_url=avatar_url,
        auth_provider="google",
    )
    db.add(user)
    db.flush()

    hospital = db.query(Hospital).filter(Hospital.name == hospital_name.strip()).first()
    if not hospital:
        hospital = Hospital(name=hospital_name.strip(), state=state.strip(), district=district.strip())
        db.add(hospital)
        db.flush()

    doctor = DoctorProfile(
        user_id=user.id,
        hospital_id=hospital.id,
        hospital_name=hospital_name.strip(),
        state=state.strip(),
        district=district.strip(),
        medical_registration_number=reg_num,
        speciality=speciality.strip(),
        verification_status="pending",
        evidence_file_name=ev_file_name,
        evidence_storage_path=ev_storage_path,
        evidence_storage_backend=ev_storage_backend,
        evidence_mime_type=ev_mime,
    )
    db.add(doctor)
    log_audit_event(
        db,
        actor_user_id=user.id,
        actor_role="doctor",
        event_type="doctor_registered_google",
        target_type="doctor_profile",
        target_id=str(doctor.id),
        summary=f"Doctor {user.full_name} submitted verification request via Google OAuth (status=pending).",
    )
    db.commit()

    token = create_access_token(str(user.id), user.role)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": _serialize_user_session(user, db),
    }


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


@router.post("/demo-login")
def demo_login(payload: DemoLoginRequest, db: Session = Depends(get_db)):
    """Restricted server-side demo access for judges. Never exposes passwords or real accounts."""
    settings = get_settings()
    if not settings.is_demo_access_allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo access is disabled in this environment.",
        )

    email_map = {
        "patient": settings.DEMO_PATIENT_EMAIL,
        "doctor": settings.DEMO_DOCTOR_EMAIL,
        "admin": settings.DEMO_ADMIN_EMAIL,
    }
    target_email = (email_map.get(payload.demo_role) or "").strip().lower()
    if not target_email.endswith(".demo"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo access is strictly limited to synthetic .demo accounts.",
        )

    user = db.query(User).filter(User.email == target_email, User.is_active.is_(True)).first()
    if not user or user.role != payload.demo_role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Synthetic demo account is unavailable.")

    log_audit_event(
        db,
        actor_user_id=user.id,
        actor_role=user.role,
        event_type="demo_access_login",
        summary=f"Synthetic {payload.demo_role} demo session started via Demo Access modal.",
    )
    db.commit()

    token = create_access_token(str(user.id), user.role)
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user_session(user, db)}


@router.post("/password-reset/request")
def request_password_reset(payload: PasswordResetRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower(), User.is_active.is_(True)).first()
    if not user:
        return {"message": "If an account exists for that email, recovery instructions have been sent."}

    raw_token = generate_secure_token(20)
    user.reset_token_hash = hash_token(raw_token)
    user.reset_token_expires_at = datetime.now(timezone.utc) + timedelta(minutes=30)
    db.add(user)
    db.commit()
    settings = get_settings()
    if settings.is_production:
        return {"message": "If an account exists for that email, recovery instructions have been sent."}
    return {
        "message": "Recovery token generated for local development (use Supabase Auth email recovery when SMTP is configured).",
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
