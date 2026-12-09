"""Resource & assignment domain service with atomic allocation and release rules."""

import uuid
from datetime import UTC, datetime

from fastapi import HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit import AuditEvent
from app.models.enums import AssignmentStatus, ResourceAvailability, ResourceType
from app.models.incident import Incident, IncidentEvent
from app.models.resource import Resource, ResourceAssignment
from app.models.user import User

ACTIVE_ASSIGNMENT_STATUSES = {
    AssignmentStatus.ASSIGNED.value,
    AssignmentStatus.EN_ROUTE.value,
    AssignmentStatus.ON_SCENE.value,
}

ALLOWED_ASSIGNMENT_TRANSITIONS: dict[AssignmentStatus, set[AssignmentStatus]] = {
    AssignmentStatus.ASSIGNED: {
        AssignmentStatus.EN_ROUTE,
        AssignmentStatus.ON_SCENE,
        AssignmentStatus.COMPLETED,
        AssignmentStatus.CANCELLED,
    },
    AssignmentStatus.EN_ROUTE: {
        AssignmentStatus.ON_SCENE,
        AssignmentStatus.COMPLETED,
        AssignmentStatus.CANCELLED,
    },
    AssignmentStatus.ON_SCENE: {
        AssignmentStatus.COMPLETED,
        AssignmentStatus.CANCELLED,
    },
    AssignmentStatus.COMPLETED: set(),
    AssignmentStatus.CANCELLED: set(),
}


class ResourceCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    resource_type: ResourceType
    location_text: str = Field(default="", max_length=255)
    crew_size: int | None = Field(default=None, ge=1, le=100)
    is_demo: bool = False


class ResourceAvailabilityRequest(BaseModel):
    availability_status: ResourceAvailability


class ResourceResponse(BaseModel):
    id: str
    name: str
    resource_type: str
    availability_status: str
    location_text: str
    crew_size: int | None
    is_demo: bool
    updated_at: datetime


class AssignmentCreateRequest(BaseModel):
    resource_id: str
    notes: str | None = Field(default=None, max_length=500)
    eta_text: str | None = Field(default=None, max_length=64)


class AssignmentStatusUpdateRequest(BaseModel):
    assignment_status: AssignmentStatus
    notes: str | None = Field(default=None, max_length=500)


class AssignmentResponse(BaseModel):
    id: str
    incident_id: str
    resource_id: str
    resource_name: str | None = None
    resource_type: str | None = None
    assigned_by: str | None
    assignment_status: str
    notes: str | None
    eta_text: str | None
    assigned_at: datetime
    completed_at: datetime | None


def to_resource_response(res: Resource) -> ResourceResponse:
    return ResourceResponse(
        id=res.id,
        name=res.name,
        resource_type=res.resource_type,
        availability_status=res.availability_status,
        location_text=res.location_text,
        crew_size=res.crew_size,
        is_demo=res.is_demo,
        updated_at=res.updated_at,
    )


def to_assignment_response(
    assignment: ResourceAssignment, resource: Resource | None = None
) -> AssignmentResponse:
    return AssignmentResponse(
        id=assignment.id,
        incident_id=assignment.incident_id,
        resource_id=assignment.resource_id,
        resource_name=resource.name if resource else None,
        resource_type=resource.resource_type if resource else None,
        assigned_by=assignment.assigned_by,
        assignment_status=assignment.assignment_status,
        notes=assignment.notes,
        eta_text=assignment.eta_text,
        assigned_at=assignment.assigned_at,
        completed_at=assignment.completed_at,
    )


async def list_resources(
    db: AsyncSession,
    *,
    resource_type: ResourceType | None = None,
    availability: ResourceAvailability | None = None,
) -> list[Resource]:
    """List resources with optional type and availability filters."""
    filters = []
    if resource_type is not None:
        filters.append(Resource.resource_type == resource_type.value)
    if availability is not None:
        filters.append(Resource.availability_status == availability.value)
    stmt = select(Resource).where(*filters).order_by(Resource.name.asc())
    return list((await db.execute(stmt)).scalars().all())


