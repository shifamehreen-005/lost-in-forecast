// The Tests panel: pick a ready-made explanation, read what it checks, and run it on the real Grace.
import { getLibrary } from './forecast.js';

// A short name, and one sentence on what each test is.
const ABOUT = {
  'simple-confusing-1': ['The report, word for word', 'The advisor just reads the forecast aloud and explains nothing.'],
  'simple-clear-1': ['Ten seasons', 'The advisor counts seasons instead of using a percentage.'],
  'simple-confusing-2': ['Chance becomes amount', 'The advisor turns a 30% chance into 30% more rain.'],
  'simple-clear-2': ['Main message first', 'The advisor says the likely side first, then the smaller chance.'],
  'simple-confusing-3': ['Only half the story', 'The advisor mentions more rain but not that the chance is small.'],
  'simple-clear-3': ['No numbers at all', 'The advisor uses a bet to show both the direction and the doubt.'],
  'simple-confusing-4': ['Expert words', 'The advisor uses technical words that a farmer has no reason to know.'],
  'simple-clear-4': ['A bag of stones', 'The advisor turns the chance into something you can picture.'],
  'simple-confusing-5': ['A promise', 'The advisor makes a likely result sound certain.'],
  'simple-clear-5': ['Both percentages', 'The advisor gives both sides and then says what they mean.'],
  'simple-confusing-6': ['A coin flip', 'The advisor is so careful that the likely side disappears.'],
  'simple-clear-6': ['Short and complete', 'The advisor gives the direction and the doubt in two short sentences.'],
  'real-confusing-1': ['Wording from a real study', 'The advisor uses wording that misled many farmers in a published study.'],
  'real-clear-1': ['One short line', 'The advisor fits the direction and the doubt into one sentence.'],
  'real-confusing-2': ['Chance becomes land', 'The advisor thinks 30% means a share of the farms.'],
  'real-clear-2': ['Fixing the 30% mix-up', 'The advisor corrects a common mistake before it happens.'],
  'real-confusing-3': ['Hiding behind “normal”', 'The advisor softens the forecast until it sounds like nothing will change.'],
  'real-clear-3': ['Seasons she remembers', "The advisor explains the chance through Grace's own past seasons."],
  'real-confusing-4': ['Too many limits', 'The advisor talks so much about local differences that no message is left.'],
  'real-clear-4': ['Honest about place', 'The advisor admits the local limits and still gives the message.'],
  'real-confusing-5': ['“It is settled”', 'The advisor drops the chance and presents the forecast as fact.'],
  'real-clear-5': ['Linked to a job', 'The advisor connects the forecast to something Grace can do.'],
  'real-confusing-6': ['Good news first', 'The advisor starts with hope, so the less likely side sounds like the forecast.'],
  'real-clear-6': ['Inside small talk', 'The advisor puts the message in the middle of a friendly chat.'],
  'field-confusing-1': ['Country, not district', 'The advisor uses national news in place of the local forecast.'],
  'field-clear-1': ['Radio against district', 'The advisor separates the national news from the local forecast.'],
  'field-confusing-2': ['Plant early', 'The advisor passes on a hopeful message that the forecast does not support.'],
  'field-clear-2': ['Ignore early showers', 'The advisor explains that rain this week does not show how the season will go.'],
  'field-confusing-3': ['Fooled by early rain', 'The advisor lets two rainy days cancel the forecast.'],
  'field-clear-3': ['Not a promise', 'The advisor says plainly that a forecast can be wrong.'],
  'field-confusing-4': ['Which period?', 'The advisor does not know if it covers the month or the season.'],
  'field-clear-4': ['Season, not week', 'The advisor makes clear which period the forecast covers.'],
  'field-confusing-5': ['Which place?', 'The advisor could not find the right place on the map.'],
  'field-clear-5': ['Our own area', 'The advisor makes clear which place the forecast covers.'],
  'field-confusing-6': ['Dashboard language', 'The advisor repeats the words on the screen without explaining them.'],
  'field-clear-6': ['Two small words', 'Only “most likely” tells Grace that it is not certain.']
};
const GROUPS = { simple: 'Simple', real: 'Based on research', field: 'From the field', report: 'Made for this report' };
const el = (tag, text = '', cls = '') => { const n = document.createElement(tag); n.textContent = text; if (cls) n.className = cls; return n; };
const NAMES = {}; // names of the tests made for an uploaded report
export const testName = (id) => ABOUT[id]?.[0] || NAMES[id] || id;
/** true, false, or null when we only want to see what she hears. */
export const asExpected = (label, verdict) => (label === 'open' ? null : (label === 'clear') === (verdict === 'match'));
const about = (c) => ABOUT[c.id] || [c.name, c.what];

