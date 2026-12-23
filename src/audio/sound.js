// Live playback of the music and of the journey. Browsers keep a page silent until the visitor's first click or key, so sound begins there if it must.
import { Ensemble } from './music.js';
import { Ambience } from './ambience.js';
import { Score } from '../dread/score.js';
export const VOLUME = { music: .378, train: .6 }; // how loud each one is; both are meant to be barely there
export class Sound {
  constructor() {
    this.on = { music: true, train: true }; this.held = false; this.live = false; const ctx = this.ctx = new AudioContext({ latencyHint: 'playback' }), gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    this.out = gain(0, ctx.destination); this.bus = { music: gain(VOLUME.music, this.out), train: gain(VOLUME.train, this.out) }; this.door = ctx.createGain(); this.band = new Ensemble(ctx, this.door); this.train = new Ambience(ctx, this.bus.train, this.band.ir); this.score = new Score(ctx, this.bus.music, this.bus.train, this.band.ir, this.train.creaks); this.door.connect(this.score.input); // the carols reach the ear through whatever doors stand between
    setInterval(() => { if (this.live && ctx.state === 'running' && this.on.music) this.band.write(ctx.currentTime + 2.5); }, 300);
    const ev = ['pointerdown', 'pointerup', 'keydown'], wake = () => { if (this.blocked) this.apply(); }; for (const e of ev) addEventListener(e, wake);
    ctx.addEventListener('statechange', () => { if (ctx.state === 'running') for (const e of ev) removeEventListener(e, wake); }); this.blocked = true; this.apply();
  }
  apply() { // fade first, then stop the clock, so everything resumes exactly where it left off
    const { ctx, out } = this, on = !this.held && (this.on.music || this.on.train), seq = this.seq = (this.seq || 0) + 1; clearTimeout(this.sleep);
    const fade = (v, tau) => { out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(v, ctx.currentTime, tau); };
    if (on) ctx.resume().then(() => { this.blocked = false; if (seq !== this.seq) return; fade(1, this.begun ? .5 : 2); this.live = this.begun = true; }).catch(() => {});
    else { this.live = false; if (ctx.state === 'running') { fade(0, .25); this.sleep = setTimeout(() => ctx.suspend(), 1500); } }
  }
  hold(h) { if (h !== this.held) { this.held = h; this.apply(); } }
  toggle(k) { if (!(this.blocked && this.on[k])) { this.on[k] = !this.on[k]; this.bus[k].gain.setTargetAtTime(this.on[k] ? VOLUME[k] : 0, this.ctx.currentTime, .35); } this.apply(); return this.on[k]; }
  event(n, e) { if (this.live && this.ctx.state === 'running') this.score.event(n, e); }
  update(scroll, cam, pass, haunt) { if (!this.live || this.ctx.state !== 'running') return; const q = cam.quaternion, p = cam.position;
    this.score.update({ x: p.x, z: p.z, fx: -2 * (q.x * q.z + q.w * q.y), fz: -(1 - 2 * (q.x * q.x + q.y * q.y)), d1: pass?.v[0] || 0, d2: pass?.v[1] || 0, tension: haunt?.tension || 0, scroll }, 1 / 60); const s = this.score, m = this.train.mod, P = s.P; m.inside = P.inside; m.gang = P.gang; m.duck = s.duck ?? 1;
    if (this.on.train) this.train.update(scroll, p.x, p.z, 1 - 2 * (q.y * q.y + q.z * q.z), 2 * (q.x * q.z - q.w * q.y)); }
}
