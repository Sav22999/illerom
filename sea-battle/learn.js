/*
 * Sea Battle — Learn: ten short lessons that teach how to reason, from placing the fleet to what every hit, miss and
 * sunk ship tells you, the checkerboard, the hunt for the big ships and counting where a ship is most likely. Each
 * lesson explains on a real sea (the full 10 × 10 or a small one) and ends with a cell to find. Every accepted answer
 * is exactly what the rules allow: worked out by enumerating the fleets that fit the shots shown (the check is outside
 * the page, with engine.js). A lesson finished for the first time is worth experience and coins (GameKit).
 */
const SeaLearn = (() => {
    'use strict';

    const F = [5, 4, 3, 3, 2];

    /**
     * A sea: size [rows, cols]; miss, hit: cells ('A1 B2'); sunk, own, ghost: ships ('C3:E3'); ring: false hides the
     * water around the sunk ships (marked by default, as the game does); tone: tint the cells where (row + col) % tone
     * is 0 (the checkerboard); nums: write in each cell in how many ways a ship of that length can cover it; hl: cells
     * to look at. The exercise adds: ask (what the cells to find are), accept (exactly those cells), hint, left and gone
     * (the ships afloat and sunk, as lengths), len (for 'fits': the ship that has to fit), foe (the shots are the
     * opponent's on your own fleet), fleet: false (no fleet strip under the grid).
     *   water:    the cells certainly empty      possible: the cells that can still hold a ship
     *   certain:  the cells certainly a ship     best:     the cells covered by the most fleets that fit
     *   fits:     the cells a ship of length len can still cover
     */
    const LESSONS = [
        {
            id: 'place',
            steps: [
                {size: [6, 6], own: ['C3:E3'], hl: 'B2 C2 D2 E2 F2 B3 F3 B4 C4 D4 E4 F4'},
                {size: [10, 10], own: ['B3:B7', 'E9:H9', 'D2:F2', 'I3:I5', 'E5:F5']},
            ],
            ex: {size: [6, 6], own: ['B2:E2', 'C4:C6', 'E4:E6'], ask: 'fits', len: 2, left: [2], fleet: false, accept: 'A4 A5 A6', hint: 'A3 A4 F3 F4'},
        },
        {
            id: 'hit',
            steps: [
                {size: [10, 10], hit: 'E5', hl: 'D4 F4 D6 F6'},
                {size: [10, 10], hit: 'E5', hl: 'E4 D5 F5 E6'},
            ],
            ex: {size: [10, 10], hit: 'F6 B9', miss: 'G6 E3 H8 C2', left: F, ask: 'water', accept: 'E5 G5 E7 G7 A8 C8 A10 C10', hint: 'E5 F5 E6'},
        },
        {
            id: 'direction',
            steps: [
                {size: [10, 10], hit: 'E5 F5', hl: 'D5 G5'},
                {size: [10, 10], hit: 'E5 F5', miss: 'D5', hl: 'G5'},
            ],
            ex: {size: [10, 10], hit: 'B9 B10', miss: 'E4 H7 C6', left: F, ask: 'certain', accept: 'B8', hint: 'A8 B8 C8'},
        },
        {
            id: 'sunk',
            steps: [
                {size: [6, 6], sunk: ['C2:C5'], ring: false, hl: 'B1 C1 D1 B2 D2 B3 D3 B4 D4 B5 D5 B6 C6 D6'},
                {size: [6, 6], sunk: ['C2:C5']},
            ],
            ex: {size: [6, 6], sunk: ['C2:C5'], ring: false, miss: 'A2 A4 E5 F1 F2 F5', left: [3], gone: [4], ask: 'possible', accept: 'E1 E2 E3 E4', hint: 'D1 E1 F3 F4'},
        },
        {
            id: 'parity',
            steps: [
                {size: [10, 10], tone: 2, ghost: ['D4:E4'], hl: 'D4'},
                {size: [10, 10], tone: 3, ghost: ['F6:F8'], hl: 'F8'},
            ],
            ex: {
                size: [6, 6], tone: 2, miss: 'A1 C1 E1 B2 D2 F2 A3 C3 E3 B4 F4 A5 C5 E5 B6 D6 F6', left: [2], ask: 'certain', accept: 'D4', hint: 'C4 D4 D5',
            },
        },
        {
            id: 'carrier',
            steps: [
                {size: [10, 10], ghost: ['C5:G5'], hl: 'C5 D5 E5 F5 G5'},
                {size: [10, 10], miss: 'A1 E1 I1 D2 H2 C3 G3 B4 F4 J4 A5 E5 I5 D6 H6 C7 G7 B8 F8 J8 A9 E9 I9 D10 H10'},
            ],
            ex: {
                size: [10, 10], sunk: ['B10:E10', 'I1:I3'], miss: 'A1 E1 D2 H2 C3 G3 B4 F4 J4 A5 E5 I5 D6 H6 C7 J7 B8 F8 G8 J8 A9 E9 I9 H10',
                left: [5, 3, 2], gone: [4, 3], ask: 'fits', len: 5, accept: 'D7 E7 F7 G7 H7 I7', hint: 'D7 D8 E8',
            },
        },
        {
            id: 'gaps',
            steps: [
                {size: [10, 10], sunk: ['B2:C2'], miss: 'G2 E4 H5 C7 F8 I9'},
                {size: [10, 10], sunk: ['B2:C2'], miss: 'G2 E4 D6 G6 C7 F8 I9', hl: 'E6 F6'},
            ],
            ex: {
                size: [10, 10], sunk: ['A10:E10', 'F3:I3', 'G10:H10'], miss: 'C1 D1 F1 I1 J1 D4 B5 G5 H5 I5 B6 E6 F6 G6 H6 J6 A7 B7 C7 I7 A8 F8 G8 I8',
                left: [3, 3], gone: [5, 4, 2], ask: 'water', accept: 'E1 G1 H1 J5 I6 H8', hint: 'F1 G1 H1',
            },
        },
        {
            id: 'centre',
            steps: [
                {size: [5, 5], nums: 3, hl: 'A1 C3'},
                {size: [5, 5], miss: 'C3', nums: 3, hl: 'B2 D2 B4 D4'},
            ],
            ex: {size: [5, 5], miss: 'B2 C4', left: [3], ask: 'best', accept: 'D3', hint: 'C3 D3 D4'},
        },
        {
            id: 'bonus',
            steps: [
                {size: [6, 6], hit: 'C3', hl: 'C2 B3 D3 C4'},
                {size: [6, 6], hit: 'B2', hl: 'C2 B3'},
            ],
            ex: {size: [6, 6], hit: 'C2', miss: 'C1 E2 E3 A4 D4', left: [3, 2], ask: 'best', accept: 'B2', hint: 'B2 D2 C3'},
        },
        {
            id: 'reading',
            steps: [
                {size: [10, 10], own: ['C9:G9', 'G2:G5', 'C3:C5', 'I7:I9', 'A1:B1'], hit: 'A1 C3 G3', miss: 'C1 E1 G1 I1 B2 D2 F2 H2 J2 A3 E3 I3 B4 D4 F4 H4 J4'},
                {size: [10, 10], own: ['C9:G9', 'G2:G5', 'C3:C5', 'I7:I9', 'A1:B1'], hl: 'A1 B1'},
            ],
            ex: {
                size: [10, 10], own: ['C9:G9', 'G2:G5', 'C3:C5', 'I7:I9', 'A1:B1'], foe: true, hit: 'A1 G5', miss: 'A2 D4 H5 F8 E7 I2 B7',
                left: F, ask: 'certain', accept: 'B1', hint: 'B1 G4 F5',
            },
        },
    ];

    // ------------------------------------------------------------------ texts: [title, [step, step], task, why it works]
    const T = {
        en: {
            title: 'Learn', intro: 'Ten short lessons to think like a captain: where to hide your fleet, what every hit, miss and sunk ship tells you, and the tricks that find the enemy with fewer shots. Each one ends with a cell to find.',
            lesson: 'Lesson {n}', next: 'Next', back: 'Back', all: 'All lessons', exercise: 'Your turn', close: 'Close', done: 'Done', next_lesson: 'Next lesson',
            hint: 'Hint', hint_text: 'The answer is among the highlighted cells.', right: 'Well done!', tap: 'Tap a cell of the grid.', afloat: 'Afloat', sunk: 'Sunk',
            wrong: {
                water: 'Not this one: a ship could still lie there.', possible: 'Not this one: no ship can lie there.',
                certain: 'Not sure: with what is known, the ships could all fit without this cell.', best: 'Not this one: other cells are covered by more placements.', fits: 'Not this one: the ship does not fit there.',
            },
            L: {
                place: ['Placing your fleet', ['Ships never touch, not even at the corners: every ship has a ring of water around it that no other ship can use.', 'So spread your fleet out, mix ships across and down, and avoid patterns: all on the edges, all in one corner or all side by side are the first things a good opponent tries.'], 'Where can the destroyer (2 cells) still go? Tap one of its cells.', 'Only column A, from row 4 down, has two free cells that touch no ship: the cells diagonal to a ship are taken too.'],
                hit: ['After a hit', ['A hit! But where is the rest of the ship? Ships are straight and never touch, so the four cells diagonal to a hit are always water.', 'The ship goes on in one of the four cells next to the hit: up, down, left or right. Fire there, never at the diagonals.'], 'Tap a cell that is certainly water.', 'A cell diagonal to a hit can never hold a ship: cross it out and save the shot.'],
                direction: ['Finding the direction', ['Two hits side by side give you the direction: the ship lies along that line, so keep firing at its two ends.', 'When one end is water, or the edge of the grid, go the other way: while the ship is not sunk, it goes on.'], 'Two hits on the bottom edge, and the ship is not sunk. Tap the cell where it certainly goes on.', 'Two touching hits belong to the same ship; it is not sunk, so it is longer, and below it there is only the edge.'],
                sunk: ['Sunk: cross out the ring', ['When a ship sinks you see all of it, and you learn one more thing: the ring of cells around it is water, because ships never touch.', 'Cross those cells out (the game can do it for you, an option in Settings), then look at what is left: only a few places are still big enough.'], 'The battleship is sunk; only the submarine (3 cells) is left. Tap a cell where it can still be.', 'Around the battleship everything is water, and the misses cut the rest: only column E still has 3 free cells in a row.'],
                parity: ['The checkerboard', ['The destroyer covers two cells side by side: always one coloured and one plain, like on a chessboard. Fire only at the coloured cells and you cannot miss it, with half the shots.', 'Once the destroyer is sunk, the smallest ship left has 3 cells: one cell every three diagonals is enough to find every ship.'], 'Only the destroyer is left, and every coloured cell but one is water. Tap the cell where the destroyer certainly is.', 'Every place for the destroyer has a coloured cell, and only one coloured cell is left: the destroyer lies on it.'],
                carrier: ['Hunt the big ones', ['Big ships need room: the carrier only fits where 5 free cells are in a row, across or down. Short gaps can only hide small ships.', 'Shots four cells apart along the diagonals leave no gap of 4: the carrier and the battleship can only hide where the pattern has a hole.'], 'The battleship and the cruiser are sunk. Tap a cell where the carrier can still be.', 'Row 7 is the only line left with 5 free cells in a row: the carrier is there.'],
                gaps: ['Count what is left', ['Keep track of the ships still afloat: once the destroyer is sunk, the smallest ship left has 3 cells.', 'Then a gap shorter than 3 cells, both across and down, is water: do not waste shots on it. Check both directions: a short gap across can be part of a long one down.'], 'Only the cruiser and the submarine are left. Tap a cell that is certainly water.', 'That cell is in a gap of one or two cells, across and down: no ship of 3 fits there.'],
                centre: ['Centre or edge?', ['Count in how many ways a ship can lie over a cell. On this 5 × 5 sea the cruiser (3 cells) can cover a corner in 2 ways and the centre in 6: the centre is three times as likely.', 'Every miss changes the count: with water in the centre, the best cells move to its diagonals. When hunting, fire where the most placements meet.'], 'Only the cruiser (3 cells) is hidden here. Tap the cell where it is most likely to be.', 'Count the placements: this cell is covered by 5 of them, more than any other.'],
                bonus: ['Hit, shoot again', ['With the option “hit, shoot again” every hit is worth another shot. So after a hit keep firing around it: those shots hit far more often than hunting ones, and each hit earns the next.', 'Of the cells next to a hit, pick the side with more room: the ship more likely goes on where it has space to lie, away from misses and edges.'], 'The cruiser and the destroyer are left, and you have just hit a ship. Tap the shot most likely to hit again.', 'This cell holds a ship in more than half of the possible fleets: more than twice as often as any cell that is not next to the hit.'],
                reading: ['Read the opponent’s shots', ['Your grid shows every shot of your opponent: the pattern tells you how they hunt (a checkerboard, the centre first, at random) and which of your ships are in danger.', 'Think like them: an edge or a miss next to a hit tells them where your ship goes on. In the next game, hide your ships where they look last.'], 'Think like your opponent: tap the cell of your fleet they can already be sure is a ship.', 'They hit A1 and missed A2: the ship can only go on to the right, so B1 is certain. A ship in a corner is found fast.'],
            },
        },
        it: {
            title: 'Apprendimento', intro: 'Dieci lezioni brevi per ragionare da capitano: dove nascondere la flotta, cosa ti dicono ogni colpo a segno, ogni acqua e ogni nave affondata, e i trucchi per trovare il nemico con meno colpi. Ognuna finisce con una casella da trovare.',
            lesson: 'Lezione {n}', next: 'Avanti', back: 'Indietro', all: 'Tutte le lezioni', exercise: 'Tocca a te', close: 'Chiudi', done: 'Fatto', next_lesson: 'Lezione successiva',
            hint: 'Aiuto', hint_text: 'La risposta è tra le caselle evidenziate.', right: 'Ottimo!', tap: 'Tocca una casella della griglia.', afloat: 'A galla', sunk: 'Affondate',
            wrong: {
                water: 'Non questa: lì potrebbe ancora esserci una nave.', possible: 'Non questa: lì non può esserci nessuna nave.',
                certain: 'Non è sicuro: con quello che si sa, le navi potrebbero stare tutte senza questa casella.', best: 'Non questa: altre caselle sono coperte da più posizioni.', fits: 'Non questa: lì la nave non ci sta.',
            },
            L: {
                place: ['Schierare la flotta', ['Le navi non si toccano mai, nemmeno negli angoli: attorno a ogni nave c’è un anello d’acqua che nessun’altra nave può usare.', 'Quindi sparpaglia la flotta, alterna navi orizzontali e verticali ed evita gli schemi: tutte sui bordi, tutte in un angolo o tutte affiancate sono le prime cose che un buon avversario prova.'], 'Dove può ancora andare il cacciatorpediniere (2 caselle)? Tocca una delle sue caselle.', 'Solo la colonna A, dalla riga 4 in giù, ha due caselle libere che non toccano nessuna nave: anche le caselle in diagonale a una nave sono occupate.'],
                hit: ['Dopo un colpo a segno', ['Colpito! Ma dov’è il resto della nave? Le navi sono dritte e non si toccano mai, quindi le quattro caselle in diagonale a un colpo sono sempre acqua.', 'La nave continua in una delle quattro caselle accanto al colpo: sopra, sotto, a sinistra o a destra. Spara lì, mai in diagonale.'], 'Tocca una casella che è sicuramente acqua.', 'Una casella in diagonale a un colpo a segno non può mai contenere una nave: cancellala e risparmia il colpo.'],
                direction: ['Trovare la direzione', ['Due colpi affiancati ti danno la direzione: la nave sta su quella linea, quindi continua a sparare alle sue due estremità.', 'Quando un’estremità è acqua, o il bordo della griglia, vai dall’altra parte: finché la nave non è affondata, continua.'], 'Due colpi sul bordo in basso, e la nave non è affondata. Tocca la casella in cui continua di sicuro.', 'Due colpi che si toccano sono della stessa nave; non è affondata, quindi è più lunga, e sotto c’è solo il bordo.'],
                sunk: ['Affondata: cancella l’anello', ['Quando una nave affonda la vedi tutta, e scopri un’altra cosa: l’anello di caselle attorno a lei è acqua, perché le navi non si toccano mai.', 'Cancella quelle caselle (il gioco può farlo per te, è un’opzione nelle Impostazioni), poi guarda cosa resta: solo pochi posti sono ancora abbastanza grandi.'], 'La corazzata è affondata; resta solo il sottomarino (3 caselle). Tocca una casella in cui può ancora trovarsi.', 'Attorno alla corazzata è tutta acqua, e i colpi in acqua tagliano il resto: solo la colonna E ha ancora 3 caselle libere in fila.'],
                parity: ['La scacchiera', ['Il cacciatorpediniere occupa due caselle affiancate: sempre una colorata e una no, come su una scacchiera. Spara solo alle caselle colorate e non puoi mancarlo, con metà dei colpi.', 'Quando il cacciatorpediniere è affondato, la nave più piccola rimasta ha 3 caselle: basta una casella ogni tre diagonali per trovare tutte le navi.'], 'Resta solo il cacciatorpediniere, e tutte le caselle colorate tranne una sono acqua. Tocca la casella in cui c’è di sicuro.', 'Ogni posizione del cacciatorpediniere ha una casella colorata, e ne resta una sola: il cacciatorpediniere è lì.'],
                carrier: ['A caccia delle navi grandi', ['Le navi grandi hanno bisogno di spazio: la portaerei ci sta solo dove ci sono 5 caselle libere in fila, in orizzontale o in verticale. I buchi corti nascondono solo navi piccole.', 'Colpi a quattro caselle di distanza lungo le diagonali non lasciano buchi da 4: portaerei e corazzata possono nascondersi solo dove lo schema ha un vuoto.'], 'La corazzata e l’incrociatore sono affondati. Tocca una casella in cui può ancora trovarsi la portaerei.', 'La riga 7 è l’unica linea rimasta con 5 caselle libere in fila: la portaerei è lì.'],
                gaps: ['Conta cosa resta', ['Tieni il conto delle navi ancora a galla: quando il cacciatorpediniere è affondato, la nave più piccola rimasta ha 3 caselle.', 'Allora un buco più corto di 3 caselle, sia in orizzontale sia in verticale, è acqua: non sprecarci colpi. Controlla le due direzioni: un buco corto in orizzontale può far parte di uno lungo in verticale.'], 'Restano solo l’incrociatore e il sottomarino. Tocca una casella che è sicuramente acqua.', 'Quella casella è in un buco di una o due caselle, in orizzontale e in verticale: lì non ci sta nessuna nave da 3.'],
                centre: ['Centro o bordo?', ['Conta in quanti modi una nave può passare su una casella. In questo mare 5 × 5 l’incrociatore (3 caselle) può coprire un angolo in 2 modi e il centro in 6: il centro è tre volte più probabile.', 'Ogni colpo in acqua cambia il conto: con l’acqua al centro, le caselle migliori passano alle sue diagonali. Quando cerchi, spara dove si incontrano più posizioni.'], 'Qui è nascosto solo l’incrociatore (3 caselle). Tocca la casella in cui è più probabile che si trovi.', 'Conta le posizioni: questa casella è coperta da 5, più di qualsiasi altra.'],
                bonus: ['Colpito, spara ancora', ['Con l’opzione “colpito, spara ancora” ogni colpo a segno vale un altro colpo. Quindi dopo un colpo a segno continua a sparare lì attorno: quei colpi vanno a segno molto più spesso di quelli di ricerca, e ognuno ti regala il successivo.', 'Tra le caselle accanto al colpo, scegli il lato con più spazio: è più probabile che la nave continui dove ha posto per stare, lontano dall’acqua e dai bordi.'], 'Restano l’incrociatore e il cacciatorpediniere, e hai appena colpito una nave. Tocca il colpo con più probabilità di andare ancora a segno.', 'Questa casella contiene una nave in più della metà delle flotte possibili: più del doppio di qualsiasi casella che non sia accanto al colpo.'],
                reading: ['Leggi i colpi dell’avversario', ['La tua griglia mostra ogni colpo dell’avversario: lo schema ti dice come cerca (a scacchiera, prima il centro, a caso) e quali tue navi sono in pericolo.', 'Pensa come lui: un bordo o un colpo in acqua accanto a un colpo a segno gli dicono dove continua la tua nave. Nella prossima partita, nascondi le navi dove guarda per ultimo.'], 'Pensa come l’avversario: tocca la casella della tua flotta che può già sapere con certezza essere una nave.', 'Ha colpito A1 e fatto acqua in A2: la nave può continuare solo a destra, quindi B1 è sicura. Una nave in un angolo si trova in fretta.'],
            },
        },
        es: {
            title: 'Aprender', intro: 'Diez lecciones cortas para pensar como un capitán: dónde esconder la flota, qué te dice cada tocado, cada agua y cada barco hundido, y los trucos para encontrar al enemigo con menos disparos. Cada una termina con una casilla que encontrar.',
            lesson: 'Lección {n}', next: 'Siguiente', back: 'Atrás', all: 'Todas las lecciones', exercise: 'Te toca', close: 'Cerrar', done: 'Hecho', next_lesson: 'Siguiente lección',
            hint: 'Pista', hint_text: 'La respuesta está entre las casillas resaltadas.', right: '¡Muy bien!', tap: 'Toca una casilla de la cuadrícula.', afloat: 'A flote', sunk: 'Hundidos',
            wrong: {
                water: 'Esta no: ahí todavía podría haber un barco.', possible: 'Esta no: ahí no puede haber ningún barco.',
                certain: 'No es seguro: con lo que se sabe, todos los barcos podrían caber sin esta casilla.', best: 'Esta no: otras casillas están cubiertas por más posiciones.', fits: 'Esta no: el barco no cabe ahí.',
            },
            L: {
                place: ['Colocar la flota', ['Los barcos nunca se tocan, ni siquiera en las esquinas: alrededor de cada barco hay un anillo de agua que ningún otro barco puede usar.', 'Así que reparte la flota, alterna barcos horizontales y verticales y evita los patrones: todos en los bordes, todos en una esquina o todos juntos es lo primero que prueba un buen rival.'], '¿Dónde puede ir todavía el destructor (2 casillas)? Toca una de sus casillas.', 'Solo la columna A, de la fila 4 hacia abajo, tiene dos casillas libres que no tocan ningún barco: las casillas en diagonal a un barco también están ocupadas.'],
                hit: ['Después de un tocado', ['¡Tocado! ¿Pero dónde está el resto del barco? Los barcos son rectos y nunca se tocan, así que las cuatro casillas en diagonal a un tocado siempre son agua.', 'El barco sigue en una de las cuatro casillas junto al tocado: arriba, abajo, a la izquierda o a la derecha. Dispara ahí, nunca en diagonal.'], 'Toca una casilla que seguro es agua.', 'Una casilla en diagonal a un tocado nunca puede tener un barco: táchala y ahórrate el disparo.'],
                direction: ['Encontrar la dirección', ['Dos tocados juntos te dan la dirección: el barco está en esa línea, así que sigue disparando a sus dos extremos.', 'Cuando un extremo es agua, o el borde de la cuadrícula, ve hacia el otro lado: mientras el barco no esté hundido, sigue.'], 'Dos tocados en el borde de abajo, y el barco no está hundido. Toca la casilla donde seguro continúa.', 'Dos tocados que se tocan son del mismo barco; no está hundido, así que es más largo, y debajo solo está el borde.'],
                sunk: ['Hundido: tacha el anillo', ['Cuando un barco se hunde lo ves entero y sabes algo más: el anillo de casillas a su alrededor es agua, porque los barcos nunca se tocan.', 'Tacha esas casillas (el juego puede hacerlo por ti, es una opción de Ajustes) y mira lo que queda: solo unos pocos sitios siguen siendo bastante grandes.'], 'El acorazado está hundido; solo queda el submarino (3 casillas). Toca una casilla donde todavía pueda estar.', 'Alrededor del acorazado todo es agua, y los disparos al agua cortan el resto: solo la columna E tiene aún 3 casillas libres seguidas.'],
                parity: ['El damero', ['El destructor ocupa dos casillas juntas: siempre una coloreada y otra no, como en un tablero de ajedrez. Dispara solo a las casillas coloreadas y no se te puede escapar, con la mitad de los disparos.', 'Cuando el destructor está hundido, el barco más pequeño que queda tiene 3 casillas: basta una casilla cada tres diagonales para encontrar todos los barcos.'], 'Solo queda el destructor, y todas las casillas coloreadas menos una son agua. Toca la casilla donde seguro está.', 'Cada posición del destructor tiene una casilla coloreada, y solo queda una: el destructor está ahí.'],
                carrier: ['A por los grandes', ['Los barcos grandes necesitan sitio: el portaaviones solo cabe donde hay 5 casillas libres seguidas, en horizontal o en vertical. Los huecos cortos solo esconden barcos pequeños.', 'Disparos separados cuatro casillas a lo largo de las diagonales no dejan huecos de 4: el portaaviones y el acorazado solo pueden esconderse donde el patrón tiene un agujero.'], 'El acorazado y el crucero están hundidos. Toca una casilla donde todavía pueda estar el portaaviones.', 'La fila 7 es la única línea con 5 casillas libres seguidas: el portaaviones está ahí.'],
                gaps: ['Cuenta lo que queda', ['Lleva la cuenta de los barcos que siguen a flote: cuando el destructor está hundido, el barco más pequeño que queda tiene 3 casillas.', 'Entonces un hueco de menos de 3 casillas, en horizontal y en vertical, es agua: no malgastes disparos en él. Mira las dos direcciones: un hueco corto en horizontal puede formar parte de uno largo en vertical.'], 'Solo quedan el crucero y el submarino. Toca una casilla que seguro es agua.', 'Esa casilla está en un hueco de una o dos casillas, en horizontal y en vertical: ahí no cabe ningún barco de 3.'],
                centre: ['¿Centro o borde?', ['Cuenta de cuántas formas puede pasar un barco por una casilla. En este mar de 5 × 5 el crucero (3 casillas) puede cubrir una esquina de 2 formas y el centro de 6: el centro es tres veces más probable.', 'Cada agua cambia la cuenta: con agua en el centro, las mejores casillas pasan a sus diagonales. Cuando busques, dispara donde coinciden más posiciones.'], 'Aquí solo está escondido el crucero (3 casillas). Toca la casilla donde es más probable que esté.', 'Cuenta las posiciones: esta casilla la cubren 5, más que ninguna otra.'],
                bonus: ['Tocado, dispara otra vez', ['Con la opción «tocado, dispara otra vez» cada tocado vale otro disparo. Así que tras un tocado sigue disparando a su alrededor: esos disparos aciertan mucho más que los de búsqueda, y cada acierto te da el siguiente.', 'De las casillas junto al tocado, elige el lado con más sitio: es más probable que el barco siga donde tiene espacio, lejos del agua y de los bordes.'], 'Quedan el crucero y el destructor, y acabas de tocar un barco. Toca el disparo con más probabilidades de volver a acertar.', 'Esta casilla tiene un barco en más de la mitad de las flotas posibles: más del doble que cualquier casilla que no esté junto al tocado.'],
                reading: ['Lee los disparos del rival', ['Tu cuadrícula muestra cada disparo del rival: el patrón te dice cómo busca (en damero, primero el centro, al azar) y qué barcos tuyos están en peligro.', 'Piensa como él: un borde o un agua junto a un tocado le dicen por dónde sigue tu barco. En la próxima partida, esconde tus barcos donde mire al final.'], 'Piensa como tu rival: toca la casilla de tu flota que ya puede saber con certeza que es un barco.', 'Tocó A1 y falló en A2: el barco solo puede seguir hacia la derecha, así que B1 es segura. Un barco en una esquina se encuentra rápido.'],
            },
        },
        fr: {
            title: 'Apprendre', intro: 'Dix courtes leçons pour réfléchir comme un capitaine : où cacher ta flotte, ce que t’apprend chaque touché, chaque tir à l’eau et chaque navire coulé, et les astuces pour trouver l’ennemi avec moins de tirs. Chacune se termine par une case à trouver.',
            lesson: 'Leçon {n}', next: 'Suivant', back: 'Retour', all: 'Toutes les leçons', exercise: 'À toi', close: 'Fermer', done: 'Terminé', next_lesson: 'Leçon suivante',
            hint: 'Indice', hint_text: 'La réponse est parmi les cases en surbrillance.', right: 'Bravo !', tap: 'Touche une case de la grille.', afloat: 'À flot', sunk: 'Coulés',
            wrong: {
                water: 'Pas celle-ci : un navire pourrait encore s’y trouver.', possible: 'Pas celle-ci : aucun navire ne peut s’y trouver.',
                certain: 'Pas sûr : avec ce que l’on sait, tous les navires pourraient tenir sans cette case.', best: 'Pas celle-ci : d’autres cases sont couvertes par plus de positions.', fits: 'Pas celle-ci : le navire n’y tient pas.',
            },
            L: {
                place: ['Placer sa flotte', ['Les navires ne se touchent jamais, même par les coins : autour de chaque navire il y a un anneau d’eau qu’aucun autre navire ne peut utiliser.', 'Alors disperse ta flotte, mélange navires horizontaux et verticaux et évite les schémas : tous sur les bords, tous dans un coin ou tous côte à côte, c’est ce qu’un bon adversaire essaie en premier.'], 'Où le torpilleur (2 cases) peut-il encore aller ? Touche une de ses cases.', 'Seule la colonne A, à partir de la ligne 4, a deux cases libres qui ne touchent aucun navire : les cases en diagonale d’un navire sont prises aussi.'],
                hit: ['Après un touché', ['Touché ! Mais où est le reste du navire ? Les navires sont droits et ne se touchent jamais, donc les quatre cases en diagonale d’un touché sont toujours de l’eau.', 'Le navire continue dans l’une des quatre cases voisines du touché : en haut, en bas, à gauche ou à droite. Tire là, jamais en diagonale.'], 'Touche une case qui est forcément de l’eau.', 'Une case en diagonale d’un touché ne peut jamais contenir de navire : barre-la et économise le tir.'],
                direction: ['Trouver la direction', ['Deux touchés côte à côte te donnent la direction : le navire est sur cette ligne, alors continue à tirer à ses deux bouts.', 'Quand un bout est de l’eau, ou le bord de la grille, va de l’autre côté : tant que le navire n’est pas coulé, il continue.'], 'Deux touchés sur le bord du bas, et le navire n’est pas coulé. Touche la case où il continue à coup sûr.', 'Deux touchés qui se touchent sont du même navire ; il n’est pas coulé, donc il est plus long, et en dessous il n’y a que le bord.'],
                sunk: ['Coulé : barre l’anneau', ['Quand un navire coule tu le vois en entier, et tu apprends autre chose : l’anneau de cases autour de lui est de l’eau, car les navires ne se touchent jamais.', 'Barre ces cases (le jeu peut le faire pour toi, c’est une option des Réglages), puis regarde ce qui reste : seules quelques places sont encore assez grandes.'], 'Le cuirassé est coulé ; il ne reste que le sous-marin (3 cases). Touche une case où il peut encore être.', 'Autour du cuirassé tout est de l’eau, et les tirs à l’eau coupent le reste : seule la colonne E a encore 3 cases libres à la suite.'],
                parity: ['Le damier', ['Le torpilleur occupe deux cases côte à côte : toujours une colorée et une non, comme sur un échiquier. Tire seulement sur les cases colorées et il ne peut pas t’échapper, avec moitié moins de tirs.', 'Une fois le torpilleur coulé, le plus petit navire restant a 3 cases : une case toutes les trois diagonales suffit pour trouver tous les navires.'], 'Il ne reste que le torpilleur, et toutes les cases colorées sauf une sont de l’eau. Touche la case où il est à coup sûr.', 'Chaque position du torpilleur a une case colorée, et il n’en reste qu’une : le torpilleur est dessus.'],
                carrier: ['Chasser les gros', ['Les gros navires ont besoin de place : le porte-avions ne tient que là où 5 cases libres se suivent, en ligne ou en colonne. Les petits trous ne cachent que de petits navires.', 'Des tirs espacés de quatre cases le long des diagonales ne laissent aucun trou de 4 : le porte-avions et le cuirassé ne peuvent se cacher que là où le schéma a un vide.'], 'Le cuirassé et le croiseur sont coulés. Touche une case où le porte-avions peut encore être.', 'La ligne 7 est la seule qui a encore 5 cases libres à la suite : le porte-avions est là.'],
                gaps: ['Compter ce qui reste', ['Garde le compte des navires encore à flot : une fois le torpilleur coulé, le plus petit navire restant a 3 cases.', 'Alors un trou de moins de 3 cases, en ligne comme en colonne, est de l’eau : n’y gaspille pas de tirs. Regarde les deux directions : un petit trou en ligne peut faire partie d’un grand en colonne.'], 'Il ne reste que le croiseur et le sous-marin. Touche une case qui est forcément de l’eau.', 'Cette case est dans un trou d’une ou deux cases, en ligne et en colonne : aucun navire de 3 n’y tient.'],
                centre: ['Centre ou bord ?', ['Compte de combien de façons un navire peut passer sur une case. Sur cette mer de 5 × 5, le croiseur (3 cases) peut couvrir un coin de 2 façons et le centre de 6 : le centre est trois fois plus probable.', 'Chaque tir à l’eau change le compte : avec de l’eau au centre, les meilleures cases passent sur ses diagonales. Quand tu cherches, tire là où se croisent le plus de positions.'], 'Seul le croiseur (3 cases) est caché ici. Touche la case où il a le plus de chances d’être.', 'Compte les positions : cette case est couverte par 5 d’entre elles, plus que toute autre.'],
                bonus: ['Touché, on rejoue', ['Avec l’option « touché, on rejoue », chaque touché vaut un tir de plus. Alors après un touché, continue à tirer autour : ces tirs touchent bien plus souvent que ceux de recherche, et chaque touché t’offre le suivant.', 'Parmi les cases voisines du touché, choisis le côté où il y a le plus de place : le navire continue plus probablement là où il a la place de tenir, loin de l’eau et des bords.'], 'Il reste le croiseur et le torpilleur, et tu viens de toucher un navire. Touche le tir qui a le plus de chances de toucher encore.', 'Cette case contient un navire dans plus de la moitié des flottes possibles : plus de deux fois plus souvent que toute case qui n’est pas voisine du touché.'],
                reading: ['Lire les tirs de l’adversaire', ['Ta grille montre chaque tir de ton adversaire : le schéma te dit comment il cherche (en damier, le centre d’abord, au hasard) et lesquels de tes navires sont en danger.', 'Pense comme lui : un bord ou un tir à l’eau à côté d’un touché lui disent où ton navire continue. À la prochaine partie, cache tes navires là où il regarde en dernier.'], 'Pense comme ton adversaire : touche la case de ta flotte dont il peut déjà être sûr que c’est un navire.', 'Il a touché A1 et tiré à l’eau en A2 : le navire ne peut continuer que vers la droite, donc B1 est sûre. Un navire dans un coin se trouve vite.'],
            },
        },
        de: {
            title: 'Lernen', intro: 'Zehn kurze Lektionen, um wie ein Kapitän zu denken: wo du deine Flotte versteckst, was dir jeder Treffer, jeder Fehlschuss und jedes versenkte Schiff verrät, und die Tricks, mit denen du den Gegner mit weniger Schüssen findest. Jede endet mit einem Feld, das du finden musst.',
            lesson: 'Lektion {n}', next: 'Weiter', back: 'Zurück', all: 'Alle Lektionen', exercise: 'Du bist dran', close: 'Schließen', done: 'Fertig', next_lesson: 'Nächste Lektion',
            hint: 'Tipp', hint_text: 'Die Antwort ist unter den markierten Feldern.', right: 'Sehr gut!', tap: 'Tippe auf ein Feld des Gitters.', afloat: 'Schwimmend', sunk: 'Versenkt',
            wrong: {
                water: 'Nicht dieses: Dort könnte noch ein Schiff liegen.', possible: 'Nicht dieses: Dort kann kein Schiff liegen.',
                certain: 'Nicht sicher: Nach allem, was man weiß, könnten alle Schiffe auch ohne dieses Feld Platz finden.', best: 'Nicht dieses: Andere Felder werden von mehr Lagen abgedeckt.', fits: 'Nicht dieses: Das Schiff passt dort nicht hin.',
            },
            L: {
                place: ['Die Flotte aufstellen', ['Schiffe berühren sich nie, auch nicht an den Ecken: Um jedes Schiff liegt ein Ring aus Wasser, den kein anderes Schiff nutzen kann.', 'Verteile deine Flotte also, mische waagerechte und senkrechte Schiffe und vermeide Muster: Alle am Rand, alle in einer Ecke oder alle nebeneinander probiert ein guter Gegner zuerst.'], 'Wo kann der Zerstörer (2 Felder) noch hin? Tippe auf eines seiner Felder.', 'Nur Spalte A, ab Reihe 4 abwärts, hat zwei freie Felder, die kein Schiff berühren: Auch die Felder diagonal neben einem Schiff sind belegt.'],
                hit: ['Nach einem Treffer', ['Treffer! Aber wo ist der Rest des Schiffs? Schiffe sind gerade und berühren sich nie, also sind die vier Felder diagonal neben einem Treffer immer Wasser.', 'Das Schiff geht in einem der vier Nachbarfelder weiter: oben, unten, links oder rechts. Schieß dorthin, nie diagonal.'], 'Tippe auf ein Feld, das sicher Wasser ist.', 'Ein Feld diagonal neben einem Treffer kann nie ein Schiff enthalten: Streiche es und spar dir den Schuss.'],
                direction: ['Die Richtung finden', ['Zwei Treffer nebeneinander verraten die Richtung: Das Schiff liegt auf dieser Linie, also schieß weiter auf seine beiden Enden.', 'Ist ein Ende Wasser oder der Rand des Gitters, geh in die andere Richtung: Solange das Schiff nicht versenkt ist, geht es weiter.'], 'Zwei Treffer am unteren Rand, und das Schiff ist nicht versenkt. Tippe auf das Feld, in dem es sicher weitergeht.', 'Zwei Treffer, die sich berühren, gehören zum selben Schiff; es ist nicht versenkt, also länger, und darunter ist nur der Rand.'],
                sunk: ['Versenkt: Streiche den Ring', ['Sinkt ein Schiff, siehst du es ganz, und du erfährst noch etwas: Der Ring von Feldern um es herum ist Wasser, denn Schiffe berühren sich nie.', 'Streiche diese Felder (das Spiel kann das für dich tun, eine Option in den Einstellungen) und schau, was bleibt: Nur wenige Stellen sind noch groß genug.'], 'Das Schlachtschiff ist versenkt; nur das U-Boot (3 Felder) ist übrig. Tippe auf ein Feld, in dem es noch sein kann.', 'Rund um das Schlachtschiff ist alles Wasser, und die Fehlschüsse zerschneiden den Rest: Nur Spalte E hat noch 3 freie Felder in einer Reihe.'],
                parity: ['Das Schachbrett', ['Der Zerstörer belegt zwei Felder nebeneinander: immer ein farbiges und ein normales, wie auf einem Schachbrett. Schieß nur auf die farbigen Felder, und er kann dir nicht entgehen, mit halb so vielen Schüssen.', 'Ist der Zerstörer versenkt, hat das kleinste übrige Schiff 3 Felder: Ein Feld auf jeder dritten Diagonale reicht, um jedes Schiff zu finden.'], 'Nur der Zerstörer ist übrig, und alle farbigen Felder bis auf eines sind Wasser. Tippe auf das Feld, auf dem er sicher liegt.', 'Jede Lage des Zerstörers hat ein farbiges Feld, und nur eines ist übrig: Dort liegt der Zerstörer.'],
                carrier: ['Jagd auf die Großen', ['Große Schiffe brauchen Platz: Der Flugzeugträger passt nur dorthin, wo 5 freie Felder in einer Reihe liegen, waagerecht oder senkrecht. Kurze Lücken verstecken nur kleine Schiffe.', 'Schüsse im Abstand von vier Feldern entlang der Diagonalen lassen keine Lücke von 4: Flugzeugträger und Schlachtschiff können sich nur dort verstecken, wo das Muster ein Loch hat.'], 'Das Schlachtschiff und der Kreuzer sind versenkt. Tippe auf ein Feld, in dem der Flugzeugträger noch sein kann.', 'Reihe 7 ist die einzige Linie mit 5 freien Feldern hintereinander: Dort liegt der Flugzeugträger.'],
                gaps: ['Zähle, was übrig ist', ['Behalte im Blick, welche Schiffe noch schwimmen: Ist der Zerstörer versenkt, hat das kleinste übrige Schiff 3 Felder.', 'Dann ist eine Lücke von weniger als 3 Feldern, waagerecht und senkrecht, Wasser: Verschwende dort keine Schüsse. Prüfe beide Richtungen: Eine kurze Lücke waagerecht kann Teil einer langen senkrecht sein.'], 'Nur der Kreuzer und das U-Boot sind übrig. Tippe auf ein Feld, das sicher Wasser ist.', 'Dieses Feld liegt in einer Lücke von einem oder zwei Feldern, waagerecht und senkrecht: Dort passt kein Schiff mit 3 Feldern.'],
                centre: ['Mitte oder Rand?', ['Zähle, auf wie viele Arten ein Schiff über einem Feld liegen kann. Auf diesem 5 × 5 Meer kann der Kreuzer (3 Felder) eine Ecke auf 2 Arten abdecken und die Mitte auf 6: Die Mitte ist dreimal so wahrscheinlich.', 'Jeder Fehlschuss ändert die Zählung: Mit Wasser in der Mitte wandern die besten Felder auf ihre Diagonalen. Schieß bei der Suche dorthin, wo sich die meisten Lagen treffen.'], 'Hier ist nur der Kreuzer (3 Felder) versteckt. Tippe auf das Feld, in dem er am wahrscheinlichsten liegt.', 'Zähle die Lagen: Dieses Feld wird von 5 abgedeckt, mehr als jedes andere.'],
                bonus: ['Treffer, nochmal schießen', ['Mit der Option „Treffer, nochmal schießen“ ist jeder Treffer einen weiteren Schuss wert. Schieß nach einem Treffer also weiter rund um ihn: Diese Schüsse treffen viel öfter als Suchschüsse, und jeder Treffer bringt den nächsten.', 'Wähle unter den Nachbarfeldern die Seite mit mehr Platz: Das Schiff geht wahrscheinlicher dort weiter, wo es Raum hat, weg von Wasser und Rändern.'], 'Kreuzer und Zerstörer sind übrig, und du hast gerade ein Schiff getroffen. Tippe auf den Schuss, der am wahrscheinlichsten wieder trifft.', 'Dieses Feld enthält in mehr als der Hälfte der möglichen Flotten ein Schiff: mehr als doppelt so oft wie jedes Feld, das nicht neben dem Treffer liegt.'],
                reading: ['Lies die Schüsse des Gegners', ['Dein Gitter zeigt jeden Schuss deines Gegners: Das Muster verrät, wie er sucht (im Schachbrettmuster, zuerst die Mitte, zufällig) und welche deiner Schiffe in Gefahr sind.', 'Denk wie er: Ein Rand oder ein Fehlschuss neben einem Treffer verrät ihm, wo dein Schiff weitergeht. Versteck deine Schiffe im nächsten Spiel dort, wo er zuletzt sucht.'], 'Denk wie dein Gegner: Tippe auf das Feld deiner Flotte, bei dem er schon sicher sein kann, dass es ein Schiff ist.', 'Er hat A1 getroffen und auf A2 ins Wasser geschossen: Das Schiff kann nur nach rechts weitergehen, also ist B1 sicher. Ein Schiff in der Ecke ist schnell gefunden.'],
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

    // ------------------------------------------------------------------ the seas
    // A cell is row * 10 + col, as in engine.js, whatever the size of the sea (a small sea is a corner of the grid).
    const COLS = 'ABCDEFGHIJ';
    const cellOf = s => (parseInt(s.slice(1), 10) - 1) * 10 + COLS.indexOf(s[0]);
    const nameOf = i => COLS[i % 10] + (Math.floor(i / 10) + 1);
    const cells = s => new Set((s || '').split(/\s+/).filter(Boolean).map(cellOf));

    /** 'C3:E3' → {r, c, d, len, cells} */
    function ship(s) {
        const [a, b] = s.split(':').map(cellOf);
        const r = Math.floor(Math.min(a, b) / 10), c = Math.min(a, b) % 10, d = Math.floor(a / 10) === Math.floor(b / 10) ? 'h' : 'v';
        const len = Math.abs(d === 'h' ? b - a : (b - a) / 10) + 1;
        return {r, c, d, len, cells: Array.from({length: len}, (_, k) => (r + (d === 'v' ? k : 0)) * 10 + c + (d === 'h' ? k : 0))};
    }

    /** The cells around a set of cells, inside the sea. */
    function ringOf(list, rows, cols) {
        const own = new Set(list), out = new Set();
        list.forEach(i => {
            const r = Math.floor(i / 10), c = i % 10;
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
                const rr = r + dr, cc = c + dc;
                if (rr >= 0 && rr < rows && cc >= 0 && cc < cols && !own.has(rr * 10 + cc)) out.add(rr * 10 + cc);
            }
        });
        return out;
    }

    /** In how many ways a ship of length len can lie over each cell of the sea, given the misses (the "Centre or edge?" numbers). */
    function placements(b, len, miss) {
        const [rows, cols] = b.size, n = new Map();
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (const d of ['h', 'v']) {
            const run = Array.from({length: len}, (_, k) => [r + (d === 'v' ? k : 0), c + (d === 'h' ? k : 0)]);
            if (run.some(([rr, cc]) => rr >= rows || cc >= cols || miss.has(rr * 10 + cc))) continue;
            run.forEach(([rr, cc]) => n.set(rr * 10 + cc, (n.get(rr * 10 + cc) || 0) + 1));
        }
        return n;
    }

    /** What the sea shows: the mark of each cell (the game's own classes) and the ships. */
    function marks(b) {
        const [rows, cols] = b.size;
        const miss = cells(b.miss), hit = cells(b.hit), out = new Map();
        const sunk = (b.sunk || []).map(ship);
        sunk.forEach(s => s.cells.forEach(i => out.set(i, 'c-sunk')));
        if (b.ring !== false) sunk.forEach(s => ringOf(s.cells, rows, cols).forEach(i => out.has(i) || out.set(i, 'c-cleared')));
        miss.forEach(i => out.set(i, 'c-miss'));
        hit.forEach(i => out.set(i, 'c-hit'));
        return {out, miss, sunk};
    }

    const stateLabel = {'c-miss': 'aria_miss', 'c-hit': 'aria_hit', 'c-sunk': 'aria_sunk', 'c-cleared': 'aria_cleared'};
    const say = k => (typeof t === 'function' ? t(k) : k.replace('aria_', ''));

    /**
     * The grid, drawn like the game's (.sea-grid, .cell, the same marks and ships). live: {onPick, ok: Set, no: cell}
     * when the player taps on it; hl: the cells to look at.
     */
    function grid(b, hl, live) {
        const [rows, cols] = b.size;
        const {out, miss, sunk} = marks(b);
        const look = hl instanceof Set ? hl : cells(hl);
        const nums = b.nums ? placements(b, b.nums, miss) : null;
        const el = h('div.sea-grid.lrn-grid' + (live && !live.done ? '.armed' : '') + (cols < 10 ? '.lrn-small' : ''), {
            role: 'grid', 'aria-label': rows + ' × ' + cols,
            style: `grid-template-columns: var(--lab) repeat(${cols}, minmax(0, 1fr)); grid-template-rows: var(--lab) repeat(${rows}, auto); --lrn-cols: ${cols};`,
        });
        for (let c = 0; c < cols; c++) el.append(h('span.grid-label', {style: `grid-area: 1 / ${c + 2}`}, COLS[c]));
        for (let r = 0; r < rows; r++) el.append(h('span.grid-label', {style: `grid-area: ${r + 2} / 1`}, String(r + 1)));
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
            const i = r * 10 + c, mark = out.get(i) || '';
            const cls = ['cell'];
            if (mark) cls.push(mark);
            if (c === 0) cls.push('lrn-l');
            if (r === 0) cls.push('lrn-t');
            if (r === 0 && c === 0) cls.push('lrn-tl');
            if (r === 0 && c === cols - 1) cls.push('lrn-tr');
            if (r === rows - 1 && c === 0) cls.push('lrn-bl');
            if (r === rows - 1 && c === cols - 1) cls.push('lrn-br');
            if (b.tone && (r + c) % b.tone === 0) cls.push('lrn-tone');
            if (look.has(i)) cls.push('lrn-hl');
            if (live && live.ok && live.ok.has(i)) cls.push('lrn-ok');
            if (live && live.no === i) cls.push('lrn-no');
            const label = nameOf(i) + (stateLabel[mark] ? ', ' + say(stateLabel[mark]) : '');
            const cell = h((live ? 'button.' : 'div.') + cls.join('.'), live ? {type: 'button', 'aria-label': label, disabled: !!mark || live.done} : {'aria-label': label},
                nums && !miss.has(i) ? h('span.lrn-num', String(nums.get(i) || 0)) : null);
            cell.style.gridArea = `${r + 2} / ${c + 2}`;
            if (live) cell.addEventListener('click', () => live.onPick(i));
            el.append(cell);
        }
        const hull = (s, extra) => {
            const x = h('div.ship.ship-' + s.d + (extra ? '.' + extra : ''), h('span.ship-deck'));
            x.style.gridArea = `${s.r + 2} / ${s.c + 2} / span ${s.d === 'v' ? s.len : 1} / span ${s.d === 'h' ? s.len : 1}`;
            return x;
        };
        (b.own || []).map(ship).forEach(s => el.append(hull(s)));
        sunk.forEach(s => el.append(hull(s, 'sunk')));
        (b.ghost || []).map(ship).forEach(s => el.append(hull(s, 'revealed')));
        return el;
    }

    /** The ships afloat and sunk, as the game's pips. */
    function fleetStrip(b) {
        if (b.fleet === false || !b.left) return null;
        const pips = (list, sunk) => h('ul.fleet-pips', list.map(len => h('li.pip' + (sunk ? '.sunk' : ''), Array.from({length: len}, () => h('i')))));
        return h('div.lrn-fleet', h('span', tx('afloat')), pips(b.left, false), b.gone && b.gone.length ? [h('span', tx('sunk')), pips(b.gone, true)] : null);
    }

    const K = () => window.GameKit;
    let page = null;

    function list() {
        const done = K() ? K().view().lessons : [];
        page.title.textContent = tx('title');
        page.body.replaceChildren(h('p.lrn-intro', tx('intro')), h('ol.lrn-list', LESSONS.map((x, k) => h('li', h('button.lrn-item' + (done.includes(k + 1) ? '.done' : ''), {type: 'button', onclick: () => lesson(k)},
            h('span.lrn-n', done.includes(k + 1) ? '✓' : String(k + 1)), h('span', h('strong', L(x.id)[0]), h('small', tx('lesson', {n: k + 1}))))))));
        page.body.scrollTop = 0;
        page.el.scrollTop = 0;
    }

    function lesson(k, step) {
        step = step || 0;
        const x = LESSONS[k], [title, steps, task, why] = L(x.id);
        page.title.textContent = title;
        page.el.scrollTop = 0;
        const dots = h('div.lrn-dots', [0, 1, 2].map(j => h('i' + (j === step ? '.on' : j < step ? '.past' : ''))));
        const nav = h('div.lrn-nav', h('button.btn.btn-ghost', {type: 'button', onclick: () => (step ? lesson(k, step - 1) : list())}, step ? tx('back') : tx('all')),
            step < 2 ? h('button.btn.btn-primary', {type: 'button', onclick: () => lesson(k, step + 1)}, step === 1 ? tx('exercise') : tx('next')) : null);
        if (step < 2) {
            const b = x.steps[step];
            page.body.replaceChildren(dots, h('p.lrn-text', steps[step]), h('div.lrn-sea', grid(b, b.hl)), nav);
            return;
        }
        // The exercise: tap the cell
        const b = x.ex, accept = cells(b.accept);
        const live = {done: false, ok: null, no: -1};
        const feedback = h('p.lrn-feedback', {role: 'status'}, tx('tap'));
        const holder = h('div.lrn-sea');
        let hint = new Set();
        const draw = () => holder.replaceChildren(grid(b, hint, live));
        live.onPick = i => {
            if (live.done) return;
            if (!accept.has(i)) {
                live.no = i;
                feedback.textContent = T[lang()].wrong[b.ask];
                feedback.className = 'lrn-feedback bad';
                draw();
                return;
            }
            live.done = true;
            live.no = -1;
            live.ok = accept; // every right cell, so the reasoning shows
            hint = new Set();
            draw();
            feedback.textContent = tx('right') + ' ' + why;
            feedback.className = 'lrn-feedback ok';
            hintBtn.disabled = true;
            if (K()) K().lessonDone(k + 1);
            nav.replaceChildren(h('button.btn.btn-ghost', {type: 'button', onclick: list}, tx('all')),
                k < LESSONS.length - 1 ? h('button.btn.btn-primary', {type: 'button', onclick: () => lesson(k + 1)}, tx('next_lesson')) : h('button.btn.btn-primary', {type: 'button', onclick: close}, tx('done')));
        };
        const hintBtn = h('button.btn.btn-ghost.lrn-hint', {
            type: 'button', onclick: () => {
                if (live.done) return;
                hint = cells(b.hint);
                feedback.textContent = tx('hint_text');
                feedback.className = 'lrn-feedback';
                draw();
            }
        }, tx('hint'));
        page.body.replaceChildren(...[dots, h('p.lrn-text.lrn-task', task), holder, fleetStrip(b), feedback, h('div.lrn-tools', hintBtn), nav].filter(Boolean));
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
            h('header.lrn-bar', h('button.btn.btn-ghost.lrn-back', {type: 'button', 'aria-label': tx('close'), title: tx('close'), onclick: close}, '‹'), title), body);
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

    return {open, close, isOpen: () => !!page, LESSONS, T};
})();

if (typeof module !== 'undefined') module.exports = SeaLearn;
