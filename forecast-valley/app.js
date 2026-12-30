// Runs the page. Practice with Grace is the main mode; Learn is the helper beside it.
// Both views (Simple and 3D) show the same moment: `now` holds it, and show() draws it.
import { F, GROUPS, LESSON, WETTER, kinds, layout, pickSeason, seasons } from './picture.js';
import { askCoach, choice, choiceKey, correctIt, explainForecast, getLibrary, tellPoint } from './forecast.js';
import { setUpKey } from './key.js';
import { drawReport, onReport, forPlace } from './report.js';
import { reportLessons } from './lessons.js';
import { stopWalk, briefOf, proof } from './explain.js';
import { HABITS, habitOf, inOrder } from './habits.js';
import { speech } from './voice.js';
import { drawAbout } from './about.js';
import { addFooters } from './footer.js';
import { makeTests, testName } from './tests.js';
import { makePanels } from './panels.js';
import { $, el, button } from './dom.js';
import { makePicture, belief, face, forecastPic } from './simple.js';

const drawPicture = makePicture($('picture'));
const now = { mode: 'practice', phase: 'ask', heard: null, coachReady: false };
const L = { lesson: 0, part: 0, sort: 0, wet: 3, last: null, dry: 0, rain: 0, same: 0, group: 0, trap: 2 };
const X = { all: [], list: [], at: 0, guess: null, right: 0, done: 0 }; // the 36 examples
const FULL = ['about', 'tech', 'report']; // pages that use the whole screen
let study = null; // the report whose main points are being practised, or null for one place's rain forecast
const point = () => (study && !testing ? study.points[study.at] : null);
let stage = null, view = 'simple', turn = 0, voiceOn = false;

