/** How a room is drawn, for who works in it (tables.js) and for who arranges it (rooms.js): places and sizes are in squares of the floor. */
import { h, put, icon, stepper } from './ui.js';
import { t } from './i18n.js';

/** Where the chairs go, all around the table: [x, y] of the middle, in squares from its corner, and where their back is turned, in degrees from the top. */
function chairSpots(tb) {
  const { w, h: d, chairs: n, shape } = tb;
  if (!n) return [];
  if (shape === 'round' || shape === 'oval') return Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2; return [w / 2 + Math.cos(a) * (w / 2 + 0.42), d / 2 + Math.sin(a) * (d / 2 + 0.42), (Math.atan2(Math.sin(a) / d, Math.cos(a) / w) * 180) / Math.PI + 90]; });
  if (shape === 'counter') return Array.from({ length: n }, (_, i) => (w >= d ? [((i + 0.5) * w) / n, d + 0.42, 180] : [w + 0.42, ((i + 0.5) * d) / n, 90])); // stools on one side
  // on the sides, as many as their length asks for: the two long ones first
  const sides = [[w, (k) => [k * w, -0.42, 0]], [w, (k) => [k * w, d + 0.42, 180]], [d, (k) => [-0.42, k * d, 270]], [d, (k) => [w + 0.42, k * d, 90]]];
  const on = [0, 0, 0, 0];
  const order = w >= d ? [0, 1, 2, 3] : [2, 3, 0, 1];
  for (let i = 0; i < n; i++) on[order.reduce((best, s) => ((on[s] + 1) / sides[s][0] < (on[best] + 1) / sides[best][0] - 1e-9 ? s : best), order[0])]++;
  return sides.flatMap(([, at], s) => Array.from({ length: on[s] }, (_, i) => at((i + 0.5) / on[s])));
}

export const place = (el, tb, room) => {
  el.style.cssText = `left:${(tb.x / room.w) * 100}%;top:${(tb.y / room.h) * 100}%;width:${(tb.w / room.w) * 100}%;height:${(tb.h / room.h) * 100}%;--turn:${tb.angle}deg`;
};
/** How chairs and tables are drawn: chosen by the venue (colors.js), as classes on the plan. The first ones are the usual. */
export const LOOKS = { chairs: ['full', 'round', 'arc', 'line', 'none'], tops: ['thin', 'thick', 'double', 'flat'], corners: ['soft', 'sharp', 'round'] };
let look = null;
export const setLook = (x) => { look = x; };
export function lookOn(el, x) {
  for (const [k, all] of Object.entries(LOOKS)) for (const y of all.slice(1)) el.classList.toggle(`${k}-${y}`, x?.[k] === y);
  return el;
}
const drawing = (tb, chair = null) => { const u = (x, of) => `${(x / of) * 100}%`; return h('span.tb-body', { 'aria-hidden': 'true' }, chairSpots(tb).map(([x, y, a], n) => h('i', { class: chair?.(n + 1)[0] || '', style: `left:${u(x, tb.w)};top:${u(y, tb.h)};width:${u(0.9, tb.w)};height:${u(0.9, tb.h)};--face:${a}deg` }, chair?.(n + 1)[1] ? h('span', chair(n + 1)[1]) : null)), h('span.tb-top')); };
/** A table and its chairs, small, only to be looked at. */
export function tablePicture(tb, x) {
  const room = { w: tb.w + 2.4, h: tb.h + 2.4 }, b = h(`span.tb.free.${tb.shape}`, drawing(tb));
  place(b, { ...tb, x: 1.2, y: 1.2, angle: 0 }, room);
  return lookOn(h('span.plan.mini', { 'aria-hidden': 'true', style: `--cols:${room.w};--rows:${room.h}` }, b), x);
}
/** The table as a button: its top, its chairs, and what is written on it. chair(n): the class and the text of the chair number n. */
export function tableButton(tb, room, { cls = '', label, lines = [], ic = null, chair = null, ...o }) {
  const b = h('button', { type: 'button', 'aria-label': label, ...o });
  b.className = `tb ${tb.shape} ${cls}${tb.w < 5 ? ' small' : ''}`;
  put(b, drawing(tb, chair),
    h('span.tb-text', { 'aria-hidden': 'true' }, ic ? icon(ic) : null, h('b', tb.name), lines.map((x) => h('small', x))));
  place(b, tb, room);
  return b;
}
export const floorPlan = (room, ...kids) => lookOn(h('div.plan', { style: `--cols:${room.w};--rows:${room.h}` }, kids), look);

// ------------------------------------------------------------------ shared tables: every chair has its number

/** 3–5, 8 */
export const seatList = (seats) => seats.reduce((out, n) => { const last = out.at(-1); if (last && last[1] === n - 1) last[1] = n; else out.push([n, n]); return out; }, []).map(([a, b]) => (a === b ? a : b === a + 1 ? `${a}, ${b}` : `${a}–${b}`)).join(', ');
export const seatsText = (seats) => t(seats.length === 1 ? 'one_seat' : 'the_seats', { n: seatList(seats) });

/** n free seats, side by side if there are: as the server does (take_seats in lib/rooms.php). */
function freeSeats(tb, taken, n) {
  const free = Array.from({ length: tb.places }, (_, i) => i + 1).filter((x) => !taken.has(x));
  for (let i = 0; i + n <= free.length; i++) if (free[i + n - 1] - free[i] === n - 1) return free.slice(i, i + n);
  return free.slice(0, n);
}

/** Choosing the seats of a party: by number of people, or one by one. .seats is what has been chosen. */
export function seatPicker(tb, taken, start) {
  const room = tb.places - taken.size;
  let mine = new Set(Array.isArray(start) ? start : freeSeats(tb, taken, Math.max(1, Math.min(start, room))));
  const drawing = h('div.seat-plan', { 'aria-hidden': 'true' }), grid = h('div.seats', { role: 'group', 'aria-label': t('seats') });
  const many = stepper(t('how_many'), mine.size, 1, room);
  const tell = () => box.dispatchEvent(new Event('change'));
  const flip = (n) => { if (taken.has(n)) return; if (!mine.delete(n)) mine.add(n); many.value = mine.size || 1; draw(); tell(); };
  function draw() {
    const plan = lookOn(floorPlan({ w: tb.w + 2, h: tb.h + 2 }), null); // chairs with their number: always whole
    const b = tableButton({ ...tb, x: 1, y: 1, angle: 0, chairs: tb.places }, { w: tb.w + 2, h: tb.h + 2 }, { cls: 'free', chair: (n) => [taken.has(n) ? 'off' : mine.has(n) ? 'mine' : '', String(n)], tabindex: '-1' });
    b.querySelectorAll('i').forEach((el, i) => el.addEventListener('click', () => flip(i + 1)));
    plan.append(b);
    put(drawing, plan);
    put(grid, Array.from({ length: tb.places }, (_, i) => h('button.seat', { type: 'button', disabled: taken.has(i + 1), 'aria-pressed': String(mine.has(i + 1)), 'aria-label': t('one_seat', { n: i + 1 }), onclick: () => { flip(i + 1); grid.children[i].focus(); } }, String(i + 1))));
  }
  many.addEventListener('change', () => { const n = Number(many.value); if (Number.isInteger(n) && n > 0 && n !== mine.size) { mine = new Set(freeSeats(tb, taken, Math.min(n, room))); draw(); tell(); } });
  const box = h('div.stack', many, drawing, grid);
  Object.defineProperty(box, 'seats', { get: () => [...mine].sort((a, b) => a - b) });
  draw();
  return box;
}
