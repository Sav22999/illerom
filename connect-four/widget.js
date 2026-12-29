/*
 * Connect Four — what the widget of the apps says (the contract: ../widgets/README.md). The app runs it in the page of the
 * game each time it is left; it only reads, nothing is written and nothing is asked to the server.
 *
 * A game on the board: its grid, with the disc of who is to move above it. Otherwise the daily challenge: today its first
 * discs (the same for everyone), then what is next to do.
 */
const K = window.GameKit, kt = K.ui.t; // the words of the kit, in the language of the game
const HOUR = 36e5, DAY = 24 * HOUR;
/** A game lives only in the page, and a phone closes an app left behind: after a while the widget no longer promises it. */
const KEPT = 2 * HOUR, KEPT_ONLINE = 10 * 60e3;

const W = {
    en: {todo: 'To do', done: 'Done', until: 'until {t}', next: 'Next one at {t}', cpu: 'Computer’s turn', foe: 'Opponent’s turn', won: 'Games won'},
    it: {todo: 'Da fare', done: 'Fatta', until: 'fino alle {t}', next: 'Prossima: {t}', cpu: 'Turno del computer', foe: 'Turno dell’avversario', won: 'Partite vinte'},
    es: {todo: 'Por hacer', done: 'Hecho', until: 'hora límite: {t}', next: 'Próximo: {t}', cpu: 'Turno del ordenador', foe: 'Turno del rival', won: 'Partidas ganadas'},
    fr: {todo: 'À faire', done: 'Fait', until: 'jusqu’à {t}', next: 'Prochain : {t}', cpu: 'Tour de l’ordinateur', foe: 'Tour de l’adversaire', won: 'Parties gagnées'},
    de: {todo: 'Offen', done: 'Geschafft', until: 'bis {t} Uhr', next: 'Nächste: {t} Uhr', cpu: 'Computer ist am Zug', foe: 'Gegner ist am Zug', won: 'Gewonnene Spiele'},
    pt: {todo: 'A fazer', done: 'Feito', until: 'até {t}', next: 'Próximo: {t}', cpu: 'Vez do computador', foe: 'Vez do adversário', won: 'Partidas vencidas'},
    zh: {todo: '待完成', done: '已完成', until: '{t} 截止', next: '下一个：{t}', cpu: '轮到电脑', foe: '轮到对手', won: '获胜局数'},
    ru: {todo: 'Не пройдена', done: 'Пройдена', until: 'до {t}', next: 'Следующая: {t}', cpu: 'Ход компьютера', foe: 'Ход соперника', won: 'Победы'},
    ar: {todo: 'لم يُنجز بعد', done: 'أُنجز', until: 'حتى {t}', next: 'التالي: {t}', cpu: 'دور الحاسوب', foe: 'دور الخصم', won: 'المباريات الفائزة'},
};
const tx = (k, v) => (W[currentLang] || W.en)[k].replace('{t}', v);

// ---------------------------------------------------------------- the days of the challenge (UTC, as in the kit)
const dayOf = ms => new Date(ms).toISOString().slice(0, 10);
const nextDay = ms => (Math.floor(ms / DAY) + 1) * DAY;
const iso = ms => new Date(ms).toISOString().slice(0, 19) + 'Z';

/** The hour of a moment, on the clock of the player. */
function clock(ms) {
    const here = navigator.language || '';
    return new Date(ms).toLocaleTimeString(here.startsWith(currentLang) ? here : currentLang, {hour: 'numeric', minute: '2-digit', numberingSystem: 'latn'});
}

/** The days in a row: the last one won and how many up to it. The account knows those sent to it, the log the others. */
function run() {
    const days = new Set(K.ui.store.get('log', []).filter(g => g.mode === 'daily' && g.outcome === 'win').map(g => g.day));
    const d = K.signedIn() ? (K.ui.store.get('profile', null) || {}).daily : null;
    if (d) for (let i = 0; i < d.streak; i++) days.add(dayOf(Date.parse(d.day) - (i + (d.done ? 0 : 1)) * DAY));
    const last = [...days].sort().pop() || '';
    let n = 0;
    while (last && days.has(dayOf(Date.parse(last) - n * DAY))) n++;
    return {last, n};
}

