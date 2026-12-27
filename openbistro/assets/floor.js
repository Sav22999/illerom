/** How a room is drawn, for who works in it (tables.js) and for who arranges it (rooms.js): places and sizes are in squares of the floor. */
import { h, put, icon } from './ui.js';

/** Where the chairs go, all around the table: [x, y] of the middle, in squares from its corner. */
function chairSpots(tb) {
  const { w, h: d, chairs: n, shape } = tb;
  if (!n) return [];
  if (shape === 'round' || shape === 'oval') return Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2; return [w / 2 + Math.cos(a) * (w / 2 + 0.42), d / 2 + Math.sin(a) * (d / 2 + 0.42)]; });
  if (shape === 'counter') return Array.from({ length: n }, (_, i) => (w >= d ? [((i + 0.5) * w) / n, d + 0.42] : [w + 0.42, ((i + 0.5) * d) / n])); // stools on one side
  // on the sides, as many as their length asks for: the two long ones first
  const sides = [[w, (k) => [k * w, -0.42]], [w, (k) => [k * w, d + 0.42]], [d, (k) => [-0.42, k * d]], [d, (k) => [w + 0.42, k * d]]];
  const on = [0, 0, 0, 0];
  const order = w >= d ? [0, 1, 2, 3] : [2, 3, 0, 1];
  for (let i = 0; i < n; i++) on[order.reduce((best, s) => ((on[s] + 1) / sides[s][0] < (on[best] + 1) / sides[best][0] - 1e-9 ? s : best), order[0])]++;
  return sides.flatMap(([, at], s) => Array.from({ length: on[s] }, (_, i) => at((i + 0.5) / on[s])));
}

export const place = (el, tb, room) => {
  el.style.cssText = `left:${(tb.x / room.w) * 100}%;top:${(tb.y / room.h) * 100}%;width:${(tb.w / room.w) * 100}%;height:${(tb.h / room.h) * 100}%;--turn:${tb.angle}deg`;
};
/** The table as a button: its top, its chairs, and what is written on it. */
export function tableButton(tb, room, { cls = '', label, lines = [], ic = null, ...o }) {
  const b = h('button', { type: 'button', 'aria-label': label, ...o });
  b.className = `tb ${tb.shape} ${cls}${tb.w < 5 ? ' small' : ''}`;
  const u = (x, of) => `${(x / of) * 100}%`;
  put(b, h('span.tb-body', { 'aria-hidden': 'true' }, chairSpots(tb).map(([x, y]) => h('i', { style: `left:${u(x, tb.w)};top:${u(y, tb.h)};width:${u(0.9, tb.w)};height:${u(0.9, tb.h)}` })), h('span.tb-top')),
    h('span.tb-text', { 'aria-hidden': 'true' }, ic ? icon(ic) : null, h('b', tb.name), lines.map((x) => h('small', x))));
  place(b, tb, room);
  return b;
}
export const floorPlan = (room, ...kids) => h('div.plan', { style: `--cols:${room.w};--rows:${room.h}` }, kids);
