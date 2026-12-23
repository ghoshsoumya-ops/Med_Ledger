"""NEXA — MedLedger 2.0 AI Assistant Orchestration Service.

Handles:
- Identity, bilingual welcome messages & urgent symptom safety guardrails.
- Structured intent understanding (Gemini + deterministic bilingual EN/BN fallback).
- Precision, patient-isolated retrieval from PostgreSQL/Supabase + Geniffy Path 1 memory.
- Explicit source verification labeling & conflict surfacing.
- External general medical information search via free NIH/FDA/PubMed APIs (strictly separated).
- Predefined, validated navigation/filter/prefill actions (no arbitrary JS/SQL; confirmation required for writes).
"""
from __future__ import annotations

import json
import logging
import re
import uuid
from datetime import date, datetime, timezone
from typing import Any, Optional

from sqlalchemy.orm import Session

from app.models import (
    Allergy,
    ConsentGrant,
    Consultation,
    Diagnosis,
    DoctorProfile,
    Document,
    DocumentExtraction,
    Followup,
    Investigation,
    MedicationEvent,
    Medicine,
    PatientProfile,
    TreatmentOutcome,
    User,
)
from app.services import gemini_service, medical_search, memory
from app.services.audit import log_access

logger = logging.getLogger("medledger.nexa")

NEXA_NAME = "Nexa"

WELCOME_MESSAGES = {
    "en": (
        "Hi! I'm Nexa, your MedLedger AI assistant. I can help you find your medical records, "
        "understand your health history, locate reports and assist you throughout MedLedger. "
        "How can I help you today?"
    ),
    "bn": (
        "নমস্কার! আমি নেক্সা (Nexa), আপনার MedLedger এআই সহকারী। আমি আপনার মেডিকেল রেকর্ড খুঁজতে, "
        "স্বাস্থ্য ইতিহাস বুঝতে, রিপোর্ট খুঁজে পেতে এবং MedLedger-এর বিভিন্ন কাজে সাহায্য করতে পারি। "
        "আজ আপনাকে কীভাবে সাহায্য করতে পারি?"
    ),
}

PUBLIC_WELCOME_MESSAGES = {
    "en": (
        "Hi! I'm Nexa, the MedLedger AI assistant. I can explain how MedLedger works, guide you "
        "to login or registration, and look up general medical information from trusted public health sources. "
        "Sign in to search your personal medical records."
    ),
    "bn": (
        "নমস্কার! আমি নেক্সা (Nexa), MedLedger এআই সহকারী। আমি MedLedger কীভাবে কাজ করে তা বোঝাতে, "
        "লগইন বা রেজিস্ট্রেশনে সাহায্য করতে এবং বিশ্বস্ত উৎস থেকে সাধারণ চিকিৎসা তথ্য খুঁজতে পারি। "
        "ব্যক্তিগত মেডিকেল রেকর্ড খুঁজতে অনুগ্রহ করে সাইন ইন করুন।"
    ),
}

ALLOWED_ROUTES = {
    "/",
    "/about",
    "/how-it-works",
    "/security",
    "/login/patient",
    "/login/doctor",
    "/register/patient",
    "/register/doctor",
    "/patient",
    "/patient/add-record",
    "/patient/add-record/photo",
    "/patient/add-record/audio",
    "/patient/history",
    "/patient/journey",
    "/patient/medicines",
    "/patient/allergies",
    "/patient/investigations",
    "/patient/outcomes",
    "/patient/followups",
    "/patient/documents",
    "/patient/consent",
    "/patient/memory",
    "/patient/passport",
    "/patient/access-history",
    "/patient/settings",
    "/doctor",
    "/doctor/search",
    "/doctor/consent-requests",
    "/doctor/access-history",
    "/doctor/profile",
    "/admin",
    "/admin/doctors",
    "/admin/audit",
    "/admin/demo",
}

EMERGENCY_KEYWORDS = (
    "chest pain",
    "can't breathe",
    "cannot breathe",
    "trouble breathing",
    "shortness of breath",
    "stroke",
    "unconscious",
    "severe bleeding",
    "heart attack",
    "suicidal",
    "seizure",
    "anaphylaxis",
    "swelling of throat",
    "বুকে ব্যথা",
    "শ্বাসকষ্ট",
    "অজ্ঞান",
    "অতিরিক্ত রক্তপাত",
    "স্ট্রোক",
    "হার্ট অ্যাটাক",
)

# Bilingual semantic expansion groups for precise clinical record filtering
SYNONYM_GROUPS: dict[str, tuple[str, ...]] = {
    "orthopedic_knee": (
        "knee", "orthopedic", "orthopaedic", "ortho", "joint", "bone", "fracture",
        "ligament", "acl", "meniscus", "cartilage", "arthritis", "patella", "femur", "tibia",
        "হাঁটু", "হাঁটুর", "অর্থোপেডিক", "হাড়", "হাড়ের", "জয়েন্ট", "ভাঙা",
    ),
    "imaging": (
        "x-ray", "xray", "x ray", "mri", "ct", "ct scan", "ultrasound", "usg", "scan", "radiology",
        "এক্স-রে", "এক্সরে", "এমআরআই", "সিটি স্ক্যান", "আল্ট্রাসাউন্ড",
    ),
    "blood_lab": (
        "blood", "cbc", "hemoglobin", "hb", "wbc", "platelet", "hba1c", "glucose", "sugar",
        "lipid", "cholesterol", "thyroid", "tsh", "creatinine", "urea", "lft", "rft", "kft",
        "esr", "crp",
        "রক্ত", "রক্তের", "ব্লাড", "হিমোগ্লোবিন", "সুগার",
    ),
    "mri_only": ("mri", "magnetic resonance", "এমআরআই"),
    "ct_only": ("ct scan", "computed tomography", "সিটি স্ক্যান"),
    "xray_only": ("x-ray", "xray", "x ray", "radiograph", "এক্স-রে", "এক্সরে"),
    "usg_only": ("ultrasound", "usg", "sonography", "আল্ট্রাসাউন্ড"),
    "fever_infection": (
        "fever", "cough", "cold", "viral", "infection", "temperature", "pyrexia", "flu",
        "জ্বর", "কাশি", "সর্দি", "সংক্রমণ",
    ),
    "gastro": (
        "endoscopy", "stomach", "gastric", "abdomen", "ulcer", "acid", "gerd", "nausea", "diarrhea",
        "পেট", "গ্যাস্ট্রিক", "এন্ডোস্কোপি", "বমি",
    ),
    "cardiac": (
        "heart", "cardiac", "cardiology", "ecg", "echo", "bp", "blood pressure", "hypertension",
        "হার্ট", "হৃদযন্ত্র", "রক্তচাপ", "ইসিজি",
    ),
}

# Stopwords excluded from loose keyword scoring
STOPWORDS = {
    "i", "me", "my", "mine", "the", "a", "an", "is", "are", "was", "were", "in", "on", "at", "to",
    "for", "of", "and", "or", "with", "from", "show", "find", "get", "take", "open", "go", "what",
    "which", "where", "when", "please", "can", "you", "help", "tell", "about", "am", "visiting",
    "doctor", "hospital", "medical", "record", "records", "related", "previous", "past", "last",
    "latest", "recent", "history", "prescribed", "prescribe", "ordered", "done", "taken",
    "আমার", "আমাকে", "দেখাও", "খুঁজে", "দাও", "নিয়ে", "যাও", "আগের", "আমার শেষ", "আমার আগের", "আমার রেকর্ডে", "আমার আসন্ন",
    "শেষ", "সর্বশেষ", "রিপোর্ট", "রিপোর্টটা", "সমস্যার", "কি", "কী", "করে", "হয়েছিল",
}

BENGALI_TO_ENGLISH_TOPIC = {
    "এমআরআই": "MRI",
    "সিটি স্ক্যান": "CT scan",
    "এক্স-রে": "X-ray",
    "এক্সরে": "X-ray",
    "হাঁটু": "knee",
    "হাঁটুর": "knee",
    "অর্থোপেডিক": "orthopedic",
    "রক্ত": "blood test",
    "হিমোগ্লোবিন": "hemoglobin",
    "ডায়াবেটিস": "diabetes",
    "জ্বর": "fever",
    "অ্যালার্জি": "allergy",
    "ওষুধ": "medicine",
    "প্রেসক্রিপশন": "prescription",
}


def detect_language(text: str, fallback: str = "en") -> str:
    if any("\u0980" <= ch <= "\u09ff" for ch in (text or "")):
        return "bn"
    return "bn" if fallback == "bn" else "en"


def _is_emergency_query(text: str) -> bool:
    low = (text or "").lower()
    return any(kw in low for kw in EMERGENCY_KEYWORDS)


