# MedLedger

**One Patient. One Medical Memory. Every Hospital.**  
**Your Medical History. Wherever Your Care Takes You.**

MedLedger is a full-stack, patient-centric digital medical memory and continuity of care platform. It gives every patient one persistent, patient-controlled medical memory across hospitals, powered by PostgreSQL structured records and **Geniffy Path 1 (Per-End-User Memory Spaces)**.

> **Clinical & Safety Disclaimer:** MedLedger is a continuity-of-care and medical memory layer, not a replacement for doctors, hospitals, electronic health records, or clinical decision-making. It does not claim clinical validation or regulatory certification without independent review. AI-extracted items always require human confirmation before entering verified history.

---

## Problem Statement

- Medical records are fragmented across district clinics and tertiary referral hospitals.
- Patients carry fragile paper prescriptions and laboratory reports.
- Critical allergies, discontinued medicines, and treatment outcomes are easily missed during short consultations.
- Investigations are unnecessarily repeated when prior results are inaccessible.
- Language barriers make medical documentation difficult for patients.

## Solution & Four Core Differentiators

1. **Medical Journey Intelligence:** Chronological timeline across hospitals, doctors, diagnoses, prescriptions, investigations, outcomes, and follow-ups with filters and an optional Medical Memory Graph.
2. **Treatment Response Memory:** Tracks prescribed date, dosage, status (`active`, `discontinued_by_doctor`, `stopped_by_patient`, `patient_reported`, `unknown`), side effects, and patient/doctor feedback without overwriting prior `MedicationEvent` history.
3. **Conflict and Uncertainty Detector:** Deterministic safety checks (`backend/app/services/clinical_engine.py`) flag exact and explicitly configured MVP allergy cross-reactivity matches, dosage discrepancies, missing treatment outcomes, unverified items, and recent duplicate investigations within a configurable lookback window.
4. **Care Continuity Tracker:** Tracks pending investigations, follow-up appointments, unconfirmed documents, and surfaces the next important action on the patient dashboard.

---

## Multimodal Input & Bilingual Support

- **Text Entry:** Structured consultation forms plus natural-language text parsing (`POST /api/v1/records/parse-text`) that proposes fields marked `ai_extracted_pending` for review before saving.
- **Photo & PDF Upload:** Upload JPG, JPEG, PNG, or PDF prescriptions/reports with preview, classification, OCR/optional Gemini extraction, and mandatory confirmation (`POST /api/v1/documents/{id}/confirm`).
- **Audio & Voice Recording:** Browser microphone recording (Start, Pause, Resume, Stop, Playback) and audio upload (`.webm`, `.wav`, `.mp3`, `.m4a`, `.ogg`) with Bengali (`bn`) and English (`en`) transcription review and confirmation (`POST /api/v1/audio/confirm`).
- **Bilingual UI (English & বাংলা):** Full `i18next` translation across landing, dashboards, forms, medical briefing, consent screens, Emergency Health Passport, and settings, rendered with **Inter** and **Noto Sans Bengali**. Medicine names, dosages, units, and clinical measurements are preserved untouched.

---

## User Roles

1. **Patient:** Owns medical history, adds text/photo/audio records, approves/rejects/revokes doctor consent, generates single-use QR consent tokens, manages Emergency Health Passport, inspects Access History, corrects memories, and executes **Forget Me**.
2. **Doctor:** Registers with hospital, speciality, and medical registration number. Requires Admin verification before searching patients or requesting consent. Generates `<30s Medical Briefing` (requiring reason for consultation), runs allergy/investigation safety checks, and saves new consultations to PostgreSQL + Geniffy.
3. **Admin:** Verifies doctors, inspects platform audit/access logs (without unrestricted access to clinical records), seeds synthetic demo data, and monitors system health.

---

## Architecture & Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, React Router, TanStack Query, i18next, qrcode.react
- **Backend:** Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.x, Alembic, PyJWT, bcrypt, pypdf, `geniffy==0.8.0`, optional `google-genai`
- **Database:** PostgreSQL (with RLS policy migration for Supabase/Postgres) + SQLite fallback for local development and offline tests
- **Memory Infrastructure:** Geniffy Path 1 (`user_{patient_uuid}`) in `backend/app/services/memory.py`

See detailed docs:
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/DATABASE.md](docs/DATABASE.md)
- [docs/GENIFFY.md](docs/GENIFFY.md)
- [docs/API.md](docs/API.md)
- [docs/SECURITY.md](docs/SECURITY.md)

---

## Project Structure

```text
medledger/
├── backend/
│   ├── alembic/
│   ├── app/
│   │   ├── api/routes/
│   │   ├── core/
│   │   ├── dependencies/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   │   ├── memory.py
│   │   │   ├── clinical_engine.py
│   │   │   ├── briefing.py
│   │   │   ├── consent.py
│   │   │   ├── document_processor.py
│   │   │   ├── audio_processor.py
│   │   │   ├── audit.py
│   │   │   └── seed.py
│   │   └── main.py
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── contexts/
│   │   ├── locales/
│   │   ├── pages/
│   │   ├── services/
│   │   └── test/
│   ├── package.json
│   └── .env.example
├── docs/
├── docker-compose.yml
└── .env.example
```

