"""Deterministic clinical safety and conflict-checking engine for MedLedger MVP.

This engine uses only verified/recorded patient history and explicitly configured demo rules.
It does NOT claim comprehensive drug-interaction or clinical allergy coverage.
"""
from datetime import date, timedelta
from typing import Any, Optional
import uuid

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import Allergy, Investigation, Medicine, TreatmentOutcome


# Explicitly configured cross-reactivity / class-membership rules for MVP demonstration.
# Keys are recorded allergen substrings (lowercased); values are lists of matching drug names/substrings.
EXPLICIT_ALLERGY_CROSS_REACTIVITY: dict[str, list[str]] = {
    "penicillin": ["amoxicillin", "ampicillin", "amoxycillin", "augmentin", "co-amoxiclav", "piperacillin", "penicillin"],
    "amoxicillin": ["penicillin", "ampicillin", "augmentin", "co-amoxiclav", "amoxicillin", "amoxycillin"],
    "sulfa": ["sulfamethoxazole", "cotrimoxazole", "bactrim", "septran", "sulfasalazine", "sulfa"],
    "sulfonamide": ["sulfamethoxazole", "cotrimoxazole", "bactrim", "septran", "sulfasalazine"],
    "aspirin": ["aspirin", "ecosprin", "ibuprofen", "diclofenac", "naproxen", "nsaid"],
    "nsaid": ["ibuprofen", "diclofenac", "naproxen", "aceclofenac", "aspirin", "ketorolac"],
    "cephalosporin": ["ceftriaxone", "cefixime", "cefuroxime", "cephalexin", "cefpodoxime"],
}

# Canonical aliases for common repeated investigation detection
INVESTIGATION_ALIASES: dict[str, str] = {
    "cbc": "complete blood count",
    "complete blood count": "complete blood count",
    "complete haemogram": "complete blood count",
    "hemogram": "complete blood count",
    "lft": "liver function test",
    "liver function test": "liver function test",
    "kft": "kidney function test",
    "rft": "kidney function test",
    "renal function test": "kidney function test",
    "kidney function test": "kidney function test",
    "hba1c": "hba1c",
    "glycated hemoglobin": "hba1c",
    "chest x-ray": "chest x-ray",
    "cxr": "chest x-ray",
    "xray chest": "chest x-ray",
    "tsh": "thyroid function test",
    "thyroid profile": "thyroid function test",
    "lipid profile": "lipid profile",
    "crp": "c-reactive protein",
    "dengue ns1": "dengue ns1",
}


def _normalize(text: Optional[str]) -> str:
    return (text or "").strip().lower()


def _canonical_test_name(test_name: str) -> str:
    norm = _normalize(test_name)
    for key, canonical in INVESTIGATION_ALIASES.items():
        if key in norm:
            return canonical
    return norm


def check_allergy_for_medicine(
    db: Session,
    *,
    patient_id: uuid.UUID,
    proposed_medicine: str,
) -> dict[str, Any]:
    """Check proposed medicine against recorded patient allergies (exact + explicit MVP rules)."""
    proposed_norm = _normalize(proposed_medicine)
    allergies = (
        db.query(Allergy)
        .filter(Allergy.patient_id == patient_id, Allergy.is_active.is_(True))
        .all()
    )

    alerts: list[dict[str, Any]] = []
    for allergy in allergies:
        allergen_norm = _normalize(allergy.allergen)
        if not allergen_norm:
            continue

        matched_rule = None
        if allergen_norm in proposed_norm or proposed_norm in allergen_norm:
            matched_rule = f"Exact or direct ingredient match with recorded allergy '{allergy.allergen}'."
        else:
            for rule_allergen, related_drugs in EXPLICIT_ALLERGY_CROSS_REACTIVITY.items():
                if rule_allergen in allergen_norm and any(drug in proposed_norm for drug in related_drugs):
                    matched_rule = (
                        f"Explicitly configured cross-reactivity rule: recorded allergy '{allergy.allergen}' "
                        f"flagged for '{proposed_medicine}'."
                    )
                    break

        if matched_rule:
            alerts.append(
                {
                    "alert_type": "allergy_conflict",
                    "severity": "critical" if allergy.severity in ("severe", "moderate") else "warning",
                    "allergy_id": str(allergy.id),
                    "allergen": allergy.allergen,
                    "reaction": allergy.reaction,
                    "recorded_severity": allergy.severity,
                    "recorded_date": allergy.recorded_date.isoformat(),
                    "source_type": allergy.source_type,
                    "author_name": allergy.author_name,
                    "verification_status": allergy.verification_status,
                    "reason": matched_rule,
                    "requires_doctor_acknowledgement": True,
                    "recommended_action": "Review allergy history and reaction before prescribing.",
                }
            )

    return {
        "proposed_medicine": proposed_medicine,
        "has_alerts": len(alerts) > 0,
        "alerts": alerts,
        "disclaimer": (
            "MedLedger checks recorded allergies against exact matches and explicitly configured MVP cross-reactivity rules. "
            "It does not detect every possible drug allergy or interaction. Clinical judgment remains with the doctor."
        ),
    }


