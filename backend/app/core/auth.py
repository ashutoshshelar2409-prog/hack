"""Clerk JWT verification, user syncing, and server-side RBAC dependencies."""

from collections.abc import Callable
from functools import lru_cache
from secrets import compare_digest
from typing import Annotated, Any

import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import get_db_session
from app.models.enums import UserRole
from app.models.user import User

_bearer_scheme = HTTPBearer(auto_error=False)


@lru_cache
def _get_jwk_client(jwks_url: str) -> PyJWKClient:
    return PyJWKClient(jwks_url)


def decode_clerk_token(token: str) -> dict[str, Any]:
    """Verify and decode a Clerk JWT using the configured JWKS endpoint."""
    settings = get_settings()
    if not settings.clerk_jwks_url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication provider is not configured.",
        )
    try:
        jwk_client = _get_jwk_client(settings.clerk_jwks_url)
        signing_key = jwk_client.get_signing_key_from_jwt(token)
        payload: dict[str, Any] = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            options={"verify_aud": False},
        )
        return payload
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc


def _extract_role_from_claims(claims: dict[str, Any]) -> str:
    """Extract a valid UserRole from Clerk public_metadata if present, else CITIZEN."""
    metadata = claims.get("public_metadata") or claims.get("metadata") or {}
    if isinstance(metadata, dict):
        raw_role = str(metadata.get("role", "")).upper()
        if raw_role in {r.value for r in UserRole}:
            return raw_role
    return UserRole.CITIZEN.value


async def sync_clerk_user(db: AsyncSession, claims: dict[str, Any]) -> User:
    """Fetch or create a canonical User record from verified Clerk JWT claims."""
    clerk_id = claims.get("sub")
    if not clerk_id or not isinstance(clerk_id, str):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token missing subject claim.",
        )

    result = await db.execute(select(User).where(User.clerk_id == clerk_id))
    user = result.scalar_one_or_none()

    email = claims.get("email") if isinstance(claims.get("email"), str) else None
    display_name = (
        claims.get("name")
        or claims.get("username")
        or (email.split("@")[0] if email else "CrisisSafe User")
    )

    if user is None:
        user = User(
            clerk_id=clerk_id,
            display_name=str(display_name)[:120],
            email=email,
            role=_extract_role_from_claims(claims),
            is_active=True,
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
    else:
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account has been deactivated.",
            )

    return user


async def get_current_user_optional(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> User | None:
    """Return the authenticated User if a Bearer token is supplied, else None."""
    if credentials is None:
        return None
    claims = decode_clerk_token(credentials.credentials)
    return await sync_clerk_user(db, claims)


async def get_current_user(
    user: Annotated[User | None, Depends(get_current_user_optional)],
) -> User:
    """Require an authenticated, active user."""
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    return user


def require_roles(*allowed_roles: UserRole) -> Callable[..., User]:
    """Return a FastAPI dependency enforcing server-side RBAC roles."""
    allowed_values = {r.value for r in allowed_roles}

    async def _role_guard(
        request: Request,
        current_user: Annotated[User, Depends(get_current_user)],
    ) -> User:
        if current_user.role not in allowed_values:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action.",
            )
        if allowed_values == {UserRole.ADMIN.value}:
            expected = get_settings().admin_access_key.get_secret_value()
            if not expected:
                raise HTTPException(status_code=503, detail="Admin login is not configured.")
            supplied = request.headers.get("X-Admin-Key", "")
            if not compare_digest(supplied.encode(), expected.encode()):
                raise HTTPException(status_code=403, detail="A valid admin secret key is required.")
        return current_user

    return _role_guard
