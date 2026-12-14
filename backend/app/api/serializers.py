"""Shared ORM-to-Pydantic serialization helpers."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Order, Product, User
from app.schemas import (
    CategoryOut,
    OrderItemOut,
    OrderOut,
    ProductImageOut,
    ProductOut,
    SellerProfileOut,
    UserOut,
)


def serialize_user(user: User) -> UserOut:
    balance = int(user.wallet.balance_kobo) if user.wallet else 0
    sp = SellerProfileOut.model_validate(user.seller_profile) if user.seller_profile else None
    return UserOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        role=user.role,
        phone=user.phone,
        department=user.department,
        matric_number=user.matric_number,
        is_active=user.is_active,
        created_at=user.created_at,
        wallet_balance_kobo=balance,
        seller_profile=sp,
    )


def serialize_product(p: Product) -> ProductOut:
    return ProductOut(
        id=p.id,
        sku=p.sku,
        name=p.name,
        slug=p.slug,
        description=p.description,
        price_kobo=int(p.price_kobo),
        stock_quantity=int(p.stock_quantity),
        category_id=p.category_id,
        category_name=p.category.name if p.category else "",
        category_slug=p.category.slug if p.category else "",
        owner_user_id=p.owner_user_id,
        owner_name=p.owner.full_name if p.owner else "Unknown",
        seller_profile_id=p.seller_profile_id,
        store_name=p.seller_profile.store_name if p.seller_profile else ("Plug415 Official" if p.is_official else None),
        is_official=p.is_official,
        is_demo=p.is_demo,
        main_image_url=p.main_image_url,
        status=p.status,
        images=[ProductImageOut.model_validate(img) for img in (p.images or [])],
        created_at=p.created_at,
        updated_at=p.updated_at,
    )


def serialize_order(order: Order, seller_filter_user_id: int | None = None) -> OrderOut:
    items_out = []
    filtered_total = 0
    for item in order.items:
        if seller_filter_user_id is not None and item.seller_user_id != seller_filter_user_id:
            continue
        filtered_total += int(item.line_total_kobo)
        items_out.append(
            OrderItemOut(
                id=item.id,
                product_id=item.product_id,
                seller_user_id=item.seller_user_id,
                seller_name=item.seller.full_name if item.seller else "Unknown",
                store_name=(
                    item.seller_profile.store_name
                    if item.seller_profile
                    else ("Plug415 Official" if item.is_official else None)
                ),
                is_official=item.is_official,
                product_name_snapshot=item.product_name_snapshot,
                product_sku_snapshot=item.product_sku_snapshot,
                product_image_snapshot=item.product_image_snapshot,
                unit_price_kobo=int(item.unit_price_kobo),
                quantity=int(item.quantity),
                line_total_kobo=int(item.line_total_kobo),
                item_status=item.item_status,
            )
        )
    return OrderOut(
        id=order.id,
        order_number=order.order_number,
        buyer_id=order.buyer_id,
        buyer_name=order.buyer.full_name if order.buyer else "Unknown",
        buyer_email=order.buyer.email if order.buyer else "",
        total_kobo=filtered_total if seller_filter_user_id is not None else int(order.total_kobo),
        payment_method=order.payment_method,
        payment_status=order.payment_status,
        order_status=order.order_status,
        transaction_reference=order.transaction_reference,
        delivery_note=order.delivery_note,
        created_at=order.created_at,
        updated_at=order.updated_at,
        items=items_out,
    )


def serialize_categories_with_counts(db: Session, include_inactive: bool = False) -> list[CategoryOut]:
    from app.models import Category

    stmt = select(Category)
    if not include_inactive:
        stmt = stmt.where(Category.is_active.is_(True))
    cats = db.scalars(stmt.order_by(Category.name.asc())).all()

    counts = dict(
        db.execute(
            select(Product.category_id, func.count(Product.id))
            .where(Product.status.in_(["active", "out_of_stock"]))
            .group_by(Product.category_id)
        ).all()
    )
    return [
        CategoryOut(
            id=c.id,
            name=c.name,
            slug=c.slug,
            description=c.description,
            is_active=c.is_active,
            product_count=int(counts.get(c.id, 0)),
        )
        for c in cats
    ]
