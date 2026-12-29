/*
 * Prism Mine — Learn: nine short lessons that teach how to reason, from the way a beam travels to the tricks that find
 * the gems with fewer beams (reading colours, beams that work both ways, crossing out empty lines, checking a sketch).
 * Each lesson explains on a small real mine (6 x 6), then asks to solve one on the board: tap where a beam comes out,
 * tap the cell of a gem, or place the gems. The mines are traced by the game's own engine (engine.js), and every
 * exercise has exactly one answer that fits the beams shown. A lesson finished for the first time is worth experience
 * and coins (GameKit).
 */
const PrismLearn = (() => {
    'use strict';

    const SIZE = 6;
    const g = (shape, color, r, c, rot = 0) => ({shape, color, r, c, rot});
    const row = (r, c0 = 0, c1 = SIZE - 1) => Array.from({length: c1 - c0 + 1}, (_, k) => [r, c0 + k]);
    const col = (c, r0 = 0, r1 = SIZE - 1) => Array.from({length: r1 - r0 + 1}, (_, k) => [r0 + k, c]);

    /*
     * Each lesson: two steps that explain on a mine, then the exercise.
     * A step: mine (the real gems, traced by the engine), show (draw them), sketch (gems drawn as a sketch, checked
     * against the beams), fire (beams already sent: their answers light the numbers), path (beams drawn through the
     * mine), hl (cells to look at), hp (numbers to look at). Ports are numbered from 0 (the board shows 1 ...).
     * The exercise: kind 'exit' (tap where the beam from ask comes out), 'cell' (tap the cell of the hidden gem) or
     * 'place' (place the hidden gems); hint: what lights up when the player asks for a hint (or gets it wrong).
     */
    const MINE_REV = [g('shard', 'Y', 1, 1, 1), g('shard', 'B', 1, 4, 0), g('shard', 'R', 4, 4, 3)];
    const LESSONS = [
        {
            id: 'travel',
            steps: [{mine: [], fire: [1], path: [1], hl: col(1), hp: [1, 16]},
                {mine: [g('cube', 'R', 2, 3)], show: true, fire: [9], path: [9], hl: [[2, 3]], hp: [9, 20]}],
            ex: {kind: 'exit', mine: [g('cube', 'R', 1, 2), g('cube', 'B', 3, 2)], show: true, fire: [], ask: 21, hint: {hl: row(2)}},
        },
        {
            id: 'back',
            steps: [{mine: [g('cube', 'R', 3, 4)], fire: [20], hl: row(3), hp: [20]},
                {mine: [g('cube', 'R', 3, 4)], show: true, fire: [20, 4], path: [20, 4], hl: [[3, 4]], hp: [20, 4]}],
            ex: {kind: 'cell', mine: [g('cube', 'B', 1, 2)], hidden: [0], fire: [7, 15], hint: {hl: row(1).concat(col(2)), hp: [7, 15]}},
        },
        {
            id: 'turn',
            steps: [{mine: [g('shard', 'Y', 2, 3, 1)], show: true, fire: [3], path: [3], hl: [[2, 3]], hp: [3, 8]},
                {mine: [g('shard', 'Y', 2, 3, 1), g('shard', 'R', 2, 1, 0)], show: true, fire: [3, 1], path: [3, 1], hl: [[2, 3], [2, 1]]}],
            ex: {kind: 'place', mine: [g('shard', 'B', 3, 2, 0)], hidden: [0], fire: [2], hint: {hl: col(2).concat(row(3)), hp: [2, 20]}},
        },
        {
            id: 'colors',
            steps: [{mine: [g('shard', 'Y', 1, 1, 1), g('shard', 'B', 1, 4, 0)], show: true, fire: [1], path: [1], hl: [[1, 1], [1, 4]]},
                {mine: [g('shard', 'B', 1, 2, 1), g('cube', 'R', 1, 5)], show: true, fire: [2], path: [2], hl: [[1, 2], [1, 5]]}],
            ex: {kind: 'cell', mine: [g('shard', 'R', 3, 1, 1), g('cube', 'Y', 3, 4)], show: true, hidden: [1], fire: [1, 13], hint: {hl: row(3, 2).concat(col(4)), hp: [1, 13]}},
        },
        {
            id: 'clearblack',
            steps: [{mine: [g('shard', 'C', 3, 3, 1)], show: true, fire: [3], path: [3], hl: [[3, 3]], hp: [3, 9]},
                {mine: [g('cube', 'K', 2, 2)], show: true, fire: [2, 21], path: [2, 21], hl: [[2, 2]], hp: [2, 21]}],
            ex: {kind: 'place', mine: [g('shard', 'C', 2, 1, 0), g('cube', 'K', 4, 4)], hidden: [0, 1], fire: [1, 19, 13], hint: {hl: [[2, 1], [4, 4]], hp: [1, 21, 19, 13]}},
        },
        {
            id: 'faces',
            steps: [{mine: [g('wedge', 'R', 3, 1, 2)], show: true, fire: [9, 16], path: [9, 16], hl: [[3, 1], [3, 2]], hp: [9, 16, 20]},
                {mine: [g('wedge', 'R', 3, 1, 2)], show: true, fire: [9, 16, 2], path: [2], hl: [[3, 1], [3, 2]], hp: [2]}],
            ex: {kind: 'place', mine: [g('wedge', 'Y', 2, 2, 0)], hidden: [0], fire: [3, 21], hint: {hl: col(3).concat(row(2)), hp: [3, 8, 21]}},
        },
        {
            id: 'reverse',
            steps: [{mine: MINE_REV.slice(0, 2), show: true, fire: [1], path: [1], hp: [1, 4]},
                {mine: MINE_REV, fire: [1, 7, 13], hp: [4, 19]}],
            ex: {kind: 'exit', mine: MINE_REV, fire: [1, 7, 13], ask: 4, hint: {hp: [1, 4]}},
        },
        {
            id: 'empty',
            steps: [{mine: [g('cube', 'B', 4, 3)], fire: [1, 22], hl: col(1).concat(row(1)), hp: [1, 22]},
                {mine: [g('cube', 'B', 4, 3)], fire: [1, 22, 3], path: [3], hl: col(3, 0, 3), hp: [3]}],
            ex: {kind: 'place', mine: [g('rod', 'R', 4, 2, 1)], hidden: [0], fire: [2, 1, 3, 19, 20], hint: {hl: col(1).concat(col(3), row(3)), hp: [1, 3, 20]}},
        },
        {
            id: 'sketch',
            steps: [{mine: [g('wedge', 'R', 1, 1, 0), g('shard', 'B', 4, 4, 2)], sketch: [g('wedge', 'R', 1, 1, 0), g('shard', 'B', 4, 3, 2)], fire: [2, 10], hl: [[4, 3]], hp: [10, 13]},
                {mine: [g('wedge', 'R', 1, 1, 0), g('shard', 'B', 4, 4, 2)], sketch: [g('wedge', 'R', 1, 1, 0), g('shard', 'B', 4, 4, 2)], fire: [2, 10], hl: [[4, 4]]}],
            ex: {kind: 'place', mine: [g('peak', 'Y', 4, 2, 0), g('cube', 'R', 1, 4)], hidden: [0, 1], fire: [2, 7, 4, 3], hint: {hl: [[1, 4]], hp: [7, 4]}},
        },
    ];

    // ------------------------------------------------------------------ texts: [title, [step, step], task, why it works]
    const T = {
        en: {
            title: 'Learn', intro: 'Nine short lessons to reason like a miner: how a beam travels, bounces and turns, what its colour tells you, and the tricks that find the gems with fewer beams. Each one ends with a small mine to solve.',
            lesson: 'Lesson {n}', next: 'Next', back: 'Back', all: 'All lessons', exercise: 'Your turn', close: 'Close', done: 'Done', next_lesson: 'Next lesson',
            hint: 'Hint', hint_text: 'Look at the glowing cells and numbers.', right: 'Well done!',
            tap_exit: 'Tap the number where the beam comes out.', tap_cell: 'Tap the cell where the gem is.',
            tap_place: 'Pick a gem below and tap a cell to place it; ↻ turns it. Tap a number to see its path through your sketch.',
            wrong_exit: 'Not there: follow the beam again, cell by cell.', wrong_cell: 'Not this cell: look again at the lines of the beams.',
            wrong_place: 'Not yet: the beams with a red border do not agree with your sketch.', missing: 'Place every gem first.', no_fit: 'It does not fit there.',
            rotate: 'Turn', remove: 'Remove', check: 'Check my answer', cell: 'Row {r}, column {c}', port: 'Entrance {n}',
            L: {
                travel: ['How a beam travels', ['The numbers around the mine are the entrances. A beam goes in at a number and travels straight. The beam from 2 meets nothing and comes out on the other side, at 17, with no colour: that whole column is empty.', 'A beam only reacts to the cells it passes through. The red cube is right next to the path of the beam from 10, but the beam does not feel it and comes out at 21.'], 'Where does the beam from 22 come out? Tap the number.', 'It slips between the two cubes without touching them and comes out at 9, with no colour.'],
                back: ['Straight back: a flat side', ['The beam from 21 came straight back to 21, red. It hit a flat side of the red gem: the gem is somewhere in this row, and it is the first thing the beam met.', 'A second beam from another side draws a second line. The beam from 5 came back red too: the cube sits where the two lines cross.'], 'Both beams came back blue. Tap the cell of the blue cube.', 'The row of 8 and the column of 16 cross in a single cell.'],
                turn: ['A 90° turn: a slanted side', ['The beam from 4 came out at 9: it turned by 90°. It hit a slanted side, and the gem sits where the column of 4 meets the row of 9.', 'The way it turns shows which way the slant leans. Both beams go down: the one from 4 turns right on a slant like \\, the one from 2 turns left on a slant like /.'], 'The beam from 3 came out at 21, blue. Place the blue shard: tap a cell, then turn it with ↻.', 'Column of 3, row of 21: the beam went down and turned left, so the slanted side faces up and to the left.'],
                colors: ['Colours: which gems it touched', ['Each gem a beam bounces off adds its colour, like paint: red + yellow = orange, yellow + blue = green, red + blue = purple, all three = brown, and white makes it paler. The beam from 2 touched the yellow and the blue gem: it comes out green.', 'A beam can come back to its own number with two colours. The one from 3 turned on the blue shard, bounced off the flat side of the red cube and came back the same way: purple.'], 'The beam from 2 came back orange. Tap the cell of the yellow cube.', 'Orange is red + yellow: after turning on the red shard the beam ran along its row and bounced off the yellow cube. The beam from 14 gives the column.'],
                clearblack: ['The clear and the black gem', ['A clear gem bounces the beam like any other, but adds no colour. The beam from 4 comes out at 10 with no colour, yet not on the opposite side: it met a clear gem.', 'A black gem swallows the beam: it never comes out (✕). The beams from 3 and 22 were both swallowed: their lines cross on the black gem.'], 'Place the clear shard and the black cube.', 'The beam from 2 turned towards 22 with no colour: a clear slant where their lines meet. 20 and 14 were swallowed: the black cube is where their lines cross.'],
                faces: ['Flat and slanted sides of a shape', ['Most gems have both kinds of sides. The beam from 10 came straight back: it met a flat side. The beam from 17 turned towards 21: it met a slanted side.', 'Put the sides together: a shape can lie in only a few ways, and each beam rules some out. With one slanted cell, the way the beam turns also shows where the rest of the shape is.'], 'Place the yellow wedge.', 'The beam from 4 turned towards 9 on the slanted cell, and the beam from 22 came back off the square: the square is on the left of the slant.'],
                reverse: ['Every beam works both ways', ['The beam from 2 comes out at 5, green. Send one from 5 and it takes the same path backwards: out at 2, green again. So a number that lit up already has its answer.', 'Every beam answers two numbers: never send one from a number that is already lit, it costs a beam and tells you nothing new. Start from the middle of a side and aim at the lines no beam has crossed yet: fewer beams, better score.'], 'Without seeing the gems: where would the beam from 5 come out? Tap the number.', 'It runs the path of the beam from 2 backwards and comes out at 2, green. No need to send it.'],
                empty: ['What the beams did not touch', ['What a beam does not touch is a clue too. The beams from 2 and 23 crossed with no colour: no gem is in their lines. Cross them out.', 'A beam that bounces also passed through empty cells before it hit. The beam from 4 came back blue: the cells between 4 and the cube are empty. Cross out cell after cell, and remember that a gem never sticks out of the mine.'], 'Place the red rod.', 'The columns of 2 and 4 are empty, so the rod cannot lie across the column of 3: it stands upright there. Row 21 is empty and row 20 is not: the rod fills the bottom two cells.'],
                sketch: ['Place the shapes and check', ['In a game, place the gems on your sketch as you go. With Check my sketch, every beam the sketch explains gets a green border and every beam it gets wrong a red one: here the blue shard is one cell off.', 'Start from the gems you are sure of, then fit the others around them. A red border tells you which beam to look at again. When every border is green and no other layout fits, send your answer. From Medium up the borders are gone: you compare the beams yourself.'], 'Place both gems so that every beam gets a green border, then check.', 'The cube explains 5 and 8, the peak turns 3 towards 20 and 4 towards 11: every beam agrees.'],
            },
        },
        it: {
            title: 'Apprendimento', intro: 'Nove lezioni brevi per ragionare da minatore: come viaggia, rimbalza e svolta un raggio, cosa ti dice il suo colore e i trucchi per trovare le gemme con meno raggi. Ognuna finisce con una piccola miniera da risolvere.',
            lesson: 'Lezione {n}', next: 'Avanti', back: 'Indietro', all: 'Tutte le lezioni', exercise: 'Tocca a te', close: 'Chiudi', done: 'Fatto', next_lesson: 'Lezione successiva',
            hint: 'Aiuto', hint_text: 'Guarda le caselle e i numeri illuminati.', right: 'Ottimo!',
            tap_exit: 'Tocca il numero da cui esce il raggio.', tap_cell: 'Tocca la casella in cui si trova la gemma.',
            tap_place: 'Scegli una gemma qui sotto e tocca una casella per metterla; ↻ la ruota. Tocca un numero per vedere il percorso del raggio nella tua bozza.',
            wrong_exit: 'Non lì: segui di nuovo il raggio, casella per casella.', wrong_cell: 'Non questa casella: riguarda le linee dei raggi.',
            wrong_place: 'Non ancora: i raggi con il bordo rosso non sono d’accordo con la tua bozza.', missing: 'Prima metti tutte le gemme.', no_fit: 'Lì non ci sta.',
            rotate: 'Ruota', remove: 'Togli', check: 'Controlla la risposta', cell: 'Riga {r}, colonna {c}', port: 'Ingresso {n}',
            L: {
                travel: ['Come viaggia un raggio', ['I numeri intorno alla miniera sono gli ingressi. Un raggio entra da un numero e va dritto. Il raggio dal 2 non incontra niente ed esce dall’altra parte, dal 17, senza colore: tutta quella colonna è vuota.', 'Un raggio reagisce solo alle caselle che attraversa. Il cubo rosso è proprio accanto al percorso del raggio dal 10, ma il raggio non lo sente ed esce dal 21.'], 'Da dove esce il raggio dal 22? Tocca il numero.', 'Passa tra i due cubi senza toccarli ed esce dal 9, senza colore.'],
                back: ['Torna dritto: un lato piatto', ['Il raggio dal 21 è tornato dritto al 21, rosso. Ha colpito un lato piatto della gemma rossa: la gemma è da qualche parte in questa riga, ed è la prima cosa che il raggio ha incontrato.', 'Un secondo raggio, da un altro lato, traccia una seconda linea. Anche il raggio dal 5 è tornato rosso: il cubo sta dove le due linee si incrociano.'], 'Entrambi i raggi sono tornati blu. Tocca la casella del cubo blu.', 'La riga dell’8 e la colonna del 16 si incrociano in una sola casella.'],
                turn: ['Una svolta di 90°: un lato inclinato', ['Il raggio dal 4 è uscito dal 9: ha svoltato di 90°. Ha colpito un lato inclinato, e la gemma sta dove la colonna del 4 incontra la riga del 9.', 'Il verso della svolta dice da che parte pende il lato inclinato. Entrambi i raggi scendono: quello dal 4 svolta a destra su un lato come \\, quello dal 2 svolta a sinistra su un lato come /.'], 'Il raggio dal 3 è uscito dal 21, blu. Metti la scheggia blu: tocca una casella, poi ruotala con ↻.', 'Colonna del 3, riga del 21: il raggio scendeva e ha svoltato a sinistra, quindi il lato inclinato guarda in alto a sinistra.'],
                colors: ['I colori: quali gemme ha toccato', ['Ogni gemma su cui il raggio rimbalza aggiunge il suo colore, come la pittura: rosso + giallo = arancione, giallo + blu = verde, rosso + blu = viola, tutti e tre = marrone, e il bianco lo schiarisce. Il raggio dal 2 ha toccato la gemma gialla e quella blu: esce verde.', 'Un raggio può tornare al suo numero con due colori. Quello dal 3 ha svoltato sulla scheggia blu, è rimbalzato sul lato piatto del cubo rosso ed è tornato per la stessa strada: viola.'], 'Il raggio dal 2 è tornato arancione. Tocca la casella del cubo giallo.', 'Arancione è rosso + giallo: dopo la svolta sulla scheggia rossa il raggio ha percorso la sua riga ed è rimbalzato sul cubo giallo. Il raggio dal 14 dà la colonna.'],
                clearblack: ['La gemma trasparente e quella nera', ['Una gemma trasparente fa rimbalzare il raggio come le altre, ma non aggiunge colore. Il raggio dal 4 esce dal 10 senza colore, ma non dal lato opposto: ha incontrato una gemma trasparente.', 'Una gemma nera inghiotte il raggio: non esce più (✕). I raggi dal 3 e dal 22 sono stati inghiottiti entrambi: le loro linee si incrociano sulla gemma nera.'], 'Metti la scheggia trasparente e il cubo nero.', 'Il raggio dal 2 ha svoltato verso il 22 senza colore: un lato inclinato trasparente dove si incontrano le loro linee. Il 20 e il 14 sono stati inghiottiti: il cubo nero sta dove le loro linee si incrociano.'],
                faces: ['Lati piatti e inclinati di una forma', ['Quasi tutte le gemme hanno entrambi i tipi di lato. Il raggio dal 10 è tornato dritto: ha incontrato un lato piatto. Il raggio dal 17 ha svoltato verso il 21: ha incontrato un lato inclinato.', 'Metti insieme i lati: una forma può stare solo in pochi modi, e ogni raggio ne esclude qualcuno. Con una sola casella inclinata, il verso della svolta dice anche dove sta il resto della forma.'], 'Metti il cuneo giallo.', 'Il raggio dal 4 ha svoltato verso il 9 sulla casella inclinata, e il raggio dal 22 è tornato indietro dal quadrato: il quadrato sta a sinistra del lato inclinato.'],
                reverse: ['Ogni raggio vale nei due sensi', ['Il raggio dal 2 esce dal 5, verde. Mandane uno dal 5 e farà lo stesso percorso al contrario: esce dal 2, di nuovo verde. Quindi un numero che si è illuminato ha già la sua risposta.', 'Ogni raggio risponde per due numeri: non mandarne mai uno da un numero già illuminato, costa un raggio e non ti dice niente di nuovo. Parti dal centro di un lato e punta alle linee che nessun raggio ha ancora attraversato: meno raggi, punteggio migliore.'], 'Senza vedere le gemme: da dove uscirebbe il raggio dal 5? Tocca il numero.', 'Fa al contrario il percorso del raggio dal 2 ed esce dal 2, verde. Non serve mandarlo.'],
                empty: ['Quello che i raggi non hanno toccato', ['Anche quello che un raggio non tocca è un indizio. I raggi dal 2 e dal 23 sono passati senza colore: nelle loro linee non c’è nessuna gemma. Cancellale.', 'Anche un raggio che rimbalza è passato per caselle vuote prima di colpire. Il raggio dal 4 è tornato blu: le caselle tra il 4 e il cubo sono vuote. Cancella casella dopo casella, e ricorda che una gemma non esce mai dalla miniera.'], 'Metti la barra rossa.', 'Le colonne del 2 e del 4 sono vuote, quindi la barra non può stare di traverso sulla colonna del 3: lì sta in piedi. La riga del 21 è vuota e quella del 20 no: la barra occupa le ultime due caselle in basso.'],
                sketch: ['Metti le forme e controlla', ['In partita, metti le gemme sulla bozza man mano. Con Controlla la mia bozza, ogni raggio che la bozza spiega ha il bordo verde e ogni raggio che sbaglia il bordo rosso: qui la scheggia blu è spostata di una casella.', 'Parti dalle gemme di cui sei sicuro, poi sistema le altre intorno. Un bordo rosso ti dice quale raggio riguardare. Quando tutti i bordi sono verdi e nessun’altra disposizione va bene, manda la risposta. Dal livello Medio in su i bordi non ci sono più: i raggi li confronti tu.'], 'Metti entrambe le gemme in modo che ogni raggio abbia il bordo verde, poi controlla.', 'Il cubo spiega il 5 e l’8, la vetta fa svoltare il 3 verso il 20 e il 4 verso l’11: tutti i raggi sono d’accordo.'],
            },
        },
        es: {
            title: 'Aprender', intro: 'Nueve lecciones cortas para razonar como un minero: cómo viaja, rebota y gira un rayo, qué te dice su color y los trucos para encontrar las gemas con menos rayos. Cada una termina con una pequeña mina que resolver.',
            lesson: 'Lección {n}', next: 'Siguiente', back: 'Atrás', all: 'Todas las lecciones', exercise: 'Te toca', close: 'Cerrar', done: 'Hecho', next_lesson: 'Siguiente lección',
            hint: 'Pista', hint_text: 'Mira las casillas y los números iluminados.', right: '¡Muy bien!',
            tap_exit: 'Toca el número por el que sale el rayo.', tap_cell: 'Toca la casilla donde está la gema.',
            tap_place: 'Elige una gema abajo y toca una casilla para colocarla; ↻ la gira. Toca un número para ver el recorrido del rayo en tu boceto.',
            wrong_exit: 'Ahí no: vuelve a seguir el rayo, casilla por casilla.', wrong_cell: 'Esta casilla no: vuelve a mirar las líneas de los rayos.',
            wrong_place: 'Todavía no: los rayos con el borde rojo no coinciden con tu boceto.', missing: 'Primero coloca todas las gemas.', no_fit: 'Ahí no cabe.',
            rotate: 'Girar', remove: 'Quitar', check: 'Comprobar la respuesta', cell: 'Fila {r}, columna {c}', port: 'Entrada {n}',
            L: {
                travel: ['Cómo viaja un rayo', ['Los números alrededor de la mina son las entradas. Un rayo entra por un número y va recto. El rayo desde el 2 no encuentra nada y sale por el otro lado, por el 17, sin color: toda esa columna está vacía.', 'Un rayo solo reacciona a las casillas por las que pasa. El cubo rojo está justo al lado del recorrido del rayo desde el 10, pero el rayo no lo nota y sale por el 21.'], '¿Por dónde sale el rayo desde el 22? Toca el número.', 'Pasa entre los dos cubos sin tocarlos y sale por el 9, sin color.'],
                back: ['Vuelve recto: un lado plano', ['El rayo desde el 21 volvió recto al 21, rojo. Chocó con un lado plano de la gema roja: la gema está en algún lugar de esta fila, y es lo primero que encontró el rayo.', 'Un segundo rayo, desde otro lado, traza una segunda línea. El rayo desde el 5 también volvió rojo: el cubo está donde se cruzan las dos líneas.'], 'Los dos rayos volvieron azules. Toca la casilla del cubo azul.', 'La fila del 8 y la columna del 16 se cruzan en una sola casilla.'],
                turn: ['Un giro de 90°: un lado inclinado', ['El rayo desde el 4 salió por el 9: giró 90°. Chocó con un lado inclinado, y la gema está donde la columna del 4 se cruza con la fila del 9.', 'El sentido del giro dice hacia dónde se inclina el lado. Los dos rayos bajan: el del 4 gira a la derecha en un lado como \\, el del 2 gira a la izquierda en un lado como /.'], 'El rayo desde el 3 salió por el 21, azul. Coloca la esquirla azul: toca una casilla y gírala con ↻.', 'Columna del 3, fila del 21: el rayo bajaba y giró a la izquierda, así que el lado inclinado mira arriba a la izquierda.'],
                colors: ['Los colores: qué gemas tocó', ['Cada gema en la que rebota el rayo añade su color, como la pintura: rojo + amarillo = naranja, amarillo + azul = verde, rojo + azul = morado, los tres = marrón, y el blanco lo aclara. El rayo desde el 2 tocó la gema amarilla y la azul: sale verde.', 'Un rayo puede volver a su número con dos colores. El del 3 giró en la esquirla azul, rebotó en el lado plano del cubo rojo y volvió por el mismo camino: morado.'], 'El rayo desde el 2 volvió naranja. Toca la casilla del cubo amarillo.', 'Naranja es rojo + amarillo: tras girar en la esquirla roja, el rayo recorrió su fila y rebotó en el cubo amarillo. El rayo desde el 14 da la columna.'],
                clearblack: ['La gema transparente y la negra', ['Una gema transparente hace rebotar el rayo como las demás, pero no añade color. El rayo desde el 4 sale por el 10 sin color, pero no por el lado opuesto: encontró una gema transparente.', 'Una gema negra se traga el rayo: ya no sale (✕). Los rayos desde el 3 y el 22 fueron tragados: sus líneas se cruzan en la gema negra.'], 'Coloca la esquirla transparente y el cubo negro.', 'El rayo desde el 2 giró hacia el 22 sin color: un lado inclinado transparente donde se encuentran sus líneas. El 20 y el 14 fueron tragados: el cubo negro está donde se cruzan sus líneas.'],
                faces: ['Lados planos e inclinados de una forma', ['Casi todas las gemas tienen los dos tipos de lado. El rayo desde el 10 volvió recto: encontró un lado plano. El rayo desde el 17 giró hacia el 21: encontró un lado inclinado.', 'Junta los lados: una forma solo puede estar de pocas maneras, y cada rayo descarta algunas. Con una sola casilla inclinada, el sentido del giro también dice dónde está el resto de la forma.'], 'Coloca la cuña amarilla.', 'El rayo desde el 4 giró hacia el 9 en la casilla inclinada, y el rayo desde el 22 volvió desde el cuadrado: el cuadrado está a la izquierda del lado inclinado.'],
                reverse: ['Cada rayo sirve en los dos sentidos', ['El rayo desde el 2 sale por el 5, verde. Envía uno desde el 5 y hará el mismo recorrido al revés: sale por el 2, verde otra vez. Así que un número que se iluminó ya tiene su respuesta.', 'Cada rayo responde por dos números: nunca envíes uno desde un número ya iluminado, cuesta un rayo y no te dice nada nuevo. Empieza por el centro de un lado y apunta a las líneas que ningún rayo ha cruzado aún: menos rayos, mejor puntuación.'], 'Sin ver las gemas: ¿por dónde saldría el rayo desde el 5? Toca el número.', 'Hace al revés el recorrido del rayo desde el 2 y sale por el 2, verde. No hace falta enviarlo.'],
                empty: ['Lo que los rayos no tocaron', ['Lo que un rayo no toca también es una pista. Los rayos desde el 2 y el 23 cruzaron sin color: no hay ninguna gema en sus líneas. Táchalas.', 'Un rayo que rebota también pasó por casillas vacías antes de chocar. El rayo desde el 4 volvió azul: las casillas entre el 4 y el cubo están vacías. Tacha casilla tras casilla, y recuerda que una gema nunca sobresale de la mina.'], 'Coloca la barra roja.', 'Las columnas del 2 y del 4 están vacías, así que la barra no puede estar atravesada en la columna del 3: ahí está de pie. La fila del 21 está vacía y la del 20 no: la barra ocupa las dos últimas casillas de abajo.'],
                sketch: ['Coloca las formas y comprueba', ['En una partida, coloca las gemas en tu boceto a medida que avanzas. Con Comprobar mi boceto, cada rayo que el boceto explica tiene el borde verde y cada rayo que falla, el borde rojo: aquí la esquirla azul está desplazada una casilla.', 'Empieza por las gemas de las que estás seguro y encaja las demás alrededor. Un borde rojo te dice qué rayo volver a mirar. Cuando todos los bordes son verdes y ninguna otra disposición encaja, envía tu respuesta. De Medio en adelante ya no hay bordes: los rayos los comparas tú.'], 'Coloca las dos gemas para que cada rayo tenga el borde verde y luego comprueba.', 'El cubo explica el 5 y el 8, el pico hace girar el 3 hacia el 20 y el 4 hacia el 11: todos los rayos coinciden.'],
            },
        },
        fr: {
            title: 'Apprendre', intro: 'Neuf courtes leçons pour raisonner comme un mineur : comment un rayon voyage, rebondit et tourne, ce que sa couleur t’apprend, et les astuces pour trouver les gemmes avec moins de rayons. Chacune se termine par une petite mine à résoudre.',
            lesson: 'Leçon {n}', next: 'Suivant', back: 'Retour', all: 'Toutes les leçons', exercise: 'À toi', close: 'Fermer', done: 'Terminé', next_lesson: 'Leçon suivante',
            hint: 'Indice', hint_text: 'Regarde les cases et les numéros en surbrillance.', right: 'Bravo !',
            tap_exit: 'Touche le numéro par lequel sort le rayon.', tap_cell: 'Touche la case où se trouve la gemme.',
            tap_place: 'Choisis une gemme ci-dessous et touche une case pour la poser ; ↻ la tourne. Touche un numéro pour voir le trajet du rayon dans ton esquisse.',
            wrong_exit: 'Pas là : suis encore le rayon, case par case.', wrong_cell: 'Pas cette case : regarde encore les lignes des rayons.',
            wrong_place: 'Pas encore : les rayons à bord rouge ne sont pas d’accord avec ton esquisse.', missing: 'Pose d’abord toutes les gemmes.', no_fit: 'Elle ne rentre pas ici.',
            rotate: 'Tourner', remove: 'Retirer', check: 'Vérifier ma réponse', cell: 'Ligne {r}, colonne {c}', port: 'Entrée {n}',
            L: {
                travel: ['Comment voyage un rayon', ['Les numéros autour de la mine sont les entrées. Un rayon entre par un numéro et va tout droit. Le rayon du 2 ne rencontre rien et ressort de l’autre côté, en 17, sans couleur : toute cette colonne est vide.', 'Un rayon ne réagit qu’aux cases qu’il traverse. Le cube rouge est juste à côté du trajet du rayon du 10, mais le rayon ne le sent pas et ressort en 21.'], 'Par où sort le rayon du 22 ? Touche le numéro.', 'Il se glisse entre les deux cubes sans les toucher et ressort en 9, sans couleur.'],
                back: ['Retour tout droit : un côté plat', ['Le rayon du 21 est revenu tout droit en 21, rouge. Il a heurté un côté plat de la gemme rouge : la gemme est quelque part sur cette ligne, et c’est la première chose que le rayon a rencontrée.', 'Un deuxième rayon, d’un autre côté, trace une deuxième ligne. Le rayon du 5 est revenu rouge lui aussi : le cube est là où les deux lignes se croisent.'], 'Les deux rayons sont revenus bleus. Touche la case du cube bleu.', 'La ligne du 8 et la colonne du 16 se croisent sur une seule case.'],
                turn: ['Un virage à 90° : un côté incliné', ['Le rayon du 4 est ressorti en 9 : il a tourné de 90°. Il a heurté un côté incliné, et la gemme est là où la colonne du 4 croise la ligne du 9.', 'Le sens du virage montre de quel côté penche la pente. Les deux rayons descendent : celui du 4 tourne à droite sur une pente comme \\, celui du 2 tourne à gauche sur une pente comme /.'], 'Le rayon du 3 est ressorti en 21, bleu. Pose l’éclat bleu : touche une case, puis tourne-le avec ↻.', 'Colonne du 3, ligne du 21 : le rayon descendait et a tourné à gauche, donc le côté incliné regarde en haut à gauche.'],
                colors: ['Les couleurs : quelles gemmes il a touchées', ['Chaque gemme sur laquelle le rayon rebondit ajoute sa couleur, comme la peinture : rouge + jaune = orange, jaune + bleu = vert, rouge + bleu = violet, les trois = marron, et le blanc l’éclaircit. Le rayon du 2 a touché la gemme jaune et la bleue : il ressort vert.', 'Un rayon peut revenir à son numéro avec deux couleurs. Celui du 3 a tourné sur l’éclat bleu, a rebondi sur le côté plat du cube rouge et est revenu par le même chemin : violet.'], 'Le rayon du 2 est revenu orange. Touche la case du cube jaune.', 'Orange, c’est rouge + jaune : après le virage sur l’éclat rouge, le rayon a suivi sa ligne et a rebondi sur le cube jaune. Le rayon du 14 donne la colonne.'],
                clearblack: ['La gemme transparente et la noire', ['Une gemme transparente fait rebondir le rayon comme les autres, mais n’ajoute aucune couleur. Le rayon du 4 ressort en 10 sans couleur, mais pas du côté opposé : il a rencontré une gemme transparente.', 'Une gemme noire avale le rayon : il ne ressort jamais (✕). Les rayons du 3 et du 22 ont tous deux été avalés : leurs lignes se croisent sur la gemme noire.'], 'Pose l’éclat transparent et le cube noir.', 'Le rayon du 2 a tourné vers le 22 sans couleur : une pente transparente là où leurs lignes se rencontrent. Le 20 et le 14 ont été avalés : le cube noir est là où leurs lignes se croisent.'],
                faces: ['Côtés plats et inclinés d’une forme', ['La plupart des gemmes ont les deux sortes de côtés. Le rayon du 10 est revenu tout droit : il a rencontré un côté plat. Le rayon du 17 a tourné vers le 21 : il a rencontré un côté incliné.', 'Assemble les côtés : une forme ne peut se poser que de peu de façons, et chaque rayon en exclut certaines. Avec une seule case inclinée, le sens du virage montre aussi où se trouve le reste de la forme.'], 'Pose le coin jaune.', 'Le rayon du 4 a tourné vers le 9 sur la case inclinée, et le rayon du 22 est revenu sur le carré : le carré est à gauche de la pente.'],
                reverse: ['Chaque rayon marche dans les deux sens', ['Le rayon du 2 ressort en 5, vert. Envoies-en un depuis le 5 : il fait le même trajet à l’envers et ressort en 2, vert à nouveau. Un numéro qui s’est allumé a donc déjà sa réponse.', 'Chaque rayon répond pour deux numéros : n’en envoie jamais un depuis un numéro déjà allumé, cela coûte un rayon et ne t’apprend rien. Commence par le milieu d’un côté et vise les lignes qu’aucun rayon n’a encore traversées : moins de rayons, meilleur score.'], 'Sans voir les gemmes : par où sortirait le rayon du 5 ? Touche le numéro.', 'Il refait à l’envers le trajet du rayon du 2 et ressort en 2, vert. Inutile de l’envoyer.'],
                empty: ['Ce que les rayons n’ont pas touché', ['Ce qu’un rayon ne touche pas est aussi un indice. Les rayons du 2 et du 23 ont traversé sans couleur : aucune gemme sur leurs lignes. Raye-les.', 'Un rayon qui rebondit est aussi passé par des cases vides avant de heurter. Le rayon du 4 est revenu bleu : les cases entre le 4 et le cube sont vides. Raye case après case, et n’oublie pas qu’une gemme ne dépasse jamais de la mine.'], 'Pose la barre rouge.', 'Les colonnes du 2 et du 4 sont vides, donc la barre ne peut pas être couchée sur la colonne du 3 : elle y est debout. La ligne du 21 est vide et celle du 20 non : la barre occupe les deux dernières cases du bas.'],
                sketch: ['Pose les formes et vérifie', ['En partie, pose les gemmes sur ton esquisse au fur et à mesure. Avec Vérifier mon esquisse, chaque rayon que l’esquisse explique a un bord vert et chaque rayon qu’elle rate un bord rouge : ici l’éclat bleu est décalé d’une case.', 'Commence par les gemmes dont tu es sûr, puis place les autres autour. Un bord rouge te dit quel rayon regarder encore. Quand tous les bords sont verts et qu’aucune autre disposition ne convient, envoie ta réponse. À partir du niveau Moyen, plus de bordures : c’est toi qui compares les rayons.'], 'Pose les deux gemmes pour que chaque rayon ait un bord vert, puis vérifie.', 'Le cube explique le 5 et le 8, le pic fait tourner le 3 vers le 20 et le 4 vers le 11 : tous les rayons sont d’accord.'],
            },
        },
        de: {
            title: 'Lernen', intro: 'Neun kurze Lektionen, um wie ein Bergmann zu denken: wie ein Strahl wandert, abprallt und abbiegt, was seine Farbe verrät, und die Tricks, mit denen du die Edelsteine mit weniger Strahlen findest. Jede endet mit einer kleinen Mine zum Lösen.',
            lesson: 'Lektion {n}', next: 'Weiter', back: 'Zurück', all: 'Alle Lektionen', exercise: 'Du bist dran', close: 'Schließen', done: 'Fertig', next_lesson: 'Nächste Lektion',
            hint: 'Tipp', hint_text: 'Schau dir die leuchtenden Felder und Zahlen an.', right: 'Sehr gut!',
            tap_exit: 'Tippe auf die Zahl, bei der der Strahl herauskommt.', tap_cell: 'Tippe auf das Feld, in dem der Edelstein liegt.',
            tap_place: 'Wähle unten einen Edelstein und tippe auf ein Feld, um ihn zu legen; ↻ dreht ihn. Tippe auf eine Zahl, um den Weg des Strahls durch deine Skizze zu sehen.',
            wrong_exit: 'Nicht dort: Folge dem Strahl noch einmal, Feld für Feld.', wrong_cell: 'Nicht dieses Feld: Schau dir die Linien der Strahlen noch einmal an.',
            wrong_place: 'Noch nicht: Die Strahlen mit rotem Rand passen nicht zu deiner Skizze.', missing: 'Lege zuerst alle Edelsteine.', no_fit: 'Dort passt er nicht hin.',
            rotate: 'Drehen', remove: 'Entfernen', check: 'Antwort prüfen', cell: 'Zeile {r}, Spalte {c}', port: 'Eingang {n}',
            L: {
                travel: ['Wie ein Strahl wandert', ['Die Zahlen um die Mine sind die Eingänge. Ein Strahl tritt bei einer Zahl ein und läuft geradeaus. Der Strahl von 2 trifft nichts und kommt auf der anderen Seite heraus, bei 17, ohne Farbe: Die ganze Spalte ist leer.', 'Ein Strahl reagiert nur auf die Felder, durch die er läuft. Der rote Würfel liegt direkt neben dem Weg des Strahls von 10, aber der Strahl merkt nichts davon und kommt bei 21 heraus.'], 'Wo kommt der Strahl von 22 heraus? Tippe auf die Zahl.', 'Er schlüpft zwischen den beiden Würfeln hindurch, ohne sie zu berühren, und kommt bei 9 heraus, ohne Farbe.'],
                back: ['Gerade zurück: eine flache Seite', ['Der Strahl von 21 kam gerade zu 21 zurück, rot. Er traf eine flache Seite des roten Edelsteins: Der Edelstein liegt irgendwo in dieser Zeile, und er ist das Erste, was der Strahl getroffen hat.', 'Ein zweiter Strahl von einer anderen Seite zieht eine zweite Linie. Auch der Strahl von 5 kam rot zurück: Der Würfel liegt dort, wo sich die beiden Linien kreuzen.'], 'Beide Strahlen kamen blau zurück. Tippe auf das Feld des blauen Würfels.', 'Die Zeile der 8 und die Spalte der 16 kreuzen sich in einem einzigen Feld.'],
                turn: ['Eine 90°-Kurve: eine schräge Seite', ['Der Strahl von 4 kam bei 9 heraus: Er ist um 90° abgebogen. Er traf eine schräge Seite, und der Edelstein liegt dort, wo die Spalte der 4 die Zeile der 9 trifft.', 'Die Richtung der Kurve zeigt, wohin die Schräge geneigt ist. Beide Strahlen laufen nach unten: Der von 4 biegt an einer Schräge wie \\ nach rechts ab, der von 2 an einer Schräge wie / nach links.'], 'Der Strahl von 3 kam bei 21 heraus, blau. Lege den blauen Splitter: Tippe auf ein Feld und drehe ihn mit ↻.', 'Spalte der 3, Zeile der 21: Der Strahl lief nach unten und bog nach links ab, also zeigt die schräge Seite nach oben links.'],
                colors: ['Farben: welche Edelsteine er berührt hat', ['Jeder Edelstein, an dem der Strahl abprallt, fügt seine Farbe hinzu, wie beim Malen: Rot + Gelb = Orange, Gelb + Blau = Grün, Rot + Blau = Lila, alle drei = Braun, und Weiß macht sie heller. Der Strahl von 2 hat den gelben und den blauen Edelstein berührt: Er kommt grün heraus.', 'Ein Strahl kann mit zwei Farben zu seiner Zahl zurückkommen. Der von 3 bog am blauen Splitter ab, prallte an der flachen Seite des roten Würfels ab und kam auf demselben Weg zurück: lila.'], 'Der Strahl von 2 kam orange zurück. Tippe auf das Feld des gelben Würfels.', 'Orange ist Rot + Gelb: Nach der Kurve am roten Splitter lief der Strahl durch seine Zeile und prallte am gelben Würfel ab. Der Strahl von 14 verrät die Spalte.'],
                clearblack: ['Der durchsichtige und der schwarze Edelstein', ['Ein durchsichtiger Edelstein lenkt den Strahl wie jeder andere, fügt aber keine Farbe hinzu. Der Strahl von 4 kommt bei 10 ohne Farbe heraus, aber nicht auf der gegenüberliegenden Seite: Er traf einen durchsichtigen Edelstein.', 'Ein schwarzer Edelstein verschluckt den Strahl: Er kommt nie heraus (✕). Die Strahlen von 3 und 22 wurden beide verschluckt: Ihre Linien kreuzen sich auf dem schwarzen Edelstein.'], 'Lege den durchsichtigen Splitter und den schwarzen Würfel.', 'Der Strahl von 2 bog ohne Farbe zur 22 ab: eine durchsichtige Schräge, wo sich ihre Linien treffen. 20 und 14 wurden verschluckt: Der schwarze Würfel liegt dort, wo sich ihre Linien kreuzen.'],
                faces: ['Flache und schräge Seiten einer Form', ['Die meisten Edelsteine haben beide Arten von Seiten. Der Strahl von 10 kam gerade zurück: Er traf eine flache Seite. Der Strahl von 17 bog zur 21 ab: Er traf eine schräge Seite.', 'Setze die Seiten zusammen: Eine Form kann nur auf wenige Arten liegen, und jeder Strahl schließt einige aus. Bei nur einem schrägen Feld zeigt die Richtung der Kurve auch, wo der Rest der Form liegt.'], 'Lege den gelben Keil.', 'Der Strahl von 4 bog am schrägen Feld zur 9 ab, und der Strahl von 22 kam vom Quadrat zurück: Das Quadrat liegt links von der Schräge.'],
                reverse: ['Jeder Strahl gilt in beide Richtungen', ['Der Strahl von 2 kommt bei 5 heraus, grün. Schickst du einen von 5, nimmt er denselben Weg rückwärts: heraus bei 2, wieder grün. Eine Zahl, die aufgeleuchtet hat, hat ihre Antwort also schon.', 'Jeder Strahl beantwortet zwei Zahlen: Schicke nie einen von einer Zahl, die schon leuchtet, das kostet einen Strahl und verrät nichts Neues. Beginne in der Mitte einer Seite und ziele auf Linien, die noch kein Strahl durchquert hat: weniger Strahlen, bessere Punktzahl.'], 'Ohne die Edelsteine zu sehen: Wo käme der Strahl von 5 heraus? Tippe auf die Zahl.', 'Er läuft den Weg des Strahls von 2 rückwärts und kommt bei 2 heraus, grün. Du musst ihn nicht schicken.'],
                empty: ['Was die Strahlen nicht berührt haben', ['Auch was ein Strahl nicht berührt, ist ein Hinweis. Die Strahlen von 2 und 23 liefen ohne Farbe durch: In ihren Linien liegt kein Edelstein. Streiche sie.', 'Auch ein Strahl, der abprallt, lief vorher durch leere Felder. Der Strahl von 4 kam blau zurück: Die Felder zwischen der 4 und dem Würfel sind leer. Streiche Feld für Feld, und denk daran, dass ein Edelstein nie aus der Mine herausragt.'], 'Lege den roten Stab.', 'Die Spalten der 2 und der 4 sind leer, also kann der Stab nicht quer über der Spalte der 3 liegen: Dort steht er aufrecht. Die Zeile der 21 ist leer, die der 20 nicht: Der Stab füllt die untersten zwei Felder.'],
                sketch: ['Formen legen und prüfen', ['Lege im Spiel die Edelsteine nach und nach auf deine Skizze. Mit Meine Skizze prüfen bekommt jeder Strahl, den die Skizze erklärt, einen grünen Rand und jeder, den sie falsch erklärt, einen roten: Hier liegt der blaue Splitter ein Feld daneben.', 'Beginne mit den Edelsteinen, bei denen du sicher bist, und füge die anderen darum herum ein. Ein roter Rand zeigt dir, welchen Strahl du dir noch einmal ansehen musst. Wenn alle Ränder grün sind und keine andere Anordnung passt, gib deine Antwort ab. Ab Mittel gibt es keine Ränder mehr: Du vergleichst die Strahlen selbst.'], 'Lege beide Edelsteine so, dass jeder Strahl einen grünen Rand bekommt, und prüfe dann.', 'Der Würfel erklärt 5 und 8, der Gipfel lenkt 3 zur 20 und 4 zur 11 ab: Alle Strahlen passen.'],
            },
        },
        pt: {
            title: 'Aprender', intro: 'Nove lições curtas para raciocinar como um minerador: como um raio viaja, rebate e vira, o que a cor dele te diz e os truques para encontrar as gemas com menos raios. Cada uma termina com uma pequena mina para resolver.',
            lesson: 'Lição {n}', next: 'Avançar', back: 'Voltar', all: 'Todas as lições', exercise: 'Sua vez', close: 'Fechar', done: 'Pronto', next_lesson: 'Próxima lição',
            hint: 'Dica', hint_text: 'Olhe as casas e os números que brilham.', right: 'Muito bem!',
            tap_exit: 'Toque no número por onde o raio sai.', tap_cell: 'Toque na casa onde está a gema.',
            tap_place: 'Escolha uma gema abaixo e toque numa casa para colocá-la; ↻ a gira. Toque num número para ver o caminho dele no seu esboço.',
            wrong_exit: 'Não é aí: siga o raio de novo, casa por casa.', wrong_cell: 'Não é esta casa: olhe de novo as linhas dos raios.',
            wrong_place: 'Ainda não: os raios com borda vermelha não concordam com o seu esboço.', missing: 'Coloque todas as gemas primeiro.', no_fit: 'Não cabe aí.',
            rotate: 'Girar', remove: 'Tirar', check: 'Conferir resposta', cell: 'Linha {r}, coluna {c}', port: 'Entrada {n}',
            L: {
                travel: ['Como um raio viaja', ['Os números ao redor da mina são as entradas. Um raio entra por um número e segue em linha reta. O raio do 2 não encontra nada e sai do outro lado, no 17, sem cor: a coluna inteira está vazia.', 'Um raio só reage às casas por onde passa. O cubo vermelho está bem ao lado do caminho do raio do 10, mas o raio não o sente e sai no 21.'], 'Por onde sai o raio do 22? Toque no número.', 'Ele passa entre os dois cubos sem tocá-los e sai no 9, sem cor.'],
                back: ['Volta direto: um lado reto', ['O raio do 21 voltou direto ao 21, vermelho. Bateu num lado reto da gema vermelha: a gema está em algum lugar desta linha, e foi a primeira coisa que o raio encontrou.', 'Um segundo raio, de outro lado, traça uma segunda linha. O raio do 5 também voltou vermelho: o cubo fica onde as duas linhas se cruzam.'], 'Os dois raios voltaram azuis. Toque na casa do cubo azul.', 'A linha do 8 e a coluna do 16 se cruzam numa única casa.'],
                turn: ['Uma virada de 90°: um lado inclinado', ['O raio do 4 saiu no 9: virou 90°. Bateu num lado inclinado, e a gema fica onde a coluna do 4 encontra a linha do 9.', 'O sentido da virada mostra para que lado a inclinação pende. Os dois raios descem: o do 4 vira à direita num lado como \\, o do 2 vira à esquerda num lado como /.'], 'O raio do 3 saiu no 21, azul. Coloque a lasca azul: toque numa casa e depois gire com ↻.', 'Coluna do 3, linha do 21: o raio descia e virou à esquerda, então o lado inclinado fica virado para cima e para a esquerda.'],
                colors: ['Cores: quais gemas ele tocou', ['Cada gema em que o raio rebate soma a sua cor, como tinta: vermelho + amarelo = laranja, amarelo + azul = verde, vermelho + azul = roxo, as três = marrom, e o branco clareia. O raio do 2 tocou a gema amarela e a azul: sai verde.', 'Um raio pode voltar ao seu número com duas cores. O do 3 virou na lasca azul, rebateu no lado reto do cubo vermelho e voltou pelo mesmo caminho: roxo.'], 'O raio do 2 voltou laranja. Toque na casa do cubo amarelo.', 'Laranja é vermelho + amarelo: depois de virar na lasca vermelha, o raio percorreu a linha dela e rebateu no cubo amarelo. O raio do 14 dá a coluna.'],
                clearblack: ['A gema transparente e a preta', ['Uma gema transparente rebate o raio como qualquer outra, mas não soma cor. O raio do 4 sai no 10 sem cor, mas não do lado oposto: encontrou uma gema transparente.', 'Uma gema preta engole o raio: ele nunca sai (✕). Os raios do 3 e do 22 foram engolidos: as linhas deles se cruzam na gema preta.'], 'Coloque a lasca transparente e o cubo preto.', 'O raio do 2 virou para o 22 sem cor: um lado inclinado transparente onde as linhas deles se encontram. O 20 e o 14 foram engolidos: o cubo preto fica onde as linhas deles se cruzam.'],
                faces: ['Lados retos e inclinados de uma forma', ['A maioria das gemas tem os dois tipos de lado. O raio do 10 voltou direto: encontrou um lado reto. O raio do 17 virou para o 21: encontrou um lado inclinado.', 'Junte os lados: uma forma só pode ficar de poucos jeitos, e cada raio descarta alguns. Com uma única casa inclinada, o sentido da virada também mostra onde está o resto da forma.'], 'Coloque a cunha amarela.', 'O raio do 4 virou para o 9 na casa inclinada, e o raio do 22 voltou do quadrado: o quadrado fica à esquerda da inclinação.'],
                reverse: ['Todo raio vale nos dois sentidos', ['O raio do 2 sai no 5, verde. Mande um do 5 e ele faz o mesmo caminho ao contrário: sai no 2, verde de novo. Então um número que se acendeu já tem a sua resposta.', 'Todo raio responde por dois números: nunca mande um de um número já aceso, custa um raio e não te diz nada de novo. Comece pelo meio de um lado e mire nas linhas que nenhum raio cruzou ainda: menos raios, melhor pontuação.'], 'Sem ver as gemas: por onde sairia o raio do 5? Toque no número.', 'Ele faz ao contrário o caminho do raio do 2 e sai no 2, verde. Não precisa mandá-lo.'],
                empty: ['O que os raios não tocaram', ['O que um raio não toca também é uma pista. Os raios do 2 e do 23 atravessaram sem cor: não há gema nas linhas deles. Risque-as.', 'Um raio que rebate também passou por casas vazias antes de bater. O raio do 4 voltou azul: as casas entre o 4 e o cubo estão vazias. Risque casa por casa, e lembre que uma gema nunca sai para fora da mina.'], 'Coloque a barra vermelha.', 'As colunas do 2 e do 4 estão vazias, então a barra não pode ficar deitada atravessando a coluna do 3: ali ela fica em pé. A linha do 21 está vazia e a do 20 não: a barra ocupa as duas últimas casas de baixo.'],
                sketch: ['Coloque as formas e confira', ['Na partida, coloque as gemas no esboço aos poucos. Com Conferir meu esboço, cada raio que o esboço explica ganha borda verde e cada raio que ele erra, borda vermelha: aqui a lasca azul está uma casa fora do lugar.', 'Comece pelas gemas de que você tem certeza e depois encaixe as outras ao redor. Uma borda vermelha mostra qual raio olhar de novo. Quando todas as bordas estiverem verdes e nenhuma outra disposição servir, envie a resposta. Do Médio em diante não há mais bordas: é você quem compara os raios.'], 'Coloque as duas gemas de modo que todo raio tenha borda verde e depois confira.', 'O cubo explica o 5 e o 8, o pico faz o 3 virar para o 20 e o 4 para o 11: todos os raios concordam.'],
            },
        },
        zh: {
            title: '学习', intro: '九节小课，教你像矿工一样思考：光束如何前进、反弹和转向，颜色能告诉你什么，以及用更少光束找到宝石的诀窍。每节课最后都有一座小矿洞等你解开。',
            lesson: '第 {n} 课', next: '下一步', back: '上一步', all: '全部课程', exercise: '轮到你了', close: '关闭', done: '完成', next_lesson: '下一课',
            hint: '提示', hint_text: '看看发光的格子和数字。', right: '做得好！',
            tap_exit: '点按光束射出的数字。', tap_cell: '点按宝石所在的格子。',
            tap_place: '在下方选一颗宝石，再点按一个格子放置；↻ 可旋转。点按数字可查看光束在草图中的路径。',
            wrong_exit: '不是那里：再一格一格地跟着光束走一遍。', wrong_cell: '不是这一格：再看看光束经过的线。',
            wrong_place: '还没对：红框的光束和你的草图不一致。', missing: '先摆好所有宝石。', no_fit: '那里放不下。',
            rotate: '旋转', remove: '移除', check: '检查答案', cell: '第 {r} 行，第 {c} 列', port: '入口 {n}',
            L: {
                travel: ['光束如何前进', ['矿洞四周的数字就是入口。光束从一个数字射入，沿直线前进。从 2 射入的光束什么也没碰到，从另一侧的 17 射出，没有颜色：整列都是空的。', '光束只会对它经过的格子起反应。红色方块就在 10 号光束的路径旁边，但光束感觉不到它，从 21 射出。'], '从 22 射入的光束从哪里出来？点按那个数字。', '它从两个方块之间穿过，没有碰到它们，从 9 射出，没有颜色。'],
                back: ['原路弹回：平面', ['从 21 射入的光束直接回到 21，红色。它碰到了红宝石的一个平面：宝石就在这一行的某处，而且是光束遇到的第一个东西。', '从另一侧发射第二道光束，就能画出第二条线。从 5 射入的光束也是红色弹回：方块就在两条线交叉的地方。'], '两道光束都是蓝色弹回。点按蓝色方块所在的格子。', '8 那一行和 16 那一列只在一个格子相交。'],
                turn: ['转 90°：斜面', ['从 4 射入的光束从 9 射出：它转了 90°。它碰到了一个斜面，宝石就在 4 那一列与 9 那一行相交的地方。', '转向的方向说明斜面朝哪边倾斜。两道光束都向下：4 号在 \\ 这样的斜面上向右转，2 号在 / 这样的斜面上向左转。'], '从 3 射入的光束从 21 射出，蓝色。放置蓝色碎片：点按一个格子，再用 ↻ 旋转。', '3 那一列，21 那一行：光束向下走并向左转，所以斜面朝左上。'],
                colors: ['颜色：它碰到了哪些宝石', ['光束每在一颗宝石上反弹，就加上它的颜色，就像调颜料：红 + 黄 = 橙，黄 + 蓝 = 绿，红 + 蓝 = 紫，三种一起 = 棕，白色会让颜色变浅。从 2 射入的光束碰到了黄宝石和蓝宝石：射出时是绿色。', '光束可能带着两种颜色回到自己的数字。3 号光束在蓝色碎片上转向，在红色方块的平面上弹回，再沿原路返回：紫色。'], '从 2 射入的光束以橙色弹回。点按黄色方块所在的格子。', '橙色是红 + 黄：光束在红色碎片上转向后，沿着那一行前进，在黄色方块上弹回。14 号光束给出了所在的列。'],
                clearblack: ['透明宝石和黑宝石', ['透明宝石会像其他宝石一样反弹光束，但不添加颜色。从 4 射入的光束从 10 射出，没有颜色，却不是从对面出来的：它遇到了透明宝石。', '黑宝石会吞掉光束：它再也出不来（✕）。从 3 和 22 射入的光束都被吞掉了：两条线在黑宝石处相交。'], '放置透明碎片和黑色方块。', '从 2 射入的光束无色地转向 22：两条线相交处有一个透明斜面。20 和 14 被吞掉了：黑色方块就在两条线交叉的地方。'],
                faces: ['形状的平面和斜面', ['大多数宝石两种面都有。从 10 射入的光束原路弹回：它遇到了平面。从 17 射入的光束转向 21：它遇到了斜面。', '把这些面拼起来：一个形状只能有几种摆法，每道光束都能排除一些。只有一个斜格时，转向的方向还能告诉你形状其余部分在哪里。'], '放置黄色楔块。', '4 号光束在斜格上转向 9，22 号光束从方格上弹回：方格在斜面的左边。'],
                reverse: ['每道光束都是双向的', ['从 2 射入的光束从 5 射出，绿色。从 5 发射一道，它会沿同一路径反向走：从 2 射出，还是绿色。所以已经亮起的数字已经有了答案。', '每道光束都回答两个数字：永远不要从已经亮起的数字发射，这会浪费一道光束，又得不到新信息。从一条边的中间开始，瞄准还没有光束经过的线：光束越少，得分越好。'], '不看宝石：从 5 射入的光束会从哪里出来？点按那个数字。', '它沿 2 号光束的路径反向前进，从 2 射出，绿色。没必要发射它。'],
                empty: ['光束没碰到的地方', ['光束没碰到的地方也是线索。从 2 和 23 射入的光束无色穿过：它们的线上没有宝石。把它们划掉。', '弹回的光束在撞上宝石之前也经过了空格。从 4 射入的光束以蓝色弹回：4 和方块之间的格子都是空的。一格一格地划掉，并记住宝石绝不会伸出矿洞。'], '放置红色长条。', '2 和 4 那两列是空的，所以长条不能横跨 3 那一列：它在那里是竖着的。21 那一行是空的，20 那一行不是：长条占据最下面的两格。'],
                sketch: ['摆好形状并检查', ['对局中，边推理边把宝石摆到草图上。打开“检查我的草图”后，草图能解释的光束显示绿框，解释错的显示红框：这里蓝色碎片偏了一格。', '先摆你有把握的宝石，再把其他宝石围绕它们摆好。红框告诉你该再看哪道光束。所有边框都变绿、而且没有别的摆法也符合时，就提交答案。从中等难度起不再有边框：需要你自己对照光束。'], '摆好两颗宝石，让每道光束都显示绿框，然后检查。', '方块解释了 5 和 8，尖峰让 3 转向 20、4 转向 11：所有光束都一致。'],
            },
        },
        ru: {
            title: 'Обучение', intro: 'Девять коротких уроков, чтобы рассуждать как шахтёр: как луч идёт, отражается и поворачивает, что говорит его цвет и какие приёмы помогают найти самоцветы меньшим числом лучей. Каждый урок заканчивается маленькой шахтой, которую нужно разгадать.',
            lesson: 'Урок {n}', next: 'Далее', back: 'Назад', all: 'Все уроки', exercise: 'Твоя очередь', close: 'Закрыть', done: 'Готово', next_lesson: 'Следующий урок',
            hint: 'Подсказка', hint_text: 'Посмотри на подсвеченные клетки и числа.', right: 'Отлично!',
            tap_exit: 'Нажми на число, где выходит луч.', tap_cell: 'Нажми на клетку, где находится самоцвет.',
            tap_place: 'Выбери самоцвет внизу и нажми на клетку, чтобы поставить его; ↻ поворачивает. Нажми на число, чтобы увидеть путь луча через твой эскиз.',
            wrong_exit: 'Не там: проследи за лучом ещё раз, клетка за клеткой.', wrong_cell: 'Не эта клетка: посмотри ещё раз на линии лучей.',
            wrong_place: 'Пока нет: лучи с красной рамкой не согласны с твоим эскизом.', missing: 'Сначала расставь все самоцветы.', no_fit: 'Сюда не помещается.',
            rotate: 'Повернуть', remove: 'Убрать', check: 'Проверить ответ', cell: 'Строка {r}, столбец {c}', port: 'Вход {n}',
            L: {
                travel: ['Как идёт луч', ['Числа вокруг шахты — это входы. Луч входит у числа и идёт прямо. Луч из 2 ничего не встречает и выходит с другой стороны, в 17, без цвета: весь этот столбец пуст.', 'Луч реагирует только на клетки, через которые проходит. Красный куб стоит прямо рядом с путём луча из 10, но луч его не чувствует и выходит в 21.'], 'Где выйдет луч из 22? Нажми на число.', 'Он проскальзывает между двумя кубами, не касаясь их, и выходит в 9 без цвета.'],
                back: ['Прямо назад: плоская грань', ['Луч из 21 вернулся прямо в 21, красный. Он попал в плоскую грань красного самоцвета: самоцвет где-то в этой строке, и это первое, что встретил луч.', 'Второй луч с другой стороны даёт вторую линию. Луч из 5 тоже вернулся красным: куб стоит там, где две линии пересекаются.'], 'Оба луча вернулись синими. Нажми на клетку синего куба.', 'Строка 8 и столбец 16 пересекаются в одной-единственной клетке.'],
                turn: ['Поворот на 90°: скошенная грань', ['Луч из 4 вышел в 9: он повернул на 90°. Он попал в скошенную грань, и самоцвет стоит там, где столбец 4 встречается со строкой 9.', 'Направление поворота показывает, куда наклонена грань. Оба луча идут вниз: луч из 4 поворачивает направо на грани вида \\, луч из 2 — налево на грани вида /.'], 'Луч из 3 вышел в 21, синий. Поставь синий осколок: нажми на клетку, затем поверни его кнопкой ↻.', 'Столбец 3, строка 21: луч шёл вниз и повернул налево, значит, скошенная грань смотрит вверх и влево.'],
                colors: ['Цвета: каких самоцветов он коснулся', ['Каждый самоцвет, от которого отражается луч, добавляет свой цвет, как краска: красный + жёлтый = оранжевый, жёлтый + синий = зелёный, красный + синий = фиолетовый, все три = коричневый, а белый делает цвет бледнее. Луч из 2 коснулся жёлтого и синего самоцветов: он выходит зелёным.', 'Луч может вернуться к своему числу с двумя цветами. Луч из 3 повернул на синем осколке, отразился от плоской грани красного куба и вернулся тем же путём: фиолетовый.'], 'Луч из 2 вернулся оранжевым. Нажми на клетку жёлтого куба.', 'Оранжевый — это красный + жёлтый: повернув на красном осколке, луч прошёл по его строке и отразился от жёлтого куба. Луч из 14 даёт столбец.'],
                clearblack: ['Прозрачный и чёрный самоцветы', ['Прозрачный самоцвет отражает луч, как любой другой, но не добавляет цвета. Луч из 4 выходит в 10 без цвета, но не на противоположной стороне: он встретил прозрачный самоцвет.', 'Чёрный самоцвет поглощает луч: тот больше не выходит (✕). Лучи из 3 и 22 оба поглощены: их линии пересекаются на чёрном самоцвете.'], 'Поставь прозрачный осколок и чёрный куб.', 'Луч из 2 без цвета повернул к 22: там, где встречаются их линии, прозрачная скошенная грань. 20 и 14 поглощены: чёрный куб там, где пересекаются их линии.'],
                faces: ['Плоские и скошенные грани фигуры', ['У большинства самоцветов есть грани обоих видов. Луч из 10 вернулся прямо: он встретил плоскую грань. Луч из 17 повернул к 21: он встретил скошенную грань.', 'Сложи грани вместе: фигура может лежать лишь несколькими способами, и каждый луч часть из них исключает. Если скошенная клетка одна, направление поворота показывает и то, где остальная часть фигуры.'], 'Поставь жёлтый клин.', 'Луч из 4 повернул к 9 на скошенной клетке, а луч из 22 отразился от квадрата: квадрат слева от скоса.'],
                reverse: ['Каждый луч работает в обе стороны', ['Луч из 2 выходит в 5, зелёный. Пусти луч из 5, и он пройдёт тот же путь в обратную сторону: выйдет в 2, снова зелёный. Значит, у загоревшегося числа ответ уже есть.', 'Каждый луч отвечает за два числа: никогда не пускай луч из уже горящего числа — это стоит луча и не даёт ничего нового. Начинай с середины стороны и целься в линии, которые ещё не пересёк ни один луч: меньше лучей — лучше счёт.'], 'Не видя самоцветов: где выйдет луч из 5? Нажми на число.', 'Он проходит путь луча из 2 в обратную сторону и выходит в 2, зелёный. Пускать его не нужно.'],
                empty: ['Чего лучи не коснулись', ['То, чего луч не коснулся, — тоже подсказка. Лучи из 2 и 23 прошли без цвета: на их линиях нет самоцветов. Вычеркни их.', 'Отразившийся луч до удара тоже прошёл через пустые клетки. Луч из 4 вернулся синим: клетки между 4 и кубом пусты. Вычёркивай клетку за клеткой и помни, что самоцвет никогда не выступает за край шахты.'], 'Поставь красный стержень.', 'Столбцы 2 и 4 пусты, поэтому стержень не может лежать поперёк столбца 3: там он стоит вертикально. Строка 21 пуста, а строка 20 нет: стержень занимает две нижние клетки.'],
                sketch: ['Расставь фигуры и проверь', ['В игре расставляй самоцветы на эскизе по ходу дела. С функцией «Проверять мой эскиз» каждый луч, который эскиз объясняет, получает зелёную рамку, а каждый, где он ошибается, — красную: здесь синий осколок сдвинут на одну клетку.', 'Начни с самоцветов, в которых уверен, потом размести остальные вокруг них. Красная рамка подскажет, на какой луч посмотреть ещё раз. Когда все рамки зелёные и никакая другая раскладка не подходит, отправляй ответ. Начиная со среднего уровня рамок нет: лучи ты сверяешь самостоятельно.'], 'Поставь оба самоцвета так, чтобы у каждого луча была зелёная рамка, затем проверь.', 'Куб объясняет 5 и 8, пик поворачивает 3 к 20 и 4 к 11: все лучи согласны.'],
            },
        },
        ar: {
            title: 'تعلّم', intro: 'تسعة دروس قصيرة لتفكر كعامل منجم: كيف يسير الشعاع ويرتد وينعطف، وماذا يخبرك لونه، والحيل التي تجد بها الجواهر بأشعة أقل. ينتهي كل درس بمنجم صغير عليك حلّه.',
            lesson: 'الدرس {n}', next: 'التالي', back: 'السابق', all: 'كل الدروس', exercise: 'دورك', close: 'إغلاق', done: 'تم', next_lesson: 'الدرس التالي',
            hint: 'تلميح', hint_text: 'انظر إلى الخانات والأرقام المضيئة.', right: 'أحسنت!',
            tap_exit: 'انقر الرقم الذي يخرج منه الشعاع.', tap_cell: 'انقر الخانة التي فيها الجوهرة.',
            tap_place: 'اختر جوهرة في الأسفل وانقر خانة لوضعها؛ ↻ تدوّرها. انقر رقمًا لترى مساره في مسودتك.',
            wrong_exit: 'ليس هناك: تتبّع الشعاع مجددًا، خانة بخانة.', wrong_cell: 'ليست هذه الخانة: انظر مجددًا إلى خطوط الأشعة.',
            wrong_place: 'ليس بعد: الأشعة ذات الحافة الحمراء لا توافق مسودتك.', missing: 'ضع كل الجواهر أولًا.', no_fit: 'لا تتسع هناك.',
            rotate: 'تدوير', remove: 'إزالة', check: 'تحقق من إجابتي', cell: 'الصف {r}، العمود {c}', port: 'المدخل {n}',
            L: {
                travel: ['كيف يسير الشعاع', ['الأرقام حول المنجم هي المداخل. يدخل الشعاع من رقم ويسير مستقيمًا. الشعاع من 2 لا يصادف شيئًا ويخرج من الجهة الأخرى، عند 17، بلا لون: هذا العمود كله فارغ.', 'لا يتأثر الشعاع إلا بالخانات التي يمر بها. المكعب الأحمر بجوار مسار الشعاع من 10 تمامًا، لكن الشعاع لا يشعر به ويخرج عند 21.'], 'من أين يخرج الشعاع من 22؟ انقر الرقم.', 'ينساب بين المكعبين دون أن يلمسهما ويخرج عند 9، بلا لون.'],
                back: ['يعود مباشرة: جانب مستوٍ', ['الشعاع من 21 عاد مباشرة إلى 21، أحمر. اصطدم بجانب مستوٍ للجوهرة الحمراء: الجوهرة في مكان ما من هذا الصف، وهي أول ما صادفه الشعاع.', 'شعاع ثانٍ من جهة أخرى يرسم خطًا ثانيًا. الشعاع من 5 عاد أحمر أيضًا: المكعب حيث يتقاطع الخطان.'], 'عاد الشعاعان كلاهما أزرقين. انقر خانة المكعب الأزرق.', 'صف 8 وعمود 16 يتقاطعان في خانة واحدة فقط.'],
                turn: ['انعطاف 90°: جانب مائل', ['الشعاع من 4 خرج عند 9: انعطف 90°. اصطدم بجانب مائل، والجوهرة حيث يلتقي عمود 4 بصف 9.', 'اتجاه الانعطاف يبيّن إلى أي جهة يميل الجانب. الشعاعان كلاهما يتجهان إلى الأسفل: الشعاع من 4 ينعطف يمينًا على جانب مثل \\، والشعاع من 2 ينعطف يسارًا على جانب مثل /.'], 'الشعاع من 3 خرج عند 21، أزرق. ضع الشظية الزرقاء: انقر خانة، ثم دوّرها بـ ↻.', 'عمود 3، صف 21: كان الشعاع نازلًا وانعطف يسارًا، إذن الجانب المائل متجه إلى الأعلى واليسار.'],
                colors: ['الألوان: أي الجواهر لمسها', ['كل جوهرة يرتد عنها الشعاع تضيف لونها، مثل الطلاء: أحمر + أصفر = برتقالي، أصفر + أزرق = أخضر، أحمر + أزرق = بنفسجي، والثلاثة معًا = بني، والأبيض يجعله أفتح. الشعاع من 2 لمس الجوهرة الصفراء والزرقاء: يخرج أخضر.', 'قد يعود الشعاع إلى رقمه بلونين. الشعاع من 3 انعطف على الشظية الزرقاء، وارتد عن الجانب المستوي للمكعب الأحمر وعاد من الطريق نفسه: بنفسجي.'], 'عاد الشعاع من 2 برتقاليًا. انقر خانة المكعب الأصفر.', 'البرتقالي أحمر + أصفر: بعد الانعطاف على الشظية الحمراء سار الشعاع على صفها وارتد عن المكعب الأصفر. الشعاع من 14 يعطي العمود.'],
                clearblack: ['الجوهرة الشفافة والسوداء', ['الجوهرة الشفافة تعكس الشعاع كأي جوهرة أخرى، لكنها لا تضيف لونًا. الشعاع من 4 يخرج عند 10 بلا لون، لكن ليس من الجهة المقابلة: لقد صادف جوهرة شفافة.', 'الجوهرة السوداء تبتلع الشعاع: لا يخرج أبدًا (✕). الشعاعان من 3 و22 ابتُلعا كلاهما: خطاهما يتقاطعان على الجوهرة السوداء.'], 'ضع الشظية الشفافة والمكعب الأسود.', 'الشعاع من 2 انعطف نحو 22 بلا لون: جانب مائل شفاف حيث يلتقي خطاهما. 20 و14 ابتُلعا: المكعب الأسود حيث يتقاطع خطاهما.'],
                faces: ['الجوانب المستوية والمائلة للشكل', ['معظم الجواهر لها النوعان من الجوانب. الشعاع من 10 عاد مباشرة: صادف جانبًا مستويًا. الشعاع من 17 انعطف نحو 21: صادف جانبًا مائلًا.', 'اجمع الجوانب معًا: لا يمكن للشكل أن يستقر إلا بطرق قليلة، وكل شعاع يستبعد بعضها. مع خانة مائلة واحدة، يبيّن اتجاه الانعطاف أيضًا أين بقية الشكل.'], 'ضع الإسفين الأصفر.', 'الشعاع من 4 انعطف نحو 9 على الخانة المائلة، والشعاع من 22 عاد عن المربع: المربع على يسار الميل.'],
                reverse: ['كل شعاع يعمل في الاتجاهين', ['الشعاع من 2 يخرج عند 5، أخضر. أطلق واحدًا من 5 فيسلك المسار نفسه بالعكس: يخرج عند 2، أخضر مجددًا. إذن الرقم الذي أضاء لديه إجابته بالفعل.', 'كل شعاع يجيب عن رقمين: لا تطلق أبدًا شعاعًا من رقم مضاء بالفعل، فهو يكلّفك شعاعًا ولا يخبرك بجديد. ابدأ من منتصف جانب، وصوّب نحو الخطوط التي لم يعبرها أي شعاع بعد: أشعة أقل، نتيجة أفضل.'], 'دون رؤية الجواهر: من أين سيخرج الشعاع من 5؟ انقر الرقم.', 'يسلك مسار الشعاع من 2 بالعكس ويخرج عند 2، أخضر. لا داعي لإطلاقه.'],
                empty: ['ما لم تلمسه الأشعة', ['ما لا يلمسه الشعاع دليل أيضًا. الشعاعان من 2 و23 عبرا بلا لون: لا جوهرة على خطيهما. اشطبهما.', 'الشعاع الذي يرتد مرّ أيضًا بخانات فارغة قبل أن يصطدم. الشعاع من 4 عاد أزرق: الخانات بين 4 والمكعب فارغة. اشطب خانة بعد خانة، وتذكّر أن الجوهرة لا تبرز أبدًا خارج المنجم.'], 'ضع القضيب الأحمر.', 'عمودا 2 و4 فارغان، إذن لا يمكن للقضيب أن يمتد عرضيًا عبر عمود 3: هناك يقف عموديًا. صف 21 فارغ وصف 20 ليس فارغًا: القضيب يشغل الخانتين السفليتين.'],
                sketch: ['ضع الأشكال وتحقّق', ['في المباراة، ضع الجواهر على المسودة أولًا بأول. مع «تحقق من مسودتي»، كل شعاع تفسّره المسودة يأخذ حافة خضراء، وكل شعاع تخطئ فيه حافة حمراء: هنا الشظية الزرقاء منزاحة خانة واحدة.', 'ابدأ بالجواهر التي أنت متأكد منها، ثم رتّب الأخرى حولها. الحافة الحمراء تخبرك بأي شعاع تعيد النظر فيه. عندما تصبح كل الحواف خضراء ولا يناسب أي ترتيب آخر، أرسل إجابتك. من المتوسط فما فوق لا توجد حدود ملوّنة: تقارن الأشعة بنفسك.'], 'ضع الجوهرتين بحيث يأخذ كل شعاع حافة خضراء، ثم تحقّق.', 'المكعب يفسّر 5 و8، والقمة تجعل 3 ينعطف نحو 20 و4 نحو 11: كل الأشعة متوافقة.'],
            },
        },
    };
    const lang = () => (typeof currentLang !== 'undefined' && T[currentLang] ? currentLang : 'en');
    const tx = (k, v) => String(T[lang()][k]).replace(/\{(\w+)\}/g, (m, x) => (v && v[x] !== undefined ? v[x] : m));
    const L = id => T[lang()].L[id];

    function h(tag, attrs, ...kids) {
        const m = /^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i.exec(tag);
        const el = document.createElement(m[1] || 'div');
        m[2].replace(/([.#])([\w-]+)/g, (_, k, v) => (k === '.' ? el.classList.add(v) : (el.id = v)));
        if (attrs != null && (attrs instanceof Node || Array.isArray(attrs) || typeof attrs !== 'object')) {
            kids.unshift(attrs);
            attrs = null;
        }
        for (const [k, v] of Object.entries(attrs || {})) {
            if (v == null || v === false) continue;
            if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
        }
        for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
        return el;
    }

    const K = () => window.GameKit;
    const P = PrismMine;
    let page = null;

    // ------------------------------------------------------------------ the board: the same SVG and classes as the game's
    const NS = 'http://www.w3.org/2000/svg';
    const VIEW = SIZE * 10 + 20;
    const cellX = c => 10 + c * 10;
    const cellY = r => 10 + r * 10;
    const s = (tag, attrs) => {
        const el = document.createElementNS(NS, tag);
        for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
        return el;
    };

    function portCenter(p) {
        const side = Math.floor(p / SIZE), k = p % SIZE, far = VIEW - 5;
        if (side === 0) return [15 + 10 * k, 5];
        if (side === 1) return [far, 15 + 10 * k];
        if (side === 2) return [15 + 10 * (SIZE - 1 - k), far];
        return [5, 15 + 10 * (SIZE - 1 - k)];
    }

    const polyPoints = (type, x0, y0, unit) => CELL_POLY[type].split(' ').map(pt => {
        const [x, y] = pt.split(',').map(Number);
        return `${x0 + x * unit},${y0 + y * unit}`;
    }).join(' ');

    function gemEl(gem, cls) {
        const el = s('g', {class: `gem gem-${gem.color} ${cls || ''}`});
        (P.gemCells(gem, SIZE) || []).forEach(({r, c, t}) => el.appendChild(s('polygon', {points: polyPoints(t, cellX(c), cellY(r), 10), fill: GEM_FILL[gem.color]})));
        return el;
    }

    /** What a beam does in a layout: {p, exit, colors, path}. */
    function shoot(gems, p) {
        const map = P.buildMap(gems, SIZE);
        const res = P.trace(map, gems, p);
        return {p, exit: res.exit, colors: res.colors, path: res.path};
    }

    function pathEl(beam) {
        const pts = [portCenter(beam.p)];
        beam.path.forEach(([r, c]) => pts.push([cellX(c) + 5, cellY(r) + 5]));
        if (beam.exit !== null) pts.push(portCenter(beam.exit));
        return s('polyline', {points: pts.map(q => q.join(',')).join(' '), class: 'beam-path', stroke: beam.exit === null ? '#7A6F66' : MIX[beam.colors]});
    }

    /**
     * The mine. v: {gems: [{gem, cls}], probes: [{p, exit, colors, ok}], paths: [beam], hl: [[r, c]], hp: [port],
     * ask: port, onCell(r, c), onPort(p)}. The numbers can be tapped when onPort is given, the cells when onCell is.
     */
    function board(v) {
        const el = s('svg', {class: 'mine-board lrn-board' + (v.onCell ? ' lrn-cells' : ''), viewBox: `0 0 ${VIEW} ${VIEW}`, role: 'img'});
        el.appendChild(s('rect', {x: 9.5, y: 9.5, width: SIZE * 10 + 1, height: SIZE * 10 + 1, rx: 2.5, class: 'mine-floor'}));
        const marks = new Set((v.hl || []).map(([r, c]) => r + ',' + c));
        for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
            const cell = s('rect', {x: cellX(c) + 0.3, y: cellY(r) + 0.3, width: 9.4, height: 9.4, rx: 1.2, class: 'cell' + (marks.has(r + ',' + c) ? ' lrn-hl' : '')});
            if (v.onCell) {
                cell.setAttribute('tabindex', '0');
                cell.setAttribute('role', 'button');
                cell.setAttribute('aria-label', tx('cell', {r: r + 1, c: c + 1}));
                cell.addEventListener('click', () => v.onCell(r, c));
                cell.addEventListener('keydown', e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        v.onCell(r, c);
                    }
                });
            }
            el.appendChild(cell);
        }
        (v.gems || []).forEach(x => el.appendChild(gemEl(x.gem, x.cls)));
        const layer = s('g', {class: 'path-layer'});
        (v.paths || []).forEach(b => layer.appendChild(pathEl(b)));
        el.appendChild(layer);

        // The numbers: a used one shows the colour that came out, as in the game
        const used = new Map();
        (v.probes || []).forEach(pr => {
            used.set(pr.p, pr);
            if (pr.exit !== null && pr.exit !== pr.p) used.set(pr.exit, pr);
        });
        const lit = new Set(v.hp || []);
        for (let p = 0; p < SIZE * 4; p++) {
            const [x, y] = portCenter(p);
            const pr = used.get(p);
            const cls = ['port'];
            if (pr) {
                cls.push('used', pr.exit === null ? 'absorbed' : LIGHT_MIX.has(pr.colors) ? 'light' : 'dark');
                if (pr.exit === pr.p) cls.push('returned');
                if (pr.ok === true) cls.push('ok');
                if (pr.ok === false) cls.push('bad');
            } else if (v.onPort && v.freePorts) cls.push('free');
            if (lit.has(p)) cls.push('lrn-hp');
            if (v.ask === p) cls.push('lrn-ask');
            const port = s('g', {class: cls.join(' '), 'data-p': p});
            const tile = s('rect', {x: x - 4.2, y: y - 4.2, width: 8.4, height: 8.4, rx: 2, class: 'port-tile'});
            if (pr) tile.style.fill = pr.exit === null ? '#0D0B0A' : MIX[pr.colors];
            port.appendChild(tile);
            const num = s('text', {x, y: y + 1.35, class: 'port-num'});
            num.textContent = pr && pr.exit === null ? '✕' : String(p + 1);
            port.appendChild(num);
            if (v.onPort) {
                port.setAttribute('tabindex', '0');
                port.setAttribute('role', 'button');
                port.setAttribute('aria-label', tx('port', {n: p + 1}));
                port.addEventListener('click', () => v.onPort(p));
                port.addEventListener('keydown', e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        v.onPort(p);
                    }
                });
            }
            el.appendChild(port);
        }
        return el;
    }

    /** The answers of the beams sent in a step or an exercise, from the real gems. */
    const probesOf = (mine, ports) => (ports || []).map(p => shoot(mine, p));

    /** A step: the mine as the lesson explains it. */
    function stepBoard(st) {
        const probes = probesOf(st.mine, st.fire);
        let gems = [];
        if (st.sketch) {
            gems = st.sketch.map(gem => ({gem, cls: ''}));
            probes.forEach(pr => {
                const b = shoot(st.sketch, pr.p);
                pr.ok = b.exit === pr.exit && b.colors === pr.colors;
            });
        } else if (st.show) gems = st.mine.map(gem => ({gem, cls: ''}));
        return board({gems, probes, paths: (st.path || []).map(p => shoot(st.mine, p)), hl: st.hl, hp: st.hp});
    }

    /** A small picture of a gem in the tray, turned as it will be placed. */
    function iconEl(shape, color, rot) {
        const cells = P.orientation(shape, rot);
        const hh = Math.max(...cells.map(c => c[0])) + 1, ww = Math.max(...cells.map(c => c[1])) + 1;
        const el = s('svg', {class: `shape-icon gem-${color}`, viewBox: `-1 -1 ${ww * 10 + 2} ${hh * 10 + 2}`, width: 34, height: 34, 'aria-hidden': 'true'});
        cells.forEach(([r, c, t]) => el.appendChild(s('polygon', {points: polyPoints(t, c * 10, r * 10, 10), fill: GEM_FILL[color]})));
        return el;
    }

    // ------------------------------------------------------------------ pages
    function list() {
        page.at = null;
        const done = K() ? K().view().lessons : [];
        page.title.textContent = tx('title');
        page.body.replaceChildren(h('p.lrn-intro', tx('intro')), h('ol.lrn-list', LESSONS.map((x, k) => h('li', h('button.lrn-item' + (done.includes(k + 1) ? '.done' : ''), {type: 'button', onclick: () => lesson(k)},
            h('span.lrn-n', done.includes(k + 1) ? '✓' : String(k + 1)), h('span', h('strong', L(x.id)[0]), h('small', tx('lesson', {n: k + 1}))))))));
        page.body.scrollTop = 0;
    }

    function lesson(k, step) {
        step = step || 0;
        page.at = k;
        const x = LESSONS[k], [title, steps, task, why] = L(x.id);
        page.title.textContent = title;
        page.body.scrollTop = 0;
        const dots = h('div.lrn-dots', [0, 1, 2].map(j => h('i' + (j === step ? '.on' : j < step ? '.past' : ''))));
        const nav = h('div.lrn-nav', h('button.btn.btn-ghost', {type: 'button', onclick: () => (step ? lesson(k, step - 1) : list())}, step ? tx('back') : tx('all')),
            step < 2 ? h('button.btn.btn-primary', {type: 'button', onclick: () => lesson(k, step + 1)}, step === 1 ? tx('exercise') : tx('next')) : null);
        if (step < 2) {
            page.body.replaceChildren(dots, h('p.lrn-text', steps[step]), h('div.lrn-stage', stepBoard(x.steps[step])), nav);
            return;
        }
        exercise(k, x, task, why, dots, nav);
    }

    /** The exercise of lesson k: the player answers on the board. */
    function exercise(k, x, task, why, dots, nav) {
        const ex = x.ex;
        const hidden = ex.hidden || [];
        const known = ex.mine.filter((_, i) => !hidden.includes(i));
        const probes = probesOf(ex.mine, ex.fire);
        const live = {done: false, hint: null, path: null, placed: hidden.map(() => null), rots: hidden.map(() => 0), active: hidden.length ? 0 : null};
        const feedback = h('p.lrn-feedback', {role: 'status'}, tx('tap_' + ex.kind));
        const holder = h('div.lrn-stage');
        const tray = h('ul.tray.lrn-tray');
        const say = (key, cls, extra) => {
            feedback.textContent = (key ? tx(key) : '') + (extra ? (key ? ' ' : '') + extra : '');
            feedback.className = 'lrn-feedback' + (cls ? ' ' + cls : '');
        };

        // The sketch: the known gems and the ones placed so far
        const sketchGems = () => known.concat(hidden.map((i, j) => live.placed[j] && {...ex.mine[i], ...live.placed[j]}).filter(Boolean));
        const fits = (j, spot) => !!P.buildMap(known.concat(hidden.map((i, m) => (m === j ? {...ex.mine[i], ...spot} : live.placed[m] && {...ex.mine[i], ...live.placed[m]})).filter(Boolean)), SIZE);
        const allPlaced = () => live.placed.every(Boolean);
        const sketchAgrees = () => probes.every(pr => {
            const b = shoot(sketchGems(), pr.p);
            return b.exit === pr.exit && b.colors === pr.colors;
        });

        function draw() {
            const v = {probes: probes.map(pr => ({...pr})), hl: live.hint && live.hint.hl, hp: live.hint && live.hint.hp};
            if (ex.kind === 'place') {
                const gems = sketchGems();
                v.gems = known.map(gem => ({gem, cls: 'locked'})).concat(hidden.map((i, j) => live.placed[j] && {gem: {...ex.mine[i], ...live.placed[j]}, cls: j === live.active && !live.done ? 'active' : ''}).filter(Boolean));
                // Check my sketch: the beams the sketch already explains get a green border, the others a red one
                if (live.placed.some(Boolean)) v.probes.forEach(pr => {
                    const b = shoot(gems, pr.p);
                    pr.ok = b.exit === pr.exit && b.colors === pr.colors;
                });
                if (live.path !== null) v.paths = [shoot(gems, live.path)];
                if (!live.done) {
                    v.onCell = onCell;
                    v.onPort = p => {
                        live.path = live.path === p ? null : p;
                        draw();
                    };
                }
            } else {
                const showAll = live.done || ex.show;
                v.gems = (showAll ? ex.mine.filter((_, i) => live.done || !hidden.includes(i)) : []).map(gem => ({gem, cls: hidden.includes(ex.mine.indexOf(gem)) ? 'real' : ''}));
                if (ex.kind === 'exit') {
                    v.ask = ex.ask;
                    if (live.done) {
                        const b = shoot(ex.mine, ex.ask);
                        v.probes.push(b);
                        v.paths = [b];
                    } else {
                        v.onPort = onPort;
                        v.freePorts = true;
                    }
                } else if (live.done) {
                    v.paths = probes.map(pr => shoot(ex.mine, pr.p));
                } else v.onCell = onCell;
            }
            holder.replaceChildren(board(v));
            if (ex.kind === 'place') drawTray();
        }

        function drawTray() {
            tray.replaceChildren(...hidden.map((i, j) => {
                const gem = ex.mine[i];
                const name = typeof t === 'function' ? t('gem_' + gem.shape) + ' · ' + t('color_' + gem.color) : gem.shape;
                const cls = 'button.tray-gem' + (live.placed[j] ? '.placed' : '') + (live.active === j ? '.selected' : '');
                return h('li', h(cls, {type: 'button', title: name, 'aria-label': name, 'aria-pressed': live.active === j ? 'true' : 'false', disabled: live.done, onclick: () => {
                    live.active = j;
                    draw();
                }}, iconEl(gem.shape, gem.color, live.placed[j] ? live.placed[j].rot : live.rots[j])));
            }));
            tools.rotate.disabled = live.done || live.active === null;
            tools.remove.disabled = live.done || live.active === null || !live.placed[live.active];
            tools.check.disabled = live.done;
        }

        function win() {
            live.done = true;
            live.hint = null;
            live.path = null;
            draw();
            say('right', 'ok', why);
            if (K()) K().lessonDone(k + 1);
            nav.replaceChildren(h('button.btn.btn-ghost', {type: 'button', onclick: list}, tx('all')),
                k < LESSONS.length - 1 ? h('button.btn.btn-primary', {type: 'button', onclick: () => lesson(k + 1)}, tx('next_lesson')) : h('button.btn.btn-primary', {type: 'button', onclick: close}, tx('done')));
        }

        function wrong(key) {
            live.hint = ex.hint;
            say(key, 'bad');
            draw();
        }

        function onPort(p) {
            if (live.done) return;
            if (p === shoot(ex.mine, ex.ask).exit) win(); else wrong('wrong_exit');
        }

        // A gem centred on the tapped cell (as the game does), kept inside the mine
        function spotFor(j, r, c, rot) {
            const cells = P.orientation(ex.mine[hidden[j]].shape, rot);
            const hh = Math.max(...cells.map(q => q[0])) + 1, ww = Math.max(...cells.map(q => q[1])) + 1;
            return {r: Math.max(0, Math.min(r - Math.floor((hh - 1) / 2), SIZE - hh)), c: Math.max(0, Math.min(c - Math.floor((ww - 1) / 2), SIZE - ww)), rot};
        }

        function onCell(r, c) {
            if (live.done) return;
            if (ex.kind === 'cell') {
                const target = ex.mine[hidden[0]];
                if (P.gemCells(target, SIZE).some(q => q.r === r && q.c === c)) win(); else wrong('wrong_cell');
                return;
            }
            // place: tapping a placed gem picks it, tapping elsewhere moves the picked gem there
            const at = live.placed.findIndex((pl, j) => pl && P.gemCells({...ex.mine[hidden[j]], ...pl}, SIZE).some(q => q.r === r && q.c === c));
            if (at >= 0 && at !== live.active) {
                live.active = at;
                return draw();
            }
            if (live.active === null) return say('tap_place');
            const j = live.active;
            const spot = spotFor(j, r, c, live.placed[j] ? live.placed[j].rot : live.rots[j]);
            if (!fits(j, spot)) return say('no_fit', 'bad');
            live.placed[j] = spot;
            live.path = null;
            say('tap_place');
            draw();
        }

        const tools = {
            rotate: h('button.btn.btn-secondary', {type: 'button', 'aria-label': tx('rotate'), onclick: () => {
                const j = live.active;
                if (j === null || live.done) return;
                const n = P.ORIENTATIONS[ex.mine[hidden[j]].shape].length;
                const pl = live.placed[j];
                if (!pl) {
                    live.rots[j] = (live.rots[j] + 1) % n;
                    return draw();
                }
                // Turned in place; if it does not fit, the next turns are tried
                for (let step = 1; step < n; step++) {
                    const spot = {r: pl.r, c: pl.c, rot: (pl.rot + step) % n};
                    const cells = P.orientation(ex.mine[hidden[j]].shape, spot.rot);
                    spot.r = Math.min(spot.r, SIZE - (Math.max(...cells.map(q => q[0])) + 1));
                    spot.c = Math.min(spot.c, SIZE - (Math.max(...cells.map(q => q[1])) + 1));
                    if (fits(j, spot)) {
                        live.placed[j] = spot;
                        live.rots[j] = spot.rot;
                        return draw();
                    }
                }
                say('no_fit', 'bad');
            }}, '↻ ', tx('rotate')),
            remove: h('button.btn.btn-ghost', {type: 'button', onclick: () => {
                if (live.active === null || live.done) return;
                live.placed[live.active] = null;
                draw();
            }}, tx('remove')),
            check: h('button.btn.btn-primary', {type: 'button', onclick: () => {
                if (live.done) return;
                if (!allPlaced()) return say('missing', 'bad');
                if (sketchAgrees()) win(); else wrong('wrong_place');
            }}, tx('check')),
        };

        const hintBtn = h('button.btn.btn-ghost.lrn-hint', {
            type: 'button', onclick: () => {
                if (live.done) return;
                live.hint = ex.hint;
                say('hint_text');
                draw();
            }
        }, tx('hint'));
        const parts = [dots, h('p.lrn-text.lrn-task', task), holder, feedback];
        if (ex.kind === 'place') parts.push(tray, h('div.lrn-tools.lrn-place', tools.rotate, tools.remove, tools.check));
        parts.push(h('div.lrn-tools', hintBtn), nav);
        page.body.replaceChildren(...parts);
        draw();
    }

    function close() {
        if (!page) return;
        page.el.remove();
        document.removeEventListener('keydown', page.key, true);
        page = null;
    }

    function open() {
        close();
        const title = h('h2.lrn-title');
        const body = h('div.lrn-body');
        const el = h('div.lrn', {role: 'dialog', 'aria-modal': 'true'},
            h('header.lrn-bar', h('button.btn.btn-ghost.lrn-back', {type: 'button', 'aria-label': tx('close'), title: tx('close'), onclick: () => (document.documentElement.dataset.installed ? back() : close())}, '‹'), title), body);
        const key = e => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                close();
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') e.stopPropagation(); // not for the example game underneath
        };
        document.addEventListener('keydown', key, true);
        document.body.append(el);
        page = {el, body, title, key};
        list();
    }

    /** The back gesture of the installed game: from a lesson to the list, from the list to the home. */
    const back = () => (page && page.at !== null ? list() : close());

    return {open, close, back, isOpen: () => !!page, LESSONS, SIZE};
})();
