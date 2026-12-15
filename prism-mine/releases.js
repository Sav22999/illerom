const APP_VERSION = '1.7.0';

// Newest first. Each entry lists notes per language; English is the fallback.
const RELEASES = [
    {
        version: '1.7.0',
        date: '2026-12-15',
        notes: {
            en: ['Prism Mine now speaks Portuguese, Chinese, Russian and Arabic too, with the whole page from right to left in Arabic while the mine keeps its layout'],
            it: ['Prism Mine ora parla anche portoghese, cinese, russo e arabo, con tutta la pagina da destra a sinistra in arabo mentre la miniera resta com’è'],
            es: ['Prism Mine ahora también habla portugués, chino, ruso y árabe, con toda la página de derecha a izquierda en árabe mientras la mina se queda como está'],
            fr: ['Prism Mine parle maintenant aussi portugais, chinois, russe et arabe, avec toute la page de droite à gauche en arabe, la mine restant telle quelle'],
            de: ['Prism Mine spricht jetzt auch Portugiesisch, Chinesisch, Russisch und Arabisch, auf Arabisch mit der ganzen Seite von rechts nach links, während die Mine bleibt, wie sie ist'],
            pt: ['O Prism Mine agora também fala português, chinês, russo e árabe, com a página inteira da direita para a esquerda em árabe, enquanto a mina continua como está'],
            zh: ['Prism Mine 现在支持葡萄牙语、中文、俄语和阿拉伯语，阿拉伯语下整个页面从右向左显示，矿洞布局保持不变'],
            ru: ['Prism Mine теперь говорит и на португальском, китайском, русском и арабском; на арабском вся страница читается справа налево, а шахта остаётся как есть'],
            ar: ['تتحدث Prism Mine الآن البرتغالية والصينية والروسية والعربية أيضًا، والصفحة كلها من اليمين إلى اليسار بالعربية بينما يبقى المنجم كما هو'],
        },
    },
    {
        version: '1.6.0',
        date: '2026-12-02',
        notes: {
            en: ['Optional account: experience, coins, badges and friends, kept on this device even without an account', '300 Levels, from a small 6 × 6 mine with two gems to 10 × 10 mines with six gems, clear and black', 'Survival: one mine after another, harder and harder, until you give up or make a third wrong answer', 'The Mine of the day is now the daily challenge, with a leaderboard; still one counted try and a shareable result', 'The solo levels count as training; revealing a gem costs coins with an account', 'Learn: nine short lessons on how to reason, from the way a beam travels to the tricks that find the gems with fewer beams, each with a small mine to solve'],
            it: ["Account facoltativo: esperienza, monete, medaglie e amici, tenuti su questo dispositivo anche senza account", '300 Livelli, da una piccola miniera 6 × 6 con due gemme a miniere 10 × 10 con sei gemme, trasparenti e nere', 'Sopravvivenza: una miniera dopo l’altra, sempre più difficile, finché non ti arrendi o sbagli la terza risposta', 'La Miniera del giorno è ora la sfida del giorno, con la classifica; sempre un solo tentativo che conta e un risultato da condividere', 'I livelli da solo contano come allenamento; svelare una gemma costa monete con un account', 'Apprendimento: nove lezioni brevi su come ragionare, da come viaggia un raggio ai trucchi per trovare le gemme con meno raggi, ognuna con una piccola miniera da risolvere'],
            es: ['Cuenta opcional: experiencia, monedas, insignias y amigos, guardados en este dispositivo incluso sin cuenta', '300 Niveles, desde una pequeña mina 6 × 6 con dos gemas hasta minas 10 × 10 con seis gemas, transparentes y negras', 'Supervivencia: una mina tras otra, cada vez más difícil, hasta que te rindas o falles la tercera respuesta', 'La Mina del día es ahora el reto del día, con clasificación; sigue siendo un solo intento que cuenta y un resultado para compartir', 'Los niveles en solitario cuentan como entrenamiento; revelar una gema cuesta monedas con una cuenta', 'Aprender: nueve lecciones cortas sobre cómo razonar, desde cómo viaja un rayo hasta los trucos para encontrar las gemas con menos rayos, cada una con una pequeña mina que resolver'],
            fr: ['Compte facultatif : expérience, pièces, badges et amis, gardés sur cet appareil même sans compte', '300 Niveaux, d’une petite mine 6 × 6 avec deux gemmes à des mines 10 × 10 avec six gemmes, transparentes et noires', 'Survie : une mine après l’autre, de plus en plus difficile, jusqu’à ce que tu abandonnes ou donnes une troisième mauvaise réponse', 'La Mine du jour devient le défi du jour, avec un classement ; toujours un seul essai qui compte et un résultat à partager', 'Les niveaux en solo comptent comme entraînement ; révéler une gemme coûte des pièces avec un compte', 'Apprendre : neuf courtes leçons pour apprendre à raisonner, du trajet d’un rayon aux astuces pour trouver les gemmes avec moins de rayons, chacune avec une petite mine à résoudre'],
            de: ['Optionales Konto: Erfahrung, Münzen, Abzeichen und Freunde, auch ohne Konto auf diesem Gerät gespeichert', '300 Level, von einer kleinen 6 × 6-Mine mit zwei Edelsteinen bis zu 10 × 10-Minen mit sechs Edelsteinen, durchsichtig und schwarz', 'Überleben: eine Mine nach der anderen, immer schwerer, bis du aufgibst oder die dritte falsche Antwort gibst', 'Die Mine des Tages ist jetzt die Tagesaufgabe, mit Rangliste; weiterhin ein gewerteter Versuch und ein teilbares Ergebnis', 'Die Solo-Stufen zählen als Training; einen Edelstein aufdecken kostet mit Konto Münzen', 'Lernen: neun kurze Lektionen zum Nachdenken, vom Weg eines Strahls bis zu den Tricks, mit denen du die Edelsteine mit weniger Strahlen findest, jede mit einer kleinen Mine zum Lösen'],
        },
    },
    {
        version: '1.5.0',
        notes: {
            en: ['Online duel: both players get the same number of turns. If the player who started solves, the other one has one last answer to draw'],
            it: ["Duello online: entrambi hanno lo stesso numero di turni. Se chi ha iniziato risolve, l'altro ha un'ultima risposta per pareggiare"],
            es: ['Duelo en línea: los dos tienen el mismo número de turnos. Si quien empezó resuelve, el otro tiene una última respuesta para empatar'],
            fr: ['Duel en ligne : les deux joueurs ont le même nombre de tours. Si celui qui a commencé résout, l’autre a une dernière réponse pour égaliser'],
            de: ['Online-Duell: Beide haben gleich viele Züge. Löst der Startspieler, hat der andere eine letzte Antwort zum Unentschieden'],
        },
    },
    {
        version: '1.4.0',
        notes: {
            en: ['Each level has its own mine: easy 6 × 6, medium 8 × 8, hard 10 × 10', 'Online duel: the clock is now per turn; when it runs out, the turn passes'],
            it: ['Ogni livello ha la sua miniera: facile 6 × 6, medio 8 × 8, difficile 10 × 10', "Duello online: l'orologio ora è per turno; quando scade, il turno passa"],
            es: ['Cada nivel tiene su mina: fácil 6 × 6, medio 8 × 8, difícil 10 × 10', 'Duelo en línea: el reloj ahora es por turno; cuando se acaba, pasa el turno'],
            fr: ['Chaque niveau a sa mine : facile 6 × 6, moyen 8 × 8, difficile 10 × 10', 'Duel en ligne : la pendule est maintenant par tour ; quand elle s’arrête, le tour passe'],
            de: ['Jede Stufe hat ihre eigene Mine: leicht 6 × 6, mittel 8 × 8, schwer 10 × 10', 'Online-Duell: Die Uhr läuft jetzt pro Zug; ist sie abgelaufen, geht der Zug weiter'],
        },
    },
    {
        version: '1.3.0',
        notes: {
            en: ['Online duel: each player hides the gems in their own mine, like in Sea Battle, then you take turns finding the other', 'Switch between their mine and yours during the duel', 'Placing gems: drag them, tap one to rotate or remove it, drag it out to put it back; easier on phones'],
            it: ["Duello online: ognuno nasconde le gemme nella propria miniera, come a battaglia navale, poi a turno cercate quella dell'altro", 'Durante il duello passa dalla sua miniera alla tua', 'Posizionare le gemme: trascinale, tocca una gemma per ruotarla o toglierla, trascinala fuori per rimetterla nel vassoio; più comodo sul telefono'],
            es: ['Duelo en línea: cada uno esconde las gemas en su propia mina, como en la batalla naval, y luego por turnos buscáis la del otro', 'Durante el duelo cambia entre su mina y la tuya', 'Colocar gemas: arrástralas, toca una para girarla o quitarla, arrástrala fuera para devolverla; más cómodo en el móvil'],
            fr: ['Duel en ligne : chacun cache les gemmes dans sa propre mine, comme à la bataille navale, puis vous cherchez à tour de rôle celle de l’autre', 'Pendant le duel, passe de sa mine à la tienne', 'Placer les gemmes : fais-les glisser, touche-en une pour la tourner ou l’enlever, fais-la glisser dehors pour la remettre ; plus simple sur téléphone'],
            de: ['Online-Duell: Jeder versteckt die Edelsteine in seiner eigenen Mine, wie bei Schiffe versenken, dann sucht ihr abwechselnd die des anderen', 'Wechsle während des Duells zwischen seiner und deiner Mine', 'Edelsteine legen: ziehen, antippen zum Drehen oder Entfernen, hinausziehen zum Zurücklegen; einfacher am Handy'],
        },
    },
    {
        version: '1.2.0',
        notes: {
            en: ['Four new gems: rod, peak, corner and bridge', 'The rules show how each gem bounces the beam, with pictures of real beams'],
            it: ['Quattro nuove gemme: barra, vetta, angolo e ponte', 'Le regole mostrano come ogni gemma devia il raggio, con le figure di raggi veri'],
            es: ['Cuatro gemas nuevas: barra, pico, esquina y puente', 'Las reglas muestran cómo desvía el rayo cada gema, con dibujos de rayos reales'],
            fr: ['Quatre nouvelles gemmes : barre, pic, équerre et pont', 'Les règles montrent comment chaque gemme renvoie le rayon, avec des dessins de vrais rayons'],
            de: ['Vier neue Edelsteine: Stab, Gipfel, Winkel und Brücke', 'Die Regeln zeigen mit Bildern echter Strahlen, wie jeder Edelstein den Strahl lenkt'],
        },
    },
    {
        version: '1.1.0',
        notes: {
            en: ['New example game: a guided mine, step by step, that shows how beams, bounces and colours work', 'Android app and shortcuts for the installed app'],
            it: ['Nuova partita di esempio: una miniera guidata, passo dopo passo, che mostra come funzionano raggi, rimbalzi e colori', "App Android e scorciatoie per l'app installata"],
            es: ['Nueva partida de ejemplo: una mina guiada, paso a paso, que muestra cómo funcionan los rayos, los rebotes y los colores', 'App para Android y accesos directos para la app instalada'],
            fr: ['Nouvelle partie d’exemple : une mine guidée, pas à pas, qui montre comment marchent rayons, rebonds et couleurs', 'Application Android et raccourcis pour l’app installée'],
            de: ['Neues Beispielspiel: eine geführte Mine, Schritt für Schritt, die zeigt, wie Strahlen, Abpraller und Farben funktionieren', 'Android-App und Verknüpfungen für die installierte App'],
        },
    },
    {
        version: '1.0.0',
        notes: {
            en: ['First release: solo mines on three levels, the mine of the day and online duels', 'Sketch checker and beam paths to help your reasoning', 'Five languages, light and dark theme, works offline for solo games'],
            it: ['Prima versione: miniere da solo su tre livelli, la miniera del giorno e i duelli online', 'Controllo della bozza e percorso dei raggi per aiutarti a ragionare', 'Cinque lingue, tema chiaro e scuro, funziona offline per le partite da solo'],
            es: ['Primera versión: minas en solitario con tres niveles, la mina del día y duelos en línea', 'Comprobación del boceto y recorrido de los rayos para ayudarte a razonar', 'Cinco idiomas, tema claro y oscuro, funciona sin conexión en solitario'],
            fr: ['Première version : mines en solo sur trois niveaux, la mine du jour et les duels en ligne', 'Vérification de l’esquisse et trajet des rayons pour t’aider à raisonner', 'Cinq langues, thème clair et sombre, fonctionne hors ligne en solo'],
            de: ['Erste Version: Solo-Minen in drei Stufen, die Mine des Tages und Online-Duelle', 'Skizzenprüfung und Strahlenwege als Denkhilfe', 'Fünf Sprachen, helles und dunkles Design, solo auch offline spielbar'],
        },
    },
];
