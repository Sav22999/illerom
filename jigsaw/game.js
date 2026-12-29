/* Jigsaw — game UI: home, worlds, the table with its pieces (drag, turn, join), tools, timer and saved game. */
(function () {
    'use strict';

    const E = window.JigsawEngine;
    const Art = window.JigsawArt;
    const I = window.JigsawI18n;
    const t = I.t;
    const K = window.GameKit;
    const app = document.getElementById('app');
    const VERSION = (window.JigsawReleases && window.JigsawReleases[0].version) || '1.0.0';
    const NAME = 'Jigsaw';
    const WORLDS = Art.WORLDS, PER = Art.PER_WORLD, S = E.S, Q = E.Q;
    const LEVELS = (window.GAMEKIT && window.GAMEKIT.rules && window.GAMEKIT.rules.levels) || 300;
    const HALF = S * (0.5 + E.MARGIN); // from the centre of a piece to the edge of its canvas
    /** The server takes no win shorter than this (gamekit/server.php): a tiny puzzle solved in a flash is sent as this long. */
    const MIN_WIN = 15;

    // ---------- storage ----------
    const store = {
        get(k, d) {
            try {
                const v = localStorage.getItem('jigsaw.' + k);
                return v === null ? d : JSON.parse(v);
            } catch (e) {
                return d;
            }
        },
        set(k, v) {
            try {
                localStorage.setItem('jigsaw.' + k, JSON.stringify(v));
            } catch (e) { /* private mode, or no room left */
            }
        },
        del(k) {
            try {
                localStorage.removeItem('jigsaw.' + k);
            } catch (e) { /* private mode */
            }
        },
    };
    const settings = Object.assign({lock: false, timer: true, vibrate: true}, store.get('settings', {}));
    const saveSettings = () => store.set('settings', settings);

    // ---------- DOM helpers ----------
    function h(tag, attrs, ...kids) {
        const m = /^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i.exec(tag);
        const el = document.createElement(m[1] || 'div');
        m[2].replace(/([.#])([\w-]+)/g, (_, k, v) => {
            if (k === '.') el.classList.add(v); else el.id = v;
        });
        if (attrs && (attrs instanceof Node || Array.isArray(attrs) || typeof attrs !== 'object')) {
            kids.unshift(attrs);
            attrs = null;
        }
        for (const [k, v] of Object.entries(attrs || {})) {
            if (v == null || v === false) continue;
            if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
            else if (k === 'html') el.innerHTML = v;
            else el.setAttribute(k, v === true ? '' : v);
        }
        for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
        return el;
    }

    // Icons are drawn here and never come from data
    const P = {
        back: '<path d="M15 18l-6-6 6-6"/>',
        more: '<circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/>',
        bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 00-4 12.7c.6.5 1 1.3 1 2.1V17h6v-.2c0-.8.4-1.6 1-2.1A7 7 0 0012 2z"/>',
        pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
        play: '<path d="M6 4l14 8-14 8z"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        shuffle: '<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
        gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
        book: '<path d="M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5v14zM20 17v4H6.5A2.5 2.5 0 014 18.5"/>',
        home: '<path d="M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/>',
        globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 010 20M12 2a15 15 0 000 20"/>',
        moon: '<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>',
        tick: '<path d="M5 12l5 5L20 7"/>',
        check: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/>',
        magic: '<path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M15 9h0M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5"/>',
        close: '<path d="M18 6L6 18M6 6l12 12"/>',
        star: '<path d="M12 2.8l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.6l-5.8 3.1 1.1-6.5L2.6 9.6l6.5-.9z"/>',
        heart: '<path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>',
        lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
        eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
        frame: '<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="8" y="8" width="8" height="8" rx="1" stroke-dasharray="2 2.5"/>',
        fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
        link: '<path d="M10 13a5 5 0 007.1 0l3-3a5 5 0 00-7.1-7.1l-1.2 1.2"/><path d="M14 11a5 5 0 00-7.1 0l-3 3A5 5 0 0011 21.100l1.2-1.200"/>',
        turn: '<path d="M21 12a9 9 0 11-3-6.700L21 8"/><path d="M21 3v5h-5"/>',
        piece: '<path d="M4 7h4.5a2.200 2.200 0 114 0H17v4.500a2.200 2.200 0 110 4V20H4z"/>',
        user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',
    };
    const icon = name => {
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        s.setAttribute('viewBox', '0 0 24 24');
        s.setAttribute('class', 'i');
        s.setAttribute('aria-hidden', 'true');
        s.innerHTML = P[name];
        return s;
    };

    let toastTimer;

    function toast(msg, kind) {
        const el = document.getElementById('toast');
        el.textContent = msg;
        el.className = 'toast show' + (kind ? ' ' + kind : '');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            el.className = 'toast';
        }, 2400);
    }

    function modal(content, opts) {
        opts = opts || {};
        const box = h('div.box', {role: 'dialog', 'aria-modal': 'true'},
            K.app.on && !opts.persistent ? h('button.box-x', {type: 'button', 'aria-label': K.ui.t('close'), onclick: () => close()}, icon('close')) : null, content);
        const m = h('div.modal', {
            onclick: e => {
                if (e.target === m && !opts.persistent) close();
            }
        }, box);
        document.body.appendChild(m);
        const key = e => {
            if (e.key === 'Escape' && !opts.persistent) close();
        };
        document.addEventListener('keydown', key, true);

        function close() {
            document.removeEventListener('keydown', key, true);
            m.remove();
            if (opts.onclose) opts.onclose();
        }

        return {close, box};
    }

    function confirmBox(title, text, okLabel) {
        return new Promise(res => {
            const m = modal([h('h3', title), h('p.muted', text), h('div.actions',
                h('button.btn.btn-ghost', {
                    onclick: () => {
                        m.close();
                        res(false);
                    }
                }, t('cancel')),
                h('button.btn.btn-primary', {
                    onclick: () => {
                        res(true);
                        m.close();
                    }
                }, okLabel))], {onclose: () => res(false)});
        });
    }

    const fmtTime = s => {
        s = Math.max(0, Math.floor(s));
        const hh = Math.floor(s / 3600), mm = Math.floor(s / 60) % 60, ss = s % 60;
        return (hh ? hh + ':' + String(mm).padStart(2, '0') : mm) + ':' + String(ss).padStart(2, '0');
    };

    // ---------- theme ----------
    function applyTheme() {
        const th = store.get('theme', 'auto');
        if (th === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', th);
        const dark = th === 'dark' || (th === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
        document.querySelectorAll('meta[name=theme-color]').forEach(m => {
            m.removeAttribute('media');
            m.content = dark ? '#0C1512' : '#F1FAF6';
        });
        document.querySelectorAll('.theme-tabs button').forEach(b => {
            const on = b.dataset.mode === th;
            b.classList.toggle('sel', on);
            b.setAttribute('aria-checked', String(on));
        });
    }

    // =================================================================== the game
    let G = null;       // the game, as it is saved: what is played, where every piece lies, the time
    let T = null;       // its table on the screen: the cut, the pieces, their canvases, the view
    let timer = null;
    let screen = 'home';

    const worldName = w => t('world_' + WORLDS[w].id);
    const worldOfLevel = n => Math.floor((n - 1) / PER) % WORLDS.length;
    const screenAspect = () => {
        const st = document.getElementById('stage');
        return st && st.clientHeight ? st.clientWidth / st.clientHeight : innerWidth / Math.max(240, innerHeight - 130);
    };

    /** What a session of the kit means here: the world of the picture, its scene, how the pieces start turned. */
    function describe(kit) {
        if (kit.classic) return {world: kit.world, scene: null, turn: kit.turn, count: kit.count, diff: Math.min(1, kit.count / 154)};
        const d = {diff: kit.diff || 0, count: E.countFor(kit.diff || 0), scene: null};
        if (kit.mode === 'level') return Object.assign(d, {world: worldOfLevel(kit.level), scene: (kit.level - 1) % PER, turn: kit.level <= 3 ? 0 : kit.level <= 60 ? 1 : 2});
        if (kit.mode === 'survival') return Object.assign(d, {world: (kit.seed >>> 5) % WORLDS.length, turn: 1});
        return Object.assign(d, {world: (kit.seed >>> 5) % WORLDS.length, turn: kit.tier >= 3 ? 2 : 1});
    }

    function newGame(kit) {
        const d = describe(kit), grid = E.gridOf(d.count, screenAspect() > 1.15), n = grid.cols * grid.rows;
        G = {
            kit, world: d.world, scene: d.scene, diff: d.diff, turn: d.turn, seed: kit.seed >>> 0, cols: grid.cols, rows: grid.rows,
            // Survival: a round is lost when its time runs out, and every round leaves less time for each piece
            limit: kit.mode === 'survival' ? Math.round(n * Math.max(7, 14 - (kit.round || 0) * 0.5)) : 0,
            lock: settings.lock, elapsed: 0, tips: 0, pieces: null, paused: false, done: false,
        };
    }

    function save() {
        if (!G || G.done || screen !== 'game') return;
        if (T) G.pieces = T.P.map(p => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, Math.round(p.a * 1e5) / 1e5, p.z]);
        store.set('game', G);
    }

    function loadSaved() {
        const g = store.get('game', null);
        return g && g.kit && g.cols && Array.isArray(g.pieces) && g.pieces.length === g.cols * g.rows && !g.done ? g : null;
    }

    /** What the top bar says about the game. */
    function gameLabel(g) {
        const k = g.kit;
        if (k.classic) return t('pieces_n', {n: g.cols * g.rows});
        if (k.mode === 'level') return `${worldName(g.world)} · ${(k.level - 1) % PER + 1}`;
        if (k.mode === 'survival') return `${t('round')} ${(k.round || 0) + 1}`;
        if (k.mode === 'daily') return t('daily');
        return K.tierName(k.tier);
    }

    // ---------- the table ----------
    /** Pixels of a cell of the picture: as sharp as the device can afford. */
    function cellPixels(n) {
        const small = matchMedia('(pointer: coarse)').matches || Math.min(screen_w(), screen_h()) < 700;
        return Math.max(56, Math.min(240, Math.floor(Math.sqrt((small ? 2.2e6 : 3.6e6) / n))));
    }

    const screen_w = () => innerWidth, screen_h = () => innerHeight;

    /** Builds the table of G: cuts the picture and makes a small canvas for each piece. fresh: mix the pieces. */
    function buildTable(fresh) {
        const stage = document.getElementById('stage'), layer = document.getElementById('layer');
        const cut = E.cut(G.cols, G.rows, Art.rng(G.seed)), list = E.pieces(cut), n = list.length;
        if (fresh) E.shuffle(list, cut, Math.random, G.turn, screenAspect());
        else G.pieces.forEach((s, i) => Object.assign(list[i], {x: s[0], y: s[1], a: s[2], z: s[3]}));
        const cell = cellPixels(n), k = cell / S, px = Math.ceil(HALF * 2 * k);
        const pic = Art.picture(G.cols * cell, G.rows * cell, G.world, G.seed, G.diff, G.scene);
        const els = [], paths = [];
        list.forEach(p => {
            const cv = document.createElement('canvas'), c = cv.getContext('2d'), path = new Path2D(E.outline(cut, p.c, p.r));
            cv.width = cv.height = px;
            cv.className = 'piece';
            c.translate(px / 2, px / 2);
            c.scale(k, k);
            c.save();
            c.clip(path);
            // The part of the picture under this piece, tabs included
            const x0 = Math.max(0, (p.c - E.MARGIN) * cell), y0 = Math.max(0, (p.r - E.MARGIN) * cell);
            const x1 = Math.min(pic.width, (p.c + 1 + E.MARGIN) * cell), y1 = Math.min(pic.height, (p.r + 1 + E.MARGIN) * cell);
            c.drawImage(pic, x0, y0, x1 - x0, y1 - y0, x0 / k - (p.c + 0.5) * S, y0 / k - (p.r + 0.5) * S, (x1 - x0) / k, (y1 - y0) / k);
            // A light edge inside and a dark line outside: the piece looks cut out of card
            c.lineJoin = 'round';
            c.lineWidth = 5;
            c.strokeStyle = 'rgba(255,255,255,.26)';
            c.stroke(path);
            c.restore();
            c.lineWidth = 1.7;
            c.strokeStyle = 'rgba(20,24,30,.5)';
            c.stroke(path);
            els.push(cv);
            paths.push(path);
        });
        layer.replaceChildren(...els);
        pic.className = 'peek';
        pic.hidden = true;
        pic.onclick = () => {
            pic.classList.toggle('big');
        };
        stage.querySelectorAll('.peek').forEach(el => el.remove());
        stage.appendChild(pic);
        T = {
            cut, P: list, els, paths, pic, stage, layer, knob: document.getElementById('knob'), view: {x: 0, y: 0, z: 1}, sel: null, edges: false,
            top: n, hit: document.createElement('canvas').getContext('2d'), inner: list.map(p => p.t.every(Boolean)),
        };
        paint();
        fit();
    }

    function paint(list) {
        const one = i => {
            const p = T.P[i], st = T.els[i].style;
            st.transform = `translate(${p.x - HALF}px,${p.y - HALF}px) rotate(${p.a}rad)`;
            st.zIndex = p.z;
        };
        if (list) list.forEach(one); else T.P.forEach((_, i) => one(i));
    }

    function applyView() {
        const v = T.view;
        T.layer.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.z})`;
        placeKnob();
    }

    /** Shows the whole table. */
    function fit(smooth) {
        const b = E.bounds(T.P), w = T.stage.clientWidth, hgt = T.stage.clientHeight, v = T.view;
        if (!w || !hgt) return;
        v.z = Math.max(0.05, Math.min(2.5, Math.min(w / b.w, hgt / b.h) * 0.98));
        v.x = w / 2 - (b.x + b.w / 2) * v.z;
        v.y = hgt / 2 - (b.y + b.h / 2) * v.z;
        if (smooth) glide(T.layer, 380);
        T.size = [w, hgt];
        applyView();
    }

    /** The table changed size (the window, or the device turned): what was in the middle stays there; turned, all of it is shown. */
    window.addEventListener('resize', () => {
        if (screen !== 'game' || !T || !T.size) return;
        const w = T.stage.clientWidth, hgt = T.stage.clientHeight, [ow, oh] = T.size;
        if (!w || !hgt || (w === ow && hgt === oh)) return;
        if ((w > hgt) !== (ow > oh)) return fit();
        T.view.x += (w - ow) / 2;
        T.view.y += (hgt - oh) / 2;
        T.size = [w, hgt];
        applyView();
    });

    function zoomAt(x, y, f) {
        const v = T.view, z = Math.max(0.05, Math.min(4, v.z * f));
        v.x = x - (x - v.x) * z / v.z;
        v.y = y - (y - v.y) * z / v.z;
        v.z = z;
        applyView();
    }

    /** For a moment the element (or the pieces in it) moves smoothly instead of jumping. */
    function glide(el, ms) {
        el.style.setProperty('--glide', ms + 'ms');
        el.classList.add('glide');
        clearTimeout(el.glideTimer);
        el.glideTimer = setTimeout(() => el.classList.remove('glide'), ms);
    }

    const buzz = () => {
        if (settings.vibrate && navigator.vibrate) try {
            navigator.vibrate(8);
        } catch (e) { /* not allowed */
        }
    };

    const hidden = i => T.edges && T.inner[i];
    /** The pieces that move with the piece i: its block when right pieces lock, otherwise itself (wide: what touches it too). */
    const setOf = (i, wide) => (G.lock ? E.blockOf(T.P, i) : wide ? E.clusterOf(T.P, i) : [i]);

    /** The piece under a point of the table, the one on top first; -1 when there is none. */
    function pieceAt(w, touch) {
        const order = T.P.map((_, i) => i).filter(i => !hidden(i)).sort((a, b) => T.P[b].z - T.P[a].z);
        for (const i of order) {
            const p = T.P[i], dx = w.x - p.x, dy = w.y - p.y;
            if (Math.abs(dx) > HALF || Math.abs(dy) > HALF) continue;
            const cos = Math.cos(-p.a), sin = Math.sin(-p.a);
            if (T.hit.isPointInPath(T.paths[i], dx * cos - dy * sin, dx * sin + dy * cos)) return i;
        }
        // A finger is not a pointer: just beside a piece still takes it
        if (touch) for (const i of order) if (Math.hypot(w.x - T.P[i].x, w.y - T.P[i].y) < S * 0.62) return i;
        return -1;
    }

    function raise(set) {
        set.slice().sort((a, b) => T.P[a].z - T.P[b].z).forEach(i => {
            T.P[i].z = ++T.top;
        });
    }

    function select(sel) {
        if (!T) return;
        T.els.forEach(el => el.classList.remove('sel'));
        T.sel = sel;
        if (sel && sel.set.length <= 12) sel.set.forEach(i => T.els[i].classList.add('sel'));
        placeKnob();
    }

    /** The round handle that turns the chosen piece: above it, or where the finger is holding it. */
    function placeKnob(angle) {
        const k = T.knob;
        if (!T.sel || !G.turn || G.done || G.paused) {
            k.hidden = true;
            return;
        }
        const p = T.P[T.sel.i], v = T.view, r = S * 0.62 * v.z + 28, a = angle == null ? -Math.PI / 2 : angle;
        k.hidden = false;
        k.style.transform = `translate(${p.x * v.z + v.x + r * Math.cos(a) - 21}px,${p.y * v.z + v.y + r * Math.sin(a) - 21}px)`;
    }

    /** A quarter turn (dir 1 clockwise, -1 the other way), first squaring up a piece that lies askew. */
    function turn(set, i, dir) {
        if (!G.turn) return;
        const p = T.P[i], k = p.a / Q;
        let to;
        if (dir > 0) {
            to = Math.floor(k + 1e-6) + 1;
            if (to - k < 0.17) to++;
        } else {
            to = Math.ceil(k - 1e-6) - 1;
            if (k - to < 0.17) to--;
        }
        glide(T.layer, 180);
        E.move(T.P, set, p.x, p.y, to * Q - p.a, 0, 0);
        paint(set);
        placeKnob();
        clearTimeout(T.after);
        T.after = setTimeout(() => {
            join(set, i);
            save();
        }, 190);
    }

    /** The pieces of `set` have just been put down: they join what they were put next to, and the puzzle may be done. */
    function join(set, i) {
        if (!T || !G || G.done) return;
        const s = E.findSnap(T.P, set, {lock: G.lock, tolA: G.turn ? 0.42 : 0.05, skip: T.edges ? hidden : null});
        if (s) {
            E.applySnap(T.P, set, s);
            if (G.lock) E.settle(T.P, s.i);
            glide(T.layer, 120);
            paint();
            buzz();
            if (set.length <= 12) set.forEach(n => {
                const el = T.els[n];
                el.classList.remove('pop');
                void el.offsetWidth;
                el.classList.add('pop');
            });
            if (T.sel) select({i: T.sel.i, set: G.lock ? setOf(T.sel.i) : T.sel.set});
        }
        if (E.solved(T.P)) win();
    }

    function win() {
        G.done = true;
        stopTimer();
        store.del('game');
        select(null);
        const stats = store.get('stats', {solved: 0, pieces: 0});
        stats.solved++;
        stats.pieces += T.P.length;
        store.set('stats', stats);
        T.stage.classList.add('won');
        fit(true);
        const thumb = h('canvas.done-pic'), kx = Math.min(1, 440 / T.pic.width);
        thumb.width = Math.round(T.pic.width * kx);
        thumb.height = Math.round(T.pic.height * kx);
        thumb.getContext('2d').drawImage(T.pic, 0, 0, thumb.width, thumb.height);
        const g = G; // the summary comes a moment later, whatever the player does meanwhile
        K.restore(g.kit);
        setTimeout(() => K.finish({outcome: 'win', seconds: Math.max(MIN_WIN, g.elapsed), hints: g.tips, mistakes: 0, extra: thumb}), 950);
    }

    /** Survival: the time of the round is over. */
    function lose() {
        G.done = true;
        stopTimer();
        store.del('game');
        select(null);
        toast(t('time_up'), 'bad');
        const g = G;
        K.restore(g.kit);
        setTimeout(() => K.finish({outcome: 'loss', seconds: g.elapsed, hints: g.tips, mistakes: 0}), 700);
    }

    // ---------- tools ----------
    function togglePeek() {
        if (T.pic.hidden) {
            T.pic.hidden = false;
            T.pic.classList.remove('big');
        } else if (!T.pic.classList.contains('big')) T.pic.classList.add('big');
        else T.pic.hidden = true;
        paintTools();
    }

    function toggleEdges() {
        T.edges = !T.edges;
        T.els.forEach((el, i) => el.classList.toggle('off', hidden(i)));
        if (T.sel && T.sel.set.some(hidden)) select(null);
        toast(t(T.edges ? 'edges_on' : 'edges_off'));
        paintTools();
    }

    function toggleLock() {
        G.lock = settings.lock = !G.lock;
        saveSettings();
        if (T.sel) select({i: T.sel.i, set: setOf(T.sel.i)});
        toast(t(G.lock ? 'lock_on' : 'lock_off'));
        save();
        paintTools();
    }

    function tidy() {
        const moved = E.tidy(T.P, screenAspect(), Math.random);
        if (!moved) return toast(t('tidy_none'));
        select(null);
        glide(T.layer, 420);
        paint();
        fit(true);
        save();
    }

    function giveTip() {
        if (G.done || G.paused) return;
        const hnt = E.hint(T.P, T.cut);
        if (!hnt || !K.tip('piece')) return;
        G.tips++;
        const p = T.P[hnt.i];
        // A piece that lies where this one goes is moved out of the way
        const under = T.P.findIndex((o, n) => n !== hnt.i && Math.hypot(o.x - hnt.x, o.y - hnt.y) < S * 0.45);
        if (under >= 0) {
            const place = E.ring(E.bounds(T.P), 1, screenAspect())[0];
            E.move(T.P, setOf(under), 0, 0, 0, place.x - T.P[under].x, place.y - T.P[under].y);
        }
        if (T.edges && T.inner[hnt.i]) toggleEdges();
        raise([hnt.i]);
        Object.assign(p, {x: hnt.x, y: hnt.y, a: p.a + E.angDiff(hnt.a, p.a)});
        glide(T.layer, 460);
        paint();
        select(null);
        paintTools();
        // The piece must be seen where it went
        const sx = hnt.x * T.view.z + T.view.x, sy = hnt.y * T.view.z + T.view.y, edge = S * 0.6 * T.view.z;
        if (sx < edge || sy < edge || sx > T.stage.clientWidth - edge || sy > T.stage.clientHeight - edge) fit(true);
        setTimeout(() => {
            if (!T || !G || G.done) return;
            const el = T.els[hnt.i];
            el.classList.remove('pop');
            void el.offsetWidth;
            el.classList.add('pop');
            buzz();
            save();
            if (E.solved(T.P)) win();
        }, 470);
    }

    function reshuffle() {
        E.shuffle(T.P, T.cut, Math.random, G.turn, screenAspect());
        select(null);
        glide(T.layer, 420);
        paint();
        fit(true);
        save();
    }

    function paintTools() {
        const bar = document.getElementById('tools');
        if (!bar || !T) return;
        const tool = (ic, label, fn, on, extra) => h('button.tool' + (on ? '.on' : ''), {type: 'button', onclick: fn, title: label, 'aria-pressed': on == null ? null : String(!!on)}, icon(ic), h('span', label), extra);
        const cost = K.tipCost('piece');
        bar.replaceChildren(
            tool('eye', t('tool_picture'), togglePeek, !T.pic.hidden),
            tool('frame', t('tool_edges'), toggleEdges, T.edges),
            tool('link', t('tool_lock'), toggleLock, G.lock),
            tool('shuffle', t('tool_tidy'), tidy),
            tool('bulb', t('tool_tip'), giveTip, null, cost ? h('span.pill', `${cost}●`) : null),
            tool('fit', t('tool_fit'), () => fit(true)));
    }

    // ---------- timer ----------
    function showTime() {
        const el = document.getElementById('time');
        if (!el) return;
        const left = G.limit ? G.limit - G.elapsed : 0;
        el.textContent = fmtTime(G.limit ? left : G.elapsed);
        el.classList.toggle('low', !!G.limit && left < 30);
    }

    function startTimer() {
        stopTimer();
        let last = Date.now();
        timer = setInterval(() => {
            const now = Date.now();
            if (G && T && !G.paused && !G.done && document.visibilityState === 'visible') {
                G.elapsed += (now - last) / 1000;
                showTime();
                if (G.limit && G.elapsed >= G.limit) lose();
                else if (Math.floor(G.elapsed) % 10 === 0) save();
            }
            last = now;
        }, 500);
    }

    function stopTimer() {
        clearInterval(timer);
        timer = null;
    }

    function setPaused(p) {
        if (!G || G.done || !T) return;
        G.paused = p;
        save();
        const stage = T.stage, cover = stage.querySelector('.pause-cover');
        stage.classList.toggle('paused', p);
        if (p && !cover) stage.appendChild(h('div.pause-cover', h('div', h('h3', t('paused')), h('p', t('paused_text')), h('button.btn.btn-primary', {type: 'button', onclick: () => setPaused(false)}, icon('play'), t('resume')))));
        if (!p && cover) cover.remove();
        const btn = document.getElementById('pause-btn');
        if (btn) btn.replaceChildren(icon(p ? 'play' : 'pause'));
        placeKnob();
    }

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && G && !G.done && screen === 'game') setPaused(true);
    });

    // ---------- fingers, mouse and keys on the table ----------
    const ptrs = new Map();
    let drag = null; // {type: 'piece' | 'pan' | 'knob' | 'pinch', …}
    let two = null;  // two fingers down: they zoom the table, or turn the piece that one of them holds

    const at = e => {
        const r = T.stage.getBoundingClientRect();
        return {x: e.clientX - r.left, y: e.clientY - r.top};
    };
    const world = p => ({x: (p.x - T.view.x) / T.view.z, y: (p.y - T.view.y) / T.view.z});

    function down(e) {
        if (!T || G.done || G.paused || e.target.closest('.peek, .pause-cover')) return;
        e.preventDefault();
        try {
            T.stage.setPointerCapture(e.pointerId);
        } catch (err) { /* the pointer is already gone */
        }
        const p = at(e);
        ptrs.set(e.pointerId, p);
        T.layer.classList.remove('glide'); // what is held follows the finger at once
        if (ptrs.size === 2) return startTwo();
        if (ptrs.size > 2) return;
        if (e.target.closest('.knob') && T.sel) {
            const c = T.P[T.sel.i];
            drag = {type: 'knob', id: e.pointerId, i: T.sel.i, set: G.lock ? setOf(T.sel.i) : T.sel.set, a: Math.atan2(p.y - (c.y * T.view.z + T.view.y), p.x - (c.x * T.view.z + T.view.x))};
            return;
        }
        const w = world(p), i = pieceAt(w, e.pointerType === 'touch');
        if (i < 0) {
            select(null);
            drag = {type: 'pan', id: e.pointerId, x: p.x, y: p.y, vx: T.view.x, vy: T.view.y};
            return;
        }
        const set = setOf(i, e.shiftKey);
        raise(set);
        paint(set);
        if (e.button === 2) { // the right button turns the other way
            select({i, set});
            return turn(set, i, -1);
        }
        drag = {type: 'piece', id: e.pointerId, i, set, last: w, from: p, moved: false, slack: e.pointerType === 'mouse' ? 4 : 9};
        if (set.length <= 12) set.forEach(n => T.els[n].classList.add('held'));
        // Holding still on a piece takes everything joined to it (when pieces do not lock, each moves alone otherwise)
        if (!G.lock && !e.shiftKey) drag.hold = setTimeout(() => {
            if (!drag || drag.type !== 'piece' || drag.moved) return;
            const all = E.clusterOf(T.P, i);
            if (all.length < 2) return;
            drag.set = all;
            raise(all);
            paint(all);
            buzz();
            if (all.length <= 12) all.forEach(n => {
                T.els[n].classList.add('held');
                T.els[n].classList.remove('pop');
                void T.els[n].offsetWidth;
                T.els[n].classList.add('pop');
            });
        }, 460);
    }

    function startTwo() {
        const [a, b] = [...ptrs.values()];
        if (drag && drag.type === 'piece') {
            clearTimeout(drag.hold);
            if (!G.turn) return;
            drag.moved = true;
        } else drag = {type: 'pinch'};
        two = {d: Math.hypot(b.x - a.x, b.y - a.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2};
    }

    function moved(e) {
        if (!T || !ptrs.has(e.pointerId) || !drag) return;
        const p = at(e);
        ptrs.set(e.pointerId, p);
        if (drag.type === 'piece' && e.pointerId === drag.id) {
            if (!drag.moved && Math.hypot(p.x - drag.from.x, p.y - drag.from.y) < drag.slack) return;
            if (!drag.moved) {
                drag.moved = true;
                clearTimeout(drag.hold);
                T.knob.hidden = true;
            }
            const w = world(p);
            E.move(T.P, drag.set, 0, 0, 0, w.x - drag.last.x, w.y - drag.last.y);
            drag.last = w;
            paint(drag.set);
        } else if (drag.type === 'pan' && e.pointerId === drag.id) {
            T.view.x = drag.vx + p.x - drag.x;
            T.view.y = drag.vy + p.y - drag.y;
            applyView();
        } else if (drag.type === 'knob' && e.pointerId === drag.id) {
            const c = T.P[drag.i], a = Math.atan2(p.y - (c.y * T.view.z + T.view.y), p.x - (c.x * T.view.z + T.view.x));
            E.move(T.P, drag.set, c.x, c.y, E.angDiff(a, drag.a), 0, 0);
            drag.a = a;
            paint(drag.set);
            placeKnob(a);
        }
        if (two && ptrs.size === 2) {
            const [a, b] = [...ptrs.values()], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, ang = Math.atan2(b.y - a.y, b.x - a.x), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
            if (drag.type === 'piece') {
                const c = T.P[drag.i];
                E.move(T.P, drag.set, c.x, c.y, E.angDiff(ang, two.a), 0, 0);
                paint(drag.set);
            } else {
                T.view.x += x - two.x;
                T.view.y += y - two.y;
                zoomAt(x, y, d / two.d);
            }
            Object.assign(two, {d, a: ang, x, y});
        }
    }

    function up(e) {
        if (!ptrs.has(e.pointerId)) return;
        ptrs.delete(e.pointerId);
        if (!T || !drag) return;
        if (two) {
            two = null;
            if (drag.type === 'pinch') drag = null;
        }
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag;
        drag = null;
        clearTimeout(d.hold);
        if (d.type === 'piece') {
            d.set.forEach(n => T.els[n].classList.remove('held'));
            select({i: d.i, set: d.set});
            if (!d.moved && e.type !== 'pointercancel') return turn(d.set, d.i, 1);
            join(d.set, d.i);
            save();
        } else if (d.type === 'knob') {
            // Almost square is square
            const c = T.P[d.i], off = E.angDiff(Math.round(c.a / Q) * Q, c.a);
            if (Math.abs(off) < 0.12) {
                glide(T.layer, 120);
                E.move(T.P, d.set, c.x, c.y, off, 0, 0);
                paint(d.set);
            }
            placeKnob();
            join(d.set, d.i);
            save();
        }
    }

    function wheel(e) {
        if (!T || G.done || G.paused) return;
        e.preventDefault();
        if (drag && drag.type === 'piece' && G.turn) { // while a piece is held the wheel turns it
            const c = T.P[drag.i];
            drag.moved = true;
            E.move(T.P, drag.set, c.x, c.y, Math.sign(e.deltaY) * Q / 6, 0, 0);
            return paint(drag.set);
        }
        const p = at(e);
        zoomAt(p.x, p.y, Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0016)));
    }

    document.addEventListener('keydown', e => {
        if (screen !== 'game' || !T || !G || G.done || document.querySelector('.modal, .gk-modal') || e.ctrlKey || e.metaKey || e.altKey) return;
        const k = e.key.toLowerCase(), sel = T.sel, used = () => e.preventDefault();
        if (k === ' ') {
            if (e.target.closest && e.target.closest('button')) e.target.blur();
            used();
            return setPaused(!G.paused);
        }
        if (G.paused) return;
        if (sel && (k === 'r' || k === 'q' || k === 'e')) {
            used();
            const set = G.lock ? setOf(sel.i) : sel.set;
            if (k === 'r') return turn(set, sel.i, e.shiftKey ? -1 : 1);
            const c = T.P[sel.i];
            E.move(T.P, set, c.x, c.y, (k === 'e' ? 1 : -1) * Q / 18, 0, 0);
            paint(set);
            clearTimeout(T.after);
            T.after = setTimeout(() => {
                join(set, sel.i);
                save();
            }, 500);
        } else if (k === 'escape' && sel) select(null);
        else if (k === 'p') togglePeek();
        else if (k === 'b') toggleEdges();
        else if (k === 'l') toggleLock();
        else if (k === 'f' || k === '0') fit(true);
        else if (k === '+' || k === '=') zoomAt(T.stage.clientWidth / 2, T.stage.clientHeight / 2, 1.25);
        else if (k === '-') zoomAt(T.stage.clientWidth / 2, T.stage.clientHeight / 2, 0.8);
        else if (k.startsWith('arrow')) {
            used();
            T.view.x += k === 'arrowleft' ? 60 : k === 'arrowright' ? -60 : 0;
            T.view.y += k === 'arrowup' ? 60 : k === 'arrowdown' ? -60 : 0;
            applyView();
        }
    });

    // =================================================================== screens
    /** Opens the table of G; fresh: a new game, its pieces are mixed. */
    function openTable(fresh) {
        screen = 'game';
        app.replaceChildren(h('div.loading', t('cutting')));
        // The message is on the screen before the picture is drawn and cut, which takes a moment with many pieces
        setTimeout(() => {
            if (screen !== 'game' || !G) return;
            renderGame();
            buildTable(fresh);
            paintTools();
            fit(); // the bar of the tools has taken its room
            save();
            startTimer();
            if (fresh && G.kit.mode === 'level' && G.kit.level === 1) toast(t('first_tip'));
        }, 30);
    }

    function startGame(kit) {
        newGame(kit);
        openTable(true);
    }

    function resume(saved) {
        G = saved;
        G.paused = false;
        K.restore(G.kit.classic ? null : G.kit);
        openTable(false);
    }

    /** A free game, with the choices of the home (kept from the last time). */
    function startFree() {
        const f = Object.assign({world: -1, size: 20, turn: 1}, store.get('free', {}));
        const grid = E.gridOf(f.size), seed = (Math.random() * 4294967296) >>> 0;
        K.restore(null);
        startGame({mode: 'training', classic: true, tier: E.tierOf(grid.cols * grid.rows), seed, world: f.world < 0 ? seed % WORLDS.length : f.world, count: f.size, turn: f.turn});
    }

    /** A level of the worlds: the same session the kit would open for it. */
    function playLevel(n) {
        const kit = {mode: 'level', level: n, tier: K.levelTier(n), diff: (n - 1) / (LEVELS - 1), seed: K.hash('jigsaw:level:' + n)};
        dropSaved(loadSaved());
        K.restore(kit);
        startGame(kit);
    }

    /** A saved game is being thrown away: a Survival run ends there, with the rounds it had passed. */
    function dropSaved(saved) {
        if (saved && saved.kit && !saved.kit.classic) {
            K.restore(saved.kit);
            K.abandon();
        }
        store.del('game');
    }

    function leave() {
        save();
        showHome();
    }

    async function discardGame() {
        if (!await confirmBox(t('confirm_discard'), t('confirm_discard_text'), t('discard_btn'))) return;
        dropSaved(loadSaved());
        showHome();
    }

    /** A small picture of a level, or of the first picture of a world. */
    const thumbOf = (world, seed, diff, scene, w, hgt) => Object.assign(Art.picture(w, hgt, world, seed, diff, scene), {className: 'thumb'});
    const levelThumb = (n, w, hgt) => thumbOf(worldOfLevel(n), K.hash('jigsaw:level:' + n), (n - 1) / (LEVELS - 1), (n - 1) % PER, w, hgt);
    const worldThumb = (w, wd, hgt) => thumbOf(w, K.hash('jigsaw:world:' + w), 0.25, 0, wd, hgt);
    const starsOf = (v, from, to) => v.stars.slice(from, to).split('').reduce((a, c) => a + (+c || 0), 0);

    /** The worlds: with an account each one opens when the one before is finished; without, they ask for one. */
    function worldsGrid() {
        const v = K.view(), inAcc = K.signedIn();
        return h('div.worlds', WORLDS.map((W, w) => {
            const first = w * PER, done = Math.max(0, Math.min(PER, v.maxLevel - first)), open = inAcc && v.maxLevel >= first;
            return h('button.world' + (open ? '' : '.locked') + (done >= PER ? '.done' : ''), {
                type: 'button', style: `--w:${W.color}`, 'aria-label': worldName(w), onclick: () => {
                    if (!inAcc) return accountsOff() ? toast(t('worlds_off'), 'bad') : K.showSignIn('register', t('worlds_need_account'));
                    if (!open) return toast(t('world_locked', {name: worldName(w - 1)}));
                    showWorld(w);
                }
            }, worldThumb(w, 200, 150), open ? null : h('span.world-lock', icon('lock')),
                h('span.world-tx', h('strong', worldName(w)), h('small', open ? `${done}/${PER} · ★ ${starsOf(v, first, first + PER)}` : inAcc ? t('world_closed') : t('levels_n', {n: PER}))));
        }));
    }

    /** What the home says under "Worlds": without the accounts set up on the server nobody can sign in, and it says so. */
    let asked = false; // the server has said whether it has accounts (until then the home does not say it has none)
    const accountsOff = () => asked && !K.accounts();
    const worldsNote = () => (K.signedIn() ? 'worlds_sub' : accountsOff() ? 'worlds_off' : 'worlds_guest');

    let worldsPage = null; // in the installed game the worlds are an inner screen of the home

    function showWorlds() {
        if (screen !== 'home') showHome();
        if (K.app.on) {
            worldsPage = K.ui.modal(h('div', h('p.panel-sub', t(worldsNote())), h('div#worlds-box', worldsGrid())), {full: true, wide: true, nofocus: true, title: t('worlds'), onclose: () => {
                worldsPage = null;
            }});
            return;
        }
        const el = document.getElementById('worlds');
        if (el) el.scrollIntoView({behavior: 'smooth', block: 'start'});
    }

    /** The levels of a world: the pictures already made, the next one to make, the others still closed. */
    function showWorld(w) {
        if (worldsPage) worldsPage.close();
        screen = 'world';
        stopTimer();
        G = T = null;
        const v = K.view(), first = w * PER, open = Math.min(LEVELS, v.maxLevel + 1), saved = loadSaved();
        const cells = [];
        for (let n = first + 1; n <= first + PER; n++) {
            const done = n <= v.maxLevel, locked = n > open, st = done ? +v.stars[n - 1] || 1 : 0, grid = E.gridOf(E.countFor((n - 1) / (LEVELS - 1)));
            cells.push(h('button.lv' + (done ? '.done' : '') + (n === open ? '.now' : ''), {
                    type: 'button', disabled: locked, 'aria-label': `${t('level_word')} ${n - first}`, onclick: async () => {
                        if (saved && !await confirmBox(t('confirm_new'), t('confirm_new_text'), t('start'))) return;
                        playLevel(n);
                    }
                },
                locked ? h('span.lv-lock', icon('lock')) : levelThumb(n, 96, 128),
                h('b', String(n - first)), h('small', t('pieces_n', {n: grid.cols * grid.rows})),
                done ? h('span.lv-st', [1, 2, 3].map(i => h('i' + (i <= st ? '.on' : '')))) : null));
        }
        const done = Math.max(0, Math.min(PER, v.maxLevel - first));
        app.replaceChildren(h('div.world-page', {style: `--w:${WORLDS[w].color}`},
            h('header.game-bar', h('button.icon-btn', {type: 'button', title: t('leave'), 'aria-label': t('leave'), onclick: leaveWorld}, icon('back')),
                h('div.title', h('img', {src: 'icons/favicon.svg', alt: ''}), h('strong', worldName(w))), K.hud()),
            h('p.world-sub', t('world_progress', {n: done, of: PER, stars: starsOf(v, first, first + PER), max: PER * 3})),
            h('div.bar', h('i', {style: `width:${Math.round(done * 100 / PER)}%`})),
            h('div.lvs', cells)));
        document.title = `${worldName(w)} · ${NAME}`;
        scrollTo(0, 0);
        const now = app.querySelector('.lv.now');
        if (now) requestAnimationFrame(() => now.scrollIntoView({block: 'center'}));
    }

    /** The home of the installed game (../gamekit/app.js): what is of Jigsaw in it. */
    function appHome() {
        return K.app.home({
            name: () => NAME,
            art: h('div.art-pictures', [2, 0, 4].map(w => worldThumb(w, 128, 128))),
            saved: () => {
                const g = loadSaved();
                return g && {title: gameLabel(g), sub: fmtTime(g.elapsed), thumb: thumbOf(g.world, g.seed, g.diff, g.scene, 60, Math.round(60 * g.rows / g.cols)), open: () => resume(g), discard: discardGame};
            },
            play: () => [['piece', t('free_title'), t('free_short'), () => {
                const free = freeGame(loadSaved(), () => m.close()), m = modal(h('div', free));
                showChosen(m.box);
            }]],
            howto: showHowto, rules: showRules, news: showReleases, version: 'v' + VERSION, donate: showDonate,
            theme: {
                get: () => store.get('theme', 'auto'), set: k => {
                    store.set('theme', k);
                    applyTheme();
                }
            },
            language: {name: () => I.LANGS[I.getLang()], open: showLanguages},
            settings: () => [['gear', t('settings'), null, showSettings]],
        });
    }

    /** How to play, in a sheet of the installed game (on the site it is on the home). */
    function showHowto() {
        const m = modal([h('h3', t('howto_title')), h('div.howto', h('ol', [1, 2, 3, 4].map(n => h('li', h('span.n', String(n)), h('div', h('strong', t('howto' + n + '_t')), h('p', t('howto' + n))))))),
            h('button.btn.btn-soft.btn-block', {
                type: 'button', onclick: () => {
                    m.close();
                    showRules();
                }
            }, icon('book'), t('rules_title'))]);
    }

    /** A new game takes the place of the one left half-way: it asks first, wherever it is started from. False: keep that one. */
    async function dropAsking() {
        const saved = loadSaved();
        if (saved && !await confirmBox(t('confirm_new'), t('confirm_new_text'), t('start'))) return false;
        dropSaved(saved);
        return true;
    }

    /** The choices of a free game and the button that starts it; before: what to do first (closing the sheet they are in). */
    function freeGame(saved, before) {
        const free = Object.assign({world: -1, size: 20, turn: 1}, store.get('free', {}));
        const keep = () => store.set('free', free);
        const seg = (label, options, get, set, cls) => {
            const el = h('div.seg' + (cls || ''), {role: 'radiogroup', 'aria-label': label}, options.map(([value, text]) => h('button' + (value === get() ? '.sel' : ''), {
                type: 'button', role: 'radio', 'aria-checked': String(value === get()), onclick: e => {
                    set(value);
                    keep();
                    el.querySelectorAll('button').forEach(b => {
                        b.classList.toggle('sel', b === e.currentTarget);
                        b.setAttribute('aria-checked', String(b === e.currentTarget));
                    });
                }
            }, text)));
            return el;
        };
        const themes = h('div.themes', {role: 'radiogroup', 'aria-label': t('theme_pick')}, [-1].concat(WORLDS.map((_, w) => w)).map(w => h('button.theme' + (w === free.world ? '.sel' : ''), {
            type: 'button', role: 'radio', 'aria-checked': String(w === free.world), style: w < 0 ? null : `--w:${WORLDS[w].color}`, onclick: e => {
                free.world = w;
                keep();
                themes.querySelectorAll('button').forEach(b => {
                    b.classList.toggle('sel', b === e.currentTarget);
                    b.setAttribute('aria-checked', String(b === e.currentTarget));
                });
            }
        }, w < 0 ? h('span.theme-any', icon('shuffle')) : worldThumb(w, 96, 72), h('span', w < 0 ? t('theme_any') : worldName(w)))));
        return [h('h2', t('free_title')), h('p.panel-sub', t('free_sub')),
            h('h3', t('theme_pick')), themes,
            h('h3', t('size')), seg(t('size'), E.SIZES.map(n => {
                const g = E.gridOf(n);
                return [n, String(g.cols * g.rows)];
            }), () => free.size, v => {
                free.size = v;
            }, '.seg-sizes'),
            h('h3', t('turning')), seg(t('turning'), [[0, t('turn_0')], [1, t('turn_1')], [2, t('turn_2')]], () => free.turn, v => {
                free.turn = v;
            }),
            h('button.btn.btn-primary.btn-block.play', {
                type: 'button', onclick: async () => {
                    if (!await dropAsking()) return;
                    if (before) before();
                    startFree();
                }
            }, icon('play'), saved ? t('new_game') : t('play'))];
    }

    /** The chosen theme is in sight, wherever it is in the strip. */
    function showChosen(el) {
        const themes = el.querySelector('.themes'), chosen = themes && themes.querySelector('.sel');
        if (chosen) themes.scrollLeft = chosen.offsetLeft - themes.offsetLeft - (themes.clientWidth - chosen.offsetWidth) / 2;
    }

    function showHome() {
        screen = 'home';
        stopTimer();
        G = T = null; // what was being played is saved (or thrown away) by now: closing the page must not save it again
        drag = two = null;
        ptrs.clear();
        K.restore(null); // a game left half-way is kept with its session, and comes back with it
        document.title = 'Jigsaw – Saverio Morelli';
        if (K.app.on) return app.replaceChildren(appHome());
        const saved = loadSaved(), stats = store.get('stats', {solved: 0});
        const worldsBox = h('div#worlds-box', worldsGrid());
        app.replaceChildren(h('div.home',
            h('div.topbar', themeTabs(), langButton(), h('button.icon-btn.theme-cycle', {type: 'button', title: t('theme'), 'aria-label': t('theme'), onclick: cycleTheme}, icon('moon'))),
            h('section.hero', h('img.logo', {src: 'icons/favicon.svg', alt: ''}), h('h1', NAME), h('p', t('subtitle')),
                stats.solved ? h('div.total', icon('piece'), t('total_solved', {n: stats.solved})) : null),
            saved ? h('div.resume-wrap', h('button.resume-card', {type: 'button', onclick: () => resume(saved)},
                    thumbOf(saved.world, saved.seed, saved.diff, saved.scene, 60, Math.round(60 * saved.rows / saved.cols)),
                    h('div', h('strong', t('continue_game')), h('span', `${gameLabel(saved)} · ${fmtTime(saved.elapsed)}`))),
                h('button.resume-discard', {type: 'button', title: t('discard_title'), 'aria-label': t('discard_title'), onclick: discardGame}, icon('close'))) : null,
            K.panel(),
            h('section.panel#worlds', h('h2', t('worlds')), h('p.panel-sub', t(worldsNote())), worldsBox),
            h('div.home-grid',
                h('section.panel',
                    freeGame(saved)),
                h('section.panel.howto', h('h2', t('howto_title')),
                    h('ol', [1, 2, 3, 4].map(n => h('li', h('span.n', String(n)), h('div', h('strong', t('howto' + n + '_t')), h('p', t('howto' + n)))))),
                    h('div.links', h('button.btn.btn-soft', {type: 'button', onclick: showRules}, icon('book'), t('rules_title'))))),
            h('footer.footer',
                // Same credit block as the other games
                h('div.credit-block',
                    h('a.sm-credit', {href: 'https://www.saveriomorelli.com/', target: '_blank', rel: 'noopener'}, h('span', t('credit_by')), ' Saverio Morelli'),
                    h('span.credit-ai', {html: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.2 6.6 6.8 2.4-6.8 2.4L12 20.5l-2.2-6.6L3 11.5l6.8-2.4z"/></svg>'}, h('span', t('credit_ai')))),
                h('div.footer-actions',
                    h('a.version-btn.privacy-link', {href: 'privacy.html'}, 'Privacy'),
                    h('button.donate-btn', {type: 'button', onclick: showDonate, title: t('donate_title')}, icon('heart'), h('span', t('donate'))),
                    h('button.version-btn', {type: 'button', onclick: showReleases}, `${t('version')} ${VERSION}`)))));
        showChosen(app);
    }

    /** The account or the progress changed: the worlds of the home are drawn again. */
    function refreshWorlds() {
        const box = document.getElementById('worlds-box');
        if (screen !== 'home' || !box) return;
        box.replaceChildren(worldsGrid());
        const sub = box.parentElement.querySelector('.panel-sub');
        if (sub) sub.textContent = t(worldsNote());
    }

    /** Back from a world to where it was opened from. */
    function leaveWorld() {
        showHome();
        if (K.app.on) showWorlds();
    }

    function langButton() {
        return h('button.lang-pill', {type: 'button', onclick: showLanguages}, icon('globe'), I.getLang().toUpperCase());
    }

    function showLanguages() {
        const m = modal([h('h3', t('language')), h('div.menu-list.lang-list', Object.entries(I.LANGS).map(([k, label]) =>
            h('button', {
                type: 'button', onclick: () => {
                    I.setLang(k);
                    m.close();
                    if (screen === 'game') {
                        document.querySelector('.game-bar .badge').textContent = gameLabel(G);
                        paintTools();
                    } else showHome();
                }
            }, h('span', label), k === I.getLang() ? icon('tick') : null)))]);
    }

    function themeTabs() {
        const th = store.get('theme', 'auto');
        return h('div.seg.theme-tabs', {role: 'radiogroup', 'aria-label': t('theme')}, ['auto', 'light', 'dark'].map(k => h('button' + (k === th ? '.sel' : ''), {
            type: 'button', role: 'radio', 'aria-checked': String(k === th), 'data-mode': k, onclick: () => {
                store.set('theme', k);
                applyTheme();
            }
        }, k === 'auto' ? 'Auto' : t('theme_' + k))));
    }

    function cycleTheme() {
        const next = {auto: 'light', light: 'dark', dark: 'auto'}[store.get('theme', 'auto')];
        store.set('theme', next);
        applyTheme();
        toast(t('theme') + ': ' + t('theme_' + next));
    }

    function showRules() {
        const m = modal([h('h3', t('rules_title')), h('div.rules', t('rules').map(([a, b]) => [h('h4', a), h('p', b)])),
            h('div.actions', h('button.btn.btn-primary', {type: 'button', onclick: () => m.close()}, t('got_it')))]);
    }

    function showReleases() {
        const L = I.getLang();
        modal([h('h3', t('release_notes')), h('div.release', (window.JigsawReleases || []).map(r => [h('h4', `${r.version} · ${new Date(r.date).toLocaleDateString(L, {year: 'numeric', month: 'short', day: 'numeric'})}`),
            h('ul', (r.notes[L] || r.notes.en).map(n => h('li', n)))]))]);
    }

    function showDonate() {
        const reason = (ic, key) => h('div.donate-reason', h('div.donate-reason-icon', icon(ic)), h('div', h('strong', t(`donate_reason_${key}_title`)), h('p', t(`donate_reason_${key}_desc`))));
        modal([h('div.donate-modal-icon', icon('heart')), h('h3', t('donate_modal_title')), h('p.muted', t('donate_modal_intro')),
            h('div.donate-reasons', reason('check', 'ads'), reason('magic', 'oss'), reason('globe', 'server')),
            h('div.actions', h('a.btn.btn-primary.btn-block.donate-cta-btn', {href: 'https://www.saveriomorelli.com/donate/', target: '_blank', rel: 'noopener'}, icon('heart'), h('span', t('donate_cta'))))]);
    }

    // ---------- game screen ----------
    function renderGame() {
        const stage = h('div.stage#stage', {onpointerdown: down, onpointermove: moved, onpointerup: up, onpointercancel: up, oncontextmenu: e => e.preventDefault()},
            h('div.layer#layer'), h('button.knob#knob', {type: 'button', hidden: true, title: t('knob'), 'aria-label': t('knob')}, icon('turn')));
        stage.addEventListener('wheel', wheel, {passive: false});
        app.replaceChildren(h('div.game.jig',
            h('header.game-bar',
                h('button.icon-btn', {type: 'button', title: t('leave'), 'aria-label': t('leave'), onclick: leave}, icon('back')),
                h('div.title', h('img', {src: 'icons/favicon.svg', alt: ''}), h('strong', NAME), h('span.badge', gameLabel(G))),
                K.hud(),
                settings.timer || G.limit ? h('b.time#time', fmtTime(G.limit ? G.limit - G.elapsed : G.elapsed)) : null,
                h('button.icon-btn#pause-btn', {type: 'button', title: t('pause'), 'aria-label': t('pause'), onclick: () => setPaused(!G.paused)}, icon('pause')),
                h('button.icon-btn', {type: 'button', title: t('settings'), 'aria-label': t('settings'), onclick: showMenu}, icon('more'))),
            stage,
            h('nav.tools#tools', {'aria-label': t('tools')})));
        document.title = `${gameLabel(G)} · ${NAME}`;
    }

    function showMenu() {
        const item = (ic, label, fn) => h('button', {
            type: 'button', onclick: () => {
                m.close();
                fn();
            }
        }, icon(ic), label);
        const m = modal([h('h3', NAME), h('div.menu-list',
            item('plus', t('new_game'), async () => {
                if (!await confirmBox(t('confirm_new'), t('confirm_new_text'), t('start'))) return;
                const classic = G.kit.classic;
                dropSaved(G);
                if (classic) startFree(); else showHome();
            }),
            G.limit ? null : item('shuffle', t('reshuffle'), async () => {
                if (await confirmBox(t('reshuffle'), t('reshuffle_text'), t('reshuffle_btn'))) reshuffle();
            }),
            h('hr'),
            item('gear', t('settings'), showSettings),
            item('book', t('rules_title'), showRules),
            window.ILLEROM_APP === 'apple' ? null : item('heart', t('donate'), showDonate), // Apple allows no donations in the apps
            item('home', t('leave'), leave))]);
    }

    function showSettings() {
        const row = (key, label, note, change) => {
            const sw = h('span.switch' + (settings[key] ? '.on' : ''));
            const flip = e => {
                settings[key] = !settings[key];
                saveSettings();
                sw.classList.toggle('on', settings[key]);
                e.currentTarget.setAttribute('aria-checked', String(settings[key]));
                if (change) change();
            };
            return h('div.setting', {
                role: 'switch', tabindex: 0, 'aria-checked': String(settings[key]), onclick: flip, onkeydown: e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        flip(e);
                    }
                }
            }, h('span', label, note ? h('small', note) : null), sw);
        };
        const th = store.get('theme', 'auto');
        const seg = h('div.seg', ['auto', 'light', 'dark'].map(k => h('button' + (k === th ? '.sel' : ''), {
            type: 'button', onclick: e => {
                store.set('theme', k);
                applyTheme();
                seg.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b === e.currentTarget));
            }
        }, t('theme_' + k))));
        const inGame = () => screen === 'game' && G && T;
        modal([h('h3', t('settings')),
            row('lock', t('set_lock'), t('set_lock_note'), () => {
                if (!inGame()) return;
                G.lock = settings.lock;
                if (T.sel) select({i: T.sel.i, set: setOf(T.sel.i)});
                save();
                paintTools();
            }),
            row('timer', t('set_timer'), null, () => {
                if (!inGame()) return;
                const bar = document.querySelector('.game-bar'), old = document.getElementById('time');
                if (old && !G.limit) old.remove();
                if (!old && settings.timer) bar.insertBefore(h('b.time#time', fmtTime(G.elapsed)), document.getElementById('pause-btn'));
            }),
            'vibrate' in navigator ? row('vibrate', t('set_vibrate')) : null,
            screen !== 'game' && K.app.on ? null : h('div.setting', {style: 'display:block'}, h('div', {style: 'margin-bottom:8px'}, t('theme')), seg), // in the profile of the installed game they are already there
            screen !== 'game' && K.app.on ? null : h('div.setting', {onclick: showLanguages}, h('span', t('language')), h('span', {style: 'color:var(--muted)'}, I.LANGS[I.getLang()]))]);
    }

    // Android back key (if the game is ever wrapped in an app): true means the page used it
    window.onAndroidBack = function () {
        if (K.back()) return true;
        const open = document.querySelectorAll('.modal');
        if (open.length) {
            open[open.length - 1].dispatchEvent(new MouseEvent('click'));
            return true;
        }
        if (screen === 'game') return leave(), true;
        if (screen === 'world') return leaveWorld(), true;
        return K.app.back();
    };

    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
    window.addEventListener('beforeunload', save);
    window.addEventListener('pagehide', save);
    applyTheme();
    showHome();
    K.start({
        lang: I.getLang,
        training: false, // the home has its own free game: theme, pieces, turning
        play: async kit => {
            if (!await dropAsking()) return K.restore(null);
            // "Play again" after a free game: another one with the same choices
            if (kit.mode === 'training') return startFree();
            startGame(kit);
        },
        home: showHome,
        onChange: refreshWorlds,
        levels: showWorlds, // the Levels of the kit are the worlds here
        levelsName: () => t('worlds'),
        survivalText: () => t('survival_text'),
    }).then(() => {
        asked = true;
        refreshWorlds();
    });
})();

// Lets the game open without a connection (see sw.js)
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {
}));
