"""Async SQLAlchemy engine and session management for Neon PostgreSQL."""

from collections.abc import AsyncGenerator

from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import async_database_url, get_settings

_engine: AsyncEngine | None = None
_session_factory: async_sessionmaker[AsyncSession] | None = None


def get_engine() -> AsyncEngine | None:
    """Create or return the cached async SQLAlchemy engine if DATABASE_URL is configured."""
    global _engine, _session_factory
    settings = get_settings()
    if not settings.database_url:
        return None
    if _engine is None:
        _engine = create_async_engine(
            async_database_url(settings.database_url),
            pool_pre_ping=True,
        )
        _session_factory = async_sessionmaker(
            bind=_engine,
            class_=AsyncSession,
            expire_on_commit=False,
        )
    return _engine


async def get_db_session() -> AsyncGenerator[AsyncSession, None]:
    """Yield an async database session for request handlers."""
    get_engine()
    if _session_factory is None:
        raise RuntimeError("Database is not configured. Set DATABASE_URL in .env.")
    async with _session_factory() as session:
        yield session


async def check_database_health() -> str:
    """Check database connectivity without exposing connection details."""
    engine = get_engine()
    if engine is None:
        return "not_configured"
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return "connected"
    except (SQLAlchemyError, OSError):
        return "unreachable"
