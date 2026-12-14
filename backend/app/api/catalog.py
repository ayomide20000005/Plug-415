"""Public product catalogue and category browsing routes."""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.api.serializers import serialize_categories_with_counts, serialize_product
from app.database.session import get_db
from app.models import Category, Product
from app.schemas import CategoryOut, ProductOut

router = APIRouter(prefix="/api/catalog", tags=["Catalogue"])


@router.get("/categories", response_model=List[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    return serialize_categories_with_counts(db, include_inactive=False)


@router.get("/products", response_model=List[ProductOut])
def list_products(
    q: Optional[str] = Query(default=None, max_length=120),
    category: Optional[str] = Query(default=None, max_length=100),
    official_only: bool = Query(default=False),
    in_stock_only: bool = Query(default=False),
    sort: str = Query(default="newest"),
    db: Session = Depends(get_db),
):
    stmt = (
        select(Product)
        .options(
            joinedload(Product.category),
            joinedload(Product.owner),
            joinedload(Product.seller_profile),
            joinedload(Product.images),
        )
        .where(Product.status.in_(["active", "out_of_stock"]))
    )

    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Product.name.ilike(pattern),
                Product.description.ilike(pattern),
                Product.sku.ilike(pattern),
            )
        )

    if category and category.strip():
        cat = db.scalar(select(Category).where(Category.slug == category.strip().lower()))
        if not cat:
            return []
        stmt = stmt.where(Product.category_id == cat.id)

    if official_only:
        stmt = stmt.where(Product.is_official.is_(True))

    if in_stock_only:
        stmt = stmt.where(Product.status == "active", Product.stock_quantity > 0)

    if sort == "price_asc":
        stmt = stmt.order_by(Product.price_kobo.asc(), Product.id.desc())
    elif sort == "price_desc":
        stmt = stmt.order_by(Product.price_kobo.desc(), Product.id.desc())
    elif sort == "name_asc":
        stmt = stmt.order_by(Product.name.asc())
    else:
        stmt = stmt.order_by(Product.created_at.desc(), Product.id.desc())

    products = db.scalars(stmt).unique().all()
    return [serialize_product(p) for p in products]


@router.get("/products/{identifier}", response_model=ProductOut)
def get_product(identifier: str, db: Session = Depends(get_db)):
    stmt = (
        select(Product)
        .options(
            joinedload(Product.category),
            joinedload(Product.owner),
            joinedload(Product.seller_profile),
            joinedload(Product.images),
        )
    )
    if identifier.isdigit():
        prod = db.scalar(stmt.where(Product.id == int(identifier)))
    else:
        prod = db.scalar(stmt.where(Product.slug == identifier))

    if not prod or prod.status == "archived":
        raise HTTPException(status_code=404, detail="Product not found.")
    return serialize_product(prod)
