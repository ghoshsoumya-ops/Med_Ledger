"""Initial MedLedger schema and PostgreSQL RLS policies

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-17
"""
from typing import Sequence, Union

from alembic import op
from app.models import Base

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

PATIENT_SCOPED_TABLES = [
    "consultations",
    "diagnoses",
    "allergies",
    "medicines",
    "medication_events",
    "investigations",
    "investigation_results",
    "treatment_outcomes",
    "followups",
    "documents",
    "document_extractions",
    "audio_records",
    "emergency_profiles",
    "memory_records",
]


def upgrade() -> None:
    bind = op.get_bind()
    Base.metadata.create_all(bind=bind)

    if bind.dialect.name == "postgresql":
        # Enable Row-Level Security on patient-scoped tables for Supabase / PostgreSQL deployments
        for table in PATIENT_SCOPED_TABLES:
            op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY;")
            op.execute(
                f"""
                CREATE POLICY medledger_{table}_patient_isolation ON {table}
                USING (
                    current_setting('app.current_patient_id', true) IS NULL
                    OR patient_id::text = current_setting('app.current_patient_id', true)
                );
                """
            )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        for table in PATIENT_SCOPED_TABLES:
            op.execute(f"DROP POLICY IF EXISTS medledger_{table}_patient_isolation ON {table};")
            op.execute(f"ALTER TABLE {table} DISABLE ROW LEVEL SECURITY;")
    Base.metadata.drop_all(bind=bind)
