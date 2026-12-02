// Kundenstamm: wer ein Konto hat, wie oft jemand kommt und wer bald wieder fällig ist.

import { CONFIG } from '../config.js';
import * as store from '../store.js';
import * as D from '../dates.js';
import { h, put, icon, avatar, seg, pageHead, openSheet, sheetHead, plural, toast } from '../ui.js';

const ui = { q: '', filter: 'alle' };

const STATUS = {
  ueberfaellig: ['überfällig', 'tag--bad'],
  faellig: ['bald fällig', 'tag--warn'],
  ok: ['im Rhythmus', 'tag--fog'],
  gebucht: ['hat gebucht', 'tag--good'],
  neu: ['neu', 'tag--fog'],
};
const ORDER = Object.keys(STATUS);

function dueText(r) {
  if (r.upcoming) return `Nächster Termin ${D.relDay(r.upcoming.date)} um ${D.time(r.upcoming.start)} Uhr`;
  if (r.dueIn == null) return 'Noch kein Rhythmus erkennbar';
  if (r.dueIn < 0) return `Seit ${plural(-r.dueIn, 'Tag', 'Tagen')} überfällig`;
  return `Nächster Besuch ${D.inLabel(r.dueIn)} erwartet`;
}

function detail(c, r) {
  const T = CONFIG.loyalty.target;
  const gaps = r.gaps.slice(-8);
  const max = Math.max(1, ...gaps);
  const fact = (label, value, sub) => h('div', { class: 'fact' }, h('span', { class: 'muted' }, label), h('strong', null, value), sub && h('span', { class: 'muted' }, sub));
  const due = r.status === 'faellig' || r.status === 'ueberfaellig';

  openSheet(h('div', { class: 'form' },
    sheetHead(c.name, c.contact || 'Keine Kontaktangabe'),
    h('div', { class: 'facts' },
      fact('Bestätigte Besuche', r.visits.length, `Kunde seit ${D.fullDate(c.since)}`),
      fact('Rhythmus', r.typical ? D.everyLabel(r.typical) : 'offen', r.typical ? `Mittel der letzten ${plural(Math.min(5, r.gaps.length), 'Abstand', 'Abstände')}` : 'Ab zwei Besuchen'),
      fact('Letzter Besuch', r.last ? D.agoLabel(D.diffDays(r.last, D.today())) : 'noch keiner', r.last && D.fullDate(r.last)),
      fact('Stempelkarte', `${c.stamps} von ${T}`, c.vouchers ? plural(c.vouchers, 'Gutschein offen', 'Gutscheine offen') : 'kein Gutschein offen')),
    h('p', { class: 'duebox ' + STATUS[r.status][1] }, dueText(r)),

    gaps.length ? h('div', { class: 'gaps' },
      h('h3', { class: 'h3' }, 'Abstände zwischen den Besuchen'),
      h('div', { class: 'gaps__plot', role: 'img', 'aria-label': 'Abstände in Tagen, älteste zuerst: ' + gaps.join(', ') },
        gaps.map(g => h('div', { class: 'gaps__col' }, h('span', { class: 'num' }, g), h('i', { style: { height: `${Math.max(8, g / max * 100)}%` } })))),
      h('p', { class: 'muted' }, 'Tage zwischen zwei Besuchen, der neueste Abstand steht rechts.')) : null,

    r.visits.length ? h('div', null,
      h('h3', { class: 'h3' }, 'Letzte Besuche'),
      h('div', { class: 'rows' }, r.visits.slice(-6).reverse().map(a => {
        const p = store.staffById(a.staffId);
        return h('div', { class: 'row' }, h('span', { class: 'row__main' }, h('strong', null, D.fullDate(a.date)), h('span', { class: 'muted' }, `${a.label}${p ? ' bei ' + p.name : ''}`)),
          a.stamped ? h('span', { class: 'tag tag--fog' }, icon('scissors', 14), 'Stempel') : a.free ? h('span', { class: 'tag tag--fog' }, 'Gutschein') : null);
      }))) : h('p', { class: 'empty' }, 'Noch kein bestätigter Besuch.'),

    due ? h('button', { class: 'btn btn--ink btn--wide', type: 'button', onclick: () => toast('Demo: Hier ginge später die Erinnerung raus. Verschickt wurde nichts.') }, icon('bell', 20), 'An den nächsten Besuch erinnern') : null),
  { label: 'Kundin oder Kunde ' + c.name });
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
        h('span', { class: 'muted' }, r.typical ? `Kommt ${D.everyLabel(r.typical)}` : plural(r.visits.length, 'Besuch', 'Besuche')),
        h('span', { class: 'muted' }, r.last ? `Zuletzt ${D.agoLabel(D.diffDays(r.last, D.today()))}` : 'War noch nicht da')),
      h('span', { class: 'row__end' }, h('span', { class: 'tag ' + STATUS[r.status][1] }, STATUS[r.status][0]), h('span', { class: 'muted num' }, `${c.stamps}/${CONFIG.loyalty.target} Stempel`))))
      : [h('p', { class: 'empty' }, all.length ? 'Niemand passt zu dieser Suche.' : 'Noch hat sich niemand registriert. Konten entstehen beim Buchen oder unter „Karte".')]));
  };

  const search = h('input', { type: 'search', id: 'cust-q', placeholder: 'Name oder Kontakt suchen', value: ui.q, 'aria-label': 'Kunden suchen', autocomplete: 'off', oninput: e => { ui.q = e.target.value; draw(); } });

  put(root, 
    pageHead('Kundenstamm', `${plural(all.length, 'Konto', 'Konten')}, ${dueN} davon bald fällig oder überfällig`),
    h('div', { class: 'toolbar' },
      h('label', { class: 'search' }, icon('search', 18), search),
      seg([{ value: 'alle', label: 'Alle' }, { value: 'faellig', label: `Fällig (${dueN})` }], ui.filter, v => { ui.filter = v; draw(); toolbarSync(root); }, 'Kunden filtern')),
    h('section', { class: 'card' }, list),
    h('p', { class: 'note' }, 'Der Rhythmus ist der mittlere Abstand der letzten fünf Besuche. Gezählt werden nur Termine, die im Echtbetrieb bestätigt wurden.'));
  draw();
}

// Auswahl im Filter nachziehen, ohne das Suchfeld neu zu bauen (sonst verliert es den Fokus)
function toolbarSync(root) {
  root.querySelectorAll('.toolbar .seg__btn').forEach((b, i) => b.setAttribute('aria-pressed', String((i === 0) === (ui.filter === 'alle'))));
}
