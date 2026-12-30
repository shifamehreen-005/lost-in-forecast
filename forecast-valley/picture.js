// The one rulebook for every forecast picture. The Simple view and the 3D view both draw from here,
// so they can never show different numbers. test_picture.mjs checks it.
export const DRIER = 0, WETTER = 1, USUAL = 2;
/** The lessons, in order. A report's own lessons stop before the last one. */
export const LESSON = { report: 0, usual: 1, chance: 2, groups: 3, mistakes: 4, examples: 5 };
export const FORECAST_WET = 3; // "30% chance of more rain than the median" = 3 seasons in 10

/** The forecast on screen. counts are [drier, usual, wetter] seasons out of n. three = the report uses three groups. */
export const F = { shares: [70, 0, 30], counts: [7, 0, 3], n: 10, three: false, expects: 'drier' };
/** A chance read off a map comes with our summary of the map, not the report's words. */
export const fromMap = (quote) => (quote || '').startsWith('On the map:');
/** How likely it is. A map's three numbers are shown together, so "usual or more" never looks surer than "more". */
export const chanceWords = () => (!F.chance ? '' : fromMap(F.chanceFrom) ? F.chanceFrom.replace(/^On the map: above normal (\d+%), normal (\d+%), below normal (\d+%)\.?$/, 'The map gives wetter $1, usual $2 and drier $3.') : /%/.test(F.chance) ? `The report gives this a chance of ${F.chance}.` : `The report says “${F.chance}”.`);
export const setForecast = (f) => Object.assign(F, f);
export const kinds = () => (!F.counts ? [] : [...Array(F.counts[0]).fill(DRIER), ...Array(F.counts[1]).fill(USUAL), ...Array(F.counts[2]).fill(WETTER)]);
export const NAMES = ['drier', 'usual', 'wetter'];
/** "13 wetter, 5 usual, 2 drier": the biggest group first. */
export const inWords = () => (F.counts || []).map((c, i) => [c, NAMES[i]]).filter(([c]) => c).sort((a, b) => b[0] - a[0]).map(([c, k]) => `${c} ${k}`).join(', ');

// Made-up rain for 11 past seasons, mixed up. 6 is the middle one.
export const RAIN = [6, 2, 9, 4, 11, 1, 7, 3, 10, 5, 8];
export const MEDIAN = [...RAIN].sort((a, b) => a - b)[5];

export const GROUPS = [
  { name: 'Leaning drier', share: [50, 33, 17], plots: [6, 4, 2] },
  { name: 'Not leaning', share: [33, 33, 33], plots: [4, 4, 4] },
  { name: 'Leaning wetter', share: [17, 33, 50], plots: [2, 4, 6] }
];

/** Ten seasons, one for every 10% of chance. */
export const seasons = (wet) => Array.from({ length: 10 }, (_, i) => (i >= 10 - wet ? WETTER : DRIER));
/** Live one season: each of the ten is equally likely. */
export const pickSeason = (roll = Math.random()) => Math.floor(roll * 10);

const spread = (i, n, gap) => (i - (n - 1) / 2) * gap;
const plotAll = (list) => (list.length <= 10 ? tenPlots(list) : list.map((kind, i) => ({ x: spread(i % 10, 10, 0.77), z: i < 10 ? -0.85 : 1.05, kind, size: 0.62 })));
const THIRDS = RAIN.filter((v) => v <= 9); // nine seasons split evenly into three
const tenPlots = (kinds, gap = 1.45, back = -1.45, front = 1.3) => kinds.map((kind, i) => ({ x: spread(i % 5, 5, gap), z: i < 5 ? back : front, kind, size: 1 }));

