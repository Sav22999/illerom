/**
 * The admin area of Illerom (/admin/): signing in with a code by email or with SavAccount, then Projects, People and Log. Everything comes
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
        denied: L('Questo account SavAccount non è di un amministratore di Illerom.', 'This SavAccount is not one of an administrator of Illerom.'),
        cancelled: L('Accesso con SavAccount annullato.', 'Signing in with SavAccount was cancelled.'),
        failed: L('SavAccount non ha confermato l’accesso: riprova.', 'SavAccount did not confirm the sign-in: try again.'),
        not_ready: L('L’area admin non è ancora configurata: manca admin/credentials.php.', 'The admin area is not set up yet: admin/credentials.php is missing.'),
        is_admin: L('È un amministratore di quel progetto: gestiscilo dal suo pannello.', 'This is an administrator of that project: manage it from its own panel.'),
        db: L('Il database del progetto non risponde.', 'The database of the project does not answer.'),
    };
    const errText = e => ERR[e.code] || L('Qualcosa è andato storto: ', 'Something went wrong: ') + e.message;
    const alertBox = (text, variant = 'danger') => h('sav-alert', {variant}, text);
    const spinner = () => h('p.loading', h('sav-spinner'), L('Carico…', 'Loading…'));
    const ICON_SEARCH = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
    const svg = html => {
        const t = document.createElement('template');
        t.innerHTML = html;
        return t.content.firstChild;
    };
    /** The head of a page, as the pages of the portal have it. */
    const head = (title, lede) => h('section.wrap.sthead', h('h1', title), lede ? h('p.lede', lede) : null);
    const body = (...kids) => h('section.wrap.adm', ...kids);

    /** A question in a dialog of SavComponents (the sheet on a phone): resolves true when confirmed. */
    function ask(title, text, label, danger = true) {
        return new Promise(res => {
            let yes = false;
            const d = h('sav-dialog', {label: title, 'sheet-on-mobile': true, style: '--width:min(27rem, calc(100vw - 2rem))'}, h('p.adm-dlg', text));
            const no = h('sav-button', {slot: 'footer', appearance: 'outline'}, L('Annulla', 'Cancel'));
            const ok = h('sav-button', {slot: 'footer', variant: danger ? 'danger' : 'primary'}, label);
            no.addEventListener('click', () => d.hide());
            ok.addEventListener('click', () => {
                yes = true;
                d.hide();
            });
            d.append(no, ok);
            d.addEventListener('sav-after-hide', e => {
                if (e.target !== d) return;
                d.remove();
                res(yes);
            });
            document.body.append(d);
            customElements.whenDefined('sav-dialog').then(() => d.show());
        });
    }

    /** A note that goes away by itself, at the bottom (the toast of SavComponents). */
    function note(text, variant = 'danger') {
        if (window.Sav?.toast) window.Sav.toast(text, {variant, duration: 6000, closable: true});
        else main.prepend(alertBox(text, variant));
    }

    // ---------------------------------------------------------------- signing in

    let me = {};
    // back from SavAccount: ?sav=in|denied|cancelled|expired|failed (then the address is cleaned)
    const savBack = new URLSearchParams(location.search).get('sav');
    if (savBack) history.replaceState(null, '', location.pathname + (LANG ? '?lang=' + LANG : '') + location.hash);

    function signIn() {
        document.getElementById('tabs').hidden = true;
        document.getElementById('who').hidden = true;
        const msg = h('div.msg');
        const email = h('sav-input', {label: L('Email', 'Email'), type: 'email', autocomplete: 'email', inputmode: 'email', required: true});
        const code = h('sav-input', {label: L('Codice di 6 cifre', '6-digit code'), inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6'});
        const send = h('sav-button', {variant: 'primary', block: true}, L('Mandami il codice', 'Send me the code'));
        const enter = h('sav-button', {variant: 'primary', block: true}, L('Entra', 'Sign in'));
        const back = h('button.link', {type: 'button'}, L('Usa un altro indirizzo', 'Use another address'));
        const step2 = h('div.adm-step', {hidden: true}, h('p.sent', ''), code, enter, back);
        const step1 = h('div.adm-step', email, send);
        const sav = me.savaccount ? h('div.adm-sav',
            h('p.or', h('span', L('oppure', 'or'))),
            h('a.sav-btn', {href: 'api.php?r=sav.start' + (LANG ? '&lang=' + LANG : '')},
                h('img', {src: '/identity/savaccount.svg', alt: '', width: 20, height: 20}), L('Continua con SavAccount', 'Continue with SavAccount'))) : null;

        async function ask() {
            msg.replaceChildren();
            send.loading = true;
            try {
                const d = await api('code', {email: email.value.trim()});
                step2.querySelector('.sent').textContent = L(`Se ${email.value.trim()} è un amministratore di Illerom, gli è arrivato un codice: vale ${d.minutes} minuti.`,
                    `If ${email.value.trim()} is an administrator of Illerom, a code is on its way: it works for ${d.minutes} minutes.`);
                step1.hidden = true;
                if (sav) sav.hidden = true;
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
            if (sav) sav.hidden = false;
        });
        if (savBack && savBack !== 'in') msg.replaceChildren(alertBox(ERR[savBack] || ERR.failed));
        show(head(L('Area admin', 'Admin area'), L('Un posto solo per gli account e i pannelli di tutti i progetti di Illerom.', 'One place for the accounts and the panels of every project of Illerom.')),
            body(h('sav-card.signin', msg, step1, sav, step2)));
        setTimeout(() => email.focus(), 50);
    }

    // ---------------------------------------------------------------- projects

    let projects = null;
    const STATE = {up: L('Funziona', 'Working'), degraded: L('Rallentato', 'Degraded'), down: L('Non risponde', 'Down'), unknown: L('Controllo…', 'Checking…'),
        missing: L('Senza database', 'No database'), nostatus: L('Stato sconosciuto', 'Status unknown')};

    /** The state of a project, with the leaning dot of the status page: its database here, then /api/status/. */
    function stateOf(p, status) {
        const st = p.db === 'missing' ? 'missing' : p.db !== 'up' ? 'down' : status === undefined ? 'unknown' : (status?.[p.slug]?.status || 'nostatus');
        return h('span.plevel.adm-state', {'data-status': ['missing', 'nostatus'].includes(st) ? 'unknown' : st, 'data-slug': p.slug}, h('i.dot', {'aria-hidden': 'true'}), STATE[st] || st);
    }

    const num2 = (label, value) => h('div', h('dt', label), h('dd', num(value)));

    function adminChips(p) {
        if (!p.admins.length) return h('p.adm-none', L('Nessun amministratore', 'No administrators'));
        return h('ul.adm-chips', p.admins.map(a => h('li', {title: a.missing ? L('Nessun account con questo indirizzo', 'No account with this address') : a.email},
            h('sav-badge', {appearance: a.missing ? 'outline' : 'soft', variant: 'neutral'}, (a.name || a.email) + (a.role ? ' · ' + a.role : '')))));
    }

    function projectCard(p) {
        const s = p.stats;
        return h('li.item', h('sav-card.pj', h('div.pj-in.cat-' + p.cat,
            h('div.pj-top',
                h('span.pj-icon', h('img', {src: `/assets/projects/${p.slug}.png`, alt: '', width: 72, height: 72, loading: 'lazy'})),
                stateOf(p)),
            h('div.pj-body',
                h('p.pj-kind', p.kind),
                h('h3', p.name),
                s ? h('dl.adm-nums',
                        num2(L('Account', 'Accounts'), s.accounts), num2(L('Nuovi 7 gg', 'New 7 d'), s.new7), num2(L('Attivi 7 gg', 'Active 7 d'), s.active7),
                        num2(L('Disattivati', 'Disabled'), s.disabled), num2(L('Da confermare', 'Unconfirmed'), s.unverified))
                    : p.db === 'missing' ? h('p.adm-none', L('Nessun database configurato in credentials.php.', 'No database set up in credentials.php.'))
                    : h('p.adm-warn', p.db === 'error' ? L('Il database risponde, ma la lettura non è riuscita', 'The database answers, but reading it failed') : L('Il database non risponde', 'The database does not answer'),
                        p.problem ? ` (${p.problem}).` : '.'),
                h('p.adm-label', L('Amministratori', 'Administrators')), adminChips(p),
                h('p.adm-label', L('Il suo pannello', 'Its own panel')),
                p.panel ? h('ul.adm-links', p.sections.map(x => h('li', h('a', {href: x.href, target: '_blank', rel: 'noopener'}, x.label, ' ↗'))))
                    : h('p.adm-none', L('Non ne ha uno: i suoi account si gestiscono da Persone.', 'It has none: its accounts are managed from People.'))),
            h('div.pj-foot',
                h('a.adm-page', {href: `/${IT ? 'it' : 'en'}/projects/${p.slug}/`, target: '_blank', rel: 'noopener'}, L('Pagina sul portale', 'Page on the portal')),
                h('sav-button.go', {size: 'sm', appearance: 'soft', href: p.url, target: '_blank'}, p.open)))));
    }

    async function viewProjects() {
        show(head(L('Progetti', 'Projects')), body(spinner()));
        try {
            const d = await api('overview');
            projects = d.projects;
            const sum = k => d.projects.reduce((a, p) => a + (p.stats?.[k] || 0), 0);
            const health = h('li.stat.stat-3.adm-health', h('b', '…'), h('span', L('controllo i servizi', 'checking the services')));
            show(
                head(L('Progetti', 'Projects'), L(`${d.projects.length} progetti con account. I numeri vengono dai loro database; contenuti, economia e cancellazioni restano nel pannello di ciascuno.`,
                    `${d.projects.length} projects with accounts. The numbers come from their databases; content, economy and deletions stay in the panel of each.`)),
                body(
                    h('ul.stats.adm-stats',
                        h('li.stat.stat-0', h('b', num(sum('accounts'))), h('span', L('account in tutto', 'accounts in all'))),
                        h('li.stat.stat-1', h('b', num(sum('new7'))), h('span', L('nuovi in 7 giorni', 'new in 7 days'))),
                        h('li.stat.stat-2', h('b', num(sum('active7'))), h('span', L('attivi in 7 giorni', 'active in 7 days'))),
                        health),
                    h('p.adm-statuslink', h('a', {href: `/${IT ? 'it' : 'en'}/status/`, target: '_blank'}, L('Stato dei servizi', 'Service status'), ' ↗')),
                    h('ul.grid.adm-grid', d.projects.map(projectCard))));
            // the services of every project, checked by the status page (up to a minute old): drawn when they arrive
            const status = await fetch('/api/status/').then(r => r.json()).catch(() => null);
            if (!main.contains(health)) return;
            for (const p of d.projects) main.querySelector(`.adm-state[data-slug="${p.slug}"]`)?.replaceWith(stateOf(p, status?.projects || null));
            const down = d.projects.filter(p => ['down', 'error'].includes(p.db) || status?.projects?.[p.slug]?.status === 'down').length;
            health.querySelector('b').textContent = !status ? '?' : down ? num(down) : '✓';
            health.querySelector('span').textContent = !status ? L('stato non disponibile', 'status not available') : down ? L('con problemi', 'with problems') : L('tutto funziona', 'all working');
        } catch (e) {
            if (e.message !== 'signed_out') show(head(L('Progetti', 'Projects')), body(alertBox(errText(e))));
        }
    }

    // ---------------------------------------------------------------- people

    let lastQuery = '';

    function accountRow(a, refresh) {
        const p = projects?.find(x => x.slug === a.project);
        const usersTab = p?.sections.find(s => /users|players/.test(s.href))?.href || p?.panel;
        const act = async (action, btn) => {
            if (action === 'disable' && !await ask(L('Disattivare l’account?', 'Disable the account?'), L(`${a.email} in ${p?.name || a.project} esce ovunque e non può più accedere finché non lo riattivi.`,
                `${a.email} in ${p?.name || a.project} is signed out everywhere and cannot sign in until you enable it again.`), L('Disattiva', 'Disable'))) return;
            if (action === 'signout' && !await ask(L('Disconnettere ovunque?', 'Sign out everywhere?'), L(`${a.email} dovrà accedere di nuovo a ${p?.name || a.project} su tutti i dispositivi.`,
                `${a.email} will have to sign in to ${p?.name || a.project} again on every device.`), L('Disconnetti', 'Sign out'), false)) return;
            btn.loading = true;
            try {
                await api('account', {project: a.project, id: a.id, action});
                refresh();
            } catch (e) {
                btn.loading = false;
                note(errText(e));
            }
        };
        const btn = (label, action, variant) => {
            const b = h('sav-button', {size: 'sm', appearance: 'outline', variant});
            b.append(label);
            b.addEventListener('click', () => act(action, b));
            return b;
        };
        return h('li.adm-acc' + (a.status !== 'active' ? '.off' : ''),
            h('span.picon.cat-' + (p?.cat || 'games'), h('img', {src: `/assets/projects/${a.project}.png`, alt: '', width: 64, height: 64})),
            h('div.adm-acc-main',
                h('p.adm-acc-name', h('b', p?.name || a.project), a.name ? h('span', a.name) : null,
                    a.role ? h('sav-badge', {appearance: 'soft', variant: 'neutral'}, a.role) : null,
                    a.status !== 'active' ? h('sav-badge', {appearance: 'soft', variant: 'danger'}, L('disattivato', 'disabled')) : null,
                    !a.verified ? h('sav-badge', {appearance: 'soft', variant: 'warning'}, L('da confermare', 'unconfirmed')) : null),
                h('p.adm-acc-facts', L('Creato ', 'Created ') + when(a.created), ' · ', L('ultimo accesso ', 'last sign-in ') + when(a.lastLogin),
                    a.seen ? ' · ' + L('visto ', 'seen ') + when(a.seen) : '', a.google ? ' · Google' : '', a.savaccount ? ' · SavAccount' : '')),
            h('div.adm-acc-act',
                a.status === 'active' ? (a.admin ? null : btn(L('Disattiva', 'Disable'), 'disable', 'danger')) : btn(L('Riattiva', 'Enable'), 'enable'),
                btn(L('Disconnetti ovunque', 'Sign out everywhere'), 'signout'),
                usersTab ? h('a.adm-out', {href: usersTab, target: '_blank', rel: 'noopener'}, L('Nel suo pannello ↗', 'In its panel ↗')) : null));
    }

    /** Everybody at once, or who matches what is written, while it is written: a person is an address, with its accounts. */
    async function viewPeople() {
        const PAGE = 40;
        const out = h('div.adm-results');
        const count = h('p.count.adm-count', {role: 'status', 'aria-live': 'polite'});
        const q = h('sav-input.find', {label: L('Cerca per email, nome o username', 'Search by email, name or username'), type: 'search', clearable: true, value: lastQuery},
            h('span', {slot: 'prefix'}, svg(ICON_SEARCH)));
        let seq = 0, timer = 0;
        const n = (x, one, many) => `${num(x)} ${x === 1 ? one : many}`;

        function draw(d, people, shown) {
            const more = h('sav-button', {appearance: 'outline'}, L('Mostra altri', 'Show more'));
            more.addEventListener('click', () => draw(d, people, shown + PAGE));
            const t = d.total;
            count.textContent = !t.accounts ? (lastQuery ? L('Nessun account trovato.', 'No account found.') : L('Ancora nessun account.', 'No accounts yet.'))
                : (lastQuery ? L('Risultati: ', 'Found ') : '') + L(`${n(t.people, 'persona', 'persone')}, ${n(t.accounts, 'account', 'account')}`, `${n(t.people, 'person', 'people')}, ${n(t.accounts, 'account', 'accounts')}`)
                + (people.length > shown || d.more ? L(` · ne vedi ${num(Math.min(shown, people.length))}`, ` · ${num(Math.min(shown, people.length))} shown`) : '');
            out.replaceChildren(
                d.errors.length ? alertBox(L('Non ho potuto leggere: ', 'Could not read: ') + d.errors.join(', '), 'warning') : '',
                ...people.slice(0, shown).map(([email, list]) => h('sav-card.adm-person',
                    h('h2', email, h('span.adm-many', L(n(list.length, 'progetto', 'progetti'), n(list.length, 'project', 'projects')))),
                    h('ul.adm-accs', list.map(a => accountRow(a, run))))),
                people.length > shown ? h('p.adm-more', more) : '',
                people.length <= shown && d.more ? h('p.adm-none', L('Sono i più recenti: scrivi qualcosa per trovare gli altri.', 'These are the most recent: write something to find the others.')) : '');
        }

        async function run() {
            clearTimeout(timer);
            lastQuery = q.value.trim();
            history.replaceState(null, '', '#people' + (lastQuery ? '/' + encodeURIComponent(lastQuery) : ''));
            const mine = ++seq;
            out.setAttribute('aria-busy', 'true');
            if (!out.childElementCount) out.replaceChildren(spinner());
            try {
                if (!projects) projects = (await api('overview')).projects;
                const d = await api('people', null, lastQuery ? {q: lastQuery} : null);
                if (mine !== seq) return; // something newer was written meanwhile
                const byEmail = new Map();
                for (const a of d.people) {
                    const k = a.email.toLowerCase();
                    byEmail.set(k, [...(byEmail.get(k) || []), a]);
                }
                // the most recent first: last sign-in, or else when the account was made
                const last = list => list.reduce((m, a) => (a.lastLogin || a.created || '') > m ? (a.lastLogin || a.created || '') : m, '');
                draw(d, [...byEmail].sort((a, b) => last(b[1]).localeCompare(last(a[1]))), PAGE);
            } catch (e) {
                if (mine === seq && e.message !== 'signed_out') out.replaceChildren(alertBox(errText(e)));
            }
            if (mine === seq) out.removeAttribute('aria-busy');
        }

        q.addEventListener('input', () => {
            clearTimeout(timer);
            timer = setTimeout(run, 250);
        });
        q.addEventListener('keydown', e => e.key === 'Enter' && run());
        show(head(L('Persone', 'People'), L('Gli account di tutti i progetti, raccolti per indirizzo email. Gli amministratori di un progetto si gestiscono dal suo pannello.',
                'The accounts of every project, gathered by email address. The administrators of a project are managed from its own panel.')),
            body(h('div.adm-search', q), count, out));
        run();
        // on a phone the keyboard would hide the list: the field waits to be touched
        if (matchMedia('(hover: hover)').matches) setTimeout(() => q.focus(), 50);
    }

    // ---------------------------------------------------------------- log

    const ACTIONS = {
        signin: L('è entrato nell’area admin', 'signed in to the admin area'), 'signin.sav': L('è entrato nell’area admin con SavAccount', 'signed in to the admin area with SavAccount'),
        disable: L('ha disattivato', 'disabled'), enable: L('ha riattivato', 'enabled'), signout: L('ha disconnesso ovunque', 'signed out everywhere'),
    };

    /** What a project wrote in its log, in words: "user.delete" → "ha eliminato l’account", "sessions" → "ha disconnesso"… */
    const VERB = {
        save: L('ha salvato', 'saved'), update: L('ha modificato', 'changed'), create: L('ha creato', 'created'), delete: L('ha eliminato', 'deleted'),
        sort: L('ha riordinato', 'reordered'), rename: L('ha rinominato', 'renamed'), image: L('ha caricato l’immagine di', 'uploaded the picture of'),
        reset_password: L('ha mandato il link per la password a', 'sent the password link to'), reset_link: L('ha mandato il link per la password a', 'sent the password link to'),
        signout: L('ha disconnesso ovunque', 'signed out everywhere'), sessions: L('ha disconnesso ovunque', 'signed out everywhere'),
        transfer_master: L('ha passato il ruolo master a', 'handed the master role to'), status: L('ha cambiato lo stato di', 'changed the status of'),
        void: L('ha annullato una partita di', 'voided a game of'), testers: L('ha preparato gli account di prova', 'set up the test accounts'),
        points: L('ha cambiato i punti di', 'changed the points of'), report: L('ha gestito una segnalazione di', 'handled a report of'),
        decide: L('ha risposto a', 'answered'), close: L('ha chiuso', 'closed'),
    };
    const THING = {
        user: '', product: L('un prodotto', 'a product'), category: L('una categoria', 'a category'), recipe: L('una ricetta', 'a recipe'),
        course: L('un corso', 'a course'), lesson: L('una lezione', 'a lesson'), question: L('una domanda', 'a question'), drill: L('un esercizio', 'a drill'),
        game: L('un gioco', 'a game'), item: L('un elemento', 'an item'), avatar: L('un avatar', 'an avatar'), certificate: L('un attestato', 'a certificate'),
        group: L('un gruppo', 'a group'), household: L('una casa', 'a household'),
        venue: L('un locale', 'a venue'), request: L('una richiesta', 'a request'), report: L('una segnalazione', 'a report'),
    };
    function actionWords(action) {
        const [a, b] = String(action).split('.');
        const verb = VERB[b ?? a] || VERB[a] || VERB[(b ?? a).split('_')[0]];
        if (!verb) return h('code', action);
        return b && THING[a] ? verb + ' ' + THING[a] : verb;
    }

    /** The detail of a row: its fields in words, without the ones already said. */
    function detailWords(detail, target) {
        let d;
        try {
            d = JSON.parse(detail);
        } catch (e) {
            return detail;
        }
        if (!d || typeof d !== 'object' || Array.isArray(d)) return detail;
        delete d.via;
        delete d.by;
        if (target && d.email === target) delete d.email;
        if (target) delete d.id;
        return Object.entries(d).filter(([, v]) => v !== null && v !== '').map(([k, v]) => k + ': ' + (typeof v === 'object' ? JSON.stringify(v) : v)).join(' · ');
    }

    async function viewLog() {
        const top = head(L('Registro', 'Log'), L('Quello che hanno fatto gli amministratori: qui e nel pannello di ogni progetto. MyCurriculum non ha un pannello: per lui vale quello che si fa da qui.',
            'What administrators did: here and in the panel of every project. MyCurriculum has no panel: for it, what is done from here counts.'));
        show(top, body(spinner()));
        try {
            const [d] = await Promise.all([api('log'), projects ? null : api('overview').then(x => projects = x.projects)]);
            const name = s => projects?.find(p => p.slug === s)?.name || s;
            show(top, body(d.items.length ? h('ul.adm-log', d.items.map(x => h('li',
                h('time', when(x.at)),
                x.project ? h('img', {src: `/assets/projects/${x.project}.png`, alt: name(x.project), title: name(x.project), width: 28, height: 28})
                    : h('span.adm-mark', svg(document.querySelector('.brand .mark').outerHTML)),
                h('p', h('b', x.admin || '—'), ' ', x.where === 'illerom' ? (ACTIONS[x.action] || x.action) : actionWords(x.action),
                    x.target ? [' ', h('b', x.target)] : '', x.project && x.where === 'illerom' ? L(' in ', ' in ') + name(x.project) : '',
                    x.where === 'illerom' ? h('sav-badge', {appearance: 'outline', variant: 'neutral'}, L('da qui', 'from here')) : '',
                    x.detail && x.detail !== '{}' && detailWords(x.detail, x.target) ? h('small', detailWords(x.detail, x.target)) : '')))) : h('p.count', L('Ancora niente.', 'Nothing yet.'))));
        } catch (e) {
            if (e.message !== 'signed_out') show(top, body(alertBox(errText(e))));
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
        try {
            me = await api('me');
        } catch (e) {
            return show(head(L('Area admin', 'Admin area')), body(alertBox(errText(e))));
        }
        if (!me.ready) return show(head(L('Area admin', 'Admin area')), body(alertBox(ERR.not_ready, 'warning')));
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
