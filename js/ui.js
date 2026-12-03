// Kleine Bausteine für die Oberfläche: Elemente bauen, Symbole, Dialoge, Hinweise, Kalender.

import * as D from './dates.js';
import { t, isRtl, locale } from './i18n.js';

// h('button', { class: 'btn', onclick: fn }, 'Text') baut ein Element.
// Texte landen immer als Textknoten im Dokument, nie als HTML.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') {
      for (const [sk, sv] of Object.entries(v)) sk.startsWith('--') ? el.style.setProperty(sk, sv) : (el.style[sk] = sv);
    } else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (typeof v === 'boolean' || k === 'value') el[k] = v;
    else el.setAttribute(k, v);
  }
  add(el, kids);
  return el;
}

function add(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k.nodeType ? k : document.createTextNode(isolate(String(k))));
  }
}

// Von rechts nach links: Namen, Uhrzeiten und Preise ohne arabische Buchstaben bekommen eine eigene Schreibrichtung,
// sonst rutscht z. B. der Punkt aus „Aylin C." an den Anfang.
const RTL_CHARS = /[\u0590-\u08FF]/;
const isolate = s => (s && isRtl() && !RTL_CHARS.test(s) ? `\u2068${s}\u2069` : s);

// Wie append, überspringt aber leere Einträge (null, false). Ansichten hängen damit ihre Abschnitte ein.
export function put(el, ...kids) {
  add(el, kids);
  return el;
}

const ICONS = {
  home: '<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1z"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M8 3.5v4M16 3.5v4M4 10.5h16"/>',
  list: '<path d="M4 7h10M4 12h10M4 17h10M18 7h2M18 12h2M18 17h2"/>',
  card: '<rect x="3.5" y="6" width="17" height="12" rx="3"/><circle cx="8" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="16" cy="12" r="1.3"/>',
  live: '<circle cx="12" cy="12" r="2.6"/><path d="M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.5c.7-3.2 3-5 6-5s5.3 1.8 6 5"/><path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8M18 14.9c1.6.8 2.6 2.3 3 4.6"/>',
  chart: '<path d="M5 20V11M12 20V4M19 20v-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  left: '<path d="m14.5 6-6 6 6 6"/>',
  right: '<path d="m9.5 6 6 6-6 6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  scissors: '<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.6 8.4 20 17M8.6 15.6 20 7"/>',
  comb: '<path d="M4 7.5h16v3.5H4zM6.5 11v6M9.5 11v6M12.5 11v6M15.5 11v6M18.5 11v4"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
  pencil: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
  trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12a1 1 0 0 0 1 1h6.4a1 1 0 0 0 1-1L17 7"/>',
  undo: '<path d="M5 9h9a5 5 0 0 1 0 10H9M5 9l4-4M5 9l4 4"/>',
  gift: '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M12 10v10M4 14h16M12 10C9 10 7.5 8.800 7.500 7.300 7.500 5.300 11 5 12 10zM12 10c3 0 4.500-1.200 4.500-2.700C16.500 5.300 13 5 12 10z"/>',
  bell: '<path d="M6 16.500V11a6 6 0 1 1 12 0v5.500l1.500 1.500h-15zM10 20.500a2 2 0 0 0 4 0"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
  repeat: '<path d="M17 3.5 20 6.5l-3 3"/><path d="M4 11.5v-1A4 4 0 0 1 8 6.5h12"/><path d="M7 20.5l-3-3 3-3"/><path d="M20 12.5v1a4 4 0 0 1-4 4H4"/>',
  more: '<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>',
  user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1-3.8 3.9-6 7.5-6s6.5 2.2 7.5 6"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5S9.7 5.9 12 3.5z"/>',
};

export function icon(name, size = 22) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const attrs = { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' };
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  // Von rechts nach links zeigen Pfeile andersherum: „zurück“ zeigt dann nach rechts
  if (isRtl() && (name === 'left' || name === 'right')) name = name === 'left' ? 'right' : 'left';
  s.innerHTML = ICONS[name] || '';
  return s;
}

// Schwarze oder weiße Schrift, je nachdem, was auf der Farbe besser lesbar ist
export function textOn(hex) {
  const n = parseInt(hex.slice(1), 16);
  const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin(n >> 16 & 255) + 0.7152 * lin(n >> 8 & 255) + 0.0722 * lin(n & 255);
  return L > 0.22 ? '#131514' : '#ffffff';
}

