// minimal look-dev view, no post.  ?carriage=2 for the second carriage, ?bake=<quality>&save to bake its light, &pass=door for the light through the doors
import * as THREE from 'three';
import { synthTextures } from './textures/synth.js';
import { Interior } from './interior/interior.js';
import { loadLightmap } from './interior/lightmap.js';
const q = new URLSearchParams(location.search), two = q.get('carriage') === '2';
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight, false); r.debug.onShaderError = (gl, p, vs, fs) => { const e = (gl.getShaderInfoLog(fs) || '') + (gl.getShaderInfoLog(vs) || '') + (gl.getProgramInfoLog(p) || ''); console.error('SHADER', e); window.FAILED = 'shader ' + e.slice(0, 500); };
const tm = (n, f) => { const a = performance.now(); const v = f(); r.getContext().finish(); console.log(n, ((performance.now() - a) / 1000).toFixed(2) + 's'); return v; };
const T = tm('textures', () => synthTextures(r)); let I = tm('interior build', () => new Interior(r, T)); tm('moon shadow', () => I.renderMoonShadow());
if (two) { const A = I, l = await loadLightmap(A.kit); A.setLightmap(l.lm); A.update(1, .016, { ax: 0, az: 0 }); tm('first probes', () => A.captureProbes(2)); l.lm.forEach((t) => t.dispose()); const { Hollow } = await import('./dread/interior.js'); I = tm('second build', () => new Hollow(r, T, A)); tm('moon shadow', () => I.renderMoonShadow()); }
tm('compile', () => r.compile(I.scene, new THREE.PerspectiveCamera())); const pre = two ? 'd_' : '';
if (q.has('bake')) { const { Baker } = await import('./interior/bake.js'), Q = +q.get('bake');
  if (q.get('pass') === 'door') { const B = new Baker(I, { door: true }); I.D.uLM3.value = await B.bakeDoors(I.first.probeRT.texture, Q); I.setDoors(1, 1); if (q.has('save')) await B.saveDoors(); }
  else { const B = new Baker(I); const out = await B.bake(Q, +(q.get('b') || 3)); I.setLightmap(out.textures); if (q.has('save')) await B.save(); } }
else try { const l = await loadLightmap(I.kit, 'baked/', pre); I.setLightmap(l.lm); if (l.door) I.D.uLM3.value = l.door; } catch (e) { console.warn(e.message); }
if (q.has('probe')) tm('probes', () => I.captureProbes(1));
if (two && q.has('open')) { I.setDoors(+q.get('open'), +q.get('open')); }
window.X = { r, I, T, THREE }; const cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.02, 60);
const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 }), qs = new THREE.Scene(), qm = new THREE.ShaderMaterial({ uniforms: { t: { value: rt.texture }, e: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D t; uniform float e; varying vec2 u; void main(){ vec3 c=texture2D(t,u).rgb*e; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.); }', depthTest: false }); { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), qm); m.frustumCulled = false; qs.add(m); }
window.view = (p, t, fov = 50, dbg = 0, gain = 9) => { cam.fov = fov; cam.position.set(...p); cam.lookAt(...t); cam.updateProjectionMatrix(); I.U.uDbg.value = dbg; qm.uniforms.e.value = dbg ? 1 : gain; r.setRenderTarget(rt); r.clear(); r.render(I.scene, cam); r.setRenderTarget(null); r.render(qs, cam); }; I.update(1, 0.016, { ax: 0, az: 0 }); view([-0.15, 1.5, 6], [0.1, 1.2, -4]); window.READY = true;
