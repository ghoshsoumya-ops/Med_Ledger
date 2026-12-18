from datetime import date, datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_patient, get_current_user
from app.models import (
    Allergy,
    AudioRecord,
    Consultation,
    Diagnosis,
    MedicationEvent,
    Medicine,
    PatientProfile,
    User,
)
from app.schemas.all import AudioConfirmRequest, AudioTranscribeRequest
from app.services import memory
from app.services.audio_processor import transcribe_and_extract, validate_and_store_audio

router = APIRouter(prefix="/audio", tags=["Audio & Voice Records"])


@router.get("")
def list_audio_records(patient: PatientProfile = Depends(get_current_patient), db: Session = Depends(get_db)):
    rows = (
        db.query(AudioRecord)
        .filter(AudioRecord.patient_id == patient.id)
        .order_by(AudioRecord.created_at.desc())
        .all()
    )
    return [
        {
            "id": str(a.id),
            "file_name": a.file_name,
            "duration_seconds": a.duration_seconds,
            "language": a.language,
            "transcript_text": a.transcript_text,
            "transcript_confidence": a.transcript_confidence,
            "transcription_engine": a.transcription_engine,
            "extracted_json": a.extracted_json,
            "verification_status": a.verification_status,
            "created_at": a.created_at.isoformat(),
        }
        for a in rows
    ]


