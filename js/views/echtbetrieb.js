// Echtbetrieb: wer kommt als Nächstes, wer ist gerade dran, wer ist im Haus.
// Darunter der eigene Tag je Person als Zeitleiste, mit Tageswechsel.

import { CONFIG } from '../config.js';
import * as store from '../store.js';
import * as D from '../dates.js';
import { h, put, icon, avatar, pageHead, toast, openSheet, swapSheet, closeSheet, sheetHead } from '../ui.js';

// open: aufgeklappter Chip. cal: Person, deren Kalender offen ist. calDir/calNew: nur für die Bewegung beim Wechsel.
// stamp[terminId] === false: ohne Stempel bestätigen.
const ui = { open: null, showAll: false, allClosed: false, cal: null, calDate: null, calDir: 0, calNew: false, stamp: {} };

const QUEUE_SHORT = 6;   // so viele Chips ohne „Alle zeigen"
const CLOSED_SHORT = 5;  // so viele erledigte Termine ohne „Alle zeigen"
const PX_PER_MIN = 1.4;  // Höhe der Zeitleiste
const firstName = p => p.name.split(' ')[0];

/* ---------- Aktionen ---------- */

// Wer als Nächstes aufgerufen wird: der früheste wartende Gast. Ist dessen Friseur noch beschäftigt,
// darf jemand vorrücken, dessen Friseur frei ist, aber nur, wenn sein Termin in spätestens 15 Minuten ist.
function nextUp(list, now) {
  const busy = new Set(list.filter(a => a.status === 'active').map(a => a.staffId));
  const open = list.filter(a => a.status === 'booked');
  if (open[0] && !busy.has(open[0].staffId)) return open[0];
  return open.find(a => !busy.has(a.staffId) && a.start <= now + 15) || open[0] || null;
}

// Jede Aktion im Echtbetrieb lässt sich im Hinweis darunter zurücknehmen. Nichts ist endgültig.
function undoable(fn, msg) {
  const snap = store.snapshot();
  const res = fn();
  toast(typeof msg === 'function' ? msg(res) : msg, { undo: () => store.restore(snap) });
}

function call(a) {
  ui.open = null;
  undoable(() => store.setStatus(a.id, 'active'), `${a.name} ist jetzt dran.`);
}

function confirmVisit(a) {
  const stamp = ui.stamp[a.id] !== false;
  delete ui.stamp[a.id];
  undoable(() => store.setStatus(a.id, 'done', { stamp }), res => (res.voucher ? `Karte voll: ${a.name} hat einen Gutschein bekommen.`
    : res.stamped ? `Bestätigt. Der Stempel ist auf der Karte von ${a.name}.` : 'Besuch bestätigt.'));
}

function noShow(a) {
  ui.open = null;
  undoable(() => store.setStatus(a.id, 'noshow'), `${a.name} als nicht erschienen eingetragen.`);
}

const backToQueue = a => undoable(() => store.setStatus(a.id, 'booked'), `${a.name} steht wieder in der Warteliste.`);
const cancel = a => undoable(() => store.setStatus(a.id, 'cancelled'), 'Termin abgesagt.');

/* ---------- Wie lange noch? Text und Farbstufe für die Warteliste ---------- */

