// Rahmen der App: Bereiche, Navigation und das Neuzeichnen nach jeder Änderung.

import * as store from './store.js';
import { CONFIG } from './config.js';
import { h, icon, seg, closeSheet } from './ui.js';
import * as Start from './views/start.js';
import * as Termin from './views/termin.js';
import * as Preise from './views/preise.js';
import * as Karte from './views/karte.js';
import * as Echtbetrieb from './views/echtbetrieb.js';
import * as Zentrale from './views/zentrale.js';
import * as Kunden from './views/kunden.js';
import * as Angebot from './views/angebot.js';
import * as Analyse from './views/analyse.js';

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
};
const last = { kunde: 'start', salon: 'echtbetrieb' };

const main = document.getElementById('main');
const dock = document.getElementById('dock');
const side = document.getElementById('side');

let current = null;
let cleanup = null;
let params = null;
let busy = false;
let again = false;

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
  rerender: () => render(),
};

function render() {
  if (busy) { again = true; return; }
  busy = true;
  try {
    const name = routeName();
    const route = ROUTES[name];
    const changed = name !== current;
    const y = window.scrollY;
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
  } finally {
    busy = false;
    if (again) { again = false; render(); }
  }
}

function chrome(name, route) {
  document.documentElement.dataset.side = route.side;
  side.replaceChildren(seg(
    [{ value: 'kunde', label: 'Kunde' }, { value: 'salon', label: 'Salon' }],
    route.side, s => ctx.go(last[s]), 'Ansicht wechseln'));
  dock.replaceChildren(...Object.entries(ROUTES)
    .filter(([, r]) => r.side === route.side)
    .map(([key, r]) => h('a', { class: 'dock__item', href: '#' + key, 'aria-current': key === name ? 'page' : null },
      icon(r.icon, 22), h('span', null, r.label))));
}

document.getElementById('brand-name').textContent = CONFIG.salon.short;
store.init();
store.subscribe(render);
window.addEventListener('hashchange', render);
render();
