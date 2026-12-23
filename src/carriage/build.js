import { Kit, spline, bevel, turned } from '../core/kit.js';
import { rng, mix } from '../core/rng.js';
import { buildStructure, BAYS, PIERS, LAMP_Z, HW, AISLE, star, frame, notchRing } from './structure.js';
import { seat, table, curtains, tableLamp, candle, sconce, lantern, TABLE_Y, TR, TL, fringe } from './furniture.js';
import { P, placeSetting } from './props.js';

export const STEAM = []; // world positions of steaming cups
export const SEATS = []; // {x,z,dir} places the visitor can sit
export const ANIM = { lantern: 1, orrery: 8, curtain: 20, door: 14 };
export const HINGE = { x: 0.266, z: -8.2 }; // of the door through to the second carriage
export const ORRERY = { x: 0, y: 0, z: 0 };

export function buildCarriage() {
  const k = new Kit(); STEAM.length = 0; SEATS.length = 0;
  buildStructure(k, { door: { [-1]: ANIM.door } });
  const R = rng(2024);
  // ---- curtains and sconces (both walls)
  for (const side of [1, -1]) k.rotY(side > 0 ? 0 : Math.PI, () => {
    for (const z of BAYS) curtains(k, z, 40 + z * 3 + side * 17);
    for (const z of PIERS) if (Math.abs(z) < 8) sconce(k, z, z + side);
  });
  LAMP_Z.forEach((z, i) => lantern(k, z, ANIM.lantern + i, i));
  // ---- seats
  const rw = TR.x1 - TR.x0, lw = TL.x1 - TL.x0;
  for (const z of BAYS) {
    for (const d of [-1, 1]) {
      const v = R.range(0.94, 1.05); const tint = [v, v * R.range(0.98, 1.02), v];
      k.put((TR.x0 + TR.x1) / 2, 0, z + d * 0.425, d < 0 ? 0 : Math.PI, () => seat(k, rw - 0.06, { seed: (z + 20) * 7 + d, tint, ends: [d < 0 ? -1 : 1], lace: R() < 0.3 ? (R() < 0.5 ? 1 : 2) : 0 }));
      SEATS.push({ x: 0.98, z: z + d * 0.68, dir: -d, side: 1 }, { x: 0.60, z: z + d * 0.68, dir: -d, side: 1 });
      if (z !== 1) { k.put(-(TL.x0 + TL.x1) / 2, 0, z + d * 0.425, d < 0 ? 0 : Math.PI, () => seat(k, lw - 0.05, { seed: (z + 40) * 11 + d, tint, ends: [d < 0 ? 1 : -1], lace: R() < 0.35 ? 1 : 0 })); SEATS.push({ x: -1.08, z: z + d * 0.68, dir: -d, side: -1 }); }
    }
  }
  // ---- tables, each with its own small story
  const right = (z, fn, o) => k.at(0, 0, z, () => { table(k, TR.x0, TR.x1, 1, 500 + z * 13, o); fn((x, zz, ry, f) => k.put(x, TABLE_Y + 0.0032, zz, ry, f)); });
  const left = (z, fn, o) => k.at(0, 0, z, () => k.rotY(Math.PI, () => { table(k, TL.x0, TL.x1, -1, 900 + z * 17, o); fn((x, zz, ry, f) => k.put(x, TABLE_Y + 0.0032, zz, ry, f)); }));
  const cupset = (p, x, z, ry, o = {}) => p(x, z, ry, () => { P.saucer(k, o.pat); k.at(0, 0.0065, 0, () => P.cup(k, o)); k.at(0.052, 0.0135, -0.050, () => k.rotY(0.75, () => k.scale(0.68, 1, 0.68, () => P.spoon(k)))); if (o.steam) { const q = k.world(0, 0.065, 0); STEAM.push([q.x, q.y, q.z]); } });
  const chair = Math.PI;
  // R -7 : dinner for four, waiting
  right(-7, (p) => {
    p(0.93, 0, 0, () => 0); tableLamp(k, 1.30, 0.0, 1, { style: 0 });
    [[0.62, -0.20, 0], [1.05, -0.20, 0], [0.62, 0.20, chair], [1.05, 0.20, chair]].forEach(([x, z, r], i) => { p(x, z, r, () => { k.scale(0.86, 0.95, 0.86, () => placeSetting(k, { napkin: 1, seed: i + 3 })); }); });
    for (const [x, z] of [[0.805, -0.085], [0.86, 0.085], [1.20, -0.105], [0.475, 0.07]]) p(x, z, 0, () => P.wineGlass(k, null)); p(0.835, 0.0, 0, () => P.vase(k, 8, 0));
  });
  // R -5 : the reader. open book, steaming tea, spectacles
  right(-5, (p) => {
    tableLamp(k, 1.27, 0.03, 2, { style: 1, tint: [1, 0.60, 0.28] });
    p(0.93, -0.135, 0.14 + Math.PI, () => P.book(k, 1)); cupset(p, 0.66, -0.125, 2.6, { steam: true, fill: [0.62, 0.22, 0.05] }); p(0.72, 0.085, 0.5, () => P.teapot(k)); p(0.545, 0.03, 0, () => P.creamer(k)); p(0.60, 0.185, 0, () => P.sugar(k)); p(1.10, 0.055, 2.5, () => P.spectacles(k));
    p(0.98, 0.215, 0.35, () => { P.closedBook(k, 0.12, 0.175, 0.026, [0.10, 0.20, 0.16]); k.at(0.004, 0.026, 0.004, () => k.rotY(0.22, () => P.closedBook(k, 0.108, 0.16, 0.020, [0.42, 0.13, 0.07]))); }); cupset(p, 1.16, 0.235, 0.4, { fill: null });
  });
  // R -3 : chess, half finished
  right(-3, (p) => {
    tableLamp(k, 1.31, 0.10, 3, { style: 0, tint: [1, 0.63, 0.33] }); candle(k, 1.30, -0.16, 0.075, 5);
    p(0.86, 0, Math.PI / 2 * 0 + 0.05, () => P.chess(k)); p(0.545, -0.175, 0, () => P.tumbler(k, [0.75, 0.32, 0.06])); p(1.14, 0.215, 0, () => P.tumbler(k, [0.75, 0.32, 0.06])); p(1.10, -0.225, 0.4, () => P.watch(k)); p(0.545, 0.17, 0, () => P.decanter(k, [0.72, 0.28, 0.05]));
  });
  // R -1 : letters by candlelight
  right(-1, (p) => {
    candle(k, 1.05, 0.13, 0.12, 9); candle(k, 1.17, 0.18, 0.085, 10); tableLamp(k, 1.32, -0.04, 4, { style: 1, tint: [1, 0.58, 0.27], power: 0.46 });
    p(0.80, -0.10, Math.PI + 0.12, () => P.paper(k, 'letter1', 0.15, 0.21, 3)); p(0.60, 0.10, 0.5, () => P.paper(k, 'letter2', 0.15, 0.21, 4)); p(0.635, 0.125, 0.95, () => k.at(0, 0.0075, 0, () => P.paper(k, 'letter3', 0.15, 0.21, 5))); p(1.02, -0.175, Math.PI - 0.35, () => P.paper(k, 'envelope', 0.155, 0.10, 6, 0.003)); p(1.02, -0.175, 0, () => k.at(0, 0.004, 0.01, () => P.seal(k)));
    p(0.955, 0.02, 0, () => P.inkwell(k)); p(0.74, -0.035, 2.75, () => k.at(0, 0.004, 0, () => P.quill(k))); cupset(p, 0.545, -0.20, 1.0, { fill: [0.20, 0.07, 0.025], steam: true, pat: 0.35 }); p(0.86, 0.24, 0.8, () => { for (let i = 0; i < 3; i++) k.at(0.003 * i, i * 0.0042, 0.002 * i, () => k.rotY(i * 0.09, () => P.paper(k, 'envelope', 0.15, 0.095, i + 20, 0.0015))); k.at(0, 0.0165, 0, () => { }); });
  });
  // R 1 : navigator's table. star chart, telescope, compass
  right(1, (p) => {
    tableLamp(k, 1.31, 0.02, 6, { style: 0, tint: [1, 0.61, 0.30] });
    p(0.86, 0.0, Math.PI - 0.06, () => P.paper(k, 'starmap', 0.50, 0.43, 11, 0.012)); p(0.70, 0.10, 0.5, () => k.at(0, 0.004, 0, () => P.telescope(k))); p(1.03, -0.135, 0.3, () => k.at(0, 0.004, 0, () => P.compass(k))); p(0.62, -0.175, 0, () => k.at(0, 0.003, 0, () => P.watch(k))); p(1.12, 0.215, 0.2, () => P.closedBook(k, 0.13, 0.19, 0.034, [0.12, 0.10, 0.28])); cupset(p, 0.50, -0.03, 0.2, { steam: true, fill: [0.55, 0.19, 0.04] }); p(0.93, 0.155, 0.35, () => k.at(0, 0.005, 0, () => P.pencil(k, [0.08, 0.10, 0.28])));
  });
  // R 3 : a child's table
  right(3, (p) => {
    tableLamp(k, 1.30, -0.12, 7, { style: 1, tint: [1, 0.64, 0.34] });
    p(0.74, 0.02, -0.35, () => P.toyTrain(k)); p(1.04, 0.15, Math.PI * 0.85, () => P.bear(k)); p(0.92, -0.17, Math.PI + 0.2, () => P.paper(k, 'drawing', 0.21, 0.155, 5, 0.004)); [[1.06, -0.09, 0.4, [0.7, 0.05, 0.05]], [1.10, -0.13, 1.3, [0.05, 0.12, 0.45]], [0.74, -0.24, 0.1, [0.65, 0.42, 0.05]], [1.10, -0.23, 2.4, [0.05, 0.30, 0.12]]].forEach(([x, z, r, t]) => p(x, z, r, () => P.pencil(k, t))); cupset(p, 0.55, -0.16, 2.0, { fill: [0.30, 0.13, 0.06], steam: true, pat: 0.6 }); p(0.60, 0.19, 0, () => P.cake(k)); p(0.80, 0.22, 0, () => P.baubles(k)); p(1.20, 0.08, 0, () => P.tumbler(k, null));
  });
  // R 5 : dessert, coffee and fruit
  right(5, (p) => {
    tableLamp(k, 1.31, 0.05, 8, { style: 0, tint: [1, 0.60, 0.29] }); candle(k, 0.99, -0.02, 0.06, 15);
    p(0.86, 0.02, 0.4, () => P.fruit(k, 3)); p(0.62, -0.19, 0.4, () => P.cake(k)); p(0.62, 0.19, 2.8, () => P.cake(k)); cupset(p, 1.10, -0.20, 2.4, { fill: [0.12, 0.045, 0.02], steam: true, pat: 0.35 }); cupset(p, 1.13, 0.215, 0.6, { fill: [0.12, 0.045, 0.02], pat: 0.35 }); p(0.86, -0.22, 1.7, () => P.fork(k, 0.16)); p(0.86, 0.225, 1.5, () => P.fork(k, 0.16)); p(0.475, 0.0, 0, () => P.wineGlass(k, [0.75, 0.42, 0.10], 0.86)); p(1.16, 0.045, 0, () => P.creamer(k));
  });
  // R 7 : two people have just left dinner
  right(7, (p) => {
    tableLamp(k, 1.29, -0.03, 9, { style: 1, tint: [1, 0.59, 0.27] }); p(1.06, 0.03, 0.2, () => P.bottle(k)); p(0.88, 0.02, 0, () => P.vase(k, 21, 1));
    p(0.80, -0.20, 0, () => placeSetting(k, { starter: false, pat: 0.35 })); p(0.80, 0.20, chair, () => placeSetting(k, { starter: false, pat: 0.35 })); p(0.66, 0.045, 0.3, () => P.wineGlass(k, [0.32, 0.015, 0.03])); p(1.03, -0.13, 0, () => P.wineGlass(k, [0.32, 0.015, 0.03])); p(0.56, -0.10, 0.9, () => P.napkinFlat(k, 3)); p(1.10, 0.215, -0.3, () => P.paper(k, 'menu', 0.10, 0.16, 5, 0.002)); candle(k, 0.545, 0.17, 0.10, 18);
  });
  // LEFT (two-seat) tables. local frame is rotated by pi, aisle edge at x=0.70
  left(-7, (p) => { tableLamp(k, 1.33, 0.0, 11, { h: 0.27, r: 0.078, style: 1 }); cupset(p, 0.88, -0.15, 0.6, { steam: true, pat: 0.35, fill: [0.6, 0.21, 0.05] }); cupset(p, 1.02, 0.17, 2.5, { pat: 0.35, fill: null }); p(1.10, -0.02, 0.8, () => P.sugar(k)); p(0.90, 0.05, 0.2, () => P.paper(k, 'ticket', 0.09, 0.05, 3, 0.002)); p(0.925, 0.065, 0.55, () => k.at(0, 0.0035, 0, () => P.paper(k, 'ticket', 0.09, 0.05, 4, 0.003))); });
  left(-5, (p) => { tableLamp(k, 1.32, 0.05, 12, { h: 0.28, r: 0.080 }); p(1.02, 0.0, 0.1, () => P.cards(k, 4)); p(0.80, -0.19, 0, () => P.wineGlass(k, [0.72, 0.40, 0.10], 0.9)); p(1.20, 0.21, 0, () => P.wineGlass(k, [0.72, 0.40, 0.10], 0.9)); candle(k, 1.20, -0.18, 0.07, 22); });
  left(-3, (p) => { tableLamp(k, 1.34, -0.05, 13, { h: 0.27, r: 0.078, style: 1 }); p(1.00, -0.19, 0, () => k.scale(0.86, 0.95, 0.86, () => placeSetting(k, { napkin: 2, seed: 8 }))); p(1.00, 0.19, chair, () => k.scale(0.86, 0.95, 0.86, () => placeSetting(k, { napkin: 2, seed: 9 }))); p(1.17, 0.03, 0, () => P.vase(k, 33, 1)); p(0.80, -0.055, 0, () => P.wineGlass(k, null)); p(0.82, 0.06, 0, () => P.wineGlass(k, null)); candle(k, 0.98, 0.0, 0.10, 23); });
  left(-1, (p) => { tableLamp(k, 1.33, 0.02, 14, { h: 0.28, r: 0.080 }); p(1.02, -0.14, Math.PI + 0.3, () => P.closedBook(k, 0.12, 0.18, 0.030, [0.40, 0.08, 0.07])); p(1.02, -0.14, 0.4, () => k.at(0, 0.030, 0, () => P.spectacles(k))); cupset(p, 0.86, 0.10, 1.4, { steam: true, fill: [0.6, 0.22, 0.05] }); p(1.13, 0.19, 0, () => P.cake(k)); });
  // left bay 1 : sideboard with samovar and orrery
  k.at(0, 0, 1, () => k.rotY(Math.PI, () => sideboard(k)));
  left(3, (p) => { tableLamp(k, 1.33, 0.0, 15, { h: 0.28, r: 0.080, style: 1 }); p(0.98, -0.02, 0, () => P.vase(k, 41, 2)); cupset(p, 0.86, -0.19, 0.4, { fill: [0.12, 0.045, 0.02], pat: 0.1, steam: true }); p(1.09, 0.185, 0.3, () => P.paper(k, 'letter3', 0.14, 0.20, 9)); p(1.04, 0.205, 1.1, () => k.at(0, 0.006, 0, () => P.pencil(k, [0.1, 0.1, 0.12]))); });
  left(5, (p) => { tableLamp(k, 1.32, 0.04, 16, { h: 0.27, r: 0.078 }); p(1.02, -0.18, 0.15, () => P.book(k, 4, [0.06, 0.16, 0.24])); p(0.83, 0.14, 0, () => P.tumbler(k, [0.7, 0.30, 0.05])); p(1.10, 0.16, 0.5, () => P.closedBook(k, 0.115, 0.17, 0.022, [0.20, 0.10, 0.24])); });
  left(7, (p) => { tableLamp(k, 1.33, -0.02, 17, { h: 0.28, r: 0.080, style: 1 }); p(1.0, -0.20, 0, () => k.scale(0.8, 0.95, 0.8, () => placeSetting(k, { starter: false, napkin: 1, seed: 14, pat: 0.6 }))); p(1.0, 0.20, chair, () => k.scale(0.8, 0.95, 0.8, () => placeSetting(k, { starter: false, napkin: 1, seed: 15, pat: 0.6 }))); p(0.82, 0.0, 0, () => P.wineGlass(k, null)); p(1.15, 0.05, 0, () => P.wineGlass(k, null)); candle(k, 0.98, 0.0, 0.085, 25); });
  // ---- luggage above
  const y = 2.080; const rackPut = (side, z, dz, fn) => k.put(side * (HW - 0.148), y, z + dz, side > 0 ? -Math.PI / 2 : Math.PI / 2, fn);
  rackPut(1, -5, 0.15, () => k.scale(1, 0.62, 0.9, () => P.suitcase(k, 0.50, 0.19, 0.22, [0.42, 0.17, 0.07]))); rackPut(1, -3, -0.35, () => P.hatbox(k, 0.112, 0.105, [0.10, 0.17, 0.15])); rackPut(1, -3, 0.16, () => k.scale(1, 0.6, 0.9, () => P.suitcase(k, 0.40, 0.17, 0.20, [0.46, 0.09, 0.07], 4))); rackPut(1, 1, 0.2, () => k.scale(1, 0.6, 0.9, () => P.suitcase(k, 0.44, 0.18, 0.21, [0.20, 0.22, 0.12]))); rackPut(1, 5, -0.2, () => { k.scale(1, 0.55, 0.9, () => P.suitcase(k, 0.48, 0.18, 0.22, [0.34, 0.12, 0.06])); }); rackPut(1, 5, 0.38, () => P.hatbox(k, 0.105, 0.095, [0.42, 0.10, 0.10]));
  rackPut(-1, -7, 0.1, () => k.scale(1, 0.58, 0.9, () => P.suitcase(k, 0.46, 0.18, 0.21, [0.30, 0.14, 0.07]))); rackPut(-1, -1, -0.3, () => P.hatbox(k, 0.110, 0.10, [0.16, 0.12, 0.24])); rackPut(-1, 3, 0.1, () => k.scale(1, 0.6, 0.9, () => P.suitcase(k, 0.50, 0.18, 0.21, [0.45, 0.20, 0.08]))); rackPut(-1, 5, 0.22, () => k.scale(1, 0.52, 0.9, () => P.suitcase(k, 0.42, 0.17, 0.20, [0.10, 0.19, 0.34], 7))); rackPut(-1, 5, -0.28, () => P.hatbox(k, 0.098, 0.088, [0.50, 0.36, 0.20]));
  // a wool throw over one seat arm & a forgotten glove on a cushion
  k.put(0.78, 0.475, -5.68, 0.3, () => k.scale(1.1, 1, 0.75, () => P.scarf(k, [0.55, 0.42, 0.26], 12)));
  return k;
}

