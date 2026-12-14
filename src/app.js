import { search, MIN_QUERY_LENGTH } from './search.js';

const ES = (navigator.language || '').toLowerCase().startsWith('es');
const T = ES
  ? { placeholder: 'Buscar emoji (español o inglés)…', copied: 'Copiado', none: 'Sin resultados', results: 'resultados',
      hint: 'Tab o ↓: elegir con flechas · Enter: copiar · Esc: limpiar', all: 'emojis' }
  : { placeholder: 'Search emoji (English or Spanish)…', copied: 'Copied', none: 'No results', results: 'results',
      hint: 'Tab or ↓: pick with arrows · Enter: copy · Esc: clear', all: 'emojis' };
const NAME = ES ? 3 : 2;
const GROUP_LABEL = ES ? 1 : 0;

const input = document.getElementById('q');
const results = document.getElementById('results');
const status = document.getElementById('status');
const toast = document.getElementById('toast');
document.documentElement.lang = ES ? 'es' : 'en';
input.placeholder = T.placeholder;
document.getElementById('hint').textContent = T.hint;

let rows = [];
let groups = [];
let allView = null; // the full grouped view is built once and reused

function button(row) {
  const b = document.createElement('button');
  b.className = 'emoji';
  b.type = 'button';
  b.tabIndex = -1;
  b.textContent = row[0];
  b.title = row[NAME];
  b.setAttribute("aria-label", row[NAME]);
  return b;
}

function buildAllView() {
  const frag = document.createDocumentFragment();
  let grid = null;
  let current = -1;
  for (const row of rows) {
    if (row[1] !== current) {
      current = row[1];
      const h = document.createElement('h2');
      h.textContent = groups[current][GROUP_LABEL];
      grid = document.createElement('div');
      grid.className = 'grid';
      frag.append(h, grid);
    }
    grid.append(button(row));
  }
  const view = document.createElement('div');
  view.append(frag);
  return view;
}

function render() {
  const q = input.value;
  if (q.trim().length < MIN_QUERY_LENGTH) {
    allView ??= buildAllView();
    results.replaceChildren(allView);
    status.textContent = `${rows.length} ${T.all}`;
    return;
  }
  const hits = search(rows, q);
  results.scrollTop = 0;
  if (!hits.length) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = T.none;
    results.replaceChildren(p);
  } else {
    const grid = document.createElement('div');
    grid.className = 'grid';
    grid.append(...hits.map(button));
    results.replaceChildren(grid);
  }
  status.textContent = `${hits.length} ${T.results}`;
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Fallback for non-secure contexts (e.g. opened from file://)
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
}

let toastTimer;
function showToast(msg) {
  toast.textContent = msg;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 1200);
}

async function pick(b) {
  await copy(b.textContent);
  showToast(`${T.copied} ${b.textContent}`);
  input.focus();
  input.select();
}

const visibleButtons = () => [...results.querySelectorAll('.emoji')];

function focusButton(b) {
  if (!b) return;
  b.focus();
  b.scrollIntoView({ block: 'nearest' });
  status.textContent = `${b.textContent}  ${b.title}`;
}

// Nearest button in the next/previous visual row, closest horizontally.
function vertical(buttons, from, dir) {
  const r0 = from.getBoundingClientRect();
  let best = null;
  let bestRowTop = null;
  let bestDx = Infinity;
  for (const b of buttons) {
    const r = b.getBoundingClientRect();
    const below = dir > 0 ? r.top > r0.top + 1 : r.top < r0.top - 1;
    if (!below) continue;
    if (bestRowTop === null || (dir > 0 ? r.top < bestRowTop - 1 : r.top > bestRowTop + 1)) {
      bestRowTop = r.top;
      bestDx = Infinity;
    }
    if (Math.abs(r.top - bestRowTop) <= 1) {
      const dx = Math.abs(r.left - r0.left);
      if (dx < bestDx) { bestDx = dx; best = b; }
    }
  }
  return best;
}

input.addEventListener('input', render);

input.addEventListener('keydown', (e) => {
  if ((e.key === 'Tab' && !e.shiftKey) || e.key === 'ArrowDown') {
    const first = visibleButtons()[0];
    if (first) { e.preventDefault(); focusButton(first); }
  } else if (e.key === 'Escape') {
    input.value = '';
    render();
  } else if (e.key === 'Enter') {
    const first = visibleButtons()[0];
    if (first && input.value.trim().length >= MIN_QUERY_LENGTH) { e.preventDefault(); pick(first); }
  }
});

results.addEventListener('click', (e) => {
  const b = e.target.closest('.emoji');
  if (b) pick(b);
});

results.addEventListener('keydown', (e) => {
  const b = e.target.closest('.emoji');
  if (!b) return;
  const buttons = visibleButtons();
  const i = buttons.indexOf(b);
  let next;
  switch (e.key) {
    case 'ArrowRight': next = buttons[i + 1]; break;
    case 'ArrowLeft': next = buttons[i - 1]; break;
    case 'ArrowDown': next = vertical(buttons, b, 1); break;
    case 'ArrowUp':
      next = vertical(buttons, b, -1);
      if (!next) { // already on the first row: go back to the search box
        e.preventDefault();
        input.focus();
        return;
      }
      break;
    case 'Home': next = buttons[0]; break;
    case 'End': next = buttons[buttons.length - 1]; break;
    case 'Enter':
    case ' ':
      e.preventDefault();
      pick(b);
      return;
    case 'Tab':
    case 'Escape':
      e.preventDefault();
      input.focus();
      return;
    case 'Backspace':
      e.preventDefault();
      input.focus();
      input.value = input.value.slice(0, -1);
      render();
      return;
    default:
      // Typing while in the grid goes back to the search box
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        input.focus();
        input.value += e.key;
        render();
      }
      return;
  }
  e.preventDefault();
  focusButton(next);
});

function focusSearch() {
  if (!results.contains(document.activeElement)) {
    input.focus();
    input.select();
  }
}
window.addEventListener('focus', focusSearch);
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && focusSearch());
// Installed app re-launched while already open (manifest launch_handler: focus-existing)
window.launchQueue?.setConsumer(() => { input.focus(); input.select(); });

const data = await (await fetch('data/emojis.json')).json();
rows = data.emojis;
groups = data.groups;
render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // Check for a new sw.js on every load and whenever the window comes back, so a
  // long-lived installed window doesn't keep running an outdated service worker.
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  });
}
