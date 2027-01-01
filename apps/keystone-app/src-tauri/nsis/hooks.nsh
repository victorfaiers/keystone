; Keystone NSIS hooks: make install, update and uninstall work on the first try.
;
; Tauri includes this file in installer.nsi. The hooks stop any Keystone process
; that is still running (the app, a stale copy or the updater helper), so files
; are never locked while they are replaced or removed.
; User data in the app data folder is never touched here.

!macro KEYSTONE_STOP_RUNNING
  DetailPrint "Closing Keystone before continuing..."
  nsExec::ExecToLog '"$SYSDIR\taskkill.exe" /F /IM keystone-app.exe /T'
  Pop $0
  nsExec::ExecToLog '"$SYSDIR\taskkill.exe" /F /IM Keystone.exe /T'
  Pop $0
  ; Give Windows a moment to release file handles, then stop anything that restarted.
  Sleep 1200
  nsExec::ExecToLog '"$SYSDIR\taskkill.exe" /F /IM keystone-app.exe /T'
  Pop $0
  nsExec::ExecToLog '"$SYSDIR\taskkill.exe" /F /IM Keystone.exe /T'
  Pop $0
  Sleep 600
!macroend

!macro NSIS_HOOK_PREINSTALL
  !insertmacro KEYSTONE_STOP_RUNNING
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ; The installed app is started again by the update helper on in-app updates.
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro KEYSTONE_STOP_RUNNING
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ; Remove leftover files from an in-app update so a fresh install starts clean.
  RMDir /r "$TEMP\keystone-update"
!macroend
