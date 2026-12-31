const { _electron } = require('playwright-core')
const path = require('node:path')
const fs = require('node:fs')
const assert = require('node:assert')
const temp = fs.mkdtempSync(
  path.join(require('node:os').tmpdir(), 'cv-testpc-'),
)
let instance, receiver
async function test() {
  const executablePath = path.join(
    __dirname,
    'dist',
    'win-unpacked',
    'CentralVoz.exe',
  )
  instance = await _electron.launch({
    executablePath,
    args: [
      '--user-data-dir=' + temp,
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
    timeout: 20000,
  })
  const p = await instance.firstWindow()
  p.setDefaultTimeout(10000)
  p.on('pageerror', console.error)
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  await p.waitForSelector('#remember')
  await p.fill('#name', 'Test_Escritorio')
  await p.fill('#key', require('../privado/nube.json').MEMBER)
  await p.check('#remember')
  await p.click('#connect button')
  try {
    await p.waitForSelector('.online')
  } catch (e) {
    console.log(await p.textContent('#error'))
    throw e
  }
  await p.waitForFunction(() => !!track && !!voiceNode && globalKey === 'F11')
  assert(
    await p.evaluate(
      () => !automatic && !me.admin && !track.enabled && !inputTrack.enabled,
    ),
  )
  assert(await p.evaluate(async () => !!(await window.radioPC.restore())))
  console.log('Acceso, almacenamiento protegido, micrófono y F11 OK')
  await p.click('#settings')
  await p.waitForFunction(
    () =>
      samples.abrir?.duration > 0 &&
      samples.cerrar?.duration > samples.abrir.duration &&
      samples.entrada?.duration > 0,
  )
  await p.click('#previewRadio')
  await p.waitForFunction(
    () => !document.querySelector('#previewRadio').disabled,
  )
  await p.click('#capture')
  await p.keyboard.press('Control+F8')
  await p.waitForFunction(() => globalKey === 'Ctrl+F8')
  await p.click('#close')
  assert(
    await instance.evaluate(
      ({ globalShortcut }) =>
        globalShortcut.isRegistered('Ctrl+F8') &&
        !globalShortcut.isRegistered('F11'),
    ),
  )
  await p.click('#settings')
  for (const [button, key] of [
    [1, 'Mouse3'],
    [3, 'Mouse4'],
    [4, 'Mouse5'],
  ]) {
    await p.click('#capture')
    await p.dispatchEvent('#capture', 'pointerdown', {
      button,
      pointerType: 'mouse',
    })
    await p.waitForFunction(
      (k) => globalKey === k && localStorage.radioKey === k,
      key,
    )
  }
  await p.click('#capture')
  await p.keyboard.press('Escape')
  assert.equal(await p.evaluate(() => globalKey), 'Mouse5')
  await p.click('#close')
  console.log(
    'Audio de muestra y asignación directa de teclado y Mouse 3/4/5 OK',
  )
  const free = await p.evaluate(
    () =>
      rooms.find((r) => !r.count && !r.locked && !r.incident && r.limit !== 1)
        ?.id,
  )
  if (!free) throw Error('No hay una radio libre')
  await p.click(`[data-id="${free}"]`)
  await p.waitForFunction((k) => room === k, free)
  await p.evaluate(() => {
    window.joinedAt = lastArrival
  })
  receiver = await _electron.launch({
    executablePath,
    args: [
      '--user-data-dir=' + path.join(temp, 'receiver'),
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
    timeout: 20000,
  })
  const other = await receiver.firstWindow()
  other.setDefaultTimeout(12000)
  await other.fill('#name', 'Test_Receptor')
  await other.fill('#key', require('../privado/nube.json').MEMBER)
  await other.click('#connect button')
  await other.click(`[data-id="${free}"]`)
  await other.waitForFunction((k) => room === k, free)
  await other.waitForFunction(
    () => [...links.values()][0]?.pc.connectionState === 'connected',
  )
  await p.waitForFunction(() => lastArrival > joinedAt)
  if (await p.evaluate(() => users.length !== 2)) throw Error('Radio ocupada')
  await instance.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0]
    w.minimize()
    w.webContents.send('radio-ptt', true)
  })
  await p.waitForFunction(() => track.enabled && live, null, { polling: 100 })
  await other.waitForFunction(async () =>
    [...(await [...links.values()][0].pc.getStats())].some(
      ([, stat]) => stat.type === 'inbound-rtp' && stat.totalAudioEnergy > 0,
    ),
  )
  console.log('Segundo cliente recibió audio OK')
  await instance.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].webContents.send('radio-ptt', false),
  )
  await p.waitForFunction(() => !track.enabled && !live, null, { polling: 100 })
  await other.waitForFunction(() => !users.some((u) => u.talk))
  await receiver.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].webContents.send('radio-ptt', true),
  )
  await p.waitForFunction(
    async () =>
      [...(await [...links.values()][0].pc.getStats())].some(
        ([, stat]) => stat.type === 'inbound-rtp' && stat.totalAudioEnergy > 0,
      ),
    null,
    { polling: 100 },
  )
  await receiver.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].webContents.send('radio-ptt', false),
  )
  await other.waitForFunction(() => !live && !track.enabled)
  console.log('Audio bidireccional y corte OK')
  console.log('Cambio de atajo y transmisión minimizada OK')
  await instance.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].restore(),
  )
  if (await p.evaluate(() => users.length !== 2)) throw Error('Radio ocupada')
  await p.evaluate(() => {
    releaseMic()
    const oscillator = audioContext.createOscillator()
    oscillator.frequency.value = 560
    const fader = (window.fader = audioContext.createGain())
    fader.gain.value = 0
    const source = audioContext.createMediaStreamDestination()
    oscillator.connect(fader).connect(source)
    oscillator.start()
    navigator.mediaDevices.getUserMedia = async () => source.stream.clone()
  })
  await p.click('#auto')
  await p.waitForFunction(
    () => !!voiceNode && automatic && !requesting && !globalKey,
  )
  const energy = () =>
    other.evaluate(
      async () =>
        [...(await [...links.values()][0].pc.getStats())].find(
          ([, s]) => s.type === 'inbound-rtp',
        )?.[1].totalAudioEnergy || 0,
    )
  const before = await energy()
  await instance.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].minimize(),
  )
  await p.evaluate(() => {
    fader.gain.value = 0.15
  })
  try {
    await p.waitForFunction(() => live && track.enabled, null, { polling: 50 })
    await other.waitForFunction(
      async (before) =>
        [...(await [...links.values()][0].pc.getStats())].some(
          ([, s]) =>
            s.type === 'inbound-rtp' && s.totalAudioEnergy > before + 0.0001,
        ),
      before,
    )
  } finally {
    await p.evaluate(() => {
      fader.gain.value = 0
    })
  }
  await p.waitForFunction(() => !live && !track.enabled, null, { polling: 50 })
  await other.waitForFunction(() => !users.some((u) => u.talk))
  await instance.evaluate(({ powerMonitor, BrowserWindow }) => {
    powerMonitor.emit('lock-screen')
    BrowserWindow.getAllWindows()[0].restore()
  })
  await p.waitForFunction(() => !inputTrack && !track && !live)
  await p.click('#manual')
  await p.click('#ptt')
  await p.waitForFunction(
    () => globalKey === 'Mouse5' && !automatic && !track.enabled,
  )
  console.log(
    'Aviso de entrada, modo por voz minimizado, bloqueo y retorno a Mouse 5 OK',
  )
  await p.click('#leave')
  await p.waitForSelector('#login')
  assert(
    await instance.evaluate(
      ({ globalShortcut }) => !globalShortcut.isRegistered('Ctrl+F8'),
    ),
  )
  console.log('Desconexión OK')
}
test()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(async () => {
    await receiver?.close()
    await instance?.close()
    fs.rmSync(temp, { force: true, recursive: true, maxRetries: 4 })
  })
