"""MedLedger Smart Share — Search, Ownership Validation & Branded Unicode PDF Generator.

Security principles:
- Every record lookup and export strictly enforces `patient_id == authenticated_patient.id`.
- Rejects any request containing a foreign or unauthorized record ID (HTTP 403).
- Pure in-memory PDF generation (fpdf2 + uharfbuzz for Bengali OpenType shaping) — zero temp files,
  zero permanent public URLs, zero medical text or PDF bytes written to logs.
- Only includes sections matching the patient's explicitly selected records.
"""
from __future__ import annotations

from datetime import date, datetime, timezone
import logging
from pathlib import Path
from typing import Any, Optional
import uuid

from fpdf import FPDF
from fpdf.enums import XPos, YPos
from sqlalchemy.orm import Session, joinedload

from app.models import (
    Allergy,
    Consultation,
    Diagnosis,
    Document,
    DocumentExtraction,
    Followup,
    Investigation,
    Medicine,
    PatientProfile,
    TreatmentOutcome,
    User,
)
from app.services import nexa_service

logger = logging.getLogger("medledger.smart_share")

_FONT_DIRS = [
    Path(__file__).resolve().parent.parent / "assets" / "fonts",
    Path("/usr/share/fonts/truetype/noto"),
    Path("C:/Windows/Fonts"),
]

_MOSS = (47, 79, 62)
_MOSS_SOFT = (95, 115, 101)
_SAGE_BG = (235, 241, 234)
_IVORY_BG = (250, 248, 243)
_PEACH_ACCENT = (184, 106, 60)
_CHARCOAL = (31, 45, 37)
_BORDER = (205, 217, 204)

ALLOWED_CATEGORIES = {
    "visit",
    "diagnosis",
    "medicine",
    "allergy",
    "investigation",
    "outcome",
    "followup",
    "document",
}

SECTION_ORDER = [
    ("visit", "Medical History — Consultations & Visits", "চিকিৎসা ইতিহাস — ভিজিট ও পরামর্শ"),
    ("diagnosis", "Recorded Diagnoses", "নথিভুক্ত রোগ নির্ণয়"),
    ("investigation", "Investigations & Lab Reports", "পরীক্ষা-নিরীক্ষা ও ল্যাব রিপোর্ট"),
    ("medicine", "Prescriptions & Medicines", "প্রেসক্রিপশন ও ওষুধসমূহ"),
    ("allergy", "Recorded Allergies", "নথিভুক্ত অ্যালার্জি"),
    ("outcome", "Treatment Outcomes", "চিকিৎসার ফলাফল"),
    ("followup", "Follow-ups", "ফলো-আপ নির্দেশনা"),
    ("document", "Referenced Original Documents", "সংযুক্ত মূল নথিপত্র"),
]


def _has_bengali(text: str) -> bool:
    return any("\u0980" <= ch <= "\u09ff" for ch in (text or ""))


def _find_font(candidates: tuple[str, ...]) -> Optional[Path]:
    for d in _FONT_DIRS:
        if not d.exists():
            continue
        for name in candidates:
            p = d / name
            if p.exists():
                return p
    return None


