from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import (
    admin,
    audio,
    auth,
    briefing,
    clinical,
    consent,
    doctors,
    documents,
    memory,
    nexa,
    patients,
    records,
    smart_share,
)
from app.core.config import _clean_secret, get_settings
from app.core.database import Base, SessionLocal, engine
from app.services.memory import reset_geniffy_client
from app.services.seed import seed_synthetic_demo

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("medledger")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.is_production and settings.has_weak_jwt_secret:
        raise RuntimeError("JWT_SECRET must be set to a strong unique secret (32+ chars) in production.")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_synthetic_demo(db, sync_memory=True)
    except Exception as exc:
        logger.warning("Demo seed skipped or failed: %s", exc)
    finally:
        db.close()
    yield
    reset_geniffy_client()


settings = get_settings()
app = FastAPI(
    title="MedLedger API",
    description="Patient-Centric Medical Memory & Continuity of Care Platform (Geniffy Path 1)",
    version="1.0.0",
    lifespan=lifespan,
)

allow_origin_regex = (
    r"^https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$"
    if not settings.is_production
    else _clean_secret(settings.CORS_ORIGIN_REGEX)
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_cors_origins,
    allow_origin_regex=allow_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def root_health():
    return {
        "app": settings.APP_NAME,
        "status": "ok",
        "geniffy_mode": "live" if settings.is_geniffy_live else "mock",
        "gemini_mode": "live" if settings.is_gemini_live else "fallback",
    }


prefix = settings.API_V1_PREFIX
app.include_router(auth.router, prefix=prefix)
app.include_router(patients.router, prefix=prefix)
app.include_router(doctors.router, prefix=prefix)
app.include_router(consent.router, prefix=prefix)
app.include_router(records.router, prefix=prefix)
app.include_router(clinical.router, prefix=prefix)
app.include_router(briefing.router, prefix=prefix)
app.include_router(memory.router, prefix=prefix)
app.include_router(documents.router, prefix=prefix)
app.include_router(audio.router, prefix=prefix)
app.include_router(nexa.router, prefix=prefix)
app.include_router(smart_share.router, prefix=prefix)
app.include_router(admin.router, prefix=prefix)