const EXPECTS = { wetter: 'a wetter season', drier: 'a drier season', normal: 'a usual season', unsure: "She can't tell yet" };
const SURE = { certain: ', and she is certain', likely: ', but she knows it could change', unsure: ', but she is not sure' };
const TITLE = { match: 'She understood you', wrong_direction: 'She heard something else', too_certain: 'She thinks it is a promise', unsure: 'She is still not sure', wrong_amount: 'She got the season right, but one part is wrong' };
const HEART = { match: 'You gave her the likely side and left room for surprise.', wrong_direction: 'This happens to many people. Let me see which words did it.', too_certain: 'You got the direction across. Let me see how to leave room for surprise.', unsure: "It's good that she told you. Let me see what was missing." };
const safe = (text) => { const d = document.createElement('div'); d.textContent = text; return d.innerHTML; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* What Grace says, in either view */
function graceSays() {
  if (now.mode === 'learn' && L.lesson === LESSON.examples && X.guess !== null) { const g = X.list[X.at].grace; return g ? `<div class="thinks">${belief(g.expects)}${g.expects === 'unsure' ? 'What should I expect?' : safe('I expect ' + EXPECTS[g.expects])}</div>${safe(g.reply)}` : ''; }
  if (now.mode !== 'practice') return '';
  if (now.phase === 'listening') return 'Mm, let me think about that…';
  if (!now.heard) return safe(point()?.question || 'What does the season look like for my coffee?');
  const a = now.heard.answer; if (now.heard.point) return safe(a.reply);
  return `<div class="thinks">${belief(a.expects)}${a.expects === 'unsure' ? 'What should I expect?' : safe('I expect ' + EXPECTS[a.expects])}</div>${safe(a.reply)}`;
}
const graceIsHere = () => [LESSON.groups, LESSON.examples].includes(L.lesson); // the two lessons that show her, in 3D
const moodOf = (a, verdict) => (a.expects === 'wetter' || verdict === 'match' ? 'happy' : verdict === 'too_certain' ? 'worried' : 'confused');

/* Simple view */
function showSimple() {
  if (FULL.includes(now.mode)) return;
  const learn = now.mode === 'learn', example = learn && L.lesson === LESSON.examples; $('picture').hidden = !learn || example; $('talk').hidden = !example; $('flat').hidden = !learn;
  if (example) {
    const c = X.list[X.at], g = c?.grace, m = !g ? 'calm' : g.understood ? 'calm' : g.expects === 'wetter' ? 'happy' : g.expects === 'drier' ? 'worried' : 'confused';
    $('talk').innerHTML = c ? `<div class="person">${face('advisor')}<div class="bubble">${safe(c.explanation)}</div></div>` + (X.guess !== null && g ? `<div class="person">${face('grace', m)}<div class="bubble">${graceSays()}</div></div>` : '') : ''; return;
  }
  if (learn) return drawPicture(L);
}

/* 3D view: the stage plays the same moment with bodies and camera */
function show3d(what) {
  const { grace, advisor, coach } = stage.people, h = now.heard;
  $('says').innerHTML = graceSays(); $('says').hidden = !$('says').innerHTML || (what === 'coach' && innerWidth <= 860); // on a phone Grace is out of the picture here
  $('tagAdvisor').hidden = now.mode !== 'practice'; $('tagCoach').hidden = false; $('tagGrace').hidden = now.mode === 'learn' && !graceIsHere();
  grace.root.visible = now.mode === 'practice' || graceIsHere(); // no half-cut Grace at the edge of a lesson
  if (now.mode === 'learn') {
    const d = layout(L);
    [['la', 'a'], ['lb', 'b'], ['lc', 'c']].forEach(([id, k]) => { $(id).hidden = !d.labels[k]; $(id).textContent = d.labels[k]?.text || ''; });
    stage.diagrams.show(d); stage.world.setWeather('calm'); stage.shoot(graceIsHere() ? 'reacts' : 'lesson'); coach.pose('point'); coach.talk(2.5); coach.boards(false);
    if (L.lesson === LESSON.groups) stage.moment(F.three ? 'ready' : ['wait', 'confused', 'plant'][L.group]);
    if (L.lesson === LESSON.examples) { const g = X.guess !== null && X.list[X.at].grace; stage.moment(!g ? 'ready' : g.understood ? 'wait' : g.expects === 'wetter' ? 'plant' : g.expects === 'drier' ? 'worried' : 'confused'); }
    return;
  }
  ['la', 'lb', 'lc'].forEach((id) => { $(id).hidden = true; });
  if (!h) {
    stage.world.setWeather('calm'); stage.shoot('meet'); coach.pose('idle'); coach.boards(false); stage.face('grace');
    if (now.phase === 'listening') { grace.pose('listen'); advisor.pose('talk'); advisor.talk(3); } else { stage.moment('ready'); advisor.pose('talk'); }
    return;
  }
  const { answer: a, verdict } = h;
  if (what === 'react') {
    stage.world.setWeather({ wetter: 'wet', drier: 'dry' }[a.expects] || 'calm'); stage.shoot('farm'); coach.boards(false); stage.face('grace');
    advisor.pose(verdict === 'match' ? 'cheer' : 'listen'); grace.talk(Math.min(5, a.reply.length / 18));
    stage.moment(a.expects === 'wetter' ? 'plant' : verdict === 'match' ? 'settle' : a.expects === 'drier' ? 'worried' : 'confused');
  } else { // the advisor turns to the coach
    stage.shoot('coach'); stage.face('coach');
    if (now.coachReady) { coach.pose('point'); coach.boards(!h.point); coach.talk(4); advisor.pose('listen'); } else { coach.pose('think'); advisor.pose('ask'); advisor.talk(1.5); }
  }
}
function show(what) { if (view === '3d' && stage) show3d(what); else showSimple(); }

/* Practice: a chat that keeps every try, so the advisor can see what changed */
const NAME = { grace: 'Grace', coach: 'Coach' }, ROLE = { grace: 'AI coffee farmer', coach: 'AI helper' };
let busy = false;
function say(who, html, feeling) {
  const m = document.createElement('div'); m.className = `msg ${who}`;
  m.innerHTML = who === 'you' ? `<div class="text">${html}</div>` : `<div class="avatar">${face(who, feeling)}</div><div class="text"><b>${NAME[who]} <small>${ROLE[who]}</small></b>${html}</div>`;
  $('thread').append(m); toEnd(); return m;
}
const typing = (who) => say(who, '<p class="dots" role="img" aria-label="Thinking"><i></i><i></i><i></i></p>', who === 'grace' ? 'listen' : 'calm');
const toEnd = () => { $('thread').scrollTop = $('thread').scrollHeight; };
const para = (text) => `<p>${safe(text)}</p>`;
const expects = (a) => (a.expects === 'unsure' ? EXPECTS.unsure : EXPECTS[a.expects][0].toUpperCase() + EXPECTS[a.expects].slice(1) + SURE[a.how_sure]);

const youMsg = (words, test) => say('you', (test ? `<small>Test: ${safe(testName(test))}</small>` : '') + safe(words));
const graceMsg = ({ answer: a, verdict, point: p }) => p ? say('grace', para(a.reply), verdict === 'match' ? 'happy' : 'confused') : say('grace', `${para(a.reply)}<p class="hint">${belief(a.expects)}<span>${safe(expects(a))}.</span></p>`, moodOf(a, verdict));
/** Mark the words that caused it inside the advisor's own message, so there is less to read. */
function markWords(words) {
  const box = [...$('thread').querySelectorAll('.msg.you .text')].pop(), node = [...(box?.childNodes || [])].find((n) => n.nodeType === 3 && n.data.toLowerCase().includes(words.toLowerCase())); if (!node) return false;
  const hit = node.splitText(node.data.toLowerCase().indexOf(words.toLowerCase())), m = document.createElement('mark'); hit.splitText(words.length); hit.replaceWith(m); m.append(hit); return true;
}
function coachMsg({ words, test, verdict, point: p, coach: c }) {
  if (verdict === 'match') { const m = say('coach', `<p><b>${TITLE.match}.</b> ${safe(p ? c.problem : '')}</p>`); if (p) nextPoint(m); return m; }
  if (!c) return null;
  const marked = c.cause_words && markWords(c.cause_words), m = say('coach', `<p><b>${p ? (c.cause_words ? 'One part is wrong' : 'She did not get it yet') : TITLE[verdict]}.</b> ${safe(c.problem || HEART[verdict])}</p>${c.cause_words && !marked ? `<p>The words that did it: “${safe(c.cause_words)}”</p>` : ''}`), row = el('div', '', 'starts');
  const add = (name, act) => { const b = button(name, '', () => act(b)); row.append(b); };
  if (!test) add('Try again', () => { $('words').value = words; grow(); $('words').focus(); });
  if (c.better_sentence) add('Show me a clearer way', (b) => { const p = el('p', `“${c.better_sentence}”`, 'quote'); row.before(p); b.remove(); p.scrollIntoView({ block: 'nearest' }); });
  if (row.children.length) m.querySelector('.text').append(row); toEnd(); return m;
}

/* Tries are kept in this tab only, so a refresh doesn't lose them. Closing the tab clears them. */
let tries = []; const recall = () => { try { tries = JSON.parse(sessionStorage.getItem('tries-' + choiceKey())) || []; } catch { tries = []; } };
const SHORT = { match: 'Understood', wrong_direction: 'Heard something else', too_certain: 'Too certain', unsure: 'Not sure', wrong_amount: 'One part is wrong' };
function keep(list = tries, key = choiceKey()) {
  try { sessionStorage.setItem('tries-' + key, JSON.stringify(list)); } catch { /* private window */ }
  listTries();
}
/* Ready-made tests stay on the Tests page, so an advisor's own practice holds only their own words. */
const mine = () => (point() ? study.tries[study.at] || [] : tries.filter((t) => !!t.test === testing));
/* The report's main points: pick one, explain it, go to the next. */
const done = (i) => (study.tries[i] || []).some((t) => t.verdict === 'match');
function pickPoint(i) { if (busy) return; study.at = i; $('words').value = ''; $('tellError').textContent = ''; drawThread(); ready(true); if (mine().length) toEnd(); }
function drawPointList() {
  const list = $('pointList'); list.hidden = !point(); list.replaceChildren(); if (!point()) return;
  study.points.forEach((p, i) => { const li = el('li'), b = button((done(i) ? '\u2713 ' : '') + p.topic, 'link', () => pickPoint(i)); if (done(i)) b.setAttribute('aria-label', `${p.topic}, done`); if (i === study.at) b.setAttribute('aria-current', 'true'); li.append(b); list.append(li); });
}
function nextPoint(m) {
  const next = study.points.findIndex((_, i) => !done(i)); if (next < 0) { m.querySelector('.text').insertAdjacentHTML('beforeend', '<p>That was every point in the report. Well done.</p>'); return; }
  const row = el('div', '', 'starts'); row.append(button(`Next: ${study.points[next].topic}`, '', () => pickPoint(next))); m.querySelector('.text').append(row); toEnd();
}
function drawThread() { opening(); mine().forEach((t) => { youMsg(t.words, t.test); graceMsg(t); coachMsg(t); }); listTries(); }
function listTries() { $('newChat').hidden = testing || !mine().length; $('showForecast').hidden = testing; $('showExample').hidden = testing || !!point(); $('showForecast').textContent = point() ? 'Remind me of the point' : 'Show me the forecast'; }
function opening() { $('thread').replaceChildren(); drawPointList(); say('grace', para(point()?.question || 'What does the season look like for my coffee?')); $('thread').scrollTop = 0; }
/* Help waits until it is asked for, so people try in their own words first. */
$('showForecast').onclick = async () => {
  const p = point(); if (p) { const m = say('coach', `${para(p.say)}${p.place ? `<p class="fine">${safe(forPlace(p.place))}</p>` : ''}`); m.querySelector('.text').append(proof(study.id, p)); toEnd(); return; }
  const b = briefOf(await getLibrary()); say('coach', `<p><b>${safe(b.head)}.</b> ${safe(b.sure)}</p><div class="pic">${forecastPic()}</div>`); };
$('showExample').onclick = () => {
  const m = say('coach', '<p>You could start with:</p>'), row = el('div', '', 'starts');
  [F.lead === 'Higher chance than normal' ? 'This season has a higher chance than normal of' : 'Most likely this season will be', ...(F.n ? [`Think of ${F.n === 20 ? 'twenty' : 'ten'} seasons like this one.`] : []), 'Nobody can promise the rain, but'].forEach((t) => row.append(button(t.replace(/\.$/, '') + '…', '', () => { $('words').value = t + ' '; grow(); $('words').focus(); })));
  m.querySelector('.text').append(row); toEnd();
};

function ready(focus) {
  turn++; Object.assign(now, { phase: busy ? 'listening' : 'ask', heard: null, coachReady: false }); $('replay').hidden = true; show();
  if (focus) $('words').focus();
}
function grow() { const w = $('words'); w.style.height = 'auto'; w.style.height = Math.min(140, w.scrollHeight) + 'px'; $('send').disabled = busy || !w.value.trim(); }
$('words').oninput = grow;
$('words').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!$('send').disabled) $('tell').requestSubmit(); } };
$('tell').onsubmit = (e) => { e.preventDefault(); const words = $('words').value.trim(); if (!words || busy) return; $('words').value = ''; tell(words); };
/** Send one explanation through Grace, the judge and the coach. A test takes exactly the same path. */
async function tell(words, test) {
  if (busy) return;
  const id = ++turn, here = () => id === turn && now.mode === 'practice';
  const about = test ? null : study, at = about?.at, stillShown = () => !!test === testing && sent.isConnected && log === tries && (!!test || (study === about && (!about || study.at === at)));
  const log = tries, key = choiceKey(), forecast = choice(); // another region may be chosen before the answer comes
  busy = true; $('tellError').textContent = ''; $('replay').hidden = true; running = test || null; testError = null; grow(); const sent = youMsg(words, test); tests.draw();
  Object.assign(now, { phase: 'listening', heard: null, coachReady: false }); show();
  let dots = typing('grace');
  const settle = () => { dots?.remove(); dots = null; };
  const turnToCoach = (ms) => wait(ms).then(() => { if (here()) { now.phase = 'coach'; show('coach'); } });
  try {
    if (about) {
      const got = await tellPoint(about.id, at, words), verdict = got.good ? 'match' : 'unsure', answer = { reply: got.reply, expects: 'unsure', how_sure: 'unsure' };
      const entry = { words, point: true, answer, verdict, coach: { problem: got.note, cause_words: got.words, better_sentence: got.better } };
      settle(); (about.tries[at] ||= []).push(entry);
      if (here()) { Object.assign(now, { heard: { words, answer, verdict, point: true }, phase: 'heard', coachReady: true }); show('react'); }
      if (stillShown()) { drawPointList(); listTries(); graceMsg(entry); coachMsg(entry); }
      readAloud(got.reply); if (!got.good) turnToCoach(view === '3d' ? 3400 : 0);
    } else {
      const got = await explainForecast(words), a = got.answer;
      settle();
      if (here()) Object.assign(now, { heard: { ...got, words }, phase: 'heard' });
      const entry = { words, test, answer: a, verdict: got.verdict, coach: null }; running = null; log.push(entry); keep(log, key); tests.draw(); if (stillShown()) graceMsg(entry);
      if (here()) { show('react'); $('replay').hidden = false; } readAloud(a.reply);
      if (got.verdict === 'match') { if (stillShown()) coachMsg(entry); }
      else {
        // Ask straight away, but in 3D let Grace finish her moment before the advisor turns to the coach.
        if (stillShown()) dots = typing('coach');
        const [c] = await Promise.all([correctIt(words, a, forecast), turnToCoach(view === '3d' ? 3400 : 500)]);
        settle(); if (here()) { now.coachReady = true; show('coach'); }
        entry.coach = c; keep(log, key); if (stillShown()) coachMsg(entry);
      }
    }
  } catch (error) {
    settle(); if (running) testError = { id: test, message: error.message }; else $('tellError').textContent = error.message;
    if (!now.heard) { if (!test) $('words').value ||= words; if (here()) { now.phase = 'ask'; show(); } }
  }
  busy = false; running = null; grow(); tests.draw(); if (!stillShown()) { if (log !== tries && key === choiceKey()) recall(); drawThread(); toEnd(); } if (now.mode === 'practice' && !test) $('words').focus({ preventScroll: true });
}
async function replay() {
  if (!now.heard) return;
  const id = turn; show('react');
  if (now.heard.verdict !== 'match') { await wait(3600); if (id === turn && now.phase === 'coach') show('coach'); }
}
$('replay').onclick = replay;
$('newChat').onclick = () => { if (busy) return; if (point()) { study.tries[study.at] = []; drawThread(); ready(true); return; } tries = tries.filter((t) => t.test); keep(); drawThread(); ready(true); };
let running = null, testing = false, testError = null, shares = [], panels = null;
const tests = makeTests($('tests'), tell, () => ({ tries, busy, running, error: testError, words: SHORT }));
/** Load the chosen forecast, then redraw everything that shows it. */
async function loadForecast() {
  let lib, failed = ''; try { lib = await getLibrary(); } catch (error) { failed = error.message; }
  Object.assign(L, { lesson: 0, part: 0, sort: 0, wet: 3, last: null, dry: 0, rain: 0, same: 0, group: Math.min(5, choice().place ?? 0), trap: 2 }); Object.assign(X, { all: [], list: [], at: 0, guess: null });
  shares = (lib?.report?.places || []).slice(0, 6).filter((p) => p.below !== null).map((p) => [p.below, p.normal, p.above]);
  LESSONS = F.three ? reportLessons(L, live, lib.report.places, lib.forecast.period, lib.report.normal_means) : SAMPLE_LESSONS; listLessons(); stage?.people.coach.repaint();
  $('tellError').textContent = ''; recall(); drawThread(); tests.load(); $('tellError').textContent = failed;
}
onReport(loadForecast, (s) => { study = s; go('practice'); }, (s) => { // a new report's points are ready, or a new report was opened
  study = s; if (now.mode === 'practice' && !busy && !$('words').value) { drawThread(); ready(); }
});

