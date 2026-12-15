@echo off
title Plug415 - One-Time LAN & mDNS Firewall Setup
echo [Plug415] Requesting Administrator permission to allow LAN HTTP (TCP 8000) and mDNS (UDP 5353)...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process powershell -Verb RunAs -Wait -ArgumentList '-NoProfile -ExecutionPolicy Bypass -Command \"netsh advfirewall firewall delete rule name=''Plug415 LAN Server (TCP 8000)'' | Out-Null; netsh advfirewall firewall add rule name=''Plug415 LAN Server (TCP 8000)'' dir=in action=allow protocol=TCP localport=8000 profile=private,public; netsh advfirewall firewall delete rule name=''Plug415 mDNS (UDP 5353)'' | Out-Null; netsh advfirewall firewall add rule name=''Plug415 mDNS (UDP 5353)'' dir=in action=allow protocol=UDP localport=5353 profile=private,public\"'"
echo.
echo [Plug415] Done! TCP 8000 (Plug415 HTTP) and UDP 5353 (mDNS plug415.local) are now allowed.
pause
