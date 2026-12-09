"""Resource & team allocation API routes (Module 2 — Phase 4)."""

from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import require_roles
from app.core.database import get_db_session
from app.models.enums import ResourceAvailability, ResourceType, UserRole
from app.models.user import User
from app.services.resources import (
    AssignmentCreateRequest,
    AssignmentResponse,
    AssignmentStatusUpdateRequest,
    ResourceAvailabilityRequest,
    ResourceCreateRequest,
    ResourceResponse,
    assign_resource_to_incident,
    create_resource,
    list_incident_assignments,
    list_resource_assignments,
    list_resources,
    to_assignment_response,
    to_resource_response,
    update_assignment_status,
    update_resource_availability,
)

router = APIRouter(prefix="/api/v1", tags=["resources"])


@router.get("/resources", response_model=list[ResourceResponse])
async def get_resources(
    _responder: Annotated[User, Depends(require_roles(UserRole.RESPONDER, UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
    resource_type: ResourceType | None = None,
    availability: ResourceAvailability | None = None,
) -> list[ResourceResponse]:
    """List emergency resources with optional type and availability filters."""
    items = await list_resources(db, resource_type=resource_type, availability=availability)
    return [to_resource_response(item) for item in items]


@router.post(
    "/admin/resources",
    response_model=ResourceResponse,
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_resource(
    payload: ResourceCreateRequest,
    admin_user: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> ResourceResponse:
    """Create a new emergency resource (Admin-only)."""
    resource = await create_resource(db, admin=admin_user, payload=payload)
    return to_resource_response(resource)


@router.patch("/resources/{resource_id}", response_model=ResourceResponse)
async def responder_update_resource_availability(
    resource_id: str,
    payload: ResourceAvailabilityRequest,
    responder: Annotated[User, Depends(require_roles(UserRole.RESPONDER, UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> ResourceResponse:
    """Update a resource's availability status (Responder/Admin)."""
    resource = await update_resource_availability(
        db,
        responder=responder,
        resource_id=resource_id,
        new_status=payload.availability_status,
    )
    return to_resource_response(resource)


@router.post(
    "/responder/incidents/{incident_id}/assignments",
    response_model=AssignmentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def responder_assign_resource(
    incident_id: str,
    payload: AssignmentCreateRequest,
    responder: Annotated[User, Depends(require_roles(UserRole.RESPONDER, UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> AssignmentResponse:
    """Atomically assign an available resource to an incident."""
    assignment, resource = await assign_resource_to_incident(
        db,
        responder=responder,
        incident_id=incident_id,
        payload=payload,
    )
    return to_assignment_response(assignment, resource)


@router.get(
    "/responder/incidents/{incident_id}/assignments",
    response_model=list[AssignmentResponse],
)
async def responder_get_incident_assignments(
    incident_id: str,
    _responder: Annotated[User, Depends(require_roles(UserRole.RESPONDER, UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> list[AssignmentResponse]:
    """List all resource assignments for an incident."""
    rows = await list_incident_assignments(db, incident_id)
    return [to_assignment_response(assignment, resource) for assignment, resource in rows]


@router.patch("/assignments/{assignment_id}", response_model=AssignmentResponse)
async def responder_update_assignment(
    assignment_id: str,
    payload: AssignmentStatusUpdateRequest,
    responder: Annotated[User, Depends(require_roles(UserRole.RESPONDER, UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> AssignmentResponse:
    """Update assignment status and release resource on completion/cancellation."""
    assignment, resource = await update_assignment_status(
        db,
        responder=responder,
        assignment_id=assignment_id,
        payload=payload,
    )
    return to_assignment_response(assignment, resource)


@router.get("/resources/{resource_id}/assignments", response_model=list[AssignmentResponse])
async def responder_get_resource_history(
    resource_id: str,
    _responder: Annotated[User, Depends(require_roles(UserRole.RESPONDER, UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> list[AssignmentResponse]:
    """List assignment history for a specific resource."""
    rows = await list_resource_assignments(db, resource_id)
    return [to_assignment_response(assignment, resource) for assignment, resource in rows]
