// Kundenstamm: wer ein Konto hat, wie oft jemand kommt und wer bald wieder fällig ist.

import { CONFIG } from '../config.js';
import * as store from '../store.js';
import * as D from '../dates.js';
import { t, tn, tc } from '../i18n.js';
import { h, put, icon, avatar, seg, pageHead, openSheet, sheetHead, toast } from '../ui.js';

const ui = { q: '', filter: 'alle' };

const STATUS = {
  ueberfaellig: [() => t('überfällig'), 'tag--bad'],
  faellig: [() => t('bald fällig'), 'tag--warn'],
  ok: [() => t('im Rhythmus'), 'tag--fog'],
  gebucht: [() => t('hat gebucht'), 'tag--good'],
  neu: [() => t('neu'), 'tag--fog'],
};
const ORDER = Object.keys(STATUS);
const statusText = st => STATUS[st][0]();

function dueText(r) {
  if (r.upcoming) return t('Nächster Termin {tag} um {zeit} Uhr', { tag: D.relDay(r.upcoming.date), zeit: D.time(r.upcoming.start) });
  if (r.dueIn == null) return t('Noch kein Rhythmus erkennbar');
  if (r.dueIn < 0) return tn(-r.dueIn, 'Seit {n} Tag überfällig', 'Seit {n} Tagen überfällig');
  return t('Nächster Besuch {wann} erwartet', { wann: D.inLabel(r.dueIn) });
}

function detail(c, r) {
  const T = CONFIG.loyalty.target;
  const gaps = r.gaps.slice(-8);
  const max = Math.max(1, ...gaps);
  const fact = (label, value, sub) => h('div', { class: 'fact' }, h('span', { class: 'muted' }, label), h('strong', null, value), sub && h('span', { class: 'muted' }, sub));
  const due = r.status === 'faellig' || r.status === 'ueberfaellig';

  openSheet(h('div', { class: 'form' },
    sheetHead(c.name, c.contact || t('Keine Kontaktangabe')),
    h('div', { class: 'facts' },
      fact(t('Bestätigte Besuche'), r.visits.length, t('Kunde seit {datum}', { datum: D.fullDate(c.since) })),
      fact(t('Rhythmus'), r.typical ? D.everyLabel(r.typical) : t('offen'),
        r.typical ? tn(Math.min(5, r.gaps.length), 'Mittel des letzten Abstands', 'Mittel der letzten {n} Abstände') : t('Ab zwei Besuchen')),
      fact(t('Letzter Besuch'), r.last ? D.agoLabel(D.diffDays(r.last, D.today())) : t('noch keiner'), r.last && D.fullDate(r.last)),
      fact(t('Stempelkarte'), t('{n} von {von}', { n: c.stamps, von: T }), c.vouchers ? tn(c.vouchers, '{n} Gutschein offen', '{n} Gutscheine offen') : t('kein Gutschein offen'))),
    h('p', { class: 'duebox ' + STATUS[r.status][1] }, dueText(r)),

    gaps.length ? h('div', { class: 'gaps' },
      h('h3', { class: 'h3' }, t('Abstände zwischen den Besuchen')),
      h('div', { class: 'gaps__plot', role: 'img', 'aria-label': t('Abstände in Tagen, älteste zuerst: {werte}', { werte: gaps.join(', ') }) },
        gaps.map(g => h('div', { class: 'gaps__col' }, h('span', { class: 'num' }, g), h('i', { style: { height: `${Math.max(8, g / max * 100)}%` } })))),
      h('p', { class: 'muted' }, t('Tage zwischen zwei Besuchen, der neueste Abstand steht am Ende.'))) : null,

    r.visits.length ? h('div', null,
      h('h3', { class: 'h3' }, t('Letzte Besuche')),
      h('div', { class: 'rows' }, r.visits.slice(-6).reverse().map(a => {
        const p = store.staffById(a.staffId);
        return h('div', { class: 'row' }, h('span', { class: 'row__main' }, h('strong', null, D.fullDate(a.date)),
          h('span', { class: 'muted' }, p ? t('{leistung} bei {person}', { leistung: tc(a.label), person: p.name }) : tc(a.label))),
          a.stamped ? h('span', { class: 'tag tag--fog' }, icon('scissors', 14), t('Stempel')) : a.free ? h('span', { class: 'tag tag--fog' }, t('Gutschein')) : null);
      }))) : h('p', { class: 'empty' }, t('Noch kein bestätigter Besuch.')),

    due ? h('button', { class: 'btn btn--ink btn--wide', type: 'button', onclick: () => toast(t('Demo: Hier ginge später die Erinnerung raus. Verschickt wurde nichts.')) }, icon('bell', 20), t('An den nächsten Besuch erinnern')) : null),
  { label: t('Kundin oder Kunde {name}', { name: c.name }) });
}

