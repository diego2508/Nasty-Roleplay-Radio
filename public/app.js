const $ = (q) => document.querySelector(q),
  icon = (n) => `<svg aria-hidden="true"><use href="/icons.svg#${n}"/></svg>`
const esc = (v) =>
  String(v)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
for (const b of document.querySelectorAll('[data-i]'))
  b.insertAdjacentHTML('afterbegin', icon(b.dataset.i))
for (const w of document.querySelectorAll('.wave'))
  w.innerHTML = Array.from(
    { length: 32 },
    (_, i) =>
      `<i style="height:${4 + Math.round((12 + i * 1.7) * (0.25 + 0.75 * Math.cos(i * 1.72) ** 2) * Math.sin(i * 0.29) ** 2)}px;animation-delay:-${i * 43}ms"></i>`,
  ).join('')
let ws,
  id,
  room,
  rooms = [],
  departments = [],
  users = [],
  me,
  iceServers,
  track,
  live = false,
  automatic = false,
  changingRoom = false,
  deaf = false,
  pip,
  timer,
  connecting = false,
  lastReply = 0,
  device = ''
const links = new Map(),
  login = $('#login'),
  modal = $('#modal'),
  ptt = $('#ptt')
const send = (t, data = {}) => {
  if (ws?.readyState === 1) ws.send(JSON.stringify({ t, ...data }))
}
function note(v) {
  const o = $('output')
  o.textContent = v
  o.hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => (o.hidden = true), 4500)
}
function tab(t) {
  $('main').dataset.tab = t
  for (const b of document.querySelectorAll('nav button'))
    b.classList.toggle('active', b.dataset.tab === t)
  if (t === 'chat') $('#messages').scrollTop = $('#messages').scrollHeight
}
for (const b of document.querySelectorAll('nav button'))
  b.onclick = () => tab(b.dataset.tab)
