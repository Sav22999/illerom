const APP_VERSION = '1.8.0';

// Newest first. Each entry lists notes per language; English is the fallback.
const RELEASES = [
    {
        version: '1.8.0',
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
        version: '1.7.0',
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
        version: '1.6.0',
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
        version: '1.5.0',
        date: '2026-12-15',
        notes: {
            en: ['Sea Battle now speaks Portuguese, Chinese, Russian and Arabic too; in Arabic the page reads from right to left, while the grids keep A–J from the left'],
            it: ['Battaglia Navale ora parla anche portoghese, cinese, russo e arabo; in arabo la pagina si legge da destra a sinistra, mentre le griglie tengono A–J da sinistra'],
            es: ['Batalla Naval ahora también habla portugués, chino, ruso y árabe; en árabe la página se lee de derecha a izquierda, mientras las cuadrículas mantienen A–J desde la izquierda'],
            fr: ['La Bataille Navale parle maintenant aussi portugais, chinois, russe et arabe ; en arabe, la page se lit de droite à gauche, tandis que les grilles gardent A–J depuis la gauche'],
            de: ['Schiffe versenken spricht jetzt auch Portugiesisch, Chinesisch, Russisch und Arabisch; auf Arabisch liest sich die Seite von rechts nach links, die Gitter behalten A–J von links'],
            pt: ['A Batalha Naval agora também fala português, chinês, russo e árabe; em árabe a página é lida da direita para a esquerda, enquanto as grades mantêm A–J a partir da esquerda'],
            zh: ['海战棋现在支持葡萄牙语、中文、俄语和阿拉伯语；阿拉伯语下页面从右向左显示，而海域仍从左边开始标 A–J'],
            ru: ['Морской бой теперь говорит и на португальском, китайском, русском и арабском; на арабском страница читается справа налево, а поля по-прежнему начинаются с A слева'],
            ar: ['المعركة البحرية تتحدث الآن البرتغالية والصينية والروسية والعربية أيضًا؛ بالعربية تُقرأ الصفحة من اليمين إلى اليسار، بينما تبقى الشبكات من A إلى J بدءًا من اليسار'],
        },
    },
    {
        version: '1.4.0',
        date: '2026-12-02',
        notes: {
            en: ['Optional account (email, SavAccount or Google): experience, coins and badges, the same on every device; without one they stay on this device', '300 levels against the computer, from very easy to nightmare, a daily challenge that is the same for everyone, and Survival: one battle after another until you lose', 'At the end of a game: stars, experience and coins; a hint costs a few coins with an account', 'Online with an account: you see the username of the other captain, can add them as a friend and invite friends to a game', 'Learn: ten short lessons to reason like a captain (placing the fleet, what a hit or a sunk ship tells you, the checkerboard, hunting the big ships, where a ship is most likely), each with an exercise'],
            it: ['Account facoltativo (email, SavAccount o Google): esperienza, monete e badge, uguali su ogni dispositivo; senza account restano su questo dispositivo', '300 livelli contro il computer, da facilissimo a incubo, una sfida del giorno uguale per tutti e la Sopravvivenza: una battaglia dopo l\'altra finché non perdi', 'A fine partita: stelle, esperienza e monete; con un account un aiuto costa qualche moneta', 'Online con un account: vedi il nome utente dell\'altro capitano, puoi aggiungerlo agli amici e invitare gli amici a una partita', 'Apprendimento: dieci lezioni brevi per ragionare da capitano (schierare la flotta, cosa ti dicono un colpo a segno o una nave affondata, la scacchiera, la caccia alle navi grandi, dove è più probabile una nave), ognuna con un esercizio'],
            es: ['Cuenta opcional (email, SavAccount o Google): experiencia, monedas e insignias, iguales en todos los dispositivos; sin cuenta se quedan en este dispositivo', '300 niveles contra el ordenador, de muy fácil a pesadilla, un reto del día igual para todos y Supervivencia: una batalla tras otra hasta que pierdas', 'Al final de la partida: estrellas, experiencia y monedas; con una cuenta una pista cuesta unas monedas', 'En línea con una cuenta: ves el nombre de usuario del otro capitán, puedes añadirlo como amigo e invitar a tus amigos a una partida', 'Aprender: diez lecciones cortas para pensar como un capitán (colocar la flota, qué te dice un tocado o un barco hundido, el damero, la caza de los barcos grandes, dónde es más probable un barco), cada una con un ejercicio'],
            fr: ['Compte facultatif (e-mail, SavAccount ou Google) : expérience, pièces et badges, les mêmes sur tous tes appareils ; sans compte, ils restent sur cet appareil', '300 niveaux contre l’ordinateur, de très facile à cauchemar, un défi du jour identique pour tous et le mode Survie : une bataille après l’autre jusqu’à la défaite', 'En fin de partie : étoiles, expérience et pièces ; avec un compte, un indice coûte quelques pièces', 'En ligne avec un compte : tu vois le nom d’utilisateur de l’autre capitaine, tu peux l’ajouter en ami et inviter tes amis à une partie', 'Apprendre : dix courtes leçons pour réfléchir comme un capitaine (placer sa flotte, ce que t’apprend un touché ou un navire coulé, le damier, la chasse aux gros navires, où un navire est le plus probable), chacune avec un exercice'],
            de: ['Optionales Konto (E-Mail, SavAccount oder Google): Erfahrung, Münzen und Abzeichen, auf jedem Gerät gleich; ohne Konto bleiben sie auf diesem Gerät', '300 Level gegen den Computer, von sehr leicht bis Albtraum, eine Tagesaufgabe, die für alle gleich ist, und Überleben: eine Schlacht nach der anderen, bis du verlierst', 'Am Spielende: Sterne, Erfahrung und Münzen; mit Konto kostet ein Tipp ein paar Münzen', 'Online mit Konto: Du siehst den Benutzernamen des anderen Kapitäns, kannst ihn als Freund hinzufügen und Freunde zu einem Spiel einladen', 'Lernen: zehn kurze Lektionen, um wie ein Kapitän zu denken (die Flotte aufstellen, was ein Treffer oder ein versenktes Schiff verrät, das Schachbrett, die Jagd auf die großen Schiffe, wo ein Schiff am wahrscheinlichsten liegt), jede mit einer Übung'],
        },
    },
    {
        version: '1.3.0',
        notes: {
            en: ['Online: the clock is now per shot (30 s, 1 or 2 minutes); when it runs out, the turn passes instead of losing the game'],
            it: ["Online: l'orologio ora è per colpo (30 s, 1 o 2 minuti); quando scade il turno passa, invece di perdere la partita"],
            es: ['En línea: el reloj ahora es por disparo (30 s, 1 o 2 minutos); cuando se acaba pasa el turno, en lugar de perder la partida'],
            fr: ['En ligne : la pendule est maintenant par tir (30 s, 1 ou 2 minutes) ; quand elle s’arrête, le tour passe au lieu de perdre la partie'],
            de: ['Online: Die Uhr läuft jetzt pro Schuss (30 s, 1 oder 2 Minuten); ist sie abgelaufen, geht der Zug weiter, statt das Spiel zu verlieren'],
        },
    },
    {
        version: '1.2.0',
        notes: {
            en: ['Android app, and a shortcut to play the computer from the installed app'],
            it: ["App Android e scorciatoia per giocare contro il computer dall'app installata"],
            es: ['App para Android y acceso directo para jugar contra el ordenador desde la app instalada'],
            fr: ['Application Android et raccourci pour jouer contre l’ordinateur depuis l’app installée'],
            de: ['Android-App und Verknüpfung, um aus der installierten App gegen den Computer zu spielen'],
        },
    },
    {
        version: '1.1.0',
        notes: {
            en: ['Online: if your opponent stays disconnected for 2 minutes you win automatically; a countdown shows how long is left'],
            it: ["Online: se l'avversario resta disconnesso per 2 minuti vinci in automatico; un conto alla rovescia mostra quanto manca"],
            es: ['En línea: si tu rival sigue desconectado 2 minutos ganas automáticamente; una cuenta atrás muestra cuánto falta'],
            fr: ['En ligne : si ton adversaire reste déconnecté 2 minutes, tu gagnes automatiquement ; un compte à rebours indique le temps restant'],
            de: ['Online: Bleibt dein Gegner 2 Minuten getrennt, gewinnst du automatisch; ein Countdown zeigt die verbleibende Zeit'],
        },
    },
    {
        version: '1.0.0',
        notes: {
            en: ['First release: play a friend online, a random opponent, on the same device or against the computer (3 levels)', 'Optional rule: a hit gives you another shot', 'Five languages, light and dark theme, works offline for local games'],
            it: ['Prima versione: gioca con un amico online, con un avversario casuale, sullo stesso dispositivo o contro il computer (3 livelli)', 'Regola facoltativa: se colpisci, spari ancora', 'Cinque lingue, tema chiaro e scuro, funziona offline per le partite in locale'],
            es: ['Primera versión: juega con un amigo en línea, con un rival aleatorio, en el mismo dispositivo o contra el ordenador (3 niveles)', 'Regla opcional: si aciertas, disparas otra vez', 'Cinco idiomas, tema claro y oscuro, funciona sin conexión en las partidas locales'],
            fr: ['Première version : joue avec un ami en ligne, contre un adversaire au hasard, sur le même appareil ou contre l’ordinateur (3 niveaux)', 'Règle facultative : touché, on rejoue', 'Cinq langues, thème clair et sombre, fonctionne hors ligne pour les parties locales'],
            de: ['Erste Version: online gegen einen Freund, einen zufälligen Gegner, am selben Gerät oder gegen den Computer (3 Stufen)', 'Optionale Regel: Nach einem Treffer nochmal schießen', 'Fünf Sprachen, helles und dunkles Design, offline spielbar für lokale Spiele'],
        },
    },
];
