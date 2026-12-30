// Which forecast is being practised: the practice example, or a place in an uploaded report.
import { setForecast } from './picture.js';
import { hasKey, keyHeader, refused } from './key.js';

let chosen = null; // kept only while the page is open, so a reload starts fresh
try { localStorage.removeItem('forecast'); } catch { /* private window */ } // an earlier version kept it there
let current = null, sample = null;
const NO_SERVER = 'The site cannot reach its server. Start it with server.py, then try again.';
const read = async (path) => { let r; try { r = await fetch(path); } catch { throw new Error(NO_SERVER); } const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'The report could not be loaded.'); return d; };

export const choice = () => (chosen ? { report: chosen.report, place: chosen.place, area: chosen.area || '' } : {});
export const choiceKey = () => (chosen ? `${chosen.report}-${chosen.place}` : 'example');
const getSample = async () => (sample ||= await read('/api/library'));
/** Which places in a report contain this district? note explains a place the report names without leaning either way. */
export const findPlaces = async (report, words) => { if (hasKey(words)) throw new Error('That looks like an API key. Type a place instead.'); const { places, note = '' } = await read(`/api/find?report=${report}&words=${encodeURIComponent(words)}`); return { places, note }; };
export const getReports = async () => (await read('/api/reports')).reports;
/** The forecast, hard words and tests for the current choice. */
export async function getLibrary() {
  if (current) return current;
  try { current = chosen ? await read(`/api/library?report=${chosen.report}&place=${chosen.place}&area=${encodeURIComponent(chosen.area || '')}`) : await getSample(); }
  catch (error) { if (!chosen) throw error; chosen = null; current = await getSample(); } // the report was removed
  setForecast({ ...current.forecast, lead: current.brief?.main.lead || 'Most likely', chance: current.report?.version >= 7 ? current.brief.main.how_likely : '' /* reader 6 could take a glossary's percentage for the forecast's own */, chanceFrom: current.brief?.main.how_likely_quote || '' }); return current;
}
export async function choose(next) {
  chosen = next; current = null;
  return getLibrary();
}
/** says: what to tell the person when the words hold a key, the server can't be reached, or it gives no reason. */
async function post(path, body, says = {}) {
  if (hasKey(`${body.question || ''} ${body.explanation || ''}`)) throw new Error(says.key || 'That looks like an API key. Delete it from your message.');
  const headers = { 'Content-Type': 'application/json', ...(await keyHeader()) };
  let r; try { r = await fetch(path, { method: 'POST', headers, body: JSON.stringify(body) }); } catch { throw new Error(says.lost || NO_SERVER); }
  const d = await r.json().catch(() => ({})); if (d.key) refused(d.error); if (!r.ok) throw new Error(d.error || says.failed || 'That did not work. Please try again.'); return d;
}
/* Practice and Learn: every question goes with the chosen forecast, so the server judges against the right one. */
const CHAT = { key: 'That looks like an API key. Delete it from your message, and use the key button at the top.', lost: "Grace can't hear you right now. Check that the server is running, then try again.", failed: 'Grace is only here when the site is started with server.py.' };
export const explainForecast = (explanation) => post('/api/explain', { ...choice(), explanation }, CHAT);
export const correctIt = (explanation, answer, about) => post('/api/coach', { ...about, explanation, answer }, CHAT);
export const askCoach = (question) => post('/api/ask', { ...choice(), question }, CHAT);
/** A quick look at a new file: what is it? */
export async function openFile(file) {
  const kind = file.type || (/\.pdf$/i.test(file.name || '') ? 'application/pdf' : 'text/plain');
  if (file.size > 20e6) throw new Error('That file is over 20 MB.');
  await keyHeader(); // asks for a key before reading a big file
  const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(new Error('That file could not be read.')); r.readAsDataURL(file); });
  return post('/api/open', { kind, data });
}
export async function openSaved(id) {
  const known = await read(`/api/about?report=${id}`); if (known.intro) return known;
  try { return await post('/api/open', { report: id }); } catch { return known; } // the description is extra: the report still opens
}
/** The long, careful read of the rain forecast, which practice needs. */
export const readRain = (report) => post('/api/report', { report });
export const askReport = (report, question, earlier) => post('/api/question', { report, question, earlier });
/** The main points to learn, and explaining one of them to Grace. */
export const getPoints = async (report) => (await post('/api/points', { report })).points;
export const tellPoint = (report, point, explanation) => post('/api/say', { report, point, explanation });
