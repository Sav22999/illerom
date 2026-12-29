/**
 * What is happening in the venue, for the installed app: the overview, which is where the day's work starts (how it is going, who is
 * waiting, who arrives), and the numbers on the sections. Everything is read again only after something has changed in the venue.
 */
import { h, put, icon, btn, primary, item, badge, title, tile, money, watch, clockTime, elapsed, act, go } from './ui.js';
import { t } from './i18n.js';
import { api } from './store.js';
import { orderName, need, stateTile, takeaway } from './tables.js';
import { installed } from './native.js';

const READS = [['floor', 'orders'], ['bills', 'bill'], ['bookings', 'bookings'], ['kitchen', 'kitchen']];
const STALE = 5 * 60000; // the day changes, and a booking gets near, also when nobody touches anything
let last = { id: 0, rev: '', at: 0, d: null };

/** The answers of the venue that this person may read; the same object until something changes. */
async function read(v) {
  if (last.id !== v.id) last = { id: v.id, rev: '', at: 0, d: null };
  const mine = READS.filter(([k, can]) => v.can.includes(can) && (k !== 'kitchen' || !v.can.includes('orders'))).map(([k]) => k);
  if (!mine.length) return {};
  const one = await api(mine[0], null, { venue: v.id, rev: Date.now() - last.at < STALE ? last.rev : '' });
  if (one.same) return last.d;
  const others = await Promise.all(mine.slice(1).map((k) => api(k, null, { venue: v.id })));
  if (last.id === v.id) last = { id: v.id, rev: one.rev, at: Date.now(), d: Object.fromEntries(mine.map((k, i) => [k, i ? others[i - 1] : one])) };
  return last.d;
}

/** The orders that need somebody, the most urgent first. */
const waiting = (d) => { const of = (c) => (d.floor?.orders || []).filter((o) => need(o)[0] === c); return [...of('asks'), ...of('ready')]; };
const paying = (d) => (d.floor ? [] : (d.bills?.open || []).filter((o) => o.calls === 'bill'));

// ------------------------------------------------------------------ the numbers on the sections

const PACE = 12000;
let at = 0, timer = 0;
function mark() {
  const d = (last.id === at && last.d) || {};
  const n = { tables: waiting(d).length, bill: paying(d).length, bookings: d.bookings?.waiting.length || 0 };
  for (const x of document.querySelectorAll('[data-k]')) {
    const k = n[x.dataset.k] || 0;
    if (x.localName === 'sav-bottom-nav-item') { if (k) x.setAttribute('badge', k); else x.removeAttribute('badge'); continue; }
    x.querySelector('.count')?.remove();
    if (k) x.append(h('b.count', { 'aria-label': t('to_see', { n: k }) }, String(k)));
  }
}
/** Keeps the numbers of the venue on the screen up to date; without a venue it stops. */
export function pulse(v = null) {
  if (!installed) return;
  const id = v?.status === 'active' ? v.id : 0;
  if (id === at) { mark(); return; }
  at = id;
  clearTimeout(timer);
  const turn = async () => {
    if (!document.hidden) try { await read(v); } catch { /* the page of the section says it */ }
    if (at !== id) return;
    mark();
    timer = setTimeout(turn, PACE);
  };
  if (id) turn();
}

// ------------------------------------------------------------------ the overview

const SHOWN = 4;
const people = (n) => (n === 1 ? t('one_person') : t('n_people', { n }));

