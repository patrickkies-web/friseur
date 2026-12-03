// Zustand der Demo. Alles liegt im Browser (localStorage), es gibt noch keinen Server.
// Wer später ein Backend anschließt, ersetzt load() und save() und lässt den Rest stehen.

import { CONFIG } from './config.js';
import * as D from './dates.js';

const KEY = 'friseur-demo-v3';
const OCCUPIED = new Set(['booked', 'active', 'done']);

let state = null;
let index = null; // Termine nach Tag, wird bei jeder Änderung verworfen
const subs = new Set();

export const uid = () => Math.random().toString(36).slice(2, 9);

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (!s || s.v !== 3) return null;
    // Stand von früher: feste Demo-Zeit in eine mitlaufende Uhr umrechnen
    if (!('demoOffset' in s)) { s.demoOffset = s.demoTime != null ? s.demoTime - D.nowMin() : null; delete s.demoTime; }
    s.settings = { autoConfirm: true, ...(s.settings || {}) };
    s.staff.forEach((p, i) => { if (!p.pin) p.pin = String((i % 9) + 1).repeat(4); });
    return s;
  } catch { return null; }
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ohne Speicher läuft die Demo im Arbeitsspeicher */ }
}

// Fingerabdruck der Startwerte aus js/config.js. Ändert sich die Datei, werden die Beispieldaten neu aufgesetzt,
// damit eine Änderung an Team, Leistungen oder Zeiten auch im eigenen Browser sofort sichtbar ist.
function configSig() {
  const text = JSON.stringify([CONFIG.team, CONFIG.shifts, CONFIG.services, CONFIG.categories, CONFIG.hours, CONFIG.loyalty]);
  let x = 0;
  for (let i = 0; i < text.length; i++) x = (Math.imul(x, 31) + text.charCodeAt(i)) | 0;
  return String(x);
}

export function init() {
  const sig = configSig();
  const loaded = load();
  state = loaded && loaded.sig === sig ? loaded : seed();
  state.sig = sig;
  index = null;
  confirmDue();
  save();
}
export const get = () => state;
export function subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }

/* ---------- Andere Fenster auf demselben Gerät ---------- */

// Ändert ein anderes Fenster etwas (z. B. „Mein Platz" am selben Tablet), übernimmt dieses Fenster den Stand sofort
// und meldet, was sich an Terminen geändert hat. Zwischen verschiedenen Geräten braucht das einen Server.
const remoteSubs = new Set();
export function onRemote(fn) { remoteSubs.add(fn); return () => remoteSubs.delete(fn); }

window.addEventListener('storage', e => {
  if (e.key !== KEY || !e.newValue || !state) return;
  let next;
  try { next = JSON.parse(e.newValue); } catch { return; }
  const before = new Map(state.appts.map(a => [a.id, a]));
  // Was von selbst bestätigt wurde, ist keine Meldung wert. Ankommen zählt als Änderung, auch wenn der Stand gleich bleibt.
  const changes = next.appts.filter(a => {
    const b = before.get(a.id);
    return !a.auto && (!b || b.status !== a.status || !!b.here !== !!a.here);
  }).map(a => {
    const b = before.get(a.id);
    return { a, from: b?.status || null, arrived: !!a.here && !b?.here && a.status === 'booked', left: !a.here && !!b?.here && a.status === 'booked' };
  });
  state = next;
  index = null;
  subs.forEach(fn => fn());
  if (changes.length) remoteSubs.forEach(fn => fn(changes));
});

// silent: speichern, aber die Ansicht nicht neu zeichnen (für das Malen im Stundenraster)
let batching = 0;
export function commit(silent) {
  index = null;
  if (batching) return;
  save();
  if (!silent) subs.forEach(fn => fn());
}

// Mehrere Änderungen gehen als eine einzige durch: einmal speichern, einmal neu zeichnen.
export function batch(fn) {
  batching++;
  try { return fn(); } finally { if (--batching === 0) commit(); }
}

export function reset() { state = seed(); state.sig = configSig(); confirmDue(); commit(); }

/* ---------- Uhrzeit ---------- */

