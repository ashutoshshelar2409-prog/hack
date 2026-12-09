"""Phase 0 foundation tests for healthcheck, config, and error handling."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint_returns_ok() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "environment" in data
    assert data["database"] in {"not_configured", "connected", "unreachable"}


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
