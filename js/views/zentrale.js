// Zentrale: Team anlegen, Schichten verteilen, Arbeitszeiten je Tag im Stundenraster einstellen.

import { CONFIG } from '../config.js';
import * as store from '../store.js';
import * as D from '../dates.js';
import { t, tn, tc } from '../i18n.js';
import { h, put, icon, avatar, seg, calendar, pageHead, openSheet, swapSheet, closeSheet, sheetHead, field, toast } from '../ui.js';
import { redistribute } from '../live.js';

const PS = CONFIG.planStart;
const PE = CONFIG.planEnd;
const Q = 15; // feinste Einheit im Raster, in Minuten

const ui = { staffId: null, y: null, m: null, armed: null, date: null, flash: null };
const WIDE = window.matchMedia('(min-width: 1040px)');

// Zeitspannen <-> Viertelstunden-Raster
function toSlots(ranges) {
  const a = new Uint8Array((PE - PS) / Q);
  for (const [s, e] of ranges) {
    for (let m = Math.max(s, PS); m < Math.min(e, PE); m += Q) a[Math.floor((m - PS) / Q)] = 1;
  }
  return a;
}

function toRanges(slots) {
  const out = [];
  let from = -1;
  for (let i = 0; i <= slots.length; i++) {
    const on = i < slots.length && slots[i];
    if (on && from < 0) from = i;
    if (!on && from >= 0) { out.push([PS + from * Q, PS + i * Q]); from = -1; }
  }
  return out;
}

const parseTime = v => {
  const [hh, mm] = (v || '').split(':').map(Number);
  return Number.isFinite(hh) ? Math.round((hh * 60 + (mm || 0)) / Q) * Q : null;
};
const timeValue = min => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/* ---------- Kalender ---------- */

