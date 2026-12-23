// The second carriage misbehaves, rarely, and never where it can be proved.
// Three kinds of event. A: felt more than seen, often. B: small wrongness in the room. C: rare, once or twice a journey.
// Nothing is allowed to look like a fault in the picture: every change either happens slowly, or out of sight, or behind something.
import * as THREE from 'three';
import { EXT, EOUT } from '../world/glsl.js';
import { zone, LAKE_Y } from '../world/journey.js';
import { PRESS, PITCH } from './build.js';
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- someone in the fog. a tall dark upright shape among tall dark upright shapes; the train goes past and it does not turn its head
class Apparition {
  constructor(world) {
    this.world = world; const U = world.U, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.at = new THREE.InstancedBufferAttribute(new Float32Array(7 * 4), 4); g.setAttribute('iA', this.at); g.instanceCount = 0; this.u = { ...U, uGo: { value: 0 } };
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `in vec4 iA; uniform vec2 uEye; out vec2 vU; out vec3 vP; flat out float vS; void main(){ vec3 b=iA.xyz; vec2 d=normalize(uEye-b.xz); vec3 r=vec3(d.y,0.,-d.x); vU=position.xy; vS=iA.w; float h=iA.w; vP=b+r*position.x*h*.30+vec3(0.,position.y*h,0.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: EOUT + EXT + `in vec2 vU; in vec3 vP; flat in float vS; uniform float uGo; float cap(vec2 p,vec2 a,vec2 b,float r0,float r1){ vec2 q=p-a,e=b-a; float t=clamp(dot(q,e)/dot(e,e),0.,1.); return length(q-e*t)-mix(r0,r1,t); }
      void main(){ perceive(vP); if(gD<.5) discard; vec2 p=vec2(vU.x*.30,vU.y); float lean=.012*sin(vS*31.); p.x-=lean*p.y; float d=length((p-vec2(0.,.925))*vec2(1.25,1.))-.052; d=min(d,cap(p,vec2(0.,.87),vec2(0.,.80),.020,.030)); d=min(d,cap(p,vec2(0.,.775),vec2(0.,.40),.078,.092)); d=min(d,cap(p,vec2(0.,.42),vec2(0.,-.02),.094,.075)); for(float s=-1.;s<2.;s+=2.) d=min(d,cap(p,vec2(s*.082,.765),vec2(s*.108,.36),.026,.017)); // the arms hang a little lower than they should
        d+=(texture(uNoise,vU*vec2(.4,1.1)+vS).r-.5)*.014; if(d>0.||h21(gl_FragCoord.xy)>uGo) discard; o=vec4(vec3(.0011,.0014,.0017)+uSkyA*.012,1.); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; world.scene.add(this.mesh); this.list = []; world.apparition = this;
  }
  // place figures at fixed points beside the line; they are part of the landscape and slide past with it
  ground(x, z) { let y = null; for (const c of this.world.chunks.values()) { if (c.band !== 'N' && c.band !== 'M') continue; const zl = z - c.z0; if (zl < 0 || zl >= c.len) continue; const p = c.terrain.geometry.attributes.position.array; let b = 9e9; for (let i = 0; i < p.length; i += 3) { const d = (p[i] - x) ** 2 + (p[i + 2] - zl) ** 2; if (d < b) { b = d; if (d < 60) y = p[i + 1]; } } } return y; }
  stand(side, dz, scroll, n = 1) { this.list = []; for (let i = 0; i < n; i++) { const x = side * ((n > 1 ? 24 : 17.5) + i * 5.5 + (i * 7 % 3) * 2.2), z = scroll + dz + i * 6.5 * (i % 2 ? 1 : -.7), q = zone(z), ice = (x < 0 ? q.L : q.R).l > .6; let y = this.ground(x, z); if (y !== null && ice && y < LAKE_Y && y > -12) y = LAKE_Y + .1; if (y === null || y < -5.6 || y > 9) continue; /* on the lakes they stand on the ice */ this.list.push([x, y - .12, z, (i === n - 1 && n > 1 ? 2.75 : 2.05) + .06 * i]); } this.go = this.list.length ? 1 : 0; return !!this.list.length; }
  update(t, scroll) { const L = this.list; this.mesh.visible = L.length > 0; if (!L.length) return; const a = this.at.array; L.forEach((q, i) => a.set([q[0], q[1], q[2] - scroll, q[3]], i * 4)); this.at.needsUpdate = true; this.mesh.geometry.instanceCount = L.length; this.u.uGo.value = this.go; if (L.every((q) => q[2] - scroll < -170)) this.list = []; }
}

export class Haunt {
  constructor(o) {
    Object.assign(this, o); const { I2, W } = o; this.D = I2.D; this.fig = new Apparition(W); this.on = () => {}; this.run = []; this.last = {}; this.recent = []; this.calm = 24; this.inside = 0; this.visits = 0; this.wasIn = false; this.R = Math.random; this.f = new THREE.Vector3(); this.p = new THREE.Vector3(); this.hist = []; this.tension = 0; this.seed(); if (typeof location !== 'undefined' && /[?&]seed=(\d+)/.test(location.search)) { let s = +RegExp.$1; this.R = () => { s = Math.imul(s ^ s >>> 15, 1 | s); s = s + Math.imul(s ^ s >>> 7, 61 | s) ^ s; return ((s ^ s >>> 14) >>> 0) / 4294967296; }; }
  }
  // ---- can it be seen? local coordinates of the second carriage
  dot(x, y, z) { this.p.set(x - this.e.x, y - this.e.y, z - this.e.z); const l = this.p.length(); return { d: l, c: this.p.dot(this.f) / Math.max(l, 1e-3) }; }
  sees(x, y, z, c = .80, far = 9) { const q = this.dot(x, y, z); return q.c > c && q.d < far && q.d > .5; }
  hidden(x, y, z) { return this.dot(x, y, z).c < .30; }
  lights(kind, test = () => true) { return this.I2.L.map((l, i) => ({ l, i, p: l.p })).filter((q) => (!kind || q.l.kind === kind) && this.I2.power[q.i].to > 0 && test(q)); }
  // tween: fn receives progress 0..1 over s seconds, then done
  act(s, fn, done) { this.run.push({ t: 0, s, fn, done }); fn(0); }
  seed() {
    const { D, I2, A } = this; const bump = (k) => Math.sin(Math.PI * Math.min(1, k)) ** 2;
    this.events = {
      // ------------------------------------------------ A
      steps: { cat: 'A', w: 3, cool: 80, can: () => true, go: () => { this.on('steps', { z: this.e.z + (this.e.z > 0 ? -1 : 1) * 5.5, x: -.15, n: 4 + (this.R() * 3 | 0) }); } },
      board: { cat: 'A', w: 3, cool: 45, can: () => true, go: () => this.on('board', { z: Math.max(-7.5, Math.min(7.5, this.e.z + (this.R() - .5) * 9)), x: this.R() < .5 ? -1.1 : 1.1 }) },
      ice: { cat: 'A', w: 2, cool: 60, can: () => true, go: () => this.on('ice', { z: this.e.z + (this.R() - .5) * 5, x: this.R() < .5 ? -1.45 : 1.45 }) },
      stars: { cat: 'A', w: 2, cool: 70, can: () => true, go: () => this.act(16, (k) => { D.uOdd.value = 1 + 2.6 * bump(k); }) },
      breath: { cat: 'A', w: 3, cool: 55, can: () => this.sees(-1.35, 1.3, -3, .62, 8), go: () => this.act(13, (k) => { D.uBreath.value = .060 * (.5 - .5 * Math.cos(k * Math.PI * 6)) * Math.sin(Math.PI * k) ** .6; }, () => { D.uBreath.value = 0; }) },
      dim: { cat: 'A', w: 2, cool: 60, can: () => this.pick = this.lights(null, (q) => q.l.kind !== 'candle' && this.sees(...q.p, .7, 8))[0], go: () => { const { i } = this.pick; this.act(9, (k) => { I2.dim[i] = 1 - .82 * bump(k); }, () => { delete I2.dim[i]; }); } }, // the lamp fades; the light it casts does not
      // ------------------------------------------------ B
      flame: { cat: 'B', w: 3, cool: 110, can: () => this.lights('candle', (q) => this.sees(...q.p, .86, 3.4)).length, go: () => this.holdFlame(5 + this.R() * 4) },
      chair: { cat: 'B', w: 3, cool: 200, can: () => this.hidden(.74, .6, -2.3) && this.dot(.74, .6, -2.3).d > 1.6, go: () => { I2.chairYaw = (I2.chairYaw || 0) + (I2.chairYaw > .5 ? -.75 : .62); this.on('scrape', { z: -2.3, x: .74 }); } },
      clock: { cat: 'B', w: 2, cool: 150, can: () => this.sees(-.15, 2.24, -8.2, .82, 9), go: () => { const a = I2.clock || 0; this.on('clock', { z: -8.2, x: -.15 }); this.act(11, (k) => { const n = 11, q = k * n, i = Math.floor(q), f = Math.min(1, (q - i) * 7); I2.clock = a + (i + 1 - (1 - f) * (1 - f)) * Math.PI / 30; }); } }, // counts eleven minutes, the wrong way
      seat: { cat: 'B', w: 3, cool: 160, can: () => this.sees(PRESS.x, .5, PRESS.z, .74, 4.5) && !this.sat, go: () => { D.uPress.value.w = 0; this.on('seat', { z: PRESS.z, x: PRESS.x }); this.act(3.2, (k) => { D.uPress.value.w = .038 * smooth(0, .8, k); }, () => { this.sat = 26 + this.R() * 20; }); } },
      phrase: { cat: 'B', w: 1, cool: 240, can: () => true, go: () => this.on('phrase', { z: this.e.z - 4 * Math.sign(this.f.z || 1), x: 0 }) },
      gap: { cat: 'B', w: 2, cool: 170, can: () => this.dot(-.15, 1.4, -8.2).d > 3 && this.sees(-.15, 1.2, -8.2, .7, 16), go: () => this.farLight(9, false) },
      lag: { cat: 'B', w: 3, cool: 90, can: () => true, go: () => { this.lagT = 9; } },
      swap: { cat: 'B', w: 2, cool: 220, can: () => this.hidden(1, .8, 1) && this.dot(1, .8, 1).d > 2.2, go: () => { this.act(75, (k) => { D.uFig.value = k > 0 && k < 1 ? 1 : 0; }, () => { D.uFig.value = 0; }); } }, // placed while no one is looking; found, or not
      // ------------------------------------------------ C
      aurora: { cat: 'C', w: 3, cool: 260, can: () => Math.abs(this.f.x) > .45, go: () => this.holdAurora(7) },
      watcher: { cat: 'C', w: 3, cool: 240, can: () => Math.abs(this.f.x) > .5, go: () => this.fig.stand(Math.sign(this.f.x), 62, this.scroll, 1) },
      row: { cat: 'C', w: 1, cool: 600, can: () => Math.abs(this.f.x) > .5 && this.inside > 150, go: () => this.fig.stand(Math.sign(this.f.x), 72, this.scroll, 7) },
      visitor: { cat: 'C', w: 2, cool: 420, can: () => this.sees(-.15, 1.4, -8.2, .8, 14) && this.dot(-.15, 1.4, -8.2).d > 4.5 && this.inside > 90, go: () => this.farLight(15, true) },
      shut: { cat: 'C', w: 2, cool: 500, can: () => this.e.z < 2 && this.f.z < -.2 && A.v[0] > .9 && this.inside > 80, go: () => A.door(0, false) },
      hush: { cat: 'C', w: 2, cool: 300, can: () => this.inside > 60, go: () => { this.on('hush', { s: 9 }); } },
    };
  }
  holdFlame(s) { const { I2 } = this, L = this.lights('candle', (q) => !this.e || this.dot(...q.p).d < 5); for (const q of L) I2.freeze.add(q.i); const fm = this.G2.flame?.material; if (fm) this.still = this.still ?? this.time; this.on('flame', { s }); this.act(s, () => {}, () => { I2.freeze.clear(); this.still = undefined; }); }
  holdAurora(s) { const W = this.W; this.act(s, (k) => { W.aurRate = 1 - smooth(0, .06, k) * (1 - smooth(.94, 1, k)); }, () => { W.aurRate = 1; }); }
  // light under and behind the last door. sometimes someone stands between it and the glass
  farLight(s, who) { const D = this.D; this.on('far', { s, who, z: -8.2, x: -.15 }); this.act(s, (k) => { const e = smooth(0, .22, k) * (1 - smooth(.80, 1, k)); D.uFar.value.set(1.0 * e * .19, .50 * e * .19, .20 * e * .19, who ? -.15 + .36 * (1 - smooth(.18, .46, k)) - .42 * smooth(.62, .82, k) : 5); D.uEvP.value.set(-.15, .035, -8.10, 1.7); D.uEvC.value.set(.105 * e, .055 * e, .022 * e); }, () => { D.uFar.value.set(0, 0, 0, 5); D.uEvC.value.set(0, 0, 0); }); }
  // cues from the cinematic chapter
  cue(n) { if (n === 'hold-flame') this.holdFlame(6.5); else if (n === 'hold-aurora') this.holdAurora(8); else if (n === 'figure') this.fig.stand(1, 84, this.scroll, 1); else if (n === 'someone') this.act(9, (k) => { this.D.uFig.value = smooth(0, 1, k); }); else if (n === 'no-one') this.act(3.5, (k) => { this.D.uFig.value = 1 - smooth(0, 1, k); }); }
  fire(n) { const e = this.events[n]; if (!e) return false; if (e.can && !e.can()) return false; if (e.go() === false) return false; this.last[n] = this.time; this.recent.push(n); if (this.recent.length > 4) this.recent.shift(); return true; }
  update(dt, time, cam, scroll, X) {
    this.time = time; this.scroll = scroll; cam.getWorldDirection(this.f); this.e = { x: cam.position.x, y: cam.position.y, z: cam.position.z + PITCH }; const D = this.D, here = cam.position.z < -11.2;
    for (const q of this.run) { q.t += dt; q.fn(Math.min(1, q.t / q.s)); if (q.t >= q.s) { q.end = true; q.done?.(); } } this.run = this.run.filter((q) => !q.end);
    if (this.sat > 0) { this.sat -= dt; if (this.sat <= 0) { this.sat = 0; this.act(5, (k) => { D.uPress.value.w = .038 * (1 - smooth(0, 1, k)); }); } }
    // the flame's own time: it can stop, and it catches up later without a jump
    const fm = this.G2.flame?.material; if (fm) { fm.uniforms.uTime = this.ft ??= { value: time }; if (this.still === undefined) this.ft.value += dt; }
    // the reflection keeps the camera of a moment ago
    this.lagT = Math.max(0, (this.lagT || 0) - dt); this.lagK = (this.lagK || 0) + ((this.lagT > 0 ? 1 : 0) - (this.lagK || 0)) * (1 - Math.exp(-dt * 1.2)); this.G2.lag = this.lagK * .42;
    if (!here) { if (this.wasIn) { this.wasIn = false; this.calm = 14; } this.tension *= Math.exp(-dt * .3); return; }
    if (!this.wasIn) { this.wasIn = true; this.visits++; this.calm = this.visits > 1 ? 16 : 26; } this.inside += dt; this.tension = Math.min(1, this.tension + dt / 260);
    if (X && !X.on) return; // during the film only the film's own cues
    this.calm -= dt; if (this.calm > 0) return;
    // mostly nothing. then something small; seldom anything more
    const r = this.R(), cat = r < .60 ? 'A' : r < .60 + .30 * smooth(20, 70, this.inside) ? 'B' : r > .90 && this.inside > 70 ? 'C' : 'A', L = Object.entries(this.events).filter(([n, e]) => e.cat === cat && !this.recent.includes(n) && time - (this.last[n] ?? -1e9) > e.cool && e.can()); if (!L.length) { this.calm = 3 + 3 * this.R(); return; }
    let s = L.reduce((a, [, e]) => a + e.w, 0) * this.R(); for (const [n, e] of L) if ((s -= e.w) <= 0) { this.fire(n); break; } this.calm = (cat === 'A' ? 13 : cat === 'B' ? 24 : 40) + this.R() * 26;
  }
}
