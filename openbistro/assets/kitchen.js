/**
 * The screens of the kitchen and of the bar: one ticket for each order, the oldest first, with how long it has been waiting.
 * A tap on a dish says that it is ready, another tap takes it back; what is ready waits to be served.
 */
import { h, put, add, icon, btn, primary, title, empty, badge, toast, iconBtn, watch, minutes, elapsed, clockTime, tabs } from './ui.js';
import { t } from './i18n.js';
import { api } from './store.js';
import { orderName } from './tables.js';
import { changesOf } from './dish.js';
import { installed } from './native.js';

const STATION = 'openbistro-station', SOUND = 'openbistro-sound'; // chosen on this screen
const LATE = [10, 20]; // minutes: yellow, then red

let audio = null;
/** Two short notes: no file to load, and it works offline. */
function ring() {
  audio ||= new AudioContext();
  audio.resume?.();
  [660, 880].forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + i * 0.18;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.35, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.4);
    o.connect(g).connect(audio.destination);
    o.start(at);
    o.stop(at + 0.42);
  });
}

export async function page(box, v, sub, live) {
  let d = await api('kitchen', null, { venue: v.id });
  if (!live()) return;
  let station = localStorage.getItem(STATION) || (['kitchen', 'bar'].includes(v.role) ? v.role : 'all');
  let sound = localStorage.getItem(SOUND) === '1';
  const mine = (l) => station === 'all' || l.station === station;
  const waiting = () => new Set(d.orders.flatMap((o) => o.lines.filter((l) => mine(l) && l.status === 'sent').map((l) => l.id + (l.changed || ''))));
  let known = waiting();
  const name = title(t(v.role === 'bar' ? 'st_bar' : 'kitchen'), 1);
  const grid = h('div.tickets'), ready = h('section.stack.tight'), count = h('span');

  const say = async (ids, status) => { await api('line.status', { venue: v.id, ids, status }); await load(true); };
  const load = async (force = false) => { const n = await api('kitchen', null, { venue: v.id, rev: force ? '' : d.rev }); if (!n.same) d = n; else if (Date.now() - drawn < 20000) return false; draw(); return !n.same; }; // the minutes go on also when nothing changes

  let drawn = 0;
  function draw() {
    drawn = Date.now();
    const now = waiting();
    if (sound && [...now].some((id) => !known.has(id))) ring();
    known = now;
    const todo = [], done = [];
    for (const o of d.orders) {
      const lines = o.lines.filter(mine);
      if (lines.some((l) => ['sent', 'held', 'cancelled'].includes(l.status))) todo.push([o, lines]);
      else if (lines.length) done.push([o, lines]);
    }
    const start = ([, ls]) => ls.filter((l) => l.status === 'sent').map((l) => l.sent).sort()[0] || '9';
    todo.sort((a, b) => (start(a) < start(b) ? -1 : 1));
    put(count, now.size ? t(now.size === 1 ? 'one_to_make' : 'n_to_make', { n: now.size }) : t('nothing_to_make'));
    if (installed) name.setAttribute('subtitle', count.textContent);
    put(grid, todo.length ? todo.map(([o, ls]) => ticket(o, ls)) : h('sav-card.wide', empty('chef-hat', t('kitchen_empty'), t('kitchen_empty_text'))));
    put(ready, done.length ? [title(t('ready_to_serve')), h('div.tickets', done.map(([o, ls]) => ticket(o, ls)))] : null);
  }

  function ticket(o, lines) {
    const sent = lines.filter((l) => l.status === 'sent'), up = lines.filter((l) => l.status === 'ready');
    const since = sent.map((l) => l.sent).sort()[0];
    const m = since ? minutes(since) : 0;
    const state = !sent.length ? (up.length ? 'up' : 'quiet') : m >= LATE[1] ? 'late' : m >= LATE[0] ? 'slow' : 'fresh';
    const courses = [...new Set(lines.map((l) => l.course))];
    return h('article.tk.' + state,
      h('header', h('h2', orderName(o)), h('span', d.numbers && o.tableName ? o.code : null, o.due ? t('for_time', { time: clockTime(o.due) }) : null, since ? h('b', icon('clock'), ' ', elapsed(since)) : up.length ? h('b', t('line_ready')) : null)),
      o.note ? h('p.tk-note', icon('alert-triangle'), ' ', o.note) : null,
      courses.map((c) => [courses.length > 1 ? h('p.tk-course', t('course_n', { n: c })) : null, lines.filter((l) => l.course === c).map(row)]),
      h('footer', sent.length ? primary(t(sent.length > 1 ? 'all_ready' : 'ready'), { icon: 'check', size: 'lg', block: true, onclick: async () => { await say(sent.map((l) => l.id), 'ready'); toast(t('ready_said', { name: orderName(o) })); } }) : null,
        !sent.length && up.length ? btn(t('mark_served'), { icon: 'check-check', size: 'lg', block: true, onclick: () => say(up.map((l) => l.id), 'served') }) : null));
  }

  const row = (l) => {
    const can = ['sent', 'ready'].includes(l.status);
    const b = h('button.tk-line.' + l.status, { type: 'button', disabled: !can, 'aria-pressed': can ? String(l.status === 'ready') : null, onclick: async () => { b.disabled = true; try { await say([l.id], l.status === 'sent' ? 'ready' : 'sent'); } finally { b.disabled = false; } } },
      h('b.q', l.qty + '×'), h('span.line-t', h('strong', l.name), changesOf(l), l.note ? h('small.note', l.note) : null, l.changed ? badge(t('dish_changed'), 'warning') : null,
        l.status === 'held' ? h('small', t('waits_course')) : l.status === 'cancelled' ? h('small', t('line_cancelled')) : station === 'all' && l.station === 'bar' ? h('small.muted', t('st_bar')) : null), l.status === 'ready' ? icon('check') : null);
    return b;
  };

  const which = tabs(t('station'), station, [['all', t('st_all')], ['kitchen', t('st_kitchen')], ['bar', t('st_bar')]], grid, (x) => { station = x; localStorage.setItem(STATION, station); known = waiting(); draw(); });
  const bell = iconBtn('volume-off', t('sound_off'), () => { sound = !sound; localStorage.setItem(SOUND, sound ? '1' : '0'); if (sound) ring(); drawBell(); }, { size: 'lg', appearance: 'outline' });
  const drawBell = () => { bell.setAttribute('icon', sound ? 'volume-2' : 'volume-off'); const w = t(sound ? 'sound_on' : 'sound_off'); bell.setAttribute('label', w); bell.title = w; };
  drawBell();
  if (installed) add(box, h('div.page-head', h('div.tt', name, bell), which), h('p.sr', { role: 'status' }, count), grid, ready);
  else add(box, h('div.page-head', h('div.tt', name), h('div.row.wrap', which, bell)), h('p.muted', { role: 'status' }, count), grid, ready);
  draw();
  watch(box, () => load());
  // the screen of a kitchen does not go to sleep
  try { const lock = await navigator.wakeLock?.request('screen'); const id = setInterval(() => { if (box.isConnected) return; lock?.release(); clearInterval(id); }, 5000); } catch { /* not allowed here */ }
}
