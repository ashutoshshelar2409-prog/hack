"""FastAPI application entrypoint for CrisisSafe."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.ai import router as ai_router
from app.api.analytics import router as analytics_router
from app.api.auth import router as auth_router
from app.api.geo import router as geo_router
from app.api.incidents import router as incidents_router
from app.api.notifications import router as notifications_router
from app.api.resources import router as resources_router
from app.api.responder import router as responder_router
from app.api.safety import router as safety_router
from app.core.config import get_settings
from app.core.database import check_database_health
from app.core.errors import register_exception_handlers

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="0.2.0",
    description="CrisisSafe — Track 01 Crisis Management & Public Safety API",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

register_exception_handlers(app)
app.include_router(auth_router)
app.include_router(incidents_router)
app.include_router(responder_router)
app.include_router(resources_router)
app.include_router(ai_router)
app.include_router(safety_router)
app.include_router(geo_router)
app.include_router(notifications_router)
app.include_router(analytics_router)


@app.get("/health", tags=["system"])
async def health_check() -> dict[str, str]:
    """Return service health and database connectivity status."""
    db_status = await check_database_health()
    return {
        "status": "ok",
        "environment": settings.app_env,
        "database": db_status,
    }


@app.get("/api/v1/meta/config", tags=["system"])
async def public_runtime_config() -> dict[str, str]:
    """Return safe public runtime configuration for the frontend."""
    return {
        "emergency_number": settings.emergency_number,
        "environment": settings.app_env,
    }
