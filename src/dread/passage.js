// Getting from one carriage to the other: two heavy doors, a gangway between them, and the few things aboard that answer to a hand.
import * as THREE from 'three';
import { ANIM } from '../carriage/build.js';
import { ID } from './build.js';
export const DOOR = [-8.2, -11.0], END = -26.95; // world z of the two doors, and as far as anyone can walk
const FREE = 0.72, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export class Passage {
  constructor(I, I2, P) {
    Object.assign(this, { I, I2, P }); this.v = [0, 0]; this.w = [0, 0]; this.to = [0, 0]; this.push = 0; this.past = false; this.on = () => {}; this.aim = null; const L = I2.L, lamp = (z) => L.findIndex((l) => l.kind === 'table' && Math.abs(l.p[2] - z) < .8 && l.p[0] > 0);
    this.lamps = [1, -1, -5].map((z) => ({ i: lamp(z), lit: true })).filter((l) => l.i >= 0);
    // close studies: where the eye goes, which way it faces (0 looks toward -z), and how long the lens is
    const see = (n, p, at, fov, r = 1.5) => { const d = new THREE.Vector3(...at).sub(new THREE.Vector3(...p)).normalize(); return { n, at, p, yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y), fov, r }; }, z = (l) => l - 19.2;
    this.studies = [
      see('read the letters', [0.70, 1.10, z(-1.24)], [0.755, 0.745, z(-1.02)], 40), see('look at the board', [0.42, 1.10, z(-3.16)], [0.88, 0.77, z(-2.98)], 36), see('look at the watch', [0.94, 1.02, z(7.02)], [1.13, 0.75, z(7.17)], 26),
      see('look at what was left behind', [0.60, 1.10, z(-5.30)], [0.90, 0.745, z(-5.00)], 42), see('look at the drawing', [0.80, 1.06, z(2.62)], [0.86, 0.745, z(2.83)], 34),
    ];
    this.apply();
  }
  apply() { this.I.swing(ANIM.door, this.v[0]); this.I2.setDoors(this.v[0], this.v[1]); this.P.doors[0] = this.v[0]; this.P.doors[1] = this.v[1]; }
  door(i, open, silent) { const t = open ? 1 : 0; if (this.to[i] === t) return; this.to[i] = t; if (!silent) this.on(open ? 'open' : 'close', i); }
  snap(a, b) { this.v = [a, b]; this.to = [a, b]; this.w = [0, 0]; this.apply(); }
  update(dt) { let m = false; for (const i of [0, 1]) { const d = this.to[i] - this.v[i]; if (Math.abs(d) < 1e-4 && Math.abs(this.w[i]) < 1e-3) { if (this.v[i] !== this.to[i]) { this.v[i] = this.to[i]; m = true; } continue; } // heavy, sprung, and damped by a hundred years of grease
      this.w[i] += (d * 5.2 - this.w[i] * 4.3) * dt; const p = this.v[i]; this.v[i] = clamp(p + this.w[i] * dt, 0, 1.02); m = true; if (this.to[i] === 0 && p > .012 && this.v[i] <= .012) { this.v[i] = 0; this.w[i] = 0; this.on('latch', i); } } if (m) this.apply(); }
  // where a person standing at z may walk
  range(z) { const a = this.v[0] > FREE, b = this.v[1] > FREE, m0 = this.v[0] > .02, m1 = this.v[1] > .02; if (z > DOOR[0]) return [a ? (b ? END : -10.55) : -7.75, 7.75]; if (z > DOOR[1]) return [b ? END : m1 ? -10.05 : -10.55, a ? 7.75 : m0 ? -9.15 : -8.65]; return [END, b ? (a ? 7.75 : m0 ? -9.15 : -8.65) : -11.45]; }
  walk(pos, want, dt) { const [lo, hi] = this.range(pos.z), t = clamp(pos.z, lo, hi), d = t - pos.z; pos.z = Math.abs(d) < .06 ? t : pos.z + d * (1 - Math.exp(-dt * 7)); const near = DOOR.some((q) => Math.abs(pos.z - q) < .45) || (pos.z < DOOR[0] && pos.z > DOOR[1]), x = clamp(pos.x, near ? -.40 : -.56, near ? .10 : .26); pos.x += (x - pos.x) * (1 - Math.exp(-dt * (near ? 12 : 9)));
    // once clear of the second door both swing shut behind, so that each carriage keeps to itself
    if (pos.z < DOOR[1] - 1) { if (!this.past) { this.past = true; this.door(0, false); this.door(1, false); } } else if (pos.z > DOOR[1] - .5) this.past = false;
    // leaning on a closed door opens it
    const i = DOOR.findIndex((q, k) => this.to[k] === 0 && Math.abs(pos.z - q) < .65 && want.z * (q - pos.z) > .02); this.push = i >= 0 ? this.push + dt : 0; if (this.push > .55) { this.door(i, true); this.push = 0; } }
  // what would E do here?
  look(cam) {
    const o = cam.position, f = new THREE.Vector3(); cam.getWorldDirection(f); let b = null; const test = (at, r, c, label, act) => { const d = new THREE.Vector3(at[0] - o.x, at[1] - o.y, at[2] - o.z), l = d.length(); if (l > r) return; const k = d.dot(f) / l; if (k < c) return; const s = k - l * .06; if (!b || s > b.s) b = { s, label, act }; };
    DOOR.forEach((z, i) => { if (this.to[i] === 0) test([-.15, clamp(o.y - .1, 1, 1.5), z], 1.9, .80, 'open the door', () => this.door(i, true)); else test(i ? [-.75, 1.2, z + .55] : [.45, 1.2, z - .5], 1.5, .90, 'close the door', () => this.door(i, false)); }); test([-.15, 1.2, -27.4], 1.3, .85, 'try the door', () => this.on('locked', 2));
    if (o.z < -11) { for (const s of this.studies) test(s.at, s.r, .87, s.n, () => ({ study: s })); for (const l of this.lamps) { const p = this.I2.L[l.i].p; test([p[0], p[1], p[2] - 19.2], 1.5, .945, l.lit ? 'put out the lamp' : 'light the lamp', () => { l.lit = !l.lit; this.I2.power[l.i].to = l.lit ? 1 : 0; this.on('lamp', l.i); }); } }
    return (this.aim = b);
  }
}
void ID;
