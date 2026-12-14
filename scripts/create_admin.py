"""Safely create a Plug415 Platform Administrator account via CLI or environment variables."""
import argparse
import getpass
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from sqlalchemy import select  # noqa: E402
from app.core.config import settings  # noqa: E402
from app.core.security import generate_reference, hash_password, validate_password_strength  # noqa: E402
from app.database.init_db import init_database, seed_demo_products  # noqa: E402
from app.database.session import SessionLocal  # noqa: E402
from app.models import User, Wallet, WalletTransaction  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Create a Plug415 administrator account.")
    parser.add_argument("--name", help="Administrator full name")
    parser.add_argument("--email", help="Administrator email address")
    parser.add_argument("--password", help="Administrator password (omit to prompt securely)")
    parser.add_argument("--seed-demo", action="store_true", help="Seed demo official products if catalog is empty")
    args = parser.parse_args()

    init_database(seed_demo=False)

    full_name = (args.name or settings.ADMIN_BOOTSTRAP_NAME or "").strip()
    email = (args.email or settings.ADMIN_BOOTSTRAP_EMAIL or "").strip().lower()
    password = (args.password or settings.ADMIN_BOOTSTRAP_PASSWORD or "").strip()

    if not full_name:
        full_name = input("Administrator full name: ").strip()
    if not email:
        email = input("Administrator email: ").strip().lower()
    if not password:
        password = getpass.getpass("Administrator password (min 8 chars, letters + numbers): ")
        confirm = getpass.getpass("Confirm password: ")
        if password != confirm:
            print("Error: Passwords do not match.", file=sys.stderr)
            sys.exit(1)

    if not full_name or "@" not in email:
        print("Error: Valid full name and email are required.", file=sys.stderr)
        sys.exit(1)

    pw_err = validate_password_strength(password)
    if pw_err:
        print(f"Error: {pw_err}", file=sys.stderr)
        sys.exit(1)

    db = SessionLocal()
    try:
        existing = db.scalar(select(User).where(User.email == email))
        if existing:
            if existing.role != "admin":
                existing.role = "admin"
                existing.is_active = True
                db.commit()
                print(f"Promoted existing account ({email}) to administrator.")
            else:
                print(f"Administrator account ({email}) already exists.")
            admin = existing
        else:
            admin = User(
                full_name=full_name,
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
                    description="Initial virtual wallet credit upon administrator account creation.",
                )
            )
            db.commit()
            print(f"Created administrator account: {full_name} <{email}>")

        if args.seed_demo:
            seeded = seed_demo_products(db, admin)
            db.commit()
            print(f"Demo official products seeded: {seeded}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
