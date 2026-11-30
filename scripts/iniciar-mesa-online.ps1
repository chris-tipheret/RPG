[CmdletBinding()]
param(
  [int]$Port = 3000,
  [switch]$Rebuild,
  [switch]$SkipBuild,
  [ValidateSet('auto', 'cloudflared', 'localtunnel', 'ssh', 'none')]
  [string]$Tunnel = 'auto',
  [string]$Subdomain = '',
  [switch]$RestartExisting,
  [switch]$NonInteractive,
  [switch]$CheckOnly
)

$ErrorActionPreference = 'Stop'

function Write-Step($msg) {
  Write-Host "`n==> $msg" -ForegroundColor Cyan
}

function Write-Ok($msg) {
  Write-Host "[OK] $msg" -ForegroundColor Green
}

function Write-Warn($msg) {
  Write-Host "[AVISO] $msg" -ForegroundColor Yellow
}

function Write-Err($msg) {
  Write-Host "[ERRO] $msg" -ForegroundColor Red
}

function Resolve-NpmCmd {
  $cmd = Get-Command 'npm.cmd' -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $cmd = Get-Command 'npm' -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  return $null
}

function Resolve-NpxCmd {
  $cmd = Get-Command 'npx.cmd' -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $cmd = Get-Command 'npx' -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  return $null
}

function Resolve-Cloudflared {
  $cmd = Get-Command 'cloudflared' -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $candidates = @(
    "$env:LOCALAPPDATA\cloudflared\cloudflared.exe",
    "$env:LOCALAPPDATA\Microsoft\WinGet\Links\cloudflared.exe",
    "${env:ProgramFiles}\cloudflared\cloudflared.exe",
    "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe",
    "$env:USERPROFILE\scoop\shims\cloudflared.exe"
  )
  foreach ($p in $candidates) {
    if ($p -and (Test-Path $p)) { return $p }
  }
  return $null
}

function Test-InternetReachable {
  param([int]$TimeoutMs = 2500)
  $client = $null
  try {
    $client = New-Object System.Net.Sockets.TcpClient
    $iar = $client.BeginConnect('registry.npmjs.org', 443, $null, $null)
    $ok = $iar.AsyncWaitHandle.WaitOne($TimeoutMs, $false)
    if (-not $ok) { return $false }
    $client.EndConnect($iar) | Out-Null
    return $true
  } catch {
    return $false
  } finally {
    if ($client) { $client.Dispose() }
  }
}

function Get-PublicIPv4 {
  param([int]$TimeoutSec = 3)
  try {
    $resp = Invoke-RestMethod -Uri 'https://api.ipify.org?format=json' -TimeoutSec $TimeoutSec -ErrorAction Stop
    if ($resp -and $resp.ip) { return $resp.ip }
  } catch {}
  return $null
}

function Get-LanIPv4Addresses {
  $ips = @()
  try {
    $upIndices = @(Get-NetAdapter -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq 'Up' } | ForEach-Object { $_.ifIndex })
    $addrs = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object {
      $_.IPAddress -ne '127.0.0.1' -and
      $_.IPAddress -notlike '169.254.*' -and
      $_.PrefixOrigin -ne 'WellKnown' -and
      ($upIndices.Count -eq 0 -or $upIndices -contains $_.InterfaceIndex)
    })
    foreach ($a in $addrs) {
      $ips += [PSCustomObject]@{
        Interface = $a.InterfaceAlias
        IP = $a.IPAddress
      }
    }
  } catch {}
  return ,$ips
}

function Get-PortOwner {
  param([int]$CheckPort)
  try {
    $conns = Get-NetTCPConnection -LocalPort $CheckPort -State Listen -ErrorAction SilentlyContinue
    if ($conns) {
      $procId = ($conns | Select-Object -First 1).OwningProcess
      $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
      return [PSCustomObject]@{
        Pid = $procId
        Name = if ($proc) { $proc.ProcessName } else { 'desconhecido' }
      }
    }
  } catch {}
  return $null
}

