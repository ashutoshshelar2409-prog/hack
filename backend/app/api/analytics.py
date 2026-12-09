"""Admin analytics and privacy-safe CSV export API routes (Phase 6)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import require_roles
from app.core.database import get_db_session
from app.models.enums import UserRole
from app.models.user import User
from app.services.analytics import (
    AnalyticsSummaryResponse,
    export_incidents_csv,
    get_analytics_summary,
)

router = APIRouter(prefix="/api/v1/admin", tags=["analytics"])


@router.get("/analytics/summary", response_model=AnalyticsSummaryResponse)
async def admin_analytics_summary(
    _admin: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
    include_demo: bool = False,
) -> AnalyticsSummaryResponse:
    """Return operational analytics summary (Admin-only)."""
    return await get_analytics_summary(db, include_demo=include_demo)


@router.get("/exports/incidents.csv")
async def admin_export_incidents_csv(
    admin_user: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
    include_demo: bool = False,
) -> Response:
    """Download redacted, formula-safe CSV of incidents (Admin-only, audited)."""
    csv_body = await export_incidents_csv(db, admin=admin_user, include_demo=include_demo)
    return Response(
        content=csv_body,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="crisissafe-incidents.csv"'},
    )
