"""Phase 0 foundation tests for healthcheck, config, and error handling."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import create_async_engine

from app.core import database
from app.core.config import Settings, async_database_url
from app.main import app

client = TestClient(app)


def test_neon_driver_preserves_connection_security() -> None:
    url = "postgresql://user:pass%2Fword@example.test/db?sslmode=require&channel_binding=require"
    engine = create_async_engine(async_database_url(url))
    assert engine.dialect.driver == "psycopg"
    assert engine.dialect.is_async
    assert engine.url.password == "pass/word"
    assert dict(engine.url.query) == {"sslmode": "require", "channel_binding": "require"}
    sqlite = "sqlite+aiosqlite:///:memory:"
    assert async_database_url(sqlite) == sqlite


def test_health_endpoint_returns_ok(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(database, "get_settings", lambda: Settings(database_url=""))
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "environment" in data
    assert data["database"] == "not_configured"


def test_public_meta_config_returns_emergency_number() -> None:
    response = client.get("/api/v1/meta/config")
    assert response.status_code == 200
    data = response.json()
    assert data["emergency_number"] == "112"


def test_not_found_uses_standard_error_envelope() -> None:
    response = client.get("/api/v1/does-not-exist")
    assert response.status_code == 404
    data = response.json()
    assert data["code"] == "HTTP_404"
    assert "message" in data