/** run(words, id) sends a test to Grace. state() gives { tries, busy, running, error, words } to draw from. */
export function makeTests(box, run, state) {
  let cases = [], at = 0, failed = '';
  const load = async () => { try { const all = (await getLibrary()).cases; cases = all[0]?.name ? all : Object.keys(ABOUT).map((id) => all.find((c) => c.id === id)).filter(Boolean); all.forEach((c) => { if (c.name) NAMES[c.id] = c.name; }); at = Math.min(at, cases.length - 1); failed = ''; } catch (error) { failed = error.message; } draw(); };
  const start = (i) => { at = i; run(cases[i].explanation, cases[i].id); draw(); };
  function draw() {
    if (failed || !cases.length) { box.replaceChildren(el('h2', 'Tests'), el('p', failed || 'Loading the tests…')); return; }
    const s = state(), done = new Map(s.tries.filter((t) => t.test).map((t) => [t.test, t.verdict])), c = cases[at], [name, what] = about(c), verdict = done.get(c.id), running = s.running === c.id;
    const rated = cases.filter((x) => x.label !== 'open' && done.has(x.id)).length, good = cases.filter((x) => done.has(x.id) && asExpected(x.label, done.get(x.id))).length, hadFocus = box.contains(document.activeElement) && document.activeElement.classList.contains('main'), scroll = box.querySelector('ol')?.scrollTop || 0;
    const card = el('div', '', 'testCard'), main = el('button', '', 'main'), result = el('p', '', 'result'); main.type = 'button'; result.setAttribute('role', 'status');
    card.append(el('small', `Test ${at + 1} of ${cases.length}. ${{ clear: 'Grace should understand', confusing: 'Grace should get lost', open: 'See what she hears' }[c.label]}`), el('h3', name), el('p', what), el('blockquote', `“${c.explanation}”`));
    if (verdict && !running) { const ok = asExpected(c.label, verdict); result.textContent = `${s.words[verdict]}. ${ok === null ? '' : ok ? 'As expected.' : 'Not what we expected, so worth a look.'}`; result.classList.add(ok === false ? 'odd' : 'good'); }
    else if (s.error && s.error.id === c.id) { result.textContent = s.error.message; result.classList.add('odd'); }
    else if (running) result.textContent = 'Running. Watch the chat.';
    const next = verdict && !running && at < cases.length - 1;
    main.textContent = running ? 'Running…' : next ? 'Run the next test' : verdict ? 'Run it again' : 'Run it live'; main.disabled = s.busy; main.onclick = () => start(next ? at + 1 : at);
    card.append(result, main);
    const list = el('ol'); list.setAttribute('aria-label', 'All tests');
    let group = ''; cases.forEach((x, i) => {
      const g = GROUPS[x.id.split('-')[0]]; if (g !== group) { group = g; list.append(el('li', g, 'group')); }
      const li = el('li'), b = el('button'), v = done.get(x.id); b.type = 'button'; b.append(el('span', about(x)[0]), el('small', v ? { true: 'As expected', false: 'Surprise', null: 'Done' }[asExpected(x.label, v)] : '', v && asExpected(x.label, v) ? 'good' : ''));
      if (i === at) b.setAttribute('aria-current', 'true'); b.onclick = () => { at = i; draw(); box.querySelector('[aria-current]')?.focus({ preventScroll: true }); }; li.append(b); list.append(li);
    });
    const head = el('div', '', 'sideHead'); head.append(el('h2', 'Tests'), el('small', done.size ? rated ? `${good} of ${rated} as expected` : `${done.size} run` : 'Runs on the real AI'));
    box.replaceChildren(head, card, list); list.scrollTop = scroll; if (hadFocus) main.focus({ preventScroll: true });
  }
  load(); return { draw, load };
}
