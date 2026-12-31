const fs = require('node:fs'),
  crypto = require('node:crypto'),
  { WebSocketServer } = require('ws')
process.chdir(__dirname)
const key = () => crypto.randomBytes(16).toString('base64url')
const port = Number(process.env.PORT || 8787),
  origin = process.env.PUBLIC_ORIGIN || `http://localhost:${port}`
const tls = process.env.TLS_CERT,
  dir = process.env.DATA_DIR || 'privado'
if (
  (process.env.PUBLIC_ORIGIN || tls) &&
  (!origin.startsWith('https://') || new URL(origin).origin !== origin)
)
  throw Error('Indica PUBLIC_ORIGIN como https://tu-dominio sin barra final')
fs.mkdirSync(dir, { recursive: true })
const file = dir + '/central.json'
const db = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file))
  : {
      admin: key(),
      member: key(),
      rooms: [
        'Central de mando',
        'Policía',
        'Bomberos',
        'Emergencias médicas',
        'Coordinación',
      ].map((name, i) => ({ name, id: i + 1, pin: '' })),
      next: 6,
    }
function save() {
  fs.writeFileSync(file + '.tmp', JSON.stringify(db, null, 2))
  fs.renameSync(file + '.tmp', file)
}
require('./radios.cjs').upgrade(db)
delete db.invite
if (!db.member || db.member === db.admin)
  throw Error('Revisa las claves de acceso')
if (!process.argv.includes('--assets')) save()
const icons = require('lucide')
const sprite =
  '﻿<svg xmlns="http://www.w3.org/2000/svg">' +
  'Radio Shield Flame HeartPulse Users Headphones Settings Mic MicOff Send Plus Lock LogOut Crown MessageSquare Pencil Trash2 Volume2 VolumeX UserX X Check PanelTop PictureInPicture2 ChevronRight Download RadioTower AudioLines SlidersHorizontal PhoneOff CircleHelp Menu UserRound KeyRound ArrowRight Search Keyboard Signal Bell MousePointerClick Activity Waves'
    .split(' ')
    .map(
      (n) =>
        `<symbol id="${n}" viewBox="0 0 24 24">${icons[n]
          .map(
            ([tag, props]) =>
              `<${tag} ${Object.entries(props)
                .map(([k, v]) => `${k}="${v}"`)
                .join(' ')}/>`,
          )
          .join('')}</symbol>`,
    )
    .join('') +
  '</svg>'
const assets = {
  '/icons.svg': ['image/svg+xml', sprite],
  '/font.woff2': [
    'font/woff2',
    fs.readFileSync(
      'node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2',
    ),
  ],
}
if (process.argv.includes('--assets')) {
  fs.writeFileSync('public/icons.svg', sprite)
  fs.writeFileSync('public/font.woff2', assets['/font.woff2'][1])
  fs.copyFileSync(
    'node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic.woff2',
    'public/display.woff2',
  )
  process.exit()
}
for (const name of fs.readdirSync('public')) {
  const type = {
    html: 'text/html',
    css: 'text/css',
    js: 'text/javascript',
    png: 'image/png',
    webmanifest: 'application/manifest+json',
    woff2: 'font/woff2',
    wav: 'audio/wav',
    svg: 'image/svg+xml',
    exe: 'application/octet-stream',
  }[name.split('.').pop()]
  if (type) assets['/' + name] = [type, fs.readFileSync('public/' + name)]
}
function serve(req, res) {
  const u = req.url.split('?')[0],
    a =
      Object.hasOwn(assets, u === '/' ? '/index.html' : u) &&
      assets[u === '/' ? '/index.html' : u]
  if (!a) {
    res.writeHead(404)
    return res.end()
  }
  res.writeHead(200, {
    'Content-Type': a[0],
    'Cache-Control': 'no-cache',
    'Content-Security-Policy':
      "default-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(a[1])
}
const server = tls
  ? require('https').createServer(
      { cert: fs.readFileSync(tls), key: fs.readFileSync(process.env.TLS_KEY) },
      serve,
    )
  : require('http').createServer(serve)
const wss = new WebSocketServer({
  server,
  maxPayload: 16384,
  verifyClient: ({ origin: o, req }) =>
    o === origin && req.headers.host === new URL(origin).host,
})
const hub = require('./hub.cjs')(
  db,
  save,
  JSON.parse(process.env.ICE_SERVERS || '[]'),
)
wss.on('connection', (s) => {
  let alive = true
  const tick = setInterval(() => {
    if (!alive || !s.user) return s.terminate()
    alive = false
    s.ping()
  }, 15000)
  s.on('pong', () => (alive = true))
  s.on('error', () => s.terminate())
  s.on('close', () => {
    clearInterval(tick)
    hub.disconnect(s)
  })
  s.on('message', (raw) => hub.message(s, raw.toString()))
})
server.listen(port, tls ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(
    `CentralVoz • ${origin}\nClave de acceso: ${db.member}\nClave de administración: ${db.admin}\nMantén esta ventana abierta.`,
  )
  if (process.argv.includes('--open') && !process.env.PUBLIC_ORIGIN && !tls)
    require('child_process').execFile('rundll32.exe', [
      'url.dll,FileProtocolHandler',
      origin,
    ])
})
