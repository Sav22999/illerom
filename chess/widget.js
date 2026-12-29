/*
 * Chess — what the widget of the apps says (the contract: ../widgets/README.md). The app runs it in the page of the game
 * each time it is left; it only reads, nothing is written and nothing is asked to the server.
 *
 * A game on the board: its position, seen from the side of the player. Otherwise the daily challenge: today its first
 * position (the same opening for everyone), then what is next to do.
 */
const K = window.GameKit, kt = K.ui.t; // the words of the kit, in the language of the game
const HOUR = 36e5, DAY = 24 * HOUR;
/** A game lives only in the page, and a phone closes an app left behind: after a while the widget no longer promises it. */
const KEPT = 2 * HOUR, KEPT_ONLINE = 10 * 60e3;

const W = {
    en: {todo: 'To do', done: 'Done', until: 'until {t}', next: 'Next one at {t}', cpu: 'Computer’s turn', foe: 'Opponent’s turn', won: 'Games won', w: 'You play White', b: 'You play Black'},
    it: {todo: 'Da fare', done: 'Fatta', until: 'fino alle {t}', next: 'Prossima: {t}', cpu: 'Turno del computer', foe: 'Turno dell’avversario', won: 'Partite vinte', w: 'Giochi con il Bianco', b: 'Giochi con il Nero'},
    es: {todo: 'Por hacer', done: 'Hecho', until: 'hora límite: {t}', next: 'Próximo: {t}', cpu: 'Turno del ordenador', foe: 'Turno del rival', won: 'Partidas ganadas', w: 'Juegas con blancas', b: 'Juegas con negras'},
    fr: {todo: 'À faire', done: 'Fait', until: 'jusqu’à {t}', next: 'Prochain : {t}', cpu: 'Tour de l’ordinateur', foe: 'Tour de l’adversaire', won: 'Parties gagnées', w: 'Tu joues les Blancs', b: 'Tu joues les Noirs'},
    de: {todo: 'Offen', done: 'Geschafft', until: 'bis {t} Uhr', next: 'Nächste: {t} Uhr', cpu: 'Computer ist am Zug', foe: 'Gegner ist am Zug', won: 'Gewonnene Spiele', w: 'Du spielst Weiß', b: 'Du spielst Schwarz'},
    pt: {todo: 'A fazer', done: 'Feito', until: 'até {t}', next: 'Próximo: {t}', cpu: 'Vez do computador', foe: 'Vez do adversário', won: 'Partidas vencidas', w: 'Você joga com as brancas', b: 'Você joga com as pretas'},
    zh: {todo: '待完成', done: '已完成', until: '{t} 截止', next: '下一个：{t}', cpu: '轮到电脑走', foe: '轮到对手走', won: '获胜局数', w: '你执白方', b: '你执黑方'},
    ru: {todo: 'Не пройдена', done: 'Пройдена', until: 'до {t}', next: 'Следующая: {t}', cpu: 'Ход компьютера', foe: 'Ход соперника', won: 'Победы', w: 'Ты играешь белыми', b: 'Ты играешь чёрными'},
    ar: {todo: 'لم يُنجز بعد', done: 'أُنجز', until: 'حتى {t}', next: 'التالي: {t}', cpu: 'دور الحاسوب', foe: 'دور الخصم', won: 'المباريات الفائزة', w: 'تلعب بالأبيض', b: 'تلعب بالأسود'},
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
    return {day, tier, done, streak, tone, setup: ChessAI.setup({mode: 'daily', seed: K.hash('chess:daily:' + day), diff: (tier + 0.5) / 7}, K.rng)};
}

// ---------------------------------------------------------------- the lines
const line = (title, sub, label) => ({title, sub, label: String(label), tone: '', go: ''});

/** The challenge of the day; title: how it is called, where it is not already the title of the widget. */
function dailyLine(d, ms, title) {
    const when = tx(d.done ? 'next' : 'until', clock(nextDay(ms))), tier = K.tierName(d.tier);
    return {...line(title || `${tier} · ${t(d.setup.color === 'w' ? 'white' : 'black')}`, title ? `${tier} · ${when}` : when, tx(d.done ? 'done' : 'todo')), tone: d.tone};
}

/** What there is to go on with: the levels (with an account), the lessons, the record of Survival, the games won or a first one to play. */
function others() {
    const v = K.view(), of = GAMEKIT.lessons, levels = GAMEKIT.rules.levels, out = [];
    if (K.signedIn() && v.maxLevel < levels) out.push(line(kt('level_n', {n: v.maxLevel + 1}), K.tierName(K.levelTier(v.maxLevel + 1)), `${v.maxLevel}/${levels}`));
    if (v.lessons.length < of) out.push(line(kt('mode_learn'), '', `${v.lessons.length}/${of}`));
    if (v.survivalBest) out.push(line(kt('mode_survival'), '', kt('rounds_n', {n: v.survivalBest})));
    out.push(v.wins ? line(tx('won'), '', v.wins) : line(t('ai_title'), ['easy', 'medium', 'hard'].map(x => t('level_' + x)).join(' · '), ''));
    return out;
}

/** The game on the board, or null: not one that is over, nor one that waits for an opponent. */
function current() {
    const s = typeof session === 'undefined' ? null : session;
    return s && !s.over && (s.mode !== 'online' || (s.server && s.server.status === 'playing')) ? s : null;
}

