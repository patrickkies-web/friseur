// Alle Übersetzungen. Die Texte stehen in tools/texte/1.mjs bis 4.mjs, je Zeile: Deutsch, en, tr, ar, ro, bg, pl, ru, uk.
import a from './texte/1.mjs';
import b from './texte/2.mjs';
import c from './texte/3.mjs';
import d from './texte/4.mjs';

const rows = [...a, ...b, ...c, ...d];
const out = {};
for (const r of rows) {
  if (r.length !== 9) throw new Error(`Zeile mit ${r.length} statt 9 Einträgen: ${r[0]}`);
  if (out[r[0]]) throw new Error(`Doppelt: ${r[0]}`);
  out[r[0]] = r.slice(1);
}
export default out;