// Die Demo hat eine eigene Uhr, damit der Echtbetrieb zu jeder Tageszeit etwas zeigt.
// Sie startet kurz nach dem laufenden Termin und läuft dann im Minutentakt mit.
// Gespeichert ist nur der Abstand zur echten Uhr. Am nächsten Tag gilt wieder die echte Zeit.
export const isDemoTime = () => state.demoOffset != null && state.demoDay === D.today();
export const now = () => (isDemoTime() ? Math.max(0, Math.min(23 * 60 + 59, D.nowMin() + state.demoOffset)) : D.nowMin());

export function setDemoTime(min) {
  state.demoOffset = min == null ? null : Math.max(0, Math.min(23 * 60 + 59, min)) - D.nowMin();
  state.demoDay = D.today();
  confirmDue();
  commit();
}

/* ---------- Rückgängig ---------- */

// Vor jeder Aktion, die man zurücknehmen können soll, einen Schnappschuss nehmen.
export const snapshot = () => JSON.stringify(state);
export function restore(snap) { state = JSON.parse(snap); commit(); }

/* ---------- Lesen ---------- */

export const service = id => state.services.find(x => x.id === id) || null;
export const category = id => state.categories.find(x => x.id === id) || null;
export const staffById = id => state.staff.find(x => x.id === id) || null;
export const customer = id => state.customers.find(x => x.id === id) || null;
export const me = () => customer(state.me);
export const dayPlan = (staffId, date) => state.plan[staffId]?.[date] || null;
export const minutes = r => r.reduce((n, [a, b]) => n + (b - a), 0);

export function isPresent(staffId, date) {
  const p = dayPlan(staffId, date);
  return !!p && !p.sick && p.r.length > 0;
}

function byDate(date) {
  if (!index) {
    index = new Map();
    for (const a of state.appts) {
      if (!index.has(a.date)) index.set(a.date, []);
      index.get(a.date).push(a);
    }
  }
  return index.get(date) || [];
}

export function apptsOn(date) {
  return byDate(date).filter(a => a.status !== 'cancelled').sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
}

// Freie Startzeiten eines Tages. staffId leer heißt: egal, wer frei ist.
// Bei „egal" bekommt jede Uhrzeit die Person, die an dem Tag bisher am wenigsten Termine hat
// (bei Gleichstand: weniger gebuchte Minuten, dann die Reihenfolge im Team). So verteilen sich
// die Buchungen von selbst gleichmäßig, und jede neue Buchung verschiebt die Verteilung für die nächste.
// ignoreId: ein Termin, der gerade verschoben wird, blockiert seine eigene alte Zeit nicht.
export function freeSlots(date, dur, staffId, ignoreId) {
  const t = D.today();
  if (date < t) return [];
  const step = CONFIG.slotStep;
  const earliest = date === t ? now() + 15 : 0;
  const best = new Map(); // Startzeit -> { staffId, load }
  const dayAppts = byDate(date).filter(a => OCCUPIED.has(a.status) && a.id !== ignoreId);
  for (const s of state.staff) {
    if (staffId && s.id !== staffId) continue;
    const p = dayPlan(s.id, date);
    if (!p || p.sick) continue;
    const busy = dayAppts.filter(a => a.staffId === s.id);
    const load = busy.length * 100000 + busy.reduce((n, a) => n + a.dur, 0);
    for (const [rs, re] of p.r) {
      for (let st = Math.ceil(rs / step) * step; st + dur <= re; st += step) {
        if (st < earliest) continue;
        if (busy.some(a => st < a.start + a.dur && st + dur > a.start)) continue;
        const cur = best.get(st);
        if (!cur || load < cur.load) best.set(st, { staffId: s.id, load });
      }
    }
  }
  return [...best.entries()].sort((a, b) => a[0] - b[0]).map(([start, x]) => ({ date, start, staffId: x.staffId }));
}

// Die nächsten freien Termine ab heute
export function nextFree(dur, staffId, count = 1, horizon = 42, ignoreId) {
  const out = [];
  const t = D.today();
  for (let i = 0; i < horizon && out.length < count; i++) {
    for (const s of freeSlots(D.addDays(t, i), dur, staffId, ignoreId)) {
      out.push(s);
      if (out.length >= count) break;
    }
  }
  return out;
}

