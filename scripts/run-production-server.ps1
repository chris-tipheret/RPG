$ProjectRoot = "C:\Users\PC\rpg"
Set-Location $ProjectRoot
$dataDir = Join-Path $ProjectRoot '.data'
if (-not (Test-Path $dataDir)) { New-Item -ItemType Directory -Path $dataDir -Force | Out-Null }
$serverLog = Join-Path $dataDir 'server-stdout.log'
$serverErr = Join-Path $dataDir 'server-stderr.log'
$tunnelLog = Join-Path $dataDir 'tunnel.log'

$nodeCmd = (Get-Command 'node').Source
$nextBin = Join-Path $ProjectRoot 'node_modules\next\dist\bin\next'
$cfExe = "$env:LOCALAPPDATA\cloudflared\cloudflared.exe"

# Stop any orphan cloudflared
Get-Process cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 500

# Start Next.js
$srv = Start-Process -FilePath $nodeCmd -ArgumentList @($nextBin, 'start', '-H', '0.0.0.0', '-p', '3000') -WorkingDirectory $ProjectRoot -RedirectStandardOutput $serverLog -RedirectStandardError $serverErr -WindowStyle Hidden -PassThru

# Wait for Next.js to respond
for ($i = 0; $i -lt 40; $i++) {
    Start-Sleep -Milliseconds 500
    try {
        $resp = Invoke-WebRequest -Uri "http://127.0.0.1:3000/" -UseBasicParsing -TimeoutSec 1 -ErrorAction Stop
        if ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 500) { break }
    } catch {}
}

# Run cloudflared in foreground of this script
if (Test-Path $tunnelLog) { Remove-Item $tunnelLog -Force -ErrorAction SilentlyContinue }
& $cfExe tunnel --url http://127.0.0.1:3000 --logfile $tunnelLog
