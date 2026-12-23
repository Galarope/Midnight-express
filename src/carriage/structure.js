import { circle, roundRect, bevel, turned, moulding, spline, resample } from '../core/kit.js';
import { rng, clamp, mix, smooth } from '../core/rng.js';

export const HW = 1.45, HL = 8.0, END = 8.2;
export const BAYS = [-7, -5, -3, -1, 1, 3, 5, 7];
export const PIERS = [-8, -6, -4, -2, 0, 2, 4, 6, 8];
export const WIN = { w: 1.38, y0: 0.86, y1: 1.98, r: 0.24, rb: 0.05, glassX: 1.515 };
export const AISLE = -0.15;
export const LAMP_Z = [-6, -2, 2, 6];

export const vaultY = (x) => 2.27 + 0.46 * Math.pow(Math.max(0, 1 - (x / HW) ** 2), 0.62);

// window outline as (z,y) ring, counter clockwise when seen from inside of the right-hand wall mirrored
export function winRing(n = 128, grow = 0, half = WIN.w / 2) {
  const h = half + grow, y0 = WIN.y0 - grow, y1 = WIN.y1 + grow, r = WIN.r + grow, rb = Math.max(0.01, WIN.rb + grow);
  const pts = [];
  const arc = (cx, cy, R, a0, a1, k) => { for (let i = 0; i <= k; i++) { const a = a0 + (a1 - a0) * i / k; pts.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]); } };
  arc(h - r, y1 - r, r, 0, Math.PI / 2, 12); arc(-h + r, y1 - r, r, Math.PI / 2, Math.PI, 12);
  arc(-h + rb, y0 + rb, rb, Math.PI, Math.PI * 1.5, 5); arc(h - rb, y0 + rb, rb, Math.PI * 1.5, Math.PI * 2, 5);
  return pts;
}
const ringRay = (ring, cx, cy, a) => { // intersect ray with polygon ring
  const dx = Math.cos(a), dy = Math.sin(a); let best = 1e9;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length]; const ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-12) continue; const wx = p[0] - cx, wy = p[1] - cy, t = (wx * ey - wy * ex) / den, s = (wx * dy - wy * dx) / den;
    if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6 && t < best) best = t;
  }
  return best;
};

// framed moulding following a closed 2D path lying on a wall. `place` maps (a,b,height)->xyz
function frame(k, mat, ring, prof, place, o = {}) {
  const n = ring.length;
  const nr = ring.map((q, i) => { const a = ring[(i + n - 1) % n], c = ring[(i + 1) % n];
    let t1 = [q[0] - a[0], q[1] - a[1]], t2 = [c[0] - q[0], c[1] - q[1]]; const l1 = Math.hypot(...t1) || 1, l2 = Math.hypot(...t2) || 1;
    const n1 = [t1[1] / l1, -t1[0] / l1], n2 = [t2[1] / l2, -t2[0] / l2]; let m = [n1[0] + n2[0], n1[1] + n2[1]]; const d = Math.max(0.3, (m[0] * n1[0] + m[1] * n1[1])); return [m[0] / d, m[1] / d]; });
  k.grid(mat, prof.length, n + 1, (u, v, i, j) => { const q = ring[j % n], m = nr[j % n], w = prof[i]; return place(q[0] + m[0] * w[0], q[1] + m[1] * w[0], w[1]); }, { closeV: true, ...o });
}
const rectRing = (z0, z1, y0, y1, r = 0.0, seg = 4, sub = 4) => {
  const base = r > 0 ? roundRect(z1 - z0, y1 - y0, r, seg) : [[(z1 - z0) / 2, (y1 - y0) / 2], [-(z1 - z0) / 2, (y1 - y0) / 2], [-(z1 - z0) / 2, -(y1 - y0) / 2], [(z1 - z0) / 2, -(y1 - y0) / 2]];
  const out = []; for (let i = 0; i < base.length; i++) { const a = base[i], b = base[(i + 1) % base.length]; const l = Math.hypot(a[0] - b[0], a[1] - b[1]); const m = l > 0.15 ? sub : 1; for (let q = 0; q < m; q++) out.push([a[0] + (b[0] - a[0]) * q / m + (z0 + z1) / 2, a[1] + (b[1] - a[1]) * q / m + (y0 + y1) / 2]); }
  return out;
};
// notched-corner (ogee) rectangle, very Art Nouveau
const notchRing = (z0, z1, y0, y1, c = 0.05) => {
  const out = []; const cs = [[z1, y1, 0], [z0, y1, 1], [z0, y0, 2], [z1, y0, 3]];
  for (let q = 0; q < 4; q++) {
    const [x, y, r] = cs[q]; for (let i = 0; i <= 6; i++) { const a = (-r * Math.PI / 2 - Math.PI / 2) - (i / 6) * Math.PI / 2; const aa = Math.PI * 1.5 + r * Math.PI / 2 - (i / 6) * Math.PI / 2; out.push([x + Math.cos(aa) * c, y + Math.sin(aa) * c]); }
    const n = cs[(q + 1) % 4]; const p = out[out.length - 1];
    const e = [n[0] + (r === 0 ? c : r === 2 ? -c : 0), n[1] + (r === 1 ? c : r === 3 ? -c : 0)];
    const ex = r === 0 ? [n[0] + c, n[1]] : r === 1 ? [n[0], n[1] + c] : r === 2 ? [n[0] - c, n[1]] : [n[0], n[1] - c];
    for (let i = 1; i < 5; i++) out.push([p[0] + (ex[0] - p[0]) * i / 5, p[1] + (ex[1] - p[1]) * i / 5]);
  }
  return out;
};
const BEAD = (r, o = 0) => Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI; return [o - Math.cos(a) * r, Math.sin(a) * r]; });
// picture-rail moulding profile [offset, height]
const PANEL_PROF = bevel([[-0.004, 0], [-0.002, 0.012], [0.006, 0.017], [0.012, 0.0175], [0.0145, 0.012], [0.019, 0.0085], [0.026, 0.0075], [0.030, 0.002], [0.034, 0]], 0.0016);

