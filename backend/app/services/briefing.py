from datetime import date, datetime, timezone
from typing import Any
import uuid

from sqlalchemy.orm import Session

from app.models import (
    Allergy,
    Consultation,
    Diagnosis,
    Followup,
    Investigation,
    Medicine,
    PatientProfile,
    TreatmentOutcome,
    User,
)
from app.services import clinical_engine, memory


def build_medical_briefing(
    db: Session,
    *,
    patient: PatientProfile,
    patient_user: User,
    reason_for_consultation: str,
) -> dict[str, Any]:
    """Assemble the <30-second doctor-facing briefing from PostgreSQL + Geniffy Path 1."""
    if not reason_for_consultation or not reason_for_consultation.strip():
        raise ValueError("Reason for consultation is required.")

    # 1. Retrieve Geniffy Path 1 memory briefing
    mem_brief = memory.generate_memory_briefing(
        db,
        patient_id=patient.id,
        reason_for_consultation=reason_for_consultation,
    )

    # 2. Structured PostgreSQL records (source of truth)
    allergies = (
        db.query(Allergy)
        .filter(Allergy.patient_id == patient.id, Allergy.is_active.is_(True))
        .order_by(Allergy.recorded_date.desc())
        .all()
    )
    medicines = (
        db.query(Medicine)
        .filter(Medicine.patient_id == patient.id)
        .order_by(Medicine.prescribed_date.desc())
        .all()
    )
    diagnoses = (
        db.query(Diagnosis)
        .filter(Diagnosis.patient_id == patient.id)
        .order_by(Diagnosis.diagnosed_date.desc())
        .all()
    )
    outcomes = (
        db.query(TreatmentOutcome)
        .filter(TreatmentOutcome.patient_id == patient.id)
        .order_by(TreatmentOutcome.recorded_date.desc())
        .all()
    )
    investigations = (
        db.query(Investigation)
        .filter(Investigation.patient_id == patient.id)
        .order_by(Investigation.ordered_date.desc())
        .limit(10)
        .all()
    )
    followups = (
        db.query(Followup)
        .filter(Followup.patient_id == patient.id, Followup.status == "pending")
        .order_by(Followup.due_date.asc())
        .all()
    )
    consultations = (
        db.query(Consultation)
        .filter(Consultation.patient_id == patient.id)
        .order_by(Consultation.visit_date.desc())
        .limit(5)
        .all()
    )

    conflicts = clinical_engine.detect_discrepancies_and_conflicts(db, patient_id=patient.id)

    current_medicines = [m for m in medicines if m.status in ("active", "patient_reported", "unknown")]
    previous_medicines = [m for m in medicines if m.status in ("discontinued_by_doctor", "stopped_by_patient")]
    ongoing_conditions = [d for d in diagnoses if d.status in ("active", "suspected")]
    previous_diagnoses = [d for d in diagnoses if d.status in ("resolved", "ruled_out")]

    age_display = "Not recorded"
    if patient.date_of_birth:
        today = date.today()
        age = today.year - patient.date_of_birth.year - (
            (today.month, today.day) < (patient.date_of_birth.month, patient.date_of_birth.day)
        )
        age_display = f"{age} yrs"

    overview = {
        "patient_id": str(patient.id),
        "medledger_patient_code": patient.medledger_patient_code,
        "full_name": patient_user.full_name,
        "age": age_display,
        "gender": patient.gender or "Not recorded",
        "blood_group": (
            f"{patient.blood_group} (Confirmed)"
            if patient.blood_group and patient.blood_group_confirmed
            else (f"{patient.blood_group} (Unconfirmed)" if patient.blood_group else "Not recorded")
        ),
        "district": patient.district or "Not recorded",
        "reason_for_consultation": reason_for_consultation.strip(),
        "total_visits_recorded": db.query(Consultation).filter(Consultation.patient_id == patient.id).count(),
    }

    # Concise bilingual summary strings built strictly from verified/recorded facts (never hallucinated)
    allergy_names = ", ".join(a.allergen for a in allergies) if allergies else "None recorded"
    active_med_names = ", ".join(f"{m.name} ({m.dosage or 'dose unknown'})" for m in current_medicines) if current_medicines else "None recorded"
    ongoing_names = ", ".join(d.condition_name for d in ongoing_conditions) if ongoing_conditions else "None recorded"

    summary_en = (
        f"Reason: {reason_for_consultation.strip()}. "
        f"Recorded allergies: {allergy_names}. "
        f"Current medicines: {active_med_names}. "
        f"Ongoing conditions: {ongoing_names}. "
        f"Pending follow-ups: {len(followups)}. "
        f"Safety/discrepancy alerts: {len(conflicts)}."
    )
    summary_bn = (
        f"পরামর্শের কারণ: {reason_for_consultation.strip()}। "
        f"নথিভুক্ত অ্যালার্জি: {allergy_names if allergies else 'কোনো অ্যালার্জি নথিভুক্ত নেই'}। "
        f"বর্তমান ওষুধ: {active_med_names if current_medicines else 'কোনো বর্তমান ওষুধ নথিভুক্ত নেই'}। "
        f"চলমান রোগ: {ongoing_names if ongoing_conditions else 'নথিভুক্ত নয়'}। "
        f"বাকি ফলো-আপ: {len(followups)}টি। সতর্কতা: {len(conflicts)}টি।"
    )

    return {
        "patient_overview": overview,
        "critical_allergies": [
            {
                "id": str(a.id),
                "allergen": a.allergen,
                "reaction": a.reaction or "Not recorded",
                "severity": a.severity,
                "recorded_date": a.recorded_date.isoformat(),
                "source_type": a.source_type,
                "author_name": a.author_name,
                "verification_status": a.verification_status,
            }
            for a in allergies
        ],
        "current_medicines": [_serialize_medicine(m) for m in current_medicines],
        "previous_medicines": [_serialize_medicine(m) for m in previous_medicines],
        "ongoing_conditions": [_serialize_diagnosis(d) for d in ongoing_conditions],
        "relevant_previous_diagnoses": [_serialize_diagnosis(d) for d in previous_diagnoses],
        "treatment_outcomes": [
            {
                "id": str(o.id),
                "treatment_name": o.treatment_name,
                "outcome_status": o.outcome_status,
                "side_effects": o.side_effects or "Not recorded",
                "patient_feedback": o.patient_feedback or "Not recorded",
                "doctor_notes": o.doctor_notes or "Not recorded",
                "recorded_date": o.recorded_date.isoformat(),
                "recorded_by_name": o.recorded_by_name,
                "source_type": o.source_type,
                "verification_status": o.verification_status,
            }
            for o in outcomes
        ],
        "recent_investigations": [
            {
                "id": str(inv.id),
                "test_name": inv.test_name,
                "ordered_date": inv.ordered_date.isoformat(),
                "completed_date": inv.completed_date.isoformat() if inv.completed_date else None,
                "hospital_or_lab": inv.hospital_or_lab or "Not recorded",
                "status": inv.status,
                "source_type": inv.source_type,
                "verification_status": inv.verification_status,
                "results": [
                    {
                        "parameter_name": r.parameter_name,
                        "result_value": r.result_value,
                        "unit": r.unit,
                        "reference_range": r.reference_range,
                        "abnormal_flag": r.abnormal_flag,
                    }
                    for r in inv.results
                ],
            }
            for inv in investigations
        ],
        "pending_followups": [
            {
                "id": str(f.id),
                "title": f.title,
                "due_date": f.due_date.isoformat(),
                "hospital_name": f.hospital_name or "Not recorded",
                "doctor_name": f.doctor_name or "Not recorded",
                "instructions": f.instructions or "Not recorded",
                "unresolved_questions": f.unresolved_questions,
            }
            for f in followups
        ],
        "recent_visits": [
            {
                "id": str(c.id),
                "visit_date": c.visit_date.isoformat(),
                "hospital_name": c.hospital_name,
                "doctor_name": c.doctor_name or "Not recorded",
                "reason_for_visit": c.reason_for_visit,
                "clinical_notes": c.clinical_notes,
                "source_type": c.source_type,
                "verification_status": c.verification_status,
            }
            for c in consultations
        ],
        "conflicts_and_uncertainties": conflicts,
        "bilingual_briefing": {
            "en": summary_en,
            "bn": summary_bn,
        },
        "memory_retrieval": {
            "space_id": mem_brief["space_id"],
            "mode": mem_brief["mode"],
            "mock_notice": mem_brief.get("mock_notice"),
            "retrieved_at": mem_brief["retrieved_at"],
            "briefing_text": mem_brief["briefing_text"],
            "delimited_memory": mem_brief["delimited_memory"],
        },
        "clinical_responsibility_notice": (
            "MedLedger provides structured historical context and deterministic alerts. "
            "Missing items are marked 'Not recorded' or 'Unknown'. The treating doctor remains responsible for clinical decisions."
        ),
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }


def _serialize_medicine(m: Medicine) -> dict[str, Any]:
    return {
        "id": str(m.id),
        "name": m.name,
        "dosage": m.dosage or "Not recorded",
        "frequency": m.frequency or "Not recorded",
        "duration": m.duration or "Not recorded",
        "prescribed_date": m.prescribed_date.isoformat(),
        "prescribing_doctor": m.prescribing_doctor or "Not recorded",
        "hospital_name": m.hospital_name or "Not recorded",
        "status": m.status,
        "side_effects": m.side_effects,
        "patient_response": m.patient_response,
        "doctor_outcome": m.doctor_outcome,
        "source_type": m.source_type,
        "verification_status": m.verification_status,
    }


def _serialize_diagnosis(d: Diagnosis) -> dict[str, Any]:
    return {
        "id": str(d.id),
        "condition_name": d.condition_name,
        "status": d.status,
        "diagnosed_date": d.diagnosed_date.isoformat(),
        "source_type": d.source_type,
        "author_name": d.author_name,
        "verification_status": d.verification_status,
    }
