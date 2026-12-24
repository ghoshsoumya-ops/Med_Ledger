"""Safe, backward-compatible, idempotent migration for MedLedger Auth & Verification Upgrade.

Adds ONLY nullable or defaulted columns to `users`, `patient_profiles`, and `doctor_profiles`.
Never drops tables, never deletes rows, never weakens RLS policies.
"""
from __future__ import annotations

from pathlib import Path
import sys

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import inspect, text

from app.core.database import engine

COLUMNS_TO_ADD: list[tuple[str, str, str, str]] = [
    # (table, column, postgres_type_sql, sqlite_type_sql)
    ("users", "avatar_url", "VARCHAR(500)", "VARCHAR(500)"),
    ("users", "auth_provider", "VARCHAR(32) NOT NULL DEFAULT 'email'", "VARCHAR(32) DEFAULT 'email'"),
    ("patient_profiles", "state", "VARCHAR(100) DEFAULT 'West Bengal'", "VARCHAR(100) DEFAULT 'West Bengal'"),
    ("doctor_profiles", "state", "VARCHAR(100)", "VARCHAR(100)"),
    ("doctor_profiles", "district", "VARCHAR(100)", "VARCHAR(100)"),
    ("doctor_profiles", "evidence_file_name", "VARCHAR(255)", "VARCHAR(255)"),
    ("doctor_profiles", "evidence_storage_path", "VARCHAR(500)", "VARCHAR(500)"),
    ("doctor_profiles", "evidence_storage_backend", "VARCHAR(32)", "VARCHAR(32)"),
    ("doctor_profiles", "evidence_mime_type", "VARCHAR(100)", "VARCHAR(100)"),
]


def run_migration() -> None:
    dialect = engine.dialect.name
    added: list[str] = []
    skipped: list[str] = []

    with engine.begin() as conn:
        insp = inspect(conn)
        existing_cols_cache: dict[str, set[str]] = {}
        for table, col, pg_def, sq_def in COLUMNS_TO_ADD:
            if table not in existing_cols_cache:
                existing_cols_cache[table] = {c["name"] for c in insp.get_columns(table)}
            if col in existing_cols_cache[table]:
                skipped.append(f"{table}.{col}")
                continue
            if dialect == "postgresql":
                conn.execute(text(f'ALTER TABLE "{table}" ADD COLUMN IF NOT EXISTS "{col}" {pg_def}'))
            else:
                conn.execute(text(f'ALTER TABLE "{table}" ADD COLUMN "{col}" {sq_def}'))
            added.append(f"{table}.{col}")

    print(f"AUTH_MIGRATION_OK dialect={dialect} added={added} skipped={skipped}")


if __name__ == "__main__":
    run_migration()
