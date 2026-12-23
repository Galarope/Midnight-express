// The sound of the journey itself, as heard from inside a well-sprung carriage at night. Every sound belongs to something in the scene:
// wheels on rail joints (the same joints that jolt the carriage), wind over open country, the hollow of a viaduct, timber, glassware, clocks, the samovar,
// and the whistle of the other train that runs alongside at the ravines.
import { rng, clamp, smooth } from '../core/rng.js';
import { SPEED, zone } from '../world/journey.js';
const JOINT = 18, HEARD = 9, AXLES = [7.45, 4.95, -4.95, -7.45, -11.75, -14.25, -24.15, -26.65]; // rail length ; axle positions along the carriage, +z leading. The first meets a joint exactly when main.js jolts. Only one joint in HEARD makes a sound: at this speed, one every ten seconds or so
const ROLL = .12, WIND = .4; // the two steady, windy noises: wheels rolling on the rail, and air past the windows. 0 removes them
const CLOCKS = [[0, -8], [0, 8]], SAMOVAR = [-1.27, 1.1], GHOST = 176;
export class Ambience {
  constructor(ctx, out, ir) {
    this.ctx = ctx; this.out = out; const R = this.R = rng(1889), sr = ctx.sampleRate; this.last = null; this.L = { x: 0, z: 0, rx: 1, rz: 0 }; this.mod = { inside: 0, gang: 0, duck: 1 }; // how far into the second carriage, or on the gangway between, the listener is
    const make = (len, f, ch = 1) => { const b = ctx.createBuffer(ch, Math.floor(len * sr), sr); for (let c = 0; c < ch; c++) { const d = b.getChannelData(c); f(d, c); } return b; };
    // seamless noise beds : the tail is cross-faded into the head
    const bed = (len, k) => make(len, (d) => { const n = d.length, x = sr >> 1, a = new Float32Array(n + x); let y = 0, e = 0; for (let i = -sr; i < a.length; i++) { y += (R() * 2 - 1 - y) * k; if (i >= 0) a[i] = y; } for (let i = 0; i < n; i++) { const t = Math.min(1, i / x); d[i] = i < x ? a[i] * Math.sqrt(t) + a[n + i] * Math.sqrt(1 - t) : a[i]; e += d[i] * d[i]; } const g = .2 / Math.sqrt(e / n); for (let i = 0; i < n; i++) d[i] *= g; }, 2);
    const deep = bed(9.7, .012), airy = bed(13.1, .35);
    const loop = (buf, type, f, Q, off = 0) => { const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; s.loop = true; q.type = type; q.frequency.value = f; q.Q.value = Q; g.gain.value = 0; s.connect(q).connect(g).connect(out); s.start(0, off); return { f: q.frequency, g: g.gain }; };
    this.rumble = loop(deep, 'lowpass', 105, .5); this.hollow = loop(deep, 'bandpass', 132, 2.2, 4); this.roll = loop(airy, 'bandpass', 290, .7); this.wind = loop(airy, 'bandpass', 520, 1.1, 5); this.hiss = loop(airy, 'bandpass', 1900, .8, 8);
    // single events, drawn once and replayed with small variations
    const damp = (t, tau) => Math.exp(-t / tau), sin = (f, t) => Math.sin(6.2832 * f * t);
    this.thuds = [0, 1, 2].map((v) => make(.5, (d) => { let y = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; y += (R() * 2 - 1 - y) * .05; d[i] = Math.min(1, t / .004) * (.55 * sin(61 + 3 * v - 40 * t, t) * damp(t, .075) + 2.2 * y * damp(t, .04) + .10 * sin(318 + 23 * v, t) * damp(t, .028)); } }));
    this.creaks = [0, 1, 2, 3].map((v) => make(1.1, (d) => { // stick and slip : a run of tiny releases ringing through old timber
      const f = [310 + 45 * v, 540 + 60 * v, 905 + 70 * v], st = f.map(() => [0, 0]), len = .45 + .15 * v; let next = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; let x = 0; if (t >= next && t < len) { x = Math.sin(Math.PI * t / len) * (.4 + .6 * R()); next = t + (.012 + .022 * Math.abs(t / len - .45)) * (.75 + .5 * R()); } for (let j = 0; j < 3; j++) { const w = 6.2832 * f[j] / sr, r = Math.exp(-1 / (sr * .009)), s = st[j], y = x * Math.sin(w) + 2 * r * Math.cos(w) * s[0] - r * r * s[1]; s[1] = s[0]; s[0] = y; d[i] += y * [1, .6, .3][j]; } } let p = 0; for (const y of d) p = Math.max(p, Math.abs(y)); for (let i = 0; i < d.length; i++) d[i] *= .5 / p; }));
    this.glass = [0, 1, 2].map((v) => make(1.6, (d) => { const f = [2050, 2390, 2710][v]; for (let i = 0; i < d.length; i++) { const t = i / sr, k = t - .085 - .03 * v, one = (t) => t < 0 ? 0 : Math.min(1, t / .002) * (.5 * sin(f, t) * damp(t, .32) + .22 * sin(f * 1.006, t) * damp(t, .3) + .16 * sin(f * 2.32, t) * damp(t, .11)); d[i] = one(t) + .45 * one(k); } }));
    this.tick = [0, 1].map((v) => make(.12, (d) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.min(1, t / .0008) * (.4 * sin(1480 - 260 * v, t) * damp(t, .007) + .3 * sin(640 - 90 * v, t) * damp(t, .013)); } }));
    const far = ctx.createBiquadFilter(), hall = ctx.createConvolver(), wet = ctx.createGain(); far.type = 'lowpass'; far.frequency.value = 1050; far.Q.value = .3; hall.buffer = ir; wet.gain.value = 1; far.connect(hall).connect(wet).connect(out); const dry = ctx.createGain(); dry.gain.value = .3; far.connect(dry).connect(out); this.far = far; this.breath = airy;
    this.nextCreak = 6; this.nextGlass = 9; this.nextTick = 0; this.n = 0;
  }
  place(x, z, r = 1) { const { L } = this, dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz); return { g: 1 / (1 + (d / r) ** 2), pan: .75 * (dx * L.rx + dz * L.rz) / Math.max(d, .7) }; }
  play(buf, t, g, pan = 0, rate = 1) { if (g < 1e-5) return; const { ctx } = this, s = ctx.createBufferSource(), a = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = buf; s.playbackRate.value = rate; a.gain.value = g; p.pan.value = clamp(pan, -1, 1); s.connect(a).connect(p).connect(this.out); s.start(t); }
  whistle(t, side, long) { // a three-note chime whistle a valley away: slow to speak, sagging as the steam falls
    const { ctx } = this, pan = ctx.createStereoPanner(); pan.pan.value = side; pan.connect(this.far); let at = t; for (const d of long ? [2.6] : [.55, 2.1]) {
      const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.008, at + .22); g.gain.setValueAtTime(.008, at + d - .1); g.gain.setTargetAtTime(0, at + d - .1, .16); g.connect(pan);
      for (const f of [311, 370, 466]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(f * .965, at); o.frequency.setTargetAtTime(f, at, .09); o.frequency.setTargetAtTime(f * .95, at + d - .15, .25); o.connect(g); o.start(at); o.stop(at + d + 1.2); }
      const n = ctx.createBufferSource(), q = ctx.createBiquadFilter(), a = ctx.createGain(); n.buffer = this.breath; q.type = 'bandpass'; q.frequency.value = 760; q.Q.value = 1.5; a.gain.value = 1.1; n.connect(q).connect(a).connect(g); n.start(at, 1); n.stop(at + d + 1.2); at += d + .55;
    }
  }
  // called every frame with the distance travelled and the listener's place and right-hand direction
  update(scroll, x, z, rx, rz, now = this.ctx.currentTime) {
    const { R } = this; Object.assign(this.L, { x, z, rx, rz }); const lag = this.ctx.outputLatency || 0;
    if (this.last === null || scroll < this.last || scroll > this.last + 60) { this.last = scroll; this.hit = AXLES.map((a) => Math.floor((scroll + a - AXLES[0]) / JOINT)); this.dz = null; }
    const zn = zone(scroll), dz = zn.r === null ? null : zn.r - scroll, over = dz === null ? 0 : smooth(120, 70, Math.abs(dz));
    AXLES.forEach((a, i) => { const s = scroll + a - AXLES[0]; while ((this.hit[i] + 1) * JOINT <= s + SPEED * .35) { this.hit[i]++; if (this.hit[i] % HEARD) continue; const p = this.place(0, a, 5), t = now + (this.hit[i] * JOINT - s) / SPEED - lag; const M = this.mod, own = (i < 4 ? 1 - M.inside * .85 : Math.max(M.inside, M.gang * .7)) * (1 + 1.1 * M.gang + .25 * M.inside) * M.duck; if (own > .001) this.play(this.thuds[Math.floor(R() * 3)], Math.max(now, t), own * (.10 + .04 * R()) * (.25 + p.g) * (i % 2 ? .8 : 1), p.pan * .6, .94 + .1 * R() - .06 * over); } });
    if (dz !== null && this.dz !== null) { const side = clamp(rx, -1, 1) * .8; if (this.dz > 430 && dz <= 430) this.whistle(now + .1, side, true); if (this.dz > -150 && dz <= -150) this.whistle(now + .1, side, false); } this.dz = dz; this.last = scroll;
    if (now > this.nextCreak) { this.nextCreak = now + 8 + 16 * R(); const p = this.place(R.sign() * 1.4, R.range(-7, 7), 3); this.play(this.creaks[Math.floor(R() * 4)], now, (1 - this.mod.inside) * (.035 + .035 * R()) * (.2 + p.g), p.pan, .7 + .3 * R()); }
    if (now > this.nextGlass) { this.nextGlass = now + 7 + 15 * R(); const p = this.place(R.sign() * .95, Math.round(R.range(-3.5, 3.5)) * 2 - 1, 2); this.play(this.glass[Math.floor(R() * 3)], now, (1 - this.mod.inside) * (.010 + .012 * R()) * (.15 + p.g), p.pan, .92 + .14 * R()); }
    if (now + .3 > this.nextTick) { if (this.nextTick < now) this.nextTick = now + .05; for (const [cx, cz] of CLOCKS) { const p = this.place(cx, cz, 1.3); if (p.g > .02) this.play(this.tick[this.n % 2], this.nextTick, .13 * p.g, p.pan); } this.n++; this.nextTick += .5; }
    if (this.nextBed > now) return; this.nextBed = now + .1; // the beds drift slowly with the country outside
    const forest = clamp((zn.L.f + zn.R.f) / 2), open = clamp(Math.max(zn.L.v, zn.L.l, zn.R.v, zn.R.l) + over), pane = smooth(.15, .85, Math.abs(x)), gust = .5 + .28 * Math.sin(now * .21) + .22 * Math.sin(now * .083 + 2), sam = this.place(...SAMOVAR, .8).g, to = (p, v, tau = .6) => p.setTargetAtTime(v, now, tau);
    const { inside, gang, duck } = this.mod; to(this.rumble.g, .065 * (1 - .25 * over) * (1 + 1.5 * gang + .15 * inside) * duck); to(this.hollow.g, (.012 + .10 * over + .055 * gang + .012 * inside) * duck, gang > .1 ? .4 : 1); to(this.roll.g, ROLL * .075 * (1 + .7 * forest) * (1 - .5 * over) * (1 + 1.3 * gang - .30 * inside) * duck); to(this.roll.f, 270 + 90 * forest);
    to(this.wind.g, WIND * (.022 + .085 * open * gust) * (.7 + .8 * pane) * (1 + 1.1 * gang + .45 * inside) * duck, 1); to(this.wind.f, 380 + 260 * gust + 60 * Math.sin(now * .37), 1); to(this.hiss.g, WIND * .009 * pane * (.4 + open * gust) + .014 * sam);
  }
}
