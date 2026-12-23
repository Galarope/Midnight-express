import { circle, roundRect, bevel, turned, spline, resample } from '../core/kit.js';
import { rng, clamp, mix, smooth, noise2 } from '../core/rng.js';
import { HW, BAYS, PIERS, WIN, LAMP_Z, AISLE, vaultY, star, leaf } from './structure.js';

export const TABLE_Y = 0.745;
export const TR = { x0: 0.40, x1: HW - 0.012 }, TL = { x0: 0.70, x1: HW - 0.012 }; // |x| ranges for right / left tables
export const TABLE_HALF = 0.36;

// ---------------------------------------------------------------- tufting
const tuft = (a, b, sx, sy, depth, dimple = 1) => {
  const p = a / sx + b / sy, q = a / sx - b / sy;
  const dp = Math.abs(p - Math.round(p)), dq = Math.abs(q - Math.round(q));
  const line = Math.min(dp, dq) * Math.min(sx, sy) * 0.85, pt = Math.hypot(dp, dq) * Math.min(sx, sy) * 0.75;
  const puff = Math.pow(Math.abs(Math.sin(Math.PI * p) * Math.sin(Math.PI * q)), 0.42);
  return depth * (0.62 * puff + 0.38 - 0.34 * Math.exp(-((line / 0.0055) ** 2)) - 0.62 * dimple * Math.exp(-((pt / 0.0135) ** 2)));
};

