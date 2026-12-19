from collections.abc import Generator
import logging
import socket
from urllib.parse import urlparse

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import BASE_DIR, _clean_secret, get_settings

logger = logging.getLogger("medledger.database")
settings = get_settings()


def _normalize_postgres_driver(url: str) -> str:
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


def _resolve_database_url() -> str:
    sqlite_fallback = f"sqlite:///{(BASE_DIR / 'medledger_dev.db').as_posix()}"
    raw = _clean_secret(settings.DATABASE_URL) or ""
    if not raw:
        if settings.is_production:
            raise RuntimeError("DATABASE_URL must be configured in production.")
        return sqlite_fallback

    raw = _normalize_postgres_driver(raw)

    if raw.startswith("postgresql") and not settings.is_production:
        parsed = urlparse(raw.replace("postgresql+psycopg://", "postgresql://"))
        host = parsed.hostname or ""
        port = parsed.port or 5432
        if host in ("localhost", "127.0.0.1"):
            try:
                with socket.create_connection((host, port), timeout=1.0):
                    return raw
            except OSError:
                logger.warning(
                    "PostgreSQL at %s:%s is unreachable in development; falling back to local SQLite (%s).",
                    host,
                    port,
                    sqlite_fallback,
                )
                return sqlite_fallback
    return raw


EFFECTIVE_DATABASE_URL = _resolve_database_url()

connect_args = {}
if EFFECTIVE_DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(
    EFFECTIVE_DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=not EFFECTIVE_DATABASE_URL.startswith("sqlite"),
    future=True,
)

if EFFECTIVE_DATABASE_URL.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
