/*
 * ThinkHop — what the widget of the home screen shows (../widgets/README.md): the mascot of the world the player is in, on
 * the levels around the one to play, and what it says about today's challenge or the game in progress. Never a question:
 * reading it here would give time to think without the clock. The app runs this in the page of the game each time it is
 * left: it only reads what the game keeps on the device, also without an account.
 */
const E = window.ThinkHopEngine, M = window.ThinkHopMascots, I = window.ThinkHopI18n, store = window.ThinkHopUI.store;
const t = I.t;

// What the game has no words for; the rest comes from its translations
const TEXTS = {
    en: {todo: 'To do', done: 'Done', doing: 'In progress', today: 'Today’s 10 questions', solved: 'Done for today', days: 'days in a row', days_one: 'day in a row', right: '{n} right so far', levels: 'Levels passed'},
    it: {todo: 'Da fare', done: 'Fatta', doing: 'In corso', today: 'Le 10 domande di oggi', solved: 'Fatta per oggi', days: 'giorni di fila', days_one: 'giorno di fila', right: '{n} giuste finora', right_one: '{n} giusta finora', levels: 'Livelli superati'},
    es: {todo: 'Pendiente', done: 'Hecho', doing: 'En curso', today: 'Las 10 preguntas de hoy', solved: 'Hecho por hoy', days: 'días seguidos', days_one: 'día seguido', right: '{n} aciertos de momento', right_one: '{n} acierto de momento', levels: 'Niveles superados'},
    fr: {todo: 'À faire', done: 'Fait', doing: 'En cours', today: 'Les 10 questions du jour', solved: 'Fait pour aujourd’hui', days: 'jours d’affilée', days_one: 'jour d’affilée', right: '{n} bonnes réponses', right_one: '{n} bonne réponse', levels: 'Niveaux réussis'},
    de: {todo: 'Offen', done: 'Geschafft', doing: 'Läuft', today: 'Die 10 Fragen von heute', solved: 'Für heute geschafft', days: 'Tage in Folge', days_one: 'Tag in Folge', right: 'Bisher {n} richtig', levels: 'Geschaffte Level'},
};
/** A text of the table, in the form that goes with the number n. */
const w = (key, n = 0) => {
    const T = TEXTS[I.getLang()] || TEXTS.en;
    return (T[key + '_' + new Intl.PluralRules(I.getLang()).select(n)] || T[key]).replace('{n}', n);
};
const number = n => n.toLocaleString(I.getLang());

// ---------------------------------------------------------------- the picture
const SIZE = 440;
// The colours of style.css; the lines of the squared paper are already mixed with it
const LIGHT = {bg: '#FFFBF2', grid: '#F0EAF0', surface: '#FFFFFF', locked: '#F6F1E4', line: '#1B1640', shadow: '#1B1640', text: '#1B1640', muted: '#625C7E', accent: '#FFD23F', onAccent: '#1B1640', off: '#E9E2D0', star: '#F59E0B', ok: '#0F7A4F', okBg: '#CFF7E3', primary: '#5B3FD6', wrong: '#C41E2D'};
const DARK = {bg: '#141127', grid: '#201D32', surface: '#1F1A3A', locked: '#1A1631', line: '#575082', shadow: '#000000', text: '#F3F0FF', muted: '#B3ACD3', accent: '#FFD23F', onAccent: '#1B1640', off: '#3A3266', star: '#F59E0B', ok: '#4EE0A4', okBg: '#123F31', primary: '#B7A4FF', wrong: '#FF7A85'};

