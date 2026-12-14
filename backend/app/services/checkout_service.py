"""Transactional checkout service with SQLite BEGIN IMMEDIATE and atomic stock deduction."""
import json
from collections import defaultdict
from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy import case, delete, select, update
from sqlalchemy.orm import Session, joinedload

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
from app.services.wallet_service import (
    credit_wallet_atomic,
    debit_wallet_atomic,
    get_or_create_platform_wallet,
)


def _format_naira(kobo: int) -> str:
    return f"₦{kobo / 100:,.2f}"


def execute_wallet_checkout(
    buyer_id: int,
    delivery_note: str = "",
    idempotency_key: str | None = None,
) -> int:
    """
    Perform a fully atomic checkout inside a SQLite BEGIN IMMEDIATE transaction.
    Returns the created (or idempotently matched) Order ID.
    """
    clean_idem = idempotency_key.strip() if idempotency_key else None

    with immediate_session() as db:
        # 1. Idempotency check (prevents duplicate charges from double-clicks / retries)
        if clean_idem:
            existing_order = db.scalar(
                select(Order).where(
                    Order.idempotency_key == clean_idem,
                    Order.buyer_id == buyer_id,
                )
            )
            if existing_order:
                return existing_order.id

        # 2. Validate buyer
        buyer = db.scalar(select(User).where(User.id == buyer_id))
        if not buyer or not buyer.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is inactive or unavailable.",
            )

        # 3. Load server-side cart
        cart = db.scalar(
            select(Cart)
            .options(joinedload(Cart.items))
            .where(Cart.user_id == buyer_id)
        )
        if not cart or not cart.items:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Your shopping cart is empty.",
            )

        cart_items = sorted(cart.items, key=lambda ci: ci.product_id)

        # 4. Load authoritative products & validate availability / ownership
        product_ids = [ci.product_id for ci in cart_items]
        products = db.scalars(select(Product).where(Product.id.in_(product_ids))).all()
        product_map = {p.id: p for p in products}

        total_kobo = 0
        validated_lines: list[tuple[CartItem, Product, int]] = []

        for ci in cart_items:
            prod = product_map.get(ci.product_id)
            if not prod:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="One or more items in your cart no longer exist.",
                )
            if prod.owner_user_id == buyer_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"You cannot purchase your own product: {prod.name}.",
                )
            if prod.status != "active":
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"'{prod.name}' is currently unavailable for purchase.",
                )
            if prod.stock_quantity < ci.quantity:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Insufficient stock for '{prod.name}'. Only {prod.stock_quantity} left.",
                )
            line_total = int(prod.price_kobo) * int(ci.quantity)
            total_kobo += line_total
            validated_lines.append((ci, prod, line_total))

        # 5. Verify buyer wallet balance inside the IMMEDIATE transaction
        buyer_wallet = db.scalar(
            select(Wallet).where(Wallet.user_id == buyer_id, Wallet.wallet_type == "user")
        )
        if not buyer_wallet:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Buyer virtual wallet not found.",
            )
        if int(buyer_wallet.balance_kobo) < total_kobo:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Insufficient virtual wallet balance. Required: {_format_naira(total_kobo)}, "
                    f"Available: {_format_naira(int(buyer_wallet.balance_kobo))}."
                ),
            )

        # 6. Atomic conditional stock deduction per product
        now = datetime.now(timezone.utc)
        for ci, prod, _ in validated_lines:
            res = db.execute(
                update(Product)
                .where(
                    Product.id == prod.id,
                    Product.status == "active",
                    Product.stock_quantity >= ci.quantity,
                )
                .values(
                    stock_quantity=Product.stock_quantity - ci.quantity,
                    status=case(
                        (Product.stock_quantity - ci.quantity == 0, "out_of_stock"),
                        else_=Product.status,
                    ),
                    updated_at=now,
                )
            )
            if res.rowcount != 1:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"'{prod.name}' just sold out or has insufficient stock. Your wallet was not charged.",
                )

        # 7. Create Order & OrderItems
        tx_ref = generate_reference("WLT")
        order = Order(
            order_number=generate_order_number(),
            buyer_id=buyer_id,
            total_kobo=total_kobo,
            payment_method="wallet",
            payment_status="paid",
            order_status="confirmed",
            transaction_reference=tx_ref,
            idempotency_key=clean_idem,
            delivery_note=delivery_note.strip(),
        )
        db.add(order)
        db.flush()

        seller_credits: dict[int, int] = defaultdict(int)
        platform_credit_kobo = 0

        for ci, prod, line_total in validated_lines:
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
                    line_total_kobo=line_total,
                    item_status="confirmed",
                )
            )
            if prod.is_official or prod.seller_profile_id is None:
                platform_credit_kobo += line_total
            else:
                seller_credits[prod.owner_user_id] += line_total

        # 8. Atomically debit buyer wallet & record ledger transaction
        try:
            debit_wallet_atomic(
                db=db,
                wallet_id=buyer_wallet.id,
                amount_kobo=total_kobo,
                transaction_type="purchase_debit",
                description=f"Payment for order {order.order_number}",
                order_id=order.id,
                reference=tx_ref,
            )
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

        # 9. Credit student sellers' wallets
        for seller_uid, credit_kobo in seller_credits.items():
            seller_wallet = db.scalar(
                select(Wallet).where(Wallet.user_id == seller_uid, Wallet.wallet_type == "user")
            )
            if not seller_wallet:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Seller wallet record missing.",
                )
            credit_wallet_atomic(
                db=db,
                wallet_id=seller_wallet.id,
                amount_kobo=credit_kobo,
                transaction_type="seller_credit",
                description=f"Sales revenue from order {order.order_number}",
                order_id=order.id,
                reference=generate_reference("SLR"),
            )

        # 10. Credit Platform Treasury Wallet for official departmental merchandise
        if platform_credit_kobo > 0:
            platform_wallet = get_or_create_platform_wallet(db)
            credit_wallet_atomic(
                db=db,
                wallet_id=platform_wallet.id,
                amount_kobo=platform_credit_kobo,
                transaction_type="platform_credit",
                description=f"Official departmental merchandise revenue from order {order.order_number}",
                order_id=order.id,
                reference=generate_reference("PLT"),
            )

        # 11. Record payment audit record
        db.add(
            PaymentRecord(
                order_id=order.id,
                user_id=buyer_id,
                provider="wallet",
                reference=tx_ref,
                idempotency_key=clean_idem,
                amount_kobo=total_kobo,
                currency="NGN",
                status="success",
                provider_response_json=json.dumps({"method": "virtual_wallet", "order_number": order.order_number}),
                verified_at=now,
            )
        )

        # 12. Clear buyer's cart
        db.execute(delete(CartItem).where(CartItem.cart_id == cart.id))

        return order.id


