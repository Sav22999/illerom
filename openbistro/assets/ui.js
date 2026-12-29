/** Helpers of the interface: every control is a SavComponent (Soft style). */
import { has, t, getLang } from './i18n.js';
import { installed, leave, slim, travel } from './native.js';

/** h('div.row', {onclick}, children…) */
export function h(sel, ...kids) {
  const [tag, ...cls] = sel.split('.');
  const n = document.createElement(tag || 'div');
  if (cls.length) n.className = cls.join(' ');
  if (kids[0] && typeof kids[0] === 'object' && !(kids[0] instanceof Node) && !Array.isArray(kids[0])) {
    for (const [k, v] of Object.entries(kids.shift())) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else if (k === 'class') n.className += ' ' + v;
      else n.setAttribute(k, v === true ? '' : v);
    }
  }
  n.append(...clean(kids));
  return n;
}
const clean = (kids) => kids.flat(5).filter((x) => x !== null && x !== undefined && x !== false);
export const put = (box, ...kids) => { box.replaceChildren(...clean(kids)); return box; };
export const add = (box, ...kids) => { box.append(...clean(kids)); return box; };
export const icon = (name, attrs = {}) => h('sav-icon', { name, 'aria-hidden': 'true', ...attrs });

export const errText = (e) => { const k = 'err_' + (e?.code || ''); return has(k) ? t(k) : t('err_server'); };
export const toast = (msg, variant = 'success') => window.Sav?.toast(msg, { variant, placement: 'bottom-start', duration: 4000 });
export const fail = (e) => { toast(errText(e), 'danger'); if (['device_locked', 'device_unknown', 'unauthenticated'].includes(e?.code)) dispatchEvent(new Event('openbistro-out')); if (!e?.code) console.error(e); };

/** btn('label', {icon, variant, onclick…}): while an async onclick runs the button is busy. */
export function btn(label, o = {}) {
  const { onclick, variant = 'neutral', appearance = 'outline', size = 'md', ...rest } = o;
  const b = h('sav-button', { variant, appearance, size, ...rest }, label);
  if (onclick) b.addEventListener('click', async () => { if (b.loading) return; const r = onclick(b); if (r?.then) { b.loading = true; try { await r; } catch (x) { fail(x); } finally { b.loading = false; } } });
  return b;
}
export const primary = (label, o = {}) => btn(label, { variant: 'primary', appearance: 'solid', ...o });

/**
 * dialog({title, body, actions: [{label, primary, danger, run}], width}); run returning false keeps it open, an error is shown inside.
 * On a phone the app has no button that only closes a sheet, but in a question (sure): there are the ×, a finger down and "back".
 */
export function dialog({ title, body, actions = [], width = '30rem', onclose, sure = false }) {
  if (slim() && !sure) actions = actions.filter((a) => a.run || a.primary || a.danger);
  const d = h('sav-dialog', { label: title, style: `--width:min(${width}, calc(100vw - 2rem))`, 'sheet-on-mobile': true });
  const err = h('sav-alert', { variant: 'danger', hidden: true, class: 'dlg-err' });
  d.append(...clean([body]), err);
  d.classList.toggle('bare', !actions.length);
  for (const a of actions) {
    const b = h('sav-button', { slot: 'footer', variant: a.danger ? 'danger' : a.primary ? 'primary' : 'neutral', appearance: a.primary || a.danger ? 'solid' : 'outline' }, a.label);
    b.addEventListener('click', async () => {
      if (b.loading) return;
      b.loading = true;
      err.hidden = true;
      try { if ((await a.run?.()) !== false) d.hide(); } catch (e) { err.textContent = errText(e); err.hidden = false; requestAnimationFrame(() => err.scrollIntoView({ block: 'nearest', behavior: 'smooth' })); } finally { b.loading = false; }
    });
    d.append(b);
  }
  document.body.append(d);
  if (installed) { // what has been typed is not lost to a tap outside, or to "back"
    let typed = false;
    d.addEventListener('input', (e) => { if (['sav-input', 'sav-textarea'].includes(e.target.localName)) typed = true; });
    d.addEventListener('sav-request-close', (e) => { if (e.target !== d || !typed || !actions.length || ['close-button', 'button'].includes(e.detail.source)) return; e.preventDefault(); ask(t('unsaved_q'), t('unsaved_any'), t('unsaved_go'), () => { d.hide(); }, { danger: true }); });
  }
  d.addEventListener('sav-after-hide', (e) => { if (e.target !== d) return; d.remove(); onclose?.(); });
  customElements.whenDefined('sav-dialog').then(() => d.show());
  return d;
}
/** A question with its action: errors stay in the dialog. */
export const ask = (title, text, label, run, { danger = false, body = null } = {}) => dialog({ title, width: '28rem', body: [h('p', text), body], sure: true, actions: [{ label: t('cancel') }, { label, danger, primary: !danger, run }] });

