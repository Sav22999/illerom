/** The master administrator: the requests to open a venue, every account, every venue. */
import { h, put, btn, ask, dialog, toast, empty, go, face, day, field, loading, fail, title, item, badge, tile, kind, role, KINDS } from './ui.js';
import { t } from './i18n.js';
import { S, api, take } from './store.js';
import { shell, route } from './app.js';

const TABS = { requests: 'inbox', users: 'user', venues: 'store' };

export async function area(root, tab, id) {
  tab = TABS[tab] ? tab : 'requests';
  document.title = t('admin') + ' · OpenBistro';
  if (tab === 'users' && id) return oneUser(root, id);
  const o = await api('admin.overview');
  if (S.waiting !== o.waiting) { S.waiting = o.waiting; shell(); }
  const list = h('div.stack', loading());
  const find = tab === 'requests' ? null : h('sav-search', { label: t('ad_find_' + tab), live: true, 'no-filter': true });
  const rows = { requests: requestRow, users: userRow, venues: venueRow }[tab];
  let turn = 0;
  const load = async (page = 1) => {
    const mine = ++turn;
    const d = await api('admin.' + tab, null, { q: String(find?.value || '').trim(), page });
    if (mine !== turn) return;
    const pager = d.pages > 1 ? h('sav-pagination', { page: d.page, pages: d.pages, align: 'center' }) : null;
    pager?.addEventListener('change', (e) => load(e.detail.page).catch(fail));
    put(list, d[tab].length ? h('sav-list', { appearance: 'card' }, d[tab].map(rows)) : h('sav-card', empty(tab === 'requests' ? 'inbox' : 'search', t(tab === 'requests' ? 'ad_no_requests' : 'ad_none'), '')), pager);
  };
  find?.addEventListener('sav-search', () => load().catch(fail));
  const tabs = h('sav-tabs.views', { appearance: 'segmented' }, Object.entries(TABS).map(([name, icon]) => h('sav-tab', { name, icon, label: t('ad_' + name) + (name === 'requests' && o.waiting ? ` (${o.waiting})` : ''), active: tab === name }, tab === name ? h('div.stack.pane', find, list) : null)));
  tabs.addEventListener('sav-tab-show', (e) => { if (e.detail.name !== tab) go('#/admin/' + e.detail.name); });
  const stat = (label, value, icon, caption) => h('sav-stat', { label, value, icon, caption });
  put(root, title(t('admin'), 1),
    h('sav-grid.stats', { columns: 4 }, stat(t('ad_users'), o.users, 'user', t('ad_enabled_n', { n: o.enabled })), stat(t('ad_venues'), o.venues, 'store', o.suspended ? t('ad_suspended_n', { n: o.suspended }) : null), stat(t('staff'), o.staff, 'users'), stat(t('devices'), o.devices, 'tablet')),
    o.mailWaiting ? h('sav-alert', { variant: 'warning' }, t('ad_mail', { n: o.mailWaiting })) : null, tabs);
  await load();
}

// ------------------------------------------------------------------ requests

const STATUS = { pending: 'warning', approved: 'success', rejected: 'neutral' };
const requestRow = (r) => item(r.venue, { button: true, prefix: tile(KINDS[r.kind], r.status === 'pending' ? 1 : 4), suffix: badge(t('req_' + r.status + (r.status === 'rejected' ? '_s' : '')), STATUS[r.status]), description: [r.name || r.email, kind(r.kind), r.city, day(r.created)].filter(Boolean).join(' · '), onclick: () => decide(r) });

function decide(r) {
  const note = h('sav-textarea', { label: t('ad_note'), maxlength: 300, rows: 2 });
  const run = (status) => async () => { await api('admin.request.decide', { id: r.id, status, note: note.value }); toast(t('ad_answered')); route(); };
  dialog({
    title: r.venue, body: h('div.stack', h('p', h('strong', r.name || ''), h('br'), r.email), h('p.muted', [kind(r.kind), r.city, day(r.created)].filter(Boolean).join(' · ')), r.message ? h('blockquote', r.message) : null, r.status === 'pending' ? note : h('p', badge(t('req_' + r.status + (r.status === 'rejected' ? '_s' : '')), STATUS[r.status]), ' ', day(r.decided))),
    actions: r.status === 'pending' ? [{ label: t('ad_reject'), danger: true, run: run('rejected') }, { label: t('ad_approve'), primary: true, run: run('approved') }] : [{ label: t('close') }],
  });
}

// ------------------------------------------------------------------ accounts

const nameOf = (u) => u.name || t('ad_noname');
const tags = (u) => [u.master ? badge(t('ad_admin'), 'primary') : u.canCreate ? badge(t('ad_enabled'), 'success') : null, u.status === 'disabled' ? badge(t('ad_blocked'), 'danger') : null].filter(Boolean);
const userRow = (u) => item(nameOf(u), { href: '#/admin/users/' + u.id, prefix: face(u.name || u.email, 40), suffix: tags(u), description: `${u.email} · ${t('ad_in_venues', { n: u.venues })}` });

