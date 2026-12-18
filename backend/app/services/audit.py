import uuid
from typing import Any, Optional

from sqlalchemy.orm import Session

from app.models import AccessLog, AuditEvent, Notification


def log_audit_event(
    db: Session,
    *,
    actor_user_id: Optional[uuid.UUID],
    actor_role: str,
    event_type: str,
    summary: str,
    target_type: Optional[str] = None,
    target_id: Optional[str] = None,
    patient_id: Optional[uuid.UUID] = None,
    metadata: Optional[dict[str, Any]] = None,
) -> AuditEvent:
    ev = AuditEvent(
        actor_user_id=actor_user_id,
        actor_role=actor_role,
        event_type=event_type,
        target_type=target_type,
        target_id=target_id,
        patient_id=patient_id,
        summary=summary,
        metadata_json=metadata or {},
    )
    db.add(ev)
    db.flush()
    return ev


def log_access(
    db: Session,
    *,
    patient_id: uuid.UUID,
    actor_user_id: Optional[uuid.UUID],
    actor_name: str,
    actor_role: str,
    reason_for_access: str,
    categories_accessed: list[str],
    consent_status: str,
    endpoint: str,
    doctor_id: Optional[uuid.UUID] = None,
    hospital_name: Optional[str] = None,
    consent_grant_id: Optional[uuid.UUID] = None,
) -> AccessLog:
    entry = AccessLog(
        patient_id=patient_id,
        doctor_id=doctor_id,
        actor_user_id=actor_user_id,
        actor_name=actor_name,
        actor_role=actor_role,
        hospital_name=hospital_name,
        reason_for_access=reason_for_access,
        categories_accessed=categories_accessed,
        consent_grant_id=consent_grant_id,
        consent_status=consent_status,
        endpoint=endpoint,
    )
    db.add(entry)
    db.flush()
    return entry


def create_notification(
    db: Session,
    *,
    user_id: uuid.UUID,
    notification_type: str,
    title_en: str,
    title_bn: str,
    message_en: str,
    message_bn: str,
    link_path: Optional[str] = None,
) -> Notification:
    notif = Notification(
        user_id=user_id,
        notification_type=notification_type,
        title_en=title_en,
        title_bn=title_bn,
        message_en=message_en,
        message_bn=message_bn,
        link_path=link_path,
    )
    db.add(notif)
    db.flush()
    return notif
