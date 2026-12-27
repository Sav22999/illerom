/** Helpers of the interface: every control is a SavComponent (Soft style). */
import { has, t, getLang } from './i18n.js';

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

/** dialog({title, body, actions: [{label, primary, danger, run}], width}); run returning false keeps it open, an error is shown inside. */
export function dialog({ title, body, actions = [], width = '30rem', onclose }) {
  const d = h('sav-dialog', { label: title, style: `--width:min(${width}, calc(100vw - 2rem))`, 'sheet-on-mobile': true });
  const err = h('sav-alert', { variant: 'danger', hidden: true, class: 'dlg-err' });
  d.append(...clean([body]), err);
  for (const a of actions) {
    const b = h('sav-button', { slot: 'footer', variant: a.danger ? 'danger' : a.primary ? 'primary' : 'neutral', appearance: a.primary || a.danger ? 'solid' : 'outline' }, a.label);
    b.addEventListener('click', async () => {
      if (b.loading) return;
      b.loading = true;
      err.hidden = true;
      try { if ((await a.run?.()) !== false) d.hide(); } catch (e) { err.textContent = errText(e); err.hidden = false; } finally { b.loading = false; }
    });
    d.append(b);
  }
  document.body.append(d);
  d.addEventListener('sav-after-hide', (e) => { if (e.target !== d) return; d.remove(); onclose?.(); });
  customElements.whenDefined('sav-dialog').then(() => d.show());
  return d;
}
/** A question with its action: errors stay in the dialog. */
export const ask = (title, text, label, run, { danger = false, body = null } = {}) => dialog({ title, width: '28rem', body: [h('p', text), body], actions: [{ label: t('cancel') }, { label, danger, primary: !danger, run }] });

/** A real heading with the look of the style. */
export const title = (text, level = 2, o = {}) => h('sav-heading', { level, size: level === 1 ? 2 : 4, ...o }, text);
/** A row with something before it, a line under it and something at its end; with href it is a link. */
export const item = (text, { prefix, suffix, ...o } = {}) => { for (const [k, v] of [['prefix', prefix], ['suffix', suffix]]) for (const n of [v].flat().filter(Boolean)) n.slot = k; return h('sav-list-item', o, prefix, text, suffix); };
export const badge = (text, variant = 'neutral') => h('sav-badge', { variant, appearance: 'soft' }, text);

