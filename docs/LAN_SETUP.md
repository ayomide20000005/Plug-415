# Plug415 LAN & mDNS (`plug415.local`) Deployment Guide

Plug415 runs on a single host computer (laptop or lab PC) and serves classmates on phones, tablets, and laptops over a local area network without requiring internet access, public DNS, or cloud hosting.

---

## 1. Three Ways to Access Plug415 (Same App, Same Database)

When Plug415 is running on `0.0.0.0:8000`, all three URLs point to the exact same FastAPI backend, React frontend, and SQLite database:

| Access Method | URL | When to Use |
|---|---|---|
| **mDNS Hostname (LAN)** | `http://plug415.local` | Easiest link for classmates on the same Wi-Fi (no IP or port needed after running `setup_lan_firewall.bat`) |
| **LAN IP Address (Fallback)** | `http://<HOST_LAN_IP>` or `http://<HOST_LAN_IP>:8000` | Universal fallback on devices or routers that restrict mDNS multicast |
| **Localhost (Host PC)** | `http://127.0.0.1:8000` | Testing directly on the host laptop |

> **Port 80 Forwarding:** Plug415 runs on port `8000` without needing admin privileges, while `setup_lan_firewall.bat` configures Windows' built-in `netsh interface portproxy` (`0.0.0.0:80 → 127.0.0.1:8000`) so `http://plug415.local` works without typing `:8000` (and `:8000` continues to work too).

---

## 2. How mDNS (`plug415.local`) Works

Plug415 uses Python's **Zeroconf** (`AsyncZeroconf`, RFC 6762 / RFC 6763) embedded directly inside FastAPI's startup and shutdown lifecycle (`backend/app/core/mdns.py`):

- **Automatic Startup:** When `run.bat` / `run.sh` starts FastAPI, Plug415 detects the host computer's active LAN IPv4 address(es) and advertises `plug415.local.` (`_http._tcp.local.` on port `8000`) via Multicast DNS (UDP `5353`, multicast group `224.0.0.251`).
- **Automatic Cleanup:** When you stop Plug415 (`Ctrl + C`), FastAPI cleanly unregisters the mDNS service and closes the responder so stale records are not left behind on the network.
- **Zero Impact on Fallback:** If mDNS cannot start on a restricted network, Plug415 logs a clear notice and continues running normally over `http://<HOST_LAN_IP>:8000`.
- **Configurable in `.env`:**
  ```env
  MDNS_ENABLED=true
  MDNS_HOSTNAME=plug415
  ```

---

## 3. Device & OS `.local` Resolution Support

mDNS (`.local`) is supported natively on most modern devices, but not universally on every OS or Wi-Fi network:

| Device / OS | `.local` mDNS Support | Notes / Requirements |
|---|---|---|
| **iPhone / iPad (iOS / iPadOS)** | Native (Bonjour) | Works out of the box on standard Wi-Fi networks. |
| **macOS** | Native (Bonjour) | Works out of the box. |
| **Windows 10 / 11** | Built-in mDNS client | Works out of the box on most Windows 10/11 builds. If a Windows laptop fails to resolve `plug415.local`, install **Apple Bonjour Print Services for Windows** (or use the LAN IP fallback). |
| **Android 12+** | Native `.local` resolution | Supported natively in Chrome/browsers on Android 12+. Older Android devices (Android 11 and below) or phones with Private DNS forced on may not resolve `.local` hostnames — use `http://<HOST_LAN_IP>:8000` on those devices. |
| **Linux** | `avahi-daemon` + `nss-mdns` | Pre-installed on Ubuntu/Fedora desktops; install `avahi-daemon` if missing. |

---

## 4. Network Topologies & Router Checklist

Plug415 works on any standard IPv4 local network:

1. **Dedicated Wi-Fi Router (Recommended for Classrooms):** Connect the host computer and student devices to the same router SSID. Internet uplink is **not** required.
2. **Campus Lab Switch / Local Ethernet + Access Point:** Host and clients share the same subnet.
3. **Mobile Hotspot (Small Group Fallback):** Works for smaller groups; note that some phone hotspots restrict multicast packets (UDP 5353), in which case `http://<HOST_LAN_IP>:8000` works reliably as the fallback.

**Router settings to verify:**
- **Disable AP Isolation / Client Isolation / Guest Mode** (isolation blocks device-to-device traffic and mDNS).
- **Allow Multicast / mDNS** on the local LAN (do not block `224.0.0.251` / UDP `5353`).

---

## 5. Host Firewall Configuration (Windows, Linux, macOS)

Three local network permissions are configured by `setup_lan_firewall.bat`:
- **TCP `80`**: Standard HTTP port (`http://plug415.local`, forwarded to `127.0.0.1:8000`)
- **TCP `8000`**: Direct FastAPI backend port (`http://<HOST_LAN_IP>:8000`)
- **UDP `5353`**: Multicast DNS (mDNS) for `plug415.local` hostname advertisement

### Windows (One-Click Script)

Double-click **`setup_lan_firewall.bat`** in the project root and click **Yes** on the Administrator prompt. It configures both inbound rules automatically.

Or run manually in **PowerShell as Administrator**:
```powershell
netsh advfirewall firewall add rule name="Plug415 LAN Server (TCP 8000)" dir=in action=allow protocol=TCP localport=8000 profile=private,public
netsh advfirewall firewall add rule name="Plug415 mDNS (UDP 5353)" dir=in action=allow protocol=UDP localport=5353 profile=private,public
```

### Linux (UFW)

```bash
sudo ufw allow 8000/tcp
sudo ufw allow 5353/udp
```

### macOS

Click **Allow** when macOS asks whether `python` may accept incoming network connections.

---

## 6. Starting the Host Server

Run the single-command launcher from the project root (or from VS Code's integrated terminal):

- **Windows:** `.\run.bat`
- **Linux / macOS:** `./run.sh`

On startup, Plug415 prints all three access URLs:

```text
================================================================
  Plug415 — LAN Campus Merchandise Marketplace
  Local URL:     http://127.0.0.1:8000
  LAN IP URL:    http://192.168.x.x:8000
  mDNS URL:      http://plug415.local:8000  (advertising plug415.local -> 192.168.x.x)
  API Docs:      http://192.168.x.x:8000/docs
================================================================
```

---

## 7. Troubleshooting

| Symptom | Cause | Resolution |
|---|---|---|
| `http://plug415.local:8000` doesn't resolve, but `http://<LAN_IP>:8000` works | Client OS lacks mDNS support, Android Private DNS is on, or router/hotspot blocks UDP 5353 multicast | Run `setup_lan_firewall.bat` on the host; on older Windows install Bonjour Print Services; on Android 11 or restricted hotspots use the LAN IP URL fallback. |
| Neither `plug415.local` nor LAN IP connects | Host firewall blocking TCP 8000 or router AP Isolation enabled | Run `setup_lan_firewall.bat`, ensure Wi-Fi profile is Private, and disable AP/Client Isolation on the router. |
| Browser says "cannot provide a secure connection" | Browser auto-upgraded to `https://` | Explicitly type **`http://plug415.local:8000`** or **`http://<LAN_IP>:8000`**. |
| Wrong LAN IP advertised (e.g. VPN or VM adapter) | Multiple virtual adapters active | Disconnect VPNs before starting `run.bat` so Plug415 binds mDNS to the Wi-Fi/Ethernet IPv4 address. |
