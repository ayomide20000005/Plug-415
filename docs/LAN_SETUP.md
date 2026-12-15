# Plug415 LAN Deployment Guide

Plug415 is designed to run on a single host computer (laptop or lab PC) and serve classmates on phones, tablets, and laptops over a local area network without requiring internet access.

---

## 1. Network Topologies Supported

Plug415 works on any standard IPv4 local network:

1. **Dedicated Wi-Fi Router (Recommended for Classrooms):** Connect the host computer (via Ethernet or Wi-Fi) and all student devices to the same router SSID. Internet uplink on the router is **not** required.
2. **Campus Lab Switch / Local Ethernet + Access Point:** Host computer and clients share the same subnet (e.g., `192.168.1.0/24` or `10.0.0.0/24`).
3. **Mobile Hotspot (Small Group Fallback):** Works for smaller groups (typically 5–10 devices depending on phone hardware).

---

## 2. Router Configuration Checklist

If using a dedicated Wi-Fi router:

- **Disable AP Isolation / Client Isolation / Guest Mode:** Client isolation blocks Wi-Fi devices from talking to the host laptop.
- **DHCP Enabled:** Assigns IPv4 addresses automatically to connected devices.
- **Optional Static IP / DHCP Reservation:** Reserve a fixed LAN IP (e.g., `192.168.1.100`) for the host computer so the access URL stays predictable.

---

## 3. Host Firewall Configuration (Port 8000)

### Windows (Windows Defender Firewall)

1. Ensure the connected Wi-Fi/Ethernet network profile is set to **Private** (Settings → Network & Internet → Properties → Network profile type → **Private**).
2. Open **PowerShell as Administrator** and add an inbound rule for port `8000`:
   ```powershell
   New-NetFirewallRule -DisplayName "Plug415 LAN Server (TCP 8000)" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow -Profile Private
   ```
3. To remove the rule after the demonstration:
   ```powershell
   Remove-NetFirewallRule -DisplayName "Plug415 LAN Server (TCP 8000)"
   ```

### Linux (UFW)

```bash
sudo ufw allow 8000/tcp
```

### macOS

When starting Uvicorn for the first time, click **Allow** when macOS asks whether `python` may accept incoming network connections.

---

## 4. Starting the Host Server

Run the single-command launcher from the project root:

- **Windows:** `.\run.bat`
- **Linux / macOS:** `./run.sh`

On startup, Plug415 automatically detects the host's LAN IPv4 address and prints:

```text
============================================================
  Plug415 — LAN Campus Merchandise Marketplace
  Local URL:  http://127.0.0.1:8000
  LAN URL:    http://192.168.x.x:8000
  API Docs:   http://192.168.x.x:8000/docs
============================================================
```

Share `http://192.168.x.x:8000` with classmates. All frontend API requests and uploaded product images use host-relative URLs (`/api/...`, `/uploads/...`), so no client device ever calls `localhost`.

---

## 5. Troubleshooting Devices Unable to Connect

| Symptom | Cause | Resolution |
|---|---|---|
| Connection times out on phones/laptops | Host firewall blocking port 8000 | Add the inbound TCP 8000 firewall rule and set network profile to **Private**. |
| Host can open `127.0.0.1:8000`, but LAN IP fails | Router Client/AP Isolation enabled | Log into router settings and disable AP/Client Isolation or Guest Network mode. |
| Wrong IP displayed (e.g., VPN or VirtualBox adapter) | Multiple network interfaces active | Disconnect VPNs, run `ipconfig` (Windows) or `ip addr` (Linux), and use the Wi-Fi/Ethernet adapter's IPv4 address. |
| Devices get "This site can't provide a secure connection" | Browser forced `https://` | Explicitly type `http://<HOST_IP>:8000` (HTTP, not HTTPS). |
| Product images broken on other devices | Hardcoded localhost URLs | Plug415 stores relative `/uploads/...` paths; verify the server is running via `run.bat` / `run.sh`. |
