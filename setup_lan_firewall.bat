@echo off
title Plug415 - One-Time LAN Firewall Setup
echo [Plug415] Requesting Administrator permission to allow LAN devices on port 8000...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process netsh -Verb RunAs -Wait -ArgumentList 'advfirewall firewall add rule name=\"Plug415 LAN Server (TCP 8000)\" dir=in action=allow protocol=TCP localport=8000 profile=private,public'"
echo.
echo [Plug415] Done! Other devices on the same Wi-Fi/hotspot can now connect to port 8000.
pause