def _quick_actions_for_role(role: Optional[str], lang: str = "en") -> list[dict[str, str]]:
    if role == "patient":
        if lang == "bn":
            return [
                {"id": "last_rx", "label": "শেষ প্রেসক্রিপশন খুঁজুন", "query": "আমার শেষ হাসপাতাল ভিজিটের প্রেসক্রিপশন ও ওষুধ দেখাও।"},
                {"id": "history", "label": "মেডিকেল ইতিহাস", "query": "আমার মেডিকেল ইতিহাস দেখাও।"},
                {"id": "latest_lab", "label": "সর্বশেষ রক্তের রিপোর্ট", "query": "আমার সর্বশেষ রক্তের রিপোর্ট দেখাও।"},
                {"id": "allergies", "label": "অ্যালার্জির তালিকা", "query": "আমার রেকর্ডে কী কী অ্যালার্জি আছে?"},
                {"id": "followups", "label": "আসন্ন ফলো-আপ", "query": "আমার আসন্ন ফলো-আপগুলো দেখাও।"},
                {"id": "ortho", "label": "হাঁটু ও অর্থোপেডিক রেকর্ড", "query": "আমার আগের হাঁটুর সমস্যার ও অর্থোপেডিক রেকর্ড দেখাও।"},
                {"id": "add_record", "label": "নতুন রেকর্ড যোগ করুন", "query": "আমাকে একটি নতুন মেডিকেল রেকর্ড যোগ করতে সাহায্য করো।"},
            ]
        return [
            {"id": "last_rx", "label": "Find My Last Prescription", "query": "Show me the medicine prescribed during my last hospital visit."},
            {"id": "history", "label": "Search My Medical History", "query": "Show my medical history."},
            {"id": "latest_lab", "label": "Show My Latest Lab Report", "query": "Find my latest blood report."},
            {"id": "allergies", "label": "Find My Allergy History", "query": "What allergies are recorded in my history?"},
            {"id": "followups", "label": "Show My Upcoming Follow-ups", "query": "Show my upcoming follow-ups."},
            {"id": "ortho", "label": "Search My Orthopedic Records", "query": "I'm visiting an orthopedic doctor. Find my previous knee-related records."},
            {"id": "add_record", "label": "Help Me Add a Medical Record", "query": "Help me add a new prescription."},
        ]

    if role == "doctor":
        return [
            {"id": "doc_search", "label": "Search Consented Patients", "query": "Take me to patient search."},
            {"id": "doc_consent", "label": "Consent Requests", "query": "Open consent requests."},
            {"id": "ext_mri", "label": "What is CT vs MRI?", "query": "What is the difference between CT and MRI?"},
            {"id": "ext_hba1c", "label": "What does HbA1c measure?", "query": "What does HbA1c measure?"},
        ]

    if role == "admin":
        return [
            {"id": "adm_verify", "label": "Doctor Verification", "query": "Open doctor verification."},
            {"id": "adm_audit", "label": "Access Audit Logs", "query": "Open access audit logs."},
            {"id": "adm_health", "label": "System & Integration Health", "query": "Open system health dashboard."},
        ]

    # Public / unauthenticated visitors
    if lang == "bn":
        return [
            {"id": "pub_how", "label": "MedLedger কীভাবে কাজ করে?", "query": "MedLedger কীভাবে কাজ করে?"},
            {"id": "pub_login", "label": "লগইন করতে সাহায্য", "query": "আমাকে লগইন করতে সাহায্য করো।"},
            {"id": "pub_mri", "label": "MRI কী?", "query": "What is an MRI?"},
            {"id": "pub_hba1c", "label": "HbA1c কী মাপে?", "query": "What does HbA1c measure?"},
        ]
    return [
        {"id": "pub_how", "label": "How does MedLedger work?", "query": "How does MedLedger work?"},
        {"id": "pub_login", "label": "Help me log in", "query": "Help me log in."},
        {"id": "pub_mri", "label": "What is an MRI?", "query": "What is an MRI?"},
        {"id": "pub_hba1c", "label": "What does HbA1c measure?", "query": "What does HbA1c measure?"},
    ]


def get_nexa_config(user: Optional[User] = None, lang: str = "en") -> dict[str, Any]:
    effective_lang = "bn" if lang == "bn" else "en"
    role = user.role if user else None
    welcome = WELCOME_MESSAGES[effective_lang] if user else PUBLIC_WELCOME_MESSAGES[effective_lang]
    return {
        "name": NEXA_NAME,
        "platform": "MedLedger",
        "language": effective_lang,
        "role": role,
        "authenticated": bool(user),
        "welcome_message": welcome,
        "disclaimer": (
            "Nexa is an AI assistant, not a doctor. It cannot diagnose, prescribe, or change medications."
            if effective_lang == "en"
            else "নেক্সা একটি এআই সহকারী, ডাক্তার নয়। এটি রোগ নির্ণয়, ওষুধ নির্ধারণ বা ডোজ পরিবর্তন করতে পারে না।"
        ),
        "quick_actions": _quick_actions_for_role(role, effective_lang),
        "external_search_provider": medical_search.get_search_provider().name,
        "gemini_live": gemini_service._get_client() is not None,
    }


def _extract_tokens(text: str) -> list[str]:
    cleaned = re.sub(r"[^\w\u0980-\u09ff\-]+", " ", (text or "").lower())
    out: list[str] = []
    for tok in cleaned.split():
        if len(tok) >= 2 and tok not in STOPWORDS and tok not in out:
            out.append(tok)
    return out


def _translate_topic_for_external_search(query: str) -> str:
    """Convert common Bengali medical terms to English search terms for NIH/FDA public APIs."""
    text = query
    for bn, en in BENGALI_TO_ENGLISH_TOPIC.items():
        text = text.replace(bn, f" {en} ")
    # Remove conversational boilerplate to leave clean medical concept
    text = re.sub(
        r"\b(what is an?|what is|what does|difference between|generally used for|used for|tell me about|"
        r"explain|define|measure|common types of|and was it prescribed to me|was it prescribed to me|"
        r"was this prescribed|is this in my records|my|me|to me|in my history|please)\b",
        " ",
        text,
        flags=re.IGNORECASE,
    )
    text = re.sub(r"[^\x00-\x7F]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _parse_intent_with_gemini(query: str, current_page: str, role: str) -> Optional[dict[str, Any]]:
    client = gemini_service._get_client()
    if client is None:
        return None
    from google.genai import types

    prompt = f"""You are Nexa's intent planner for MedLedger (role={role}, current_page={current_page}).
Classify the user's message strictly as JSON with these keys:
- intent: one of ["personal_records", "external_medical", "mixed_medical", "navigate", "add_record_assist", "login_assist", "platform_help", "save_memory_request"]
- categories: subset of ["visit", "diagnosis", "medicine", "allergy", "investigation", "outcome", "followup", "document"]
- topic_keywords: array of short clinical search keywords (include English translation if query is Bengali, e.g. "হাঁটু" -> ["knee", "orthopedic", "x-ray"])
- latest_only: boolean (true if user asks for latest/last/most recent single report or prescription)
- external_query: string or null (general medical topic ONLY, zero personal details; e.g. "MRI", "HbA1c", "Azithromycin")
- is_drug_query: boolean
- target_route: string or null (only from safe MedLedger routes like "/patient/investigations", "/patient/journey", "/patient/medicines", "/patient/allergies", "/patient/documents", "/patient/followups", "/patient/consent", "/patient/memory", "/patient/passport", "/patient/settings", "/patient/add-record", "/login/patient", "/login/doctor", "/doctor/search", "/doctor/consent-requests", "/admin/doctors", "/admin/audit", "/admin/demo")
- prefill: object or null (only if add_record_assist, keys: hospital_name, doctor_name, visit_date, diagnosis, medicine_name, dosage, frequency, allergy_name, test_name, notes)
- save_memory_text: string or null (only if user explicitly asks to remember/save a new personal health update)

Rules:
- "Was MRI prescribed to me?" -> intent="personal_records", categories=["investigation", "visit", "document"], topic_keywords=["mri"]
- "What is an MRI?" -> intent="external_medical", external_query="MRI"
- "What is Azithromycin used for and was it prescribed to me?" -> intent="mixed_medical", categories=["medicine"], topic_keywords=["azithromycin"], external_query="Azithromycin", is_drug_query=true
- "I'm visiting an orthopedic doctor. Find my previous knee-related records." -> intent="personal_records", topic_keywords=["knee", "orthopedic", "x-ray", "mri", "joint"]
- "Take me to my lab reports." -> intent="navigate", target_route="/patient/investigations"
- "Help me add a new medicine Paracetamol 500mg" -> intent="add_record_assist", target_route="/patient/add-record", prefill={{"medicine_name":"Paracetamol","dosage":"500mg"}}
- Never invent diagnoses or personal data.

User message: {query}"""

    for model_name in gemini_service._candidate_models():
        try:
            resp = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(response_mime_type="application/json"),
            )
            if resp.text:
                parsed = json.loads(resp.text)
                if isinstance(parsed, dict) and parsed.get("intent"):
                    return parsed
        except Exception as exc:
            logger.warning("Nexa Gemini intent planning failed on %s: %s", model_name, exc)
    return None


