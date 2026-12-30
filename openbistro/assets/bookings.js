/** The bookings: who comes on a day, what waits for an answer, and the settings of the public page to book. */
import { h, arrow, add, put, icon, btn, primary, iconBtn, ask, dialog, toast, field, item, badge, empty, tile, title, toggle, select, stepper, watch, go, instead, loc, fail } from './ui.js';
import { t } from './i18n.js';
import { api } from './store.js';
import { qrPicture, qrButtons } from './menu.js';
import { dayNote } from './special.js';
import { hoursCard, hasHours, toHours } from './hours.js';
import { forced, moveBooking, tableChoices } from './moves.js';
import { route } from './app.js';
import { swipe } from './native.js';

const DAY = 86400000;
/** Days are written YYYY-MM-DD and move by the calendar, whatever the clock does. */
const shift = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
const people = (n) => (n === 1 ? t('one_person') : t('n_people', { n }));
const longDay = (day) => new Intl.DateTimeFormat(loc(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(day));
const weekday = (day) => { const w = new Intl.DateTimeFormat(loc(), { weekday: 'long', timeZone: 'UTC' }).format(new Date(day)); return w[0].toLocaleUpperCase(loc()) + w.slice(1); };
const kept = { day: '', form: false };

export async function page(box, v, sub, live) {
  if (sub === 'settings') return settings(box, v, live);
  if (/^\d{4}-\d\d-\d\d$/.test(sub || '')) { kept.today = (await api('bookings', null, { venue: v.id })).day; kept.day = sub === kept.today ? '' : sub; go(v.base + '/bookings'); return; }
  if (sub === 'new') { kept.form = true; instead(v.base + '/bookings'); return; } // from the overview: the form over the day
  let d = await api('bookings', null, { venue: v.id, ...(kept.day ? { day: kept.day } : {}) });
  if (!live()) return;
  const today = kept.today = kept.day ? kept.today : d.day;
  const edit = v.can.includes('venue.edit') && v.status !== 'suspended';
  const clock = (iso) => new Intl.DateTimeFormat(loc(), { hour: '2-digit', minute: '2-digit', timeZone: v.timezone }).format(new Date(iso));
  const dayOf = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: v.timezone }).format(new Date(iso));
  const tables = () => d.tables.flatMap((r) => r.tables.map((x) => ({ ...x, room: r.name })));
  const tableName = (id) => tables().find((x) => x.id === id)?.name;
  const head = h('div.page-head'), days = h('div.day-bar'), out = h('div.stack.big');
  const load = async (day) => { kept.day = day === today ? '' : day; d = await api('bookings', null, { venue: v.id, day }); draw(); };
  const again = () => load(d.day);
  const set = async (b, status) => { await api('booking.status', { venue: v.id, id: b.id, status }); await again(); };

  /** Those of the same day that want the same table at the same time. */
  const clash = (b) => (b.table && ['asked', 'confirmed', 'arrived'].includes(b.status) ? d.bookings.find((x) => x.id !== b.id && x.table === b.table && ['asked', 'confirmed', 'arrived'].includes(x.status) && Date.parse(x.date) < Date.parse(b.date) + b.minutes * 60000 && Date.parse(b.date) < Date.parse(x.date) + x.minutes * 60000) : null);

  function form(b = null) {
    const name = field(t('booking_name'), b?.name, { maxlength: 60, required: true, autocomplete: 'off' });
    const n = stepper(t('how_many'), b?.people || 2, 1, 500);
    const day = h('sav-date-picker', { label: t('day'), value: b ? dayOf(b.date) : d.day, required: true, format: 'medium', 'sheet-on-mobile': true });
    const time = h('sav-time-picker', { label: t('time'), value: b ? clockIso(b.date) : '20:00', step: 15, required: true, 'sheet-on-mobile': true });
    const phone = field(t('phone'), b?.phone, { type: 'tel', inputmode: 'tel', maxlength: 40, autocomplete: 'off' });
    const email = field(t('email_optional'), b?.email, { type: 'email', inputmode: 'email', maxlength: 190, autocomplete: 'off', help: t('booking_email_t') });
    const minutes = select(t('booking_stay'), String(b?.minutes || d.minutes), [...new Set([60, 90, 120, 150, 180, 240, b?.minutes || d.minutes])].sort((x, y) => x - y).map((m) => [String(m), stay(m)]));
    const table = h('div'), shut = h('sav-alert', { variant: 'warning', hidden: true });
    const about = (x) => { const w = dayNote(x); shut.textContent = w || ''; shut.hidden = !w; };
    about(d);
    let list = d.day === String(day.value || d.day) ? d.bookings : [];
    /** The tables, with who has them at that time; those with enough places come first. */
    const draw = () => {
      const was = table.firstChild?.value ?? String(b?.table || 'none'), from = moment(String(day.value), String(time.value)), to = from + Number(minutes.value || 120) * 60000, k = Number(n.value) || 1;
      const all = tableChoices(d.tables, { people: k, from, to, except: b?.id, bookings: list, clock });
      put(table, select(t('table_field'), was, [['none', t('table_later')], ...all], { searchable: all.length > 8 }));
    };
    const moment = (x, y) => { const guess = Date.parse(`${x}T${y || '00:00'}:00Z`); return guess - (Date.parse(`${dayOf(guess)}T${clockIso(guess)}:00Z`) - guess); };
    day.addEventListener('change', async () => { const x = String(day.value); const y = x === d.day ? d : await api('bookings', null, { venue: v.id, day: x }); if (String(day.value) !== x) return; list = y.bookings; about(y); draw(); });
    for (const f of [n, time, minutes]) f.addEventListener('change', draw);
    draw();
    const note = field(t('table_note'), b?.note, { maxlength: 300, placeholder: t('table_note_ph'), autocomplete: 'off' });
    dialog({
      title: t(b ? 'booking_edit' : 'booking_new'), width: '34rem', body: h('div.stack', name, h('div.two', n, minutes), h('div.two', day, time), shut, table, h('div.two', phone, email), note),
      actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => {
        const x = String(day.value), at = table.firstChild.value;
        await api('booking.save', { venue: v.id, id: b?.id, name: name.value, people: Number(n.value) || 1, day: x, time: String(time.value), minutes: Number(minutes.value), table: at === 'none' ? null : Number(at), phone: phone.value, email: email.value, note: note.value });
        toast(t(b ? 'saved' : 'booking_done'));
        load(x).catch(fail);
      } }],
    });
  }
  const clockIso = (iso) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: v.timezone }).format(new Date(iso));

  /** They are here: their table is opened, or somebody chooses where they sit. */
  function arrived(b) {
    const tb = tables().find((x) => x.id === b.table);
    if (tb?.shared) { go(v.base + '/tables'); toast(t('booking_shared', { name: tb.name })); return; }
    const where = select(t('table_field'), String(b.table || 'none'), [['none', t('arrived_only'), t('arrived_only_t')], ...tables().filter((x) => !x.shared).sort((x, y) => (x.places < b.people) - (y.places < b.people) || x.places - y.places).map((x) => [String(x.id), t('table_n', { name: x.name }), `${x.room} · ${t('n_places', { n: x.places })}`])], { searchable: tables().length > 8 });
    dialog({ title: t('arrived_q', { name: b.name }), width: '26rem', body: h('div.stack', h('p', t('arrived_t')), where), actions: [{ label: t('cancel') }, { label: t('go_on'), primary: true, run: async () => {
      if (where.value === 'none') { await set(b, 'arrived'); return; }
      const { order: o } = await forced((force) => api('order.open', { venue: v.id, table: Number(where.value), people: b.people, note: [b.name, b.note].filter(Boolean).join(' · ').slice(0, 300), booking: b.id, ...force }));
      go(`${v.base}/tables/${o.id}`);
    } }] });
  }

  function one(b) {
    const w = clash(b), open = ['asked', 'confirmed'].includes(b.status);
    const act = (run) => () => { box.hide(); return run(); };
    const box = dialog({
      title: b.name, body: h('div.stack',
        h('p', h('strong', `${longDay(dayOf(b.date))}, ${clock(b.date)}`), h('br'), [people(b.people), stay(b.minutes), b.table ? t('table_n', { name: tableName(b.table) }) : t('table_later')].join(' · ')),
        w ? h('sav-alert', { variant: 'warning' }, t('booking_clash', { name: w.name, time: clock(w.date) })) : null,
        b.note ? h('sav-alert', { heading: t('table_note') }, b.note) : null,
        b.phone || b.email ? h('div.row.wrap', b.phone ? btn(b.phone, { icon: 'phone', href: 'tel:' + b.phone.replace(/[^\d+]/g, '') }) : null, b.email ? btn(b.email, { icon: 'mail', href: 'mailto:' + b.email }) : null) : null,
        h('p.muted.small', t(b.source === 'web' ? 'by_web' : b.source === 'api' ? 'by_api' : 'by_staff', { name: b.by || '—' })),
        h('sav-divider'),
        h('div.row.wrap', b.status === 'asked' ? primary(t('accept'), { icon: 'check', onclick: act(() => set(b, 'confirmed')) }) : null, open ? btn(t('they_are_here'), { icon: 'user-check', variant: b.status === 'confirmed' ? 'primary' : 'neutral', appearance: b.status === 'confirmed' ? 'solid' : 'outline', onclick: act(() => arrived(b)) }) : null,
          btn(t('edit'), { icon: 'edit', onclick: act(() => form(b)) }),
          open ? btn(t('booking_move'), { icon: 'armchair', onclick: act(() => { moveBooking(v, b, { rooms: d.tables, bookings: d.bookings.some((x) => x.id === b.id) ? d.bookings : [] }, again); }) }) : null,
          open ? btn(t('no_show'), { icon: 'user-round', onclick: act(() => set(b, 'noshow')) }) : null,
          open ? btn(t(b.status === 'asked' ? 'decline' : 'booking_cancel'), { icon: 'x', variant: 'danger', onclick: act(() => { ask(t('booking_cancel_q', { name: b.name }), t(b.email ? 'booking_cancel_mail' : 'booking_cancel_call'), t(b.status === 'asked' ? 'decline' : 'booking_cancel'), () => set(b, 'cancelled'), { danger: true }); }) }) : null,
          !open ? btn(t('booking_back'), { icon: 'undo', onclick: act(() => set(b, 'confirmed')) }) : null,
          b.order ? btn(t('see_order'), { icon: 'receipt', href: `${v.base}/tables/${b.order}` }) : null)),
    });
  }

  const row = (b, day = false) => item(b.name, {
    button: true, onclick: () => one(b), class: ['cancelled', 'noshow'].includes(b.status) ? 'done' : '',
    prefix: h('span.when', day ? h('small', new Intl.DateTimeFormat(loc(), { day: 'numeric', month: 'short', timeZone: v.timezone }).format(new Date(b.date))) : null, h('strong', clock(b.date))),
    description: [people(b.people), b.table ? t('table_n', { name: tableName(b.table) }) : t('table_later'), b.note].filter(Boolean).join(' · '),
    suffix: b.status === 'asked' ? badge(t('to_confirm'), 'warning') : clash(b) ? badge(t('same_table'), 'warning') : b.status === 'cancelled' ? badge(t('cancelled')) : b.status === 'noshow' ? badge(t('not_come')) : b.status === 'arrived' ? badge(t('arrived'), 'success') : null,
  });

  function draw() {
    const good = d.bookings.filter((b) => ['asked', 'confirmed', 'arrived'].includes(b.status)), n = good.reduce((s, b) => s + b.people, 0);
    put(head, h('div.row.grow.tt', title(t('bookings'), 1, { subtitle: good.length ? `${d.day === today ? t('today') : weekday(d.day)} · ${t(good.length === 1 ? 'one_booking' : 'n_bookings', { n: good.length, people: people(n) })}` : d.day === today ? t('bookings_t') : weekday(d.day) }), edit ? iconBtn('settings', t('booking_settings'), () => { go(v.base + '/bookings/settings'); }, { size: 'lg', appearance: 'outline' }) : null),
      primary(t('booking_new'), { icon: 'plus', size: 'lg', class: 'fab', onclick: () => { form(); } }));
    const pick = h('sav-date-picker', { 'aria-label': t('day'), value: d.day, format: matchMedia('(max-width: 640px)').matches ? 'medium' : 'full', 'sheet-on-mobile': true });
    pick.addEventListener('change', () => { if (pick.value && pick.value !== d.day) load(String(pick.value)).catch(fail); });
    put(days, iconBtn('chevron-left', t('day_before'), () => load(shift(d.day, -1)), { appearance: 'outline' }), pick, iconBtn('chevron-right', t('day_after'), () => load(shift(d.day, 1)), { appearance: 'outline' }), d.day !== today ? btn(t('today'), { onclick: () => load(today) }) : null);
    const others = d.waiting.filter((b) => !d.bookings.some((x) => x.id === b.id));
    const coming = d.bookings.filter((b) => ['asked', 'confirmed'].includes(b.status)), here = d.bookings.filter((b) => b.status === 'arrived'), gone = d.bookings.filter((b) => ['cancelled', 'noshow'].includes(b.status));
    const part = (name, list, day) => (list.length ? h('section.stack.tight', name ? title(name) : null, h('sav-list', { appearance: 'card' }, list.map((b) => row(b, day)))) : null);
    const word = dayNote(d);
    put(out, word ? h('sav-alert', { variant: d.special?.hours.length ? 'info' : 'warning' }, h('div.row.wrap', h('span.grow', word), d.special && edit ? btn(t('edit'), { icon: 'edit', size: 'sm', onclick: () => { toHours(v); } }) : null)) : null, part(t('waiting_answer'), others, true),
      coming.length ? part(here.length || gone.length || others.length ? t('coming') : null, coming) : h('sav-card', empty('calendar-days', t(here.length ? 'nobody_else' : 'no_bookings'), d.settings.on || !edit ? t('no_bookings_t') : t('no_bookings_web'), d.settings.on || !edit ? null : btn(t('booking_settings'), { icon: 'settings', href: v.base + '/bookings/settings' }))),
      part(t('arrived_n'), here), part(t('not_coming'), gone));
  }
  add(box, head, days, out);
  draw();
  swipe(out, (dir) => load(shift(d.day, dir)));
  if (kept.form) { kept.form = false; setTimeout(form); }
  watch(box, async () => { const n = await api('bookings', null, { venue: v.id, day: d.day, rev: d.rev }); if (n.same) return false; d = n; draw(); return true; });
}
const stay = (m) => (m % 60 ? t('h_min', { h: Math.floor(m / 60), m: m % 60 }) : t(m === 60 ? 'one_hour' : 'n_hours_only', { n: m / 60 }));

