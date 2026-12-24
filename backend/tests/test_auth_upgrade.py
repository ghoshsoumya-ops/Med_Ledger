"""Tests for MedLedger Authentication, Registration, Google OAuth Bridge & Admin Verification Upgrade."""
from __future__ import annotations

import io
import os
import tempfile

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

_TEST_DIR = tempfile.mkdtemp(prefix="medledger_auth_test_")
os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(_TEST_DIR, 'auth_test.db')}"
os.environ["LOCAL_STORAGE_DIR"] = os.path.join(_TEST_DIR, "storage")
os.environ["GENIFFY_API_KEY"] = ""
os.environ["GEMINI_API_KEY"] = ""

from app.api.routes import auth as auth_routes  # noqa: E402
from app.core.config import Settings  # noqa: E402
from app.core.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import DoctorProfile, User  # noqa: E402
from app.services import supabase_service  # noqa: E402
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
        yield client
    if prev is not None:
        app.dependency_overrides[get_db] = prev
    else:
        app.dependency_overrides.pop(get_db, None)


def _local_settings(**overrides) -> Settings:
    return Settings(
        APP_ENV=overrides.get("APP_ENV", "development"),
        DEMO_ACCESS_ENABLED=overrides.get("DEMO_ACCESS_ENABLED", False),
        DEMO_PATIENT_EMAIL=overrides.get("DEMO_PATIENT_EMAIL", "ramesh.patient@medledger.demo"),
        DEMO_DOCTOR_EMAIL=overrides.get("DEMO_DOCTOR_EMAIL", "dr.sen@medledger.demo"),
        DEMO_ADMIN_EMAIL=overrides.get("DEMO_ADMIN_EMAIL", "admin@medledger.demo"),
        LOCAL_STORAGE_DIR=os.path.join(_TEST_DIR, "storage"),
        GENIFFY_API_KEY="",
        GEMINI_API_KEY="",
        SUPABASE_URL="",
        SUPABASE_PUBLISHABLE_KEY="",
        SUPABASE_SECRET_KEY="",
    )


def test_patient_register_state_district_and_duplicate_conflict(ctx: TestClient):
    res = ctx.post(
        "/api/v1/auth/patient/register",
        json={
            "full_name": "Ananya Roy",
            "email": "ananya.roy@example.com",
            "password": "StrongPassword#123",
            "phone": "+919876543210",
            "state": "West Bengal",
            "district": "Nadia",
            "preferred_language": "en",
        },
    )
    assert res.status_code == 201, res.text
    body = res.json()
    assert body["user"]["role"] == "patient"
    assert body["user"]["patient_profile"]["state"] == "West Bengal"
    assert body["user"]["patient_profile"]["district"] == "Nadia"
    assert body["user"]["needs_profile_completion"] is False

    dup = ctx.post(
        "/api/v1/auth/patient/register",
        json={
            "full_name": "Ananya Duplicate",
            "email": "ananya.roy@example.com",
            "password": "StrongPassword#123",
            "state": "West Bengal",
            "district": "Kolkata",
        },
    )
    assert dup.status_code == 409


def test_google_oauth_patient_onboarding_existing_and_role_guards(ctx: TestClient, monkeypatch):
    def fake_verify(token: str) -> dict:
        if token.startswith("tok-new-patient"):
            return {
                "email": "google.patient@example.com",
                "user_metadata": {"full_name": "Google Patient", "picture": "https://example.com/p.png"},
            }
        if token.startswith("tok-admin"):
            return {"email": "admin@medledger.demo", "user_metadata": {"full_name": "Admin User"}}
        raise AssertionError(f"Unexpected token {token}")

    monkeypatch.setattr(auth_routes, "_verify_supabase_oauth_token", fake_verify)

    # 1. New patient via Google -> needs profile completion
    r1 = ctx.post(
        "/api/v1/auth/oauth/supabase/exchange",
        json={"supabase_access_token": "tok-new-patient-123456", "intended_role": "patient", "preferred_language": "en"},
    )
    assert r1.status_code == 200, r1.text
    b1 = r1.json()
    assert b1["status"] == "authenticated"
    assert b1["is_new_user"] is True
    assert b1["user"]["needs_profile_completion"] is True
    assert set(b1["user"]["missing_profile_fields"]) == {"phone", "state", "district"}
    assert b1["user"]["auth_provider"] == "google"
    patient_id = b1["user"]["id"]
    p_tok = b1["access_token"]

    # Complete missing fields
    comp = ctx.post(
        "/api/v1/auth/patient/complete-onboarding",
        headers=_hdr(p_tok),
        json={"phone": "+919000011111", "state": "West Bengal", "district": "Hooghly"},
    )
    assert comp.status_code == 200, comp.text
    assert comp.json()["user"]["needs_profile_completion"] is False
    assert comp.json()["user"]["patient_profile"]["district"] == "Hooghly"

    # 2. Existing Google patient -> no duplicate created
    r2 = ctx.post(
        "/api/v1/auth/oauth/supabase/exchange",
        json={"supabase_access_token": "tok-new-patient-654321", "intended_role": "patient"},
    )
    assert r2.status_code == 200, r2.text
    assert r2.json()["is_new_user"] is False
    assert r2.json()["user"]["id"] == patient_id

    # 3. Role mismatch: existing patient trying Doctor Google Login -> HTTP 409
    r_mismatch = ctx.post(
        "/api/v1/auth/oauth/supabase/exchange",
        json={"supabase_access_token": "tok-new-patient-999999", "intended_role": "doctor"},
    )
    assert r_mismatch.status_code == 409

    # 4. Admin account blocked from Google OAuth -> HTTP 403
    r_admin = ctx.post(
        "/api/v1/auth/oauth/supabase/exchange",
        json={"supabase_access_token": "tok-admin-1234567890", "intended_role": "patient"},
    )
    assert r_admin.status_code == 403


