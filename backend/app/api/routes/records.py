from datetime import date
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, verify_active_doctor_consent
from app.models import (
    Allergy,
    Consultation,
    Diagnosis,
    DoctorProfile,
    Followup,
    Investigation,
    InvestigationResult,
    MedicationEvent,
    Medicine,
    PatientProfile,
    TreatmentOutcome,
    User,
)
from app.schemas.all import (
    AllergyCreateRequest,
    FollowupCreateRequest,
    InvestigationCreateRequest,
    MedicineCreateRequest,
    MedicineStatusUpdateRequest,
    ParseTextRequest,
    TreatmentOutcomeCreateRequest,
    VisitCreateRequest,
    VisitUpdateRequest,
)
from app.services import gemini_service, memory
from app.services.audit import log_audit_event
from app.services.document_processor import _heuristic_parse_medical_text

router = APIRouter(tags=["Medical Records"])


def _resolve_target_patient_for_write(
    db: Session,
    *,
    user: User,
    patient_id: Optional[uuid.UUID],
    required_category: Optional[str] = None,
) -> tuple[PatientProfile, User, str, Optional[DoctorProfile]]:
    """Enforce backend ownership or active verified-doctor consent before writing any record."""
    if user.role == "patient":
        patient = (
            db.query(PatientProfile)
            .filter(PatientProfile.user_id == user.id, PatientProfile.deleted_at.is_(None))
            .first()
        )
        if not patient:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found.")
        return patient, user, "patient_reported", None

    if user.role == "doctor":
        doctor = db.query(DoctorProfile).filter(DoctorProfile.user_id == user.id).first()
        if not doctor or doctor.verification_status != "verified":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Doctor must be verified.")
        if not patient_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="patient_id is required for doctor entries.")
        patient = (
            db.query(PatientProfile)
            .filter(PatientProfile.id == patient_id, PatientProfile.deleted_at.is_(None))
            .first()
        )
        if not patient:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found.")
        verify_active_doctor_consent(db, doctor, patient.id, required_category=required_category)
        patient_user = db.query(User).filter(User.id == patient.user_id).first()
        return patient, patient_user or user, "verified", doctor

    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Role cannot write patient medical records.")


@router.post("/records/parse-text")
def parse_unstructured_text(payload: ParseTextRequest, _user: User = Depends(get_current_user)):
    """Suggest structured medical fields from natural-language text (marked ai_extracted_pending for user review)."""
    parsed, gem_err = gemini_service.parse_medical_text_with_gemini(payload.text, payload.language)
    engine = "gemini"
    if not parsed:
        parsed = _heuristic_parse_medical_text(payload.text, "text_entry")
        engine = "heuristic_fallback"
        if gem_err:
            parsed["gemini_error"] = gem_err
    parsed["extractor_engine"] = engine
    parsed["original_text"] = payload.text
    parsed["language"] = payload.language
    parsed["verification_status"] = "ai_extracted_pending"
    return parsed


