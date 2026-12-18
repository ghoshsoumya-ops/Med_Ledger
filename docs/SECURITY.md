# MedLedger Security & Privacy Model

## 1. Authentication & Role Separation
- Passwords hashed with `bcrypt` (`backend/app/core/security.py`).
- Bearer JWT tokens signed server-side (`JWT_SECRET`).
- Role (`patient`, `doctor`, `admin`) and user UUID are always resolved server-side from the verified JWT and database — never trusted from frontend request bodies.
- Unverified doctors (`verification_status != 'verified'`) cannot search patients, claim QR consent tokens, or access clinical workspaces.
- Admins verify doctors and inspect audit/access logs without unrestricted access to patient clinical visits or briefings.

## 2. Patient Ownership & Explicit Consent
- Patients can read/write only their own records.
- Doctors can access a patient's workspace, briefing, or write a consultation only when an active, non-revoked, non-expired `ConsentGrant` exists for `(patient_id, doctor_id)`.
- Every workspace and briefing access writes an `AccessLog` entry recording doctor, hospital, reason, categories, consent status (`granted` or `denied`), and timestamp.

## 3. Token Hashing & QR Safety
- Single-use consent QR tokens and Emergency Health Passport QR tokens are generated with `secrets.token_urlsafe()` and stored only as SHA-256 digests (`token_hash`).
- QR consent tokens do not embed medical history, expire quickly, and cannot be claimed twice.
- Emergency Health Passport QRs expose only explicitly toggled fields and never expose the complete medical history.

## 4. Document & AI Safety Boundaries
- Uploaded files are validated by extension, MIME type, and max size (`MAX_UPLOAD_SIZE_MB`) and served only through authenticated, consent-checked endpoints.
- Extracted document and audio data are strictly labelled `ai_extracted_pending` until reviewed and confirmed by the patient or authorized doctor.
- Secrets (`GENIFFY_API_KEY`, `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET`) are strictly server-side.
- MedLedger MVP has not undergone external regulatory compliance certification or independent clinical safety validation; this is explicitly disclosed in documentation and UI disclaimers.