function dayCell(ctx, staff, d, inMonth) {
  const p = store.dayPlan(staff.id, d);
  const mins = p ? store.minutes(p.r) : 0;
  const cls = ['cal__day', !inMonth && 'is-out', d === D.today() && 'is-today', mins && !p.sick && 'has-plan', p?.sick && 'is-sick', d === ui.date && 'is-sel'];
  const el = h('button', {
    class: cls.filter(Boolean).join(' '), type: 'button', disabled: !inMonth, 'data-date': d, style: { '--c': staff.color },
    'aria-label': `${D.longDate(d)}: ${p?.sick ? t('krank gemeldet') : mins ? D.hoursLabel(mins) : t('frei')}`,
    onclick: () => onDay(ctx, staff, d),
  },
    h('span', { class: 'cal__num' }, D.parse(d).getDate()),
    p?.sick ? h('span', { class: 'cal__tag' }, t('krank')) : mins ? h('span', { class: 'cal__tag num' }, D.hoursLabel(mins)) : null,
    mins && !p.sick ? h('span', { class: 'cal__bar' }, p.r.map(([a, b]) => h('i', {
      style: { left: `${Math.max(0, (a - PS) / (PE - PS)) * 100}%`, width: `${Math.max(4, (Math.min(b, PE) - Math.max(a, PS)) / (PE - PS) * 100)}%` },
    }))) : null);
  if (ui.flash === d) {
    ui.flash = null;
    el.animate?.([{ transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: 180, easing: 'cubic-bezier(.23,1,.32,1)' });
  }
  return el;
}

function onDay(ctx, staff, d) {
  if (ui.armed && store.get().shifts.some(x => x.id === ui.armed)) {
    ui.flash = d;
    store.toggleShift(staff.id, d, ui.armed);
    return;
  }
  ui.date = d;
  if (!WIDE.matches) {
    openSheet(dayEditor(ctx, staff, d, true), { label: t('Arbeitszeit am {tag}', { tag: D.longDate(d) }), onClose: () => { ui.date = null; ctx.rerender(); } });
  }
  ctx.rerender({ smooth: true });
}

// Nur den einen Tag und die Monatssumme erneuern, damit das Raster beim Malen stehen bleibt
function refreshDay(ctx, staff, date) {
  const old = document.querySelector(`.cal__day[data-date="${date}"]`);
  if (old) old.replaceWith(dayCell(ctx, staff, date, !old.classList.contains('is-out')));
  document.getElementById('zen-sum')?.replaceWith(monthSummary(staff));
}

function monthSummary(staff) {
  let mins = 0, days = 0, sick = 0;
  for (const [d, p] of Object.entries(store.get().plan[staff.id] || {})) {
    const dt = D.parse(d);
    if (dt.getFullYear() !== ui.y || dt.getMonth() !== ui.m) continue;
    if (p.sick) sick++;
    else if (p.r.length) { days++; mins += store.minutes(p.r); }
  }
  return h('p', { class: 'note', id: 'zen-sum' },
    t('{person} im {monat}: {stunden} an {tage}', { person: staff.name, monat: D.monthLabel(ui.y, ui.m), stunden: D.hoursLabel(mins), tage: tn(days, '{n} Tag', '{n} Tagen') })
    + (sick ? ', ' + tn(sick, '{n} Krankheitstag', '{n} Krankheitstage') : '') + '.');
}

/* ---------- Stundenraster für einen Tag ---------- */

function dayEditor(ctx, staff, date, inSheet) {
  const box = h('div', { class: 'ed', style: { '--c': staff.color } });

  const build = () => {
    const s = store.get();
    const step = s.ui.step;
    const per = step / Q;
    const plan = store.dayPlan(staff.id, date) || { r: [] };
    const sick = !!plan.sick;
    const until = date === D.today() ? store.now() : date > D.today() ? -1 : Infinity;
    const orphans = store.apptsOn(date).filter(a => a.staffId === staff.id && a.status === 'booked' && a.start + a.dur > until).length;
    const slots = toSlots(plan.r);
    const total = h('strong', { class: 'ed__total num' });
    const detail = h('span', { class: 'muted num' });
    const sum = () => {
      const r = toRanges(slots);
      total.textContent = D.hoursLabel(store.minutes(r));
      detail.textContent = r.length ? r.map(D.span).join(', ') : t('frei');
    };
    const stateOf = q => { let n = 0; for (let i = 0; i < per; i++) n += slots[q + i]; return n === per ? 2 : n ? 1 : 0; };
    const paint = c => {
      const v = stateOf(+c.dataset.q);
      c.classList.toggle('is-on', v === 2);
      c.classList.toggle('is-part', v === 1);
      c.setAttribute('aria-pressed', String(v === 2));
    };
    const save = () => { store.setRanges(staff.id, date, toRanges(slots), true); refreshDay(ctx, staff, date); };
    const change = fn => { fn(); refreshDay(ctx, staff, date); build(); };

    const hoursN = (PE - PS) / 60;
    const half = Math.ceil(hoursN / 2);
    const col = (from, to, title) => h('div', { class: 'hg__col' },
      h('div', { class: 'hg__cap' }, title),
      Array.from({ length: to - from }, (_, k) => {
        const hi = from + k;
        return h('div', { class: 'hg__row' },
          h('span', { class: 'hg__hour num' }, PS / 60 + hi),
          h('div', { class: 'hg__cells' }, Array.from({ length: 60 / step }, (_, ci) => {
            const q = hi * 4 + ci * per;
            const c = h('button', { class: 'hg__cell', type: 'button', 'data-q': q, 'aria-label': D.span([PS + q * Q, PS + q * Q + step]) });
            paint(c);
            return c;
          })));
      }));
    const grid = h('div', { class: 'hg' + (sick ? ' is-sick' : ''), 'data-step': step }, col(0, half, t('Vormittag')), col(half, hoursN, t('Nachmittag')));

    // Antippen schaltet ein Feld um, Ziehen malt mehrere Felder im selben Zustand
    let target = null;
    const apply = c => {
      const q = +c.dataset.q;
      let changed = false;
      for (let i = 0; i < per; i++) if (slots[q + i] !== target) { slots[q + i] = target; changed = true; }
      if (changed) { paint(c); sum(); }
    };
    grid.addEventListener('pointerdown', e => {
      const c = e.target.closest('.hg__cell');
      if (!c || sick || e.button) return;
      e.preventDefault();
      try { grid.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ }
      target = stateOf(+c.dataset.q) === 2 ? 0 : 1;
      apply(c);
    });
    grid.addEventListener('pointermove', e => {
      if (target == null) return;
      const c = document.elementFromPoint(e.clientX, e.clientY)?.closest('.hg__cell');
      if (c && grid.contains(c)) apply(c);
    });
    const end = () => { if (target == null) return; target = null; save(); };
    grid.addEventListener('pointerup', end);
    grid.addEventListener('pointercancel', end);
    grid.addEventListener('click', e => { // Tastatur: Enter oder Leertaste
      const c = e.target.closest('.hg__cell');
      if (e.detail !== 0 || !c || sick) return;
      target = stateOf(+c.dataset.q) === 2 ? 0 : 1;
      apply(c);
      target = null;
      save();
    });

    box.replaceChildren();
    put(box,
      h('div', { class: 'ed__head' },
        avatar(staff, 44),
        h('div', { class: 'row__main' }, h('h2', { class: 'h2' }, D.midDate(date)), h('span', { class: 'muted' }, `${staff.name}${staff.role ? ', ' + tc(staff.role) : ''}`)),
        inSheet ? h('button', { class: 'iconbtn iconbtn--fog', type: 'button', 'aria-label': t('Schließen'), onclick: () => closeSheet() }, icon('x', 20)) : null),
      h('div', { class: 'ed__tools' },
        seg([{ value: 60, label: t('1 h') }, { value: 30, label: t('30 min') }, { value: 15, label: t('15 min') }], step, v => { store.setStep(v); build(); }, t('Raster')),
        h('button', { class: 'chip chip--sick', type: 'button', 'aria-pressed': String(sick), onclick: () => change(() => {
          store.setSick(staff.id, date, !sick, true);
          const hit = store.apptsOn(date).filter(a => a.staffId === staff.id && a.status === 'booked').length;
          toast(sick ? t('{person} ist wieder eingeplant.', { person: staff.name })
            : t('{person} ist krank gemeldet und an diesem Tag nicht buchbar.', { person: staff.name }) + (hit ? ' ' + tn(hit, '{n} gebuchter Termin ist betroffen.', '{n} gebuchte Termine sind betroffen.') : ''));
        }) }, sick ? t('Wieder gesund') : t('Krank melden'))),
      sick ? h('p', { class: 'ed__sick' }, t('Krank gemeldet. Die geplanten Zeiten bleiben gespeichert und gelten wieder, sobald du die Krankmeldung aufhebst.')) : null,
      sick && orphans ? h('button', { class: 'btn btn--ink btn--wide', type: 'button', onclick: () => { redistribute(staff, date); refreshDay(ctx, staff, date); build(); } },
        tn(orphans, '{n} Termin an Kollegen verteilen', '{n} Termine an Kollegen verteilen')) : null,
      h('div', { class: 'chips chips--scroll' },
        s.shifts.map(sh => h('button', { class: 'chip chip--small', type: 'button', disabled: sick, onclick: () => change(() => store.setRanges(staff.id, date, [[sh.start, sh.end]], true)) },
          `${tc(sh.name)} ${D.time(sh.start)}–${D.time(sh.end)}`)),
        h('button', { class: 'chip chip--small', type: 'button', disabled: sick, onclick: () => change(() => store.setRanges(staff.id, date, [], true)) }, t('Leeren'))),
      grid,
      h('div', { class: 'ed__foot' },
        h('div', { class: 'row__main' }, total, detail),
        inSheet ? h('button', { class: 'btn btn--ink', type: 'button', onclick: () => closeSheet() }, t('Fertig')) : null));
    sum();
  };

  build();
  return box;
}

/* ---------- Dialoge ---------- */

function staffSheet(ctx, person) {
  const s = store.get();
  const name = h('input', { type: 'text', id: 'st-name', value: person?.name || '', placeholder: t('Vorname'), required: true, autocomplete: 'off' });
  const role = h('input', { type: 'text', id: 'st-role', value: person?.role || '', placeholder: t('z. B. Friseurin'), autocomplete: 'off' });
  const pin = h('input', { type: 'text', id: 'st-pin', value: person?.pin || String(Math.floor(1000 + Math.random() * 9000)), inputmode: 'numeric', maxlength: '4', autocomplete: 'off' });
  const pinErr = h('p', { class: 'field__error', role: 'alert', hidden: true }, t('Die PIN braucht genau vier Ziffern.'));
  let color = person?.color || CONFIG.staffColors.find(c => !s.staff.some(p => p.color === c)) || CONFIG.staffColors[s.staff.length % CONFIG.staffColors.length];
  const swatches = h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': t('Farbe im Plan') },
    CONFIG.staffColors.map((c, i) => h('button', {
      class: 'swatch', type: 'button', role: 'radio', 'aria-checked': String(c === color), 'aria-label': t('Farbe {n}', { n: i + 1 }), style: { '--c': c },
      onclick: e => { color = c; swatches.querySelectorAll('.swatch').forEach(b => b.setAttribute('aria-checked', String(b === e.currentTarget))); },
    })));
  const openAppts = person ? s.appts.filter(a => a.staffId === person.id && a.status === 'booked' && a.date >= D.today()).length : 0;
  openSheet(h('form', { class: 'form', onsubmit: e => {
    e.preventDefault();
    const n = name.value.trim();
    if (!n) return;
    if (!/^[0-9]{4}$/.test(pin.value.trim())) { pinErr.hidden = false; pin.focus(); return; }
    ui.staffId = store.saveStaff({ id: person?.id, name: n, role: role.value.trim(), color, pin: pin.value.trim() });
    closeSheet();
    ctx.rerender({ smooth: true });
    toast(person ? t('Gespeichert.') : t('{person} ist im Team. Jetzt Tage und Zeiten eintragen.', { person: n }));
  } },
    sheetHead(person ? t('{name} bearbeiten', { name: person.name }) : t('Person hinzufügen'), t('Kunden sehen beim Buchen nur den Vornamen.')),
    field(t('Vorname'), name),
    field(t('Rolle'), role),
    field(t('PIN für „Mein Platz"'), pin, t('Vier Ziffern. Damit meldet sich die Person einmal an ihrem Gerät an.')),
    pinErr,
    h('div', { class: 'field' }, h('span', { class: 'field__label' }, t('Farbe im Plan')), swatches),
    h('button', { class: 'btn btn--ink btn--wide', type: 'submit' }, person ? t('Speichern') : t('Person anlegen')),
    person ? h('button', { class: 'btn btn--wide btn--danger', type: 'button', onclick: () => {
      const snap = store.snapshot();
      store.removeStaff(person.id);
      closeSheet();
      toast(t('{person} ist nicht mehr im Team.', { person: person.name }) + (openAppts ? ' ' + tn(openAppts, '{n} offener Termin hat jetzt keine Person.', '{n} offene Termine haben jetzt keine Person.') : ''), { undo: () => store.restore(snap) });
    } }, t('Aus dem Team entfernen')) : null), { label: t('Person') });
}