// Besuchsrhythmus eines Kunden aus den bestätigten Terminen
export function rhythm(customerId) {
  const t = D.today();
  const mine = state.appts.filter(a => a.customerId === customerId);
  const visits = mine.filter(a => a.status === 'done').sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  const upcoming = mine.filter(a => (a.status === 'booked' || a.status === 'active') && a.date >= t)
    .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start)[0] || null;
  const gaps = [];
  for (let i = 1; i < visits.length; i++) {
    const g = D.diffDays(visits[i - 1].date, visits[i].date);
    if (g > 0) gaps.push(g);
  }
  // Median der letzten fünf Abstände: ein Ausreißer (Urlaub, Krankheit) verschiebt ihn kaum
  const recent = gaps.slice(-5).sort((a, b) => a - b);
  const mid = recent.length >> 1;
  const typical = !recent.length ? null : recent.length % 2 ? recent[mid] : Math.round((recent[mid - 1] + recent[mid]) / 2);
  const last = visits.length ? visits[visits.length - 1].date : null;
  const due = typical && last ? D.addDays(last, typical) : null;
  const dueIn = due ? D.diffDays(t, due) : null;
  let status = 'neu';
  if (upcoming) status = 'gebucht';
  else if (typical != null) status = dueIn < -Math.max(5, Math.round(typical * 0.25)) ? 'ueberfaellig' : dueIn <= 7 ? 'faellig' : 'ok';
  return { visits, gaps, typical, last, due, dueIn, upcoming, status };
}

/* ---------- Team, Schichten, Dienstplan ---------- */

export function saveStaff({ id, name, role, color, pin }) {
  const s = id && staffById(id);
  if (s) Object.assign(s, { name, role, color, pin });
  else {
    id = 's' + uid();
    state.staff.push({ id, name, role, color, pin });
    state.plan[id] = {};
  }
  commit();
  return id;
}

export function removeStaff(id) {
  state.staff = state.staff.filter(s => s.id !== id);
  delete state.plan[id];
  commit();
}

export function saveShift({ name, start, end }) {
  const sh = { id: 'sh' + uid(), name, start, end };
  state.shifts.push(sh);
  commit();
  return sh.id;
}

export function removeShift(id) {
  state.shifts = state.shifts.filter(s => s.id !== id);
  commit();
}

export function setRanges(staffId, date, ranges, silent) {
  const plan = state.plan[staffId] || (state.plan[staffId] = {});
  const cur = plan[date];
  if (!ranges.length && !cur?.sick) delete plan[date];
  else plan[date] = { ...(cur || {}), r: ranges };
  commit(silent);
}

export function setSick(staffId, date, sick, silent) {
  const plan = state.plan[staffId] || (state.plan[staffId] = {});
  const cur = plan[date] || { r: [] };
  if (sick) plan[date] = { ...cur, sick: true };
  else if (cur.r.length) plan[date] = { r: cur.r };
  else delete plan[date];
  commit(silent);
}

// Schicht auf einen Tag setzen. Liegt genau diese Schicht schon dort, wird der Tag wieder frei.
export function toggleShift(staffId, date, shiftId) {
  const sh = state.shifts.find(x => x.id === shiftId);
  if (!sh) return;
  const cur = dayPlan(staffId, date);
  const same = cur && cur.r.length === 1 && cur.r[0][0] === sh.start && cur.r[0][1] === sh.end;
  setRanges(staffId, date, same ? [] : [[sh.start, sh.end]]);
}

// Die Arbeitszeiten einer Woche (ab Montag) auf die folgenden Wochen übertragen.
// Krankmeldungen in den Zielwochen bleiben stehen, eine Krankmeldung in der Vorlage wird nicht mitkopiert.
export function copyWeek(staffIds, monday, weeks) {
  for (const id of staffIds) {
    const plan = state.plan[id] || (state.plan[id] = {});
    for (let d = 0; d < 7; d++) {
      const ranges = plan[D.addDays(monday, d)]?.r || [];
      for (let w = 1; w <= weeks; w++) {
        const day = D.addDays(monday, d + 7 * w);
        const cur = plan[day];
        if (ranges.length) plan[day] = { ...(cur || {}), r: ranges.map(r => [...r]) };
        else if (cur?.sick) plan[day] = { ...cur, r: [] };
        else delete plan[day];
      }
    }
  }
  commit();
}

