"""Tests for Phase 3 (Responder operational queue, priority/status updates, and tracking sync)."""

import asyncio
from collections.abc import AsyncGenerator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core import auth as auth_module
from app.core.database import get_db_session
from app.main import app
from app.models import Base


@pytest.fixture
def phase3_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """Create an isolated TestClient with citizen and responder tokens."""
    db_path = tmp_path / "test_phase3.db"
    engine = create_async_engine(f"sqlite+aiosqlite:///{db_path}")
    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    async def _init_db() -> None:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    asyncio.run(_init_db())

    async def _override_db() -> AsyncGenerator[AsyncSession, None]:
        async with session_factory() as session:
            yield session

    def _mock_decode(token: str) -> dict[str, Any]:
        tokens: dict[str, dict[str, Any]] = {
            "citizen-token": {
                "sub": "clerk_cit_p3",
                "email": "cit_p3@example.com",
                "name": "Citizen P3",
            },
            "responder-token": {
                "sub": "clerk_resp_p3",
                "email": "resp_p3@example.com",
                "name": "Responder P3",
                "public_metadata": {"role": "RESPONDER"},
            },
        }
        if token in tokens:
            return tokens[token]
        raise auth_module.HTTPException(status_code=401, detail="Invalid token")

    monkeypatch.setattr(auth_module, "decode_clerk_token", _mock_decode)
    app.dependency_overrides[get_db_session] = _override_db

    with TestClient(app) as client:
        yield client

    app.dependency_overrides.clear()
    asyncio.run(engine.dispose())


def test_responder_endpoints_reject_unauthenticated_and_citizens(phase3_client: TestClient) -> None:
    assert phase3_client.get("/api/v1/responder/incidents").status_code == 401

    cit_headers = {"Authorization": "Bearer citizen-token"}
    assert phase3_client.get("/api/v1/responder/incidents", headers=cit_headers).status_code == 403
    assert (
        phase3_client.patch(
            "/api/v1/responder/incidents/nonexistent",
            headers=cit_headers,
            json={"priority": "HIGH", "version": 1},
        ).status_code
        == 403
    )


def test_responder_queue_update_transitions_and_tracking_sync(phase3_client: TestClient) -> None:
    # 1. Citizen submits an incident
    sub = phase3_client.post(
        "/api/v1/incidents",
        data={
            "incident_type": "FIRE",
            "description": "Electrical fire reported on second floor.",
            "location_text": "Market Road Building 14",
        },
    )
    assert sub.status_code == 201
    reference = sub.json()["reference"]

    # 2. Responder lists queue and filters
    resp_headers = {"Authorization": "Bearer responder-token"}
    queue = phase3_client.get(
        "/api/v1/responder/incidents?status=SUBMITTED&q=Market", headers=resp_headers
    )
    assert queue.status_code == 200
    q_data = queue.json()
    assert q_data["total"] == 1
    inc = q_data["items"][0]
    inc_id = inc["id"]
    assert inc["reference"] == reference
    assert inc["version"] == 1

    # 3. Responder updates priority to CRITICAL (status must remain SUBMITTED)
    p_update = phase3_client.patch(
        f"/api/v1/responder/incidents/{inc_id}",
        headers=resp_headers,
        json={"priority": "CRITICAL", "version": 1},
    )
    assert p_update.status_code == 200
    assert p_update.json()["priority"] == "CRITICAL"
    assert p_update.json()["status"] == "SUBMITTED"
    assert p_update.json()["version"] == 2

    # 4. Stale version triggers 409 Conflict
    stale = phase3_client.patch(
        f"/api/v1/responder/incidents/{inc_id}",
        headers=resp_headers,
        json={"status": "UNDER_REVIEW", "version": 1},
    )
    assert stale.status_code == 409

    # 5. Invalid status transition (SUBMITTED -> CLOSED) rejected with 422
    invalid_tr = phase3_client.patch(
        f"/api/v1/responder/incidents/{inc_id}",
        headers=resp_headers,
        json={"status": "CLOSED", "version": 2},
    )
    assert invalid_tr.status_code == 422

    # 6. Valid status transition (SUBMITTED -> UNDER_REVIEW) succeeds
    s_update = phase3_client.patch(
        f"/api/v1/responder/incidents/{inc_id}",
        headers=resp_headers,
        json={"status": "UNDER_REVIEW", "version": 2},
    )
    assert s_update.status_code == 200
    assert s_update.json()["status"] == "UNDER_REVIEW"
    assert s_update.json()["version"] == 3

    # 7. Citizen tracking view reflects saved status & public timeline, hides internal fields
    track = phase3_client.get(f"/api/v1/incidents/{reference}")
    assert track.status_code == 200
    t_body = track.json()
    assert t_body["status"] == "UNDER_REVIEW"
    assert "reviewed_by" not in t_body
    event_types = [ev["event_type"] for ev in t_body["events"]]
    assert event_types == ["SUBMITTED", "STATUS_CHANGED"]
