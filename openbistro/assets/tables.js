/**
 * The dining room: the plan with who is sitting where, the takeaways, and the page of an order, where dishes are chosen and sent.
 *   tables             the plan (or the list)
 *   tables/edit        rooms and tables (rooms.js)
 *   tables/<order>     one order
 */
import { h, put, add, icon, btn, primary, dialog, ask, title, item, badge, empty, field, select, toast, go, money, chips, chosen, iconBtn, searchField, same, stepper, watch, elapsed, clockTime, tile } from './ui.js';
import { t } from './i18n.js';
import { api } from './store.js';
import { floorPlan, tableButton } from './floor.js';
import { editor } from './rooms.js';

const VIEW = 'openbistro-floor'; // map or list, chosen on this device
const kept = { room: 0 };

export async function page(box, v, sub, live) {
  if (sub && sub !== 'edit') return order(box, v, sub, live);
  const d = await api('floor', null, { venue: v.id });
  if (!live()) return;
  if (sub === 'edit') { if (!v.can.includes('rooms.edit')) throw { code: 'not_found' }; return editor(box, v, d.rooms); }
  floor(box, v, d);
}

const people = (n) => (n === 1 ? t('one_person') : t('n_people', { n }));
export const orderName = (o) => (o.kind === 'table' || o.tableName ? t('table_n', { name: o.tableName }) : o.name || t('takeaway_n', { n: o.number }));

/** What a table needs, the most urgent first: [class, icon, words]. */
function need(o) {
  if (!o) return ['free', null, t('free')];
  if (o.count.asked) return ['asks', 'bell-ring', t('asked_n', { n: o.count.asked })];
  if (o.calls === 'bill') return ['asks', 'receipt', t('calls_bill')];
  if (o.calls === 'waiter') return ['asks', 'bell-ring', t('calls_waiter')];
  if (o.count.ready) return ['ready', 'concierge-bell', t('ready_n', { n: o.count.ready })];
  if (o.total > 0 && o.rest === 0) return ['taken', 'check', t('paid')];
  if (!Object.values(o.count).some(Boolean)) return ['taken', null, t('to_order')];
  return ['taken', null, o.count.sent ? t('cooking') : o.count.held ? t('waiting_course') : t('all_served')];
}

