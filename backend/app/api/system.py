"""System status and LAN / mDNS access information routes."""
from fastapi import APIRouter

from app.core.config import settings
from app.core.mdns import mdns_advertiser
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
        "mdns_enabled": settings.MDNS_ENABLED,
        "mdns_active": mdns_advertiser.is_active,
        "mdns_hostname": mdns_advertiser.hostname_fqdn,
        "mdns_url": mdns_advertiser.url,
        "mdns_error": mdns_advertiser.last_error,
    }


@router.get("/health")
def health_check():
    return {"status": "ok", "app": settings.APP_NAME, "mdns_active": mdns_advertiser.is_active}