function Test-BuildStale {
  param([string]$RootPath)
  $buildIdPath = Join-Path $RootPath '.next\BUILD_ID'
  $routesManifest = Join-Path $RootPath '.next\routes-manifest.json'
  if (-not (Test-Path $buildIdPath) -or -not (Test-Path $routesManifest)) {
    return $true
  }
  $buildTime = (Get-Item $buildIdPath).LastWriteTime
  $watchFiles = @()
  foreach ($rel in @('package.json', 'next.config.mjs', 'next.config.js', 'tsconfig.json')) {
    $full = Join-Path $RootPath $rel
    if (Test-Path $full) { $watchFiles += Get-Item $full }
  }
  $srcPath = Join-Path $RootPath 'src'
  if (Test-Path $srcPath) {
    $watchFiles += Get-ChildItem -Path $srcPath -Recurse -File -ErrorAction SilentlyContinue
  }
  foreach ($f in $watchFiles) {
    if ($f.LastWriteTime -gt $buildTime) {
      return $true
    }
  }
  return $false
}

$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

Write-Host "============================================================" -ForegroundColor DarkYellow
Write-Host "  DOSSIE 1808 - INICIAR MESA ONLINE (MODO PRODUCAO)" -ForegroundColor Yellow
Write-Host "============================================================" -ForegroundColor DarkYellow
Write-Host "Diretorio: $ProjectRoot"

Write-Step "1. Verificando Node.js, npm e dependencias"
$nodeCmd = Get-Command 'node' -ErrorAction SilentlyContinue
$npmExe = Resolve-NpmCmd
$npxExe = Resolve-NpxCmd
if (-not $nodeCmd -or -not $npmExe) {
  Write-Err "Node.js ou npm nao encontrados no PATH. Instale Node.js 18+ e tente novamente."
  exit 1
}
$nodeVer = (& $nodeCmd.Source -v).Trim()
Write-Ok "Node.js $nodeVer | npm pronto"

if (-not (Test-Path (Join-Path $ProjectRoot 'node_modules'))) {
  Write-Warn "Pasta node_modules nao encontrada. Executando npm install..."
  & $npmExe install
  if ($LASTEXITCODE -ne 0) {
    Write-Err "Falha ao instalar dependencias (codigo $LASTEXITCODE)."
    exit $LASTEXITCODE
  }
}

$nextBin = Join-Path $ProjectRoot 'node_modules\next\dist\bin\next'
if (-not (Test-Path $nextBin)) {
  Write-Err "Binario do Next.js nao encontrado em $nextBin. Execute 'npm install' primeiro."
  exit 1
}

Write-Step "2. Validando build de producao (.next)"
$needsBuild = $false
if ($Rebuild) {
  $needsBuild = $true
  Write-Host "Rebuild forcado via -Rebuild."
} elseif (-not $SkipBuild -and (Test-BuildStale -RootPath $ProjectRoot)) {
  $needsBuild = $true
  Write-Host "Build ausente ou codigo-fonte atualizado desde o ultimo build."
}

if ($needsBuild) {
  if ($CheckOnly) {
    Write-Warn "Modo -CheckOnly ativo: build seria executado agora (nao executado em -CheckOnly)."
  } else {
    Write-Host "Executando 'npm run build' (otimizado para 5+ jogadores)..." -ForegroundColor Gray
    & $npmExe run build
    if ($LASTEXITCODE -ne 0) {
      Write-Err "Falha no build de producao! Corrija os erros acima antes de abrir a mesa."
      exit $LASTEXITCODE
    }
    Write-Ok "Build de producao concluido."
  }
} else {
  Write-Ok "Build de producao valido encontrado em .next/"
}

Write-Step "3. Verificando memoria compartilhada no servidor"
$dataDir = Join-Path $ProjectRoot '.data'
$dbFile = Join-Path $dataDir 'chronicle-db.json'
if (Test-Path $dbFile) {
  $dbInfo = Get-Item $dbFile
  $sizeKb = [Math]::Round($dbInfo.Length / 1KB, 1)
  Write-Ok "Memoria ativa encontrada: .data\chronicle-db.json ($sizeKb KB, atualizado em $($dbInfo.LastWriteTime.ToString('dd/MM/yyyy HH:mm:ss')))"
} else {
  Write-Warn "Arquivo .data\chronicle-db.json sera criado automaticamente no primeiro acesso com os 5 personagens demo."
}

$cloudflaredPath = Resolve-Cloudflared
$lanAddrs = @(Get-LanIPv4Addresses)
$internetOk = Test-InternetReachable

