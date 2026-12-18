import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.types import JSONType


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ConsentRequest(Base):
    __tablename__ = "consent_requests"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("patient_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    doctor_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("doctor_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    hospital_name: Mapped[str] = mapped_column(String(200), nullable=False)
    reason_for_access: Mapped[str] = mapped_column(Text, nullable=False)
    requested_categories: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    requested_duration_hours: Mapped[int] = mapped_column(Integer, default=24, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="pending", nullable=False, index=True)  # pending | approved | rejected | expired
    responded_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class ConsentGrant(Base):
    __tablename__ = "consent_grants"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    consent_request_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid, ForeignKey("consent_requests.id", ondelete="SET NULL"), nullable=True)
    patient_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("patient_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    doctor_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid, ForeignKey("doctor_profiles.id", ondelete="CASCADE"), nullable=True, index=True)
    hospital_name: Mapped[str] = mapped_column(String(200), nullable=False)
    reason_for_access: Mapped[str] = mapped_column(Text, nullable=False)
    allowed_categories: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    token_hash: Mapped[Optional[str]] = mapped_column(String(128), unique=True, nullable=True, index=True)
    is_qr_single_use: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    qr_used: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    granted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="active", nullable=False, index=True)  # active | revoked | expired


class AccessLog(Base):
    __tablename__ = "access_logs"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("patient_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    doctor_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid, ForeignKey("doctor_profiles.id", ondelete="SET NULL"), nullable=True)
    actor_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    actor_name: Mapped[str] = mapped_column(String(200), nullable=False)
    actor_role: Mapped[str] = mapped_column(String(32), nullable=False)
    hospital_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    reason_for_access: Mapped[str] = mapped_column(Text, nullable=False)
    categories_accessed: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    consent_grant_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid, ForeignKey("consent_grants.id", ondelete="SET NULL"), nullable=True)
    consent_status: Mapped[str] = mapped_column(String(32), nullable=False)  # granted | denied | expired | self_access
    endpoint: Mapped[str] = mapped_column(String(200), nullable=False)
    accessed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)


class EmergencyProfile(Base):
    __tablename__ = "emergency_profiles"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("patient_profiles.id", ondelete="CASCADE"), unique=True, nullable=False)
    token_hash: Mapped[Optional[str]] = mapped_column(String(128), unique=True, nullable=True, index=True)
    share_allergies: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    share_medicines: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    share_conditions: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    share_blood_group: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    share_emergency_contact: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    emergency_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    notification_type: Mapped[str] = mapped_column(String(64), nullable=False)
    title_en: Mapped[str] = mapped_column(String(200), nullable=False)
    title_bn: Mapped[str] = mapped_column(String(200), nullable=False)
    message_en: Mapped[str] = mapped_column(Text, nullable=False)
    message_bn: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    link_path: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AuditEvent(Base):
    __tablename__ = "audit_events"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    actor_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    actor_role: Mapped[str] = mapped_column(String(32), nullable=False)
    event_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    target_type: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    target_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    patient_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid, nullable=True, index=True)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    metadata_json: Mapped[dict] = mapped_column(JSONType, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)


Index("ix_consent_grants_patient_doctor_status", ConsentGrant.patient_id, ConsentGrant.doctor_id, ConsentGrant.status)
