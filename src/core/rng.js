// Deterministic randomness + value/simplex-style noise used on the CPU side.
export function rng(seed = 1) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  f.gauss = () => Math.sqrt(-2 * Math.log(1 - f() * 0.99999)) * Math.cos(6.2831853 * f());
  return f;
}
export function hash2(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  h = Math.imul(h, 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
const G = [];
for (let i = 0; i < 256; i++) { const a = (i / 256) * Math.PI * 2; G.push([Math.cos(a), Math.sin(a)]); }
const grad = (ix, iy, s, fx, fy) => { const g = G[(hash2(ix, iy, s) * 256) | 0]; return g[0] * fx + g[1] * fy; };
// gradient noise, ~[-1,1]
export function noise2(x, y, s = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = grad(ix, iy, s, fx, fy), b = grad(ix + 1, iy, s, fx - 1, fy);
  const c = grad(ix, iy + 1, s, fx, fy - 1), d = grad(ix + 1, iy + 1, s, fx - 1, fy - 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 1.5;
}
export function fbm(x, y, oct = 5, s = 0, gain = 0.5, lac = 2.03) {
  let a = 1, r = 0, n = 0;
  for (let i = 0; i < oct; i++) { r += a * noise2(x, y, s + i * 17); n += a; a *= gain; const t = x * lac * 0.8 - y * lac * 0.6; y = x * lac * 0.6 + y * lac * 0.8; x = t; }
  return r / n;
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
