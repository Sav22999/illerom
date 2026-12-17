/*
 * FaceGuess against the computer: the Levels, Survival and Training of GameKit, played entirely in the browser.
 *
 * The seed of the session gives the board, the two secret faces and who starts, so the same level is the same game
 * for everyone. The difficulty (diff, 0…1) gives the size of the board (12 → 28 faces), how much the faces look alike
 * (each feature keeps fewer values on the board) and how sharp the computer is (random questions → the question that
 * splits its faces best; careless → exact; and whether it gambles on a guess when you are about to win).
 * The computer asks the same questions as the player and every answer is worked out from the faces: nobody can lie.
 */
const Solo = (function () {
    'use strict';

    const MALE = ['James', 'Oliver', 'Liam', 'Noah', 'Ethan', 'Mason', 'Lucas', 'Aiden', 'Jack', 'Henry', 'Leo', 'Oscar', 'Max', 'Felix',
        'Hugo', 'Kai', 'Ravi', 'Marco', 'Kenji', 'Sven', 'Diego', 'Andre', 'Pavel', 'Finn', 'Theo', 'Milo', 'Omar', 'Tariq'];
    const FEMALE = ['Emma', 'Olivia', 'Sophia', 'Mia', 'Luna', 'Ella', 'Aria', 'Chloe', 'Lily', 'Zoe', 'Nora', 'Ivy', 'Maya', 'Ruby',
        'Leila', 'Yuna', 'Freya', 'Clara', 'Rosa', 'Priya', 'Nina', 'Jade', 'Iris', 'Wren', 'Sage', 'Amara', 'Lena', 'Ada'];

    const LONG_LOOSE = ['long-straight', 'wavy', 'long-curly'];
    const TIED = ['ponytail', 'bun', 'braids'];
    const COVERING_HATS = ['beanie', 'cap', 'fedora'];
    // A bald head under a hat could not be seen: a bald face never wears one (the other styles as in api/characters.php)
    const HAIR_NO_HAT = ['mohawk', 'spiky', 'bun', 'curly', 'bald'];
    const HAIR_NO_HEADBAND = ['bald', 'buzz', 'mohawk'];

    const COLORS = window.PALETTE || (typeof PALETTE !== 'undefined' ? PALETTE : {hair: {}, eye: {}, shirt: {}});
    const eyesSeen = c => c.glasses !== 'sunglasses';
    const hasHair = c => c.hairStyle !== 'bald';

    // ---------------------------------------------------------------- the questions (the same for both players)
    /** id, group, the true answer for a face, and a colour to show next to it. */
    const QUESTIONS = [
        {id: 'woman', g: 'face', test: c => c.gender === 'female'},
        ...['black', 'brown', 'blonde', 'red', 'gray', 'white'].map(v => ({id: 'hair_' + v, g: 'hair', dot: COLORS.hair[v], test: c => hasHair(c) && c.hairColor === v})),
        {id: 'bald', g: 'hair', test: c => c.hairStyle === 'bald'},
        {id: 'hair_long', g: 'hair', test: c => LONG_LOOSE.includes(c.hairStyle)},
        {id: 'hair_tied', g: 'hair', test: c => TIED.includes(c.hairStyle)},
        {id: 'hair_curly', g: 'hair', test: c => c.hairStyle === 'curly' || c.hairStyle === 'long-curly'},
        ...['brown', 'blue', 'green', 'hazel', 'gray'].map(v => ({id: 'eyes_' + v, g: 'eyes', dot: COLORS.eye[v], test: c => eyesSeen(c) && c.eyeColor === v})),
        {id: 'beard', g: 'face', test: c => c.facialHair === 'beard' || c.facialHair === 'goatee'},
        {id: 'mustache', g: 'face', test: c => ['mustache', 'goatee', 'beard'].includes(c.facialHair)},
        {id: 'stubble', g: 'face', test: c => c.facialHair === 'stubble'},
        {id: 'freckles', g: 'face', test: c => !!c.freckles},
        {id: 'lipstick', g: 'face', test: c => c.makeup === 'lipstick' || c.makeup === 'full'},
        {id: 'eyeshadow', g: 'face', test: c => eyesSeen(c) && (c.makeup === 'eyeshadow' || c.makeup === 'full')},
        {id: 'grin', g: 'face', test: c => c.mouth === 'grin'},
        {id: 'glasses', g: 'acc', test: c => c.glasses !== 'none'},
        {id: 'sunglasses', g: 'acc', test: c => c.glasses === 'sunglasses'},
        {id: 'hat_any', g: 'acc', test: c => c.hat !== 'none'},
        ...['beanie', 'cap', 'fedora', 'headband'].map(v => ({id: v, g: 'acc', test: c => c.hat === v})),
        {id: 'earrings', g: 'acc', test: c => c.earrings !== 'none'},
        ...['red', 'blue', 'green', 'yellow', 'purple', 'orange', 'black', 'white'].map(v => ({id: 'shirt_' + v, g: 'clothes', dot: COLORS.shirt[v], test: c => c.shirtColor === v})),
    ];
    const BY_ID = Object.fromEntries(QUESTIONS.map(q => [q.id, q]));
    const GROUPS = ['face', 'hair', 'eyes', 'acc', 'clothes'];

    /** What tells two faces apart: the answers to all the questions. Every face of a board has its own. */
    const signature = c => QUESTIONS.map(q => (q.test(c) ? 1 : 0)).join('');

    // ---------------------------------------------------------------- the difficulty
    function params(diff) {
        diff = Math.max(0, Math.min(1, +diff || 0));
        return {
            diff,
            size: 2 * Math.round(6 + 8 * diff),                 // 12 … 28 faces
            random: Math.max(0, Math.min(0.9, 0.9 - 1.5 * diff)), // chance of a random (but useful) question instead of the best one
            care: Math.min(1, 0.65 + 0.7 * diff),                // chance of really ruling out a face an answer excludes
            rash: Math.max(0, 0.35 - diff),                      // chance of a hasty guess with 2–3 faces left
            gamble: diff >= 0.75 ? 2 : diff >= 0.6 ? 1 : 0,      // guesses at once when you are about to win
            cpuMayStart: diff >= 0.45,                            // from Hard on, the computer starts half of the games
        };
    }

    // ---------------------------------------------------------------- the board
    const one = (rnd, a) => a[Math.floor(rnd() * a.length)];

    function shuffle(rnd, a) {
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(rnd() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function weighted(rnd, w) {
        const keys = Object.keys(w);
        let r = rnd() * keys.reduce((s, k) => s + w[k], 0);
        for (const k of keys) {
            r -= w[k];
            if (r < 0) return k;
        }
        return keys[0];
    }

    const even = list => Object.fromEntries(list.map(v => [v, 1]));
    const BASE = {
        faceShape: even(['round', 'oval', 'square', 'heart', 'long']),
        skinTone: even(['light', 'fair', 'medium', 'tan', 'brown', 'dark']),
        eyeColor: {brown: 40, blue: 20, green: 15, hazel: 15, gray: 10},
        eyebrows: even(['thin', 'medium', 'thick']),
        nose: even(['small', 'medium', 'large']),
        mouth: even(['smile', 'neutral', 'grin']),
        hairColor: {black: 28, brown: 28, blonde: 18, red: 10, gray: 10, white: 6},
        shirtColor: even(['red', 'blue', 'green', 'yellow', 'purple', 'orange', 'black', 'white']),
        glasses: {none: 62, round: 13, square: 13, sunglasses: 12},
        hat: {none: 68, beanie: 8, cap: 9, fedora: 7, headband: 8},
        maleHair: {short: 22, buzz: 12, curly: 12, bald: 10, spiky: 10, slicked: 14, 'side-part': 14, mohawk: 6},
        facialHair: {none: 42, stubble: 14, mustache: 14, beard: 20, goatee: 10},
        femaleHair: {'long-straight': 18, 'long-curly': 13, wavy: 13, bob: 14, ponytail: 12, bun: 10, pixie: 10, braids: 10},
        makeup: {none: 40, lipstick: 22, eyeshadow: 18, full: 20},
        earrings: {none: 45, studs: 20, hoops: 20, drops: 15},
    };
    /** How many values a feature keeps on the hardest boards (all of them on the easiest), and the one always kept. */
    const NARROW = {
        eyeColor: [2], mouth: [2], hairColor: [3], shirtColor: [3], glasses: [2, 'none'], hat: [2, 'none'],
        maleHair: [4], femaleHair: [4], facialHair: [3, 'none'], makeup: [2, 'none'], earrings: [2, 'none'],
    };

    function boardPools(rnd, diff) {
        const pools = {};
        for (const [k, w] of Object.entries(BASE)) {
            const all = Object.keys(w), rule = NARROW[k];
            if (!rule) {
                pools[k] = w;
                continue;
            }
            const keep = Math.max(rule[0], Math.round(all.length - (all.length - rule[0]) * diff));
            const chosen = rule[1] ? [rule[1]] : [];
            const rest = shuffle(rnd, all.filter(v => v !== rule[1]));
            while (chosen.length < keep) chosen.push(rest.shift());
            pools[k] = Object.fromEntries(chosen.map(v => [v, w[v]]));
        }
        return pools;
    }

    function makeFace(rnd, P, gender, name) {
        const c = {
            name, gender,
            faceShape: weighted(rnd, P.faceShape), skinTone: weighted(rnd, P.skinTone), eyeColor: weighted(rnd, P.eyeColor),
            eyebrows: weighted(rnd, P.eyebrows), nose: weighted(rnd, P.nose), mouth: weighted(rnd, P.mouth),
            hairColor: weighted(rnd, P.hairColor), shirtColor: weighted(rnd, P.shirtColor), glasses: weighted(rnd, P.glasses),
            hat: weighted(rnd, P.hat), freckles: rnd() < 0.15,
        };
        if (gender === 'male') {
            c.hairStyle = weighted(rnd, P.maleHair);
            c.facialHair = weighted(rnd, P.facialHair);
            c.makeup = 'none';
            c.earrings = rnd() < 0.12 ? 'studs' : 'none';
        } else {
            c.hairStyle = weighted(rnd, P.femaleHair);
            c.facialHair = 'none';
            c.makeup = weighted(rnd, P.makeup);
            c.earrings = weighted(rnd, P.earrings);
            if (c.hat === 'fedora' && rnd() < 0.5) c.hat = 'none';
        }
        fitHat(c);
        if (c.hairColor === 'white' && ['mohawk', 'spiky', 'pixie', 'braids'].includes(c.hairStyle)) c.hairColor = 'gray';
        return c;
    }

    /** A hat the hair cannot go with is taken off. */
    function fitHat(c) {
        if (COVERING_HATS.includes(c.hat) && HAIR_NO_HAT.includes(c.hairStyle)) c.hat = 'none';
        if (c.hat === 'headband' && HAIR_NO_HEADBAND.includes(c.hairStyle)) c.hat = 'none';
        return c;
    }

    /** A face at random, for the waiting screen: not from the board of a game. */
    const randomFace = () => makeFace(Math.random, BASE, Math.random() < 0.5 ? 'male' : 'female', '');

    /** The same face with one feature changed, among those that can be told at a glance (never the same one twice running). */
    function changeFace(c, last) {
        const man = c.gender === 'male';
        const pools = {
            hairStyle: man ? BASE.maleHair : BASE.femaleHair, hairColor: BASE.hairColor, skinTone: BASE.skinTone, shirtColor: BASE.shirtColor,
            faceShape: BASE.faceShape, mouth: BASE.mouth, eyebrows: BASE.eyebrows, glasses: even(Object.keys(BASE.glasses)),
            hat: even(Object.keys(BASE.hat)), [man ? 'facialHair' : 'makeup']: even(Object.keys(man ? BASE.facialHair : BASE.makeup)),
        };
        if (c.hairStyle === 'bald') delete pools.hairColor;
        for (let i = 0; i < 30; i++) {
            const part = one(Math.random, Object.keys(pools).filter(k => k !== last));
            const next = Object.assign({}, c, {[part]: one(Math.random, Object.keys(pools[part]).filter(v => v !== c[part]))});
            fitHat(next);
            if ((part === 'hat') === (next.hat === c.hat)) continue; // this hair and this hat do not go together
            return {face: next, part};
        }
        return {face: randomFace(), part: null};
    }

    /** The board of a seed: {faces, mine, theirs, starter}. Always the same for the same seed and difficulty. */
    function makeBoard(seed, diff, rngOf) {
        const rnd = rngOf(seed >>> 0);
        const p = params(diff);
        const P = boardPools(rnd, p.diff);
        const genders = shuffle(rnd, Array.from({length: p.size}, (_, i) => (i < p.size / 2 ? 'male' : 'female')));
        const names = {male: shuffle(rnd, MALE.slice()), female: shuffle(rnd, FEMALE.slice())};
        const faces = [], sigs = new Set();
        for (const g of genders) {
            const name = names[g].pop();
            let c, sig;
            // First with the narrow features of the board; if it cannot give a new face, with all of them
            for (let i = 0; i < 2000; i++) {
                c = makeFace(rnd, i < 80 ? P : BASE, g, name);
                sig = signature(c);
                if (!sigs.has(sig)) break;
            }
            sigs.add(sig);
            faces.push(c);
        }
        const mine = Math.floor(rnd() * faces.length);
        let theirs = Math.floor(rnd() * (faces.length - 1));
        if (theirs >= mine) theirs++;
        const starter = p.cpuMayStart && rnd() < 0.5 ? 'cpu' : 'me';
        return {faces, mine, theirs, starter};
    }

    // ---------------------------------------------------------------- reasoning (the computer's, and the tips)
    const yesCount = (q, faces, set) => set.reduce((n, i) => n + (q.test(faces[i]) ? 1 : 0), 0);

    /** The faces that fit every answer: answers = [{q, yes}]. */
    function consistent(faces, answers) {
        const out = [];
        for (let i = 0; i < faces.length; i++) if (answers.every(a => BY_ID[a.q].test(faces[i]) === a.yes)) out.push(i);
        return out;
    }

    /** The questions not asked yet that split the set the most evenly (the best ones first). */
    function bestQuestions(faces, set, asked) {
        let best = [], score = 0;
        for (const q of QUESTIONS) {
            if (asked.has(q.id)) continue;
            const y = yesCount(q, faces, set), s = Math.min(y, set.length - y);
            if (s > score) {
                score = s;
                best = [q];
            } else if (s === score && s > 0) best.push(q);
        }
        return best;
    }

    /** The question of the computer, or null when no question left can help. */
    function aiQuestion(faces, cand, asked, p, rnd) {
        const useful = QUESTIONS.filter(q => {
            if (asked.has(q.id)) return false;
            const y = yesCount(q, faces, cand);
            return y > 0 && y < cand.length;
        });
        if (!useful.length) return null;
        if (rnd() < p.random) return one(rnd, useful);
        return one(rnd, bestQuestions(faces, cand, asked));
    }

    /** The computer rules out the faces the answer excludes (a careless computer misses some; never the right one). */
    const aiNarrow = (faces, cand, q, yes, p, rnd) => cand.filter(i => q.test(faces[i]) === yes || rnd() >= p.care);

    /** Does the computer guess now? playerLeft: how many faces still fit the answers the player has had. */
    function aiWantsGuess(cand, playerLeft, p, rnd) {
        if (cand.length === 1) return true;
        if (p.gamble >= 1 && playerLeft === 1) return true;
        if (p.gamble >= 2 && playerLeft <= 2 && cand.length <= 3) return true;
        return cand.length <= 3 && rnd() < p.rash;
    }

    // ---------------------------------------------------------------- the game on the screen
    let G = null;
    let token = 0;
    const K = () => window.GameKit;

    function later(fn, ms) {
        const tok = token;
        setTimeout(() => {
            if (tok === token && G) fn();
        }, ms);
    }

    /** What the top bar says: "12 · Easy", "Round 3 · Medium", "Hard". */
    function label(s) {
        const name = K().tierName(s.tier);
        if (s.mode === 'level') return `${s.level} · ${name}`;
        if (s.mode === 'survival') return `${t('solo_round')} ${s.round + 1} · ${name}`;
        return name;
    }

    function start(session) {
        stop();
        if (gameState.token) { // a room still open (an invite, a rematch…): it is left first
            stopPolling();
            api('leave', {token: gameState.token});
            K().online.leave();
        }
        const p = params(session.diff);
        const b = makeBoard(session.seed >>> 0, p.diff, K().rng);
        G = {
            session, p, faces: b.faces, mine: b.mine, theirs: b.theirs, starter: b.starter,
            rnd: K().rng(((session.seed >>> 0) ^ 0x5bd1e995) >>> 0),
            myAnswers: [], cpuAnswers: [], cpuAsked: new Set(), cand: b.faces.map((_, i) => i),
            log: [], phase: b.starter === 'me' ? 'ask' : 'cpu', started: Date.now(), hints: 0,
            autoFlip: session.tier === 0, suggested: null,
        };
        resetGameUI();
        gameState = freshState();
        Object.assign(gameState, {
            mode: 'solo', status: 'playing', slot: 1, currentTurn: 0, myPosition: b.mine,
            cards: b.faces.map((c, i) => ({id: i, position: i, card_data: c, is_hidden: false})),
        });
        showScreen('game');
        applyModeUI();
        renderMyCardThumb();
        updateBoard();
        renderLog();
        render();
        setTimeout(() => openMyCard(), 450);
        showToast(t(G.starter === 'me' ? 'solo_starts_me' : 'solo_starts_cpu'));
        if (G.phase === 'cpu') later(cpuTurn, 1600);
    }

    /** The game is gone (back home, a new game, a room): no timer of it does anything any more. */
    function stop() {
        const pending = G && G.sendResult;
        token++;
        G = null;
        showModal('question-overlay', false);
        if (pending) pending(); // left during the short pause after the end: the result still counts
    }

    const active = () => !!G && G.phase !== 'over';
    const myTurn = () => !!G && (G.phase === 'ask' || G.phase === 'asked');

    function render() {
        if (!G) return;
        const mine = myTurn(), playerActs = mine || G.phase === 'last';
        gameState.currentTurn = playerActs ? 1 : 2;
        const ind = $('turn-indicator');
        ind.className = 'turn-indicator ' + (playerActs ? 'my-turn' : 'their-turn');
        ind.textContent = G.phase === 'over' ? '' : playerActs ? t('your_turn') : t('cpu_turn');
        ind.classList.toggle('hidden', G.phase === 'over');
        $('solo-badge').textContent = label(G.session);
        ['answer-section', 'ask-section', 'inperson-section'].forEach(id => $(id).classList.add('hidden'));
        $('solo-section').classList.toggle('hidden', !mine);
        $('lastchance-section').classList.toggle('hidden', G.phase !== 'last');
        const waiting = G.phase === 'cpu' || G.phase === 'cpulast';
        $('wait-section').classList.toggle('hidden', !waiting);
        if (waiting) $('wait-section').textContent = t(G.phase === 'cpulast' ? 'solo_cpu_last' : 'solo_cpu_thinking');
        if (G.phase === 'last') $('lastchance-title').textContent = t('solo_last_title');
        if (mine) {
            $('solo-label').textContent = t(G.phase === 'ask' ? 'solo_pick_label' : 'solo_asked_label');
            $('btn-solo-ask').classList.toggle('hidden', G.phase !== 'ask');
            $('btn-solo-end').classList.toggle('hidden', G.phase !== 'asked');
            $('btn-tip-best').disabled = G.phase !== 'ask';
            for (const kind of ['best', 'flip']) {
                const cost = K().tipCost(kind), pill = $('pill-' + kind);
                pill.textContent = cost || '';
                pill.classList.toggle('hidden', !cost);
            }
            $('solo-autoflip').classList.toggle('hidden', G.session.tier !== 0);
            $('autoflip-box').checked = G.autoFlip;
        }
        const left = $('solo-cpu-left');
        left.classList.toggle('hidden', G.phase === 'over');
        left.querySelector('span').textContent = G.cand.length === 1 ? t('cpu_left_one') : t('cpu_left', {n: G.cand.length});
        left.classList.toggle('danger', G.cand.length <= 2);
        $('side-score').innerHTML = `${escapeHtml(t('cpu_name'))}<strong>${G.cand.length}</strong>`;
        if (!playerActs && gameState.guessMode) exitGuessMode();
        requestAnimationFrame(fitBoard);
    }

    function renderLog() {
        if (!G) return;
        const log = $('question-log');
        const items = G.log.slice(-30);
        log.innerHTML = items.map(e => {
            const side = e.who === 'me' ? 'mine' : 'theirs';
            const who = `<span class="q-name">${escapeHtml(t(e.who === 'me' ? 'solo_you' : 'cpu_name'))}</span>`;
            if (e.guess !== undefined) {
                return `<div class="q-entry ${side} final">${who} ${escapeHtml(t('guessed'))} <strong>${escapeHtml(G.faces[e.guess].name)}</strong> — <span class="q-answer ${e.right ? 'yes' : 'no'}">${escapeHtml(t(e.right ? 'correct' : 'wrong'))}</span></div>`;
            }
            return `<div class="q-entry ${side}">${who}: “${escapeHtml(t('q_' + e.q))}” — <span class="q-answer ${e.yes ? 'yes' : 'no'}">${escapeHtml(t(e.yes ? 'yes' : 'no'))}</span></div>`;
        }).join('');
        const wrap = $('log-wrap');
        wrap.classList.toggle('empty', items.length === 0);
        $('side-log-empty').classList.toggle('hidden', items.length > 0);
        wrap.classList.toggle('has-more', items.length > 1);
        $('log-toggle-count').textContent = items.length;
        updateLogToggleLabel();
        log.scrollTop = log.scrollHeight;
    }

    // ---------------------------------------------------------------- the player's turn
    function renderPicker() {
        const asked = new Map(G.myAnswers.map(a => [a.q, a.yes]));
        $('q-groups').innerHTML = GROUPS.map(g => `<section class="q-group"><h4>${escapeHtml(t('g_' + g))}</h4><div class="q-chips">${
            QUESTIONS.filter(q => q.g === g).map(q => {
                const a = asked.get(q.id);
                const cls = 'q-chip' + (a === true ? ' yes' : a === false ? ' no' : '') + (G.suggested === q.id ? ' suggested' : '');
                const dot = q.dot ? `<i class="q-dot" style="background:${q.dot}"></i>` : '';
                const mark = a === undefined ? '' : `<b class="q-mark">${escapeHtml(t(a ? 'yes' : 'no'))}</b>`;
                return `<button type="button" class="${cls}" data-q="${q.id}"${a === undefined ? '' : ' disabled'}>${dot}<span>${escapeHtml(t('q_' + q.id))}</span>${mark}</button>`;
            }).join('')}</div></section>`).join('');
    }

    function openPicker() {
        if (!G || G.phase !== 'ask') return;
        renderPicker();
        showModal('question-overlay', true);
        const box = $('question-overlay').querySelector('.modal-content');
        box.scrollTop = 0;
        const s = box.querySelector('.q-chip.suggested');
        if (s) requestAnimationFrame(() => s.scrollIntoView({block: 'center'}));
    }

    function ask(qid) {
        if (!G || G.phase !== 'ask' || !BY_ID[qid] || G.myAnswers.some(a => a.q === qid)) return;
        const yes = BY_ID[qid].test(G.faces[G.theirs]);
        G.myAnswers.push({q: qid, yes});
        G.log.push({who: 'me', q: qid, yes});
        G.phase = 'asked';
        G.suggested = null;
        if (G.autoFlip) turnDown(false);
        renderLog();
        render();
        showToast(`${t('q_' + qid)} ${t(yes ? 'yes' : 'no')}`);
    }

    function endTurn() {
        if (!G || G.phase !== 'asked') return;
        G.phase = 'cpu';
        render();
        later(cpuTurn, 900);
    }

    /** Turns down the faces the answers rule out; fix: also turns up again the faces hidden by mistake. */
    function turnDown(fix) {
        const keep = new Set(consistent(G.faces, G.myAnswers));
        for (const c of gameState.cards) {
            if (!keep.has(c.position)) c.is_hidden = true;
            else if (fix) c.is_hidden = false;
        }
        updateBoard();
    }

    function tipBest() {
        if (!G || G.phase !== 'ask') return;
        const left = consistent(G.faces, G.myAnswers);
        const best = left.length > 1 ? bestQuestions(G.faces, left, new Set(G.myAnswers.map(a => a.q))) : [];
        if (!best.length) return showToast(t('tip_best_one'));
        if (!K().tip('best')) return;
        G.hints++;
        G.suggested = best[0].id;
        showToast(t('tip_best_toast', {q: t('q_' + best[0].id)}));
        openPicker();
    }

    function tipFlip() {
        if (!myTurn()) return;
        const keep = new Set(consistent(G.faces, G.myAnswers));
        if (!gameState.cards.some(c => c.is_hidden === keep.has(c.position))) return showToast(t('tip_flip_none'));
        if (!K().tip('flip')) return;
        G.hints++;
        turnDown(true);
        showToast(t('tip_flip_done', {n: gameState.cards.length - keep.size}));
    }

    function setAutoFlip(on) {
        if (!G) return;
        G.autoFlip = !!on;
        if (G.autoFlip && G.myAnswers.length) turnDown(false);
    }

    /** The player's final guess (or last try). */
    function guess(pos) {
        if (!G || !(myTurn() || G.phase === 'last')) return;
        const right = pos === G.theirs;
        G.log.push({who: 'me', guess: pos, right});
        renderLog();
        if (G.phase === 'last') return end(right ? 'draw' : 'loss', right ? 'draw' : 'loss_last');
        if (!right) return end('loss', 'loss_wrong');
        if (G.starter === 'me') { // the computer has had one turn less: one last try, for a draw
            G.phase = 'cpulast';
            render();
            return later(() => cpuGuess(true), 1500);
        }
        end('win', 'win');
    }

    function concede() {
        if (G && G.phase === 'last') end('loss', 'loss_cpu');
    }

    // ---------------------------------------------------------------- the computer's turn
    function cpuTurn() {
        if (!G || G.phase !== 'cpu') return;
        if (!$('mycard-overlay').classList.contains('hidden')) return later(cpuTurn, 500); // first it lets you see your face
        let q = aiQuestion(G.faces, G.cand, G.cpuAsked, G.p, G.rnd);
        if (!q) { // a careless computer looks at all its answers again
            G.cand = consistent(G.faces, G.cpuAnswers);
            q = aiQuestion(G.faces, G.cand, G.cpuAsked, G.p, G.rnd);
        }
        if (q) {
            const yes = q.test(G.faces[G.mine]);
            G.cpuAsked.add(q.id);
            G.cpuAnswers.push({q: q.id, yes});
            G.cand = aiNarrow(G.faces, G.cand, q, yes, G.p, G.rnd);
            G.log.push({who: 'cpu', q: q.id, yes});
            renderLog();
            render();
            showToast(`${t('cpu_name')}: ${t('q_' + q.id)} ${t(yes ? 'yes' : 'no')}`);
        }
        const playerLeft = consistent(G.faces, G.myAnswers).length;
        if (!q || aiWantsGuess(G.cand, playerLeft, G.p, G.rnd)) return later(() => cpuGuess(false), 1300);
        later(() => {
            G.phase = 'ask';
            render();
            if (navigator.vibrate) navigator.vibrate(30);
        }, 900);
    }

    function cpuGuess(last) {
        if (!G || G.phase === 'over') return;
        const pick = G.cand.length === 1 ? G.cand[0] : one(G.rnd, G.cand);
        const right = pick === G.mine;
        G.log.push({who: 'cpu', guess: pick, right});
        renderLog();
        if (last) return end(right ? 'draw' : 'win', right ? 'draw' : 'win_last');
        if (!right) return end('win', 'win_cpu_wrong', pick);
        if (G.starter === 'cpu') { // you have had one turn less: your last try, for a draw
            G.phase = 'last';
            render();
            return;
        }
        end('loss', 'loss_cpu');
    }

    // ---------------------------------------------------------------- the end
    function end(outcome, reason, pick) {
        const g = G;
        g.phase = 'over';
        exitGuessMode();
        closeZoom();
        ['mycard-overlay', 'confirm-overlay', 'question-overlay'].forEach(id => showModal(id, false));
        ['solo-section', 'lastchance-section', 'wait-section'].forEach(id => $(id).classList.add('hidden'));
        render();
        // The computer's face shows up on the board
        const card = gameState.cards.find(c => c.position === g.theirs);
        if (card) card.is_hidden = false;
        updateBoard();
        const el = $('game-board').children[g.theirs];
        if (el) el.classList.add('solo-reveal');
        if (outcome === 'win') spawnConfetti();
        const names = {name: (reason === 'loss_cpu' ? g.faces[g.mine] : reason === 'win_cpu_wrong' ? g.faces[pick] : g.faces[g.theirs]).name};
        showToast(t('solo_r_' + reason, names));
        const seconds = (Date.now() - g.started) / 1000;
        g.sendResult = () => {
            g.sendResult = null;
            const kit = K();
            kit.restore(g.session);
            if (!kit.finish({outcome, seconds, hints: g.hints, mistakes: 0, extra: summaryExtra(g, reason, names)})) backToLobby();
        };
        later(() => g.sendResult && g.sendResult(), 1700);
    }

    /** Shown in the summary of the kit: how it ended, your face and the computer's. */
    function summaryExtra(g, reason, names) {
        const el = document.createElement('div');
        el.className = 'solo-extra';
        const fig = (c, cap) => `<figure><div class="modal-avatar small">${renderCharacterSVG(c)}</div><figcaption>${escapeHtml(cap)}<strong>${escapeHtml(c.name)}</strong></figcaption></figure>`;
        el.innerHTML = `<p class="solo-extra-text">${escapeHtml(t('solo_r_' + reason, names))}</p>
            <div class="reveal-row">${fig(g.faces[g.mine], t('you_were'))}${fig(g.faces[g.theirs], t('solo_cpu_was'))}</div>`;
        return el;
    }

    /** Leaving half-way: the game counts as given up (a Survival run ends there). */
    function abandon() {
        if (active()) K().abandon();
        stop();
        backToLobby();
    }

    /** The language changed: everything written is written again. */
    function refresh() {
        if (!G) return;
        renderLog();
        render();
        if (!$('question-overlay').classList.contains('hidden')) renderPicker();
    }

    function init() {
        $('btn-solo-ask').addEventListener('click', openPicker);
        $('btn-solo-end').addEventListener('click', endTurn);
        $('btn-solo-guess').addEventListener('click', enterGuessMode);
        $('btn-tip-best').addEventListener('click', tipBest);
        $('btn-tip-flip').addEventListener('click', tipFlip);
        $('autoflip-box').addEventListener('change', e => setAutoFlip(e.target.checked));
        $('btn-close-questions').addEventListener('click', () => showModal('question-overlay', false));
        $('q-groups').addEventListener('click', e => {
            const b = e.target.closest('.q-chip');
            if (!b || b.disabled) return;
            showModal('question-overlay', false);
            ask(b.dataset.q);
        });
    }

    return {
        init, start, stop, abandon, guess, concede, refresh, active, randomFace, changeFace,
        playing: () => !!G,
        // for the tests (node): the parts without the page
        _test: {QUESTIONS, BY_ID, params, makeBoard, signature, consistent, bestQuestions, aiQuestion, aiNarrow, aiWantsGuess},
    };
})();
