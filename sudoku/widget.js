/*
 * Sudoku — what the widget of the home screen shows (../widgets/README.md): the grid of the game in progress with the
 * numbers put in so far, otherwise the grid of today's challenge. The app runs this in the page of the game each time it
 * is left: it only reads what the game keeps on the device.
 */
const E = window.SudokuEngine, K = window.GameKit, C = window.GAMEKIT;
const t = window.SudokuI18n.t, kt = K.ui.t;

// What the game has no words for. The rest comes from its translations and from the ones of the kit
const TEXTS = {
    en: {todo: 'To do', done: 'Done', doing: 'In progress', today: 'Today’s grid', fresh: 'A new grid', solved: 'Done for today', next: 'Next: {t}', left: '{n} cells left', left_one: '{n} cell left', days: 'days in a row', days_one: 'day in a row'},
    it: {todo: 'Da fare', done: 'Fatta', doing: 'In corso', today: 'La griglia di oggi', fresh: 'Una nuova griglia', solved: 'Fatta per oggi', next: 'Prossima: {t}', left: 'Mancano {n} celle', left_one: 'Manca {n} cella', days: 'giorni di fila', days_one: 'giorno di fila'},
    es: {todo: 'Pendiente', done: 'Hecho', doing: 'En curso', today: 'La cuadrícula de hoy', fresh: 'Una nueva cuadrícula', solved: 'Hecho por hoy', next: 'Próximo: {t}', left: 'Faltan {n} celdas', left_one: 'Falta {n} celda', days: 'días seguidos', days_one: 'día seguido'},
    fr: {todo: 'À faire', done: 'Fait', doing: 'En cours', today: 'La grille du jour', fresh: 'Une nouvelle grille', solved: 'Fait pour aujourd’hui', next: 'Prochain : {t}', left: 'Encore {n} cases', left_one: 'Encore {n} case', days: 'jours d’affilée', days_one: 'jour d’affilée'},
    de: {todo: 'Offen', done: 'Geschafft', doing: 'Läuft', today: 'Das Gitter von heute', fresh: 'Ein neues Gitter', solved: 'Für heute geschafft', next: 'Nächste: {t}', left: 'Noch {n} Zellen', left_one: 'Noch {n} Zelle', days: 'Tage in Folge', days_one: 'Tag in Folge'},
    pt: {todo: 'A fazer', done: 'Feito', doing: 'Em andamento', today: 'A grade de hoje', fresh: 'Uma nova grade', solved: 'Feito por hoje', next: 'Próximo: {t}', left: 'Faltam {n} células', left_one: 'Falta {n} célula', days: 'dias seguidos', days_one: 'dia seguido'},
    zh: {todo: '待完成', done: '已完成', doing: '进行中', today: '今日盘面', fresh: '新的盘面', solved: '今日已完成', next: '下一题：{t}', left: '还剩 {n} 格', days: '天不间断'},
    ru: {todo: 'Не решена', done: 'Решена', doing: 'Начата', today: 'Сетка дня', fresh: 'Новая сетка', solved: 'На сегодня всё', next: 'Следующая: {t}', left: 'Осталось клеток: {n}', left_one: 'Осталась {n} клетка', days: 'дней подряд', days_one: 'день подряд', days_few: 'дня подряд'},
    ar: {todo: 'لم يُنجز بعد', done: 'أُنجز', doing: 'قيد اللعب', today: 'شبكة اليوم', fresh: 'شبكة جديدة', solved: 'أُنجز تحدي اليوم', next: 'التالي: {t}', left: 'الخانات المتبقية: {n}', left_one: 'بقيت خانة واحدة', days: 'يوم على التوالي', days_two: 'يومان على التوالي', days_few: 'أيام على التوالي', days_many: 'يومًا على التوالي'},
};
const lang = () => window.SudokuI18n.getLang();
/** A text of the table, in the form that goes with the number n. */
const w = (key, v = {}) => {
    const T = TEXTS[lang()] || TEXTS.en;
    return (T[key + '_' + new Intl.PluralRules(lang()).select(v.n ?? 0)] || T[key]).replace(/\{(\w)\}/g, (_, k) => v[k]);
};

