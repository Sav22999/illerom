/** The venues: the list, a new one, and the sections of each one (overview, staff, shared devices, settings). */
import { h, put, icon, iconBtn, arrow, watch, add, btn, primary, ask, dialog, toast, fail, go, day, moment, field, onEnter, title, item, badge, face, empty, tile, kind, kindSelect, select, priceField, symbol, langIn, toggle, role, roleTile, figureTile, memberTile, position, job, JOBS, KINDS, ROLES, FIGURE_ICONS, chips, chosen } from './ui.js';
import { t, getLang } from './i18n.js';
import { S, api, take } from './store.js';
import { shell, route, sections } from './app.js';
import * as developers from './developers.js';
import * as stats from './stats.js';
import { lookCard } from './colors.js';
import { DAILY } from './pages.js';
import { pinRow } from './pin.js';
import { hoursCard, hoursPage, hasHours } from './hours.js';
import { slipTop, slipEnd } from './bill.js';
import { installed, up } from './native.js';
import { today } from './now.js';

const place = (v) => [kind(v.kind), v.city].filter(Boolean).join(' · ');
const suspended = (v) => (v.status === 'suspended' ? badge(t('suspended'), 'danger') : null);

// ------------------------------------------------------------------ my venues

export function list(root) {
  document.title = t('my_venues') + ' · OpenBistro';
  const u = S.user;
  if (!S.venues.length) { put(root, installed ? h('div.tt', title(t('my_venues'), 1)) : null, h('div.narrow', u.canCreate ? firstVenue() : requestCard())); return; }
  put(root, h('div.page-head', h('div.tt', title(t('my_venues'), 1)), u.canCreate && !full() ? primary(t('new_venue'), { icon: 'plus', size: 'lg', class: 'fab', href: '#/new' }) : null),
    h('sav-list', { appearance: 'card' }, S.venues.map((v, i) => item(v.name, { href: '#/v/' + v.id, prefix: tile(KINDS[v.kind], (i % 4) + 1), suffix: [suspended(v), badge(position(v))], description: place(v) }))), u.canCreate && full() ? h('p.muted.small', t('full_text', { n: u.maxVenues })) : null);
}

/** Whether this account already owns as many venues as it may. */
const full = () => S.user.maxVenues > 0 && S.venues.filter((v) => v.role === 'owner').length >= S.user.maxVenues;

const firstVenue = () => h('sav-card', empty('store', t('first_title', { name: S.user.name.split(' ')[0] }), t('first_text'), primary(t('new_venue'), { icon: 'plus', size: 'lg', href: '#/new' })));

/** Who cannot open a venue asks for it here, as long as the administrators take requests; otherwise it says why not. */
function requestCard() {
  const r = S.request, u = S.user;
  if (r?.status === 'pending') return h('sav-card', empty('clock', t('req_wait_title'), t('req_wait_text', { venue: r.venue }), h('p.muted.small', t('req_sent'), ' ', day(r.created))));
  if (!u.canAsk) { const why = u.openRule === 'none' ? 'no_open' : 'no_mine'; return h('sav-card', empty('store', t(why + '_title'), t(why + '_text'), h('p.muted.small', t('no_open_staff')))); }
  const name = field(t('venue_name'), r?.venue || '', { maxlength: 80, required: true });
  const k = kindSelect(r?.kind || '');
  const city = field(t('city'), r?.city || '', { maxlength: 80 });
  const message = h('sav-textarea', { label: t('req_message'), help: t('req_message_help'), maxlength: 600, rows: 3 });
  const err = h('sav-alert', { variant: 'danger', hidden: true });
  const send = primary(t('req_send'), { block: true, size: 'lg', onclick: async () => { take(await api('request.send', { venue: name.value, kind: k.value, city: city.value, message: message.value })); toast(t('req_done')); route(); } });
  return h('div.stack', r?.status === 'rejected' ? h('sav-alert', { variant: 'warning' }, t('req_rejected')) : null,
    h('sav-card', h('div.stack', title(t('req_title'), 1, { size: 3, subtitle: t('req_text') }), name, k, city, message, err, send)));
}

// ------------------------------------------------------------------ the form of a venue

