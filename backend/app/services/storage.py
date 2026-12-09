"""Safe attachment validation and Supabase Storage upload service."""

import uuid
from dataclasses import dataclass
from pathlib import Path

import httpx
from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings

MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_MIME_TYPES: dict[str, set[str]] = {
    "image/jpeg": {".jpg", ".jpeg"},
    "image/png": {".png"},
    "image/webp": {".webp"},
}


@dataclass(frozen=True)
class StoredAttachment:
    """Metadata returned after validating and storing an optional image."""

    storage_key: str
    mime_type: str
    size_bytes: int


async def validate_and_store_image(
    file: UploadFile,
    incident_id: str,
) -> StoredAttachment:
    """Validate MIME type, extension, and size, then store in Supabase if configured."""
    content_type = (file.content_type or "").lower().strip()
    if content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Unsupported image type. Allowed formats: JPG, PNG, WEBP.",
        )

    raw_ext = Path(file.filename or "").suffix.lower()
    allowed_exts = ALLOWED_MIME_TYPES[content_type]
    ext = raw_ext if raw_ext in allowed_exts else next(iter(allowed_exts))

    data = await file.read()
    size_bytes = len(data)
    if size_bytes == 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Uploaded image file is empty.",
        )
    if size_bytes > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Image exceeds the 5 MB maximum size limit.",
        )

    # Generate a safe non-guessable storage key; never trust client filename
    storage_key = f"incidents/{incident_id}/{uuid.uuid4().hex}{ext}"

    settings = get_settings()
    if settings.supabase_url and settings.supabase_service_role_key:
        upload_url = (
            f"{settings.supabase_url.rstrip('/')}/storage/v1/object/"
            f"{settings.supabase_storage_bucket}/{storage_key}"
        )
        headers = {
            "Authorization": f"Bearer {settings.supabase_service_role_key}",
            "apikey": settings.supabase_service_role_key,
            "Content-Type": content_type,
        }
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(upload_url, content=data, headers=headers)
        if resp.status_code not in (200, 201):
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Failed to store attachment. Please try again without the image or retry.",
            )

    return StoredAttachment(
        storage_key=storage_key,
        mime_type=content_type,
        size_bytes=size_bytes,
    )
