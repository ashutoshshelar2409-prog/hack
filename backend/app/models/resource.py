"""Resource and ResourceAssignment ORM models with active-assignment uniqueness."""

import uuid
from datetime import UTC, datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.enums import AssignmentStatus, ResourceAvailability


def _utcnow() -> datetime:
    return datetime.now(UTC)


class Resource(Base):
    """Emergency resource or response team (ambulance, fire truck, rescue team)."""

    __tablename__ = "resources"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    resource_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    availability_status: Mapped[str] = mapped_column(
        String(24), nullable=False, default=ResourceAvailability.AVAILABLE.value, index=True
    )
    location_text: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    crew_size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )

    assignments: Mapped[list["ResourceAssignment"]] = relationship(
        back_populates="resource", order_by="ResourceAssignment.assigned_at.desc()"
    )


class ResourceAssignment(Base):
    """Operational link between one Incident and one Resource."""

    __tablename__ = "resource_assignments"
    __table_args__ = (
        Index(
            "uq_active_resource_assignment",
            "resource_id",
            unique=True,
            sqlite_where=text("assignment_status IN ('ASSIGNED', 'EN_ROUTE', 'ON_SCENE')"),
            postgresql_where=text("assignment_status IN ('ASSIGNED', 'EN_ROUTE', 'ON_SCENE')"),
        ),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    incident_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    resource_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("resources.id", ondelete="CASCADE"), nullable=False, index=True
    )
    assigned_by: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    assignment_status: Mapped[str] = mapped_column(
        String(24), nullable=False, default=AssignmentStatus.ASSIGNED.value, index=True
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    eta_text: Mapped[str | None] = mapped_column(String(64), nullable=True)
    assigned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    resource: Mapped[Resource] = relationship(back_populates="assignments")
