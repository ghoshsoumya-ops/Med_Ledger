"""Microsoft Edge Neural TTS service for Nexa (Bengali & English female voices).

Design principles:
- Zero paid API keys; uses edge-tts over HTTPS in-memory only (no permanent disk storage of private speech).
- Strict Bengali Unicode preservation: never transliterates Bengali and NEVER silently substitutes English for Bengali.
- Clean punctuation & markdown stripping so symbols like ** or URLs are never spoken aloud.
- Safe rate mapping (0.85x - 1.35x) and capped text length for predictable low-latency synthesis.
"""
from __future__ import annotations

import logging
import re
import time
from typing import Any, Optional

import edge_tts

logger = logging.getLogger("medledger.nexa.tts")

# Default verified neural female voices (checked live against edge_tts.list_voices())
BENGALI_PRIMARY_VOICE = "bn-IN-TanishaaNeural"
BENGALI_FALLBACK_VOICES = ("bn-BD-NabanitaNeural",)

ENGLISH_PRIMARY_VOICE = "en-IN-NeerjaNeural"
ENGLISH_FALLBACK_VOICES = ("en-IN-NeerjaExpressiveNeural",)

MAX_TTS_CHARS = 1600
_cached_voices: dict[str, Any] = {"loaded_at": 0.0, "bn": [], "en_in": []}


def _contains_bengali(text: str) -> bool:
    return any("\u0980" <= ch <= "\u09ff" for ch in (text or ""))


def resolve_tts_language(text: str, language_hint: Optional[str] = None) -> str:
    if _contains_bengali(text):
        return "bn"
    return "bn" if (language_hint or "").lower().startswith("bn") else "en"


def rate_from_speed(speed: float) -> str:
    """Convert numeric playback speed (0.75..1.4) to Edge TTS percentage offset string."""
    clamped = max(0.75, min(float(speed or 1.0), 1.4))
    pct = int(round((clamped - 1.0) * 100))
    return f"+{pct}%" if pct >= 0 else f"{pct}%"


def sanitize_text_for_speech(raw_text: str, lang: str = "en") -> str:
    """Strip markdown/UI syntax while preserving Bengali Unicode, numbers, dosages, and natural pauses."""
    text = raw_text or ""
    if not text.strip():
        return ""

    # Remove URLs and markdown link wrappers while keeping link text
    text = re.sub(r"\[([^\]]+)\]\(https?://[^\)]+\)", r"\1", text)
    text = re.sub(r"https?://\S+", "", text)

    # Remove code fences / inline backticks
    text = re.sub(r"```.*?```", " ", text, flags=re.DOTALL)
    text = text.replace("`", "")

    # Strip bold/italic/heading markers without touching Bengali Unicode combining characters
    text = re.sub(r"(?m)^\s{0,3}#{1,6}\s*", "", text)
    text = text.replace("**", "").replace("__", "")
    text = re.sub(r"(?<!\w)\*(?!\s)", "", text)
    text = re.sub(r"(?<!\s)\*(?!\w)", "", text)

    # Convert markdown table separators and row pipes into natural pauses
    text = re.sub(r"(?m)^\s*\|?[\s:\-]+\|[\s:\-\|]*$", "", text)
    text = re.sub(r"\s*\|\s*", ", ", text)

    # Replace bullet markers and arrows with natural speech wording
    text = re.sub(r"(?m)^\s*[\-•·]\s+", "", text)
    text = text.replace("->", " to " if lang == "en" else " থেকে ")
    text = text.replace("→", " to " if lang == "en" else " থেকে ")
    text = text.replace("↑", " increased " if lang == "en" else " বেড়েছে ")
    text = text.replace("↓", " decreased " if lang == "en" else " কমেছে ")
    text = text.replace("•", ", ")

    # Normalize line breaks to gentle sentence pauses
    lines = [ln.strip(" ,;") for ln in text.splitlines() if ln.strip(" ,;")]
    pause_sep = "। " if lang == "bn" else ". "
    joined_lines: list[str] = []
    for ln in lines:
        if ln.endswith((".", "!", "?", "।", ":", ";", ",")):
            joined_lines.append(ln)
        else:
            joined_lines.append(ln + pause_sep.rstrip())
    text = " ".join(joined_lines)

    # Clean repeated punctuation while keeping Bengali danda '।' intact
    text = re.sub(r"([।.!?])\s*[।.!?]+", r"\1", text)
    text = re.sub(r",{2,}", ",", text)
    text = re.sub(r"\s+", " ", text).strip()

    # Truncate cleanly on a word/sentence boundary without splitting Bengali combining marks
    if len(text) > MAX_TTS_CHARS:
        cut = text[:MAX_TTS_CHARS]
        for delim in ("।", ". ", "! ", "? ", ", ", " "):
            idx = cut.rfind(delim)
            if idx > MAX_TTS_CHARS // 2:
                cut = cut[: idx + (1 if delim in ("।",) else 0)].strip()
                break
        text = cut

    return text


