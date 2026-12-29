/*
 * FaceGuess — what the widget of the apps says (the contract: ../widgets/README.md). The app runs it in the page of the game
 * each time it is left; it only reads, nothing is written and nothing is asked to the server.
 *
 * A game: the faces still standing. Never which one is the secret character of the player, that is in the page too: a widget is
 * seen by whoever is near, the opponent of a game in person first of all. There is no daily challenge here: otherwise it says
 * what is next to play, and the picture is a new group of faces each time.
 */
const K = window.GameKit, kt = K.ui.t; // the words of the kit, in the language of the game
/** A game lives only in the page, and a phone closes an app left behind: after a while the widget no longer promises it. */
const KEPT = 2 * 36e5, KEPT_ONLINE = 10 * 60e3;

const W = {
    en: {who: 'Who is it?', left: 'Faces left', foe: 'Opponent’s turn', won: 'Games won'},
    it: {who: 'Chi è?', left: 'Volti rimasti', foe: 'Turno dell’avversario', won: 'Partite vinte'},
    es: {who: '¿Quién se esconde?', left: 'Caras que quedan', foe: 'Turno del rival', won: 'Partidas ganadas'},
    fr: {who: 'Devine le visage', left: 'Visages restants', foe: 'Tour de l’adversaire', won: 'Parties gagnées'},
    de: {who: 'Wer steckt dahinter?', left: 'Übrige Gesichter', foe: 'Gegner ist dran', won: 'Gewonnene Spiele'},
    pt: {who: 'Quem está aí?', left: 'Rostos restantes', foe: 'Vez do adversário', won: 'Partidas vencidas'},
    zh: {who: '这是谁？', left: '剩余人物', foe: '轮到对手', won: '获胜局数'},
    ru: {who: 'Кто это?', left: 'Осталось лиц', foe: 'Ход соперника', won: 'Победы'},
    ar: {who: 'من هو؟', left: 'الوجوه المتبقية', foe: 'دور الخصم', won: 'المباريات الفائزة'},
};
const tx = k => (W[currentLang] || W.en)[k];

const iso = ms => new Date(ms).toISOString().slice(0, 19) + 'Z';

// ---------------------------------------------------------------- the lines
const line = (title, sub, label) => ({title, sub, label: String(label), tone: '', go: ''});

/** What there is to go on with: the levels (with an account), the record of Survival, the games won, or the ways to begin. */
function others() {
    const v = K.view(), levels = GAMEKIT.rules.levels, out = [];
    if (K.signedIn() && v.maxLevel < levels) out.push(line(kt('level_n', {n: v.maxLevel + 1}), K.tierName(K.levelTier(v.maxLevel + 1)), `${v.maxLevel}/${levels}`));
    if (!v.wins) out.push(line(kt('mode_training'), [1, 2, 3].map(K.tierName).join(' · '), ''));
    out.push(line(kt('mode_survival'), kt('survival_sub'), v.survivalBest ? kt('rounds_n', {n: v.survivalBest}) : ''));
    if (v.wins) out.push(line(tx('won'), '', v.wins));
    if (out.length < 3) out.push(line(t('mode_inperson'), t('mode_inperson_desc'), ''));
    return out;
}

/** The game on the screen, or null: not one that is over, nor one that waits for an opponent. */
const current = () => (gameState.status === 'playing' && gameState.cards.length && (gameState.mode !== 'solo' || Solo.active()) ? gameState : null);

const standing = s => s.cards.filter(c => !c.is_hidden);

function gameFrame(s) {
    const solo = s.mode === 'solo', mine = s.currentTurn === s.slot; // never the name of who plays: a widget is seen by everybody
    const name = solo ? `${t('cpu_name')} · ${$('solo-badge').textContent}` : t(s.mode === 'inperson' ? 'mode_inperson' : 'mode_online');
    return {
        title: mine ? t('your_turn') : solo ? t('cpu_turn') : tx('foe'), note: '', tone: '', picture: 'faces',
        items: [line(tx('left'), name, `${standing(s).length}/${s.cards.length}`), ...others()].slice(0, 4), go: '',
    };
}

