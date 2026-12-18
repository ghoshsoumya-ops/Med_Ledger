import io
import os
import tempfile
import uuid
from datetime import date, datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Configure isolated test DB and storage before importing app
_TEST_DIR = tempfile.mkdtemp(prefix="medledger_test_")
os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(_TEST_DIR, 'test_medledger.db')}"
os.environ["LOCAL_STORAGE_DIR"] = os.path.join(_TEST_DIR, "storage")
os.environ["GENIFFY_API_KEY"] = ""
os.environ["GEMINI_API_KEY"] = ""

from app.core.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import ConsentGrant, User  # noqa: E402
from app.services.seed import seed_synthetic_demo  # noqa: E402

engine = create_engine(os.environ["DATABASE_URL"], connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(scope="module")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    seed_synthetic_demo(db, sync_memory=True)
    db.close()
    with TestClient(app) as c:
        yield c


def _auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _register_patient(client: TestClient, email: str, name: str = "Test Patient"):
    r = client.post(
        "/api/v1/auth/patient/register",
        json={
            "email": email,
            "password": "StrongPassword#123",
            "full_name": name,
            "district": "Howrah",
            "preferred_language": "bn",
        },
    )
    assert r.status_code == 201, r.text
    return r.json()


def _register_doctor(client: TestClient, email: str, reg_no: str, hospital: str = "District Hospital"):
    r = client.post(
        "/api/v1/auth/doctor/register",
        json={
            "email": email,
            "password": "StrongPassword#123",
            "full_name": "Dr. Test Physician",
            "hospital_name": hospital,
            "medical_registration_number": reg_no,
            "speciality": "General Medicine",
        },
    )
    assert r.status_code == 201, r.text
    return r.json()


def _login(client: TestClient, email: str, password: str):
    r = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()


def test_role_separation_and_patient_isolation(client: TestClient):
    p1 = _register_patient(client, "p1_iso@example.com", "Patient One")
    p2 = _register_patient(client, "p2_iso@example.com", "Patient Two")

    # P1 adds a private visit
    v_res = client.post(
        "/api/v1/visits",
        headers=_auth_header(p1["access_token"]),
        json={
            "hospital_name": "Baruipur Hospital",
            "visit_date": date.today().isoformat(),
            "reason_for_visit": "Private diabetes follow-up",
            "diagnosis": "Type 2 Diabetes",
        },
    )
    assert v_res.status_code == 201
    p1_visit_id = v_res.json()["visit_id"]

    # P2 cannot see P1's visit or memory
    p2_visits = client.get("/api/v1/visits", headers=_auth_header(p2["access_token"]))
    assert p2_visits.status_code == 200
    assert all(v["id"] != p1_visit_id for v in p2_visits.json())

    p2_visit_detail = client.get(f"/api/v1/visits/{p1_visit_id}", headers=_auth_header(p2["access_token"]))
    assert p2_visit_detail.status_code == 403

    # P2's Geniffy space ID is strictly different from P1's
    assert p1["user"]["patient_profile"]["geniffy_space_id"] != p2["user"]["patient_profile"]["geniffy_space_id"]
    assert p1["user"]["patient_profile"]["geniffy_space_id"] == f"user_{p1['user']['patient_profile']['id']}"

    # Admin cannot read patient clinical visits directly
    admin_auth = _login(client, "admin@medledger.demo", "MedLedgerAdmin#2026")
    admin_visits = client.get("/api/v1/visits", headers=_auth_header(admin_auth["access_token"]))
    assert admin_visits.status_code == 403


def test_doctor_verification_and_consent_lifecycle(client: TestClient):
    patient = _register_patient(client, "consent_pat@example.com", "Consent Patient")
    patient_id = patient["user"]["patient_profile"]["id"]
    doc = _register_doctor(client, "doc_verify@example.com", "WBMC-TEST-1001", "SSKM Demo")
    doc_id = doc["user"]["doctor_profile"]["id"]

    # Unverified doctor is blocked from searching patients or requesting consent
    search_unverified = client.get("/api/v1/doctors/patients/search?q=Consent", headers=_auth_header(doc["access_token"]))
    assert search_unverified.status_code == 403

    # Admin verifies the doctor
    admin = _login(client, "admin@medledger.demo", "MedLedgerAdmin#2026")
    ver_res = client.post(
        f"/api/v1/admin/doctors/{doc_id}/verify",
        headers=_auth_header(admin["access_token"]),
        json={"doctor_id": doc_id, "status": "verified", "notes": "Verified for test"},
    )
    assert ver_res.status_code == 200

    # Doctor cannot access workspace before consent
    ws_no_consent = client.get(
        f"/api/v1/doctors/patients/{patient_id}/workspace",
        headers=_auth_header(doc["access_token"]),
    )
    assert ws_no_consent.status_code == 403

    # Doctor requests consent -> Patient rejects first
    req1 = client.post(
        "/api/v1/consent/request",
        headers=_auth_header(doc["access_token"]),
        json={"patient_id": patient_id, "reason_for_access": "Initial check", "requested_duration_hours": 12},
    )
    assert req1.status_code == 201
    rej = client.post(
        "/api/v1/consent/reject",
        headers=_auth_header(patient["access_token"]),
        json={"request_id": req1.json()["id"]},
    )
    assert rej.status_code == 200
    assert rej.json()["status"] == "rejected"

    # Doctor requests again -> Patient approves -> Access works -> Patient revokes -> Access blocked
    req2 = client.post(
        "/api/v1/consent/request",
        headers=_auth_header(doc["access_token"]),
        json={"patient_id": patient_id, "reason_for_access": "Fever evaluation", "requested_duration_hours": 12},
    )
    app_res = client.post(
        "/api/v1/consent/approve",
        headers=_auth_header(patient["access_token"]),
        json={"request_id": req2.json()["id"]},
    )
    assert app_res.status_code == 200
    grant_id = app_res.json()["grant_id"]

    ws_ok = client.get(
        f"/api/v1/doctors/patients/{patient_id}/workspace",
        headers=_auth_header(doc["access_token"]),
    )
    assert ws_ok.status_code == 200

    rev = client.post(
        "/api/v1/consent/revoke",
        headers=_auth_header(patient["access_token"]),
        json={"grant_id": grant_id},
    )
    assert rev.status_code == 200
    assert rev.json()["status"] == "revoked"

    ws_revoked = client.get(
        f"/api/v1/doctors/patients/{patient_id}/workspace",
        headers=_auth_header(doc["access_token"]),
    )
    assert ws_revoked.status_code == 403

    # Expired consent check
    db = TestingSessionLocal()
    expired_grant = ConsentGrant(
        patient_id=uuid.UUID(patient_id),
        doctor_id=uuid.UUID(doc_id),
        hospital_name="SSKM Demo",
        reason_for_access="Expired test",
        allowed_categories=["all"],
        granted_at=datetime.now(timezone.utc) - timedelta(hours=5),
        expires_at=datetime.now(timezone.utc) - timedelta(hours=1),
        status="active",
    )
    db.add(expired_grant)
    db.commit()
    db.close()

    ws_expired = client.get(
        f"/api/v1/doctors/patients/{patient_id}/workspace",
        headers=_auth_header(doc["access_token"]),
    )
    assert ws_expired.status_code == 403

    # Single-use QR consent token
    qr_res = client.post(
        "/api/v1/consent/qr",
        headers=_auth_header(patient["access_token"]),
        json={"allowed_categories": ["all"], "duration_minutes": 15},
    )
    assert qr_res.status_code == 200
    qr_token = qr_res.json()["qr_token"]

    claim1 = client.post(
        "/api/v1/consent/qr/claim",
        headers=_auth_header(doc["access_token"]),
        json={"qr_token": qr_token},
    )
    assert claim1.status_code == 200

    # Second claim of single-use QR must fail
    claim2 = client.post(
        "/api/v1/consent/qr/claim",
        headers=_auth_header(doc["access_token"]),
        json={"qr_token": qr_token},
    )
    assert claim2.status_code == 403


def test_clinical_safety_engine_and_medication_history(client: TestClient):
    p = _register_patient(client, "clinical_pat@example.com", "Clinical Patient")
    headers = _auth_header(p["access_token"])

    # Add Penicillin allergy
    a_res = client.post(
        "/api/v1/allergies",
        headers=headers,
        json={"allergen": "Penicillin", "reaction": "Hives", "severity": "severe"},
    )
    assert a_res.status_code == 201

    # Check Amoxicillin against Penicillin allergy (explicit MVP cross-reactivity rule)
    chk = client.post(
        "/api/v1/clinical/check-allergy",
        headers=headers,
        json={"proposed_medicine": "Amoxicillin 500 mg"},
    )
    assert chk.status_code == 200
    assert chk.json()["has_alerts"] is True

    # Add CBC investigation today -> repeated CBC check should warn
    inv = client.post(
        "/api/v1/investigations",
        headers=headers,
        json={"test_name": "CBC", "ordered_date": date.today().isoformat(), "status": "completed"},
    )
    assert inv.status_code == 201

    inv_chk = client.post(
        "/api/v1/clinical/check-investigation",
        headers=headers,
        json={"test_name": "Complete Blood Count", "lookback_days": 30},
    )
    assert inv_chk.status_code == 200
    assert inv_chk.json()["has_warnings"] is True
    assert inv_chk.json()["is_hard_block"] is False

    # Add medicine, then discontinue it -> verify prior history is preserved in MedicationEvent
    med = client.post(
        "/api/v1/medicines",
        headers=headers,
        json={"name": "Azithromycin", "dosage": "500 mg"},
    )
    med_id = med.json()["id"]

    upd = client.patch(
        f"/api/v1/medicines/{med_id}/status",
        headers=headers,
        json={"status": "stopped_by_patient", "reason": "Stomach upset", "side_effects": "Nausea"},
    )
    assert upd.status_code == 200

    meds_list = client.get("/api/v1/patients/me/medicines", headers=headers).json()
    target = next(m for m in meds_list if m["id"] == med_id)
    assert target["status"] == "stopped_by_patient"
    assert len(target["events"]) == 2  # prescribed + stopped_by_patient preserved


def test_document_and_audio_pipelines_require_confirmation(client: TestClient):
    p = _register_patient(client, "inputs_pat@example.com", "Inputs Patient")
    headers = _auth_header(p["access_token"])

    # Invalid file extension rejected
    bad_up = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
        data={"document_type": "prescription"},
    )
    assert bad_up.status_code == 400

    # Valid PNG upload -> extract -> stays ai_extracted_pending until confirmed
    up = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("rx.png", b"\x89PNG\r\n\x1a\nfakeimg", "image/png")},
        data={"document_type": "prescription"},
    )
    assert up.status_code == 201
    doc_id = up.json()["id"]

    ext = client.post(
        f"/api/v1/documents/{doc_id}/extract",
        headers=headers,
        json={"hint_text": "Hospital: NRS Medical College\nDr. Roy\nTab Metformin 500 mg"},
    )
    assert ext.status_code == 200
    assert ext.json()["verification_status"] == "ai_extracted_pending"

    # Confirm document
    conf = client.post(
        f"/api/v1/documents/{doc_id}/confirm",
        headers=headers,
        json={
            "hospital_name": "NRS Medical College",
            "visit_date": date.today().isoformat(),
            "doctor_name": "Dr. Roy",
            "reason_for_visit": "Prescription upload",
            "medicines": [{"name": "Metformin", "dosage": "500 mg"}],
        },
    )
    assert conf.status_code == 200
    assert conf.json()["status"] == "confirmed"

    # Audio pipeline with Bengali transcript
    aud_up = client.post(
        "/api/v1/audio/upload",
        headers=headers,
        files={"file": ("note.webm", b"WEBM_AUDIO_BYTES", "audio/webm")},
        data={"language": "bn", "duration_seconds": "6.5"},
    )
    assert aud_up.status_code == 201
    aud_id = aud_up.json()["id"]

    tr = client.post(
        "/api/v1/audio/transcribe",
        headers=headers,
        json={
            "audio_record_id": aud_id,
            "language": "bn",
            "provided_transcript": "গত সপ্তাহে হাসপাতালে গিয়েছিলাম। ডাক্তার আমাকে নতুন ওষুধ দিয়েছেন। আগের ওষুধটি বন্ধ করতে বলেছেন।",
        },
    )
    assert tr.status_code == 200
    assert len(tr.json()["extracted_json"]["medicine_changes"]) == 1

    aud_conf = client.post(
        "/api/v1/audio/confirm",
        headers=headers,
        json={
            "audio_record_id": aud_id,
            "edited_transcript": "গত সপ্তাহে হাসপাতালে গিয়েছিলাম।",
            "hospital_name": "Baruipur Hospital",
            "visit_date": date.today().isoformat(),
            "medicines": [{"name": "Montelukast", "dosage": "10 mg"}],
        },
    )
    assert aud_conf.status_code == 200
    assert aud_conf.json()["status"] == "confirmed"


