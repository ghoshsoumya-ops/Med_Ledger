import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.types import JSONType


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Document(Base):
    __tablename__ = "documents"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("patient_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    storage_path: Mapped[str] = mapped_column(String(500), nullable=False)
    storage_backend: Mapped[str] = mapped_column(String(32), default="local", nullable=False)  # local | supabase
    document_type: Mapped[str] = mapped_column(String(64), default="prescription", nullable=False)  # prescription | lab_report | discharge_summary | medical_certificate | diagnostic_report | other
    extraction_status: Mapped[str] = mapped_column(String(32), default="pending", nullable=False)  # pending | extracted | confirmed | failed
    uploaded_by_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class DocumentExtraction(Base):
    __tablename__ = "document_extractions"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    document_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    patient_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("patient_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    extractor_engine: Mapped[str] = mapped_column(String(64), nullable=False)  # gemini | pypdf | manual_ocr_fallback
    raw_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    extracted_json: Mapped[dict] = mapped_column(JSONType, default=dict, nullable=False)
    verification_status: Mapped[str] = mapped_column(String(32), default="ai_extracted_pending", nullable=False)  # ai_extracted_pending | confirmed | rejected
    confirmed_by_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    confirmed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AudioRecord(Base):
    __tablename__ = "audio_records"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("patient_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    duration_seconds: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    storage_path: Mapped[str] = mapped_column(String(500), nullable=False)
    storage_backend: Mapped[str] = mapped_column(String(32), default="local", nullable=False)
    language: Mapped[str] = mapped_column(String(16), default="bn", nullable=False)  # en | bn
    transcript_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    transcript_confidence: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    transcription_engine: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    extracted_json: Mapped[dict] = mapped_column(JSONType, default=dict, nullable=False)
    verification_status: Mapped[str] = mapped_column(String(32), default="ai_extracted_pending", nullable=False)  # ai_extracted_pending | confirmed | rejected
    confirmed_by_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    confirmed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class MemoryRecord(Base):
    __tablename__ = "memory_records"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("patient_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    geniffy_space_id: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    idempotency_key: Mapped[Optional[str]] = mapped_column(String(128), unique=True, nullable=True, index=True)
    geniffy_source_id: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    geniffy_memory_id: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    category: Mapped[str] = mapped_column(String(64), nullable=False)  # visit | allergy | medicine | investigation | outcome | followup | correction
    content: Mapped[str] = mapped_column(Text, nullable=False)
    source_type: Mapped[str] = mapped_column(String(32), nullable=False)
    author_name: Mapped[str] = mapped_column(String(200), nullable=False)
    verification_status: Mapped[str] = mapped_column(String(32), nullable=False)
    event_date: Mapped[str] = mapped_column(String(32), nullable=False)
    hospital_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    mode: Mapped[str] = mapped_column(String(24), default="mock", nullable=False)  # live | mock
    sync_status: Mapped[str] = mapped_column(String(32), default="saved", nullable=False)  # saved | corrected | failed | deleted
    correction_of_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid, ForeignKey("memory_records.id", ondelete="SET NULL"), nullable=True)
    correction_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    metadata_json: Mapped[dict] = mapped_column(JSONType, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
