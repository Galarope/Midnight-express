// Traditional and public-domain carols. Notes are pitch:beats, chords are one group per bar (name:beats when a bar is shared).
// A melody starts `pickup` beats before its first bar and leaves that much room at the end, so verses join up.
const lines = (...l) => l.join(' ');
const NOEL = 'E4:.5 D4:.5 C4:1.5 D4:.5 E4:.5 F4:.5 G4:2 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:2 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:1 A4:1 B4:1 C5:1 G4:1 F4:1 E4:2';
const TREE = 'C4:.5 F4:.75 F4:.25 F4:1.5 G4:.5 A4:.75 A4:.25 A4:1.5 A4:.5 G4:.5 A4:.5 Bb4:1 E4:1 G4:1 F4:1.5';
const GREEN = 'D5:2 B4:1 G4:1.5 A4:.5 B4:1', GREEN_END = 'C5:1.5 B4:.5 A4:1 G#4:1.5 F#4:.5 G#4:1', GREEN_HALF = 'C5:2 A4:1 A4:1.5 G#4:.5 A4:1 B4:2 G#4:1';
const REST = 'E4:1 E4:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 E4:1 F#4:1 G4:1 A4:1 B4:3';
export const CAROLS = [
  { name: 'Silent Night', bpm: 60, meter: 3, pickup: 0, tr: -2,
    melody: lines('G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3', 'A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3', 'D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1 G4:1 E4:1 G4:1.5 F4:.5 D4:1 C4:6'),
    chords: 'Cadd9 | C | Cadd9 | C | G | G7 | C | Cadd9 | F | F | Cadd9 | C | Fadd9 | F | C | Am | G | G7 | C | Am | C | G7 | Cadd9 | C' },
  { name: 'In the Bleak Midwinter', bpm: 63, meter: 4, pickup: 0, tr: 0,
    melody: lines('A4:1.5 Bb4:.5 C5:1 A4:1 G4:2 F4:2 G4:1.5 A4:.5 G4:1 D4:1 G4:4', 'A4:1.5 Bb4:.5 C5:1 A4:1 G4:2 F4:2 G4:1.5 A4:.5 G4:1.5 F4:.5 F4:4', 'Bb4:1.5 A4:.5 Bb4:1 C5:1 D5:1 D5:1 A4:2 C5:2 A4:2 G4:4', 'A4:1.5 Bb4:.5 C5:1 A4:1 G4:2 F4:2 G4:1.5 A4:.5 G4:1.5 F4:.5 F4:4'),
    chords: 'F | C:2 Dm:2 | Gm | C | F | C:2 Dm:2 | Gm:2 C7:2 | Fadd9 | Bb | Bb:2 Dm:2 | F | C7 | F | C:2 Dm:2 | Gm:2 C7:2 | Fadd9' },
  { name: 'What Child Is This', bpm: 76, meter: 3, pickup: 1, tr: -2,
    melody: lines('A4:1 C5:2 D5:1 E5:1.5 F5:.5 E5:1', GREEN, GREEN_HALF, 'E4:2', 'A4:1 C5:2 D5:1 E5:1.5 F5:.5 E5:1', GREEN, GREEN_END, 'A4:6', 'G5:3 G5:1.5 F#5:.5 E5:1', GREEN, GREEN_HALF, 'E4:3', 'G5:3 G5:1.5 F#5:.5 E5:1', GREEN, GREEN_END, 'A4:5'),
    chords: 'Am | Am | G | G | Am | Am | E | E | Am | Am | G | G | Am | E | Am | Am | C | C | G | G | Am | Am | E | E | C | C | G | G | Am | E | Am | Am' },
  { name: 'The First Noel', bpm: 69, meter: 3, pickup: 1, tr: 3,
    melody: lines(NOEL, NOEL, 'E4:.5 D4:.5 C4:1.5 D4:.5 E4:.5 F4:.5 G4:2 C5:.5 B4:.5 A4:2 A4:1 G4:3 C5:1 B4:1 A4:1 G4:1 A4:1 B4:1 C5:1 G4:1 F4:1 E4:2'),
    chords: 'C | Em | F | C | F | C:1 G:2 | C:2 G7:1 | Cadd9 | C | Em | F | C | F | C:1 G:2 | C:2 G7:1 | Cadd9 | C | C | F | C | Am | C:1 G:2 | C:2 G7:1 | Cadd9' },
  { name: 'O Tannenbaum', bpm: 60, meter: 3, pickup: .5, tr: 0,
    melody: lines(TREE, TREE, 'C5:.5 C5:.5 A4:.5 D5:1.5 C5:.5 C5:.5 Bb4:.5 Bb4:1.5 Bb4:.5 Bb4:.5 G4:.5 C5:1.5 Bb4:.5 Bb4:.5 A4:.5 A4:1.5', TREE),
    chords: 'F | Fadd9 | Gm:2 C7:1 | C7:1 F:2 | F | Dm | Gm:2 C7:1 | C7:1 F:2 | F | Gm | C7 | F | F | Dm | Gm:2 C7:1 | C7:1 F:2' },
  { name: 'God Rest Ye Merry', bpm: 72, meter: 4, pickup: 1, tr: -2,
    melody: lines(REST, REST, 'B4:1 C5:1 A4:1 B4:1 C5:1 D5:1 E5:1 B4:1 A4:1 G4:1 E4:1 F#4:1 G4:1 A4:2 G4:1 A4:1', 'B4:2 C5:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:2 G4:.5 F#4:.5 E4:1 A4:2 G4:1 A4:1 B4:1 C5:1 D5:1 E5:1 B4:1 A4:1 G4:1 F#4:1 E4:3'),
    chords: 'Em | Em:2 C:1 D:1 | C:2 Am:2 | B7 | Em | Em:2 C:1 D:1 | C:2 Am:2 | B7 | Am | G:2 Em:2 | C:2 D:1 Em:1 | D | G | Em:2 C:1 B7:1 | Em | D | G:3 C:1 | Em:2 Am:1 B7:1 | Em' },
];
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, ACC = { '#': 1, b: -1 };
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], add9: [0, 4, 7, 14] };
export function parse(c) {
  let b = -c.pickup; const notes = c.melody.split(' ').map((w) => { const [, n, a, o, d] = w.match(/^([A-G])([#b]?)(\d):([\d.]+)$/); const e = { b, d: +d, m: 12 * (+o + 1) + PC[n] + (ACC[a] || 0) + c.tr }; b += e.d; return e; });
  const bars = c.chords.split('|'), chords = []; bars.forEach((g, i) => { let at = i * c.meter; for (const w of g.trim().split(' ')) { const [, n, a, q, d] = w.match(/^([A-G])([#b]?)(m|7|add9)?(?::([\d.]+))?$/); const e = { b: at, d: +(d || c.meter), root: (PC[n] + (ACC[a] || 0) + c.tr + 24) % 12, iv: QUAL[q || ''] }; chords.push(e); at += e.d; } if (at !== (i + 1) * c.meter) throw new Error(`${c.name}: bar ${i + 1} is ${at - i * c.meter} beats`); });
  const beats = bars.length * c.meter; if (Math.abs(b + c.pickup - beats) > 1e-6) throw new Error(`${c.name}: melody ${b + c.pickup} beats, chords ${beats}`);
  return { ...c, notes, chords, beats };
}