/**
 * A PNG of few colours, a third of the size of the one the browser writes: the most used ones (at most 64) make the
 * palette, and every other shade, at the edge of a line, becomes the nearest of them.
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

/** A mascot of the game as an image, large enough for the picture. */
async function mascot(id, mood) {
    const img = new Image();
    img.src = 'data:image/svg+xml,' + encodeURIComponent(M.svg(id, mood).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="608" height="640"'));
    await img.decode();
    return img;
}

/** A box of the game: an outline in ink and a hard shadow. */
function box(c, P, x, y, wide, high, r, fill, shadow) {
    c.beginPath();
    c.roundRect(x + 5, y + 5, wide, high, r);
    c.fillStyle = P.shadow;
    if (shadow) c.fill();
    c.beginPath();
    c.roundRect(x, y, wide, high, r);
    c.fillStyle = fill;
    c.fill();
    c.strokeStyle = P.line;
    c.stroke();
}

/**
 * The mascot of the world on the levels around the one to play, with the stars won, as in the map of the game.
 * says: '?' (the challenge of the day waits), '✓' (done), how far the game in progress is or '♥2' for the lives left.
 */
async function picture(st, stage, mood, says) {
    const img = await mascot(M.IDS[Math.floor((stage - 1) / E.WORLD) % M.IDS.length], mood);
    const one = P => {
        const cv = document.createElement('canvas'), c = cv.getContext('2d', {willReadFrequently: true});
        cv.width = cv.height = SIZE;
        c.roundRect(0, 0, SIZE, SIZE, 40);
        c.clip();
        c.fillStyle = P.bg;
        c.fillRect(0, 0, SIZE, SIZE);
        c.fillStyle = P.grid;
        for (let i = 27; i < SIZE; i += 43) {
            c.fillRect(i, 0, 2, SIZE);
            c.fillRect(0, i, SIZE, 2);
        }
        c.lineWidth = 5;
        c.lineJoin = 'round';
        c.textAlign = 'center';

        const first = Math.max(1, Math.min(stage - 1, E.STAGES - 3)), side = 88;
        for (let i = 0; i < 4; i++) {
            const n = first + i, x = 24 + i * 100, y = 326, now = n === stage, open = n <= st.unlocked;
            box(c, P, x, y, side, side, 20, now ? P.accent : open ? P.surface : P.locked, open);
            c.fillStyle = now ? P.onAccent : open ? P.text : P.muted;
            c.font = `800 ${n > 999 ? 32 : n > 99 ? 38 : 42}px Inter, system-ui, sans-serif`;
            c.fillText(n, x + side / 2, y + (open ? 50 : 59));
            for (let k = 0; open && k < 3; k++) {
                c.beginPath();
                c.arc(x + side / 2 + (k - 1) * 19, y + 69, 6.5, 0, 7);
                c.fillStyle = k < (st.stages[n] || 0) ? now ? P.onAccent : P.star : now ? '#E0B31F' : P.off;
                c.fill();
            }
        }

        if (P === DARK) { // its outline is dark ink: a lighter one around it, or on the blackboard the thin legs are lost
            c.shadowColor = P.line;
            for (let i = 0; i < 8; i++) {
                c.shadowOffsetX = Math.cos(i * Math.PI / 4) * 4;
                c.shadowOffsetY = Math.sin(i * Math.PI / 4) * 4;
                c.drawImage(img, 14, 26, 288, 303);
            }
            c.shadowColor = 'transparent';
        }
        c.drawImage(img, 14, 26, 288, 303);

        const wide = says.length > 1 ? 150 : 116, x = SIZE - 28 - wide, y = 40, fill = says === '✓' ? P.okBg : P.surface;
        box(c, P, x, y, wide, 104, 24, fill, true);
        c.beginPath(); // the tail, towards the mascot
        c.moveTo(x + 22, y + 102);
        c.lineTo(x + 2, y + 136);
        c.lineTo(x + 56, y + 102);
        c.fillStyle = fill;
        c.fill();
        c.stroke();
        c.fillRect(x + 20, y + 95, 38, 7);
        if (says === '✓') {
            c.beginPath();
            c.moveTo(x + 32, y + 54);
            c.lineTo(x + 51, y + 73);
            c.lineTo(x + 86, y + 34);
            c.lineWidth = 14;
            c.lineCap = 'round';
            c.strokeStyle = P.ok;
            c.stroke();
        } else if (says[0] === '♥') {
            c.fillStyle = P.wrong;
            c.beginPath();
            c.moveTo(x + 50, y + 80);
            c.bezierCurveTo(x - 6, y + 46, x + 24, y + 8, x + 50, y + 38);
            c.bezierCurveTo(x + 76, y + 8, x + 106, y + 46, x + 50, y + 80);
            c.fill();
            c.fillStyle = P.text;
            c.font = '800 62px Inter, system-ui, sans-serif';
            c.fillText(says.slice(1), x + 112, y + 74);
        } else {
            c.fillStyle = P.primary;
            c.font = `800 ${says.length > 3 ? 48 : says.length > 1 ? 62 : 84}px Inter, system-ui, sans-serif`;
            c.fillText(says, x + wide / 2, y + (says.length > 3 ? 69 : says.length > 1 ? 74 : 82));
        }
        return png(cv);
    };
    return {light: await one(LIGHT), dark: await one(DARK)};
}

// ---------------------------------------------------------------- the widget
export default async function () {
    await document.fonts.load('800 40px Inter').catch(() => null);
    const now = new Date(), today = E.dayText(now), games = window.ThinkHopAccount.games(), st = E.stats(games, today);
    // As in the home of the game: a challenge left halfway is lost when its day ends
    const valid = G => G?.v === 2 && G.questions?.length && (G.mode !== 'daily' || G.day === today) ? G : null;
    const G = valid(store.get('saved')), doing = !st.dailyDone && (G?.mode === 'daily' ? G : valid(store.get('daily_saved')));
    const level = st.unlocked, world = Math.floor((level - 1) / E.WORLD) + 1;

    const pictures = {};
    let game;
    if (G) {
        const n = G.index + 1, all = G.mode === 'survival' ? 0 : G.questions.length;
        const name = G.mode === 'level' ? `${t('level_n', {n: G.stage})} · ${t('world_n', {n: Math.floor((G.stage - 1) / E.WORLD) + 1})}` : G.mode === 'difficulty' ? t('diff_mode_' + G.diffKey) : t('mode_' + G.mode);
        pictures.game = await picture(st, G.stage || level, 'think', all ? `${n}/${all}` : '♥' + G.lives);
        game = {
            title: t('continue_game'), note: name,
            big: all ? {value: `${n}/${all}`, text: t('question_n', {n: ''}).trim() + (G.correct ? ' · ' + w('right', G.correct) : '')}
                : {value: String(G.score), text: `${t('total_points', {n: ''}).trim()} · ${t('lives_left', {n: G.lives})}`},
            picture: 'game',
        };
        if (all) game.progress = Math.round((G.index + !!G.answered) * 100 / all) / 100;
    } else if (st.dailyDone) pictures.done = await picture(st, level, 'happy', '✓');
    if (!G || G.mode === 'daily') pictures.todo = await picture(st, level, 'think', '?');

    const more = [];
    if (G?.mode !== 'level') more.push({title: t('level_n', {n: level}), sub: `${t('world_n', {n: world})} · ${t(E.worldTier(world))}`, label: t('play'), tone: '', go: ''});
    const passed = Object.keys(st.stages).length;
    if (passed) more.push({title: w('levels'), sub: t('total_points', {n: number(st.balance)}), label: `${number(passed)}/${number(E.STAGES)}`, tone: '', go: ''});

    const frames = [];
    for (let n = 0; n <= 7; n++) {
        // A day begins at midnight where the player is
        const begins = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n), day = E.dayText(begins), s = n ? E.stats(games, day) : st;
        const playing = game && (!n || G.mode !== 'daily'), open = !n && doing;
        const f = playing ? {...game} : {title: w(s.dailyDone ? 'solved' : 'today'), picture: s.dailyDone ? 'done' : 'todo'};
        if (!playing && s.streak) {
            const days = new Set(games.filter(g => g.mode === 'daily').map(g => g.day));
            f.big = {value: String(s.streak), text: w('days', s.streak), tone: s.dailyDone ? 'ok' : 'warn'};
            f.week = [6, 5, 4, 3, 2, 1, 0].map(i => +days.has(E.dayText(new Date(begins.getFullYear(), begins.getMonth(), begins.getDate() - i))));
        }
        const score = s.dailyDone && games.filter(g => g.mode === 'daily' && g.day === day).pop().score;
        f.items = [{
            title: t('mode_daily'),
            // "10 questions", from the sentence that begins so in every language
            sub: s.dailyDone ? t('total_points', {n: number(score)}) : open ? t('question_of', {n: doing.index + 1, m: doing.questions.length}) : t('mode_daily_text').split(',')[0],
            label: w(s.dailyDone ? 'done' : open ? 'doing' : 'todo'), tone: s.dailyDone ? 'ok' : s.streak ? 'warn' : '', go: '',
        }, ...more];
        const same = frames.length && JSON.stringify({...frames.at(-1), from: 0}) === JSON.stringify({from: 0, ...f});
        if (!same) frames.push({from: (n ? begins : now).toISOString().slice(0, 19) + 'Z', ...f});
    }
    return {frames, pictures};
}