// Seat: local frame, sitter faces +z. origin on floor at front-centre of cushion. w = width along x
export function seat(k, w, o = {}) {
  const R = rng(o.seed || 5); const D = 0.46, H = 0.455; const T = o.tint || [1, 1, 1];
  const cush = { dens: 110, tint: T };
  // plinth with moulded foot and brass kick strip
  k.at(0, 0.165, -D / 2 - 0.015, () => k.box('wood', w - 0.03, 0.25, D - 0.05, 0.008, { dens: 70, tint: [0.95, 0.9, 0.88] }));
  k.at(0, 0.03, -D / 2 - 0.01, () => k.box('wood', w - 0.01, 0.06, D - 0.02, 0.01, { dens: 60, tint: [0.75, 0.7, 0.7] }));
  k.at(0, 0.062, -0.019, () => k.box('brass', w - 0.03, 0.008, 0.006, 0.002, { dens: 90 }));
  // front rail inlay lozenge
  k.at(0, 0.18, -0.0145 - 0.025, () => star(k, 'brass', 0.03, 0.012, 8, 0.006));
  // ---- seat cushion : pillowed, with waterfall front, slight sag where people sit
  const people = w > 0.85 ? 2 : 1; const cy = 0.385;
  const sagA = R.range(0.6, 1.2) + (o.sag?.[0] ?? 0), sagB = R.range(0.6, 1.2) + (o.sag?.[1] ?? 0);
  const nx = Math.round(w / 0.021), nz = 34;
  k.grid('velvet', nx + 1, nz + 1, (u, v) => {
    const x = (u * 2 - 1), z = v; // v 0 back-bottom -> wraps top -> front-bottom
    // profile round the cushion: start at back top, over crown, waterfall and tuck beneath front edge
    const prof = v < 0.72 ? [-D + 0.02 + (v / 0.72) * (D - 0.055), H] : (() => { const a = (v - 0.72) / 0.28 * Math.PI * 0.95; return [-0.035 + Math.sin(a) * 0.055, H - 0.052 + Math.cos(a) * 0.052]; })();
    const ex = Math.pow(Math.abs(x), 14); const side = 1 - ex;
    let px = x * (w / 2 - 0.004), py = prof[1], pz = prof[0];
    if (v < 0.72) {
      const t = v / 0.72; const seg = people === 2 ? Math.abs(Math.sin(x * Math.PI)) : Math.sin((x * 0.5 + 0.5) * Math.PI);
      const crown = 0.030 * Math.pow(seg, 0.35) * Math.pow(Math.sin(Math.PI * clamp(t * 0.93 + 0.05)), 0.4);
      const sag = 0.011 * (x < 0 ? sagA : sagB) * Math.exp(-(((Math.abs(x) - (people === 2 ? 0.5 : 0)) / 0.27) ** 2) - (((t - 0.42) / 0.3) ** 2));
      py += crown - sag + (tuft(px, pz + 0.1, 0.17, 0.15, 0.010, 0.9) - 0.006) * side * smooth(0, 0.2, t) * smooth(1.05, 0.8, t);
    } else { const seg = people === 2 ? Math.abs(Math.sin(x * Math.PI)) : 1; pz += 0.008 * Math.pow(seg, 0.3) + 0.0015 * Math.sin(x * 60 + 2) * smooth(0.8, 1, v); }
    py -= ex * 0.03; return [px, py, pz];
  }, { toward: [0, 1, 0.3], ...cush });
  for (const s of [-1, 1]) { // cushion sides
    k.grid('velvet', 14, 6, (u, v) => { const z = -D + 0.02 + u * (D - 0.02 + 0.012); const top = H - 0.022 - (u > 0.86 ? (u - 0.86) * 0.2 : 0); return [s * (w / 2 - 0.006 + 0.008 * Math.sin(v * Math.PI)), mix(0.335, top, v), z - (u > 0.9 ? (u - 0.9) * 0.1 : 0)]; }, { toward: [s, 0, 0], ...cush });
  }
  // piping around cushion
  const pipe = (pts, r = 0.0042) => k.tube('piping', pts, r, 7, { dens: 130, tint: T });
  pipe(spline([[-w / 2 + 0.004, H - 0.017, -D + 0.03], [-w / 2 + 0.002, H - 0.015, -0.12], [-w / 2 + 0.004, H - 0.024, -0.03], [-w / 2 + 0.012, H - 0.052, 0.018], [-w / 2 + 0.05, H - 0.056, 0.024], [0, H - 0.056, 0.027], [w / 2 - 0.05, H - 0.056, 0.024], [w / 2 - 0.012, H - 0.052, 0.018], [w / 2 - 0.004, H - 0.024, -0.03], [w / 2 - 0.002, H - 0.015, -0.12], [w / 2 - 0.004, H - 0.017, -D + 0.03]], 70));
  // buttons on cushion
  const btn = (x, y, z, n) => k.at(x, y, z, () => k.rotX(n, () => k.sphere('velvet', 0.0085, 10, { sy: 0.55, dens: 160, tint: [T[0] * 0.95, T[1] * 0.95, T[2] * 0.95] })));

  // ---- back rest : tufted, raked, with rolled head
  const bh = 0.60, by = H - 0.015, rake = 0.17;
  const backPt = (x, t, h) => { // t 0..1 height along the back, h outwards
    const y = by + t * bh; const z = -D + 0.075 - rake * t * 0.62 + 0.02 * Math.sin(t * Math.PI) + (t > 0.8 ? 0.03 * smooth(0.8, 0.95, t) : 0); return [x, y, z + h]; };
  const SX = 0.135, SY = 0.125, ny = 58;
  const crest = (x) => 0.045 * Math.cos(x / (w / 2) * Math.PI * 0.5);
  const btns = [];
  k.grid('velvet', nx + 5, ny + 1, (u, v) => {
    const x = (u * 2 - 1), px = x * (w / 2 - 0.022), ex = Math.pow(Math.abs(x), 18);
    let t = v; const yy = t * bh; let h = 0;
    const m = smooth(0.0, 0.05, v) * smooth(1.0, 0.86, v) * (1 - Math.pow(Math.abs(x), 10));
    h = tuft(px, yy - 0.05, SX, SY, 0.040) * m + 0.020 * (1 - ex);
    // head roll
    const roll = smooth(0.80, 0.86, v); h = mix(h, 0.030 + 0.028 * Math.sqrt(Math.max(0, 1 - ((v - 0.92) / 0.08) ** 2)), roll) * (1 - 0.6 * ex);
    const p = backPt(px, t, h); p[1] += crest(px) * smooth(0.5, 1, t); return p;
  }, { toward: [0, 0.1, 1], dens: 130, tint: T });
  for (let iy = -8; iy < 8; iy++) for (let ix = -8; ix < 8; ix++) { // lattice points
    const a = (ix + iy) * 0.5 * SX, b = (ix - iy) * 0.5 * SY + 0.05; if (Math.abs(a) > w / 2 - 0.07 || b < 0.05 || b > bh * 0.79) continue;
    const p = backPt(a, b / bh, 0.0165); btns.push(p); btn(p[0], p[1] + crest(a) * smooth(0.5, 1, b / bh), p[2], Math.PI / 2);
  }
  pipe(Array.from({ length: 30 }, (_, i) => { const x = (i / 29 * 2 - 1) * (w / 2 - 0.02); const p = backPt(x, 0.815, 0.034); p[1] += crest(x) * 0.68; return p; }), 0.0036);
  // seat-back carcass & carved crest rail
  k.grid('wood', 12, 14, (u, v) => { const x = (u * 2 - 1) * (w / 2 - 0.005); const p = backPt(x, v * 1.02, -0.042); p[1] += crest(x) * smooth(0.5, 1, v); return p; }, { toward: [0, 0, -1], dens: 60, tint: [0.95, 0.9, 0.9], swap: true });
  const rail = bevel([[-0.040, -0.012], [0.040, -0.012], [0.046, 0.0], [0.040, 0.012], [0.026, 0.016], [0.018, 0.026], [0.0, 0.031], [-0.018, 0.026], [-0.026, 0.016], [-0.040, 0.012], [-0.046, 0.0]], 0.002, true);
  k.sweep('wood', rail, Array.from({ length: 25 }, (_, i) => { const x = (i / 24 * 2 - 1) * (w / 2 - 0.002); const p = backPt(x, 1.0, 0.0); return [p[0], p[1] + crest(x) + 0.012, p[2] - 0.004]; }), { up: [0, 1, 0], cap: true, dens: 120, tint: [1.15, 1.03, 0.98] });
  k.tube('brass', Array.from({ length: 25 }, (_, i) => { const x = (i / 24 * 2 - 1) * (w / 2 - 0.02); const p = backPt(x, 1.0, 0.0); return [p[0], p[1] + crest(x) + 0.013, p[2] + 0.041]; }), 0.0026, 6, { dens: 110 });
  // ---- end panels: scrolled silhouettes with brass stringing
  const S = [[0.02, 0.0], [0.015, 0.20], [0.005, 0.34], [0.03, 0.44], [0.055, 0.535], [0.045, 0.605], [0.0, 0.640], [-0.06, 0.632], [-0.13, 0.605], [-0.20, 0.615], [-0.27, 0.68], [-0.33, 0.80], [-0.385, 0.93], [-0.42, 1.04], [-0.455, 1.10], [-0.505, 1.105], [-0.535, 1.06], [-0.535, 0.96], [-0.505, 0.78], [-0.475, 0.55], [-0.465, 0.30], [-0.47, 0.0]];
  const out = resample(S, 84);
  const sides = o.ends || [1];
  for (const s of sides) {
    // map outline (z,y) to plate local (x,y) then rotate to face +-x
    k.at(s * (w / 2 + 0.002), 0, 0, () => k.rotY(s * Math.PI / 2, () => {
      // local plate x -> world: rotY(+90): x-> -z. so outline x must be -z*s
      const pl = out.map(([z, y]) => [-s * z, y]);
      const radial = pl; // split into two star-shaped halves: arm+foot and back
      ringPlate(k, 'wood', radial, 0.036, 0.007, { dens: 110, tint: [1.12, 1.0, 0.95], grain: true });
      const ins = inset(pl, 0.022);
      k.tube('brass', [...ins, ins[0]].map((q) => [q[0], q[1], 0.0362]), 0.0019, 6, { loop: true, dens: 120 });
      // carved rosette on scroll, brass capped
      k.at(-s * 0.003, 0.585, 0.036, () => { k.rotX(Math.PI / 2, () => k.lathe('wood', turned([[0.034, 0], [0.034, 0.005], [0.026, 0.009], [0.020, 0.006], [0, 0.006]], 0.0012), 28, { dens: 200, tint: [1.2, 1.05, 1] })); k.at(0, 0, 0.007, () => star(k, 'brass', 0.017, 0.007, 8, 0.004)); });
    }));
    // padded armrest
    k.tube('velvet', spline([[s * (w / 2 + 0.02), 0.632, 0.0], [s * (w / 2 + 0.02), 0.650, -0.03], [s * (w / 2 + 0.02), 0.643, -0.10], [s * (w / 2 + 0.02), 0.628, -0.17], [s * (w / 2 + 0.02), 0.640, -0.23]], 18), (t) => 0.021 * Math.pow(Math.sin(Math.PI * clamp(t * 0.96 + 0.02)), 0.3), 10, { dens: 130, tint: T });
    // brass grab handle at shoulder height
    k.tube('brass', spline([[s * (w / 2 + 0.036), 1.075, -0.475], [s * (w / 2 + 0.066), 1.085, -0.475], [s * (w / 2 + 0.076), 1.055, -0.468], [s * (w / 2 + 0.070), 1.015, -0.458], [s * (w / 2 + 0.036), 1.000, -0.455]], 20), 0.0055, 9, { dens: 200 });
  }
  if (o.lace) { // antimacassar
    const lw = 0.30, x0 = o.lace === 2 ? -w / 4 : 0;
    k.grid('lace', 26, 40, (u, v) => { const x = x0 + (u - 0.5) * lw * (1 + 0.02 * Math.sin(v * 9)); let t, h; if (v < 0.55) { t = mix(0.66, 1.0, v / 0.55); h = 0.066; } const cr = crest(x);
      if (v < 0.55) { const p = backPt(x, t, 0.078 - 0.010 * smooth(0.8, 1, t)); p[1] += cr * smooth(0.5, 1, t); if (t > 0.93) { p[1] += (t - 0.93) * 0.38; p[2] -= (t - 0.93) * 0.08; } return p; }
      const q = (v - 0.55) / 0.45, p = backPt(x, 1.0, 0); const top = p[1] + cr + 0.046; if (q < 0.4) { const a = q / 0.4; return [x, top - 0.0 - 0.006 * Math.cos(a * 3.0), p[2] + 0.052 - a * 0.106]; } return [x, top - 0.01 - (q - 0.4) * 0.22, p[2] - 0.056 - 0.004 * Math.sin(x * 60)]; }, { unit: true, dens: 120, toward: [0, 0.7, 0.4] });
  }
}
function inset(pl, d) { const n = pl.length; let a = 0; for (let i = 0; i < n; i++) { const p = pl[i], q = pl[(i + 1) % n]; a += p[0] * q[1] - p[1] * q[0]; } const s = a > 0 ? 1 : -1; const r = pl.map((q, i) => { const a = pl[(i + n - 1) % n], b = pl[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - s * d * (b[1] - a[1]) / l, q[1] + s * d * (b[0] - a[0]) / l]; }); return r; }
// plate for non star-shaped outlines: faces are strips between matched points of the two flanks
function ringPlate(k, mat, out, th, r, o = {}) {
  const n = out.length; const ins = inset(out, r);
  const seg = 3, rows = [];
  for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI / 2; rows.push([1 - Math.sin(t), r - r * Math.cos(t)]); }
  for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI / 2; rows.push([1 - Math.cos(t), th - r + r * Math.sin(t)]); }
  k.grid(mat, n + 1, rows.length, (u, v, i, j) => { const a = out[i % n], b = ins[i % n], q = rows[j]; return [mix(a[0], b[0], q[0]), mix(a[1], b[1], q[0]), q[1]]; }, { closeU: true, solid: true, ...o });
  // faces: pair i with n-1-i around the lowest point (outline starts at foot-front and ends foot-back)
  const h = n >> 1;
  for (const [z, t] of [[th, 1], [0, -1]]) k.grid(mat, 7, h, (u, v, i, j) => { const a = ins[j], b = ins[(n - j) % n === 0 ? n - 1 : n - j - 0 - (j === 0 ? 1 : 0)] || ins[n - 1]; return [mix(a[0], b[0], u), mix(a[1], b[1], u), z]; }, { toward: [0, 0, t], uv: (u, v, x, y, zz) => [zz, y], ...o });
}

