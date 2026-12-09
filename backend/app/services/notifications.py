"""In-app notifications and public announcements service."""

import uuid
from datetime import UTC, datetime

from fastapi import HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit import AuditEvent
from app.models.enums import UserRole
from app.models.extended import Announcement, Notification
from app.models.incident import Incident
from app.models.user import User


class NotificationResponse(BaseModel):
    id: str
    notification_type: str
    title: str
    body: str
    entity_type: str | None
    entity_id: str | None
    is_read: bool
    read_at: datetime | None
    created_at: datetime


class AnnouncementResponse(BaseModel):
    id: str
    title: str
    body: str
    severity: str
    published_at: datetime
    is_demo: bool


class AnnouncementCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    body: str = Field(min_length=5, max_length=2000)
    severity: str = Field(default="INFO", max_length=24)
    is_demo: bool = False


async def notify_responders_critical_incident(db: AsyncSession, incident: Incident) -> None:
    """Create in-app alerts for active responders/admins when an incident becomes CRITICAL."""
    res = await db.execute(
        select(User).where(
            User.role.in_([UserRole.RESPONDER.value, UserRole.ADMIN.value]),
            User.is_active.is_(True),
        )
    )
    responders = list(res.scalars().all())
    for user in responders:
        db.add(
            Notification(
                id=str(uuid.uuid4()),
                recipient_id=user.id,
                notification_type="CRITICAL_INCIDENT",
                title=f"Critical Incident: {incident.reference}",
                body=f"{incident.incident_type} at {incident.location_text}",
                entity_type="INCIDENT",
                entity_id=incident.id,
                is_read=False,
            )
        )


async def list_user_notifications(
    db: AsyncSession, user_id: str, *, unread_only: bool = False
) -> list[Notification]:
    """List notifications for one authenticated user."""
    stmt = select(Notification).where(Notification.recipient_id == user_id)
    if unread_only:
        stmt = stmt.where(Notification.is_read.is_(False))
    return list((await db.execute(stmt.order_by(Notification.created_at.desc()))).scalars().all())


async def mark_notification_read(
    db: AsyncSession, *, notification_id: str, user_id: str
) -> Notification:
    """Mark one notification as read, enforcing ownership."""
    res = await db.execute(select(Notification).where(Notification.id == notification_id))
    notif = res.scalar_one_or_none()
    if notif is None or notif.recipient_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )
    if not notif.is_read:
        notif.is_read = True
        notif.read_at = datetime.now(UTC)
        await db.commit()
        await db.refresh(notif)
    return notif


async def list_announcements(db: AsyncSession) -> list[Announcement]:
    """List public safety announcements newest-first."""
    stmt = select(Announcement).order_by(Announcement.published_at.desc())
    return list((await db.execute(stmt)).scalars().all())


async def create_announcement(
    db: AsyncSession, *, admin: User, payload: AnnouncementCreateRequest
) -> Announcement:
    """Publish a public announcement (Admin-only, audited)."""
    ann = Announcement(
        id=str(uuid.uuid4()),
        title=payload.title.strip(),
        body=payload.body.strip(),
        severity=payload.severity.strip().upper(),
        published_by=admin.id,
        is_demo=payload.is_demo,
    )
    db.add(ann)
    db.add(
        AuditEvent(
            actor_id=admin.id,
            entity_type="ANNOUNCEMENT",
            entity_id=ann.id,
            action="ANNOUNCEMENT_PUBLISHED",
            change_summary=f"Published '{ann.title}' ({ann.severity})",
        )
    )
    await db.commit()
    await db.refresh(ann)
    return ann
