const { configure } = require('./radios.cjs')
const canonical = (name) =>
  name.normalize('NFC').replace(/ +/g, '_').toLowerCase()
const text = (v, n) =>
  typeof v === 'string'
    ? v
        .replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, '')
        .trim()
        .slice(0, n)
    : ''
module.exports = function hub(db, save, iceServers) {
  const peers = new Map(),
    history = new Map()
  const send = (s, data) => {
    if (s.readyState === 1) s.send(JSON.stringify(data))
  }
  const occupants = (id) =>
    [...peers.values()].filter((s) => s.user.room === id)
  function state(only) {
    const groups = new Map()
    for (const s of peers.values()) {
      if (!groups.has(s.user.room)) groups.set(s.user.room, [])
      groups.get(s.user.room).push(s.user)
    }
    const rooms = db.rooms.map(({ pin, ...r }) => ({
      ...r,
      locked: !!pin,
      count: groups.get(r.id)?.length || 0,
    }))
    for (const s of peers.values())
      if (!only || s.user.room === only)
        send(s, {
          t: 'state',
          rooms,
          departments: db.departments,
          users: groups.get(s.user.room),
        })
  }
  function join(s, id) {
    s.user.room = id
    s.user.talk = false
    // Only peers already tuned to this radio get the arrival cue.
    for (const p of occupants(id))
      if (p !== s) send(p, { t: 'arrival', room: id, name: s.user.name })
    send(s, {
      t: 'joined',
      id: s.user.id,
      room: id,
      history: history.get(id) || [],
      iceServers,
    })
    state()
  }
  function message(s, raw) {
    if (typeof raw !== 'string' || raw.length > 16384)
      return s.close(4008, 'Mensaje inválido')
    if (!s.until || Date.now() > s.until) {
      s.until = Date.now() + 15000
      s.budget = 100
    }
    if (--s.budget < 0) return s.close(4008, 'Demasiados mensajes')
    let m
    try {
      m = JSON.parse(raw)
    } catch {
      return s.close(4008, 'Mensaje inválido')
    }
    if (!m || typeof m !== 'object') return
    const error = (message) => send(s, { t: 'error', message }),
      name = text(m.name, 28),
      pin = text(m.pin, 64)
    if (!s.user) {
      const admin = typeof m.key === 'string' && !!m.key && m.key === db.admin
      if (
        m.t !== 'login' ||
        'invite' in m ||
        !name ||
        typeof m.key !== 'string' ||
        !m.key ||
        (!admin && m.key !== db.member)
      )
        return s.close(4003, 'Clave de acceso incorrecta')
      if (
        !admin &&
        (m.name.trim().length > 28 ||
          !/^\p{L}+(?:['’-]\p{L}+)*(?:[ _]\p{L}+(?:['’-]\p{L}+)*)+$/u.test(
            name.normalize('NFC'),
          ))
      )
        return s.close(
          4003,
          'Escribe tu nombre IC y apellido, por ejemplo Carlos_Rojas.',
        )
      if (
        [...peers.values()].some(
          (p) => canonical(p.user.name) === canonical(name),
        )
      )
        return s.close(4003, 'Nombre en uso')
      if (peers.size >= 48) return s.close(4003, 'Servidor lleno')
      const id = crypto.randomUUID()
      s.user = { id, name, admin, room: 1, talk: false, muted: false }
      peers.set(id, s)
      return join(s, 1)
    }
    const u = s.user,
      dest = peers.get(m.to),
      room = db.rooms.find((r) => r.id === m.room)
    if (m.t === 'ping') return send(s, { t: 'pong' })
    if (m.t === 'join') {
      if (!room) return error('Esa radio ya no está disponible')
      if (room.id === u.room) return
      if (!u.admin && room.pin && room.pin !== pin)
        return error('Clave de radio incorrecta')
      if (room.limit && occupants(room.id).length >= room.limit)
        return error('Radio completa')
      return join(s, room.id)
    }
    if (m.t === 'signal' && dest && dest !== s && dest.user.room === u.room)
      return send(dest, { t: 'signal', from: u.id, data: m.data })
    if (m.t === 'talk') {
      u.talk = !!m.on && !u.muted
      return state(u.room)
    }
    if (m.t === 'chat') {
      const body = text(m.body, 500)
      if (!body) return
      const msg = { t: 'chat', name: u.name, body, at: Date.now() }
      history.set(u.room, [...(history.get(u.room) || []), msg].slice(-60))
      for (const p of occupants(u.room)) send(p, msg)
      return
    }
    if (!u.admin) return
    if (m.t === 'kick' && dest && !dest.user.admin)
      return dest.close(4003, 'Sesión cerrada por coordinación')
    if (m.t === 'mute' && dest && !dest.user.admin) {
      dest.user.muted = !dest.user.muted
      dest.user.talk = false
      dest.serializeAttachment?.(dest.user)
      return state(dest.user.room)
    }
    const problem = configure(
      db,
      m,
      room,
      name,
      pin,
      (id) => occupants(id).length,
      history,
    )
    if (problem) return error(problem)
    save()
    if (m.t === 'clear')
      for (const p of occupants(room.id)) send(p, { t: 'cleared' })
    state()
  }
  return {
    message,
    restore(s) {
      if (s.user) peers.set(s.user.id, s)
    },
    disconnect(s) {
      if (peers.delete(s.user?.id)) state()
    },
  }
}
