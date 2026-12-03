// Termin buchen in fünf Schritten: Leistung, Person, Tag, Uhrzeit, Bestätigen.
// Es ist immer nur ein Schritt zu sehen. Eine Auswahl führt von selbst zum nächsten.

import { CONFIG } from '../config.js';
import * as store from '../store.js';
import * as D from '../dates.js';
import { t, tc } from '../i18n.js';
import { h, put, icon, avatar, eur, calendar, openSheet, swapSheet, closeSheet, sheetHead, field, toast } from '../ui.js';

const STEPS = () => [t('Was darf es sein?'), t('Bei wem?'), t('An welchem Tag?'), t('Um wie viel Uhr?'), t('Passt alles?')];

// Auswahl bleibt erhalten, solange die Seite offen ist.
// staffSet: Person wurde schon gewählt (auch „egal"), der Schritt wird dann übersprungen.
// dir: Richtung des letzten Schrittwechsels, nur für die kurze Bewegung beim Wechsel.
// reschedule: Termin, der verschoben wird. Er wird erst abgesagt, wenn der neue sicher steht.
const st = { step: 1, cat: null, serviceId: null, staffId: null, staffSet: false, date: null, start: null, y: null, m: null, voucher: true, dir: 0, reschedule: null };

const firstName = p => p.name.split(' ')[0];
const slotText = sl => t('{tag} um {zeit} Uhr', { tag: D.relDay(sl.date), zeit: D.time(sl.start) });

export function render(root, ctx, params) {
  const s = store.get();
  const today = D.today();

  // Vorauswahl von der Startseite oder Preisliste: so weit vorspringen, wie schon alles feststeht
  if (params) {
    Object.assign(st, { serviceId: null, staffId: null, staffSet: false, date: null, start: null, reschedule: null }, params);
    if ('staffId' in params) st.staffSet = true;
    if (params.serviceId) st.cat = store.service(params.serviceId)?.cat || st.cat;
    if (params.date) { const d = D.parse(params.date); st.y = d.getFullYear(); st.m = d.getMonth(); }
    st.step = !store.service(st.serviceId) ? 1 : params.start != null ? 5 : st.staffSet ? 3 : 2;
    st.dir = 0;
  }
  if (st.y == null) { const d = D.parse(today); st.y = d.getFullYear(); st.m = d.getMonth(); }
  const old = st.reschedule ? s.appts.find(a => a.id === st.reschedule && a.status === 'booked') : null;
  if (!old) st.reschedule = null;
  const ig = st.reschedule;

  const cats = s.categories.filter(c => s.services.some(x => x.cat === c.id));
  if (!cats.some(c => c.id === st.cat)) st.cat = cats[0]?.id || null;
  const svc = store.service(st.serviceId);
  if (!svc) st.serviceId = null;
  if (st.staffId && !store.staffById(st.staffId)) { st.staffId = null; st.staffSet = false; }
  const slots = svc && st.date ? store.freeSlots(st.date, svc.dur, st.staffId, ig) : [];
  if (st.start != null && !slots.some(x => x.start === st.start)) st.start = null;
  const chosen = slots.find(x => x.start === st.start) || null;

  // Kein Schritt ohne das, was er braucht
  if (!svc) st.step = 1;
  else if (st.step >= 4 && !st.date) st.step = 3;
  else if (st.step === 5 && !chosen) st.step = 4;

  const me = store.me();
  const dir = st.dir;
  st.dir = 0;
  const go = (step, patch) => {
    Object.assign(st, patch, { dir: step >= st.step ? 1 : -1, step });
    ctx.rerender();
    window.scrollTo(0, 0);
  };
  const stay = patch => { Object.assign(st, patch); ctx.rerender(); };
  const person = st.staffId ? store.staffById(st.staffId) : null;

  // Bisherige Auswahl als antippbare Zeile: ein Tipp führt zurück zu dem Schritt
  const picked = [
    st.step > 1 && svc && [1, `${tc(svc.name)}, ${eur(svc.price)}`],
    st.step > 2 && [2, person ? firstName(person) : t('Egal, wer frei ist')],
    st.step > 3 && st.date && [3, D.shortDate(st.date)],
    st.step > 4 && st.start != null && [4, t('{zeit} Uhr', { zeit: D.time(st.start) })],
  ].filter(Boolean);

  put(root,
    h('header', { class: 'wiz' },
      st.step > 1 ? h('button', { class: 'iconbtn', type: 'button', 'aria-label': t('Einen Schritt zurück'), onclick: () => go(st.step - 1) }, icon('left', 20)) : null,
      h('div', { class: 'wiz__main' },
        h('p', { class: 'wiz__count' }, t('Schritt {n} von {von}', { n: st.step, von: 5 })),
        h('div', { class: 'wiz__bar', 'aria-hidden': 'true' }, STEPS().map((_, i) => h('i', { class: i < st.step ? 'is-on' : '' }))))),
    h('h1', { class: 'title wiz__title' }, STEPS()[st.step - 1]),
    old ? h('p', { class: 'resched' }, icon('calendar', 18),
      h('span', null, t('Du verschiebst {leistung} am {tag} um {zeit} Uhr. Der alte Termin bleibt, bis der neue steht.', { leistung: tc(old.label), tag: D.shortDate(old.date), zeit: D.time(old.start) })),
      h('button', { class: 'link', type: 'button', onclick: () => { st.reschedule = null; ctx.go('karte'); } }, t('Doch nicht'))) : null,
    picked.length ? h('div', { class: 'picked' }, picked.map(([n, label]) => h('button', {
      class: 'chip chip--small chip--paper', type: 'button', 'aria-label': t('{was} ändern', { was: label }), onclick: () => go(n),
    }, label, icon('pencil', 14)))) : null,
    h('div', { class: 'stepbody', 'data-dir': dir },
      st.step === 1 ? stepService(s, cats, go, stay)
        : st.step === 2 ? stepPerson(s, svc, go)
          : st.step === 3 ? stepDay(svc, person, today, go, stay)
            : st.step === 4 ? stepTime(slots, go)
              : stepConfirm(ctx, svc, chosen, me)));
}

