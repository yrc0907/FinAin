$ErrorActionPreference = "Stop"

$frontendPath = Split-Path -Parent $PSScriptRoot
$repoRoot = Split-Path -Parent $frontendPath
$helperPath = Join-Path $PSScriptRoot "dev-environment.mjs"
$tempConfigPath = Join-Path $frontendPath "src-tauri\\tauri.dev.generated.json"

$devEnvironment = node $helperPath --repo-root $repoRoot --frontend-path $frontendPath | ConvertFrom-Json

$env:FINAIN_APP_SLUG = [string]$devEnvironment.appSlug
$env:FINAIN_BACKEND_HOST = [string]$devEnvironment.host
$env:FINAIN_BACKEND_PORT = [string]$devEnvironment.backendPort
$env:FINAIN_VITE_HOST = [string]$devEnvironment.host
$env:FINAIN_VITE_PORT = [string]$devEnvironment.frontendPort
$env:FINAIN_VITE_HMR_PORT = [string]$devEnvironment.hmrPort
$env:VITE_FINAIN_BACKEND_URL = [string]$devEnvironment.backendUrl

$devEnvironment.tauriConfig | ConvertTo-Json -Depth 8 | Set-Content -Path $tempConfigPath -NoNewline

Write-Host "Frontend dev server: $($devEnvironment.frontendUrl)"
Write-Host "Backend API: $($devEnvironment.backendUrl)"

try {
  pnpm tauri dev --config $tempConfigPath
} finally {
  if (Test-Path $tempConfigPath) {
    Remove-Item -LiteralPath $tempConfigPath -Force
  }
}