function floor(box, v, first) {
  let d = first;
  const canEdit = v.can.includes('rooms.edit') && v.status !== 'suspended';
  const out = h('div.stack.big');
  let view = localStorage.getItem(VIEW) || 'map';
  const at = (id) => d.orders.find((o) => o.table === id);
  const booked = (id) => (d.bookings || []).find((b) => b.table === id);
  const draw = () => {
    const room = d.rooms.find((r) => r.id === kept.room) || d.rooms[0];
    const all = d.rooms.flatMap((r) => r.tables);
    const loose = d.orders.filter((o) => !all.some((x) => x.id === o.table));
    const open = (tb) => { const o = at(tb.id); if (o) go(`${v.base}/tables/${o.id}`); else sit(v, tb, booked(tb.id)); };
    const describe = (tb) => { const o = at(tb.id), b = booked(tb.id); return `${t('table_n', { name: tb.name })}: ${need(o)[2]}${o ? `, ${people(o.people)}, ${elapsed(o.opened)}` : `, ${t('n_places', { n: tb.places })}${b ? `, ${t('booked_at', { time: clockTime(b.date) })}` : ''}`}`; };
    const parts = [];
    if (d.rooms.length > 1 && view === 'map') {
      const waiting = (r) => r.tables.filter((x) => ['asks', 'ready'].includes(need(at(x.id))[0])).length;
      const c = h('sav-chip-group.scroll', { 'aria-label': t('rooms'), value: String(room.id), required: true }, d.rooms.map((r) => h('sav-chip', { value: r.id, size: 'lg' }, r.name, waiting(r) ? [' ', icon('bell-ring'), ' ', String(waiting(r))] : null)));
      c.addEventListener('change', () => { kept.room = Number(c.value); draw(); });
      parts.push(c);
    }
    if (room && view === 'map') {
      parts.push(floorPlan(room, room.tables.map((tb) => {
        const o = at(tb.id), b = booked(tb.id), [cls, ic, words] = need(o);
        return tableButton(tb, room, { cls: !o && b ? 'free booked' : cls, ic, label: describe(tb), title: words, lines: o ? [`${o.people} · ${elapsed(o.opened)}`] : b ? [clockTime(b.date)] : [String(tb.places)], onclick: () => open(tb) });
      })), h('div.legend.small.muted', [['free', t('free')], ['taken', t('taken')], ['ready', t('ready_to_serve')], ['asks', t('needs_you')]].map(([c, w]) => h('span', h('i.' + c, { 'aria-hidden': 'true' }), w))));
    } else if (room) {
      parts.push(...d.rooms.map((r) => h('section.stack.tight', d.rooms.length > 1 ? title(r.name) : null, h('sav-list', { appearance: 'card' }, r.tables.map((tb) => {
        const o = at(tb.id), b = booked(tb.id), [cls, ic, words] = need(o);
        return item(t('table_n', { name: tb.name }), { button: true, onclick: () => open(tb), prefix: tile(ic || 'armchair', { free: 4, taken: 3, ready: 2, asks: 1 }[cls]), description: o ? `${words} · ${people(o.people)} · ${elapsed(o.opened)}` : `${words} · ${t('n_places', { n: tb.places })}${b ? ' · ' + t('booked_at', { time: clockTime(b.date) }) : ''}`, suffix: o ? h('strong', money(o.total, v.currency)) : null });
      })))));
    } else parts.push(h('sav-card', empty('armchair', t('no_rooms'), t(canEdit ? 'no_rooms_text' : 'no_rooms_staff'), canEdit ? primary(t('rooms_edit'), { icon: 'edit', size: 'lg', href: `${v.base}/tables/edit` }) : null)));
    if (loose.length) parts.push(h('section.stack.tight', title(t('takeaways')), h('sav-list', { appearance: 'card' }, loose.map((o) => { const [cls, ic, words] = need(o); return item(orderName(o), { href: `${v.base}/tables/${o.id}`, prefix: tile(ic || 'shopping-bag', { taken: 3, ready: 2, asks: 1 }[cls]), description: [words, o.due ? t('for_time', { time: clockTime(o.due) }) : elapsed(o.opened), o.phone].filter(Boolean).join(' · '), suffix: h('strong', money(o.total, v.currency)) }); }))));
    put(out, parts);
  };
  const views = h('sav-chip-group', { 'aria-label': t('view'), value: view, required: true }, [['map', t('view_map')], ['list', t('view_list')]].map(([k, w]) => h('sav-chip', { value: k, size: 'lg' }, w)));
  views.addEventListener('change', () => { view = String(views.value); localStorage.setItem(VIEW, view); draw(); });
  add(box, h('div.page-head', title(t('tables'), 1, { subtitle: d.orders.length ? t('tables_open', { n: d.orders.length, total: money(d.orders.reduce((s, o) => s + o.total, 0), v.currency) }) : t('tables_t') }),
    h('div.row.wrap', d.rooms.length ? views : null, canEdit ? iconBtn('edit', t('rooms_edit'), () => { go(`${v.base}/tables/edit`); }, { size: 'lg', appearance: 'outline' }) : null, btn(t('takeaway'), { icon: 'shopping-bag', size: 'lg', onclick: () => { takeaway(v); } }))), out);
  draw();
  watch(box, 4, async () => { const n = await api('floor', null, { venue: v.id, rev: d.rev }); if (!n.same) d = n; draw(); });
}

function sit(v, tb, b) {
  const n = stepper(t('how_many'), b?.people || tb.places, 0, 99);
  const note = field(t('table_note'), b?.name || '', { maxlength: 300, placeholder: t('table_note_ph'), autocomplete: 'off' });
  dialog({ title: t('table_n', { name: tb.name }), width: '26rem', body: h('div.stack', b ? h('sav-alert', t('booked_for', { name: b.name, n: b.people, time: clockTime(b.date) })) : null, n, note), actions: [{ label: t('cancel') }, { label: t('open_table'), primary: true, run: async () => {
    const { order: o } = await api('order.open', { venue: v.id, table: tb.id, people: Number(n.value) || 0, note: note.value, ...(b ? { booking: b.id } : {}) });
    go(`${v.base}/tables/${o.id}`);
  } }] });
}