function daily(ms) {
    const day = dayOf(ms), tier = GAMEKIT.rules.dailyTiers[(new Date(ms).getUTCDay() + 6) % 7];
    const {last, n} = run();
    const done = last === day, streak = done || last === dayOf(ms - DAY) ? n : 0;
    // a run of days is lost at the end of the day: louder in the last hours
    const tone = done ? 'ok' : streak ? (nextDay(ms) - ms <= 4 * HOUR ? 'danger' : 'warn') : '';
    const {opening} = kitSetup({mode: 'daily', seed: K.hash('connect-four:daily:' + day), diff: (tier + 0.5) / 7});
    const board = ConnectFour.createBoard();
    opening.forEach((col, i) => ConnectFour.dropPiece(board, col, i % 2 + 1));
    return {day, tier, done, streak, tone, board, turnSlot: opening.length % 2 + 1};
}

// ---------------------------------------------------------------- the lines
const line = (title, sub, label) => ({title, sub, label: String(label), tone: '', go: ''});

/** The challenge of the day; title: how it is called, where it is not already the title of the widget. */
function dailyLine(d, ms, title) {
    const when = tx(d.done ? 'next' : 'until', clock(nextDay(ms))), tier = K.tierName(d.tier);
    return {...line(title || tier, title ? `${tier} · ${when}` : when, tx(d.done ? 'done' : 'todo')), tone: d.tone};
}

/** What there is to go on with: the levels (with an account), the record of Survival or how it is played, the games won or a first one to play. */
function others() {
    const v = K.view(), levels = GAMEKIT.rules.levels, out = [];
    if (K.signedIn() && v.maxLevel < levels) out.push(line(kt('level_n', {n: v.maxLevel + 1}), K.tierName(K.levelTier(v.maxLevel + 1)), `${v.maxLevel}/${levels}`));
    if (!v.wins) out.push(line(t('ai_title'), ['easy', 'medium', 'hard'].map(x => t('level_' + x)).join(' · '), ''));
    out.push(line(kt('mode_survival'), kt('survival_sub'), v.survivalBest ? kt('rounds_n', {n: v.survivalBest}) : ''));
    if (v.wins) out.push(line(tx('won'), '', v.wins));
    return out;
}

/** The game on the board, or null: not one that is over, nor one that waits for an opponent. */
function current() {
    const s = typeof session === 'undefined' ? null : session;
    return s && s.status === 'playing' ? s : null;
}

function gameFrame(s, ms) {
    const with_ = t('tab_' + s.mode); // never the name of who plays: a widget is seen by everybody
    const d = daily(ms), k = s.kit, isDaily = k && k.mode === 'daily' && k.day === d.day;
    const name = s.mode !== 'ai' ? with_ : k.mode === 'level' ? kt('levels_next', {n: k.level, tier: K.tierName(k.tier)}) : k.mode === 'daily' ? `${kt('mode_daily')} · ${K.tierName(k.tier)}`
        : k.mode === 'survival' ? gameLabel(s) : `${with_} · ${K.tierName(k.tier)}`;
    return {
        title: s.mode === 'local' ? with_ : s.turnSlot === s.mySlot ? t('your_turn') : tx(s.mode === 'ai' ? 'cpu' : 'foe'), note: '', tone: '', picture: 'board',
        items: [s.mode === 'local' ? line(t('moves_title'), '', s.moves.length) : line(name, `${t('moves_title')} · ${s.moves.length}`, ''), ...(isDaily ? [] : [dailyLine(d, ms, kt('mode_daily'))]), ...others()].slice(0, 4),
        go: '',
    };
}

function dailyFrame(ms, picture) {
    const d = daily(ms);
    return {title: kt('mode_daily'), note: d.streak ? kt('daily_streak', {n: d.streak}) : '', tone: d.tone, picture, items: [dailyLine(d, ms), ...others()].slice(0, 4), go: ''};
}

// ---------------------------------------------------------------- the pictures
const SIZE = 440;

function circle(g, x, y, r, fill) {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
}

