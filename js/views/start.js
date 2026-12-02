// Startseite des Salons, wie Kundinnen und Kunden sie sehen.

import { CONFIG } from '../config.js';
import * as store from '../store.js';
import * as D from '../dates.js';
import { h, put, icon, avatar, eur } from '../ui.js';

export function render(root, ctx) {
  const s = store.get();
  const t = D.today();
  const quick = store.service(CONFIG.quickService) || s.services[0];
  const slots = quick ? store.nextFree(quick.dur, null, 4) : [];
  const me = store.me();
  const T = CONFIG.loyalty.target;
  // Öffnungszeit laut Salon. Ist an einem Ruhetag trotzdem jemand eingeplant, gilt der Dienstplan.
  const planned = s.staff.map(p => store.dayPlan(p.id, t)).filter(p => p && !p.sick && p.r.length).flatMap(p => p.r);
  const open = CONFIG.hours[D.dow(t)] || (planned.length ? [Math.min(...planned.map(r => r[0])), Math.max(...planned.map(r => r[1]))] : null);
  const now = store.now();
  const nextOpen = [1, 2, 3, 4, 5, 6, 7].map(i => (D.dow(t) + i) % 7).find(i => CONFIG.hours[i]);
  const tops = s.services.filter(x => x.top).slice(0, 4);
  const week = D.range(D.weekStart(t), 7);

  put(root, 
    h('section', { class: 'hero wash' },
      h('h1', { class: 'hero__title' }, CONFIG.salon.name),
      h('p', { class: 'hero__lead' }, `${CONFIG.salon.claim}, ${CONFIG.salon.street}. Such dir Person, Tag und Uhrzeit aus.`),
      slots.length ? h('div', { class: 'hero__slots' },
        h('p', { class: 'hero__label' }, `Nächste freie Termine für ${quick.name}`),
        h('div', { class: 'pills' }, slots.map(sl => h('button', {
          class: 'pill pill--paper', type: 'button',
          onclick: () => ctx.go('termin', { serviceId: quick.id, staffId: null, date: sl.date, start: sl.start }),
        }, h('span', { class: 'pill__top' }, D.relDay(sl.date)), h('strong', { class: 'num' }, D.time(sl.start)))))) : null,
      h('a', { class: 'btn btn--ink', href: '#termin' }, 'Termin aussuchen')),

    h('div', { class: 'duo' },
      h('a', { class: 'card tile', href: '#karte' },
        h('h2', { class: 'h3' }, 'Stempelkarte'),
        h('div', { class: 'dots', 'aria-hidden': 'true' }, Array.from({ length: T }, (_, i) => h('i', { class: me && i < me.stamps ? 'is-on' : '' }))),
        h('p', { class: 'muted' }, me ? `${me.stamps} von ${T} Stempeln` : `${T} Besuche, dann ist ${CONFIG.loyalty.reward} geschenkt`)),
      h('div', { class: 'card tile' },
        h('h2', { class: 'h3' }, 'Heute'),
        h('p', { class: 'tile__big' }, open ? D.span(open) : 'Ruhetag'),
        h('p', { class: 'muted' }, !open ? (nextOpen != null ? `Wieder am ${D.WD_LONG[nextOpen]}` : 'Zurzeit geschlossen')
          : now < open[0] ? `Öffnet um ${D.time(open[0])} Uhr` : now < open[1] ? 'Jetzt geöffnet' : 'Für heute geschlossen'))),

    h('section', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, 'Wer wann da ist'), h('p', { class: 'muted' }, 'Diese Woche. Tipp auf eine Person, um bei ihr zu buchen.')),
      h('div', { class: 'rows' }, s.staff.map(p => h('button', { class: 'row row--btn', type: 'button', onclick: () => ctx.go('termin', { staffId: p.id }) },
        avatar(p, 48),
        h('span', { class: 'row__main' }, h('strong', null, p.name), h('span', { class: 'muted' }, p.role),
          h('span', { class: 'weekdots', role: 'img', 'aria-label': 'Arbeitstage: ' + (week.filter(d => store.isPresent(p.id, d)).map(d => D.WD[D.dow(d)]).join(', ') || 'keine') },
            week.map(d => h('i', { class: (store.isPresent(p.id, d) ? 'is-on' : '') + (d === t ? ' is-today' : ''), style: { '--c': p.color } }, D.WD[D.dow(d)])))),
        icon('right', 20))))),

    tops.length ? h('section', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, 'Oft gebucht')),
      h('div', { class: 'rows' }, tops.map(sv => h('button', { class: 'row row--btn', type: 'button', onclick: () => ctx.go('termin', { serviceId: sv.id }) },
        h('span', { class: 'row__main' }, h('strong', null, sv.name), h('span', { class: 'muted' }, `${sv.desc ? sv.desc + ', ' : ''}${sv.dur} Min.`)),
        h('strong', { class: 'num' }, eur(sv.price))))),
      h('a', { class: 'btn btn--fog', href: '#preise' }, 'Ganze Preisliste ansehen')) : null,

    h('section', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, 'Öffnungszeiten')),
      h('dl', { class: 'hours' }, CONFIG.hours.map((r, i) => h('div', { class: i === D.dow(t) ? 'is-today' : '' },
        h('dt', null, D.WD_LONG[i]), h('dd', { class: 'num' }, r ? `${D.span(r)} Uhr` : 'geschlossen')))),
      h('p', { class: 'contact' }, icon('home', 18), `${CONFIG.salon.street}, ${CONFIG.salon.city}`),
      h('p', { class: 'contact' }, icon('bell', 18), `Telefon ${CONFIG.salon.phone}`)),

    h('p', { class: 'note' }, 'Beispielsalon. Namen, Preise und Termine sind erfunden und bleiben auf diesem Gerät.'));
}