export function setStep(step) { state.ui.step = step; commit(true); }

/* ---------- Angebot ---------- */

export function saveCategory({ id, name, desc }) {
  const c = id && category(id);
  if (c) Object.assign(c, { name, desc });
  else { id = 'k' + uid(); state.categories.push({ id, name, desc }); }
  commit();
  return id;
}

export function removeCategory(id) {
  state.categories = state.categories.filter(c => c.id !== id);
  state.services = state.services.filter(s => s.cat !== id);
  commit();
}

export function saveService(data) {
  const s = data.id && service(data.id);
  if (s) Object.assign(s, data);
  else state.services.push({ ...data, id: 'l' + uid() });
  commit();
}

export function removeService(id) {
  state.services = state.services.filter(s => s.id !== id);
  commit();
}

/* ---------- Kundenkonto ---------- */

export function register({ name, contact }) {
  const c = { id: 'c' + uid(), name: name || 'Gast', contact: contact || '', stamps: 0, vouchers: 0, since: D.today() };
  state.customers.push(c);
  state.me = c.id;
  commit();
  return c;
}

export function loginAs(id) { state.me = id; commit(); }
export function logout() { state.me = null; commit(); }

/* ---------- Termine ---------- */

export function book({ date, start, serviceId, staffId, name, useVoucher, ignoreId }) {
  const svc = service(serviceId);
  if (!svc) return null;
  if (!freeSlots(date, svc.dur, staffId, ignoreId).some(s => s.start === start)) return null;
  const c = me();
  const a = {
    id: 'a' + uid(), date, start, dur: svc.dur, serviceId, label: svc.name, price: svc.price,
    staffId, name: c ? c.name : (name || 'Gast'), customerId: c ? c.id : null, status: 'booked',
  };
  if (c && useVoucher && c.vouchers > 0 && svc.reward) { c.vouchers--; a.free = true; }
  state.appts.push(a);
  commit();
  return a;
}

// Status ändern. Beim Bestätigen (done) bekommt ein registrierter Kunde einen Stempel,
// außer stamp ist false. Wird ein bestätigter Termin wieder geöffnet, geht der Stempel zurück.
export function setStatus(id, status, opts) {
  const a = state.appts.find(x => x.id === id);
  if (!a || a.status === status) return { stamped: false, voucher: false };
  const result = apply(a, status, opts);
  delete a.auto; // von Hand gesetzt
  commit();
  return result;
}

function apply(a, status, { stamp = true } = {}) {
  const c = customer(a.customerId);
  const T = CONFIG.loyalty.target;
  const lost = s => s === 'noshow' || s === 'cancelled';
  const result = { stamped: false, voucher: false };
  if (c) {
    if (a.status === 'done' && a.stamped) {
      if (a.gaveVoucher) { c.vouchers = Math.max(0, c.vouchers - 1); c.stamps += T; }
      c.stamps = Math.max(0, c.stamps - 1);
      a.stamped = a.gaveVoucher = false;
    }
    if (status === 'done' && stamp && !a.free) {
      c.stamps++;
      a.stamped = result.stamped = true;
      if (c.stamps >= T) { c.stamps -= T; c.vouchers++; a.gaveVoucher = result.voucher = true; }
    }
    // Gutschein zurückgeben, wenn ein Gratis-Termin ausfällt
    if (a.free && lost(status) && !lost(a.status)) c.vouchers++;
    if (a.free && !lost(status) && lost(a.status)) { if (c.vouchers > 0) c.vouchers--; else a.free = false; }
  }
  // Wer im Stuhl sitzt, ist da. Wer nicht kommt oder absagt, ist nicht da. Wer aus dem Stuhl zurück in die Warteliste geht, bleibt da.
  if (status === 'active') a.here = a.here ?? now();
  else if (lost(status) || (status === 'booked' && a.status !== 'active')) delete a.here;
  a.status = status;
  a.changed = Date.now();
  return result;
}

/* ---------- Ankommen ---------- */