// ---------------------------------------------------------------- table with draped cloth
export function table(k, x0, x1, side, seed, o = {}) {
  // local: wall at +x side = x1 ; aisle edge x0 ; z +-TABLE_HALF
  const R = rng(seed), Y = TABLE_Y, hz = TABLE_HALF, drop = 0.235, rc = 0.016;
  const w = x1 - x0;
  // top, apron & pedestal
  k.at((x0 + x1) / 2, Y - 0.018, 0, () => k.box('wood', w - 0.03, 0.026, hz * 2 - 0.05, 0.008, { dens: 60 }));
  const px = mix(x0, x1, 0.42);
  k.at(px, 0, 0, () => {
    k.lathe('wood', turned([[0.0, 0.05], [0.12, 0.05], [0.12, 0.062], [0.085, 0.078], [0.05, 0.10], [0.036, 0.14], [0.031, 0.20], [0.034, 0.24], [0.047, 0.27], [0.05, 0.30], [0.045, 0.33], [0.033, 0.36], [0.028, 0.44], [0.03, 0.54], [0.04, 0.61], [0.055, 0.65], [0.085, 0.69], [0.10, 0.715], [0, 0.715]], 0.003), 28, { dens: 80, tint: [1.05, 0.98, 0.95] });
    k.lathe('brass', turned([[0.0, 0.0], [0.155, 0.0], [0.155, 0.012], [0.145, 0.022], [0.125, 0.030], [0.121, 0.05], [0, 0.05]], 0.003), 32, { dens: 80 });
    k.lathe('brass', turned([[0.034, 0.345], [0.040, 0.349], [0.040, 0.355], [0.034, 0.359]], 0.001), 24, { dens: 100 });
  });
  if (o.cloth === false) return;
  // --- cloth. rest rectangle (inset by rc) and its drape
  const ext = 0.004; const rx0 = x0 - ext + rc, rx1 = x1 + 0.0, rz = hz + ext - rc;
  const L = drop + rc; const qx0 = rx0 - L, qx1 = rx1 - 0.002, qz = rz + L;
  const ph = R() * 9; const nx = Math.round((qx1 - qx0) / 0.0125), nz = Math.round(qz * 2 / 0.0125);
  const us = [], vs = []; for (let i = 0; i <= nx; i++) us.push(i / nx); for (let i = 0; i <= nz; i++) vs.push(i / nz);
  k.grid('cloth', 0, 0, (u, v) => {
    const a = mix(qx0, qx1, u), b = mix(-qz, qz, v);
    const cx = Math.max(a, rx0), cz = clamp(b, -rz, rz); const dx = a - cx, dz = b - cz, d = Math.hypot(dx, dz);
    let y = Y + 0.0028 + 0.0007 * noise2(a * 9, b * 9, seed) + 0.0005 * noise2(a * 30, b * 30, seed + 1);
    if (d < 1e-6) { // pressed fold creases of an ironed cloth
      y += 0.0009 * Math.exp(-((b / 0.004) ** 2)) + 0.0007 * Math.exp(-(((a - (qx0 + qx1) / 2) / 0.004) ** 2)); return [a, y, b]; }
    const nxn = dx / d, nzn = dz / d; const ang = Math.atan2(nzn, -nxn);
    // roll over the edge with radius rc_edge then fall
    const re = rc, arc = re * Math.PI / 2; let hx, hy;
    if (d < arc) { const t = d / re; hx = re * Math.sin(t); hy = re * (1 - Math.cos(t)) * 0.9; }
    else { const f = d - arc; const c = Math.abs(nxn * nzn) * 2; // corner-ness
      const along = c > 0.02 ? ang * 0.55 : (Math.abs(nxn) > 0.5 ? cz : cx); const s = clamp(f / 0.2);
      const wave = Math.sin(along * 33 + ph + 1.4 * Math.sin(along * 9 + ph)) * 0.55 + Math.sin(along * 57 + ph * 2.3) * 0.25;
      const corner = c * (Math.cos(ang * 12 + ph) * 0.6 + 0.35);
      hx = re + f * (0.07 + 0.10 * c) + s * s * 0.0 + s * (wave * 0.010 + corner * 0.030); hy = re * 0.9 + f * (0.99 - 0.05 * c); }
    return [cx + nxn * hx, y - hy, cz + nzn * hx];
  }, { us, vs, dens: 230, toward: [0, 1, 0], uv: (u, v) => [mix(qx0, qx1, u) - qx0, Math.min(v, 1 - v) * 2 * qz], param: 0, seed: seed, maxw: 1200 });
}

