# MedLedger REST API Reference (`/api/v1`)

## Authentication
- `POST /api/v1/auth/patient/register`
- `POST /api/v1/auth/doctor/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/password-reset/request`
- `POST /api/v1/auth/password-reset/confirm`
- `GET /api/v1/auth/me`
- `PATCH /api/v1/auth/me/preferences`

## Patients
- `GET /api/v1/patients/me`, `PATCH /api/v1/patients/me`
- `GET /api/v1/patients/me/dashboard`
- `GET /api/v1/patients/me/history`, `GET /api/v1/patients/me/timeline`
- `GET /api/v1/patients/me/graph`
- `GET /api/v1/patients/me/medicines`
- `GET /api/v1/patients/me/allergies`
- `GET /api/v1/patients/me/investigations`
- `GET /api/v1/patients/me/treatment-outcomes`
- `GET /api/v1/patients/me/followups`, `PATCH /api/v1/followups/{followup_id}`
- `GET /api/v1/patients/me/access-history`
- `GET /api/v1/patients/me/notifications`, `POST /api/v1/notifications/{notification_id}/read`
- `GET /api/v1/patients/me/emergency-passport`, `PUT /api/v1/patients/me/emergency-passport`, `POST /api/v1/patients/me/emergency-passport/qr`
- `GET /api/v1/emergency/{token}` (public limited emergency view)

## Doctors
- `GET /api/v1/doctors/me`
- `GET /api/v1/doctors/patients/search?q=...` (verified doctors only; minimal identity only)
- `GET /api/v1/doctors/patients/{patient_id}/workspace` (requires active consent)
- `GET /api/v1/doctors/access-history`
- `POST /api/v1/doctors/verify` (admin only)

## Consent
- `POST /api/v1/consent/request`
- `POST /api/v1/consent/approve`
- `POST /api/v1/consent/reject`
- `POST /api/v1/consent/revoke`
- `GET /api/v1/consent/requests`
- `POST /api/v1/consent/qr`
- `POST /api/v1/consent/qr/claim`

## Medical Records & Clinical Safety Engine
- `POST /api/v1/records/parse-text`
- `POST /api/v1/visits`, `GET /api/v1/visits`, `GET /api/v1/visits/{visit_id}`, `PATCH /api/v1/visits/{visit_id}`
- `POST /api/v1/medicines`, `PATCH /api/v1/medicines/{medicine_id}/status`
- `POST /api/v1/allergies`
- `POST /api/v1/investigations`
- `POST /api/v1/treatment-outcomes`
- `POST /api/v1/followups`
- `POST /api/v1/clinical/check-allergy`
- `POST /api/v1/clinical/check-investigation`
- `GET /api/v1/clinical/discrepancies`
- `POST /api/v1/briefing`

## Geniffy Memory
- `POST /api/v1/memory/recall`
- `GET /api/v1/memory/context`
- `POST /api/v1/memory/correct`
- `DELETE /api/v1/memory/forget`

## Documents & Audio
- `GET /api/v1/documents`, `POST /api/v1/documents/upload`, `GET /api/v1/documents/{document_id}`, `GET /api/v1/documents/{document_id}/file`, `POST /api/v1/documents/{document_id}/extract`, `POST /api/v1/documents/{document_id}/confirm`, `DELETE /api/v1/documents/{document_id}`
- `GET /api/v1/audio`, `POST /api/v1/audio/upload`, `POST /api/v1/audio/transcribe`, `POST /api/v1/audio/confirm`

## Administration
- `GET /api/v1/admin/overview`
- `GET /api/v1/admin/doctors`
- `POST /api/v1/admin/doctors/{doctor_id}/verify`
- `GET /api/v1/admin/audit-logs`
- `POST /api/v1/admin/demo/seed`
- `GET /api/v1/admin/health`