def _heuristic_intent(query: str, current_page: str, role: str) -> dict[str, Any]:
    low = (query or "").lower()
    raw = query or ""

    has_personal_cue = any(
        k in low
        for k in (
            "my ", "to me", "for me", "did i", "was i", "have i", "prescribed to me",
            "recorded in my", "my history", "my records", "last visit", "latest ",
            "আমার", "আমাকে", "আমার শেষ", "আমার আগের", "আমার রেকর্ডে", "আমার আসন্ন",
        )
    )
    has_general_cue = any(
        k in low
        for k in (
            "what is ", "what are ", "what does ", "difference between", "generally used for",
            "used for", "how does mri", "what is an ", "common types of", "define ", "explain ",
            "কী?", "কি?", "কাকে বলে", "কী মাপে", "পার্থক্য",
        )
    )
    is_drug_query = any(
        k in low for k in ("medicine", "drug", "tablet", "capsule", "mg", "antibiotic", "paracetamol", "azithromycin", "amoxicillin", "metformin", "ওষুধ")
    )

    # Save to memory explicitly requested
    if any(k in low for k in ("remember that", "save this to my memory", "save to memory", "মনে রেখো", "মেমরিতে সেভ")):
        return {
            "intent": "save_memory_request",
            "categories": [],
            "topic_keywords": [],
            "latest_only": False,
            "external_query": None,
            "is_drug_query": False,
            "target_route": None,
            "prefill": None,
            "save_memory_text": raw.strip(),
        }

    # Login / registration help
    if any(k in low for k in ("log in", "login", "sign in", "register", "sign up", "লগইন", "রেজিস্ট্রেশন")):
        route = "/login/doctor" if "doctor" in low or "ডাক্তার" in low else "/register/patient" if "register" in low or "sign up" in low else "/login/patient"
        return {
            "intent": "login_assist",
            "categories": [],
            "topic_keywords": [],
            "latest_only": False,
            "external_query": None,
            "is_drug_query": False,
            "target_route": route,
            "prefill": None,
        }

    # Add record / medicine / prescription assistance
    if any(k in low for k in ("help me add", "add a new", "add medicine", "add prescription", "upload a ", "নতুন মেডিকেল রেকর্ড যোগ", "নতুন ওষুধ যোগ", "নতুন প্রেসক্রিপশন")):
        route = "/patient/add-record/photo" if any(k in low for k in ("upload", "photo", "pdf", "image", "ছবি")) else "/patient/add-record/audio" if any(k in low for k in ("voice", "audio", "মাইক")) else "/patient/add-record"
        med_match = re.search(r"(?:medicine|drug|add)\s+([A-Za-z][A-Za-z0-9\-]+)(?:\s+(\d+\s?(?:mg|mcg|g|ml)))?", raw, flags=re.IGNORECASE)
        prefill: dict[str, Any] = {}
        if med_match and med_match.group(1).lower() not in ("a", "new", "medicine", "prescription", "record", "medical", "an"):
            prefill["medicine_name"] = med_match.group(1)
            if med_match.group(2):
                prefill["dosage"] = med_match.group(2)
        return {
            "intent": "add_record_assist",
            "categories": [],
            "topic_keywords": [],
            "latest_only": False,
            "external_query": None,
            "is_drug_query": False,
            "target_route": route if role == "patient" else "/login/patient",
            "prefill": prefill or None,
        }

    # Pure platform help
    if any(k in low for k in ("how does medledger work", "about medledger", "what is medledger", "medledger কীভাবে কাজ করে", "privacy policy", "security")):
        return {
            "intent": "platform_help",
            "categories": [],
            "topic_keywords": [],
            "latest_only": False,
            "external_query": None,
            "is_drug_query": False,
            "target_route": "/security" if "security" in low or "privacy" in low else "/how-it-works",
            "prefill": None,
        }

    # Direct navigation requests
    nav_verb = any(k in low for k in ("take me to", "go to", "open ", "navigate to", "নিয়ে যাও", "খোলো"))
    route_map = [
        (("lab report", "investigations", "investigation", "blood report page"), "/patient/investigations"),
        (("medical history", "journey", "timeline", "মেডিকেল ইতিহাস"), "/patient/journey"),
        (("prescriptions", "medicines", "medicine page", "ওষুধের পাতা"), "/patient/medicines"),
        (("allergy page", "allergies page"), "/patient/allergies"),
        (("follow-up", "followup", "appointments", "ফলো-আপ"), "/patient/followups"),
        (("documents", "uploaded files"), "/patient/documents"),
        (("consent", "access request"), "/patient/consent" if role != "doctor" else "/doctor/consent-requests"),
        (("memory centre", "memory center"), "/patient/memory"),
        (("emergency passport", "qr"), "/patient/passport"),
        (("settings", "profile", "forget me"), "/patient/settings" if role == "patient" else "/doctor/profile"),
        (("patient search", "search patients"), "/doctor/search"),
        (("doctor verification",), "/admin/doctors"),
        (("audit log", "audit"), "/admin/audit"),
        (("system health", "integration"), "/admin/demo"),
    ]
    if nav_verb or (role == "admin" and "open" in low):
        for phrases, route in route_map:
            if any(p in low for p in phrases):
                if (role == "patient" and route.startswith("/patient")) or (role == "doctor" and route.startswith("/doctor")) or (role == "admin" and route.startswith("/admin")) or route in ("/about", "/how-it-works", "/security"):
                    return {
                        "intent": "navigate",
                        "categories": [],
                        "topic_keywords": _extract_tokens(query),
                        "latest_only": False,
                        "external_query": None,
                        "is_drug_query": False,
                        "target_route": route,
                        "prefill": None,
                    }

    # Mixed (general + personal)
    if has_general_cue and has_personal_cue:
        return {
            "intent": "mixed_medical",
            "categories": _infer_categories(low, current_page),
            "topic_keywords": _expand_keywords(query),
            "latest_only": any(k in low for k in ("latest", "last", "most recent", "শেষ", "সর্বশেষ")),
            "external_query": _translate_topic_for_external_search(query) or query,
            "is_drug_query": is_drug_query,
            "target_route": None,
            "prefill": None,
        }

    # External general medical knowledge (not personal)
    if has_general_cue and not has_personal_cue:
        return {
            "intent": "external_medical",
            "categories": [],
            "topic_keywords": [],
            "latest_only": False,
            "external_query": _translate_topic_for_external_search(query) or query,
            "is_drug_query": is_drug_query,
            "target_route": None,
            "prefill": None,
        }

    # Personal medical retrieval for authenticated users
    if role == "patient" or has_personal_cue:
        return {
            "intent": "personal_records",
            "categories": _infer_categories(low, current_page),
            "topic_keywords": _expand_keywords(query),
            "latest_only": any(k in low for k in ("latest", "last ", "most recent", "শেষ", "সর্বশেষ")),
            "external_query": None,
            "is_drug_query": is_drug_query,
            "target_route": None,
            "prefill": None,
        }

    # Fallback: platform help or external medical if clinical terms present
    if any(k in low for k in ("mri", "ct", "hba1c", "cbc", "blood", "orthopedic", "vitamin", "diabetes", "bp")):
        return {
            "intent": "external_medical",
            "categories": [],
            "topic_keywords": [],
            "latest_only": False,
            "external_query": _translate_topic_for_external_search(query) or query,
            "is_drug_query": is_drug_query,
            "target_route": None,
            "prefill": None,
        }

    return {
        "intent": "platform_help",
        "categories": [],
        "topic_keywords": [],
        "latest_only": False,
        "external_query": None,
        "is_drug_query": False,
        "target_route": None,
        "prefill": None,
    }