/** What to draw for a lesson: towers, plots and labels. Positions are in 3D metres; 2D scales them. */
export function layout(s) {
  const out = { towers: null, plots: [], pick: null, labels: {} };
  const towers = (sort, tone) => {
    out.towers = RAIN.map((v, i) => ({ v, x: spread(sort ? v - 1 : i, 11, 0.62), tone: sort < 2 ? 'blue' : v === MEDIAN ? 'gold' : tone && v < MEDIAN ? 'pale' : 'blue' }));
    out.labels = sort ? { b: { text: 'Driest', tower: RAIN.indexOf(1) }, c: { text: 'Wettest', tower: RAIN.indexOf(11) } } : { b: { text: '2016', tower: 0 }, c: { text: '2026', tower: 10 } };
    if (sort > 1) out.labels.a = { text: 'Median', tower: RAIN.indexOf(MEDIAN) };
  };
  if (F.three) return threeGroups(s, out);
  if (s.lesson === LESSON.report) {
    if (s.part === 1) { towers(2, true); out.labels.b.text = 'Less rain'; out.labels.c.text = 'More rain'; }
    else if (s.part === 2) { out.plots = [-2.4, 0, 2.4].map((x) => ({ x, z: 0.3, kind: USUAL, size: 1.5 })); out.labels = { a: { text: 'April', plot: 1 }, b: { text: 'March', plot: 0 }, c: { text: 'May', plot: 2 } }; }
    else if (s.part === 3) { out.plots = [{ x: 0, z: 0.3, kind: USUAL, size: 1.5 }]; out.labels = { a: { text: 'How much rain?', x: 0, y: 2.7 }, b: { text: 'Where?', x: -2.4, y: 1.5 }, c: { text: 'Which days?', x: 2.4, y: 1.5 } }; }
    else out.plots = tenPlots(seasons(FORECAST_WET));
  }
  if (s.lesson === LESSON.usual) towers(s.sort);
  if (s.lesson === LESSON.chance) { out.plots = tenPlots(seasons(s.wet)); out.pick = s.last; if (s.last !== null) out.labels.a = { text: out.plots[s.last].kind === WETTER ? 'Wetter' : 'Drier', plot: s.last }; }
  if (s.lesson === LESSON.groups) {
    const n = GROUPS[s.group].plots, kinds = [DRIER, USUAL, WETTER];
    n.forEach((count, g) => { for (let j = 0; j < count; j++) out.plots.push({ x: (g - 1) * 2.7 + (j % 2 - 0.5) * 1.12, z: -1.35 + Math.floor(j / 2) * 1.45, kind: kinds[g], size: 0.92 }); });
    ['a', 'b', 'c'].forEach((k, g) => { out.labels[k] = { text: `${['Drier', 'Usual', 'Wetter'][g]}: ${n[g]} of 12`, x: (g - 1) * 2.7, y: 1.9, z: -1.35 }; });
  }
  if (s.lesson === LESSON.examples) out.plots = tenPlots(seasons(FORECAST_WET));
  if (s.lesson === LESSON.mistakes) {
    if (s.trap === 0) { out.towers = [{ v: 6, x: -0.9, tone: 'pale' }, { v: 6, x: 0.9, tone: 'blue', grow: 1.3 }]; out.labels = { b: { text: 'Usual rain', tower: 0 }, c: { text: '30% more', tower: 1 } }; }
    else if (s.trap === 1) { out.plots = tenPlots(seasons(3), 1.02, -0.4, 0.62); out.labels.a = { text: 'One season, ten farms', x: 0, y: 1.9, z: -0.4 }; }
    else out.plots = tenPlots(seasons(s.trap === 3 ? 0 : FORECAST_WET));
  }
  return out;
}
/** Tower height in metres: straight in proportion to its rain, so twice the rain is twice as tall. */
export const towerHeight = (t) => t.v * (t.grow || 1) * 0.25;

/** The first five lessons for a real report, drawn from its own numbers. */
function threeGroups(s, out) {
  const thirds = (sort) => {
    out.towers = THIRDS.map((v, i) => ({ v, x: spread(sort ? v - 1 : i, 9, 0.72), tone: sort < 2 ? 'blue' : v <= 3 ? 'pale' : v <= 6 ? 'gold' : 'blue' }));
    if (sort === 1) out.labels = { b: { text: 'Driest', tower: THIRDS.indexOf(1) }, c: { text: 'Wettest', tower: THIRDS.indexOf(9) } };
    if (sort > 1) out.labels = { b: { text: 'Below normal', tower: THIRDS.indexOf(2) }, a: { text: 'Normal', tower: THIRDS.indexOf(5) }, c: { text: 'Above normal', tower: THIRDS.indexOf(8) } };
  };
  if (s.lesson === LESSON.report) {
    if (s.part === 1) thirds(2);
    else if (s.part === 2) { out.plots = [{ x: 0, z: 0.3, kind: USUAL, size: 1.9 }]; out.labels.a = { text: 'One season, start to end', plot: 0 }; }
    else if (s.part === 3) { out.plots = [{ x: 0, z: 0.3, kind: USUAL, size: 1.5 }]; out.labels = { a: { text: 'How much rain?', x: 0, y: 2.7 }, b: { text: 'Your own hill?', x: -2.4, y: 1.5 }, c: { text: 'Which weeks?', x: 2.4, y: 1.5 } }; }
    else out.plots = plotAll(kinds());
  }
  if (s.lesson === LESSON.usual) thirds(s.sort);
  if (s.lesson === LESSON.chance) { out.plots = plotAll(kinds()); out.pick = s.last; if (s.last !== null) out.labels.a = { text: ['Drier', 'Wetter', 'Usual'][out.plots[s.last].kind], plot: s.last }; }
  if (s.lesson === LESSON.groups) {
    const shares = s.shares || F.shares; // heights are the percentages themselves
    out.towers = shares.map((v, i) => ({ v: v / 10, x: (i - 1) * 2.4, tone: ['pale', 'gold', 'blue'][i] }));
    ['b', 'a', 'c'].forEach((k, i) => { out.labels[k] = { text: `${['Drier', 'Usual', 'Wetter'][i]} ${shares[i]}%`, tower: i }; });
  }
  if (s.lesson === LESSON.mistakes) {
    const top = Math.max(...F.shares), i = F.shares.indexOf(top), kind = [DRIER, USUAL, WETTER][i];
    if (s.trap === 0) { out.towers = [{ v: 5, x: -0.9, tone: 'pale' }, { v: 5, x: 0.9, tone: 'blue', grow: i === 0 ? 1 - top / 100 : 1 + top / 100 }]; out.labels = { b: { text: 'Usual rain', tower: 0 }, c: { text: `${top}% ${i === 0 ? 'less' : 'more'}`, tower: 1 } }; }
    else if (s.trap === 1) { out.plots = plotAll(kinds()); out.labels.a = { text: `One season, ${F.n} farms`, x: 0, y: 1.9, z: -0.6 }; }
    else out.plots = plotAll(s.trap === 3 ? Array(F.n).fill(kind) : kinds());
  }
  return out;
}