/* Voice */
function readAloud(text) {
  if (!voiceOn || !window.speechSynthesis) return;
  speechSynthesis.cancel(); (text.match(/[^.!?]+[.!?]*\s*/g) || []).forEach((s) => speechSynthesis.speak(speech(s))); // sentence by sentence, so it pauses to breathe
}
$('sound').onclick = () => { voiceOn = !voiceOn; $('sound').setAttribute('aria-pressed', voiceOn); $('sound').title = voiceOn ? 'Stop reading aloud' : 'Read answers aloud'; $('sound').setAttribute('aria-label', $('sound').title); if (!voiceOn) speechSynthesis.cancel(); };
if (!window.speechSynthesis) $('sound').hidden = true;
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
if (Speech) {
  const mic = new Speech(); let on = false, before = ''; mic.lang = 'en'; mic.interimResults = true; mic.continuous = true;
  $('mic').hidden = false;
  $('mic').onclick = () => { if (on) return mic.stop(); before = $('words').value.trim(); try { mic.start(); } catch { /* already starting */ } };
  mic.onstart = () => { on = true; $('mic').title = 'Stop'; $('mic').setAttribute('aria-label', 'Stop'); $('mic').setAttribute('aria-pressed', true); };
  mic.onend = () => { on = false; $('mic').title = 'Speak'; $('mic').setAttribute('aria-label', 'Speak'); $('mic').setAttribute('aria-pressed', false); };
  mic.onresult = (e) => { $('words').value = [before, ...[...e.results].map((r) => r[0].transcript.trim())].filter(Boolean).join(' ').slice(0, 600); grow(); };
  mic.onerror = (e) => { $('tellError').textContent = e.error === 'not-allowed' ? 'The microphone is blocked. You can type instead.' : "I couldn't hear that. Try again, or type instead."; };
  $('tell').addEventListener('submit', () => { if (on) mic.stop(); });
}

