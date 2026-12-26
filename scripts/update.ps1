# Update Keystone on Windows (PowerShell, in the project folder).
# Pulls the newest code from GitHub, backs up the database, rebuilds the engine,
# website, web app and server, then starts the new server and checks its version.
# Your data is not touched.
#
#   powershell -ExecutionPolicy Bypass -File scripts\update.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\update.ps1 -Check
#   (Settings -> Data & updates -> Server admin runs this with -FromServer.)
#
# The version comes from the repository (committed and pushed to GitHub). This
# script never bumps the version, so the checkout stays clean for the next pull.
param(
  [switch]$FromServer,
  [int]$OldPid = 0,
  [switch]$Check
)
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
$root = (Get-Location).Path
$env:KEYSTONE_SKIP_VERSION_BUMP = "1"

# The scheduled task or server may start with a short PATH. Add the usual tool folders.
foreach ($extra in @("$env:ProgramFiles\nodejs", "$env:APPDATA\npm", (Join-Path $root ".toolchain\cargo\bin"))) {
  if ((Test-Path $extra) -and ($env:Path -notlike "*$extra*")) { $env:Path = "$extra;$env:Path" }
}

function Read-EnvValue([string]$name, [string]$default) {
  $value = $default
  if (Test-Path ".env") {
    foreach ($line in Get-Content ".env") {
      if ($line -match "^\s*(export\s+)?$name\s*=\s*(.*?)\s*$") { $value = $Matches[2].Trim('"').Trim([char]39) }
    }
  }
  if ($value) { return $value } else { return $default }
}

function Get-LiveVersion {
  try { return (Invoke-RestMethod -Uri $healthUrl -TimeoutSec 2).version } catch { return "" }
}

$port = Read-EnvValue "KEYSTONE_PORT" "3000"
$dataDir = Read-EnvValue "KEYSTONE_DATA_DIR" ".keystone-data"
$healthUrl = "http://127.0.0.1:$port/api/health"
$rootData = Join-Path $root $dataDir
$lock = Join-Path $root "target\keystone-update.lock"

function Test-PortUp {
  try {
    $resp = Invoke-WebRequest -UseBasicParsing -Uri $healthUrl -TimeoutSec 2
    return ($resp.StatusCode -eq 200)
  } catch { return $false }
}

# --- git: fetch the newest code first, before stopping anything ---
$isGit = (Test-Path ".git")
if (-not $isGit) {
  if ($FromServer -or $Check) {
    Write-Host "The server folder is not a git checkout, so it cannot pull updates from GitHub."
    exit 1
  }
  Write-Host "== Not a git checkout, so there is nothing to pull. Rebuilding this folder instead. ==" -ForegroundColor Yellow
} else {
  $branch = (git rev-parse --abbrev-ref HEAD).Trim()
  $configuredRemote = (git config "branch.$branch.remote")
  if ($configuredRemote) { $remote = $configuredRemote.Trim() } else { $remote = "origin" }
  $merge = (git config "branch.$branch.merge")
  if ($merge) { $branchName = $merge.Trim() -replace '^refs/heads/', '' } else { $branchName = $branch }
  $upstream = "$remote/$branchName"
  Write-Host "== Fetching the latest version from $upstream ==" -ForegroundColor Green
  git fetch --quiet --prune $remote
  if ($LASTEXITCODE -ne 0) { throw "git fetch failed. Check that this computer can reach GitHub." }
  $dirty = (git status --porcelain --untracked-files=no)
  if ($dirty) { throw "The server folder has local changes. Clean them first (git status), then try again." }
  $headSha = (git rev-parse HEAD).Trim()
  $upSha = (git rev-parse $upstream).Trim()
  if ($Check) {
    if ($headSha -eq $upSha) {
      Write-Host "Server is up to date (v$(node scripts/version.mjs --show))."
    } else {
      Write-Host "Update available: $(git rev-parse --short HEAD) -> $(git rev-parse --short $upstream)."
    }
    exit 0
  }
  if ($FromServer -and $headSha -eq $upSha) {
    Write-Host "Already up to date with $upstream."
    exit 0
  }
  Write-Host "== Pulling the latest version ==" -ForegroundColor Green
  git merge --ff-only $upstream
  if ($LASTEXITCODE -ne 0) { throw "Could not fast-forward to $upstream. Clean or reset the server folder, then try again." }
}

# Pause the background server runner (scripts\run-server.ps1) while we rebuild.
New-Item -ItemType Directory -Force -Path (Join-Path $root "target") | Out-Null
New-Item -ItemType File -Force -Path $lock | Out-Null

function Remove-Lock { Remove-Item -LiteralPath $lock -Force -ErrorAction SilentlyContinue }

