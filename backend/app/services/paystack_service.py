"""Optional Paystack Test Mode integration service."""
import json
from collections import defaultdict
from datetime import datetime, timezone
import httpx
from fastapi import HTTPException, status
from sqlalchemy import case, delete, select, update
from sqlalchemy.orm import joinedload

from app.core.config import settings
from app.core.security import generate_order_number, generate_reference
from app.database.session import immediate_session
from app.models import (
    Cart,
    CartItem,
    Order,
    OrderItem,
    PaymentRecord,
    Product,
    User,
    Wallet,
)
from app.services.wallet_service import credit_wallet_atomic, get_or_create_platform_wallet

PAYSTACK_API_BASE = "https://api.paystack.co"


async def initialize_paystack_checkout(
    buyer_id: int,
    delivery_note: str = "",
    idempotency_key: str | None = None,
    callback_url: str | None = None,
) -> dict:
    if not settings.paystack_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Paystack is not configured. Use the Virtual Wallet payment method or set PAYSTACK_SECRET_KEY and PAYSTACK_PUBLIC_KEY in .env.",
        )

    clean_idem = idempotency_key.strip() if idempotency_key else None
    reference = generate_reference("PSK")

    # Reserve order in pending state inside IMMEDIATE transaction (without deducting stock until verified,
    # OR validate stock & create pending payment record)
    with immediate_session() as db:
        if clean_idem:
            existing_pr = db.scalar(
                select(PaymentRecord).where(
                    PaymentRecord.idempotency_key == clean_idem,
                    PaymentRecord.user_id == buyer_id,
                )
            )
            if existing_pr:
                data = json.loads(existing_pr.provider_response_json or "{}")
                return {
                    "reference": existing_pr.reference,
                    "authorization_url": data.get("authorization_url"),
                    "access_code": data.get("access_code"),
                    "order_id": existing_pr.order_id,
                }

        buyer = db.scalar(select(User).where(User.id == buyer_id))
        if not buyer or not buyer.is_active:
            raise HTTPException(status_code=403, detail="Account inactive.")

        cart = db.scalar(select(Cart).options(joinedload(Cart.items)).where(Cart.user_id == buyer_id))
        if not cart or not cart.items:
            raise HTTPException(status_code=400, detail="Your shopping cart is empty.")

        product_ids = [ci.product_id for ci in cart.items]
        products = db.scalars(select(Product).where(Product.id.in_(product_ids))).all()
        pmap = {p.id: p for p in products}

        total_kobo = 0
        validated: list[tuple[CartItem, Product, int]] = []
        for ci in cart.items:
            prod = pmap.get(ci.product_id)
            if not prod or prod.status != "active":
                raise HTTPException(status_code=409, detail="One or more products are unavailable.")
            if prod.owner_user_id == buyer_id:
                raise HTTPException(status_code=400, detail=f"You cannot purchase your own product: {prod.name}.")
            if prod.stock_quantity < ci.quantity:
                raise HTTPException(status_code=409, detail=f"Insufficient stock for '{prod.name}'.")
            line = int(prod.price_kobo) * int(ci.quantity)
            total_kobo += line
            validated.append((ci, prod, line))

        order = Order(
            order_number=generate_order_number(),
            buyer_id=buyer_id,
            total_kobo=total_kobo,
            payment_method="paystack",
            payment_status="pending",
            order_status="pending",
            transaction_reference=reference,
            idempotency_key=clean_idem,
            delivery_note=delivery_note.strip(),
        )
        db.add(order)
        db.flush()

        for ci, prod, line in validated:
            db.add(
                OrderItem(
                    order_id=order.id,
                    product_id=prod.id,
                    seller_user_id=prod.owner_user_id,
                    seller_profile_id=prod.seller_profile_id,
                    is_official=prod.is_official,
                    product_name_snapshot=prod.name,
                    product_sku_snapshot=prod.sku,
                    product_image_snapshot=prod.main_image_url,
                    unit_price_kobo=int(prod.price_kobo),
                    quantity=int(ci.quantity),
                    line_total_kobo=line,
                    item_status="pending",
                )
            )

        pr = PaymentRecord(
            order_id=order.id,
            user_id=buyer_id,
            provider="paystack",
            reference=reference,
            idempotency_key=clean_idem,
            amount_kobo=total_kobo,
            currency="NGN",
            status="initialized",
            provider_response_json="{}",
        )
        db.add(pr)
        buyer_email = buyer.email
        order_id = order.id

    # Call Paystack API outside DB lock
    cb = callback_url or settings.PAYSTACK_CALLBACK_URL or ""
    payload = {
        "email": buyer_email,
        "amount": total_kobo,
        "reference": reference,
        "currency": "NGN",
    }
    if cb:
        payload["callback_url"] = cb

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                f"{PAYSTACK_API_BASE}/transaction/initialize",
                headers={
                    "Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}",
                    "Content-Type": "application/json",
                },
                json=payload,
            )
            body = resp.json()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Could not reach Paystack API (check internet connectivity or use Virtual Wallet): {exc}",
        )

    if resp.status_code != 200 or not body.get("status"):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=body.get("message", "Paystack initialization failed."),
        )

    data = body.get("data", {})
    with immediate_session() as db:
        pr = db.scalar(select(PaymentRecord).where(PaymentRecord.reference == reference))
        if pr:
            pr.provider_response_json = json.dumps(data)
            pr.status = "pending"

    return {
        "reference": reference,
        "authorization_url": data.get("authorization_url"),
        "access_code": data.get("access_code"),
        "order_id": order_id,
    }


