// Thánh Gióng — single source of truth: music grid, shots, events, on-screen text
export const BPM = 84, B = 60 / BPM, BAR = 4 * B;
export const bar = (n, beat = 1) => ((n - 1) * 4 + (beat - 1)) * B;   // bar 1 beat 1 = 0 s
export const DUR = bar(38);                                             // 105.71 s

export const SHOTS = [
  { id: 'field', a: 0, b: bar(5) },
  { id: 'house', a: bar(5), b: bar(9) },
  { id: 'yard', a: bar(9), b: bar(15) },
  { id: 'village', a: bar(15), b: bar(19) },
  { id: 'square', a: bar(19), b: bar(23) },
  { id: 'charge', a: bar(23), b: bar(26) },
  { id: 'bamboo', a: bar(26), b: bar(29) },
  { id: 'summit', a: bar(29), b: bar(33) },
  { id: 'fieldEnd', a: bar(33), b: DUR },
];

export const T = {
  step: bar(3),                                   // the old woman steps into the footprint
  gong: bar(9),                                   // the envoy's gong (first loud sound after the silence)
  envoyWalk: [bar(9) + .4, bar(10, 4)],           // gate → doorway
  sit: bar(11) - .5,                              // the boy sits up
  fire0: bar(15, 3), nFires: 13,                  // one cooking fire per beat
  grow: [bar(20), bar(20, 3), bar(21), bar(21, 3)],
  mount: bar(21, 4) + .1,
  boom: bar(22),                                  // the iron horse breathes fire
  snap: bar(26, 3),                               // the iron staff breaks → silence
  rip: bar(27),                                   // bamboo torn up
  swing: [bar(27, 3), bar(28), bar(28, 3)],
  armour: bar(30, 2),
  rise: bar(31, 3),
  title: bar(35),
};

export const CARDS = [
  { t: bar(5) + .15, n: 'I', name: 'The Silent Child' },
  { t: bar(15) + .15, n: 'II', name: 'Rice of the Village' },
  { t: bar(19) + .15, n: 'III', name: 'The Iron Horse' },
  { t: bar(29) + .15, n: 'IV', name: 'The Sky' },
];

// d = how long the line stays (subtitles: ≥ letters/15 + 1.5 s; dialogue: typing + the same hold)
export const VO = [
  { t: .8, d: 4.2, sub: 'Long ago, in the village of Phù Đổng,' },
  { t: bar(3) - .1, d: 5.0, sub: 'an old woman stepped into a giant’s footprint.' },
  { t: bar(5) + 3.1, d: 5.8, sub: 'She bore a son. At three, he could not speak, smile or walk.' },
  { t: bar(9) + .35, d: 5.0, dlg: 1, who: 'ENVOY', sub: 'Invaders come! The King seeks a hero!' },
  { t: bar(11), d: 4.2, dlg: 1, who: 'GIÓNG', sub: 'Mother, call the envoy in.' },
  { t: bar(12, 3), d: 5.4, dlg: 1, who: 'GIÓNG', sub: 'Bring me an iron horse, armour and staff.' },
  { t: bar(16), d: 3.8, sub: 'From that day he grew and grew.' },
  { t: bar(17) + .2, d: 4.2, sub: 'The whole village cooked to feed him.' },
  { t: bar(20) + .3, d: 4.1, sub: 'He stood up, and kept on rising.' },
  { t: bar(23) + 1.0, d: 4.0, sub: 'Fire poured from the iron horse.' },
  { t: bar(27) + .3, d: 4.5, sub: 'His staff broke. He tore up the bamboo.' },
  { t: bar(30) + .2, d: 4.2, sub: 'At Sóc Sơn, he laid down his armour,' },
  { t: bar(32) - .3, d: 3.0, sub: 'and rode into the sky.' },
  { t: bar(33) + .5, d: 5.2, sub: 'Hoofprints became ponds; scorched bamboo turned gold.' },
];

export const shotAt = t => SHOTS.find(s => t >= s.a && t < s.b) || SHOTS[SHOTS.length - 1];
