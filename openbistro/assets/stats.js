/** The numbers of a venue: takings, covers, what sells and when, against the same number of days before. Never about a person of the staff. */
import { h, act, add, pageHead, put, btn, dialog, title, tile, empty, select, watch, money, digits, loc, fail, tabs } from './ui.js';
import { t } from './i18n.js';
import { api } from './store.js';
import { taxTable, METHODS } from './bill.js';
import { installed, slim } from './native.js';

const DAY = 86400000;
const shift = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
/** The day of work ends at five in the morning, on the clock of the venue. */
const workDay = (zone) => new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date(Date.now() - 5 * 3600000));
const SPANS = {
  today: (d) => [d, d], yesterday: (d) => [shift(d, -1), shift(d, -1)], week: (d) => [shift(d, -6), d], month: (d) => [shift(d, -29), d],
  this_month: (d) => [d.slice(0, 8) + '01', d], last_month: (d) => { const end = shift(d.slice(0, 8) + '01', -1); return [end.slice(0, 8) + '01', end]; }, year: (d) => [shift(d, -364), d],
};
const kept = { span: 'week', from: '', to: '', metric: 'revenue', sort: 'qty', all: false, part: 'sum' };
/** Installed on a phone, the page is in parts: one at a time. */
const PARTS = [['sum', 'sum_up', 'chart-column'], ['when', 'when', 'clock'], ['dishes', 'stats_dishes', 'utensils'], ['pay', 'paying', 'banknote']];

