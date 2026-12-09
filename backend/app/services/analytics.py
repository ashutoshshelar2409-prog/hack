"""Operational analytics and privacy-safe CSV export service (Phase 6)."""

import csv
import io
from collections import Counter

from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit import AuditEvent
from app.models.enums import IncidentStatus
from app.models.incident import Incident
from app.models.resource import Resource
from app.models.user import User


class AnalyticsSummaryResponse(BaseModel):
    total_incidents: int
    active_incidents: int
    resolved_or_closed_incidents: int
    by_type: dict[str, int]
    by_priority: dict[str, int]
    by_status: dict[str, int]
    resources_by_availability: dict[str, int]
    includes_demo_data: bool


def _sanitize_csv_cell(value: str) -> str:
    """Guard against spreadsheet formula injection (=, +, -, @)."""
    if value and value[0] in ("=", "+", "-", "@"):
        return f"'{value}"
    return value


async def get_analytics_summary(
    db: AsyncSession, *, include_demo: bool = False
) -> AnalyticsSummaryResponse:
    """Compute canonical operational statistics directly from persisted tables."""
    inc_stmt = select(Incident)
    res_stmt = select(Resource)
    if not include_demo:
        inc_stmt = inc_stmt.where(Incident.is_demo.is_(False))
        res_stmt = res_stmt.where(Resource.is_demo.is_(False))

    incidents = list((await db.execute(inc_stmt)).scalars().all())
    resources = list((await db.execute(res_stmt)).scalars().all())

    terminal = {IncidentStatus.RESOLVED.value, IncidentStatus.CLOSED.value}
    active_count = sum(1 for i in incidents if i.status not in terminal)
    resolved_count = len(incidents) - active_count

    return AnalyticsSummaryResponse(
        total_incidents=len(incidents),
        active_incidents=active_count,
        resolved_or_closed_incidents=resolved_count,
        by_type=dict(Counter(i.incident_type for i in incidents)),
        by_priority=dict(Counter(i.priority for i in incidents)),
        by_status=dict(Counter(i.status for i in incidents)),
        resources_by_availability=dict(Counter(r.availability_status for r in resources)),
        includes_demo_data=include_demo,
    )


async def export_incidents_csv(
    db: AsyncSession, *, admin: User, include_demo: bool = False
) -> str:
    """Export incidents to CSV with reporter PII redacted and formula injection guarded."""
    stmt = select(Incident).order_by(Incident.created_at.desc())
    if not include_demo:
        stmt = stmt.where(Incident.is_demo.is_(False))
    incidents = list((await db.execute(stmt)).scalars().all())

    db.add(
        AuditEvent(
            actor_id=admin.id,
            entity_type="EXPORT",
            entity_id="INCIDENTS_CSV",
            action="INCIDENTS_EXPORTED",
            change_summary=f"Exported {len(incidents)} incident(s) (include_demo={include_demo})",
        )
    )
    await db.commit()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "reference",
            "incident_type",
            "priority",
            "status",
            "location_text",
            "description",
            "created_at",
            "is_demo",
        ]
    )
    for inc in incidents:
        writer.writerow(
            [
                _sanitize_csv_cell(inc.reference),
                _sanitize_csv_cell(inc.incident_type),
                _sanitize_csv_cell(inc.priority),
                _sanitize_csv_cell(inc.status),
                _sanitize_csv_cell(inc.location_text),
                _sanitize_csv_cell(inc.description),
                inc.created_at.isoformat(),
                str(inc.is_demo),
            ]
        )
    return buf.getvalue()
