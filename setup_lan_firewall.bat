@echo off
title Plug415 - One-Time LAN, Port 80 & mDNS Setup
echo [Plug415] Requesting Administrator permission to configure port 80, TCP 8000, and mDNS UDP 5353...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath '%~dp0scripts\apply_lan_rules.bat' -Verb RunAs -Wait"
echo.
echo [Plug415] Done! Students on the same Wi-Fi can now open http://plug415.local
pause
