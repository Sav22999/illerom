/*
 * Jigsaw — what the widget of the home screen shows (../widgets/README.md): the table of the game in progress, seen from
 * above where the picture is being built, otherwise the picture of today's challenge. The app runs this in the page of the
 * game each time it is left: it only reads what the game keeps on the device.
 */
const E = window.JigsawEngine, Art = window.JigsawArt, K = window.GameKit, C = window.GAMEKIT, S = E.S;
const t = window.JigsawI18n.t, kt = K.ui.t;

// What the game has no words for. The rest comes from its translations and from the ones of the kit
const TEXTS = {
    en: {todo: 'To do', done: 'Done', doing: 'In progress', today: 'Today’s puzzle', fresh: 'A new puzzle', solved: 'Done for today', next: 'Next: {t}', loose: '{n} loose pieces', loose_one: '{n} loose piece', days: 'days in a row', days_one: 'day in a row'},
    it: {todo: 'Da fare', done: 'Fatta', doing: 'In corso', today: 'Il puzzle di oggi', fresh: 'Un nuovo puzzle', solved: 'Fatta per oggi', next: 'Prossima: {t}', loose: '{n} pezzi ancora sciolti', loose_one: '{n} pezzo ancora sciolto', days: 'giorni di fila', days_one: 'giorno di fila'},
    es: {todo: 'Pendiente', done: 'Hecho', doing: 'En curso', today: 'El puzle de hoy', fresh: 'Un nuevo puzle', solved: 'Hecho por hoy', next: 'Próximo: {t}', loose: '{n} piezas sueltas', loose_one: '{n} pieza suelta', days: 'días seguidos', days_one: 'día seguido'},
    fr: {todo: 'À faire', done: 'Fait', doing: 'En cours', today: 'Le puzzle du jour', fresh: 'Un nouveau puzzle', solved: 'Fait pour aujourd’hui', next: 'Prochain : {t}', loose: '{n} pièces à placer', loose_one: '{n} pièce à placer', days: 'jours d’affilée', days_one: 'jour d’affilée'},
    de: {todo: 'Offen', done: 'Geschafft', doing: 'Läuft', today: 'Das Puzzle von heute', fresh: 'Ein neues Puzzle', solved: 'Für heute geschafft', next: 'Nächste: {t}', loose: '{n} lose Teile', loose_one: '{n} loses Teil', days: 'Tage in Folge', days_one: 'Tag in Folge'},
};
const lang = () => window.JigsawI18n.getLang();
/** A text of the table, in the form that goes with the number n. */
const w = (key, v = {}) => {
    const T = TEXTS[lang()] || TEXTS.en;
    return (T[key + '_' + new Intl.PluralRules(lang()).select(v.n ?? 0)] || T[key]).replace(/\{(\w)\}/g, (_, k) => v[k]);
};

