// What the report reader can take in: one small drawing for each kind of page. Pressing one shows a real example and how it is checked.
import { EAST_AFRICA, KENYA, SARCOF_32, SARCOF_33 } from './links.js';

const INK = '#111a44', WET = '#1677e6', DRY = '#ffb81f', SAME = '#aebbd6', LINE = '#c3cada', MARK = '#ffe38a';
const bars = (x, y, widths, fill = LINE) => widths.map((w, i) => `<rect x="${x}" y="${y + i * 11}" width="${w}" height="5" rx="2" fill="${fill}"/>`).join('');
const sheet = (inside) => `<rect x="38" y="4" width="84" height="92" rx="3" fill="#fff" stroke="${INK}" stroke-width="2.5"/>${inside}`;
const say = (x, y, words, size = 11, more = '') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="600" text-anchor="middle" fill="${INK}" ${more}>${words}</text>`;
const LAND = 'M52 16l26-8 24 7 14 20-6 24 4 16-22 17-24-6-16 4-10-26 8-22z';
const ART = {
  words: sheet(`${bars(48, 15, [64, 56])}<rect x="45" y="37" width="70" height="26" fill="${MARK}"/>${bars(48, 42, [62, 48], INK)}${bars(48, 72, [64, 40])}`),
  tables: `<rect x="20" y="12" width="120" height="76" rx="3" fill="#fff" stroke="${INK}" stroke-width="2.5"/><path d="M20 31h120" stroke="${INK}" stroke-width="2.5"/><rect x="21.500" y="51" width="117" height="18" fill="${MARK}"/><path d="M20 50h120M20 69h120M60 12v76M100 12v76" stroke="${LINE}" stroke-width="2"/>${[20, 38, 57, 76].map((y, i) => [28, 68, 108].map((x) => `<rect x="${x}" y="${y - (i ? 0 : 2)}" width="${i ? 22 : 24}" height="5" rx="2" fill="${i === 2 || !i ? INK : LINE}"/>`).join('')).join('')}`,
  maps: `<clipPath id="land"><path d="${LAND}"/></clipPath><path d="${LAND}" fill="${WET}"/><path clip-path="url(#land)" d="M40 0h42l-8 34 14 30-10 36H30z" fill="${DRY}"/><path d="${LAND}" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>${say(61, 54, '45%')}${say(98, 54, '65%', 11, 'style="fill:#fff"')}`,
  graphs: `<path d="M24 8v80h118" fill="none" stroke="${INK}" stroke-width="2.5"/>${[[34, 60, 22], [64, 46, 32], [94, 66, 14], [124, 38, 26]].map(([x, a, b]) => `<rect x="${x - 4}" y="${87 - a}" width="9" height="${a}" fill="${SAME}"/><rect x="${x + 6}" y="${87 - b}" width="9" height="${b}" fill="${WET}"/>`).join('')}`,
  pictures: sheet(`${bars(48, 13, [64])}<rect x="47" y="25" width="66" height="60" rx="2" fill="#e2eaff" stroke="${WET}" stroke-width="2" stroke-dasharray="5 3"/><circle cx="99" cy="38" r="5" fill="${DRY}"/><path d="M50 70l15-20 12 14 8-8 25 22" fill="none" stroke="${WET}" stroke-width="3" stroke-linejoin="round"/>`),
  scans: `<g transform="rotate(-7 80 50)">${sheet(`${bars(48, 16, [60, 64, 46], '#d9d4c5')}${bars(48, 58, [64, 52, 58], '#d9d4c5')}`).replace('fill="#fff"', 'fill="#f6f1e2"')}</g><path d="M16 50h128" stroke="${WET}" stroke-width="3"/><path d="M12 26V12h16M148 26V12h-16M12 74v14h16M148 74v14h-16" fill="none" stroke="${INK}" stroke-width="2.5"/>`
};
/** One entry for each kind: its name, a real example from a report, and what checks it. */
const KINDS = [
  { id: 'words', name: 'PDF or pasted text', report: 'East Africa, page 4', link: `${EAST_AFRICA}#page=4`,
    asked: 'The chance of rain in Zone II', got: '65% chance of more rain than usual', check: 'Code finds the quoted words in the report, and a second read must agree.' },
  { id: 'tables', name: 'Tables', report: 'Kenya, page 4', link: `${KENYA}#page=4`,
    asked: 'When the rains start in Nyeri', got: '2nd to 3rd week of October', check: 'Code makes sure the place and its dates sit in the same row.' },
  { id: 'maps', name: 'Maps', report: 'Kenya, page 3', link: `${KENYA}#page=3`,
    asked: 'The chance of more rain in most counties', got: '50% chance', check: 'The map is read twice. A chance is used only if both reads agree.' },
  { id: 'graphs', name: 'Charts', report: 'Kenya, page 17', link: `${KENYA}#page=17`,
    asked: 'Rain in Nyahururu, June to August', got: 'About 100 mm. The usual is about 400 mm', check: 'A second read looks at the chart again, and the answer asks you to check the page.' },
  { id: 'pictures', name: 'Pictures in a PDF', report: 'Southern Africa, page 6', link: `${SARCOF_32}#page=6`,
    asked: 'Rain in Comoros, March to May 2026', got: 'The usual amount, or less', check: 'Forecasts here are read twice and marked “check”.' },
  { id: 'scans', name: 'Scans and photos', report: 'Southern Africa, page 5', link: `${SARCOF_33}#page=5`,
    asked: 'Rain in Zone 1, October to December', got: 'The usual amount, or more', check: 'Code can’t check a scan, so every line is marked “check”. This example is a report page we turned into a scan.' }
];
const draw = (id) => `<svg viewBox="0 0 160 100" aria-hidden="true">${ART[id]}</svg>`;

export const KINDS_VIEW = `<h2>What it can read</h2><p>Press one to see a real example.</p>
<div class="kinds">${KINDS.map((k) => `<button type="button" data-kind="${k.id}" aria-controls="kindShown">${draw(k.id)}<b>${k.name}</b></button>`).join('')}</div>
<div id="kindShown" class="kindShown" aria-live="polite"></div>`;

/** Makes the drawings open their example, starting with the first. */
export function wireKinds(body) {
  const shown = body.querySelector('#kindShown'); if (!shown) return;
  const open = (k) => {
    body.querySelectorAll('[data-kind]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.kind === k.id));
    shown.innerHTML = `<dl><dt>We looked for</dt><dd>${k.asked}</dd><dt>It read</dt><dd class="got">${k.got}</dd></dl>
<dl><dt>How it’s checked</dt><dd>${k.check}</dd></dl>
<dl><dt>See the page</dt><dd><a class="cite" href="${k.link}" target="_blank" rel="noopener">${k.report}</a></dd></dl>`;
  };
  body.querySelectorAll('[data-kind]').forEach((b) => { b.onclick = () => open(KINDS.find((k) => k.id === b.dataset.kind)); });
  open(KINDS[0]);
}