async def get_available_nexa_voices(*, refresh: bool = False) -> dict[str, Any]:
    """Return verified Bengali & Indian English female neural voices from edge-tts."""
    now = time.time()
    if not refresh and _cached_voices["loaded_at"] and (now - _cached_voices["loaded_at"] < 3600):
        return {
            "bn_primary": _pick_voice(_cached_voices["bn"], BENGALI_PRIMARY_VOICE, BENGALI_FALLBACK_VOICES),
            "en_primary": _pick_voice(_cached_voices["en_in"], ENGLISH_PRIMARY_VOICE, ENGLISH_FALLBACK_VOICES),
            "bn_voices": _cached_voices["bn"],
            "en_in_voices": _cached_voices["en_in"],
            "cached": True,
        }

    voices = await edge_tts.list_voices()
    bn_female = [
        {"short_name": v["ShortName"], "gender": v.get("Gender"), "locale": v.get("Locale")}
        for v in voices
        if str(v.get("Locale", "")).startswith("bn") and v.get("Gender") == "Female"
    ]
    en_female = [
        {"short_name": v["ShortName"], "gender": v.get("Gender"), "locale": v.get("Locale")}
        for v in voices
        if str(v.get("Locale", "")) == "en-IN" and v.get("Gender") == "Female"
    ]
    _cached_voices["loaded_at"] = now
    _cached_voices["bn"] = bn_female
    _cached_voices["en_in"] = en_female

    return {
        "bn_primary": _pick_voice(bn_female, BENGALI_PRIMARY_VOICE, BENGALI_FALLBACK_VOICES),
        "en_primary": _pick_voice(en_female, ENGLISH_PRIMARY_VOICE, ENGLISH_FALLBACK_VOICES),
        "bn_voices": bn_female,
        "en_in_voices": en_female,
        "cached": False,
    }


def _pick_voice(candidates: list[dict[str, Any]], primary: str, fallbacks: tuple[str, ...]) -> Optional[str]:
    names = {c.get("short_name") for c in candidates}
    if primary in names:
        return primary
    for fb in fallbacks:
        if fb in names:
            return fb
    return candidates[0]["short_name"] if candidates else None


async def synthesize_speech(
    text: str,
    *,
    language: Optional[str] = None,
    speed: float = 1.0,
) -> tuple[bytes, dict[str, str]]:
    """Synthesize natural neural female speech in-memory (MP3 bytes).

    Never silently substitutes English for Bengali.
    """
    t0 = time.perf_counter()
    lang = resolve_tts_language(text, language)
    clean_text = sanitize_text_for_speech(text, lang=lang)
    if not clean_text:
        raise ValueError("No speakable text provided.")

    rate = rate_from_speed(speed)
    if lang == "bn":
        # Strict Bengali voice candidates ONLY — never fall back to English!
        voice_candidates = [BENGALI_PRIMARY_VOICE, *BENGALI_FALLBACK_VOICES]
    else:
        voice_candidates = [ENGLISH_PRIMARY_VOICE, *ENGLISH_FALLBACK_VOICES]

    last_exc: Optional[Exception] = None
    for voice in voice_candidates:
        try:
            comm = edge_tts.Communicate(text=clean_text, voice=voice, rate=rate)
            buf = bytearray()
            async for chunk in comm.stream():
                if chunk.get("type") == "audio":
                    buf.extend(chunk["data"])
            if buf:
                elapsed_ms = (time.perf_counter() - t0) * 1000
                return bytes(buf), {
                    "X-Nexa-Voice": voice,
                    "X-Nexa-Lang": lang,
                    "X-Nexa-TTS-Ms": f"{elapsed_ms:.1f}",
                }
        except Exception as exc:
            last_exc = exc
            logger.warning("Edge TTS voice %s failed for lang=%s: %s", voice, lang, exc)

    if lang == "bn":
        raise RuntimeError(
            "Bengali neural voice (bn-IN-TanishaaNeural) is temporarily unavailable. "
            "No English voice was substituted."
        ) from last_exc
    raise RuntimeError("English neural voice is temporarily unavailable.") from last_exc