function gameFrame(s, ms) {
    const mine = s.chess.turn === s.myColor, last = s.chess.history[s.chess.history.length - 1], n = s.chess.history.length;
    const with_ = t('tab_' + s.mode); // never the name of who plays: a widget is seen by everybody
    const d = daily(ms), k = s.kit, isDaily = k && k.mode === 'daily' && k.day === d.day;
    const name = s.mode !== 'ai' ? with_ : k && k.mode === 'level' ? kt('levels_next', {n: k.level, tier: K.tierName(k.tier)}) : k && k.mode !== 'training' ? aiLabel(s) : `${with_} · ${aiLabel(s)}`;
    return {
        title: s.mode === 'local' ? t('to_move', {name: t(s.chess.turn === 'w' ? 'white' : 'black')}) : mine ? t('your_move') : tx(s.mode === 'ai' ? 'cpu' : 'foe'), note: '', tone: '', picture: 'board',
        items: [
            line(name, s.myColor ? tx(s.myColor) : '', last ? `${Math.ceil(n / 2)}${n % 2 ? '.' : '…'} ${sanText(last.san)}` : ''),
            ...(isDaily ? [] : [dailyLine(d, ms, kt('mode_daily'))]),
            ...others(),
        ].slice(0, 4),
        go: '',
    };
}

function dailyFrame(ms, picture) {
    const d = daily(ms);
    return {title: kt('mode_daily'), note: d.streak ? kt('daily_streak', {n: d.streak}) : '', tone: d.tone, picture, items: [dailyLine(d, ms), ...others()].slice(0, 4), go: ''};
}

// ---------------------------------------------------------------- the pictures
const SIZE = 440;

const image = svg => new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error('picture'));
    i.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
});

/** n × n squares with the pieces, in the colours the player chose. pieces: the letters, row by row; last: the squares of the last move. */
function squares(n, pieces, last) {
    const css = getComputedStyle(document.documentElement), v = k => css.getPropertyValue(k).trim(), edge = 14, u = (SIZE - 2 * edge) / n;
    const side = c => `.pc-${c}{fill:${v(`--${c}-f`)};stroke:${v(`--${c}-s`)};--pf:${v(`--${c}-f`)};--ps:${v(`--${c}-s`)};--pd:${v(`--${c}-d`)};--ph:${v(`--${c}-h`)}}`;
    let s = `<rect width="${SIZE}" height="${SIZE}" fill="${v('--sq-dark')}"/><rect width="${SIZE}" height="${SIZE}" fill-opacity=".45"/>`; // the frame
    for (let i = 0; i < n * n; i++) {
        const x = edge + (i % n) * u, y = edge + Math.floor(i / n) * u, box = `x="${x}" y="${y}" width="${u}" height="${u}"`;
        s += `<rect ${box} fill="${v((i % n + Math.floor(i / n)) % 2 ? '--sq-dark' : '--sq-light')}"/>`;
        if (last.includes(i)) s += `<rect ${box} fill="#FFD84D" fill-opacity=".6"/>`;
        if (pieces[i]) s += PIECE_SVG.preview(pieces[i], PIECE_SVG.style).replace('<svg', `<svg ${box}`);
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}"><style>.pc{stroke-width:${v('--pc-stroke')};stroke-linejoin:round;stroke-linecap:round}${side('w')}${side('b')}</style>${document.querySelector('#piece-sprite defs').outerHTML}${s}</svg>`;
}

/** The whole board as it is seen by `color`. */
function position(game, color) {
    const at = i => (color === 'b' ? 63 - i : i), last = game.history[game.history.length - 1];
    return squares(8, Array.from({length: 64}, (_, i) => game.state.board[at(i)]), last ? [at(last.from), at(last.to)] : []);
}

/** The sun of the daily challenge, or the tick of the one done: x, y the middle, r how large. */
function badge(g, x, y, r, done) {
    g.save();
    g.translate(x, y);
    g.scale(r / 60, r / 60);
    g.fillStyle = done ? '#1E9E5E' : '#F5A623';
    g.strokeStyle = '#fff';
    g.lineWidth = 10;
    g.beginPath();
    g.arc(0, 0, 60, 0, 7);
    g.fill();
    g.stroke();
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    if (done) {
        g.lineWidth = 15;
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
 * the shades of the pieces. The most frequent colours make the palette, the others become the nearest of them.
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

/** One picture for a light screen and one for a dark screen, where the board shines a little less. */
async function picture(svg, mark) {
    const img = await image(svg), out = {};
    for (const look of ['light', 'dark']) {
        const c = document.createElement('canvas'), g = c.getContext('2d');
        c.width = c.height = SIZE;
        g.beginPath();
        g.roundRect(0, 0, SIZE, SIZE, 40);
        g.clip();
        g.drawImage(img, 0, 0);
        if (look === 'dark') {
            g.fillStyle = 'rgba(12, 17, 14, .16)';
            g.fillRect(0, 0, SIZE, SIZE);
        }
        if (mark) mark(g);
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

    // a smothered mate, in the corner of a board: the picture of the days whose position is not known yet
    const mate = squares(3, ['k', 'r', '', 'p', 'p', 'N'], [5]);
    return {
        frames,
        pictures: {
            board: await (game ? picture(position(game.chess, bottomColor())) : today.done ? picture(mate, g => badge(g, 358, 360, 56, true))
                : picture(position(Chess.Game.fromMoves(today.setup.moves), today.setup.color), g => badge(g, 370, 220, 40, false))), // at the side, where an opening has no pieces
            daily: await picture(mate, g => badge(g, 358, 360, 56, false)),
        },
    };
}
