<#
  Sube Ruta Mortal al servidor de Oracle y lo reinicia, desde Windows (sin GitHub).

  Uso:
    .\scripts\deploy.ps1 -Server ubuntu@123.45.67.89 -Key C:\Users\yo\.ssh\oracle.key
    .\scripts\deploy.ps1 -Setup ...   # la primera vez: instala Docker y abre el firewall

  Para no escribir los datos cada vez, copiá scripts\deploy.config.example.ps1 a
  scripts\deploy.config.ps1 y completalo (ese archivo no se sube a git).
#>
param(
  [string]$Server,
  [string]$Key,
  [string]$AppDir = "/opt/ruta-mortal",
  [switch]$Setup
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

$config = Join-Path $PSScriptRoot "deploy.config.ps1"
if (Test-Path $config) { . $config }
if (-not $Server) { $Server = $DeployServer }
if (-not $Key) { $Key = $DeployKey }
if (-not $Server) { throw "Falta -Server (ej: ubuntu@123.45.67.89) o completar scripts\deploy.config.ps1" }

$sshArgs = @("-o", "StrictHostKeyChecking=accept-new")
if ($Key) { $sshArgs += @("-i", $Key) }

if ($Setup) {
  Write-Host "==> Preparando el servidor (Docker + firewall)" -ForegroundColor Cyan
  & scp @sshArgs (Join-Path $root "deploy\setup-server.sh") "${Server}:/tmp/setup-server.sh"
  if ($LASTEXITCODE) { throw "No se pudo copiar setup-server.sh" }
  & ssh @sshArgs $Server "sed -i 's/\r$//' /tmp/setup-server.sh && APP_DIR=$AppDir bash /tmp/setup-server.sh"
  if ($LASTEXITCODE) { throw "Falló la preparación del servidor" }
}

Write-Host "==> Empaquetando" -ForegroundColor Cyan
$tgz = Join-Path $env:TEMP "ruta-mortal.tgz"
if (Test-Path $tgz) { Remove-Item $tgz -Force }
& tar -czf $tgz --exclude=.git --exclude=node_modules --exclude=.env --exclude=deploy.config.ps1 -C $root .
if ($LASTEXITCODE) { throw "No se pudo empaquetar" }

Write-Host "==> Subiendo a $Server" -ForegroundColor Cyan
& scp @sshArgs $tgz "${Server}:/tmp/ruta-mortal.tgz"
if ($LASTEXITCODE) { throw "No se pudo subir el paquete" }

Write-Host "==> Instalando y reiniciando" -ForegroundColor Cyan
$remote = "set -e; rm -rf /tmp/rm-release; mkdir -p /tmp/rm-release; tar xzf /tmp/ruta-mortal.tgz -C /tmp/rm-release; " +
  "rsync -a --delete --exclude .env /tmp/rm-release/ $AppDir/; sed -i 's/\r$//' $AppDir/deploy/*.sh; bash $AppDir/deploy/update.sh"
& ssh @sshArgs $Server $remote
if ($LASTEXITCODE) { throw "Falló el deploy en el servidor" }

$hostOnly = ($Server -split "@")[-1]
Write-Host "==> Listo: http://$hostOnly" -ForegroundColor Green
