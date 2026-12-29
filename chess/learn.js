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
        pt: {
            title: 'Aprender', intro: 'Doze lições curtas para pensar como um jogador: quanto valem as peças, os truques que ganham material e os primeiros mates. Cada uma termina com um lance para encontrar.',
            lesson: 'Lição {n}', next: 'Avançar', back: 'Voltar', all: 'Todas as lições', exercise: 'Sua vez', close: 'Fechar', done: 'Pronto', next_lesson: 'Próxima lição',
            hint: 'Pista', hint_text: 'Mova a peça destacada.', wrong: 'Não é esse: olhe de novo as casas destacadas e tente outro lance.', right: 'Muito bem!', tap: 'Toque numa peça branca e depois na casa para onde quer movê-la.',
            L: {
                value: ['Quanto valem as peças', ['Um peão vale 1, um cavalo e um bispo 3, uma torre 5, a dama 9. O rei não tem preço: se você o perder, a partida acaba.', 'Antes de capturar, compare: quando puder pegar duas coisas, pegue a mais valiosa, se ela estiver de graça.'], 'Seu cavalo pode pegar um peão ou a dama. Qual?', 'A dama vale 9 peões, e nada a defende.'],
                mate: ['Xeque e xeque-mate', ['Xeque: o rei está atacado. Mate: ele está atacado e não tem saída, nenhuma casa para ir, nada para bloquear ou capturar.', 'Para dar mate, cubra as casas em volta do rei. Aqui seu rei já protege g7 e h7.'], 'Dê xeque-mate em um lance.', 'O rei não pode se mover, nada pode bloquear ou capturar: xeque-mate.'],
                backrank: ['A última fileira', ['Um rei atrás dos próprios peões, sem casa de fuga, corre perigo na última fileira.', 'Uma torre ou uma dama que chega a essa fileira dá mate: os peões que protegem o rei também o prendem.'], 'Dê xeque-mate na última fileira.', 'Os peões bloqueiam a fuga do rei: a torre na 8ª fileira é mate.'],
                fork: ['O garfo', ['Garfo: uma peça ataca duas ao mesmo tempo. O cavalo, que salta, é o mestre dos garfos.', 'Se uma das duas é o rei (xeque), o adversário precisa salvá-lo e perde a outra.'], 'Ataque o rei e a dama com um só lance.', 'Xeque no rei e ataque à dama: no próximo lance você pega a dama.'],
                pin: ['A cravada', ['Cravada: uma peça não pode se mover porque deixaria exposta uma peça mais valiosa atrás dela, sobretudo o rei.', 'Bispos, torres e damas cravam ao longo das suas linhas. Uma peça cravada é fraca: ataque-a de novo e você a ganha.'], 'Crave o cavalo no rei.', 'O cavalo não pode mais se mover: atrás dele está o rei.'],
                skewer: ['O espeto', ['O espeto é o contrário da cravada: você ataca a peça mais valiosa, ela sai do lugar, e você pega a que está atrás.', 'Com xeque funciona melhor: o rei precisa se mover, e a peça atrás dele está perdida.'], 'Dê xeque no rei para pegar a dama atrás dele.', 'O rei precisa sair da coluna, e a torre pega a dama.'],
                discovered: ['O ataque descoberto', ['Uma peça que se move pode abrir a linha de outra peça atrás dela: dois ataques com um só lance.', 'Aqui o cavalo esconde a linha do seu bispo até a dama. Se o cavalo se mover dando xeque, a dama não tem salvação.'], 'Mova o cavalo dando xeque e descubra o bispo.', 'O adversário precisa responder ao xeque, e seu bispo pega a dama.'],
                hanging: ['Peças de graça', ['Antes de cada lance, faça duas perguntas: o que meu adversário está ameaçando? Tem alguma coisa sem defesa?', 'Uma peça que ninguém defende está “pendurada”: pegue-a, desde que sua peça fique segura onde cair.'], 'Ganhe a peça que ninguém defende.', 'A torre estava sem defesa: uma peça de graça, e ainda com xeque.'],
                castle: ['Um bom começo', ['Na abertura: ocupe o centro com os peões, desenvolva cavalos e bispos e não mova a mesma peça duas vezes.', 'Depois faça o roque: o rei fica seguro atrás dos peões e a torre entra no jogo.'], 'Faça o roque pequeno: mova o rei duas casas em direção à torre.', 'O rei está seguro no canto e a torre está pronta para jogar.'],
                promote: ['A promoção', ['Um peão que chega à última fileira vira a peça que você escolher: quase sempre uma dama.', 'No final, cada peão é uma possível dama: avance os livres, pare os do adversário.'], 'Faça uma nova dama.', 'O peão vira dama: você está com uma dama inteira a mais.'],
                queenmate: ['Mate com dama e rei', ['A dama sozinha não dá mate: ela precisa do rei ao lado para tirar casas.', 'Empurre o rei inimigo para a borda, aproxime seu rei e então dê o mate.'], 'Seu rei protege a7 e b7: dê xeque-mate.', 'Dama e rei juntos não deixam nenhuma casa ao rei inimigo: mate.'],
                ladder: ['A escadinha', ['Duas torres dão mate mesmo sem o rei: uma controla uma fileira, a outra dá xeque na seguinte.', 'Como quem sobe uma escada, fileira após fileira, elas empurram o rei para a borda.'], 'A torre na 7ª fileira bloqueia a fuga: dê mate.', 'A 7ª fileira está fechada, a 8ª está atacada: mate com duas torres.'],
            },
        },
        zh: {
            title: '学习', intro: '十二节小课，教你像棋手一样思考：棋子的价值、赢得子力的战术，以及最基础的将杀。每节课最后都有一步棋等你找出来。',
            lesson: '第 {n} 课', next: '下一步', back: '返回', all: '全部课程', exercise: '轮到你走', close: '关闭', done: '完成', next_lesson: '下一课',
            hint: '支招', hint_text: '移动高亮的棋子。', wrong: '不是这步：再看看高亮的格子，换一步试试。', right: '干得好！', tap: '点一下白方棋子，再点要去的格子。',
            L: {
                value: ['棋子的价值', ['兵值 1 分，马和象各值 3 分，车值 5 分，后值 9 分。王是无价的：丢了王，对局就结束了。', '吃子前先比较：如果能吃两样东西，在能白吃的前提下，吃价值更高的那个。'], '你的马可以吃兵，也可以吃后。选哪个？', '后值 9 个兵，而且没有任何棋子保护它。'],
                mate: ['将军与将死', ['将军：王受到攻击。将死：王受到攻击且无路可逃，没有格子可去，也无法挡住或吃掉进攻的棋子。', '要将死对方，就要控制王周围的格子。这里你的王已经控制了 g7 和 h7。'], '一步将死。', '王无法移动，也无法挡住或吃掉进攻的棋子：将死。'],
                backrank: ['底线', ['王躲在自己的兵后面，又没有逃跑的格子，在底线上就很危险。', '车或后一旦冲到底线就能将死：保护王的兵同时也把它困住了。'], '在底线将死对方。', '兵堵住了王的退路：第 8 横线上的车将死。'],
                fork: ['捉双', ['捉双：一个棋子同时攻击两个棋子。会跳的马是捉双高手。', '如果其中一个是王（将军），对方必须先救王，另一个就保不住了。'], '一步同时攻击王和后。', '将军的同时攻击后：下一步你就能吃掉后。'],
                pin: ['牵制', ['牵制：一个棋子不能动，因为一动就会让身后更有价值的棋子暴露，尤其是王。', '象、车和后都能沿着自己的线路牵制。被牵制的棋子很弱：再攻击它一次，就能把它吃掉。'], '把马牵制在王前面。', '马再也不能动了：它身后就是王。'],
                skewer: ['串击', ['串击和牵制正好相反：先攻击价值更高的棋子，它一躲开，你就吃掉后面那个。', '配合将军效果最好：王必须移动，身后的棋子就丢了。'], '将军，然后吃掉王身后的后。', '王必须离开这条直线，车就能吃掉后。'],
                discovered: ['闪击', ['一个棋子移开后，可以让身后另一个棋子的线路打开：一步棋造成两个攻击。', '这里马挡住了你的象攻击后的线路。如果马走开的同时将军，后就保不住了。'], '马走开并将军，打开象的线路。', '对方必须应将，你的象就能吃掉后。'],
                hanging: ['白送的棋子', ['每走一步前，先问自己两个问题：对手在威胁什么？有没有没被保护的棋子？', '没有任何保护的棋子就是“送上门”的：只要你的棋子落下后是安全的，就吃掉它。'], '吃掉没人保护的棋子。', '那个车没有保护：白吃一个子，还顺带将军。'],
                castle: ['好的开局', ['开局时：用兵占据中心，出动马和象，同一个棋子不要走两次。', '然后王车易位：王躲到兵后面的安全位置，车也加入战斗。'], '短易位：把王朝车的方向移动两格。', '王在角落里很安全，车也准备好出击了。'],
                promote: ['升变', ['兵走到底线就能变成你选择的棋子：几乎总是选后。', '残局中每个兵都可能变成后：推进通路兵，拦住对方的兵。'], '变出一个新后。', '兵变成了后：你多了整整一个后。'],
                queenmate: ['后王杀王', ['后单独无法将死：需要王在旁边帮忙控制格子。', '把对方的王逼到边线，让你的王靠近，然后完成将死。'], '你的王控制着 a7 和 b7：将死对方。', '后和王联手，让对方的王无处可去：将死。'],
                ladder: ['双车杀王', ['两个车不需要王也能将死：一个控制一条横线，另一个在下一条横线上将军。', '就像爬梯子一样，一条横线接一条横线，把王逼到边线。'], '第 7 横线上的车封住了退路：将死对方。', '第 7 横线被封锁，第 8 横线受到攻击：双车将死。'],
            },
        },
        ru: {
            title: 'Обучение', intro: 'Двенадцать коротких уроков, чтобы думать как шахматист: сколько стоят фигуры, приёмы, которые выигрывают материал, и первые маты. Каждый урок заканчивается ходом, который нужно найти.',
            lesson: 'Урок {n}', next: 'Дальше', back: 'Назад', all: 'Все уроки', exercise: 'Твой ход', close: 'Закрыть', done: 'Готово', next_lesson: 'Следующий урок',
            hint: 'Подсказка', hint_text: 'Сходи подсвеченной фигурой.', wrong: 'Не этот: ещё раз посмотри на подсвеченные поля и попробуй другой ход.', right: 'Молодец!', tap: 'Нажми на белую фигуру, а затем на поле, куда её поставить.',
            L: {
                value: ['Сколько стоят фигуры', ['Пешка стоит 1, конь и слон — по 3, ладья — 5, ферзь — 9. Король бесценен: потеряешь его — партия окончена.', 'Прежде чем брать, сравни: если можно взять одно из двух, бери более ценное, если оно не защищено.'], 'Твой конь может взять пешку или ферзя. Что выберешь?', 'Ферзь стоит 9 пешек, и его никто не защищает.'],
                mate: ['Шах и мат', ['Шах: король под атакой. Мат: он под атакой, и спасения нет — ни свободного поля, ни возможности закрыться или взять атакующую фигуру.', 'Чтобы поставить мат, перекрой поля вокруг короля. Здесь твой король уже держит g7 и h7.'], 'Поставь мат в один ход.', 'Королю некуда идти, закрыться или взять нечем: мат.'],
                backrank: ['Последняя горизонталь', ['Король за своими пешками без свободного поля в опасности на последней горизонтали.', 'Ладья или ферзь, ворвавшиеся на эту горизонталь, ставят мат: пешки, которые защищают короля, его же и запирают.'], 'Поставь мат на последней горизонтали.', 'Пешки отрезают королю путь: ладья на 8-й горизонтали ставит мат.'],
                fork: ['Вилка', ['Вилка: одна фигура нападает сразу на две. Конь, который прыгает, — настоящий мастер вилок.', 'Если одна из двух — король (шах), сопернику придётся спасать его и отдать другую.'], 'Напади на короля и ферзя одним ходом.', 'Шах королю и нападение на ферзя: следующим ходом ты забираешь ферзя.'],
                pin: ['Связка', ['Связка: фигура не может уйти, потому что откроет более ценную фигуру за собой, прежде всего короля.', 'Слоны, ладьи и ферзь связывают по своим линиям. Связанная фигура слаба: напади на неё ещё раз — и выиграешь её.'], 'Свяжи коня с королём.', 'Конь больше не может ходить: за ним стоит король.'],
                skewer: ['Сквозной удар', ['Сквозной удар (рентген) — противоположность связки: ты нападаешь на более ценную фигуру, она уходит, и ты берёшь ту, что стоит за ней.', 'Лучше всего он работает с шахом: король обязан уйти, и фигура за ним пропадает.'], 'Объяви шах королю, чтобы взять ферзя за ним.', 'Король должен уйти с вертикали, и ладья берёт ферзя.'],
                discovered: ['Вскрытое нападение', ['Фигура, которая уходит, может открыть линию другой фигуры за собой: два нападения за один ход.', 'Здесь конь закрывает линию твоего слона на ферзя. Если конь уйдёт с шахом, ферзя не спасти.'], 'Сходи конём с шахом и открой слона.', 'Сопернику нужно защищаться от шаха, и твой слон берёт ферзя.'],
                hanging: ['Незащищённые фигуры', ['Перед каждым ходом задай себе два вопроса: чем угрожает соперник? Не осталось ли чего-то без защиты?', 'Фигура, которую никто не защищает, «висит»: бери её, если твоя фигура будет там в безопасности.'], 'Выиграй фигуру, которую никто не защищает.', 'Ладья была без защиты: лишняя фигура, да ещё и с шахом.'],
                castle: ['Хорошее начало', ['В дебюте займи центр пешками, выведи коней и слонов и не ходи одной фигурой дважды.', 'Потом сделай рокировку: король прячется за пешками, а ладья вступает в игру.'], 'Сделай короткую рокировку: сдвинь короля на два поля к ладье.', 'Король в безопасности в углу, а ладья готова к игре.'],
                promote: ['Превращение', ['Пешка, дошедшая до последней горизонтали, становится фигурой по твоему выбору: почти всегда ферзём.', 'В эндшпиле каждая пешка — будущий ферзь: продвигай проходные, останавливай пешки соперника.'], 'Получи нового ферзя.', 'Пешка становится ферзём: у тебя лишний ферзь.'],
                queenmate: ['Мат ферзём и королём', ['Один ферзь мат не поставит: ему нужен король рядом, чтобы отнимать поля.', 'Оттесни чужого короля к краю, подведи своего короля ближе и поставь мат.'], 'Твой король держит a7 и b7: поставь мат.', 'Ферзь и король вместе не оставляют чужому королю ни одного поля: мат.'],
                ladder: ['Лесенка', ['Две ладьи ставят мат даже без короля: одна держит горизонталь, другая шахует на следующей.', 'Как по ступенькам, горизонталь за горизонталью, они оттесняют короля к краю.'], 'Ладья на 7-й горизонтали отрезает путь: поставь мат.', '7-я горизонталь закрыта, 8-я под ударом: линейный мат двумя ладьями.'],
            },
        },
        ar: {
            title: 'تعلّم', intro: 'اثنا عشر درسًا قصيرًا لتفكر كلاعب: قيمة القطع، والحيل التي تكسب المادة، وأول أنواع الكش مات. ينتهي كل درس بنقلة عليك أن تجدها.',
            lesson: 'الدرس {n}', next: 'التالي', back: 'رجوع', all: 'كل الدروس', exercise: 'دورك', close: 'إغلاق', done: 'تم', next_lesson: 'الدرس التالي',
            hint: 'تلميح', hint_text: 'حرّك القطعة المميَّزة.', wrong: 'ليست هذه: انظر إلى المربعات المميَّزة مجددًا، وجرّب نقلة أخرى.', right: 'أحسنت!', tap: 'انقر على قطعة بيضاء، ثم على المربع الذي تريد نقلها إليه.',
            L: {
                value: ['قيمة القطع', ['البيدق يساوي 1، والحصان والفيل 3، والرخ 5، والوزير 9. أما الملك فلا يُقدَّر بثمن: إن خسرته انتهت المباراة.', 'قبل أن تأخذ، قارن: عندما يمكنك أخذ قطعتين، خذ الأثمن منهما إن كانت مجانية.'], 'يمكن لحصانك أخذ بيدق أو الوزير. أيهما تختار؟', 'الوزير يساوي 9 بيادق، ولا شيء يحميه.'],
                mate: ['الكش والكش مات', ['الكش: الملك مهدَّد. الكش مات: الملك مهدَّد ولا مهرب له، لا مربع يذهب إليه، ولا قطعة تعترض الهجوم أو تأخذ المهاجِم.', 'لتحقيق الكش مات، غطِّ المربعات المحيطة بالملك. هنا ملكك يحمي g7 وh7 بالفعل.'], 'حقّق كش مات في نقلة واحدة.', 'الملك لا يستطيع الحركة، ولا شيء يعترض أو يأخذ: كش مات.'],
                backrank: ['الصف الأخير', ['الملك الذي يقف خلف بيادقه دون مربع للهروب في خطر على الصف الأخير.', 'الرخ أو الوزير الذي يبلغ ذلك الصف يحقق الكش مات: البيادق التي تحمي الملك تحبسه أيضًا.'], 'حقّق كش مات على الصف الأخير.', 'البيادق تسد طريق هروب الملك: الرخ على الصف الثامن يحقق الكش مات.'],
                fork: ['الشوكة', ['الشوكة: قطعة واحدة تهاجم قطعتين في آن واحد. الحصان، لأنه يقفز، سيّد الشوكات.', 'إذا كانت إحداهما الملك (كش)، فعلى الخصم إنقاذه فيخسر الأخرى.'], 'هاجم الملك والوزير بنقلة واحدة.', 'كش للملك وهجوم على الوزير: في النقلة التالية تأخذ الوزير.'],
                pin: ['التثبيت', ['التثبيت: قطعة لا تستطيع الحركة لأنها ستكشف قطعة أثمن خلفها، والملك قبل كل شيء.', 'الفيلة والرخاخ والوزير تثبّت على خطوطها. القطعة المثبّتة ضعيفة: هاجمها مرة أخرى وستكسبها.'], 'ثبّت الحصان على الملك.', 'لم يعد الحصان قادرًا على الحركة: خلفه الملك.'],
                skewer: ['السيخ', ['السيخ عكس التثبيت: تهاجم القطعة الأثمن، فتبتعد، وتأخذ القطعة التي خلفها.', 'مع الكش يعمل بأفضل شكل: على الملك أن يتحرك، وتضيع القطعة التي خلفه.'], 'أعطِ الملك كش لتأخذ الوزير الذي خلفه.', 'على الملك أن يغادر العمود، فيأخذ الرخ الوزير.'],
                discovered: ['الهجوم المكشوف', ['القطعة التي تتحرك قد تكشف خط قطعة أخرى خلفها: هجومان بنقلة واحدة.', 'هنا الحصان يحجب خط فيلك نحو الوزير. إذا تحرك الحصان مع كش، فلا يمكن إنقاذ الوزير.'], 'حرّك الحصان مع كش واكشف الفيل.', 'على الخصم الرد على الكش، فيأخذ فيلك الوزير.'],
                hanging: ['قطع مجانية', ['قبل كل نقلة، اطرح سؤالين: ماذا يهدد خصمي؟ هل هناك شيء بلا حماية؟', 'القطعة التي لا يحميها أحد «معلّقة»: خذها، ما دامت قطعتك آمنة حيث تصل.'], 'اكسب القطعة التي لا يحميها أحد.', 'الرخ كان بلا حماية: قطعة مجانية، ومع كش أيضًا.'],
                castle: ['بداية جيدة', ['في الافتتاح: سيطر على المركز بالبيادق، وأخرج الأحصنة والفيلة، ولا تحرك القطعة نفسها مرتين.', 'ثم بيّت: يذهب الملك إلى الأمان خلف البيادق ويدخل الرخ اللعب.'], 'بيّت في جهة الملك: حرّك الملك مربعين نحو الرخ.', 'الملك آمن في الزاوية والرخ جاهز للعب.'],
                promote: ['الترقية', ['البيدق الذي يبلغ الصف الأخير يصبح القطعة التي تختارها: وزيرًا في أغلب الأحيان.', 'في النهايات كل بيدق وزير محتمل: ادفع البيادق الحرة، وأوقف بيادق الخصم.'], 'اصنع وزيرًا جديدًا.', 'يصبح البيدق وزيرًا: أنت متقدم بوزير كامل.'],
                queenmate: ['الكش مات بالوزير والملك', ['الوزير وحده لا يستطيع تحقيق الكش مات: يحتاج إلى الملك بجانبه ليسلب المربعات.', 'ادفع الملك المعادي إلى الحافة، وقرّب ملكك، ثم حقق الكش مات.'], 'ملكك يحمي a7 وb7: حقّق كش مات.', 'الوزير والملك معًا لا يتركان للملك المعادي أي مربع: كش مات.'],
                ladder: ['السُّلّم', ['رخّان يحققان الكش مات حتى دون الملك: أحدهما يحرس صفًا، والآخر يعطي كش على الصف التالي.', 'كأنهما يصعدان سُلّمًا، صفًا بعد صف، يدفعان الملك إلى الحافة.'], 'الرخ على الصف السابع يحرس المهرب: حقّق كش مات.', 'الصف السابع مغلق والثامن مهدَّد: كش مات برخّين.'],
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
            h('header.lrn-bar', h('button.btn.btn-ghost.lrn-back', {type: 'button', 'aria-label': tx('close'), title: tx('close'), onclick: () => (document.documentElement.dataset.installed ? back() : close())}, '‹'), title), body);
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

    /** The back gesture of the installed game: from a lesson to the list, from the list to the home. */
    const back = () => (page && page.at !== null ? list() : close());

    return {open, close, back, isOpen: () => !!page, LESSONS};
})();
