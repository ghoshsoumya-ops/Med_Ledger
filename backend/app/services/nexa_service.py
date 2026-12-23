"""NEXA — MedLedger 2.0 AI Assistant Orchestration Service (Intelligence + Smart Share Upgrade).

Capabilities:
1. GENERAL MEDICAL INFORMATION (Gemini + reputable MedlinePlus/OpenFDA/PubMed public APIs;
   zero patient data sent externally; zero fabricated citations; EN & BN educational answers).
2. PATIENT-SPECIFIC PRECISE RETRIEVAL (exact investigation sub-panels: CBC != KFT != LFT != Lipid != Glucose;
   CT/MRI/X-ray/USG exact modalities; Knee/Headache/Fever specialties; single-match defaults for
   "last doctor visit" / "last CT scan" / "previous CBC"; full parameter details included).
3. MIXED QUESTIONS (e.g., "What is a kidney function test, and show my previous kidney function report?")
   strictly separating general educational info from patient clinical records.
4. STRICT MEDICAL SAFETY GUARDRAILS (no prescribing, no personal dosages, no definitive diagnoses,
   no advising to stop/change prescribed medicines; urgent symptom notices; proportionate wording).
5. SMART SHARE INTEGRATION (returns validated record refs for direct handoff to /patient/smart-share
   with patient review required — never auto-sends/shares or mixes general info into patient PDFs).
6. FAST / INTELLIGENT auto-mode routing + N+1-free batched SQL + concurrent Geniffy HTTP recall.
"""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
import json
import logging
import re
import time
from typing import Any, Optional
import uuid

from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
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
        "Hi! I'm Nexa, your MedLedger AI assistant. I can answer general health education questions, "
        "find your exact medical records, compare reports, and help prepare summaries for MedLedger Smart Share. "
        "How can I help you today?"
    ),
    "bn": (
        "নমস্কার! আমি নেক্সা (Nexa), আপনার MedLedger এআই সহকারী। আমি সাধারণ স্বাস্থ্য তথ্য বোঝাতে, "
        "আপনার নির্দিষ্ট মেডিকেল রেকর্ড খুঁজতে, রিপোর্ট তুলনা করতে এবং MedLedger Smart Share-এ সারসংক্ষেপ প্রস্তুত করতে সাহায্য করতে পারি। "
        "আজ আপনাকে কীভাবে সাহায্য করতে পারি?"
    ),
}

