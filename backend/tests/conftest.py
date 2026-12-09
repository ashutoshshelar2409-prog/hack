import pytest
from pydantic import SecretStr

from app.core.config import get_settings


@pytest.fixture(autouse=True)
def configure_test_admin_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "admin_access_key", SecretStr("test-admin-key"))
