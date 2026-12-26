# Keep the Keystone server running on Windows (beta / home server).
# Start it at logon with scripts\install-server-task.ps1, or run it by hand:
#   powershell -ExecutionPolicy Bypass -File scripts\run-server.ps1
# It restarts the server if it stops, and pauses while an update runs
# (scripts/update.sh writes target/keystone-update.lock).
param([string]$Root = "")
$ErrorActionPreference = 'Continue'
if (-not $Root) { $Root = Split-Path -Parent $PSScriptRoot }
$root = (Resolve-Path -LiteralPath $Root).Path
$exe = Join-Path $root 'target\release\keystone-server.exe'
$oldExe = Join-Path $root 'target\release\keystone.exe'
$log = Join-Path $root 'target\server-live.log'
$err = Join-Path $root 'target\server-live.error.log'
$lock = Join-Path $root 'target\keystone-update.lock'
Set-Location -LiteralPath $root

# Read the port from .env so the health check follows the server setting.
$port = '3000'
$envFile = Join-Path $root '.env'
if (Test-Path -LiteralPath $envFile) {
    foreach ($line in Get-Content -LiteralPath $envFile) {
        if ($line -match '^\s*(export\s+)?KEYSTONE_PORT\s*=\s*(.*?)\s*$') { $port = $Matches[2].Trim('"').Trim([char]39) }
    }
}
$healthUrl = "http://127.0.0.1:$port/api/health"

function Test-ServerUp {
    try {
        $resp = Invoke-WebRequest -UseBasicParsing -Uri $healthUrl -TimeoutSec 2
        return ($resp.StatusCode -eq 200)
    } catch { return $false }
}

while ($true) {
    if (Test-Path -LiteralPath $lock) {
        Start-Sleep -Seconds 1
        continue
    }
    if (-not (Test-Path -LiteralPath $exe)) {
        if (Test-Path -LiteralPath $oldExe) { $exe = $oldExe } else { Start-Sleep -Seconds 10; continue }
    }
    if (-not (Test-ServerUp)) {
        $proc = Start-Process -FilePath $exe -ArgumentList 'serve' -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput $log -RedirectStandardError $err -PassThru
        # Wait for the server to stop. When an update starts, it creates the lock and
        # then stops this process; the next loop waits until the update finishes.
        while (-not $proc.HasExited) {
            Start-Sleep -Milliseconds 500
            if ((Test-Path -LiteralPath $lock) -and -not (Test-ServerUp)) { break }
        }
        if (-not $proc.HasExited) { $proc.WaitForExit() }
    }
    Start-Sleep -Seconds 5
}
