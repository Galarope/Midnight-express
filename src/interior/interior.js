import * as THREE from 'three';
import { VERT, SURF, frag } from './shaders.js';
import { Pass, RT, NOISE } from '../core/gpu.js';
import { buildCarriage, ANIM, ORRERY, STEAM, SEATS, HINGE } from '../carriage/build.js';
import { LAMP_Z, vaultY, HW } from '../carriage/structure.js';
import { rng } from '../core/rng.js';

const v3 = (a, b, c) => new THREE.Vector3(a, b, c), v4 = (a, b, c, d) => new THREE.Vector4(a, b, c, d);
export const MOON = v3(-0.79, 0.485, 0.37).normalize();

const UP = v3(0, 1, 0);
export class Interior {
  // the second carriage subclasses this and changes only what these describe
  spec() { return { build: () => ({ kit: buildCarriage(), steam: STEAM, seats: SEATS }), probes: Array.from({ length: 8 }, (_, i) => v4(-0.12, 1.32, -7 + i * 2, 0)), defines: {}, moonMap: { z: 0, half: 9.5, w: 6144 } }; }
  constructor(renderer, tex) {
    this.r = renderer; this.tex = tex; const sp = this.sp = this.spec(), built = sp.build();
    const kit = this.kit = built.kit; kit.layout(4096);
    this.steam = built.steam; this.seats = built.seats; this.built = built;
    const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
    const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
    // blue-noise-ish dither (void & cluster is slow; high-passed white noise is adequate here)
    const N = 128, R = rng(3); let a = Float32Array.from({ length: N * N }, () => R());
    for (let it = 0; it < 6; it++) { const b = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += a[((y + j + N) % N) * N + ((x + i + N) % N)] * (i && j ? 1 : i || j ? 2 : 4) / 16; b[y * N + x] = a[y * N + x] - s; } const o = Array.from(b.keys()).sort((p, q) => b[p] - b[q]); o.forEach((k, i) => { a[k] = i / (N * N); }); }
    this.blue = new THREE.DataTexture(a, N, N, THREE.RedFormat, THREE.FloatType); this.blue.wrapS = this.blue.wrapT = THREE.RepeatWrapping; this.blue.needsUpdate = true;
    // ---- lights
    const L = kit.lights, nl = 64, ld = new Float32Array(nl * 2 * 4);
    const look = { dome: { r: 0.058, L: 1.5 }, table: { r: 0.072, L: 2.1 }, sconce: { r: 0.034, L: 1.9 }, lantern: { r: 0.082, L: 1.25 }, candle: { r: 0.0085, L: 40 } };
    this.L = L; L.forEach((l, i) => { const k = look[l.kind]; ld.set([...l.p, k.r], i * 4); const c = l.kind === 'candle' ? [1, 0.52, 0.2] : [1, 0.60, 0.29]; const I = k.L * Math.PI * k.r * k.r; ld.set([c[0] * I, c[1] * I, c[2] * I, l.kind === 'candle' ? 1 : 0], (nl + i) * 4); });
    const tL = new THREE.DataTexture(ld, nl, 2, THREE.RGBAFormat, THREE.FloatType); tL.needsUpdate = true;
    const g = new Float32Array(8 * 32).fill(255); for (let c = 0; c < 32; c++) { const z = -8.4 + (c + 0.5) * 16.8 / 32; const o = L.map((l, i) => [i, Math.abs(l.p[2] - z) - (l.kind === 'table' ? 0.5 : l.kind === 'candle' ? 0.15 : l.kind === 'lantern' ? 0.6 : 0)]).sort((p, q) => p[1] - q[1]).slice(0, 8); o.forEach((q, i) => { g[c * 8 + i] = q[0]; }); }
    const tG = new THREE.DataTexture(g, 8, 32, THREE.RedFormat, THREE.FloatType); tG.needsUpdate = true;
    this.fl = new Float32Array(72).fill(1); this.tF = new THREE.DataTexture(this.fl, 72, 1, THREE.RedFormat, THREE.FloatType); this.tF.needsUpdate = true;
    // ---- shared uniforms
    this.probePos = sp.probes; const np = this.probePos.length;
    this.probeRT = RT(384 * 6, 384 * np);
    this.U = {
      uAnimP: { value: Array.from({ length: 16 }, () => v3(0, 0, 0)) }, uAnimQ: { value: Array.from({ length: 16 }, () => v4(0, 0, 0, 1)) }, uTime: { value: 0 }, uJolt: { value: 0 }, uFrame: { value: 0 }, uClip: { value: v4(0, 0, 0, 0) },
      uLM0: { value: black }, uLM1: { value: white }, uLM2: { value: black }, uLMOn: { value: 0 }, uLMSize: { value: new THREE.Vector2(kit.W, kit.H) }, uLights: { value: tL }, uGrid: { value: tG }, uFlick: { value: this.tF }, uProbe: { value: this.probeRT.texture }, uProbeP: { value: this.probePos }, uProbeOn: { value: 0 }, uCap: { value: 0 },
      uMoonSM: { value: white }, uMoonM: { value: new THREE.Matrix4() }, uTree: { value: white }, uTreeM: { value: new THREE.Matrix4() }, uBlue: { value: this.blue }, uMoonL: { value: MOON }, uMoonC: { value: v3(0.62, 0.80, 1.12).multiplyScalar(0.95) }, uSkyC: { value: v3(0.1, 0.15, 0.25) }, uNoise: { value: tex.noise }, uDbg: { value: 0 }, uShadeGain: { value: 1.55 }, uStar: { value: 1.7 }, uGlow: { value: 0.62 }, uWarmGain: { value: v3(1, 1, 1) }, uMetal: { value: tex.metal }, uV0: { value: null }, uV1: { value: null },
    };
    LAMP_Z.forEach((z, i) => this.U.uAnimP.value[ANIM.lantern + i].set(0, vaultY(0) - 0.062, z)); for (let i = 0; i < 6; i++) this.U.uAnimP.value[ANIM.orrery + i].set(ORRERY.x, ORRERY.y, ORRERY.z); this.U.uAnimP.value[ANIM.door].set(HINGE.x, 0, HINGE.z);
    this.extend?.(); this.makeMaterials();
    this.group = new THREE.Group(); this.glass = new THREE.Group(); this.parts = kit.build();
    for (const p of this.parts) { if (p.mat === 'ghost') continue; if (/^(glass|wine)/.test(p.mat)) { this.glassParts ??= []; this.glassParts.push(p); continue; } const [mat, tag] = p.mat.split('@'), m = new THREE.Mesh(p.geo, this.M[mat]); m.name = mat; m.userData.tag = tag; if (!this.M[mat]) console.warn('no material', p.mat); m.matrixAutoUpdate = false; this.group.add(m); }
    this.scene = new THREE.Scene(); this.scene.add(this.group); this.scene.matrixWorldAutoUpdate = true;
  }
  makeMaterials() {
    const T = this.tex, U = this.U; this.M = {};
    const mk = (id, surf, tx, un = {}, side = THREE.FrontSide) => { const u = { ...U, uTex: { value: tx || T.noise } }; for (const k in un) u[k] = { value: un[k] }; this.M[id] = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: this.frag ? this.frag(surf, id) : frag(SURF[surf]), uniforms: u, side, name: id, defines: { ...this.sp.defines } }); };
    const D = THREE.DoubleSide; this.mk = mk;
    mk('wood', 'wood', T.wood); mk('inlay', 'inlay', T.wood, { uInlay: T.inlay }); mk('floor', 'floor', T.wood);
    const metal = (id, f0, rough, tarnAmt, pit, tarn, tint = 0) => mk(id, 'metal', T.metal, { uF0: v3(...f0), uMP: v4(rough, tarnAmt, pit, tint), uTarn: v3(...tarn) });
    metal('brass', [0.93, 0.655, 0.285], 0.20, 0.42, 0.25, [0.30, 0.15, 0.05]); metal('gold2', [0.98, 0.715, 0.32], 0.15, 0.20, 0.08, [0.34, 0.18, 0.06], 0); metal('silver', [0.93, 0.905, 0.86], 0.11, 0.16, 0.05, [0.25, 0.20, 0.14]); metal('iron', [0.05, 0.05, 0.055], 0.35, 0, 0.2, [0.02, 0.02, 0.02]); metal('foil', [0.75, 0.52, 0.22], 0.24, 0.1, 0.8, [0.3, 0.15, 0.05], 0.6);
    mk('velvet', 'velvet', T.velvet, { uBase: v3(0.0125, 0.074, 0.049), uSheen: v3(0.085, 0.33, 0.215), uVP: v4(11, 0.055, 3.4, 0) }); mk('piping', 'velvet', T.velvet, { uBase: v3(0.16, 0.095, 0.028), uSheen: v3(0.34, 0.22, 0.08), uVP: v4(22, 0.05, 2.4, 0) }); mk('plush', 'velvet', T.velvet, { uBase: v3(0.5, 0.5, 0.5), uSheen: v3(0.35, 0.3, 0.25), uVP: v4(16, 0.30, 2.2, 0) }); mk('wool', 'velvet', T.pile, { uBase: v3(0.55, 0.55, 0.55), uSheen: v3(0.18, 0.17, 0.16), uVP: v4(4.5, 0.55, 2.4, 0) }, D); mk('ribbon', 'velvet', T.velvet, { uBase: v3(0.55, 0.55, 0.55), uSheen: v3(0.5, 0.42, 0.36), uVP: v4(16, 0.02, 2, 0) }, D);
    mk('curtain', 'curtain', T.velvet, { uBase: v3(0.0110, 0.062, 0.042), uSheen: v3(0.080, 0.205, 0.138), uVP: v4(9, 0.06, 3.0, 0) }, D);
    mk('cloth', 'cloth', T.weave, { uCP: v4(17.2, 0.10, 1, 1) }, D); mk('linen', 'cloth', T.weave, { uCP: v4(19, 0.12, 0, 0) }, D); mk('lace', 'lace', T.weave, {}, D);
    mk('porcelain', 'porcelain', T.noise); mk('decal', 'decal', null, { uArt: T.decal }); mk('carpet', 'carpet', T.pile, { uArt: T.carpet }); mk('ceiling', 'ceiling', T.noise, { uArt: T.ceiling }); mk('stained', 'stained', T.noise, { uArt: T.stained }); mk('print', 'print', T.noise, { uArt: T.print }, D); mk('pages', 'pages', T.noise, {}, D); mk('leather', 'leather', T.pile);
    mk('shade', 'shade', T.weave, {}, D); mk('tulip', 'tulip', null, {}, D); mk('globe', 'globe'); mk('bulb', 'bulb'); mk('cove', 'cove', null, {}, D); mk('mirror', 'mirror'); mk('wax', 'wax'); mk('petal', 'petal', null, {}, D); mk('leafmat', 'leafmat', null, {}, D); mk('marbletop', 'marble'); mk('marble', 'marble'); mk('gold', 'gold'); mk('fringe', 'fringe', null, {}, D); mk('feather', 'feather', null, {}, D);
    const simple = (id, c, r, f0, coat, cr) => mk(id, 'simple', null, { uCol: v3(...c), uPar: v4(r, f0, coat, cr) });
    simple('amber', [0.75, 0.30, 0.06], 0.2, 0.05, 1, 0.08); simple('berry', [0.42, 0.016, 0.014], 0.35, 0.04, 1, 0.12); simple('berry2', [0.9, 0.9, 0.9], 0.45, 0.04, 0.8, 0.22); simple('fruit', [0.85, 0.85, 0.85], 0.5, 0.04, 0.6, 0.30); simple('boxwood', [0.62, 0.40, 0.17], 0.42, 0.04, 0.8, 0.18); simple('ebony', [0.020, 0.013, 0.011], 0.38, 0.04, 1, 0.14); simple('waxseal', [0.36, 0.018, 0.016], 0.38, 0.045, 0.8, 0.22); simple('paint', [0.9, 0.9, 0.9], 0.45, 0.04, 0.8, 0.2); simple('cake', [0.9, 0.9, 0.9], 0.62, 0.035, 0.25, 0.35); simple('liquid', [0.45, 0.45, 0.45], 0.2, 0.03, 1, 0.03); simple('bottle', [0.010, 0.022, 0.012], 0.2, 0.05, 1, 0.045); simple('enamel', [0.02, 0.10, 0.28], 0.3, 0.05, 1, 0.06);
  }
  setLightmap(lm) { this.U.uLM0.value = lm[0]; this.U.uLM1.value = lm[1]; this.U.uLM2.value = lm[2]; this.U.uLMOn.value = 1; }
  // depth-only map of the carriage from the moon's direction (static)
  renderMoonShadow() {
    const r = this.r; const rt = new THREE.WebGLRenderTarget(this.sp.moonMap.w, 1792, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
    const mh = this.sp.moonMap.half, cam = new THREE.OrthographicCamera(-mh, mh, 2.6, -2.6, 0, 20); cam.up.set(0, 0, 1); const c = v3(0, 1.3, this.sp.moonMap.z); cam.position.copy(c).addScaledVector(MOON, 10); 
    // keep the long carriage axis on the map's X axis
    const z = MOON.clone(), x = v3(0, 0, 1).addScaledVector(z, -z.z).normalize(), y = v3().crossVectors(z, x); cam.matrixAutoUpdate = false; cam.matrix.makeBasis(x, y, z).setPosition(cam.position); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldAutoUpdate = false; cam.matrixWorldInverse.copy(cam.matrix).invert(); cam.updateProjectionMatrix();
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'precision highp float; out vec4 o; void main(){ o=vec4(gl_FragCoord.z,0.,0.,1.); }', side: THREE.DoubleSide });
    r.setRenderTarget(rt); r.setClearColor(0xffffff, 1); r.clear(); const hide = this.group.children.filter((q) => q.visible && (['fringe', 'lace', 'bulb'].includes(q.name) || q.userData.tag)); hide.forEach((q) => { q.visible = false; }); this.scene.overrideMaterial = m; const fc = this.group.children.map((q) => { const f = q.frustumCulled; q.frustumCulled = false; return f; }); r.render(this.scene, cam); this.scene.overrideMaterial = null; hide.forEach((q) => { q.visible = true; }); this.group.children.forEach((q, i) => { q.frustumCulled = fc[i]; }); r.setRenderTarget(null); r.setClearColor(0, 0);
    this.U.uMoonSM.value = rt.texture; this.U.uMoonM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.moonCam = cam;
  }
  // GGX-prefiltered octahedral probes, captured along the aisle ( two passes => inter-reflections )
  captureProbes(iterations = 2) {
    const r = this.r, cube = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); const cc = new THREE.CubeCamera(0.05, 40, cube); const bg = new THREE.Color(0.010, 0.018, 0.040); const old = this.scene.background; this.scene.background = bg;
    const np = this.probePos.length, tmp = RT(384 * 6, 384 * np);
    const pf = new Pass(NOISE + `uniform samplerCube uC; uniform float uL; vec3 octD(vec2 e){ e=e*2.-1.; vec3 d=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y); if(d.y<0.) d.xz=(1.-abs(d.zx))*vec2(d.x>=0.?1.:-1.,d.z>=0.?1.:-1.); return normalize(d); }
      void main(){ vec2 px=vec2(384.); vec2 e=(gl_FragCoord.xy-vec2(uL*384.,floor(gl_FragCoord.y/384.)*384.)-.5)/(px-1.); vec3 n=octD(clamp(e,0.,1.)); vec3 L=vec3(-1.,1.,1.); if(uL<.5){ o=vec4(textureLod(uC,n*L,0.).rgb,1.); return; } float ro=pow((uL+.9)/6.2,2.); float a=ro*ro; vec3 up=abs(n.y)<.99?vec3(0,1,0):vec3(1,0,0); vec3 t=normalize(cross(up,n)),b=cross(n,t); vec3 s=vec3(0.); float w=0.; const int NS=96; float jit=h21(gl_FragCoord.xy)*0.; for(int i=0;i<NS;i++){ float u1=(float(i)+.5)/float(NS),u2=fract(float(i)*.618034+jit); float ct=sqrt((1.-u1)/(1.+(a*a-1.)*u1)),st=sqrt(1.-ct*ct),ph=6.2831853*u2; vec3 h=t*cos(ph)*st+b*sin(ph)*st+n*ct; vec3 l=reflect(-n,h); float nl=dot(n,l); if(nl>0.){ float d=ct*ct*(a*a-1.)+1.; float pdf=a*a/(3.14159*d*d)*.25; float lod=.5*log2(6.*512.*512./(float(NS)*pdf*4.*3.14159))+.5; s+=min(textureLod(uC,l*L,clamp(lod,0.,8.)).rgb,vec3(12.))*nl; w+=nl; } } o=vec4(s/w,1.); }`, { uC: { value: cube.texture }, uL: { value: 0 } });
    this.U.uCap.value = 1; 
    for (let it = 0; it < iterations; it++) {
      for (let p = 0; p < np; p++) { cc.position.set(this.probePos[p].x, this.probePos[p].y, this.probePos[p].z); this.scene.add(cc); cc.updateMatrixWorld(); cc.update(r, this.scene); this.scene.remove(cc);
        for (let l = 0; l < 6; l++) { pf.u.uL.value = l; tmp.scissorTest = true; tmp.scissor.set(l * 384, p * 384, 384, 384); pf.render(r, tmp); } }
      const cp = new Pass('uniform sampler2D t; void main(){ o=texelFetch(t,ivec2(gl_FragCoord.xy),0); }', { t: { value: tmp.texture } }); cp.render(r, this.probeRT); this.U.uProbeOn.value = 1; }
    this.U.uCap.value = 0; tmp.dispose(); this.scene.background = old; this.envCube = cube; r.setRenderTarget(null);
  }
  swing(id, open, q = new THREE.Quaternion()) { q.setFromAxisAngle(UP, -open * 1.92); this.U.uAnimQ.value[id].set(q.x, q.y, q.z, q.w); }
  update(t, dt, motion) {
    const U = this.U; U.uTime.value = t; U.uFrame.value = (U.uFrame.value + 1) % 64; const q = new THREE.Quaternion(), e = new THREE.Euler();
    // pendulum lanterns : damped oscillators driven by carriage acceleration
    this.pend ??= LAMP_Z.map((_, i) => ({ x: 0, vx: 0, z: 0, vz: 0, w: 4.9 + i * 0.23 })); const h = Math.min(dt, 0.05);
    this.pend.forEach((p, i) => { p.vx += (-p.w * p.w * p.x - 0.55 * p.vx + motion.ax * (0.9 + 0.1 * i)) * h; p.x += p.vx * h; p.vz += (-p.w * p.w * p.z - 0.55 * p.vz + motion.az) * h; p.z += p.vz * h; e.set(p.z, 0.02 * Math.sin(t * 0.7 + i), p.x); q.setFromEuler(e); U.uAnimQ.value[ANIM.lantern + i].set(q.x, q.y, q.z, q.w); });
    const sp = [0.42, 0.27, 0.17, 0.11, 0.06, 0.035]; for (let i = 0; i < 6; i++) { q.setFromEuler(e.set(0, t * sp[i], 0)); U.uAnimQ.value[ANIM.orrery + i].set(q.x, q.y, q.z, q.w); }
    U.uJolt.value = motion.ax * 0.25;
    // flicker : each candle is an independent noisy flame, filament lamps breathe almost imperceptibly
    const n1 = (x) => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f), hh = (k) => { const v = Math.sin(k * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }; return hh(i) * (1 - s) + hh(i + 1) * s; };
    const bay = new Float32Array(8), bw = new Float32Array(8);
    this.L.forEach((l, i) => { let f; if (l.kind === 'candle') { const s = i * 37.7; f = 0.80 + 0.22 * n1(t * 2.1 + s) + 0.13 * n1(t * 6.3 + s * 2) + 0.07 * n1(t * 13.0 + s * 3); f *= 1 - 0.28 * Math.pow(n1(t * 0.9 + s * 5), 8); const b = Math.max(0, Math.min(7, Math.floor((l.p[2] + 8) / 2))); bay[b] += f; bw[b]++; } else f = 0.985 + 0.02 * n1(t * 1.3 + i * 9.1) + 0.008 * Math.sin(t * 11 + i * 3); this.fl[i] = f; });
    for (let b = 0; b < 8; b++) this.fl[64 + b] = bw[b] ? bay[b] / bw[b] : 1; this.tF.needsUpdate = true;
  }
}
