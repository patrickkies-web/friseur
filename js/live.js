// Bausteine für den Betrieb im Salon, die Echtbetrieb und „Mein Platz" gemeinsam nutzen:
// Aktionen mit Rückgängig, Restzeiten, das Blatt mit allen Möglichkeiten zu einem Termin und die Tages-Zeitleiste.

import { CONFIG } from './config.js';
import * as store from './store.js';
import * as D from './dates.js';
import { h, icon, avatar, toast, openSheet, closeSheet, sheetHead } from './ui.js';

const PX_PER_MIN = 1.4;   // Höhe der Zeitleiste
const NEXT_WINDOW = 30;   // „Fertig und Nächster" bietet Gäste an, deren Termin in spätestens 30 Minuten ist

export const firstName = p => p.name.split(' ')[0];

// Stempel ja oder nein je Termin. Fehlt der Eintrag, gibt es einen Stempel.
const stampChoice = {};

/* ---------- Aktionen. Jede lässt sich im Hinweis darunter zurücknehmen. ---------- */

export function undoable(fn, msg) {
  const snap = store.snapshot();
  const res = fn();
  toast(typeof msg === 'function' ? msg(res) : msg, { undo: () => store.restore(snap) });
}

const takeStamp = a => { const s = stampChoice[a.id] !== false; delete stampChoice[a.id]; return s; };
const doneText = (a, r) => (r.voucher ? `Karte voll: ${a.name} hat einen Gutschein bekommen.`
  : r.stamped ? `Bestätigt. Der Stempel ist auf der Karte von ${a.name}.` : `${a.name} ist fertig.`);

export const call = a => undoable(() => store.setStatus(a.id, 'active'), `${a.name} ist jetzt dran.`);
export const noShow = a => undoable(() => store.setStatus(a.id, 'noshow'), `${a.name} als nicht erschienen eingetragen.`);
export const backToQueue = a => undoable(() => store.setStatus(a.id, 'booked'), `${a.name} steht wieder in der Warteliste.`);
export const cancel = a => undoable(() => store.setStatus(a.id, 'cancelled'), 'Termin abgesagt.');

export function confirmVisit(a) {
  const stamp = takeStamp(a);
  undoable(() => store.setStatus(a.id, 'done', { stamp }), r => doneText(a, r));
}

// Ein Tipp für zwei Dinge: aktuellen Gast bestätigen und den nächsten desselben Friseurs aufrufen.
export function finishAndNext(a, next) {
  const stamp = takeStamp(a);
  undoable(() => store.batch(() => {
    const r = store.setStatus(a.id, 'done', { stamp });
    store.setStatus(next.id, 'active');
    return r;
  }), r => `${doneText(a, r).replace(/\.$/, '')}. Jetzt ist ${next.name} dran.`);
}

// Nächster wartender Gast eines Friseurs heute, wenn sein Termin bald ist
export const nextFor = (staffId, now) => store.apptsOn(D.today())
  .find(a => a.staffId === staffId && a.status === 'booked' && a.start <= now + NEXT_WINDOW) || null;

// Wer als Nächstes aufgerufen wird: der früheste wartende Gast. Ist dessen Friseur noch beschäftigt,
// darf jemand vorrücken, dessen Friseur frei ist, aber nur, wenn sein Termin in spätestens 15 Minuten ist.
export function nextUp(list, now) {
  const busy = new Set(list.filter(a => a.status === 'active').map(a => a.staffId));
  const open = list.filter(a => a.status === 'booked');
  if (open[0] && !busy.has(open[0].staffId)) return open[0];
  return open.find(a => !busy.has(a.staffId) && a.start <= now + 15) || open[0] || null;
}

/* ---------- Restzeit: Text und Farbstufe ---------- */

