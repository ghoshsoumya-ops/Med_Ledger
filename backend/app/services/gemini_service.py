"""Centralized Gemini API service using google-genai with honest fallback & error reporting."""
import json
import logging
from typing import Any, Optional

from app.core.config import get_settings

logger = logging.getLogger("medledger.gemini")

_FALLBACK_MODELS = ("gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-3.5-flash-lite")


def _get_client():
    settings = get_settings()
    key = settings.gemini_api_key_clean
    if not key:
        return None
    from google import genai
    return genai.Client(api_key=key)


def _candidate_models() -> list[str]:
    settings = get_settings()
    primary = (settings.GEMINI_MODEL or "gemini-3.1-flash-lite").strip()
    out = [primary]
    for m in _FALLBACK_MODELS:
        if m not in out:
            out.append(m)
    return out


def check_gemini_connection() -> dict[str, Any]:
    """Send a genuine lightweight request to Gemini to verify live API connectivity."""
    settings = get_settings()
    if not settings.is_gemini_live:
        return {
            "status": "Not Configured",
            "model": settings.GEMINI_MODEL,
            "detail": "GEMINI_API_KEY is not set.",
        }

    client = _get_client()
    last_error = ""
    for model_name in _candidate_models():
        try:
            resp = client.models.generate_content(model=model_name, contents="Reply with OK only.")
            text = (resp.text or "").strip()
            return {
                "status": "Connected",
                "model": model_name,
                "detail": f"Verified response ({text[:20]})",
            }
        except Exception as exc:
            last_error = f"{model_name}: {type(exc).__name__} {str(exc)[:140]}"
            logger.warning("Gemini probe failed for %s: %s", model_name, last_error)

    return {
        "status": "Error",
        "model": settings.GEMINI_MODEL,
        "detail": last_error or "Gemini request failed.",
    }


def extract_document_with_gemini(file_bytes: bytes, mime_type: str) -> tuple[Optional[dict[str, Any]], Optional[str]]:
    """Extract structured candidate medical fields from an image or PDF using Gemini."""
    client = _get_client()
    if client is None:
        return None, "GEMINI_API_KEY not configured"

    from google.genai import types

    prompt = (
        "Extract structured medical document fields as strict JSON with keys: "
        "hospital_name, visit_date (YYYY-MM-DD or null), doctor_name, diagnosis, "
        "medicines (list of {name, dosage, frequency, duration}), "
        "allergies (list of {allergen, reaction}), "
        "investigations (list of {test_name, result_value, unit, reference_range}), "
        "follow_up_instructions. Never invent missing values or dosages; use null or [] when absent."
    )
    last_err = None
    for model_name in _candidate_models():
        try:
            resp = client.models.generate_content(
                model=model_name,
                contents=[types.Part.from_bytes(data=file_bytes, mime_type=mime_type), prompt],
                config=types.GenerateContentConfig(response_mime_type="application/json"),
            )
            if resp.text:
                return json.loads(resp.text), None
        except Exception as exc:
            last_err = f"{model_name}: {exc}"
            logger.warning("Gemini document extraction failed on %s: %s", model_name, exc)
    return None, last_err


def transcribe_audio_with_gemini(audio_bytes: bytes, mime_type: str, language: str) -> tuple[Optional[dict[str, Any]], Optional[str]]:
    """Transcribe Bengali or English patient audio verbatim via Gemini without guessing unclear medicine names."""
    client = _get_client()
    if client is None:
        return None, "GEMINI_API_KEY not configured"

    from google.genai import types

    lang_name = "Bengali" if language == "bn" else "English"
    prompt = (
        f"Transcribe this {lang_name} patient medical voice note verbatim without translating or guessing "
        "unclear medicine names or dosages. Return strict JSON: "
        '{"transcript": "...", "confidence": 0.0, "unclear_parts": []}.'
    )
    last_err = None
    for model_name in _candidate_models():
        try:
            resp = client.models.generate_content(
                model=model_name,
                contents=[types.Part.from_bytes(data=audio_bytes, mime_type=mime_type), prompt],
                config=types.GenerateContentConfig(response_mime_type="application/json"),
            )
            if resp.text:
                return json.loads(resp.text), None
        except Exception as exc:
            last_err = f"{model_name}: {exc}"
            logger.warning("Gemini audio transcription failed on %s: %s", model_name, exc)
    return None, last_err


def parse_medical_text_with_gemini(text: str, language: str) -> tuple[Optional[dict[str, Any]], Optional[str]]:
    """Suggest structured medical fields from natural-language text (always marked ai_extracted_pending)."""
    client = _get_client()
    if client is None:
        return None, "GEMINI_API_KEY not configured"

    from google.genai import types

    prompt = (
        f"Parse this patient-entered {language} medical note into strict JSON with keys: "
        "hospital_name (string or null), visit_date (YYYY-MM-DD or null), doctor_name (string or null), "
        "diagnosis (string or null), medicines (list of {name, dosage, frequency, duration}), "
        "allergies (list of {allergen, reaction}), investigations (list of {test_name, result_value}), "
        "follow_up_instructions (string or null). Preserve medicine names and dosages verbatim. "
        f"Never invent missing facts.\n\nNote:\n{text}"
    )
    last_err = None
    for model_name in _candidate_models():
        try:
            resp = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(response_mime_type="application/json"),
            )
            if resp.text:
                return json.loads(resp.text), None
        except Exception as exc:
            last_err = f"{model_name}: {exc}"
            logger.warning("Gemini text parsing failed on %s: %s", model_name, exc)
    return None, last_err
