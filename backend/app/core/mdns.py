"""mDNS (Multicast DNS / DNS-SD) service advertisement for plug415.local."""
import socket
from typing import List, Optional
from zeroconf import IPVersion, ServiceInfo
from zeroconf.asyncio import AsyncZeroconf

from app.core.config import settings
from app.core.network import get_lan_ipv4_addresses, get_primary_lan_ip


class MDNSAdvertiser:
    """
    Advertises Plug415 over Multicast DNS (UDP 5353, 224.0.0.251) so LAN devices
    that support mDNS can resolve `plug415.local` to the host's current LAN IPv4 address.
    """

    def __init__(self) -> None:
        self._aiozc: Optional[AsyncZeroconf] = None
        self._service_info: Optional[ServiceInfo] = None
        self._active: bool = False
        self._error: Optional[str] = None
        self._advertised_ips: List[str] = []

    @property
    def hostname_fqdn(self) -> str:
        clean = settings.MDNS_HOSTNAME.strip().lower().removesuffix(".local")
        return f"{clean or 'plug415'}.local"

    @property
    def url(self) -> str:
        port = settings.MDNS_ADVERTISE_PORT or settings.APP_PORT
        if port == 80:
            return f"http://{self.hostname_fqdn}"
        return f"http://{self.hostname_fqdn}:{port}"

    @property
    def is_active(self) -> bool:
        return self._active

    @property
    def last_error(self) -> Optional[str]:
        return self._error

    @property
    def advertised_ips(self) -> List[str]:
        return list(self._advertised_ips)

    async def start(self) -> bool:
        if not settings.MDNS_ENABLED:
            self._active = False
            self._error = "Disabled via MDNS_ENABLED=false"
            return False

        ips = get_lan_ipv4_addresses()
        if not ips:
            primary = get_primary_lan_ip()
            ips = [primary]

        packed_addresses = []
        valid_ips = []
        for ip in ips:
            try:
                packed_addresses.append(socket.inet_aton(ip))
                valid_ips.append(ip)
            except OSError:
                continue

        if not packed_addresses:
            self._active = False
            self._error = "No valid IPv4 address available for mDNS advertisement."
            return False

        server_fqdn = f"{self.hostname_fqdn}."
        service_name = f"{settings.APP_NAME} Campus Marketplace._http._tcp.local."

        advertise_port = settings.MDNS_ADVERTISE_PORT or settings.APP_PORT
        self._service_info = ServiceInfo(
            type_="_http._tcp.local.",
            name=service_name,
            addresses=packed_addresses,
            port=advertise_port,
            properties={
                b"app": settings.APP_NAME.encode("utf-8"),
                b"path": b"/",
                b"port": str(advertise_port).encode("utf-8"),
            },
            server=server_fqdn,
        )

        try:
            self._aiozc = AsyncZeroconf(ip_version=IPVersion.V4Only)
            await self._aiozc.async_register_service(
                self._service_info,
                allow_name_change=True,
            )
            self._active = True
            self._error = None
            self._advertised_ips = valid_ips
            return True
        except Exception as exc:
            self._active = False
            self._error = str(exc)
            if self._aiozc:
                try:
                    await self._aiozc.async_close()
                except Exception:
                    pass
                self._aiozc = None
            self._service_info = None
            return False

    async def stop(self) -> None:
        if self._aiozc and self._service_info:
            try:
                await self._aiozc.async_unregister_service(self._service_info)
            except Exception:
                pass
        if self._aiozc:
            try:
                await self._aiozc.async_close()
            except Exception:
                pass
        self._aiozc = None
        self._service_info = None
        self._active = False


mdns_advertiser = MDNSAdvertiser()
