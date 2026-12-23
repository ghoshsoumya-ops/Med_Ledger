"""Supabase integration service supporting modern Publishable/Secret and legacy Anon/Service-Role keys."""
import logging
from typing import Any, Optional

import httpx

from app.core.config import get_settings

logger = logging.getLogger("medledger.supabase")


def _auth_headers(*, secret: bool = False) -> dict[str, str]:
    settings = get_settings()
    key = settings.supabase_secret_key if secret else (settings.supabase_publishable_key or settings.supabase_secret_key)
    if not key:
        return {}
    return {
        "apikey": key,
        "Authorization": f"Bearer {key}",
    }


def check_supabase_connection() -> dict[str, Any]:
    """Perform real HTTP checks against Supabase Auth, REST, and Storage endpoints."""
    settings = get_settings()
    base_url = settings.supabase_url_clean
    pub_key = settings.supabase_publishable_key
    sec_key = settings.supabase_secret_key

    if not base_url or (not pub_key and not sec_key):
        return {
            "status": "Not Configured",
            "auth_ok": False,
            "rest_ok": False,
            "storage_ok": False,
            "bucket": settings.SUPABASE_STORAGE_BUCKET,
            "detail": "SUPABASE_URL or Supabase API key is not set.",
        }

    auth_ok = False
    rest_ok = False
    storage_ok = False
    errors: list[str] = []

    try:
        with httpx.Client(timeout=8.0) as client:
            if pub_key:
                r_auth = client.get(f"{base_url}/auth/v1/settings", headers={"apikey": pub_key})
                auth_ok = r_auth.status_code == 200
                if not auth_ok:
                    errors.append(f"Auth HTTP {r_auth.status_code}")

            if sec_key:
                r_rest = client.get(f"{base_url}/rest/v1/", headers={"apikey": sec_key})
                rest_ok = r_rest.status_code == 200
                if not rest_ok:
                    errors.append(f"REST HTTP {r_rest.status_code}")

                r_stor = client.get(f"{base_url}/storage/v1/bucket", headers=_auth_headers(secret=True))
                storage_ok = r_stor.status_code == 200
                if not storage_ok:
                    errors.append(f"Storage HTTP {r_stor.status_code}")
    except Exception as exc:
        errors.append(f"{type(exc).__name__}: {exc}")

    overall_ok = (auth_ok or not pub_key) and (rest_ok and storage_ok if sec_key else auth_ok)
    return {
        "status": "Connected" if overall_ok and (auth_ok or rest_ok or storage_ok) else "Error",
        "auth_ok": auth_ok,
        "rest_ok": rest_ok,
        "storage_ok": storage_ok,
        "bucket": settings.SUPABASE_STORAGE_BUCKET,
        "detail": "All Supabase services reachable" if not errors else "; ".join(errors),
    }


def ensure_private_bucket() -> bool:
    """Ensure the private Supabase Storage bucket exists (public=False)."""
    settings = get_settings()
    if not settings.is_supabase_storage_live:
        return False
    base_url = settings.supabase_url_clean
    bucket = settings.SUPABASE_STORAGE_BUCKET
    headers = _auth_headers(secret=True)

    try:
        with httpx.Client(timeout=10.0) as client:
            r = client.get(f"{base_url}/storage/v1/bucket", headers=headers)
            if r.status_code == 200:
                names = {b.get("name") for b in r.json()}
                if bucket in names:
                    return True
                create = client.post(
                    f"{base_url}/storage/v1/bucket",
                    headers={**headers, "Content-Type": "application/json"},
                    json={"id": bucket, "name": bucket, "public": False},
                )
                return create.status_code in (200, 201)
    except Exception as exc:
        logger.warning("Failed ensuring Supabase bucket %s: %s", bucket, exc)
    return False


def upload_private_file(object_path: str, data: bytes, content_type: str) -> Optional[str]:
    """Upload bytes to Supabase private Storage bucket. Returns object path on success, None on failure."""
    settings = get_settings()
    if not settings.is_supabase_storage_live:
        return None
    if not ensure_private_bucket():
        return None

    base_url = settings.supabase_url_clean
    bucket = settings.SUPABASE_STORAGE_BUCKET
    headers = {
        **_auth_headers(secret=True),
        "Content-Type": content_type or "application/octet-stream",
        "x-upsert": "true",
    }
    try:
        with httpx.Client(timeout=20.0) as client:
            r = client.post(
                f"{base_url}/storage/v1/object/{bucket}/{object_path}",
                headers=headers,
                content=data,
            )
            if r.status_code in (200, 201):
                return f"{bucket}/{object_path}"
            logger.error("Supabase storage upload failed status=%s body=%s", r.status_code, r.text[:200])
    except Exception as exc:
        logger.error("Supabase storage upload exception: %s", exc)
    return None


def download_private_file(object_path: str) -> Optional[bytes]:
    """Download private object bytes from Supabase Storage."""
    settings = get_settings()
    if not settings.is_supabase_storage_live:
        return None
    base_url = settings.supabase_url_clean
    bucket = settings.SUPABASE_STORAGE_BUCKET
    clean_path = object_path.removeprefix(f"{bucket}/")
    try:
        with httpx.Client(timeout=20.0) as client:
            r = client.get(
                f"{base_url}/storage/v1/object/{bucket}/{clean_path}",
                headers=_auth_headers(secret=True),
            )
            if r.status_code == 200:
                return r.content
    except Exception as exc:
        logger.error("Supabase storage download failed: %s", exc)
    return None


def delete_private_file(object_path: str) -> bool:
    """Delete private object from Supabase Storage."""
    settings = get_settings()
    if not settings.is_supabase_storage_live:
        return False
    base_url = settings.supabase_url_clean
    bucket = settings.SUPABASE_STORAGE_BUCKET
    clean_path = object_path.removeprefix(f"{bucket}/")
    try:
        with httpx.Client(timeout=15.0) as client:
            r = client.delete(
                f"{base_url}/storage/v1/object/{bucket}/{clean_path}",
                headers=_auth_headers(secret=True),
            )
            return r.status_code in (200, 204, 404)
    except Exception as exc:
        logger.error("Supabase storage delete failed: %s", exc)
    return False


def create_signed_download_url(object_path: str, expires_in: int = 300) -> Optional[str]:
    """Generate a short-lived signed URL for a private Supabase Storage object (default 5 min)."""
    settings = get_settings()
    if not settings.is_supabase_storage_live:
        return None
    base_url = settings.supabase_url_clean
    bucket = settings.SUPABASE_STORAGE_BUCKET
    clean_path = object_path.removeprefix(f"{bucket}/")
    safe_ttl = max(60, min(int(expires_in), 900))
    try:
        with httpx.Client(timeout=10.0) as client:
            r = client.post(
                f"{base_url}/storage/v1/object/sign/{bucket}/{clean_path}",
                headers={**_auth_headers(secret=True), "Content-Type": "application/json"},
                json={"expiresIn": safe_ttl},
            )
            if r.status_code == 200:
                payload = r.json()
                signed_rel = payload.get("signedURL") or payload.get("signedUrl")
                if signed_rel:
                    if str(signed_rel).startswith("http"):
                        return str(signed_rel)
                    rel = str(signed_rel)
                    if not rel.startswith("/storage/v1"):
                        rel = f"/storage/v1{rel if rel.startswith('/') else '/' + rel}"
                    return f"{base_url}{rel}"
            logger.warning("Supabase signed URL failed status=%s", r.status_code)
    except Exception as exc:
        logger.error("Supabase signed URL exception: %s", exc)
    return None