export async function page(box, v, sub, live) {
  const cur = v.currency, today = () => workDay(v.timezone);
  const cash = (n) => money(n, cur), units = (n) => n / 10 ** digits(cur), number = (n) => new Intl.NumberFormat(loc()).format(n);
  const span = () => (kept.span === 'choose' ? [kept.from, kept.to] : SPANS[kept.span](today()));
  const load = () => { const [from, to] = span(); return api('stats', null, { venue: v.id, from, to }); };
  let d = await load();
  if (!live()) return;
  const show = (day, o) => new Intl.DateTimeFormat(loc(), { timeZone: 'UTC', ...o }).format(new Date(day));
  const range = (a, b) => new Intl.DateTimeFormat(loc(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).formatRange(new Date(a), new Date(b)).replace(/\b0(\d)\b/g, '$1');
  let head = h('div.page-head');
  const out = h('div.stack.big'), about = h('p.muted', { role: 'status' });
  const again = async () => { d = await load(); draw(); };
  const parts = slim() ? tabs(t('view'), kept.part, PARTS.map(([k, name, ic]) => [k, t(name), ic]), out, (x) => { kept.part = x; draw(); }) : null;
  parts?.classList.add('four', 'turned');

  const spans = h('sav-chip-group.scroll', { 'aria-label': t('period'), value: kept.span, required: true }, [...Object.keys(SPANS), 'choose'].map((k) => h('sav-chip', { value: k, size: 'lg' }, t('span_' + k))));
  spans.addEventListener('change', () => { const k = String(spans.value); if (k === 'choose') { choose(); return; } kept.span = k; again().catch(fail); });
  function choose() {
    const [a, b] = span(), max = today();
    const from = h('sav-date-picker', { label: t('span_from'), value: a, max, required: true, 'sheet-on-mobile': true }), to = h('sav-date-picker', { label: t('span_to'), value: b, max, required: true, 'sheet-on-mobile': true });
    dialog({ title: t('span_choose'), body: h('div.two', from, to), onclose: () => { spans.value = kept.span; }, actions: [{ label: t('cancel') }, { label: t('see'), primary: true, run: async () => {
      const x = [String(from.value), String(to.value)].sort();
      const was = { ...kept };
      Object.assign(kept, { span: 'choose', from: x[0], to: x[1] });
      try { await again(); } catch (e) { Object.assign(kept, was); throw e; }
    } }] });
  }
  function files() {
    const [from, to] = span();
    dialog({ title: t('stats_files'), body: h('div.stack', h('p', t('stats_files_t', { range: range(from, to) })), h('sav-list', { appearance: 'card' }, [['bills', 'receipt'], ['days', 'calendar-days'], ['dishes', 'utensils'], ['taxes', 'percent']].map(([k, ic]) =>
      h('sav-list-item', { description: t('file_' + k + '_t'), href: '../api/?' + new URLSearchParams({ r: 'stats.csv', venue: v.id, from, to, what: k, lang: loc().slice(0, 2) }), download: true }, Object.assign(tile(ic, 4), { slot: 'prefix' }), t('file_' + k))))) });
  }

  /** How much it changed from the stretch before; nothing to say when there was nothing before. */
  const change = (k) => { const a = d.totals[k], b = d.totalsBefore[k]; if (!a || !b) return null; const n = Math.round((a / b - 1) * 100); return n ? `${n > 0 ? '+' : '−'}${number(Math.abs(n))}%` : '0%'; };
  const stat = (label, k, value, ic, o = {}) => h('sav-stat', { label, value, icon: ic, change: o.plain ? null : change(k), caption: o.caption });

  /** Days, or weeks and months when they are too many to be told apart. */
  function steps(k) {
    const n = d.days.length;
    if (n <= 62) return d.days.map((x) => [show(x.day, n <= 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' }), x[k]]);
    const months = n > 200, by = new Map();
    d.days.forEach((x, i) => { const at = months ? x.day.slice(0, 7) : d.days[Math.floor(i / 7) * 7].day; by.set(at, (by.get(at) || 0) + x[k]); });
    return [...by].map(([at, x]) => [months ? show(at + '-01', { month: 'short', year: '2-digit' }) : show(at, { day: 'numeric', month: 'short' }), x]);
  }
  const NAMES = { revenue: 'takings', people: 'covers', orders: 'bills' };
  const plot = (rows, label) => { // few steps are bars, many are a line
    const k = kept.metric, of = (x) => (k === 'revenue' ? units(x) : x), name = k === 'revenue' ? `${t('takings')} (${new Intl.NumberFormat(loc(), { style: 'currency', currency: cur }).formatToParts(0).find((p) => p.type === 'currency').value})` : t(NAMES[k]);
    return h(rows.length > 14 ? 'sav-chart-line' : 'sav-chart-bar', { label, height: 240, data: JSON.stringify({ labels: rows.map(([x]) => x), series: [{ name, values: rows.map(([, y]) => of(y)) }] }) });
  };

  /** Names with a bar as long as their part of the largest one. */
  const ranked = (rows) => { const top = Math.max(...rows.map((x) => x.size), 1); return h('ol.ranked', rows.map((x) => h('li', h('span.name', x.name, x.note ? h('small.muted', x.note) : null), h('span.num', h('strong', x.value), x.more ? h('small.muted', x.more) : null), h('i', { 'aria-hidden': 'true', style: `--part:${(x.size / top) * 100}%` })))); };
  const card = (name, sub, ...kids) => h('sav-card', h('div.stack', title(name, 2, { subtitle: sub || null }), kids));

  function dishes() {
    const list = h('div.stack');
    const by = tabs(t('order_by'), kept.sort, [['qty', t('by_qty')], ['amount', t('by_amount')], ['least', t('by_least')]], list, (x) => { kept.sort = x; fill(); });
    const fill = () => {
      const k = kept.sort === 'amount' ? 'amount' : 'qty', all = [...d.dishes].sort((a, b) => (kept.sort === 'least' ? a[k] - b[k] : b[k] - a[k]));
      const rows = kept.all ? all : all.slice(0, 10);
      put(list, ranked(rows.map((x) => ({ name: x.name, note: x.category, value: k === 'amount' ? cash(x.amount) : number(x.qty) + '×', more: k === 'amount' ? number(x.qty) + '×' : cash(x.amount), size: x[k] }))),
        all.length > 10 ? h('div.row', btn(t(kept.all ? 'see_less' : 'see_all', { n: all.length }), { onclick: () => { kept.all = !kept.all; fill(); } })) : null);
    };
    fill();
    return card(t('stats_dishes'), t('stats_dishes_t'), by, list);
  }

  function draw() {
    const T = d.totals, n = d.days.length;
    head.replaceWith(head = pageHead(h('div.row.grow.tt', title(t('stats'), 1, { subtitle: parts ? range(d.from, d.to) : null })), act(t('stats_files'), { icon: 'download', onclick: files })));
    about.hidden = !!parts && kept.part !== 'sum';
    about.textContent = t(n === 1 ? 'compared_day' : 'compared', { range: range(d.from, d.to), before: range(...d.before), n });
    if (!T.orders) { put(out, h('sav-card', empty('chart-column', t('no_stats'), t('no_stats_t')))); return; }
    const charts = h('div.charts');
    const metric = tabs(t('show_what'), kept.metric, Object.keys(NAMES).map((k) => [k, t(NAMES[k])]), charts, (x) => { kept.metric = x; plots(); });
    const plots = () => { const rows = steps(kept.metric); put(charts, n > 1 ? card(t('day_by_day'), null, plot(rows, t('day_by_day')), h('sav-details', h('span', { slot: 'summary' }, t('see_numbers')), h('div.scroll-x', h('table.table', h('thead', h('tr', h('th', t('day')), h('th.num', t('takings')), h('th.num', t('covers')), h('th.num', t('bills')))),
      h('tbody', d.days.filter((x) => x.orders).map((x) => h('tr', h('td', show(x.day, { weekday: 'short', day: 'numeric', month: 'short' })), h('td.num', cash(x.revenue)), h('td.num', number(x.people)), h('td.num', number(x.orders))))))))) : null,
      card(t('by_hour'), t('by_hour_t'), plot(d.hours.map((x) => [String(x.hour).padStart(2, '0'), x[kept.metric]]), t('by_hour')))); };
    plots();
    const paid = d.payments.reduce((s, x) => s + x.amount, 0) || 1, sold = d.categories.reduce((s, x) => s + x.amount, 0) || 1, part = (x, all) => new Intl.NumberFormat(loc(), { style: 'percent', maximumFractionDigits: 0 }).format(x / all);
    const all = [['sum', h('sav-grid.stats.numbers', { min: innerWidth <= 640 ? '8.8rem' : '10.5rem' }, stat(t('takings'), 'revenue', cash(T.revenue), 'banknote'), stat(t('covers'), 'people', number(T.people), 'users'), stat(t('bills'), 'orders', number(T.orders), 'receipt'),
        T.perPerson === null ? null : stat(t('per_person'), 'perPerson', cash(T.perPerson), 'user-round'), T.minutes === null ? null : stat(t('at_the_table'), 'minutes', t('n_min', { n: number(T.minutes) }), 'timer', { plain: true }),
        T.takeaway ? stat(t('takeaway_part'), 'takeaway', cash(T.takeaway), 'shopping-bag') : null, T.tips ? stat(t('tips_total'), 'tips', cash(T.tips), 'hand-coins', { plain: true, caption: t('tips_apart') }) : null)],
      ['when', h('section.stack', h('div.row.wrap', title(t('when')), metric), charts)]];
    const kinds = card(t('categories'), null, ranked(d.categories.map((x) => ({ name: x.name, value: cash(x.amount), more: part(x.amount, sold), size: x.amount })))), ways = d.payments.length ? card(t('how_paid'), null, ranked(d.payments.map((x) => ({ name: t(METHODS[x.method] ? 'pay_' + x.method : 'pay_other'), value: cash(x.amount), more: part(x.amount, paid), size: x.amount })))) : null, taxes = d.taxes.some((x) => x.rate !== null) ? card(t('taxes'), t('stats_taxes_t'), taxTable(d.taxes, cur)) : null;
    if (parts) put(out, all.find(([k]) => k === kept.part)?.[1] || (kept.part === 'pay' ? [ways, taxes] : [dishes(), kinds]));
    else put(out, all.map(([, x]) => x), h('div.halves', dishes(), h('div.stack.big', kinds, ways)), taxes);
  }
  add(box, head, spans, parts, about, out);
  draw();
  if (installed) requestAnimationFrame(() => spans.querySelector('[selected]')?.scrollIntoView({ inline: 'center', block: 'nearest' })); // the one chosen can be past the edge
  watch(box, async () => { if (d.to < today()) return false; const [from, to] = span(); const x = await api('stats', null, { venue: v.id, from, to, ...(from === d.from && to === d.to ? { rev: d.rev } : {}) }); if (x.same) return false; const changed = JSON.stringify({ ...x, rev: 0 }) !== JSON.stringify({ ...d, rev: 0 }); d = x; if (changed) draw(); return changed; }, 5000);
}
