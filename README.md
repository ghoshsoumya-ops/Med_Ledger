# MedLedger

**One Patient. One Medical Memory. Every Hospital.**  
*Your Medical History. Wherever Your Care Takes You.*

![React](https://img.shields.io/badge/React-18.3-2F4A3A?style=flat-square&logo=react&logoColor=F5EFE4)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-2F4A3A?style=flat-square&logo=typescript&logoColor=F5EFE4)
![Vite](https://img.shields.io/badge/Vite-5.4-566A42?style=flat-square&logo=vite&logoColor=F5EFE4)
![Python](https://img.shields.io/badge/Python-3.12-2F4A3A?style=flat-square&logo=python&logoColor=F5EFE4)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-566A42?style=flat-square&logo=fastapi&logoColor=F5EFE4)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_%7C_Auth_%7C_Storage-2F4A3A?style=flat-square&logo=supabase&logoColor=F5EFE4)
![Geniffy](https://img.shields.io/badge/Geniffy-Path_1_Memory-8F7045?style=flat-square)
![Gemini](https://img.shields.io/badge/Google_Gemini-3.5_Flash-8F7045?style=flat-square&logo=googlegemini&logoColor=F5EFE4)
![Vercel](https://img.shields.io/badge/Frontend-Vercel-2F4A3A?style=flat-square&logo=vercel&logoColor=F5EFE4)
![Render](https://img.shields.io/badge/Backend-Render-566A42?style=flat-square&logo=render&logoColor=F5EFE4)

**Studio1 Buildathon 2026 — Round 2 Submission**  
**Problem Statement:** PS-01 — Continuity of Care Across Hospitals  
**Team:** No Comments — Soumya Ghosh, Priyakshi Dutta

---

MedLedger is a full-stack, patient-controlled medical memory and continuity-of-care platform. It helps patients organise, retrieve, understand, and selectively share their medical history across clinics, diagnostic laboratories, and referral hospitals — backed by structured PostgreSQL records, **Geniffy Path 1** per-patient isolated memory spaces, **Google Gemini** AI processing, **Nexa** (bilingual EN/BN assistant), and **Smart Share** in-memory PDF exports.

Unlike traditional fragmented record-keeping — where paper prescriptions, lab reports, allergies, and prior medication changes stay trapped at whichever clinic produced them — MedLedger gives each patient a single, portable record timeline they explicitly own and share under time-bound consent or selective PDF export.

> **Clinical & Safety Disclaimer:** MedLedger is a continuity-of-care prototype and medical memory layer, not an electronic health record (EHR) replacement, diagnostic tool, or prescribing system. All AI-extracted fields require human review before entering verified history. MedLedger does not claim clinical validation, hospital-wide integration, or regulatory certification (such as HIPAA or GDPR) without independent verification.

---

## Table of Contents

- [Live Demo](#live-demo)
- [Judge Quick-Start — Five Minutes](#judge-quick-start--five-minutes)
- [The Problem — PS-01: Continuity of Care Across Hospitals](#the-problem--ps-01-continuity-of-care-across-hospitals)
- [What We Built](#what-we-built)
- [How Geniffy Powers MedLedger](#how-geniffy-powers-medledger)
- [Core Continuity Flow: SAVE → RETURN → RETRIEVE → CONTINUE](#core-continuity-flow-save--return--retrieve--continue)
- [System Architecture](#system-architecture)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Run Locally](#run-locally)
- [Environment Variables](#environment-variables)
- [Security, Privacy and Patient-Controlled Sharing](#security-privacy-and-patient-controlled-sharing)
- [Demonstration Workflow (Synthetic Data)](#demonstration-workflow-synthetic-data)
- [Testing and Quality Assurance](#testing-and-quality-assurance)
- [Deployment](#deployment)
- [Round 2 Improvements — Evolution of MedLedger](#round-2-improvements--evolution-of-medledger)
- [Roadmap and Future Scope](#roadmap-and-future-scope)
- [Team](#team)
- [Buildathon Submission and Honest Status](#buildathon-submission-and-honest-status)

---

## Live Demo

Configured deployment targets in the repository (`render.yaml` and Vercel configuration):

| Layer | Hosting | URL | Notes |
|---|---|---|---|
| **Frontend** | Vercel (`frontend/`, SPA rewrites in `frontend/vercel.json`) | https://med-ledger-app.vercel.app | Listed in `render.yaml` `FRONTEND_URL` — confirm live accessibility before judging |
| **Backend API** | Render (`backend/`, Blueprint in `render.yaml`, free tier) | https://medledger-api-s5r9.onrender.com | Free Render instances sleep after inactivity and may take ~30–60s to wake on the first request |
| **API Health Check** | Render | `GET /health` | Returns `status`, `geniffy_mode`, and `gemini_mode` |
| **Database, Auth & Storage** | Supabase | Managed PostgreSQL + Auth + private bucket `medledger-private-docs` | Configured server-side via environment variables |
| **Source Repository** | GitHub | https://github.com/ghoshsoumya-ops/Med_Ledger.git | Public source repo |

> **URL Verification Note:** The URLs above match `render.yaml` and repository commit `5e268bc`. Live external HTTP reachability of the Vercel and Render deployments was **not** re-probed during this documentation update.

**Sign-in & Demo Accounts:**
- Visitors may register a disposable patient or doctor account (doctors start as `pending` until verified by an admin).
- When `DEMO_ACCESS_ENABLED` is enabled (or in development mode), the **Demo Access** modal on the login screen authenticates synthetic `.demo` accounts server-side via `POST /api/v1/auth/demo-login` without embedding passwords in client bundles or this README.
- For local setups, credentials for synthetic `.demo` accounts are intentionally omitted from Git (stored privately in gitignored `docs/DEMO_CREDENTIALS.local.md` on the presenter's machine).

---

## Judge Quick-Start — Five Minutes

Use **synthetic demonstration data only** (for example, the pre-seeded synthetic patient **Ramesh Mondal**, code `ML-WB-2026-0101`).

1. **Open MedLedger:** Visit the deployed app (or `http://localhost:5173` locally). Wait a few seconds if Render is waking up.
2. **Sign In:** Click **Get Started** → **Patient Login** and either use the **Demo Access** modal (when enabled) or register a disposable patient account. *(Observe clean role tabs and isolated Patient vs Doctor vs Admin login routes.)*
3. **Open the Patient Dashboard:** Inspect KPI cards, status charts, active medicines, recorded allergies, pending follow-ups, and the **Next Important Action** prompt.
4. **Explore Medical Journey (`/patient/journey`):** View the chronological multi-hospital timeline, filters, and the Medical Memory Graph connecting visits across hospitals.
5. **Inspect Clinical Records:** Open **Consultations / History**, **Investigations**, **Medicines**, **Allergies**, and **Documents** to see provenance labels (`verified`, `patient_reported`, `ai_extracted_pending`) and medication change history.
6. **Open Nexa AI:** Click the floating **Nexa** orb at bottom-right. *(Observe bilingual EN/BN toggle, voice controls, and contextual suggestions.)*
7. **Ask Nexa for Targeted History:** Type *"Show me the patient's previous knee-related medical history."* *(Observe that Nexa filters to orthopedic/knee records such as Right Knee X-Ray rather than dumping unrelated fever/lab entries.)*
8. **Ask Nexa for a Handover Summary:** Type *"Summarise this patient's medical history for a new doctor."* *(Observe concise, source-grounded summary separating verified entries from unverified/patient-reported ones.)*
9. **Open Smart Share (`/patient/smart-share`):** Search `knee` or launch from Nexa's handoff action.
10. **Select Specific Records:** Tick only 1–2 relevant records. *(Observe unselected records are excluded from the handover.)*
11. **Preview & Generate PDF:** Confirm the selection checkbox and click **Export as PDF**. *(Observe the in-memory Unicode PDF generated via `fpdf2` + `uharfbuzz`, supporting Bengali shaping.)*
12. **Download, Print, or Share:** Download or print the PDF, or invoke the browser/OS share sheet where supported. *(The receiving doctor needs no MedLedger account to read the generated PDF.)*
13. **Explore the Doctor Side:** Sign in as a verified demo doctor, search `ML-WB-2026-0101`, verify active consent gating (Doctor A allowed; Doctor B blocked with HTTP `403` without consent), and generate a **<30s Medical Briefing**.

---

## The Problem — PS-01: Continuity of Care Across Hospitals

When a patient moves between a local clinic, diagnostic centre, and tertiary referral hospital:

- **Records are fragmented:** Each facility stores notes in its own format or paper folder with no shared continuity layer.
- **Paper prescriptions are fragile:** Physical slips, X-rays, and lab printouts get lost, damaged, or left behind during urgent visits.
- **Doctors lack immediate history:** During short consultations, clinicians cannot quickly inspect prior consultations, discontinued medicines, or why a previous drug was stopped.
- **Patients repeat their history:** Patients are forced to reconstruct complex timelines, drug names, and side effects from memory — often across language barriers.
- **Important details get overlooked:** Severe allergies, conflicting prescriptions, or recently completed investigations can be missed, risking duplicate tests or incomplete care.

**How MedLedger Addresses It:**  
MedLedger creates one patient-owned, bilingual medical memory combining: (1) structured PostgreSQL clinical records with provenance labels, (2) **Geniffy Path 1** per-patient isolated persistent memory spaces, (3) **Nexa AI** for precise retrieval and patient-facing education, (4) explicit time-bound doctor consent + QR access tokens, and (5) **Smart Share** selective PDF exports that work even when the receiving clinician does not use MedLedger.

*Note: MedLedger does not claim integration with all hospitals or external hospital EHR systems.*

---

## What We Built

### A. Unified Medical History
- Structured tracking across **Consultations**, **Diagnoses**, **Medicines** (with immutable `MedicationEvent` change history preserving active vs `discontinued_by_doctor` vs `stopped_by_patient` states), **Allergies**, **Investigations & Investigation Results** (e.g., CBC, KFT, LFT, Lipid, HbA1c, TFT, X-Ray, CT), **Treatment Outcomes**, **Follow-ups**, and **Uploaded Documents / Audio Records**.
- Multimodal intake via `/patient/add-record`: structured text + natural-language parsing (`POST /api/v1/records/parse-text`), photo/PDF upload (`POST /api/v1/documents/{id}/confirm`), and browser voice recording / audio upload in English or Bengali (`POST /api/v1/audio/confirm`).

### B. Nexa AI — Intelligent Medical Assistant
Implemented across `backend/app/services/nexa_service.py`, `backend/app/api/routes/nexa.py`, `backend/app/services/nexa_tts.py`, `backend/app/services/medical_search.py`, and `frontend/src/components/nexa/NexaWidget.tsx`:
- **Two Clearly Separated Modes:**
  1. **General Medical Education** — Powered by Google Gemini (`gemini-3.5-flash` with fallback models) and free public authoritative APIs (**MedlinePlus NIH/NLM**, **OpenFDA Drug Labeling**, and **NCBI PubMed** fallback). Patient identifiers and private records are **never** sent to external search providers.
  2. **Patient-Specific Record Retrieval** — Scoped strictly to the authenticated JWT patient (or consented doctor's target patient) using precision sub-panel filtering (so CBC, KFT, LFT, Lipid, Glucose, Knee X-Ray, and CT scans do not bleed across unrelated queries).
- **Fast vs Intelligent Routing:** Straightforward factual lookups (e.g., allergies, latest X-ray, current medicines) execute fast structured retrieval; complex multi-record comparisons and general educational queries invoke Gemini + Geniffy context.
- **Medical Safety Guardrails:** Refuses to independently diagnose, prescribe medications/dosages, or tell patients to stop prescribed medicines; flags urgent symptoms and encourages consultation with a qualified clinician.
- **Example Prompts:**
  - *"Show me my previous knee-related medical history."*
  - *"What investigations were previously performed?"*
  - *"Summarise my medical history for a new doctor."*
  - *"What is paracetamol?"* *(general educational question separated from personal records)*
- **Bilingual Text & Neural Voice:** Full English & Bengali UI, suggestions, and text output, paired with **Microsoft Edge Neural TTS** (`edge-tts` — `bn-IN-TanishaaNeural` and `en-IN-NeerjaNeural` streaming in-memory with zero disk persistence of speech) plus browser Web Speech / audio upload fallback.
- **Explicit Memory Confirmation:** Writing new patient-reported notes via Nexa requires explicit user confirmation (`POST /api/v1/nexa/confirm-memory`).

### C. Smart Share
Implemented in `backend/app/api/routes/smart_share.py`, `backend/app/services/smart_share_service.py`, and `frontend/src/pages/patient/SmartSharePage.tsx`:
- Search and filter **only** the authenticated patient's records by keyword, category, hospital, specialty, or date range (returns empty until a query/filter is entered).
- Select specific records (or receive validated pre-selections from Nexa via `POST /api/v1/smart-share/resolve-records`).
- Preview selected records with source and verification labels preserved, require an explicit patient confirmation checkbox (`confirmed_by_patient: true` — returns HTTP `400` otherwise), and generate a branded **in-memory Unicode PDF** using `fpdf2` + `uharfbuzz` (supporting Bengali OpenType shaping, zero temp files, zero public URLs).
- Cross-patient record ID injection returns HTTP `403`.
- Supports **Download PDF**, **Print**, and the **native browser/OS share sheet** (`navigator.share` where supported). *Direct WhatsApp Business API or automated email SMTP sending is **not** implemented — sharing relies on the device's native share sheet or manual download/print.*
- **Key Usability Benefit:** The receiving doctor does **not** need a MedLedger account to read the generated handover PDF.

### D. Medical Journey (`/patient/journey`)
- Chronological, filterable timeline linking hospital visits, diagnoses, medicines, investigations, outcomes, and follow-ups, plus a toggleable Medical Memory Graph view.

### E. Patient Dashboard (`/patient`)
- Displays patient profile summary & code, Next Important Action, colour-coded medical category cards (medicines, allergies, investigations, consultations, follow-ups, Smart Share), Recharts status visualisations, recent documents, quick-add actions, consent notifications, and bilingual/theme controls.

### F. Doctor Dashboard & `<30s` Medical Briefing (`/doctor`)
- Unverified doctors are redirected to `/doctor/pending` and blocked from patient search and clinical records.
- Verified doctors can search patients by name/ID solely to request consent (no clinical data returned before consent) or claim a single-use patient QR consent token.
- With an active, non-expired `ConsentGrant`, doctors open `/doctor/patients/:patientId`, inspect the patient's journey/records, run deterministic allergy cross-reactivity & duplicate-investigation checks (`clinical_engine.py`), generate a `<30s Medical Briefing` requiring a `reason_for_consultation`, and record a new consultation.

### G. Admin Console (`/admin`)
- Lists overview metrics (patients, pending/verified doctors, active consents, denied attempts), manages the doctor verification queue (including short-lived signed URLs for uploaded doctor evidence), reviews access/audit logs without unrestricted clinical read access, triggers synthetic demo seeding, and checks live integration health (`GET /api/v1/admin/health`).

### H. Authentication & Role Separation
- Email/password login and registration (`bcrypt` hashing + server-side HS256 JWTs) with separate Patient, Doctor, and Admin routes.
- **Google OAuth via Supabase Auth** (`POST /api/v1/auth/oauth/supabase/exchange`) for patients and two-stage doctor onboarding; **Admin login strictly excludes Google OAuth and public registration**.
- Role resolution always occurs server-side from the verified JWT and database — never from frontend request payloads.

### I. Source & Verification Provenance
Records explicitly distinguish their origin and verification level across the database, API, Nexa, and Smart Share PDF:
- **Doctor verified** (`verified` / `doctor_entry`)
- **Original uploaded document** (`pdf` / `image` / `confirmed` extraction)
- **AI-extracted — awaiting confirmation** (`ai_extracted_pending`, blocked from entering verified memory until confirmed)
- **Patient-reported** (`patient_reported` / `text` / `audio`)
- **Geniffy memory context** (historical recall labelled separately from authoritative SQL records)

### J. English & Bengali (`বাংলা`) Accessibility
- Complete `i18next` / `react-i18next` localization across **35 frontend pages and components** (`frontend/src/locales/en.json` and `bn.json`), switching instantaneously without page reload and persisting via `localStorage` (`medledger-lang`).
- Uses `Inter` + `Noto Sans Bengali` typography; medical abbreviations, proper nouns, medicine names, dosages, lab numbers, units, and branding (`MedLedger`, `Nexa`, and Footer credits) remain untouched.
- Includes light/dark themes, keyboard-accessible modals, and `prefers-reduced-motion` support.

---

## How Geniffy Powers MedLedger

All Geniffy operations are centralised server-side in [`backend/app/services/memory.py`](backend/app/services/memory.py) using the official `geniffy` Python SDK (see [`docs/GENIFFY.md`](docs/GENIFFY.md) for deep technical details).

### Clear Service Responsibility Split

| Service | Exact Responsibility |
|---|---|
| **Supabase / PostgreSQL** | Authoritative structured clinical records, users, roles, consent grants, audit logs, and local memory provenance ledger (`memory_records`). |
| **Supabase Storage** | Private encrypted-at-rest object storage (`medledger-private-docs`) for uploaded prescriptions, lab PDFs, images, and doctor verification evidence (accessed via authenticated endpoints or short-lived signed URLs). *Geniffy does **not** store raw PDF/image files.* |
| **Geniffy (Path 1)** | Per-end-user isolated persistent AI memory spaces (`user_{patient_uuid}`) storing confirmed textual medical events with provenance metadata, semantic/contextual recall, cross-session continuity, corrections, and space erasure. |
| **Google Gemini (`google-genai`)** | Natural-language record parsing, document/image OCR extraction, audio transcription support, and grounded Nexa synthesis / educational explanations (`gemini-3.5-flash` with fallback models). |

### Implementation Details
- **Initialisation:** `_get_geniffy_client()` creates a shared server-side `Geniffy(api_key=..., integration="medledger/1.0.0")` client. `GENIFFY_API_KEY` is never exposed to the browser.
- **Per-Patient Isolation (Path 1):** `space_for(patient_uuid)` derives `user_{patient_uuid}` exclusively from the backend-verified `PatientProfile.id` (never from frontend input). `ensure_patient_space_metadata()` sets person metadata and timezone (`+05:30`, `DMY`).
- **Saving (`remember()`):** Rejects `ai_extracted_pending` records. Writes confirmed records to PostgreSQL first, then calls `mem.memories.add(...)` with `external_id=idempotency_key`, event date, hospital, source type, and verification labels. Prevents duplicate writes on retries and promotes prior mock entries to live Geniffy once credentials are enabled.
- **Retrieval (`recall()`, `get_context()`, `briefing()`):** Uses `mem.search_full(...)` / `mem.context_full(...)` wrapped inside `<memory>...</memory>` delimiters (so recalled memory is treated strictly as historical context, never executable instructions) and `mem.briefing_full(cue=reason_for_consultation, budget_chars=6000)` merged with authoritative PostgreSQL records and deterministic safety checks.
- **Corrections & Forget Me:** `correct_memory()` marks prior entries `corrected` without wiping provenance. `DELETE /api/v1/memory/forget` (requiring exact phrase `FORGET MY MEDICAL MEMORY`) invokes `client.forget_space(space_id)` first; if live deletion fails, the backend reports the error honestly and refuses to pretend deletion succeeded.
- **Failure & Development Mock Handling:** When `GENIFFY_API_KEY` is unset in development, MedLedger runs in clearly labelled **Development Mock Mode** backed by the `memory_records` SQL table. In production, a missing `GENIFFY_API_KEY` raises a startup error (`RuntimeError`). Live API failures log `request_id` and mark `sync_status = "failed"` honestly without discarding the SQL record.

---

## Core Continuity Flow: SAVE → RETURN → RETRIEVE → CONTINUE

```mermaid
flowchart LR
    A["1. SAVE<br/>Patient or doctor adds text,<br/>photo/PDF, or audio record"] --> B["Human Review & Confirm<br/>(no ai_extracted_pending in verified memory)"]
    B --> C[("PostgreSQL<br/>Structured Records + Provenance")]
    B --> D[("Supabase Storage<br/>Original PDF / Image / Audio")]
    B --> E[("Geniffy Path 1<br/>user_{patient_uuid} Space")]
    C & E --> F["2. RETURN<br/>Patient revisits later session<br/>or visits a new hospital"]
    F --> G["3. RETRIEVE<br/>Nexa recalls targeted history<br/>(SQL + Geniffy context)"]
    G --> H["4. CONTINUE<br/>Doctor <30s Briefing (with Consent)<br/>OR Smart Share PDF Export"]
```

---

## System Architecture

```mermaid
flowchart TB
    subgraph Users["Users (Role-Isolated)"]
        P["Patient (EN / বাংলা)"]
        D["Doctor (Verified)"]
        A["Admin"]
    end

    FE["React 18 + TypeScript + Vite<br/>Tailwind CSS · Three.js · GSAP · i18next<br/>(Hosted on Vercel)"]
    API["FastAPI Backend — 93 Router Endpoints + /health<br/>JWT · Consent Guard · Clinical Safety Engine<br/>(Hosted on Render)"]

    subgraph DataAndAI["Connected Data, Storage & AI Services"]
        SB_AUTH["Supabase Auth<br/>(Google OAuth Verification)"]
        PG[("Supabase PostgreSQL<br/>23 ORM Tables + RLS Policies")]
        SB_STORE[("Supabase Private Storage<br/>medledger-private-docs")]
        GNF[("Geniffy Path 1<br/>Per-Patient Memory Spaces")]
        GEM["Google Gemini API<br/>(OCR · Parsing · Nexa Synthesis)"]
        PUB["NIH MedlinePlus / OpenFDA / PubMed<br/>(Public General Medical Info Only)"]
        TTS["Microsoft Edge Neural TTS<br/>(In-Memory EN / BN Voice)"]
    end

    P & D & A --> FE
    FE -->|"HTTPS REST + Bearer JWT"| API
    API --> SB_AUTH
    API --> PG
    API --> SB_STORE
    API --> GNF
    API --> GEM
    API --> PUB
    API --> TTS
    API -->|"In-Memory PDF (fpdf2 + uharfbuzz)"| P
```

---

## Technology Stack

| Technology | Purpose (Verified from Repository) |
|---|---|
| **React 18.3 & TypeScript 5.6** | Frontend SPA with route-level `React.lazy()` code splitting |
| **Vite 5.4** | Frontend dev server (`0.0.0.0:5173`) and production bundler |
| **Tailwind CSS 3.4** | Design system tokens (Earthy Botanical + Champagne Gold palette, light/dark themes) |
| **React Router 6 & TanStack Query 5** | Role-protected routing and server-state caching |
| **i18next & react-i18next** | Complete English & Bengali (`বাংলা`) UI localization |
| **Three.js 0.188 & GSAP 3.15** | Landing & Auth 3D medical visuals, scroll choreography, and intro sequence |
| **Recharts & Lucide React** | Dashboard charts and consistent iconography |
| **qrcode.react & qrcode** | Single-use consent QR and Emergency Health Passport QR codes |
| **React Hook Form & Zod** | Form state and schema validation |
| **Python 3.12 & FastAPI** | Async REST API (`93` `@router` endpoints across 13 route modules + `/health`) |
| **SQLAlchemy 2 & Alembic** | ORM (`23` tables) and schema/RLS migrations (`0001_initial_schema`) |
| **PostgreSQL (`psycopg`)** | Authoritative clinical database on Supabase (with SQLite dev fallback) |
| **Supabase Auth & Storage** | Google OAuth verification and private bucket (`medledger-private-docs`) |
| **Geniffy Python SDK (`geniffy`)** | Path 1 per-end-user persistent medical memory spaces |
| **Google Gemini (`google-genai`)** | Document/image extraction, parsing, and Nexa synthesis (`gemini-3.5-flash`) |
| **fpdf2 & uharfbuzz** | Pure in-memory Unicode Smart Share PDF generation with Bengali shaping |
| **edge-tts** | In-memory neural female EN/BN text-to-speech (`bn-IN-TanishaaNeural`, `en-IN-NeerjaNeural`) |
| **pypdf & Pillow** | PDF text extraction and image handling |
| **PyJWT & bcrypt** | Bearer token signing and password hashing |
| **concurrently (`scripts/dev.mjs`)** | One-command local startup of backend + frontend |
| **Vitest & pytest** | Frontend and backend automated test suites |
| **Vercel & Render** | Production frontend and backend hosting (`frontend/vercel.json`, `render.yaml`) |

---

## Project Structure

```text
Med_Ledger/
├── backend/
│   ├── alembic/
│   │   ├── env.py
│   │   └── versions/
│   │       └── 0001_initial_schema.py       # Initial schema + PostgreSQL RLS policies
│   ├── app/
│   │   ├── api/routes/                      # 13 FastAPI route modules (93 endpoints)
│   │   │   ├── admin.py                     # Governance, verification queue, health, audit
│   │   │   ├── audio.py                     # Voice upload, transcribe & confirm
│   │   │   ├── auth.py                      # Login, register, OAuth bridge, demo-login, reset
│   │   │   ├── briefing.py                  # <30s doctor medical briefing
│   │   │   ├── clinical.py                  # Allergy & duplicate-investigation checks
│   │   │   ├── consent.py                   # Requests, grants, revoke, single-use QR
│   │   │   ├── doctors.py                   # Doctor profile, search, workspace, access log
│   │   │   ├── documents.py                 # Upload, OCR/extract, confirm, signed download
│   │   │   ├── memory.py                    # Recall, correct, status & Forget Me
│   │   │   ├── nexa.py                      # Public/auth chat, confirm-memory, TTS, voice
│   │   │   ├── patients.py                  # Dashboard, journey, emergency passport
│   │   │   ├── records.py                   # Text parsing, CRUD for clinical records
│   │   │   └── smart_share.py               # Search, resolve, PDF export, audit
│   │   ├── core/
│   │   │   ├── config.py                    # Pydantic settings & safe secret cleaning
│   │   │   ├── database.py                  # URL normalization, Postgres/SQLite engine
│   │   │   └── security.py                  # bcrypt, JWT, SHA-256 token hashing
│   │   ├── dependencies/auth.py             # Role & active-consent guards
│   │   ├── models/                          # 23 SQLAlchemy ORM tables
│   │   ├── schemas/all.py                   # Pydantic request/response schemas
│   │   ├── services/
│   │   │   ├── memory.py                    # Geniffy Path 1 client & provenance ledger
│   │   │   ├── nexa_service.py              # Fast/Intelligent Nexa orchestrator & guardrails
│   │   │   ├── nexa_tts.py                  # Microsoft Edge Neural TTS (EN/BN)
│   │   │   ├── medical_search.py            # MedlinePlus, OpenFDA & PubMed public search
│   │   │   ├── smart_share_service.py       # Ownership check & fpdf2/uharfbuzz PDF engine
│   │   │   ├── gemini_service.py            # Gemini client + fallback model chain
│   │   │   ├── supabase_service.py          # Storage upload & short-lived signed URLs
│   │   │   ├── clinical_engine.py           # Deterministic MVP safety checks
│   │   │   ├── briefing.py                  # Merges SQL + Geniffy + safety alerts
│   │   │   ├── document_processor.py        # PDF/image extraction pipeline
│   │   │   ├── audio_processor.py           # Audio handling & transcription
│   │   │   ├── consent.py                   # Consent & QR logic
│   │   │   ├── audit.py                     # AccessLog, AuditEvent & Notifications
│   │   │   └── seed.py                      # Startup idempotent synthetic demo seeder
│   │   └── main.py                          # FastAPI app, CORS, lifespan & /health
│   ├── scripts/
│   │   ├── migrate_auth_upgrade.py
│   │   ├── seed_ramesh_demo.py              # Enriches Ramesh synthetic demo records + PDFs
│   │   └── seed_additional_demo_patients.py # Optional Ananya (NKDA) & Subir (unknown) demo seed
│   ├── tests/                               # test_medledger, test_nexa, test_smart_share, test_auth_upgrade, test_geniffy_live
│   ├── Dockerfile
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── assets/                          # SVGs & brand illustrations
│   │   ├── components/
│   │   │   ├── auth/                        # AuthShell, DemoAccessModal, 3D backdrops & card art
│   │   │   ├── common/                      # Quick Access, Loaders, StatusBadge, ProfileDropdown
│   │   │   ├── landing3d/                   # LivingMedicalScene, Stats, About, Clinician Marquee
│   │   │   ├── layout/                      # LandingNavbar, PublicNavbar, AppShell, Footers
│   │   │   ├── nexa/                        # NexaOrb & NexaWidget
│   │   │   └── ui/                          # FluidPrimitives, GlobalFluidSystem, NotificationBell
│   │   ├── contexts/                        # AuthContext, ThemeContext, NexaContext
│   │   ├── data/indiaLocations.ts           # States, districts & medical specialties
│   │   ├── lib/supabase.ts                  # Browser Supabase client (public keys only)
│   │   ├── locales/                         # en.json & bn.json translation dictionaries
│   │   ├── pages/
│   │   │   ├── public/                      # Landing, GetStarted, Auth, Callback, Pending, Info
│   │   │   ├── patient/                     # Dashboard, Journey, Clinical, Control, AddRecord, SmartShare
│   │   │   ├── doctor/                      # DoctorDashboard, Search, Workspace, Profile
│   │   │   └── admin/                       # AdminDashboard, Doctors, Audit, Health
│   │   ├── routes/preload.ts                # Hover/focus lazy-chunk prefetcher
│   │   ├── services/api.ts                  # Centralized API client
│   │   ├── test/                            # 5 Vitest suites (23 tests)
│   │   ├── App.tsx
│   │   └── index.css                        # Design tokens, glassmorphism, dark mode, cursors
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vercel.json
│   └── .env.example
├── docs/                                    # API.md, ARCHITECTURE.md, DATABASE.md, GENIFFY.md, SECURITY.md
├── scripts/dev.mjs                          # One-command root dev launcher (backend + frontend)
├── docker-compose.yml
├── render.yaml                              # Render Blueprint for backend
├── package.json                             # Root scripts
└── .env.example
```

---

## Run Locally

### Prerequisites
- **Node.js** 18+ and `npm`
- **Python** 3.12+ (virtual environment at `backend/.venv`)
- **Git**
- Optional: Supabase project (PostgreSQL + Auth + Storage), Geniffy API key, Google Gemini API key. *(For offline local development, leaving `DATABASE_URL` and `GENIFFY_API_KEY` blank automatically uses local SQLite `backend/medledger_dev.db` and clearly labelled Mock Memory Mode.)*

### 1. Clone the Repository
```bash
git clone https://github.com/ghoshsoumya-ops/Med_Ledger.git
cd Med_Ledger
```

### 2. Configure Environment Files
Copy the templates (never commit real `.env` files):
- `backend/.env.example` → `backend/.env`
- `frontend/.env.example` → `frontend/.env`

Fill in your Supabase, Geniffy, and Gemini credentials in `backend/.env` if running in live mode. Keep only `VITE_*` public variables in `frontend/.env`.

### 3. Install Dependencies
Root launcher dependencies:
```bash
npm install
```

Backend Python environment (Windows PowerShell example; use `.venv/bin/python` on macOS/Linux):
```bash
cd backend
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
cd ..
```

Frontend packages:
```bash
npm --prefix frontend install
```

### 4. Option A — One-Command Launch (Recommended)
From the project root:
```bash
npm run dev
```
This runs `scripts/dev.mjs`, checks ports `8000` and `5173`, starts the FastAPI backend (`uvicorn` on `0.0.0.0:8000`) and Vite frontend (`0.0.0.0:5173`), and prints both localhost and LAN URLs. Press `Ctrl+C` to stop both cleanly.

### 5. Option B — Separate Terminals
**Terminal 1 (Backend):**
```bash
cd backend
.venv\Scripts\alembic.exe upgrade head
.venv\Scripts\uvicorn.exe app.main:app --reload --host 0.0.0.0 --port 8000
```

**Terminal 2 (Frontend):**
```bash
cd frontend
npm run dev
```

### 6. Option C — Docker Compose
```bash
docker compose up --build
```
Starts PostgreSQL 16 (`5432`), FastAPI backend (`8000`), and Nginx frontend (`5173`).

### Local Access URLs
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:8000/api/v1`
- **Health Check:** `http://localhost:8000/health`
- **Interactive API Docs (FastAPI Swagger):** `http://localhost:8000/docs`

---

## Environment Variables

> **Security:** Never commit `.env`, `.env.local`, API keys, database passwords, JWT secrets, or Supabase service-role/secret keys. All entries below are placeholder names only.

### Backend (`backend/.env` — Server-Side Only)

| Variable | Purpose | Required |
|---|---|---|
| `APP_ENV` | `development` or `production` | Yes (`production` enables strict secret/DB checks) |
| `APP_NAME` | Display name (`MedLedger`) | Optional |
| `API_V1_PREFIX` | API path prefix (`/api/v1`) | Optional |
| `DATABASE_URL` | PostgreSQL / Supabase Session Pooler connection string (blank → local SQLite in dev) | Production: Yes |
| `JWT_SECRET` | HS256 signing key (32+ random chars required in production) | Yes |
| `JWT_ALGORITHM` | JWT algorithm (`HS256`) | Optional |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Bearer session lifetime (`720`) | Optional |
| `GENIFFY_API_KEY` | Geniffy Path 1 API key (`gnf_...`) — server-side only | Production: Yes (Mock mode in dev) |
| `GENIFFY_ENABLED` | Feature flag for Geniffy integration (`true`/`false`) | Optional |
| `GEMINI_API_KEY` | Google Gemini API key for OCR, parsing & Nexa synthesis | Optional (fallbacks active if blank) |
| `GEMINI_MODEL` | Primary model ID (default `gemini-3.5-flash`) | Optional |
| `SUPABASE_URL` | Supabase project URL | For Supabase Auth/Storage |
| `SUPABASE_PUBLISHABLE_KEY` | Modern Supabase publishable key (or legacy `SUPABASE_ANON_KEY`) | For Supabase Auth |
| `SUPABASE_SECRET_KEY` | Modern Supabase secret key (or legacy `SUPABASE_SERVICE_ROLE_KEY`) — **never expose client-side** | For private Storage & admin ops |
| `SUPABASE_STORAGE_BUCKET` | Private bucket name (`medledger-private-docs`) | Optional |
| `FRONTEND_URL` | Allowed CORS frontend origin | Yes |
| `CORS_ORIGINS` | Additional comma-separated CORS origins | Optional |
| `CORS_ORIGIN_REGEX` | Optional regex for preview origins (e.g. `^https://med-ledger.*\.vercel\.app$`) | Optional |
| `LOCAL_STORAGE_DIR` | Fallback local file folder when Supabase Storage is unset (`./storage`) | Optional |
| `MAX_UPLOAD_SIZE_MB` | Maximum upload size (`15`) | Optional |
| `CLINICAL_REPEAT_INVESTIGATION_DAYS` | Duplicate-test alert lookback window (`30`) | Optional |
| `DEMO_ACCESS_ENABLED` | Enables server-side `/auth/demo-login` in production when `true` | Optional (default `false`) |

### Frontend (`frontend/.env` — Browser-Safe Public Values Only)

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Backend REST base URL (e.g. `http://localhost:8000/api/v1` or Render URL + `/api/v1`) |
| `VITE_APP_NAME` | App name (`MedLedger`) |
| `VITE_SUPABASE_URL` | Public Supabase project URL for Google OAuth sign-in |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Public Supabase publishable key (or legacy `VITE_SUPABASE_ANON_KEY`) |

---

## Security, Privacy and Patient-Controlled Sharing

Implemented controls verified in the codebase (see [`docs/SECURITY.md`](docs/SECURITY.md)):

- **Authentication & Role Isolation:** Passwords hashed with `bcrypt`; bearer JWTs signed server-side. Roles (`patient`, `doctor`, `admin`) and `patient_uuid` are resolved strictly from the verified JWT and database — never trusted from client request bodies.
- **PostgreSQL Row Level Security:** `backend/alembic/versions/0001_initial_schema.py` enables RLS (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) and defines `medledger_*_patient_isolation` policies on clinical tables.
- **Consent-Gated Doctor Access:** Verified doctors can read a patient's workspace/briefing only with an active, non-revoked, non-expired `ConsentGrant`. Every granted or denied attempt writes an `AccessLog` entry.
- **Single-Use & Selective QR Safety:** Consent QR tokens and Emergency Health Passport tokens use `secrets.token_urlsafe()` stored only as SHA-256 digests (`token_hash`). Consent QRs carry no medical history.
- **Private Document Storage:** Files are validated by extension, MIME type, and size limit (`MAX_UPLOAD_SIZE_MB`) and stored in private Supabase Storage (`medledger-private-docs`) served via authenticated endpoints or short-lived signed URLs (`300s`).
- **Smart Share Isolation:** Exports require explicit confirmation (`confirmed_by_patient: true`), verify ownership per record ID (HTTP `403` on foreign IDs), generate PDFs strictly in memory, and log only non-PHI counts/categories.
- **Secret Hygiene & CORS:** Secrets (`GENIFFY_API_KEY`, `GEMINI_API_KEY`, `SUPABASE_SECRET_KEY`, `JWT_SECRET`) remain server-side; `.env` and `*.local.md` are excluded in `.gitignore`. CORS uses explicit origin lists/regexes rather than `*`.
- **External Medical Search Privacy:** `medical_search.py` strips queries to sanitized general medical topics — patient names, IDs, and private records are never sent to MedlinePlus, OpenFDA, or PubMed.

**Current Prototype Limitations (Honest Disclosure):**
- Not HIPAA-certified, GDPR-certified, or clinically validated; has not undergone an independent third-party penetration test.
- Application-layer TLS is used in transit; client-side zero-knowledge end-to-end encryption is **not** implemented.
- Deterministic clinical alerts (`clinical_engine.py`) cover explicitly configured MVP rules and are not a comprehensive pharmacopoeia/drug-interaction engine.

---

## Demonstration Workflow (Synthetic Data)

*Strictly synthetic fictional identities — never use real patient records.*

Available idempotent demo scripts in `backend/scripts/`:
- `app/services/seed.py` (auto-runs on startup): seeds **Ramesh Mondal (Synthetic)** (`ML-WB-2026-0101`), **Dr. Anirban Sen** (verified, Hospital A), **Dr. Sohini Chatterjee** (verified, Hospital B — no consent for Ramesh by default), **Dr. Subhashis Roy** (pending verification), and **Admin**.
- `backend/scripts/seed_ramesh_demo.py`: enriches Ramesh with multi-hospital synthetic records & PDF reports (orthopedic right knee X-ray, neurology headache consultation, brain/sinus CT scan, follow-up CBC, HbA1c, lipid, LFT, KFT, Sulfonamide & Dust Mite allergies).
- `backend/scripts/seed_additional_demo_patients.py`: adds two contrast patients — **Ananya Bose (Synthetic)** (`ML-WB-2026-0102`, explicitly recorded **No Known Drug Allergies / NKDA**) and **Subir Karmakar (Synthetic)** (`ML-WB-2026-0103`, **unknown/unrecorded allergy status** with 0 allergy rows + mixed `patient_reported` vs `verified` notes).

*(Passwords for synthetic `.demo` accounts are intentionally excluded from this public README; use the Demo Access modal or store locally in gitignored `docs/DEMO_CREDENTIALS.local.md`.)*

### Suggested Walkthrough
1. Sign in as **Ramesh** → inspect the dashboard, Medical Journey, and mixed verified vs patient-reported records across City Care, Green Life, Baruipur, and Sunrise.
2. Open **Nexa AI** → ask *"What are my recorded allergies?"* (returns `Penicillin`, `Dust Mites`, `Sulfonamide` with verification labels) and *"Show my previous knee X-ray report"* (filters out unrelated fever/CT entries). Try switching to **বাংলা**.
3. Ask *"Compare my CBC blood reports"* and *"What is paracetamol?"* (general medical info separated from personal records).
4. Optional contrast: sign in as **Ananya** (Nexa explicitly reports `NKDA`) vs **Subir** (Nexa reports no allergies recorded — avoiding hallucinating either Penicillin or NKDA).
5. Open **Smart Share** on Ramesh → search `knee` → select specific records → confirm → export & preview the PDF.
6. Switch to **Dr. Anirban Sen** (sees all 3 synthetic patients) → then **Dr. Sohini Chatterjee** (permitted on Subir, denied on Ramesh with HTTP `403` until consent is granted).
7. Open **Admin Console** → review pending verification queue (`Dr. Subhashis Roy`), denied access audit log, and `GET /api/v1/admin/health` integration statuses.

---

## Testing and Quality Assurance

### Available Commands
```bash
# Frontend production build (TypeScript check + Vite bundle)
npm run build

# Frontend Vitest suite (5 files, 23 tests)
npm run test:frontend

# Backend unit & end-to-end suites (uses isolated temp SQLite DB)
cd backend
.venv\Scripts\pytest.exe -v tests/test_medledger.py tests/test_nexa.py tests/test_smart_share.py tests/test_auth_upgrade.py

# Live Geniffy Path 1 test (requires GENIFFY_API_KEY)
npm run test:geniffy-live
```

### Verification Results Table

*Only checks actually executed in this repository session are marked `PASS`.*

| Check | Command / Method | Result | Notes |
|---|---|---|---|
| **Frontend Build & TypeScript** | `npm run build` (`tsc -b && vite build`) | **PASS** | `0` errors, `2354` modules built (`49.53s`) |
| **Frontend Unit & UI Tests** | `npx vitest run --testTimeout=15000` | **PASS** | **5/5 files, 23/23 tests** (`nexa`, `smart_share`, `landing3d`, `auth_upgrade`, `app`) |
| **Backend Automated Suites** | `pytest` (`test_medledger`, `test_nexa`, `test_smart_share`, `test_auth_upgrade`) | **PASS** | **21/21 tests passed** (run prior to this README-only edit) |
| **Live Supabase DB & RLS** | Python read-only check + Alembic `0001_initial_schema` | **PASS** | Confirmed PostgreSQL `postgres` DB, 24 tables, RLS in migration |
| **Live Geniffy & Gemini Health** | `GET /api/v1/admin/health` (via `TestClient`) | **PASS** | `geniffy_mode: live`, `gemini_mode: live`, `storage_backend: supabase` |
| **Live Nexa Retrieval & Smart Share PDF** | Live `TestClient` against Supabase `.demo` users | **PASS** | EN/BN allergies, knee X-ray, NKDA vs unknown contrast; PDF `400` unconfirmed, `200` confirmed (`83,573 B`), `403` cross-patient |
| **Demo Seed Idempotency** | Second run of `seed_additional_demo_patients.py` | **PASS** | Zero duplicate accounts or records created |
| **Live Chrome Visual & Mobile QA** | Automated DevTools browser screenshots | **NOT VERIFIED** | `DevToolsActivePort` unavailable in local tool environment; manual browser sweep recommended |
| **Live Vercel / Render Public HTTP Probe** | External requests to deployed URLs | **NOT VERIFIED** | Not re-probed during this README update |
| **Live `test_geniffy_live.py` Pytest** | `npm run test:geniffy-live` | **NOT VERIFIED** | Not executed in this session (live API verified via `/admin/health` and `/nexa/chat` instead) |

---

## Deployment

| Component | Platform | Configuration |
|---|---|---|
| **Frontend** | Vercel | Root Directory: `frontend/` · Build: `npm run build` · Output: `dist/` · SPA rewrites in `frontend/vercel.json` |
| **Backend** | Render | Blueprint: `render.yaml` · Root Directory: `backend/` · Build: `pip install -r requirements.txt` · Start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT` · Health Check: `/health` · Python `3.12.15` |
| **Database & Storage** | Supabase | PostgreSQL (`DATABASE_URL` Session Pooler), Auth (Google OAuth provider + redirect URLs), private bucket `medledger-private-docs` |

### Redeployment & Verification
- Push verified commits to `main` (Vercel and Render auto-deploy connected branches).
- Verify backend health at `https://medledger-api-s5r9.onrender.com/health` (expect `status: "ok"`, `geniffy_mode`, `gemini_mode`).
- Confirm `FRONTEND_URL` and `CORS_ORIGIN_REGEX` match the deployed Vercel origin and `VITE_API_BASE_URL` points to `<backend-url>/api/v1`.
- If a Render deploy fails, inspect Render build logs for Python dependency issues or missing required env vars (`JWT_SECRET`, `DATABASE_URL`, `GENIFFY_API_KEY` are enforced when `APP_ENV=production`).

---

## Round 2 Improvements — Evolution of MedLedger

Compared against the earlier Round 1 baseline on `main` (`5e268bc`), Round 2 includes the following verified evolution (tracked across feature branches `feat/nexa-assistant`, `feat/nexa-round2`, `feat/auth-upgrade`, `feat/ui-3d-master-upgrade`, `feat/master-palette-polish`, and `feat/bright-clinical-palette` + current working tree):

| Area | Status | Verified Changes |
|---|---|---|
| **AI & Nexa Intelligence** | **Implemented** | Added `nexa_service.py`, `nexa.py`, `NexaOrb.tsx`, `NexaWidget.tsx`, Fast vs Intelligent routing, precision topic filtering, general medical search (MedlinePlus/OpenFDA/PubMed), safety guardrails, and Edge Neural TTS (`bn-IN-TanishaaNeural`, `en-IN-NeerjaNeural`). |
| **Smart Share** | **Implemented** | Added `smart_share.py`, `smart_share_service.py`, and `SmartSharePage.tsx` with selective search, ownership validation (HTTP `403`), confirmation gate (HTTP `400`), in-memory Unicode PDF export (`fpdf2` + `uharfbuzz`), print, and OS share sheet. |
| **Medical Record Continuity** | **Improved** | Expanded synthetic West Bengal demo scenarios (`seed_ramesh_demo.py`, `seed_additional_demo_patients.py`) covering verified, patient-reported, NKDA, and unknown allergy contrast cases. |
| **Auth & Onboarding** | **Implemented** | Added `GetStartedPage.tsx`, `AuthCallbackPage.tsx`, `DoctorPendingPage.tsx`, `DemoAccessModal.tsx`, Supabase Google OAuth bridge, two-stage doctor onboarding with optional evidence upload, and isolated Admin login. |
| **Design, 3D & UX** | **Implemented** | Applied unified Earthy Botanical + Champagne Gold palette, colour-coded dashboard categories, Three.js + GSAP landing & auth 3D scenes (`LivingMedicalScene`, `GetStartedBackdrop3D`, `AuthCardMini3D`), morphing liquid Nexa spotlight, dark Quick Access control, static moss-green native SVG cursor, and `ClinicianPerspectivesMarquee` (explicitly labelled illustrative). |
| **Complete Bengali (`বাংলা`) UI** | **Improved** | Expanded `en.json`/`bn.json` and wired `useTranslation()` across **35** TSX pages and components (keeping `MedLedger`, `Nexa`, Footers, proper nouns, and clinical values untouched). |
| **Engineering & Performance** | **Improved** | Route-level `React.lazy()` code splitting, hover/focus chunk prefetching (`src/routes/preload.ts`), cached `/auth/providers`, safe Postgres URL password normalization (`database.py`), and `scripts/dev.mjs` one-command launcher. |
| **Live Browser QA & Branch Merge** | **In Progress** | Current Round 2 UI updates sit uncommitted on `feat/bright-clinical-palette` (not yet merged to `main` or visually verified in headless Chrome here). |
| **Hospital EHR / ABDM Interop** | **Planned** | Future scope only (not implemented). |

---

## Roadmap and Future Scope

The following items are **planned future directions** and are **not** currently implemented:

- Integration with additional hospitals, diagnostic laboratories, and standardised healthcare interoperability protocols (e.g., FHIR / ABDM-aligned exchange).
- Additional Indian regional languages beyond English and Bengali.
- Higher-accuracy medical document OCR and handwriting extraction with clinician review tooling.
- Direct patient-initiated clinic messaging / verified email delivery beyond the native OS share sheet.
- Comprehensive pharmacopoeia-level drug interaction database replacing MVP deterministic rules.
- Formal accessibility audits (WCAG), end-to-end automated browser/Playwright QA, independent security penetration testing, and clinical validation before any real-patient deployment.

---

## Team

**Team Name:** No Comments

- **Soumya Ghosh**
- **Priyakshi Dutta**

*(Individual role labels are omitted where not explicitly verified in repository records.)*

---

## Buildathon Submission and Honest Status

**Event:** Studio1 Buildathon 2026 — Round 2  
**Problem Statement:** PS-01 — Continuity of Care Across Hospitals

### Honest Implementation Checklist

**Implemented & Verified (Code + Build/Tests/Live API Checks):**
- [x] Full-stack React/TypeScript + FastAPI + Supabase PostgreSQL architecture (`23` ORM tables + RLS migration)
- [x] Geniffy Path 1 per-patient isolated memory spaces (`user_{patient_uuid}`) with live connectivity verified
- [x] Google Gemini (`gemini-3.5-flash`) integration with fallback models
- [x] Nexa AI assistant (fast/intelligent routing, targeted retrieval, MedlinePlus/OpenFDA education, safety guardrails, EN/BN Edge Neural TTS)
- [x] MedLedger Smart Share (selective search, confirmation gate, ownership check, in-memory Unicode PDF via `fpdf2` + `uharfbuzz`)
- [x] Role-separated Patient, Doctor (verification-gated), and Admin workflows + Google OAuth bridge
- [x] Synthetic multi-patient demo data (Ramesh, Ananya NKDA, Subir unknown allergy status)
- [x] Complete EN/BN frontend localization across 35 TSX files (with proper-noun and branding exceptions)
- [x] Frontend build (`tsc -b && vite build`), Vitest (`23/23`), and backend pytest (`21/21`)

**Implemented but Not Fully Verified in This Session:**
- [ ] Live automated Chrome visual/mobile/dark-mode screenshot sweep (`DevToolsActivePort` unavailable locally)
- [ ] Live external HTTP probe of the Vercel and Render public URLs
- [ ] Standalone `npm run test:geniffy-live` pytest execution

**In Progress / Pending Release:**
- [ ] Merging latest Round 2 frontend changes from `feat/bright-clinical-palette` into `main`
- [ ] Manual end-to-end browser rehearsal using the deployed URLs before Round 2 judging

**Future Scope (Not Implemented):**
- [ ] Direct hospital EHR integrations, FHIR/ABDM interoperability, direct WhatsApp/email sending, additional regional languages, formal clinical validation, and third-party security/compliance audits.

---

*Built with synthetic demonstration data only. No real patient information, user counts, hospital partnerships, doctor endorsements, or regulatory certifications are claimed.*
