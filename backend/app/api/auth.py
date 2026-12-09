"""Authentication profile and admin role-management routes."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, require_roles
from app.core.database import get_db_session
from app.models.audit import AuditEvent
from app.models.enums import UserRole
from app.models.user import User

router = APIRouter(prefix="/api/v1", tags=["auth"])


class UserProfileResponse(BaseModel):
    id: str
    display_name: str
    email: str | None
    role: str
    is_active: bool
    preferred_language: str


class RoleUpdateRequest(BaseModel):
    role: UserRole
    is_active: bool | None = None


@router.get("/me", response_model=UserProfileResponse)
async def read_current_profile(
    current_user: Annotated[User, Depends(get_current_user)],
) -> UserProfileResponse:
    """Return the authenticated user's profile and server-enforced role."""
    return UserProfileResponse(
        id=current_user.id,
        display_name=current_user.display_name,
        email=current_user.email,
        role=current_user.role,
        is_active=current_user.is_active,
        preferred_language=current_user.preferred_language,
    )


@router.post("/admin/unlock", status_code=204)
async def unlock_admin(_admin: Annotated[User, Depends(require_roles(UserRole.ADMIN))]) -> None:
    """Verify the account and key before the client opens the dashboard."""


@router.patch("/admin/users/{user_id}/role", response_model=UserProfileResponse)
async def update_user_role(
    user_id: str,
    payload: RoleUpdateRequest,
    admin_user: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> UserProfileResponse:
    """Update a user's role or active status (Admin-only, audited)."""
    result = await db.execute(select(User).where(User.id == user_id))
    target = result.scalar_one_or_none()
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    # Prevent demoting or deactivating the last remaining active admin
    demoting_admin = target.role == UserRole.ADMIN.value and payload.role != UserRole.ADMIN
    deactivating_admin = (
        target.role == UserRole.ADMIN.value
        and payload.is_active is False
        and target.is_active
    )
    if demoting_admin or deactivating_admin:
        count_result = await db.execute(
            select(func.count(User.id)).where(
                User.role == UserRole.ADMIN.value, User.is_active.is_(True)
            )
        )
        active_admins = count_result.scalar_one()
        if active_admins <= 1:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot demote or deactivate the last active administrator.",
            )

    old_role = target.role
    old_active = target.is_active
    target.role = payload.role.value
    if payload.is_active is not None:
        target.is_active = payload.is_active

    audit = AuditEvent(
        actor_id=admin_user.id,
        entity_type="USER",
        entity_id=target.id,
        action="ROLE_UPDATED",
        change_summary=(
            f"role: {old_role} -> {target.role}; is_active: {old_active} -> {target.is_active}"
        ),
    )
    db.add(audit)
    await db.commit()
    await db.refresh(target)

    return UserProfileResponse(
        id=target.id,
        display_name=target.display_name,
        email=target.email,
        role=target.role,
        is_active=target.is_active,
        preferred_language=target.preferred_language,
    )
