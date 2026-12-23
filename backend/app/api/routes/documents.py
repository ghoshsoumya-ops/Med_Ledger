from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_patient, get_current_user, verify_active_doctor_consent
from app.models import (
    Allergy,
    Consultation,
    Diagnosis,
    DoctorProfile,
    Document,
    DocumentExtraction,
    Followup,
    Investigation,
    InvestigationResult,
    MedicationEvent,
    Medicine,
    PatientProfile,
    User,
)
from app.schemas.all import DocumentConfirmRequest, DocumentExtractRequest
from app.services import memory, supabase_service
from app.services.audit import log_audit_event
from app.services.document_processor import extract_document_candidates, read_document_bytes, validate_and_store_document

router = APIRouter(prefix="/documents", tags=["Documents"])


def _authorize_document_access(db: Session, doc: Document, user: User) -> tuple[PatientProfile, User]:
    patient = db.query(PatientProfile).filter(PatientProfile.id == doc.patient_id).first()
    if not patient or patient.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found.")

    if user.role == "patient":
        if patient.user_id != user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized.")
        return patient, user
    if user.role == "doctor":
        doctor = db.query(DoctorProfile).filter(DoctorProfile.user_id == user.id).first()
        if not doctor or doctor.verification_status != "verified":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Verified doctor required.")
        verify_active_doctor_consent(db, doctor, patient.id)
        pat_user = db.query(User).filter(User.id == patient.user_id).first() or user
        return patient, pat_user

    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized.")


@router.get("")
def list_documents(patient: PatientProfile = Depends(get_current_patient), db: Session = Depends(get_db)):
    docs = (
        db.query(Document)
        .filter(Document.patient_id == patient.id)
        .order_by(Document.created_at.desc())
        .all()
    )
    out = []
    for d in docs:
        ext = (
            db.query(DocumentExtraction)
            .filter(DocumentExtraction.document_id == d.id)
            .order_by(DocumentExtraction.created_at.desc())
            .first()
        )
        out.append(
            {
                "id": str(d.id),
                "file_name": d.file_name,
                "mime_type": d.mime_type,
                "file_size_bytes": d.file_size_bytes,
                "document_type": d.document_type,
                "extraction_status": d.extraction_status,
                "created_at": d.created_at.isoformat(),
                "latest_extraction": {
                    "id": str(ext.id),
                    "extractor_engine": ext.extractor_engine,
                    "verification_status": ext.verification_status,
                    "extracted_json": ext.extracted_json,
                }
                if ext
                else None,
            }
        )
    return out


