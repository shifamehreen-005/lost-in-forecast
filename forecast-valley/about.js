// The About page: the problem as a short comic, then how it works. Its Tech side is one architecture diagram.
import { tenTiles, belief, face } from './simple.js';
import { KINDS_VIEW, wireKinds } from './reading.js';
import { RESULTS_ONLINE, COSA, HELIOS, FARMER_STUDY } from './links.js';

const ARROW = '<svg class="arrow" viewBox="0 0 48 24" aria-hidden="true"><path d="M2 12h40M33 4l9 8-9 8"/></svg>';
const PAGE = '<svg class="paperIcon" viewBox="0 0 64 64" aria-hidden="true"><path d="M14 4h26l12 12v44H14z" fill="#fff" stroke="#111a44" stroke-width="3" stroke-linejoin="round"/><path d="M40 4v12h12" fill="none" stroke="#111a44" stroke-width="3" stroke-linejoin="round"/><path d="M22 46v-8M31 46V28M40 46V34" stroke="#1677e6" stroke-width="5"/></svg>';
const STUDY = `<a class="cite" href="${FARMER_STUDY}" target="_blank" rel="noopener">See the study</a>`;
const IDEA = `
<section class="hero"><div>
  <h1 tabindex="-1">A correct forecast can still be misunderstood</h1>
  <p>Grace is an AI coffee farmer. Explain the forecast to her first, and see what she understands before you talk to a real farmer.</p>
  <button type="button" class="main" data-go="practice">Explain it to Grace</button>
</div><div class="cast"><figure>${face('advisor')}<figcaption><b>You</b>Co-op advisor</figcaption></figure><figure>${face('grace')}<figcaption><b>Grace</b>AI coffee farmer</figcaption></figure><figure>${face('coach')}<figcaption><b>Coach</b>AI helper</figcaption></figure></div></section>
<section><h2>What goes wrong</h2>
  <ol class="comic">
    <li><div class="art tiles">${tenTiles([0, 0, 0, 0, 0, 0, 0, 1, 1, 1], '7 drier, 3 wetter')}</div><h3>The report</h3><p>Probably a drier season</p></li>${ARROW}
    <li><div class="art">${face('advisor')}</div><h3>The advisor</h3><p>“30 percent more rain”</p></li>${ARROW}
    <li class="lost"><div class="art">${face('grace')}${belief('wetter')}</div><h3>Grace, the farmer</h3><p>Expects a wet season</p></li>
  </ol><p class="fine aside">These numbers are from our practice example, not a real report.</p>
</section>
<section><h2>How it works</h2>
  <ol class="comic">
    <li><div class="art">${PAGE}</div><h3>Add a report</h3></li>${ARROW}
    <li><div class="art">${face('advisor')}</div><h3>Explain it</h3></li>${ARROW}
    <li><div class="art">${face('grace', 'confused')}</div><h3>See what Grace heard</h3></li>${ARROW}
    <li><div class="art">${face('coach')}</div><h3>Fix it with the coach</h3></li>
  </ol>
</section>
<section><h2>Why I built this</h2>
  <p>Co-op leaders run groups of coffee farmers. In a pilot in East Africa, they tried the Helios platform. They trusted its information more than they understood it.</p>
  <dl class="gap"><dt>Trusted its information</dt><dd><span style="width:84%"></span><b>8.4</b> out of 10</dd><dt>Understood its content</dt><dd class="low"><span style="width:66%"></span><b>6.6</b> out of 10</dd></dl>
  <p class="finding"><b>100%</b><span>of those surveyed said they would need <strong>more support</strong> to understand and use the platform.</span></p>
  <p class="fine"><b>Source:</b> COSA, “Ahead of the Weather”, November 2026. These are their own ratings. The study does not say how many people answered.</p><p class="studyLinks"><a class="cite" href="${COSA}" target="_blank" rel="noopener">See the COSA study</a> <a class="cite" href="${HELIOS}" target="_blank" rel="noopener">See the Helios article</a></p>
  <h3 class="also">Farmers can misread it too</h3>
  <p>A study with 73 farmers tested this sentence: “In the next 3 months, the probability of exceeding median rainfall is 30%.”</p>
  <div class="study" role="img" aria-label="56% understood it. 29% expected a wetter season."><span class="got"><b>56%</b> understood it</span><span class="not"><b>29%</b> expected a wetter season</span><span></span></div>
  <p class="fine"><b>Source:</b> Coventry and Dalgleish, 2014, International Journal of Climatology. Its summary does not say what the rest thought. ${STUDY}</p>
</section>`;

