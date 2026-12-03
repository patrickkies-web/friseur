// Rahmen der App: Bereiche, Navigation und das Neuzeichnen nach jeder Änderung.

import * as store from './store.js';
import { CONFIG } from './config.js';
import { h, icon, seg, closeSheet, toast, openSheet, sheetHead } from './ui.js';
import * as i18n from './i18n.js';
import { t } from './i18n.js';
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
  start: { side: 'kunde', label: () => t('Start'), icon: 'home', view: Start },
  termin: { side: 'kunde', label: () => t('Termin'), icon: 'calendar', view: Termin },
  preise: { side: 'kunde', label: () => t('Preise'), icon: 'list', view: Preise },
  karte: { side: 'kunde', label: () => t('Karte'), icon: 'card', view: Karte },
  echtbetrieb: { side: 'salon', label: () => t('Echtbetrieb'), icon: 'live', view: Echtbetrieb },
  zentrale: { side: 'salon', label: () => t('Zentrale'), icon: 'grid', view: Zentrale },
  kunden: { side: 'salon', label: () => t('Kunden'), icon: 'users', view: Kunden },
  angebot: { side: 'salon', label: () => t('Angebot'), icon: 'scissors', view: Angebot },
  analyse: { side: 'salon', label: () => t('Analyse'), icon: 'chart', view: Analyse },
  platz: { side: 'platz', label: () => t('Mein Platz'), icon: 'user', view: Platz },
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
  side.replaceChildren(
    seg([{ value: 'kunde', label: t('Kunde') }, { value: 'salon', label: t('Salon') }, { value: 'platz', label: t('Platz') }],
      route.side, s => ctx.go(last[s]), t('Ansicht wechseln')),
    langButton());
  dock.setAttribute('aria-label', t('Bereiche'));
  dock.replaceChildren(...Object.entries(ROUTES)
    .filter(([, r]) => r.side === route.side)
    .map(([key, r]) => h('a', { class: 'dock__item', href: '#' + key, 'aria-current': key === name ? 'page' : null },
      icon(r.icon, 22), h('span', null, r.label()))));
}

/* ---------- Sprache ---------- */

// Kleiner Knopf oben rechts mit dem Kürzel der Sprache. Die Wahl gilt für App und Willkommensseite.
function langButton() {
  return h('button', { class: 'langbtn', type: 'button', 'aria-label': t('Sprache wählen'), onclick: langSheet },
    icon('globe', 18), h('span', null, i18n.lang().toUpperCase()));
}

export function langSheet() {
  openSheet(h('div', { class: 'form' },
    sheetHead(t('Sprache'), null),
    h('div', { class: 'langs' }, i18n.LANGS.map(l => h('button', {
      class: 'choice', type: 'button', lang: l.code, dir: l.rtl ? 'rtl' : 'ltr', 'aria-pressed': String(l.code === i18n.lang()),
      onclick: async () => {
        closeSheet(true);
        await i18n.use(l.code);
        applyTexts();
        render();
      },
    }, h('strong', { class: 'row__main' }, l.name), h('span', { class: 'langs__code' }, l.code.toUpperCase()))))),
  { label: t('Sprache') });
}

// Feste Texte in app.html
function applyTexts() {
  document.title = t('Termin buchen bei {salon}', { salon: CONFIG.salon.name });
  document.querySelector('.brand')?.setAttribute('aria-label', t('Zur Willkommensseite'));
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

await i18n.init();
document.getElementById('brand-name').textContent = CONFIG.salon.short;
applyTexts();
store.init();
fromQuery();
store.subscribe(() => update(true));

// Was ein anderes Fenster geändert hat, kurz melden: wer, bei wem, was
store.onRemote(changes => {
  const { a, from, arrived, left } = changes[0];
  const p = store.staffById(a.staffId);
  const vars = { name: a.name, person: p ? p.name.split(' ')[0] : '' };
  const what = arrived ? (p ? t('{name} ist da, Termin bei {person}.', vars) : t('{name} ist da.', vars))
    : left ? t('{name} ist doch nicht da.', vars)
      : { active: t('{name} ist jetzt dran.', vars), done: t('{name} war da.', vars), noshow: t('{name} ist nicht erschienen.', vars), cancelled: t('{name} hat abgesagt.', vars),
        booked: from ? t('{name} wartet wieder.', vars) : t('{name} hat neu gebucht.', vars) }[a.status] || t('{name}: Termin geändert.', vars);
  const more = changes.length > 1 ? ' ' + i18n.tn(changes.length - 1, '(und {n} weitere Änderung)', '(und {n} weitere Änderungen)') : '';
  // Wer es betrifft, steht vorn: „Tom: Mehmet Yıldız war da."
  toast((p && !arrived ? `${vars.person}: ` : '') + what + more);
});
window.addEventListener('hashchange', () => update(false));
render();

// Vergangene Termine bestätigen sich von selbst (wenn eingeschaltet). Ein Blick alle 20 Sekunden reicht.
setInterval(() => { if (!document.hidden) store.autoConfirm(); }, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) store.autoConfirm(); });
