/*
 * Sea Battle — what the widget of the apps says (the contract: ../widgets/README.md). The app runs it in the page of the
 * game each time it is left; it only reads, nothing is written and nothing is asked to the server.
 *
 * A battle: the enemy waters as the player knows them, with the shots and the ships sunk. Never the ships still hidden,
 * which are in the page too. Otherwise the daily challenge, then what is next to do.
 */
const K = window.GameKit, kt = K.ui.t; // the words of the kit, in the language of the game
const HOUR = 36e5, DAY = 24 * HOUR;
/** A game lives only in the page, and a phone closes an app left behind: after a while the widget no longer promises it. */
const KEPT = 2 * HOUR, KEPT_ONLINE = 10 * 60e3;

const W = {
    en: {todo: 'To do', done: 'Done', until: 'until {t}', next: 'Next one at {t}', cpu: 'Computer’s turn', foe: 'Opponent’s turn', won: 'Games won', sunk: 'Sunk {t}'},
    it: {todo: 'Da fare', done: 'Fatta', until: 'fino alle {t}', next: 'Prossima: {t}', cpu: 'Turno del computer', foe: 'Turno dell’avversario', won: 'Partite vinte', sunk: 'Affondate {t}'},
    es: {todo: 'Por hacer', done: 'Hecho', until: 'hora límite: {t}', next: 'Próximo: {t}', cpu: 'Turno del ordenador', foe: 'Turno del rival', won: 'Partidas ganadas', sunk: 'Hundidos {t}'},
    fr: {todo: 'À faire', done: 'Fait', until: 'jusqu’à {t}', next: 'Prochain : {t}', cpu: 'Tour de l’ordinateur', foe: 'Tour de l’adversaire', won: 'Parties gagnées', sunk: 'Coulés {t}'},
    de: {todo: 'Offen', done: 'Geschafft', until: 'bis {t} Uhr', next: 'Nächste: {t} Uhr', cpu: 'Computer ist dran', foe: 'Gegner ist dran', won: 'Gewonnene Spiele', sunk: 'Versenkt {t}'},
    pt: {todo: 'A fazer', done: 'Feito', until: 'até {t}', next: 'Próximo: {t}', cpu: 'Vez do computador', foe: 'Vez do adversário', won: 'Partidas vencidas', sunk: 'Afundados {t}'},
    zh: {todo: '待完成', done: '已完成', until: '{t} 截止', next: '下一个：{t}', cpu: '轮到电脑', foe: '轮到对手', won: '获胜局数', sunk: '击沉 {t}'},
    ru: {todo: 'Не пройдена', done: 'Пройдена', until: 'до {t}', next: 'Следующая: {t}', cpu: 'Ход компьютера', foe: 'Ход соперника', won: 'Победы', sunk: 'Потоплено {t}'},
    ar: {todo: 'لم يُنجز بعد', done: 'أُنجز', until: 'حتى {t}', next: 'التالي: {t}', cpu: 'دور الحاسوب', foe: 'دور الخصم', won: 'المباريات الفائزة', sunk: 'غرقت {t}'},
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
    return {day, tier, done, streak, tone};
}

// ---------------------------------------------------------------- the lines
const line = (title, sub, label) => ({title, sub, label: String(label), tone: '', go: ''});

/** The challenge of the day; title: how it is called, where it is not already the title of the widget. */
function dailyLine(d, ms, title) {
    const when = tx(d.done ? 'next' : 'until', clock(nextDay(ms))), tier = K.tierName(d.tier);
    return {...line(title || tier, title ? `${tier} · ${when}` : when, tx(d.done ? 'done' : 'todo')), tone: d.tone};
}

/** What there is to go on with: the levels (with an account), the next lesson, the record of Survival, the games won or a first one to play. */
function others() {
    const v = K.view(), lessons = SeaLearn.LESSONS, next = lessons.findIndex((_, i) => !v.lessons.includes(i + 1)), levels = GAMEKIT.rules.levels, out = [];
    if (K.signedIn() && v.maxLevel < levels) out.push(line(kt('level_n', {n: v.maxLevel + 1}), K.tierName(K.levelTier(v.maxLevel + 1)), `${v.maxLevel}/${levels}`));
    if (next >= 0) out.push(line(kt('mode_learn'), (SeaLearn.T[currentLang] || SeaLearn.T.en).L[lessons[next].id][0], `${v.lessons.length}/${lessons.length}`));
    if (v.survivalBest) out.push(line(kt('mode_survival'), '', kt('rounds_n', {n: v.survivalBest})));
    out.push(v.wins ? line(tx('won'), '', v.wins) : line(t('ai_title'), ['easy', 'medium', 'hard'].map(x => t('level_' + x)).join(' · '), ''));
    return out;
}

