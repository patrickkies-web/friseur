// Rahmen der App: Bereiche, Navigation und das Neuzeichnen nach jeder Änderung.

import * as store from './store.js';
import { CONFIG } from './config.js';
import { h, icon, seg, closeSheet, toast } from './ui.js';
import * as Start from './views/start.js';
import * as Termin from './views/termin.js';
import * as Preise from './views/preise.js';
import * as Karte from './views/karte.js';
import * as Echtbetrieb from './views/echtbetrieb.js';
import * as Zentrale from './views/zentrale.js';
import * as Kunden from './views/kunden.js';
import * as Angebot from './views/angebot.js';
import * as Analyse from './views/analyse.js';
import * as Platz from './views/platz.js';

// Der Name hinter dem # in der Adresse wählt den Bereich.
const ROUTES = {
  start: { side: 'kunde', label: 'Start', icon: 'home', view: Start },
  termin: { side: 'kunde', label: 'Termin', icon: 'calendar', view: Termin },
  preise: { side: 'kunde', label: 'Preise', icon: 'list', view: Preise },
  karte: { side: 'kunde', label: 'Karte', icon: 'card', view: Karte },
  echtbetrieb: { side: 'salon', label: 'Echtbetrieb', icon: 'live', view: Echtbetrieb },
  zentrale: { side: 'salon', label: 'Zentrale', icon: 'grid', view: Zentrale },
  kunden: { side: 'salon', label: 'Kunden', icon: 'users', view: Kunden },
  angebot: { side: 'salon', label: 'Angebot', icon: 'scissors', view: Angebot },
  analyse: { side: 'salon', label: 'Analyse', icon: 'chart', view: Analyse },
  platz: { side: 'platz', label: 'Mein Platz', icon: 'user', view: Platz },
};
const last = { kunde: 'start', salon: 'echtbetrieb', platz: 'platz' };

const main = document.getElementById('main');
const dock = document.getElementById('dock');
const side = document.getElementById('side');

let current = null;
let cleanup = null;
let params = null;
let busy = false;
let again = false;

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

// Änderungen gleiten über, statt zu springen: Der Browser blendet alt und neu weich ineinander,
// Elemente mit gleichem Namen (z. B. ein Termin) wandern an ihren neuen Platz.
function update(smooth) {
  if (smooth && document.startViewTransition && !calm.matches && !document.hidden) {
    const vt = document.startViewTransition(() => render());
    // Kommt die nächste Änderung, bevor die vorige fertig übergeblendet ist, wird die vorige übersprungen. Das ist gewollt.
    vt.ready.catch(() => {});
    vt.updateCallbackDone.catch(() => {});
  } else render();
}

// Welches Element hatte den Fokus? Nach dem Neuzeichnen soll er an derselben Stelle bleiben.
function focusKey(el) {
  if (!el || el === document.body || !main.contains(el)) return null;
  if (el.id) return { id: el.id };
  return { tag: el.tagName, label: el.getAttribute('aria-label'), text: el.textContent.trim() };
}
function restoreFocus(k) {
  if (!k) return;
  const el = k.id ? document.getElementById(k.id)
    : [...main.querySelectorAll(k.tag)].find(x => (k.label ? x.getAttribute('aria-label') === k.label : x.textContent.trim() === k.text));
  if (el && main.contains(el)) el.focus({ preventScroll: true });
}

const routeName = () => {
  const n = location.hash.slice(1);
  return ROUTES[n] ? n : 'start';
};

// Wird jeder Ansicht mitgegeben: Bereich wechseln (mit Vorauswahl) oder neu zeichnen.
const ctx = {
  go(name, p) {
    params = p || null;
    if (routeName() === name) render();
    else location.hash = name;
  },
  rerender: opts => update(!!opts?.smooth),
};

function render() {
  if (busy) { again = true; return; }
  busy = true;
  try {
    const name = routeName();
    const route = ROUTES[name];
    const changed = name !== current;
    const y = window.scrollY;
    const focus = changed ? null : focusKey(document.activeElement);
    if (cleanup) { cleanup(); cleanup = null; }
    if (changed) closeSheet(true);
    const p = params;
    params = null;
    // Höhe kurz festhalten, damit die Seite beim Austauschen nicht nach oben springt
    main.style.minHeight = main.offsetHeight + 'px';
    main.replaceChildren();
    main.dataset.view = name;
    cleanup = route.view.render(main, ctx, p) || null;
    main.style.minHeight = '';
    chrome(name, route);
    current = name;
    last[route.side] = name;
    window.scrollTo(0, changed ? 0 : y);
    restoreFocus(focus);
  } finally {
    busy = false;
    if (again) { again = false; render(); }
  }
}

function chrome(name, route) {
  document.documentElement.dataset.side = route.side;
  side.replaceChildren(seg(
    [{ value: 'kunde', label: 'Kunde' }, { value: 'salon', label: 'Salon' }, { value: 'platz', label: 'Platz' }],
    route.side, s => ctx.go(last[s]), 'Ansicht wechseln'));
  dock.replaceChildren(...Object.entries(ROUTES)
    .filter(([, r]) => r.side === route.side)
    .map(([key, r]) => h('a', { class: 'dock__item', href: '#' + key, 'aria-current': key === name ? 'page' : null },
      icon(r.icon, 22), h('span', null, r.label))));
}

// Von der Willkommensseite kommen Links wie app.html?leistung=herren&tag=2026-12-03&zeit=780#termin.
// Sie wählen beim Buchen schon vor, was feststeht; danach verschwindet der Zusatz aus der Adresse.
function fromQuery() {
  try {
    const q = new URLSearchParams(location.search);
    if (!q.toString()) return;
    const p = {};
    if (q.get('leistung')) p.serviceId = q.get('leistung');
    if (q.get('mit')) p.staffId = q.get('mit');
    if (q.get('tag')) p.date = q.get('tag');
    if (q.get('zeit') && q.get('tag')) p.start = Number(q.get('zeit'));
    if (Object.keys(p).length && routeName() === 'termin') params = p;
    history.replaceState(null, '', location.pathname + location.hash);
  } catch { /* ohne Zusatz geht es einfach beim ersten Schritt los */ }
}

document.getElementById('brand-name').textContent = CONFIG.salon.short;
document.title = `Termin buchen bei ${CONFIG.salon.name}`;
store.init();
fromQuery();
store.subscribe(() => update(true));

// Was ein anderes Fenster geändert hat, kurz melden: wer, bei wem, was
store.onRemote(changes => {
  const { a, from } = changes[0];
  const p = store.staffById(a.staffId);
  const who = p ? `${p.name.split(' ')[0]}: ` : '';
  const what = { active: 'ist jetzt dran', done: 'war da', noshow: 'nicht erschienen', cancelled: 'abgesagt', booked: from ? 'wartet wieder' : 'neu eingetragen' }[a.status] || 'geändert';
  const more = changes.length > 1 ? ` (und ${changes.length - 1} weitere Änderung${changes.length > 2 ? 'en' : ''})` : '';
  toast(`${who}${a.name} ${what}${more}`);
});
window.addEventListener('hashchange', () => update(false));
render();

// Vergangene Termine bestätigen sich von selbst (wenn eingeschaltet). Ein Blick alle 20 Sekunden reicht.
setInterval(() => { if (!document.hidden) store.autoConfirm(); }, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) store.autoConfirm(); });