def test_e2e_hospital_a_to_hospital_b_save_return_retrieve_continue_and_forget_me(client: TestClient):
    """End-to-end synthetic workflow: Hospital A -> Session end -> Hospital B -> Briefing -> Continue -> Forget Me."""
    # 1. Patient registers & adds initial text record
    pat = _register_patient(client, "e2e_ramesh@example.com", "Ramesh Synthetic E2E")
    pat_id = pat["user"]["patient_profile"]["id"]
    pat_code = pat["user"]["patient_profile"]["medledger_patient_code"]
    pat_hdr = _auth_header(pat["access_token"])

    # 2. Hospital A doctor (seeded Dr. Sen) requests consent, patient approves, records visit + allergy + CBC
    doc_a = _login(client, "dr.sen@medledger.demo", "DoctorDemo#2026")
    req_a = client.post(
        "/api/v1/consent/request",
        headers=_auth_header(doc_a["access_token"]),
        json={"patient_id": pat_id, "reason_for_access": "High fever at Baruipur"},
    )
    client.post(
        "/api/v1/consent/approve",
        headers=pat_hdr,
        json={"request_id": req_a.json()["id"]},
    )

    visit_a = client.post(
        "/api/v1/visits",
        headers=_auth_header(doc_a["access_token"]),
        json={
            "patient_id": pat_id,
            "hospital_name": "Baruipur Sub-Divisional Hospital",
            "visit_date": (date.today() - timedelta(days=5)).isoformat(),
            "reason_for_visit": "Persistent fever",
            "diagnosis": "Suspected LRTI",
            "allergies": [{"allergen": "Penicillin", "reaction": "Rash", "severity": "severe"}],
            "medicines": [{"name": "Azithromycin", "dosage": "500 mg", "status": "active"}],
            "investigations": [{"test_name": "CBC", "ordered_date": (date.today() - timedelta(days=4)).isoformat()}],
        },
    )
    assert visit_a.status_code == 201

    # 3. Session ends -> Hospital B doctor (Dr. Chatterjee) logs in fresh, searches patient, gets consent
    doc_b = _login(client, "dr.chatterjee@medledger.demo", "DoctorDemo#2026")
    search = client.get(
        f"/api/v1/doctors/patients/search?q={pat_code}",
        headers=_auth_header(doc_b["access_token"]),
    )
    assert search.status_code == 200
    assert any(p["patient_id"] == pat_id for p in search.json())

    req_b = client.post(
        "/api/v1/consent/request",
        headers=_auth_header(doc_b["access_token"]),
        json={"patient_id": pat_id, "reason_for_access": "Tertiary referral for recurring fever"},
    )
    client.post(
        "/api/v1/consent/approve",
        headers=pat_hdr,
        json={"request_id": req_b.json()["id"]},
    )

    # 4. Hospital B doctor generates Medical Briefing (RETRIEVE)
    brief = client.post(
        "/api/v1/briefing",
        headers=_auth_header(doc_b["access_token"]),
        json={"patient_id": pat_id, "reason_for_consultation": "Patient presents with recurring fever"},
    )
    assert brief.status_code == 200
    b_data = brief.json()
    assert b_data["critical_allergies"][0]["allergen"] == "Penicillin"
    assert b_data["recent_investigations"][0]["test_name"] == "CBC"
    assert b_data["memory_retrieval"]["mode"] == "mock"  # Honest mock label without key
    assert "en" in b_data["bilingual_briefing"] and "bn" in b_data["bilingual_briefing"]

    # 5. Hospital B doctor records new consultation (CONTINUE)
    visit_b = client.post(
        "/api/v1/visits",
        headers=_auth_header(doc_b["access_token"]),
        json={
            "patient_id": pat_id,
            "hospital_name": "SSKM Tertiary Referral Hospital",
            "visit_date": date.today().isoformat(),
            "reason_for_visit": "Recurring fever specialist review",
            "diagnosis": "Viral syndrome with resolving bronchitis",
        },
    )
    assert visit_b.status_code == 201

    # 6. Patient returns -> sees updated journey + Memory Centre recall + correction workflow
    timeline = client.get("/api/v1/patients/me/timeline", headers=pat_hdr).json()
    hospitals = {e.get("hospital_name") for e in timeline["events"]}
    assert "Baruipur Sub-Divisional Hospital" in hospitals
    assert "SSKM Tertiary Referral Hospital" in hospitals

    recall = client.post("/api/v1/memory/recall", headers=pat_hdr, json={"query": "Penicillin"}).json()
    assert len(recall["provenance_records"]) >= 1
    rec_id = recall["provenance_records"][0]["id"]

    corr = client.post(
        "/api/v1/memory/correct",
        headers=pat_hdr,
        json={
            "original_record_id": rec_id,
            "corrected_text": "Penicillin allergy confirmed as severe urticarial reaction in 2021.",
            "correction_reason": "Clarified year of reaction",
        },
    )
    assert corr.status_code == 200

    # 7. Access history logged
    access_hist = client.get("/api/v1/patients/me/access-history", headers=pat_hdr).json()
    assert any(a["actor_role"] == "doctor" and a["consent_status"] == "granted" for a in access_hist)

    # 8. Forget Me deletes memory space, revokes consents, and deactivates account
    forget = client.request(
        "DELETE",
        "/api/v1/memory/forget",
        headers=pat_hdr,
        json={"confirmation_phrase": "FORGET MY MEDICAL MEMORY"},
    )
    assert forget.status_code == 200
    assert forget.json()["deleted"] is True

    # Doctor B can no longer access workspace after Forget Me
    ws_after_forget = client.get(
        f"/api/v1/doctors/patients/{pat_id}/workspace",
        headers=_auth_header(doc_b["access_token"]),
    )
    assert ws_after_forget.status_code in (403, 404)
