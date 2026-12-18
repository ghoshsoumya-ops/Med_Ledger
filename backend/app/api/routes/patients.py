from datetime import datetime, timedelta, timezone
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import generate_secure_token, hash_token
from app.dependencies.auth import get_current_patient, get_current_user
from app.models import (
    AccessLog,
    Allergy,
    ConsentGrant,
    ConsentRequest,
    Consultation,
    Diagnosis,
    Document,
    EmergencyProfile,
    Followup,
    Investigation,
    Medicine,
    MemoryRecord,
    Notification,
    PatientProfile,
    TreatmentOutcome,
    User,
)
from app.schemas.all import EmergencyProfileUpdate, FollowupUpdateRequest, PatientProfileUpdate
from app.services import clinical_engine, memory
from app.services.audit import log_access, log_audit_event

router = APIRouter(tags=["Patients"])


@router.get("/patients/me")
def get_my_profile(
    patient: PatientProfile = Depends(get_current_patient),
    user: User = Depends(get_current_user),
):
    return {
        "id": str(patient.id),
        "user_id": str(user.id),
        "email": user.email,
        "phone": user.phone,
        "full_name": user.full_name,
        "preferred_language": user.preferred_language,
        "medledger_patient_code": patient.medledger_patient_code,
        "date_of_birth": patient.date_of_birth.isoformat() if patient.date_of_birth else None,
        "gender": patient.gender,
        "blood_group": patient.blood_group,
        "blood_group_confirmed": patient.blood_group_confirmed,
        "address": patient.address,
        "district": patient.district,
        "emergency_contact_name": patient.emergency_contact_name,
        "emergency_contact_phone": patient.emergency_contact_phone,
        "geniffy_space_id": patient.geniffy_space_id,
    }


