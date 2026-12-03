// Erzeugt die Sprachdateien js/lang/<code>.js aus tools/texte.mjs und prüft, ob jeder Text übersetzt ist.
//   node tools/sprachen.mjs          Sprachdateien schreiben und Lücken melden
//   node tools/sprachen.mjs --keys   nur alle Texte auflisten, die im Code vorkommen
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// Reihenfolge der Übersetzungen in texte.mjs
export const ORDER = ['en', 'tr', 'ar', 'ro', 'bg', 'pl', 'ru', 'uk'];
// Mehrzahlformen je Sprache, in dieser Reihenfolge durch | getrennt
export const FORMS = { en: ['one', 'other'], tr: ['one', 'other'], ar: ['zero', 'one', 'two', 'few', 'many', 'other'], ro: ['one', 'few', 'other'],
  bg: ['one', 'other'], pl: ['one', 'few', 'many', 'other'], ru: ['one', 'few', 'many', 'other'], uk: ['one', 'few', 'many', 'other'] };

const STR = String.raw`'((?:[^'\\]|\\.)*)'`;
const unq = x => x.replace(/\\'/g, "'").replace(/\\\\/g, '\\');

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? (e.name === 'lang' ? [] : files(join(dir, e.name))) : e.name.endsWith('.js') ? [join(dir, e.name)] : []));
}

export async function usedKeys() {
  const keys = new Map(); // Schlüssel -> 'plural' | 'text'
  for (const f of files(join(ROOT, 'js'))) {
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(new RegExp(String.raw`(?<![\w$.])t\(\s*${STR}`, 'g'))) keys.set(unq(m[1]), 'text');
    for (const m of src.matchAll(new RegExp(String.raw`(?<![\w$])tn\([^']*?${STR},\s*${STR}`, 'g'))) keys.set(`${unq(m[1])}|${unq(m[2])}`, 'plural');
  }
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  for (const m of html.matchAll(/data-t>([^<]+)</g)) keys.set(m[1].trim(), 'text');
  for (const m of html.matchAll(/data-t-(?:alt|aria)="([^"]+)"/g)) keys.set(m[1], 'text');
  // Inhalte aus js/config.js, die mit tc() angezeigt werden
  const { CONFIG } = await import(join(ROOT, 'js/config.js'));
  const content = [CONFIG.salon.claim, CONFIG.site.lead, CONFIG.site.about, CONFIG.site.loyalty, CONFIG.site.demo, CONFIG.loyalty.reward,
    ...CONFIG.team.map(x => x.role), ...CONFIG.shifts.map(x => x.name), ...CONFIG.categories.flatMap(c => [c.name, c.desc]), ...CONFIG.services.flatMap(x => [x.name, x.desc])];
  for (const c of content) if (c) keys.set(c, 'text');
  return keys;
}

const main = async () => {
  const keys = await usedKeys();
  if (process.argv.includes('--keys')) {
    for (const [k, kind] of keys) console.log(kind === 'plural' ? 'P ' + k : '  ' + k);
    console.error(`${keys.size} Texte`);
    return;
  }
  const { default: TEXTE } = await import(join(ROOT, 'tools/texte.mjs'));
  const missing = [...keys.keys()].filter(k => !TEXTE[k]);
  const unused = Object.keys(TEXTE).filter(k => !keys.has(k));
  const bad = [];
  for (const [i, code] of ORDER.entries()) {
    const out = {};
    for (const [k, row] of Object.entries(TEXTE)) {
      const v = row[i];
      if (v == null || v === '') { bad.push(`${code}: fehlt für „${k}"`); continue; }
      if (keys.get(k) === 'plural' || k.includes('|')) {
        const parts = v.split('|');
        if (parts.length !== FORMS[code].length) bad.push(`${code}: ${parts.length} statt ${FORMS[code].length} Formen für „${k}"`);
        out[k] = Object.fromEntries(FORMS[code].map((f, j) => [f, parts[Math.min(j, parts.length - 1)]]));
      } else out[k] = v;
      // Platzhalter müssen in der Übersetzung genauso vorkommen
      const want = [...k.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join();
      const have = [...new Set([...v.matchAll(/\{(\w+)\}/g)].map(m => m[1]))].sort().join();
      const wantSet = [...new Set(want.split(',').filter(Boolean))].sort().join();
      if (wantSet !== have && !(k.includes('|') && have.split(',').every(x => wantSet.split(',').includes(x)))) bad.push(`${code}: Platzhalter {${have}} statt {${wantSet}} in „${k}"`);
    }
    writeFileSync(join(ROOT, `js/lang/${code}.js`), `// Erzeugt aus tools/texte.mjs mit: node tools/sprachen.mjs. Nicht von Hand ändern.\nexport default ${JSON.stringify(out, null, 0).replace(/","/g, '",\n"')};\n`);
  }
  if (missing.length) console.log('Ohne Übersetzung:\n' + missing.map(k => '  ' + k).join('\n'));
  if (unused.length) console.log('Nicht mehr benutzt:\n' + unused.map(k => '  ' + k).join('\n'));
  if (bad.length) console.log('Fehler:\n' + bad.map(k => '  ' + k).join('\n'));
  console.log(`${keys.size} Texte, ${missing.length} ohne Übersetzung, ${bad.length} Fehler.`);
  process.exitCode = missing.length || bad.length ? 1 : 0;
};
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
