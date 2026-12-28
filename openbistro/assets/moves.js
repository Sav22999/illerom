/**
 * Moving people about: a whole order or a few people to another table, tables put together for an evening, chairs taken from
 * another table. What can be done is worked out here as the server does (lib/seating.php), which has the last word.
 */
import { h, put, dialog, title, select, stepper, chips, chosen, btn, iconBtn, money, loc, toast, clockTime } from './ui.js';
import { t } from './i18n.js';
import { api } from './store.js';
import { seatPicker, seatsText } from './floor.js';
import { named } from './dish.js';

export const tablesOf = (o) => [o.table, ...o.joined];
/** The chairs that are at a table now: its own, less the lent ones, and those that came for the people who sit there. */
export const chairsNow = (tb, orders) => tb.chairs + orders.reduce((n, o) => n - (o.chairs.find((c) => c.table === tb.id)?.n || 0) + (o.table === tb.id ? o.chairs.reduce((s, c) => s + c.n, 0) : 0), 0);

/** The chairs nobody needs at a table: not lent, not under the people of its order. */
function freeChairs(tb, tables, orders, except) {
  const others = orders.filter((o) => o.id !== except);
  const lent = others.reduce((n, o) => n + (o.chairs.find((c) => c.table === tb.id)?.n || 0), 0);
  const here = others.find((o) => tablesOf(o).includes(tb.id));
  let sitting = here ? Math.max(0, here.people - here.chairs.reduce((n, c) => n + c.n, 0)) : 0;
  if (here?.joined.length) for (const id of tablesOf(here)) if (id !== tb.id) sitting = Math.max(0, sitting - (tables.find((x) => x.id === id)?.chairs || 0));
  return Math.max(0, tb.chairs - lent - sitting);
}

/** A booking whose table is no longer free for others: as not_booked() in lib/bookings.php. */
export const heldNow = (b, hold) => !!b && !!hold && Date.parse(b.date) - Date.now() < hold * 60000;
const clash = ['table_booked', 'booking_clash'];
/** Does it; when a table is booked for somebody else it asks, and does it all the same. run(force): the call to the API. */
export async function forced(run) {
  try { return await run({}); } catch (e) {
    if (!clash.includes(e?.code)) throw e;
    const sure = await new Promise((done) => { let yes = false; dialog({ title: t('force_q'), width: '26rem', body: h('p', t(e.code === 'table_booked' ? 'force_table' : 'force_booking')), actions: [{ label: t('cancel') }, { label: t('force_go'), primary: true, run: () => { yes = true; } }], onclose: () => done(yes) }); });
    if (!sure) throw e;
    return run({ force: true });
  }
}

/** The tables for a select, the ones that suit best first. from, to: the hours, as numbers; clock(date): how an hour is written. */
export function tableChoices(rooms, { people, from, to, except, bookings, orders = [], clock }) {
  const taken = (id) => bookings.find((x) => x.id !== except && x.table === id && ['asked', 'confirmed', 'arrived'].includes(x.status) && Date.parse(x.date) < to && from < Date.parse(x.date) + x.minutes * 60000);
  const busy = (id) => orders.some((o) => tablesOf(o).includes(id));
  const rank = (x) => (taken(x.id) && !x.shared ? 1e6 : 0) + (busy(x.id) && !x.shared ? 1e5 : 0) + (x.places < people ? 1e4 : 0) + Math.abs(x.places - people);
  return rooms.flatMap((r) => r.tables.map((x) => ({ ...x, room: r.name }))).sort((x, y) => rank(x) - rank(y)).map((x) => { const w = taken(x.id); return [String(x.id), t('table_n', { name: x.name }), [x.room, t('n_places', { n: x.places }), w ? t('table_taken_by', { name: w.name, time: clock(w.date) }) : null, busy(x.id) && !x.shared ? t('busy_now') : null].filter(Boolean).join(' · ')]; });
}

/** A booking to another table. f: {rooms, bookings of that day, orders}. */
export function moveBooking(v, b, f, done) {
  const clock = (iso) => new Intl.DateTimeFormat(loc(), { hour: '2-digit', minute: '2-digit', timeZone: v.timezone }).format(new Date(iso)), from = Date.parse(b.date);
  const all = tableChoices(f.rooms, { people: b.people, from, to: from + b.minutes * 60000, except: b.id, bookings: f.bookings, orders: f.orders, clock }).filter(([id]) => Number(id) !== b.table);
  const to = select(t('table_field'), '', [...all, ['none', t('table_later')]], { searchable: all.length > 8, required: true, placeholder: t('choose_table') });
  dialog({ title: t('booking_move'), width: '28rem', body: h('div.stack', h('p', t('booked_for', { name: b.name, n: b.people, time: clock(b.date) })), to), actions: [{ label: t('cancel') }, { label: t('move'), primary: true, run: async () => {
    if (!to.value) throw { code: 'choose_table' };
    const table = to.value === 'none' ? null : Number(to.value);
    await forced((force) => api('booking.move', { venue: v.id, id: b.id, table, ...force }));
    toast(table ? t('booking_moved', { name: f.rooms.flatMap((r) => r.tables).find((x) => x.id === table).name }) : t('saved'));
    done();
  } }] });
}

