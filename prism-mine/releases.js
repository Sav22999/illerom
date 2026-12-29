const APP_VERSION = '1.10.0';

// Newest first. Each entry lists notes per language; English is the fallback.
const RELEASES = [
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
        date: '2026-12-16',
        notes: {
            en: ['The harder the level, the less the game helps you, in every mode', 'From Medium up a beam only shows its final colour, no longer which colours it picked up; once the mine is solved you see them all', 'Medium: your sketch only gets the number of beams it explains. From Hard up: no sketch check and no beam paths', 'Revealed gems: two at most on Medium, one on Hard and Expert, none on Extreme and Nightmare', 'The rules list every colour mix with its result', 'After a wrong answer, up to Medium and when you play alone, an entrance that does not agree with your sketch lights up; if you had not tried it, the beam is free'],
            it: ['Più il livello è difficile, meno il gioco ti aiuta, in tutte le modalità', 'Da Medio in su un raggio mostra solo il colore finale, non più quali colori ha preso; a miniera finita li vedi tutti', 'Medio: della bozza sai solo quanti raggi spiega. Da Difficile in su: niente controllo della bozza e niente percorso dei raggi', 'Gemme svelate: al massimo due a livello Medio, una a Difficile ed Esperto, nessuna a Estremo e Incubo', 'Le regole elencano tutti i miscugli di colori con il loro risultato', 'Dopo una risposta sbagliata, fino a Medio e quando giochi da solo, si accende un ingresso che non torna con la bozza; se non l’avevi provato, il raggio è in regalo'],
            es: ['Cuanto más difícil es el nivel, menos te ayuda el juego, en todos los modos', 'De Medio en adelante un rayo solo muestra su color final, ya no qué colores ha recogido; al terminar la mina los ves todos', 'Medio: del boceto solo sabes cuántos rayos explica. De Difícil en adelante: sin comprobación del boceto ni recorrido de los rayos', 'Gemas reveladas: dos como máximo en Medio, una en los dos niveles siguientes, ninguna en los dos últimos', 'Las reglas muestran todas las mezclas de colores con su resultado', 'Tras una respuesta incorrecta, hasta Medio y cuando juegas solo, se ilumina una entrada que no encaja con tu boceto; si no la habías probado, el rayo es de regalo'],
            fr: ['Plus le niveau est difficile, moins le jeu t’aide, dans tous les modes', 'À partir de Moyen, un rayon ne montre que sa couleur finale, et non plus les couleurs ramassées ; une fois la mine terminée, tu les vois toutes', 'Moyen : l’esquisse indique seulement combien de rayons elle explique. À partir de Difficile : ni vérification de l’esquisse ni trajet des rayons', 'Gemmes révélées : deux au maximum au niveau Moyen, une aux deux niveaux suivants, aucune aux deux derniers', 'Les règles donnent tous les mélanges de couleurs avec leur résultat', 'Après une mauvaise réponse, jusqu’à Moyen et quand tu joues seul, une entrée qui ne colle pas avec ton esquisse s’allume ; si tu ne l’avais pas essayée, le rayon est offert'],
            de: ['Je schwerer die Stufe, desto weniger hilft dir das Spiel, in allen Modi', 'Ab Mittel zeigt ein Strahl nur seine Endfarbe, nicht mehr die aufgenommenen Farben; ist die Mine beendet, siehst du sie alle', 'Mittel: Bei der Skizze erfährst du nur, wie viele Strahlen sie erklärt. Ab Schwer: keine Prüfung der Skizze und kein Strahlenweg', 'Aufgedeckte Edelsteine: höchstens zwei auf Mittel, einer auf den zwei Stufen danach, keiner auf den letzten zwei', 'Die Regeln zeigen alle Farbmischungen mit ihrem Ergebnis', 'Nach einer falschen Antwort leuchtet bis Mittel im Einzelspiel ein Eingang auf, der nicht zu deiner Skizze passt; hattest du ihn nicht ausprobiert, ist der Strahl geschenkt'],
            pt: ['Quanto mais difícil o nível, menos o jogo ajuda, em todos os modos', 'Do Médio em diante um raio mostra só a cor final, e não mais quais cores pegou; com a mina terminada você vê todas', 'Médio: do esboço você só sabe quantos raios ele explica. Do Difícil em diante: sem conferência do esboço e sem caminho dos raios', 'Gemas reveladas: no máximo duas no Médio, uma nos dois níveis seguintes, nenhuma nos dois últimos', 'As regras listam todas as misturas de cores com o resultado', 'Depois de uma resposta errada, até o Médio e jogando sozinho, acende uma entrada que não bate com o seu esboço; se você não a tinha testado, o raio é de presente'],
            zh: ['所有模式中，难度越高，游戏给的帮助越少', '从中等难度起，光束只显示最终颜色，不再显示它沾上了哪些颜色；矿洞结束后会全部显示', '中等：草图只告诉你解释了多少道光束。困难及以上：没有草图检查，也没有光束路径', '揭示宝石：中等最多两颗，其后两个难度一颗，最后两个难度不能揭示', '规则中列出所有颜色混合及其结果', '单人游戏中，中等及以下难度答错后，会亮起一个与草图不符的入口；如果你没试过它，这道光束免费赠送'],
            ru: ['Чем сложнее уровень, тем меньше помогает игра, во всех режимах', 'Начиная со среднего уровня луч показывает только итоговый цвет, а не собранные цвета; когда шахта закончена, видны все', 'Средний: об эскизе известно только, сколько лучей он объясняет. Начиная со сложного: ни проверки эскиза, ни пути лучей', 'Открытые самоцветы: не больше двух на среднем, один на двух следующих уровнях, ни одного на двух последних', 'В правилах перечислены все смеси цветов с результатом', 'После неверного ответа в одиночной игре до среднего уровня включительно загорается вход, который не сходится с эскизом; если ты его не проверял, луч — в подарок'],
            ar: ['كلما زادت صعوبة المستوى قلّت مساعدة اللعبة، في كل الأوضاع', 'من المتوسط فما فوق يُظهر الشعاع لونه النهائي فقط، لا الألوان التي التقطها؛ وعند انتهاء المنجم تراها كلها', 'المتوسط: لا تعرف من المسودة إلا عدد الأشعة التي تفسّرها. من الصعب فما فوق: لا تحقق من المسودة ولا مسارات للأشعة', 'الجواهر المكشوفة: اثنتان على الأكثر في المتوسط، وواحدة في المستويين التاليين، ولا شيء في الأخيرين', 'تعرض القواعد كل مزائج الألوان مع نتيجتها', 'بعد إجابة خاطئة، حتى المستوى المتوسط وعند اللعب منفردًا، يُضيء مدخل لا يتوافق مع مسودتك؛ وإن لم تكن قد جرّبته فالشعاع مجاني'],
        },
    },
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
