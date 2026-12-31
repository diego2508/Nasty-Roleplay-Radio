# Nasty Roleplay · Radio 2.3.1

Radio web independiente en español. PC y Android usan el mismo servidor. No admite clientes de TeamSpeak. Sin pago por usuario. El equipo anfitrión, la conectividad, un dominio o un servidor de retransmisión pueden tener costes.

**No usar como único medio para emergencias reales.** No hay entrega garantizada, prioridad de despacho, auditoría, identificación individual verificada, redundancia ni certificación. Los nombres los escribe cada participante. Conserva una radio o vía de respaldo independiente.

## Windows · CentralVoz de escritorio

Ejecuta `CentralVoz-Instalar.exe` una vez en Windows de 64 bits. El instalador es para el usuario actual, crea un acceso directo y abre CentralVoz. Incluye la interfaz, el motor de voz y el atajo de Windows. No hace falta ejecutar `Iniciar.cmd`, el complemento ni abrir una página. El instalador no tiene firma digital.

1. Escribe tu nombre IC y la **clave de acceso** que te dio coordinación. Si actualizas desde una versión anterior, sustituye la clave antigua. Si marcas **Recordar acceso en esta PC**, Windows protege la credencial con tu cuenta de usuario. Para borrarla, desmarca la opción. No uses esta función en una cuenta compartida.
2. Deja marcada **Preparar el micrófono en silencio** y pulsa **Entrar a la radio**. Si Windows deniega el acceso, revisa los permisos de micrófono para aplicaciones de escritorio.
3. Selecciona tu radio. Puedes usar **Por voz** o **Pulsar para hablar**. En manual mantén **F11** mientras hablas y suéltala para cortar. Ambos modos funcionan con la aplicación de Windows minimizada. Si bloqueas o suspendes Windows, vuelve a activar el micrófono al regresar.
4. En **Ajustes de audio → Asignar control** pulsa directamente la tecla, la combinación o el botón de ratón que usarás. Acepta el botón central (Mouse 3) y los laterales (Mouse 4 y Mouse 5). Se guarda automáticamente. Esc cancela la asignación. Comprueba el control antes de minimizar. El atajo está activo fuera del juego: evita letras de uso frecuente, acciones del juego o botones que tu ratón reasigne a otra función. Puedes volver a F11 o desactivarlo en el mismo panel.
5. **Fijar encima** mantiene la ventana sobre otras aplicaciones compatibles. Los juegos en pantalla completa exclusiva pueden ocultarla. El programa necesita Internet para comunicar con los compañeros.

## Voz y sonidos

En 2.3.1 la voz conserva más graves y tiene menos compresión. La apertura suena más baja que el cierre. La aplicación mide el nivel de entrada de cada compañero para atenuar los efectos al recibir voces bajas y deja un breve margen antes del cierre para que se entienda la última sílaba. El aviso de entrada se mantiene visual mientras alguien habla. Como punto de partida, usa **Volumen de efectos** al 40 %.

- **Por voz**: selecciónalo en la pantalla de la radio y concede permiso al micrófono. Habla con normalidad. La aplicación mide el nivel del sonido en el dispositivo y transmite al superar el umbral. Mantiene unos 95 ms de audio en memoria para conservar el inicio de la frase. Tras 620 ms de silencio corta la transmisión. Las pausas más cortas mantienen el canal abierto. Vuelve a **Pulsar para hablar** para retomar la tecla. Cada sesión comienza en modo manual.
- Mientras esté activo **Por voz**, se puede transmitir también desde el chat o al cambiar de pestaña dentro de la aplicación. Para dejar de escuchar tu entorno, toca el micrófono central o el de la barra superior. **Audio activo** controla lo que oyes. Las ventanas de configuración pausan la transmisión. Al cambiar de radio se vacía el audio pendiente y se reanuda el modo elegido en destino. En el navegador, ocultar la página pausa la transmisión automática.
- **Ajustes de audio**: habla y comprueba que la barra de entrada supera la marca blanca. Si cuesta abrir el micro, aumenta **Sensibilidad**. Bájala si se activa con el teclado o el ruido de fondo. La detección responde al sonido y puede activarse con otras voces o altavoces. Usa auriculares. El **Cierre tras el silencio** se puede ajustar entre 220 y 1000 ms. Los ajustes se conservan en el dispositivo.
- La voz se filtra y comprime para imitar una radio. Se oye una apertura corta y un cierre de estática al terminar la transmisión. Se usó un contacto corto del archivo proporcionado `alexis_gaming_cam-radio-338296.mp3` y ruido generado para estos efectos. El vídeo de referencia sirvió para medir la duración y el perfil sonoro de las ráfagas. No se incluye audio del vídeo.
- En **Sonidos** se ajusta el volumen de los efectos y se pueden probar **Apertura y cierre** y **Oír entrada**. Al incorporarse alguien a tu radio aparece su nombre y suena un aviso distinto. Las entradas muy seguidas comparten aviso sonoro. Desmarca **Sonido al entrar un compañero** si prefieres solo el aviso visual.

