import re
import uuid
from datetime import date
from pathlib import Path
from typing import Any, Optional

from fastapi import HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import AudioRecord
from app.services import gemini_service, supabase_service

ALLOWED_AUDIO_EXTENSIONS = {".webm", ".wav", ".mp3", ".m4a", ".ogg"}


def validate_and_store_audio(
    db: Session,
    *,
    patient_id: uuid.UUID,
    file: UploadFile,
    language: str = "bn",
    duration_seconds: Optional[float] = None,
) -> AudioRecord:
    settings = get_settings()
    filename = Path(file.filename or "recording.webm").name
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_AUDIO_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported audio format '{ext}'. Allowed: WEBM, WAV, MP3, M4A, OGG.",
        )

    raw_bytes = file.file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded audio file is empty.")
    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Audio file exceeds {settings.MAX_UPLOAD_SIZE_MB} MB limit.",
        )

    rec_id = uuid.uuid4()
    safe_name = f"{rec_id}_{re.sub(r'[^A-Za-z0-9._-]', '_', filename)}"
    mime_resolved = file.content_type or "audio/webm"

    storage_backend = "local"
    storage_path = ""
    if settings.is_production and not settings.is_supabase_storage_live:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Private Supabase Storage (SUPABASE_URL and SUPABASE_SECRET_KEY) is required in production.",
        )

    if settings.is_supabase_storage_live:
        object_key = f"audio/{patient_id}/{safe_name}"
        uploaded_key = supabase_service.upload_private_file(object_key, raw_bytes, mime_resolved)
        if uploaded_key:
            storage_backend = "supabase"
            storage_path = uploaded_key
        elif settings.is_production:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Failed to store audio recording in private Supabase Storage.",
            )

    if storage_backend == "local":
        patient_dir = Path(settings.LOCAL_STORAGE_DIR) / "audio" / str(patient_id)
        patient_dir.mkdir(parents=True, exist_ok=True)
        dest = patient_dir / safe_name
        dest.write_bytes(raw_bytes)
        storage_path = str(dest)

    record = AudioRecord(
        id=rec_id,
        patient_id=patient_id,
        file_name=filename,
        mime_type=mime_resolved,
        file_size_bytes=len(raw_bytes),
        duration_seconds=duration_seconds,
        storage_path=storage_path,
        storage_backend=storage_backend,
        language=language if language in ("en", "bn") else "bn",
        verification_status="ai_extracted_pending",
    )
    db.add(record)
    db.flush()
    return record


def _read_audio_bytes(audio_record: AudioRecord) -> Optional[bytes]:
    if audio_record.storage_backend == "supabase":
        data = supabase_service.download_private_file(audio_record.storage_path)
        if data is not None:
            return data
    p = Path(audio_record.storage_path)
    if p.exists():
        return p.read_bytes()
    return None


def transcribe_and_extract(
    db: Session,
    *,
    audio_record: AudioRecord,
    provided_transcript: Optional[str] = None,
    language: Optional[str] = None,
) -> AudioRecord:
    """Transcribe audio (via Gemini when configured, or browser/manual transcript) and extract candidate events."""
    settings = get_settings()
    lang = language or audio_record.language or "bn"
    transcript = (provided_transcript or "").strip()
    confidence = 0.85 if transcript else 0.0
    engine = "browser_or_user_transcript" if transcript else "manual_transcript_required"
    gemini_error: Optional[str] = None

    audio_bytes = _read_audio_bytes(audio_record)
    if not transcript and settings.is_gemini_live and audio_bytes:
        parsed, err = gemini_service.transcribe_audio_with_gemini(audio_bytes, audio_record.mime_type, lang)
        if parsed:
            transcript = str(parsed.get("transcript") or "").strip()
            confidence = float(parsed.get("confidence") or 0.75)
            engine = "gemini_audio"
        else:
            gemini_error = err

    extracted = extract_events_from_transcript(transcript, lang)
    if gemini_error:
        extracted["gemini_error"] = gemini_error

    audio_record.language = lang
    audio_record.transcript_text = transcript or None
    audio_record.transcript_confidence = confidence
    audio_record.transcription_engine = engine
    audio_record.extracted_json = extracted
    audio_record.verification_status = "ai_extracted_pending"
    db.add(audio_record)
    db.flush()
    return audio_record


def extract_events_from_transcript(transcript: str, language: str = "bn") -> dict[str, Any]:
    """Extract candidate medical events without guessing unclear medicine names or dosages."""
    text = (transcript or "").strip()
    if not text:
        return {
            "visit_summary": None,
            "medicine_changes": [],
            "symptoms": [],
            "allergies": [],
            "needs_manual_review": True,
            "low_confidence_warning": True,
            "note": "No transcript captured. Please type or edit the transcript before confirming.",
        }

    lower = text.lower()
    medicine_changes: list[dict[str, Any]] = []
    if any(k in text for k in ["বন্ধ", "আগের ওষুধ", "নতুন ওষুধ"]) or any(
        k in lower for k in ["stopped", "discontinued", "new medicine", "prescribed"]
    ):
        medicine_changes.append(
            {
                "action": "medicine_change_reported",
                "detail": "Patient reported starting a new medicine or stopping a previous medicine (medicine name not automatically guessed).",
                "medicine_name": None,
                "dosage": None,
                "needs_user_specification": True,
            }
        )

    hospital_mentioned = None
    if "হাসপাতাল" in text or "hospital" in lower:
        hospital_mentioned = "Hospital visit mentioned (please specify hospital name)"

    return {
        "language": language,
        "visit_date": date.today().isoformat(),
        "hospital_hint": hospital_mentioned,
        "visit_summary": text,
        "medicine_changes": medicine_changes,
        "symptoms": [],
        "allergies": [],
        "needs_manual_review": True,
        "low_confidence_warning": False,
        "verification_status": "ai_extracted_pending",
    }