export const empty = (ic, heading, text, ...kids) => h('sav-empty-state', { icon: ic, heading, text: text || '' }, ...kids);
const hue = (n) => [...(n || '')].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 360, 7);
export const face = (name, size = 36) => h('sav-avatar', { label: name, 'aria-hidden': 'true', style: `--size:${size}px;--h:${hue(name)}` });
export const loc = () => (getLang() === 'it' ? 'it-IT' : 'en-GB');
export const day = (iso) => (iso ? new Intl.DateTimeFormat(loc(), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso)) : '');
export const moment = (iso) => (iso ? new Intl.DateTimeFormat(loc(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : '');
export const hour = () => new Intl.DateTimeFormat(loc(), { hour: '2-digit', minute: '2-digit' }).format(new Date());

/** The icon and the name of a kind of venue, and of a role. */
export const KINDS = { restaurant: 'utensils', pizzeria: 'pizza', bar: 'martini', cafe: 'coffee', pub: 'beer', streetfood: 'truck', other: 'store' };
export const ROLES = { owner: 'crown', manager: 'briefcase', waiter: 'concierge-bell', kitchen: 'chef-hat', bar: 'wine', cashier: 'banknote' };
export const kind = (k) => t('kind_' + k);
export const role = (r) => t('role_' + r);
/** What somebody does inside their area: known jobs are translated, the others are as they were written. */
export const JOBS = { waiter: ['headwaiter', 'waiter', 'runner', 'sommelier', 'host'], kitchen: ['chef', 'souschef', 'cook', 'commis', 'pizzaiolo', 'pastry', 'dishwasher'], bar: ['barmanager', 'bartender', 'barista', 'barback'] };
export const job = (m) => (m.job ? (has('job_' + m.job) ? t('job_' + m.job) : m.job) : role(m.role));
/** A coloured square with an icon, like the tiles of the logo: 1 coral, 2 yellow, 3 teal, 4 cream. */
export const tile = (ic, color = 3, big = false) => h('span.tile.c' + color + (big ? '.big' : ''), { 'aria-hidden': 'true' }, icon(ic));
export const roleTile = (r) => tile(ROLES[r], { owner: 2, manager: 3, waiter: 1, kitchen: 4, bar: 1, cashier: 2 }[r]);
/** A field that chooses among [value, text, description]. */
export const select = (label, value, options, o = {}) => h('sav-select', { label, value, 'sheet-on-mobile': true, ...o }, options.map(([v, text, desc]) => h('option', { value: v, 'data-description': desc }, text)));
export const kindSelect = (value) => select(t('kind'), value, Object.keys(KINDS).map((k) => [k, kind(k)]), { required: true, placeholder: t('kind_ph') });

export const go = (x) => { if (location.hash === x) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = x; };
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

const digits = (cur) => new Intl.NumberFormat('en', { style: 'currency', currency: cur }).resolvedOptions().maximumFractionDigits;
export const money = (n, cur) => new Intl.NumberFormat(loc(), { style: 'currency', currency: cur }).format(n / 10 ** digits(cur));
/** The number as it is written in a field: 12,50 or 12.50. */
export const plain = (n, cur) => new Intl.NumberFormat(loc(), { useGrouping: false, minimumFractionDigits: digits(cur), maximumFractionDigits: digits(cur) }).format(n / 10 ** digits(cur));
export function cents(text, cur) {
  const d = digits(cur);
  const x = String(text ?? '').replace(/\s/g, '').replace(',', '.');
  if (!new RegExp(`^\\d{1,7}(\\.\\d{0,${d}})?$`).test(x)) throw Object.assign(new Error('price'), { code: 'price_invalid' });
  return Math.round(Number(x) * 10 ** d);
}
const symbol = (cur) => new Intl.NumberFormat(loc(), { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find((p) => p.type === 'currency').value;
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
export const toggle = (label, on, help) => h('sav-switch', { checked: !!on, help }, label);
/** A button of only an icon, with its name for who cannot see it. */
export const iconBtn = (ic, label, onclick, o = {}) => btn(null, { icon: ic, label, title: label, appearance: 'ghost', onclick, ...o });
/** A field to look for something, that says what is written while typing. */
export function searchField(label, run) {
  const f = h('sav-search', { placeholder: label, 'aria-label': label, live: true, 'min-chars': 1 });
  const tell = () => run(String(f.value || '').trim().toLowerCase());
  f.addEventListener('sav-search', tell);
  f.addEventListener('input', tell);
  return f;
}
export const same = (a) => a.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// ------------------------------------------------------------------ screens that follow what the others do

/** Runs every few seconds while the box is on the page, nobody has a dialog open and the page is in front. */
export function watch(box, seconds, run) {
  let busy = false, shown = false;
  const id = setInterval(async () => {
    if (!box.isConnected) { if (shown) clearInterval(id); return; }
    shown = true;
    if (busy || document.hidden || document.querySelector('sav-dialog[open]')) return;
    busy = true;
    try { await run(); } catch (e) { if (['device_locked', 'device_unknown', 'unauthenticated'].includes(e?.code)) { clearInterval(id); fail(e); } else if (e?.code !== 'network') console.warn(e); } finally { busy = false; }
  }, seconds * 1000);
}
export const minutes = (iso, now = Date.now()) => Math.max(0, Math.floor((now - new Date(iso)) / 60000));
export const elapsed = (iso) => { const m = minutes(iso); return m < 60 ? t('n_min', { n: m }) : t('n_hours', { h: Math.floor(m / 60), m: String(m % 60).padStart(2, '0') }); };
export const clockTime = (iso) => (iso ? new Intl.DateTimeFormat(loc(), { hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : '');
export const stepper = (label, value, min, max, o = {}) => h('sav-number-input', { label, value, min, max, 'decrease-label': t('less'), 'increase-label': t('one_more'), ...o });
