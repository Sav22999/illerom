/**
 * This browser is a shared device of a venue: a tablet at the till, one in the kitchen. Everyone taps their name and types
 * the PIN; left alone it locks again. The server decides the same thing by itself (lib/venues.php): here it only shows.
 */
import { h, put, add, icon, btn, primary, dialog, toast, errText, errorBox, loading, notFound, face, hour, job, memberTile, tile, title, empty, loc, setZone } from './ui.js';
import { t, getLang } from './i18n.js';
import { S, api, take, forget } from './store.js';
import { brand, version, themeChoice, langChoice, route, sections, frame, helpUrl } from './app.js';
import { DAILY } from './pages.js';
import { pinDialog } from './pin.js';

let touched = 0; // last time somebody used the page
let pinged = 0;
let timer = 0;
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { touched = Date.now(); }, { passive: true });

let turn = 0;
const state = (d) => { take(d); if (!S.device?.member) history.replaceState(null, '', '#/'); route(); };

export function screen(root, tab = '', sub = '') {
  clearInterval(timer);
  turn++;
  const { venue, member } = S.device;
  document.documentElement.lang = loc();
  setZone(venue.timezone);
  document.title = `${venue.name} · OpenBistro`;
  const clock = h('time.clock');
  const tick = () => { clock.textContent = hour(); };
  tick();
  const page = h('main.main.kiosk', { id: 'main', tabindex: '-1' });
  const head = h('sav-header.top', { sticky: true, breakpoint: 1 }, brand(), h('div.hact', { slot: 'actions' }, clock, h('span.wide', btn(null, { icon: 'help', label: t('help'), title: t('help'), appearance: 'ghost', href: helpUrl(), target: '_blank' })), h('span' + (member ? '.wide' : ''), themeChoice()), member ? primary(t('lock'), { icon: 'lock', size: 'lg', onclick: lock }) : null));
  const v = member ? { ...venue, base: '#', role: member.role } : null;
  const on = member && venue.status === 'active';
  const items = on ? sections(v).filter(([k]) => k === '' || DAILY[k]) : [];
  root.classList.toggle('with-side', !!on);
  put(root, head, on ? frame(member.name, items, '#', tab) : null, page, h('footer.foot', h('div.foot-in', h('span.muted', `${venue.name} · ${S.device.name} · `, version()), member ? h('span.slim', themeChoice(true)) : null, langChoice(route)))); // on a phone the theme leaves its place to the button that locks
  if (venue.status !== 'active') put(page, empty('lock', t('suspended'), t('suspended_text')));
  else if (member) { if (tab && items.some(([k]) => k === tab)) section(page, v, tab, sub); else work(page, v, member, items); }
  else people(page, venue);

  touched = pinged = Date.now();
  timer = setInterval(async () => {
    tick();
    if (!S.device?.member) return;
    if (!S.device.keepOpen && Date.now() - touched > venue.lockMinutes * 60000) { lock().catch(() => {}); return; }
    if (touched > pinged && Date.now() - pinged > 30000) {
      pinged = Date.now();
      try { await api('device.ping', {}); } catch (e) { if (e.code !== 'network') again(); }
    }
  }, 5000);
}

/** Asks the server how things are: the device may have been locked, or disconnected, from elsewhere. */
async function again() {
  forget();
  state(await api('auth.me'));
}
async function lock() {
  try { state(await api('device.lock', {})); } catch (e) { if (e.code === 'network') throw e; await again(); }
}

/** Locked: who are you? */
function people(page, venue) {
  const list = S.device.staff;
  scrollTo({ top: 0 });
  put(page, title(venue.name, 1, { subtitle: t('who_are_you') }),
    h('div.people', list.map((m) => h('button.person', { type: 'button', onclick: (e) => enter(page, m, e.currentTarget) }, face(m.name, 64), h('strong', m.name), h('span.muted', job(m)),
      m.hasPin ? h('span.pin', { role: 'img', 'aria-label': t('with_pin'), title: t('with_pin') }, icon('key')) : null))));
}

/** Somebody has touched their name: who has a PIN types it, the others are in. */
async function enter(page, m, button) {
  if (m.hasPin) { pad(page, m); return; }
  if (m.pinNeeded) { dialog({ title: t('pin_first'), body: h('p', t('pin_first_text')), actions: [{ label: t('close') }] }); return; }
  if (button.disabled) return;
  button.disabled = true;
  try { state(await api('device.unlock', { member: m.id })); } catch (e) {
    button.disabled = false;
    if (['pin_asked', 'pin_needed', 'device_unknown', 'not_found'].includes(e.code)) again(); else toast(errText(e), 'danger');
  }
}