@router.post("/upload", status_code=status.HTTP_201_CREATED)
def upload_audio(
    file: UploadFile = File(...),
    language: str = Form(default="bn"),
    duration_seconds: Optional[float] = Form(default=None),
    provided_transcript: Optional[str] = Form(default=None),
    patient: PatientProfile = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    rec = validate_and_store_audio(
        db,
        patient_id=patient.id,
        file=file,
        language=language,
        duration_seconds=duration_seconds,
    )
    if provided_transcript:
        transcribe_and_extract(
            db,
            audio_record=rec,
            provided_transcript=provided_transcript,
            language=language,
        )
    db.commit()
    return {
        "id": str(rec.id),
        "file_name": rec.file_name,
        "language": rec.language,
        "transcript_text": rec.transcript_text,
        "transcript_confidence": rec.transcript_confidence,
        "extracted_json": rec.extracted_json,
        "verification_status": rec.verification_status,
    }


@router.post("/transcribe")
def transcribe_audio(
    payload: AudioTranscribeRequest,
    patient: PatientProfile = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    rec = (
        db.query(AudioRecord)
        .filter(AudioRecord.id == payload.audio_record_id, AudioRecord.patient_id == patient.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Audio record not found.")

    transcribe_and_extract(
        db,
        audio_record=rec,
        provided_transcript=payload.provided_transcript,
        language=payload.language,
    )
    db.commit()
    return {
        "id": str(rec.id),
        "language": rec.language,
        "transcript_text": rec.transcript_text,
        "transcript_confidence": rec.transcript_confidence,
        "transcription_engine": rec.transcription_engine,
        "extracted_json": rec.extracted_json,
        "verification_status": rec.verification_status,
    }


@router.post("/confirm")
def confirm_audio_record(
    payload: AudioConfirmRequest,
    patient: PatientProfile = Depends(get_current_patient),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rec = (
        db.query(AudioRecord)
        .filter(AudioRecord.id == payload.audio_record_id, AudioRecord.patient_id == patient.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Audio record not found.")

    visit = Consultation(
        patient_id=patient.id,
        hospital_name=payload.hospital_name.strip(),
        doctor_name=payload.doctor_name,
        visit_date=payload.visit_date,
        reason_for_visit=payload.reason_for_visit.strip(),
        clinical_notes=payload.edited_transcript.strip(),
        original_text=payload.edited_transcript.strip(),
        language=rec.language,
        source_type="audio",
        author_name=user.full_name,
        verification_status="patient_reported",
        audio_record_id=rec.id,
        created_by_user_id=user.id,
    )
    db.add(visit)
    db.flush()

    memory_chunks: list[tuple[str, str]] = [
        ("visit", f"Voice-recorded update ({rec.language}): {payload.edited_transcript.strip()}")
    ]

    if payload.diagnosis and payload.diagnosis.strip():
        db.add(
            Diagnosis(
                patient_id=patient.id,
                consultation_id=visit.id,
                condition_name=payload.diagnosis.strip(),
                status="active",
                diagnosed_date=payload.visit_date,
                source_type="audio",
                author_name=user.full_name,
                verification_status="patient_reported",
                original_text=payload.edited_transcript.strip(),
            )
        )

    for m in payload.medicines:
        med = Medicine(
            patient_id=patient.id,
            consultation_id=visit.id,
            name=m.name.strip(),
            dosage=m.dosage,
            frequency=m.frequency,
            duration=m.duration,
            prescribed_date=m.prescribed_date or payload.visit_date,
            hospital_name=payload.hospital_name,
            doctor_outcome=None,
            status="patient_reported",
            source_type="audio",
            author_name=user.full_name,
            verification_status="patient_reported",
            original_text=payload.edited_transcript.strip(),
        )
        db.add(med)
        db.flush()
        db.add(
            MedicationEvent(
                medicine_id=med.id,
                patient_id=patient.id,
                event_type="prescribed",
                new_status="patient_reported",
                new_dosage=med.dosage,
                recorded_by_name=user.full_name,
                recorded_by_role="patient",
                event_date=payload.visit_date,
                source_type="audio",
                verification_status="patient_reported",
            )
        )
        memory_chunks.append(("medicine", f"Voice note medicine: {med.name} {med.dosage or ''} {med.frequency or ''}."))

    if payload.discontinued_medicine_name and payload.discontinued_medicine_name.strip():
        target_name = payload.discontinued_medicine_name.strip().lower()
        existing_med = (
            db.query(Medicine)
            .filter(Medicine.patient_id == patient.id)
            .all()
        )
        matched = next((em for em in existing_med if target_name in em.name.lower()), None)
        if matched:
            prev = matched.status
            matched.status = "stopped_by_patient"
            matched.end_date = date.today()
            db.add(matched)
            db.add(
                MedicationEvent(
                    medicine_id=matched.id,
                    patient_id=patient.id,
                    event_type="stopped_by_patient",
                    previous_status=prev,
                    new_status="stopped_by_patient",
                    reason="Reported via patient voice note",
                    recorded_by_name=user.full_name,
                    recorded_by_role="patient",
                    event_date=payload.visit_date,
                    source_type="audio",
                    verification_status="patient_reported",
                )
            )
            memory_chunks.append(
                ("medicine", f"Voice note: patient reported stopping {matched.name} (was {prev}).")
            )

    for a in payload.allergies:
        db.add(
            Allergy(
                patient_id=patient.id,
                allergen=a.allergen.strip(),
                reaction=a.reaction,
                severity=a.severity,
                recorded_date=a.recorded_date or payload.visit_date,
                source_type="audio",
                author_name=user.full_name,
                verification_status="patient_reported",
                original_text=payload.edited_transcript.strip(),
            )
        )
        memory_chunks.append(("allergy", f"Voice note allergy: {a.allergen}."))

    rec.transcript_text = payload.edited_transcript.strip()
    rec.verification_status = "confirmed"
    rec.confirmed_by_user_id = user.id
    rec.confirmed_at = datetime.now(timezone.utc)
    db.add(rec)

    mem_sync = []
    for idx, (cat, txt) in enumerate(memory_chunks):
        mem_sync.append(
            memory.remember(
                db,
                patient_id=patient.id,
                category=cat,
                content=txt,
                source_type="audio",
                author_name=user.full_name,
                verification_status="patient_reported",
                event_date=payload.visit_date.isoformat(),
                hospital_name=payload.hospital_name,
                idempotency_key=f"audio-{rec.id}-{idx}",
                patient_name=user.full_name,
            )
        )

    db.commit()
    return {"visit_id": str(visit.id), "audio_record_id": str(rec.id), "status": "confirmed", "memory_sync": mem_sync}
