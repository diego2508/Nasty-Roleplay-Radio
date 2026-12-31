@echo off
setlocal
cd /d "%~dp0"
echo Publicar CentralVoz en Cloudflare Workers
echo Se enviaran departamentos, radios, claves de radio y nombres de caso.
echo El sitio sera publico con acceso al servicio mediante clave.
echo Usa una cuenta propia con plan gratuito y sin otro Worker llamado radio-ejemplo.
choice /m "Continuar"
if errorlevel 2 exit /b
if not exist node_modules\ws call npm.cmd ci
node server.cjs --assets
if errorlevel 1 goto failed
if not exist privado\central.json (
  echo Primero ejecuta Iniciar.cmd una vez y cierra su ventana.
  goto failed
)
node nube.cjs
if errorlevel 1 goto failed
call npx.cmd --yes wrangler@4.177.0 login
if errorlevel 1 goto failed
call npx.cmd --yes wrangler@4.177.0 deploy --secrets-file privado/nube.json --keep-vars
if errorlevel 1 goto failed
echo Guarda la URL workers.dev de arriba y abrela en PC y Android.
node nube.cjs --show
pause
exit /b
:failed
echo No se pudo confirmar la publicacion. Revisa el mensaje anterior.
pause
