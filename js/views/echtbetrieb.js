// Echtbetrieb: oben eine Spalte je Person im Team. Darin steht, wer gerade im Stuhl sitzt (mit „Fertig") und wer als Nächstes kommt.
// Wer schon da ist, rückt direkt unter den aktiven Gast und leuchtet grün. Darunter alle späteren Termine, Erledigtes und die Uhr.

import * as store from '../store.js';
import * as D from '../dates.js';
import { t, tn, tc } from '../i18n.js';
import { h, put, icon, avatar, pageHead, toast, openSheet, swapSheet, closeSheet, sheetHead } from '../ui.js';
import { firstName, queueOf, phase, stampInfo, finishButton, activeOptions, waitOptions, actionSheet, arrivalSheet, dayTimeline, redistribute, span } from '../live.js';

// open: aufgeklappter Balken (Termin-ID). cal: Person, deren Tag unten offen ist.
const ui = { open: null, showAll: false, allClosed: false, cal: null };
const cal = { date: null, dir: 0, fresh: false };

const LATER_SHORT = 6;   // so viele spätere Termine ohne „Alle zeigen"
const CLOSED_SHORT = 5;  // so viele erledigte Termine ohne „Alle zeigen"

/* ---------- Aufklappen ohne Neuzeichnen, damit es weich läuft ---------- */

function toggle(el, id) {
  const willOpen = ui.open !== id;
  document.querySelectorAll('.q.is-open').forEach(x => {
    x.classList.remove('is-open');
    x.querySelector('.q__head')?.setAttribute('aria-expanded', 'false');
    const m = x.querySelector('.q__more');
    if (m) m.inert = true;
  });
  ui.open = willOpen ? id : null;
  if (willOpen) {
    el.classList.add('is-open');
    el.querySelector('.q__head').setAttribute('aria-expanded', 'true');
    el.querySelector('.q__more').inert = false;
  }
}

const pick = id => { ui.open = id || null; };

// Hülle für einen Balken: Kopf zum Antippen, darunter klappt der Rest auf
function bar(a, cls, headKids, moreKids, extra) {
  const open = ui.open === a.id;
  const el = h('div', { class: `q ${cls}` + (open ? ' is-open' : ''), 'data-id': a.id, style: { viewTransitionName: 'a-' + a.id } },
    h('button', { class: 'q__head', type: 'button', 'aria-expanded': String(open), onclick: () => toggle(el, a.id) }, headKids),
    extra,
    h('div', { class: 'q__more', inert: !open }, h('div', { class: 'q__inner' }, h('div', { class: 'q__pad' }, moreKids))));
  return el;
}

/* ---------- Balken in der Spalte einer Person ---------- */

// Gast im Stuhl: „Fertig" steht immer da. Antippen zeigt den Rest.
function activeBar(a, now) {
  const end = a.start + a.dur;
  const rest = now < end ? t('noch etwa {zeit}', { zeit: span(end - now) }) : t('{zeit} über der Zeit', { zeit: span(now - end) });
  return bar(a, 'now',
    [h('span', { class: 'bar__label' }, icon('scissors', 15), t('In Bearbeitung')),
      h('strong', { class: 'q__name' }, a.name),
      h('span', { class: 'bar__line num' }, `${tc(a.label)}, ${rest}`)],
    [stampInfo(a), activeOptions(a, now, pick)],
    h('div', { class: 'now__go' }, finishButton(a, now)));
}

// Nächster Gast: grün, wenn er schon da ist, sonst Farbe nach Restzeit
function nextBar(a, now, sick) {
  const u = phase(a, now);
  return bar(a, `q--${u.level} bar--next`,
    [h('span', { class: 'bar__label' }, a.here ? icon('check', 15) : icon('clock', 15), a.here ? t('Ist da, als Nächstes') : t('Als Nächstes')),
      h('strong', { class: 'q__name' }, a.name),
      h('span', { class: 'bar__line num' }, t('{zeit} Uhr, {leistung}', { zeit: D.time(a.start), leistung: tc(a.label) })),
      h('span', { class: 'q__when bar__when' }, u.text)],
    [sick ? h('p', { class: 'q__warn' }, t('{person} ist heute krank gemeldet. Gib den Termin weiter oder sag ihn ab.', { person: firstName(store.staffById(a.staffId)) })) : null,
      waitOptions(a, pick)]);
}

/* ---------- Spalte einer Person ---------- */

// Tag einer Person unter den Spalten öffnen oder wieder schließen
function openCal(ctx, p, t0) {
  if (ui.cal === p.id) ui.cal = null;
  else { ui.cal = p.id; Object.assign(cal, { date: t0, fresh: true, dir: 0 }); }
  ctx.rerender();
}