const idleFrame = picture => ({title: tx('who'), note: '', tone: '', picture, items: others().slice(0, 4), go: ''});

// ---------------------------------------------------------------- the pictures
const SIZE = 440;

/** The drawing of the game for each face, ready for the canvas. */
const portraits = faces => Promise.all(faces.map(face => new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error('picture'));
    i.src = 'data:image/svg+xml,' + encodeURIComponent(renderCharacterSVG(face).replace('<svg ', '<svg width="200" height="200" '));
})));

/** A card face down, as in the game: a question mark on its back. */
function back(g, x, y, u) {
    const fill = g.createLinearGradient(x, y, x + u, y + u);
    fill.addColorStop(0, '#6C5CE7');
    fill.addColorStop(1, '#3A2E92');
    g.fillStyle = fill;
    g.fillRect(x, y, u, u);
    g.fillStyle = '#FFD95A';
    g.font = `900 ${Math.round(u * 0.66)}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.direction = 'ltr';
    g.fillText('?', x + u / 2, y + u * 0.53);
}

/** cols × cols cards; a card without a face is face down. */
async function cards(cols, faces) {
    const out = {}, gap = 40 / cols, edge = 18, u = (SIZE - 2 * edge - (cols - 1) * gap) / cols;
    for (const [look, colour, rim] of [['light', '#DAD5F6', '#FFFFFF'], ['dark', '#1A1A2E', '#6A62A8']]) {
        const c = document.createElement('canvas'), g = c.getContext('2d');
        c.width = c.height = SIZE;
        g.beginPath();
        g.roundRect(0, 0, SIZE, SIZE, 40);
        g.clip();
        g.fillStyle = colour;
        g.fillRect(0, 0, SIZE, SIZE);
        for (let i = 0; i < cols * cols; i++) {
            const x = edge + (i % cols) * (u + gap), y = edge + Math.floor(i / cols) * (u + gap);
            g.save();
            g.beginPath();
            g.roundRect(x, y, u, u, u * 0.16);
            g.clip();
            if (faces[i]) g.drawImage(faces[i], x, y, u, u);
            else back(g, x, y, u);
            g.restore();
            g.strokeStyle = rim;
            g.lineWidth = 12 / cols;
            g.beginPath();
            g.roundRect(x, y, u, u, u * 0.16);
            g.stroke();
        }
        out[look] = await png(g);
    }
    return out;
}

/**
 * The canvas as a PNG of 256 colours at most: the one of toDataURL is twice the 30 kB a picture of a widget may weigh, for
 * the shades of the faces. The most frequent colours make the palette, the others become the nearest of them.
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
    if (file.length > 3e4 && colours > 32) return png(g, colours / 2); // sixteen faces can weigh too much
    return 'data:image/png;base64,' + btoa(text);
}

// ---------------------------------------------------------------- the answer
export default async function widget() {
    const now = Date.now(), game = current(), frames = [], pictures = {};
    if (game) {
        // the faces left, large as soon as they are few; the places left over are cards face down
        const left = standing(game), cols = left.length > 9 ? 4 : left.length > 4 ? 3 : 2;
        frames.push({from: iso(now), ...gameFrame(game)});
        pictures.faces = await cards(cols, await portraits(left.slice(0, cols * cols).map(c => c.card_data)));
    }
    frames.push({from: iso(game ? now + (game.mode === 'solo' ? KEPT : KEPT_ONLINE) : now), ...idleFrame('guess')});

    // three people nobody has to guess, and who is still to be found
    const group = [];
    while (group.length < 3) {
        const face = Solo.randomFace();
        if (group.every(x => x.hairColor !== face.hairColor && x.skinTone !== face.skinTone && x.hairStyle !== face.hairStyle)) group.push(face);
    }
    pictures.guess = await cards(2, await portraits(group));
    return {frames, pictures};
}