const zones = () => { try { return Intl.supportedValuesOf('timeZone'); } catch { return ['Europe/Rome', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Madrid', 'America/New_York']; } };
const CURRENCIES = ('EUR USD GBP CHF ' // the usual ones first, then in order of code: the same as in lib/venues.php
  + 'AED AFN ALL AMD AOA ARS AUD AWG AZN BAM BBD BDT BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB FJD FKP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX UYU UZS VES VND VUV WST XAF XCD XCG XOF XPF YER ZAR ZMW ZWG').split(' ');
/** “EUR · Euro (€)”: also to be found by its symbol. */
const currencyName = (c) => { const lang = document.documentElement.lang, name = new Intl.DisplayNames([lang], { type: 'currency' }).of(c), sign = symbol(c); return [c, name === c ? '' : name[0].toUpperCase() + name.slice(1) + (sign === c ? '' : ` (${sign})`)].filter(Boolean).join(' · '); };
function venueForm(v = {}) {
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Rome';
  const zone = v.timezone || here;
  const f = {
    name: field(t('venue_name'), v.name, { maxlength: 80, required: true, autocomplete: 'organization' }),
    kind: kindSelect(v.kind || ''),
    address: field(t('address'), v.address, { maxlength: 160, autocomplete: 'street-address' }),
    city: field(t('city'), v.city, { maxlength: 80, autocomplete: 'address-level2' }),
    phone: field(t('phone'), v.phone, { type: 'tel', inputmode: 'tel', maxlength: 40, autocomplete: 'tel' }),
    email: field(t('venue_email'), v.email, { type: 'email', inputmode: 'email', maxlength: 190 }),
    website: field(t('website'), v.website, { type: 'url', inputmode: 'url', maxlength: 190, placeholder: 'https://' }),
    currency: select(t('currency'), v.currency || 'EUR', CURRENCIES.map((c) => [c, currencyName(c)]), { searchable: true }),
    timezone: select(t('timezone'), zone, [...new Set([zone, ...zones()])].sort().map((z) => [z, z.replaceAll('_', ' ')]), { searchable: true }),
    lockMinutes: select(t('lock_after'), String(v.lockMinutes || 5), [1, 2, 5, 15, 30, 60].map((n) => [String(n), t(n === 1 ? 'one_minute' : 'n_minutes', { n })]), { help: t('lock_after_help') }),
  };
  const two = (...x) => h('div.two', x);
  return {
    main: h('div.stack', f.name, two(f.kind, f.city)),
    contacts: h('div.stack', f.address, two(f.phone, f.email), f.website),
    rules: h('div.stack', two(f.currency, f.timezone)),
    lock: f.lockMinutes,
    values: () => ({ ...Object.fromEntries(Object.entries(f).map(([k, x]) => [k, x.value])), lockMinutes: Number(f.lockMinutes.value) }),
  };
}

export function create(root) {
  document.title = t('new_venue') + ' · OpenBistro';
  if (!S.user.canCreate) { put(root, installed ? h('div.tt', arrow('#/list'), title(t('new_venue'), 1)) : null, h('div.narrow', requestCard())); return; }
  if (full()) { put(root, h('div.narrow', h('sav-card', empty('store', t('full_title'), t('full_text', { n: S.user.maxVenues }), btn(t('my_venues'), { icon: 'arrow-left', href: '#/list' }))))); return; }
  const f = venueForm();
  put(root, h('div.narrow.stack.big', h('div.tt', installed ? arrow(() => up('#/list')) : null, title(t('new_venue'), 1, { subtitle: t('new_venue_text'), class: 'say' })), h('sav-card', h('div.stack', f.main, h('sav-divider'), f.rules, f.lock)),
    h('div.row.wrap.end', S.venues.length ? btn(t('cancel'), { size: 'lg', href: '#/list' }) : null,
      primary(t('create'), { size: 'lg', onclick: async () => { const d = take(await api('venue.create', f.values())); toast(t('venue_created')); go('#/v/' + d.id); } }))));
}

// ------------------------------------------------------------------ one venue

export async function venue(root, id, tab, sub, live) {
  const { venue: v } = await api('venue', null, { id });
  if (!live()) return;
  const pages = { '': overview, staff, devices, settings, hours: hoursPage, api: developers.page, stats: stats.page, ...DAILY };
  if (!pages[tab] || !sections(v).some(([k]) => k === tab)) throw { code: 'not_found' };
  v.base = '#/v/' + v.id;
  shell(v, tab);
  document.title = `${tab ? t(tab) + ' · ' : ''}${v.name} · OpenBistro`;
  if (v.status === 'suspended') add(root, h('sav-alert', { variant: 'danger', heading: t('suspended') }, t('suspended_text')));
  await pages[tab](root, v, sub, live);
  if (DAILY[tab] || ['settings', 'api', 'hours'].includes(tab)) return; // they look after themselves, or somebody is writing in them
  let was = JSON.stringify(v);
  watch(root, async () => {
    const { venue: n } = await api('venue', null, { id });
    n.base = v.base;
    if (JSON.stringify(n) === was) return false;
    was = JSON.stringify(n);
    put(root);
    await pages[tab](root, n, sub, live);
    return true;
  }, 5000);
}

function overview(root, v) {
  const active = v.staff.filter((m) => m.active !== false);
  const manage = v.can.includes('staff');
  const base = '#/v/' + v.id;
  const step = (done, ic, color, text, desc, href) => item(text, { href, class: done ? 'done' : '', description: desc, prefix: tile(done ? 'check' : ic, color), suffix: done ? badge(t('done'), 'success') : null });
  const steps = () => h('sav-list',
      step(!!(v.address && v.phone), 'map-pin', 2, t('st_contacts'), t('st_contacts_t'), base + '/settings'),
      step(hasHours(v), 'door-open', 3, t('st_hours'), t('hours_t'), base + '/hours'),
      step(v.counts.items > 0, 'utensils', 1, t('st_menu'), t('st_menu_t'), base + '/menu'),
      step(v.menuPublic, 'qr-code', 3, t('st_public'), t('st_public_t'), base + '/menu/public'),
      step(v.counts.tables > 0, 'armchair', 4, t('st_tables'), t('st_tables_t'), base + '/tables/edit'),
      step(active.length > 1, 'user-plus', 1, t('st_staff'), t('st_staff_t'), base + '/staff'),
      step(v.myPin, 'key', 4, t('st_pin'), t('st_pin_t'), base + '/settings/security'),
      step(v.devices.some((d) => d.connected), 'tablet', 3, t('st_device'), t('st_device_t'), base + '/devices'));
  /** Installed: one line, until everything is ready; the steps are in a window. */
  const start = () => {
    const all = steps(), n = all.querySelectorAll('.done').length;
    if (n === all.children.length) return null;
    return h('sav-list', { appearance: 'card' }, item(t('first_steps'), { button: true, prefix: tile('sparkles', 2), description: t('steps_done', { n, of: all.children.length }), onclick: () => { dialog({ title: t('first_steps'), body: steps() }); } }));
  };
  const work = sections(v).filter(([k]) => ['tables', 'kitchen', 'bill', 'bookings', 'menu', 'shifts'].includes(k));
  const doors = v.status === 'active' ? h('nav.doors', { 'aria-label': t('work') }, work.map(([k, ic, label], i) => h('a.door', { href: `${base}/${k}` }, tile(ic, (i % 4) + 1, true), h('strong', label)))) : null;
  // installed, once there is something to run, it is the day that one finds here (now.js)
  const day = installed && doors && (v.counts.tables > 0 || v.counts.items > 0) ? today(v, doors) : null;
  add(root,
    h('div.row.head.tt', tile(KINDS[v.kind], 1, true), title(v.name, 1, { subtitle: [place(v), v.address].filter(Boolean).join(' · ') })),
    day || doors,
    manage ? (installed ? start() : h('sav-card', h('div.stack', title(t('first_steps'), 2, { subtitle: t('first_steps_text') }), steps())))
      : h('sav-card', h('div.stack', title(t('your_role', { role: position(v) })), h('p', v.figure?.description || t('role_' + v.role + '_t')))),
    installed ? null : h('sav-alert', { heading: t('testing') }, t('testing_t')));
  return day?.ready;
}

// ------------------------------------------------------------------ staff

function staff(root, v) {
  const manage = v.can.includes('staff') && v.status === 'active';
  const mine = (m) => m.id === v.me;
  const may = (m) => manage && (v.role === 'owner' || !['owner', 'manager'].includes(m.role));
  const tags = (m) => [mine(m) ? badge(t('you'), 'primary') : null, m.active === false ? badge(t('off'), 'neutral') : null, m.invited ? badge(t('invited'), 'warning') : null];
  const about = (m) => [position(m), m.job && !m.figure ? job(m) : null, m.hasAccount ? t('has_account') : null, m.hasPin ? 'PIN' : null].filter(Boolean).join(' · ');
  const row = (m) => item(m.name, { button: may(m) || mine(m), class: m.active === false ? 'faded' : '', prefix: memberTile(m), suffix: tags(m), description: about(m), onclick: may(m) ? () => person(v, m) : mine(m) ? () => myself(v, m) : null });
  add(root, 
    h('div.page-head', h('div.tt', title(t('staff'), 1, { subtitle: t('staff_text'), class: 'say' })), manage ? primary(t('add_person'), { icon: 'user-plus', size: 'lg', class: 'fab', onclick: () => { person(v, null); } }) : null),
    h('sav-list', { appearance: 'card' }, v.staff.map(row)),
    manage ? figures(v, may) : null,
    h('sav-details', { summary: t('roles_title') }, h('sav-list', Object.keys(ROLES).map((r) => item(role(r), { prefix: roleTile(r), description: t('role_' + r + '_t') })))));
}

const pinField = (m) => h('sav-password', { label: m?.hasPin ? t('new_pin') : t('pin_optional'), inputmode: 'numeric', autocomplete: 'off', maxlength: 6, 'no-meter': true, help: t('pin_help') + (m?.hasPin ? ' ' + t('pin_help_keep') : '') });
const pinOf = (f) => (String(f.value || '').trim() ? { pin: String(f.value).trim() } : {});

/** The figures the venue makes for itself: a sommelier, a rider… */
function figures(v, may) {
  const row = (f) => { const n = v.staff.filter((m) => m.figure?.id === f.id).length; return item(f.name, { button: may(f), prefix: figureTile(f), description: [f.description, t('like_role', { role: role(f.role) })].filter(Boolean).join(' · '), suffix: n ? badge(t(n === 1 ? 'one_person' : 'n_people', { n })) : null, onclick: may(f) ? () => figure(v, f) : null }); };
  return h('section.stack', h('div.page-head.sub', title(t('figures'), 2, { subtitle: t('figures_t') }), btn(t('figure_new'), { icon: 'plus', size: 'lg', onclick: () => { figure(v, null); } })),
    v.figures.length ? h('sav-list', { appearance: 'card' }, v.figures.map(row)) : null);
}

const FIGURE_COLORS = ['#ff6b52', '#ffc94d', '#1f4b57', '#63aabb', '#7d8f5a', '#8e2f4f', '#7a5aa6', '#8a5a3c'];
/** Making a figure, or changing one. */
function figure(v, f) {
  const now = { icon: f?.icon || 'wine', color: f?.color || FIGURE_COLORS[(v.figures.length + 5) % FIGURE_COLORS.length] };
  const name = field(t('figure_name'), f?.name, { maxlength: 40, required: true, autocomplete: 'off', placeholder: t('figure_name_ph') });
  const about = field(t('figure_about'), f?.description, { maxlength: 160, autocomplete: 'off', placeholder: t('figure_about_ph') });
  const roles = Object.keys(ROLES).filter((r) => r !== 'owner' && (v.role === 'owner' || r !== 'manager'));
  const like = select(t('figure_like'), f?.role || 'waiter', roles.map((r) => [r, role(r), t('role_' + r + '_t')]), { help: t('figure_like_t') });
  const color = h('sav-color-picker', { label: t('figure_color'), value: now.color, swatches: FIGURE_COLORS.join(','), required: true, 'sheet-on-mobile': true });
  const look = h('div.row.figure-look', { 'aria-hidden': 'true' });
  const draw = () => { put(look, figureTile(now, true), h('div', h('strong', String(name.value || '').trim() || t('figure_name_ph')), h('div.muted.small', String(about.value || '').trim() || t('like_role', { role: role(like.value) })))); };
  const icons = h('div.icons', { role: 'group', 'aria-label': t('figure_icon') }, FIGURE_ICONS.map((k) => h('button.shape', { type: 'button', 'aria-label': t('ic_' + k), title: t('ic_' + k), 'aria-pressed': String(k === now.icon), onclick: (e) => { now.icon = k; for (const b of icons.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); draw(); } }, icon(k))));
  for (const x of [name, about, like, color]) for (const e of ['input', 'change']) x.addEventListener(e, () => { if (/^#[0-9a-f]{6}$/i.test(color.value || '')) now.color = color.value; draw(); });
  draw();
  const d = dialog({
    title: t(f ? 'figure_edit' : 'figure_new'), width: '34rem',
    body: h('div.stack', look, name, about, like, h('div.stack.tight', h('strong.small', t('figure_icon')), icons), color,
      f ? h('div.row', btn(t('figure_delete'), { icon: 'trash', variant: 'danger', onclick: () => { d.hide(); ask(t('figure_delete_q', { name: f.name }), t('figure_delete_text', { role: role(f.role) }), t('figure_delete'), async () => { await api('figure.delete', { venue: v.id, id: f.id }); route(); }, { danger: true }); } })) : null),
    actions: [{ label: t('cancel') }, { label: t(f ? 'save' : 'create'), primary: true, run: async () => {
      await api('figure.save', { venue: v.id, id: f?.id, name: name.value, description: about.value, role: like.value, ...now });
      toast(t('saved'));
      route();
    } }],
  });
}

/** Adding or changing somebody. */
function person(v, m) {
  const roles = Object.keys(ROLES).filter((r) => (v.role === 'owner' ? r !== 'owner' || m?.hasAccount : !['owner', 'manager'].includes(r)));
  const own = v.figures.filter((f) => roles.includes(f.role)), chosen = () => own.find((f) => 'f' + f.id === r.value);
  const name = field(t('person_name'), m?.name, { maxlength: 60, required: true, autocomplete: 'off' });
  const r = select(t('role'), m?.figure ? 'f' + m.figure.id : m?.role || 'waiter', roles.map((x) => [x, role(x), t('role_' + x + '_t')]));
  if (own.length) r.append(h('optgroup', { label: t('figures') }, own.map((f) => h('option', { value: 'f' + f.id, 'data-description': f.description || t('like_role', { role: role(f.role) }) }, f.name))));
  // what they do in their area: from a list, or written by hand
  const known = m?.job && Object.values(JOBS).flat().includes(m.job);
  const jobs = h('div.stack');
  let jobOf = () => '';
  const drawJobs = () => {
    jobs.hidden = !!chosen();
    if (chosen()) { put(jobs); jobOf = () => ''; return; } // the figure says it already
    const list = JOBS[r.value] || [];
    const own = field(t('job_own'), m?.job && !known ? m.job : '', { maxlength: 40, autocomplete: 'off' });
    if (!list.length) { put(jobs, own); jobOf = () => own.value; return; }
    const s = select(t('job'), m?.job ? (known ? (list.includes(m.job) ? m.job : 'none') : 'own') : 'none', [['none', t('job_none')], ...list.map((x) => [x, t('job_' + x)]), ['own', t('job_other')]]);
    const show = () => { own.hidden = s.value !== 'own'; };
    s.addEventListener('change', show);
    show();
    put(jobs, s, own);
    jobOf = () => (s.value === 'own' ? own.value : s.value === 'none' ? '' : s.value);
  };
  r.addEventListener('change', drawJobs);
  drawJobs();
  const pin = pinField(m);
  const active = h('sav-switch', { checked: m?.active !== false, help: t('active_help') }, t('active'));
  const email = field(t('invite_email'), '', { type: 'email', inputmode: 'email', autocomplete: 'off', help: t('invite_email_help') });
  const again = () => route();
  const call = (what, o = {}) => api(what, { venue: v.id, id: m.id, ...o });
  const d = dialog({
    title: m ? m.name : t('add_person'), width: '32rem',
    body: h('div.stack', name, r, jobs, pin, m ? null : email, m ? active : null,
      m ? h('sav-divider') : null,
      m && !m.hasAccount ? (m.invited ? h('div.stack', h('p.small', t('invited_to', { email: m.invited, date: moment(m.inviteUntil) })), h('div.row.wrap', btn(t('invite_again'), { icon: 'send', onclick: () => { d.hide(); inviting(v, m, m.invited); } }), btn(t('uninvite'), { appearance: 'ghost', onclick: async () => { await call('member.uninvite'); d.hide(); again(); } })))
        : h('div.row.wrap', btn(t('invite'), { icon: 'send', onclick: () => { d.hide(); inviting(v, m, ''); } }), h('span.muted.small.grow', t('invite_why')))) : null,
      m?.hasAccount ? h('p.muted.small', t('account_of', { email: m.email })) : null,
      m ? h('div.row.wrap', m.hasPin ? btn(t('remove_pin'), { onclick: async () => { await api('member.save', { venue: v.id, id: m.id, name: m.name, role: m.role, active: m.active, pin: '' }); toast(t('pin_removed')); d.hide(); again(); } }) : null,
        btn(t('remove_person'), { icon: 'trash', variant: 'danger', onclick: () => { d.hide(); ask(t('remove_q', { name: m.name }), t('remove_text'), t('remove_person'), async () => { await call('member.delete'); again(); }, { danger: true }); } })) : null),
    actions: [{ label: t('cancel') }, {
      label: t(m ? 'save' : 'add'), primary: true, run: async () => {
        const saved = await api('member.save', { venue: v.id, ...(m ? { id: m.id, active: !!active.checked } : {}), name: name.value, role: chosen()?.role || r.value, figure: chosen()?.id || 0, job: jobOf(), ...pinOf(pin) });
        const to = m ? '' : String(email.value || '').trim();
        toast(t(m ? 'saved' : 'person_added'));
        again();
        if (to) { try { invitedDone(await api('member.invite', { venue: v.id, id: saved.id, email: to }), to); } catch (e) { fail(e); } }
      },
    }],
  });
}

function inviting(v, m, to) {
  const email = field(t('email'), to, { type: 'email', inputmode: 'email', autocomplete: 'off', required: true });
  dialog({ title: t('invite_title', { name: m.name }), body: h('div.stack', h('p', t('invite_text')), email), actions: [{ label: t('cancel') }, { label: t('invite_send'), primary: true, run: async () => { const d = await api('member.invite', { venue: v.id, id: m.id, email: email.value }); route(); invitedDone(d, email.value); } }] });
}
const invitedDone = (d, email) => dialog({ title: t('invite_ready'), body: h('div.stack', h('p', d.sent ? t('invite_sent', { email }) : t('invite_not_sent')), h('div.copy', h('code', { 'data-select': '' }, d.link), h('sav-copy-button', { value: d.link, label: t('copy_link') }))), actions: [{ label: t('close') }] });

/** Everyone looks after their own name; the PIN is in the settings, under Security. */
const myName = (v) => v.staff.find((x) => x.id === v.me).name;
function myself(v) {
  const name = field(t('name_here'), myName(v), { maxlength: 60 });
  dialog({ title: t('my_profile_here'), body: name, actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => { await api('member.me', { venue: v.id, name: name.value }); toast(t('saved')); route(); } }] });
}

// ------------------------------------------------------------------ shared devices

function devices(root, v) {
  const on = v.status === 'active';
  const connect = () => {
    const name = field(t('device_name'), '', { maxlength: 60, placeholder: t('device_name_ph'), required: true });
    dialog({ title: t('add_device'), body: h('div.stack', h('p', t('add_device_text')), name), actions: [{ label: t('cancel') }, { label: t('go_on'), primary: true, run: async () => { showCode(await api('device.create', { venue: v.id, name: name.value }), name.value); } }] });
  };
  const state = (d) => (d.connected ? badge(t('connected'), 'success') : d.codeExpired ? badge(t('code_old')) : badge(t('waiting_code'), 'warning'));
  const open = (d) => {
    const name = field(t('device_name'), d.name, { maxlength: 60 });
    const stay = toggle(t('keep_open'), d.keepOpen, t('keep_open_help'));
    const call = (what, o = {}) => api(what, { venue: v.id, id: d.id, ...o });
    const box = dialog({
      title: d.name, body: h('div.stack', h('p.muted.small', d.connected ? t('device_seen', { date: moment(d.lastSeen) }) : t('device_never')), name, stay, h('div.row.wrap',
        btn(t('new_code'), { icon: 'refresh', onclick: async () => { const c = await call('device.code'); box.hide(); showCode(c, d.name); } }),
        btn(t('disconnect'), { icon: 'trash', variant: 'danger', appearance: 'ghost', onclick: () => { box.hide(); ask(t('disconnect_q', { name: d.name }), t('disconnect_text'), t('disconnect'), async () => { await call('device.delete'); route(); }, { danger: true }); } })),
      d.connected ? h('p.muted.small', t('new_code_text')) : null),
      actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => { await call('device.save', { name: name.value, keepOpen: !!stay.checked }); toast(t('saved')); route(); } }],
    });
  };
  add(root, 
    h('div.page-head', h('div.tt', title(t('devices'), 1, { subtitle: t('devices_text'), class: 'say' })), on ? primary(t('add_device'), { icon: 'plus', size: 'lg', class: 'fab', onclick: () => { connect(); } }) : null),
    v.devices.length ? h('sav-list', { appearance: 'card' }, v.devices.map((d) => item(d.name, { button: on, onclick: on ? () => open(d) : null, prefix: tile('tablet', 3), suffix: state(d), description: d.connected ? t('device_seen', { date: moment(d.lastSeen) }) : t('device_never') })))
      : h('sav-card', empty('tablet', t('no_devices'), t('no_devices_text'), on ? btn(t('add_device'), { icon: 'plus', size: 'lg', onclick: () => { connect(); } }) : null)),
    h('p.muted.small', t('pins_how')));
}

/** The code to type on the tablet: the page asks from time to time whether it has been used. */
function showCode(c, name) {
  const here = location.hash;
  const address = new URL('./', location.href).href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  const box = dialog({
    title: name, body: h('div.stack', h('ol.how', h('li', t('code_1'), ' ', h('strong', address)), h('li', t('code_2', { button: t('pair_open') })), h('li', t('code_3'))),
      h('p.code', { 'aria-label': [...c.code].join(' ') }, c.code.slice(0, 4), h('span', '-'), c.code.slice(4)), h('p.muted.small', t('code_life', { n: c.minutes }))),
    actions: [{ label: t('close') }], onclose: () => { clearInterval(timer); if (location.hash === here) route(); },
  });
  const id = /^#\/v\/(\d+)/.exec(here)?.[1];
  const timer = setInterval(async () => {
    if (document.hidden) return;
    try { const { venue: v } = await api('venue', null, { id }); if (v.devices.find((d) => d.id === c.id)?.connected) { clearInterval(timer); toast(t('device_ready', { name })); box.hide(); } } catch { /* tried again at the next turn */ }
  }, 4000);
}

// ------------------------------------------------------------------ settings

/** The rates of VAT, or of whatever tax there is: one is for everything that has none of its own. */
function taxEditor(taxes) {
  const rows = [];
  const list = h('div.stack.tight'), box = h('div.stack', list);
  const draw = () => {
    if (rows.length && !rows.some((r) => r.main)) rows[0].main = true;
    put(list, rows.length ? rows.map((r) => {
      r.star = iconBtn('star', `${t('main_rate')}: ${r.name.value || t('new_rate')}`, () => { for (const x of rows) x.main = x === r; draw(); }, { size: 'lg', class: r.main ? 'star on' : 'star', 'aria-pressed': String(r.main) });
      return h('div.rate', r.name, r.rate, r.star, iconBtn('x', t('remove'), () => { rows.splice(rows.indexOf(r), 1); draw(); }, { size: 'lg' }));
    }) : h('p.muted', t('no_taxes')));
    put(foot, h('div.row', btn(t('add_rate'), { icon: 'plus', onclick: () => { more({}); draw(); rows.at(-1).name.focus(); } })), rows.length > 1 ? h('p.muted.small', t('main_rate_t')) : null);
  };
  const more = (x) => {
    const r = { id: x.id, main: !!x.main, name: field(t('tax_name'), x.name || '', { maxlength: 40, autocomplete: 'off', placeholder: t('tax_name_ph') }), rate: field(t('tax_rate'), x.rate === undefined ? '' : String(x.rate).replace('.', getLang() === 'it' ? ',' : '.'), { inputmode: 'decimal', autocomplete: 'off', maxlength: 6 }) };
    r.rate.append(h('span.muted', { slot: 'suffix' }, '%'));
    rows.push(r);
  };
  const foot = h('div.stack.tight');
  box.append(foot);
  for (const x of taxes) more(x);
  draw();
  return { box, read: () => rows.map((r) => ({ ...(r.id ? { id: r.id } : {}), name: String(r.name.value).trim(), rate: String(r.rate.value).trim() === '' ? null : Number(String(r.rate.value).replace(',', '.')), main: r.main })) };
}

/** The fixed charges beside the cover: a name, how much, for each person or once for the bill. */
function feeEditor(v) {
  const rows = [], list = h('div.stack.tight'), foot = h('div.row'), box = h('div.stack.tight', list, foot);
  const draw = () => {
    put(list, rows.map((r) => h('div.fee', r.name, r.name2, r.amount, r.kind, iconBtn('x', `${t('remove')}: ${r.name.value || t('new_fee')}`, () => { rows.splice(rows.indexOf(r), 1); draw(); }, { size: 'lg' }))));
    put(foot, rows.length < 8 ? btn(t('add_fee'), { icon: 'plus', onclick: () => { more({}); draw(); rows.at(-1).name.focus(); } }) : null);
  };
  const more = (x) => rows.push({ id: x.id, name: field(t('fee_name'), x.name || '', { maxlength: 40, autocomplete: 'off', placeholder: t('fee_name_ph') }), name2: v.lang2 ? field(t('in_lang', { field: t('fee_name'), lang: langIn(v.lang2) }), x.name2 || '', { maxlength: 40, autocomplete: 'off' }) : null, was2: x.name2 || '',
    amount: priceField(t('amount'), x.amount ?? null, v.currency), kind: select(t('fee_kind'), x.kind || 'person', [['person', t('fee_person')], ['bill', t('fee_bill')]]) });
  for (const x of v.fees) more(x);
  draw();
  return { box, read: () => rows.map((r) => ({ ...(r.id ? { id: r.id } : {}), name: String(r.name.value).trim(), name2: r.name2 ? String(r.name2.value).trim() : r.was2, amount: r.amount.cents, kind: r.kind.value })) };
}

/** How the numbers of the orders can be written, as in lib/orders.php: the digits of each group. */
const SHAPES = ['2-2', '4', '5', '3-3', '2-2-2'];

/** What the printed bill says about the venue, as it will be read. contacts(): those in the form, also before they are saved. */
function slipEditor(v, contacts) {
  const x = v.slip, long = (label, value, o) => h('sav-textarea', { label, value, rows: 2, maxlength: 330, ...o });
  const company = field(t('company'), x.company, { maxlength: 120, autocomplete: 'organization', placeholder: t('company_ph') }), vat = field(t('vat_number'), x.vat, { maxlength: 40, autocomplete: 'off' });
  const show = chips(t('slip_show'), x.show, [['address', t('address')], ['phone', t('phone')], ['email', t('show_email')], ['website', t('website')]]);
  const more = long(t('slip_more'), x.more, { help: t('slip_more_t') }), foot = long(t('slip_foot'), x.foot, { placeholder: t('slip_foot_ph') }), mail = long(t('slip_mail'), x.mail, { help: t('slip_mail_t'), placeholder: t('slip_mail_ph') });
  const read = () => ({ company: String(company.value || '').trim(), vat: String(vat.value || '').trim(), more: String(more.value || ''), foot: String(foot.value || ''), mail: String(mail.value || ''), show: chosen(show) });
  const look = h('div.slip', { role: 'img', 'aria-label': t('slip_look') });
  const draw = () => { const s = { ...contacts(), slip: read() }; put(look, slipTop(s), h('hr'), h('p', '· · ·'), h('hr'), slipEnd(s)); };
  for (const f of [company, vat, more, foot, show]) for (const e of ['input', 'change']) f.addEventListener(e, draw);
  return { draw, read, card: h('sav-card', h('div.stack', title(t('slip'), 2, { subtitle: t('slip_t') }), h('div.slip-row', h('div.stack', h('div.two', company, vat), h('div.stack.tight', h('strong.small', t('slip_show')), show, h('span.muted.small', t(installed ? 'slip_show_app' : 'slip_show_t'))), more, foot, mail), h('div.stack.tight', h('strong.small', t('slip_look')), look)))) };
}

function settings(root, v, sub) {
  const edit = v.can.includes('venue.edit') && v.status === 'active';
  const pin = v.status === 'active' ? pinRow({ has: v.myPin, needed: v.pinNeeded }, (x) => api('member.me', { venue: v.id, name: myName(v), pin: x.pin })) : null;
  const security = (...x) => h('sav-card', { id: 'security' }, h('div.stack', title(t('security'), 2, { subtitle: t('security_text') }), pin, x));
  const leave = () => ask(t('leave_q', { name: v.name }), t('leave_text'), t('leave'), async () => { take(await api('venue.leave', { id: v.id })); go('#/list'); }, { danger: true });
  const remove = () => {
    const name = field(t('type_name', { name: v.name }), '', { autocomplete: 'off' });
    ask(t('delete_venue_q'), t('delete_venue_text'), t('delete_venue'), async () => { take(await api('venue.delete', { id: v.id, name: name.value })); toast(t('venue_deleted')); go('#/list'); }, { danger: true, body: name });
  };
  const mine = [v.status === 'active' ? ['user', t('my_name'), () => { myself(v); }] : null, ['log-out', t('leave'), () => { leave(); }], v.can.includes('venue.delete') && v.status === 'active' ? ['trash', t('delete_venue'), () => { remove(); }, 'risk'] : null].filter(Boolean);
  const here = installed ? h('section.stack.tight', title(t('you_here'), 2, { subtitle: t('your_role', { role: position(v) }) }), h('sav-list', { appearance: 'card' }, mine.map(([ic, label, onclick, cls]) => item(label, { button: true, class: cls || '', prefix: icon(ic), onclick })))) : h('sav-card', h('div.stack', title(t('you_here'), 2, { subtitle: t('your_role', { role: position(v) }) }),
    h('div.row.wrap', v.status === 'active' ? btn(t('my_name'), { icon: 'user', onclick: () => { myself(v); } }) : null, btn(t('leave'), { icon: 'log-out', onclick: () => { leave(); } }),
      v.can.includes('venue.delete') && v.status === 'active' ? btn(t('delete_venue'), { icon: 'trash', variant: 'danger', onclick: () => { remove(); } }) : null)));
  if (!edit || !installed) add(root, h('div.tt', title(t('settings'), 1)));
  if (edit) {
    const f = venueForm(v);
    const cover = priceField(t('cover'), v.cover || null, v.currency, { help: t('cover_help') }), service = field(t('service'), v.service || '', { inputmode: 'decimal', autocomplete: 'off', maxlength: 4, help: t('service_help') });
    const pinFor = select(t('pin_for'), v.pinFor, [['nobody', t('pin_for_nobody')], ['managers', t('pin_for_managers')], ['everybody', t('pin_for_everybody')]], { help: t('pin_for_help') });
    const written = (n, x) => x.split('-').reduce(([s, out], k) => [s.slice(Number(k)), [...out, s.slice(0, Number(k))]], [String(n).padStart(x.split('-').reduce((a, k) => a + Number(k), 0), '0'), []])[1].join('-');
    const shape = select(t('number_shape'), v.numberShape, SHAPES.map((x) => [x, written(27, x), t('from_to', { a: written(1, x), b: x.replace(/\d/g, (k) => '9'.repeat(k)) })]), { help: t('number_shape_t') });
    const tips = toggle(t('tips_on'), v.tips, t('tips_help')), taxes = taxEditor(v.taxes), looks = lookCard(v.colors, v.look), fees = feeEditor(v), slip = slipEditor(v, f.values);
    requestAnimationFrame(slip.draw); // once the fields are there
    for (const x of [f.main, f.contacts]) for (const e of ['input', 'change']) x.addEventListener(e, slip.draw);
    service.append(h('span.muted', { slot: 'suffix' }, '%'));
    const cards = {
      venue: [h('sav-card', h('div.stack', title(t('the_venue')), f.main)), installed ? null : hoursCard(v, t('hours_t')), h('sav-card', h('div.stack', title(t('contacts'), 2, { subtitle: t('contacts_text') }), f.contacts)), h('sav-card', h('div.stack', title(t('rules')), f.rules))],
      security: [security(h('sav-divider'), pinFor, f.lock)],
      bill: [h('sav-card', h('div.stack', title(t('bill')), h('div.two', cover, service), title(t('fees'), 3, { subtitle: t('fees_t') }), fees.box, h('p.muted.small', t('cover_text')), h('sav-divider'), tips))],
      slip: [slip.card],
      taxes: [h('sav-card', h('div.stack', title(t('taxes'), 2, { subtitle: t('taxes_t') }), taxes.box))],
      looks: [looks],
      numbers: [h('sav-card', h('div.stack', title(t('numbers'), 2, { subtitle: t('numbers_t') }), shape))],
    };
    const bill = () => ({ venue: v.id, cover: cover.cents, service: Number(String(service.value || '0').replace(',', '.')), fees: fees.read(), tips: !!tips.checked });
    const send = {
      venue: async () => { take(await api('venue.save', { id: v.id, ...f.values(), pinFor: pinFor.value, numberShape: shape.value })); },
      bill: () => api('bill.settings', bill()),
      slip: () => api('slip.save', { venue: v.id, ...slip.read() }),
      looks: () => api('floor.look', { venue: v.id, ...looks.value }),
      taxes: () => api('taxes.save', { venue: v.id, taxes: taxes.read() }),
    };
    const save = (some) => primary(t('save'), { size: 'lg', onclick: async () => { bill(); for (const k of some) await send[k](); toast(t('saved')); route(); } }); // a wrong amount is told before anything is saved
    if (installed) { parts(root, v, sub, cards, (k) => save([send[k] ? k : 'venue']), here); return; }
    add(root, Object.values(cards),
      h('sav-card', h('div.stack', title(t('screen'), 2, { subtitle: t('screen_t') }), h('div.row', btn(t(v.screen.on ? 'screen_change' : 'screen_turn_on'), { icon: 'monitor', href: v.base + '/tables/screen' })))),
      h('div.row.end', save(Object.keys(send))));
  } else if (pin) add(root, security());
  if (sub === 'security') setTimeout(() => root.querySelector('#security')?.scrollIntoView({ block: 'start' }), 50); // once the page is there
  add(root, here);
}

const PARTS = { venue: ['store', 'the_venue'], security: ['key', 'security'], bill: ['receipt', 'bill'], slip: ['printer', 'slip'], taxes: ['percent', 'taxes'], looks: ['palette', 'table_colors'], numbers: ['hash', 'numbers'] };
/** Installed: the settings one at a time, from a list. On a wide tablet the list stays beside them. */
function parts(root, v, sub, cards, save, here) {
  const at = v.base + '/settings', on = PARTS[sub] ? sub : 'venue'; // on: the one open beside the list
  const door = (k, ic, label, href, description) => item(label, { href, description, class: k === on ? 'on' : '', prefix: icon(ic) });
  add(root, sub ? h('div.tt.of-part', arrow(at), title(t(PARTS[on][1]), 1)) : null, h('div.tt.of-list', title(t('settings'), 1)),
    h('div.parts' + (sub ? '.open' : ''),
      h('div.stack.part-list', h('sav-list', { appearance: 'card' }, Object.entries(PARTS).map(([k, [ic, name]]) => door(k, ic, t(name), `${at}/${k}`)), door('', 'monitor', t('screen'), v.base + '/tables/screen')), here),
      h('div.stack.part', Object.entries(cards).map(([k, x]) => h('div.stack' + (x.length === 1 ? '.one' : ''), { hidden: k !== on }, x)), h('div.row.end.bar', save(on)))));
}
