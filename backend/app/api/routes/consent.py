from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_patient, get_current_user, get_verified_doctor
from app.models import ConsentGrant, ConsentRequest, DoctorProfile, PatientProfile, User
from app.schemas.all import (
    ConsentApproveRequest,
    ConsentRejectRequest,
    ConsentRequestCreate,
    ConsentRevokeRequest,
    QrConsentClaimRequest,
    QrConsentCreateRequest,
)
from app.services import consent as consent_service

router = APIRouter(prefix="/consent", tags=["Consent & Access Control"])


@router.post("/request", status_code=status.HTTP_201_CREATED)
def request_access(
    payload: ConsentRequestCreate,
    doctor: DoctorProfile = Depends(get_verified_doctor),
    doctor_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = consent_service.request_consent(
        db,
        doctor=doctor,
        doctor_user=doctor_user,
        patient_id=payload.patient_id,
        reason_for_access=payload.reason_for_access,
        requested_categories=payload.requested_categories,
        requested_duration_hours=payload.requested_duration_hours,
    )
    db.commit()
    return {
        "id": str(req.id),
        "status": req.status,
        "patient_id": str(req.patient_id),
        "doctor_id": str(req.doctor_id),
        "hospital_name": req.hospital_name,
        "reason_for_access": req.reason_for_access,
        "requested_categories": req.requested_categories,
        "requested_duration_hours": req.requested_duration_hours,
        "created_at": req.created_at.isoformat(),
    }


@router.post("/approve")
def approve_access(
    payload: ConsentApproveRequest,
    patient: PatientProfile = Depends(get_current_patient),
    patient_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    grant = consent_service.approve_consent_request(
        db,
        patient=patient,
        patient_user=patient_user,
        request_id=payload.request_id,
        allowed_categories=payload.allowed_categories,
        duration_hours=payload.duration_hours,
    )
    db.commit()
    return {
        "grant_id": str(grant.id),
        "status": grant.status,
        "doctor_id": str(grant.doctor_id),
        "allowed_categories": grant.allowed_categories,
        "expires_at": grant.expires_at.isoformat(),
    }


@router.post("/reject")
def reject_access(
    payload: ConsentRejectRequest,
    patient: PatientProfile = Depends(get_current_patient),
    patient_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = consent_service.reject_consent_request(
        db,
        patient=patient,
        patient_user=patient_user,
        request_id=payload.request_id,
    )
    db.commit()
    return {"request_id": str(req.id), "status": req.status}


@router.post("/revoke")
def revoke_access(
    payload: ConsentRevokeRequest,
    patient: PatientProfile = Depends(get_current_patient),
    patient_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    grant = consent_service.revoke_consent_grant(
        db,
        patient=patient,
        patient_user=patient_user,
        grant_id=payload.grant_id,
    )
    db.commit()
    return {"grant_id": str(grant.id), "status": grant.status}


@router.post("/qr")
def create_qr_consent(
    payload: QrConsentCreateRequest,
    patient: PatientProfile = Depends(get_current_patient),
    patient_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    res = consent_service.create_qr_consent_token(
        db,
        patient=patient,
        patient_user=patient_user,
        allowed_categories=payload.allowed_categories,
        duration_minutes=payload.duration_minutes,
        reason=payload.reason,
    )
    db.commit()
    return res


@router.post("/qr/claim")
def claim_qr_consent(
    payload: QrConsentClaimRequest,
    doctor: DoctorProfile = Depends(get_verified_doctor),
    doctor_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    grant = consent_service.claim_qr_consent_token(
        db,
        doctor=doctor,
        doctor_user=doctor_user,
        raw_token=payload.qr_token,
    )
    db.commit()
    return {
        "grant_id": str(grant.id),
        "patient_id": str(grant.patient_id),
        "status": grant.status,
        "expires_at": grant.expires_at.isoformat(),
    }


@router.get("/requests")
def list_consent_requests_and_grants(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if user.role == "patient":
        patient = db.query(PatientProfile).filter(PatientProfile.user_id == user.id).first()
        if not patient:
            return {"requests": [], "grants": []}
        reqs = (
            db.query(ConsentRequest)
            .filter(ConsentRequest.patient_id == patient.id)
            .order_by(ConsentRequest.created_at.desc())
            .all()
        )
        grants = (
            db.query(ConsentGrant)
            .filter(ConsentGrant.patient_id == patient.id)
            .order_by(ConsentGrant.granted_at.desc())
            .all()
        )
    elif user.role == "doctor":
        doc = db.query(DoctorProfile).filter(DoctorProfile.user_id == user.id).first()
        if not doc:
            return {"requests": [], "grants": []}
        reqs = (
            db.query(ConsentRequest)
            .filter(ConsentRequest.doctor_id == doc.id)
            .order_by(ConsentRequest.created_at.desc())
            .all()
        )
        grants = (
            db.query(ConsentGrant)
            .filter(ConsentGrant.doctor_id == doc.id)
            .order_by(ConsentGrant.granted_at.desc())
            .all()
        )
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only patients or doctors can list consent requests.")

    serialized_reqs = []
    for r in reqs:
        doc = db.query(DoctorProfile).filter(DoctorProfile.id == r.doctor_id).first()
        doc_user = db.query(User).filter(User.id == doc.user_id).first() if doc else None
        pat = db.query(PatientProfile).filter(PatientProfile.id == r.patient_id).first()
        pat_user = db.query(User).filter(User.id == pat.user_id).first() if pat else None
        serialized_reqs.append(
            {
                "id": str(r.id),
                "patient_id": str(r.patient_id),
                "patient_name": pat_user.full_name if pat_user else None,
                "patient_code": pat.medledger_patient_code if pat else None,
                "doctor_id": str(r.doctor_id),
                "doctor_name": doc_user.full_name if doc_user else None,
                "doctor_speciality": doc.speciality if doc else None,
                "hospital_name": r.hospital_name,
                "reason_for_access": r.reason_for_access,
                "requested_categories": r.requested_categories,
                "requested_duration_hours": r.requested_duration_hours,
                "status": r.status,
                "created_at": r.created_at.isoformat(),
            }
        )

    serialized_grants = []
    for g in grants:
        doc = db.query(DoctorProfile).filter(DoctorProfile.id == g.doctor_id).first() if g.doctor_id else None
        doc_user = db.query(User).filter(User.id == doc.user_id).first() if doc else None
        pat = db.query(PatientProfile).filter(PatientProfile.id == g.patient_id).first()
        pat_user = db.query(User).filter(User.id == pat.user_id).first() if pat else None
        serialized_grants.append(
            {
                "id": str(g.id),
                "patient_id": str(g.patient_id),
                "patient_name": pat_user.full_name if pat_user else None,
                "patient_code": pat.medledger_patient_code if pat else None,
                "doctor_id": str(g.doctor_id) if g.doctor_id else None,
                "doctor_name": doc_user.full_name if doc_user else None,
                "hospital_name": g.hospital_name,
                "reason_for_access": g.reason_for_access,
                "allowed_categories": g.allowed_categories,
                "is_qr_single_use": g.is_qr_single_use,
                "qr_used": g.qr_used,
                "status": g.status,
                "granted_at": g.granted_at.isoformat(),
                "expires_at": g.expires_at.isoformat(),
                "revoked_at": g.revoked_at.isoformat() if g.revoked_at else None,
            }
        )

    return {"requests": serialized_reqs, "grants": serialized_grants}
