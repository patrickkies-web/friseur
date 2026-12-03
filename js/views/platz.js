// Mein Platz: Jede Person im Team wählt sich auf ihrem Gerät einmal per PIN aus
// und sieht danach nur noch die eigenen Gäste, mit großen Knöpfen für nasse Hände.

import * as store from '../store.js';
import * as D from '../dates.js';
import { h, put, icon, avatar, toast, openSheet, closeSheet, sheetHead } from '../ui.js';
import { firstName, call, noShow, urgency, stampInfo, nowActions, actionSheet, dayTimeline, walkInSheet } from '../live.js';

// Wer an diesem Gerät arbeitet, merkt sich nur dieses Gerät, nicht der Salon
const DEVICE_KEY = 'friseur-platz';
let memory = null;
function deviceStaff() {
  try { return localStorage.getItem(DEVICE_KEY); } catch { return memory; }
}
function setDeviceStaff(id) {
  memory = id;
  try { id ? localStorage.setItem(DEVICE_KEY, id) : localStorage.removeItem(DEVICE_KEY); } catch { /* ohne Speicher bis zum Neuladen */ }
}

const cal = { date: null, dir: 0, fresh: false };
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- PIN eingeben ---------- */

function pinSheet(ctx, p) {
  let code = '';
  const dots = h('div', { class: 'pin__dots', 'aria-hidden': 'true' }, [0, 1, 2, 3].map(() => h('i')));
  const msg = h('p', { class: 'pin__msg', role: 'status' }, `Demo: Die PIN von ${firstName(p)} ist ${p.pin}.`);
  const paint = () => [...dots.children].forEach((d, i) => d.classList.toggle('is-on', i < code.length));
  const press = k => {
    if (k === 'del') code = code.slice(0, -1);
    else if (code.length < 4) code += k;
    paint();
    if (code.length < 4) return;
    if (code === p.pin) {
      setDeviceStaff(p.id);
      closeSheet();
      toast(`Hallo ${firstName(p)}. Dieses Gerät merkt sich das.`);
      ctx.rerender({ smooth: true });
      return;
    }
    msg.textContent = 'Die PIN passt nicht. Versuch es nochmal.';
    if (!calm.matches) dots.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(-10px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }], { duration: 300, easing: 'ease-out' });
    code = '';
    setTimeout(paint, 300);
  };
  const onKey = e => {
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); press(e.key); }
    else if (e.key === 'Backspace') { e.preventDefault(); press('del'); }
  };
  const key = (k, label) => h('button', { class: 'pin__key', type: 'button', 'aria-label': label || k, onclick: () => press(k) }, label ? icon('left', 24) : k);
  document.addEventListener('keydown', onKey);
  openSheet(h('div', { class: 'form pin' },
    sheetHead(`Hallo ${firstName(p)}`, 'Gib deine vierstellige PIN ein.'),
    dots, msg,
    h('div', { class: 'pin__pad' },
      ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(k => key(k)),
      h('span'), key('0'), key('del', 'Letzte Ziffer löschen'))),
  { label: 'PIN eingeben', onClose: () => document.removeEventListener('keydown', onKey) });
}

/* ---------- Ansicht ---------- */

