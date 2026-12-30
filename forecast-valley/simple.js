// The Simple view: flat faces and flat pictures, drawn as SVG from the same rules as the 3D view.
import { F, inWords, kinds, layout, towerHeight, DRIER, WETTER, chanceWords } from './picture.js';

const SUN = '<circle r="11" fill="#b85c00"/><path d="M0-20v5M0 15v5M-20 0h5M15 0h5M-14-14l3.5 3.5M10.500 10.500l3.500 3.500M14-14l-3.500 3.500M-10.500 10.500l-3.500 3.500" stroke="#b85c00" stroke-width="4" stroke-linecap="round"/>';
const CLOUD = '<path d="M-13 5a9 9 0 0 1 1-18 12 12 0 0 1 22 3 7.500 7.500 0 0 1 2 15z" fill="#fff"/><path d="M-8 11l-2 7M1 11l-2 7M10 11l-2 7" stroke="#fff" stroke-width="4" stroke-linecap="round"/>';
const SAME = '<path d="M-13-6h26M-13 7h26" stroke="#535c75" stroke-width="5"/>';
const TILE = [['#ffdf7a', SUN], ['#1677e6', CLOUD], ['#dbe4f7', SAME]];
const TONE = { blue: '#1677e6', gold: '#aebbd6', pale: '#ffb81f' };
const kindName = ['drier', 'wetter', 'usual'];

const tile = (kind) => `<rect x="-29" y="-29" width="58" height="58" rx="4" fill="${TILE[kind][0]}"/>${TILE[kind][1]}`;

/** The lesson picture. Shapes stay on the page and slide to their new places. */
export function makePicture(box) {
  box.innerHTML = `<svg viewBox="0 0 640 380" role="img"><g class="t">${'<g><rect rx="2" width="30"/></g>'.repeat(11)}</g><g class="p">${'<g></g>'.repeat(20)}</g><g class="l">${'<g><rect rx="3" height="32" y="-16"/><text y="6" text-anchor="middle"></text></g>'.repeat(3)}</g></svg>`;
  let depth = 72, first = true; box.firstChild.classList.add('still'); // the first picture appears in place
  const svg = box.firstChild, [T, P, L] = ['.t', '.p', '.l'].map((q) => [...svg.querySelector(q).children]);
  const X = (x) => 320 + x * 80, Z = (z) => 205 + z * depth, put = (g, x, y, s = 1) => { g.style.transform = `translate(${x}px, ${y}px) scale(${s})`; };
  return (s) => {
    const d = layout(s), tops = []; depth = s.lesson === 3 && !F.three ? 72 : 46;
    T.forEach((g, i) => {
      const t = d.towers?.[i], r = g.firstChild; g.style.opacity = t ? 1 : 0; if (!t) return;
      const h = towerHeight(t) * 98; tops[i] = 330 - h; put(g, X(t.x) - 15, 330 - h); r.setAttribute('height', h); r.setAttribute('fill', TONE[t.tone]);
    });
    P.forEach((g, i) => {
      const p = d.plots[i]; g.style.opacity = p ? 1 : 0; if (!p) return;
      if (g.dataset.kind !== String(p.kind)) { g.dataset.kind = p.kind; g.innerHTML = tile(p.kind); }
      put(g, X(p.x), Z(p.z), p.size * (d.pick === i ? 1.28 : 1.12));
    });
    ['a', 'b', 'c'].forEach((k, i) => {
      const l = d.labels[k], g = L[i]; g.style.opacity = l ? 1 : 0; if (!l) return;
      const text = g.lastChild; text.textContent = l.text; const w = text.getComputedTextLength() + 24; g.firstChild.setAttribute('width', w); g.firstChild.setAttribute('x', -w / 2);
      let x = X(l.x ?? 0), y = Z(l.z ?? 0.3) - (l.y ?? 0) * 50;
      if (l.tower !== undefined) { x = X(d.towers[l.tower].x); y = tops[l.tower] - 24; }
      if (l.plot !== undefined) { const p = d.plots[l.plot]; x = X(p.x); y = Z(p.z) - 36 * p.size - 26; }
      if (s.lesson === 3 && l.tower === undefined) y = 48; else if (s.lesson === 4 && s.trap === 1) y = 90;
      put(g, Math.max(w / 2 + 4, Math.min(636 - w / 2, x)), y);
    });
    if (first) { first = false; requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.remove('still'))); }
    const n = [0, 1, 2].map((k) => d.plots.filter((p) => p.kind === k).length);
    svg.setAttribute('aria-label', d.towers ? (s.lesson === 3 ? Object.values(d.labels).map((l) => l.text).join(', ') + '.' : 'Rain towers, one for each season.') : kindName.map((k, i) => (n[i] ? `${n[i]} ${k}` : '')).filter(Boolean).join(', ') + '.');
  };
}

/** One small tile for every season in the forecast, e.g. 7 suns and 3 clouds. */
export const tenTiles = (list = kinds(), words = inWords()) => { const wide = list.length > 10 ? 10 : 5; return `<svg viewBox="0 0 ${wide * 66} 134" role="img" aria-label="${list.length} seasons: ${words}">${list.map((k, i) => `<g transform="translate(${33 + (i % wide) * 66} ${33 + Math.floor(i / wide) * 68})">${tile(k)}</g>`).join('')}</svg>`; };
/** What Grace believes: one big tile. She gives a direction, not a number, so we never draw one. */
export function belief(expects) {
  const kind = { drier: DRIER, wetter: WETTER, normal: 2 }[expects];
  return `<svg viewBox="-32 -32 64 64" aria-hidden="true">${kind === undefined ? '<rect x="-29" y="-29" width="58" height="58" rx="4" fill="#dbe4f7"/><path d="M-8-8a8 8 0 1 1 11 8c-2.500 1-3 2.500-3 5" fill="none" stroke="#535c75" stroke-width="5" stroke-linecap="round"/><circle cy="13" r="3.200" fill="#535c75"/>' : tile(kind)}</svg>`;
}

/** The forecast as a picture: counted seasons, or one tile when the report gives words and no numbers. */
export const forecastPic = () => (F.counts ? tenTiles() : `<span class="oneTile">${[F.expects, ...(F.also || [])].map(belief).join('')}</span>`);
export const picWords = () => (F.counts ? `${F.n} seasons like this one: ${inWords()}.` : chanceWords() || 'It is not certain.');

/** Our own characters, photographed from the 3D farm. Grace's face shows how she feels. */
const MOOD = { happy: '-understood', confused: '-confused', worried: '-worried' };
export const face = (who, feeling) => `<img class="face ${who}" src="img/${who}${who === 'grace' ? MOOD[feeling] || '' : ''}.png" alt="">`;
