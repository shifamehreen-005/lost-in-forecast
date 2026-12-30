// The Tests panel: pick a ready-made explanation, read what it checks, and run it on the real Grace.
import { getLibrary } from './forecast.js';
import { TESTS } from './habits.js';
import { el, button } from './dom.js';

const GROUPS = { simple: 'Simple', real: 'Based on research', field: 'From the field', report: 'Made for this report' };
const NAMES = {}; // names of the tests made for an uploaded report
export const testName = (id) => TESTS[id]?.[1] || NAMES[id] || id;
/** true, false, or null when we only want to see what she hears. */
const asExpected = (label, verdict) => (label === 'open' ? null : (label === 'clear') === (verdict === 'match'));
const about = (c) => TESTS[c.id]?.slice(1) || [c.name, c.what];

/** run(words, id) sends a test to Grace. state() gives { tries, busy, running, error, words } to draw from. */
export function makeTests(box, run, state) {
  let cases = [], at = 0, failed = '';
  const load = async () => { try { const all = (await getLibrary()).cases; cases = all[0]?.name ? all : Object.keys(TESTS).map((id) => all.find((c) => c.id === id)).filter(Boolean); all.forEach((c) => { if (c.name) NAMES[c.id] = c.name; }); at = Math.min(at, cases.length - 1); failed = ''; } catch (error) { failed = error.message; } draw(); };
  const start = (i) => { at = i; run(cases[i].explanation, cases[i].id); draw(); };
  function draw() {
    if (failed || !cases.length) { box.replaceChildren(el('h2', 'Tests'), el('p', failed || 'Loading the tests…')); return; }
    const s = state(), done = new Map(s.tries.filter((t) => t.test).map((t) => [t.test, t.verdict])), c = cases[at], [name, what] = about(c), verdict = done.get(c.id), running = s.running === c.id;
    const rated = cases.filter((x) => x.label !== 'open' && done.has(x.id)).length, good = cases.filter((x) => done.has(x.id) && asExpected(x.label, done.get(x.id))).length, hadFocus = box.contains(document.activeElement) && document.activeElement.classList.contains('main'), scroll = box.querySelector('ol')?.scrollTop || 0;
    const card = el('div', '', 'testCard'), main = button('', 'main'), result = el('p', '', 'result'); result.setAttribute('role', 'status');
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
      const li = el('li'), b = button(), v = done.get(x.id); b.append(el('span', about(x)[0]), el('small', v ? { true: 'As expected', false: 'Surprise', null: 'Done' }[asExpected(x.label, v)] : '', v && asExpected(x.label, v) ? 'good' : ''));
      if (i === at) b.setAttribute('aria-current', 'true'); b.onclick = () => { at = i; draw(); box.querySelector('[aria-current]')?.focus({ preventScroll: true }); }; li.append(b); list.append(li);
    });
    const head = el('div', '', 'sideHead'); head.append(el('h2', 'Tests'), el('small', done.size ? rated ? `${good} of ${rated} as expected` : `${done.size} run` : 'Runs on the real AI'));
    box.replaceChildren(head, card, list); list.scrollTop = scroll; if (hadFocus) main.focus({ preventScroll: true });
  }
  return { draw, load };
}
