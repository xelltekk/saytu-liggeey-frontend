// Le worklet rassemble 100 ms à la fois, sans connexion audible au micro.
class SaytuCapture extends AudioWorkletProcessor {
  constructor() {
    super()
    this.block = new Float32Array(Math.round(sampleRate / 10))
    this.offset = 0
  }
  process(inputs) {
    const channel = inputs[0]?.[0]
    if (channel) for (const value of channel) {
      this.block[this.offset++] = value
      if (this.offset === this.block.length) {
        this.port.postMessage(this.block)
        this.offset = 0
      }
    }
    return true
  }
}
registerProcessor('saytu-capture', SaytuCapture)
