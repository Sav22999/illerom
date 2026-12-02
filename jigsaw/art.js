/*
 * Jigsaw — the pictures. Every picture of a puzzle is drawn here from a seed: nothing is downloaded, the same level
 * gives the same picture on every device, and a picture can be drawn at any size and shape (a small one for the
 * lists, a tall one on a phone, a wide one on a desk).
 *
 * A world is a theme: its drawings (the "motifs", each in a 100 × 100 box around 0,0) and its scenes (how a
 * picture is composed). The level decides the scene and how busy it is: the further, the more alike the pieces.
 */
window.JigsawArt = (function () {
    'use strict';

    const TAU = Math.PI * 2;
    const PER_WORLD = 30;

    /** Numbers between 0 and 1, always the same series for the same seed (mulberry32). */
    function rng(seed) {
        let a = seed >>> 0;
        return function () {
            a = (a + 0x6D2B79F5) >>> 0;
            let x = Math.imul(a ^ (a >>> 15), 1 | a);
            x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
            return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
        };
    }

    // ------------------------------------------------------------------ motifs
    // A shape: ['c', fill, x, y, r] circle · ['e', fill, x, y, rx, ry, rot] ellipse · ['r', fill, x, y, w, h, radius]
    // · ['p', fill, svg path] · ['s', stroke, svg path, width, dash] line · ['o', stroke, x, y, rx, ry, rot, width] ring
    const EYE = '#263238';
    const M = {
        // --- fruit
        apple: [['p', '#7a4a21', 'M-2,-26 Q-2,-40 6,-46 L10,-43 Q4,-37 4,-26Z'], ['e', '#4caf50', 16, -38, 11, 5, -0.5],
            ['p', '#e53935', 'M0,-26 C-14,-36 -40,-28 -38,2 C-36,30 -16,42 0,36 C16,42 36,30 38,2 C40,-28 14,-36 0,-26Z'], ['e', '#ff8a80', -20, -6, 6, 12, 0.4]],
        pear: [['p', '#6d4c41', 'M-2,-33 L0,-47 L4,-46 L3,-33Z'], ['e', '#43a047', 13, -40, 10, 4, -0.4],
            ['p', '#c0ca33', 'M0,-34 C10,-34 12,-22 12,-12 C12,0 30,6 30,22 C30,38 14,44 0,44 C-14,44 -30,38 -30,22 C-30,6 -12,0 -12,-12 C-12,-22 -10,-34 0,-34Z'], ['e', '#e6ee9c', -14, 18, 5, 10, 0.3]],
        orange: [['c', '#fb8c00', 0, 4, 38], ['c', '#ffb74d', -14, -10, 9], ['e', '#43a047', 8, -36, 11, 5, -0.3], ['c', '#6d4c41', 0, -33, 3]],
        lemon: [['p', '#fdd835', 'M-44,0 C-36,-30 20,-36 38,-8 L46,-2 L40,8 C26,36 -30,32 -44,0Z'], ['e', '#fff59d', -10, -10, 14, 6, -0.2]],
        cherry: [['s', '#558b2f', 'M-18,10 Q-6,-30 10,-40 M18,16 Q16,-20 10,-40', 3.5], ['e', '#43a047', 24, -38, 13, 5, 0.2],
            ['c', '#c62828', -18, 22, 18], ['c', '#d32f2f', 18, 26, 18], ['c', '#ff8a80', -24, 16, 4], ['c', '#ff8a80', 12, 20, 4]],
        strawberry: [['p', '#e53935', 'M0,44 C-30,24 -40,-4 -30,-22 C-18,-34 18,-34 30,-22 C40,-4 30,24 0,44Z'],
            ['p', '#43a047', 'M0,-22 L-26,-30 L-12,-36 L-14,-46 L0,-38 L14,-46 L12,-36 L26,-30Z'],
            ['c', '#ffeb3b', -12, -6, 2.2], ['c', '#ffeb3b', 10, -8, 2.2], ['c', '#ffeb3b', 0, 8, 2.2], ['c', '#ffeb3b', -16, 12, 2.2], ['c', '#ffeb3b', 14, 12, 2.2], ['c', '#ffeb3b', 0, 26, 2.2]],
        melon: [['p', '#2e7d32', 'M-46,-16 A46,46 0 0 0 46,-16Z'], ['p', '#f1f8e9', 'M-40,-16 A40,40 0 0 0 40,-16Z'], ['p', '#ef5350', 'M-35,-16 A35,35 0 0 0 35,-16Z'],
            ['e', '#3e2723', -16, -4, 2.5, 4, 0.3], ['e', '#3e2723', 0, 6, 2.5, 4], ['e', '#3e2723', 16, -4, 2.5, 4, -0.3], ['e', '#3e2723', -6, -9, 2.2, 3.5]],
        grapes: [['s', '#6d4c41', 'M0,-22 L2,-42', 3.5], ['e', '#43a047', 16, -34, 13, 6, 0.3], ['c', '#7b1fa2', -16, -12, 12], ['c', '#8e24aa', 0, -16, 12], ['c', '#7b1fa2', 16, -12, 12],
            ['c', '#8e24aa', -8, 4, 12], ['c', '#6a1b9a', 8, 4, 12], ['c', '#7b1fa2', 0, 22, 12], ['c', '#ce93d8', -4, -20, 3], ['c', '#ce93d8', -12, 0, 3], ['c', '#ce93d8', -4, 18, 3]],
        banana: [['p', '#fdd835', 'M-40,-16 C-30,24 20,36 44,6 L40,0 C20,16 -16,10 -30,-20Z'], ['p', '#6d4c41', 'M-42,-18 L-30,-24 L-28,-18 L-38,-12Z'], ['s', '#f9a825', 'M-30,-6 C-18,16 14,22 36,6', 2]],
        // --- vegetables
        carrot: [['p', '#43a047', 'M0,-22 L-14,-46 L-4,-38 L1,-48 L6,-38 L16,-46 L4,-22Z'], ['p', '#fb8c00', 'M-12,-22 L14,-22 Q8,20 0,46 Q-10,20 -12,-22Z'], ['s', '#e65100', 'M-6,-8 L4,-8 M-3,6 L6,6 M-2,20 L3,20', 2]],
        tomato: [['c', '#e53935', 0, 6, 36], ['p', '#2e7d32', 'M0,-24 L-22,-34 L-8,-22 L-20,-10 L0,-18 L20,-10 L8,-22 L22,-34Z'], ['e', '#ff8a80', -16, -2, 6, 10, 0.5]],
        eggplant: [['p', '#6a1b9a', 'M-6,-24 C-34,-10 -34,40 -4,44 C26,46 30,6 12,-24Z'], ['p', '#43a047', 'M-10,-22 L16,-22 L20,-36 L8,-30 L4,-46 L-2,-30 L-14,-34Z'], ['e', '#ab47bc', -16, 10, 5, 14, 0.2]],
        pepper: [['p', '#2e7d32', 'M-4,-20 L-2,-42 L8,-42 L5,-20Z'], ['p', '#f9a825', 'M-26,-20 C-40,10 -24,44 -8,40 Q0,46 8,40 C24,44 40,10 26,-20 Q14,-30 0,-22 Q-14,-30 -26,-20Z'], ['e', '#fff176', -18, 0, 5, 14, 0.2]],
        broccoli: [['r', '#8bc34a', -9, 0, 18, 44, 6], ['c', '#2e7d32', -20, -8, 18], ['c', '#388e3c', 18, -10, 18], ['c', '#43a047', 0, -24, 20], ['c', '#2e7d32', 0, -4, 14]],
        corn: [['p', '#7cb342', 'M-24,44 C-34,10 -20,-10 0,-6 C20,-10 34,10 24,44Z'], ['e', '#fdd835', 0, -4, 15, 38], ['s', '#f9a825', 'M-9,-24 L9,-24 M-12,-10 L12,-10 M-12,4 L12,4 M0,-40 L0,20', 1.5],
            ['p', '#8bc34a', 'M-24,44 C-22,20 -12,8 0,14 C12,8 22,20 24,44Z']],
        mushroom: [['p', '#efebe9', 'M-12,0 L12,0 Q18,40 0,44 Q-18,40 -12,0Z'], ['p', '#e53935', 'M-44,4 C-44,-50 44,-50 44,4 Q0,14 -44,4Z'], ['c', '#fff', -18, -18, 7], ['c', '#fff', 12, -24, 6], ['c', '#fff', 22, -6, 4]],
        peas: [['p', '#7cb342', 'M-46,-8 Q0,-34 46,-8 Q0,40 -46,-8Z'], ['c', '#c5e1a5', -20, -2, 9], ['c', '#c5e1a5', 0, 2, 10], ['c', '#c5e1a5', 20, -2, 9], ['p', '#558b2f', 'M-46,-8 Q0,44 46,-8 Q0,22 -46,-8Z']],
        pumpkin: [['r', '#558b2f', -4, -38, 8, 16, 3], ['e', '#ef6c00', -20, 8, 20, 30], ['e', '#ef6c00', 20, 8, 20, 30], ['e', '#fb8c00', 0, 8, 22, 33]],
        // --- animals
        cat: [['p', '#f6a13a', 'M-34,-10 L-36,-44 L-12,-28Z'], ['p', '#f6a13a', 'M34,-10 L36,-44 L12,-28Z'], ['c', '#f6a13a', 0, 6, 36], ['e', '#ffe0b2', 0, 20, 12, 8],
            ['e', EYE, -14, 0, 4, 6], ['e', EYE, 14, 0, 4, 6], ['p', '#e57373', 'M-4,13 L4,13 L0,18Z'], ['s', '#5d4037', 'M-12,19 L-30,15 M-12,23 L-30,27 M12,19 L30,15 M12,23 L30,27', 1.5]],
        dog: [['e', '#8d6e63', -32, -6, 10, 24, 0.3], ['e', '#8d6e63', 32, -6, 10, 24, -0.3], ['c', '#d7b899', 0, 4, 34], ['e', '#fff3e0', 0, 18, 16, 13],
            ['c', EYE, -13, -4, 4.5], ['c', EYE, 13, -4, 4.5], ['e', EYE, 0, 12, 6, 4.5], ['p', '#e57373', 'M-4,22 Q0,32 4,22Z']],
        rabbit: [['e', '#eeeeee', -14, -34, 8, 22, -0.15], ['e', '#eeeeee', 14, -34, 8, 22, 0.15], ['e', '#f8bbd0', -14, -34, 4, 15, -0.15], ['e', '#f8bbd0', 14, -34, 4, 15, 0.15],
            ['c', '#eeeeee', 0, 10, 30], ['c', EYE, -11, 4, 4], ['c', EYE, 11, 4, 4], ['e', '#f48fb1', 0, 15, 4, 3], ['s', '#9e9e9e', 'M0,18 L0,24 M0,24 Q-6,30 -10,25 M0,24 Q6,30 10,25', 1.6]],
        bear: [['c', '#795548', -28, -24, 13], ['c', '#795548', 28, -24, 13], ['c', '#a1887f', -28, -24, 6], ['c', '#a1887f', 28, -24, 6], ['c', '#795548', 0, 6, 36],
            ['e', '#d7ccc8', 0, 18, 15, 12], ['c', '#212121', -13, 0, 4], ['c', '#212121', 13, 0, 4], ['e', '#212121', 0, 12, 6, 4]],
        fox: [['p', '#ef6c00', 'M-40,-40 L-8,-18 L-34,4Z'], ['p', '#ef6c00', 'M40,-40 L8,-18 L34,4Z'], ['p', '#ef6c00', 'M-38,-12 Q0,-34 38,-12 L0,42Z'],
            ['p', '#fff', 'M-30,2 L0,42 L30,2 Q16,18 0,10 Q-16,18 -30,2Z'], ['c', '#212121', -13, -4, 4], ['c', '#212121', 13, -4, 4], ['c', '#212121', 0, 38, 5]],
        pig: [['p', '#f48fb1', 'M-34,-18 L-26,-42 L-10,-28Z'], ['p', '#f48fb1', 'M34,-18 L26,-42 L10,-28Z'], ['c', '#f8bbd0', 0, 6, 36], ['e', '#f06292', 0, 16, 15, 11],
            ['e', '#ad1457', -5, 16, 2.5, 4], ['e', '#ad1457', 5, 16, 2.5, 4], ['c', '#212121', -14, -4, 4], ['c', '#212121', 14, -4, 4]],
        frog: [['c', '#66bb6a', -20, -22, 14], ['c', '#66bb6a', 20, -22, 14], ['e', '#66bb6a', 0, 10, 40, 30], ['c', '#fff', -20, -22, 9], ['c', '#fff', 20, -22, 9],
            ['c', '#212121', -20, -22, 4.5], ['c', '#212121', 20, -22, 4.5], ['s', '#1b5e20', 'M-20,14 Q0,30 20,14', 3]],
        owl: [['p', '#6d4c41', 'M-34,-30 L-22,-44 L-10,-34Z'], ['p', '#6d4c41', 'M34,-30 L22,-44 L10,-34Z'], ['e', '#8d6e63', 0, 4, 34, 40], ['e', '#d7ccc8', 0, 20, 20, 22],
            ['c', '#fff', -14, -10, 13], ['c', '#fff', 14, -10, 13], ['c', '#212121', -14, -10, 6], ['c', '#212121', 14, -10, 6], ['p', '#ffb300', 'M-5,0 L5,0 L0,10Z']],
        panda: [['c', '#212121', -28, -26, 13], ['c', '#212121', 28, -26, 13], ['c', '#fafafa', 0, 6, 36], ['e', '#212121', -15, 2, 9, 11, 0.4], ['e', '#212121', 15, 2, 9, 11, -0.4],
            ['c', '#fff', -14, 1, 3.5], ['c', '#fff', 14, 1, 3.5], ['e', '#212121', 0, 18, 5, 3.5]],
        lion: [['c', '#bf6a1f', 0, 4, 44], ['c', '#f6b352', 0, 6, 30], ['e', '#fff3e0', 0, 18, 12, 9], ['c', '#212121', -12, 0, 4], ['c', '#212121', 12, 0, 4], ['p', '#5d4037', 'M-4,12 L4,12 L0,17Z']],
        fish: [['p', '#ff7043', 'M30,0 L48,-18 L48,18Z'], ['e', '#ffa726', -4, 0, 36, 22], ['c', '#fff', -22, -5, 6], ['c', '#212121', -23, -5, 3], ['s', '#e65100', 'M-2,-14 Q8,0 -2,14', 2.5]],
        // --- blue
        drop: [['p', '#29b6f6', 'M0,-44 C24,-10 32,6 32,16 A32,32 0 0 1 -32,16 C-32,6 -24,-10 0,-44Z'], ['e', '#b3e5fc', -12, 14, 6, 12, 0.4]],
        whale: [['p', '#1565c0', 'M-44,4 C-40,-26 10,-30 26,-6 L40,-22 L46,-4 L36,6 C30,30 -36,34 -44,4Z'], ['p', '#bbdefb', 'M-42,10 Q-10,30 30,12 Q10,34 -24,28 Q-38,22 -42,10Z'],
            ['c', '#fff', -26, -2, 4], ['c', '#0d47a1', -26, -2, 2], ['s', '#90caf9', 'M-8,-26 Q-12,-40 -20,-40 M-8,-26 Q-4,-40 4,-40', 3]],
        boat: [['s', '#5d4037', 'M0,-44 L0,20', 3], ['p', '#fff', 'M3,-40 L3,14 L32,14Z'], ['p', '#bbdefb', 'M-4,-28 L-4,14 L-28,14Z'], ['p', '#1976d2', 'M-36,20 L36,20 L26,38 L-26,38Z']],
        cloud: [['c', '#f5fbff', -18, 6, 16], ['c', '#f5fbff', 0, -6, 20], ['c', '#f5fbff', 20, 6, 15], ['r', '#f5fbff', -32, 6, 66, 16, 8]],
        anchor: [['o', '#1a237e', 0, -34, 7, 7, 0, 5], ['s', '#1a237e', 'M0,-26 L0,34 M-16,-10 L16,-10 M-30,12 Q-26,36 0,36 Q26,36 30,12', 6]],
        jelly: [['s', '#9fa8da', 'M-20,2 Q-26,20 -18,38 M-7,2 Q-12,22 -5,40 M7,2 Q12,22 5,40 M20,2 Q26,20 18,38', 4], ['p', '#7986cb', 'M-30,2 A30,32 0 0 1 30,2Z'], ['c', '#c5cae9', -10, -14, 4]],
        bluefish: [['p', '#0288d1', 'M30,0 L48,-18 L48,18Z'], ['e', '#4fc3f7', -4, 0, 36, 22], ['c', '#fff', -22, -5, 6], ['c', '#01579b', -23, -5, 3], ['s', '#0277bd', 'M-2,-14 Q8,0 -2,14', 2.5]],
        umbrella: [['s', '#5d4037', 'M0,-2 L0,34 Q0,44 -10,40', 3.5], ['p', '#1e88e5', 'M-44,0 A44,40 0 0 1 44,0 Q33,-10 22,0 Q11,-10 0,0 Q-11,-10 -22,0 Q-33,-10 -44,0Z'], ['c', '#5d4037', 0, -41, 2.5]],
        // --- green
        leaf: [['p', '#43a047', 'M-40,36 C-44,-10 0,-44 44,-40 C44,4 10,44 -40,36Z'], ['s', '#c8e6c9', 'M-36,32 L30,-28 M-10,10 L-12,-12 M4,-4 L20,-2', 2.5]],
        clover: [['s', '#1b5e20', 'M0,6 Q4,34 14,44', 4], ['c', '#2e7d32', -14, -14, 16], ['c', '#388e3c', 14, -14, 16], ['c', '#388e3c', -14, 12, 16], ['c', '#2e7d32', 14, 12, 16]],
        cactus: [['s', '#43a047', 'M-12,4 L-28,4 L-28,-14 M12,-4 L30,-4 L30,-24', 10], ['r', '#43a047', -12, -40, 24, 74, 12], ['p', '#d84315', 'M-18,30 L18,30 L14,48 L-14,48Z'], ['c', '#f06292', 0, -42, 5],
            ['s', '#a5d6a7', 'M0,-30 L0,24', 2, [3, 5]]],
        tree: [['r', '#6d4c41', -5, 10, 10, 36, 2], ['c', '#388e3c', 0, -12, 28], ['c', '#43a047', -14, -2, 16], ['c', '#4caf50', 12, -18, 14]],
        pine: [['r', '#6d4c41', -4, 28, 8, 18, 1], ['p', '#2e7d32', 'M0,-46 L20,-14 L8,-14 L26,10 L10,10 L30,32 L-30,32 L-10,10 L-26,10 L-8,-14 L-20,-14Z']],
        turtle: [['e', '#8bc34a', -20, 22, 7, 5], ['e', '#8bc34a', 20, 22, 7, 5], ['e', '#8bc34a', -20, -22, 7, 5], ['e', '#8bc34a', 20, -22, 7, 5], ['c', '#8bc34a', 38, -4, 10], ['c', '#212121', 41, -6, 1.8],
            ['e', '#2e7d32', 0, 0, 30, 24], ['s', '#81c784', 'M-14,-10 L14,-10 M-18,6 L18,6 M0,-22 L0,22', 2.5]],
        avocado: [['p', '#33691e', 'M0,-44 C20,-44 22,-14 30,6 C38,30 20,46 0,46 C-20,46 -38,30 -30,6 C-22,-14 -20,-44 0,-44Z'],
            ['p', '#dce775', 'M0,-36 C14,-36 16,-12 23,6 C30,26 16,39 0,39 C-16,39 -30,26 -23,6 C-16,-12 -14,-36 0,-36Z'], ['c', '#6d4c41', 0, 14, 13]],
        // --- Italy
        pizza: [['c', '#d9a05b', 0, 0, 44], ['c', '#e53935', 0, 0, 38], ['c', '#ffe082', 0, 0, 35], ['c', '#c62828', -14, -12, 7], ['c', '#c62828', 14, -8, 7], ['c', '#c62828', 0, 16, 7],
            ['c', '#c62828', -20, 12, 5], ['c', '#c62828', 18, 16, 5], ['e', '#43a047', 2, -24, 6, 3, 0.5], ['e', '#43a047', -4, 2, 6, 3, -0.6]],
        gelato: [['p', '#d9a05b', 'M-18,0 L18,0 L0,46Z'], ['s', '#b57a3a', 'M-12,10 L8,24 M12,10 L-8,24 M-6,26 L4,34', 1.5], ['c', '#f8bbd0', -10, -10, 16], ['c', '#fff59d', 10, -10, 16], ['c', '#a5d6a7', 0, -26, 16], ['c', '#e53935', 0, -44, 5]],
        pisa: [['p', '#f5f0e6', 'M-20,44 L-8,-36 L20,-32 L14,44Z'], ['p', '#e0d6c8', 'M-6,-36 L-4,-46 L16,-43 L18,-32Z'], ['s', '#bcaaa4', 'M-17,24 L15,26 M-14,4 L17,7 M-11,-16 L18,-12', 2.5],
            ['s', '#8d6e63', 'M-12,34 L10,35 M-10,14 L12,16 M-7,-6 L14,-3 M-4,-26 L15,-23', 5, [3, 4]], ['p', '#e53935', 'M5,-46 L5,-57 L15,-52Z']],
        colosseum: [['p', '#e0c9a6', 'M-44,-6 L-44,-34 L-10,-34 L-6,-24Z'], ['p', '#e0c9a6', 'M-44,34 L-44,-6 Q-44,-22 -20,-24 L24,-24 Q44,-22 44,-2 L44,34Z'],
            ['r', '#8d6e63', -37, 12, 10, 22, 5], ['r', '#8d6e63', -21, 12, 10, 22, 5], ['r', '#8d6e63', -5, 12, 10, 22, 5], ['r', '#8d6e63', 11, 12, 10, 22, 5], ['r', '#8d6e63', 27, 12, 10, 22, 5],
            ['r', '#8d6e63', -37, -14, 10, 16, 5], ['r', '#8d6e63', -21, -14, 10, 16, 5], ['r', '#8d6e63', -5, -14, 10, 16, 5], ['r', '#8d6e63', 11, -14, 10, 16, 5], ['r', '#8d6e63', 27, -12, 10, 14, 5]],
        gondola: [['s', '#8d6e63', 'M14,-36 L-14,22', 2.5], ['r', '#fafafa', -2, -22, 8, 24, 2], ['s', '#1565c0', 'M-2,-16 L6,-16 M-2,-9 L6,-9 M-2,-2 L6,-2', 2], ['c', '#f6c9a0', 2, -28, 6], ['e', '#f5deb3', 2, -34, 9, 3],
            ['p', '#212121', 'M-46,6 Q-40,-10 -40,-22 L-36,-22 Q-34,0 -20,6 L24,6 Q40,4 46,-14 Q48,14 30,18 L-30,18 Q-42,16 -46,6Z']],
        espresso: [['s', '#bdbdbd', 'M-8,-20 Q-14,-30 -8,-40 M8,-20 Q2,-30 8,-40', 3], ['e', '#fafafa', 0, 30, 34, 7], ['s', '#fafafa', 'M24,0 Q42,2 22,16', 5], ['p', '#fafafa', 'M-24,-8 L24,-8 Q22,26 0,26 Q-22,26 -24,-8Z'], ['e', '#4e342e', 0, -8, 24, 6]],
        cypress: [['r', '#6d4c41', -3, 30, 6, 16, 2], ['p', '#2e7d32', 'M0,-48 C16,-20 14,20 6,34 L-6,34 C-14,20 -16,-20 0,-48Z']],
        farfalla: [['p', '#fdd835', 'M-40,-22 L-6,-6 L6,-6 L40,-22 L40,22 L6,6 L-6,6 L-40,22Z'], ['s', '#f9a825', 'M-34,-12 L-34,12 M34,-12 L34,12 M-4,-6 L-4,6 M4,-6 L4,6', 2]],
        tricolore: [['r', '#43a047', -42, -28, 28, 56, 0], ['r', '#fafafa', -14, -28, 28, 56, 0], ['r', '#e53935', 14, -28, 28, 56, 0]],
        farmhouse: [['r', '#f3d9a4', -30, -6, 60, 40, 0], ['p', '#b5532a', 'M-36,-4 L-10,-26 L36,-26 L36,-4Z'], ['r', '#6d4c41', -6, 12, 12, 22, 2], ['r', '#5d4037', -24, 2, 10, 12, 1], ['r', '#5d4037', 14, 2, 10, 12, 1]],
        // --- England
        bigben: [['p', '#7b6a4d', 'M-14,-24 L0,-50 L14,-24Z'], ['r', '#c9a66b', -14, -20, 28, 66, 0], ['r', '#b8935a', -17, -24, 34, 8, 0], ['c', '#fffde7', 0, -4, 10], ['s', '#3e2723', 'M0,-4 L0,-11 M0,-4 L5,-2', 1.6],
            ['s', '#8a6d3b', 'M-7,14 L-7,42 M0,14 L0,42 M7,14 L7,42', 2]],
        bus: [['c', '#212121', -24, 30, 9], ['c', '#212121', 24, 30, 9], ['r', '#d32f2f', -44, -28, 88, 56, 8], ['r', '#bbdefb', -38, -22, 76, 14, 3], ['r', '#bbdefb', -38, 2, 52, 14, 3], ['r', '#ffcdd2', 20, 2, 16, 24, 2],
            ['s', '#d32f2f', 'M-19,-22 L-19,-8 M0,-22 L0,-8 M19,-22 L19,-8 M-19,2 L-19,16 M0,2 L0,16', 3], ['c', '#9e9e9e', -24, 30, 4], ['c', '#9e9e9e', 24, 30, 4]],
        phonebox: [['p', '#c62828', 'M-22,-36 Q0,-52 22,-36Z'], ['r', '#c62828', -20, -36, 40, 82, 3], ['r', '#fff8e1', -14, -30, 28, 7, 1], ['r', '#bbdefb', -14, -18, 28, 46, 1],
            ['s', '#c62828', 'M-5,-18 L-5,28 M5,-18 L5,28 M-14,-3 L14,-3 M-14,12 L14,12', 2.5]],
        guard: [['r', '#d32f2f', -16, 6, 32, 34, 6], ['r', '#212121', -16, 34, 32, 8, 2], ['s', '#fdd835', 'M0,10 L0,34', 2, [2, 5]], ['c', '#f6c9a0', 0, -6, 11], ['e', '#212121', 0, -26, 15, 22],
            ['c', '#212121', -4, -5, 1.6], ['c', '#212121', 4, -5, 1.6], ['s', '#212121', 'M-9,0 Q0,6 9,0', 1.5]],
        teapot: [['s', '#90caf9', 'M-28,0 Q-48,8 -28,20', 5], ['p', '#90caf9', 'M24,10 Q38,-8 38,-22 L44,-22 Q46,-10 28,16Z'], ['e', '#90caf9', 0, 8, 30, 24], ['e', '#64b5f6', 0, -14, 18, 5], ['c', '#64b5f6', 0, -22, 5],
            ['c', '#fff', -8, 8, 4], ['c', '#fff', 8, 12, 3], ['c', '#fff', 2, -2, 2.5]],
        crown: [['p', '#fdd835', 'M-36,24 L-42,-20 L-20,0 L0,-30 L20,0 L42,-20 L36,24Z'], ['r', '#f9a825', -36, 20, 72, 12, 3], ['c', '#e53935', 0, -30, 5], ['c', '#1e88e5', -42, -20, 4], ['c', '#1e88e5', 42, -20, 4],
            ['c', '#e53935', 0, 26, 4], ['c', '#43a047', -20, 26, 3.5], ['c', '#43a047', 20, 26, 3.5]],
        redumbrella: [['s', '#5d4037', 'M0,-2 L0,34 Q0,44 -10,40', 3.5], ['p', '#e53935', 'M-44,0 A44,40 0 0 1 44,0 Q33,-10 22,0 Q11,-10 0,0 Q-11,-10 -22,0 Q-33,-10 -44,0Z'], ['c', '#5d4037', 0, -41, 2.5]],
        // --- buildings
        house: [['r', '#8d6e63', 16, -38, 8, 18, 1], ['r', '#ffe0b2', -30, -6, 60, 48, 2], ['p', '#d84315', 'M-40,-4 L0,-42 L40,-4Z'], ['r', '#6d4c41', -8, 16, 16, 26, 2], ['r', '#81d4fa', -24, 4, 12, 12, 1], ['r', '#81d4fa', 12, 4, 12, 12, 1]],
        block: [['r', '#90a4ae', -22, -44, 44, 88, 2], ['s', '#fff59d', 'M-12,-34 L-12,36 M0,-34 L0,36 M12,-34 L12,36', 5, [5, 5]]],
        castle: [['r', '#bdbdbd', -34, -10, 68, 52, 0], ['r', '#bdbdbd', -42, -30, 18, 72, 0], ['r', '#bdbdbd', 24, -30, 18, 72, 0], ['s', '#bdbdbd', 'M-42,-34 L-24,-34 M24,-34 L42,-34 M-24,-14 L24,-14', 8, [6, 6]],
            ['p', '#5d4037', 'M-9,42 L-9,20 Q0,8 9,20 L9,42Z'], ['s', '#757575', 'M-33,-14 L-33,2 M33,-14 L33,2', 4], ['p', '#e53935', 'M-33,-38 L-33,-54 L-22,-49 L-33,-44Z']],
        church: [['r', '#fff3e0', -24, -4, 48, 46, 0], ['p', '#8d6e63', 'M-30,-2 L0,-24 L30,-2Z'], ['r', '#fff3e0', -9, -34, 18, 30, 0], ['p', '#8d6e63', 'M-12,-34 L0,-48 L12,-34Z'], ['p', '#5d4037', 'M-7,42 L-7,24 Q0,14 7,24 L7,42Z'], ['c', '#81d4fa', 0, 2, 6]],
        lighthouse: [['r', '#78909c', -22, 38, 44, 8, 2], ['p', '#fafafa', 'M-14,40 L-9,-24 L9,-24 L14,40Z'], ['p', '#e53935', 'M-12.5,18 L-11,0 L11,0 L12.5,18Z'], ['r', '#455a64', -12, -34, 24, 10, 1], ['r', '#fff59d', -7, -33, 14, 8, 1], ['p', '#e53935', 'M-13,-34 L0,-46 L13,-34Z']],
        windmill: [['p', '#efebe9', 'M-14,44 L-8,-8 L8,-8 L14,44Z'], ['p', '#8d6e63', 'M-11,-8 L0,-20 L11,-8Z'], ['r', '#5d4037', -5, 26, 10, 18, 1], ['s', '#6d4c41', 'M0,-12 L-30,-40 M0,-12 L28,-42 M0,-12 L30,16 M0,-12 L-28,18', 5], ['c', '#3e2723', 0, -12, 4]],
        skyscraper: [['s', '#5c6bc0', 'M0,-44 L0,-56', 2], ['p', '#5c6bc0', 'M-16,44 L-16,-30 L0,-46 L16,-30 L16,44Z'], ['s', '#c5cae9', 'M-8,-24 L-8,38 M0,-24 L0,38 M8,-24 L8,38', 3, [4, 4]]],
        factory: [['c', '#cfd8dc', 30, -42, 7], ['c', '#eceff1', 38, -52, 9], ['r', '#8d6e63', 22, -34, 14, 74, 0], ['p', '#b0bec5', 'M-42,40 L-42,0 L-22,12 L-22,0 L-2,12 L-2,0 L18,12 L18,40Z'],
            ['r', '#fff59d', -34, 22, 10, 10, 1], ['r', '#fff59d', -14, 22, 10, 10, 1], ['r', '#fff59d', 6, 22, 10, 10, 1]],
        // --- sweets
        cupcake: [['p', '#ffb74d', 'M-24,6 L24,6 L16,44 L-16,44Z'], ['s', '#f57c00', 'M-10,8 L-7,42 M0,8 L0,42 M10,8 L7,42', 2], ['c', '#f48fb1', -16, -2, 14], ['c', '#f48fb1', 16, -2, 14], ['c', '#f48fb1', 0, -14, 18], ['c', '#f8bbd0', 0, -28, 10], ['c', '#e53935', 0, -40, 6]],
        donut: [['c', '#d9a05b', 0, 0, 42], ['c', '#f06292', 0, 0, 35], ['c', '#fff8e1', 0, 0, 12], ['s', '#fff', 'M-20,-14 L-14,-18 M10,-24 L16,-20 M22,4 L26,10', 3], ['s', '#fff176', 'M-24,10 L-20,16 M-4,22 L2,26 M18,20 L22,14', 3], ['s', '#80deea', 'M-6,-26 L0,-22 M-28,-2 L-24,-8 M24,-10 L28,-6', 3]],
        lollipop: [['s', '#bcaaa4', 'M0,10 L0,48', 4], ['c', '#ef5350', 0, -12, 30], ['s', '#fff', 'M-20,-12 A20,20 0 1 1 0,8 A12,12 0 1 1 -12,-4', 4]],
        popsicle: [['r', '#d7b899', -4, 20, 8, 26, 3], ['p', '#4fc3f7', 'M-20,24 L-20,-24 Q-20,-44 0,-44 Q20,-44 20,-24 L20,24Z'], ['p', '#f06292', 'M-20,-6 L20,-6 L20,-24 Q20,-44 0,-44 Q-20,-44 -20,-24Z'], ['e', '#fff', -10, -26, 3, 8, 0.2]],
        candy: [['p', '#ab47bc', 'M-20,0 L-44,-18 L-40,0 L-44,18Z'], ['p', '#ab47bc', 'M20,0 L44,-18 L40,0 L44,18Z'], ['e', '#ce93d8', 0, 0, 24, 18], ['s', '#fff', 'M-8,-14 Q2,0 -8,14 M6,-16 Q16,0 6,16', 3]],
        cookie: [['c', '#d9a05b', 0, 0, 40], ['c', '#5d4037', -14, -12, 6], ['c', '#5d4037', 12, -16, 5], ['c', '#5d4037', 16, 8, 6], ['c', '#5d4037', -8, 14, 6], ['c', '#5d4037', -24, 8, 4], ['c', '#5d4037', 2, -2, 4]],
        cake: [['p', '#fff3e0', 'M-40,30 L-40,-6 L40,-20 L40,30Z'], ['p', '#f48fb1', 'M-40,-6 L40,-20 L40,-10 L-40,6Z'], ['s', '#e91e63', 'M-40,17 L40,10', 5], ['p', '#fafafa', 'M-40,-6 L-20,-26 L40,-20Z'], ['c', '#e53935', -4, -24, 6]],
        chocolate: [['r', '#5d4037', -28, -38, 56, 76, 5], ['s', '#795548', 'M-9,-34 L-9,10 M9,-34 L9,6 M-24,-13 L24,-13', 3], ['p', '#e53935', 'M-28,14 L28,4 L28,33 Q28,38 23,38 L-23,38 Q-28,38 -28,33Z'], ['s', '#ffcdd2', 'M-18,26 L18,20', 3]],
        // --- space
        saturn: [['c', '#ffb74d', 0, 0, 28], ['s', '#ffe0b2', 'M-22,-12 Q0,-4 22,-14 M-26,6 Q0,14 26,4', 4], ['o', '#ce93d8', 0, 0, 46, 11, -0.35, 5]],
        earth: [['c', '#42a5f5', 0, 0, 36], ['p', '#66bb6a', 'M-20,-22 Q-4,-30 4,-16 Q-2,-4 -14,-6 Q-26,-10 -20,-22Z'], ['p', '#66bb6a', 'M6,6 Q22,0 28,12 Q22,28 8,24 Q0,16 6,6Z'], ['e', '#fff', -12, 18, 10, 3], ['e', '#fff', 14, -14, 8, 2.5]],
        rocket: [['p', '#ffb300', 'M-8,28 L0,48 L8,28Z'], ['p', '#e53935', 'M-12,10 L-28,34 L-12,28Z'], ['p', '#e53935', 'M12,10 L28,34 L12,28Z'], ['p', '#eceff1', 'M0,-48 C18,-30 18,10 12,28 L-12,28 C-18,10 -18,-30 0,-48Z'],
            ['p', '#e53935', 'M0,-48 C8,-40 11,-34 12.5,-28 L-12.5,-28 C-11,-34 -8,-40 0,-48Z'], ['c', '#42a5f5', 0, -10, 8]],
        star: [['p', '#fdd835', 'M0,-44 L10.6,-14.6 L41.8,-13.6 L17.1,5.6 L25.9,35.6 L0,18 L-25.9,35.6 L-17.1,5.6 L-41.8,-13.6 L-10.6,-14.6Z']],
        moon: [['p', '#fff59d', 'M10,-42 A42,42 0 1 0 40,20 A32,32 0 1 1 10,-42Z']],
        ufo: [['e', '#80deea', 0, -10, 20, 18], ['e', '#90a4ae', 0, 4, 44, 13], ['c', '#fdd835', -24, 5, 4], ['c', '#fdd835', 0, 8, 4], ['c', '#fdd835', 24, 5, 4]],
        comet: [['p', '#ffcc80', 'M-44,-30 L10,-2 L-6,16Z'], ['p', '#ffe0b2', 'M-30,-14 L12,2 L0,14Z'], ['c', '#ffb74d', 14, 10, 16]],
        astronaut: [['r', '#eceff1', -18, 20, 36, 26, 8], ['r', '#e53935', -6, 28, 12, 6, 2], ['c', '#eceff1', 0, -8, 30], ['r', '#263238', -20, -22, 40, 26, 12], ['e', '#4fc3f7', -8, -14, 6, 4, -0.4]],
        mars: [['c', '#e57373', 0, 0, 34], ['c', '#c62828', -12, -10, 7], ['c', '#c62828', 12, 8, 9], ['c', '#c62828', -8, 18, 4], ['c', '#ef9a9a', 14, -16, 4]],
    };
    const pickM = names => names.split(' ').map(n => M[n]);

    function roundRect(p, x, y, w, h, r) {
        r = Math.min(r || 0, w / 2, h / 2);
        p.moveTo(x + r, y);
        p.arcTo(x + w, y, x + w, y + h, r);
        p.arcTo(x + w, y + h, x, y + h, r);
        p.arcTo(x, y + h, x, y, r);
        p.arcTo(x, y, x + w, y, r);
        p.closePath();
    }

    function pathOf(s) {
        if (s[0] === 'p' || s[0] === 's') return new Path2D(s[2]);
        const p = new Path2D();
        if (s[0] === 'c') p.arc(s[2], s[3], s[4], 0, TAU);
        else if (s[0] === 'e' || s[0] === 'o') p.ellipse(s[2], s[3], s[4], s[5], s[6] || 0, 0, TAU);
        else if (s[0] === 'r') roundRect(p, s[2], s[3], s[4], s[5], s[6]);
        return p;
    }

    /** Draws a motif `size` wide around (x, y). outline: a white edge all around, like a sticker. */
    function stamp(c, m, x, y, size, rot, outline) {
        if (!m.paths) m.paths = m.map(pathOf);
        c.save();
        c.translate(x, y);
        if (rot) c.rotate(rot);
        c.scale(size / 100, size / 100);
        c.lineJoin = c.lineCap = 'round';
        if (outline) {
            c.strokeStyle = outline;
            m.forEach((s, i) => {
                const line = s[0] === 's' || s[0] === 'o';
                c.lineWidth = (line ? s[s[0] === 's' ? 3 : 7] : 0) + 8;
                c.setLineDash([]);
                c.stroke(m.paths[i]);
            });
        }
        m.forEach((s, i) => {
            if (s[0] === 's' || s[0] === 'o') {
                c.strokeStyle = s[1];
                c.lineWidth = s[0] === 's' ? s[3] : s[7];
                c.setLineDash(s[0] === 's' && s[4] ? s[4] : []);
                c.stroke(m.paths[i]);
            } else {
                c.fillStyle = s[1];
                c.fill(m.paths[i]);
            }
        });
        c.restore();
    }

    // ------------------------------------------------------------------ helpers of the scenes
    function vgrad(g, colors, y0, y1) {
        const gr = g.c.createLinearGradient(0, y0 == null ? 0 : y0, 0, y1 == null ? g.h : y1);
        colors.forEach((col, i) => gr.addColorStop(colors.length > 1 ? i / (colors.length - 1) : 0, col));
        g.c.fillStyle = gr;
        g.c.fillRect(0, 0, g.w, g.h);
    }

    function disc(g, x, y, r, color, alpha) {
        g.c.globalAlpha = alpha == null ? 1 : alpha;
        g.c.fillStyle = color;
        g.c.beginPath();
        g.c.arc(x, y, r, 0, TAU);
        g.c.fill();
        g.c.globalAlpha = 1;
    }

    /** Small light marks all over, so that no two pieces of a plain background are the same. */
    function speckle(g, color, n) {
        for (let i = 0; i < n; i++) disc(g, g.r(0, g.w), g.r(0, g.h), g.u * g.r(0.5, 2.2), color, g.r(0.12, 0.3));
    }

    const background = (g, bg) => (typeof bg === 'function' ? bg(g) : (vgrad(g, bg), speckle(g, '#ffffff', 60)));

    // ------------------------------------------------------------------ scenes that work with any motifs
    /** Motifs tossed all over: more of them, and smaller, as the level grows. */
    const scatter = (motifs, bgs, outline) => g => {
        background(g, g.pick(bgs));
        const n = Math.round(10 + 34 * g.diff), cols = Math.max(2, Math.round(Math.sqrt(n * g.w / g.h))), rows = Math.ceil(n / cols);
        const cw = g.w / cols, ch = g.h / rows, list = g.shuffle(motifs.slice());
        let k = 0;
        for (let r = 0; r < rows; r++) for (let q = -1; q < cols; q++) {
            const x = (q + 0.5 + (r % 2 ? 0.5 : 0)) * cw + g.r(-0.14, 0.14) * cw, y = (r + 0.5) * ch + g.r(-0.12, 0.12) * ch;
            stamp(g.c, list[k++ % list.length], x, y, Math.min(cw, ch) * g.r(0.66, 0.92), g.r(-0.5, 0.5), outline === false ? null : '#ffffff');
        }
    };

    /** A board of coloured squares, one motif in each. */
    const tiles = (motifs, palettes) => g => {
        const pal = g.pick(palettes), short = Math.min(g.w, g.h), n = Math.max(3, Math.min(7, Math.round(3 + 4 * g.diff)));
        const cols = Math.max(2, Math.round(g.w / (short / n))), rows = Math.max(2, Math.round(g.h / (short / n)));
        const cw = g.w / cols, ch = g.h / rows, list = g.shuffle(motifs.slice()), step = 1 + g.int(pal.length - 1);
        for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
            g.c.fillStyle = pal[(q + r * step) % pal.length];
            g.c.fillRect(q * cw, r * ch, cw + 1, ch + 1);
            disc(g, (q + 0.5) * cw, (r + 0.5) * ch, Math.min(cw, ch) * 0.42, '#ffffff', 0.28);
            stamp(g.c, list[(q + r * cols) % list.length], (q + 0.5) * cw, (r + 0.5) * ch, Math.min(cw, ch) * 0.68, g.r(-0.2, 0.2), '#ffffff');
        }
    };

    /** One big motif in the middle of a sunburst, the others around it. */
    const burst = (motifs, palettes) => g => {
        const pal = g.pick(palettes), cx = g.w / 2, cy = g.h / 2, far = Math.hypot(g.w, g.h), rays = 12 + 2 * g.int(1 + g.diff * 6), a0 = g.r(0, TAU);
        g.c.fillStyle = pal[0];
        g.c.fillRect(0, 0, g.w, g.h);
        g.c.fillStyle = pal[1];
        for (let i = 0; i < rays; i += 2) {
            g.c.beginPath();
            g.c.moveTo(cx, cy);
            g.c.arc(cx, cy, far, a0 + TAU * i / rays, a0 + TAU * (i + 1) / rays);
            g.c.fill();
        }
        speckle(g, '#ffffff', 40);
        const list = g.shuffle(motifs.slice()), ring = 8 + g.int(1 + g.diff * 8);
        for (let i = 0; i < ring; i++) {
            const a = a0 + TAU * (i + 0.5) / ring;
            stamp(g.c, list[1 + i % (list.length - 1)], cx + Math.cos(a) * g.w * 0.37, cy + Math.sin(a) * g.h * 0.38, g.u * g.r(15, 21), g.r(-0.4, 0.4), '#ffffff');
        }
        disc(g, cx, cy, g.u * 31, pal[2] || '#ffffff');
        disc(g, cx, cy, g.u * 27, '#ffffff', 0.35);
        stamp(g.c, list[0], cx, cy, g.u * 44, g.r(-0.15, 0.15), '#ffffff');
    };

    /** Bands of colour, a row of the same motif on each: the same thing again and again is what makes it hard. */
    const stripes = (motifs, palettes) => g => {
        const pal = g.pick(palettes), n = Math.round(4 + 5 * g.diff), bh = g.h / n, list = g.shuffle(motifs.slice());
        for (let i = 0; i < n; i++) {
            g.c.fillStyle = pal[i % pal.length];
            g.c.fillRect(0, i * bh, g.w, bh + 1);
            const size = bh * 0.8, gap = size * g.r(1.15, 1.45), off = g.r(0, gap), tilt = g.r(-0.25, 0.25);
            for (let x = off - gap; x < g.w + gap; x += gap) {
                disc(g, x + gap / 2, (i + 0.5) * bh, size * 0.09, '#ffffff', 0.45);
                stamp(g.c, list[i % list.length], x, (i + 0.5) * bh, size, tilt, '#ffffff');
            }
        }
    };

    // ------------------------------------------------------------------ landscapes
    function sky(g, o) {
        vgrad(g, o.sky);
        if (o.night) for (let i = 0; i < 70; i++) disc(g, g.r(0, g.w), g.r(0, g.h * 0.6), g.u * g.r(0.2, 0.6), '#ffffff', g.r(0.5, 1));
        const sx = g.w * g.r(0.18, 0.82), sy = g.h * g.r(0.1, 0.24), sr = g.u * g.r(8, 12);
        disc(g, sx, sy, sr * 1.7, o.sun || '#ffd54f', 0.25);
        disc(g, sx, sy, sr, o.sun || '#ffd54f');
        if (o.night) disc(g, sx + sr * 0.4, sy - sr * 0.25, sr * 0.85, o.sky[0]);
        for (let i = 0, n = o.night ? 2 : 3 + g.int(3); i < n; i++) {
            g.c.globalAlpha = o.night ? 0.35 : 0.95;
            stamp(g.c, M.cloud, g.w * g.r(0.05, 0.95), g.h * g.r(0.06, 0.34), g.u * g.r(18, 30), 0);
            g.c.globalAlpha = 1;
        }
    }

    /** A wavy line across the picture, filled down to the bottom; returns the height of the line at x. */
    function ridge(g, base, amp, color) {
        const f1 = g.r(0.7, 1.7) * TAU / g.w, f2 = g.r(2, 4) * TAU / g.w, p1 = g.r(0, TAU), p2 = g.r(0, TAU);
        const at = x => base + amp * Math.sin(x * f1 + p1) + amp * 0.35 * Math.sin(x * f2 + p2);
        g.c.fillStyle = color;
        g.c.beginPath();
        g.c.moveTo(0, g.h);
        for (let i = 0; i <= 48; i++) g.c.lineTo(g.w * i / 48, at(g.w * i / 48));
        g.c.lineTo(g.w, g.h);
        g.c.fill();
        return at;
    }

    /** Hills one behind the other, with trees (and a few other things) standing on them. */
    const hills = o => g => {
        sky(g, o);
        const n = o.layers.length;
        o.layers.forEach((color, i) => {
            const at = ridge(g, g.h * (0.44 + 0.5 * i / n), g.u * g.r(3, 7), color);
            const size = g.u * (9 + 12 * i / n), count = 2 + g.int(3 + g.diff * 4);
            for (let k = 0; k < count; k++) {
                const x = g.r(0, g.w), extra = o.extras && i >= n - 3 && g.rnd() < 0.3;
                stamp(g.c, extra ? g.pick(o.extras) : g.pick(o.trees), x, at(x) - size * (extra ? 0.36 : 0.42), size * (extra ? 1.25 : 1), 0, extra ? '#ffffff' : null);
            }
        });
        for (let i = 0; i < 26; i++) disc(g, g.r(0, g.w), g.h * g.r(0.9, 1), g.u * g.r(0.6, 1.1), g.pick(o.flowers || ['#ffffff', '#fff176', '#f48fb1']));
    };

    /** The sea: waves one in front of the other, with boats and what swims among them. */
    const sea = o => g => {
        sky(g, o);
        o.waves.forEach((color, i) => {
            const n = o.waves.length, base = g.h * (0.46 + 0.52 * i / n), at = ridge(g, base, g.u * g.r(1.2, 2.6), color);
            const things = i === 0 ? null : i < 3 ? o.afloat : o.swim;
            for (let k = 0, count = things ? 1 + g.int(2 + g.diff * 2) : 0; k < count; k++) {
                const x = g.r(0.05, 0.95) * g.w, size = g.u * (11 + 4 * i) * g.r(0.9, 1.2), swim = things === o.swim;
                stamp(g.c, g.pick(things), x, swim ? at(x) + size * g.r(0.5, 0.9) : at(x) - size * 0.3, size, swim ? g.r(-0.3, 0.3) : g.r(-0.06, 0.06), swim ? '#ffffff' : null);
            }
            for (let k = 0; k < 6; k++) {
                const x = g.r(0, g.w);
                disc(g, x, at(x) + g.u * g.r(1.5, 4), g.u * g.r(0.5, 1.1), '#ffffff', 0.55);
            }
        });
    };

    /** A row of buildings on the horizon and a nearer one with windows; at night the windows are lit. */
    const skyline = o => g => {
        sky(g, o);
        const base = g.h * 0.84, c = g.c;
        for (let x = -g.u * 4; x < g.w;) {
            const bw = g.u * g.r(7, 13), bh = g.h * g.r(0.22, 0.5);
            c.fillStyle = o.far;
            c.fillRect(x, base - bh, bw, bh);
            x += bw + g.u * g.r(0, 2);
        }
        for (let x = -g.u * 3; x < g.w;) {
            const bw = g.u * g.r(10, 18), bh = g.h * g.r(0.18, 0.56), top = base - bh, roof = g.rnd();
            c.fillStyle = g.pick(o.body);
            c.fillRect(x, top, bw, bh + 2);
            if (roof < 0.25) {
                c.beginPath();
                c.moveTo(x, top + 1);
                c.lineTo(x + bw / 2, top - g.u * g.r(4, 9));
                c.lineTo(x + bw, top + 1);
                c.fill();
            } else if (roof < 0.45) c.fillRect(x + bw * 0.46, top - g.u * 7, bw * 0.08, g.u * 7);
            else if (roof < 0.6) c.fillRect(x + bw * 0.2, top - g.u * 2.4, bw * 0.6, g.u * 2.6);
            const wn = Math.max(1, Math.floor(bw / (g.u * 3.6))), hn = Math.floor(bh / (g.u * 4.4)), pad = (bw - wn * g.u * 3.6) / 2;
            for (let r = 0; r < hn; r++) for (let q = 0; q < wn; q++) {
                c.fillStyle = g.rnd() < (o.night ? 0.62 : 0.3) ? o.lit : o.pane;
                c.fillRect(x + pad + q * g.u * 3.6 + g.u * 0.8, top + g.u * 2.2 + r * g.u * 4.4, g.u * 2, g.u * 2.6);
            }
            x += bw + g.u * g.r(0.4, 2.2);
        }
        c.fillStyle = o.ground;
        c.fillRect(0, base, g.w, g.h - base);
        c.fillStyle = o.line || '#ffffff';
        for (let x = g.u * 2; x < g.w; x += g.u * 11) c.fillRect(x, base + (g.h - base) * 0.55, g.u * 6, g.u * 1.1);
        for (let k = 0, n = o.things ? 2 + g.int(3) : 0; k < n; k++) {
            const size = g.u * g.r(15, 21);
            stamp(c, g.pick(o.things), g.w * (k + g.r(0.2, 0.8)) / n, base - size * 0.34 + g.u * 2, size, 0, '#ffffff');
        }
    };

    /** A street of houses, each with its own colour, roof, door and windows. */
    const street = o => g => {
        sky(g, o);
        const base = g.h * 0.82, c = g.c;
        for (let k = 0; k < 7; k++) stamp(c, g.pick([M.tree, M.pine]), g.r(0, g.w), base - g.u * g.r(20, 34), g.u * g.r(22, 34), 0);
        for (let x = -g.u * 2; x < g.w;) {
            const bw = g.u * g.r(17, 26), bh = Math.min(g.h * 0.5, g.u * g.r(24, 46)), top = base - bh;
            c.fillStyle = g.pick(o.body);
            c.fillRect(x, top, bw, bh + 1);
            c.fillStyle = g.pick(o.roofs);
            if (g.rnd() < 0.65) {
                c.beginPath();
                c.moveTo(x - g.u, top + 1);
                c.lineTo(x + bw / 2, top - g.u * g.r(8, 14));
                c.lineTo(x + bw + g.u, top + 1);
                c.fill();
            } else c.fillRect(x - g.u * 0.6, top - g.u * 3, bw + g.u * 1.2, g.u * 3.4);
            const floors = Math.max(1, Math.floor((bh - g.u * 14) / (g.u * 11))), wn = bw > g.u * 21 ? 3 : 2;
            for (let r = 0; r <= floors; r++) for (let q = 0; q < wn; q++) {
                if (r === floors && q === Math.floor(wn / 2)) continue; // the door is there
                const wx = x + bw * (q + 0.5) / wn - g.u * 2.4, wy = top + g.u * 4 + r * g.u * 11;
                if (wy + g.u * 7 > base - g.u * 1.5) continue;
                c.fillStyle = '#ffffff';
                c.fillRect(wx - g.u * 0.5, wy - g.u * 0.5, g.u * 5.8, g.u * 7);
                c.fillStyle = g.rnd() < 0.3 ? '#fff59d' : '#81d4fa';
                c.fillRect(wx, wy, g.u * 4.8, g.u * 6);
            }
            c.fillStyle = g.pick(o.doors);
            c.fillRect(x + bw * (Math.floor(wn / 2) + 0.5) / wn - g.u * 2.6, base - g.u * 9.5, g.u * 5.2, g.u * 9.5);
            x += bw + g.u * g.r(0, 1.4);
        }
        c.fillStyle = '#cfd8dc';
        c.fillRect(0, base, g.w, g.u * 2.4);
        c.fillStyle = o.ground;
        c.fillRect(0, base + g.u * 2.4, g.w, g.h);
        c.fillStyle = '#ffffff';
        for (let x = g.u * 3; x < g.w; x += g.u * 13) c.fillRect(x, base + (g.h - base) * 0.6, g.u * 7, g.u * 1.2);
    };

    // ------------------------------------------------------------------ backgrounds of some worlds
    function spaceBg(g) {
        vgrad(g, ['#0b1033', '#2a1458', '#0b1033']);
        for (let i = 0; i < 5; i++) {
            const x = g.r(0, g.w), y = g.r(0, g.h), r = g.u * g.r(24, 46), gr = g.c.createRadialGradient(x, y, 0, x, y, r);
            gr.addColorStop(0, g.pick(['rgba(236,64,122,.4)', 'rgba(66,165,245,.4)', 'rgba(171,71,188,.45)', 'rgba(38,198,218,.35)']));
            gr.addColorStop(1, 'rgba(0,0,0,0)');
            g.c.fillStyle = gr;
            g.c.fillRect(x - r, y - r, r * 2, r * 2);
        }
        for (let i = 0; i < 150; i++) disc(g, g.r(0, g.w), g.r(0, g.h), g.u * g.r(0.18, 0.6), g.pick(['#ffffff', '#fff9c4', '#b3e5fc']), g.r(0.45, 1));
    }

    function italyBg(g) {
        const c = g.c, cols = ['#b7e3bf', '#fbfbf6', '#f7bcb8'];
        cols.forEach((col, i) => {
            c.fillStyle = col;
            c.fillRect(g.w * i / 3, 0, g.w / 3 + 1, g.h);
        });
        speckle(g, '#ffffff', 50);
    }

    function englandBg(g) {
        const c = g.c, band = (w, col) => {
            c.strokeStyle = col;
            c.lineWidth = g.u * w;
            c.beginPath();
            c.moveTo(0, 0);
            c.lineTo(g.w, g.h);
            c.moveTo(g.w, 0);
            c.lineTo(0, g.h);
            c.stroke();
        }, cross = (w, col) => {
            c.fillStyle = col;
            c.fillRect(0, g.h / 2 - g.u * w / 2, g.w, g.u * w);
            c.fillRect(g.w / 2 - g.u * w / 2, 0, g.u * w, g.h);
        };
        c.fillStyle = '#3f5fb0';
        c.fillRect(0, 0, g.w, g.h);
        band(16, '#f4f6fb');
        band(6, '#e2686d');
        cross(22, '#f4f6fb');
        cross(12, '#e2686d');
        speckle(g, '#ffffff', 40);
    }

    // ------------------------------------------------------------------ the worlds
    const two = (...pairs) => pairs.map(p => p.split(' '));
    const set = (motifs, bgs, pals) => [scatter(motifs, bgs), tiles(motifs, pals), burst(motifs, pals), stripes(motifs, pals)];

    const BLUE = pickM('drop whale boat cloud anchor jelly bluefish umbrella');
    const GREEN = pickM('leaf clover cactus tree pine turtle avocado frog');
    const VEG = pickM('carrot tomato eggplant pepper broccoli corn mushroom peas pumpkin');
    const FRUIT = pickM('apple pear orange lemon cherry strawberry melon grapes banana');
    const ANIMALS = pickM('cat dog rabbit bear fox pig frog owl panda lion fish');
    const ITALY = pickM('pizza gelato pisa colosseum gondola espresso cypress farfalla tricolore');
    const ENGLAND = pickM('bigben bus phonebox guard teapot crown redumbrella');
    const BUILD = pickM('house block castle church lighthouse windmill skyscraper factory');
    const SWEETS = pickM('cupcake donut lollipop popsicle candy cookie cake chocolate');
    const SPACE = pickM('saturn earth rocket star moon ufo comet astronaut mars');

    const DAY = ['#7cc4f5', '#e3f4ff'], DUSK = ['#3b3b8f', '#f08a5d', '#ffd6a0'], NIGHT = ['#0b1740', '#263b80'];
    const WORLDS = [
        {
            id: 'blue', color: '#1E88E5', scenes: [
                sea({sky: DAY, waves: ['#64b5f6', '#42a5f5', '#1e88e5', '#1976d2', '#1565c0', '#0d47a1'], afloat: [M.boat], swim: [M.whale, M.bluefish, M.jelly]}),
                ...set(BLUE, two('#bbdefb #64b5f6', '#b3e5fc #4fc3f7', '#c5cae9 #7986cb'), two('#bbdefb #90caf9 #e3f2fd #64b5f6', '#b3e5fc #81d4fa #e1f5fe #4fc3f7 #c5cae9')),
                sea({sky: NIGHT, night: true, sun: '#fdf6c8', waves: ['#3949ab', '#303f9f', '#283593', '#1a237e', '#151c63', '#10154d'], afloat: [M.boat], swim: [M.whale, M.jelly, M.bluefish]}),
            ],
        },
        {
            id: 'green', color: '#43A047', scenes: [
                hills({sky: DAY, layers: ['#a5d6a7', '#81c784', '#66bb6a', '#4caf50', '#388e3c'], trees: [M.tree, M.pine]}),
                ...set(GREEN, two('#dcedc8 #aed581', '#c8e6c9 #81c784', '#f0f4c3 #c5e1a5'), two('#c8e6c9 #a5d6a7 #e8f5e9 #81c784', '#dcedc8 #c5e1a5 #f1f8e9 #aed581 #b2dfdb')),
                hills({sky: ['#b2dfdb', '#e8f5e9'], sun: '#fff59d', layers: ['#80cbc4', '#4db6ac', '#26a69a', '#2e7d32', '#1b5e20'], trees: [M.pine, M.pine, M.cactus], extras: [M.turtle, M.frog]}),
            ],
        },
        {id: 'veg', color: '#7CB342', scenes: set(VEG, two('#fff3e0 #ffcc80', '#f1f8e9 #c5e1a5', '#ffebee #ffab91', '#efebe9 #bcaaa4'), two('#ffe0b2 #dcedc8 #ffccbc #fff9c4', '#c8e6c9 #ffecb3 #e1bee7 #ffcdd2 #d7ccc8'))},
        {id: 'fruit', color: '#E53935', scenes: set(FRUIT, two('#fff9c4 #ffcc80', '#ffcdd2 #f48fb1', '#e1f5fe #81d4fa', '#f3e5f5 #ce93d8'), two('#fff59d #ffab91 #c5e1a5 #f8bbd0', '#b3e5fc #ffe082 #f48fb1 #c5e1a5 #d1c4e9'))},
        {id: 'animals', color: '#FB8C00', scenes: set(ANIMALS, two('#fff3e0 #ffb74d', '#e0f7fa #80deea', '#f1f8e9 #aed581', '#fce4ec #f48fb1'), two('#ffe0b2 #b2ebf2 #dcedc8 #f8bbd0', '#fff59d #b3e5fc #d1c4e9 #c8e6c9 #ffccbc'))},
        {
            id: 'italy', color: '#2E7D32', scenes: [
                hills({sky: ['#ffcc80', '#fff3e0'], sun: '#fff59d', layers: ['#e6d28a', '#d4c06a', '#b9b24d', '#9aa63c', '#7c9a2e'], trees: [M.cypress], extras: [M.farmhouse, M.colosseum, M.pisa], flowers: ['#e53935', '#ffffff', '#fdd835']}),
                scatter(ITALY, [italyBg]), tiles(ITALY, two('#c8e6c9 #fafafa #ffcdd2', '#ffe0b2 #c8e6c9 #ffcdd2 #fff9c4')), burst(ITALY, two('#c8e6c9 #fafafa #ef9a9a', '#ffe082 #fff8e1 #a5d6a7')),
                stripes(ITALY, two('#c8e6c9 #fafafa #ffcdd2', '#ffe0b2 #fff8e1 #c8e6c9')),
                sea({sky: DUSK, sun: '#fff3c4', waves: ['#4db6ac', '#26a69a', '#00897b', '#00796b', '#00695c', '#004d40'], afloat: [M.gondola], swim: [M.fish, M.bluefish]}),
            ],
        },
        {
            id: 'england', color: '#C62828', scenes: [
                skyline({sky: ['#90a4ae', '#eceff1'], sun: '#fffde7', far: '#b0bec5', body: ['#8d6e63', '#a1887f', '#795548', '#bcaaa4', '#6d4c41'], lit: '#fff59d', pane: '#cfd8dc', ground: '#546e7a', things: [M.bus, M.phonebox, M.bigben, M.guard]}),
                scatter(ENGLAND, [englandBg]), tiles(ENGLAND, two('#c5cae9 #fafafa #ffcdd2', '#bbdefb #ffcdd2 #fff9c4 #e8eaf6')), burst(ENGLAND, two('#c5cae9 #fafafa #ef9a9a', '#ffcdd2 #fafafa #9fa8da')),
                stripes(ENGLAND, two('#c5cae9 #fafafa #ffcdd2', '#bbdefb #e8eaf6 #ffcdd2')),
                skyline({sky: NIGHT, night: true, sun: '#fdf6c8', far: '#1c2a5e', body: ['#283046', '#33405e', '#3b3350', '#2b3a55'], lit: '#ffd54f', pane: '#1a2238', ground: '#151b2e', line: '#ffd54f', things: [M.bus, M.phonebox, M.bigben]}),
            ],
        },
        {
            id: 'buildings', color: '#5C6BC0', scenes: [
                street({sky: DAY, body: ['#ffcc80', '#ef9a9a', '#80cbc4', '#fff59d', '#ce93d8', '#90caf9', '#a5d6a7'], roofs: ['#d84315', '#6d4c41', '#455a64', '#ad1457'], doors: ['#5d4037', '#1565c0', '#2e7d32', '#c62828'], ground: '#78909c'}),
                skyline({sky: DAY, far: '#b3cde8', body: ['#5c6bc0', '#7986cb', '#26a69a', '#ef5350', '#ffa726', '#78909c'], lit: '#fff59d', pane: '#e3f2fd', ground: '#607d8b'}),
                scatter(BUILD, two('#e8eaf6 #9fa8da', '#e0f2f1 #80cbc4', '#fff3e0 #ffcc80')), tiles(BUILD, two('#c5cae9 #b2dfdb #ffe0b2 #f8bbd0', '#bbdefb #fff9c4 #d7ccc8 #c8e6c9 #e1bee7')),
                skyline({sky: DUSK, sun: '#fff3c4', far: '#7a4a7a', body: ['#4a3a6a', '#5a3d6e', '#3c3560', '#6a4070'], lit: '#ffd54f', pane: '#2a2448', ground: '#2a2440', line: '#ffb74d'}),
                skyline({sky: NIGHT, night: true, sun: '#fdf6c8', far: '#1c2a5e', body: ['#263055', '#2f3a66', '#3a2f5c', '#22304f'], lit: '#ffe082', pane: '#161d38', ground: '#10162b', line: '#ffe082'}),
                burst(BUILD, two('#c5cae9 #e8eaf6 #9fa8da', '#ffe0b2 #fff8e1 #ffcc80')), stripes(BUILD, two('#c5cae9 #b2dfdb #ffe0b2', '#bbdefb #f8bbd0 #fff9c4')),
            ],
        },
        {id: 'sweets', color: '#EC407A', scenes: set(SWEETS, two('#fce4ec #f48fb1', '#f3e5f5 #ce93d8', '#e0f7fa #80deea', '#fff8e1 #ffe082'), two('#f8bbd0 #b2ebf2 #fff59d #d1c4e9', '#ffccbc #f8bbd0 #c5cae9 #b2dfdb #ffe082'))},
        {
            id: 'space', color: '#5E35B1', scenes: [
                scatter(SPACE, [spaceBg], false), tiles(SPACE, two('#1a237e #311b92 #0d47a1 #4a148c', '#283593 #4527a0 #1565c0 #6a1b9a #00695c')),
                burst(SPACE, two('#1a237e #283593 #5e35b1', '#311b92 #4527a0 #1565c0')), stripes(SPACE, two('#1a237e #311b92 #0d47a1', '#283593 #4a148c #1565c0 #311b92')),
            ],
        },
    ];

    /**
     * Draws a picture on a canvas context, w × h. world: its number; seed: which picture; diff 0…1: how busy;
     * scene: which composition of the world (a level uses its place in the world, so the scenes take turns).
     */
    function draw(c, w, h, world, seed, diff, scene) {
        const W = WORLDS[world % WORLDS.length], rnd = rng(seed ^ 0x9e3779b9);
        const g = {
            c, w, h, u: Math.min(w, h) / 100, rnd, diff: Math.max(0, Math.min(1, diff || 0)),
            r: (a, b) => a + (b - a) * rnd(),
            int: n => Math.floor(rnd() * n),
            pick: list => list[Math.floor(rnd() * list.length)],
            shuffle: list => {
                for (let i = list.length - 1; i > 0; i--) {
                    const j = Math.floor(rnd() * (i + 1));
                    [list[i], list[j]] = [list[j], list[i]];
                }
                return list;
            },
        };
        c.save();
        c.beginPath();
        c.rect(0, 0, w, h);
        c.clip();
        W.scenes[(scene == null ? seed : scene) % W.scenes.length](g);
        c.restore();
    }

    /** A new canvas with a picture on it. */
    function picture(w, h, world, seed, diff, scene) {
        const cv = document.createElement('canvas');
        cv.width = Math.round(w);
        cv.height = Math.round(h);
        draw(cv.getContext('2d'), cv.width, cv.height, world, seed, diff, scene);
        return cv;
    }

    return {WORLDS, PER_WORLD, draw, picture, rng};
})();
