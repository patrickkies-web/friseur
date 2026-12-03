// Mein Platz: Jede Person im Team wählt sich auf ihrem Gerät einmal per PIN aus
// und sieht danach nur noch die eigenen Gäste, mit großen Knöpfen für nasse Hände.

import * as store from '../store.js';
import * as D from '../dates.js';
import { t, tn, tc } from '../i18n.js';
import { h, put, icon, avatar, toast, openSheet, closeSheet, sheetHead } from '../ui.js';
import { firstName, call, noShow, arrive, queueOf, phase, span, stampInfo, nowActions, actionSheet, dayTimeline } from '../live.js';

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
  const msg = h('p', { class: 'pin__msg', role: 'status' }, t('Demo: Die PIN von {person} ist {pin}.', { person: firstName(p), pin: p.pin }));
  const paint = () => [...dots.children].forEach((d, i) => d.classList.toggle('is-on', i < code.length));
  const press = k => {
    if (k === 'del') code = code.slice(0, -1);
    else if (code.length < 4) code += k;
    paint();
    if (code.length < 4) return;
    if (code === p.pin) {
      setDeviceStaff(p.id);
      closeSheet();
      toast(t('Hallo {person}. Dieses Gerät merkt sich das.', { person: firstName(p) }));
      ctx.rerender({ smooth: true });
      return;
    }
    msg.textContent = t('Die PIN passt nicht. Versuch es nochmal.');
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
    sheetHead(t('Hallo {person}', { person: firstName(p) }), t('Gib deine vierstellige PIN ein.')),
    dots, msg,
    h('div', { class: 'pin__pad' },
      ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(k => key(k)),
      h('span'), key('0'), key('del', t('Letzte Ziffer löschen')))),
  { label: t('PIN eingeben'), onClose: () => document.removeEventListener('keydown', onKey) });
}

/* ---------- Ansicht ---------- */