/** A real heading with the look of the style. */
export const title = (text, level = 2, o = {}) => h('sav-heading', { level, size: level === 1 ? 2 : 4, ...o }, text);
/** A row with something before it, a line under it and something at its end; with href it is a link. */
export const item = (text, { prefix, suffix, ...o } = {}) => { for (const [k, v] of [['prefix', prefix], ['suffix', suffix]]) for (const n of [v].flat().filter(Boolean)) n.slot = k; return h('sav-list-item', o, prefix, text, suffix); };
export const badge = (text, variant = 'neutral') => h('sav-badge', { variant, appearance: 'soft' }, text);

export const empty = (ic, heading, text, ...kids) => h('sav-empty-state', { icon: ic, heading, text: text || '' }, ...kids);
const hue = (n) => [...(n || '')].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 360, 7);
export const face = (name, size = 36) => h('sav-avatar', { label: name, 'aria-hidden': 'true', style: `--size:${size}px;--h:${hue(name)}` });
export const loc = () => (getLang() === 'it' ? 'it-IT' : 'en-GB');
let zone; // of the venue on the screen: its hours are the same on every device, wherever one looks from
export const setZone = (z) => { zone = z || undefined; };
export const day = (iso) => (iso ? new Intl.DateTimeFormat(loc(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: zone }).format(new Date(iso)) : '');
export const moment = (iso) => (iso ? new Intl.DateTimeFormat(loc(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: zone }).format(new Date(iso)) : '');
export const hour = () => new Intl.DateTimeFormat(loc(), { hour: '2-digit', minute: '2-digit', timeZone: zone }).format(new Date());

/** The icon and the name of a kind of venue, and of a role. */
export const KINDS = { restaurant: 'utensils', pizzeria: 'pizza', bar: 'martini', cafe: 'coffee', pub: 'beer', streetfood: 'truck', other: 'store' };
export const ROLES = { owner: 'crown', manager: 'briefcase', waiter: 'concierge-bell', kitchen: 'chef-hat', bar: 'wine', cashier: 'banknote' };
export const kind = (k) => t('kind_' + k);
export const role = (r) => t('role_' + r);
/** What somebody does inside their area: known jobs are translated, the others are as they were written. */
export const JOBS = { waiter: ['headwaiter', 'waiter', 'runner', 'sommelier', 'host'], kitchen: ['chef', 'souschef', 'cook', 'commis', 'pizzaiolo', 'pastry', 'dishwasher'], bar: ['barmanager', 'bartender', 'barista', 'barback'] };
export const job = (m) => (m.figure ? m.figure.name : m.job ? (has('job_' + m.job) ? t('job_' + m.job) : m.job) : role(m.role));
/** A coloured square with an icon, like the tiles of the logo: 1 coral, 2 yellow, 3 teal, 4 cream. */
export const tile = (ic, color = 3, big = false) => h('span.tile.c' + color + (big ? '.big' : ''), { 'aria-hidden': 'true' }, icon(ic));
export const roleTile = (r) => tile(ROLES[r], { owner: 2, manager: 3, waiter: 1, kitchen: 4, bar: 1, cashier: 2 }[r]);
export const linear = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
/** Black or white, whichever is read better on a colour (#rrggbb). */
export const ink = (x) => { const [r, g, b] = linear(x), l = 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05; return 1.05 / l > l / 0.0625 ? '#ffffff' : '#10201f'; };
/** The figures a venue makes for itself: a name, an icon and a colour over one of the roles. The icons are the FIGURE_ICONS of lib/venues.php. */
export const FIGURE_ICONS = ['wine', 'martini', 'beer', 'coffee', 'grape', 'pizza', 'soup', 'salad', 'fish', 'beef', 'wheat', 'croissant', 'cake-slice', 'ice-cream-cone', 'flame', 'utensils', 'chef-hat', 'hand-platter', 'concierge-bell', 'door-open',
  'star', 'crown', 'briefcase', 'banknote', 'key-round', 'shield', 'bike', 'truck', 'car', 'package', 'sparkles', 'washing-machine', 'wrench', 'headset', 'mic', 'camera', 'megaphone', 'languages', 'graduation-cap', 'flower-2', 'leaf', 'heart'];
