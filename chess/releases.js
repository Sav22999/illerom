const APP_VERSION = '1.11.0';

// Newest first. Each entry lists its notes per language; English is the fallback.
const RELEASES = [
    {
        version: '1.11.0',
        date: '2026-12-29',
        notes: {
            en: ['The app for phones and tablets has a new home: everything on one screen, with the sections in a bar at the bottom', 'During a game everything fits on the screen without scrolling, also with the device held sideways', 'Leaving a Survival run asks first, so it is not lost by mistake'],
            it: ['L’app per telefoni e tablet ha una nuova home: tutto in una schermata, con le sezioni in una barra in basso', 'Durante la partita tutto sta nello schermo senza scorrere, anche con il dispositivo in orizzontale', 'Prima di uscire da una serie di Sopravvivenza ti viene chiesta conferma, così non la perdi per sbaglio'],
            es: ['La app para móviles y tabletas tiene un inicio nuevo: todo en una pantalla, con las secciones en una barra abajo', 'Durante la partida todo cabe en la pantalla sin desplazarse, también con el dispositivo en horizontal', 'Antes de salir de una racha de Supervivencia se te pide confirmación, para no perderla por error'],
            fr: ['L’app pour téléphones et tablettes a un nouvel accueil : tout sur un seul écran, avec les sections dans une barre en bas', 'Pendant la partie, tout tient à l’écran sans défiler, même avec l’appareil à l’horizontale', 'Avant de quitter une série de Survie, une confirmation est demandée, pour ne pas la perdre par erreur'],
            de: ['Die App für Handys und Tablets hat einen neuen Startbildschirm: alles auf einen Blick, mit den Bereichen in einer Leiste unten', 'Während des Spiels passt alles ohne Scrollen auf den Bildschirm, auch im Querformat', 'Bevor du eine Überleben-Serie verlässt, wirst du gefragt, damit sie nicht aus Versehen verloren geht'],
            pt: ['O app para celulares e tablets tem um novo início: tudo em uma única tela, com as seções em uma barra embaixo', 'Durante a partida tudo cabe na tela sem rolar, também com o aparelho na horizontal', 'Antes de sair de uma série de Sobrevivência, o jogo pede confirmação, para você não perdê-la sem querer'],
            zh: ['手机和平板应用有了全新的首页：所有内容都在一个屏幕上，各个版块位于底部栏', '游戏过程中所有内容都能完整显示在屏幕上，无需滚动，横屏时也一样', '退出生存模式前会先询问，避免误操作丢失进度'],
            ru: ['В приложении для телефонов и планшетов новый главный экран: всё на одном экране, а разделы — на панели внизу', 'Во время игры всё помещается на экране без прокрутки, в том числе когда устройство повёрнуто горизонтально', 'Перед выходом из серии «Выживание» игра спрашивает подтверждение, чтобы не потерять её случайно'],
            ar: ['لتطبيق الهواتف والأجهزة اللوحية صفحة رئيسية جديدة: كل شيء في شاشة واحدة، والأقسام في شريط بالأسفل', 'أثناء اللعب يظهر كل شيء على الشاشة دون تمرير، حتى عند وضع الجهاز أفقيًا', 'قبل مغادرة سلسلة البقاء تطلب اللعبة التأكيد حتى لا تضيع بالخطأ'],
        },
    },
    {
        version: '1.10.0',
        date: '2026-12-29',
        notes: {
            en: ['In online games you can report or block who you play with: you no longer see their messages and random games never pair you again', 'Insults in messages and names are hidden'],
            it: ['Nelle partite online puoi segnalare o bloccare chi gioca con te: non vedi più i suoi messaggi e le partite casuali non vi abbinano più', 'Gli insulti nei messaggi e nei nomi vengono nascosti'],
            es: ['En las partidas en línea puedes denunciar o bloquear a quien juega contigo: dejas de ver sus mensajes y las partidas aleatorias no os vuelven a juntar', 'Los insultos en los mensajes y en los nombres se ocultan'],
            fr: ['Dans les parties en ligne, tu peux signaler ou bloquer la personne avec qui tu joues : tu ne vois plus ses messages et les parties au hasard ne vous réunissent plus', 'Les insultes dans les messages et les noms sont masquées'],
            de: ['In Online-Spielen kannst du melden oder blockieren, mit wem du spielst: Du siehst keine Nachrichten mehr von dieser Person, und Zufallsspiele bringen euch nicht mehr zusammen', 'Beleidigungen in Nachrichten und Namen werden ausgeblendet'],
            pt: ['Nas partidas online você pode denunciar ou bloquear quem joga com você: não vê mais as mensagens da pessoa e as partidas aleatórias não juntam mais vocês', 'Os insultos nas mensagens e nos nomes são ocultados'],
            zh: ['在线对局中可以举报或屏蔽对手：不再看到对方的消息，随机对局也不会再把你们匹配到一起', '消息和名字中的辱骂内容会被隐藏'],
            ru: ['В онлайн-играх можно пожаловаться на соперника или заблокировать его: его сообщения больше не видны, и случайные игры вас больше не сведут', 'Оскорбления в сообщениях и именах скрываются'],
            ar: ['في المباريات عبر الإنترنت يمكنك الإبلاغ عن خصمك أو حظره: لن ترى رسائله بعد الآن ولن تجمعكما المباريات العشوائية مجددًا', 'تُخفى الإهانات في الرسائل والأسماء'],
        },
    },
    {
        version: '1.9.0',
        date: '2026-12-28',
        app: 'android',
        notes: {
            en: ['In the Android app: achievements on Google Play Games, to collect in your profile. They are optional: you can play without signing in'],
            it: ['Nell’app Android: gli obiettivi di Google Play Giochi, da collezionare nel tuo profilo. Sono facoltativi: puoi giocare anche senza accedere'],
            es: ['En la app de Android: logros en Google Play Juegos, para coleccionar en tu perfil. Son opcionales: puedes jugar sin iniciar sesión'],
            fr: ['Dans l’app Android : les succès de Google Play Jeux, à collectionner dans ton profil. Ils sont facultatifs : tu peux jouer sans te connecter'],
            de: ['In der Android-App: Erfolge bei Google Play Spiele, zum Sammeln in deinem Profil. Sie sind freiwillig: Du kannst auch ohne Anmeldung spielen'],
            pt: ['No app Android: conquistas no Google Play Games, para colecionar no seu perfil. São opcionais: você pode jogar sem fazer login'],
            zh: ['Android 应用新增 Google Play 游戏成就，可在个人资料中收集。此功能为可选项，不登录也能玩'],
            ru: ['В приложении для Android: достижения в Google Play Играх, которые собираются в профиле. Это необязательно: играть можно и без входа'],
            ar: ['في تطبيق أندرويد: إنجازات على ألعاب Google Play لتجمعها في ملفك الشخصي. الأمر اختياري: يمكنك اللعب بدون تسجيل الدخول'],
        },
    },
    {
        version: '1.8.0',
        date: '2026-12-15',
        notes: {
            en: ['Chess now speaks Portuguese, Chinese, Russian and Arabic too, with the whole page from right to left in Arabic'],
            it: ['Scacchi ora parla anche portoghese, cinese, russo e arabo, con tutta la pagina da destra a sinistra in arabo'],
            es: ['El ajedrez ahora también habla portugués, chino, ruso y árabe, con toda la página de derecha a izquierda en árabe'],
            fr: ['Les échecs parlent maintenant aussi portugais, chinois, russe et arabe, avec toute la page de droite à gauche en arabe'],
            de: ['Schach spricht jetzt auch Portugiesisch, Chinesisch, Russisch und Arabisch, auf Arabisch mit der ganzen Seite von rechts nach links'],
            pt: ['O xadrez agora também fala português, chinês, russo e árabe, com a página inteira da direita para a esquerda em árabe'],
            zh: ['国际象棋现在支持葡萄牙语、中文、俄语和阿拉伯语，阿拉伯语下整个页面从右向左显示'],
            ru: ['Шахматы теперь говорят и на португальском, китайском, русском и арабском; на арабском вся страница читается справа налево'],
            ar: ['الشطرنج يتحدث الآن البرتغالية والصينية والروسية والعربية أيضًا، والصفحة كلها من اليمين إلى اليسار بالعربية'],
        },
    },
    {
        version: '1.7.0',
        date: '2026-12-02',
        notes: {
            en: ['Learn: twelve lessons on how to think, from the value of the pieces to forks, pins and the first mates, each with a move to find', 'Optional account: experience, coins, badges and friends, kept even without signing up', '300 levels against the computer, each one a little stronger, starting from a real opening', 'Daily challenge: the computer’s game of the day, the same for everyone', 'Survival: one game after another against a stronger computer, until you lose or draw', 'Challenge a friend to a room straight from your friends list', 'With an account a Hint costs a few coins; the piece Tips stay free'],
            it: ['Apprendimento: dodici lezioni per ragionare, dal valore dei pezzi a forchette, inchiodature e primi matti, ognuna con una mossa da trovare', 'Account facoltativo: esperienza, monete, medaglie e amici, conservati anche senza registrarti', '300 livelli contro il computer, ognuno un po’ più forte, che partono da un’apertura vera', 'Sfida del giorno: la partita del giorno del computer, uguale per tutti', 'Sopravvivenza: una partita dopo l’altra contro un computer più forte, finché non perdi o pareggi', 'Sfida un amico in una stanza direttamente dalla lista degli amici', 'Con un account un Aiuto costa qualche moneta; i Tip sui pezzi restano gratis'],
            es: ['Aprender: doce lecciones para pensar, del valor de las piezas a horquillas, clavadas y primeros mates, cada una con una jugada que encontrar', 'Cuenta opcional: experiencia, monedas, medallas y amigos, guardados incluso sin registrarte', '300 niveles contra el ordenador, cada uno un poco más fuerte, que empiezan desde una apertura real', 'Reto del día: la partida del día del ordenador, igual para todos', 'Supervivencia: una partida tras otra contra un ordenador más fuerte, hasta que pierdas o hagas tablas', 'Reta a un amigo a una sala directamente desde tu lista de amigos', 'Con una cuenta una pista cuesta unas monedas; los consejos de las piezas siguen gratis'],
            fr: ['Apprendre : douze leçons pour réfléchir, de la valeur des pièces aux fourchettes, clouages et premiers mats, chacune avec un coup à trouver', 'Compte facultatif : expérience, pièces, badges et amis, conservés même sans inscription', '300 niveaux contre l’ordinateur, chacun un peu plus fort, qui partent d’une vraie ouverture', 'Défi du jour : la partie du jour de l’ordinateur, la même pour tout le monde', 'Survie : une partie après l’autre contre un ordinateur plus fort, jusqu’à la défaite ou la nulle', 'Défie un ami dans une salle directement depuis ta liste d’amis', 'Avec un compte un indice coûte quelques pièces ; les conseils sur les pièces restent gratuits'],
            de: ['Lernen: zwölf Lektionen zum Denken, vom Wert der Figuren über Gabeln und Fesselungen bis zu den ersten Matts, jede mit einem Zug zum Finden', 'Optionales Konto: Erfahrung, Münzen, Abzeichen und Freunde, auch ohne Anmeldung gespeichert', '300 Level gegen den Computer, jedes etwas stärker, ab einer echten Eröffnung', 'Tagesaufgabe: die Partie des Tages gegen den Computer, für alle gleich', 'Überleben: eine Partie nach der anderen gegen einen stärkeren Computer, bis du verlierst oder remis spielst', 'Fordere einen Freund direkt aus deiner Freundesliste zu einem Raum heraus', 'Mit Konto kostet ein Hinweis ein paar Münzen; die Tipps zu den Figuren bleiben kostenlos'],
        },
    },
    {
        version: '1.6.0',
        notes: {
            en: ['New Flat board: matte colours, no shadows'],
            it: ['Nuova scacchiera Piatta: colori opachi, senza ombre'],
            es: ['Nuevo tablero Plano: colores mates, sin sombras'],
            fr: ['Nouvel échiquier Plat : couleurs mates, sans ombres'],
            de: ['Neues flaches Brett: matte Farben, keine Schatten'],
        },
    },
    {
        version: '1.5.0',
        notes: {
            en: ['New light theme: choose Auto, Light or Dark'],
            it: ['Nuovo tema chiaro: scegli Auto, Chiaro o Scuro'],
            es: ['Nuevo tema claro: elige Auto, Claro u Oscuro'],
            fr: ['Nouveau thème clair : choisis Auto, Clair ou Sombre'],
            de: ['Neues helles Design: wähle Auto, Hell oder Dunkel'],
        },
    },
    {
        version: '1.4.2',
        notes: {
            en: ['On phones the chat now stays above the keyboard, so you can see what you type'],
            it: ['Sui telefoni la chat ora resta sopra la tastiera, così vedi quello che scrivi'],
            es: ['En el móvil el chat ahora queda encima del teclado, así ves lo que escribes'],
            fr: ['Sur téléphone, le chat reste maintenant au-dessus du clavier : tu vois ce que tu écris'],
            de: ['Auf dem Handy bleibt der Chat jetzt über der Tastatur, sodass du siehst, was du schreibst'],
        },
    },
    {
        version: '1.4.1',
        notes: {
            en: ['The clock now starts as soon as the game begins', 'You can play the computer with a clock too'],
            it: ['L’orologio ora parte appena inizia la partita', 'Puoi giocare contro il computer anche con l’orologio'],
            es: ['El reloj ahora empieza en cuanto comienza la partida', 'También puedes jugar contra el ordenador con reloj'],
            fr: ['La pendule démarre désormais dès le début de la partie', 'Tu peux aussi jouer contre l’ordinateur avec une pendule'],
            de: ['Die Uhr läuft jetzt ab Spielbeginn', 'Auch gegen den Computer kannst du mit Uhr spielen'],
        },
    },
    {
        version: '1.4.0',
        notes: {
            en: ['Black & white is now the default board', 'Redrawn pieces with Staunton proportions, two-step bases and a glossy finish', 'Customise on large screens: two columns with a live preview of your choices', 'Possible-move markers easier to see on dark squares'],
            it: ['La scacchiera bianco e nero è ora quella predefinita', 'Pezzi ridisegnati con proporzioni Staunton, basi a due gradini e finitura lucida', 'Personalizza su schermi grandi: due colonne con l’anteprima dal vivo delle scelte', 'Segni delle mosse possibili più visibili sulle caselle scure'],
            es: ['El tablero blanco y negro es ahora el predeterminado', 'Piezas redibujadas con proporciones Staunton, bases de dos niveles y acabado brillante', 'Personalizar en pantallas grandes: dos columnas con vista previa en directo', 'Marcas de jugadas posibles más visibles en las casillas oscuras'],
            fr: ['L’échiquier noir et blanc est désormais celui par défaut', 'Pièces redessinées aux proportions Staunton, avec socle à deux niveaux et finition brillante', 'Personnaliser sur grand écran : deux colonnes avec un aperçu en direct', 'Repères des coups possibles plus visibles sur les cases sombres'],
            de: ['Schwarz-Weiß ist jetzt das Standardbrett', 'Neu gezeichnete Figuren mit Staunton-Proportionen, zweistufigem Sockel und Glanz', 'Anpassen auf großen Bildschirmen: zwei Spalten mit Live-Vorschau', 'Markierungen möglicher Züge auf dunklen Feldern besser sichtbar'],
        },
    },
    {
        version: '1.3.0',
        notes: {
            en: ['New options in Customise: coordinates, last-move highlight, possible moves, automatic queen promotion and animation speed'],
            it: ['Nuove opzioni in Personalizza: coordinate, evidenziazione dell’ultima mossa, mosse possibili, promozione automatica a donna e velocità delle animazioni'],
            es: ['Nuevas opciones en Personalizar: coordenadas, resaltado de la última jugada, jugadas posibles, coronación automática en dama y velocidad de las animaciones'],
            fr: ['Nouvelles options dans Personnaliser : coordonnées, surlignage du dernier coup, coups possibles, promotion automatique en dame et vitesse des animations'],
            de: ['Neue Optionen unter Anpassen: Koordinaten, Hervorhebung des letzten Zugs, mögliche Züge, automatische Damenumwandlung und Animationstempo'],
        },
    },
    {
        version: '1.2.1',
        notes: {
            en: ['New black & white board', 'Player names line up with their avatar'],
            it: ['Nuova scacchiera bianco e nero', 'Nomi dei giocatori allineati all’icona'],
            es: ['Nuevo tablero blanco y negro', 'Nombres de los jugadores alineados con su icono'],
            fr: ['Nouvel échiquier noir et blanc', 'Noms des joueurs alignés avec leur icône'],
            de: ['Neues schwarz-weißes Brett', 'Spielernamen sind jetzt mit ihrem Symbol ausgerichtet'],
        },
    },
    {
        version: '1.2.0',
        notes: {
            en: ['Choose the board colours: green, brown, blue, grey, purple or coral', 'Capital letters on the board (A–H) and in the moves, which now show the piece instead of its letter'],
            it: ['Scegli il colore della scacchiera: verde, marrone, blu, grigio, viola o corallo', 'Lettere maiuscole sulla scacchiera (A–H) e nelle mosse, che ora mostrano il pezzo al posto della sua lettera'],
            es: ['Elige el color del tablero: verde, marrón, azul, gris, morado o coral', 'Letras mayúsculas en el tablero (A–H) y en las jugadas, que ahora muestran la pieza en lugar de su letra'],
            fr: ['Choisis la couleur de l’échiquier : vert, marron, bleu, gris, violet ou corail', 'Lettres majuscules sur l’échiquier (A–H) et dans les coups, qui montrent maintenant la pièce au lieu de sa lettre'],
            de: ['Wähle die Brettfarben: Grün, Braun, Blau, Grau, Lila oder Koralle', 'Großbuchstaben auf dem Brett (A–H) und in den Zügen, die jetzt die Figur statt ihres Buchstabens zeigen'],
        },
    },
    {
        version: '1.1.0',
        notes: {
            en: ['Text chat with your opponent during online games', 'Choose the piece style: Classic, Wood, Flat, Marble, Glass or Pixel', 'Redrawn pieces that are easier to read, with a new pawn', 'Captured pieces spin away with a short animation', 'With Tips on, moves you can’t play right now are shown in grey'],
            it: ['Chat testuale con l’avversario nelle partite online', 'Scegli lo stile dei pezzi: Classiche, Legno, Piatte, Marmo, Vetro o Pixel', 'Pezzi ridisegnati e più leggibili, con un nuovo pedone', 'I pezzi catturati spariscono con una breve animazione', 'Con i Tip attivi, le mosse che non puoi giocare ora sono in grigio'],
            es: ['Chat de texto con tu oponente en las partidas online', 'Elige el estilo de las piezas: Clásicas, Madera, Planas, Mármol, Cristal o Píxel', 'Piezas redibujadas y más fáciles de leer, con un peón nuevo', 'Las piezas capturadas desaparecen con una breve animación', 'Con los Consejos activos, las jugadas que no puedes hacer ahora se ven en gris'],
            fr: ['Chat écrit avec ton adversaire pendant les parties en ligne', 'Choisis le style des pièces : Classiques, Bois, Plates, Marbre, Verre ou Pixel', 'Pièces redessinées et plus lisibles, avec un nouveau pion', 'Les pièces prises disparaissent avec une courte animation', 'Avec les Conseils activés, les coups que tu ne peux pas jouer maintenant sont en gris'],
            de: ['Text-Chat mit deinem Gegner in Online-Partien', 'Wähle den Figurenstil: Klassisch, Holz, Flach, Marmor, Glas oder Pixel', 'Neu gezeichnete, besser lesbare Figuren mit einem neuen Bauern', 'Geschlagene Figuren verschwinden mit einer kurzen Animation', 'Mit aktiven Tipps erscheinen Züge, die du gerade nicht spielen kannst, in Grau'],
        },
    },
    {
        version: '1.0.0',
        notes: {
            en: ['Play a friend online with a room code, or a random opponent who speaks your language', 'Two players on the same device, with a board that turns around', 'Play the computer at three levels, with undo and hints', 'Optional clock: 5, 10 or 15 minutes per player', 'Tips: see how each piece moves, what it can capture, which moves give check and which squares are risky'],
            it: ['Gioca online con un amico tramite codice, o con un avversario casuale che parla la tua lingua', 'In due sullo stesso dispositivo, con la scacchiera che si gira', 'Gioca contro il computer su tre livelli, con annulla e suggerimenti', 'Orologio a scelta: 5, 10 o 15 minuti a testa', 'Tip: vedi come si muove ogni pezzo, cosa può catturare, quali mosse danno scacco e quali caselle sono rischiose'],
            es: ['Juega online con un amigo mediante un código, o con un oponente aleatorio que hable tu idioma', 'Dos jugadores en el mismo dispositivo, con un tablero que gira', 'Juega contra el ordenador en tres niveles, con deshacer y pistas', 'Reloj opcional: 5, 10 o 15 minutos por jugador', 'Consejos: mira cómo se mueve cada pieza, qué puede capturar, qué jugadas dan jaque y qué casillas son peligrosas'],
            fr: ['Joue en ligne avec un ami grâce à un code, ou avec un adversaire au hasard qui parle ta langue', 'À deux sur le même appareil, avec un échiquier qui se retourne', 'Joue contre l’ordinateur sur trois niveaux, avec annulation et indices', 'Pendule au choix : 5, 10 ou 15 minutes par joueur', 'Conseils : vois comment chaque pièce se déplace, ce qu’elle peut prendre, quels coups donnent échec et quelles cases sont risquées'],
            de: ['Online mit Freunden per Code oder gegen einen zufälligen Gegner, der deine Sprache spricht', 'Zu zweit an einem Gerät, mit einem Brett, das sich dreht', 'Gegen den Computer in drei Stufen, mit Zugrücknahme und Hinweisen', 'Optionale Uhr: 5, 10 oder 15 Minuten pro Spieler', 'Tipps: Sieh, wie jede Figur zieht, was sie schlagen kann, welche Züge Schach geben und welche Felder riskant sind'],
        },
    },
];
