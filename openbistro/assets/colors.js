/** The colours of the states of the tables, and how tables and chairs are drawn: how the choices of the venue are applied, and the card of the settings where they are made. */
import { h, put, btn, title } from './ui.js';
import { t } from './i18n.js';
import { floorPlan, tableButton, tablePicture, lookOn, setLook, LOOKS } from './floor.js';

/** Those of OpenBistro; one that has not been changed is not kept, so that it follows the theme. */
const ORIGINAL = { free: '#ffffff', taken: '#1f4b57', ready: '#ffc94d', asks: '#ff6b52', booked: '#ff6b52' };
const NAMES = { free: 'free', taken: 'taken', ready: 'ready_to_serve', asks: 'needs_you', booked: 'booked' };

const rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16) / 255);
const linear = (x) => rgb(x).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
const light = (x) => { const [r, g, b] = linear(x); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** Black or white, whichever is read better on it. */
const ink = (x) => (1.05 / (light(x) + 0.05) > (light(x) + 0.05) / 0.0625 ? '#ffffff' : '#10201f');

/** The variables read by app.css; what is not chosen goes back to the original. */
function vars(colors) {
  const out = {};
  for (const k of Object.keys(ORIGINAL)) {
    const c = colors?.[k];
    out['--c-' + k] = c || 'initial';
    out[`--c-${k}-ink`] = c ? ink(c) : 'initial';
    out[`--c-${k}-edge`] = c ? `color-mix(in oklab, ${c} 78%, ${ink(c)})` : 'initial';
  }
  return out;
}
const apply = (el, colors) => { for (const [k, x] of Object.entries(vars(colors))) if (x === 'initial' && el === document.documentElement) el.style.removeProperty(k); else el.style.setProperty(k, x); };
export function paint(colors, look) {
  setLook(look);
  apply(document.documentElement, colors);
  document.documentElement.classList.toggle('painted', !!colors);
}

// ---- two colours too close to be told apart, also by who does not see red and green
const lab = ([r, g, b]) => { const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]; };
const SEEN = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0.367, 0.861, -0.228], [0.28, 0.673, 0.047], [-0.012, 0.043, 0.969]], [[0.152, 1.053, -0.205], [0.115, 0.786, 0.099], [-0.004, -0.048, 1.052]]];
const gap = (a, b) => Math.min(...SEEN.map((m) => { const see = (x) => { const c = linear(x); return lab(m.map((row) => Math.max(0, row.reduce((s, k, i) => s + k * c[i], 0)))); }, p = see(a), q = see(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }));

/** The card of the settings: .value is what to save, {colors, look}, each null when nothing has been changed. */
export function lookCard(colors, look) {
  const now = { ...ORIGINAL, ...colors }, how = Object.fromEntries(Object.entries(LOOKS).map(([k, all]) => [k, look?.[k] || all[0]]));
  const preview = h('div', { 'aria-hidden': 'true', inert: true }), near = h('sav-alert', { variant: 'warning', hidden: true });
  const value = () => { const out = Object.fromEntries(Object.entries(now).filter(([k, x]) => x.toLowerCase() !== ORIGINAL[k])); return Object.keys(out).length ? out : null; };
  const style = () => { const out = Object.fromEntries(Object.entries(how).filter(([k, x]) => x !== LOOKS[k][0])); return Object.keys(out).length ? out : null; };
  const room = { w: 31, h: 7 };
  const body = h('div.stack');
  function draw() {
    apply(body, value());
    const states = Object.keys(ORIGINAL);
    put(preview, floorPlan(room, states.map((k, i) => tableButton({ name: String(i + 1), places: 4, chairs: 4, shape: ['square', 'round', 'square', 'round', 'square'][i], angle: 0, x: 1.5 + i * 6, y: 1.5, w: 4, h: 4 }, room, { cls: k === 'booked' ? 'free booked' : k, label: '', lines: [], tabindex: '-1' }))));
    lookOn(preview.firstChild, how);
    for (const [b, k, x] of ways) { b.setAttribute('aria-pressed', String(how[k] === x)); lookOn(b.querySelector('.plan'), { ...how, [k]: x }); }
    const fills = states.filter((k) => k !== 'booked'), close = fills.flatMap((a, i) => fills.slice(i + 1).map((b) => [a, b])).find(([a, b]) => gap(now[a], now[b]) < 0.085);
    near.hidden = !close;
    if (close) near.textContent = t('colors_near', { a: t(NAMES[close[0]]), b: t(NAMES[close[1]]) });
  }
  // every way is shown with the other two as they are now
  const ways = [];
  const choose = (k) => h('div.stack.tight', h('strong', t('look_' + k)), h('div.shapes', { role: 'group', 'aria-label': t('look_' + k) }, LOOKS[k].map((x) => {
    const b = h('button.shape', { type: 'button', onclick: () => { how[k] = x; draw(); } }, tablePicture({ w: 3, h: 3, chairs: 4, shape: 'square' }, how), t(`look_${k}_${x}`));
    ways.push([b, k, x]);
    return b;
  })));
  const looks = Object.keys(LOOKS).map(choose);
  const picks = Object.keys(ORIGINAL).map((k) => {
    const p = h('sav-color-picker', { label: t(NAMES[k]), value: now[k], required: true, 'sheet-on-mobile': true, help: k === 'booked' ? t('booked_edge') : null });
    for (const e of ['input', 'change']) p.addEventListener(e, () => { const x = String(p.value || ''); if (/^#[0-9a-f]{6}$/i.test(x)) { now[k] = x.toLowerCase(); draw(); } });
    return [k, p];
  });
  const back = btn(t('colors_back'), { icon: 'undo', onclick: () => { for (const [k, p] of picks) { now[k] = ORIGINAL[k]; p.value = ORIGINAL[k]; } for (const k of Object.keys(LOOKS)) how[k] = LOOKS[k][0]; draw(); } });
  draw();
  put(body, title(t('table_colors'), 2, { subtitle: t('table_colors_t') }), preview, h('sav-grid', { min: '8.5rem' }, picks.map(([, p]) => p)), near, looks, h('div.row', back));
  const card = h('sav-card', body);
  Object.defineProperty(card, 'value', { get: () => ({ colors: value(), look: style() }) });
  return card;
}
