/**
 * The dining room: the plan with who is sitting where, the takeaways, and the page of an order, where dishes are chosen and sent.
 *   tables             the plan (or the list)
 *   tables/edit        rooms and tables (rooms.js)
 *   tables/screen      the public screen of the orders (order-screen.js)
 *   tables/<order>     one order
 */
import { h, arrow, put, add, icon, btn, primary, dialog, ask, title, item, badge, empty, field, select, toast, go, instead, money, iconBtn, searchField, same, stepper, watch, elapsed, clockTime, tile, tabs, oneOf } from './ui.js';
import { t, getLang } from './i18n.js';
import { timesOpen, timesText } from './times.js';
import { api } from './store.js';
import { floorPlan, tableButton, seatPicker, seatsText } from './floor.js';
import { editor } from './rooms.js';
import { codes } from './codes.js';
import { orderScreen } from './order-screen.js';
import { paint } from './colors.js';
import { installed, slim, swipe } from './native.js';
import { arranger, arrange, chairsNow, forced, heldNow, moveAll, moveBooking, moveSome, tablesOf } from './moves.js';
import { cutText, lineDiscount, linePrice } from './discount.js';
import { asOrdered, changesOf, described, dishFields, howMany, priceOf } from './dish.js';

const VIEW = 'openbistro-floor'; // map or list, chosen on this device
const kept = { room: 0 };

export async function page(box, v, sub, live) {
  if (sub === 'qr') { if (!v.can.includes('rooms.edit')) throw { code: 'not_found' }; return codes(box, v, live); }
  if (sub === 'screen') { if (!v.can.includes('venue.edit')) throw { code: 'not_found' }; return orderScreen(box, v); }
  if (sub && sub !== 'edit') return order(box, v, sub, live);
  const d = await api('floor', null, { venue: v.id });
  if (!live()) return;
  paint(d.colors, d.look);
  if (sub === 'edit') { if (!v.can.includes('rooms.edit')) throw { code: 'not_found' }; return editor(box, v, d.rooms); }
  floor(box, v, d);
}

const people = (n) => (n === 0 ? t('people_0') : n === 1 ? t('one_person') : t('n_people', { n }));
/** A table by its name; a takeaway by its number, the one its customer has been told, and by who it is for. */
export const orderName = (o) => (o.kind === 'table' || o.tableName ? t('table_n', { name: o.tableName }) + (o.seats?.length ? ` · ${seatsText(o.seats)}` : '') : o.name ? `${o.code} · ${o.name}` : t('takeaway_n', { n: o.code }));

export const stateTile = (ic, cls) => { const x = tile(ic, { free: 4, held: 4, taken: 3, ready: 2, asks: 1 }[cls]); x.classList.add('st-' + cls); return x; };

/** What a table needs, the most urgent first: [class, icon, words]. */
export function need(o) {
  if (!o) return ['free', null, t('free')];
  if (o.count.asked) return ['asks', 'bell-ring', t('asked_n', { n: o.count.asked })];
  if (o.calls === 'bill') return ['asks', 'receipt', t('calls_bill')];
  if (o.calls === 'waiter') return ['asks', 'bell-ring', t('calls_waiter')];
  if (o.count.ready) return ['ready', 'concierge-bell', t('ready_n', { n: o.count.ready })];
  if (o.total > 0 && o.rest === 0) return ['taken', 'check', t('paid')];
  if (!Object.values(o.count).some(Boolean)) return ['taken', null, t('to_order')];
  return ['taken', null, o.count.sent ? t('cooking') : o.count.held ? t('waiting_course') : t('all_served')];
}

/** How a shared table is doing: the most urgent of its parties decides the colour, and it is taken only when it is full. */
function needShared(tb, orders) {
  const all = orders.map(need), taken = orders.reduce((n, o) => n + o.seats.length, 0);
  const first = all.find(([c]) => c === 'asks') || all.find(([c]) => c === 'ready');
  return first || [taken >= tb.places ? 'taken' : 'free', null, orders.length ? t(taken >= tb.places ? 'full' : 'seats_free', { n: tb.places - taken }) : t('free')];
}

