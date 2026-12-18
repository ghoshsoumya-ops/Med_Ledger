from datetime import datetime, timedelta, timezone
from typing import Any, Optional
import uuid

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import generate_secure_token, hash_token
from app.models import (
    ConsentGrant,
    ConsentRequest,
    DoctorProfile,
    PatientProfile,
    User,
)
from app.services.audit import create_notification, log_audit_event


def request_consent(
    db: Session,
    *,
    doctor: DoctorProfile,
    doctor_user: User,
    patient_id: uuid.UUID,
    reason_for_access: str,
    requested_categories: list[str],
    requested_duration_hours: int = 24,
) -> ConsentRequest:
    patient = (
        db.query(PatientProfile)
        .filter(PatientProfile.id == patient_id, PatientProfile.deleted_at.is_(None))
        .first()
    )
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found.")

    now = datetime.now(timezone.utc)
    req = ConsentRequest(
        patient_id=patient.id,
        doctor_id=doctor.id,
        hospital_name=doctor.hospital_name,
        reason_for_access=reason_for_access,
        requested_categories=requested_categories or ["all"],
        requested_duration_hours=max(1, min(168, requested_duration_hours)),
        status="pending",
        expires_at=now + timedelta(hours=72),
    )
    db.add(req)
    db.flush()

    create_notification(
        db,
        user_id=patient.user_id,
        notification_type="consent_request",
        title_en=f"Access request from Dr. {doctor_user.full_name}",
        title_bn=f"ডাঃ {doctor_user.full_name} আপনার রেকর্ডের অনুমতি চেয়েছেন",
        message_en=f"{doctor.hospital_name} requested access for: {reason_for_access}",
        message_bn=f"{doctor.hospital_name} থেকে অনুমতির কারণ: {reason_for_access}",
        link_path="/patient/consent",
    )
    log_audit_event(
        db,
        actor_user_id=doctor_user.id,
        actor_role="doctor",
        event_type="consent_requested",
        target_type="consent_request",
        target_id=str(req.id),
        patient_id=patient.id,
        summary=f"Dr. {doctor_user.full_name} ({doctor.hospital_name}) requested access.",
    )
    return req


def approve_consent_request(
    db: Session,
    *,
    patient: PatientProfile,
    patient_user: User,
    request_id: uuid.UUID,
    allowed_categories: Optional[list[str]] = None,
    duration_hours: Optional[int] = None,
) -> ConsentGrant:
    req = (
        db.query(ConsentRequest)
        .filter(ConsentRequest.id == request_id, ConsentRequest.patient_id == patient.id)
        .first()
    )
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consent request not found.")
    if req.status != "pending":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Consent request is already '{req.status}'.")

    now = datetime.now(timezone.utc)
    hours = duration_hours if duration_hours is not None else req.requested_duration_hours
    hours = max(1, min(168, hours))

    req.status = "approved"
    req.responded_at = now
    db.add(req)

    grant = ConsentGrant(
        consent_request_id=req.id,
        patient_id=patient.id,
        doctor_id=req.doctor_id,
        hospital_name=req.hospital_name,
        reason_for_access=req.reason_for_access,
        allowed_categories=allowed_categories or req.requested_categories or ["all"],
        granted_at=now,
        expires_at=now + timedelta(hours=hours),
        status="active",
    )
    db.add(grant)
    db.flush()

    doctor = db.query(DoctorProfile).filter(DoctorProfile.id == req.doctor_id).first()
    if doctor:
        create_notification(
            db,
            user_id=doctor.user_id,
            notification_type="consent_approved",
            title_en="Patient consent approved",
            title_bn="রোগী অ্যাক্সেসের অনুমতি দিয়েছেন",
            message_en=f"Patient {patient.medledger_patient_code} approved access for {hours}h.",
            message_bn=f"রোগী {patient.medledger_patient_code} {hours} ঘণ্টার জন্য অনুমতি দিয়েছেন।",
            link_path=f"/doctor/patients/{patient.id}",
        )

    log_audit_event(
        db,
        actor_user_id=patient_user.id,
        actor_role="patient",
        event_type="consent_approved",
        target_type="consent_grant",
        target_id=str(grant.id),
        patient_id=patient.id,
        summary=f"Patient approved consent grant for {req.hospital_name} ({hours}h).",
    )
    return grant


