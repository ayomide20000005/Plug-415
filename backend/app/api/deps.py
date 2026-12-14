"""Authentication, session management, and RBAC dependencies."""
from datetime import datetime, timedelta, timezone
from fastapi import Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.core.security import generate_session_token, hash_session_token
from app.database.session import get_db
from app.models import User, UserSession


def _ensure_aware(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def set_session_cookie(response: Response, raw_token: str) -> None:
    response.set_cookie(
        key=settings.SESSION_COOKIE_NAME,
        value=raw_token,
        httponly=settings.SESSION_COOKIE_HTTPONLY,
        secure=settings.SESSION_COOKIE_SECURE,
        samesite=settings.SESSION_COOKIE_SAMESITE,
        max_age=settings.SESSION_EXPIRE_HOURS * 3600,
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        key=settings.SESSION_COOKIE_NAME,
        path="/",
        httponly=settings.SESSION_COOKIE_HTTPONLY,
        secure=settings.SESSION_COOKIE_SECURE,
        samesite=settings.SESSION_COOKIE_SAMESITE,
    )


def create_server_session(
    db: Session,
    request: Request,
    response: Response,
    user_id: int | None,
) -> tuple[UserSession, str]:
    raw_token = generate_session_token()
    token_hash = hash_session_token(raw_token)
    now = datetime.now(timezone.utc)
    sess = UserSession(
        token_hash=token_hash,
        user_id=user_id,
        ip_address=request.client.host if request.client else None,
        user_agent=(request.headers.get("user-agent") or "")[:300],
        expires_at=now + timedelta(hours=settings.SESSION_EXPIRE_HOURS),
        last_seen_at=now,
    )
    db.add(sess)
    db.flush()
    set_session_cookie(response, raw_token)
    return sess, raw_token


def get_optional_session(
    request: Request,
    db: Session = Depends(get_db),
) -> UserSession | None:
    raw_token = request.cookies.get(settings.SESSION_COOKIE_NAME)
    if not raw_token:
        return None
    token_hash = hash_session_token(raw_token)
    sess = db.scalar(select(UserSession).where(UserSession.token_hash == token_hash))
    if not sess or sess.revoked_at is not None:
        return None
    if _ensure_aware(sess.expires_at) < datetime.now(timezone.utc):
        return None
    return sess


def get_optional_user(
    sess: UserSession | None = Depends(get_optional_session),
    db: Session = Depends(get_db),
) -> User | None:
    if not sess or not sess.user_id:
        return None
    user = db.scalar(
        select(User)
        .options(joinedload(User.wallet), joinedload(User.seller_profile))
        .where(User.id == sess.user_id)
    )
    if not user or not user.is_active:
        return None
    return user


def require_user(user: User | None = Depends(get_optional_user)) -> User:
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in.",
        )
    return user


def require_seller(user: User = Depends(require_user)) -> User:
    if user.role == "admin":
        return user
    if user.role != "seller" or not user.seller_profile or not user.seller_profile.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Active student seller account required.",
        )
    return user


def require_admin(user: User = Depends(require_user)) -> User:
    if user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges required.",
        )
    return user
