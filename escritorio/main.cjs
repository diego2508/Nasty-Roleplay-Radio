const {
  app,
  BrowserWindow,
  session,
  globalShortcut,
  ipcMain,
  safeStorage,
  powerMonitor,
} = require('electron')
const keyState = require('koffi')
  .load('user32.dll')
  .func('short __stdcall GetAsyncKeyState(int)')
const ptt = require('./ptt.cjs')(
  (key) => (keyState(key) & 0x8000) !== 0,
  (down) => {
    if (win && !win.isDestroyed()) win.webContents.send('radio-ptt', down)
  },
)
const fs = require('node:fs')
const path = require('node:path')
const origin = 'https://centralvoz-b74d19.entral-oz.workers.dev'
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
  '.webmanifest': 'application/manifest+json',
}
let win,
  shortcut = ''
function release() {
  ptt.up()
  if (shortcut && !observed(shortcut)) globalShortcut.unregister(shortcut)
  shortcut = ''
}
function observed(key) {
  return (
    /^[A-Z0-9]$/.test(key) ||
    /(?:^|\+)(?:Mouse[345]|Space|CapsLock|Tab|Backspace|Delete|Left|Up|Right|Down|(?:Shift|Alt|Control)(?:Left|Right))$/.test(
      key,
    )
  )
}
function bind(key) {
  if (!key) {
    release()
    return ''
  }
  if (
    !/^(?:(?:Ctrl|Alt|Shift|Ctrl\+Alt|Ctrl\+Shift|Alt\+Shift|Ctrl\+Alt\+Shift)\+)?(?:F(?:[1-9]|1[0-9]|2[0-4])|num[0-9]|Insert|Home|End|PageUp|PageDown|[A-Z0-9]|Mouse[345]|Space|CapsLock|Tab|Backspace|Delete|Left|Up|Right|Down|(?:Shift|Alt|Control)(?:Left|Right))$/.test(
      key,
    )
  )
    return ''
  if (key === shortcut) return key
  if (observed(key)) {
    release()
    shortcut = key
    ptt.watch(key)
    return key
  }
  const callback = () => {
    if (key === shortcut) ptt.press(key)
  }
  try {
    if (!globalShortcut.register(key, callback)) return ''
    release()
    shortcut = key
    return key
  } catch {
    return ''
  }
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (win) {
      win.restore()
      win.focus()
    }
  })
  app.on('will-quit', release)
  app.on('window-all-closed', () => app.quit())
  app.whenReady().then(() => {
    const pause = () => {
      ptt.pause()
      if (win && !win.isDestroyed()) win.webContents.send('radio-pause')
    }
    powerMonitor.on('suspend', pause)
    powerMonitor.on('lock-screen', pause)
    const ses = session.defaultSession
    // Serve only the packaged interface. Voice and signaling use WebRTC and WSS.
    ses.protocol.handle('https', async (request) => {
      const url = new URL(request.url)
      const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1)
      const type = types[path.extname(file)]
      if (url.origin !== origin || !type || !/^[a-zA-Z0-9_.-]+$/.test(file))
        return new Response(null, { status: 403 })
      try {
        const data = await fs.promises.readFile(
          path.join(__dirname, 'ui', file),
        )
        return new Response(data, {
          headers: {
            'Content-Type': type,
            'Content-Security-Policy': `default-src 'self'; connect-src 'self' wss://${url.host}; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-src 'none'`,
          },
        })
      } catch {
        return new Response(null, { status: 404 })
      }
    })
    const allowed = (contents, permission) =>
      contents === win?.webContents &&
      contents.getURL().startsWith(origin + '/') &&
      ['media', 'speaker-selection', 'clipboard-sanitized-write'].includes(
        permission,
      )
    ses.setPermissionCheckHandler(allowed)
    ses.setPermissionRequestHandler((contents, permission, done, details) =>
      done(
        allowed(contents, permission) && !details.mediaTypes?.includes('video'),
      ),
    )
    win = new BrowserWindow({
      width: 1220,
      height: 795,
      minWidth: 390,
      minHeight: 550,
      title: 'Nasty Roleplay · Radio',
      icon: path.join(__dirname, 'ui', '512.png'),
      backgroundColor: '#090909',
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false,
        devTools: !app.isPackaged,
      },
    })
    win.removeMenu()
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', (e) => e.preventDefault())
    win.webContents.on('render-process-gone', release)
    win.webContents.on('did-start-navigation', (_, url, inPlace) => {
      if (!inPlace) release()
    })
    const file = path.join(app.getPath('userData'), 'acceso.bin')
    ipcMain.handle('radio', (event, command, value) => {
      if (
        event.senderFrame !== win.webContents.mainFrame ||
        !event.senderFrame.url.startsWith(origin + '/')
      )
        return
      if (command === 'bind' && typeof value === 'string') return bind(value)
      if (command === 'pin') {
        win.setAlwaysOnTop(!!value)
        return win.isAlwaysOnTop()
      }
      try {
        if (command === 'forget') {
          fs.rmSync(file, { force: true })
          return true
        }
        if (!safeStorage.isEncryptionAvailable()) return ''
        if (command === 'restore' && fs.existsSync(file))
          return safeStorage.decryptString(fs.readFileSync(file))
        if (
          command === 'remember' &&
          typeof value === 'string' &&
          value.length <= 512
        ) {
          fs.writeFileSync(file, safeStorage.encryptString(value))
          return true
        }
      } catch {
        return ''
      }
    })
    win.loadURL(origin + '/')
  })
}