export const span = m => (m < 60 ? `${m} Min.` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} Std.`);

// min: Minuten bis zum geplanten Beginn. Negativ heißt: die Zeit ist schon vorbei.
export function urgency(min) {
  if (min < -5) return { level: 'late', text: `seit ${span(-min)} überfällig` };
  if (min <= 0) return { level: 'due', text: 'jetzt dran' };
  return { level: min <= 10 ? 'next' : min <= 30 ? 'near' : min <= 60 ? 'soon' : 'far', text: `in ${span(min)}` };
}

/* ---------- Bausteine ---------- */

export function stampLine(a, where = 'now') {
  const c = store.customer(a.customerId);
  const T = CONFIG.loyalty.target;
  if (!c) return h('p', { class: 'now__stamp muted' }, 'Kein Kundenkonto, deshalb kein Stempel');
  if (a.free) return h('p', { class: 'now__stamp' }, icon('gift', 18), 'Gutschein eingelöst, dieser Besuch ist gratis');
  return h('label', { class: 'check now__stamp' },
    h('input', { type: 'checkbox', id: `stamp-${where}-${a.id}`, checked: stampChoice[a.id] !== false, onchange: e => { stampChoice[a.id] = e.target.checked; } }),
    h('span', null, `Stempel geben, bisher ${c.stamps} von ${T}`));
}

// Knöpfe für einen Gast, der gerade bedient wird. big: große Knöpfe für „Mein Platz".
// Wer im Stuhl sitzt, ist erschienen: „Nicht erschienen" steckt deshalb nur noch unter „Mehr".
export function nowActions(a, now, big = false) {
  const next = nextFor(a.staffId, now);
  const xl = big ? ' btn--xl' : '';
  return h('div', { class: 'now__actions' },
    h('div', { class: 'now__main' },
      next
        ? h('button', { class: 'btn btn--ink btn--two' + xl, type: 'button', onclick: () => finishAndNext(a, next) },
          icon('check', 22), h('span', null, h('strong', null, 'Fertig und Nächster'), h('small', null, `${next.name}, ${D.time(next.start)} Uhr`)))
        : h('button', { class: 'btn btn--ink' + xl, type: 'button', onclick: () => confirmVisit(a) }, icon('check', 22), 'War da, fertig'),
      h('button', { class: 'iconbtn iconbtn--line', type: 'button', 'aria-label': 'Mehr Möglichkeiten', onclick: () => actionSheet(a) }, icon('more', 20))),
    next ? h('button', { class: 'btn btn--line now__only', type: 'button', onclick: () => confirmVisit(a) }, 'Nur fertig, noch niemanden aufrufen') : null);
}

// Alle Möglichkeiten zu einem Termin, je nach Stand
export function actionSheet(a) {
  const p = store.staffById(a.staffId);
  const act = (label, fn, cls = 'btn--fog') => h('button', { class: 'btn btn--wide ' + cls, type: 'button', onclick: () => { closeSheet(); fn(); } }, label);
  const open = a.status === 'booked' || a.status === 'active';
  const reached = a.date <= D.today(); // ob jemand da war, lässt sich erst am Tag selbst sagen
  openSheet(h('div', { class: 'form' },
    sheetHead(a.name, `${D.relDay(a.date)} um ${D.time(a.start)} Uhr, ${a.label}${p ? ' bei ' + p.name : ''}`),
    a.auto ? h('p', { class: 'muted' }, 'Nach dem Termin von selbst als „war da" bestätigt.') : null,
    open && reached ? stampLine(a, 'sheet') : null,
    a.status === 'booked' && a.date === D.today() ? act('Aufrufen', () => call(a), 'btn--ink') : null,
    open && reached ? act('War da, Besuch bestätigen', () => confirmVisit(a), a.status === 'active' ? 'btn--ink' : 'btn--fog') : null,
    open && reached ? act('Nicht erschienen', () => noShow(a)) : null,
    a.status === 'done' ? act('Doch nicht erschienen', () => noShow(a)) : null,
    a.status === 'noshow' ? act('Doch erschienen', () => confirmVisit(a)) : null,
    a.status === 'active' ? act('Zurück in die Warteliste', () => backToQueue(a)) : null,
    a.status === 'booked' ? act('Termin absagen', () => cancel(a)) : null,
    !open ? act('Wieder in die Warteliste', () => backToQueue(a)) : null,
    !reached && open ? h('p', { class: 'muted' }, 'Ob der Gast da war, bestätigst du am Tag des Termins.') : null),
  { label: 'Termin von ' + a.name });
}

/* ---------- Ein Tag als Zeitleiste ---------- */

// cal hält den gezeigten Tag ({ date, dir, fresh }). onClose: Knopf zum Schließen, sonst keiner.
export function dayTimeline(ctx, staff, now, cal, { title, onClose, id } = {}) {
  const t = D.today();
  const date = cal.date || t;
  const plan = store.dayPlan(staff.id, date);
  const ranges = plan && !plan.sick ? plan.r : [];
  const appts = store.apptsOn(date).filter(a => a.staffId === staff.id);
  const week = D.range(D.weekStart(date), 7);
  const { dir, fresh } = cal;
  cal.dir = 0;
  cal.fresh = false;
  const show = d => { cal.dir = d > date ? 1 : -1; cal.date = d; ctx.rerender(); };

  const starts = [...ranges.map(r => r[0]), ...appts.map(a => a.start)];
  const ends = [...ranges.map(r => r[1]), ...appts.map(a => a.start + a.dur)];
  const from = starts.length ? Math.floor(Math.min(...starts) / 60) * 60 : 0;
  const to = starts.length ? Math.ceil(Math.max(...ends) / 60) * 60 : 0;
  const y = min => `${(min - from) * PX_PER_MIN}px`;

  // Überschneiden sich zwei Termine, teilen sie sich die Breite
  const cols = [];
  const placed = appts.map(a => {
    let col = cols.findIndex(end => end <= a.start);
    if (col < 0) col = cols.length;
    cols[col] = a.start + a.dur;
    return { a, col };
  });
  const lanes = Math.max(1, cols.length);

  const timeline = starts.length ? h('div', { class: 'tl', 'data-dir': dir, style: { height: `${(to - from) * PX_PER_MIN + 1}px` } },
    Array.from({ length: (to - from) / 60 + 1 }, (_, i) => h('div', { class: 'tl__hour', style: { top: y(from + i * 60) } }, h('span', { class: 'num' }, D.time(from + i * 60)))),
    ranges.map(([a, b]) => h('div', { class: 'tl__shift', style: { top: y(a), height: `${(b - a) * PX_PER_MIN}px` } })),
    placed.map(({ a, col }) => h('button', {
      class: `tl__appt is-${a.status}`, type: 'button', onclick: () => actionSheet(a),
      'aria-label': `${D.time(a.start)} bis ${D.time(a.start + a.dur)} Uhr, ${a.name}, ${a.label}`,
      style: { top: y(a.start), height: `${Math.max(20, a.dur * PX_PER_MIN - 2)}px`, left: `${col / lanes * 100}%`, width: `calc(${100 / lanes}% - 2px)` },
    }, h('strong', null, a.name), h('span', { class: 'num' }, `${D.time(a.start)}, ${a.label}`))),
    date === t && now >= from && now <= to ? h('div', { class: 'tl__now', style: { top: y(now) } }, h('span', { class: 'num' }, D.time(now))) : null)
    : h('p', { class: 'empty' }, plan?.sick ? `${staff.name} ist an diesem Tag krank gemeldet.` : `${staff.name} hat an diesem Tag frei.`);

  return h('section', { class: 'card daycal' + (fresh ? ' is-new' : ''), id, style: { '--c': staff.color } },
    h('div', { class: 'card__head card__head--row' },
      h('div', { class: 'whose' }, avatar(staff, 44),
        h('div', null, h('h2', { class: 'h2' }, title || `Tag von ${firstName(staff)}`),
          h('p', { class: 'muted' }, `${D.longDate(date)}${plan?.sick ? ', krank gemeldet' : ranges.length ? ', ' + ranges.map(D.span).join(' und ') + ' Uhr' : ', frei'}`))),
      onClose ? h('button', { class: 'iconbtn iconbtn--fog', type: 'button', 'aria-label': 'Kalender schließen', onclick: onClose }, icon('x', 20)) : null),
    h('div', { class: 'weekstrip' },
      h('button', { class: 'iconbtn iconbtn--fog', type: 'button', 'aria-label': 'Woche zurück', onclick: () => show(D.addDays(date, -7)) }, icon('left', 20)),
      week.map(d => {
        const n = store.apptsOn(d).filter(a => a.staffId === staff.id).length;
        return h('button', {
          class: 'weekstrip__day' + (d === t ? ' is-today' : ''), type: 'button', 'aria-pressed': String(d === date),
          'aria-label': `${D.longDate(d)}, ${n} Termine`, onclick: () => (d === date ? null : show(d)),
        }, h('span', null, D.WD[D.dow(d)]), h('strong', { class: 'num' }, D.parse(d).getDate()), h('small', { class: 'num' }, n || '–'));
      }),
      h('button', { class: 'iconbtn iconbtn--fog', type: 'button', 'aria-label': 'Woche vor', onclick: () => show(D.addDays(date, 7)) }, icon('right', 20))),
    date !== t ? h('button', { class: 'btn btn--small btn--fog daycal__today', type: 'button', onclick: () => show(t) }, 'Zu heute') : null,
    timeline);
}