const read = (key, none) => {
    try {
        return JSON.parse(localStorage.getItem('sudoku.' + key)) ?? none;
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

// ---------------------------------------------------------------- the pictures
const SIZE = 440;
// The colours of style.css
const LIGHT = {surface: '#FFFFFF', line: '#CBD5E4', strong: '#334155', given: '#0F172A', entered: '#2563EB', wrong: '#DC2626', soft: '#E8EFFC', okBg: '#DCFCE7', ok: '#16A34A'};
const DARK = {surface: '#121A2C', line: '#2A3854', strong: '#8EA2C4', given: '#E5ECF8', entered: '#7DB4FF', wrong: '#F87171', soft: '#17233B', okBg: '#12321F', ok: '#4ADE80'};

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
 * palette, and every other shade, at the edge of a digit, becomes the nearest of them.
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

const EDGE = 10; // the border: the cells keep their digits off the round corners

/** Lines of a grid of n cells, a thick one every `box`. Returns the side of a cell. */
function lines(c, P, n, box) {
    const cell = (SIZE - 2 * EDGE) / n;
    for (const thick of [false, true]) {
        c.fillStyle = thick ? P.strong : P.line;
        const px = thick ? 5 : 2;
        for (let i = 1; i < n; i++) if ((i % box === 0) === thick) {
            const at = Math.round(EDGE + i * cell - px / 2);
            c.fillRect(at, 0, px, SIZE);
            c.fillRect(0, at, SIZE, px);
        }
    }
    c.beginPath();
    c.roundRect(3, 3, SIZE - 6, SIZE - 6, 37);
    c.lineWidth = 6;
    c.strokeStyle = P.strong;
    c.stroke();
    return cell;
}

function digit(c, text, x, y, px, color, weight) {
    c.font = `${weight} ${px}px Nunito, system-ui, sans-serif`;
    c.fillStyle = color;
    c.fillText(text, x, y + px * 0.35);
}

/** The whole grid, as the game shows it: the given digits and the ones put in. */
const grid = (puzzle, values) => picture((c, P) => {
    const wrong = read('settings', {}).conflicts === false ? new Set() : E.conflicts(values);
    c.fillStyle = P.surface;
    c.fillRect(0, 0, SIZE, SIZE);
    const cell = lines(c, P, 9, 3);
    values.forEach((v, i) => {
        if (v) digit(c, v, EDGE + (E.COL(i) + 0.5) * cell, EDGE + (E.ROW(i) + 0.5) * cell, 37, puzzle[i] ? P.given : wrong.has(i) ? P.wrong : P.entered, puzzle[i] ? 800 : 900);
    });
});

/** One box seen from near, for when there is no grid to show: full, or still to fill with the pencil of the icon. */
const box = full => picture((c, P) => {
    c.fillStyle = full ? P.okBg : P.surface;
    c.fillRect(0, 0, SIZE, SIZE);
    if (!full) {
        c.fillStyle = P.soft;
        c.fillRect(SIZE / 3, SIZE / 3, SIZE / 3, SIZE / 3);
    }
    const cell = lines(c, P, 3, 3);
    [5, 3, 8, 1, 7, 6, 9, 2, 4].forEach((d, i) => {
        if (full || [0, 4, 6, 7].includes(i)) digit(c, d, EDGE + (i % 3 + 0.5) * cell, EDGE + (Math.floor(i / 3) + 0.5) * cell, 108, full ? P.ok : i === 4 ? P.entered : P.given, 800);
    });
    if (full) return;
    c.translate(292, 218);
    c.rotate(Math.PI / 4);
    c.lineWidth = 9;
    c.strokeStyle = P.entered;
    c.beginPath();
    c.roundRect(-21, -158, 42, 122, 10);
    c.fillStyle = '#FBBF24';
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(-21, -36);
    c.lineTo(0, 2);
    c.lineTo(21, -36);
    c.closePath();
    c.fillStyle = '#FDE7C2';
    c.fill();
    c.stroke();
});

/** The grid that everyone has on that day, made as the kit asks the game to make it. */
function gridOf(day) {
    const diff = (tierOf(day) + 0.5) / 7;
    return K.seeded(K.hash('sudoku:daily:' + day), () => E.generate({clues: Math.round(42 - diff * 19), singles: diff < 0.5})).puzzle;
}

// ---------------------------------------------------------------- the widget
export default async function () {
    await document.fonts.load('800 37px Nunito').catch(() => null);
    const now = new Date(), today = now.toISOString().slice(0, 10), on = challenge(), first = on(today);
    const saved = read('game', null), G = saved && saved.puzzle?.length === 81 && !saved.done ? saved : null;
    const kit = G?.kit && !G.kit.classic ? G.kit : null;
    const v = K.view(), stats = read('stats', {}), level = G && !kit ? G.level : read('level', 'medium');

    const pictures = G ? {game: await grid(G.puzzle, G.values)} : {next: await box(false)};
    if (!G) {
        if (first.done) pictures.solved = await box(true);
        else {
            const puzzle = gridOf(today);
            pictures.today = await grid(puzzle, puzzle);
        }
    }

    /** The game in progress: how much of what was empty has a number. Whether the numbers are right is not said. */
    const game = () => {
        const empty = G.puzzle.filter(x => !x).length, left = G.values.filter(x => !x).length, percent = Math.floor((empty - left) * 100 / empty);
        const name = !kit ? t(G.level) : kit.mode === 'level' ? kt('level_n', {n: kit.level}) : K.tierName(kit.tier);
        return {
            title: t('continue_game'), note: read('settings', {}).timer === false ? name : `${name} · ${time(G.elapsed)}`,
            big: {value: percent + '%', text: w('left', {n: left})}, progress: percent / 100, picture: 'game',
        };
    };

    const more = [];
    if (K.signedIn()) {
        const n = v.maxLevel + 1;
        if (n <= C.rules.levels) more.push({title: kt('level_n', {n}), sub: K.tierName(K.levelTier(n)), label: kt('play'), tone: '', go: ''});
    } else if (v.lessons.length < C.lessons) {
        more.push({title: kt('mode_learn'), sub: kt('learn_sub', {n: v.lessons.length, of: C.lessons}), label: kt(v.lessons.length ? 'continue' : 'start'), tone: '', go: ''});
    }
    if (stats[level]?.best != null) more.push({title: t('best'), sub: t(level), label: time(stats[level].best), tone: '', go: ''});
    else if (!G) more.push({title: kt('mode_training'), sub: t(level), label: kt('play'), tone: '', go: ''});

    const frames = [];
    for (let n = 0; n <= 7; n++) {
        const day = later(today, n), s = n ? on(day) : first, begins = new Date(later(day, 1));
        const doing = kit?.mode === 'daily' && kit.day === day;
        const f = G ? game() : {title: w(s.done ? 'solved' : n ? 'fresh' : 'today'), picture: s.done ? 'solved' : n ? 'next' : 'today'};
        if (!G && s.streak) {
            f.big = {value: String(s.streak), text: w('days', {n: s.streak}), tone: s.done ? 'ok' : 'warn'};
            if (s.week) f.week = s.week;
        }
        f.items = [{
            title: kt('mode_daily'),
            sub: s.done ? w('next', {t: begins.toLocaleTimeString(lang(), {hour: 'numeric', minute: '2-digit'})})
                : G && s.streak ? kt('daily_streak', {n: s.streak}) : kt('daily_sub', {tier: K.tierName(tierOf(day))}).split(' · ')[0],
            label: w(s.done ? 'done' : doing ? 'doing' : 'todo'), tone: s.done ? 'ok' : s.streak ? 'warn' : '', go: '',
        }, ...more];
        const same = frames.length && JSON.stringify({...frames.at(-1), from: 0}) === JSON.stringify({from: 0, ...f});
        if (!same) frames.push({from: (n ? new Date(day) : now).toISOString().slice(0, 19) + 'Z', ...f});
    }
    return {frames, pictures};
}
