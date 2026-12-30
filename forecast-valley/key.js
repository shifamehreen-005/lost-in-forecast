// The visitor's own Claude API key. It lives in this page's memory only: never in browser storage, a cookie or a web address.
// It is gone when the tab closes or reloads, after 30 minutes without use, or when the visitor deletes it.
const $ = (id) => document.getElementById(id);
const NEED = 'Add your Claude API key first. The button is at the top of the page.';
const IDLE = 30 * 60 * 1000;
const EXPIRED = 'Your key was deleted after 30 minutes without use. Paste it again to go on.';
let key = '', timer = 0, usedAt = 0, expired = false;
try { sessionStorage.removeItem('claudeKey'); } catch { /* private window */ } // an earlier version kept it there
const needed = fetch('/api/status').then((r) => r.json()).then((d) => !!d.needs_key).catch(() => false); // false when the server has its own key

const keep = (value) => { key = value; expired = false; used(); draw(); };
const used = () => { clearTimeout(timer); usedAt = Date.now(); if (key) timer = setTimeout(expire, IDLE); };
const expire = () => { if (key && Date.now() - usedAt >= IDLE) { keep(''); expired = true; draw(); } };
function draw() {
  $('keyButton').lastElementChild.textContent = key ? 'Key added' : 'Add your key'; $('keyTitle').textContent = key ? 'Your key is added' : 'Use your Claude API key';
  $('keyAdd').hidden = $('keySave').hidden = $('keyGet').hidden = !!key; $('keyRemove').hidden = !key;
}
function open(problem = '') {
  expire(); $('keyInput').value = ''; $('keyDone').hidden = true; $('keyError').textContent = problem || (expired ? EXPIRED : ''); draw();
  if (!$('keyBox').open) $('keyBox').showModal(); (key ? $('keyRemove') : $('keyInput')).focus();
}

/** True when someone has pasted a key where words belong. */
export const hasKey = (words) => /sk-ant-[\w-]{10}/.test(words);
/** The header to send. If a key is needed and missing, it opens the key box and stops the request. */
export async function keyHeader() {
  expire(); if (key) { used(); return { 'X-Claude-Key': key }; }
  if (await needed) { const why = expired ? EXPIRED : NEED; open(); throw new Error(why); }
  return {};
}
/** The server or Claude turned the key down. */
export const refused = (problem) => { keep(''); $('keyButton').hidden = false; open(problem); };

export async function setUpKey() {
  $('keyButton').onclick = () => open(); $('keyClose').onclick = () => $('keyBox').close();
  $('keyRemove').onclick = () => { keep(''); $('keyInput').value = ''; $('keyError').textContent = ''; $('keyDone').hidden = false; $('keyClose').focus(); };
  $('keyBox').onclick = (e) => { if (e.target === $('keyBox')) $('keyBox').close(); };
  $('keyBox').addEventListener('close', () => { $('keyInput').value = ''; }); // never leave a half-added key in the box
  addEventListener('pagehide', () => { $('keyInput').value = ''; keep(''); }); // so the Back button can't bring it back
  document.addEventListener('visibilitychange', expire); // timers can stop while a laptop sleeps
  $('keyForm').onsubmit = async (e) => {
    e.preventDefault(); const typed = $('keyInput').value.trim(); if (key) return; if (!typed) { $('keyError').textContent = 'Paste your key first.'; $('keyInput').focus(); return; }
    $('keySave').disabled = true; $('keySave').textContent = 'Checking…'; $('keyError').textContent = ''; $('keyDone').hidden = true;
    try {
      const r = await fetch('/api/key', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Claude-Key': typed }, body: '{}' }), d = await r.json().catch(() => ({}));
      if (r.ok) { keep(typed); $('keyBox').close(); } else $('keyError').textContent = d.error || 'The key could not be checked. Please try again.';
    } catch { $('keyError').textContent = 'The key could not be checked. Please try again.'; } // also a key with letters a header can't carry
    $('keyInput').value = ''; $('keySave').disabled = false; $('keySave').textContent = 'Use this key'; if ($('keyError').textContent) $('keyInput').focus();
  };
  draw(); $('keyButton').hidden = !(await needed);
}
