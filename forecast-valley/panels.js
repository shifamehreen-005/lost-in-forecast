// Lets people drag the side panels wider or narrower, or hide them. Sizes are remembered on this computer.
const root = document.documentElement, body = document.body, MIN = 200, MIDDLE = 420;
let saved = {}; try { saved = JSON.parse(localStorage.getItem('panels')) || {}; } catch { /* private window */ }

/** panels: { left: () => element, right: () => element }. moved() runs after every change. */
export function makePanels(panels, moved) {
  const deep = () => body.classList.contains('deep'), key = (side) => (deep() ? '3d-' : '') + side;
  // Learn keeps its buttons in the side panel, and the right panel on Practise is the Tests page.
  const canHide = (side) => !deep() && body.dataset.mode === 'practice' && (side === 'left' || body.hasAttribute('data-tests'));
  const width = (side) => panels[side]()?.offsetWidth || 0;
  const most = (side) => Math.max(MIN, Math.min(560, innerWidth - MIDDLE - width(side === 'left' ? 'right' : 'left')));
  const handles = {};
  function apply() {
    for (const side of ['left', 'right']) {
      const w = saved[key(side)], shut = canHide(side) && saved[side + 'Hidden'];
      body.toggleAttribute(`data-${side}-hidden`, !!shut);
      if (w) root.style.setProperty(`--${side}`, Math.min(w, innerWidth * 0.36) + 'px'); else root.style.removeProperty(`--${side}`);
    }
    requestAnimationFrame(() => {
      for (const side of ['left', 'right']) {
        const p = panels[side](), box = p?.getBoundingClientRect(), h = handles[side], shut = body.hasAttribute(`data-${side}-hidden`);
        h.hidden = body.hasAttribute('data-full') || innerWidth <= 860 || (!shut && !box?.width);
        h.style.left = (shut ? (side === 'left' ? 5 : innerWidth - 5) : side === 'left' ? box?.right : box?.left) + 'px';
        h.setAttribute('aria-valuenow', shut ? 0 : Math.round(box?.width || 0)); h.setAttribute('aria-valuemin', canHide(side) ? 0 : MIN); h.setAttribute('aria-valuemax', most(side));
      }
      moved();
    });
  }
  function set(side, w) {
    if (canHide(side) && w < 120) saved[side + 'Hidden'] = true;
    else { saved[side + 'Hidden'] = false; saved[key(side)] = Math.round(Math.max(MIN, Math.min(most(side), w))); }
    apply();
  }
  const store = () => { try { localStorage.setItem('panels', JSON.stringify(saved)); } catch { /* private window */ } };
  const open = (side) => { if (saved[side + 'Hidden']) { saved[side + 'Hidden'] = false; store(); } apply(); };
  for (const side of ['left', 'right']) {
    const h = handles[side] = document.createElement('div'), way = side === 'left' ? 1 : -1; h.className = 'handle'; h.tabIndex = 0; h.title = 'Drag to resize. Double-click to hide or show.';
    h.setAttribute('role', 'separator'); h.setAttribute('aria-orientation', 'vertical'); h.setAttribute('aria-label', `Resize the ${side} panel`);
    const flip = () => { if (canHide(side)) saved[side + 'Hidden'] = !saved[side + 'Hidden']; else delete saved[key(side)]; store(); apply(); };
    h.onpointerdown = (e) => {
      if (e.button) return; const x = e.clientX, w = body.hasAttribute(`data-${side}-hidden`) ? 0 : width(side); h.setPointerCapture(e.pointerId); body.classList.add('dragging');
      h.onpointermove = (m) => { if (Math.abs(m.clientX - x) > 3) set(side, w + (m.clientX - x) * way); };
      h.onpointerup = h.onpointercancel = () => { h.onpointermove = h.onpointerup = h.onpointercancel = null; body.classList.remove('dragging'); store(); };
    };
    h.ondblclick = flip;
    h.onkeydown = (e) => { const step = { ArrowLeft: -20, ArrowRight: 20 }[e.key]; if (step) { e.preventDefault(); if (body.hasAttribute(`data-${side}-hidden`)) { if (step * way > 0) open(side); } else set(side, width(side) + step * way); store(); } else if (e.key === 'Enter') flip(); };
    body.append(h);
  }
  addEventListener('resize', apply);
  return { apply, open };
}