def _infer_categories(low: str, current_page: str) -> list[str]:
    cats: list[str] = []
    if any(k in low for k in ("allerg", "অ্যালার্জি")):
        cats.append("allergy")
    if any(k in low for k in ("medicine", "medication", "drug", "prescription", "rx", "prescribed", "ওষুধ", "প্রেসক্রিপশন")):
        cats.append("medicine")
    if any(k in low for k in ("blood", "cbc", "lab", "test", "report", "x-ray", "xray", "mri", "ct", "scan", "hba1c", "investigation", "রক্ত", "এক্স-রে", "রিপোর্ট", "পরীক্ষা")):
        cats.append("investigation")
        cats.append("document")
    if any(k in low for k in ("follow-up", "followup", "appointment", "upcoming", "ফলো-আপ")):
        cats.append("followup")
    if any(k in low for k in ("visit", "consultation", "hospital", "orthopedic", "ortho", "knee", "ভিজিট", "হাঁটু", "অর্থোপেডিক")):
        cats.extend(["visit", "diagnosis", "document"])
    if any(k in low for k in ("outcome", "side effect", "response", "worked", "ফলাফল", "পার্শ্বপ্রতিক্রিয়া")):
        cats.append("outcome")
    if any(k in low for k in ("history", "timeline", "journey", "ইতিহাস")):
        cats.extend(["visit", "diagnosis", "medicine", "investigation", "allergy"])

    # Non-authoritative UI page hint only when query gave no category clue
    if not cats and current_page:
        if "/investigations" in current_page:
            cats.append("investigation")
        elif "/medicines" in current_page:
            cats.append("medicine")
        elif "/allergies" in current_page:
            cats.append("allergy")
        elif "/followups" in current_page:
            cats.append("followup")
        elif "/documents" in current_page:
            cats.append("document")

    return list(dict.fromkeys(cats))


def _expand_keywords(text: str) -> list[str]:
    low = (text or "").lower()
    tokens = _extract_tokens(text)
    expanded = list(tokens)
    # Stop cross-modality imaging expansion (MRI must not expand to X-ray!)
    for group_name, words in SYNONYM_GROUPS.items():
        if group_name == "imaging":
            continue
        if any(w in low for w in words):
            for w in words:
                if w not in expanded:
                    expanded.append(w)
    return expanded


def _detect_primary_topic_groups(text: str, keywords: list[str]) -> list[str]:
    combined = " ".join([text.lower(), *[k.lower() for k in keywords]])
    matched: list[str] = []
    # Strict anatomical / specialty / exact imaging-modality focus groups
    for group in ("orthopedic_knee", "fever_infection", "gastro", "cardiac", "mri_only", "ct_only", "xray_only", "usg_only"):
        if any(w in combined for w in SYNONYM_GROUPS[group]):
            matched.append(group)
    # If user explicitly asked for knee/orthopedic AND X-ray together, match knee/orthopedic records cleanly
    if "orthopedic_knee" in matched and "xray_only" in matched:
        matched = [g for g in matched if g != "xray_only"]
    return matched


def _verification_label(verification_status: str, source_type: str, has_doc: bool = False) -> tuple[str, str]:
    vs = (verification_status or "").lower()
    st = (source_type or "").lower()
    if vs == "ai_extracted_pending":
        return "ai_extracted_unverified", "AI-extracted, not yet verified"
    if vs == "verified" and st == "doctor_entry":
        return "doctor_verified", "Doctor-verified"
    if has_doc or st in ("image", "pdf"):
        return "original_document", "Original uploaded document"
    if vs == "verified":
        return "doctor_verified", "Doctor-verified"
    return "patient_reported", "Patient-reported"


def _score_text(haystack: str, strict_groups: list[str], raw_tokens: list[str], all_keywords: list[str]) -> float:
    low = (haystack or "").lower()
    if not low.strip():
        return 0.0

    # Strict anatomical/specialty filter: when a user asks about knee/orthopedics,
    # an unrelated fever or endoscopy record MUST score 0 so it is NEVER returned.
    if strict_groups:
        primary_hit = False
        for g in strict_groups:
            if any(w in low for w in SYNONYM_GROUPS[g]):
                primary_hit = True
                break
        if not primary_hit:
            return 0.0

    score = 2.0 if strict_groups else 0.0
    for tok in raw_tokens:
        if len(tok) >= 2 and tok in low:
            score += 3.0
    for kw in all_keywords:
        if kw not in raw_tokens and len(kw) >= 2 and kw in low:
            score += 1.2
    return score