export function figureTile(f, big = false) {
  const x = tile(f.icon, 'x', big);
  x.style.cssText = `background:${f.color};color:${ink(f.color)}`;
  return x;
}
/** Somebody in a list: the tile and the name of their figure, or of their role. */
export const memberTile = (m) => (m.figure ? figureTile(m.figure) : roleTile(m.role));
export const position = (m) => m.figure?.name || role(m.role);
/** A field that chooses among [value, text, description]. */
export const select = (label, value, options, o = {}) => h('sav-select', { label, value, 'sheet-on-mobile': true, ...o }, options.map(([v, text, desc]) => h('option', { value: v, 'data-description': desc }, text)));
export const kindSelect = (value) => select(t('kind'), value, Object.keys(KINDS).map((k) => [k, kind(k)]), { required: true, placeholder: t('kind_ph') });

export const go = (x) => { if (location.hash === x) dispatchEvent(new HashChangeEvent('hashchange')); else travel(x); };
/** The top of a page: the row of the title, what can be done there, and the main action. Installed, what can be done is in the row of the title, only as icons on a phone. */
export const pageHead = (row, acts, main = null) => h('div.page-head', installed ? [add(row, acts), main] : [row, h('div.row.wrap', acts, main)]);
export const act = (label, o) => btn(h('span.txt', label), { label, title: label, size: 'lg', ...o });
/** Another screen in the place of this one: "back" does not go through it again. */
export const instead = (x) => { history.replaceState(history.state, '', x); dispatchEvent(new HashChangeEvent('hashchange')); };
/** The arrow of a screen: to the one it belongs to. arrow() is its button. */
export const goBack = (x) => leave(() => travel(x, true));
export const arrow = (x, o = {}) => iconBtn('arrow-left', t('back'), () => { if (typeof x === 'function') leave(x); else goBack(x); }, { class: 'arrow', ...o });
export const field = (label, value, o = {}) => h('sav-input', { label, value: value ?? '', ...o });
/** Enter in a field of the box presses the button. */
export const onEnter = (box, b) => { box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.localName === 'sav-input') b.click(); }); return box; };
export const loading = () => h('div.loading', h('sav-spinner', { label: t('loading') }));
export const notFound = () => empty('search', t('nf_title'), t('nf_text'), btn(t('home'), { href: '#/' }));
export function errorBox(e) {
  if (e?.code === 'network') addEventListener('online', () => location.reload(), { once: true }); // a tablet on the wall gets back by itself
  return empty('alert-triangle', t('err_title'), errText(e), btn(t('retry'), { onclick: () => location.reload() }));
}

// ------------------------------------------------------------------ amounts: always whole numbers, in cents (or in the smallest unit of the currency)

