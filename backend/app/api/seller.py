"""Student Seller activation, store management, product CRUD, orders, and sales routes."""
import secrets
from typing import List
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import require_seller, require_user
from app.api.serializers import serialize_order, serialize_product, serialize_user
from app.core.security import slugify
from app.core.uploads import save_uploaded_image
from app.database.session import get_db
from app.models import (
    Category,
    Order,
    OrderItem,
    Product,
    ProductImage,
    SellerProfile,
    User,
    Wallet,
    WalletTransaction,
)
from app.schemas import (
    OrderOut,
    OrderStatusUpdateRequest,
    ProductCreateRequest,
    ProductOut,
    ProductUpdateRequest,
    SellerActivateRequest,
    SellerProfileOut,
    SellerProfileUpdateRequest,
    UserOut,
)

router = APIRouter(prefix="/api/seller", tags=["Seller"])

ALLOWED_SELLER_TRANSITIONS = {
    "pending": {"confirmed", "processing"},
    "confirmed": {"processing", "ready_for_collection"},
    "processing": {"ready_for_collection", "completed"},
    "ready_for_collection": {"completed"},
    "completed": set(),
    "cancelled": set(),
}


def _unique_slug(db: Session, model, col, base_text: str) -> str:
    base = slugify(base_text)
    candidate = base
    while db.scalar(select(model).where(col == candidate)):
        candidate = f"{base}-{secrets.token_hex(2)}"
    return candidate