def retrieve_patient_records(
    db: Session,
    *,
    patient: PatientProfile,
    query: str,
    categories: list[str],
    topic_keywords: list[str],
    latest_only: bool = False,
    limit: int = 12,
) -> dict[str, Any]:
    """Perform targeted, ranked, patient-isolated retrieval from PostgreSQL + Geniffy Path 1."""
    raw_tokens = _extract_tokens(query)
    merged_keywords = list(dict.fromkeys([*_expand_keywords(query), *[k.lower() for k in topic_keywords]]))
    strict_groups = _detect_primary_topic_groups(query, merged_keywords)
    low_q = (query or "").lower()
    is_broad_category_request = (
        not strict_groups
        and len([t for t in raw_tokens if t not in ("blood", "রক্ত", "allergies", "allergy", "অ্যালার্জি", "medicines", "medicine", "prescription", "প্রেসক্রিপশন", "ওষুধ", "follow", "follow-up", "followups", "upcoming", "আসন্ন", "ফলো-আপ", "visit", "lab", "test", "reports", "report", "ইতিহাস", "timeline", "journey")]) == 0
    )
    want_last_visit_rx = any(p in low_q for p in ("last hospital visit", "last visit", "শেষ হাসপাতাল", "শেষ ভিজিট", "last prescription", "শেষ প্রেসক্রিপশন"))
    want_latest_blood = any(p in low_q for p in ("latest blood", "blood report", "blood test", "রক্তের রিপোর্ট"))
    want_all_allergies = "allergy" in categories or any(p in low_q for p in ("allerg", "অ্যালার্জি"))
    want_followups = "followup" in categories or any(p in low_q for p in ("follow-up", "followup", "appointment", "upcoming", "ফলো-আপ"))

    candidates: list[dict[str, Any]] = []
    linked_doc_ids: set[str] = set()

    def _add_card(score: float, item: dict[str, Any]) -> None:
        item["_score"] = score
        candidates.append(item)

    # Docs lookup map for linking original documents to clinical records
    all_docs = db.query(Document).filter(Document.patient_id == patient.id).order_by(Document.created_at.desc()).all()
    doc_map = {str(d.id): d for d in all_docs}

    # 1. Consultations (Visits)
    consultations = (
        db.query(Consultation)
        .filter(Consultation.patient_id == patient.id)
        .order_by(Consultation.visit_date.desc())
        .all()
    )
    last_visit_id = str(consultations[0].id) if consultations else None

    for c in consultations:
        doc_id_str = str(c.document_id) if c.document_id else None
        hay = " ".join(filter(None, [c.hospital_name, c.doctor_name, c.reason_for_visit, c.clinical_notes, c.original_text]))
        score = _score_text(hay, strict_groups, raw_tokens, merged_keywords)
        if want_last_visit_rx and last_visit_id == str(c.id) and not strict_groups:
            score += 8.0
        elif "visit" in categories and is_broad_category_request and score == 0:
            score = 2.0
        if score > 0:
            vc, vl = _verification_label(c.verification_status, c.source_type, has_doc=bool(doc_id_str))
            if doc_id_str:
                linked_doc_ids.add(doc_id_str)
            doc = doc_map.get(doc_id_str) if doc_id_str else None
            _add_card(score, {
                "id": f"visit-{c.id}",
                "record_id": str(c.id),
                "category": "visit",
                "title": f"{c.reason_for_visit[:90]}",
                "date": c.visit_date.isoformat(),
                "hospital_or_lab": c.hospital_name,
                "doctor_name": c.doctor_name,
                "summary": (c.clinical_notes or c.original_text or c.reason_for_visit)[:320],
                "source_type": c.source_type,
                "author_name": c.author_name,
                "verification_code": vc,
                "verification_label": vl,
                "verification_status": c.verification_status,
                "document_id": doc_id_str,
                "document_name": doc.file_name if doc else None,
                "document_mime": doc.mime_type if doc else None,
            })

    # 2. Diagnoses
    for d in db.query(Diagnosis).filter(Diagnosis.patient_id == patient.id).order_by(Diagnosis.diagnosed_date.desc()).all():
        hay = " ".join(filter(None, [d.condition_name, d.icd_or_code, d.status, d.original_text]))
        score = _score_text(hay, strict_groups, raw_tokens, merged_keywords)
        if "diagnosis" in categories and is_broad_category_request and score == 0:
            score = 1.5
        if score > 0:
            vc, vl = _verification_label(d.verification_status, d.source_type)
            _add_card(score, {
                "id": f"diagnosis-{d.id}",
                "record_id": str(d.id),
                "category": "diagnosis",
                "title": d.condition_name,
                "date": d.diagnosed_date.isoformat(),
                "hospital_or_lab": None,
                "doctor_name": d.author_name,
                "summary": f"Status: {d.status}" + (f" — {d.original_text[:200]}" if d.original_text else ""),
                "source_type": d.source_type,
                "author_name": d.author_name,
                "verification_code": vc,
                "verification_label": vl,
                "verification_status": d.verification_status,
                "document_id": None,
                "document_name": None,
                "document_mime": None,
            })

    # 3. Medicines & Prescriptions
    meds = db.query(Medicine).filter(Medicine.patient_id == patient.id).order_by(Medicine.prescribed_date.desc()).all()
    for m in meds:
        doc_id_str = str(m.document_id) if m.document_id else None
        hay = " ".join(filter(None, [m.name, m.generic_name, m.dosage, m.frequency, m.hospital_name, m.prescribing_doctor, m.status, m.doctor_outcome, m.side_effects, m.original_text]))
        score = _score_text(hay, strict_groups, raw_tokens, merged_keywords)
        if want_last_visit_rx and m.consultation_id and str(m.consultation_id) == last_visit_id and not strict_groups:
            score += 9.0
        elif "medicine" in categories and is_broad_category_request and score == 0:
            score = 2.5 if m.status == "active" else 1.8
        if score > 0:
            vc, vl = _verification_label(m.verification_status, m.source_type, has_doc=bool(doc_id_str))
            if doc_id_str:
                linked_doc_ids.add(doc_id_str)
            doc = doc_map.get(doc_id_str) if doc_id_str else None
            dose_bits = " ".join(filter(None, [m.dosage, m.frequency, m.duration]))
            summary = f"{m.name} {dose_bits} — Status: {m.status.replace('_', ' ')}."
            if m.doctor_outcome:
                summary += f" Outcome: {m.doctor_outcome}."
            if m.side_effects:
                summary += f" Side effects: {m.side_effects}."
            _add_card(score, {
                "id": f"medicine-{m.id}",
                "record_id": str(m.id),
                "category": "medicine",
                "title": f"{m.name} {m.dosage or ''}".strip(),
                "date": m.prescribed_date.isoformat(),
                "hospital_or_lab": m.hospital_name,
                "doctor_name": m.prescribing_doctor,
                "summary": summary[:320],
                "source_type": m.source_type,
                "author_name": m.author_name,
                "verification_code": vc,
                "verification_label": vl,
                "verification_status": m.verification_status,
                "document_id": doc_id_str,
                "document_name": doc.file_name if doc else None,
                "document_mime": doc.mime_type if doc else None,
            })

    # 4. Allergies (also detect conflicting records for same allergen!)
    allergies = db.query(Allergy).filter(Allergy.patient_id == patient.id).order_by(Allergy.recorded_date.desc()).all()
    allergen_sources: dict[str, set[str]] = {}
    for a in allergies:
        allergen_sources.setdefault(a.allergen.strip().lower(), set()).add(a.verification_status)
    conflicts: list[dict[str, Any]] = []
    for allergen_key, statuses in allergen_sources.items():
        if len(statuses) > 1:
            conflicts.append({
                "type": "allergy_verification_difference",
                "subject": allergen_key,
                "message": f"Multiple records exist for '{allergen_key}' with differing verification statuses: {', '.join(sorted(statuses))}. Please review original sources.",
            })

    for a in allergies:
        hay = " ".join(filter(None, [a.allergen, a.reaction, a.severity, a.notes, a.original_text]))
        score = _score_text(hay, strict_groups, raw_tokens, merged_keywords)
        if want_all_allergies and not strict_groups:
            score += 6.0
        if score > 0:
            vc, vl = _verification_label(a.verification_status, a.source_type)
            _add_card(score, {
                "id": f"allergy-{a.id}",
                "record_id": str(a.id),
                "category": "allergy",
                "title": f"Allergy: {a.allergen} ({a.severity})",
                "date": a.recorded_date.isoformat(),
                "hospital_or_lab": None,
                "doctor_name": a.author_name,
                "summary": f"Reaction: {a.reaction or 'Not specified'}. Severity: {a.severity}. Active: {'Yes' if a.is_active else 'No'}.",
                "source_type": a.source_type,
                "author_name": a.author_name,
                "verification_code": vc,
                "verification_label": vl,
                "verification_status": a.verification_status,
                "document_id": None,
                "document_name": None,
                "document_mime": None,
            })

    # 5. Investigations & Lab Results
    invs = db.query(Investigation).filter(Investigation.patient_id == patient.id).order_by(Investigation.ordered_date.desc()).all()
    for inv in invs:
        doc_id_str = str(inv.document_id) if inv.document_id else None
        res_text = " ".join(f"{r.parameter_name} {r.result_value} {r.unit or ''}" for r in inv.results)
        hay = " ".join(filter(None, [inv.test_name, inv.test_category, inv.hospital_or_lab, inv.notes, res_text]))
        score = _score_text(hay, strict_groups, raw_tokens, merged_keywords)
        if want_latest_blood and not strict_groups:
            if any(bw in hay.lower() for bw in SYNONYM_GROUPS["blood_lab"]):
                score += 7.0
        elif "investigation" in categories and is_broad_category_request and score == 0:
            score = 2.0
        if score > 0:
            vc, vl = _verification_label(inv.verification_status, inv.source_type, has_doc=bool(doc_id_str))
            if doc_id_str:
                linked_doc_ids.add(doc_id_str)
            doc = doc_map.get(doc_id_str) if doc_id_str else None
            results_preview = ", ".join(
                f"{r.parameter_name}: {r.result_value}{' ' + r.unit if r.unit else ''}"
                for r in inv.results[:6]
            )
            summary = f"Status: {inv.status}." + (f" Results: {results_preview}." if results_preview else "") + (f" Notes: {inv.notes}" if inv.notes else "")
            _add_card(score, {
                "id": f"investigation-{inv.id}",
                "record_id": str(inv.id),
                "category": "investigation",
                "title": inv.test_name,
                "date": (inv.completed_date or inv.ordered_date).isoformat(),
                "hospital_or_lab": inv.hospital_or_lab,
                "doctor_name": inv.author_name,
                "summary": summary[:320],
                "source_type": inv.source_type,
                "author_name": inv.author_name,
                "verification_code": vc,
                "verification_label": vl,
                "verification_status": inv.verification_status,
                "document_id": doc_id_str,
                "document_name": doc.file_name if doc else None,
                "document_mime": doc.mime_type if doc else None,
            })

    # 6. Treatment Outcomes
    for o in db.query(TreatmentOutcome).filter(TreatmentOutcome.patient_id == patient.id).order_by(TreatmentOutcome.recorded_date.desc()).all():
        hay = " ".join(filter(None, [o.treatment_name, o.outcome_status, o.side_effects, o.patient_feedback, o.doctor_notes]))
        score = _score_text(hay, strict_groups, raw_tokens, merged_keywords)
        if "outcome" in categories and is_broad_category_request and score == 0:
            score = 1.8
        if score > 0:
            vc, vl = _verification_label(o.verification_status, o.source_type)
            _add_card(score, {
                "id": f"outcome-{o.id}",
                "record_id": str(o.id),
                "category": "outcome",
                "title": f"Outcome: {o.treatment_name} ({o.outcome_status})",
                "date": o.recorded_date.isoformat(),
                "hospital_or_lab": None,
                "doctor_name": o.recorded_by_name,
                "summary": (o.doctor_notes or o.patient_feedback or o.side_effects or f"Recorded outcome: {o.outcome_status}")[:300],
                "source_type": o.source_type,
                "author_name": o.recorded_by_name,
                "verification_code": vc,
                "verification_label": vl,
                "verification_status": o.verification_status,
                "document_id": None,
                "document_name": None,
                "document_mime": None,
            })

    # 7. Follow-ups
    for f in db.query(Followup).filter(Followup.patient_id == patient.id).order_by(Followup.due_date.asc()).all():
        hay = " ".join(filter(None, [f.title, f.hospital_name, f.doctor_name, f.specialist_type, f.instructions, f.unresolved_questions]))
        score = _score_text(hay, strict_groups, raw_tokens, merged_keywords)
        if want_followups and not strict_groups:
            score += 6.0 if f.status == "pending" else 2.0
        if score > 0:
            _add_card(score, {
                "id": f"followup-{f.id}",
                "record_id": str(f.id),
                "category": "followup",
                "title": f.title,
                "date": f.due_date.isoformat(),
                "hospital_or_lab": f.hospital_name,
                "doctor_name": f.doctor_name,
                "summary": f"Status: {f.status}. {f.instructions or f.unresolved_questions or ''}"[:300],
                "source_type": f.source_type,
                "author_name": f.author_name,
                "verification_code": "patient_reported" if f.source_type != "doctor_entry" else "doctor_verified",
                "verification_label": "Doctor-verified" if f.source_type == "doctor_entry" else "Patient-reported",
                "verification_status": "verified" if f.source_type == "doctor_entry" else "patient_reported",
                "document_id": None,
                "document_name": None,
                "document_mime": None,
            })

    # 8. Original Uploaded Documents (not already linked above)
    for d in all_docs:
        if str(d.id) in linked_doc_ids:
            continue
        ext = (
            db.query(DocumentExtraction)
            .filter(DocumentExtraction.document_id == d.id)
            .order_by(DocumentExtraction.created_at.desc())
            .first()
        )
        ext_text = " ".join(filter(None, [ext.raw_text if ext else "", json.dumps(ext.extracted_json) if ext else ""]))
        hay = " ".join(filter(None, [d.file_name, d.document_type, ext_text]))
        score = _score_text(hay, strict_groups, raw_tokens, merged_keywords)
        if want_latest_blood and not strict_groups and d.document_type in ("lab_report", "diagnostic_report") and any(w in hay.lower() for w in SYNONYM_GROUPS["blood_lab"]):
            score += 6.0
        elif "document" in categories and is_broad_category_request and score == 0:
            score = 1.5
        if score > 0:
            vstat = "ai_extracted_pending" if (ext and ext.verification_status == "ai_extracted_pending" and d.extraction_status != "confirmed") else "confirmed"
            vc, vl = _verification_label(vstat, "pdf" if "pdf" in d.mime_type else "image", has_doc=True)
            _add_card(score, {
                "id": f"document-{d.id}",
                "record_id": str(d.id),
                "category": "document",
                "title": d.file_name,
                "date": d.created_at.date().isoformat(),
                "hospital_or_lab": None,
                "doctor_name": None,
                "summary": f"Uploaded {d.document_type.replace('_', ' ')} ({d.extraction_status})." + (f" Extracted preview: {(ext.raw_text or '')[:180]}" if ext and ext.raw_text else ""),
                "source_type": "pdf" if "pdf" in d.mime_type else "image",
                "author_name": "Uploaded Document",
                "verification_code": vc,
                "verification_label": vl,
                "verification_status": vstat,
                "document_id": str(d.id),
                "document_name": d.file_name,
                "document_mime": d.mime_type,
            })

    # Rank strictly by score then recency (except followups ordered soonest due)
    if want_followups and not strict_groups:
        candidates.sort(key=lambda x: (-x["_score"], x["date"]))
    elif want_latest_blood:
        candidates = [c for c in candidates if any(bw in (c["title"] + " " + c["summary"]).lower() for bw in SYNONYM_GROUPS["blood_lab"])]
        candidates.sort(key=lambda x: (x["date"], x["_score"]), reverse=True)
    elif want_last_visit_rx:
        candidates.sort(key=lambda x: (x["_score"] >= 8.0, x["date"], x["_score"]), reverse=True)
    else:
        candidates.sort(key=lambda x: (x["_score"], x["date"]), reverse=True)

    # 9. Geniffy Path 1 persistent memory context retrieval
    mem_query = " ".join(raw_tokens[:6]) if raw_tokens else query
    mem_result = memory.recall(db, patient_id=patient.id, query=mem_query, limit=8)
    memory_only_items: list[dict[str, Any]] = []
    existing_summaries_low = " ".join((c["title"] + " " + c["summary"]).lower() for c in candidates)

    for m in mem_result.get("memories", []):
        m_text = str(m.get("text") or "").strip()
        if not m_text:
            continue
        m_score = _score_text(m_text, strict_groups, raw_tokens, merged_keywords)
        if strict_groups and m_score <= 0:
            continue
        if not strict_groups and raw_tokens and m_score <= 0 and not is_broad_category_request:
            continue
        # Only add as memory-only card when no structured PostgreSQL record already mirrors it closely
        snippet_probe = m_text[:45].lower()
        if snippet_probe not in existing_summaries_low and len(candidates) < limit:
            memory_only_items.append({
                "id": f"geniffy-{m.get('id')}",
                "record_id": str(m.get("id")),
                "category": str(m.get("kind") or "memory"),
                "title": (m.get("source") or {}).get("title") or "Geniffy Memory Context",
                "date": str(m.get("said_at") or ""),
                "hospital_or_lab": None,
                "doctor_name": None,
                "summary": m_text[:300],
                "source_type": "geniffy_memory",
                "author_name": "Geniffy Path 1",
                "verification_code": "geniffy_memory_only",
                "verification_label": "Geniffy-recalled context (no linked original document)",
                "verification_status": "memory_only",
                "document_id": None,
                "document_name": None,
                "document_mime": None,
                "_score": max(m_score, 0.5),
            })

    combined = candidates + memory_only_items
    if latest_only and want_latest_blood:
        lab_cards = [c for c in combined if c["category"] in ("investigation", "document")]
        final_cards = lab_cards[:2] if lab_cards else combined[:2]
    else:
        final_cards = combined[:limit]

    for card in final_cards:
        card.pop("_score", None)

    return {
        "records": final_cards,
        "conflicts": conflicts,
        "geniffy_mode": mem_result.get("mode", "mock"),
        "geniffy_mock_notice": mem_result.get("mock_notice"),
        "space_id": mem_result.get("space_id"),
        "strict_topics": strict_groups,
    }


