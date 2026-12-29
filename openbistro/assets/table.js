/** The page of a table (t/<code>): the order made by the customers, what has arrived so far, the waiter and the bill. Its texts come with the page. */
import { timesOpen } from './times.js';

const main = document.getElementById('menu');
const C = JSON.parse(main.dataset.table), T = C.t;
const h = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== false && v !== undefined) n.setAttribute(k, v === true ? '' : v); n.append(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false)); return n; };
await customElements.whenDefined('sav-dialog');
const fmt = new Intl.NumberFormat(C.locale, { style: 'currency', currency: C.currency, minimumFractionDigits: C.digits, maximumFractionDigits: C.digits });
const money = (n) => fmt.format(n / 10 ** C.digits);
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);

async function call(route, body, query = {}) {
  let r;
  try {
    r = await fetch(`${C.api}?${new URLSearchParams({ r: route, ...query })}`, { method: body ? 'POST' : 'GET', headers: { 'X-Lang': C.lang, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  } catch { throw { code: 'network' }; }
  const d = await r.json().catch(() => ({ error: 'server' }));
  if (!d.ok) throw { code: d.error || 'server' };
  return d;
}
const words = (e) => T.e[e?.code] || T.e.server;
const toast = (text, variant = 'success') => window.Sav?.toast(text, { variant, placement: 'bottom-start', duration: 5000 });
const button = (text, attrs, run) => { const b = h('sav-button', { appearance: 'outline', size: 'lg', ...attrs }, text); b.addEventListener('click', async () => { if (b.loading) return; const p = run(b); if (p?.then) { b.loading = true; try { await p; } catch (e) { toast(words(e), 'danger'); } finally { b.loading = false; } } }); return b; };
function dialog(label, body, foot = []) {
  const d = h('sav-dialog', { label, 'sheet-on-mobile': true, style: '--width:min(30rem, calc(100vw - 2rem))' }, h('div', { class: 'stack' }, body), foot.map((b) => { b.slot = 'footer'; return b; }));
  d.addEventListener('sav-after-hide', (e) => { if (e.target === d) d.remove(); });
  document.body.append(d);
  d.show();
  return d;
}

// ---- the order that is being made: it stays on this phone until it is sent
const KEY = 'openbistro-table-' + C.token;
let cart = [];
try { cart = JSON.parse(sessionStorage.getItem(KEY) || '[]').filter((l) => C.items[l.item]); } catch { /* a new one */ }
const priceOf = (l) => C.items[l.item].options.reduce((s, g) => s + g.choices.filter((c) => l.options.some(([a, b]) => a === g.name && b === c.name)).reduce((x, c) => x + c.price, 0), C.items[l.item].price);
const bar = h('div', { class: 'order-bar', hidden: true });
document.body.append(bar);
function keep() { try { sessionStorage.setItem(KEY, JSON.stringify(cart)); } catch { /* private window */ } draw(); }
function draw() {
  const n = cart.reduce((s, l) => s + l.qty, 0);
  bar.hidden = !n;
  document.body.classList.toggle('ordering', n > 0);
  if (n) bar.replaceChildren(h('div', { class: 'page' }, button(`${T.send_n} · ${n} · ${money(cart.reduce((s, l) => s + priceOf(l) * l.qty, 0))}`, { variant: 'primary', appearance: 'solid', block: true, icon: 'shopping-bag' }, () => { review(); })));
  for (const a of document.querySelectorAll('[data-add]')) { const k = cart.filter((l) => l.item === Number(a.dataset.add)).reduce((s, l) => s + l.qty, 0), b = a.firstElementChild; if (b) { b.textContent = k ? `${T.add} (${k})` : T.add; b.setAttribute('aria-label', fill(T.add_one, { d: C.items[a.dataset.add]?.name || '' })); } }
}

/** Some dishes can be ordered only at some times: outside them the button gives way to two words. The server has the last word. */
const now = (id) => timesOpen(C.items[id]?.times, C.timezone);
function hours() { for (const a of document.querySelectorAll('[data-add]')) { const on = now(a.dataset.add); a.closest('.item').classList.toggle('later', !on); a.dataset.off = on ? '' : T.not_now; } }

/** “Senza grana”, but “Senza Grana Padano” as it was written. */
const without = (x) => fill(T.without, { x: /^\p{Lu}\P{Lu}*$/u.test(x) ? x[0].toLowerCase() + x.slice(1) : x });
const alike = (l) => JSON.stringify([l.item, l.options, l.leftOut || [], l.note]);
/** Equal dishes are one line, where the first of them is. */
function gather() { const seen = new Map(); cart = cart.filter((l) => { const k = alike(l), y = seen.get(k); if (y) { y.qty = Math.min(20, y.qty + l.qty); return false; } seen.set(k, l); return true; }); }

/** A dish to add; or one that is already in the order (old), to change it: of several equal ones, also only some. */
function choose(id, old = null) {
  const i = C.items[id], can = i.ingredients;
  const has = (g, c) => (old ? old.options.some(([a, b]) => a === g.name && b === c.name) : g.required && !g.many && c === g.choices[0]);
  const picks = (label, kids, attrs = {}) => h('sav-chip-group', { 'aria-label': label, ...attrs }, kids);
  const groups = i.options.map((g) => [g, picks(g.name, g.choices.map((c) => h('sav-chip', { value: c.name, size: 'lg', selected: has(g, c) }, c.price ? `${c.name} +${money(c.price)}` : c.name)), { multiple: g.many, required: g.required && !g.many })]);
  const chosen = () => groups.flatMap(([g, box]) => (Array.isArray(box.value) ? box.value : [box.value]).filter(Boolean).map((x) => [g.name, String(x)]));
  const out = can.length ? picks(T.leave_out, can.map((n) => h('sav-chip', { value: n, size: 'lg', variant: 'danger', selected: !!old?.leftOut?.includes(n) })), { multiple: true }) : null;
  const leftOut = () => can.filter((n) => out.value.includes(n));
  const say = () => { for (const c of out?.children || []) { const n = c.getAttribute('value'); c.textContent = c.hasAttribute('selected') ? without(n) : n; } };
  const which = old?.qty > 1 ? h('sav-radio-group', { class: 'one-of', appearance: 'buttons', 'aria-label': T.which, value: 'all' }, h('sav-radio', { value: 'all' }, h('span', {}, fill(T.all_n, { n: old.qty }))), h('sav-radio', { value: 'some' }, h('span', {}, old.qty > 2 ? T.only_some : T.only_one))) : null;
  const many = h('sav-number-input', { label: T.how_many, value: 1, min: 1, max: Math.max(1, (old?.qty || 2) - 1), hidden: true });
  const only = () => (which?.value === 'some' ? Math.min(old.qty - 1, Math.max(1, Number(many.value) || 1)) : 0);
  const qty = h('sav-number-input', { label: T.how_many, value: old?.qty || 1, min: 1, max: 20 });
  const count = () => only() || Math.min(20, Math.max(1, Number(qty.value) || 1));
  const note = h('sav-input', { label: T.note, maxlength: 200, placeholder: T.note_ph, autocomplete: 'off', value: old?.note || '' });
  const add = button('', { variant: 'primary', appearance: 'solid' }, () => {
    if (groups.some(([g]) => g.required && !chosen().some(([x]) => x === g.name))) { toast(T.e.option_missing, 'warning'); return; }
    const l = { item: Number(id), qty: count(), options: chosen(), leftOut: leftOut(), note: String(note.value || '').trim() };
    if (only()) { old.qty -= l.qty; cart.splice(cart.indexOf(old) + 1, 0, l); } else if (old) Object.assign(old, l); else cart.push(l);
    gather();
    keep();
    d.hide();
    if (old) review();
  });
  const tell = () => { say(); qty.hidden = only() > 0; many.hidden = !only() || old.qty === 2; add.textContent = `${old ? T.done : T.add} · ${money(priceOf({ item: id, options: chosen() }) * count())}`; };
  for (const x of [qty, many, which, out, ...groups.map(([, box]) => box)]) x?.addEventListener('change', () => requestAnimationFrame(tell));
  const part = (label, hint, box) => h('div', { class: 'stack tight' }, h('strong', { class: 'small' }, label, hint ? ' ' : null, hint ? h('span', { class: 'muted' }, hint) : null), box);
  const d = dialog(i.name, [which ? part(T.which, '', [which, many]) : null, groups.map(([g, box]) => part(g.name, g.many ? T.any : T.choose, box)), out ? part(T.leave_out, '', out) : null, qty, note, h('p', { class: 'muted small' }, T.staff)].filter(Boolean), [button(T.cancel, {}, () => { d.hide(); if (old) review(); }), add]);
  tell();
  requestAnimationFrame(tell);
}

function review() {
  const list = h('div', { class: 'cart' }), sum = h('p', { class: 'sum' }), err = h('sav-alert', { variant: 'danger', hidden: true });
  const lines = () => {
    list.replaceChildren(...cart.map((l) => h('div', { class: 'cart-line' }, h('div', {}, h('strong', {}, C.items[l.item].name), now(l.item) ? null : h('sav-badge', { variant: 'warning', appearance: 'soft' }, T.not_now), h('span', { class: 'muted small' }, [...l.options.map(([, x]) => x), ...(l.leftOut || []).map(without), l.note].filter(Boolean).join(' · '))), h('span', { class: 'price' }, money(priceOf(l) * l.qty)),
      h('div', { class: 'count' }, button('', { icon: 'minus', label: l.qty === 1 ? T.remove : '−1', size: 'md' }, () => { if (l.qty > 1) l.qty--; else cart = cart.filter((x) => x !== l); keep(); if (cart.length) lines(); else d.hide(); }), h('b', {}, String(l.qty)), button('', { icon: 'plus', label: '+1', size: 'md' }, () => { l.qty = Math.min(20, l.qty + 1); keep(); lines(); }),
        button(T.change, { icon: 'edit', size: 'md', class: 'change', 'aria-label': `${T.change}: ${C.items[l.item].name}` }, () => { d.hide(); choose(l.item, l); })))));
    sum.replaceChildren(h('span', {}, T.total), h('strong', {}, money(cart.reduce((s, l) => s + priceOf(l) * l.qty, 0))));
  };
  const send = button(T.send, { variant: 'primary', appearance: 'solid', icon: 'send' }, async () => {
    err.hidden = true;
    try {
      const n = await call('guest.order', { token: C.token, lines: cart });
      cart = [];
      keep();
      state(n);
      d.hide();
      const waits = n.lines.some((l) => l.status === 'asked');
      toast(`${T.sent}. ${waits ? T.sent_t : T.sent_t2}`);
      scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { err.textContent = words(e); err.hidden = false; if (['item_gone', 'item_sold_out'].includes(e?.code)) setTimeout(() => location.reload(), 4000); }
  });
  const d = dialog(T.your, [list, sum, h('p', { class: 'muted small' }, T.staff), err], [button(T.close, {}, () => { d.hide(); }), send]);
  lines();
}

// ---- what the table has ordered, the waiter, the bill
const box = document.querySelector('.so-far'), calls = document.querySelector('.calls');
let was = '';
/** How the total is made: the dishes, what the venue adds to them, the discount. Here it is only read. */
function sums(d) {
  const row = (label, amount, more = null) => h('p', {}, h('span', {}, label, more ? h('small', { class: 'muted' }, ' ' + more) : null), amount === null ? null : h('span', {}, money(amount)));
  const each = (c) => fill(T.each, { a: money(c.each) });
  const rows = d.charges.filter((c) => c.amount || c.kind === 'person').map((c) => { const name = (C.second && c.name2) || c.name || T[c.key]; return c.kind === 'percent' ? row(`${name} ${new Intl.NumberFormat(C.locale).format(c.each)}%`, c.amount) : c.kind === 'bill' ? row(name, c.amount) : d.people ? row(name, c.amount, `${d.people} × ${money(c.each)}`) : row(name, null, `${each(c)}: ${T.to_count}`); });
  if (d.discount) rows.push(row(T.subtotal, d.total + d.discount), row(d.percent ? [T.discount, h('small', { class: 'muted under' }, fill(T.discount_pc, { n: d.percent }))] : T.discount, -d.discount));
  return h('div', { class: 'so-sums' }, rows.length ? [row(T.dishes, d.dishes), rows] : null, h('p', { class: 'sum' }, h('span', {}, T.total), h('strong', {}, money(d.total))));
}
function state(d) {
  const now = JSON.stringify(d);
  if (now === was) return;
  was = now;
  box.hidden = !d.lines.length;
  if (d.lines.length) box.replaceChildren(h('h2', {}, T.so_far), d.number ? h('p', { class: 'your-n' }, T.number, ' ', h('b', {}, d.number)) : '', h('div', { class: 'so-lines' }, d.lines.map((l) => h('div', { class: l.status }, h('b', {}, `${l.qty}×`), h('span', { class: 'grow' }, l.name, l.options.length + l.leftOut.length ? h('small', { class: 'muted' }, [...l.options, ...l.leftOut.map(without)].join(', ')) : null), h('sav-badge', { appearance: 'soft', variant: { asked: 'warning', ready: 'warning', sent: 'primary', served: 'success' }[l.status] || 'neutral' }, T.s[l.status]), h('span', { class: 'price' }, l.status === 'cancelled' ? '—' : money(l.price * l.qty))))), d.total ? sums(d) : '', d.lines.some((l) => l.status === 'asked') ? h('p', { class: 'muted small' }, T.not_yet) : '');
  const ring = (what, text, icon) => button(text, { icon, disabled: d.calls === what }, async () => { state(await call('guest.call', { token: C.token, what })); toast(what === 'bill' ? T.called_bill : T.called_waiter); });
  calls.hidden = false;
  calls.replaceChildren(ring('waiter', T.waiter, 'bell-ring'), ...(d.open && d.total ? [ring('bill', T.bill, 'receipt')] : []));
}
for (const a of document.querySelectorAll('[data-add]')) a.append(button(T.add, { size: 'md', icon: 'plus' }, () => { choose(a.dataset.add); }));
draw();
hours();
/** The page follows the kitchen: every few seconds while it is in front. */
async function look() { hours(); if (!document.hidden) { try { state(await call('guest.table', null, { token: C.token })); } catch (e) { if (e?.code === 'not_found') { location.reload(); return; } } } setTimeout(look, 4000); }
look();
document.addEventListener('visibilitychange', () => { if (!document.hidden) call('guest.table', null, { token: C.token }).then(state).catch(() => {}); });
