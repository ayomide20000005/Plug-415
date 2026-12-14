"""Authentication, session lifecycle, and user profile routes."""
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import (
    clear_session_cookie,
    create_server_session,
    get_optional_session,
    require_user,
)
from app.api.serializers import serialize_user
from app.core.security import hash_password, validate_password_strength, verify_password
from app.database.session import get_db
from app.models import Cart, CartItem, User, UserSession
from app.schemas import (
    LoginRequest,
    PasswordChangeRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    UserOut,
)
from app.services.wallet_service import create_user_wallet

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _merge_guest_cart_into_user(db: Session, guest_session: UserSession | None, user_id: int) -> None:
    if not guest_session or guest_session.user_id is not None:
        return
    guest_cart = db.scalar(
        select(Cart)
        .options(joinedload(Cart.items))
        .where(Cart.session_token_hash == guest_session.token_hash)
    )
    if not guest_cart or not guest_cart.items:
        return

    user_cart = db.scalar(
        select(Cart).options(joinedload(Cart.items)).where(Cart.user_id == user_id)
    )
    if not user_cart:
        user_cart = Cart(user_id=user_id)
        db.add(user_cart)
        db.flush()

    existing_by_prod = {ci.product_id: ci for ci in (user_cart.items or [])}
    for g_item in guest_cart.items:
        if g_item.product_id in existing_by_prod:
            existing_by_prod[g_item.product_id].quantity += g_item.quantity
        else:
            db.add(CartItem(cart_id=user_cart.id, product_id=g_item.product_id, quantity=g_item.quantity))

    db.delete(guest_cart)


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    guest_sess: UserSession | None = Depends(get_optional_session),
    db: Session = Depends(get_db),
):
    if payload.password != payload.password_confirmation:
        raise HTTPException(status_code=400, detail="Passwords do not match.")

    pw_err = validate_password_strength(payload.password)
    if pw_err:
        raise HTTPException(status_code=400, detail=pw_err)

    email = payload.email.strip().lower()
    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role="shopper",
        phone=(payload.phone or "").strip() or None,
        department=(payload.department or "").strip() or None,
        matric_number=(payload.matric_number or "").strip() or None,
        is_active=True,
    )
    db.add(user)
    db.flush()

    # Create virtual wallet with ₦50,000 initial balance and ledger entry
    create_user_wallet(db, user.id)

    # Merge any guest cart items into the new account
    _merge_guest_cart_into_user(db, guest_sess, user.id)

    # Revoke guest session if any and issue a fresh authenticated session
    if guest_sess:
        guest_sess.revoked_at = datetime.now(timezone.utc)
    create_server_session(db, request, response, user.id)
    db.commit()

    fresh_user = db.scalar(
        select(User)
        .options(joinedload(User.wallet), joinedload(User.seller_profile))
        .where(User.id == user.id)
    )
    return serialize_user(fresh_user)


@router.post("/login", response_model=UserOut)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    guest_sess: UserSession | None = Depends(get_optional_session),
    db: Session = Depends(get_db),
):
    email = payload.email.strip().lower()
    user = db.scalar(
        select(User)
        .options(joinedload(User.wallet), joinedload(User.seller_profile))
        .where(User.email == email)
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email address or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been suspended. Please contact an administrator.",
        )

    _merge_guest_cart_into_user(db, guest_sess, user.id)

    if guest_sess:
        guest_sess.revoked_at = datetime.now(timezone.utc)
    create_server_session(db, request, response, user.id)
    db.commit()

    return serialize_user(user)


@router.post("/logout")
def logout(
    response: Response,
    sess: UserSession | None = Depends(get_optional_session),
    db: Session = Depends(get_db),
):
    if sess:
        sess.revoked_at = datetime.now(timezone.utc)
        db.commit()
    clear_session_cookie(response)
    return {"message": "Logged out successfully."}


@router.get("/me", response_model=UserOut)
def get_me(user: User = Depends(require_user)):
    return serialize_user(user)


@router.put("/profile", response_model=UserOut)
def update_profile(
    payload: ProfileUpdateRequest,
    user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    user.full_name = payload.full_name.strip()
    user.phone = (payload.phone or "").strip() or None
    user.department = (payload.department or "").strip() or None
    user.matric_number = (payload.matric_number or "").strip() or None
    db.commit()
    db.refresh(user)
    return serialize_user(user)


@router.post("/change-password")
def change_password(
    payload: PasswordChangeRequest,
    user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    if payload.new_password != payload.new_password_confirmation:
        raise HTTPException(status_code=400, detail="New passwords do not match.")
    pw_err = validate_password_strength(payload.new_password)
    if pw_err:
        raise HTTPException(status_code=400, detail=pw_err)

    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password updated successfully."}