// ---------------------------------------------------------------- curtains (right-hand wall frame)
export function curtains(k, z0, seed) {
  const R = rng(seed); const X = HW - 0.070;
  const top = 2.035, tie = 1.12, bot = 0.80;
  for (const s of [-1, 1]) {
    const edge = z0 + s * (WIN.w / 2 + 0.105); const open = R.range(0.21, 0.29), ph = R() * 10, tight = R.range(0.045, 0.06), folds = 6.5 + R() * 1.5, ty = tie + R.range(-0.03, 0.04);
    const width = (y) => { if (y > ty) { const t = (y - ty) / (top - ty); return mix(tight * 2, open, Math.pow(smooth(0, 1, t), 0.75)); } const t = (ty - y) / (ty - bot); return mix(tight * 2, 0.145, Math.pow(smooth(0, 1, t), 0.6)); };
    const pt = (u, y) => { const w = width(y); const t = clamp((y - ty) / (top - ty), -1, 1); const pinch = Math.exp(-(((y - ty) / 0.05) ** 2));
      const f = u * folds * Math.PI * 2 + ph + 0.5 * Math.sin(y * 4 + ph); const comp = (0.022 + 0.012 * noise2(u * 5, y * 2.2, seed)) * (1 - 0.55 * pinch);
      // inner side sweeps like a parted drape, bowing over tie-back
      const bow = y > ty ? 0.028 * Math.sin(Math.PI * clamp(t)) * u : 0; const z = edge - s * (u * w + bow + 0.0024 * Math.sin(f * 2.0) * (1 - pinch));
      return [X - 0.022 + Math.sin(f) * comp + 0.008 * Math.sin(f * 0.37 + y * 5) - 0.012 * pinch, y, z]; };
    const vs = []; for (let i = 0; i <= 54; i++) vs.push(i / 54);
    k.grid('curtain', 92, 55, (u, v) => pt(u, mix(bot, top, v)), { vs, dens: 100, toward: [-1, 0, 0], uv: (u, v, x, y) => [u * 0.62, y], param: (u, v) => u, seed: seed + s, anim: 20 });
    // gold gimp down the leading edge
    k.tube('gold', Array.from({ length: 50 }, (_, i) => { const p = pt(1, mix(bot, top, i / 49)); return [p[0] - 0.001, p[1], p[2]]; }), 0.0042, 6, { dens: 90, anim: 20 });
    fringe(k, Array.from({ length: 60 }, (_, i) => { const p = pt(i / 59, bot + 0.004); return p; }), 0.038, seed, { anim: 20 });
    // tie-back: twisted cord round the waist and tassel
    const c = pt(0.5, ty), rx = 0.034, rz = tight + 0.006; const loop = Array.from({ length: 33 }, (_, i) => { const a = i / 32 * Math.PI * 2; return [c[0] + Math.cos(a) * rx, ty + 0.012 * Math.sin(a * 1) * s + 0.006 * Math.cos(a), c[2] + Math.sin(a) * rz]; });
    cord(k, loop, 0.0062, true);
    cord(k, spline([[c[0] - 0.01, ty + 0.01, c[2] + s * rz * 0.95], [HW - 0.03, ty + 0.045, edge + s * 0.02], [HW - 0.012, ty + 0.055, edge + s * 0.035]], 12), 0.0048);
    k.at(HW - 0.004, ty + 0.055, edge + s * 0.036, () => k.rotZ(Math.PI / 2, () => k.lathe('brass', turned([[0.0165, 0], [0.0165, 0.004], [0.009, 0.007], [0.005, 0.02], [0.011, 0.026], [0.012, 0.031], [0, 0.034]], 0.001), 18, { dens: 180 })));
    tassel(k, c[0] - rx - 0.006, ty - 0.006, c[2] - s * 0.012, 0.105, seed + s * 3);
  }
  // pelmet rod & swagged valance
  const rodY = 2.062, xr = X - 0.03; const a = z0 - 0.835, b = z0 + 0.835;
  k.tube('brass', [[xr, rodY, a], [xr, rodY, z0], [xr, rodY, b]], 0.0105, 12, { dens: 110 });
  for (const s of [-1, 1]) k.at(xr, rodY, z0 + s * 0.835, () => k.rotX(s * Math.PI / 2, () => k.lathe('brass', turned([[0.0105, 0], [0.018, 0.004], [0.018, 0.010], [0.011, 0.015], [0.013, 0.024], [0.023, 0.036], [0.025, 0.048], [0.019, 0.060], [0.008, 0.068], [0.005, 0.078], [0, 0.082]], 0.0015), 20, { dens: 160 })));
  const N = 3, dz = (b - a - 0.05) / N;
  for (let q = 0; q < N; q++) {
    const c = a + 0.025 + (q + 0.5) * dz, sag = (q === 1 ? 0.165 : 0.150) + R.range(-0.012, 0.012), ph = R() * 7, sk = R.range(-0.12, 0.12);
    const lower = (t) => { const s = clamp(1 - Math.pow(Math.abs(t + sk * (1 - t * t)), 2.1)); return 0.052 + sag * s; };
    const pt = (u, v) => { const t = u * 2 - 1; const L = lower(t); const y = rodY + 0.012 - v * L;
      const cres = Math.sin((v * (1.15 + 0.35 * (1 - t * t))) * Math.PI * 2 * 2.6 + ph) * 0.0105 * (1 - 0.4 * Math.abs(t)) * smooth(0, 0.15, v); const g = 0.006 * Math.sin(u * 40 + ph) * (1 - v) * 1.0 + 0.011 * Math.sin(u * 13) * Math.pow(Math.abs(t), 3);
      return [xr - 0.031 - 0.018 * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.1)) * (1 - t * t * 0.5) + cres + g, y, c + t * dz * 0.5 * (1.0 + 0.02 * v)]; };
    k.grid('curtain', 44, 30, (u, v) => pt(u, v), { dens: 100, toward: [-1, 0, 0], uv: (u, v) => [u * 0.6, 1 + v * 0.2], param: 0.4, seed: seed + q * 5, noOcc: false });
    fringe(k, Array.from({ length: 70 }, (_, i) => { const p = pt(i / 69, 1); return [p[0] - 0.002, p[1] + 0.004, p[2]]; }), 0.046, seed + q);
    cord(k, Array.from({ length: 44 }, (_, i) => { const p = pt(i / 43, 0.985); return [p[0] - 0.005, p[1] + 0.002, p[2]]; }), 0.0036);
  }
  k.tube('gold', Array.from({ length: 40 }, (_, i) => [xr - 0.030 + 0.004 * Math.sin(i * 1.3), rodY + 0.013, a + 0.02 + (b - a - 0.04) * i / 39]), 0.0085, 8, { dens: 110 });
  for (let q = 0; q <= N; q++) { const z = a + 0.025 + q * dz; tassel(k, xr - 0.052, rodY - 0.006, z, 0.125, seed + q); k.at(xr - 0.046, rodY + 0.004, z, () => k.rotY(-Math.PI / 2, () => star(k, 'brass', 0.026, 0.012, 8, 0.010))); }
}
// fringe : alpha-cut strip plus its header braid
export function fringe(k, line, len, seed, o = {}) {
  let acc = [0]; for (let i = 1; i < line.length; i++) acc.push(acc[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1], line[i][2] - line[i - 1][2]));
  k.grid('fringe', line.length, 5, (u, v, i) => { const p = line[i]; return [p[0] + 0.004 * Math.sin(i * 0.9 + seed) * v, p[1] - v * len * (1 + 0.05 * Math.sin(i * 1.7)), p[2]]; }, { dens: 70, toward: [-1, 0, 0], uv: (u, v) => { const t = u * (line.length - 1), i = Math.floor(t); return [mix(acc[i], acc[Math.min(i + 1, acc.length - 1)], t - i), v]; }, noOcc: true, ...o });
}
export function cord(k, path, r, loop = false, mat = 'gold') {
  const n = 8, prof = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const q = 0.80 + 0.26 * Math.abs(Math.cos(a * 1.5)); prof.push([Math.cos(a) * q, Math.sin(a) * q]); }
  // densify & twist
  const P = []; let L = 0; const step = r * 1.5; for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1], l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), m = Math.max(1, Math.round(l / step)); for (let q = 0; q < m; q++) { const t = q / m; P.push({ p: [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], s: r, r: (L + l * t) / r * 0.62 }); } L += l; }
  P.push({ p: path[path.length - 1], s: r, r: L / r * 0.62 });
  k.sweep(mat, prof, P, { dens: 160, cap: true });
}
export function tassel(k, x, y, z, len, seed) {
  k.at(x, y, z, () => {
    k.tube('gold', [[0, 0, 0], [0.001, -len * 0.12, 0], [0, -len * 0.24, 0]], 0.0028, 6, { dens: 120 });
    k.at(0, -len * 0.30, 0, () => k.sphere('gold', len * 0.095, 14, { dens: 160 }));
    k.lathe('gold', [[len * 0.055, -len * 0.36], [len * 0.085, -len * 0.42], [len * 0.07, -len * 0.48], [len * 0.10, -len * 0.6], [len * 0.12, -len * 0.8], [len * 0.128, -len], [len * 0.05, -len * 0.99], [0, -len * 0.98]], 26, { dens: 140, mod: (a, v, r, yy) => [r * (v > 0.3 ? 1 + 0.09 * Math.cos(a * 13 + seed) : 1), yy - (v > 0.65 ? 0.003 * Math.sin(a * 7 + seed) : 0)] });
  });
}

