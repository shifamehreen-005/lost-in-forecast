// The Report page: add a report, see what it is, then ask it anything or go and practise.
// Practising happens on the Practise page, which gets the points from here. A region is optional.
import { getLibrary, getReports, choose, choice, openFile, openSaved, readRain, askReport, findPlaces, getPoints } from './forecast.js';
import { makeBrief, stopWalk, proof } from './explain.js';
import { $, el, button } from './dom.js';

const group = (cls, ...kids) => { const d = el('div', '', cls); d.append(...kids); return d; };
const first = (t) => t.replace(/^./, (c) => c.toUpperCase());
const cut = (t, n) => (t.length > n ? t.slice(0, n).replace(/[,\s]+\S*$/, '') + '…' : t);
let showTalks = () => {}; // redraws the questions wherever they are now on screen
let library = null, info = null, screen = 'add', reading = '', problem = '', changed = () => {}, start = () => {}, points = () => {};
const rain = new Map(), talks = new Map(), studies = new Map(); // for each report: is its rain forecast ready, what was asked, and its main points
let where = ''; try { where = localStorage.getItem('where') || ''; } catch { /* private window */ }
export const onReport = (whenChanged, practise, whenPoints) => { changed = whenChanged; start = practise; points = whenPoints; };

/** Three chances as one bar. The words under it carry the meaning, so colour is never the only sign. */
function shareBar(p) {
  const d = group('shares'), bar = group('bar'), parts = [['dry', p.below, 'drier'], ['same', p.normal, 'usual'], ['wet', p.above, 'wetter']];
  parts.forEach(([cls, n]) => { const s = el('span', '', cls); s.style.width = n + '%'; bar.append(s); });
  bar.setAttribute('aria-hidden', 'true'); d.append(bar, el('p', parts.map(([, n, k]) => `${n}% ${k}`).join(', '))); return d;
}
async function use(next) { screen = 'answer'; if (!next) info = null; await choose(next); await changed(); await drawReport(); }
/** Open a report and show what it is, so the advisor can see whether it is the right one. */
async function open(it, message) {
  if (reading) return; reading = message; problem = ''; drawReport();
  try { info = typeof it === 'string' ? await openSaved(it) : await openFile(it); } catch (error) { problem = error.message; }
  reading = ''; if (problem) await drawReport(); else await accept();
}
/** Read the rain forecast in the background, so questions don't have to wait for it. */
async function getRain(it) {
  if (it.ready) rain.set(it.id, { ready: true }); if (rain.get(it.id)?.ready || rain.get(it.id)?.busy) return;
  rain.set(it.id, { busy: true }); drawPractise();
  try { await readRain(it.id); it.ready = true; rain.set(it.id, { ready: true }); } catch (error) { rain.set(it.id, { error: error.message }); }
  drawPractise();
}
async function accept() {
  screen = 'report'; if (choice().report && choice().report !== info.id) { await choose(null); await changed(); } // never practise the last report by mistake
  points(null); if (info.ready) rain.set(info.id, { ready: true }); learn(info); await drawReport();
}
/** Get the main points once for each report. */
function learn(it) {
  const s = studies.get(it.id) || { id: it.id, at: 0, tries: {} }; studies.set(it.id, s); if (s.points) points(s); if (s.points || s.busy) return s.job;
  s.busy = true; s.error = ''; drawPoints();
  return (s.job = (async () => {
    try { s.points = await getPoints(it.id); } catch (error) { s.error = error.message; } s.busy = false; drawPoints(); if (s.points && info === it) points(s);
  })());
}
/** Go to practice. If the report names the remembered county once, skip the question. */
async function toPractise() {
  reading = 'Opening the forecast…'; drawPractise();
  try {
    if (choice().report !== info.id) {
      const found = where ? (await findPlaces(info.id, where)).places : [];
      const lib = await choose({ report: info.id, place: found[0] ?? 0, area: found.length === 1 ? where : '' });
      screen = found.length === 1 || lib.report.places.length === 1 ? 'answer' : 'where'; await changed();
    } else screen = 'answer';
  } catch (error) { rain.set(info.id, { error: error.message }); }
  reading = ''; await drawReport();
}