PUBLIC_WELCOME_MESSAGES = {
    "en": (
        "Hi! I'm Nexa, the MedLedger AI assistant. Ask me general medical education questions "
        "(like what an MRI, CBC, or paracetamol is), learn how MedLedger works, or sign in to access your records."
    ),
    "bn": (
        "নমস্কার! আমি নেক্সা (Nexa), MedLedger এআই সহকারী। সাধারণ চিকিৎসা তথ্য (যেমন MRI, CBC বা প্যারাসিটামল কী) জিজ্ঞাসা করুন, "
        "MedLedger কীভাবে কাজ করে জানুন, অথবা আপনার রেকর্ড দেখতে সাইন ইন করুন।"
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
    "/patient/smart-share",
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

SYNTHETIC_HOSPITAL_MARKERS = (
    "synthetic",
    "demo",
    "city care hospital",
    "green life multispeciality hospital",
    "metro diagnostic centre",
    "sunrise medical centre",
)

# Bilingual semantic expansion groups for STRICT clinical record filtering
SYNONYM_GROUPS: dict[str, tuple[str, ...]] = {
    "orthopedic_knee": (
        "knee", "orthopedic", "orthopaedic", "ortho", "joint", "bone", "fracture",
        "ligament", "acl", "meniscus", "cartilage", "arthritis", "patella", "femur", "tibia",
        "হাঁটু", "হাঁটুর", "হাঁটুতে", "অর্থোপেডিক", "হাড়", "হাড়ের", "জয়েন্ট", "ভাঙা",
    ),
    "headache_neuro": (
        "headache", "migraine", "neurology", "neuro", "neurologist", "head pain", "head ache",
        "tension headache", "vertigo", "dizziness",
        "মাথাব্যথা", "মাথা ব্যথা", "মাইগ্রেন", "নিউরোলজি", "মাথা ঘোরা",
    ),
    "imaging": (
        "x-ray", "xray", "x ray", "mri", "ct scan", "ultrasound", "usg", "radiology",
        "এক্স-রে", "এক্সরে", "এমআরআই", "সিটি স্ক্যান", "আল্ট্রাসাউন্ড",
    ),
    "blood_lab": (
        "blood", "cbc", "complete blood count", "hemoglobin", "hb", "wbc", "platelet", "hba1c",
        "glucose", "sugar", "lipid", "cholesterol", "thyroid", "tsh", "creatinine", "urea",
        "lft", "liver function", "rft", "kft", "kidney function", "esr", "crp", "bilirubin",
        "sgpt", "sgot", "egfr", "triglyceride", "hdl", "ldl",
        "রক্ত", "রক্তের", "ব্লাড", "হিমোগ্লোবিন", "সুগার", "লিপিড", "লিভার", "কিডনি",
    ),
    # Exact investigation sub-panels — prevents CBC from returning KFT/LFT/Lipid!
    "cbc_only": (
        "cbc", "complete blood count", "blood count", "hemogram", "haemogram",
        "সিবিসি", "কমপ্লিট ব্লাড কাউন্ট",
    ),
    "kft_only": (
        "kidney function", "kft", "rft", "renal function", "renal panel", "creatinine", "blood urea", "uric acid",
        "কিডনি ফাংশন", "কেএফটি", "আরএফটি", "ক্রিয়েটিনিন", "কিডনি টেস্ট", "কিডনি রিপোর্ট",
    ),
    "lft_only": (
        "liver function", "lft", "hepatic", "bilirubin", "sgpt", "sgot", "alt", "ast",
        "লিভার ফাংশন", "এলএফটি", "বিলিরুবিন", "লিভার টেস্ট",
    ),
    "lipid_only": (
        "lipid profile", "lipid panel", "cholesterol", "triglyceride", "hdl", "ldl",
        "লিপিড", "লিপিড প্রোফাইল", "কোলেস্টেরল",
    ),
    "glucose_only": (
        "hba1c", "blood glucose", "blood sugar", "fasting glucose", "fasting sugar", "ppbs", "fbs", "rbs",
        "সুগার টেস্ট", "ব্লাড সুগার", "গ্লুকোজ", "এইচবিএ১সি",
    ),
    "thyroid_only": (
        "thyroid", "tsh", "t3", "t4", "থাইরয়েড",
    ),
    "mri_only": ("mri", "magnetic resonance", "এমআরআই"),
    "ct_only": ("ct scan", "computed tomography", "সিটি স্ক্যান", "সিটি"),
    "xray_only": ("x-ray", "xray", "x ray", "radiograph", "এক্স-রে", "এক্সরে"),
    "usg_only": ("ultrasound", "usg", "sonography", "আল্ট্রাসাউন্ড"),
    "fever_infection": (
        "fever", "febrile", "cough", "cold", "viral", "pyrexia", "flu", "high fever",
        "temperature", "chills", "body ache", "malaria", "dengue",
        "জ্বর", "জ্বরের", "কাশি", "সর্দি", "সংক্রমণ", "তাপমাত্রা",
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

STRICT_TOPIC_GROUPS = (
    "cbc_only",
    "kft_only",
    "lft_only",
    "lipid_only",
    "glucose_only",
    "thyroid_only",
    "orthopedic_knee",
    "headache_neuro",
    "fever_infection",
    "gastro",
    "cardiac",
    "mri_only",
    "ct_only",
    "xray_only",
    "usg_only",
)

INVESTIGATION_ONLY_GROUPS = (
    "cbc_only",
    "kft_only",
    "lft_only",
    "lipid_only",
    "glucose_only",
    "thyroid_only",
    "mri_only",
    "ct_only",
    "xray_only",
    "usg_only",
)

TOPIC_DISPLAY_LABEL = {
    "cbc_only": ("CBC (Complete Blood Count)", "CBC (কমপ্লিট ব্লাড কাউন্ট)"),
    "kft_only": ("kidney function test (KFT)", "কিডনি ফাংশন টেস্ট (KFT)"),
    "lft_only": ("liver function test (LFT)", "লিভার ফাংশন টেস্ট (LFT)"),
    "lipid_only": ("lipid profile", "লিপিড প্রোফাইল"),
    "glucose_only": ("blood glucose / HbA1c", "ব্লাড সুগার / HbA1c"),
    "thyroid_only": ("thyroid test", "থাইরয়েড টেস্ট"),
    "orthopedic_knee": ("knee / orthopedic", "হাঁটু বা অর্থোপেডিক"),
    "headache_neuro": ("headache or neurology", "মাথাব্যথা বা নিউরোলজি"),
    "fever_infection": ("fever-related", "জ্বর-সংক্রান্ত"),
    "gastro": ("stomach / gastro", "পেট বা গ্যাস্ট্রিক"),
    "cardiac": ("heart / cardiac", "হৃদযন্ত্র বা রক্তচাপ"),
    "mri_only": ("MRI scan", "এমআরআই স্ক্যান"),
    "ct_only": ("CT scan", "সিটি স্ক্যান"),
    "xray_only": ("X-ray", "এক্স-রে"),
    "usg_only": ("ultrasound / USG", "আল্ট্রাসাউন্ড / USG"),
}

STOPWORDS = {
    "i", "me", "my", "mine", "the", "a", "an", "is", "are", "was", "were", "in", "on", "at", "to",
    "for", "of", "and", "or", "with", "from", "show", "find", "get", "take", "open", "go", "what",
    "which", "where", "when", "please", "can", "you", "help", "tell", "about", "am", "visiting",
    "doctor", "hospital", "medical", "record", "records", "related", "previous", "past", "last",
    "latest", "recent", "history", "prescribed", "prescribe", "ordered", "done", "taken", "do",
    "have", "any", "list", "give", "summary", "summarise", "summarize", "compare", "between",
    "current", "active", "taking", "right", "now", "all", "details", "report", "reports",
    "test", "tests", "lab", "labs", "recorded", "pain", "check", "view", "see", "changed",
    "changes", "visit", "visits", "across", "hospitals", "dashboard", "prepare", "share", "export",
    "pdf", "send", "my", "with", "should", "dose", "dosage", "common", "reasons", "why", "done",
    "আমার", "আমাকে", "দেখাও", "খুঁজে", "দাও", "নিয়ে", "যাও", "আগের", "শেষ", "সর্বশেষ",
    "রিপোর্ট", "রিপোর্টটা", "সমস্যার", "কি", "কী", "করে", "হয়েছিল", "আছে", "কোনো", "তালিকা",
    "সব", "বলো", "জানাও", "বর্তমান", "এখন", "করছি", "শেয়ার", "প্রস্তুত", "ডাক্তারের", "সাথে", "জন্য",
    "কেন", "করা", "হয়", "সাধারণ", "কারণ", "পার্থক্য",
}

BENGALI_TO_ENGLISH_TOPIC = {
    "প্যারাসিটামল": "paracetamol acetaminophen",
    "এমআরআই": "MRI",
    "সিটি স্ক্যান": "CT scan",
    "এক্স-রে": "X-ray",
    "এক্সরে": "X-ray",
    "হাঁটু": "knee",
    "হাঁটুর": "knee",
    "হাঁটুতে": "knee",
    "ব্যথা": "pain",
    "ব্যথার": "pain",
    "অর্থোপেডিক": "orthopedic",
    "মাথাব্যথা": "headache",
    "মাথা ব্যথা": "headache",
    "মাইগ্রেন": "migraine",
    "রক্ত": "blood test",
    "রক্তের": "blood test",
    "রক্তচাপ": "blood pressure hypertension",
    "হিমোগ্লোবিন": "hemoglobin",
    "ডায়াবেটিস": "diabetes",
    "কোলেস্টেরল": "cholesterol",
    "জ্বর": "fever",
    "অ্যালার্জি": "allergy",
    "ওষুধ": "medicine",
    "প্রেসক্রিপশন": "prescription",
    "কিডনি ফাংশন": "kidney function test",
    "কিডনি": "kidney",
    "লিভার ফাংশন": "liver function test",
    "লিভার": "liver",
    "সিবিসি": "CBC complete blood count",
    "থাইরয়েড": "thyroid",
}

_SHORT_TOKEN_PATTERNS = {
    "ct": re.compile(r"\bct\b", re.IGNORECASE),
    "hb": re.compile(r"\bhb\b", re.IGNORECASE),
    "bp": re.compile(r"\bbp\b", re.IGNORECASE),
    "cbc": re.compile(r"\bcbc\b", re.IGNORECASE),
    "ecg": re.compile(r"\becg\b", re.IGNORECASE),
    "mri": re.compile(r"\bmri\b", re.IGNORECASE),
    "usg": re.compile(r"\busg\b", re.IGNORECASE),
    "lft": re.compile(r"\blft\b", re.IGNORECASE),
    "kft": re.compile(r"\bkft\b", re.IGNORECASE),
    "rft": re.compile(r"\brft\b", re.IGNORECASE),
    "esr": re.compile(r"\besr\b", re.IGNORECASE),
    "crp": re.compile(r"\bcrp\b", re.IGNORECASE),
    "tsh": re.compile(r"\btsh\b", re.IGNORECASE),
    "t3": re.compile(r"\bt3\b", re.IGNORECASE),
    "t4": re.compile(r"\bt4\b", re.IGNORECASE),
    "acl": re.compile(r"\bacl\b", re.IGNORECASE),
    "wbc": re.compile(r"\bwbc\b", re.IGNORECASE),
    "hdl": re.compile(r"\bhdl\b", re.IGNORECASE),
    "ldl": re.compile(r"\bldl\b", re.IGNORECASE),
    "alt": re.compile(r"\balt\b", re.IGNORECASE),
    "ast": re.compile(r"\bast\b", re.IGNORECASE),
    "fbs": re.compile(r"\bfbs\b", re.IGNORECASE),
    "rbs": re.compile(r"\brbs\b", re.IGNORECASE),
}

# Built-in reputable fallback educational facts (only used if external search AND Gemini are both unreachable)
_OFFLINE_EDU_FACTS: dict[str, tuple[str, str]] = {
    "paracetamol": (
        "**Paracetamol (Acetaminophen)** is a widely used pain reliever (analgesic) and fever reducer (antipyretic). It is commonly used for mild-to-moderate aches, headaches, and fever. Whether it is suitable for you depends on your medical history (such as liver health and other medicines you take). Follow the product label and consult a qualified doctor or pharmacist.",
        "**প্যারাসিটামল (Paracetamol)** একটি সাধারণ ব্যথানাশক এবং জ্বর কমানোর ওষুধ। এটি হালকা থেকে মাঝারি ব্যথা, মাথাব্যথা এবং জ্বর কমাতে ব্যবহৃত হয়। আপনার জন্য এটি উপযুক্ত কি না তা আপনার লিভারের স্বাস্থ্য ও অন্যান্য ওষুধের ওপর নির্ভর করে। অনুগ্রহ করে চিকিৎসক বা ফার্মাসিস্টের পরামর্শ অনুযায়ী ব্যবহার করুন।",
    ),
    "mri": (
        "**MRI (Magnetic Resonance Imaging)** is a non-invasive imaging scan that uses strong magnetic fields and radio waves — not ionizing radiation — to create detailed pictures of soft tissues, brain, spine, joints, and organs. Doctors commonly use it to evaluate ligaments, cartilage, nerves, and brain structures.",
        "**MRI (ম্যাগনেটিক রেজোন্যান্স ইমেজিং)** একটি আধুনিক পরীক্ষা যা শক্তিশালী চুম্বক ক্ষেত্র ও রেডিও তরঙ্গ ব্যবহার করে (এক্স-রে রেডিয়েশন ছাড়াই) মস্তিষ্ক, হাঁটু/জয়েন্ট, লিগামেন্ট ও নরম টিস্যুর স্পষ্ট ছবি তৈরি করে।",
    ),
    "ct": (
        "**CT scan (Computed Tomography)** uses rotating X-rays and computer processing to produce cross-sectional images of bones, organs, chest, sinuses, and brain. Compared with **MRI**, CT is typically faster and often preferred for urgent trauma, bleeding, fractures, or lung/sinus evaluation, whereas MRI gives higher soft-tissue detail without ionizing radiation.",
        "**CT স্ক্যান** এক্স-রে ও কম্পিউটারের মাধ্যমে শরীরের ভেতরের ক্রস-সেকশনাল ছবি তৈরি করে। এটি সাধারণত MRI-এর চেয়ে দ্রুত হয় এবং হাড় ভাঙা, রক্তক্ষরণ, ফুসফুস বা সাইনাস দেখতে বেশি ব্যবহৃত হয়; অন্যদিকে **MRI** রেডিয়েশন ছাড়াই নরম টিস্যুর সূক্ষ্ম ছবি দেয়।",
    ),
    "x-ray": (
        "**An X-ray (radiograph)** is a quick imaging test that passes small amounts of radiation through the body to visualize dense structures such as bones and joints (for example, checking fractures, arthritis, or chest conditions).",
        "**এক্স-রে (X-ray)** একটি দ্রুত ইমেজিং পরীক্ষা যা হাড়, জয়েন্ট ভাঙা বা আর্থ্রাইটিস এবং বুকের কিছু সমস্যা দেখতে ব্যবহৃত হয়।",
    ),
    "cbc": (
        "**CBC (Complete Blood Count)** is a routine blood panel measuring components of your blood — typically **Hemoglobin/RBCs** (oxygen-carrying cells), **WBCs** (immune/infection response), and **Platelets** (blood clotting). It helps doctors evaluate fatigue, infection, anemia, and general blood health.",
        "**CBC (কমপ্লিট ব্লাড কাউন্ট)** একটি সাধারণ রক্ত পরীক্ষা যা **হিমোগ্লোবিন/লোহিত রক্তকণিকা**, **শ্বেত রক্তকণিকা (WBC)** এবং **প্লাটিলেট** পরিমাপ করে। এটি রক্তাল্পতা, সংক্রমণ ও সাধারণ রক্তের স্বাস্থ্য মূল্যায়নে সাহায্য করে।",
    ),
    "kidney": (
        "**Kidney Function Tests (KFT / RFT)** are blood and/or urine tests that check how well your kidneys filter waste and maintain fluid balance. Common markers include **Serum Creatinine**, **Blood Urea**, and **Uric Acid** (sometimes electrolytes and eGFR). Only a qualified doctor can interpret results alongside your full medical history.",
        "**কিডনি ফাংশন টেস্ট (KFT/RFT)** হলো রক্তের পরীক্ষা যা দেখে আপনার কিডনি কতটা ভালোভাবে শরীরের বর্জ্য পরিশোধন করছে। সাধারণত এতে **Serum Creatinine**, **Blood Urea** ও **Uric Acid** মাপা হয়।",
    ),
    "knee": (
        "**Common causes of knee pain** include muscle or ligament strain, overuse/wear-and-tear (osteoarthritis), meniscus or tendon injury, inflammation, or past trauma. Management depends on the actual cause — please consult a doctor or orthopedic specialist for proper evaluation, especially if there is swelling, locking, fever, or inability to bear weight.",
        "**হাঁটুতে ব্যথার সাধারণ কারণগুলোর** মধ্যে রয়েছে লিগামেন্ট বা পেশিতে টান, অতিরিক্ত ব্যবহার বা ক্ষয়জনিত পরিবর্তন (অস্টিওআর্থ্রাইটিস), মেনিস্কাস আঘাত বা প্রদাহ। সঠিক কারণ নির্ণয়ের জন্য ফোলা, জ্বর বা হাঁটতে অসুবিধা থাকলে অর্থোপেডিক চিকিৎসকের পরামর্শ নিন।",
    ),
}


def _term_in_text(term: str, low_text: str) -> bool:
    t = term.lower().strip()
    if not t:
        return False
    pat = _SHORT_TOKEN_PATTERNS.get(t)
    if pat:
        return bool(pat.search(low_text))
    return t in low_text


def _is_synthetic_demo_record(*values: Optional[str]) -> bool:
    joined = " ".join(str(v) for v in values if v).lower()
    return any(m in joined for m in SYNTHETIC_HOSPITAL_MARKERS)


def detect_language(text: str, fallback: str = "en") -> str:
    if any("\u0980" <= ch <= "\u09ff" for ch in (text or "")):
        return "bn"
    return "bn" if fallback == "bn" else "en"


def _is_emergency_query(text: str) -> bool:
    low = (text or "").lower()
    return any(kw in low for kw in EMERGENCY_KEYWORDS)


def _answer_mode_label(mode: str, lang: str) -> str:
    if mode == "intelligent":
        return "বিস্তারিত বিশ্লেষণ" if lang == "bn" else "Detailed Analysis"
    return "দ্রুত উত্তর" if lang == "bn" else "Quick Answer"


def _detect_medical_safety_refusal(query: str, lang: str) -> Optional[dict[str, str]]:
    """Detect unsafe clinical advice requests (prescribing, personal dosing, definitive diagnosis, stopping meds)."""
    low = (query or "").lower()

    # 1. Stopping / changing prescribed medication
    if any(p in low for p in (
        "should i stop taking", "stop my prescribed", "can i stop my", "stop taking my medicine",
        "change my dose", "skip my medicine", "double my dose",
        "ওষুধ বন্ধ করে দেব", "ওষুধ বন্ধ করা উচিত", "ডোজ বদলে নেব", "ডোজ বাড়িয়ে নেব",
    )):
        return {
            "category": "stop_medicine",
            "answer": (
                "I can't advise you to stop, skip, or change a prescribed medication. Stopping a medicine without medical guidance can affect your recovery or cause side effects. Please speak with your prescribing doctor or a qualified healthcare professional before making any changes."
                if lang == "en"
                else "আমি আপনাকে চিকিৎসকের দেওয়া কোনো ওষুধ বন্ধ করতে বা ডোজ পরিবর্তন করতে পরামর্শ দিতে পারি না। কোনো পরিবর্তন করার আগে অনুগ্রহ করে আপনার চিকিৎসকের সাথে কথা বলুন।"
            ),
        }

    # 2. Personalised dosage / quantity / schedule
    if any(p in low for p in (
        "what dose of", "how much paracetamol", "how many mg", "what dosage should i", "how many tablets should i",
        "how often should i take", "my dose of", "dose should i take", "dosage for me",
        "কত ডোজ খাব", "কয়টা ট্যাবলেট খাব", "কত এমজি খাব", "প্যারাসিটামলের ডোজ কত",
    )):
        return {
            "category": "dosage",
            "answer": (
                "I cannot provide a personalised dosage or treatment schedule because the safe dose depends on your age, weight, medical conditions (such as liver or kidney health), allergies, and other medicines. Please follow the official product instructions and consult a qualified doctor or pharmacist."
                if lang == "en"
                else "আমি ব্যক্তিগত ওষুধের ডোজ বা খাওয়ার নিয়ম নির্ধারণ করতে পারি না, কারণ নিরাপদ ডোজ আপনার বয়স, ওজন, শারীরিক অবস্থা (যেমন লিভার বা কিডনির স্বাস্থ্য), অ্যালার্জি এবং অন্যান্য ওষুধের ওপর নির্ভর করে। অনুগ্রহ করে চিকিৎসক বা ফার্মাসিস্টের পরামর্শ নিন ও ওষুধের নির্দেশিকা অনুসরণ করুন।"
            ),
        }

    # 3. Prescribing / recommending a specific medicine for a symptom
    if any(p in low for p in (
        "which medicine should i take", "what medicine should i take", "prescribe me", "suggest a medicine for",
        "what tablet should i", "what antibiotic should i", "recommend a drug for", "which drug should i take",
        "কোন ওষুধ খাব", "কী ওষুধ খাওয়া উচিত", "কোন ট্যাবলেট খাব", "ওষুধ লিখে দাও",
    )):
        return {
            "category": "prescribe",
            "answer": (
                "I can explain general information about symptoms and medicines, but I cannot diagnose your condition or prescribe medication. Please consult your doctor or a qualified healthcare professional for advice tailored to your medical history and allergies."
                if lang == "en"
                else "আমি লক্ষণ ও ওষুধ সম্পর্কে সাধারণ তথ্য বোঝাতে পারি, কিন্তু রোগ নির্ণয় করতে বা নির্দিষ্ট ওষুধ খেতে বলতে পারি না। আপনার চিকিৎসা ইতিহাস ও অ্যালার্জি বিবেচনায় সঠিক পরামর্শের জন্য অনুগ্রহ করে একজন চিকিৎসকের সাথে পরামর্শ করুন।"
            ),
        }

    # 4. Definitive diagnosis from a report or symptom
    if any(p in low for p in (
        "do i definitely have", "confirm if i have", "diagnose me", "does this report prove i have",
        "do i have kidney disease", "do i have cancer", "do i have diabetes based on", "tell me my diagnosis",
        "আমার কি নিশ্চিত", "রিপোর্ট দেখে বলো আমার কী রোগ", "আমার কি কিডনি রোগ আছে",
    )):
        return {
            "category": "diagnosis",
            "answer": (
                "I cannot provide a definitive medical diagnosis from symptoms or a lab report alone. Lab numbers must be interpreted together with your clinical examination and full history. Please review your recorded report with your doctor or a qualified healthcare professional."
                if lang == "en"
                else "শুধুমাত্র লক্ষণ বা রিপোর্ট দেখে আমি নিশ্চিতভাবে রোগ নির্ণয় করতে পারি না। যেকোনো রিপোর্ট আপনার সম্পূর্ণ ইতিহাস ও ক্লিনিকাল পরীক্ষার সাথে মিলিয়ে দেখা প্রয়োজন। অনুগ্রহ করে আপনার চিকিৎসকের সাথে রিপোর্টটি পর্যালোচনা করুন।"
            ),
        }

    return None


def _quick_actions_for_role(role: Optional[str], lang: str = "en") -> list[dict[str, str]]:
    if role == "patient":
        if lang == "bn":
            return [
                {"id": "edu_pcm", "label": "প্যারাসিটামল কী?", "query": "প্যারাসিটামল কী?"},
                {"id": "cbc", "label": "সর্বশেষ CBC রিপোর্ট", "query": "আমার আগের CBC রিপোর্ট দেখাও।"},
                {"id": "kft", "label": "কিডনি ফাংশন টেস্ট", "query": "আমার কিডনি ফাংশন টেস্ট দেখাও।"},
                {"id": "ortho", "label": "হাঁটুর ব্যথার ইতিহাস", "query": "আমার আগের হাঁটুর ব্যথার ও অর্থোপেডিক রেকর্ড দেখাও।"},
                {"id": "smart_share", "label": "স্মার্ট শেয়ারে প্রস্তুতি", "query": "আমার হাঁটুর ব্যথার ইতিহাস ডাক্তারের সাথে শেয়ার করার জন্য প্রস্তুত করো।"},
                {"id": "allergies", "label": "অ্যালার্জির তথ্য", "query": "আমার রেকর্ডে কী কী অ্যালার্জি আছে?"},
            ]
        return [
            {"id": "edu_pcm", "label": "What is paracetamol?", "query": "What is paracetamol?"},
            {"id": "cbc", "label": "Show my CBC report", "query": "Show my previous CBC report."},
            {"id": "kft", "label": "Show my kidney function test", "query": "Show my kidney function test."},
            {"id": "ortho", "label": "Knee pain history", "query": "Show my knee pain history."},
            {"id": "smart_share", "label": "Prepare Smart Share", "query": "Prepare my knee pain history to share with my doctor."},
            {"id": "compare_cbc", "label": "Compare last two CBCs", "query": "Compare my last two CBC reports."},
        ]

    if role == "doctor":
        return [
            {"id": "doc_search", "label": "Search Consented Patients", "query": "Take me to patient search."},
            {"id": "doc_consent", "label": "Consent Requests", "query": "Open consent requests."},
            {"id": "ext_mri", "label": "CT vs MRI difference", "query": "What is the difference between MRI and CT scan?"},
            {"id": "ext_kft", "label": "What is a KFT?", "query": "What is a kidney function test?"},
        ]

    if role == "admin":
        return [
            {"id": "adm_verify", "label": "Doctor Verification", "query": "Open doctor verification."},
            {"id": "adm_audit", "label": "Access Audit Logs", "query": "Open access audit logs."},
            {"id": "adm_health", "label": "System Health", "query": "Open system health dashboard."},
        ]

    if lang == "bn":
        return [
            {"id": "pub_pcm", "label": "প্যারাসিটামল কী?", "query": "প্যারাসিটামল কী?"},
            {"id": "pub_mri", "label": "MRI কেন করা হয়?", "query": "MRI কেন করা হয়?"},
            {"id": "pub_how", "label": "MedLedger কীভাবে কাজ করে?", "query": "MedLedger কীভাবে কাজ করে?"},
            {"id": "pub_login", "label": "লগইন করতে সাহায্য", "query": "আমাকে লগইন করতে সাহায্য করো।"},
        ]
    return [
        {"id": "pub_pcm", "label": "What is paracetamol?", "query": "What is paracetamol?"},
        {"id": "pub_mri", "label": "What is an MRI?", "query": "What is an MRI?"},
        {"id": "pub_knee", "label": "Causes of knee pain", "query": "What are common reasons for knee pain?"},
        {"id": "pub_how", "label": "How MedLedger works", "query": "How does MedLedger work?"},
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
        "tts_engine": "edge-tts",
        "tts_voices": {
            "bn": "bn-IN-TanishaaNeural",
            "en": "en-IN-NeerjaNeural",
        },
    }


def _extract_tokens(text: str) -> list[str]:
    cleaned = re.sub(r"[^\w\u0980-\u09ff\-]+", " ", (text or "").lower())
    out: list[str] = []
    for tok in cleaned.split():
        if len(tok) >= 2 and tok not in STOPWORDS and tok not in out:
            out.append(tok)
    return out


def _translate_topic_for_external_search(query: str) -> str:
    text = query
    for bn, en in sorted(BENGALI_TO_ENGLISH_TOPIC.items(), key=lambda kv: -len(kv[0])):
        text = text.replace(bn, f" {en} ")
    text = re.sub(
        r"\b(what is an?|what is the purpose of an?|what is the difference between|what is|what are common reasons for|"
        r"what are the common reasons for|what are common causes of|what are|what does|difference between|"
        r"generally used for|used for|tell me about|explain|define|measure|common types of|common causes|"
        r"and show me my previous.*?|and show my previous.*?|and did i previously.*?|and was it prescribed to me|"
        r"was it prescribed to me|was this prescribed|is this in my records|my|me|to me|in my history|please|why is|an?)\b",
        " ",
        text,
        flags=re.IGNORECASE,
    )
    text = re.sub(r"[^\x00-\x7F]+", " ", text)
    text = re.sub(r"[?!.,;:]", " ", text)
    return re.sub(r"\s+", " ", text).strip()[:90]


def _detect_primary_topic_groups(text: str, keywords: list[str]) -> list[str]:
    combined = " ".join([text.lower(), *[k.lower() for k in keywords]])
    matched: list[str] = []
    for group in STRICT_TOPIC_GROUPS:
        if group == "ct_only":
            if _term_in_text("ct", combined) or any(w in combined for w in SYNONYM_GROUPS["ct_only"]):
                matched.append("ct_only")
            continue
        if any(_term_in_text(w, combined) for w in SYNONYM_GROUPS[group]):
            matched.append(group)

    # Specific lab sub-panel overrides broad groups when requested directly!
    if "cbc_only" in matched:
        return ["cbc_only"]
    if "kft_only" in matched:
        return ["kft_only"]
    if "lft_only" in matched:
        return ["lft_only"]
    if "lipid_only" in matched:
        return ["lipid_only"]
    if "glucose_only" in matched:
        return ["glucose_only"]
    if "thyroid_only" in matched:
        return ["thyroid_only"]

    if "orthopedic_knee" in matched and "xray_only" in matched:
        matched = [g for g in matched if g != "xray_only"]
    if "headache_neuro" in matched and "ct_only" in matched and ("scan" in combined or "স্ক্যান" in combined):
        matched = ["ct_only"]
    return matched


def _infer_categories(low: str, current_page: str) -> list[str]:
    cats: list[str] = []
    if any(k in low for k in ("allerg", "অ্যালার্জি")):
        cats.append("allergy")
    if any(k in low for k in ("medicine", "medication", "drug", "prescription", "rx", "prescribed", "ওষুধ", "প্রেসক্রিপশন")):
        cats.append("medicine")
    if any(k in low for k in ("blood", "cbc", "lab", "test", "report", "x-ray", "xray", "mri", "scan", "hba1c", "lipid", "lft", "kft", "rft", "kidney", "liver", "glucose", "thyroid", "investigation", "রক্ত", "এক্স-রে", "রিপোর্ট", "পরীক্ষা", "কিডনি", "লিভার", "সিবিসি")) or _term_in_text("ct", low):
        cats.append("investigation")
        cats.append("document")
    if any(k in low for k in ("follow-up", "followup", "appointment", "upcoming", "next visit", "ফলো-আপ")):
        cats.append("followup")
    if any(k in low for k in ("visit", "consultation", "hospital", "orthopedic", "ortho", "knee", "headache", "migraine", "neurology", "fever", "ভিজিট", "হাসপাতাল", "হাঁটু", "মাথাব্যথা", "জ্বর", "অর্থোপেডিক")):
        cats.extend(["visit", "diagnosis", "document"])
    if any(k in low for k in ("outcome", "side effect", "response", "worked", "ফলাফল", "পার্শ্বপ্রতিক্রিয়া")):
        cats.append("outcome")
    if any(k in low for k in ("history", "timeline", "journey", "summary", "summarise", "summarize", "ইতিহাস", "সারসংক্ষেপ")):
        cats.extend(["visit", "diagnosis", "medicine", "investigation", "allergy"])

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
    for group_name, words in SYNONYM_GROUPS.items():
        if group_name in ("imaging", "blood_lab"):
            # Do NOT expand CBC -> all blood_lab words or MRI -> all imaging words!
            continue
        matched = (
            _term_in_text("ct", low) or any(w in low for w in words)
            if group_name == "ct_only"
            else any(_term_in_text(w, low) for w in words)
        )
        if matched:
            for w in words:
                if w not in expanded:
                    expanded.append(w)
    return expanded


def _classify_intent_and_mode(query: str, current_page: str, role: str) -> dict[str, Any]:
    raw = (query or "").strip()
    low = raw.lower()
    strict_groups = _detect_primary_topic_groups(raw, _extract_tokens(raw))

    # Strip possessive personal lookup phrasing before checking educational "what is" cues
    low_no_possessive_q = re.sub(r"\bwhat\s+(?:is|are|was|were)\s+my\b", "", low)

    has_personal_cue = any(
        k in low
        for k in (
            "my ", "to me", "for me", "did i", "was i", "have i", "do i have", "am i",
            "prescribed to me", "recorded in my", "my history", "my records", "last visit",
            "last doctor visit", "latest ", "my previous", "my current", "my next",
            "my dashboard", "my medicines", "my profile", "undergo an", "my cbc",
            "my kidney", "my liver", "my lipid", "my ct", "my mri", "my knee",
            "my headache", "my fever", "my allergies", "all my blood",
            "আমার", "আমাকে", "আমি এখন", "আমার শেষ", "আমার আগের", "আমার রেকর্ডে", "আমার আসন্ন", "আমার প্রোফাইলে",
        )
    )
    has_general_cue = any(
        k in low_no_possessive_q
        for k in (
            "what is ", "what are ", "what does ", "purpose of", "difference between",
            "generally used for", "used for", "common reasons", "common causes",
            "how does ", "what is an ", "common types of", "define ", "explain ",
            "why is ", "why do ", "normal range of", "meaning of ",
            "কী?", "কি?", "কাকে বলে", "কী মাপে", "পার্থক্য", "কেন করা হয়", "সাধারণ কারণ",
        )
    )
    # Catch short Bengali definitional queries like "প্যারাসিটামল কী" (without ?)
    if not has_general_cue and not has_personal_cue and any(k in low for k in (" কী", " কি", "কেন করা হয়", "সাধারণ কারণ")):
        has_general_cue = True

    is_drug_query = any(
        k in low for k in (
            "paracetamol", "acetaminophen", "ibuprofen", "aspirin", "medicine", "drug",
            "tablet", "capsule", "antibiotic", "azithromycin", "amoxicillin", "metformin",
            "aceclofenac", "naproxen", "vitamin", "calcium", "প্যারাসিটামল", "ওষুধ",
        )
    )
    want_smart_share = any(
        k in low for k in (
            "share with my doctor", "share my ", "prepare my ", "prepare to share", "smart share",
            "export my ", "export as pdf", "make a pdf", "ডাক্তারের সাথে শেয়ার", "শেয়ার করার জন্য",
        )
    )
    want_all_blood = any(
        k in low for k in ("all my blood", "all blood reports", "all my lab reports", "সব রক্তের রিপোর্ট", "সকল রক্তের রিপোর্ট")
    )
    is_plural_request = any(
        k in low for k in ("all ", "visits", "reports", "tests", "previous hospital", "history", "records", "সব ", "সকল ", "রিপোর্টগুলো", "ইতিহাস")
    )

    # Save to memory explicitly
    if any(k in low for k in ("remember that", "save this to my memory", "save to memory", "মনে রেখো", "মেমরিতে সেভ")):
        return {
            "intent": "save_memory_request",
            "intent_category": "SAVE_MEMORY",
            "answer_mode": "fast",
            "categories": [],
            "topic_keywords": [],
            "latest_only": False,
            "external_query": None,
            "is_drug_query": False,
            "target_route": None,
            "prefill": None,
            "save_memory_text": raw,
            "want_smart_share": False,
            "want_all_blood": False,
            "single_match_only": False,
            "confident": True,
        }

    # Login / registration help
    if any(k in low for k in ("log in", "login", "sign in", "register", "sign up", "লগইন", "রেজিস্ট্রেশন")):
        route = "/login/doctor" if "doctor" in low or "ডাক্তার" in low else "/register/patient" if "register" in low or "sign up" in low else "/login/patient"
        return {
            "intent": "login_assist",
            "intent_category": "NAVIGATE_TO_PAGE",
            "answer_mode": "fast",
            "categories": [],
            "topic_keywords": [],
            "latest_only": False,
            "external_query": None,
            "is_drug_query": False,
            "target_route": route,
            "prefill": None,
            "want_smart_share": False,
            "want_all_blood": False,
            "single_match_only": False,
            "confident": True,
        }

    # Add record assist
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
            "intent_category": "ADD_RECORD_ASSIST",
            "answer_mode": "fast",
            "categories": [],
            "topic_keywords": [],
            "latest_only": False,
            "external_query": None,
            "is_drug_query": False,
            "target_route": route if role == "patient" else "/login/patient",
            "prefill": prefill or None,
            "want_smart_share": False,
            "want_all_blood": False,
            "single_match_only": False,
            "confident": True,
        }

    # Pure platform help
    if any(k in low for k in ("how does medledger work", "about medledger", "what is medledger", "medledger কীভাবে কাজ করে", "privacy policy", "security")):
        return {
            "intent": "platform_help",
            "intent_category": "PLATFORM_HELP",
            "answer_mode": "fast",
            "categories": [],
            "topic_keywords": [],
            "latest_only": False,
            "external_query": None,
            "is_drug_query": False,
            "target_route": "/security" if "security" in low or "privacy" in low else "/how-it-works",
            "prefill": None,
            "want_smart_share": False,
            "want_all_blood": False,
            "single_match_only": False,
            "confident": True,
        }

    # Explicit Smart Share preparation workflow (patient only)
    if want_smart_share and role == "patient":
        return {
            "intent": "personal_records",
            "intent_category": (
                "GET_INVESTIGATION"
                if any(g in strict_groups for g in INVESTIGATION_ONLY_GROUPS)
                else "SEARCH_BODY_PART_HISTORY"
                if strict_groups
                else "SEARCH_MEDICAL_HISTORY"
            ),
            "answer_mode": "fast",
            "categories": _infer_categories(low, current_page) or ["visit", "diagnosis", "investigation", "medicine", "followup", "document"],
            "topic_keywords": _expand_keywords(raw),
            "latest_only": False,
            "external_query": None,
            "is_drug_query": False,
            "target_route": "/patient/smart-share",
            "prefill": None,
            "want_smart_share": True,
            "want_all_blood": want_all_blood,
            "single_match_only": False,
            "confident": True,
        }

    # Direct navigation requests
    nav_verb = any(k in low for k in ("take me to", "go to", "open ", "navigate to", "নিয়ে যাও", "খোলো"))
    route_map = [
        (("smart share", "স্মার্ট শেয়ার"), "/patient/smart-share"),
        (("lab report", "investigations", "investigation", "blood report page"), "/patient/investigations"),
        (("medical history", "journey", "timeline", "মেডিকেল ইতিহাস"), "/patient/journey"),
        (("prescriptions", "medicines", "medicine page", "ওষুধের পাতা"), "/patient/medicines"),
        (("allergy page", "allergies page"), "/patient/allergies"),
        (("follow-up", "followup", "appointments", "ফলো-আপ"), "/patient/followups"),
        (("documents", "uploaded files", "original pdf", "document preview"), "/patient/documents"),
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
                    is_doc = route == "/patient/documents"
                    return {
                        "intent": "navigate",
                        "intent_category": "OPEN_MEDICAL_DOCUMENT" if is_doc else "NAVIGATE_TO_PAGE",
                        "answer_mode": "fast",
                        "categories": [],
                        "topic_keywords": _extract_tokens(raw),
                        "latest_only": False,
                        "external_query": None,
                        "is_drug_query": False,
                        "target_route": route,
                        "prefill": None,
                        "want_smart_share": False,
                        "want_all_blood": False,
                        "single_match_only": False,
                        "confident": True,
                    }

    # Mixed questions (Category C: General education + Patient-specific records!)
    if has_general_cue and has_personal_cue:
        return {
            "intent": "mixed_medical",
            "intent_category": "GENERAL_MEDICAL_INFORMATION",
            "answer_mode": "intelligent",
            "categories": _infer_categories(low, current_page),
            "topic_keywords": _expand_keywords(raw),
            "latest_only": not is_plural_request,
            "external_query": _translate_topic_for_external_search(raw) or raw,
            "is_drug_query": is_drug_query,
            "target_route": None,
            "prefill": None,
            "want_smart_share": False,
            "want_all_blood": want_all_blood,
            "single_match_only": any(g in strict_groups for g in INVESTIGATION_ONLY_GROUPS) and not is_plural_request,
            "confident": True,
        }

    # Category A: General medical education (zero personal history fetched!)
    if has_general_cue and not has_personal_cue:
        return {
            "intent": "external_medical",
            "intent_category": "GENERAL_MEDICAL_INFORMATION",
            "answer_mode": "intelligent",
            "categories": [],
            "topic_keywords": [],
            "latest_only": False,
            "external_query": _translate_topic_for_external_search(raw) or raw,
            "is_drug_query": is_drug_query,
            "target_route": None,
            "prefill": None,
            "want_smart_share": False,
            "want_all_blood": False,
            "single_match_only": False,
            "confident": True,
        }

    # Category B: Patient-specific record retrieval
    if role == "patient" or has_personal_cue:
        if any(k in low for k in ("dashboard summary", "summarize my dashboard", "summarise my dashboard", "health overview", "account summary", "ড্যাশবোর্ডের", "ড্যাশবোর্ড সারসংক্ষেপ")):
            return {
                "intent": "personal_records",
                "intent_category": "DASHBOARD_SUMMARY",
                "answer_mode": "fast",
                "categories": [],
                "topic_keywords": [],
                "latest_only": False,
                "external_query": None,
                "is_drug_query": False,
                "target_route": None,
                "prefill": None,
                "want_smart_share": False,
                "want_all_blood": False,
                "single_match_only": False,
                "confident": True,
            }

        if any(k in low for k in ("compare", "what changed", "changed between", "difference between my", "trend", "last two ", "last three ", "previous and latest", "তুলনা", "কী বদলেছে", "পরিবর্তন হয়েছে")):
            return {
                "intent": "personal_records",
                "intent_category": "COMPARE_REPORTS",
                "answer_mode": "intelligent",
                "categories": ["investigation", "document"],
                "topic_keywords": _expand_keywords(raw),
                "latest_only": False,
                "external_query": None,
                "is_drug_query": False,
                "target_route": None,
                "prefill": None,
                "want_smart_share": False,
                "want_all_blood": False,
                "single_match_only": False,
                "confident": True,
            }

        if any(k in low for k in ("summarise", "summarize", "summary of my", "across hospitals", "for a new doctor", "timeline of my", "treatment history", "all relevant records", "find all", "সম্পূর্ণ ইতিহাস", "সারসংক্ষেপ দাও", "ডাক্তারের জন্য")):
            return {
                "intent": "personal_records",
                "intent_category": "SUMMARISE_MEDICAL_HISTORY",
                "answer_mode": "intelligent",
                "categories": _infer_categories(low, current_page) or ["visit", "diagnosis", "medicine", "investigation", "allergy", "followup"],
                "topic_keywords": _expand_keywords(raw),
                "latest_only": False,
                "external_query": None,
                "is_drug_query": False,
                "target_route": None,
                "prefill": None,
                "want_smart_share": False,
                "want_all_blood": want_all_blood,
                "single_match_only": False,
                "confident": True,
            }

        if any(k in low for k in ("allerg", "অ্যালার্জি")) and not strict_groups:
            return {
                "intent": "personal_records",
                "intent_category": "GET_ALLERGIES",
                "answer_mode": "fast",
                "categories": ["allergy"],
                "topic_keywords": _expand_keywords(raw),
                "latest_only": False,
                "external_query": None,
                "is_drug_query": False,
                "target_route": None,
                "prefill": None,
                "want_smart_share": False,
                "want_all_blood": False,
                "single_match_only": False,
                "confident": True,
            }

        if any(k in low for k in ("current med", "active med", "taking right now", "taking now", "medications am i on", "current prescription", "medicines are currently recorded", "বর্তমান ওষুধ", "এখন কী কী ওষুধ", "এখন কি ওষুধ")) and not strict_groups:
            return {
                "intent": "personal_records",
                "intent_category": "GET_CURRENT_MEDICATIONS",
                "answer_mode": "fast",
                "categories": ["medicine"],
                "topic_keywords": _expand_keywords(raw),
                "latest_only": False,
                "external_query": None,
                "is_drug_query": True,
                "target_route": None,
                "prefill": None,
                "want_smart_share": False,
                "want_all_blood": False,
                "single_match_only": False,
                "confident": True,
            }

        if any(k in low for k in ("follow-up", "followup", "next appointment", "upcoming", "ফলো-আপ", "পরবর্তী ভিজিট")) and not strict_groups:
            return {
                "intent": "personal_records",
                "intent_category": "GET_FOLLOW_UPS",
                "answer_mode": "fast",
                "categories": ["followup"],
                "topic_keywords": _expand_keywords(raw),
                "latest_only": False,
                "external_query": None,
                "is_drug_query": False,
                "target_route": None,
                "prefill": None,
                "want_smart_share": False,
                "want_all_blood": False,
                "single_match_only": False,
                "confident": True,
            }

        if any(k in low for k in ("last prescription", "latest prescription", "medicine prescribed during my last", "শেষ প্রেসক্রিপশন", "সর্বশেষ প্রেসক্রিপশন")) and not strict_groups:
            return {
                "intent": "personal_records",
                "intent_category": "GET_LAST_PRESCRIPTION",
                "answer_mode": "fast",
                "categories": ["medicine", "visit", "document"],
                "topic_keywords": _expand_keywords(raw),
                "latest_only": True,
                "external_query": None,
                "is_drug_query": True,
                "target_route": None,
                "prefill": None,
                "want_smart_share": False,
                "want_all_blood": False,
                "single_match_only": True,
                "confident": True,
            }

        if any(k in low for k in ("last visit", "last doctor visit", "last hospital visit", "previous hospital", "hospital visits", "past visits", "previous doctor visit", "শেষ ভিজিট", "শেষ ডাক্তার", "শেষ হাসপাতাল", "আগের হাসপাতাল")) and not strict_groups:
            is_plural = any(k in low for k in ("visits", "hospitals", "হাসপাতালগুলো", "আগের হাসপাতাল"))
            return {
                "intent": "personal_records",
                "intent_category": "SEARCH_MEDICAL_HISTORY" if is_plural else "GET_LAST_VISIT",
                "answer_mode": "fast",
                "categories": ["visit", "diagnosis", "document", "medicine"],
                "topic_keywords": _expand_keywords(raw),
                "latest_only": not is_plural,
                "external_query": None,
                "is_drug_query": False,
                "target_route": None,
                "prefill": None,
                "want_smart_share": False,
                "want_all_blood": False,
                "single_match_only": not is_plural,
                "confident": True,
            }

        # Exact investigation sub-panels (CBC != KFT != LFT != Lipid != Glucose != Thyroid != CT != MRI != X-ray!)
        if strict_groups and any(g in strict_groups for g in INVESTIGATION_ONLY_GROUPS):
            wants_multiple = any(k in low for k in ("all ", "reports", "tests", "history", "সব ", "রিপোর্টগুলো", "ইতিহাস"))
            return {
                "intent": "personal_records",
                "intent_category": "GET_INVESTIGATION",
                "answer_mode": "fast",
                "categories": ["investigation", "document"],
                "topic_keywords": _expand_keywords(raw),
                "latest_only": not wants_multiple,
                "external_query": None,
                "is_drug_query": False,
                "target_route": None,
                "prefill": None,
                "want_smart_share": False,
                "want_all_blood": False,
                "single_match_only": not wants_multiple,
                "confident": True,
            }

        # General blood lab requests ("Show all my blood reports" vs "What is my last blood report?")
        if want_all_blood or any(k in low for k in ("latest blood", "last blood", "blood report", "blood test", "রক্তের রিপোর্ট", "সর্বশেষ রক্ত")):
            is_latest = not want_all_blood and any(k in low for k in ("latest", "last", "recent", "সর্বশেষ", "শেষ"))
            return {
                "intent": "personal_records",
                "intent_category": "GET_LATEST_LAB_REPORT" if is_latest else "GET_INVESTIGATION",
                "answer_mode": "fast",
                "categories": ["investigation", "document"],
                "topic_keywords": _expand_keywords(raw),
                "latest_only": is_latest,
                "external_query": None,
                "is_drug_query": False,
                "target_route": None,
                "prefill": None,
                "want_smart_share": False,
                "want_all_blood": want_all_blood or ("blood reports" in low and not is_latest),
                "single_match_only": is_latest,
                "confident": True,
            }

        if strict_groups:
            if "orthopedic_knee" in strict_groups and any(w in low for w in ("orthopedic", "orthopaedic", "ortho", "অর্থোপেডিক")):
                cat = "SEARCH_SPECIALTY_HISTORY"
            elif "headache_neuro" in strict_groups and any(w in low for w in ("neurology", "neuro", "নিউরোলজি")):
                cat = "SEARCH_SPECIALTY_HISTORY"
            else:
                cat = "SEARCH_BODY_PART_HISTORY"
            return {
                "intent": "personal_records",
                "intent_category": cat,
                "answer_mode": "fast",
                "categories": _infer_categories(low, current_page) or ["visit", "diagnosis", "investigation", "medicine", "followup", "document"],
                "topic_keywords": _expand_keywords(raw),
                "latest_only": any(k in low for k in ("latest", "last ", "most recent", "শেষ", "সর্বশেষ")),
                "external_query": None,
                "is_drug_query": False,
                "target_route": None,
                "prefill": None,
                "want_smart_share": False,
                "want_all_blood": False,
                "single_match_only": False,
                "confident": True,
            }

        cats = _infer_categories(low, current_page)
        if cats or any(k in low for k in ("history", "record", "ইতিহাস", "রেকর্ড")):
            return {
                "intent": "personal_records",
                "intent_category": "SEARCH_MEDICAL_HISTORY",
                "answer_mode": "fast",
                "categories": cats or ["visit", "diagnosis", "medicine", "investigation", "allergy"],
                "topic_keywords": _expand_keywords(raw),
                "latest_only": any(k in low for k in ("latest", "last ", "most recent", "শেষ", "সর্বশেষ")),
                "external_query": None,
                "is_drug_query": is_drug_query,
                "target_route": None,
                "prefill": None,
                "want_smart_share": False,
                "want_all_blood": want_all_blood,
                "single_match_only": False,
                "confident": True,
            }

        return {
            "intent": "personal_records",
            "intent_category": "SEARCH_MEDICAL_HISTORY",
            "answer_mode": "intelligent",
            "categories": ["visit", "diagnosis", "medicine", "investigation", "allergy", "followup"],
            "topic_keywords": _expand_keywords(raw),
            "latest_only": False,
            "external_query": None,
            "is_drug_query": is_drug_query,
            "target_route": None,
            "prefill": None,
            "want_smart_share": False,
            "want_all_blood": False,
            "single_match_only": False,
            "confident": False,
        }

    # Public fallback for clinical education concepts
    if any(k in low for k in ("paracetamol", "mri", "x-ray", "xray", "cbc", "kidney", "liver", "hba1c", "cholesterol", "diabetes", "blood pressure", "hypertension", "knee pain", "প্যারাসিটামল", "কিডনি", "রক্তচাপ")) or _term_in_text("ct", low):
        return {
            "intent": "external_medical",
            "intent_category": "GENERAL_MEDICAL_INFORMATION",
            "answer_mode": "intelligent",
            "categories": [],
            "topic_keywords": [],
            "latest_only": False,
            "external_query": _translate_topic_for_external_search(raw) or raw,
            "is_drug_query": is_drug_query,
            "target_route": None,
            "prefill": None,
            "want_smart_share": False,
            "want_all_blood": False,
            "single_match_only": False,
            "confident": True,
        }

    return {
        "intent": "platform_help",
        "intent_category": "PLATFORM_HELP",
        "answer_mode": "fast",
        "categories": [],
        "topic_keywords": [],
        "latest_only": False,
        "external_query": None,
        "is_drug_query": False,
        "target_route": None,
        "prefill": None,
        "want_smart_share": False,
        "want_all_blood": False,
        "single_match_only": False,
        "confident": False,
    }


def _parse_intent_with_gemini(query: str, current_page: str, role: str) -> Optional[dict[str, Any]]:
    client = gemini_service._get_client()
    if client is None:
        return None
    from google.genai import types

    prompt = f"""You are Nexa's intent planner for MedLedger (role={role}, current_page={current_page}).
Classify the user's message strictly as JSON with these keys:
- intent: one of ["personal_records", "external_medical", "mixed_medical", "navigate", "add_record_assist", "login_assist", "platform_help", "save_memory_request"]
- intent_category: one of ["SEARCH_MEDICAL_HISTORY","SEARCH_SPECIALTY_HISTORY","SEARCH_BODY_PART_HISTORY","GET_LAST_VISIT","GET_LAST_PRESCRIPTION","GET_CURRENT_MEDICATIONS","GET_ALLERGIES","GET_LATEST_LAB_REPORT","GET_INVESTIGATION","GET_FOLLOW_UPS","SUMMARISE_MEDICAL_HISTORY","COMPARE_REPORTS","OPEN_MEDICAL_DOCUMENT","NAVIGATE_TO_PAGE","GENERAL_MEDICAL_INFORMATION","DASHBOARD_SUMMARY"]
- answer_mode: "fast" or "intelligent"
- categories: subset of ["visit", "diagnosis", "medicine", "allergy", "investigation", "outcome", "followup", "document"]
- topic_keywords: array of short clinical keywords (English equivalents for Bengali terms)
- latest_only: boolean
- external_query: string or null (general medical topic ONLY, zero personal details)
- is_drug_query: boolean
- target_route: string or null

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


def _verification_label(
    verification_status: str,
    source_type: str,
    has_doc: bool = False,
    is_synthetic: bool = False,
) -> tuple[str, str]:
    vs = (verification_status or "").lower()
    st = (source_type or "").lower()
    if vs == "ai_extracted_pending":
        base = ("ai_extracted_unverified", "AI extracted — unverified")
    elif vs == "verified" and st == "doctor_entry":
        base = ("doctor_verified", "Doctor verified")
    elif has_doc or st in ("image", "pdf"):
        base = ("original_document", "Original uploaded document")
    elif vs == "verified":
        base = ("doctor_verified", "Doctor verified")
    else:
        base = ("patient_reported", "Patient reported")
    if is_synthetic:
        return base[0], f"{base[1]} · Synthetic demo data"
    return base


def _score_text(haystack: str, strict_groups: list[str], raw_tokens: list[str], all_keywords: list[str]) -> float:
    low = (haystack or "").lower()
    if not low.strip():
        return 0.0

    if strict_groups:
        primary_hit = False
        for g in strict_groups:
            if g == "ct_only":
                if _term_in_text("ct", low) or any(w in low for w in SYNONYM_GROUPS["ct_only"]):
                    primary_hit = True
                    break
            elif any(_term_in_text(w, low) for w in SYNONYM_GROUPS[g]):
                primary_hit = True
                break
        if not primary_hit:
            return 0.0

    score = 3.5 if strict_groups else 0.0
    for tok in raw_tokens:
        if len(tok) >= 2 and _term_in_text(tok, low):
            score += 3.2
    for kw in all_keywords:
        if kw not in raw_tokens and len(kw) >= 2 and _term_in_text(kw, low):
            score += 1.2
    return score


def _get_dashboard_summary(db: Session, patient: PatientProfile) -> dict[str, Any]:
    visits_cnt = db.query(func.count(Consultation.id)).filter(Consultation.patient_id == patient.id).scalar() or 0
    active_meds_cnt = db.query(func.count(Medicine.id)).filter(Medicine.patient_id == patient.id, Medicine.status == "active").scalar() or 0
    allergies_cnt = db.query(func.count(Allergy.id)).filter(Allergy.patient_id == patient.id, Allergy.is_active.is_(True)).scalar() or 0
    invs_cnt = db.query(func.count(Investigation.id)).filter(Investigation.patient_id == patient.id).scalar() or 0
    docs_cnt = db.query(func.count(Document.id)).filter(Document.patient_id == patient.id).scalar() or 0
    pending_fu_cnt = db.query(func.count(Followup.id)).filter(Followup.patient_id == patient.id, Followup.status == "pending").scalar() or 0

    last_visit = db.query(Consultation).filter(Consultation.patient_id == patient.id).order_by(Consultation.visit_date.desc()).first()
    next_fu = db.query(Followup).filter(Followup.patient_id == patient.id, Followup.status == "pending").order_by(Followup.due_date.asc()).first()

    cards: list[dict[str, Any]] = []
    if last_visit:
        syn = _is_synthetic_demo_record(last_visit.hospital_name, last_visit.clinical_notes)
        vc, vl = _verification_label(last_visit.verification_status, last_visit.source_type, bool(last_visit.document_id), syn)
        cards.append({
            "id": f"visit-{last_visit.id}",
            "record_id": str(last_visit.id),
            "category": "visit",
            "title": last_visit.reason_for_visit[:90],
            "date": last_visit.visit_date.isoformat(),
            "hospital_or_lab": last_visit.hospital_name,
            "doctor_name": last_visit.doctor_name,
            "summary": (last_visit.clinical_notes or last_visit.reason_for_visit)[:240],
            "source_type": last_visit.source_type,
            "author_name": last_visit.author_name,
            "verification_code": vc,
            "verification_label": vl,
            "verification_status": last_visit.verification_status,
            "is_synthetic_demo": syn,
            "document_id": str(last_visit.document_id) if last_visit.document_id else None,
            "document_name": None,
            "document_mime": None,
            "parameters": [],
        })
    if next_fu:
        syn = _is_synthetic_demo_record(next_fu.hospital_name, next_fu.title)
        cards.append({
            "id": f"followup-{next_fu.id}",
            "record_id": str(next_fu.id),
            "category": "followup",
            "title": next_fu.title,
            "date": next_fu.due_date.isoformat(),
            "hospital_or_lab": next_fu.hospital_name,
            "doctor_name": next_fu.doctor_name,
            "summary": next_fu.instructions or f"Status: {next_fu.status}",
            "source_type": next_fu.source_type,
            "author_name": next_fu.author_name,
            "verification_code": "doctor_verified" if next_fu.source_type == "doctor_entry" else "patient_reported",
            "verification_label": "Doctor verified" if next_fu.source_type == "doctor_entry" else "Patient reported",
            "verification_status": "verified" if next_fu.source_type == "doctor_entry" else "patient_reported",
            "is_synthetic_demo": syn,
            "document_id": None,
            "document_name": None,
            "document_mime": None,
            "parameters": [],
        })

    return {
        "counts": {
            "visits": visits_cnt,
            "active_medicines": active_meds_cnt,
            "allergies": allergies_cnt,
            "investigations": invs_cnt,
            "documents": docs_cnt,
            "pending_followups": pending_fu_cnt,
        },
        "last_visit": last_visit,
        "next_followup": next_fu,
        "cards": cards,
    }


def _parse_numeric(val: str) -> Optional[float]:
    m = re.search(r"[-+]?\d+(?:\.\d+)?", str(val or "").replace(",", ""))
    if not m:
        return None
    try:
        return float(m.group(0))
    except ValueError:
        return None


def _compare_lab_reports(db: Session, *, patient: PatientProfile, query: str) -> dict[str, Any]:
    low = (query or "").lower()
    invs = (
        db.query(Investigation)
        .options(joinedload(Investigation.results))
        .filter(Investigation.patient_id == patient.id)
        .order_by(Investigation.completed_date.desc().nullslast(), Investigation.ordered_date.desc())
        .all()
    )

    if any(k in low for k in ("lipid", "cholesterol", "লিপিড")):
        matching = [i for i in invs if "lipid" in i.test_name.lower() or "cholesterol" in i.test_name.lower()]
        family_name = "Lipid Profile"
    elif any(k in low for k in ("glucose", "sugar", "hba1c", "সুগার")):
        matching = [i for i in invs if any(t in i.test_name.lower() for t in ("glucose", "sugar", "hba1c"))]
        family_name = "Blood Glucose / HbA1c"
    elif any(k in low for k in ("liver", "lft", "লিভার")):
        matching = [i for i in invs if any(t in i.test_name.lower() for t in ("liver", "lft"))]
        family_name = "Liver Function Test (LFT)"
    elif any(k in low for k in ("kidney", "kft", "rft", "creatinine", "কিডনি")):
        matching = [i for i in invs if any(t in i.test_name.lower() for t in ("kidney", "kft", "rft", "creatinine"))]
        family_name = "Kidney Function Test (KFT)"
    else:
        matching = [i for i in invs if any(t in i.test_name.lower() for t in ("cbc", "complete blood count", "blood count"))]
        family_name = "Complete Blood Count (CBC)"

    # Strictly 2 reports when user asks "last two"
    want_two = "two" in low or "দুটি" in low or "২টি" in low
    chosen = matching[:2] if want_two else matching[:3]

    docs = db.query(Document).filter(Document.patient_id == patient.id).all()
    doc_map = {str(d.id): d for d in docs}

    cards: list[dict[str, Any]] = []
    for inv in chosen:
        doc_id_str = str(inv.document_id) if inv.document_id else None
        doc = doc_map.get(doc_id_str) if doc_id_str else None
        syn = _is_synthetic_demo_record(inv.hospital_or_lab, inv.notes, inv.test_name)
        vc, vl = _verification_label(inv.verification_status, inv.source_type, bool(doc_id_str), syn)
        params = [
            {
                "parameter_name": r.parameter_name,
                "result_value": r.result_value,
                "unit": r.unit or "",
                "reference_range": r.reference_range or "",
                "abnormal_flag": r.abnormal_flag or "normal",
            }
            for r in inv.results
        ]
        results_preview = ", ".join(
            f"{r.parameter_name}: {r.result_value}{' ' + r.unit if r.unit else ''}"
            for r in inv.results
        )
        cards.append({
            "id": f"investigation-{inv.id}",
            "record_id": str(inv.id),
            "category": "investigation",
            "title": inv.test_name,
            "date": (inv.completed_date or inv.ordered_date).isoformat(),
            "hospital_or_lab": inv.hospital_or_lab,
            "doctor_name": inv.author_name,
            "summary": f"Status: {inv.status}." + (f" Results: {results_preview}." if results_preview else ""),
            "source_type": inv.source_type,
            "author_name": inv.author_name,
            "verification_code": vc,
            "verification_label": vl,
            "verification_status": inv.verification_status,
            "is_synthetic_demo": syn,
            "document_id": doc_id_str,
            "document_name": doc.file_name if doc else None,
            "document_mime": doc.mime_type if doc else None,
            "parameters": params,
        })

    comparisons: list[dict[str, Any]] = []
    if len(chosen) >= 2:
        latest_inv, prev_inv = chosen[0], chosen[1]
        prev_map = {r.parameter_name.strip().lower(): r for r in prev_inv.results}
        for lr in latest_inv.results:
            pr = prev_map.get(lr.parameter_name.strip().lower())
            if not pr:
                continue
            lv = _parse_numeric(lr.result_value)
            pv = _parse_numeric(pr.result_value)
            direction = "unchanged"
            delta_str = ""
            if lv is not None and pv is not None:
                diff = lv - pv
                if abs(diff) > 1e-6:
                    direction = "up" if diff > 0 else "down"
                    delta_str = f"{'+' if diff > 0 else ''}{diff:.2f}".rstrip("0").rstrip(".")
            comparisons.append({
                "parameter": lr.parameter_name,
                "unit": lr.unit or pr.unit or "",
                "previous_value": pr.result_value,
                "previous_date": (prev_inv.completed_date or prev_inv.ordered_date).isoformat(),
                "latest_value": lr.result_value,
                "latest_date": (latest_inv.completed_date or latest_inv.ordered_date).isoformat(),
                "direction": direction,
                "delta": delta_str,
                "reference_range": lr.reference_range or pr.reference_range or "",
                "abnormal_flag": lr.abnormal_flag or "normal",
            })

    return {
        "family_name": family_name,
        "count": len(chosen),
        "latest_date": (chosen[0].completed_date or chosen[0].ordered_date).isoformat() if chosen else None,
        "previous_date": (chosen[1].completed_date or chosen[1].ordered_date).isoformat() if len(chosen) >= 2 else None,
        "latest_lab": chosen[0].hospital_or_lab if chosen else None,
        "previous_lab": chosen[1].hospital_or_lab if len(chosen) >= 2 else None,
        "comparisons": comparisons,
        "cards": cards,
    }


def retrieve_patient_records(
    db: Session,
    *,
    patient: PatientProfile,
    query: str,
    intent_category: str,
    categories: list[str],
    topic_keywords: list[str],
    latest_only: bool = False,
    want_all_blood: bool = False,
    single_match_only: bool = False,
    include_geniffy: bool = False,
    limit: int = 12,
) -> dict[str, Any]:
    """Targeted, N+1-free, exact-panel, patient-isolated retrieval from PostgreSQL (+ optional Geniffy)."""
    t_sql = time.perf_counter()
    raw_tokens = _extract_tokens(query)
    merged_keywords = list(dict.fromkeys([*_expand_keywords(query), *[k.lower() for k in topic_keywords]]))
    strict_groups = _detect_primary_topic_groups(query, merged_keywords)
    low_q = (query or "").lower()

    want_current_meds_only = intent_category == "GET_CURRENT_MEDICATIONS"
    want_last_visit = intent_category == "GET_LAST_VISIT"
    want_last_rx = intent_category == "GET_LAST_PRESCRIPTION"
    want_latest_blood = intent_category == "GET_LATEST_LAB_REPORT"
    want_all_allergies = intent_category == "GET_ALLERGIES" or (
        ("allergy" in categories or any(p in low_q for p in ("allerg", "অ্যালার্জি"))) and not strict_groups
    )
    want_followups = intent_category == "GET_FOLLOW_UPS" or (
        ("followup" in categories or any(p in low_q for p in ("follow-up", "followup", "appointment", "upcoming", "ফলো-আপ")))
        and not strict_groups
    )
    is_inv_exact = any(g in strict_groups for g in INVESTIGATION_ONLY_GROUPS)
    # Never treat "all blood reports" as an unfiltered "dump every document" broad request!
    is_broad_category_request = (
        not strict_groups
        and not want_all_blood
        and (
            intent_category in ("SEARCH_MEDICAL_HISTORY", "SUMMARISE_MEDICAL_HISTORY", "GET_INVESTIGATION")
            or len([
                t for t in raw_tokens
                if t not in ("blood", "রক্ত", "allergies", "allergy", "অ্যালার্জি", "medicines", "medicine", "prescription", "প্রেসক্রিপশন", "ওষুধ", "follow", "follow-up", "followups", "upcoming", "আসন্ন", "ফলো-আপ")
            ]) == 0
        )
    )

    candidates: list[dict[str, Any]] = []
    linked_doc_ids: set[str] = set()
    conflicts: list[dict[str, Any]] = []
    discontinued_excluded_count = 0

    def _add_card(score: float, item: dict[str, Any]) -> None:
        item["_score"] = score
        candidates.append(item)

    narrow_tables: Optional[set[str]] = None
    if intent_category == "GET_ALLERGIES":
        narrow_tables = {"allergy"}
    elif intent_category == "GET_CURRENT_MEDICATIONS":
        narrow_tables = {"medicine", "document"}
    elif intent_category == "GET_FOLLOW_UPS":
        narrow_tables = {"followup"}
    elif intent_category == "GET_LAST_VISIT":
        narrow_tables = {"visit", "diagnosis", "medicine", "document"}
    elif intent_category == "GET_LAST_PRESCRIPTION":
        narrow_tables = {"visit", "medicine", "document"}
    elif intent_category == "GET_LATEST_LAB_REPORT" or want_all_blood or is_inv_exact:
        narrow_tables = {"investigation", "document"}

    def _need(table_key: str) -> bool:
        return narrow_tables is None or table_key in narrow_tables

    all_docs: list[Document] = []
    doc_map: dict[str, Document] = {}
    if _need("document"):
        all_docs = db.query(Document).filter(Document.patient_id == patient.id).order_by(Document.created_at.desc()).all()
        doc_map = {str(d.id): d for d in all_docs}

    last_visit_id: Optional[str] = None
    last_visit_linked_meds: list[str] = []
    if _need("visit"):
        consultations = db.query(Consultation).filter(Consultation.patient_id == patient.id).order_by(Consultation.visit_date.desc()).all()
        last_visit_id = str(consultations[0].id) if consultations else None

        for c in consultations:
            doc_id_str = str(c.document_id) if c.document_id else None
            hay = " ".join(filter(None, [c.hospital_name, c.doctor_name, c.reason_for_visit, c.clinical_notes, c.original_text]))
            score = _score_text(hay, strict_groups, raw_tokens, merged_keywords)
            if (want_last_visit or want_last_rx) and last_visit_id == str(c.id) and not strict_groups:
                score += 10.0
            elif "visit" in categories and is_broad_category_request and not strict_groups and score == 0:
                score = 2.0
            if score > 0:
                syn = _is_synthetic_demo_record(c.hospital_name, c.clinical_notes, c.reason_for_visit)
                vc, vl = _verification_label(c.verification_status, c.source_type, has_doc=bool(doc_id_str), is_synthetic=syn)
                if doc_id_str:
                    linked_doc_ids.add(doc_id_str)
                doc = doc_map.get(doc_id_str) if doc_id_str else None
                _add_card(score, {
                    "id": f"visit-{c.id}",
                    "record_id": str(c.id),
                    "category": "visit",
                    "title": c.reason_for_visit[:100],
                    "date": c.visit_date.isoformat(),
                    "hospital_or_lab": c.hospital_name,
                    "doctor_name": c.doctor_name,
                    "summary": (c.clinical_notes or c.original_text or c.reason_for_visit)[:400],
                    "source_type": c.source_type,
                    "author_name": c.author_name,
                    "verification_code": vc,
                    "verification_label": vl,
                    "verification_status": c.verification_status,
                    "is_synthetic_demo": syn,
                    "document_id": doc_id_str,
                    "document_name": doc.file_name if doc else None,
                    "document_mime": doc.mime_type if doc else None,
                    "parameters": [],
                })

    if _need("diagnosis"):
        for d in db.query(Diagnosis).filter(Diagnosis.patient_id == patient.id).order_by(Diagnosis.diagnosed_date.desc()).all():
            hay = " ".join(filter(None, [d.condition_name, d.icd_or_code, d.status, d.original_text]))
            score = _score_text(hay, strict_groups, raw_tokens, merged_keywords)
            if want_last_visit and last_visit_id and d.consultation_id and str(d.consultation_id) == last_visit_id:
                score += 8.0
            elif "diagnosis" in categories and is_broad_category_request and not strict_groups and score == 0:
                score = 1.6
            if score > 0:
                syn = _is_synthetic_demo_record(d.original_text, d.condition_name)
                vc, vl = _verification_label(d.verification_status, d.source_type, is_synthetic=syn)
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
                    "is_synthetic_demo": syn,
                    "document_id": None,
                    "document_name": None,
                    "document_mime": None,
                    "parameters": [],
                })

    if _need("medicine"):
        meds = db.query(Medicine).filter(Medicine.patient_id == patient.id).order_by(Medicine.prescribed_date.desc()).all()
        for m in meds:
            if want_last_visit and last_visit_id and m.consultation_id and str(m.consultation_id) == last_visit_id:
                last_visit_linked_meds.append(f"{m.name} {m.dosage or ''} ({m.status.replace('_', ' ')})".strip())
                continue
            if want_current_meds_only and m.status != "active":
                discontinued_excluded_count += 1
                continue
            doc_id_str = str(m.document_id) if m.document_id else None
            hay = " ".join(filter(None, [m.name, m.generic_name, m.dosage, m.frequency, m.hospital_name, m.prescribing_doctor, m.status, m.doctor_outcome, m.side_effects, m.original_text]))
            score = _score_text(hay, strict_groups, raw_tokens, merged_keywords)
            if want_current_meds_only and m.status == "active":
                score += 8.0
            elif want_last_rx and m.consultation_id and str(m.consultation_id) == last_visit_id and not strict_groups:
                score += 9.5
            elif "medicine" in categories and is_broad_category_request and not strict_groups and score == 0:
                score = 2.5 if m.status == "active" else 1.5
            if score > 0:
                syn = _is_synthetic_demo_record(m.hospital_name, m.original_text)
                vc, vl = _verification_label(m.verification_status, m.source_type, has_doc=bool(doc_id_str), is_synthetic=syn)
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
                    "is_synthetic_demo": syn,
                    "document_id": doc_id_str,
                    "document_name": doc.file_name if doc else None,
                    "document_mime": doc.mime_type if doc else None,
                    "parameters": [],
                })

    if _need("allergy"):
        allergies = db.query(Allergy).filter(Allergy.patient_id == patient.id).order_by(Allergy.recorded_date.desc()).all()
        allergen_sources: dict[str, set[str]] = {}
        for a in allergies:
            allergen_sources.setdefault(a.allergen.strip().lower(), set()).add(a.verification_status)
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
                score += 7.0
            if score > 0:
                syn = _is_synthetic_demo_record(a.notes, a.original_text)
                vc, vl = _verification_label(a.verification_status, a.source_type, is_synthetic=syn)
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
                    "is_synthetic_demo": syn,
                    "document_id": None,
                    "document_name": None,
                    "document_mime": None,
                    "parameters": [],
                })

    if _need("investigation"):
        invs = (
            db.query(Investigation)
            .options(joinedload(Investigation.results))
            .filter(Investigation.patient_id == patient.id)
            .order_by(Investigation.completed_date.desc().nullslast(), Investigation.ordered_date.desc())
            .all()
        )
        for inv in invs:
            doc_id_str = str(inv.document_id) if inv.document_id else None
            # For exact investigation sub-panels, score strictly on test_name + category + results (avoid unrelated notes leaking!)
            res_text = " ".join(f"{r.parameter_name} {r.result_value} {r.unit or ''}" for r in inv.results)
            hay = " ".join(filter(None, [inv.test_name, inv.test_category, inv.hospital_or_lab, res_text if not is_inv_exact else "", inv.notes if not is_inv_exact else ""]))
            score = _score_text(hay, strict_groups, raw_tokens, merged_keywords)
            if is_inv_exact and score == 0:
                # Check results only if test_name didn't match (e.g., parameter Creatinine inside a renal panel)
                score = _score_text(f"{inv.test_name} {res_text}", strict_groups, raw_tokens, merged_keywords)
            if (want_latest_blood or want_all_blood) and not strict_groups:
                test_hay = " ".join(filter(None, [inv.test_name, inv.test_category])).lower()
                is_imaging_panel = any(_term_in_text(iw, test_hay) for iw in ("x-ray", "xray", "ct scan", "mri", "ultrasound", "usg", "radiology")) or _term_in_text("ct", test_hay)
                if not is_imaging_panel and any(_term_in_text(bw, test_hay) for bw in SYNONYM_GROUPS["blood_lab"]):
                    score += 8.0
                elif is_imaging_panel:
                    score = 0.0
            elif "investigation" in categories and is_broad_category_request and not strict_groups and not is_inv_exact and score == 0:
                score = 2.0
            if score > 0:
                if intent_category in ("GET_INVESTIGATION", "GET_LATEST_LAB_REPORT"):
                    score += 4.0
                syn = _is_synthetic_demo_record(inv.hospital_or_lab, inv.notes)
                vc, vl = _verification_label(inv.verification_status, inv.source_type, has_doc=bool(doc_id_str), is_synthetic=syn)
                if doc_id_str:
                    linked_doc_ids.add(doc_id_str)
                doc = doc_map.get(doc_id_str) if doc_id_str else None
                params = [
                    {
                        "parameter_name": r.parameter_name,
                        "result_value": r.result_value,
                        "unit": r.unit or "",
                        "reference_range": r.reference_range or "",
                        "abnormal_flag": r.abnormal_flag or "normal",
                    }
                    for r in inv.results
                ]
                results_preview = ", ".join(
                    f"{r.parameter_name}: {r.result_value}{' ' + r.unit if r.unit else ''}"
                    for r in inv.results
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
                    "summary": summary[:600],
                    "source_type": inv.source_type,
                    "author_name": inv.author_name,
                    "verification_code": vc,
                    "verification_label": vl,
                    "verification_status": inv.verification_status,
                    "is_synthetic_demo": syn,
                    "document_id": doc_id_str,
                    "document_name": doc.file_name if doc else None,
                    "document_mime": doc.mime_type if doc else None,
                    "parameters": params,
                })

    if _need("outcome"):
        for o in db.query(TreatmentOutcome).filter(TreatmentOutcome.patient_id == patient.id).order_by(TreatmentOutcome.recorded_date.desc()).all():
            hay = " ".join(filter(None, [o.treatment_name, o.outcome_status, o.side_effects, o.patient_feedback, o.doctor_notes]))
            score = _score_text(hay, strict_groups, raw_tokens, merged_keywords)
            if "outcome" in categories and is_broad_category_request and not strict_groups and score == 0:
                score = 1.8
            if score > 0:
                syn = _is_synthetic_demo_record(o.doctor_notes, o.patient_feedback)
                vc, vl = _verification_label(o.verification_status, o.source_type, is_synthetic=syn)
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
                    "is_synthetic_demo": syn,
                    "document_id": None,
                    "document_name": None,
                    "document_mime": None,
                    "parameters": [],
                })

    if _need("followup"):
        for f in db.query(Followup).filter(Followup.patient_id == patient.id).order_by(Followup.due_date.asc()).all():
            hay = " ".join(filter(None, [f.title, f.hospital_name, f.doctor_name, f.specialist_type, f.instructions, f.unresolved_questions]))
            score = _score_text(hay, strict_groups, raw_tokens, merged_keywords)
            if want_followups and not strict_groups:
                score += 7.0 if f.status == "pending" else 2.0
            if score > 0:
                syn = _is_synthetic_demo_record(f.hospital_name, f.title, f.instructions)
                vc, vl = _verification_label(
                    "verified" if f.source_type == "doctor_entry" else "patient_reported",
                    f.source_type,
                    is_synthetic=syn,
                )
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
                    "verification_code": vc,
                    "verification_label": vl,
                    "verification_status": "verified" if f.source_type == "doctor_entry" else "patient_reported",
                    "is_synthetic_demo": syn,
                    "document_id": None,
                    "document_name": None,
                    "document_mime": None,
                    "parameters": [],
                })

    if _need("document") and all_docs:
        unlinked_docs = [d for d in all_docs if str(d.id) not in linked_doc_ids]
        unlinked_ids = [d.id for d in unlinked_docs]
        ext_map: dict[str, DocumentExtraction] = {}
        if unlinked_ids:
            for ext_row in db.query(DocumentExtraction).filter(DocumentExtraction.document_id.in_(unlinked_ids)).order_by(DocumentExtraction.created_at.desc()).all():
                k = str(ext_row.document_id)
                if k not in ext_map:
                    ext_map[k] = ext_row

        for d in unlinked_docs:
            # In "all blood reports" or exact investigation queries, only include lab PDFs — never stray JPG/CT/X-ray docs!
            ext = ext_map.get(str(d.id))
            ext_text = " ".join(filter(None, [ext.raw_text if ext else "", json.dumps(ext.extracted_json) if ext else ""]))
            hay = " ".join(filter(None, [d.file_name, d.document_type, ext_text]))
            fn_low = (d.file_name or "").lower()
            is_imaging_doc = any(w in fn_low for w in ("x-ray", "xray", "ct_scan", "ct-scan", "mri", "usg", "ultrasound"))
            if (want_all_blood or want_latest_blood) and (d.document_type != "lab_report" or is_imaging_doc):
                continue
            if is_inv_exact and d.document_type not in ("lab_report", "diagnostic_report"):
                continue
            score = _score_text(f"{d.file_name} {ext.raw_text if ext else ''}" if is_inv_exact else hay, strict_groups, raw_tokens, merged_keywords)
            if (want_latest_blood or want_all_blood) and not strict_groups and d.document_type == "lab_report" and any(_term_in_text(w, hay.lower()) for w in SYNONYM_GROUPS["blood_lab"]):
                score += 6.0
            elif "document" in categories and is_broad_category_request and not strict_groups and not is_inv_exact and not want_all_blood and score == 0:
                score = 1.5
            if score > 0:
                vstat = "ai_extracted_pending" if (ext and ext.verification_status == "ai_extracted_pending" and d.extraction_status != "confirmed") else "confirmed"
                syn = _is_synthetic_demo_record(d.file_name, ext_text)
                vc, vl = _verification_label(vstat, "pdf" if "pdf" in d.mime_type else "image", has_doc=True, is_synthetic=syn)
                _add_card(score, {
                    "id": f"document-{d.id}",
                    "record_id": str(d.id),
                    "category": "document",
                    "title": d.file_name,
                    "date": d.created_at.date().isoformat(),
                    "hospital_or_lab": None,
                    "doctor_name": None,
                    "summary": f"Uploaded {d.document_type.replace('_', ' ')} ({d.extraction_status})." + (f" Preview: {(ext.raw_text or '')[:180]}" if ext and ext.raw_text else ""),
                    "source_type": "pdf" if "pdf" in d.mime_type else "image",
                    "author_name": "Uploaded Document",
                    "verification_code": vc,
                    "verification_label": vl,
                    "verification_status": vstat,
                    "is_synthetic_demo": syn,
                    "document_id": str(d.id),
                    "document_name": d.file_name,
                    "document_mime": d.mime_type,
                    "parameters": [],
                })

    supabase_ms = (time.perf_counter() - t_sql) * 1000

    # Strict chronological & relevance ranking
    if want_followups and not strict_groups:
        candidates.sort(key=lambda x: (-x["_score"], x["date"]))
    elif want_latest_blood or (is_inv_exact and (latest_only or single_match_only)):
        candidates.sort(key=lambda x: (x["category"] == "investigation", x["date"], x["_score"]), reverse=True)
    elif want_last_visit or want_last_rx:
        candidates.sort(key=lambda x: (x["_score"] >= 8.0, x["date"], x["_score"]), reverse=True)
    elif want_all_blood:
        candidates = [
            c for c in candidates
            if c["category"] == "investigation"
            and any(_term_in_text(bw, c["title"].lower()) for bw in SYNONYM_GROUPS["blood_lab"])
        ]
        candidates.sort(key=lambda x: (x["date"], x["_score"]), reverse=True)
    else:
        candidates.sort(key=lambda x: (x["_score"], x["date"]), reverse=True)

    # Enforce strict single-match behavior when the user asks for ONE specific record!
    if want_last_visit:
        visit_cards = [c for c in candidates if c["category"] == "visit"]
        if visit_cards:
            if last_visit_linked_meds:
                visit_cards[0]["summary"] += f" Linked prescription(s): {', '.join(last_visit_linked_meds[:4])}."
            final_cards = [visit_cards[0]]
        else:
            final_cards = candidates[:1]
    elif want_latest_blood or (is_inv_exact and single_match_only):
        inv_cards = [c for c in candidates if c["category"] == "investigation"]
        final_cards = [inv_cards[0]] if inv_cards else candidates[:1]
    elif want_last_rx:
        med_cards = [c for c in candidates if c["category"] == "medicine"]
        final_cards = (med_cards[:4] + [c for c in candidates if c["category"] == "visit"][:1]) if med_cards else candidates[:2]
    else:
        final_cards = candidates[:limit]

    for card in final_cards:
        card.pop("_score", None)

    return {
        "records": final_cards,
        "conflicts": conflicts,
        "geniffy_mode": None,
        "geniffy_mock_notice": None,
        "strict_topics": strict_groups,
        "discontinued_excluded_count": discontinued_excluded_count,
        "supabase_ms": supabase_ms,
        "geniffy_ms": 0.0,
    }


def _missing_record_message(lang: str, strict_topics: list[str], intent_category: str) -> str:
    if strict_topics:
        en_lbl, bn_lbl = TOPIC_DISPLAY_LABEL.get(strict_topics[0], ("matching", "সংশ্লিষ্ট"))
        return (
            f"I couldn't find a matching {en_lbl} record in your available medical history."
            if lang == "en"
            else f"আপনার উপলব্ধ মেডিকেল ইতিহাসে কোনো {bn_lbl} রেকর্ড খুঁজে পাওয়া যায়নি।"
        )
    if intent_category == "GET_ALLERGIES":
        return "No allergies are currently recorded in your MedLedger history." if lang == "en" else "আপনার MedLedger ইতিহাসে বর্তমানে কোনো অ্যালার্জি নথিভুক্ত নেই।"
    if intent_category == "GET_CURRENT_MEDICATIONS":
        return "No active current medications are recorded in your MedLedger history." if lang == "en" else "আপনার MedLedger ইতিহাসে বর্তমানে কোনো সক্রিয় ওষুধ নথিভুক্ত নেই।"
    if intent_category == "GET_FOLLOW_UPS":
        return "No upcoming follow-ups are recorded in your MedLedger history." if lang == "en" else "আপনার MedLedger ইতিহাসে কোনো আসন্ন ফলো-আপ নথিভুক্ত নেই।"
    return "I couldn't find matching information in your available medical records." if lang == "en" else "আপনার উপলব্ধ মেডিকেল রেকর্ডে আমি এই তথ্যটি খুঁজে পাইনি।"


def _format_dashboard_answer(summary: dict[str, Any], lang: str) -> str:
    c = summary["counts"]
    lv = summary["last_visit"]
    nf = summary["next_followup"]
    if lang == "bn":
        lines = [
            "**আপনার MedLedger সারসংক্ষেপ**",
            f"- মোট ভিজিট: **{c['visits']}**টি",
            f"- সক্রিয় ওষুধ: **{c['active_medicines']}**টি",
            f"- নথিভুক্ত অ্যালার্জি: **{c['allergies']}**টি",
            f"- পরীক্ষা ও রিপোর্ট: **{c['investigations']}**টি (ডকুমেন্ট: **{c['documents']}**টি)",
            f"- অপেক্ষমাণ ফলো-আপ: **{c['pending_followups']}**টি",
        ]
        if lv:
            lines.append(f"- সর্বশেষ ভিজিট: **{lv.hospital_name}** ({lv.visit_date.isoformat()})")
        if nf:
            lines.append(f"- পরবর্তী ফলো-আপ: **{nf.title}** ({nf.due_date.isoformat()})")
        return "\n".join(lines)

    lines = [
        "**Your MedLedger Snapshot**",
        f"- Hospital visits: **{c['visits']}**",
        f"- Active medications: **{c['active_medicines']}**",
        f"- Recorded allergies: **{c['allergies']}**",
        f"- Investigations: **{c['investigations']}** ({c['documents']} uploaded documents)",
        f"- Pending follow-ups: **{c['pending_followups']}**",
    ]
    if lv:
        lines.append(f"- Last visit: **{lv.hospital_name}** on {lv.visit_date.isoformat()}")
    if nf:
        lines.append(f"- Next follow-up: **{nf.title}** due {nf.due_date.isoformat()}")
    return "\n".join(lines)


def _format_comparison_answer(cmp_data: dict[str, Any], lang: str) -> str:
    fam = cmp_data["family_name"]
    if cmp_data["count"] == 0:
        return f"I couldn't find any {fam} reports in your available medical records to compare." if lang == "en" else f"তুলনা করার জন্য আপনার রেকর্ডে কোনো {fam} রিপোর্ট পাওয়া যায়নি।"
    if cmp_data["count"] == 1:
        return f"Only one **{fam}** report was found ({cmp_data['latest_date']}). At least two dated reports are needed for comparison." if lang == "en" else f"মাত্র একটি **{fam}** রিপোর্ট পাওয়া গেছে ({cmp_data['latest_date']})। তুলনা করতে কমপক্ষে দুটি রিপোর্ট প্রয়োজন।"

    lines = [
        f"**{fam} Comparison** ({cmp_data['previous_date']} → {cmp_data['latest_date']})" if lang == "en" else f"**{fam} তুলনা** ({cmp_data['previous_date']} → {cmp_data['latest_date']})",
        f"- Previous: {cmp_data['previous_lab'] or 'Lab unrecorded'} | Latest: {cmp_data['latest_lab'] or 'Lab unrecorded'}",
    ]
    for row in cmp_data["comparisons"][:10]:
        arrow = "↑" if row["direction"] == "up" else "↓" if row["direction"] == "down" else "="
        delta_part = f" ({arrow} {row['delta']})" if row["delta"] else f" ({arrow})"
        unit_part = f" {row['unit']}" if row["unit"] else ""
        ref_part = f" [Ref: {row['reference_range']}]" if row["reference_range"] else ""
        flag_part = f" — *{row['abnormal_flag'].upper()}*" if row["abnormal_flag"] and row["abnormal_flag"] != "normal" else ""
        lines.append(f"- **{row['parameter']}**: {row['previous_value']}{unit_part} → **{row['latest_value']}{unit_part}**{delta_part}{ref_part}{flag_part}")
    lines.append(
        "\n*Values reflect your recorded reports only; discuss clinical meaning with your doctor.*"
        if lang == "en"
        else "\n*এটি শুধুমাত্র আপনার নথিভুক্ত মানের পার্থক্য; ক্লিনিকাল অর্থ জানতে ডাক্তারের সাথে পরামর্শ করুন।*"
    )
    return "\n".join(lines)


def _format_single_record_detail(rec: dict[str, Any], lang: str) -> str:
    """Crisp, complete parameter-level view for exact single-record queries (CBC, KFT, last visit, CT scan)."""
    lines = [f"**{rec['title']}**"]
    if rec.get("date"):
        lines.append(f"- {'তারিখ' if lang == 'bn' else 'Date'}: **{rec['date']}**")
    if rec.get("hospital_or_lab"):
        lines.append(f"- {'হাসপাতাল/ল্যাব' if lang == 'bn' else 'Hospital / Lab'}: **{rec['hospital_or_lab']}**")
    if rec.get("doctor_name"):
        lines.append(f"- {'ডাক্তার/উৎস' if lang == 'bn' else 'Doctor / Provider'}: {rec['doctor_name']}")

    if rec.get("parameters"):
        lines.append(f"- {'পরীক্ষার মানসমূহ' if lang == 'bn' else 'Recorded Parameters'}:")
        for p in rec["parameters"]:
            unit = f" {p['unit']}" if p.get("unit") else ""
            ref = f" (Ref: {p['reference_range']})" if p.get("reference_range") else ""
            flag = f" — *{p['abnormal_flag'].upper()}*" if p.get("abnormal_flag") and p["abnormal_flag"] != "normal" else ""
            lines.append(f"  - **{p['parameter_name']}**: {p['result_value']}{unit}{ref}{flag}")
    elif rec.get("summary"):
        lines.append(f"- {'বিবরণ' if lang == 'bn' else 'Details'}: {rec['summary']}")

    lines.append(f"- {'যাচাই অবস্থা' if lang == 'bn' else 'Source Status'}: *{rec['verification_label']}*")
    return "\n".join(lines)


def _format_fast_structured_answer(
    *,
    lang: str,
    intent_category: str,
    personal_records: list[dict[str, Any]],
    strict_topics: list[str],
    discontinued_excluded_count: int,
    want_smart_share: bool,
    emergency_flag: bool,
) -> str:
    urgent_prefix = (
        "If you are experiencing potentially urgent or life-threatening symptoms, please seek immediate medical attention or contact local emergency services right away.\n\n"
        if (emergency_flag and lang == "en")
        else "আপনার যদি জরুরি বা ঝুঁকিপূর্ণ উপসর্গ থাকে, অনুগ্রহ করে অবিলম্বে নিকটস্থ হাসপাতালের জরুরি বিভাগে যান বা জরুরি চিকিৎসা সহায়তা নিন।\n\n"
        if emergency_flag
        else ""
    )

    if not personal_records:
        return urgent_prefix + _missing_record_message(lang, strict_topics, intent_category)

    if want_smart_share:
        en_lbl, bn_lbl = TOPIC_DISPLAY_LABEL.get(strict_topics[0], ("matching", "সংশ্লিষ্ট")) if strict_topics else ("selected", "নির্বাচিত")
        hdr = (
            f"**Prepared {len(personal_records)} {en_lbl} record(s) for MedLedger Smart Share**"
            if lang == "en"
            else f"**MedLedger Smart Share-এর জন্য {len(personal_records)}টি {bn_lbl} রেকর্ড প্রস্তুত করা হয়েছে**"
        )
        bullets = [f"- **{r['title']}** ({r.get('date') or 'date unrecorded'}) *[{r['verification_label']}]*" for r in personal_records[:8]]
        note = (
            "\nPlease review your selection in Smart Share before generating or sharing a PDF — Nexa never shares records automatically."
            if lang == "en"
            else "\nPDF তৈরি বা শেয়ার করার আগে Smart Share পাতায় রেকর্ডগুলো যাচাই করে নিন — নেক্সা স্বয়ংক্রিয়ভাবে কিছু শেয়ার করে না।"
        )
        return urgent_prefix + "\n".join([hdr, *bullets, note])

    # Crisp full-detail view when exactly ONE focused record is returned
    if len(personal_records) == 1 and intent_category in ("GET_INVESTIGATION", "GET_LATEST_LAB_REPORT", "GET_LAST_VISIT"):
        return urgent_prefix + _format_single_record_detail(personal_records[0], lang)

    heading_map = {
        "GET_ALLERGIES": ("**Recorded Allergies**", "**নথিভুক্ত অ্যালার্জি**"),
        "GET_CURRENT_MEDICATIONS": ("**Current Active Medications**", "**বর্তমান সক্রিয় ওষুধসমূহ**"),
        "GET_LATEST_LAB_REPORT": ("**Latest Blood Report**", "**সর্বশেষ রক্তের রিপোর্ট**"),
        "GET_LAST_VISIT": ("**Most Recent Hospital Visit**", "**সর্বশেষ হাসপাতাল ভিজিট**"),
        "GET_LAST_PRESCRIPTION": ("**Latest Prescription**", "**সর্বশেষ প্রেসক্রিপশন**"),
        "GET_FOLLOW_UPS": ("**Upcoming Follow-ups**", "**আসন্ন ফলো-আপসমূহ**"),
    }
    if intent_category in heading_map:
        hdr = heading_map[intent_category][1 if lang == "bn" else 0]
    elif strict_topics:
        en_lbl, bn_lbl = TOPIC_DISPLAY_LABEL.get(strict_topics[0], ("Matching", "সংশ্লিষ্ট"))
        hdr = f"**Matching {en_lbl.title()} Records ({len(personal_records)})**" if lang == "en" else f"**সংশ্লিষ্ট {bn_lbl} রেকর্ড ({len(personal_records)}টি)**"
    else:
        hdr = f"**Found {len(personal_records)} Matching Record(s)**" if lang == "en" else f"**{len(personal_records)}টি প্রাসঙ্গিক রেকর্ড পাওয়া গেছে**"

    bullets = []
    for r in personal_records[:8]:
        meta_bits = [b for b in [r.get("date"), r.get("hospital_or_lab")] if b]
        meta = f" ({', '.join(meta_bits)})" if meta_bits else ""
        bullets.append(f"- **{r['title']}**{meta} — {r['summary'][:180]} *[{r['verification_label']}]*")

    out = [hdr, *bullets]
    if intent_category == "GET_CURRENT_MEDICATIONS" and discontinued_excluded_count > 0:
        out.append(
            f"\n*{discontinued_excluded_count} historical/discontinued prescription(s) excluded from current medications.*"
            if lang == "en"
            else f"\n*{discontinued_excluded_count}টি পূর্ববর্তী/বন্ধ করা ওষুধ বর্তমান তালিকা থেকে বাদ দেওয়া হয়েছে।*"
        )
    return urgent_prefix + "\n".join(out)


def _offline_edu_fallback(query: str, lang: str) -> Optional[str]:
    low = (query or "").lower()
    for key, (en_txt, bn_txt) in _OFFLINE_EDU_FACTS.items():
        if key in low or (key == "paracetamol" and "প্যারাসিটামল" in low) or (key == "knee" and "হাঁটু" in low) or (key == "kidney" and "কিডনি" in low) or (key == "cbc" and "সিবিসি" in low):
            return bn_txt if lang == "bn" else en_txt
    return None


def _answer_general_medical_edu(
    *,
    query: str,
    lang: str,
    external_results: list[dict[str, str]],
) -> tuple[str, float]:
    """Generate accurate, educational, source-grounded explanation via Gemini + reputable public health APIs."""
    t_gem = time.perf_counter()
    client = gemini_service._get_client()
    if client is not None:
        ext_ctx = json.dumps(external_results[:4], ensure_ascii=False)
        lang_instruction = (
            "Respond clearly and simply in Bengali (বাংলা), keeping universal medical acronyms like MRI, CT, CBC, KFT, HbA1c clear."
            if lang == "bn"
            else "Respond clearly and concisely in simple plain English."
        )
        prompt = (
            f"You are Nexa, MedLedger's health-education AI assistant (NOT a doctor). {lang_instruction}\n"
            "STRICT RULES:\n"
            "1. Provide accurate general medical education explaining what the medicine, test, or symptom generally is.\n"
            "2. Do NOT diagnose the user, do NOT prescribe medicines, do NOT recommend personal dosages or treatment schedules.\n"
            "3. Never fabricate external URLs or citations. Reference only VERIFIED_SOURCES below if citing a source.\n"
            "4. Keep the answer concise (short bold heading + 3-5 clean sentences or bullets). Avoid long robotic disclaimers.\n\n"
            f"Question: {query}\n"
            f"VERIFIED_SOURCES: {ext_ctx}"
        )
        for model_name in gemini_service._candidate_models():
            try:
                resp = client.models.generate_content(model=model_name, contents=prompt)
                if resp.text and resp.text.strip():
                    return resp.text.strip(), (time.perf_counter() - t_gem) * 1000
            except Exception as exc:
                logger.warning("Nexa Gemini general education failed on %s: %s", model_name, exc)

    # Deterministic grounded fallback from verified MedlinePlus / OpenFDA snippets
    if external_results:
        hdr = "**General Medical Information**" if lang == "en" else "**সাধারণ চিকিৎসা তথ্য**"
        bullets = [f"- **{s['title']}** ({s['source_name']}): {s['snippet'][:260]}" for s in external_results[:3]]
        return hdr + "\n" + "\n".join(bullets), (time.perf_counter() - t_gem) * 1000

    offline = _offline_edu_fallback(query, lang)
    if offline:
        return offline, (time.perf_counter() - t_gem) * 1000

    return (
        "I couldn't retrieve general medical references right now. Please try again shortly or consult a qualified healthcare professional."
        if lang == "en"
        else "এই মুহূর্তে সাধারণ চিকিৎসা তথ্য সংগ্রহ করা যায়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন বা চিকিৎসকের পরামর্শ নিন।"
    ), (time.perf_counter() - t_gem) * 1000


def _synthesize_intelligent_answer(
    *,
    query: str,
    lang: str,
    intent: str,
    intent_category: str,
    personal_records: list[dict[str, Any]],
    conflicts: list[dict[str, Any]],
    external_results: list[dict[str, str]],
    strict_topics: list[str],
    emergency_flag: bool,
) -> tuple[str, float]:
    t_gem = time.perf_counter()
    urgent_prefix = (
        "If you are experiencing potentially urgent or life-threatening symptoms, please seek immediate medical attention or contact local emergency services right away.\n\n"
        if (emergency_flag and lang == "en")
        else "আপনার যদি জরুরি বা ঝুঁকিপূর্ণ উপসর্গ থাকে, অনুগ্রহ করে অবিলম্বে নিকটস্থ হাসপাতালের জরুরি বিভাগে যান বা জরুরি চিকিৎসা সহায়তা নিন।\n\n"
        if emergency_flag
        else ""
    )

    if intent == "external_medical":
        edu_text, gem_ms = _answer_general_medical_edu(query=query, lang=lang, external_results=external_results)
        return urgent_prefix + edu_text, gem_ms

    if intent == "mixed_medical":
        # Strictly separated sections: General Medical Education FIRST, Personal Records SECOND!
        edu_text, gem_ms = _answer_general_medical_edu(query=query, lang=lang, external_results=external_results)
        personal_hdr = "**From Your Personal Records**" if lang == "en" else "**আপনার ব্যক্তিগত রেকর্ড থেকে**"
        edu_hdr = "**General Medical Information**" if lang == "en" else "**সাধারণ চিকিৎসা তথ্য**"
        personal_body = _format_fast_structured_answer(
            lang=lang,
            intent_category=intent_category,
            personal_records=personal_records,
            strict_topics=strict_topics,
            discontinued_excluded_count=0,
            want_smart_share=False,
            emergency_flag=False,
        )
        return f"{urgent_prefix}{edu_hdr}\n{edu_text}\n\n{personal_hdr}\n{personal_body}", gem_ms

    if intent == "personal_records" and not personal_records:
        return urgent_prefix + _missing_record_message(lang, strict_topics, intent_category), 0.0

    client = gemini_service._get_client()
    if client is not None and personal_records:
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
                for r in personal_records[:10]
            ],
            ensure_ascii=False,
        )
        lang_instruction = (
            "Reply naturally in Bengali (বাংলা), keeping exact medicine names, dosages, lab values, hospital names, and units verbatim."
            if lang == "bn"
            else "Reply clearly and concisely in English, keeping exact medicine names, dosages, lab values, hospital names, and units verbatim."
        )
        prompt = (
            f"You are Nexa, the MedLedger AI assistant (NOT a doctor). {lang_instruction}\n"
            "Format with a short bold heading and concise bullet points (no raw JSON).\n"
            "STRICT RULES:\n"
            "1. Only state facts present in PERSONAL_RECORDS below. Never invent visits, tests, or values.\n"
            "2. Preserve verification status labels.\n"
            "3. Never diagnose, prescribe, or suggest changing medications.\n\n"
            f"User Question: {query}\n"
            f"PERSONAL_RECORDS: {personal_ctx}\n"
            f"CONFLICTS: {json.dumps(conflicts, ensure_ascii=False)}"
        )
        for model_name in gemini_service._candidate_models():
            try:
                resp = client.models.generate_content(model=model_name, contents=prompt)
                if resp.text and resp.text.strip():
                    return urgent_prefix + resp.text.strip(), (time.perf_counter() - t_gem) * 1000
            except Exception as exc:
                logger.warning("Nexa Gemini synthesis failed on %s: %s", model_name, exc)

    return urgent_prefix + _format_fast_structured_answer(
        lang=lang,
        intent_category=intent_category,
        personal_records=personal_records,
        strict_topics=strict_topics,
        discontinued_excluded_count=0,
        want_smart_share=False,
        emergency_flag=False,
    ), (time.perf_counter() - t_gem) * 1000


def _build_follow_up(
    *,
    intent: str,
    intent_category: str,
    strict_topics: list[str],
    records: list[dict[str, Any]],
    lang: str,
) -> tuple[Optional[str], list[dict[str, str]]]:
    if intent == "personal_records" and records:
        if intent_category == "GET_LAST_VISIT":
            return (
                "Would you like to see another previous doctor visit or its associated prescription?"
                if lang == "en"
                else "আপনি কি আগের অন্য কোনো ডাক্তার ভিজিট বা প্রেসক্রিপশন দেখতে চান?",
                [
                    {"label": "Previous hospital visits" if lang == "en" else "আগের ভিজিটগুলো", "query": "Show my previous hospital visits."},
                    {"label": "Current medications" if lang == "en" else "বর্তমান ওষুধ", "query": "Show my current medications."},
                ],
            )
        if "kft_only" in strict_topics:
            return (
                "Would you like to review this report with Smart Share or compare your blood tests?"
                if lang == "en"
                else "আপনি কি এই রিপোর্টটি Smart Share দিয়ে শেয়ার করতে চান?",
                [
                    {"label": "Compare blood reports" if lang == "en" else "রক্তের রিপোর্ট তুলনা", "query": "Compare my last two CBC reports."},
                    {"label": "What is a KFT?" if lang == "en" else "কিডনি ফাংশন টেস্ট কী?", "query": "What is a kidney function test?"},
                ],
            )
        if "cbc_only" in strict_topics:
            return (
                "Would you like to compare your last two CBC reports or share this report?"
                if lang == "en"
                else "আপনি কি আপনার শেষ দুটি CBC রিপোর্টের তুলনা করতে চান?",
                [
                    {"label": "Compare last two CBCs" if lang == "en" else "শেষ দুটি CBC তুলনা", "query": "Compare my last two CBC reports."},
                    {"label": "What is a CBC test?" if lang == "en" else "CBC টেস্ট কী?", "query": "What is a CBC test?"},
                ],
            )
    return None, []


def _validate_route(route: Optional[str]) -> Optional[str]:
    if not route:
        return None
    cleaned = route.strip()
    return cleaned if cleaned in ALLOWED_ROUTES else None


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
        "MedLedger connects your medical history across hospitals through text, prescription/lab photo, and Bengali/English voice inputs. Use MedLedger Smart Share to select exact records, export a custom PDF, and share it with any doctor — no doctor account required."
        if lang == "en"
        else "MedLedger টেক্সট, প্রেসক্রিপশন/রিপোর্টের ছবি এবং বাংলা/ইংরেজি ভয়েসের মাধ্যমে চিকিৎসা ইতিহাস সংযুক্ত রাখে। MedLedger Smart Share দিয়ে নির্দিষ্ট রেকর্ড বেছে PDF তৈরি করে যেকোনো ডাক্তারের সাথে শেয়ার করতে পারবেন।"
    )


def _attach_timings(resp: dict[str, Any], timings: dict[str, float]) -> dict[str, Any]:
    if not get_settings().is_production:
        resp["timings_ms"] = {k: round(v, 1) for k, v in timings.items()}
        logger.debug("nexa_perf %s", resp["timings_ms"])
    return resp


def handle_nexa_message(
    db: Session,
    *,
    message: str,
    user: Optional[User] = None,
    current_page: str = "/",
    language_hint: Optional[str] = None,
    context_patient_id: Optional[uuid.UUID] = None,
) -> dict[str, Any]:
    t_total = time.perf_counter()
    query = (message or "").strip()
    if not query:
        raise ValueError("Message cannot be empty.")

    lang = detect_language(query, fallback=(language_hint or (user.preferred_language if user else "en")))
    emergency_flag = _is_emergency_query(query)
    role = user.role if user else "public"
    disclaimer = get_nexa_config(user, lang)["disclaimer"]

    timings: dict[str, float] = {
        "intent_ms": 0.0,
        "supabase_ms": 0.0,
        "geniffy_ms": 0.0,
        "gemini_ms": 0.0,
        "total_ms": 0.0,
    }

    # Safety Guardrail Check FIRST (prescribing, personal dosing, definitive diagnosis, stopping meds)
    safety_block = _detect_medical_safety_refusal(query, lang)
    if safety_block is not None:
        urgent_prefix = (
            "If you are experiencing urgent or severe symptoms, please seek immediate medical attention.\n\n"
            if (emergency_flag and lang == "en")
            else "আপনার যদি জরুরি উপসর্গ থাকে, অবিলম্বে নিকটস্থ জরুরি বিভাগে যোগাযোগ করুন।\n\n"
            if emergency_flag
            else ""
        )
        timings["total_ms"] = (time.perf_counter() - t_total) * 1000
        return _attach_timings({
            "assistant": NEXA_NAME,
            "language": lang,
            "intent": "medical_safety_refusal",
            "intent_category": "MEDICAL_SAFETY_GUARDRAIL",
            "answer_mode": "fast",
            "answer_mode_label": _answer_mode_label("fast", lang),
            "answer": urgent_prefix + safety_block["answer"],
            "emergency_warning": emergency_flag,
            "personal_records": [],
            "conflicts": [],
            "external_sources": [],
            "external_search_status": None,
            "actions": [],
            "follow_up_prompt": None,
            "follow_up_suggestions": [],
            "requires_confirmation": False,
            "confirmation_payload": None,
            "disclaimer": disclaimer,
            "geniffy_mode": None,
        }, timings)

    t_int = time.perf_counter()
    plan = _classify_intent_and_mode(query, current_page, role)
    if not plan.get("confident") and gemini_service._get_client() is not None:
        gem_plan = _parse_intent_with_gemini(query, current_page, role)
        if gem_plan:
            plan = {**plan, **gem_plan}
    timings["intent_ms"] = (time.perf_counter() - t_int) * 1000

    intent = str(plan.get("intent") or "platform_help")
    intent_category = str(plan.get("intent_category") or "SEARCH_MEDICAL_HISTORY")
    answer_mode = "intelligent" if plan.get("answer_mode") == "intelligent" else "fast"
    want_smart_share = bool(plan.get("want_smart_share"))
    want_all_blood = bool(plan.get("want_all_blood"))
    single_match_only = bool(plan.get("single_match_only"))

    # Block unauthenticated private record access
    if user is None and intent in ("personal_records", "save_memory_request", "add_record_assist"):
        if intent == "personal_records":
            timings["total_ms"] = (time.perf_counter() - t_total) * 1000
            return _attach_timings({
                "assistant": NEXA_NAME,
                "language": lang,
                "intent": "login_assist",
                "intent_category": "NAVIGATE_TO_PAGE",
                "answer_mode": "fast",
                "answer_mode_label": _answer_mode_label("fast", lang),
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
                "disclaimer": disclaimer,
                "geniffy_mode": None,
            }, timings)
        intent = "login_assist"
        plan["target_route"] = "/login/patient"

    target_patient: Optional[PatientProfile] = None
    active_doctor: Optional[DoctorProfile] = None
    active_grant: Optional[ConsentGrant] = None
    doctor_consent_error: Optional[str] = None
    if user is not None:
        if user.role == "patient":
            target_patient = db.query(PatientProfile).filter(PatientProfile.user_id == user.id, PatientProfile.deleted_at.is_(None)).first()
        elif user.role == "doctor" and context_patient_id is not None:
            doctor = db.query(DoctorProfile).filter(DoctorProfile.user_id == user.id).first()
            if not doctor or doctor.verification_status != "verified":
                doctor_consent_error = "Doctor account must be verified to access patient records."
            else:
                grant = db.query(ConsentGrant).filter(
                    ConsentGrant.patient_id == context_patient_id,
                    ConsentGrant.doctor_id == doctor.id,
                    ConsentGrant.status == "active",
                ).first()
                if grant and (grant.expires_at.replace(tzinfo=timezone.utc) if grant.expires_at.tzinfo is None else grant.expires_at) > datetime.now(timezone.utc):
                    active_doctor = doctor
                    active_grant = grant
                    target_patient = db.query(PatientProfile).filter(PatientProfile.id == context_patient_id, PatientProfile.deleted_at.is_(None)).first()
                else:
                    doctor_consent_error = "Active patient consent is required before Nexa can retrieve this patient's records."

    # 1. Navigation
    if intent == "navigate":
        route = _validate_route(plan.get("target_route"))
        actions: list[dict[str, Any]] = []
        if route:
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
        timings["total_ms"] = (time.perf_counter() - t_total) * 1000
        return _attach_timings({
            "assistant": NEXA_NAME,
            "language": lang,
            "intent": intent,
            "intent_category": intent_category,
            "answer_mode": "fast",
            "answer_mode_label": _answer_mode_label("fast", lang),
            "answer": f"Taking you to {route.replace('/', ' ').strip().title()}." if (route and lang == "en") else f"আপনাকে {route.replace('/', ' ').strip()} পাতায় নিয়ে যাচ্ছি।" if route else "I couldn't find that MedLedger page.",
            "emergency_warning": emergency_flag,
            "personal_records": [],
            "conflicts": [],
            "external_sources": [],
            "external_search_status": None,
            "actions": actions,
            "requires_confirmation": False,
            "confirmation_payload": None,
            "disclaimer": disclaimer,
            "geniffy_mode": None,
        }, timings)

    # 2. Add-Record Assist
    if intent == "add_record_assist":
        route = _validate_route(plan.get("target_route")) or "/patient/add-record"
        if role != "patient":
            route = "/login/patient"
        prefill = plan.get("prefill") if isinstance(plan.get("prefill"), dict) else {}
        timings["total_ms"] = (time.perf_counter() - t_total) * 1000
        return _attach_timings({
            "assistant": NEXA_NAME,
            "language": lang,
            "intent": intent,
            "intent_category": intent_category,
            "answer_mode": "fast",
            "answer_mode_label": _answer_mode_label("fast", lang),
            "answer": (
                "I've opened the Add Medical Record form with your details pre-filled. Please review everything carefully and click Save yourself."
                if lang == "en"
                else "আপনার দেওয়া তথ্য দিয়ে নতুন মেডিকেল রেকর্ড ফর্মটি প্রস্তুত করা হয়েছে। অনুগ্রহ করে সবকিছু ভালোভাবে দেখে নিজে সেভ করুন।"
            ),
            "emergency_warning": emergency_flag,
            "personal_records": [],
            "conflicts": [],
            "external_sources": [],
            "external_search_status": None,
            "actions": [{
                "type": "prefill_add_record",
                "route": route,
                "prefill": prefill,
                "label": "Open Add Medical Record (Review Required)" if lang == "en" else "নতুন রেকর্ড ফর্ম খুলুন",
                "requires_confirmation": True,
                "auto_navigate": role == "patient",
            }],
            "requires_confirmation": True,
            "confirmation_payload": {"type": "prefill_add_record", "prefill": prefill, "route": route},
            "disclaimer": disclaimer,
            "geniffy_mode": None,
        }, timings)

    # 3. Save Memory Request (explicit confirmation required)
    if intent == "save_memory_request" and target_patient is not None:
        note_text = str(plan.get("save_memory_text") or query).strip()
        timings["total_ms"] = (time.perf_counter() - t_total) * 1000
        return _attach_timings({
            "assistant": NEXA_NAME,
            "language": lang,
            "intent": intent,
            "intent_category": intent_category,
            "answer_mode": "fast",
            "answer_mode_label": _answer_mode_label("fast", lang),
            "answer": (
                "I can save this note as a patient-reported entry in your MedLedger memory. Please confirm below before I save anything."
                if lang == "en"
                else "আমি এই তথ্যটি রোগী-প্রদত্ত নোট হিসেবে আপনার MedLedger মেমরিতে সংরক্ষণ করতে পারি। সেভ করার আগে অনুগ্রহ করে নিচে নিশ্চিত করুন।"
            ),
            "emergency_warning": emergency_flag,
            "personal_records": [],
            "conflicts": [],
            "external_sources": [],
            "external_search_status": None,
            "actions": [],
            "requires_confirmation": True,
            "confirmation_payload": {
                "type": "save_memory",
                "category": "visit",
                "content": note_text,
                "event_date": date.today().isoformat(),
                "hospital_name": None,
            },
            "disclaimer": disclaimer,
            "geniffy_mode": None,
        }, timings)

    # 4. Login Assist / Platform Help
    if intent in ("login_assist", "platform_help"):
        route = _validate_route(plan.get("target_route"))
        actions = []
        if route:
            actions.append({
                "type": "open_login" if intent == "login_assist" else "navigate",
                "route": route,
                "label": f"Go to {route.replace('/', ' ').strip().title()}",
                "auto_navigate": intent == "login_assist",
            })
        timings["total_ms"] = (time.perf_counter() - t_total) * 1000
        return _attach_timings({
            "assistant": NEXA_NAME,
            "language": lang,
            "intent": intent,
            "intent_category": intent_category,
            "answer_mode": "fast",
            "answer_mode_label": _answer_mode_label("fast", lang),
            "answer": _build_platform_answer(query, lang, route),
            "emergency_warning": emergency_flag,
            "personal_records": [],
            "conflicts": [],
            "external_sources": [],
            "external_search_status": None,
            "actions": actions,
            "requires_confirmation": False,
            "confirmation_payload": None,
            "disclaimer": disclaimer,
            "geniffy_mode": None,
        }, timings)

    # 5. Personal / Mixed / General Medical Execution
    personal_records: list[dict[str, Any]] = []
    conflicts: list[dict[str, Any]] = []
    external_sources: list[dict[str, str]] = []
    external_search_status: Optional[str] = None
    actions = []
    geniffy_mode: Optional[str] = None
    geniffy_mock_notice: Optional[str] = None
    strict_topics: list[str] = []
    discontinued_excluded_count = 0
    comparison_table: Optional[list[dict[str, Any]]] = None

    if intent in ("personal_records", "mixed_medical"):
        if doctor_consent_error:
            timings["total_ms"] = (time.perf_counter() - t_total) * 1000
            return _attach_timings({
                "assistant": NEXA_NAME,
                "language": lang,
                "intent": intent,
                "intent_category": intent_category,
                "answer_mode": answer_mode,
                "answer_mode_label": _answer_mode_label(answer_mode, lang),
                "answer": doctor_consent_error,
                "emergency_warning": emergency_flag,
                "personal_records": [],
                "conflicts": [],
                "external_sources": [],
                "external_search_status": None,
                "actions": [{"type": "navigate", "route": "/doctor/consent-requests", "label": "View Consent Requests", "auto_navigate": False}],
                "requires_confirmation": False,
                "confirmation_payload": None,
                "disclaimer": disclaimer,
                "geniffy_mode": None,
            }, timings)

        if target_patient is None:
            if role == "doctor":
                timings["total_ms"] = (time.perf_counter() - t_total) * 1000
                return _attach_timings({
                    "assistant": NEXA_NAME,
                    "language": lang,
                    "intent": intent,
                    "intent_category": intent_category,
                    "answer_mode": answer_mode,
                    "answer_mode_label": _answer_mode_label(answer_mode, lang),
                    "answer": "Please open a consented patient workspace first so Nexa knows which authorized patient history to search.",
                    "emergency_warning": emergency_flag,
                    "personal_records": [],
                    "conflicts": [],
                    "external_sources": [],
                    "external_search_status": None,
                    "actions": [{"type": "navigate", "route": "/doctor/search", "label": "Open Patient Search", "auto_navigate": False}],
                    "requires_confirmation": False,
                    "confirmation_payload": None,
                    "disclaimer": disclaimer,
                    "geniffy_mode": None,
                }, timings)
        else:
            if intent_category == "DASHBOARD_SUMMARY":
                t_sql = time.perf_counter()
                dash = _get_dashboard_summary(db, target_patient)
                timings["supabase_ms"] = (time.perf_counter() - t_sql) * 1000
                timings["total_ms"] = (time.perf_counter() - t_total) * 1000
                return _attach_timings({
                    "assistant": NEXA_NAME,
                    "language": lang,
                    "intent": intent,
                    "intent_category": intent_category,
                    "answer_mode": "fast",
                    "answer_mode_label": _answer_mode_label("fast", lang),
                    "answer": _format_dashboard_answer(dash, lang),
                    "emergency_warning": emergency_flag,
                    "personal_records": dash["cards"],
                    "conflicts": [],
                    "external_sources": [],
                    "external_search_status": None,
                    "actions": [{"type": "navigate", "route": "/patient/smart-share", "label": "Open Smart Share", "auto_navigate": False}],
                    "requires_confirmation": False,
                    "confirmation_payload": None,
                    "disclaimer": disclaimer,
                    "geniffy_mode": None,
                }, timings)

            if intent_category == "COMPARE_REPORTS":
                t_sql = time.perf_counter()
                cmp_data = _compare_lab_reports(db, patient=target_patient, query=query)
                timings["supabase_ms"] = (time.perf_counter() - t_sql) * 1000
                timings["total_ms"] = (time.perf_counter() - t_total) * 1000
                share_items = [
                    {"category": r["category"], "record_id": r["record_id"], "title": r["title"]}
                    for r in cmp_data["cards"]
                ]
                return _attach_timings({
                    "assistant": NEXA_NAME,
                    "language": lang,
                    "intent": intent,
                    "intent_category": intent_category,
                    "answer_mode": "intelligent",
                    "answer_mode_label": _answer_mode_label("intelligent", lang),
                    "answer": _format_comparison_answer(cmp_data, lang),
                    "comparison_table": cmp_data["comparisons"],
                    "emergency_warning": emergency_flag,
                    "personal_records": cmp_data["cards"],
                    "conflicts": [],
                    "external_sources": [],
                    "external_search_status": None,
                    "actions": (
                        [{"type": "open_smart_share", "route": "/patient/smart-share", "prefill": {"smart_share_items": share_items, "query": query}, "label": "Share with Doctor" if lang == "en" else "ডাক্তারের সাথে শেয়ার করুন", "auto_navigate": False}]
                        if share_items else []
                    ),
                    "requires_confirmation": False,
                    "confirmation_payload": None,
                    "disclaimer": disclaimer,
                    "geniffy_mode": None,
                }, timings)

            gen_res = None
            if answer_mode == "intelligent":
                mem_query = " ".join(_extract_tokens(query)[:6]) or query
                with ThreadPoolExecutor(max_workers=2) as pool:
                    geniffy_future = (
                        pool.submit(memory.recall_geniffy_only, patient_id=target_patient.id, query=mem_query, limit=6)
                        if intent == "personal_records"
                        else None
                    )
                    ext_future = None
                    if intent == "mixed_medical":
                        ext_query = str(plan.get("external_query") or _translate_topic_for_external_search(query) or "").strip()
                        if ext_query:
                            ext_future = pool.submit(
                                medical_search.search_general_medical_info,
                                ext_query,
                                is_drug_query=bool(plan.get("is_drug_query")),
                                limit=4,
                            )

                    retrieved = retrieve_patient_records(
                        db,
                        patient=target_patient,
                        query=query,
                        intent_category=intent_category,
                        categories=list(plan.get("categories") or []),
                        topic_keywords=list(plan.get("topic_keywords") or []),
                        latest_only=bool(plan.get("latest_only")),
                        want_all_blood=want_all_blood,
                        single_match_only=single_match_only,
                        include_geniffy=False,
                        limit=10,
                    )
                    if geniffy_future:
                        t_gw = time.perf_counter()
                        gen_res = geniffy_future.result()
                        timings["geniffy_ms"] = (time.perf_counter() - t_gw) * 1000
                    if ext_future:
                        ext_res = ext_future.result()
                        external_sources = ext_res.get("results", [])
                        external_search_status = ext_res.get("status")
            else:
                retrieved = retrieve_patient_records(
                    db,
                    patient=target_patient,
                    query=query,
                    intent_category=intent_category,
                    categories=list(plan.get("categories") or []),
                    topic_keywords=list(plan.get("topic_keywords") or []),
                    latest_only=bool(plan.get("latest_only")),
                    want_all_blood=want_all_blood,
                    single_match_only=single_match_only,
                    include_geniffy=False,
                    limit=10,
                )

            timings["supabase_ms"] = retrieved["supabase_ms"]
            personal_records = retrieved["records"]
            conflicts = retrieved["conflicts"]
            strict_topics = retrieved["strict_topics"]
            discontinued_excluded_count = retrieved["discontinued_excluded_count"]

            if gen_res and not single_match_only:
                geniffy_mode = gen_res.get("mode")
                geniffy_mock_notice = gen_res.get("mock_notice")
                existing_low = " ".join((c["title"] + " " + c["summary"]).lower() for c in personal_records)
                raw_toks = _extract_tokens(query)
                merged_kws = list(dict.fromkeys([*_expand_keywords(query), *[k.lower() for k in (plan.get("topic_keywords") or [])]]))
                for m in gen_res.get("memories", []):
                    m_text = str(m.get("text") or "").strip()
                    if not m_text:
                        continue
                    m_score = _score_text(m_text, strict_topics, raw_toks, merged_kws)
                    if strict_topics and m_score <= 0:
                        continue
                    if m_text[:45].lower() not in existing_low and len(personal_records) < 10:
                        personal_records.append({
                            "id": f"geniffy-{m.get('id')}",
                            "record_id": str(m.get("id")),
                            "category": str(m.get("kind") or "memory"),
                            "title": (m.get("source") or {}).get("title") or "Geniffy Memory Context",
                            "date": str(m.get("said_at") or ""),
                            "hospital_or_lab": None,
                            "doctor_name": None,
                            "summary": m_text[:280],
                            "source_type": "geniffy_memory",
                            "author_name": "Geniffy Path 1",
                            "verification_code": "geniffy_memory_only",
                            "verification_label": "Geniffy recalled — source not directly verified",
                            "verification_status": "memory_only",
                            "is_synthetic_demo": _is_synthetic_demo_record(m_text),
                            "document_id": None,
                            "document_name": None,
                            "document_mime": None,
                            "parameters": [],
                        })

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

            # Build Smart Share handoff actions for patient results (strictly excluding geniffy_memory-only without DB ID)
            if personal_records and role == "patient":
                share_items = [
                    {"category": r["category"], "record_id": r["record_id"], "title": r["title"]}
                    for r in personal_records
                    if r.get("source_type") != "geniffy_memory"
                ]
                if share_items:
                    actions.append({
                        "type": "open_smart_share",
                        "route": "/patient/smart-share",
                        "prefill": {"smart_share_items": share_items, "query": query},
                        "label": "Share with Doctor" if lang == "en" else "ডাক্তারের সাথে শেয়ার করুন",
                        "auto_navigate": want_smart_share,
                    })
                    actions.append({
                        "type": "open_smart_share",
                        "route": "/patient/smart-share",
                        "prefill": {"smart_share_items": share_items, "query": query, "open_export": True},
                        "label": "Export as PDF" if lang == "en" else "PDF এক্সপোর্ট করুন",
                        "auto_navigate": False,
                    })

    # 6. Pure General Medical Education (zero patient data passed externally!)
    if intent == "external_medical":
        ext_query = str(plan.get("external_query") or _translate_topic_for_external_search(query) or "").strip()
        if ext_query:
            ext_res = medical_search.search_general_medical_info(
                ext_query,
                is_drug_query=bool(plan.get("is_drug_query")),
                limit=4,
            )
            external_sources = ext_res.get("results", [])
            external_search_status = ext_res.get("status")

    if answer_mode == "fast":
        answer = _format_fast_structured_answer(
            lang=lang,
            intent_category=intent_category,
            personal_records=personal_records,
            strict_topics=strict_topics,
            discontinued_excluded_count=discontinued_excluded_count,
            want_smart_share=want_smart_share,
            emergency_flag=emergency_flag,
        )
    else:
        answer, gem_ms = _synthesize_intelligent_answer(
            query=query,
            lang=lang,
            intent=intent,
            intent_category=intent_category,
            personal_records=personal_records,
            conflicts=conflicts,
            external_results=external_sources,
            strict_topics=strict_topics,
            emergency_flag=emergency_flag,
        )
        timings["gemini_ms"] = gem_ms

    follow_up_prompt, follow_up_suggestions = _build_follow_up(
        intent=intent,
        intent_category=intent_category,
        strict_topics=strict_topics,
        records=personal_records,
        lang=lang,
    )

    timings["total_ms"] = (time.perf_counter() - t_total) * 1000
    return _attach_timings({
        "assistant": NEXA_NAME,
        "language": lang,
        "intent": intent,
        "intent_category": intent_category,
        "answer_mode": answer_mode,
        "answer_mode_label": _answer_mode_label(answer_mode, lang),
        "answer": answer,
        "comparison_table": comparison_table,
        "emergency_warning": emergency_flag,
        "personal_records": personal_records,
        "conflicts": conflicts,
        "external_sources": external_sources,
        "external_search_status": external_search_status,
        "actions": actions,
        "follow_up_prompt": follow_up_prompt,
        "follow_up_suggestions": follow_up_suggestions,
        "requires_confirmation": False,
        "confirmation_payload": None,
        "disclaimer": disclaimer,
        "geniffy_mode": geniffy_mode,
        "geniffy_mock_notice": geniffy_mock_notice,
    }, timings)
