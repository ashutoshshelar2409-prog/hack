"""Tests for Phase 6 (Geo cache, notifications, announcements, analytics, CSV export)."""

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
from app.services import geo as geo_service


@pytest.fixture
def phase6_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """Create an isolated TestClient with citizen, responder, and admin tokens."""
    db_path = tmp_path / "test_phase6.db"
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
                "sub": "clerk_cit_p6",
                "email": "cit_p6@example.com",
                "name": "Citizen P6",
            },
            "responder-token": {
                "sub": "clerk_resp_p6",
                "email": "resp_p6@example.com",
                "name": "Responder P6",
                "public_metadata": {"role": "RESPONDER"},
            },
            "admin-token": {
                "sub": "clerk_admin_p6",
                "email": "admin_p6@example.com",
                "name": "Admin P6",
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


def test_geo_search_uses_cache_after_first_fetch(
    phase6_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls = 0

    async def _mock_nominatim(url: str, params: dict[str, str]) -> list[dict[str, str]]:
        nonlocal calls
        calls += 1
        return [{"display_name": "Central Bus Stand", "lat": "28.6139", "lon": "77.2090"}]

    monkeypatch.setattr(geo_service, "_fetch_nominatim", _mock_nominatim)

    r1 = phase6_client.get("/api/v1/geo/search?q=Central%20Bus%20Stand")
    assert r1.status_code == 200
    assert len(r1.json()) == 1
    assert calls == 1

    # Second identical call hits GeocodeCache without calling Nominatim again
    r2 = phase6_client.get("/api/v1/geo/search?q=central%20bus%20stand")
    assert r2.status_code == 200
    assert calls == 1


def test_critical_incident_creates_responder_notification_and_mark_read(
    phase6_client: TestClient,
) -> None:
    resp_headers = {"Authorization": "Bearer responder-token"}
    cit_headers = {"Authorization": "Bearer citizen-token"}

    # Ensure responder user exists in DB
    assert phase6_client.get("/api/v1/me", headers=resp_headers).status_code == 200

    # Citizen submits incident
    sub = phase6_client.post(
        "/api/v1/incidents",
        headers=cit_headers,
        data={
            "incident_type": "FIRE",
            "description": "Large fire near central market.",
            "location_text": "Central Market",
        },
    )
    assert sub.status_code == 201
    inc_id = phase6_client.get("/api/v1/responder/incidents", headers=resp_headers).json()["items"][0]["id"]

    # Responder sets priority to CRITICAL -> triggers notification
    upd = phase6_client.patch(
        f"/api/v1/responder/incidents/{inc_id}",
        headers=resp_headers,
        json={"priority": "CRITICAL", "version": 1},
    )
    assert upd.status_code == 200

    notifs = phase6_client.get("/api/v1/notifications?unread=true", headers=resp_headers).json()
    assert len(notifs) == 1
    notif_id = notifs[0]["id"]
    assert notifs[0]["notification_type"] == "CRITICAL_INCIDENT"

    # Citizen cannot mark responder's notification read
    assert (
        phase6_client.patch(
            f"/api/v1/notifications/{notif_id}/read", headers=cit_headers
        ).status_code
        == 404
    )

    # Responder marks it read
    read_resp = phase6_client.patch(
        f"/api/v1/notifications/{notif_id}/read", headers=resp_headers
    )
    assert read_resp.status_code == 200
    assert read_resp.json()["is_read"] is True


def test_admin_analytics_and_formula_safe_csv_export(phase6_client: TestClient) -> None:
    cit_headers = {"Authorization": "Bearer citizen-token"}
    resp_headers = {"Authorization": "Bearer responder-token"}
    admin_headers = {"Authorization": "Bearer admin-token", "X-Admin-Key": "test-admin-key"}

    # Non-admins cannot access analytics or CSV export
    assert (
        phase6_client.get("/api/v1/admin/analytics/summary", headers=cit_headers).status_code == 403
    )
    assert (
        phase6_client.get("/api/v1/admin/analytics/summary", headers=resp_headers).status_code
        == 403
    )

    # Submit incident with potential CSV formula injection payload
    phase6_client.post(
        "/api/v1/incidents",
        data={
            "incident_type": "OTHER",
            "description": "=CMD('calc') dangerous formula test",
            "location_text": "+123 Dangerous Ave",
        },
    )

    summary = phase6_client.get("/api/v1/admin/analytics/summary", headers=admin_headers)
    assert summary.status_code == 200
    s_data = summary.json()
    assert s_data["total_incidents"] == 1
    assert s_data["active_incidents"] == 1
    assert s_data["by_type"]["OTHER"] == 1

    csv_resp = phase6_client.get("/api/v1/admin/exports/incidents.csv", headers=admin_headers)
    assert csv_resp.status_code == 200
    csv_text = csv_resp.text
    assert "'=CMD" in csv_text
    assert "'+123 Dangerous Ave" in csv_text
    assert "reporter_id" not in csv_text