// Ein Gast mit Termin betritt den Laden: Jemand im Team tippt seinen Namen an (oder er selbst in seiner Karte).
// Der Termin bleibt in der Warteliste, rückt aber bei seiner Person nach vorn und wird grün.
export function markHere(id, on = true) {
  const a = state.appts.find(x => x.id === id);
  if (!a || a.status !== 'booked' || a.date !== D.today() || !!a.here === on) return false;
  if (on) a.here = now(); else delete a.here;
  a.changed = Date.now();
  commit();
  return true;
}

// Hat jemand jetzt sofort Zeit für einen Termin dieser Länge? Er muss gerade Schicht haben,
// darf niemanden im Stuhl haben und keinen anderen Termin, der in diese Zeit fällt.
export function freeNow(staffId, dur, ignoreId) {
  const t = D.today();
  const m = now();
  const p = dayPlan(staffId, t);
  if (!p || p.sick || !p.r.some(([rs, re]) => rs <= m && m < re)) return false;
  return !byDate(t).some(b => b.staffId === staffId && b.id !== ignoreId
    && (b.status === 'active' || (b.status === 'booked' && (b.here || (b.start < m + dur && b.start + b.dur > m)))));
}

// Eine Kollegin, ein Kollege übernimmt einen Gast, der schon da ist, und fängt gleich an.
export function takeOver(id, staffId) {
  const a = state.appts.find(x => x.id === id);
  if (!a || a.status !== 'booked' || a.staffId === staffId) return false;
  a.movedFrom = a.staffId;
  a.staffId = staffId;
  // Der Termin findet jetzt statt: Im Plan der Kollegin steht er ab sofort, bei der alten Person wird die Zeit frei.
  a.start = now();
  apply(a, 'active');
  commit();
  return true;
}

/* ---------- Krank: Termine an Kollegen geben ---------- */

// Jeder offene Termin geht an jemanden, der zur selben Zeit da ist und frei hat (wer weniger Gäste hat, zuerst).
// Was bei niemandem passt, bleibt liegen und wird gemeldet.
export function reassign(date, fromId) {
  const m = date === D.today() ? now() : -1;
  const day = byDate(date);
  const todo = day.filter(a => a.staffId === fromId && a.status === 'booked' && a.start + a.dur > m).sort((x, y) => x.start - y.start);
  let moved = 0, stuck = 0;
  for (const a of todo) {
    const free = state.staff.map((s, i) => ({ s, i })).filter(({ s }) => {
      if (s.id === fromId) return false;
      const p = dayPlan(s.id, date);
      if (!p || p.sick || !p.r.some(([rs, re]) => rs <= a.start && a.start + a.dur <= re)) return false;
      return !day.some(b => b.staffId === s.id && OCCUPIED.has(b.status) && a.start < b.start + b.dur && a.start + a.dur > b.start);
    }).map(x => ({ ...x, load: day.filter(b => b.staffId === x.s.id && OCCUPIED.has(b.status)).length }))
      .sort((x, y) => x.load - y.load || x.i - y.i);
    if (free.length) { a.movedFrom = fromId; a.staffId = free[0].s.id; moved++; } else stuck++;
  }
  if (moved) commit();
  return { moved, stuck };
}

/* ---------- Erscheinen als Standard ---------- */

export const setting = key => state.settings?.[key];
export function setSetting(key, value) { state.settings = { ...state.settings, [key]: value }; commit(); }

// Ist ein Termin vorbei, gilt er als erschienen, mit Stempel. Getippt wird nur noch, wenn jemand nicht kommt.
// Ausnahme: Wer als „ist da“ markiert ist und noch wartet, bleibt offen, bis jemand sich um ihn kümmert.
// Wartende Termine nach ihrem geplanten Ende, laufende 30 Minuten danach (falls es länger dauert), frühere Tage ganz.
function confirmDue() {
  if (state.settings?.autoConfirm === false) return 0;
  const t = D.today();
  const m = now();
  let n = 0;
  for (const a of state.appts) {
    if ((a.status !== 'booked' && a.status !== 'active') || a.date > t) continue;
    if (a.date === t && a.start + a.dur + (a.status === 'active' ? 30 : 0) > m) continue;
    // Wer im Laden sitzt und noch wartet, war nicht schon da: Das entscheidet das Team, nicht die Uhr.
    if (a.date === t && a.status === 'booked' && a.here) continue;
    apply(a, 'done', { stamp: true });
    a.auto = true;
    n++;
  }
  return n;
}

