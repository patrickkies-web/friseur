// Bausteine für den Betrieb im Salon, die Echtbetrieb und „Mein Platz" gemeinsam nutzen:
// Aktionen mit Rückgängig, wer als Nächstes drankommt, Restzeiten, alle Möglichkeiten zu einem Termin und die Tages-Zeitleiste.
//
// Ein Termin heute ist immer in genau einem dieser Zustände:
//   wartet      gebucht, der Gast ist noch nicht da                (Farbe nach Restzeit)
//   ist da      gebucht und angekommen (a.here = Uhrzeit)          (grün, rückt bei seiner Person nach vorn)
//   im Stuhl    in Bearbeitung (status active)
//   erledigt    war da (done), nicht erschienen (noshow) oder abgesagt (cancelled)
// Übergänge: wartet ⇄ ist da → im Stuhl → erledigt. Aus „ist da" gibt es kein „nicht erschienen", erst „doch nicht da".

import { CONFIG } from './config.js';
import * as store from './store.js';
import * as D from './dates.js';
import { t, tn, tc } from './i18n.js';
import { h, icon, avatar, toast, openSheet, closeSheet, sheetHead } from './ui.js';

const PX_PER_MIN = 1.4;   // Höhe der Zeitleiste
const NEXT_WINDOW = 30;   // „Fertig und Nächster" nimmt Wartende, deren Termin in spätestens 30 Minuten ist. Wer schon da ist, immer.

export const firstName = p => p.name.split(' ')[0];

/* ---------- Wer kommt als Nächstes ---------- */

// Warteliste einer Person heute: Wer schon da ist, steht vorn (früherer Termin zuerst), dann alle anderen nach Uhrzeit.
export function queueOf(staffId, list = store.apptsOn(D.today())) {
  const wait = list.filter(a => a.staffId === staffId && a.status === 'booked');
  return [...wait.filter(a => a.here), ...wait.filter(a => !a.here)];
}

// Wen „Fertig und Nächster" aufruft: wer schon da ist, sonst wer in spätestens 30 Minuten dran ist
export function nextFor(staffId, now) {
  const q = queueOf(staffId);
  return q.find(a => a.here) || q.find(a => a.start <= now + NEXT_WINDOW) || null;
}

// Kolleginnen und Kollegen, die einen angekommenen Gast jetzt sofort übernehmen könnten
export const freeColleagues = a => store.get().staff.filter(p => p.id !== a.staffId && store.freeNow(p.id, a.dur, a.id));

/* ---------- Aktionen. Jede lässt sich im Hinweis darunter zurücknehmen. ---------- */

export function undoable(fn, msg) {
  const snap = store.snapshot();
  const res = fn();
  toast(typeof msg === 'function' ? msg(res) : msg, { undo: () => store.restore(snap) });
}

const doneText = (a, r) => (r.voucher ? t('Karte voll: {name} hat einen Gutschein bekommen.', { name: a.name })
  : r.stamped ? t('Bestätigt. Der Stempel ist auf der Karte von {name}.', { name: a.name }) : t('{name} ist fertig.', { name: a.name }));

export const call = a => undoable(() => store.setStatus(a.id, 'active'), t('{name} ist jetzt dran.', { name: a.name }));
export const noShow = a => undoable(() => store.setStatus(a.id, 'noshow'), t('{name} als nicht erschienen eingetragen.', { name: a.name }));
export const backToQueue = a => undoable(() => store.setStatus(a.id, 'booked'), t('{name} steht wieder in der Warteliste.', { name: a.name }));
export const cancel = a => undoable(() => store.setStatus(a.id, 'cancelled'), t('Termin abgesagt.'));

export function arrive(a) {
  const p = store.staffById(a.staffId);
  undoable(() => store.markHere(a.id, true), p
    ? t('{name} ist da. {person} sieht es sofort.', { name: a.name, person: firstName(p) })
    : t('{name} ist da.', { name: a.name }));
}
export const unarrive = a => undoable(() => store.markHere(a.id, false), t('{name} ist doch nicht da.', { name: a.name }));