async def create_resource(
    db: AsyncSession, *, admin: User, payload: ResourceCreateRequest
) -> Resource:
    """Create a new emergency resource and record an AuditEvent."""
    resource = Resource(
        id=str(uuid.uuid4()),
        name=payload.name.strip(),
        resource_type=payload.resource_type.value,
        availability_status=ResourceAvailability.AVAILABLE.value,
        location_text=payload.location_text.strip(),
        crew_size=payload.crew_size,
        is_demo=payload.is_demo,
    )
    db.add(resource)
    db.add(
        AuditEvent(
            actor_id=admin.id,
            entity_type="RESOURCE",
            entity_id=resource.id,
            action="RESOURCE_CREATED",
            change_summary=f"Created {resource.resource_type} '{resource.name}'",
        )
    )
    await db.commit()
    await db.refresh(resource)
    return resource


async def update_resource_availability(
    db: AsyncSession,
    *,
    responder: User,
    resource_id: str,
    new_status: ResourceAvailability,
) -> Resource:
    """Update resource availability while protecting active assignments."""
    res = await db.execute(select(Resource).where(Resource.id == resource_id))
    resource = res.scalar_one_or_none()
    if resource is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found.")

    if new_status == ResourceAvailability.AVAILABLE:
        active_res = await db.execute(
            select(ResourceAssignment).where(
                ResourceAssignment.resource_id == resource_id,
                ResourceAssignment.assignment_status.in_(ACTIVE_ASSIGNMENT_STATUSES),
            )
        )
        if active_res.scalar_one_or_none() is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot mark resource AVAILABLE while it has an active assignment.",
            )

    old_status = resource.availability_status
    resource.availability_status = new_status.value
    resource.updated_at = datetime.now(UTC)
    db.add(
        AuditEvent(
            actor_id=responder.id,
            entity_type="RESOURCE",
            entity_id=resource.id,
            action="RESOURCE_AVAILABILITY_UPDATED",
            change_summary=f"availability_status: {old_status} -> {resource.availability_status}",
        )
    )
    await db.commit()
    await db.refresh(resource)
    return resource


async def assign_resource_to_incident(
    db: AsyncSession,
    *,
    responder: User,
    incident_id: str,
    payload: AssignmentCreateRequest,
) -> tuple[ResourceAssignment, Resource]:
    """Atomically allocate an AVAILABLE resource to an incident."""
    inc_res = await db.execute(select(Incident).where(Incident.id == incident_id))
    incident = inc_res.scalar_one_or_none()
    if incident is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found.")

    res_check = await db.execute(select(Resource).where(Resource.id == payload.resource_id))
    resource = res_check.scalar_one_or_none()
    if resource is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found.")

    now = datetime.now(UTC)
    # Atomic conditional update prevents race conditions / stale list double-booking
    upd = (
        update(Resource)
        .where(
            Resource.id == payload.resource_id,
            Resource.availability_status == ResourceAvailability.AVAILABLE.value,
        )
        .values(
            availability_status=ResourceAvailability.ASSIGNED.value,
            updated_at=now,
        )
    )
    upd_result = await db.execute(upd)
    if upd_result.rowcount != 1:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Resource is no longer available for assignment.",
        )

    assignment = ResourceAssignment(
        id=str(uuid.uuid4()),
        incident_id=incident.id,
        resource_id=resource.id,
        assigned_by=responder.id,
        assignment_status=AssignmentStatus.ASSIGNED.value,
        notes=payload.notes.strip() if payload.notes else None,
        eta_text=payload.eta_text.strip() if payload.eta_text else None,
        assigned_at=now,
    )
    db.add(assignment)
    db.add(
        IncidentEvent(
            incident_id=incident.id,
            event_type="RESOURCE_ASSIGNED",
            actor_id=responder.id,
            from_value=None,
            to_value=resource.name,
            public_visible=False,
        )
    )
    db.add(
        AuditEvent(
            actor_id=responder.id,
            entity_type="RESOURCE_ASSIGNMENT",
            entity_id=assignment.id,
            action="RESOURCE_ASSIGNED",
            change_summary=f"Assigned {resource.name} ({resource.id}) to {incident.reference}",
        )
    )

    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Resource already has an active assignment.",
        ) from exc

    await db.refresh(assignment)
    await db.refresh(resource)
    return assignment, resource