Write-Step "4. Diagnostico de rede e tuneis HTTPS"
Write-Host ("Internet acessivel : " + $(if ($internetOk) { "Sim" } else { "Nao detectada" }))
Write-Host ("cloudflared        : " + $(if ($cloudflaredPath) { $cloudflaredPath } else { "Nao instalado (opcional: winget install --id Cloudflare.cloudflared)" }))
Write-Host ("npx localtunnel    : " + $(if ($npxExe) { "Disponivel via npx" } else { "Indisponivel" }))
if ($lanAddrs.Count -gt 0) {
  foreach ($item in $lanAddrs) {
    Write-Host ("IP Wi-Fi / LAN     : $($item.IP) ($($item.Interface))")
  }
} else {
  Write-Host "IP Wi-Fi / LAN     : Nenhum IPv4 privado ativo detectado."
}

if ($CheckOnly) {
  Write-Ok "CheckOnly concluido com sucesso."
  exit 0
}

Write-Step "5. Verificando disponibilidade da porta $Port"
$useExistingServer = $false
$owner = Get-PortOwner -CheckPort $Port
if ($owner) {
  Write-Warn "A porta $Port ja esta em uso pelo processo '$($owner.Name)' (PID $($owner.Pid))."
  if ($RestartExisting -and $owner.Name -eq 'node') {
    Write-Host "Encerrando processo Node anterior (PID $($owner.Pid))..." -ForegroundColor Yellow
    Stop-Process -Id $owner.Pid -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 800
    $owner = Get-PortOwner -CheckPort $Port
  } elseif (-not $NonInteractive) {
    Write-Host ""
    Write-Host "Escolha como prosseguir:" -ForegroundColor White
    Write-Host "  [1] Usar outra porta livre automaticamente (recomendado)"
    Write-Host "  [2] Encerrar o processo '$($owner.Name)' (PID $($owner.Pid)) e iniciar producao na porta $Port"
    Write-Host "  [3] Manter o servidor ja ativo na porta $Port e abrir apenas os links/tunel"
    Write-Host "  [0] Cancelar"
    $choice = Read-Host "Opcao"
    switch ($choice) {
      '1' {
        $foundFree = $false
        for ($p = $Port + 1; $p -le ($Port + 20); $p++) {
          if (-not (Get-PortOwner -CheckPort $p)) {
            $Port = $p
            $foundFree = $true
            break
          }
        }
        if (-not $foundFree) {
          Write-Err "Nenhuma porta livre encontrada entre $($Port + 1) e $($Port + 20)."
          exit 1
        }
        Write-Ok "Porta alterada para $Port."
      }
      '2' {
        Stop-Process -Id $owner.Pid -Force -ErrorAction Stop
        Start-Sleep -Milliseconds 800
        Write-Ok "Processo anterior encerrado."
      }
      '3' {
        $useExistingServer = $true
        Write-Warn "Usando servidor ja ativo na porta $Port. Certifique-se de que ele nao esteja em 'next dev' desatualizado."
      }
      default {
        Write-Host "Operacao cancelada."
        exit 0
      }
    }
  } else {
    Write-Err "Porta $Port ocupada (PID $($owner.Pid)). Execute com '-Port 3001' ou '-RestartExisting'."
    exit 1
  }
}