tab('radio')
function dialog(html) {
  stop()
  $('#content').innerHTML = html
  modal.showModal()
  modal.scrollTop = 0
  syncGate()
}
$('#close').onclick = () => modal.close()
modal.addEventListener('close', () => {
  syncGate()
  controls()
})
login.oncancel = (e) => e.preventDefault()
const cloudLogin = location.hostname.endsWith('.workers.dev')
const pc = window.radioPC
if (pc) {
  $('#error').insertAdjacentHTML(
    'beforebegin',
    `<label class="choice"><input type="checkbox" id="remember"> Recordar acceso en esta PC</label>
  <label class="choice"><input type="checkbox" id="autoMic" checked> Preparar el micrófono en silencio</label>`,
  )
  pc.restore().then((saved) => {
    if (/^https?:/i.test(saved)) return pc.forget()
    if (saved && !$('#key').value && !connecting) {
      $('#key').value = saved
      $('#remember').checked = true
    }
  })
  $('#remember').onchange = () => {
    if (!$('#remember').checked) pc.forget()
  }
} else if (cloudLogin && /Windows/i.test(navigator.userAgent)) {
  $('#connect').insertAdjacentHTML(
    'afterend',
    `<a class="download" href="/CentralVoz-Instalar.exe" download>${icon('Download')}Descargar para Windows</a>`,
  )
}
$('#name').value = localStorage.icCV || ''
history.replaceState(null, '', '/')
login.showModal()
$('#connect').onsubmit = (e) => {
  e.preventDefault()
  const name = $('#name').value.trim(),
    key = $('#key').value.trim()
  if (!name || !key || connecting) return
  enableTones()
  connecting = true
  $('#error').textContent = 'Conectando…'
  ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/socket')
  ws.onopen = () => send('login', { name, key })
  const socket = ws
  ws.onclose = (e) => {
    if (ws !== socket) return
    socket.onclose = socket.onmessage = null
    connecting = false
    automatic = changingRoom = false
    me = null
    releaseMic()
    resetLinks()
    pip?.close()
    modal.close()
    $('#search').value = ''
    $('output').hidden = true
    folded.clear()
    rooms = []
    users = []
    id = null
    for (const s of ['#people', '#profile', '#rooms', '#messages', '#content'])
      $(s).replaceChildren()
    $('#status').textContent = 'Sin conexión'
    $('#status').className = ''
    $('#error').textContent =
      e.reason || 'Desconectado. Comprueba tu conexión y vuelve a entrar.'
    if (!login.open) login.showModal()
    if (e.reason === 'Clave de acceso incorrecta') {
      if (pc && $('#remember').checked) pc.forget()
      $('#key').select()
    }
    if (pc && $('#remember').checked && e.code === 1000) $('#key').value = key
  }
  ws.onmessage = (e) => {
    lastReply = Date.now()
    const m = JSON.parse(e.data)
    if (m.t === 'arrival' && me && m.room === room && !changingRoom) {
      note(`${m.name} se unió a la radio`)
      if (arrivalSound && !deaf && Date.now() - lastArrival > 900) {
        lastArrival = Date.now()
        tone('entrada')
      }
    }
    if (m.t === 'error') {
      if (changingRoom) {
        changingRoom = false
        syncGate()
        controls()
      }
      note(m.message)
      return
    }
    if (m.t === 'joined') {
      const first = !id
      stop()
      changingRoom = true
      syncGate()
      users = []
      me = null
      resetLinks()
      id = m.id
      room = m.room
      iceServers = m.iceServers
      login.close()
      localStorage.icCV = name
      if (pc && first) {
        if ($('#remember').checked)
          pc.remember(key).then((ok) => {
            if (!ok) note('No se pudo recordar el acceso')
          })
        if ($('#autoMic').checked) mic()
      }
      $('#key').value = ''
      $('#status').textContent = 'Conectado'
      $('#status').className = 'online'
      $('#messages').innerHTML =
        `<p>${icon('MessageSquare')}<b>Chat de la radio</b>Los mensajes se comparten solo con quienes estén en esta radio.</p>`
      m.history.forEach(message)
      tab('radio')
    }
    if (m.t === 'state') {
      const receiving = m.users.some((u) => u.id !== id && u.talk)
      const muted = me?.muted
      if (receiving !== users.some((u) => u.id !== id && u.talk)) {
        if (receiving) {
          remoteLevel = 0
          if (!deaf && !live) tone('abrir', false, m.users.find(u => u.id !== id && u.talk).id)
        } else if (!deaf && !live) tone('cerrar', false, 'remote')
      }
      departments = m.departments
      rooms = m.rooms
      users = m.users
      me = users.find((u) => u.id === id)
      if (me.muted && live) stop()
      if (muted !== me.muted) {
        if (muted === undefined) changingRoom = false
        syncGate()
      }
      for (const [k, l] of links) if (!users.some((u) => u.id === k)) drop(k, l)
      for (const u of users) {
        if (u.id === id) continue
        if (!links.has(u.id)) link(u.id)
        links.get(u.id).audio.muted = deaf || u.muted
      }
      render()
    }
    if (m.t === 'signal') {
      const l = links.get(m.from)
      if (l)
        l.queue = l.queue
          .then(() => signal(l, m.data))
          .catch(() => note('Error al negociar audio'))
    }
    if (m.t === 'chat') message(m)
    if (m.t === 'cleared')
      $('#messages').innerHTML = '<p>Caso cerrado · Chat vacío</p>'
  }
}
setInterval(() => {
  if (!me) return
  if (Date.now() - lastReply > 15000) {
    stop()
    releaseMic()
    resetLinks()
    ws.close()
    $('#status').textContent = 'Sin respuesta'
    $('#status').className = ''
  } else send('ping')
}, 5000)
$('#leave').onclick = () => {
  stop()
  ws.close(1000, 'Sesión cerrada')
  ws.onclose?.({ code: 1000, reason: 'Sesión cerrada' })
}
function message(m) {
  const box = $('#messages'),
    el = document.createElement('div')
  el.innerHTML = `<b>${esc(m.name)}</b><time>${new Date(m.at).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}</time><span>${esc(m.body)}</span>`
  box.append(el)
  if (box.children.length > 100) box.firstChild.remove()
  box.scrollTop = box.scrollHeight
}
$('#send').onsubmit = (e) => {
  e.preventDefault()
  send('chat', { body: $('#body').value })
  $('#body').value = ''
}
function drop(k, l) {
  links.delete(k)
  l.tap?.disconnect()
  l.pc.close()
  l.audio.srcObject = null
}
function resetLinks() {
  for (const [k, l] of links) drop(k, l)
}
function play(l) {
  l.audio.play().catch(() => {
    if (l.audio.srcObject) note('Pulsa Audio para habilitar la escucha')
  })
}
function link(k) {
  const pc = new RTCPeerConnection({ iceServers }),
    audio = new Audio()
  const l = { pc, audio, k, queue: Promise.resolve(), pending: [] }
  links.set(k, l)
  audio.muted = deaf
  pc.ontrack = (e) => {
    audio.srcObject = new MediaStream([e.track])
    play(l)
    if (audioContext) {
      l.tap = audioContext.createMediaStreamSource(audio.srcObject)
      l.meter = audioContext.createAnalyser()
      l.meter.fftSize = 2048
      l.tap.connect(l.meter)
    }
  }
  pc.onconnectionstatechange = () => {
    if (me) people()
  }
  pc.onicecandidate = (e) => {
    if (e.candidate && links.get(k) === l)
      send('signal', { to: k, data: { candidate: e.candidate } })
  }
  if (id < k) {
    l.tx = pc.addTransceiver('audio', { direction: 'sendrecv' })
    l.queue = prepare(l)
      .then(() => describe(l))
      .catch(() => {
        if (links.has(k)) note('Error al iniciar voz')
      })
  }
}
async function prepare(l) {
  const sender = l.tx.sender
  if (track) await sender.replaceTrack(track)
  const p = sender.getParameters()
  if (p.encodings?.length) {
    p.encodings[0].maxBitrate = 32000
    await sender.setParameters(p).catch(() => {})
  }
}
async function describe(l) {
  await l.pc.setLocalDescription()
  if (links.get(l.k) === l)
    send('signal', { to: l.k, data: { desc: l.pc.localDescription } })
}
async function signal(l, d) {
  const pc = l.pc
  if (d.candidate) {
    if (!pc.remoteDescription) l.pending.push(d.candidate)
    else await pc.addIceCandidate(d.candidate)
  } else if (d.desc) {
    await pc.setRemoteDescription(d.desc)
    if (d.desc.type === 'offer') {
      l.tx = pc.getTransceivers()[0]
      l.tx.direction = 'sendrecv'
      await prepare(l)
      await describe(l)
    }
    for (const c of l.pending.splice(0)) await pc.addIceCandidate(c)
  }
}
let requesting = false,
  captureSession = 0,
  inputTrack,
  sourceNode,
  voiceNode,
  workletReady,
  gateEpoch = 0,
  lastArrival = 0,
  arrivalSound = localStorage.cvArrival !== 'off'
const numberSetting = (key, min, max, initial) => {
  const n = Number(localStorage[key])
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : initial
}
let audioContext,
  beepVolume = numberSetting('cvBeep', 0, 100, 40),
  sensitivity = numberSetting('cvSensitivity', 0, 100, 50),
  hold = numberSetting('cvHold', 220, 1000, 620)
const thresholdDb = () => -24 - sensitivity * 0.3
let globalKey = '',
  globalTx = false
const controlLabel = (key) =>
  key
    .replace(/Mouse([345])/, 'Mouse $1')
    .replace('Space', 'Espacio')
    .replace('num', 'Num ')
