"""Application configuration loaded from environment variables."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings for the CrisisSafe FastAPI backend."""

    app_env: str = "development"
    app_name: str = "CrisisSafe API"
    cors_origins: str = "http://localhost:3000"
    database_url: str = ""
    emergency_number: str = "112"

    # Auth, storage, and geocoding placeholders for upcoming phases
    clerk_jwks_url: str = ""
    clerk_secret_key: str = ""
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_storage_bucket: str = "incident-attachments"
    nominatim_user_agent: str = "CrisisSafe/1.0"

    model_config = SettingsConfigDict(
        env_file=".env",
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
