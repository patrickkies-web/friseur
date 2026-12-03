// Kundenkonto und Stempelkarte. Stempel vergibt nur der Salon, wenn er einen Termin bestätigt.
// Am Tag des Termins meldet sich der Gast hier mit „Ich bin da", sobald er im Laden ist.

import { CONFIG } from '../config.js';
import * as store from '../store.js';
import * as D from '../dates.js';
import { t, tn, tc } from '../i18n.js';
import { h, put, icon, avatar, eur, pageHead, field, toast } from '../ui.js';

let seenStamps = null; // um einen neuen Stempel einmal hervorzuheben
const ARRIVE_EARLY = 60; // so viele Minuten vor dem Termin lässt sich „Ich bin da" tippen

function stampCard(stamps, highlight) {
  const T = CONFIG.loyalty.target;
  return h('div', { class: 'stamps', role: 'img', 'aria-label': t('{n} von {von} Stempeln', { n: stamps, von: T }) },
    Array.from({ length: T }, (_, i) => {
      const on = i < stamps;
      return h('span', { class: 'stamp' + (on ? ' is-on' : '') + (on && highlight && i === stamps - 1 ? ' is-new' : '') },
        on ? icon('scissors', 20) : i === T - 1 ? icon('gift', 20) : i + 1);
    }));
}

// Kommt jemand regelmäßig und hat gerade keinen Termin, schlägt die Karte den nächsten vor:
// gleiche Leistung, gleiche Person, erster freier Tag ab dem gewohnten Abstand.
function suggestion(ctx, r, today) {
  if (!r.typical || r.upcoming || !r.visits.length) return null;
  const last = r.visits[r.visits.length - 1];
  const svc = store.service(last.serviceId);
  const p = store.staffById(last.staffId);
  if (!svc) return null;
  const from = r.due && r.due > today ? r.due : today;
  const staffId = p ? last.staffId : null;
  let day = null;
  for (let i = 0; i < 28 && !day; i++) {
    const d = D.addDays(from, i);
    if (store.freeSlots(d, svc.dur, staffId).length) day = d;
  }
  if (!day) return null;
  const when = day === today ? t('heute') : day === D.addDays(today, 1) ? t('morgen') : D.longDate(day);
  return h('section', { class: 'card suggest' },
    h('div', { class: 'card__head' },
      h('h2', { class: 'h2' }, r.dueIn != null && r.dueIn <= 7 ? t('Zeit für den nächsten Termin') : t('Schon mal vormerken?')),
      h('p', { class: 'muted' }, p
        ? t('Du kommst {rhythmus}. Passend wäre {wann} bei {person}.', { rhythmus: D.everyLabel(r.typical), wann: when, person: p.name.split(' ')[0] })
        : t('Du kommst {rhythmus}. Passend wäre {wann}.', { rhythmus: D.everyLabel(r.typical), wann: when }))),
    h('button', { class: 'btn btn--ink', type: 'button', onclick: () => ctx.go('termin', { serviceId: svc.id, staffId, date: day }) },
      icon('calendar', 20), t('{leistung} aussuchen', { leistung: tc(svc.name) })));
}

// Am Tag des Termins: „Ich bin da" ab einer Stunde vorher, bis der Termin vorbei ist
function arrival(a, today, now) {
  if (a.date !== today || a.status !== 'booked') return null;
  if (a.here) return h('span', { class: 'here-ok' }, icon('check', 16), t('Das Team weiß, dass du da bist.'));
  if (now < a.start - ARRIVE_EARLY || now > a.start + a.dur) return null;
  return h('button', { class: 'btn btn--here btn--small', type: 'button', onclick: () => {
    const snap = store.snapshot();
    store.markHere(a.id, true);
    toast(t('Danke! Das Team weiß jetzt, dass du da bist.'), { undo: () => store.restore(snap) });
  } }, icon('check', 18), t('Ich bin da'));
}

