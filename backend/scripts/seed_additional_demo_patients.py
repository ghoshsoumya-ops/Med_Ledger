"""Idempotent synthetic demo data seeder for additional MedLedger Buildathon patients.

SAFETY GUARDRAILS:
- Strictly creates/enriches ONLY `.demo` synthetic accounts:
    * ananya.patient@medledger.demo (ML-WB-2026-0102) — explicitly recorded NKDA (No Known Drug Allergies)
    * subir.patient@medledger.demo  (ML-WB-2026-0103) — unknown / unrecorded allergy status + mixed verification
- Never modifies Ramesh Mondal or any non-.demo real user account.
- Never resets, drops, truncates, or deletes existing records.
- Idempotent: checks existing records by deterministic keys before inserting so re-running never duplicates.
- Marks all created records and generated PDFs clearly as [SYNTHETIC DEMO DATA].
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from pathlib import Path
import sys
import uuid

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import (
    Allergy,
    ConsentGrant,
    Consultation,
    Diagnosis,
    DoctorProfile,
    Document,
    DocumentExtraction,
    EmergencyProfile,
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
from scripts.seed_ramesh_demo import build_synthetic_pdf

DEMO_TAG = "[SYNTHETIC DEMO DATA]"
PATIENT_PASSWORD = "PatientDemo#2026"


def _get_or_create_hospital(db, name: str, city: str, district: str, htype: str) -> Hospital:
    row = db.query(Hospital).filter(Hospital.name == name).first()
    if row:
        return row
    row = Hospital(name=name, city=city, district=district, state="West Bengal", hospital_type=htype)
    db.add(row)
    db.flush()
    return row


def _get_or_create_patient(
    db,
    *,
    email: str,
    phone: str,
    full_name: str,
    code: str,
    dob: date,
    gender: str,
    blood_group: str,
    address: str,
    district: str,
    emergency_name: str,
    emergency_phone: str,
    emergency_notes: str,
    language: str = "en",
) -> tuple[User, PatientProfile, bool]:
    if not email.endswith(".demo"):
        raise RuntimeError(f"Safety abort: refusing non-.demo email {email}")

    user = db.query(User).filter(User.email == email).first()
    created = False
    if not user:
        created = True
        user = User(
            email=email,
            phone=phone,
            password_hash=hash_password(PATIENT_PASSWORD),
            role="patient",
            full_name=full_name,
            preferred_language=language,
            auth_provider="email",
        )
        db.add(user)
        db.flush()

    patient = db.query(PatientProfile).filter(PatientProfile.user_id == user.id).first()
    if not patient:
        created = True
        patient = PatientProfile(
            user_id=user.id,
            medledger_patient_code=code,
            date_of_birth=dob,
            gender=gender,
            blood_group=blood_group,
            blood_group_confirmed=True,
            address=address,
            state="West Bengal",
            district=district,
            emergency_contact_name=emergency_name,
            emergency_contact_phone=emergency_phone,
            geniffy_space_id="pending",
        )
        db.add(patient)
        db.flush()
        patient.geniffy_space_id = memory.space_for(patient.id)
        db.add(patient)
        db.add(
            EmergencyProfile(
                patient_id=patient.id,
                share_allergies=True,
                share_medicines=True,
                share_conditions=True,
                share_blood_group=True,
                share_emergency_contact=True,
                emergency_notes=f"{emergency_notes} {DEMO_TAG}",
                is_active=True,
            )
        )
        db.flush()
    return user, patient, created


def _ensure_consent(db, *, patient_id: uuid.UUID, doctor: DoctorProfile | None, reason: str, days: int = 30) -> bool:
    if not doctor:
        return False
    now = datetime.now(timezone.utc)
    existing = (
        db.query(ConsentGrant)
        .filter(
            ConsentGrant.patient_id == patient_id,
            ConsentGrant.doctor_id == doctor.id,
            ConsentGrant.status == "active",
            ConsentGrant.expires_at > now,
        )
        .first()
    )
    if existing:
        return False
    db.add(
        ConsentGrant(
            patient_id=patient_id,
            doctor_id=doctor.id,
            hospital_name=doctor.hospital_name,
            reason_for_access=reason,
            allowed_categories=["all"],
            granted_at=now,
            expires_at=now + timedelta(days=days),
            status="active",
        )
    )
    db.flush()
    return True


def _ensure_pdf_doc(
    db,
    *,
    patient: PatientProfile,
    user: User,
    file_name: str,
    doc_type: str,
    title: str,
    lines: list[str],
    summary: str,
) -> Document:
    existing = (
        db.query(Document)
        .filter(Document.patient_id == patient.id, Document.file_name == file_name)
        .first()
    )
    if existing:
        return existing

    pdf_bytes = build_synthetic_pdf(title, lines)
    object_path = f"patients/{patient.id}/demo/{file_name}"
    uploaded = supabase_service.upload_private_file(object_path, pdf_bytes, "application/pdf")
    if uploaded:
        storage_path = uploaded
        backend = "supabase"
    else:
        settings = get_settings()
        local_dir = Path(settings.LOCAL_STORAGE_DIR) / "patients" / str(patient.id) / "demo"
        local_dir.mkdir(parents=True, exist_ok=True)
        local_file = local_dir / file_name
        local_file.write_bytes(pdf_bytes)
        storage_path = str(local_file)
        backend = "local"

    doc = Document(
        patient_id=patient.id,
        file_name=file_name,
        mime_type="application/pdf",
        file_size_bytes=len(pdf_bytes),
        storage_path=storage_path,
        storage_backend=backend,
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
            raw_text=f"{DEMO_TAG}\n{summary}",
            extracted_json={"synthetic_demo": True, "title": title, "summary": summary},
            verification_status="confirmed",
            confirmed_by_user_id=user.id,
            confirmed_at=datetime.now(timezone.utc),
        )
    )
    db.flush()
    return doc


def _ensure_consultation(db, *, patient_id: uuid.UUID, hospital: Hospital, doctor_name: str, visit_date: date, reason: str, notes: str, source_type: str, vstatus: str, doc_id: uuid.UUID | None, author_name: str, created_by: uuid.UUID, doctor_id: uuid.UUID | None = None, lang: str = "en") -> Consultation:
    row = (
        db.query(Consultation)
        .filter(
            Consultation.patient_id == patient_id,
            Consultation.hospital_name == hospital.name,
            Consultation.visit_date == visit_date,
        )
        .first()
    )
    if row:
        return row
    row = Consultation(
        patient_id=patient_id,
        doctor_id=doctor_id,
        hospital_id=hospital.id,
        hospital_name=hospital.name,
        doctor_name=doctor_name,
        visit_date=visit_date,
        reason_for_visit=reason,
        clinical_notes=f"{notes} {DEMO_TAG}",
        original_text=notes,
        language=lang,
        source_type=source_type,
        author_name=author_name,
        verification_status=vstatus,
        document_id=doc_id,
        created_by_user_id=created_by,
    )
    db.add(row)
    db.flush()
    return row


def _ensure_dx(db, *, patient_id: uuid.UUID, cid: uuid.UUID, name: str, ddate: date, author: str, vstatus: str = "verified"):
    if db.query(Diagnosis).filter(Diagnosis.patient_id == patient_id, Diagnosis.condition_name == name).first():
        return
    db.add(Diagnosis(
        patient_id=patient_id, consultation_id=cid, condition_name=name, status="active",
        diagnosed_date=ddate, source_type="doctor_entry" if vstatus == "verified" else "text",
        author_name=author, verification_status=vstatus, original_text=DEMO_TAG,
    ))
    db.flush()


def _ensure_med(db, *, patient_id: uuid.UUID, cid: uuid.UUID, name: str, dosage: str, freq: str, dur: str, pdate: date, doctor: str, hosp: str, status: str, vstatus: str = "verified", outcome: str | None = None, side_effects: str | None = None, doc_id: uuid.UUID | None = None):
    if db.query(Medicine).filter(Medicine.patient_id == patient_id, Medicine.name == name, Medicine.prescribed_date == pdate).first():
        return
    med = Medicine(
        patient_id=patient_id, consultation_id=cid, name=name, dosage=dosage, frequency=freq,
        duration=dur, prescribed_date=pdate, start_date=pdate,
        end_date=(pdate + timedelta(days=14) if status != "active" else None),
        prescribing_doctor=doctor, hospital_name=hosp, status=status,
        doctor_outcome=outcome, side_effects=side_effects,
        source_type="doctor_entry" if vstatus == "verified" else "text",
        author_name=doctor, verification_status=vstatus, document_id=doc_id,
        original_text=f"{DEMO_TAG} {name} {dosage}",
    )
    db.add(med)
    db.flush()
    db.add(MedicationEvent(
        medicine_id=med.id, patient_id=patient_id,
        event_type="prescribed" if status == "active" else "discontinued_by_doctor",
        new_status=status, new_dosage=dosage,
        reason=outcome or f"Recorded during consultation ({DEMO_TAG})",
        recorded_by_name=doctor, recorded_by_role="doctor" if vstatus == "verified" else "patient",
        event_date=pdate, source_type="doctor_entry" if vstatus == "verified" else "text",
        verification_status=vstatus,
    ))
    db.flush()


def _ensure_inv(db, *, patient_id: uuid.UUID, cid: uuid.UUID | None, test_name: str, cat: str, odate: date, lab: str, notes: str, doc_id: uuid.UUID | None, results: list[tuple[str, str, str, str, str]], vstatus: str = "verified"):
    if db.query(Investigation).filter(Investigation.patient_id == patient_id, Investigation.test_name == test_name, Investigation.ordered_date == odate).first():
        return
    inv = Investigation(
        patient_id=patient_id, consultation_id=cid, test_name=test_name, test_category=cat,
        ordered_date=odate, completed_date=odate, hospital_or_lab=lab, status="completed",
        source_type="pdf" if doc_id else "doctor_entry", author_name=lab,
        verification_status=vstatus, document_id=doc_id, notes=f"{notes} {DEMO_TAG}",
    )
    db.add(inv)
    db.flush()
    for pname, pval, punit, pref, pflag in results:
        db.add(InvestigationResult(
            investigation_id=inv.id, patient_id=patient_id, parameter_name=pname,
            result_value=pval, unit=punit, reference_range=pref, abnormal_flag=pflag, result_date=odate,
        ))
    db.flush()


def _ensure_followup(db, *, patient_id: uuid.UUID, cid: uuid.UUID, title: str, due: date, hosp: str, doctor: str, spec: str, instructions: str):
    if db.query(Followup).filter(Followup.patient_id == patient_id, Followup.title == title).first():
        return
    db.add(Followup(
        patient_id=patient_id, consultation_id=cid, title=title, due_date=due,
        hospital_name=hosp, doctor_name=doctor, specialist_type=spec,
        instructions=f"{instructions} {DEMO_TAG}", status="pending",
        source_type="doctor_entry", author_name=doctor,
    ))
    db.flush()


def run_seed() -> None:
    db = SessionLocal()
    try:
        doc_sen_user = db.query(User).filter(User.email == "dr.sen@medledger.demo").first()
        doc_sen = db.query(DoctorProfile).filter(DoctorProfile.user_id == doc_sen_user.id).first() if doc_sen_user else None
        doc_chat_user = db.query(User).filter(User.email == "dr.chatterjee@medledger.demo").first()
        doc_chat = db.query(DoctorProfile).filter(DoctorProfile.user_id == doc_chat_user.id).first() if doc_chat_user else None

        h_howrah = _get_or_create_hospital(db, "Howrah General Clinic (Synthetic Demo)", "Howrah", "Howrah", "General Clinic (Synthetic Demo)")
        h_burdwan = _get_or_create_hospital(db, "Burdwan Medical Care Unit (Synthetic Demo)", "Burdwan", "Purba Bardhaman", "Secondary Hospital (Synthetic Demo)")
        h_metro = _get_or_create_hospital(db, "Metro Diagnostic Centre", "Kolkata", "Kolkata", "Diagnostic Lab (Synthetic Demo)")

        # ==================================================================
        # PATIENT 2: Ananya Bose — EXPLICITLY RECORDED ABSENCE OF ALLERGIES (NKDA)
        # ==================================================================
        a_user, a_pat, a_new = _get_or_create_patient(
            db,
            email="ananya.patient@medledger.demo",
            phone="+91-9000000201",
            full_name="Ananya Bose (Synthetic)",
            code="ML-WB-2026-0102",
            dob=date(1989, 7, 22),
            gender="Female",
            blood_group="B+",
            address="Shibpur, Howrah",
            district="Howrah",
            emergency_name="Ritwik Bose (Brother)",
            emergency_phone="+91-9000000202",
            emergency_notes="Explicitly recorded No Known Drug Allergies (NKDA) during Howrah clinic review.",
            language="en",
        )
        _ensure_consent(db, patient_id=a_pat.id, doctor=doc_sen, reason="Routine thyroid & anemia continuity follow-up")

        ananya_pdf = _ensure_pdf_doc(
            db, patient=a_pat, user=a_user,
            file_name="ananya_thyroid_panel_2026_12_10_synthetic.pdf",
            doc_type="lab_report",
            title="Thyroid Function Test (TFT) — Follow-Up Report",
            lines=[
                "Patient: Ananya Bose (Synthetic) | ID: ML-WB-2026-0102",
                "Laboratory: Metro Diagnostic Centre, Kolkata",
                "Date: 2026-12-10",
                "TSH: 3.4 mIU/L   (Ref: 0.4 - 4.0) [Normalized from prior 6.8 mIU/L]",
                "Free T4: 1.2 ng/dL (Ref: 0.8 - 1.8) [Normal]",
                "Hemoglobin: 11.4 g/dL (Ref: 12.0 - 15.5) [Mildly Low, Improving]",
                "Allergy Status Reviewed: No Known Drug Allergies (NKDA).",
            ],
            summary="Follow-up TFT (2026-12-10): TSH improved to 3.4 mIU/L (normal); Free T4 1.2 ng/dL; Hb 11.4 g/dL.",
        )
        ac1 = _ensure_consultation(
            db, patient_id=a_pat.id, hospital=h_howrah, doctor_name="Dr. Anirban Sen",
            doctor_id=doc_sen.id if doc_sen else None,
            visit_date=date(2026, 9, 25),
            reason="Persistent fatigue, mild hair thinning, and cold intolerance",
            notes="Baseline screening revealed subclinical hypothyroidism (TSH 6.8) and mild iron-deficiency anemia. Started Levothyroxine & iron supplementation. Patient confirmed no known drug or food allergies.",
            source_type="doctor_entry", vstatus="verified", doc_id=None,
            author_name="Dr. Anirban Sen", created_by=doc_sen_user.id if doc_sen_user else a_user.id,
        )
        ac2 = _ensure_consultation(
            db, patient_id=a_pat.id, hospital=h_howrah, doctor_name="Dr. Anirban Sen",
            doctor_id=doc_sen.id if doc_sen else None,
            visit_date=date(2026, 12, 12),
            reason="3-month thyroid & hemoglobin follow-up review",
            notes="Energy improved noticeably. Repeat TSH normalized to 3.4 mIU/L; Hb rose from 10.6 to 11.4 g/dL. No medication intolerance. NKDA re-confirmed.",
            source_type="pdf", vstatus="verified", doc_id=ananya_pdf.id,
            author_name="Dr. Anirban Sen", created_by=doc_sen_user.id if doc_sen_user else a_user.id,
        )
        _ensure_dx(db, patient_id=a_pat.id, cid=ac1.id, name="Primary Hypothyroidism (Controlled)", ddate=date(2026, 9, 25), author="Dr. Anirban Sen")
        _ensure_dx(db, patient_id=a_pat.id, cid=ac1.id, name="Mild Iron-Deficiency Anemia", ddate=date(2026, 9, 25), author="Dr. Anirban Sen")

        # Explicitly recorded ABSENCE of allergies (NKDA)
        if not db.query(Allergy).filter(Allergy.patient_id == a_pat.id, Allergy.allergen == "No Known Drug Allergies (NKDA)").first():
            db.add(Allergy(
                patient_id=a_pat.id,
                allergen="No Known Drug Allergies (NKDA)",
                reaction="None reported",
                severity="mild",
                recorded_date=date(2026, 12, 12),
                source_type="doctor_entry",
                author_name="Dr. Anirban Sen",
                verification_status="verified",
                is_active=True,
                notes=f"Explicitly reviewed and recorded absence of known allergies. {DEMO_TAG}",
                original_text="No known drug or food allergies.",
            ))
            db.flush()

        _ensure_med(db, patient_id=a_pat.id, cid=ac1.id, name="Levothyroxine", dosage="50 mcg", freq="Once daily empty stomach", dur="Ongoing", pdate=date(2026, 9, 25), doctor="Dr. Anirban Sen", hosp=h_howrah.name, status="active", outcome="TSH normalized from 6.8 to 3.4 mIU/L.")
        _ensure_med(db, patient_id=a_pat.id, cid=ac1.id, name="Ferrous Ascorbate + Folic Acid", dosage="100 mg / 1.5 mg", freq="Once daily after lunch", dur="90 days", pdate=date(2026, 9, 25), doctor="Dr. Anirban Sen", hosp=h_howrah.name, status="active", outcome="Hemoglobin improving (10.6 -> 11.4 g/dL).")

        _ensure_inv(db, patient_id=a_pat.id, cid=ac1.id, test_name="Thyroid Function Test (TFT)", cat="Endocrinology", odate=date(2026, 9, 22), lab="Howrah General Clinic (Synthetic Demo)", notes="Baseline thyroid screening.", doc_id=None, results=[("TSH", "6.8", "mIU/L", "0.4 - 4.0", "high"), ("Free T4", "0.9", "ng/dL", "0.8 - 1.8", "normal")])
        _ensure_inv(db, patient_id=a_pat.id, cid=ac2.id, test_name="Thyroid Function Test (TFT)", cat="Endocrinology", odate=date(2026, 12, 10), lab="Metro Diagnostic Centre", notes="3-month follow-up TFT normalized.", doc_id=ananya_pdf.id, results=[("TSH", "3.4", "mIU/L", "0.4 - 4.0", "normal"), ("Free T4", "1.2", "ng/dL", "0.8 - 1.8", "normal")])
        _ensure_inv(db, patient_id=a_pat.id, cid=ac1.id, test_name="Complete Blood Count (CBC)", cat="Hematology", odate=date(2026, 9, 22), lab="Howrah General Clinic (Synthetic Demo)", notes="Baseline anemia workup.", doc_id=None, results=[("Hemoglobin", "10.6", "g/dL", "12.0 - 15.5", "low"), ("Serum Ferritin", "11", "ng/mL", "15 - 150", "low")])
        _ensure_followup(db, patient_id=a_pat.id, cid=ac2.id, title="Repeat TSH & Hemoglobin review in 3 months", due=date(2027, 3, 12), hosp=h_howrah.name, doctor="Dr. Anirban Sen", spec="General Medicine", instructions="Bring morning fasting TFT report.")

        # ==================================================================
        # PATIENT 3: Subir Karmakar — UNKNOWN ALLERGY STATUS (0 allergy rows!)
        # + mixed patient_reported vs doctor-verified records!
        # ==================================================================
        s_user, s_pat, s_new = _get_or_create_patient(
            db,
            email="subir.patient@medledger.demo",
            phone="+91-9000000301",
            full_name="Subir Karmakar (Synthetic)",
            code="ML-WB-2026-0103",
            dob=date(1966, 11, 5),
            gender="Male",
            blood_group="A+",
            address="Curzon Gate Road, Burdwan",
            district="Purba Bardhaman",
            emergency_name="Sujata Karmakar (Spouse)",
            emergency_phone="+91-9000000302",
            emergency_notes="Allergy history not yet formally verified/recorded (UNKNOWN status).",
            language="bn",
        )
        _ensure_consent(db, patient_id=s_pat.id, doctor=doc_sen, reason="Diabetes & blood pressure cross-hospital review")
        _ensure_consent(db, patient_id=s_pat.id, doctor=doc_chat, reason="Internal medicine glycemic control referral")

        subir_pdf = _ensure_pdf_doc(
            db, patient=s_pat, user=s_user,
            file_name="subir_diabetes_kft_2026_12_05_synthetic.pdf",
            doc_type="lab_report",
            title="Glycemic & Renal Screening Panel",
            lines=[
                "Patient: Subir Karmakar (Synthetic) | ID: ML-WB-2026-0103",
                "Laboratory: Metro Diagnostic Centre, Kolkata",
                "Date: 2026-12-05",
                "HbA1c: 6.9 %  (Ref: < 5.7 normal; < 7.0 target in controlled T2DM)",
                "Fasting Glucose: 124 mg/dL (Ref: 70 - 100)",
                "Serum Creatinine: 1.0 mg/dL (Ref: 0.7 - 1.3) [Normal]",
                "Note: Allergy status NOT recorded in this report.",
            ],
            summary="Glycemic & Renal Panel (2026-12-05): HbA1c 6.9%, Fasting Glucose 124 mg/dL, Creatinine 1.0 mg/dL.",
        )
        sc1 = _ensure_consultation(
            db, patient_id=s_pat.id, hospital=h_burdwan, doctor_name="Self-reported prior clinic note",
            visit_date=date(2026, 8, 19),
            reason="Mild dizziness reported after morning walk",
            notes="Patient reported mild sweating and dizziness before breakfast while taking Glimepiride. Unverified patient-entered note pending clinician check.",
            source_type="text", vstatus="patient_reported", doc_id=None,
            author_name="Subir Karmakar (Synthetic)", created_by=s_user.id, lang="bn",
        )
        sc2 = _ensure_consultation(
            db, patient_id=s_pat.id, hospital=h_burdwan, doctor_name="Dr. Sohini Chatterjee",
            doctor_id=doc_chat.id if doc_chat else None,
            visit_date=date(2026, 12, 6),
            reason="Quarterly Type 2 Diabetes & Hypertension referral review",
            notes="BP well controlled (128/78 mmHg). Discontinued Glimepiride after suspected mild hypoglycemia episode; maintained Metformin 500 mg and Telmisartan 40 mg. Allergy history remains to be confirmed at next visit.",
            source_type="pdf", vstatus="verified", doc_id=subir_pdf.id,
            author_name="Dr. Sohini Chatterjee", created_by=doc_chat_user.id if doc_chat_user else s_user.id,
        )
        _ensure_dx(db, patient_id=s_pat.id, cid=sc2.id, name="Type 2 Diabetes Mellitus (Well Controlled)", ddate=date(2026, 12, 6), author="Dr. Sohini Chatterjee")
        _ensure_dx(db, patient_id=s_pat.id, cid=sc2.id, name="Essential Hypertension", ddate=date(2026, 12, 6), author="Dr. Sohini Chatterjee")

        _ensure_med(db, patient_id=s_pat.id, cid=sc1.id, name="Glimepiride", dosage="1 mg", freq="Once daily before breakfast", dur="Stopped", pdate=date(2026, 8, 19), doctor="Dr. Sohini Chatterjee", hosp=h_burdwan.name, status="discontinued_by_doctor", outcome="Stopped due to reported mild morning hypoglycemia/dizziness.", side_effects="Mild sweating and dizziness", vstatus="verified")
        _ensure_med(db, patient_id=s_pat.id, cid=sc2.id, name="Metformin", dosage="500 mg", freq="Twice daily after meals", dur="Ongoing", pdate=date(2026, 12, 6), doctor="Dr. Sohini Chatterjee", hosp=h_burdwan.name, status="active", outcome="HbA1c maintained at 6.9%.", doc_id=subir_pdf.id)
        _ensure_med(db, patient_id=s_pat.id, cid=sc2.id, name="Telmisartan", dosage="40 mg", freq="Once daily morning", dur="Ongoing", pdate=date(2026, 12, 6), doctor="Dr. Sohini Chatterjee", hosp=h_burdwan.name, status="active", outcome="BP steady around 128/78 mmHg.")

        _ensure_inv(db, patient_id=s_pat.id, cid=sc2.id, test_name="Blood Glucose & HbA1c", cat="Biochemistry", odate=date(2026, 12, 5), lab="Metro Diagnostic Centre", notes="Quarterly glycemic panel.", doc_id=subir_pdf.id, results=[("HbA1c", "6.9", "%", "< 5.7", "high"), ("Fasting Blood Glucose", "124", "mg/dL", "70 - 100", "high")])
        _ensure_inv(db, patient_id=s_pat.id, cid=sc2.id, test_name="Kidney Function Test (KFT)", cat="Biochemistry", odate=date(2026, 12, 5), lab="Metro Diagnostic Centre", notes="Annual renal screening for diabetes.", doc_id=subir_pdf.id, results=[("Serum Creatinine", "1.0", "mg/dL", "0.7 - 1.3", "normal"), ("Blood Urea", "30", "mg/dL", "15 - 40", "normal")])
        _ensure_followup(db, patient_id=s_pat.id, cid=sc2.id, title="Verify allergy history & repeat HbA1c in 3 months", due=date(2027, 3, 6), hosp=h_burdwan.name, doctor="Dr. Sohini Chatterjee", spec="Internal Medicine", instructions="Bring home BP log and confirm any past drug allergies.")

        # Sync succinct verified facts to Geniffy Path 1 (idempotent per patient space!)
        for pat, u, entries in [
            (
                a_pat, a_user,
                [
                    ("ananya-demo-nkda-2026-12-12", "allergy", "Explicitly recorded No Known Drug Allergies (NKDA), verified by Dr. Anirban Sen on 2026-12-12. [SYNTHETIC DEMO DATA]", "2026-12-12", h_howrah.name),
                    ("ananya-demo-tft-2026-12-10", "investigation", "Follow-up TFT (2026-12-10): TSH normalized to 3.4 mIU/L (down from 6.8 mIU/L on 2026-09-22); Free T4 1.2 ng/dL; Hemoglobin improved to 11.4 g/dL. [SYNTHETIC DEMO DATA]", "2026-12-10", h_metro.name),
                ],
            ),
            (
                s_pat, s_user,
                [
                    ("subir-demo-visit-2026-12-06", "visit", "Quarterly T2DM & Hypertension review with Dr. Sohini Chatterjee (2026-12-06): BP 128/78 mmHg; Glimepiride discontinued due to mild morning dizziness; Metformin 500 mg & Telmisartan 40 mg active. Allergy status not yet recorded (UNKNOWN). [SYNTHETIC DEMO DATA]", "2026-12-06", h_burdwan.name),
                    ("subir-demo-lab-2026-12-05", "investigation", "Glycemic & Renal Panel (2026-12-05): HbA1c 6.9%, Fasting Glucose 124 mg/dL, Serum Creatinine 1.0 mg/dL. [SYNTHETIC DEMO DATA]", "2026-12-05", h_metro.name),
                ],
            ),
        ]:
            for ikey, cat, txt, dt_str, hosp in entries:
                memory.remember(
                    db,
                    patient_id=pat.id,
                    category=cat,
                    content=txt,
                    source_type="doctor_entry",
                    author_name="MedLedger Synthetic Seed",
                    verification_status="verified",
                    event_date=dt_str,
                    hospital_name=hosp,
                    idempotency_key=ikey,
                    patient_name=u.full_name,
                )

        db.commit()
        print("ADDITIONAL_DEMO_SEED_OK:", {"ananya_created": a_new, "subir_created": s_new})
        for label, pat in [("Ramesh", None), ("Ananya", a_pat), ("Subir", s_pat)]:
            if pat is None:
                continue
            print(f"SUMMARY_{label.upper()}:", {
                "code": pat.medledger_patient_code,
                "visits": db.query(Consultation).filter_by(patient_id=pat.id).count(),
                "dx": db.query(Diagnosis).filter_by(patient_id=pat.id).count(),
                "meds": db.query(Medicine).filter_by(patient_id=pat.id).count(),
                "allergies": db.query(Allergy).filter_by(patient_id=pat.id).count(),
                "investigations": db.query(Investigation).filter_by(patient_id=pat.id).count(),
                "docs": db.query(Document).filter_by(patient_id=pat.id).count(),
                "followups": db.query(Followup).filter_by(patient_id=pat.id).count(),
                "consents": db.query(ConsentGrant).filter_by(patient_id=pat.id, status="active").count(),
            })
    finally:
        db.close()


if __name__ == "__main__":
    run_seed()
