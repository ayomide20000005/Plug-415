"""Network utilities for detecting the host LAN IPv4 address."""
import socket
from typing import List


def get_lan_ipv4_addresses() -> List[str]:
    ips: List[str] = []
    # Primary method: determine outbound interface IP without sending packets
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))
            ip = s.getsockname()[0]
            if ip and not ip.startswith("127."):
                ips.append(ip)
    except Exception:
        pass

    # Fallback: enumerate host addresses
    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            ip = info[4][0]
            if ip and not ip.startswith("127.") and ip not in ips:
                ips.append(ip)
    except Exception:
        pass

    return ips


def get_primary_lan_ip() -> str:
    ips = get_lan_ipv4_addresses()
    return ips[0] if ips else "127.0.0.1"