/** The keypad of the PIN: large keys, and the keyboard works too. */
function pad(page, m) {
  let pin = '';
  let busy = false;
  const dots = h('div.dots', { role: 'status', 'aria-live': 'polite' });
  const err = h('sav-alert', { variant: 'danger', hidden: true });
  const ok = h('button.key.ok', { type: 'button', 'aria-label': t('enter'), onclick: () => send() }, icon('arrow-right'));
  const draw = () => {
    put(dots, Array.from({ length: Math.max(4, pin.length) }, (_, i) => h('i' + (i < pin.length ? '.on' : ''))));
    dots.setAttribute('aria-label', t('digits_typed', { n: pin.length }));
    ok.disabled = pin.length < 4;
  };
  const type = (k) => { if (busy) return; err.hidden = true; if (k === 'del') pin = pin.slice(0, -1); else if (pin.length < 6) pin += k; draw(); };
  const send = async () => {
    if (busy || pin.length < 4) return;
    busy = true;
    try { state(await api('device.unlock', { member: m.id, pin })); } catch (e) {
      pin = '';
      busy = false;
      if (e.code === 'device_unknown' || e.code === 'not_found') { again(); return; }
      err.textContent = errText(e);
      err.hidden = false;
      draw();
    }
  };
  const key = (k) => h('button.key', { type: 'button', onclick: () => type(k) }, k);
  const back = btn(t('back'), { icon: 'arrow-left', appearance: 'ghost', size: 'lg', onclick: () => { people(page, S.device.venue); } });
  const box = h('div.pad', { tabindex: '-1' }, h('div.pad-who', face(m.name, 72), title(m.name, 1, { subtitle: job(m), align: 'center' })), dots, err,
    h('div.keys', [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => key(String(n))), h('button.key.soft', { type: 'button', 'aria-label': t('delete_digit'), onclick: () => type('del') }, icon('delete')), key('0'), ok), back);
  box.addEventListener('keydown', (e) => {
    if (/^\d$/.test(e.key)) type(e.key); else if (e.key === 'Backspace') type('del'); else if (e.key === 'Escape') people(page, S.device.venue); else if (e.key === 'Enter' && !e.target.closest('button,sav-button')) send(); else return;
    e.preventDefault();
  });
  draw();
  put(page, box);
  scrollTo({ top: 0 });
  box.focus({ preventScroll: true });
}

/** One of the sections of the daily work, the same pages of an account. */
async function section(page, v, tab, sub) {
  const mine = turn, live = () => mine === turn;
  const box = h('div.page');
  put(page, loading());
  try { await DAILY[tab](box, v, sub, live); } catch (e) {
    if (!live()) return;
    if (['device_locked', 'device_unknown', 'unauthenticated'].includes(e?.code)) { again(); return; }
    put(box, e?.code === 'not_found' ? notFound() : errorBox(e));
    if (!e?.code) console.error(e);
  }
  if (!live()) return;
  put(page, box);
  scrollTo({ top: 0 });
}

/** Unlocked: where to go. */
function work(page, v, m, items) {
  const off = () => dialog({ title: t('leave_device'), body: h('p', t('leave_device_text')), actions: [{ label: t('cancel') }, { label: t('disconnect'), danger: true, run: async () => { await api('device.leave', {}); forget(); toast(t('device_left')); location.hash = '#/'; route(); } }] });
  put(page);
  add(page, h('div.row.head', memberTile(m), title(t('hello', { name: m.name }), 1, { subtitle: job(m) })),
    h('nav.doors', { 'aria-label': t('work') }, items.filter(([k]) => k).map(([k, ic, label], i) => h('a.door', { href: '#/' + k }, tile(ic, (i % 4) + 1, true), h('strong', label)))),
    h('section.stack.tight', { 'aria-label': t('settings') }, title(t('settings'), 2), h('div.row.wrap',
      btn(t('security'), { icon: 'key', size: 'lg', onclick: () => { pinDialog({ has: m.hasPin, needed: m.pinNeeded, ask: true }, async (x) => state(await api('device.pin', x))); } }),
      ['owner', 'manager'].includes(m.role) ? btn(t('leave_device'), { icon: 'tablet', size: 'lg', onclick: () => { off(); } }) : null)));
}
