/*
 * GameKit — the drawings: the badges and the picture of a player. Everything is drawn here as SVG, with the colours
 * and the emblems of each game (its pieces, its board), so the same badge looks at home in every game.
 * Nothing here comes from the server but ids, which are looked up in the tables below.
 */
window.GameKitBadges = (function () {
    'use strict';

    const NS = 'http://www.w3.org/2000/svg';
    let seq = 0;

    /** Eight emblems for each game, drawn in a 24 × 24 box: e1…e8 of the shop, and the heart of the badges. */
    const EMBLEMS = {
        chess: [
            '<path d="M9 21h6M8 18h8l-1-5c2-1 2.500-3 2-5-.500-2.500-2.500-4-5-4L10 3l-.500 2C7 6 6 8 6 10l2 1 2-1.500"/>', // knight
            '<path d="M7 21h10M8 18h8l-1-6h-6zM9 12c-1.500-1-2-2.500-2-4h10c0 1.500-.500 3-2 4M12 8V3M10 5h4"/>', // king
            '<path d="M7 21h10M8 18h8l1-9-3 3-2-6-2 6-3-3z"/><circle cx="12" cy="4" r="1"/>', // queen
            '<path d="M7 21h10M8 18h8l-1-8H9zM7 10V5h2v2h2V5h2v2h2V5h2v5z"/>', // rook
            '<path d="M8 21h8M9 18h6l-1-5c1.500-1 2-2.500 2-4 0-2-1.500-4-4-6-2.500 2-4 4-4 6 0 1.500.500 3 2 4zM12 7v4M10.500 9h3"/>', // bishop
            '<path d="M8 21h8M9 18h6c0-2-1-3-1-5h-4c0 2-1 3-1 5z"/><circle cx="12" cy="8" r="3.500"/>', // pawn
            '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v16" /><path d="M4 4h8v8H4zM12 12h8v8h-8z" fill="currentColor" stroke="none" opacity=".35"/>', // board
            '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 3h6M12 3v2"/>', // clock
        ],
        sudoku: [
            '<rect x="3" y="3" width="18" height="18" rx="2.500"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>',
            '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M10 9.500l2.500-1.500v8.500M10 16.500h5"/>',
            '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M14.500 11.500a2.800 2.800 0 10-2.500 1.500c1.500 0 2.500-1.200 2.500-2.800v2.300c0 2.500-1.200 4-3.500 4"/>',
            '<path d="M12 20h9M16.500 3.500a2.100 2.100 0 013 3L7 19l-4 1 1-4z"/>',
            '<path d="M9 18h6M10 22h4M12 2a7 7 0 00-4 12.700c.600.500 1 1.300 1 2.100V17h6v-.200c0-.800.400-1.600 1-2.100A7 7 0 0012 2z"/>',
            '<rect x="3" y="3" width="8" height="8" rx="1.500"/><rect x="13" y="3" width="8" height="8" rx="1.500"/><rect x="3" y="13" width="8" height="8" rx="1.500"/><rect x="13" y="13" width="8" height="8" rx="1.500" fill="currentColor" opacity=".35"/>',
            '<path d="M5 12l5 5L20 7"/><rect x="2.500" y="2.500" width="19" height="19" rx="4"/>',
            '<path d="M7 4h10v5a5 5 0 01-10 0zM12 14v4M8 21h8M17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3"/>',
        ],
        'prism-mine': [
            '<path d="M12 3l8 6-8 12L4 9z"/><path d="M4 9h16M9 9l3-6 3 6-3 12z"/>',
            '<path d="M14 4c3 0 5 1 7 3-3 0-5 .500-7 2zM14.500 6.500L4 20M9 6l9 9"/>',
            '<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18M9 3l-2 6 5 12 5-12-2-6"/>',
            '<circle cx="7" cy="12" r="3"/><circle cx="17" cy="7" r="3"/><circle cx="17" cy="17" r="3"/><path d="M9.700 10.700l4.600-2.400M9.700 13.300l4.600 2.400"/>',
            '<path d="M3 20l5-9 4 5 3-4 6 8z"/><path d="M15 6l1-2 1 2 2 1-2 1-1 2-1-2-2-1z"/>',
            '<path d="M12 2l2.500 7H22l-6 4.500 2.300 7.500-6.300-4.700L5.700 21 8 13.500 2 9h7.500z"/>',
            '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M4 13h16M9 9V6a3 3 0 016 0v3M11 13v3h2v-3"/>',
            '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100"/><circle cx="12" cy="12" r="3.500"/>',
        ],
        letterhop: [
            '<rect x="4" y="4" width="16" height="16" rx="3.500"/><path d="M8.500 16.500L12 7.500l3.500 9M9.800 13.500h4.400"/>',
            '<rect x="2.500" y="7" width="8" height="10" rx="2"/><rect x="13.500" y="7" width="8" height="10" rx="2"/><path d="M6.500 4c2-2 9-2 11 0M17.500 4l-.200-2M17.500 4l-2 .400"/>',
            '<rect x="4" y="4" width="16" height="16" rx="3.500"/><path d="M9 8v8M9 8h3.500a2 2 0 010 4H9h4a2 2 0 010 4H9"/>',
            '<path d="M4 6h16M4 12h10M4 18h13"/>',
            '<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11"/>',
            '<path d="M21 12a8 8 0 01-11.500 7.200L4 20l1-4.500A8 8 0 1121 12z"/><path d="M9 11h6M9 14h4"/>',
            '<rect x="3" y="9" width="5" height="6" rx="1.500"/><rect x="9.500" y="9" width="5" height="6" rx="1.500" fill="currentColor" opacity=".35"/><rect x="16" y="9" width="5" height="6" rx="1.500"/>',
            '<path d="M12 2l2.500 7H22l-6 4.500 2.300 7.500-6.300-4.700L5.700 21 8 13.500 2 9h7.500z"/>',
        ],
        jigsaw: [
            '<path d="M4 7.500h4.200a2.300 2.300 0 114.600 0H17v4.200a2.300 2.300 0 110 4.600V20.500H4z"/>', // piece
            '<rect x="3.500" y="3.500" width="17" height="17" rx="2.500"/><path d="M3.500 12h4a2 2 0 104 0h9M12 3.500v4a2 2 0 100 4v9"/>', // four pieces
            '<path d="M20 12a8 8 0 11-2.700-6L20 8.500"/><path d="M20 3.500v5h-5"/>', // turn
            '<path d="M10 13a4.500 4.500 0 006.400 0l3-3a4.500 4.500 0 00-6.400-6.400L11.800 4.800"/><path d="M14 11a4.500 4.500 0 00-6.400 0l-3 3a4.500 4.500 0 006.400 6.400l1.200-1.200"/>', // lock together
            '<rect x="3" y="5" width="18" height="14" rx="2.500"/><circle cx="8.500" cy="10" r="1.800"/><path d="M3.500 17l5-4.500 3.500 3 3-2.500 5.500 4.500"/>', // picture
            '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>', // world
            '<rect x="3.500" y="3.500" width="17" height="17" rx="2.500"/><rect x="8" y="8" width="8" height="8" rx="1" stroke-dasharray="2 2.500"/>', // edges
            '<path d="M12 2l2.500 7H22l-6 4.500 2.300 7.500-6.300-4.700L5.700 21 8 13.500 2 9h7.500z"/>',
        ],
        'sea-battle': [
            '<path d="M3 14h18l-2.500 5h-13zM7 14V9h7l3 5M10 9V5h3v4"/>',
            '<path d="M12 22V8M8 12H5a7 7 0 0014 0h-3"/><circle cx="12" cy="5.500" r="2.500"/>',
            '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.500"/><path d="M12 1.500v5M12 17.500v5M1.500 12h5M17.500 12h5M4.600 4.600l3.500 3.500M15.900 15.900l3.500 3.500M4.600 19.400l3.500-3.500M15.900 8.100l3.500-3.500"/>',
            '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l6-5"/><circle cx="16" cy="15" r="1" fill="currentColor"/>',
            '<path d="M2 12c2-2.500 4-2.500 6 0s4 2.500 6 0 4-2.500 6 0M2 17.500c2-2.500 4-2.500 6 0s4 2.500 6 0 4-2.500 6 0M2 6.500c2-2.500 4-2.500 6 0s4 2.500 6 0 4-2.500 6 0"/>',
            '<path d="M4 20l9-9M13 11l2-5 5-2-2 5zM7 13l-2 1 1 2M11 17l-1 2 2 1"/>',
            '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="3"/>',
            '<path d="M12 3l7 3v5c0 5-3 8.500-7 10-4-1.500-7-5-7-10V6z"/><path d="M12 8v8M9 11h6"/>',
        ],
        'connect-four': [
            '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="1.800"/><circle cx="12" cy="9" r="1.800"/><circle cx="16" cy="9" r="1.800"/><circle cx="8" cy="15" r="1.800" fill="currentColor"/><circle cx="12" cy="15" r="1.800" fill="currentColor"/><circle cx="16" cy="15" r="1.800"/>',
            '<circle cx="5" cy="19" r="2.500" fill="currentColor"/><circle cx="9.700" cy="14.300" r="2.500" fill="currentColor"/><circle cx="14.300" cy="9.700" r="2.500" fill="currentColor"/><circle cx="19" cy="5" r="2.500" fill="currentColor"/>',
            '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/>',
            '<path d="M12 3v10M8 9l4 4 4-4"/><path d="M4 17h16v4H4z"/>',
            '<circle cx="8" cy="12" r="5.500"/><circle cx="16" cy="12" r="5.500" fill="currentColor" opacity=".4"/>',
            '<circle cx="5" cy="12" r="2.500" fill="currentColor"/><circle cx="12" cy="12" r="2.500" fill="currentColor"/><circle cx="19" cy="12" r="2.500" fill="currentColor"/><path d="M2 18h20M2 6h20"/>',
            '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
            '<path d="M7 4h10v5a5 5 0 01-10 0zM12 14v4M8 21h8M17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3"/>',
        ],
        faceguess: [
            '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/><path d="M8.500 14.500c2 2 5 2 7 0"/>',
            '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 114 2c-1 .700-1.500 1.200-1.500 2.500M12 17h.010"/>',
            '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M20.500 20.500l-5.200-5.200"/><circle cx="8.700" cy="9.500" r=".800" fill="currentColor"/><circle cx="12.300" cy="9.500" r=".800" fill="currentColor"/><path d="M8.500 12.300c1.300 1 2.700 1 4 0"/>',
            '<circle cx="7" cy="12" r="3.500"/><circle cx="17" cy="12" r="3.500"/><path d="M10.500 12h3M3.500 12L2 10M20.500 12L22 10"/>',
            '<path d="M4 9c0-4 3.500-6 8-6s8 2 8 6H4zM3 9h18M9 3l1 6M15 3l-1 6"/><circle cx="12" cy="15" r="5"/>',
            '<rect x="3" y="3" width="7.500" height="8" rx="1.500"/><rect x="13.500" y="3" width="7.500" height="8" rx="1.500"/><rect x="3" y="13" width="7.500" height="8" rx="1.500" fill="currentColor" opacity=".35"/><rect x="13.500" y="13" width="7.500" height="8" rx="1.500"/>',
            '<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
            '<circle cx="12" cy="13" r="8"/><path d="M5 9l-1-6 5 3M19 9l1-6-5 3"/><circle cx="9.300" cy="12" r="1" fill="currentColor"/><circle cx="14.700" cy="12" r="1" fill="currentColor"/><path d="M10 16c1.300.800 2.700.800 4 0"/>',
        ],
    };
    /** Two colours of each game (its board, its pieces) for the heart of a badge. */
    const PALETTE = {
        chess: ['#7A4E2D', '#F0D9B5'], sudoku: ['#2563EB', '#DBE7FF'], 'prism-mine': ['#7C3AED', '#FDE68A'], letterhop: ['#E8590C', '#FFEDD5'],
        'sea-battle': ['#0E7490', '#CFFAFE'], 'connect-four': ['#DC2626', '#FDE047'], faceguess: ['#DB2777', '#FCE7F3'], jigsaw: ['#059669', '#D1FAE5'],
    };
    const METAL = [
        ['#F2B98A', '#B8693A', '#7A3F1D'], // bronze
        ['#F4F6FA', '#AEB7C6', '#69748A'], // silver
        ['#FFE58A', '#F2B01E', '#A86A00'], // gold
        ['#B9F6FF', '#5B8DEF', '#7C3AED'], // crystal
    ];

    /** [family, grade 0…3, emblem 0…7, the number written on it]. */
    const BADGES = {
        win_1: ['medal', 0, 0, '1'], win_10: ['medal', 1, 0, '10'], win_50: ['medal', 2, 0, '50'], win_200: ['medal', 3, 0, '200'],
        level_10: ['shield', 0, 6, '10'], level_50: ['shield', 1, 6, '50'], level_100: ['shield', 2, 6, '100'], level_200: ['shield', 2, 6, '200'], level_300: ['shield', 3, 6, '300'],
        stars_30: ['burst', 1, 5, '★'], stars_150: ['burst', 3, 5, '★'],
        survival_5: ['flame', 0, 3, '5'], survival_10: ['flame', 2, 3, '10'], survival_20: ['flame', 3, 3, '20'],
        flawless_10: ['gem', 2, 4, ''],
        friend_1: ['duo', 0, 1, ''], friend_5: ['duo', 2, 1, '5'],
        rival_1: ['duel', 1, 2, ''], rival_10: ['duel', 3, 2, '10'],
        rank_4: ['laurel', 1, 7, ''], rank_7: ['laurel', 2, 7, ''], rank_9: ['laurel', 3, 7, ''],
        daily_1: ['sun', 0, 0, '1'], daily_7: ['sun', 2, 0, '7'], daily_30: ['sun', 3, 0, '30'],
        learn_all: ['book', 2, 4, ''],
    };

    const TINTS = {t_ink: ['#334155', '#0F172A'], t_sky: ['#60A5FA', '#2563EB'], t_mint: ['#5EEAD4', '#0F9D8A'], t_coral: ['#FDA4AF', '#E5484D'], t_amber: ['#FCD34D', '#D97706'], t_violet: ['#C4B5FD', '#7C3AED'],
        t_rose: ['#F9A8D4', '#DB2777'], t_night: ['#312E81', '#0B1120'], t_gold: ['#FFE58A', '#C98A00'], t_prism: ['#67E8F9', '#A855F7']};

    function svg(size, inner, cls) {
        const s = document.createElementNS(NS, 'svg');
        s.setAttribute('viewBox', '0 0 120 120');
        s.setAttribute('width', size);
        s.setAttribute('height', size);
        s.setAttribute('class', cls);
        s.setAttribute('aria-hidden', 'true');
        s.innerHTML = inner; // built from the tables above only
        return s;
    }

    const emblemOf = (C, i) => (EMBLEMS[C.slug] || EMBLEMS.sudoku)[i] || EMBLEMS.sudoku[0];
    const glyph = (path, x, y, size, color) => `<g transform="translate(${x} ${y}) scale(${size / 24})" fill="none" stroke="${color}" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" color="${color}">${path}</g>`;
    const poly = (n, r1, r2, cx, cy, rot) => {
        const pts = [];
        for (let i = 0; i < n * 2; i++) {
            const a = Math.PI * i / n + (rot || 0), r = i % 2 ? r2 : r1;
            pts.push((cx + r * Math.sin(a)).toFixed(1) + ',' + (cy - r * Math.cos(a)).toFixed(1));
        }
        return pts.join(' ');
    };

    /** The body of each family, around a heart 30 wide at (60, 58). */
    const SHAPES = {
        medal: (g) => `<path d="M38 8h16l8 30H46zM82 8H66l-8 30h16z" fill="url(#${g}r)"/><circle cx="60" cy="66" r="42" fill="url(#${g}m)" stroke="url(#${g}e)" stroke-width="4"/>`,
        shield: (g) => `<path d="M60 8l42 14v32c0 30-18 48-42 58C36 102 18 84 18 54V22z" fill="url(#${g}m)" stroke="url(#${g}e)" stroke-width="4" stroke-linejoin="round"/>`,
        burst: (g) => `<polygon points="${poly(12, 54, 43, 60, 60)}" fill="url(#${g}m)" stroke="url(#${g}e)" stroke-width="3.500" stroke-linejoin="round"/>`,
        flame: (g) => `<path d="M60 6c6 16 30 26 30 56a30 30 0 01-60 0c0-12 6-18 12-26 2 8 6 10 10 10-4-14 0-28 8-40z" fill="url(#${g}m)" stroke="url(#${g}e)" stroke-width="4" stroke-linejoin="round" transform="translate(0 6)"/>`,
        gem: (g) => `<polygon points="${poly(4, 52, 49, 60, 60)}" fill="url(#${g}m)" stroke="url(#${g}e)" stroke-width="4" stroke-linejoin="round"/><path d="M60 14v92M14 60h92" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>`,
        duo: (g) => `<circle cx="44" cy="62" r="34" fill="url(#${g}m)" stroke="url(#${g}e)" stroke-width="4" opacity=".75"/><circle cx="76" cy="62" r="34" fill="url(#${g}m)" stroke="url(#${g}e)" stroke-width="4" opacity=".75"/><circle cx="60" cy="62" r="34" fill="url(#${g}m)" stroke="url(#${g}e)" stroke-width="4"/>`,
        duel: (g) => `<path d="M14 14l66 66M106 14L40 80" stroke="url(#${g}e)" stroke-width="9" stroke-linecap="round"/><path d="M70 92l22-22M50 92L28 70" stroke="url(#${g}e)" stroke-width="7" stroke-linecap="round"/><circle cx="60" cy="56" r="36" fill="url(#${g}m)" stroke="url(#${g}e)" stroke-width="4"/>`,
        laurel: (g) => {
            let leaves = '';
            for (let i = 0; i < 7; i++) for (const side of [-1, 1]) {
                const a = (0.35 + i * 0.36) * side, x = 60 + 48 * Math.sin(a), y = 66 + 46 * Math.cos(a);
                leaves += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="5" ry="11" fill="url(#${g}e)" transform="rotate(${(-a * 180 / Math.PI + side * 62).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
            }
            return leaves + `<circle cx="60" cy="62" r="33" fill="url(#${g}m)" stroke="url(#${g}e)" stroke-width="4"/><path d="M44 18l6 9 10-13 10 13 6-9v16H44z" fill="url(#${g}m)" stroke="url(#${g}e)" stroke-width="3" stroke-linejoin="round"/>`;
        },
        sun: (g) => `<polygon points="${poly(16, 56, 46, 60, 60)}" fill="url(#${g}e)"/><circle cx="60" cy="60" r="41" fill="url(#${g}m)" stroke="url(#${g}e)" stroke-width="3"/>`,
        book: (g) => `<path d="M12 26c18-8 34-6 48 4 14-10 30-12 48-4v66c-18-8-34-6-48 4-14-10-30-12-48-4z" fill="url(#${g}m)" stroke="url(#${g}e)" stroke-width="4" stroke-linejoin="round"/><path d="M60 30v66" stroke="url(#${g}e)" stroke-width="3"/>`,
    };
    const HEART = {flame: [60, 72], laurel: [60, 62], duel: [60, 56], medal: [60, 66], shield: [60, 56]};

    /** A badge as an SVG element. off: not earned yet (grey, no shine). */
    function badge(id, C, off) {
        const def = BADGES[id] || ['medal', 0, 0, ''];
        const [family, grade, emb, label] = def;
        const g = 'gkb' + (++seq);
        const metal = off ? ['#E3E7EE', '#B4BCCB', '#8B95A8'] : METAL[grade];
        const pal = off ? ['#8B95A8', '#F1F3F7'] : (PALETTE[C.slug] || PALETTE.sudoku);
        const [cx, cy] = HEART[family] || [60, 60];
        const defs = `<defs><linearGradient id="${g}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${metal[0]}"/><stop offset=".55" stop-color="${metal[1]}"/><stop offset="1" stop-color="${metal[grade === 3 && !off ? 2 : 1]}"/></linearGradient>`
            + `<linearGradient id="${g}e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${metal[1]}"/><stop offset="1" stop-color="${metal[2]}"/></linearGradient>`
            + `<linearGradient id="${g}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal[0]}"/><stop offset="1" stop-color="${pal[0]}" stop-opacity=".7"/></linearGradient>`
            + `<radialGradient id="${g}h" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="${pal[1]}"/></radialGradient></defs>`;
        const heart = `<circle cx="${cx}" cy="${cy}" r="25" fill="url(#${g}h)" stroke="${metal[2]}" stroke-opacity=".5" stroke-width="1.500"/>` + glyph(emblemOf(C, emb), cx - 16, cy - 16, 32, pal[0]);
        const tag = label ? `<g><rect x="${60 - (label.length * 5 + 9)}" y="${cy + 19}" width="${label.length * 10 + 18}" height="20" rx="10" fill="${pal[0]}" stroke="#fff" stroke-width="2"/><text x="60" y="${cy + 33.500}" text-anchor="middle" font-family="inherit" font-size="13" font-weight="800" fill="#fff">${label}</text></g>` : '';
        const shine = off ? '' : `<path d="M30 34c8-12 20-18 34-18" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/>`;
        return svg(96, defs + SHAPES[family](g) + heart + shine + tag, 'gk-badge-art');
    }

    /** The picture of a player: "emblem:tint:frame" (ids of the shop). Anything unknown falls back to the first one. */
    function avatar(av, size, C) {
        const p = String(av || '').split(':');
        const e = /^e[1-8]$/.test(p[0]) ? +p[0][1] - 1 : 0;
        const tint = TINTS[p[1]] || TINTS.t_ink;
        const frame = ['f_plain', 'f_ring', 'f_dash', 'f_double', 'f_laurel', 'f_star', 'f_crown'].includes(p[2]) ? p[2] : 'f_plain';
        const g = 'gka' + (++seq);
        let ring = '';
        if (frame === 'f_ring') ring = '<circle cx="60" cy="60" r="55" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="5"/>';
        if (frame === 'f_dash') ring = '<circle cx="60" cy="60" r="54" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="5" stroke-dasharray="10 8" stroke-linecap="round"/>';
        if (frame === 'f_double') ring = '<circle cx="60" cy="60" r="56" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="3"/><circle cx="60" cy="60" r="48" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2"/>';
        if (frame === 'f_laurel') ring = SHAPES.laurel(g).replace(/<circle[^>]+\/>/, '').replace(/<path d="M44 18[^>]+\/>/, '');
        if (frame === 'f_star') ring = `<polygon points="${poly(14, 59, 52, 60, 60)}" fill="none" stroke="#FFE58A" stroke-width="4" stroke-linejoin="round"/>`;
        if (frame === 'f_crown') ring = '<circle cx="60" cy="60" r="55" fill="none" stroke="#FFE58A" stroke-width="5"/><path d="M38 20l8 10 14-18 14 18 8-10v20H38z" fill="#FFE58A" stroke="#A86A00" stroke-width="2.500" stroke-linejoin="round"/>';
        const defs = `<defs><linearGradient id="${g}t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${tint[0]}"/><stop offset="1" stop-color="${tint[1]}"/></linearGradient>`
            + `<linearGradient id="${g}e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE58A"/><stop offset="1" stop-color="#C98A00"/></linearGradient></defs>`;
        return svg(size, defs + `<circle cx="60" cy="60" r="60" fill="url(#${g}t)"/>` + glyph(emblemOf(C, e), 28, frame === 'f_crown' ? 36 : 28, 64, '#fff') + ring, 'gk-avatar');
    }

    /** The ids of the badges of a game, in the order they are shown. */
    function list(C) {
        return Object.keys(BADGES).filter(id => (id.indexOf('daily_') !== 0 || C.daily) && (id !== 'learn_all' || C.lessons > 0));
    }

    return {badge, avatar, list};
})();
