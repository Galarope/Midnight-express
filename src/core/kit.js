import * as THREE from 'three';
// ---------------------------------------------------------------------------------------------
//  Kit: every surface in the carriage is a parametric grid patch. A patch knows its true metric size so it
//  can be given (a) UVs in metres for the material shaders and (b) a private chart in the lightmap atlas
//  whose border texels lie exactly on the patch border, so bilinear filtering never bleeds between charts.
// ---------------------------------------------------------------------------------------------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _v = new THREE.Vector3();

export class Kit {
  constructor() {
    this.patches = [];
    this.m = new THREE.Matrix4();
    this.stack = [];
    this.seq = 1;
    this.defaults = { dens: 110 };
    this.lights = [];
    this.anim = 0;
  }
  // ---- transform stack
  with(mat, fn) { this.stack.push(this.m.clone()); this.m.multiply(mat); fn(); this.m = this.stack.pop(); }
  at(x, y, z, fn) { this.with(new THREE.Matrix4().makeTranslation(x, y, z), fn); }
  rotY(a, fn) { this.with(new THREE.Matrix4().makeRotationY(a), fn); }
  rotX(a, fn) { this.with(new THREE.Matrix4().makeRotationX(a), fn); }
  rotZ(a, fn) { this.with(new THREE.Matrix4().makeRotationZ(a), fn); }
  scale(x, y, z, fn) { this.with(new THREE.Matrix4().makeScale(x, y, z), fn); }
  put(x, y, z, ry, fn) { this.at(x, y, z, () => this.rotY(ry, fn)); }
  world(x, y, z) { return V(x, y, z).applyMatrix4(this.m); }
  withAnim(id, fn) { const o = this.anim; this.anim = id; fn(); this.anim = o; }
  withDefaults(d, fn) { const o = this.defaults; this.defaults = { ...o, ...d }; fn(); this.defaults = o; }