function Get-ServerBinary {
  foreach ($candidate in @("target\release\keystone.exe", "target\debug\keystone.exe")) {
    if (Test-Path $candidate) { return (Join-Path $root $candidate) }
  }
  return $null
}

function Start-Keystone {
  $bin = Get-ServerBinary
  if (-not $bin) { Write-Host "The Keystone server is not built yet. Run: npm run setup" -ForegroundColor Red; return $false }
  New-Item -ItemType Directory -Force -Path $rootData | Out-Null
  $log = Join-Path $rootData "server.log"
  $err = Join-Path $rootData "server.log.err"
  Start-Process -FilePath $bin -ArgumentList "serve" -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput $log -RedirectStandardError $err | Out-Null
  return $true
}

$exitCode = 0
try {
  # Back up all accounts and workspaces before rebuilding, safe while the old server runs.
  $oldBin = Get-ServerBinary
  if ((Test-Path (Join-Path $rootData "keystone.db")) -and $oldBin) {
    Write-Host "== Backing up all accounts before the update ==" -ForegroundColor Green
    & $oldBin backup --data-dir $dataDir
    if ($LASTEXITCODE -ne 0) { Write-Host "Warning: automatic backup failed. Continuing with the update." -ForegroundColor Yellow }
  }

  Write-Host "== Stopping the old server ==" -ForegroundColor Green
  if ($FromServer) { Start-Sleep -Seconds 2 }
  $killIds = @()
  if ($OldPid -gt 0) { $killIds += $OldPid }
  $pidFile = Join-Path $rootData "keystone.pid"
  if (Test-Path $pidFile) {
    $raw = (Get-Content $pidFile -Raw).Trim()
    if ($raw -match '^\d+$' -and ([int]$raw -ne $OldPid)) { $killIds += [int]$raw }
  }
  foreach ($killId in $killIds) {
    $proc = Get-Process -Id $killId -ErrorAction SilentlyContinue
    if ($proc -and $proc.ProcessName -like "keystone*") {
      Stop-Process -Id $proc.Id -Force
      Write-Host "  Stopped old server (pid $killId)."
    }
  }
  Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
  for ($i = 0; $i -lt 20; $i++) {
    if (-not (Test-PortUp)) { break }
    Start-Sleep -Milliseconds 500
  }
  if (Test-PortUp) { throw "Another Keystone server still answers on $healthUrl. Stop it, then try again." }

  Write-Host "== Rebuilding engine, website, web app and server ==" -ForegroundColor Green
  $bash = (Get-Command bash -ErrorAction SilentlyContinue).Source
  if (-not $bash) {
    foreach ($candidate in @("$env:ProgramFiles\Git\bin\bash.exe", "${env:ProgramFiles(x86)}\Git\bin\bash.exe", "$env:LOCALAPPDATA\Programs\Git\bin\bash.exe")) {
      if (Test-Path $candidate) { $bash = $candidate; break }
    }
  }
  if (-not $bash) { throw "Git Bash (bash.exe) was not found. Install Git for Windows so the build script can run." }
  & $bash scripts/setup.sh
  if ($LASTEXITCODE -ne 0) {
    Write-Host "Build failed. Starting the existing server again..." -ForegroundColor Red
    Start-Keystone | Out-Null
    throw "Build failed."
  }

  Write-Host "== Starting the new server ==" -ForegroundColor Green
  if (-not (Start-Keystone)) { throw "Could not start the server." }
  $ready = $false
  for ($i = 0; $i -lt 120; $i++) {
    if (Test-PortUp) { $ready = $true; break }
    Start-Sleep -Milliseconds 500
  }
  if (-not $ready) {
    Write-Host "The server did not answer on $healthUrl. Check the logs in $dataDir." -ForegroundColor Red
    $exitCode = 1
  } else {
    Remove-Lock
    $newVersion = (node scripts/version.mjs --show).Trim()
    $liveVersion = Get-LiveVersion
    Write-Host ""
    Write-Host "Keystone v$liveVersion is running on http://localhost:$port" -ForegroundColor Green
    if ($liveVersion -and $liveVersion -ne $newVersion) {
      Write-Host "Error: the rebuilt version is $newVersion but the server reports $liveVersion." -ForegroundColor Red
      $exitCode = 1
    } else {
      Write-Host "Reload the website and app to get the new version. Settings -> Data & updates shows both versions."
      Write-Host "Website and app: rebuilt (v$newVersion)"
    }
  }
} catch {
  Write-Host $_.Exception.Message -ForegroundColor Red
  $exitCode = 1
} finally {
  Remove-Lock
}
exit $exitCode
