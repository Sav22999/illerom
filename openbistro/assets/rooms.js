/** The rooms and their tables, arranged as they are on the floor: tables are dragged, and their size, shape, places and chairs chosen. */
import { h, put, add, btn, primary, dialog, ask, title, field, select, toast, go, iconBtn, stepper, empty, toggle } from './ui.js';
import { t } from './i18n.js';
import { api } from './store.js';
import { route } from './app.js';
import { floorPlan, tableButton, place } from './floor.js';

const SHAPES = ['square', 'round', 'rect', 'oval', 'counter'];
const START = { square: [3, 3, 4], round: [3, 3, 4], rect: [6, 3, 6], oval: [6, 4, 6], counter: [10, 2, 8] };
let last = 0; // the room being arranged

export function editor(box, v, rooms) {
  const back = () => go(v.base + '/tables');
  const room = rooms.find((r) => r.id === last) || rooms[0];
  add(box, h('div.page-head', h('div.row.grow', iconBtn('arrow-left', t('back'), back), title(t('rooms_edit'), 1, { subtitle: t('rooms_edit_t') })), h('div.row.wrap', rooms.length ? btn(t('qr_tables'), { icon: 'qr-code', size: 'lg', href: v.base + '/tables/qr' }) : null, btn(t('add_room'), { icon: 'plus', size: 'lg', onclick: () => { roomBox(v, null); } }))));
  if (!room) { add(box, h('sav-card', empty('armchair', t('no_rooms'), t('no_rooms_text'), primary(t('add_room'), { icon: 'plus', size: 'lg', onclick: () => { roomBox(v, null); } })))); return; }
  last = room.id;
  const tables = room.tables.map((x) => ({ ...x }));
  let chosen = null, changed = false;
  const plan = floorPlan(room);
  plan.classList.add('editing');
  const panel = h('sav-card.panel');
  const buttons = new Map();
  const names = () => new Set([...rooms.filter((r) => r !== room).flatMap((r) => r.tables), ...tables].map((x) => x.name.toLowerCase()));
  const touch = () => { changed = true; save.disabled = false; };

  const draw = () => {
    buttons.clear();
    put(plan, tables.map((tb) => { const b = tableButton(tb, room, { cls: tb === chosen ? 'chosen' : '', label: t('table_edit_label', { name: tb.name, n: tb.places }), lines: [String(tb.places)], chair: tb.shared ? (n) => ['', String(n)] : null, 'aria-pressed': String(tb === chosen) }); grab(b, tb); buttons.set(tb, b); return b; }));
  };
  const pick = (tb) => { chosen = tb; draw(); drawPanel(); };

  /** Dragging with finger, mouse or pen; the arrows move the chosen table by one square. */
  function grab(b, tb) {
    b.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      if (chosen !== tb) { chosen = tb; for (const [x, el] of buttons) { el.classList.toggle('chosen', x === tb); el.setAttribute('aria-pressed', String(x === tb)); } drawPanel(); }
      b.focus({ preventScroll: true });
      const r = plan.getBoundingClientRect();
      const from = { px: e.clientX, py: e.clientY, x: tb.x, y: tb.y };
      b.setPointerCapture(e.pointerId);
      const move = (m) => {
        const x = Math.round(Math.min(room.w - tb.w, Math.max(0, from.x + ((m.clientX - from.px) / r.width) * room.w)));
        const y = Math.round(Math.min(room.h - tb.h, Math.max(0, from.y + ((m.clientY - from.py) / r.height) * room.h)));
        if (x !== tb.x || y !== tb.y) { tb.x = x; tb.y = y; place(b, tb, room); touch(); }
      };
      const up = () => { b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up); };
      b.addEventListener('pointermove', move);
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
    });
    b.addEventListener('click', () => { if (chosen !== tb) pick(tb); });
    b.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (e.key === 'Delete' || e.key === 'Backspace') { remove(tb); e.preventDefault(); return; }
      if (!d) return;
      e.preventDefault();
      tb.x = Math.min(room.w - tb.w, Math.max(0, tb.x + d[0]));
      tb.y = Math.min(room.h - tb.h, Math.max(0, tb.y + d[1]));
      place(b, tb, room);
      touch();
    });
  }
  const remove = (tb) => { tables.splice(tables.indexOf(tb), 1); chosen = null; touch(); draw(); drawPanel(); };
  const refresh = () => { const tb = chosen; tb.x = Math.min(tb.x, room.w - tb.w); tb.y = Math.min(tb.y, room.h - tb.h); touch(); draw(); };

  /** The first free spot for a new table, and the first free number for its name. */
  const add1 = (shape, like = null) => {
    const [w, d, n] = like ? [like.w, like.h, like.places] : START[shape];
    const W = Math.min(w, room.w), H = Math.min(d, room.h);
    let spot = [0, 0];
    find: for (let y = 1; y <= room.h - H; y++) for (let x = 1; x <= room.w - W; x++) if (!tables.some((o) => x < o.x + o.w + 1 && o.x < x + W + 1 && y < o.y + o.h + 1 && o.y < y + H + 1)) { spot = [x, y]; break find; }
    const used = names();
    let k = 1;
    while (used.has(String(k))) k++;
    const tb = { name: String(k), places: n, chairs: like ? like.chairs : n, shared: !!like?.shared, shape, angle: like?.angle || 0, w: W, h: H, x: spot[0], y: spot[1] };
    tables.push(tb);
    touch();
    pick(tb);
  };

  function drawPanel() {
    const tb = chosen;
    if (!tb) { put(panel, h('div.stack', title(t('add_table')), h('p.muted.small', t('add_table_t')), h('div.shapes', SHAPES.map((s) => h('button.shape', { type: 'button', onclick: () => add1(s) }, h('i.' + s, { 'aria-hidden': 'true' }), t('shape_' + s)))))); return; }
    const name = field(t('table_name'), tb.name, { maxlength: 20, autocomplete: 'off' });
    name.addEventListener('input', () => { tb.name = String(name.value).trim(); touch(); const b = buttons.get(tb)?.querySelector('b'); if (b) b.textContent = tb.name; });
    const shape = select(t('shape'), tb.shape, SHAPES.map((s) => [s, t('shape_' + s)]));
    shape.addEventListener('change', () => { tb.shape = shape.value; refresh(); });
    const shared = toggle(t('shared_table'), tb.shared, t('shared_help'));
    shared.addEventListener('change', () => { tb.shared = !!shared.checked; if (tb.shared) { tb.places = Math.min(60, tb.places); tb.chairs = tb.places; } refresh(); drawPanel(); });
    const num = (label, key, min, max) => { const f = stepper(label, tb[key], min, max); const set = () => { const n = Number(f.value); if (Number.isInteger(n) && n >= min && n <= max && n !== tb[key]) { tb[key] = n; if (tb.shared) tb.chairs = tb.places; refresh(); } }; f.addEventListener('input', set); f.addEventListener('change', set); return f; };
    put(panel, h('div.stack', title(t('table_n', { name: tb.name })), name, tb.shared ? num(t('places'), 'places', 1, 60) : h('div.two', num(t('places'), 'places', 1, 99), num(t('chairs'), 'chairs', 0, 60)), shape, shared,
      h('div.two', num(t('width'), 'w', 2, Math.min(40, room.w)), num(t('depth'), 'h', 2, Math.min(40, room.h))),
      h('div.row.wrap', btn(t('rotate'), { icon: 'rotate-cw', onclick: () => { tb.angle = (tb.angle + 45) % 360; refresh(); } }), btn(t('duplicate'), { icon: 'copy', onclick: () => { add1(tb.shape, tb); } }), btn(t('remove'), { icon: 'trash', variant: 'danger', onclick: () => { remove(tb); } })),
      btn(t('add_another'), { icon: 'plus', appearance: 'ghost', onclick: () => { pick(null); } })));
  }

  const save = primary(t('save'), { size: 'lg', disabled: true, onclick: async () => {
    await api('room.layout', { venue: v.id, id: room.id, tables: tables.map(({ id, name, places, chairs, shape, shared, x, y, w, h: d, angle }) => ({ ...(id ? { id } : {}), name, places, chairs, shape, shared, x, y, w, h: d, angle })) });
    changed = false;
    toast(t('saved'));
    route();
  } });
  const tabs = h('sav-chip-group.scroll', { 'aria-label': t('rooms'), value: String(room.id), required: true }, rooms.map((r) => h('sav-chip', { value: r.id, size: 'lg' }, r.name)));
  tabs.addEventListener('change', () => { const to = Number(tabs.value); if (to === room.id) return; const move = () => { last = to; route(); }; if (changed) { tabs.value = String(room.id); ask(t('unsaved_q'), t('unsaved_text'), t('unsaved_go'), () => { move(); }); } else move(); });
  plan.addEventListener('pointerdown', (e) => { if (e.target === plan && chosen) pick(null); });
  add(box, h('div.row.wrap', rooms.length > 1 ? tabs : null, btn(t('room_edit', { name: room.name }), { icon: 'edit', onclick: () => { roomBox(v, room); } })),
    h('div.arrange', plan, panel), h('div.row.end.bar', btn(t('close'), { size: 'lg', onclick: () => { if (changed) ask(t('unsaved_q'), t('unsaved_text'), t('unsaved_go'), back); else back(); } }), save));
  draw();
  drawPanel();
}

function roomBox(v, r) {
  const name = field(t('room_name'), r?.name, { maxlength: 60, required: true, placeholder: t('room_name_ph'), autocomplete: 'off' });
  const w = stepper(t('width'), r?.w || 24, 8, 60), d = stepper(t('depth'), r?.h || 16, 6, 60);
  const box = dialog({
    title: r ? r.name : t('add_room'), body: h('div.stack', name, h('div.two', w, d), h('p.muted.small', t('room_size_t')),
      r ? h('div.row', btn(t('delete_room'), { icon: 'trash', variant: 'danger', appearance: 'ghost', onclick: () => { box.hide(); ask(t('delete_dish_q', { name: r.name }), t('delete_room_text', { n: r.tables.length }), t('delete_room'), async () => { await api('room.delete', { venue: v.id, id: r.id }); last = 0; route(); }, { danger: true }); } })) : null),
    actions: [{ label: t('cancel') }, { label: t(r ? 'save' : 'add'), primary: true, run: async () => { last = (await api('room.save', { venue: v.id, id: r?.id, name: name.value, w: Number(w.value), h: Number(d.value) })).id; toast(t('saved')); route(); } }],
  });
}