function floor(box, v, first) {
  let d = first;
  const canEdit = v.can.includes('rooms.edit') && v.status !== 'suspended';
  const out = h('div.stack.big.floor'), roomTabs = h('div', { hidden: true });
  let view = localStorage.getItem(VIEW) || 'map', wanted = '';
  const at = (id) => d.orders.find((o) => o.table === id || o.joined.includes(id));
  const parties = (id) => d.orders.filter((o) => o.table === id);
  const state = (tb) => (tb.shared ? needShared(tb, parties(tb.id)) : need(at(tb.id)));
  const seated = (tb) => new Map(parties(tb.id).flatMap((o) => o.seats.map((n) => [n, o])));
  const booked = (id) => (d.bookings || []).find((b) => b.table === id);
  const held = (tb) => !tb.shared && heldNow(booked(tb.id), d.hold);
  /** The rooms are drawn again only when their names, or how many tables wait there, are not the same: a finger or the keyboard stay where they are. */
  let shown = '';
  const drawRooms = (room) => {
    roomTabs.hidden = !!wanted || view !== 'map' || d.rooms.length < 2;
    const waiting = (r) => r.tables.filter((x) => ['asks', 'ready'].includes(state(x)[0])).length;
    const list = d.rooms.map((r) => [r.id, waiting(r) ? `${r.name} · ${waiting(r)}` : r.name, waiting(r) ? 'bell-ring' : null]);
    if (shown === JSON.stringify(list)) return;
    shown = JSON.stringify(list);
    const inside = roomTabs.contains(document.activeElement);
    put(roomTabs, room ? tabs(t('rooms'), room.id, list, out, (x) => { kept.room = Number(x); draw(); }) : null);
    if (inside) requestAnimationFrame(() => roomTabs.firstChild?.shadowRoot?.querySelector('[aria-selected=true]')?.focus());
  };
  const draw = () => {
    paint(d.colors, d.look);
    const room = d.rooms.find((r) => r.id === kept.room) || d.rooms[0];
    const all = d.rooms.flatMap((r) => r.tables);
    const loose = d.orders.filter((o) => !all.some((x) => x.id === o.table));
    const open = (tb) => { if (tb.shared) { share(v, tb, parties(tb.id), (d.bookings || []).filter((b) => b.table === tb.id)); return; } const o = at(tb.id); if (o) go(`${v.base}/tables/${o.id}`); else sit(v, tb, booked(tb.id), d, async () => { d = await api('floor', null, { venue: v.id }); draw(); }); };
    const describe = (tb) => { if (tb.shared) return `${t('table_n', { name: tb.name })}, ${t('shared_table')}: ${state(tb)[2]}, ${t('seats_taken', { n: seated(tb).size, of: tb.places })}`; const o = at(tb.id), b = booked(tb.id); return [`${t('table_n', { name: tb.name })}: ${!o && held(tb) ? t('not_free') : need(o)[2]}`, ...(o ? [people(o.people), elapsed(o.opened)] : [t('n_places', { n: tb.places })]), b && (!o || held(tb)) ? t('booked_at', { time: clockTime(b.date) }) : null].filter(Boolean).join(', '); };
    const parts = [];
    drawRooms(room);
    if (wanted) { put(out, results(v, d.orders, wanted, (o) => `${v.base}/tables/${o.id}`)); return; }
    if (room && view === 'map') {
      // tables put together: a band from one to the other
      const joints = d.orders.flatMap((o) => o.joined.map((id) => [room.tables.find((x) => x.id === o.table), room.tables.find((x) => x.id === id)])).filter(([a, b]) => a && b).map(([a, b]) => {
        const x = a.x + a.w / 2, y = a.y + a.h / 2, dx = b.x + b.w / 2 - x, dy = b.y + b.h / 2 - y;
        return h('i.joint', { 'aria-hidden': 'true', style: `left:${(x / room.w) * 100}%;top:${(y / room.h) * 100}%;width:${(Math.hypot(dx, dy) / room.w) * 100}%;--turn:${Math.atan2(dy, dx)}rad` });
      });
      parts.push(floorPlan(room, joints, room.tables.map((tb) => {
        const o = at(tb.id), b = booked(tb.id), [cls, ic, words] = state(tb);
        if (tb.shared) { const on = seated(tb); return tableButton(tb, room, { cls: cls + ' shared', ic, label: describe(tb), title: words, chair: (n) => [on.has(n) ? 'on' : '', ''], lines: [`${on.size}/${tb.places}`], onclick: () => open(tb) }); }
        if (o && o.table !== tb.id) return tableButton({ ...tb, chairs: chairsNow(tb, d.orders) }, room, { cls, ic: 'combine', label: describe(tb), title: words, lines: [], onclick: () => open(tb) });
        return tableButton({ ...tb, chairs: chairsNow(tb, d.orders) }, room, { cls: o ? (held(tb) ? cls + ' booked' : cls) : held(tb) ? 'free booked held' : b ? 'free booked' : cls, ic: !o && held(tb) ? 'calendar-days' : ic, label: describe(tb), title: !o && held(tb) ? t('not_free') : words, lines: o ? [`${o.people} · ${elapsed(o.opened)}`] : b ? [clockTime(b.date)] : [String(tb.places)], onclick: () => open(tb) });
      })), h('div.legend.small.muted', [['free', t('free')], ['taken', t('taken')], ['ready', t('ready_to_serve')], ['asks', t('needs_you')], room.tables.some((x) => booked(x.id) && (x.shared || (!at(x.id) ? !held(x) : held(x)))) ? ['booked', t('booked')] : null, room.tables.some((x) => !at(x.id) && held(x)) ? ['held', t('not_free')] : null].filter(Boolean).map(([c, w]) => h('span', h('i.' + c, { 'aria-hidden': 'true' }), w))));
    } else if (room && installed) {
      // on a phone and a tablet the list is a wall of tables: the colour says the state, as on the plan
      parts.push(...d.rooms.map((r) => h('section.stack.tight', d.rooms.length > 1 ? title(r.name) : null, h('div.wall', r.tables.map((tb) => {
        const o = at(tb.id), b = booked(tb.id), [cls, ic, words] = state(tb), wait = !o && held(tb);
        if (!tb.shared && o && o.table !== tb.id) return null; // it is in the one it was put together with
        const all = tb.shared ? parties(tb.id) : [], name = tb.shared ? tb.name : o?.tableName || tb.name;
        return h('button.wt.' + (wait ? 'free.held' : cls), { type: 'button', 'aria-label': describe(tb), onclick: () => open(tb) },
          h('span.wt-n', h('b', name), wait ? icon('calendar-days') : ic ? icon(ic) : null), h('span.wt-w', wait ? t('not_free') : words),
          h('small', tb.shared ? t('seats_taken', { n: seated(tb).size, of: tb.places }) : o ? `${o.people ? o.people + ' · ' : ''}${elapsed(o.opened)}` : b ? clockTime(b.date) : t('n_places', { n: tb.places })),
          o && !tb.shared && o.total ? h('strong', money(o.total, v.currency)) : all.length ? h('strong', money(all.reduce((s, x) => s + x.total, 0), v.currency)) : null);
      })))));
    } else if (room) {
      parts.push(...d.rooms.map((r) => h('section.stack.tight', d.rooms.length > 1 ? title(r.name) : null, h('sav-list', { appearance: 'card' }, r.tables.map((tb) => {
        const o = at(tb.id), b = booked(tb.id), [cls, ic, words] = state(tb);
        if (tb.shared) { const all = parties(tb.id); return item(t('table_n', { name: tb.name }), { button: true, onclick: () => open(tb), prefix: stateTile(ic || 'users', cls), description: [words, t('seats_taken', { n: seated(tb).size, of: tb.places }), all.length ? t(all.length === 1 ? 'one_party' : 'n_parties', { n: all.length }) : null].filter(Boolean).join(' · '), suffix: all.length ? h('strong', money(all.reduce((s, x) => s + x.total, 0), v.currency)) : null }); }
        if (o && o.table !== tb.id) return null; // it is in the row of the table it was put together with
        return item(o ? orderName(o) : t('table_n', { name: tb.name }), { button: true, onclick: () => open(tb), prefix: !o && held(tb) ? stateTile('calendar-days', 'held') : stateTile(ic || 'armchair', cls), description: [!o && held(tb) ? t('not_free') : words, o ? people(o.people) : t('n_places', { n: tb.places }), o ? elapsed(o.opened) : null, b && (!o || held(tb)) ? t('booked_at', { time: clockTime(b.date) }) + (o ? '' : `: ${b.name}`) : null].filter(Boolean).join(' · '), suffix: o ? h('strong', money(o.total, v.currency)) : null });
      })))));
    } else parts.push(h('sav-card', empty('armchair', t('no_rooms'), t(canEdit ? 'no_rooms_text' : 'no_rooms_staff'), canEdit ? primary(t('rooms_edit'), { icon: 'edit', size: 'lg', href: `${v.base}/tables/edit` }) : null)));
    if (loose.length) parts.push(h('section.stack.tight', title(t('takeaways')), h('sav-list', { appearance: 'card' }, loose.map((o) => { const [cls, ic, words] = need(o); return item(orderName(o), { href: `${v.base}/tables/${o.id}`, prefix: stateTile(ic || 'shopping-bag', cls), description: [words, o.due ? t('for_time', { time: clockTime(o.due) }) : elapsed(o.opened), o.chairs.length ? t('extra_chairs', { n: o.chairs.reduce((s, c) => s + c.n, 0) }) : null, o.phone].filter(Boolean).join(' · '), suffix: h('strong', money(o.total, v.currency)) }); }))));
    put(out, parts);
  };
  const views = tabs(t('view'), view, [['map', t('view_map')], ['list', t('view_list')]], out, (x) => { view = x; localStorage.setItem(VIEW, view); draw(); });
  const words = d.orders.length ? t('tables_open', { n: d.orders.length, total: money(d.orders.reduce((s, o) => s + o.total, 0), v.currency) }) : t('tables_t');
  const away = (installed ? primary : btn)(t('takeaway'), { icon: 'shopping-bag', size: 'lg', class: 'fab', onclick: () => { takeaway(v); } });
  const search = searchField(t('find_order'), (x) => { wanted = same(x); draw(); });
  // a phone: the field to look for something opens from its icon, and what is done now and then is behind three dots
  const small = slim(), some = d.rooms.length || d.orders.length;
  const find = small && some ? iconBtn('search', t('find_order'), () => { search.hidden = !search.hidden; if (search.hidden) { search.value = ''; wanted = ''; draw(); } else requestAnimationFrame(() => search.focus()); }, { size: 'lg' }) : null;
  const rare = small && canEdit ? h('sav-dropdown', { placement: 'bottom-end', label: t('more'), 'sheet-on-mobile': true }, btn(null, { slot: 'trigger', icon: 'more-horizontal', label: t('more'), size: 'lg', appearance: 'ghost' }), [['edit', 'edit', t('rooms_edit')], ['screen', 'monitor', t('screen')]].map(([value, ic, label]) => h('sav-menu-item', { value }, icon(ic, { slot: 'prefix' }), label))) : null;
  rare?.addEventListener('sav-select', (e) => { go(`${v.base}/tables/${e.detail.value}`); });
  search.hidden = small;
  swipe(out, (dir) => { const i = d.rooms.findIndex((r) => r.id === (kept.room || d.rooms[0]?.id)) + dir; if (view !== 'map' || wanted || !d.rooms[i]) return false; kept.room = d.rooms[i].id; shown = ''; draw(); return true; });
  add(box, h('div.page-head', h('div.row.grow.tt', title(t('tables'), 1, { subtitle: words }), find, small ? rare : canEdit ? iconBtn('edit', t('rooms_edit'), () => { go(`${v.base}/tables/edit`); }, { size: 'lg', appearance: 'outline' }) : null,
      small ? null : canEdit ? iconBtn('monitor', t('screen'), () => { go(`${v.base}/tables/screen`); }, { size: 'lg', appearance: 'outline' }) : d.screen ? btn(null, { icon: 'monitor', label: t('screen'), title: t('screen'), href: d.screen, target: '_blank', size: 'lg', appearance: 'outline' }) : null),
    installed ? away : h('div.row.wrap', d.rooms.length ? views : null, away)), installed ? h('div.tools', d.rooms.length ? views : null, some ? search : null, roomTabs) : [d.rooms.length || d.orders.length ? search : null, roomTabs], out);
  draw();
  let drawn = Date.now();
  watch(box, async () => { const n = await api('floor', null, { venue: v.id, rev: d.rev }); if (!n.same) d = n; else if (Date.now() - drawn < 20000) return false; drawn = Date.now(); draw(); return !n.same; }); // the minutes go on also when nothing changes
}

