from datetime import date, datetime
from typing import Any, Optional
import uuid

from pydantic import BaseModel, EmailStr, Field


# ── Auth ──────────────────────────────────────────────────────────────────────
class PatientRegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=200)
    phone: Optional[str] = None
    preferred_language: str = "en"
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    state: Optional[str] = "West Bengal"
    district: Optional[str] = "South 24 Parganas"
    blood_group: Optional[str] = None
    blood_group_confirmed: bool = False
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None


class DoctorRegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=200)
    phone: Optional[str] = None
    preferred_language: str = "en"
    hospital_name: str = Field(min_length=2, max_length=200)
    state: Optional[str] = "West Bengal"
    district: Optional[str] = None
    medical_registration_number: str = Field(min_length=3, max_length=100)
    speciality: str = Field(min_length=2, max_length=120)


class OAuthExchangeRequest(BaseModel):
    supabase_access_token: str = Field(min_length=16, max_length=4096)
    intended_role: Optional[str] = Field(default=None, pattern="^(patient|doctor)$")
    preferred_language: str = "en"


class PatientOnboardingCompleteRequest(BaseModel):
    phone: str = Field(min_length=7, max_length=24)
    state: str = Field(min_length=2, max_length=100)
    district: str = Field(min_length=2, max_length=100)


class DemoLoginRequest(BaseModel):
    demo_role: str = Field(pattern="^(patient|doctor|admin)$")


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirm(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)


class PreferencesUpdate(BaseModel):
    preferred_language: str = Field(pattern="^(en|bn)$")


# ── Profiles ──────────────────────────────────────────────────────────────────
class PatientProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    blood_group_confirmed: Optional[bool] = None
    address: Optional[str] = None
    state: Optional[str] = None
    district: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    preferred_language: Optional[str] = None


class DoctorVerifyRequest(BaseModel):
    doctor_id: uuid.UUID
    status: str = Field(pattern="^(verified|rejected|pending|more_info_requested|suspended)$")
    notes: Optional[str] = None


# ── Consent ───────────────────────────────────────────────────────────────────
class ConsentRequestCreate(BaseModel):
    patient_id: uuid.UUID
    reason_for_access: str = Field(min_length=3, max_length=500)
    requested_categories: list[str] = Field(default_factory=lambda: ["all"])
    requested_duration_hours: int = Field(default=24, ge=1, le=168)


class ConsentApproveRequest(BaseModel):
    request_id: uuid.UUID
    allowed_categories: Optional[list[str]] = None
    duration_hours: Optional[int] = Field(default=None, ge=1, le=168)


class ConsentRejectRequest(BaseModel):
    request_id: uuid.UUID


class ConsentRevokeRequest(BaseModel):
    grant_id: uuid.UUID


class QrConsentCreateRequest(BaseModel):
    allowed_categories: list[str] = Field(default_factory=lambda: ["all"])
    duration_minutes: int = Field(default=30, ge=5, le=240)
    reason: str = "In-person QR consultation access"


class QrConsentClaimRequest(BaseModel):
    qr_token: str = Field(min_length=8)