/** A disc in the colours and the finish the player chose, with flat shades: the edge, the face and a light. */
function disc(g, x, y, r, player) {
    const p = PALETTES[customPrefs.palette] || PALETTES.fuchsia_gold, [, light, , edge] = p[`p${player}G`].match(/#\w{6}/g), look = customPrefs.discStyle;
    circle(g, x, y, r, look === 'flat' ? p['p' + player] : edge);
    g.strokeStyle = 'rgba(160, 130, 185, .55)'; // black discs in a dark hole and white ones on a light ground are among the colours to choose
    g.lineWidth = r * 0.08;
    g.stroke();
    if (look === 'flat') return;
    circle(g, x, y - r * 0.05, r * 0.88, p['p' + player]);
    if (look === 'glossy') {
        g.fillStyle = light;
        g.beginPath();
        g.ellipse(x - r * 0.22, y - r * 0.4, r * 0.48, r * 0.26, -0.44, 0, 7);
        g.fill();
        circle(g, x - r * 0.34, y - r * 0.46, r * 0.13, 'rgba(255, 255, 255, .8)');
    } else if (look === 'ring') {
        g.strokeStyle = light;
        g.lineWidth = r * 0.14;
        g.beginPath();
        g.arc(x, y - r * 0.05, r * 0.52, 0, 7);
        g.stroke();
    } else {
        g.fillStyle = 'rgba(255, 255, 255, .75)';
        g.beginPath();
        for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + i * Math.PI / 5, q = r * (i % 2 ? 0.24 : 0.56);
            g.lineTo(x + Math.cos(a) * q, y - r * 0.02 + Math.sin(a) * q);
        }
        g.fill();
    }
}

/** The frame with its holes and the discs; ring: the discs to point out ([row, column]). Returns where a hole is. */
function frame(g, x, y, w, rows, ring) {
    const css = getComputedStyle(document.body), cols = rows[0].length, pad = w * 0.025, u = (w - 2 * pad) / cols, h = rows.length * u + 2 * pad, b = SIZE * 0.012;
    const at = (r, c) => [x + pad + (c + 0.5) * u, y + pad + (r + 0.5) * u];
    g.beginPath();
    g.roundRect(x + b / 2, y + b / 2, w - b, h - b, 30);
    g.fillStyle = css.getPropertyValue('--board-front');
    g.fill();
    g.strokeStyle = css.getPropertyValue('--board-border');
    g.lineWidth = b;
    g.stroke();
    rows.forEach((row, r) => row.forEach((v, c) => {
        circle(g, ...at(r, c), u * 0.44, '#12061A');
        if (v) disc(g, ...at(r, c), u * 0.42, v);
    }));
    g.strokeStyle = '#fff';
    g.lineWidth = u * 0.08;
    for (const [r, c] of ring) {
        g.beginPath();
        g.arc(...at(r, c), u * 0.42, 0, 7);
        g.stroke();
    }
    return at;
}

/** The grid as it is now, with the disc of who moves ready to fall. */
function grid(g, board, turn, last) {
    const y = SIZE - 14 - 6 * 56 - 20, at = frame(g, 14, y, 412, board, last);
    const free = [3, 2, 4, 1, 5, 0, 6].find(c => !board[0][c]), [x] = at(0, free ?? 3);
    disc(g, x, y / 2 + 1, 24, turn);
    g.strokeStyle = '#A97CCB';
    g.lineWidth = 7;
    g.lineCap = g.lineJoin = 'round';
    for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(x + side * 58 - 12, y / 2 - 6);
        g.lineTo(x + side * 58, y / 2 + 6);
        g.lineTo(x + side * 58 + 12, y / 2 - 6);
        g.stroke();
    }
}

/** Four in a row, close: the picture of the days whose first discs are not known yet, and of the challenge done. */
function four(g, done) {
    frame(g, 14, 14, 412, [[0, 0, 0, 1], [0, 0, 1, 2], [0, 1, 2, 1], [1, 2, 2, 1]], [[0, 3], [1, 2], [2, 1], [3, 0]]);
    badge(g, 112, 112, 62, done);
}

/** The sun of the daily challenge, or the tick of the one done: x, y the middle, r how large. */
function badge(g, x, y, r, done) {
    g.save();
    g.translate(x, y);
    g.scale(r / 60, r / 60);
    circle(g, 0, 0, 65, '#fff');
    circle(g, 0, 0, 55, done ? '#1E9E5E' : '#F5A623');
    g.strokeStyle = '#fff';
    g.lineWidth = done ? 15 : 10;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    if (done) {
        g.moveTo(-27, 2);
        g.lineTo(-8, 21);
        g.lineTo(28, -18);
    } else {
        g.arc(0, 0, 14, 0, 7);
        for (let a = 0; a < 8; a++) {
            const c = Math.cos(a * Math.PI / 4), s = Math.sin(a * Math.PI / 4);
            g.moveTo(c * 29, s * 29);
            g.lineTo(c * 37, s * 37);
        }
    }
    g.stroke();
    g.restore();
}

/**
 * The canvas as a PNG of 256 colours at most: the one of toDataURL is twice the 30 kB a picture of a widget may weigh, for
 * the round edges of the discs. The most frequent colours make the palette, the others become the nearest of them.
 */