/* Learn */
const PARTS = [
  ['“30% chance”', 'It is a chance for the season ahead: March to May 2027. It is not a change since last year. Picture 10 seasons with this same forecast: about 3 get more rain than usual (clouds) and 7 get less (suns).'],
  ['“more rain than the median”', 'More than when? More than a usual March to May. Here are 11 past ones, 2016 to 2026, lined up by rain. The middle one is the median. Real reports often use 30 years.'],
  ['“this season”', 'All the rain in March, April and May, added together. It cannot tell you about one month, one week or one day.'],
  ['What it leaves out', 'It does not say how much rain, which place, or which days. If a farmer asks, say “the forecast does not tell us that.”']
];
const GROUP_NOTE = ['Drier has the most seasons. Grace waits and saves water. Waiting is good farming too.', 'All about the same, so the report is not leaning. Say so, and do not guess.', 'Wetter has the most seasons. In this story, Grace gets her seedlings ready. Too much rain can still cause trouble.'];
const TRAPS = [['We will get 30% more rain', 'Not this one. 30% tells you how often, not how much.'], ['30% of the farms get more rain', 'Not this one. It counts seasons, not farms.'], ['3 seasons in 10 like this turn out wetter', 'Yes! The other 7 turn out drier. Drier is more likely, but wetter can still happen.'], ['It will be dry, for sure', 'Not this one. 3 in 10 still turn out wetter. Likely is not a promise.']];
const cloudTruth = 'A sun means less rain than the middle season, not a season with no rain. A cloud means more than the middle, not rain every day.';
let LESSONS = [];
const SAMPLE_LESSONS = [
  { title: 'Turn the report into a picture', text: 'Our example says: “30% chance of more rain than the median this season.” It names no months, so let’s say March to May 2027.', buttons: () => PARTS.map((p, i) => [p[0], () => ({ part: i }), L.part === i]), note: () => PARTS[L.part][1], truth: () => (L.part === 1 ? 'Exact: 5 bars on each side of the middle. Made up: the bar heights. They are not real rain records for those years.' : L.part === 0 ? 'The 30% and the months are our practice example, not a real report. Exact: 3 clouds out of 10 is 30%. ' + cloudTruth : 'This is a drawing of an idea. It has no numbers in it.') },
  { title: '“Median” is the middle season', text: 'Each bar is all the rain from one March to May, 2016 to 2026. Taller means more rain.', buttons: () => [['Line them up, short to tall', () => ({ sort: 1 }), L.sort === 1], ['Find the one in the middle', () => ({ sort: 2 }), L.sort === 2], ['Mix them up again', () => ({ sort: 0 }), false]], note: () => ['In order of year, 2016 to 2026. Some years were wet and some were dry.', 'Now in order of rain: driest on the left, wettest on the right.', '5 years had less rain and 5 had more. The one in the middle is the median. That is what the 30% is compared with.'][L.sort], truth: () => 'Exact: the middle one has as many seasons below it as above it. Made up: the bar heights. They are not real rain records for those years.' },
  { title: '“30% chance” is 3 seasons in 10', text: 'Imagine March to May 2027 could happen ten times. You only get to live one, and nobody knows which.', buttons: () => [['Live one season', live, false]], note: () => (L.last === null ? `${L.wet} with more rain than a usual March to May, ${10 - L.wet} with less.` : `This time: ${seasons(L.wet)[L.last] === WETTER ? 'wetter' : 'drier'}. So far you have lived ${L.dry} drier and ${L.rain} wetter. Less likely things still happen.`), truth: () => 'The 30% and the months are our practice example, not a real report. Exact: each season has the same chance of being picked. The order means nothing. ' + cloudTruth },
  { title: 'Some reports use three groups', text: 'A report for October to December might give three chances, compared with past October to Decembers. Together they make 100%. Find the biggest.', buttons: () => GROUPS.map((g, i) => [`${g.name}: ${g.share.map((n) => n + '%').join(', ')}`, () => ({ group: i }), L.group === i]), note: () => GROUP_NOTE[L.group], truth: () => 'Each picture is 1 season in 12, so 6, 4 and 2 are 50%, 33% and 17%. The percentages are rounded. These are practice examples, not real reports.' },
  { title: 'Which picture is right?', text: 'The report says “30% chance of more rain than the median” for March to May 2027.', buttons: () => TRAPS.map((t, i) => [t[0], () => ({ trap: i }), L.trap === i]), note: () => TRAPS[L.trap][1], truth: () => 'This is our practice example, not a real report. Only the third picture matches it. The others are common mistakes, drawn on purpose.' },
  { title: 'Would Grace understand this?', text: 'Read what an advisor said. Guess first, then see what happened.', buttons: () => [['Clear', () => guess('clear'), X.guess === 'clear'], ['Confusing', () => guess('confusing'), X.guess === 'confusing']], note: exampleNote, truth: () => "Real: Grace's answers come from a saved test run, three tries each. Not proven: she is an AI, so real farmers may hear things differently. AI wrote and checked the “clear” and “confusing” labels." }
];
function guess(g) { if (X.guess === null && X.list.length) { X.guess = g; X.done++; if (g === X.list[X.at].label) X.right++; } return {}; }
function exampleNote() {
  const c = X.list[X.at]; if (!c) return 'Loading the examples…';
  if (X.guess === null) return `Example ${X.at + 1} of ${X.list.length}. What do you think?`;
  const g = c.grace, habit = HABITS[habitOf(c.id)];
  return `${X.guess === c.label ? 'Yes' : 'Not quite'}, this one is ${c.label}. ${c.why} ${g ? `Grace understood it ${g.right} times out of ${g.runs} (our test, 30 Dec 2026). ` : ''}Habit: ${habit.toLowerCase()}. You have ${X.right} right out of ${X.done}.`;
}
function pickHabit(key) { X.list = X.all.filter((c) => key === 'all' || habitOf(c.id) === key); X.at = 0; X.guess = null; lesson(); }
async function loadExamples() { if (X.all.length) return; try { X.all = X.list = inOrder((await getLibrary()).cases); if (L.lesson === LESSON.examples) lesson(); } catch (error) { $('lessonNote').textContent = error.message; } }
function live() { if (F.three) { const last = Math.floor(Math.random() * F.n), k = kinds()[last]; return { last, dry: L.dry + (k === 0), rain: L.rain + (k === 1), same: L.same + (k === 2) }; } const last = pickSeason(), wet = seasons(L.wet)[last] === WETTER; return { last, dry: L.dry + !wet, rain: L.rain + wet }; }
function lesson(change = {}, focus) {
  Object.assign(L, change); if (F.three && shares.length) L.shares = shares[L.group] || shares[0];
  const l = LESSONS[L.lesson], list = l.buttons();
  $('lessonTitle').textContent = l.title; $('lessonText').textContent = l.text; $('lessonNote').textContent = l.note(); $('truthText').textContent = l.truth();
  const example = L.lesson === LESSON.examples && X.list[X.at]; $('said').hidden = !example; $('said').textContent = example ? `“${example.explanation}”` : '';
  $('ready').textContent = L.lesson < LESSONS.length - 1 ? 'Next' : "I'm ready to tell Grace";
  [...$('lessons').children].forEach((b, i) => (i === L.lesson ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
  const tab = $('lessons').children[L.lesson]; if (tab) $('lessons').scrollTo({ left: tab.offsetLeft - $('lessons').offsetLeft - 12, behavior: 'smooth' });
  if ($('controls').dataset.lesson !== String(L.lesson)) {
    $('controls').dataset.lesson = L.lesson; $('truth').open = false;
    $('controls').replaceChildren(...list.map((_, i) => button('', '', () => lesson(LESSONS[L.lesson].buttons()[i][1]()))));
    if (L.lesson === LESSON.chance && !F.three) { const box = el('div'); box.innerHTML = '<label for="wet">Change the chance of a wetter season: <output id="pct"></output></label><input id="wet" type="range" min="0" max="10" step="1">'; $('controls').append(box); $('wet').value = L.wet; $('wet').oninput = (e) => lesson({ wet: Number(e.target.value), last: null, dry: 0, rain: 0 }); }
  }
  if (L.lesson === LESSON.examples) {
    if (!$('habit')) { const box = el('div'); box.innerHTML = '<button type="button" id="nextExample">Next example</button><label for="habit">Practise one habit</label><select id="habit"><option value="all">All 36 examples</option></select>'; Object.entries(HABITS).forEach(([k, n]) => box.lastChild.add(new Option(n, k))); $('controls').append(box); $('habit').onchange = (e) => pickHabit(e.target.value); $('nextExample').onclick = () => { X.at = (X.at + 1) % X.list.length; X.guess = null; lesson(); }; }
    $('nextExample').hidden = X.guess === null; loadExamples();
  }
  if (L.lesson === LESSON.chance && !F.three) $('pct').textContent = L.wet * 10 + '%';
  list.forEach(([label, , on], i) => { const b = $('controls').children[i]; b.textContent = label; b.setAttribute('aria-pressed', on); });
  if (now.mode === 'learn') address(); show(); if (focus) $('lessonTitle').focus({ preventScroll: true });
}
const listLessons = () => { $('controls').dataset.lesson = ''; $('lessons').replaceChildren(); LESSONS.forEach((l, i) => { const b = button('', '', () => lesson({ lesson: i }, true)); b.innerHTML = `<span>${i + 1}</span><em>${l.title}</em>`; b.setAttribute('aria-label', `Lesson ${i + 1}: ${l.title}`); $('lessons').append(b); }); };
$('ready').onclick = () => { if (L.lesson < LESSONS.length - 1) { lesson({ lesson: L.lesson + 1 }, true); $('panel').scrollTop = 0; } else go('practice'); };
$('ask').onsubmit = async (e) => {
  e.preventDefault(); const question = $('question').value.trim(); if (!question) return $('question').focus();
  $('askSend').disabled = true; $('reply').textContent = 'The coach is thinking…';
  try { const a = await askCoach(question); $('reply').textContent = a.answer; if (a.quote && a.page) $('reply').append(' ', proof(choice().report, { quote: a.quote, page: a.page, checked: true })); } catch (error) { $('reply').textContent = error.message; }
  $('askSend').disabled = false; $('reply').scrollIntoView({ block: 'nearest' });
};

/* Modes and views */
const current = (pairs, chosen) => pairs.forEach(([id, v]) => (v === chosen ? $(id).setAttribute('aria-current', 'true') : $(id).removeAttribute('aria-current')));
/* Every page has its own address, so Back, Forward, refresh and shared links work as on any website. */
let routing = false;
function address() {
  const to = '#' + (now.mode === 'learn' ? `learn-${L.lesson + 1}` : now.mode === 'practice' && testing ? 'tests' : now.mode); if (location.hash === to) return;
  history[routing || !location.hash ? 'replaceState' : 'pushState'](null, '', to);
}
async function route() {
  const [mode, n] = location.hash.slice(1).split('-'); routing = true;
  if (mode === 'learn') L.lesson = Math.max(0, Math.min(LESSONS.length - 1, (Number(n) || 1) - 1));
  await go(['learn', 'practice', 'tests', ...FULL].includes(mode) ? mode : 'about'); routing = false;
}
addEventListener('popstate', route);

async function go(mode) {
  const tab = mode === 'proof' ? 'proof' : 'map'; if (mode === 'proof') mode = 'tech'; // the test results are the second half of Tech
  if (mode === 'practice' || mode === 'tests') { testing = mode === 'tests'; mode = 'practice'; }
  $('openTests').setAttribute('aria-pressed', mode === 'practice' && testing); $('tests').hidden = !(mode === 'practice' && testing); document.body.toggleAttribute('data-tests', !$('tests').hidden); if (!$('tests').hidden) { tests.load(); panels.open('right'); }
  now.mode = document.body.dataset.mode = mode; turn++; stopWalk(); window.speechSynthesis?.cancel();
  document.body.toggleAttribute('data-full', FULL.includes(mode)); panels.apply(); current([['modeAbout', 'about'], ['modePractice', 'practice'], ['modeLearn', 'learn'], ['modeReport', 'report']], mode === 'tech' ? 'about' : mode); if (mode !== 'learn') address();
  if (mode === 'about' || mode === 'tech') { now.heard = null; now.phase = 'ask'; $('says').hidden = true; drawAbout(mode, go, tab); return; }
  if (mode === 'report') { now.heard = null; now.phase = 'ask'; $('says').hidden = true; await drawReport(); $('reportTitle').focus({ preventScroll: true }); return; }
  if (view === '3d' && stage) { $('scene').classList.add('cut'); await wait(180); stage.place(mode); $('scene').classList.remove('cut'); }
  $('practice').hidden = mode !== 'practice'; $('learn').hidden = mode !== 'learn'; $('panel').scrollTop = $('flat').scrollTop = 0;
  if (mode === 'practice') { drawThread(); ready(); if (mine().length) toEnd(); } else { now.heard = null; now.phase = 'ask'; lesson({}, true); }
}
/** Simple has room to spread a lesson over three columns. 3D keeps it all in the side panel. */
function dock() {
  const get = (...ids) => ids.map($);
  if (view === 'simple') { $('side').append($('lessons')); $('flat').prepend(...get('lessonTitle', 'lessonText')); $('flat').append(...get('lessonNote', 'truth')); }
  else $('learn').prepend(...get('lessons', 'lessonTitle', 'lessonText', 'said', 'controls', 'lessonNote', 'truth'));
}
async function look(to) {
  if (to === '3d' && !stage) {
    $('view3d').lastElementChild.textContent = 'Loading'; $('view3d').disabled = true;
    try {
      const { makeStage } = await import('./stage.js');
      stage = makeStage($('scene'), { grace: $('says'), 'grace-feet': $('tagGrace'), 'advisor-feet': $('tagAdvisor'), 'coach-feet': $('tagCoach'), a: $('la'), b: $('lb'), c: $('lc') });
    } catch (error) { console.error(error); to = 'simple'; $('view3d').title = "3D doesn't work in this browser"; }
    $('view3d').lastElementChild.textContent = '3D'; $('view3d').disabled = false;
  }
  view = to; document.body.className = to === '3d' ? 'deep' : 'simple'; try { localStorage.setItem('view', to); } catch { /* private window */ }
  dock(); current([['viewSimple', 'simple'], ['view3d', '3d']], to); stage?.play(to === '3d');
  if (to === '3d') { stage.place(now.mode === 'learn' ? 'learn' : 'practice'); fit(); }
  show(now.phase === 'coach' ? 'coach' : 'react'); panels.apply();
}
function fit() {
  if (view !== '3d' || !stage) return;
  const p = $('panel').getBoundingClientRect(), wide = innerWidth > 860, top = wide ? 64 : 58, side = $('tests').hidden ? 0 : $('tests').offsetWidth + 16, talk = wide || $('says').hidden ? 0 : $('says').offsetHeight + 4;
  stage.resize(wide ? { x: p.right, y: top, w: innerWidth - p.right - side, h: innerHeight - top - 12 } : { x: 0, y: top + talk, w: innerWidth, h: Math.max(130, p.top - top - talk), labels: top });
}
const shown = (...ids) => ids.map($).find((n) => n.offsetWidth);
panels = makePanels({ left: () => (view === '3d' ? shown('panel') : shown('side')), right: () => (view === '3d' ? shown('tests') : shown('tests', ...(now.mode === 'learn' ? ['panel'] : []))) }, fit);
const watch = new ResizeObserver(fit); watch.observe($('panel')); watch.observe($('says')); addEventListener('resize', fit);
addFooters(go); setUpKey(); $('modeAbout').onclick = () => go('about'); $('openTests').onclick = () => go(testing && now.mode === 'practice' ? 'practice' : 'tests');
$('modePractice').onclick = () => go('practice'); $('modeLearn').onclick = () => go('learn');
$('modeReport').onclick = () => go('report');
$('viewSimple').onclick = () => look('simple'); $('view3d').onclick = () => look('3d');
document.fonts?.ready.then(() => { if (now.mode === 'learn' && view === 'simple') show(); });
let first = 'simple'; try { first = localStorage.getItem('view') || first; } catch { /* private window */ }
// About needs no forecast, so it opens at once, even while an older saved report is being read again.
const quick = !location.hash || ['#about', '#tech'].includes(location.hash), loaded = loadForecast();
dock(); (quick ? route().then(() => look(first)).then(() => loaded) : loaded.then(route).then(() => look(first))); grow();