$serverProcess = $null
try {
  if (-not $useExistingServer) {
    Write-Step "6. Iniciando servidor Next.js em modo PRODUCAO (porta $Port)"
    if (-not (Test-Path $dataDir)) {
      New-Item -ItemType Directory -Path $dataDir -Force | Out-Null
    }
    $stdoutLog = Join-Path $dataDir 'server-stdout.log'
    $stderrLog = Join-Path $dataDir 'server-stderr.log'
    if (Test-Path $stdoutLog) { Remove-Item $stdoutLog -Force -ErrorAction SilentlyContinue }
    if (Test-Path $stderrLog) { Remove-Item $stderrLog -Force -ErrorAction SilentlyContinue }

    $serverProcess = Start-Process `
      -FilePath $nodeCmd.Source `
      -ArgumentList @($nextBin, 'start', '-H', '0.0.0.0', '-p', "$Port") `
      -WorkingDirectory $ProjectRoot `
      -RedirectStandardOutput $stdoutLog `
      -RedirectStandardError $stderrLog `
      -WindowStyle Hidden `
      -PassThru

    $ready = $false
    $deadline = (Get-Date).AddSeconds(25)
    while ((Get-Date) -lt $deadline) {
      if ($serverProcess.HasExited) {
        Write-Err "O servidor encerrou inesperadamente (codigo $($serverProcess.ExitCode))."
        if (Test-Path $stderrLog) {
          Write-Host "--- Ultimas linhas de erro ---" -ForegroundColor Red
          Get-Content $stderrLog -Tail 25
        }
        exit 1
      }
      try {
        $resp = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/" -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
        if ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 500) {
          $ready = $true
          break
        }
      } catch {}
      Start-Sleep -Milliseconds 500
    }

    if (-not $ready) {
      Write-Err "Timeout aguardando o servidor responder em http://127.0.0.1:$Port/"
      if (Test-Path $stderrLog) { Get-Content $stderrLog -Tail 25 }
      exit 1
    }
    Write-Ok "Servidor em producao respondendo na porta $Port (PID $($serverProcess.Id))!"
  }

  Write-Host "`n============================================================" -ForegroundColor Green
  Write-Host "  LINKS DA MESA ONLINE" -ForegroundColor Green
  Write-Host "============================================================" -ForegroundColor Green
  Write-Host "  Local (este PC) : http://localhost:$Port" -ForegroundColor White
  Write-Host "  Mesa Demo 1808  : http://localhost:$Port/cronica/demo-1808-travessia" -ForegroundColor White
  foreach ($item in $lanAddrs) {
    Write-Host "  Wi-Fi ($($item.Interface)) : http://$($item.IP):$Port" -ForegroundColor Cyan
  }
  Write-Host ""
  Write-Host "  IMPORTANTE:" -ForegroundColor Yellow
  Write-Host "  - Todos os 5+ jogadores compartilham a memoria em .data\chronicle-db.json"
  Write-Host "  - Enquanto jogar via tunel/Wi-Fi, mantenha este PC ligado e sem hibernar."
  Write-Host "  - Se amigos no mesmo Wi-Fi nao conseguirem acessar, libere o Node.js no Firewall do Windows."
  Write-Host "============================================================`n" -ForegroundColor Green

  if ($Tunnel -eq 'none') {
    Write-Host "Modo sem tunel (-Tunnel none). Pressione Ctrl+C para encerrar o servidor." -ForegroundColor Gray
    while ($true) {
      if ($serverProcess -and $serverProcess.HasExited) {
        Write-Warn "Servidor encerrou (codigo $($serverProcess.ExitCode))."
        break
      }
      Start-Sleep -Seconds 1
    }
    return
  }

  if (-not $internetOk) {
    Write-Warn "Sem acesso a internet detectado no momento. Nao e possivel abrir tunel HTTPS publico."
    Write-Host "O servidor continua ativo localmente (localhost e Wi-Fi). Pressione Ctrl+C para encerrar." -ForegroundColor Gray
    while ($true) {
      if ($serverProcess -and $serverProcess.HasExited) { break }
      Start-Sleep -Seconds 1
    }
    return
  }

  $chosenTunnel = $Tunnel
  if ($chosenTunnel -eq 'auto') {
    if ($cloudflaredPath) {
      $chosenTunnel = 'cloudflared'
    } elseif ($NonInteractive) {
      $chosenTunnel = 'none'
    } else {
      Write-Host "Deseja abrir um LINK PUBLICO HTTPS para amigos fora do seu Wi-Fi?" -ForegroundColor Cyan
      if (-not $cloudflaredPath) {
        Write-Host "  Dica: instale 'cloudflared' (winget install --id Cloudflare.cloudflared) para links sem tela de senha!" -ForegroundColor DarkGray
      }
      Write-Host "  [1] Sim, abrir tunel HTTPS com npx localtunnel (rapido, sem instalar nada)"
      Write-Host "  [2] Nao, usar apenas Local / Wi-Fi"
      $tChoice = Read-Host "Opcao (padrao 1)"
      if ($tChoice -eq '2') {
        $chosenTunnel = 'none'
      } else {
        $chosenTunnel = 'localtunnel'
      }
    }
  }

  if ($chosenTunnel -eq 'cloudflared') {
    if (-not $cloudflaredPath) {
      Write-Warn "cloudflared nao encontrado. Instale com: winget install --id Cloudflare.cloudflared"
      Write-Host "Mantendo servidor ativo localmente. Pressione Ctrl+C para encerrar." -ForegroundColor Gray
      while ($true) {
        if ($serverProcess -and $serverProcess.HasExited) { break }
        Start-Sleep -Seconds 1
      }
      return
    }
    Write-Step "7. Abrindo tunel HTTPS via Cloudflare (procure a URL https://...trycloudflare.com abaixo)"
    Write-Host "Use 127.0.0.1:$Port para evitar conflito IPv4/IPv6 no Windows. Pressione Ctrl+C para encerrar." -ForegroundColor Gray
    & $cloudflaredPath tunnel --url "http://127.0.0.1:$Port"
  } elseif ($chosenTunnel -eq 'ssh') {
    $sshCmd = Get-Command 'ssh' -ErrorAction SilentlyContinue
    if (-not $sshCmd) {
      Write-Warn "OpenSSH (ssh) nao encontrado. Mantendo apenas acesso local."
    } else {
      Write-Step "7. Abrindo tunel HTTPS via SSH (localhost.run)"
      Write-Host "Copie o link https://...lhr.life exibido abaixo. Pressione Ctrl+C para encerrar." -ForegroundColor Gray
      & $sshCmd.Source -o StrictHostKeyChecking=accept-new -o ServerAliveInterval=30 -R "80:127.0.0.1:$Port" nokey@localhost.run
    }
  } elseif ($chosenTunnel -eq 'localtunnel') {
    if (-not $npxExe) {
      Write-Warn "npx nao encontrado para iniciar localtunnel. Mantendo apenas acesso local."
    } else {
      $pubIp = Get-PublicIPv4
      Write-Step "7. Abrindo tunel HTTPS via Localtunnel"
      Write-Host "ATENCAO PARA OS 5 JOGADORES:" -ForegroundColor Yellow
      Write-Host "  O Localtunnel exibe uma pagina inicial pedindo 'Tunnel Password' na primeira visita." -ForegroundColor Yellow
      Write-Host "  Nota: o relay gratuito do loca.lt pode retornar 503 em previews do WhatsApp; prefira cloudflared." -ForegroundColor Yellow
      if ($pubIp) {
        Write-Host "  Senha do Tunel (seu IP publico atual): $pubIp" -ForegroundColor Cyan
      } else {
        Write-Host "  Acesse https://loca.lt/mytunnelpassword neste PC para copiar a senha (seu IP publico)." -ForegroundColor Cyan
      }
      Write-Host "  Envie o link https://...loca.lt junto com essa senha para os jogadores!" -ForegroundColor Yellow
      Write-Host "Pressione Ctrl+C para encerrar o tunel e o servidor.`n" -ForegroundColor Gray

      $ltArgs = @('--yes', 'localtunnel', '--port', "$Port", '--local-host', '127.0.0.1')
      if ($Subdomain -and $Subdomain.Trim().Length -gt 0) {
        $ltArgs += @('--subdomain', $Subdomain.Trim())
      }
      try {
        & $npxExe @ltArgs
        if ($LASTEXITCODE -ne 0) {
          Write-Warn "Localtunnel encerrou com codigo $LASTEXITCODE."
        }
      } catch {
        Write-Warn "Nao foi possivel iniciar o Localtunnel: $($_.Exception.Message)"
      }
    }
    Write-Host "`nTunel fechado. Servidor local ainda ativo na porta $Port. Pressione Ctrl+C para encerrar." -ForegroundColor Gray
    while ($true) {
      if ($serverProcess -and $serverProcess.HasExited) { break }
      Start-Sleep -Seconds 1
    }
  } else {
    Write-Host "Servidor ativo apenas localmente. Pressione Ctrl+C para encerrar." -ForegroundColor Gray
    while ($true) {
      if ($serverProcess -and $serverProcess.HasExited) { break }
      Start-Sleep -Seconds 1
    }
  }
} finally {
  if ($serverProcess -and -not $serverProcess.HasExited) {
    Write-Host "`nEncerrando servidor Next.js (PID $($serverProcess.Id))..." -ForegroundColor Yellow
    Stop-Process -Id $serverProcess.Id -Force -ErrorAction SilentlyContinue
    Write-Ok "Servidor encerrado. A memoria das cronicas continua salva em .data\chronicle-db.json."
  }
}
