// The words for the lessons when a real report is loaded. The numbers come from the report itself.
import { F, NAMES, inWords, kinds } from './picture.js';

const top = () => Math.max(...(F.shares || [0])), at = () => (F.shares || [0]).indexOf(top());
const group = () => ['below normal', 'normal', 'above normal'][at()];
const Kind = ['Drier', 'Usual', 'Wetter'];
const example = 'The bar heights are examples, not real rain records.';
export const leanNote = ([d, n, w]) => { const s = [d, n, w], sorted = [...s].sort((a, b) => b - a); return sorted[0] - sorted[1] < 5 ? 'No group stands out. Say so, and do not guess.' : `${Kind[s.indexOf(sorted[0])]} has the biggest chance, so say that first. ${100 - sorted[0] > 0 ? 'The other groups can still happen.' : ''}`; };

/** What this report itself means by "normal". The example bars average 5, so 75% to 125% is bars 4, 5 and 6: the same middle group the picture shows. */
export function normalWords(said = '', past = 'past seasons') {
  const range = said.match(/(\d+)\s*%\s*(?:and|to|-|–)\s*(\d+)\s*%/), split = 'Below normal is less than that, and above normal is more.';
  if (range && +range[1] > 60 && +range[1] <= 80 && +range[2] >= 120 && +range[2] < 140) return { short: `This report calls rain normal when it is ${range[1]}% to ${range[2]}% of the long-term average.`, groups: split, truth: 'The rule comes from the report. In real years, the three groups may not be the same size. ' + example };
  if (/third|tercile/i.test(said)) return { short: `Compared with ${past}. Line them up by rain and split them into three equal groups. The middle group is “normal”.`, groups: THIRDS, truth: 'Exact: each group holds a third of the seasons. ' + example };
  if (said) return { short: `This report says: “${said}”`, groups: 'The middle group stands for “normal”. Use the report’s own words for the exact rule.', truth: 'This is a drawing of an idea, not the report’s exact rule. ' + example };
  return null;
}
const THIRDS = 'Three equal groups. “Below normal” is the driest third, “normal” is the middle third, and “above normal” is the wettest third.';

export function reportLessons(L, live, places, period = 'the season', said = '') {
  const months = period.replace(/\s*\d{4}.*$/, ''), past = months === period ? 'past seasons' : `past ${months} seasons`;
  const p = `${top()}%`, unsure = F.expects === 'unsure';
  const own = normalWords(said, past), usual = normalWords('thirds', past), unsaid = { short: `Most reports line up ${past} by rain and split them into three groups. The middle group is “normal”. This report does not say, so ask its writers if you are unsure.`, groups: 'Most reports use three equal groups: the driest third, the middle third and the wettest third.', truth: 'This is how most reports do it. This one does not say. ' + example };
  const normal = own || (F.counts ? usual : unsaid);
  const parts = [
    [`“${p}”`, `It is a chance for ${period}, not a change since last year. Picture ${F.n} seasons with this same forecast: ${inWords()}. It is not an amount of rain.`],
    ['“Normal”', normal.short],
    ['The season', `All the rain in ${period}, added together. It cannot tell you about one month or one week.`],
    ['What it leaves out', 'It does not say how much rain one farm will get, or which weeks will be wet. If a farmer asks, say “the forecast does not tell us that.”']
  ];
  const traps = !F.counts ? [] : [
    [`We will get ${p} ${at() === 0 ? 'less' : 'more'} rain`, 'Not this one. The percentage tells you how often, not how much.'],
    [`${p} of the farms will be ${NAMES[at()]}`, 'Not this one. It counts seasons, not farms.'],
    [`${F.counts[at()]} seasons in ${F.n} like this turn out ${NAMES[at()]}`, `Yes. The full picture is ${inWords()}.`],
    [`It will be ${at() === 1 ? 'a usual season' : NAMES[at()]}, for sure`, 'Not this one. Other kinds of season can still happen.']
  ];
  const zones = places.slice(0, 6), key = ['a sun means drier', 'two lines mean usual', 'a cloud means wetter'].join(', ');
  const all = [
    { title: 'Turn the report into a picture', text: 'Choose a piece of the report to see what it means.', buttons: () => parts.map((x, i) => [x[0], () => ({ part: i }), L.part === i]), note: () => parts[L.part][1], truth: () => (L.part === 0 ? `The counts come straight from the report's percentages. In the picture, ${key}.` : L.part === 1 ? normal.truth : 'This is a drawing of an idea. It has no numbers in it.') },
    { title: 'What “normal” means', text: `Each bar is all the rain from one of the ${past}. Taller means more rain.`, buttons: () => [['Line them up, short to tall', () => ({ sort: 1 }), L.sort === 1], ['Split them into three groups', () => ({ sort: 2 }), L.sort === 2], ['Mix them up again', () => ({ sort: 0 }), false]], note: () => ['They are all mixed up.', 'Driest on the left, wettest on the right.', own && normal.groups !== THIRDS ? `${normal.short} ${normal.groups}` : normal.groups][L.sort], truth: () => normal.truth },
    { title: `What ${p} means`, text: `Imagine ${period} could happen ${F.n} times. You only get to live one, and nobody knows which.`, buttons: () => [['Live one season', live, false]], note: () => (L.last === null ? `${inWords()}.` : `This time: ${['drier', 'wetter', 'usual'][kinds()[L.last]]}. So far you have lived ${L.dry} drier, ${L.same} usual and ${L.rain} wetter.`), truth: () => `Exact: each season has the same chance of being picked. In the picture, ${key}.` },
    { title: 'Compare the places in this report', text: 'Each bar is one chance, and together they make 100%. Look for the tallest.', buttons: () => zones.map((z, i) => [z.name, () => ({ group: i }), L.group === i]), note: () => { const z = zones[L.group] || zones[0]; return leanNote([z.below, z.normal, z.above]); }, truth: () => 'Exact: the height of each bar is the percentage in the report.' },
    { title: 'Which picture is right?', text: unsure ? 'This report does not lean any way.' : `The report gives ${p} for ${group()} rain in ${period}.`, buttons: () => traps.map((t, i) => [t[0], () => ({ trap: i }), L.trap === i]), note: () => traps[L.trap][1], truth: () => 'Only the third picture matches the report. The others are common mistakes, drawn on purpose.' }
  ];
  if (F.counts) return all;
  // Words, no percentages: only the lessons that need no number.
  const words = parts.slice(1); L.part = 1;
  return [{ ...all[0], buttons: () => words.map((x, i) => [x[0], () => ({ part: i + 1 }), L.part === i + 1]), note: () => parts[L.part][1] }, all[1]];
}
