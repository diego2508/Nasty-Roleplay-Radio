const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const vm = require('node:vm')
const source = fs.readFileSync(require.resolve('./public/voz.js'), 'utf8')

function detector(sampleRate) {
  const events = []
  let gate,
    epoch = 0
  vm.runInNewContext(source, {
    sampleRate,
    AudioWorkletProcessor: class {
      port = {
        postMessage: (m) => {
          if ('on' in m) events.push([m.epoch, m.on])
        },
      }
    },
    registerProcessor: (name, Processor) => {
      assert.equal(name, 'radio-voice')
      gate = new Processor()
    },
  })
  const reset = (mode = 'auto', db = -39) =>
    gate.port.onmessage({ data: { mode, db, epoch: ++epoch, hold: 620 } })
  const input = (ms, amplitude) => {
    const x = new Float32Array(128).fill(amplitude)
    const out = []
    for (let i = 0; i < (ms * sampleRate) / 1000; i += x.length) {
      const y = new Float32Array(128)
      assert(gate.process([[x]], [[y]]))
      out.push(...y)
    }
    return out
  }
  reset()
  return { input, events, reset }
}

for (const rate of [44100, 48000]) {
  test(`Voz a ${rate} Hz: conserva el inicio y no cierra entre palabras`, () => {
    const { input, events } = detector(rate)
    assert(input(8, 0.4).every((v) => v === 0))
    input(150, 0.002)
    assert.equal(events.length, 0)
    const onset = input(40, 0.125)
    assert.deepEqual(events, [[1, true]])
    assert(onset.every((v) => v !== 0.125))
    const received = input(170, 0.25)
    assert.equal(received.filter((v) => v === 0.125).length, onset.length)
    input(430, 0)
    input(150, 0.15)
    input(570, 0)
    assert.deepEqual(events, [[1, true]])
    input(90, 0)
    assert.deepEqual(events, [
      [1, true],
      [1, false],
    ])
  })
  test(`Voz a ${rate} Hz: silencio, sensibilidad y cambio de radio`, () => {
    const { input, events, reset } = detector(rate)
    input(50, 0.25)
    reset('off')
    assert(input(300, 0.5).every((v) => v === 0))
    reset('meter')
    assert(input(40, 0.5).every((v) => v === 0))
    reset('auto', -24)
    assert(input(300, 0.01).every((v) => v === 0))
    assert.deepEqual(events, [[1, true]])
    reset('auto', -48)
    const out = input(220, 0.01)
    assert(out.every((v) => v < 0.02))
    assert(out.some((v) => v > 0))
    assert.deepEqual(events, [
      [1, true],
      [5, true],
    ])
    reset('manual')
    assert(input(20, 0.5).every((v) => v === 0.5))
  })
}
