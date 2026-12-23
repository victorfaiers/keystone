# Update Keystone on Windows (PowerShell, in the project folder).
# Pulls the latest code when this is a git clone, bumps the version (+0.01),
# rebuilds the engine, website, web app and server, then restarts the running
# server and checks its new version. Your data is not touched.
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

if (Test-Path ".git") {
  Write-Host "== Pulling the latest version ==" -ForegroundColor Green
  git pull --ff-only
  if ($LASTEXITCODE -ne 0) { throw "git pull failed. Commit or stash local changes, then run this again." }
} else {
  Write-Host "== Not a git checkout, so there is nothing to pull. Rebuilding this folder instead. ==" -ForegroundColor Yellow
}

Write-Host "== Bumping the version (+0.01) ==" -ForegroundColor Green
node scripts/version.mjs --bump
if ($LASTEXITCODE -ne 0) { throw "Version bump failed." }
$newVersion = (node scripts/version.mjs --show).Trim()

# Read port and data dir from .env (fall back to defaults).
$port = "3000"
$dataDir = ".keystone-data"
if (Test-Path ".env") {
  foreach ($line in Get-Content ".env") {
    if ($line -match '^\s*KEYSTONE_PORT\s*=\s*(.+?)\s*$') { $port = $Matches[1].Trim('"').Trim("'") }
    if ($line -match '^\s*KEYSTONE_DATA_DIR\s*=\s*(.+?)\s*$') { $dataDir = $Matches[1].Trim('"').Trim("'") }
  }
}

# Back up all accounts and workspaces before rebuilding, so a bad update can be undone.
$backupBin = "target\release\keystone.exe"
if (-not (Test-Path $backupBin)) { $backupBin = "target\debug\keystone.exe" }
if ((Test-Path (Join-Path $dataDir "keystone.db")) -and (Test-Path $backupBin)) {
  Write-Host "== Backing up all accounts before the update ==" -ForegroundColor Green
  & $backupBin backup --data-dir $dataDir
  if ($LASTEXITCODE -ne 0) { Write-Host "Warning: automatic backup failed. Continuing with the update." -ForegroundColor Yellow }
}

Write-Host "== Rebuilding engine, website, web app and server ==" -ForegroundColor Green
$env:KEYSTONE_SKIP_VERSION_BUMP = "1"
bash scripts/setup.sh
if ($LASTEXITCODE -ne 0) { throw "Build failed." }

$pidFile = Join-Path $dataDir "keystone.pid"
$healthUrl = "http://127.0.0.1:$port/api/health"

Write-Host "== Restarting the server ==" -ForegroundColor Green
if (Test-Path $pidFile) {
  $oldPid = (Get-Content $pidFile -Raw).Trim()
  if ($oldPid -match '^\d+$') {
    $proc = Get-Process -Id ([int]$oldPid) -ErrorAction SilentlyContinue
    if ($proc -and $proc.ProcessName -like "keystone*") {
      Stop-Process -Id $proc.Id -Force
      Write-Host "  Stopped old server (pid $oldPid)."
    }
  }
  Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
}

New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
$bin = "target\release\keystone.exe"
if (-not (Test-Path $bin)) { $bin = "target\debug\keystone.exe" }
$log = Join-Path $dataDir "server.log"
$proc = Start-Process -FilePath (Join-Path (Get-Location) $bin) -ArgumentList "serve" -WorkingDirectory (Get-Location) -WindowStyle Hidden -RedirectStandardOutput $log -RedirectStandardError "$log.err" -PassThru

$ready = $false
for ($i = 0; $i -lt 40; $i++) {
  try {
    $health = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 2
    $ready = $true
    break
  } catch {
    Start-Sleep -Milliseconds 500
  }
}

if ($ready) {
  Write-Host ""
  Write-Host "Keystone v$($health.version) is running on http://localhost:$port" -ForegroundColor Green
  if ($health.version -ne $newVersion) {
    Write-Host "Warning: the rebuilt version is $newVersion but the server reports $($health.version)." -ForegroundColor Yellow
  }
  Write-Host "Reload the website and app to get the new version. Settings -> Data & updates shows both versions."
} else {
  Write-Host "The server did not answer on $healthUrl. Check $log and $log.err, then run: npm start" -ForegroundColor Red
  exit 1
}

Write-Host ""
Write-Host "Website and app: rebuilt (v$newVersion)"
Write-Host "Windows/Android packages: rebuild with npm run build:desktop  /  npm run build:android"