Para compilar: `npm ci`, `node server.cjs --assets`, `npm ci --prefix escritorio`, `npm run build --prefix escritorio` y `node escritorio/descarga.cjs`. La interfaz usa los archivos de `public`, incluidos los efectos, el procesador de voz, los iconos y las fuentes. La descarga se sirve como un único instalador desde el Worker. No distribuyas `privado` ni claves junto con el instalador.

## Nube · funciona con la PC apagada una vez publicado

En PC y Android entra por la misma URL HTTPS `workers.dev` que devuelve la publicación. No uses `localhost` ni `Iniciar.cmd` para entrar al servicio remoto. Instálala desde el navegador en esa URL. Los clientes se conectan directamente entre sí para voz y Cloudflare coordina acceso, participantes y chat. En la nube se usa STUN de Cloudflare. En redes restrictivas puede hacer falta configurar un servidor TURN mediante `ICE_SERVERS`. El plan gratuito tiene cuotas y puede interrumpirse. No se contrata ningún servicio de pago con estos scripts.

Para consultar las claves de la nube abre `Mis-claves.cmd` en el equipo desde el que se publicó. Comparte únicamente la clave de acceso de jugadores por un medio privado.

Para publicar desde cero, ejecuta `Iniciar.cmd` una vez para crear la configuración, ciérralo y abre `Publicar-Nube.cmd`. Autoriza Wrangler en el navegador. La consola indica la URL y las dos claves al finalizar. Guarda `privado/nube.json` en un sitio seguro. Contiene `ADMIN` para coordinación y `MEMBER` para compartir por privado con operadores. Nunca envíes el archivo entero. Las claves locales son independientes. No publiques la carpeta `privado`. Si cambias una clave de nube, vuelve a desplegar; los usuarios ya conectados pueden seguir activos hasta desconectarse.

Se envían los ajustes iniciales, nombres de caso y claves de radio a la cuenta elegida. La URL y la pantalla de acceso son públicas. Los ajustes posteriores se guardan en Cloudflare, independientemente de la copia local. Para actualizar el programa en esa misma cuenta usa `Publicar-Nube.cmd`. El chat es temporal: también puede perderse durante la hibernación del servidor en la nube.

## Departamentos y radios

Los jugadores entran con su nombre IC (`Carlos_Rojas` o `Carlos Rojas`) y la clave común. Las invitaciones antiguas dejaron de funcionar. Los permisos de coordinación requieren la clave administrativa independiente. El nombre es declarado por el jugador, sin comprobarlo contra la cuenta del juego. Se bloquean nombres duplicados simultáneos.

El jugador elige departamento y radio en **Canales** y selecciona su modo de voz. El buscador filtra por departamento, radio o caso. En PC también puede mantener Espacio con la ventana activa en modo manual. Solo los compañeros de esa radio escuchan la transmisión.

Para probar entre dos equipos, instala la misma versión en ambos. Entra con nombres IC diferentes y selecciona el mismo departamento y la misma radio. Espera a que desaparezca «Conectando audio» y habla por turnos. Si sigue apareciendo «Sin audio», revisa los permisos, prueba con otra conexión y consulta la sección de TURN. El estado «Conectado» por sí solo indica que hay acceso al servidor de coordinación.

Cada departamento tiene de 3 a 8 radios. Elige una a la vez. Solo se comparte voz y chat con esa radio. El encabezado muestra el departamento, la radio y el caso. El contador de cada radio indica ocupación y, si existe, cupo. Toca el departamento para plegarlo.

- **+** crea un departamento con tres radios. El engranaje junto a su nombre permite renombrar, añadir radios o eliminar el departamento vacío.
- **Lápiz de la radio**: nombre, caso, clave, cupo y orden. La radio inicial de Central permanece abierta al equipo y sin cupo adicional. El cupo aplica a futuras entradas. El administrador puede entrar sin clave de radio.
- **Cerrar caso** borra el título y el chat para los conectados, sin expulsarlos. Usa identificadores genéricos: todos los miembros pueden ver nombres de caso y ocupación, incluso en las radios con clave.
- En la primera actualización, cada canal antiguo pasa a ser un departamento. La primera radio conserva su identificador y las tres heredan su clave.

## Probar en esta PC