function takeaway(v) {
  const name = field(t('customer'), '', { maxlength: 60, autocomplete: 'off' }), phone = field(t('phone_optional'), '', { type: 'tel', inputmode: 'tel', maxlength: 40, autocomplete: 'off' });
  const due = h('sav-time-picker', { label: t('due_time'), step: 5, clearable: true, 'sheet-on-mobile': true });
  dialog({ title: t('takeaway'), width: '26rem', body: h('div.stack', name, phone, due), actions: [{ label: t('cancel') }, { label: t('go_on'), primary: true, run: async () => { const { order: o } = await api('order.open', { venue: v.id, name: name.value, phone: phone.value, due: due.value || '' }); go(`${v.base}/tables/${o.id}`); } }] });
}

// ------------------------------------------------------------------ one order

/** The dishes chosen and not sent yet: they stay here until they are sent, also when the page is left. */
const DRAFT = (id) => 'openbistro-draft-' + id;
const readDraft = (id) => { try { return JSON.parse(sessionStorage.getItem(DRAFT(id))) || []; } catch { return []; } };
const writeDraft = (id, x) => { if (x.length) sessionStorage.setItem(DRAFT(id), JSON.stringify(x)); else sessionStorage.removeItem(DRAFT(id)); };
const priceOf = (i, options) => i.price + options.reduce((s, [g, c]) => s + (i.options.find((x) => x.name === g)?.choices.find((x) => x.name === c)?.price || 0), 0);
const STATUS = { asked: ['bell-ring', 'warning'], held: ['clock', 'neutral'], sent: ['flame', 'primary'], ready: ['concierge-bell', 'warning'], served: ['check', 'success'], cancelled: ['x', 'danger'] };
const statusBadge = (s) => h('sav-badge', { variant: STATUS[s][1], appearance: 'soft' }, icon(STATUS[s][0]), ' ', t('line_' + s));

