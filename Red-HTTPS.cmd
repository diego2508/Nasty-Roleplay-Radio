@echo off
setlocal
cd /d "%~dp0"
if not exist node_modules\ws call npm.cmd ci
echo Para una red con proxy HTTPS ya configurado.
echo Escribe la URL HTTPS de la central sin barra final.
set /p "PUBLIC_ORIGIN=URL: "
node server.cjs
pause