  // ---- core patch
  // fn(u,v)->[x,y,z]   us/vs: optional explicit parameter arrays
  grid(mat, nu, nv, fn, o = {}) {
    const us = o.us || Array.from({ length: nu }, (_, i) => i / (nu - 1));
    const vs = o.vs || Array.from({ length: nv }, (_, i) => i / (nv - 1));
    nu = us.length; nv = vs.length;
    const P = new Float32Array(nu * nv * 3);
    let k = 0;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const p = fn(us[i], vs[j], i, j);
      _v.set(p[0], p[1], p[2]).applyMatrix4(this.m);
      P[k++] = _v.x; P[k++] = _v.y; P[k++] = _v.z;
    }
    return this.patch(mat, nu, nv, P, { ...o, us, vs });
  }
  patch(mat, nu, nv, P, o = {}) {
    o = { ...this.defaults, ...o };
    const N = new Float32Array(nu * nv * 3);
    const cu = !!o.closeU, cv = !!o.closeV;
    const id = (i, j) => (j * nu + i) * 3;
    let vol = 0, ax = 0, ay = 0, az = 0;
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
      const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1);
      // area-weighted quad normal from diagonals (weighted normals -> crisp faces, rounded bevels)
      const e1x = P[d] - P[a], e1y = P[d + 1] - P[a + 1], e1z = P[d + 2] - P[a + 2];
      const e2x = P[c] - P[b], e2y = P[c + 1] - P[b + 1], e2z = P[c + 2] - P[b + 2];
      const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      for (const q of [a, b, c, d]) { N[q] += nx; N[q + 1] += ny; N[q + 2] += nz; }
      const mx = (P[a] + P[b] + P[c] + P[d]) / 4, my = (P[a + 1] + P[b + 1] + P[c + 1] + P[d + 1]) / 4, mz = (P[a + 2] + P[b + 2] + P[c + 2] + P[d + 2]) / 4;
      vol += (mx - P[0]) * nx + (my - P[1]) * ny + (mz - P[2]) * nz;
      ax += nx; ay += ny; az += nz;
    }
    const weld = (a, b) => { for (let q = 0; q < 3; q++) { const s = N[a + q] + N[b + q]; N[a + q] = N[b + q] = s; } };
    if (cu) for (let j = 0; j < nv; j++) weld(id(0, j), id(nu - 1, j));
    if (cv) for (let i = 0; i < nu; i++) weld(id(i, 0), id(i, nv - 1));
    // collapsed poles share one normal
    for (const j of [0, nv - 1]) {
      const a = id(0, j), b = id(nu >> 1, j);
      if (Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]) < 1e-6) {
        let x = 0, y = 0, z = 0;
        for (let i = 0; i < nu; i++) { const q = id(i, j); x += N[q]; y += N[q + 1]; z += N[q + 2]; }
        for (let i = 0; i < nu; i++) { const q = id(i, j); N[q] = x; N[q + 1] = y; N[q + 2] = z; }
      }
    }
    let flip = !!o.flip;
    if (o.toward) { const t = V(...o.toward).transformDirection(this.m); flip = ax * t.x + ay * t.y + az * t.z < 0; }
    else if (o.solid) flip = vol < 0;
    const s = flip ? -1 : 1;
    for (let i = 0; i < N.length; i += 3) { const l = s / (Math.hypot(N[i], N[i + 1], N[i + 2]) || 1); N[i] *= l; N[i + 1] *= l; N[i + 2] *= l; }
    // metric arclength parameterisation (averaged over a few rows)
    const cum = (n, m, get) => {
      const L = new Float64Array(n);
      const step = Math.max(1, Math.floor(m / 7)); let cnt = 0;
      for (let q = 0; q < m; q += step) { cnt++; for (let i = 1; i < n; i++) { const a = get(i - 1, q), b = get(i, q); L[i] += Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]); } }
      for (let i = 1; i < n; i++) L[i] = L[i - 1] + L[i] / cnt;
      return L;
    };
    const Lu = cum(nu, nv, (i, q) => id(i, q)), Lv = cum(nv, nu, (j, q) => id(q, j));
    const lu = Lu[nu - 1] || 1e-4, lv = Lv[nv - 1] || 1e-4;
    const UV = new Float32Array(nu * nv * 2);
    for (let j = 0, k = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      if (o.uv) { const t = o.uv(o.us ? o.us[i] : i / (nu - 1), o.vs ? o.vs[j] : j / (nv - 1), P[id(i, j)], P[id(i, j) + 1], P[id(i, j) + 2]); UV[k++] = t[0]; UV[k++] = t[1]; }
      else if (o.unit) { UV[k++] = i / (nu - 1); UV[k++] = j / (nv - 1); }
      else if (o.swap) { UV[k++] = Lv[j]; UV[k++] = Lu[i]; }
      else { UV[k++] = Lu[i]; UV[k++] = Lv[j]; }
    }
    const seed = o.seed ?? (this.seq = (this.seq * 16807 + 11) % 2147483647);
    const p = {
      mat, nu, nv, P, N, UV, flip, Lu, Lv, lu, lv,
      w: Math.min(o.maxw || 1600, Math.max(o.closeU ? 5 : 2, Math.round(lu * o.dens) + 1)),
      h: Math.min(o.maxw || 1600, Math.max(2, Math.round(lv * (o.densV || o.dens)) + 1)),
      seed, anim: o.anim ?? this.anim, tint: o.tint || [1, 1, 1], param: o.param ?? 0, albedo: o.albedo, emit: o.emit, noBake: !!o.noBake, noOcc: !!o.noOcc, ghost: !!o.ghost,
    };
    this.patches.push(p);
    return p;
  }

  // ---- primitives
  // profile: closed loop [[x,y]...]; path: array of {p:[x,y,z], s:scale, r:roll} or [x,y,z]
  sweep(mat, prof, path, o = {}) {
    const closed = o.closed !== false, n = prof.length;
    const pts = path.map((q) => (Array.isArray(q) ? { p: q } : q));
    const ring = closed ? n + 1 : n, m = pts.length;
    const F = [];
    let nrm = o.up ? V(...o.up) : null;
    for (let j = 0; j < m; j++) {
      const a = pts[Math.max(0, j - 1)].p, b = pts[Math.min(m - 1, j + 1)].p;
      let t = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (o.loop) { const pa = pts[j === 0 ? m - 2 : j - 1].p, pb = pts[j === m - 1 ? 1 : j + 1].p; t = V(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]); }
      if (t.lengthSq() < 1e-14) t = F[j - 1]?.t.clone() || V(0, 0, 1);
      t.normalize();
      if (!nrm) nrm = Math.abs(t.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
      const base = o.up ? V(...o.up) : nrm;
      const y = base.clone().addScaledVector(t, -base.dot(t));
      if (y.lengthSq() < 1e-8) y.copy(F[j - 1]?.y || V(1, 0, 0));
      y.normalize();
      const x = V().crossVectors(y, t).normalize();
      nrm = y; F.push({ t, x, y });
    }
    const cap = o.cap && closed;
    const rows = [];
    let cx = 0, cy = 0; for (const q of prof) { cx += q[0] / n; cy += q[1] / n; }
    for (let j = 0; j < m; j++) rows.push([j, pts[j].s ?? 1, 0]);
    if (cap) { rows.unshift([0, 0, 0]); rows.push([m - 1, 0, 0]); }
    const P = new Float32Array(ring * rows.length * 3); let k = 0;
    for (const [j, s] of rows) {
      const f = F[j], c = pts[j].p, roll = pts[j].r || 0, cr = Math.cos(roll), sr = Math.sin(roll);
      const sx = Array.isArray(s) ? s[0] : s, sy = Array.isArray(s) ? s[1] : s;
      for (let i = 0; i < ring; i++) {
        const q = prof[i % n]; let a = s === 0 ? cx * (pts[j].s ?? 1) : q[0] * sx, b = s === 0 ? cy * (pts[j].s ?? 1) : q[1] * sy;
        if (Number.isNaN(a) || Number.isNaN(b)) { a = 0; b = 0; }
        const a2 = a * cr - b * sr, b2 = a * sr + b * cr;
        _v.set(c[0] + f.x.x * a2 + f.y.x * b2, c[1] + f.x.y * a2 + f.y.y * b2, c[2] + f.x.z * a2 + f.y.z * b2).applyMatrix4(this.m);
        P[k++] = _v.x; P[k++] = _v.y; P[k++] = _v.z;
      }
    }
    return this.patch(mat, ring, rows.length, P, { closeU: closed, closeV: o.loop, solid: closed && !o.toward, ...o });
  }
  // rounded box centred at origin, longest axis along the grain
  box(mat, w, h, d, r = 0.004, o = {}) {
    r = Math.min(r, w * 0.49, h * 0.49, d * 0.49);
    const dims = [w, h, d]; const ax = o.axis ?? (w >= h && w >= d ? 0 : h >= d ? 1 : 2);
    const L = dims[ax], A = dims[(ax + 1) % 3], B = dims[(ax + 2) % 3];
    const seg = o.seg ?? 3, prof = roundRect(A, B, r, seg), n = prof.length;
    const st = [];
    for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI / 2; st.push([-L / 2 + r - r * Math.cos(t), r - r * Math.sin(t)]); }
    const nm = o.nl ?? Math.max(1, Math.round(L / 0.25)); for (let i = 1; i < nm; i++) st.push([-L / 2 + r + (L - 2 * r) * i / nm, 0]);
    for (let i = seg; i >= 0; i--) { const t = (i / seg) * Math.PI / 2; st.push([L / 2 - r + r * Math.cos(t), r - r * Math.sin(t)]); }
    const rows = [[st[0][0], -1], ...st, [st[st.length - 1][0], -1]];
    return this.grid(mat, n + 1, rows.length, (u, v, i, j) => {
      const q = prof[i % n], [l, ins] = rows[j]; let a, b;
      if (ins < 0) { a = 0; b = 0; } else { a = q[0] - Math.sign(q[0]) * ins * Math.min(1, Math.abs(q[0]) / (A / 2 - r + 1e-6)); b = q[1] - Math.sign(q[1]) * ins * Math.min(1, Math.abs(q[1]) / (B / 2 - r + 1e-6)); }
      const p = [0, 0, 0]; p[ax] = l; p[(ax + 1) % 3] = a; p[(ax + 2) % 3] = b; return p;
    }, { closeU: true, solid: true, ...o });
  }
  // lathe about Y: profile [[r,y]...]
  lathe(mat, prof, seg = 24, o = {}) {
    const mod = o.mod;
    return this.grid(mat, seg + 1, prof.length, (u, v, i, j) => {
      const a = (i % seg) / seg * Math.PI * 2; let [r, y] = prof[j];
      if (mod) { const q = mod(a, j / (prof.length - 1), r, y); r = q[0]; y = q[1]; }
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    }, { closeU: true, solid: true, ...o });
  }
  tube(mat, path, r, seg = 8, o = {}) {
    const prof = circle(1, seg);
    const f = typeof r === 'function' ? r : () => r;
    return this.sweep(mat, prof, path.map((p, i) => ({ p, s: f(i / (path.length - 1)) })), { cap: !o.loop, ...o });
  }
  sphere(mat, r, seg = 16, o = {}) {
    const n = Math.max(6, seg >> 1), prof = [];
    for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI; prof.push([Math.sin(t) * r * (i === 0 || i === n ? 0 : 1), -Math.cos(t) * r * (o.sy ?? 1)]); }
    return this.lathe(mat, prof, seg, o);
  }
  // solid plate from a 2D outline (star-shaped about its centroid / given centre), extruded along +z with bevels
  plate(mat, outline, th, r = 0.004, o = {}) {
    const n = outline.length; let cx = o.cx, cy = o.cy;
    if (cx === undefined) { cx = 0; cy = 0; for (const q of outline) { cx += q[0] / n; cy += q[1] / n; } }
    const nr = outline.map((q, i) => { const a = outline[(i + n - 1) % n], b = outline[(i + 1) % n]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
    let area = 0; for (let i = 0; i < n; i++) { const a = outline[i], b = outline[(i + 1) % n]; area += a[0] * b[1] - a[1] * b[0]; }
    const sg = area > 0 ? 1 : -1;
    const rows = [[-1, 0, 0.0], [-1, 0, 0.5], [-1, 0, 1]]; // centre, half, edge (inset by r)
    const seg = 3, R = [];
    R.push({ k: 0, ins: r, z: 0 }, { k: 0.5, ins: r, z: 0 });
    for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI / 2; R.push({ k: 1, ins: r - r * Math.sin(t), z: r - r * Math.cos(t) }); }
    for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI / 2; R.push({ k: 1, ins: r - r * Math.cos(t), z: th - r + r * Math.sin(t) }); }
    R.push({ k: 0.5, ins: r, z: th }, { k: 0, ins: r, z: th });
    return this.grid(mat, n + 1, R.length, (u, v, i, j) => {
      const q = outline[i % n], m = nr[i % n], w = R[j];
      const x = q[0] - sg * m[0] * w.ins, y = q[1] - sg * m[1] * w.ins;
      return [cx + (x - cx) * w.k, cy + (y - cy) * w.k, w.z];
    }, { closeU: true, solid: true, uv: o.uv || ((u, v, x, y, z) => [z, y]), ...o });
  }

  // ---- atlas packing + merge
  layout(width = 4096) {
    const ps = this.patches.filter((p) => !p.noBake);
    const order = ps.slice().sort((a, b) => b.h - a.h || b.w - a.w);
    let sky = [{ x: 0, y: 0, w: width }], top = 0;
    for (const p of order) {
      let best = null;
      for (let i = 0; i < sky.length; i++) {
        const x = sky[i].x; if (x + p.w > width) break; let y = 0, w = 0, waste = 0;
        for (let j = i; w < p.w; j++) { y = Math.max(y, sky[j].y); w += sky[j].w; }
        for (let j = i, r = p.w; r > 0; j++) { const c = Math.min(r, sky[j].w); waste += (y - sky[j].y) * c; r -= c; }
        const score = y + p.h + waste / p.w * 0.5; if (!best || score < best.score) best = { i, x, y, score };
      }
      p.ax = best.x; p.ay = best.y; top = Math.max(top, best.y + p.h);
      const ns = { x: best.x, y: best.y + p.h, w: p.w }; let j = best.i, r = p.w; const rest = [];
      while (r > 0) { const c = sky[j]; if (c.w > r) rest.push({ x: c.x + r, y: c.y, w: c.w - r }); r -= c.w; j++; }
      sky.splice(best.i, j - best.i, ns, ...rest); for (let q = Math.max(1, best.i); q < Math.min(sky.length, best.i + 3); q++) if (sky[q - 1].y === sky[q].y) { sky[q - 1].w += sky[q].w; sky.splice(q, 1); q--; }
    }
    this.W = width; this.H = Math.ceil(top / 16) * 16;
    let hsh = 2166136261; for (const p of ps) { for (const q of [p.w, p.h, p.nu, p.nv]) hsh = Math.imul(hsh ^ q, 16777619); }
    this.hash = (hsh >>> 0).toString(16) + '_' + ps.length;
    return this;
  }
  lmCoord(p, i, j) {
    if (p.noBake) return [0, 0];
    return [(p.ax + 0.5 + (p.Lu[i] / p.lu) * (p.w - 1)) / this.W, (p.ay + 0.5 + (p.Lv[j] / p.lv) * (p.h - 1)) / this.H];
  }
  // build merged BufferGeometries keyed by material and z-chunk
  build(chunk = 5.4) {
    const groups = new Map();
    for (const p of this.patches) {
      let z = 0; for (let i = 2; i < p.P.length; i += 3) z += p.P[i]; z /= p.P.length / 3;
      const key = p.mat + '|' + Math.round(z / chunk);
      if (!groups.has(key)) groups.set(key, []); groups.get(key).push(p);
    }
    const out = [];
    for (const [key, list] of groups) {
      let nv = 0, ni = 0; for (const p of list) { nv += p.nu * p.nv; ni += (p.nu - 1) * (p.nv - 1) * 6; }
      const pos = new Float32Array(nv * 3), nor = new Int16Array(nv * 4), uv = new Float32Array(nv * 2), uv2 = new Float32Array(nv * 2), tint = new Uint8Array(nv * 4), seed = new Uint8Array(nv * 4), idx = new Uint32Array(ni);
      let o = 0, k = 0;
      for (const p of list) {
        const n = p.nu * p.nv; pos.set(p.P, o * 3); uv.set(p.UV, o * 2);
        const s0 = (p.seed * 0.61803) % 1, s1 = (p.seed * 0.75487) % 1, s2 = (p.seed * 0.56984) % 1;
        for (let j = 0, q = 0; j < p.nv; j++) for (let i = 0; i < p.nu; i++, q++) {
          const t = o + q;
          nor[t * 4] = p.N[q * 3] * 32767; nor[t * 4 + 1] = p.N[q * 3 + 1] * 32767; nor[t * 4 + 2] = p.N[q * 3 + 2] * 32767; nor[t * 4 + 3] = 0;
          const l = this.lmCoord(p, i, j); uv2[t * 2] = l[0]; uv2[t * 2 + 1] = l[1];
          tint[t * 4] = Math.min(255, p.tint[0] * 200); tint[t * 4 + 1] = Math.min(255, p.tint[1] * 200); tint[t * 4 + 2] = Math.min(255, p.tint[2] * 200);
          tint[t * 4 + 3] = (typeof p.param === 'function' ? p.param(i / (p.nu - 1), j / (p.nv - 1)) : p.param) * 255;
          seed[t * 4] = s0 * 255; seed[t * 4 + 1] = s1 * 255; seed[t * 4 + 2] = s2 * 255; seed[t * 4 + 3] = p.anim;
        }
        for (let j = 0; j < p.nv - 1; j++) for (let i = 0; i < p.nu - 1; i++) {
          const a = o + j * p.nu + i, b = a + 1, c = a + p.nu, d = c + 1;
          if (p.flip) { idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; }
          else { idx[k++] = a; idx[k++] = b; idx[k++] = c; idx[k++] = b; idx[k++] = d; idx[k++] = c; }
        }
        o += n;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('uv2', new THREE.BufferAttribute(uv2, 2));
      g.setAttribute('aTint', new THREE.BufferAttribute(tint, 4, true));
      g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4, true));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      g.computeBoundingSphere(); g.boundingSphere.radius += 0.1;
      out.push({ mat: key.split('|')[0], geo: g, verts: nv, tris: ni / 3 });
    }
    return out;
  }
}

