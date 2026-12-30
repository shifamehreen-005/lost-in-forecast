// Three small helpers for building the page.
export const $ = (id) => document.getElementById(id);
export const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
export const button = (text, cls, onclick) => { const b = el('button', text, cls); b.type = 'button'; if (onclick) b.onclick = onclick; return b; };