async def update_assignment_status(
    db: AsyncSession,
    *,
    responder: User,
    assignment_id: str,
    payload: AssignmentStatusUpdateRequest,
) -> tuple[ResourceAssignment, Resource]:
    """Update assignment status and apply the release rule on completion/cancellation."""
    res = await db.execute(
        select(ResourceAssignment).where(ResourceAssignment.id == assignment_id)
    )
    assignment = res.scalar_one_or_none()
    if assignment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assignment not found.")

    current_status = AssignmentStatus(assignment.assignment_status)
    if payload.assignment_status != current_status:
        allowed = ALLOWED_ASSIGNMENT_TRANSITIONS.get(current_status, set())
        if payload.assignment_status not in allowed:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    f"Assignment transition from {current_status.value} "
                    f"to {payload.assignment_status.value} is not allowed."
                ),
            )

    res_obj = await db.execute(select(Resource).where(Resource.id == assignment.resource_id))
    resource = res_obj.scalar_one()

    now = datetime.now(UTC)
    old_status = assignment.assignment_status
    assignment.assignment_status = payload.assignment_status.value
    if payload.notes is not None:
        assignment.notes = payload.notes.strip() or None

    # Release rule: on COMPLETED or CANCELLED, return to AVAILABLE unless MAINTENANCE/UNAVAILABLE
    if payload.assignment_status in {AssignmentStatus.COMPLETED, AssignmentStatus.CANCELLED}:
        assignment.completed_at = now
        if resource.availability_status not in {
            ResourceAvailability.MAINTENANCE.value,
            ResourceAvailability.UNAVAILABLE.value,
        }:
            resource.availability_status = ResourceAvailability.AVAILABLE.value
            resource.updated_at = now

    db.add(
        IncidentEvent(
            incident_id=assignment.incident_id,
            event_type="ASSIGNMENT_STATUS_CHANGED",
            actor_id=responder.id,
            from_value=old_status,
            to_value=assignment.assignment_status,
            public_visible=False,
        )
    )
    db.add(
        AuditEvent(
            actor_id=responder.id,
            entity_type="RESOURCE_ASSIGNMENT",
            entity_id=assignment.id,
            action="ASSIGNMENT_UPDATED",
            change_summary=(
                f"assignment_status: {old_status} -> {assignment.assignment_status}; "
                f"resource availability: {resource.availability_status}"
            ),
        )
    )

    await db.commit()
    await db.refresh(assignment)
    await db.refresh(resource)
    return assignment, resource


async def list_incident_assignments(
    db: AsyncSession, incident_id: str
) -> list[tuple[ResourceAssignment, Resource]]:
    """List all assignments for an incident with their resource details."""
    stmt = (
        select(ResourceAssignment, Resource)
        .join(Resource, ResourceAssignment.resource_id == Resource.id)
        .where(ResourceAssignment.incident_id == incident_id)
        .order_by(ResourceAssignment.assigned_at.desc())
    )
    return list((await db.execute(stmt)).all())


async def list_resource_assignments(
    db: AsyncSession, resource_id: str
) -> list[tuple[ResourceAssignment, Resource]]:
    """List assignment history for a specific resource."""
    stmt = (
        select(ResourceAssignment, Resource)
        .join(Resource, ResourceAssignment.resource_id == Resource.id)
        .where(ResourceAssignment.resource_id == resource_id)
        .order_by(ResourceAssignment.assigned_at.desc())
    )
    return list((await db.execute(stmt)).all())
