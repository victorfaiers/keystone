# Install the Keystone server to start at logon and stay running on Windows.
# Run once from the project folder:
#   powershell -ExecutionPolicy Bypass -File scripts\install-server-task.ps1
# It uses the current user, so it needs no administrator rights. The server
# restarts by itself after a crash and after an update.
# If Windows refuses to create a scheduled task, it adds a Startup folder
# shortcut that runs the same keep-alive script at logon instead.
param([string]$TaskName = "KeystoneServer")
$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$runner = Join-Path $root "scripts\run-server.ps1"
if (-not (Test-Path $runner)) { throw "scripts\run-server.ps1 was not found." }
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$runner`"" -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -AtLogOn
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit ([TimeSpan]::Zero)
try {
    Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
    Start-ScheduledTask -TaskName $TaskName
    Write-Host "Keystone server task '$TaskName' is installed and started."
} catch {
    Write-Host "Windows refused the scheduled task ($($_.Exception.Message))."
    Write-Host "Adding a Startup folder shortcut instead."
    $startup = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\Startup"
    New-Item -ItemType Directory -Force -Path $startup | Out-Null
    $shell = New-Object -ComObject WScript.Shell
    $link = $shell.CreateShortcut((Join-Path $startup "Keystone Server.lnk"))
    $link.TargetPath = "powershell.exe"
    $link.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$runner`""
    $link.WorkingDirectory = $root
    $link.WindowStyle = 7
    $link.Description = "Start the Keystone server at logon"
    $link.Save()
    Write-Host "Startup shortcut 'Keystone Server.lnk' is installed. It runs at the next logon."
}
Write-Host "It runs $runner at logon. Open http://localhost:3000 to check it."
