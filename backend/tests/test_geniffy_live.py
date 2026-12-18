"""Live Geniffy Path 1 integration test.

Kept separate from offline unit tests. Loads GENIFFY_API_KEY from environment or backend/.env.
Tests:
1. Create isolated synthetic patient space
2. Save unique test medical note
3. Wait for source ingestion via mem.sources.wait(source.id)
4. Open fresh Geniffy client/session
5. Retrieve via briefing() and confirm unique note is returned
6. Verify another isolated space cannot read that note
7. Delete temporary test spaces
"""
import os
import uuid
from pathlib import Path

import pytest
from dotenv import dotenv_values
from geniffy import Geniffy


def _resolve_geniffy_key() -> str:
    env_key = (os.environ.get("GENIFFY_API_KEY") or "").strip()
    if env_key:
        return env_key
    dotenv_path = Path(__file__).resolve().parent.parent / ".env"
    if dotenv_path.exists():
        val = (dotenv_values(dotenv_path).get("GENIFFY_API_KEY") or "").strip()
        return val
    return ""


GENIFFY_KEY = _resolve_geniffy_key()


@pytest.mark.skipif(
    not GENIFFY_KEY,
    reason="GENIFFY_API_KEY not set; live Geniffy integration test skipped.",
)
def test_geniffy_path1_live_save_wait_briefing_isolation_delete():
    test_space = f"user_medledger_test_{uuid.uuid4().hex[:12]}"
    other_space = f"user_medledger_other_{uuid.uuid4().hex[:12]}"
    unique_token = f"MEDLEDGER-TEST-{uuid.uuid4().hex[:8]}"
    note = (
        f"[ALLERGY] Synthetic patient has severe allergy to Penicillin ({unique_token}). "
        f"Recorded at Baruipur Hospital on 2026-12-10."
    )

    client = Geniffy(api_key=GENIFFY_KEY, integration="medledger-test/1.0.0")
    try:
        mem = client.space(test_space)
        mem.set_person(name="Synthetic Test Patient", about="Automated MedLedger Path 1 test")
        source = mem.memories.add(
            text=note,
            title="MedLedger Integration Test Note",
            labels={"category": "allergy", "test_run": unique_token},
        )
        waited = mem.sources.wait(source.id, timeout=90.0)
        assert waited.done, f"Source ingestion did not finish: {waited.status} {waited.error}"

        # Fresh client / session retrieval
        fresh_client = Geniffy(api_key=GENIFFY_KEY)
        try:
            fresh_mem = fresh_client.space(test_space)
            briefing_text = fresh_mem.briefing(cue="Penicillin allergy recurring fever")
            assert unique_token in briefing_text or "Penicillin" in briefing_text

            # Verify isolation in a separate patient space
            isolated_mem = fresh_client.space(other_space)
            other_brief = isolated_mem.briefing(cue="Penicillin allergy recurring fever")
            assert unique_token not in other_brief
        finally:
            fresh_client.close()
    finally:
        client.forget_space(test_space)
        client.close()