async function order(box, v, id, live) {
  let [{ order: o, rev }, menu] = await Promise.all([api('order', null, { venue: v.id, id }), api('menu', null, { venue: v.id })]);
  if (!live()) return;
  if (o.status !== 'open') { if (v.can.includes('bill')) go(`${v.base}/bill/${o.id}`); else go(v.base + '/tables'); return; }
  let draft = readDraft(o.id);
  let cat = '', words = '';
  const back = () => go(v.base + '/tables');
  const call = async (what, body = {}) => { const d = await api(what, { venue: v.id, id: o.id, ...body }); if (d.order) { o = d.order; rev = d.rev; } drawAll(); return d; };
  const find = (i) => menu.items.find((x) => x.id === i);
  const catOf = (i) => menu.categories.find((c) => c.id === i.category);

  const head = h('div.page-head'), picker = h('div.picker.stack'), grid = h('div.dishes-grid'), ticket = h('div.ticket.stack'), bar = h('div.bar.send');
  const root = h('div.order', { 'data-view': o.lines.length ? 'ticket' : 'add' });
  const swap = h('sav-chip-group.swap', { 'aria-label': t('view'), value: root.dataset.view, required: true }, h('sav-chip', { value: 'ticket', size: 'lg' }, t('the_order')), h('sav-chip', { value: 'add', size: 'lg' }, t('add_dishes')));
  const show = (x) => { root.dataset.view = x; swap.value = x; };
  swap.addEventListener('change', () => { root.dataset.view = String(swap.value); });

  function drawHead() {
    const more = h('sav-dropdown', { placement: 'bottom-end', label: t('more'), 'sheet-on-mobile': true }, btn(null, { slot: 'trigger', icon: 'more-horizontal', label: t('more'), size: 'lg' }),
      [['edit', 'edit', t('order_edit')], ['move', 'move', t('order_move')], ['cancel', 'trash', t('order_cancel')]].map(([value, ic, label]) => h('sav-menu-item', { value }, icon(ic, { slot: 'prefix' }), label)));
    more.addEventListener('sav-select', (e) => ({ edit: editOrder, move: moveOrder, cancel: cancelOrder })[e.detail.value]());
    const sub = [o.kind === 'table' ? people(o.people) : t('takeaway'), o.due ? t('for_time', { time: clockTime(o.due) }) : elapsed(o.opened), o.phone].filter(Boolean).join(' · ');
    put(head, h('div.row.grow', iconBtn('arrow-left', t('tables'), back, { size: 'lg' }), title(orderName(o), 1, { subtitle: sub })), h('div.row', more, v.can.includes('bill') ? btn(`${t('bill')} · ${money(o.totals.total, v.currency)}`, { icon: 'receipt', size: 'lg', href: `${v.base}/bill/${o.id}` }) : null));
  }

  // ---- choosing
  function drawPicker() {
    const on = menu.items.filter((i) => i.active && (words ? same(i.name).includes(words) : !cat || String(i.category) === cat));
    const many = (i) => draft.filter((x) => x.item === i.id).reduce((s, x) => s + x.qty, 0);
    put(grid, on.length ? on.map((i) => h('button.pick', { type: 'button', disabled: !!i.soldOut, 'aria-label': `${i.name}, ${money(i.price, v.currency)}${i.soldOut ? ', ' + t('sold_out_today') : ''}`, onclick: () => choose(i) }, h('strong', i.name), h('span', i.soldOut ? t(i.soldOut === 'today' ? 'sold_out_today' : 'sold_out_off') : money(i.price, v.currency)), many(i) ? h('b.n', String(many(i))) : null)) : h('p.muted', menu.items.length ? t('nothing_found') : t('no_dishes')));
  }
  const cats = h('sav-chip-group.scroll', { 'aria-label': t('categories'), value: '' }, h('sav-chip', { value: '', size: 'lg' }, t('all')), menu.categories.map((c) => h('sav-chip', { value: c.id, size: 'lg' }, c.name)));
  cats.addEventListener('change', () => { cat = String(cats.value || ''); drawPicker(); });
  put(picker, searchField(t('find_dish'), (x) => { words = same(x); drawPicker(); }), cats, grid);

  /** A dish with nothing to choose is added with one tap; the others ask. */
  function choose(i) {
    if (i.options.length) { lineBox(i, { item: i.id, qty: 1, options: i.options.filter((g) => !g.many && g.required).map((g) => [g.name, g.choices[0].name]), note: '', person: 0, course: catOf(i).course }, true); return; }
    const x = draft.find((l) => l.item === i.id && !l.note && !l.person && l.course === catOf(i).course);
    if (x) x.qty++; else draft.push({ item: i.id, qty: 1, options: [], note: '', person: 0, course: catOf(i).course });
    keep();
    navigator.vibrate?.(10);
  }
  const keep = () => { writeDraft(o.id, draft); drawPicker(); drawTicket(); };

  const persons = (x) => select(t('for_whom'), String(x || 0), [['0', t('everybody')], ...Array.from({ length: Math.max(o.people, x || 0) }, (_, n) => [String(n + 1), t('person_n', { n: n + 1 })])]);
  const courses = (x) => select(t('course'), String(x), [1, 2, 3, 4, 5].map((n) => [String(n), t('course_n', { n })]));

  /** The choices of a dish that has not been sent. */
  function lineBox(i, x, fresh) {
    const groups = i.options.map((g) => {
      const mine = x.options.filter(([n]) => n === g.name).map(([, c]) => c);
      const label = (c) => c.name + (c.price ? ` +${money(c.price, v.currency)}` : '');
      const f = g.many ? chips(g.name, mine, g.choices.map((c) => [c.name, label(c)])) : h('sav-chip-group', { 'aria-label': g.name, value: mine[0] || '', required: g.required }, g.choices.map((c) => h('sav-chip', { value: c.name, size: 'lg' }, label(c))));
      f.addEventListener('change', tell);
      return { g, f, read: () => g.choices.filter((c) => (g.many ? chosen(f) : [String(f.value || '')]).includes(c.name)).map((c) => [g.name, c.name]) };
    });
    const qty = stepper(t('quantity'), x.qty, 1, 99);
    const note = field(t('kitchen_note'), x.note, { maxlength: 200, placeholder: t('kitchen_note_ph'), autocomplete: 'off' });
    const who = persons(x.person), when = courses(x.course);
    const sum = h('p.sum');
    const options = () => groups.flatMap((g) => g.read());
    function tell() { sum.textContent = money(priceOf(i, options()) * (Number(qty.value) || 1), v.currency); }
    qty.addEventListener('input', tell);
    qty.addEventListener('change', tell);
    dialog({ title: i.name, body: h('div.stack', groups.map(({ g, f }) => h('div.stack.tight', h('strong', g.name), f)), h('div.two', qty, who), when, note, sum),
      actions: [fresh ? { label: t('cancel') } : { label: t('remove'), run: () => { draft = draft.filter((y) => y !== x); keep(); } }, { label: t(fresh ? 'add' : 'done'), primary: true, run: () => {
        Object.assign(x, { qty: Math.max(1, Number(qty.value) || 1), options: options(), note: String(note.value).trim(), person: Number(who.value), course: Number(when.value) });
        if (fresh) draft.push(x);
        keep();
      } }] });
    tell();
  }

  // ---- the order so far
  function drawTicket() {
    const parts = [];
    if (o.calls) parts.push(h('sav-alert', { variant: 'warning', heading: t(o.calls === 'bill' ? 'calls_bill' : 'calls_waiter') }, btn(t('calls_done'), { icon: 'check', onclick: () => call('order.answered') })));
    if (o.note) parts.push(h('sav-alert', { heading: t('table_note') }, o.note));
    const asked = o.lines.filter((l) => l.status === 'asked');
    if (asked.length) parts.push(h('sav-card.asked', h('div.stack', title(t('asked_title'), 2, { subtitle: t('asked_text') }), h('div.lines', asked.map((l) => line(l))), h('div.row.wrap', primary(t('accept'), { icon: 'check', onclick: () => call('order.answer', { accept: true }) }), btn(t('refuse'), { appearance: 'ghost', onclick: () => { ask(t('refuse_q'), t('refuse_text'), t('refuse'), async () => { await call('order.answer', { accept: false }); }, { danger: true }); } })))));
    if (draft.length) {
      const several = new Set(draft.filter((x) => catOf(find(x.item) || {})?.station !== 'none').map((x) => x.course)).size > 1;
      parts.push(h('sav-card.draft', h('div.stack', title(t('to_send')), h('div.lines', draft.map((x) => { const i = find(x.item); if (!i) return null; return h('button.line', { type: 'button', onclick: () => lineBox(i, x, false) }, h('b.q', x.qty + '×'), h('span.line-t', h('strong', i.name), detail(x.options.map(([, c]) => c), x.note, x.person, several ? x.course : 0)), h('span.line-p', money(priceOf(i, x.options) * x.qty, v.currency))); })), several ? h('p.muted.small', t('hold_text')) : null)));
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
    bar.hidden = !n;
    put(bar, h('span.grow', h('strong', n === 1 ? t('one_to_send') : t('n_to_send', { n })), ' ', h('span.muted', money(draft.reduce((s, x) => s + priceOf(find(x.item) || { price: 0, options: [] }, x.options) * x.qty, 0), v.currency))), primary(t('send'), { icon: 'send', size: 'lg', onclick: send }));
  }
  const detail = (options, note, person, course) => [options.length ? h('small', options.join(' · ')) : null, note ? h('small.note', note) : null, person || course ? h('small.muted', [person ? t('person_n', { n: person }) : '', course ? t('course_n', { n: course }) : ''].filter(Boolean).join(' · ')) : null];
  const line = (l) => h('div.line-row' + (l.status === 'cancelled' ? '.gone' : ''), h('button.line', { type: 'button', disabled: l.status === 'cancelled', onclick: () => sentBox(l) }, h('b.q', l.qty + '×'), h('span.line-t', h('strong', l.name), detail(l.options.map((x) => x.name), l.note, l.person, 0), h('span.badges', statusBadge(l.status))), h('span.line-p', money(l.price * l.qty, v.currency))),
    l.status === 'ready' && v.can.includes('kitchen') ? iconBtn('check', `${t('mark_served')}: ${l.name}`, () => serve([l.id], 'served'), { size: 'lg', appearance: 'outline' }) : null);
  const serve = async (ids, status) => { await api('line.status', { venue: v.id, ids, status }); await reload(); };
  const reload = async () => { const d = await api('order', null, { venue: v.id, id: o.id }); o = d.order; rev = d.rev; drawAll(); };

  async function send() {
    const lines = draft.map(({ item: i, qty, options, note, person, course }) => ({ item: i, qty, options, note, person, course }));
    try { await call('order.send', { lines, hold: true }); } catch (e) {
      if (['item_sold_out', 'item_gone'].includes(e.code)) { menu = await api('menu', null, { venue: v.id }); drawAll(); }
      throw e;
    }
    draft = [];
    keep();
    show('ticket');
    toast(t('sent'));
  }

  /** A dish that has already been sent. */
  function sentBox(l) {
    const qty = stepper(t('quantity'), l.qty, 1, 99);
    const note = field(t('kitchen_note'), l.note, { maxlength: 200, autocomplete: 'off' });
    const who = persons(l.person), when = courses(l.course);
    const cancel = () => { d.hide(); const why = field(t('why_optional'), '', { maxlength: 120, autocomplete: 'off' }); ask(t('cancel_dish_q', { name: l.name }), t('cancel_dish_text'), t('cancel_dish'), async () => { await call('line.cancel', { id: l.id, reason: why.value }); }, { danger: true, body: h('div.top-gap', why) }); };
    const d = dialog({ title: l.name, body: h('div.stack', h('p.muted.small', [t('line_' + l.status), l.by ? t('by_at', { name: l.by, time: clockTime(l.created) }) : clockTime(l.created), ...l.options.map((x) => x.name)].join(' · ')), h('div.two', qty, who), when, note,
      h('div.row.wrap', l.status === 'served' && l.station !== 'none' && v.can.includes('kitchen') ? btn(t('not_served'), { icon: 'undo', onclick: async () => { d.hide(); await serve([l.id], 'ready'); } }) : null, btn(t('cancel_dish'), { icon: 'trash', variant: 'danger', appearance: 'ghost', onclick: () => { cancel(); } }))),
    actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => { await call('line.save', { id: l.id, qty: Number(qty.value) || 1, note: note.value, person: Number(who.value), course: Number(when.value) }); } }] });
  }

  // ---- the order as a whole
  function editOrder() {
    const n = stepper(t('how_many'), o.people, 0, 500), name = field(t('customer'), o.name, { maxlength: 60, autocomplete: 'off' }), phone = field(t('phone_optional'), o.phone, { type: 'tel', maxlength: 40, autocomplete: 'off' });
    const note = h('sav-textarea', { label: t('table_note'), value: o.note, maxlength: 300, rows: 2, help: t('table_note_help') });
    dialog({ title: orderName(o), body: h('div.stack', o.kind === 'table' ? n : [name, phone], note), actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => { await call('order.save', { people: Number(n.value) || 0, name: name.value, phone: phone.value, note: note.value }); } }] });
  }
  async function moveOrder() {
    const f = await api('floor', null, { venue: v.id });
    const busy = new Set(f.orders.map((x) => x.table));
    const to = select(t('move_to'), '', f.rooms.flatMap((r) => r.tables.filter((x) => x.id !== o.table).map((x) => [String(x.id), t('table_n', { name: x.name }) + (f.rooms.length > 1 ? ` · ${r.name}` : ''), busy.has(x.id) ? t('move_join') : t('free')])), { searchable: true, required: true, placeholder: t('choose_table') });
    dialog({ title: t('order_move'), body: h('div.stack', h('p', t('move_text')), to), actions: [{ label: t('cancel') }, { label: t('move'), primary: true, run: async () => {
      if (!to.value) return false;
      const d = await api('order.move', { venue: v.id, id: o.id, table: Number(to.value), merge: busy.has(Number(to.value)) });
      if (d.order.id !== o.id) { const both = [...readDraft(d.order.id), ...draft]; writeDraft(o.id, []); writeDraft(d.order.id, both); }
      toast(t('moved'));
      go(`${v.base}/tables/${d.order.id}`);
    } }] });
  }
  const cancelOrder = () => ask(t('order_cancel_q', { name: orderName(o) }), t('order_cancel_text'), t('order_cancel'), async () => { await api('order.cancel', { venue: v.id, id: o.id }); writeDraft(o.id, []); back(); }, { danger: true });

  function drawAll() { drawHead(); drawPicker(); drawTicket(); }
  put(root, picker, ticket);
  add(box, head, swap, root, bar);
  document.title = `${orderName(o)} · OpenBistro`;
  drawAll();
  watch(box, 4, async () => { const d = await api('order', null, { venue: v.id, id: o.id, rev }); if (d.same) { drawHead(); return; } if (d.order.status !== 'open') { back(); return; } o = d.order; rev = d.rev; menu = await api('menu', null, { venue: v.id }); drawAll(); });
}