/* ---------- Schritt 1: Leistung ---------- */

function stepService(s, cats, go, stay) {
  if (!cats.length) return h('section', { class: 'card' }, h('p', { class: 'empty' }, t('Der Salon hat noch keine Leistungen eingetragen.')));
  return h('section', { class: 'card' },
    h('div', { class: 'chips chips--scroll' }, cats.map(c => h('button', {
      class: 'chip', type: 'button', 'aria-pressed': String(c.id === st.cat), onclick: () => stay({ cat: c.id }),
    }, tc(c.name)))),
    h('div', { class: 'choices' }, s.services.filter(x => x.cat === st.cat).map(x => h('button', {
      class: 'choice', type: 'button', 'aria-pressed': String(x.id === st.serviceId),
      onclick: () => go(st.staffSet ? 3 : 2, { serviceId: x.id }),
    },
      h('span', { class: 'row__main' }, h('strong', null, tc(x.name)), h('span', { class: 'choice__sub' }, `${x.desc ? tc(x.desc) + ', ' : ''}${t('{n} Min.', { n: x.dur })}`)),
      h('strong', { class: 'num' }, eur(x.price))))));
}

/* ---------- Schritt 2: Person. Jede Zeile zeigt, wann dort zuerst etwas frei ist. ---------- */

function stepPerson(s, svc, go) {
  const any = store.nextFree(svc.dur, null, 1, 42, st.reschedule)[0];
  const pick = staffId => go(3, { staffId, staffSet: true, date: null, start: null });
  return h('section', { class: 'card' },
    h('div', { class: 'choices' },
      h('button', { class: 'choice', type: 'button', 'aria-pressed': String(st.staffSet && !st.staffId), disabled: !any, onclick: () => pick(null) },
        h('span', { class: 'choice__icon' }, icon('bolt', 20)),
        h('span', { class: 'row__main' }, h('strong', null, t('Egal, wer frei ist')),
          h('span', { class: 'choice__sub' }, any ? t('Schnellster Termin {wann}', { wann: slotText(any) }) : t('In den nächsten Wochen ist nichts frei')))),
      s.staff.map(p => {
        const next = store.nextFree(svc.dur, p.id, 1, 42, st.reschedule)[0];
        return h('button', { class: 'choice', type: 'button', 'aria-pressed': String(p.id === st.staffId), disabled: !next, onclick: () => pick(p.id) },
          avatar(p, 40),
          h('span', { class: 'row__main' }, h('strong', null, firstName(p)),
            h('span', { class: 'choice__sub' }, next ? t('Frei ab {wann}', { wann: slotText(next) }) : t('In den nächsten Wochen ausgebucht'))));
      })));
}

/* ---------- Schritt 3: Tag. Der schnellste Termin führt direkt zur Bestätigung. ---------- */