/* 1. Add a report */
async function drawAdd(box) {
  const file = el('input'); file.type = 'file'; file.id = 'reportFile'; file.accept = '.pdf,.png,.jpg,.jpeg,.txt'; file.className = 'offscreen'; file.disabled = !!reading;
  const send = (f) => { if (f) open(f, 'Taking a quick look…'); }; file.onchange = () => send(file.files[0]);
  const drop = el('label', reading || 'Choose a file', 'drop'); drop.htmlFor = 'reportFile';
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over'); drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); send(e.dataTransfer.files[0]); };
  const error = el('p', problem, 'error'), saved = group('saved'); error.setAttribute('role', 'alert'); drop.setAttribute('role', 'status');
  box.append(file, drop, el('p', 'PDF, picture or text. See what it says, ask about it, then practise with Grace.', 'source'), error, saved); if (reading) return;
  let list = []; try { list = await getReports(); } catch { /* the error shows when one is opened */ }
  saved.append(el('h2', 'Or open one'), ...list.map((r) => { const b = button(`${cut((r.issued_by || r.title).split(/[,(]/)[0].trim(), 60)}, ${r.period}`, 'link', () => open(r.id, 'Opening the report…')); b.title = r.title; return b; }), button('Practice example', 'link', () => use(null)));
}