def _synthesize_grounded_answer(
    *,
    query: str,
    lang: str,
    intent: str,
    personal_records: list[dict[str, Any]],
    conflicts: list[dict[str, Any]],
    external_results: list[dict[str, str]],
    external_status: Optional[str],
    emergency_flag: bool,
) -> str:
    """Synthesize a concise, strictly grounded answer using Gemini, with deterministic fallback."""
    if emergency_flag:
        urgent_prefix = (
            "If you are experiencing potentially urgent or life-threatening symptoms, please seek immediate medical attention or contact local emergency services right away.\n\n"
            if lang == "en"
            else "আপনার যদি জরুরি বা ঝুঁকিপূর্ণ উপসর্গ থাকে, অনুগ্রহ করে অবিলম্বে নিকটস্থ হাসপাতালের জরুরি বিভাগে যান বা জরুরি চিকিৎসা সহায়তা নিন।\n\n"
        )
    else:
        urgent_prefix = ""

    if intent == "personal_records" and not personal_records:
        missing = (
            "I couldn't find this information in your available medical records."
            if lang == "en"
            else "আপনার উপলব্ধ মেডিকেল রেকর্ডে আমি এই তথ্যটি খুঁজে পাইনি।"
        )
        return urgent_prefix + missing

    if intent == "external_medical" and not external_results:
        unavail = (
            "I couldn't retrieve verified external medical references right now. Please try again shortly or consult a qualified doctor."
            if lang == "en"
            else "এই মুহূর্তে বিশ্বস্ত বাহ্যিক মেডিকেল উৎস থেকে তথ্য সংগ্রহ করা যায়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন বা চিকিৎসকের পরামর্শ নিন।"
        )
        return urgent_prefix + unavail

    # Build grounded answer via Gemini when configured
    client = gemini_service._get_client()
    if client is not None and (personal_records or external_results):
        personal_ctx = json.dumps(
            [
                {
                    "category": r["category"],
                    "title": r["title"],
                    "date": r["date"],
                    "hospital_or_lab": r["hospital_or_lab"],
                    "summary": r["summary"],
                    "verification_label": r["verification_label"],
                }
                for r in personal_records[:8]
            ],
            ensure_ascii=False,
        )
        external_ctx = json.dumps(external_results[:4], ensure_ascii=False)
        lang_instruction = "Reply naturally in Bengali (বাংলা), preserving exact medicine names, dosages, lab values, and units verbatim." if lang == "bn" else "Reply clearly and concisely in English, preserving exact medicine names, dosages, lab values, and units verbatim."
        prompt = (
            f"You are Nexa, the MedLedger AI assistant (NOT a doctor). {lang_instruction}\n"
            "STRICT RULES:\n"
            "1. Only state facts present in PERSONAL_RECORDS or EXTERNAL_SOURCES below. Never invent diagnoses, visits, medicines, or values.\n"
            "2. Keep PERSONAL_RECORDS strictly separate from EXTERNAL_SOURCES. Never claim external info came from the patient's records.\n"
            "3. Mention the verification status when relevant (e.g. doctor-verified, patient-reported, AI-extracted not yet verified, Geniffy-recalled context).\n"
            "4. Never diagnose, prescribe, suggest changing dosages, or advise stopping treatment.\n"
            "5. Keep the answer concise (2-5 short sentences or clean bullet points).\n\n"
            f"User Question: {query}\n"
            f"PERSONAL_RECORDS: {personal_ctx}\n"
            f"EXTERNAL_SOURCES: {external_ctx}\n"
            f"CONFLICTS: {json.dumps(conflicts, ensure_ascii=False)}"
        )
        for model_name in gemini_service._candidate_models():
            try:
                resp = client.models.generate_content(model=model_name, contents=prompt)
                if resp.text and resp.text.strip():
                    return urgent_prefix + resp.text.strip()
            except Exception as exc:
                logger.warning("Nexa Gemini synthesis failed on %s: %s", model_name, exc)

    # Deterministic grounded fallback (zero fabricated info)
    parts: list[str] = []
    if personal_records:
        header = (
            f"I found {len(personal_records)} relevant item(s) in your MedLedger records:"
            if lang == "en"
            else f"আপনার MedLedger রেকর্ডে {len(personal_records)}টি প্রাসঙ্গিক তথ্য পাওয়া গেছে:"
        )
        bullets = [f"- {r['title']} ({r['date'] or 'date unrecorded'}) — {r['verification_label']}" for r in personal_records[:5]]
        parts.append(header + "\n" + "\n".join(bullets))
    elif intent == "mixed_medical":
        parts.append(
            "I couldn't find this information in your available medical records."
            if lang == "en"
            else "আপনার উপলব্ধ মেডিকেল রেকর্ডে আমি এই তথ্যটি খুঁজে পাইনি।"
        )

    if external_results:
        ext_hdr = (
            "General medical reference information (not from your personal records):"
            if lang == "en"
            else "সাধারণ চিকিৎসা তথ্য (আপনার ব্যক্তিগত রেকর্ড থেকে নয়):"
        )
        ext_bullets = [f"- {s['title']} ({s['source_name']}): {s['snippet'][:180]}" for s in external_results[:3]]
        parts.append(ext_hdr + "\n" + "\n".join(ext_bullets))
    elif intent == "mixed_medical" and external_status == "unavailable":
        parts.append("External medical search is temporarily unavailable.")

    return urgent_prefix + "\n\n".join(parts)


