"""Database initialization, platform wallet bootstrap, and optional demo seeding."""
from pathlib import Path
from PIL import Image, ImageDraw
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import generate_reference, hash_password, slugify
from app.core.uploads import ensure_upload_dirs
from app.database.base import Base
from app.database.session import SessionLocal, engine
from app.models import (
    Category,
    Product,
    ProductImage,
    User,
    Wallet,
    WalletTransaction,
)

DEFAULT_CATEGORIES = [
    ("Apparel & Hoodies", "Campus hoodies, varsity jackets, sweatshirts, and knitwear."),
    ("Departmental Tees", "Official departmental t-shirts, polos, and event jerseys."),
    ("Caps & Headwear", "Snapbacks, bucket hats, beanies, and campus headwear."),
    ("Bags & Totes", "Canvas tote bags, laptop backpacks, and drawstring pouches."),
    ("Tech & Accessories", "Laptop sleeves, lanyards, stickers, and desk accessories."),
    ("Stationery & Prints", "Notebooks, sketchpads, planners, and departmental prints."),
]

DEMO_PRODUCTS = [
    {
        "sku": "DEMO-CSC-HOOD-001",
        "name": "CSC 415 Signature Hoodie (Demo)",
        "category": "Apparel & Hoodies",
        "price_kobo": 1850000,  # NGN 18,500
        "stock_quantity": 12,
        "description": "Heavyweight 380gsm brushed cotton hoodie with embroidered CSC 415 emblem. Demo departmental item manageable by administrators.",
        "palette": ("#0F172A", "#38BDF8", "CSC 415", "SIGNATURE HOODIE"),
        "filename": "demo-hoodie.png",
    },
    {
        "sku": "DEMO-CSC-VARS-002",
        "name": "Limited Varsity Jacket - Last Unit (Demo)",
        "category": "Apparel & Hoodies",
        "price_kobo": 2400000,  # NGN 24,000
        "stock_quantity": 1,
        "description": "Limited edition campus varsity jacket with chenille chest patch. Seeded with 1 unit in stock for concurrent checkout testing.",
        "palette": ("#1E1B4B", "#F59E0B", "LIMITED", "VARSITY JACKET"),
        "filename": "demo-varsity.png",
    },
    {
        "sku": "DEMO-DEP-POLO-003",
        "name": "Departmental Classic Polo (Demo)",
        "category": "Departmental Tees",
        "price_kobo": 950000,  # NGN 9,500
        "stock_quantity": 25,
        "description": "Breathable pique cotton polo tailored for lectures, labs, and departmental events. Demo item manageable by administrators.",
        "palette": ("#064E3B", "#34D399", "DEPT POLO", "CLASSIC FIT"),
        "filename": "demo-polo.png",
    },
    {
        "sku": "DEMO-CAP-SNAP-004",
        "name": "Plug415 Structured Cap (Demo)",
        "category": "Caps & Headwear",
        "price_kobo": 550000,  # NGN 5,500
        "stock_quantity": 18,
        "description": "Six-panel structured cotton twill cap with woven Plug415 front badge and adjustable brass buckle.",
        "palette": ("#312E81", "#A5B4FC", "PLUG 415", "STRUCTURED CAP"),
        "filename": "demo-cap.png",
    },
    {
        "sku": "DEMO-BAG-TOTE-005",
        "name": "Heavy Canvas Campus Tote (Demo)",
        "category": "Bags & Totes",
        "price_kobo": 650000,  # NGN 6,500
        "stock_quantity": 20,
        "description": "Reinforced 14oz natural canvas tote sized for a 15-inch laptop, textbooks, and chargers.",
        "palette": ("#7C2D12", "#FDBA74", "CANVAS", "CAMPUS TOTE"),
        "filename": "demo-tote.png",
    },
    {
        "sku": "DEMO-TECH-SLV-006",
        "name": "Padded 15-Inch Laptop Sleeve (Demo)",
        "category": "Tech & Accessories",
        "price_kobo": 1100000,  # NGN 11,000
        "stock_quantity": 10,
        "description": "Water-resistant neoprene laptop sleeve with soft fleece lining and front accessory zip pocket.",
        "palette": ("#1F2937", "#60A5FA", "TECH GEAR", "LAPTOP SLEEVE"),
        "filename": "demo-sleeve.png",
    },
]


