import hub from './hub.cjs'
import radios from './radios.cjs'

async function installer(url, env, ctx, method) {
  const asset = (file) =>
    env.ASSETS.fetch(new URL('/instalador/' + file, url).href)
  const meta = await asset('info.json')
  if (!meta.ok) return new Response('Instalador no disponible', { status: 404 })
  const { count, size, sha256 } = await meta.json()
  const headers = {
    'Content-Type': 'application/octet-stream',
    'Content-Disposition': 'attachment; filename="CentralVoz-Instalar.exe"',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-cache',
    ETag: '"' + sha256 + '"',
  }
  if (method === 'HEAD')
    return new Response(null, {
      headers: { ...headers, 'Content-Length': String(size) },
    })
  const stream = new FixedLengthStream(size)
  ctx.waitUntil(
    (async () => {
      try {
        for (let i = 0; i < count; i++) {
          const part = await asset(i + '.bin')
          if (!part.ok) throw Error('Parte no disponible')
          await part.body.pipeTo(stream.writable, { preventClose: true })
        }
        await stream.writable.close()
      } catch (error) {
        await stream.writable.abort(error)
      }
    })(),
  )
  return new Response(stream.readable, { headers })
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (
      url.pathname === '/CentralVoz-Instalar.exe' &&
      ['GET', 'HEAD'].includes(request.method)
    )
      return installer(url, env, ctx, request.method)
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
      return env.ASSETS.fetch(request)
    if (
      url.pathname !== '/socket' ||
      request.headers.get('Origin') !== url.origin
    )
      return new Response('Acceso denegado', { status: 403 })
    if (!env.ADMIN || !env.MEMBER || env.ADMIN === env.MEMBER)
      return new Response('Faltan claves', { status: 503 })
    return env.CENTRAL.get(env.CENTRAL.idFromName('equipo')).fetch(request)
  },
}
export class Central {
  constructor(ctx, env) {
    this.ctx = ctx
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'),
    )
    ctx.blockConcurrencyWhile(async () => {
      const stored = await ctx.storage.get('config')
      const db = stored || JSON.parse(env.INITIAL)
      radios.upgrade(db)
      const save = () => {
        const { rooms, departments, next } = db
        return ctx.storage.put('config', { rooms, departments, next })
      }
      db.admin = env.ADMIN
      db.member = env.MEMBER
      if (!stored || 'invite' in db) {
        delete db.invite
        await save()
      }
      this.hub = hub(
        db,
        save,
        JSON.parse(
          env.ICE_SERVERS || '[{"urls":"stun:stun.cloudflare.com:3478"}]',
        ),
      )
      for (const s of ctx.getWebSockets()) {
        s.user = s.deserializeAttachment()
        this.hub.restore(s)
      }
    })
  }
  fetch() {
    if (this.ctx.getWebSockets().length >= 64)
      return new Response('Sin plazas', { status: 503 })
    const [client, socket] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(socket)
    socket.loginTimer = setTimeout(() => {
      if (!socket.user && socket.readyState === 1)
        socket.close(4003, 'Tiempo de acceso agotado')
    }, 12000)
    return new Response(null, { status: 101, webSocket: client })
  }
  webSocketMessage(s, msg) {
    this.hub.message(s, msg)
    if (s.user) {
      clearTimeout(s.loginTimer)
      s.serializeAttachment(s.user)
    }
  }
  webSocketClose(s) {
    clearTimeout(s.loginTimer)
    this.hub.disconnect(s)
    if (s.readyState === 2) s.close(1000, 'Sesión cerrada')
  }
  webSocketError(s) {
    clearTimeout(s.loginTimer)
    this.hub.disconnect(s)
  }
}
