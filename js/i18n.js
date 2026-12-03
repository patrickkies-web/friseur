// Sprachen der Oberfläche. Die Texte stehen im Code auf Deutsch; t() holt die Übersetzung aus js/lang/<code>.js.
// Fehlt eine Übersetzung, bleibt der deutsche Text stehen. Neue Texte trägt man in tools/texte.mjs ein
// und erzeugt die Sprachdateien mit: node tools/sprachen.mjs

export const LANGS = [
  { code: 'de', name: 'Deutsch' },
  { code: 'en', name: 'English' },
  { code: 'tr', name: 'Türkçe' },
  { code: 'ar', name: 'العربية', rtl: true },
  { code: 'ro', name: 'Română' },
  { code: 'bg', name: 'Български' },
  { code: 'pl', name: 'Polski' },
  { code: 'ru', name: 'Русский' },
  { code: 'uk', name: 'Українська' },
];

const KEY = 'friseur-sprache';
let cur = 'de';
let dict = null;
let rules = new Intl.PluralRules('de');

export const lang = () => cur;
export const isRtl = () => !!LANGS.find(l => l.code === cur)?.rtl;
// Für Datum und Zahlen. Arabisch mit westlichen Ziffern, wie auf Uhren und Preisschildern hierzulande.
export const locale = () => (cur === 'de' ? 'de-DE' : cur === 'ar' ? 'ar-u-nu-latn' : cur);

function stored() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

// Gespeicherte Wahl, sonst die Sprache des Geräts, sonst Deutsch
function detect() {
  const known = new Set(LANGS.map(l => l.code));
  for (const l of navigator.languages || [navigator.language || 'de']) {
    const code = String(l).toLowerCase().split('-')[0];
    if (known.has(code)) return code;
  }
  return 'de';
}

export async function init() {
  const code = stored();
  await use(LANGS.some(l => l.code === code) ? code : detect(), false);
}

export async function use(code, remember = true) {
  if (!LANGS.some(l => l.code === code)) code = 'de';
  let next = null;
  if (code !== 'de') {
    try { next = (await import(`./lang/${code}.js`)).default; } catch { code = 'de'; }
  }
  cur = code;
  dict = next;
  rules = new Intl.PluralRules(code);
  document.documentElement.lang = code;
  document.documentElement.dir = isRtl() ? 'rtl' : 'ltr';
  if (remember) { try { localStorage.setItem(KEY, code); } catch { /* dann gilt die Wahl bis zum Neuladen */ } }
}

// Eingesetzte Namen stehen von rechts nach links in einer eigenen Richtungsinsel, damit sie im arabischen Satz nicht verdreht werden.
// Nur Werte mit Buchstaben: Zahlen, Uhrzeiten und Spannen wie „9:00–18:00" ordnet der Browser selbst richtig.
const LETTER = /\p{L}/u;
const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => {
  if (!(k in vars)) return m;
  const v = String(vars[k]);
  return isRtl() && LETTER.test(v) ? `\u2068${v}\u2069` : v;
}) : s);

// t("Termin um {zeit} Uhr", { zeit: "9:30" })
export function t(key, vars) {
  const s = dict?.[key];
  return fill(typeof s === 'string' ? s : key, vars);
}

// Mit Anzahl: tn(3, '{n} Termin', '{n} Termine'). Jede Sprache hat ihre eigenen Mehrzahlformen.
export function tn(n, one, other, vars) {
  const forms = dict?.[`${one}|${other}`];
  const s = forms && typeof forms === 'object' ? (forms[rules.select(n)] ?? forms.other) : (n === 1 ? one : other);
  return fill(s, { n, ...vars });
}

// Inhalte des Salons (Leistungen, Kategorien, Rollen, Schichten): übersetzt, solange sie den Startwerten entsprechen.
// Was der Salon selbst geschrieben hat, steht so da, wie er es geschrieben hat.
export const tc = text => (text ? t(text) : text);
