"""Comprehensive tests for MedLedger 2.0 — NEXA AI Assistant (Part 17 scenarios)."""
from datetime import date, timedelta
import os
import tempfile

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

_TEST_DIR = tempfile.mkdtemp(prefix="medledger_nexa_test_")
os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(_TEST_DIR, 'nexa_test.db')}"
os.environ["LOCAL_STORAGE_DIR"] = os.path.join(_TEST_DIR, "storage")
os.environ["GENIFFY_API_KEY"] = ""
os.environ["GEMINI_API_KEY"] = ""

from app.core.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import (  # noqa: E402
    Allergy,
    Consultation,
    Document,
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
        json={
            "email": email,
            "password": "StrongPassword#123",
            "full_name": name,
            "district": "Kolkata",
            "preferred_language": "en",
        },
    )
    assert r.status_code == 201, r.text
    return r.json()


@pytest.fixture(scope="module")
def setup_ctx():
    prev_override = app.dependency_overrides.get(get_db)
    app.dependency_overrides[get_db] = override_get_db
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    seed_synthetic_demo(db, sync_memory=False)
    db.close()

    with TestClient(app) as client:
        pa = _register_patient(client, "patient.ortho@medledger.demo", "Arjun Das")
        pb = _register_patient(client, "patient.other@medledger.demo", "Maya Roy")

        db = TestingSessionLocal()
        pat_a = db.query(PatientProfile).filter(PatientProfile.medledger_patient_code == pa["user"]["patient_profile"]["medledger_patient_code"]).first()

        # Unrelated fever & endoscopy visits (must NOT leak into knee/orthopedic search!)
        db.add(Consultation(
            patient_id=pat_a.id,
            hospital_name="City Clinic",
            doctor_name="Dr. Ghosh",
            visit_date=date.today() - timedelta(days=50),
            reason_for_visit="Viral fever and cough",
            clinical_notes="Mild temperature for 2 days.",
            source_type="text",
            author_name="Arjun Das",
            verification_status="patient_reported",
        ))
        db.add(Consultation(
            patient_id=pat_a.id,
            hospital_name="Gastro Centre",
            doctor_name="Dr. Roy",
            visit_date=date.today() - timedelta(days=40),
            reason_for_visit="Routine endoscopy for gastritis",
            clinical_notes="Mild gastric redness.",
            source_type="doctor_entry",
            author_name="Dr. Roy",
            verification_status="verified",
        ))

        # Orthopedic knee visit + X-ray document + investigation
        knee_doc = Document(
            patient_id=pat_a.id,
            file_name="left_knee_xray_2025.pdf",
            mime_type="application/pdf",
            file_size_bytes=1234,
            storage_path="/tmp/fake_knee.pdf",
            storage_backend="local",
            document_type="diagnostic_report",
            extraction_status="confirmed",
        )
        db.add(knee_doc)
        db.flush()

        ortho_visit = Consultation(
            patient_id=pat_a.id,
            hospital_name="SSKM Orthopedic Unit",
            doctor_name="Dr. Banerjee",
            visit_date=date.today() - timedelta(days=20),
            reason_for_visit="Orthopedic consultation for left knee pain",
            clinical_notes="Suspected meniscus strain; advised knee X-ray.",
            source_type="doctor_entry",
            author_name="Dr. Banerjee",
            verification_status="verified",
            document_id=knee_doc.id,
        )
        db.add(ortho_visit)
        db.flush()

        db.add(Investigation(
            patient_id=pat_a.id,
            consultation_id=ortho_visit.id,
            test_name="Left Knee X-Ray",
            test_category="radiology",
            ordered_date=date.today() - timedelta(days=19),
            hospital_or_lab="SSKM Radiology",
            status="completed",
            source_type="image",
            author_name="SSKM Radiology",
            verification_status="verified",
            document_id=knee_doc.id,
            notes="No fracture seen in left knee joint.",
        ))

        # Last hospital visit prescription
        last_visit = Consultation(
            patient_id=pat_a.id,
            hospital_name="NRS Hospital",
            doctor_name="Dr. Mitra",
            visit_date=date.today() - timedelta(days=2),
            reason_for_visit="Follow-up consultation",
            clinical_notes="Prescribed Azithromycin course.",
            source_type="doctor_entry",
            author_name="Dr. Mitra",
            verification_status="verified",
        )
        db.add(last_visit)
        db.flush()
        db.add(Medicine(
            patient_id=pat_a.id,
            consultation_id=last_visit.id,
            name="Azithromycin",
            dosage="500 mg",
            frequency="OD",
            duration="5 days",
            prescribed_date=date.today() - timedelta(days=2),
            prescribing_doctor="Dr. Mitra",
            hospital_name="NRS Hospital",
            status="active",
            source_type="doctor_entry",
            author_name="Dr. Mitra",
            verification_status="verified",
        ))

        # Blood reports (older and latest)
        old_cbc = Investigation(
            patient_id=pat_a.id,
            test_name="CBC Blood Panel",
            ordered_date=date.today() - timedelta(days=60),
            hospital_or_lab="Old Lab",
            status="completed",
            source_type="text",
            author_name="Arjun Das",
            verification_status="patient_reported",
        )
        new_cbc = Investigation(
            patient_id=pat_a.id,
            test_name="Latest Complete Blood Count (CBC)",
            ordered_date=date.today() - timedelta(days=3),
            hospital_or_lab="Apollo Diagnostics",
            status="completed",
            source_type="pdf",
            author_name="Apollo Diagnostics",
            verification_status="verified",
        )
        db.add_all([old_cbc, new_cbc])
        db.flush()
        db.add(InvestigationResult(
            investigation_id=new_cbc.id,
            patient_id=pat_a.id,
            parameter_name="Hemoglobin",
            result_value="13.2",
            unit="g/dL",
            reference_range="13.0-17.0",
            result_date=date.today() - timedelta(days=3),
        ))

        # Conflicting allergy entries (doctor_verified vs patient_reported)
        db.add(Allergy(
            patient_id=pat_a.id,
            allergen="Penicillin",
            reaction="Rash",
            severity="severe",
            recorded_date=date.today() - timedelta(days=30),
            source_type="doctor_entry",
            author_name="Dr. Mitra",
            verification_status="verified",
        ))
        db.add(Allergy(
            patient_id=pat_a.id,
            allergen="Penicillin",
            reaction="Mild itching",
            severity="mild",
            recorded_date=date.today() - timedelta(days=10),
            source_type="text",
            author_name="Arjun Das",
            verification_status="patient_reported",
        ))

        db.commit()
        pat_a_id = str(pat_a.id)
        knee_doc_id = str(knee_doc.id)
        db.close()

        yield {
            "client": client,
            "pa_token": pa["access_token"],
            "pb_token": pb["access_token"],
            "pat_a_id": pat_a_id,
            "knee_doc_id": knee_doc_id,
        }

    if prev_override is not None:
        app.dependency_overrides[get_db] = prev_override
    else:
        app.dependency_overrides.pop(get_db, None)


