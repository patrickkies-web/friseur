// Kundenkonto und Stempelkarte. Stempel vergibt nur der Salon, wenn er einen Termin bestätigt.

import { CONFIG } from '../config.js';
import * as store from '../store.js';
import * as D from '../dates.js';
import { h, put, icon, avatar, eur, pageHead, field, toast, plural } from '../ui.js';

let seenStamps = null; // um einen neuen Stempel einmal hervorzuheben

function stampCard(stamps, highlight) {
  const T = CONFIG.loyalty.target;
  return h('div', { class: 'stamps', role: 'img', 'aria-label': `${stamps} von ${T} Stempeln` },
    Array.from({ length: T }, (_, i) => {
      const on = i < stamps;
      return h('span', { class: 'stamp' + (on ? ' is-on' : '') + (on && highlight && i === stamps - 1 ? ' is-new' : '') },
        on ? icon('scissors', 20) : i === T - 1 ? icon('gift', 20) : i + 1);
    }));
}

// Kommt jemand regelmäßig und hat gerade keinen Termin, schlägt die Karte den nächsten vor:
// gleiche Leistung, gleiche Person, erster freier Tag ab dem gewohnten Abstand.
function suggestion(ctx, r, t) {
  if (!r.typical || r.upcoming || !r.visits.length) return null;
  const last = r.visits[r.visits.length - 1];
  const svc = store.service(last.serviceId);
  const p = store.staffById(last.staffId);
  if (!svc) return null;
  const from = r.due && r.due > t ? r.due : t;
  const staffId = p ? last.staffId : null;
  let day = null;
  for (let i = 0; i < 28 && !day; i++) {
    const d = D.addDays(from, i);
    if (store.freeSlots(d, svc.dur, staffId).length) day = d;
  }
  if (!day) return null;
  return h('section', { class: 'card suggest' },
    h('div', { class: 'card__head' },
      h('h2', { class: 'h2' }, r.dueIn != null && r.dueIn <= 7 ? 'Zeit für den nächsten Termin' : 'Schon mal vormerken?'),
      h('p', { class: 'muted' }, `Du kommst ${D.everyLabel(r.typical)}. Passend wäre ${day === t ? 'heute' : day === D.addDays(t, 1) ? 'morgen' : D.longDate(day)}${p ? ' bei ' + p.name.split(' ')[0] : ''}.`)),
    h('button', { class: 'btn btn--ink', type: 'button', onclick: () => ctx.go('termin', { serviceId: svc.id, staffId, date: day }) },
      icon('calendar', 20), `${svc.name} aussuchen`));
}

