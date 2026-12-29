/*
 * LetterHop — what the widget of the home screen shows (../widgets/README.md): the chain of words in progress down to the
 * word to reach, otherwise the two words of today's challenge. Never a word that the player has not found. The app runs
 * this in the page of the game each time it is left: it only reads what the game keeps on the device.
 */
const E = window.LetterHopEngine, K = window.GameKit, C = window.GAMEKIT;
const t = window.LetterHopI18n.t, kt = K.ui.t;

// What the game has no words for. The rest comes from its translations and from the ones of the kit
const TEXTS = {
    en: {todo: 'To do', done: 'Done', doing: 'In progress', today: 'Today’s chain', fresh: 'A new chain', solved: 'Done for today', next: 'Next: {t}', words: 'words · minimum {m}', words_one: 'word · minimum {m}', days: 'days in a row', days_one: 'day in a row'},
    it: {todo: 'Da fare', done: 'Fatta', doing: 'In corso', today: 'La catena di oggi', fresh: 'Una nuova catena', solved: 'Fatta per oggi', next: 'Prossima: {t}', words: 'parole · minimo {m}', words_one: 'parola · minimo {m}', days: 'giorni di fila', days_one: 'giorno di fila'},
    es: {todo: 'Pendiente', done: 'Hecho', doing: 'En curso', today: 'La cadena de hoy', fresh: 'Una nueva cadena', solved: 'Hecho por hoy', next: 'Próximo: {t}', words: 'palabras · mínimo {m}', words_one: 'palabra · mínimo {m}', days: 'días seguidos', days_one: 'día seguido'},
    fr: {todo: 'À faire', done: 'Fait', doing: 'En cours', today: 'La chaîne du jour', fresh: 'Une nouvelle chaîne', solved: 'Fait pour aujourd’hui', next: 'Prochain : {t}', words: 'mots · minimum {m}', words_one: 'mot · minimum {m}', days: 'jours d’affilée', days_one: 'jour d’affilée'},
    de: {todo: 'Offen', done: 'Geschafft', doing: 'Läuft', today: 'Die Kette von heute', fresh: 'Eine neue Kette', solved: 'Für heute geschafft', next: 'Nächste: {t}', words: 'Wörter · Minimum {m}', words_one: 'Wort · Minimum {m}', days: 'Tage in Folge', days_one: 'Tag in Folge'},
    pt: {todo: 'A fazer', done: 'Feito', doing: 'Em andamento', today: 'A escada de hoje', fresh: 'Uma nova escada', solved: 'Feito por hoje', next: 'Próximo: {t}', words: 'palavras · mínimo {m}', words_one: 'palavra · mínimo {m}', days: 'dias seguidos', days_one: 'dia seguido'},
    zh: {todo: '待完成', done: '已完成', doing: '进行中', today: '今日阶梯', fresh: '新的阶梯', solved: '今日已完成', next: '下一题：{t}', words: '个单词 · 最少 {m} 个', days: '天不间断'},
    ru: {todo: 'Не решена', done: 'Решена', doing: 'Начата', today: 'Лесенка дня', fresh: 'Новая лесенка', solved: 'На сегодня всё', next: 'Следующая: {t}', words: 'слов · минимум {m}', words_one: 'слово · минимум {m}', words_few: 'слова · минимум {m}', days: 'дней подряд', days_one: 'день подряд', days_few: 'дня подряд'},
    ar: {todo: 'لم يُنجز بعد', done: 'أُنجز', doing: 'قيد اللعب', today: 'سُلَّم اليوم', fresh: 'سُلَّم جديد', solved: 'أُنجز تحدي اليوم', next: 'التالي: {t}', words: 'كلمة · الحد الأدنى {m}', words_two: 'كلمتان · الحد الأدنى {m}', words_few: 'كلمات · الحد الأدنى {m}', days: 'يوم على التوالي', days_two: 'يومان على التوالي', days_few: 'أيام على التوالي', days_many: 'يومًا على التوالي'},
};
const lang = () => window.LetterHopI18n.getLang();
/** A text of the table, in the form that goes with the number n. */
const w = (key, v = {}) => {
    const T = TEXTS[lang()] || TEXTS.en;
    return (T[key + '_' + new Intl.PluralRules(lang()).select(v.n ?? 0)] || T[key]).replace(/\{(\w)\}/g, (_, k) => v[k]);
};