def search_shareable_records(
    db: Session,
    *,
    patient: PatientProfile,
    query: str = "",
    category: Optional[str] = None,
    hospital: Optional[str] = None,
    specialty: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    limit: int = 30,
) -> dict[str, Any]:
    """Precision search for Smart Share. Returns empty by default when no search or filter is supplied."""
    q_clean = (query or "").strip()
    cat_clean = (category or "").strip().lower() or None
    hosp_clean = (hospital or "").strip().lower() or None
    spec_clean = (specialty or "").strip().lower() or None

    if not any([q_clean, cat_clean, hosp_clean, spec_clean, date_from, date_to]):
        return {"records": [], "filter_options": _filter_options(db, patient)}

    # Build targeted search query combining optional specialty
    effective_query = " ".join(filter(None, [q_clean, spec_clean or ""])).strip()
    strict_groups = nexa_service._detect_primary_topic_groups(effective_query, nexa_service._extract_tokens(effective_query)) if effective_query else []

    categories = [cat_clean] if (cat_clean and cat_clean in ALLOWED_CATEGORIES) else ["visit", "diagnosis", "investigation", "medicine", "allergy", "outcome", "followup", "document"]
    want_all_blood = any(k in effective_query.lower() for k in ("all blood", "blood reports", "সব রক্তের"))

    res = nexa_service.retrieve_patient_records(
        db,
        patient=patient,
        query=effective_query or (cat_clean or ""),
        intent_category="GET_INVESTIGATION" if (strict_groups and any(g in strict_groups for g in nexa_service.INVESTIGATION_ONLY_GROUPS)) else "SEARCH_MEDICAL_HISTORY",
        categories=categories,
        topic_keywords=nexa_service._expand_keywords(effective_query) if effective_query else [],
        latest_only=False,
        want_all_blood=want_all_blood,
        single_match_only=False,
        include_geniffy=False,
        limit=limit,
    )

    records = res["records"]

    # Apply explicit structured UI filters
    filtered: list[dict[str, Any]] = []
    for rec in records:
        if cat_clean and rec.get("category") != cat_clean:
            continue
        if hosp_clean and hosp_clean not in str(rec.get("hospital_or_lab") or "").lower():
            continue
        rec_date_str = str(rec.get("date") or "")
        if date_from and rec_date_str:
            try:
                if date.fromisoformat(rec_date_str[:10]) < date_from:
                    continue
            except ValueError:
                pass
        if date_to and rec_date_str:
            try:
                if date.fromisoformat(rec_date_str[:10]) > date_to:
                    continue
            except ValueError:
                pass
        filtered.append(rec)

    return {
        "records": filtered,
        "filter_options": _filter_options(db, patient),
    }


def _filter_options(db: Session, patient: PatientProfile) -> dict[str, list[str]]:
    hospitals: set[str] = set()
    for (h,) in db.query(Consultation.hospital_name).filter(Consultation.patient_id == patient.id).distinct().all():
        if h:
            hospitals.add(h)
    for (h,) in db.query(Investigation.hospital_or_lab).filter(Investigation.patient_id == patient.id).distinct().all():
        if h:
            hospitals.add(h)
    return {
        "categories": sorted(ALLOWED_CATEGORIES),
        "hospitals": sorted(hospitals),
        "specialties": ["Orthopedics", "Neurology", "Internal Medicine", "Radiology", "Hematology", "Biochemistry"],
    }