function stepDay(svc, person, today, go, stay) {
  const fastest = store.nextFree(svc.dur, st.staffId, 1, 42, st.reschedule)[0];
  return h('section', { class: 'card' },
    fastest ? h('button', { class: 'fast', type: 'button', onclick: () => {
      const d = D.parse(fastest.date);
      go(5, { date: fastest.date, start: fastest.start, y: d.getFullYear(), m: d.getMonth() });
    } },
      h('span', { class: 'fast__icon' }, icon('bolt', 20)),
      h('span', { class: 'row__main' },
        h('strong', null, person ? t('Schnellster Termin bei {person}', { person: firstName(person) }) : t('Schnellster Termin')),
        h('span', { class: 'muted' }, person ? slotText(fastest) : t('{wann} bei {person}', { wann: slotText(fastest), person: firstName(store.staffById(fastest.staffId)) }))),
      icon('right', 20)) : h('p', { class: 'empty' }, t('In den nächsten Wochen ist dafür nichts frei. Geh einen Schritt zurück und wähl eine andere Person.')),
    calendar({
      year: st.y, month: st.m,
      onNav: delta => {
        const n = D.shiftMonth(st.y, st.m, delta);
        const now = D.parse(today);
        if (n.y < now.getFullYear() || (n.y === now.getFullYear() && n.m < now.getMonth())) return;
        stay({ y: n.y, m: n.m });
      },
      cell: (d, inMonth) => {
        const free = inMonth ? store.freeSlots(d, svc.dur, st.staffId, st.reschedule).length : 0;
        return h('button', {
          class: 'cal__day cal__day--pick' + (inMonth ? '' : ' is-out') + (d === today ? ' is-today' : '') + (d === st.date ? ' is-sel' : ''),
          type: 'button', disabled: !free, 'aria-pressed': String(d === st.date),
          'aria-label': `${D.longDate(d)}, ${free ? t('{n} freie Zeiten', { n: free }) : t('nichts frei')}`,
          onclick: () => go(4, { date: d, start: null }),
        }, h('span', { class: 'cal__num' }, D.parse(d).getDate()), free ? h('i', { class: 'cal__dot' }) : null);
      },
    }),
    h('p', { class: 'legend' }, h('i', { class: 'cal__dot' }), person ? t('An diesen Tagen ist {person} da und hat Zeit', { person: firstName(person) }) : t('An diesen Tagen ist etwas frei')));
}

/* ---------- Schritt 4: Uhrzeit ---------- */

function stepTime(slots, go) {
  return h('section', { class: 'card' },
    h('h2', { class: 'h2' }, D.longDate(st.date)),
    slots.length ? [[t('Vormittag'), 0, 720], [t('Nachmittag'), 720, 1020], [t('Abend'), 1020, 1440]].map(([name, a, b]) => {
      const part = slots.filter(x => x.start >= a && x.start < b);
      return part.length ? h('div', { class: 'slotgroup' }, h('h3', { class: 'h3' }, name),
        h('div', { class: 'pills' }, part.map(x => h('button', {
          class: 'pill', type: 'button', 'aria-pressed': String(x.start === st.start), onclick: () => go(5, { start: x.start }),
        }, h('strong', { class: 'num' }, D.time(x.start)), st.staffId ? null : h('span', { class: 'pill__sub' }, firstName(store.staffById(x.staffId))))))) : null;
    }) : h('p', { class: 'empty' }, t('An diesem Tag ist nichts mehr frei. Geh einen Schritt zurück und wähl einen anderen Tag.')),
    slots.length && !st.staffId ? h('p', { class: 'muted' }, t('Unter jeder Uhrzeit steht, wer dich dann bedient. Wir verteilen die Termine gleichmäßig im Team.')) : null);
}

/* ---------- Schritt 5: Bestätigen ---------- */

function stepConfirm(ctx, svc, slot, me) {
  const person = store.staffById(slot.staffId);
  const canRedeem = me && me.vouchers > 0 && svc.reward;
  const free = canRedeem && st.voucher;
  return h('section', { class: 'card wash summary', id: 'summary' },
    h('div', { class: 'summary__who' }, avatar(person, 48), h('h2', { class: 'h2' }, t('{leistung} bei {person}', { leistung: tc(svc.name), person: firstName(person) }))),
    h('p', null, t('{tag} um {zeit} Uhr, {n} Minuten', { tag: D.longDate(slot.date), zeit: D.time(slot.start), n: svc.dur })),
    canRedeem ? h('label', { class: 'check' },
      h('input', { type: 'checkbox', id: 'use-voucher', checked: st.voucher, onchange: e => { st.voucher = e.target.checked; ctx.rerender(); } }),
      h('span', null, t('Gutschein von der Stempelkarte einlösen'))) : null,
    h('div', { class: 'summary__foot' },
      h('strong', { class: 'summary__price num' }, free ? t('gratis') : eur(svc.price)),
      h('button', { class: 'btn btn--ink', type: 'button', onclick: () => (me ? finish(ctx, slot, {}) : askName(ctx, slot)) }, st.reschedule ? t('Termin verschieben') : t('Termin buchen'))));
}