/** The orders that have something of what was written: a dish, the name of a table or of a customer, a note. Also in the list of the till. */
export function results(v, orders, wanted, href) {
  const found = orders.map((o) => [o, o.dishes.filter((x) => same(x.name).includes(wanted)), same([orderName(o), o.code, o.name, o.phone, o.note].join(' ')).includes(wanted)]).filter(([, dishes, itself]) => dishes.length || itself);
  if (!found.length) return h('sav-card', empty('search', t('nothing_found'), t('find_order_t')));
  return h('section.stack.tight', h('p.muted', { role: 'status' }, t(found.length === 1 ? 'one_found' : 'n_found', { n: found.length })), h('sav-list', { appearance: 'card' }, found.map(([o, dishes]) => item(orderName(o), { href: href(o), prefix: tile(o.kind === 'table' || o.tableName ? 'armchair' : 'shopping-bag', o.closed ? 4 : 3),
    description: [dishes.map((x) => `${x.qty}× ${x.name}`).join(', '), o.kind === 'table' && o.name ? o.name : null, o.closed && o.tableName ? t('number_n', { n: o.code }) : null, o.closed ? clockTime(o.closed) : elapsed(o.opened)].filter(Boolean).join(' · '), suffix: h('strong', money(o.total, v.currency)) }))));
}