def resolve_selected_records(
    db: Session,
    *,
    patient: PatientProfile,
    items: list[dict[str, str]],
) -> list[dict[str, Any]]:
    """Strictly verify ownership of every selected record ID against authenticated patient.id.

    Raises PermissionError if any requested ID belongs to another patient or cannot be verified.
    """
    if not items:
        return []
    if len(items) > 40:
        raise ValueError("You can export up to 40 selected records per PDF summary.")

    docs = db.query(Document).filter(Document.patient_id == patient.id).all()
    doc_map = {str(d.id): d for d in docs}
    resolved: list[dict[str, Any]] = []
    seen: set[tuple[str, str]] = set()

    for raw in items:
        cat = str(raw.get("category") or "").strip().lower()
        rid_str = str(raw.get("record_id") or "").strip()
        if cat not in ALLOWED_CATEGORIES:
            raise PermissionError("Unsupported or unauthorized record category.")
        try:
            rid = uuid.UUID(rid_str)
        except ValueError as exc:
            raise PermissionError("Invalid record reference.") from exc

        key = (cat, str(rid))
        if key in seen:
            continue
        seen.add(key)

        if cat == "visit":
            c = db.query(Consultation).filter(Consultation.id == rid, Consultation.patient_id == patient.id).first()
            if not c:
                raise PermissionError("One or more selected records do not belong to your account.")
            doc_id_str = str(c.document_id) if c.document_id else None
            doc = doc_map.get(doc_id_str) if doc_id_str else None
            syn = nexa_service._is_synthetic_demo_record(c.hospital_name, c.clinical_notes, c.reason_for_visit)
            vc, vl = nexa_service._verification_label(c.verification_status, c.source_type, bool(doc_id_str), syn)
            resolved.append({
                "id": f"visit-{c.id}",
                "record_id": str(c.id),
                "category": "visit",
                "title": c.reason_for_visit,
                "date": c.visit_date.isoformat(),
                "hospital_or_lab": c.hospital_name,
                "doctor_name": c.doctor_name,
                "summary": c.clinical_notes or c.original_text or c.reason_for_visit,
                "verification_code": vc,
                "verification_label": vl,
                "is_synthetic_demo": syn,
                "document_id": doc_id_str,
                "document_name": doc.file_name if doc else None,
                "parameters": [],
            })
        elif cat == "diagnosis":
            d = db.query(Diagnosis).filter(Diagnosis.id == rid, Diagnosis.patient_id == patient.id).first()
            if not d:
                raise PermissionError("One or more selected records do not belong to your account.")
            syn = nexa_service._is_synthetic_demo_record(d.original_text, d.condition_name)
            vc, vl = nexa_service._verification_label(d.verification_status, d.source_type, False, syn)
            resolved.append({
                "id": f"diagnosis-{d.id}",
                "record_id": str(d.id),
                "category": "diagnosis",
                "title": d.condition_name,
                "date": d.diagnosed_date.isoformat(),
                "hospital_or_lab": None,
                "doctor_name": d.author_name,
                "summary": f"Status: {d.status}" + (f" | {d.original_text}" if d.original_text else ""),
                "verification_code": vc,
                "verification_label": vl,
                "is_synthetic_demo": syn,
                "document_id": None,
                "document_name": None,
                "parameters": [],
            })
        elif cat == "investigation":
            inv = (
                db.query(Investigation)
                .options(joinedload(Investigation.results))
                .filter(Investigation.id == rid, Investigation.patient_id == patient.id)
                .first()
            )
            if not inv:
                raise PermissionError("One or more selected records do not belong to your account.")
            doc_id_str = str(inv.document_id) if inv.document_id else None
            doc = doc_map.get(doc_id_str) if doc_id_str else None
            syn = nexa_service._is_synthetic_demo_record(inv.hospital_or_lab, inv.notes)
            vc, vl = nexa_service._verification_label(inv.verification_status, inv.source_type, bool(doc_id_str), syn)
            resolved.append({
                "id": f"investigation-{inv.id}",
                "record_id": str(inv.id),
                "category": "investigation",
                "title": inv.test_name,
                "date": (inv.completed_date or inv.ordered_date).isoformat(),
                "hospital_or_lab": inv.hospital_or_lab,
                "doctor_name": inv.author_name,
                "summary": f"Status: {inv.status}" + (f" | Notes: {inv.notes}" if inv.notes else ""),
                "verification_code": vc,
                "verification_label": vl,
                "is_synthetic_demo": syn,
                "document_id": doc_id_str,
                "document_name": doc.file_name if doc else None,
                "parameters": [
                    {
                        "parameter_name": r.parameter_name,
                        "result_value": r.result_value,
                        "unit": r.unit or "",
                        "reference_range": r.reference_range or "",
                        "abnormal_flag": r.abnormal_flag or "normal",
                    }
                    for r in inv.results
                ],
            })
        elif cat == "medicine":
            m = db.query(Medicine).filter(Medicine.id == rid, Medicine.patient_id == patient.id).first()
            if not m:
                raise PermissionError("One or more selected records do not belong to your account.")
            doc_id_str = str(m.document_id) if m.document_id else None
            doc = doc_map.get(doc_id_str) if doc_id_str else None
            syn = nexa_service._is_synthetic_demo_record(m.hospital_name, m.original_text)
            vc, vl = nexa_service._verification_label(m.verification_status, m.source_type, bool(doc_id_str), syn)
            dose_bits = " ".join(filter(None, [m.dosage, m.frequency, m.duration]))
            summary = f"{m.name} {dose_bits} | Status: {m.status.replace('_', ' ')}"
            if m.doctor_outcome:
                summary += f" | Outcome: {m.doctor_outcome}"
            if m.side_effects:
                summary += f" | Side effects: {m.side_effects}"
            resolved.append({
                "id": f"medicine-{m.id}",
                "record_id": str(m.id),
                "category": "medicine",
                "title": f"{m.name} {m.dosage or ''}".strip(),
                "date": m.prescribed_date.isoformat(),
                "hospital_or_lab": m.hospital_name,
                "doctor_name": m.prescribing_doctor,
                "summary": summary,
                "verification_code": vc,
                "verification_label": vl,
                "is_synthetic_demo": syn,
                "document_id": doc_id_str,
                "document_name": doc.file_name if doc else None,
                "parameters": [],
            })
        elif cat == "allergy":
            a = db.query(Allergy).filter(Allergy.id == rid, Allergy.patient_id == patient.id).first()
            if not a:
                raise PermissionError("One or more selected records do not belong to your account.")
            syn = nexa_service._is_synthetic_demo_record(a.notes, a.original_text)
            vc, vl = nexa_service._verification_label(a.verification_status, a.source_type, False, syn)
            resolved.append({
                "id": f"allergy-{a.id}",
                "record_id": str(a.id),
                "category": "allergy",
                "title": f"{a.allergen} ({a.severity})",
                "date": a.recorded_date.isoformat(),
                "hospital_or_lab": None,
                "doctor_name": a.author_name,
                "summary": f"Reaction: {a.reaction or 'Not specified'} | Severity: {a.severity} | Active: {'Yes' if a.is_active else 'No'}" + (f" | Notes: {a.notes}" if a.notes else ""),
                "verification_code": vc,
                "verification_label": vl,
                "is_synthetic_demo": syn,
                "document_id": None,
                "document_name": None,
                "parameters": [],
            })
        elif cat == "outcome":
            o = db.query(TreatmentOutcome).filter(TreatmentOutcome.id == rid, TreatmentOutcome.patient_id == patient.id).first()
            if not o:
                raise PermissionError("One or more selected records do not belong to your account.")
            syn = nexa_service._is_synthetic_demo_record(o.doctor_notes, o.patient_feedback)
            vc, vl = nexa_service._verification_label(o.verification_status, o.source_type, False, syn)
            resolved.append({
                "id": f"outcome-{o.id}",
                "record_id": str(o.id),
                "category": "outcome",
                "title": f"{o.treatment_name} ({o.outcome_status})",
                "date": o.recorded_date.isoformat(),
                "hospital_or_lab": None,
                "doctor_name": o.recorded_by_name,
                "summary": o.doctor_notes or o.patient_feedback or o.side_effects or o.outcome_status,
                "verification_code": vc,
                "verification_label": vl,
                "is_synthetic_demo": syn,
                "document_id": None,
                "document_name": None,
                "parameters": [],
            })
        elif cat == "followup":
            f = db.query(Followup).filter(Followup.id == rid, Followup.patient_id == patient.id).first()
            if not f:
                raise PermissionError("One or more selected records do not belong to your account.")
            syn = nexa_service._is_synthetic_demo_record(f.hospital_name, f.title, f.instructions)
            vc, vl = nexa_service._verification_label("verified" if f.source_type == "doctor_entry" else "patient_reported", f.source_type, False, syn)
            resolved.append({
                "id": f"followup-{f.id}",
                "record_id": str(f.id),
                "category": "followup",
                "title": f.title,
                "date": f.due_date.isoformat(),
                "hospital_or_lab": f.hospital_name,
                "doctor_name": f.doctor_name,
                "summary": f"Status: {f.status}" + (f" | {f.instructions}" if f.instructions else ""),
                "verification_code": vc,
                "verification_label": vl,
                "is_synthetic_demo": syn,
                "document_id": None,
                "document_name": None,
                "parameters": [],
            })
        elif cat == "document":
            doc = doc_map.get(str(rid))
            if not doc:
                raise PermissionError("One or more selected records do not belong to your account.")
            ext = db.query(DocumentExtraction).filter(DocumentExtraction.document_id == doc.id).order_by(DocumentExtraction.created_at.desc()).first()
            ext_text = (ext.raw_text or "") if ext else ""
            vstat = "ai_extracted_pending" if (ext and ext.verification_status == "ai_extracted_pending" and doc.extraction_status != "confirmed") else "confirmed"
            syn = nexa_service._is_synthetic_demo_record(doc.file_name, ext_text)
            vc, vl = nexa_service._verification_label(vstat, "pdf" if "pdf" in doc.mime_type else "image", True, syn)
            resolved.append({
                "id": f"document-{doc.id}",
                "record_id": str(doc.id),
                "category": "document",
                "title": doc.file_name,
                "date": doc.created_at.date().isoformat(),
                "hospital_or_lab": None,
                "doctor_name": None,
                "summary": f"Type: {doc.document_type.replace('_', ' ')} | Extraction: {doc.extraction_status}" + (f" | Preview: {ext_text[:300]}" if ext_text else ""),
                "verification_code": vc,
                "verification_label": vl,
                "is_synthetic_demo": syn,
                "document_id": str(doc.id),
                "document_name": doc.file_name,
                "parameters": [],
            })

    return resolved


