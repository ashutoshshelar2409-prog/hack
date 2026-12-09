"""Tests for Phase 7 (AI advisory classification, severity floor, duplicates, hotspots, recs)."""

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
def phase7_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """Create an isolated TestClient with citizen, responder, and admin tokens."""
    db_path = tmp_path / "test_phase7.db"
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
                "sub": "clerk_cit_p7",
                "email": "cit_p7@example.com",
                "name": "Citizen P7",
            },
            "responder-token": {
                "sub": "clerk_resp_p7",
                "email": "resp_p7@example.com",
                "name": "Responder P7",
                "public_metadata": {"role": "RESPONDER"},
            },
            "admin-token": {
                "sub": "clerk_admin_p7",
                "email": "admin_p7@example.com",
                "name": "Admin P7",
                "public_metadata": {"role": "ADMIN"},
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


def test_ai_classification_severity_floor_and_human_decision(phase7_client: TestClient) -> None:
    resp_headers = {"Authorization": "Bearer responder-token"}

    # Submit incident with type OTHER but life-threat flood description
    sub = phase7_client.post(
        "/api/v1/incidents",
        data={
            "incident_type": "OTHER",
            "description": "Water rising fast near bus stand, 3 people trapped and unconscious.",
            "location_text": "Central Bus Stand",
            "latitude": "28.6139",
            "longitude": "77.2090",
        },
    )
    assert sub.status_code == 201
    # Official type & priority must remain untouched by AI
    assert sub.json()["incident_type"] == "OTHER"
    assert sub.json()["priority"] == "MEDIUM"

    inc_id = phase7_client.get("/api/v1/responder/incidents", headers=resp_headers).json()["items"][0]["id"]
    suggestions = phase7_client.get(
        f"/api/v1/responder/incidents/{inc_id}/ai-suggestions", headers=resp_headers
    ).json()
    by_feature = {s["feature"]: s for s in suggestions}

    assert by_feature["CLASSIFICATION"]["output"]["suggested_type"] == "FLOOD"
    assert by_feature["CLASSIFICATION"]["output"]["mismatch_with_user_choice"] is True
    assert by_feature["CLASSIFICATION"]["output"]["entities"]["people_affected"] == 3
    assert by_feature["SEVERITY"]["output"]["suggested_severity"] == "CRITICAL"
    assert by_feature["SEVERITY"]["output"]["floor_rule_applied"] is not None

    # Responder accepts classification suggestion
    cls_id = by_feature["CLASSIFICATION"]["id"]
    dec = phase7_client.post(
        f"/api/v1/responder/ai-suggestions/{cls_id}/decision",
        headers=resp_headers,
        json={"decision": "ACCEPTED", "final_value": "FLOOD"},
    )
    assert dec.status_code == 200
    assert dec.json()["status"] == "ACCEPTED"


def test_ai_feature_flags_disable_suggestions_cleanly(phase7_client: TestClient) -> None:
    admin_headers = {"Authorization": "Bearer admin-token", "X-Admin-Key": "test-admin-key"}
    resp_headers = {"Authorization": "Bearer responder-token"}

    # Turn off classification and severity flags
    assert (
        phase7_client.patch(
            "/api/v1/admin/ai/config",
            headers=admin_headers,
            json={"key": "AI_CLASSIFICATION_ENABLED", "enabled": False},
        ).status_code
        == 200
    )
    assert (
        phase7_client.patch(
            "/api/v1/admin/ai/config",
            headers=admin_headers,
            json={"key": "AI_SEVERITY_ENABLED", "enabled": False},
        ).status_code
        == 200
    )

    sub = phase7_client.post(
        "/api/v1/incidents",
        data={
            "incident_type": "FIRE",
            "description": "Smoke and fire in storage shed.",
            "location_text": "Shed 4",
        },
    )
    assert sub.status_code == 201
    inc_id = phase7_client.get("/api/v1/responder/incidents", headers=resp_headers).json()["items"][0]["id"]
    suggestions = phase7_client.get(
        f"/api/v1/responder/incidents/{inc_id}/ai-suggestions", headers=resp_headers
    ).json()
    assert len(suggestions) == 0


def test_duplicate_detection_hotspots_and_recommendations(phase7_client: TestClient) -> None:
    admin_headers = {"Authorization": "Bearer admin-token", "X-Admin-Key": "test-admin-key"}
    resp_headers = {"Authorization": "Bearer responder-token"}

    # Create two near-identical flood reports in the same cell
    for idx in range(2):
        phase7_client.post(
            "/api/v1/incidents",
            data={
                "incident_type": "FLOOD",
                "description": "Water rising rapidly near central bus stand road.",
                "location_text": f"Central Bus Stand #{idx}",
                "latitude": "28.6139",
                "longitude": "77.2090",
            },
        )

    queue = phase7_client.get("/api/v1/responder/incidents", headers=resp_headers).json()["items"]
    newest_id, older_id = queue[0]["id"], queue[1]["id"]

    # Duplicate suggestion present on second incident
    suggestions = phase7_client.get(
        f"/api/v1/responder/incidents/{newest_id}/ai-suggestions", headers=resp_headers
    ).json()
    dup_sugg = [s for s in suggestions if s["feature"] == "DUPLICATE"]
    assert len(dup_sugg) == 1
    assert dup_sugg[0]["output"]["candidates"][0]["incident_id"] == older_id

    # Link & unlink duplicate
    link_res = phase7_client.post(
        f"/api/v1/responder/incidents/{newest_id}/link",
        headers=resp_headers,
        json={"primary_id": older_id},
    )
    assert link_res.status_code == 200
    assert (
        phase7_client.delete(
            f"/api/v1/responder/incidents/{newest_id}/link", headers=resp_headers
        ).status_code
        == 200
    )

    # Hotspots with k_threshold=2 returns 1 cluster and 1 heat point
    hotspots = phase7_client.get(
        "/api/v1/responder/analytics/hotspots?k_threshold=2", headers=resp_headers
    ).json()
    assert len(hotspots["clusters"]) == 1
    assert hotspots["clusters"][0]["incident_count"] == 2
    assert len(hotspots["heat_points"]) == 1

    # Resource recommendation: coverage warning when none exist, then ranked when added
    empty_rec = phase7_client.get(
        f"/api/v1/responder/incidents/{newest_id}/resource-recommendations", headers=resp_headers
    ).json()
    assert empty_rec["coverage_warning"] is not None

    phase7_client.post(
        "/api/v1/admin/resources",
        headers=admin_headers,
        json={"name": "Rescue Boat R-1", "resource_type": "RESCUE_TEAM", "crew_size": 4},
    )
    filled_rec = phase7_client.get(
        f"/api/v1/responder/incidents/{newest_id}/resource-recommendations", headers=resp_headers
    ).json()
    assert len(filled_rec["recommendations"]) == 1
    assert filled_rec["coverage_warning"] is None

    # Smart shelter recommendation: excludes CLOSED shelters and warns near active FLOOD
    phase7_client.post(
        "/api/v1/admin/shelters",
        headers=admin_headers,
        json={
            "name": "Closed Shelter",
            "address": "1 Closed St",
            "status": "CLOSED",
            "latitude": 28.6139,
            "longitude": 77.2090,
        },
    )
    phase7_client.post(
        "/api/v1/admin/shelters",
        headers=admin_headers,
        json={
            "name": "Open Hall",
            "address": "2 Open St",
            "status": "OPEN",
            "facility_tags": ["water", "wheelchair"],
            "latitude": 28.6140,
            "longitude": 77.2091,
        },
    )
    sh_rec = phase7_client.get(
        "/api/v1/shelters/recommend?lat=28.6139&lng=77.2090&needs=water"
    ).json()
    assert sh_rec["excluded_count"] == 1
    assert len(sh_rec["recommendations"]) == 1
    assert sh_rec["recommendations"][0]["name"] == "Open Hall"
    assert any("near active FLOOD" in w for w in sh_rec["recommendations"][0]["warnings"])