// o.door: {[-1]: animId, [1]: animId} hinges for the end doors.  o.ribs: which roof ribs exist
export function buildStructure(k, o = {}) {
  const R = rng(77);
  // ============================ side walls
  for (const side of [1, -1]) k.rotY(side > 0 ? 0 : Math.PI, () => {
    const W = (a, b, h) => [HW - h, b, a];          // wall-space (z, y, height) -> xyz
    const tw = [-1, 0, 0];
    // ---- lower wall & skirting
    for (const z0 of BAYS) k.grid('wood', 9, 6, (u, v) => [HW, v * 0.82, z0 - 1 + u * 2], { toward: tw, dens: 60, seed: 100 + z0 * 7 + side, tint: [0.92, 0.9, 0.9] });
    for (const s of [-1, 1]) k.grid('wood', 3, 30, (u, v) => [HW, v * 2.3, s * (HL + u * 0.22)], { toward: tw, dens: 60 });
    const skirt = bevel([[0, 0.17], [0.008, 0.17], [0.012, 0.155], [0.02, 0.145], [0.026, 0.13], [0.028, 0.0]], 0.003);
    k.sweep('wood', skirt.map(([a, b]) => [HW - a, b]), Array.from({ length: 17 }, (_, i) => [0, 0, -END + (i / 16) * END * 2]), { closed: false, toward: tw, dens: 70, tint: [0.7, 0.66, 0.66], uv: null, up: [0, 1, 0] });
    k.sweep('brass', circle(0.0035, 6).map(([a, b]) => [HW - 0.013 + a, 0.174 + b]), Array.from({ length: 17 }, (_, i) => [0, 0, -END + (i / 16) * END * 2]), { dens: 60, up: [0, 1, 0] });

    for (const z0 of BAYS) {
      // ---- dado: recessed panel pair with inlay
      for (const [a, b] of [[-0.93, -0.33], [-0.27, 0.27], [0.33, 0.93]]) {
        const ring = notchRing(z0 + a, z0 + b, 0.24, 0.70, 0.04);
        frame(k, 'wood', ring, PANEL_PROF, W, { toward: tw, dens: 90, tint: [1.08, 1.02, 1] });
        k.grid('inlay', 5, 5, (u, v) => W(z0 + a + 0.05 + u * (b - a - 0.1), 0.29 + v * 0.36, 0.003), { toward: tw, dens: 60, uv: (u, v) => [0.5 + (side > 0 ? 1 : 1) * u * 0.5, v * 0.25], tint: [1.12, 1.0, 0.95] });
      }
      // ---- wall field with window aperture
      const ring = winRing(), cy = (WIN.y0 + WIN.y1) / 2, y0 = 0.82, y1 = 2.14, hz = 1.0;
      const corners = [[hz, y1 - cy], [-hz, y1 - cy], [-hz, y0 - cy], [hz, y0 - cy]].map((c) => Math.atan2(c[1], c[0]));
      let A = Array.from({ length: 144 }, (_, i) => (i / 144) * Math.PI * 2 - Math.PI); A = A.filter((a) => corners.every((c) => Math.abs(a - c) > 0.02)).concat(corners).sort((a, b) => a - b);
      const inner = A.map((a) => { const t = ringRay(ring, 0, cy, a); return [Math.cos(a) * t, cy + Math.sin(a) * t]; });
      const outer = A.map((a) => { const c = Math.cos(a), s = Math.sin(a); const t = Math.min(Math.abs(c) > 1e-6 ? hz / Math.abs(c) : 1e9, s > 0 ? (y1 - cy) / s : s < 0 ? (y0 - cy) / s : 1e9); return [c * t, cy + s * t]; });
      k.grid('wood', A.length + 1, 6, (u, v, i) => { const p = inner[i % A.length], q = outer[i % A.length]; return W(z0 + mix(p[0], q[0], v), mix(p[1], q[1], v), 0); }, { closeU: true, toward: tw, dens: 70, uv: (u, v, x, y, z) => [y, z], seed: 300 + z0 * 5 + side });
      // ---- window reveal, architrave, brass bead, sash
      const outRing = winRing();
      k.grid('wood', outRing.length + 1, 4, (u, v, i) => { const q = outRing[i % outRing.length]; return [HW + v * 0.10 - 0.002, q[1], z0 + q[0]]; }, { closeU: true, dens: 90, toward: null, flip: true, tint: [0.8, 0.76, 0.76], swap: true });
      const arch = bevel([[0.0, 0.0], [0.001, 0.016], [0.007, 0.0215], [0.013, 0.019], [0.018, 0.013], [0.028, 0.0125], [0.036, 0.017], [0.045, 0.026], [0.054, 0.028], [0.060, 0.022], [0.062, 0.0]], 0.0018);
      frame(k, 'wood', outRing.map((q) => [q[0] + z0, q[1]]), arch.map(([a, b]) => [-a, b]).reverse(), W, { toward: tw, dens: 110, tint: [1.15, 1.02, 0.98], seed: 700 + z0 + side });
      frame(k, 'brass', outRing.map((q) => [q[0] + z0, q[1]]), BEAD(0.0032, -0.0225).map(([a, b]) => [a, b + 0.0125]), W, { toward: tw, dens: 110 });
      const sash = winRing(128, -0.022);
      k.sweep('wood', bevel([[-0.022, -0.012], [0.018, -0.012], [0.022, -0.004], [0.022, 0.004], [0.014, 0.012], [-0.022, 0.012]], 0.003, true), [...sash, sash[0]].map((q) => [WIN.glassX - 0.012, q[1], z0 + q[0]]), { loop: true, up: [-1, 0, 0], dens: 90, tint: [0.85, 0.8, 0.78] });
      k.sweep('brass', circle(0.0028, 6), [...winRing(128, -0.041), winRing(128, -0.041)[0]].map((q) => [WIN.glassX - 0.012, q[1], z0 + q[0]]), { loop: true, up: [-1, 0, 0], dens: 90 });
      // slender brass transom bar with little star boss
      k.tube('brass', [[WIN.glassX - 0.014, 1.68, z0 - WIN.w / 2 + 0.03], [WIN.glassX - 0.014, 1.68, z0], [WIN.glassX - 0.014, 1.68, z0 + WIN.w / 2 - 0.03]], 0.0065, 8, { dens: 120 });
      k.at(WIN.glassX - 0.022, 1.68, z0, () => k.rotY(-Math.PI / 2, () => star(k, 'brass', 0.028, 0.011, 8, 0.008)));
      // sill: projecting shelf with brass gallery
      const sill = bevel([[0.05, 0], [0.056, -0.004], [0.058, -0.012], [0.05, -0.020], [0.036, -0.026], [0.026, -0.038], [0.0, -0.046], [-0.07, -0.046], [-0.07, 0]], 0.0025, true);
      k.sweep('wood', sill.map(([a, b]) => [HW - a, WIN.y0 - 0.002 + b]), [-0.86, -0.4, 0, 0.4, 0.86].map((z) => [0, 0, z0 + z]), { cap: true, dens: 120, up: [0, 1, 0], tint: [1.1, 1, 0.96] });
      // coat hook + call button on pier side (brass)
      if ((z0 * 3 + side) % 4) k.at(HW - 0.004, 1.02, z0 + 0.86, () => k.rotZ(Math.PI / 2, () => { k.lathe('brass', turned([[0, 0.012], [0.006, 0.012], [0.009, 0.008], [0.018, 0.006], [0.021, 0.002], [0.021, 0]].reverse(), 0.001), 20, { dens: 200 }); }));
      // ---- luggage rack
      rack(k, z0, side, R);
    }
    // ---- piers
    for (const z of PIERS) {
      if (Math.abs(z) === 8) continue;
      const ring = notchRing(z - 0.155, z + 0.155, 0.97, 1.93, 0.035);
      frame(k, 'wood', ring, PANEL_PROF, W, { toward: tw, dens: 110, tint: [1.1, 1.0, 0.96] });
      frame(k, 'brass', notchRing(z - 0.118, z + 0.118, 1.007, 1.893, 0.028), BEAD(0.002), W, { toward: tw, dens: 110 });
      const mir = (z / 2) & 1;
      k.grid('inlay', 5, 9, (u, v) => W(z - 0.112 + u * 0.224, 1.012 + v * 0.876, 0.002), { toward: tw, dens: 90, uv: (u, v) => [(mir ? 1 - u : u) * 0.25, v], tint: [1.2, 1.02, 0.9], seed: 900 + z * 3 + side });
      // pilaster strip lower
      k.at(HW - 0.004, 0, z, () => { k.at(0, 0.83, 0, () => k.box('wood', 0.03, 0.05, 0.36, 0.006, { tint: [1.05, 1, 0.95] })); });
    }
    // ---- frieze, cornice and light cove
    const line = Array.from({ length: 33 }, (_, i) => [0, 0, -END + (i / 32) * END * 2]);
    k.sweep('wood', [[HW, 2.13], [HW, 2.20], [HW, 2.30]], line, { closed: false, toward: tw, dens: 60, up: [0, 1, 0], tint: [0.9, 0.85, 0.85] });
    const cor = bevel([[0.0, 2.145], [0.012, 2.145], [0.018, 2.152], [0.02, 2.162], [0.034, 2.168], [0.050, 2.180], [0.062, 2.196], [0.078, 2.204], [0.094, 2.206], [0.102, 2.212], [0.104, 2.224], [0.098, 2.230], [0.09, 2.230], [0.086, 2.214], [0.0, 2.212]], 0.002);
    k.sweep('wood', cor.map(([a, b]) => [HW - a, b]), line, { closed: false, toward: null, dens: 80, densV: 40, up: [0, 1, 0], flip: true, tint: [1.12, 1.0, 0.95] });
    k.sweep('brass', circle(0.0045, 8).map(([a, b]) => [HW - 0.105 + a, 2.218 + b]), line, { dens: 90, densV: 40, up: [0, 1, 0] });
    k.sweep('cove', [[HW - 0.02, 2.2155], [HW - 0.075, 2.2155]], line, { closed: false, toward: [0, 1, 0], dens: 60, densV: 30, up: [0, 1, 0], emit: [1.0, 0.58, 0.24], noOcc: false });
    // egg-and-star brass ornaments along the frieze
    for (let i = -39; i <= 39; i++) { const z = i * 0.2; k.at(HW - 0.043, 2.172, z, () => k.rotZ(0.75, () => k.rotY(-Math.PI / 2, () => (i % 5 === 0 ? star(k, 'brass', 0.021, 0.009, 8, 0.006) : k.sphere('brass', 0.0065, 8, { dens: 120 }))))); }
  });

  // ============================ vaulted ceiling
  const nx = 57;
  for (const z0 of BAYS) {
    const e = Math.abs(z0) === 7 ? 0.21 : 0; const za = z0 - 1 - (z0 < 0 ? e : 0), zb = z0 + 1 + (z0 > 0 ? e : 0);
    k.grid('ceiling', nx, 12, (u, v) => { const t = (u * 2 - 1); const x = HW * Math.sin(t * Math.PI / 2); return [x, vaultY(x), mix(za, zb, v)]; }, { toward: [0, -1, 0], dens: 45, uv: (u, v, x, y, z) => [(z + 8.2) / 16.4, u] });
  }
  const arcPath = (drop, n = 48, lim = 0.985) => Array.from({ length: n + 1 }, (_, i) => { const x = HW * lim * Math.sin((i / n * 2 - 1) * Math.PI / 2); return [x, vaultY(x) - drop, 0]; });
  for (const z of PIERS) {
    if (o.ribs && !o.ribs(z)) continue; const zz = clamp(z, -8.12, 8.12);
    k.at(0, 0, zz, () => {
      const p = bevel([[-0.052, -0.02], [-0.052, 0.006], [-0.04, 0.012], [-0.034, 0.022], [-0.02, 0.026], [0.02, 0.026], [0.034, 0.022], [0.04, 0.012], [0.052, 0.006], [0.052, -0.02]], 0.002);
      k.sweep('wood', p.map(([a, b]) => [a, -b]), arcPath(0), { closed: false, up: [0, 1, 0.0001], toward: [0, -1, 0], dens: 80, tint: [1.1, 1, 0.95] });
      for (const s of [-1, 1]) k.tube('brass', arcPath(0.0125).map((q) => [q[0], q[1], s * 0.0425]), 0.003, 6, { dens: 80 });
      for (let i = 2; i < 47; i += 3) { const q = arcPath(0.028)[i]; k.at(q[0], q[1], 0, () => k.sphere('brass', 0.005, 8, { dens: 120, sy: 0.7 })); }
    });
  }
  // concentric longitudinal gilded beads framing the painted field
  for (const s of [-1, 1]) for (const x of [1.22, 1.17]) k.sweep('brass', circle(0.003, 6).map(([a, b]) => [s * x + a, vaultY(x) - 0.002 + b]), Array.from({ length: 33 }, (_, i) => [0, 0, -END + (i / 32) * END * 2]), { dens: 50, up: [0, 1, 0] });

  // ============================ central arch dividing the two saloons
  k.at(0, 0, 0, () => {
    const th = 0.05;
    const inner = (x) => vaultY(x) - 0.03 - 0.02 - 0.16 * Math.pow(Math.abs(x) / HW, 3.0);
    for (const s of [-1, 1]) {
      k.sweep('wood', roundRect(0.075, 0.085, 0.008, 2), [[s * (HW - 0.045), 0.0, 0], [s * (HW - 0.045), 0.8, 0], [s * (HW - 0.045), 1.6, 0], [s * (HW - 0.045), 2.12, 0]], { up: [1, 0, 0], dens: 90, tint: [1.05, 0.98, 0.94] });
      // whiplash bracket: pierced brass spandrel
      const S = (pts, r0, r1) => k.tube('brass', spline(pts.map(([x, y]) => [s * x, y, 0]), 40), (t) => mix(r0, r1, t) * (0.75 + 0.25 * Math.sin(t * Math.PI)), 8, { dens: 140 });
      S([[1.36, 1.70], [1.33, 1.93], [1.20, 2.10], [1.00, 2.24], [0.72, 2.40], [0.50, 2.50]], 0.013, 0.005);
      S([[1.33, 1.88], [1.24, 1.98], [1.13, 1.98], [1.09, 2.05], [1.14, 2.10], [1.19, 2.07], [1.175, 2.03]], 0.009, 0.0035);
      S([[1.12, 2.17], [1.02, 2.14], [0.93, 2.17], [0.92, 2.24], [0.97, 2.265], [1.0, 2.235]], 0.0075, 0.003);
      S([[0.84, 2.34], [0.75, 2.325], [0.69, 2.36], [0.70, 2.405], [0.735, 2.40]], 0.006, 0.0025);
      S([[1.35, 1.80], [1.28, 2.08], [1.27, 2.20]], 0.006, 0.004);
      for (const [x, y, r] of [[1.175, 2.03, 0.011], [1.0, 2.235, 0.009], [0.735, 2.40, 0.007]]) k.at(s * x, y, 0, () => k.sphere('brass', r, 12, { dens: 200 }));
      // leaves
      for (const [x, y, a, l] of [[1.27, 1.99, 2.2, 0.07], [1.07, 2.205, 2.6, 0.06], [0.90, 2.31, 2.75, 0.05], [1.31, 1.86, 1.3, 0.05]]) k.at(s * x, y, 0, () => k.rotZ(s > 0 ? a : Math.PI - a, () => leaf(k, 'brass', l, l * 0.34, 0.25)));
    }
  });
  // floor -------------------------------------------------------------------------------------
  for (const z0 of BAYS) { const e = 0.25; k.grid('floor', 12, 9, (u, v) => [mix(-HW, HW, u), 0, mix(z0 - 1 - (z0 === -7 ? e : 0), z0 + 1 + (z0 === 7 ? e : 0), v)], { toward: [0, 1, 0], dens: 75, uv: (u, v, x, y, z) => [x, z] }); }
  // runner carpet: slightly undulating with rolled edge
  const cw = 0.47;
  for (let q = 0; q < 6; q++) {
    const z0 = -8.05 + q * 16.1 / 6, z1 = z0 + 16.1 / 6;
    k.grid('carpet', 34, 60, (u, v, i) => {
      const z = mix(z0, z1, v), s = u * 2 - 1, e = Math.abs(s); const x = AISLE + s * cw;
      return [x + 0.003 * Math.sin(z * 2.1), 0.011 * Math.pow(1 - Math.pow(e, 40), 0.5) + 0.0015 * Math.sin(z * 5.3 + x * 7) * Math.sin(z * 1.7) + 0.001, z];
    }, { toward: [0, 1, 0], dens: 90, uv: (u, v, x, y, z) => [u, (z + 8.05) / 0.94], us: Array.from({ length: 34 }, (_, i) => { const t = i / 33; return 0.5 - 0.5 * Math.cos(t * Math.PI) * (0.7 + 0.3 * Math.abs(Math.cos(t * Math.PI))); }) });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) k.at(AISLE + s * (cw + 0.012), 0.004, -7 + i * 2, () => k.box('brass', 0.012, 0.006, 1.94, 0.002, { dens: 90 }));

  for (const s of [-1, 1]) endWall(k, s, o.door?.[s] ?? 0, o.hands);
}

