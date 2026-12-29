/*
 * GameKit — accounts and progress shared by the games (Chess, Sudoku, Prism Mine, LetterHop, Sea Battle, Connect
 * Four, FaceGuess, Jigsaw). Every game keeps its own accounts; this is the one copy of the code they all use.
 *
 * An account is optional. Without one, experience and coins are kept on the device; with one they are kept by the
 * server too (so they are the same on every device), the Levels open, and badges, friends and the shop appear.
 * What was earned without an account goes into the account the first time one signs in.
 * The games of who has no account are also counted by the server, as anonymous totals of the day (countGuests).
 *
 * A game talks to it through GameKit.start({...}): see the list at the bottom. The numbers of the rules (levels,
 * ranks, rewards) come from the server (window.GAMEKIT.rules, written by gamekit/boot.php from rules.php), so the
 * reward shown at once is the one the server gives.
 */
window.GameKit = (function () {
    'use strict';

    const C = window.GAMEKIT || {slug: 'game', name: 'Game', rules: null};
    const R = C.rules;
    const I18N = window.GameKitI18n;
    const Art = window.GameKitBadges;
    let A = {lang: () => 'en'}; // what the game gave to start()
    const app = () => window.GameKitApp || {on: false, back: () => false, changed() {}}; // the home of the installed games (app.js), written after this file
    const lang = () => String(A.lang()).slice(0, 2);
    const t = (k, v) => I18N.t(lang(), k + (v && v.n === 1 && I18N.has(lang(), k + '_one') ? '_one' : ''), v); // "1 day", not "1 days"

    // ---------------------------------------------------------------- storage
    const store = {
        get(k, d) {
            try {
                const v = localStorage.getItem(C.slug + '.gk.' + k);
                return v === null ? d : JSON.parse(v);
            } catch (e) {
                return d;
            }
        },
        set(k, v) {
            try {
                localStorage.setItem(C.slug + '.gk.' + k, JSON.stringify(v));
            } catch (e) { /* private mode */
            }
        },
        del(k) {
            try {
                localStorage.removeItem(C.slug + '.gk.' + k);
            } catch (e) { /* private mode */
            }
        },
    };

    // ---------------------------------------------------------------- DOM
    function h(tag, attrs, ...kids) {
        const m = /^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i.exec(tag);
        const el = document.createElement(m[1] || 'div');
        m[2].replace(/([.#])([\w-]+)/g, (_, k, v) => {
            if (k === '.') el.classList.add(v); else el.id = v;
        });
        if (attrs != null && (attrs instanceof Node || Array.isArray(attrs) || typeof attrs !== 'object')) { // 0 and '' are content too
            kids.unshift(attrs);
            attrs = null;
        }
        for (const [k, v] of Object.entries(attrs || {})) {
            if (v == null || v === false) continue;
            if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
            else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
            else el.setAttribute(k, v === true ? '' : v);
        }
        for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
        return el;
    }

    /** replaceChildren that takes lists and skips what is missing (the native one would write "null"). */
    function put(el, ...kids) {
        el.replaceChildren(...kids.flat(Infinity).filter(c => c != null && c !== false).map(c => (c instanceof Node ? c : document.createTextNode(String(c)))));
    }

    // Icons are drawn here and never come from data: their markup is the only innerHTML of this file
    const P = {
        close: '<path d="M18 6L6 18M6 6l12 12"/>',
        back: '<path d="M15 18l-6-6 6-6"/>',
        user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',
        users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 7 0 0114 0"/><path d="M16 4.5a3.5 3.5 0 010 7M22 20a7 7 0 00-4-6.3"/>',
        map: '<path d="M9 4L3 6.5v13.5L9 17.5l6 2.5 6-2.5V4L15 6.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
        sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
        flame: '<path d="M12 22a7 7 0 007-7c0-3-2-5-3-7-1 2-2 2.5-3 2 .5-3-1-6-4-8 .5 3-1 5-2.5 7A8 8 0 005 15a7 7 0 007 7z"/>',
        target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
        book: '<path d="M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5v14zM20 17v4H6.5A2.5 2.5 0 014 18.5"/>',
        medal: '<circle cx="12" cy="15" r="6"/><path d="M8.5 9.5L6 3h4l2 4 2-4h4l-2.5 6.5"/><path d="M12 12.5l.9 1.8 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z"/>',
        lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
        star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.200 9.500l6.100-.900z"/>',
        // The coin of Illerom, seen from the side, with the three bars of the logo (forkville/assets/icons.js has it in colour)
        coin: '<path d="M10 3h3.8c3.9 0 7.2 4 7.2 9s-3.3 9-7.2 9H10"/><ellipse cx="10" cy="12" rx="7" ry="9"/><path stroke-width="1.8" d="M6.08 8.8l2.56 6.4M8.72 8.8l2.56 6.4M11.36 8.8l2.56 6.4"/>',
        bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
        play: '<path d="M6 4l14 8-14 8z"/>',
        tick: '<path d="M5 12l5 5L20 7"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.300-4.300"/>',
        swords: '<path d="M14.500 17.500L3 6V3h3l11.500 11.500M13 19l6-6M16 16l4 4M19 21l2-2"/><path d="M14.500 6.500L18 3h3v3l-3.500 3.500M5 14l4 4M7 17l-3 3M3 19l2 2"/>',
        mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
        gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.900 4.900l2.100 2.100M17 17l2.100 2.100M2 12h3M19 12h3M4.900 19.100L7 17M17 7l2.100-2.100"/>',
        out: '<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>',
        trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
        clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0z"/><path d="M17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3"/>',
        bag: '<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 016 0v2"/>',
        key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M14 9l2 2"/>',
        // Reporting or blocking a player: a shield, as the flag is the one who resigns
        shield: '<path d="M12 3l8 3v6c0 5-3.400 8-8 9-4.600-1-8-4-8-9V6z"/><path d="M12 8v4.500M12 16h.01"/>',
        // The sections and the settings of the installed games (app.js): the same pictures the games have for the same things
        globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 010 20M12 2a15 15 0 000 20"/>',
        theme: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 010 18z" fill="currentColor" stroke="none"/>',
        help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 015.8 1c0 2-3 3-3 3M12 17h.01"/>',
        info: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
        next: '<path d="M9 18l6-6-6-6"/>',
        device: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
        robot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 14h.01M15 14h.01M2 13v3M22 13v3"/><circle cx="12" cy="3" r="1"/>',
        palette: '<circle cx="13.5" cy="6.5" r="1.3"/><circle cx="17.5" cy="10.5" r="1.3"/><circle cx="8.5" cy="7.5" r="1.3"/><circle cx="6.5" cy="12.5" r="1.3"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.600-.7 1.600-1.700 0-.4-.2-.8-.4-1.100-.3-.3-.4-.7-.4-1.100 0-.9.8-1.700 1.700-1.700H16c3.100 0 5.600-2.500 5.600-5.600C21.600 6 17.300 2 12 2z"/>',
        piece: '<path d="M4 7h4.5a2.200 2.200 0 114 0H17v4.500a2.200 2.200 0 110 4V20H4z"/>',
        gem: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M12 21L8 9l4-6 4 6z"/>',
        heart: '<path d="M20.800 4.600a5.500 5.500 0 00-7.800 0L12 5.700l-1.100-1.100a5.500 5.500 0 00-7.800 7.800L12 21.200l8.800-8.800a5.500 5.500 0 000-7.800z"/>',
    };
    const icon = (name, cls) => {
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        s.setAttribute('viewBox', '0 0 24 24');
        s.setAttribute('class', 'gk-i' + (cls ? ' ' + cls : ''));
        s.setAttribute('aria-hidden', 'true');
        s.innerHTML = P[name] || '';
        return s;
    };

    let toastTimer, toastEl;

    function toast(msg, kind) {
        if (!toastEl) document.body.appendChild(toastEl = h('div.gk-toast', {role: 'status', 'aria-live': 'polite'}));
        toastEl.textContent = msg;
        toastEl.className = 'gk-toast show' + (kind ? ' ' + kind : '');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toastEl.className = 'gk-toast';
        }, 2600);
    }

    /**
     * A dialog: {close, box}. opts: persistent (no Escape, no click outside), wide, full (a whole page on phones), onclose,
     * back (what the back of the system does in a persistent one). In the installed games a full one is an inner screen: its
     * title and the way back stay at the top (title), and only what is under them scrolls.
     */
    function modal(content, opts) {
        opts = opts || {};
        const screen = opts.full && app().on, prev = app().on && opts.previous; // previous: the screen this one was opened from
        const x = opts.persistent ? null : h('button.gk-x' + (prev ? '.gk-prev' : ''), {
            type: 'button', 'aria-label': t(screen || prev ? 'back' : 'close'), onclick: () => {
                close();
                if (prev) prev();
            }
        }, icon(screen || prev ? 'back' : 'close'));
        const box = h('div.gk-box' + (opts.wide ? '.gk-wide' : '') + (opts.full ? '.gk-full' : '') + (opts.cls || ''), {role: 'dialog', 'aria-modal': 'true'},
            screen ? [h('header.gk-top', x, h('h2', opts.title || '')), h('div.gk-scroll', content)] : [x, content]);
        const m = h('div.gk-modal', {
            onclick: e => {
                if (e.target === m && !opts.persistent) close();
            }
        }, box);
        if (C.accent) m.style.setProperty('--gk-accent', C.accent);
        m.gkBack = opts.back;
        const key = e => {
            if (e.key === 'Escape' && !opts.persistent && m === document.body.querySelector('.gk-modal:last-of-type')) {
                e.stopPropagation();
                close();
            }
        };
        const before = document.activeElement;
        document.body.appendChild(m);
        document.addEventListener('keydown', key, true);
        const first = box.querySelector('input, button:not(.gk-x)');
        // In the installed games the keyboard opens when a field is tapped, not over a dialog nobody has read yet
        if (first && !opts.nofocus && !(app().on && first.matches('input'))) first.focus({preventScroll: true});
        let open = true;

        function close() {
            if (!open) return;
            open = false;
            document.removeEventListener('keydown', key, true);
            m.remove();
            if (before && before.isConnected && before.focus) before.focus({preventScroll: true});
            if (opts.onclose) opts.onclose();
        }

        return {close, box, el: m};
    }

    function confirmBox(title, text, okLabel, danger) {
        return new Promise(res => {
            let answer = false;
            const m = modal([h('h3', title), h('p.gk-muted', text), h('div.gk-actions',
                h('button.gk-btn.gk-ghost', {type: 'button', onclick: () => m.close()}, t('cancel')),
                h('button.gk-btn' + (danger ? '.gk-danger' : '.gk-primary'), {
                    type: 'button', onclick: () => {
                        answer = true;
                        m.close();
                    }
                }, okLabel))], {onclose: () => res(answer)});
        });
    }

    async function busy(btn, fn) {
        btn.disabled = true;
        btn.classList.add('gk-busy');
        try {
            return await fn();
        } finally {
            btn.disabled = false;
            btn.classList.remove('gk-busy');
        }
    }

    const fmtTime = s => {
        s = Math.max(0, Math.floor(s));
        const hh = Math.floor(s / 3600), mm = Math.floor(s / 60) % 60, ss = s % 60;
        return (hh ? hh + ':' + String(mm).padStart(2, '0') : mm) + ':' + String(ss).padStart(2, '0');
    };
    const num = n => Number(n || 0).toLocaleString(lang());
    const today = () => new Date().toISOString().slice(0, 10); // the day of the challenge is the same everywhere: UTC
    const uid = () => {
        const a = new Uint8Array(8);
        crypto.getRandomValues(a);
        return Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
    };

    // ---------------------------------------------------------------- numbers that are always the same
    /** A 32-bit number from a text: the same text gives the same puzzle on every device. */
    function hash(text) {
        let x = 2166136261;
        for (let i = 0; i < text.length; i++) {
            x ^= text.charCodeAt(i);
            x = Math.imul(x, 16777619);
        }
        x ^= x >>> 15;
        x = Math.imul(x, 2246822507);
        x ^= x >>> 13;
        return x >>> 0;
    }

    /** A generator of numbers between 0 and 1 that gives the same series for the same seed (mulberry32). */
    function rng(seed) {
        let a = seed >>> 0;
        return function () {
            a = (a + 0x6D2B79F5) >>> 0;
            let x = Math.imul(a ^ (a >>> 15), 1 | a);
            x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
            return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
        };
    }

    /** Runs fn with Math.random giving the series of the seed: the generators of the games need no change. */
    function seeded(seed, fn) {
        const real = Math.random;
        Math.random = rng(seed);
        try {
            return fn();
        } finally {
            Math.random = real;
        }
    }

    // ---------------------------------------------------------------- the rules (rules.php)
    const levelTier = n => {
        const i = R.levelTiers.findIndex(last => n <= last);
        return i < 0 ? 6 : i;
    };
    const rankOf = xp => R.ranks.reduce((r, need, i) => (xp >= need ? i : r), 0);
    const div = (a, b) => Math.floor(a / b);

    function starsOf(tier, seconds, hints, mistakes) {
        const par = (C.par || [])[tier] || 0;
        let s = 3;
        if (hints > 0) s--;
        if (mistakes > 2) s--;
        if (par > 0 && seconds > par) s--;
        return Math.max(1, s);
    }

    function rewardOf(tier, outcome, stars, pct) {
        tier = Math.max(0, Math.min(6, tier));
        if (outcome === 'win') return [div(R.xp[tier] * pct * (70 + 10 * stars) + 5000, 10000), div(R.coins[tier] * pct * (40 + 20 * stars) + 5000, 10000)];
        if (outcome === 'draw') return [div(R.xp[tier] * pct * 50 + 5000, 10000), div(R.coins[tier] * pct * 30 + 5000, 10000)];
        return [div(R.xp[tier] * pct * 20 + 5000, 10000), 0];
    }

    function survivalReward(rounds) {
        let xp = 0, coins = 0;
        for (let i = 0; i < rounds; i++) {
            const tier = Math.min(6, div(i, 2));
            xp += div(R.xp[tier] * 60 + 50, 100);
            coins += div(R.coins[tier] * 60 + 50, 100);
        }
        return [xp, coins];
    }

    const dailyTier = day => R.dailyTiers[(new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7];

    // ---------------------------------------------------------------- the account and what is kept on the device
    let user = store.get('user', null);
    let profile = store.get('profile', null);
    let csrf = null;
    let config = store.get('config', {accounts: false, googleClientId: '', savAccount: false, mail: false});
    const signedIn = () => !!(user && !user.mustVerify);
    /** Finished games the server has not got yet: all of them without an account, the last ones with one. */
    const log = () => store.get('log', []);
    const spends = () => store.get('spends', []);

    class ApiError extends Error {
        constructor(code, data) {
            super(t('err_' + code) === 'err_' + code ? t('err_server') : t('err_' + code));
            this.code = code;
            this.data = data || {};
        }
    }

    async function api(route, body) {
        const headers = {Accept: 'application/json', 'X-Lang': lang()};
        const init = {method: body === undefined ? 'GET' : 'POST', headers, credentials: 'same-origin', cache: 'no-store'};
        if (body !== undefined) {
            headers['Content-Type'] = 'application/json';
            if (csrf) headers['X-CSRF-Token'] = csrf;
            init.body = JSON.stringify(body);
        }
        let res, data = null;
        try {
            res = await fetch('api/index.php?r=' + encodeURIComponent(route), init);
        } catch (e) {
            throw new ApiError('network');
        }
        try {
            data = await res.json();
        } catch (e) { /* not JSON: an error page */
        }
        if (!res.ok || !data || data.ok === false) throw new ApiError((data && data.error) || 'server', data);
        if (data.csrf) csrf = data.csrf;
        return data;
    }

    /**
     * The progress as the player sees it now: what the server knows plus what is still only here. Without an account
     * everything comes from the games kept on the device.
     */
    function view() {
        const pend = log(), base = signedIn() && profile ? profile : null;
        const v = base ? {
            xp: base.xp, coins: base.coins, maxLevel: base.maxLevel, stars: base.stars || '', survivalBest: base.survivalBest, games: base.games, wins: base.wins,
            dailyDone: base.daily.day === today() && base.daily.done, streak: base.daily.streak,
            dailyBest: base.daily.best, badges: Array.isArray(base.badges) ? {} : base.badges || {}, owned: base.owned || [], lessons: base.lessons || [],
        } : {xp: 0, coins: 0, maxLevel: 0, stars: '', survivalBest: 0, games: 0, wins: 0, dailyDone: false, streak: 0, dailyBest: 0, badges: {}, owned: [], lessons: store.get('lessons', [])};
        const days = new Set();
        for (const g of pend) {
            v.xp += g.xp || 0;
            v.coins += g.coins || 0;
            if (g.mode !== 'learn') v.games++;
            if (g.outcome === 'win' && g.mode !== 'learn') v.wins++;
            if (g.mode === 'survival') v.survivalBest = Math.max(v.survivalBest, g.score || 0);
            if (g.mode === 'daily' && g.outcome === 'win') {
                days.add(g.day);
                if (g.day === today()) v.dailyDone = true;
            }
            if (g.mode === 'level' && g.outcome === 'win') {
                const st = v.stars.padEnd(Math.max(v.maxLevel, g.level), '1').split('');
                st[g.level - 1] = String(Math.max(+st[g.level - 1] || 0, g.stars || 1));
                v.stars = st.join('');
                v.maxLevel = Math.max(v.maxLevel, g.level);
            }
            if (g.mode === 'learn' && !v.lessons.includes(g.level)) v.lessons = v.lessons.concat(g.level);
        }
        if (!base) { // the streak of who has no account: the days in a row up to today (or yesterday)
            let d = new Date(today() + 'T00:00:00Z'), n = 0;
            if (!days.has(today())) d = new Date(d - 864e5);
            while (days.has(d.toISOString().slice(0, 10))) {
                n++;
                d = new Date(d - 864e5);
            }
            v.streak = n;
        } else if (days.has(today()) && !(base.daily.day === today() && base.daily.done)) v.streak = base.daily.streak + 1;
        for (const s of spends()) v.coins -= s.coins || 0;
        v.coins = Math.max(0, v.coins);
        v.rank = rankOf(v.xp);
        return v;
    }

    /** What a finished game is worth here and now (the server works it out again with the same rules). */
    function estimate(g, v) {
        const win = g.outcome === 'win';
        let xp = 0, coins = 0, stars = 0, tier = g.tier;
        if (g.mode === 'level') {
            tier = levelTier(g.level);
            stars = win ? starsOf(tier, g.seconds, g.hints, g.mistakes) : 0;
            [xp, coins] = rewardOf(tier, g.outcome, Math.max(1, stars), 100);
            if (g.level <= v.maxLevel || !win) {
                xp = div(xp, 4);
                coins = win ? div(coins, 4) : 0;
            }
        } else if (g.mode === 'daily') {
            tier = dailyTier(g.day);
            stars = win ? starsOf(tier, g.seconds, g.hints, g.mistakes) : 0;
            if (win && !(g.day === today() && v.dailyDone)) [xp, coins] = rewardOf(tier, 'win', stars, R.modePct.daily);
        } else if (g.mode === 'survival') {
            [xp, coins] = survivalReward(g.score);
            tier = Math.min(6, div(Math.max(0, g.score - 1), 2));
        } else if (g.mode === 'training') {
            stars = win ? starsOf(tier, g.seconds, g.hints, g.mistakes) : 0;
            [xp, coins] = rewardOf(tier, g.outcome, Math.max(1, stars), R.modePct.training);
        } else if (g.mode === 'online') {
            tier = 3;
            stars = win ? 3 : 0;
            [xp, coins] = rewardOf(tier, g.outcome, 3, R.modePct.online);
        } else if (g.mode === 'learn') {
            [xp, coins] = v.lessons.includes(g.level) ? [0, 0] : R.lesson;
        }
        if (!win && g.mode !== 'survival' && g.seconds < 20) xp = 0;
        return {xp, coins, stars, tier};
    }

    let syncing = null;
    let fresh = []; // badges just earned, not shown yet

    /** Sends what the server has not got and takes back the whole progress. */
    function sync() {
        if (!signedIn()) return Promise.resolve(false);
        if (syncing) return syncing;
        syncing = (async () => {
            try {
                const sentLog = log(), sentSp = spends();
                const d = await api('sync', {results: sentLog.slice(0, 1000), spends: sentSp});
                profile = d.profile;
                store.set('profile', profile);
                const gone = new Set(sentLog.slice(0, 1000).map(g => g.uid)), goneSp = new Set(sentSp.map(s => s.uid));
                store.set('log', log().filter(g => !gone.has(g.uid)));
                store.set('spends', spends().filter(s => !goneSp.has(s.uid)));
                if (d.newBadges && d.newBadges.length) fresh = fresh.concat(d.newBadges);
                changed();
                return true;
            } catch (e) {
                if (e.code === 'unauthenticated') {
                    user = profile = csrf = null;
                    store.del('user');
                    store.del('profile');
                    changed();
                } else if (e.code === 'email_unverified' && user) {
                    user.mustVerify = true;
                    store.set('user', user);
                    changed();
                }
                return false;
            } finally {
                syncing = null;
            }
        })();
        return syncing;
    }

    let counting = false;

    /**
     * The games finished without an account, for the totals of the administrators: mode, outcome, length and day, with no
     * name and no identifier. So that a device is counted once, it says itself which days are new and how many days
     * it had not played (0 = never before, 14 = 14 or more); nothing else about it leaves.
     */
    async function countGuests() {
        if (counting || signedIn() || !config.accounts || navigator.onLine === false) return;
        const all = log(), games = all.filter(g => g.toCount).slice(0, 40);
        if (!games.length) return;
        counting = true;
        try {
            const played = [...new Set(games.map(g => g.day))].sort(), days = [];
            // Who already played before this count existed is not new: the games kept on the device tell
            let last = store.get('counted', null) || all.filter(g => !g.toCount && g.day < played[0]).map(g => g.day).sort().pop() || null;
            for (const day of played) {
                if (last && day <= last) continue;
                days.push({day, gap: last ? Math.min(14, Math.round((Date.parse(day) - Date.parse(last)) / 864e5)) : 0});
                last = day;
            }
            await api('guest.count', {games: games.map(g => ({mode: g.mode, outcome: g.outcome, seconds: g.seconds, day: g.day})), days});
            const sent = new Set(games.map(g => g.uid));
            store.set('counted', last);
            store.set('log', log().map(g => {
                if (!sent.has(g.uid)) return g;
                const {toCount, ...rest} = g;
                return Object.assign(rest, {counted: 1}); // if an account is made later, it is not counted again
            }));
        } catch (e) {
            return; // offline or busy: with the next game, or the next time the game is opened
        } finally {
            counting = false;
        }
        if (log().some(g => g.toCount)) countGuests();
    }

    function setUser(u, p) {
        user = u;
        if (p) profile = p;
        store.set('user', user);
        if (profile) store.set('profile', profile);
    }

    /** Sign-out and deletion leave nothing of the account on the device. */
    function forgetDevice() {
        user = profile = csrf = null;
        for (const k of ['user', 'profile', 'log', 'spends', 'lessons', 'session']) store.del(k);
        changed();
    }

    // ---------------------------------------------------------------- the panel of the home and the coins on the game screen
    const live = new Set(); // what is on the page and follows the progress: [element, draw]

    function changed() {
        for (const item of live) {
            if (!item[0].isConnected) live.delete(item);
            else item[1]();
        }
        tellPlayGames();
        if (A.onChange) A.onChange();
        if (app().on) app().changed();
    }

    // ---------------------------------------------------------------- Google Play Games (the Android apps that have it)
    /** True only inside an app whose Google Play Games is set up: on the web and in the older apps nothing changes. */
    const playGames = () => {
        const app = window.GameKitAndroid;
        return !!(app && app.playGames && app.playGames());
    };

    /**
     * The badges reached so far, for the achievements of Google Play Games. The server gives them to who has an account;
     * without one (or offline) those that can be told from the progress on the device count too, with the same rules as
     * gk_badges() in server.php.
     */
    function reached() {
        const v = view(), out = new Set(Object.keys(v.badges)), at = (n, name, steps) => steps.forEach(x => n >= x && out.add(name + '_' + x));
        at(v.wins, 'win', [1, 10, 50, 200]);
        at(v.maxLevel, 'level', [10, 50, 100, 200, 300]);
        at(v.stars.split('').filter(x => x === '3').length, 'stars', [30, 150]);
        at(v.survivalBest, 'survival', [5, 10, 20]);
        at(v.rank, 'rank', [4, 7, 9]);
        at(Math.max(v.streak, v.dailyBest, v.dailyDone ? 1 : 0), 'daily', [1, 7, 30]);
        if (C.lessons && v.lessons.length >= C.lessons) out.add('learn_all');
        return Art.list(C).filter(id => out.has(id));
    }

    let told = '';

    function tellPlayGames() {
        try {
            if (!playGames()) return;
            const ids = JSON.stringify(reached());
            if (ids === told) return;
            told = ids;
            window.GameKitAndroid.achievements(ids);
        } catch (e) { /* the game comes first */
        }
    }

    function follow(el, draw) {
        live.add([el, draw]);
        draw();
        return el;
    }

    const tierName = i => t('tier_' + i);
    const rankName = i => t('rank_' + i);
    const tierChip = i => h('span.gk-tier.gk-t' + i, tierName(i));

    function avatarEl(av, size, picture) {
        if (!av && picture && /^https:\/\/(www\.)?savaccount\.eu\//.test(picture)) return h('img.gk-avatar', {src: picture, alt: '', width: size, height: size, referrerpolicy: 'no-referrer'});
        return Art.avatar(av, size, C);
    }

    function xpBar(v) {
        const r = v.rank, from = R.ranks[r], to = R.ranks[r + 1];
        const pct = to ? Math.min(100, Math.round((v.xp - from) * 100 / (to - from))) : 100;
        return h('div.gk-xp', {title: to ? t('xp_to_next', {n: num(to - v.xp), rank: rankName(r + 1)}) : t('xp_max')},
            h('div.gk-xp-bar', h('i', {style: {width: pct + '%'}})), h('span', to ? `${num(v.xp)} / ${num(to)} XP` : `${num(v.xp)} XP`));
    }

    /** The panel a game puts in its home: who is playing, and the ways to play. */
    function panel() {
        const el = h('section.gk-panel');
        if (C.accent) el.style.setProperty('--gk-accent', C.accent);
        return follow(el, () => {
            const v = view(), inAcc = signedIn();
            const tile = (ic, title, sub, onclick, o) => h('button.gk-tile' + (o && o.locked ? '.gk-locked' : '') + (o && o.done ? '.gk-done' : ''), {type: 'button', onclick},
                h('span.gk-tile-ic', icon(ic)), h('span.gk-tile-tx', h('strong', title), h('small', sub)), o && o.locked ? icon('lock', 'gk-tile-lock') : o && o.done ? icon('tick', 'gk-tile-lock') : null);
            const head = !config.accounts && !inAcc
                ? h('div.gk-me.gk-guest', h('div.gk-me-main', h('strong', rankName(v.rank)), xpBar(v)), h('span.gk-coins', icon('coin'), num(v.coins)))
                : inAcc
                    ? h('button.gk-me', {type: 'button', onclick: showProfile, 'aria-label': t('profile')}, avatarEl(user.avatar, 44, user.picture),
                        h('div.gk-me-main', h('strong', user.username || user.name, h('span.gk-rank', rankName(v.rank))), xpBar(v)), h('span.gk-coins', icon('coin'), num(v.coins)))
                    : h('div.gk-me.gk-guest', h('div.gk-me-main', h('strong', rankName(v.rank), h('span.gk-rank', `${num(v.xp)} XP`)),
                            h('small.gk-muted', user && user.mustVerify ? t('verify_pending') : v.xp ? t('guest_pitch_have', {coins: num(v.coins)}) : t('guest_pitch'))),
                        h('button.gk-btn.gk-primary', {type: 'button', onclick: () => (user && user.mustVerify ? showVerifyGate() : showSignIn())}, icon('user'), user && user.mustVerify ? t('verify_title') : t('sign_in')));
            const next = Math.min(R.levels, v.maxLevel + 1);
            const tiles = [
                tile('map', A.levelsName ? A.levelsName() : t('mode_levels'), inAcc ? (v.maxLevel >= R.levels ? t('levels_all_done') : t('levels_next', {n: next, tier: tierName(levelTier(next))})) : t('levels_locked'),
                    () => (inAcc ? (A.levels ? A.levels() : showLevels()) : showSignIn('register', t('levels_need_account'))), {locked: !inAcc}),
                C.daily ? tile('sun', t('mode_daily'), v.dailyDone ? t('daily_done', {n: v.streak}) : t('daily_sub', {tier: tierName(dailyTier(today()))}), showDaily, {done: v.dailyDone}) : null,
                tile('flame', t('mode_survival'), v.survivalBest ? t('survival_best', {n: v.survivalBest}) : t('survival_sub'), showSurvival),
                A.training === false ? null : tile('target', t('mode_training'), t('training_sub'), showTraining),
                C.lessons && A.learn ? tile('book', t('mode_learn'), t('learn_sub', {n: v.lessons.length, of: C.lessons}), () => A.learn(), {done: v.lessons.length >= C.lessons}) : null,
                inAcc ? tile('users', t('friends'), t('friends_sub'), () => showProfile('friends')) : null,
                inAcc ? tile('medal', t('badges'), t('badges_sub', {n: Object.keys(v.badges).length, of: Art.list(C).length}), () => showProfile('badges')) : null,
                playGames() ? tile('trophy', t('play_games'), t('play_games_sub'), () => window.GameKitAndroid.showAchievements()) : null,
                // Only the administrators of the game see it (the API checks again on every request)
                inAcc && user.isAdmin ? tile('gear', t('admin_area'), t('admin_sub'), () => location.assign('admin.php')) : null,
            ];
            put(el, head, inviteBar(), h('div.gk-tiles', tiles));
        });
    }

    /** The coins, for the game screen. Hidden without an account: there tips cost nothing. */
    function hud() {
        const el = h('span.gk-hud', {title: t('coins')});
        return follow(el, () => {
            el.hidden = !signedIn();
            put(el, icon('coin'), num(view().coins));
        });
    }

    // ---------------------------------------------------------------- tips
    const tipCost = kind => (signedIn() ? ((C.tips || {})[kind] || 0) : 0);

    /**
     * Before giving a tip: true when it can be given. With an account it costs coins (kit.json); in a game against
     * another player there are no tips at all.
     */
    function tip(kind) {
        if (S && S.mode === 'online') {
            toast(t('tip_online'), 'bad');
            return false;
        }
        const cost = tipCost(kind);
        if (!cost) return true;
        if (view().coins < cost) {
            toast(t('tip_no_coins', {n: cost}), 'bad');
            return false;
        }
        store.set('spends', spends().concat({uid: uid(), kind: 'tip', ref: kind, coins: cost}));
        toast('−' + cost + ' ' + t('coins').toLowerCase());
        changed();
        if (navigator.onLine !== false) sync();
        return true;
    }

    // ---------------------------------------------------------------- playing: the session
    let S = null; // {mode, level, tier, diff, seed, day, round, seconds, room, opp}

    const diffOfTier = tier => (tier + 0.5) / 7;

    function begin(s) {
        S = s;
        store.set('session', S);
        A.play(Object.assign({}, S));
    }

    function playLevel(n) {
        begin({mode: 'level', level: n, tier: levelTier(n), diff: (n - 1) / (R.levels - 1), seed: hash(C.slug + ':level:' + n)});
    }

    function playDaily() {
        const day = today(), tier = dailyTier(day);
        begin({mode: 'daily', day, tier, diff: diffOfTier(tier), seed: hash(C.slug + ':daily:' + day)});
    }

    function playSurvival(round, run) {
        const tier = Math.min(6, div(round, 2));
        begin({mode: 'survival', round, tier, diff: Math.min(1, (round + 0.5) / 14), seed: hash(C.slug + ':run:' + run + ':' + round), run, seconds: S && S.mode === 'survival' ? S.seconds : 0});
    }

    function playTraining(tier) {
        begin({mode: 'training', tier, diff: diffOfTier(tier), seed: (Math.random() * 4294967296) >>> 0});
    }

    /** The game is leaving a game that is not finished. A run of Survival ends there, with what it had reached. */
    function abandon() {
        const s = S;
        S = null;
        store.del('session');
        if (s && s.mode === 'survival' && s.round > 0) record({mode: 'survival', outcome: 'loss', score: s.round, seconds: s.seconds || 0, tier: s.tier});
    }

    /** Adds a finished game to those to send, with what it is worth; returns it with the rank before and after. */
    function record(g) {
        const before = view();
        const full = Object.assign({uid: uid(), level: 0, tier: 0, score: 0, seconds: 0, hints: 0, mistakes: 0, day: today()}, g);
        full.seconds = Math.round(full.seconds);
        Object.assign(full, estimate(full, before));
        if (!signedIn()) full.toCount = 1;
        store.set('log', log().concat(full).slice(-1400));
        const after = view();
        changed();
        const done = signedIn() && navigator.onLine !== false ? sync() : Promise.resolve(false);
        countGuests();
        return {g: full, before, after, done};
    }

    /** The game is over. r: {outcome: 'win'|'loss'|'draw', seconds, hints, mistakes}. Returns false when no session was open. */
    function finish(r) {
        const s = S;
        if (!s) return false;
        if (s.mode === 'survival') {
            s.seconds = (s.seconds || 0) + (r.seconds || 0);
            if (r.outcome === 'win') {
                s.round++;
                store.set('session', s);
                return showRound(s), true;
            }
            S = null;
            store.del('session');
            s.extra = r.extra || null;
            return showSummary(record({mode: 'survival', outcome: 'loss', score: s.round, seconds: s.seconds, tier: s.tier}), s), true;
        }
        S = null;
        store.del('session');
        const g = {mode: s.mode, outcome: r.outcome, seconds: r.seconds || 0, hints: r.hints || 0, mistakes: r.mistakes || 0, tier: s.tier};
        s.extra = r.extra || null; // something of the game to show in the summary (a Node), e.g. the solution
        if (s.mode === 'level') g.level = s.level;
        if (s.mode === 'daily') g.day = s.day;
        if (s.mode === 'online') Object.assign(g, {opp: s.opp ? s.opp.username : '', room: s.room});
        showSummary(record(g), s);
        return true;
    }

    /** A lesson has been finished (Learn). */
    function lessonDone(n) {
        if (view().lessons.includes(n)) return null;
        // The reward is worked out first: once the lesson is marked as done it would be worth nothing
        const out = record({mode: 'learn', level: n, outcome: 'win'});
        if (!signedIn()) store.set('lessons', store.get('lessons', []).concat(n));
        toast(`+${out.g.xp} XP · +${out.g.coins} ${t('coins').toLowerCase()}`, 'ok');
        out.done.then(showFreshBadges);
        return out.g;
    }

    function showRound(s) {
        const [xp, coins] = survivalReward(s.round);
        const m = modal([h('div.gk-result', h('div.gk-result-ic.gk-ok', icon('flame')), h('h3', t('round_done', {n: s.round})),
            h('p.gk-muted', t('round_next', {tier: tierName(Math.min(6, div(s.round, 2)))})), h('div.gk-gain', h('span', '+' + xp + ' XP'), h('span', icon('coin'), '+' + coins))),
            h('div.gk-stack', h('button.gk-btn.gk-primary.gk-block', {
                type: 'button', onclick: () => {
                    go = true;
                    m.close();
                }
            }, icon('play'), t('continue')), h('button.gk-btn.gk-ghost.gk-block', {type: 'button', onclick: () => m.close()}, t('survival_stop')))], {
            persistent: true, onclose: () => {
                if (go) return playSurvival(s.round, s.run);
                S = null;
                store.del('session');
                showSummary(record({mode: 'survival', outcome: 'loss', score: s.round, seconds: s.seconds, tier: s.tier}), s);
            }
        });
        let go = false;
    }

    function starsEl(n, big) {
        return h('div.gk-stars' + (big ? '.gk-big' : ''), {'aria-label': t('stars_n', {n})}, [1, 2, 3].map(i => {
            const s = icon('star', i <= n ? 'gk-on' : '');
            s.style.animationDelay = (i * 0.16) + 's';
            return s;
        }));
    }

    function badgeCard(id, earned, onclick) {
        return h('button.gk-badge' + (earned ? '' : '.gk-off'), {type: 'button', onclick, title: t('badge_' + id)}, Art.badge(id, C, !earned), h('span', t('badge_' + id)));
    }

    function showBadge(id, earnedAt) {
        modal([h('div.gk-badge-big' + (earnedAt ? '' : '.gk-off'), Art.badge(id, C, !earnedAt)), h('h3', {style: {textAlign: 'center'}}, t('badge_' + id)),
            h('p.gk-muted', {style: {textAlign: 'center'}}, t('badge_' + id + '_how')),
            h('p.gk-muted', {style: {textAlign: 'center'}}, earnedAt ? t('badge_earned', {date: new Date(String(earnedAt).replace(' ', 'T') + 'Z').toLocaleDateString(lang(), {year: 'numeric', month: 'long', day: 'numeric'})}) : t('badge_locked'))]);
    }

    /** The badges the server has just given, one dialog for all of them. */
    function showFreshBadges() {
        if (!fresh.length) return;
        const ids = fresh;
        fresh = [];
        const m = modal([h('h3', {style: {textAlign: 'center'}}, t(ids.length > 1 ? 'badges_new' : 'badge_new')),
            h('div.gk-badges.gk-fresh', ids.map(id => h('div.gk-badge', Art.badge(id, C, false), h('span', t('badge_' + id))))),
            h('div.gk-stack', h('button.gk-btn.gk-primary.gk-block', {type: 'button', onclick: () => m.close()}, t('great')))]);
    }

    /** After a game: what happened and what it was worth. */
    function showSummary(out, s) {
        const g = out.g, win = g.outcome === 'win', surv = g.mode === 'survival';
        const rankUp = out.after.rank > out.before.rank;
        const title = surv ? t('survival_over', {n: g.score}) : win ? t(g.mode === 'level' ? 'level_done' : 'you_won', {n: g.level}) : g.outcome === 'draw' ? t('draw') : t('you_lost');
        const sub = g.mode === 'level' ? `${t('level_n', {n: g.level})} · ${tierName(g.tier)}` : g.mode === 'daily' ? `${t('mode_daily')} · ${tierName(g.tier)}`
            : g.mode === 'online' ? (s.opp ? t('versus', {name: s.opp.username}) : t('mode_online')) : surv ? t('mode_survival') : `${t('mode_training')} · ${tierName(g.tier)}`;
        const r = out.after.rank, from = R.ranks[r], to = R.ranks[r + 1];
        const bar = h('i', {style: {width: (out.before.rank === r && to ? Math.round((out.before.xp - from) * 100 / (to - from)) : 0) + '%'}});
        const extra = h('div.gk-stack');
        const actions = h('div.gk-stack');
        const close = fn => () => {
            next = fn;
            m.close();
        };
        let next = null;
        if (g.mode === 'level' && win && g.level < R.levels) actions.append(h('button.gk-btn.gk-primary.gk-block', {type: 'button', onclick: close(() => playLevel(g.level + 1))}, icon('play'), t('next_level')));
        if (g.mode === 'level' && !win) actions.append(h('button.gk-btn.gk-primary.gk-block', {type: 'button', onclick: close(() => playLevel(g.level))}, icon('play'), t('retry')));
        if (surv) actions.append(h('button.gk-btn.gk-primary.gk-block', {type: 'button', onclick: close(() => playSurvival(0, uid()))}, icon('flame'), t('survival_again')));
        if (g.mode === 'training') actions.append(h('button.gk-btn.gk-primary.gk-block', {type: 'button', onclick: close(() => playTraining(g.tier))}, icon('play'), t('play_again')));
        if (g.mode === 'daily') actions.append(h('button.gk-btn.gk-primary.gk-block', {type: 'button', onclick: close(showDaily)}, icon('trophy'), t('daily_board')));
        if (g.mode === 'online') {
            if (A.rematch) actions.append(h('button.gk-btn.gk-primary.gk-block', {type: 'button', onclick: close(() => A.rematch())}, icon('swords'), t('rematch')));
            if (s.opp && signedIn()) {
                const h2h = h('p.gk-muted.gk-h2h');
                extra.append(h2h);
                if (!s.opp.friend) {
                    const add = h('button.gk-btn.gk-soft.gk-block', {
                        type: 'button', onclick: async () => {
                            try {
                                await busy(add, () => api('friends.add', {username: s.opp.username}));
                                s.opp.friend = true;
                                put(add, icon('tick'), t('friend_added', {name: s.opp.username}));
                                add.disabled = true;
                            } catch (e) {
                                toast(e.message, 'bad');
                            }
                        }
                    }, icon('plus'), t('friend_add_name', {name: s.opp.username}));
                    extra.append(add);
                }
                out.done.then(() => api('friends.list')).then(d => {
                    const f = d.friends.find(x => x.username === s.opp.username);
                    if (f) h2h.textContent = t('h2h_line', {name: f.username, w: f.w, l: f.l, d: f.d});
                }).catch(() => {
                });
            } else if (!signedIn() && config.accounts) extra.append(h('p.gk-muted', t('online_guest')));
        }
        actions.append(h('button.gk-btn.gk-ghost.gk-block', {type: 'button', onclick: close(() => A.home && A.home())}, t('back_home')));
        const m = modal([h('div.gk-result',
            h('div.gk-result-ic' + (win || (surv && g.score > 0) ? '.gk-ok' : g.outcome === 'draw' ? '' : '.gk-bad'), icon(surv ? 'flame' : win ? 'trophy' : g.outcome === 'draw' ? 'swords' : 'heart')),
            h('h3', title), h('p.gk-muted', sub),
            win && g.mode !== 'online' ? starsEl(g.stars, true) : null,
            g.mode !== 'online' && !surv ? h('p.gk-facts', h('span', icon('clock'), fmtTime(g.seconds)), h('span', t('mistakes_n', {n: g.mistakes})), h('span', t('hints_n', {n: g.hints}))) : null,
            s.extra instanceof Node ? h('div.gk-extra', s.extra) : null,
            h('div.gk-gain', h('span', '+' + g.xp + ' XP'), h('span', icon('coin'), '+' + g.coins)),
            g.xp + g.coins === 0 && g.mode === 'daily' && win ? h('p.gk-muted', t('daily_again')) : null,
            h('div.gk-rankline', h('strong', rankName(r)), to ? h('span', `${num(out.after.xp)} / ${num(to)} XP`) : h('span', `${num(out.after.xp)} XP`)),
            h('div.gk-xp-bar', bar),
            rankUp ? h('p.gk-rankup', icon('bolt'), t('rank_up', {rank: rankName(r)})) : null,
            !signedIn() && config.accounts ? h('button.gk-btn.gk-soft.gk-block', {type: 'button', onclick: close(() => showSignIn('register'))}, icon('user'), t('summary_guest')) : null),
            extra, actions], {
            cls: '.gk-sum', persistent: true, nofocus: true, back: () => m.close(), onclose: () => {
                if (next) next(); else if (A.home) A.home();
                out.done.then(showFreshBadges);
            }
        });
        requestAnimationFrame(() => requestAnimationFrame(() => {
            bar.style.width = (to ? Math.min(100, Math.round((out.after.xp - from) * 100 / (to - from))) : 100) + '%';
        }));
    }

    // ---------------------------------------------------------------- the modes
    function showLevels() {
        const v = view(), open = Math.min(R.levels, v.maxLevel + 1);
        const total = v.stars.split('').reduce((a, c) => a + (+c || 0), 0);
        const groups = R.levelTiers.map((last, tier) => {
            const first = tier ? R.levelTiers[tier - 1] + 1 : 1;
            const cells = [];
            for (let n = first; n <= last; n++) {
                const done = n <= v.maxLevel, locked = n > open, st = done ? +v.stars[n - 1] || 1 : 0;
                cells.push(h('button.gk-lv' + (done ? '.gk-done' : '') + (n === open && !done ? '.gk-now' : ''), {
                    type: 'button', disabled: locked, 'aria-label': t('level_n', {n}) + (done ? ', ' + t('stars_n', {n: st}) : ''), onclick: () => {
                        m.close();
                        playLevel(n);
                    }
                }, locked ? icon('lock') : h('b', String(n)), done ? h('span.gk-lv-st', [1, 2, 3].map(i => h('i' + (i <= st ? '.on' : '')))) : null));
            }
            return h('section.gk-lvg.gk-t' + tier, h('header', tierChip(tier), h('span.gk-muted', `${first}–${last}`)), h('div.gk-lvs', cells));
        });
        const m = modal([app().on ? null : h('h3', t('mode_levels')),
            h('p.gk-muted', t('levels_progress', {n: v.maxLevel, of: R.levels, stars: total, max: R.levels * 3})),
            h('div.gk-xp-bar', h('i', {style: {width: Math.round(v.maxLevel * 100 / R.levels) + '%'}})),
            h('div.gk-levels', groups)], {wide: true, full: true, nofocus: true, title: t('mode_levels')});
        const now = m.box.querySelector('.gk-now') || m.box.querySelector('.gk-lv.gk-done:last-of-type');
        if (now) requestAnimationFrame(() => now.scrollIntoView({block: 'center'}));
    }

    function showDaily() {
        const v = view(), day = today(), tier = dailyTier(day);
        const board = h('div.gk-board', h('p.gk-muted', signedIn() ? t('loading') : t('daily_board_guest')));
        const m = modal([h('div.gk-result', h('div.gk-result-ic.gk-ok', icon('sun')), h('h3', t('mode_daily')),
            h('p.gk-muted', new Date(day + 'T12:00:00Z').toLocaleDateString(lang(), {weekday: 'long', day: 'numeric', month: 'long'})),
            h('p', tierChip(tier), ' ', h('span.gk-muted', t('daily_same'))),
            h('p.gk-streak', icon('flame'), t('daily_streak', {n: v.streak}))),
            h('div.gk-stack', h('button.gk-btn.gk-primary.gk-block', {
                type: 'button', onclick: () => {
                    m.close();
                    playDaily();
                }
            }, icon('play'), v.dailyDone ? t('daily_replay') : t('play')), v.dailyDone ? h('p.gk-muted', {style: {textAlign: 'center'}}, t('daily_again')) : null),
            h('h4', t('daily_board')), board], {nofocus: true});
        if (config.accounts) api('board.daily').then(d => {
            put(board, d.rows.length ? h('ol.gk-rows', d.rows.map(x => h('li' + (x.me ? '.gk-mine' : ''), h('span.gk-pos', String(x.pos)), avatarEl(x.avatar, 28),
                h('strong', x.username, x.friend ? h('span.gk-rank', t('friend')) : null), starsEl(x.stars), h('span.gk-time', fmtTime(x.seconds))))) : h('p.gk-muted', t('daily_board_empty')));
        }).catch(() => put(board, h('p.gk-muted', t('err_network'))));
    }

    function showSurvival() {
        const v = view();
        const m = modal([h('div.gk-result', h('div.gk-result-ic.gk-ok', icon('flame')), h('h3', t('mode_survival')), h('p.gk-muted', A.survivalText ? A.survivalText() : t('survival_text')),
            v.survivalBest ? h('p.gk-streak', icon('trophy'), t('survival_best', {n: v.survivalBest})) : null),
            h('div.gk-stack', h('button.gk-btn.gk-primary.gk-block', {
                type: 'button', onclick: () => {
                    m.close();
                    playSurvival(0, uid());
                }
            }, icon('play'), t('start')))], {nofocus: true});
    }

    function showTraining() {
        const m = modal([h('h3', t('mode_training')), h('p.gk-muted', t('training_text')),
            h('div.gk-train', [0, 1, 2, 3, 4, 5, 6].map(tier => h('button.gk-train-b.gk-t' + tier, {
                type: 'button', onclick: () => {
                    m.close();
                    playTraining(tier);
                }
            }, h('strong', tierName(tier)), h('span.gk-dots', [0, 1, 2, 3, 4, 5, 6].map(i => h('i' + (i <= tier ? '.on' : '')))))))], {nofocus: true});
    }

    // ---------------------------------------------------------------- playing against someone
    let invites = [];

    function inviteBar() {
        if (!invites.length || !A.joinRoom) return null;
        const inv = invites[0];
        const drop = () => {
            invites = invites.filter(x => x.id !== inv.id);
            api('invite.done', {id: inv.id}).catch(() => {
            });
            changed();
        };
        return h('div.gk-invite', avatarEl(inv.avatar, 32), h('span', t('invite_from', {name: inv.from})),
            h('button.gk-btn.gk-primary', {
                type: 'button', onclick: () => {
                    drop();
                    A.joinRoom(inv.room);
                }
            }, t('join')), h('button.gk-btn.gk-ghost', {type: 'button', 'aria-label': t('close'), onclick: drop}, icon('close')));
    }

    async function pollInvites() {
        if (!signedIn() || !A.joinRoom || document.visibilityState !== 'visible' || S) return;
        try {
            const d = await api('invites');
            if (JSON.stringify(d.invites) !== JSON.stringify(invites)) {
                invites = d.invites;
                changed();
            }
        } catch (e) { /* later */
        }
    }

    const online = {
        /** The game has entered a room against someone: from now on there are no tips, and the usernames are looked up. */
        enter(room) {
            S = {mode: 'online', room: String(room || ''), opp: null, tier: 3};
            if (signedIn() && S.room) online.hello();
        },
        async hello() {
            const s = S;
            if (!s || s.mode !== 'online' || !signedIn() || !csrf) return null; // reloaded during a game: start() asks again
            try {
                const d = await api('room.hello', {room: s.room});
                if (d.players.length && S === s) {
                    s.opp = d.players[0];
                    if (A.onOpponent) A.onOpponent(s.opp);
                }
            } catch (e) { /* the game goes on without the name */
            }
            return s.opp;
        },
        opponent: () => (S && S.mode === 'online' ? S.opp : null),
        /** The opponent has been blocked (safety.js): they are no longer a friend, so they cannot invite the player either. */
        async unfriend(username) {
            if (signedIn()) await api('friends.remove', {username}).catch(() => {
            });
        },
        /** The room has been left without a result. */
        leave() {
            if (S && S.mode === 'online') S = null;
        },
        /** The game against someone is over: {outcome, seconds}. */
        async finish(r) {
            if (!S || S.mode !== 'online') return false;
            if (signedIn() && !S.opp) await online.hello();
            return finish(r);
        },
    };

    /** Invites a friend to a room the game has just opened. */
    async function challenge(username) {
        if (!A.createRoom) return;
        try {
            const room = await A.createRoom();
            if (!room) return;
            await api('invite.send', {username, room});
            toast(t('invite_sent', {name: username}), 'ok');
        } catch (e) {
            toast(e.message, 'bad');
        }
    }

    // ---------------------------------------------------------------- signing in
    const field = (label, input, hint) => h('label.gk-field', h('span', label), input, hint ? h('small.gk-muted', hint) : null);
    const input = (type, value, auto, more) => h('input', Object.assign({type, value: value || '', autocomplete: auto, autocapitalize: 'none', spellcheck: 'false'}, more || {}));
    const usernameInput = v => input('text', v, 'username', {maxlength: 20, pattern: '[A-Za-z0-9_]{3,20}'});
    /** In the installed games the notice opens in an inner screen, over the form being filled in. */
    const privacyHere = e => {
        if (!app().on) return;
        e.preventDefault();
        app().privacy();
    };
    const privacyCheck = () => {
        const box = h('input', {type: 'checkbox'});
        return {box, el: h('label.gk-check', box, h('span', t('privacy_a'), h('a', {href: 'privacy.html', target: '_blank', rel: 'noopener', onclick: privacyHere}, t('privacy_b'))))};
    };

    function form(submitLabel, fields, onsubmit, more) {
        const err = h('p.gk-error', {role: 'alert', hidden: true});
        const submit = h('button.gk-btn.gk-primary.gk-block', {type: 'submit'}, submitLabel);
        const f = h('form.gk-form', {
            // The key of the keyboard goes to the next empty field, the last one sends
            novalidate: true, onkeydown: e => {
                if (!app().on || e.key !== 'Enter' || e.isComposing || !e.target.matches('.gk-field input')) return;
                const next = [...f.querySelectorAll('.gk-field input')].find(i => !i.value && i !== e.target);
                if (!next) return;
                e.preventDefault();
                next.focus();
            }, onsubmit: async e => {
                e.preventDefault();
                err.hidden = true;
                try {
                    await busy(submit, onsubmit);
                } catch (ex) {
                    err.textContent = ex.message;
                    err.hidden = false;
                }
            }
        }, fields, err, submit, more);
        const all = [...f.querySelectorAll('.gk-field input')];
        all.forEach((i, k) => i.setAttribute('enterkeyhint', k < all.length - 1 ? 'next' : 'go'));
        return f;
    }

    /** Signing in, registering, a forgotten password: a dialog on the site, one whole screen in the installed games. */
    const authModal = (title, text, content, opts) => app().on
        ? modal([h('div.gk-auth-brand', h('img', {src: 'icons/icon-192.png', alt: '', width: 60, height: 60}), h('h3', title), text ? h('p', text) : null), content], Object.assign({}, opts, {cls: '.gk-auth' + (opts && opts.cls || '')}))
        : modal([h('h3', title), text ? h('p.gk-muted', text) : null, content]);

    const G_LOGO = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.900 6.9-17.200z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
    const inApp = /App\/Android/.test(navigator.userAgent);
    const native = window.GameKitAndroid || null; // the bridge of the Android apps that have one
    const nativeWait = {};
    window.GameKitNative = {
        /** Called by the Android app: (kind, value, error). */
        result(kind, value, error) {
            const w = nativeWait[kind];
            delete nativeWait[kind];
            if (w) (error ? w.reject(new Error(error)) : w.resolve(value));
        },
    };
    let gis = null;
    const loadGis = () => gis || (gis = new Promise((resolve, reject) => {
        const sc = document.createElement('script');
        sc.src = 'https://accounts.google.com/gsi/client?hl=' + encodeURIComponent(lang()); // its texts in the language of the game
        sc.async = true;
        sc.onload = () => resolve(window.google);
        sc.onerror = () => {
            gis = null;
            reject(new Error('Google unreachable'));
        };
        document.head.appendChild(sc);
    }));
    const isDark = () => {
        const root = document.documentElement, th = root.getAttribute('data-theme');
        return th === 'dark' || (th !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    };
    /** Google's own button needs its script, which a WebView cannot run: there only an app with the bridge shows one. */
    const googleOn = () => !!config.googleClientId && (!inApp || !!(native && native.googleSignIn));

    async function googleButton(slot, onCredential, text) {
        if (!googleOn()) return;
        if (native && native.googleSignIn) {
            const b = h('button.gk-btn.gk-google.gk-block' + (isDark() ? '.gk-dark' : ''), { // Google's own colours, light or dark as its web button
                type: 'button', onclick: async () => {
                    try {
                        const token = await busy(b, () => new Promise((resolve, reject) => {
                            nativeWait.google = {resolve, reject};
                            native.googleSignIn(config.googleClientId);
                        }));
                        if (token) onCredential(token);
                    } catch (e) {
                        if (e.message !== 'cancelled') toast(t('google_off'), 'bad');
                    }
                }
            }, h('span.gk-g'), h('span', t('google_continue')));
            b.firstChild.innerHTML = G_LOGO;
            put(slot, b);
            return;
        }
        try {
            const g = await loadGis();
            g.accounts.id.initialize({client_id: config.googleClientId, callback: r => onCredential(r.credential), ux_mode: 'popup', auto_select: false, cancel_on_tap_outside: true, itp_support: true, use_fedcm_for_button: true});
            await new Promise(r => requestAnimationFrame(r)); // measured once it is on the page: as wide as the SavAccount button above it
            g.accounts.id.renderButton(slot, {type: 'standard', theme: isDark() ? 'filled_black' : 'outline', size: 'large', text: text || 'continue_with', shape: 'rectangular', logo_alignment: 'center', width: Math.min(Math.max((slot.parentElement || slot).getBoundingClientRect().width, 220), 400), locale: lang()});
        } catch (e) {
            put(slot);
        }
    }

    async function afterSignIn(d) {
        const had = log().length;
        setUser(d.user, d.profile);
        changed();
        if (user.mustVerify) return showVerifyGate();
        const ok = await sync();
        toast(ok ? (had ? t('imported') : t('signed_in')) : t('sync_later'), ok ? 'ok' : undefined);
        showFreshBadges();
        pollInvites();
    }

    function showSignIn(mode, why, address, still) {
        mode = mode === 'register' || mode === 'login' ? mode : store.get('authMode', 'register');
        if (!config.accounts) return toast(t('accounts_off'), 'bad');
        const name = input('text', '', 'name', {autocapitalize: 'words'}), username = usernameInput(), email = input('email', address, 'email'), pw = input('password', '', mode === 'login' ? 'current-password' : 'new-password');
        const privacy = privacyCheck();
        const gslot = googleOn() ? h('div.gk-gslot') : null;
        const sav = window.Identity ? window.Identity.button(config.savAccount) : null;
        const v = view();
        // As in SavOffice: email and password first, then "or" and the other ways (SavAccount, Google)
        const others = gslot || sav;
        const m = authModal(app().on ? C.name : t('account'), why || (v.xp && mode === 'register' ? t('account_pitch_have', {xp: num(v.xp), coins: num(v.coins)}) : t('account_pitch')), [
            h('div.gk-seg', {role: 'tablist'}, [['register', 'sign_up'], ['login', 'sign_in']].map(([k, label]) => h('button' + (k === mode ? '.sel' : ''), {
                type: 'button', role: 'tab', 'aria-selected': String(k === mode), onclick: () => {
                    if (k === mode) return;
                    store.set('authMode', k);
                    m.close();
                    showSignIn(k, why, email.value, true);
                }
            }, t(label)))),
            form(t(mode === 'login' ? 'sign_in' : 'sign_up'), [
                mode === 'register' ? field(t('name'), name) : null,
                mode === 'register' ? field(t('username'), username, t('username_hint')) : null,
                field(t('email'), email), field(t(mode === 'login' ? 'password' : 'password_new'), pw, mode === 'register' ? t('password_hint') : null),
                mode === 'register' ? privacy.el : null,
            ], async () => {
                if (mode === 'register' && !privacy.box.checked) throw new Error(t('err_privacy_required'));
                const d = mode === 'login' ? await api('auth.login', {email: email.value, password: pw.value})
                    : await api('auth.register', {lang: lang(), name: name.value, username: username.value, email: email.value, password: pw.value, acceptPrivacy: true});
                m.close();
                if (d.checkEmail) return showCheckEmail(email.value.trim());
                await afterSignIn(d);
            }, mode === 'login' && config.mail ? h('button.gk-btn.gk-ghost.gk-block', {
                type: 'button', onclick: () => {
                    m.close();
                    showForgot(email.value);
                }
            }, t('forgot')) : null),
            others ? h('div.gk-divider', h('span', t('or'))) : null,
            others ? h('div.gk-providers', sav, gslot) : null,
            others ? h('p.gk-muted.gk-small.gk-center', googleOn() ? t('providers_note') : t('providers_note').replace(/ (?:or|o|ou|oder|или|أو|或) Google/, '')) : null], {cls: still ? '.gk-still' : ''});
        if (gslot) googleButton(gslot, cred => googleSignIn(cred, m), mode === 'login' ? 'continue_with' : 'signup_with');
    }

    async function googleSignIn(credential, parent) {
        try {
            const d = await api('auth.google', {credential});
            parent.close();
            await afterSignIn(d);
        } catch (e) {
            if (window.Identity && window.Identity.handle(e)) return parent.close();
            if (e.code !== 'needs_signup') return toast(e.message, 'bad');
            // A new account: the username and the privacy notice come first
            const privacy = privacyCheck(), username = usernameInput();
            const s = authModal(t('create_title'), [e.data.name, e.data.email].filter(Boolean).join(' · '), [
                form(t('sign_up'), [field(t('username'), username, t('username_hint')), privacy.el], async () => {
                    if (!privacy.box.checked) throw new Error(t('err_privacy_required'));
                    const d = await api('auth.google', {credential, acceptPrivacy: true, username: username.value});
                    s.close();
                    parent.close();
                    await afterSignIn(d);
                })]);
        }
    }

    function showCheckEmail(address) {
        const m = modal([h('div.gk-result', h('div.gk-result-ic.gk-ok', icon('mail')), h('h3', t('verify_title')), h('p.gk-muted', t('verify_signup_text', {email: address}))),
            h('div.gk-stack', h('button.gk-btn.gk-primary.gk-block', {type: 'button', onclick: () => m.close()}, t('close')))]);
    }

    function showVerifyGate() {
        const status = h('p.gk-muted', {role: 'status'});
        const resend = h('button.gk-btn.gk-soft.gk-block', {
            type: 'button', onclick: async () => {
                try {
                    await busy(resend, () => api('auth.resend', {lang: lang()}));
                    status.textContent = t('verify_sent', {email: user.email});
                } catch (e) {
                    status.textContent = e.message;
                }
            }
        }, t('verify_resend'));
        const m = modal([h('div.gk-result', h('div.gk-result-ic.gk-ok', icon('mail')), h('h3', t('verify_title')), h('p.gk-muted', t('verify_text', {email: user.email})), status),
            h('div.gk-stack', h('button.gk-btn.gk-primary.gk-block', {
                type: 'button', onclick: async e => {
                    try {
                        const d = await busy(e.currentTarget, () => api('auth.me'));
                        if (d.user && !d.user.mustVerify) {
                            m.close();
                            await afterSignIn(d);
                        } else status.textContent = t('verify_not_yet');
                    } catch (ex) {
                        status.textContent = ex.message;
                    }
                }
            }, t('verify_check')), resend, h('button.gk-btn.gk-ghost.gk-block', {
                type: 'button', onclick: async () => {
                    try {
                        await api('auth.logout', {});
                    } catch (e) { /* the cookie expires by itself */
                    }
                    m.close();
                    forgetDevice();
                }
            }, t('sign_out')))]);
    }

    function showForgot(address) {
        const email = input('email', address, 'email');
        const m = authModal(t('forgot_title'), t('forgot_text'), [form(t('forgot_send'), [field(t('email'), email)], async () => {
            await api('auth.forgot', {email: email.value, lang: lang()});
            m.close();
            modal([h('div.gk-result', h('div.gk-result-ic.gk-ok', icon('mail')), h('h3', t('forgot_title')), h('p.gk-muted', t('forgot_sent', {email: email.value.trim()})))]);
        })], {previous: () => showSignIn('login', null, email.value)});
    }

    /** The links of the emails: ?verify=… confirms the address, ?reset=… asks for a new password. Both ask with a button. */
    function arrive() {
        const url = new URL(location.href), verify = url.searchParams.get('verify'), reset = url.searchParams.get('reset');
        // ?account=delete: the address given to Google Play for deleting an account (the Account tab of the profile,
        // where "Delete account" is; signed out, the sign-in comes first)
        if (url.searchParams.get('account') === 'delete') {
            url.searchParams.delete('account');
            history.replaceState(history.state, '', url.pathname + url.search + url.hash);
            if (signedIn()) showProfile('account'); else showSignIn('login', t('delete_sign_in'));
            return;
        }
        if (!verify && !reset) return;
        url.searchParams.delete('verify');
        url.searchParams.delete('reset');
        history.replaceState(history.state, '', url.pathname + url.search + url.hash);
        if (verify) {
            const m = modal([h('div.gk-result', h('div.gk-result-ic.gk-ok', icon('mail')), h('h3', t('verify_title')), h('p.gk-muted', t('verify_link_text', {app: C.name}))),
                form(t('verify_confirm'), [], async () => {
                    const d = await api('auth.verify', {token: verify});
                    m.close();
                    await afterSignIn(d);
                })]);
            return;
        }
        const pw = input('password', '', 'new-password');
        const m = authModal(t('reset_title'), t('reset_text'), [form(t('save'), [field(t('password_new'), pw, t('password_hint'))], async () => {
            const d = await api('auth.reset', {token: reset, password: pw.value});
            m.close();
            await afterSignIn(d);
        })]);
    }

    // ---------------------------------------------------------------- the profile: badges, history, friends, shop, account
    function showProfile(tab) {
        if (!signedIn()) return showSignIn();
        if (app().on) return app().profile(tab);
        tab = typeof tab === 'string' ? tab : 'badges';
        const body = h('div.gk-tabbody');
        const tabs = h('div.gk-seg.gk-tabs', {role: 'tablist'});
        const TABS = [['badges', 'badges', drawBadges], ['history', 'history', drawHistory], ['friends', 'friends', drawFriends], ['shop', 'shop', drawShop], ['account', 'account', drawAccount]];
        const headEl = h('div.gk-profile');
        const m = modal([headEl, tabs, body], {wide: true, full: true, nofocus: true});
        const open = k => {
            tab = k;
            put(tabs, TABS.map(([id, label]) => h('button' + (id === k ? '.sel' : ''), {type: 'button', role: 'tab', 'aria-selected': String(id === k), onclick: () => open(id)}, t(label))));
            put(body, h('p.gk-muted', t('loading')));
            TABS.find(x => x[0] === k)[2](body, m);
        };
        follow(headEl, () => {
            const v = view();
            put(headEl, avatarEl(user.avatar, 64, user.picture), h('div.gk-me-main', h('strong', user.username || user.name, h('span.gk-rank', rankName(v.rank))), xpBar(v),
                    h('div.gk-stats', h('span', icon('coin'), num(v.coins)), h('span', icon('map'), `${v.maxLevel}/${R.levels}`), h('span', icon('trophy'), t('wins_n', {n: num(v.wins)})), h('span', icon('flame'), String(v.survivalBest)))));
        });
        open(tab);
    }

    function drawBadges(body) {
        const v = view();
        put(body, h('div.gk-badges', Art.list(C).map(id => badgeCard(id, !!v.badges[id], () => showBadge(id, v.badges[id])))));
    }

    async function drawHistory(body) {
        try {
            const d = await api('history');
            const label = g => g.mode === 'level' ? t('level_n', {n: g.level}) : g.mode === 'survival' ? `${t('mode_survival')} · ${t('rounds_n', {n: g.score})}` : g.mode === 'online' ? (g.opp ? t('versus', {name: g.opp}) : t('mode_online')) : t('mode_' + g.mode);
            put(body, d.games.length ? h('ol.gk-rows.gk-history', d.games.map(g => h('li', h('span.gk-res.gk-' + g.outcome, g.mode === 'survival' ? icon('flame') : icon(g.outcome === 'win' ? 'tick' : g.outcome === 'draw' ? 'swords' : 'close')),
                h('div.gk-grow', h('strong', label(g)), h('small.gk-muted', `${tierName(g.tier)} · ${fmtTime(g.seconds)} · ${new Date(g.at.replace(' ', 'T') + 'Z').toLocaleDateString(lang(), {day: 'numeric', month: 'short'})}`)),
                g.outcome === 'win' && g.stars && g.mode !== 'online' ? starsEl(g.stars) : null, h('span.gk-gainline', `+${g.xp} XP`, h('span', icon('coin'), '+' + g.coins))))) : h('p.gk-muted', t('history_empty')));
        } catch (e) {
            put(body, h('p.gk-muted', e.message));
        }
    }

    async function drawFriends(body, parent) {
        const list = h('div');
        const results = h('div');
        const q = h('input', {type: 'search', placeholder: t('friends_search'), maxlength: 20, autocapitalize: 'none', spellcheck: 'false', 'aria-label': t('friends_search')});
        let timer;
        const load = async () => {
            try {
                const d = await api('friends.list');
                const me = view();
                // The ranking among friends: the player is in it too
                const rows = d.friends.map(f => Object.assign({me: false}, f)).concat({me: true, username: user.username, avatar: user.avatar, xp: me.xp, rank: me.rank, level: me.maxLevel}).sort((a, b) => b.xp - a.xp);
                put(list, d.friends.length ? h('ol.gk-rows', rows.map((f, i) => h('li' + (f.me ? '.gk-mine' : ''), h('span.gk-pos', String(i + 1)), avatarEl(f.avatar, 36, f.me ? user.picture : null),
                    h('div.gk-grow', h('strong', f.username, h('span.gk-rank', rankName(f.rank))), h('small.gk-muted', `${num(f.xp)} XP · ${t('level_n', {n: f.level})}` + (f.me ? '' : ` · ${t('h2h_short', {w: f.w, l: f.l, d: f.d})}`))),
                    f.me ? null : [A.createRoom && f.back ? h('button.gk-btn.gk-soft.gk-sm', {
                        type: 'button', title: t('challenge'), onclick: () => {
                            parent.close();
                            challenge(f.username);
                        }
                    }, icon('swords'), h('span', t('challenge'))) : null, h('button.gk-btn.gk-ghost.gk-sm', {
                        type: 'button', 'aria-label': t('friend_remove', {name: f.username}), title: t('friend_remove', {name: f.username}), onclick: async () => {
                            if (!await confirmBox(t('friend_remove', {name: f.username}), t('friend_remove_text'), t('remove'), true)) return;
                            await api('friends.remove', {username: f.username}).catch(e => toast(e.message, 'bad'));
                            load();
                        }
                    }, icon('trash'))]))) : h('p.gk-muted', t('friends_empty')));
            } catch (e) {
                put(list, h('p.gk-muted', e.message));
            }
        };
        q.addEventListener('input', () => {
            clearTimeout(timer);
            timer = setTimeout(async () => {
                const term = q.value.trim();
                if (term.length < 2) return put(results);
                try {
                    const d = await api('friends.search', {q: term});
                    put(results, d.players.length ? h('ol.gk-rows', d.players.map(p => {
                        const b = h('button.gk-btn.gk-sm' + (p.friend ? '.gk-ghost' : '.gk-primary'), {
                            type: 'button', disabled: p.friend, onclick: async () => {
                                try {
                                    const r = await busy(b, () => api('friends.add', {username: p.username}));
                                    if (r.newBadges && r.newBadges.length) {
                                        fresh = fresh.concat(r.newBadges);
                                        await sync();
                                        showFreshBadges();
                                    }
                                    put(b, icon('tick'));
                                    b.disabled = true;
                                    load();
                                } catch (e) {
                                    toast(e.message, 'bad');
                                }
                            }
                        }, p.friend ? icon('tick') : [icon('plus'), h('span', t('add'))]);
                        return h('li', avatarEl(p.avatar, 36), h('div.gk-grow', h('strong', p.username, h('span.gk-rank', rankName(p.rank)))), b);
                    })) : h('p.gk-muted', t('friends_none', {q: term})));
                } catch (e) {
                    put(results, h('p.gk-muted', e.message));
                }
            }, 300);
        });
        put(body, h('label.gk-search', icon('search'), q), results, h('h4', t('friends_ranking')), list, h('p.gk-muted.gk-small', t('friends_note')));
        load();
    }

    function drawShop(body) {
        const draw = () => {
            const v = view(), cur = (user.avatar || 'e1:t_ink:f_plain').split(':');
            const kinds = [['emblem', 0], ['tint', 1], ['frame', 2]];
            put(body, h('div.gk-shop-top', avatarEl(cur.join(':'), 84), h('div', h('strong', t('shop_title')), h('p.gk-muted', t('shop_text')), h('span.gk-coins', icon('coin'), num(v.coins)))),
                kinds.map(([kind, pos]) => [h('h4', t('shop_' + kind)), h('div.gk-shop', Object.entries(C.shop).filter(([, it]) => it[0] === kind).map(([id, it]) => {
                    const owned = it[1] === 0 || v.owned.includes(id), sel = cur[pos] === id;
                    const preview = cur.slice();
                    preview[pos] = id;
                    return h('button.gk-item' + (sel ? '.sel' : '') + (owned ? '' : '.gk-off'), {
                        type: 'button', 'aria-pressed': String(sel), onclick: async e => {
                            const b = e.currentTarget;
                            try {
                                if (!owned) {
                                    if (view().coins < it[1]) return toast(t('tip_no_coins', {n: it[1]}), 'bad');
                                    if (!await confirmBox(t('shop_buy'), t('shop_buy_text', {n: it[1]}), t('buy'))) return;
                                    store.set('spends', spends().concat({uid: uid(), kind: 'item', ref: id, coins: it[1]}));
                                    if (!await busy(b, sync) || !view().owned.includes(id)) throw new ApiError('network');
                                }
                                const d = await busy(b, () => api('avatar.set', {avatar: preview.join(':')}));
                                setUser(d.user);
                                changed();
                                draw();
                            } catch (ex) {
                                toast(ex.message, 'bad');
                                draw();
                            }
                        }
                    }, avatarEl(preview.join(':'), 52), owned ? (sel ? icon('tick', 'gk-item-on') : null) : h('span.gk-price', icon('coin'), num(it[1])));
                }))]));
        };
        draw();
    }

    function drawAccount(body, parent) {
        const row = (ic, label, onclick, danger) => h('button.gk-row' + (danger ? '.gk-danger-tx' : ''), {type: 'button', onclick}, icon(ic), h('span', label));
        const simple = (title, text, fields, submitLabel, send, done) => {
            const m = modal([h('h3', title), text ? h('p.gk-muted', text) : null, form(submitLabel, fields, async () => {
                const d = await send();
                if (d && d.user) setUser(d.user);
                m.close();
                changed();
                if (done) done(); else {
                    toast(t('saved'), 'ok');
                    drawAccount(body, parent);
                }
            })]);
        };
        put(body, user.isAdmin && !app().on ? h('a.gk-btn.gk-soft.gk-block.gk-admin', {href: 'admin.php'}, icon('gear'), t('admin_area')) : null, h('dl.gk-facts-list', h('dt', t('name')), h('dd', user.name), h('dt', t('username')), h('dd', user.username || '—'), h('dt', t('email')), h('dd', user.email)),
            h('div.gk-menu',
                row('user', t('name_change'), () => {
                    const name = input('text', user.name, 'name', {autocapitalize: 'words'});
                    simple(t('name_change'), null, [field(t('name'), name)], t('save'), () => api('auth.profile', {name: name.value}));
                }),
                row('users', t('username_change'), () => {
                    const un = usernameInput(user.username);
                    simple(t('username_change'), t('username_text'), [field(t('username'), un, t('username_hint'))], t('save'), () => api('auth.username', {username: un.value}));
                }),
                row('key', t(user.hasPassword ? 'password_change' : 'password_set'), () => {
                    const cur = input('password', '', 'current-password'), pw = input('password', '', 'new-password');
                    simple(t(user.hasPassword ? 'password_change' : 'password_set'), null, [user.hasPassword ? field(t('password_current'), cur) : null, field(t('password_new'), pw, t('password_hint'))], t('save'), () => api('auth.password', {current: cur.value, password: pw.value}));
                }),
                window.Identity && (config.googleClientId || config.savAccount) ? row('gear', window.Identity.text('methods'), window.Identity.methods) : null,
                row('out', t('sign_out'), async () => {
                    if (!await confirmBox(t('sign_out'), t('sign_out_text'), t('sign_out'))) return;
                    await sync(); // what is still only here must reach the account before it leaves the device
                    try {
                        await api('auth.logout', {});
                    } catch (e) { /* the cookie expires by itself */
                    }
                    parent.close();
                    forgetDevice();
                }),
                row('trash', t('delete_title'), () => {
                    const pw = input('password', '', 'current-password');
                    simple(t('delete_title'), t('delete_text'), [user.hasPassword ? field(t('password'), pw) : null], t('delete_ok'), () => api('auth.delete', {password: pw.value}), () => {
                        parent.close();
                        forgetDevice();
                        toast(t('deleted'), 'ok');
                    });
                    [...document.querySelectorAll('.gk-form [type=submit]')].pop().classList.replace('gk-primary', 'gk-danger');
                }, true)),
            app().on ? null : h('p.gk-muted.gk-small', h('a', {href: 'privacy.html', target: '_blank', rel: 'noopener'}, 'Privacy')));
    }

    // ---------------------------------------------------------------- start
    /**
     * A game starts the kit with:
     *   lang()          the language of the game ('en', 'it', 'es', 'fr', 'de', 'pt', 'zh', 'ru', 'ar')
     *   play(session)   starts a game: {mode: 'level'|'daily'|'survival'|'training', tier 0…6, diff 0…1, seed, level, round, day}
     *   home()          goes back to the home of the game
     *   onChange()      the account or the progress changed (optional)
     *   training        false when the home of the game already has its own choice of difficulty
     *   learn()         opens the lessons (the games that have them)
     *   survivalText()  how one loses in Survival, in the words of the game (optional)
     *   levels()        opens the game's own list of the Levels, in place of the kit's (optional: Jigsaw groups them in worlds);
     *                   levelsName() is then what the game calls them
     *   (the home of the installed games is given to GameKit.app: see app.js)
     *   createRoom()    opens a room against someone and resolves with its code; joinRoom(code); rematch(); onOpponent(player)
     * and tells it what happens with finish(), abandon(), tip(), online.enter()/finish()/leave(), lessonDone().
     * finish({outcome, seconds, hints, mistakes, extra}): extra is an element of the game shown in the summary.
     */
    async function start(adapter) {
        A = Object.assign({lang: () => 'en'}, adapter);
        if (window.Identity) window.Identity.setup({
            name: C.name, lang, accent: C.accent, accept: 'acceptPrivacy', acceptUrl: 'privacy.html',
            google: (slot, cb) => googleButton(slot, cb, 'continue_with'),
            username: {it: 'Da 3 a 20 lettere, numeri o _: è il nome che vedono gli altri.', en: '3 to 20 letters, numbers or _: the name others see.'},
        });
        changed();
        try {
            const c = await api('auth.config');
            config = {accounts: !!c.accounts, googleClientId: c.googleClientId || '', savAccount: !!c.savAccount, mail: !!c.mail};
            store.set('config', config);
            if (config.accounts) {
                const d = await api('auth.me');
                if (d.user) setUser(d.user, d.profile); else if (user) {
                    user = profile = null;
                    store.del('user');
                    store.del('profile');
                }
            }
        } catch (e) { /* offline: what was kept on the device is shown */
        }
        changed();
        arrive();
        if (S && S.mode === 'online' && !S.opp) online.hello();
        if (signedIn()) {
            if (log().length || spends().length) await sync();
            showFreshBadges();
            pollInvites();
        } else countGuests();
        setInterval(pollInvites, 20000);
        window.addEventListener('online', () => {
            sync();
            countGuests();
        });
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') pollInvites();
        });
    }

    /**
     * The little animation of a waiting screen: draw(i) at once and then every `ms`, for as long as `el` is on the page and
     * shown. One loop per element (asking again changes nothing while it runs); a single picture with reduced motion.
     */
    const loops = new WeakSet();

    function loop(el, ms, draw) {
        if (!el || loops.has(el)) return;
        let i = 0;
        draw(i++);
        if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        loops.add(el);
        const timer = setInterval(() => {
            if (!el.isConnected || !el.getClientRects().length) {
                clearInterval(timer);
                loops.delete(el);
            } else if (!document.hidden) draw(i++);
        }, ms);
    }

    // ---------------------------------------------------------------- nobody to play with

    const ALONE_AFTER = 30; // seconds of search before saying it
    let alone = {key: null, timer: 0};

    /**
     * Called by the waiting screen of a game (#screen-waiting) every time it is drawn: `key` tells one search for a random
     * opponent from another (the token of the room), null when a friend is awaited. After 30 seconds it says that nobody
     * is there and offers to share the game, while the search goes on.
     */
    function searching(key) {
        const screen = document.getElementById('screen-waiting');
        if (!screen) return;
        let box = screen.querySelector('.gk-alone');
        if (key !== alone.key) {
            clearTimeout(alone.timer);
            if (box) box.remove();
            box = null;
            alone = {key, timer: key === null ? 0 : setTimeout(() => {
                if (screen.classList.contains('active')) drawAlone(screen);
            }, ALONE_AFTER * 1000)};
        } else if (box) drawAlone(screen); // drawn again: the language may have changed
    }

    function drawAlone(screen) {
        const actions = screen.querySelector('.waiting-actions');
        let box = screen.querySelector('.gk-alone');
        if (!box) {
            box = h('div.gk-alone', {role: 'status'});
            if (C.accent) box.style.setProperty('--gk-accent', C.accent);
            actions.parentNode.insertBefore(box, actions);
        }
        put(box, h('strong', t('alone_title')), h('p', t('alone_text')), h('button.gk-btn.gk-primary', {type: 'button', onclick: shareGame}, t('alone_share')));
    }

    /** The system's share sheet where there is one (phones), otherwise the link is copied. */
    async function shareGame() {
        const url = location.origin + location.pathname;
        if (typeof navigator.share === 'function') {
            try {
                return await navigator.share({title: C.name, text: t('share_game', {game: C.name}), url});
            } catch (e) {
                if (e && e.name === 'AbortError') return;
            }
        }
        try {
            await navigator.clipboard.writeText(url);
            toast(t('link_copied'), 'ok');
        } catch (e) {
            toast(url);
        }
    }

    /**
     * The back button of Android (or Escape of a game): closes the last dialog of the kit; from the summary of a game it goes
     * to the home. True when the kit had one open (one that must be answered stays, and the press is used up).
     */
    function back() {
        const over = document.querySelector('dialog[open]'); // the ways of signing in (../identity/)
        if (over) return over.close(), true;
        const all = document.querySelectorAll('.gk-modal');
        if (!all.length) return false;
        const top = all[all.length - 1], x = top.querySelector('.gk-x');
        if (x) x.click(); else if (top.gkBack) top.gkBack();
        return true;
    }

    /**
     * The release notes for who reads them here: those of one kind of app (app: 'android' or 'apple') are not shown inside the
     * other, whose store wants no word about it. On the web they are all there.
     */
    const news = list => {
        const here = window.ILLEROM_APP === 'apple' ? 'apple' : window.GameKitAndroid ? 'android' : '';
        return list.filter(r => !r.app || !here || r.app === here);
    };

    return {
        start, panel, hud, finish, back, news, abandon, tip, tipCost, lessonDone, online, challenge, seeded, rng, hash,
        session: () => (S ? Object.assign({}, S) : null),
        /** A game kept by the game itself is being resumed: its session comes back with it. */
        restore(s) {
            S = s && s.mode ? Object.assign({}, s) : null;
        },
        signedIn, user: () => user, view, tierName, rankName, levelTier, showSignIn, showProfile, showLevels, showDaily, toast,
        accounts: () => !!config.accounts, searching, loop,
        ui: {h, put, icon, modal, confirmBox, busy, t, lang, store}, // for the other files of the kit (safety.js)
        /** For the home of the installed games (app.js), which draws the same things in another way. */
        parts: {
            h, put, icon, modal, t, C, R, view, signedIn, user: () => user, config: () => config, avatarEl, xpBar, inviteBar, levelTier, dailyTier, today, tierName, rankName, num,
            playLevel, showDaily, showSurvival, showTraining, showSignIn, showVerifyGate, drawBadges, drawHistory, drawFriends, drawShop, drawAccount, playGames,
            levelsName: () => (A.levelsName ? A.levelsName() : t('mode_levels')), openLevels: () => (A.levels ? A.levels() : showLevels()), training: () => A.training !== false, learn: () => A.learn || null,
        },
        get app() {
            return app();
        },
    };
})();
