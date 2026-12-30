// The Report page. It shows one thing at a time: add a report, say where you work, read the answer.
import { getLibrary, getReports, choose, choice, sendReport, findPlaces } from './forecast.js';
import { makeBrief, stopWalk, proof } from './explain.js';

const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const button = (text, cls, onclick) => { const b = el('button', text, cls); b.type = 'button'; b.onclick = onclick; return b; };
const group = (cls, ...kids) => { const d = el('div', '', cls); d.append(...kids); return d; };
const first = (t) => t.replace(/^./, (c) => c.toUpperCase());
const cut = (t, n) => (t.length > n ? t.slice(0, n).replace(/[,\s]+\S*$/, '') + '…' : t);
let library = null, screen = '', reading = '', problem = '', changed = () => {}, start = () => {};
let where = ''; try { where = localStorage.getItem('where') || ''; } catch { /* private window */ }
export const onReport = (whenChanged, practise) => { changed = whenChanged; start = practise; };

/** Three chances as one bar. The words under it carry the meaning, so colour is never the only sign. */
function shareBar(p) {
  const d = group('shares'), bar = group('bar'), parts = [['dry', p.below, 'drier'], ['same', p.normal, 'usual'], ['wet', p.above, 'wetter']];
  parts.forEach(([cls, n]) => { const s = el('span', '', cls); s.style.width = n + '%'; bar.append(s); });
  bar.setAttribute('aria-hidden', 'true'); d.append(bar, el('p', parts.map(([, n, k]) => `${n}% ${k}`).join(', '))); return d;
}
async function use(next) { screen = 'answer'; await choose(next); await changed(); await drawReport(); }
/** Open a report. If it names the remembered county once, go straight to the answer. */
async function open(id, message) {
  if (reading) return; reading = message; problem = ''; drawReport();
  try {
    const report = typeof id === 'string' ? id : (await sendReport(id)).id, found = where ? (await findPlaces(report, where)).places : [];
    const lib = await choose({ report, place: found[0] ?? 0, area: found.length === 1 ? where : '' });
    screen = found.length === 1 || lib.report.places.length === 1 ? 'answer' : 'where'; await changed();
  } catch (error) { problem = error.message; }
  reading = ''; await drawReport();
}

/* 1. Add a report */
async function drawAdd(box) {
  const file = el('input'); file.type = 'file'; file.id = 'reportFile'; file.accept = '.pdf,.png,.jpg,.jpeg,.txt'; file.className = 'offscreen'; file.disabled = !!reading;
  const send = (f) => { if (f) open(f, 'Reading the report. This can take two minutes.'); }; file.onchange = () => send(file.files[0]);
  const drop = el('label', reading || 'Choose a file', 'drop'); drop.htmlFor = 'reportFile';
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over'); drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); send(e.dataTransfer.files[0]); };
  const error = el('p', problem, 'error'), saved = group('saved'); error.setAttribute('role', 'alert'); drop.setAttribute('role', 'status');
  box.append(file, drop, el('p', 'PDF, picture or text. Claude reads it.', 'source'), error, saved); if (reading) return;
  let list = []; try { list = await getReports(); } catch { /* the error shows when one is opened */ }
  saved.append(el('h2', 'Or open one'), ...list.map((r) => { const b = button(`${cut((r.issued_by || r.title).split(/[,(]/)[0].trim(), 60)}, ${r.period}`, 'link', () => open(r.id, 'Opening the report…')); b.title = r.title; return b; }), button('Practice example', 'link', () => use(null)));
}