def check_repeated_investigation(
    db: Session,
    *,
    patient_id: uuid.UUID,
    test_name: str,
    lookback_days: Optional[int] = None,
) -> dict[str, Any]:
    """Warn if an equivalent investigation was recorded within the lookback window."""
    settings = get_settings()
    days = lookback_days if lookback_days is not None else settings.CLINICAL_REPEAT_INVESTIGATION_DAYS
    cutoff = date.today() - timedelta(days=days)
    target_canonical = _canonical_test_name(test_name)

    recent_tests = (
        db.query(Investigation)
        .filter(
            Investigation.patient_id == patient_id,
            Investigation.ordered_date >= cutoff,
        )
        .order_by(Investigation.ordered_date.desc())
        .all()
    )

    warnings: list[dict[str, Any]] = []
    for inv in recent_tests:
        if _canonical_test_name(inv.test_name) == target_canonical:
            result_summaries = [
                f"{r.parameter_name}: {r.result_value} {r.unit or ''}".strip()
                for r in inv.results
            ]
            warnings.append(
                {
                    "alert_type": "repeated_investigation",
                    "severity": "warning",
                    "investigation_id": str(inv.id),
                    "test_name": inv.test_name,
                    "ordered_date": inv.ordered_date.isoformat(),
                    "completed_date": inv.completed_date.isoformat() if inv.completed_date else None,
                    "hospital_or_lab": inv.hospital_or_lab,
                    "status": inv.status,
                    "source_type": inv.source_type,
                    "verification_status": inv.verification_status,
                    "available_results": result_summaries,
                    "reason": (
                        f"Equivalent investigation '{inv.test_name}' was recorded on {inv.ordered_date.isoformat()} "
                        f"(within {days}-day lookback window)."
                    ),
                    "recommended_action": "Review previous report before ordering a repeat test unless clinically indicated.",
                }
            )

    return {
        "proposed_test": test_name,
        "lookback_days": days,
        "has_warnings": len(warnings) > 0,
        "warnings": warnings,
        "is_hard_block": False,
    }


