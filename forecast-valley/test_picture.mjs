// Checks that the pictures say what the forecast says. Run: node --test test_picture.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from './picture.js';
import { inOrder } from './habits.js';

const count = (plots, kind) => plots.filter((p) => p.kind === kind).length;
const base = { lesson: 0, part: 0, sort: 0, wet: 3, last: null, group: 0, trap: 2 };

test('the picture matches the real forecast and its answer key', () => {
  const f = JSON.parse(readFileSync(new URL('../grace/forecast.json', import.meta.url)));
  assert.equal(Number(f.forecast_text.match(/(\d+)% chance/)[1]), P.FORECAST_WET * 10);
  const { plots } = P.layout(base), wet = count(plots, P.WETTER), dry = count(plots, P.DRIER);
  assert.deepEqual([wet, dry], [3, 7]);
  assert.equal(dry > wet ? 'drier' : 'wetter', f.answer_key.expects);
});
test('every slider step shows exactly that chance', () => {
  for (let wet = 0; wet <= 10; wet++) assert.equal(count(P.layout({ ...base, lesson: 2, wet }).plots, P.WETTER) / 10, wet / 10);
});
test('living one season is fair', () => {
  let wet = 0; const n = 200000;
  for (let i = 0; i < n; i++) wet += P.seasons(3)[P.pickSeason((i + 0.5) / n)];
  assert.equal(wet / n, 0.3);
  assert.deepEqual([P.pickSeason(0), P.pickSeason(0.999999)], [0, 9]);
});
test('the median has as many seasons below as above', () => {
  assert.equal(P.RAIN.filter((r) => r < P.MEDIAN).length, P.RAIN.filter((r) => r > P.MEDIAN).length);
  const t = P.layout({ ...base, part: 1 }).towers.sort((a, b) => a.x - b.x);
  assert.equal(t[5].tone, 'gold'); assert.ok(t.every((x, i) => !i || x.v > t[i - 1].v));
});
test('group plots match the percentages in the report', () => {
  P.GROUPS.forEach((g, group) => {
    const { plots } = P.layout({ ...base, lesson: 3, group });
    [P.DRIER, P.USUAL, P.WETTER].forEach((k, i) => assert.equal(Math.round(count(plots, k) / plots.length * 100), g.share[i]));
  });
});
test('tower heights are in proportion', () => {
  assert.equal(P.towerHeight({ v: 10 }), 2 * P.towerHeight({ v: 5 }));
  const [usual, more] = P.layout({ ...base, lesson: 4, trap: 0 }).towers;
  assert.ok(Math.abs(P.towerHeight(more) / P.towerHeight(usual) - 1.3) < 1e-9);
});
test('all 36 test cases teach one of the six habits, and each habit has both kinds', async () => {
  const { HABITS, TESTS, habitOf } = await import('./habits.js');
  const { cases } = JSON.parse(readFileSync(new URL('../grace/test_cases.json', import.meta.url)));
  assert.deepEqual(cases.map((c) => c.id).sort(), Object.keys(TESTS).sort());
  for (const h of Object.keys(HABITS)) assert.deepEqual([...new Set(cases.filter((c) => habitOf(c.id) === h).map((c) => c.label))].sort(), ['clear', 'confusing'], h);
});

test('a report with words and no percentages still gives lessons and pictures', async () => {
  const { reportLessons } = await import('./lessons.js');
  const before = { ...P.F };
  P.setForecast({ shares: null, counts: null, n: null, three: true, expects: 'normal' });
  const L = { part: 0, sort: 0, group: 0, trap: 2, last: null }, lessons = reportLessons(L, () => {}, [{ name: 'A', below: null }]);
  assert.ok(lessons.length >= 2);
  lessons.forEach((x, lesson) => { x.buttons(); assert.ok(!/undefined|null|NaN/.test(x.title + x.text + x.note() + x.truth())); P.layout({ ...L, lesson }); });
  P.setForecast(before);
});

test('a chance we added up is not called the report\'s own number', async () => {
  const { F, setForecast, chanceWords } = await import('./picture.js'), before = { ...F };
  const map = 'On the map: above normal 40%, normal 45%, below normal 15%.';
  setForecast({ chance: '85%', chanceFrom: map }); assert.equal(chanceWords(), 'The map gives wetter 40%, usual 45% and drier 15%.');
  setForecast({ chance: '45%', chanceFrom: map }); assert.equal(chanceWords(), 'The map gives wetter 40%, usual 45% and drier 15%.');
  setForecast({ chance: '40-70%', chanceFrom: 'When probability of upper tercile is 40-70%' }); assert.equal(chanceWords(), 'The report gives this a chance of 40-70%.');
  setForecast({ chance: '', chanceFrom: '' }); assert.equal(chanceWords(), ''); setForecast(before);
});
test('the mixed order of the examples keeps every one', () => {
  const cases = Array.from({ length: 36 }, (_, i) => i), mixed = inOrder(cases);
  assert.deepEqual([...mixed].sort((a, b) => a - b), cases); assert.notDeepEqual(mixed, cases);
});