/* 2. What is this report? Then two ways on: ask, or practise. */
const pageLink = (x) => proof(info.id, x);
export const forPlace = (place) => `For ${cut(place, 90).replace(/^(Parts|Much|Most|Many|Some|The|Low)\b/, (w) => w.toLowerCase())}`;
/** The main points. They can arrive while someone is typing a question, so they are drawn on their own. */
function drawPoints() {
  const box = document.querySelector('#reportBody .points'), s = info && studies.get(info.id); if (!box || !s) return; box.replaceChildren();
  if (s.error) { box.append(el('p', s.error, 'error'), button('Try again', 'link', () => learn(info))); return; }
  if (!s.points) { const wait = el('p', 'Finding the main points. This takes about 30 seconds.'); wait.setAttribute('role', 'status'); box.append(wait); return; }
  const list = el('dl', '', 'lines');
  s.points.forEach((p) => { const dd = el('dd'), words = group('', el('p', p.say)); if (p.place) words.append(el('p', forPlace(p.place), 'fine')); dd.append(words, pageLink(p)); list.append(el('dt', p.topic), dd); });
  box.append(list);
}
/* Ask it anything */
const SAYS = { true: 'Yes, the report says this', false: 'No, the report says something different', partly: 'Only partly right', missing: "The report doesn't say", unsure: 'Not sure' };
const proofs = (facts) => facts.map((f) => { const line = group('fact', f.seen ? group('', el('p', f.say), el('p', `Read from: ${f.quote}`, 'fine')) : el('blockquote', f.quote), pageLink(f)); if (f.place) line.prepend(el('p', forPlace(f.place), 'fine')); return line; });
function drawTalk(t) {
  const d = group('asked', el('h2', t.question)); if (t.busy) { d.append(el('p', 'Reading the report and checking the answer…', 'source')); return d; }
  if (t.error) { d.append(el('p', t.error, 'error')); return d; }
  if (SAYS[t.result]) d.append(el('p', SAYS[t.result], `verdict ${t.result}`)); if (t.short) { const p = el('p', `${first(SAYS[t.result] ? t.short.replace(/^(yes|no)[.,]\s*/i, '') : t.short)} `, 'big'); p.append(...new Map(t.facts.map((f) => [f.page, f])).values().map(pageLink)); d.append(p); } if (t.note) d.append(el('p', t.note));
  if (t.facts.length) d.append(el('h3', 'Where this comes from'), ...proofs(t.facts));
  if (t.closest?.length) d.append(el('h3', t.result === 'unsure' ? "The report's words" : 'Closest things the report does say'), ...proofs(t.closest));
  return d;
}
/** Go to Grace with this report's points. If they are still being found, wait for them. */
async function practise(b) {
  const it = info, s = studies.get(it.id); if (s?.points) return start(s);
  b.disabled = true; b.textContent = 'Getting it ready, about 30 seconds…'; await learn(it);
  const now = studies.get(it.id); b.disabled = false; b.textContent = 'Practice with Grace'; if (info !== it || !b.offsetParent) return; // they have moved on
  if (now?.points) return start(now);
  b.after(el('p', now?.error || 'That did not work. Please try again.', 'error'));
}
const toPractice = () => { const b = button('Practice with Grace', 'main', () => practise(b)); return b; };
function drawSays(box) {
  const it = info, words = group(''), look = group('checkReport', words);
  if (it.over) words.append(el('p', 'This season has already ended. Look for a newer report before you advise anyone.', 'warn'));
  const lines = it.intro?.length ? [...it.intro] : [{ say: `${it.what || 'A report'}${it.issued_by ? ` from ${it.issued_by}` : ''}${it.period ? `, for ${it.period}` : ''}.` }];
  if (it.intro?.length && !/^this /i.test(lines[0].say)) lines.unshift({ say: `This is ${it.title}${it.issued_by ? `, from ${it.issued_by}` : ''}.`, quote: it.title, page: it.pages ? 1 : null, checked: it.intro[0].checked });
  words.append(group('intro', ...lines.map((x) => { const p = el('p', `${x.say} `); if (x.quote) p.append(pageLink(x)); return p; })));
  words.append(group('answers', button('Ask a question', 'link', () => { screen = 'ask'; drawReport(); }), toPractice()));
  if (it.pages) { const pic = new Image(); pic.src = `/api/page?report=${it.id}&page=1&quote=`; pic.alt = 'The first page of this report'; pic.onerror = () => pic.remove(); look.append(pic); }
  const more = el('details', '', 'more'); more.append(el('summary', 'Main points'), el('section', '', 'points'));
  if (it.rain_forecast || it.ready) more.append(el('section', '', 'practise')); more.append(original(it.id)); box.append(look, more); drawPoints(); drawPractise();
}
function drawAsk(box) {
  const it = info, ask = el('form', '', 'where'), input = el('input'), go = el('button', 'Ask', 'main'), out = el('div'), list = talks.get(it.id) || [], ideas = group('ideas'); talks.set(it.id, list); go.type = 'submit'; out.setAttribute('role', 'log');
  input.placeholder = 'Ask a question, or paste a claim to check'; input.setAttribute('aria-label', input.placeholder); input.maxLength = 600; input.autocomplete = 'off'; ask.append(input, go);
  const show = () => { out.replaceChildren(...[...list].reverse().map(drawTalk)); go.disabled = list.some((t) => t.busy); }; showTalks = show;
  const send = async (question) => {
    if (go.disabled || !question) { input.focus(); return; } const t = { question, busy: true }, earlier = list.filter((x) => x.short).slice(-3).map(({ question: q, short }) => ({ question: q, short })); list.push(t); input.value = ''; show();
    try { Object.assign(t, await askReport(it.id, question, earlier)); } catch (error) { t.error = error.message; if (!input.value) input.value = question; } t.busy = false; showTalks(); // they may have left and come back since
  };
  ask.onsubmit = (e) => { e.preventDefault(); send(input.value.trim()); };
  const asks = it.questions?.length ? it.questions : ['When do the rains start?', 'What should farmers do?', 'What could go wrong?']; asks.forEach((q) => ideas.append(button(q, 'link', () => send(q))));
  box.append(ask, ideas, out, group('answers', toPractice())); show(); setTimeout(() => input.focus({ preventScroll: true }), 0);
}
/** The way into practice. It can change while someone is typing, so it is drawn on its own. */
function drawPractise() {
  const box = document.querySelector('#reportBody .practise'); if (!box || !info) return; const now = rain.get(info.id) || {};
  const words = group('', el('h2', "Your region's rain forecast")), say = el('p'); say.setAttribute('role', 'status'); words.append(say); box.replaceChildren(words);
  const get = async () => { await getRain(info); if (rain.get(info?.id)?.ready && screen === 'report') toPractise(); };
  if (reading) say.textContent = reading;
  else if (now.busy) say.textContent = 'Reading the rain forecast for every area. This takes about two minutes. You can carry on meanwhile.';
  else if (now.error) { say.textContent = now.error; box.append(button('Try again', 'link', get)); }
  else { say.textContent = 'Optional. See what the report says about the rain where you work.'; box.append(button('Choose my region', 'link', now.ready ? toPractise : get)); }
}

