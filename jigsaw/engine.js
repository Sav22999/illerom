/*
 * Jigsaw — the rules of the table, with no drawing in them: how a picture is cut, where the pieces start, when two
 * pieces join, when the puzzle is done.
 *
 * A piece is {c, r, x, y, a, t}: its column and row in the picture, the place of its centre on the table, its angle
 * (radians, any value) and the kind of its four sides (top, right, bottom, left: 1 a tab, -1 a blank, 0 the flat
 * edge of the picture). A cell is 100 wide: the table is measured in those units.
 *
 * Two ways of joining:
 *  - free (the default): a tab goes into any blank, right or wrong, as on a real table. The piece is laid next to
 *    the other one, nothing more: each piece is still moved on its own.
 *  - lock: only the pieces that really belong together join, and from then on they are one block.
 * In both the puzzle is done when every piece is in its place relative to the others, wherever and however turned
 * the whole picture lies on the table.
 */
window.JigsawEngine = (function () {
    'use strict';

    const S = 100, Q = Math.PI / 2, TAU = Math.PI * 2;
    const TAB = 0.1, JIT = 0.04;
    const MARGIN = 0.36; // how far a tab can stick out of its cell
    const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
    /** Pieces of the largest puzzle of each difficulty of the kit but the last one. */
    const TIER_MAX = [30, 48, 70, 88, 117, 135];
    /** The sizes of a free game. */
    const SIZES = [12, 20, 30, 42, 54, 70, 88, 108, 130, 154];

    /** The shortest way from angle b to angle a, between -π and π. */
    function angDiff(a, b) {
        let d = (a - b) % TAU;
        if (d > Math.PI) d -= TAU;
        if (d < -Math.PI) d += TAU;
        return d;
    }

    // ------------------------------------------------------------------ size
    /** How many pieces for a difficulty between 0 and 1. */
    const countFor = diff => Math.round(12 + 138 * Math.pow(Math.max(0, Math.min(1, diff)), 1.15));

    /**
     * The smallest grid with at least that many pieces, among those about three wide for every four tall (or the
     * other way round on a wide screen): more pieces asked never give fewer pieces.
     */
    function gridOf(count, landscape) {
        let best = null;
        for (let rows = 4; rows <= 16; rows++) for (let cols = 3; cols < rows; cols++) {
            if (cols / rows < 0.6 || cols / rows > 0.86 || cols * rows < count) continue;
            if (!best || cols * rows < best.cols * best.rows) best = {cols, rows};
        }
        best = best || {cols: 12, rows: 16};
        return landscape ? {cols: best.rows, rows: best.cols} : best;
    }

    const tierOf = count => TIER_MAX.reduce((t, max) => t + (count > max ? 1 : 0), 0);

    // ------------------------------------------------------------------ the cut
    /**
     * The lines of the cut: H[r][c] is the line above the piece (c, r), V[r][c] the one on its left; null on the
     * edge of the picture. Each has a side for its tab and a little variety, so no two are quite the same.
     */
    function cut(cols, rows, rnd) {
        const j = () => (rnd() * 2 - 1) * JIT;
        const line = () => ({f: rnd() < 0.5 ? 1 : -1, a: j(), b: j(), c: j(), d: j(), e: j()});
        const H = [], V = [];
        for (let r = 0; r <= rows; r++) H.push(Array.from({length: cols}, () => (r === 0 || r === rows ? null : line())));
        for (let r = 0; r < rows; r++) V.push(Array.from({length: cols + 1}, (_, c) => (c === 0 || c === cols ? null : line())));
        return {cols, rows, H, V};
    }

    /** The ten points of a line: [along it 0…1, across it], three curves from one corner to the next. */
    function linePoints(e) {
        const t = TAB, f = e.f;
        return [[0, 0], [0.2, e.a * f], [0.5 + e.b + e.d, (-t + e.c) * f], [0.5 - t + e.b, (t + e.c) * f], [0.5 - 2 * t + e.b - e.d, (3 * t + e.c) * f],
            [0.5 + 2 * t + e.b - e.d, (3 * t + e.c) * f], [0.5 + t + e.b, (t + e.c) * f], [0.5 + e.b + e.d, (-t + e.c) * f], [0.8, e.e * f], [1, 0]];
    }

    /** The outline of the piece (c, r) as an SVG path around its centre. */
    function outline(K, c, r) {
        const n = v => Math.round(v * 100) / 100;
        let d = 'M-50,-50';
        const side = (e, horizontal, fixed, back) => {
            if (!e) return;
            let p = linePoints(e);
            if (back) p = p.reverse();
            const at = q => (horizontal ? n(-50 + q[0] * S) + ',' + n(fixed + q[1] * S) : n(fixed + q[1] * S) + ',' + n(-50 + q[0] * S));
            for (let i = 1; i < 10; i += 3) d += 'C' + at(p[i]) + ' ' + at(p[i + 1]) + ' ' + at(p[i + 2]);
        };
        K.H[r][c] ? side(K.H[r][c], true, -50, false) : d += 'L50,-50';
        K.V[r][c + 1] ? side(K.V[r][c + 1], false, 50, false) : d += 'L50,50';
        K.H[r + 1][c] ? side(K.H[r + 1][c], true, 50, true) : d += 'L-50,50';
        K.V[r][c] ? side(K.V[r][c], false, -50, true) : d += 'L-50,-50';
        return d + 'Z';
    }

    /** The kind of the four sides of the piece (c, r): top, right, bottom, left. */
    function sides(K, c, r) {
        const f = e => (e ? e.f : 0);
        return [-f(K.H[r][c]), f(K.V[r][c + 1]), f(K.H[r + 1][c]), -f(K.V[r][c])];
    }

    /** The pieces of a cut, all in their place around the middle of the table (the finished picture). */
    function pieces(K) {
        const list = [];
        for (let r = 0; r < K.rows; r++) for (let c = 0; c < K.cols; c++) {
            list.push({c, r, x: (c + 0.5 - K.cols / 2) * S, y: (r + 0.5 - K.rows / 2) * S, a: 0, t: sides(K, c, r), z: list.length});
        }
        return list;
    }

    // ------------------------------------------------------------------ the table
    /**
     * n free places around a rectangle {x, y, w, h}, on a grid a piece and a half wide. aspect: width over height of
     * the screen, so the whole table has its shape. The places nearest to the rectangle come first.
     */
    function ring(rect, n, aspect) {
        const pitch = 1.46 * S, hw = rect.w / 2 + 0.9 * S, hh = rect.h / 2 + 0.9 * S, cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
        let W = rect.w + 2 * pitch, H = rect.h + 2 * pitch, places = [];
        if (W / H < aspect) W = H * aspect; else H = W / aspect;
        for (let guard = 0; guard < 60; guard++) {
            places = [];
            const nx = Math.floor(W / pitch), ny = Math.floor(H / pitch);
            for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) {
                const x = (i - (nx - 1) / 2) * pitch, y = (k - (ny - 1) / 2) * pitch;
                if (Math.abs(x) < hw && Math.abs(y) < hh) continue;
                places.push({x: cx + x, y: cy + y, d: Math.max(Math.abs(x) - hw, Math.abs(y) - hh)});
            }
            if (places.length >= n) break;
            W *= 1.08;
            H *= 1.08;
        }
        return places.sort((p, q) => p.d - q.d).slice(0, n);
    }

    /**
     * Mixes the pieces: each goes to a place around where the picture will be built, a little off, turned as the
     * game says. turn: 0 as in the picture, 1 by quarter turns, 2 at any angle.
     */
    function shuffle(P, K, rnd, turn, aspect) {
        const rect = {x: -K.cols * S / 2, y: -K.rows * S / 2, w: K.cols * S, h: K.rows * S};
        const places = ring(rect, P.length, aspect), order = P.map((_, i) => i);
        for (let i = order.length - 1; i > 0; i--) {
            const k = Math.floor(rnd() * (i + 1));
            [order[i], order[k]] = [order[k], order[i]];
        }
        order.forEach((pi, i) => {
            const p = P[pi];
            p.x = places[i].x + (rnd() - 0.5) * 0.22 * S;
            p.y = places[i].y + (rnd() - 0.5) * 0.22 * S;
            p.a = turn === 2 ? rnd() * TAU : turn === 1 ? Math.floor(rnd() * 4) * Q : 0;
            p.z = i;
        });
        // Never already solved: with few pieces and no turning it would be rare, with turning it cannot be seen at once
        if (turn === 1 && P.every(p => angDiff(p.a, 0) === 0)) P[0].a = Q;
    }

    /** Turns the pieces of `set` by da around (px, py), then moves them by (dx, dy). */
    function move(P, set, px, py, da, dx, dy) {
        const cos = Math.cos(da), sin = Math.sin(da);
        for (const i of set) {
            const p = P[i], x = p.x - px, y = p.y - py;
            p.x = px + x * cos - y * sin + dx;
            p.y = py + x * sin + y * cos + dy;
            p.a += da;
        }
    }

    /** Where the centre of a piece goes when its side faces the side m of q. */
    function beside(q, m) {
        const cos = Math.cos(q.a), sin = Math.sin(q.a);
        return {x: q.x + S * (cos * DX[m] - sin * DY[m]), y: q.y + S * (sin * DX[m] + cos * DY[m])};
    }

    /**
     * The best place where the pieces of `set`, just dropped, join a piece that is not among them, or null.
     * opts: lock (only the right pieces), tolD and tolA (how near and how straight is near enough), skip(i) for the
     * pieces that do not count. Returns {i, q, da, dx, dy}: turn the set by da around piece i, then move it.
     */
    function findSnap(P, set, opts) {
        const inSet = new Set(set), tolD = opts.tolD || 0.3 * S, tolA = opts.tolA || 0.4;
        let best = null;
        for (const i of set) {
            const p = P[i];
            for (let k = 0; k < 4; k++) {
                if (!p.t[k]) continue;
                for (let j = 0; j < P.length; j++) {
                    if (inSet.has(j) || (opts.skip && opts.skip(j))) continue;
                    const q = P[j];
                    if (Math.abs(q.x - p.x) > 2 * S || Math.abs(q.y - p.y) > 2 * S) continue;
                    const right = q.c === p.c + DX[k] && q.r === p.r + DY[k];
                    if (opts.lock && !right) continue;
                    for (let m = 0; m < 4; m++) {
                        if (opts.lock ? m !== (k + 2) % 4 : p.t[k] + q.t[m] !== 0 || !q.t[m]) continue;
                        // The side k of p must look the opposite way from the side m of q
                        const da = angDiff(q.a + (m - k) * Q - Math.PI, p.a);
                        if (Math.abs(da) > tolA) continue;
                        const to = beside(q, m), d = Math.hypot(to.x - p.x, to.y - p.y);
                        if (d > tolD) continue;
                        // Not where another piece has already been joined (one that just lies about there does not count)
                        if (!opts.lock && P.some((o, n) => n !== j && !inSet.has(n) && Math.abs(o.x - to.x) < 2 && Math.abs(o.y - to.y) < 2)) continue;
                        const score = d + Math.abs(da) * S * 0.4 - (right && m === (k + 2) % 4 ? 0.01 : 0);
                        if (!best || score < best.score) best = {i, q: j, da, dx: to.x - p.x, dy: to.y - p.y, score};
                    }
                }
            }
        }
        return best;
    }

    /** Joins: moves the set as findSnap says. */
    function applySnap(P, set, s) {
        const p = P[s.i];
        move(P, set, p.x, p.y, s.da, s.dx, s.dy);
    }

    /** True when q lies exactly where the picture wants it next to p (they are neighbours in the picture). */
    function fits(p, q, tolD, tolA) {
        const dc = q.c - p.c, dr = q.r - p.r;
        if (Math.abs(dc) + Math.abs(dr) !== 1 || Math.abs(angDiff(q.a, p.a)) > (tolA || 0.02)) return false;
        const cos = Math.cos(p.a), sin = Math.sin(p.a);
        return Math.hypot(p.x + S * (cos * dc - sin * dr) - q.x, p.y + S * (sin * dc + cos * dr) - q.y) <= (tolD || 1.5);
    }

    /** True when q lies exactly against p, right or wrong: a tab of one in a blank of the other. */
    function touches(p, q) {
        if (Math.abs(q.x - p.x) > 1.2 * S || Math.abs(q.y - p.y) > 1.2 * S) return false;
        for (let k = 0; k < 4; k++) {
            if (!p.t[k]) continue;
            const to = beside(p, k);
            if (Math.hypot(to.x - q.x, to.y - q.y) > 1.5) continue;
            for (let m = 0; m < 4; m++) if (q.t[m] && p.t[k] + q.t[m] === 0 && Math.abs(angDiff(p.a + (k - m) * Q - Math.PI, q.a)) < 0.02) return true;
        }
        return false;
    }

    /** The groups of pieces joined by `joined(p, q)`: one list of indexes for each group, the largest first. */
    function groups(P, joined) {
        const seen = new Array(P.length).fill(false), out = [];
        for (let s = 0; s < P.length; s++) {
            if (seen[s]) continue;
            const g = [s];
            seen[s] = true;
            for (let h = 0; h < g.length; h++) {
                const p = P[g[h]];
                for (let j = 0; j < P.length; j++) if (!seen[j] && joined(p, P[j])) {
                    seen[j] = true;
                    g.push(j);
                }
            }
            out.push(g);
        }
        return out.sort((a, b) => b.length - a.length);
    }

    /** The blocks of pieces that are right with each other. */
    const blocks = P => groups(P, (p, q) => fits(p, q));
    /** The block the piece i is part of. */
    const blockOf = (P, i) => blocks(P).find(g => g.includes(i));
    /** The pieces lying against the piece i, right or wrong, and those against them. */
    const clusterOf = (P, i) => groups(P, touches).find(g => g.includes(i));
    const solved = P => blocks(P)[0].length === P.length;

    /**
     * Lock: after a join, the pieces of other blocks that lie almost right next to the block of the piece i are
     * pulled in too, so a block that closes a gap takes everything around it. Returns true when something joined.
     */
    function settle(P, i) {
        let any = false;
        for (let guard = 0; guard < P.length; guard++) {
            const all = blocks(P), mine = all.find(g => g.includes(i)), inMine = new Set(mine);
            let pulled = false;
            for (const g of all) {
                if (g === mine) continue;
                const s = findSnap(P, g, {lock: true, tolD: 0.22 * S, tolA: 0.3, skip: j => !inMine.has(j)});
                if (s) {
                    applySnap(P, g, s);
                    pulled = any = true;
                    break;
                }
            }
            if (!pulled) break;
        }
        return any;
    }

    /**
     * A tip: a piece that is not yet part of the largest right block, and where it goes next to it. Returns
     * {i, x, y, a} or null when the puzzle is done. K: the cut, to know where the picture goes.
     */
    function hint(P, K) {
        const main = blocks(P)[0], inMain = new Set(main);
        if (main.length === P.length) return null;
        // Nothing has been built yet: the first piece goes straight, where the picture will be (the middle of the table)
        if (main.length === 1 && K) {
            const p = P[main[0]], x = (p.c + 0.5 - K.cols / 2) * S, y = (p.r + 0.5 - K.rows / 2) * S;
            if (Math.hypot(p.x - x, p.y - y) > 1.5 || Math.abs(angDiff(p.a, 0)) > 0.02) return {i: main[0], x, y, a: 0};
        }
        for (const mi of main) {
            const m = P[mi];
            for (let k = 0; k < 4; k++) {
                const j = P.findIndex(p => p.c === m.c + DX[k] && p.r === m.r + DY[k]);
                if (j < 0 || inMain.has(j)) continue;
                const to = beside(m, k);
                return {i: j, x: to.x, y: to.y, a: m.a};
            }
        }
        return null;
    }

    /** The rectangle around some pieces (all of them without a list). */
    function bounds(P, list) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const p of list ? list.map(i => P[i]) : P) {
            x0 = Math.min(x0, p.x);
            y0 = Math.min(y0, p.y);
            x1 = Math.max(x1, p.x);
            y1 = Math.max(y1, p.y);
        }
        const m = S * (0.5 + MARGIN);
        return {x: x0 - m, y: y0 - m, w: x1 - x0 + 2 * m, h: y1 - y0 + 2 * m};
    }

    /** Puts the pieces that lie alone back around the ones that have been joined. Returns how many it moved. */
    function tidy(P, aspect, rnd) {
        const all = groups(P, touches), loose = all.filter(g => g.length === 1).map(g => g[0]), built = all.filter(g => g.length > 1).flat();
        if (!loose.length) return 0;
        const b = built.length ? bounds(P, built) : {x: -2 * S, y: -2 * S, w: 4 * S, h: 4 * S};
        const places = ring({x: b.x + S * 0.4, y: b.y + S * 0.4, w: b.w - S * 0.8, h: b.h - S * 0.8}, loose.length, aspect);
        loose.forEach((pi, i) => {
            P[pi].x = places[i].x + (rnd() - 0.5) * 0.16 * S;
            P[pi].y = places[i].y + (rnd() - 0.5) * 0.16 * S;
        });
        return loose.length;
    }

    return {
        S, Q, TAU, MARGIN, SIZES, DX, DY, angDiff, countFor, gridOf, tierOf, cut, outline, sides, pieces, ring, shuffle, move, findSnap, applySnap,
        fits, touches, blocks, blockOf, clusterOf, solved, settle, hint, bounds, tidy,
    };
})();