export function star(k, mat, R, r, n, th, o = {}) {
  const pts = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2; const q = i % 2 ? r : (n === 8 && (i / 2) % 2 ? R * 0.72 : R); pts.push([Math.cos(a) * q, Math.sin(a) * q]); }
  // faceted star: centre raised
  k.grid(mat, n * 2 + 1, 3, (u, v, i, j) => { const p = pts[i % (n * 2)]; return j === 0 ? [0, 0, th] : j === 1 ? [p[0] * 0.5, p[1] * 0.5, th * 0.55] : [p[0], p[1], 0]; }, { closeU: true, toward: [0, 0, 1], dens: 160, ...o });
}
export function leaf(k, mat, L, W, curl = 0.2, o = {}) {
  k.grid(mat, 7, 9, (u, v) => { const s = u * 2 - 1, w = W * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.75)), 0.8) * 0.5 + 0.0004; return [v * L, s * w + Math.sin(v * 2) * curl * W, -Math.abs(s) * w * 0.35 + Math.sin(v * Math.PI) * W * 0.25]; }, { dens: 150, ...o });
}

function rack(k, z0, side, R) {
  const y = 2.075, x1 = HW - 0.02, x0 = HW - 0.27; const a = z0 - 0.80, b = z0 + 0.80;
  // rails
  for (const [x, yy, r] of [[x0, y + 0.035, 0.0075], [x0 + 0.004, y - 0.004, 0.005], [mix(x0, x1, 0.33), y - 0.008, 0.0042], [mix(x0, x1, 0.62), y - 0.010, 0.0042], [mix(x0, x1, 0.88), y - 0.010, 0.0042]])
    k.tube('brass', Array.from({ length: 7 }, (_, i) => [x, yy - 0.002 * Math.sin(i / 6 * Math.PI), mix(a - 0.03, b + 0.03, i / 6)]), r, 8, { dens: 110 });
  for (const z of [a, b]) for (const s of [0]) {
    k.tube('brass', spline([[x1 + 0.015, y - 0.115, z], [x1 - 0.02, y - 0.125, z], [x1 - 0.09, y - 0.095, z], [x1 - 0.16, y - 0.035, z], [x0, y - 0.012, z], [x0 - 0.012, y + 0.02, z], [x0, y + 0.035, z]], 22), (t) => mix(0.008, 0.005, t), 8, { dens: 140 });
    k.tube('brass', spline([[x1 + 0.01, y - 0.01, z], [x1 - 0.1, y - 0.012, z], [x0, y - 0.004, z]], 6), 0.005, 8, { dens: 120 });
    k.tube('brass', spline([[x1 - 0.03, y - 0.118, z], [x1 - 0.035, y - 0.06, z], [x1 - 0.075, y - 0.035, z], [x1 - 0.105, y - 0.055, z], [x1 - 0.09, y - 0.078, z]], 18), (t) => mix(0.005, 0.0022, t), 6, { dens: 150 });
    k.at(x0, y + 0.047, z, () => k.sphere('brass', 0.0125, 12, { dens: 180 }));
  }
  // little balusters along the front rail
  for (let i = 0; i <= 16; i++) { const z = mix(a, b, i / 16); k.tube('brass', [[x0 + 0.003, y - 0.004, z], [x0 + 0.001, y + 0.014, z], [x0, y + 0.033, z]], (t) => 0.0021 + 0.0022 * Math.sin(t * Math.PI), 6, { dens: 90 }); }
  // cross slats
  for (let i = 1; i < 12; i++) { const z = mix(a, b, i / 12); k.tube('brass', [[x0 + 0.004, y - 0.006, z], [x1, y - 0.008, z]], 0.0022, 5, { dens: 60 }); }
}

