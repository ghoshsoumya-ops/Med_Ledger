import logging
import uuid
from datetime import date, datetime, timezone
from typing import Any, Optional

from geniffy import Geniffy, GeniffyError, NotFoundError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import MemoryRecord, PatientProfile

logger = logging.getLogger("medledger.memory")

_shared_client: Optional[Geniffy] = None


def _get_geniffy_client() -> Optional[Geniffy]:
    global _shared_client
    settings = get_settings()
    key = settings.geniffy_api_key_clean
    if not key:
        if settings.is_production:
            raise RuntimeError("GENIFFY_API_KEY is required in production mode.")
        return None
    if _shared_client is None:
        _shared_client = Geniffy(
            api_key=key,
            integration="medledger/1.0.0",
        )
    return _shared_client


def check_geniffy_connection() -> dict[str, Any]:
    """Perform a genuine lightweight API call (client.me()) to verify Geniffy live connectivity."""
    settings = get_settings()
    if not settings.is_geniffy_live:
        return {
            "status": "Not Configured",
            "mode": "mock",
            "detail": "GENIFFY_API_KEY is not set.",
        }
    try:
        client = _get_geniffy_client()
        assert client is not None
        me = client.me()
        return {
            "status": "Connected",
            "mode": "live",
            "account_name": me.get("name"),
            "detail": "Verified live Geniffy Path 1 API connection.",
        }
    except GeniffyError as exc:
        logger.error("Geniffy connectivity check failed status=%s request_id=%s", exc.status, exc.request_id)
        return {
            "status": "Error",
            "mode": "error",
            "request_id": exc.request_id,
            "detail": f"Geniffy error (status={exc.status}, request_id={exc.request_id}): {exc.message}",
        }
    except Exception as exc:
        return {
            "status": "Error",
            "mode": "error",
            "detail": f"{type(exc).__name__}: {exc}",
        }


def reset_geniffy_client() -> None:
    """Close and reset the shared Geniffy client (used in tests or shutdown)."""
    global _shared_client
    if _shared_client is not None:
        _shared_client.close()
        _shared_client = None


def space_for(patient_uuid: uuid.UUID | str) -> str:
    """Geniffy Path 1 isolated space name derived strictly from backend-verified patient UUID."""
    return f"user_{str(patient_uuid)}"


def _mode_label() -> str:
    return "live" if get_settings().is_geniffy_live else "mock"


def _format_memory_text(
    *,
    category: str,
    content: str,
    source_type: str,
    author_name: str,
    verification_status: str,
    event_date: str,
    hospital_name: Optional[str] = None,
) -> str:
    hospital_part = f" | Hospital: {hospital_name}" if hospital_name else ""
    return (
        f"[{category.upper()}] {content} "
        f"(Date: {event_date}{hospital_part} | Source: {source_type} | "
        f"Author: {author_name} | Status: {verification_status})"
    )


def ensure_patient_space_metadata(
    patient_uuid: uuid.UUID | str,
    patient_name: str,
    district: Optional[str] = None,
) -> None:
    client = _get_geniffy_client()
    if client is None:
        return
    space_id = space_for(patient_uuid)
    try:
        mem = client.space(space_id)
        about = f"MedLedger patient record space. District: {district or 'West Bengal'}."
        mem.set_person(name=patient_name, about=about)
        mem.set_timezone("+05:30", date_order="DMY")
    except GeniffyError as exc:
        logger.warning(
            "Geniffy space metadata setup failed status=%s code=%s request_id=%s",
            exc.status,
            exc.code,
            exc.request_id,
        )


