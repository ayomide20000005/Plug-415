"""Checkout routes for Virtual Wallet and optional Paystack Test Mode."""
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import require_user
from app.api.serializers import serialize_order
from app.core.config import settings
from app.core.security import verify_hmac_sha512
from app.database.session import get_db
from app.models import Order, OrderItem, User
from app.schemas import CheckoutRequest, OrderOut
from app.services.checkout_service import execute_wallet_checkout
from app.services.paystack_service import (
    initialize_paystack_checkout,
    verify_and_finalize_paystack,
)

router = APIRouter(prefix="/api/checkout", tags=["Checkout"])


def _load_order(db: Session, order_id: int) -> Order:
    return db.scalar(
        select(Order)
        .options(
            joinedload(Order.buyer),
            joinedload(Order.items).joinedload(OrderItem.seller),
            joinedload(Order.items).joinedload(OrderItem.seller_profile),
        )
        .where(Order.id == order_id)
    )


@router.post("/wallet", response_model=OrderOut)
def checkout_with_wallet(
    payload: CheckoutRequest,
    user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    order_id = execute_wallet_checkout(
        buyer_id=user.id,
        delivery_note=payload.delivery_note,
        idempotency_key=payload.idempotency_key,
    )
    order = _load_order(db, order_id)
    return serialize_order(order)


@router.post("/paystack/initialize")
async def checkout_with_paystack(
    payload: CheckoutRequest,
    request: Request,
    user: User = Depends(require_user),
):
    callback_url = settings.PAYSTACK_CALLBACK_URL
    if not callback_url:
        origin = str(request.base_url).rstrip("/")
        callback_url = f"{origin}/checkout/paystack/callback"

    return await initialize_paystack_checkout(
        buyer_id=user.id,
        delivery_note=payload.delivery_note,
        idempotency_key=payload.idempotency_key,
        callback_url=callback_url,
    )


@router.get("/paystack/verify/{reference}")
async def verify_paystack_payment(
    reference: str,
    user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    result = await verify_and_finalize_paystack(reference)
    order = _load_order(db, result["order_id"])
    if not order or (order.buyer_id != user.id and user.role != "admin"):
        raise HTTPException(status_code=403, detail="Access denied for this order.")
    return {"status": "success", "order": serialize_order(order)}


@router.post("/paystack/webhook")
async def paystack_webhook(request: Request):
    raw_body = await request.body()
    signature = request.headers.get("x-paystack-signature", "")
    secret = settings.PAYSTACK_WEBHOOK_SECRET or settings.PAYSTACK_SECRET_KEY
    if not verify_hmac_sha512(raw_body, signature, secret):
        raise HTTPException(status_code=401, detail="Invalid Paystack webhook signature.")

    import json

    event = json.loads(raw_body.decode("utf-8"))
    if event.get("event") == "charge.success":
        ref = (event.get("data") or {}).get("reference")
        if ref:
            await verify_and_finalize_paystack(ref)
    return {"received": True}
