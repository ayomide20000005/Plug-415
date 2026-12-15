"""Platform Administrator routes with backend RBAC enforcement and audit logging."""
import secrets
from typing import List
from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import require_admin
from app.api.serializers import (
    serialize_categories_with_counts,
    serialize_order,
    serialize_product,
    serialize_user,
)
from app.core.security import slugify
from app.core.uploads import save_uploaded_image
from app.database.session import get_db
from app.models import (
    AdminActivityLog,
    Category,
    Order,
    OrderItem,
    PaymentRecord,
    Product,
    ProductImage,
    SellerProfile,
    User,
    Wallet,
    WalletTransaction,
)
from app.schemas import (
    AdminSellerStatusRequest,
    AdminUserStatusRequest,
    CategoryCreateRequest,
    CategoryOut,
    CategoryUpdateRequest,
    OrderOut,
    OrderStatusUpdateRequest,
    ProductCreateRequest,
    ProductOut,
    ProductUpdateRequest,
    UserOut,
)
from app.services.audit_service import log_admin_action
from app.services.checkout_service import cancel_and_refund_order

router = APIRouter(prefix="/api/admin", tags=["Administrator"])

ALLOWED_ADMIN_ORDER_TRANSITIONS = {
    "pending": {"confirmed", "processing", "cancelled"},
    "confirmed": {"processing", "ready_for_collection", "completed", "cancelled"},
    "processing": {"ready_for_collection", "completed", "cancelled"},
    "ready_for_collection": {"completed", "cancelled"},
    "completed": set(),
    "cancelled": set(),
}


def _unique_slug(db: Session, model, col, base_text: str) -> str:
    base = slugify(base_text)
    candidate = base
    while db.scalar(select(model).where(col == candidate)):
        candidate = f"{base}-{secrets.token_hex(2)}"
    return candidate


