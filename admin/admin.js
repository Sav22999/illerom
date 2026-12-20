/**
 * The admin area of Illerom (/admin/): signing in with a code by email, then Projects, People and Log. Everything comes
 * from api.php, which checks the administrator at every call; this file only draws.
 */
(() => {
    'use strict';
    const IT = document.documentElement.lang === 'it';
    const L = (it, en) => IT ? it : en;
    const main = document.getElementById('main');
    const LANG = new URLSearchParams(location.search).get('lang');

    // ---------------------------------------------------------------- little helpers

    function h(tag, attrs, ...kids) {
        const [name, ...cls] = tag.split('.');
        const el = document.createElement(name);
        if (cls.length) el.className = cls.join(' ');
        if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
            kids.unshift(attrs);
            attrs = null;
        }
        for (const [k, v] of Object.entries(attrs || {})) {
            if (v == null || v === false) continue;
            if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
            else el.setAttribute(k, v === true ? '' : v);
        }
        for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k instanceof Node ? k : String(k));
        return el;
    }

    const show = (...kids) => main.replaceChildren(...kids);
    const num = n => n == null ? '—' : Number(n).toLocaleString(IT ? 'it-IT' : 'en-GB');

    /** A date of the server (UTC, "Y-m-d H:i:s") as the reader's: today at 14:05, 3 Dec 2026… */
    function when(s) {
        if (!s) return '—';
        const d = new Date(String(s).replace(' ', 'T') + 'Z');
        if (isNaN(d)) return s;
        const today = new Date().toDateString() === d.toDateString();
        return today ? L('oggi ', 'today ') + d.toLocaleTimeString(IT ? 'it-IT' : 'en-GB', {hour: '2-digit', minute: '2-digit'})
            : d.toLocaleDateString(IT ? 'it-IT' : 'en-GB', {day: 'numeric', month: 'short', year: 'numeric'});
    }

    async function api(route, body, query) {
        const url = 'api.php?r=' + route + (LANG ? '&lang=' + LANG : '') + (query ? '&' + new URLSearchParams(query) : '');
        const init = body ? {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Illerom-Admin': '1'}, body: JSON.stringify(body)} : {};
        const r = await fetch(url, {credentials: 'same-origin', ...init});
        const d = await r.json().catch(() => ({ok: false, error: 'network'}));
        if (d.error === 'signed_out') {
            signIn();
            throw new Error('signed_out');
        }
        if (!d.ok) throw Object.assign(new Error(d.error || 'error'), {code: d.error});
        return d;
    }

    const ERR = {
        email: L('Scrivi un indirizzo email valido.', 'Write a valid email address.'),
        too_many: L('Troppi tentativi: riprova tra un quarto d’ora.', 'Too many attempts: try again in a quarter of an hour.'),
        mail: L('Non è stato possibile mandare l’email. Controlla le impostazioni SMTP del sito.', 'The email could not be sent. Check the SMTP settings of the site.'),
        code: L('Il codice non è giusto.', 'The code is not right.'),
        expired: L('Il codice è scaduto: chiedine un altro.', 'The code has expired: ask for another one.'),
        not_ready: L('L’area admin non è ancora configurata: manca admin/credentials.php.', 'The admin area is not set up yet: admin/credentials.php is missing.'),
        is_admin: L('È un amministratore di quel progetto: gestiscilo dal suo pannello.', 'This is an administrator of that project: manage it from its own panel.'),
        db: L('Il database del progetto non risponde.', 'The database of the project does not answer.'),
    };
    const errText = e => ERR[e.code] || L('Qualcosa è andato storto: ', 'Something went wrong: ') + e.message;
    const alertBox = (text, variant = 'danger') => h('sav-alert', {variant, open: true}, text);
    const spinner = () => h('p.loading', h('sav-spinner'), L('Carico…', 'Loading…'));

    // ---------------------------------------------------------------- signing in

    function signIn() {
        document.getElementById('tabs').hidden = true;
        document.getElementById('who').hidden = true;
        const msg = h('div.msg');
        const email = h('sav-input', {label: L('Email', 'Email'), type: 'email', autocomplete: 'email', inputmode: 'email', required: true});
        const code = h('sav-input', {label: L('Codice di 6 cifre', '6-digit code'), inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6'});
        const send = h('sav-button', {variant: 'primary', block: true}, L('Mandami il codice', 'Send me the code'));
        const enter = h('sav-button', {variant: 'primary', block: true}, L('Entra', 'Sign in'));
        const back = h('button.link', {type: 'button'}, L('Usa un altro indirizzo', 'Use another address'));
        const step2 = h('div.step', {hidden: true}, h('p.lede', ''), code, enter, back);
        const step1 = h('div.step', email, send);

        async function ask() {
            msg.replaceChildren();
            send.loading = true;
            try {
                const d = await api('code', {email: email.value.trim()});
                step2.querySelector('.lede').textContent = L(`Se ${email.value.trim()} è un amministratore di Illerom, gli è arrivato un codice: vale ${d.minutes} minuti.`,
                    `If ${email.value.trim()} is an administrator of Illerom, a code is on its way: it works for ${d.minutes} minutes.`);
                step1.hidden = true;
                step2.hidden = false;
                setTimeout(() => code.focus(), 50);
            } catch (e) {
                msg.replaceChildren(alertBox(errText(e)));
            }
            send.loading = false;
        }

        async function verify() {
            msg.replaceChildren();
            enter.loading = true;
            try {
                await api('verify', {code: code.value});
                start();
            } catch (e) {
                msg.replaceChildren(alertBox(errText(e)));
            }
            enter.loading = false;
        }

        send.addEventListener('click', ask);
        enter.addEventListener('click', verify);
        email.addEventListener('keydown', e => e.key === 'Enter' && ask());
        code.addEventListener('keydown', e => e.key === 'Enter' && verify());
        back.addEventListener('click', () => {
            step2.hidden = true;
            step1.hidden = false;
        });
        show(h('section.signin',
            h('h1', L('Area admin', 'Admin area')),
            h('p.muted', L('Un posto solo per gli account e i pannelli di tutti i progetti di Illerom.', 'One place for the accounts and the panels of every project of Illerom.')),
            msg, step1, step2));
        setTimeout(() => email.focus(), 50);
    }

    // ---------------------------------------------------------------- projects

    let projects = null;

    const stat = (label, value, note) => h('div.stat', h('b', num(value)), h('span', label), note ? h('small', note) : null);

    function adminChips(p) {
        if (!p.admins.length) return h('p.muted.small', L('Nessun amministratore', 'No administrators'));
        return h('ul.chips', p.admins.map(a => h('li.chip' + (a.missing ? '.missing' : ''), {title: a.missing ? L('Nessun account con questo indirizzo', 'No account with this address') : a.email},
            h('span', a.name || a.email), a.role ? h('em', a.role) : null)));
    }

    const STATE = {up: L('Funziona', 'Working'), degraded: L('Rallentato', 'Degraded'), down: L('Non risponde', 'Down'), unknown: L('Controllo…', 'Checking…')};

    /** The dot of a project: down when its database does not answer here, else what /api/status/ says (it comes later). */
    function stateOf(p, status) {
        const dot = p.db !== 'up' ? 'down' : (status?.[p.slug]?.status || 'unknown');
        return h('span.state.' + dot, {'data-slug': p.slug}, STATE[dot] || dot);
    }

    function projectCard(p) {
        const s = p.stats;
        return h('article.card', {style: `--accent:${p.accent}`},
            h('header',
                h('img', {src: `/assets/projects/${p.slug}.png`, alt: '', width: 48, height: 48}),
                h('div', h('h2', p.name), stateOf(p)),
                h('sav-button', {href: p.url, appearance: 'outline', size: 'sm', target: '_blank'}, L('Apri', 'Open'))),
            s ? h('div.stats',
                    stat(L('Account', 'Accounts'), s.accounts),
                    stat(L('Nuovi in 7 giorni', 'New in 7 days'), s.new7),
                    stat(L('Attivi in 7 giorni', 'Active in 7 days'), s.active7),
                    stat(L('Disattivati', 'Disabled'), s.disabled),
                    stat(L('Da confermare', 'Unconfirmed'), s.unverified))
                : h('p.warn', p.db === 'missing' ? L('Nessun database configurato qui.', 'No database set up here.') : L('Il database non risponde.', 'The database does not answer.')),
            h('h3', L('Amministratori', 'Administrators')), adminChips(p),
            h('h3', L('Il suo pannello', 'Its own panel')),
            p.panel ? h('ul.links', p.sections.map(x => h('li', h('a', {href: x.href, target: '_blank', rel: 'noopener'}, x.label, ' ↗'))))
                : h('p.muted.small', L('Non ha un pannello suo: i suoi account si gestiscono da Persone.', 'It has no panel of its own: its accounts are managed from People.')),
            h('p.more', h('a', {href: `/${IT ? 'it' : 'en'}/projects/${p.slug}/`, target: '_blank', rel: 'noopener'}, L('Pagina sul portale', 'Page on the portal'))));
    }

    async function viewProjects() {
        show(spinner());
        try {
            const d = await api('overview');
            projects = d.projects;
            const sum = k => d.projects.reduce((a, p) => a + (p.stats?.[k] || 0), 0);
            const health = h('div.stat', h('b', '…'), h('span', L('controllo i servizi', 'checking the services')),
                h('small', h('a', {href: `/${IT ? 'it' : 'en'}/status/`, target: '_blank'}, L('Stato dei servizi', 'Service status'))));
            show(
                h('section.head',
                    h('h1', L('Progetti', 'Projects')),
                    h('p.muted', L(`${d.projects.length} progetti con account. I numeri vengono dai loro database; per contenuti, economia e cancellazioni c’è il pannello di ciascuno.`,
                        `${d.projects.length} projects with accounts. The numbers come from their databases; for content, economy and deletions each has its own panel.`))),
                h('div.totals',
                    stat(L('Account in tutto', 'Accounts in all'), sum('accounts')),
                    stat(L('Nuovi in 7 giorni', 'New in 7 days'), sum('new7')),
                    stat(L('Attivi in 7 giorni', 'Active in 7 days'), sum('active7')),
                    health),
                h('div.grid', d.projects.map(p => projectCard(p))));
            // the services of every project, checked by the status page (up to a minute old): drawn when they arrive
            const status = await fetch('/api/status/').then(r => r.json()).catch(() => null);
            if (!main.contains(health)) return;
            for (const p of d.projects) main.querySelector(`.state[data-slug="${p.slug}"]`)?.replaceWith(stateOf(p, status?.projects));
            const down = d.projects.filter(p => p.db !== 'up' || status?.projects?.[p.slug]?.status === 'down').length;
            health.classList.toggle('bad', !!down);
            health.querySelector('b').textContent = !status ? '?' : down ? num(down) : '✓';
            health.querySelector('span').textContent = !status ? L('stato non disponibile', 'status not available') : down ? L('con problemi', 'with problems') : L('tutto funziona', 'all working');
        } catch (e) {
            if (e.message !== 'signed_out') show(alertBox(errText(e)));
        }
    }

    // ---------------------------------------------------------------- people

    let lastQuery = '';

    function accountRow(a, refresh) {
        const p = projects?.find(x => x.slug === a.project);
        const usersTab = p?.sections.find(s => /users|players/.test(s.href))?.href || p?.panel;
        const act = async (action, btn) => {
            if (action === 'disable' && !confirm(L(`Disattivare ${a.email} in ${p?.name || a.project}? Esce ovunque e non può più accedere finché non lo riattivi.`,
                `Disable ${a.email} in ${p?.name || a.project}? It is signed out everywhere and cannot sign in until you enable it again.`))) return;
            btn.loading = true;
            try {
                await api('account', {project: a.project, id: a.id, action});
                refresh();
            } catch (e) {
                btn.loading = false;
                alert(errText(e));
            }
        };
        const btn = (label, action, variant) => {
            const b = h('sav-button', {size: 'sm', appearance: 'outline', variant});
            b.append(label);
            b.addEventListener('click', () => act(action, b));
            return b;
        };
        return h('li.acc' + (a.status !== 'active' ? '.off' : ''), {style: p ? `--accent:${p.accent}` : null},
            h('img', {src: `/assets/projects/${a.project}.png`, alt: '', width: 32, height: 32}),
            h('div.acc-main',
                h('p', h('b', p?.name || a.project), a.name ? ' · ' + a.name : '', a.role ? h('em.role', a.role) : null,
                    a.status !== 'active' ? h('em.off', L('disattivato', 'disabled')) : null, !a.verified ? h('em.warn', L('da confermare', 'unconfirmed')) : null),
                h('p.small.muted', L('Creato ', 'Created ') + when(a.created), ' · ', L('ultimo accesso ', 'last sign-in ') + when(a.lastLogin),
                    a.seen ? [' · ', L('visto ', 'seen ') + when(a.seen)] : '',
                    a.google ? ' · Google' : '', a.savaccount ? ' · SavAccount' : '')),
            h('div.acc-act',
                a.status === 'active' ? (a.admin ? null : btn(L('Disattiva', 'Disable'), 'disable', 'danger')) : btn(L('Riattiva', 'Enable'), 'enable'),
                btn(L('Disconnetti ovunque', 'Sign out everywhere'), 'signout'),
                usersTab ? h('a.small', {href: usersTab, target: '_blank', rel: 'noopener'}, L('Nel suo pannello ↗', 'In its panel ↗')) : null));
    }

    async function viewPeople() {
        const out = h('div.results');
        const q = h('sav-input', {label: L('Cerca per email, nome o username', 'Search by email, name or username'), type: 'search', clearable: true, value: lastQuery});
        const go = h('sav-button', {variant: 'primary'}, L('Cerca', 'Search'));
        async function run() {
            lastQuery = q.value.trim();
            history.replaceState(null, '', '#people' + (lastQuery ? '/' + encodeURIComponent(lastQuery) : ''));
            if (lastQuery.length < 2) {
                out.replaceChildren(h('p.muted', L('Scrivi almeno 2 caratteri.', 'Write at least 2 characters.')));
                return;
            }
            out.replaceChildren(spinner());
            try {
                if (!projects) projects = (await api('overview')).projects;
                const d = await api('people', null, {q: lastQuery});
                const byEmail = new Map();
                for (const a of d.people) {
                    const k = a.email.toLowerCase();
                    byEmail.set(k, [...(byEmail.get(k) || []), a]);
                }
                out.replaceChildren(
                    d.errors.length ? alertBox(L('Non ho potuto cercare in: ', 'Could not search in: ') + d.errors.join(', '), 'warning') : '',
                    h('p.muted', byEmail.size ? L(`${byEmail.size} persone, ${d.people.length} account`, `${byEmail.size} people, ${d.people.length} accounts`) : L('Nessun account trovato.', 'No account found.')),
                    ...[...byEmail].map(([email, list]) => h('article.person',
                        h('h2', email, h('span.count', L(`${list.length} ${list.length === 1 ? 'progetto' : 'progetti'}`, `${list.length} ${list.length === 1 ? 'project' : 'projects'}`))),
                        h('ul.accs', list.map(a => accountRow(a, run))))));
            } catch (e) {
                if (e.message !== 'signed_out') out.replaceChildren(alertBox(errText(e)));
            }
        }
        go.addEventListener('click', run);
        q.addEventListener('keydown', e => e.key === 'Enter' && run());
        show(h('section.head', h('h1', L('Persone', 'People')),
                h('p.muted', L('Una ricerca negli account di tutti i progetti. Gli account degli amministratori di un progetto si gestiscono dal suo pannello.',
                    'One search in the accounts of every project. The accounts of the administrators of a project are managed from its own panel.'))),
            h('div.search', q, go), out);
        if (lastQuery) run();
        setTimeout(() => q.focus(), 50);
    }

    // ---------------------------------------------------------------- log

    const ACTIONS = {
        signin: L('è entrato nell’area admin', 'signed in to the admin area'), disable: L('ha disattivato', 'disabled'),
        enable: L('ha riattivato', 'enabled'), signout: L('ha disconnesso ovunque', 'signed out everywhere'),
    };

    async function viewLog() {
        show(spinner());
        try {
            const [d] = await Promise.all([api('log'), projects ? null : api('overview').then(x => projects = x.projects)]);
            const name = s => projects?.find(p => p.slug === s)?.name || s;
            show(h('section.head', h('h1', L('Registro', 'Log')),
                    h('p.muted', L('Quello che hanno fatto gli amministratori: qui e nei progetti che tengono un registro (i giochi, ThinkHop, Forkville, SavAwards).',
                        'What administrators did: here and in the projects that keep a log (the games, ThinkHop, Forkville, SavAwards).'))),
                d.items.length ? h('ol.log', d.items.map(x => h('li',
                    h('time', when(x.at)),
                    x.project ? h('img', {src: `/assets/projects/${x.project}.png`, alt: name(x.project), title: name(x.project), width: 24, height: 24}) : h('span.mark-sm', '★'),
                    h('p', h('b', x.admin || '—'), ' ', x.where === 'illerom' ? (ACTIONS[x.action] || x.action) : h('code', x.action),
                        x.target ? [' ', h('b', x.target)] : '', x.project && x.where === 'illerom' ? L(' in ', ' in ') + name(x.project) : '',
                        x.where === 'illerom' ? h('em.via', L('da qui', 'from here')) : '',
                        x.detail && x.detail !== '{}' ? h('small', x.detail) : '')))) : h('p.muted', L('Ancora niente.', 'Nothing yet.')));
        } catch (e) {
            if (e.message !== 'signed_out') show(alertBox(errText(e)));
        }
    }

    // ---------------------------------------------------------------- the frame

    const VIEWS = {projects: viewProjects, people: viewPeople, log: viewLog};

    function route() {
        const [name, arg] = location.hash.slice(1).split('/');
        const tab = VIEWS[name] ? name : 'projects';
        if (tab === 'people' && arg) lastQuery = decodeURIComponent(arg);
        for (const a of document.querySelectorAll('#tabs a')) a.toggleAttribute('aria-current', a.dataset.tab === tab);
        if (a11yReady) main.focus({preventScroll: true});
        a11yReady = true;
        VIEWS[tab]();
    }

    let a11yReady = false;
    let started = false;

    async function start() {
        let me;
        try {
            me = await api('me');
        } catch (e) {
            return show(alertBox(errText(e)));
        }
        if (!me.ready) return show(h('section.signin', h('h1', L('Area admin', 'Admin area')), alertBox(ERR.not_ready, 'warning')));
        if (!me.email) return signIn();
        document.getElementById('who-email').textContent = me.email;
        document.getElementById('who').hidden = false;
        document.getElementById('tabs').hidden = false;
        if (!started) window.addEventListener('hashchange', route);
        started = true;
        route();
    }

    document.getElementById('signout').addEventListener('click', async () => {
        await api('signout', {}).catch(() => null);
        location.hash = '';
        signIn();
    });
    start();
})();