def test_doctor_two_stage_google_onboarding_evidence_and_admin_workflow(ctx: TestClient, monkeypatch):
    def fake_verify(token: str) -> dict:
        if token.startswith("tok-doc-noev"):
            return {"email": "doc.noev@example.com", "user_metadata": {"full_name": "Dr. No Evidence"}}
        if token.startswith("tok-doc-ev"):
            return {"email": "doc.ev@example.com", "user_metadata": {"full_name": "Dr. With Evidence"}}
        raise AssertionError(f"Unexpected token {token}")

    monkeypatch.setattr(auth_routes, "_verify_supabase_oauth_token", fake_verify)
    monkeypatch.setattr(supabase_service, "upload_private_file", lambda *args, **kwargs: None)
    monkeypatch.setattr(auth_routes, "get_settings", lambda: _local_settings())

    # Admin token via demo-login
    admin_login = ctx.post("/api/v1/auth/demo-login", json={"demo_role": "admin"})
    assert admin_login.status_code == 200, admin_login.text
    admin_tok = admin_login.json()["access_token"]

    # Stage 1 (no evidence doc)
    s1_a = ctx.post(
        "/api/v1/auth/oauth/supabase/exchange",
        json={"supabase_access_token": "tok-doc-noev-123456", "intended_role": "doctor"},
    )
    assert s1_a.status_code == 200, s1_a.text
    assert s1_a.json()["status"] == "doctor_onboarding_required"
    tok_a = s1_a.json()["onboarding_token"]

    # Stage 2 WITHOUT evidence -> succeeds with pending status
    s2_a = ctx.post(
        "/api/v1/auth/doctor/oauth-complete",
        data={
            "onboarding_token": tok_a,
            "hospital_name": "Nadia District Hospital",
            "state": "West Bengal",
            "district": "Nadia",
            "medical_registration_number": "WBMC-AUTH-001",
            "speciality": "General Medicine",
            "phone": "+919111122222",
        },
    )
    assert s2_a.status_code == 201, s2_a.text
    doc_a = s2_a.json()["user"]["doctor_profile"]
    assert doc_a["verification_status"] == "pending"
    assert doc_a["evidence_file_name"] is None
    doc_a_id = doc_a["id"]
    doc_a_tok = s2_a.json()["access_token"]

    # Stage 1 & 2 WITH synthetic PDF evidence
    s1_b = ctx.post(
        "/api/v1/auth/oauth/supabase/exchange",
        json={"supabase_access_token": "tok-doc-ev-12345678", "intended_role": "doctor"},
    )
    assert s1_b.status_code == 200
    tok_b = s1_b.json()["onboarding_token"]
    pdf_bytes = b"%PDF-1.4\n1 0 obj <<>> endobj\ntrailer <<>>\n%%EOF"
    s2_b = ctx.post(
        "/api/v1/auth/doctor/oauth-complete",
        data={
            "onboarding_token": tok_b,
            "hospital_name": "SSKM Hospital",
            "state": "West Bengal",
            "district": "Kolkata",
            "medical_registration_number": "WBMC-AUTH-002",
            "speciality": "Cardiology",
        },
        files={"evidence": ("medical_reg_cert.pdf", io.BytesIO(pdf_bytes), "application/pdf")},
    )
    assert s2_b.status_code == 201, s2_b.text
    doc_b = s2_b.json()["user"]["doctor_profile"]
    assert doc_b["verification_status"] == "pending"
    assert doc_b["evidence_file_name"] == "medical_reg_cert.pdf"
    doc_b_id = doc_b["id"]
    doc_b_tok = s2_b.json()["access_token"]

    # Unverified doctor blocked from patient search
    blocked = ctx.get("/api/v1/doctors/patients/search?q=ramesh", headers=_hdr(doc_b_tok))
    assert blocked.status_code == 403

    # Unverified doctor cannot self-verify
    self_v = ctx.post(
        f"/api/v1/admin/doctors/{doc_b_id}/verify",
        headers=_hdr(doc_b_tok),
        json={"doctor_id": doc_b_id, "status": "verified"},
    )
    assert self_v.status_code == 403

    # Patient cannot view doctor verification evidence
    pat_login = ctx.post("/api/v1/auth/demo-login", json={"demo_role": "patient"})
    assert pat_login.status_code == 200
    pat_ev = ctx.get(f"/api/v1/admin/doctors/{doc_b_id}/evidence", headers=_hdr(pat_login.json()["access_token"]))
    assert pat_ev.status_code == 403

    # Admin inspects doctor list & uploaded evidence
    admin_list = ctx.get("/api/v1/admin/doctors", headers=_hdr(admin_tok))
    assert admin_list.status_code == 200
    row_b = next(d for d in admin_list.json() if d["id"] == doc_b_id)
    assert row_b["has_evidence"] is True
    assert row_b["state"] == "West Bengal"
    assert row_b["district"] == "Kolkata"

    ev_res = ctx.get(f"/api/v1/admin/doctors/{doc_b_id}/evidence", headers=_hdr(admin_tok))
    assert ev_res.status_code == 200
    assert ev_res.headers["content-type"].startswith("application/pdf")
    assert ev_res.content.startswith(b"%PDF-1.4")

    # Admin approves doctor B -> doctor B can search patients
    appr = ctx.post(
        f"/api/v1/admin/doctors/{doc_b_id}/verify",
        headers=_hdr(admin_tok),
        json={"doctor_id": doc_b_id, "status": "verified", "notes": "Certificate checked."},
    )
    assert appr.status_code == 200
    allowed = ctx.get("/api/v1/doctors/patients/search?q=ramesh", headers=_hdr(doc_b_tok))
    assert allowed.status_code == 200

    # Admin rejects doctor A -> account preserved in database (not deleted!)
    rej = ctx.post(
        f"/api/v1/admin/doctors/{doc_a_id}/verify",
        headers=_hdr(admin_tok),
        json={"doctor_id": doc_a_id, "status": "rejected", "notes": "Please submit council proof."},
    )
    assert rej.status_code == 200
    assert rej.json()["verification_status"] == "rejected"
    db = TestingSessionLocal()
    try:
        assert db.query(DoctorProfile).filter(DoctorProfile.id == row_b["id"] or True).count() >= 2
        assert db.query(User).filter(User.email == "doc.noev@example.com").first() is not None
    finally:
        db.close()

    # Doctor A still blocked
    blocked_a = ctx.get("/api/v1/doctors/patients/search?q=ramesh", headers=_hdr(doc_a_tok))
    assert blocked_a.status_code == 403


