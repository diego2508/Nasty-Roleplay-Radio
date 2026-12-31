// Only inspect the configured combination while its registered hotkey is held.
const codes = {
  Mouse3: 4,
  Mouse4: 5,
  Mouse5: 6,
  Space: 32,
  CapsLock: 20,
  Tab: 9,
  Backspace: 8,
  Delete: 46,
  Left: 37,
  Up: 38,
  Right: 39,
  Down: 40,
  ShiftLeft: 160,
  ShiftRight: 161,
  ControlLeft: 162,
  ControlRight: 163,
  AltLeft: 164,
  AltRight: 165,
  Ctrl: 17,
  Alt: 18,
  Shift: 16,
  Insert: 45,
  Home: 36,
  End: 35,
  PageUp: 33,
  PageDown: 34,
}
function vk(k) {
  if (codes[k]) return codes[k]
  if (/^F\d+$/.test(k)) return 111 + Number(k.slice(1))
  if (/^num\d$/.test(k)) return 96 + Number(k.slice(3))
  return k.charCodeAt(0)
}
module.exports = function createPTT(isDown, send) {
  let interval = null
  let watcher = null,
    held = false,
    armed = false
  // XBUTTON1/2 have no Electron accelerator. Observe only the assigned control.
  function watch(key) {
    up()
    const keys = key.split('+').map(vk)
    armed = !keys.every(isDown)
    watcher = setInterval(() => {
      const down = keys.every(isDown)
      if (!down) armed = true
      if (armed && held !== down) {
        held = down
        send(down)
      }
    }, 16)
  }
  function pause() {
    armed = false
    if (held) {
      held = false
      send(false)
    }
    if (interval) {
      clearInterval(interval)
      interval = null
      send(false)
    }
  }
  function up() {
    clearInterval(watcher)
    watcher = null
    pause()
  }
  function press(key) {
    if (interval) return
    const keys = key.split('+').map(vk)
    if (!keys.every(isDown)) return
    interval = setInterval(() => {
      if (!keys.every(isDown)) up()
    }, 16)
    send(true)
  }
  return { press, up, watch, pause }
}
