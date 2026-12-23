import { buildCarriage } from '../src/carriage/build.js';
const k = buildCarriage(); console.time('layout'); k.layout(4096); console.timeEnd('layout');
let v = 0, t = 0, bad = 0, tex = 0; for (const p of k.patches) { v += p.nu * p.nv; t += (p.nu - 1) * (p.nv - 1) * 2; if (!p.noBake) tex += p.w * p.h; if (p.P.some((q) => !Number.isFinite(q))) bad++; }
console.log('patches', k.patches.length, 'atlas', k.W, k.H, 'fill', (tex / k.W / k.H).toFixed(3), 'verts', v, 'tris', t, 'nan', bad, 'lights', k.lights.length);
const c = k.patches.filter((p) => p.mat === 'curtain' && p.anim === 20).slice(0, 6); for (const p of c) { let x = 0; for (let i = 0; i < p.N.length; i += 3) x += p.N[i]; console.log('curtain flip', p.flip, 'meanNx', (x / (p.N.length / 3)).toFixed(3), 'x0', p.P[0].toFixed(2)); }
