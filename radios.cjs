function upgrade(db) {
  if (db.departments) return
  db.departments = []
  for (const r of [...db.rooms]) {
    db.departments.push({ id: r.id, name: r.name })
    r.department = r.id
    r.name = 'Radio 1'
    for (let n = 2; n <= 3; n++)
      db.rooms.push({
        department: r.id,
        id: db.next++,
        name: `Radio ${n}`,
        pin: r.pin,
      })
  }
}
function configure(db, m, room, name, pin, busy, history) {
  const department = db.departments.find(
    (d) => d.id === (room?.department ?? m.department),
  )
  const list = db.rooms.filter((r) => r.department === department?.id)
  if (m.t === 'department' && name && db.departments.length < 16) {
    const id = db.next
    db.departments.push({ id, name })
    for (let n = 1; n <= 3; n++)
      db.rooms.push({ department: id, id: db.next++, name: `Radio ${n}`, pin })
  } else if (m.t === 'rename' && department && name) department.name = name
  else if (m.t === 'remove' && department && department.id !== 1) {
    if (list.some((r) => busy(r.id)))
      return 'Vacía todas las radios del departamento'
    for (const r of list) history.delete(r.id)
    db.rooms = db.rooms.filter((r) => r.department !== department.id)
    db.departments.splice(db.departments.indexOf(department), 1)
  } else if (m.t === 'move' && room && [1, -1].includes(m.step)) {
    const other = list[list.indexOf(room) + m.step]
    if (!other) return 'Posición no disponible'
    const i = db.rooms.indexOf(room),
      j = db.rooms.indexOf(other)
    db.rooms[i] = other
    db.rooms[j] = room
  } else if (m.t === 'create' && department && name && list.length < 8)
    db.rooms.push({ id: db.next++, department: department.id, name, pin })
  else if (m.t === 'edit' && room && name) {
    room.name = name
    if (room.id !== 1 && m.pin !== undefined) room.pin = pin
    if (typeof m.incident === 'string')
      room.incident = m.incident.trim().slice(0, 42)
    if (
      Number.isInteger(m.limit) &&
      m.limit >= 0 &&
      m.limit <= 48 &&
      room.id !== 1
    )
      room.limit = m.limit
  } else if (m.t === 'clear' && room) {
    room.incident = ''
    history.delete(room.id)
  } else if (m.t === 'delete' && room && room.id !== 1) {
    if (list.length <= 3)
      return 'Cada departamento necesita al menos tres radios'
    if (busy(room.id)) return 'Vacía la radio antes de eliminarla'
    db.rooms.splice(db.rooms.indexOf(room), 1)
    history.delete(room.id)
  } else return 'Acción no disponible o límite alcanzado'
}
module.exports = { upgrade, configure }