/** Tables to put together with one, and chairs to bring to it. .value is what order.open and order.arrange want; .places how many can sit. */
export function arranger(f, tb, o = null) {
  const tables = f.rooms.flatMap((r) => r.tables);
  const room = f.rooms.find((r) => r.tables.some((x) => x.id === tb.id));
  const near = (x) => Math.hypot(x.x + x.w / 2 - tb.x - tb.w / 2, x.y + x.h / 2 - tb.y - tb.h / 2);
  const free = room.tables.filter((x) => x.id !== tb.id && !x.shared && !f.orders.some((y) => y.id !== o?.id && tablesOf(y).includes(x.id))).sort((a, b) => near(a) - near(b));
  const lent = new Map((o?.chairs || []).map((c) => [c.table, c.n]));
  const joined = free.length ? chips(t('join_with'), o ? o.joined.map(String) : [], free.map((x) => { const b = f.bookings.find((y) => y.table === x.id); return [String(x.id), heldNow(b, f.hold) ? t('name_booked', { name: x.name, time: clockTime(b.date) }) : x.name]; })) : null;
  const list = h('div.counts'), more = h('div'), says = h('p.muted.small', { role: 'status' });
  const join = () => (joined ? chosen(joined).map(Number) : []);
  const places = () => [tb, ...tables.filter((x) => join().includes(x.id))].reduce((n, x) => n + x.places, 0);
  const chairs = () => [tb, ...tables.filter((x) => join().includes(x.id))].reduce((n, x) => n + chairsNow(x, f.orders.filter((y) => y.id !== o?.id)), 0) + [...lent.values()].reduce((a, b) => a + b, 0);
  function draw() {
    for (const id of join()) lent.delete(id);
    const from = tables.filter((x) => x.id !== tb.id && !x.shared && !join().includes(x.id)).map((x) => [x, freeChairs(x, tables, f.orders, o?.id)]).filter(([x, n]) => n || lent.has(x.id)).sort((a, b) => room.tables.includes(b[0]) - room.tables.includes(a[0]) || near(a[0]) - near(b[0]));
    put(list, from.filter(([x]) => lent.has(x.id)).map(([x, n]) => {
      const val = h('b', String(lent.get(x.id))), name = t('table_n', { name: x.name });
      const step = (ic, w, d) => iconBtn(ic, `${w}: ${name}`, () => { const k = Math.min(n, lent.get(x.id) + d); if (k < 1) lent.delete(x.id); else lent.set(x.id, k); draw(); }, { appearance: 'outline' });
      return h('div.count', h('span.grow', t('chairs_from_n', { name: x.name })), step('minus', t('less'), -1), val, step('plus', t('one_more'), 1));
    }));
    const left = from.filter(([x]) => !lent.has(x.id));
    const pick = left.length ? select(t('chairs_from'), '', left.map(([x, n]) => [String(x.id), t('table_n', { name: x.name }), t(n === 1 ? 'one_chair_free' : 'n_chairs_free', { n })]), { placeholder: t('choose_table') }) : null;
    pick?.addEventListener('change', () => { if (pick.value) { lent.set(Number(pick.value), 1); draw(); } });
    put(more, pick);
    says.textContent = t('arrange_sum', { places: places(), chairs: chairs() });
    box.dispatchEvent(new Event('change'));
  }
  joined?.addEventListener('change', draw);
  const box = h('div.stack', joined ? h('div.stack.tight', h('strong', t('join_with')), joined) : null, list, more, says);
  Object.defineProperties(box, { value: { get: () => ({ join: join(), chairs: [...lent].map(([table, n]) => ({ table, n })) }) }, chairs: { get: chairs } });
  draw();
  return box;
}

