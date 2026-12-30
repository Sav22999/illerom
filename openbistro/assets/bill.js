/**
 * The till: the orders still open, those closed in a day with the takings, and the bill of one of them, paid whole or in parts.
 * The amounts shown before paying are worked out here as the server does (lib/bill.php), which has the last word.
 *   bill            the list of a day
 *   bill/<order>    one bill
 */
import { h, act, arrow, pageHead, put, add, icon, btn, primary, dialog, ask, title, item, badge, empty, field, select, toast, go, money, priceField, cents, plain, iconBtn, stepper, watch, elapsed, clockTime, tile, loc, searchField, same, oneOf } from './ui.js';
import { t, getLang } from './i18n.js';
import { api } from './store.js';
import { orderName, results } from './tables.js';
import { cutText, lineDiscount, linePrice } from './discount.js';
import { described, named } from './dish.js';
import { slim, swipe } from './native.js';

/** What the printed bill says about the venue: at its top, and at its end. s: {name, address, city, phone, email, website, slip}. */
export const slipTop = ({ slip: x, ...s }) => [h('p.n', s.name), [x.company, ...[['address', [s.address, s.city].filter(Boolean).join(', ')], ['phone', s.phone], ['email', s.email], ['website', String(s.website || '').replace(/^https?:\/\/|\/$/g, '')]].filter(([k]) => x.show.includes(k)).map(([, a]) => a), x.vat ? t('vat_n', { n: x.vat }) : '', ...x.more.split('\n')].filter(Boolean).map((a) => h('p', a))];
export const slipEnd = ({ slip: x }) => [x.foot.split('\n').filter(Boolean).map((a) => h('p', a)), h('p', t('not_fiscal'))];
export const METHODS = { cash: 'banknote', card: 'credit-card', voucher: 'ticket', other: 'ellipsis' };
const kept = { day: '' };

