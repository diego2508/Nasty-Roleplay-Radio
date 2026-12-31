const assert = require('node:assert/strict')
const { test } = require('node:test')
const ptt = require('./ptt.cjs')
test('Mouse 5 ignores the initial press, starts on the next press and stops on release', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  const keys = new Set([6])
  const events = []
  const radio = ptt(
    (k) => keys.has(k),
    (down) => events.push(down),
  )
  radio.watch('Mouse5')
  t.mock.timers.tick(100)
  keys.clear()
  t.mock.timers.tick(20)
  keys.add(5)
  t.mock.timers.tick(100)
  assert.deepEqual(events, [])
  keys.add(6)
  t.mock.timers.tick(600)
  assert.deepEqual(events, [true])
  keys.delete(6)
  t.mock.timers.tick(20)
  assert.deepEqual(events, [true, false])
  keys.add(6)
  t.mock.timers.tick(20)
  radio.up()
  assert.deepEqual(events, [true, false, true, false])
})
test('one open per hold, one close on release, no repeats', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  const keys = new Set([122])
  const events = []
  const radio = ptt(
    (k) => keys.has(k),
    (pressed) => events.push(pressed),
  )
  radio.press('F11')
  radio.press('F11')
  t.mock.timers.tick(1000)
  assert.deepEqual(events, [true])
  keys.clear()
  t.mock.timers.tick(17)
  radio.up()
  assert.deepEqual(events, [true, false])
  keys.add(17)
  keys.add(119)
  radio.press('Ctrl+F8')
  keys.delete(17)
  t.mock.timers.tick(17)
  assert.deepEqual(events, [true, false, true, false])
})