export function render(root, ctx) {
  const today = D.today();
  const now = store.now();
  const me = store.me();
  const T = CONFIG.loyalty.target;

  if (!me) {
    seenStamps = null;
    const name = h('input', { type: 'text', id: 'reg-name', autocomplete: 'given-name', placeholder: t('z. B. Alex') });
    const contact = h('input', { type: 'text', id: 'reg-contact', autocomplete: 'off', placeholder: t('Handynummer oder E-Mail') });
    const demo = store.get().customers.find(c => c.stamps >= T - 1) || store.get().customers[0];
    put(root,
      pageHead(t('Stempelkarte'), t('{n} Besuche, dann ist {belohnung} geschenkt.', { n: T, belohnung: tc(CONFIG.loyalty.reward) })),
      h('section', { class: 'card wash loyalty' },
        stampCard(0),
        h('p', null, t('Du musst nichts vorzeigen und nichts einscannen. Der Salon bestätigt deinen Termin, der Stempel kommt von selbst.'))),
      h('form', { class: 'card form', onsubmit: e => {
        e.preventDefault();
        store.register({ name: name.value.trim(), contact: contact.value.trim() });
        toast(t('Konto angelegt. Deine Karte ist bereit.'));
      } },
        h('h2', { class: 'h2' }, t('Konto anlegen')),
        field(t('Dein Name'), name),
        field(t('Handy oder E-Mail'), contact, t('Demo: Trag ein, was du willst. Nichts wird geprüft oder verschickt.')),
        h('button', { class: 'btn btn--ink btn--wide', type: 'submit' }, t('Konto anlegen'))),
      demo ? h('button', { class: 'btn btn--fog', type: 'button', onclick: () => store.loginAs(demo.id) }, t('Als Beispielkunde {name} ansehen', { name: demo.name.split(' ')[0] })) : null);
    return;
  }

  const r = store.rhythm(me.id);
  const isNew = seenStamps != null && me.stamps > seenStamps;
  seenStamps = me.stamps;
  const left = T - me.stamps;
  const upcoming = store.get().appts
    .filter(a => a.customerId === me.id && (a.status === 'booked' || a.status === 'active') && a.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);

  put(root,
    pageHead(t('Hallo, {name}', { name: me.name.split(' ')[0] }), me.contact || t('Kundenkonto ohne Kontaktangabe')),

    me.vouchers > 0 ? h('section', { class: 'card voucher' },
      h('span', { class: 'voucher__icon' }, icon('gift', 26)),
      h('div', { class: 'row__main' },
        h('strong', null, tn(me.vouchers, 'Ein Gutschein wartet auf dich', '{n} Gutscheine warten auf dich')),
        h('span', { class: 'muted' }, t('Gilt für {belohnung}. Beim Buchen einlösen.', { belohnung: tc(CONFIG.loyalty.reward) }))),
      h('a', { class: 'btn btn--ink', href: '#termin' }, t('Einlösen'))) : null,

    h('section', { class: 'card wash loyalty' },
      h('div', { class: 'loyalty__head' },
        h('h2', { class: 'h2' }, t('{n} von {von}', { n: me.stamps, von: T })),
        h('p', null, tn(left, 'Noch ein Besuch bis zum Gutschein', 'Noch {n} Besuche bis zum Gutschein'))),
      stampCard(me.stamps, isNew),
      h('p', { class: 'loyalty__hint' }, t('Stempel kommen von selbst, sobald der Salon deinen Termin bestätigt.'))),

    suggestion(ctx, r, today),

    h('section', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, t('Deine Termine'))),
      upcoming.length ? h('div', { class: 'rows' }, upcoming.map(a => {
        const p = store.staffById(a.staffId);
        return h('div', { class: 'row mytermin' }, avatar(p, 40),
          h('span', { class: 'row__main' },
            h('strong', null, t('{tag}, {zeit} Uhr', { tag: D.relDay(a.date), zeit: D.time(a.start) })),
            h('span', { class: 'muted' }, p ? t('{leistung} bei {person}', { leistung: tc(a.label), person: p.name }) : tc(a.label)),
            a.status === 'active' ? h('span', { class: 'here-ok' }, icon('scissors', 16), t('Du bist gerade dran.')) : arrival(a, today, now)),
          h('span', { class: 'row__end' }, h('strong', { class: 'num' }, a.free ? t('gratis') : eur(a.price)),
            a.status === 'booked' ? h('span', { class: 'links' },
              h('button', { class: 'link', type: 'button', onclick: () => ctx.go('termin', { serviceId: a.serviceId, staffId: a.staffId, reschedule: a.id }) }, t('Verschieben')),
              h('button', { class: 'link', type: 'button', onclick: () => {
                const snap = store.snapshot();
                store.setStatus(a.id, 'cancelled');
                toast(t('Termin abgesagt.'), { undo: () => store.restore(snap) });
              } }, t('Absagen'))) : null));
      })) : h('p', { class: 'empty' }, t('Du hast gerade keinen Termin.'), ' ', h('a', { href: '#termin' }, t('Jetzt einen aussuchen'))),
      upcoming.some(a => a.date === today && a.status === 'booked' && !a.here)
        ? h('p', { class: 'muted' }, t('Bist du im Laden? Tipp auf „Ich bin da", dann weiß das Team Bescheid.')) : null,
      r.visits.length ? h('p', { class: 'muted' }, tn(r.visits.length, '{n} bestätigter Besuch bisher', '{n} bestätigte Besuche bisher')
        + (r.typical ? `, ${D.everyLabel(r.typical)}` : '') + '.') : null),

    h('p', { class: 'note' }, t('Zum Ausprobieren: Termin buchen, oben auf „Salon" wechseln und den Termin im Echtbetrieb bestätigen.')),
    h('button', { class: 'btn btn--fog', type: 'button', onclick: () => store.logout() }, t('Abmelden')));

  // Die Uhr läuft mit, damit „Ich bin da" zur richtigen Zeit erscheint
  const timer = setInterval(() => {
    if (store.now() !== now && !document.querySelector('.sheet')) ctx.rerender();
  }, 30000);
  return () => clearInterval(timer);
}
