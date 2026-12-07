# Hospedagem grátis a partir do SEU computador Windows, sem abrir portas no roteador.
# Liga o servidor e cria um túnel Cloudflare (trycloudflare.com). Não precisa de conta.
# Uso (PowerShell, na pasta do repositório):  powershell -ExecutionPolicy Bypass -File deploy\tunel-cloudflare.ps1
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
$porta = if ($env:PORT) { $env:PORT } else { "7171" }
$cf = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cf) {
  Write-Host "Baixando cloudflared..."
  Invoke-WebRequest -Uri "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe" -OutFile "cloudflared.exe"
  $cf = ".\cloudflared.exe"
}
node build.js
$env:PORT = $porta
$srv = Start-Process -FilePath "node" -ArgumentList "server/server.js" -PassThru -NoNewWindow
Start-Sleep -Seconds 2
Write-Host "Procure abaixo a linha com https://....trycloudflare.com e mande para os amigos. Ctrl+C encerra."
try { & $cf tunnel --no-autoupdate --url "http://localhost:$porta" } finally { Stop-Process -Id $srv.Id -ErrorAction SilentlyContinue }