export function render(root, ctx) {
  const s = store.get();
  const me = store.staffById(deviceStaff());

  if (!me) {
    put(root,
      h('header', { class: 'head' }, h('div', null,
        h('h1', { class: 'title' }, 'Wer bist du?'),
        h('p', { class: 'sub' }, 'Wähl dich einmal aus. Dieses Gerät merkt sich das, danach siehst du nur noch deine eigenen Gäste.'))),
      h('div', { class: 'whoami' }, s.staff.map(p => h('button', { class: 'whoami__item', type: 'button', onclick: () => pinSheet(ctx, p) },
        avatar(p, 72), h('strong', null, firstName(p)), h('span', { class: 'muted' }, p.role)))),
      s.staff.length ? null : h('p', { class: 'empty card' }, 'Noch niemand im Team. Die Inhaberin legt das Team in der Zentrale an.'));
    return;
  }

  const t = D.today();
  const now = store.now();
  const plan = store.dayPlan(me.id, t);
  const mine = store.apptsOn(t).filter(a => a.staffId === me.id);
  const cur = mine.find(a => a.status === 'active');
  const waiting = mine.filter(a => a.status === 'booked');
  const next = waiting[0];
  const doneN = mine.filter(a => a.status === 'done' || a.status === 'noshow').length;
  const working = plan && !plan.sick && plan.r.length;
  const later = cur ? waiting : waiting.slice(1);

  let focus;
  if (cur) {
    const end = cur.start + cur.dur;
    focus = h('section', { class: 'card wash mine', style: { viewTransitionName: 'a-' + cur.id } },
      h('h2', { class: 'mine__label' }, 'Gerade bei dir'),
      h('p', { class: 'mine__name' }, cur.name),
      h('p', null, `${cur.label}, seit ${Math.max(0, now - cur.start)} Min.${end > now ? `, noch etwa ${end - now} Min.` : ''}`),
      stampInfo(cur),
      nowActions(cur, now, true));
  } else if (next) {
    const u = urgency(next.start - now);
    const due = u.level === 'due' || u.level === 'late';
    const soon = next.start <= now + 30;
    focus = h('section', { class: 'card wash mine', style: { viewTransitionName: 'a-' + next.id } },
      h('h2', { class: 'mine__label' }, 'Als Nächstes'),
      h('p', { class: 'mine__name' }, next.name),
      h('p', null, `${next.label}, ${D.time(next.start)} Uhr `, h('span', { class: `mine__when q--${u.level}` }, u.text)),
      soon ? h('div', { class: 'now__actions' },
        h('div', { class: 'now__main' },
          h('button', { class: 'btn btn--ink btn--xl', type: 'button', onclick: () => call(next) }, icon('bell', 22), `${next.name.split(' ')[0]} aufrufen`),
          h('button', { class: 'iconbtn iconbtn--line', type: 'button', 'aria-label': 'Mehr Möglichkeiten', onclick: () => actionSheet(next) }, icon('more', 20))),
        due ? h('button', { class: 'btn btn--line now__only', type: 'button', onclick: () => noShow(next) }, 'Nicht erschienen') : null)
        : h('p', { class: 'muted' }, 'Bis dahin hast du Zeit, zum Beispiel für einen Laufkunden.'));
  } else {
    focus = h('section', { class: 'card wash mine' },
      h('p', { class: 'mine__name' }, plan?.sick ? 'Gute Besserung' : !working ? 'Heute hast du frei' : mine.length ? 'Alle sind versorgt' : 'Heute ist bei dir nichts gebucht'),
      h('p', null, plan?.sick ? 'Du bist für heute krank gemeldet. Deine Termine sieht die Zentrale.'
        : !working ? 'Unten siehst du, wann du wieder dran bist.' : mine.length ? 'Für heute wartet niemand mehr auf dich. Schönen Feierabend!' : 'Laufkunden trägt die Zentrale ein.'));
  }

  const idle = working && !cur && (!next || next.start > now + 30);
  const walkIn = working ? h('button', { class: 'btn btn--wide ' + (idle ? 'btn--ink btn--xl' : 'btn--paper'), type: 'button', onclick: () => walkInSheet({ staffId: me.id }) },
    icon('plus', 22), 'Laufkunde bei mir') : null;

  put(root,
    h('header', { class: 'me' },
      avatar(me, 56),
      h('div', { class: 'row__main' },
        h('h1', { class: 'title' }, `Hallo ${firstName(me)}`),
        h('p', { class: 'sub' }, plan?.sick ? 'Heute krank gemeldet'
          : working ? `Heute ${plan.r.map(D.span).join(' und ')} Uhr, ${doneN} von ${mine.length} Gästen erledigt` : 'Heute frei')),
      h('span', { class: 'clock clock--static num', 'aria-label': `Uhrzeit ${D.time(now)}` }, h('strong', null, D.time(now)))),

    focus,
    walkIn,

    later.length ? h('section', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, cur ? 'Danach' : 'Später'), h('p', { class: 'muted' }, `${later.length} ${later.length === 1 ? 'Gast wartet' : 'Gäste warten'} noch auf dich`)),
      h('div', { class: 'rows' }, later.slice(0, 5).map(a => {
        const u = urgency(a.start - now);
        return h('button', { class: 'row row--btn', type: 'button', onclick: () => actionSheet(a) },
          h('strong', { class: 'appt__time num' }, D.time(a.start)),
          h('span', { class: 'row__main' }, h('strong', null, a.name), h('span', { class: 'muted' }, a.label)),
          h('span', { class: `mine__when q--${u.level}` }, u.text));
      }))) : null,

    dayTimeline(ctx, me, now, cal, { title: 'Mein Tag' }),

    h('button', { class: 'btn btn--fog', type: 'button', onclick: () => {
      setDeviceStaff(null);
      toast('Abgemeldet. Wähl aus, wer hier arbeitet.');
      ctx.rerender({ smooth: true });
    } }, `Nicht ${firstName(me)}? Abmelden`));

  // Die Uhr läuft mit, wie im Echtbetrieb
  const timer = setInterval(() => {
    if (store.now() !== now && !document.querySelector('.sheet')) ctx.rerender({ smooth: true });
  }, 10000);
  return () => clearInterval(timer);
}