export function autoConfirm({ silent } = {}) {
  const n = confirmDue();
  if (n) commit(silent);
  return n;
}

/* ---------- Beispieldaten ---------- */

function mulberry32(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function seed() {
  const rnd = mulberry32(11);
  const pick = arr => arr[Math.floor(rnd() * arr.length)];
  const t = D.today();
  const C = CONFIG.staffColors;
  const services = CONFIG.services.map(s => ({ ...s }));
  const categories = CONFIG.categories.map(c => ({ ...c }));
  const svc = id => services.find(s => s.id === id);

  // Team und Schichten kommen aus js/config.js
  const shifts = CONFIG.shifts.map((x, i) => ({ id: 'sh' + (i + 1), name: x.name, start: x.start, end: x.end }));
  const staff = CONFIG.team.map((m, i) => ({ id: 's' + (i + 1), name: m.name, role: m.role || '', color: C[i % C.length], pin: m.pin || String((i % 9) + 1).repeat(4) }));
  // Wochenmuster je Person, Montag zuerst
  const week = Object.fromEntries(staff.map((p, i) => [p.id, Array.from({ length: 7 }, (_, d) => shifts.find(x => x.name === CONFIG.team[i].week?.[d])?.id || null)]));
  const sid = id => (staff.some(p => p.id === id) ? id : staff[0].id); // falls das Team kleiner ist als die Beispieldaten
  const shiftOn = (sid, date) => shifts.find(x => x.id === week[sid][D.dow(date)]) || null;

  const plan = {};
  for (const s of staff) {
    plan[s.id] = {};
    for (let i = -42; i <= 70; i++) {
      const d = D.addDays(t, i);
      const sh = shiftOn(s.id, d);
      if (sh) plan[s.id][d] = { r: [[sh.start, sh.end]] };
    }
  }
  // Damit der Echtbetrieb an jedem Wochentag etwas zeigt, ist heute immer Betrieb.
  if (staff.filter(s => plan[s.id][t]).length < 3) staff.slice(0, 3).forEach(s => { plan[s.id][t] = { r: [[540, 1080]] }; });
  const markSick = (who, from, dir) => {
    if (!plan[who]) return;
    for (let i = from; Math.abs(i) < 30; i += dir) {
      const p = plan[who][D.addDays(t, i)];
      if (p) { p.sick = true; return; }
    }
  };
  markSick('s4', 1, 1);
  markSick('s2', -6, -1);
  markSick('s3', -15, -1);

  const appts = [];
  let n = 0;
  const add = (date, start, s, staffId, name, customerId, status) => {
    const a = { id: 'a' + (++n), date, start, dur: s.dur, serviceId: s.id, label: s.name, price: s.price, staffId, name, customerId, status };
    appts.push(a);
    return a;
  };

  // Laufkundschaft: sechs Wochen zurück bis zwei Wochen voraus. Vormittags und nach Feierabend ist mehr los.
  const walkins = ['Romy K.', 'Emre D.', 'Marie F.', 'Jannik P.', 'Aylin C.', 'Felix G.', 'Lea B.', 'David O.', 'Elif T.', 'Moritz S.', 'Hanna W.', 'Kerem A.', 'Jule R.', 'Timo N.',
    'Selin M.', 'Theo V.', 'Mia H.', 'Deniz K.', 'Laura E.', 'Noah B.', 'Zeynep A.', 'Finn L.', 'Carla S.', 'Malik J.', 'Ida P.', 'Leon T.', 'Esra G.', 'Oskar F.', 'Lina D.', 'Tarek H.', 'Greta N.', 'Milan R.'];
  const pool = services.filter(s => s.dur <= 60);
  const rush = { 9: 0.7, 10: 1, 11: 1.15, 12: 0.8, 13: 0.65, 14: 0.8, 15: 0.9, 16: 1.1, 17: 1.3, 18: 1.2 };
  for (let i = -42; i <= 14; i++) {
    const d = D.addDays(t, i);
    const fill = i < 0 ? 0.55 : i === 0 ? 0.6 : Math.max(0.2, 0.55 - i * 0.03);
    let who = Math.floor(rnd() * walkins.length); // je Tag der Reihe nach, damit niemand doppelt im Laden steht
    for (const s of staff) {
      const p = plan[s.id][d];
      if (!p || p.sick) continue;
      for (const [rs, re] of p.r) {
        let cur = rs;
        while (cur < re) {
          const sv = pick(pool);
          if (cur + sv.dur <= re && rnd() < fill * (rush[Math.floor(cur / 60)] || 1)) {
            add(d, cur, sv, s.id, walkins[who++ % walkins.length], null, i < 0 ? (rnd() < 0.07 ? 'noshow' : 'done') : 'booked');
            cur += sv.dur;
          } else cur += 30;
          cur = Math.ceil(cur / 30) * 30;
        }
      }
    }
  }

  // Stammkunden mit Konto: Name, Kontakt, Rhythmus in Tagen, letzter Besuch vor n Tagen, Person, Leistung, Besuche
  const regs = [
    ['Anna Keller', 'anna.keller@example.com', 28, 26, 's1', 'wsf', 7],
    ['Mehmet Yıldız', '0171 3920011', 21, 9, 's2', 'herren', 9],
    ['Sophie Lang', 'sophie.lang@example.com', 42, 55, 's3', 'ansatz', 5],
    ['Lukas Weber', '0171 3920024', 35, 20, 's2', 'fade', 6],
    ['Clara Maurer', 'clara.maurer@example.com', 56, 50, 's1', 'spitzen', 4],
    ['Paul Hahn', '0171 3920037', 14, 3, 's2', 'bart', 8],
    ['Nina Schulz', 'nina.schulz@example.com', 49, 80, 's3', 'toenung', 4],
    ['Ben Richter', '0171 3920042', 30, 12, 's4', 'herren', 1],
  ];
  const T = CONFIG.loyalty.target;
  const customers = regs.map(([name, contact, every, ago, wanted, sv, count], ci) => {
    const staffId = sid(wanted);
    const c = { id: 'c' + (ci + 1), name, contact, stamps: count % T, vouchers: Math.floor(count / T), since: t };
    let off = -ago;
    for (let k = 0; k < count; k++) {
      let d = D.addDays(t, off);
      for (let g = 0; g < 7 && !shiftOn(staffId, d); g++) d = D.addDays(d, -1);
      const sh = shiftOn(staffId, d) || shifts[0] || { start: 540, end: 1080 };
      const s = svc(sv);
      const start = sh.start + Math.floor(rnd() * ((sh.end - sh.start - s.dur) / 30)) * 30;
      add(d, start, s, staffId, name, c.id, 'done').stamped = true;
      c.since = d;
      off -= every + Math.round((rnd() - 0.5) * 6);
    }
    return c;
  });

  // Heute: die ersten Termine sind erledigt, einer läuft, der Rest wartet.
  const todays = appts.filter(a => a.date === t && !a.customerId).sort((a, b) => a.start - b.start);
  const doneN = Math.floor(todays.length * 0.3);
  todays.forEach((a, i) => { if (i < doneN) a.status = i === 1 ? 'noshow' : 'done'; });
  // Mehmet hat neun Stempel und sitzt gerade im Stuhl: Bestätigen füllt seine Karte.
  const current = todays[doneN];
  if (current) Object.assign(current, { name: customers[1].name, customerId: customers[1].id, status: 'active' });
  // Der nächste Gast derselben Person ist schon da und wartet: „Fertig und Nächster" nimmt ihn mit einem Tipp dran.
  const waitingNext = current && todays.find(a => a.staffId === current.staffId && a.start > current.start && a.status === 'booked');
  if (waitingNext) waitingNext.here = current.start + 5;
  // Paul hat schon wieder gebucht.
  const later = appts.find(a => a.date > D.addDays(t, 8) && a.status === 'booked' && !a.customerId);
  if (later) Object.assign(later, { name: customers[5].name, customerId: customers[5].id });

  return { v: 3, seededOn: t, demoOffset: current ? current.start + 10 - D.nowMin() : null, demoDay: t, settings: { autoConfirm: true }, staff, shifts, plan, categories, services, appts, customers, me: null, ui: { step: 30 } };
}