async function setPCKey(key) {
  const result = await pc.bind(key)
  if (!result && key) {
    globalStatus('Tecla ocupada. Prueba otra.')
    note('Tecla ocupada. Elige otra en Ajustes.')
    return
  }
  globalKey = result
  localStorage.radioKey = key
  globalStatus(result ? 'Activo: ' + controlLabel(result) : 'Desactivado')
  controls()
}
pc?.ptt((down) => {
  if (automatic) return
  if (!down) {
    if (globalTx) stop()
    return
  }
  if (
    live ||
    (document.hasFocus() &&
      /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))
  )
    return
  if (
    !globalKey ||
    !me ||
    me.muted ||
    !track ||
    modal.open ||
    ws?.readyState !== 1 ||
    Date.now() - lastReply > 15000
  )
    return
  start(true)
})
pc?.pause(() => {
  releaseMic()
  note('Micrófono desactivado al bloquear o suspender Windows')
})
const samples = {}
function enableTones() {
  try {
    if (!audioContext) {
      audioContext = new AudioContext()
      for (const name of ['abrir', 'cerrar', 'entrada']) {
        fetch('/' + name + '.wav')
          .then((r) => r.arrayBuffer())
          .then((bytes) => audioContext.decodeAudioData(bytes))
          .then((buffer) => (samples[name] = buffer))
          .catch(() => {})
      }
    }
    if (audioContext.state !== 'running') audioContext.resume().catch(() => {})
  } catch {}
}
document.addEventListener('pointerdown', enableTones, { once: true })
let remoteLevel = 0, activeEffect
const frame = new Float32Array(2048)
setInterval(() => {
  if (deaf || !me) return
  for (const u of users) {
    if (!u.talk || u.muted || u.id === id) continue
    const l = links.get(u.id)
    if (!l?.meter) continue
    l.meter.getFloatTimeDomainData(frame)
    let energy = 0
    for (const v of frame) energy += v * v
    const rms = Math.sqrt(energy / frame.length)
    if (rms > 0.001) {
      l.level = l.level ? 0.8 * l.level + 0.2 * rms : rms
      remoteLevel = Math.max(remoteLevel, l.level * l.audio.volume)
    }
  }
}, 40)
function tone(name, preview = false, speaker) {
  if (!audioContext || !beepVolume || (deaf && !preview)) return
  const ctx = audioContext
  const busy = live || users.some(u => u.id !== id && u.talk)
  if (!preview && busy && name === 'entrada') return
  const peer = links.get(speaker)
  const level = speaker === 'remote' ? remoteLevel :
    peer ? (peer.level || 0.032) * peer.audio.volume : 0.055
  // At 40% the closing burst sits about 14 dB under measured speech.
  const mix = Math.min(1, level / 0.055) * (beepVolume / 100) *
    (name === 'abrir' ? 0.105 : name === 'cerrar' ? 0.21 : 0.28)
  const now = ctx.currentTime
  if (activeEffect) {
    activeEffect.gain.cancelAndHoldAtTime(now)
    activeEffect.gain.linearRampToValueAtTime(0, now + 0.008)
    activeEffect = null
  }
  if (!mix) return
  function playEffect(source, output, duration) {
    const start = now + (speaker === 'remote' ? 0.085 : 0)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(mix, start + 0.009)
    gain.gain.exponentialRampToValueAtTime(mix * 0.55, start + duration * 0.66)
    gain.gain.linearRampToValueAtTime(0, start + duration)
    output.connect(gain).connect(ctx.destination)
    activeEffect = gain
    source.onended = () => { if (activeEffect === gain) activeEffect = null }
    source.start(start)
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
  const clip = samples[name]
  if (clip) {
    const source = ctx.createBufferSource()
    source.buffer = clip
    const soften = filterEffect(ctx)
    source.connect(soften)
    playEffect(source, soften, clip.duration)
    return
  }
  // Fallback while the radio samples are loading.
  const open = name === 'abrir'
  const duration = open ? 0.088 : 0.16
  const sample = ctx.createBuffer(
    1,
    Math.ceil(duration * ctx.sampleRate),
    ctx.sampleRate,
  )
  const data = sample.getChannelData(0)
  for (let i = 0; i < data.length; i++) {
    const t = i / ctx.sampleRate
    const hit = t - (open ? 0.002 : 0.113)
    const click =
      hit < 0
        ? 0
        : Math.exp(-hit * 235) *
          (Math.sin(hit * 4800) + 0.52 * Math.sin(hit * 10800))
    const hiss = open
      ? Math.exp(-t * 47)
      : Math.min(1, t * 280) *
        Math.exp(-t * 11) *
        Math.min(1, Math.max(0, (0.119 - t) * 175))
    data[i] =
      name === 'entrada'
        ? Math.sin(2 * Math.PI * (640 + 1600 * t) * t) *
          Math.sin((Math.PI * t) / duration) *
          0.32
        : click * 0.6 +
          (Math.random() * 2 - 1) * hiss * (0.75 + 0.17 * Math.sin(312 * t))
  }
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter()
  source.buffer = sample
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(open ? 1050 : 2750, ctx.currentTime)
  filter.frequency.exponentialRampToValueAtTime(
    open ? 2450 : 800,
    ctx.currentTime + duration,
  )
  filter.Q.value = 0.72
  source.connect(filter)
  playEffect(source, filter, duration)
}
function filterEffect(ctx) {
  const low = ctx.createBiquadFilter()
  low.type = 'lowpass'
  low.frequency.value = 2450
  low.Q.value = -3
  return low
}
function globalStatus(message) {
  if ($('#globalState')) $('#globalState').textContent = message
}
function disconnectGlobal(message = 'Sin vincular') {
  pc?.bind('')
  globalKey = ''
  if (globalTx) stop()
  globalStatus(message)
  controls()
}
function releaseMic() {
  ++captureSession
  requesting = false
  stop()
  if (pc) disconnectGlobal()
  ++gateEpoch
  if (voiceNode) {
    voiceNode.port.onmessage = null
    voiceNode.port.close()
    voiceNode.disconnect()
  }
  sourceNode?.disconnect()
  inputTrack?.stop()
  track?.stop()
  voiceNode = sourceNode = track = inputTrack = null
  setMeter(0)
  controls()
}
function canTransmit() {
  return !!(
    me &&
    !me.muted &&
    !changingRoom &&
    !modal.open &&
    !login.open &&
    (pc || !document.hidden) &&
    ws?.readyState === 1 &&
    Date.now() - lastReply < 15000
  )
}
function syncGate() {
  const mode = canTransmit()
    ? automatic
      ? 'auto'
      : 'manual'
    : modal.open && $('#meter') && !me?.muted
      ? 'meter'
      : 'off'
  if (inputTrack)
    inputTrack.enabled =
      mode === 'meter' || mode === 'auto' || (mode === 'manual' && live)
  voiceNode?.port.postMessage({
    epoch: ++gateEpoch,
    mode,
    db: thresholdDb(),
    hold,
  })
}
function setMeter(rms) {
  const db = 20 * Math.log10(rms || 0.0001)
  if (modal.open && $('#meter')) {
    $('#meter').value = Math.max(0, 60 + db)
    $('#meterReadout').textContent =
      rms > 0.0001 ? `${Math.round(db)} dB` : 'Silencio'
  }
  if (!modal.open && (automatic || live)) {
    $('article').style.setProperty(
      '--level',
      Math.max(0, Math.min(1, (60 + db) / 42)),
    )
  }
}
function voiceEvent({ data }) {
  if (data.epoch !== gateEpoch) return
  if (data.rms !== undefined) return setMeter(data.rms)
  if (!automatic || !track) return
  if (data.on && canTransmit()) start(false, true)
  else stop()
}
function filter(type, hz, q, gain = 0) {
  const node = audioContext.createBiquadFilter()
  node.type = type
  node.frequency.value = hz
  node.Q.value = q
  node.gain.value = gain
  return node
}
async function mic() {
  if (requesting || track || !id || me?.muted) return
  enableTones()
  requesting = true
  controls()
  const session = ++captureSession
  try {
    const s = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: device ? { exact: device } : undefined,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    })
    const a = s.getAudioTracks()[0]
    if (session !== captureSession || !id || me?.muted) {
      a.stop()
      return
    }
    inputTrack = a
    a.enabled = false
    a.onended = () => {
      if (a === inputTrack) releaseMic()
    }
    const ctx = audioContext
    if (!workletReady)
      workletReady = ctx.audioWorklet
        ?.addModule('/voz.js')
        .then(() => true)
        .catch(() => false)
    const supported = await workletReady
    if (session !== captureSession) return
    sourceNode = ctx.createMediaStreamSource(s)
    let node = sourceNode
      .connect(filter('highpass', 190, -3))
      .connect(filter('lowpass', 4350, -3))
    if (supported) {
      voiceNode = new AudioWorkletNode(ctx, 'radio-voice', {
        outputChannelCount: [1],
      })
      voiceNode.port.onmessage = voiceEvent
      voiceNode.onprocessorerror = () => {
        if (session !== captureSession) return
        releaseMic()
        note('Error de audio. Vuelve a activar el micrófono.')
      }
      node = node.connect(voiceNode)
    } else {
      automatic = false
      note('Este dispositivo solo admite el modo de pulsar para hablar.')
    }
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -16
    compressor.knee.value = 10
    compressor.ratio.value = 2
    compressor.attack.value = 0.008
    compressor.release.value = 0.16
    const destination = ctx.createMediaStreamDestination()
    destination.channelCount = 1
    node
      .connect(filter('peaking', 1250, 0.8, 0.8))
      .connect(compressor)
      .connect(destination)
    track = destination.stream.getAudioTracks()[0]
    track.enabled = false
    await Promise.allSettled(
      [...links.values()].map((l) => l.tx?.sender.replaceTrack(track)),
    )
    if (session !== captureSession) return
    if (pc && !automatic) await setPCKey(localStorage.radioKey ?? 'F11')
    if (session === captureSession) syncGate()
  } catch {
    if (session !== captureSession) return
    releaseMic()
    note('No se pudo activar el micrófono. Revisa permisos y HTTPS.')
  } finally {
    if (session === captureSession) requesting = false
    controls()
  }
}
function mode(auto) {
  if (automatic === auto) {
    if (!track) mic()
    return
  }
  if (auto && track && !voiceNode)
    return note('Activa un navegador compatible con AudioWorklet.')
  stop()
  automatic = auto
  if (auto && pc) disconnectGlobal()
  if (!auto && track && pc) setPCKey(localStorage.radioKey ?? 'F11')
  if (auto && !track) mic()
  syncGate()
  controls()
}
$('#manual').onclick = () => mode(false)
$('#auto').onclick = () => mode(true)
$('#quickMute').onclick = releaseMic
function controls() {
  const label = me?.muted
    ? 'Silenciado por coordinación'
    : requesting
      ? 'Preparando micrófono…'
      : !track
        ? 'Activar micrófono'
        : live
          ? 'Transmitiendo'
          : automatic
            ? 'Escuchando tu voz'
            : 'Mantén pulsado para hablar'
  $('#action').textContent = label
  $('#hint').textContent = me?.muted
    ? 'Solo escucha'
    : !track
      ? 'Pulsa el micrófono para activarlo'
      : automatic
        ? 'Se activa al hablar · Toca el micro para apagarlo'
        : globalKey
          ? `${controlLabel(globalKey)} · ${live ? 'Suelta para cortar' : 'Mantén para hablar en SA-MP'}`
          : navigator.maxTouchPoints
            ? 'Suelta el micrófono para cortar'
            : 'Botón o barra espaciadora · con la ventana activa'
  $('#manual').setAttribute('aria-pressed', String(!automatic))
  $('#auto').setAttribute('aria-pressed', String(automatic))
  $('#auto').disabled = !!me?.muted
  $('#quickMute').hidden = !automatic || !track
  $('#quickMute').classList.toggle('live', live)
  ptt.setAttribute(
    'aria-label',
    automatic && track ? 'Apagar micrófono' : label,
  )
  const symbol = ptt.querySelector('use')
  const href =
    '/icons.svg#' +
    (me?.muted ? 'MicOff' : automatic && track ? 'AudioLines' : 'Mic')
  if (symbol.getAttribute('href') !== href) symbol.setAttribute('href', href)
  ptt.classList.toggle('live', live)
  const speakers = users.filter((u) => u.id !== id && u.talk)
  $('#air').textContent = live
    ? 'TX · EN EL AIRE'
    : speakers.length
      ? 'RX · ' + speakers[0].name
      : 'EN ESPERA'
  $('article').classList.toggle('onAir', live || !!speakers.length)
  $('article').classList.toggle('receiving', !live && !!speakers.length)
  $('article').classList.toggle('voice', automatic && !!track)
  ptt.disabled = !!me?.muted || requesting || changingRoom
  if (pip && !pip.closed) {
    const b = pip.document.querySelector('button')
    if (!b) return
    b.textContent = automatic && track ? `${label} · Apagar` : label
    b.classList.toggle('live', live)
    pip.document.querySelector('b').textContent =
      $('#code').textContent +
      ' · ' +
      $('#title').textContent +
      ' · ' +
      (users
        .filter((u) => u.talk)
        .map((u) => u.name)
        .join(', ') || 'En espera')
  }
}
function stop() {
  globalTx = false
  if (track) track.enabled = false
  if (inputTrack && !automatic) inputTrack.enabled = false
  if (live) {
    live = false
    if (!users.some(u => u.id !== id && u.talk)) tone('cerrar')
    send('talk', { on: false })
  }
  controls()
}
function start(fromGame = false, byVoice = false) {
  if (automatic !== byVoice || !canTransmit()) return
  if (!track) return mic()
  if (!live) {
    globalTx = fromGame
    live = true
    if (!users.some(u => u.id !== id && u.talk)) tone('abrir')
    inputTrack.enabled = true
    track.enabled = true
    send('talk', { on: true })
    controls()
  }
}
function bind(b, w) {
  b.oncontextmenu = (e) => e.preventDefault()
  b.onclick = () => {
    if (!automatic || !canTransmit()) return
    if (track) releaseMic()
    else mic()
  }
  b.onpointerdown = (e) => {
    if (e.button === 0 && !automatic) {
      b.setPointerCapture(e.pointerId)
      start()
    }
  }
  b.onlostpointercapture = b.onpointerup = () => {
    if (!globalTx && !automatic) stop()
  }
  b.onpointercancel = b.onpointerup
  w.addEventListener('keydown', (e) => {
    if (
      e.code === 'Space' &&
      !automatic &&
      !globalKey.endsWith('Space') &&
      !modal.open &&
      !login.open &&
      !/INPUT|SELECT/.test(e.target.tagName)
    ) {
      e.preventDefault()
      if (!e.repeat) start()
    }
  })
  w.addEventListener('keyup', (e) => {
    if (e.code === 'Space' && !globalTx && !automatic) stop()
  })
  w.addEventListener('blur', () => {
    if (!globalTx && !automatic) stop()
  })
}
bind(ptt, window)
document.onvisibilitychange = () => {
  if (pc) return
  if (document.hidden) stop()
  syncGate()
}
window.addEventListener('pagehide', () => {
  releaseMic()
  ws?.close()
})
$('#sound').onclick = () => {
  deaf = !deaf
  for (const l of links.values()) {
    l.audio.muted = deaf || !!users.find((u) => u.id === l.k)?.muted
    if (!deaf && l.audio.srcObject) play(l)
  }
  $('#sound').innerHTML =
    icon(deaf ? 'VolumeX' : 'Headphones') +
    (deaf ? 'Sin audio' : 'Audio activo')
  $('#sound').setAttribute('aria-pressed', String(!deaf))
}
function profile(u, sub) {
  const initials = u.name
    .split(/[ _]+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
  return `<div class="avatar ${u.admin ? 'admin' : ''}">${esc(initials)}</div><div class="grow"><b>${esc(u.name)}${u.id === id ? ' · Tú' : ''}</b><small>${esc(sub)}</small></div>`
}
function people() {
  $('#count').textContent = users.length
  $('#people').innerHTML = users
    .map((u) => {
      const l = links.get(u.id),
        ok = !l || l.pc.connectionState === 'connected'
      const status = u.muted
        ? 'Silenciado'
        : !ok
          ? ['failed', 'disconnected'].includes(l.pc.connectionState)
            ? 'Sin audio · vuelve a entrar'
            : 'Conectando audio…'
          : u.talk
            ? 'Transmitiendo'
            : u.admin
              ? 'Coordinación'
              : 'Operador'
      return `<div class="row ${u.talk ? 'talk' : ''}">${profile(u, status)}${icon(u.talk ? 'AudioLines' : u.muted ? 'MicOff' : 'Headphones')}${l ? `<button title="Volumen y permisos" data-user="${u.id}">${icon('SlidersHorizontal')}</button>` : ''}</div>`
    })
    .join('')
}
$('#people').onclick = (e) => {
  const k = e.target.closest('button')?.dataset.user,
    l = links.get(k),
    u = users.find((v) => v.id === k)
  if (!l) return
  dialog(
    `<h2>${esc(u.name)}</h2><label>Volumen individual<input type="range" min="0" max="1" step=".05" value="${l.audio.volume}"></label>${me.admin && !u.admin ? `<button id="mute">${u.muted ? 'Permitir hablar' : 'Silenciar'}</button><button class="danger" id="kick">Expulsar de la sesión</button>` : ''}`,
  )
  $('#content input').oninput = (e) => (l.audio.volume = +e.target.value)
  for (const t of ['mute', 'kick'])
    if ($('#' + t))
      $('#' + t).onclick = () => {
        send(t, { to: k })
        modal.close()
      }
}
const folded = new Set()
function render() {
  const r = rooms.find((r) => r.id === room)
  $('#title').textContent = r.name
  $('#code').textContent = departments
    .find((d) => d.id === r.department)
    .name.toUpperCase()
  $('#incident').hidden = !r.incident
  $('#incident').textContent = r.incident || ''
  $('#profile').innerHTML = profile(me, me.admin ? 'Administrador' : 'Operador')
  $('#add').hidden = $('#edit').hidden = !me.admin
  const channelNumber =
    rooms.filter((v) => v.department === r.department).indexOf(r) + 1
  $('#chatId').textContent = 'CANAL ' + String(channelNumber).padStart(2, '0')
  const layout = JSON.stringify([room, departments, rooms, me.admin])
  if (layout !== lastLayout || !$('#rooms').childElementCount) {
    lastLayout = layout
    renderRooms()
  }
  people()
  controls()
}
let lastLayout = ''
$('#search').oninput = renderRooms
function renderRooms() {
  const query = $('#search').value.toLocaleLowerCase().trim()
  $('#rooms').innerHTML =
    departments
      .map((d) => {
        const list = rooms.filter(
          (v) =>
            v.department === d.id &&
            `${d.name} ${v.name} ${v.incident || ''}`
              .toLocaleLowerCase()
              .includes(query),
        )
        if (!list.length) return ''
        const closed = !query && folded.has(d.id)
        return `<div class="department"><div class="line"><button data-fold="${d.id}" aria-expanded="${!closed}">${icon(['', 'Radio', 'Shield', 'Flame', 'HeartPulse', 'Users'][d.id] || 'Radio')}<span>${esc(d.name)}</span>${icon('ChevronRight')}</button>${me.admin ? `<button title="Configurar departamento" data-config="${d.id}">${icon('Settings')}</button>` : ''}</div>
    <div class="radios" ${closed ? 'hidden' : ''}>${list.map((v) => `<button class="${v.id === room ? 'active' : ''}" data-id="${v.id}" aria-current="${v.id === room}">${icon(v.locked ? 'Lock' : 'Radio')}<div>${esc(v.name)}${v.incident ? `<small>${esc(v.incident)}</small>` : ''}</div><small>${v.count}${v.limit ? '/' + v.limit : ''}</small></button>`).join('')}</div></div>`
      })
      .join('') || '<p>Sin resultados</p>'
}
function tune(id, pin) {
  if (changingRoom) return
  changingRoom = true
  stop()
  syncGate()
  send('join', { room: id, pin })
}
$('#rooms').onclick = (e) => {
  const data = e.target.closest('button')?.dataset
  if (data?.fold) {
    const k = +data.fold
    if (folded.has(k)) folded.delete(k)
    else folded.add(k)
    return renderRooms()
  }
  if (data?.config)
    return department(departments.find((d) => d.id === +data.config))
  const r = rooms.find(
    (r) => r.id === Number(e.target.closest('button')?.dataset.id),
  )
  if (!r) return
  if (r.id === room) return tab('radio')
  if (r.locked && !me.admin) {
    dialog(
      `<h2>${esc(r.name)}</h2><form><label>Clave de radio<input type="password" maxlength="64" required></label><button class="primary">Entrar</button></form>`,
    )
    $('#content form').onsubmit = (event) => {
      event.preventDefault()
      tune(r.id, event.target[0].value)
      modal.close()
    }
    return
  }
  tune(r.id)
}
function department(d) {
  dialog(
    `<h2>${d ? 'Configurar' : 'Crear'} departamento</h2><form><label>Nombre<input required maxlength="28" value="${esc(d?.name || '')}"></label>${d ? '' : '<p>Se crearán tres radios con voz y chat separados.</p><label>Clave inicial de las tres radios (opcional)<input type="password" maxlength="64"></label>'}<button class="primary">Guardar</button></form>${d ? '<button id="more">Añadir radio</button>' : ''}${d && d.id !== 1 ? '<button class="danger" id="remove">Eliminar departamento</button>' : ''}`,
  )
  $('#content form').onsubmit = (e) => {
    e.preventDefault()
    send(d ? 'rename' : 'department', {
      department: d?.id,
      name: e.target[0].value,
      pin: e.target.querySelector('[type=password]')?.value,
    })
    modal.close()
  }
  if (d) $('#more').onclick = () => channel(null, d.id)
  if ($('#remove'))
    $('#remove').onclick = () => {
      if (confirm('¿Eliminar el departamento, todas sus radios y sus chats?')) {
        send('remove', { department: d.id })
        modal.close()
      }
    }
}
function channel(r, department = r?.department) {
  const list = rooms.filter((v) => v.department === department)
  dialog(
    `<h2>${r ? 'Configurar' : 'Crear'} radio</h2><form><label>Nombre<input required maxlength="28" value="${esc(r?.name || '')}"></label>${r ? `<label>Caso · visible para todo el equipo<input id="case" maxlength="42" placeholder="Ej. Operativo 07" value="${esc(r.incident || '')}"></label>` : ''}${r?.id === 1 ? '' : `<label>Clave opcional<input type="password" maxlength="64" placeholder="${r?.locked ? 'Vacío conserva la clave' : 'Acceso libre'}"></label>${r ? `<label>Cupo (0 = sin límite adicional)<input id="limit" type="number" min="0" max="48" value="${r.limit || 0}"></label>` : ''}`}<button class="primary">Guardar</button></form>${r ? '<button id="clearCase">Cerrar caso y vaciar chat</button>' : ''}${r && r.id !== 1 && list.length > 3 ? '<button class="danger" id="delete">Eliminar radio</button>' : ''}${r?.locked ? '<button id="unlock">Quitar clave</button>' : ''}`,
  )
  if (r)
    $('#clearCase').onclick = () => {
      if (confirm('¿Borrar el nombre del caso y su chat para todos?')) {
        send('clear', { room: r.id })
        modal.close()
      }
    }
  $('#content form').onsubmit = (e) => {
    e.preventDefault()
    send(r ? 'edit' : 'create', {
      room: r?.id,
      department,
      incident: $('#case')?.value,
      limit: Number($('#limit')?.value || 0),
      name: e.target[0].value,
      pin: e.target.querySelector('[type=password]')?.value || undefined,
    })
    modal.close()
  }
  if ($('#unlock'))
    $('#unlock').onclick = () => {
      send('edit', { room: r.id, name: r.name, pin: '' })
      modal.close()
    }
  if (r) {
    for (const step of [-1, 1]) {
      if (!list[list.indexOf(r) + step]) continue
      const b = document.createElement('button')
      b.textContent = step === 1 ? 'Bajar radio' : 'Subir radio'
      b.onclick = () => {
        send('move', { room: r.id, step })
        modal.close()
      }
      $('#content').append(b)
    }
  }
  if ($('#delete'))
    $('#delete').onclick = () => {
      if (confirm('¿Eliminar este canal y su chat?')) {
        tune(1)
        send('delete', { room: r.id })
        modal.close()
      }
    }
}
$('#add').onclick = () => department()
$('#edit').onclick = () => channel(rooms.find((r) => r.id === room))
function setupCapture() {
  const panel = $('#globalPanel')
  panel.innerHTML = `<b>Control global · SA-MP</b>
    <p>Mantén pulsado para hablar y suelta para cortar. También funciona fuera del juego.</p>
    <button id="capture" type="button">Asignar control</button>
    <p id="globalState" role="status"></p>
    <div class="line"><button id="resetKey">Usar F11</button><button id="disableKey">Desactivar</button></div>`
  const capture = $('#capture')
  const initial = () =>
    globalStatus(
      globalKey
        ? 'Activo: ' + controlLabel(globalKey)
        : localStorage.radioKey === ''
          ? 'Desactivado'
          : 'Guardado: ' + controlLabel(localStorage.radioKey ?? 'F11'),
    )
  initial()
  let listening = false
  function finish() {
    listening = false
    capture.textContent = 'Asignar control'
    capture.classList.remove('listening')
    document.removeEventListener('keydown', onKey, true)
    document.removeEventListener('keyup', onRelease, true)
    document.removeEventListener('pointerdown', onMouse, true)
    window.removeEventListener('blur', cancel)
  }
  function cancel() {
    if (!listening) return
    finish()
    initial()
  }
  async function assign(key) {
    finish()
    if (!track || automatic) {
      localStorage.radioKey = key
      globalStatus(
        key
          ? 'Guardado: ' +
              controlLabel(key) +
              ' · Disponible en el modo manual.'
          : 'Desactivado',
      )
      return
    }
    await setPCKey(key)
  }
  function combo(e, base) {
    return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', base]
      .filter(Boolean)
      .join('+')
  }
  function onMouse(e) {
    if (!listening) return
    if (e.button === 0) return cancel()
    e.preventDefault()
    e.stopPropagation()
    const base = { 1: 'Mouse3', 3: 'Mouse4', 4: 'Mouse5' }[e.button]
    if (base) assign(combo(e, base))
    else globalStatus('Prueba el botón central, Mouse 4 o Mouse 5.')
  }
  function onKey(e) {
    e.preventDefault()
    e.stopPropagation()
    if (e.repeat) return
    if (e.code === 'Escape') return cancel()
    if (e.metaKey) return globalStatus('Elige un control sin la tecla Windows.')
    if (/^(Shift|Control|Alt)(Left|Right)$/.test(e.code)) return
    const base = e.code
      .replace(/^Key([A-Z])$/, '$1')
      .replace(/^Digit(\d)$/, '$1')
      .replace(/^Numpad(\d)$/, 'num$1')
      .replace(/^Arrow/, '')
    if (
      !/^(?:F(?:[1-9]|1\d|2[0-4])|num\d|[A-Z0-9]|Space|CapsLock|Tab|Backspace|Delete|Left|Up|Right|Down|Insert|Home|End|PageUp|PageDown)$/.test(
        base,
      )
    ) {
      return globalStatus(
        'Control no disponible. Pulsa otro o Esc para cancelar.',
      )
    }
    assign(combo(e, base))
  }
  function onRelease(e) {
    if (listening && /^(Shift|Control|Alt)(Left|Right)$/.test(e.code)) {
      e.preventDefault()
      e.stopPropagation()
      assign(e.code)
    }
  }
  capture.onclick = () => {
    if (listening) return cancel()
    listening = true
    capture.textContent = 'Pulsa una tecla o botón del ratón…'
    capture.classList.add('listening')
    globalStatus('Mouse 3, 4 y 5 disponibles · Esc para cancelar')
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('keyup', onRelease, true)
    document.addEventListener('pointerdown', onMouse, true)
    window.addEventListener('blur', cancel)
  }
  panel.onauxclick = (e) => e.preventDefault()
  panel.oncontextmenu = (e) => e.preventDefault()
  $('#resetKey').onclick = () => assign('F11')
  $('#disableKey').onclick = () => assign('')
  modal.addEventListener('close', cancel, { once: true })
}
$('#settings').onclick = () => {
  dialog(
    `<h2>Ajustes de audio</h2>
    <p>La transmisión se pausa mientras ajustas la radio.</p>
    <div class="group">
    <button id="device">${track ? 'Desactivar micrófono' : 'Activar micrófono'}</button>
    </div>
    <div class="group">
    <b>${icon('AudioLines')} Activación por voz</b>
    <div class="line meterLabel">Nivel de entrada <span id="meterReadout">${track ? 'Silencio' : 'Micrófono apagado'}</span></div>
    <div class="meter"><progress id="meter" aria-label="Nivel de entrada" max="60" value="0"></progress><i id="threshold"></i></div>
    <label>Sensibilidad <span id="sensitivityValue"></span><input id="sensitivity" type="range" min="0" max="100" value="${sensitivity}"></label>
    <p>Si se activa con el ruido de fondo, baja la sensibilidad. Tu voz debe superar la marca blanca.</p>
    <label>Cierre tras el silencio <span id="holdValue"></span><input id="hold" type="range" min="220" step="20" max="1000" value="${hold}"></label>
    </div>
    <div class="group">
    <b>${icon('Bell')} Sonidos</b>
    <label>Volumen de efectos <span id="level">${beepVolume}%</span><input id="beep" type="range" min="0" max="100" value="${beepVolume}"></label>
    <label class="choice"><input id="arrival" type="checkbox" ${arrivalSound ? 'checked' : ''}> Sonido al entrar un compañero</label>
    <div class="line"><button id="previewRadio">Apertura y cierre</button><button id="previewJoin">Oír entrada</button></div>
    </div>
    <div id="globalPanel" ${/Windows/i.test(navigator.userAgent) ? '' : 'hidden'}><b>Tecla global · SA-MP</b>
    <p>La aplicación para Windows incluye la radio y la tecla global en una sola ventana.</p>
    <a download href="/CentralVoz-Instalar.exe">Descargar CentralVoz para Windows</a>
    </div>`,
  )
  if (pc) {
    setupCapture()
    if (!automatic) $('#device').parentElement.after($('#globalPanel'))
  }
  const updateVoice = () => {
    sensitivity = +$('#sensitivity').value
    hold = +$('#hold').value
    localStorage.cvSensitivity = sensitivity
    localStorage.cvHold = hold
    $('#sensitivityValue').textContent = sensitivity + '%'
    $('#holdValue').textContent = hold + ' ms'
    $('#threshold').style.left = ((60 + thresholdDb()) / 60) * 100 + '%'
  }
  $('#sensitivity').oninput = $('#hold').oninput = updateVoice
  updateVoice()
  $('#arrival').onchange = (e) => {
    arrivalSound = e.target.checked
    localStorage.cvArrival = arrivalSound ? 'on' : 'off'
  }
  $('#previewJoin').onclick = () => {
    enableTones()
    tone('entrada', true)
  }
  $('#previewRadio').onclick = (e) => {
    const button = e.currentTarget
    button.disabled = true
    enableTones()
    tone('abrir', true)
    setTimeout(() => {
      if (modal.open && button.isConnected) tone('cerrar', true)
      button.disabled = false
    }, 700)
  }
  $('#beep').oninput = (e) => {
    beepVolume = Number(e.target.value)
    localStorage.cvBeep = beepVolume
    $('#level').textContent = beepVolume + '%'
  }
  $('#beep').onchange = () => {
    enableTones()
    tone('abrir', true)
  }
  $('#device').onclick = () => {
    if (track) {
      releaseMic()
      modal.close()
    } else {
      mic().then(() => {
        if ($('#device') && track)
          $('#device').textContent = 'Desactivar micrófono'
      })
    }
  }
  const target = $('#device')
  navigator.mediaDevices
    ?.enumerateDevices()
    .then((devices) => {
      const sources = devices.filter(
        (d) => d.kind === 'audioinput' && d.deviceId,
      )
      if (!sources.length) return
      const label = document.createElement('label'),
        select = document.createElement('select')
      label.textContent = 'Entrada'
      label.append(select)
      target.before(label)
      select.add(new Option('Predeterminada del sistema', ''))
      for (const d of sources)
        select.add(new Option(d.label || 'Micrófono', d.deviceId))
      select.value = device
      select.onchange = () => {
        device = select.value
        if (track) {
          releaseMic()
          mic()
        }
      }
    })
    .catch(() => {})
}
$('#float').hidden = !window.documentPictureInPicture
$('#float').onclick = async () => {
  try {
    pip = await documentPictureInPicture.requestWindow({
      width: 325,
      height: 145,
    })
    const d = pip.document
    d.head.innerHTML = `<link rel="stylesheet" href="${location.origin}/style.css">`
    d.body.style.cssText =
      'padding:14px;gap:12px;justify-content:center;text-align:center'
    d.body.innerHTML =
      '<b></b><button class="primary" style="touch-action:none;padding:17px"></button>'
    bind(d.querySelector('button'), pip)
    pip.onpagehide = stop
    controls()
  } catch {
    note('No se pudo abrir la ventana flotante')
  }
}
if (pc) {
  const button = $('#float')
  button.hidden = false
  button.title = 'Mantener encima'
  button.querySelector('em').textContent = 'Fijar encima'
  button.onclick = async () =>
    button.classList.toggle(
      'active',
      await pc.pin(!button.classList.contains('active')),
    )
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  if (pc) return
  $('#install').hidden = false
  $('#install').onclick = () => {
    e.prompt()
    $('#install').hidden = true
  }
})
if (!pc && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('/sw.js')