@router.post("/upload", status_code=status.HTTP_201_CREATED)
def upload_document(
    file: UploadFile = File(...),
    document_type: str = Form(default="prescription"),
    patient: PatientProfile = Depends(get_current_patient),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = validate_and_store_document(
        db,
        patient_id=patient.id,
        uploaded_by_user_id=user.id,
        file=file,
        document_type=document_type,
    )
    log_audit_event(
        db,
        actor_user_id=user.id,
        actor_role=user.role,
        event_type="document_uploaded",
        target_type="document",
        target_id=str(doc.id),
        patient_id=patient.id,
        summary=f"Uploaded {doc.document_type}: {doc.file_name}",
    )
    db.commit()
    return {
        "id": str(doc.id),
        "file_name": doc.file_name,
        "mime_type": doc.mime_type,
        "file_size_bytes": doc.file_size_bytes,
        "document_type": doc.document_type,
        "extraction_status": doc.extraction_status,
        "created_at": doc.created_at.isoformat(),
    }


@router.get("/{document_id}")
def get_document_detail(
    document_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    _authorize_document_access(db, doc, user)

    ext = (
        db.query(DocumentExtraction)
        .filter(DocumentExtraction.document_id == doc.id)
        .order_by(DocumentExtraction.created_at.desc())
        .first()
    )
    return {
        "id": str(doc.id),
        "file_name": doc.file_name,
        "mime_type": doc.mime_type,
        "file_size_bytes": doc.file_size_bytes,
        "document_type": doc.document_type,
        "extraction_status": doc.extraction_status,
        "created_at": doc.created_at.isoformat(),
        "extraction": {
            "id": str(ext.id),
            "extractor_engine": ext.extractor_engine,
            "raw_text": ext.raw_text,
            "extracted_json": ext.extracted_json,
            "verification_status": ext.verification_status,
        }
        if ext
        else None,
    }


@router.get("/{document_id}/file")
def download_document_file(
    document_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    _authorize_document_access(db, doc, user)
    if doc.storage_backend == "supabase":
        data = read_document_bytes(doc)
        if data is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stored file not found in Supabase Storage.")
        return Response(
            content=data,
            media_type=doc.mime_type,
            headers={"Content-Disposition": f'inline; filename="{doc.file_name}"'},
        )
    p = Path(doc.storage_path)
    if not p.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stored file not found.")
    return FileResponse(path=str(p), media_type=doc.mime_type, filename=doc.file_name)


@router.get("/{document_id}/signed-url")
def get_document_signed_url(
    document_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return a short-lived signed URL for private Supabase Storage objects, or proxy hint in local dev."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    _authorize_document_access(db, doc, user)
    if doc.storage_backend == "supabase":
        ttl = 300
        signed = supabase_service.create_signed_download_url(doc.storage_path, expires_in=ttl)
        if signed:
            return {
                "document_id": str(doc.id),
                "file_name": doc.file_name,
                "mime_type": doc.mime_type,
                "mode": "signed",
                "url": signed,
                "expires_in": ttl,
            }
    return {
        "document_id": str(doc.id),
        "file_name": doc.file_name,
        "mime_type": doc.mime_type,
        "mode": "proxy",
        "url": None,
        "proxy_path": f"/documents/{doc.id}/file",
        "expires_in": None,
    }


@router.post("/{document_id}/extract")
def extract_document(
    document_id: uuid.UUID,
    payload: Optional[DocumentExtractRequest] = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    _authorize_document_access(db, doc, user)

    ext = extract_document_candidates(
        db,
        document=doc,
        hint_text=payload.hint_text if payload else None,
    )
    db.commit()
    return {
        "extraction_id": str(ext.id),
        "document_id": str(doc.id),
        "extractor_engine": ext.extractor_engine,
        "verification_status": ext.verification_status,
        "extracted_json": ext.extracted_json,
    }


@router.post("/{document_id}/confirm")
def confirm_document_extraction(
    document_id: uuid.UUID,
    payload: DocumentConfirmRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Confirm reviewed document extraction -> write verified/patient_reported records to PostgreSQL + Geniffy."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    patient, patient_user = _authorize_document_access(db, doc, user)

    ver_status = "verified" if user.role == "doctor" else "patient_reported"
    src_type = "pdf" if doc.mime_type == "application/pdf" else "image"

    visit = Consultation(
        patient_id=patient.id,
        hospital_name=payload.hospital_name.strip(),
        doctor_name=payload.doctor_name,
        visit_date=payload.visit_date,
        reason_for_visit=payload.reason_for_visit.strip(),
        clinical_notes=payload.clinical_notes,
        source_type=src_type,
        author_name=user.full_name,
        verification_status=ver_status,
        document_id=doc.id,
        created_by_user_id=user.id,
    )
    db.add(visit)
    db.flush()

    memory_chunks: list[tuple[str, str]] = [
        (
            "visit",
            f"Confirmed {doc.document_type} ({doc.file_name}) from {visit.hospital_name} "
            f"({visit.doctor_name or 'Doctor unspecified'}): {visit.reason_for_visit}.",
        )
    ]

    if payload.diagnosis and payload.diagnosis.strip():
        db.add(
            Diagnosis(
                patient_id=patient.id,
                consultation_id=visit.id,
                condition_name=payload.diagnosis.strip(),
                status="active",
                diagnosed_date=payload.visit_date,
                source_type=src_type,
                author_name=user.full_name,
                verification_status=ver_status,
            )
        )
        memory_chunks.append(("diagnosis", f"Diagnosis from document: {payload.diagnosis.strip()}."))

    for m in payload.medicines:
        med = Medicine(
            patient_id=patient.id,
            consultation_id=visit.id,
            name=m.name.strip(),
            dosage=m.dosage,
            frequency=m.frequency,
            duration=m.duration,
            prescribed_date=m.prescribed_date or payload.visit_date,
            start_date=m.prescribed_date or payload.visit_date,
            prescribing_doctor=payload.doctor_name,
            hospital_name=payload.hospital_name,
            status=m.status if user.role == "doctor" else "patient_reported",
            source_type=src_type,
            author_name=user.full_name,
            verification_status=ver_status,
            document_id=doc.id,
        )
        db.add(med)
        db.flush()
        db.add(
            MedicationEvent(
                medicine_id=med.id,
                patient_id=patient.id,
                event_type="prescribed",
                new_status=med.status,
                new_dosage=med.dosage,
                recorded_by_name=user.full_name,
                recorded_by_role=user.role,
                event_date=med.prescribed_date,
                source_type=src_type,
                verification_status=ver_status,
            )
        )
        memory_chunks.append(("medicine", f"Confirmed medicine from document: {med.name} {med.dosage or ''} {med.frequency or ''}."))

    for a in payload.allergies:
        db.add(
            Allergy(
                patient_id=patient.id,
                allergen=a.allergen.strip(),
                reaction=a.reaction,
                severity=a.severity,
                recorded_date=a.recorded_date or payload.visit_date,
                source_type=src_type,
                author_name=user.full_name,
                verification_status=ver_status,
            )
        )
        memory_chunks.append(("allergy", f"Allergy from document: {a.allergen} ({a.reaction or 'reaction unspecified'})."))

    for inv_in in payload.investigations:
        inv = Investigation(
            patient_id=patient.id,
            consultation_id=visit.id,
            test_name=inv_in.test_name.strip(),
            ordered_date=inv_in.ordered_date or payload.visit_date,
            completed_date=inv_in.completed_date or payload.visit_date,
            hospital_or_lab=inv_in.hospital_or_lab or payload.hospital_name,
            status=inv_in.status,
            source_type=src_type,
            author_name=user.full_name,
            verification_status=ver_status,
            document_id=doc.id,
        )
        db.add(inv)
        db.flush()
        for r in inv_in.results:
            db.add(
                InvestigationResult(
                    investigation_id=inv.id,
                    patient_id=patient.id,
                    parameter_name=r.parameter_name,
                    result_value=r.result_value,
                    unit=r.unit,
                    reference_range=r.reference_range,
                    abnormal_flag=r.abnormal_flag,
                    result_date=payload.visit_date,
                )
            )
        memory_chunks.append(("investigation", f"Investigation from report: {inv.test_name} ({inv.hospital_or_lab})."))

    if payload.followup_title and payload.followup_due_date:
        db.add(
            Followup(
                patient_id=patient.id,
                consultation_id=visit.id,
                title=payload.followup_title.strip(),
                due_date=payload.followup_due_date,
                hospital_name=payload.hospital_name,
                doctor_name=payload.doctor_name,
                instructions=payload.followup_instructions,
                source_type=src_type,
                author_name=user.full_name,
            )
        )

    doc.extraction_status = "confirmed"
    db.add(doc)
    for ext in db.query(DocumentExtraction).filter(DocumentExtraction.document_id == doc.id).all():
        ext.verification_status = "confirmed"
        ext.confirmed_by_user_id = user.id
        ext.confirmed_at = datetime.now(timezone.utc)
        db.add(ext)

    mem_sync = []
    for idx, (cat, txt) in enumerate(memory_chunks):
        mem_sync.append(
            memory.remember(
                db,
                patient_id=patient.id,
                category=cat,
                content=txt,
                source_type=src_type,
                author_name=user.full_name,
                verification_status=ver_status,
                event_date=payload.visit_date.isoformat(),
                hospital_name=payload.hospital_name,
                idempotency_key=f"doc-{doc.id}-{idx}",
                patient_name=patient_user.full_name,
            )
        )

    db.commit()
    return {"visit_id": str(visit.id), "document_id": str(doc.id), "status": "confirmed", "memory_sync": mem_sync}


@router.delete("/{document_id}")
def delete_document(
    document_id: uuid.UUID,
    patient: PatientProfile = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(Document.id == document_id, Document.patient_id == patient.id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    if doc.storage_backend == "supabase":
        supabase_service.delete_private_file(doc.storage_path)
    else:
        p = Path(doc.storage_path)
        if p.exists():
            p.unlink()
    db.query(DocumentExtraction).filter(DocumentExtraction.document_id == doc.id).delete()
    db.delete(doc)
    db.commit()
    return {"deleted": True, "document_id": str(document_id)}
