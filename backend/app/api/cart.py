"""Server-managed session and user-backed shopping cart routes."""
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import delete, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import (
    create_server_session,
    get_optional_session,
    get_optional_user,
)
from app.database.session import get_db
from app.models import Cart, CartItem, Product, User, UserSession
from app.schemas import CartItemAddRequest, CartItemOut, CartItemUpdateRequest, CartOut

router = APIRouter(prefix="/api/cart", tags=["Cart"])


def _get_or_create_cart(
    db: Session,
    request: Request,
    response: Response,
    user: User | None,
    sess: UserSession | None,
    create_if_missing: bool = True,
) -> Cart | None:
    if user:
        cart = db.scalar(
            select(Cart)
            .options(joinedload(Cart.items).joinedload(CartItem.product).joinedload(Product.seller_profile))
            .where(Cart.user_id == user.id)
        )
        if not cart and create_if_missing:
            cart = Cart(user_id=user.id)
            db.add(cart)
            db.flush()
        return cart

    # Guest session-backed cart
    if not sess:
        if not create_if_missing:
            return None
        sess, _ = create_server_session(db, request, response, user_id=None)

    cart = db.scalar(
        select(Cart)
        .options(joinedload(Cart.items).joinedload(CartItem.product).joinedload(Product.seller_profile))
        .where(Cart.session_token_hash == sess.token_hash)
    )
    if not cart and create_if_missing:
        cart = Cart(session_token_hash=sess.token_hash)
        db.add(cart)
        db.flush()
    return cart


def _serialize_cart(cart: Cart | None, current_user: User | None) -> CartOut:
    if not cart or not cart.items:
        return CartOut(items=[], item_count=0, subtotal_kobo=0, total_kobo=0)

    items_out: list[CartItemOut] = []
    item_count = 0
    subtotal = 0

    for ci in sorted(cart.items, key=lambda x: x.id):
        p = ci.product
        if not p:
            continue
        line_total = int(p.price_kobo) * int(ci.quantity)
        item_count += int(ci.quantity)
        subtotal += line_total
        items_out.append(
            CartItemOut(
                id=ci.id,
                product_id=p.id,
                product_name=p.name,
                product_slug=p.slug,
                product_sku=p.sku,
                main_image_url=p.main_image_url,
                unit_price_kobo=int(p.price_kobo),
                quantity=int(ci.quantity),
                line_total_kobo=line_total,
                stock_quantity=int(p.stock_quantity),
                status=p.status,
                is_official=p.is_official,
                store_name=p.seller_profile.store_name if p.seller_profile else ("Plug415 Official" if p.is_official else None),
                is_own_product=(current_user is not None and p.owner_user_id == current_user.id),
            )
        )

    return CartOut(
        items=items_out,
        item_count=item_count,
        subtotal_kobo=subtotal,
        total_kobo=subtotal,
    )


@router.get("", response_model=CartOut)
def get_cart(
    request: Request,
    response: Response,
    user: User | None = Depends(get_optional_user),
    sess: UserSession | None = Depends(get_optional_session),
    db: Session = Depends(get_db),
):
    cart = _get_or_create_cart(db, request, response, user, sess, create_if_missing=False)
    return _serialize_cart(cart, user)


@router.post("/items", response_model=CartOut)
def add_to_cart(
    payload: CartItemAddRequest,
    request: Request,
    response: Response,
    user: User | None = Depends(get_optional_user),
    sess: UserSession | None = Depends(get_optional_session),
    db: Session = Depends(get_db),
):
    product = db.scalar(select(Product).where(Product.id == payload.product_id))
    if not product or product.status != "active" or product.stock_quantity <= 0:
        raise HTTPException(status_code=400, detail="This product is currently out of stock or unavailable.")
    if user and product.owner_user_id == user.id:
        raise HTTPException(status_code=400, detail="You cannot add your own product to your shopping cart.")

    cart = _get_or_create_cart(db, request, response, user, sess, create_if_missing=True)
    existing = db.scalar(
        select(CartItem).where(CartItem.cart_id == cart.id, CartItem.product_id == product.id)
    )
    new_qty = payload.quantity + (existing.quantity if existing else 0)
    if new_qty > product.stock_quantity:
        raise HTTPException(
            status_code=400,
            detail=f"Only {product.stock_quantity} unit(s) available in stock.",
        )

    if existing:
        existing.quantity = new_qty
    else:
        db.add(CartItem(cart_id=cart.id, product_id=product.id, quantity=payload.quantity))

    db.commit()
    refreshed = db.scalar(
        select(Cart)
        .options(joinedload(Cart.items).joinedload(CartItem.product).joinedload(Product.seller_profile))
        .where(Cart.id == cart.id)
    )
    return _serialize_cart(refreshed, user)


@router.put("/items/{item_id}", response_model=CartOut)
def update_cart_item(
    item_id: int,
    payload: CartItemUpdateRequest,
    request: Request,
    response: Response,
    user: User | None = Depends(get_optional_user),
    sess: UserSession | None = Depends(get_optional_session),
    db: Session = Depends(get_db),
):
    cart = _get_or_create_cart(db, request, response, user, sess, create_if_missing=False)
    if not cart:
        raise HTTPException(status_code=404, detail="Cart not found.")

    item = db.scalar(select(CartItem).where(CartItem.id == item_id, CartItem.cart_id == cart.id))
    if not item:
        raise HTTPException(status_code=404, detail="Cart item not found.")

    if payload.quantity == 0:
        db.delete(item)
    else:
        product = db.scalar(select(Product).where(Product.id == item.product_id))
        if not product or product.status != "active":
            raise HTTPException(status_code=400, detail="Product is no longer available.")
        if payload.quantity > product.stock_quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Only {product.stock_quantity} unit(s) available in stock.",
            )
        item.quantity = payload.quantity

    db.commit()
    refreshed = db.scalar(
        select(Cart)
        .options(joinedload(Cart.items).joinedload(CartItem.product).joinedload(Product.seller_profile))
        .where(Cart.id == cart.id)
    )
    return _serialize_cart(refreshed, user)


@router.delete("/items/{item_id}", response_model=CartOut)
def remove_cart_item(
    item_id: int,
    request: Request,
    response: Response,
    user: User | None = Depends(get_optional_user),
    sess: UserSession | None = Depends(get_optional_session),
    db: Session = Depends(get_db),
):
    cart = _get_or_create_cart(db, request, response, user, sess, create_if_missing=False)
    if not cart:
        return CartOut(items=[], item_count=0, subtotal_kobo=0, total_kobo=0)

    item = db.scalar(select(CartItem).where(CartItem.id == item_id, CartItem.cart_id == cart.id))
    if item:
        db.delete(item)
        db.commit()

    refreshed = db.scalar(
        select(Cart)
        .options(joinedload(Cart.items).joinedload(CartItem.product).joinedload(Product.seller_profile))
        .where(Cart.id == cart.id)
    )
    return _serialize_cart(refreshed, user)


@router.delete("", response_model=CartOut)
def clear_cart(
    request: Request,
    response: Response,
    user: User | None = Depends(get_optional_user),
    sess: UserSession | None = Depends(get_optional_session),
    db: Session = Depends(get_db),
):
    cart = _get_or_create_cart(db, request, response, user, sess, create_if_missing=False)
    if cart:
        db.execute(delete(CartItem).where(CartItem.cart_id == cart.id))
        db.commit()
    return CartOut(items=[], item_count=0, subtotal_kobo=0, total_kobo=0)
