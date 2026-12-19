import re
import uuid
from datetime import date
from pathlib import Path
from typing import Any, Optional

from fastapi import HTTPException, UploadFile, status
from pypdf import PdfReader
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import Document, DocumentExtraction
from app.services import gemini_service, supabase_service

ALLOWED_DOCUMENT_EXTENSIONS = {".jpg", ".jpeg", ".png", ".pdf"}
ALLOWED_DOCUMENT_MIMES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "application/pdf",
}


def validate_and_store_document(
    db: Session,
    *,
    patient_id: uuid.UUID,
    uploaded_by_user_id: uuid.UUID,
    file: UploadFile,
    document_type: str = "prescription",
) -> Document:
    settings = get_settings()
    filename = Path(file.filename or "document.bin").name
    ext = Path(filename).suffix.lower()
    content_type = (file.content_type or "").lower()

    if ext not in ALLOWED_DOCUMENT_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file extension '{ext}'. Allowed: JPG, JPEG, PNG, PDF.",
        )
    if content_type and content_type not in ALLOWED_DOCUMENT_MIMES and content_type != "application/octet-stream":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported MIME type '{content_type}'. Allowed: image/jpeg, image/png, application/pdf.",
        )

    raw_bytes = file.file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    doc_id = uuid.uuid4()
    safe_name = f"{doc_id}_{re.sub(r'[^A-Za-z0-9._-]', '_', filename)}"
    mime_resolved = content_type or ("application/pdf" if ext == ".pdf" else "image/jpeg")

    storage_backend = "local"
    storage_path = ""

    if settings.is_production and not settings.is_supabase_storage_live:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Private Supabase Storage (SUPABASE_URL and SUPABASE_SECRET_KEY) is required in production.",
        )

    if settings.is_supabase_storage_live:
        object_key = f"documents/{patient_id}/{safe_name}"
        uploaded_key = supabase_service.upload_private_file(object_key, raw_bytes, mime_resolved)
        if uploaded_key:
            storage_backend = "supabase"
            storage_path = uploaded_key
        elif settings.is_production:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Failed to store document in private Supabase Storage.",
            )

    if storage_backend == "local":
        patient_dir = Path(settings.LOCAL_STORAGE_DIR) / "documents" / str(patient_id)
        patient_dir.mkdir(parents=True, exist_ok=True)
        dest_path = patient_dir / safe_name
        dest_path.write_bytes(raw_bytes)
        storage_path = str(dest_path)

    doc = Document(
        id=doc_id,
        patient_id=patient_id,
        file_name=filename,
        mime_type=mime_resolved,
        file_size_bytes=len(raw_bytes),
        storage_path=storage_path,
        storage_backend=storage_backend,
        document_type=document_type,
        extraction_status="pending",
        uploaded_by_user_id=uploaded_by_user_id,
    )
    db.add(doc)
    db.flush()
    return doc


def read_document_bytes(document: Document) -> Optional[bytes]:
    if document.storage_backend == "supabase":
        data = supabase_service.download_private_file(document.storage_path)
        if data is not None:
            return data
    file_path = Path(document.storage_path)
    if file_path.exists():
        return file_path.read_bytes()
    return None


def extract_document_candidates(
    db: Session,
    *,
    document: Document,
    hint_text: Optional[str] = None,
) -> DocumentExtraction:
    """Extract candidate medical fields. Always marked ai_extracted_pending until confirmed."""
    settings = get_settings()
    raw_text = hint_text or ""
    extractor_engine = "manual_ocr_fallback"
    extracted: dict[str, Any] = {}
    gemini_error: Optional[str] = None

    file_bytes = read_document_bytes(document)

    if document.mime_type == "application/pdf" and file_bytes:
        try:
            import io
            reader = PdfReader(io.BytesIO(file_bytes))
            pdf_text = "\n".join(page.extract_text() or "" for page in reader.pages).strip()
            if pdf_text:
                raw_text = (raw_text + "\n" + pdf_text).strip()
                extractor_engine = "pypdf"
        except Exception:
            pass

    if settings.is_gemini_live and file_bytes:
        gem_res, gem_err = gemini_service.extract_document_with_gemini(file_bytes, document.mime_type)
        if gem_res:
            extracted = gem_res
            extractor_engine = "gemini"
        else:
            gemini_error = gem_err

    if not extracted:
        extracted = _heuristic_parse_medical_text(raw_text, document.document_type)
        if gemini_error:
            extracted["gemini_error"] = gemini_error

    extracted["verification_status"] = "ai_extracted_pending"
    extracted["requires_confirmation"] = True

    extraction = DocumentExtraction(
        document_id=document.id,
        patient_id=document.patient_id,
        extractor_engine=extractor_engine,
        raw_text=raw_text or None,
        extracted_json=extracted,
        verification_status="ai_extracted_pending",
    )
    document.extraction_status = "extracted"
    db.add(extraction)
    db.add(document)
    db.flush()
    return extraction


def _heuristic_parse_medical_text(text: str, doc_type: str) -> dict[str, Any]:
    """Deterministic fallback parser when OCR/Gemini API credentials are not supplied."""
    cleaned = (text or "").strip()
    hospital_match = re.search(r"(?:Hospital|Clinic|Medical College|হাসপাতাল)\s*[:\-]?\s*([A-Za-z0-9\s.,&-]{3,60})", cleaned, re.I)
    doctor_match = re.search(r"(?:Dr\.?|Doctor|ডাঃ)\s*([A-Za-z\s.]{3,50})", cleaned, re.I)
    diag_match = re.search(r"(?:Diagnosis|Dx|Impression|রোগ নির্ণয়)\s*[:\-]?\s*([^\n.;]{3,80})", cleaned, re.I)

    medicines = []
    for line in cleaned.splitlines():
        m = re.search(r"(?:Tab\.?|Cap\.?|Syp\.?|Rx)?\s*([A-Z][A-Za-z0-9-]{2,30})\s+(\d+\s*(?:mg|ml|mcg|g))\b(.*)$", line.strip(), re.I)
        if m:
            medicines.append(
                {
                    "name": m.group(1).strip(),
                    "dosage": m.group(2).strip(),
                    "frequency": m.group(3).strip()[:40] or None,
                    "duration": None,
                }
            )

    investigations = []
    if "cbc" in cleaned.lower() or "hemoglobin" in cleaned.lower() or "platelet" in cleaned.lower():
        investigations.append({"test_name": "Complete Blood Count (CBC)", "result_value": None, "unit": None, "reference_range": None})

    return {
        "document_type": doc_type,
        "hospital_name": hospital_match.group(1).strip() if hospital_match else None,
        "visit_date": date.today().isoformat() if cleaned else None,
        "doctor_name": doctor_match.group(1).strip() if doctor_match else None,
        "diagnosis": diag_match.group(1).strip() if diag_match else None,
        "medicines": medicines,
        "allergies": [],
        "investigations": investigations,
        "follow_up_instructions": None,
        "extraction_note": (
            "Heuristic / manual extraction fallback used. Please review and complete all fields before confirming."
            if cleaned
            else "No embedded text detected. Enter fields manually below and confirm."
        ),
    }
