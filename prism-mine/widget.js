/*
 * Prism Mine — what the widget of the apps says (the contract: ../widgets/README.md). The app runs it in the page of the
 * game each time it is left; it only reads, nothing is written and nothing is asked to the server.
 *
 * A mine on the screen, or the Mine of the day left half-way (the game keeps it until the day ends): its entrances with the
 * colours that came out and the sketch of the player. Never the real gems, which are in the page too.
 */
const K = window.GameKit, kt = K.ui.t; // the words of the kit, in the language of the game
const HOUR = 36e5, DAY = 24 * HOUR;
/** The other mines live only in the page, and a phone closes an app left behind: after a while the widget no longer promises them. */
const KEPT = 2 * HOUR, KEPT_ONLINE = 10 * 60e3;

const W = {
    en: {todo: 'To do', done: 'Solved', until: 'until {t}', next: 'Next one at {t}', gave: 'Given up', going: 'In progress', best: 'Best scores'},
    it: {todo: 'Da fare', done: 'Risolta', until: 'fino alle {t}', next: 'Prossima: {t}', gave: 'Abbandonata', going: 'In corso', best: 'Record'},
    es: {todo: 'Por hacer', done: 'Resuelta', until: 'hora límite: {t}', next: 'Próxima: {t}', gave: 'Abandonada', going: 'En curso', best: 'Mejores marcas'},
    fr: {todo: 'À faire', done: 'Résolue', until: 'jusqu’à {t}', next: 'Prochaine : {t}', gave: 'Abandonnée', going: 'En cours', best: 'Records'},
    de: {todo: 'Offen', done: 'Gelöst', until: 'bis {t} Uhr', next: 'Nächste: {t} Uhr', gave: 'Aufgegeben', going: 'Läuft', best: 'Bestleistungen'},
    pt: {todo: 'A fazer', done: 'Resolvida', until: 'até {t}', next: 'Próxima: {t}', gave: 'Desistência', going: 'Em andamento', best: 'Recordes'},
    zh: {todo: '待完成', done: '已解开', until: '{t} 截止', next: '下一个：{t}', gave: '已放弃', going: '进行中', best: '最佳成绩'},
    ru: {todo: 'Ждёт тебя', done: 'Решена', until: 'до {t}', next: 'Следующая: {t}', gave: 'Не решена', going: 'Начата', best: 'Рекорды'},
    ar: {todo: 'لم يُحل بعد', done: 'تم الحل', until: 'حتى {t}', next: 'التالي: {t}', gave: 'لم يُحل', going: 'قيد اللعب', best: 'أفضل النتائج'},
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

const stored = k => {
    try {
        return JSON.parse(storageGet(k) || 'null');
    } catch (e) {
        return null;
    }
};

function daily(ms) {
    const day = dayOf(ms), tier = GAMEKIT.rules.dailyTiers[(new Date(ms).getUTCDay() + 6) % 7], diff = (tier + 0.5) / 7;
    const {last, n} = run(), rec = stored('pm_daily'), today = rec && rec.date === day ? rec : null;
    const done = last === day || !!(today && today.solved), gave = !done && !!today; // one try counts: who gives up has lost the day
    const streak = done || (!gave && last === dayOf(ms - DAY)) ? Math.max(n, done ? 1 : 0) : 0;
    // a run of days is lost at the end of the day: louder in the last hours
    const tone = done ? 'ok' : streak ? (nextDay(ms) - ms <= 4 * HOUR ? 'danger' : 'warn') : '';
    return {day, tier, diff, done, gave, streak, tone, score: done && today ? today : null, size: P.kitConfig(diff).size};
}

/** The Mine of the day left half-way, as resumeDaily() finds it again, or null. */
function halfway(d) {
    const s = stored('pm_daily_progress');
    if (!s || s.date !== d.day || d.done || d.gave) return null;
    const cfg = P.kitConfig(d.diff), seed = K.hash('prism-mine:daily:' + d.day);
    let mine = null; // the same steps as startKitGame(): only which gems there are is taken from it
    for (let k = 0; !mine && k < 6; k++) mine = P.generate(cfg, K.rng((seed + k * 7919) >>> 0), cfg.size);
    if (!mine || (s.mine && s.mine !== P.encode(mine))) return null;
    return {day: d.day, size: cfg.size, gems: sortedGems(mine), placed: s.placed, probes: s.probes, extra: PENALTY * (s.wrong + s.hints)};
}

/** The mine on the screen in the same form, or null: not one that is over, nor the example, nor a duel that has not begun. */
function current() {
    const s = typeof session === 'undefined' ? null : session;
    if (!s || s.status !== 'playing' || s.mode === 'example') return null;
    return {
        s, day: s.mode === 'daily' ? s.date : '', size: s.mode === 'online' ? P.SIZE : P.sizeOf(s.kit && !s.kit.classic ? P.kitConfig(s.kit.diff) : s.level),
        gems: s.gems, placed: s.draft.placed, probes: myProbes(), extra: PENALTY * (s.wrong + s.hints),
    };
}

// ---------------------------------------------------------------- the lines
const line = (title, sub, label, go = '') => ({title, sub, label: String(label), tone: '', go});

/** The mine of the day; title: how it is called, where it is not already the title of the widget. */
function dailyLine(d, ms, title, going) {
    const when = tx(d.done || d.gave ? 'next' : 'until', clock(nextDay(ms))), tier = `${K.tierName(d.tier)} · ${d.size} × ${d.size}`;
    return {...line(title || tier, title ? `${K.tierName(d.tier)} · ${when}` : when, tx(going ? 'going' : d.done ? 'done' : d.gave ? 'gave' : 'todo'), '?play=daily'), tone: d.tone};
}

/** The gems to find, how many are on the sketch, and what it has cost so far. */
function sketchLine(m) {
    const beams = m.probes.filter(x => !x.gift).length;
    return line(t('gems_label'), t('score_now', {beams, score: beams + m.extra}), `${m.placed.filter(Boolean).length}/${m.gems.length}`);
}

/** What there is to go on with: the levels (with an account), the lessons, the best scores, Survival, or the example for who has never played. */
function others() {
    const v = K.view(), of = GAMEKIT.lessons, levels = GAMEKIT.rules.levels, out = [];
    const best = ['easy', 'medium', 'hard'].filter(x => +storageGet('pm_best_' + x)).map(x => `${t('level_' + x)} ${+storageGet('pm_best_' + x)}`);
    if (K.signedIn() && v.maxLevel < levels) out.push(line(kt('level_n', {n: v.maxLevel + 1}), K.tierName(K.levelTier(v.maxLevel + 1)), `${v.maxLevel}/${levels}`));
    if (best.length) out.push(line(tx('best'), best.join(' · '), ''));
    if (!v.games && !best.length) out.push(line(t('example_cta'), '', '', '?play=example'));
    if (v.lessons.length < of) out.push(line(kt('mode_learn'), '', `${v.lessons.length}/${of}`));
    if (v.survivalBest || out.length < 2) out.push(line(kt('mode_survival'), v.survivalBest ? '' : kt('survival_sub'), v.survivalBest ? kt('rounds_n', {n: v.survivalBest}) : ''));
    return out;
}

/** A frame with a mine to go on with. While it is in the page a tap only opens the app: an address would close it. */
function mineFrame(m, ms) {
    const s = m.s, k = s && s.kit, d = daily(ms), go = s ? '' : '?play=daily';
    const items = m.day === d.day ? [dailyLine(d, ms, '', true), sketchLine(m)] : [sketchLine(m), dailyLine(d, ms, t('daily_title'))];
    const name = m.day ? t('daily_title') : s.mode === 'online' ? t('tab_online') : k && k.mode === 'level' ? kt('levels_next', {n: k.level, tier: K.tierName(k.tier)}) : k && k.mode === 'survival' ? gameLabel(s) : `${t('tab_solo')} · ${k && !k.classic ? K.tierName(k.tier) : t('level_' + s.level)}`;
    return {title: name, note: d.streak && m.day ? kt('daily_streak', {n: d.streak}) : '', tone: m.day ? d.tone : '', picture: 'board', items: [...items, ...others()].slice(0, 4).map(x => (s ? {...x, go: ''} : x)), go};
}

function dailyFrame(ms, picture) {
    const d = daily(ms), first = dailyLine(d, ms);
    if (d.score) first.sub = t('score_now', d.score);
    return {title: t('daily_title'), note: d.streak ? kt('daily_streak', {n: d.streak}) : '', tone: d.tone, picture, items: [first, ...others()].slice(0, 4), go: '?play=daily'};
}

// ---------------------------------------------------------------- the pictures
const SIZE = 440;
/** The two looks of the game (style.css): the page has only the colours of the one in use. */
const LOOKS = {
    light: {back: '#F3ECE2', rock: '#C4B5A2', cell: '#DDD1C1', port: '#FFFDF9', rim: '#CDBDA8', clear: '#B9CDE0', clearRim: '#3C6EA0'},
    dark: {back: '#1F1814', rock: '#1A1310', cell: '#3A2D25', port: '#54443A', rim: '#6B5749', clear: '#5A6266', clearRim: '#C8E6FF'},
};

function circle(g, x, y, r, fill) {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
}

function shape(g, points, fill, rim, width) {
    g.beginPath();
    points.forEach(([x, y]) => g.lineTo(x, y));
    g.closePath();
    g.fillStyle = g.strokeStyle = fill;
    g.lineWidth = 1;
    g.fill();
    g.stroke(); // the cells of a gem leave no line between them
    if (!rim) return;
    g.strokeStyle = rim;
    g.lineWidth = width;
    g.stroke();
}

/** The floor of a mine of n × n cells with the gems given: x, y its corner, u the side of a cell. */
function floor(g, C, n, x, y, u, gems) {
    g.fillStyle = C.rock;
    g.beginPath();
    g.roundRect(x - u * 0.06, y - u * 0.06, n * u + u * 0.12, n * u + u * 0.12, u * 0.25);
    g.fill();
    g.fillStyle = C.cell;
    for (let i = 0; i < n * n; i++) {
        g.beginPath();
        g.roundRect(x + (i % n) * u + u * 0.04, y + Math.floor(i / n) * u + u * 0.04, u * 0.92, u * 0.92, u * 0.12);
        g.fill();
    }
    g.lineJoin = 'round';
    for (const gem of gems) for (const {r, c, t: type} of P.gemCells(gem, n) || []) {
        const points = CELL_POLY[type].split(' ').map(p => p.split(',')).map(([a, b]) => [x + (c + +a) * u, y + (r + +b) * u]);
        shape(g, points, gem.color === 'C' ? C.clear : GEM_FILL[gem.color], gem.color === 'C' ? C.clearRim : gem.color === 'K' ? '#A08C78' : '', u * 0.06);
    }
}

/** A mine as the player sees it: the gems of the sketch, and at the edge the light that has come out of each entrance. */
function mine(g, C, m) {
    const n = m.size, u = (SIZE - 28) / (n + 2), at = k => 14 + k * u;
    g.fillStyle = C.back;
    g.fillRect(0, 0, SIZE, SIZE);
    floor(g, C, n, at(1), at(1), u, m.gems.map((x, i) => (m.placed[i] ? {...x, ...m.placed[i]} : null)).filter(Boolean));
    const light = new Map();
    for (const x of m.probes) for (const p of [x.p, x.exit]) if (p !== null) light.set(p, x.exit === null ? null : x.colors);
    for (let p = 0; p < n * 4; p++) {
        const k = p % n, [c, r] = [[k + 1, 0], [n + 1, k + 1], [n - k, n + 1], [0, n - k]][Math.floor(p / n)], used = light.has(p), mix = light.get(p);
        g.fillStyle = !used ? C.port : mix === null ? '#0D0B0A' : MIX[mix];
        g.strokeStyle = used ? '#2B2018' : C.rim;
        g.lineWidth = u * (used ? 0.05 : 0.03);
        g.beginPath();
        g.roundRect(at(c) + u * 0.1, at(r) + u * 0.1, u * 0.8, u * 0.8, u * 0.2);
        g.fill();
        g.stroke();
        if (mix !== null || !used) continue;
        g.strokeStyle = '#fff'; // swallowed by a black gem
        g.lineWidth = u * 0.1;
        g.beginPath();
        for (const s of [-1, 1]) {
            g.moveTo(at(c + 0.33), at(r + 0.5 - s * 0.17));
            g.lineTo(at(c + 0.67), at(r + 0.5 + s * 0.17));
        }
        g.stroke();
    }
}

/** A beam that turns off two gems and comes out orange: a mine drawn for the widget, not one there is to solve. */
function beam(g, C) {
    const n = 6, edge = 14, u = (SIZE - 2 * edge) / n, gems = P.decode('pyramid,R,0,3,3;shard,Y,0,0,2;diamond,B,1,1,0', n);
    g.fillStyle = C.rock;
    g.fillRect(0, 0, SIZE, SIZE);
    floor(g, C, n, edge, edge, u, gems);
    const {path, colors} = P.trace(P.buildMap(gems, n), gems, 14), points = path.map(([r, c]) => [edge + (c + 0.5) * u, edge + (r + 0.5) * u]);
    const [x, y] = points[points.length - 1];
    points.unshift([points[0][0], SIZE]);
    points.push([x, SIZE - 44]);
    g.lineCap = g.lineJoin = 'round';
    for (const [width, colour] of [[26, 'rgba(255, 255, 255, .28)'], [11, MIX[colors]]]) {
        g.strokeStyle = colour;
        g.lineWidth = width;
        g.beginPath();
        points.forEach(q => g.lineTo(...q));
        g.stroke();
    }
    shape(g, [[x - 24, y - 6], [x + 24, y - 6], [x, y + 28]], MIX[colors]);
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
 * the slanted edges of gems and beams. The most frequent colours make the palette, the others become the nearest of them.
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
    const now = Date.now(), today = daily(now), game = current() || halfway(today);
    const until = !game ? now : game.day === today.day ? nextDay(now) : now + (game.s.mode === 'online' ? KEPT_ONLINE : KEPT);

    // now, when the mine is no longer promised, the last hours of today, and each of the coming days
    const moments = [now, until];
    if (game && game.s && game.day) moments.push(now + KEPT); // by then only the copy kept by the game is left
    for (let i = 0, end = nextDay(now); i < 7; i++, end += DAY) moments.push(end - 4 * HOUR, end);
    const frames = [];
    for (const ms of [...new Set(moments)].filter(m => m >= now).sort((a, b) => a - b)) {
        const f = game && ms < until ? mineFrame(ms < now + KEPT ? game : {...game, s: null}, ms) : dailyFrame(ms, !game && (today.done || today.gave) && dayOf(ms) === today.day ? 'board' : 'daily');
        if (!frames.length || JSON.stringify({...frames[frames.length - 1], from: 0}) !== JSON.stringify({from: 0, ...f})) frames.push({from: iso(ms), ...f});
    }

    const pictures = {daily: await picture((g, C) => (beam(g, C), badge(g, 350, 350, 62, false)))};
    if (game) pictures.board = await picture((g, C) => mine(g, C, game));
    else if (today.done) pictures.board = await picture((g, C) => (beam(g, C), badge(g, 350, 350, 62, true)));
    else if (today.gave) pictures.board = await picture((g, C) => beam(g, C));
    return {frames, pictures};
}
