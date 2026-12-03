// Echtbetrieb: wer kommt als Nächstes, wer ist gerade dran, wer ist im Haus.
// Darunter der eigene Tag je Person als Zeitleiste, mit Tageswechsel.

import * as store from '../store.js';
import * as D from '../dates.js';
import { h, put, icon, avatar, pageHead, toast, openSheet, swapSheet, closeSheet, sheetHead, plural } from '../ui.js';
import { firstName, call, noShow, cancel, confirmVisit, nextUp, urgency, stampInfo, nowActions, actionSheet, dayTimeline, walkInSheet, redistribute } from '../live.js';

// open: aufgeklappter Chip. cal: Person, deren Kalender offen ist.
const ui = { open: null, showAll: false, allClosed: false, cal: null };
const cal = { date: null, dir: 0, fresh: false };

const QUEUE_SHORT = 6;   // so viele Chips ohne „Alle zeigen"
const CLOSED_SHORT = 5;  // so viele erledigte Termine ohne „Alle zeigen"

/* ---------- Bausteine ---------- */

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
    stampInfo(a),
    nowActions(a, now));
}

// Ein wartender Gast als waagerechter Chip. Antippen klappt ihn auf.
function queueChip(a, now, busy) {
  const p = store.staffById(a.staffId);
  const u = urgency(a.start - now);
  const open = ui.open === a.id;
  const sick = !!store.dayPlan(a.staffId, a.date)?.sick;
  const from = a.movedFrom && store.staffById(a.movedFrom);
  const flag = sick ? h('small', { class: 'is-sick' }, 'krank') : from ? h('small', null, `statt ${firstName(from)}`) : busy.has(a.staffId) ? h('small', null, 'beschäftigt') : null;
  const more = h('div', { class: 'q__more', inert: !open },
    h('div', { class: 'q__inner' }, h('div', { class: 'q__pad' },
      h('p', { class: 'q__detail' }, `${a.label}, ${a.dur} Min.${p ? ', bei ' + p.name : ''}`),
      sick ? h('p', { class: 'q__warn' }, `${firstName(p)} ist heute krank gemeldet. Sag dem Gast Bescheid oder sag den Termin ab.`) : null,
      h('div', { class: 'q__actions' },
        h('button', { class: 'btn btn--small btn--ink q__main', type: 'button', onclick: () => { ui.open = null; call(a); } }, icon('scissors', 16), 'Kümmern'),
        h('button', { class: 'btn btn--small btn--line', type: 'button', onclick: () => { ui.open = null; confirmVisit(a); } }, 'War da, erledigt'),
        h('button', { class: 'btn btn--small btn--line', type: 'button', onclick: () => { ui.open = null; noShow(a); } }, 'Nicht erschienen'),
        h('button', { class: 'btn btn--small btn--line', type: 'button', onclick: () => { ui.open = null; cancel(a); } }, 'Absagen')))));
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

function closedRow(a) {
  const p = store.staffById(a.staffId);
  const state = a.status === 'done' ? ['war da', 'tag--good'] : ['nicht da', 'tag--bad'];
  return h('div', { class: 'row appt is-closed', style: { viewTransitionName: 'a-' + a.id } },
    h('button', { class: 'appt__main', type: 'button', onclick: () => actionSheet(a), 'aria-label': `${D.time(a.start)} Uhr, ${a.name}, ${a.label}. Möglichkeiten öffnen` },
      h('strong', { class: 'appt__time num' }, D.time(a.start)),
      h('span', { class: 'appt__bar', style: { '--c': p?.color || 'var(--line)' } }),
      h('span', { class: 'row__main' }, h('strong', null, a.name),
        h('span', { class: 'muted' }, `${a.label}${p ? ' bei ' + p.name : ''}${a.auto ? ', von selbst bestätigt' : ''}`))),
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

/* ---------- Ansicht ---------- */

export function render(root, ctx) {
  const s = store.get();
  const t = D.today();
  const now = store.now();
  const auto = store.setting('autoConfirm') !== false;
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
  // Wer krank ist und heute noch Gäste hat: einmal antippen, und die Kollegen übernehmen
  const sickLoad = team.filter(x => x.plan?.sick).map(x => ({ p: x.p, n: waiting.filter(a => a.staffId === x.p.id).length })).filter(x => x.n);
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
        h('section', { class: 'card wash nowpanel', style: { viewTransitionName: 'sec-now' } },
          h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, 'Gerade aktiv'),
            h('p', { class: 'nowpanel__sub' }, active.length ? (active.length === 1 ? 'Ein Gast wird gerade bedient.' : `${active.length} Gäste werden gerade bedient.`) : 'Gerade wird niemand bedient.')),
          active.map(a => activeCard(a, now)),
          h('div', { class: 'nowpanel__actions' },
            next ? h('button', { class: 'btn btn--ink btn--wide queue__next', type: 'button', onclick: () => call(next) },
              h('span', { class: 'queue__bell' }, icon('bell', 20)),
              h('span', { class: 'queue__text' }, h('strong', null, 'Nächsten aufrufen'),
                h('span', null, `${D.time(next.start)} Uhr, ${next.name}${nextStaff ? ' bei ' + firstName(nextStaff) : ''}`))) : null,
            h('button', { class: 'btn btn--paper btn--wide', type: 'button', onclick: () => walkInSheet() }, icon('plus', 20), 'Laufkunde'))),

        sickLoad.map(({ p, n }) => h('section', { class: 'card banner' },
          h('p', null, h('strong', null, `${firstName(p)} ist krank gemeldet`), ` und hat heute noch ${plural(n, 'Termin', 'Termine')}.`),
          h('button', { class: 'btn btn--ink', type: 'button', onclick: () => redistribute(p, t) }, 'An Kollegen verteilen'))),

        h('section', { class: 'card', style: { viewTransitionName: 'sec-queue' } },
          h('div', { class: 'card__head' },
            h('h2', { class: 'h2' }, 'Als Nächstes dran'),
            h('p', { class: 'muted' }, waiting.length
              ? `${waiting.length} warten. ${auto ? 'Nach dem Termin bestätigt sich jeder Besuch von selbst.' : 'Die Farbe zeigt, wie bald. Antippen für mehr.'}`
              : (all.length ? 'Heute wartet niemand mehr.' : 'Für heute ist nichts gebucht.'))),
          waiting.length ? h('div', { class: 'queue' }, shown.map(a => queueChip(a, now, busy))) : null,
          waiting.length > QUEUE_SHORT ? h('button', { class: 'btn btn--small btn--fog', type: 'button', onclick: () => { ui.showAll = !ui.showAll; ctx.rerender(smooth); } },
            ui.showAll ? 'Weniger zeigen' : `Alle ${waiting.length} zeigen`) : null)),

      h('div', { class: 'live__col' },
        h('section', { class: 'card', style: { viewTransitionName: 'sec-team' } },
          h('div', { class: 'card__head' },
            h('h2', { class: 'h2' }, `${inHouse} von ${s.staff.length} im Haus`),
            h('p', { class: 'muted' }, (sick ? `${sick} krank gemeldet. ` : '') + 'Tipp auf einen Namen, um den Tag zu sehen.')),
          h('div', { class: 'presence' }, team.map(({ p, plan }) => {
            const here = plan && !plan.sick && plan.r.length;
            const guest = active.find(a => a.staffId === p.id);
            return h('button', {
              class: 'presence__item' + (here ? '' : ' is-off'), type: 'button', 'aria-pressed': String(ui.cal === p.id),
              onclick: () => {
                if (ui.cal === p.id) ui.cal = null;
                else { ui.cal = p.id; Object.assign(cal, { date: t, fresh: true, dir: 0 }); }
                ctx.rerender();
              },
            }, avatar(p, 44), h('strong', null, firstName(p)),
              h('span', { class: plan?.sick ? 'tag tag--bad' : 'muted num' }, plan?.sick ? 'krank' : here ? plan.r.map(D.span).join(', ') : 'frei'),
              here ? h('span', { class: 'presence__state' + (guest ? ' is-busy' : '') }, guest ? `bedient ${guest.name.split(' ')[0]}` : 'gerade frei') : null);
          }))),

        calStaff ? dayTimeline(ctx, calStaff, now, cal, { id: 'daycal', onClose: () => { ui.cal = null; ctx.rerender(); } }) : null,

        closed.length ? h('section', { class: 'card', style: { viewTransitionName: 'sec-done' } },
          h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, 'Erledigt'), h('p', { class: 'muted' }, `${closed.filter(a => a.status === 'done').length} waren da, ${closed.filter(a => a.status === 'noshow').length} nicht erschienen`)),
          h('div', { class: 'rows' }, (ui.allClosed ? recent : recent.slice(0, CLOSED_SHORT)).map(closedRow)),
          closed.length > CLOSED_SHORT ? h('button', { class: 'btn btn--small btn--fog', type: 'button', onclick: () => { ui.allClosed = !ui.allClosed; ctx.rerender(smooth); } },
            ui.allClosed ? 'Weniger zeigen' : `Alle ${closed.length} zeigen`) : null) : null,

        h('section', { class: 'card' },
          h('label', { class: 'switch' },
            h('span', { class: 'row__main' },
              h('strong', null, 'Nach dem Termin von selbst bestätigen'),
              h('span', { class: 'muted' }, 'Ist ein Termin vorbei, gilt der Gast als da gewesen und bekommt seinen Stempel. Getippt wird nur noch, wenn jemand nicht kommt.')),
            h('input', { type: 'checkbox', role: 'switch', id: 'auto-confirm', checked: auto, onchange: e => {
              store.setSetting('autoConfirm', e.target.checked);
              const n = e.target.checked ? store.autoConfirm() : 0;
              toast(e.target.checked ? (n ? `Eingeschaltet. ${n === 1 ? 'Ein vergangener Termin wurde' : n + ' vergangene Termine wurden'} gleich bestätigt.` : 'Eingeschaltet.') : 'Ausgeschaltet. Besuche bestätigst du jetzt selbst.');
            } }))))));

  // Frisch geöffneten Kalender in den Blick holen
  const box = document.getElementById('daycal');
  if (box?.classList.contains('is-new')) {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => box.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }));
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