def reject_consent_request(
    db: Session,
    *,
    patient: PatientProfile,
    patient_user: User,
    request_id: uuid.UUID,
) -> ConsentRequest:
    req = (
        db.query(ConsentRequest)
        .filter(ConsentRequest.id == request_id, ConsentRequest.patient_id == patient.id)
        .first()
    )
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consent request not found.")
    req.status = "rejected"
    req.responded_at = datetime.now(timezone.utc)
    db.add(req)

    log_audit_event(
        db,
        actor_user_id=patient_user.id,
        actor_role="patient",
        event_type="consent_rejected",
        target_type="consent_request",
        target_id=str(req.id),
        patient_id=patient.id,
        summary=f"Patient rejected consent request from {req.hospital_name}.",
    )
    return req


def revoke_consent_grant(
    db: Session,
    *,
    patient: PatientProfile,
    patient_user: User,
    grant_id: uuid.UUID,
) -> ConsentGrant:
    grant = (
        db.query(ConsentGrant)
        .filter(ConsentGrant.id == grant_id, ConsentGrant.patient_id == patient.id)
        .first()
    )
    if not grant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consent grant not found.")
    grant.status = "revoked"
    grant.revoked_at = datetime.now(timezone.utc)
    db.add(grant)

    log_audit_event(
        db,
        actor_user_id=patient_user.id,
        actor_role="patient",
        event_type="consent_revoked",
        target_type="consent_grant",
        target_id=str(grant.id),
        patient_id=patient.id,
        summary=f"Patient revoked consent grant for {grant.hospital_name}.",
    )
    return grant


def create_qr_consent_token(
    db: Session,
    *,
    patient: PatientProfile,
    patient_user: User,
    allowed_categories: list[str],
    duration_minutes: int = 30,
    reason: str = "In-person QR consultation access",
) -> dict[str, Any]:
    """Generate a short-lived, single-use random consent token; only its SHA-256 hash is stored."""
    raw_token = generate_secure_token(24)
    token_digest = hash_token(raw_token)
    now = datetime.now(timezone.utc)
    mins = max(5, min(240, duration_minutes))

    grant = ConsentGrant(
        patient_id=patient.id,
        doctor_id=None,
        hospital_name="QR In-Person Verification",
        reason_for_access=reason,
        allowed_categories=allowed_categories or ["all"],
        token_hash=token_digest,
        is_qr_single_use=True,
        qr_used=False,
        granted_at=now,
        expires_at=now + timedelta(minutes=mins),
        status="active",
    )
    db.add(grant)
    db.flush()

    log_audit_event(
        db,
        actor_user_id=patient_user.id,
        actor_role="patient",
        event_type="qr_consent_created",
        target_type="consent_grant",
        target_id=str(grant.id),
        patient_id=patient.id,
        summary=f"Patient generated single-use QR consent token ({mins}m).",
    )
    return {
        "grant_id": str(grant.id),
        "qr_token": raw_token,
        "patient_code": patient.medledger_patient_code,
        "expires_at": grant.expires_at.isoformat(),
        "allowed_categories": grant.allowed_categories,
        "single_use": True,
    }


def claim_qr_consent_token(
    db: Session,
    *,
    doctor: DoctorProfile,
    doctor_user: User,
    raw_token: str,
) -> ConsentGrant:
    token_digest = hash_token(raw_token.strip())
    grant = db.query(ConsentGrant).filter(ConsentGrant.token_hash == token_digest).first()
    if not grant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid QR consent token.")

    now = datetime.now(timezone.utc)
    expires_at = grant.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if grant.status != "active":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"QR consent is '{grant.status}'.")
    if expires_at <= now:
        grant.status = "expired"
        db.add(grant)
        db.commit()
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="QR consent token has expired.")
    if grant.is_qr_single_use and grant.qr_used:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Single-use QR consent token was already claimed.")

    grant.doctor_id = doctor.id
    grant.hospital_name = doctor.hospital_name
    grant.qr_used = True
    grant.expires_at = now + timedelta(hours=4)
    db.add(grant)
    db.flush()

    log_audit_event(
        db,
        actor_user_id=doctor_user.id,
        actor_role="doctor",
        event_type="qr_consent_claimed",
        target_type="consent_grant",
        target_id=str(grant.id),
        patient_id=grant.patient_id,
        summary=f"Dr. {doctor_user.full_name} ({doctor.hospital_name}) claimed single-use QR consent.",
    )
    return grant
