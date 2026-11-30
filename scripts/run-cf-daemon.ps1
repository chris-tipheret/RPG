$cloudflared = "$env:LOCALAPPDATA\cloudflared\cloudflared.exe"
$logFile = "C:\Users\PC\rpg\.data\tunnel.log"
if (Test-Path $logFile) { Remove-Item $logFile -Force }
& $cloudflared tunnel --url http://127.0.0.1:3000 --logfile $logFile