class _MedLedgerPDF(FPDF):
    def __init__(self, *, latin_font: str, bn_font: Optional[str], has_bn_bold: bool, is_bn_doc: bool):
        super().__init__(orientation="P", unit="mm", format="A4")
        self.latin_font = latin_font
        self.bn_font = bn_font
        self.has_bn_bold = has_bn_bold
        self.is_bn_doc = is_bn_doc
        self.set_margins(14, 14, 14)
        self.set_auto_page_break(auto=True, margin=18)

    def _safe_text(self, text: str) -> str:
        t = str(text or "")
        if self.latin_font == "Helvetica" and not self.bn_font:
            return t.replace("—", "-").replace("·", "|").replace("→", "->").encode("latin-1", "replace").decode("latin-1")
        if _has_bengali(t) and not self.bn_font:
            return "[Bengali text — install NotoSansBengali font on server to render in PDF] " + t.encode("latin-1", "ignore").decode("latin-1")
        return t

    def use_font_for(self, text: str, *, style: str = "", size: float = 9.5) -> str:
        safe = self._safe_text(text)
        if _has_bengali(safe) and self.bn_font:
            use_style = style if (style == "B" and self.has_bn_bold) else ""
            self.set_font(self.bn_font, style=use_style, size=size)
        else:
            use_style = style if style in ("", "B", "I") else ""
            self.set_font(self.latin_font, style=use_style, size=size)
        return safe

    def footer(self):
        self.set_y(-13)
        self.set_draw_color(*_BORDER)
        self.line(14, self.get_y(), 196, self.get_y())
        self.ln(2)
        self.set_font(self.latin_font, size=7.5)
        self.set_text_color(*_MOSS_SOFT)
        self.cell(120, 5, "MedLedger Smart Share | AI-assisted summaries are not medical diagnoses.", align="L")
        self.cell(0, 5, f"Page {self.page_no()} of {{nb}}", align="R")


