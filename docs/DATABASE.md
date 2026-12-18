# MedLedger Database Design

## Overview

MedLedger uses SQLAlchemy 2.x + Alembic with PostgreSQL as the production relational database (and SQLite support for rapid local development and unit tests).

## Tables Implemented (`backend/app/models/`)

- **Identity & Organizations:** `users`, `patient_profiles`, `doctor_profiles`, `hospitals`
- **Clinical & Longitudinal Records:** `consultations`, `diagnoses`, `allergies`, `medicines`, `medication_events`, `investigations`, `investigation_results`, `treatment_outcomes`, `followups`
- **Consent, Emergency & Audit:** `consent_requests`, `consent_grants`, `access_logs`, `emergency_profiles`, `notifications`, `audit_events`
- **Multimodal Inputs & Memory Provenance:** `documents`, `document_extractions`, `audio_records`, `memory_records`

## Key Design Principles

1. **UUID Primary Keys & Foreign Keys:** Every primary entity uses UUIDs.
2. **Record Provenance:** Clinical tables preserve `source_type` (`text`, `image`, `pdf`, `audio`, `doctor_entry`), `author_name`, `verification_status` (`verified`, `patient_reported`, `ai_extracted_pending`), and `original_text`.
3. **Immutable Medication History:** Updating a medicine's status appends a `MedicationEvent` row (`prescribed`, `dose_changed`, `discontinued_by_doctor`, `stopped_by_patient`) rather than erasing prior therapy history.
4. **PostgreSQL Row-Level Security (RLS):** Alembic migration `0001_initial_schema.py` enables RLS and patient-isolation policies on patient-scoped tables when migrating against PostgreSQL.

## Running Migrations

```bash
cd backend
alembic upgrade head
```