/* 2. Where do you work? */
function places(only, area = '') {
  const r = library.report, box = group('places'), several = new Set(r.places.map((p) => p.period)).size > 1;
  r.places.forEach((p, i) => {
    if (only && !only.includes(i)) return;
    const row = group('place', group('', el('h3', first(cut(p.name, 60))), el('p', [several ? p.period : '', p.covers === p.name ? '' : cut(p.covers || '', 90)].filter(Boolean).join('. '))), p.below === null ? el('p', p.short) : shareBar(p));
    row.append(button('Choose', 'main', () => use({ report: r.id, place: i, area }))); box.append(row);
  }); return box;
}
const original = () => { const a = el('a', 'Open the original report'); a.href = `/api/original?report=${library.report.id}`; a.target = '_blank'; a.rel = 'noopener'; return a; };
function drawWhere(box) {
  const r = library.report, listed = r.areas || [], many = !listed.length && r.places.length > 6; // many named places and no district list: search the names
  const areas = many ? [...new Set(r.places.map((p) => p.name.split(' (')[0]))].sort() : listed, hint = many ? 'Your country or region' : 'Your district or county';
  if (!areas.length) { box.append(el('p', 'This report shows its zones on a map. Find yours, then choose it here.'), original(), places()); return; }
  const ask = el('form', '', 'where'), input = el('input'), names = el('datalist'), out = el('div'), go = el('button', 'Show my forecast', 'main'); out.setAttribute('role', 'status'); go.type = 'submit';
  names.id = 'areas'; areas.forEach((a) => { const o = el('option'); o.value = a; names.append(o); });
  input.setAttribute('list', 'areas'); input.value = where; input.placeholder = hint; input.setAttribute('aria-label', hint); input.autocomplete = 'off'; ask.append(input, names, go);
  ask.onsubmit = async (e) => {
    e.preventDefault(); const words = input.value.trim(); if (!words) { input.focus(); return; }
    let found, note; try { ({ places: found, note } = await findPlaces(r.id, words)); } catch (error) { out.replaceChildren(el('p', error.message, 'error')); return; }
    if (found.length) { where = words; try { localStorage.setItem('where', words); } catch { /* private window */ } }
    if (found.length === 1) return use({ report: r.id, place: found[0], area: words });
    out.replaceChildren(el('p', found.length ? `The report has ${found.length} forecasts for ${words}. Choose one.` : note || `The report does not name ${words}. Choose the closest place.`), ...(!found.length && note ? [] : [places(found.length ? found : null, found.length ? words : '')]));
  };
  box.append(ask, out); setTimeout(() => input.focus(), 0);
}

/* 3. The answer. Everything else waits behind "More". */
function drawAnswer(box, f) {
  const b = library.brief, warn = library.report?.warnings || [], more = el('details', '', 'more');
  if (warn.length) box.append(el('p', warn[0], 'warn'));
  box.append(makeBrief(library));
  if (b?.ask_area && library.report.areas?.length) box.append(button('Add your county to see its dates', 'link', () => { screen = 'where'; drawReport(); }));
  more.append(el('summary', 'More')); warn.slice(1).forEach((w) => more.append(el('p', w)));
  if (b?.more.length) { const dl = el('dl', '', 'lines'); b.more.forEach((x) => { const dd = el('dd'); dd.append(el('span', `${x.say}${x.area ? ` (${x.area})` : ''}`), proof(library, x)); dl.append(el('dt', x.label), dd); }); more.append(dl); }
  if (b?.not_found.length) more.append(el('p', `Not in the report: ${b.not_found.join(', ').toLowerCase()}.`));
  if (b?.check_yourself.length) more.append(el('p', `Check these in the report yourself: ${b.check_yourself.join(', ').toLowerCase()}.`));
  const hard = library.terms.filter((t) => t.in_report);
  if (hard.length) { const d = el('details'), dl = el('dl', '', 'lines'); hard.forEach((t) => dl.append(el('dt', t.term), el('dd', t.meaning))); d.append(el('summary', 'Explain the hard words'), dl); more.append(d); }
  const words = el('details'); words.append(el('summary', "The report's own words"), el('blockquote', f.text, 'given')); more.append(words); if (library.report) more.append(original());
  box.append(button('Practise explaining it', 'main go', () => start()), more);
}

export async function drawReport() {
  stopWalk(); const box = $('reportBody');
  if (!library) { $('reportTitle').textContent = 'Opening your report'; $('changeReport').hidden = true; const wait = el('p', 'This can take up to two minutes the first time.'); wait.setAttribute('role', 'status'); box.replaceChildren(wait); }
  try { library = await getLibrary(); } catch (error) { box.replaceChildren(el('p', error.message, 'error')); return; }
  if (!screen) screen = choice().report ? 'answer' : 'add'; if (screen === 'where' && !library.report) screen = 'add';
  const f = library.forecast, now = reading ? 'add' : screen; box.replaceChildren(); box.scrollTop = 0; box.dataset.screen = now;
  $('changeReport').hidden = now === 'add'; $('changeReport').onclick = () => { screen = screen === 'answer' && library.report?.places.length > 1 ? 'where' : 'add'; drawReport(); }; $('changeReport').textContent = now === 'where' ? 'Use another report' : 'Change';
  $('reportTitle').textContent = { add: 'Add your forecast report', where: 'Where do you work?', answer: library.report ? `${first(cut(f.place, 50))}, ${f.period}` : 'Practice example' }[now];
  if (now === 'add') await drawAdd(box); else if (now === 'where') drawWhere(box); else drawAnswer(box, f);
}