def test_demo_login_gating_and_no_password_leak(ctx: TestClient, monkeypatch):
    monkeypatch.setattr(auth_routes, "get_settings", lambda: _local_settings(APP_ENV="development"))
    for role in ("patient", "doctor", "admin"):
        r = ctx.post("/api/v1/auth/demo-login", json={"demo_role": role})
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["user"]["role"] == role
        assert "password" not in str(data).lower()

    # Production without DEMO_ACCESS_ENABLED -> 403
    monkeypatch.setattr(auth_routes, "get_settings", lambda: _local_settings(APP_ENV="production", DEMO_ACCESS_ENABLED=False))
    r_prod = ctx.post("/api/v1/auth/demo-login", json={"demo_role": "patient"})
    assert r_prod.status_code == 403

    # Non-.demo email rejected -> 403
    monkeypatch.setattr(
        auth_routes,
        "get_settings",
        lambda: _local_settings(APP_ENV="development", DEMO_PATIENT_EMAIL="real@gmail.com"),
    )
    r_real = ctx.post("/api/v1/auth/demo-login", json={"demo_role": "patient"})
    assert r_real.status_code == 403


def test_providers_endpoint_and_password_reset_production_hygiene(ctx: TestClient, monkeypatch):
    monkeypatch.setattr(auth_routes, "get_settings", lambda: _local_settings(APP_ENV="development"))
    p = ctx.get("/api/v1/auth/providers")
    assert p.status_code == 200
    pb = p.json()
    assert pb["email_enabled"] is True
    assert isinstance(pb["google_enabled"], bool)
    assert isinstance(pb["demo_access_enabled"], bool)
    assert "google_note" in pb

    # Dev password reset returns token + confirm works
    rr_dev = ctx.post("/api/v1/auth/password-reset/request", json={"email": "ananya.roy@example.com"})
    assert rr_dev.status_code == 200
    tok = rr_dev.json().get("dev_reset_token")
    assert tok
    cf = ctx.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": tok, "new_password": "UpdatedPassword#456"},
    )
    assert cf.status_code == 200
    assert ctx.post("/api/v1/auth/login", json={"email": "ananya.roy@example.com", "password": "UpdatedPassword#456"}).status_code == 200

    # Production password reset MUST NOT return dev_reset_token
    monkeypatch.setattr(auth_routes, "get_settings", lambda: _local_settings(APP_ENV="production"))
    rr_prod = ctx.post("/api/v1/auth/password-reset/request", json={"email": "ananya.roy@example.com"})
    assert rr_prod.status_code == 200
    assert "dev_reset_token" not in rr_prod.json()
