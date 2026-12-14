"""System status and LAN access information routes."""
from fastapi import APIRouter

from app.core.config import settings
from app.core.network import get_lan_ipv4_addresses, get_primary_lan_ip

router = APIRouter(prefix="/api/system", tags=["System"])


@router.get("/info")
def get_system_info():
    primary_ip = get_primary_lan_ip()
    all_ips = get_lan_ipv4_addresses()
    return {
        "app_name": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "payment_provider": settings.PAYMENT_PROVIDER,
        "paystack_enabled": settings.paystack_configured,
        "paystack_public_key": settings.PAYSTACK_PUBLIC_KEY if settings.paystack_configured else "",
        "initial_wallet_naira": settings.INITIAL_WALLET_BALANCE,
        "lan_ip": primary_ip,
        "lan_ips": all_ips,
        "port": settings.APP_PORT,
        "lan_url": f"http://{primary_ip}:{settings.APP_PORT}",
    }


@router.get("/health")
def health_check():
    return {"status": "ok", "app": settings.APP_NAME}
