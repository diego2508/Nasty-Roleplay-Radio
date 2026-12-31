const { chromium } = require('playwright-core')
const { spawn } = require('node:child_process'),
  fs = require('node:fs'),
  assert = require('node:assert')
const dir = fs.mkdtempSync(
  require('node:path').join(require('node:os').tmpdir(), 'cv-test-'),
)
const cloud = process.env.TEST_CLOUD
const server = cloud
  ? null
  : spawn(process.execPath, ['server.cjs'], {
      env: { ...process.env, PORT: '18877', DATA_DIR: dir },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
let browser
async function test() {
  if (server) await require('node:events').once(server.stdout, 'data')
  const db = cloud
    ? { admin: 'test-admin', member: '12345678' }
    : JSON.parse(fs.readFileSync(dir + '/central.json'))
  browser = await chromium.launch({
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
    ],
  })
  const origin = cloud || 'http://localhost:18877'
  const screenshot = (p, file) =>
    p.screenshot({
      path: require('node:path').join(dir, '..', 'opencode', file + '.png'),
    })
  async function client(name, key, width) {
    const p = await browser.newPage({ viewport: { width, height: 800 } })
    p.setDefaultTimeout(10000)
    p.on('pageerror', console.error)
    p.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text())
    })
    await p.goto(origin + '/#equipo=antiguo')
    await p.evaluate(() => {
      window.cues = []
      const playSound = tone
      tone = (...args) => {
        cues.push(args[0])
        playSound(...args)
      }
    })
    assert(await p.isVisible('#key'))
    assert.equal(await p.inputValue('#key'), '')
    if (!cloud) await screenshot(p, 'cv-login-' + width)
    if (width === 390) {
      await p.fill('#name', 'Jugador')
      await p.fill('#key', key)
      await p.click('#connect button')
      await p.waitForFunction(() =>
        document.querySelector('#error').textContent.includes('apellido'),
      )
    }
    await p.fill('#name', name)
    await p.fill('#key', key)
    await p.click('#connect button')
    await p.waitForSelector('.online')
    await p.click('#ptt')
    await p.waitForFunction(() => !!track)
    await p.waitForFunction(() => !!voiceNode && !!samples.entrada)
    return p
  }
  const a = await client('Central', db.admin, 1366)
  assert(await a.evaluate(() => me.admin))
  assert.equal(await a.locator('#invite').count(), 0)
  const b = await client('Carlos_Rojas', db.member, 390)
  assert(!(await b.evaluate(() => me.admin)))
  assert.deepEqual(await a.evaluate(() => cues), ['entrada'])
  assert.deepEqual(await b.evaluate(() => cues), [])
  const c = await browser.newPage()
  await c.goto(origin)
  await c.fill('#name', 'carlos rojas')
  await c.fill('#key', db.member)
  await c.click('#connect button')
  await c.waitForFunction(() =>
    document.querySelector('#error').textContent.includes('en uso'),
  )
  await c.fill('#name', 'Maria_Rojas')
  await c.fill('#key', '00000000')
  await c.click('#connect button')
  await c.waitForFunction(() =>
    document.querySelector('#error').textContent.includes('incorrecta'),
  )
  assert.equal(
    await c.evaluate(
      () =>
        new Promise((resolve) => {
          const s = new WebSocket(
            location.origin.replace(/^http/, 'ws') + '/socket',
          )
          s.onopen = () =>
            s.send(
              JSON.stringify({
                t: 'login',
                name: 'Ana_Ruiz',
                invite: 'antiguo',
              }),
            )
          s.onclose = (e) => resolve(e.code)
        }),
    ),
    4003,
  )
  await c.close()
  console.log('Nombre IC, roles, clave, duplicados y rechazo de enlaces OK')
  for (const p of [a, b])
    await p.waitForFunction(
      () => [...links.values()][0]?.pc.connectionState === 'connected',
    )
  console.log('WebRTC conectado')
  if (!cloud) {
    await screenshot(a, 'cv-radio')
    await screenshot(b, 'cv-radio-mobile')
  }
  await a.keyboard.down('Space')
  await b.waitForSelector('.talk')
  await b.waitForFunction(async () =>
    [...(await [...links.values()][0].pc.getStats())].some(
      ([, s]) => s.type === 'inbound-rtp' && s.totalAudioEnergy > 0,
    ),
  )
  await a.keyboard.up('Space')
  await b.keyboard.down('Space')
  await a.waitForFunction(async () =>
    [...(await [...links.values()][0].pc.getStats())].some(
      ([, s]) => s.type === 'inbound-rtp' && s.totalAudioEnergy > 0,
    ),
  )
  await b.keyboard.up('Space')
  assert(!(await a.evaluate(() => track.enabled)))
  await a.waitForFunction(() => !users.some((u) => u.talk))
  assert.equal(
    await a.evaluate(() => cues.filter((v) => v === 'entrada').length),
    1,
  )
  assert.equal(
    await b.evaluate(() => cues.filter((v) => v === 'entrada').length),
    0,
  )
  if (await a.isVisible('#float')) {
    await a.click('#float')
    await a.waitForFunction(() =>
      pip?.document.querySelector('button')?.textContent.includes('pulsado'),
    )
    await a.evaluate(() => pip.close())
    console.log('Ventana flotante abierta')
  }
  for (const p of [a, b])
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    )
  console.log('Audio recibido y PTT liberado')
  // Inject a controlled mic before the actual radio filters and detector.
  await a.evaluate(() => {
    releaseMic()
    const osc = audioContext.createOscillator()
    osc.frequency.value = 490
    const fader = (window.fader = audioContext.createGain())
    fader.gain.value = 0
    const source = audioContext.createMediaStreamDestination()
    osc.connect(fader).connect(source)
    osc.start()
    navigator.mediaDevices.getUserMedia = async () => source.stream.clone()
    window.cues = []
  })
  await b.evaluate(() => {
    window.cues = []
  })
  await a.click('#auto')
  await a.waitForFunction(() => automatic && track && voiceNode && !requesting)
  await a.click('#settings')
  await a.locator('#hold').fill('520')
  await a.locator('#sensitivity').fill('60')
  await a.evaluate(() => {
    fader.gain.value = 0.2
  })
  await a.waitForFunction(() => $('#meter').value > 30)
  if (!cloud) await screenshot(a, 'cv-settings')
  assert(!(await a.evaluate(() => track.enabled || live)))
  await a.evaluate(() => {
    fader.gain.value = 0
  })
  await a.click('#close')
  await a.evaluate(() => {
    const t = audioContext.currentTime + 0.06
    fader.gain.setValueAtTime(0.3, t)
    fader.gain.setValueAtTime(0, t + 0.006)
  })
  await a.waitForTimeout(300)
  assert.deepEqual(await a.evaluate(() => cues), [])
  const energy = () =>
    b.evaluate(
      async () =>
        [...(await [...links.values()][0].pc.getStats())].find(
          ([, s]) => s.type === 'inbound-rtp',
        )?.[1].totalAudioEnergy || 0,
    )
  const before = await energy()
  await a.evaluate(() => {
    fader.gain.value = 0.2
  })
  await a.waitForFunction(() => live && track.enabled)
  await b.waitForFunction(() => users.some((u) => u.talk))
  await b.waitForFunction(
    async (before) =>
      [...(await [...links.values()][0].pc.getStats())].some(
        ([, s]) =>
          s.type === 'inbound-rtp' && s.totalAudioEnergy > before + 0.0001,
      ),
    before,
  )
  await a.evaluate(() => {
    fader.gain.value = 0
  })
  await a.waitForTimeout(200)
  assert(await a.evaluate(() => live))
  await a.evaluate(() => {
    fader.gain.value = 0.2
  })
  await a.waitForTimeout(140)
  await a.evaluate(() => {
    fader.gain.value = 0
  })
  const end = Date.now()
  await a.waitForFunction(() => !live && !track.enabled)
  assert(Date.now() - end >= 400 && Date.now() - end < 1150)
  await b.waitForFunction(() => !users.some((u) => u.talk))
  for (const p of [a, b])
    assert.deepEqual(await p.evaluate(() => cues), ['abrir', 'cerrar'])
  await a.click('#ptt')
  assert(await a.evaluate(() => !track && !inputTrack))
  await a.click('#ptt')
  await a.waitForFunction(() => track && !requesting)
  await a.click('#manual')
  assert(await a.evaluate(() => !automatic && !live && !track.enabled))
  console.log('Voz automática, nivel, pausa, corte, efectos y apagado OK')
  await a.fill('#body', 'Mensaje de prueba')
  await a.click('#send button')
  await b.click('nav [data-tab=chat]')
  await b.waitForSelector('#messages div')
  assert.equal(await a.locator('.department').count(), 5)
  for (const d of await a.locator('.department').all())
    assert.equal(await d.locator('[data-id]').count(), 3)
  await a.click('[data-id="8"]')
  await a.waitForFunction(() => room === 8)
  await a.evaluate(() => {
    window.cues = []
  })
  await a.click('#edit')
  await a.fill('#case', 'Operativo 07')
  await a.fill('#limit', '1')
  await a.click('#content .primary')
  await a.waitForSelector('#incident')
  await b.click('nav [data-tab=rooms]')
  await b.click('[data-id="8"]')
  await b.waitForFunction(
    () => document.querySelector('output').textContent === 'Radio completa',
  )
  await b.click('[data-id="9"]')
  await b.waitForFunction(() => room === 9)
  await a.fill('#body', 'Solo radio 2')
  await a.click('#send button')
  await a.waitForSelector('#messages div')
  assert.deepEqual(await a.evaluate(() => cues), [])
  assert(!(await b.textContent('#messages')).includes('Solo radio 2'))
  assert(await b.evaluate(() => links.size === 0))
  await a.click('#edit')
  a.once('dialog', (d) => d.accept())
  await a.click('#clearCase')
  await a.waitForFunction(
    () =>
      document.querySelector('#incident').hidden &&
      !document.querySelector('#messages div'),
  )
  console.log('Tres radios, casos, cupo y aislamiento OK')
  await a.click('#add')
  await a.fill('#content input:first-of-type:not([type])', 'Privado')
  await a.fill('#content input[type=password]', '12345')
  await a.click('#content .primary')
  await a.click('[data-id="16"]')
  await b.waitForFunction(() => links.size === 0)
  await b.click('nav [data-tab=rooms]')
  await b.click('[data-id="16"]')
  await b.fill('#content input[type=password]', 'mal')
  await b.click('#content .primary')
  await b.waitForFunction(() =>
    document.querySelector('output').textContent.includes('incorrecta'),
  )
  assert.equal(await b.evaluate(() => room), 9)
  await b.click('[data-id="16"]')
  await b.fill('#content input[type=password]', '12345')
  await b.click('#content .primary')
  await b.waitForFunction(() => room === 16)
  await a.waitForFunction(() => cues.includes('entrada'))
  assert.deepEqual(await a.evaluate(() => cues), ['entrada'])
  assert(!(await b.textContent('#messages')).includes('Mensaje de prueba'))
  await a.click('[data-user]')
  await a.click('#mute')
  await b.waitForFunction(() => me.muted)
  console.log('Chat, canales, claves, desconexión de pares y silencio OK')
  await a.click('[data-config="16"]')
  await a.click('#more')
  await a.fill('#content input:not([type])', 'Refuerzo')
  await a.click('#content .primary')
  await a.click('[data-id="19"]')
  await a.waitForFunction(() => room === 19)
  await a.click('#edit')
  await a.getByText('Subir radio').click()
  await b.waitForFunction(
    () => rooms.filter((r) => r.department === 16)[2].id === 19,
  )
  await a.click('#edit')
  a.once('dialog', (d) => d.accept())
  await a.click('#delete')
  await b.waitForFunction(() => !rooms.some((r) => r.id === 19))
  assert.equal(
    await b.evaluate(() => rooms.filter((r) => r.department === 16).length),
    3,
  )
  await a.click('[data-config="16"]')
  a.once('dialog', (d) => d.accept())
  await a.click('#remove')
  await a.waitForFunction(() =>
    document.querySelector('output').textContent.includes('Vacía'),
  )
  await b.click('nav [data-tab=rooms]')
  await b.click('[data-id="1"]')
  await b.waitForFunction(() => room === 1)
  await a.click('[data-config="16"]')
  a.once('dialog', (d) => d.accept())
  await a.click('#remove')
  await b.waitForFunction(() => departments.length === 5 && rooms.length === 15)
  console.log('Alta, orden y eliminación de radios y departamentos OK')
  await a.fill('#search', 'Bomberos')
  assert.equal(await a.locator('.department').count(), 1)
  await a.fill('#search', '')
  assert.equal(await a.locator('.department').count(), 5)
}
test()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(async () => {
    await browser?.close()
    server?.kill()
    fs.rmSync(dir, { recursive: true, force: true })
  })
