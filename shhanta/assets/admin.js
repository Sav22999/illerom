/** The master administrator: every account and every group. Never who gives to whom: the API does not send it. */
import { h, put, btn, ask, toast, empty, go, face, day, people, field, loading, fail, title, item, badge, INSTALLED } from './ui.js';
import { t } from './i18n.js';
import { S, api } from './store.js';
import { route } from './app.js';
import { state, facts } from './groups.js';

export async function area(root, tab = 'users', id = '') {
  tab = tab === 'groups' ? 'groups' : 'users';
  document.title = t('admin') + ' · Shhanta';
  if (id) return tab === 'groups' ? oneGroup(root, id) : oneUser(root, id);
  root.bar = { section: '#/admin', title: t('admin') };
  const o = await api('admin.overview');
  const stat = (label, value, icon) => h('sav-stat', { label, value, icon });
  const list = h('div.stack');
  const find = h('sav-search', { placeholder: t(tab === 'users' ? 'ad_find_user' : 'ad_find_group'), live: true, 'no-filter': true });
  let turn = 0;
  const load = async (page = 1) => {
    const mine = ++turn;
    const d = await api('admin.' + tab, null, { q: String(find.value || '').trim(), page });
    if (mine !== turn) return;
    const rows = tab === 'users' ? d.users.map(userRow) : d.groups.map(groupRow);
    const pager = d.pages > 1 ? h('sav-pagination', { page: d.page, pages: d.pages, align: 'center' }) : null;
    pager?.addEventListener('change', (e) => load(e.detail.page).catch(fail));
    put(list, rows.length ? h('sav-list', { appearance: 'card' }, rows) : empty('search', t('ad_none'), ''), pager);
  };
  find.addEventListener('sav-search', () => load().catch(fail));
  put(list, loading());
  const pane = (name, label, icon) => h('sav-tab', { name, label, icon, active: tab === name }, tab === name ? h('div.stack.pane', find, list) : null);
  const tabs = h('sav-tabs', { label: t('admin') }, pane('users', t('ad_users'), 'user'), pane('groups', t('ad_groups'), 'users'));
  tabs.addEventListener('sav-tab-show', (e) => { if (e.detail.name !== tab) go('#/admin/' + e.detail.name, { replace: true }); });
  put(root, INSTALLED ? null : title(t('admin'), 1, { subtitle: t('ad_secret') }),
    h('sav-grid.stats', { columns: 4 }, stat(t('ad_users'), o.users, 'user'), stat(t('ad_blocked_n'), o.disabled, 'lock'), stat(t('ad_groups'), o.groups, 'users'), stat(t('ad_drawn'), o.drawn, 'gift')),
    o.mailWaiting ? h('sav-alert', { variant: 'warning' }, t('ad_mail', { n: o.mailWaiting })) : null, tabs);
  await load();
}

const nameOf = (u) => u.name || t('ad_noname');
const tags = (u) => [u.master ? badge(t('ad_admin'), 'primary') : null, u.status === 'disabled' ? badge(t('ad_blocked'), 'danger') : null].filter(Boolean);
const userRow = (u) => item(nameOf(u), { href: '#/admin/users/' + u.id, prefix: face(u.name || u.email), suffix: tags(u), description: `${u.email} · ${u.groups === 1 ? t('ad_in_group') : t('ad_in_groups', { n: u.groups })}` });
const groupRow = (g) => item(g.name, { href: '#/admin/groups/' + g.id, suffix: state(g), description: `${g.owner || t('gone')} · ${people(g.count)} · ${day(g.created)}` });
const crumbs = (tab, here) => (INSTALLED ? null : h('sav-breadcrumb', h('sav-breadcrumb-item', { href: '#/admin/' + tab }, t(tab === 'users' ? 'ad_users' : 'ad_groups')), h('sav-breadcrumb-item', { current: true }, here)));

async function oneUser(root, id) {
  const { user: u, groups } = await api('admin.user', null, { id });
  const name = field(t('username'), u.name || '', { maxlength: 24, autocapitalize: 'none', spellcheck: 'false' });
  const reason = () => h('sav-textarea', { label: t('ad_reason'), maxlength: 300, rows: 2 });
  const block = () => { const why = reason(); ask(t('ad_block_q', { name: nameOf(u) }), t('ad_block_text'), t('ad_block'), async () => { await api('admin.user.save', { id: u.id, status: 'disabled', reason: why.value }); route(); }, { danger: true, body: why }); };
  const unblock = () => ask(t('ad_unblock_q', { name: nameOf(u) }), t('ad_unblock_text'), t('ad_unblock'), async () => { await api('admin.user.save', { id: u.id, status: 'active' }); route(); });
  const remove = () => { const why = reason(); ask(t('ad_delete_q', { name: nameOf(u) }), t('ad_delete_text'), t('ad_delete'), async () => { await api('admin.user.delete', { id: u.id, reason: why.value }); toast(t('ad_deleted')); go('#/admin/users'); }, { danger: true, body: why }); };
  root.bar = { section: '#/admin', title: nameOf(u), back: true };
  put(root, crumbs('users', nameOf(u)), h('div.row.wrap', face(u.name || u.email, 48), INSTALLED ? h('span', { 'data-select': true }, u.email) : title(nameOf(u), 1, { subtitle: u.email }), tags(u)),
    h('div.cols',
      h('div.stack.big', h('sav-card', h('div.stack', title(t('profile')), name, h('p.muted.small', t('ad_signup'), ' ', day(u.created), ' · ', t('ad_last'), ' ', day(u.lastLogin), u.savLinked ? ' · SavAccount' : ''),
        h('div.row.wrap', btn(t('save'), { variant: 'primary', appearance: 'solid', onclick: async () => { await api('admin.user.save', { id: u.id, name: name.value }); if (u.id === S.user.id) S.user.name = name.value; toast(t('saved')); route(); } }),
          u.master ? null : [u.status === 'active' ? btn(t('ad_block'), { icon: 'lock', onclick: () => { block(); } }) : btn(t('ad_unblock'), { icon: 'unlock', onclick: () => { unblock(); } }), btn(t('ad_delete'), { icon: 'trash', variant: 'danger', onclick: () => { remove(); } })])))),
      h('sav-card', title(t('ad_groups')), groups.length ? h('sav-list', groups.map(groupRow)) : h('p.muted', t('no_groups')))));
}

async function oneGroup(root, id) {
  const { group: g } = await api('admin.group', null, { id });
  const remove = () => ask(t('delete_group_q'), t(g.drawnAt ? 'delete_group_drawn' : 'delete_group_text'), t('delete_group'), async () => { await api('admin.group.delete', { id: g.id }); toast(t('group_deleted')); go('#/admin/groups'); }, { danger: true });
  root.bar = { section: '#/admin', title: g.name, back: true };
  put(root, crumbs('groups', g.name), h('div.page-head', INSTALLED ? null : h('div.row.wrap', title(g.name, 1), state(g)), btn(t('delete_group'), { icon: 'trash', size: 'sm', variant: 'danger', onclick: () => { remove(); } })),
    facts(g), h('sav-card', title(t('people')), g.people.length ? h('sav-list', g.people.map((p) => item(p.name, { href: '#/admin/users/' + p.id, prefix: face(p.name), description: p.owner ? t('organiser') : null }))) : h('p.muted', t('nobody'))),
    h('p.muted.small', t('ad_secret')));
}