export function takeOver(a, p) {
  undoable(() => store.takeOver(a.id, p.id), t('{person} übernimmt {name} und fängt gleich an.', { person: firstName(p), name: a.name }));
}

export function confirmVisit(a, { stamp = true } = {}) {
  undoable(() => store.setStatus(a.id, 'done', { stamp }), r => doneText(a, r));
}

// Ein Tipp für zwei Dinge: aktuellen Gast bestätigen und den nächsten desselben Friseurs aufrufen.
export function finishAndNext(a, next) {
  undoable(() => store.batch(() => {
    const r = store.setStatus(a.id, 'done');
    store.setStatus(next.id, 'active');
    return r;
  }), r => `${doneText(a, r)} ${t('Jetzt ist {name} dran.', { name: next.name })}`);
}

// Termine einer krank gemeldeten Person an Kollegen geben
export function redistribute(staff, date) {
  undoable(() => store.reassign(date, staff.id), r => (r.moved
    ? tn(r.moved, '{n} Termin von {person} an Kollegen gegeben.', '{n} Termine von {person} an Kollegen gegeben.', { person: firstName(staff) })
      + (r.stuck ? ' ' + tn(r.stuck, '{n} Termin passt bei niemandem, bitte absagen oder verschieben.', '{n} Termine passen bei niemandem, bitte absagen oder verschieben.') : '')
    : t('Zu diesen Zeiten hat niemand frei. Bitte absagen oder verschieben.')));
}

/* ---------- Restzeit: Text und Farbstufe ---------- */

export const span = m => (m < 60 ? t('{n} Min.', { n: m }) : t('{h}:{m} Std.', { h: Math.floor(m / 60), m: String(m % 60).padStart(2, '0') }));

// min: Minuten bis zum geplanten Beginn. Negativ heißt: die Zeit ist schon vorbei.
export function urgency(min) {
  if (min < -5) return { level: 'late', text: t('seit {zeit} überfällig', { zeit: span(-min) }) };
  if (min < 0) return { level: 'due', text: t('jetzt dran, {n} Min. Verzug', { n: -min }) };
  if (min === 0) return { level: 'due', text: t('jetzt dran') };
  return { level: min <= 10 ? 'next' : min <= 30 ? 'near' : min <= 60 ? 'soon' : 'far', text: t('in {zeit}', { zeit: span(min) }) };
}

// Wie ein Termin gerade dasteht: Farbstufe und kurzer Text. Wer da ist, ist grün, egal wie spät.
export function phase(a, now) {
  if (!a.here) return urgency(a.start - now);
  const min = a.start - now;
  return { level: 'here', text: min > 0 ? t('ist da, Termin in {zeit}', { zeit: span(min) }) : min === 0 ? t('ist da, jetzt dran') : t('ist da, {n} Min. über der Zeit', { n: -min }) };
}

/* ---------- Bausteine ---------- */

// Nur zur Auskunft, was beim Bestätigen passiert. Ohne Kundenkonto steht hier nichts.
export function stampInfo(a) {
  const c = store.customer(a.customerId);
  const T = CONFIG.loyalty.target;
  if (!c) return null;
  if (a.free) return h('p', { class: 'now__stamp' }, icon('gift', 18), t('Gutschein eingelöst, dieser Besuch ist gratis'));
  return h('p', { class: 'now__stamp' }, icon('scissors', 18), c.stamps + 1 >= T ? t('Bekommt den letzten Stempel und damit einen Gutschein') : t('Bekommt Stempel {n} von {von}', { n: c.stamps + 1, von: T }));
}

// Unterzeile im Knopf „Fertig und Nächster": wer kommt und ob er schon da ist
const nextLine = next => (next.here ? t('{name}, ist schon da', { name: next.name }) : t('{name}, {zeit} Uhr', { name: next.name, zeit: D.time(next.start) }));