const read = (key, none) => {
    try {
        return JSON.parse(localStorage.getItem('jigsaw.' + key)) ?? none;
    } catch (e) {
        return none;
    }
};
const time = s => {
    const hh = Math.floor(s / 3600), mm = Math.floor(s / 60) % 60, ss = String(Math.floor(s) % 60).padStart(2, '0');
    return hh ? `${hh}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
};

// ---------------------------------------------------------------- the daily challenge
const DAY = 864e5;
/** The day n days after `day`. A day of the challenge begins at midnight UTC, everywhere (gamekit/kit.js). */
const later = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
const tierOf = day => C.rules.dailyTiers[(new Date(day).getUTCDay() + 6) % 7];

/** How the challenge stands on any day: {done, streak, week}. The days won are in the games kept here and in the account. */
function challenge() {
    const won = new Set(K.ui.store.get('log', []).filter(g => g.mode === 'daily' && g.outcome === 'win').map(g => g.day));
    const account = K.signedIn() && K.ui.store.get('profile', null);
    let known = K.signedIn() ? '9' : ''; // the first day of which everything is known
    if (account) {
        const {day, done, streak} = account.daily, last = done ? day : later(day, -1);
        for (let i = 0; i < streak; i++) won.add(later(last, -i));
        known = later(last, -streak); // the days before the streak are only on the server: a week with those is not drawn
    }
    return day => {
        const done = won.has(day);
        let streak = 0;
        while (won.has(later(day, -streak - !done))) streak++;
        return {done, streak, week: later(day, -6) >= known ? [6, 5, 4, 3, 2, 1, 0].map(n => +won.has(later(day, -n))) : null};
    };
}

/** The picture of the challenge of a day and its pieces, as describe() of game.js makes them. */
function puzzleOf(day) {
    const seed = K.hash('jigsaw:daily:' + day), diff = (tierOf(day) + 0.5) / 7, grid = E.gridOf(E.countFor(diff));
    return {seed, diff, world: (seed >>> 5) % Art.WORLDS.length, pieces: grid.cols * grid.rows};
}
const worldName = i => t('world_' + Art.WORLDS[i].id);

// ---------------------------------------------------------------- the pictures
const SIZE = 440;
// The colours of style.css
const LIGHT = {table: '#DDEAE4', dot: '#C4D8CF', hole: '#C4D8CF', shades: ['#059669', '#10B981', '#34D399'], blank: '#FFFFFF'};
const DARK = {table: '#101B17', dot: '#1D2E27', hole: '#1D2E27', shades: ['#065F46', '#047857', '#0B8F68'], blank: '#CFF5E5'};

/** The same drawing for a light and for a dark screen, on the table of the game, with round corners. */
async function picture(draw) {
    const one = P => {
        const cv = document.createElement('canvas'), c = cv.getContext('2d', {willReadFrequently: true});
        cv.width = cv.height = SIZE;
        c.roundRect(0, 0, SIZE, SIZE, 40);
        c.clip();
        c.lineJoin = 'round';
        c.fillStyle = P.table;
        c.fillRect(0, 0, SIZE, SIZE);
        c.fillStyle = P.dot;
        for (let x = 20; x < SIZE; x += 40) for (let y = 20; y < SIZE; y += 40) c.fillRect(x - 2, y - 2, 4, 4);
        draw(c, P);
        return png(cv);
    };
    return {light: await one(LIGHT), dark: await one(DARK)};
}

/**
 * A PNG of few colours, a fraction of the size of the one the browser writes: the shades of the edges become the nearest of
 * the colours used most, more and more of them until the file is small enough for a widget. The plain areas keep their own.
 */
async function png(cv) {
    if (!window.CompressionStream) return cv.toDataURL('image/png');
    const px = new Uint32Array(cv.getContext('2d').getImageData(0, 0, SIZE, SIZE).data.buffer), count = new Map();
    for (const p of px) count.set(p, (count.get(p) || 0) + 1);
    const all = [...count.keys()].sort((a, b) => count.get(b) - count.get(a)).map(p => ({p, c: [p & 255, p >>> 8 & 255, p >>> 16 & 255, p >>> 24]}));
    const far = (a, b) => a.reduce((d, x, i) => d + (x - b[i]) ** 2, 0);
    let pal, data;
    for (let near = 12; near < 90; near *= 1.25) {
        const at = new Map();
        pal = [];
        for (const o of all) {
            let best = 0, d = Infinity;
            pal.forEach((q, j) => {
                const x = far(q.c, o.c);
                if (x < d) [best, d] = [j, x];
            });
            if (d > (count.get(o.p) > 400 ? near * near / 16 : near * near) && pal.length < 256) best = pal.push(o) - 1;
            at.set(o.p, best);
        }
        const raw = new Uint8Array((SIZE + 1) * SIZE); // each row begins with a 0: no filter
        px.forEach((p, i) => raw[i + Math.floor(i / SIZE) + 1] = at.get(p));
        data = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
        if (data.length < 28000) break;
    }
    const u32 = n => [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255];
    const chunk = (name, bytes) => {
        const body = [...name].map(x => x.charCodeAt(0)).concat(...bytes);
        let crc = -1;
        for (const b of body) {
            crc ^= b;
            for (let i = 0; i < 8; i++) crc = crc >>> 1 ^ (crc & 1 && 0xEDB88320);
        }
        return [...u32(body.length - 4), ...body, ...u32(~crc)];
    };
    const file = [137, 80, 78, 71, 13, 10, 26, 10, ...chunk('IHDR', [...u32(SIZE), ...u32(SIZE), 8, 3, 0, 0, 0]), ...chunk('PLTE', pal.flatMap(q => q.c.slice(0, 3))),
        ...chunk('tRNS', pal.map(q => q.c[3])), ...chunk('IDAT', [...data]), ...chunk('IEND', [])];
    return 'data:image/png;base64,' + btoa(file.map(b => String.fromCharCode(b)).join(''));
}

/** One piece at its place on the table: cut out of the picture (a canvas whose cells are `cell` pixels), or of one colour. */
function piece(c, cut, p, from, cell) {
    const path = new Path2D(E.outline(cut, p.c, p.r));
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.a);
    c.save();
    c.clip(path);
    if (typeof from === 'string') {
        c.fillStyle = from;
        c.fill(path);
    } else c.drawImage(from, -(p.c + 0.5) * S, -(p.r + 0.5) * S, from.width * S / cell, from.height * S / cell);
    c.lineWidth = 5; // the light edge inside and the dark line outside, as in game.js
    c.strokeStyle = 'rgba(255,255,255,.26)';
    c.stroke(path);
    c.restore();
    c.lineWidth = 2.5;
    c.strokeStyle = 'rgba(20,24,30,.55)';
    c.stroke(path);
    c.restore();
}

/** The groups of pieces that have been joined, right or wrong (which ones are wrong is not said), the largest first. */
function joined(P) {
    const of = P.map((_, i) => i);
    P.forEach((p, i) => {
        for (let j = 0; j < i; j++) if (of[i] !== of[j] && E.touches(p, P[j])) {
            const old = of[i], now = of[j];
            of.forEach((g, k) => g === old && (of[k] = now));
        }
    });
    const groups = new Map();
    of.forEach((g, i) => groups.set(g, [...groups.get(g) || [], i]));
    return [...groups.values()].sort((a, b) => b.length - a.length);
}

/** The table as it was left, from as near as what has been built allows. */
function table(G, P, cut, groups) {
    let x, y, side;
    if (groups[0].length > 1) {
        const b = E.bounds(P, groups[0]);
        [x, y, side] = [b.x + b.w / 2, b.y + b.h / 2, Math.max(4.6 * S, b.w + 0.7 * S, b.h + 0.7 * S)];
    } else { // nothing yet: the part of the table with the most pieces
        const b = E.bounds(P, P.map((_, i) => i));
        side = Math.min(5.6 * S, Math.max(b.w, b.h));
        const within = (v, from, long) => long <= side ? from + long / 2 : Math.max(from + side / 2, Math.min(from + long - side / 2, v));
        const near = q => P.filter(p => Math.abs(p.x - q.x) < side / 2 - S * 0.4 && Math.abs(p.y - q.y) < side / 2 - S * 0.4).length;
        ({x, y} = P.map(p => ({x: within(p.x, b.x, b.w), y: within(p.y, b.y, b.h)})).reduce((a, q) => near(q) > near(a) ? q : a));
    }
    const cell = Math.ceil(SIZE / side * S), pic = Art.picture(G.cols * cell, G.rows * cell, G.world, G.seed, G.diff, G.scene);
    return picture(c => {
        c.scale(SIZE / side, SIZE / side);
        c.translate(side / 2 - x, side / 2 - y);
        [...P].sort((a, b) => a.z - b.z).filter(p => Math.abs(p.x - x) < side / 2 + S && Math.abs(p.y - y) < side / 2 + S).forEach(p => piece(c, cut, p, pic, cell));
    });
}

const N = 4; // the pieces along a side of the pictures below: large enough to be seen in a widget

/**
 * A square puzzle: the picture of a challenge (null: one that is not known yet), whole or with a hole and its piece still to
 * be put in.
 */
function square(puzzle, whole) {
    const cell = Math.ceil(SIZE / N), cut = E.cut(N, N, Art.rng(puzzle ? puzzle.seed : 7)), P = E.pieces(cut);
    const pic = puzzle && Art.picture(N * cell, N * cell, puzzle.world, puzzle.seed, puzzle.diff, null);
    return picture((c, colors) => {
        c.scale(SIZE / N / S, SIZE / N / S);
        c.translate(N * S / 2, N * S / 2);
        const out = whole ? [] : [6, 10, 11];
        P.forEach((p, i) => {
            if (!out.includes(i)) piece(c, cut, p, pic || colors.shades[(p.c * 2 + p.r * 5 + p.c * p.r) % 3], cell);
        });
        if (!whole) piece(c, cut, {...P[10], x: P[10].x + 34, y: P[10].y - 22, a: 0.42}, pic || colors.blank, cell);
    });
}

// ---------------------------------------------------------------- the widget
export default async function () {
    const now = new Date(), today = now.toISOString().slice(0, 10), on = challenge(), first = on(today);
    const saved = read('game', null), G = saved?.kit && saved.cols && saved.pieces?.length === saved.cols * saved.rows && !saved.done ? saved : null;
    const kit = G?.kit, v = K.view(), stats = read('stats', {}), free = {world: -1, size: 20, ...read('free', {})};

    const pictures = {};
    let game;
    if (G) {
        const cut = E.cut(G.cols, G.rows, Art.rng(G.seed)), P = E.pieces(cut);
        G.pieces.forEach((s, i) => Object.assign(P[i], {x: s[0], y: s[1], a: s[2], z: s[3]}));
        const groups = joined(P), loose = groups.filter(g => g.length === 1).length;
        pictures.game = await table(G, P, cut, groups);
        // How much has been put together: 100% would mean done, and with every piece joined some may still be in the wrong place
        const percent = Math.min(99, Math.floor((P.length - groups.length) * 100 / (P.length - 1)));
        const name = kit.classic ? t('pieces_n', {n: P.length}) : kit.mode === 'level' ? `${worldName(G.world)} · ${(kit.level - 1) % Art.PER_WORLD + 1}`
            : kit.mode === 'survival' ? `${t('round')} ${(kit.round || 0) + 1}` : kit.mode === 'daily' ? t('daily') : K.tierName(kit.tier);
        game = {
            title: t('continue_game'), note: read('settings', {}).timer === false && !G.limit ? name : `${name} · ${time(G.limit ? Math.max(0, G.limit - G.elapsed) : G.elapsed)}`,
            big: {value: percent + '%', text: loose ? w('loose', {n: loose}) : t('pieces_n', {n: P.length})}, progress: percent / 100, picture: 'game',
        };
    } else {
        pictures.next = await square(null, false);
        if (first.done) pictures.solved = await square(puzzleOf(today), true);
        else pictures.today = await square(puzzleOf(today), false);
    }

    const more = [];
    if (K.signedIn()) {
        const n = v.maxLevel + 1;
        if (n <= C.rules.levels) more.push({title: `${worldName(Math.floor((n - 1) / Art.PER_WORLD) % Art.WORLDS.length)} · ${(n - 1) % Art.PER_WORLD + 1}`, sub: K.tierName(K.levelTier(n)), label: kt('play'), tone: '', go: ''});
    } else if (!G) {
        const g = E.gridOf(free.size);
        more.push({title: t('free_title'), sub: `${free.world < 0 ? t('theme_any') : worldName(free.world)} · ${t('pieces_n', {n: g.cols * g.rows})}`, label: kt('play'), tone: '', go: ''});
    }
    if (stats.solved) {
        const title = t('total_solved', {n: ''}).trim();
        more.push({title: title[0].toUpperCase() + title.slice(1), sub: t('pieces_n', {n: stats.pieces.toLocaleString(lang())}), label: stats.solved.toLocaleString(lang()), tone: '', go: ''});
    }

    const frames = [];
    for (let n = 0; n <= 7; n++) {
        const day = later(today, n), s = n ? on(day) : first, begins = new Date(later(day, 1)), puzzle = puzzleOf(day);
        const doing = kit?.mode === 'daily' && kit.day === day;
        const f = G ? {...game} : {title: w(s.done ? 'solved' : n ? 'fresh' : 'today'), picture: s.done ? 'solved' : n ? 'next' : 'today'};
        if (!G && s.streak) {
            f.big = {value: String(s.streak), text: w('days', {n: s.streak}), tone: s.done ? 'ok' : 'warn'};
            if (s.week) f.week = s.week;
        }
        f.items = [{
            title: t('daily'),
            sub: s.done ? w('next', {t: begins.toLocaleTimeString(lang(), {hour: 'numeric', minute: '2-digit'})}) : `${worldName(puzzle.world)} · ${t('pieces_n', {n: puzzle.pieces})}`,
            label: w(s.done ? 'done' : doing ? 'doing' : 'todo'), tone: s.done ? 'ok' : s.streak ? 'warn' : '', go: '',
        }, ...more];
        const same = frames.length && JSON.stringify({...frames.at(-1), from: 0}) === JSON.stringify({from: 0, ...f});
        if (!same) frames.push({from: (n ? new Date(day) : now).toISOString().slice(0, 19) + 'Z', ...f});
    }
    return {frames, pictures};
}