async function oneUser(root, id) {
  const { user: u, venues, onlyOwnerOf } = await api('admin.user', null, { id });
  const reason = () => h('sav-textarea', { label: t('ad_reason'), maxlength: 300, rows: 2 });
  const save = (o) => api('admin.user.save', { id: u.id, ...o });
  const block = () => { const why = reason(); ask(t('ad_block_q', { name: nameOf(u) }), t('ad_block_text'), t('ad_block'), async () => { await save({ status: 'disabled', reason: why.value }); route(); }, { danger: true, body: why }); };
  const unblock = () => ask(t('ad_unblock_q', { name: nameOf(u) }), t('ad_unblock_text'), t('ad_unblock'), async () => { await save({ status: 'active' }); route(); });
  const remove = () => {
    if (onlyOwnerOf.length) { dialog({ title: t('ad_delete'), body: h('div.stack', h('p', t('ad_only_owner')), h('ul', onlyOwnerOf.map((v) => h('li', h('strong', v))))), actions: [{ label: t('close') }] }); return; }
    const why = reason();
    ask(t('ad_delete_q', { name: nameOf(u) }), t('ad_delete_text'), t('ad_delete'), async () => { await api('admin.user.delete', { id: u.id, reason: why.value }); toast(t('ad_deleted')); go('#/admin/users'); }, { danger: true, body: why });
  };
  const may = h('sav-switch', { checked: u.canCreate, help: t('ad_may_open_help') }, t('ad_may_open'));
  may.addEventListener('change', async () => { try { await save({ canCreate: may.checked }); toast(t('saved')); } catch (e) { may.checked = !may.checked; fail(e); } });
  const keys = h('sav-switch', { checked: u.canApi, help: t('ad_may_api_help') }, t('ad_may_api'));
  keys.addEventListener('change', async () => { try { await save({ canApi: keys.checked }); toast(t('saved')); } catch (e) { keys.checked = !keys.checked; fail(e); } });
  put(root, h('sav-breadcrumb', h('sav-breadcrumb-item', { href: '#/admin/users' }, t('ad_users')), h('sav-breadcrumb-item', { current: true }, nameOf(u))),
    h('div.row.wrap', face(u.name || u.email, 56), title(nameOf(u), 1, { subtitle: u.email }), tags(u)),
    h('sav-card', h('div.stack', title(t('profile')), h('p.muted.small', t('member_since'), ' ', day(u.created), ' · ', t('ad_last'), ' ', day(u.lastLogin), u.googleLinked ? ' · Google' : '', u.savLinked ? ' · SavAccount' : ''), u.master ? null : [may, keys],
      u.master ? h('p.muted', t('ad_master_text')) : h('div.row.wrap', u.status === 'active' ? btn(t('ad_block'), { icon: 'lock', onclick: () => { block(); } }) : btn(t('ad_unblock'), { icon: 'unlock', onclick: () => { unblock(); } }), btn(t('ad_delete'), { icon: 'trash', variant: 'danger', onclick: () => { remove(); } })))),
    h('sav-card', h('div.stack', title(t('ad_venues')), venues.length ? h('sav-list', venues.map((v) => item(v.name, { prefix: tile(KINDS[v.kind], 3), suffix: badge(role(v.role)), description: [kind(v.kind), v.city].filter(Boolean).join(' · ') }))) : h('p.muted', t('ad_no_venues')))));
}

// ------------------------------------------------------------------ venues

const venueRow = (v) => item(v.name, { button: true, prefix: tile(KINDS[v.kind], 3), suffix: v.status === 'suspended' ? badge(t('suspended'), 'danger') : null, description: [v.city, v.owners, t('n_staff', { n: v.staff }), day(v.created)].filter(Boolean).join(' · '), onclick: () => oneVenue(v) });

function oneVenue(v) {
  const on = v.status === 'active';
  const remove = () => {
    const name = field(t('type_name', { name: v.name }), '', { autocomplete: 'off' });
    ask(t('delete_venue_q'), t('delete_venue_text'), t('delete_venue'), async () => { await api('admin.venue.delete', { id: v.id, name: name.value }); take(await api('auth.me')); toast(t('venue_deleted')); route(); }, { danger: true, body: name });
  };
  const box = dialog({
    title: v.name, body: h('div.stack', h('p', [kind(v.kind), v.city].filter(Boolean).join(' · '), h('br'), t('role_owner'), ': ', v.owners || '—'), h('p.muted', t(on ? 'ad_suspend_text' : 'ad_resume_text')),
      h('div.row', btn(t('delete_venue'), { icon: 'trash', variant: 'danger', appearance: 'ghost', onclick: () => { box.hide(); remove(); } }))),
    actions: [{ label: t('cancel') }, { label: t(on ? 'ad_suspend' : 'ad_resume'), danger: on, primary: !on, run: async () => { await api('admin.venue.save', { id: v.id, status: on ? 'suspended' : 'active' }); take(await api('auth.me')); route(); } }],
  });
}