// Was über der Spalte steht: belegt, frei, Gast wartet, noch nicht da, Feierabend, krank
function laneState(plan, cur, next, now) {
  if (plan?.sick) return { cls: 'bad', text: t('Krank gemeldet') };
  if (cur) return { cls: 'busy', text: t('In Bearbeitung') };
  if (next?.here) return { cls: 'here', text: t('Gast ist da') };
  if (next && next.start <= now) return { cls: 'due', text: t('Gast ist dran') };
  const r = plan?.r || [];
  if (!r.length) return { cls: 'off', text: t('Heute nicht eingeplant') };
  if (r.some(([a, b]) => now >= a && now < b)) return { cls: 'free', text: t('Frei') };
  const later = r.find(([a]) => a > now);
  if (later) return { cls: 'off', text: now < r[0][0] ? t('Ab {zeit} Uhr da', { zeit: D.time(later[0]) }) : t('Pause bis {zeit} Uhr', { zeit: D.time(later[0]) }) };
  return { cls: 'off', text: t('Feierabend') };
}

function lane(ctx, l, now, t0) {
  const { p, plan, cur, queue } = l;
  const next = queue[0];
  const st = laneState(plan, cur[0], next, now);
  const more = queue.length - (next ? 1 : 0);
  return h('section', { class: 'lane lane--' + st.cls, style: { '--c': p.color, viewTransitionName: 'lane-' + p.id } },
    h('div', { class: 'lane__head' },
      h('button', { class: 'lane__who', type: 'button', 'aria-pressed': String(ui.cal === p.id), 'aria-label': t('Tag von {person} zeigen', { person: firstName(p) }), onclick: () => openCal(ctx, p, t0) }, avatar(p, 38), h('span', { class: 'lane__name' }, h('strong', null, firstName(p)),
        h('span', { class: 'muted num' }, plan?.sick ? t('heute krank') : plan?.r.length ? plan.r.map(D.span).join(', ') : t('heute frei')))),
      h('span', { class: 'lane__state' }, st.text)),
    plan?.sick && queue.length ? h('button', { class: 'btn btn--small btn--ink lane__fix', type: 'button', onclick: () => redistribute(p, t0) },
      tn(queue.length, '{n} Termin an Kollegen verteilen', '{n} Termine an Kollegen verteilen')) : null,
    cur.map(a => activeBar(a, now)),
    next ? nextBar(next, now, plan?.sick) : null,
    !cur.length && !next ? h('p', { class: 'lane__empty' }, plan?.r.length && !plan.sick ? t('Heute keine Termine mehr') : t('Keine Termine')) : null,
    more > 0 ? h('p', { class: 'lane__more muted' }, tn(more, 'Danach noch {n} Termin', 'Danach noch {n} Termine')) : null);
}

/* ---------- Spätere Termine als Chips ---------- */

function laterChip(a, now) {
  const p = store.staffById(a.staffId);
  const u = phase(a, now);
  const sick = !!store.dayPlan(a.staffId, a.date)?.sick;
  const from = a.movedFrom && store.staffById(a.movedFrom);
  const flag = sick ? h('small', { class: 'is-sick' }, t('krank')) : from ? h('small', null, t('statt {person}', { person: firstName(from) })) : null;
  return bar(a, `q--${u.level}`,
    [h('span', { class: 'q__when num' }, u.text),
      h('span', { class: 'q__who' }, h('strong', { class: 'q__name' }, a.name), h('span', { class: 'q__time num' }, t('{zeit} Uhr', { zeit: D.time(a.start) }))),
      h('span', { class: 'q__staff' }, avatar(p, 26), h('span', null, p ? firstName(p) : t('offen'), flag))],
    [h('p', { class: 'q__detail' }, p ? t('{leistung}, {n} Min., bei {person}', { leistung: tc(a.label), n: a.dur, person: p.name }) : t('{leistung}, {n} Min.', { leistung: tc(a.label), n: a.dur })),
      waitOptions(a, pick)]);
}

function closedRow(a) {
  const p = store.staffById(a.staffId);
  const state = a.status === 'done' ? [t('war da'), 'tag--good'] : [t('nicht da'), 'tag--bad'];
  const line = (p ? t('{leistung} bei {person}', { leistung: tc(a.label), person: p.name }) : tc(a.label)) + (a.auto ? ', ' + t('von selbst bestätigt') : '');
  return h('div', { class: 'row appt is-closed', style: { viewTransitionName: 'a-' + a.id } },
    h('button', { class: 'appt__main', type: 'button', onclick: () => actionSheet(a), 'aria-label': t('{zeit} Uhr, {name}, {leistung}. Möglichkeiten öffnen', { zeit: D.time(a.start), name: a.name, leistung: tc(a.label) }) },
      h('strong', { class: 'appt__time num' }, D.time(a.start)),
      h('span', { class: 'appt__bar', style: { '--c': p?.color || 'var(--line)' } }),
      h('span', { class: 'row__main' }, h('strong', null, a.name), h('span', { class: 'muted' }, line))),
    h('span', { class: 'tag ' + state[1] }, a.stamped ? icon('scissors', 14) : null, state[0]));
}

