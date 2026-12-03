// Willkommensseite: füllt Texte, freie Termine, Preise, Team und Öffnungszeiten aus derselben Quelle wie die App.
// Jeder Weg auf der Seite führt zum Buchen; wo es geht, mit schon gewählter Leistung, Person oder Uhrzeit.

import { CONFIG } from './config.js';
import * as store from './store.js';
import * as D from './dates.js';
import * as i18n from './i18n.js';
import { t, tc } from './i18n.js';
import { h, icon, avatar, eur, openSheet, closeSheet, sheetHead } from './ui.js';

await i18n.init();
store.init();
const s = store.get();
const today = D.today();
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

/* ---------- Feste Texte der Seite in der gewählten Sprache ---------- */

// data-t: Text des Elements, data-t-alt / data-t-aria: Bildbeschreibung und Vorlesetext. Der deutsche Text im HTML ist der Schlüssel.
document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t || el.textContent.trim()); });
document.querySelectorAll('[data-t-alt]').forEach(el => { el.alt = t(el.dataset.tAlt); });
document.querySelectorAll('[data-t-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.tAria)); });

/* ---------- Sprache wählen. Die Seite lädt danach neu, die App übernimmt dieselbe Wahl. ---------- */

const langBtn = document.getElementById('lang');
langBtn.append(icon('globe', 18), h('span', null, i18n.lang().toUpperCase()));
langBtn.setAttribute('aria-label', t('Sprache wählen'));
langBtn.addEventListener('click', () => openSheet(h('div', { class: 'form' },
  sheetHead(t('Sprache'), null),
  h('div', { class: 'langs' }, i18n.LANGS.map(l => h('button', {
    class: 'choice', type: 'button', lang: l.code, dir: l.rtl ? 'rtl' : 'ltr', 'aria-pressed': String(l.code === i18n.lang()),
    onclick: async () => { closeSheet(true); await i18n.use(l.code); location.reload(); },
  }, h('strong', { class: 'row__main' }, l.name), h('span', { class: 'langs__code' }, l.code.toUpperCase()))))),
{ label: t('Sprache') }));

/* ---------- Texte und Kontakt ---------- */

document.title = CONFIG.salon.name;
document.querySelectorAll('[data-salon]').forEach(el => { el.textContent = CONFIG.salon[el.dataset.salon] || ''; });
document.querySelectorAll('[data-site]').forEach(el => {
  const text = tc(CONFIG.site?.[el.dataset.site] || '');
  el.textContent = text;
  el.hidden = !text;
});
const address = `${CONFIG.salon.street}, ${CONFIG.salon.city}`;
document.getElementById('maps').href = CONFIG.site?.maps || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${CONFIG.salon.name}, ${address}`)}`;
document.getElementById('phone').href = `tel:${CONFIG.salon.phone.replace(/[^0-9+]/g, '')}`;
document.getElementById('phone-text').textContent = t('Telefon {nummer}', { nummer: CONFIG.salon.phone });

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
  document.getElementById('free-label').textContent = t('Nächste freie Termine für {leistung}', { leistung: tc(quick.name) });
  document.getElementById('free-pills').append(...slots.map(sl => h('a', {
    class: 'pill pill--paper', href: bookLink({ leistung: quick.id, tag: sl.date, zeit: sl.start }),
    'aria-label': t('{leistung} {tag} um {zeit} Uhr buchen', { leistung: tc(quick.name), tag: D.relDay(sl.date), zeit: D.time(sl.start) }),
  }, h('span', { class: 'pill__top' }, D.relDay(sl.date)), h('strong', { class: 'num' }, D.time(sl.start)))));
  document.getElementById('free').hidden = false;
  const first = slots[0];
  const who = store.staffById(first.staffId);
  const when = t('{tag} um {zeit} Uhr', { tag: D.relDay(first.date), zeit: D.time(first.start) });
  document.getElementById('final-next').textContent = (who ? t('Frei ist zum Beispiel {wann} bei {person}.', { wann: when, person: firstName(who) }) : t('Frei ist zum Beispiel {wann}.', { wann: when }))
    + ' ' + t('Such dir Zeit und Person aus, das dauert keine Minute.');
  document.getElementById('sticky-next').textContent = t('frei ab {wann}', { wann: when });
  document.getElementById('final-cta').href = bookLink({ leistung: quick.id, tag: first.date, zeit: first.start });
}