export function render(root, ctx) {
  const s = store.get();
  const me = store.staffById(deviceStaff());

  if (!me) {
    put(root,
      h('header', { class: 'head' }, h('div', null,
        h('h1', { class: 'title' }, t('Wer bist du?')),
        h('p', { class: 'sub' }, t('Wähl dich einmal aus. Dieses Gerät merkt sich das, danach siehst du nur noch deine eigenen Gäste.')))),
      h('div', { class: 'whoami' }, s.staff.map(p => h('button', { class: 'whoami__item', type: 'button', onclick: () => pinSheet(ctx, p) },
        avatar(p, 72), h('strong', null, firstName(p)), h('span', { class: 'muted' }, tc(p.role))))),
      s.staff.length ? null : h('p', { class: 'empty card' }, t('Noch niemand im Team. Die Inhaberin legt das Team in der Zentrale an.')));
    return;
  }

  const t0 = D.today();
  const now = store.now();
  const plan = store.dayPlan(me.id, t0);
  const mine = store.apptsOn(t0).filter(a => a.staffId === me.id);
  const cur = mine.find(a => a.status === 'active');
  const queue = queueOf(me.id);   // wer schon da ist, steht vorn
  const next = queue[0];
  const doneN = mine.filter(a => a.status === 'done' || a.status === 'noshow').length;
  const working = plan && !plan.sick && plan.r.length;
  const later = cur ? queue : queue.slice(1);

  let focus;
  if (cur) {
    const end = cur.start + cur.dur;
    focus = h('section', { class: 'card wash mine', style: { viewTransitionName: 'a-' + cur.id } },
      h('h2', { class: 'mine__label' }, t('Gerade bei dir')),
      h('p', { class: 'mine__name' }, cur.name),
      h('p', null, `${tc(cur.label)}, ${t('seit {zeit}', { zeit: span(Math.max(0, now - cur.start)) })}${end > now ? ', ' + t('noch etwa {zeit}', { zeit: span(end - now) }) : ''}`),
      stampInfo(cur),
      nowActions(cur, now));
  } else if (next) {
    const u = phase(next, now);
    const due = !next.here && (u.level === 'due' || u.level === 'late');
    const soon = next.here || next.start <= now + 30;
    focus = h('section', { class: 'card wash mine' + (next.here ? ' is-here' : ''), style: { viewTransitionName: 'a-' + next.id } },
      h('h2', { class: 'mine__label' }, next.here ? t('Ist da, als Nächstes') : t('Als Nächstes')),
      h('p', { class: 'mine__name' }, next.name),
      h('p', null, `${tc(next.label)}, ${t('{zeit} Uhr', { zeit: D.time(next.start) })} `, h('span', { class: `mine__when q--${u.level}` }, u.text)),
      soon ? h('div', { class: 'now__actions' },
        h('div', { class: 'now__main' },
          h('button', { class: 'btn btn--ink btn--xl', type: 'button', onclick: () => call(next) }, icon('bell', 22), t('{name} aufrufen', { name: next.name.split(' ')[0] })),
          h('button', { class: 'iconbtn iconbtn--line', type: 'button', 'aria-label': t('Mehr Möglichkeiten'), onclick: () => actionSheet(next) }, icon('more', 20))),
        next.here ? null : h('div', { class: 'mine__two' },
          h('button', { class: 'btn btn--here', type: 'button', onclick: () => arrive(next) }, icon('check', 18), t('Ist da')),
          due ? h('button', { class: 'btn btn--line', type: 'button', onclick: () => noShow(next) }, t('Nicht erschienen')) : null))
        : h('div', { class: 'now__actions' },
          h('p', { class: 'muted' }, t('Bis dahin hast du Zeit. Kommt der Gast früher, tipp auf „Ist da".')),
          h('div', { class: 'mine__two' },
            h('button', { class: 'btn btn--here', type: 'button', onclick: () => arrive(next) }, icon('check', 18), t('Ist da')),
            h('button', { class: 'btn btn--line', type: 'button', onclick: () => actionSheet(next) }, t('Alle Möglichkeiten')))));
  } else {
    focus = h('section', { class: 'card wash mine' },
      h('p', { class: 'mine__name' }, plan?.sick ? t('Gute Besserung') : !working ? t('Heute hast du frei') : mine.length ? t('Alle sind versorgt') : t('Heute ist bei dir nichts gebucht')),
      h('p', null, plan?.sick ? t('Du bist für heute krank gemeldet. Deine Termine sieht die Zentrale.')
        : !working ? t('Unten siehst du, wann du wieder dran bist.') : mine.length ? t('Für heute wartet niemand mehr auf dich. Schönen Feierabend!') : t('Neue Termine erscheinen hier von selbst.')));
  }

  put(root,
    h('header', { class: 'me' },
      avatar(me, 56),
      h('div', { class: 'row__main' },
        h('h1', { class: 'title' }, t('Hallo {person}', { person: firstName(me) })),
        h('p', { class: 'sub' }, plan?.sick ? t('Heute krank gemeldet')
          : working ? t('Heute {zeiten} Uhr, {fertig} von {alle} Gästen erledigt', { zeiten: plan.r.map(D.span).join(', '), fertig: doneN, alle: mine.length }) : t('Heute frei'))),
      h('span', { class: 'clock clock--static num', 'aria-label': t('Uhrzeit {zeit}', { zeit: D.time(now) }) }, h('strong', null, D.time(now)))),

    focus,

    later.length ? h('section', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, cur ? t('Danach') : t('Später')),
        h('p', { class: 'muted' }, tn(later.length, '{n} Gast wartet noch auf dich', '{n} Gäste warten noch auf dich'))),
      h('div', { class: 'rows' }, later.slice(0, 5).map(a => {
        const u = phase(a, now);
        return h('button', { class: 'row row--btn', type: 'button', onclick: () => actionSheet(a) },
          h('strong', { class: 'appt__time num' }, D.time(a.start)),
          h('span', { class: 'row__main' }, h('strong', null, a.name), h('span', { class: 'muted' }, tc(a.label))),
          h('span', { class: `mine__when q--${u.level}` }, u.text));
      }))) : null,

    dayTimeline(ctx, me, now, cal, { title: t('Mein Tag') }),

    h('button', { class: 'btn btn--fog', type: 'button', onclick: () => {
      setDeviceStaff(null);
      toast(t('Abgemeldet. Wähl aus, wer hier arbeitet.'));
      ctx.rerender({ smooth: true });
    } }, t('Nicht {person}? Abmelden', { person: firstName(me) })));

  // Die Uhr läuft mit, wie im Echtbetrieb
  const timer = setInterval(() => {
    if (store.now() !== now && !document.querySelector('.sheet')) ctx.rerender({ smooth: true });
  }, 10000);
  return () => clearInterval(timer);
}
