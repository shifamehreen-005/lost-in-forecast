// Which forecast is being practised: the practice example, or a place in an uploaded report.
import { setForecast } from './picture.js';
import { hasKey, keyHeader, refused } from './key.js';

let chosen = null; try { chosen = JSON.parse(localStorage.getItem('forecast')); } catch { /* private window */ }
let current = null, sample = null;
const read = async (path) => { let r; try { r = await fetch(path); } catch { throw new Error('The site cannot reach its server. Start it with server.py, then try again.'); } const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'The report could not be loaded.'); return d; };

/** Sent with every question, so the server judges against the right forecast. */
export const choice = () => (chosen ? { report: chosen.report, place: chosen.place, area: chosen.area || '' } : {});
export const choiceKey = () => (chosen ? `${chosen.report}-${chosen.place}` : 'example');
export const getSample = async () => (sample ||= await read('/api/library'));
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
  chosen = next; current = null; try { if (next) localStorage.setItem('forecast', JSON.stringify(next)); else localStorage.removeItem('forecast'); } catch { /* private window */ }
  return getLibrary();
}
export async function sendReport(file) {
  const kind = file.type || (/\.pdf$/i.test(file.name || '') ? 'application/pdf' : 'text/plain');
  if (file.size > 20e6) throw new Error('That file is over 20 MB.');
  const headers = { 'Content-Type': 'application/json', ...(await keyHeader()) }; // asks for a key before sending a big file
  const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(new Error('That file could not be read.')); r.readAsDataURL(file); });
  let r; try { r = await fetch('/api/report', { method: 'POST', headers, body: JSON.stringify({ kind, data }) }); } catch { throw new Error('The site cannot reach its server. Start it with server.py, then try again.'); }
  const d = await r.json().catch(() => ({})); if (d.key) refused(d.error); if (!r.ok) throw new Error(d.error || 'That report could not be read.'); return d;
}