def generate_summary_pdf(
    *,
    patient: PatientProfile,
    user: User,
    records: list[dict[str, Any]],
    language: str = "en",
    recipient_name: Optional[str] = None,
    recipient_hospital: Optional[str] = None,
    recipient_email: Optional[str] = None,
    recipient_note: Optional[str] = None,
) -> bytes:
    """Build a crisp, branded, patient-controlled medical summary PDF in memory."""
    if not records:
        raise ValueError("Select at least one record before generating a PDF.")

    is_bn = language == "bn"
    bn_reg = _find_font(("NotoSansBengali-Regular.ttf", "vrinda.ttf"))
    bn_bold = _find_font(("NotoSansBengali-Bold.ttf", "vrindab.ttf"))
    latin_reg = _find_font(("NotoSans-Regular.ttf", "arial.ttf"))
    latin_bold = _find_font(("NotoSans-Bold.ttf", "arialbd.ttf"))

    use_ttf_latin = latin_reg is not None
    latin_family = "MLSans" if use_ttf_latin else "Helvetica"
    bn_family = "MLBengali" if bn_reg is not None else None

    pdf = _MedLedgerPDF(
        latin_font=latin_family,
        bn_font=bn_family,
        has_bn_bold=bool(bn_bold),
        is_bn_doc=is_bn,
    )
    pdf.alias_nb_pages()

    if use_ttf_latin and latin_reg:
        pdf.add_font(latin_family, "", str(latin_reg))
        pdf.add_font(latin_family, "B", str(latin_bold or latin_reg))
        pdf.add_font(latin_family, "I", str(latin_reg))
    if bn_family and bn_reg:
        pdf.add_font(bn_family, "", str(bn_reg))
        if bn_bold:
            pdf.add_font(bn_family, "B", str(bn_bold))

    try:
        pdf.set_text_shaping(use_shaping_engine=True)
    except Exception as exc:
        logger.warning("HarfBuzz text shaping unavailable: %s", exc)

    pdf.add_page()

    # Header Banner
    pdf.set_fill_color(*_MOSS)
    pdf.rect(0, 0, 210, 32, style="F")
    pdf.set_fill_color(*_PEACH_ACCENT)
    pdf.rect(0, 32, 210, 1.5, style="F")

    pdf.set_xy(14, 7)
    pdf.set_text_color(250, 248, 243)
    title_str = "MedLedger — Patient Medical Summary"
    pdf.use_font_for(title_str, style="B", size=16)
    pdf.cell(0, 8, pdf._safe_text(title_str), new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    pdf.set_x(14)
    pdf.set_text_color(220, 231, 219)
    sub_str = "Your Medical History. The Right Details. Shared Securely."
    pdf.use_font_for(sub_str, size=9)
    pdf.cell(0, 5, pdf._safe_text(sub_str), new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    exported_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    pdf.set_x(14)
    pdf.set_text_color(251, 230, 212)
    meta_top = f"Generated: {exported_at}   |   Records Included: {len(records)}"
    pdf.use_font_for(meta_top, size=8.5)
    pdf.cell(0, 5, pdf._safe_text(meta_top), new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    pdf.set_y(39)

    # Patient Card
    pdf.set_fill_color(*_IVORY_BG)
    pdf.set_draw_color(*_BORDER)
    box_y = pdf.get_y()
    pdf.rect(14, box_y, 182, 20, style="DF")

    pdf.set_xy(18, box_y + 3)
    pdf.set_text_color(*_CHARCOAL)
    line1 = f"Patient: {user.full_name}   |   MedLedger ID: {patient.medledger_patient_code}"
    pdf.use_font_for(line1, style="B", size=10)
    pdf.cell(0, 6, pdf._safe_text(line1), new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    pdf.set_x(18)
    pdf.set_text_color(*_MOSS_SOFT)
    bg_txt = patient.blood_group if (patient.blood_group and patient.blood_group_confirmed) else "Unconfirmed / Not disclosed"
    line2 = f"Blood Group: {bg_txt}   |   District: {patient.district or 'Not recorded'}"
    pdf.use_font_for(line2, size=8.8)
    pdf.cell(0, 5.5, pdf._safe_text(line2), new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    if any(r.get("is_synthetic_demo") for r in records):
        pdf.set_x(18)
        pdf.set_text_color(*_PEACH_ACCENT)
        syn_banner = "NOTE: Includes SYNTHETIC DEMO DATA — not a real clinical record."
        pdf.use_font_for(syn_banner, style="B", size=8)
        pdf.cell(0, 4.5, pdf._safe_text(syn_banner), new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    pdf.set_y(box_y + 24)

    # Optional Recipient Box
    if any([recipient_name, recipient_hospital, recipient_email, recipient_note]):
        pdf.set_fill_color(*_SAGE_BG)
        rec_y = pdf.get_y()
        lines_r = []
        if recipient_name:
            lines_r.append(f"Prepared for: {recipient_name}")
        if recipient_hospital:
            lines_r.append(f"Hospital / Clinic: {recipient_hospital}")
        if recipient_email:
            lines_r.append(f"Email: {recipient_email}")
        if recipient_note:
            lines_r.append(f"Patient Note: {recipient_note}")
        h_box = 7 + len(lines_r) * 5.2
        pdf.rect(14, rec_y, 182, h_box, style="DF")
        pdf.set_xy(18, rec_y + 3)
        pdf.set_text_color(*_MOSS)
        for lr in lines_r:
            pdf.set_x(18)
            safe_lr = pdf.use_font_for(lr, size=8.8)
            pdf.multi_cell(174, 4.8, safe_lr)
        pdf.ln(3)

    # Group selected records ONLY into sections that actually have items
    grouped: dict[str, list[dict[str, Any]]] = {}
    for rec in records:
        grouped.setdefault(rec["category"], []).append(rec)

    sec_num = 1
    doc_refs_seen: list[str] = []
    for cat_key, title_en, title_bn in SECTION_ORDER:
        items_in_sec = grouped.get(cat_key)
        if not items_in_sec:
            continue

        heading = f"Section {sec_num} — {title_bn if is_bn else title_en}"
        sec_num += 1
        pdf.ln(2)
        pdf.set_fill_color(*_SAGE_BG)
        pdf.set_text_color(*_MOSS)
        safe_h = pdf.use_font_for(heading, style="B", size=11)
        pdf.cell(0, 7.5, f"  {safe_h}", fill=True, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.ln(1.5)

        for r in items_in_sec:
            if pdf.get_y() > 252:
                pdf.add_page()

            pdf.set_draw_color(*_BORDER)
            pdf.set_text_color(*_CHARCOAL)
            safe_t = pdf.use_font_for(r["title"], style="B", size=9.8)
            pdf.set_x(16)
            pdf.multi_cell(178, 5.2, safe_t)

            meta_bits = [b for b in [f"Date: {r.get('date') or 'Unrecorded'}", r.get("hospital_or_lab"), r.get("doctor_name")] if b]
            pdf.set_text_color(*_MOSS_SOFT)
            safe_m = pdf.use_font_for("  |  ".join(meta_bits), size=8.3)
            pdf.set_x(16)
            pdf.multi_cell(178, 4.3, safe_m)

            # Verification status pill text
            pdf.set_text_color(*(_PEACH_ACCENT if r.get("is_synthetic_demo") else _MOSS))
            safe_v = pdf.use_font_for(f"Source Status: {r.get('verification_label', 'Patient reported')}", style="B", size=8)
            pdf.set_x(16)
            pdf.cell(0, 4.3, safe_v, new_x=XPos.LMARGIN, new_y=YPos.NEXT)

            # Investigation parameters table
            params = r.get("parameters") or []
            if params:
                pdf.ln(1)
                pdf.set_x(16)
                pdf.set_fill_color(*_IVORY_BG)
                pdf.set_text_color(*_MOSS)
                pdf.use_font_for("Parameter", style="B", size=8)
                pdf.cell(62, 5.5, "Parameter", border=1, fill=True)
                pdf.cell(38, 5.5, "Result", border=1, fill=True)
                pdf.cell(42, 5.5, "Reference", border=1, fill=True)
                pdf.cell(36, 5.5, "Flag", border=1, fill=True, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
                pdf.set_text_color(*_CHARCOAL)
                for p in params:
                    if pdf.get_y() > 268:
                        pdf.add_page()
                    pdf.set_x(16)
                    val_unit = f"{p.get('result_value', '')} {p.get('unit', '')}".strip()
                    flag_txt = str(p.get("abnormal_flag") or "normal").upper()
                    pdf.use_font_for(p.get("parameter_name", ""), size=8)
                    pdf.cell(62, 5, pdf._safe_text(str(p.get("parameter_name", ""))[:34]), border=1)
                    pdf.use_font_for(val_unit, style="B", size=8)
                    pdf.cell(38, 5, pdf._safe_text(val_unit[:22]), border=1)
                    pdf.use_font_for(p.get("reference_range", ""), size=7.8)
                    pdf.cell(42, 5, pdf._safe_text(str(p.get("reference_range", "") or "-")[:24]), border=1)
                    if flag_txt not in ("NORMAL", ""):
                        pdf.set_text_color(180, 48, 36)
                    pdf.use_font_for(flag_txt, style="B" if flag_txt != "NORMAL" else "", size=7.6)
                    pdf.cell(36, 5, pdf._safe_text(flag_txt[:18]), border=1, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
                    pdf.set_text_color(*_CHARCOAL)
                pdf.ln(1)
            elif r.get("summary"):
                pdf.set_text_color(*_CHARCOAL)
                safe_s = pdf.use_font_for(str(r["summary"]), size=8.6)
                pdf.set_x(16)
                pdf.multi_cell(178, 4.5, safe_s)

            if r.get("document_name"):
                doc_refs_seen.append(r["document_name"])
                pdf.set_text_color(*_MOSS_SOFT)
                safe_d = pdf.use_font_for(f"Linked original document: {r['document_name']} (not merged inline)", size=7.8)
                pdf.set_x(16)
                pdf.cell(0, 4, safe_d, new_x=XPos.LMARGIN, new_y=YPos.NEXT)

            pdf.set_draw_color(*_BORDER)
            pdf.ln(1.5)
            pdf.line(16, pdf.get_y(), 194, pdf.get_y())
            pdf.ln(2.5)

    # Disclaimer footer box
    if pdf.get_y() > 258:
        pdf.add_page()
    pdf.ln(3)
    pdf.set_fill_color(*_IVORY_BG)
    pdf.set_draw_color(*_PEACH_ACCENT)
    disc_y = pdf.get_y()
    disc_txt = (
        "Important Notice: This summary was generated at the patient's explicit request via MedLedger Smart Share. "
        "It reflects recorded entries and source labels at the time of export. It is not a medical diagnosis or prescription. "
        "Once downloaded or shared externally, handling depends on the recipient and your device."
    )
    pdf.set_xy(16, disc_y + 2)
    pdf.set_text_color(*_MOSS_SOFT)
    safe_disc = pdf.use_font_for(disc_txt, size=7.8)
    pdf.multi_cell(178, 4.1, safe_disc)
    end_y = pdf.get_y() + 2
    pdf.rect(14, disc_y, 182, end_y - disc_y, style="D")

    if doc_refs_seen:
        # Leave non-empty metadata note in PDF properties only (no PHI!)
        pdf.set_title("MedLedger — Patient Medical Summary")
        pdf.set_author("MedLedger Smart Share")
    else:
        pdf.set_title("MedLedger — Patient Medical Summary")
        pdf.set_author("MedLedger Smart Share")

    return bytes(pdf.output())
