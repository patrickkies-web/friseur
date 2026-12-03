// Datums- und Zeithelfer. Tage sind Texte im Format JJJJ-MM-TT, Uhrzeiten Minuten ab Mitternacht.
// Namen von Tagen und Monaten kommen vom Browser in der gewählten Sprache.

import { t, tn, lang, locale } from './i18n.js';

const pad = n => String(n).padStart(2, '0');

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

/* ---------- Namen in der gewählten Sprache. Formate werden je Sprache einmal gebaut. ---------- */

const cache = new Map();
function fmt(opts) {
  const k = locale() + JSON.stringify(opts);
  if (!cache.has(k)) cache.set(k, new Intl.DateTimeFormat(locale(), opts));
  return cache.get(k);
}
const MONDAY = new Date(2024, 0, 1, 12); // ein Montag
const dayN = i => new Date(MONDAY.getTime() + i * 86400000);

// Kurze Wochentage, Montag zuerst: „Mo", „Mon", „пн". Arabisch nur mit dem Anfangsbuchstaben, sonst passt es nicht in die Kästchen.
const WD_DE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const wd = i => (lang() === 'de' ? WD_DE[i]
  : fmt({ weekday: lang() === 'ar' ? 'narrow' : 'short' }).format(dayN(i)).replace(/\.$/, ''));
export const wdLong = i => fmt({ weekday: 'long' }).format(dayN(i));
export const weekdays = () => [0, 1, 2, 3, 4, 5, 6].map(wd);

export const monthLabel = (y, m) => fmt({ month: 'long', year: 'numeric' }).format(new Date(y, m, 1, 12));
export const longDate = s => fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(parse(s));
export const fullDate = s => fmt({ day: 'numeric', month: 'long', year: 'numeric' }).format(parse(s));
// „Di, 1. Dezember"
export const midDate = s => `${wd(dow(s))}, ${fmt({ day: 'numeric', month: 'long' }).format(parse(s))}`;
// „Mi, 2.12."
export const shortDate = s => `${wd(dow(s))}, ${fmt({ day: 'numeric', month: 'numeric' }).format(parse(s))}`;
// „2.12." ohne Wochentag
export const dayMonth = s => fmt({ day: 'numeric', month: 'numeric' }).format(parse(s));

// „heute", „morgen" oder kurzes Datum
export function relDay(s) {
  const n = diffDays(today(), s);
  return n === 0 ? t('heute') : n === 1 ? t('morgen') : shortDate(s);
}

export const time = min => `${Math.floor(min / 60)}:${pad(min % 60)}`;

// „9:00 bis 14:00"
export const span = ([a, b]) => t('{von} bis {bis}', { von: time(a), bis: time(b) });

const num1 = x => new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(x);
// 510 Minuten werden „8,5 h"
export const hoursLabel = min => t('{n} h', { n: num1(Math.round(min / 15) / 4) });

// „etwa alle 4 Wochen" oder „etwa alle 10 Tage"
export function everyLabel(days) {
  if (days >= 14) return tn(Math.round(days / 7), 'etwa jede Woche', 'etwa alle {n} Wochen');
  return tn(days, 'etwa jeden Tag', 'etwa alle {n} Tage');
}

// „vor 3 Wochen", „vor 5 Tagen", „heute"
export function agoLabel(days) {
  if (days <= 0) return t('heute');
  if (days === 1) return t('gestern');
  if (days < 14) return tn(days, 'vor {n} Tag', 'vor {n} Tagen');
  return tn(Math.round(days / 7), 'vor {n} Woche', 'vor {n} Wochen');
}

export function inLabel(days) {
  if (days === 0) return t('heute');
  if (days === 1) return t('morgen');
  if (days < 14) return tn(days, 'in {n} Tag', 'in {n} Tagen');
  return tn(Math.round(days / 7), 'in {n} Woche', 'in {n} Wochen');
}