@router.post("/activate", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def activate_seller_account(
    payload: SellerActivateRequest,
    user: User = Depends(require_user),
    db: Session = Depends(get_db),
):
    existing = db.scalar(select(SellerProfile).where(SellerProfile.user_id == user.id))
    if existing:
        raise HTTPException(status_code=400, detail="Seller profile already exists for this account.")

    store_name = payload.store_name.strip()
    dup_name = db.scalar(select(SellerProfile).where(func.lower(SellerProfile.store_name) == store_name.lower()))
    if dup_name:
        raise HTTPException(status_code=409, detail="A campus store with this name already exists.")

    profile = SellerProfile(
        user_id=user.id,
        store_name=store_name,
        store_slug=_unique_slug(db, SellerProfile, SellerProfile.store_slug, store_name),
        store_description=payload.store_description.strip(),
        is_verified=True,
        is_active=True,
    )
    db.add(profile)
    if user.role == "shopper":
        user.role = "seller"
    db.commit()

    refreshed = db.scalar(
        select(User)
        .options(joinedload(User.wallet), joinedload(User.seller_profile))
        .where(User.id == user.id)
    )
    return serialize_user(refreshed)


@router.get("/profile", response_model=SellerProfileOut)
def get_seller_profile(user: User = Depends(require_seller), db: Session = Depends(get_db)):
    profile = db.scalar(select(SellerProfile).where(SellerProfile.user_id == user.id))
    if not profile:
        raise HTTPException(status_code=404, detail="Seller profile not found.")
    return SellerProfileOut.model_validate(profile)


@router.put("/profile", response_model=SellerProfileOut)
def update_seller_profile(
    payload: SellerProfileUpdateRequest,
    user: User = Depends(require_seller),
    db: Session = Depends(get_db),
):
    profile = db.scalar(select(SellerProfile).where(SellerProfile.user_id == user.id))
    if not profile:
        raise HTTPException(status_code=404, detail="Seller profile not found.")

    new_name = payload.store_name.strip()
    dup = db.scalar(
        select(SellerProfile).where(
            func.lower(SellerProfile.store_name) == new_name.lower(),
            SellerProfile.id != profile.id,
        )
    )
    if dup:
        raise HTTPException(status_code=409, detail="Store name is already taken.")

    profile.store_name = new_name
    profile.store_description = payload.store_description.strip()
    db.commit()
    db.refresh(profile)
    return SellerProfileOut.model_validate(profile)


@router.post("/profile/logo", response_model=SellerProfileOut)
async def upload_store_logo(
    file: UploadFile = File(...),
    user: User = Depends(require_seller),
    db: Session = Depends(get_db),
):
    profile = db.scalar(select(SellerProfile).where(SellerProfile.user_id == user.id))
    if not profile:
        raise HTTPException(status_code=404, detail="Seller profile not found.")
    url = await save_uploaded_image(file, subfolder="stores")
    profile.logo_url = url
    db.commit()
    db.refresh(profile)
    return SellerProfileOut.model_validate(profile)


@router.post("/upload-image")
async def upload_product_image(
    file: UploadFile = File(...),
    _user: User = Depends(require_seller),
):
    url = await save_uploaded_image(file, subfolder="products")
    return {"image_url": url}


@router.get("/dashboard")
def get_seller_dashboard(user: User = Depends(require_seller), db: Session = Depends(get_db)):
    total_products = db.scalar(
        select(func.count(Product.id)).where(
            Product.owner_user_id == user.id,
            Product.status != "archived",
        )
    ) or 0
    active_products = db.scalar(
        select(func.count(Product.id)).where(
            Product.owner_user_id == user.id,
            Product.status == "active",
            Product.stock_quantity > 0,
        )
    ) or 0
    low_stock_products = db.scalar(
        select(func.count(Product.id)).where(
            Product.owner_user_id == user.id,
            Product.status != "archived",
            Product.stock_quantity <= 3,
        )
    ) or 0

    revenue_kobo = db.scalar(
        select(func.coalesce(func.sum(OrderItem.line_total_kobo), 0))
        .join(Order, Order.id == OrderItem.order_id)
        .where(
            OrderItem.seller_user_id == user.id,
            Order.payment_status == "paid",
            OrderItem.item_status != "cancelled",
        )
    ) or 0

    units_sold = db.scalar(
        select(func.coalesce(func.sum(OrderItem.quantity), 0))
        .join(Order, Order.id == OrderItem.order_id)
        .where(
            OrderItem.seller_user_id == user.id,
            Order.payment_status == "paid",
            OrderItem.item_status != "cancelled",
        )
    ) or 0

    pending_orders = db.scalar(
        select(func.count(func.distinct(OrderItem.order_id)))
        .where(
            OrderItem.seller_user_id == user.id,
            OrderItem.item_status.in_(["pending", "confirmed", "processing"]),
        )
    ) or 0

    wallet = db.scalar(select(Wallet).where(Wallet.user_id == user.id, Wallet.wallet_type == "user"))

    return {
        "total_products": int(total_products),
        "active_products": int(active_products),
        "low_stock_products": int(low_stock_products),
        "total_revenue_kobo": int(revenue_kobo),
        "units_sold": int(units_sold),
        "pending_orders": int(pending_orders),
        "wallet_balance_kobo": int(wallet.balance_kobo) if wallet else 0,
    }


@router.get("/products", response_model=List[ProductOut])
def list_seller_products(user: User = Depends(require_seller), db: Session = Depends(get_db)):
    products = (
        db.scalars(
            select(Product)
            .options(
                joinedload(Product.category),
                joinedload(Product.owner),
                joinedload(Product.seller_profile),
                joinedload(Product.images),
            )
            .where(Product.owner_user_id == user.id, Product.status != "archived")
            .order_by(Product.created_at.desc(), Product.id.desc())
        )
        .unique()
        .all()
    )
    return [serialize_product(p) for p in products]


@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_seller_product(
    payload: ProductCreateRequest,
    user: User = Depends(require_seller),
    db: Session = Depends(get_db),
):
    cat = db.scalar(select(Category).where(Category.id == payload.category_id, Category.is_active.is_(True)))
    if not cat:
        raise HTTPException(status_code=400, detail="Selected category is invalid or inactive.")

    profile = db.scalar(select(SellerProfile).where(SellerProfile.user_id == user.id))
    price_kobo = int(round(payload.price_naira * 100))
    if price_kobo < 0:
        raise HTTPException(status_code=400, detail="Price cannot be negative.")

    status_val = payload.status if payload.status in ("active", "draft", "out_of_stock") else "active"
    if payload.stock_quantity == 0 and status_val == "active":
        status_val = "out_of_stock"

    sku = f"SLR-{user.id}-{secrets.token_hex(3).upper()}"
    prod = Product(
        sku=sku,
        name=payload.name.strip(),
        slug=_unique_slug(db, Product, Product.slug, payload.name),
        description=payload.description.strip(),
        price_kobo=price_kobo,
        stock_quantity=payload.stock_quantity,
        category_id=cat.id,
        owner_user_id=user.id,
        seller_profile_id=profile.id if profile else None,
        is_official=False,
        is_demo=False,
        main_image_url=payload.main_image_url,
        status=status_val,
    )
    db.add(prod)
    db.flush()

    all_urls = []
    if payload.main_image_url:
        all_urls.append(payload.main_image_url)
    for u in payload.additional_image_urls:
        if u and u not in all_urls:
            all_urls.append(u)

    for idx, url in enumerate(all_urls):
        db.add(
            ProductImage(
                product_id=prod.id,
                image_url=url,
                alt_text=prod.name,
                sort_order=idx,
                is_primary=(idx == 0),
            )
        )

    db.commit()
    fresh = db.scalar(
        select(Product)
        .options(
            joinedload(Product.category),
            joinedload(Product.owner),
            joinedload(Product.seller_profile),
            joinedload(Product.images),
        )
        .where(Product.id == prod.id)
    )
    return serialize_product(fresh)


@router.put("/products/{product_id}", response_model=ProductOut)
def update_seller_product(
    product_id: int,
    payload: ProductUpdateRequest,
    user: User = Depends(require_seller),
    db: Session = Depends(get_db),
):
    prod = db.scalar(
        select(Product)
        .options(joinedload(Product.images))
        .where(Product.id == product_id)
    )
    if not prod or prod.status == "archived":
        raise HTTPException(status_code=404, detail="Product not found.")
    if prod.owner_user_id != user.id:
        raise HTTPException(status_code=403, detail="You can only edit your own product listings.")

    if payload.name is not None:
        prod.name = payload.name.strip()
    if payload.description is not None:
        prod.description = payload.description.strip()
    if payload.price_naira is not None:
        prod.price_kobo = int(round(payload.price_naira * 100))
    if payload.stock_quantity is not None:
        prod.stock_quantity = payload.stock_quantity
        if prod.stock_quantity == 0 and prod.status == "active":
            prod.status = "out_of_stock"
        elif prod.stock_quantity > 0 and prod.status == "out_of_stock":
            prod.status = "active"
    if payload.category_id is not None:
        cat = db.scalar(select(Category).where(Category.id == payload.category_id))
        if not cat:
            raise HTTPException(status_code=400, detail="Category not found.")
        prod.category_id = cat.id
    if payload.status is not None:
        if payload.status not in ("active", "draft", "out_of_stock"):
            raise HTTPException(status_code=400, detail="Invalid product status.")
        prod.status = payload.status
    if payload.main_image_url is not None:
        prod.main_image_url = payload.main_image_url

    if payload.main_image_url is not None or payload.additional_image_urls is not None:
        urls = []
        if prod.main_image_url:
            urls.append(prod.main_image_url)
        for u in (payload.additional_image_urls or []):
            if u and u not in urls:
                urls.append(u)
        prod.images.clear()
        db.flush()
        for idx, url in enumerate(urls):
            db.add(
                ProductImage(
                    product_id=prod.id,
                    image_url=url,
                    alt_text=prod.name,
                    sort_order=idx,
                    is_primary=(idx == 0),
                )
            )

    db.commit()
    fresh = db.scalar(
        select(Product)
        .options(
            joinedload(Product.category),
            joinedload(Product.owner),
            joinedload(Product.seller_profile),
            joinedload(Product.images),
        )
        .where(Product.id == prod.id)
    )
    return serialize_product(fresh)


@router.delete("/products/{product_id}")
def delete_seller_product(
    product_id: int,
    user: User = Depends(require_seller),
    db: Session = Depends(get_db),
):
    prod = db.scalar(select(Product).where(Product.id == product_id))
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found.")
    if prod.owner_user_id != user.id:
        raise HTTPException(status_code=403, detail="You can only delete your own product listings.")

    has_orders = db.scalar(select(func.count(OrderItem.id)).where(OrderItem.product_id == prod.id)) or 0
    if has_orders > 0:
        # Preserve order references by archiving
        prod.status = "archived"
        prod.stock_quantity = 0
        db.commit()
        return {"message": "Product has existing order history and has been archived."}

    db.delete(prod)
    db.commit()
    return {"message": "Product deleted successfully."}


@router.get("/orders", response_model=List[OrderOut])
def list_seller_orders(user: User = Depends(require_seller), db: Session = Depends(get_db)):
    order_ids = db.scalars(
        select(OrderItem.order_id)
        .where(OrderItem.seller_user_id == user.id)
        .distinct()
    ).all()
    if not order_ids:
        return []

    orders = (
        db.scalars(
            select(Order)
            .options(
                joinedload(Order.buyer),
                joinedload(Order.items).joinedload(OrderItem.seller),
                joinedload(Order.items).joinedload(OrderItem.seller_profile),
            )
            .where(Order.id.in_(order_ids))
            .order_by(Order.created_at.desc(), Order.id.desc())
        )
        .unique()
        .all()
    )
    # Filter each order's items strictly to this seller
    return [serialize_order(o, seller_filter_user_id=user.id) for o in orders]


@router.patch("/orders/{order_id}/items/{item_id}/status")
def update_seller_order_item_status(
    order_id: int,
    item_id: int,
    payload: OrderStatusUpdateRequest,
    user: User = Depends(require_seller),
    db: Session = Depends(get_db),
):
    item = db.scalar(
        select(OrderItem).where(
            OrderItem.id == item_id,
            OrderItem.order_id == order_id,
            OrderItem.seller_user_id == user.id,
        )
    )
    if not item:
        raise HTTPException(status_code=404, detail="Order item not found for your store.")

    allowed = ALLOWED_SELLER_TRANSITIONS.get(item.item_status, set())
    if payload.status not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot transition item from '{item.item_status}' to '{payload.status}'.",
        )

    item.item_status = payload.status
    db.flush()

    # Sync parent order status when all items share the same progression
    order = db.scalar(select(Order).options(joinedload(Order.items)).where(Order.id == order_id))
    if order:
        statuses = {i.item_status for i in order.items}
        if len(statuses) == 1:
            order.order_status = next(iter(statuses))
        elif "processing" in statuses and order.order_status == "confirmed":
            order.order_status = "processing"
        elif statuses == {"ready_for_collection", "completed"}:
            order.order_status = "ready_for_collection"

    db.commit()
    return {"message": "Order item status updated.", "status": item.item_status}