const read = (key, none) => {
    try {
        return JSON.parse(localStorage.getItem('letterhop.' + key)) ?? none;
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

/** The words of the page, already loaded when it was opened; null when they are late or there was no connection. */
function words() {
    const mine = read('wordLang', null), l = [mine, lang()].find(x => E.WORD_LANGS[x]) || 'en';
    return Promise.race([E.load(l, window.LetterHopReleases[0].version), new Promise(r => setTimeout(r, 1500))]).catch(() => null);
}

const GROUPS = [[5, 4], [6, 4], [5, 6], [6, 6], [5, 8], [6, 8], [6, 8]]; // letters and words of each difficulty, as in game.js

/** The first and the last word of the challenge of a day, chosen as kitPuzzle() of game.js does. */
function wordsOf(dict, day) {
    const [len, steps] = GROUPS[tierOf(day)], seed = K.hash('letterhop:daily:' + day);
    return E.puzzleAt(dict, len, steps, 300 + seed % 100000, list => K.seeded(K.hash(`letterhop:${dict.lang}:${len}:${steps}`), () => {
        for (let i = list.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [list[i], list[j]] = [list[j], list[i]];
        }
        return list;
    }), seed % 2);
}
const arrow = p => `${p.start} → ${p.target}`.toUpperCase();

// ---------------------------------------------------------------- the pictures
const SIZE = 440;
// The colours of style.css; the borders that are mixed there are already mixed here
const LIGHT = {bg: '#FFF8F1', first: '#FDF0E3', tile: '#FFFFFF', end: '#FFE3CC', endText: '#6B2A05', text: '#2A1A10', line: '#EBD9C8', slot: '#DEC6AF', primary: '#E8590C', now: '#E99354', ok: '#15803D', okBg: '#DCFCE7', okLine: '#83C99A'};
const DARK = {bg: '#16100B', first: '#2A1F17', tile: '#2A1F17', end: '#4A2610', endText: '#FFE3CC', text: '#F6EBE0', line: '#3F3025', slot: '#5A4535', primary: '#FB923C', now: '#A76632', ok: '#4ADE80', okBg: '#12321F', okLine: '#2C8049'};

/** The same drawing for a light and for a dark screen, with round corners. */
async function picture(draw) {
    const one = P => {
        const cv = document.createElement('canvas'), c = cv.getContext('2d', {willReadFrequently: true});
        cv.width = cv.height = SIZE;
        c.roundRect(0, 0, SIZE, SIZE, 40);
        c.clip();
        c.textAlign = 'center';
        c.lineCap = c.lineJoin = 'round';
        draw(c, P);
        return png(cv);
    };
    return {light: await one(LIGHT), dark: await one(DARK)};
}

/**
 * A PNG of few colours, a third of the size of the one the browser writes: the most used ones (at most 64) make the
 * palette, and every other shade, at the edge of a letter, becomes the nearest of them.
 */
async function png(cv) {
    if (!window.CompressionStream) return cv.toDataURL('image/png');
    const px = new Uint32Array(cv.getContext('2d').getImageData(0, 0, SIZE, SIZE).data.buffer), count = new Map(), at = new Map();
    for (const p of px) count.set(p, (count.get(p) || 0) + 1);
    const all = [...count.keys()].sort((a, b) => count.get(b) - count.get(a)).map(p => ({p, c: [p & 255, p >>> 8 & 255, p >>> 16 & 255, p >>> 24]})), pal = all.slice(0, 64);
    const far = (a, b) => a.reduce((d, x, i) => d + (x - b[i]) ** 2, 0);
    all.forEach((o, i) => at.set(o.p, i < 64 ? i : pal.reduce((m, q, j) => far(q.c, o.c) < far(pal[m].c, o.c) ? j : m, 0)));
    const raw = new Uint8Array((SIZE + 1) * SIZE); // each row begins with a 0: no filter
    px.forEach((p, i) => raw[i + Math.floor(i / SIZE) + 1] = at.get(p));
    const data = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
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

/**
 * Rows of tiles as in the game, as many as the letters so they fill the square. row: {word, kind, prev}; kind: 'first',
 * 'now' (the word to change), 'end', 'won', 'slot' (still to find). target: its letters already in place are green.
 */
const ladder = (rows, target) => picture((c, P) => {
    const n = rows.find(r => r.word).word.length, gap = n > 5 ? 7 : 8, side = (SIZE - 44 - gap * (n - 1)) / n, match = read('settings', {}).match !== false;
    c.fillStyle = P.bg;
    c.fillRect(0, 0, SIZE, SIZE);
    c.font = `600 ${Math.round(side * 0.62)}px Fredoka, Nunito, system-ui, sans-serif`;
    rows.forEach(({word, kind, prev}, r) => {
        if (kind === 'hop') return hop(c, P, 22 + side + gap, (side + gap) * (n - 2) - gap);
        if (kind === 'none') return;
        for (let i = 0; i < n; i++) {
            const x = 22 + (side + gap) * i, y = 22 + (side + gap) * r, right = match && target && word?.[i] === target[i];
            const changed = prev && word[i] !== prev[i];
            c.beginPath();
            c.roundRect(x + 2, y + 2, side - 4, side - 4, side * 0.2);
            c.setLineDash(kind === 'slot' ? [9, 9] : []);
            c.lineWidth = 4;
            c.strokeStyle = kind === 'won' ? P.ok : kind === 'end' || changed ? P.primary : right ? P.okLine : kind === 'slot' ? P.slot : kind === 'now' ? P.now : P.line;
            if (kind !== 'slot') {
                c.fillStyle = kind === 'won' ? P.ok : kind === 'end' ? P.end : right ? P.okBg : kind === 'first' ? P.first : P.tile;
                c.fill();
            }
            c.stroke();
            if (kind === 'slot') continue;
            c.fillStyle = kind === 'won' ? P.bg : kind === 'end' ? P.endText : right ? P.ok : P.text;
            c.fillText(word[i].toUpperCase(), x + side / 2, y + side * 0.72);
        }
    });
});

/** The hop of the icon, from the first word down to the last one. */
function hop(c, P, y, h) {
    c.fillStyle = P.primary;
    for (let i = 0; i < 6; i++) {
        const a = Math.PI * (1 - i / 6.4);
        c.beginPath();
        c.arc(SIZE / 2 + Math.cos(a) * 120, y + h * 0.78 - Math.sin(a) * h * 0.56, 13, 0, 7);
        c.fill();
    }
    c.beginPath();
    c.moveTo(338, y + h - 12);
    c.lineTo(304, y + h * 0.7);
    c.lineTo(364, y + h * 0.66);
    c.closePath();
    c.fill();
}

const slots = n => Array(n).fill({kind: 'slot'});

// ---------------------------------------------------------------- the widget
export default async function () {
    await Promise.all(['Fredoka', 'Nunito'].map(f => document.fonts.load(`600 40px ${f}`))).catch(() => null);
    const now = new Date(), today = now.toISOString().slice(0, 10), on = challenge(), first = on(today), dict = await words();
    const saved = read('game', null), G = saved?.chain?.length && !saved.done ? saved : null;
    const kit = G?.kit && !G.kit.classic ? G.kit : null;
    const v = K.view(), stats = read('stats', {});

    const pictures = {}, puzzle = dict && wordsOf(dict, today);
    if (G) {
        const n = G.start.length, from = Math.max(0, G.chain.length - n + 2);
        const rows = G.chain.map((word, i) => ({word, prev: G.chain[i - 1], kind: i === G.chain.length - 1 ? 'now' : i ? '' : 'first'})).slice(from);
        pictures.game = await ladder([...rows, ...slots(n - 1 - rows.length), {word: G.target, kind: 'end'}], G.target);
    } else {
        const sample = t('example').map((word, i, all) => ({word: word.toLowerCase(), prev: all[i - 1]?.toLowerCase(), kind: i ? '' : 'first'}));
        pictures.next = await ladder([...sample, ...slots(2)]);
        if (puzzle && first.done) pictures.solved = await ladder([{word: puzzle.start, kind: 'first'}, {kind: 'hop'}, ...Array(puzzle.start.length - 3).fill({kind: 'none'}), {word: puzzle.target, kind: 'won'}]);
        else if (puzzle) pictures.today = await ladder([{word: puzzle.start, kind: 'now'}, ...slots(puzzle.start.length - 2), {word: puzzle.target, kind: 'end'}]);
    }

    /** The game in progress: how many words, and how far along a chain of the minimum length that is. */
    const game = () => {
        const used = G.chain.length - 1;
        const name = !kit ? t(G.level) : kit.mode === 'level' ? kt('level_n', {n: kit.level}) : K.tierName(kit.tier);
        return {
            title: t('continue_game'), note: read('settings', {}).timer === false ? name : `${name} · ${time(G.elapsed)}`,
            big: {value: String(used), text: w('words', {n: used, m: G.min})}, progress: Math.round(Math.min(used, G.min) * 100 / (G.min + 1)) / 100, picture: 'game',
        };
    };

    const more = [];
    if (K.signedIn()) {
        const n = v.maxLevel + 1;
        if (n <= C.rules.levels) more.push({title: kt('level_n', {n}), sub: K.tierName(K.levelTier(n)), label: kt('play'), tone: '', go: ''});
    } else if (!G) more.push({title: kt('mode_training'), sub: `${t(read('level', 'easy'))} · ${t('letters', {n: read('len', 5)})}`, label: kt('play'), tone: '', go: ''});
    if (stats.total) {
        const sum = k => Object.values(stats).reduce((a, x) => a + (x[k] || 0), 0);
        more.push({title: t('points'), sub: `${t('solved')} ${sum('solved')} · ${t('perfect')} ${sum('perfect')}`, label: stats.total.toLocaleString(lang()), tone: '', go: ''});
    }

    const frames = [];
    for (let n = 0; n <= 7; n++) {
        const day = later(today, n), s = n ? on(day) : first, begins = new Date(later(day, 1));
        const doing = kit?.mode === 'daily' && kit.day === day;
        const f = G ? game() : {title: w(s.done ? 'solved' : n ? 'fresh' : 'today'), picture: s.done ? 'solved' : n ? 'next' : 'today'};
        if (!G && !pictures[f.picture]) f.picture = 'next';
        if (!G && s.streak) {
            f.big = {value: String(s.streak), text: w('days', {n: s.streak}), tone: s.done ? 'ok' : 'warn'};
            if (s.week) f.week = s.week;
        }
        f.items = [{
            title: kt('mode_daily'),
            sub: s.done ? w('next', {t: begins.toLocaleTimeString(lang(), {hour: 'numeric', minute: '2-digit'})})
                : dict ? arrow(wordsOf(dict, day)) : kt('daily_sub', {tier: K.tierName(tierOf(day))}).split(' · ')[0],
            label: w(s.done ? 'done' : doing ? 'doing' : 'todo'), tone: s.done ? 'ok' : s.streak ? 'warn' : '', go: '',
        }, ...more];
        if (G && !doing) f.items.unshift({title: arrow(G), sub: '', label: t('total_points', {n: E.score(G.level, G.chain.length - 1, G.tips).points}), tone: '', go: ''});
        const same = frames.length && JSON.stringify({...frames.at(-1), from: 0}) === JSON.stringify({from: 0, ...f});
        if (!same) frames.push({from: (n ? new Date(day) : now).toISOString().slice(0, 19) + 'Z', ...f});
    }
    return {frames, pictures};
}