async function settings(box, v, live) {
  if (!v.can.includes('venue.edit')) throw { code: 'not_found' };
  const { settings: s } = await api('bookings', null, { venue: v.id });
  if (!live()) return;
  const back = () => go(v.base + '/bookings'), ready = hasHours(v);
  const on = toggle(t('book_on'), s.on, t('book_on_t')), confirm = toggle(t('book_confirm'), s.confirm, t('book_confirm_t'));
  on.disabled = !ready && !s.on; // first the hours: without them there is no time to choose
  const most = stepper(t('book_people'), s.people, 1, 100, { help: t('book_people_t') }), seats = stepper(t('book_seats'), s.seats, 0, 5000, { help: t('book_seats_t') });
  const minutes = select(t('book_minutes'), String(s.minutes), [...new Set([60, 90, 120, 150, 180, 240, s.minutes])].sort((x, y) => x - y).map((m) => [String(m), stay(m)])), days = select(t('book_days'), String(s.days), [...new Set([7, 14, 21, 30, s.days])].sort((x, y) => x - y).map((n) => [String(n), t('n_days', { n })]), { help: t('book_days_t') });
  const hold = select(t('book_hold'), String(s.hold), [...new Set([0, 15, 30, 45, 60, 90, 120, s.hold])].sort((x, y) => x - y).map((m) => [String(m), m ? t('hold_before', { time: m < 60 ? t('n_min', { n: m }) : stay(m) }) : t('hold_never')]), { help: t('book_hold_t') });
  const save = async () => { await api('booking.settings', { venue: v.id, on: !!on.checked, confirm: !!confirm.checked, people: Number(most.value) || 1, seats: Number(seats.value) || 0, minutes: Number(minutes.value), days: Number(days.value), hold: Number(hold.value) }); if (on.checked && !s.on) { toast(t('book_now_on')); route(); } else { toast(t('saved')); back(); } };
  add(box, h('div.form.stack.big', h('div.row.tt', arrow(back), title(t('booking_settings'), 1, { subtitle: t('booking_settings_t'), class: 'say' })),
    ready ? null : h('sav-alert', { variant: 'warning', heading: t('book_first') }, t('book_first_t'), h('div.row.top', primary(t('hours_set'), { icon: 'door-open', onclick: () => { toHours(v); } }))),
    h('sav-card', h('div.stack', on, confirm)),
    s.on && ready && s.url ? h('sav-card', h('div.qr-row', qrPicture(s.url, t('book_page')), h('div.stack', title(t('book_page'), 2, { subtitle: t('book_page_t') }), h('div.copy', h('code', { 'data-select': '' }, s.url), h('sav-copy-button', { value: s.url, label: t('copy_link') })), h('div.row.wrap', btn(t('open_page'), { icon: 'external', href: s.url, target: '_blank' }), qrButtons(s.url, 'book'))))) : ready ? h('sav-card', h('div.stack.tight', title(t('book_page')), h('p.muted', t('book_page_off')))) : null,
    ready ? hoursCard(v, t('book_on_t')) : null,
    h('sav-card', h('div.stack', title(t('tables')), hold)),
    h('sav-card', h('div.stack', title(t('book_limits')), h('div.two', most, seats), h('div.two', minutes, days))),
    h('div.row.end.bar', btn(t('cancel'), { size: 'lg', onclick: back }), primary(t('save'), { size: 'lg', onclick: save }))));
}
