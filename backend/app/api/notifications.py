"""Notifications & public announcements API routes (Phase 6)."""

from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, require_roles
from app.core.database import get_db_session
from app.models.enums import UserRole
from app.models.user import User
from app.services.notifications import (
    AnnouncementCreateRequest,
    AnnouncementResponse,
    NotificationResponse,
    create_announcement,
    list_announcements,
    list_user_notifications,
    mark_notification_read,
)

router = APIRouter(prefix="/api/v1", tags=["notifications"])


@router.get("/notifications", response_model=list[NotificationResponse])
async def get_my_notifications(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
    unread: bool = False,
) -> list[NotificationResponse]:
    """List in-app notifications for the authenticated user."""
    items = await list_user_notifications(db, current_user.id, unread_only=unread)
    return [
        NotificationResponse(
            id=n.id,
            notification_type=n.notification_type,
            title=n.title,
            body=n.body,
            entity_type=n.entity_type,
            entity_id=n.entity_id,
            is_read=n.is_read,
            read_at=n.read_at,
            created_at=n.created_at,
        )
        for n in items
    ]


@router.patch("/notifications/{notification_id}/read", response_model=NotificationResponse)
async def read_notification(
    notification_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> NotificationResponse:
    """Mark an owned notification as read."""
    n = await mark_notification_read(
        db, notification_id=notification_id, user_id=current_user.id
    )
    return NotificationResponse(
        id=n.id,
        notification_type=n.notification_type,
        title=n.title,
        body=n.body,
        entity_type=n.entity_type,
        entity_id=n.entity_id,
        is_read=n.is_read,
        read_at=n.read_at,
        created_at=n.created_at,
    )


@router.get("/announcements", response_model=list[AnnouncementResponse])
async def get_public_announcements(
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> list[AnnouncementResponse]:
    """List public safety announcements."""
    items = await list_announcements(db)
    return [
        AnnouncementResponse(
            id=a.id,
            title=a.title,
            body=a.body,
            severity=a.severity,
            published_at=a.published_at,
            is_demo=a.is_demo,
        )
        for a in items
    ]


@router.post(
    "/admin/announcements",
    response_model=AnnouncementResponse,
    status_code=status.HTTP_201_CREATED,
)
async def admin_publish_announcement(
    payload: AnnouncementCreateRequest,
    admin_user: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> AnnouncementResponse:
    """Publish a public announcement (Admin-only)."""
    a = await create_announcement(db, admin=admin_user, payload=payload)
    return AnnouncementResponse(
        id=a.id,
        title=a.title,
        body=a.body,
        severity=a.severity,
        published_at=a.published_at,
        is_demo=a.is_demo,
    )