@router.patch("/patients/me")
def update_my_profile(
    payload: PatientProfileUpdate,
    patient: PatientProfile = Depends(get_current_patient),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.phone is not None:
        user.phone = payload.phone.strip()
    if payload.preferred_language in ("en", "bn"):
        user.preferred_language = payload.preferred_language

    for field in (
        "date_of_birth",
        "gender",
        "blood_group",
        "blood_group_confirmed",
        "address",
        "district",
        "emergency_contact_name",
        "emergency_contact_phone",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(patient, field, val)

    db.add(user)
    db.add(patient)
    db.commit()
    return get_my_profile(patient, user)


@router.get("/patients/me/dashboard")
def get_patient_dashboard(
    patient: PatientProfile = Depends(get_current_patient),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    consultations = (
        db.query(Consultation)
        .filter(Consultation.patient_id == patient.id)
        .order_by(Consultation.visit_date.desc())
        .limit(5)
        .all()
    )
    medicines = (
        db.query(Medicine)
        .filter(Medicine.patient_id == patient.id, Medicine.status.in_(["active", "patient_reported", "unknown"]))
        .order_by(Medicine.prescribed_date.desc())
        .all()
    )
    allergies = (
        db.query(Allergy)
        .filter(Allergy.patient_id == patient.id, Allergy.is_active.is_(True))
        .all()
    )
    followups = (
        db.query(Followup)
        .filter(Followup.patient_id == patient.id, Followup.status == "pending")
        .order_by(Followup.due_date.asc())
        .all()
    )
    pending_investigations = (
        db.query(Investigation)
        .filter(Investigation.patient_id == patient.id, Investigation.status == "pending")
        .all()
    )
    pending_docs = (
        db.query(Document)
        .filter(Document.patient_id == patient.id, Document.extraction_status == "extracted")
        .order_by(Document.created_at.desc())
        .all()
    )
    recent_docs = (
        db.query(Document)
        .filter(Document.patient_id == patient.id)
        .order_by(Document.created_at.desc())
        .limit(5)
        .all()
    )
    pending_consent_requests = (
        db.query(ConsentRequest)
        .filter(ConsentRequest.patient_id == patient.id, ConsentRequest.status == "pending")
        .count()
    )
    memory_count = (
        db.query(MemoryRecord)
        .filter(MemoryRecord.patient_id == patient.id, MemoryRecord.sync_status != "deleted")
        .count()
    )
    conflicts = clinical_engine.detect_discrepancies_and_conflicts(db, patient_id=patient.id)

    next_action = None
    if pending_consent_requests > 0:
        next_action = {
            "type": "consent_request",
            "title_en": f"Review {pending_consent_requests} pending doctor consent request(s)",
            "title_bn": f"{pending_consent_requests}টি অপেক্ষমাণ ডাক্তারের অনুমতির অনুরোধ পর্যালোচনা করুন",
            "link": "/patient/consent",
        }
    elif pending_docs:
        next_action = {
            "type": "document_review",
            "title_en": f"Confirm {len(pending_docs)} AI-extracted document(s) awaiting your review",
            "title_bn": f"পর্যালোচনার জন্য অপেক্ষমাণ {len(pending_docs)}টি নথি নিশ্চিত করুন",
            "link": "/patient/documents",
        }
    elif followups:
        nxt = followups[0]
        next_action = {
            "type": "followup",
            "title_en": f"Upcoming follow-up: {nxt.title} ({nxt.due_date.isoformat()})",
            "title_bn": f"আসন্ন ফলো-আপ: {nxt.title} ({nxt.due_date.isoformat()})",
            "link": "/patient/followups",
        }
    elif pending_investigations:
        next_action = {
            "type": "investigation",
            "title_en": f"Pending test: {pending_investigations[0].test_name}",
            "title_bn": f"বাকি পরীক্ষা: {pending_investigations[0].test_name}",
            "link": "/patient/investigations",
        }

    return {
        "patient": {
            "id": str(patient.id),
            "full_name": user.full_name,
            "medledger_patient_code": patient.medledger_patient_code,
            "district": patient.district,
            "blood_group": patient.blood_group,
            "blood_group_confirmed": patient.blood_group_confirmed,
        },
        "stats": {
            "visits_count": db.query(Consultation).filter(Consultation.patient_id == patient.id).count(),
            "active_medicines_count": len(medicines),
            "allergies_count": len(allergies),
            "pending_followups_count": len(followups),
            "pending_reports_count": len(pending_investigations),
            "pending_consent_requests": pending_consent_requests,
            "conflicts_count": len(conflicts),
        },
        "memory_status": {
            "space_id": patient.geniffy_space_id,
            "mode": "live" if settings.is_geniffy_live else "mock",
            "records_count": memory_count,
            "mock_notice": None if settings.is_geniffy_live else "Development mock mode (GENIFFY_API_KEY not configured)",
        },
        "next_important_action": next_action,
        "recent_visits": [
            {
                "id": str(c.id),
                "visit_date": c.visit_date.isoformat(),
                "hospital_name": c.hospital_name,
                "doctor_name": c.doctor_name,
                "reason_for_visit": c.reason_for_visit,
                "source_type": c.source_type,
                "verification_status": c.verification_status,
            }
            for c in consultations
        ],
        "current_medicines": [
            {
                "id": str(m.id),
                "name": m.name,
                "dosage": m.dosage,
                "frequency": m.frequency,
                "status": m.status,
                "prescribed_date": m.prescribed_date.isoformat(),
                "hospital_name": m.hospital_name,
            }
            for m in medicines
        ],
        "allergies": [
            {
                "id": str(a.id),
                "allergen": a.allergen,
                "reaction": a.reaction,
                "severity": a.severity,
                "verification_status": a.verification_status,
            }
            for a in allergies
        ],
        "upcoming_followups": [
            {
                "id": str(f.id),
                "title": f.title,
                "due_date": f.due_date.isoformat(),
                "hospital_name": f.hospital_name,
                "status": f.status,
            }
            for f in followups[:5]
        ],
        "recent_documents": [
            {
                "id": str(d.id),
                "file_name": d.file_name,
                "document_type": d.document_type,
                "extraction_status": d.extraction_status,
                "created_at": d.created_at.isoformat(),
            }
            for d in recent_docs
        ],
    }


@router.get("/patients/me/history")
@router.get("/patients/me/timeline")
def get_patient_history_and_timeline(
    hospital: Optional[str] = Query(default=None),
    doctor: Optional[str] = Query(default=None),
    event_type: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    patient: PatientProfile = Depends(get_current_patient),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    events = build_chronological_journey(
        db,
        patient_id=patient.id,
        hospital=hospital,
        doctor=doctor,
        event_type=event_type,
        query=q,
    )
    log_access(
        db,
        patient_id=patient.id,
        actor_user_id=user.id,
        actor_name=user.full_name,
        actor_role="patient",
        reason_for_access="Patient viewed own medical journey",
        categories_accessed=["timeline"],
        consent_status="self_access",
        endpoint="/patients/me/timeline",
    )
    db.commit()
    return {"patient_id": str(patient.id), "events": events}


def build_chronological_journey(
    db: Session,
    *,
    patient_id: uuid.UUID,
    hospital: Optional[str] = None,
    doctor: Optional[str] = None,
    event_type: Optional[str] = None,
    query: Optional[str] = None,
) -> list[dict]:
    items: list[dict] = []

    for c in db.query(Consultation).filter(Consultation.patient_id == patient_id).all():
        items.append(
            {
                "id": str(c.id),
                "event_type": "visit",
                "date": c.visit_date.isoformat(),
                "title": f"Consultation at {c.hospital_name}",
                "subtitle": c.doctor_name or "Self-recorded",
                "details": c.reason_for_visit,
                "notes": c.clinical_notes,
                "hospital_name": c.hospital_name,
                "doctor_name": c.doctor_name,
                "source_type": c.source_type,
                "verification_status": c.verification_status,
            }
        )

    for d in db.query(Diagnosis).filter(Diagnosis.patient_id == patient_id).all():
        items.append(
            {
                "id": str(d.id),
                "event_type": "diagnosis",
                "date": d.diagnosed_date.isoformat(),
                "title": f"Diagnosis: {d.condition_name}",
                "subtitle": f"Status: {d.status}",
                "details": d.original_text or d.condition_name,
                "hospital_name": None,
                "doctor_name": d.author_name,
                "source_type": d.source_type,
                "verification_status": d.verification_status,
            }
        )

    for m in db.query(Medicine).filter(Medicine.patient_id == patient_id).all():
        items.append(
            {
                "id": str(m.id),
                "event_type": "medicine",
                "date": m.prescribed_date.isoformat(),
                "title": f"Medicine: {m.name} {m.dosage or ''}".strip(),
                "subtitle": f"{m.status.replace('_', ' ')} • {m.frequency or ''}".strip(" •"),
                "details": m.doctor_outcome or m.patient_response or m.side_effects or f"Duration: {m.duration or 'Not recorded'}",
                "hospital_name": m.hospital_name,
                "doctor_name": m.prescribing_doctor,
                "source_type": m.source_type,
                "verification_status": m.verification_status,
            }
        )

    for a in db.query(Allergy).filter(Allergy.patient_id == patient_id).all():
        items.append(
            {
                "id": str(a.id),
                "event_type": "allergy",
                "date": a.recorded_date.isoformat(),
                "title": f"Allergy: {a.allergen}",
                "subtitle": f"Severity: {a.severity}",
                "details": a.reaction or a.notes or "Reaction not recorded",
                "hospital_name": None,
                "doctor_name": a.author_name,
                "source_type": a.source_type,
                "verification_status": a.verification_status,
            }
        )

    for inv in db.query(Investigation).filter(Investigation.patient_id == patient_id).all():
        res_summary = "; ".join(f"{r.parameter_name}: {r.result_value} {r.unit or ''}".strip() for r in inv.results)
        items.append(
            {
                "id": str(inv.id),
                "event_type": "investigation",
                "date": inv.ordered_date.isoformat(),
                "title": f"Investigation: {inv.test_name}",
                "subtitle": f"{inv.status} • {inv.hospital_or_lab or 'Lab not recorded'}",
                "details": res_summary or inv.notes or "Results pending or attached",
                "hospital_name": inv.hospital_or_lab,
                "doctor_name": inv.author_name,
                "source_type": inv.source_type,
                "verification_status": inv.verification_status,
            }
        )

    for out in db.query(TreatmentOutcome).filter(TreatmentOutcome.patient_id == patient_id).all():
        items.append(
            {
                "id": str(out.id),
                "event_type": "outcome",
                "date": out.recorded_date.isoformat(),
                "title": f"Outcome: {out.treatment_name} ({out.outcome_status.replace('_', ' ')})",
                "subtitle": out.recorded_by_name,
                "details": out.doctor_notes or out.patient_feedback or out.side_effects or "",
                "hospital_name": None,
                "doctor_name": out.recorded_by_name,
                "source_type": out.source_type,
                "verification_status": out.verification_status,
            }
        )

    for f in db.query(Followup).filter(Followup.patient_id == patient_id).all():
        items.append(
            {
                "id": str(f.id),
                "event_type": "followup",
                "date": f.due_date.isoformat(),
                "title": f"Follow-up: {f.title}",
                "subtitle": f"Status: {f.status}",
                "details": f.instructions or f.unresolved_questions or "",
                "hospital_name": f.hospital_name,
                "doctor_name": f.doctor_name,
                "source_type": f.source_type,
                "verification_status": "verified",
            }
        )

    if hospital:
        h_low = hospital.lower()
        items = [i for i in items if i.get("hospital_name") and h_low in i["hospital_name"].lower()]
    if doctor:
        d_low = doctor.lower()
        items = [i for i in items if i.get("doctor_name") and d_low in i["doctor_name"].lower()]
    if event_type and event_type != "all":
        items = [i for i in items if i["event_type"] == event_type]
    if query:
        q_low = query.lower()
        items = [
            i for i in items
            if q_low in i["title"].lower() or q_low in (i.get("details") or "").lower() or q_low in (i.get("subtitle") or "").lower()
        ]

    items.sort(key=lambda x: x["date"], reverse=True)
    return items


@router.get("/patients/me/graph")
def get_medical_memory_graph(
    patient: PatientProfile = Depends(get_current_patient),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Build relational graph nodes & edges (Hospitals, Doctors, Visits, Diagnoses, Medicines, Investigations, Outcomes)."""
    nodes: list[dict] = [{"id": f"patient:{patient.id}", "type": "patient", "label": user.full_name}]
    edges: list[dict] = []
    seen_nodes = {f"patient:{patient.id}"}

    def add_node(nid: str, ntype: str, label: str, meta: Optional[dict] = None):
        if nid not in seen_nodes:
            seen_nodes.add(nid)
            nodes.append({"id": nid, "type": ntype, "label": label, "meta": meta or {}})

    for c in db.query(Consultation).filter(Consultation.patient_id == patient.id).all():
        cid = f"visit:{c.id}"
        hid = f"hospital:{c.hospital_name}"
        add_node(cid, "visit", f"{c.visit_date.isoformat()}: {c.reason_for_visit[:40]}")
        add_node(hid, "hospital", c.hospital_name)
        edges.append({"from": f"patient:{patient.id}", "to": cid, "label": "visited"})
        edges.append({"from": cid, "to": hid, "label": "at_hospital"})
        if c.doctor_name:
            did = f"doctor:{c.doctor_name}"
            add_node(did, "doctor", c.doctor_name)
            edges.append({"from": cid, "to": did, "label": "seen_by"})

    for d in db.query(Diagnosis).filter(Diagnosis.patient_id == patient.id).all():
        did = f"diag:{d.id}"
        add_node(did, "diagnosis", d.condition_name)
        src = f"visit:{d.consultation_id}" if d.consultation_id else f"patient:{patient.id}"
        edges.append({"from": src, "to": did, "label": "diagnosed"})

    for m in db.query(Medicine).filter(Medicine.patient_id == patient.id).all():
        mid = f"med:{m.id}"
        add_node(mid, "medicine", f"{m.name} ({m.status})")
        src = f"visit:{m.consultation_id}" if m.consultation_id else f"patient:{patient.id}"
        edges.append({"from": src, "to": mid, "label": "prescribed"})

    for inv in db.query(Investigation).filter(Investigation.patient_id == patient.id).all():
        iid = f"inv:{inv.id}"
        add_node(iid, "investigation", inv.test_name)
        src = f"visit:{inv.consultation_id}" if inv.consultation_id else f"patient:{patient.id}"
        edges.append({"from": src, "to": iid, "label": "ordered"})

    for o in db.query(TreatmentOutcome).filter(TreatmentOutcome.patient_id == patient.id).all():
        oid = f"outcome:{o.id}"
        add_node(oid, "outcome", f"{o.treatment_name}: {o.outcome_status}")
        src = f"med:{o.medicine_id}" if o.medicine_id else f"patient:{patient.id}"
        edges.append({"from": src, "to": oid, "label": "response"})

    return {"nodes": nodes, "edges": edges}


@router.get("/patients/me/medicines")
def get_my_medicines(patient: PatientProfile = Depends(get_current_patient), db: Session = Depends(get_db)):
    meds = db.query(Medicine).filter(Medicine.patient_id == patient.id).order_by(Medicine.prescribed_date.desc()).all()
    return [
        {
            "id": str(m.id),
            "name": m.name,
            "generic_name": m.generic_name,
            "dosage": m.dosage,
            "frequency": m.frequency,
            "duration": m.duration,
            "prescribed_date": m.prescribed_date.isoformat(),
            "start_date": m.start_date.isoformat() if m.start_date else None,
            "end_date": m.end_date.isoformat() if m.end_date else None,
            "prescribing_doctor": m.prescribing_doctor,
            "hospital_name": m.hospital_name,
            "status": m.status,
            "side_effects": m.side_effects,
            "patient_response": m.patient_response,
            "doctor_outcome": m.doctor_outcome,
            "source_type": m.source_type,
            "verification_status": m.verification_status,
            "events": [
                {
                    "id": str(e.id),
                    "event_type": e.event_type,
                    "previous_status": e.previous_status,
                    "new_status": e.new_status,
                    "reason": e.reason,
                    "recorded_by_name": e.recorded_by_name,
                    "event_date": e.event_date.isoformat(),
                }
                for e in sorted(m.events, key=lambda x: x.event_date, reverse=True)
            ],
        }
        for m in meds
    ]


@router.get("/patients/me/allergies")
def get_my_allergies(patient: PatientProfile = Depends(get_current_patient), db: Session = Depends(get_db)):
    rows = db.query(Allergy).filter(Allergy.patient_id == patient.id).order_by(Allergy.recorded_date.desc()).all()
    return [
        {
            "id": str(a.id),
            "allergen": a.allergen,
            "reaction": a.reaction,
            "severity": a.severity,
            "recorded_date": a.recorded_date.isoformat(),
            "source_type": a.source_type,
            "author_name": a.author_name,
            "verification_status": a.verification_status,
            "is_active": a.is_active,
            "notes": a.notes,
        }
        for a in rows
    ]


@router.get("/patients/me/investigations")
def get_my_investigations(patient: PatientProfile = Depends(get_current_patient), db: Session = Depends(get_db)):
    rows = db.query(Investigation).filter(Investigation.patient_id == patient.id).order_by(Investigation.ordered_date.desc()).all()
    return [
        {
            "id": str(inv.id),
            "test_name": inv.test_name,
            "test_category": inv.test_category,
            "ordered_date": inv.ordered_date.isoformat(),
            "completed_date": inv.completed_date.isoformat() if inv.completed_date else None,
            "hospital_or_lab": inv.hospital_or_lab,
            "status": inv.status,
            "source_type": inv.source_type,
            "verification_status": inv.verification_status,
            "notes": inv.notes,
            "results": [
                {
                    "id": str(r.id),
                    "parameter_name": r.parameter_name,
                    "result_value": r.result_value,
                    "unit": r.unit,
                    "reference_range": r.reference_range,
                    "abnormal_flag": r.abnormal_flag,
                }
                for r in inv.results
            ],
        }
        for inv in rows
    ]


@router.get("/patients/me/treatment-outcomes")
def get_my_outcomes(patient: PatientProfile = Depends(get_current_patient), db: Session = Depends(get_db)):
    rows = db.query(TreatmentOutcome).filter(TreatmentOutcome.patient_id == patient.id).order_by(TreatmentOutcome.recorded_date.desc()).all()
    return [
        {
            "id": str(o.id),
            "treatment_name": o.treatment_name,
            "outcome_status": o.outcome_status,
            "side_effects": o.side_effects,
            "patient_feedback": o.patient_feedback,
            "doctor_notes": o.doctor_notes,
            "recorded_date": o.recorded_date.isoformat(),
            "recorded_by_name": o.recorded_by_name,
            "source_type": o.source_type,
            "verification_status": o.verification_status,
        }
        for o in rows
    ]


@router.get("/patients/me/followups")
def get_my_followups(patient: PatientProfile = Depends(get_current_patient), db: Session = Depends(get_db)):
    rows = db.query(Followup).filter(Followup.patient_id == patient.id).order_by(Followup.due_date.asc()).all()
    return [
        {
            "id": str(f.id),
            "title": f.title,
            "due_date": f.due_date.isoformat(),
            "hospital_name": f.hospital_name,
            "doctor_name": f.doctor_name,
            "specialist_type": f.specialist_type,
            "instructions": f.instructions,
            "unresolved_questions": f.unresolved_questions,
            "status": f.status,
            "completed_at": f.completed_at.isoformat() if f.completed_at else None,
        }
        for f in rows
    ]


@router.patch("/followups/{followup_id}")
def update_followup_status(
    followup_id: uuid.UUID,
    payload: FollowupUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.query(Followup).filter(Followup.id == followup_id).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Follow-up not found.")
    if user.role == "patient":
        patient = db.query(PatientProfile).filter(PatientProfile.user_id == user.id).first()
        if not patient or row.patient_id != patient.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized.")

    row.status = payload.status
    row.completed_at = datetime.now(timezone.utc) if payload.status == "completed" else None
    db.add(row)
    db.commit()
    return {"id": str(row.id), "status": row.status}


@router.get("/patients/me/access-history")
def get_my_access_history(patient: PatientProfile = Depends(get_current_patient), db: Session = Depends(get_db)):
    logs = (
        db.query(AccessLog)
        .filter(AccessLog.patient_id == patient.id)
        .order_by(AccessLog.accessed_at.desc())
        .limit(100)
        .all()
    )
    return [
        {
            "id": str(l.id),
            "actor_name": l.actor_name,
            "actor_role": l.actor_role,
            "hospital_name": l.hospital_name,
            "reason_for_access": l.reason_for_access,
            "categories_accessed": l.categories_accessed,
            "consent_status": l.consent_status,
            "endpoint": l.endpoint,
            "accessed_at": l.accessed_at.isoformat(),
        }
        for l in logs
    ]


@router.get("/patients/me/notifications")
def get_my_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(Notification)
        .filter(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": str(n.id),
            "notification_type": n.notification_type,
            "title_en": n.title_en,
            "title_bn": n.title_bn,
            "message_en": n.message_en,
            "message_bn": n.message_bn,
            "is_read": n.is_read,
            "link_path": n.link_path,
            "created_at": n.created_at.isoformat(),
        }
        for n in rows
    ]


@router.post("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    n = db.query(Notification).filter(Notification.id == notification_id, Notification.user_id == user.id).first()
    if not n:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    n.is_read = True
    db.add(n)
    db.commit()
    return {"id": str(n.id), "is_read": True}


@router.get("/patients/me/emergency-passport")
def get_my_emergency_passport(
    patient: PatientProfile = Depends(get_current_patient),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ep = db.query(EmergencyProfile).filter(EmergencyProfile.patient_id == patient.id).first()
    if not ep:
        ep = EmergencyProfile(patient_id=patient.id)
        db.add(ep)
        db.commit()
    return _build_emergency_payload(db, patient, user, ep)


@router.put("/patients/me/emergency-passport")
def update_my_emergency_passport(
    payload: EmergencyProfileUpdate,
    patient: PatientProfile = Depends(get_current_patient),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ep = db.query(EmergencyProfile).filter(EmergencyProfile.patient_id == patient.id).first()
    if not ep:
        ep = EmergencyProfile(patient_id=patient.id)
    ep.share_allergies = payload.share_allergies
    ep.share_medicines = payload.share_medicines
    ep.share_conditions = payload.share_conditions
    ep.share_blood_group = payload.share_blood_group
    ep.share_emergency_contact = payload.share_emergency_contact
    ep.emergency_notes = payload.emergency_notes
    ep.is_active = payload.is_active
    if not payload.is_active:
        ep.token_hash = None
    db.add(ep)
    db.commit()
    return _build_emergency_payload(db, patient, user, ep)


@router.post("/patients/me/emergency-passport/qr")
def generate_emergency_passport_qr(
    patient: PatientProfile = Depends(get_current_patient),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ep = db.query(EmergencyProfile).filter(EmergencyProfile.patient_id == patient.id).first()
    if not ep:
        ep = EmergencyProfile(patient_id=patient.id)
    raw_token = generate_secure_token(24)
    ep.token_hash = hash_token(raw_token)
    ep.is_active = True
    ep.expires_at = datetime.now(timezone.utc) + timedelta(days=30)
    db.add(ep)
    log_audit_event(
        db,
        actor_user_id=user.id,
        actor_role="patient",
        event_type="emergency_qr_generated",
        patient_id=patient.id,
        summary="Patient generated/rotated revocable Emergency Health Passport QR token.",
    )
    db.commit()
    return {
        "emergency_token": raw_token,
        "expires_at": ep.expires_at.isoformat(),
        "disclosure": "This QR grants read-only access ONLY to the emergency fields you enabled (never full medical history) and can be revoked anytime.",
    }


@router.get("/emergency/{token}")
def view_public_emergency_passport(token: str, db: Session = Depends(get_db)):
    digest = hash_token(token.strip())
    ep = db.query(EmergencyProfile).filter(EmergencyProfile.token_hash == digest, EmergencyProfile.is_active.is_(True)).first()
    if not ep:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Emergency passport link is invalid or revoked.")
    if ep.expires_at:
        exp = ep.expires_at if ep.expires_at.tzinfo else ep.expires_at.replace(tzinfo=timezone.utc)
        if exp <= datetime.now(timezone.utc):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Emergency passport link has expired.")

    patient = db.query(PatientProfile).filter(PatientProfile.id == ep.patient_id, PatientProfile.deleted_at.is_(None)).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient record unavailable.")
    user = db.query(User).filter(User.id == patient.user_id).first()
    return _build_emergency_payload(db, patient, user, ep)


def _build_emergency_payload(db: Session, patient: PatientProfile, user: User, ep: EmergencyProfile) -> dict:
    allergies = (
        [{"allergen": a.allergen, "reaction": a.reaction, "severity": a.severity}
         for a in db.query(Allergy).filter(Allergy.patient_id == patient.id, Allergy.is_active.is_(True)).all()]
        if ep.share_allergies else []
    )
    medicines = (
        [{"name": m.name, "dosage": m.dosage, "frequency": m.frequency}
         for m in db.query(Medicine).filter(Medicine.patient_id == patient.id, Medicine.status == "active").all()]
        if ep.share_medicines else []
    )
    conditions = (
        [{"condition_name": d.condition_name, "status": d.status}
         for d in db.query(Diagnosis).filter(Diagnosis.patient_id == patient.id, Diagnosis.status == "active").all()]
        if ep.share_conditions else []
    )
    return {
        "patient_name": user.full_name,
        "medledger_patient_code": patient.medledger_patient_code,
        "settings": {
            "share_allergies": ep.share_allergies,
            "share_medicines": ep.share_medicines,
            "share_conditions": ep.share_conditions,
            "share_blood_group": ep.share_blood_group,
            "share_emergency_contact": ep.share_emergency_contact,
            "emergency_notes": ep.emergency_notes,
            "is_active": ep.is_active,
            "has_active_qr": bool(ep.token_hash),
            "expires_at": ep.expires_at.isoformat() if ep.expires_at else None,
        },
        "critical_allergies": allergies,
        "current_medicines": medicines,
        "major_conditions": conditions,
        "blood_group": (patient.blood_group if patient.blood_group_confirmed else f"{patient.blood_group} (Unconfirmed)") if (ep.share_blood_group and patient.blood_group) else None,
        "emergency_contact": (
            {"name": patient.emergency_contact_name, "phone": patient.emergency_contact_phone}
            if ep.share_emergency_contact else None
        ),
        "emergency_notes": ep.emergency_notes,
    }