// ---------------------------------------------------------------- light fixtures. each registers itself in k.lights
export function tableLamp(k, x, z, seed, o = {}) {
  const R = rng(seed), Y = TABLE_Y + 0.004, warm = o.tint || [1, 0.62, 0.30], h = o.h ?? 0.30, sr = o.r ?? 0.088, style = o.style ?? 0;
  k.at(x, Y, z, () => {
    const base = style === 0 ? [[0, 0], [0.058, 0], [0.060, 0.004], [0.057, 0.010], [0.044, 0.014], [0.030, 0.022], [0.018, 0.030], [0.012, 0.040], [0.015, 0.050], [0.020, 0.058], [0.015, 0.068], [0.009, 0.078], [0.0075, 0.12], [0.009, 0.150], [0.014, 0.158], [0.009, 0.166], [0.0065, h - 0.08], [0.011, h - 0.07], [0.011, h - 0.055], [0, h - 0.05]]
      : [[0, 0], [0.052, 0], [0.055, 0.005], [0.050, 0.012], [0.038, 0.015], [0.034, 0.022], [0.038, 0.034], [0.043, 0.055], [0.040, 0.078], [0.028, 0.098], [0.014, 0.110], [0.010, 0.124], [0.013, 0.130], [0.008, 0.138], [0.0065, h - 0.08], [0.011, h - 0.07], [0.011, h - 0.055], [0, h - 0.05]];
    k.lathe('brass', turned(base, 0.0012), 32, { dens: 230, mod: style === 1 ? (a, v, r, y) => [y > 0.02 && y < 0.1 ? r * (1 + 0.045 * Math.cos(a * 10)) : r, y] : undefined });
    // spider & finial
    for (let i = 0; i < 3; i++) { const a = i * 2.094; k.tube('brass', [[0, h + 0.035, 0], [Math.cos(a) * sr * 0.3, h + 0.032, Math.sin(a) * sr * 0.3], [Math.cos(a) * sr * 0.6, h + 0.028, Math.sin(a) * sr * 0.6]], 0.0012, 5, { dens: 100, noOcc: true }); }
    k.at(0, h + 0.035, 0, () => k.lathe('brass', [[0.004, 0], [0.006, 0.005], [0.0035, 0.009], [0.0065, 0.015], [0.004, 0.022], [0, 0.026]], 12, { dens: 200 }));
    // shade: pleated silk, bell profile, scalloped hem
    const y0 = h - 0.095, y1 = h + 0.030; const np = 44; const prof = []; for (let i = 0; i <= 16; i++) { const t = i / 16; prof.push([mix(sr, sr * 0.60, Math.pow(t, 0.72)) + 0.004 * Math.sin(t * Math.PI) * -1, mix(y0, y1, t)]); }
    k.lathe('shade', prof, np * 4, { dens: 150, solid: true, mod: (a, v, r, y) => [r * (1 + 0.016 * Math.cos(a * np)), y + (1 - smooth(0, 0.2, v)) * 0.004 * Math.cos(a * 12)], uv: (u, v) => [u * np, v], param: (u, v) => v, tint: o.shade || [1, 0.94, 0.82], emit: warm.map((c) => c * 5.5), closeU: true });
    for (const [t, r] of [[0.0, 0.0024], [1, 0.0020]]) { const q = prof[t * 16]; k.tube('gold', Array.from({ length: 49 }, (_, i) => { const a = i / 48 * Math.PI * 2; return [Math.cos(a) * q[0] * 1.012, q[1] + (t ? 0 : 0.004 * Math.cos(a * 12)), Math.sin(a) * q[0] * 1.012]; }), r, 6, { loop: true, dens: 120 }); }
    // beaded fringe
    if (o.beads !== false) for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, l = 0.012 + 0.004 * Math.cos(a * 12); for (let q = 0; q < 2; q++) k.at(Math.cos(a) * sr * 1.01, y0 + 0.004 * Math.cos(a * 12) - 0.004 - l * (q + 0.6) / 2, Math.sin(a) * sr * 1.01, () => k.sphere(q ? 'brass' : 'amber', q ? 0.0021 : 0.0017, 5, { dens: 60, noOcc: true })); }
    k.at(0, h - 0.035, 0, () => k.sphere('bulb', 0.014, 12, { dens: 60, noOcc: true, noBake: true, sy: 1.35, emit: [9, 6, 3.4], param: 1 }));
    const p = k.world(0, h - 0.036, 0); k.lights.push({ p: [p.x, p.y, p.z], r: 0.015, c: warm.map((c) => c * (o.power ?? 0.62) * 0.72), kind: 'table', id: k.lights.length });
  });
}
export function candle(k, x, z, h = 0.11, seed = 1, o = {}) {
  const Y = (o.y ?? TABLE_Y + 0.004);
  k.at(x, Y, z, () => {
    if (o.holder !== false) k.lathe('silver', turned([[0, 0], [0.043, 0], [0.047, 0.004], [0.046, 0.008], [0.034, 0.007], [0.020, 0.010], [0.010, 0.018], [0.0075, 0.03], [0.012, 0.038], [0.016, 0.043], [0.016, 0.058], [0.0125, 0.060], [0.0115, 0.050], [0, 0.050]], 0.0008), 30, { dens: 230 });
    const y0 = o.holder !== false ? 0.05 : 0; const R = rng(seed);
    k.lathe('wax', [[0.0108, y0], [0.0108, y0 + h * 0.5], [0.0106, y0 + h - 0.006], [0.0098, y0 + h - 0.001], [0.0065, y0 + h - 0.0018], [0.002, y0 + h - 0.004], [0, y0 + h - 0.004]], 18, { dens: 200, param: (u, v) => v, mod: (a, v, r, y) => [r * (1 + 0.05 * Math.sin(a * 2 + seed) * v), y] });
    for (let i = 0; i < 4; i++) { const a = R() * 6.28, l = R.range(0.02, 0.06) * h / 0.11; k.tube('wax', [[Math.cos(a) * 0.0102, y0 + h - 0.003, Math.sin(a) * 0.0102], [Math.cos(a) * 0.0114, y0 + h - l * 0.5, Math.sin(a) * 0.0114], [Math.cos(a) * 0.0113, y0 + h - l, Math.sin(a) * 0.0113]], (t) => 0.0016 + 0.0012 * t, 6, { dens: 120, param: 0.8 }); }
    k.tube('iron', [[0, y0 + h - 0.005, 0], [0.0004, y0 + h + 0.004, 0], [0.002, y0 + h + 0.009, 0]], 0.0008, 5, { dens: 60, noOcc: true });
    const p = k.world(0.001, y0 + h + 0.022, 0); k.lights.push({ p: [p.x, p.y, p.z], r: 0.010, c: [1, 0.50, 0.18].map((c) => c * 0.17), kind: 'candle', id: k.lights.length });
  });
}
// wall sconce in right-hand wall frame at pier z
export function sconce(k, z, seed) {
  const x = HW - 0.004, y = 1.50;
  k.at(x, y, z, () => {
    // back plate, cartouche form
    const o = resample([[0, 0.14], [0.028, 0.115], [0.030, 0.075], [0.05, 0.04], [0.045, -0.01], [0.026, -0.05], [0.022, -0.09], [0, -0.135], [-0.022, -0.09], [-0.026, -0.05], [-0.045, -0.01], [-0.05, 0.04], [-0.030, 0.075], [-0.028, 0.115]], 56);
    k.rotY(-Math.PI / 2, () => { k.plate('brass', o, 0.009, 0.003, { dens: 170, cx: 0, cy: 0.01 }); k.at(0, 0.045, 0.009, () => star(k, 'brass', 0.03, 0.013, 8, 0.008)); k.at(0, 0.088, 0.008, () => k.sphere('brass', 0.008, 10, { dens: 170 })); });
    for (const s of [-1, 1]) {
      const arm = spline([[-0.008, -0.03, 0], [-0.045, -0.065, s * 0.02], [-0.085, -0.045, s * 0.052], [-0.095, 0.000, s * 0.075], [-0.095, 0.030, s * 0.078]], 34);
      k.tube('brass', arm, (t) => 0.0062 - 0.0016 * t, 10, { dens: 200 });
      k.tube('brass', spline([[-0.045, -0.063, s * 0.02], [-0.06, -0.09, s * 0.034], [-0.088, -0.094, s * 0.045], [-0.096, -0.072, s * 0.04], [-0.082, -0.066, s * 0.036]], 20), (t) => mix(0.0042, 0.0018, t), 7, { dens: 180 });
      k.at(-0.095, 0.030, s * 0.078, () => {
        k.lathe('brass', turned([[0, -0.002], [0.009, -0.002], [0.020, 0.006], [0.024, 0.012], [0.022, 0.016], [0.013, 0.018], [0.013, 0.030], [0, 0.030]], 0.001), 24, { dens: 200 });
        // tulip glass
        const prof = []; for (let i = 0; i <= 18; i++) { const t = i / 18; prof.push([0.012 + 0.030 * Math.sin(Math.min(1, t * 1.45) * Math.PI * 0.5) - 0.010 * smooth(0.45, 0.8, t) + 0.018 * Math.pow(smooth(0.72, 1, t), 1.5), 0.016 + t * 0.112]); }
        k.lathe('tulip', prof, 60, { dens: 130, solid: true, mod: (a, v, r, yy) => [r * (1 + 0.05 * Math.cos(a * 6) * smooth(0.3, 1, v)), yy + 0.007 * Math.cos(a * 6) * smooth(0.75, 1, v)], param: (u, v) => v, uv: (u, v) => [u * 6, v], emit: [3.6, 2.15, 0.98], tint: [1, 0.93, 0.80] });
        k.at(0, 0.062, 0, () => k.sphere('bulb', 0.011, 10, { noBake: true, noOcc: true, sy: 1.4, param: 1 }));
        const p = k.world(0, 0.066, 0); k.lights.push({ p: [p.x, p.y, p.z], r: 0.014, c: [1, 0.60, 0.28].map((c) => c * 0.26), kind: 'sconce', id: k.lights.length });
      });
    }
  });
}
// armillary lantern hanging from the vault; whole thing sways about its ceiling hook
export function lantern(k, z, id, seed) {
  const top = vaultY(0) - 0.012; const drop = 0.33;
  // fixed rosette
  k.at(0, top + 0.004, z, () => k.scale(1, -1, 1, () => k.lathe('brass', turned([[0.0, 0.0], [0.17, 0.0], [0.172, 0.006], [0.155, 0.012], [0.12, 0.013], [0.105, 0.022], [0.075, 0.024], [0.05, 0.034], [0.026, 0.038], [0.02, 0.05], [0, 0.052]].slice(1), 0.002), 48, { dens: 130, mod: (a, v, r, y) => [r * (r > 0.11 ? 1 + 0.05 * Math.cos(a * 16) : 1), y] })));
  k.withAnim(id, () => k.at(0, top - 0.05, z, () => {
    for (let i = 0; i < 6; i++) k.at(0, -0.004 - i * 0.019, 0, () => k.rotY(i % 2 ? Math.PI / 2 : 0, () => k.tube('brass', Array.from({ length: 17 }, (_, q) => { const a = q / 16 * Math.PI * 2; return [Math.cos(a) * 0.0065, Math.sin(a) * 0.0125, 0]; }), 0.0019, 6, { loop: true, dens: 120 })));
    k.at(0, -drop + 0.02, 0, () => {
      const g = 0.082;
      k.at(0, g + 0.012, 0, () => k.lathe('brass', turned([[0.034, 0], [0.036, 0.006], [0.024, 0.012], [0.012, 0.02], [0.009, 0.034], [0.013, 0.04], [0.007, 0.05], [0.006, 0.09], [0, 0.092]], 0.001), 28, { dens: 200 }));
      k.at(0, -g - 0.012, 0, () => k.scale(1, -1, 1, () => k.lathe('brass', turned([[0.030, 0], [0.032, 0.005], [0.018, 0.012], [0.009, 0.02], [0.012, 0.028], [0.005, 0.036], [0.003, 0.052], [0, 0.056]], 0.001), 24, { dens: 200 })));
      k.sphere('globe', g, 40, { dens: 90, emit: [2.7, 1.66, 0.80], tint: [1, 0.93, 0.8], unit: true, param: 0.5 });
      const ring = (R, rx, rz, w, t) => k.rotX(rx, () => k.rotZ(rz, () => k.sweep('brass', roundRect(t, w, t * 0.3, 2), Array.from({ length: 65 }, (_, i) => { const a = i / 64 * Math.PI * 2; return [Math.cos(a) * R, 0, Math.sin(a) * R]; }), { loop: true, up: [0, 1, 0], dens: 150 })));
      ring(0.118, 0, 0, 0.013, 0.003); ring(0.112, 0.41, 0, 0.018, 0.003); ring(0.1165, Math.PI / 2, 0, 0.007, 0.003); ring(0.1165, Math.PI / 2, Math.PI / 2 + 0.0001, 0.007, 0.003); ring(0.126, Math.PI / 2, 0.8, 0.005, 0.003);
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + 0.2; k.rotX(0.41, () => k.at(Math.cos(a) * 0.1145, 0, Math.sin(a) * 0.1145, () => k.sphere('brass', 0.0042, 7, { dens: 120 }))); }
      // little planets
      for (const [a, r, m] of [[0.6, 0.010, 'brass'], [2.9, 0.008, 'amber'], [4.4, 0.012, 'silver']]) k.at(Math.cos(a) * 0.126 * Math.cos(0.8), Math.sin(a) * 0.0 + Math.cos(a) * 0.126 * Math.sin(0.8), Math.sin(a) * 0.126, () => k.sphere(m, r, 14, { dens: 170 }));
      const p = k.world(0, 0, 0); k.lights.push({ p: [p.x, p.y, p.z], r: g, c: [1, 0.62, 0.31].map((c) => c * 0.0), glow: 0.5, kind: 'lantern', id: k.lights.length });
    });
  }));
}
