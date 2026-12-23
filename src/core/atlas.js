// uv rects inside the hand-drawn print atlas: [u0,v0,u1,v1]
export const ATLAS = {
  painting: [0, 0, 0.4, 0.25], painting2: [0, 0.25, 0.4, 0.5], clock: [0, 0.75, 0.25, 1], watch: [0.25, 0.875, 0.375, 1], chess: [0, 0.5, 0.25, 0.75],
  bookL: [0.4, 0, 0.6, 0.28], bookR: [0.6, 0, 0.8, 0.28], letter1: [0.8, 0, 1, 0.28], letter2: [0.4, 0.28, 0.6, 0.56], letter3: [0.6, 0.28, 0.8, 0.56],
  envelope: [0.8, 0.28, 1, 0.42], menu: [0.8, 0.42, 0.93, 0.64], starmap: [0.4, 0.56, 0.75, 0.86], drawing: [0.75, 0.64, 1, 0.86],
  card0: [0.40, 0.88, 0.48, 1], card1: [0.48, 0.88, 0.56, 1], card2: [0.56, 0.88, 0.64, 1], card3: [0.64, 0.88, 0.72, 1], cardB: [0.72, 0.88, 0.80, 1], label: [0.80, 0.88, 0.9, 1], ticket: [0.25, 0.75, 0.4, 0.83], compass: [0.9, 0.88, 1.0, 1.0],
  spine: [0.25, 0.5, 0.4, 0.75], blank: [0.93, 0.42, 1, 0.64],
};
export const sub = (name, pad = 0.002) => { const [a, b, c, d] = ATLAS[name]; return (u, v) => [a + pad + (c - a - 2 * pad) * u, b + pad + (d - b - 2 * pad) * v]; };
