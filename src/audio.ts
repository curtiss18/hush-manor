import type { GameEvent } from "./game.ts";
/** All sound is synthesised, so there are no audio files to license or load. */
const TUNE_NOTES = [0, 0, 7, 0, 6, 0, 3, 0, 0, 0, 7, 0, 10, 8, 7, 0, 5, 0, 8, 0, 7, 0, 3, 0, 2, 0, 5, 0, 7, 11, 7, 0]; // a tiptoe in C minor; 0 after the first beat rests
export class Sound {
  private ctx?: AudioContext; private out?: GainNode; private noiseBuf?: AudioBuffer; private beat = 0; private at = 0;
  volume = 0.8;
  wake() {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext()); this.out = c.createGain(); this.out.gain.value = this.volume; this.out.connect(c.destination);
      this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    void this.ctx.resume();
  }
  sleep() { void this.ctx?.suspend(); }
  setVolume(v: number) { this.volume = v; if (this.out) this.out.gain.value = v; }
  private tone(f: number, to: number, len: number, vol: number, type: OscillatorType = "sine", delay = 0) {
    const c = this.ctx; if (!c || c.state !== "running") return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.out!); o.start(t); o.stop(t + len);
  }
  private hiss(freq: number, len: number, vol: number, delay = 0) {
    const c = this.ctx; if (!c || c.state !== "running") return;
    const t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf!; f.type = "lowpass"; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(this.out!); s.start(t, Math.random() * 0.5, len);
  }
  /** A button press. */
  pop() { this.tone(420, 880, 0.12, 0.2, "triangle"); }
  play(e: GameEvent) {
    switch (e.type) {
      case "step": { const v = Math.min(1, e.amount / 450), f = 330 - v * 190; this.tone(f, f * 1.7, 0.09, 0.05 + v * 0.22, "triangle"); if (v > 0.35) { this.hiss(500, 0.07, v * 0.2); this.tone(1500 + Math.random() * 500, 1300, 0.12, v * 0.05, "triangle", 0.04); } break; } // squeaks empty, clanks loaded
      case "pickup": this.tone(660, 990, 0.12, 0.15, "square"); this.tone(1320, 1330, 0.3, 0.1, "triangle", 0.09); break;
      case "full": this.tone(240, 120, 0.25, 0.14, "square"); break;
      case "bank": [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f, 0.35, 0.14, "triangle", i * 0.07)); break;
      case "join": this.tone(300, 900, 0.2, 0.18, "triangle"); this.tone(900, 1200, 0.2, 0.12, "triangle", 0.16); break;
      case "start": [392, 392, 523].forEach((f, i) => this.tone(f, f, 0.22, 0.16, "square", i * 0.13)); break;
      case "alert": this.tone(140, 340, 0.35, 0.22, "triangle"); break; // "huh?"
      case "rage": for (let i = 0; i < 5; i++) this.tone(110 + i * 45, 230 + i * 60, 0.16, 0.2, "sawtooth", i * 0.09); break;
      case "siren": this.tone(520, 1040, 0.3, 0.12, "square"); this.tone(1040, 520, 0.3, 0.12, "square", 0.3); break;
      case "torch": [523, 784, 1047, 1568].forEach((f, i) => this.tone(f, f * 1.02, 0.5, 0.12, "triangle", i * 0.05)); break;
      case "turbo": this.tone(130, 780, 0.55, 0.2, "sawtooth"); this.hiss(2600, 0.6, 0.15, 0.1); break;
      case "nap": [659, 523, 392, 330].forEach((f, i) => this.tone(f, f * 0.97, 0.55, 0.15, "sine", i * 0.26)); break;
      case "bright": this.tone(400, 330, 0.2, 0.12, "triangle"); break;
      case "caught": this.tone(700, 90, 0.5, 0.3, "triangle"); this.hiss(1500, 0.4, 0.2); this.tone(95, 60, 0.5, 0.35, "sawtooth", 0.85); break; // slurp, then a burp
      case "clear": [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.6, 0.14, "triangle", i * 0.11)); break;
      case "end": (e.amount ? [523, 659, 784, 1047, 1319] : [392, 370, 349, 262]).forEach((f, i) => this.tone(f, e.amount ? f : f * 0.94, 0.6, 0.18, "triangle", i * 0.28)); break;
    }
  }
  /** Tiptoe plucks that hurry as a Gulp gets closer or crosser. rush: 0 to 1 */
  music(dt: number, rush: number) {
    if ((this.beat -= dt) > 0) return;
    this.beat = Math.max(0, this.beat) + 0.24 - rush * 0.11; const i = this.at++ % 32, n = TUNE_NOTES[i];
    if (n || i % 8 === 0) { const f = 130.8 * 2 ** (n / 12); this.tone(f, f * 0.99, 0.2, 0.1 + rush * 0.05, "triangle"); if (rush > 0.5) this.tone(f * 2, f * 2, 0.1, 0.04, "square"); }
    if (i % 4 === 2) this.hiss(3500, 0.03, 0.03 + rush * 0.04);
  }
}
