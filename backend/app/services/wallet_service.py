"""Virtual wallet & double-entry-style ledger service (integer kobo precision)."""
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import generate_reference
from app.models import Wallet, WalletTransaction


def create_user_wallet(db: Session, user_id: int, initial_kobo: int | None = None) -> Wallet:
    amount = settings.initial_wallet_kobo if initial_kobo is None else initial_kobo
    wallet = Wallet(
        user_id=user_id,
        wallet_type="user",
        balance_kobo=amount,
        currency="NGN",
    )
    db.add(wallet)
    db.flush()

    if amount > 0:
        db.add(
            WalletTransaction(
                wallet_id=wallet.id,
                reference=generate_reference("INIT"),
                transaction_type="initial_credit",
                amount_kobo=amount,
                balance_before_kobo=0,
                balance_after_kobo=amount,
                status="completed",
                description="Initial virtual wallet welcome credit (simulated campus currency).",
            )
        )
    return wallet


def get_or_create_platform_wallet(db: Session) -> Wallet:
    wallet = db.scalar(select(Wallet).where(Wallet.wallet_type == "platform"))
    if not wallet:
        wallet = Wallet(user_id=None, wallet_type="platform", balance_kobo=0, currency="NGN")
        db.add(wallet)
        db.flush()
    return wallet


def debit_wallet_atomic(
    db: Session,
    wallet_id: int,
    amount_kobo: int,
    transaction_type: str,
    description: str,
    order_id: int | None = None,
    reference: str | None = None,
) -> WalletTransaction:
    if amount_kobo <= 0:
        raise ValueError("Debit amount must be positive.")

    wallet = db.scalar(select(Wallet).where(Wallet.id == wallet_id))
    if not wallet:
        raise ValueError("Wallet not found.")

    before = int(wallet.balance_kobo)
    res = db.execute(
        update(Wallet)
        .where(Wallet.id == wallet_id, Wallet.balance_kobo >= amount_kobo)
        .values(balance_kobo=Wallet.balance_kobo - amount_kobo)
    )
    if res.rowcount != 1:
        raise ValueError("Insufficient wallet balance.")

    after = before - amount_kobo
    tx = WalletTransaction(
        wallet_id=wallet_id,
        reference=reference or generate_reference("DBT"),
        transaction_type=transaction_type,
        amount_kobo=amount_kobo,
        balance_before_kobo=before,
        balance_after_kobo=after,
        status="completed",
        order_id=order_id,
        description=description,
    )
    db.add(tx)
    return tx


def credit_wallet_atomic(
    db: Session,
    wallet_id: int,
    amount_kobo: int,
    transaction_type: str,
    description: str,
    order_id: int | None = None,
    reference: str | None = None,
) -> WalletTransaction:
    if amount_kobo <= 0:
        raise ValueError("Credit amount must be positive.")

    wallet = db.scalar(select(Wallet).where(Wallet.id == wallet_id))
    if not wallet:
        raise ValueError("Wallet not found.")

    before = int(wallet.balance_kobo)
    db.execute(
        update(Wallet)
        .where(Wallet.id == wallet_id)
        .values(balance_kobo=Wallet.balance_kobo + amount_kobo)
    )
    after = before + amount_kobo
    tx = WalletTransaction(
        wallet_id=wallet_id,
        reference=reference or generate_reference("CRD"),
        transaction_type=transaction_type,
        amount_kobo=amount_kobo,
        balance_before_kobo=before,
        balance_after_kobo=after,
        status="completed",
        order_id=order_id,
        description=description,
    )
    db.add(tx)
    return tx