// min: Minuten bis zum geplanten Beginn. Negativ heißt: die Zeit ist schon vorbei.
const span = m => (m < 60 ? `${m} Min.` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} Std.`);

function urgency(min) {
  if (min < -5) return { level: 'late', text: `seit ${span(-min)} überfällig` };
  if (min <= 0) return { level: 'due', text: 'jetzt dran' };
  return { level: min <= 10 ? 'next' : min <= 30 ? 'near' : min <= 60 ? 'soon' : 'far', text: `in ${span(min)}` };
}

/* ---------- Bausteine ---------- */

function stampLine(a, where = 'now') {
  const c = store.customer(a.customerId);
  const T = CONFIG.loyalty.target;
  if (!c) return h('p', { class: 'now__stamp muted' }, 'Kein Kundenkonto, deshalb kein Stempel');
  if (a.free) return h('p', { class: 'now__stamp' }, icon('gift', 18), 'Gutschein eingelöst, dieser Besuch ist gratis');
  return h('label', { class: 'check now__stamp' },
    h('input', { type: 'checkbox', id: `stamp-${where}-${a.id}`, checked: ui.stamp[a.id] !== false, onchange: e => { ui.stamp[a.id] = e.target.checked; } }),
    h('span', null, `Stempel geben, bisher ${c.stamps} von ${T}`));
}

// Ein Gast, der gerade bedient wird
function activeCard(a, now) {
  const p = store.staffById(a.staffId);
  const end = a.start + a.dur;
  return h('article', { class: 'now', style: { viewTransitionName: 'a-' + a.id } },
    h('div', { class: 'now__top' },
      h('h3', { class: 'now__name' }, a.name),
      h('span', { class: 'now__staff' }, avatar(p, 32), p ? `bei ${firstName(p)}` : 'ohne Person')),
    h('p', null, `${a.label}, ${a.dur} Min., geplant für ${D.time(a.start)} Uhr`),
    h('p', { class: 'muted' }, now < end ? `Laut Plan noch etwa ${end - now} Min.` : `Laut Plan seit ${now - end} Min. fertig`),
    stampLine(a),
    h('div', { class: 'now__actions' },
      h('button', { class: 'btn btn--ink', type: 'button', onclick: () => confirmVisit(a) }, icon('check', 20), 'War da, fertig'),
      h('button', { class: 'btn btn--line', type: 'button', onclick: () => noShow(a) }, 'Nicht erschienen'),
      h('button', { class: 'btn btn--line', type: 'button', onclick: () => actionSheet(a) }, 'Mehr')));
}

// Ein wartender Gast als waagerechter Chip. Antippen klappt ihn auf.
function queueChip(a, now, busy) {
  const p = store.staffById(a.staffId);
  const u = urgency(a.start - now);
  const open = ui.open === a.id;
  const sick = !!store.dayPlan(a.staffId, a.date)?.sick;
  const due = u.level === 'due' || u.level === 'late';
  const flag = sick ? h('small', { class: 'is-sick' }, 'krank') : busy.has(a.staffId) ? h('small', null, 'beschäftigt') : null;
  const more = h('div', { class: 'q__more', inert: !open },
    h('div', { class: 'q__inner' }, h('div', { class: 'q__pad' },
      h('p', { class: 'q__detail' }, `${a.label}, ${a.dur} Min.${p ? ', bei ' + p.name : ''}`),
      sick ? h('p', { class: 'q__warn' }, `${firstName(p)} ist heute krank gemeldet. Sag dem Gast Bescheid oder sag den Termin über „Mehr" ab.`) : null,
      h('div', { class: 'q__actions' },
        h('button', { class: 'btn btn--small btn--ink', type: 'button', onclick: () => call(a) }, icon('bell', 16), 'Aufrufen'),
        due ? h('button', { class: 'btn btn--small btn--line', type: 'button', onclick: () => noShow(a) }, 'Nicht erschienen') : null,
        h('button', { class: 'btn btn--small btn--line', type: 'button', onclick: () => actionSheet(a) }, 'Mehr')))));
  const head = h('button', { class: 'q__head', type: 'button', 'aria-expanded': String(open), onclick: () => {
    // Ohne Neuzeichnen umschalten, damit das Aufklappen weich läuft
    const willOpen = ui.open !== a.id;
    document.querySelectorAll('.q.is-open').forEach(x => {
      x.classList.remove('is-open');
      x.querySelector('.q__head').setAttribute('aria-expanded', 'false');
      x.querySelector('.q__more').inert = true;
    });
    ui.open = willOpen ? a.id : null;
    if (willOpen) { el.classList.add('is-open'); head.setAttribute('aria-expanded', 'true'); more.inert = false; }
  } },
    h('span', { class: 'q__when num' }, u.text),
    h('span', { class: 'q__who' }, h('strong', { class: 'q__name' }, a.name), h('span', { class: 'q__time num' }, `${D.time(a.start)} Uhr`)),
    h('span', { class: 'q__staff' }, avatar(p, 26), h('span', null, p ? firstName(p) : 'offen', flag)));
  const el = h('div', { class: `q q--${u.level}` + (open ? ' is-open' : ''), 'data-id': a.id, style: { viewTransitionName: 'a-' + a.id } }, head, more);
  return el;
}

