import { zone, height, forestAt, LAKE_Y } from './journey.js';
import { hash2, smooth, clamp, noise2 } from '../core/rng.js';
const M = [-0.79, 0.485, 0.37]; const ml = Math.hypot(...M); M.forEach((_, i) => { M[i] /= ml; });
// band: {x0,x1,nx,pow,len,nz,shadow,trees}
self.onmessage = ({ data: { key, side, iz, band } }) => {
  const { x0, x1, nx, pow, len, nz } = band, z0 = iz * len; const n = (nx + 1) * (nz + 1); const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), dat = new Uint8Array(n * 4);
  const zs = Array.from({ length: nz + 1 }, (_, j) => zone(z0 + j / nz * len)); const e = band.eps;
  const xs = Array.from({ length: nx + 1 }, (_, i) => side * (x0 + (x1 - x0) * Math.pow(i / nx, pow))); let lo = 1e9, hi = -1e9;
  for (let j = 0, k = 0; j <= nz; j++) { const z = z0 + j / nz * len, zn = zs[j]; const zb = zone(z + e);
    for (let i = 0; i <= nx; i++, k++) { const x = xs[i]; let h = height(x, z, zn); const hx = height(x + e, z, zn), hz = height(x, z + e, zb); const S = x < 0 ? zn.L : zn.R; let ice = 0; const lk = S.l > 0.3 && Math.abs(x) < 1200; let a = -(hx - h), b = e, c = -(hz - h); if (lk && h < LAKE_Y) { ice = clamp((LAKE_Y - h) / 0.8); h = LAKE_Y; a *= 1 - ice; c *= 1 - ice; }
      const l = Math.hypot(a, b, c); nor[k * 4] = a / l * 127; nor[k * 4 + 1] = b / l * 127; nor[k * 4 + 2] = c / l * 127; pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z - z0; lo = Math.min(lo, h); hi = Math.max(hi, h);
      let sh = 1; if (band.shadow) { let t = band.shadow; for (let q = 0; q < 13; q++) { const px = x + M[0] * t, pz = z + M[2] * t, py = h + M[1] * t; if (py > 2700) break; const g = height(px, pz, zone(pz), 1); sh = Math.min(sh, clamp(0.5 + (py - g) / (t * 0.055 + 6))); if (sh <= 0) break; t *= 1.42; } }
      const f = Math.abs(x) < 7 ? 0 : forestAt(x, z, zn) * (Math.abs(x) > 900 ? smooth(620, 240, h) * smooth(-0.1, 0.3, 0.35 + noise2(x / 340, z / 340, 90)) : 1);
      dat[k * 4] = ice * 255; dat[k * 4 + 1] = f * 255; dat[k * 4 + 2] = sh * 255; dat[k * 4 + 3] = 0; } }
  const idx = new Uint32Array(nx * nz * 6); for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (side < 0) { idx[k++] = a; idx[k++] = b; idx[k++] = c; idx[k++] = b; idx[k++] = d; idx[k++] = c; } else { idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; } }
  // ---- trees : jittered grid, thinned by density, slope and water.  [x,y,z(local),height, yaw, variant, tone, _]
  let trees = null; if (band.trees) { const cell = band.trees, T = []; const cx0 = Math.floor(x0 / cell), cx1 = Math.floor(x1 / cell), cz0 = Math.floor(z0 / cell), cz1 = Math.floor((z0 + len) / cell);
    for (let q = cz0; q < cz1; q++) for (let p = cx0; p < cx1; p++) { const r1 = hash2(p, q, 5 + side), r2 = hash2(p, q, 6 + side), r3 = hash2(p, q, 7 + side), r4 = hash2(p, q, 8 + side); const x = side * (p + r1) * cell, z = (q + r2) * cell; const ax = Math.abs(x); if (ax < 6.6 || ax < x0 || ax > x1) continue; const zn = zone(z); if (r3 > forestAt(x, z, zn) * band.dens) continue; const h = height(x, z, zn); const S = x < 0 ? zn.L : zn.R; if (S.l > 0.3 && h < LAKE_Y + 0.6) continue; if (zn.r !== null && (Math.abs(ax - 176) < 9 && Math.abs(z - zn.r) < 290)) continue; const sl = Math.abs(height(x + 2, z, zn) - h) + Math.abs(height(x, z + 2, zn) - h); if (sl > 3.4 || h > 430) continue; let s = (5 + 13 * Math.pow(r4, 1.4) + 4 * noise2(x / 90, z / 90, 95)) * (ax < 12 ? 0.62 : 1); s = Math.max(2.2, s); T.push(x, h - 0.25, z - z0, s, r1 * 40 % 6.283, Math.floor(r2 * 997) % 6, r3 * 91 % 1, 0); } trees = new Float32Array(T); }
  // ---- cabins
  let cabins = null; if (band.cabins) { const C = []; for (let q = 0; q < 3; q++) { const r = hash2(iz, q, 200 + side); const z = z0 + (q + 0.2 + 0.6 * hash2(iz, q, 201 + side)) / 3 * len, zn = zone(z), S = side < 0 ? zn.L : zn.R; if (r > (S.v > .5 || S.l > .5 ? 0.8 : 0.25)) continue; let ax = S.l > .5 ? 820 + 200 * r : 170 + 420 * hash2(iz, q, 202 + side); let x = side * ax, h = height(x, z, zn), g = 0; while (S.l > .3 && h < LAKE_Y + 1.2 && g++ < 24) { ax += 18; x = side * ax; h = height(x, z, zn); } if (ax > 1250) continue; if (Math.abs(height(x + 6, z, zn) - h) > 4) continue; C.push(x, h - 0.4, z - z0, hash2(iz, q, 203) * 6.283); } cabins = new Float32Array(C); }
  const tr = [pos.buffer, nor.buffer, dat.buffer, idx.buffer]; if (trees) tr.push(trees.buffer); if (cabins) tr.push(cabins.buffer);
  self.postMessage({ key, pos, nor, dat, idx, trees, cabins, lo, hi }, tr);
};
