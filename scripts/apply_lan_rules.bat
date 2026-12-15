@echo off
netsh advfirewall firewall delete rule name="Plug415 LAN HTTP (TCP 80)" >nul 2>&1
netsh advfirewall firewall add rule name="Plug415 LAN HTTP (TCP 80)" dir=in action=allow protocol=TCP localport=80 profile=private,public
netsh advfirewall firewall delete rule name="Plug415 LAN Server (TCP 8000)" >nul 2>&1
netsh advfirewall firewall add rule name="Plug415 LAN Server (TCP 8000)" dir=in action=allow protocol=TCP localport=8000 profile=private,public
netsh advfirewall firewall delete rule name="Plug415 mDNS (UDP 5353)" >nul 2>&1
netsh advfirewall firewall add rule name="Plug415 mDNS (UDP 5353)" dir=in action=allow protocol=UDP localport=5353 profile=private,public
netsh interface portproxy delete v4tov4 listenaddress=0.0.0.0 listenport=80 >nul 2>&1
netsh interface portproxy add v4tov4 listenaddress=0.0.0.0 listenport=80 connectaddress=127.0.0.1 connectport=8000
