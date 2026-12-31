@echo off
setlocal
cd /d "%~dp0"
if not exist privado\nube.json (
  echo No hay claves de nube en esta copia.
  pause
  exit /b 1
)
echo CentralVoz - Acceso a la NUBE
echo 1. Entrar como administrador en esta PC
echo 2. Copiar la clave de acceso para los jugadores
echo 3. Mostrar ambas claves en privado
echo 4. Salir
echo La opcion 1 o 2 copia la clave al portapapeles. Borrala despues de usarla.
choice /c 1234 /n /m "Elige una opcion: "
if errorlevel 4 exit /b
if errorlevel 3 goto mostrar
set "ROL=MEMBER"
if not errorlevel 2 set "ROL=ADMIN"
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $c=Get-Content -Raw -LiteralPath 'privado\nube.json' | ConvertFrom-Json; $v=$c.($env:ROL); if ([string]::IsNullOrWhiteSpace($v)) {exit 1}; Set-Clipboard -Value $v"
if errorlevel 1 goto mostrar
if "%ROL%"=="ADMIN" (
  echo Clave privada copiada. En la pagina pulsa Ctrl+A y Ctrl+V en Clave de acceso.
  start "" "https://centralvoz-b74d19.entral-oz.workers.dev/"
) else (
  echo Clave de ACCESO copiada. Compartela solo con tus jugadores.
)
pause
exit /b
:mostrar
node -e "const c=require('./privado/nube.json'); console.log('Equipo: '+c.MEMBER+'\nAdministracion (privada): '+c.ADMIN)"
pause
