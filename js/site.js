// Willkommensseite: füllt Texte, freie Termine, Preise, Team und Öffnungszeiten aus derselben Quelle wie die App.
// Jeder Weg auf der Seite führt zum Buchen; wo es geht, mit schon gewählter Leistung, Person oder Uhrzeit.

import { CONFIG } from './config.js';
import * as store from './store.js';
import * as D from './dates.js';
import { h, icon, avatar, eur } from './ui.js';

store.init();
const s = store.get();
const t = D.today();
const firstName = p => p.name.split(' ')[0];

// Link in die App mit Vorauswahl. Die App liest ?leistung=, ?mit=, ?tag= und ?zeit= beim Öffnen.
function bookLink({ leistung, mit, tag, zeit } = {}) {
  const q = new URLSearchParams();
  if (leistung) q.set('leistung', leistung);
  if (mit) q.set('mit', mit);
  if (tag) q.set('tag', tag);
  if (zeit != null) q.set('zeit', String(zeit));
  const qs = q.toString();
  return `app.html${qs ? '?' + qs : ''}#termin`;
}

/* ---------- Texte und Kontakt ---------- */

document.title = CONFIG.salon.name;
document.querySelectorAll('[data-salon]').forEach(el => { el.textContent = CONFIG.salon[el.dataset.salon] || ''; });
document.querySelectorAll('[data-site]').forEach(el => {
  const text = CONFIG.site?.[el.dataset.site] || '';
  el.textContent = text;
  el.hidden = !text;
});
const address = `${CONFIG.salon.street}, ${CONFIG.salon.city}`;
document.getElementById('maps').href = CONFIG.site?.maps || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${CONFIG.salon.name}, ${address}`)}`;
document.getElementById('phone').href = `tel:${CONFIG.salon.phone.replace(/[^0-9+]/g, '')}`;
document.getElementById('phone-text').textContent = `Telefon ${CONFIG.salon.phone}`;

/* ---------- Fotos: fehlt eine Datei, zeigt der Rahmen, was hineingehört ---------- */

document.querySelectorAll('img[data-photo]').forEach(watchPhoto);
function watchPhoto(img) {
  const fig = img.closest('.photo');
  const missing = () => fig.classList.add('is-missing');
  const loaded = () => fig.classList.remove('is-missing');
  if (img.complete) (img.naturalWidth ? loaded : missing)();
  img.addEventListener('error', missing);
  img.addEventListener('load', loaded);
}

/* ---------- Freie Termine zum Antippen ---------- */

const quick = store.service(CONFIG.quickService) || s.services[0];
const slots = quick ? store.nextFree(quick.dur, null, 4) : [];
if (slots.length) {
  document.getElementById('free-label').textContent = `Nächste freie Termine für ${quick.name}`;
  document.getElementById('free-pills').append(...slots.map(sl => h('a', {
    class: 'pill pill--paper', href: bookLink({ leistung: quick.id, tag: sl.date, zeit: sl.start }),
    'aria-label': `${quick.name} ${D.relDay(sl.date)} um ${D.time(sl.start)} Uhr buchen`,
  }, h('span', { class: 'pill__top' }, D.relDay(sl.date)), h('strong', { class: 'num' }, D.time(sl.start)))));
  document.getElementById('free').hidden = false;
  const first = slots[0];
  const who = store.staffById(first.staffId);
  const when = `${D.relDay(first.date)} um ${D.time(first.start)} Uhr`;
  document.getElementById('final-next').textContent = `Frei ist zum Beispiel ${when}${who ? ' bei ' + firstName(who) : ''}. Such dir Zeit und Person aus, das dauert keine Minute.`;
  document.getElementById('sticky-next').textContent = `frei ab ${when}`;
  document.getElementById('final-cta').href = bookLink({ leistung: quick.id, tag: first.date, zeit: first.start });
}

/* ---------- Kennzahlen aus dem Betrieb (keine erfundenen Versprechen) ---------- */