async function png(g, colours = 256) {
    const px = g.getImageData(0, 0, SIZE, SIZE).data, seen = new Map(), key = i => (px[i] >> 3) << 15 | (px[i + 1] >> 3) << 10 | (px[i + 2] >> 3) << 5 | px[i + 3] >> 3;
    for (let i = 0; i < px.length; i += 4) {
        const k = key(i), c = seen.get(k) || seen.set(k, [0, 0, 0, 0, 0]).get(k);
        c[0]++;
        for (let j = 0; j < 4; j++) c[j + 1] += px[i + j];
    }
    const all = [...seen].sort((a, b) => b[1][0] - a[1][0]).map(([k, [n, ...sum]]) => [k, sum.map(x => Math.round(x / n))]), palette = all.slice(0, colours).map(x => x[1]);
    const far = (a, b) => a.reduce((d, x, j) => d + (x - b[j]) ** 2, 0);
    const index = new Map(all.map(([k, c], i) => [k, i < colours ? i : palette.reduce((best, x, j) => (far(x, c) < far(palette[best], c) ? j : best), 0)]));
    const rows = new Uint8Array(SIZE * (SIZE + 1)); // each row starts with its filter: none
    for (let i = 0; i < SIZE * SIZE; i++) rows[i + Math.floor(i / SIZE) + 1] = index.get(key(i * 4));

    const packed = new Uint8Array(await new Response(new Blob([rows]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
    const u32 = n => [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255];
    const chunk = (name, data) => {
        const body = [...name].map(x => x.charCodeAt(0)).concat(Array.from(data));
        let crc = -1;
        for (const b of body) {
            crc ^= b;
            for (let k = 0; k < 8; k++) crc = crc >>> 1 ^ (crc & 1 ? 0xEDB88320 : 0);
        }
        return [...u32(data.length), ...body, ...u32(~crc >>> 0)];
    };
    const file = [137, 80, 78, 71, 13, 10, 26, 10, ...chunk('IHDR', [...u32(SIZE), ...u32(SIZE), 8, 3, 0, 0, 0]), ...chunk('PLTE', palette.flatMap(c => c.slice(0, 3))),
        ...chunk('tRNS', palette.map(c => c[3])), ...chunk('IDAT', packed), ...chunk('IEND', [])];
    let text = '';
    for (const b of file) text += String.fromCharCode(b);
    if (file.length > 3e4 && colours > 32) return png(g, colours / 2);
    return 'data:image/png;base64,' + btoa(text);
}

/** One picture on the light background of the game and one on the dark. */
async function picture(draw) {
    const out = {};
    for (const [look, back] of [['light', '#F0DFF7'], ['dark', '#261535']]) {
        const c = document.createElement('canvas'), g = c.getContext('2d');
        c.width = c.height = SIZE;
        g.beginPath();
        g.roundRect(0, 0, SIZE, SIZE, 40);
        g.clip();
        g.fillStyle = back;
        g.fillRect(0, 0, SIZE, SIZE);
        draw(g);
        out[look] = await png(g);
    }
    return out;
}

// ---------------------------------------------------------------- the answer
export default async function widget() {
    const now = Date.now(), game = current(), today = daily(now);
    const until = game ? now + (game.mode === 'online' ? KEPT_ONLINE : KEPT) : now;

    // now, when the game is no longer promised, the last hours of today, and each of the coming days
    const moments = [now, until];
    for (let i = 0, end = nextDay(now); i < 7; i++, end += DAY) moments.push(end - 4 * HOUR, end);
    const frames = [];
    for (const ms of [...new Set(moments)].filter(m => m >= now).sort((a, b) => a - b)) {
        const f = game && ms < until ? gameFrame(game, ms) : dailyFrame(ms, !game && dayOf(ms) === today.day ? 'board' : 'daily');
        if (!frames.length || JSON.stringify({...frames[frames.length - 1], from: 0}) !== JSON.stringify({from: 0, ...f})) frames.push({from: iso(ms), ...f});
    }

    const col = game && game.moves[game.moves.length - 1], last = game && game.moves.length ? [[game.board.findIndex(row => row[col]), col]] : [];
    return {
        frames,
        pictures: {
            board: await picture(g => {
                if (game) return grid(g, game.board, game.turnSlot, last);
                if (today.done) return four(g, true);
                grid(g, today.board, today.turnSlot, []);
                badge(g, 378, 62, 42, false);
            }),
            daily: await picture(g => four(g, false)),
        },
    };
}