def _validate_route(route: Optional[str]) -> Optional[str]:
    if not route:
        return None
    cleaned = route.strip()
    if cleaned in ALLOWED_ROUTES:
        return cleaned
    return None


def _build_platform_answer(query: str, lang: str, target_route: Optional[str]) -> str:
    low = (query or "").lower()
    if "security" in low or "privacy" in low:
        return (
            "MedLedger stores patient records in isolated per-patient spaces (Geniffy Path 1 + PostgreSQL), enforces explicit doctor consent, logs access history, and requires human confirmation before AI-extracted data becomes verified history."
            if lang == "en"
            else "MedLedger প্রতিটি রোগীর রেকর্ড আলাদা স্পেসে সংরক্ষণ করে, ডাক্তারের অ্যাক্সেসের আগে স্পষ্ট সম্মতি যাচাই করে, অ্যাক্সেস ইতিহাস রাখে এবং এআই-এক্সট্র্যাক্টেড তথ্য নিশ্চিত করার আগে আপনার অনুমতি নেয়।"
        )
    if target_route in ("/login/patient", "/login/doctor", "/register/patient"):
        return (
            "I've prepared a direct link to the sign-in / registration page. For your privacy, please never type passwords or OTP codes into chat."
            if lang == "en"
            else "আমি লগইন বা রেজিস্ট্রেশন পাতার লিংক প্রস্তুত করেছি। আপনার নিরাপত্তার জন্য চ্যাটে কখনো পাসওয়ার্ড বা ওটিপি দেবেন না।"
        )
    return (
        "MedLedger connects your medical history across hospitals through text, prescription/lab photo, and Bengali/English voice inputs. You control consent, track treatment responses, and can share a limited Emergency Passport QR."
        if lang == "en"
        else "MedLedger টেক্সট, প্রেসক্রিপশন/রিপোর্টের ছবি এবং বাংলা/ইংরেজি ভয়েস ইনপুটের মাধ্যমে বিভিন্ন হাসপাতালের চিকিৎসা ইতিহাস সংযুক্ত রাখে। আপনি সম্মতি নিয়ন্ত্রণ করতে ও জরুরি QR পাসপোর্ট শেয়ার করতে পারবেন।"
    )