/** The battle on the screen, or null: not one that is over, nor one that waits for an opponent. */
function current() {
    const s = typeof session === 'undefined' ? null : session;
    return s && (s.status === 'playing' || s.status === 'placing') ? s : null;
}

function gameFrame(s, ms) {
    const with_ = t('tab_' + s.mode), me = s.viewer, foe = other(me); // never the name of who plays: a widget is seen by everybody
    const d = daily(ms), k = s.kit, isDaily = k && k.mode === 'daily' && k.day === d.day;
    const name = s.mode !== 'ai' ? with_ : k.mode === 'level' ? kt('levels_next', {n: k.level, tier: K.tierName(k.tier)}) : k.mode === 'daily' ? `${kt('mode_daily')} · ${K.tierName(k.tier)}`
        : k.mode === 'survival' ? gameLabel() : `${with_} · ${K.tierName(k.tier)}`;
    const shots = shotsBy(me), hits = shots.filter(x => x.r !== 'miss').length, all = SeaBattle.FLEET.length, lost = sunkShips(me).length;
    const placing = s.status === 'placing';
    const battle = placing ? [line(name, '', '')] : [
        line(t('enemy_fleet'), shots.length ? t('stats_line', {shots: shots.length, hits, acc: Math.round(100 * hits / shots.length)}) : name, tx('sunk', `${sunkShips(foe).length}/${all}`)),
        {...line(t('your_fleet'), '', tx('sunk', `${lost}/${all}`)), tone: lost >= all - 1 ? 'danger' : lost ? 'warn' : ''},
    ];
    return {
        title: placing ? t('place_title') : s.mode === 'local' ? with_ : (s.mode === 'ai' ? s.turn === 1 : s.turn === s.mySlot) ? t('your_turn') : tx(s.mode === 'ai' ? 'cpu' : 'foe'), note: '', tone: '', picture: 'board',
        items: [...battle, ...(isDaily ? [] : [dailyLine(d, ms, kt('mode_daily'))]), ...others()].slice(0, 4),
        go: '',
    };
}

function dailyFrame(ms, picture) {
    const d = daily(ms);
    return {title: kt('mode_daily'), note: d.streak ? kt('daily_streak', {n: d.streak}) : '', tone: d.tone, picture, items: [dailyLine(d, ms), ...others()].slice(0, 4), go: ''};
}

// ---------------------------------------------------------------- the pictures
const SIZE = 440;
/** The two looks of the game (style.css): the page has only the colours of the one in use. */
const LOOKS = {
    light: {sea: '#D3E8F5', line: '#B4CFE0', miss: '#4F7FA4', hit: '#DD3426', sunk: '#F0BFBC', gold: '#B7791F', aim: '#0E8C83'},
    dark: {sea: '#0A3150', line: '#1D4766', miss: '#A8D2EE', hit: '#FF5B4F', sunk: '#4A3A4F', gold: '#F5C451', aim: '#2DD4BF'},
};

function circle(g, x, y, r, fill) {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
}

/**
 * The waters, n × n cells. ships: [{r, c, d, len, sunk}]; marks: cell → 'miss', 'near' (empty for sure), 'hit', 'sunk';
 * last: the cell of the last shot, aim: the one under the sight.
 */