def remember(
    db: Session,
    *,
    patient_id: uuid.UUID,
    category: str,
    content: str,
    source_type: str,
    author_name: str,
    verification_status: str,
    event_date: str,
    hospital_name: Optional[str] = None,
    idempotency_key: Optional[str] = None,
    patient_name: Optional[str] = None,
    wait_for_ingestion: bool = False,
    metadata: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """Save a confirmed medical event into the patient's isolated Geniffy space and local provenance ledger."""
    if verification_status == "ai_extracted_pending":
        raise ValueError("Unconfirmed AI-extracted items must not be saved as verified medical memory.")

    if idempotency_key:
        existing = (
            db.query(MemoryRecord)
            .filter(
                MemoryRecord.patient_id == patient_id,
                MemoryRecord.idempotency_key == idempotency_key,
            )
            .first()
        )
        if existing:
            # If previously stored in mock mode and Geniffy is now live, promote it to live Geniffy
            if existing.mode == "mock" and get_settings().is_geniffy_live:
                client = _get_geniffy_client()
                if client is not None:
                    try:
                        mem = client.space(existing.geniffy_space_id)
                        if patient_name:
                            ensure_patient_space_metadata(patient_id, patient_name)
                        source = mem.memories.add(
                            text=existing.content,
                            title=f"MedLedger {existing.category} ({existing.event_date})",
                            said_at=existing.event_date,
                            external_id=idempotency_key,
                            labels={
                                "category": existing.category[:40],
                                "source_type": existing.source_type[:32],
                                "verification": existing.verification_status[:32],
                            },
                            timezone="+05:30",
                        )
                        existing.geniffy_source_id = source.id
                        existing.mode = "live"
                        existing.sync_status = "saved"
                        db.add(existing)
                        db.flush()
                    except GeniffyError as exc:
                        logger.warning("Failed promoting mock memory %s to live Geniffy: request_id=%s", existing.id, exc.request_id)
            return {
                "record_id": str(existing.id),
                "space_id": existing.geniffy_space_id,
                "mode": existing.mode,
                "sync_status": existing.sync_status,
                "geniffy_source_id": existing.geniffy_source_id,
                "deduplicated": True,
            }

    space_id = space_for(patient_id)
    formatted_text = _format_memory_text(
        category=category,
        content=content,
        source_type=source_type,
        author_name=author_name,
        verification_status=verification_status,
        event_date=event_date,
        hospital_name=hospital_name,
    )

    geniffy_source_id: Optional[str] = None
    mode = _mode_label()
    sync_status = "saved"
    error_detail: Optional[str] = None
    request_id: Optional[str] = None

    client = _get_geniffy_client()
    if client is not None:
        try:
            mem = client.space(space_id)
            if patient_name:
                ensure_patient_space_metadata(patient_id, patient_name)
            labels = {
                "category": category[:40],
                "source_type": source_type[:32],
                "verification": verification_status[:32],
            }
            if hospital_name:
                labels["hospital"] = hospital_name[:40]

            source = mem.memories.add(
                text=formatted_text,
                title=f"MedLedger {category} ({event_date})",
                said_at=event_date,
                external_id=idempotency_key,
                labels=labels,
                timezone="+05:30",
            )
            geniffy_source_id = source.id
            if wait_for_ingestion:
                waited = mem.sources.wait(source.id, timeout=90.0)
                sync_status = "saved" if waited.status == "learned" else waited.status
        except GeniffyError as exc:
            sync_status = "failed"
            request_id = exc.request_id
            error_detail = f"Geniffy error (status={exc.status}, code={exc.code}, request_id={exc.request_id})"
            logger.error("Geniffy remember failed space=%s %s", space_id, error_detail)
    else:
        sync_status = "saved_mock"

    record = MemoryRecord(
        patient_id=patient_id,
        geniffy_space_id=space_id,
        idempotency_key=idempotency_key,
        geniffy_source_id=geniffy_source_id,
        category=category,
        content=formatted_text,
        source_type=source_type,
        author_name=author_name,
        verification_status=verification_status,
        event_date=event_date,
        hospital_name=hospital_name,
        mode=mode,
        sync_status=sync_status,
        metadata_json={**(metadata or {}), "request_id": request_id, "error": error_detail},
    )
    db.add(record)
    db.flush()

    return {
        "record_id": str(record.id),
        "space_id": space_id,
        "mode": mode,
        "sync_status": sync_status,
        "geniffy_source_id": geniffy_source_id,
        "request_id": request_id,
        "error": error_detail,
        "deduplicated": False,
    }


def recall_geniffy_only(
    *,
    patient_id: uuid.UUID,
    query: str = "",
    limit: int = 8,
) -> dict[str, Any]:
    """Thread-safe pure Geniffy HTTP recall (touches zero SQLAlchemy Session objects)."""
    space_id = space_for(patient_id)
    client = _get_geniffy_client()
    if client is None:
        return {
            "space_id": space_id,
            "mode": "mock",
            "mock_notice": "Development mock mode active (GENIFFY_API_KEY not configured). Retrieving from PostgreSQL patient memory ledger.",
            "memories": [],
        }
    try:
        mem = client.space(space_id)
        if query.strip():
            search_res = mem.search_full(query.strip(), limit=limit)
            raw_list = search_res.get("memories", [])
        else:
            raw_list = mem.memories.list(limit=limit).memories
        memories = [
            {
                "id": m.id,
                "text": m.text,
                "kind": m.kind,
                "status": m.status,
                "said_at": m.said_at,
                "learned_at": m.learned_at,
                "source": {
                    "id": m.source.id if m.source else None,
                    "title": m.source.title if m.source else None,
                    "labels": m.source.labels if m.source else {},
                },
            }
            for m in raw_list
        ]
        return {
            "space_id": space_id,
            "mode": "live",
            "mock_notice": None,
            "memories": memories,
        }
    except GeniffyError as exc:
        logger.error("Geniffy async recall failed space=%s status=%s request_id=%s", space_id, exc.status, exc.request_id)
        return {
            "space_id": space_id,
            "mode": "live_degraded",
            "mock_notice": f"Geniffy retrieval failed (request_id={exc.request_id}); showing PostgreSQL records.",
            "memories": [],
            "request_id": exc.request_id,
        }
    except Exception as exc:
        logger.error("Geniffy async recall unexpected error space=%s: %s", space_id, type(exc).__name__)
        return {
            "space_id": space_id,
            "mode": "live_degraded",
            "mock_notice": "Geniffy memory service is temporarily unreachable; showing PostgreSQL records.",
            "memories": [],
        }


def recall(
    db: Session,
    *,
    patient_id: uuid.UUID,
    query: str = "",
    limit: int = 20,
) -> dict[str, Any]:
    """Retrieve memories for a patient from their isolated Geniffy space (or clearly labelled mock store)."""
    space_id = space_for(patient_id)
    local_records = (
        db.query(MemoryRecord)
        .filter(
            MemoryRecord.patient_id == patient_id,
            MemoryRecord.sync_status != "deleted",
        )
        .order_by(MemoryRecord.created_at.desc())
        .limit(limit)
        .all()
    )

    client = _get_geniffy_client()
    if client is not None:
        try:
            mem = client.space(space_id)
            if query.strip():
                search_res = mem.search_full(query.strip(), limit=limit)
                memories = [
                    {
                        "id": m.id,
                        "text": m.text,
                        "kind": m.kind,
                        "status": m.status,
                        "said_at": m.said_at,
                        "learned_at": m.learned_at,
                        "source": {
                            "id": m.source.id if m.source else None,
                            "title": m.source.title if m.source else None,
                            "labels": m.source.labels if m.source else {},
                        },
                    }
                    for m in search_res.get("memories", [])
                ]
                saved_matches = search_res.get("saved", [])
            else:
                page = mem.memories.list(limit=limit)
                memories = [
                    {
                        "id": m.id,
                        "text": m.text,
                        "kind": m.kind,
                        "status": m.status,
                        "said_at": m.said_at,
                        "learned_at": m.learned_at,
                        "source": {
                            "id": m.source.id if m.source else None,
                            "title": m.source.title if m.source else None,
                            "labels": m.source.labels if m.source else {},
                        },
                    }
                    for m in page.memories
                ]
                saved_matches = []

            return {
                "space_id": space_id,
                "mode": "live",
                "mock_notice": None,
                "retrieved_at": datetime.now(timezone.utc).isoformat(),
                "memories": memories,
                "saved_recent": saved_matches,
                "provenance_records": [_serialize_local_record(r) for r in local_records],
            }
        except GeniffyError as exc:
            logger.error(
                "Geniffy recall failed space=%s status=%s request_id=%s",
                space_id,
                exc.status,
                exc.request_id,
            )
            return {
                "space_id": space_id,
                "mode": "live_degraded",
                "mock_notice": f"Geniffy retrieval failed (request_id={exc.request_id}); showing PostgreSQL provenance fallback.",
                "retrieved_at": datetime.now(timezone.utc).isoformat(),
                "memories": [],
                "saved_recent": [],
                "provenance_records": [_serialize_local_record(r) for r in local_records],
                "error": exc.message,
                "request_id": exc.request_id,
            }

    # Explicit development mock mode
    q_lower = query.strip().lower()
    filtered = [
        r for r in local_records
        if not q_lower or q_lower in r.content.lower() or q_lower in r.category.lower()
    ]
    return {
        "space_id": space_id,
        "mode": "mock",
        "mock_notice": "Development mock mode active (GENIFFY_API_KEY not configured). Retrieving from PostgreSQL patient memory ledger.",
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
        "memories": [
            {
                "id": str(r.id),
                "text": r.content,
                "kind": r.category,
                "status": "superseded" if r.sync_status == "corrected" else "current",
                "said_at": r.event_date,
                "source": {
                    "id": str(r.id),
                    "title": f"MedLedger {r.category} ({r.event_date})",
                    "labels": {
                        "source_type": r.source_type,
                        "author": r.author_name,
                        "verification": r.verification_status,
                    },
                },
            }
            for r in filtered
        ],
        "saved_recent": [],
        "provenance_records": [_serialize_local_record(r) for r in filtered],
    }


def get_context(
    db: Session,
    *,
    patient_id: uuid.UUID,
    cue: str,
    limit: int = 12,
) -> dict[str, Any]:
    """Retrieve formatted Geniffy context wrapped safely in <memory>...</memory> delimiters."""
    space_id = space_for(patient_id)
    client = _get_geniffy_client()
    if client is not None:
        try:
            mem = client.space(space_id)
            ctx_full = mem.context_full(cue, limit=limit, with_sources=True)
            raw_ctx = str(ctx_full.get("context") or "")
            return {
                "space_id": space_id,
                "mode": "live",
                "mock_notice": None,
                "context_text": raw_ctx,
                "delimited_context": f"<memory>\n{raw_ctx}\n</memory>",
                "found": bool(ctx_full.get("memories")),
            }
        except GeniffyError as exc:
            logger.error("Geniffy context failed space=%s request_id=%s", space_id, exc.request_id)

    recalled = recall(db, patient_id=patient_id, query=cue, limit=limit)
    lines = [f"- {m['text']}" for m in recalled["memories"]]
    raw_ctx = "\n".join(lines) if lines else "No recorded medical memory found for this patient space."
    return {
        "space_id": space_id,
        "mode": recalled["mode"],
        "mock_notice": recalled.get("mock_notice"),
        "context_text": raw_ctx,
        "delimited_context": f"<memory>\n{raw_ctx}\n</memory>",
        "found": len(lines) > 0,
    }


def generate_memory_briefing(
    db: Session,
    *,
    patient_id: uuid.UUID,
    reason_for_consultation: str,
) -> dict[str, Any]:
    """Call Geniffy mem.briefing_full(cue=...) in live mode or build an honest mock briefing block."""
    if not reason_for_consultation or not reason_for_consultation.strip():
        raise ValueError("Reason for consultation is required before generating a briefing.")

    space_id = space_for(patient_id)
    client = _get_geniffy_client()
    if client is not None:
        try:
            mem = client.space(space_id)
            full = mem.briefing_full(cue=reason_for_consultation.strip(), budget_chars=6000)
            briefing_text = str(full.get("briefing") or "")
            return {
                "space_id": space_id,
                "mode": "live",
                "mock_notice": None,
                "briefing_text": briefing_text,
                "delimited_memory": f"<memory>\n{briefing_text}\n</memory>",
                "raw": full,
                "retrieved_at": datetime.now(timezone.utc).isoformat(),
            }
        except GeniffyError as exc:
            logger.error(
                "Geniffy briefing failed space=%s status=%s request_id=%s",
                space_id,
                exc.status,
                exc.request_id,
            )
            recalled = recall(db, patient_id=patient_id, query=reason_for_consultation, limit=15)
            fallback_text = "\n".join(f"- {r['content']}" for r in recalled["provenance_records"])
            return {
                "space_id": space_id,
                "mode": "live_degraded",
                "mock_notice": f"Geniffy briefing failed (request_id={exc.request_id}); using PostgreSQL fallback.",
                "briefing_text": fallback_text,
                "delimited_memory": f"<memory>\n{fallback_text}\n</memory>",
                "raw": {},
                "request_id": exc.request_id,
                "retrieved_at": datetime.now(timezone.utc).isoformat(),
            }

    recalled = recall(db, patient_id=patient_id, query="", limit=25)
    lines = [f"- {m['text']}" for m in recalled["memories"]]
    briefing_text = (
        "## Persistent Medical Memory (Development Mock Mode)\n" + "\n".join(lines)
        if lines
        else "No medical memories recorded yet in this patient space."
    )
    return {
        "space_id": space_id,
        "mode": "mock",
        "mock_notice": recalled["mock_notice"],
        "briefing_text": briefing_text,
        "delimited_memory": f"<memory>\n{briefing_text}\n</memory>",
        "raw": {"memories": recalled["memories"]},
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
    }


def correct_memory(
    db: Session,
    *,
    patient_id: uuid.UUID,
    original_record_id: Optional[uuid.UUID],
    geniffy_memory_id: Optional[int],
    corrected_text: str,
    correction_reason: str,
    actor_name: str,
    actor_role: str,
) -> dict[str, Any]:
    """Apply Geniffy correct() workflow while preserving original provenance and audit trail."""
    space_id = space_for(patient_id)
    now_date = date.today().isoformat()
    original_record: Optional[MemoryRecord] = None
    if original_record_id is not None:
        original_record = (
            db.query(MemoryRecord)
            .filter(MemoryRecord.id == original_record_id, MemoryRecord.patient_id == patient_id)
            .first()
        )
        if original_record:
            original_record.sync_status = "corrected"
            db.add(original_record)

    formatted = _format_memory_text(
        category="correction",
        content=f"{corrected_text} (Correction reason: {correction_reason})",
        source_type=f"{actor_role}_correction",
        author_name=actor_name,
        verification_status="verified" if actor_role == "doctor" else "patient_reported",
        event_date=now_date,
    )

    client = _get_geniffy_client()
    mode = _mode_label()
    geniffy_source_id: Optional[str] = None
    sync_status = "saved" if client else "saved_mock"
    request_id: Optional[str] = None
    error_detail: Optional[str] = None

    if client is not None:
        try:
            mem = client.space(space_id)
            target_mem_id = geniffy_memory_id
            if target_mem_id is None and original_record and original_record.geniffy_memory_id:
                try:
                    target_mem_id = int(original_record.geniffy_memory_id)
                except ValueError:
                    target_mem_id = None

            if target_mem_id is not None:
                res = mem.memories.correct(target_mem_id, formatted)
                geniffy_source_id = str(res.get("source_id") or "")
            else:
                src = mem.memories.add(
                    text=formatted,
                    title=f"MedLedger Correction ({now_date})",
                    said_at=now_date,
                    labels={"category": "correction", "corrected_by": actor_role},
                )
                geniffy_source_id = src.id
        except GeniffyError as exc:
            sync_status = "failed"
            request_id = exc.request_id
            error_detail = f"Geniffy correct failed (request_id={exc.request_id}): {exc.message}"
            logger.error("Geniffy correct failed space=%s request_id=%s", space_id, exc.request_id)

    new_record = MemoryRecord(
        patient_id=patient_id,
        geniffy_space_id=space_id,
        geniffy_source_id=geniffy_source_id,
        category="correction",
        content=formatted,
        source_type=f"{actor_role}_correction",
        author_name=actor_name,
        verification_status="verified" if actor_role == "doctor" else "patient_reported",
        event_date=now_date,
        mode=mode,
        sync_status=sync_status,
        correction_of_id=original_record.id if original_record else None,
        correction_note=correction_reason,
        metadata_json={"request_id": request_id, "error": error_detail},
    )
    db.add(new_record)
    db.flush()

    return {
        "record_id": str(new_record.id),
        "corrected_original_id": str(original_record.id) if original_record else None,
        "space_id": space_id,
        "mode": mode,
        "sync_status": sync_status,
        "geniffy_source_id": geniffy_source_id,
        "request_id": request_id,
        "error": error_detail,
    }


def forget_memory(db: Session, *, patient_id: uuid.UUID) -> dict[str, Any]:
    """Delete the patient's entire isolated Geniffy memory space and mark local memory records deleted."""
    space_id = space_for(patient_id)
    client = _get_geniffy_client()
    mode = _mode_label()
    geniffy_deleted = False
    error_detail: Optional[str] = None
    request_id: Optional[str] = None

    if client is not None:
        try:
            client.forget_space(space_id)
            geniffy_deleted = True
        except NotFoundError:
            geniffy_deleted = True
        except GeniffyError as exc:
            request_id = exc.request_id
            error_detail = f"Geniffy forget_space failed (request_id={exc.request_id}): {exc.message}"
            logger.error("Geniffy forget_space failed space=%s request_id=%s", space_id, exc.request_id)
            return {
                "space_id": space_id,
                "mode": mode,
                "geniffy_deleted": False,
                "local_deleted_count": 0,
                "request_id": request_id,
                "error": error_detail,
            }
    else:
        geniffy_deleted = True  # Mock mode local space wipe

    records = db.query(MemoryRecord).filter(MemoryRecord.patient_id == patient_id).all()
    count = len(records)
    for rec in records:
        db.delete(rec)
    db.flush()

    return {
        "space_id": space_id,
        "mode": mode,
        "geniffy_deleted": geniffy_deleted,
        "local_deleted_count": count,
        "request_id": request_id,
        "error": error_detail,
    }


def _serialize_local_record(r: MemoryRecord) -> dict[str, Any]:
    return {
        "id": str(r.id),
        "space_id": r.geniffy_space_id,
        "category": r.category,
        "content": r.content,
        "source_type": r.source_type,
        "author_name": r.author_name,
        "verification_status": r.verification_status,
        "event_date": r.event_date,
        "hospital_name": r.hospital_name,
        "mode": r.mode,
        "sync_status": r.sync_status,
        "geniffy_source_id": r.geniffy_source_id,
        "correction_of_id": str(r.correction_of_id) if r.correction_of_id else None,
        "correction_note": r.correction_note,
        "created_at": r.created_at.isoformat() if r.created_at else None,
    }
