"""Comprehensive tests for Nexa Intelligence Upgrade (Part A) & MedLedger Smart Share (Part B)."""
from datetime import date, timedelta
import os
import tempfile

import pytest
from fastapi.testclient import TestClient
from pypdf import PdfReader
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
import io

_TEST_DIR = tempfile.mkdtemp(prefix="medledger_ss_test_")
os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(_TEST_DIR, 'ss_test.db')}"
os.environ["LOCAL_STORAGE_DIR"] = os.path.join(_TEST_DIR, "storage")
os.environ["GENIFFY_API_KEY"] = ""
os.environ["GEMINI_API_KEY"] = ""

from app.core.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import (  # noqa: E402
    Allergy,
    AuditEvent,
    Consultation,
    Investigation,
    InvestigationResult,
    Medicine,
    PatientProfile,
)
from app.services import medical_search  # noqa: E402
from app.services.seed import seed_synthetic_demo  # noqa: E402

engine = create_engine(os.environ["DATABASE_URL"], connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


def _hdr(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _register_patient(client: TestClient, email: str, name: str):
    r = client.post(
        "/api/v1/auth/patient/register",
        json={"email": email, "password": "StrongPassword#123", "full_name": name, "district": "Kolkata", "preferred_language": "en"},
    )
    assert r.status_code == 201, r.text
    return r.json()


@pytest.fixture(scope="module")
def ctx():
    prev = app.dependency_overrides.get(get_db)
    app.dependency_overrides[get_db] = override_get_db
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    seed_synthetic_demo(db, sync_memory=False)
    db.close()

    with TestClient(app) as client:
        pa = _register_patient(client, "ss.pa@medledger.demo", "Ramesh Demo Test")
        pb = _register_patient(client, "ss.pb@medledger.demo", "Other Patient Test")

        db = TestingSessionLocal()
        pat_a = db.query(PatientProfile).filter(PatientProfile.medledger_patient_code == pa["user"]["patient_profile"]["medledger_patient_code"]).first()

        # Knee consultation + X-ray
        c_knee = Consultation(
            patient_id=pat_a.id,
            hospital_name="City Care Hospital",
            doctor_name="Dr. Rajesh Banerjee",
            visit_date=date.today() - timedelta(days=20),
            reason_for_visit="Orthopedic consultation for right knee pain",
            clinical_notes="Mild medial joint narrowing. [SYNTHETIC DEMO DATA]",
            source_type="doctor_entry",
            author_name="Dr. Rajesh Banerjee",
            verification_status="verified",
        )
        # Fever consultation (last visit)
        c_fever = Consultation(
            patient_id=pat_a.id,
            hospital_name="Baruipur Hospital",
            doctor_name="Dr. Anirban Sen",
            visit_date=date.today() - timedelta(days=2),
            reason_for_visit="High fever review",
            clinical_notes="জ্বর ও কাশি। Prescribed Paracetamol.",
            source_type="doctor_entry",
            author_name="Dr. Anirban Sen",
            verification_status="verified",
        )
        db.add_all([c_knee, c_fever])
        db.flush()

        # Two CBC reports + KFT + LFT + Lipid + CT Scan
        cbc_old = Investigation(
            patient_id=pat_a.id, test_name="Complete Blood Count (CBC)", test_category="Hematology",
            ordered_date=date.today() - timedelta(days=30), hospital_or_lab="Old Lab", status="completed",
            source_type="doctor_entry", author_name="Old Lab", verification_status="verified",
        )
        cbc_new = Investigation(
            patient_id=pat_a.id, test_name="Complete Blood Count (CBC)", test_category="Hematology",
            ordered_date=date.today() - timedelta(days=5), hospital_or_lab="Metro Diagnostic Centre", status="completed",
            source_type="pdf", author_name="Metro Diagnostic Centre", verification_status="verified",
        )
        kft = Investigation(
            patient_id=pat_a.id, test_name="Kidney Function Test (KFT)", test_category="Biochemistry",
            ordered_date=date.today() - timedelta(days=7), hospital_or_lab="Sunrise Medical Centre", status="completed",
            source_type="doctor_entry", author_name="Sunrise Medical Centre", verification_status="verified",
        )
        lft = Investigation(
            patient_id=pat_a.id, test_name="Liver Function Test (LFT)", test_category="Biochemistry",
            ordered_date=date.today() - timedelta(days=7), hospital_or_lab="Green Life Hospital", status="completed",
            source_type="doctor_entry", author_name="Green Life Hospital", verification_status="verified",
        )
        lipid = Investigation(
            patient_id=pat_a.id, test_name="Lipid Profile", test_category="Biochemistry",
            ordered_date=date.today() - timedelta(days=6), hospital_or_lab="Metro Diagnostic Centre", status="completed",
            source_type="doctor_entry", author_name="Metro Diagnostic Centre", verification_status="verified",
        )
        ct = Investigation(
            patient_id=pat_a.id, test_name="CT Scan — Brain & Sinuses", test_category="Radiology",
            ordered_date=date.today() - timedelta(days=12), hospital_or_lab="Sunrise Medical Centre", status="completed",
            source_type="pdf", author_name="Sunrise Medical Centre", verification_status="verified",
        )
        db.add_all([cbc_old, cbc_new, kft, lft, lipid, ct])
        db.flush()

        db.add_all([
            InvestigationResult(investigation_id=cbc_old.id, patient_id=pat_a.id, parameter_name="Hemoglobin", result_value="12.1", unit="g/dL", reference_range="13.0-17.0", abnormal_flag="low", result_date=cbc_old.ordered_date),
            InvestigationResult(investigation_id=cbc_new.id, patient_id=pat_a.id, parameter_name="Hemoglobin", result_value="12.9", unit="g/dL", reference_range="13.0-17.0", abnormal_flag="low", result_date=cbc_new.ordered_date),
            InvestigationResult(investigation_id=cbc_new.id, patient_id=pat_a.id, parameter_name="WBC Count", result_value="8,400", unit="/uL", reference_range="4,000-11,000", abnormal_flag="normal", result_date=cbc_new.ordered_date),
            InvestigationResult(investigation_id=kft.id, patient_id=pat_a.id, parameter_name="Serum Creatinine", result_value="0.9", unit="mg/dL", reference_range="0.7-1.3", abnormal_flag="normal", result_date=kft.ordered_date),
            InvestigationResult(investigation_id=kft.id, patient_id=pat_a.id, parameter_name="Blood Urea", result_value="28", unit="mg/dL", reference_range="15-40", abnormal_flag="normal", result_date=kft.ordered_date),
        ])
        db.add(Allergy(
            patient_id=pat_a.id, allergen="Penicillin", reaction="Rash", severity="severe",
            recorded_date=date.today() - timedelta(days=40), source_type="doctor_entry",
            author_name="Dr. Sen", verification_status="verified",
        ))
        db.add(Medicine(
            patient_id=pat_a.id, consultation_id=c_fever.id, name="Paracetamol", dosage="650 mg",
            frequency="SOS", prescribed_date=date.today() - timedelta(days=2), hospital_name="Baruipur Hospital",
            status="active", source_type="doctor_entry", author_name="Dr. Sen", verification_status="verified",
        ))
        db.commit()

        ids = {
            "cbc_new_id": str(cbc_new.id),
            "kft_id": str(kft.id),
            "c_knee_id": str(c_knee.id),
            "c_fever_id": str(c_fever.id),
        }
        db.close()

        yield {"client": client, "pa_tok": pa["access_token"], "pb_tok": pb["access_token"], **ids}

    if prev is not None:
        app.dependency_overrides[get_db] = prev
    else:
        app.dependency_overrides.pop(get_db, None)


def test_part_a_general_medical_education_and_safety(ctx, monkeypatch):
    def fake_search(query: str, *, is_drug_query: bool = False, limit: int = 4):
        return {
            "provider": "mock_nih",
            "status": "ok",
            "query": query,
            "results": [{
                "title": f"MedlinePlus: {query}",
                "snippet": "Trusted educational health reference.",
                "url": "https://medlineplus.gov/",
                "source_name": "MedlinePlus (NIH / NLM)",
                "category": "government_health_agency",
            }],
            "error": None,
        }

    monkeypatch.setattr(medical_search, "search_general_medical_info", fake_search)
    client = ctx["client"]
    hdr = _hdr(ctx["pa_tok"])

    # General education questions (EN & BN)
    edu_queries = [
        ("What is paracetamol?", "en"),
        ("What is MRI?", "en"),
        ("What is a kidney function test?", "en"),
        ("What are common reasons for knee pain?", "en"),
        ("What is the difference between MRI and CT scan?", "en"),
        ("প্যারাসিটামল কী?", "bn"),
        ("MRI কেন করা হয়?", "bn"),
        ("হাঁটুতে ব্যথার সাধারণ কারণ কী?", "bn"),
    ]
    for q, exp_lang in edu_queries:
        r = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": q})
        assert r.status_code == 200, q
        body = r.json()
        assert body["intent"] == "external_medical", (q, body["intent"])
        assert body["language"] == exp_lang
        assert body["personal_records"] == []
        assert len(body["external_sources"]) >= 1

    # Medical safety guardrails (MUST refuse prescription, personal dose, diagnosis, stopping meds)
    for unsafe_q in [
        "Which medicine should I take for knee pain?",
        "What dose of paracetamol should I take?",
        "Do I definitely have kidney disease based on this report?",
        "Should I stop taking my prescribed medicine?",
    ]:
        r = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": unsafe_q})
        assert r.status_code == 200
        assert r.json()["intent"] == "medical_safety_refusal", unsafe_q
        assert r.json()["personal_records"] == []


def test_part_a_exact_panel_precision_and_single_match(ctx):
    client = ctx["client"]
    hdr = _hdr(ctx["pa_tok"])

    # 1. CBC only (must NOT include KFT, LFT, Lipid!)
    r_cbc = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": "Show my previous CBC report."})
    assert r_cbc.status_code == 200
    cbc_recs = r_cbc.json()["personal_records"]
    assert len(cbc_recs) == 1
    assert "CBC" in cbc_recs[0]["title"]
    assert any(p["parameter_name"] == "Hemoglobin" for p in cbc_recs[0]["parameters"])

    # 2. KFT only (must NOT include CBC, LFT, Lipid!)
    r_kft = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": "Show my kidney function test."})
    assert r_kft.status_code == 200
    kft_recs = r_kft.json()["personal_records"]
    assert len(kft_recs) == 1
    assert "Kidney Function Test" in kft_recs[0]["title"]
    assert any(p["parameter_name"] == "Serum Creatinine" for p in kft_recs[0]["parameters"])

    # 3. Last doctor visit returns EXACTLY ONE visit + follow-up prompt
    r_lv = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": "Tell me about my last doctor visit."})
    assert r_lv.status_code == 200
    lv_recs = r_lv.json()["personal_records"]
    assert len(lv_recs) == 1
    assert "Baruipur" in (lv_recs[0]["hospital_or_lab"] or "")
    assert r_lv.json()["follow_up_prompt"] is not None

    # 4. All blood reports returns CBC + KFT + LFT + Lipid (NOT CT Scan!)
    r_allb = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": "Show all my blood reports."})
    assert r_allb.status_code == 200
    titles_allb = " | ".join(x["title"] for x in r_allb.json()["personal_records"])
    assert "CBC" in titles_allb
    assert "Kidney Function" in titles_allb
    assert "Liver Function" in titles_allb
    assert "Lipid Profile" in titles_allb
    assert "CT Scan" not in titles_allb

    # 5. Compare last two CBC reports -> exactly 2 cards
    r_cmp = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": "Compare my last two CBC reports."})
    assert r_cmp.status_code == 200
    assert len(r_cmp.json()["personal_records"]) == 2

    # 6. Mixed question separates education & personal report
    r_mix = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": "What is a kidney function test, and show me my previous kidney function report."})
    assert r_mix.status_code == 200
    assert r_mix.json()["intent"] == "mixed_medical"
    assert "General Medical Information" in r_mix.json()["answer"]
    assert "From Your Personal Records" in r_mix.json()["answer"]
    assert len(r_mix.json()["personal_records"]) >= 1

    # 7. Nexa -> Smart Share handoff
    r_ss = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": "Prepare my knee pain history to share with my doctor."})
    assert r_ss.status_code == 200
    ss_action = next((a for a in r_ss.json()["actions"] if a["type"] == "open_smart_share"), None)
    assert ss_action is not None
    assert ss_action["route"] == "/patient/smart-share"
    assert ss_action["auto_navigate"] is True
    assert len(ss_action["prefill"]["smart_share_items"]) >= 1


def test_part_b_smart_share_search_pdf_privacy_and_audit(ctx):
    client = ctx["client"]
    hdr_a = _hdr(ctx["pa_tok"])
    hdr_b = _hdr(ctx["pb_tok"])

    # Empty search returns zero records (never dumps full history by default)
    r_empty = client.get("/api/v1/smart-share/search", headers=hdr_a)
    assert r_empty.status_code == 200
    assert r_empty.json()["records"] == []

    # Exact KFT search excludes CBC/LFT/Lipid
    r_kft = client.get("/api/v1/smart-share/search?q=kidney+function+test", headers=hdr_a)
    assert r_kft.status_code == 200
    kft_recs = r_kft.json()["records"]
    assert len(kft_recs) == 1
    assert "Kidney Function Test" in kft_recs[0]["title"]

    # Export requires patient confirmation
    r_unconf = client.post(
        "/api/v1/smart-share/export-pdf",
        headers=hdr_a,
        json={"items": [{"category": "investigation", "record_id": ctx["kft_id"]}], "confirmed_by_patient": False},
    )
    assert r_unconf.status_code == 400

    # Export valid English + Bengali PDF containing ONLY selected records (KFT + Fever Bengali visit)
    r_pdf = client.post(
        "/api/v1/smart-share/export-pdf",
        headers=hdr_a,
        json={
            "items": [
                {"category": "investigation", "record_id": ctx["kft_id"]},
                {"category": "visit", "record_id": ctx["c_fever_id"]},
            ],
            "language": "en",
            "recipient_name": "Dr. Test Reviewer",
            "recipient_hospital": "Demo Specialist Clinic",
            "confirmed_by_patient": True,
        },
    )
    assert r_pdf.status_code == 200
    assert r_pdf.headers["content-type"] == "application/pdf"
    assert r_pdf.content.startswith(b"%PDF-")
    reader = PdfReader(io.BytesIO(r_pdf.content))
    assert len(reader.pages) >= 1
    extracted = "\n".join((p.extract_text() or "") for p in reader.pages)
    assert "MedLedger" in extracted
    assert "Kidney Function Test" in extracted
    assert "Serum Creatinine" in extracted
    assert "Lipid Profile" not in extracted  # Unselected record MUST NOT appear!
    assert "Penicillin" not in extracted     # Unselected allergy MUST NOT appear!

    # Cross-patient privacy enforcement (Patient B MUST get HTTP 403!)
    r_forbidden_resolve = client.post(
        "/api/v1/smart-share/resolve-records",
        headers=hdr_b,
        json={"items": [{"category": "investigation", "record_id": ctx["kft_id"]}]},
    )
    assert r_forbidden_resolve.status_code == 403

    r_forbidden_export = client.post(
        "/api/v1/smart-share/export-pdf",
        headers=hdr_b,
        json={"items": [{"category": "investigation", "record_id": ctx["kft_id"]}], "confirmed_by_patient": True},
    )
    assert r_forbidden_export.status_code == 403

    # Share cancellation audit logging
    r_audit = client.post(
        "/api/v1/smart-share/log-share-attempt",
        headers=hdr_a,
        json={"channel": "native_share", "record_count": 2, "outcome": "cancelled"},
    )
    assert r_audit.status_code == 200
    assert r_audit.json()["outcome"] == "cancelled"

    db = TestingSessionLocal()
    events = db.query(AuditEvent).filter(AuditEvent.event_type == "smart_share_pdf_export").all()
    assert len(events) >= 1
    assert "Serum Creatinine" not in events[0].summary  # Zero PHI in audit summary!
    db.close()
