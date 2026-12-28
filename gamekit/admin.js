/*
 * GameKit — the admin area of a game (<game>/admin.php): overview, players, one player, log. Everything is built with
 * DOM nodes and text, never with markup from data. Talks only to api/index.php?r=admin.* (admin-api.php), which checks
 * every request again.
 */
(function () {
    'use strict';

    const root = document.getElementById('admin');
    const GAME = document.body.dataset.game || 'Game';
    document.documentElement.style.setProperty('--accent', document.body.dataset.accent || '#2563EB');
    const IT = document.documentElement.lang === 'it';
    const L = (it, en) => (IT ? it : en);
    const TIERS = IT ? ['Facilissimo', 'Facile', 'Medio', 'Difficile', 'Esperto', 'Estremo', 'Incubo'] : ['Very easy', 'Easy', 'Medium', 'Hard', 'Expert', 'Extreme', 'Nightmare'];
    const RANKS = IT ? ['Principiante', 'Apprendista', 'Dilettante', 'Abile', 'Esperto', 'Veterano', 'Campione', 'Maestro', 'Gran Maestro', 'Leggendario']
        : ['Beginner', 'Apprentice', 'Amateur', 'Skilled', 'Expert', 'Veteran', 'Champion', 'Master', 'Grand Master', 'Legendary'];
    const MODES = {level: L('Livello', 'Level'), daily: L('Sfida del giorno', 'Daily'), survival: L('Sopravvivenza', 'Survival'), training: L('Allenamento', 'Training'), online: 'Online', learn: L('Lezione', 'Lesson')};
    const OUT = {win: L('vinta', 'won'), loss: L('persa', 'lost'), draw: L('patta', 'draw')};
    const ERR = {forbidden: L('Questo account non è un amministratore del gioco.', 'This account is not an administrator of the game.'), self: L('Non puoi farlo sul tuo account.', 'You cannot do this to your own account.'),
        confirm: L('Il testo di conferma non corrisponde.', 'The confirmation text does not match.'), mail_off: L('L’invio di email non è configurato.', 'Sending email is not set up.'),
        not_found: L('Non trovato.', 'Not found.'), csrf: L('Sessione scaduta: ricarica la pagina.', 'Session expired: reload the page.'), network: L('Nessuna connessione.', 'No connection.')};

    function h(tag, attrs, ...kids) {
        const m = /^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i.exec(tag);
        const el = document.createElement(m[1] || 'div');
        m[2].replace(/([.#])([\w-]+)/g, (_, k, v) => (k === '.' ? el.classList.add(v) : (el.id = v)));
        if (attrs != null && (attrs instanceof Node || Array.isArray(attrs) || typeof attrs !== 'object')) { // 0 and '' are content too
            kids.unshift(attrs);
            attrs = null;
        }
        for (const [k, v] of Object.entries(attrs || {})) {
            if (v == null || v === false) continue;
            if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
            else if (k === 'style') el.style.cssText = v; // through the CSSOM: the page's CSP refuses style attributes
            else el.setAttribute(k, v === true ? '' : v);
        }
        for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
        return el;
    }

    const num = n => Number(n || 0).toLocaleString(IT ? 'it-IT' : 'en-GB');
    const when = s => (s ? new Date(String(s).replace(' ', 'T') + 'Z').toLocaleString(IT ? 'it-IT' : 'en-GB', {dateStyle: 'medium', timeStyle: 'short'}) : '—');
    const time = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const VIA = {app: L('App', 'App'), web: L('Sito', 'Site')};
    /** Where an account plays: the Android app, the site or both (with the last time of each one). */
    const viaTags = ({info: i}) => (i.app || i.web ? ['app', 'web'].filter(v => i[v]).map(v => h('span.tag.via-' + v, {title: L('Ultima volta: ', 'Last time: ') + when(i[v])}, VIA[v])) : '—');
    /** How it was opened, like "App · Google"; accounts older than this have only what their ways of signing in tell. */
    const METHODS = {email: 'Email', google: 'Google', savaccount: 'SavAccount'};
    const openedBy = ({info: i}) => [VIA[i.via], i.method && (METHODS[i.method] || i.method) + (i.guessed ? L(' (dedotto)', ' (deduced)') : '')].filter(Boolean).join(' · ') || '—';
    const langsOf = ({info: i}) => (i.langs || []).map(l => l.toUpperCase()).join(', ') || '—'; // the latest first
    let csrf = '';

    async function api(route, body, query) {
        const init = {method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store', headers: {Accept: 'application/json', 'X-Lang': IT ? 'it' : 'en'}};
        if (body) {
            init.headers['Content-Type'] = 'application/json';
            init.headers['X-CSRF-Token'] = csrf;
            init.body = JSON.stringify(body);
        }
        let r, d;
        try {
            r = await fetch('api/index.php?r=' + route + (query ? '&' + new URLSearchParams(query) : ''), init);
            d = await r.json();
        } catch (e) {
            throw new Error(ERR.network);
        }
        if (!r.ok || d.ok === false) throw new Error(ERR[d.error] || d.error || 'error');
        return d;
    }

    let toastT;

    function toast(msg, bad) {
        let el = document.querySelector('.toast');
        if (!el) document.body.append(el = h('div.toast', {role: 'status'}));
        el.textContent = msg;
        el.className = 'toast show' + (bad ? ' bad' : '');
        clearTimeout(toastT);
        toastT = setTimeout(() => (el.className = 'toast'), 2800);
    }

    function dialog(title, body, actions) {
        const back = h('div.dialog-back');
        const close = () => back.remove();
        back.append(h('div.dialog', {role: 'dialog', 'aria-modal': 'true'}, h('h3', title), body, h('div.dialog-actions',
            h('button.btn.ghost', {type: 'button', onclick: close}, L('Annulla', 'Cancel')),
            actions.map(([label, run, danger]) => h('button.btn' + (danger ? '.danger' : '.primary'), {
                type: 'button', onclick: async e => {
                    e.currentTarget.disabled = true;
                    try {
                        await run();
                        close();
                    } catch (x) {
                        toast(x.message, true);
                        e.currentTarget.disabled = false;
                    }
                }
            }, label)))));
        back.addEventListener('click', e => e.target === back && close());
        document.body.append(back);
        const f = back.querySelector('input');
        if (f) f.focus();
    }

    // ------------------------------------------------------------------ pages
    const main = h('main.main');
    // replaceChildren() would print a null or false piece as text, so the pages render through show(), which drops them
    const show = (...kids) => main.replaceChildren(...kids.flat(Infinity).filter(c => c != null && c !== false));
    const tabs = h('nav.tabs');
    let tab = 'overview';

    function go(t, arg) {
        tab = t;
        tabs.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.t === t));
        show(h('p.muted', L('Caricamento…', 'Loading…')));
        ({overview, players, player, reports, log, tools})[t](arg).catch(e => show(h('p.error', e.message)));
    }

    const card = (label, value, sub) => h('div.stat', h('span', label), h('strong', value), sub ? h('small', sub) : null);

    async function overview() {
        const d = await api('admin.overview');
        const s = d.stats;
        const max = Math.max(1, ...d.days.map(x => x.games + x.guestGames));
        // [with an account, without]: the total, and under it who they are
        const both = (label, [mine, guests]) => card(label, num(mine + guests), L(`${num(mine)} registrati · ${num(guests)} ospiti`, `${num(mine)} registered · ${num(guests)} guests`));
        const split = (head, rows) => h('table.split', h('tr', [head, L('Registrati', 'Registered'), L('Ospiti', 'Guests')].map(x => h('th', x))), rows.map(r => h('tr', r.map((x, i) => h('td', i ? num(x) : x)))));
        show(
            h('div.stats', card(L('Giocatori registrati', 'Registered players'), num(s.players), L(`${num(s.new7)} nuovi in 7 giorni`, `${num(s.new7)} new in 7 days`)),
                both(L('Attivi oggi', 'Active today'), s.active1), both(L('Attivi in 7 giorni', 'Active in 7 days'), s.active7),
                both(L('Partite oggi', 'Games today'), s.games1), both(L('Partite in 7 giorni', 'Games in 7 days'), s.games7),
                card(L('Ospiti nuovi', 'New guests'), num(s.guestsNew7), L('in 7 giorni', 'in 7 days')),
                s.daily !== null ? both(L('Sfida di oggi vinta da', 'Today’s challenge won by'), s.daily) : null,
                card(L('Monete in giro', 'Coins held'), num(s.coins)), card(L('Amicizie', 'Friendships'), num(s.friendships)),
                card(L('Da confermare', 'Unconfirmed'), num(s.unverified), L(`${num(s.disabled)} disattivati`, `${num(s.disabled)} disabled`))),
            h('p.muted.note', L('Gli ospiti giocano senza account: se ne contano i dispositivi e le partite finite, in forma anonima', 'Guests play without an account: their devices and finished games are counted, anonymously'),
                s.guestsSince ? L(`, dal ${s.guestsSince.split('-').reverse().join('/')}.`, `, since ${s.guestsSince.split('-').reverse().join('/')}.`) : L('. Ancora nessuno.', '. None yet.'), L(' I giorni sono UTC.', ' Days are UTC.')),
            h('section.box', h('h2', L('Partite negli ultimi 14 giorni', 'Games in the last 14 days')), d.days.some(x => x.games + x.guestGames) ? [
                h('div.bars', d.days.map(x => h('div.bar', {title: L(`${x.day}\nRegistrati: ${x.games} partite, ${x.players} giocatori\nOspiti: ${x.guestGames} partite, ${x.guests} dispositivi`, `${x.day}\nRegistered: ${x.games} games, ${x.players} players\nGuests: ${x.guestGames} games, ${x.guests} devices`)},
                    h('i.guest', {style: `height:${Math.round(x.guestGames * 100 / max)}%`}), h('i', {style: `height:${Math.round(x.games * 100 / max)}%`}), h('small', x.day.slice(8))))),
                h('p.legend', h('span.key'), L('Registrati', 'Registered'), h('span.key.guest'), L('Ospiti', 'Guests'))] : h('p.muted', L('Ancora nessuna partita.', 'No games yet.'))),
            h('div.two',
                h('section.box', h('h2', L('App o sito (7 giorni)', 'App or site (7 days)')), split('', ['app', 'web'].flatMap(v => [
                    [L('Giocatori · ', 'Players · ') + VIA[v], d.via[v].players, d.via[v].guests], [L('Partite · ', 'Games · ') + VIA[v], d.via[v].games, d.via[v].guestGames]]))),
                h('section.box', h('h2', L('Partite per modalità (7 giorni)', 'Games by mode (7 days)')), Object.keys(d.modes).length ? split(L('Modalità', 'Mode'), Object.entries(d.modes).sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1]).map(([m, [a, b]]) => [MODES[m] || m, a, b])) : h('p.muted', L('Ancora nessuna partita.', 'No games yet.'))),
                h('section.box', h('h2', L('Registrati per difficoltà raggiunta', 'Registered players by difficulty reached')), h('ul.list', d.tiers.map((n, i) => h('li', h('span', TIERS[i]), h('b', num(n))))))),
            d.board.length ? h('section.box', h('h2', L('Classifica della sfida di oggi', 'Today’s challenge ranking')), h('p.muted', L('Un tempo poco credibile? Apri il giocatore e annulla la partita.', 'An unbelievable time? Open the player and void the game.')),
                h('table', h('tr', ['#', 'Username', '★', L('Tempo', 'Time'), L('Aiuti', 'Tips'), L('Errori', 'Mistakes')].map(x => h('th', x))),
                    d.board.map((x, i) => h('tr', h('td', i + 1), h('td', h('a', {href: '#', onclick: e => (e.preventDefault(), go('player', x.id))}, x.username || '#' + x.id)), h('td', x.stars), h('td', time(x.seconds)), h('td', x.hints), h('td', x.mistakes))))) : null);
    }

    async function players(state) {
        state = state || {q: '', page: 0, sort: 'new', via: ''};
        const q = h('input', {type: 'search', value: state.q, placeholder: L('Username, nome, email o numero', 'Username, name, email or number'), 'aria-label': L('Cerca', 'Search')});
        const sort = h('select', {'aria-label': L('Ordina', 'Sort')}, [['new', L('Più recenti', 'Newest')], ['login', L('Ultimo accesso', 'Last sign-in')], ['xp', 'XP'], ['level', L('Livello', 'Level')], ['games', L('Partite', 'Games')]]
            .map(([v, l]) => h('option', {value: v, selected: v === state.sort}, l)));
        const via = h('select', {'aria-label': L('App o sito', 'App or site')}, [['', L('App e sito', 'App and site')], ['app', L('Usano l’app', 'Use the app')], ['web', L('Usano il sito', 'Use the site')]]
            .map(([v, l]) => h('option', {value: v, selected: v === state.via}, l)));
        const run = () => players({q: q.value.trim(), page: 0, sort: sort.value, via: via.value});
        q.addEventListener('keydown', e => e.key === 'Enter' && run());
        sort.addEventListener('change', run);
        via.addEventListener('change', run);
        const d = await api('admin.players', null, state);
        const pages = Math.ceil(d.total / 50);
        show(h('div.toolbar', q, sort, via, h('button.btn.primary', {type: 'button', onclick: run}, L('Cerca', 'Search'))),
            h('p.muted', L(`${num(d.total)} giocatori registrati`, `${num(d.total)} registered players`)),
            h('div.scroll', h('table.players', h('tr', ['Username', L('Nome', 'Name'), 'Email', L('Grado', 'Rank'), L('Livello', 'Level'), L('Monete', 'Coins'), L('Iscritto', 'Joined'), L('Gioca da', 'Plays on'), L('Lingua', 'Language'), L('Ultimo accesso', 'Last sign-in'), ''].map(x => h('th', x))),
                d.players.map(p => h('tr' + (p.status === 'disabled' ? '.off' : ''), {onclick: () => go('player', p.id)},
                    h('td', h('strong', p.username || '—'), p.admin ? h('span.tag', 'admin') : null), h('td', p.name), h('td.email', p.email, p.verified ? null : h('span.tag.warn', L('da confermare', 'unconfirmed'))),
                    h('td', RANKS[p.rank] + ' · ' + num(p.xp)), h('td', p.level), h('td', num(p.coins)), h('td', when(p.created), h('small.muted.sub', openedBy(p))), h('td', viaTags(p)), h('td', langsOf(p)), h('td', when(p.lastLogin)), h('td', p.status === 'disabled' ? h('span.tag.bad', L('disattivato', 'disabled')) : ''))))),
            pages > 1 ? h('div.pager', h('button.btn.ghost', {type: 'button', disabled: state.page === 0, onclick: () => players(Object.assign({}, state, {page: state.page - 1}))}, '‹'),
                h('span', `${state.page + 1} / ${pages}`), h('button.btn.ghost', {type: 'button', disabled: state.page >= pages - 1, onclick: () => players(Object.assign({}, state, {page: state.page + 1}))}, '›')) : null);
    }

    async function player(id) {
        const d = await api('admin.player', null, {id});
        const p = d.player;
        const reload = () => go('player', id);
        const field = (label, input) => h('label.field', h('span', label), input);
        const act = (label, fn, danger) => h('button.btn' + (danger ? '.danger' : '.ghost'), {type: 'button', onclick: fn}, label);
        const adjust = () => {
            const coins = h('input', {type: 'number', value: '0', step: '1'}), xp = h('input', {type: 'number', value: '0', step: '1'}), note = h('input', {type: 'text', maxlength: 200});
            dialog(L('Monete ed esperienza', 'Coins and experience'), h('div.form', h('p.muted', L('Numeri positivi aggiungono, negativi tolgono.', 'Positive numbers add, negative ones take away.')),
                field(L('Monete', 'Coins'), coins), field('XP', xp), field(L('Motivo', 'Reason'), note)), [[L('Salva', 'Save'), async () => {
                await api('admin.player.update', {id, coins: +coins.value || 0, xp: +xp.value || 0, note: note.value});
                toast(L('Salvato.', 'Saved.'));
                reload();
            }]]);
        };
        const status = () => {
            const off = p.status !== 'disabled';
            const note = h('input', {type: 'text', maxlength: 200});
            dialog(off ? L('Disattivare l’account?', 'Disable the account?') : L('Riattivare l’account?', 'Enable the account?'),
                h('div.form', h('p.muted', off ? L('Non potrà più accedere, sparisce da classifiche e ricerche ed esce da ogni dispositivo.', 'It can no longer sign in, it leaves rankings and searches and is signed out everywhere.') : L('Potrà di nuovo accedere.', 'It can sign in again.')),
                    field(L('Motivo', 'Reason'), note)), [[off ? L('Disattiva', 'Disable') : L('Riattiva', 'Enable'), async () => {
                    await api('admin.player.update', {id, status: off ? 'disabled' : 'active', note: note.value});
                    reload();
                }, off]]);
        };
        const del = () => {
            const word = String(p.username || p.id);
            const c = h('input', {type: 'text', autocomplete: 'off'});
            dialog(L('Eliminare l’account?', 'Delete the account?'), h('div.form', h('p.muted', L(`Account, partite, badge e amici di ${word} vengono eliminati per sempre. Scrivi «${word}» per confermare.`, `The account, games, badges and friends of ${word} are deleted for ever. Write “${word}” to confirm.`)), c),
                [[L('Elimina per sempre', 'Delete for ever'), async () => {
                    await api('admin.player.delete', {id, confirm: c.value.trim()});
                    toast(L('Account eliminato.', 'Account deleted.'));
                    go('players');
                }, true]]);
        };
        const voidGame = g => {
            const note = h('input', {type: 'text', maxlength: 200});
            dialog(L('Annullare la partita?', 'Void the game?'), h('div.form', h('p.muted', L(`Resta nello storico ma non vale più nulla: tolti ${g.xp} XP e ${g.coins} monete, ed esce dalla classifica.`, `It stays in the history but is worth nothing: ${g.xp} XP and ${g.coins} coins taken back, and it leaves the ranking.`)),
                field(L('Motivo', 'Reason'), note)), [[L('Annulla la partita', 'Void the game'), async () => {
                await api('admin.result.void', {id, uid: g.uid, note: note.value});
                toast(L('Partita annullata.', 'Game voided.'));
                reload();
            }, true]]);
        };
        const pr = d.profile;
        show(
            h('div.back', h('button.btn.ghost', {type: 'button', onclick: () => go('players')}, '‹ ' + L('Giocatori', 'Players'))),
            h('section.box.head', h('div', h('h2', p.username || '—', p.admin ? h('span.tag', 'admin') : null, p.status === 'disabled' ? h('span.tag.bad', L('disattivato', 'disabled')) : null),
                h('p', p.name, ' · ', p.email, ' ', p.verified ? h('span.tag.ok', L('confermata', 'confirmed')) : h('span.tag.warn', L('da confermare', 'unconfirmed'))),
                h('p.muted', L('Accesso con: ', 'Signs in with: '), [p.password ? L('password', 'password') : null, p.google ? 'Google' : null, p.sav ? 'SavAccount' : null].filter(Boolean).join(', ') || '—',
                    ' · ', L(`iscritto ${when(p.created)}, ultimo accesso ${when(p.lastLogin)}, sessioni aperte ${d.sessions}`, `joined ${when(p.created)}, last sign-in ${when(p.lastLogin)}, open sessions ${d.sessions}`)),
                h('p.muted', L('Gioca da: ', 'Plays on: '), p.info.app || p.info.web ? [p.info.app ? L(`app Android (ultima volta ${when(p.info.app)})`, `Android app (last time ${when(p.info.app)})`) : null, p.info.web ? L(`sito web (ultima volta ${when(p.info.web)})`, `website (last time ${when(p.info.web)})`) : null].filter(Boolean).join(', ') : L('non ancora noto', 'not known yet'),
                    ' · ', L('Iscritto da: ', 'Signed up with: '), openedBy(p), ' · ', L('Lingua: ', 'Language: '), langsOf(p))),
                h('div.actions', act(L('Monete / XP', 'Coins / XP'), adjust), act(p.status === 'disabled' ? L('Riattiva', 'Enable') : L('Disattiva', 'Disable'), status, p.status !== 'disabled'),
                    act(L('Disconnetti ovunque', 'Sign out everywhere'), async () => {
                        await api('admin.player.sessions', {id}).catch(e => toast(e.message, true));
                        toast(L('Fatto.', 'Done.'));
                        reload();
                    }),
                    act(L('Link nuova password', 'New password link'), async () => {
                        try {
                            await api('admin.player.reset', {id, lang: IT ? 'it' : 'en'});
                            toast(L('Link mandato.', 'Link sent.'));
                        } catch (e) {
                            toast(e.message, true);
                        }
                    }), act(L('Elimina', 'Delete'), del, true))),
            h('div.stats', card('XP', num(p.xp), RANKS[p.rank]), card(L('Monete', 'Coins'), num(p.coins)), card(L('Livello', 'Level'), `${p.level} / 300`, `${pr.stars3} ★★★`),
                card(L('Sopravvivenza', 'Survival'), p.survival), card(L('Partite', 'Games'), num(p.games), L(`${num(p.wins)} vinte`, `${num(p.wins)} won`)), card(L('Serie del giorno', 'Daily streak'), pr.daily.streak, L(`record ${pr.daily.best}`, `best ${pr.daily.best}`)),
                card(L('Amici', 'Friends'), d.friends.length, L(`seguito da ${d.followers}`, `followed by ${d.followers}`)), card('Badge', Object.keys(pr.badges).length)),
            h('section.box', h('h2', L('Ultime partite', 'Last games')), d.games.length ? h('div.scroll', h('table', h('tr', [L('Quando', 'When'), L('Modalità', 'Mode'), L('Difficoltà', 'Difficulty'), L('Esito', 'Outcome'), L('Tempo', 'Time'), L('Aiuti', 'Tips'), L('Errori', 'Mistakes'), 'XP', L('Monete', 'Coins'), L('Da', 'From'), ''].map(x => h('th', x))),
                d.games.map(g => h('tr' + (g.xp + g.coins === 0 ? '.dim' : ''), h('td', when(g.at)), h('td', (MODES[g.mode] || g.mode) + (g.level ? ' ' + g.level : '') + (g.mode === 'survival' ? ` · ${g.score}` : '') + (g.opp ? ' · ' + g.opp : '')),
                    h('td', TIERS[g.tier] || ''), h('td', OUT[g.outcome] + (g.stars ? ' ' + '★'.repeat(g.stars) : '')), h('td', time(g.seconds)), h('td', g.hints), h('td', g.mistakes), h('td', g.xp), h('td', g.coins),
                    h('td', g.guest ? L('prima dell’account', 'before the account') : VIA[g.via] || '—'),
                    h('td', g.xp + g.coins > 0 ? h('button.btn.ghost.sm', {type: 'button', onclick: () => voidGame(g), title: L('La partita resta nello storico ma non vale più: si tolgono XP e monete, ed esce dalla classifica', 'The game stays in the history but no longer counts: its XP and coins are taken back and it leaves the ranking')}, L('Annulla partita', 'Void game')) : ''))))) : h('p.muted', L('Nessuna partita.', 'No games.'))),
            h('div.two',
                h('section.box', h('h2', L('Amici', 'Friends')), d.friends.length ? h('p', d.friends.join(', ')) : h('p.muted', '—'),
                    h('h2', L('Monete spese', 'Coins spent')), d.spends.length ? h('ul.list', d.spends.map(x => h('li', h('span', `${x.kind === 'tip' ? L('aiuto', 'tip') : L('negozio', 'shop')}: ${x.ref}`), h('b', '−' + x.coins)))) : h('p.muted', '—')),
                h('section.box', h('h2', L('Azioni degli admin', 'Admin actions')), d.log.length ? h('ul.list', d.log.map(x => h('li', h('span', `${when(x.created_at)} · ${x.admin || '—'} · ${x.action}`), h('small', x.detail)))) : h('p.muted', '—'))));
    }

    const REASONS = {abuse: L('Insulti o messaggi offensivi', 'Insults or offensive messages'), threat: L('Minacce o odio', 'Threats or hate'), name: L('Nome offensivo', 'Offensive name'), spam: L('Spam o pubblicità', 'Spam or advertising'), other: L('Altro', 'Something else')};
    const reportsTab = n => {
        const b = tabs.querySelector('[data-t=reports]');
        if (b) b.textContent = L('Segnalazioni', 'Reports') + (n ? ` (${n})` : '');
    };

    /** The players reported in the rooms: what was written, and whether to take the word away from them. */
    async function reports() {
        const d = await api('admin.reports');
        reportsTab(d.open);
        const close = (x, days, done) => api('admin.report.close', {id: x.id, days}).then(() => (toast(done), go('reports')));
        const silence = x => {
            const days = h('select', [[7, L('7 giorni', '7 days')], [30, L('30 giorni', '30 days')], [365, L('Un anno', 'A year')], [-1, L('Per sempre', 'For good')]].map(([v, l]) => h('option', {value: v}, l)));
            dialog(L(`Togliere la parola a ${x.about}?`, `Silence ${x.about}?`), h('div.form', h('p.muted', L('Non potrà scrivere né cercare avversari casuali da quel dispositivo. Le altre segnalazioni aperte sullo stesso giocatore si chiudono.', 'They cannot write or look for random opponents from that device. The other open reports about the same player are closed.')),
                h('label.field', h('span', L('Per quanto', 'For how long')), days)), [[L('Togli la parola', 'Silence'), () => close(x, +days.value, L('Fatto.', 'Done.')), true]]);
        };
        show(h('p.muted', L('Chi gioca può segnalare l’avversario. Rispondi entro 24 ore: è ciò che chiedono gli store.', 'Players can report who they play with. Answer within 24 hours: the stores ask for it.')),
            d.reports.length ? d.reports.map(x => h('section.box.report', h('h2', x.about, x.status === 'open' ? h('span.tag.warn', L('da leggere', 'to read')) : h('span.tag', x.status === 'silenced' ? L('parola tolta', 'silenced') : L('chiusa', 'closed')),
                    x.silent ? h('span.tag.bad', x.until ? L('senza parola fino al ', 'silenced until ') + x.until : L('senza parola per sempre', 'silenced for good')) : null),
                h('p', h('strong', REASONS[x.reason] || x.reason), x.note ? ' · ' + x.note : ''),
                h('p.muted', L(`Segnalato da ${x.from} · ${when(x.at)} · stanza ${x.room}`, `Reported by ${x.from} · ${when(x.at)} · room ${x.room}`), x.people > 1 ? L(` · segnalato da ${x.people} giocatori`, ` · reported by ${x.people} players`) : ''),
                x.messages.length ? h('ul.said', x.messages.map(m => h('li' + (m.mine ? '' : '.them'), h('b', m.mine ? x.from : x.about), ' ', m.text))) : h('p.muted', L('Nessun messaggio scritto nella partita.', 'No messages written in the game.')),
                h('div.actions', x.status === 'open' ? [h('button.btn.ghost', {type: 'button', onclick: () => close(x, 0, L('Segnalazione chiusa.', 'Report closed.')).catch(e => toast(e.message, true))}, L('Chiudi senza fare nulla', 'Close, nothing to do')),
                    h('button.btn.danger', {type: 'button', onclick: () => silence(x)}, L('Togli la parola', 'Silence'))] : null,
                    x.silent ? h('button.btn.ghost', {type: 'button', onclick: () => api('admin.silence.lift', {id: x.id}).then(() => go('reports')).catch(e => toast(e.message, true))}, L('Ridai la parola', 'Give the word back')) : null))) : h('section.box', h('p.muted', L('Nessuna segnalazione.', 'No reports.'))));
    }

    async function log() {
        const d = await api('admin.log');
        show(h('section.box', h('h2', L('Registro delle azioni', 'Log of actions')), d.log.length ? h('div.scroll', h('table', h('tr', [L('Quando', 'When'), 'Admin', L('Azione', 'Action'), L('Giocatore', 'Player'), L('Dettagli', 'Details')].map(x => h('th', x))),
            d.log.map(x => h('tr', h('td', when(x.created_at)), h('td', x.admin || '—'), h('td', x.action), h('td', x.player ? h('a', {href: '#', onclick: e => (e.preventDefault(), go('player', x.user_id))}, x.player) : '—'), h('td.detail', x.detail))))) : h('p.muted', L('Nessuna azione.', 'No actions.'))));
    }

    /** Tools: one account for testing, the same in every game (created or brought back to these values). */
    async function tools() {
        const email = h('input', {type: 'email', autocomplete: 'off', placeholder: 'tester@example.com'});
        const username = h('input', {type: 'text', autocomplete: 'off', maxlength: 20, value: 'tester'});
        const pw = h('input', {type: 'password', autocomplete: 'new-password'});
        const result = h('div');
        const go = h('button.btn.primary', {
            type: 'button', onclick: async () => {
                go.disabled = true;
                try {
                    const d = await api('admin.testers', {email: email.value.trim(), username: username.value.trim(), password: pw.value});
                    pw.value = '';
                    const words = {created: L('creato', 'created'), updated: L('aggiornato', 'updated'), no_accounts: L('account non attivi', 'accounts off'), other_database: L('altro database: saltato', 'other database: skipped')};
                    result.replaceChildren(h('ul.list', d.games.map(x => h('li', h('span', x.game), h('b', (words[x.result] || x.result) + (x.username ? ' · ' + x.username : (x.result === 'created' || x.result === 'updated' ? ' · ' + L('username già preso', 'username taken') : '')))))));
                    toast(L('Fatto.', 'Done.'));
                } catch (e) {
                    toast(e.message, true);
                } finally {
                    go.disabled = false;
                }
            }
        }, L('Crea o aggiorna in tutti i giochi', 'Create or update in every game'));
        show(h('section.box', h('h2', L('Account di test', 'Test account')),
            h('p.muted', L('Un account per provare i giochi, uguale in tutti: viene creato, o riportato a questi dati, con l’email già confermata. È un giocatore normale. Se esiste già, la password cambia e le sue sessioni aperte si chiudono.',
                'One account to try the games, the same in all of them: created, or brought back to these details, with its email already confirmed. It is an ordinary player. If it exists, its password changes and its open sessions are closed.')),
            h('div.form', h('label.field', h('span', 'Email'), email), h('label.field', h('span', 'Username'), username), h('label.field', h('span', 'Password'), pw), go), result));
    }

    // ------------------------------------------------------------------ start: only for an administrator
    (async function () {
        let me = null;
        try {
            me = await api('auth.me');
            csrf = me.csrf || '';
        } catch (e) { /* shown below */
        }
        const header = h('header.top', h('a.game', {href: './'}, h('img', {src: 'icons/favicon.svg', alt: ''}), h('span', GAME)), h('strong', L('Area admin', 'Admin area')),
            me && me.user ? h('span.who', me.user.username || me.user.email) : null);
        if (!me || !me.user || !me.user.isAdmin) {
            root.replaceChildren(header, h('main.main', h('section.box.gate', h('h2', L('Solo per gli amministratori', 'Administrators only')),
                h('p', me && me.user ? ERR.forbidden : L(`Accedi a ${GAME} con l’account di amministratore (la sua email deve essere confermata), poi torna qui.`, `Sign in to ${GAME} with the administrator account (its email must be confirmed), then come back here.`)),
                h('a.btn.primary', {href: './'}, L(`Vai a ${GAME}`, `Go to ${GAME}`)))));
            return;
        }
        tabs.append(...[['overview', L('Panoramica', 'Overview')], ['players', L('Giocatori', 'Players')], ...('chat' in document.body.dataset ? [['reports', L('Segnalazioni', 'Reports')]] : []), ['log', L('Registro', 'Log')], ['tools', L('Strumenti', 'Tools')]].map(([t, l]) => h('button', {type: 'button', 'data-t': t, onclick: () => go(t)}, l)));
        root.replaceChildren(header, tabs, main);
        const reported = 'chat' in document.body.dataset;
        if (reported) api('admin.reports').then(d => reportsTab(d.open)).catch(() => null); // how many are waiting, whatever the page
        go(reported && location.hash === '#reports' ? 'reports' : 'overview'); // the link of the email opens the reports
    })();
})();