export function render(root, ctx) {
  const t = D.today();
  const me = store.me();
  const T = CONFIG.loyalty.target;

  if (!me) {
    seenStamps = null;
    const name = h('input', { type: 'text', id: 'reg-name', autocomplete: 'given-name', placeholder: 'z. B. Alex' });
    const contact = h('input', { type: 'text', id: 'reg-contact', autocomplete: 'off', placeholder: 'Handynummer oder E-Mail' });
    const demo = store.get().customers.find(c => c.stamps >= T - 1) || store.get().customers[0];
    put(root, 
      pageHead('Stempelkarte', `${T} Besuche, dann ist ${CONFIG.loyalty.reward} geschenkt.`),
      h('section', { class: 'card wash loyalty' },
        stampCard(0),
        h('p', null, 'Du musst nichts vorzeigen und nichts einscannen. Der Salon bestätigt deinen Termin, der Stempel kommt von selbst.')),
      h('form', { class: 'card form', onsubmit: e => {
        e.preventDefault();
        store.register({ name: name.value.trim(), contact: contact.value.trim() });
        toast('Konto angelegt. Deine Karte ist bereit.');
      } },
        h('h2', { class: 'h2' }, 'Konto anlegen'),
        field('Dein Name', name),
        field('Handy oder E-Mail', contact, 'Demo: Trag ein, was du willst. Nichts wird geprüft oder verschickt.'),
        h('button', { class: 'btn btn--ink btn--wide', type: 'submit' }, 'Konto anlegen')),
      demo ? h('button', { class: 'btn btn--fog', type: 'button', onclick: () => store.loginAs(demo.id) }, `Als Beispielkunde ${demo.name.split(' ')[0]} ansehen`) : null);
    return;
  }

  const r = store.rhythm(me.id);
  const isNew = seenStamps != null && me.stamps > seenStamps;
  seenStamps = me.stamps;
  const left = T - me.stamps;
  const upcoming = store.get().appts
    .filter(a => a.customerId === me.id && (a.status === 'booked' || a.status === 'active') && a.date >= D.today())
    .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);

  put(root, 
    pageHead(`Hallo, ${me.name.split(' ')[0]}`, me.contact || 'Kundenkonto ohne Kontaktangabe'),

    me.vouchers > 0 ? h('section', { class: 'card voucher' },
      h('span', { class: 'voucher__icon' }, icon('gift', 26)),
      h('div', { class: 'row__main' },
        h('strong', null, me.vouchers === 1 ? 'Ein Gutschein wartet auf dich' : `${me.vouchers} Gutscheine warten auf dich`),
        h('span', { class: 'muted' }, `Gilt für ${CONFIG.loyalty.reward}. Beim Buchen einlösen.`)),
      h('a', { class: 'btn btn--ink', href: '#termin' }, 'Einlösen')) : null,

    h('section', { class: 'card wash loyalty' },
      h('div', { class: 'loyalty__head' },
        h('h2', { class: 'h2' }, `${me.stamps} von ${T}`),
        h('p', null, left === 1 ? 'Noch ein Besuch bis zum Gutschein' : `Noch ${left} Besuche bis zum Gutschein`)),
      stampCard(me.stamps, isNew),
      h('p', { class: 'loyalty__hint' }, 'Stempel kommen von selbst, sobald der Salon deinen Termin bestätigt.')),

    suggestion(ctx, r, t),

    h('section', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, 'Deine Termine')),
      upcoming.length ? h('div', { class: 'rows' }, upcoming.map(a => {
        const p = store.staffById(a.staffId);
        return h('div', { class: 'row' }, avatar(p, 40),
          h('span', { class: 'row__main' }, h('strong', null, `${D.relDay(a.date)}, ${D.time(a.start)} Uhr`), h('span', { class: 'muted' }, `${a.label}${p ? ' bei ' + p.name : ''}`)),
          h('span', { class: 'row__end' }, h('strong', { class: 'num' }, a.free ? 'gratis' : eur(a.price)),
            h('span', { class: 'links' },
              h('button', { class: 'link', type: 'button', onclick: () => ctx.go('termin', { serviceId: a.serviceId, staffId: a.staffId, reschedule: a.id }) }, 'Verschieben'),
              h('button', { class: 'link', type: 'button', onclick: () => {
                const snap = store.snapshot();
                store.setStatus(a.id, 'cancelled');
                toast('Termin abgesagt.', { undo: () => store.restore(snap) });
              } }, 'Absagen'))));
      })) : h('p', { class: 'empty' }, 'Du hast gerade keinen Termin. ', h('a', { href: '#termin' }, 'Jetzt einen aussuchen')),
      r.visits.length ? h('p', { class: 'muted' }, `${plural(r.visits.length, 'bestätigter Besuch', 'bestätigte Besuche')} bisher${r.typical ? `, ${D.everyLabel(r.typical)}` : ''}.`) : null),

    h('p', { class: 'note' }, 'Zum Ausprobieren: Termin buchen, oben auf „Salon" wechseln und den Termin im Echtbetrieb bestätigen.'),
    h('button', { class: 'btn btn--fog', type: 'button', onclick: () => store.logout() }, 'Abmelden'));
}