const openDays = CONFIG.hours.map((r, i) => (r ? D.WD[i] : null)).filter(Boolean);
document.getElementById('facts').append(
  ...[
    [String(s.staff.length), s.staff.length === 1 ? 'Person im Team' : 'Leute im Team'],
    [openDays.length > 1 ? `${openDays[0]} bis ${openDays[openDays.length - 1]}` : openDays[0] || 'nach Absprache', 'geöffnet'],
    ['rund um die Uhr', 'online buchen'],
  ].map(([value, label]) => h('div', { class: 'fact' }, h('dt', null, label), h('dd', null, value))));

/* ---------- Beliebte Leistungen ---------- */

const tops = s.services.filter(x => x.top).slice(0, 5);
const list = tops.length ? tops : s.services.slice(0, 5);
document.getElementById('top-services').append(...list.map(x => h('a', { class: 'row row--btn price', href: bookLink({ leistung: x.id }) },
  h('span', { class: 'row__main' }, h('strong', null, x.name), h('span', { class: 'muted' }, `${x.desc ? x.desc + ', ' : ''}${x.dur} Min.`)),
  h('span', { class: 'price__dots', 'aria-hidden': 'true' }),
  h('strong', { class: 'num' }, eur(x.price)))));

/* ---------- Team mit Porträts ---------- */

const slug = name => firstName({ name }).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-');
const week = D.range(D.weekStart(t), 7);
document.getElementById('team-grid').append(...s.staff.map(p => {
  const file = `fotos/team-${slug(p.name)}.jpg`;
  const img = h('img', { src: file, alt: `Porträt von ${firstName(p)}`, 'data-photo': '', loading: 'lazy' });
  const card = h('a', { class: 'tcard', href: bookLink({ mit: p.id }), style: { '--c': p.color } },
    h('figure', { class: 'photo photo--portrait' },
      img,
      h('div', { class: 'photo__fallback', 'aria-hidden': 'true' }, avatar(p, 72)),
      h('figcaption', { class: 'photo__hint' }, h('strong', null, file), h('span', null, `Porträt von ${firstName(p)}, Schulterhöhe, ruhiger Hintergrund. Quadratisch.`))),
    h('span', { class: 'tcard__body' },
      h('strong', { class: 'tcard__name' }, firstName(p)),
      h('span', { class: 'muted' }, p.role),
      h('span', { class: 'weekdots', role: 'img', 'aria-label': 'Diese Woche da: ' + (week.filter(d => store.isPresent(p.id, d)).map(d => D.WD[D.dow(d)]).join(', ') || 'keine Tage') },
        week.map(d => h('i', { class: (store.isPresent(p.id, d) ? 'is-on' : '') + (d === t ? ' is-today' : ''), style: { '--c': p.color } }, D.WD[D.dow(d)]))),
      h('span', { class: 'tcard__cta' }, `Bei ${firstName(p)} buchen`, icon('right', 18))));
  watchPhoto(img);
  return card;
}));

/* ---------- Stempelkarte als Bild ---------- */

const T = CONFIG.loyalty.target;
document.getElementById('stamps').append(...Array.from({ length: T }, (_, i) => h('span', { class: 'stamp' + (i < T - 1 ? ' is-on' : '') }, i < T - 1 ? icon('scissors', 18) : icon('gift', 20))));

/* ---------- Öffnungszeiten ---------- */

document.getElementById('hours').append(...CONFIG.hours.map((r, i) => h('div', { class: i === D.dow(t) ? 'is-today' : '' },
  h('dt', null, D.WD_LONG[i]), h('dd', { class: 'num' }, r ? `${D.span(r)} Uhr` : 'geschlossen'))));

/* ---------- Buchen-Leiste unten am Handy ---------- */

// Erscheint, sobald der große Knopf oben aus dem Bild ist, und geht wieder, wenn der Abschluss unten zu sehen ist
const sticky = document.getElementById('sticky');
const visible = new Map();
const io = new IntersectionObserver(entries => {
  entries.forEach(e => visible.set(e.target.id, e.isIntersecting));
  const show = visible.get('hero-cta') === false && !visible.get('buchen');
  sticky.classList.toggle('is-on', show);
  sticky.setAttribute('aria-hidden', String(!show));
  sticky.querySelector('a').tabIndex = show ? 0 : -1;
}, { threshold: 0 });
io.observe(document.getElementById('hero-cta'));
io.observe(document.getElementById('buchen'));