export function sideboard(k) {
  const d = 0.36, x = HW - d / 2 - 0.004, w = 1.50, h = 0.80;
  k.at(x, 0.05, 0, () => k.box('wood', d - 0.03, 0.10, w - 0.04, 0.01, { dens: 70, tint: [0.7, 0.66, 0.66] }));
  k.at(x, 0.43, 0, () => k.box('wood', d, 0.66, w, 0.012, { dens: 80, axis: 2, nl: 6 }));
  k.at(x - 0.008, h - 0.02, 0, () => k.box('marbletop', d + 0.03, 0.028, w + 0.04, 0.009, { dens: 170, axis: 2, nl: 6 }));
  const fx = HW - d - 0.004; const W = (z, y, q) => [fx - q, y, z];
  for (let i = 0; i < 3; i++) { const a = -w / 2 + 0.04 + i * (w - 0.08) / 3, b = a + (w - 0.08) / 3 - 0.02; frame(k, 'wood', notchRing(a + 0.02, b, 0.16, 0.70, 0.045), [[-0.004, 0], [-0.002, 0.012], [0.006, 0.016], [0.013, 0.016], [0.018, 0.009], [0.027, 0.007], [0.032, 0]], W, { toward: [-1, 0, 0], dens: 110, tint: [1.12, 1, 0.95] }); frame(k, 'brass', notchRing(a + 0.05, b - 0.03, 0.19, 0.67, 0.035), [[-0.002, 0], [0, 0.002], [0.002, 0]], W, { toward: [-1, 0, 0], dens: 110 });
    k.grid('inlay', 5, 5, (u, v) => W(mix(a + 0.06, b - 0.04, u), mix(0.20, 0.66, v), 0.002), { toward: [-1, 0, 0], dens: 90, uv: (u, v) => [0.25 + u * 0.25, v * 0.27] }); k.at(fx - 0.004, 0.44, b - 0.012, () => k.rotZ(Math.PI / 2, () => k.lathe('brass', turned([[0.013, 0], [0.013, 0.003], [0.005, 0.006], [0.005, 0.014], [0.012, 0.02], [0.010, 0.027], [0, 0.029]], 0.001), 20, { dens: 200 }))); }
  // brass gallery rail
  const ry = h + 0.065; k.tube('brass', spline([[HW - 0.02, ry, -w / 2 + 0.01], [fx + 0.02, ry, -w / 2 + 0.01], [fx + 0.005, ry, -w / 2 + 0.03], [fx + 0.005, ry, -w / 4], [fx + 0.005, ry, 0], [fx + 0.005, ry, w / 4], [fx + 0.005, ry, w / 2 - 0.03], [fx + 0.02, ry, w / 2 - 0.01], [HW - 0.02, ry, w / 2 - 0.01]], 60), 0.0052, 8, { dens: 150 });
  for (let i = 0; i <= 10; i++) k.at(fx + 0.005, h - 0.007, mix(-w / 2 + 0.03, w / 2 - 0.03, i / 10), () => k.lathe('brass', [[0.0075, 0], [0.004, 0.006], [0.003, 0.02], [0.0062, 0.034], [0.003, 0.05], [0.0055, 0.066], [0, 0.071]], 12, { dens: 170 }));
  const top = (xx, z, ry2, f) => k.put(xx, h - 0.0058, z, ry2, f); const cx = HW - 0.17;
  top(cx - 0.01, -0.30, -Math.PI / 2, () => P.samovar(k)); top(cx, 0.28, 0.4, () => { const p = k.world(0, 0, 0); ORRERY.x = p.x; ORRERY.y = p.y; ORRERY.z = p.z; P.orrery(k, ANIM.orrery); });
  top(cx - 0.03, -0.56, 0, () => { k.lathe('silver', turned([[0, 0.002], [0.115, 0], [0.13, 0.006], [0.133, 0.010], [0.125, 0.009], [0.112, 0.005], [0, 0.005]], 0.001), 56, { dens: 170 }); });
  [[-0.05, 0.02, 0.4], [0.055, 0.035, 2.0], [0.005, -0.06, 3.9]].forEach(([a, b, r]) => top(cx - 0.03 + a, -0.56 + b, r, () => k.at(0, 0.006, 0, () => P.cup(k, { fill: null, pat: 0.35 })))); top(cx + 0.09, 0.02, 0, () => P.decanter(k, [0.5, 0.05, 0.03])); top(cx + 0.06, 0.64, 0, () => P.bottle(k)); top(cx - 0.05, 0.60, 0, () => P.tumbler(k, null));
  top(cx - 0.06, -0.03, 0.5, () => k.scale(0.9, 0.9, 0.9, () => P.vase(k, 52, 3)));
  candle(k, cx - 0.11, -0.08, 0.09, 31, { y: h - 0.0058 });
}