def cancel_and_refund_order(order_id: int) -> None:
    """
    Atomically cancel an order, restore stock, and reverse wallet transfers
    if the order was paid via virtual wallet.
    """
    with immediate_session() as db:
        order = db.scalar(
            select(Order)
            .options(joinedload(Order.items))
            .where(Order.id == order_id)
        )
        if not order:
            raise HTTPException(status_code=404, detail="Order not found.")
        if order.order_status in ("completed", "cancelled"):
            raise HTTPException(
                status_code=400,
                detail=f"Cannot cancel an order in '{order.order_status}' status.",
            )

        now = datetime.now(timezone.utc)
        # Restore inventory for items whose product still exists
        for item in order.items:
            item.item_status = "cancelled"
            if item.product_id:
                db.execute(
                    update(Product)
                    .where(Product.id == item.product_id)
                    .values(
                        stock_quantity=Product.stock_quantity + item.quantity,
                        status=case(
                            (Product.status == "out_of_stock", "active"),
                            else_=Product.status,
                        ),
                        updated_at=now,
                    )
                )

        if order.payment_status == "paid" and order.payment_method == "wallet":
            buyer_wallet = db.scalar(
                select(Wallet).where(Wallet.user_id == order.buyer_id, Wallet.wallet_type == "user")
            )
            if buyer_wallet:
                credit_wallet_atomic(
                    db=db,
                    wallet_id=buyer_wallet.id,
                    amount_kobo=int(order.total_kobo),
                    transaction_type="refund_credit",
                    description=f"Refund for cancelled order {order.order_number}",
                    order_id=order.id,
                    reference=generate_reference("RFD"),
                )

            # Reverse seller / platform credits where balances permit
            seller_debits: dict[int, int] = defaultdict(int)
            platform_debit = 0
            for item in order.items:
                if item.is_official or item.seller_profile_id is None:
                    platform_debit += int(item.line_total_kobo)
                else:
                    seller_debits[item.seller_user_id] += int(item.line_total_kobo)

            for seller_uid, amt in seller_debits.items():
                sw = db.scalar(select(Wallet).where(Wallet.user_id == seller_uid, Wallet.wallet_type == "user"))
                if sw and int(sw.balance_kobo) >= amt:
                    debit_wallet_atomic(
                        db=db,
                        wallet_id=sw.id,
                        amount_kobo=amt,
                        transaction_type="refund_debit",
                        description=f"Reversal for cancelled order {order.order_number}",
                        order_id=order.id,
                        reference=generate_reference("REV"),
                    )

            if platform_debit > 0:
                pw = get_or_create_platform_wallet(db)
                if int(pw.balance_kobo) >= platform_debit:
                    debit_wallet_atomic(
                        db=db,
                        wallet_id=pw.id,
                        amount_kobo=platform_debit,
                        transaction_type="refund_debit",
                        description=f"Platform reversal for cancelled order {order.order_number}",
                        order_id=order.id,
                        reference=generate_reference("PRV"),
                    )

            order.payment_status = "refunded"

        order.order_status = "cancelled"
        order.updated_at = now
