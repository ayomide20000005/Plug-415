"""Virtual wallet balance and transaction ledger routes."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_user
from app.database.session import get_db
from app.models import User, Wallet, WalletTransaction
from app.schemas import WalletOut, WalletTransactionOut

router = APIRouter(prefix="/api/wallet", tags=["Wallet"])


@router.get("", response_model=WalletOut)
def get_my_wallet(user: User = Depends(require_user), db: Session = Depends(get_db)):
    wallet = db.scalar(
        select(Wallet).where(Wallet.user_id == user.id, Wallet.wallet_type == "user")
    )
    if not wallet:
        raise HTTPException(status_code=404, detail="Wallet not found.")

    txs = db.scalars(
        select(WalletTransaction)
        .where(WalletTransaction.wallet_id == wallet.id)
        .order_by(WalletTransaction.id.desc())
        .limit(200)
    ).all()

    return WalletOut(
        id=wallet.id,
        wallet_type=wallet.wallet_type,
        balance_kobo=int(wallet.balance_kobo),
        currency=wallet.currency,
        transactions=[WalletTransactionOut.model_validate(t) for t in txs],
    )