// Uhr der Demo stellen
function clockSheet() {
  const draw = () => {
    const step = (label, delta) => h('button', { class: 'btn btn--fog', type: 'button', onclick: () => { store.setDemoTime(store.now() + delta); swapSheet(draw()); } }, label);
    return h('div', { class: 'form' },
      sheetHead(t('Uhrzeit'), t('Demo: Stell die Uhr vor oder zurück und sieh zu, wie sich die Farben ändern.')),
      h('p', { class: 'clockbig num' }, D.time(store.now()), h('span', { class: 'muted' }, store.isDemoTime() ? t('Demo-Zeit') : t('echte Uhrzeit'))),
      h('div', { class: 'clockbtns' }, step(t('1 Std. zurück'), -60), step(t('15 Min. zurück'), -15), step(t('15 Min. vor'), 15), step(t('1 Std. vor'), 60)),
      h('button', { class: 'btn btn--fog btn--wide', type: 'button', onclick: () => { store.setDemoTime(null); closeSheet(); toast(t('Es gilt wieder die echte Uhrzeit.')); } }, t('Echte Uhrzeit verwenden')),
      h('button', { class: 'btn btn--ink btn--wide', type: 'button', onclick: () => closeSheet() }, t('Fertig')));
  };
  openSheet(draw(), { label: t('Uhrzeit') });
}

/* ---------- Ansicht ---------- */

