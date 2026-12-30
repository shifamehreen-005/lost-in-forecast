// The visitor's own Claude API key. It lives in this tab only, and goes with each request that needs Claude.
const $ = (id) => document.getElementById(id);
const NEED = 'Add your Claude API key first. The button is at the top of the page.';
let key = ''; try { key = sessionStorage.getItem('claudeKey') || ''; } catch { /* private window: the key lasts until a reload */ }
const needed = fetch('/api/status').then((r) => r.json()).then((d) => !!d.needs_key).catch(() => false); // false when the server has its own key

const keep = (value) => { key = value; try { if (value) sessionStorage.setItem('claudeKey', value); else sessionStorage.removeItem('claudeKey'); } catch { /* private window */ } draw(); };
const draw = () => { $('keyButton').lastElementChild.textContent = key ? 'Key added' : 'Add your key'; $('keyRemove').hidden = !key; };
function open(problem = '') { $('keyInput').value = ''; $('keyError').textContent = problem; draw(); if (!$('keyBox').open) $('keyBox').showModal(); $('keyInput').focus(); }

/** The header to send. If a key is needed and missing, it opens the key box and stops the request. */
export async function keyHeader() {
  if (key) return { 'X-Claude-Key': key };
  if (await needed) { open(); throw new Error(NEED); }
  return {};
}
/** The server or Claude turned the key down. */
export const refused = (problem) => { keep(''); $('keyButton').hidden = false; open(problem); };

export async function setUpKey() {
  $('keyButton').onclick = () => open(); $('keyClose').onclick = () => $('keyBox').close();
  $('keyRemove').onclick = () => { keep(''); $('keyBox').close(); };
  $('keyBox').onclick = (e) => { if (e.target === $('keyBox')) $('keyBox').close(); };
  $('keyForm').onsubmit = async (e) => {
    e.preventDefault(); const typed = $('keyInput').value.trim(); if (!typed) { $('keyError').textContent = 'Paste your key first.'; $('keyInput').focus(); return; }
    $('keySave').disabled = true; $('keySave').textContent = 'Checking…'; $('keyError').textContent = '';
    try {
      const r = await fetch('/api/key', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Claude-Key': typed }, body: '{}' }), d = await r.json().catch(() => ({}));
      if (r.ok) { keep(typed); $('keyBox').close(); } else $('keyError').textContent = d.error || 'The key could not be checked. Please try again.';
    } catch { $('keyError').textContent = 'The key could not be checked. Please try again.'; } // also a key with letters a header can't carry
    $('keySave').disabled = false; $('keySave').textContent = 'Save key'; if ($('keyError').textContent) $('keyInput').focus();
  };
  draw(); $('keyButton').hidden = !(await needed);
}