/** Somebody sits at a free table. When it is booked, it is said who they are: who booked it, or others, also when the table should wait. */
function sit(v, tb, b, d, again) {
  const held = heldNow(b, d.hold), late = b && Date.parse(b.date) < Date.now(), can = v.can.includes('bookings') && v.status !== 'suspended';
  const who = b ? oneOf(t('who_sits'), held ? 'booking' : 'others', [['booking', b.name], ['others', t('others_sit')]]) : null;
  let sits = held ? 'booking' : 'others';
  const theirs = () => sits === 'booking';
  const n = stepper(t('how_many'), theirs() ? b.people : tb.places, 0, 99);
  // more people than chairs: other tables, or chairs of others
  const more = arranger(d, tb), fold = h('sav-details', h('span', { slot: 'summary' }, t('order_arrange')), more);
  const tight = h('p.small', { role: 'status' });
  const look = () => { const k = Number(n.value) || 0, c = more.chairs; tight.textContent = k > c ? t(k - c === 1 ? 'one_chair_short' : 'n_chairs_short', { n: k - c }) : ''; tight.hidden = k <= c; if (k > c) fold.open = true; };
  for (const e of ['input', 'change']) n.addEventListener(e, look);
  more.addEventListener('change', look);
  look();
  const note = field(t('table_note'), theirs() ? b.name : '', { maxlength: 300, placeholder: t('table_note_ph'), autocomplete: 'off' });
  const stays = h('p.small', { role: 'status' });
  const act = (run) => () => { box.hide(); return run(); };
  const box = dialog({ title: t('table_n', { name: tb.name }), width: '28rem', body: h('div.stack',
    b ? h('sav-alert', { variant: held ? 'warning' : 'info', heading: held ? t('not_free') : null }, t('booked_for', { name: b.name, n: b.people, time: clockTime(b.date) }),
      can ? h('div.row.wrap.top', btn(t('booking_move'), { icon: 'armchair', size: 'sm', onclick: act(async () => { const { bookings } = await api('bookings', null, { venue: v.id }); moveBooking(v, bookings.find((x) => x.id === b.id) || b, { ...d, bookings }, again); }) }), late ? btn(t('no_show'), { icon: 'user-round', size: 'sm', onclick: act(async () => { await api('booking.status', { venue: v.id, id: b.id, status: 'noshow' }); toast(t('saved')); await again(); }) }) : null) : null) : null,
    b ? h('div.stack.tight', h('strong.small', t('who_sits')), who, stays) : null, n, tight, fold, note),
  actions: [{ label: t('cancel') }, { label: t('open_table'), primary: true, run: async () => {
    const own = theirs() ? { booking: b.id } : held ? { force: true } : {};
    const { order: o } = await forced((force) => api('order.open', { venue: v.id, table: tb.id, people: Number(n.value) || 0, note: note.value, ...more.value, ...own, ...force }));
    go(`${v.base}/tables/${o.id}`);
  } }] });
  if (!b) return;
  const go1 = box.querySelector('sav-button[slot="footer"][variant="primary"]');
  const turn = () => { stays.textContent = theirs() ? '' : t(held ? 'stays_booked' : 'free_by', { time: clockTime(b.date) }); stays.hidden = theirs(); go1.textContent = t(held && !theirs() ? 'open_anyway' : 'open_table'); };
  who.addEventListener('change', () => { sits = String(who.value); n.value = theirs() ? b.people : tb.places; if (theirs() ? !note.value : note.value === b.name) note.value = theirs() ? b.name : ''; turn(); look(); });
  turn();
}

