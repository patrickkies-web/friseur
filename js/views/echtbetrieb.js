// Echtbetrieb: wer ist im Haus, wer ist dran, wer kommt als Nächstes.

import { CONFIG } from '../config.js';
import * as store from '../store.js';
import * as D from '../dates.js';
import { h, put, icon, avatar, pageHead, toast, openSheet, closeSheet, sheetHead } from '../ui.js';

const ui = { date: null, staff: null, stamp: {} }; // stamp[terminId] === false: ohne Stempel bestätigen

// Der früheste wartende Termin, bevorzugt bei jemandem, der gerade frei ist
function nextUp(list) {
  const busy = new Set(list.filter(a => a.status === 'active').map(a => a.staffId));
  const open = list.filter(a => a.status === 'booked');
  return open.find(a => !busy.has(a.staffId)) || open[0] || null;
}

function call(a) {
  store.setStatus(a.id, 'active');
  toast(`${a.name} ist jetzt dran.`);
}

function confirmVisit(a) {
  const res = store.setStatus(a.id, 'done', { stamp: ui.stamp[a.id] !== false });
  delete ui.stamp[a.id];
  toast(res.voucher ? `Karte voll: ${a.name} hat einen Gutschein bekommen.`
    : res.stamped ? `Bestätigt. Der Stempel ist auf der Karte von ${a.name}.` : 'Besuch bestätigt.');
}

function noShow(a) {
  store.setStatus(a.id, 'noshow');
  toast(`${a.name} als nicht erschienen eingetragen.`);
}

function stampLine(a, where = 'now') {
  const c = store.customer(a.customerId);
  const T = CONFIG.loyalty.target;
  if (!c) return h('p', { class: 'now__stamp muted' }, 'Kein Kundenkonto, deshalb kein Stempel');
  if (a.free) return h('p', { class: 'now__stamp' }, icon('gift', 18), 'Gutschein eingelöst, dieser Besuch ist gratis');
  return h('label', { class: 'check now__stamp' },
    h('input', { type: 'checkbox', id: `stamp-${where}-${a.id}`, checked: ui.stamp[a.id] !== false, onchange: e => { ui.stamp[a.id] = e.target.checked; } }),
    h('span', null, `Stempel geben, bisher ${c.stamps} von ${T}`));
}

function nowCard(a) {
  const p = store.staffById(a.staffId);
  return h('article', { class: 'now' },
    h('div', { class: 'now__top' },
      h('h3', { class: 'now__name' }, a.name),
      h('span', { class: 'now__staff' }, avatar(p, 32), p ? p.name : 'offen')),
    h('p', null, `${a.label}, ${a.dur} Min., geplant für ${D.time(a.start)} Uhr`),
    stampLine(a),
    h('div', { class: 'now__actions' },
      h('button', { class: 'btn btn--ink', type: 'button', onclick: () => confirmVisit(a) }, icon('check', 20), 'War da, fertig'),
      h('button', { class: 'btn btn--line', type: 'button', onclick: () => noShow(a) }, 'Nicht erschienen')));
}

// Alle Möglichkeiten zu einem Termin, je nach Stand
function actionSheet(a) {
  const p = store.staffById(a.staffId);
  const act = (label, fn, cls = 'btn--fog') => h('button', { class: 'btn btn--wide ' + cls, type: 'button', onclick: () => { closeSheet(); fn(); } }, label);
  const open = a.status === 'booked' || a.status === 'active';
  openSheet(h('div', { class: 'form' },
    sheetHead(a.name, `${D.relDay(a.date)} um ${D.time(a.start)} Uhr, ${a.label}${p ? ' bei ' + p.name : ''}`),
    open ? stampLine(a, 'sheet') : null,
    a.status === 'booked' && a.date === D.today() ? act('Aufrufen', () => call(a), 'btn--ink') : null,
    open ? act('War da, Besuch bestätigen', () => confirmVisit(a), a.status === 'active' ? 'btn--ink' : 'btn--fog') : null,
    open ? act('Nicht erschienen', () => noShow(a)) : null,
    a.status === 'active' ? act('Zurück in die Warteliste', () => store.setStatus(a.id, 'booked')) : null,
    a.status === 'booked' ? act('Termin absagen', () => { store.setStatus(a.id, 'cancelled'); toast('Termin abgesagt.'); }) : null,
    !open ? act('Wieder öffnen', () => { store.setStatus(a.id, 'booked'); toast('Termin steht wieder in der Warteliste.'); }, 'btn--ink') : null),
  { label: 'Termin von ' + a.name });
}

function row(a, canCall) {
  const p = store.staffById(a.staffId);
  const state = { done: ['war da', 'tag--good'], noshow: ['nicht da', 'tag--bad'], active: ['ist dran', 'tag--ink'] }[a.status];
  return h('div', { class: 'row appt' + (a.status === 'done' || a.status === 'noshow' ? ' is-closed' : '') },
    h('button', { class: 'appt__main', type: 'button', onclick: () => actionSheet(a), 'aria-label': `${D.time(a.start)} Uhr, ${a.name}, ${a.label}. Möglichkeiten öffnen` },
      h('strong', { class: 'appt__time num' }, D.time(a.start)),
      h('span', { class: 'appt__bar', style: { '--c': p?.color || 'var(--line)' } }),
      h('span', { class: 'row__main' }, h('strong', null, a.name), h('span', { class: 'muted' }, `${a.label}${p ? ' bei ' + p.name : ''}`))),
    state ? h('span', { class: 'tag ' + state[1] }, a.stamped ? icon('scissors', 14) : null, state[0])
      : canCall ? h('button', { class: 'btn btn--small btn--fog', type: 'button', onclick: () => call(a) }, 'Aufrufen') : null);
}

