# Kitmi prototype launcher (Windows PowerShell).
# Usage:  powershell -ExecutionPolicy Bypass -File .\start.ps1
# Installs dependencies on first run, then starts the local dev server at http://127.0.0.1:5173/
# Everything runs locally; nothing is deployed or sent anywhere.
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot 'app')

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host 'Node.js was not found. Install Node.js 20+ from https://nodejs.org and re-run this script.' -ForegroundColor Red
  exit 1
}
if (-not (Test-Path 'node_modules')) {
  Write-Host 'Installing dependencies (first run only)...'
  npm install
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
# Another app (e.g. the old LegoAI copy) holding port 5173 would make the browser show that app instead.
$busy = Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($busy) {
  $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$($busy.OwningProcess)"
  Write-Host ''
  Write-Host 'Another program is already using http://127.0.0.1:5173/ :' -ForegroundColor Yellow
  Write-Host "  $($proc.CommandLine)"
  $answer = Read-Host 'Stop it so Kitmi can start? (Y/N)'
  if ($answer -match '^[Yy]') { Stop-Process -Id $busy.OwningProcess -Force; Start-Sleep -Seconds 1 }
  else { Write-Host 'Kitmi was not started. Close the other app first.' -ForegroundColor Red; exit 1 }
}
Write-Host ''
Write-Host 'Kitmi prototype: http://127.0.0.1:5173/' -ForegroundColor Green
Write-Host 'Business dashboard:  open business-dashboard\index.html directly in your browser'
Write-Host 'Press Ctrl+C to stop.'
Start-Process 'http://127.0.0.1:5173/'
npm run dev
