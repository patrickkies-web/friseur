// Termin buchen: Leistung, Person, Tag, Uhrzeit.

import { CONFIG } from '../config.js';
import * as store from '../store.js';
import * as D from '../dates.js';
import { h, put, icon, avatar, eur, calendar, pageHead, openSheet, swapSheet, closeSheet, sheetHead, field, toast } from '../ui.js';

// Auswahl bleibt erhalten, solange die Seite offen ist
const st = { cat: null, serviceId: null, staffId: null, date: null, start: null, y: null, m: null, voucher: true };

const firstName = p => p.name.split(' ')[0];

export function render(root, ctx, params) {
  const s = store.get();
  const t = D.today();
  if (params) {
    Object.assign(st, { date: null, start: null }, params);
    if (params.serviceId) st.cat = store.service(params.serviceId)?.cat || st.cat;
    if (params.date) { const d = D.parse(params.date); st.y = d.getFullYear(); st.m = d.getMonth(); }
  }
  if (st.y == null) { const d = D.parse(t); st.y = d.getFullYear(); st.m = d.getMonth(); }

  const cats = s.categories.filter(c => s.services.some(x => x.cat === c.id));
  if (!cats.some(c => c.id === st.cat)) st.cat = cats[0]?.id || null;
  const svc = store.service(st.serviceId);
  if (!svc) st.serviceId = null;
  if (st.staffId && !store.staffById(st.staffId)) st.staffId = null;
  const slots = svc && st.date ? store.freeSlots(st.date, svc.dur, st.staffId) : [];
  if (st.start != null && !slots.some(x => x.start === st.start)) st.start = null;
  const chosen = slots.find(x => x.start === st.start) || null;
  const fastest = svc ? store.nextFree(svc.dur, st.staffId, 1)[0] : null;
  const me = store.me();
  const set = patch => { Object.assign(st, patch); ctx.rerender(); };

  const step = (n, title, hint) => h('div', { class: 'step' },
    h('span', { class: 'step__n', 'aria-hidden': 'true' }, n), h('h2', { class: 'h2' }, title), hint && h('p', { class: 'muted step__hint' }, hint));

  put(root, 
    pageHead('Termin buchen', 'Vier Schritte, keine Anmeldung nötig.'),

    h('section', { class: 'card' },
      step(1, 'Was darf es sein?'),
      h('div', { class: 'chips chips--scroll' }, cats.map(c => h('button', {
        class: 'chip', type: 'button', 'aria-pressed': String(c.id === st.cat), onclick: () => set({ cat: c.id }),
      }, c.name))),
      h('div', { class: 'choices' }, s.services.filter(x => x.cat === st.cat).map(x => h('button', {
        class: 'choice', type: 'button', 'aria-pressed': String(x.id === st.serviceId), onclick: () => set({ serviceId: x.id }),
      },
        h('span', { class: 'row__main' }, h('strong', null, x.name), h('span', { class: 'choice__sub' }, `${x.desc ? x.desc + ', ' : ''}${x.dur} Min.`)),
        h('strong', { class: 'num' }, eur(x.price)))))),

    h('section', { class: 'card' },
      step(2, 'Bei wem?'),
      h('div', { class: 'chips' },
        h('button', { class: 'chip', type: 'button', 'aria-pressed': String(!st.staffId), onclick: () => set({ staffId: null }) }, 'Egal, wer frei ist'),
        s.staff.map(p => h('button', {
          class: 'chip chip--avatar', type: 'button', 'aria-pressed': String(p.id === st.staffId), onclick: () => set({ staffId: p.id }),
        }, avatar(p, 28), firstName(p))))),

    h('section', { class: 'card' },
      step(3, 'Wann?', svc ? null : 'Wähle oben zuerst eine Leistung, dann zeigt der Kalender die freien Tage.'),
      svc && (fastest
        ? h('button', { class: 'fast', type: 'button', onclick: () => {
            const d = D.parse(fastest.date);
            set({ date: fastest.date, start: fastest.start, y: d.getFullYear(), m: d.getMonth() });
          } },
            h('span', { class: 'fast__icon' }, icon('bolt', 20)),
            h('span', { class: 'row__main' },
              h('strong', null, st.staffId ? `Schnellster Termin bei ${firstName(store.staffById(st.staffId))}` : 'Schnellster Termin'),
              h('span', { class: 'muted' }, `${D.relDay(fastest.date)} um ${D.time(fastest.start)} Uhr${st.staffId ? '' : ' bei ' + firstName(store.staffById(fastest.staffId))}`)),
            icon('right', 20))
        : h('p', { class: 'empty' }, 'In den nächsten Wochen ist dafür nichts frei. Probier eine andere Person.')),
      svc && calendar({
        year: st.y, month: st.m,
        onNav: delta => {
          const n = D.shiftMonth(st.y, st.m, delta);
          const now = D.parse(t);
          if (n.y < now.getFullYear() || (n.y === now.getFullYear() && n.m < now.getMonth())) return;
          set({ y: n.y, m: n.m });
        },
        cell: (d, inMonth) => {
          const free = inMonth ? store.freeSlots(d, svc.dur, st.staffId).length : 0;
          return h('button', {
            class: 'cal__day cal__day--pick' + (inMonth ? '' : ' is-out') + (d === t ? ' is-today' : '') + (d === st.date ? ' is-sel' : ''),
            type: 'button', disabled: !free, 'aria-pressed': String(d === st.date),
            'aria-label': `${D.longDate(d)}, ${free ? free + ' freie Zeiten' : 'nichts frei'}`,
            onclick: () => set({ date: d, start: null }),
          }, h('span', { class: 'cal__num' }, D.parse(d).getDate()), free ? h('i', { class: 'cal__dot' }) : null);
        },
      }),
      svc && h('p', { class: 'legend' }, h('i', { class: 'cal__dot' }), st.staffId ? `An diesen Tagen ist ${firstName(store.staffById(st.staffId))} da und hat Zeit` : 'An diesen Tagen ist etwas frei')),

    svc && st.date ? h('section', { class: 'card' },
      step(4, 'Um wie viel Uhr?', D.longDate(st.date)),
      slots.length ? [['Vormittag', 0, 720], ['Nachmittag', 720, 1020], ['Abend', 1020, 1440]].map(([name, a, b]) => {
        const part = slots.filter(x => x.start >= a && x.start < b);
        return part.length ? h('div', { class: 'slotgroup' }, h('h3', { class: 'h3' }, name),
          h('div', { class: 'pills' }, part.map(x => h('button', {
            class: 'pill', type: 'button', 'aria-pressed': String(x.start === st.start),
            onclick: () => { set({ start: x.start }); document.getElementById('summary')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
          }, h('strong', { class: 'num' }, D.time(x.start)), st.staffId ? null : h('span', { class: 'pill__sub' }, firstName(store.staffById(x.staffId))))))) : null;
      }) : h('p', { class: 'empty' }, 'An diesem Tag ist nichts mehr frei.')) : null,

    chosen ? summary(ctx, svc, chosen, me) : null);
}

function summary(ctx, svc, slot, me) {
  const person = store.staffById(slot.staffId);
  const canRedeem = me && me.vouchers > 0 && svc.reward;
  const free = canRedeem && st.voucher;
  return h('section', { class: 'card wash summary', id: 'summary' },
    h('h2', { class: 'h2' }, `${svc.name} bei ${firstName(person)}`),
    h('p', null, `${D.longDate(slot.date)} um ${D.time(slot.start)} Uhr, ${svc.dur} Minuten`),
    canRedeem ? h('label', { class: 'check' },
      h('input', { type: 'checkbox', id: 'use-voucher', checked: st.voucher, onchange: e => { st.voucher = e.target.checked; ctx.rerender(); } }),
      h('span', null, 'Gutschein von der Stempelkarte einlösen')) : null,
    h('div', { class: 'summary__foot' },
      h('strong', { class: 'summary__price num' }, free ? 'gratis' : eur(svc.price)),
      h('button', { class: 'btn btn--ink', type: 'button', onclick: () => (me ? finish(ctx, slot, {}) : askName(ctx, slot)) }, 'Termin buchen')));
}

// Ohne Konto fragen wir nur nach einem Namen. In der Demo wird nichts geprüft.
function askName(ctx, slot) {
  const name = h('input', { type: 'text', id: 'book-name', autocomplete: 'given-name', placeholder: 'z. B. Alex' });
  const contact = h('input', { type: 'text', id: 'book-contact', autocomplete: 'off', placeholder: 'Handynummer oder E-Mail' });
  const account = h('input', { type: 'checkbox', id: 'book-account', checked: true });
  openSheet(h('form', { class: 'form', onsubmit: e => {
    e.preventDefault();
    const n = name.value.trim();
    if (account.checked) store.register({ name: n, contact: contact.value.trim() });
    finish(ctx, slot, { name: n });
  } },
    sheetHead('Fast geschafft', 'Auf welchen Namen dürfen wir den Termin eintragen?'),
    field('Dein Name', name),
    field('Handy oder E-Mail', contact, 'Freiwillig. In der Demo wird nichts geprüft oder verschickt.'),
    h('label', { class: 'check' }, account, h('span', null, 'Kundenkonto anlegen und Stempel sammeln')),
    h('button', { class: 'btn btn--ink btn--wide', type: 'submit' }, 'Termin buchen')), { label: 'Termin bestätigen' });
}

function finish(ctx, slot, { name }) {
  const svc = store.service(st.serviceId);
  const person = store.staffById(slot.staffId);
  const a = store.book({ date: slot.date, start: slot.start, serviceId: svc.id, staffId: slot.staffId, name, useVoucher: st.voucher });
  if (!a) {
    closeSheet();
    toast('Diese Uhrzeit wurde gerade vergeben. Such dir bitte eine andere aus.');
    return;
  }
  Object.assign(st, { date: null, start: null });
  const me = store.me();
  swapSheet(h('div', { class: 'done' },
    h('span', { class: 'done__mark' }, icon('check', 30)),
    h('h2', { class: 'h2' }, 'Termin gebucht'),
    h('p', null, `${svc.name} bei ${firstName(person)}`),
    h('p', null, `${D.longDate(a.date)} um ${D.time(a.start)} Uhr`),
    h('p', { class: 'muted' }, a.free ? 'Dein Gutschein ist eingelöst, dieser Besuch kostet nichts.'
      : me ? `Sobald der Salon deinen Besuch bestätigt, landet der Stempel von selbst auf deiner Karte.`
        : `Mit einem Kundenkonto sammelst du Stempel: ${CONFIG.loyalty.target} Besuche, dann ist ${CONFIG.loyalty.reward} geschenkt.`),
    h('div', { class: 'done__actions' },
      h('button', { class: 'btn btn--fog', type: 'button', onclick: () => { closeSheet(); ctx.go('karte'); } }, 'Zur Stempelkarte'),
      h('button', { class: 'btn btn--ink', type: 'button', onclick: () => { closeSheet(); ctx.rerender(); } }, 'Fertig'))));
}