export function render(root, ctx) {
  const s = store.get();
  const t0 = D.today();
  const now = store.now();
  const auto = store.setting('autoConfirm') !== false;
  const all = store.apptsOn(t0);
  const waiting = all.filter(a => a.status === 'booked');
  const closed = all.filter(a => a.status === 'done' || a.status === 'noshow');
  // zuletzt erledigt zuerst, damit ein gerade bestätigter Gast oben landet
  const recent = closed.slice().sort((x, y) => (y.changed || 0) - (x.changed || 0) || y.start - x.start);

  // Eine Spalte je Person, die heute eingeplant ist oder heute noch Gäste hat
  const lanes = s.staff.map(p => ({
    p, plan: store.dayPlan(p.id, t0),
    cur: all.filter(a => a.staffId === p.id && a.status === 'active'),
    queue: queueOf(p.id, all),
  })).filter(l => (l.plan && (l.plan.sick || l.plan.r.length)) || l.cur.length || l.queue.length);
  const off = s.staff.filter(p => !lanes.some(l => l.p.id === p.id));
  const shownNext = new Set(lanes.map(l => l.queue[0]?.id).filter(Boolean));
  // Später: alle Wartenden, die nicht schon als Nächste in einer Spalte stehen (auch Termine ohne Person)
  const later = waiting.filter(a => !shownNext.has(a.id));
  const busyN = lanes.filter(l => l.cur.length).length;
  const freeN = lanes.filter(l => !l.cur.length && laneState(l.plan, null, l.queue[0], now).cls === 'free').length;
  const hereN = waiting.filter(a => a.here).length;
  const stale = !all.length && s.seededOn !== t0;

  if (ui.cal && !store.staffById(ui.cal)) ui.cal = null;
  if (ui.open && !all.some(a => a.id === ui.open && (a.status === 'booked' || a.status === 'active'))) ui.open = null;
  const calStaff = store.staffById(ui.cal);
  const clockText = h('strong', { class: 'num' }, D.time(now));
  const smooth = { smooth: true };
  const summary = [
    busyN ? tn(busyN, '{n} in Bearbeitung', '{n} in Bearbeitung') : null,
    freeN ? tn(freeN, '{n} frei', '{n} frei') : null,
    hereN ? tn(hereN, '{n} Gast wartet im Laden', '{n} Gäste warten im Laden') : null,
  ].filter(Boolean).join(', ');

  put(root,
    pageHead(t('Echtbetrieb'), D.longDate(t0),
      h('button', { class: 'clock', type: 'button', 'aria-label': t('Uhrzeit {zeit}, ändern', { zeit: D.time(now) }), onclick: clockSheet },
        clockText, store.isDemoTime() ? h('small', null, t('Demo-Zeit')) : null)),

    stale ? h('section', { class: 'card' },
      h('p', null, t('Die Beispieldaten stammen von einem früheren Tag, deshalb steht für heute nichts im Plan.')),
      h('button', { class: 'btn btn--ink', type: 'button', onclick: () => store.reset() }, t('Demo für heute neu aufsetzen'))) : null,

    h('section', { class: 'card wash nowpanel', style: { viewTransitionName: 'sec-now' } },
      h('div', { class: 'nowpanel__head' },
        h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, t('Im Salon')),
          h('p', { class: 'nowpanel__sub' }, summary || t('Gerade wird niemand bedient.'))),
        h('button', { class: 'btn btn--here btn--small arrive__open', type: 'button', onclick: arrivalSheet, disabled: !waiting.some(a => !a.here) },
          icon('check', 18), t('Gast ist da'))),
      lanes.length ? h('div', { class: 'lanes' }, lanes.map(l => lane(ctx, l, now, t0)))
        : h('p', { class: 'empty' }, t('Heute ist niemand eingeplant.')),
      off.length ? h('div', { class: 'lanes__off' }, h('span', { class: 'muted' }, t('Heute frei:')),
        off.map(p => h('button', { class: 'offchip', type: 'button', 'aria-pressed': String(ui.cal === p.id), 'aria-label': t('Tag von {person} zeigen', { person: firstName(p) }), onclick: () => openCal(ctx, p, t0) },
          avatar(p, 24), firstName(p)))) : null),

    calStaff ? dayTimeline(ctx, calStaff, now, cal, { id: 'daycal', onClose: () => { ui.cal = null; ctx.rerender(); } }) : null,

    h('div', { class: 'live' },
      h('div', { class: 'live__col' },
        h('section', { class: 'card', style: { viewTransitionName: 'sec-queue' } },
          h('div', { class: 'card__head' },
            h('h2', { class: 'h2' }, t('Später heute')),
            h('p', { class: 'muted' }, later.length
              ? tn(later.length, '{n} weiterer Termin. Antippen für alle Möglichkeiten.', '{n} weitere Termine. Antippen für alle Möglichkeiten.')
              : waiting.length ? t('Alle Wartenden stehen oben bei ihrer Person.') : all.length ? t('Heute wartet niemand mehr.') : t('Für heute ist nichts gebucht.'))),
          later.length ? h('div', { class: 'queue' }, (ui.showAll ? later : later.slice(0, LATER_SHORT)).map(a => laterChip(a, now))) : null,
          later.length > LATER_SHORT ? h('button', { class: 'btn btn--small btn--fog', type: 'button', onclick: () => { ui.showAll = !ui.showAll; ctx.rerender(smooth); } },
            ui.showAll ? t('Weniger zeigen') : t('Alle {n} zeigen', { n: later.length })) : null)),

      h('div', { class: 'live__col' },
        closed.length ? h('section', { class: 'card', style: { viewTransitionName: 'sec-done' } },
          h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, t('Erledigt')),
            h('p', { class: 'muted' }, t('{da} waren da, {weg} nicht erschienen', { da: closed.filter(a => a.status === 'done').length, weg: closed.filter(a => a.status === 'noshow').length }))),
          h('div', { class: 'rows' }, (ui.allClosed ? recent : recent.slice(0, CLOSED_SHORT)).map(closedRow)),
          closed.length > CLOSED_SHORT ? h('button', { class: 'btn btn--small btn--fog', type: 'button', onclick: () => { ui.allClosed = !ui.allClosed; ctx.rerender(smooth); } },
            ui.allClosed ? t('Weniger zeigen') : t('Alle {n} zeigen', { n: closed.length })) : null) : null,

        h('section', { class: 'card' },
          h('label', { class: 'switch' },
            h('span', { class: 'row__main' },
              h('strong', null, t('Nach dem Termin von selbst bestätigen')),
              h('span', { class: 'muted' }, t('Ist ein Termin vorbei, gilt der Gast als da gewesen und bekommt seinen Stempel. Getippt wird nur noch, wenn jemand nicht kommt.'))),
            h('input', { type: 'checkbox', role: 'switch', id: 'auto-confirm', checked: auto, onchange: e => {
              store.setSetting('autoConfirm', e.target.checked);
              const n = e.target.checked ? store.autoConfirm() : 0;
              toast(e.target.checked
                ? (n ? tn(n, 'Eingeschaltet. {n} vergangener Termin wurde gleich bestätigt.', 'Eingeschaltet. {n} vergangene Termine wurden gleich bestätigt.') : t('Eingeschaltet.'))
                : t('Ausgeschaltet. Besuche bestätigst du jetzt selbst.'));
            } }))))));

  // Frisch geöffneten Tag in den Blick holen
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
