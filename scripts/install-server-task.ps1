# Install the Keystone server to start at logon and stay running on Windows.
# Run once from the project folder:
#   powershell -ExecutionPolicy Bypass -File scripts\install-server-task.ps1
# It uses the current user, so it needs no administrator rights. The server
# restarts by itself after a crash and after an update.
param([string]$TaskName = "KeystoneServer")
$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$runner = Join-Path $root "scripts\run-server.ps1"
if (-not (Test-Path $runner)) { throw "scripts\run-server.ps1 was not found." }
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$runner`"" -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -AtLogOn
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit ([TimeSpan]::Zero)
Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
Start-ScheduledTask -TaskName $TaskName
Write-Host "Keystone server task '$TaskName' is installed and started."
Write-Host "It runs $runner at logon. Open http://localhost:3000 to check it."
