// Runs beside the page: turns the microphone into 16 kHz pieces of 120 ms.
class Mic extends AudioWorkletProcessor {
  constructor() { super(); this.out = new Float32Array(1920); this.n = 0; this.at = 0; this.sum = 0; this.k = 0; }
  process([input]) {
    const x = input[0]; if (!x) return true;
    const step = 16000 / sampleRate;
    for (let i = 0; i < x.length; i++) {
      this.sum += x[i]; this.k++; this.at += step;
      if (this.at >= 1) { this.at -= 1; this.out[this.n++] = this.sum / this.k; this.sum = 0; this.k = 0; if (this.n === 1920) { this.port.postMessage(this.out.slice()); this.n = 0; } }
    }
    return true;
  }
}
registerProcessor('mic', Mic);
