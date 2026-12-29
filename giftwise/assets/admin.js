/* Giftwise — admin portal (administrators and the master admin only). Same layout as the FoodTrack portal:
 * sidebar on desktop, top bar and bottom navigation on phones.
 * Only numbers and accounts: the API never gives the portal lists, wishes, claims or chats, apart from the single
 * messages somebody reported. */
(function () {
    'use strict';

    const t = I18N.t;
    const {h, icon, tile, chip, btn, iconBtn, busy, toast, norm} = UI;
    const root = document.getElementById('admin');
    let me = null;
    let config = {googleClientId: ''};
    let counts = {};

    // [route, label, icon]
    const TABS = [
        ['overview', 'Overview', 'dashboard'],
        ['users', 'Users', 'person'],
        ['reports', 'Reports', 'flag'],
    ];
    const OCCASIONS = {
        birthday: 'Birthday', christmas: 'Christmas', wedding: 'Wedding', baby: 'Baby', graduation: 'Graduation',
        anniversary: 'Anniversary', housewarming: 'New home', other: 'Other',
    };

    const tabName = () => {
        const n = (location.hash.replace(/^#\/?/, '') || '').split('/')[0];
        return TABS.some(x => x[0] === n) ? n : TABS[0][0];
    };

    // ================================================================ components

    /** Labelled form field (label above the control). */
    function f(label, control, help) {
        if (!control.id) control.id = 'c' + Math.random().toString(36).slice(2, 9);
        return h('div.f', h('label', {for: control.id}, label), control, help ? h('div.help', help) : null);
    }

    const inp = attrs => h('input.ctl', Object.assign({type: 'text', autocomplete: 'off'}, attrs || {}));

    function sel(options, value, attrs) {
        const s = h('select.ctl', attrs || {});
        for (const o of options) {
            const opt = h('option', {value: String(o.value)}, o.label);
            if (String(o.value) === String(value)) opt.selected = true;
            s.appendChild(opt);
        }
        return s;
    }

    /** Centered modal dialog. Returns { close, body }. */
    function dialog(opts) {
        const body = h('div.dlg-body', opts.body || []);
        const box = h('div.dlg' + (opts.size ? '.' + opts.size : ''), {role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.title},
            h('div.dlg-head', h('h2', opts.title), iconBtn('close', t('Close'), () => close())),
            body,
            opts.actions && opts.actions.length ? h('div.dlg-foot', opts.actions) : null);
        const ovl = h('div.ovl', {
            onmousedown: e => {
                if (e.target === ovl) close();
            }
        }, box);
        document.body.appendChild(ovl);
        document.body.classList.add('no-scroll');
        requestAnimationFrame(() => ovl.classList.add('open'));
        const onKey = e => {
            if (e.key === 'Escape') close();
        };
        document.addEventListener('keydown', onKey);
        let closed = false;

        function close() {
            if (closed) return;
            closed = true;
            document.removeEventListener('keydown', onKey);
            ovl.classList.remove('open');
            setTimeout(() => {
                ovl.remove();
                if (!document.querySelector('.ovl')) document.body.classList.remove('no-scroll');
            }, 180);
            if (opts.onclose) opts.onclose();
        }

        setTimeout(() => {
            const first = box.querySelector('.dlg-body input:not([type=checkbox]):not([readonly]), .dlg-body select');
            if (first) first.focus();
        }, 60);
        return {close, body, box};
    }

    function confirmDlg(title, text, okLabel, danger) {
        return new Promise(resolve => {
            let done = false;
            const d = dialog({
                title, size: 'sm', body: [h('p.text', text)], onclose: () => {
                    if (!done) resolve(false);
                },
                actions: [btn(t('Cancel'), {kind: 'text', onclick: () => d.close()}),
                    btn(okLabel || t('Confirm'), {
                        kind: danger ? 'danger' : 'filled', onclick: () => {
                            done = true;
                            d.close();
                            resolve(true);
                        }
                    })],
            });
        });
    }

    /** Dropdown menu anchored to a button. */
    function menu(anchor, items) {
        document.querySelectorAll('.menu-pop').forEach(m => m.remove());
        const pop = h('div.menu-pop', {role: 'menu'}, items.filter(Boolean).map(it => it === '-' ? h('hr') :
            h('button' + (it.danger ? '.danger' : ''), {
                type: 'button', role: 'menuitem', onclick: () => {
                    pop.remove();
                    it.onclick();
                }
            }, icon(it.icon), it.label)));
        document.body.appendChild(pop);
        const r = anchor.getBoundingClientRect();
        const w = pop.offsetWidth, hgt = pop.offsetHeight;
        pop.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px';
        pop.style.top = (r.bottom + 4 + hgt > innerHeight ? Math.max(8, r.top - hgt - 4) : r.bottom + 4) + 'px';
        setTimeout(() => document.addEventListener('mousedown', function away(e) {
            if (!pop.contains(e.target)) {
                pop.remove();
                document.removeEventListener('mousedown', away);
            }
        }), 0);
    }

    const menuBtn = items => iconBtn('more', t('More actions'), e => menu(e.currentTarget, items));

    /** Sortable data table. cols: [{ key, label, sort?: row => value, num?, cls?, render: row => node }] */
    function dataTable(cols, rows, opts) {
        opts = opts || {};
        const state = opts.state || {key: opts.sortKey || null, dir: opts.sortDir || 1};
        const thead = h('thead'), tbody = h('tbody');
        const rowOf = r => h('tr' + (opts.onrow ? '.click' : ''), {
                onclick: opts.onrow ? e => {
                    if (!e.target.closest('button, a, input')) opts.onrow(r);
                } : null
            },
            cols.map(col => h('td' + (col.num ? '.num' : '') + (col.cls ? '.' + col.cls : ''), col.render(r))));

        function paint() {
            const list = rows.slice();
            const c = cols.find(x => x.key === state.key);
            if (c && c.sort) list.sort((a, b) => {
                const A = c.sort(a), B = c.sort(b);
                return (typeof A === 'string' ? A.localeCompare(B, I18N.locale) : (A > B) - (A < B)) * state.dir;
            });
            UI.clear(thead).appendChild(h('tr', cols.map(col => h('th' + (col.sort ? '.sortable' : '') + (col.num ? '.num' : '') + (col.cls ? '.' + col.cls : ''), {
                onclick: col.sort ? () => {
                    state.dir = state.key === col.key ? -state.dir : 1;
                    state.key = col.key;
                    paint();
                } : null,
                'aria-sort': state.key === col.key ? (state.dir > 0 ? 'ascending' : 'descending') : null,
            }, col.label, col.sort ? h('span.arrow', state.key === col.key ? (state.dir > 0 ? ' ↑' : ' ↓') : '') : null))));
            UI.clear(tbody);
            for (const r of list) tbody.appendChild(rowOf(r));
            if (!list.length) tbody.appendChild(h('tr', h('td', {colspan: cols.length}, h('div.dt-empty', opts.empty || t('Nothing to show')))));
        }

        paint();
        return h('div.table-card', h('div.table-scroll', h('table.dt', thead, tbody)));
    }

    function searchInput(value, placeholder, oninput) {
        const i = inp({type: 'search', value, placeholder});
        i.addEventListener('input', () => oninput(i.value));
        return h('div.search', icon('search'), i);
    }

    function pageHead(title, sub, actions) {
        return h('div.page-head', h('div.titles', h('h1', title), sub ? h('p', sub) : null), actions ? h('div.actions', actions) : null);
    }

    function initials(name) {
        return String(name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    }

    const day = s => s ? UI.fmtDateTime(s).split(' ')[0] : '—';

    // ================================================================ shell

    function adminSkeleton() {
        const row = () => h('div.sk-card', {style: {height: '54px'}},
            h('span.skeleton.sk-tile', {style: {width: '32px', height: '32px'}}),
            h('div.sk-body', h('span.skeleton.sk-title', {style: {width: '35%'}}), h('span.skeleton.sk-line.w-60')),
            h('span.skeleton.sk-chip'));
        return h('div',
            h('div.page-head', h('div.titles', h('span.skeleton', {style: {width: '180px', height: '32px', borderRadius: '8px'}}),
                h('span.skeleton.sk-line.w-40', {style: {marginTop: '8px'}}))),
            h('div.sk-stack', row(), row(), row(), row(), row()));
    }

    function userMenuItems() {
        const cycleTheme = () => setTheme({auto: 'light', light: 'dark', dark: 'auto'}[UI.store.get('theme', 'auto')]);
        return [
            {icon: 'home', label: t('Open the app'), onclick: () => location.href = './'},
            {icon: 'theme', label: t('Theme'), onclick: cycleTheme},
            ...I18N.langs.map(([v, l]) => ({icon: 'globe', label: l + (I18N.lang === v ? ' ✓' : ''), onclick: () => I18N.set(v)})),
            '-',
            {icon: 'logout', label: t('Sign out'), danger: true, onclick: logout},
        ];
    }

    function setTheme(k) {
        UI.store.set('theme', k);
        UI.applyTheme();
        document.querySelectorAll('.sn-theme-tab').forEach(b => {
            const on = b.dataset.themeKey === k;
            b.classList.toggle('active', on);
            b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        toast(t('Theme') + ': ' + t({auto: 'Automatic', light: 'Light', dark: 'Dark'}[k]));
    }

    function shell(content) {
        const tab = tabName();
        const curTheme = UI.store.get('theme', 'auto');
        const langSel = () => sel(I18N.langs.map(([v, l]) => ({value: v, label: l})), I18N.lang, {
            onchange: e => I18N.set(e.target.value),
            'aria-label': t('Language')
        });

        // Desktop sidebar (same style as the app's)
        const side = h('nav.sidenav.adm-side', {'aria-label': t('Admin portal')},
            h('a.sn-brand', {href: '#/' + TABS[0][0]},
                h('img', {src: 'assets/icons/icon-192.png', alt: ''}),
                h('div.sn-brand-titles', h('strong', 'Giftwise'), h('small', t('Admin portal')))),
            h('div.sn-links', TABS.map(([k, label, ic]) => h('a.sn-link' + (k === tab ? '.active' : ''), {
                    href: '#/' + k,
                    title: t(label),
                    'aria-current': k === tab ? 'page' : null
                },
                icon(ic), h('span', t(label)), counts[k] != null ? h('span.sn-badge', String(counts[k])) : null))),
            h('div.grow'),
            h('a.sn-link.sn-admin.sn-app-link', {href: './', title: t('Open the app')}, icon('home'), h('span', t('Go to the app')), icon('right')),
            h('div.sn-theme-tabs', {role: 'tablist', 'aria-label': t('Theme')},
                [['auto', t('Automatic')], ['light', t('Light')], ['dark', t('Dark')]].map(([k, label]) =>
                    h('button.sn-theme-tab' + (curTheme === k ? '.active' : ''), {
                        type: 'button', role: 'tab', 'aria-selected': curTheme === k ? 'true' : 'false',
                        'data-theme-key': k, onclick: () => setTheme(k),
                    }, label))),
            h('div.sn-lang', langSel()),
            h('button.sn-user.adm-user-btn', {
                    type: 'button',
                    title: me.name + ' (' + me.roleLabel + ')',
                    onclick: e => menu(e.currentTarget, userMenuItems()),
                },
                h('span.avatar', initials(me.name)), h('span.grow', h('strong', me.name), h('small', me.roleLabel)), icon('more')));

        // Phones and tablets: top bar
        const topbar = h('header.adm-topbar', h('div.adm-topbar-inner',
            h('a.adm-logo', {href: '#/' + TABS[0][0]},
                h('img', {src: 'assets/icons/icon-192.png', alt: ''}),
                h('span', 'Giftwise', h('small', t('Admin portal')))),
            h('div.adm-tools',
                h('a.adm-app-link', {href: './', title: t('Open the app')}, icon('home'), h('span', t('Go to the app'))),
                langSel(),
                h('button.adm-user', {
                        type: 'button',
                        title: me.name + ' (' + me.roleLabel + ')',
                        onclick: e => menu(e.currentTarget, userMenuItems()),
                    },
                    h('span.avatar', initials(me.name)),
                    h('div.who', h('strong', me.name), h('span', me.roleLabel))))));

        // Phones and tablets: bottom navigation
        const bottomNav = h('nav.adm-bottomnav', {'aria-label': t('Admin portal')},
            TABS.map(([k, label, ic]) => h('a' + (k === tab ? '.active' : ''), {
                    href: '#/' + k,
                    title: t(label),
                    'aria-current': k === tab ? 'page' : null
                },
                h('span.pill', icon(ic)), h('span.lbl', t(label)))));

        root.replaceChildren(h('div.adm', side, topbar, h('main.adm-content', content), bottomNav));
        document.title = t((TABS.find(x => x[0] === tab) || TABS[0])[1]) + ' · Giftwise Admin';
    }

    async function render() {
        shell(adminSkeleton());
        const views = {overview: vOverview, users: vUsers, reports: vReports};
        try {
            shell(await (views[tabName()] || vOverview)());
        } catch (e) {
            if (e.status === 403) return start(); // the role was taken away meanwhile
            shell(h('div.err-box', icon('error'), h('span', e.message)));
        }
    }

    // ================================================================ overview

    async function vOverview() {
        const d = await Api.get('admin.overview');
        const s = d.stats;
        counts.users = s.users;
        counts.reports = s.reportsOpen || null;
        const kpi = (ic, n, l, sub) => h('div.kpi', tile('icon', ic), h('div', h('div.n', String(n)), h('div.l', l), sub ? h('div.s', sub) : null));
        const bars = rows => {
            const max = Math.max(1, ...rows.map(r => Number(r.n)));
            return rows.some(r => r.n) ? h('div.bars', rows.map(r => h('div.bar', h('span', r.name), h('strong', String(r.n)),
                h('div.track', h('i', {style: {width: (100 * r.n / max) + '%'}}))))) : h('p.muted', t('No data yet.'));
        };
        const month = m => {
            const [y, mo] = m.split('-').map(Number);
            return new Date(Date.UTC(y, mo - 1, 1)).toLocaleDateString(I18N.locale, {month: 'short', year: 'numeric', timeZone: 'UTC'});
        };
        return h('div',
            pageHead(t('Overview'), t('Aggregated numbers only: the portal never shows lists, wishes, gift plans or chats, apart from the messages somebody reported.')),
            h('div.kpis',
                kpi('person', s.users, t('Registered users'), t('+{n} in the last 7 days', {n: s.usersNew7}) + ' · ' + t('+{n} in 30 days', {n: s.usersNew30})),
                kpi('timer', s.usersActive30, t('Active users (30 days)')),
                kpi('shield', s.admins, t('Administrators'), t('including the master admin')),
                kpi('warning', s.unverified, t('Email not confirmed'), s.disabled ? t('Disabled: {n}', {n: s.disabled}) : null),
                kpi('list', s.lists, t('Wish lists'), t('{n} with an upcoming date', {n: s.listsUpcoming}) + ' · ' + t('{n} archived', {n: s.listsArchived})),
                kpi('gift', s.items, t('Wishes')),
                kpi('group', s.follows, t('Follows'), s.followsPending ? t('{n} waiting for approval', {n: s.followsPending}) : null),
                kpi('check', s.claims, t('Gift plans'), t('{n} “I’ll get this”', {n: s.claimsTaken})),
                kpi('chat', s.comments, t('Chat messages')),
                kpi('flag', s.reportsOpen, t('Reports to read'))),
            h('div.panels',
                h('div.panel', h('h3', t('New accounts per month')), bars(d.signups.map(r => ({name: month(r.month), n: r.n})))),
                h('div.panel', h('h3', t('Lists by occasion')), bars(d.occasions.map(r => ({name: t(OCCASIONS[r.occasion] || 'Other'), n: r.n}))))));
    }

    // ================================================================ users

    // How an account was opened and from where it is used (ident_info() in ../identity/identity.php)
    const METHODS = {email: 'Email', google: 'Google', savaccount: 'SavAccount'};
    const viaName = v => (v === 'app' ? 'App' : t('Website'));
    const openedBy = i => [i.via && viaName(i.via), i.method && (METHODS[i.method] || t('by an administrator')) + (i.guessed ? ' (' + t('deduced') + ')' : '')].filter(Boolean).join(' · ') || '—';
    const usedOn = i => ['app', 'web'].filter(v => i[v]).map(viaName).join(' + ') || '—';
    const langsOf = i => (i.langs || []).map(l => l.toUpperCase()).join(', ');

    const userState = {q: '', role: '', sort: {key: 'role', dir: -1}};

    async function vUsers() {
        const d = await Api.get('admin.users');
        counts.users = d.users.length;
        const roleChip = u => u.role >= 10 ? chip(t('Master admin'), 'warn', 'shield') : u.role >= 9 ? chip(t('Administrator'), 'ok', 'shield') : chip(t('User'), 'neutral');
        const table = h('div');

        function paint() {
            const n = norm(userState.q);
            const rows = d.users.filter(u => (!n || norm(u.name + ' ' + u.email + ' ' + (u.username || '')).includes(n))
                && (!userState.role || (userState.role === 'disabled' ? u.status === 'disabled' : userState.role === 'unverified' ? !u.verified : userState.role === '9' ? u.role >= 9 : u.role < 9)));
            table.replaceChildren(dataTable([
                {
                    key: 'name', label: t('User'), sort: u => u.name,
                    render: u => h('div.person', h('span.avatar', initials(u.name)), h('div',
                        h('div.title', u.name + (u.isMe ? ' (' + t('you') + ')' : '')),
                        h('div.sub', (u.username ? '@' + u.username + ' · ' : '') + u.email)))
                },
                {key: 'role', label: t('Role'), sort: u => u.role, render: roleChip},
                {
                    key: 'status', label: t('Status'), sort: u => u.status + (u.verified ? '1' : '0'),
                    render: u => [u.status === 'active' ? chip(t('Active'), 'ok') : chip(t('Disabled'), 'danger'),
                        !u.verified ? h('div.sub', t('email not confirmed')) : null,
                        u.mustChangePassword ? h('div.sub', t('must change password')) : null]
                },
                {
                    key: 'login', label: t('Sign-in'),
                    render: u => h('span.flag', h('span' + (u.hasPassword ? '.on' : ''), t('Password')), h('span' + (u.google ? '.on' : ''), 'Google'), h('span' + (u.savaccount ? '.on' : ''), 'SavAccount'))
                },
                {key: 'created', label: t('Registered'), sort: u => u.createdAt || '', render: u => [day(u.createdAt), h('div.sub', openedBy(u.info))]},
                {key: 'used', label: t('Used on'), sort: u => usedOn(u.info), render: u => [usedOn(u.info), langsOf(u.info) ? h('div.sub', langsOf(u.info)) : null]},
                {key: 'lists', label: t('Lists'), num: true, sort: u => u.lists, render: u => String(u.lists)},
                {key: 'items', label: t('Wishes'), num: true, sort: u => u.items, render: u => String(u.items)},
                {key: 'followers', label: t('Followers'), num: true, sort: u => u.followers, render: u => String(u.followers)},
                {key: 'following', label: t('Following'), num: true, sort: u => u.following, render: u => String(u.following)},
                {key: 'seen', label: t('Last seen'), sort: u => u.lastSeenAt || u.lastLoginAt || '', render: u => UI.fmtDateTime(u.lastSeenAt || u.lastLoginAt)},
                {key: 'menu', label: '', cls: 'actions', render: u => userMenu(u)},
            ], rows, {
                state: userState.sort, onrow: u => {
                    if (u.canManage) editUser(u);
                }
            }));
        }

        paint();
        return h('div',
            pageHead(t('Users'), me.isMaster
                ? t('You are the master admin: you manage users and administrators and can hand over the master role (there is always exactly one).')
                : t('As an administrator you manage users. Only the master admin can appoint, edit or remove administrators.')),
            h('div.toolbar', searchInput(userState.q, t('Search name, username or email'), v => {
                    userState.q = v;
                    paint();
                }),
                sel([{value: '', label: t('All accounts')}, {value: '1', label: t('Users')}, {value: '9', label: t('Administrators')},
                    {value: 'unverified', label: t('Email not confirmed')}, {value: 'disabled', label: t('Disabled')}], userState.role, {
                    onchange: e => {
                        userState.role = e.target.value;
                        paint();
                    },
                    'aria-label': t('Filter')
                }),
                h('span.meta', t('{n} users', {n: d.users.length}))),
            table);
    }

    function userMenu(u) {
        const act = (route, done) => async () => {
            try {
                await Api.post(route, {id: u.id});
                toast(done);
                render();
            } catch (e) {
                toast(e.message, 'error');
            }
        };
        const items = [
            u.canManage ? {icon: 'edit', label: t('Edit'), onclick: () => editUser(u)} : null,
            u.canManage ? {
                icon: 'lock', label: t('Reset password'), onclick: async () => {
                    if (!await confirmDlg(t('Reset the password?'), t('{name} will be signed out of every device and will have to sign in with a temporary password, then choose a new one.', {name: u.name}), t('Reset'))) return;
                    try {
                        const d = await Api.post('admin.user.reset_password', {id: u.id});
                        showPassword(d.password, u.name);
                        render();
                    } catch (e) {
                        toast(e.message, 'error');
                    }
                }
            } : null,
            u.canManage ? {
                icon: 'logout', label: t('Sign out of all devices'), onclick: async () => {
                    if (await confirmDlg(t('Sign out of all devices?'), t('{name} will have to sign in again on every device.', {name: u.name}), t('Sign out'))) act('admin.user.signout', t('Signed out of all devices'))();
                }
            } : null,
            me.isMaster && u.status === 'active' && !u.isMe ? {icon: 'shield', label: t('Make master admin'), onclick: () => transferMaster(u)} : null,
            u.canManage ? '-' : null,
            u.canManage ? {
                icon: 'delete', label: t('Delete account'), danger: true, onclick: async () => {
                    if (await confirmDlg(t('Delete the account?'), t('The account of {name} ({email}) will be deleted permanently, with all their lists and wishes, the people they follow and their messages. It cannot be undone.', {
                        name: u.name,
                        email: u.email
                    }), t('Delete'), true)) act('admin.user.delete', t('Account deleted'))();
                }
            } : null,
        ].filter(Boolean);
        if (!items.length) return h('span.muted.small', u.isMe ? t('you') : '—');
        return menuBtn(items);
    }

    // ================================================================ reports (../lib/safety.php)

    const REASONS = {
        abuse: 'Insults or offensive messages', threat: 'Threats or hate', name: 'Offensive name', spam: 'Spam or advertising', other: 'Something else',
    };
    const REPORT_CHIP = {
        open: ['To read', 'warn'], dismissed: ['Nothing to do', 'neutral'], removed: ['Message deleted', 'ok'], disabled: ['Account disabled', 'danger'],
    };

    async function vReports() {
        const d = await Api.get('admin.reports');
        counts.reports = d.open || null;
        const close = async (r, status) => {
            try {
                await Api.post('admin.report.close', {id: r.id, status});
                toast(t('Report closed'));
            } catch (e) {
                toast(e.message, 'error');
            }
            render();
        };
        return h('div',
            pageHead(t('Reports'), t('People and messages reported by the users. The person reported is not told. Closed reports are deleted after a year.')),
            d.reports.length ? h('div.reports', d.reports.map(r => h('article.panel.report' + (r.status === 'open' ? '.open' : ''),
                h('header', h('span.avatar', initials(r.about.name)), h('div.grow',
                        h('div.title', r.about.name),
                        h('div.sub', [r.about.username && '@' + r.about.username, r.about.gone && t('the account no longer exists'), r.about.nameNow && t('now called {name}', {name: r.about.nameNow})].filter(Boolean).join(' · '))),
                    chip(t(REPORT_CHIP[r.status][0]), REPORT_CHIP[r.status][1])),
                h('p.why', t(REASONS[r.reason] || 'Something else')),
                r.comment ? h('div', h('div.label', t('Message')), h('blockquote', r.comment)) : null,
                r.note ? h('div', h('div.label', t('Note')), h('p.note', r.note)) : null,
                h('p.sub', t('Reported by {name}', {name: r.by ? r.by.name + (r.by.username ? ' (@' + r.by.username + ')' : '') : t('someone who left Giftwise')}) + ' · ' + UI.fmtDateTime(r.createdAt)
                    + (r.others ? ' · ' + (r.others === 1 ? t('1 other report about this person') : t('{n} other reports about this person', {n: r.others})) : '')),
                r.status === 'open' ? h('footer',
                    btn(t('Nothing to do'), {kind: 'text', onclick: () => close(r, 'dismissed')}),
                    r.commentThere ? btn(t('Delete message'), {
                        kind: 'tonal', icon: 'delete', onclick: async () => {
                            if (await confirmDlg(t('Delete the message?'), t('Nobody will read it any more in the chat. A copy stays in this report.'), t('Delete'), true)) close(r, 'removed');
                        }
                    }) : null,
                    r.canDisable ? btn(t('Disable account'), {
                        kind: 'danger', icon: 'block', onclick: async () => {
                            if (await confirmDlg(t('Disable the account?'), t('{name} will be signed out of every device and can no longer sign in. You can enable the account again from Users.', {name: r.about.name}), t('Disable account'), true)) close(r, 'disabled');
                        }
                    }) : null) : null))) : h('div.panel', h('p.muted', t('No reports.'))));
    }

    function showPassword(pw, who) {
        const d = dialog({
            title: t('Temporary password'), size: 'sm',
            body: [h('p.text', t('Give {name} this temporary password: they will have to choose a new one at the next sign-in. It will not be shown again.', {name: who})),
                h('div.code-box', {style: {fontSize: '1.2rem', letterSpacing: '.08em'}}, pw)],
            actions: [btn(t('Copy'), {
                kind: 'text', icon: 'copy',
                onclick: () => navigator.clipboard.writeText(pw).then(() => toast(t('Copied'))).catch(() => {
                })
            }), btn(t('Done'), {onclick: () => d.close()})],
        });
    }

    function editUser(u) {
        const name = inp({value: u.name, maxlength: 80});
        const email = inp({type: 'email', value: u.email, readonly: true, disabled: true, title: t('The email can’t be changed.')}); // it identifies the account
        const status = sel([{value: 'active', label: t('Active')}, {value: 'disabled', label: t('Disabled (cannot sign in)')}], u.status);
        const role = sel([{value: 1, label: t('User')}, {value: 9, label: t('Administrator')}], u.role);
        const save = btn(t('Save'), {
            icon: 'save', onclick: async () => {
                try {
                    await busy(save, () => Api.post('admin.user.update', {id: u.id, name: name.value, status: status.value, role: Number(role.value)}));
                } catch (e) {
                    return toast(e.message, 'error');
                }
                dlg.close();
                toast(t('User updated'));
                render();
            }
        });
        const dlg = dialog({
            title: t('Edit user'),
            body: [f(t('Name'), name), f(t('Email'), email),
                h('div.f-row', f(t('Status'), status, t('A disabled account is signed out and cannot sign in; its lists stay but nobody sees them.')),
                    me.isMaster ? f(t('Role'), role, t('Administrators open this portal and manage the users.')) : null)],
            actions: [btn(t('Cancel'), {kind: 'text', onclick: () => dlg.close()}), save],
        });
    }

    function transferMaster(u) {
        const pw = inp({type: 'password', autocomplete: 'current-password'});
        const ok = btn(t('Hand over the role'), {
            kind: 'danger', icon: 'shield', onclick: async () => {
                try {
                    await busy(ok, () => Api.post('admin.user.transfer_master', {id: u.id, password: pw.value}));
                } catch (e) {
                    return toast(e.message, 'error');
                }
                dlg.close();
                toast(t('{name} is the new master admin', {name: u.name}));
                me = (await Api.get('auth.me')).user;
                render();
            }
        });
        const dlg = dialog({
            title: t('Hand over the master admin role?'), size: 'sm',
            body: [h('p.text', t('{name} will become the only master admin and you will become an administrator. You cannot undo this by yourself.', {name: u.name})), f(t('Your password'), pw)],
            actions: [btn(t('Cancel'), {kind: 'text', onclick: () => dlg.close()}), ok],
        });
    }

    // ================================================================ sign-in

    async function logout() {
        try {
            await Api.post('auth.logout', {});
        } catch (e) { /* already signed out */
        }
        me = null;
        loginForm();
    }

    function loginCard(...children) {
        root.replaceChildren(h('div.adm-login', h('div.card-l',
            h('div.logo', h('img', {src: 'assets/icons/icon-192.png', alt: ''}), 'Giftwise'), ...children)));
    }

    function loginForm(msg) {
        const email = inp({type: 'email', autocomplete: 'email'});
        const pw = inp({type: 'password', autocomplete: 'current-password'});
        const err = h('div.err-box', {hidden: !msg}, icon('error'), h('span', msg || ''));
        const showErr = m => {
            err.lastChild.textContent = m;
            err.hidden = false;
        };
        const sub = btn(t('Sign in'), {type: 'submit', cls: 'btn-block'});
        const gslot = h('div.google-slot');
        const sav = window.Identity ? Identity.button(config.savAccount) : null;
        loginCard(h('p.lead', t('Admin portal')),
            config.googleClientId ? gslot : null, sav,
            config.googleClientId || sav ? h('div.divider-text', t('or with your email')) : null,
            h('form', {
                onsubmit: async e => {
                    e.preventDefault();
                    err.hidden = true;
                    try {
                        await busy(sub, () => Api.post('auth.login', {email: email.value, password: pw.value}, {silentAuth: true}));
                        start();
                    } catch (ex) {
                        showErr(ex.message);
                    }
                }
            }, f(t('Email'), email), f(t('Password'), pw), err, h('div.spacer'), sub),
            h('p.center', h('a', {href: './'}, t('Back to the app'))));
        if (config.googleClientId) UI.googleButton(gslot, config.googleClientId, async credential => {
            try {
                await Api.post('auth.google', {credential}, {silentAuth: true});
                start();
            } catch (e) {
                if (window.Identity && Identity.handle(e)) return;
                showErr(e.code === 'needs_signup' ? t('No Giftwise account uses this Google account.') : e.message);
            }
        }, 'signin_with');
    }

    async function start() {
        UI.applyTheme();
        try {
            const [d, cfg] = await Promise.all([Api.get('auth.me', {silentAuth: true}), Api.get('auth.config', {silentAuth: true}).catch(() => null)]);
            me = d.user;
            if (cfg) config = cfg;
        } catch (e) {
            root.replaceChildren(h('div.adm-login', h('div.err-box', icon('error'), h('span', e.message))));
            return;
        }
        if (!me) return loginForm();
        if (me.mustVerify) return loginForm(t('Confirm your email from the app first.'));
        if (me.mustChangePassword) return loginForm(t('First change your temporary password from the app.'));
        if (!me.isAdmin) {
            return loginCard(h('p.lead', t('The portal is reserved to Giftwise administrators.')),
                h('a.btn.btn-filled', {href: './'}, t('Back to the app')),
                h('p.center', btn(t('Sign in with another account'), {kind: 'text', onclick: logout})));
        }
        render();
    }

    // SavAccount and the joining of accounts (../identity/): only existing accounts sign in here, new ones are created in the app
    if (window.Identity) Identity.setup({
        name: 'Giftwise',
        lang: () => I18N.lang,
        accent: 'var(--primary)',
        onAccent: 'var(--on-primary)',
        page: 'admin',
        signup: false,
        google: (slot, cb) => config.googleClientId && UI.googleButton(slot, config.googleClientId, cb, 'continue_with'),
    });

    Api.onUnauthenticated(() => loginForm(t('Session expired: sign in again.')));
    window.addEventListener('hashchange', render);
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', UI.applyTheme);
    start();
})();