// Der große Knopf für einen Gast im Stuhl: fertig, und wenn jemand wartet, gleich den Nächsten dazu
export function finishButton(a, now, cls = '') {
  const next = nextFor(a.staffId, now);
  return next
    ? h('button', { class: 'btn btn--ink btn--two ' + cls, type: 'button', onclick: () => finishAndNext(a, next) },
      icon('check', 22), h('span', null, h('strong', null, t('Fertig und Nächster')), h('small', null, nextLine(next))))
    : h('button', { class: 'btn btn--ink ' + cls, type: 'button', onclick: () => confirmVisit(a) }, icon('check', 22), t('Fertig'));
}

// Knöpfe für „Mein Platz": groß, für nasse Hände. Seltenes steckt hinter den drei Punkten.
export function nowActions(a, now) {
  const next = nextFor(a.staffId, now);
  return h('div', { class: 'now__actions' },
    h('div', { class: 'now__main' },
      finishButton(a, now, 'btn--xl'),
      h('button', { class: 'iconbtn iconbtn--line', type: 'button', 'aria-label': t('Mehr Möglichkeiten'), onclick: () => actionSheet(a) }, icon('more', 20))),
    next ? h('button', { class: 'btn btn--line now__only', type: 'button', onclick: () => confirmVisit(a) }, t('Nur fertig, noch niemanden aufrufen')) : null);
}

// Alle Möglichkeiten für einen Gast im Stuhl, ohne „Mehr": was man nach dem Haarschnitt braucht
export function activeOptions(a, now, onPick = () => {}) {
  const next = nextFor(a.staffId, now);
  const b = (label, fn) => h('button', { class: 'btn btn--small btn--line', type: 'button', onclick: () => { onPick(); fn(); } }, label);
  return h('div', { class: 'q__actions q__actions--two' },
    next ? b(t('Nur fertig'), () => confirmVisit(a)) : null,
    store.customer(a.customerId) && !a.free ? b(t('Fertig ohne Stempel'), () => confirmVisit(a, { stamp: false })) : null,
    b(t('Zurück in die Warteliste'), () => backToQueue(a)),
    b(t('Nicht erschienen'), () => noShow(a)));
}

// Alle Möglichkeiten für einen wartenden Gast, ohne „Mehr". Wer schon da ist, kann übernommen werden.
export function waitOptions(a, onPick = () => {}) {
  const b = (label, fn, cls = 'btn--line') => h('button', { class: 'btn btn--small ' + cls, type: 'button', onclick: () => { onPick(); fn(); } }, label);
  const helpers = a.here ? freeColleagues(a) : [];
  return h('div', { class: 'q__actions' },
    h('button', { class: 'btn btn--small btn--ink q__main', type: 'button', onclick: () => { onPick(a.id); call(a); } }, icon('scissors', 16), t('Kümmern')),
    a.here ? null : b(t('Ist da'), () => arrive(a), 'btn--here'),
    a.here ? b(t('Doch nicht da'), () => unarrive(a)) : b(t('Nicht erschienen'), () => noShow(a)),
    b(t('War da, erledigt'), () => confirmVisit(a)),
    b(t('Absagen'), () => cancel(a)),
    helpers.map(p => h('button', { class: 'btn btn--small btn--fog q__wide', type: 'button', onclick: () => { onPick(a.id); takeOver(a, p); } },
      avatar(p, 22), t('{person} ist frei und übernimmt', { person: firstName(p) }))));
}