/* 4. Where do you work? Only for practice. */
function places(only, area = '') {
  const r = library.report, box = group('places'), several = new Set(r.places.map((p) => p.period)).size > 1;
  r.places.forEach((p, i) => {
    if (only && !only.includes(i)) return;
    const row = group('place', group('', el('h3', first(cut(p.name, 60))), el('p', [several ? p.period : '', p.covers === p.name ? '' : cut(p.covers || '', 90)].filter(Boolean).join('. '))), p.below === null ? el('p', p.short) : shareBar(p));
    const pick = button('Choose', 'main', () => use({ report: r.id, place: i, area })); pick.setAttribute('aria-label', `Choose ${p.name}`); row.append(pick); box.append(row);
  }); return box;
}
const original = (id = library.report.id) => { const a = el('a', 'Open the original report'); a.href = `/api/original?report=${id}`; a.target = '_blank'; a.rel = 'noopener'; return a; };
function drawWhere(box) {
  const r = library.report, listed = r.areas || [], many = !listed.length && r.places.length > 6; // many named places and no district list: search the names
  const areas = many ? [...new Set(r.places.map((p) => p.name.split(' (')[0]))].sort() : listed, why = 'The forecast is different from place to place, so the site needs to know which one is yours.', hint = many ? 'Your country or region' : 'Your district or county';
  box.append(el('p', why)); if (!areas.length) { box.append(el('p', 'This report shows its zones on a map. Find yours, then choose it here.'), original(), places()); return; }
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

/* 5. The forecast for that place. Everything else waits behind "More". */
function drawAnswer(box, f) {
  const b = library.brief, warn = library.report?.warnings || [], more = el('details', '', 'more');
  if (warn.length) box.append(el('p', warn[0], 'warn'));
  box.append(makeBrief(library));
  if (b?.ask_area && library.report.areas?.length) box.append(button('Add your county to see its dates', 'link', () => { screen = 'where'; drawReport(); }));
  more.append(el('summary', 'More')); warn.slice(1).forEach((w) => more.append(el('p', w)));
  if (b?.more.length) { const dl = el('dl', '', 'lines'); b.more.forEach((x) => { const dd = el('dd'); dd.append(el('span', `${x.say}${x.area ? ` (${x.area})` : ''}`), proof(library.report?.id, x)); dl.append(el('dt', x.label), dd); }); more.append(dl); }
  if (b?.not_found.length) more.append(el('p', `Not in the report: ${b.not_found.join(', ').toLowerCase()}.`));
  if (b?.check_yourself.length) more.append(el('p', `Check these in the report yourself: ${b.check_yourself.join(', ').toLowerCase()}.`));
  const hard = library.terms.filter((t) => t.in_report);
  if (hard.length) { const d = el('details'), dl = el('dl', '', 'lines'); hard.forEach((t) => dl.append(el('dt', t.term), el('dd', t.meaning))); d.append(el('summary', 'Explain the hard words'), dl); more.append(d); }
  const words = el('details'); words.append(el('summary', "The report's own words"), el('blockquote', f.text, 'given')); more.append(words); if (library.report) more.append(original());
  const other = library.report?.places.length > 1 ? [button('Change place', 'link', () => { screen = 'where'; drawReport(); })] : [];
  box.append(group('answers', button('Practice with Grace', 'main', () => start(null)), ...other), more);
}

/** Some reports print their title in capitals, which is hard to read. */
const nameOf = (it) => (it.title === it.title.toUpperCase() && it.what ? `${first(it.what)}${it.period ? `, ${it.period}` : ''}` : cut(it.title, 90));
const BACK = { report: 'add', ask: 'report', where: 'report' };
let shown = '';
export async function drawReport() {
  stopWalk(); const box = $('reportBody'), again = document.activeElement === document.body || box.contains(document.activeElement);
  if (screen === 'where' || screen === 'answer') {
    if (!library) { box.replaceChildren(el('p', 'Opening the forecast…')); }
    try { library = await getLibrary(); } catch (error) { box.replaceChildren(el('p', error.message, 'error')); return; }
  }
  const now = reading && !info ? 'add' : reading && screen === 'add' ? 'add' : screen, f = library?.forecast, change = $('changeReport'); box.replaceChildren(); box.dataset.screen = now;
  const back = now === 'answer' ? (library.report && info ? 'report' : 'add') : BACK[now]; change.hidden = !back; change.textContent = back === 'report' ? 'Back to the report' : 'Use another report'; change.onclick = () => { screen = back; drawReport(); };
  $('reportTitle').textContent = { add: 'Add your report', report: info && nameOf(info), ask: info && nameOf(info), where: 'Where do you work?', answer: f && (library.report ? `${first(cut(f.place, 50))}, ${f.period}` : 'Practice example') }[now];
  if (now === 'add') await drawAdd(box); else if (now === 'report') drawSays(box); else if (now === 'ask') drawAsk(box); else if (now === 'where') drawWhere(box); else drawAnswer(box, f);
  if (again && !['report', 'ask', 'where'].includes(now)) $('reportTitle').focus({ preventScroll: true }); if (now !== shown) $('report').scrollTop = 0; shown = now;
}