// ---- 2D profile helpers
export function circle(r, n, sx = 1, sy = 1) { return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * r * sx, Math.sin(a) * r * sy]; }); }
export function roundRect(w, h, r, seg = 3) {
  const p = []; const c = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 1], [-w / 2 + r, -h / 2 + r, 2], [w / 2 - r, -h / 2 + r, 3]];
  for (const [x, y, q] of c) for (let i = 0; i <= seg; i++) { const a = (q + i / seg) * Math.PI / 2; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  return p;
}
// bevel the corners of an (open or closed) polyline so averaged normals keep faces flat
export function bevel(pts, r = 0.002, closed = false, seg = 2) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    if (!closed && (i === 0 || i === n - 1)) { out.push(pts[i]); continue; }
    const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n];
    const l1 = Math.hypot(a[0] - b[0], a[1] - b[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const k1 = Math.min(r, l1 * 0.4) / (l1 || 1), k2 = Math.min(r, l2 * 0.4) / (l2 || 1);
    const p = [b[0] + (a[0] - b[0]) * k1, b[1] + (a[1] - b[1]) * k1], q = [b[0] + (c[0] - b[0]) * k2, b[1] + (c[1] - b[1]) * k2];
    for (let s = 0; s <= seg; s++) { const t = s / seg, u = 1 - t; out.push([p[0] * u * u + 2 * b[0] * u * t + q[0] * t * t, p[1] * u * u + 2 * b[1] * u * t + q[1] * t * t]); }
  }
  return out;
}
// lathe profile: gentle bends become continuous curves, genuine corners get a fine bevel
export function turned(pts, r = 0.002, sharp = 0.95) {
  const n = pts.length, cut = [0]; for (let i = 1; i < n - 1; i++) { const a = [pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]], b = [pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]]; const c = (a[0] * b[0] + a[1] * b[1]) / ((Math.hypot(...a) * Math.hypot(...b)) || 1); if (Math.acos(Math.max(-1, Math.min(1, c))) > sharp) cut.push(i); } cut.push(n - 1);
  const out = []; for (let q = 0; q < cut.length - 1; q++) { const run = pts.slice(cut[q], cut[q + 1] + 1); let P = run; if (run.length > 2) { const c = new THREE.CatmullRomCurve3(run.map((p) => V(p[0], p[1], 0)), false, 'centripetal'); let L = 0; for (let i = 1; i < run.length; i++) L += Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]); const m = Math.min(run.length * 5, Math.max(run.length * 3, Math.round(L / 0.006))); P = c.getPoints(m).map((p) => [Math.max(0, p.x), p.y]); } if (q) P = P.slice(1); out.push(...P); }
  // bevel only real corners
  const b = []; for (let i = 0; i < out.length; i++) { if (i === 0 || i === out.length - 1) { b.push(out[i]); continue; } const p = out[i - 1], o = out[i], s = out[i + 1]; const l1 = Math.hypot(p[0] - o[0], p[1] - o[1]), l2 = Math.hypot(s[0] - o[0], s[1] - o[1]); const c = ((o[0] - p[0]) * (s[0] - o[0]) + (o[1] - p[1]) * (s[1] - o[1])) / ((l1 * l2) || 1); if (c > 0.72) { b.push(o); continue; } const k1 = Math.min(r, l1 * .4) / l1, k2 = Math.min(r, l2 * .4) / l2; const A = [o[0] + (p[0] - o[0]) * k1, o[1] + (p[1] - o[1]) * k1], B = [o[0] + (s[0] - o[0]) * k2, o[1] + (s[1] - o[1]) * k2]; for (const t of [0, .5, 1]) { const u = 1 - t; b.push([A[0] * u * u + 2 * o[0] * u * t + B[0] * t * t, A[1] * u * u + 2 * o[1] * u * t + B[1] * t * t]); } } return b;
}
// classical moulding: list of commands -> profile points. cove / ovolo / fillet
export function moulding(cmds, seg = 5) {
  let x = 0, y = 0; const p = [[0, 0]];
  for (const [c, dx, dy] of cmds) {
    if (c === 'l') { x += dx; y += dy; p.push([x, y]); }
    else for (let i = 1; i <= seg; i++) {
      const t = (i / seg) * Math.PI / 2; const a = c === 'o' ? Math.sin(t) : 1 - Math.cos(t), b = c === 'o' ? 1 - Math.cos(t) : Math.sin(t);
      if (i <= seg) p.push([x + dx * a, y + dy * b]); if (i === seg) { x += dx; y += dy; }
    }
  }
  return p;
}
// Catmull-Rom through points -> dense path
export function spline(pts, n = 32, closed = false) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], p[2] ?? 0)), closed, 'centripetal');
  return c.getPoints(n).map((p) => [p.x, p.y, p.z]);
}
export function resample(pts, n, closed = true) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], 0)), closed, 'centripetal');
  return c.getSpacedPoints(n).slice(0, closed ? n : n + 1).map((p) => [p.x, p.y]);
}