// Eine Woche als Vorlage für die nächsten Wochen nehmen: spart das Antippen Tag für Tag
function repeatSheet(staff, monday) {
  let weeks = 4;
  let all = false;
  const draw = () => h('div', { class: 'form' },
    sheetHead(t('Woche wiederholen'), t('Die Woche vom {von} bis {bis} dient als Vorlage.', { von: D.shortDate(monday), bis: D.shortDate(D.addDays(monday, 6)) })),
    h('div', { class: 'field' }, h('span', { class: 'field__label' }, t('Für wie viele Wochen?')),
      seg([2, 4, 8, 12].map(n => ({ value: n, label: String(n) })), weeks, v => { weeks = v; swapSheet(draw()); }, t('Anzahl Wochen'))),
    h('label', { class: 'check' },
      h('input', { type: 'checkbox', id: 'repeat-all', checked: all, onchange: e => { all = e.target.checked; swapSheet(draw()); } }),
      h('span', null, t('Für das ganze Team, nicht nur für {person}', { person: staff.name }))),
    h('p', { class: 'muted' }, t('Ersetzt die Arbeitszeiten bis {datum}. Krankmeldungen bleiben stehen.', { datum: D.fullDate(D.addDays(monday, 7 * weeks + 6)) })),
    h('button', { class: 'btn btn--ink btn--wide', type: 'button', onclick: () => {
      const snap = store.snapshot();
      store.copyWeek(all ? store.get().staff.map(p => p.id) : [staff.id], monday, weeks);
      closeSheet();
      toast(all ? t('Für {n} Wochen übernommen, ganzes Team.', { n: weeks }) : t('Für {n} Wochen übernommen.', { n: weeks }), { undo: () => store.restore(snap) });
    } }, t('Für {n} Wochen übernehmen', { n: weeks })));
  openSheet(draw(), { label: t('Woche wiederholen') });
}