@router.get("/sales")
def get_seller_sales_history(user: User = Depends(require_seller), db: Session = Depends(get_db)):
    items = (
        db.scalars(
            select(OrderItem)
            .options(joinedload(OrderItem.order).joinedload(Order.buyer))
            .where(OrderItem.seller_user_id == user.id)
            .order_by(OrderItem.created_at.desc(), OrderItem.id.desc())
            .limit(200)
        )
        .unique()
        .all()
    )

    wallet = db.scalar(select(Wallet).where(Wallet.user_id == user.id, Wallet.wallet_type == "user"))
    credits = []
    if wallet:
        txs = db.scalars(
            select(WalletTransaction)
            .where(
                WalletTransaction.wallet_id == wallet.id,
                WalletTransaction.transaction_type.in_(["seller_credit", "refund_debit"]),
            )
            .order_by(WalletTransaction.id.desc())
            .limit(100)
        ).all()
        credits = [
            {
                "id": t.id,
                "reference": t.reference,
                "transaction_type": t.transaction_type,
                "amount_kobo": int(t.amount_kobo),
                "status": t.status,
                "description": t.description,
                "created_at": t.created_at,
            }
            for t in txs
        ]

    return {
        "sales": [
            {
                "id": it.id,
                "order_id": it.order_id,
                "order_number": it.order.order_number if it.order else "",
                "buyer_name": it.order.buyer.full_name if (it.order and it.order.buyer) else "",
                "product_name": it.product_name_snapshot,
                "quantity": it.quantity,
                "unit_price_kobo": int(it.unit_price_kobo),
                "line_total_kobo": int(it.line_total_kobo),
                "item_status": it.item_status,
                "payment_status": it.order.payment_status if it.order else "",
                "created_at": it.created_at,
            }
            for it in items
        ],
        "wallet_credits": credits,
    }
