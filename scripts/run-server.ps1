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
        # Create the server through WMI: it starts hidden in its own session.
        $started = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{
            CommandLine = '"' + $exe + '" serve'
            CurrentDirectory = $root
        }
        if ($started.ReturnValue -ne 0) {
            Write-Warning "Could not start the Keystone server (WMI code $($started.ReturnValue))."
            Start-Sleep -Seconds 10
            continue
        }
        for ($i = 0; $i -lt 20; $i++) {
            Start-Sleep -Milliseconds 500
            if (Test-ServerUp) { break }
        }
    }
    Start-Sleep -Seconds 5
}