export function render(root) {
  const s = store.get();
  const all = s.customers.map(c => ({ c, r: store.rhythm(c.id) }))
    .sort((a, b) => ORDER.indexOf(a.r.status) - ORDER.indexOf(b.r.status) || (a.r.dueIn ?? 999) - (b.r.dueIn ?? 999) || a.c.name.localeCompare(b.c.name));
  const dueN = all.filter(x => x.r.status === 'faellig' || x.r.status === 'ueberfaellig').length;
  const list = h('div', { class: 'rows' });

  const draw = () => {
    const q = ui.q.trim().toLowerCase();
    const shown = all.filter(({ c, r }) => (ui.filter === 'alle' || r.status === 'faellig' || r.status === 'ueberfaellig')
      && (!q || c.name.toLowerCase().includes(q) || (c.contact || '').toLowerCase().includes(q)));
    list.replaceChildren(...(shown.length ? shown.map(({ c, r }) => h('button', { class: 'row row--btn cust', type: 'button', onclick: () => detail(c, r) },
      avatar({ name: c.name }, 44),
      h('span', { class: 'row__main' },
        h('strong', null, c.name),
        h('span', { class: 'muted' }, r.typical ? t('Kommt {rhythmus}', { rhythmus: D.everyLabel(r.typical) }) : tn(r.visits.length, '{n} Besuch', '{n} Besuche')),
        h('span', { class: 'muted' }, r.last ? t('Zuletzt {wann}', { wann: D.agoLabel(D.diffDays(r.last, D.today())) }) : t('War noch nicht da'))),
      h('span', { class: 'row__end' }, h('span', { class: 'tag ' + STATUS[r.status][1] }, statusText(r.status)),
        h('span', { class: 'muted num' }, t('{n}/{von} Stempel', { n: c.stamps, von: CONFIG.loyalty.target })))))
      : [h('p', { class: 'empty' }, all.length ? t('Niemand passt zu dieser Suche.') : t('Noch hat sich niemand registriert. Konten entstehen beim Buchen oder unter „Karte".'))]));
  };

  const search = h('input', { type: 'search', id: 'cust-q', placeholder: t('Name oder Kontakt suchen'), value: ui.q, 'aria-label': t('Kunden suchen'), autocomplete: 'off', oninput: e => { ui.q = e.target.value; draw(); } });

  put(root,
    pageHead(t('Kundenstamm'), `${tn(all.length, '{n} Konto', '{n} Konten')}, ${t('{n} davon bald fällig oder überfällig', { n: dueN })}`),
    h('div', { class: 'toolbar' },
      h('label', { class: 'search' }, icon('search', 18), search),
      seg([{ value: 'alle', label: t('Alle') }, { value: 'faellig', label: t('Fällig ({n})', { n: dueN }) }], ui.filter, v => { ui.filter = v; draw(); toolbarSync(root); }, t('Kunden filtern'))),
    h('section', { class: 'card' }, list),
    h('p', { class: 'note' }, t('Der Rhythmus ist der mittlere Abstand der letzten fünf Besuche. Gezählt werden nur Termine, die im Echtbetrieb bestätigt wurden.')));
  draw();
}

// Auswahl im Filter nachziehen, ohne das Suchfeld neu zu bauen (sonst verliert es den Fokus)
function toolbarSync(root) {
  root.querySelectorAll('.toolbar .seg__btn').forEach((b, i) => b.setAttribute('aria-pressed', String((i === 0) === (ui.filter === 'alle'))));
}