export const initials = name => name.trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';

// Runde Fläche mit Initialen. Mit Person in deren Farbe, sonst neutral.
export function avatar(person, size = 40) {
  const color = person?.color;
  return h('span', {
    class: 'avatar' + (color ? '' : ' avatar--plain'),
    style: { width: size + 'px', height: size + 'px', fontSize: Math.round(size * 0.38) + 'px', ...(color ? { background: color, color: textOn(color) } : {}) },
    'aria-hidden': 'true',
  }, person ? initials(person.name) : '?');
}

export const eur = n => (n === 0 ? t('gratis')
  : new Intl.NumberFormat(locale(), { style: 'currency', currency: 'EUR', currencyDisplay: 'narrowSymbol', minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }).format(n));

/* ---------- Auswahl mit zwei bis vier Möglichkeiten ---------- */

export function seg(options, value, onChange, label) {
  return h('div', { class: 'seg', role: 'group', 'aria-label': label },
    options.map(o => h('button', {
      class: 'seg__btn', type: 'button', 'aria-pressed': String(o.value === value), onclick: () => onChange(o.value),
    }, o.label)));
}

/* ---------- Dialog: auf dem Handy von unten, am großen Bildschirm in der Mitte ---------- */

let sheet = null;

// Solange ein Dialog offen ist, bleibt die Seite dahinter für Tastatur und Vorlesehilfen gesperrt.
const behind = locked => document.querySelectorAll('.top, #main, #dock').forEach(el => el.toggleAttribute('inert', locked));

export function openSheet(content, { label, onClose } = {}) {
  closeSheet(true);
  const panel = h('div', { class: 'sheet__panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': label || t('Dialog'), tabindex: '-1' },
    h('div', { class: 'sheet__grab', 'aria-hidden': 'true' }),
    h('div', { class: 'sheet__body' }, content));
  const back = h('div', { class: 'sheet__back', onclick: () => closeSheet() });
  const el = h('div', { class: 'sheet' }, back, panel);
  dragToClose(panel, back);
  const onKey = e => { if (e.key === 'Escape') closeSheet(); };
  document.addEventListener('keydown', onKey);
  sheet = { el, panel, onKey, onClose, prev: document.activeElement };
  document.getElementById('sheet-root').append(el);
  document.documentElement.classList.add('has-sheet');
  behind(true);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-open')));
  panel.focus({ preventScroll: true });
}

// Am Griff oder an der Überschrift lässt sich das Blatt nach unten ziehen.
// Ein kurzer Wisch reicht, langsames Ziehen schließt ab einem Drittel. Nach oben gibt es Widerstand.
const BOTTOM_SHEET = window.matchMedia('(max-width: 719px)');

function dragToClose(panel, back) {
  let drag = null;
  panel.addEventListener('pointerdown', e => {
    if (!BOTTOM_SHEET.matches || drag || e.button) return;
    if (!e.target.closest('.sheet__grab, .sheet__head') || e.target.closest('button, input, select, a, label')) return;
    drag = { y: e.clientY, t: performance.now(), dy: 0, h: panel.offsetHeight };
    try { panel.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ }
    panel.style.transition = 'none';
    back.style.transition = 'none';
  });
  panel.addEventListener('pointermove', e => {
    if (!drag) return;
    const raw = e.clientY - drag.y;
    drag.dy = raw > 0 ? raw : raw * 0.15;
    panel.style.transform = `translateY(${drag.dy}px)`;
    back.style.opacity = String(Math.max(0, 1 - Math.max(0, drag.dy) / drag.h));
  });
  const end = () => {
    if (!drag) return;
    const { dy, t, h: height } = drag;
    drag = null;
    const fast = dy / Math.max(1, performance.now() - t) > 0.11;
    panel.style.transition = '';
    back.style.transition = '';
    void panel.offsetHeight; // Übergang wieder einschalten, bevor die Lage sich ändert
    panel.style.transform = '';
    back.style.opacity = '';
    if (dy > 0 && (fast || dy > height / 3)) closeSheet();
  };
  panel.addEventListener('pointerup', end);
  panel.addEventListener('pointercancel', end);
}