function shiftSheet(ctx) {
  const name = h('input', { type: 'text', id: 'sh-name', placeholder: t('z. B. Mittelschicht'), required: true, autocomplete: 'off' });
  const from = h('input', { type: 'time', id: 'sh-from', value: '10:00', step: '900', required: true });
  const to = h('input', { type: 'time', id: 'sh-to', value: '16:00', step: '900', required: true });
  const err = h('p', { class: 'field__error', role: 'alert', hidden: true });
  openSheet(h('form', { class: 'form', onsubmit: e => {
    e.preventDefault();
    const a = parseTime(from.value), b = parseTime(to.value);
    if (a == null || b == null || b <= a) { err.textContent = t('Das Ende muss nach dem Beginn liegen.'); err.hidden = false; return; }
    if (a < PS || b > PE) { err.textContent = t('Der Plan reicht von {von} bis {bis} Uhr.', { von: D.time(PS), bis: D.time(PE) }); err.hidden = false; return; }
    ui.armed = store.saveShift({ name: name.value.trim() || t('Schicht'), start: a, end: b });
    closeSheet();
    ctx.rerender();
    toast(t('Schicht angelegt. Tipp jetzt die Tage im Kalender an.'));
  } },
    sheetHead(t('Neue Schicht'), t('Ein Zeitraum, den du danach beliebig vielen Tagen zuweist.')),
    field(t('Name'), name),
    h('div', { class: 'field-row' }, field(t('Von'), from), field(t('Bis'), to)),
    err,
    h('button', { class: 'btn btn--ink btn--wide', type: 'submit' }, t('Schicht anlegen'))), { label: t('Neue Schicht') });
}

