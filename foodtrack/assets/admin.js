/* FoodTrack — admin portal (administrators and master admin only). Desktop layout. */
(function () {
    'use strict';

    const t = I18N.t;
    const {h, icon, tile, chip, btn, iconBtn, busy, toast, norm} = UI;
    const root = document.getElementById('admin');
    let me = null;
    let config = {googleClientId: ''};
    let counts = {};

    // [route, label, icon, minimum role] — content moderators (5) only see recipes and products
    const ALL_TABS = [
        ['overview', 'Overview', 'dashboard', 9],
        ['recipes', 'Recipes', 'restaurant', 5],
        ['products', 'Products', 'spaces', 5],
        ['categories', 'Categories', 'category', 9],
        ['users', 'Users', 'person', 9],
        ['households', 'Households', 'home', 9],
    ];
    let TABS = ALL_TABS;
    const canDelete = () => me && me.isAdmin;
    const DIFFICULTY = {facile: 'Easy', media: 'Medium', difficile: 'Hard'};
    const LANG_NAMES = {it: 'Italiano', en: 'English'};
    const CONTENT_BASE = 'it';                  // language of the main content columns
    const CONTENT_LANGS = ['it', 'en'];

    const tabName = () => {
        const n = (location.hash.replace(/^#\/?/, '') || '').split('/')[0];
        return TABS.some(x => x[0] === n) ? n : TABS[0][0];
    };

    // ================================================================ components

    /** Labelled form field (desktop: label above the control). */
    function f(label, control, help) {
        if (!control.id) control.id = 'c' + Math.random().toString(36).slice(2, 9);
        return h('div.f', h('label', {for: control.id}, label), control, help ? h('div.help', help) : null);
    }

    const ctl = (tag, attrs) => h(tag + '.ctl', attrs || {});
    const inp = attrs => ctl('input', Object.assign({type: 'text', autocomplete: 'off'}, attrs || {}));
    const area = attrs => ctl('textarea', Object.assign({rows: 3}, attrs || {}));

    const LANG_FLAGS = {it: 'IT', en: 'GB'};
    /** Ingredient editor of the recipes: 'v2' = cards and product browser, 'v1' = table with a dropdown in each row. */
    const INGREDIENT_EDITOR = 'v2';

    function sel(options, value, attrs) {
        return UI.fillSelect(ctl('select', attrs), options, value);
    }

    function toggle(label, checked) {
        const cb = h('input', {type: 'checkbox', checked});
        const sw = h('span.switch' + (checked ? '.on' : ''));
        cb.addEventListener('change', () => sw.classList.toggle('on', cb.checked));
        return {
            el: h('label.switch-row', cb, sw, h('span', label)), get checked() {
                return cb.checked;
            }
        };
    }

    /** Centered modal dialog (or a right-side drawer). Returns { close, body }. */
    function dialog(opts) {
        const body = h('div.dlg-body', opts.body || []);
        const box = h('div.dlg' + (opts.size ? '.' + opts.size : ''), {
                role: 'dialog',
                'aria-modal': 'true',
                'aria-label': opts.title
            },
            h('div.dlg-head', h('h2', opts.title), iconBtn('close', t('Close'), () => close())),
            body,
            opts.actions && opts.actions.length ? h('div.dlg-foot', opts.actions) : null);
        const ovl = h('div.ovl' + (opts.drawer ? '.drawer' : ''), {
            onmousedown: e => {
                if (e.target === ovl && !opts.persistent) close();
            }
        }, box);
        document.body.appendChild(ovl);
        document.body.classList.add('no-scroll');
        requestAnimationFrame(() => ovl.classList.add('open'));
        const onKey = e => {
            if (e.key === 'Escape' && !opts.persistent) close();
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

        if (opts.autofocus !== false) setTimeout(() => {
            const first = box.querySelector('.dlg-body input:not([type=checkbox]):not([type=file]), .dlg-body textarea, .dlg-body select');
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
        pop.style.top = (r.bottom + 4 + hgt > innerHeight ? r.top - hgt - 4 : r.bottom + 4) + 'px';
        setTimeout(() => document.addEventListener('mousedown', function away(e) {
            if (!pop.contains(e.target)) {
                pop.remove();
                document.removeEventListener('mousedown', away);
            }
        }), 0);
    }

    const menuBtn = items => iconBtn('more', t('More actions'), e => menu(e.currentTarget, items));

    /**
     * Sortable data table.
     * cols: [{ key, label, sort?: row => value, num?, cls?, render: row => node }]
     */
    function dataTable(cols, rows, opts) {
        opts = opts || {};
        const state = opts.state || {key: opts.sortKey || null, dir: opts.sortDir || 1};
        const thead = h('thead'), tbody = h('tbody'), after = h('div');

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
            if (after.firstChild) after.firstChild._stop();
            if (opts.step) after.replaceChildren(UI.infiniteList(tbody, list, rowOf, {step: opts.step}));
            else for (const r of list) tbody.appendChild(rowOf(r));
            if (!list.length) tbody.appendChild(h('tr', h('td', {colspan: cols.length}, h('div.dt-empty', opts.empty || t('Nothing to show')))));
        }

        paint();
        return h('div.table-card', h('div.table-scroll', h('table.dt', thead, tbody), after));
    }

    function searchInput(value, placeholder, oninput) {
        const i = inp({type: 'search', value, placeholder});
        i.addEventListener('input', () => oninput(i.value));
        return h('div.search', icon('search'), i);
    }

    function pageHead(title, sub, actions) {
        return h('div.page-head', h('div.titles', h('h1', title), sub ? h('p', sub) : null), actions ? h('div.actions', actions) : null);
    }

    /** Language tabs for translatable fields: renders fields for the selected content language. */
    function langTabs(render) {
        let cur = CONTENT_BASE;
        const holder = h('div');
        const tabs = h('div.lang-tabs', CONTENT_LANGS.map(l => h('button' + (l === cur ? '.sel' : ''), {
            type: 'button', onclick: e => {
                cur = l;
                tabs.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b === e.currentTarget));
                paintL();
            }
        }, LANG_NAMES[l] + (l === CONTENT_BASE ? ' · ' + t('main') : ''))));

        function paintL() {
            UI.clear(holder);
            holder.appendChild(render(cur));
        }

        paintL();
        return h('div', tabs, holder);
    }

    /** Two-way binding for a translatable text: base value + translations object ({en: {...}}). */
    function trField(model, i18n, key, field, label, multiline, help) {
        return lang => {
            const isBase = lang === CONTENT_BASE;
            const cur = isBase ? model[key] : ((i18n[lang] || {})[field] || '');
            const c = multiline ? area({value: cur || '', rows: multiline}) : inp({value: cur || ''});
            if (!isBase) c.placeholder = model[key] || '';
            c.addEventListener('input', () => {
                if (isBase) model[key] = c.value;
                else {
                    i18n[lang] = i18n[lang] || {};
                    i18n[lang][field] = c.value;
                }
            });
            return f(label + (isBase ? '' : ' (' + LANG_NAMES[lang] + ')'), c, isBase ? help : t('Leave empty to use the Italian text.'));
        };
    }

    const STATUS_LABEL = {published: 'Published', draft: 'Draft', none: 'Not translated'};
    /** Per-language publication badges of a recipe: green = published, amber = draft, grey = not translated. */
    const statusFlags = r => h('span.flag', CONTENT_LANGS.map(l => {
        const st = (r.status || {})[l] || 'none';
        return h('span.' + (st === 'published' ? 'on' : st === 'draft' ? 'draft' : 'off'), {title: LANG_NAMES[l] + ': ' + t(STATUS_LABEL[st])}, l.toUpperCase());
    }));
    const anyPublished = r => CONTENT_LANGS.some(l => (r.status || {})[l] === 'published');
    const translatedFlags = (row, fields) => h('span.flag', CONTENT_LANGS.map(l => h('span' + (l === CONTENT_BASE || fields.every(fl => ((row.i18n || {})[l] || {})[fl]) ? '.on' : ''), l.toUpperCase())));

    // ================================================================ shell

    function adminSkeleton() {
        const row = () => h('div.sk-card', {style: {height: '54px'}},
            h('span.skeleton.sk-tile', {style: {width: '32px', height: '32px'}}),
            h('div.sk-body', h('span.skeleton.sk-title', {style: {width: '35%'}}), h('span.skeleton.sk-line.w-60')),
            h('span.skeleton.sk-chip')
        );
        return h('div',
            h('div.page-head', h('div.titles', h('span.skeleton', {
                style: {
                    width: '180px',
                    height: '32px',
                    borderRadius: '8px'
                }
            }), h('span.skeleton.sk-line.w-40', {style: {marginTop: '8px'}}))),
            h('div.toolbar', h('span.skeleton', {style: {width: '260px', height: '44px', borderRadius: '999px'}})),
            h('div.sk-stack', row(), row(), row(), row(), row())
        );
    }

    function shell(content) {
        const tab = tabName();
        const curTheme = UI.store.get('theme', 'auto');
        const setTheme = k => {
            UI.store.set('theme', k);
            UI.applyTheme();
            document.querySelectorAll('.sn-theme-tab').forEach(b => {
                const isMatch = b.dataset.themeKey === k;
                b.classList.toggle('active', isMatch);
                b.setAttribute('aria-selected', isMatch ? 'true' : 'false');
            });
            toast(t('Theme') + ': ' + t({auto: 'Automatic', light: 'Light', dark: 'Dark'}[k]));
        };
        const cycleTheme = () => {
            const next = {auto: 'light', light: 'dark', dark: 'auto'}[UI.store.get('theme', 'auto')];
            setTheme(next);
        };

        // Desktop sidebar (same style as FoodTrack app)
        const side = h('nav.sidenav.adm-side', {'aria-label': t('Admin portal')},
            h('a.sn-brand', {href: '#/' + TABS[0][0]},
                h('img', {src: 'assets/icons/icon-color.png', alt: ''}),
                h('div.sn-brand-titles',
                    h('strong', 'FoodTrack'),
                    h('small', t('Admin portal'))
                )
            ),
            h('div.sn-links',
                TABS.map(([k, label, ic]) =>
                    h('a.sn-link' + (k === tab ? '.active' : ''), {
                            href: '#/' + k,
                            title: t(label),
                            'aria-current': k === tab ? 'page' : null
                        },
                        icon(ic),
                        h('span', t(label)),
                        counts[k] != null ? h('span.sn-badge', String(counts[k])) : null
                    )
                )
            ),
            h('div.grow'),
            // Back to the FoodTrack app (mirrors .sn-admin in FoodTrack app)
            h('a.sn-link.sn-admin.sn-app-link', {href: './', title: t('Open the app')},
                icon('home'),
                h('span', t('Go to the app')),
                icon('right')
            ),
            // Theme segmented tabs: Auto | Light | Dark
            h('div.sn-theme-tabs', {role: 'tablist', 'aria-label': t('Theme')},
                [
                    ['auto', t('Auto') || 'Auto'],
                    ['light', t('Light')],
                    ['dark', t('Dark')],
                ].map(([k, label]) =>
                    h('button.sn-theme-tab' + (curTheme === k ? '.active' : ''), {
                        type: 'button',
                        role: 'tab',
                        'aria-selected': curTheme === k ? 'true' : 'false',
                        'data-theme-key': k,
                        onclick: () => setTheme(k),
                    }, label)
                )
            ),
            // Language selector
            h('div.sn-lang',
                sel(I18N.langs.map(([v, l]) => ({
                    value: v,
                    label: l,
                    flag: LANG_FLAGS[v]
                })), I18N.lang, {onchange: e => I18N.set(e.target.value), 'aria-label': t('Language')})
            ),
            h('button.sn-user.adm-user-btn', {
                    type: 'button',
                    title: (me ? me.name : '') + ' (' + (me ? me.roleLabel : '') + ')',
                    onclick: e => menu(e.currentTarget, [
                        {
                            icon: 'home', label: t('Open the app'), onclick: () => {
                                location.href = './';
                            }
                        },
                        {icon: 'theme', label: t('Theme'), onclick: cycleTheme},
                        ...I18N.langs.map(([v, l]) => ({
                            icon: 'globe',
                            label: l + (I18N.lang === v ? ' ✓' : ''),
                            onclick: () => I18N.set(v)
                        })),
                        '-',
                        {icon: 'logout', label: t('Sign out'), danger: true, onclick: logout},
                    ]),
                },
                h('span.avatar', initials(me ? me.name : '')),
                h('span.grow',
                    h('strong', me ? me.name : ''),
                    h('small', me ? me.roleLabel : '')
                ),
                icon('more')
            )
        );

        // Mobile topbar
        const topbar = h('header.adm-topbar',
            h('div.adm-topbar-inner',
                h('a.adm-logo', {href: '#/' + TABS[0][0]},
                    h('img', {src: 'assets/icons/icon-color.png', alt: ''}),
                    h('span', 'FoodTrack', h('small', t('Admin portal')))
                ),
                h('div.adm-tools',
                    h('a.adm-app-link', {
                        href: './',
                        title: t('Open the app')
                    }, icon('home'), h('span', t('Go to the app'))),
                    sel(I18N.langs.map(([v, l]) => ({
                        value: v,
                        label: l,
                        flag: LANG_FLAGS[v]
                    })), I18N.lang, {onchange: e => I18N.set(e.target.value), 'aria-label': t('Language')}),
                    iconBtn('theme', t('Theme'), cycleTheme),
                    h('button.adm-user', {
                            type: 'button',
                            title: (me ? me.name : '') + ' (' + (me ? me.roleLabel : '') + ')',
                            onclick: e => menu(e.currentTarget, [
                                {
                                    icon: 'home', label: t('Open the app'), onclick: () => {
                                        location.href = './';
                                    }
                                },
                                {icon: 'theme', label: t('Theme'), onclick: cycleTheme},
                                ...I18N.langs.map(([v, l]) => ({
                                    icon: 'globe',
                                    label: l + (I18N.lang === v ? ' ✓' : ''),
                                    onclick: () => I18N.set(v)
                                })),
                                '-',
                                {icon: 'logout', label: t('Sign out'), danger: true, onclick: logout},
                            ]),
                        },
                        h('span.avatar', initials(me ? me.name : '')),
                        h('div.who', h('strong', me ? me.name : ''), h('span', me ? me.roleLabel : ''))
                    )
                )
            )
        );

        // Mobile bottom navigation
        const bottomNav = h('nav.adm-bottomnav', {'aria-label': t('Admin portal')},
            TABS.map(([k, label, ic]) =>
                h('a' + (k === tab ? '.active' : ''), {
                        href: '#/' + k,
                        title: t(label),
                        'aria-current': k === tab ? 'page' : null
                    },
                    h('span.pill', icon(ic)),
                    h('span.lbl', t(label))
                )
            )
        );

        root.replaceChildren(h('div.adm', side, topbar, h('main.adm-content', content), bottomNav));
        document.title = t((TABS.find(x => x[0] === tab) || TABS[0])[1]) + ' · FoodTrack Admin';
    }

    function initials(name) {
        return String(name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    }

    async function render() {
        shell(adminSkeleton());
        const views = {
            overview: vOverview,
            recipes: vRecipes,
            products: vProducts,
            categories: vCategories,
            users: vUsers,
            households: vHouseholds
        };
        try {
            shell(await (views[tabName()] || vOverview)());
        } catch (e) {
            shell(h('div.err-box', icon('error'), h('span', e.message)));
        }
    }

    // ================================================================ overview

    async function vOverview() {
        const d = await Api.get('admin.overview');
        const s = d.stats;
        counts = {recipes: s.recipes, products: s.products, users: s.users, households: s.households};
        const kpi = (ic, n, l, sub) => h('div.kpi', tile('icon', ic), h('div', h('div.n', String(n)), h('div.l', l), sub ? h('div.s', sub) : null));
        const bars = (rows, label) => {
            const max = Math.max(1, ...rows.map(r => Number(r.n)));
            return rows.length ? h('div.bars', rows.map(r => h('div.bar', h('span', r.name), h('strong', label(r.n)), h('div.track', h('i', {style: {width: (100 * r.n / max) + '%'}}))))) : h('p.muted', t('No data yet.'));
        };
        return h('div',
            pageHead(t('Overview'), t('Aggregated numbers: the portal never shows the content of users’ spaces and lists.')),
            h('div.kpis',
                kpi('person', s.users, t('Registered users'), t('+{n} in the last 7 days', {n: s.usersNew7})),
                kpi('timer', s.usersActive30, t('Active users (30 days)')),
                kpi('shield', s.admins, t('Administrators'), t('including the master admin') + (s.editors ? ' · ' + t('{n} content moderators', {n: s.editors}) : '')),
                kpi('home', s.households, t('Households'), t('{n} shared by several users', {n: s.sharedHouseholds})),
                kpi('spaces', s.items, t('Products in spaces'), t('{n} expired', {n: s.expired})),
                kpi('list', s.lists, t('Shopping lists')),
                kpi('restaurant', s.recipes, t('Recipes'), t('{n} published', {n: s.recipesPublished})),
                kpi('category', s.products, t('Catalogue products')),
                kpi('heart', s.favorites, t('Recipes saved as favourites'))),
            h('div.panels',
                h('div.panel', h('h3', t('Most loved recipes')), bars(d.topRecipes, n => n + ' ♥')),
                h('div.panel', h('h3', t('Most common products in spaces')), bars(d.topProducts, n => String(n)))));
    }

    // ================================================================ recipes

    const recipeState = {q: '', status: '', sort: {key: 'name', dir: 1}};

    async function vRecipes() {
        const d = await Api.get('admin.recipes');
        counts.recipes = d.recipes.length;
        const table = h('div');

        function paint() {
            const n = norm(recipeState.q);
            const rows = d.recipes.filter(r => (!n || norm(r.name).includes(n) || norm((r.i18n.en || {}).name || '').includes(n))
                && (!recipeState.status || (recipeState.status === 'pub') === anyPublished(r)));
            table.replaceChildren(dataTable([
                {key: 'img', label: '', render: r => UI.recipeCover(r, 'thumb')},
                {
                    key: 'name',
                    label: t('Recipe'),
                    sort: r => r.name,
                    render: r => [h('div.title', r.name), h('div.sub', (r.i18n.en || {}).name ? [UI.flag('GB'), ' ', r.i18n.en.name] : r.description)]
                },
                {
                    key: 'ing',
                    label: t('Content'),
                    sort: r => r.ingredients.length,
                    render: r => t('{a} ingredients · {b} steps', {a: r.ingredients.length, b: r.steps.length})
                },
                {
                    key: 'origin',
                    label: t('Origin'),
                    sort: r => UI.originText(r.origin),
                    render: r => r.origin && r.origin.length ? UI.originLabel(r.origin, true) : h('span.muted', '—')
                },
                {
                    key: 'time',
                    label: t('Time'),
                    num: true,
                    sort: r => (r.prepMinutes || 0) + (r.cookMinutes || 0),
                    render: r => ((r.prepMinutes || 0) + (r.cookMinutes || 0)) + ' min'
                },
                {
                    key: 'lang',
                    label: t('Publication'),
                    sort: r => CONTENT_LANGS.filter(l => (r.status || {})[l] === 'published').length,
                    render: statusFlags
                },
                {
                    key: 'fav',
                    label: '♥',
                    num: true,
                    sort: r => d.favorites[r.id] || 0,
                    render: r => String(d.favorites[r.id] || 0)
                },
                {
                    key: 'act',
                    label: '',
                    cls: 'actions',
                    render: r => [iconBtn('edit', t('Edit'), () => openRecipe(r, d)), menuBtn([
                        {icon: 'edit', label: t('Edit'), onclick: () => openRecipe(r, d)},
                        {
                            icon: 'copy', label: t('Duplicate'), onclick: () => {
                                const c = JSON.parse(JSON.stringify(r));
                                c.id = 0;
                                c.name = r.name + ' (' + t('copy') + ')';
                                c.published = false;
                                c.status = Object.fromEntries(Object.entries(c.status || {}).map(([l, st]) => [l, st === 'none' ? 'none' : 'draft']));
                                openRecipe(c, d);
                            }
                        },
                        canDelete() ? '-' : null,
                        canDelete() ? {
                            icon: 'delete',
                            label: t('Delete'),
                            danger: true,
                            onclick: () => deleteRecipe(r)
                        } : null,
                    ])]
                },
            ], rows, {state: recipeState.sort, onrow: r => openRecipe(r, d), empty: t('No recipes'), step: 30}));
        }

        paint();
        return h('div',
            pageHead(t('Recipes'), t('Recipes shown to every user, with ingredients linked to the catalogue so the app can tell what they already have.'), [btn(t('New recipe'), {
                icon: 'add',
                onclick: () => openRecipe(null, d)
            })]),
            h('div.toolbar', searchInput(recipeState.q, t('Search recipe'), v => {
                    recipeState.q = v;
                    paint();
                }),
                sel([{value: '', label: t('All statuses')}, {
                    value: 'pub',
                    label: t('Published in at least one language')
                }, {value: 'draft', label: t('Not published in any language')}], recipeState.status, {
                    onchange: e => {
                        recipeState.status = e.target.value;
                        paint();
                    }
                }),
                h('span.meta', t('{n} recipes', {n: d.recipes.length}))),
            table);
    }

    function saveRecipe(r) {
        return Api.post('admin.recipe.save', {
            id: r.id,
            name: r.name,
            description: r.description,
            image: r.image,
            prepMinutes: r.prepMinutes,
            cookMinutes: r.cookMinutes,
            cookNotes: r.cookNotes,
            servings: r.servings,
            difficulty: r.difficulty,
            origin: r.origin || [],
            published: r.published,
            i18n: r.i18n,
            steps: r.steps,
            ingredients: r.ingredients.map(i => ({
                productId: i.productId,
                name: i.name,
                quantity: i.quantity,
                unit: i.unit,
                notes: i.notes,
                i18n: i.i18n
            })),
        });
    }

    async function deleteRecipe(r) {
        if (!await confirmDlg(t('Delete the recipe?'), t('“{name}” will be deleted, also from users’ favourites and meal plans.', {name: r.name}), t('Delete'), true)) return;
        try {
            await Api.post('admin.recipe.delete', {id: r.id});
            toast(t('Recipe deleted'));
            render();
        } catch (e) {
            toast(e.message, 'error');
        }
    }

    /**
     * Ingredient field: a searchable list of the catalogue, which can also create what is missing.
     * Text that matches nothing stays as it is (older recipes), shown as not linked.
     */
    function ingredientPicker(value, d, o) {
        const input = inp({
            value,
            placeholder: t('Search or add an ingredient'),
            role: 'combobox',
            'aria-expanded': 'false',
            'aria-autocomplete': 'list',
        });
        const categoryName = id => (d.categories.find(c => c.id === id) || {}).name || '';
        const english = p => ((p.i18n || {}).en || {}).name || '';
        let panel = null, rows = [], active = 0;

        function matches(q) {
            const hit = p => norm(p.name).includes(q) || norm(english(p)).includes(q);
            const list = q ? d.products.filter(hit) : d.products.slice();
            return list.sort((a, b) => (norm(a.name).startsWith(q) ? 0 : 1) - (norm(b.name).startsWith(q) ? 0 : 1) || a.name.localeCompare(b.name));
        }

        function mark(i, block) {
            active = Math.max(0, Math.min(rows.length - 1, i));
            rows.forEach((r, n) => r.el.classList.toggle('active', n === active));
            if (rows[active]) rows[active].el.scrollIntoView({block: block || 'nearest'});
        }

        function paint() {
            const text = input.value.trim(), q = norm(text);
            const exact = d.products.find(p => norm(p.name) === q);
            const found = matches(exact ? '' : q); // On a chosen ingredient the whole list is there to change it
            rows = found.map(p => ({
                product: p,
                el: h('div.dd-item' + (exact === p ? '.selected' : ''), {role: 'option'}, UI.pic('products', p.icon),
                    h('span.dd-label', p.name), h('span.dd-meta', categoryName(p.categoryId)), exact === p ? icon('check') : null),
            }));
            const list = h('div.dd-list', {role: 'listbox'}, rows.map(r => r.el));
            if (!rows.length) list.appendChild(h('div.dd-empty', t('No results')));
            const parts = [list];
            if (text && !exact) {
                const create = {el: h('div.dd-item.dd-create', {role: 'option'}, icon('add'), h('span.dd-label', t('Create “{name}”', {name: text})))};
                rows.push(create);
                parts.push(create.el);
            }
            panel.replaceChildren(...parts);
            rows.forEach((r, i) => {
                r.el.addEventListener('mousemove', () => {
                    if (active !== i) mark(i);
                });
                r.el.addEventListener('click', () => choose(r));
            });
            UI.placePanel(panel, input); // First the final height, then the scroll to the ingredient already chosen
            const chosen = rows.findIndex(r => r.product === exact && exact);
            mark(chosen >= 0 ? chosen : 0, 'center');
        }

        function outside(e) {
            if (panel && !panel.contains(e.target)) hide();
        }

        function show() {
            if (panel) return;
            panel = h('div.dd.dd-wide', {
                onmousedown: e => e.preventDefault(), // Keeps the focus in the field
            });
            input.setAttribute('aria-expanded', 'true');
            document.body.appendChild(panel);
            window.addEventListener('scroll', outside, true);
            window.addEventListener('resize', hide);
            paint();
        }

        function hide() {
            if (!panel) return;
            panel.remove();
            panel = null;
            input.setAttribute('aria-expanded', 'false');
            window.removeEventListener('scroll', outside, true);
            window.removeEventListener('resize', hide);
        }

        async function choose(row) {
            const p = row.product || await o.create(input.value.trim());
            hide();
            if (!p) return;
            input.value = p.name;
            input.dispatchEvent(new Event('input', {bubbles: true}));
            hide();
            o.onpick(p);
        }

        input.addEventListener('focus', () => {
            show();
            input.select(); // Typing replaces the chosen ingredient
        });
        input.addEventListener('click', show);
        input.addEventListener('blur', hide);
        input.addEventListener('input', () => {
            show();
            paint();
        });
        input.addEventListener('keydown', e => {
            if (e.key === 'ArrowDown' && !panel) show();
            else if (!panel) return;
            else if (e.key === 'ArrowDown') mark(active + 1);
            else if (e.key === 'ArrowUp') mark(active - 1);
            else if (e.key === 'Enter') {
                if (rows[active]) choose(rows[active]);
            } else if (e.key === 'Escape') {
                hide();
                e.stopPropagation();
            } else return;
            e.preventDefault();
        });
        return input;
    }

    /**
     * Product browser of the recipe form (v2): search, categories and a grid of products, full screen on phones.
     * o: {selected, unit, onpick(product)} changes one ingredient. With multi, taken() and onremove(product) it stays
     * open to add several and marks all those already in the recipe.
     */
    function ingredientBrowser(d, o) {
        const uses = new Map();
        for (const r of d.recipes) for (const i of r.ingredients) if (i.productId) uses.set(i.productId, (uses.get(i.productId) || 0) + 1);
        const popular = d.products.filter(p => uses.has(p.id)).sort((a, b) => uses.get(b.id) - uses.get(a.id)).slice(0, 12);
        const english = p => ((p.i18n || {}).en || {}).name || '';
        const search = inp({
            type: 'search',
            placeholder: t('Search a product'),
            'aria-label': t('Search a product'),
            enterkeyhint: 'search'
        });
        const chips = h('div.chips.scroll');
        const results = h('div.pick-results');
        const finish = btn(t('Done'), {icon: 'check', onclick: () => dlg.close()});
        let category = null, added = 0, tiles = [], active = -1;

        function refreshFinish() {
            finish.querySelector('span').textContent = added ? t('Done ({n})', {n: added}) : t('Done');
        }

        function toggleTile(el, on) {
            el.classList.toggle('taken', on);
            el.querySelectorAll('.pick-tick').forEach(x => x.remove());
            if (on) el.appendChild(h('span.pick-tick', icon('check')));
        }

        function choose(p) {
            if (!o.multi) {
                dlg.close();
                o.onpick(p);
                return;
            }
            const has = o.taken().has(norm(p.name));
            if (has) o.onremove(p); else o.onpick(p);
            added += has ? -1 : 1;
            refreshFinish();
            if (search.value) {
                search.value = '';
                paint();
                if (matchMedia('(pointer: fine)').matches) search.focus();
            } else results.querySelectorAll('.pick-tile').forEach(el => {
                if (el._product === p) toggleTile(el, !has);
            });
        }

        function tile(p) {
            const el = h('button.pick-tile', {type: 'button', onclick: () => choose(p)},
                h('span.pick-pic', UI.pic('products', p.icon)), h('span.pick-name', p.name));
            el._product = p;
            const isCurrent = !!o.selected && norm(o.selected) === norm(p.name);
            if (isCurrent) el.classList.add('current');
            toggleTile(el, o.multi ? o.taken().has(norm(p.name)) : isCurrent); // Changing one ingredient, the others don't count
            return el;
        }

        const section = (title, list) => [title ? h('h3.pick-title', title) : null, h('div.pick-grid', list.map(tile))];

        async function createProduct(text) {
            const p = await newProductDialog(text, d, o.unit || 'pz');
            if (p) choose(p);
        }

        function paint() {
            const text = search.value.trim(), q = norm(text);
            UI.clear(chips);
            for (const c of [{id: null, name: t('All')}].concat(d.categories)) {
                chips.appendChild(h('button.chip' + (category === c.id ? '.sel' : ''), {
                    type: 'button',
                    onclick: () => {
                        category = c.id;
                        paint();
                        dlg.body.scrollTop = 0;
                    }
                }, c.name));
            }
            let list = d.products.filter(p => (!category || p.categoryId === category) && (!q || norm(p.name).includes(q) || norm(english(p)).includes(q)));
            list = list.slice().sort((a, b) => (norm(a.name).startsWith(q) ? 0 : 1) - (norm(b.name).startsWith(q) ? 0 : 1) || a.name.localeCompare(b.name));
            const parts = [];
            if (text && !d.products.some(p => norm(p.name) === q)) {
                parts.push(h('button.pick-create', {
                    type: 'button',
                    onclick: () => createProduct(text)
                }, icon('add'), h('span', t('Create “{name}”', {name: text}))));
            }
            if (!q && !category && popular.length) parts.push(...section(t('Most used'), popular), ...section(t('All products'), list));
            else if (list.length) parts.push(...section(null, list));
            else if (!text) parts.push(h('p.muted', t('No results')));
            results.replaceChildren(...parts.filter(Boolean));
            tiles = [...results.querySelectorAll('.pick-tile, .pick-create')];
            active = -1;
        }

        function move(i) {
            active = Math.max(0, Math.min(tiles.length - 1, i));
            tiles.forEach((el, n) => el.classList.toggle('active', n === active));
            tiles[active].scrollIntoView({block: 'nearest'});
        }

        search.addEventListener('input', paint);
        search.addEventListener('keydown', e => {
            if (!tiles.length) return;
            const grid = results.querySelector('.pick-grid');
            const cols = grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 1;
            if (e.key === 'ArrowRight' && active >= 0) move(active + 1);
            else if (e.key === 'ArrowLeft' && active >= 0) move(active - 1);
            else if (e.key === 'ArrowDown') move(active < 0 ? 0 : active + cols);
            else if (e.key === 'ArrowUp' && active >= 0) move(active - cols);
            else if (e.key === 'Enter') tiles[Math.max(active, 0)].click();
            else return;
            e.preventDefault();
        });

        const dlg = dialog({
            title: o.multi ? t('Add ingredients') : t('Choose an ingredient'), size: 'picker', autofocus: false,
            body: [h('div.pick-head', search), chips, results],
            actions: o.multi ? [finish] : [btn(t('Cancel'), {kind: 'text', onclick: () => dlg.close()})],
        });
        paint();
        requestAnimationFrame(() => {
            if (matchMedia('(pointer: fine)').matches) search.focus();
            const tiles = [...results.querySelectorAll('.pick-tile.current')];
            if (tiles.length) tiles[tiles.length - 1].scrollIntoView({block: 'center'}); // Its place in the full list
        });
    }

    /** Creates a catalogue product from the recipe form, without leaving it. Gives back the product, or null. */
    function newProductDialog(name, d, unitValue) {
        return new Promise(resolve => {
            const p = {name, icon: 'generic'};
            const nameIt = inp({value: name, maxlength: 80});
            const nameEn = inp({maxlength: 80});
            const cat = sel([{value: '', label: '—'}].concat(d.categories.map(c => ({
                value: c.id,
                label: c.name
            }))), '');
            const unit = sel(d.units.map(u => ({value: u, label: UI.unitLabel(u)})), unitValue);
            const env = sel([{value: '', label: t('Not set')}].concat(UI.environments()), '');
            let created = null;
            const save = btn(t('Create'), {
                icon: 'add', onclick: async () => {
                    if (!nameIt.value.trim()) {
                        toast(t('Enter the product name.'), 'error');
                        return;
                    }
                    const i18n = nameEn.value.trim() ? {en: {name: nameEn.value.trim()}} : {};
                    const data = {
                        name: nameIt.value.trim(),
                        icon: p.icon,
                        categoryId: cat.value ? Number(cat.value) : null,
                        unit: unit.value,
                        environment: env.value || null,
                        expiryTip: '',
                        active: true,
                        i18n
                    };
                    const res = await busy(save, () => Api.post('admin.product.save', {id: 0, ...data}));
                    created = Object.assign(data, {id: res.id});
                    d.products.push(created);
                    dlg.close();
                    toast(t('Product saved'));
                }
            });
            const dlg = dialog({
                title: t('New product'), size: 'lg', onclose: () => resolve(created),
                body: [
                    h('div.f-row', f(t('Name'), nameIt), f(t('Name in English (optional)'), nameEn)),
                    h('div.f-row', f(t('Category'), cat), f(t('Default unit'), unit)),
                    f(t('Storage'), env),
                    h('div.f', h('span.lbl', t('Icon')), iconGrid(d.icons, p.icon, v => {
                        p.icon = v;
                    })),
                ],
                actions: [btn(t('Cancel'), {kind: 'text', onclick: () => dlg.close()}), save],
            });
        });
    }

    function openRecipe(src, d) {
        const r = src ? JSON.parse(JSON.stringify(src)) : {
            id: 0,
            name: '',
            description: '',
            image: '',
            prepMinutes: 15,
            cookMinutes: null,
            cookNotes: '',
            servings: 2,
            difficulty: 'facile',
            origin: [],
            published: true,
            ingredients: [],
            steps: [],
            i18n: {}
        };
        r.i18n = (r.i18n && !Array.isArray(r.i18n)) ? r.i18n : {};
        if (!r.i18n.en) r.i18n.en = {};
        r.ingredients.forEach(i => {
            if (!i.i18n || Array.isArray(i.i18n)) i.i18n = {};
        });
        const prodByName = name => d.products.find(p => norm(p.name) === norm(name));

        // --- Details
        const prep = inp({type: 'number', min: 0, value: r.prepMinutes ?? ''});
        const cook = inp({type: 'number', min: 0, value: r.cookMinutes ?? ''});
        const servings = inp({type: 'number', min: 1, max: 50, value: r.servings});
        const diff = sel(Object.entries(DIFFICULTY).map(([v, l]) => ({value: v, label: t(l)})), r.difficulty);
        const origin = countryPicker(r.origin);
        // Publication status per language: base language published/draft, the others also "not translated"
        r.status = Object.assign({}, r.status || {});
        for (const l of CONTENT_LANGS) if (!r.status[l]) r.status[l] = l === CONTENT_BASE ? (r.published ? 'published' : 'draft') : ((r.i18n[l] || {}).name ? ((r.i18n[l] || {}).status || 'draft') : 'none');
        const statusSeg = lang => {
            const opts = ['published', 'draft'].concat(lang === CONTENT_BASE ? [] : ['none']);
            const wrap = h('div.status-seg', opts.map(st => h('button' + (r.status[lang] === st ? '.sel.' + st : ''), {
                type: 'button',
                onclick: () => {
                    r.status[lang] = st;
                    details.querySelector('.lang-tabs .sel').click();
                }
            }, t(STATUS_LABEL[st]))));
            return h('div.f', h('span.lbl', t('Status in {lang}', {lang: LANG_NAMES[lang]})), wrap,
                h('div.help', r.status[lang] === 'published' ? t('Visible to users who use the app in this language.') : r.status[lang] === 'draft' ? t('Saved but hidden from users in this language.') : t('Not translated: the recipe is not shown to users in this language.')));
        };
        const prev = h('div.prev');
        const paintImg = () => {
            prev.style.backgroundImage = r.image ? `url("${r.image}")` : 'none';
            UI.clear(prev);
            if (!r.image) prev.appendChild(icon('image'));
        };
        paintImg();
        const file = h('input', {type: 'file', accept: 'image/jpeg,image/png,image/webp', hidden: true});
        const up = btn(t('Upload image'), {kind: 'tonal', icon: 'upload', onclick: () => file.click()});
        file.addEventListener('change', async () => {
            if (!file.files[0]) return;
            const fd = new FormData();
            fd.append('image', file.files[0]);
            try {
                const res = await busy(up, () => Api.upload('admin.recipe.image', fd));
                r.image = res.image;
                paintImg();
                toast(t('Image uploaded: remember to save the recipe'));
            } catch (e) { /* toast already shown */
            }
            file.value = '';
        });
        const details = h('div',
            langTabs(lang => r.status[lang] === 'none' ? h('div', statusSeg(lang)) : h('div',
                statusSeg(lang),
                trField(r, r.i18n, 'name', 'name', t('Name'))(lang),
                trField(r, r.i18n, 'description', 'description', t('Short description'), 2)(lang),
                trField(r, r.i18n, 'cookNotes', 'cook_notes', t('Cooking notes'), 0, t('For example: “Conventional oven, 180 °C for 45 minutes”'))(lang))),
            h('div.f', h('span.lbl', t('Image')), h('div.img-drop', prev, h('div', h('div.row', up, btn(t('Remove'), {
                kind: 'text',
                onclick: () => {
                    r.image = '';
                    paintImg();
                }
            })), h('div.help', t('JPG, PNG or WebP, up to 6 MB. It is resized automatically.'))), file)),
            h('div.f-row', f(t('Preparation (min)'), prep), f(t('Cooking (min)'), cook), f(t('Servings'), servings), f(t('Difficulty'), diff)),
            h('div.f', h('span.lbl', t('Countries of origin')), origin.el, h('div.help', t('Add one or more countries (for example for fusion dishes). With none, the origin is “not defined”.'))));

        // --- Ingredients
        const ingV2 = INGREDIENT_EDITOR === 'v2';
        const ingBody = ingV2 ? h('div.ing-list', {'data-empty': t('No ingredients yet')}) : h('tbody');
        const usedNames = () => new Set([...ingBody.children].map(c => norm(c._name())));

        /** Ingredient of the v2 editor: a card with the product, its dose and the notes on request. */
        function ingCard(ing) {
            let current = ing.name;
            const qty = inp({
                type: 'number',
                min: 0,
                step: 'any',
                inputmode: 'decimal',
                value: ing.quantity ?? '',
                placeholder: t('Qty'),
                'aria-label': t('Qty')
            });
            const unit = sel(d.units.concat(d.units.includes(ing.unit) ? [] : [ing.unit]).map(u => ({
                value: u,
                label: UI.unitLabel(u)
            })), ing.unit || 'g', {'aria-label': t('Unit')});
            const notes = inp({value: ing.notes || '', placeholder: t('Notes (Italian)')});
            const notesEn = inp({value: (ing.i18n.en || {}).notes || '', placeholder: t('Notes (English)')});
            const notesBox = h('div.ing-notes', {hidden: !(notes.value || notesEn.value)}, notes, notesEn);
            const pick = h('button.ing-pick', {
                type: 'button',
                onclick: () => ingredientBrowser(d, {
                    selected: current, unit: unit.value,
                    onpick: p => {
                        current = p.name;
                        paint();
                        if (!qty.value) unit.value = p.unit;
                    },
                })
            });

            function paint() {
                const p = prodByName(current);
                pick.replaceChildren(p ? tile('products', p.icon, 'sm') : h('span.tile.tile-sm', icon('link')),
                    h('span.ing-name', h('strong', current), p ? null : h('small', t('Not linked: choose it from the catalogue'))), icon('chevronDown'));
            }

            paint();
            const noteBtn = iconBtn('edit', t('Notes'), () => {
                notesBox.hidden = !notesBox.hidden;
                if (!notesBox.hidden) notes.focus();
            });
            const card = h('div.ing-card', pick, qty, unit, noteBtn, iconBtn('delete', t('Remove'), () => card.remove()), notesBox);
            card._name = () => current;
            card._get = () => {
                const p = prodByName(current);
                return {
                    productId: p ? p.id : null,
                    name: current,
                    quantity: qty.value,
                    unit: unit.value,
                    notes: notes.value,
                    i18n: notesEn.value.trim() ? {en: {notes: notesEn.value.trim()}} : {}
                };
            };
            ingBody.appendChild(card);
        }

        function ingRow(ing) {
            const name = ingredientPicker(ing.name, d, {
                onpick: p => {
                    paintLink();
                    if (!qty.value) unit.value = p.unit;
                },
                create: text => newProductDialog(text, d, unit.value),
            });
            const qty = inp({type: 'number', min: 0, step: 'any', value: ing.quantity ?? ''});
            const unit = sel(d.units.concat(d.units.includes(ing.unit) ? [] : [ing.unit]).map(u => ({
                value: u,
                label: UI.unitLabel(u)
            })), ing.unit || 'g');
            const notes = inp({value: ing.notes || '', placeholder: t('Notes (Italian)')});
            const notesEn = inp({value: (ing.i18n.en || {}).notes || '', placeholder: t('Notes (English)')});
            const linked = h('span');
            const paintLink = () => {
                const p = prodByName(name.value);
                linked.replaceChildren(p ? tile('products', p.icon, 'sm') : h('span.tile.tile-sm', {title: t('Not linked to the catalogue')}, icon('link')));
            };
            paintLink();
            name.addEventListener('input', paintLink);
            const tr = h('tr', h('td.drag', linked), h('td', {
                    style: {
                        width: '26%',
                        minWidth: '170px'
                    }
                }, name), h('td', {style: {width: '80px'}}, qty), h('td', {style: {width: '140px'}}, unit), h('td', notes), h('td', notesEn),
                h('td.del', iconBtn('delete', t('Remove'), () => tr.remove())));
            tr._get = () => {
                const p = prodByName(name.value);
                return name.value.trim() ? {
                    productId: p ? p.id : null,
                    name: name.value.trim(),
                    quantity: qty.value,
                    unit: unit.value,
                    notes: notes.value,
                    i18n: notesEn.value.trim() ? {en: {notes: notesEn.value.trim()}} : {}
                } : null;
            };
            ingBody.appendChild(tr);
            return name;
        }

        r.ingredients.forEach(ingV2 ? ingCard : ingRow);
        if (!r.ingredients.length && !ingV2) ingRow({name: '', unit: 'g', i18n: {}});
        const ingredients = ingV2 ? h('div', ingBody, btn(t('Add ingredients'), {
            kind: 'tonal', icon: 'add', onclick: () => ingredientBrowser(d, {
                multi: true, taken: usedNames,
                onpick: p => ingCard({name: p.name, unit: p.unit, i18n: {}}),
                onremove: p => [...ingBody.children].filter(c => norm(c._name()) === norm(p.name)).forEach(c => c.remove()),
            })
        })) : h('div',
            h('div.notice', icon('info'), h('span', t('Choose the ingredients from the list, or create one if it is missing: linked ingredients show an icon and let the app check what users already have.'))),
            h('table.ed-table', h('thead', h('tr', h('th', ''), h('th', t('Ingredient')), h('th', t('Qty')), h('th', t('Unit')), h('th', t('Notes') + ' (IT)'), h('th', t('Notes') + ' (EN)'), h('th', ''))), ingBody),
            h('div', {style: {marginTop: '8px'}}, btn(t('Add ingredient'), {
                kind: 'text',
                icon: 'add',
                onclick: () => ingRow({name: '', unit: 'g', i18n: {}}).focus()
            })));

        // --- Steps (per language): the two lists always have the same length, so step 3 is step 3 in both
        const stepsBy = {it: r.steps.slice(), en: (r.i18n.en.steps || []).slice()};
        while (stepsBy.en.length < stepsBy.it.length) stepsBy.en.push('');
        while (stepsBy.it.length < stepsBy.en.length) stepsBy.it.push('');
        const eachLanguage = fn => Object.values(stepsBy).forEach(fn);
        const steps = langTabs(lang => {
            const wrap = h('div');
            const list = stepsBy[lang];
            let dragged = null;

            function moveStep(from, to, focusClass) {
                if (to < 0 || to >= list.length || from === to) return;
                eachLanguage(l => l.splice(to, 0, l.splice(from, 1)[0]));
                paintS();
                if (focusClass) {
                    const btnNow = wrap.querySelectorAll('.step-edit')[to].querySelector(focusClass);
                    (btnNow.disabled ? wrap.querySelectorAll('.step-edit')[to].querySelector('textarea') : btnNow).focus();
                }
            }

            function addStep(at) {
                eachLanguage(l => l.splice(at, 0, ''));
                paintS();
                wrap.querySelectorAll('.step-edit textarea')[at].focus();
            }

            function stepRow(text, i) {
                const ta = area({
                    value: text,
                    rows: 2,
                    placeholder: lang !== CONTENT_BASE ? (stepsBy.it[i] || '') : t('Describe this step in a few words'),
                    'aria-label': t('Step {n}', {n: i + 1}),
                });
                ta.addEventListener('input', () => {
                    list[i] = ta.value;
                });
                const up = iconBtn('up', t('Move up'), () => moveStep(i, i - 1, '.step-up'), 'step-up');
                const down = iconBtn('down', t('Move down'), () => moveStep(i, i + 1, '.step-down'), 'step-down');
                up.disabled = i === 0;
                down.disabled = i === list.length - 1;
                const row = h('div.step-edit', {
                        ondragover: e => {
                            if (dragged === null) return;
                            e.preventDefault();
                            row.classList.add('drop');
                        },
                        ondragleave: () => row.classList.remove('drop'),
                        ondrop: e => {
                            e.preventDefault();
                            const from = dragged;
                            dragged = null;
                            row.classList.remove('drop');
                            if (from !== null) moveStep(from, i);
                        },
                    },
                    h('span.step-num', {
                        draggable: 'true',
                        title: t('Drag to reorder'),
                        ondragstart: e => {
                            dragged = i;
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', String(i + 1));
                            e.dataTransfer.setDragImage(row, 16, 16);
                            row.classList.add('dragging');
                        },
                        ondragend: () => {
                            dragged = null;
                            row.classList.remove('dragging');
                        },
                    }, String(i + 1)),
                    ta,
                    h('div.step-tools', up, down,
                        iconBtn('add', t('Add a step after this one'), () => addStep(i + 1)),
                        iconBtn('delete', t('Remove'), () => {
                            eachLanguage(l => l.splice(i, 1));
                            paintS();
                        })));
                return row;
            }

            function paintS() {
                UI.clear(wrap);
                if (lang !== CONTENT_BASE) wrap.appendChild(h('div.notice', icon('info'), h('span', t('Leave the steps empty to show the Italian ones.'))));
                if (!list.length) wrap.appendChild(h('p.muted', t('No steps yet: add the first one.')));
                wrap.appendChild(h('div.step-list', list.map(stepRow)));
                wrap.appendChild(btn(t('Add step'), {kind: 'tonal', icon: 'add', onclick: () => addStep(list.length)}));
            }

            paintS();
            return wrap;
        });

        const sections = {
            details: [t('Details'), details],
            ingredients: [t('Ingredients'), ingredients],
            steps: [t('Method'), steps]
        };
        let cur = 'details';
        const holder = h('div');
        const tabsEl = h('div.tabs-h', Object.entries(sections).map(([k, [label]]) => h('button' + (k === cur ? '.sel' : ''), {
            type: 'button', onclick: e => {
                cur = k;
                tabsEl.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b === e.currentTarget));
                holder.replaceChildren(sections[k][1]);
            }
        }, label)));
        holder.appendChild(details);

        const save = btn(t('Save recipe'), {
            icon: 'save', onclick: async () => {
                if (!(r.name || '').trim()) {
                    toast(t('Enter the recipe name.'), 'error');
                    return;
                }
                r.prepMinutes = prep.value;
                r.cookMinutes = cook.value;
                r.servings = servings.value;
                r.difficulty = diff.value;
                r.origin = origin.value;
                r.published = r.status[CONTENT_BASE] === 'published';
                for (const l of CONTENT_LANGS) {
                    if (l === CONTENT_BASE) continue;
                    if (r.status[l] === 'none') {
                        r.i18n[l] = {};
                        continue;
                    }
                    r.i18n[l] = Object.assign(r.i18n[l] || {}, {status: r.status[l]});
                    if (!(r.i18n[l].name || '').trim()) {
                        toast(t('Enter the name in {lang}, or set it as “Not translated”.', {lang: LANG_NAMES[l]}), 'error');
                        return;
                    }
                }
                r.ingredients = [...ingBody.children].map(tr => tr._get()).filter(Boolean);
                // A step not translated yet shows the Italian text, so the two languages keep the same steps in the same order
                const stepPairs = stepsBy.it.map((s, i) => [s.trim(), stepsBy.en[i].trim()]).filter(([it, en]) => it || en);
                r.steps = stepPairs.map(([it, en]) => it || en);
                if (r.status.en !== 'none') r.i18n.en.steps = stepPairs.some(([, en]) => en) ? stepPairs.map(([it, en]) => en || it) : [];
                const unlinked = r.ingredients.filter(i => !i.productId).map(i => i.name);
                await busy(save, () => saveRecipe(r));
                dlg.close();
                toast(unlinked.length ? t('Saved. Not linked to the catalogue: {list}', {list: unlinked.join(', ')}) : t('Recipe saved'));
                render();
            }
        });
        const dlg = dialog({
            title: r.id ? t('Edit recipe') : t('New recipe'), drawer: true, persistent: true,
            body: [tabsEl, holder],
            actions: [r.id && canDelete() ? btn(t('Delete'), {
                kind: 'danger-text',
                icon: 'delete',
                cls: 'left',
                onclick: () => {
                    dlg.close();
                    deleteRecipe(r);
                }
            }) : null, btn(t('Cancel'), {kind: 'text', onclick: () => dlg.close()}), save].filter(Boolean),
        });
    }

    // ================================================================ products

    const prodState = {q: '', cat: '', sort: {key: 'name', dir: 1}};

    async function vProducts() {
        const d = await Api.get('admin.catalog');
        counts.products = d.products.length;
        const catName = id => (d.categories.find(c => c.id === id) || {}).name || '—';
        const table = h('div');

        function paint() {
            const n = norm(prodState.q);
            const rows = d.products.filter(p => (!n || norm(p.name).includes(n) || norm((p.i18n.en || {}).name || '').includes(n)) && (!prodState.cat || String(p.categoryId) === prodState.cat));
            table.replaceChildren(dataTable([
                {key: 'icon', label: '', render: p => tile('products', p.icon, 'sm')},
                {
                    key: 'name',
                    label: t('Name'),
                    sort: p => p.name,
                    render: p => [h('div.title', p.name), (p.i18n.en || {}).name ? h('div.sub', p.i18n.en.name) : null]
                },
                {
                    key: 'cat',
                    label: t('Category'),
                    sort: p => catName(p.categoryId),
                    render: p => catName(p.categoryId)
                },
                {key: 'unit', label: t('Unit'), sort: p => p.unit, render: p => UI.unitLabel(p.unit)},
                {
                    key: 'tip',
                    label: t('Expiry info'),
                    sort: p => p.expiryTip ? 1 : 0,
                    render: p => p.expiryTip ? chip(t('Specific'), 'ok') : chip(t('From category'), 'neutral')
                },
                {key: 'lang', label: t('Languages'), render: p => translatedFlags(p, ['name'])},
                {
                    key: 'use',
                    label: t('In recipes'),
                    num: true,
                    sort: p => d.usage[p.id] || 0,
                    render: p => String(d.usage[p.id] || 0)
                },
                {
                    key: 'act',
                    label: t('Status'),
                    sort: p => p.active ? 1 : 0,
                    render: p => p.active ? chip(t('Active'), 'ok') : chip(t('Hidden'), 'neutral')
                },
                {
                    key: 'menu',
                    label: '',
                    cls: 'actions',
                    render: p => [iconBtn('edit', t('Edit'), () => openProduct(p, d)), menuBtn([
                        {icon: 'edit', label: t('Edit'), onclick: () => openProduct(p, d)},
                        canDelete() ? '-' : null,
                        canDelete() ? {
                            icon: 'delete',
                            label: t('Delete'),
                            danger: true,
                            onclick: () => deleteProduct(p)
                        } : null,
                    ])]
                },
            ], rows, {state: prodState.sort, onrow: p => openProduct(p, d), empty: t('No products')}));
        }

        paint();
        return h('div',
            pageHead(t('Product catalogue'), t('Suggested when users add products (with icon, category and unit), linked to recipe ingredients and used for the expiry information.'), [btn(t('New product'), {
                icon: 'add',
                onclick: () => openProduct(null, d)
            })]),
            h('div.toolbar', searchInput(prodState.q, t('Search product'), v => {
                    prodState.q = v;
                    paint();
                }),
                sel([{value: '', label: t('All categories')}].concat(d.categories.map(c => ({
                    value: c.id,
                    label: c.name
                }))), prodState.cat, {
                    onchange: e => {
                        prodState.cat = e.target.value;
                        paint();
                    }
                }),
                h('span.meta', t('{n} products', {n: d.products.length}))),
            table);
    }

    async function deleteProduct(p) {
        if (!await confirmDlg(t('Delete the product?'), t('Products already in users’ spaces stay, but they will no longer be linked to the catalogue. To only hide it, turn “Active” off.'), t('Delete'), true)) return;
        try {
            await Api.post('admin.product.delete', {id: p.id});
            toast(t('Product deleted'));
            render();
        } catch (e) {
            toast(e.message, 'error');
        }
    }

    /** Multi-select of countries: chips of the chosen ones + a select to add more (none = not defined). */
    function countryPicker(value) {
        const chosen = (value || []).slice();
        const wrap = h('div.country-picker');

        function paintC() {
            const chips = chosen.length ? chosen.map(c => h('span.cchip', UI.flag(c), UI.countryName(c),
                    h('button', {
                        type: 'button', title: t('Remove'), 'aria-label': t('Remove'), onclick: () => {
                            chosen.splice(chosen.indexOf(c), 1);
                            paintC();
                        }
                    }, icon('close'))))
                : [h('span.muted.small', t('Not defined'))];
            const add = sel([{
                value: '',
                label: '+ ' + t('Add a country')
            }].concat(UI.countryList().filter(x => !chosen.includes(x.code)).map(x => ({
                value: x.code,
                label: x.name,
                flag: x.code
            }))), '', {
                onchange: e => {
                    if (e.target.value) {
                        chosen.push(e.target.value);
                        paintC();
                    }
                }, 'aria-label': t('Add a country'),
            });
            wrap.replaceChildren(h('div.cchips', chips), add);
        }

        paintC();
        return {
            el: wrap, get value() {
                return chosen.slice();
            }
        };
    }

    function iconGrid(names, value, onchange) {
        let cur = value;
        const g = h('div.icon-grid', {role: 'radiogroup'});
        for (const n of names) {
            const b = h('button' + (n === cur ? '.sel' : ''), {
                type: 'button',
                title: UI.iconLabel('products', n),
                onclick: () => {
                    cur = n;
                    g.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b));
                    onchange(n);
                }
            }, UI.pic('products', n));
            g.appendChild(b);
        }
        return g;
    }

    function openProduct(src, d) {
        const p = src ? JSON.parse(JSON.stringify(src)) : {
            id: 0,
            name: '',
            icon: 'generic',
            categoryId: null,
            unit: 'pz',
            environment: null,
            expiryTip: '',
            active: true,
            i18n: {}
        };
        if (!p.i18n || Array.isArray(p.i18n)) p.i18n = {};
        const cat = sel([{value: '', label: '—'}].concat(d.categories.map(c => ({
            value: c.id,
            label: c.name
        }))), p.categoryId ?? '');
        const unit = sel(d.units.map(u => ({value: u, label: UI.unitLabel(u)})), p.unit);
        const env = sel([{value: '', label: t('Not set')}].concat(UI.environments()), p.environment ?? '');
        const active = toggle(t('Active (suggested to users)'), p.active);
        const save = btn(t('Save'), {
            icon: 'save', onclick: async () => {
                if (!(p.name || '').trim()) {
                    toast(t('Enter the product name.'), 'error');
                    return;
                }
                await busy(save, () => Api.post('admin.product.save', {
                    id: p.id,
                    name: p.name,
                    icon: p.icon,
                    categoryId: cat.value || null,
                    unit: unit.value,
                    environment: env.value || null,
                    expiryTip: p.expiryTip,
                    active: active.checked,
                    i18n: p.i18n
                }));
                dlg.close();
                toast(t('Product saved'));
                render();
            }
        });
        const dlg = dialog({
            title: p.id ? t('Edit product') : t('New product'), size: 'lg',
            body: [
                langTabs(lang => h('div',
                    trField(p, p.i18n, 'name', 'name', t('Name'))(lang),
                    trField(p, p.i18n, 'expiryTip', 'expiry_tip', t('Expiry information'), 3, t('Tips shown when the product is expiring or expired. If empty, the category ones are used.'))(lang))),
                h('div.f-row', f(t('Category'), cat), f(t('Default unit'), unit)),
                f(t('Storage'), env),
                h('div.f', h('span.lbl', t('Icon')), iconGrid(d.icons, p.icon, v => {
                    p.icon = v;
                })),
                active.el,
            ],
            actions: [btn(t('Cancel'), {kind: 'text', onclick: () => dlg.close()}), save],
        });
    }

    // ================================================================ categories

    async function vCategories() {
        const d = await Api.get('admin.catalog');
        const count = id => d.products.filter(p => p.categoryId === id).length;
        return h('div',
            pageHead(t('Categories'), t('Groups of the catalogue, each with general expiry tips used when a product has none.'), [btn(t('New category'), {
                icon: 'add',
                onclick: () => openCategory(null)
            })]),
            dataTable([
                {key: 'sort', label: t('Order'), num: true, sort: c => c.sort, render: c => String(c.sort)},
                {
                    key: 'name',
                    label: t('Name'),
                    sort: c => c.name,
                    render: c => [h('div.title', c.name), (c.i18n.en || {}).name ? h('div.sub', c.i18n.en.name) : null]
                },
                {key: 'n', label: t('Products'), num: true, sort: c => count(c.id), render: c => String(count(c.id))},
                {
                    key: 'tip',
                    label: t('Expiry information'),
                    render: c => h('div.sub', {style: {whiteSpace: 'normal', maxWidth: '560px'}}, c.expiryTip || '—')
                },
                {key: 'lang', label: t('Languages'), render: c => translatedFlags(c, ['name', 'expiry_tip'])},
                {
                    key: 'menu',
                    label: '',
                    cls: 'actions',
                    render: c => [iconBtn('edit', t('Edit'), () => openCategory(c)), menuBtn([
                        {icon: 'edit', label: t('Edit'), onclick: () => openCategory(c)}, '-',
                        {
                            icon: 'delete', label: t('Delete'), danger: true, onclick: async () => {
                                if (!await confirmDlg(t('Delete the category?'), t('The products of this category will have no category.'), t('Delete'), true)) return;
                                try {
                                    await Api.post('admin.category.delete', {id: c.id});
                                    render();
                                } catch (e) {
                                    toast(e.message, 'error');
                                }
                            }
                        },
                    ])]
                },
            ], d.categories, {sortKey: 'sort', onrow: openCategory}));
    }

    function openCategory(src) {
        const c = src ? JSON.parse(JSON.stringify(src)) : {id: 0, name: '', sort: 100, expiryTip: '', i18n: {}};
        if (!c.i18n || Array.isArray(c.i18n)) c.i18n = {};
        const sort = inp({type: 'number', value: c.sort});
        const save = btn(t('Save'), {
            icon: 'save', onclick: async () => {
                await busy(save, () => Api.post('admin.category.save', {
                    id: c.id,
                    name: c.name,
                    sort: sort.value,
                    expiryTip: c.expiryTip,
                    i18n: c.i18n
                }));
                dlg.close();
                toast(t('Category saved'));
                render();
            }
        });
        const dlg = dialog({
            title: c.id ? t('Edit category') : t('New category'), size: 'lg',
            body: [langTabs(lang => h('div', trField(c, c.i18n, 'name', 'name', t('Name'))(lang), trField(c, c.i18n, 'expiryTip', 'expiry_tip', t('General expiry information'), 5)(lang))),
                h('div.f-row', f(t('Order'), sort, t('Lower numbers come first.')))],
            actions: [btn(t('Cancel'), {kind: 'text', onclick: () => dlg.close()}), save],
        });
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
        const roleChip = u => u.role >= 10 ? chip(t('Master admin'), 'warn', 'shield') : u.role >= 9 ? chip(t('Administrator'), 'ok', 'shield') : u.role >= 5 ? chip(t('Content moderator'), 'ok', 'edit') : chip(t('User'), 'neutral');
        const table = h('div');

        function paint() {
            const n = norm(userState.q);
            const rows = d.users.filter(u => (!n || norm(u.name + ' ' + u.email).includes(n))
                && (!userState.role || (userState.role === 'disabled' ? u.status === 'disabled' : userState.role === '9' ? u.role >= 9 : userState.role === '5' ? u.role === 5 : u.role < 5)));
            table.replaceChildren(dataTable([
                {
                    key: 'name',
                    label: t('User'),
                    sort: u => u.name,
                    render: u => h('div.person', h('span.avatar', initials(u.name)), h('div', h('div.title', u.name + (u.isMe ? ' (' + t('you') + ')' : '')), h('div.sub', u.email)))
                },
                {key: 'role', label: t('Role'), sort: u => u.role, render: roleChip},
                {
                    key: 'status',
                    label: t('Status'),
                    sort: u => u.status,
                    render: u => [u.status === 'active' ? chip(t('Active'), 'ok') : chip(t('Disabled'), 'danger'), u.mustChangePassword ? h('div.sub', t('must change password')) : null]
                },
                {
                    key: 'login',
                    label: t('Sign-in'),
                    render: u => h('span.flag', h('span' + (u.hasPassword ? '.on' : ''), t('Password')), h('span' + (u.google ? '.on' : ''), 'Google'), h('span' + (u.savaccount ? '.on' : ''), 'SavAccount'))
                },
                {
                    key: 'created',
                    label: t('Registered'),
                    sort: u => u.createdAt || '',
                    render: u => [UI.fmtDateTime(u.createdAt).split(' ')[0], h('div.sub', openedBy(u.info))]
                },
                {key: 'used', label: t('Used on'), sort: u => usedOn(u.info), render: u => [usedOn(u.info), langsOf(u.info) ? h('div.sub', langsOf(u.info)) : null]},
                {
                    key: 'seen',
                    label: t('Last seen'),
                    sort: u => u.lastSeenAt || u.lastLoginAt || '',
                    render: u => UI.fmtDateTime(u.lastSeenAt || u.lastLoginAt)
                },
                {
                    key: 'hh',
                    label: t('Households'),
                    num: true,
                    sort: u => u.households,
                    render: u => String(u.households)
                },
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
                    ? t('You are the master admin: you manage users, content moderators and administrators and can hand over the master role (there is always exactly one).')
                    : t('As an administrator you manage users and content moderators. Only the master admin can appoint, edit or remove administrators.'),
                [btn(t('New user'), {icon: 'add', onclick: createUser})]),
            h('div.toolbar', searchInput(userState.q, t('Search name or email'), v => {
                    userState.q = v;
                    paint();
                }),
                sel([{value: '', label: t('All roles')}, {value: '1', label: t('Users')}, {
                    value: '5',
                    label: t('Content moderators')
                }, {value: '9', label: t('Administrators')}, {
                    value: 'disabled',
                    label: t('Disabled')
                }], userState.role, {
                    onchange: e => {
                        userState.role = e.target.value;
                        paint();
                    }
                }),
                h('span.meta', t('{n} users', {n: d.users.length}))),
            table);
    }

    function userMenu(u) {
        const items = [
            u.canManage ? {icon: 'edit', label: t('Edit'), onclick: () => editUser(u)} : null,
            u.canManage ? {
                icon: 'lock', label: t('Reset password'), onclick: async () => {
                    if (!await confirmDlg(t('Reset the password?'), t('{name} will be signed out of every device and will have to sign in with a temporary password.', {name: u.name}), t('Reset'))) return;
                    try {
                        const d = await Api.post('admin.user.reset_password', {id: u.id});
                        showPassword(t('Temporary password'), d.password, u.name);
                    } catch (e) {
                        toast(e.message, 'error');
                    }
                }
            } : null,
            me.isMaster && u.status === 'active' && !u.isMe ? {
                icon: 'shield',
                label: t('Make master admin'),
                onclick: () => transferMaster(u)
            } : null,
            u.canManage ? '-' : null,
            u.canManage ? {
                icon: 'delete', label: t('Delete account'), danger: true, onclick: async () => {
                    if (!await confirmDlg(t('Delete the account?'), t('The account of {name} ({email}) will be deleted permanently, together with the households where they are the only member.', {
                        name: u.name,
                        email: u.email
                    }), t('Delete'), true)) return;
                    try {
                        await Api.post('admin.user.delete', {id: u.id});
                        toast(t('Account deleted'));
                        render();
                    } catch (e) {
                        toast(e.message, 'error');
                    }
                }
            } : null,
        ].filter(Boolean);
        if (!items.length) return h('span.muted.small', u.isMe ? t('you') : '—');
        return menuBtn(items);
    }

    /** Roles the signed-in admin can assign: users and content moderators; administrators only by the master admin. */
    function roleOptions() {
        const o = [{value: 1, label: t('User')}, {value: 5, label: t('Content moderator')}];
        if (me.isMaster) o.push({value: 9, label: t('Administrator')});
        return o;
    }

    function showPassword(title, pw, who) {
        const d = dialog({
            title, size: 'sm',
            body: [h('p.text', t('Give {name} this temporary password: they will have to choose a new one at the first sign-in. It will not be shown again.', {name: who})),
                h('div.code-box', {style: {fontSize: '1.2rem', letterSpacing: '.08em'}}, pw)],
            actions: [btn(t('Copy'), {
                kind: 'text',
                icon: 'copy',
                onclick: () => navigator.clipboard.writeText(pw).then(() => toast(t('Copied'))).catch(() => {
                })
            }), btn(t('Done'), {onclick: () => d.close()})],
        });
    }

    function editUser(u) {
        const name = inp({value: u.name, maxlength: 80});
        const email = inp({
            type: 'email',
            value: u.email,
            readonly: true,
            disabled: true,
            title: t('The email can’t be changed.')
        }); // it identifies the account
        const status = sel([{value: 'active', label: t('Active')}, {
            value: 'disabled',
            label: t('Disabled (cannot sign in)')
        }], u.status);
        const role = sel(roleOptions(), u.role);
        const save = btn(t('Save'), {
            icon: 'save', onclick: async () => {
                await busy(save, () => Api.post('admin.user.update', {
                    id: u.id,
                    name: name.value,
                    status: status.value,
                    role: Number(role.value)
                }));
                dlg.close();
                toast(t('User updated'));
                render();
            }
        });
        const dlg = dialog({
            title: t('Edit user'),
            body: [f(t('Name'), name), f(t('Email'), email), h('div.f-row', f(t('Status'), status), u.role < 9 || me.isMaster ? f(t('Role'), role, t('Content moderators add and edit recipes and products; administrators also manage categories and users.')) : null)],
            actions: [btn(t('Cancel'), {kind: 'text', onclick: () => dlg.close()}), save],
        });
    }

    function createUser() {
        const name = inp({maxlength: 80});
        const email = inp({type: 'email', maxlength: 190});
        const role = sel(roleOptions(), 1);
        const save = btn(t('Create'), {
            icon: 'add', onclick: async () => {
                const d = await busy(save, () => Api.post('admin.user.create', {
                    name: name.value,
                    email: email.value,
                    role: Number(role.value)
                }));
                dlg.close();
                showPassword(t('Account created'), d.password, name.value);
                render();
            }
        });
        const dlg = dialog({
            title: t('New user'),
            body: [h('p.text', t('Users usually sign up by themselves from the app. Here you can create an account with a temporary password.')), f(t('Name'), name), f(t('Email'), email), f(t('Role'), role)],
            actions: [btn(t('Cancel'), {kind: 'text', onclick: () => dlg.close()}), save],
        });
    }

    function transferMaster(u) {
        const pw = inp({type: 'password', autocomplete: 'current-password'});
        const ok = btn(t('Hand over the role'), {
            kind: 'danger', icon: 'shield', onclick: async () => {
                await busy(ok, () => Api.post('admin.user.transfer_master', {id: u.id, password: pw.value}));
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

    // ================================================================ households

    async function vHouseholds() {
        const d = await Api.get('admin.households');
        counts.households = d.households.length;
        return h('div',
            pageHead(t('Households'), t('Households are the shared workspaces: every user has at least one and can invite other people. Only numbers are shown here, never the content.')),
            dataTable([
                {key: 'name', label: t('Household'), sort: x => x.name, render: x => h('div.title', x.name)},
                {
                    key: 'owner',
                    label: t('Owner'),
                    sort: x => x.owner || '',
                    render: x => [h('div', x.owner || '—'), h('div.sub', x.ownerEmail || '')]
                },
                {
                    key: 'members',
                    label: t('Members'),
                    num: true,
                    sort: x => x.members,
                    render: x => x.members > 1 ? chip(String(x.members), 'ok', 'group') : '1'
                },
                {key: 'spaces', label: t('Spaces'), num: true, sort: x => x.spaces, render: x => String(x.spaces)},
                {key: 'items', label: t('Products'), num: true, sort: x => x.items, render: x => String(x.items)},
                {key: 'lists', label: t('Lists'), num: true, sort: x => x.lists, render: x => String(x.lists)},
                {
                    key: 'created',
                    label: t('Created'),
                    sort: x => x.createdAt,
                    render: x => UI.fmtDateTime(x.createdAt).split(' ')[0]
                },
            ], d.households, {sortKey: 'created', sortDir: -1}));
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
        root.replaceChildren(h('div.adm-login', h('div.card-l',
            h('div.logo', h('img', {src: 'assets/icons/icon-color.png', alt: ''}), 'FoodTrack'),
            h('p.lead', t('Admin portal')),
            config.googleClientId ? gslot : null, sav,
            config.googleClientId || sav ? h('div.divider-text', t('or with your email')) : null,
            h('form', {
                onsubmit: async e => {
                    e.preventDefault();
                    err.hidden = true;
                    try {
                        await busy(sub, () => Api.post('auth.login', {
                            email: email.value,
                            password: pw.value
                        }, {silentAuth: true}));
                        start();
                    } catch (ex) {
                        showErr(ex.message);
                    }
                }
            }, f(t('Email'), email), f(t('Password'), pw), err, h('div.spacer'), sub),
            h('p.center', h('a', {href: './'}, t('Back to the app'))))));
        if (config.googleClientId) UI.googleButton(gslot, config.googleClientId, async credential => {
            try {
                await Api.post('auth.google', {credential}, {silentAuth: true});
                start();
            } catch (e) {
                if (window.Identity && Identity.handle(e)) return;
                showErr(e.code === 'needs_signup' ? t('No FoodTrack account uses this Google account.') : e.message);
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
        if (me.mustChangePassword) return loginForm(t('First change your temporary password from the app.'));
        TABS = ALL_TABS.filter(x => me.role >= x[3]);
        if (!me.isEditor) {
            root.replaceChildren(h('div.adm-login', h('div.card-l', h('div.logo', h('img', {
                    src: 'assets/icons/icon-color.png',
                    alt: ''
                }), t('Access denied')),
                h('p.lead', t('The portal is reserved to FoodTrack administrators.')), h('a.btn.btn-filled', {href: './'}, t('Back to the app')))));
            return;
        }
        render();
    }

    // SavAccount and the joining of accounts (../identity/): only existing accounts sign in here, new ones are created in the app
    if (window.Identity) Identity.setup({
        name: 'FoodTrack',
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
