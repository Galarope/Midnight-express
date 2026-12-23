// The music on board: slow carols on felt piano, music box and distant strings, synthesised live. Nothing is recorded or downloaded.
import { rng, clamp } from '../core/rng.js';
import { CAROLS, parse } from './carols.js';
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
// An ensemble writes notes ahead of time into any audio context, live or offline.
export class Ensemble {
  constructor(ctx, out) {
    this.ctx = ctx; this.R = rng(2412); this.songs = CAROLS.map(parse); this.n = 0; this.queue = []; this.t = 0;
    const node = (type, o = {}) => { const { to, ...p } = o, n = ctx['create' + type](); for (const k in p) n[k] instanceof AudioParam ? (n[k].value = p[k]) : (n[k] = p[k]); if (to) n.connect(to); return n; }; this.node = node;
    // everything passes through one soft, faintly unsteady tone, like a gramophone in the next carriage
    const tone = node('BiquadFilter', { type: 'lowpass', frequency: 2700, Q: .4, to: out }), hp = node('BiquadFilter', { type: 'highpass', frequency: 48, Q: .5, to: tone }), wow = node('Delay', { delayTime: .02, to: hp });
    const lfo = (f, depth, param) => { const o = node('Oscillator', { frequency: f, to: node('Gain', { gain: depth, to: param }) }); o.start(); }; lfo(.33, .00035, wow.delayTime);
    const hall = node('Convolver', { buffer: this.ir = this.hall(4.6), to: node('Gain', { gain: .75, to: wow }) });
    const bus = (dry, wet) => { const g = node('Gain', { to: node('Gain', { gain: dry, to: wow }) }); g.connect(node('Gain', { gain: wet, to: hall })); return g; };
    this.piano = bus(.8, .45); this.box = bus(.45, .75); this.low = bus(.9, .15);
    this.strings = node('BiquadFilter', { type: 'lowpass', frequency: 620, Q: .3, to: bus(.45, .8) }); lfo(.05, 160, this.strings.frequency);
    const wave = (h) => ctx.createPeriodicWave(new Float32Array(h.length + 1), Float32Array.from([0, ...h])); this.felt = wave([1, .4, .17, .08, .045, .02, .01]); this.warm = wave([1, .12, .03]);
  }
  hall(len) { // decaying noise whose highs die first
    const { ctx, R } = this, sr = ctx.sampleRate, n = Math.floor(len * sr), pre = Math.floor(.028 * sr), b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = pre; i < n; i++) { const t = (i - pre) / n; y += (R() * 2 - 1 - y) * (.06 + .5 * Math.exp(-t * 5)); d[i] = y * Math.exp(-t * 6.2) * Math.min(1, (i - pre) / (.02 * sr)); } } return b;
  }
  voice(t, end, bus, pan = 0) { const g = this.node('Gain', { gain: 0, to: this.node('StereoPanner', { pan, to: bus }) }); g.osc = (f, wave, detune = 0, to = g) => { const o = this.node('Oscillator', { frequency: f, detune, to }); typeof wave === 'string' ? (o.type = wave) : o.setPeriodicWave(wave); o.start(t); o.stop(end); return o; }; return g; }
  playPiano(t, m, d, v) {
    const f = hz(m), tau = 1.5 * (262 / f) ** .45, off = t + d + .35, end = off + 2.2, g = this.voice(t, end, this.piano, clamp((m - 64) / 60, -.3, .3)), lp = this.node('BiquadFilter', { type: 'lowpass', Q: .2, to: g });
    lp.frequency.setValueAtTime(500 + f * (1.4 + 3.2 * v), t); lp.frequency.setTargetAtTime(300 + f * 1.3, t + .02, .5); g.osc(f, this.felt, -2.2, lp); g.osc(f, this.felt, 2.2, lp);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .11, t + .014); g.gain.setTargetAtTime(0, t + .014, tau); g.gain.setTargetAtTime(0, off, .38);
  }
  playBox(t, m, v) {
    const f = hz(m), end = t + 5, g = this.voice(t, end, this.box, .22); g.osc(f, 'sine'); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .075, t + .006); g.gain.setTargetAtTime(0, t + .006, .95);
    const k = this.voice(t, t + 1.2, this.box, .22); k.osc(f * 3.98, 'sine'); k.gain.setValueAtTime(0, t); k.gain.linearRampToValueAtTime(v * .012, t + .004); k.gain.setTargetAtTime(0, t + .004, .14);
  }
  playStrings(t, m, d, v) { const f = hz(m), end = t + d + 6, g = this.voice(t, end, this.strings, m % 2 ? .35 : -.35); g.osc(f, 'sawtooth', -5); g.osc(f, 'sawtooth', 5.5); g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(v * .021, t, .9); g.gain.setTargetAtTime(0, t + d, 1.1); }
  playBass(t, m, d, v) { const g = this.voice(t, t + d + 3, this.low); g.osc(hz(m), this.warm); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .085, t + .07); g.gain.setTargetAtTime(0, t + .07, 2.4); g.gain.setTargetAtTime(0, t + d, .5); }
  // two unhurried verses; the lead passes between piano and music box, and swaps on the next time round
  arrange(s, t0) {
    const { R, queue: Q } = this, beat = 60 / s.bpm, intro = 2 * s.meter, total = intro + 2 * s.beats, T = (b) => t0 + b * beat + (b > total - 5 ? beat * 1.5 * ((b - total + 5) / 5) ** 2 : 0) + clamp(R.gauss() * .009, -.02, .02); // eases to a halt
    const add = (t, f) => Q.push([Math.max(t, t0), f]), swap = Math.floor((this.n - 1) / this.songs.length) % 2;
    const chord = (at, c, full) => {
      const span = c.d * beat, pad = c.iv.filter((i) => i < 12).map((i) => 50 + (c.root + i - 50 % 12 + 24) % 12), tones = c.iv.map((i) => 53 + (c.root + i - 53 % 12 + 24) % 12).sort((a, b) => a - b);
      add(T(at), (t) => { for (const m of pad) this.playStrings(t, m, span, full ? 1 : .8); this.playBass(t, 36 + c.root - (c.root > 7 ? 12 : 0), span, 1); });
      for (let b = 0, i = 0; b < c.d; b += full && c.d > 1 ? .5 : 1, i++) { if (!i) continue; const m = tones[(i - 1) % tones.length], v = (.25 + .06 * R()) * (b % 1 ? .75 : 1); add(T(at + b), (t) => this.playPiano(t, m, beat * 1.4, v)); }
    };
    for (let i = 0; i < 2; i++) chord(i * s.meter, { ...s.chords[0], d: s.meter }, false);
    for (let k = 0; k < 2; k++) {
      const at = intro + k * s.beats, box = k === (swap ? 0 : 1); for (const c of s.chords) chord(at + c.b, c, k === 1);
      for (const n of s.notes) { const arc = Math.sin(Math.PI * (((n.b + s.pickup) / (4 * s.meter)) % 1)), v = (.52 + .16 * arc + .05 * R()) * (n.b % s.meter ? .9 : 1); add(T(at + n.b), (t) => { if (box) { this.playBox(t, n.m + 12, v); this.playPiano(t, n.m, n.d * beat, v * .4); } else this.playPiano(t, n.m, n.d * beat, v); }); }
    }
    Q.sort((a, b) => a[0] - b[0]); return t0 + (total + 1.5) * beat;
  }
  write(until) { for (;;) { if (!this.queue.length) { if (this.t > until) return; const s = this.songs[this.n++ % this.songs.length]; this.title = s.name; this.t = this.arrange(s, this.t + (this.n > 1 ? 5 : .3)); } if (this.queue[0][0] > until) return; const [t, f] = this.queue.shift(); f(Math.max(t, this.ctx.currentTime + .005)); } }
}