/** Where somebody goes: a free table, one with other people (together), some seats of a shared one. .read() is what the API wants. n(): how many they are. */
function destination(f, o, n, { some = false } = {}) {
  const tables = f.rooms.flatMap((r) => r.tables);
  const own = tablesOf(o);
  const others = (tb) => f.orders.filter((x) => x.id !== o.id && tablesOf(x).includes(tb.id));
  const taken = (tb) => new Set([...others(tb).flatMap((x) => x.seats), ...(some && tb.id === o.table ? o.seats.slice(0, Math.max(1, o.seats.length - n())) : [])]);
  const possible = (tb) => (tb.shared ? tb.id !== o.table || some || others(tb).length : !own.includes(tb.id) || (!some && o.joined.length > 0));
  const booking = (tb) => f.bookings.find((x) => x.table === tb.id);
  const says = (tb) => (tb.shared ? t('seats_free', { n: tb.places - taken(tb).size }) : others(tb).length ? t('move_join') : booking(tb) ? t('booked_at', { time: clockTime(booking(tb).date) }) : t('free'));
  const to = select(t('move_to'), '', f.rooms.flatMap((r) => r.tables.filter(possible).map((x) => [String(x.id), t('table_n', { name: x.name }) + (f.rooms.length > 1 ? ` · ${r.name}` : ''), says(x)])), { searchable: true, required: true, placeholder: t('choose_table') });
  let picker = null, party = null;
  const extra = h('div.stack');
  const target = () => tables.find((x) => x.id === Number(to.value));
  const seats = () => {
    const tb = target(), busy = taken(tb);
    picker = !Number(party?.value) && (some || tb.id !== o.table) && tb.places > busy.size ? seatPicker(tb, busy, Math.max(1, n())) : null;
    put(extra, party, picker);
  };
  const draw = () => {
    const tb = target();
    party = picker = null;
    if (!tb?.shared) { put(extra); return; }
    const there = others(tb).map((x) => [String(x.id), t('with_party', { seats: seatsText(x.seats) })]);
    const alone = (some || tb.id !== o.table) && tb.places > taken(tb).size;
    if (there.length) { party = select(t('where'), alone ? '0' : there[0][0], [...(alone ? [['0', t('own_seats')]] : []), ...there]); party.addEventListener('change', seats); }
    seats();
  };
  to.addEventListener('change', draw);
  const box = h('div.stack', to, extra);
  box.again = () => { if (target()?.shared) draw(); };
  box.read = () => {
    const tb = target();
    if (!tb) throw { code: 'choose_table' };
    if (!tb.shared) return { table: tb.id, merge: others(tb).length > 0 };
    if (Number(party?.value)) return { table: tb.id, with: Number(party.value) };
    if (!picker?.seats.length) throw { code: 'choose_seats' };
    if (some && picker.seats.length !== n()) throw { code: 'seats_count' };
    return { table: tb.id, seats: picker.seats };
  };
  return box;
}

/** Everybody to another table. */
export async function moveAll(v, o, done) {
  const f = await api('floor', null, { venue: v.id });
  const to = destination(f, o, () => o.people);
  dialog({ title: t('order_move'), body: h('div.stack', h('p', t('move_text')), o.joined.length || o.chairs.length ? h('p.muted.small', t('move_apart')) : null, to), actions: [{ label: t('cancel') }, { label: t('move'), primary: true, run: async () => { const x = to.read(); done(await forced((force) => api('order.move', { venue: v.id, id: o.id, ...x, ...force }))); } }] });
}

/** Some of the people, with the dishes they take along. */
export async function moveSome(v, o, done) {
  const f = await api('floor', null, { venue: v.id });
  const lines = o.lines.filter((l) => l.status !== 'cancelled' && l.qty > l.paid);
  const known = lines.some((l) => l.person); // the dishes say whose they are
  const who = known ? chips(t('who_moves'), [], Array.from({ length: Math.max(o.people, ...lines.map((l) => l.person)) }, (_, i) => [String(i + 1), t('person_n', { n: i + 1 })])) : stepper(t('how_many_move'), 1, 1, o.people - 1);
  const persons = () => (known ? chosen(who).map(Number) : []);
  const n = () => (known ? persons().length : Number(who.value) || 1);
  const take = new Map();
  const list = h('div.counts');
  const draw = () => put(list, lines.map((l) => {
    const val = h('b', `${take.get(l.id) || 0}/${l.qty - l.paid}`);
    const step = (ic, w, d) => iconBtn(ic, `${w}: ${l.name}`, () => { take.set(l.id, Math.min(l.qty - l.paid, Math.max(0, (take.get(l.id) || 0) + d))); draw(); }, { appearance: 'outline' });
    return h('div.count', h('span.grow', named(l), l.person ? h('small.muted', ' ', t('person_n', { n: l.person })) : null), step('minus', t('less'), -1), val, step('plus', t('one_more'), 1));
  }));
  const to = destination(f, o, n, { some: true });
  who.addEventListener('change', () => { if (known) { for (const l of lines) if (l.person) take.set(l.id, persons().includes(l.person) ? l.qty - l.paid : 0); draw(); } to.again(); });
  draw();
  dialog({ title: t('order_split'), width: '32rem', body: h('div.stack.big', h('div.stack.tight', known ? h('strong', t('who_moves')) : null, who), to, lines.length ? h('section.stack.tight', title(t('dishes_along'), 3), list) : null), actions: [{ label: t('cancel') }, { label: t('move'), primary: true, run: async () => {
    if (!n()) throw { code: 'choose_people' };
    const x = to.read();
    await done(await forced((force) => api('order.split', { venue: v.id, id: o.id, ...(known ? { persons: persons() } : { people: n() }), lines: [...take].filter(([, k]) => k).map(([id, qty]) => ({ id, qty })), ...x, ...force })));
  } }] });
}

/** Tables put together with the one of the order, and chairs brought to it. */
export async function arrange(v, o, done) {
  const f = await api('floor', null, { venue: v.id });
  const tb = f.rooms.flatMap((r) => r.tables).find((x) => x.id === o.table);
  if (!tb) return;
  const box = arranger(f, tb, o);
  dialog({ title: t('order_arrange'), body: h('div.stack', h('p', t('arrange_text')), box), actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => done(await forced((force) => api('order.arrange', { venue: v.id, id: o.id, ...box.value, ...force }))) }] });
}
