from functools import lru_cache
from pathlib import Path
from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent.parent
ROOT_DIR = BASE_DIR.parent


def _clean_secret(val: Optional[str]) -> Optional[str]:
    if val is None:
        return None
    s = val.strip()
    while len(s) >= 2 and s[0] == s[-1] and s[0] in ("'", '"', "`"):
        s = s[1:-1].strip()
    return s or None


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        # Load root .env first (lower priority), then backend/.env (higher priority)
        env_file=(str(ROOT_DIR / ".env"), str(BASE_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_ENV: str = "development"
    APP_NAME: str = "MedLedger"
    API_V1_PREFIX: str = "/api/v1"

    DATABASE_URL: Optional[str] = None

    JWT_SECRET: str = "dev-medledger-secret-change-in-production-32chars"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720

    GENIFFY_API_KEY: Optional[str] = None
    GENIFFY_ENABLED: bool = False

    GEMINI_API_KEY: Optional[str] = None
    GEMINI_MODEL: str = "gemini-3.5-flash"

    SUPABASE_URL: Optional[str] = None
    # Support both modern Supabase key names (PUBLISHABLE/SECRET) and legacy names (ANON/SERVICE_ROLE)
    SUPABASE_PUBLISHABLE_KEY: Optional[str] = None
    SUPABASE_SECRET_KEY: Optional[str] = None
    SUPABASE_ANON_KEY: Optional[str] = None
    SUPABASE_SERVICE_ROLE_KEY: Optional[str] = None
    SUPABASE_STORAGE_BUCKET: str = "medledger-private-docs"

    FRONTEND_URL: str = "http://localhost:5173"
    CORS_ORIGINS: str = ""
    CORS_ORIGIN_REGEX: Optional[str] = None
    LOCAL_STORAGE_DIR: str = str(BASE_DIR / "storage")
    MAX_UPLOAD_SIZE_MB: int = 15
    CLINICAL_REPEAT_INVESTIGATION_DAYS: int = 30

    # Demo Access (strictly gated: disabled in production unless explicitly enabled for a controlled event)
    DEMO_ACCESS_ENABLED: bool = False
    DEMO_PATIENT_EMAIL: str = "ramesh.patient@medledger.demo"
    DEMO_DOCTOR_EMAIL: str = "dr.sen@medledger.demo"
    DEMO_ADMIN_EMAIL: str = "admin@medledger.demo"

    @property
    def is_demo_access_allowed(self) -> bool:
        return (not self.is_production) or bool(self.DEMO_ACCESS_ENABLED)

    @property
    def is_production(self) -> bool:
        return (self.APP_ENV or "").strip().lower() == "production"

    @property
    def geniffy_api_key_clean(self) -> Optional[str]:
        return _clean_secret(self.GENIFFY_API_KEY)

    @property
    def gemini_api_key_clean(self) -> Optional[str]:
        return _clean_secret(self.GEMINI_API_KEY)

    @property
    def supabase_url_clean(self) -> Optional[str]:
        u = _clean_secret(self.SUPABASE_URL)
        return u.rstrip("/") if u else None

    @property
    def supabase_publishable_key(self) -> Optional[str]:
        return _clean_secret(self.SUPABASE_PUBLISHABLE_KEY) or _clean_secret(self.SUPABASE_ANON_KEY)

    @property
    def supabase_secret_key(self) -> Optional[str]:
        return _clean_secret(self.SUPABASE_SECRET_KEY) or _clean_secret(self.SUPABASE_SERVICE_ROLE_KEY)

    @property
    def is_geniffy_live(self) -> bool:
        return bool(self.geniffy_api_key_clean)

    @property
    def is_gemini_live(self) -> bool:
        return bool(self.gemini_api_key_clean)

    @property
    def is_supabase_configured(self) -> bool:
        return bool(self.supabase_url_clean and (self.supabase_publishable_key or self.supabase_secret_key))

    @property
    def is_supabase_storage_live(self) -> bool:
        return bool(self.supabase_url_clean and self.supabase_secret_key)

    @property
    def allowed_cors_origins(self) -> list[str]:
        origins: list[str] = []
        raw_candidates = [self.FRONTEND_URL, *(self.CORS_ORIGINS or "").split(",")]
        for candidate in raw_candidates:
            cleaned = (candidate or "").strip().strip("'\"").rstrip("/")
            if cleaned and cleaned not in origins:
                origins.append(cleaned)
        if not self.is_production:
            for dev_origin in ("http://localhost:5173", "http://127.0.0.1:5173"):
                if dev_origin not in origins:
                    origins.append(dev_origin)
        return origins

    @property
    def has_weak_jwt_secret(self) -> bool:
        secret = (self.JWT_SECRET or "").strip()
        placeholders = {
            "dev-medledger-secret-change-in-production-32chars",
            "change-me-to-a-long-random-secret-in-production",
        }
        return not secret or secret in placeholders or len(secret) < 32


@lru_cache
def get_settings() -> Settings:
    return Settings()