@router.get("/dashboard")
def get_admin_dashboard(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    total_users = db.scalar(select(func.count(User.id))) or 0
    total_sellers = db.scalar(select(func.count(SellerProfile.id))) or 0
    total_products = db.scalar(select(func.count(Product.id)).where(Product.status != "archived")) or 0
    official_products = db.scalar(
        select(func.count(Product.id)).where(Product.is_official.is_(True), Product.status != "archived")
    ) or 0
    low_stock_count = db.scalar(
        select(func.count(Product.id)).where(Product.status != "archived", Product.stock_quantity <= 3)
    ) or 0
    total_orders = db.scalar(select(func.count(Order.id))) or 0
    gmv_kobo = db.scalar(
        select(func.coalesce(func.sum(Order.total_kobo), 0)).where(Order.payment_status == "paid")
    ) or 0
    platform_wallet = db.scalar(select(Wallet).where(Wallet.wallet_type == "platform"))
    total_user_wallets_kobo = db.scalar(
        select(func.coalesce(func.sum(Wallet.balance_kobo), 0)).where(Wallet.wallet_type == "user")
    ) or 0

    recent_orders = (
        db.scalars(
            select(Order)
            .options(
                joinedload(Order.buyer),
                joinedload(Order.items).joinedload(OrderItem.seller),
                joinedload(Order.items).joinedload(OrderItem.seller_profile),
            )
            .order_by(Order.created_at.desc(), Order.id.desc())
            .limit(8)
        )
        .unique()
        .all()
    )

    return {
        "total_users": int(total_users),
        "total_sellers": int(total_sellers),
        "total_products": int(total_products),
        "official_products": int(official_products),
        "low_stock_count": int(low_stock_count),
        "total_orders": int(total_orders),
        "gmv_kobo": int(gmv_kobo),
        "platform_revenue_kobo": int(platform_wallet.balance_kobo) if platform_wallet else 0,
        "total_user_wallets_kobo": int(total_user_wallets_kobo),
        "recent_orders": [serialize_order(o) for o in recent_orders],
    }


# ---------- Users ----------

@router.get("/users", response_model=List[UserOut])
def list_users(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    users = (
        db.scalars(
            select(User)
            .options(joinedload(User.wallet), joinedload(User.seller_profile))
            .order_by(User.created_at.desc(), User.id.desc())
        )
        .unique()
        .all()
    )
    return [serialize_user(u) for u in users]


@router.patch("/users/{user_id}/status", response_model=UserOut)
def toggle_user_status(
    user_id: int,
    payload: AdminUserStatusRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own administrator account.")

    target = db.scalar(
        select(User)
        .options(joinedload(User.wallet), joinedload(User.seller_profile))
        .where(User.id == user_id)
    )
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")

    target.is_active = payload.is_active
    log_admin_action(
        db,
        admin.id,
        "user_status_updated",
        "user",
        target.id,
        {"email": target.email, "is_active": payload.is_active},
        request.client.host if request.client else None,
    )
    db.commit()
    return serialize_user(target)


# ---------- Sellers ----------

@router.get("/sellers")
def list_sellers(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    profiles = (
        db.scalars(
            select(SellerProfile)
            .options(joinedload(SellerProfile.user).joinedload(User.wallet))
            .order_by(SellerProfile.created_at.desc())
        )
        .unique()
        .all()
    )
    out = []
    for sp in profiles:
        prod_count = db.scalar(
            select(func.count(Product.id)).where(
                Product.seller_profile_id == sp.id, Product.status != "archived"
            )
        ) or 0
        sales_kobo = db.scalar(
            select(func.coalesce(func.sum(OrderItem.line_total_kobo), 0))
            .join(Order, Order.id == OrderItem.order_id)
            .where(OrderItem.seller_profile_id == sp.id, Order.payment_status == "paid")
        ) or 0
        out.append(
            {
                "id": sp.id,
                "user_id": sp.user_id,
                "owner_name": sp.user.full_name if sp.user else "",
                "owner_email": sp.user.email if sp.user else "",
                "store_name": sp.store_name,
                "store_slug": sp.store_slug,
                "store_description": sp.store_description,
                "logo_url": sp.logo_url,
                "is_verified": sp.is_verified,
                "is_active": sp.is_active,
                "product_count": int(prod_count),
                "total_sales_kobo": int(sales_kobo),
                "wallet_balance_kobo": int(sp.user.wallet.balance_kobo) if (sp.user and sp.user.wallet) else 0,
                "created_at": sp.created_at,
            }
        )
    return out


@router.patch("/sellers/{seller_id}")
def update_seller_status(
    seller_id: int,
    payload: AdminSellerStatusRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    sp = db.scalar(select(SellerProfile).where(SellerProfile.id == seller_id))
    if not sp:
        raise HTTPException(status_code=404, detail="Seller profile not found.")
    if payload.is_active is not None:
        sp.is_active = payload.is_active
    if payload.is_verified is not None:
        sp.is_verified = payload.is_verified

    log_admin_action(
        db,
        admin.id,
        "seller_updated",
        "seller_profile",
        sp.id,
        {"store_name": sp.store_name, "is_active": sp.is_active, "is_verified": sp.is_verified},
        request.client.host if request.client else None,
    )
    db.commit()
    return {"message": "Seller updated.", "is_active": sp.is_active, "is_verified": sp.is_verified}


# ---------- Categories ----------

@router.get("/categories", response_model=List[CategoryOut])
def admin_list_categories(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    return serialize_categories_with_counts(db, include_inactive=True)


@router.post("/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def admin_create_category(
    payload: CategoryCreateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    name = payload.name.strip()
    dup = db.scalar(select(Category).where(func.lower(Category.name) == name.lower()))
    if dup:
        raise HTTPException(status_code=409, detail="Category name already exists.")

    cat = Category(
        name=name,
        slug=_unique_slug(db, Category, Category.slug, name),
        description=payload.description.strip(),
        is_active=payload.is_active,
    )
    db.add(cat)
    db.flush()
    log_admin_action(
        db,
        admin.id,
        "category_created",
        "category",
        cat.id,
        {"name": cat.name},
        request.client.host if request.client else None,
    )
    db.commit()
    return CategoryOut(
        id=cat.id,
        name=cat.name,
        slug=cat.slug,
        description=cat.description,
        is_active=cat.is_active,
        product_count=0,
    )


@router.put("/categories/{category_id}", response_model=CategoryOut)
def admin_update_category(
    category_id: int,
    payload: CategoryUpdateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    cat = db.scalar(select(Category).where(Category.id == category_id))
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found.")

    if payload.name is not None:
        cat.name = payload.name.strip()
    if payload.description is not None:
        cat.description = payload.description.strip()
    if payload.is_active is not None:
        cat.is_active = payload.is_active

    log_admin_action(
        db,
        admin.id,
        "category_updated",
        "category",
        cat.id,
        {"name": cat.name, "is_active": cat.is_active},
        request.client.host if request.client else None,
    )
    db.commit()
    count = db.scalar(select(func.count(Product.id)).where(Product.category_id == cat.id)) or 0
    return CategoryOut(
        id=cat.id,
        name=cat.name,
        slug=cat.slug,
        description=cat.description,
        is_active=cat.is_active,
        product_count=int(count),
    )


@router.delete("/categories/{category_id}")
def admin_delete_category(
    category_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    cat = db.scalar(select(Category).where(Category.id == category_id))
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found.")
    prod_count = db.scalar(select(func.count(Product.id)).where(Product.category_id == cat.id)) or 0
    if prod_count > 0:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete category that still contains products. Deactivate it or reassign products first.",
        )

    name = cat.name
    db.delete(cat)
    log_admin_action(
        db,
        admin.id,
        "category_deleted",
        "category",
        category_id,
        {"name": name},
        request.client.host if request.client else None,
    )
    db.commit()
    return {"message": "Category deleted."}


# ---------- Products ----------

@router.post("/upload-image")
async def admin_upload_image(
    file: UploadFile = File(...),
    _admin: User = Depends(require_admin),
):
    url = await save_uploaded_image(file, subfolder="products")
    return {"image_url": url}


@router.get("/products", response_model=List[ProductOut])
def admin_list_products(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    products = (
        db.scalars(
            select(Product)
            .options(
                joinedload(Product.category),
                joinedload(Product.owner),
                joinedload(Product.seller_profile),
                joinedload(Product.images),
            )
            .order_by(Product.created_at.desc(), Product.id.desc())
        )
        .unique()
        .all()
    )
    return [serialize_product(p) for p in products]


@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def admin_create_official_product(
    payload: ProductCreateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    cat = db.scalar(select(Category).where(Category.id == payload.category_id))
    if not cat:
        raise HTTPException(status_code=400, detail="Category not found.")

    price_kobo = int(round(payload.price_naira * 100))
    status_val = payload.status if payload.status in ("active", "draft", "out_of_stock") else "active"
    if payload.stock_quantity == 0 and status_val == "active":
        status_val = "out_of_stock"

    prod = Product(
        sku=f"OFF-{secrets.token_hex(4).upper()}",
        name=payload.name.strip(),
        slug=_unique_slug(db, Product, Product.slug, payload.name),
        description=payload.description.strip(),
        price_kobo=price_kobo,
        stock_quantity=payload.stock_quantity,
        category_id=cat.id,
        owner_user_id=admin.id,
        seller_profile_id=None,
        is_official=True,
        is_demo=False,
        main_image_url=payload.main_image_url,
        status=status_val,
    )
    db.add(prod)
    db.flush()

    urls = []
    if payload.main_image_url:
        urls.append(payload.main_image_url)
    for u in payload.additional_image_urls:
        if u and u not in urls:
            urls.append(u)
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

    log_admin_action(
        db,
        admin.id,
        "official_product_created",
        "product",
        prod.id,
        {"name": prod.name, "sku": prod.sku, "price_kobo": price_kobo, "stock": prod.stock_quantity},
        request.client.host if request.client else None,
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
def admin_update_product(
    product_id: int,
    payload: ProductUpdateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    prod = db.scalar(select(Product).options(joinedload(Product.images)).where(Product.id == product_id))
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found.")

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
        prod.category_id = payload.category_id
    if payload.status is not None:
        if payload.status not in ("active", "draft", "out_of_stock", "archived"):
            raise HTTPException(status_code=400, detail="Invalid status.")
        prod.status = payload.status
    if payload.main_image_url is not None:
        prod.main_image_url = payload.main_image_url or None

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

    log_admin_action(
        db,
        admin.id,
        "product_updated",
        "product",
        prod.id,
        {
            "name": prod.name,
            "price_kobo": int(prod.price_kobo),
            "stock": prod.stock_quantity,
            "status": prod.status,
        },
        request.client.host if request.client else None,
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
def admin_delete_product(
    product_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    prod = db.scalar(select(Product).where(Product.id == product_id))
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found.")

    has_orders = db.scalar(select(func.count(OrderItem.id)).where(OrderItem.product_id == prod.id)) or 0
    name = prod.name
    if has_orders > 0:
        prod.status = "archived"
        prod.stock_quantity = 0
        action = "product_archived"
    else:
        db.delete(prod)
        action = "product_deleted"

    log_admin_action(
        db,
        admin.id,
        action,
        "product",
        product_id,
        {"name": name},
        request.client.host if request.client else None,
    )
    db.commit()
    return {"message": f"Product {action.replace('product_', '')}."}


# ---------- Orders ----------

@router.get("/orders", response_model=List[OrderOut])
def admin_list_orders(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    orders = (
        db.scalars(
            select(Order)
            .options(
                joinedload(Order.buyer),
                joinedload(Order.items).joinedload(OrderItem.seller),
                joinedload(Order.items).joinedload(OrderItem.seller_profile),
            )
            .order_by(Order.created_at.desc(), Order.id.desc())
        )
        .unique()
        .all()
    )
    return [serialize_order(o) for o in orders]


@router.patch("/orders/{order_id}/status", response_model=OrderOut)
def admin_update_order_status(
    order_id: int,
    payload: OrderStatusUpdateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    order = db.scalar(select(Order).options(joinedload(Order.items)).where(Order.id == order_id))
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    allowed = ALLOWED_ADMIN_ORDER_TRANSITIONS.get(order.order_status, set())
    if payload.status not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot transition order from '{order.order_status}' to '{payload.status}'.",
        )

    if payload.status == "cancelled":
        cancel_and_refund_order(order_id)
    else:
        order.order_status = payload.status
        for item in order.items:
            if item.item_status != "cancelled":
                item.item_status = payload.status
        db.commit()

    log_admin_action(
        db,
        admin.id,
        "order_status_updated",
        "order",
        order_id,
        {"new_status": payload.status},
        request.client.host if request.client else None,
    )
    db.commit()

    refreshed = db.scalar(
        select(Order)
        .options(
            joinedload(Order.buyer),
            joinedload(Order.items).joinedload(OrderItem.seller),
            joinedload(Order.items).joinedload(OrderItem.seller_profile),
        )
        .where(Order.id == order_id)
    )
    return serialize_order(refreshed)


# ---------- Wallets, Transactions & Activity Logs ----------

@router.get("/wallets")
def admin_list_wallets(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    wallets = (
        db.scalars(
            select(Wallet)
            .options(joinedload(Wallet.user))
            .order_by(Wallet.wallet_type.asc(), Wallet.id.asc())
        )
        .unique()
        .all()
    )
    return [
        {
            "id": w.id,
            "wallet_type": w.wallet_type,
            "user_id": w.user_id,
            "owner_name": w.user.full_name if w.user else "Plug415 Platform Treasury",
            "owner_email": w.user.email if w.user else "platform@plug415.local",
            "role": w.user.role if w.user else "platform",
            "balance_kobo": int(w.balance_kobo),
            "currency": w.currency,
            "updated_at": w.updated_at,
        }
        for w in wallets
    ]


@router.get("/transactions")
def admin_list_transactions(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    txs = (
        db.scalars(
            select(WalletTransaction)
            .options(joinedload(WalletTransaction.wallet).joinedload(Wallet.user))
            .order_by(WalletTransaction.id.desc())
            .limit(300)
        )
        .unique()
        .all()
    )
    payments = (
        db.scalars(
            select(PaymentRecord)
            .options(joinedload(PaymentRecord.user))
            .order_by(PaymentRecord.id.desc())
            .limit(200)
        )
        .unique()
        .all()
    )
    return {
        "wallet_transactions": [
            {
                "id": t.id,
                "reference": t.reference,
                "wallet_id": t.wallet_id,
                "wallet_owner": (
                    t.wallet.user.full_name
                    if (t.wallet and t.wallet.user)
                    else "Plug415 Platform Treasury"
                ),
                "transaction_type": t.transaction_type,
                "amount_kobo": int(t.amount_kobo),
                "balance_before_kobo": int(t.balance_before_kobo),
                "balance_after_kobo": int(t.balance_after_kobo),
                "status": t.status,
                "order_id": t.order_id,
                "description": t.description,
                "created_at": t.created_at,
            }
            for t in txs
        ],
        "payment_records": [
            {
                "id": p.id,
                "order_id": p.order_id,
                "user_name": p.user.full_name if p.user else "",
                "provider": p.provider,
                "reference": p.reference,
                "amount_kobo": int(p.amount_kobo),
                "currency": p.currency,
                "status": p.status,
                "verified_at": p.verified_at,
                "created_at": p.created_at,
            }
            for p in payments
        ],
    }


@router.get("/activity-logs")
def admin_activity_logs(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    logs = (
        db.scalars(
            select(AdminActivityLog)
            .options(joinedload(AdminActivityLog.admin))
            .order_by(AdminActivityLog.id.desc())
            .limit(200)
        )
        .unique()
        .all()
    )
    return [
        {
            "id": l.id,
            "admin_name": l.admin.full_name if l.admin else "",
            "admin_email": l.admin.email if l.admin else "",
            "action": l.action,
            "target_type": l.target_type,
            "target_id": l.target_id,
            "details_json": l.details_json,
            "ip_address": l.ip_address,
            "created_at": l.created_at,
        }
        for l in logs
    ]
