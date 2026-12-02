// Analyse: Buchungen je Stunde, Besetzung je Tag, Auslastung, Umsatz, beliebte Leistungen.

import { CONFIG } from '../config.js';
import * as store from '../store.js';
import * as D from '../dates.js';
import { h, put, avatar, seg, pageHead, plural } from '../ui.js';

const ui = { range: 'woche' };
const COUNTS = new Set(['booked', 'active', 'done']);
const money = n => `${new Intl.NumberFormat('de-DE').format(Math.round(n))} €`;

function period() {
  const t = D.today();
  if (ui.range === 'zurueck') return { from: D.addDays(t, -27), n: 28, label: 'Letzte 4 Wochen' };
  if (ui.range === 'voraus') return { from: t, n: 28, label: 'Nächste 4 Wochen' };
  return { from: D.weekStart(t), n: 7, label: 'Diese Woche' };
}

function collect({ from, n }) {
  const s = store.get();
  const perStaff = new Map(s.staff.map(p => [p.id, { p, planned: 0, booked: 0, sick: 0, count: 0 }]));
  const perHour = new Map();
  const perService = new Map();
  const tot = { count: 0, revenue: 0, noshow: 0, done: 0, planned: 0, booked: 0 };

  const days = D.range(from, n).map(date => {
    const present = [], sick = [];
    for (const p of s.staff) {
      const pl = store.dayPlan(p.id, date);
      if (!pl) continue;
      const row = perStaff.get(p.id);
      if (pl.sick) { sick.push(p.name); row.sick++; }
      else if (pl.r.length) { present.push(p.name); const m = store.minutes(pl.r); row.planned += m; tot.planned += m; }
    }
    let count = 0;
    for (const a of store.apptsOn(date)) {
      if (a.status === 'noshow') { tot.noshow++; continue; }
      if (!COUNTS.has(a.status)) continue;
      count++;
      tot.count++;
      tot.booked += a.dur;
      tot.revenue += a.free ? 0 : a.price;
      if (a.status === 'done') tot.done++;
      const hr = Math.floor(a.start / 60);
      perHour.set(hr, (perHour.get(hr) || 0) + 1);
      perService.set(a.label, (perService.get(a.label) || 0) + 1);
      const row = perStaff.get(a.staffId);
      if (row) { row.booked += a.dur; row.count++; }
    }
    return { date, present, sick, count };
  });

  const open = CONFIG.hours.filter(Boolean);
  const hours = [...perHour.keys()];
  const from0 = [...open.map(r => Math.floor(r[0] / 60)), ...hours];
  const to0 = [...open.map(r => Math.ceil(r[1] / 60) - 1), ...hours];
  const h0 = from0.length ? Math.min(...from0) : 9;
  const h1 = to0.length ? Math.max(...to0) : 18;
  const byHour = Array.from({ length: h1 - h0 + 1 }, (_, i) => ({ hour: h0 + i, count: perHour.get(h0 + i) || 0 }));
  const services = [...perService.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  return { days, byHour, services, staff: [...perStaff.values()], tot };
}

/* ---------- Säulendiagramm mit Ablesezeile ---------- */

function scale(max) {
  if (max <= 5) return { top: Math.max(1, max), ticks: Array.from({ length: Math.max(1, max) + 1 }, (_, i) => i) };
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find(x => max / x <= 4) || 1000;
  const top = Math.ceil(max / step) * step;
  return { top, ticks: Array.from({ length: top / step + 1 }, (_, i) => i * step) };
}

// items: { x: Beschriftung unten, text: Ablesetext, segs: [{ v, cls }] von unten nach oben, mark: hervorheben }
function columns(items, initial) {
  const { top, ticks } = scale(Math.max(0, ...items.map(it => it.segs.reduce((n, sg) => n + sg.v, 0))));
  const read = h('p', { class: 'chart__read', 'aria-live': 'polite' }, initial);
  const cols = items.map(it => {
    const segs = it.segs.filter(sg => sg.v > 0);
    const col = h('button', { class: 'chart__col' + (it.mark ? ' is-mark' : ''), type: 'button', 'aria-label': it.text },
      segs.slice().reverse().map((sg, i) => h('i', { class: 'chart__bar ' + (sg.cls || '') + (i === 0 ? ' is-top' : ''), style: { height: `${sg.v / top * 100}%` } })));
    const show = () => {
      read.textContent = it.text;
      cols.forEach(c => c.classList.toggle('is-active', c === col));
    };
    col.addEventListener('pointerenter', show);
    col.addEventListener('focus', show);
    col.addEventListener('click', show);
    return col;
  });
  return h('div', { class: 'chart' },
    read,
    h('div', { class: 'chart__plot' },
      ticks.map(v => h('span', { class: 'chart__grid', style: { bottom: `${v / top * 100}%` } }, h('span', { class: 'chart__tick num' }, v))),
      cols),
    h('div', { class: 'chart__x', 'aria-hidden': 'true' }, items.map(it => h('span', { class: 'num' }, it.x || ''))));
}

const tableView = (head, rows) => h('details', { class: 'tableview' },
  h('summary', null, 'Als Tabelle zeigen'),
  h('div', { class: 'tableview__scroll' }, h('table', null,
    h('thead', null, h('tr', null, head.map(x => h('th', { scope: 'col' }, x)))),
    h('tbody', null, rows.map(r => h('tr', null, r.map((x, i) => h(i ? 'td' : 'th', i ? { class: 'num' } : { scope: 'row' }, x))))))));

/* ---------- Ansicht ---------- */

export function render(root, ctx) {
  const per = period();
  const { days, byHour, services, staff, tot } = collect(per);
  const t = D.today();
  const util = tot.planned ? Math.round(tot.booked / tot.planned * 100) : 0;
  const seen = tot.done + tot.noshow;
  const peak = byHour.reduce((a, b) => (b.count > a.count ? b : a), byHour[0]);
  const todayRow = days.find(d => d.date === t);
  const dense = days.length > 10;
  const staffText = d => `${D.shortDate(d.date)}: ${d.present.length ? `${d.present.length} im Haus (${d.present.join(', ')})` : 'niemand eingeplant'}${d.sick.length ? `, krank: ${d.sick.join(', ')}` : ''}`;
  const maxSvc = Math.max(1, ...services.map(x => x[1]));

  const tile = (label, value, sub) => h('div', { class: 'card stat' }, h('span', { class: 'muted' }, label), h('strong', { class: 'stat__value' }, value), h('span', { class: 'muted' }, sub));

  put(root, 
    pageHead('Analyse', 'Zahlen aus Dienstplan und Terminen.'),
    h('div', { class: 'toolbar' }, seg(
      [{ value: 'woche', label: 'Woche' }, { value: 'zurueck', label: 'Letzte 4 Wochen' }, { value: 'voraus', label: 'Nächste 4 Wochen' }],
      ui.range, v => { ui.range = v; ctx.rerender(); }, 'Zeitraum')),

    h('div', { class: 'stats' },
      tile('Termine', tot.count, `${D.shortDate(per.from)} bis ${D.shortDate(D.addDays(per.from, per.n - 1))}`),
      tile('Umsatz laut Buchungen', money(tot.revenue), tot.count ? `im Schnitt ${money(tot.revenue / tot.count)} je Termin` : 'noch keine Termine'),
      tile('Auslastung', `${util} %`, `${D.hoursLabel(tot.booked)} gebucht von ${D.hoursLabel(tot.planned)} geplant`),
      tile('Nicht erschienen', tot.noshow, seen ? `${Math.round(tot.noshow / seen * 100)} % der abgeschlossenen Termine` : 'noch nichts abgeschlossen')),

    h('section', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, 'Termine je Stunde'), h('p', { class: 'muted' }, `${per.label}, gezählt nach Beginn des Termins`)),
      columns(byHour.map(x => ({
        x: x.hour, mark: peak.count > 0 && x.hour === peak.hour,
        text: `${x.hour} bis ${x.hour + 1} Uhr: ${plural(x.count, 'Termin', 'Termine')}`,
        segs: [{ v: x.count }],
      })), peak.count ? `Am meisten los ist zwischen ${peak.hour} und ${peak.hour + 1} Uhr: ${plural(peak.count, 'Termin', 'Termine')}.` : 'In diesem Zeitraum gibt es noch keine Termine.'),
      tableView(['Uhrzeit', 'Termine'], byHour.map(x => [`${x.hour} bis ${x.hour + 1} Uhr`, x.count]))),

    h('section', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, 'Besetzung je Tag'), h('p', { class: 'muted' }, 'Wie viele aus dem Team eingeplant sind')),
      h('div', { class: 'legendrow' }, h('span', null, h('i', { class: 'key' }), 'im Haus'), h('span', null, h('i', { class: 'key key--sick' }), 'krank gemeldet')),
      columns(days.map(d => ({
        x: dense ? (D.dow(d.date) === 0 ? `${D.parse(d.date).getDate()}.${D.parse(d.date).getMonth() + 1}.` : '') : D.WD[D.dow(d.date)],
        mark: d.date === t, text: staffText(d),
        segs: [{ v: d.present.length }, { v: d.sick.length, cls: 'chart__bar--sick' }],
      })), todayRow ? `Heute, ${staffText(todayRow)}` : 'Tipp auf eine Säule, um zu sehen, wer da ist.'),
      tableView(['Tag', 'Im Haus', 'Krank', 'Termine'], days.map(d => [D.shortDate(d.date), d.present.length, d.sick.length, d.count]))),

    h('section', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, 'Auslastung im Team'), h('p', { class: 'muted' }, 'Gebuchte Zeit im Verhältnis zur geplanten Arbeitszeit')),
      h('div', { class: 'rows' }, staff.map(({ p, planned, booked, sick, count }) => {
        const pct = planned ? Math.min(100, Math.round(booked / planned * 100)) : 0;
        return h('div', { class: 'row meterrow' }, avatar(p, 40),
          h('div', { class: 'row__main' },
            h('div', { class: 'meterrow__top' }, h('strong', null, p.name), h('strong', { class: 'num' }, planned ? `${pct} %` : 'frei')),
            h('div', { class: 'meter', style: { '--c': p.color }, role: 'img', 'aria-label': `${pct} Prozent ausgelastet` }, h('i', { style: { width: pct + '%' } })),
            h('span', { class: 'muted num' }, `${plural(count, 'Termin', 'Termine')}, ${D.hoursLabel(booked)} von ${D.hoursLabel(planned)}${sick ? `, ${plural(sick, 'Tag', 'Tage')} krank` : ''}`)));
      }))),

    h('section', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, 'Am häufigsten gebucht'), h('p', { class: 'muted' }, per.label)),
      services.length ? h('div', { class: 'rows' }, services.map(([label, count]) => h('div', { class: 'row barrow' },
        h('div', { class: 'row__main' }, h('strong', null, label), h('div', { class: 'hbar' }, h('i', { style: { width: `${count / maxSvc * 100}%` } }))),
        h('strong', { class: 'num' }, count)))) : h('p', { class: 'empty' }, 'In diesem Zeitraum gibt es noch keine Termine.')));
}
