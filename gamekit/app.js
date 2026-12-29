/*
 * GameKit — the games as apps. Installed on a phone or a tablet (html[data-installed], ../assets/installed.js) the first
 * screen of a game is not a page with its slogan, its links and its footer, but the home of a game: who is playing, one big
 * button, the ways to play, and a bar with the sections (Play, Online, Friends, Badges, Profile), the same in all the games.
 * In a browser nothing of this runs: GameKit.app.on is false and the games draw the home they always had.
 *
 * A game puts what is its own in GameKit.app.home({...}) and the element it gets in its first screen; the games with a
 * lobby in their page (the ones played online) use GameKit.app.lobby({...}), which takes the elements from there.
 */
window.GameKitApp = (function () {
    'use strict';

    const root = document.documentElement;
    if (!root.dataset.installed) return {on: false, back: () => false, changed() {}, select() {}};

    const {h, put, icon, modal, t, C, R, view, signedIn, user, config, avatarEl, xpBar, inviteBar, levelTier, dailyTier, today, tierName, rankName, num, ...K} = window.GameKit.parts;
    const $ = id => document.getElementById(id);
    let S = null; // what the game gave to home()
    let el = null, tab = 'play', pages = {}, bar, store;

    // ---------------------------------------------------------------- the sections
    const TABS = [['play', 'play', () => t('play')], ['online', 'globe', () => t('tab_online')], ['friends', 'users', () => t('friends')], ['badges', 'medal', () => t('badges')], ['me', 'user', () => t('profile')]];
    const mine = () => TABS.filter(([id]) => id !== 'online' || S.online);

    function build() {
        store = h('div', {hidden: true}); // the elements of the game that wait for their sheet: they stay in the page, translated with it
        bar = h('nav.gk-bar');
        const all = mine().map(([id]) => pages[id] = h('section.gk-page', {'data-page': id}));
        el = h('div.gk-app.gk-panel', {id: 'gk-app'}, h('div.gk-pages', all), bar, store); // gk-panel: the games give their colours to it
        if (C.accent) el.style.setProperty('--gk-accent', C.accent);
        pages.play.append(h('div.gk-scroll', h('div.gk-play', parts.who, h('div.gk-brand', parts.art, parts.name), parts.invite, parts.hero, parts.tiles)));
        if (pages.online) pages.online.append(head(() => t('tab_online')), h('div.gk-scroll', h('div.gk-online', S.online)));
        for (const id of ['friends', 'badges', 'me']) pages[id].append(head(TABS.find(x => x[0] === id)[2]), h('div.gk-scroll', h('div.gk-body')));
    }

    let artLang = null;
    const parts = {who: h('div.gk-who'), art: h('div.gk-art', {'aria-hidden': 'true'}), name: h('h1.gk-name'), invite: h('div.gk-invites'), hero: h('div.gk-hero'), tiles: h('div.gk-ways')};
    const heads = []; // the titles, to be written again in another language
    const head = text => {
        const title = h('h2');
        heads.push([title, text]);
        return h('header.gk-top', title);
    };
    const body = id => pages[id].querySelector('.gk-body');

    /**
     * The home of an installed game. S:
     *   name()                 the name of the game
     *   art                    an element drawn over the name (the character of the game)
     *   saved()                the game left half-way, or null: {title, sub, thumb, open, discard}
     *   play()                 the ways to play of the game itself, after those of the kit: [[icon, title, sub, onclick]…]
     *   online                 its elements for playing with someone, or nothing for the games of one player
     *   settings()             its settings: [[icon, title, value, onclick]…]
     *   language               {name(), open()}
     *   theme                  {get(), set(mode)}, mode: auto | light | dark
     *   howto(), rules(), news(), version, donate()
     *   inner()                true when something of the game covers the home (the lessons)
     */
    function home(spec) {
        S = spec;
        if (!el) build();
        if (artLang !== root.lang) put(parts.art, S.art || null); // some have words in them
        artLang = root.lang;
        draw();
        soon();
        return el;
    }

    function draw() {
        if (!S) return;
        for (const [title, text] of heads) title.textContent = text();
        bar.setAttribute('aria-label', t('sections'));
        el.classList.toggle('gk-in', signedIn());
        put(bar, mine().map(([id, ic, label]) => h('button' + (id === tab ? '.on' : ''), {type: 'button', 'data-tab-id': id, 'aria-current': id === tab ? 'page' : null, onclick: () => select(id)}, h('span.gk-bar-ic', icon(ic)), h('span', label()))));
        for (const id in pages) pages[id].classList.toggle('on', id === tab);
        ({play: drawPlay, friends: drawFriends, badges: drawBadges, me: drawMe}[tab] || (() => {}))();
    }

    function select(id) {
        if (!pages[id]) return;
        const scroll = pages[id].querySelector('.gk-scroll');
        if (id === tab) return scroll.scrollTo({top: 0, behavior: 'smooth'}); // tapped again: back to the top, as everywhere
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        tab = id;
        friendsOf = null;
        draw();
        soon();
    }

    /** The account or the progress changed. */
    function changed() {
        if (el && shown()) draw();
    }

    // ---------------------------------------------------------------- play
    const tile = (ic, title, sub, onclick, o) => h('button.gk-tile' + (o && o.locked ? '.gk-locked' : '') + (o && o.done ? '.gk-done' : ''), {type: 'button', onclick},
        h('span.gk-tile-ic', icon(ic)), h('span.gk-tile-tx', h('strong', title), sub ? h('small', sub) : null), o && o.locked ? icon('lock', 'gk-tile-lock') : o && o.done ? icon('tick', 'gk-tile-lock') : null);

    function drawPlay() {
        const v = view(), me = user(), inside = signedIn(), pending = me && me.mustVerify;
        parts.name.textContent = S.name();
        put(parts.who, inside
            ? [h('button.gk-who-me', {type: 'button', 'aria-label': t('profile'), onclick: () => select('me')}, avatarEl(me.avatar, 40, me.picture), h('span.gk-who-tx', h('strong', me.username || me.name), xpBar(v))),
                h('button.gk-purse', {type: 'button', 'aria-label': `${t('coins')}: ${num(v.coins)}. ${t('shop')}`, onclick: () => page('shop')}, icon('coin'), num(v.coins))]
            : [h('span.gk-who-tx', h('strong', rankName(v.rank)), xpBar(v)), v.coins ? h('span.gk-purse', icon('coin'), num(v.coins)) : null,
                config().accounts ? h('button.gk-btn.gk-soft.gk-sm', {type: 'button', onclick: () => (pending ? K.showVerifyGate() : K.showSignIn('login'))}, t(pending ? 'verify_title' : 'sign_in')) : null]);
        put(parts.invite, inviteBar());

        const levelsName = K.levelsName(), next = Math.min(R.levels, v.maxLevel + 1), saved = S.saved ? S.saved() : null;
        const openLevels = () => (inside ? K.openLevels() : K.showSignIn('register', t('levels_need_account')));
        const allDone = v.maxLevel >= R.levels;
        const daily = C.daily ? [v.dailyDone ? t('daily_done', {n: v.streak}) : t('daily_today', {tier: tierName(dailyTier(today()))}), K.showDaily] : null;
        const survival = [v.survivalBest ? t('survival_best', {n: v.survivalBest}) : t('survival_short'), K.showSurvival];
        const go = (label, title, sub, onclick, side) => put(parts.hero, h('button.gk-go', {type: 'button', onclick}, side && side.thumb ? h('span.gk-go-thumb', side.thumb) : null,
            h('span.gk-go-tx', label ? h('small', label) : null, h('strong', title), sub ? h('span', sub) : null), h('span.gk-go-ic', icon('play'))), side ? h('button.gk-side', {type: 'button', 'aria-label': side.label, onclick: side.onclick}, icon(side.icon), h('span', side.short)) : null);

        // One thing stands out: the game left half-way, or the next level; without an account the challenge of the day
        let first;
        if (saved) go(t('continue_game'), saved.title, saved.sub, saved.open, {icon: 'trash', label: t('discard'), short: t('discard'), onclick: saved.discard, thumb: saved.thumb});
        else if (inside) {
            first = 'levels';
            go(levelsName, allDone ? t('levels_all_done') : t('level_n', {n: next}), allDone ? null : tierName(levelTier(next)), allDone ? openLevels : () => K.playLevel(next), {icon: 'map', label: levelsName, short: t('all'), onclick: openLevels});
        } else if (daily) {
            first = 'daily';
            go(t('daily_same_short'), t('mode_daily'), daily[0], K.showDaily);
        } else {
            first = 'survival';
            go(null, t('mode_survival'), survival[0], K.showSurvival);
        }
        put(parts.tiles,
            first !== 'levels' ? tile('map', levelsName, inside ? (allDone ? t('levels_all_done') : t('levels_next', {n: next, tier: tierName(levelTier(next))})) : t('needs_account'), openLevels, {locked: !inside}) : null,
            daily && first !== 'daily' ? tile('sun', t('mode_daily'), daily[0], daily[1], {done: v.dailyDone}) : null,
            first !== 'survival' ? tile('flame', t('mode_survival'), survival[0], survival[1]) : null,
            K.training() ? tile('target', t('mode_training'), t('training_short'), K.showTraining) : null,
            (S.play ? S.play() : []).map(w => tile(...w)),
            C.lessons && K.learn() ? tile('book', t('mode_learn'), t('learn_sub', {n: v.lessons.length, of: C.lessons}), K.learn(), {done: v.lessons.length >= C.lessons}) : null);
    }

    // ---------------------------------------------------------------- friends and badges
    /** What a section says to who has no account. */
    const needsAccount = (ic, text) => h('div.gk-empty', h('span.gk-result-ic.gk-ok', icon(ic)), h('p', text),
        user() && user().mustVerify ? h('button.gk-btn.gk-primary', {type: 'button', onclick: () => K.showVerifyGate()}, t('verify_title'))
            : [h('button.gk-btn.gk-primary', {type: 'button', onclick: () => K.showSignIn('register')}, t('sign_up')), h('button.gk-btn.gk-ghost', {type: 'button', onclick: () => K.showSignIn('login')}, t('sign_in'))]);

    let friendsOf = null; // whose friends are drawn: the list is not drawn again under who is writing in the search

    function drawFriends() {
        const who = signedIn() ? user().username : '';
        if (friendsOf === who) return;
        friendsOf = who;
        if (who) K.drawFriends(body('friends'), {close() {}}); else put(body('friends'), needsAccount('users', t('friends_guest')));
    }

    function drawBadges() {
        const v = view(), n = Object.keys(v.badges).length, of = window.GameKitBadges.list(C).length, box = h('div');
        K.drawBadges(box);
        put(body('badges'), signedIn() ? h('div.gk-progress', h('strong', t('badges_sub', {n, of})), h('div.gk-xp-bar', h('i', {style: {width: Math.round(n * 100 / of) + '%'}})))
                : h('div.gk-pitch', h('p', t('badges_guest')), h('button.gk-btn.gk-primary.gk-sm', {type: 'button', onclick: () => K.showSignIn('register')}, t('sign_up'))),
            K.playGames() ? tile('trophy', t('play_games'), t('play_games_sub'), () => window.GameKitAndroid.showAchievements()) : null, box);
    }

    // ---------------------------------------------------------------- the profile and the settings
    const row = (ic, label, value, onclick, cls) => h('button.gk-set' + (cls || ''), {type: 'button', onclick}, h('span.gk-set-ic', icon(ic)), h('span.gk-set-tx', label), value ? h('span.gk-set-v', value) : null, icon('next', 'gk-set-go'));
    const group = (title, ...rows) => h('section.gk-group', title ? h('h3', title) : null, h('div.gk-group-box', rows));

    function drawMe() {
        const v = view(), me = user(), inside = signedIn();
        const card = inside
            ? h('div.gk-card', h('button.gk-card-av', {type: 'button', 'aria-label': t('shop_title'), onclick: () => page('shop')}, avatarEl(me.avatar, 72, me.picture)),
                h('div.gk-me-main', h('strong', me.username || me.name, h('span.gk-rank', rankName(v.rank))), xpBar(v)),
                h('div.gk-nums', [['coin', num(v.coins), t('coins')], ['map', `${v.maxLevel}/${R.levels}`, K.levelsName()], ['trophy', num(v.wins), t('wins_n', {n: num(v.wins)})], ['flame', String(v.survivalBest), t('mode_survival')]]
                    .map(([ic, n, label]) => h('span', {'aria-label': `${label}: ${n}`}, icon(ic), n))))
            : config().accounts ? h('div.gk-card.gk-card-guest', h('strong', t('account')), h('p.gk-muted', v.xp ? t('account_pitch_have', {xp: num(v.xp), coins: num(v.coins)}) : t('account_pitch')),
                me && me.mustVerify ? h('button.gk-btn.gk-primary.gk-block', {type: 'button', onclick: () => K.showVerifyGate()}, t('verify_title'))
                    : h('div.gk-two', h('button.gk-btn.gk-primary', {type: 'button', onclick: () => K.showSignIn('register')}, t('sign_up')), h('button.gk-btn.gk-soft', {type: 'button', onclick: () => K.showSignIn('login')}, t('sign_in')))) : null;
        const mode = S.theme.get();
        const theme = h('div.gk-set.gk-set-theme', h('span.gk-set-ic', icon('theme')), h('span.gk-set-tx', t('theme')), h('div.gk-seg', {role: 'radiogroup', 'aria-label': t('theme')}, ['auto', 'light', 'dark'].map(k => h('button' + (k === mode ? '.sel' : ''), {
            type: 'button', role: 'radio', 'aria-checked': String(k === mode), onclick: () => {
                S.theme.set(k);
                drawMe();
            }
        }, t('theme_' + k)))));
        put(body('me'), h('div.gk-cols', h('div', card,
            inside ? group(null, row('clock', t('history'), null, () => page('history')), row('bag', t('shop'), h('span.gk-coins', icon('coin'), num(v.coins)), () => page('shop')), row('key', t('account'), null, () => page('account')),
                me.isAdmin ? row('gear', t('admin_area'), null, () => location.assign('admin.php')) : null) : null),
        h('div', group(t('settings'), row('globe', t('language'), S.language.name(), S.language.open), theme, (S.settings ? S.settings() : []).map(x => row(...x))),
            group(t('help'), row('help', t('howto'), null, S.howto), row('book', t('rules'), null, S.rules)),
            group(t('about'), row('info', t('whats_new'), S.version, S.news), row('shield', 'Privacy', null, () => privacy()), S.donate ? row('heart', t('donate'), null, S.donate, '.donate-btn') : null),
            h('p.gk-credit', h('a.sm-credit', {href: 'https://www.saveriomorelli.com/', target: '_blank', rel: 'noopener'}, 'Saverio Morelli')))));
    }

    // ---------------------------------------------------------------- the inner screens
    const PAGES = {history: 'history', shop: 'shop', account: 'account'};

    function page(name) {
        if (!signedIn()) return K.showSignIn('login');
        const b = h('div', h('p.gk-muted', t('loading')));
        const m = modal(b, {full: true, wide: true, nofocus: true, title: t(PAGES[name])});
        ({history: K.drawHistory, shop: K.drawShop, account: K.drawAccount})[name](b, m);
    }

    /** What the profile of the site opens (GameKit.showProfile): here some of it is a section, the rest an inner screen. */
    function profile(name) {
        if (PAGES[name]) return page(name);
        select(name === 'friends' ? 'friends' : name === 'me' ? 'me' : 'badges');
    }

    /** The privacy notice (privacy.html of the game) in a screen of the app and not as another page. */
    async function privacy() {
        const b = h('div.gk-doc', {'data-select': ''}, h('p.gk-muted', t('loading')));
        modal(b, {full: true, wide: true, nofocus: true, title: 'Privacy'});
        try {
            const r = await fetch('privacy.html');
            if (!r.ok) throw new Error(String(r.status));
            const doc = new DOMParser().parseFromString(await r.text(), 'text/html').querySelector('main');
            doc.querySelectorAll('.doc-header, script, style').forEach(x => x.remove());
            put(b, [...doc.childNodes].map(n => document.importNode(n, true)));
        } catch (e) {
            put(b, h('p.gk-muted', t('err_network')));
        }
        b.addEventListener('click', e => {
            const a = e.target.closest('a');
            if (!a) return;
            const to = a.getAttribute('href') || '';
            if (to[0] === '#') { // inside the notice
                e.preventDefault();
                const at = to.length > 1 && b.querySelector('#' + CSS.escape(to.slice(1)));
                if (at) at.scrollIntoView({behavior: 'smooth'});
            } else a.target = '_blank';
        });
    }

    /** An element of the game (one of its ways to play, with its choices) in a sheet; it goes back in its place when closed. */
    function sheet(node) {
        node.classList.add('gk-open');
        const m = modal(node, {nofocus: true, onclose: () => {
            node.classList.remove('gk-open');
            node.removeEventListener('click', start);
            store.append(node);
        }});
        const start = e => {
            if (e.target.closest('[id^="btn-start"]')) setTimeout(m.close); // after the game has read the choices
        };
        node.addEventListener('click', start);
        return m;
    }

    // ---------------------------------------------------------------- the games with a lobby in their page
    /**
     * Chess, DiscHop, FaceGuess, Prism Mine and Sea Battle have the same ids in #screen-lobby: their forms for playing online
     * become the Online section, the other panels (against the computer, on the same device) are given back to be opened in a
     * sheet, and what were links and buttons around the logo is tapped from the settings.
     */
    function lobby(o) {
        const lobbyEl = $('screen-lobby'), tap = q => () => lobbyEl.querySelector(q).click();
        if (!el) {
            for (const p of document.querySelectorAll('#step-mode .mode-panel:not([data-panel="online"])')) (o.sheets ||= []).push(p);
        }
        home(Object.assign({
            name: () => document.querySelector('.logo-title span').textContent,
            online: [$('step-name'), $('step-mode')],
            theme: {get: () => (document.querySelector('[data-theme-mode].active') || {dataset: {themeMode: 'auto'}}).dataset.themeMode, set: k => document.querySelector(`[data-theme-mode="${k}"]`).click()},
            language: {name: languageName, open: tap('#btn-lang-menu')},
            howto: tap('#btn-howto'), rules: tap('[data-open-rules]'), news: tap('#btn-version'), version: $('app-version').textContent.trim(),
            donate: $('btn-donate') ? tap('#btn-donate') : null,
        }, o));
        if (el.parentNode !== lobbyEl) {
            lobbyEl.append(el);
            store.append(...(o.sheets || []));
            $('player-name').enterKeyHint = $('room-code').enterKeyHint = 'go';
            setTimeout(() => { // an invitation link brings its code
                if ($('room-code').value) select('online');
            });
        }
        return el;
    }

    /** The name of the language in use, from the list of the game (its code is written there too, in an element of its own). */
    function languageName() {
        const o = document.querySelector(`.lang-option[data-lang="${root.lang}"]`) || document.querySelector('.lang-option.active'), copy = o && o.cloneNode(true);
        if (!copy) return root.lang.toUpperCase();
        copy.querySelectorAll('.lang-code, svg').forEach(x => x.remove());
        return copy.textContent.trim();
    }

    /** Opens the panel of the lobby with this name (data-panel) in a sheet. */
    const panel = name => sheet(document.querySelector(`.mode-panel[data-panel="${name}"]`));

    // ---------------------------------------------------------------- going back
    const OPEN = '.gk-modal, .modal:not(.hidden), dialog[open]';
    const shown = () => !!el && el.getClientRects().length > 0;
    /** Something is over the home, or this is not its first section. */
    const covered = () => !shown() || tab !== 'play' || !!document.querySelector(OPEN) || !!(S.inner && S.inner());

    /** The last thing the back of the system does in a game (window.onAndroidBack): from another section to the first one. */
    function back() {
        if (!shown() || tab === 'play') return false;
        select('play');
        return true;
    }

    /*
     * The back gesture of iOS and of the web app added to the home screen goes back in the history of the page: while there is
     * something to go back from, there is one entry more in it. Going back uses it up, and the game closes what is open or
     * asks, with the same function its Android app calls. On the first screen the entry is not there, and back leaves the app.
     */
    let extra = !!(history.state && history.state.gk), going = 0, timer = 0;

    function settle() {
        timer = 0;
        if (!S || going) return;
        const deep = covered();
        root.toggleAttribute('data-gk-home', shown());
        if (deep && !extra) {
            extra = true;
            history.pushState({gk: 1}, '');
        } else if (!deep && extra) {
            extra = false;
            going = setTimeout(arrived, 800); // should the answer never come
            history.back();
        }
    }

    function arrived() {
        clearTimeout(going);
        going = 0;
        soon();
    }

    const soon = () => {
        timer ||= setTimeout(settle, 30);
    };

    // Sending a message leaves the keyboard open, as in every chat
    addEventListener('mousedown', e => {
        if (e.target.closest && e.target.closest('.chat-send')) e.preventDefault();
    });

    addEventListener('popstate', e => {
        if (going) return arrived();
        extra = !!(e.state && e.state.gk);
        if (!extra && S && covered() && window.onAndroidBack) window.onAndroidBack();
        soon();
    });
    new MutationObserver(soon).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'open']});

    // ---------------------------------------------------------------- a sheet is pulled down to close it
    let pull = null;
    const phone = () => innerWidth <= 560;
    addEventListener('touchstart', e => {
        const over = phone() && e.touches.length === 1 && e.target.closest && e.target.closest(OPEN), box = over && over.firstElementChild;
        pull = null;
        if (!box || !box.contains(e.target) || e.target.closest('input, textarea, select, canvas') || box.classList.contains('gk-full')) return;
        for (let p = e.target; p && p !== over; p = p.parentElement) if (p.scrollTop > 0) return; // first its own content
        const r = box.getBoundingClientRect();
        if (r.bottom < innerHeight - 2 || r.top < 8) return; // not a sheet
        const shut = over.classList.contains('gk-modal') ? box.querySelector('.gk-x') : over;
        if (shut) pull = {box, shut, y: e.touches[0].clientY, x: e.touches[0].clientX, at: performance.now(), d: 0};
    }, {passive: true});
    addEventListener('touchmove', e => {
        if (!pull) return;
        const d = e.touches[0].clientY - pull.y;
        if (!pull.d && (d < 6 || Math.abs(e.touches[0].clientX - pull.x) > d)) {
            if (Math.abs(d) > 6 || Math.abs(e.touches[0].clientX - pull.x) > 6) pull = null;
            return;
        }
        pull.d = Math.max(1, d);
        e.preventDefault();
        pull.box.style.cssText += `;transform:translateY(${pull.d}px);transition:none;animation:none`;
    }, {passive: false});
    const drop = () => {
        if (!pull || !pull.d) return pull = null;
        const {box, shut, d, at} = pull, fast = d / (performance.now() - at) > .6;
        pull = null;
        box.style.transition = 'transform .18s';
        if (d < 110 && !(fast && d > 30)) return box.style.transform = '';
        box.style.transform = 'translateY(100%)';
        setTimeout(() => {
            box.style.transform = box.style.transition = '';
            if (shut.matches('.gk-x')) shut.click(); else shut.dispatchEvent(new MouseEvent('click'));
        }, 170);
    };
    addEventListener('touchend', drop);
    addEventListener('touchcancel', drop);

    return {on: true, home, lobby, panel, sheet, select, back, changed, profile, privacy, draw};
})();
