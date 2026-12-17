/** Helpers of the interface: every control is a SavComponent (Tilt style). */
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
export const icon = (name, attrs = {}) => h('sav-icon', { name, 'aria-hidden': 'true', ...attrs });

export const errText = (e) => { const k = 'err_' + (e?.code || ''); return has(k) ? t(k) : t('err_server'); };
export const toast = (msg, variant = 'success') => window.Sav?.toast(msg, { variant, placement: 'bottom-start', duration: 4000 });
export const fail = (e) => { toast(errText(e), 'danger'); if (!e?.code) console.error(e); };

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
export const face = (name, size = 36) => h('sav-avatar', { label: name, 'aria-hidden': 'true', style: `--size:${size}px;--sav-color-neutral:hsl(${hue(name)} 55% 42%)` });
const loc = () => (getLang() === 'it' ? 'it-IT' : 'en-GB');
export const day = (iso) => (iso ? new Intl.DateTimeFormat(loc(), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso)) : '');
export const money = (v) => new Intl.NumberFormat(loc(), { style: 'currency', currency: 'EUR', minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(v);
export const people = (n) => (n === 1 ? t('one_person') : t('n_people', { n }));

export const go = (x) => { if (location.hash === x) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = x; };
export const field = (label, value, o = {}) => h('sav-input', { label, value: value ?? '', ...o });
/** Enter in a field of the box presses the button. */
export const onEnter = (box, b) => { box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.localName === 'sav-input') b.click(); }); return box; };
export const loading = () => h('div.loading', h('sav-spinner', { label: t('loading') }));
export const notFound = () => empty('search', t('nf_title'), t('nf_text'), btn(t('home'), { href: '#/' }));
export const errorBox = (e) => empty('alert-triangle', t('err_title'), errText(e), btn(t('retry'), { onclick: () => location.reload() }));
