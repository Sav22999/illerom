// Computer opponent: alpha-beta search over Chess engine moves, with material + piece-square evaluation.
const ChessAI = (() => {
    const VALUE = {p: 100, n: 320, b: 330, r: 500, q: 900, k: 0};

    // Piece-square tables from White's point of view, row 0 = rank 8 (simplified evaluation function).
    const PST = {
        p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
        n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
        b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
        r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
        q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
        k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
        kEnd: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50],
    };

    const LEVELS = {
        easy: {depth: 1, noise: 140, timeMs: 300, blunder: 0.2},
        medium: {depth: 2, noise: 25, timeMs: 900, blunder: 0},
        hard: {depth: 4, noise: 0, timeMs: 1800, blunder: 0},
    };

    const MATE = 100000;

    /** Numbers between 0 and 1, the same series for the same seed (mulberry32, the generator of GameKit's K.rng). */
    function rng(seed) {
        let a = seed >>> 0;
        return function () {
            a = (a + 0x6D2B79F5) >>> 0;
            let x = Math.imul(a ^ (a >>> 15), 1 | a);
            x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
            return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
        };
    }

    /**
     * The computer of a GameKit game (levels, daily challenge, Survival, training): from diff 0 (very easy) to 1
     * (nightmare) it looks deeper, adds less noise to its scores, plays fewer random moves and thinks longer.
     * The thinking is counted in positions, not in milliseconds, so the same position and seed give the same move
     * on every device (timeMs is only a safety net for very slow ones).
     */
    function configFor(diff) {
        const d = Math.max(0, Math.min(1, +diff || 0));
        const noise = Math.round(200 * Math.pow(1 - d, 3));
        return {
            depth: 1 + [0.28, 0.42, 0.55, 0.72].filter(x => d >= x).length,
            noise: noise >= 4 ? noise : 0, // a little noise would only cost the search its pruning
            blunder: Math.round(Math.max(0, 0.3 * (1 - d / 0.33)) * 1000) / 1000,
            nodes: Math.round(1500 + 118500 * d * d),
            quiescence: d >= 0.3,
            partial: true, // keeps what an unfinished deeper search has already proved
            timeMs: 12000,
        };
    }

    function evaluate(s) {
        let score = 0, queens = 0, minors = 0;
        for (const p of s.board) if (p) {
            const t = p.toLowerCase();
            if (t === 'q') queens++;
            if (t === 'n' || t === 'b' || t === 'r') minors++;
        }
        const endgame = queens === 0 || (queens <= 2 && minors <= 2);
        for (let sq = 0; sq < 64; sq++) {
            const p = s.board[sq];
            if (!p) continue;
            const t = p.toLowerCase();
            const white = p !== t;
            const idx = white ? sq : (7 - (sq >> 3)) * 8 + (sq & 7);
            const table = t === 'k' && endgame ? PST.kEnd : PST[t];
            const v = VALUE[t] + table[idx];
            score += white ? v : -v;
        }
        return s.turn === 'w' ? score : -score;
    }

    // Openings for the GameKit games: a game of a level, of the daily challenge… starts with a few of these moves.
    const BOOK = [
        'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6', // Italian
        'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8e7 e1g1 e8g8', // Two knights
        'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7', // Ruy Lopez
        'e2e4 e7e5 g1f3 b8c6 f1b5 g8f6 e1g1 f6e4 d2d4 e4d6', // Berlin
        'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 d4c6 b7c6', // Scotch
        'e2e4 e7e5 g1f3 b8c6 b1c3 g8f6 f1b5 f8b4 e1g1 e8g8', // Four knights
        'e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4 d2d4 d6d5', // Petrov
        'e2e4 e7e5 b1c3 g8f6 f2f4 d7d5 f4e5 f6e4 g1f3 f8e7', // Vienna
        'e2e4 e7e5 f2f4 e5f4 g1f3 g7g5 h2h4 g5g4 f3e5 g8f6', // King's gambit
        'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6', // Sicilian, Najdorf
        'e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5', // Sicilian, Sveshnikov
        'e2e4 c7c5 c2c3 g8f6 e4e5 f6d5 d2d4 c5d4 g1f3 b8c6', // Sicilian, Alapin
        'e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7 e4e5 f6d7', // French
        'e2e4 e7e6 d2d4 d7d5 e4e5 c7c5 c2c3 b8c6 g1f3 d8b6', // French, advance
        'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6', // Caro-Kann
        'e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6 g1f3 c8f5', // Scandinavian
        'e2e4 d7d6 d2d4 g8f6 b1c3 g7g6 g1f3 f8g7 f1e2 e8g8', // Pirc
        'e2e4 g8f6 e4e5 f6d5 d2d4 d7d6 g1f3 c8g4 f1e2 e7e6', // Alekhine
        'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8', // Queen's gambit declined
        'd2d4 d7d5 c2c4 d5c4 g1f3 g8f6 e2e3 e7e6 f1c4 c7c5', // Queen's gambit accepted
        'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4 a2a4 c8f5', // Slav
        'd2d4 d7d5 g1f3 g8f6 c1f4 e7e6 e2e3 c7c5 c2c3 b8c6', // London
        'd2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8', // King's Indian
        'd2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8 f1d3 d7d5', // Nimzo-Indian
        'd2d4 g8f6 c2c4 e7e6 g1f3 b7b6 g2g3 c8b7 f1g2 f8e7', // Queen's Indian
        'd2d4 g8f6 c2c4 g7g6 b1c3 d7d5 c4d5 f6d5 e2e4 d5c3', // Grünfeld
        'd2d4 g8f6 c2c4 e7e6 g2g3 d7d5 f1g2 f8e7 g1f3 e8g8', // Catalan
        'd2d4 g8f6 c2c4 c7c5 d4d5 e7e6 b1c3 e6d5 c4d5 d7d6', // Benoni
        'd2d4 f7f5 g2g3 g8f6 f1g2 e7e6 g1f3 f8e7 e1g1 e8g8', // Dutch
        'c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 g2g3 d7d5 c4d5 f6d5', // English
        'c2c4 c7c5 b1c3 b8c6 g2g3 g7g6 f1g2 f8g7 g1f3 g8f6', // English, symmetrical
        'g1f3 d7d5 c2c4 e7e6 g2g3 g8f6 f1g2 f8e7 e1g1 e8g8', // Réti
    ].map(line => line.split(' '));

    let starts = null;

    /** Every different beginning of 2 to 10 moves of the book, always in the same order. */
    function bookStarts() {
        if (starts) return starts;
        const seen = new Set();
        starts = [];
        for (let n = 2; n <= 10; n++) for (const line of BOOK) {
            const key = line.slice(0, n).join(' ');
            if (line.length >= n && !seen.has(key)) {
                seen.add(key);
                starts.push(line.slice(0, n));
            }
        }
        return starts;
    }

    /**
     * A GameKit game ({mode, diff, seed, level}): the colour of the player, the opening already played, the computer
     * of the difficulty and the seed of its randomness. The same session gives the same game to everyone; every one
     * of the 300 levels starts differently (a fixed shuffle of every beginning of the book with either colour).
     * makeRng: GameKit's K.rng (the same generator as rng() here).
     */
    function setup(session, makeRng = rng) {
        const r = makeRng(session.seed >>> 0);
        let moves, color;
        if (session.mode === 'level' && session.level > 0) {
            const all = [];
            bookStarts().forEach((m, i) => all.push([i, 'w'], [i, 'b']));
            const mix = makeRng(0xC4E55);
            for (let i = all.length - 1; i > 0; i--) {
                const j = Math.floor(mix() * (i + 1));
                [all[i], all[j]] = [all[j], all[i]];
            }
            const pick = all[(session.level - 1) % all.length];
            moves = bookStarts()[pick[0]];
            color = pick[1];
        } else {
            color = r() < 0.5 ? 'w' : 'b';
            moves = BOOK[Math.floor(r() * BOOK.length)].slice(0, 2 + Math.floor(r() * 7));
        }
        return {color, moves: moves.slice(), cfg: configFor(session.diff), seed: Math.floor(r() * 4294967296) >>> 0};
    }

    /** The seed of the computer's move at a given ply: undoing and playing the same moves again gives the same answers. */
    const moveSeed = (seed, ply) => (seed ^ Math.imul(ply + 1, 0x9E3779B1)) >>> 0;

    // Captures first, most valuable victim / least valuable attacker.
    function ordered(moves) {
        return moves.map(m => ({
            m,
            k: (m.captured ? 10 * VALUE[m.captured.toLowerCase()] - VALUE[m.piece.toLowerCase()] : 0) + (m.promo ? 800 : 0)
        }))
            .sort((a, b) => b.k - a.k).map(x => x.m);
    }

    function quiesce(s, alpha, beta, ctx, depth) {
        ctx.nodes++;
        const stand = evaluate(s);
        if (stand >= beta) return beta;
        if (stand > alpha) alpha = stand;
        if (depth <= 0 || ctx.stop()) return alpha;
        for (const m of ordered(Chess.legalMoves(s).filter(x => x.captured || x.promo))) {
            const score = -quiesce(Chess.applyMove(s, m), -beta, -alpha, ctx, depth - 1);
            if (score >= beta) return beta;
            if (score > alpha) alpha = score;
        }
        return alpha;
    }

    function negamax(s, depth, alpha, beta, ply, ctx) {
        ctx.nodes++;
        const moves = Chess.legalMoves(s);
        if (!moves.length) return Chess.inCheck(s, s.turn) ? -MATE + ply : 0;
        if (s.half >= 100) return 0;
        if (depth === 0) return ctx.quiescence ? quiesce(s, alpha, beta, ctx, 4) : evaluate(s);
        for (const m of ordered(moves)) {
            if (ctx.stop()) break;
            const score = -negamax(Chess.applyMove(s, m), depth - 1, -beta, -alpha, ply + 1, ctx);
            if (score >= beta) return beta;
            if (score > alpha) alpha = score;
        }
        return alpha;
    }

    // Iterative deepening; returns the best move (UCI) found within the level's budget.
    // level: 'easy' | 'medium' | 'hard', or a configFor() object. seed: makes the randomness repeatable (optional).
    function bestMove(state, level = 'medium', seed) {
        const cfg = level && typeof level === 'object' ? level : LEVELS[level] || LEVELS.medium;
        const random = seed === undefined || seed === null ? Math.random : rng(seed);
        const start = performance.now();
        const ctx = {
            nodes: 0,
            stop: () => (cfg.nodes > 0 && ctx.nodes > cfg.nodes) || performance.now() - start > cfg.timeMs,
            quiescence: cfg.quiescence !== undefined ? cfg.quiescence : level !== 'easy',
        };
        let root = ordered(Chess.legalMoves(state));
        if (!root.length) return null;
        // The easy levels occasionally play a random move, like a beginner would.
        if (cfg.blunder && random() < cfg.blunder) return Chess.toUci(root[Math.floor(random() * root.length)]);
        let best = root[0];

        for (let depth = 1; depth <= cfg.depth; depth++) {
            const scored = [];
            let alpha = -Infinity;
            for (const m of root) {
                // With noise every root move needs its exact score (a bounded one could be
                // lifted above the real best move by the noise); without noise a bound is enough.
                const bound = cfg.noise ? Infinity : -alpha;
                const score = -negamax(Chess.applyMove(state, m), depth - 1, -Infinity, bound, 1, ctx);
                // A move whose search was cut short has a score that is too good: it is left out
                if (ctx.stop() && depth > 1) break;
                scored.push({m, score: score + (cfg.noise ? (random() * 2 - 1) * cfg.noise : 0)});
                if (score > alpha) alpha = score;
            }
            if (ctx.stop() && depth > 1 && scored.length < root.length) {
                // Without noise the first move searched is the best of the last depth: a move that scored higher
                // at this depth is better still, even if the search could not look at all of them.
                if (cfg.partial && !cfg.noise && scored.length) {
                    let top = scored[0];
                    for (const x of scored) if (x.score > top.score) top = x;
                    best = top.m;
                }
                break;
            }
            scored.sort((a, b) => b.score - a.score);
            best = scored[0].m;
            root = scored.map(x => x.m).concat(root.filter(m => !scored.some(x => x.m === m)));
            if (ctx.stop()) break;
        }
        return Chess.toUci(best);
    }

    return {bestMove, evaluate, configFor, rng, setup, moveSeed, bookStarts, BOOK, LEVELS};
})();