def test_nexa_public_chat_blocks_private_records(setup_ctx):
    client = setup_ctx["client"]
    r = client.post("/api/v1/nexa/public-chat", json={"message": "Find my knee X-ray report."})
    assert r.status_code == 200
    body = r.json()
    assert body["intent"] == "login_assist"
    assert body["personal_records"] == []
    assert body["actions"][0]["route"] == "/login/patient"


def test_nexa_orthopedic_precision_excludes_unrelated(setup_ctx):
    client = setup_ctx["client"]
    r = client.post(
        "/api/v1/nexa/chat",
        headers=_hdr(setup_ctx["pa_token"]),
        json={"message": "I'm visiting an orthopedic doctor. Find my previous knee-related records."},
    )
    assert r.status_code == 200
    recs = r.json()["personal_records"]
    assert len(recs) >= 2
    combined = " ".join((x["title"] + " " + x["summary"]).lower() for x in recs)
    assert "knee" in combined
    assert "fever" not in combined
    assert "endoscopy" not in combined


def test_nexa_bengali_knee_query(setup_ctx):
    client = setup_ctx["client"]
    r = client.post(
        "/api/v1/nexa/chat",
        headers=_hdr(setup_ctx["pa_token"]),
        json={"message": "আমার আগের হাঁটুর সমস্যার এক্স-রে রিপোর্টটা দেখাও।", "language": "bn"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["language"] == "bn"
    titles = " ".join(x["title"].lower() for x in body["personal_records"])
    assert "knee" in titles or "orthopedic" in titles


def test_nexa_latest_blood_and_last_visit_medicine(setup_ctx):
    client = setup_ctx["client"]
    rb = client.post(
        "/api/v1/nexa/chat",
        headers=_hdr(setup_ctx["pa_token"]),
        json={"message": "Find my latest blood report."},
    )
    assert rb.status_code == 200
    blood_recs = rb.json()["personal_records"]
    assert len(blood_recs) >= 1
    assert "Latest Complete Blood Count" in blood_recs[0]["title"]

    rm = client.post(
        "/api/v1/nexa/chat",
        headers=_hdr(setup_ctx["pa_token"]),
        json={"message": "Show me the medicine prescribed during my last hospital visit."},
    )
    assert rm.status_code == 200
    med_titles = " ".join(x["title"] for x in rm.json()["personal_records"])
    assert "Azithromycin" in med_titles


def test_nexa_personal_vs_external_and_missing_honesty(setup_ctx, monkeypatch):
    def fake_search(query: str, *, is_drug_query: bool = False, limit: int = 4):
        return {
            "provider": "mock_nih_test",
            "status": "ok",
            "query": query,
            "results": [
                {
                    "title": f"NIH Reference: {query}",
                    "snippet": "Official medical information summary.",
                    "url": "https://medlineplus.gov/mriscans.html",
                    "source_name": "MedlinePlus (NIH / NLM)",
                    "category": "government_health_agency",
                }
            ],
            "error": None,
        }

    monkeypatch.setattr(medical_search, "search_general_medical_info", fake_search)
    client = setup_ctx["client"]

    # 1. Personal check for missing MRI -> must NOT use external medical websites!
    rp = client.post(
        "/api/v1/nexa/chat",
        headers=_hdr(setup_ctx["pa_token"]),
        json={"message": "Was MRI prescribed to me?"},
    )
    assert rp.status_code == 200
    assert rp.json()["external_sources"] == []
    assert "couldn't find a matching mri scan record" in rp.json()["answer"].lower()

    # 2. General medical query -> external authoritative sources with clickable URL
    rext = client.post(
        "/api/v1/nexa/chat",
        headers=_hdr(setup_ctx["pa_token"]),
        json={"message": "What is an MRI?"},
    )
    assert rext.status_code == 200
    assert rext.json()["intent"] == "external_medical"
    assert len(rext.json()["external_sources"]) == 1
    assert rext.json()["external_sources"][0]["url"].startswith("https://medlineplus.gov/")

    # 3. Mixed query -> returns BOTH personal records AND separated external source
    rmix = client.post(
        "/api/v1/nexa/chat",
        headers=_hdr(setup_ctx["pa_token"]),
        json={"message": "What is Azithromycin generally used for and was it prescribed to me?"},
    )
    assert rmix.status_code == 200
    assert rmix.json()["intent"] == "mixed_medical"
    assert any("Azithromycin" in x["title"] for x in rmix.json()["personal_records"])
    assert len(rmix.json()["external_sources"]) == 1


def test_nexa_allergy_conflict_navigation_and_confirmation(setup_ctx):
    client = setup_ctx["client"]
    # Allergy verification conflict surfaced
    ra = client.post(
        "/api/v1/nexa/chat",
        headers=_hdr(setup_ctx["pa_token"]),
        json={"message": "What allergies are recorded in my history?"},
    )
    assert ra.status_code == 200
    assert len(ra.json()["conflicts"]) >= 1

    # Navigation intent
    rn = client.post(
        "/api/v1/nexa/chat",
        headers=_hdr(setup_ctx["pa_token"]),
        json={"message": "Take me to my investigations."},
    )
    assert rn.status_code == 200
    assert rn.json()["actions"][0]["route"] == "/patient/investigations"
    assert rn.json()["actions"][0]["auto_navigate"] is True

    # Add record assist requires confirmation (no silent DB save)
    radd = client.post(
        "/api/v1/nexa/chat",
        headers=_hdr(setup_ctx["pa_token"]),
        json={"message": "Help me add a new medicine Paracetamol 500mg"},
    )
    assert radd.status_code == 200
    assert radd.json()["requires_confirmation"] is True
    assert radd.json()["actions"][0]["prefill"]["medicine_name"] == "Paracetamol"

    # Explicit memory save workflow
    rmem = client.post(
        "/api/v1/nexa/chat",
        headers=_hdr(setup_ctx["pa_token"]),
        json={"message": "Remember that I felt mild ankle stiffness yesterday."},
    )
    assert rmem.status_code == 200
    assert rmem.json()["requires_confirmation"] is True
    assert rmem.json()["confirmation_payload"]["type"] == "save_memory"

    rconf = client.post(
        "/api/v1/nexa/confirm-memory",
        headers=_hdr(setup_ctx["pa_token"]),
        json={"category": "visit", "content": "Mild ankle stiffness yesterday."},
    )
    assert rconf.status_code == 201
    assert rconf.json()["saved"] is True
    assert rconf.json()["verification_status"] == "patient_reported"


def test_nexa_strict_patient_isolation_and_doc_signed_url_auth(setup_ctx):
    client = setup_ctx["client"]
    # Patient B queries for Patient A's knee records -> MUST return empty!
    r = client.post(
        "/api/v1/nexa/chat",
        headers=_hdr(setup_ctx["pb_token"]),
        json={"message": "Find my previous knee-related records.", "context_patient_id": setup_ctx["pat_a_id"]},
    )
    assert r.status_code == 200
    assert r.json()["personal_records"] == []

    # Patient B cannot fetch signed URL for Patient A's document
    rd = client.get(
        f"/api/v1/documents/{setup_ctx['knee_doc_id']}/signed-url",
        headers=_hdr(setup_ctx["pb_token"]),
    )
    assert rd.status_code == 403


def test_nexa_round2_precision_modes_comparison_and_tts(setup_ctx, monkeypatch):
    """Comprehensive Round 2 tests: FAST/INTELLIGENT routing, headache/CT/current-meds/dashboard/compare, TTS sanitizer."""
    from app.services import nexa_tts

    client = setup_ctx["client"]
    hdr = _hdr(setup_ctx["pa_token"])

    # Seed extra synthetic records for Round 2 cases on Patient A
    import uuid as _uuid
    db = TestingSessionLocal()
    pat_a = db.query(PatientProfile).filter(PatientProfile.id == _uuid.UUID(setup_ctx["pat_a_id"])).first()

    # Add headache consultation (must NOT leak into knee search and vice versa)
    db.add(Consultation(
        patient_id=pat_a.id,
        hospital_name="Green Life Multispeciality Hospital",
        doctor_name="Dr. Kavita Das",
        visit_date=date.today() - timedelta(days=15),
        reason_for_visit="Recurring headache and migraine review",
        clinical_notes="Advised sinus CT scan. [SYNTHETIC DEMO DATA]",
        source_type="doctor_entry",
        author_name="Dr. Kavita Das",
        verification_status="verified",
    ))
    # Add CT scan investigation
    db.add(Investigation(
        patient_id=pat_a.id,
        test_name="CT Scan — Brain & Paranasal Sinuses",
        test_category="radiology",
        ordered_date=date.today() - timedelta(days=14),
        hospital_or_lab="Sunrise Medical Centre",
        status="completed",
        source_type="pdf",
        author_name="Sunrise Medical Centre",
        verification_status="verified",
        notes="Normal brain CT; mild left maxillary sinusitis.",
    ))
    # Add discontinued medicine (must be EXCLUDED from current medications!)
    db.add(Medicine(
        patient_id=pat_a.id,
        name="Aceclofenac",
        dosage="100 mg",
        frequency="BD",
        prescribed_date=date.today() - timedelta(days=25),
        hospital_name="City Care Hospital",
        status="discontinued_by_doctor",
        source_type="doctor_entry",
        author_name="Dr. Banerjee",
        verification_status="verified",
    ))
    # Ensure older CBC also has matching Hemoglobin result for comparison
    old_cbc = db.query(Investigation).filter(Investigation.patient_id == pat_a.id, Investigation.test_name == "CBC Blood Panel").first()
    if old_cbc and not old_cbc.results:
        db.add(InvestigationResult(
            investigation_id=old_cbc.id,
            patient_id=pat_a.id,
            parameter_name="Hemoglobin",
            result_value="12.0",
            unit="g/dL",
            reference_range="13.0-17.0",
            result_date=date.today() - timedelta(days=60),
        ))
    db.commit()
    db.close()

    # 1. Headache query returns ONLY headache/migraine, NOT fever/knee
    rh = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": "Show my headache history."})
    assert rh.status_code == 200
    assert rh.json()["answer_mode"] == "fast"
    htext = " ".join((x["title"] + " " + x["summary"]).lower() for x in rh.json()["personal_records"])
    assert "headache" in htext
    assert "knee" not in htext
    assert "fever" not in htext

    # 2. Fever query returns ONLY fever, NOT knee/headache
    rf = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": "Show my fever history."})
    assert rf.status_code == 200
    ftext = " ".join((x["title"] + " " + x["summary"]).lower() for x in rf.json()["personal_records"])
    assert "fever" in ftext
    assert "knee" not in ftext

    # 3. CT scan query ranks the CT Scan investigation #1 and only returns records mentioning CT scan
    rct = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": "Show my CT scan."})
    assert rct.status_code == 200
    ct_recs = rct.json()["personal_records"]
    assert len(ct_recs) >= 1
    assert "CT Scan" in ct_recs[0]["title"]
    assert all("ct" in (x["title"] + " " + x["summary"]).lower() for x in ct_recs)
    assert all("knee" not in (x["title"] + " " + x["summary"]).lower() for x in ct_recs)

    # 4. Current medications EXCLUDES discontinued Aceclofenac
    rcm = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": "Show my current medications."})
    assert rcm.status_code == 200
    assert rcm.json()["answer_mode"] == "fast"
    assert rcm.json()["intent_category"] == "GET_CURRENT_MEDICATIONS"
    med_titles = " ".join(x["title"] for x in rcm.json()["personal_records"])
    assert "Azithromycin" in med_titles
    assert "Aceclofenac" not in med_titles
    assert "excluded from current medications" in rcm.json()["answer"].lower()

    # 5. Previous hospital visits
    rv = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": "Show my previous hospital visits."})
    assert rv.status_code == 200
    assert len(rv.json()["personal_records"]) >= 3

    # 6. Dashboard summary -> FAST mode with aggregate counts
    rdash = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": "Give me a quick dashboard summary."})
    assert rdash.status_code == 200
    assert rdash.json()["intent_category"] == "DASHBOARD_SUMMARY"
    assert rdash.json()["answer_mode"] == "fast"
    assert "Hospital visits" in rdash.json()["answer"]

    # 7. Compare blood reports -> INTELLIGENT mode with numeric delta
    rcmp = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": "Compare my previous and latest blood reports."})
    assert rcmp.status_code == 200
    assert rcmp.json()["intent_category"] == "COMPARE_REPORTS"
    assert rcmp.json()["answer_mode"] == "intelligent"
    rows = rcmp.json().get("comparison_table") or []
    hb_row = next((r for r in rows if r["parameter"] == "Hemoglobin"), None)
    assert hb_row is not None
    assert hb_row["previous_value"] == "12.0"
    assert hb_row["latest_value"] == "13.2"
    assert hb_row["direction"] == "up"

    # 8. Missing record returns subject-specific honest message
    rmiss = client.post("/api/v1/nexa/chat", headers=hdr, json={"message": "Show my ultrasound USG report."})
    assert rmiss.status_code == 200
    assert rmiss.json()["personal_records"] == []
    assert "ultrasound" in rmiss.json()["answer"].lower()

    # 9. Bengali Unicode TTS sanitizer strips markdown while preserving Bengali chars + danda + drug name
    cleaned_bn = nexa_tts.sanitize_text_for_speech(
        "**সর্বশেষ রিপোর্ট**\n- Paracetamol 650 mg। দেখুন https://example.com/a",
        lang="bn",
    )
    assert "সর্বশেষ রিপোর্ট" in cleaned_bn
    assert "Paracetamol 650 mg" in cleaned_bn
    assert "।" in cleaned_bn
    assert "**" not in cleaned_bn
    assert "https://" not in cleaned_bn

    # 10. TTS endpoint returns mocked audio/mpeg + X-Nexa-Voice header for Bengali
    async def fake_synth(text: str, *, language: str | None = None, speed: float = 1.0):
        return b"ID3FAKEAUDIO", {"X-Nexa-Voice": "bn-IN-TanishaaNeural", "X-Nexa-Lang": "bn", "X-Nexa-TTS-Ms": "12.0"}

    monkeypatch.setattr(nexa_tts, "synthesize_speech", fake_synth)
    rtts = client.post("/api/v1/nexa/tts", json={"text": "নমস্কার! আমি নেক্সা।", "language": "bn", "speed": 1.0})
    assert rtts.status_code == 200
    assert rtts.headers["content-type"] == "audio/mpeg"
    assert rtts.headers["x-nexa-voice"] == "bn-IN-TanishaaNeural"
    assert rtts.content == b"ID3FAKEAUDIO"

