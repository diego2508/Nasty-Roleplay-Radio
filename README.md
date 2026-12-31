# Nasty Roleplay Radio

Radio independiente de voz y chat para Windows y navegadores. Incluye activación por voz, control manual y radios por departamento. Consulta [instalación y uso](LEEME.md).

## Compilación de Windows

Código bajo [licencia MIT](LICENSE). Las fuentes y los iconos conservan sus licencias. La aplicación se conecta a [Nasty Roleplay Radio](https://centralvoz-b74d19.entral-oz.workers.dev/). Esta rama usa efectos sintéticos, distintos del sonido de la versión 2.3.2 en servicio.

En Windows x64 con Node.js 24:

```powershell
npm ci
npm ci --prefix escritorio
node server.cjs --assets
node efectos.cjs
node --test voz-test.cjs escritorio/ptt-test.cjs
npm run build --prefix escritorio
```

En GitHub, abre **Actions → Compilar radio → ejecución → Artifacts** para descargar el instalador de prueba y su suma SHA-256. El flujo no publica versiones ni modifica el servicio. Para desinstalar usa Configuración → Aplicaciones → Aplicaciones instaladas → CentralVoz.

Para tu propio servidor configura `wrangler.jsonc` y sustituye el dominio de Nasty Roleplay en `escritorio/main.cjs`, `public/_headers` y `Mis-claves.cmd` antes de compilar o usar el asistente de claves. Nunca publiques `privado/`.

## Privacidad

Al conectar se envían nombre y clave al servidor de radio. El chat y la presencia se comparten con el grupo; la voz viaja por WebRTC entre participantes, que pueden conocer las direcciones de red de otros usuarios. La configuración de nube usa Cloudflare para señalización y STUN. Consulta los límites y la privacidad en la guía.

## Code signing policy

El responsable del repositorio, [diego2508](https://github.com/diego2508), revisa las contribuciones y aprueba las versiones. Las compilaciones actuales carecen de firma digital. SignPath Foundation todavía no ha aprobado este proyecto. Consulta la [política de privacidad](#privacidad) y la [política de Cloudflare](https://www.cloudflare.com/privacypolicy/).
