// Startseite des Salons, wie Kundinnen und Kunden sie sehen.

import { CONFIG } from '../config.js';
import * as store from '../store.js';
import * as D from '../dates.js';
import { t, tc } from '../i18n.js';
import { h, put, icon, avatar, eur } from '../ui.js';

export function render(root, ctx) {
  const s = store.get();
  const today = D.today();
  const quick = store.service(CONFIG.quickService) || s.services[0];
  const slots = quick ? store.nextFree(quick.dur, null, 4) : [];
  const me = store.me();
  const T = CONFIG.loyalty.target;
  // Öffnungszeit laut Salon. Ist an einem Ruhetag trotzdem jemand eingeplant, gilt der Dienstplan.
  const planned = s.staff.map(p => store.dayPlan(p.id, today)).filter(p => p && !p.sick && p.r.length).flatMap(p => p.r);
  const open = CONFIG.hours[D.dow(today)] || (planned.length ? [Math.min(...planned.map(r => r[0])), Math.max(...planned.map(r => r[1]))] : null);
  const now = store.now();
  const nextOpen = [1, 2, 3, 4, 5, 6, 7].map(i => (D.dow(today) + i) % 7).find(i => CONFIG.hours[i]);
  const tops = s.services.filter(x => x.top).slice(0, 4);
  const week = D.range(D.weekStart(today), 7);

  put(root,
    h('section', { class: 'hero wash' },
      h('h1', { class: 'hero__title' }, CONFIG.salon.name),
      h('p', { class: 'hero__lead' }, t('{art}, {strasse}. Such dir Person, Tag und Uhrzeit aus.', { art: tc(CONFIG.salon.claim), strasse: CONFIG.salon.street })),
      slots.length ? h('div', { class: 'hero__slots' },
        h('p', { class: 'hero__label' }, t('Nächste freie Termine für {leistung}', { leistung: tc(quick.name) })),
        h('div', { class: 'pills' }, slots.map(sl => h('button', {
          class: 'pill pill--paper', type: 'button',
          onclick: () => ctx.go('termin', { serviceId: quick.id, staffId: null, date: sl.date, start: sl.start }),
        }, h('span', { class: 'pill__top' }, D.relDay(sl.date)), h('strong', { class: 'num' }, D.time(sl.start)))))) : null,
      h('a', { class: 'btn btn--ink', href: '#termin' }, t('Termin aussuchen'))),

    h('div', { class: 'duo' },
      h('a', { class: 'card tile', href: '#karte' },
        h('h2', { class: 'h3' }, t('Stempelkarte')),
        h('div', { class: 'dots', 'aria-hidden': 'true' }, Array.from({ length: T }, (_, i) => h('i', { class: me && i < me.stamps ? 'is-on' : '' }))),
        h('p', { class: 'muted' }, me ? t('{n} von {von} Stempeln', { n: me.stamps, von: T }) : t('{n} Besuche, dann ist {belohnung} geschenkt', { n: T, belohnung: tc(CONFIG.loyalty.reward) }))),
      h('div', { class: 'card tile' },
        h('h2', { class: 'h3' }, t('Heute')),
        h('p', { class: 'tile__big' }, open ? D.span(open) : t('Ruhetag')),
        h('p', { class: 'muted' }, !open ? (nextOpen != null ? t('Wieder am {tag}', { tag: D.wdLong(nextOpen) }) : t('Zurzeit geschlossen'))
          : now < open[0] ? t('Öffnet um {zeit} Uhr', { zeit: D.time(open[0]) }) : now < open[1] ? t('Jetzt geöffnet') : t('Für heute geschlossen')))),

    h('section', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, t('Wer wann da ist')), h('p', { class: 'muted' }, t('Diese Woche. Tipp auf eine Person, um bei ihr zu buchen.'))),
      h('div', { class: 'rows' }, s.staff.map(p => h('button', { class: 'row row--btn', type: 'button', onclick: () => ctx.go('termin', { staffId: p.id }) },
        avatar(p, 48),
        h('span', { class: 'row__main' }, h('strong', null, p.name), h('span', { class: 'muted' }, tc(p.role)),
          h('span', { class: 'weekdots', role: 'img', 'aria-label': t('Arbeitstage: {tage}', { tage: week.filter(d => store.isPresent(p.id, d)).map(d => D.wd(D.dow(d))).join(', ') || t('keine') }) },
            week.map(d => h('i', { class: (store.isPresent(p.id, d) ? 'is-on' : '') + (d === today ? ' is-today' : ''), style: { '--c': p.color } }, D.wd(D.dow(d)))))),
        icon('right', 20))))),

    tops.length ? h('section', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, t('Oft gebucht'))),
      h('div', { class: 'rows' }, tops.map(sv => h('button', { class: 'row row--btn', type: 'button', onclick: () => ctx.go('termin', { serviceId: sv.id }) },
        h('span', { class: 'row__main' }, h('strong', null, tc(sv.name)), h('span', { class: 'muted' }, `${sv.desc ? tc(sv.desc) + ', ' : ''}${t('{n} Min.', { n: sv.dur })}`)),
        h('strong', { class: 'num' }, eur(sv.price))))),
      h('a', { class: 'btn btn--fog', href: '#preise' }, t('Ganze Preisliste ansehen'))) : null,

    h('section', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, t('Öffnungszeiten'))),
      h('dl', { class: 'hours' }, CONFIG.hours.map((r, i) => h('div', { class: i === D.dow(today) ? 'is-today' : '' },
        h('dt', null, D.wdLong(i)), h('dd', { class: 'num' }, r ? t('{zeiten} Uhr', { zeiten: D.span(r) }) : t('geschlossen'))))),
      h('p', { class: 'contact' }, icon('home', 18), `${CONFIG.salon.street}, ${CONFIG.salon.city}`),
      h('p', { class: 'contact' }, icon('bell', 18), t('Telefon {nummer}', { nummer: CONFIG.salon.phone }))),

    h('p', { class: 'note' }, t('Beispielsalon. Namen, Preise und Termine sind erfunden und bleiben auf diesem Gerät.')));
}