/* The architecture: two flows, read left to right. Boxes name the real file; arrows name the data. */
const W = 168, H = 108, GAP = 84, R1 = 36, R2 = 236, R3 = 376, LOOP = 516, at = (col) => col * (W + GAP), mid = (col) => at(col) + W / 2;
const who = (name) => `<image href="img/${name}.png" x="${W / 2 - 33}" y="0" width="66" height="66"/>`, icon = (d) => `<g transform="translate(${W / 2} 34)" class="icon">${d}</g>`;
const DOC = icon('<path d="M-15-21h20l10 10v32h-30z"/><path d="M-7 12V5M0 12V-3M7 12V1"/>'), BOT = icon('<path d="M0-22v7"/><rect x="-20" y="-15" width="40" height="30" rx="6"/><path d="M-8-3v5M8-3v5"/>'), CODE = icon('<path d="M-11-11l-12 11 12 11M11-11l12 11-12 11M5-16l-10 32"/>');
const SKY = `<g transform="translate(${W / 2 - 44} 14)"><svg width="88" height="40" viewBox="0 0 140 64"><svg width="64" height="64">${belief('drier')}</svg><svg x="74" width="64" height="64">${belief('wetter')}</svg></svg></g>`;
const box = (col, y, kind, art, name, file) => `<g transform="translate(${at(col)} ${y})"><rect class="${kind}" width="${W}" height="${H}" rx="6"/>${art}<text x="${W / 2}" y="82" class="name">${name}</text><text x="${W / 2}" y="99">${file}</text></g>`;
const link = (col, y, data) => `<path d="M${at(col) + W} ${y + H / 2}h${GAP - 3}"/><text x="${at(col) + W + GAP / 2 - 2}" y="${y + H / 2 - 9}">${data}</text>`;
// The first flow has six boxes, so they are a little narrower
const W6 = 148, STEP = (at(4) + W - W6) / 5, END = STEP * 5 + W6 / 2;
const box6 = (col, kind, art, name, file) => `<g transform="translate(${STEP * col} ${R1})"><rect class="${kind}" width="${W6}" height="${H}" rx="6"/><g transform="translate(${(W6 - W) / 2} 0)">${art}<text x="${W / 2}" y="82" class="name">${name}</text><text x="${W / 2}" y="99">${file}</text></g></g>`;
const link6 = (col, data) => `<path d="M${STEP * col + W6} ${R1 + H / 2}h${STEP - W6 - 3}"/><text x="${STEP * col + (W6 + STEP) / 2 - 3}" y="${R1 + H / 2 - 9}">${data}</text>`;
const MAP = `<svg class="map" viewBox="-4 0 1184 544" role="img" aria-label="Two flows. Reading a report: code gets the words of each page and draws the pages that hold pictures, an AI reader finds the outlook, code checks its quotes, a second AI reads the quotes blind, and the result is saved as the forecast. One try: the advisor's words go to Grace, who never sees the forecast, and to a fact check, which does. Code compares Grace's answer with the forecast. On a miss, the coach explains, and its suggestion is checked before the advisor sees it.">
<defs><marker id="tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0l10 5-10 5z"/></marker></defs>
<text x="0" y="20" class="flow">1. Read a report</text><text x="0" y="220" class="flow">2. Each try</text>
<g class="links">${link6(0, 'file')}${link6(1, 'pages')}${link6(2, 'quotes')}${link6(3, 'found')}${link6(4, 'agreed')}${link(0, R2, 'words')}${link(1, R2, 'answer')}${link(2, R2, 'miss')}${link(3, R2, 'fix')}
<path d="M${END} ${R1 + H}V184H${mid(2)}V${R2 - 3}"/><path d="M${mid(3)} 184V${R2 - 3}"/><text x="${(mid(3) + mid(4)) / 2}" y="175">forecast</text>
<path d="M${at(0) + W + 20} ${R2 + H / 2}V${R3 + H / 2}H${at(1) - 3}"/><path d="M${at(1) + W} ${R3 + H / 2}H${mid(2) - 30}V${R2 + H + 3}"/><text x="${at(1) + W + 50}" y="${R3 + H / 2 - 9}">false claims</text>
<path d="M${mid(4)} ${R2 + H}V${LOOP}H${mid(0)}V${R2 + H + 3}"/><path class="join" d="M${mid(2) + 30} ${R2 + H}V${LOOP}"/><text x="${mid(2) + 62}" y="${R3 + 20}">match</text><text x="${mid(3)}" y="${LOOP + 20}">result</text></g>
${box6(0, 'data', DOC, 'Report', 'any kind above')}${box6(1, 'code', CODE, 'Get the pages', 'pages.py')}${box6(2, 'ai', BOT, 'Reader', 'reader.py')}${box6(3, 'code', CODE, 'Quote check', 'quotes.py')}${box6(4, 'ai', BOT, 'Blind re-read', 'reader.py')}${box6(5, 'data', SKY, 'Forecast', 'JSON')}
${box(0, R2, 'data', who('advisor'), 'Advisor', 'browser')}${box(1, R2, 'ai', who('grace'), 'Grace', 'never sees the forecast')}${box(2, R2, 'code', CODE, 'Judge', 'compare.py')}${box(3, R2, 'ai', who('coach'), 'Coach', 'coach.py')}${box(4, R2, 'ai', who('grace-understood'), 'Coach check', 'a fresh Grace, and facts')}
${box(1, R3, 'ai', BOT, 'Fact check', 'sees the forecast')}
</svg>`;
/* The other things the Report page does. They work the same way, so they share one flow. */
const ASK = icon('<path d="M-22-17h44v28H-4l-10 10V11h-8z"/><path d="M-5-7a5 5 0 1 1 6 5v3M1 6v.5"/>'), TICK = icon('<path d="M-22-17h44v28H-4l-10 10V11h-8z"/><path d="M-8-3l6 6 11-11"/>');
const ASK_MAP = `<svg class="map" viewBox="-4 0 1184 178" role="img" aria-label="A third flow. You ask the report a question or ask for its main points. Claude answers with quotes, code checks the quotes, and a second read looks for mistakes. If it finds one, Claude gets one more try. What passes is shown with its page.">
<text x="0" y="20" class="flow">3. Ask the report, or get its main points</text>
<g class="links">${link(0, R1, 'question')}${link(1, R1, 'quotes')}${link(2, R1, 'found')}${link(3, R1, 'passed')}<path d="M${mid(3)} ${R1 + H}v28H${mid(1)}v-25"/></g><text x="${mid(2)}" y="${R1 + H + 22}">mistake: one more try</text>
${box(0, R1, 'data', ASK, 'You', 'question or main points')}${box(1, R1, 'ai', BOT, 'Answerer', 'ask_report.py, learn.py')}${box(2, R1, 'code', CODE, 'Quote check', 'quotes.py')}${box(3, R1, 'ai', BOT, 'Second read', 'looks for mistakes')}${box(4, R1, 'data', TICK, 'Answer', 'with its page')}
</svg>`;
const TECH = `${KINDS_VIEW}<h2>How it works, step by step</h2><ul class="key"><li class="ai">Claude call</li><li class="code">Plain code</li><li class="data">Data or person</li></ul>${MAP}
${ASK_MAP}
<p class="fine">What can’t be proven is left out or marked “check”.</p>
<dl class="facts"><dt>Stack</dt><dd>Claude Opus 5.6, Python, Pydantic, plain JavaScript, Three.js</dd><dt>API key</dt><dd>Online, each visitor uses their own. It is never saved, and is deleted after 30 minutes without use</dd></dl>`;

