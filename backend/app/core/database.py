from collections.abc import Generator
import logging
import re
import socket
from urllib.parse import quote, urlparse

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import BASE_DIR, _clean_secret, get_settings

logger = logging.getLogger("medledger.database")
settings = get_settings()


def _normalize_postgres_driver(url: str) -> str:
    if url.startswith("postgres://"):
        url = "postgresql+psycopg://" + url[len("postgres://"):]
    elif url.startswith("postgresql://"):
        url = "postgresql+psycopg://" + url[len("postgresql://"):]

    if not url.startswith("postgresql"):
        return url

    # Safely handle passwords containing raw special characters (@, #, ?, :, /, %)
    # without double-encoding already percent-encoded URLs.
    scheme, rest = url.split("://", 1)
    # Split off query string only when it follows the path slash (avoid splitting on '?' inside password)
    if "/" in rest:
        # Locate the last '@' before the path slash if authority contains raw '@'
        first_slash = rest.find("/")
        prefix = rest[:first_slash]
        if "@" in prefix:
            authority_end = first_slash
        else:
            # Handle rare case where password itself contains '/'
            last_at = rest.rfind("@")
            authority_end = rest.find("/", last_at) if last_at != -1 else first_slash
        authority = rest[:authority_end]
        tail = rest[authority_end:]
    else:
        authority = rest
        tail = ""

    if "@" in authority:
        userinfo, hostport = authority.rsplit("@", 1)
        if ":" in userinfo:
            user, password = userinfo.split(":", 1)
            raw_user = re.sub(r"%(?![0-9A-Fa-f]{2})", "%25", user)
            raw_password = re.sub(r"%(?![0-9A-Fa-f]{2})", "%25", password)
            safe_user = quote(raw_user, safe="%-._~")
            safe_password = quote(raw_password, safe="%-._~")
            url = f"{scheme}://{safe_user}:{safe_password}@{hostport}{tail}"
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