function waters(g, C, n, {ships = [], marks = new Map(), last = null, aim = null}) {
    const u = SIZE / n, mid = i => [(i % n + 0.5) * u, (Math.floor(i / n) + 0.5) * u];
    g.fillStyle = C.sea;
    g.fillRect(0, 0, SIZE, SIZE);
    for (const [i, m] of marks) {
        if (m !== 'sunk') continue;
        g.fillStyle = C.sunk;
        g.fillRect((i % n) * u, Math.floor(i / n) * u, u, u);
    }
    g.fillStyle = C.line;
    for (let k = 1; k < n; k++) {
        g.fillRect(k * u - 1, 0, 2, SIZE);
        g.fillRect(0, k * u - 1, SIZE, 2);
    }
    for (const {r, c, d, len, sunk} of ships) {
        const [light, dark] = sunk ? ['#7A4440', '#4A2725'] : HULLS[prefs.hull] || HULLS.steel, h = d === 'h', m = u * 0.1;
        const x = c * u + m, y = r * u + m, long = len * u - 2 * m, wide = u - 2 * m;
        const pill = (inL, inW, fill) => {
            const w = h ? long - 2 * inL : wide - 2 * inW, t = h ? wide - 2 * inW : long - 2 * inL;
            g.fillStyle = fill;
            g.beginPath();
            g.roundRect(x + (h ? inL : inW), y + (h ? inW : inL), w, t, Math.min(w, t) / 2);
            g.fill();
        };
        pill(0, 0, dark);
        pill(u * 0.05, u * 0.05, light);
        pill(long * 0.18, wide * 0.32, dark);
    }
    g.lineCap = 'round';
    for (const [i, m] of marks) {
        const [x, y] = mid(i);
        if (m === 'miss') circle(g, x, y, u * 0.15, C.miss);
        else if (m === 'near') circle(g, x, y, u * 0.07, C.miss);
        else if (m === 'hit') {
            circle(g, x, y, u * 0.33, C.hit);
            circle(g, x - u * 0.02, y - u * 0.03, u * 0.21, '#FF9A4A');
            circle(g, x - u * 0.04, y - u * 0.06, u * 0.1, '#FFE3B0');
        } else {
            g.strokeStyle = '#FF5B4F';
            g.lineWidth = u * 0.13;
            g.beginPath();
            for (const k of [-1, 1]) {
                g.moveTo(x - u * 0.2, y - k * u * 0.2);
                g.lineTo(x + u * 0.2, y + k * u * 0.2);
            }
            g.stroke();
        }
    }
    if (last !== null) {
        g.strokeStyle = C.gold;
        g.lineWidth = u * 0.1;
        g.strokeRect((last % n) * u + u * 0.05, Math.floor(last / n) * u + u * 0.05, u * 0.9, u * 0.9);
    }
    if (aim !== null) {
        const [x, y] = mid(aim);
        g.strokeStyle = C.aim;
        g.lineWidth = u * 0.07;
        g.beginPath();
        g.arc(x, y, u * 0.3, 0, 7);
        for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
            g.moveTo(x + a * u * 0.18, y + b * u * 0.18);
            g.lineTo(x + a * u * 0.44, y + b * u * 0.44);
        }
        g.stroke();
    }
}

/** The enemy waters as `renderBattle` shows them. While the fleets are deployed: the own one, unless there is someone to hide it from. */
function battle(g, C, s) {
    const n = SeaBattle.SIZE, of = ({k, ship}, sunk) => ({...ship, len: SeaBattle.FLEET[k], sunk});
    if (s.status === 'placing') return s.mode === 'ai' ? waters(g, C, n, {ships: s.draft.ships.map((ship, k) => ({ship, k})).filter(x => x.ship).map(x => of(x, false))}) : chase(g, C, false);
    const marks = new Map(), shots = shotsBy(s.viewer), sunk = sunkShips(other(s.viewer));
    shots.forEach(x => marks.set(x.i, x.r === 'miss' ? 'miss' : 'hit'));
    for (const {k, ship} of sunk) {
        const cells = SeaBattle.shipCells(ship, SeaBattle.FLEET[k]);
        cells.forEach(i => marks.set(i, 'sunk'));
        if (prefs.automark) SeaBattle.around(cells).forEach(i => marks.has(i) || marks.set(i, 'near'));
    }
    waters(g, C, n, {ships: sunk.map(x => of(x, true)), marks, last: shots.length ? shots[shots.length - 1].i : null});
}

/** A piece of sea: two hits in a row and the sight on the next cell, or the ship sunk once the challenge is done. */
function chase(g, C, done) {
    const near = done ? [0, 1, 2, 3, 4, 5, 9, 10, 11, 12, 13, 14].map(i => [i, 'near']) : [];
    waters(g, C, 5, {
        ships: done ? [{r: 1, c: 1, d: 'h', len: 3, sunk: true}] : [], aim: done ? null : 8,
        marks: new Map([...near, ...(done ? [6, 7, 8].map(i => [i, 'sunk']) : [[6, 'hit'], [7, 'hit']]), [2, 'miss'], [16, 'miss'], [done ? 4 : 5, 'miss'], [22, 'miss']]),
    });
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
 * the round edges of ships and shots. The most frequent colours make the palette, the others become the nearest of them.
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

/** One picture in the light look of the game and one in the dark. */
async function picture(draw) {
    const out = {};
    for (const [look, C] of Object.entries(LOOKS)) {
        const c = document.createElement('canvas'), g = c.getContext('2d');
        c.width = c.height = SIZE;
        g.beginPath();
        g.roundRect(0, 0, SIZE, SIZE, 40);
        g.clip();
        draw(g, C);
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
        const f = game && ms < until ? gameFrame(game, ms) : dailyFrame(ms, !game && today.done && dayOf(ms) === today.day ? 'board' : 'daily');
        if (!frames.length || JSON.stringify({...frames[frames.length - 1], from: 0}) !== JSON.stringify({from: 0, ...f})) frames.push({from: iso(ms), ...f});
    }

    const pictures = {daily: await picture((g, C) => (chase(g, C, false), badge(g, 350, 350, 62, false)))};
    if (game) pictures.board = await picture((g, C) => battle(g, C, game));
    else if (today.done) pictures.board = await picture((g, C) => (chase(g, C, true), badge(g, 350, 350, 62, true)));
    return {frames, pictures};
}