def _generate_seed_image(dest: Path, bg_hex: str, accent_hex: str, top_text: str, sub_text: str) -> None:
    if dest.exists():
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    w, h = 800, 800
    img = Image.new("RGB", (w, h), bg_hex)
    draw = ImageDraw.Draw(img)

    # Geometric campus merch badge illustration
    draw.rectangle([48, 48, w - 48, h - 48], outline=accent_hex, width=6)
    draw.rounded_rectangle([140, 170, w - 140, 560], radius=36, fill=accent_hex)
    draw.rounded_rectangle([168, 198, w - 168, 532], radius=24, fill=bg_hex)

    # Centered geometric emblem
    draw.ellipse([325, 255, 475, 405], outline=accent_hex, width=8)
    draw.rectangle([370, 300, 430, 360], fill=accent_hex)

    # Clean labels using Pillow's default font scaled via text placement
    draw.text((200, 445), top_text, fill="#FFFFFF")
    draw.text((200, 485), sub_text, fill=accent_hex)
    draw.text((200, 620), "PLUG415 CAMPUS MERCHANDISE", fill="#E2E8F0")
    draw.text((200, 655), "OFFLINE LAN DEMO ASSET", fill=accent_hex)

    img.save(dest, format="PNG", optimize=True)


def ensure_platform_wallet(db: Session) -> Wallet:
    wallet = db.scalar(select(Wallet).where(Wallet.wallet_type == "platform"))
    if not wallet:
        wallet = Wallet(user_id=None, wallet_type="platform", balance_kobo=0, currency="NGN")
        db.add(wallet)
        db.flush()
    return wallet


def seed_categories(db: Session) -> dict[str, Category]:
    result: dict[str, Category] = {}
    for name, desc in DEFAULT_CATEGORIES:
        slug = slugify(name)
        cat = db.scalar(select(Category).where(Category.slug == slug))
        if not cat:
            cat = Category(name=name, slug=slug, description=desc, is_active=True)
            db.add(cat)
            db.flush()
        result[name] = cat
    return result


def seed_demo_products(db: Session, admin_user: User) -> int:
    existing_count = db.query(Product).count()
    if existing_count > 0:
        return 0

    cats = seed_categories(db)
    seed_dir = settings.upload_path / "seed"
    created = 0
    for item in DEMO_PRODUCTS:
        img_path = seed_dir / item["filename"]
        bg, accent, t1, t2 = item["palette"]
        _generate_seed_image(img_path, bg, accent, t1, t2)
        img_url = f"/uploads/seed/{item['filename']}"

        cat = cats[item["category"]]
        prod = Product(
            sku=item["sku"],
            name=item["name"],
            slug=slugify(item["name"]),
            description=item["description"],
            price_kobo=item["price_kobo"],
            stock_quantity=item["stock_quantity"],
            category_id=cat.id,
            owner_user_id=admin_user.id,
            seller_profile_id=None,
            is_official=True,
            is_demo=True,
            main_image_url=img_url,
            status="active",
        )
        db.add(prod)
        db.flush()
        db.add(
            ProductImage(
                product_id=prod.id,
                image_url=img_url,
                alt_text=item["name"],
                sort_order=0,
                is_primary=True,
            )
        )
        created += 1
    return created


def bootstrap_admin_from_env(db: Session) -> User | None:
    email = settings.ADMIN_BOOTSTRAP_EMAIL.strip().lower()
    password = settings.ADMIN_BOOTSTRAP_PASSWORD.strip()
    name = settings.ADMIN_BOOTSTRAP_NAME.strip() or "Platform Administrator"
    if not email or not password:
        return None

    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        return existing

    admin = User(
        full_name=name,
        email=email,
        password_hash=hash_password(password),
        role="admin",
        is_active=True,
    )
    db.add(admin)
    db.flush()

    wallet = Wallet(
        user_id=admin.id,
        wallet_type="user",
        balance_kobo=settings.initial_wallet_kobo,
        currency="NGN",
    )
    db.add(wallet)
    db.flush()
    db.add(
        WalletTransaction(
            wallet_id=wallet.id,
            reference=generate_reference("INIT"),
            transaction_type="initial_credit",
            amount_kobo=settings.initial_wallet_kobo,
            balance_before_kobo=0,
            balance_after_kobo=settings.initial_wallet_kobo,
            status="completed",
            description="Initial virtual wallet credit upon administrator bootstrap.",
        )
    )
    return admin


def init_database(seed_demo: bool = True) -> dict:
    ensure_upload_dirs()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        ensure_platform_wallet(db)
        cats = seed_categories(db)
        admin = bootstrap_admin_from_env(db)
        if not admin:
            admin = db.scalar(select(User).where(User.role == "admin").limit(1))
        demo_created = 0
        if seed_demo and admin:
            demo_created = seed_demo_products(db, admin)
        db.commit()
        return {
            "categories_count": len(cats),
            "admin_present": admin is not None,
            "demo_products_created": demo_created,
        }
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
