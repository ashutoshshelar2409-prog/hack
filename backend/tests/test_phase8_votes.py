"""Tests for community real/fake incident voting and public feed."""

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
def vote_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """Create an isolated TestClient for community voting tests."""
    db_path = tmp_path / "test_votes.db"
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
        if token == "citizen-token":
            return {"sub": "clerk_cit_vote", "email": "cit_v@example.com", "name": "Citizen V"}
        raise auth_module.HTTPException(status_code=401, detail="Invalid token")

    monkeypatch.setattr(auth_module, "decode_clerk_token", _mock_decode)
    app.dependency_overrides[get_db_session] = _override_db

    with TestClient(app) as client:
        yield client

    app.dependency_overrides.clear()
    asyncio.run(engine.dispose())


def test_public_feed_and_real_fake_voting(vote_client: TestClient) -> None:
    sub = vote_client.post(
        "/api/v1/incidents",
        data={
            "incident_type": "FIRE",
            "description": "Smoke visible near warehouse gate.",
            "location_text": "Hadapsar Industrial Estate, Pune",
        },
    )
    assert sub.status_code == 201
    ref = sub.json()["reference"]

    # Feed lists incident with 0 votes and no reporter PII
    feed = vote_client.get("/api/v1/incidents/public-feed")
    assert feed.status_code == 200
    items = feed.json()
    assert len(items) == 1
    assert items[0]["reference"] == ref
    assert items[0]["real_votes"] == 0
    assert items[0]["fake_votes"] == 0
    assert "reporter_id" not in items[0]

    # Citizen votes REAL
    v1 = vote_client.post(
        f"/api/v1/incidents/{ref}/vote",
        headers={"Authorization": "Bearer citizen-token"},
        json={"vote": "REAL"},
    )
    assert v1.status_code == 200
    assert v1.json()["real_votes"] == 1
    assert v1.json()["fake_votes"] == 0

    # Same citizen switches vote to FAKE (replaces rather than duplicating)
    v2 = vote_client.post(
        f"/api/v1/incidents/{ref}/vote",
        headers={"Authorization": "Bearer citizen-token"},
        json={"vote": "FAKE"},
    )
    assert v2.status_code == 200
    assert v2.json()["real_votes"] == 0
    assert v2.json()["fake_votes"] == 1

    # Another voter votes REAL
    v3 = vote_client.post(
        f"/api/v1/incidents/{ref}/vote",
        json={"vote": "REAL", "voter_key": "browser-guest-2"},
    )
    assert v3.status_code == 200
    assert v3.json()["real_votes"] == 1
    assert v3.json()["fake_votes"] == 1
