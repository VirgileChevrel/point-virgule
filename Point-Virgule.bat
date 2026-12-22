@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Point-Virgule
where node >nul 2>nul || (echo Node.js manque : installe-le depuis https://nodejs.org puis relance. & pause & exit /b 1)
where python >nul 2>nul || (echo Python manque : installe-le depuis https://python.org en cochant "Add to PATH" puis relance. & pause & exit /b 1)
:demarrer
if not exist node_modules\.a-jour (echo Installation des composants, quelques minutes... & call npm install && echo ok> node_modules\.a-jour)
if not exist node_modules\.a-jour (echo L'installation a echoue : verifie ta connexion puis relance. & pause & exit /b 1)
if not exist .python-ok (python -m pip install -r requirements.txt && echo ok> .python-ok)
if not exist .python-ok (echo L'installation des modules Python a echoue. & pause & exit /b 1)
if not exist .raccourci powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([IO.Path]::Combine([Environment]::GetFolderPath('Desktop'),'Point-Virgule.lnk'));$s.TargetPath='%~dp0Point-Virgule.bat';$s.WorkingDirectory='%~dp0';$s.IconLocation='%~dp0appli\icone.ico';$s.WindowStyle=7;$s.Save()" >nul 2>nul
echo ok> .raccourci
node appli\serveur.mjs
if %errorlevel%==42 (echo Mise a jour installee, redemarrage... & goto demarrer)
pause
