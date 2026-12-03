// Angebot: eigene Kategorien, Leistungen, Preise und Kurzbeschreibungen.
// Was hier steht, erscheint sofort auf der Kundenseite (Start, Preise, Termin).

import * as store from '../store.js';
import { t, tn, tc, locale } from '../i18n.js';
import { h, put, icon, eur, pageHead, openSheet, closeSheet, sheetHead, field, toast } from '../ui.js';

const DURATIONS = [15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 210, 240];

// Löschen geht sofort. Der Hinweis danach bietet „Rückgängig" an, deshalb gibt es keine Nachfrage.
function deleteButton(label, fn, msg) {
  return h('button', { class: 'btn btn--wide btn--danger', type: 'button', onclick: () => {
    const snap = store.snapshot();
    fn();
    closeSheet();
    toast(msg, { undo: () => store.restore(snap) });
  } }, label);
}

const durLabel = d => (d < 60 ? t('{n} Minuten', { n: d }) : tn(d / 60, '{n} Stunde', '{n} Stunden', { n: new Intl.NumberFormat(locale()).format(d / 60) }));

function categorySheet(cat) {
  const count = cat ? store.get().services.filter(x => x.cat === cat.id).length : 0;
  const name = h('input', { type: 'text', id: 'cat-name', value: cat?.name || '', placeholder: t('z. B. Hochzeit'), required: true, autocomplete: 'off' });
  const desc = h('input', { type: 'text', id: 'cat-desc', value: cat?.desc || '', placeholder: t('Ein kurzer Satz dazu'), maxlength: '80', autocomplete: 'off' });
  openSheet(h('form', { class: 'form', onsubmit: e => {
    e.preventDefault();
    const n = name.value.trim();
    if (!n) return;
    store.saveCategory({ id: cat?.id, name: n, desc: desc.value.trim() });
    closeSheet();
    toast(cat ? t('Kategorie gespeichert.') : t('Kategorie angelegt. Sie erscheint bei Kunden, sobald eine Leistung drin ist.'));
  } },
    sheetHead(cat ? t('Kategorie bearbeiten') : t('Neue Kategorie'), t('Überschrift auf deiner Preisliste.')),
    field(t('Name'), name),
    field(t('Kurzbeschreibung'), desc, t('Freiwillig, steht klein unter der Überschrift.')),
    h('button', { class: 'btn btn--ink btn--wide', type: 'submit' }, cat ? t('Speichern') : t('Kategorie anlegen')),
    cat ? deleteButton(t('Kategorie löschen'), () => store.removeCategory(cat.id),
      count ? tn(count, 'Kategorie und {n} Leistung gelöscht.', 'Kategorie und {n} Leistungen gelöscht.') : t('Kategorie gelöscht.')) : null), { label: t('Kategorie') });
}

function serviceSheet(svc, catId) {
  const s = store.get();
  const name = h('input', { type: 'text', id: 'svc-name', value: svc?.name || '', placeholder: t('z. B. Hochsteckfrisur'), required: true, autocomplete: 'off' });
  const desc = h('input', { type: 'text', id: 'svc-desc', value: svc?.desc || '', placeholder: t('Was ist dabei?'), maxlength: '80', autocomplete: 'off' });
  const cat = h('select', { id: 'svc-cat' }, s.categories.map(c => h('option', { value: c.id, selected: c.id === (svc?.cat || catId) }, tc(c.name))));
  const dur = h('select', { id: 'svc-dur' }, DURATIONS.map(d => h('option', { value: String(d), selected: d === (svc?.dur || 30) }, durLabel(d))));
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
    toast(svc ? t('Leistung gespeichert.') : t('Leistung angelegt und ab sofort buchbar.'));
  } },
    sheetHead(svc ? t('Leistung bearbeiten') : t('Neue Leistung'), t('Name, Preis und ein kurzer Satz dazu.')),
    field(t('Name'), name),
    field(t('Kurzbeschreibung'), desc),
    field(t('Kategorie'), cat),
    h('div', { class: 'field-row' }, field(t('Dauer'), dur, t('Blockt so lange den Kalender.')), field(t('Preis in Euro'), price)),
    h('label', { class: 'check' }, top, h('span', null, t('Auf der Startseite unter „Oft gebucht" zeigen'))),
    h('label', { class: 'check' }, reward, h('span', null, t('Mit einem Gutschein der Stempelkarte bezahlbar'))),
    h('button', { class: 'btn btn--ink btn--wide', type: 'submit' }, svc ? t('Speichern') : t('Leistung anlegen')),
    svc ? deleteButton(t('Leistung löschen'), () => store.removeService(svc.id), t('Leistung gelöscht. Gebuchte Termine bleiben bestehen.')) : null), { label: t('Leistung') });
}

export function render(root) {
  const s = store.get();
  put(root,
    pageHead(t('Angebot'), t('Deine Kategorien, Leistungen und Preise. Jede Änderung steht sofort auf der Kundenseite.'),
      h('button', { class: 'btn btn--small btn--ink', type: 'button', onclick: () => categorySheet(null) }, icon('plus', 18), t('Kategorie'))),
    s.categories.length ? h('div', { class: 'pricelist' }, s.categories.map(c => {
      const items = s.services.filter(x => x.cat === c.id);
      return h('section', { class: 'card' },
        h('div', { class: 'card__head card__head--row' },
          h('div', null, h('h2', { class: 'h2' }, tc(c.name)), h('p', { class: 'muted' }, c.desc ? tc(c.desc) : t('Ohne Kurzbeschreibung'))),
          h('button', { class: 'iconbtn iconbtn--fog', type: 'button', 'aria-label': t('Kategorie {name} bearbeiten', { name: tc(c.name) }), onclick: () => categorySheet(c) }, icon('pencil', 18))),
        items.length ? h('div', { class: 'rows' }, items.map(x => h('button', { class: 'row row--btn', type: 'button', 'aria-label': t('{name} bearbeiten', { name: tc(x.name) }), onclick: () => serviceSheet(x) },
          h('span', { class: 'row__main' },
            h('strong', null, tc(x.name)),
            h('span', { class: 'muted' }, `${x.desc ? tc(x.desc) + ', ' : ''}${t('{n} Min.', { n: x.dur })}`),
            x.top || x.reward ? h('span', { class: 'tags' }, x.top && h('span', { class: 'tag tag--fog' }, t('Startseite')), x.reward && h('span', { class: 'tag tag--fog' }, t('Gutschein'))) : null),
          h('strong', { class: 'num' }, eur(x.price)),
          icon('pencil', 16)))) : h('p', { class: 'empty' }, t('Noch leer. Kunden sehen die Kategorie erst mit einer Leistung.')),
        h('button', { class: 'btn btn--fog', type: 'button', onclick: () => serviceSheet(null, c.id) }, icon('plus', 18), t('Leistung in {kategorie}', { kategorie: tc(c.name) })));
    })) : h('p', { class: 'empty card' }, t('Noch keine Kategorie. Leg oben die erste an.')));
}