def handle_nexa_message(
    db: Session,
    *,
    message: str,
    user: Optional[User] = None,
    current_page: str = "/",
    language_hint: Optional[str] = None,
    context_patient_id: Optional[uuid.UUID] = None,
) -> dict[str, Any]:
    """Main Nexa orchestration pipeline returning grounded response, cards, citations & validated actions."""
    query = (message or "").strip()
    if not query:
        raise ValueError("Message cannot be empty.")

    lang = detect_language(query, fallback=(language_hint or (user.preferred_language if user else "en")))
    emergency_flag = _is_emergency_query(query)
    role = user.role if user else "public"

    # Gemini intent planner with deterministic bilingual fallback
    plan = _parse_intent_with_gemini(query, current_page, role) or _heuristic_intent(query, current_page, role)
    intent = str(plan.get("intent") or "platform_help")

    # Safety override: unauthenticated users CANNOT retrieve private records or save memory
    if user is None and intent in ("personal_records", "save_memory_request", "add_record_assist"):
        if intent == "personal_records":
            return {
                "assistant": NEXA_NAME,
                "language": lang,
                "intent": "login_assist",
                "answer": (
                    "Please sign in to your MedLedger account so I can securely search your personal medical records."
                    if lang == "en"
                    else "আপনার ব্যক্তিগত মেডিকেল রেকর্ড নিরাপদে খুঁজতে অনুগ্রহ করে MedLedger অ্যাকাউন্টে সাইন ইন করুন।"
                ),
                "emergency_warning": emergency_flag,
                "personal_records": [],
                "conflicts": [],
                "external_sources": [],
                "external_search_status": None,
                "actions": [{"type": "open_login", "route": "/login/patient", "label": "Patient Login" if lang == "en" else "রোগী লগইন", "auto_navigate": False}],
                "requires_confirmation": False,
                "confirmation_payload": None,
                "disclaimer": get_nexa_config(None, lang)["disclaimer"],
                "geniffy_mode": None,
            }
        intent = "login_assist"
        plan["target_route"] = "/login/patient"

    # Resolve authorized patient scope strictly from trusted backend session
    target_patient: Optional[PatientProfile] = None
    active_doctor: Optional[DoctorProfile] = None
    active_grant: Optional[ConsentGrant] = None
    doctor_consent_error: Optional[str] = None
    if user is not None:
        if user.role == "patient":
            target_patient = (
                db.query(PatientProfile)
                .filter(PatientProfile.user_id == user.id, PatientProfile.deleted_at.is_(None))
                .first()
            )
        elif user.role == "doctor" and context_patient_id is not None:
            doctor = db.query(DoctorProfile).filter(DoctorProfile.user_id == user.id).first()
            if not doctor or doctor.verification_status != "verified":
                doctor_consent_error = "Doctor account must be verified to access patient records."
            else:
                grant = (
                    db.query(ConsentGrant)
                    .filter(
                        ConsentGrant.patient_id == context_patient_id,
                        ConsentGrant.doctor_id == doctor.id,
                        ConsentGrant.status == "active",
                    )
                    .first()
                )
                if grant and (grant.expires_at.replace(tzinfo=timezone.utc) if grant.expires_at.tzinfo is None else grant.expires_at) > datetime.now(timezone.utc):
                    active_doctor = doctor
                    active_grant = grant
                    target_patient = (
                        db.query(PatientProfile)
                        .filter(PatientProfile.id == context_patient_id, PatientProfile.deleted_at.is_(None))
                        .first()
                    )
                else:
                    doctor_consent_error = "Active patient consent is required before Nexa can retrieve this patient's records."

    personal_records: list[dict[str, Any]] = []
    conflicts: list[dict[str, Any]] = []
    external_sources: list[dict[str, str]] = []
    external_search_status: Optional[str] = None
    actions: list[dict[str, Any]] = []
    confirmation_payload: Optional[dict[str, Any]] = None
    geniffy_mode: Optional[str] = None
    geniffy_mock_notice: Optional[str] = None

    # 1. Handle Navigation Intent
    if intent == "navigate":
        route = _validate_route(plan.get("target_route"))
        if route:
            # Enforce role-based route boundaries
            if (route.startswith("/patient") and role != "patient") or (route.startswith("/doctor") and role != "doctor") or (route.startswith("/admin") and role != "admin"):
                route = "/login/patient" if role == "public" else ("/doctor" if role == "doctor" else "/admin" if role == "admin" else "/patient")
            kws = [k for k in (plan.get("topic_keywords") or []) if k not in STOPWORDS]
            params = {}
            if kws and route in ("/patient/journey", "/patient/medicines", "/patient/investigations", "/patient/documents", "/patient/allergies"):
                params["q"] = kws[0]
            actions.append({
                "type": "apply_filter" if params else "navigate",
                "route": route,
                "params": params,
                "label": f"Opening {route}",
                "auto_navigate": True,
            })
            answer = (
                f"Taking you to {route.replace('/', ' ').strip().title()}."
                if lang == "en"
                else f"আপনাকে {route.replace('/', ' ').strip()} পাতায় নিয়ে যাচ্ছি।"
            )
            return {
                "assistant": NEXA_NAME,
                "language": lang,
                "intent": intent,
                "answer": answer,
                "emergency_warning": emergency_flag,
                "personal_records": [],
                "conflicts": [],
                "external_sources": [],
                "external_search_status": None,
                "actions": actions,
                "requires_confirmation": False,
                "confirmation_payload": None,
                "disclaimer": get_nexa_config(user, lang)["disclaimer"],
                "geniffy_mode": None,
            }

    # 2. Handle Add-Record Assistance (prefill only — NEVER auto-submits!)
    if intent == "add_record_assist":
        route = _validate_route(plan.get("target_route")) or "/patient/add-record"
        if role != "patient":
            route = "/login/patient"
        prefill = plan.get("prefill") if isinstance(plan.get("prefill"), dict) else {}
        actions.append({
            "type": "prefill_add_record",
            "route": route,
            "prefill": prefill,
            "label": "Open Add Medical Record (Review Required)" if lang == "en" else "নতুন রেকর্ড ফর্ম খুলুন (যাচাই আবশ্যক)",
            "requires_confirmation": True,
            "auto_navigate": role == "patient",
        })
        answer = (
            "I've opened the Add Medical Record form with the details you mentioned pre-filled. Please review everything carefully and click Save yourself — Nexa never saves medical records without your confirmation."
            if lang == "en"
            else "আপনার দেওয়া তথ্য দিয়ে নতুন মেডিকেল রেকর্ড ফর্মটি প্রস্তুত করা হয়েছে। অনুগ্রহ করে সবকিছু ভালোভাবে দেখে নিজে সেভ করুন — নেক্সা আপনার অনুমতি ছাড়া কোনো রেকর্ড সেভ করে না।"
        )
        return {
            "assistant": NEXA_NAME,
            "language": lang,
            "intent": intent,
            "answer": answer,
            "emergency_warning": emergency_flag,
            "personal_records": [],
            "conflicts": [],
            "external_sources": [],
            "external_search_status": None,
            "actions": actions,
            "requires_confirmation": True,
            "confirmation_payload": {"type": "prefill_add_record", "prefill": prefill, "route": route},
            "disclaimer": get_nexa_config(user, lang)["disclaimer"],
            "geniffy_mode": None,
        }

    # 3. Handle Explicit Save-to-Memory Request (requires patient confirmation!)
    if intent == "save_memory_request" and target_patient is not None:
        note_text = str(plan.get("save_memory_text") or query).strip()
        confirmation_payload = {
            "type": "save_memory",
            "category": "visit",
            "content": note_text,
            "event_date": date.today().isoformat(),
            "hospital_name": None,
        }
        answer = (
            "I can save this note as a patient-reported entry in your MedLedger memory. Please confirm below before I save anything."
            if lang == "en"
            else "আমি এই তথ্যটি রোগী-প্রদত্ত নোট হিসেবে আপনার MedLedger মেমরিতে সংরক্ষণ করতে পারি। সেভ করার আগে অনুগ্রহ করে নিচে নিশ্চিত করুন।"
        )
        return {
            "assistant": NEXA_NAME,
            "language": lang,
            "intent": intent,
            "answer": answer,
            "emergency_warning": emergency_flag,
            "personal_records": [],
            "conflicts": [],
            "external_sources": [],
            "external_search_status": None,
            "actions": [],
            "requires_confirmation": True,
            "confirmation_payload": confirmation_payload,
            "disclaimer": get_nexa_config(user, lang)["disclaimer"],
            "geniffy_mode": None,
        }

    # 4. Handle Login Assist / Platform Help
    if intent in ("login_assist", "platform_help"):
        route = _validate_route(plan.get("target_route"))
        if route:
            actions.append({
                "type": "open_login" if intent == "login_assist" else "navigate",
                "route": route,
                "label": f"Go to {route.replace('/', ' ').strip().title()}",
                "auto_navigate": intent == "login_assist",
            })
        return {
            "assistant": NEXA_NAME,
            "language": lang,
            "intent": intent,
            "answer": _build_platform_answer(query, lang, route),
            "emergency_warning": emergency_flag,
            "personal_records": [],
            "conflicts": [],
            "external_sources": [],
            "external_search_status": None,
            "actions": actions,
            "requires_confirmation": False,
            "confirmation_payload": None,
            "disclaimer": get_nexa_config(user, lang)["disclaimer"],
            "geniffy_mode": None,
        }

    # 5. Personal Medical Record Retrieval (strictly isolated to authorized patient!)
    if intent in ("personal_records", "mixed_medical"):
        if doctor_consent_error:
            return {
                "assistant": NEXA_NAME,
                "language": lang,
                "intent": intent,
                "answer": doctor_consent_error,
                "emergency_warning": emergency_flag,
                "personal_records": [],
                "conflicts": [],
                "external_sources": [],
                "external_search_status": None,
                "actions": [{"type": "navigate", "route": "/doctor/consent-requests", "label": "View Consent Requests", "auto_navigate": False}],
                "requires_confirmation": False,
                "confirmation_payload": None,
                "disclaimer": get_nexa_config(user, lang)["disclaimer"],
                "geniffy_mode": None,
            }
        if target_patient is not None:
            retrieved = retrieve_patient_records(
                db,
                patient=target_patient,
                query=query,
                categories=list(plan.get("categories") or []),
                topic_keywords=list(plan.get("topic_keywords") or []),
                latest_only=bool(plan.get("latest_only")),
                limit=10,
            )
            personal_records = retrieved["records"]
            conflicts = retrieved["conflicts"]
            geniffy_mode = retrieved["geniffy_mode"]
            geniffy_mock_notice = retrieved["geniffy_mock_notice"]

            if role == "doctor" and active_doctor is not None and active_grant is not None:
                log_access(
                    db,
                    patient_id=target_patient.id,
                    doctor_id=active_doctor.id,
                    actor_user_id=user.id,
                    actor_name=user.full_name,
                    actor_role="doctor",
                    hospital_name=active_doctor.hospital_name,
                    reason_for_access=f"Nexa assistant query: {query[:140]}",
                    categories_accessed=list({c["category"] for c in personal_records}) or ["search"],
                    consent_status="active",
                    consent_grant_id=active_grant.id,
                    endpoint="/api/v1/nexa/chat",
                )
                db.commit()

            # Add contextual follow-up view/filter link when records match
            if personal_records and role == "patient":
                top_cat = personal_records[0]["category"]
                cat_route = {
                    "investigation": "/patient/investigations",
                    "medicine": "/patient/medicines",
                    "allergy": "/patient/allergies",
                    "followup": "/patient/followups",
                    "document": "/patient/documents",
                }.get(top_cat, "/patient/journey")
                kws = [k for k in (plan.get("topic_keywords") or []) if len(k) >= 3 and k not in STOPWORDS]
                params = {"q": kws[0]} if kws and cat_route == "/patient/journey" else {}
                actions.append({
                    "type": "apply_filter" if params else "navigate",
                    "route": cat_route,
                    "params": params,
                    "label": f"View in {top_cat.title()} Section",
                    "auto_navigate": False,
                })
        elif role == "doctor":
            return {
                "assistant": NEXA_NAME,
                "language": lang,
                "intent": intent,
                "answer": "Please open a consented patient workspace first so Nexa knows which authorized patient history to search.",
                "emergency_warning": emergency_flag,
                "personal_records": [],
                "conflicts": [],
                "external_sources": [],
                "external_search_status": None,
                "actions": [{"type": "navigate", "route": "/doctor/search", "label": "Open Patient Search", "auto_navigate": False}],
                "requires_confirmation": False,
                "confirmation_payload": None,
                "disclaimer": get_nexa_config(user, lang)["disclaimer"],
                "geniffy_mode": None,
            }

    # 6. External General Medical Information Search (strictly zero private data sent!)
    if intent in ("external_medical", "mixed_medical"):
        ext_query = str(plan.get("external_query") or _translate_topic_for_external_search(query) or "").strip()
        if ext_query:
            ext_res = medical_search.search_general_medical_info(
                ext_query,
                is_drug_query=bool(plan.get("is_drug_query")),
                limit=4,
            )
            external_sources = ext_res.get("results", [])
            external_search_status = ext_res.get("status")

    answer = _synthesize_grounded_answer(
        query=query,
        lang=lang,
        intent=intent,
        personal_records=personal_records,
        conflicts=conflicts,
        external_results=external_sources,
        external_status=external_search_status,
        emergency_flag=emergency_flag,
    )

    return {
        "assistant": NEXA_NAME,
        "language": lang,
        "intent": intent,
        "answer": answer,
        "emergency_warning": emergency_flag,
        "personal_records": personal_records,
        "conflicts": conflicts,
        "external_sources": external_sources,
        "external_search_status": external_search_status,
        "actions": actions,
        "requires_confirmation": False,
        "confirmation_payload": confirmation_payload,
        "disclaimer": get_nexa_config(user, lang)["disclaimer"],
        "geniffy_mode": geniffy_mode,
        "geniffy_mock_notice": geniffy_mock_notice,
    }
