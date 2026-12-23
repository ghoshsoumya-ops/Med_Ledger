"""Idempotent synthetic demo data enricher for Ramesh Mondal (ramesh.patient@medledger.demo).

SAFETY GUARDRAILS:
- Strictly targets `ramesh.patient@medledger.demo` ONLY; refuses any non-.demo email.
- Preserves all existing records (never resets, deletes, or truncates tables).
- Idempotent: checks existing records by deterministic keys before inserting so re-running never duplicates.
- Clearly marks all created entries and generated PDFs as SYNTHETIC DEMO DATA.
- Uploads generated PDF reports to private Supabase Storage when configured (local storage fallback otherwise).
"""
from __future__ import annotations

from datetime import date, datetime, timezone
from pathlib import Path
import sys
import uuid

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.models import (
    Allergy,
    Consultation,
    Diagnosis,
    Document,
    DocumentExtraction,
    Followup,
    Hospital,
    Investigation,
    InvestigationResult,
    MedicationEvent,
    Medicine,
    PatientProfile,
    User,
)
from app.services import memory, supabase_service

TARGET_EMAIL = "ramesh.patient@medledger.demo"
DEMO_TAG = "[SYNTHETIC DEMO DATA]"


def _pdf_escape(text: str) -> str:
    safe = text.encode("latin-1", "replace").decode("latin-1")
    return safe.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def build_synthetic_pdf(title: str, lines: list[str]) -> bytes:
    """Create a valid, readable PDF 1.4 document using pure Python (zero external dependencies)."""
    content_lines = [
        "BT",
        "/F1 15 Tf",
        "50 760 Td",
        f"({_pdf_escape(title)}) Tj",
        "/F1 9 Tf",
        "0 -20 Td",
        "(SYNTHETIC DEMO DATA - NOT A REAL CLINICAL RECORD - MEDLEDGER BUILDATHON 2026) Tj",
        "0 -24 Td",
        "/F1 11 Tf",
    ]
    for line in lines:
        content_lines.append(f"({_pdf_escape(line)}) Tj")
        content_lines.append("0 -17 Td")
    content_lines.append("ET")
    stream = "\n".join(content_lines).encode("latin-1", "replace")

    objs: list[bytes] = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        b"3 0 obj << /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >> endobj\n",
        b"4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
        f"5 0 obj << /Length {len(stream)} >> stream\n".encode("ascii") + stream + b"\nendstream endobj\n",
    ]

    pdf = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for obj in objs:
        offsets.append(len(pdf))
        pdf.extend(obj)
    xref_pos = len(pdf)
    pdf.extend(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets[1:]:
        pdf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    pdf.extend(
        f"trailer << /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    return bytes(pdf)


def _get_or_create_hospital(db, name: str, city: str, district: str, htype: str) -> Hospital:
    row = db.query(Hospital).filter(Hospital.name == name).first()
    if row:
        return row
    row = Hospital(name=name, city=city, district=district, state="West Bengal", hospital_type=htype)
    db.add(row)
    db.flush()
    return row


def _get_or_create_document(
    db,
    *,
    patient: PatientProfile,
    user: User,
    file_name: str,
    doc_type: str,
    title: str,
    pdf_lines: list[str],
    extracted_summary: str,
) -> Document:
    existing = (
        db.query(Document)
        .filter(Document.patient_id == patient.id, Document.file_name == file_name)
        .first()
    )
    if existing:
        return existing

    pdf_bytes = build_synthetic_pdf(title, pdf_lines)
    storage_backend = "local"
    object_path = f"patients/{patient.id}/demo/{file_name}"

    uploaded_path = supabase_service.upload_private_file(object_path, pdf_bytes, "application/pdf")
    if uploaded_path:
        storage_path = uploaded_path
        storage_backend = "supabase"
    else:
        settings = get_settings()
        local_dir = Path(settings.LOCAL_STORAGE_DIR) / "patients" / str(patient.id) / "demo"
        local_dir.mkdir(parents=True, exist_ok=True)
        local_file = local_dir / file_name
        local_file.write_bytes(pdf_bytes)
        storage_path = str(local_file)

    doc = Document(
        patient_id=patient.id,
        file_name=file_name,
        mime_type="application/pdf",
        file_size_bytes=len(pdf_bytes),
        storage_path=storage_path,
        storage_backend=storage_backend,
        document_type=doc_type,
        extraction_status="confirmed",
        uploaded_by_user_id=user.id,
    )
    db.add(doc)
    db.flush()

    db.add(
        DocumentExtraction(
            document_id=doc.id,
            patient_id=patient.id,
            extractor_engine="synthetic_demo_seed",
            raw_text=f"{DEMO_TAG}\n{extracted_summary}",
            extracted_json={"synthetic_demo": True, "title": title, "summary": extracted_summary},
            verification_status="confirmed",
            confirmed_by_user_id=user.id,
            confirmed_at=datetime.now(timezone.utc),
        )
    )
    db.flush()
    return doc


def _get_or_create_consultation(db, *, patient_id: uuid.UUID, hospital: Hospital, doctor_name: str, visit_date: date, reason: str, notes: str, doc_id: uuid.UUID | None, author_name: str, created_by: uuid.UUID) -> tuple[Consultation, bool]:
    existing = (
        db.query(Consultation)
        .filter(
            Consultation.patient_id == patient_id,
            Consultation.hospital_name == hospital.name,
            Consultation.visit_date == visit_date,
        )
        .first()
    )
    if existing:
        if doc_id and not existing.document_id:
            existing.document_id = doc_id
            db.add(existing)
        return existing, False
    row = Consultation(
        patient_id=patient_id,
        hospital_id=hospital.id,
        hospital_name=hospital.name,
        doctor_name=doctor_name,
        visit_date=visit_date,
        reason_for_visit=reason,
        clinical_notes=f"{notes} {DEMO_TAG}",
        original_text=notes,
        language="en",
        source_type="pdf" if doc_id else "doctor_entry",
        author_name=author_name,
        verification_status="verified",
        document_id=doc_id,
        created_by_user_id=created_by,
    )
    db.add(row)
    db.flush()
    return row, True


def _get_or_create_diagnosis(db, *, patient_id: uuid.UUID, consultation_id: uuid.UUID, condition: str, ddate: date, author: str, status: str = "active") -> bool:
    existing = (
        db.query(Diagnosis)
        .filter(Diagnosis.patient_id == patient_id, Diagnosis.condition_name == condition)
        .first()
    )
    if existing:
        return False
    db.add(Diagnosis(
        patient_id=patient_id,
        consultation_id=consultation_id,
        condition_name=condition,
        status=status,
        diagnosed_date=ddate,
        source_type="doctor_entry",
        author_name=author,
        verification_status="verified",
        original_text=DEMO_TAG,
    ))
    db.flush()
    return True


def _get_or_create_medicine(db, *, patient_id: uuid.UUID, consultation_id: uuid.UUID | None, name: str, dosage: str, freq: str, duration: str, pdate: date, doctor: str, hospital_name: str, status: str, outcome: str | None = None, side_effects: str | None = None, doc_id: uuid.UUID | None = None) -> bool:
    existing = (
        db.query(Medicine)
        .filter(Medicine.patient_id == patient_id, Medicine.name == name, Medicine.prescribed_date == pdate)
        .first()
    )
    if existing:
        return False
    med = Medicine(
        patient_id=patient_id,
        consultation_id=consultation_id,
        name=name,
        dosage=dosage,
        frequency=freq,
        duration=duration,
        prescribed_date=pdate,
        start_date=pdate,
        end_date=(pdate if status == "discontinued_by_doctor" else None),
        prescribing_doctor=doctor,
        hospital_name=hospital_name,
        status=status,
        doctor_outcome=outcome,
        side_effects=side_effects,
        source_type="doctor_entry",
        author_name=doctor,
        verification_status="verified",
        document_id=doc_id,
        original_text=f"{DEMO_TAG} {name} {dosage} {freq}",
    )
    db.add(med)
    db.flush()
    db.add(MedicationEvent(
        medicine_id=med.id,
        patient_id=patient_id,
        event_type="prescribed" if status == "active" else "discontinued_by_doctor",
        new_status=status,
        new_dosage=dosage,
        reason=outcome or f"Prescribed during consultation ({DEMO_TAG})",
        recorded_by_name=doctor,
        recorded_by_role="doctor",
        event_date=pdate,
        source_type="doctor_entry",
        verification_status="verified",
    ))
    db.flush()
    return True


def _get_or_create_allergy(db, *, patient_id: uuid.UUID, allergen: str, reaction: str, severity: str, rdate: date, vstatus: str, author: str, notes: str) -> bool:
    existing = (
        db.query(Allergy)
        .filter(Allergy.patient_id == patient_id, Allergy.allergen == allergen)
        .first()
    )
    if existing:
        return False
    db.add(Allergy(
        patient_id=patient_id,
        allergen=allergen,
        reaction=reaction,
        severity=severity,
        recorded_date=rdate,
        source_type="text" if vstatus == "patient_reported" else "doctor_entry",
        author_name=author,
        verification_status=vstatus,
        is_active=True,
        notes=f"{notes} {DEMO_TAG}",
        original_text=f"{allergen}: {reaction}",
    ))
    db.flush()
    return True


def _get_or_create_investigation(
    db,
    *,
    patient_id: uuid.UUID,
    consultation_id: uuid.UUID | None,
    test_name: str,
    category: str,
    ordered_date: date,
    lab_name: str,
    notes: str,
    doc_id: uuid.UUID | None,
    results: list[tuple[str, str, str, str, str]],
) -> bool:
    existing = (
        db.query(Investigation)
        .filter(
            Investigation.patient_id == patient_id,
            Investigation.test_name == test_name,
            Investigation.ordered_date == ordered_date,
        )
        .first()
    )
    if existing:
        if doc_id and not existing.document_id:
            existing.document_id = doc_id
            db.add(existing)
        return False

    inv = Investigation(
        patient_id=patient_id,
        consultation_id=consultation_id,
        test_name=test_name,
        test_category=category,
        ordered_date=ordered_date,
        completed_date=ordered_date,
        hospital_or_lab=lab_name,
        status="completed",
        source_type="pdf" if doc_id else "doctor_entry",
        author_name=lab_name,
        verification_status="verified",
        document_id=doc_id,
        notes=f"{notes} {DEMO_TAG}",
    )
    db.add(inv)
    db.flush()
    for pname, pval, punit, pref, pflag in results:
        db.add(InvestigationResult(
            investigation_id=inv.id,
            patient_id=patient_id,
            parameter_name=pname,
            result_value=pval,
            unit=punit,
            reference_range=pref,
            abnormal_flag=pflag,
            result_date=ordered_date,
        ))
    db.flush()
    return True


def _get_or_create_followup(db, *, patient_id: uuid.UUID, consultation_id: uuid.UUID | None, title: str, due_date: date, hospital_name: str, doctor_name: str, spec: str, instructions: str) -> bool:
    existing = (
        db.query(Followup)
        .filter(Followup.patient_id == patient_id, Followup.title == title)
        .first()
    )
    if existing:
        return False
    db.add(Followup(
        patient_id=patient_id,
        consultation_id=consultation_id,
        title=title,
        due_date=due_date,
        hospital_name=hospital_name,
        doctor_name=doctor_name,
        specialist_type=spec,
        instructions=f"{instructions} {DEMO_TAG}",
        status="pending",
        source_type="doctor_entry",
        author_name=doctor_name,
    ))
    db.flush()
    return True


def run_seed() -> None:
    if not TARGET_EMAIL.endswith(".demo"):
        raise RuntimeError("Safety abort: target account must be a .demo synthetic account.")

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == TARGET_EMAIL).first()
        if not user:
            raise RuntimeError(f"Synthetic demo user {TARGET_EMAIL} not found.")
        patient = db.query(PatientProfile).filter(PatientProfile.user_id == user.id).first()
        if not patient:
            raise RuntimeError(f"PatientProfile for {TARGET_EMAIL} not found.")

        created = {"docs": 0, "visits": 0, "meds": 0, "allergies": 0, "investigations": 0, "followups": 0, "geniffy": 0}
        before_docs = db.query(Document).filter(Document.patient_id == patient.id).count()

        # Fictional hospitals
        h_city = _get_or_create_hospital(db, "City Care Hospital", "Kolkata", "Kolkata", "Multispeciality Hospital (Synthetic Demo)")
        h_green = _get_or_create_hospital(db, "Green Life Multispeciality Hospital", "Kolkata", "South 24 Parganas", "Multispeciality Hospital (Synthetic Demo)")
        h_metro = _get_or_create_hospital(db, "Metro Diagnostic Centre", "Kolkata", "Kolkata", "Diagnostic Lab (Synthetic Demo)")
        h_sun = _get_or_create_hospital(db, "Sunrise Medical Centre", "Howrah", "Howrah", "Medical Centre (Synthetic Demo)")

        # ------------------------------------------------------------------
        # 1. ORTHOPAEDIC / KNEE PAIN HISTORY (City Care Hospital)
        # ------------------------------------------------------------------
        knee_pdf = _get_or_create_document(
            db,
            patient=patient,
            user=user,
            file_name="ramesh_knee_xray_synthetic.pdf",
            doc_type="diagnostic_report",
            title="Right Knee X-Ray (AP & Lateral) Report",
            pdf_lines=[
                "Patient: Ramesh Mondal (Synthetic) | ID: ML-WB-2026-0101",
                "Facility: City Care Hospital, Kolkata",
                "Date: 2026-10-12 | Ordering Doctor: Dr. Rajesh Banerjee (Orthopedics)",
                "Indication: Chronic right knee pain on climbing stairs (3 weeks).",
                "Findings: Mild medial joint space narrowing. Minimal osteophyte lipping.",
                "No acute fracture, dislocation, or joint effusion observed.",
                "Impression: Early degenerative knee changes (mild osteoarthritis).",
                "Advice: Physiotherapy, weight management, follow-up orthopedic review.",
            ],
            extracted_summary="Right knee X-ray (2026-10-12) at City Care Hospital: Mild medial joint space narrowing, early degenerative changes / mild osteoarthritis, no fracture.",
        )
        c_knee, is_new = _get_or_create_consultation(
            db,
            patient_id=patient.id,
            hospital=h_city,
            doctor_name="Dr. Rajesh Banerjee",
            visit_date=date(2026, 10, 12),
            reason="Orthopedic consultation for right knee pain while climbing stairs",
            notes="Right knee mild swelling and stiffness after walking. Advised knee X-ray, short anti-inflammatory course, and quadriceps physiotherapy.",
            doc_id=knee_pdf.id,
            author_name="Dr. Rajesh Banerjee",
            created_by=user.id,
        )
        created["visits"] += int(is_new)
        _get_or_create_diagnosis(
            db, patient_id=patient.id, consultation_id=c_knee.id,
            condition="Mild Right Knee Osteoarthritis / Orthopedic Strain",
            ddate=date(2026, 10, 12), author="Dr. Rajesh Banerjee", status="active",
        )
        created["investigations"] += int(_get_or_create_investigation(
            db,
            patient_id=patient.id,
            consultation_id=c_knee.id,
            test_name="Right Knee X-Ray (AP & Lateral)",
            category="Orthopedic Imaging",
            ordered_date=date(2026, 10, 12),
            lab_name="City Care Hospital",
            notes="Mild medial joint space narrowing; no fracture. Early knee osteoarthritis.",
            doc_id=knee_pdf.id,
            results=[
                ("Joint Space", "Mild medial narrowing", "", "Normal spacing", "abnormal"),
                ("Fracture", "None detected", "", "Absent", "normal"),
            ],
        ))
        created["meds"] += int(_get_or_create_medicine(
            db, patient_id=patient.id, consultation_id=c_knee.id,
            name="Aceclofenac", dosage="100 mg", freq="Twice daily after food", duration="7 days",
            pdate=date(2026, 10, 12), doctor="Dr. Rajesh Banerjee", hospital_name=h_city.name,
            status="discontinued_by_doctor", outcome="Completed 7-day course; knee pain reduced significantly.",
            doc_id=knee_pdf.id,
        ))
        created["meds"] += int(_get_or_create_medicine(
            db, patient_id=patient.id, consultation_id=c_knee.id,
            name="Calcium + Vitamin D3", dosage="500 mg / 250 IU", freq="Once daily after lunch", duration="Ongoing (90 days)",
            pdate=date(2026, 10, 12), doctor="Dr. Rajesh Banerjee", hospital_name=h_city.name,
            status="active", outcome="Ongoing bone and knee joint support.",
        ))
        created["followups"] += int(_get_or_create_followup(
            db, patient_id=patient.id, consultation_id=c_knee.id,
            title="Orthopedic knee physiotherapy & mobility review",
            due_date=date(2027, 1, 10), hospital_name=h_city.name, doctor_name="Dr. Rajesh Banerjee",
            spec="Orthopedics", instructions="Bring right knee X-ray report from 2026-10-12.",
        ))

        # ------------------------------------------------------------------
        # 2. HEADACHE / NEUROLOGY HISTORY (Green Life Multispeciality Hospital)
        # ------------------------------------------------------------------
        c_head, is_new = _get_or_create_consultation(
            db,
            patient_id=patient.id,
            hospital=h_green,
            doctor_name="Dr. Kavita Das",
            visit_date=date(2026, 11, 18),
            reason="Recurring throbbing headache and neck stiffness for 10 days",
            notes="Neurology outpatient review for episodic headache and photophobia. No focal deficits. Advised sinus/brain CT scan to rule out sinus congestion and hydration/sleep hygiene.",
            doc_id=None,
            author_name="Dr. Kavita Das",
            created_by=user.id,
        )
        created["visits"] += int(is_new)
        _get_or_create_diagnosis(
            db, patient_id=patient.id, consultation_id=c_head.id,
            condition="Tension-Type Headache / Episodic Migraine",
            ddate=date(2026, 11, 18), author="Dr. Kavita Das", status="active",
        )
        created["meds"] += int(_get_or_create_medicine(
            db, patient_id=patient.id, consultation_id=c_head.id,
            name="Naproxen", dosage="250 mg", freq="PRN for severe headache", duration="5 days max",
            pdate=date(2026, 11, 18), doctor="Dr. Kavita Das", hospital_name=h_green.name,
            status="discontinued_by_doctor", outcome="Headache episodes resolved; stopped acute NSAID.",
            side_effects="Mild acidity",
        ))
        created["meds"] += int(_get_or_create_medicine(
            db, patient_id=patient.id, consultation_id=c_head.id,
            name="Vitamin B12 (Methylcobalamin)", dosage="1500 mcg", freq="Once daily", duration="60 days",
            pdate=date(2026, 11, 18), doctor="Dr. Kavita Das", hospital_name=h_green.name,
            status="active", outcome="Ongoing nutritional nerve support.",
        ))
        created["followups"] += int(_get_or_create_followup(
            db, patient_id=patient.id, consultation_id=c_head.id,
            title="Neurology follow-up to review headache diary & CT scan",
            due_date=date(2027, 1, 4), hospital_name=h_green.name, doctor_name="Dr. Kavita Das",
            spec="Neurology", instructions="Bring CT scan report and note weekly headache frequency.",
        ))

        # ------------------------------------------------------------------
        # 3. CT SCAN REPORT + PDF (Sunrise Medical Centre)
        # ------------------------------------------------------------------
        ct_pdf = _get_or_create_document(
            db,
            patient=patient,
            user=user,
            file_name="ramesh_ct_scan_sinus_synthetic.pdf",
            doc_type="diagnostic_report",
            title="CT Scan — Brain & Paranasal Sinuses (Non-Contrast)",
            pdf_lines=[
                "Patient: Ramesh Mondal (Synthetic) | ID: ML-WB-2026-0101",
                "Facility: Sunrise Medical Centre, Howrah",
                "Date: 2026-11-21 | Modality: Non-contrast CT Scan",
                "Indication: Persistent headache evaluation (referred by Neurology).",
                "Findings: Brain parenchyma appears normal. No acute intracranial bleed or mass.",
                "Mild mucosal thickening noted in left maxillary sinus.",
                "Impression: Normal non-contrast brain CT; mild left maxillary sinusitis.",
            ],
            extracted_summary="CT Scan (Brain & Paranasal Sinuses, 2026-11-21) at Sunrise Medical Centre: Normal brain parenchyma, no intracranial bleed; mild left maxillary sinus mucosal thickening.",
        )
        created["investigations"] += int(_get_or_create_investigation(
            db,
            patient_id=patient.id,
            consultation_id=c_head.id,
            test_name="CT Scan — Brain & Paranasal Sinuses",
            category="Radiology / CT Scan",
            ordered_date=date(2026, 11, 21),
            lab_name="Sunrise Medical Centre",
            notes="Normal brain CT; mild left maxillary sinus mucosal thickening. No bleed or mass.",
            doc_id=ct_pdf.id,
            results=[
                ("Brain Parenchyma", "Normal", "", "Normal", "normal"),
                ("Maxillary Sinus", "Mild mucosal thickening", "", "Clear", "abnormal"),
            ],
        ))

        # ------------------------------------------------------------------
        # 4. MULTIPLE BLOOD & LAB REPORTS (supports COMPARE_REPORTS!)
        # ------------------------------------------------------------------
        cbc_pdf = _get_or_create_document(
            db,
            patient=patient,
            user=user,
            file_name="ramesh_cbc_report_2026_12_18_synthetic.pdf",
            doc_type="lab_report",
            title="Complete Blood Count (CBC) — Follow-Up Report",
            pdf_lines=[
                "Patient: Ramesh Mondal (Synthetic) | ID: ML-WB-2026-0101",
                "Laboratory: Metro Diagnostic Centre, Kolkata",
                "Date: 2026-12-18",
                "Hemoglobin: 12.9 g/dL   (Ref: 13.0 - 17.0)  [Slightly Low, Improved]",
                "WBC Count:  8,400 /uL   (Ref: 4,000 - 11,000) [Normal]",
                "Platelet Count: 2,25,000 /uL (Ref: 1,50,000 - 4,50,000) [Normal]",
                "ESR: 14 mm/hr           (Ref: 0 - 15) [Normal]",
                "Note: Follow-up panel after Baruipur fever CBC dated 2026-12-09.",
            ],
            extracted_summary="CBC (2026-12-18) Metro Diagnostic Centre: Hemoglobin 12.9 g/dL, WBC Count 8,400 /uL, Platelet Count 2,25,000 /uL, ESR 14 mm/hr.",
        )
        created["investigations"] += int(_get_or_create_investigation(
            db,
            patient_id=patient.id,
            consultation_id=None,
            test_name="Complete Blood Count (CBC)",
            category="Hematology",
            ordered_date=date(2026, 12, 18),
            lab_name="Metro Diagnostic Centre",
            notes="Follow-up CBC post fever resolution.",
            doc_id=cbc_pdf.id,
            results=[
                ("Hemoglobin", "12.9", "g/dL", "13.0 - 17.0", "low"),
                ("WBC Count", "8,400", "/uL", "4,000 - 11,000", "normal"),
                ("Platelet Count", "2,25,000", "/uL", "1,50,000 - 4,50,000", "normal"),
                ("ESR", "14", "mm/hr", "0 - 15", "normal"),
            ],
        ))

        created["investigations"] += int(_get_or_create_investigation(
            db,
            patient_id=patient.id,
            consultation_id=None,
            test_name="Blood Glucose & HbA1c",
            category="Biochemistry",
            ordered_date=date(2026, 9, 10),
            lab_name="City Care Hospital",
            notes="Baseline blood sugar screening.",
            doc_id=None,
            results=[
                ("Fasting Blood Glucose", "108", "mg/dL", "70 - 100", "high"),
                ("HbA1c", "5.9", "%", "< 5.7", "high"),
            ],
        ))
        created["investigations"] += int(_get_or_create_investigation(
            db,
            patient_id=patient.id,
            consultation_id=None,
            test_name="Blood Glucose & HbA1c",
            category="Biochemistry",
            ordered_date=date(2026, 12, 15),
            lab_name="Metro Diagnostic Centre",
            notes="Quarterly blood sugar follow-up panel.",
            doc_id=None,
            results=[
                ("Fasting Blood Glucose", "99", "mg/dL", "70 - 100", "normal"),
                ("HbA1c", "5.7", "%", "< 5.7", "normal"),
            ],
        ))
        created["investigations"] += int(_get_or_create_investigation(
            db,
            patient_id=patient.id,
            consultation_id=None,
            test_name="Lipid Profile",
            category="Biochemistry",
            ordered_date=date(2026, 12, 15),
            lab_name="Metro Diagnostic Centre",
            notes="Routine fasting cholesterol panel.",
            doc_id=None,
            results=[
                ("Total Cholesterol", "194", "mg/dL", "< 200", "normal"),
                ("LDL Cholesterol", "118", "mg/dL", "< 100", "high"),
                ("HDL Cholesterol", "46", "mg/dL", "> 40", "normal"),
                ("Triglycerides", "148", "mg/dL", "< 150", "normal"),
            ],
        ))
        created["investigations"] += int(_get_or_create_investigation(
            db,
            patient_id=patient.id,
            consultation_id=None,
            test_name="Liver Function Test (LFT)",
            category="Biochemistry",
            ordered_date=date(2026, 11, 28),
            lab_name="Green Life Multispeciality Hospital",
            notes="Baseline hepatic enzyme panel.",
            doc_id=None,
            results=[
                ("Total Bilirubin", "0.8", "mg/dL", "0.2 - 1.2", "normal"),
                ("SGPT (ALT)", "29", "U/L", "7 - 56", "normal"),
                ("SGOT (AST)", "26", "U/L", "10 - 40", "normal"),
            ],
        ))
        created["investigations"] += int(_get_or_create_investigation(
            db,
            patient_id=patient.id,
            consultation_id=None,
            test_name="Kidney Function Test (KFT)",
            category="Biochemistry",
            ordered_date=date(2026, 11, 28),
            lab_name="Sunrise Medical Centre",
            notes="Baseline renal function screening.",
            doc_id=None,
            results=[
                ("Serum Creatinine", "0.9", "mg/dL", "0.7 - 1.3", "normal"),
                ("Blood Urea", "28", "mg/dL", "15 - 40", "normal"),
                ("Uric Acid", "5.8", "mg/dL", "3.5 - 7.2", "normal"),
            ],
        ))

        # ------------------------------------------------------------------
        # 5. ADDITIONAL ALLERGIES (preserving existing Penicillin allergy!)
        # ------------------------------------------------------------------
        created["allergies"] += int(_get_or_create_allergy(
            db, patient_id=patient.id, allergen="Sulfonamide (Sulfa Drugs)",
            reaction="Mild itching and skin redness", severity="moderate",
            rdate=date(2026, 10, 12), vstatus="patient_reported", author="Ramesh Mondal (Synthetic)",
            notes="Reported by patient during City Care Hospital visit.",
        ))
        created["allergies"] += int(_get_or_create_allergy(
            db, patient_id=patient.id, allergen="Dust Mites",
            reaction="Sneezing and nasal congestion", severity="mild",
            rdate=date(2026, 11, 18), vstatus="verified", author="Dr. Kavita Das",
            notes="Seasonal allergic rhinitis trigger.",
        ))

        # ------------------------------------------------------------------
        # 6. SYNC NEW CONFIRMED SUMMARIES TO GENIFFY PATH 1 (idempotent!)
        # ------------------------------------------------------------------
        geniffy_items = [
            ("ramesh-demo-knee-2026-10-12", "visit", "Orthopedic consultation at City Care Hospital (2026-10-12) for right knee pain. Right Knee X-ray showed mild medial joint space narrowing / early osteoarthritis, no fracture. Aceclofenac 100 mg discontinued after relief; Calcium + Vitamin D3 active. [SYNTHETIC DEMO DATA]", "2026-10-12", h_city.name),
            ("ramesh-demo-headache-2026-11-18", "visit", "Neurology consultation at Green Life Multispeciality Hospital (2026-11-18) for recurring headache and neck stiffness. Diagnosed tension-type headache / episodic migraine. Naproxen 250 mg discontinued; Vitamin B12 active. [SYNTHETIC DEMO DATA]", "2026-11-18", h_green.name),
            ("ramesh-demo-ct-2026-11-21", "investigation", "CT Scan Brain & Paranasal Sinuses (2026-11-21) at Sunrise Medical Centre: Normal brain parenchyma, no intracranial bleed; mild left maxillary sinus mucosal thickening. [SYNTHETIC DEMO DATA]", "2026-11-21", h_sun.name),
            ("ramesh-demo-cbc-2026-12-18", "investigation", "Follow-up CBC blood report (2026-12-18) at Metro Diagnostic Centre: Hemoglobin 12.9 g/dL, WBC Count 8,400 /uL, Platelet Count 2,25,000 /uL, ESR 14 mm/hr. [SYNTHETIC DEMO DATA]", "2026-12-18", h_metro.name),
        ]
        for idem_key, cat, content, ev_date, hosp in geniffy_items:
            res = memory.remember(
                db,
                patient_id=patient.id,
                category=cat,
                content=content,
                source_type="doctor_entry",
                author_name="MedLedger Synthetic Seed",
                verification_status="verified",
                event_date=ev_date,
                hospital_name=hosp,
                idempotency_key=idem_key,
                patient_name=user.full_name,
            )
            if not res.get("deduplicated"):
                created["geniffy"] += 1

        after_docs = db.query(Document).filter(Document.patient_id == patient.id).count()
        created["docs"] = after_docs - before_docs

        db.commit()
        print("SEED_COMPLETE:", created)
        print("TOTAL_COUNTS:", {
            "consultations": db.query(Consultation).filter(Consultation.patient_id == patient.id).count(),
            "diagnoses": db.query(Diagnosis).filter(Diagnosis.patient_id == patient.id).count(),
            "medicines_active": db.query(Medicine).filter(Medicine.patient_id == patient.id, Medicine.status == "active").count(),
            "medicines_discontinued": db.query(Medicine).filter(Medicine.patient_id == patient.id, Medicine.status != "active").count(),
            "allergies": db.query(Allergy).filter(Allergy.patient_id == patient.id).count(),
            "investigations": db.query(Investigation).filter(Investigation.patient_id == patient.id).count(),
            "documents": after_docs,
            "followups": db.query(Followup).filter(Followup.patient_id == patient.id).count(),
        })
    finally:
        db.close()


if __name__ == "__main__":
    run_seed()
