// The audio thread owns the automatic gate. It keeps scanning the local input
// while the WebRTC output track is disabled, including in a minimized window.
class RadioVoice extends AudioWorkletProcessor {
  constructor() {
    super()
    this.delay = new Float32Array(Math.round(sampleRate * 0.095))
    this.meterFrames = 0
    this.mode = 'off'
    this.port.onmessage = ({ data }) => {
      this.epoch = data.epoch
      this.mode = data.mode
      this.threshold = 10 ** (data.db / 20)
      this.release = Math.round((sampleRate * data.hold) / 1000)
      this.open = false
      this.frames = this.sum = this.attack = this.quiet = this.index = 0
      this.delay.fill(0)
    }
  }
  process(inputs, outputs) {
    const input = inputs[0][0]
    const out = outputs[0][0]
    if (this.mode === 'off') return true
    const auto = this.mode === 'auto'
    for (let i = 0; i < out.length; i++) {
      const sample = input ? input[i] : 0
      if (auto) {
        if (this.open) out[i] = this.delay[this.index]
        this.delay[this.index] = sample
        this.index = (this.index + 1) % this.delay.length
      } else if (this.mode === 'manual') {
        out[i] = sample
      }
      this.sum += sample * sample
    }
    this.frames += out.length
    if (this.frames < sampleRate * 0.01) return true
    const rms = Math.sqrt(this.sum / this.frames)
    this.meterFrames += this.frames
    if (this.meterFrames >= sampleRate * 0.06) {
      this.meterFrames = 0
      this.port.postMessage({ epoch: this.epoch, rms })
    }
    if (auto) {
      // Require sustained energy to reject short clicks. A lower threshold
      // once open preserves softer consonants at the end of a word.
      if (!this.open) {
        this.attack = rms >= this.threshold ? this.attack + this.frames : 0
        if (this.attack >= sampleRate * 0.027) this.change(true)
      } else {
        this.quiet = rms < this.threshold * 0.56 ? this.quiet + this.frames : 0
        if (this.quiet >= this.release) this.change(false)
      }
    }
    this.frames = this.sum = 0
    return true
  }
  change(on) {
    this.quiet = this.attack = 0
    this.open = on
    this.port.postMessage({ epoch: this.epoch, on })
  }
}
registerProcessor('radio-voice', RadioVoice)