/** The day of a venue, as a part of a page that goes on by itself. doors: the sections of the daily work, for a phone. */
export function today(v, doors) {
  const figs = h('div.figs'), wait = h('section.stack.tight'), next = h('section.stack.tight'), box = h('div.now', { hidden: true }, figs, h('div.now-a', wait), h('div.now-b', quick(v), doors, next));
  const fig = (href, value, name, more) => h('a.fig', { href: v.base + href }, h('strong', value), h('span', name), more ? h('small', more) : null);
  const row = (o, href) => { const [cls, ic, words] = need(o); return item(orderName(o), { href: `${v.base}/${href}/${o.id}`, prefix: stateTile(ic || 'armchair', cls), description: `${words} · ${elapsed(o.opened)}` }); };
  const time = (b) => h('span.when', h('strong', clockTime(b.date)));
  const dayOf = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: v.timezone }).format(new Date(iso));
  let drawn = null, minute = 0;
  function draw(d) {
    drawn = d;
    minute = Math.floor(Date.now() / 60000);
    const f = d.floor, b = d.bookings, cur = v.currency;
    const coming = (b?.bookings || []).filter((x) => x.status === 'confirmed' && Date.parse(x.date) > Date.now() - 30 * 60000);
    const good = (b?.bookings || []).filter((x) => ['asked', 'confirmed', 'arrived'].includes(x.status));
    const cook = d.kitchen ? d.kitchen.orders.flatMap((o) => o.lines).filter((l) => l.status === 'sent' && (v.role !== 'bar' || l.station === 'bar') && (v.role !== 'kitchen' || l.station !== 'bar')).reduce((s, l) => s + l.qty, 0) : 0;
    put(figs,
      f ? fig('/tables', String(f.orders.length), t('fig_open'), people(f.orders.reduce((s, o) => s + o.people, 0))) : null,
      d.kitchen ? fig('/kitchen', String(cook), t('fig_cook')) : null,
      d.bills ? fig('/bill', money(d.bills.takings.reduce((s, x) => s + x.amount, 0), cur), t('fig_taken'), t(d.bills.closed.length === 1 ? 'one_bill' : 'n_bills', { n: d.bills.closed.length })) : null,
      b ? fig('/bookings', String(good.length), t('bookings'), good.length ? people(good.reduce((s, x) => s + x.people, 0)) : t('fig_today')) : null);
    const rows = [...waiting(d).map((o) => row(o, 'tables')), ...paying(d).map((o) => row(o, 'bill')),
      ...(b?.waiting || []).map((x) => item(x.name, { href: `${v.base}/bookings/${dayOf(x.date)}`, prefix: tile('calendar-days', 2), description: [t('to_confirm'), new Intl.DateTimeFormat(document.documentElement.lang, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: v.timezone }).format(new Date(x.date)), people(x.people)].join(' · ') }))];
    wait.hidden = !f && !b && !rows.length;
    put(wait, title(t('now')), rows.length ? h('sav-list', { appearance: 'card' }, rows.slice(0, rows.length > SHOWN + 1 ? SHOWN : rows.length), rows.length > SHOWN + 1 ? item(t('n_more', { n: rows.length - SHOWN }), { href: `${v.base}/${f ? 'tables' : 'bookings'}`, prefix: icon('ellipsis') }) : null)
      : h('p.calm', icon('circle-check'), t('nobody_waits')));
    next.hidden = !coming.length;
    put(next, title(t('next_bookings')), h('sav-list', { appearance: 'card' }, coming.slice(0, 3).map((x) => item(x.name, { href: v.base + '/bookings', prefix: time(x), description: [people(x.people), x.note].filter(Boolean).join(' · ') }))));
    box.hidden = false;
  }
  if (last.id === v.id && last.d) draw(last.d); // what was there, at once
  const again = async () => { const d = await read(v); if (d === drawn && Math.floor(Date.now() / 60000) === minute) return false; draw(d); mark(); return true; };
  box.ready = again().catch(() => { box.hidden = false; });
  watch(box, again, 4000);
  return box;
}

/** What is done all the time, at one tap from the start. */
function quick(v) {
  const all = [v.can.includes('orders') ? btn(t('takeaway'), { icon: 'shopping-bag', size: 'lg', onclick: () => { takeaway(v); } }) : null, v.can.includes('bookings') ? btn(t('booking_new'), { icon: 'plus', size: 'lg', onclick: () => { go(v.base + '/bookings/new'); } }) : null].filter(Boolean);
  return all.length ? h('div.quick', all) : null;
}