// Alle Möglichkeiten zu einem Termin, je nach Stand
function actionSheet(a) {
  const p = store.staffById(a.staffId);
  const act = (label, fn, cls = 'btn--fog') => h('button', { class: 'btn btn--wide ' + cls, type: 'button', onclick: () => { closeSheet(); fn(); } }, label);
  const open = a.status === 'booked' || a.status === 'active';
  const reached = a.date <= D.today(); // ob jemand da war, lässt sich erst am Tag selbst sagen
  openSheet(h('div', { class: 'form' },
    sheetHead(a.name, `${D.relDay(a.date)} um ${D.time(a.start)} Uhr, ${a.label}${p ? ' bei ' + p.name : ''}`),
    open && reached ? stampLine(a, 'sheet') : null,
    a.status === 'booked' && a.date === D.today() ? act('Aufrufen', () => call(a), 'btn--ink') : null,
    open && reached ? act('War da, Besuch bestätigen', () => confirmVisit(a), a.status === 'active' ? 'btn--ink' : 'btn--fog') : null,
    open && reached ? act('Nicht erschienen', () => noShow(a)) : null,
    a.status === 'active' ? act('Zurück in die Warteliste', () => backToQueue(a)) : null,
    a.status === 'booked' ? act('Termin absagen', () => cancel(a)) : null,
    !open ? act('Wieder öffnen', () => backToQueue(a), 'btn--ink') : null,
    !reached && open ? h('p', { class: 'muted' }, 'Ob der Gast da war, bestätigst du am Tag des Termins.') : null),
  { label: 'Termin von ' + a.name });
}

function closedRow(a) {
  const p = store.staffById(a.staffId);
  const state = a.status === 'done' ? ['war da', 'tag--good'] : ['nicht da', 'tag--bad'];
  return h('div', { class: 'row appt is-closed', style: { viewTransitionName: 'a-' + a.id } },
    h('button', { class: 'appt__main', type: 'button', onclick: () => actionSheet(a), 'aria-label': `${D.time(a.start)} Uhr, ${a.name}, ${a.label}. Möglichkeiten öffnen` },
      h('strong', { class: 'appt__time num' }, D.time(a.start)),
      h('span', { class: 'appt__bar', style: { '--c': p?.color || 'var(--line)' } }),
      h('span', { class: 'row__main' }, h('strong', null, a.name), h('span', { class: 'muted' }, `${a.label}${p ? ' bei ' + p.name : ''}`))),
    h('span', { class: 'tag ' + state[1] }, a.stamped ? icon('scissors', 14) : null, state[0]));
}

// Uhr der Demo stellen
function clockSheet() {
  const draw = () => {
    const step = (label, delta) => h('button', { class: 'btn btn--fog', type: 'button', onclick: () => { store.setDemoTime(store.now() + delta); swapSheet(draw()); } }, label);
    return h('div', { class: 'form' },
      sheetHead('Uhrzeit', 'Demo: Stell die Uhr vor oder zurück und sieh zu, wie die Warteliste die Farben wechselt.'),
      h('p', { class: 'clockbig num' }, D.time(store.now()), h('span', { class: 'muted' }, store.isDemoTime() ? 'Demo-Zeit' : 'echte Uhrzeit')),
      h('div', { class: 'clockbtns' }, step('1 Std. zurück', -60), step('15 Min. zurück', -15), step('15 Min. vor', 15), step('1 Std. vor', 60)),
      h('button', { class: 'btn btn--fog btn--wide', type: 'button', onclick: () => { store.setDemoTime(null); closeSheet(); toast('Es gilt wieder die echte Uhrzeit.'); } }, 'Echte Uhrzeit verwenden'),
      h('button', { class: 'btn btn--ink btn--wide', type: 'button', onclick: () => closeSheet() }, 'Fertig'));
  };
  openSheet(draw(), { label: 'Uhrzeit' });
}

/* ---------- Der eigene Tag als Zeitleiste ---------- */

