from sqlalchemy import JSON
from sqlalchemy.dialects.postgresql import JSONB

# Portable JSON type: native JSONB on PostgreSQL, standard JSON on SQLite
JSONType = JSON().with_variant(JSONB(), "postgresql")
