Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
Name "Point-Virgule"
OutFile "Installer-Point-Virgule.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Point-Virgule"
SetCompressor /SOLID lzma
SetCompressorDictSize 64
BrandingText "Virgule"
VIProductVersion "2.10.0.0"
VIAddVersionKey "ProductName" "Point-Virgule"
VIAddVersionKey "CompanyName" "Virgule"
VIAddVersionKey "FileDescription" "Installateur de Point-Virgule"
VIAddVersionKey "FileVersion" "2.10.0"
VIAddVersionKey "LegalCopyright" "Virgule"
!define MUI_ICON "ressources/atelier/appli/icone.ico"
!define MUI_UNICON "ressources/atelier/appli/icone.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Installer Point-Virgule"
!define MUI_WELCOMEPAGE_TEXT "Point-Virgule monte tes vidéos avec Claude.$\r$\n$\r$\nL'installation ne demande pas de droits administrateur. Node.js et Python sont inclus. Seul Claude Code s'installe à part, l'appli te guidera.$\r$\n$\r$\nTes projets seront rangés dans ton dossier utilisateur, dans « Point-Virgule »."
!define MUI_FINISHPAGE_TITLE "Point-Virgule est installé"
!define MUI_FINISHPAGE_TEXT "Tu le retrouves sur le Bureau et dans le menu Démarrer."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Point-Virgule.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Ouvrir Point-Virgule"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "French"
!define DESINST "Software\Microsoft\Windows\CurrentVersion\Uninstall\Point-Virgule"
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "Point-Virgule demande un Windows 64 bits."
    Abort
  ${EndIf}
  ${IfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "Point-Virgule demande Windows 10 ou plus récent."
    Abort
  ${EndIf}
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Point-Virgule"
FunctionEnd
Section
  nsExec::Exec 'taskkill /IM Point-Virgule.exe /T /F'
  Sleep 800
  RMDir /r "$INSTDIR"
  SetOutPath "$INSTDIR"
  File /r "sortie/Point-Virgule-win32-x64/*.*"
  WriteUninstaller "$INSTDIR\Desinstaller.exe"
  CreateShortcut "$DESKTOP\Point-Virgule.lnk" "$INSTDIR\Point-Virgule.exe"
  CreateShortcut "$SMPROGRAMS\Point-Virgule.lnk" "$INSTDIR\Point-Virgule.exe"
  WriteRegStr HKCU "${DESINST}" "DisplayName" "Point-Virgule"
  WriteRegStr HKCU "${DESINST}" "DisplayVersion" "2.10.0"
  WriteRegStr HKCU "${DESINST}" "Publisher" "Virgule"
  WriteRegStr HKCU "${DESINST}" "DisplayIcon" "$INSTDIR\Point-Virgule.exe"
  WriteRegStr HKCU "${DESINST}" "UninstallString" '"$INSTDIR\Desinstaller.exe"'
  WriteRegDWORD HKCU "${DESINST}" "NoModify" 1
  WriteRegDWORD HKCU "${DESINST}" "NoRepair" 1
SectionEnd
Section "Uninstall"
  nsExec::Exec 'taskkill /IM Point-Virgule.exe /T /F'
  Sleep 800
  RMDir /r "$LOCALAPPDATA\Programs\Point-Virgule"
  Delete "$DESKTOP\Point-Virgule.lnk"
  Delete "$SMPROGRAMS\Point-Virgule.lnk"
  DeleteRegKey HKCU "${DESINST}"
SectionEnd