function staffCalendar(ctx, staff, now) {
  const t = D.today();
  const date = ui.calDate || t;
  const plan = store.dayPlan(staff.id, date);
  const ranges = plan && !plan.sick ? plan.r : [];
  const appts = store.apptsOn(date).filter(a => a.staffId === staff.id);
  const week = D.range(D.weekStart(date), 7);
  const dir = ui.calDir;
  const fresh = ui.calNew;
  ui.calDir = 0;
  ui.calNew = false;
  const show = d => { ui.calDir = d > date ? 1 : -1; ui.calDate = d; ctx.rerender(); };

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

  return h('section', { class: 'card daycal' + (fresh ? ' is-new' : ''), id: 'daycal', style: { '--c': staff.color } },
    h('div', { class: 'card__head card__head--row' },
      h('div', { class: 'whose' }, avatar(staff, 44),
        h('div', null, h('h2', { class: 'h2' }, `Tag von ${firstName(staff)}`),
          h('p', { class: 'muted' }, `${D.longDate(date)}${plan?.sick ? ', krank gemeldet' : ranges.length ? ', ' + ranges.map(D.span).join(' und ') + ' Uhr' : ', frei'}`))),
      h('button', { class: 'iconbtn iconbtn--fog', type: 'button', 'aria-label': 'Kalender schließen', onclick: () => { ui.cal = null; ctx.rerender(); } }, icon('x', 20))),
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

/* ---------- Ansicht ---------- */

export function render(root, ctx) {
  const s = store.get();
  const t = D.today();
  const now = store.now();
  const all = store.apptsOn(t);
  const active = all.filter(a => a.status === 'active');
  const waiting = all.filter(a => a.status === 'booked');
  const closed = all.filter(a => a.status === 'done' || a.status === 'noshow');
  // zuletzt erledigt zuerst, damit ein gerade bestätigter Gast oben landet
  const recent = closed.slice().sort((x, y) => (y.changed || 0) - (x.changed || 0) || y.start - x.start);
  const next = nextUp(all, now);
  const busy = new Set(active.map(a => a.staffId));
  const nextStaff = next && store.staffById(next.staffId);
  const team = s.staff.map(p => ({ p, plan: store.dayPlan(p.id, t) }));
  const inHouse = team.filter(x => x.plan && !x.plan.sick && x.plan.r.length).length;
  const sick = team.filter(x => x.plan?.sick).length;
  const stale = !all.length && s.seededOn !== t;
  if (ui.cal && !store.staffById(ui.cal)) ui.cal = null;
  if (!waiting.some(a => a.id === ui.open)) ui.open = null;
  const calStaff = store.staffById(ui.cal);
  const shown = ui.showAll ? waiting : waiting.slice(0, QUEUE_SHORT);
  const clockText = h('strong', { class: 'num' }, D.time(now));
  const smooth = { smooth: true };

  put(root,
    pageHead('Echtbetrieb', D.longDate(t),
      h('button', { class: 'clock', type: 'button', 'aria-label': `Uhrzeit ${D.time(now)}, ändern`, onclick: clockSheet },
        clockText, store.isDemoTime() ? h('small', null, 'Demo-Zeit') : null)),

    stale ? h('section', { class: 'card' },
      h('p', null, 'Die Beispieldaten stammen von einem früheren Tag, deshalb steht für heute nichts im Plan.'),
      h('button', { class: 'btn btn--ink', type: 'button', onclick: () => store.reset() }, 'Demo für heute neu aufsetzen')) : null,

    h('div', { class: 'live' },
      h('div', { class: 'live__col' },
        h('section', { class: 'card', style: { viewTransitionName: 'sec-queue' } },
          h('div', { class: 'card__head' },
            h('h2', { class: 'h2' }, 'Als Nächstes dran'),
            h('p', { class: 'muted' }, waiting.length ? `${waiting.length} warten. Die Farbe zeigt, wie bald. Antippen für mehr.` : (all.length ? 'Heute wartet niemand mehr.' : 'Für heute ist nichts gebucht.'))),
          next ? h('button', { class: 'btn btn--ink btn--wide queue__next', type: 'button', onclick: () => call(next) },
            h('span', { class: 'queue__bell' }, icon('bell', 20)),
            h('span', { class: 'queue__text' }, h('strong', null, 'Nächsten aufrufen'),
              h('span', null, `${D.time(next.start)} Uhr, ${next.name}${nextStaff ? ' bei ' + firstName(nextStaff) : ''}${busy.has(next.staffId) ? ', noch beschäftigt' : ''}`))) : null,
          waiting.length ? h('div', { class: 'queue' }, shown.map(a => queueChip(a, now, busy))) : null,
          waiting.length > QUEUE_SHORT ? h('button', { class: 'btn btn--small btn--fog', type: 'button', onclick: () => { ui.showAll = !ui.showAll; ctx.rerender(smooth); } },
            ui.showAll ? 'Weniger zeigen' : `Alle ${waiting.length} zeigen`) : null)),

      h('div', { class: 'live__col' },
        h('section', { class: 'card wash nowpanel', style: { viewTransitionName: 'sec-now' } },
          h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, 'Gerade aktiv'),
            h('p', { class: 'nowpanel__sub' }, active.length ? (active.length === 1 ? 'Ein Gast wird gerade bedient.' : `${active.length} Gäste werden gerade bedient.`) : 'Gerade wird niemand bedient.')),
          active.map(a => activeCard(a, now))),

        h('section', { class: 'card', style: { viewTransitionName: 'sec-team' } },
          h('div', { class: 'card__head' },
            h('h2', { class: 'h2' }, `${inHouse} von ${s.staff.length} im Haus`),
            h('p', { class: 'muted' }, (sick ? `${sick} krank gemeldet. ` : '') + 'Tipp auf deinen Namen, um deinen Tag zu sehen.')),
          h('div', { class: 'presence' }, team.map(({ p, plan }) => {
            const here = plan && !plan.sick && plan.r.length;
            const guest = active.find(a => a.staffId === p.id);
            return h('button', {
              class: 'presence__item' + (here ? '' : ' is-off'), type: 'button', 'aria-pressed': String(ui.cal === p.id),
              onclick: () => {
                if (ui.cal === p.id) ui.cal = null;
                else Object.assign(ui, { cal: p.id, calDate: t, calNew: true, calDir: 0 });
                ctx.rerender();
              },
            }, avatar(p, 44), h('strong', null, firstName(p)),
              h('span', { class: plan?.sick ? 'tag tag--bad' : 'muted num' }, plan?.sick ? 'krank' : here ? plan.r.map(D.span).join(', ') : 'frei'),
              here ? h('span', { class: 'presence__state' + (guest ? ' is-busy' : '') }, guest ? `bedient ${guest.name.split(' ')[0]}` : 'gerade frei') : null);
          }))),

        calStaff ? staffCalendar(ctx, calStaff, now) : null,

        closed.length ? h('section', { class: 'card', style: { viewTransitionName: 'sec-done' } },
          h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, 'Erledigt'), h('p', { class: 'muted' }, `${closed.filter(a => a.status === 'done').length} waren da, ${closed.filter(a => a.status === 'noshow').length} nicht erschienen`)),
          h('div', { class: 'rows' }, (ui.allClosed ? recent : recent.slice(0, CLOSED_SHORT)).map(closedRow)),
          closed.length > CLOSED_SHORT ? h('button', { class: 'btn btn--small btn--fog', type: 'button', onclick: () => { ui.allClosed = !ui.allClosed; ctx.rerender(smooth); } },
            ui.allClosed ? 'Weniger zeigen' : `Alle ${closed.length} zeigen`) : null) : null)));

  // Frisch geöffneten Kalender in den Blick holen
  const cal = document.getElementById('daycal');
  if (cal?.classList.contains('is-new')) {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => cal.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }));
  }

  // Die Uhr läuft mit: jede Minute weich neu zeichnen, damit Restzeiten und Farben stimmen.
  // Ist ein Dialog offen, nur die Uhrzeit nachziehen, um nichts unter den Fingern zu verschieben.
  const timer = setInterval(() => {
    if (store.now() === now) return;
    if (document.querySelector('.sheet')) clockText.textContent = D.time(store.now());
    else ctx.rerender(smooth);
  }, 10000);
  return () => clearInterval(timer);
}
