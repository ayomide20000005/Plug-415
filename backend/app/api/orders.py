"""Buyer order history and order detail routes."""
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import require_user
from app.api.serializers import serialize_order
from app.database.session import get_db
from app.models import Order, OrderItem, User
from app.schemas import OrderOut

router = APIRouter(prefix="/api/orders", tags=["Orders"])


@router.get("", response_model=List[OrderOut])
def list_my_orders(user: User = Depends(require_user), db: Session = Depends(get_db)):
    orders = (
        db.scalars(
            select(Order)
            .options(
                joinedload(Order.buyer),
                joinedload(Order.items).joinedload(OrderItem.seller),
                joinedload(Order.items).joinedload(OrderItem.seller_profile),
            )
            .where(Order.buyer_id == user.id)
            .order_by(Order.created_at.desc(), Order.id.desc())
        )
        .unique()
        .all()
    )
    return [serialize_order(o) for o in orders]


@router.get("/{order_id}", response_model=OrderOut)
def get_my_order(order_id: int, user: User = Depends(require_user), db: Session = Depends(get_db)):
    order = db.scalar(
        select(Order)
        .options(
            joinedload(Order.buyer),
            joinedload(Order.items).joinedload(OrderItem.seller),
            joinedload(Order.items).joinedload(OrderItem.seller_profile),
        )
        .where(Order.id == order_id)
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    if order.buyer_id != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="You do not have permission to view this order.")
    return serialize_order(order)
