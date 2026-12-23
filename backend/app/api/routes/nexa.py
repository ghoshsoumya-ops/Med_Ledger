"""API routes for NEXA — MedLedger 2.0 AI Assistant."""
from __future__ import annotations

from datetime import date
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_access_token
from app.dependencies.auth import get_current_patient, get_current_user
from app.models import Consultation, PatientProfile, User
from app.services import gemini_service, memory, nexa_service, nexa_tts

router = APIRouter(prefix="/nexa", tags=["Nexa AI Assistant"])
optional_bearer = HTTPBearer(auto_error=False)


class NexaTTSRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2400)
    language: Optional[str] = Field(default=None, max_length=8)
    speed: float = Field(default=1.0, ge=0.75, le=1.4)


class NexaChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    current_page: str = Field(default="/", max_length=200)
    language: Optional[str] = Field(default=None, max_length=8)
    context_patient_id: Optional[uuid.UUID] = None


class NexaConfirmMemoryRequest(BaseModel):
    category: str = Field(default="visit", max_length=40)
    content: str = Field(min_length=2, max_length=2000)
    event_date: Optional[date] = None
    hospital_name: Optional[str] = Field(default=None, max_length=200)


def _get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(optional_bearer),
    db: Session = Depends(get_db),
) -> Optional[User]:
    if credentials is None or not credentials.credentials:
        return None
    payload = decode_access_token(credentials.credentials)
    if not payload or "sub" not in payload:
        return None
    try:
        user_id = uuid.UUID(str(payload["sub"]))
    except ValueError:
        return None
    return db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()


@router.get("/config")
def get_config(
    lang: str = Query(default="en", max_length=8),
    user: Optional[User] = Depends(_get_optional_user),
):
    return nexa_service.get_nexa_config(user, lang=lang)


@router.post("/public-chat")
def public_chat(
    payload: NexaChatRequest,
    db: Session = Depends(get_db),
):
    """Unauthenticated Nexa endpoint for landing/login/register pages. Never accesses private records."""
    return nexa_service.handle_nexa_message(
        db,
        message=payload.message,
        user=None,
        current_page=payload.current_page,
        language_hint=payload.language,
        context_patient_id=None,
    )


@router.post("/chat")
def authenticated_chat(
    payload: NexaChatRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Authenticated Nexa endpoint using trusted JWT session identity (never trusts frontend patient_id)."""
    return nexa_service.handle_nexa_message(
        db,
        message=payload.message,
        user=user,
        current_page=payload.current_page,
        language_hint=payload.language,
        context_patient_id=payload.context_patient_id if user.role == "doctor" else None,
    )


@router.post("/confirm-memory", status_code=status.HTTP_201_CREATED)
def confirm_save_memory(
    payload: NexaConfirmMemoryRequest,
    patient: PatientProfile = Depends(get_current_patient),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Explicit patient-confirmed write of a new patient-reported note into PostgreSQL + Geniffy Path 1."""
    ev_date = payload.event_date or date.today()
    hospital = (payload.hospital_name or "Patient Reported via Nexa").strip()
    visit = Consultation(
        patient_id=patient.id,
        hospital_name=hospital,
        visit_date=ev_date,
        reason_for_visit=payload.content.strip()[:240],
        clinical_notes=payload.content.strip(),
        original_text=payload.content.strip(),
        language=user.preferred_language if user.preferred_language in ("en", "bn") else "en",
        source_type="text",
        author_name=user.full_name,
        verification_status="patient_reported",
        created_by_user_id=user.id,
    )
    db.add(visit)
    db.flush()

    mem_res = memory.remember(
        db,
        patient_id=patient.id,
        category=payload.category if payload.category in ("visit", "allergy", "medicine", "investigation", "outcome", "followup") else "visit",
        content=payload.content.strip(),
        source_type="text",
        author_name=user.full_name,
        verification_status="patient_reported",
        event_date=ev_date.isoformat(),
        hospital_name=hospital,
        idempotency_key=f"nexa-confirm-{visit.id}",
        patient_name=user.full_name,
    )
    db.commit()
    return {
        "saved": True,
        "visit_id": str(visit.id),
        "verification_status": "patient_reported",
        "memory_sync": mem_res,
    }


@router.post("/transcribe")
def transcribe_voice_fallback(
    file: UploadFile = File(...),
    language: str = Form(default="en"),
    _user: Optional[User] = Depends(_get_optional_user),
):
    """Audio transcription fallback using existing Gemini integration for browsers without Web Speech API."""
    raw = file.file.read()
    if not raw:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Audio file is empty.")
    if len(raw) > 10 * 1024 * 1024:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Audio exceeds 10 MB limit.")

    mime = file.content_type or "audio/webm"
    lang = "bn" if language == "bn" else "en"
    parsed, err = gemini_service.transcribe_audio_with_gemini(raw, mime, lang)
    if not parsed:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=err or "Voice transcription is unavailable on this server. Please type your message.",
        )
    return {
        "transcript": str(parsed.get("transcript") or "").strip(),
        "confidence": float(parsed.get("confidence") or 0.75),
        "unclear_parts": parsed.get("unclear_parts") or [],
        "language": lang,
        "engine": "gemini_audio",
    }


@router.get("/voices")
async def list_nexa_voices():
    """Return verified Bengali & Indian English female neural voices available through Edge TTS."""
    try:
        return await nexa_tts.get_available_nexa_voices()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Unable to fetch Edge TTS voice list right now ({type(exc).__name__}).",
        )


@router.post("/tts")
async def synthesize_nexa_speech(
    payload: NexaTTSRequest,
):
    """Synthesize natural neural Bengali/English female speech in-memory (MP3) via Microsoft Edge TTS.

    Zero permanent storage of spoken medical text; never substitutes English for Bengali.
    """
    try:
        audio_bytes, meta_headers = await nexa_tts.synthesize_speech(
            payload.text,
            language=payload.language,
            speed=payload.speed,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Speech synthesis failed ({type(exc).__name__}). Text response remains available.",
        )

    return Response(
        content=audio_bytes,
        media_type="audio/mpeg",
        headers={
            **meta_headers,
            "Cache-Control": "no-store, max-age=0",
            "Access-Control-Expose-Headers": "X-Nexa-Voice, X-Nexa-Lang, X-Nexa-TTS-Ms",
        },
    )