// Alle Möglichkeiten zu einem Termin als Blatt, je nach Stand (Zeitleiste, „Mein Platz", Erledigt-Liste)
export function actionSheet(a) {
  const p = store.staffById(a.staffId);
  const act = (label, fn, cls = 'btn--fog') => h('button', { class: 'btn btn--wide ' + cls, type: 'button', onclick: () => { closeSheet(); fn(); } }, label);
  const open = a.status === 'booked' || a.status === 'active';
  const isToday = a.date === D.today();
  const reached = a.date <= D.today(); // ob jemand da war, lässt sich erst am Tag selbst sagen
  const where = p ? t('{tag} um {zeit} Uhr, {leistung} bei {person}', { tag: D.relDay(a.date), zeit: D.time(a.start), leistung: tc(a.label), person: p.name })
    : t('{tag} um {zeit} Uhr, {leistung}', { tag: D.relDay(a.date), zeit: D.time(a.start), leistung: tc(a.label) });
  openSheet(h('div', { class: 'form' },
    sheetHead(a.name, where),
    a.here && a.status === 'booked' ? h('p', { class: 'tag tag--good tag--line' }, t('Ist seit {zeit} Uhr im Laden', { zeit: D.time(a.here) })) : null,
    a.auto ? h('p', { class: 'muted' }, t('Nach dem Termin von selbst als „war da" bestätigt.')) : null,
    a.movedFrom ? h('p', { class: 'muted' }, t('Übernommen von {person}.', { person: store.staffById(a.movedFrom)?.name || t('einer Kollegin oder einem Kollegen') })) : null,
    a.status === 'booked' && isToday ? act(t('Kümmern'), () => call(a), 'btn--ink') : null,
    a.status === 'booked' && isToday && !a.here ? act(t('Ist da'), () => arrive(a), 'btn--here') : null,
    a.status === 'booked' && a.here ? freeColleagues(a).map(c => act(t('{person} ist frei und übernimmt', { person: firstName(c) }), () => takeOver(a, c))) : null,
    open && reached ? act(t('War da, Besuch bestätigen'), () => confirmVisit(a), a.status === 'active' ? 'btn--ink' : 'btn--fog') : null,
    open && reached && store.customer(a.customerId) && !a.free ? act(t('War da, aber ohne Stempel'), () => confirmVisit(a, { stamp: false })) : null,
    a.status === 'booked' && a.here ? act(t('Doch nicht da'), () => unarrive(a)) : null,
    open && reached && !a.here ? act(t('Nicht erschienen'), () => noShow(a)) : null,
    a.status === 'done' ? act(t('Doch nicht erschienen'), () => noShow(a)) : null,
    a.status === 'noshow' ? act(t('Doch erschienen'), () => confirmVisit(a)) : null,
    a.status === 'active' ? act(t('Zurück in die Warteliste'), () => backToQueue(a)) : null,
    a.status === 'booked' ? act(t('Termin absagen'), () => cancel(a)) : null,
    !open ? act(t('Wieder in die Warteliste'), () => backToQueue(a)) : null,
    !reached && open ? h('p', { class: 'muted' }, t('Ob der Gast da war, bestätigst du am Tag des Termins.')) : null),
  { label: t('Termin von {name}', { name: a.name }) });
}

/* ---------- Ankommen: Name suchen und antippen ---------- */

// Ein Gast steht in der Tür und sagt seinen Namen. Liste der Wartenden von heute, die noch nicht als da markiert sind,
// wer am ehesten dran ist zuerst. Ein paar Buchstaben reichen zum Finden.
export function arrivalSheet() {
  const now = store.now();
  const all = store.apptsOn(D.today()).filter(a => a.status === 'booked' && !a.here)
    .sort((x, y) => Math.abs(x.start - now) - Math.abs(y.start - now) || x.start - y.start);
  const list = h('div', { class: 'rows' });
  const draw = q => {
    const s = q.trim().toLowerCase();
    const shown = all.filter(a => !s || a.name.toLowerCase().includes(s));
    list.replaceChildren(...(shown.length ? shown.map(a => {
      const p = store.staffById(a.staffId);
      return h('button', { class: 'row row--btn arrive', type: 'button', onclick: () => { closeSheet(); arrive(a); } },
        h('strong', { class: 'appt__time num' }, D.time(a.start)),
        h('span', { class: 'row__main' }, h('strong', null, a.name),
          h('span', { class: 'muted' }, p ? t('{leistung} bei {person}', { leistung: tc(a.label), person: firstName(p) }) : tc(a.label))),
        h('span', { class: 'tag tag--good' }, icon('check', 14), t('ist da')));
    }) : [h('p', { class: 'empty' }, all.length ? t('Niemand mit diesem Namen wartet heute.') : t('Heute wartet niemand mehr auf seinen Termin.'))]));
  };
  const search = h('input', { type: 'search', id: 'arrive-q', placeholder: t('Name, z. B. Anna'), 'aria-label': t('Gast suchen'), autocomplete: 'off', oninput: e => draw(e.target.value) });
  openSheet(h('div', { class: 'form' },
    sheetHead(t('Wer ist gekommen?'), t('Name antippen, dann weiß die Person, bei der der Termin ist, dass ihr Gast da ist.')),
    h('label', { class: 'search search--fog' }, icon('search', 18), search),
    list), { label: t('Gast ist da') });
  draw('');
}