export function render(root, ctx) {
  const s = store.get();
  const t = D.today();
  if (!ui.date) ui.date = t;
  if (ui.staff && !store.staffById(ui.staff)) ui.staff = null;
  const isToday = ui.date === t;
  const all = store.apptsOn(ui.date);
  const list = ui.staff ? all.filter(a => a.staffId === ui.staff) : all;
  const active = list.filter(a => a.status === 'active');
  // An anderen Tagen gibt es kein „Jetzt dran": dort steht ein laufender Termin mit in der Liste.
  const open = list.filter(a => a.status === 'booked' || (!isToday && a.status === 'active'));
  const closed = list.filter(a => a.status === 'done' || a.status === 'noshow');
  const next = nextUp(list);
  const team = s.staff.map(p => ({ p, plan: store.dayPlan(p.id, ui.date) }));
  const inHouse = team.filter(x => x.plan && !x.plan.sick && x.plan.r.length).length;
  const sick = team.filter(x => x.plan?.sick).length;
  const week = D.range(D.weekStart(ui.date), 7);
  const set = patch => { Object.assign(ui, patch); ctx.rerender(); };
  const clock = h('span', { class: 'clock num' }, D.time(D.nowMin()));
  const stale = isToday && !all.length && s.seededOn !== t;

  put(root, 
    pageHead('Echtbetrieb', D.longDate(ui.date), isToday ? clock : h('button', { class: 'btn btn--small btn--paper', type: 'button', onclick: () => set({ date: t }) }, 'Zu heute')),

    h('div', { class: 'weekstrip' },
      h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Woche zurück', onclick: () => set({ date: D.addDays(ui.date, -7) }) }, icon('left', 20)),
      week.map(d => h('button', {
        class: 'weekstrip__day' + (d === t ? ' is-today' : ''), type: 'button', 'aria-pressed': String(d === ui.date),
        'aria-label': `${D.longDate(d)}, ${store.apptsOn(d).length} Termine`, onclick: () => set({ date: d }),
      }, h('span', null, D.WD[D.dow(d)]), h('strong', { class: 'num' }, D.parse(d).getDate()), h('small', { class: 'num' }, store.apptsOn(d).length || '–'))),
      h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Woche vor', onclick: () => set({ date: D.addDays(ui.date, 7) }) }, icon('right', 20))),

    stale ? h('section', { class: 'card' },
      h('p', null, 'Die Beispieldaten stammen von einem früheren Tag, deshalb steht für heute nichts im Plan.'),
      h('button', { class: 'btn btn--ink', type: 'button', onclick: () => store.reset() }, 'Demo für heute neu aufsetzen')) : null,

    h('div', { class: 'live' },
      h('div', { class: 'live__col' },
        isToday ? h('section', { class: 'card wash nowpanel' },
          h('h2', { class: 'h2' }, 'Jetzt dran'),
          active.length ? active.map(nowCard) : h('p', { class: 'nowpanel__empty' }, 'Gerade ist niemand aufgerufen.'),
          next ? h('button', { class: 'btn btn--paper btn--wide nowpanel__next', type: 'button', onclick: () => call(next) },
            icon('bell', 20), h('span', null, 'Nächsten aufrufen: ', h('strong', null, `${D.time(next.start)} ${next.name}`)))
            : h('p', { class: 'nowpanel__empty' }, 'Heute wartet niemand mehr.')) : null,

        h('section', { class: 'card' },
          h('div', { class: 'card__head' },
            h('h2', { class: 'h2' }, `${inHouse} von ${s.staff.length} im Haus`),
            h('p', { class: 'muted' }, (sick ? `${sick} krank gemeldet. ` : '') + 'Tipp auf eine Person, um nur ihre Termine zu sehen.')),
          h('div', { class: 'presence' }, team.map(({ p, plan }) => {
            const here = plan && !plan.sick && plan.r.length;
            return h('button', {
              class: 'presence__item' + (here ? '' : ' is-off'), type: 'button', 'aria-pressed': String(ui.staff === p.id),
              onclick: () => set({ staff: ui.staff === p.id ? null : p.id }),
            }, avatar(p, 44), h('strong', null, p.name),
              h('span', { class: plan?.sick ? 'tag tag--bad' : 'muted num' }, plan?.sick ? 'krank' : here ? plan.r.map(D.span).join(', ') : 'frei'));
          })))),

      h('div', { class: 'live__col' },
        h('section', { class: 'card' },
          h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, isToday ? 'Warteliste' : 'Gebucht'), h('p', { class: 'muted' }, `${open.length} offen${ui.staff ? ' bei ' + store.staffById(ui.staff).name : ''}`)),
          open.length ? h('div', { class: 'rows' }, open.map(a => row(a, isToday))) : h('p', { class: 'empty' }, all.length ? 'Alle Termine sind erledigt.' : 'Für diesen Tag ist nichts gebucht.')),
        closed.length ? h('section', { class: 'card' },
          h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, 'Erledigt'), h('p', { class: 'muted' }, `${closed.filter(a => a.status === 'done').length} waren da, ${closed.filter(a => a.status === 'noshow').length} nicht erschienen`)),
          h('div', { class: 'rows' }, closed.map(a => row(a, false)))) : null)));

  const timer = setInterval(() => { clock.textContent = D.time(D.nowMin()); }, 20000);
  return () => clearInterval(timer);
}
