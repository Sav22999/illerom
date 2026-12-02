/*
 * Chess — Learn: twelve short lessons that teach how to think, from the value of the pieces to the tactics that win
 * games (fork, pin, skewer, discovered attack) and the first mates. Each lesson explains on a real position, then asks
 * to find the move on it. The positions are checked with the rules of the game (engine.js): every expected move is
 * legal, and every mate is a mate. A lesson finished for the first time is worth experience and coins (GameKit).
 */
const ChessLearn = (() => {
    'use strict';

    /** id, position (white to move), accepted moves ('mate': any checkmate), the squares to look at in each step. */
    const LESSONS = [
        {id: 'value', fen: '7k/8/3q1p2/8/4N3/8/8/6K1 w - - 0 1', accept: ['e4d6'], hl: [['e4'], ['d6', 'f6']]},
        {id: 'mate', fen: '7k/8/6K1/8/8/8/8/Q7 w - - 0 1', accept: 'mate', hl: [['h8'], ['g6', 'g7', 'h7']]},
        {id: 'backrank', fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', accept: 'mate', hl: [['f7', 'g7', 'h7'], ['a1', 'a8']]},
        {id: 'fork', fen: '4k3/8/8/1N6/2q5/8/8/4K3 w - - 0 1', accept: ['b5d6'], hl: [['b5'], ['e8', 'c4']]},
        {id: 'pin', fen: '4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', accept: ['f1b5'], hl: [['c6', 'e8'], ['f1']]},
        {id: 'skewer', fen: '4q3/8/8/4k3/8/8/8/R5K1 w - - 0 1', accept: ['a1e1'], hl: [['e5', 'e8'], ['a1']]},
        {id: 'discovered', fen: '7q/4k3/8/8/3N4/8/1B6/6K1 w - - 0 1', accept: ['d4c6', 'd4f5'], hl: [['b2', 'h8'], ['d4', 'e7']]},
        {id: 'hanging', fen: '6k1/8/8/8/2r5/8/8/5BK1 w - - 0 1', accept: ['f1c4'], hl: [['c4'], ['f1']]},
        {id: 'castle', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', accept: ['e1g1'], hl: [['e4', 'c4', 'f3'], ['e1', 'h1']]},
        {id: 'promote', fen: '8/4P1k1/8/8/8/8/8/4K3 w - - 0 1', accept: ['e7e8'], hl: [['e7'], ['e8']]},
        {id: 'queenmate', fen: 'k7/8/1K6/8/8/8/8/7Q w - - 0 1', accept: 'mate', hl: [['b6', 'a7', 'b7'], ['h1']]},
        {id: 'ladder', fen: '6k1/1R6/8/8/8/8/8/R5K1 w - - 0 1', accept: 'mate', hl: [['b7'], ['a1']]},
    ];

    // ------------------------------------------------------------------ texts: [title, [step, step], task, why it works]
    const T = {
        en: {
            title: 'Learn', intro: 'Twelve short lessons to think like a player: what the pieces are worth, the tricks that win material, and the first mates. Each one ends with a move to find.',
            lesson: 'Lesson {n}', next: 'Next', back: 'Back', all: 'All lessons', exercise: 'Your move', close: 'Close', done: 'Done', next_lesson: 'Next lesson',
            hint: 'Hint', hint_text: 'Move the highlighted piece.', wrong: 'Not this one: look at the highlighted squares again, and try another move.', right: 'Well done!', tap: 'Tap a white piece, then the square to move it to.',
            L: {
                value: ['What the pieces are worth', ['A pawn is worth 1, a knight and a bishop 3, a rook 5, the queen 9. The king is priceless: lose it and the game is over.', 'Before you capture, compare: when you can take two things, take the more valuable one, if it is free.'], 'Your knight can take a pawn or the queen. Which one?', 'The queen is worth 9 pawns, and nothing defends it.'],
                mate: ['Check and checkmate', ['Check: the king is attacked. Mate: it is attacked and has no way out, no square to go to, nothing to block or capture with.', 'To give mate, cover the squares around the king. Here your king already guards g7 and h7.'], 'Give checkmate in one move.', 'The king cannot move, nothing can block or capture: checkmate.'],
                backrank: ['The back rank', ['A king behind its own pawns, with no escape square, is in danger on the back rank.', 'A rook or a queen that reaches that rank gives mate: the pawns that protect the king also lock it in.'], 'Give checkmate on the back rank.', 'The pawns block the king’s escape: the rook on the 8th rank is mate.'],
                fork: ['The fork', ['A fork: one piece attacks two at once. The knight, which jumps, is the master of forks.', 'If one of the two is the king (check), the opponent must save it and loses the other.'], 'Attack the king and the queen with one move.', 'Check to the king and attack on the queen: next move you take the queen.'],
                pin: ['The pin', ['A pin: a piece cannot move because it would leave a more valuable piece behind it open, the king above all.', 'Bishops, rooks and queens pin along their lines. A pinned piece is weak: attack it again and you win it.'], 'Pin the knight to the king.', 'The knight can no longer move: behind it there is the king.'],
                skewer: ['The skewer', ['The skewer is the opposite of the pin: you attack the more valuable piece, it moves away, and you take the one behind.', 'With a check it works best: the king must move, and the piece behind it is lost.'], 'Check the king so that you take the queen behind it.', 'The king must step off the file, and the rook takes the queen.'],
                discovered: ['The discovered attack', ['A piece that moves can uncover the line of another piece behind it: two attacks with one move.', 'Here the knight hides your bishop’s line to the queen. If the knight moves with check, the queen cannot be saved.'], 'Move the knight with check and uncover the bishop.', 'The opponent must answer the check, and your bishop takes the queen.'],
                hanging: ['Free pieces', ['Before every move, ask two questions: what is my opponent threatening? Is there anything left undefended?', 'A piece that nobody defends is “hanging”: take it, as long as your piece is safe where it lands.'], 'Win the piece nobody defends.', 'The rook was undefended: a free piece, and with check too.'],
                castle: ['A good start', ['In the opening: take the centre with the pawns, bring out knights and bishops, and do not move the same piece twice.', 'Then castle: the king goes to safety behind the pawns and the rook comes into the game.'], 'Castle kingside: move the king two squares towards the rook.', 'The king is safe in the corner and the rook is ready to play.'],
                promote: ['Promotion', ['A pawn that reaches the last rank becomes the piece you choose: almost always a queen.', 'In the endgame every pawn is a possible queen: push the free ones, stop the opponent’s ones.'], 'Make a new queen.', 'The pawn becomes a queen: you are a whole queen up.'],
                queenmate: ['Mate with queen and king', ['The queen alone cannot mate: she needs the king next to her to take squares away.', 'Push the enemy king to the edge, bring your king close, then deliver the mate.'], 'Your king guards a7 and b7: give checkmate.', 'Queen and king together leave the enemy king no square: mate.'],
                ladder: ['The ladder', ['Two rooks give mate even without the king: one guards a rank, the other checks on the next one.', 'Like climbing a ladder, rank after rank, they push the king to the edge.'], 'The rook on the 7th rank guards the escape: give mate.', 'The 7th rank is closed, the 8th is attacked: mate with two rooks.'],
            },
        },
        it: {
            title: 'Apprendimento', intro: 'Dodici lezioni brevi per ragionare da giocatore: quanto valgono i pezzi, i trucchi che fanno vincere materiale e i primi scacchi matti. Ognuna finisce con una mossa da trovare.',
            lesson: 'Lezione {n}', next: 'Avanti', back: 'Indietro', all: 'Tutte le lezioni', exercise: 'Tocca a te', close: 'Chiudi', done: 'Fatto', next_lesson: 'Lezione successiva',
            hint: 'Aiuto', hint_text: 'Muovi il pezzo evidenziato.', wrong: 'Non è questa: riguarda le case evidenziate e prova un’altra mossa.', right: 'Ottimo!', tap: 'Tocca un pezzo bianco, poi la casa in cui muoverlo.',
            L: {
                value: ['Quanto valgono i pezzi', ['Un pedone vale 1, cavallo e alfiere 3, la torre 5, la donna 9. Il re non ha prezzo: se lo perdi, la partita è finita.', 'Prima di catturare, confronta: se puoi prendere due cose, prendi la più preziosa, se è gratis.'], 'Il tuo cavallo può prendere un pedone o la donna. Quale?', 'La donna vale 9 pedoni, e nessuno la difende.'],
                mate: ['Scacco e scacco matto', ['Scacco: il re è attaccato. Matto: è attaccato e non ha via d’uscita, nessuna casa libera, niente per parare o catturare.', 'Per dare matto, controlla le case intorno al re. Qui il tuo re copre già g7 e h7.'], 'Dai scacco matto in una mossa.', 'Il re non può muoversi, niente può parare o catturare: scacco matto.'],
                backrank: ['L’ultima traversa', ['Un re dietro i suoi pedoni, senza una casa di fuga, è in pericolo sull’ultima traversa.', 'Una torre o una donna che arriva su quella traversa dà matto: i pedoni che proteggono il re lo chiudono anche dentro.'], 'Dai scacco matto sull’ultima traversa.', 'I pedoni bloccano la fuga del re: la torre in ottava è matto.'],
                fork: ['La forchetta', ['Forchetta: un pezzo attacca due pezzi insieme. Il cavallo, che salta, è il re delle forchette.', 'Se uno dei due è il re (scacco), l’avversario deve salvarlo e perde l’altro.'], 'Attacca re e donna con una sola mossa.', 'Scacco al re e attacco alla donna: alla prossima mossa prendi la donna.'],
                pin: ['L’inchiodatura', ['Inchiodatura: un pezzo non può muoversi perché scoprirebbe un pezzo più prezioso dietro di lui, soprattutto il re.', 'Alfieri, torri e donna inchiodano lungo le loro linee. Un pezzo inchiodato è debole: attaccalo ancora e lo vinci.'], 'Inchioda il cavallo al re.', 'Il cavallo non può più muoversi: dietro c’è il re.'],
                skewer: ['L’infilata', ['L’infilata è il contrario dell’inchiodatura: attacchi il pezzo più prezioso, lui si sposta, e prendi quello dietro.', 'Con uno scacco funziona al meglio: il re deve muoversi, e il pezzo dietro è perso.'], 'Dai scacco al re per prendere la donna dietro di lui.', 'Il re deve lasciare la colonna, e la torre prende la donna.'],
                discovered: ['L’attacco di scoperta', ['Un pezzo che si muove può scoprire la linea di un altro pezzo dietro di lui: due attacchi con una mossa.', 'Qui il cavallo copre la linea del tuo alfiere verso la donna. Se il cavallo si muove dando scacco, la donna non si salva.'], 'Muovi il cavallo dando scacco e scopri l’alfiere.', 'L’avversario deve rispondere allo scacco, e il tuo alfiere prende la donna.'],
                hanging: ['Pezzi indifesi', ['Prima di ogni mossa, fatti due domande: cosa minaccia l’avversario? C’è qualcosa di indifeso?', 'Un pezzo che nessuno difende è “in presa”: prendilo, purché il tuo pezzo sia al sicuro dove arriva.'], 'Vinci il pezzo che nessuno difende.', 'La torre era indifesa: un pezzo gratis, e per di più con scacco.'],
                castle: ['Un buon inizio', ['In apertura: prendi il centro con i pedoni, sviluppa cavalli e alfieri, e non muovere due volte lo stesso pezzo.', 'Poi arrocca: il re va al sicuro dietro i pedoni e la torre entra in gioco.'], 'Arrocca corto: muovi il re di due case verso la torre.', 'Il re è al sicuro nell’angolo e la torre è pronta a giocare.'],
                promote: ['La promozione', ['Un pedone che arriva all’ultima traversa diventa il pezzo che scegli: quasi sempre una donna.', 'Nel finale ogni pedone è una donna possibile: spingi quelli liberi, ferma quelli dell’avversario.'], 'Fai una nuova donna.', 'Il pedone diventa donna: hai una donna in più.'],
                queenmate: ['Matto con donna e re', ['La donna da sola non dà matto: le serve il re vicino, che toglie case.', 'Spingi il re nemico sul bordo, avvicina il tuo re, poi dai il matto.'], 'Il tuo re controlla a7 e b7: dai scacco matto.', 'Donna e re insieme non lasciano case al re nemico: matto.'],
                ladder: ['La scala', ['Due torri danno matto anche senza il re: una controlla una traversa, l’altra dà scacco su quella dopo.', 'Come salire una scala, traversa dopo traversa, spingono il re sul bordo.'], 'La torre in settima controlla la fuga: dai matto.', 'La settima è chiusa, l’ottava attaccata: matto con due torri.'],
            },
        },
        es: {
            title: 'Aprender', intro: 'Doce lecciones cortas para pensar como un jugador: cuánto valen las piezas, los trucos que ganan material y los primeros mates. Cada una termina con una jugada que encontrar.',
            lesson: 'Lección {n}', next: 'Siguiente', back: 'Atrás', all: 'Todas las lecciones', exercise: 'Te toca', close: 'Cerrar', done: 'Hecho', next_lesson: 'Siguiente lección',
            hint: 'Pista', hint_text: 'Mueve la pieza resaltada.', wrong: 'No es esta: vuelve a mirar las casillas resaltadas y prueba otra jugada.', right: '¡Muy bien!', tap: 'Toca una pieza blanca y luego la casilla a la que moverla.',
            L: {
                value: ['Cuánto valen las piezas', ['Un peón vale 1, caballo y alfil 3, la torre 5, la dama 9. El rey no tiene precio: si lo pierdes, se acaba la partida.', 'Antes de capturar, compara: si puedes tomar dos cosas, toma la más valiosa, si es gratis.'], 'Tu caballo puede tomar un peón o la dama. ¿Cuál?', 'La dama vale 9 peones y nadie la defiende.'],
                mate: ['Jaque y jaque mate', ['Jaque: el rey está atacado. Mate: está atacado y no tiene salida, ni casilla libre, ni forma de tapar o capturar.', 'Para dar mate, controla las casillas alrededor del rey. Aquí tu rey ya cubre g7 y h7.'], 'Da jaque mate en una jugada.', 'El rey no puede moverse y nada puede tapar o capturar: jaque mate.'],
                backrank: ['La última fila', ['Un rey detrás de sus peones, sin casilla de escape, está en peligro en la última fila.', 'Una torre o una dama que llega a esa fila da mate: los peones que protegen al rey también lo encierran.'], 'Da jaque mate en la última fila.', 'Los peones bloquean la huida del rey: la torre en la octava es mate.'],
                fork: ['La horquilla', ['Horquilla: una pieza ataca dos a la vez. El caballo, que salta, es el rey de las horquillas.', 'Si una de las dos es el rey (jaque), el rival debe salvarlo y pierde la otra.'], 'Ataca al rey y a la dama con una sola jugada.', 'Jaque al rey y ataque a la dama: en la siguiente jugada tomas la dama.'],
                pin: ['La clavada', ['Clavada: una pieza no puede moverse porque dejaría al descubierto otra más valiosa detrás, sobre todo el rey.', 'Alfiles, torres y dama clavan en sus líneas. Una pieza clavada es débil: atácala otra vez y la ganas.'], 'Clava el caballo al rey.', 'El caballo ya no puede moverse: detrás está el rey.'],
                skewer: ['La enfilada', ['La enfilada es lo contrario de la clavada: atacas la pieza más valiosa, se aparta y tomas la de detrás.', 'Con jaque funciona mejor: el rey debe moverse y la pieza de detrás se pierde.'], 'Da jaque al rey para tomar la dama que hay detrás.', 'El rey debe salir de la columna y la torre toma la dama.'],
                discovered: ['El ataque a la descubierta', ['Una pieza que se mueve puede descubrir la línea de otra que está detrás: dos ataques con una jugada.', 'Aquí el caballo tapa la línea de tu alfil hacia la dama. Si el caballo se mueve dando jaque, la dama no se salva.'], 'Mueve el caballo dando jaque y descubre el alfil.', 'El rival debe responder al jaque y tu alfil toma la dama.'],
                hanging: ['Piezas sin defensa', ['Antes de cada jugada, hazte dos preguntas: ¿qué amenaza el rival? ¿Hay algo sin defender?', 'Una pieza que nadie defiende está “colgada”: tómala, siempre que tu pieza quede a salvo.'], 'Gana la pieza que nadie defiende.', 'La torre estaba sin defensa: una pieza gratis, y además con jaque.'],
                castle: ['Un buen comienzo', ['En la apertura: ocupa el centro con los peones, desarrolla caballos y alfiles y no muevas dos veces la misma pieza.', 'Luego enroca: el rey se pone a salvo detrás de los peones y la torre entra en juego.'], 'Enroca corto: mueve el rey dos casillas hacia la torre.', 'El rey está a salvo en la esquina y la torre está lista para jugar.'],
                promote: ['La coronación', ['Un peón que llega a la última fila se convierte en la pieza que elijas: casi siempre una dama.', 'En el final cada peón es una posible dama: empuja los libres, detén los del rival.'], 'Haz una nueva dama.', 'El peón se convierte en dama: tienes una dama de ventaja.'],
                queenmate: ['Mate con dama y rey', ['La dama sola no da mate: necesita al rey cerca, que le quita casillas.', 'Empuja al rey enemigo al borde, acerca tu rey y luego da el mate.'], 'Tu rey controla a7 y b7: da jaque mate.', 'Dama y rey juntos no dejan casillas al rey enemigo: mate.'],
                ladder: ['La escalera', ['Dos torres dan mate incluso sin el rey: una controla una fila y la otra da jaque en la siguiente.', 'Como subir una escalera, fila tras fila, empujan al rey hasta el borde.'], 'La torre en la séptima controla la huida: da mate.', 'La séptima está cerrada y la octava atacada: mate con dos torres.'],
            },
        },
        fr: {
            title: 'Apprendre', intro: 'Douze courtes leçons pour réfléchir comme un joueur : la valeur des pièces, les astuces qui gagnent du matériel et les premiers mats. Chacune se termine par un coup à trouver.',
            lesson: 'Leçon {n}', next: 'Suivant', back: 'Retour', all: 'Toutes les leçons', exercise: 'À toi', close: 'Fermer', done: 'Terminé', next_lesson: 'Leçon suivante',
            hint: 'Indice', hint_text: 'Joue la pièce en surbrillance.', wrong: 'Pas celui-ci : regarde encore les cases en surbrillance et essaie un autre coup.', right: 'Bravo !', tap: 'Touche une pièce blanche, puis la case où la jouer.',
            L: {
                value: ['La valeur des pièces', ['Un pion vaut 1, cavalier et fou 3, la tour 5, la dame 9. Le roi n’a pas de prix : si tu le perds, la partie est finie.', 'Avant de prendre, compare : si tu peux prendre deux choses, prends la plus précieuse, si elle est gratuite.'], 'Ton cavalier peut prendre un pion ou la dame. Lequel ?', 'La dame vaut 9 pions, et personne ne la défend.'],
                mate: ['Échec et mat', ['Échec : le roi est attaqué. Mat : il est attaqué et n’a aucune issue, aucune case libre, rien pour parer ou prendre.', 'Pour faire mat, contrôle les cases autour du roi. Ici ton roi couvre déjà g7 et h7.'], 'Fais échec et mat en un coup.', 'Le roi ne peut pas bouger, rien ne peut parer ou prendre : échec et mat.'],
                backrank: ['La dernière rangée', ['Un roi derrière ses pions, sans case de fuite, est en danger sur la dernière rangée.', 'Une tour ou une dame qui arrive sur cette rangée fait mat : les pions qui protègent le roi l’enferment aussi.'], 'Fais échec et mat sur la dernière rangée.', 'Les pions bloquent la fuite du roi : la tour en huitième, c’est mat.'],
                fork: ['La fourchette', ['Fourchette : une pièce en attaque deux à la fois. Le cavalier, qui saute, est le roi des fourchettes.', 'Si l’une des deux est le roi (échec), l’adversaire doit le sauver et perd l’autre.'], 'Attaque le roi et la dame en un seul coup.', 'Échec au roi et attaque sur la dame : au coup suivant tu prends la dame.'],
                pin: ['Le clouage', ['Clouage : une pièce ne peut pas bouger, car elle découvrirait une pièce plus précieuse derrière elle, surtout le roi.', 'Fous, tours et dame clouent sur leurs lignes. Une pièce clouée est faible : attaque-la encore et tu la gagnes.'], 'Cloue le cavalier au roi.', 'Le cavalier ne peut plus bouger : derrière lui, il y a le roi.'],
                skewer: ['L’enfilade', ['L’enfilade est le contraire du clouage : tu attaques la pièce la plus précieuse, elle s’écarte, et tu prends celle de derrière.', 'Avec un échec c’est encore mieux : le roi doit bouger, et la pièce derrière est perdue.'], 'Fais échec au roi pour prendre la dame derrière lui.', 'Le roi doit quitter la colonne, et la tour prend la dame.'],
                discovered: ['L’attaque à la découverte', ['Une pièce qui bouge peut découvrir la ligne d’une autre pièce derrière elle : deux attaques en un coup.', 'Ici le cavalier cache la ligne de ton fou vers la dame. Si le cavalier bouge avec échec, la dame est perdue.'], 'Joue le cavalier avec échec et découvre le fou.', 'L’adversaire doit parer l’échec, et ton fou prend la dame.'],
                hanging: ['Les pièces en prise', ['Avant chaque coup, pose-toi deux questions : que menace l’adversaire ? Y a-t-il quelque chose de non défendu ?', 'Une pièce que personne ne défend est « en prise » : prends-la, tant que ta pièce est en sécurité là où elle arrive.'], 'Gagne la pièce que personne ne défend.', 'La tour n’était pas défendue : une pièce gratuite, et en plus avec échec.'],
                castle: ['Un bon début', ['Dans l’ouverture : occupe le centre avec les pions, développe cavaliers et fous, et ne joue pas deux fois la même pièce.', 'Puis roque : le roi se met à l’abri derrière les pions et la tour entre dans le jeu.'], 'Fais le petit roque : déplace le roi de deux cases vers la tour.', 'Le roi est à l’abri dans le coin et la tour est prête à jouer.'],
                promote: ['La promotion', ['Un pion qui atteint la dernière rangée devient la pièce que tu choisis : presque toujours une dame.', 'En finale chaque pion est une dame possible : pousse les pions libres, arrête ceux de l’adversaire.'], 'Fais une nouvelle dame.', 'Le pion devient une dame : tu as une dame de plus.'],
                queenmate: ['Mat avec dame et roi', ['La dame seule ne fait pas mat : il lui faut le roi tout près, pour enlever des cases.', 'Pousse le roi adverse au bord, approche ton roi, puis fais le mat.'], 'Ton roi contrôle a7 et b7 : fais échec et mat.', 'Dame et roi ensemble ne laissent aucune case au roi adverse : mat.'],
                ladder: ['L’escalier', ['Deux tours font mat même sans le roi : l’une contrôle une rangée, l’autre fait échec sur la suivante.', 'Comme on monte un escalier, rangée après rangée, elles poussent le roi au bord.'], 'La tour en septième contrôle la fuite : fais mat.', 'La septième est fermée, la huitième attaquée : mat avec deux tours.'],
            },
        },
        de: {
            title: 'Lernen', intro: 'Zwölf kurze Lektionen, um wie ein Spieler zu denken: was die Figuren wert sind, die Tricks, die Material gewinnen, und die ersten Matts. Jede endet mit einem Zug, den du finden musst.',
            lesson: 'Lektion {n}', next: 'Weiter', back: 'Zurück', all: 'Alle Lektionen', exercise: 'Du bist dran', close: 'Schließen', done: 'Fertig', next_lesson: 'Nächste Lektion',
            hint: 'Tipp', hint_text: 'Ziehe die markierte Figur.', wrong: 'Nicht dieser: Schau dir die markierten Felder noch einmal an und versuche einen anderen Zug.', right: 'Sehr gut!', tap: 'Tippe auf eine weiße Figur und dann auf das Zielfeld.',
            L: {
                value: ['Was die Figuren wert sind', ['Ein Bauer ist 1 wert, Springer und Läufer 3, der Turm 5, die Dame 9. Der König ist unbezahlbar: Verlierst du ihn, ist die Partie vorbei.', 'Vergleiche vor dem Schlagen: Kannst du zwei Dinge nehmen, nimm das wertvollere, wenn es frei ist.'], 'Dein Springer kann einen Bauern oder die Dame schlagen. Welche Figur?', 'Die Dame ist 9 Bauern wert, und niemand deckt sie.'],
                mate: ['Schach und Schachmatt', ['Schach: Der König wird angegriffen. Matt: Er wird angegriffen und hat keinen Ausweg, kein freies Feld, nichts zum Dazwischenstellen oder Schlagen.', 'Um Matt zu setzen, kontrolliere die Felder um den König. Hier deckt dein König schon g7 und h7.'], 'Setze in einem Zug matt.', 'Der König kann nicht ziehen, nichts kann dazwischen oder schlagen: Schachmatt.'],
                backrank: ['Die Grundreihe', ['Ein König hinter seinen Bauern, ohne Fluchtfeld, ist auf der Grundreihe in Gefahr.', 'Ein Turm oder eine Dame, die diese Reihe erreicht, setzt matt: Die Bauern, die den König schützen, sperren ihn auch ein.'], 'Setze auf der Grundreihe matt.', 'Die Bauern versperren die Flucht: Der Turm auf der 8. Reihe ist matt.'],
                fork: ['Die Gabel', ['Gabel: Eine Figur greift zwei auf einmal an. Der Springer, der springt, ist der König der Gabeln.', 'Ist eine der beiden der König (Schach), muss der Gegner ihn retten und verliert die andere.'], 'Greife König und Dame mit einem Zug an.', 'Schach dem König und Angriff auf die Dame: Im nächsten Zug schlägst du die Dame.'],
                pin: ['Die Fesselung', ['Fesselung: Eine Figur kann nicht ziehen, weil sie eine wertvollere Figur dahinter freigäbe, vor allem den König.', 'Läufer, Türme und Dame fesseln auf ihren Linien. Eine gefesselte Figur ist schwach: Greif sie noch einmal an, und du gewinnst sie.'], 'Fessle den Springer an den König.', 'Der Springer kann nicht mehr ziehen: Dahinter steht der König.'],
                skewer: ['Der Spieß', ['Der Spieß ist das Gegenteil der Fesselung: Du greifst die wertvollere Figur an, sie weicht aus, und du schlägst die dahinter.', 'Mit Schach klappt es am besten: Der König muss ziehen, und die Figur dahinter ist verloren.'], 'Gib dem König Schach, um die Dame dahinter zu schlagen.', 'Der König muss die Linie verlassen, und der Turm schlägt die Dame.'],
                discovered: ['Der Abzugsangriff', ['Eine Figur, die zieht, kann die Linie einer anderen Figur dahinter öffnen: zwei Angriffe mit einem Zug.', 'Hier verdeckt der Springer die Linie deines Läufers zur Dame. Zieht der Springer mit Schach, ist die Dame nicht zu retten.'], 'Ziehe den Springer mit Schach und öffne den Läufer.', 'Der Gegner muss das Schach abwehren, und dein Läufer schlägt die Dame.'],
                hanging: ['Ungedeckte Figuren', ['Stell dir vor jedem Zug zwei Fragen: Was droht der Gegner? Steht etwas ungedeckt?', 'Eine Figur, die niemand deckt, „hängt“: Schlag sie, solange deine Figur dort sicher steht.'], 'Gewinne die Figur, die niemand deckt.', 'Der Turm war ungedeckt: eine freie Figur, und dazu mit Schach.'],
                castle: ['Ein guter Anfang', ['In der Eröffnung: Besetze das Zentrum mit Bauern, entwickle Springer und Läufer und ziehe nicht zweimal dieselbe Figur.', 'Dann rochiere: Der König geht hinter den Bauern in Sicherheit, und der Turm kommt ins Spiel.'], 'Rochiere kurz: Ziehe den König zwei Felder zum Turm.', 'Der König steht sicher in der Ecke, und der Turm ist spielbereit.'],
                promote: ['Die Umwandlung', ['Ein Bauer, der die letzte Reihe erreicht, wird zu der Figur, die du wählst: fast immer zur Dame.', 'Im Endspiel ist jeder Bauer eine mögliche Dame: Schiebe die freien, halte die des Gegners auf.'], 'Mach eine neue Dame.', 'Der Bauer wird zur Dame: Du hast eine ganze Dame mehr.'],
                queenmate: ['Matt mit Dame und König', ['Die Dame allein setzt nicht matt: Sie braucht den König in der Nähe, der Felder wegnimmt.', 'Treibe den gegnerischen König an den Rand, bring deinen König heran und setze dann matt.'], 'Dein König kontrolliert a7 und b7: Setze matt.', 'Dame und König zusammen lassen dem gegnerischen König kein Feld: Matt.'],
                ladder: ['Die Treppe', ['Zwei Türme setzen auch ohne König matt: Einer kontrolliert eine Reihe, der andere gibt auf der nächsten Schach.', 'Wie beim Treppensteigen, Reihe für Reihe, treiben sie den König an den Rand.'], 'Der Turm auf der 7. Reihe kontrolliert die Flucht: Setze matt.', 'Die 7. Reihe ist zu, die 8. angegriffen: Matt mit zwei Türmen.'],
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
    const uci = m => Chess.sqName(m.from) + Chess.sqName(m.to);
    let page = null;

    /** The board: white at the bottom. live: {state, sel, targets, onPick} when the player moves on it. */
    function board(fen, hl, live) {
        const state = live ? live.state : Chess.parseFEN(fen);
        const marks = new Set((hl || []).map(Chess.sqIndex));
        const el = h('div.lrn-board', {role: 'grid', 'aria-label': 'Board'});
        for (let sq = 0; sq < 64; sq++) {
            const p = state.board[sq];
            const cls = ['sq', (Chess.row(sq) + Chess.col(sq)) % 2 === 0 ? 'light' : 'dark'];
            if (marks.has(sq)) cls.push('lrn-hl');
            if (live && live.sel === sq) cls.push('lrn-sel');
            const target = live && live.targets && live.targets.get(sq);
            if (target) cls.push(target.captured ? 'lrn-capture' : 'lrn-target');
            const cell = h('button.' + cls.join('.'), {type: 'button', 'aria-label': Chess.sqName(sq) + (p ? ' ' + p : ''), tabindex: live ? 0 : -1, disabled: !live});
            if (p) cell.innerHTML = PIECE_SVG.html(p); // the game's own pieces, drawn from its table
            if (Chess.col(sq) === 0) cell.append(h('span.lrn-coord.lrn-rank', String(8 - Chess.row(sq))));
            if (Chess.row(sq) === 7) cell.append(h('span.lrn-coord.lrn-file', 'abcdefgh'[Chess.col(sq)]));
            if (live) cell.addEventListener('click', () => live.onPick(sq));
            el.append(cell);
        }
        return el;
    }

    function list() {
        const done = K() ? K().view().lessons : [];
        page.title.textContent = tx('title');
        page.body.replaceChildren(h('p.lrn-intro', tx('intro')), h('ol.lrn-list', LESSONS.map((x, k) => h('li', h('button.lrn-item' + (done.includes(k + 1) ? '.done' : ''), {type: 'button', onclick: () => lesson(k)},
            h('span.lrn-n', done.includes(k + 1) ? '✓' : String(k + 1)), h('span', h('strong', L(x.id)[0]), h('small', tx('lesson', {n: k + 1}))))))));
        page.body.scrollTop = 0;
    }

    function lesson(k, step) {
        step = step || 0;
        const x = LESSONS[k], [title, steps, task, why] = L(x.id);
        page.title.textContent = title;
        const dots = h('div.lrn-dots', [0, 1, 2].map(j => h('i' + (j === step ? '.on' : j < step ? '.past' : ''))));
        const nav = h('div.lrn-nav', h('button.btn.btn-ghost', {type: 'button', onclick: () => (step ? lesson(k, step - 1) : list())}, step ? tx('back') : tx('all')),
            step < 2 ? h('button.btn.btn-primary', {type: 'button', onclick: () => lesson(k, step + 1)}, step === 1 ? tx('exercise') : tx('next')) : null);
        if (step < 2) {
            page.body.replaceChildren(dots, h('p.lrn-text', steps[step]), board(x.fen, x.hl[step]), nav);
            return;
        }
        // The exercise: tap a white piece, then where it goes
        const live = {state: Chess.parseFEN(x.fen), sel: -1, targets: null, done: false};
        const legal = Chess.legalMoves(live.state);
        const feedback = h('p.lrn-feedback', {role: 'status'}, tx('tap'));
        const holder = h('div');
        let hint = [];
        const draw = () => holder.replaceChildren(board(x.fen, hint, live));
        live.onPick = sq => {
            if (live.done) return;
            const tgt = live.targets && live.targets.get(sq);
            if (tgt) return play(tgt);
            const own = legal.filter(m => m.from === sq);
            live.sel = own.length ? sq : -1;
            live.targets = own.length ? new Map(own.filter(m => !m.promo || m.promo === 'q').map(m => [m.to, m])) : null;
            draw();
        };
        const isRight = m => {
            if (x.accept === 'mate') {
                const o = Chess.outcome(Chess.applyMove(live.state, m));
                return !!(o && o.reason === 'checkmate');
            }
            return x.accept.includes(uci(m));
        };
        function play(m) {
            if (!isRight(m)) {
                feedback.textContent = tx('wrong');
                feedback.className = 'lrn-feedback bad';
                live.sel = -1;
                live.targets = null;
                hint = x.hl[1];
                draw();
                return;
            }
            live.done = true;
            live.state = Chess.applyMove(live.state, m);
            live.sel = -1;
            live.targets = null;
            hint = [Chess.sqName(m.from), Chess.sqName(m.to)];
            draw();
            feedback.textContent = tx('right') + ' ' + why;
            feedback.className = 'lrn-feedback ok';
            if (K()) K().lessonDone(k + 1);
            nav.replaceChildren(h('button.btn.btn-ghost', {type: 'button', onclick: list}, tx('all')),
                k < LESSONS.length - 1 ? h('button.btn.btn-primary', {type: 'button', onclick: () => lesson(k + 1)}, tx('next_lesson')) : h('button.btn.btn-primary', {type: 'button', onclick: close}, tx('done')));
        }
        const hintBtn = h('button.btn.btn-ghost.lrn-hint', {
            type: 'button', onclick: () => {
                // the piece to move: the first accepted move, or the piece that gives the mate
                const right = legal.find(isRight);
                if (right) hint = [Chess.sqName(right.from)];
                feedback.textContent = tx('hint_text');
                feedback.className = 'lrn-feedback';
                draw();
            }
        }, tx('hint'));
        page.body.replaceChildren(dots, h('p.lrn-text.lrn-task', task), holder, feedback, h('div.lrn-tools', hintBtn), nav);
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

    return {open, close, isOpen: () => !!page, LESSONS};
})();
