// The line itself: which landscape lies either side of the track at any distance travelled.
import { rng, smooth, noise2, fbm, clamp, mix } from '../core/rng.js';
export const LAKE_Y = -5.5, SPEED = 15.5;
// f forest density, l frozen lake, v open valley ; L = moon side (-x), R = +x ; r = ravine with viaduct
const S = (len, L, R, r = 0) => ({ len, L: { f: L[0], l: L[1], v: L[2] }, R: { f: R[0], l: R[1], v: R[2] }, r });
const OPEN = [S(420, [.55, 0, .2], [.10, 0, 1]), S(760, [.12, 1, 0], [.25, 0, .8]), S(330, [.35, 0, .3], [.35, 0, .3]), S(520, [.15, 0, .5], [.15, 0, .5], 1), S(470, [.95, 0, 0], [.9, 0, 0]), S(820, [.40, 0, .1], [.08, 1, 0]), S(420, [.7, 0, 0], [.15, 0, 1]), S(700, [.10, 0, 1], [.5, 0, .1]), S(420, [1, 0, 0], [1, 0, 0]), S(740, [.1, 1, 0], [.1, 1, 0]), S(520, [.2, 0, .6], [.2, 0, .6], 1)];
const SEG = []; let end = -3000, R = rng(1889);
const push = (s) => { SEG.push({ ...s, z0: end, z1: end + s.len, id: SEG.length }); end += s.len; };
[S(1000, [.6, 0, .2], [.3, 0, .6]), S(900, [.5, 0, .1], [.4, 0, .3]), S(1000, [.45, 0, .2], [.25, 0, .7])].forEach(push); end = -100; OPEN.forEach(push);
const more = () => { const side = () => { const k = R(); return k < .30 ? [R.range(.75, 1), 0, 0] : k < .60 ? [R.range(.05, .2), 0, R.range(.8, 1)] : k < .82 ? [R.range(.05, .2), 1, 0] : [R.range(.3, .6), 0, R.range(.1, .4)]; }; const last = SEG[SEG.length - 1]; const r = !last.r && R() < .16 ? 1 : 0; push(r ? S(520, [.18, 0, .5], [.18, 0, .5], 1) : S(R.range(420, 860), side(), side())); };
const find = (z) => { while (end < z + 4000) more(); let a = 0, b = SEG.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (SEG[m].z0 <= z) a = m; else b = m - 1; } return a; };
export function zone(z) {
  const i = find(z), s = SEG[i], W = 70; let t = 0, n = s; if (z > s.z1 - W && SEG[i + 1]) { n = SEG[i + 1]; t = 0.5 * smooth(s.z1 - W, s.z1, z) ; } else if (z < s.z0 + W && i > 0) { n = SEG[i - 1]; t = 0.5 * (1 - smooth(s.z0, s.z0 + W, z)); }
  const o = {}; for (const k of ['L', 'R']) o[k] = { f: mix(s[k].f, n[k].f, t), l: mix(s[k].l, n[k].l, t), v: mix(s[k].v, n[k].v, t) }; o.r = null; for (const q of [SEG[i - 1], s, SEG[i + 1]]) if (q && q.r) { const c = (q.z0 + q.z1) / 2; if (!o.r || Math.abs(c - z) < Math.abs(o.r - z)) o.r = c; } o.seg = s; return o;
}
export const ravines = (a, b) => { find(b); return SEG.filter((s) => s.r && s.z1 > a && s.z0 < b).map((s) => (s.z0 + s.z1) / 2); };

const ridged = (x, y, oct, s) => { let a = 0.5, r = 0, w = 1; for (let i = 0; i < oct; i++) { let n = 1 - Math.abs(noise2(x, y, s + i * 13)); n *= n; r += n * a * w; w = clamp(n * 1.7); a *= 0.5; const t = x * 1.62 - y * 1.21; y = x * 1.21 + y * 1.62; x = t; } return r; };
// terrain height. lod 0 = full detail, 1 = broad shape only (shadow marching)
export function height(x, z, zn, lod = 0) {
  const ax = Math.abs(x), S = x < 0 ? zn.L : zn.R, sd = x < 0 ? 1 : 2;
  let h = fbm(x / 210, z / 210, lod ? 2 : 4, 3) * 15 * smooth(10, 180, ax);
  if (!lod) h += fbm(x / 26, z / 26, 3, 40) * 1.5 * smooth(6, 40, ax);
  h += smooth(160, 1300, ax) * (60 + 190 * fbm(x / 900, z / 900, lod ? 3 : 5, 9));
  if (ax > 1100) {
    const wx = x + 420 * noise2(x / 1900, z / 1900, 21), wz = z + 420 * noise2(x / 1900, z / 1900, 22);
    const mass = clamp(0.62 + 0.75 * noise2(z / 5200, x / 6100, 31)); const m = ridged(wx / 3300, wz / 3300, lod ? 5 : 9, 50);
    h += smooth(1100, 5200, ax) * (0.35 + 0.65 * mass) * (Math.pow(m, 1.35) * 3300 - 330) + smooth(5500, 11500, ax) * 380;
  }
  h -= S.v * (smooth(16, 95, ax) * 46 + smooth(95, 460, ax) * 66) * (1 - smooth(1500, 2700, ax));
  if (S.l > 0.001) { const shore = 1 - smooth(720, 1050, ax + 190 * noise2(z / 310, sd * 7, 61)); const inner = smooth(10, 23, ax + 5 * noise2(z / 37, sd * 3, 62)); const k = S.l * shore * inner; h = mix(h, LAKE_Y - 3, smooth(0.25, 0.75, k)); h = mix(h, Math.max(h, LAKE_Y - 3), 1); }
  if (zn.r !== null) { const dz = Math.abs(z - zn.r + 46 * noise2(x / 160, zn.r, 71) + 16 * noise2(x / 45, zn.r, 72)); const fall = smooth(128, 58, dz) * (1 - smooth(700, 1500, ax)); h = mix(h, -84 + 9 * noise2(x / 70, z / 70, 73) + ax * 0.018, fall);
    const near = 1 - smooth(230, 280, Math.abs(z - zn.r)); const emb = (1 - smooth(8, 26, Math.abs(ax - 176))) * near * (1 - fall); h = mix(h, -1.6, emb); }
  // railway formation : level bed with sloping shoulders
  const nearLim = mix(clamp(h, -5, 2.4), h, smooth(12, 60, ax)); h = nearLim; const cut = zn.r !== null ? 1 - smooth(120, 62, Math.abs(z - zn.r)) : 1; h = mix(h, -1.35, (1 - smooth(3.4, 10.5, ax)) * cut);
  return h;
}
export const forestAt = (x, z, zn) => { const S = x < 0 ? zn.L : zn.R, ax = Math.abs(x); let d = clamp(S.f * 1.15 + 0.75 * fbm(x / 120, z / 120, 3, 80) * (S.f < 0.85 ? 1 : 0.4)); if (S.v > .3 || S.l > .3) d = Math.max(d * (ax < 26 ? 0.55 : 1), smooth(0.02, 0.3, fbm(x / 260, z / 260, 3, 81)) * smooth(100, 260, ax) * 0.9); if (zn.r !== null && Math.abs(z - zn.r) < 105) d *= 0.35; return d; };