/* ---------- Kennzahlen aus dem Betrieb (keine erfundenen Versprechen) ---------- */

const openDays = CONFIG.hours.map((r, i) => (r ? D.wd(i) : null)).filter(Boolean);
document.getElementById('facts').append(
  ...[
    [String(s.staff.length), i18n.tn(s.staff.length, 'Person im Team', 'Leute im Team')],
    [openDays.length > 1 ? t('{von} bis {bis}', { von: openDays[0], bis: openDays[openDays.length - 1] }) : openDays[0] || t('nach Absprache'), t('geöffnet')],
    [t('rund um die Uhr'), t('online buchen')],
  ].map(([value, label]) => h('div', { class: 'fact' }, h('dt', null, label), h('dd', null, value))));

/* ---------- Beliebte Leistungen ---------- */

const tops = s.services.filter(x => x.top).slice(0, 5);
const list = tops.length ? tops : s.services.slice(0, 5);
document.getElementById('top-services').append(...list.map(x => h('a', { class: 'row row--btn price', href: bookLink({ leistung: x.id }) },
  h('span', { class: 'row__main' }, h('strong', null, tc(x.name)), h('span', { class: 'muted' }, `${x.desc ? tc(x.desc) + ', ' : ''}${t('{n} Min.', { n: x.dur })}`)),
  h('span', { class: 'price__dots', 'aria-hidden': 'true' }),
  h('strong', { class: 'num' }, eur(x.price)))));

/* ---------- Team mit Porträts ---------- */

const slug = name => firstName({ name }).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-');
const week = D.range(D.weekStart(today), 7);
document.getElementById('team-grid').append(...s.staff.map(p => {
  const file = `fotos/team-${slug(p.name)}.jpg`;
  const img = h('img', { src: file, alt: t('Porträt von {person}', { person: firstName(p) }), 'data-photo': '', loading: 'lazy' });
  const card = h('a', { class: 'tcard', href: bookLink({ mit: p.id }), style: { '--c': p.color } },
    h('figure', { class: 'photo photo--portrait' },
      img,
      h('div', { class: 'photo__fallback', 'aria-hidden': 'true' }, avatar(p, 72)),
      // Hinweis für den Salon, welches Foto hierher gehört. Steht nur da, solange die Datei fehlt.
      h('figcaption', { class: 'photo__hint', lang: 'de', dir: 'ltr' }, h('strong', null, file), h('span', null, `Porträt von ${firstName(p)}, Schulterhöhe, ruhiger Hintergrund. Quadratisch.`))),
    h('span', { class: 'tcard__body' },
      h('strong', { class: 'tcard__name' }, firstName(p)),
      h('span', { class: 'muted' }, tc(p.role)),
      h('span', { class: 'weekdots', role: 'img', 'aria-label': t('Diese Woche da: {tage}', { tage: week.filter(d => store.isPresent(p.id, d)).map(d => D.wd(D.dow(d))).join(', ') || t('keine Tage') }) },
        week.map(d => h('i', { class: (store.isPresent(p.id, d) ? 'is-on' : '') + (d === today ? ' is-today' : ''), style: { '--c': p.color } }, D.wd(D.dow(d))))),
      h('span', { class: 'tcard__cta' }, t('Bei {person} buchen', { person: firstName(p) }), icon('right', 18))));
  watchPhoto(img);
  return card;
}));

/* ---------- Stempelkarte als Bild ---------- */

const T = CONFIG.loyalty.target;
document.getElementById('stamps').append(...Array.from({ length: T }, (_, i) => h('span', { class: 'stamp' + (i < T - 1 ? ' is-on' : '') }, i < T - 1 ? icon('scissors', 18) : icon('gift', 20))));

/* ---------- Öffnungszeiten ---------- */

document.getElementById('hours').append(...CONFIG.hours.map((r, i) => h('div', { class: i === D.dow(today) ? 'is-today' : '' },
  h('dt', null, D.wdLong(i)), h('dd', { class: 'num' }, r ? t('{zeiten} Uhr', { zeiten: D.span(r) }) : t('geschlossen')))));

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
