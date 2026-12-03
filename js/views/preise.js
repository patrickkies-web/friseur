// Preisliste. Kategorien und Leistungen kommen aus dem Bereich „Angebot" des Salons.

import * as store from '../store.js';
import { t, tc } from '../i18n.js';
import { h, put, eur, pageHead } from '../ui.js';

export function render(root, ctx) {
  const s = store.get();
  const cats = s.categories.filter(c => s.services.some(x => x.cat === c.id));

  put(root,
    pageHead(t('Preise'), t('Tipp auf eine Leistung, um sie gleich zu buchen.')),
    cats.length ? h('div', { class: 'pricelist' }, cats.map(c => h('section', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, tc(c.name)), c.desc && h('p', { class: 'muted' }, tc(c.desc))),
      h('div', { class: 'rows' }, s.services.filter(x => x.cat === c.id).map(x => h('button', {
        class: 'row row--btn price', type: 'button', onclick: () => ctx.go('termin', { serviceId: x.id }),
      },
        h('span', { class: 'row__main' }, h('strong', null, tc(x.name)), h('span', { class: 'muted' }, `${x.desc ? tc(x.desc) + ', ' : ''}${t('{n} Min.', { n: x.dur })}`)),
        h('span', { class: 'price__dots', 'aria-hidden': 'true' }),
        h('strong', { class: 'num' }, eur(x.price))))))))
      : h('p', { class: 'empty' }, t('Der Salon hat noch keine Leistungen eingetragen.')));
}