/* ---------- Ein Tag als Zeitleiste ---------- */

// cal hält den gezeigten Tag ({ date, dir, fresh }). onClose: Knopf zum Schließen, sonst keiner.
export function dayTimeline(ctx, staff, now, cal, { title, onClose, id } = {}) {
  const today = D.today();
  const date = cal.date || today;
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
      class: `tl__appt is-${a.status}` + (a.here && a.status === 'booked' ? ' is-here' : ''), type: 'button', onclick: () => actionSheet(a),
      'aria-label': `${D.span([a.start, a.start + a.dur])}, ${a.name}, ${tc(a.label)}${a.here && a.status === 'booked' ? ', ' + t('ist da') : ''}`,
      style: { top: y(a.start), height: `${Math.max(20, a.dur * PX_PER_MIN - 2)}px`, insetInlineStart: `${col / lanes * 100}%`, width: `calc(${100 / lanes}% - 2px)` },
    }, h('strong', null, a.name), h('span', { class: 'num' }, `${D.time(a.start)}, ${tc(a.label)}`))),
    date === today && now >= from && now <= to ? h('div', { class: 'tl__now', style: { top: y(now) } }, h('span', { class: 'num' }, D.time(now))) : null)
    : h('p', { class: 'empty' }, plan?.sick ? t('{person} ist an diesem Tag krank gemeldet.', { person: staff.name }) : t('{person} hat an diesem Tag frei.', { person: staff.name }));

  const hours = plan?.sick ? t('krank gemeldet') : ranges.length ? t('{zeiten} Uhr', { zeiten: ranges.map(D.span).join(', ') }) : t('frei');
  return h('section', { class: 'card daycal' + (fresh ? ' is-new' : ''), id, style: { '--c': staff.color } },
    h('div', { class: 'card__head card__head--row' },
      h('div', { class: 'whose' }, avatar(staff, 44),
        h('div', null, h('h2', { class: 'h2' }, title || t('Tag von {person}', { person: firstName(staff) })),
          h('p', { class: 'muted' }, `${D.longDate(date)}, ${hours}`))),
      onClose ? h('button', { class: 'iconbtn iconbtn--fog', type: 'button', 'aria-label': t('Kalender schließen'), onclick: onClose }, icon('x', 20)) : null),
    h('div', { class: 'weekstrip' },
      h('button', { class: 'iconbtn iconbtn--fog', type: 'button', 'aria-label': t('Woche zurück'), onclick: () => show(D.addDays(date, -7)) }, icon('left', 20)),
      week.map(d => {
        const n = store.apptsOn(d).filter(a => a.staffId === staff.id).length;
        return h('button', {
          class: 'weekstrip__day' + (d === today ? ' is-today' : ''), type: 'button', 'aria-pressed': String(d === date),
          'aria-label': `${D.longDate(d)}, ${tn(n, '{n} Termin', '{n} Termine')}`, onclick: () => (d === date ? null : show(d)),
        }, h('span', null, D.wd(D.dow(d))), h('strong', { class: 'num' }, D.parse(d).getDate()), h('small', { class: 'num' }, n || '–'));
      }),
      h('button', { class: 'iconbtn iconbtn--fog', type: 'button', 'aria-label': t('Woche vor'), onclick: () => show(D.addDays(date, 7)) }, icon('right', 20))),
    date !== today ? h('button', { class: 'btn btn--small btn--fog daycal__today', type: 'button', onclick: () => show(today) }, t('Zu heute')) : null,
    timeline);
}