1. Abre `Iniciar.cmd` en Windows. Se requiere Node.js 22 o superior con npm. En este equipo ya está instalado. Si faltan dependencias, el primer arranque las descarga con npm.
2. Deja abierta la consola. Se abre `http://localhost:8787`. Si el navegador no se abre, entra en esa dirección. Copia la clave local de la consola, escribe tu indicativo y pulsa **Entrar a la radio**. Usa Chrome o Edge actualizado.
3. Pulsa **Activar micrófono** y concede permiso. Después mantén pulsado el botón de radio o la barra espaciadora. Suelta para cortar. Con el engranaje puedes cambiar de entrada. En navegador, perder el foco corta la transmisión. **Flotante** abre una ventana compacta en navegadores de escritorio compatibles; puede quedar oculta en juegos a pantalla completa exclusiva.
4. Prueba en otra ventana privada con otro nombre y la **clave de acceso** de jugadores. Usa auriculares para evitar acoples. En PC puedes instalar la aplicación desde el menú de Chrome o Edge.
5. Cambiar una clave no expulsa a los presentes. El botón junto a cada compañero ajusta el volumen y permite al administrador silenciar o expulsar de la sesión.

## Conectar Android y otras PC

`localhost` solo funciona en el propio servidor. Para dar acceso al micrófono desde otros dispositivos se necesita HTTPS de confianza. No desactives la seguridad del navegador. La red no se configura ni se publica automáticamente.

Una opción para una prueba privada es **Tailscale Serve**. Requiere cuentas y permisos en una red privada; revisa las condiciones de tu plan para organizaciones.

1. Instala Tailscale en el anfitrión y los equipos autorizados. Conéctalos a la misma red privada y limita el acceso a los participantes. Habilita HTTPS en la red. En PowerShell del anfitrión ejecuta `tailscale serve --bg http://127.0.0.1:8787`. Guarda la URL HTTPS que devuelve. No actives Funnel.
2. Cierra la consola anterior con Ctrl+C. Abre `Red-HTTPS.cmd` y pega la URL HTTPS exacta sin la barra final. En este modo todos entran por esa URL. El proxy debe conservar el encabezado Host y admitir WebSocket.
3. En Android abre la URL en Chrome, menú ⋮ → **Añadir a pantalla de inicio** → **Instalar**. Usa el nombre IC y la clave de acceso. Autoriza el micrófono y comprueba la voz en ambos sentidos. Mantén la aplicación visible y la pantalla encendida. Android puede suspender el audio en segundo plano. No incluye APK ni superposición sobre otras apps.
4. Para quitar la ruta de Serve configurada en el paso 1: `tailscale serve --https=443 off` (comprueba antes que no la usen otros servicios).

También se puede usar un proxy HTTPS propio con WebSocket o configurar `TLS_CERT`, `TLS_KEY`, `PORT` y `PUBLIC_ORIGIN` como variables de entorno y ejecutar `node server.cjs`. Con certificado propio el servidor escucha en todas las interfaces IPv4; restringe el cortafuegos. Ejemplo de origen: `https://radio.ejemplo.org:8787`. Sin certificado escucha solo en 127.0.0.1.

## Límites y privacidad

- **Conectado** indica acceso al servidor. Verifica por separado la voz de cada compañero. Si ves «Conectando audio» de forma persistente, prueba otra red o configura TURN. El proxy HTTPS transporta señalización y chat; la voz viaja directamente por WebRTC y puede revelar direcciones de red a compañeros. No hay STUN/TURN externo predeterminado. `ICE_SERVERS` acepta JSON de RTCIceServer, por ejemplo `[{"urls":"turns:turn.ejemplo.org:5349","username":"temporal","credential":"clave-temporal"}]`. Los clientes reciben esos datos: usa credenciales limitadas de corta duración.
- Pensado para grupos pequeños. Cada participante mantiene una conexión por compañero de radio. Se solicita un límite de 32 kbit/s por envío de voz cuando el navegador lo admite, más cabeceras. CPU y tráfico crecen con el grupo. El límite de 48 sesiones y 16 departamentos no implica capacidad probada. No hay medición de batería ni prueba de carga.
- El servidor conserva los últimos 60 mensajes por canal en memoria, visibles para quien entre. No graba audio. `privado/central.json` contiene claves y canales en texto claro. Protege esa carpeta y la consola. No compartas la clave administrativa. Para rotar claves locales, detén el servidor, cambia `admin` y `member` por valores distintos y vuelve a arrancar. La expulsión y el silencio son temporales. Usa solo con personas de confianza.
- Si se interrumpe la red, verifica la conexión, vuelve a entrar y confirma el audio. Antes de usar en grupo, ensaya cortes de conexión, pérdida de foco, bloqueo de pantalla, redes móviles y concurrencia con los dispositivos reales.

## Desarrollo

`npm ci` instala las dependencias. `node --test voz-test.cjs escritorio/ptt-test.cjs` comprueba la detección de voz y los controles manuales. Para la prueba local de integración, instala `npm install --no-save playwright-core`, ejecuta `npx playwright-core install chromium --only-shell` y `node test.cjs`. La prueba usa claves y datos temporales, micrófonos simulados y el puerto 18877. Reinicia el servidor tras modificar archivos. Las licencias de Manrope, Lucide y ws se incluyen en sus paquetes.