def detect_discrepancies_and_conflicts(
    db: Session,
    *,
    patient_id: uuid.UUID,
) -> list[dict[str, Any]]:
    """Run deterministic checks across allergies, medicines, investigations, and outcomes."""
    findings: list[dict[str, Any]] = []
    settings = get_settings()

    allergies = db.query(Allergy).filter(Allergy.patient_id == patient_id, Allergy.is_active.is_(True)).all()
    medicines = db.query(Medicine).filter(Medicine.patient_id == patient_id).order_by(Medicine.prescribed_date.desc()).all()
    investigations = db.query(Investigation).filter(Investigation.patient_id == patient_id).order_by(Investigation.ordered_date.desc()).all()
    outcomes = db.query(TreatmentOutcome).filter(TreatmentOutcome.patient_id == patient_id).all()

    # 1. Allergy vs Active/Patient-reported medicines
    for med in medicines:
        if med.status in ("active", "patient_reported", "unknown"):
            res = check_allergy_for_medicine(db, patient_id=patient_id, proposed_medicine=med.name)
            for alert in res["alerts"]:
                findings.append(
                    {
                        "id": f"allergy-{med.id}-{alert['allergy_id']}",
                        "category": "allergy_medication_conflict",
                        "severity": "critical",
                        "title": f"Allergy alert: {med.name} vs {alert['allergen']}",
                        "description": alert["reason"],
                        "records_involved": [
                            {"type": "allergy", "id": alert["allergy_id"], "date": alert["recorded_date"], "source": alert["source_type"]},
                            {"type": "medicine", "id": str(med.id), "date": med.prescribed_date.isoformat(), "source": med.source_type},
                        ],
                        "confidence": "deterministic_rule",
                        "recommended_review": "Doctor should verify allergy and medicine status immediately.",
                    }
                )

    # 2. Conflicting or unverified allergy status
    for allergy in allergies:
        if allergy.verification_status in ("patient_reported", "ai_extracted_pending") or allergy.severity == "unknown":
            findings.append(
                {
                    "id": f"allergy-review-{allergy.id}",
                    "category": "unverified_allergy_details",
                    "severity": "attention",
                    "title": f"Allergy needs clinical confirmation: {allergy.allergen}",
                    "description": (
                        f"Allergy '{allergy.allergen}' has status '{allergy.verification_status}' "
                        f"and severity '{allergy.severity}'."
                    ),
                    "records_involved": [
                        {"type": "allergy", "id": str(allergy.id), "date": allergy.recorded_date.isoformat(), "source": allergy.source_type}
                    ],
                    "confidence": "record_completeness_check",
                    "recommended_review": "Confirm reaction details and severity with patient.",
                }
            )

    # 3. Duplicate active medicines or dosage discrepancies for the same medicine name
    by_name: dict[str, list[Medicine]] = {}
    for med in medicines:
        by_name.setdefault(_normalize(med.name), []).append(med)

    for norm_name, group in by_name.items():
        active_group = [m for m in group if m.status in ("active", "patient_reported")]
        dosages = {(_normalize(m.dosage) or "unspecified") for m in active_group}
        if len(active_group) > 1 and len(dosages) > 1:
            findings.append(
                {
                    "id": f"dosage-mismatch-{norm_name}",
                    "category": "medication_dosage_discrepancy",
                    "severity": "attention",
                    "title": f"Dosage discrepancy for {group[0].name}",
                    "description": (
                        f"Multiple active/reported entries for '{group[0].name}' carry different dosages: "
                        + ", ".join(sorted(dosages))
                    ),
                    "records_involved": [
                        {"type": "medicine", "id": str(m.id), "date": m.prescribed_date.isoformat(), "source": m.source_type}
                        for m in active_group
                    ],
                    "confidence": "deterministic_comparison",
                    "recommended_review": "Reconcile current dosage with patient.",
                }
            )

    # 4. Unknown or unverified medication status
    for med in medicines:
        if med.status in ("unknown", "patient_reported") or med.verification_status != "verified":
            findings.append(
                {
                    "id": f"med-unverified-{med.id}",
                    "category": "unverified_medication_status",
                    "severity": "info",
                    "title": f"Unverified medication status: {med.name}",
                    "description": (
                        f"Medicine '{med.name}' ({med.dosage or 'dosage not recorded'}) is marked "
                        f"status='{med.status}', verification='{med.verification_status}'."
                    ),
                    "records_involved": [
                        {"type": "medicine", "id": str(med.id), "date": med.prescribed_date.isoformat(), "source": med.source_type}
                    ],
                    "confidence": "record_completeness_check",
                    "recommended_review": "Verify whether patient is still taking this medicine.",
                }
            )

    # 5. Missing treatment outcomes for discontinued or older medicines
    outcome_med_ids = {o.medicine_id for o in outcomes if o.medicine_id}
    for med in medicines:
        if med.status in ("discontinued_by_doctor", "stopped_by_patient") and med.id not in outcome_med_ids and not med.doctor_outcome and not med.patient_response:
            findings.append(
                {
                    "id": f"missing-outcome-{med.id}",
                    "category": "missing_treatment_outcome",
                    "severity": "info",
                    "title": f"Missing treatment outcome for {med.name}",
                    "description": f"'{med.name}' was {med.status.replace('_', ' ')} without a recorded treatment outcome or side-effect note.",
                    "records_involved": [
                        {"type": "medicine", "id": str(med.id), "date": med.prescribed_date.isoformat(), "source": med.source_type}
                    ],
                    "confidence": "record_completeness_check",
                    "recommended_review": "Ask why the medicine was stopped and how the patient responded.",
                }
            )

    # 6. Recent duplicate investigations within lookback window
    seen_canonical: dict[str, Investigation] = {}
    cutoff = date.today() - timedelta(days=settings.CLINICAL_REPEAT_INVESTIGATION_DAYS)
    for inv in investigations:
        if inv.ordered_date < cutoff:
            continue
        canon = _canonical_test_name(inv.test_name)
        if canon in seen_canonical:
            prev = seen_canonical[canon]
            findings.append(
                {
                    "id": f"dup-inv-{inv.id}-{prev.id}",
                    "category": "recent_duplicate_investigation",
                    "severity": "attention",
                    "title": f"Potentially repeated investigation: {inv.test_name}",
                    "description": (
                        f"'{inv.test_name}' ({inv.ordered_date.isoformat()}) and '{prev.test_name}' "
                        f"({prev.ordered_date.isoformat()}) were both recorded within {settings.CLINICAL_REPEAT_INVESTIGATION_DAYS} days."
                    ),
                    "records_involved": [
                        {"type": "investigation", "id": str(prev.id), "date": prev.ordered_date.isoformat(), "source": prev.source_type},
                        {"type": "investigation", "id": str(inv.id), "date": inv.ordered_date.isoformat(), "source": inv.source_type},
                    ],
                    "confidence": "canonical_alias_match",
                    "recommended_review": "Compare prior results before repeating.",
                }
            )
        else:
            seen_canonical[canon] = inv

    return findings