---

## Installation & Running Locally

### 1. Environment Variables
Copy `.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`.
- Leave `GENIFFY_API_KEY` blank to run in **explicitly labelled Development Mock Mode**, or set a real key from `https://geniffy.com/app/keys` for live Geniffy Path 1.
- Leave `GEMINI_API_KEY` blank to use heuristic/manual OCR & browser/manual transcription fallbacks, or set it to enable Gemini Vision & Audio processing.
- Leave `DATABASE_URL` pointing to PostgreSQL (e.g. Supabase or `docker compose up db`) or omit it for automatic local SQLite development (`backend/medledger_dev.db`).

### 2. One-Command Startup (Recommended)
From the project root:
```bash
npm install
npm run dev
```
This runs Alembic migrations, starts the FastAPI backend on port `8000` (`--host 0.0.0.0`), starts the React/Vite frontend on port `5173` (`--host 0.0.0.0`), and prints the combined URLs (including LAN Wi-Fi access). Press `Ctrl+C` to stop both cleanly.

### 3. Manual Setup (If Needed)
Backend:
```bash
cd backend
uv venv --python 3.12 .venv
uv pip install --python .venv/Scripts/python.exe -r requirements.txt
.venv/Scripts/alembic.exe upgrade head
.venv/Scripts/uvicorn.exe app.main:app --reload --port 8000
```

Frontend:
```bash
cd frontend
npm install
npm run dev
```

---

## Synthetic Demo Accounts (West Bengal Continuity Scenario)

Automatically seeded on backend startup (fictional synthetic identities only):
- **Synthetic Patient:** `ramesh.patient@medledger.demo` / `PatientDemo#2026` (Patient ID `ML-WB-2026-0101`, Baruipur, Penicillin allergy, Azithromycin discontinued, recent CBC)
- **Doctor A (Hospital A — Baruipur):** `dr.sen@medledger.demo` / `DoctorDemo#2026` (Verified)
- **Doctor B (Hospital B — SSKM Referral Demo):** `dr.chatterjee@medledger.demo` / `DoctorDemo#2026` (Verified)
- **Pending Doctor (for Admin verification demo):** `dr.pending@medledger.demo` / `DoctorDemo#2026`
- **Admin:** `admin@medledger.demo` / `MedLedgerAdmin#2026`

Demonstrating **SAVE → RETURN → RETRIEVE → CONTINUE**:
1. Sign in as Patient or Doctor A -> view/add Hospital A records.
2. Sign out, sign in as Doctor B (`dr.chatterjee@medledger.demo`), search `ML-WB-2026-0101`, and request consent.
3. Approve consent as Patient (or use single-use QR consent).
4. Doctor B enters reason `"Patient presents with recurring fever"`, generates the `<30s Medical Briefing`, reviews Penicillin allergy & recent CBC warning, and saves a new consultation.
5. Patient sees the updated timeline across both hospitals and Memory Centre updates.

---

## Running Tests

### Backend Unit & End-to-End Tests
```bash
cd backend
.venv/Scripts/pytest.exe -v tests/test_medledger.py
```

### Live Geniffy Path 1 Integration Test (requires `GENIFFY_API_KEY`)
```bash
cd backend
$env:GENIFFY_API_KEY="gnf_live_..."
.venv/Scripts/pytest.exe -v tests/test_geniffy_live.py
```

### Frontend Build & Tests
```bash
cd frontend
npm run build
npm test
```

---

## Deployment

- **Frontend:** Deploy `frontend/` to Vercel (`VITE_API_BASE_URL` pointing to your backend `/api/v1` URL).
- **Backend:** Deploy `backend/` to Render (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`) with `DATABASE_URL` (Supabase PostgreSQL), `GENIFFY_API_KEY`, `JWT_SECRET`, and `FRONTEND_URL`.
- **Docker Compose:** `docker compose up --build` runs PostgreSQL 16 + FastAPI backend + Nginx frontend.

---

## Known Limitations

- Without `GENIFFY_API_KEY`, persistent memory runs in clearly labelled mock mode using PostgreSQL `memory_records`.
- Without `GEMINI_API_KEY`, image OCR and server-side audio transcription fall back to PDF text extraction / regex parsing / browser Web Speech API + manual review.
- Clinical Safety Engine uses deterministic MVP rules and explicitly configured cross-reactivity pairs; it is not a comprehensive drug interaction database.
- Supabase Auth & Supabase Storage credentials are configured via env vars; local JWT + local private file storage run out of the box when Supabase credentials are unset.