@router.post("/visits", status_code=status.HTTP_201_CREATED)
def create_visit(
    payload: VisitCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    patient, patient_user, ver_status, doctor = _resolve_target_patient_for_write(
        db, user=user, patient_id=payload.patient_id
    )
    author_name = user.full_name
    source_type = "doctor_entry" if doctor else payload.source_type

    visit = Consultation(
        patient_id=patient.id,
        doctor_id=doctor.id if doctor else None,
        hospital_name=payload.hospital_name.strip(),
        doctor_name=payload.doctor_name or (user.full_name if doctor else None),
        visit_date=payload.visit_date,
        reason_for_visit=payload.reason_for_visit.strip(),
        clinical_notes=payload.clinical_notes,
        original_text=payload.original_text,
        language=payload.language if payload.language in ("en", "bn") else "en",
        source_type=source_type,
        author_name=author_name,
        verification_status=ver_status,
        created_by_user_id=user.id,
    )
    db.add(visit)
    db.flush()

    memory_chunks: list[tuple[str, str]] = [
        (
            "visit",
            f"Visited {visit.hospital_name} ({visit.doctor_name or 'Doctor unspecified'}). "
            f"Reason: {visit.reason_for_visit}. Notes: {visit.clinical_notes or 'None'}.",
        )
    ]

    if payload.diagnosis and payload.diagnosis.strip():
        diag = Diagnosis(
            patient_id=patient.id,
            consultation_id=visit.id,
            condition_name=payload.diagnosis.strip(),
            status=payload.diagnosis_status,
            diagnosed_date=payload.visit_date,
            source_type=source_type,
            author_name=author_name,
            verification_status=ver_status,
            original_text=payload.original_text,
        )
        db.add(diag)
        memory_chunks.append(("diagnosis", f"Diagnosis: {diag.condition_name} (status: {diag.status})."))

    for m in payload.medicines:
        med = Medicine(
            patient_id=patient.id,
            consultation_id=visit.id,
            name=m.name.strip(),
            generic_name=m.generic_name,
            dosage=m.dosage,
            frequency=m.frequency,
            duration=m.duration,
            prescribed_date=m.prescribed_date or payload.visit_date,
            start_date=m.prescribed_date or payload.visit_date,
            prescribing_doctor=visit.doctor_name,
            hospital_name=visit.hospital_name,
            status=m.status if doctor else ("patient_reported" if m.status == "active" else m.status),
            side_effects=m.side_effects,
            patient_response=m.patient_response,
            doctor_outcome=m.doctor_outcome,
            source_type=source_type,
            author_name=author_name,
            verification_status=ver_status,
        )
        db.add(med)
        db.flush()
        db.add(
            MedicationEvent(
                medicine_id=med.id,
                patient_id=patient.id,
                event_type="prescribed",
                new_status=med.status,
                new_dosage=med.dosage,
                reason=payload.reason_for_visit,
                recorded_by_name=author_name,
                recorded_by_role=user.role,
                event_date=med.prescribed_date,
                source_type=source_type,
                verification_status=ver_status,
            )
        )
        memory_chunks.append(
            ("medicine", f"Medicine: {med.name} {med.dosage or ''} {med.frequency or ''} ({med.status}).")
        )

    for a in payload.allergies:
        allergy = Allergy(
            patient_id=patient.id,
            allergen=a.allergen.strip(),
            reaction=a.reaction,
            severity=a.severity,
            recorded_date=a.recorded_date or payload.visit_date,
            source_type=source_type,
            author_name=author_name,
            verification_status=ver_status,
            notes=a.notes,
        )
        db.add(allergy)
        memory_chunks.append(
            ("allergy", f"Allergy: {allergy.allergen} (reaction: {allergy.reaction or 'not recorded'}, severity: {allergy.severity}).")
        )

    for inv_in in payload.investigations:
        inv = Investigation(
            patient_id=patient.id,
            consultation_id=visit.id,
            test_name=inv_in.test_name.strip(),
            test_category=inv_in.test_category,
            ordered_date=inv_in.ordered_date or payload.visit_date,
            completed_date=inv_in.completed_date,
            hospital_or_lab=inv_in.hospital_or_lab or visit.hospital_name,
            status=inv_in.status,
            source_type=source_type,
            author_name=author_name,
            verification_status=ver_status,
            notes=inv_in.notes,
        )
        db.add(inv)
        db.flush()
        res_texts = []
        for r in inv_in.results:
            db.add(
                InvestigationResult(
                    investigation_id=inv.id,
                    patient_id=patient.id,
                    parameter_name=r.parameter_name,
                    result_value=r.result_value,
                    unit=r.unit,
                    reference_range=r.reference_range,
                    abnormal_flag=r.abnormal_flag,
                    result_date=inv_in.completed_date or inv.ordered_date,
                )
            )
            res_texts.append(f"{r.parameter_name}: {r.result_value} {r.unit or ''}".strip())
        memory_chunks.append(
            ("investigation", f"Investigation: {inv.test_name} ({inv.status}). Results: {'; '.join(res_texts) or 'Pending'}.")
        )

    if payload.followup_title and payload.followup_due_date:
        fu = Followup(
            patient_id=patient.id,
            consultation_id=visit.id,
            title=payload.followup_title.strip(),
            due_date=payload.followup_due_date,
            hospital_name=visit.hospital_name,
            doctor_name=visit.doctor_name,
            instructions=payload.followup_instructions,
            source_type=source_type,
            author_name=author_name,
        )
        db.add(fu)
        memory_chunks.append(("followup", f"Follow-up due {fu.due_date.isoformat()}: {fu.title}."))

    db.flush()

    memory_results = []
    for idx, (cat, text) in enumerate(memory_chunks):
        res = memory.remember(
            db,
            patient_id=patient.id,
            category=cat,
            content=text,
            source_type=source_type,
            author_name=author_name,
            verification_status=ver_status,
            event_date=payload.visit_date.isoformat(),
            hospital_name=visit.hospital_name,
            idempotency_key=f"visit-{visit.id}-{idx}",
            patient_name=patient_user.full_name,
        )
        memory_results.append(res)

    log_audit_event(
        db,
        actor_user_id=user.id,
        actor_role=user.role,
        event_type="visit_created",
        target_type="consultation",
        target_id=str(visit.id),
        patient_id=patient.id,
        summary=f"Recorded consultation at {visit.hospital_name}.",
    )
    db.commit()

    return {
        "visit_id": str(visit.id),
        "patient_id": str(patient.id),
        "verification_status": visit.verification_status,
        "memory_sync": memory_results,
    }


@router.get("/visits")
def list_visits(
    patient_id: Optional[uuid.UUID] = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if user.role == "patient":
        patient = db.query(PatientProfile).filter(PatientProfile.user_id == user.id).first()
        if not patient:
            return []
        target_id = patient.id
    elif user.role == "doctor":
        if not patient_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="patient_id is required.")
        doctor = db.query(DoctorProfile).filter(DoctorProfile.user_id == user.id).first()
        if not doctor or doctor.verification_status != "verified":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Verified doctor required.")
        verify_active_doctor_consent(db, doctor, patient_id)
        target_id = patient_id
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admins do not have unrestricted access to clinical visits.")

    rows = (
        db.query(Consultation)
        .filter(Consultation.patient_id == target_id)
        .order_by(Consultation.visit_date.desc())
        .all()
    )
    return [
        {
            "id": str(c.id),
            "visit_date": c.visit_date.isoformat(),
            "hospital_name": c.hospital_name,
            "doctor_name": c.doctor_name,
            "reason_for_visit": c.reason_for_visit,
            "clinical_notes": c.clinical_notes,
            "source_type": c.source_type,
            "author_name": c.author_name,
            "verification_status": c.verification_status,
        }
        for c in rows
    ]


@router.get("/visits/{visit_id}")
def get_visit_detail(
    visit_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    visit = db.query(Consultation).filter(Consultation.id == visit_id).first()
    if not visit:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Visit not found.")

    if user.role == "patient":
        patient = db.query(PatientProfile).filter(PatientProfile.user_id == user.id).first()
        if not patient or visit.patient_id != patient.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    elif user.role == "doctor":
        doctor = db.query(DoctorProfile).filter(DoctorProfile.user_id == user.id).first()
        if not doctor or doctor.verification_status != "verified":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Verified doctor required.")
        verify_active_doctor_consent(db, doctor, visit.patient_id)
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    return {
        "id": str(visit.id),
        "patient_id": str(visit.patient_id),
        "visit_date": visit.visit_date.isoformat(),
        "hospital_name": visit.hospital_name,
        "doctor_name": visit.doctor_name,
        "reason_for_visit": visit.reason_for_visit,
        "clinical_notes": visit.clinical_notes,
        "original_text": visit.original_text,
        "source_type": visit.source_type,
        "author_name": visit.author_name,
        "verification_status": visit.verification_status,
    }


@router.patch("/visits/{visit_id}")
def update_visit(
    visit_id: uuid.UUID,
    payload: VisitUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    visit = db.query(Consultation).filter(Consultation.id == visit_id).first()
    if not visit:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Visit not found.")
    _resolve_target_patient_for_write(db, user=user, patient_id=visit.patient_id)

    if payload.clinical_notes is not None:
        visit.clinical_notes = payload.clinical_notes
    if payload.reason_for_visit is not None:
        visit.reason_for_visit = payload.reason_for_visit
    db.add(visit)
    db.commit()
    return {"id": str(visit.id), "updated": True}


@router.post("/medicines", status_code=status.HTTP_201_CREATED)
def add_medicine(
    payload: MedicineCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    patient, patient_user, ver_status, doctor = _resolve_target_patient_for_write(
        db, user=user, patient_id=payload.patient_id
    )
    prescribed = payload.prescribed_date or date.today()
    med = Medicine(
        patient_id=patient.id,
        consultation_id=payload.consultation_id,
        name=payload.name.strip(),
        generic_name=payload.generic_name,
        dosage=payload.dosage,
        frequency=payload.frequency,
        duration=payload.duration,
        prescribed_date=prescribed,
        start_date=prescribed,
        prescribing_doctor=payload.prescribing_doctor or (user.full_name if doctor else None),
        hospital_name=payload.hospital_name or (doctor.hospital_name if doctor else None),
        status=payload.status if doctor else ("patient_reported" if payload.status == "active" else payload.status),
        side_effects=payload.side_effects,
        patient_response=payload.patient_response,
        doctor_outcome=payload.doctor_outcome,
        source_type="doctor_entry" if doctor else payload.source_type,
        author_name=user.full_name,
        verification_status=ver_status,
    )
    db.add(med)
    db.flush()

    db.add(
        MedicationEvent(
            medicine_id=med.id,
            patient_id=patient.id,
            event_type="prescribed",
            new_status=med.status,
            new_dosage=med.dosage,
            recorded_by_name=user.full_name,
            recorded_by_role=user.role,
            event_date=prescribed,
            source_type=med.source_type,
            verification_status=ver_status,
        )
    )
    mem_res = memory.remember(
        db,
        patient_id=patient.id,
        category="medicine",
        content=f"Medicine recorded: {med.name} {med.dosage or ''} {med.frequency or ''} (status: {med.status}).",
        source_type=med.source_type,
        author_name=user.full_name,
        verification_status=ver_status,
        event_date=prescribed.isoformat(),
        hospital_name=med.hospital_name,
        idempotency_key=f"med-{med.id}",
        patient_name=patient_user.full_name,
    )
    db.commit()
    return {"id": str(med.id), "status": med.status, "memory_sync": mem_res}


@router.patch("/medicines/{medicine_id}/status")
def update_medicine_status(
    medicine_id: uuid.UUID,
    payload: MedicineStatusUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Preserve prior medication history by appending a new MedicationEvent rather than overwriting history."""
    med = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medicine not found.")
    patient, patient_user, ver_status, doctor = _resolve_target_patient_for_write(
        db, user=user, patient_id=med.patient_id
    )

    prev_status = med.status
    prev_dosage = med.dosage
    med.status = payload.status
    if payload.dosage is not None:
        med.dosage = payload.dosage
    if payload.side_effects is not None:
        med.side_effects = payload.side_effects
    if payload.patient_response is not None:
        med.patient_response = payload.patient_response
    if payload.doctor_outcome is not None:
        med.doctor_outcome = payload.doctor_outcome
    if payload.status in ("discontinued_by_doctor", "stopped_by_patient"):
        med.end_date = date.today()
    db.add(med)

    ev_type = "dose_changed" if (payload.dosage and payload.dosage != prev_dosage) else payload.status
    ev = MedicationEvent(
        medicine_id=med.id,
        patient_id=patient.id,
        event_type=ev_type,
        previous_status=prev_status,
        new_status=payload.status,
        previous_dosage=prev_dosage,
        new_dosage=med.dosage,
        reason=payload.reason,
        recorded_by_name=user.full_name,
        recorded_by_role=user.role,
        event_date=date.today(),
        source_type="doctor_entry" if doctor else "patient_update",
        verification_status=ver_status,
    )
    db.add(ev)
    db.flush()

    mem_res = memory.remember(
        db,
        patient_id=patient.id,
        category="medicine",
        content=(
            f"Medication status update for {med.name}: changed from '{prev_status}' to '{payload.status}'. "
            f"Reason: {payload.reason or 'Not recorded'}. Side effects: {payload.side_effects or 'None reported'}."
        ),
        source_type=ev.source_type,
        author_name=user.full_name,
        verification_status=ver_status,
        event_date=date.today().isoformat(),
        hospital_name=med.hospital_name,
        idempotency_key=f"med-event-{ev.id}",
        patient_name=patient_user.full_name,
    )
    db.commit()
    return {"id": str(med.id), "previous_status": prev_status, "new_status": med.status, "memory_sync": mem_res}


@router.post("/allergies", status_code=status.HTTP_201_CREATED)
def add_allergy(
    payload: AllergyCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    patient, patient_user, ver_status, doctor = _resolve_target_patient_for_write(
        db, user=user, patient_id=payload.patient_id
    )
    rec_date = payload.recorded_date or date.today()
    allergy = Allergy(
        patient_id=patient.id,
        allergen=payload.allergen.strip(),
        reaction=payload.reaction,
        severity=payload.severity,
        recorded_date=rec_date,
        source_type="doctor_entry" if doctor else payload.source_type,
        author_name=user.full_name,
        verification_status=ver_status,
        notes=payload.notes,
    )
    db.add(allergy)
    db.flush()
    mem_res = memory.remember(
        db,
        patient_id=patient.id,
        category="allergy",
        content=f"Allergy recorded: {allergy.allergen} (reaction: {allergy.reaction or 'not recorded'}, severity: {allergy.severity}).",
        source_type=allergy.source_type,
        author_name=user.full_name,
        verification_status=ver_status,
        event_date=rec_date.isoformat(),
        idempotency_key=f"allergy-{allergy.id}",
        patient_name=patient_user.full_name,
    )
    db.commit()
    return {"id": str(allergy.id), "allergen": allergy.allergen, "memory_sync": mem_res}


@router.post("/investigations", status_code=status.HTTP_201_CREATED)
def add_investigation(
    payload: InvestigationCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    patient, patient_user, ver_status, doctor = _resolve_target_patient_for_write(
        db, user=user, patient_id=payload.patient_id
    )
    ord_date = payload.ordered_date or date.today()
    inv = Investigation(
        patient_id=patient.id,
        consultation_id=payload.consultation_id,
        test_name=payload.test_name.strip(),
        test_category=payload.test_category,
        ordered_date=ord_date,
        completed_date=payload.completed_date,
        hospital_or_lab=payload.hospital_or_lab or (doctor.hospital_name if doctor else None),
        status=payload.status,
        source_type="doctor_entry" if doctor else payload.source_type,
        author_name=user.full_name,
        verification_status=ver_status,
        notes=payload.notes,
    )
    db.add(inv)
    db.flush()

    res_texts = []
    for r in payload.results:
        db.add(
            InvestigationResult(
                investigation_id=inv.id,
                patient_id=patient.id,
                parameter_name=r.parameter_name,
                result_value=r.result_value,
                unit=r.unit,
                reference_range=r.reference_range,
                abnormal_flag=r.abnormal_flag,
                result_date=payload.completed_date or ord_date,
            )
        )
        res_texts.append(f"{r.parameter_name}: {r.result_value} {r.unit or ''}".strip())

    mem_res = memory.remember(
        db,
        patient_id=patient.id,
        category="investigation",
        content=f"Investigation: {inv.test_name} ({inv.status}) at {inv.hospital_or_lab or 'unspecified lab'}. Results: {'; '.join(res_texts) or 'Pending'}.",
        source_type=inv.source_type,
        author_name=user.full_name,
        verification_status=ver_status,
        event_date=ord_date.isoformat(),
        hospital_name=inv.hospital_or_lab,
        idempotency_key=f"inv-{inv.id}",
        patient_name=patient_user.full_name,
    )
    db.commit()
    return {"id": str(inv.id), "test_name": inv.test_name, "memory_sync": mem_res}


@router.post("/treatment-outcomes", status_code=status.HTTP_201_CREATED)
def add_treatment_outcome(
    payload: TreatmentOutcomeCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    patient, patient_user, ver_status, doctor = _resolve_target_patient_for_write(
        db, user=user, patient_id=payload.patient_id
    )
    rec_date = payload.recorded_date or date.today()
    out = TreatmentOutcome(
        patient_id=patient.id,
        consultation_id=payload.consultation_id,
        medicine_id=payload.medicine_id,
        treatment_name=payload.treatment_name.strip(),
        outcome_status=payload.outcome_status,
        side_effects=payload.side_effects,
        patient_feedback=payload.patient_feedback,
        doctor_notes=payload.doctor_notes,
        recorded_date=rec_date,
        recorded_by_name=user.full_name,
        source_type="doctor_entry" if doctor else "patient_feedback",
        verification_status=ver_status,
    )
    db.add(out)
    db.flush()

    mem_res = memory.remember(
        db,
        patient_id=patient.id,
        category="outcome",
        content=(
            f"Treatment outcome for {out.treatment_name}: {out.outcome_status}. "
            f"Side effects: {out.side_effects or 'None'}. Notes: {out.doctor_notes or out.patient_feedback or 'None'}."
        ),
        source_type=out.source_type,
        author_name=user.full_name,
        verification_status=ver_status,
        event_date=rec_date.isoformat(),
        idempotency_key=f"outcome-{out.id}",
        patient_name=patient_user.full_name,
    )
    db.commit()
    return {"id": str(out.id), "outcome_status": out.outcome_status, "memory_sync": mem_res}


@router.post("/followups", status_code=status.HTTP_201_CREATED)
def add_followup(
    payload: FollowupCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    patient, patient_user, ver_status, doctor = _resolve_target_patient_for_write(
        db, user=user, patient_id=payload.patient_id
    )
    fu = Followup(
        patient_id=patient.id,
        consultation_id=payload.consultation_id,
        title=payload.title.strip(),
        due_date=payload.due_date,
        hospital_name=payload.hospital_name or (doctor.hospital_name if doctor else None),
        doctor_name=payload.doctor_name or (user.full_name if doctor else None),
        specialist_type=payload.specialist_type,
        instructions=payload.instructions,
        unresolved_questions=payload.unresolved_questions,
        status="pending",
        source_type="doctor_entry" if doctor else "text",
        author_name=user.full_name,
    )
    db.add(fu)
    db.flush()

    mem_res = memory.remember(
        db,
        patient_id=patient.id,
        category="followup",
        content=f"Follow-up scheduled for {fu.due_date.isoformat()}: {fu.title}. Instructions: {fu.instructions or 'None'}.",
        source_type=fu.source_type,
        author_name=user.full_name,
        verification_status=ver_status,
        event_date=fu.due_date.isoformat(),
        hospital_name=fu.hospital_name,
        idempotency_key=f"fu-{fu.id}",
        patient_name=patient_user.full_name,
    )
    db.commit()
    return {"id": str(fu.id), "status": fu.status, "memory_sync": mem_res}
