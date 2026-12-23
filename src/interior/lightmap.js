import * as THREE from 'three';
// decode the baked light. log-encoded planes, delta coded and gzipped
export async function loadLightmap(kit, base = 'baked/', pre = '') {
  const get = async (f) => { const q = await fetch(base + f); if (!q.ok) throw new Error('no bake: ' + f); let b = await q.arrayBuffer(); const s = new Uint8Array(b, 0, 2); if (s[0] === 31 && s[1] === 139) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); return new Uint8Array(b); };
  const [m, a, b, c, d, v, dr] = await Promise.all(['meta.bin', 'lm0a.bin', 'lm0b.bin', 'lm1.bin', 'lm2.bin', 'vol.bin', ...(pre ? ['door.bin'] : [])].map((f) => get(pre + f))); const meta = JSON.parse(new TextDecoder().decode(m));
  if (meta.hash !== kit.hash) console.warn('lightmap is stale', meta.hash, kit.hash); const { W, H } = meta, n = W * H; const th = THREE.DataUtils.toHalfFloat;
  const lut = new Uint16Array(4096); for (let i = 0; i < 4096; i++) lut[i] = th((Math.pow(2, i / 16 / 255 * 12) - 1) / 64); const lut8 = new Uint16Array(256); for (let i = 0; i < 256; i++) lut8[i] = th((Math.pow(2, Math.max(0, i - 0.5) / 255 * 12) - 1) / 64); const lutS = new Uint16Array(256); for (let i = 0; i < 256; i++) lutS[i] = th(i / 255);
  const t0 = new Uint16Array(n * 4), t1 = new Uint16Array(n * 4), t2 = new Uint8Array(n * 4);
  for (let ch = 0, k = 0; ch < 4; ch++) for (let y = 0; y < H; y++) { let p = 0, q1 = 0, q2 = 0; for (let x = 0; x < W; x++, k++) { const o = (y * W + x) * 4 + ch; p = (p + (a[k] << 8) + b[k]) & 4095; t0[o] = lut[p]; q1 = (q1 + c[k]) & 255; t1[o] = ch < 3 ? lut8[q1] : lutS[q1]; q2 = (q2 + d[k]) & 255; t2[o] = q2; } }
  const tx = (data, type) => { const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, type, undefined, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping, THREE.LinearFilter, THREE.LinearFilter); t.needsUpdate = true; return t; };
  const [x, y, z] = meta.V, hv = new Uint16Array(v.buffer, v.byteOffset, v.byteLength / 2), vn = x * y * z * 4; const t3 = (d2) => { const t = new THREE.Data3DTexture(d2, x, y, z); t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
  let door = null; if (dr) { const t = new Uint16Array(n * 4); for (let ch = 0, k = 0; ch < 4; ch++) for (let y = 0; y < H; y++) { let q = 0; for (let x = 0; x < W; x++, k++) { q = (q + dr[k]) & 255; t[(y * W + x) * 4 + ch] = lut8[q]; } } door = tx(t, THREE.HalfFloatType); }
  return { door, lm: [tx(t0, THREE.HalfFloatType), tx(t1, THREE.HalfFloatType), tx(t2, THREE.UnsignedByteType)], vol: [t3(hv.slice(0, vn)), t3(hv.slice(vn, vn * 2))] };
}
