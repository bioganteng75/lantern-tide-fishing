// Lantern Tide — all sound is synthesised with WebAudio; no assets.
// Gentle dockside palette: water plops, reel clicks, a soft catch chime.

export class LakeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  wake() { // must be called from a user gesture at least once
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone(freq, dur, { type = 'sine', gain = 0.12, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  noise(dur, { gain = 0.1, lowpass = 900, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = lowpass;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t0);
  }
  cast()   { this.noise(0.28, { gain: 0.05, lowpass: 2400 }); this.tone(620, 0.22, { slideTo: 240, gain: 0.04 }); }
  splash(big = false) {
    this.noise(big ? 0.5 : 0.3, { gain: big ? 0.22 : 0.12, lowpass: 1100 });
    this.tone(big ? 180 : 260, 0.25, { slideTo: 90, gain: 0.08 });
  }
  nibble() { this.tone(880, 0.07, { gain: 0.05 }); }
  bite()   { this.tone(1175, 0.12, { type: 'triangle', gain: 0.14 }); this.splash(true); }
  hook(perfect) {
    this.tone(perfect ? 1568 : 1047, 0.16, { type: 'triangle', gain: 0.15 });
    if (perfect) this.tone(2093, 0.22, { type: 'triangle', gain: 0.12, delay: 0.09 });
  }
  reelClick() { this.tone(1900, 0.03, { type: 'square', gain: 0.025 }); }
  creak()  { this.tone(140, 0.18, { type: 'sawtooth', gain: 0.035, slideTo: 190 }); }
  snap()   { this.noise(0.12, { gain: 0.2, lowpass: 5000 }); this.tone(220, 0.4, { slideTo: 60, gain: 0.1 }); }
  escape() { this.splash(false); this.tone(392, 0.3, { slideTo: 262, gain: 0.07 }); }
  caught(rarity) {
    const base = { common: 523, uncommon: 587, rare: 659, epic: 784, legendary: 880 }[rarity] || 523;
    [0, 4, 7, 12].forEach((semi, i) =>
      this.tone(base * Math.pow(2, semi / 12), 0.34, { type: 'triangle', gain: 0.11, delay: i * 0.1 }));
  }
  coin()   { this.tone(1568, 0.09, { type: 'square', gain: 0.05 }); this.tone(2093, 0.16, { type: 'square', gain: 0.05, delay: 0.07 }); }
  buy()    { this.coin(); this.tone(784, 0.2, { type: 'triangle', gain: 0.09, delay: 0.14 }); }
  dawn()   { [392, 523, 659].forEach((f, i) => this.tone(f, 0.5, { gain: 0.06, delay: i * 0.16 })); }
}