/* ---------- Ansicht ---------- */

export function render(root, ctx) {
  const s = store.get();
  const today = D.today();
  const wide = WIDE.matches;
  if (ui.y == null) { const d = D.parse(today); ui.y = d.getFullYear(); ui.m = d.getMonth(); }
  // Auswahl nicht überschreiben, wenn die Person oder Schicht fehlt: Nach „Rückgängig" ist sie wieder da und wieder ausgewählt.
  const staff = store.staffById(ui.staffId) || s.staff[0] || null;
  if (wide && !ui.date) ui.date = today;
  if (!wide && !document.querySelector('.sheet')) ui.date = null;
  const armed = s.shifts.find(x => x.id === ui.armed);
  const shownToday = D.parse(today).getFullYear() === ui.y && D.parse(today).getMonth() === ui.m;
  const repeatFrom = D.weekStart(ui.date || (shownToday ? today : D.iso(new Date(ui.y, ui.m, 1, 12))));
  const set = patch => { Object.assign(ui, patch); ctx.rerender({ smooth: true }); };

  put(root, pageHead(t('Zentrale'), t('Wer arbeitet wann. Kunden können nur buchen, wenn hier jemand eingetragen ist.')));

  const team = h('div', { class: 'team' },
    s.staff.map(p => h('button', { class: 'staffchip', type: 'button', 'aria-pressed': String(p.id === staff?.id), onclick: () => set({ staffId: p.id }) },
      avatar(p, 48), h('span', { class: 'staffchip__text' }, h('strong', null, p.name), h('span', { class: 'muted' }, tc(p.role))))),
    h('button', { class: 'staffchip staffchip--add', type: 'button', onclick: () => staffSheet(ctx, null) },
      h('span', { class: 'avatar avatar--add', style: { width: '48px', height: '48px' } }, icon('plus', 22)), h('span', { class: 'staffchip__text' }, h('strong', null, t('Neu')))));

  if (!staff) {
    put(root, team, h('p', { class: 'empty card' }, t('Noch niemand im Team. Leg die erste Person an.')));
    return;
  }

  const shifts = h('section', { class: 'card' },
    h('div', { class: 'card__head card__head--row' },
      h('div', null, h('h2', { class: 'h2' }, t('Schichten')), h('p', { class: 'muted' }, t('Schicht antippen, dann im Kalender die Tage antippen.'))),
      h('button', { class: 'iconbtn iconbtn--fog', type: 'button', 'aria-label': t('Neue Schicht'), onclick: () => shiftSheet(ctx) }, icon('plus', 20))),
    h('div', { class: 'chips' }, s.shifts.map(sh => h('button', {
      class: 'chip', type: 'button', 'aria-pressed': String(sh.id === ui.armed), onclick: () => set({ armed: sh.id === ui.armed ? null : sh.id }),
    }, h('strong', null, tc(sh.name)), h('span', { class: 'num' }, `${D.time(sh.start)}–${D.time(sh.end)}`)))),
    armed ? h('div', { class: 'armed', style: { '--c': staff.color } },
      h('i', { class: 'armed__dot' }),
      h('p', null, t('„{schicht}" ist aktiv. Tipp die Tage an, an denen {person} sie übernimmt. Nochmal tippen nimmt sie wieder weg.', { schicht: tc(armed.name), person: staff.name })),
      h('div', { class: 'armed__actions' },
        h('button', { class: 'link', type: 'button', onclick: () => {
          const snap = store.snapshot();
          store.removeShift(armed.id);
          toast(t('Schicht gelöscht. Bereits eingetragene Tage bleiben.'), { undo: () => store.restore(snap) });
        } }, t('Schicht löschen')),
        h('button', { class: 'btn btn--small btn--ink', type: 'button', onclick: () => set({ armed: null }) }, t('Fertig')))) : null);

  const cal = h('section', { class: 'card' + (armed ? ' is-armed' : '') },
    h('div', { class: 'card__head card__head--row' },
      h('div', { class: 'whose' }, avatar(staff, 36), h('div', null, h('h2', { class: 'h2' }, t('Plan von {person}', { person: staff.name })), h('p', { class: 'muted' }, armed ? t('Tage antippen, um die Schicht zu setzen') : t('Tag antippen, um die Stunden einzustellen')))),
      h('button', { class: 'iconbtn iconbtn--fog', type: 'button', 'aria-label': t('{name} bearbeiten', { name: staff.name }), onclick: () => staffSheet(ctx, staff) }, icon('pencil', 18))),
    calendar({
      year: ui.y, month: ui.m,
      onNav: delta => { const n = D.shiftMonth(ui.y, ui.m, delta); set({ y: n.y, m: n.m }); },
      cell: (d, inMonth) => dayCell(ctx, staff, d, inMonth),
    }),
    monthSummary(staff),
    h('button', { class: 'btn btn--fog btn--wide', type: 'button', onclick: () => repeatSheet(staff, repeatFrom) }, icon('repeat', 18), t('Woche ab {tag} wiederholen', { tag: D.shortDate(repeatFrom) })));

  put(root, h('div', { class: 'zen' },
    team,
    h('div', { class: 'zen__main' }, shifts, cal),
    wide ? h('aside', { class: 'card zen__side' }, dayEditor(ctx, staff, ui.date, false)) : null),
    h('button', { class: 'btn btn--fog reset', type: 'button', onclick: () => {
      const snap = store.snapshot();
      store.reset();
      toast(t('Die Demo ist wieder im Ausgangszustand.'), { undo: () => store.restore(snap) });
    } }, t('Demo zurücksetzen')));

  const onResize = () => { closeSheet(true); ctx.rerender(); };
  WIDE.addEventListener('change', onResize);
  return () => WIDE.removeEventListener('change', onResize);
}