/** A shared table: who is there already, and the seats for who arrives. */
function share(v, tb, orders, bookings) {
  const taken = new Set(orders.flatMap((o) => o.seats));
  const room = tb.places - taken.size;
  let booking = null;
  const seats = h('div'), note = field(t('table_note'), '', { maxlength: 300, placeholder: t('table_note_ph'), autocomplete: 'off' });
  let picker = room ? seatPicker(tb, taken, 2) : null;
  const seat = (b) => { booking = b; picker = seatPicker(tb, taken, b.people); note.value = b.name; put(seats, picker); };
  const box = dialog({ title: t('table_n', { name: tb.name }), width: '32rem', body: h('div.stack.big',
    orders.length ? h('section.stack.tight', title(t('who_is_here')), h('sav-list', { appearance: 'card' }, orders.map((o) => { const [cls, ic, words] = need(o); return item(seatsText(o.seats), { button: true, onclick: () => { box.hide(); go(`${v.base}/tables/${o.id}`); }, prefix: stateTile(ic || 'users', cls), description: `${words} · ${elapsed(o.opened)}`, suffix: h('strong', money(o.total, v.currency)) }); }))) : null,
    room ? h('section.stack.tight', orders.length ? title(t('who_arrives')) : null, bookings.map((b) => btn(t('seat_booking', { name: b.name, n: b.people, time: clockTime(b.date) }), { icon: 'calendar-days', block: true, onclick: () => { seat(b); } })), put(seats, picker), note) : h('sav-alert', t('table_full'))),
  actions: room ? [{ label: t('cancel') }, { label: t('open_table'), primary: true, run: async () => {
    if (!picker.seats.length) throw { code: 'choose_seats' };
    const { order: o } = await api('order.open', { venue: v.id, table: tb.id, seats: picker.seats, note: note.value, ...(booking ? { booking: booking.id } : {}) });
    go(`${v.base}/tables/${o.id}`);
  } }] : [{ label: t('close') }] });
}

export function takeaway(v) {
  const name = field(t('customer'), '', { maxlength: 60, autocomplete: 'off' }), phone = field(t('phone_optional'), '', { type: 'tel', inputmode: 'tel', maxlength: 40, autocomplete: 'off' });
  const due = h('sav-time-picker', { label: t('due_time'), step: 5, clearable: true, 'sheet-on-mobile': true });
  dialog({ title: t('takeaway'), width: '26rem', body: h('div.stack', name, phone, due), actions: [{ label: t('cancel') }, { label: t('go_on'), primary: true, run: async () => { const { order: o } = await api('order.open', { venue: v.id, name: name.value, phone: phone.value, due: due.value || '' }); go(`${v.base}/tables/${o.id}`); } }] });
}

// ------------------------------------------------------------------ one order

/** The dishes chosen and not sent yet: they stay here until they are sent, also when the page is left. */
const DRAFT = (id) => 'openbistro-draft-' + id;
const readDraft = (id) => { try { return JSON.parse(sessionStorage.getItem(DRAFT(id))) || []; } catch { return []; } };
const writeDraft = (id, x) => { if (x.length) sessionStorage.setItem(DRAFT(id), JSON.stringify(x)); else sessionStorage.removeItem(DRAFT(id)); };
const STATUS = { asked: ['bell-ring', 'warning'], held: ['clock', 'neutral'], sent: ['flame', 'primary'], ready: ['concierge-bell', 'warning'], served: ['check', 'success'], cancelled: ['x', 'danger'] };
const statusBadge = (s) => h('sav-badge', { variant: STATUS[s][1], appearance: 'soft' }, icon(STATUS[s][0]), ' ', t('line_' + s));

