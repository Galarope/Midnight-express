import * as THREE from 'three';
import { Interior } from '../interior/interior.js';
import { buildHollow, GANG, GANG_PANES, HINGE1, HINGE2, ID, CHAIR, PRESS, FAR_CLOCK, PITCH, swell } from './build.js';
import { DEFINES, dreadFrag, hook, ALBEDO, albScale, coveAt } from './materials.js';
import { hollowTextures } from './art.js';
import { LAMP_Z, vaultY } from '../carriage/structure.js';
import { ORRERY } from '../carriage/build.js';
const v3 = (a, b, c) => new THREE.Vector3(a, b, c), v4 = (a, b, c, d) => new THREE.Vector4(a, b, c, d);
const NL = 128, FL = NL * 4 * 2;
export { PITCH };

export class Hollow extends Interior {
  // first: the living carriage, whose light comes through the doors
  constructor(renderer, tex, first) { super(renderer, hollowTextures(tex)); this.first = first; this.D.uProbe1.value = first.probeRT.texture; this.group.children.forEach((m) => { if (m.userData.tag === 'mir') m.visible = false; }); }
  spec() {
    const ry = -110 * Math.PI / 180, rot = (h, p) => { const c = Math.cos(ry), s = Math.sin(ry), x = p[0] - h.x, z = p[2] - h.z; return [h.x + x * c + z * s, p[1], h.z - x * s + z * c]; };
    return { hook, build: buildHollow, defines: DEFINES, probes: [...Array.from({ length: 8 }, (_, i) => v4(-0.12, 1.32, -7 + i * 2, 0)), v4(-0.15, 1.30, 9.60, 0)], moonMap: { z: 1.4, half: 11, w: 6144 },
      bake: { pre: 'd_', V: [30, 26, 192], zs: 19.2, albedo: (m) => ALBEDO[m] || null, scale: albScale, cove: coveAt, moon: [.42, .60, .92], doors: { [ID.door1]: (p) => rot(HINGE1, p), [ID.door2]: (p) => rot(HINGE2, p) }, portal: { x0: -.57, x1: .27, y1: 2.03, z: GANG.z1, z2: GANG.z0 } } };
  }
  extend() {
    // light tables, flicker and the per-cell light lists live in one small float texture: it frees the two samplers the doors need
    const d = this.lt = new Float32Array(NL * 5 * 4), src = this.U.uLights.value.image.data, L = this.L; for (let i = 0; i < 64; i++) { d.set(src.subarray(i * 4, i * 4 + 4), i * 4); d.set(src.subarray((64 + i) * 4, (64 + i) * 4 + 4), (NL + i) * 4); }
    L.forEach((l, i) => { if (l.kind === 'dome') { d[i * 4 + 3] = .058; const I = 1.5 * Math.PI * .058 * .058; d.set([I, I * .6, I * .29, 0], (NL + i) * 4); } if (l.bare) { d[i * 4 + 3] = .030; const I = 9 * Math.PI * .030 * .030; d.set([I, I * .6, I * .29, 0], (NL + i) * 4); } });
    for (let c = 0; c < 40; c++) { const z = -8.4 + (c + .5) * .5, o = L.map((l, i) => [i, Math.abs(l.p[2] - z)]).sort((p, q) => p[1] - q[1]).slice(0, 8); for (let i = 0; i < 8; i++) d[(NL * (3 + (i >> 2)) + c) * 4 + (i & 3)] = o[i] ? o[i][0] : 255; }
    this.tL = new THREE.DataTexture(d, NL, 5, THREE.RGBAFormat, THREE.FloatType); this.tL.needsUpdate = true; this.fl = new Float32Array(NL).fill(1); this.tF.dispose(); this.tF = new THREE.DataTexture(this.fl, NL, 1, THREE.RedFormat, THREE.FloatType); this.tF.needsUpdate = true; this.U.uFlick.value = this.tF;
    const black = this.U.uLM0.value; this.D = { uLT: { value: this.tL }, uLM3: { value: black }, uProbe1: { value: black }, uDoor: { value: v3(0, 0, 0) }, uEmG: { value: 2.5 }, uEvP: { value: v4(0, -5, 0, 1) }, uEvC: { value: v3(0, 0, 0) }, uBreath: { value: 0 }, uFlex: { value: v4(0, 0, 0, 0) }, uPress: { value: v4(PRESS.x, PRESS.z, .17, 0) }, uFar: { value: v4(0, 0, 0, 5) }, uOdd: { value: 1 }, uFig: { value: 0 } }; Object.assign(this.U, this.D);
    const P = this.U.uAnimP.value; LAMP_Z.forEach((z, i) => { P[ID.lantern + i].y += swell(z); }); P[ID.door1].set(HINGE1.x, 0, HINGE1.z); P[ID.door2].set(HINGE2.x, 0, HINGE2.z); P[ID.chair].set(CHAIR.x, 0, CHAIR.z); for (const i of [ID.minute, ID.hour]) P[i].set(FAR_CLOCK.x, FAR_CLOCK.y + swell(-8.2) * .16, FAR_CLOCK.z);
    this.U.uMoonC.value.set(.56, .76, 1.10).multiplyScalar(1.15); this.U.uStar.value = .62; this.U.uGlow.value = .30; this.U.uShadeGain.value = 1.25;
    this.gain = new Float32Array(9).fill(1); this.dim = {}; // haunting: per-bay warm gain, per-lamp dimmer (the lamp only; its light on the room is elsewhere)
    this.power = L.map((l) => ({ v: 1, to: 1 })); this.freeze = new Set();
  }
  frag(surf, id) { return dreadFrag(surf, id); }
  makeMaterials() {
    super.makeMaterials(); const T = this.tex, mk = this.mk, U = this.U; const D = THREE.DoubleSide;
    mk('frosted', 'frosted', T.frost); mk('void', 'void'); mk('figure', 'figure', null, {}, D); mk('flame', 'flame'); mk('bellows', 'bellows', T.weave, {}, D); mk('velvet2', 'velvet', T.velvet, { uBase: v3(.066, .017, .020), uSheen: v3(.20, .072, .078), uVP: v4(11, .055, 3.2, 0) });
    const simple = (id, c, r, f0, coat, cr) => mk(id, 'simple', null, { uCol: v3(...c), uPar: v4(r, f0, coat, cr) }, D); simple('ivory', [1.05, .96, .78], .4, .045, .9, .16); simple('stain', [.30, .19, .11], .5, .035, .35, .30); simple('sauce', [.085, .048, .030], .5, .035, .6, .22); simple('enamelw', [1.2, 1.12, .98], .35, .045, .8, .12);
    void U;
  }
  // the panes and crystal of this carriage share the first one's glass shaders
  glassOptions() { return { panes: GANG_PANES, frost: 1.55, dust: { n: 2200, len: 7, reach: 6, z: [-8.1, 8.1] }, shader: (n, s) => { s = hook(s); if (n === 'pane') s = s.replace('fc*=(.55+.75*cr);', 'fc*=(.55+.75*cr)*vec3(.40,.375,.355);').replace('o=vec4(c,T*.965);', 'o=vec4(c+rf*(1.-f*.8)*.8,T*.965);'); return s; } }; }
  // reflection pass: things which are only in the glass, and things which are not
  mirror(on, side) { const s = side === 1; for (const m of this.group.children) { const t = m.userData.tag; if (!t) continue; if (t === 'mir') m.visible = on && s && this.show && (m.name !== 'figure' || this.D.uFig.value > .01); else if (t === 'nomir') m.visible = !on; } }
  setDoors(a, b) { this.swing(ID.door1, a); this.swing(ID.door2, b); const e = (x) => Math.min(1, x * 1.6) ** 1.3; this.D.uDoor.value.set(e(a), e(b), 0); }
  update(t, dt, motion) {
    const U = this.U, D = this.D; U.uTime.value = t; U.uFrame.value = (U.uFrame.value + 1) % 64; const q = new THREE.Quaternion(), e = new THREE.Euler(), h = Math.min(dt, .05), A = (id, x, y, z) => { q.setFromEuler(e.set(x, y, z)); U.uAnimQ.value[id].set(q.x, q.y, q.z, q.w); };
    // the lanterns barely answer the train any more; one of them swings to a slower rhythm than the others
    this.pend ??= LAMP_Z.map((_, i) => ({ x: 0, vx: 0, z: 0, vz: 0, w: i === 0 ? 2.1 : 4.7 + i * .2 })); this.pend.forEach((p, i) => { p.vx += (-p.w * p.w * p.x - .7 * p.vx + motion.ax * .5) * h; p.x += p.vx * h; p.vz += (-p.w * p.w * p.z - .7 * p.vz + motion.az * .5) * h; p.z += p.vz * h; A(ID.lantern + i, p.z, 0, p.x); });
    A(ID.orrery + 4, 0, this.creep || 0, 0); A(ID.chair, 0, this.chairYaw || 0, 0); const ck = this.clock || 0; A(ID.minute, 0, 0, ck); A(ID.hour, 0, 0, ck / 12); // counter-clockwise as seen from the aisle
    U.uJolt.value = motion.ax * .16; D.uFlex.value.set(motion.ax * .030, Math.abs(motion.ax) * -.010 + .006 * Math.sin(t * 2.2), 0, 0);
    const n1 = (x) => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f), hh = (k) => { const v = Math.sin(k * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }; return hh(i) * (1 - s) + hh(i + 1) * s; };
    const F = this.fl, bay = new Float32Array(9), bw = new Float32Array(9), on = new Float32Array(9), all = new Float32Array(9);
    this.L.forEach((l, i) => { const P = this.power[i]; P.v += (P.to - P.v) * (1 - Math.exp(-dt * 5)); const b = Math.max(0, Math.min(8, Math.floor((l.p[2] + 8) / 2))); let f; if (l.kind === 'candle') { const s = i * 37.7; f = .80 + .20 * n1(t * 1.7 + s) + .10 * n1(t * 5.1 + s * 2) + .05 * n1(t * 12 + s * 3); if (this.freeze.has(i)) f = this.held ??= f; bay[b] += f * l.k; bw[b] += l.k; } else { f = .985 + .02 * n1(t * 1.1 + i * 9.1); if (l.kind === 'table') { const q = Math.max(0, Math.min(8, Math.round((l.p[2] + 7) / 2))); all[q] += l.k; on[q] += l.k * P.v; } if (l.kind === 'sconce') f *= .90 + .10 * n1(t * .7 + i * 3) - .35 * Math.pow(n1(t * .31 + i * 5.7), 14); } F[i] = f * P.v * (l.kind === 'candle' ? 1 : .30 + .70 * l.k) * (this.dim[i] ?? 1); });
    if (!this.freeze.size) this.held = undefined; for (let b = 0; b < 9; b++) { F[64 + b] = bw[b] ? bay[b] / bw[b] : 1; F[80 + b] = (all[b] ? .05 + .95 * on[b] / all[b] : 1) * this.gain[b]; } this.tF.needsUpdate = true; for (let i = 0; i < NL; i++) this.lt[(NL * 2 + i) * 4] = F[i]; this.tL.needsUpdate = true; void FL;
  }
}
