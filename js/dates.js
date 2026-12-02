// Datums- und Zeithelfer. Tage sind Texte im Format JJJJ-MM-TT, Uhrzeiten Minuten ab Mitternacht.

const pad = n => String(n).padStart(2, '0');

export const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Mittags statt Mitternacht, damit die Zeitumstellung keinen Tag verschiebt.
export function parse(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export const today = () => iso(new Date());

export function nowMin() {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

export function addDays(s, n) {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
}

export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);

// Wochentag mit Montag = 0
export const dow = s => (parse(s).getDay() + 6) % 7;

export const weekStart = s => addDays(s, -dow(s));

export function range(from, count) {
  return Array.from({ length: count }, (_, i) => addDays(from, i));
}

// Alle Wochen eines Monats, jeweils Montag bis Sonntag (mit Tagen der Nachbarmonate).
export function monthGrid(year, month) {
  let cur = weekStart(iso(new Date(year, month, 1, 12)));
  const days = [];
  do {
    for (let i = 0; i < 7; i++) { days.push(cur); cur = addDays(cur, 1); }
  } while (parse(cur).getMonth() === month);
  return days;
}

export function shiftMonth(year, month, delta) {
  const d = new Date(year, month + delta, 1, 12);
  return { y: d.getFullYear(), m: d.getMonth() };
}

export const WD_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

const fMonth = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' });
const fLong = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const fMid = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

export const monthLabel = (y, m) => fMonth.format(new Date(y, m, 1, 12));
export const longDate = s => fLong.format(parse(s));
export const fullDate = s => fMid.format(parse(s));

// „Di, 1. Dezember"
const fDayMonth = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long' });
export const midDate = s => `${WD[dow(s)]}, ${fDayMonth.format(parse(s))}`;

// „Mi, 2.12."
export function shortDate(s) {
  const d = parse(s);
  return `${WD[dow(s)]}, ${d.getDate()}.${d.getMonth() + 1}.`;
}

// „heute", „morgen" oder kurzes Datum
export function relDay(s) {
  const n = diffDays(today(), s);
  return n === 0 ? 'heute' : n === 1 ? 'morgen' : shortDate(s);
}

export const time = min => `${Math.floor(min / 60)}:${pad(min % 60)}`;

export const span = ([a, b]) => `${time(a)} bis ${time(b)}`;

// 510 Minuten werden „8,5 h"
export const hoursLabel = min => `${String(Math.round(min / 15) / 4).replace('.', ',')} h`;

// „etwa alle 4 Wochen" oder „etwa alle 10 Tage"
export function everyLabel(days) {
  if (days >= 14) {
    const w = Math.round(days / 7);
    return `etwa alle ${w} Wochen`;
  }
  return `etwa alle ${days} Tage`;
}

// „vor 3 Wochen", „vor 5 Tagen", „heute"
export function agoLabel(days) {
  if (days <= 0) return 'heute';
  if (days === 1) return 'gestern';
  if (days < 14) return `vor ${days} Tagen`;
  return `vor ${Math.round(days / 7)} Wochen`;
}

export function inLabel(days) {
  if (days === 0) return 'heute';
  if (days === 1) return 'morgen';
  if (days < 14) return `in ${days} Tagen`;
  return `in ${Math.round(days / 7)} Wochen`;
}
