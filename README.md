# Nasty Roleplay Radio

Radio independiente de voz y chat para Windows y navegadores. Incluye activación por voz, control manual y radios por departamento. Consulta [instalación y uso](LEEME.md).

## Copia de revisión

Licencia del proyecto pendiente de elección. Los avisos de Lucide, Manrope y Barlow corresponden a sus respectivos recursos. Esta copia usa sonidos sintéticos reproducibles con `node efectos.cjs`. Difiere del instalador 2.3.1 en los efectos de apertura y cierre. Compila y prueba esta copia antes de distribuirla.

Para un despliegue propio cambia el nombre del Worker en `wrangler.jsonc` y sustituye el dominio de ejemplo en `escritorio/main.cjs`, `public/_headers` y `Mis-claves.cmd`. El servidor local genera sus propias credenciales. Nunca publiques `privado/`.

## Privacidad

Al conectar se envían nombre y clave al servidor de radio. El chat y la presencia se comparten con el grupo; la voz viaja por WebRTC entre participantes, que pueden conocer las direcciones de red de otros usuarios. La configuración de nube usa Cloudflare para señalización y STUN. Consulta los límites y la privacidad en la guía.

## Code signing policy

Esta copia todavía no cuenta con firma ni aprobación de SignPath.
