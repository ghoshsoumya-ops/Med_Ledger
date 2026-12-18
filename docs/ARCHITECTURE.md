# MedLedger Architecture

## High-Level System Overview

MedLedger separates structured clinical persistence, persistent longitudinal memory, document/audio processing, and consent enforcement across clean layers:

1. **Frontend (React + Vite + TypeScript + Tailwind + i18next)**
   - Role-separated portals for **Patient**, **Doctor**, and **Admin**, plus public informational and Emergency Passport views.
   - Complete English (`en`) and Bengali (`bn`, Noto Sans Bengali) internationalization.
   - System-default Light/Dark theme switcher.

2. **Backend API (FastAPI + Pydantic + SQLAlchemy + Alembic)**
   - Versioned REST API under `/api/v1`.
   - Server-side JWT authentication, role enforcement, patient ownership checks, and active consent verification.
   - Deterministic **Clinical Safety Engine** (`backend/app/services/clinical_engine.py`) for allergy cross-reactivity checks, repeated investigation lookback warnings, dosage discrepancies, and missing outcomes.
   - **Briefing Engine** (`backend/app/services/briefing.py`) combining PostgreSQL structured records and Geniffy Path 1 memory into a <30-second doctor briefing.

3. **Persistence Layers**
   - **PostgreSQL (Structured Source of Truth):** Normalized schema with UUID primary keys, provenance columns (`source_type`, `author_name`, `verification_status`, `original_text`), medication event history, consent grants, and access audit logs.
   - **Geniffy Path 1 (Persistent Medical Memory Layer):** Isolated per-patient spaces (`user_{patient_uuid}`) storing confirmed medical events and supporting `briefing()`, `recall()`, `correct()`, and `forget_space()`.
   - **Private File Storage:** Local storage (`backend/storage/`) or Supabase Storage bucket (`SUPABASE_STORAGE_BUCKET`) for prescription images, PDFs, and voice recordings.