// Inhalt des offenen Dialogs austauschen, ohne ihn zu schließen
export function swapSheet(content) {
  if (!sheet) return openSheet(content);
  sheet.panel.querySelector('.sheet__body').replaceChildren(content);
  sheet.panel.scrollTop = 0;
}

export function closeSheet(instant) {
  const s = sheet;
  if (!s) return;
  sheet = null;
  document.removeEventListener('keydown', s.onKey);
  document.documentElement.classList.remove('has-sheet');
  behind(false);
  if (instant) s.el.remove();
  else {
    s.el.classList.add('is-closing');
    s.el.classList.remove('is-open');
    setTimeout(() => s.el.remove(), 240);
  }
  if (s.prev?.focus && document.contains(s.prev)) s.prev.focus({ preventScroll: true });
  s.onClose?.();
}

export const sheetHead = (title, sub) => h('div', { class: 'sheet__head' },
  h('div', null, h('h2', { class: 'h2' }, title), sub && h('p', { class: 'muted' }, sub)),
  h('button', { class: 'iconbtn iconbtn--fog', type: 'button', 'aria-label': t('Schließen'), onclick: () => closeSheet() }, icon('x', 20)));

/* ---------- Kurzer Hinweis am unteren Rand ---------- */

let toastTimer = 0;

// toast('Text') oder toast('Text', { undo: fn }). Mit „Rückgängig" bleibt der Hinweis länger stehen,
// und solange Finger, Maus oder Tastatur darauf sind, verschwindet er gar nicht.
export function toast(msg, { undo } = {}) {
  const root = document.getElementById('toast-root');
  let left = undo ? 6000 : 2800;
  let since = 0;
  const hide = () => {
    clearTimeout(toastTimer);
    el.classList.remove('is-in');
    setTimeout(() => el.remove(), 220);
  };
  const run = () => { since = Date.now(); clearTimeout(toastTimer); toastTimer = setTimeout(hide, left); };
  const pause = () => { clearTimeout(toastTimer); left = Math.max(1200, left - (Date.now() - since)); };
  const el = h('div', { class: 'toast' + (undo ? ' toast--undo' : ''), role: 'status' },
    h('span', { class: 'toast__msg' }, msg),
    undo ? h('button', { class: 'toast__btn', type: 'button', onclick: () => { hide(); undo(); toast(t('Rückgängig gemacht.')); } }, icon('undo', 18), t('Rückgängig')) : null);
  // Wer den Hinweis gelesen hat und weggeht, braucht ihn nicht mehr lange
  const resume = () => { left = Math.min(left, 1800); run(); };
  if (undo) {
    el.addEventListener('pointerenter', pause);
    el.addEventListener('pointerleave', resume);
    el.addEventListener('focusin', pause);
    el.addEventListener('focusout', resume);
  }
  root.replaceChildren(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-in')));
  run();
}

/* ---------- Formularfeld ---------- */

let fieldId = 0;

export function field(label, input, hint) {
  const id = input.id || (input.id = 'f' + (++fieldId));
  return h('div', { class: 'field' }, h('label', { for: id }, label), input, hint && h('p', { class: 'field__hint' }, hint));
}

/* ---------- Monatskalender ---------- */

// cell(datum, imMonat) liefert das Element für einen Tag.
export function calendar({ year, month, onNav, cell }) {
  return h('div', { class: 'cal' },
    h('div', { class: 'cal__head' },
      h('div', { class: 'cal__month' }, D.monthLabel(year, month)),
      h('div', { class: 'cal__nav' },
        h('button', { class: 'iconbtn iconbtn--fog', type: 'button', 'aria-label': t('Voriger Monat'), onclick: () => onNav(-1) }, icon('left', 20)),
        h('button', { class: 'iconbtn iconbtn--fog', type: 'button', 'aria-label': t('Nächster Monat'), onclick: () => onNav(1) }, icon('right', 20)))),
    h('div', { class: 'cal__wd', 'aria-hidden': 'true' }, D.weekdays().map(w => h('span', null, w))),
    h('div', { class: 'cal__grid' }, D.monthGrid(year, month).map(d => cell(d, D.parse(d).getMonth() === month))));
}

/* ---------- Kopf einer Ansicht ---------- */

export const pageHead = (title, sub, extra) => h('header', { class: 'head' },
  h('div', null, h('h1', { class: 'title' }, title), sub && h('p', { class: 'sub' }, sub)), extra);
