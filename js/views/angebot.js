// Angebot: eigene Kategorien, Leistungen, Preise und Kurzbeschreibungen.
// Was hier steht, erscheint sofort auf der Kundenseite (Start, Preise, Termin).

import * as store from '../store.js';
import { h, put, icon, eur, pageHead, openSheet, closeSheet, sheetHead, field, toast, plural } from '../ui.js';

const DURATIONS = [15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 210, 240];

// Löschen erst nach einem zweiten Tipp
function dangerButton(label, confirmLabel, fn) {
  let sure = false;
  return h('button', { class: 'btn btn--wide btn--danger', type: 'button', onclick: e => {
    if (!sure) { sure = true; e.currentTarget.textContent = confirmLabel; return; }
    fn();
  } }, label);
}

function categorySheet(cat) {
  const count = cat ? store.get().services.filter(x => x.cat === cat.id).length : 0;
  const name = h('input', { type: 'text', id: 'cat-name', value: cat?.name || '', placeholder: 'z. B. Hochzeit', required: true, autocomplete: 'off' });
  const desc = h('input', { type: 'text', id: 'cat-desc', value: cat?.desc || '', placeholder: 'Ein kurzer Satz dazu', maxlength: '80', autocomplete: 'off' });
  openSheet(h('form', { class: 'form', onsubmit: e => {
    e.preventDefault();
    const n = name.value.trim();
    if (!n) return;
    store.saveCategory({ id: cat?.id, name: n, desc: desc.value.trim() });
    closeSheet();
    toast(cat ? 'Kategorie gespeichert.' : 'Kategorie angelegt. Sie erscheint bei Kunden, sobald eine Leistung drin ist.');
  } },
    sheetHead(cat ? 'Kategorie bearbeiten' : 'Neue Kategorie', 'Überschrift auf deiner Preisliste.'),
    field('Name', name),
    field('Kurzbeschreibung', desc, 'Freiwillig, steht klein unter der Überschrift.'),
    h('button', { class: 'btn btn--ink btn--wide', type: 'submit' }, cat ? 'Speichern' : 'Kategorie anlegen'),
    cat ? dangerButton('Kategorie löschen', count ? `Wirklich löschen? ${plural(count, 'Leistung geht', 'Leistungen gehen')} mit verloren.` : 'Wirklich löschen?', () => {
      store.removeCategory(cat.id);
      closeSheet();
      toast('Kategorie gelöscht.');
    }) : null), { label: 'Kategorie' });
}

function serviceSheet(svc, catId) {
  const s = store.get();
  const name = h('input', { type: 'text', id: 'svc-name', value: svc?.name || '', placeholder: 'z. B. Hochsteckfrisur', required: true, autocomplete: 'off' });
  const desc = h('input', { type: 'text', id: 'svc-desc', value: svc?.desc || '', placeholder: 'Was ist dabei?', maxlength: '80', autocomplete: 'off' });
  const cat = h('select', { id: 'svc-cat' }, s.categories.map(c => h('option', { value: c.id, selected: c.id === (svc?.cat || catId) }, c.name)));
  const dur = h('select', { id: 'svc-dur' }, DURATIONS.map(d => h('option', { value: String(d), selected: d === (svc?.dur || 30) }, d < 60 ? `${d} Minuten` : `${String(d / 60).replace('.', ',')} Stunden`.replace(/^1 Stunden/, '1 Stunde'))));
  const price = h('input', { type: 'number', id: 'svc-price', value: svc ? String(svc.price) : '', min: '0', step: '0.5', inputmode: 'decimal', placeholder: '0', required: true });
  const top = h('input', { type: 'checkbox', id: 'svc-top', checked: !!svc?.top });
  const reward = h('input', { type: 'checkbox', id: 'svc-reward', checked: !!svc?.reward });
  openSheet(h('form', { class: 'form', onsubmit: e => {
    e.preventDefault();
    const n = name.value.trim();
    const p = Number(price.value);
    if (!n || !Number.isFinite(p) || p < 0) return;
    store.saveService({ id: svc?.id, cat: cat.value, name: n, desc: desc.value.trim(), dur: Number(dur.value), price: p, top: top.checked, reward: reward.checked });
    closeSheet();
    toast(svc ? 'Leistung gespeichert.' : 'Leistung angelegt und ab sofort buchbar.');
  } },
    sheetHead(svc ? 'Leistung bearbeiten' : 'Neue Leistung', 'Name, Preis und ein kurzer Satz dazu.'),
    field('Name', name),
    field('Kurzbeschreibung', desc),
    field('Kategorie', cat),
    h('div', { class: 'field-row' }, field('Dauer', dur, 'Blockt so lange den Kalender.'), field('Preis in Euro', price)),
    h('label', { class: 'check' }, top, h('span', null, 'Auf der Startseite unter „Oft gebucht" zeigen')),
    h('label', { class: 'check' }, reward, h('span', null, 'Mit einem Gutschein der Stempelkarte bezahlbar')),
    h('button', { class: 'btn btn--ink btn--wide', type: 'submit' }, svc ? 'Speichern' : 'Leistung anlegen'),
    svc ? dangerButton('Leistung löschen', 'Wirklich löschen? Gebuchte Termine bleiben bestehen.', () => {
      store.removeService(svc.id);
      closeSheet();
      toast('Leistung gelöscht.');
    }) : null), { label: 'Leistung' });
}

export function render(root) {
  const s = store.get();
  put(root, 
    pageHead('Angebot', 'Deine Kategorien, Leistungen und Preise. Jede Änderung steht sofort auf der Kundenseite.',
      h('button', { class: 'btn btn--small btn--ink', type: 'button', onclick: () => categorySheet(null) }, icon('plus', 18), 'Kategorie')),
    s.categories.length ? h('div', { class: 'pricelist' }, s.categories.map(c => {
      const items = s.services.filter(x => x.cat === c.id);
      return h('section', { class: 'card' },
        h('div', { class: 'card__head card__head--row' },
          h('div', null, h('h2', { class: 'h2' }, c.name), h('p', { class: 'muted' }, c.desc || 'Ohne Kurzbeschreibung')),
          h('button', { class: 'iconbtn iconbtn--fog', type: 'button', 'aria-label': `Kategorie ${c.name} bearbeiten`, onclick: () => categorySheet(c) }, icon('pencil', 18))),
        items.length ? h('div', { class: 'rows' }, items.map(x => h('button', { class: 'row row--btn', type: 'button', 'aria-label': `${x.name} bearbeiten`, onclick: () => serviceSheet(x) },
          h('span', { class: 'row__main' },
            h('strong', null, x.name),
            h('span', { class: 'muted' }, `${x.desc ? x.desc + ', ' : ''}${x.dur} Min.`),
            x.top || x.reward ? h('span', { class: 'tags' }, x.top && h('span', { class: 'tag tag--fog' }, 'Startseite'), x.reward && h('span', { class: 'tag tag--fog' }, 'Gutschein')) : null),
          h('strong', { class: 'num' }, eur(x.price)),
          icon('pencil', 16)))) : h('p', { class: 'empty' }, 'Noch leer. Kunden sehen die Kategorie erst mit einer Leistung.'),
        h('button', { class: 'btn btn--fog', type: 'button', onclick: () => serviceSheet(null, c.id) }, icon('plus', 18), `Leistung in ${c.name}`));
    })) : h('p', { class: 'empty card' }, 'Noch keine Kategorie. Leg oben die erste an.'));
}
