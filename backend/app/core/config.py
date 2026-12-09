"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_DIR = BACKEND_DIR.parent


def async_database_url(url: str) -> str:
    """Use psycopg 3 for Neon URLs, preserving libpq TLS and channel-binding options."""
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+psycopg://", 1)
    return url


class Settings(BaseSettings):
    """Runtime settings for the CrisisSafe FastAPI backend."""

    app_env: str = "development"
    app_name: str = "CrisisSafe API"
    cors_origins: str = "http://localhost:3000"
    database_url: str = ""
    database_url_unpooled: str = ""
    emergency_number: str = "112"

    # Auth, storage, and geocoding placeholders for upcoming phases
    clerk_jwks_url: str = ""
    clerk_secret_key: str = ""
    admin_access_key: SecretStr = SecretStr("")
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_storage_bucket: str = "incident-attachments"
    nominatim_user_agent: str = "CrisisSafe/1.0"

    model_config = SettingsConfigDict(
        env_file=(BACKEND_DIR / ".env", PROJECT_DIR / ".env", PROJECT_DIR / ".env.local"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        """Return parsed list of allowed CORS origins."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