// hands: null leaves the dial bare
function endWall(k, s, hinge = 0, hands = [0.55, -0.9]) {
  const Z = s * END, tw = [0, 0, -s];
  const P = (a, b, h) => [a, b, Z - s * h];
  const dc = AISLE, dw = 0.42, dh = 2.03;
  // wall field around the door
  const top = (x) => vaultY(clamp(x, -HW + 0.001, HW - 0.001)) + 0.02;
  k.grid('wood', 8, 24, (u, v) => { const x = mix(-HW, dc - dw, u); return P(x, v * top(x), 0); }, { toward: tw, dens: 60, uv: (u, v, x, y) => [x, y] });
  k.grid('wood', 10, 24, (u, v) => { const x = mix(dc + dw, HW, u); return P(x, v * top(x), 0); }, { toward: tw, dens: 60, uv: (u, v, x, y) => [x, y] });
  k.grid('wood', 10, 6, (u, v) => { const x = mix(dc - dw, dc + dw, u); return P(x, mix(dh, top(x), v), 0); }, { toward: tw, dens: 70, uv: (u, v, x, y) => [y, x] });
  // architrave
  const jam = bevel([[0, 0], [0.002, 0.02], [0.012, 0.027], [0.02, 0.024], [0.028, 0.016], [0.05, 0.016], [0.062, 0.024], [0.075, 0.036], [0.088, 0.038], [0.094, 0.03], [0.096, 0]], 0.002);
  const path = [[dc + dw, 0], [dc + dw, 1.0], ...Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI / 2; return [dc + dw - 0.10 + Math.cos(a) * 0.10, dh - 0.10 + Math.sin(a) * 0.10]; }), [dc, dh], ...Array.from({ length: 13 }, (_, i) => { const a = Math.PI / 2 + (i / 12) * Math.PI / 2; return [dc - dw + 0.10 + Math.cos(a) * 0.10, dh - 0.10 + Math.sin(a) * 0.10]; }), [dc - dw, 1.0], [dc - dw, 0]];
  const open = (mat, prof, o) => { const n = path.length; k.grid(mat, prof.length, n, (u, v, i, j) => { const q = path[j], a = path[Math.max(0, j - 1)], b = path[Math.min(n - 1, j + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const m = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; return P(q[0] + m[0] * prof[i][0], q[1] + m[1] * prof[i][0], prof[i][1]); }, { toward: tw, dens: 110, ...o }); };
  open('wood', jam, { tint: [1.15, 1.02, 0.96] });
  open('brass', BEAD(0.0035, 0.039).map(([a, b]) => [a, b + 0.016]), {});
  // ---- the door leaf
  const dz = 0.012; // proud of wall
  k.withAnim(hinge, () => {
    const box = (x0, x1, y0, y1, th, o = {}) => k.at((x0 + x1) / 2, (y0 + y1) / 2, Z - s * (th / 2 - 0.02), () => k.box('wood', x1 - x0, y1 - y0, th, 0.005, { dens: 90, tint: [1.08, 1, 0.97], ...o }));
    const L = dc - dw + 0.004, Rr = dc + dw - 0.004, st = 0.105;
    box(L, L + st, 0.01, dh - 0.005, 0.045); box(Rr - st, Rr, 0.01, dh - 0.005, 0.045);
    box(L + st, Rr - st, 0.01, 0.16, 0.044); box(L + st, Rr - st, 0.80, 0.90, 0.044); box(L + st, Rr - st, 1.90, dh - 0.005, 0.044);
    // lower inlaid panel
    k.grid('inlay', 6, 6, (u, v) => P(mix(L + st, Rr - st, u), mix(0.16, 0.80, v), 0.004), { toward: tw, dens: 80, uv: (u, v) => [0.25 + u * 0.25, v * 0.27], tint: [1.15, 1, 0.92] });
    frame(k, 'wood', rectRing(L + st, Rr - st, 0.16, 0.80, 0, 3, 5), PANEL_PROF.map(([a, b]) => [-a, b + 0.008]).reverse(), P, { toward: tw, dens: 110 });
    // stained-glass light
    k.grid('stained', 24, 40, (u, v) => P(mix(L + st - 0.01, Rr - st + 0.01, u), mix(0.89, 1.91, v), 0.004), { toward: tw, dens: 60, uv: (u, v) => [s > 0 ? u * 0.5 : 0.5 + u * 0.5, v], albedo: [0.12, 0.12, 0.16], emit: [0.10, 0.12, 0.13] });
    frame(k, 'wood', rectRing(L + st, Rr - st, 0.90, 1.90, 0.12, 6, 5), bevel([[0.0, 0.008], [-0.004, 0.022], [-0.014, 0.026], [-0.022, 0.018], [-0.026, 0.004]], 0.002).concat([]), P, { toward: tw, dens: 110 });
    k.grid('wood', 49, 2, (u, v, i) => { const r0 = rectRing(L + st, Rr - st, 0.90, 1.90, 0.12, 6, 5); const n = r0.length; const q = r0[Math.floor(u * n) % n]; const c = [(L + Rr) / 2, 1.40]; const ex = q[0] > c[0] ? Rr - st : L + st, ey = q[1] > c[1] ? 1.90 : 0.90; const nearC = Math.abs(q[0] - ex) < 0.121 && Math.abs(q[1] - ey) < 0.121; return P(nearC ? mix(q[0], ex, v) : q[0], nearC ? mix(q[1], ey, v) : q[1], 0.0085); }, { toward: tw, dens: 60 });
    frame(k, 'brass', rectRing(L + st + 0.016, Rr - st - 0.016, 0.916, 1.884, 0.105, 6, 5), BEAD(0.0032).map(([a, b]) => [a, b + 0.016]), P, { toward: tw, dens: 110 });
    // furniture: kick plate, finger plate, whiplash handle
    k.at((L + Rr) / 2, 0.085, Z - s * 0.0255, () => k.box('brass', 0.56, 0.115, 0.003, 0.0012, { dens: 110 }));
    const hx = s > 0 ? Rr - st / 2 : L + st / 2, hs = s > 0 ? -1 : 1;
    k.at(hx, 1.02, Z - s * 0.0255, () => k.box('brass', 0.052, 0.27, 0.004, 0.0018, { dens: 150 }));
    const HZ = (h) => Z - s * h;
    k.tube('brass', spline([[hx, 1.055, HZ(0.025)], [hx, 1.055, HZ(0.06)], [hx + hs * 0.012, 1.055, HZ(0.072)], [hx + hs * 0.05, 1.062, HZ(0.074)], [hx + hs * 0.09, 1.052, HZ(0.074)], [hx + hs * 0.115, 1.035, HZ(0.072)], [hx + hs * 0.122, 1.045, HZ(0.07)]], 34), (t) => 0.0085 - 0.003 * t + 0.0015 * Math.sin(t * 9), 10, { dens: 220 });
    k.at(hx, 0.955, HZ(0.0275), () => k.rotX(-s * Math.PI / 2, () => k.lathe('brass', [[0, 0.003], [0.006, 0.003], [0.009, 0.0015], [0.0095, 0]].reverse(), 16, { dens: 200 })));
  });
  // ---- flanking panels
  for (const [a, b] of [[-HW + 0.07, dc - dw - 0.15], [dc + dw + 0.15, HW - 0.07]]) {
    const wide = b - a > 0.6;
    for (const [y0, y1, kind] of [[0.24, 0.80, 0], [0.92, 2.02, 1]]) {
      frame(k, 'wood', notchRing(a, b, y0, y1, 0.045), PANEL_PROF, P, { toward: tw, dens: 110, tint: [1.1, 1, 0.96] });
      frame(k, 'brass', notchRing(a + 0.04, b - 0.04, y0 + 0.04, y1 - 0.04, 0.035), BEAD(0.0022), P, { toward: tw, dens: 110 });
      const w = b - a - 0.1;
      if (!kind) k.grid('inlay', 5, 5, (u, v) => P(mix(a + 0.05, b - 0.05, u), mix(y0 + 0.05, y1 - 0.05, v), 0.002), { toward: tw, dens: 70, uv: (u, v) => [0.5 + u * 0.5, v * 0.25] });
    }
    // framed picture or mirror
    const cx = (a + b) / 2, cy = 1.50, pw = wide ? 0.44 : 0.27, ph = wide ? 0.56 : 0.40;
    const oval = Array.from({ length: 56 }, (_, i) => { const t = (i / 56) * Math.PI * 2; return [cx + Math.cos(t) * pw / 2, cy + Math.sin(t) * ph / 2]; });
    frame(k, 'brass', oval, bevel([[-0.004, 0.004], [0.0, 0.016], [0.008, 0.02], [0.013, 0.014], [0.02, 0.016], [0.028, 0.026], [0.036, 0.022], [0.04, 0.0]], 0.0015), P, { toward: tw, dens: 170 });
    k.grid(wide ? 'print' : 'mirror', 41, 6, (u, v) => { const t = u * Math.PI * 2; return P(cx + Math.cos(t) * pw / 2 * v, cy + Math.sin(t) * ph / 2 * v, 0.006); }, { closeU: true, toward: tw, dens: 110, uv: (u, v, x, y) => wide ? [0.2 - s * ((x - cx) / pw) * 0.39, (cx * s > dc * s ? 0.125 : 0.375) + ((y - cy) / ph) * 0.243] : [x, y], param: 0 });
    k.at(cx, cy + ph / 2 + 0.035, Z - s * 0.012, () => k.rotY(s > 0 ? Math.PI : 0, () => star(k, 'brass', 0.032, 0.012, 8, 0.01)));
  }
  // ---- clock above door
  k.at(dc, 2.235, Z - s * 0.004, () => k.rotX(-s * Math.PI / 2, () => {
    k.lathe('brass', turned([[0.0, 0.0], [0.135, 0.0], [0.135, 0.012], [0.125, 0.022], [0.112, 0.024], [0.106, 0.034], [0.095, 0.036], [0.088, 0.028], [0.086, 0.016], [0, 0.016]].slice(1), 0.0015), 48, { dens: 160 });
  }));
  k.grid('print', 33, 4, (u, v) => { const t = u * Math.PI * 2; return P(dc + Math.cos(t) * 0.088 * v, 2.235 + Math.sin(t) * 0.088 * v, 0.021); }, { closeU: true, toward: tw, dens: 160, uv: (u, v) => { const t = u * Math.PI * 2; return [0.125 - s * Math.cos(t) * 0.125 * v * 0.98, 0.875 + Math.sin(t) * 0.125 * v * 0.98]; } });
  if (hands) for (const [a, l, w] of [[hands[0], 0.045, 0.004], [hands[1], 0.066, 0.003]]) k.at(dc, 2.235, Z - s * 0.024, () => k.rotZ(a * -s, () => k.at(0, l / 2 - 0.006, 0, () => k.box('iron', w, l, 0.0015, 0.0005, { dens: 100 }))));
  k.at(dc, 2.235, Z - s * 0.025, () => k.sphere('brass', 0.005, 10, { dens: 150 }));
}
export { frame, rectRing, notchRing, BEAD, PANEL_PROF, ringRay };