async function order(box, v, id, live) {
  let [{ order: o, rev }, menu] = await Promise.all([api('order', null, { venue: v.id, id }), api('menu', null, { venue: v.id })]);
  if (!live()) return;
  if (o.status !== 'open') { instead(v.can.includes('bill') ? `${v.base}/bill/${o.id}` : v.base + '/tables'); return; }
  let draft = readDraft(o.id);
  let cat = '', words = '';
  const back = () => go(v.base + '/tables');
  const call = async (what, body = {}) => { const d = await api(what, { venue: v.id, id: o.id, ...body }); if (d.order) { o = d.order; rev = d.rev; } drawAll(); return d; };
  const find = (i) => menu.items.find((x) => x.id === i);
  const catOf = (i) => menu.categories.find((c) => c.id === i.category);

  const head = h('div.page-head'), picker = h('div.picker.stack'), grid = h('div.dishes-grid'), ticket = h('div.ticket.stack'), bar = h('div.bar.send');
  const root = h('div.order', { 'data-view': o.lines.length ? 'ticket' : 'add' });
  const swap = tabs(t('view'), root.dataset.view, [['ticket', t('the_order')], ['add', t('add_dishes')]], root, (x) => { root.dataset.view = x; });
  swap.classList.add('swap');
  const show = (x) => { root.dataset.view = x; swap.value = x; };

  const toBill = () => (v.can.includes('bill') ? btn(`${t('bill')} · ${money(o.totals.total, v.currency)}`, { icon: 'receipt', size: 'lg', href: `${v.base}/bill/${o.id}` }) : null);
  function drawHead() {
    const more = h('sav-dropdown', { placement: 'bottom-end', label: t('more'), 'sheet-on-mobile': true }, btn(null, { slot: 'trigger', icon: 'more-horizontal', label: t('more'), size: 'lg' }),
      [['edit', 'edit', t('order_edit')], ['move', 'move', t('order_move')], o.kind === 'table' && o.people > 1 ? ['some', 'split', t('order_split')] : null, o.table && !o.seats.length ? ['arrange', 'combine', t('order_arrange')] : null, ['cancel', 'trash', t('order_cancel')]].filter(Boolean).map(([value, ic, label]) => h('sav-menu-item', { value }, icon(ic, { slot: 'prefix' }), label)));
    more.addEventListener('sav-select', (e) => ({ edit: editOrder, move: () => moveAll(v, o, moved), some: () => moveSome(v, o, moved), arrange: () => arrange(v, o, (d) => { o = d.order; rev = d.rev; drawAll(); }), cancel: cancelOrder })[e.detail.value]());
    const sub = [o.kind === 'table' ? people(o.people) : t('takeaway'), o.tableName ? t('number_n', { n: o.code }) : null, o.due ? t('for_time', { time: clockTime(o.due) }) : elapsed(o.opened), o.phone].filter(Boolean).join(' · ');
    put(head, h('div.row.grow.tt', arrow(back, { size: 'lg' }), title(orderName(o), 1, { subtitle: sub }), installed ? more : null), h('div.row.to-bill', installed ? null : more, toBill()));
  }

  swipe(root, (dir) => { const x = dir > 0 ? 'add' : 'ticket'; if (root.dataset.view === x || !swap.offsetParent) return false; show(x); return true; });

  // ---- choosing
  let minute = 0; // some dishes can be ordered only at some times
  function drawPicker() {
    minute = new Date().getMinutes();
    const on = menu.items.filter((i) => i.active && (words ? same(i.name).includes(words) : !cat || String(i.category) === cat));
    const many = (i) => draft.filter((x) => x.item === i.id).reduce((s, x) => s + x.qty, 0);
    put(grid, on.length ? on.map((i) => h('button.pick', { type: 'button', class: !i.soldOut && notNow(i) ? 'later' : null, disabled: !!i.soldOut, 'aria-label': `${i.name}, ${money(i.price, v.currency)}${i.soldOut ? ', ' + t('sold_out_today') : notNow(i) ? ', ' + t('times_only', { when: timesText(timesFor(i), getLang()) }) : ''}`, onclick: () => pick(i) }, h('strong', i.name), h('span', i.soldOut ? t(i.soldOut === 'today' ? 'sold_out_today' : 'sold_out_off') : money(i.price, v.currency), !i.soldOut && notNow(i) ? h('span.when', icon('clock'), timesText(timesFor(i), getLang())) : null), many(i) ? h('b.n', String(many(i))) : null)) : h('p.muted', menu.items.length ? t('nothing_found') : t('no_dishes')));
  }
  const cats = h('sav-chip-group.scroll', { 'aria-label': t('categories'), value: '' }, h('sav-chip', { value: '', size: 'lg' }, t('all')), menu.categories.map((c) => h('sav-chip', { value: c.id, size: 'lg' }, c.name)));
  cats.addEventListener('change', () => { cat = String(cats.value || ''); drawPicker(); });
  put(picker, searchField(t('find_dish'), (x) => { words = same(x); drawPicker(); }), cats, grid);

  /** Out of its hours a dish can still be added by the staff: once it is in the order, it does not ask again. */
  const timesFor = (i) => i.times || catOf(i).times;
  const notNow = (i) => !timesOpen(timesFor(i), v.timezone, o.due ? new Date(o.due) : new Date());
  function pick(i) {
    if (!notNow(i) || draft.some((x) => x.item === i.id)) { choose(i); return; }
    ask(t('not_now_q', { name: i.name }), t('not_now_text', { when: timesText(timesFor(i), getLang()) }), t('add_anyway'), () => { setTimeout(() => choose(i)); });
  }
  /** A dish with nothing to choose is added with one tap; the others ask. */
  function choose(i) {
    const x = { item: i.id, qty: 1, options: i.options.filter((g) => !g.many && g.required).map((g) => [g.name, g.choices[0].name]), leftOut: [], note: '', person: 0, course: catOf(i).course };
    if (i.options.length) { lineBox(i, x, true); return; }
    draft.push(x);
    keep();
    navigator.vibrate?.(10);
  }
  /** Equal dishes are one line, where the first of them is. */
  const alike = (x) => JSON.stringify([x.item, x.options, x.leftOut || [], x.note, x.person, x.course]);
  const gather = () => { const seen = new Map(); draft = draft.filter((x) => { const k = alike(x), y = seen.get(k); if (y) { y.qty = Math.min(99, y.qty + x.qty); return false; } seen.set(k, x); return true; }); };
  const keep = () => { gather(); writeDraft(o.id, draft); drawPicker(); drawTicket(); };

  const persons = (x) => select(t('for_whom'), String(x || 0), [['0', t('everybody')], ...Array.from({ length: Math.max(o.people, x || 0) }, (_, n) => [String(n + 1), t('person_n', { n: n + 1 })])]);
  const courses = (x) => select(t('course'), String(x), [1, 2, 3, 4, 5].map((n) => [String(n), t('course_n', { n })]));

  /** A dish that has not been sent: its choices, what is left out, the note. Of several equal ones, also only some. */
  function lineBox(i, x, fresh) {
    const f = dishFields(i, x, v.currency, () => tell());
    const some = !fresh && x.qty > 1 ? howMany(x.qty, x.qty, (n) => { qty.hidden = !!n; tell(); }) : null;
    const qty = stepper(t('quantity'), x.qty, 1, 99);
    const note = field(t('kitchen_note'), x.note, { maxlength: 200, placeholder: t('kitchen_note_ph'), autocomplete: 'off' });
    const who = persons(x.person), when = courses(x.course);
    const sum = h('p.sum');
    const many = () => some?.only() || Math.max(1, Number(qty.value) || 1);
    function tell() { sum.textContent = money(priceOf(i, f.options()) * many(), v.currency); }
    qty.addEventListener('input', tell);
    qty.addEventListener('change', tell);
    dialog({ title: i.name, body: h('div.stack', some?.box, f.parts, h('div.two', qty, who), when, note, sum),
      actions: [fresh ? { label: t('cancel') } : { label: t('remove_dish'), run: () => { const n = some?.only(); if (n) x.qty -= n; else draft = draft.filter((y) => y !== x); keep(); } }, { label: t(fresh ? 'add' : 'done'), primary: true, run: () => {
        const n = some?.only() || 0, now = { qty: many(), options: f.options(), leftOut: f.leftOut(), note: String(note.value).trim(), person: Number(who.value), course: Number(when.value) };
        if (fresh) draft.push({ ...x, ...now });
        else if (n) { x.qty -= n; draft.splice(draft.indexOf(x) + 1, 0, { ...x, ...now }); }
        else Object.assign(x, now);
        keep();
      } }] });
    tell();
  }

  // ---- the order so far
  function drawTicket() {
    const parts = [];
    if (o.calls) parts.push(h('sav-alert', { variant: 'warning', heading: t(o.calls === 'bill' ? 'calls_bill' : 'calls_waiter') }, btn(t('calls_done'), { icon: 'check', onclick: () => call('order.answered') })));
    // a table opened by its customers, from the QR code: nobody has said how many they are, and the cover charge needs it
    if (o.kind === 'table' && o.people === 0 && o.lines.length) parts.push(h('sav-alert', { heading: t('how_many') }, h('div.stack.tight', h('span', t('people_0_t')), h('div.row', btn(t('people_say'), { icon: 'users', onclick: () => { editOrder(); } })))));
    if (o.note) parts.push(h('sav-alert', { heading: t('table_note') }, o.note));
    const asked = o.lines.filter((l) => l.status === 'asked');
    if (asked.length) parts.push(h('sav-card.asked', h('div.stack', title(t('asked_title'), 2, { subtitle: t('asked_text') }), h('div.lines', asked.map((l) => line(l))), h('div.row.wrap', primary(t('accept'), { icon: 'check', onclick: () => call('order.answer', { accept: true }) }), btn(t('refuse'), { appearance: 'ghost', onclick: () => { ask(t('refuse_q'), t('refuse_text'), t('refuse'), async () => { await call('order.answer', { accept: false }); }, { danger: true }); } })))));
    if (draft.length) {
      const several = o.tableName && new Set(draft.filter((x) => catOf(find(x.item) || {})?.station !== 'none').map((x) => x.course)).size > 1;
      parts.push(h('sav-card.draft', h('div.stack', title(t('to_send')), h('div.lines', draft.map((x) => { const i = find(x.item); if (!i) return null; return h('button.line', { type: 'button', onclick: () => lineBox(i, x, false) }, h('b.q', x.qty + '×'), h('span.line-t', h('strong', i.name), detail(x, several ? x.course : 0)), h('span.line-p', money(priceOf(i, x.options) * x.qty, v.currency)), icon('edit', { class: 'line-e' })); })), several ? h('p.muted.small', t('hold_text')) : null, draft.some((x) => x.qty > 1) ? h('p.muted.small', t('one_of_them')) : null)));
    }
    const mine = o.lines.filter((l) => l.status !== 'asked');
    const ready = mine.filter((l) => l.status === 'ready');
    if (ready.length > 1 && v.can.includes('kitchen')) parts.push(h('div.row', btn(t('serve_all', { n: ready.length }), { icon: 'check-check', block: true, size: 'lg', onclick: () => serve(ready.map((l) => l.id), 'served') })));
    for (const c of [...new Set(mine.map((l) => l.course))]) {
      const here = mine.filter((l) => l.course === c);
      parts.push(h('section.stack.tight', h('div.row', title(t('course_n', { n: c })), here.some((l) => l.status === 'held') ? btn(t('start_course'), { icon: 'flame', onclick: () => call('order.course', { course: c }) }) : null), h('div.lines.boxed', here.map((l) => line(l)))));
    }
    if (!parts.length || (!mine.length && !asked.length && !draft.length)) parts.push(h('sav-card', empty('utensils', t('order_empty'), t('order_empty_text'), h('div.only-small', primary(t('add_dishes'), { icon: 'plus', size: 'lg', onclick: () => { show('add'); } })))));
    else if (mine.length) parts.push(h('p.sum', t('total'), ' ', h('strong', money(o.totals.total, v.currency))));
    put(ticket, parts);
    const n = draft.reduce((s, x) => s + x.qty, 0);
    bar.hidden = !n && !(installed && v.can.includes('bill'));
    bar.classList.toggle('pay', !n); // on a phone the bill takes the place of what is to be sent
    put(bar, !n ? toBill() : h('span.grow', h('strong', n === 1 ? t('one_to_send') : t('n_to_send', { n })), ' ', h('span.muted', money(draft.reduce((s, x) => s + priceOf(find(x.item) || { price: 0, options: [] }, x.options) * x.qty, 0), v.currency))), n ? primary(t('send'), { icon: 'send', size: 'lg', onclick: send }) : null);
  }
  const detail = (x, course) => [changesOf(x), x.note ? h('small.note', x.note) : null, x.person || course ? h('small.muted', [x.person ? t('person_n', { n: x.person }) : '', course ? t('course_n', { n: course }) : ''].filter(Boolean).join(' · ')) : null];
  const line = (l) => h('div.line-row' + (l.status === 'cancelled' ? '.gone' : ''), h('button.line', { type: 'button', disabled: l.status === 'cancelled', onclick: () => sentBox(l) }, h('b.q', l.qty + '×'), h('span.line-t', h('strong', l.name), detail(l, 0), h('span.badges', statusBadge(l.status), l.changed ? badge(t('dish_changed'), 'warning') : null, l.full === null ? null : badge(cutText(l, v.currency), 'primary'))), h('span.line-p', linePrice(l, v.currency))),
    l.status === 'ready' && v.can.includes('kitchen') ? iconBtn('check', `${t('mark_served')}: ${l.name}`, () => serve([l.id], 'served'), { size: 'lg', appearance: 'outline' }) : null);
  const serve = async (ids, status) => { await api('line.status', { venue: v.id, ids, status }); await reload(); };
  const reload = async () => { const d = await api('order', null, { venue: v.id, id: o.id }); o = d.order; rev = d.rev; drawAll(); };

  async function send() {
    const lines = draft.map(({ item: i, qty, options, leftOut, note, person, course }) => ({ item: i, qty, options, leftOut, note, person, course }));
    try { await call('order.send', { lines, hold: true }); } catch (e) {
      if (['item_sold_out', 'item_gone'].includes(e.code)) { menu = await api('menu', null, { venue: v.id }); drawAll(); }
      throw e;
    }
    draft = [];
    keep();
    show('ticket');
    toast(t('sent'));
  }

  /** A dish that has already been sent: until it is ready it can change, also only some of several equal ones. */
  function sentBox(l) {
    const free = ['asked', 'held', 'sent'].includes(l.status) || l.station === 'none' || v.can.includes('bill.edit');
    const i = asOrdered(find(l.item), l), left = l.qty - l.paid;
    const f = free && left ? dishFields(i, l, v.currency, () => tell()) : null;
    const some = l.qty > 1 && left ? howMany(l.qty, left, (n) => { qty.hidden = !!n; tell(); }) : null;
    const qty = stepper(t('quantity'), l.qty, 1, 99);
    const note = field(t('kitchen_note'), l.note, { maxlength: 200, placeholder: t('kitchen_note_ph'), autocomplete: 'off' });
    const who = persons(l.person), when = courses(l.course);
    const sum = f?.parts.some(Boolean) && l.full === null ? h('p.sum') : null;
    const many = () => some?.only() || Math.max(1, Number(qty.value) || 1);
    function tell() { if (sum) sum.textContent = money(priceOf(i, f.options()) * many(), v.currency); }
    qty.addEventListener('input', tell);
    qty.addEventListener('change', tell);
    const cancel = () => { d.hide(); const why = field(t('why_optional'), '', { maxlength: 120, autocomplete: 'off' }); ask(t('cancel_dish_q', { name: l.name }), t('cancel_dish_text'), t('cancel_dish'), async () => { await call('line.cancel', { id: l.id, reason: why.value }); }, { danger: true, body: h('div.top-gap', why) }); };
    const d = dialog({ title: l.name, body: h('div.stack', h('p.muted.small', [t('line_' + l.status), l.by ? t('by_at', { name: l.by, time: clockTime(l.created) }) : clockTime(l.created), f ? '' : described(l)].filter(Boolean).join(' · ')), some?.box, f?.parts, h('div.two', qty, who), when, note, sum,
      h('div.row.wrap', l.status === 'served' && l.station !== 'none' && v.can.includes('kitchen') ? btn(t('not_served'), { icon: 'undo', onclick: async () => { d.hide(); await serve([l.id], 'ready'); } }) : null, v.can.includes('bill.edit') && l.qty > l.paid ? btn(t('line_discount'), { icon: 'percent', onclick: () => { d.hide(); lineDiscount(v, l, v.currency, reload); } }) : null, btn(t('cancel_dish'), { icon: 'trash', variant: 'danger', onclick: () => { cancel(); } }))),
    actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => {
      const only = some?.only() || 0;
      await call('line.save', { id: l.id, qty: Number(qty.value) || 1, note: note.value, person: Number(who.value), course: Number(when.value), ...(only ? { only } : {}), ...(f?.changed() ? { options: f.options(), leftOut: f.leftOut() } : {}) });
    } }] });
    tell();
  }

  // ---- the order as a whole
  async function editOrder() {
    let picker = null;
    if (o.seats.length) {
      const f = await api('floor', null, { venue: v.id }), tb = f.rooms.flatMap((r) => r.tables).find((x) => x.id === o.table);
      if (tb?.shared) picker = seatPicker(tb, new Set(f.orders.filter((x) => x.table === tb.id && x.id !== o.id).flatMap((x) => x.seats)), o.seats);
    }
    const n = stepper(t('how_many'), o.people, 0, 500), name = field(t('customer'), o.name, { maxlength: 60, autocomplete: 'off' }), phone = field(t('phone_optional'), o.phone, { type: 'tel', maxlength: 40, autocomplete: 'off' });
    const note = h('sav-textarea', { label: t('table_note'), value: o.note, maxlength: 300, rows: 2, help: t('table_note_help') });
    dialog({ title: orderName(o), body: h('div.stack', picker || (o.kind === 'table' ? n : [name, phone]), note), actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => { if (picker && !picker.seats.length) throw { code: 'choose_seats' }; await call('order.save', { people: Number(n.value) || 0, ...(picker ? { seats: picker.seats } : {}), name: name.value, phone: phone.value, note: note.value }); } }] });
  }
  /** After people have moved: the order they are in now, with what had been chosen and not sent. */
  const moved = async (d) => {
    if (d.order.id !== o.id) { const both = [...readDraft(d.order.id), ...draft]; writeDraft(o.id, []); writeDraft(d.order.id, both); }
    toast(t('moved'));
    go(`${v.base}/tables/${d.to || d.order.id}`);
  };
  const cancelOrder = () => ask(t('order_cancel_q', { name: orderName(o) }), t('order_cancel_text'), t('order_cancel'), async () => { await api('order.cancel', { venue: v.id, id: o.id }); writeDraft(o.id, []); back(); }, { danger: true });

  function drawAll() { drawHead(); drawPicker(); drawTicket(); }
  put(root, picker, ticket);
  add(box, head, swap, root, bar);
  document.title = `${orderName(o)} · OpenBistro`;
  drawAll();
  watch(box, async () => { const d = await api('order', null, { venue: v.id, id: o.id, rev }); if (d.same) { if (new Date().getMinutes() !== minute) drawPicker(); return false; } if (d.order.status !== 'open') { back(); return true; } o = d.order; rev = d.rev; menu = await api('menu', null, { venue: v.id }); drawAll(); return true; });
}
