/*
 * ThinkHop — the first screens of the game installed on a phone or a tablet (html[data-installed]): five tabs, in a bar at
 * the bottom or at the side, instead of the long page of the site. The games, the windows and the pieces of the home are
 * those of game.js, account.js and social.js; the layout is in installed.css, the back gesture in shell.js.
 */
(function () {
    'use strict';

    const I = window.ThinkHopI18n;
    const E = window.ThinkHopEngine;
    const A = window.ThinkHopAccount;
    const S = window.ThinkHopSocial;
    const M = window.ThinkHopMascots;
    const Shell = window.ThinkHopShell;
    const {h, icon, toast, modal} = window.ThinkHopUI;
    const t = I.t;
    const app = document.getElementById('app');
    const WORLDS = E.STAGES / E.WORLD;

    I.extend({
        en: {
            app_back: 'Back',
            app_pitch: 'Your games and points on all your devices',
            app_no_account: 'No account yet?',
            app_have_account: 'Already have an account?',
            app_guest: 'You are playing without an account',
            app_info: 'About ThinkHop',
            app_account: 'Your account',
            app_prev_world: 'Previous world',
            app_next_world: 'Next world',
            app_play_daily: 'Play the daily challenge',
            app_retry: 'Try again',
        },
        it: {
            app_back: 'Indietro',
            app_pitch: 'Partite e punti su tutti i tuoi dispositivi',
            app_no_account: 'Non hai un account?',
            app_have_account: 'Hai già un account?',
            app_guest: 'Stai giocando senza account',
            app_info: 'Informazioni su ThinkHop',
            app_account: 'Il tuo account',
            app_prev_world: 'Mondo precedente',
            app_next_world: 'Mondo successivo',
            app_play_daily: 'Gioca la sfida del giorno',
            app_retry: 'Riprova',
        },
        es: {
            app_back: 'Atrás',
            app_pitch: 'Tus partidas y puntos en todos tus dispositivos',
            app_no_account: '¿No tienes cuenta?',
            app_have_account: '¿Ya tienes una cuenta?',
            app_guest: 'Estás jugando sin cuenta',
            app_info: 'Acerca de ThinkHop',
            app_account: 'Tu cuenta',
            app_prev_world: 'Mundo anterior',
            app_next_world: 'Mundo siguiente',
            app_play_daily: 'Juega el desafío del día',
            app_retry: 'Reintentar',
        },
        fr: {
            app_back: 'Retour',
            app_pitch: 'Tes parties et tes points sur tous tes appareils',
            app_no_account: 'Pas encore de compte ?',
            app_have_account: 'Tu as déjà un compte ?',
            app_guest: 'Tu joues sans compte',
            app_info: 'À propos de ThinkHop',
            app_account: 'Ton compte',
            app_prev_world: 'Monde précédent',
            app_next_world: 'Monde suivant',
            app_play_daily: 'Jouer le défi du jour',
            app_retry: 'Réessayer',
        },
        de: {
            app_back: 'Zurück',
            app_pitch: 'Deine Spiele und Punkte auf allen Geräten',
            app_no_account: 'Noch kein Konto?',
            app_have_account: 'Schon ein Konto?',
            app_guest: 'Du spielst ohne Konto',
            app_info: 'Über ThinkHop',
            app_account: 'Dein Konto',
            app_prev_world: 'Vorherige Welt',
            app_next_world: 'Nächste Welt',
            app_play_daily: 'Tagesaufgabe spielen',
            app_retry: 'Erneut versuchen',
        },
    });

    /** `game`: what game.js lends (see the call there). Gives show(tab), the tab in front and the screen of the privacy policy. */
    window.ThinkHopTabs = function (game) {
        const {face, worldHost, fmtNumber} = game;
        let tab = 'home';
        let away = null; // the way back from another tab to the first one
        let world = 0;   // the one open in "Worlds": 0 is the one being played

        const TABS = [
            ['home', 'play', 'play'], ['map', 'grid', 'mode_worlds'], ['board', 'trophy', 'board'],
            ['stats', 'chart', 'stats_btn'], ['account', 'user', 'account'],
        ];

        function show(name) {
            const was = app.querySelector('.tab-body');
            const at = was && tab === name ? was.scrollTop : 0;
            if (name !== 'home' && !away) away = Shell.layer(() => {
                away = null;
                show('home');
            });
            if (name === 'home' && away) {
                const back = away;
                away = null;
                back();
            }
            if (name !== tab) world = 0;
            tab = name;
            game.opened(name);
            const st = game.stats();
            const label = t(TABS.find(x => x[0] === name)[2]);
            app.replaceChildren(h('div.shell',
                h('header.tab-head',
                    name === 'home' ? [h('img.mini', {src: 'icons/favicon.svg', alt: ''}), h('h1', 'ThinkHop')] : h('h1', label),
                    name === 'home' ? bell() : null,
                    name === 'board' && A.enabled() ? h('button.btn.btn-soft.small', {type: 'button', onclick: S.showFriends}, icon('users'), t('friends')) : null,
                    name === 'board' ? null : h('button.score-pill', {
                        type: 'button', 'aria-label': t('balance') + ': ' + fmtNumber(st.balance), onclick: () => A.openAvatarShop(),
                    }, icon('star'), h('b', fmtNumber(st.balance)))),
                h('main.tab-body.tab-' + name, DRAW[name](st)),
                h('nav.tab-bar', TABS.map(([k, pic, text]) => h('button' + (k === name ? '.on' : ''), {
                    type: 'button', 'aria-current': k === name ? 'page' : null, onclick: () => (k === tab ? top() : show(k)),
                }, icon(pic), h('span', t(text)))))));
            app.querySelector('.tab-body').scrollTop = at;
        }

        const top = () => app.querySelector('.tab-body').scrollTo({top: 0, behavior: 'smooth'});

        const bell = () => game.canNotify() ? h('button.icon-btn.bell', {
            type: 'button', 'aria-label': t('tip_notify_title'), onclick: game.notify
        }, icon('bell')) : null;

        // ---------- play ----------
        const stars = (st, n) => st.stages[n] || 0;
        const worldOf = stage => Math.min(WORLDS, Math.floor((stage - 1) / E.WORLD) + 1);
        const tierTag = w => {
            const tier = E.worldTier(w);
            return h('span.tag.world-tier-tag.tier-' + tier, t(tier));
        };

        function levelPanel(st) {
            const w = worldOf(st.unlocked);
            const first = (w - 1) * E.WORLD + 1;
            return h('section.panel.level-now',
                h('div.level-top', face(worldHost(w - 1), 'happy'),
                    h('div', h('strong', t('world_n', {n: w}), tierTag(w)), h('span.muted', t('worlds_done', {n: Object.keys(st.stages).length, m: fmtNumber(E.STAGES)})))),
                h('div.steps', {'aria-hidden': 'true'}, Array.from({length: E.WORLD}, (_, i) =>
                    h('i' + (stars(st, first + i) ? '.on' : first + i === st.unlocked ? '.now' : '')))),
                h('button.btn.btn-primary.btn-block.play', {
                    type: 'button', onclick: () => game.start('level', st.unlocked)
                }, icon('play'), t('continue_level', {n: st.unlocked})));
        }

        // ---------- worlds: one at a time, moved with a finger, and all the worlds of its difficulty under it ----------
        function worldCard(st) {
            const w = world, first = (w - 1) * E.WORLD + 1;
            const got = Array.from({length: E.WORLD}, (_, i) => stars(st, first + i)).reduce((a, b) => a + b, 0);
            const arrow = (to, pic, label) => h('button.icon-btn', {
                type: 'button', 'aria-label': t(label), disabled: to < 1 || to > WORLDS || undefined, onclick: () => go(to)
            }, icon(pic));
            const card = h('section.panel.world-card',
                h('div.world-top', arrow(w - 1, 'back', 'app_prev_world'),
                    face(worldHost(w - 1), 'happy', '.big'),
                    h('div', h('h2', t('world_n', {n: w})), tierTag(w), h('span.world-stars', icon('star'), got + '/' + E.WORLD * 3)),
                    arrow(w + 1, 'next', 'app_next_world')),
                h('div.stage-grid', Array.from({length: E.WORLD}, (_, i) => {
                    const n = first + i, open = n <= st.unlocked;
                    return h('button.stage' + (open ? '' : '.locked') + (n === st.unlocked && !stars(st, n) ? '.current' : ''), {
                            type: 'button', 'aria-label': t('level_n', {n}) + (open ? '' : ' · ' + t('locked')),
                            onclick: () => (open ? game.start('level', n) : toast(t('locked'))),
                        }, open ? h('b', String(n)) : icon('lock'),
                        open ? h('span.mini-stars', [0, 1, 2].map(k => h('i' + (k < stars(st, n) ? '.on' : '')))) : null);
                })));
            let x = null, y = 0;
            card.addEventListener('touchstart', e => {
                x = e.touches.length === 1 ? e.touches[0].clientX : null;
                y = e.touches[0].clientY;
            }, {passive: true});
            card.addEventListener('touchend', e => {
                if (x === null) return;
                const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
                if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) go(w + (dx < 0 ? 1 : -1));
            });
            return card;
        }

        function go(w) {
            if (w < 1 || w > WORLDS || w === world) return;
            const from = w > world ? 'right' : 'left';
            world = w;
            const box = app.querySelector('.tab-map');
            box.replaceChildren(...worldParts(game.stats()));
            box.querySelector('.world-card').classList.add('from-' + from);
        }

        function worldParts(st) {
            const tier = E.worldTier(world);
            const all = Array.from({length: WORLDS}, (_, i) => i + 1).filter(w => E.worldTier(w) === tier);
            const at = E.TIERS.indexOf(tier);
            const jump = i => {
                const next = Array.from({length: WORLDS}, (_, k) => k + 1).filter(w => E.worldTier(w) === E.TIERS[i]);
                const now = worldOf(st.unlocked);
                go(next.includes(now) ? now : next[0]);
            };
            const arrow = (i, pic) => h('button.icon-btn', {
                type: 'button', 'aria-label': i >= 0 && i < E.TIERS.length ? t(E.TIERS[i]) : t('app_next_world'),
                disabled: i < 0 || i >= E.TIERS.length || undefined, onclick: () => jump(i)
            }, icon(pic));
            return [worldCard(st), h('section.panel.world-list',
                h('div.world-tier', arrow(at - 1, 'back'), h('span.tag.world-tier-tag.tier-' + tier, t(tier)), arrow(at + 1, 'next')),
                h('div.world-tiles', all.map(w => {
                    const first = (w - 1) * E.WORLD + 1;
                    const done = Array.from({length: E.WORLD}, (_, i) => stars(st, first + i)).filter(Boolean).length;
                    const open = first <= st.unlocked;
                    return h('button.world-tile' + (w === world ? '.on' : '') + (open ? '' : '.locked') + (done === E.WORLD ? '.done' : ''), {
                        type: 'button', 'aria-label': t('world_n', {n: w}), 'aria-pressed': String(w === world), onclick: () => go(w)
                    }, h('b', String(w)), h('i', {style: `--done:${done / E.WORLD}`}));
                })))];
        }

        // ---------- statistics ----------
        const catRow = (st, c) => {
            const [right, total] = st.cats[c];
            const share = Math.round(right / total * 100);
            return h('div.cat-row', h('div.cat-label', h('span', t('cat_' + c)), h('b', share + '%')), h('div.bar', h('i', {style: `width:${share}%`})));
        };

        function statsTab(st) {
            const cats = E.CATS.filter(c => st.cats[c] && st.cats[c][1]);
            const trophies = game.playGames() ? h('div.menu-list.app-group', h('button', {
                type: 'button', onclick: () => window.ThinkHopAndroid.showAchievements()
            }, icon('star'), h('span', t('achievements')), icon('next'))) : null;
            if (!st.games) return [empty(t('stats_empty'), h('button.btn.btn-primary', {
                type: 'button', onclick: () => show('home')
            }, icon('play'), t('play'))), trophies];
            const best = ['level', 'daily', 'survival', 'difficulty_beginner', 'difficulty_intermediate', 'difficulty_hero', 'difficulty_impossible'].filter(k => st.best[k]);
            return [
                h('div.stats-main',
                    h('div.stat-grid', [
                        [t('balance'), fmtNumber(st.balance)], [t('stat_level'), fmtNumber(st.unlocked)], [t('stat_games'), fmtNumber(st.games)],
                        [t('stat_right'), Math.round(st.correct / Math.max(1, st.total) * 100) + '%'], [t('stat_streak'), String(st.streak)],
                    ].map(([label, value]) => h('div.stat', h('b', value), h('span', label)))),
                    best.length ? h('section.app-card', h('h2', t('stat_best')), h('div.best-list', best.map(k =>
                        h('div', h('span', t(k.startsWith('difficulty_') ? k.replace('difficulty_', 'diff_mode_') : 'mode_' + k)), h('b', fmtNumber(st.best[k])))))) : null,
                    trophies),
                // on a phone the long list has a screen of its own
                h('div.menu-list.app-group.cats-row', h('button', {
                    type: 'button', onclick: () => modal([h('h3', t('stat_cats')), h('div.cat-list', cats.map(c => catRow(st, c)))], {page: true})
                }, icon('chart'), h('span', t('stat_cats')), icon('next'))),
                h('section.app-card.cats-card', h('h2', t('stat_cats')), h('div.cat-list', cats.map(c => catRow(st, c)))),
            ];
        }

        const empty = (text, button) => h('div.app-empty', face(M.IDS[text.length % M.IDS.length], 'think', '.big'), h('p', text), button);

        // ---------- ranking ----------
        function boardTab() {
            if (!A.enabled()) return empty(t('sign_in_off'));
            return [h('h2.board-title', t('board_title')), S.boardView((text, what, again) => empty(text, h('button.btn.btn-primary', {
                type: 'button', onclick: what === 'signin' ? A.open : what === 'retry' ? again : () => game.start('daily')
            }, t(what === 'signin' ? 'sign_in' : what === 'retry' ? 'app_retry' : 'app_play_daily'))))];
        }

        // ---------- account ----------
        function accountTab() {
            const u = A.user();
            const row = (pic, label, open, value) => h('button', {type: 'button', onclick: open}, icon(pic), h('span', label), value ? h('b.menu-state', value) : null, icon('next'));
            const Av = window.ThinkHopAvatars;
            const name = u ? u.name : 'ThinkHop';
            return [
                h('section.app-card.who-card',
                    h('button.avatar-edit', {type: 'button', 'aria-label': t('avatar_change'), onclick: () => A.openAvatarShop()},
                        Av ? Av.render(A.avatar(), name, 'lg') : h('span.avatar', name.slice(0, 1).toUpperCase()), h('i', icon('pen'))),
                    h('div', h('strong', u ? t('hello', {name: u.name.split(' ')[0]}) : t('app_guest')), u && u.username ? h('span.muted', '@' + u.username) : null),
                    !u && A.enabled() ? h('button.btn.btn-primary.btn-block', {type: 'button', onclick: A.open}, t('sign_in')) : null),
                h('div.menu-list.app-group',
                    row('image', t('avatar_title'), () => A.openAvatarShop()),
                    A.enabled() ? row('users', t('friends_title'), S.showFriends) : null,
                    A.enabled() && S.pushSupported() ? row('bell', t('notify_title'), game.notify) : null,
                    u && window.ThinkHopReports ? row('flag', t('reports_mine'), window.ThinkHopReports.showMine) : null),
                h('div.menu-list.app-group',
                    h('div.app-setting', icon('moon'), h('span', t('theme')), game.themeTabs()),
                    row('globe', t('language'), game.showLanguages, I.LANGS[I.getLang()])),
                h('div.menu-list.app-group',
                    u ? row('user', t('app_account'), A.open) : null,
                    row('info', t('app_info'), info)),
            ];
        }

        /** Version, policy, credits: what the site has at the bottom of its page. */
        function info() {
            const u = A.user();
            const row = (pic, label, open, value) => h('button', {type: 'button', onclick: open}, icon(pic), h('span', label), value ? h('b.menu-state', value) : null, icon('next'));
            modal([h('h3', t('app_info')),
                h('div.auth-brand', h('img', {src: 'icons/favicon.svg', alt: ''}), h('strong', 'ThinkHop'), h('p', t('version') + ' ' + game.version)),
                h('div.menu-list.app-group',
                    row('book', t('release_notes'), game.showReleases),
                    row('shield', 'Privacy', privacy),
                    window.ILLEROM_APP === 'apple' ? null : row('heart', t('donate_title'), A.showDonate), // Apple allows no donations in the apps
                    u && u.isAdmin ? h('a.menu-link', {href: 'admin.html'}, icon('key'), h('span', t('admin_panel')), icon('next')) : null),
                game.credits()], {page: true});
        }

        /** privacy.html as an inner screen, instead of a page that takes the place of the game. */
        async function privacy() {
            try {
                const page = new DOMParser().parseFromString(await (await fetch('privacy.html')).text(), 'text/html');
                const doc = page.querySelector('main');
                const back = doc.querySelector('a[href="./"]');
                if (back) back.closest('p').remove();
                const title = doc.querySelector('h1');
                if (title) title.remove();
                doc.className = 'app-doc';
                doc.dataset.select = '';
                doc.querySelectorAll('a[href^="http"]').forEach(a => Object.assign(a, {target: '_blank', rel: 'noopener'}));
                doc.addEventListener('click', e => {
                    const to = e.target.closest('a[href^="#"]');
                    if (!to) return;
                    e.preventDefault();
                    const part = doc.querySelector(to.getAttribute('href'));
                    if (part) part.scrollIntoView();
                });
                modal([h('h3', 'Privacy'), doc], {page: true});
                const english = doc.querySelector('#en');
                if (I.getLang() !== 'it' && english) english.scrollIntoView();
            } catch (e) {
                toast(t('err_network'), 'bad');
            }
        }

        const DRAW = {
            home: st => [
                h('div.play-now', game.greeting(), game.resume(), levelPanel(st)),
                h('div.play-more', h('div.modes', game.dailyCard(st), game.survivalCard(st)), game.difficultyCard(st)),
            ],
            map: st => {
                world = world || worldOf(st.unlocked);
                return worldParts(st);
            },
            board: boardTab,
            stats: statsTab,
            account: accountTab,
        };

        document.addEventListener('click', e => {
            const link = e.target.closest && e.target.closest('a[href="privacy.html"]');
            if (!link) return;
            e.preventDefault();
            privacy();
        });

        return {show, again: () => show(tab)};
    };
})();
