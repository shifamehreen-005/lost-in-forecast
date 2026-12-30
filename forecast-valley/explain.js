// The automatic explanation: one main message and at most four short lines, built from whatever report is loaded.
import { F, chanceWords, fromMap } from './picture.js';
import { forecastPic } from './simple.js';

const el = (tag, text = '', cls = '') => { const n = document.createElement(tag); n.textContent = text; if (cls) n.className = cls; return n; };
const KIND = { drier: 'less rain than usual', normal: 'about the usual rain', wetter: 'more rain than usual' };

/** The headline, how sure it is, and the lines that would change what a farmer does. */
export function briefOf(library) {
  const b = library.brief, e = library.forecast.expects;
  if (e === 'unsure') return { head: 'No kind of season stands out', sure: 'The honest answer is that nobody can tell yet.', lines: b?.lines || [] };
  const rest = F.counts ? F.n - F.counts[['drier', 'normal', 'wetter'].indexOf(e)] : 0;
  return { head: b && !F.counts ? `${F.lead}: ${b.main.short.replace(/\.$/, '').replace(/^./, (c) => c.toLowerCase())}` : `${F.lead}: ${KIND[e]}`,
    sure: F.counts ? `It is not certain. In ${rest} of ${F.n} seasons like this one, something else happens.` : `${chanceWords()} It is not certain.`.trim(), lines: b?.lines || [] };
}
/** Where a line came from. It opens the report's own page with those words in yellow. */
export function proof(library, x) {
  if (!x.quote) return el('span', 'Check this in the report', 'cite');
  const b = el('button', `${x.checked ? '' : 'Check this in the report. '}${x.page ? `Page ${x.page}` : 'See the words'}`, 'cite'); b.type = 'button';
  b.setAttribute('aria-label', `${b.textContent}: see where this comes from`);
  b.onclick = () => {
    const ours = fromMap(x.quote), d = el('dialog', '', 'source-page'), top = el('div', '', 'dialogTop'), shut = el('button', 'Close', 'soft'); shut.type = 'button'; shut.onclick = () => d.close();
    top.append(el('h2', x.page ? `Page ${x.page} of the report` : 'From the report'), shut); d.append(top, el(ours ? 'p' : 'blockquote', ours ? `Our summary of the map: ${x.quote.replace('On the map: ', '')}` : x.quote));
    if (x.page) { const wait = el('p', 'Opening the page…'), img = new Image(); img.alt = `Page ${x.page}${ours ? '' : ', with the quoted words in yellow'}`; img.onload = () => wait.remove(); img.onerror = () => { img.remove(); wait.textContent = 'The page could not be shown. Open the original report instead.'; };
      img.src = `/api/page?report=${library.report.id}&page=${x.page}&quote=${ours ? '' : encodeURIComponent(x.quote)}`; d.append(wait, img); }
    d.onclose = () => { d.remove(); b.focus(); }; d.onclick = (e) => { if (e.target === d) d.close(); }; document.body.append(d); d.showModal();
  }; return b;
}
let stop = () => {};
export const stopWalk = () => stop();
export function makeBrief(library) {
  stop(); const b = briefOf(library), box = el('section', '', 'brief'), top = el('div', '', 'briefTop'), words = el('div'), pic = el('figure'), said = [];
  const line = (node, text) => { said.push([node, text]); return node; };
  words.append(line(el('h2', b.head), b.head + '.'), line(el('p', b.sure, 'big'), b.sure)); if (library.brief) { const m = library.brief.main; words.append(proof(library, m)); if (!F.counts && F.chance && m.how_likely_quote) { const c = proof(library, { quote: m.how_likely_quote, page: m.how_likely_page, checked: true }); c.textContent = `How likely: ${c.textContent.toLowerCase()}`; words.append(c); } }
  pic.innerHTML = forecastPic(); top.append(words, pic); box.append(top);
  if (b.lines.length) {
    const list = el('dl', '', 'lines');
    b.lines.forEach((x) => {
      const dd = el('dd'), first = line(el('p', x.say), `${x.label}. ${x.say}${x.area ? ` This is for ${x.area}.` : ''}`); dd.append(first); if (x.area) dd.append(el('p', `For ${x.area}`, 'fine'));
      dd.append(proof(library, x));
      list.append(el('dt', x.label), dd);
    }); box.append(list);
  }
  let playing = false, timer = 0; const play = el('button', '', 'play'); play.type = 'button';
  const mark = (i) => said.forEach(([n], j) => n.classList.toggle('now', i === j));
  const icon = (d, name) => { play.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; play.title = name; play.setAttribute('aria-label', name); }, idle = () => icon('M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11', 'Play it aloud');
  idle(); stop = () => { playing = false; clearTimeout(timer); window.speechSynthesis?.cancel(); mark(-1); idle(); };
  function speak(i) {
    if (!playing) return; if (i >= said.length) return stop(); mark(i); let done = false;
    const next = () => { if (!done) { done = true; clearTimeout(timer); if (playing) timer = setTimeout(() => speak(i + 1), 350); } };
    const silent = () => { timer = setTimeout(next, 1200 + said[i][1].length * 60); };
    if (!window.speechSynthesis) return silent();
    const u = new SpeechSynthesisUtterance(said[i][1]); u.rate = 0.95; u.onend = next; u.onerror = () => { if (playing) silent(); }; speechSynthesis.speak(u);
  }
  play.onclick = () => { if (playing) return stop(); playing = true; icon('M7 7h10v10H7z', 'Stop'); speak(0); };
  words.append(play); return box;
}
