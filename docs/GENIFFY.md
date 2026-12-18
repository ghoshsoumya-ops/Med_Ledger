# Geniffy Integration — Path 1 (Per-End-User Memory Spaces)

All Geniffy operations are centralized in `backend/app/services/memory.py` using the official `geniffy` Python SDK (`geniffy==0.8.0`).

## 1. Why Path 1 Is Used

MedLedger serves multiple independent patients and doctors across hospitals. Path 1 (`client.space(f"user_{patient_uuid}")`) guarantees strict memory isolation per patient:
- The `patient_uuid` is derived **exclusively from the verified backend authentication context / database `PatientProfile.id`** — never from an untrusted frontend string or patient display name.
- Developer personal spaces are never used for patient medical data.
- One patient's medical memory cannot be read or written from another patient's space.

## 2. How Patient-Specific Spaces Are Created

`space_for(patient_uuid)` formats `user_{patient_uuid}`. In Geniffy, calling `client.space(space_id)` binds the `X-Geniffy-Space` header on a shared `Geniffy` client instance, automatically creating the isolated space on first write. When `ensure_patient_space_metadata()` runs, it sets `mem.set_person(name=..., about=...)` and `mem.set_timezone("+05:30", date_order="DMY")`.

## 3. How Memory Is Saved (`remember()`)

- Unconfirmed AI extractions (`verification_status == "ai_extracted_pending"`) are rejected by `remember()`.
- Confirmed events (visits, diagnoses, allergies, medicines, medication changes, investigations, outcomes, follow-ups) are saved to PostgreSQL first, then written via `mem.memories.add(text=..., title=..., said_at=..., external_id=idempotency_key, labels=..., timezone="+05:30")`.
- `idempotency_key` prevents duplicate memory writes on retries and maps to Geniffy's `external_id`.
- When `wait_for_ingestion=True`, `mem.sources.wait(source.id, timeout=90.0)` waits for ingestion completion.

## 4. How Memory Is Retrieved (`recall()`, `get_context()`)

- `recall()` uses `mem.search_full(query, limit=...)` when a query is supplied (capturing both learned memories and immediate `saved` matches) or `mem.memories.list(limit=...)`.
- `get_context()` uses `mem.context_full(...)` and wraps retrieved memory inside explicit `<memory> ... </memory>` delimiters so retrieved memory is treated strictly as historical context, never executable instructions.

## 5. How `briefing()` Works

- `POST /api/v1/briefing` requires a `reason_for_consultation`.
- `generate_memory_briefing()` calls `mem.briefing_full(cue=reason_for_consultation, budget_chars=6000)`.
- `build_medical_briefing()` merges the Geniffy briefing with structured PostgreSQL records (source of truth) and deterministic `clinical_engine` alerts, marking any missing data as `Not recorded` or `Unknown`.

## 6. How `correct()` Works

- `correct_memory()` marks the prior `MemoryRecord` as `corrected` while preserving its full provenance.
- In live Geniffy mode, if a numeric `geniffy_memory_id` is available it calls `mem.memories.correct(memory_id, text)`; otherwise it records a labelled correction memory with `mem.memories.add(...)`, preserving who made the correction and when.
- Stopping a medicine creates a new `MedicationEvent` rather than rewriting prescription history.

## 7. How Forget Me Works

- `DELETE /api/v1/memory/forget` requires explicit confirmation phrase `FORGET MY MEDICAL MEMORY`.
- Calls `client.forget_space(space_id)` (`DELETE /v1/spaces/{space}`) first.
- If Geniffy deletion fails in live mode, the endpoint reports the error (`X-Request-ID` logged server-side) and does **not** pretend deletion succeeded.
- Upon success, active consents are revoked, uploaded document/audio files are removed, clinical tables are purged, and the patient profile is anonymized while preserving non-clinical audit entries.

## 8. Live Fresh-Session Retrieval Test

`backend/tests/test_geniffy_live.py` implements the isolated live verification workflow:
1. Creates isolated space `user_medledger_test_<uuid>`
2. Saves a unique synthetic note via `mem.memories.add(...)`
3. Waits via `mem.sources.wait(source.id)`
4. Opens a fresh `Geniffy` client instance
5. Calls `fresh_mem.briefing(cue=...)`
6. Asserts the unique note is retrieved
7. Deletes the space with `client.forget_space(...)`

## 9. Real vs Mock Mode

- **Live Mode (`GENIFFY_API_KEY` set):** Real calls to `https://api.geniffy.com` via `geniffy==0.8.0`. Errors log `GeniffyError.request_id` (`X-Request-ID`) without exposing patient PII or API keys.
- **Development Mock Mode (`GENIFFY_API_KEY` unset):** Explicitly labelled `mode: "mock"` in all API responses and visibly badged in the UI (`Mock Memory Mode`). Stores and queries patient-isolated records in PostgreSQL `memory_records`.