# ── Medical Records ───────────────────────────────────────────────────────────
class MedicineInput(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    generic_name: Optional[str] = None
    dosage: Optional[str] = None
    frequency: Optional[str] = None
    duration: Optional[str] = None
    prescribed_date: Optional[date] = None
    status: str = "active"
    side_effects: Optional[str] = None
    patient_response: Optional[str] = None
    doctor_outcome: Optional[str] = None


class AllergyInput(BaseModel):
    allergen: str = Field(min_length=1, max_length=200)
    reaction: Optional[str] = None
    severity: str = "unknown"
    recorded_date: Optional[date] = None
    notes: Optional[str] = None


class InvestigationResultInput(BaseModel):
    parameter_name: str
    result_value: str
    unit: Optional[str] = None
    reference_range: Optional[str] = None
    abnormal_flag: Optional[str] = None


class InvestigationInput(BaseModel):
    test_name: str = Field(min_length=1, max_length=200)
    test_category: Optional[str] = None
    ordered_date: Optional[date] = None
    completed_date: Optional[date] = None
    hospital_or_lab: Optional[str] = None
    status: str = "completed"
    notes: Optional[str] = None
    results: list[InvestigationResultInput] = Field(default_factory=list)


class VisitCreateRequest(BaseModel):
    patient_id: Optional[uuid.UUID] = None
    hospital_name: str = Field(min_length=2, max_length=200)
    doctor_name: Optional[str] = None
    visit_date: date
    reason_for_visit: str = Field(min_length=2, max_length=1000)
    diagnosis: Optional[str] = None
    diagnosis_status: str = "active"
    clinical_notes: Optional[str] = None
    original_text: Optional[str] = None
    language: str = "en"
    source_type: str = "text"
    medicines: list[MedicineInput] = Field(default_factory=list)
    allergies: list[AllergyInput] = Field(default_factory=list)
    investigations: list[InvestigationInput] = Field(default_factory=list)
    followup_title: Optional[str] = None
    followup_due_date: Optional[date] = None
    followup_instructions: Optional[str] = None


class VisitUpdateRequest(BaseModel):
    clinical_notes: Optional[str] = None
    reason_for_visit: Optional[str] = None


class ParseTextRequest(BaseModel):
    text: str = Field(min_length=3, max_length=5000)
    language: str = "en"


class MedicineCreateRequest(MedicineInput):
    patient_id: Optional[uuid.UUID] = None
    consultation_id: Optional[uuid.UUID] = None
    hospital_name: Optional[str] = None
    prescribing_doctor: Optional[str] = None
    source_type: str = "text"


class MedicineStatusUpdateRequest(BaseModel):
    status: str = Field(pattern="^(active|discontinued_by_doctor|stopped_by_patient|patient_reported|unknown)$")
    dosage: Optional[str] = None
    reason: Optional[str] = None
    side_effects: Optional[str] = None
    patient_response: Optional[str] = None
    doctor_outcome: Optional[str] = None


class AllergyCreateRequest(AllergyInput):
    patient_id: Optional[uuid.UUID] = None
    source_type: str = "text"


class InvestigationCreateRequest(InvestigationInput):
    patient_id: Optional[uuid.UUID] = None
    consultation_id: Optional[uuid.UUID] = None
    source_type: str = "text"


class TreatmentOutcomeCreateRequest(BaseModel):
    patient_id: Optional[uuid.UUID] = None
    consultation_id: Optional[uuid.UUID] = None
    medicine_id: Optional[uuid.UUID] = None
    treatment_name: str = Field(min_length=1, max_length=200)
    outcome_status: str = Field(pattern="^(improved|no_change|worsened|adverse_reaction|unknown)$")
    side_effects: Optional[str] = None
    patient_feedback: Optional[str] = None
    doctor_notes: Optional[str] = None
    recorded_date: Optional[date] = None


class FollowupCreateRequest(BaseModel):
    patient_id: Optional[uuid.UUID] = None
    consultation_id: Optional[uuid.UUID] = None
    title: str = Field(min_length=2, max_length=255)
    due_date: date
    hospital_name: Optional[str] = None
    doctor_name: Optional[str] = None
    specialist_type: Optional[str] = None
    instructions: Optional[str] = None
    unresolved_questions: Optional[str] = None


class FollowupUpdateRequest(BaseModel):
    status: str = Field(pattern="^(pending|completed|cancelled)$")


# ── Clinical & Briefing ───────────────────────────────────────────────────────
class CheckAllergyRequest(BaseModel):
    patient_id: Optional[uuid.UUID] = None
    proposed_medicine: str = Field(min_length=1, max_length=200)


class CheckInvestigationRequest(BaseModel):
    patient_id: Optional[uuid.UUID] = None
    test_name: str = Field(min_length=1, max_length=200)
    lookback_days: Optional[int] = Field(default=None, ge=1, le=365)


class BriefingRequest(BaseModel):
    patient_id: Optional[uuid.UUID] = None
    reason_for_consultation: str = Field(min_length=3, max_length=1000)


# ── Geniffy Memory ────────────────────────────────────────────────────────────
class MemoryRecallRequest(BaseModel):
    patient_id: Optional[uuid.UUID] = None
    query: str = ""
    limit: int = Field(default=20, ge=1, le=100)


class MemoryCorrectRequest(BaseModel):
    patient_id: Optional[uuid.UUID] = None
    original_record_id: Optional[uuid.UUID] = None
    geniffy_memory_id: Optional[int] = None
    corrected_text: str = Field(min_length=3, max_length=2000)
    correction_reason: str = Field(min_length=3, max_length=500)


class ForgetMeRequest(BaseModel):
    confirmation_phrase: str = Field(min_length=3)


# ── Document & Audio Confirm ──────────────────────────────────────────────────
class DocumentExtractRequest(BaseModel):
    hint_text: Optional[str] = None


class DocumentConfirmRequest(BaseModel):
    hospital_name: str = Field(min_length=2, max_length=200)
    visit_date: date
    doctor_name: Optional[str] = None
    reason_for_visit: str = "Uploaded medical document confirmation"
    diagnosis: Optional[str] = None
    clinical_notes: Optional[str] = None
    medicines: list[MedicineInput] = Field(default_factory=list)
    allergies: list[AllergyInput] = Field(default_factory=list)
    investigations: list[InvestigationInput] = Field(default_factory=list)
    followup_title: Optional[str] = None
    followup_due_date: Optional[date] = None
    followup_instructions: Optional[str] = None


class AudioTranscribeRequest(BaseModel):
    audio_record_id: uuid.UUID
    provided_transcript: Optional[str] = None
    language: str = "bn"


class AudioConfirmRequest(BaseModel):
    audio_record_id: uuid.UUID
    edited_transcript: str = Field(min_length=2)
    hospital_name: str = "Patient Reported Visit"
    visit_date: date
    doctor_name: Optional[str] = None
    reason_for_visit: str = "Voice-recorded medical update"
    diagnosis: Optional[str] = None
    medicines: list[MedicineInput] = Field(default_factory=list)
    discontinued_medicine_name: Optional[str] = None
    allergies: list[AllergyInput] = Field(default_factory=list)


# ── Emergency Passport ────────────────────────────────────────────────────────
class EmergencyProfileUpdate(BaseModel):
    share_allergies: bool = True
    share_medicines: bool = True
    share_conditions: bool = True
    share_blood_group: bool = False
    share_emergency_contact: bool = True
    emergency_notes: Optional[str] = None
    is_active: bool = True
