/*
 * Sudoku — Learn: eight short lessons, from the rules to the techniques that solve hard grids. Each one explains with a
 * board and ends with an exercise: the glowing cell, which digit goes there? The boards are made from a seed, so a
 * lesson is the same every time. A lesson finished for the first time is worth experience and coins (GameKit).
 */
window.SudokuLearn = (function () {
    'use strict';

    const E = window.SudokuEngine, I = window.SudokuI18n, K = window.GameKit;
    const lang = () => I.getLang();

    // ------------------------------------------------------------------ texts
    const T = {
        en: {
            title: 'Learn', intro: 'Eight short lessons, from the rules to the tricks of hard grids. Each ends with an exercise.',
            next: 'Next', back: 'Back', start: 'Start', close: 'Close', exercise: 'Exercise', which: 'Which digit goes in the glowing cell?',
            how_many: 'How many candidates does the glowing cell have?', right: 'Right!', wrong: 'Not this one. Look again at the highlighted cells.',
            next_lesson: 'Next lesson', all_lessons: 'All lessons', done: 'Done', lesson: 'Lesson {n}',
            l: [
                ['The rules', ['Every row, every column and every 3×3 box must hold the digits 1 to 9, each exactly once.', 'So when a row has only one empty cell, the missing digit is the only one not written in it yet.']],
                ['The last cell of a box', ['The same works for a box: count the digits already there, and the last cell takes the one that is missing.', 'Look for nearly full rows, columns and boxes first: they are the easiest wins.']],
                ['Only one possible', ['A cell “sees” its row, its column and its box. If those already hold eight different digits, only the ninth is left.', 'This is called a single: the cell has only one candidate.']],
                ['Only one place in a box', ['Now turn it around: pick a digit and a box. Rows and columns that already have that digit rule out cells of the box.', 'If only one cell of the box is left for that digit, it goes there, even if the cell could take other digits.']],
                ['Only one place in a row', ['The same scanning works on a row or a column: where can this digit still go in this row?', 'Cross out the cells whose column or box already has it. One place left: done.']],
                ['Candidates', ['On hard grids, write in each empty cell the small digits that are still possible: the candidates. In the game: the pencil.', 'Every time you write a digit, remove it from the candidates of its row, column and box (the game can do it for you).']],
                ['Naked pairs', ['Two cells of the same row that can both hold only the same two digits: those two digits are theirs, in some order.', 'So no other cell of that row can hold them: cross them out, and new singles appear.']],
                ['Locked in a box', ['If, inside a box, a digit can only go in one row, then in that row it must be inside this box.', 'So the rest of the row, outside the box, cannot hold it: cross it out.']],
            ],
        },
        it: {
            title: 'Apprendimento', intro: 'Otto lezioni brevi, dalle regole ai trucchi delle griglie difficili. Ognuna finisce con un esercizio.',
            next: 'Avanti', back: 'Indietro', start: 'Inizia', close: 'Chiudi', exercise: 'Esercizio', which: 'Quale cifra va nella cella illuminata?',
            how_many: 'Quanti candidati ha la cella illuminata?', right: 'Giusto!', wrong: 'Non è questa. Riguarda le celle evidenziate.',
            next_lesson: 'Lezione successiva', all_lessons: 'Tutte le lezioni', done: 'Fatto', lesson: 'Lezione {n}',
            l: [
                ['Le regole', ['Ogni riga, ogni colonna e ogni riquadro 3×3 deve contenere le cifre da 1 a 9, ciascuna una volta sola.', 'Quindi, se in una riga resta una sola cella vuota, la cifra mancante è l’unica non ancora scritta.']],
                ['L’ultima cella di un riquadro', ['Lo stesso vale per un riquadro: conta le cifre che ci sono già, e l’ultima cella prende quella che manca.', 'Cerca prima righe, colonne e riquadri quasi pieni: sono le mosse più facili.']],
                ['Una sola possibile', ['Una cella “vede” la sua riga, la sua colonna e il suo riquadro. Se lì ci sono già otto cifre diverse, resta solo la nona.', 'Si chiama singolo: la cella ha un solo candidato.']],
                ['Un solo posto nel riquadro', ['Ora al contrario: scegli una cifra e un riquadro. Le righe e le colonne che hanno già quella cifra escludono celle del riquadro.', 'Se per quella cifra resta una sola cella del riquadro, va lì, anche se la cella potrebbe ospitare altre cifre.']],
                ['Un solo posto nella riga', ['La stessa scansione funziona su una riga o una colonna: dove può ancora andare questa cifra in questa riga?', 'Escludi le celle la cui colonna o il cui riquadro la contiene già. Resta un posto: fatto.']],
                ['I candidati', ['Nelle griglie difficili, scrivi in ogni cella vuota le cifrette ancora possibili: i candidati. Nel gioco: la matita.', 'Ogni volta che scrivi una cifra, toglila dai candidati della sua riga, colonna e riquadro (il gioco può farlo per te).']],
                ['Le coppie nude', ['Due celle della stessa riga che possono contenere solo le stesse due cifre: quelle due cifre sono loro, in qualche ordine.', 'Quindi nessun’altra cella della riga può contenerle: cancellale, e compaiono nuovi singoli.']],
                ['Bloccata nel riquadro', ['Se, dentro un riquadro, una cifra può stare solo in una riga, allora in quella riga deve stare dentro questo riquadro.', 'Quindi il resto della riga, fuori dal riquadro, non può contenerla: cancellala.']],
            ],
        },
        es: {
            title: 'Aprender', intro: 'Ocho lecciones cortas, de las reglas a los trucos de las cuadrículas difíciles. Cada una termina con un ejercicio.',
            next: 'Siguiente', back: 'Atrás', start: 'Empezar', close: 'Cerrar', exercise: 'Ejercicio', which: '¿Qué cifra va en la casilla iluminada?',
            how_many: '¿Cuántos candidatos tiene la casilla iluminada?', right: '¡Correcto!', wrong: 'No es esta. Vuelve a mirar las casillas resaltadas.',
            next_lesson: 'Siguiente lección', all_lessons: 'Todas las lecciones', done: 'Hecha', lesson: 'Lección {n}',
            l: [
                ['Las reglas', ['Cada fila, cada columna y cada caja de 3×3 debe tener las cifras del 1 al 9, cada una una sola vez.', 'Así que, si a una fila le queda una sola casilla vacía, la cifra que falta es la única que aún no está.']],
                ['La última casilla de una caja', ['Lo mismo vale para una caja: cuenta las cifras que ya están, y la última casilla se queda con la que falta.', 'Busca primero filas, columnas y cajas casi llenas: son las jugadas más fáciles.']],
                ['Solo una posible', ['Una casilla “ve” su fila, su columna y su caja. Si allí ya hay ocho cifras distintas, solo queda la novena.', 'Se llama single: la casilla tiene un solo candidato.']],
                ['Un solo sitio en la caja', ['Ahora al revés: elige una cifra y una caja. Las filas y columnas que ya tienen esa cifra descartan casillas de la caja.', 'Si para esa cifra queda una sola casilla de la caja, va ahí, aunque la casilla pudiera tener otras cifras.']],
                ['Un solo sitio en la fila', ['El mismo barrido funciona en una fila o una columna: ¿dónde puede ir todavía esta cifra en esta fila?', 'Descarta las casillas cuya columna o caja ya la tiene. Queda un sitio: hecho.']],
                ['Los candidatos', ['En las cuadrículas difíciles, escribe en cada casilla vacía las cifras pequeñas aún posibles: los candidatos. En el juego: el lápiz.', 'Cada vez que escribes una cifra, quítala de los candidatos de su fila, columna y caja (el juego puede hacerlo por ti).']],
                ['Parejas desnudas', ['Dos casillas de la misma fila que solo pueden tener las mismas dos cifras: esas dos cifras son suyas, en algún orden.', 'Así que ninguna otra casilla de la fila puede tenerlas: táchalas, y aparecen nuevos singles.']],
                ['Bloqueada en la caja', ['Si, dentro de una caja, una cifra solo puede ir en una fila, entonces en esa fila tiene que estar dentro de esta caja.', 'Así que el resto de la fila, fuera de la caja, no puede tenerla: táchala.']],
            ],
        },
        fr: {
            title: 'Apprendre', intro: 'Huit courtes leçons, des règles aux astuces des grilles difficiles. Chacune se termine par un exercice.',
            next: 'Suivant', back: 'Retour', start: 'Commencer', close: 'Fermer', exercise: 'Exercice', which: 'Quel chiffre va dans la case lumineuse ?',
            how_many: 'Combien de candidats a la case lumineuse ?', right: 'Juste !', wrong: 'Ce n’est pas celui-ci. Regarde encore les cases en surbrillance.',
            next_lesson: 'Leçon suivante', all_lessons: 'Toutes les leçons', done: 'Faite', lesson: 'Leçon {n}',
            l: [
                ['Les règles', ['Chaque ligne, chaque colonne et chaque carré 3×3 doit contenir les chiffres de 1 à 9, chacun une seule fois.', 'Donc, quand il reste une seule case vide dans une ligne, le chiffre manquant est le seul pas encore écrit.']],
                ['La dernière case d’un carré', ['C’est pareil pour un carré : compte les chiffres déjà présents, la dernière case prend celui qui manque.', 'Cherche d’abord les lignes, colonnes et carrés presque pleins : ce sont les coups les plus faciles.']],
                ['Un seul possible', ['Une case « voit » sa ligne, sa colonne et son carré. S’ils contiennent déjà huit chiffres différents, il ne reste que le neuvième.', 'On appelle ça un singleton : la case n’a qu’un candidat.']],
                ['Une seule place dans le carré', ['Maintenant à l’envers : choisis un chiffre et un carré. Les lignes et colonnes qui ont déjà ce chiffre excluent des cases du carré.', 'S’il ne reste qu’une case du carré pour ce chiffre, il va là, même si la case pouvait accueillir d’autres chiffres.']],
                ['Une seule place dans la ligne', ['Le même balayage marche sur une ligne ou une colonne : où ce chiffre peut-il encore aller dans cette ligne ?', 'Exclus les cases dont la colonne ou le carré le contient déjà. Une place reste : c’est fait.']],
                ['Les candidats', ['Dans les grilles difficiles, écris dans chaque case vide les petits chiffres encore possibles : les candidats. Dans le jeu : le crayon.', 'Chaque fois que tu écris un chiffre, retire-le des candidats de sa ligne, colonne et carré (le jeu peut le faire pour toi).']],
                ['Les paires nues', ['Deux cases d’une même ligne qui ne peuvent contenir que les deux mêmes chiffres : ces deux chiffres sont à elles, dans un ordre ou l’autre.', 'Donc aucune autre case de la ligne ne peut les contenir : barre-les, et de nouveaux singletons apparaissent.']],
                ['Bloqué dans le carré', ['Si, dans un carré, un chiffre ne peut aller que sur une ligne, alors sur cette ligne il doit être dans ce carré.', 'Donc le reste de la ligne, hors du carré, ne peut pas le contenir : barre-le.']],
            ],
        },
        de: {
            title: 'Lernen', intro: 'Acht kurze Lektionen, von den Regeln bis zu den Tricks schwerer Gitter. Jede endet mit einer Übung.',
            next: 'Weiter', back: 'Zurück', start: 'Starten', close: 'Schließen', exercise: 'Übung', which: 'Welche Ziffer gehört in das leuchtende Feld?',
            how_many: 'Wie viele Kandidaten hat das leuchtende Feld?', right: 'Richtig!', wrong: 'Nicht diese. Schau dir die markierten Felder noch einmal an.',
            next_lesson: 'Nächste Lektion', all_lessons: 'Alle Lektionen', done: 'Erledigt', lesson: 'Lektion {n}',
            l: [
                ['Die Regeln', ['Jede Zeile, jede Spalte und jeder 3×3-Block muss die Ziffern 1 bis 9 enthalten, jede genau einmal.', 'Hat eine Zeile also nur noch ein leeres Feld, ist die fehlende Ziffer die einzige, die dort noch nicht steht.']],
                ['Das letzte Feld eines Blocks', ['Dasselbe gilt für einen Block: Zähle die Ziffern, die schon da sind, und das letzte Feld bekommt die fehlende.', 'Suche zuerst fast volle Zeilen, Spalten und Blöcke: Das sind die leichtesten Züge.']],
                ['Nur eine möglich', ['Ein Feld „sieht“ seine Zeile, seine Spalte und seinen Block. Stehen dort schon acht verschiedene Ziffern, bleibt nur die neunte.', 'Das nennt man Single: Das Feld hat nur einen Kandidaten.']],
                ['Nur ein Platz im Block', ['Jetzt umgekehrt: Wähle eine Ziffer und einen Block. Zeilen und Spalten, die die Ziffer schon haben, schließen Felder des Blocks aus.', 'Bleibt für die Ziffer nur ein Feld im Block, gehört sie dorthin, auch wenn das Feld andere Ziffern aufnehmen könnte.']],
                ['Nur ein Platz in der Zeile', ['Dasselbe Absuchen klappt in einer Zeile oder Spalte: Wo kann diese Ziffer in dieser Zeile noch stehen?', 'Streiche die Felder, deren Spalte oder Block sie schon hat. Ein Platz bleibt: fertig.']],
                ['Kandidaten', ['In schweren Gittern schreibst du in jedes leere Feld die kleinen Ziffern, die noch möglich sind: die Kandidaten. Im Spiel: der Bleistift.', 'Jedes Mal, wenn du eine Ziffer einträgst, entferne sie aus den Kandidaten ihrer Zeile, Spalte und ihres Blocks (das Spiel kann das für dich tun).']],
                ['Nackte Paare', ['Zwei Felder derselben Zeile, die nur dieselben zwei Ziffern aufnehmen können: Diese zwei Ziffern gehören ihnen, in irgendeiner Reihenfolge.', 'Kein anderes Feld der Zeile kann sie also enthalten: Streiche sie, und neue Singles erscheinen.']],
                ['Im Block gefangen', ['Kann eine Ziffer innerhalb eines Blocks nur in einer Zeile stehen, muss sie in dieser Zeile innerhalb dieses Blocks stehen.', 'Der Rest der Zeile außerhalb des Blocks kann sie also nicht enthalten: Streiche sie.']],
            ],
        },
    };
    const tx = (k, v) => {
        const s = (T[lang()] || T.en)[k];
        return typeof s === 'string' && v ? s.replace(/\{(\w+)\}/g, (m, x) => (v[x] === undefined ? m : v[x])) : s;
    };
    const lessons = () => (T[lang()] || T.en).l;

    // ------------------------------------------------------------------ the boards of the lessons
    /**
     * A board: {cells: 81 digits (0 empty), notes: {index: bitmask}, hi: [indices highlighted], focus: index, answer,
     * ask: 'digit'|'count'}. Made from a seed: the same lesson always shows the same board.
     */
    const seed = n => K.hash('sudoku:learn:' + n);

    function base(n, level) {
        return K.seeded(seed(n), () => E.generate(level || 'easy'));
    }

    /** A grid where one unit (row or box) is missing a single digit: the "last cell" lessons. */
    function lastCell(n, kind) {
        const {puzzle, solution} = base(n);
        const cells = puzzle.slice();
        const u = E.UNITS[kind][K.rng(seed(n))() * 9 | 0];
        const empty = u[(K.rng(seed(n) + 1)() * 9) | 0];
        for (const i of u) cells[i] = i === empty ? 0 : solution[i];
        return {cells, hi: u, focus: empty, answer: solution[empty], ask: 'digit'};
    }

    /** A cell with a single candidate that is not the last of its row, column or box. */
    function nakedSingle(n) {
        const {puzzle, solution} = base(n, 'medium');
        for (let i = 0; i < 81; i++) {
            if (puzzle[i] || E.bitCount(E.candidates(puzzle, i)) !== 1) continue;
            const last = ['row', 'col', 'box'].some(k => E.UNITS[k][k === 'row' ? E.ROW(i) : k === 'col' ? E.COL(i) : E.BOX(i)].filter(j => !puzzle[j]).length === 1);
            if (!last) return {cells: puzzle, hi: E.PEERS[i], focus: i, answer: solution[i], ask: 'digit'};
        }
        return null;
    }

    /** A digit with only one place in a unit, in a cell that has more than one candidate (a hidden single). */
    function hiddenSingle(n, kind) {
        const {puzzle, solution} = base(n, 'medium');
        for (let u = 0; u < 9; u++) {
            const cells = E.UNITS[kind][u];
            for (let d = 1; d <= 9; d++) {
                if (cells.some(i => puzzle[i] === d)) continue;
                const spots = cells.filter(i => !puzzle[i] && (E.candidates(puzzle, i) & (1 << d)));
                if (spots.length === 1 && E.bitCount(E.candidates(puzzle, spots[0])) > 1) {
                    // the cells of the grid that hold d and rule out the others: the ones to look at
                    const hi = cells.concat(puzzle.map((v, i) => (v === d ? i : -1)).filter(i => i >= 0));
                    return {cells: puzzle, hi, focus: spots[0], answer: d, ask: 'digit'};
                }
            }
        }
        return null;
    }

    function candidatesLesson(n) {
        const {puzzle} = base(n, 'medium');
        const notes = {};
        for (let i = 0; i < 81; i++) if (!puzzle[i]) notes[i] = E.candidates(puzzle, i);
        const pick = Object.keys(notes).map(Number).find(i => E.bitCount(notes[i]) === 3) ?? Object.keys(notes).map(Number)[0];
        const shown = Object.assign({}, notes);
        delete shown[pick]; // its own candidates are what the player counts
        return {cells: puzzle, notes: shown, hi: E.PEERS[pick], focus: pick, answer: E.bitCount(notes[pick]), ask: 'count'};
    }

    const m = (...ds) => ds.reduce((a, d) => a | (1 << d), 0);

    /** A row with a naked pair {3, 7}: the glowing cell, {3, 6, 7}, is left with 6. */
    function nakedPair() {
        const cells = new Array(81).fill(0);
        [5, 0, 8, 0, 1, 0, 0, 9, 4].forEach((d, c) => (cells[36 + c] = d));
        const notes = {37: m(3, 7), 39: m(3, 7), 41: m(2, 3, 7), 42: m(3, 6, 7)};
        return {cells, notes, hi: [37, 39], row: 4, focus: 42, answer: 6, ask: 'digit'};
    }

    /** In the first box 4 can only be in its top row, so the top row outside the box cannot hold 4: {4, 6} → 6. */
    function lockedCandidate() {
        const cells = new Array(81).fill(0);
        Object.assign(cells, {3: 2, 4: 5, 5: 7, 7: 3, 8: 8, 9: 7, 10: 8, 11: 3, 18: 6, 19: 2, 20: 5});
        const notes = {0: m(1, 4, 9), 1: m(1, 4, 9), 2: m(1, 4, 9), 6: m(4, 6)};
        return {cells, notes, hi: [0, 1, 2, 9, 10, 11, 18, 19, 20], row: 0, focus: 6, answer: 6, ask: 'digit'};
    }

    const BOARDS = [n => lastCell(n, 'row'), n => lastCell(n, 'box'), nakedSingle, n => hiddenSingle(n, 'box'), n => hiddenSingle(n, 'row'), candidatesLesson, nakedPair, lockedCandidate];

    // ------------------------------------------------------------------ drawing
    let h, icon, page = null;

    function boardEl(b, live) {
        const el = h('div.board.learn-board' + (b.row !== undefined ? '.learn-band' : ''), {role: 'img'});
        const rows = b.row === undefined ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : b.row < 3 ? [0, 1, 2] : [b.row];
        for (const r of rows) for (let c = 0; c < 9; c++) {
            const i = r * 9 + c, v = b.cells[i];
            const cls = (c === 3 || c === 6 ? '.c' + c : '') + (r === 3 || r === 6 ? '.r' + r : '') + (v ? '.given' : '') + (b.hi && b.hi.includes(i) ? '.peer' : '') + (i === b.focus ? '.tip.learn-focus' : '');
            const cell = h('span.cell' + cls);
            if (i === b.focus && live && live.answered) cell.textContent = String(b.answer);
            else if (v) cell.textContent = String(v);
            else if (b.notes && b.notes[i]) cell.append(h('div.notes', [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => h('span', (b.notes[i] >> d) & 1 ? String(d) : ''))));
            el.append(cell);
        }
        return el;
    }

    function list() {
        const done = K.view().lessons;
        page.body.replaceChildren(h('p.learn-intro', tx('intro')), h('ol.learn-list', lessons().map(([title], k) => h('li', h('button.learn-item' + (done.includes(k + 1) ? '.done' : ''), {
            type: 'button', onclick: () => lesson(k)
        }, h('span.learn-n', done.includes(k + 1) ? icon('tick') : String(k + 1)), h('span', h('strong', title), h('small', tx('lesson', {n: k + 1}))))))));
        page.title.textContent = tx('title');
    }

    function lesson(k, step) {
        step = step || 0;
        const [title, texts] = lessons()[k];
        const b = BOARDS[k](k + 1);
        const exercise = step >= texts.length;
        page.title.textContent = title;
        const dots = h('div.learn-dots', texts.concat(['x']).map((_, j) => h('i' + (j === step ? '.on' : j < step ? '.past' : ''))));
        const nav = h('div.learn-nav',
            h('button.btn.btn-ghost', {type: 'button', onclick: () => (step ? lesson(k, step - 1) : list())}, step ? tx('back') : tx('all_lessons')),
            exercise ? null : h('button.btn.btn-primary', {type: 'button', onclick: () => lesson(k, step + 1)}, step === texts.length - 1 ? tx('exercise') : tx('next')));
        if (!exercise) {
            page.body.replaceChildren(dots, h('p.learn-text', texts[step]), boardEl(Object.assign({}, b, step === 0 ? {focus: -1} : {})), nav);
            return;
        }
        const live = {answered: false};
        const feedback = h('p.learn-feedback', {role: 'status'});
        const board = h('div', boardEl(b, live));
        const pad = h('div.pad.learn-pad', [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => h('button.key', {
            type: 'button', 'aria-label': String(d), onclick: e => {
                if (live.answered) return;
                if (d !== b.answer) {
                    feedback.textContent = tx('wrong');
                    feedback.className = 'learn-feedback bad';
                    e.currentTarget.classList.add('learn-no');
                    return;
                }
                live.answered = true;
                feedback.textContent = tx('right');
                feedback.className = 'learn-feedback ok';
                board.replaceChildren(boardEl(b, live));
                K.lessonDone(k + 1);
                nav.replaceChildren(h('button.btn.btn-ghost', {type: 'button', onclick: list}, tx('all_lessons')),
                    k < lessons().length - 1 ? h('button.btn.btn-primary', {type: 'button', onclick: () => lesson(k + 1)}, tx('next_lesson')) : h('button.btn.btn-primary', {type: 'button', onclick: close}, tx('done')));
            }
        }, String(d))));
        page.body.replaceChildren(dots, h('p.learn-text.learn-ask', b.ask === 'count' ? tx('how_many') : tx('which')), board, feedback, pad, nav);
    }

    function close() {
        if (!page) return;
        page.el.remove();
        document.removeEventListener('keydown', page.key, true);
        page = null;
    }

    /** Opens the lessons over the home. tools: {h, icon} of the game, so the look is the same. */
    function open(tools) {
        h = tools.h;
        icon = tools.icon;
        close();
        const title = h('h2.learn-title');
        const body = h('div.learn-body');
        const el = h('div.learn', {role: 'dialog', 'aria-modal': 'true'}, h('header.learn-bar',
            h('button.icon-btn', {type: 'button', 'aria-label': tx('close'), title: tx('close'), onclick: close}, icon('back')), title), body);
        const key = e => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                close();
            }
        };
        document.addEventListener('keydown', key, true);
        document.body.append(el);
        page = {el, body, title, key};
        list();
    }

    return {open, close, isOpen: () => !!page, count: () => BOARDS.length};
})();