/** The currencies whose prices do not have two decimals: the same list is in lib/venues.php (CURRENCY_DIGITS), because browsers do not agree on it. */
const NO_DECIMALS = 'AFN ALL AMD BIF CLP COP DJF GNF IDR IQD IRR ISK JPY KHR KMF KPW KRW LAK LBP MGA MMK MNT PYG RSD RWF SOS SYP TZS UGX UZS VND VUV XAF XOF XPF YER'.split(' '), THREE_DECIMALS = 'BHD JOD KWD LYD OMR TND'.split(' ');
export const digits = (cur) => (NO_DECIMALS.includes(cur) ? 0 : THREE_DECIMALS.includes(cur) ? 3 : 2);
export const money = (n, cur) => new Intl.NumberFormat(loc(), { style: 'currency', currency: cur, minimumFractionDigits: digits(cur), maximumFractionDigits: digits(cur) }).format(n / 10 ** digits(cur));
/** The number as it is written in a field: 12,50 or 12.50. */
export const plain = (n, cur) => new Intl.NumberFormat(loc(), { useGrouping: false, minimumFractionDigits: digits(cur), maximumFractionDigits: digits(cur) }).format(n / 10 ** digits(cur));
export function cents(text, cur) {
  const d = digits(cur);
  const x = String(text ?? '').replace(/\s/g, '').replace(',', '.');
  if (!new RegExp(`^\\d{1,7}(\\.\\d{0,${d}})?$`).test(x)) throw Object.assign(new Error('price'), { code: 'price_invalid' });
  return Math.round(Number(x) * 10 ** d);
}
export const symbol = (cur) => new Intl.NumberFormat(loc(), { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find((p) => p.type === 'currency').value;
/** A field for an amount; .cents reads it. */
export function priceField(label, n, cur, o = {}) {
  const f = field(label, n === null || n === undefined ? '' : plain(n, cur), { inputmode: 'decimal', autocomplete: 'off', maxlength: 11, ...o });
  f.append(h('span.muted', { slot: 'suffix' }, symbol(cur)));
  Object.defineProperty(f, 'cents', { get: () => (String(f.value).trim() === '' && !o.required ? 0 : cents(f.value, cur)) });
  return f;
}

/** Several choices to switch on and off: [value, text]. */
export const chips = (label, values, options, o = {}) => h('sav-chip-group', { 'aria-label': label, multiple: true, value: values.join(','), ...o }, options.map(([v, text]) => h('sav-chip', { value: v, size: 'lg' }, text)));
export const chosen = (g) => (Array.isArray(g.value) ? g.value : String(g.value || '').split(',')).filter(Boolean);
/**
 * One answer among a few that are always the same, one of them always chosen: a bar as wide as the page, like the tabs. options: [value, text, icon].
 * Chips stay for more answers together, for filters, and for lists that the venue writes (sizes, times), which can be long.
 */
export const oneOf = (label, value, options) => h('sav-radio-group.one-of', { appearance: 'buttons', 'aria-label': label, value }, options.map(([v, text, ic]) => h('sav-radio', { value: v }, ic ? icon(ic) : null, h('span', text))));
/**
 * The tabs of a page that has more than one view, always one of them open: [value, name, icon after the name]. Chips are for what can be
 * filtered, and for the answers of a form. What they show is `panel`, wherever it is in the page; .value is the open one, and it can be set.
 */
export function tabs(label, value, views, panel, run) {
  const box = h('sav-tabs.views', { appearance: 'segmented', 'icon-placement': 'after' }, views.map(([v, name, ic]) => h('sav-tab', { name: String(v), label: name, icon: ic, active: String(v) === String(value) })));
  let now = String(value);
  const part = (q) => box.shadowRoot?.querySelector(q);
  const wire = () => {
    part('[role=tablist]')?.setAttribute('aria-label', label);
    for (const b of box.shadowRoot?.querySelectorAll('[role=tab]') || []) if ('ariaControlsElements' in b) b.ariaControlsElements = [panel];
    const nav = part('.nav'), on = part('[aria-selected=true]');
    if (nav && on) nav.scrollLeft = Math.max(Math.min(nav.scrollLeft, on.offsetLeft - 24), on.offsetLeft + on.offsetWidth + 24 - nav.clientWidth); // the open one is always in sight
  };
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-label', label);
  Object.defineProperty(box, 'value', { get: () => now, set: (x) => { now = String(x); box.select?.(box.tabs.find((y) => y.getAttribute('name') === now), false); wire(); } });
  box.addEventListener('sav-tab-show', (e) => { if (e.target !== box || e.detail.name === now) return; now = e.detail.name; wire(); run(now); });
  requestAnimationFrame(wire);
  return box;
}
/** The name of a language, inside a sentence. */
export const langIn = (l) => new Intl.DisplayNames([getLang()], { type: 'language' }).of(l);
export const toggle = (label, on, help) => h('sav-switch', { checked: !!on, help }, label);
/** A button of only an icon, with its name for who cannot see it. */
export const iconBtn = (ic, label, onclick, o = {}) => btn(null, { icon: ic, label, title: label, appearance: 'ghost', onclick, ...o });
/** A field to look for something, that says what is written while typing. */
export function searchField(label, run) {
  const f = h('sav-search.finder', { placeholder: label, 'aria-label': label, live: true, 'min-chars': 1 });
  // the results are in the page: no list under the field, and one × only
  customElements.whenDefined('sav-search').then(() => requestAnimationFrame(() => { const i = f.native; if (!i) return; i.type = 'text'; for (const a of ['role', 'aria-autocomplete', 'aria-expanded', 'aria-controls']) i.removeAttribute(a); i.setAttribute('aria-label', label); }));
  const tell = () => run(String(f.value || '').trim().toLowerCase());
  f.addEventListener('sav-search', tell);
  f.addEventListener('input', tell);
  return f;
}
export const same = (a) => a.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// ------------------------------------------------------------------ screens that follow what the others do

/**
 * Follows what the others do: run() asks whether something is new (nearly always the answer is one line) and returns true if it was.
 * It goes on while the box is on the page, the page is in front and nobody has a dialog open; at once when the page comes back
 * to the front. After some minutes in which nothing happens and nobody touches the screen it asks less often.
 */
const PACE = 1500, IDLE_PACE = 4000, IDLE_AFTER = 3 * 60000;
let lastTouch = Date.now();
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { lastTouch = Date.now(); }, { passive: true, capture: true });
export function watch(box, run, every = PACE) {
  let timer, busy = false, shown = false, news = Date.now(), over = false;
  const next = () => { clearTimeout(timer); if (!over) timer = setTimeout(turn, Date.now() - Math.max(news, lastTouch) > IDLE_AFTER ? Math.max(every, IDLE_PACE) : every); };
  const stop = () => { over = true; clearTimeout(timer); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); };
  async function turn() {
    if (over || busy) return;
    if (!box.isConnected) { if (shown) stop(); else next(); return; }
    shown = true;
    if (document.hidden) return; // wake() goes on from here
    if (document.querySelector('sav-dialog[open]')) { next(); return; }
    busy = true;
    try { if (await run()) news = Date.now(); } catch (e) { if (['device_locked', 'device_unknown', 'unauthenticated'].includes(e?.code)) { stop(); fail(e); } else if (e?.code !== 'network') console.warn(e); } finally { busy = false; next(); }
  }
  const wake = () => { if (!document.hidden) { clearTimeout(timer); turn(); } };
  document.addEventListener('visibilitychange', wake);
  addEventListener('online', wake);
  next();
}
export const minutes = (iso, now = Date.now()) => Math.max(0, Math.floor((now - new Date(iso)) / 60000));
export const elapsed = (iso) => { const m = minutes(iso); return m < 60 ? t('n_min', { n: m }) : t('n_hours', { h: Math.floor(m / 60), m: String(m % 60).padStart(2, '0') }); };
export const clockTime = (iso) => (iso ? new Intl.DateTimeFormat(loc(), { hour: '2-digit', minute: '2-digit', timeZone: zone }).format(new Date(iso)) : '');
export const stepper = (label, value, min, max, o = {}) => h('sav-number-input', { label, value, min, max, 'decrease-label': t('less'), 'increase-label': t('one_more'), ...o });