export async function page(box, v, sub, live) {
  if (sub) return bill(box, v, sub, live);
  let d = await api('bills', null, { venue: v.id, day: kept.day });
  if (!live()) return;
  const cur = v.currency;
  const out = h('div.stack.big');
  const pick = h('sav-date-picker', { 'aria-label': t('day'), value: d.day, max: d.today, 'sheet-on-mobile': true });
  const load = async (day) => { kept.day = day === d.today ? '' : day; d = await api('bills', null, { venue: v.id, day: kept.day }); pick.value = d.day; draw(); };
  const move = (n) => { const x = new Date(d.day + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return load(x.toISOString().slice(0, 10)); };
  pick.addEventListener('change', () => { if (pick.value && pick.value !== d.day) load(pick.value); });
  const next = iconBtn('chevron-right', t('day_after'), () => move(1), { size: 'lg' });
  const tips = (n) => (n ? t('and_tips', { amount: money(n, cur) }) : null);
  let wanted = '';
  const search = searchField(t('find_order'), (x) => { wanted = same(x); draw(); });
  function draw() {
    next.disabled = d.day >= d.today;
    search.hidden = !d.open.length && !d.closed.length;
    if (wanted && !search.hidden) { put(out, results(v, [...d.open, ...d.closed], wanted, (o) => `${v.base}/bill/${o.id}`)); return; }
    const total = d.takings.reduce((s, x) => s + x.amount, 0);
    put(out,
      d.open.length ? h('section.stack.tight', title(t('to_pay')), h('sav-list', { appearance: 'card' }, d.open.map((o) => item(orderName(o), { href: `${v.base}/bill/${o.id}`, prefix: tile(o.calls === 'bill' ? 'bell-ring' : o.kind === 'table' ? 'armchair' : 'shopping-bag', o.calls === 'bill' ? 1 : 3), description: [o.calls === 'bill' ? t('calls_bill') : null, o.kind === 'table' ? (o.people === 1 ? t('one_person') : t('n_people', { n: o.people })) : o.phone, elapsed(o.opened)].filter(Boolean).join(' · '), suffix: [o.paid && o.rest ? badge(t('part_paid'), 'warning') : o.total && !o.rest ? badge(t('paid'), 'success') : null, h('strong', money(o.rest || o.total, cur))] })))) : null,
      d.takings.length ? h('section.stack.tight', title(t('takings')), h('sav-grid.stats', { min: '10rem' }, h('sav-stat', { label: t('total'), value: money(total, cur), icon: 'receipt', caption: [t(d.closed.length === 1 ? 'one_bill' : 'n_bills', { n: d.closed.length }), tips(d.takings.reduce((s, x) => s + x.tips, 0))].filter(Boolean).join(' · ') }), d.takings.map((x) => h('sav-stat', { label: t('pay_' + x.method), value: money(x.amount, cur), icon: METHODS[x.method], caption: tips(x.tips) })))) : null,
      h('section.stack.tight', title(t('closed_bills')), d.closed.length ? h('sav-list', { appearance: 'card' }, d.closed.map((o) => item(orderName(o), { href: `${v.base}/bill/${o.id}`, prefix: tile('check', 4), description: [o.tableName ? t('number_n', { n: o.code }) : null, clockTime(o.closed), o.closedBy].filter(Boolean).join(' · '), suffix: h('strong', money(o.total, cur)) }))) : h('sav-card', empty('receipt', t('no_bills'), t(d.day === d.today ? 'no_bills_today' : 'no_bills_day')))));
  }
  swipe(out, (dir) => (dir > 0 && d.day >= d.today ? false : move(dir)));
  add(box, h('div.page-head', h('div.tt', title(t('bill'), 1, { subtitle: t('bill_t'), class: 'say' })), h('div.row.days', iconBtn('chevron-left', t('day_before'), () => move(-1), { size: 'lg' }), pick, next)), search, out);
  draw();
  watch(box, async () => { if (kept.day) return false; const n = await api('bills', null, { venue: v.id, rev: d.rev }); if (n.same) return false; d = n; draw(); return true; });
}

// ------------------------------------------------------------------ one bill

/** What is tax and what is not, rate by rate (lib/taxes.php). */
export const taxTable = (rows, cur) => h('div.scroll-x', h('table.table', h('thead', h('tr', h('th', t('tax')), h('th.num', t('without_tax')), h('th.num', t('tax_part')), h('th.num', t('total')))),
  h('tbody', rows.map((x) => h('tr', h('td', x.rate === null ? t('no_rate') : `${x.name} ${new Intl.NumberFormat(loc()).format(x.rate)}%`), h('td.num', x.net === null ? '–' : money(x.net, cur)), h('td.num', x.tax === null ? '–' : money(x.tax, cur)), h('td.num', money(x.gross, cur)))))));

const counts = (l) => !['asked', 'cancelled'].includes(l.status);

async function bill(box, v, id, live) {
  let d = await api('bill', null, { venue: v.id, id });
  if (!live()) return;
  let o = d.order;
  const cur = v.currency, edit = v.can.includes('bill.edit'), open = () => o.status === 'open';
  let mode = 'full', method = localStorage.getItem('openbistro-method') || 'card';
  let of = Math.max(2, o.people || 2), who = new Set(), what = new Map(), covers = 0, some = 0, shares = 0, tip = 0;
  const load = async () => { d = await api('bill', null, { venue: v.id, id }); o = d.order; draw(); };
  const call = async (r, body) => { const x = await api(r, { venue: v.id, id: o.id, ...body }); await load(); return x; };
  let head = h('div.page-head');
  const left = h('div.stack'), right = h('div.stack'), paper = h('div.receipt');

  /** A phone: what is to be done with the bill stays under the thumb until its button is in sight. */
  const dock = h('div.bar.send', { hidden: true });
  let spy = null;
  function docked(button, label) {
    spy?.disconnect();
    dock.hidden = true;
    if (!slim() || !button) return () => {};
    const b = primary(label, { size: 'lg', class: 'grow', icon: 'arrow-down', onclick: () => { button.scrollIntoView({ block: 'center', behavior: 'smooth' }); } });
    put(dock, b);
    spy = new IntersectionObserver(([x]) => { dock.hidden = x.isIntersecting || !box.isConnected; }, { rootMargin: '0px 0px -40px' });
    spy.observe(button);
    return (text) => { put(b, text); };
  }

  /** How much this payment is, as the server works it out. */
  function amount() {
    const { rest, total } = o.totals;
    if (mode === 'full') return rest;
    if (mode === 'share') return Math.floor((rest + of - 1) / of);
    if (mode === 'person') { const left = d.persons.filter((p) => !p.paid); return left.every((p) => who.has(p.person)) ? (who.size ? rest : 0) : Math.min(rest, left.filter((p) => who.has(p.person)).reduce((s, p) => s + p.amount, 0)); }
    if (mode === 'amount') return some;
    const lines = o.lines.filter(counts);
    if (![...what.values()].some(Boolean) && !covers) return 0;
    if (lines.every((l) => l.qty - l.paid - (what.get(l.id) || 0) === 0) && (!o.perPerson || covers + coversPaid() >= o.people)) return rest;
    const k = 1 + o.service / 100;
    const all = lines.reduce((s, l) => s + l.price * l.qty, 0) * k + o.perPerson * o.people;
    const sum = lines.reduce((s, l) => s + l.price * (what.get(l.id) || 0), 0) * k + covers * o.perPerson;
    return Math.min(rest, all ? Math.floor((sum * total) / all + 0.5) : 0);
  }
  const number = (n) => new Intl.NumberFormat(loc()).format(n);
  const chargeName = (c) => c.name || t(c.key);
  const chargeText = (c) => chargeName(c) + (c.kind === 'person' ? ` (${o.people}\u00a0×\u00a0${money(c.each, cur).replace(/ /g, '\u00a0')})` : c.kind === 'percent' ? ` ${number(c.each)}%` : '');
  const coversPaid = () => o.payments.filter((p) => !p.voided).reduce((s, p) => s + (p.detail.covers || 0), 0);

  const percentOff = () => (o.discountKind === 'percent' ? t('discount_pc', { n: o.discount }) : '');
  function draw() {
    const T = o.totals, lines = o.lines.filter(counts);
    document.title = `${t('bill')} · ${orderName(o)} · OpenBistro`;
    const back = () => go(open() && v.can.includes('orders') ? `${v.base}/tables/${o.id}` : `${v.base}/bill`);
    head.replaceWith(head = pageHead(h('div.row.grow.tt', arrow(back, { size: 'lg' }), title(orderName(o), 1, { subtitle: [o.tableName ? t('number_n', { n: o.code }) : null, o.closed ? t('closed_at', { time: clockTime(o.closed), name: o.closedBy }) : elapsed(o.opened)].filter(Boolean).join(' · ') })),
      [act(t('print'), { icon: 'printer', onclick: () => { print(); } }), lines.length ? act(t('mail_bill'), { icon: 'mail', onclick: () => { mail(); } }) : null, !open() && edit ? act(t('reopen'), { icon: 'undo', onclick: () => { ask(t('reopen_q'), t('reopen_text'), t('reopen'), async () => { await call('bill.reopen', {}); }); } }) : null]));
    const sum = (label, n, cls = '') => h('div.sum-row' + cls, h('span', label), h('span', money(n, cur)));
    // the cover, the fixed charges and the service: who runs the till can take one off this bill, and put it back
    const charge = (c) => h('div.sum-row.charge' + (c.off ? '.off' : ''), h('span.grow', c.off ? [h('s', chargeName(c)), ' ', badge(t('taken_off'))] : chargeText(c)), c.off ? null : h('span', money(c.amount, cur)),
      open() && edit ? iconBtn(c.off ? 'undo' : 'x', t(c.off ? 'charge_back' : 'charge_off', { name: chargeName(c) }), async () => { await call('bill.charge', { key: c.key, off: !c.off }); toast(t(c.off ? 'charge_is_back' : 'charge_is_off', { name: chargeName(c) })); }) : null);
    put(left, h('sav-card', h('div.stack',
      lines.length ? h('div.bill-lines', lines.map((l) => h('div', h('b.q', l.qty + '×'), h('span.line-t', h('span', l.name), described(l) ? h('small.muted', described(l)) : null, l.person ? h('small.muted', t('person_n', { n: l.person })) : null, l.full === null ? null : badge(cutText(l, cur), 'primary')), l.paid ? badge(l.paid < l.qty ? t('n_paid', { n: l.paid }) : t('paid'), 'success') : null, h('span.line-p', linePrice(l, cur)), open() && edit && l.qty > l.paid ? iconBtn('percent', `${t('line_discount')}: ${l.name}`, () => { lineDiscount(v, l, cur, load); }) : null))) : h('p.muted', t('bill_empty')),
      h('div.sums', o.charges.map(charge), T.discount ? [sum(t('subtotal'), T.total + T.discount), sum([t('discount'), percentOff() || o.discountReason ? h('small.muted', [percentOff(), o.discountReason].filter(Boolean).join(' · ')) : null], -T.discount, '.cut')] : null, sum(t('total'), T.total, '.big'), T.paid ? [sum(t('already_paid'), -T.paid), sum(t('to_pay_now'), T.rest, '.big')] : null),
      d.taxes.some((x) => x.rate !== null) ? h('sav-details', { class: 'taxes' }, h('span', { slot: 'summary' }, t('taxes_in', { amount: money(d.taxes.reduce((s, x) => s + (x.tax || 0), 0), cur) })), taxTable(d.taxes, cur)) : null,
      open() && edit ? h('div.row', btn(t(T.discount ? 'discount_edit' : 'discount_add'), { icon: 'percent', onclick: () => { discount(); } })) : null)),
    o.payments.length ? h('section.stack.tight', title(t('payments')), h('sav-list', { appearance: 'card' }, o.payments.map((p) => item(money(p.amount, cur), { class: p.voided ? 'faded' : '', prefix: tile(METHODS[p.method], 4), description: [t('pay_' + p.method), p.tip ? t('and_tips', { amount: money(p.tip, cur) }) : null, clockTime(p.date), p.by, p.voided ? t('voided_by', { name: p.voidedBy }) : null].filter(Boolean).join(' · '), suffix: open() && edit && !p.voided ? iconBtn('undo', t('void'), () => { ask(t('void_q', { amount: money(p.amount, cur) }), t('void_text'), t('void'), async () => { await api('bill.void', { venue: v.id, id: p.id }); await load(); }, { danger: true }); }) : null })))) : null);
    if (open()) drawPay(); else { docked(null); put(right); }
    drawPaper();
  }

  function drawPay() {
    const T = o.totals;
    if (o.lines.some((l) => l.status === 'asked')) { docked(null); put(right, h('sav-alert', { variant: 'warning' }, t('err_order_asked'))); return; }
    if (!T.rest) {
      const done = T.total || o.lines.some(counts) ? primary(t('close_table'), { icon: 'check', size: 'lg', onclick: close }) : null;
      docked(done, t('close_table'));
      put(right, h('sav-card', done ? empty('circle-check', t('all_paid'), t(o.tableName ? 'all_paid_text' : 'all_paid_take'), done) : empty('receipt', t('nothing_to_pay_yet'), t('nothing_to_pay_text'))));
      return;
    }
    const ofTip = h('p.muted.small.of-tip');
    const sum = h('strong.pay-sum', { role: 'status' }), extra = h('div.stack'), change = h('div.stack');
    const take = primary('', { size: 'lg', block: true, icon: 'check', onclick: pay });
    const tellDock = docked(take, '');
    const tell = () => { let a = 0; try { a = amount(); } catch { /* being written */ } const all = a ? a + tip : 0; sum.textContent = money(all, cur); take.disabled = a < 1; put(take, t('take_amount', { amount: money(all, cur) })); tellDock(t('take_amount', { amount: money(all, cur) })); put(ofTip, a && tip ? t('of_tip', { bill: money(a, cur), tip: money(tip, cur) }) : null); drawChange(all); };
    const modes = oneOf(t('how_split'), mode, [['full', t('split_full'), 'receipt'], ['share', t('split_share'), 'divide'], ['person', t('split_person'), 'user'], ['dishes', t('split_dishes'), 'utensils'], ['amount', t('split_amount'), 'coins']]);
    modes.addEventListener('change', () => { mode = String(modes.value); drawExtra(); tell(); });
    const how = oneOf(t('method'), method, Object.keys(METHODS).map((k) => [k, t('pay_' + k), METHODS[k]]));
    how.addEventListener('change', () => { method = String(how.value); localStorage.setItem('openbistro-method', method); tell(); });

    function drawExtra() {
      if (mode === 'share') {
        const n = stepper(t('parts'), of, 1, 99);
        const set = () => { const x = Number(n.value); if (Number.isInteger(x) && x > 0 && x < 100) { of = x; tell(); } };
        n.addEventListener('input', set);
        n.addEventListener('change', set);
        put(extra, n, h('p.muted.small', t(shares ? 'parts_left' : 'parts_text')));
      } else if (mode === 'person') {
        put(extra, h('div.checks', d.persons.map((p) => { const c = h('sav-checkbox.grow', { checked: who.has(p.person) || p.paid, disabled: p.paid }, t('person_n', { n: p.person })); c.addEventListener('change', () => { if (c.checked) who.add(p.person); else who.delete(p.person); tell(); }); return h('div.row', c, p.paid ? badge(t('paid'), 'success') : h('strong', money(p.amount, cur))); })), h('p.muted.small', t('person_text')));
      } else if (mode === 'dishes') {
        const steps = (label, max, get, set, more = null) => { const val = h('b'), say = () => { val.textContent = `${get()}/${max}`; }; const b = (ic, w, n) => iconBtn(ic, `${w}: ${label}`, () => { set(Math.min(max, Math.max(0, get() + n))); say(); tell(); }, { appearance: 'outline' }); say(); return h('div.count', h('span.grow', label, more), b('minus', t('less'), -1), val, b('plus', t('one_more'), 1)); };
        const leftCovers = o.people - coversPaid();
        put(extra, h('div.counts', o.lines.filter((l) => counts(l) && l.qty > l.paid).map((l) => steps(l.name, l.qty - l.paid, () => what.get(l.id) || 0, (n) => what.set(l.id, n), named(l)[1])), o.perPerson && leftCovers > 0 ? steps(o.charges.filter((c) => c.kind === 'person' && !c.off).map(chargeName).join(' + '), leftCovers, () => covers, (n) => { covers = n; }) : null), T.service || T.discount || o.charges.some((c) => c.kind === 'bill' && !c.off) ? h('p.muted.small', t('dishes_text')) : null);
      } else if (mode === 'amount') {
        const f = priceField(t('amount'), some || null, cur, { size: 'lg' });
        f.addEventListener('input', () => { try { some = Math.min(T.rest, f.cents); } catch { some = 0; } tell(); });
        put(extra, f);
      } else put(extra);
    }
    /** Something on top, if the customer wants: chosen here, taken with the rest, written apart. */
    function tipBox() {
      if (!d.venue.tips) return null;
      const f = priceField(t('tip'), tip || null, cur);
      const set = (n) => { tip = n; f.value = n ? plain(n, cur) : ''; tell(); };
      const unit = 10 ** (String(plain(1, cur)).split(/[.,]/)[1] || '').length || 1;
      const upTo = (a) => { const step = unit === 1 ? 100 : unit; return (Math.floor(a / step) + 1) * step - a; };
      const quick = [['5%', (a) => Math.round(a * 0.05)], ['10%', (a) => Math.round(a * 0.1)], [t('round_up'), upTo]];
      f.addEventListener('input', () => { try { tip = f.cents; } catch { tip = 0; } tell(); });
      return h('div.tip', f, h('div.row.wrap', quick.map(([w, n]) => btn(w, { appearance: 'outline', size: 'lg', label: `${t('tip')}: ${w}`, onclick: () => { set(n(amount())); } })), btn(t('no_tip'), { size: 'lg', onclick: () => { set(0); } })));
    }
    let given = '';
    function drawChange(a) {
      if (method !== 'cash') { put(change); return; }
      const say = h('p', { role: 'status' });
      const reckon = () => { let g = 0; try { g = given ? cents(given, cur) : 0; } catch { /* being written */ } put(say, g ? (g >= a ? [t('change'), ' ', h('strong', money(g - a, cur))] : t('not_enough')) : null); };
      if (!change.firstChild) {
        const f = priceField(t('given'), null, cur);
        f.addEventListener('input', () => { given = String(f.value).trim(); change.tell(); });
        put(change, f, h('div.change'));
      }
      change.tell = () => { reckon(); put(change.querySelector('.change'), say); };
      change.tell();
    }
    async function pay() {
      const a = amount();
      const body = { kind: mode, method, expect: a, tip };
      if (mode === 'share') body.of = of;
      if (mode === 'person') body.persons = [...who];
      if (mode === 'dishes') { body.lines = [...what].filter(([, n]) => n).map(([i, qty]) => ({ id: i, qty })); body.covers = covers; }
      if (mode === 'amount') body.amount = a;
      try { await api('bill.pay', { venue: v.id, id: o.id, ...body }); } catch (e) { if (e.code === 'bill_changed') await load(); throw e; }
      toast(t('taken_amount', { amount: money(a + tip, cur) }));
      if (mode === 'share') { of = Math.max(1, of - 1); shares++; }
      who = new Set();
      what = new Map();
      covers = some = tip = 0;
      await load();
    }
    drawExtra();
    put(right, h('sav-card', h('div.stack', title(t('take_payment')), modes, extra, h('sav-divider'), how, tipBox(), change, h('div.stack.tight', h('div.sum-row.big', h('span', t('to_take')), sum), ofTip), take)),
      edit ? h('div.row.end', btn(t('close_unpaid'), { appearance: 'ghost', onclick: () => { ask(t('close_unpaid_q'), t('close_unpaid_text', { amount: money(T.rest, cur) }), t('close_unpaid'), () => close(true), { danger: true }); } })) : null);
    tell();
  }

  async function close(unpaid) {
    await api('bill.close', { venue: v.id, id: o.id, unpaid: unpaid === true });
    toast(t('table_closed'));
    go(v.can.includes('orders') ? v.base + '/tables' : v.base + '/bill');
  }

  function discount() {
    const kind = select(t('discount'), o.discountKind || 'percent', [['percent', t('disc_percent')], ['amount', t('disc_amount')]]);
    const value = field(t('value'), o.discountKind === 'amount' ? plain(o.discount, cur) : o.discount || '', { inputmode: 'decimal', autocomplete: 'off', required: true });
    const why = field(t('why_optional'), o.discountReason, { maxlength: 120, autocomplete: 'off' });
    dialog({ title: t('discount'), body: h('div.stack', h('div.two', kind, value), why, h('p.muted.small', t('discount_text'))), actions: [o.discountKind ? { label: t('remove'), run: async () => { await call('bill.discount', { kind: '' }); } } : { label: t('cancel') }, { label: t('apply'), primary: true, run: async () => {
      const n = kind.value === 'amount' ? cents(value.value, cur) : Number(String(value.value).replace('%', '').trim());
      if (!Number.isInteger(n) || n < 0) throw { code: 'discount_invalid' };
      await call('bill.discount', { kind: kind.value, value: n, reason: why.value });
    } }] });
  }

  /** The same bill as a PDF, to the address that the customer gives: it is not kept. */
  function mail() {
    const to = field(t('mail_to'), d.email, { type: 'email', inputmode: 'email', autocomplete: 'off', maxlength: 190, required: true, placeholder: t('mail_to_ph') });
    const words = oneOf(t('mail_lang'), getLang(), [['en', 'English'], ['it', 'Italiano']]);
    dialog({ title: t('mail_bill'), body: h('div.stack', h('p.muted', t('mail_text', { venue: d.venue.name })), to, h('div.stack.tight', h('strong.small', t('mail_lang')), words), h('p.muted.small', t('mail_kept'))), actions: [{ label: t('cancel') }, { label: t('mail_send'), primary: true, run: async () => {
      const r = await api('bill.mail', { venue: v.id, id, email: String(to.value || '').trim(), lang: words.value });
      toast(t('mail_gone', { email: r.email }));
    } }] });
  }

  /** What comes out of the printer: narrow, black on white. Once something is paid it says how, one row for each payment. */
  function drawPaper() {
    const T = o.totals, s = d.venue;
    const r = (a, n) => h('div', h('span', a), h('span', money(n, cur)));
    put(paper, slipTop(s), h('hr'), o.tableName ? h('p.l', `${orderName(o)} · ${t('number_n', { n: o.code })}`) : [h('p.your-n', t('your_number'), h('b', o.code)), o.name ? h('p.l', o.name) : null], h('p.l', new Intl.DateTimeFormat(loc(), { dateStyle: 'medium', timeStyle: 'short', timeZone: v.timezone }).format(new Date(o.closed || Date.now()))), h('hr'),
      o.lines.filter(counts).map((l) => [r(`${l.qty} × ${l.name}`, l.price * l.qty), described(l) ? h('p.l.s', described(l)) : null, l.full === null ? null : h('p.l.s', `${cutText(l, cur)} (${money(l.full * l.qty, cur)})`)]), h('hr'), o.charges.filter((c) => !c.off && c.amount).map((c) => r(c.kind === 'person' ? `${o.people} × ${chargeName(c)}` : c.kind === 'percent' ? `${chargeName(c)} ${number(c.each)}%` : chargeName(c), c.amount)), T.discount ? [r(t('subtotal'), T.total + T.discount), r(t('discount'), -T.discount), percentOff() ? h('p.l.s', percentOff()) : null] : null,
      h('div.t', h('span', t('total')), h('span', money(T.total, cur))), o.payments.filter((p) => !p.voided).map((p) => r(t('slip_' + (METHODS[p.method] ? p.method : 'other')), p.amount)), open() && T.paid && T.rest ? r(t('to_pay_now'), T.rest) : null, h('hr'), slipEnd(s));
  }

  add(box, head, h('div.till', left, right), dock, paper);
  draw();
  if (!o.people && o.kind === 'table') of = 2;
  const again = async () => { const n = await api('bill', null, { venue: v.id, id, rev: d.rev }); if (n.same) return false; d = n; o = n.order; draw(); return true; };
  watch(box, again);
}