/* Every number here comes from a saved run in grace/results, or a script that prints its result (check_cites.py, try_facts.py, try_topics.py). Change them only together with a new run. */
const pic = (name) => `<img src="img/${name}.png" alt="">`, sign = (art) => `<svg viewBox="52 6 64 56" aria-hidden="true">${art}</svg>`;
const RESULTS = [
  [sign(BOT), 'Reader', '10 official reports, marked against answers written from each one. They include a table of start and end dates.', '146 of 146', 'right', 'This checks rain, place and dates. We once found a wrong chance: it said 76 to 90% for most of Kenya, but the map says 50%. Our own answers had the same mistake. Both are fixed.', '30 Dec 2026, reader-20261230-134631.json and -134741.json'],
  [sign(DOC), 'Maps, charts, scans', '11 map questions, 9 chart questions, 11 facts on picture pages, 15 zones from a scan and a photo.', '46 of 46', 'read right', 'A whole season was once missed because its page was a picture. Now the tool looks for such pages.', '30 Dec 2026, ask-20261230-135814.json, reader-20261230-134741.json and pictures-20261230-141849.json'],
  [sign(CODE), 'Page links', 'Every link whose words code can check, in the same 10 reports.', '210 of 210', 'on the right page', 'At first, 88 of 157 rain links opened the wrong page. We fixed that and tested again.', '30 Dec 2026, check_cites.py'],
  [sign(ASK), 'Questions', '177 questions about the 10 reports. Many are traps.', '177 of 177', 'right', 'Code marked 175 right. The other 2 used different words for the same answer, and were right when compared with the page.', '30 Dec 2026, ask-20261230-135814.json'],
  [pic('grace'), 'Grace', '36 explanations, clear and confusing, 3 times each.', '108 of 108', 'as expected', 'She nearly always answers the same way. Real farmers vary more. She and the coach also turned down all 60 off-topic messages.', '30 Dec 2026, step2-20261230-135238.json and try_topics.py'],
  [sign(CODE), 'Judge, fact check', '137 true and false explanations for 11 places.', '137 of 137', 'right', 'Told "the usual rain, or more", Grace often said she was unsure, though she had understood. We fixed that. In a harder test, the fact check caught 19 false sentences and left 16 true ones alone, 3 times each.', '30 Dec 2026, practice-20261230-135617.json and try_facts.py'],
  [pic('coach'), 'Coach', 'Its fix for each of 82 explanations that went wrong, told to a fresh Grace.', '82 of 82', 'understood', 'Earlier runs had no safe fix for up to 8 of them, and then it shows none. It also answered 63 of 65 questions about reports as we expected.', '30 Dec 2026, practice-20261230-135617.json'],
];
const PROOF = `<table class="proof"><thead><tr><th>Part</th><th>How we tested it</th><th>Result</th><th>What we learned</th></tr></thead><tbody>${RESULTS.map(([art, part, how, score, unit, learned, file]) => `<tr><th scope="row">${art}<span>${part}</span></th><td>${how}</td><td><b>${score}</b> ${unit}</td><td>${learned}<small><b>Source:</b> our run, ${file}</small></td></tr>`).join('')}</tbody></table>
<p class="limit"><b>Not proven yet:</b> AI wrote and checked the right answers. No person has scored them, and no advisor or farmer has tried this.</p><p class="studyLinks"><a class="cite" href="${RESULTS_ONLINE}" target="_blank" rel="noopener">See every test case</a></p>`;

function drawTech(body, tab = 'map') {
  body.innerHTML = `<section><h1 tabindex="-1">Architecture</h1><p>Grace never gets the forecast. Code, not AI, compares what she heard with it.</p>
<div class="chips techTabs"><button type="button" data-tab="map" aria-pressed="${tab === 'map'}">How it works</button><button type="button" data-tab="proof" aria-pressed="${tab === 'proof'}">Test results</button></div>${tab === 'map' ? TECH : PROOF}</section>`;
  wireKinds(body);
  body.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { drawTech(body, b.dataset.tab); body.querySelector(`[data-tab=${b.dataset.tab}]`).focus(); }; });
}
/** side is 'about' or 'tech', and tab is which half of Tech to open. */
export function drawAbout(side, go, tab) {
  const box = document.getElementById('aboutBody'), tech = side === 'tech', button = document.getElementById('tech');
  if (tech) drawTech(box, tab); else box.innerHTML = IDEA; document.getElementById('about').scrollTop = 0;
  button.textContent = tech ? 'Back' : 'See the tech'; button.onclick = () => go(tech ? 'about' : 'tech');
  box.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
  box.querySelector('h1').focus({ preventScroll: true });
}