async def verify_and_finalize_paystack(reference: str) -> dict:
    """
    Independently verify a Paystack transaction server-side before deducting stock,
    crediting sellers, and marking the order paid. Idempotent against duplicate calls.
    """
    if not settings.paystack_configured:
        raise HTTPException(status_code=503, detail="Paystack is not configured.")

    # Query Paystack server-side first
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(
                f"{PAYSTACK_API_BASE}/transaction/verify/{reference}",
                headers={"Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}"},
            )
            body = resp.json()
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Paystack verification request failed: {exc}")

    if resp.status_code != 200 or not body.get("status"):
        raise HTTPException(status_code=400, detail=body.get("message", "Verification failed."))

    ps_data = body.get("data", {})
    if ps_data.get("status") != "success":
        with immediate_session() as db:
            pr = db.scalar(select(PaymentRecord).where(PaymentRecord.reference == reference))
            if pr and pr.status != "success":
                pr.status = "failed"
                pr.provider_response_json = json.dumps(ps_data)
        raise HTTPException(status_code=400, detail=f"Payment not successful: {ps_data.get('status')}")

    verified_amount = int(ps_data.get("amount", 0))
    now = datetime.now(timezone.utc)

    with immediate_session() as db:
        pr = db.scalar(select(PaymentRecord).where(PaymentRecord.reference == reference))
        if not pr or not pr.order_id:
            raise HTTPException(status_code=404, detail="Payment record not found.")

        # Idempotent: already verified & fulfilled
        if pr.status == "success":
            return {"status": "success", "order_id": pr.order_id, "reference": reference}

        order = db.scalar(
            select(Order).options(joinedload(Order.items)).where(Order.id == pr.order_id)
        )
        if not order:
            raise HTTPException(status_code=404, detail="Order not found.")

        if verified_amount < int(order.total_kobo):
            pr.status = "failed"
            raise HTTPException(status_code=400, detail="Verified Paystack amount is less than order total.")

        # Atomic conditional stock deduction
        for item in order.items:
            if not item.product_id:
                continue
            res = db.execute(
                update(Product)
                .where(
                    Product.id == item.product_id,
                    Product.status == "active",
                    Product.stock_quantity >= item.quantity,
                )
                .values(
                    stock_quantity=Product.stock_quantity - item.quantity,
                    status=case(
                        (Product.stock_quantity - item.quantity == 0, "out_of_stock"),
                        else_=Product.status,
                    ),
                    updated_at=now,
                )
            )
            if res.rowcount != 1:
                pr.status = "failed"
                order.payment_status = "failed"
                order.order_status = "cancelled"
                raise HTTPException(
                    status_code=409,
                    detail=f"Stock for '{item.product_name_snapshot}' was exhausted before payment confirmation.",
                )
            item.item_status = "confirmed"

        # Credit sellers / platform
        seller_credits: dict[int, int] = defaultdict(int)
        platform_credit = 0
        for item in order.items:
            if item.is_official or item.seller_profile_id is None:
                platform_credit += int(item.line_total_kobo)
            else:
                seller_credits[item.seller_user_id] += int(item.line_total_kobo)

        for seller_uid, amt in seller_credits.items():
            sw = db.scalar(select(Wallet).where(Wallet.user_id == seller_uid, Wallet.wallet_type == "user"))
            if sw:
                credit_wallet_atomic(
                    db=db,
                    wallet_id=sw.id,
                    amount_kobo=amt,
                    transaction_type="seller_credit",
                    description=f"Paystack sales revenue from order {order.order_number}",
                    order_id=order.id,
                    reference=generate_reference("PSL"),
                )

        if platform_credit > 0:
            pw = get_or_create_platform_wallet(db)
            credit_wallet_atomic(
                db=db,
                wallet_id=pw.id,
                amount_kobo=platform_credit,
                transaction_type="platform_credit",
                description=f"Paystack official merch revenue from order {order.order_number}",
                order_id=order.id,
                reference=generate_reference("PPL"),
            )

        order.payment_status = "paid"
        order.order_status = "confirmed"
        order.updated_at = now
        pr.status = "success"
        pr.verified_at = now
        pr.provider_response_json = json.dumps(ps_data)

        # Clear buyer cart
        cart = db.scalar(select(Cart).where(Cart.user_id == order.buyer_id))
        if cart:
            db.execute(delete(CartItem).where(CartItem.cart_id == cart.id))

        return {"status": "success", "order_id": order.id, "reference": reference}