// Ohne Konto fragen wir nur nach einem Namen. In der Demo wird nichts geprüft.
function askName(ctx, slot) {
  const name = h('input', { type: 'text', id: 'book-name', autocomplete: 'given-name', placeholder: t('z. B. Alex') });
  const contact = h('input', { type: 'text', id: 'book-contact', autocomplete: 'off', placeholder: t('Handynummer oder E-Mail') });
  const account = h('input', { type: 'checkbox', id: 'book-account', checked: true });
  openSheet(h('form', { class: 'form', onsubmit: e => {
    e.preventDefault();
    const n = name.value.trim();
    if (account.checked) store.register({ name: n, contact: contact.value.trim() });
    finish(ctx, slot, { name: n });
  } },
    sheetHead(t('Fast geschafft'), t('Auf welchen Namen dürfen wir den Termin eintragen?')),
    field(t('Dein Name'), name),
    field(t('Handy oder E-Mail'), contact, t('Freiwillig. In der Demo wird nichts geprüft oder verschickt.')),
    h('label', { class: 'check' }, account, h('span', null, t('Kundenkonto anlegen und Stempel sammeln'))),
    h('button', { class: 'btn btn--ink btn--wide', type: 'submit' }, t('Termin buchen'))), { label: t('Termin bestätigen') });
}

function finish(ctx, slot, { name }) {
  const svc = store.service(st.serviceId);
  const person = store.staffById(slot.staffId);
  const moving = st.reschedule;
  // Verschieben: alten Termin absagen und neuen buchen in einem Schritt. Klappt das Buchen nicht, bleibt der alte.
  const a = store.batch(() => {
    if (moving) store.setStatus(moving, 'cancelled');
    const b = store.book({ date: slot.date, start: slot.start, serviceId: svc.id, staffId: slot.staffId, name, useVoucher: st.voucher, ignoreId: moving });
    if (!b && moving) store.setStatus(moving, 'booked');
    return b;
  });
  if (!a) {
    closeSheet();
    toast(t('Diese Uhrzeit wurde gerade vergeben. Such dir bitte eine andere aus.'));
    return;
  }
  // Für die nächste Buchung wieder vorn anfangen
  Object.assign(st, { step: 1, serviceId: null, staffId: null, staffSet: false, date: null, start: null, voucher: true, dir: 0, reschedule: null });
  ctx.rerender();
  const me = store.me();
  swapSheet(h('div', { class: 'done' },
    h('span', { class: 'done__mark' }, icon('check', 30)),
    h('h2', { class: 'h2' }, moving ? t('Termin verschoben') : t('Termin gebucht')),
    h('p', null, t('{leistung} bei {person}', { leistung: tc(svc.name), person: firstName(person) })),
    h('p', null, t('{tag} um {zeit} Uhr', { tag: D.longDate(a.date), zeit: D.time(a.start) })),
    // Die Mitteilung zur Buchung: beim Ankommen melden, damit das Team Bescheid weiß
    h('div', { class: 'arrival-note' }, icon('bell', 20), h('p', null,
      h('strong', null, t('Wenn du im Laden bist:')), ' ',
      me ? t('Tipp in deiner Karte auf „Ich bin da" oder sag kurz deinen Namen. Dann weiß {person}, dass du da bist.', { person: firstName(person) })
        : t('Sag kurz deinen Namen. Dann weiß {person}, dass du da bist.', { person: firstName(person) }))),
    h('p', { class: 'muted' }, a.free ? t('Dein Gutschein ist eingelöst, dieser Besuch kostet nichts.')
      : me ? t('Sobald der Salon deinen Besuch bestätigt, landet der Stempel von selbst auf deiner Karte.')
        : t('Mit einem Kundenkonto sammelst du Stempel: {n} Besuche, dann ist {belohnung} geschenkt.', { n: CONFIG.loyalty.target, belohnung: tc(CONFIG.loyalty.reward) })),
    h('div', { class: 'done__actions' },
      h('button', { class: 'btn btn--fog', type: 'button', onclick: () => { closeSheet(); ctx.go('karte'); } }, t('Zur Stempelkarte')),
      h('button', { class: 'btn btn--ink', type: 'button', onclick: () => { closeSheet(); ctx.go('start'); } }, t('Fertig')))));
}
