/* Fucina — the app: home, level paths, lessons, exams, games, statistics and profile. */
(function () {
    'use strict';

    const VERSION = '1.29.1';
    /** What changed, newest first: add an entry at every release, and keep VERSION equal to the first one. */
    const RELEASES = [
        {
            v: '1.29.1',
            date: '2026-12-29',
            it: ['Nell’app accesso e registrazione stanno in una schermata anche sui telefoni piccoli e con il telefono in orizzontale'],
            en: ['In the app sign-in and sign-up fit on one screen on small phones too, and with the phone held sideways']
        },
        {
            v: '1.29.0',
            date: '2026-12-29',
            it: ['Nell’app per telefono e tablet ogni schermata ora sta al suo posto: accesso e registrazione tutti centrati, home in una schermata, pulsanti sempre a portata di pollice', 'Nell’app i corsi si aprono per categoria o per linguaggio, e Progressi riunisce statistiche, traguardi e certificati', 'Tornando indietro ritrovi il punto in cui eri; se esci a metà di un livello, di un esame o di una partita, prima te lo chiediamo', 'Negli esercizi, sotto il codice trovi i segni che sulla tastiera sono nascosti', 'La Palestra si apre subito, e le righe lunghe da riordinare non escono più dallo schermo', 'Password dimenticata: il link al modulo di contatto funziona di nuovo'],
            en: ['In the app for phones and tablets every screen now has its place: sign-in and sign-up all centred, the home in one screen, buttons always within reach of your thumb', 'In the app courses open by category or by language, and Progress brings stats, badges and certificates together', 'Going back takes you to where you were; if you leave in the middle of a level, an exam or a game, we ask first', 'In the exercises, the signs hidden in the keyboard are under the code', 'The Gym opens at once, and long lines to sort no longer stick out of the screen', 'Forgot your password: the link to the contact form works again']
        },
        {
            v: '1.28.0',
            date: '2026-11-25',
            it: ['Accesso con SavAccount', 'Se hai già un account con lo stesso indirizzo, prima di collegare Google o SavAccount ti chiediamo di confermare che sei tu', 'Metodi di accesso: nel profilo colleghi e scolleghi Google e SavAccount'],
            en: ['Sign in with SavAccount', 'If you already have an account with the same address, we ask you to confirm it is you before linking Google or SavAccount', 'Sign-in methods: link and unlink Google and SavAccount from your profile']
        },
        {
            v: '1.27.1',
            date: '2026-11-25',
            it: ['La lingua si cambia dall’intestazione, anche prima di accedere'],
            en: ['Change the language from the header, even before signing in']
        },
        {
            v: '1.27.0',
            date: '2026-11-18',
            it: ['Tutti i corsi rivisti e aggiornati: 380 nuovi livelli, da 632 a 1.012, e informazioni corrette dove erano superate o sbagliate', '5 nuovi corsi: SavComponents avanzato, C intermedio, C++ intermedio, Go intermedio e C# intermedio', 'Nella teoria gli esempi HTML si vedono anche disegnati, e nelle anteprime di SavComponents, Bootstrap e Tailwind i componenti appaiono davvero', 'I corsi mostrano il logo della loro tecnologia, quando è libero', 'Negli esercizi i controlli superati e mancati si distinguono a colpo d’occhio', 'Corretto un errore che, finito un corso, faceva salire XP e Scintille senza fine e bloccava gli esami ripetuti: i conti degli account coinvolti sono stati sistemati'],
            en: ['Every course reviewed and updated: 380 new levels, from 632 to 1,012, and facts corrected where they were outdated or wrong', '5 new courses: SavComponents advanced, intermediate C, intermediate C++, intermediate Go and intermediate C#', 'In the theory, HTML samples are also shown rendered, and in the SavComponents, Bootstrap and Tailwind previews the components really appear', 'Courses show the logo of their technology, when it is free to use', 'In exercises, passed and missed checks stand out at a glance', 'Fixed a bug that, after finishing a course, kept raising XP and Sparks without end and stalled repeated exams: the accounts involved have been put right']
        },
        {
            v: '1.26.0',
            date: '2026-11-17',
            it: ['2 nuovi corsi su SavComponents, la libreria di componenti web senza framework: base (installazione, pulsanti, card, avvisi e form) e intermedio (temi e stili, token, dialoghi, navigazione, eventi, grafici e integrazione)', 'I corsi appena arrivati hanno l’etichetta «Nuovo» e una sezione tutta loro nella home'],
            en: ['2 new courses on SavComponents, the framework-free web component library: basics (installation, buttons, cards, alerts and forms) and intermediate (themes and styles, tokens, dialogs, navigation, events, charts and integration)', 'Just-added courses carry a “New” label and get their own section on the home page']
        },
        {
            v: '1.25.1',
            date: '2026-11-16',
            it: ['Nell’app Android le notifiche arrivano anche ad app chiusa'],
            en: ['In the Android app notifications arrive even when the app is closed']
        },
        {
            v: '1.25.0',
            date: '2026-11-14',
            it: ['50 nuovi livelli: ogni corso ne ha almeno cinque, dagli assistenti AI al design, da Git a Excel', 'I corsi iniziati e non finiti sono in cima, nella home e nella pagina dei corsi, dal più recente'],
            en: ['50 new levels: every course has at least five, from AI assistants to design, from Git to Excel', 'Courses started and not finished are at the top, on the home page and the courses page, most recent first']
        },
        {
            v: '1.24.0',
            date: '2026-11-13',
            it: ['Il certificato dice in che lingua hai seguito il corso, e puoi ottenerlo in più lingue: se lo hai già in italiano, puoi fare l’esame anche in inglese', 'Nella ricerca dei corsi i linguaggi si aprono e chiudono con un pulsante; le categorie restano sempre visibili'],
            en: ['The certificate says which language you took the course in, and you can earn it in more than one: if you already have it in Italian, you can take the exam in English too', 'In the course search the languages open and close with a button; the categories stay always visible']
        },
        {
            v: '1.23.0',
            date: '2026-11-13',
            it: ['14 nuovi corsi di design: UX base, intermedio e avanzato, UX su mobile, su desktop e in realtà virtuale, UI base e intermedio, UI su mobile, pattern di interfaccia, Material Design, design per iOS, Fluent Design e Bootstrap', 'Nuovi corsi: come funzionano i motori di ricerca e i crawler, e come funzionano gli LLM', 'Nuova categoria: Design'],
            en: ['14 new design courses: UX basics, intermediate and advanced, UX on mobile, on desktop and in virtual reality, UI basics and intermediate, UI on mobile, UI design patterns, Material Design, iOS design, Fluent Design and Bootstrap', 'New courses: how search engines and crawlers work, and how LLMs work', 'New category: Design']
        },
        {
            v: '1.22.0',
            date: '2026-11-11',
            it: ['35 nuovi corsi: React, Next.js, Node.js, analisi dati con pandas, Git e GitHub, terminale Bash, Docker, Kubernetes, cloud, Go, C#, C, C++, testing, design pattern, espressioni regolari, API REST e GraphQL, Redis, algoritmi, sicurezza web e di base, accessibilità, Excel e Power BI', 'Nuovi corsi sugli strumenti AI: GitHub Copilot, Microsoft Copilot, Perplexity, editor e agenti AI, Hugging Face, AI per immagini, video e audio, Grok, Meta AI, Qwen e Apple Intelligence', 'Nuove categorie: DevOps, Sicurezza e Produttività', 'Domande più eque: la risposta giusta non è più riconoscibile perché è la più lunga', 'Esercizi meno rigidi: accettano più modi corretti di scrivere la soluzione'],
            en: ['35 new courses: React, Next.js, Node.js, data analysis with pandas, Git and GitHub, the Bash terminal, Docker, Kubernetes, cloud, Go, C#, C, C++, testing, design patterns, regular expressions, REST and GraphQL APIs, Redis, algorithms, web and everyday security, accessibility, Excel and Power BI', 'New courses on AI tools: GitHub Copilot, Microsoft Copilot, Perplexity, AI editors and agents, Hugging Face, AI for images, video and audio, Grok, Meta AI, Qwen and Apple Intelligence', 'New categories: DevOps, Security and Productivity', 'Fairer questions: the right answer no longer stands out by being the longest', 'Less rigid exercises: they accept more correct ways of writing the solution']
        },
        {
            v: '1.21.0',
            date: '2026-11-11',
            it: ['20 nuovi corsi sull’intelligenza artificiale, dal base all’avanzato: fondamenti, prompt engineering, AI responsabile, matematica, machine learning, deep learning, API, RAG, agenti e MCP, MLOps e modelli locali', 'Corsi dedicati agli assistenti: ChatGPT, Claude, Gemini, Mistral (Le Chat e Vibe), Proton Lumo e DeepSeek', 'Nuova categoria AI nei filtri dei corsi', 'Nella barra laterale, accanto a Corsi, Giochi e Certificati, compare il loro numero'],
            en: ['20 new artificial intelligence courses, from basics to advanced: fundamentals, prompt engineering, responsible AI, maths, machine learning, deep learning, APIs, RAG, agents and MCP, MLOps and local models', 'Courses on the assistants: ChatGPT, Claude, Gemini, Mistral (Le Chat and Vibe), Proton Lumo and DeepSeek', 'New AI category in the course filters', 'In the sidebar, Courses, Games and Certificates now show how many there are']
        },
        {
            v: '1.20.0',
            date: '2026-11-10',
            it: ['6 nuovi corsi sui database: MySQL, MariaDB, PostgreSQL, SQLite, SQL Server (T-SQL) e MongoDB', 'Le risposte delle domande compaiono in ordine casuale (prima la giusta era quasi sempre la prima)', 'Portale admin: gli esercizi in SQL, Python, Rust e negli altri linguaggi non diventano più HTML quando li salvi'],
            en: ['6 new database courses: MySQL, MariaDB, PostgreSQL, SQLite, SQL Server (T-SQL) and MongoDB', 'Question options now appear in random order (the right one used to be almost always first)', 'Admin portal: exercises in SQL, Python, Rust and the other languages no longer turn into HTML when you save them']
        },
        {
            v: '1.19.4',
            date: '2026-11-09',
            it: ['Immagine del profilo ancora più personalizzabile: 26 nuovi personaggi, 27 accessori, 18 cornici e 21 nuovi sfondi', 'Sezione Certificati nella barra di navigazione e «Corsi» al posto di «Percorso»', 'Nel certificato il punteggio è in decimi, e con 10 su 10 il titolo è «Certificate of completion with honours»'],
            en: ['Even more profile picture options: 26 new characters, 27 accessories, 18 frames and 21 new backgrounds', 'Certificates section in the navigation bar and “Courses” instead of “Path”', 'On the certificate the score is out of 10, and with 10 of 10 the title is “Certificate of completion with honours”']
        },
        {
            v: '1.19.2',
            date: '2026-11-08',
            it: ['Ricerca corsi: selezione multipla delle chip per categorie e linguaggi'],
            en: ['Course search: multiple selection of category and language chips']
        },
        {
            v: '1.19.1',
            date: '2026-11-08',
            it: ['Ricerca corsi: categorie e linguaggi sono chip da toccare, e la ricerca ha la sua lente'],
            en: ['Course search: categories and languages are chips to tap, and the search has its magnifier']
        },
        {
            v: '1.19.0',
            date: '2026-11-08',
            it: ['28 nuovi corsi: Tailwind CSS, Angular, Vue, Python, Java, SQL, R, Flutter, Swift, Kotlin, Rust e Vala, più un nuovo PHP avanzato', 'Il vecchio PHP avanzato ora si chiama PHP intermedio: progressi e certificati restano', 'Nel Percorso cerchi un corso, filtri per categoria (frontend, backend, mobile, dati, sistemi, desktop) e trovi i corsi raggruppati per linguaggio', 'Il tempo dell’esame finale si può impostare corso per corso dal portale admin'],
            en: ['28 new courses: Tailwind CSS, Angular, Vue, Python, Java, SQL, R, Flutter, Swift, Kotlin, Rust and Vala, plus a new Advanced PHP', 'The old Advanced PHP is now Intermediate PHP: progress and certificates stay', 'In the Path you can search for a course, filter by category (frontend, backend, mobile, data, systems, desktop) and see courses grouped by language', 'The final exam time can be set course by course from the admin portal']
        },
        {
            v: '1.18.0',
            date: '2026-11-08',
            it: ['Immagine del profilo: scegli un personaggio e uno sfondo, comprali con le Scintille dal profilo; si vedono in classifica e tra gli amici', 'Il certificato dice che si può verificare con il suo numero sul sito ufficiale di Fucina, senza indirizzo', 'Più nomi per i gradi: 14, da Scintilla a Fiamma eterna, tutti elencati nelle statistiche', 'Portale admin più comodo da telefono: barra in alto, sezioni scorrevoli e tabelle a schede'],
            en: ['Profile picture: pick a character and a background and buy them with Sparks from your profile; they show in the leaderboards and among friends', 'The certificate says it can be checked with its number on the official Fucina website, with no address', 'More grade names: 14, from Spark to Eternal flame, all listed in the stats', 'Admin portal easier on a phone: top bar, scrolling sections and tables as cards']
        },
        {
            v: '1.17.0',
            date: '2026-11-08',
            it: ['Chi si registra con email e password conferma l’indirizzo con un link: finché non lo apre l’account resta bloccato'],
            en: ['If you sign up with email and password you confirm the address with a link: until you open it the account stays locked']
        },
        {
            v: '1.16.2',
            date: '2026-11-08',
            it: ['Ogni nuovo badge dà +50 XP e +50 Scintille'],
            en: ['Every new badge gives +50 XP and +50 Sparks']
        },
        {
            v: '1.16.1',
            date: '2026-11-08',
            it: ['Laboratorio flex non blocca più il browser', 'Quattro di fila diventa un quattro in fila con le domande: risposta giusta, cade il tuo gettone verde; risposta sbagliata, il computer mette un gettone rosso. Nessun altro gettone'],
            en: ['Flex lab no longer freezes the browser', 'Four in a line becomes four in a row with questions: a right answer drops your green disc, a wrong one lets the computer drop a red disc. No other discs']
        },
        {
            v: '1.16.0',
            date: '2026-11-07',
            it: ['Quattro nuovi giochi: Tinta giusta, Duello di selettori, Laboratorio flex e Che cosa stampa?', 'Tagdoku cresce con i livelli: 4×4, poi 9×9, poi 16×16', 'La scacchiera CSS cresce con i livelli: da 3×3 fino a 10×10', 'Quattro di fila: i gettoni cadono, la colonna scelta si illumina e la fila vincente lampeggia', 'Negli esercizi «Ora tocca a te» le due metà hanno le etichette Codice e Anteprima'],
            en: ['Four new games: Right shade, Selector duel, Flex lab and What does it print?', 'Tagdoku grows with the levels: 4×4, then 9×9, then 16×16', 'The CSS board grows with the levels: from 3×3 up to 10×10', 'Four in a line: discs fall, the chosen column lights up and the winning line flashes', 'In the “Now you try” exercises the two halves are labelled Code and Preview']
        },
        {
            v: '1.15.3',
            date: '2026-11-07',
            it: ['Salti di riga: ora sposti le righe trascinandole (da telefono, dalla maniglia a sinistra); il tocco per scambiarle resta'],
            en: ['Line hop: you now move lines by dragging them (on a phone, by the handle on the left); tapping to swap still works']
        },
        {
            v: '1.15.2',
            date: '2026-11-07',
            it: ['Tagdoku: i riquadri sono separati da linee più marcate e i tag che inserisci sono blu, così non sembrano errori'],
            en: ['Tagdoku: the boxes have stronger dividing lines and the tags you enter are blue, so they no longer look like mistakes']
        },
        {
            v: '1.15.1',
            date: '2026-11-07',
            it: ['Quattro in fila: il tuo gettone è verde e una risposta sbagliata fa cadere un gettone rosso, che non è di nessuno', 'Corretto un errore grafico che allargava la colonna scelta'],
            en: ['Four in a line: your disc is green and a wrong answer drops a red disc that belongs to nobody', 'Fixed a display bug that stretched the chosen column']
        },
        {
            v: '1.15.0',
            date: '2026-11-07',
            it: ['Alla prima partita fai un giro di prova guidato, con i pezzi veri del gioco'],
            en: ['Your first game starts with a guided practice round, using the real pieces of the game']
        },
        {
            v: '1.14.0',
            date: '2026-11-07',
            it: ['Alla prima partita di ogni gioco una guida spiega come si gioca; poi la ritrovi nel pulsante ?'],
            en: ['The first time you play a game a guide explains how; then you find it under the ? button']
        },
        {
            v: '1.13.0',
            date: '2026-11-07',
            it: ['Mentre una pagina si carica ne vedi già la forma', 'Il pulsante di Google non ha più lo sfondo bianco nel tema scuro'],
            en: ['While a page loads you already see its shape', 'The Google button no longer has a white background in the dark theme']
        },
        {
            v: '1.12.1',
            date: '2026-11-07',
            it: ['I livelli superati con l’esame mostrano da 1 a 3 fuochi, in base al voto', 'Sfida del giorno e Palestra indicano il linguaggio di ogni esercizio', 'Su telefono il corso si apre sull’ultimo livello sbloccato', 'L’email dell’account non si può più modificare'],
            en: ['Levels passed with the exam show 1 to 3 fires, based on the score', 'Daily challenge and Gym show the language of each exercise', 'On phones a course opens on the last unlocked level', 'The email of the account can no longer be changed']
        },
        {
            v: '1.11.0',
            date: '2026-11-07',
            it: ['Notifiche: sfida del giorno, serie a rischio, premi e amici, ognuna attivabile dal profilo'],
            en: ['Notifications: daily challenge, streak at risk, prizes and friends, each one set from your profile']
        },
        {
            v: '1.10.0',
            date: '2026-11-07',
            it: ['Chiunque può verificare un certificato con il suo numero, senza account'],
            en: ['Anyone can verify a certificate with its number, without an account']
        },
        {
            v: '1.9.0',
            date: '2026-11-07',
            it: ['L’esame ha un tempo massimo di 15 minuti', 'Sfida del giorno cronometrata: a parità di risposte vince chi è più veloce'],
            en: ['The exam has a time limit of 15 minutes', 'Timed daily challenge: with equal answers the fastest wins']
        },
        {
            v: '1.8.0',
            date: '2026-11-07',
            it: ['Nuovo certificato: un’immagine in inglese, da salvare in PNG o PDF'],
            en: ['New certificate: an image in English, to save as PNG or PDF']
        },
        {
            v: '1.7.0',
            date: '2026-11-07',
            it: ['Superando l’esame i livelli non giocati risultano risolti: 2 stelle dal 90%, altrimenti 1', 'La terza stella si guadagna giocando il livello'],
            en: ['Passing the exam solves the levels not played: 2 stars from 90%, otherwise 1', 'The third star is earned by playing the level']
        },
        {v: '1.6.2', date: '2026-11-07', it: ['Testi dell’esame più chiari'], en: ['Clearer exam texts']},
        {
            v: '1.6.1',
            date: '2026-11-07',
            it: ['Un esame superato con il massimo non si ripete più'],
            en: ['An exam passed with full marks can no longer be repeated']
        },
        {
            v: '1.6.0',
            date: '2026-11-07',
            it: ['Favilla ti accompagna di più: in home, nei consigli delle lezioni e prima degli esami'],
            en: ['Favilla keeps you company more: at home, in lesson tips and before exams']
        },
        {
            v: '1.5.0',
            date: '2026-11-07',
            it: ['Sai già la materia? Fai subito l’esame finale di qualsiasi corso: se lo superi, il corso è finito e si aprono i successivi', 'Nuovo carattere per il codice, uguale su tutti i dispositivi'],
            en: ['Already know the subject? Take the final exam of any course right away: pass it and the course is finished and the next ones open', 'New font for code, the same on every device']
        },
        {
            v: '1.4.1',
            date: '2026-11-07',
            it: ['La firma nel profilo usa il carattere del sito dell’autore'],
            en: ['The credit in the profile uses the font of the author’s website']
        },
        {
            v: '1.4.0',
            date: '2026-11-07',
            it: ['Note di rilascio: tocca il numero di versione nel profilo', 'Nel profilo trovi chi ha creato Fucina e come sostenerla', 'A fine sfida restano solo il risultato e il pulsante per continuare', 'Il trascinamento delle righe ora funziona, con mouse e dito'],
            en: ['Release notes: tap the version number in your profile', 'Your profile shows who made Fucina and how to support it', 'At the end of a drill only the result and the continue button remain', 'Dragging lines now works, with mouse and finger']
        },
        {
            v: '1.3.0',
            date: '2026-11-07',
            it: ['Username: l’unico dato pubblico del tuo account', 'Amici: cerca, aggiungi e rimuovi', 'Classifiche della sfida del giorno, tra tutti o tra amici', 'I premi di fine giornata vanno alla sfida del giorno', 'Nuova icona'],
            en: ['Username: the only public data of your account', 'Friends: search, add and remove', 'Daily challenge rankings, among everyone or among friends', 'End-of-day prizes go to the daily challenge', 'New icon']
        },
        {
            v: '1.2.0',
            date: '2026-11-07',
            it: ['Nove nuovi corsi: JavaScript, TypeScript, PHP, HTML e CSS intermedi, Animazioni', 'Più livelli nei corsi esistenti', 'Il certificato si sblocca con le Scintille', 'Classifica giornaliera con premi', 'Grado sempre in vista e molti nuovi badge'],
            en: ['Nine new courses: JavaScript, TypeScript, PHP, intermediate HTML and CSS, Animations', 'More levels in the existing courses', 'Certificates are unlocked with Sparks', 'Daily leaderboard with prizes', 'Grade always in sight and many new badges']
        },
        {
            v: '1.1.0',
            date: '2026-11-07',
            it: ['Grafica tutta nuova con Favilla, la mascotte', 'Mappa dei livelli', 'Sfide lampo: tessere, riordina, caccia al bug, coppie, vero o falso, regola', 'Palestra: sei sfide quando vuoi'],
            en: ['A brand new look with Favilla, the mascot', 'Level map', 'Quick drills: tiles, sort it, bug hunt, pairs, true or false, tune it', 'Gym: six drills whenever you want']
        },
        {
            v: '1.0.0',
            date: '2026-11-07',
            it: ['Prima versione: corsi a livelli, quiz, esercizi, giochi, certificati e pannello admin'],
            en: ['First release: level-based courses, quizzes, exercises, games, certificates and admin portal']
        },
    ];
    const t = I18N.t;
    const {h, icon, tile, chip, btn, iconBtn, busy, toast, sheet, confirm} = UI;
    const {mascot, confetti, colour, langChip} = Fun;
    const root = document.getElementById('app');
    const LOGO = 'assets/icons/icon-192.png?v=2';
    const AUTHOR_URL = 'https://www.saveriomorelli.com/';
    const DONATE_URL = 'https://www.saveriomorelli.com/donate/';
    const CONTACT_URL = 'https://www.saveriomorelli.com/contact-me/email/';
    const DESK = matchMedia('(min-width: 960px)');
    /** Installed on a phone or a tablet (../assets/installed.js): the screens of an app instead of the pages of a site. */
    const APP = !!document.documentElement.dataset.installed;

    const S = {
        user: null,
        config: {googleClientId: ''},
        loaded: false,
        state: null,
        course: {},
        board: {type: 'daily', scope: 'all'},
        path: {q: '', cats: new Set(), fams: new Set()}
    };

    /** Names of the languages (course families) and what a course can be for. */
    const FAMILY_NAMES = {
        html: 'HTML',
        css: 'CSS',
        scss: 'SCSS',
        sass: 'Sass',
        tailwind: 'Tailwind CSS',
        js: 'JavaScript',
        ts: 'TypeScript',
        angular: 'Angular',
        vue: 'Vue',
        php: 'PHP',
        python: 'Python',
        java: 'Java',
        sql: 'SQL',
        mysql: 'MySQL',
        mariadb: 'MariaDB',
        postgresql: 'PostgreSQL',
        sqlite: 'SQLite',
        mssql: 'SQL Server',
        mongodb: 'MongoDB',
        ai: 'AI fundamentals',
        ml: 'Machine learning',
        dl: 'Deep learning',
        prompt: 'Prompt engineering',
        llm: 'LLM',
        assistants: 'AI assistants',
        react: 'React',
        next: 'Next.js',
        node: 'Node.js',
        git: 'Git',
        bash: 'Bash',
        go: 'Go',
        csharp: 'C#',
        c: 'C',
        cpp: 'C++',
        docker: 'Docker',
        kubernetes: 'Kubernetes',
        cloud: 'Cloud',
        testing: 'Testing',
        patterns: 'Design patterns',
        regex: 'Regex',
        security: 'Security',
        a11y: 'Accessibility',
        api: 'API',
        redis: 'Redis',
        algorithms: 'Algorithms',
        excel: 'Excel',
        powerbi: 'Power BI',
        search: 'Search engines',
        ux: 'UX design',
        ui: 'UI design',
        material: 'Material Design',
        ios: 'iOS design',
        fluent: 'Fluent Design',
        bootstrap: 'Bootstrap',
        savcomponents: 'SavComponents',
        r: 'R',
        flutter: 'Flutter',
        swift: 'Swift',
        kotlin: 'Kotlin',
        rust: 'Rust',
        vala: 'Vala'
    };
    const familyName = f => FAMILY_NAMES[f] ? t(FAMILY_NAMES[f]) : f.toUpperCase();
    /** The short label in the square badge of a course card. */
    const FAMILY_SHORT = {
        tailwind: 'TW',
        angular: 'NG',
        python: 'PY',
        flutter: 'FL',
        kotlin: 'KT',
        swift: 'SW',
        rust: 'RS',
        vala: 'VA',
        mysql: 'MY',
        mariadb: 'MA',
        postgresql: 'PG',
        sqlite: 'SL',
        mssql: 'MS',
        mongodb: 'MG',
        ai: 'AI',
        ml: 'ML',
        dl: 'DL',
        prompt: 'PE',
        llm: 'LLM',
        assistants: 'AS',
        react: 'RE',
        next: 'NX',
        node: 'ND',
        bash: 'SH',
        csharp: 'C#',
        docker: 'DK',
        kubernetes: 'K8S',
        cloud: 'CL',
        testing: 'QA',
        patterns: 'DP',
        regex: 'RX',
        security: 'SEC',
        a11y: 'A11Y',
        redis: 'RD',
        algorithms: 'ALG',
        excel: 'XL',
        powerbi: 'BI',
        search: 'SEO',
        material: 'M3',
        ios: 'iOS',
        fluent: 'FL2',
        bootstrap: 'BS',
        savcomponents: 'SC'
    };
    const familyShort = f => FAMILY_SHORT[f] || f.toUpperCase();
    /** Free logos (assets/icons/brands, see CREDITS.md) shown in the badge instead of the short label: by family, or by course when a family mixes brands. */
    const LOGOS = {
        html: 'html5',
        css: 'css',
        tailwind: 'tailwindcss',
        bootstrap: 'bootstrap',
        savcomponents: 'savcomponents',
        js: 'javascript',
        ts: 'typescript',
        angular: 'angular',
        react: 'react',
        next: 'nextdotjs',
        node: 'nodedotjs',
        php: 'php',
        python: 'python',
        go: 'go',
        mysql: 'mysql',
        mariadb: 'mariadb',
        postgresql: 'postgresql',
        sqlite: 'sqlite',
        mongodb: 'mongodb',
        redis: 'redis',
        r: 'r',
        flutter: 'flutter',
        swift: 'swift',
        kotlin: 'kotlin',
        rust: 'rust',
        vala: 'vala',
        c: 'c',
        cpp: 'cplusplus',
        git: 'git',
        bash: 'gnubash',
        docker: 'docker',
        kubernetes: 'kubernetes',
        material: 'materialdesign',
        ios: 'apple'
    };
    const COURSE_LOGOS = {
        'python-pandas': 'pandas',
        claude: 'claude',
        gemini: 'googlegemini',
        mistral: 'mistralai',
        lumo: 'proton',
        deepseek: 'deepseek',
        'github-copilot': 'githubcopilot',
        perplexity: 'perplexity',
        huggingface: 'huggingface',
        'meta-ai': 'meta',
        qwen: 'qwen',
        'apple-intelligence': 'apple'
    };
    /** The square badge of a course: its logo in white when there is a free one, otherwise the short label of its family. */
    const famBadge = c => {
        const logo = COURSE_LOGOS[c.id] || LOGOS[c.family];
        return logo ? h('span.fam.has-logo', {title: familyName(c.family)}, h('i.logo', {
            style: {
                webkitMaskImage: 'url(assets/icons/brands/' + logo + '.svg?v=1)',
                maskImage: 'url(assets/icons/brands/' + logo + '.svg?v=1)'
            }
        })) : h('span.fam', familyShort(c.family));
    };
    /** Courses just added, shown as new until the given day (included): a "New" chip on their cards and a spot on the home page. */
    const NEW_COURSES = {
        'savcomponents-base': '2026-12-17',
        'savcomponents-intermediate': '2026-12-17',
        'savcomponents-advanced': '2026-12-18',
        'c-intermediate': '2026-12-18',
        'cpp-intermediate': '2026-12-18',
        'go-intermediate': '2026-12-18',
        'csharp-intermediate': '2026-12-18'
    };
    const isNew = c => !!NEW_COURSES[c.id] && new Date().toLocaleDateString('sv') <= NEW_COURSES[c.id]; // 'sv' writes the local day as YYYY-MM-DD
    const CATEGORIES = [['frontend', 'Frontend'], ['backend', 'Backend'], ['mobile', 'Mobile'], ['data', 'Data'], ['systems', 'Systems'], ['desktop', 'Desktop'], ['ai', 'AI'], ['devops', 'DevOps'], ['security', 'Security'], ['productivity', 'Productivity'], ['design', 'Design']];

    const CATEGORY_ICONS = {frontend: 'web', backend: 'code', mobile: 'phone', data: 'storage', systems: 'chip', desktop: 'monitor', ai: 'sparkles', devops: 'swap', security: 'shield', productivity: 'grid', design: 'palette'};

    // ---------------------------------------------------------------- small components

    /** A profile picture (see assets/avatars.js): the chosen character and background, or the initial. */
    function avatar(name, cls, code) {
        return Avatars.render(code, name, cls);
    }

    /** My own picture, from the freshest data there is. */
    const myAvatar = () => ((S.state && S.state.user) || S.user || {}).avatar;

    function banner(tone, ic, title, text) {
        return h('div.banner.' + tone, icon(ic), h('div.b-body', h('h3', title), text ? h('p', text) : null));
    }

    function empty(title, text, action) {
        return h('div.empty', mascot('happy', 'lg'), h('strong', title), text ? h('p', text) : null, action || null);
    }

    function seg(options, value, onchange) {
        const wrap = h('div.seg', {role: 'tablist'});
        for (const [v, label] of options) {
            const b = h('button' + (v === value ? '.sel' : ''), {
                type: 'button', role: 'tab', onclick: () => {
                    wrap.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b));
                    onchange(v);
                }
            }, label);
            wrap.appendChild(b);
        }
        return wrap;
    }

    /** Levels passed with the exam: fires instead of stars, from its score. */
    function fires(n) {
        return h('span.stars.fires', {
            'aria-label': t('{n} fires out of 3: passed with the exam', {n}),
            title: t('Passed with the exam')
        }, [0, 1, 2].map(i => icon('fire', i < n ? 'on' : 'off')));
    }

    const progressMark = p => p.skipped ? fires(p.stars) : stars(p.stars);

    function stars(n, total = 3) {
        return h('span.stars', {
            'aria-label': t('{n} stars out of {total}', {
                n,
                total
            })
        }, Array.from({length: total}, (_, i) => icon('star', i < n ? 'on' : 'off')));
    }

    function difficultyDots(d) {
        const names = {1: t('Easy'), 2: t('Medium'), 3: t('Hard')};
        return h('span.diff.d' + d, {title: names[d]}, h('i'), h('i'), h('i'), h('span', names[d]));
    }

    function sparksChip() {
        return h('span.sparks', {title: t('Sparks: spend them on hints')}, icon('spark'), String(S.state ? S.state.user.points : 0));
    }

    /** The grade, always in sight: number, rank and how close the next one is. */
    function gradeChip() {
        const l = S.state.level;
        return h('a.grade.r-' + l.rankId, {
                href: '#/stats',
                title: t('Grade {n}', {n: l.level}) + ' · ' + l.rank
            }, h('b.grade-num', String(l.level)),
            h('span.grade-text', h('strong', l.rank), h('span.grade-bar', h('i', {style: {width: Math.round(l.into * 100 / l.need) + '%'}}))));
    }

    /** Text with `code`, **bold** and *italics*: built as nodes, so that tags in the lessons stay plain text. */
    function rich(text) {
        const out = [];
        const re = /`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
        let last = 0, m;
        while ((m = re.exec(text))) {
            if (m.index > last) out.push(text.slice(last, m.index));
            if (m[1] !== undefined) out.push(h('code', m[1]));
            else if (m[2] !== undefined) out.push(h('strong', m[2]));
            else out.push(h('em', m[3]));
            last = re.lastIndex;
        }
        if (last < text.length) out.push(text.slice(last));
        return out;
    }

    function codeBlock(code, lang) {
        return h('figure.code', lang ? h('figcaption', lang) : null, h('pre', h('code', colour(code))));
    }

    /**
     * Libraries that a preview page loads for the courses whose code needs them (components, frameworks). Those pages run
     * scripts, so their frame has no access to the app (sandbox without allow-same-origin): a small helper inside answers the
     * exercise checks and reports the height of the page through postMessage.
     */
    const PREVIEW_LIBS = {
        savcomponents: '<link rel="stylesheet" href="https://www.savcomponents.com/v/1.0.0/sav.css"><script src="https://www.savcomponents.com/v/1.0.0/sav.js"></script>',
        bootstrap: '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css"><script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/js/bootstrap.bundle.min.js"></script>',
        tailwind: '<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.1.13"></script>',
    };
    /** Courses whose HTML samples are shown rendered under the code, in the theory of a level. */
    const PREVIEW_FAMILIES = ['html', 'css', 'a11y', 'search', 'savcomponents', 'bootstrap', 'tailwind'];

    /**
     * The height a preview needs: the lowest edge of what is laid out in the page, plus the height of what is fixed to the
     * window (a bottom bar would otherwise cover the content). Nothing in it depends on the size of the frame, so the frame
     * can grow to it without growing again. Written in plain ES5: it also runs inside the preview pages, as text.
     */
    function previewHeight(doc) {
        var w = doc.defaultView, body = doc.body, fixed = [], bottom = 0, extra = 0, i, k;
        if (!body) return 0;
        var all = body.querySelectorAll('*');
        for (i = 0; i < all.length; i++) {
            var el = all[i], inside = false;
            for (k = 0; k < fixed.length; k++) if (fixed[k].contains(el)) inside = true;
            if (inside) continue;
            var cs = w.getComputedStyle(el);
            if (cs.display === 'none' || cs.display === 'contents' && !el.getClientRects().length) continue;
            var r = el.getBoundingClientRect();
            // Fixed to the window, or placed against it: it takes its own room below the content
            if (cs.position === 'fixed' || cs.position === 'absolute' && (!el.offsetParent || el.offsetParent === body)) {
                fixed.push(el);
                extra += r.height;
                continue;
            }
            bottom = Math.max(bottom, r.bottom + (parseFloat(cs.marginBottom) || 0));
        }
        // Text written straight in the body
        for (i = 0; i < body.childNodes.length; i++) {
            if (body.childNodes[i].nodeType !== 3 || !body.childNodes[i].textContent.trim()) continue;
            var range = doc.createRange();
            range.selectNodeContents(body.childNodes[i]);
            bottom = Math.max(bottom, range.getBoundingClientRect().bottom);
        }
        return Math.ceil(bottom + w.scrollY + (parseFloat(w.getComputedStyle(body).marginBottom) || 0) + extra);
    }

    /**
     * Images and videos of a preview whose file does not exist (the samples name files like foto.jpg) get a drawn
     * placeholder with the file name, through srcset and poster: src stays as written. keep: an exercise, whose checks read
     * the attributes, so existing srcset/poster are never touched and the placeholders come off while checks run
     * (previewMediaUndo). Plain ES5: it also runs inside the preview pages, as text.
     */
    function previewMedia(doc, keep) {
        function esc(t) {
            return String(t).slice(0, 38).replace(/[&<>"]/g, function (c) {
                return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c];
            });
        }

        function fileName(u) {
            u = String(u || '').split(',')[0].trim().split(' ')[0].split(/[?#]/)[0];
            return u.slice(u.lastIndexOf('/') + 1) || u;
        }

        function box(label, w, h, video) {
            w = Math.max(80, Math.min(640, w || 240));
            h = Math.max(50, Math.min(480, h || 150));
            var cx = w / 2, cy = h / 2 - 8;
            var icon = video ? '<circle cx="' + cx + '" cy="' + cy + '" r="18" fill="#8A87B0"/><path d="M' + (cx - 6) + ' ' + (cy - 10) + 'l16 10-16 10z" fill="#F1F0F8"/>'
                : '<path d="M' + (cx - 20) + ' ' + (cy + 12) + 'l12-15 9 10 7-7 12 12z" fill="#8A87B0"/><circle cx="' + (cx + 10) + '" cy="' + (cy - 10) + '" r="5" fill="#8A87B0"/>';
            var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">'
                + '<rect x="1" y="1" width="' + (w - 2) + '" height="' + (h - 2) + '" rx="8" fill="#F1F0F8" stroke="#C9C6E0" stroke-width="2" stroke-dasharray="6 4"/>' + icon
                + '<text x="' + cx + '" y="' + (cy + 34) + '" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" fill="#5F5C87">' + esc(label) + '</text></svg>';
            return 'data:image/svg+xml,' + encodeURIComponent(svg);
        }

        var i, imgs = doc.querySelectorAll('img:not([data-fucina-ph])');
        for (i = 0; i < imgs.length; i++) {
            var img = imgs[i];
            if (!img.complete || img.naturalWidth > 0 || !(img.getAttribute('src') || img.getAttribute('srcset'))) continue;
            if (keep && img.hasAttribute('srcset')) continue;
            var pic = img.parentNode && img.parentNode.tagName === 'PICTURE' ? img.parentNode.querySelectorAll('source') : [];
            if (keep && pic.length) continue;
            for (var k = 0; k < pic.length; k++) pic[k].removeAttribute('srcset');
            img.setAttribute('data-fucina-ph', 'srcset');
            img.setAttribute('srcset', box(img.getAttribute('alt') || fileName(img.getAttribute('src') || img.getAttribute('srcset')),
                parseInt(img.getAttribute('width'), 10), parseInt(img.getAttribute('height'), 10), false));
        }
        var vids = doc.querySelectorAll('video:not([data-fucina-ph])');
        for (i = 0; i < vids.length; i++) {
            var v = vids[i];
            if (v.readyState > 0 || !(v.error || v.networkState === 3) || keep && v.hasAttribute('poster')) continue;
            var src = v.getAttribute('src') || (v.querySelector('source[src]') ? v.querySelector('source[src]').getAttribute('src') : '');
            v.setAttribute('data-fucina-ph', 'poster');
            v.setAttribute('poster', box(fileName(src) || 'video', parseInt(v.getAttribute('width'), 10) || 320, parseInt(v.getAttribute('height'), 10) || 180, true));
        }
    }

    function previewMediaUndo(doc) {
        var els = doc.querySelectorAll('[data-fucina-ph]');
        for (var i = 0; i < els.length; i++) {
            els[i].removeAttribute(els[i].getAttribute('data-fucina-ph'));
            els[i].removeAttribute('data-fucina-ph');
        }
    }

    const PREVIEW_HELPER = '<script>(function () {'
        + 'var previewHeight = ' + previewHeight.toString() + ';'
        + 'var previewMedia = ' + previewMedia.toString() + '; var previewMediaUndo = ' + previewMediaUndo.toString() + ';'
        + 'var keep = !!window.FUCINA_KEEP, later = 0;'
        + 'function media() { clearTimeout(later); later = setTimeout(function () { previewMedia(document, keep); }, 30); }'
        + 'document.addEventListener("error", media, true);'
        + 'function size() { var h = previewHeight(document); if (h > 0) parent.postMessage({fucina: "size", h: h}, "*"); }'
        // A preview shows, it does not go anywhere: links (also inside components) and forms do nothing
        + 'document.addEventListener("click", function (e) { var p = e.composedPath ? e.composedPath() : [e.target]; for (var i = 0; i < p.length; i++) { if (p[i].hasAttribute && p[i].hasAttribute("href")) { e.preventDefault(); return; } } }, true);'
        + 'document.addEventListener("submit", function (e) { e.preventDefault(); }, true);'
        // Components draw themselves after the load, and icons arrive later still: measure again for a few seconds, then on every change
        + 'addEventListener("load", function () { previewMedia(document, keep); size(); var n = 0, id = setInterval(function () { size(); if (++n > 12) clearInterval(id); }, 500);'
        + ' if (window.ResizeObserver) new ResizeObserver(size).observe(document.body); });'
        + 'addEventListener("message", function (e) { var d = e.data; if (!d || d.fucina !== "checks") return; previewMediaUndo(document);'
        + ' parent.postMessage({fucina: "checks", id: d.id, results: d.checks.map(function (ch) { try { var el = document.querySelector(ch.sel); if (!el) return false;'
        + ' if (ch.prop) return getComputedStyle(el).getPropertyValue(ch.prop).trim() === ch.value; return !ch.text || el.textContent.indexOf(ch.text) >= 0; } catch (x) { return false; } })}, "*"); previewMedia(document, keep); });'
        + '})();<\/script>';
    const previewScripted = family => !!PREVIEW_LIBS[family];
    /** The page of a preview: the code as it is, or, for a course with a library, the library and the helper first. */
    const previewPage = (family, body, exercise) => previewScripted(family)
        ? '<!doctype html><meta charset="utf-8">' + (exercise ? '<script>window.FUCINA_KEEP = true<\/script>' : '') + PREVIEW_HELPER + PREVIEW_LIBS[family] + body : body;

    function previewFrame(family, cls, exercise) {
        const frame = h('iframe.preview' + (cls ? '.' + cls : ''), {
            sandbox: previewScripted(family) ? 'allow-scripts' : 'allow-same-origin',
            title: t('Preview')
        });
        // Without scripts inside, the app itself keeps links from opening pages in the preview and draws the missing media
        // (with scripts, the helper does it)
        if (!previewScripted(family)) frame.addEventListener('load', () => {
            try {
                const doc = frame.contentDocument;
                doc.addEventListener('click', e => {
                    if (e.target.closest && e.target.closest('[href]')) e.preventDefault();
                }, true);
                let later = 0;
                doc.addEventListener('error', () => {
                    clearTimeout(later);
                    later = setTimeout(() => previewMedia(doc, !!exercise), 30);
                }, true);
                previewMedia(doc, !!exercise);
            } catch (e) { /* nothing to hold back */
            }
        });
        return frame;
    }

    /** The checks with a selector, answered by the helper inside a frame with scripts (false when it does not answer). */
    function frameChecks(frame, checks) {
        if (!checks.length) return Promise.resolve([]);
        const id = Math.random().toString(36).slice(2);
        return new Promise(resolve => {
            const done = results => {
                removeEventListener('message', on);
                clearTimeout(timer);
                resolve(results);
            };
            const on = e => {
                if (e.source === frame.contentWindow && e.data && e.data.fucina === 'checks' && e.data.id === id) done(e.data.results);
            };
            const timer = setTimeout(() => done(checks.map(() => false)), 4000);
            addEventListener('message', on);
            frame.contentWindow.postMessage({fucina: 'checks', id, checks}, '*');
        });
    }

    /** A sample of the theory, rendered: only when it shows something (not a page head, not "…" alone). */
    function samplePreview(code, family) {
        const visible = code.replace(/<head[\s\S]*?<\/head>|<!--[\s\S]*?-->|<!doctype[^>]*>|<\/?(html|head|body)\b[^>]*>|<(title|script|style)\b[\s\S]*?<\/\2>|<(meta|link|base)\b[^>]*>/gi, '').replace(/[\s…]+/g, '');
        if (!visible) return null;
        const frame = previewFrame(family, 'sample');
        // It starts low and grows to its content: the page height cannot be read smaller than the frame itself
        const fit = px => frame.style.height = Math.max(40, Math.min(560, px)) + 'px';
        if (previewScripted(family)) {
            const on = e => {
                if (!frame.isConnected && frame.dataset.shown) return removeEventListener('message', on);
                if (e.source === frame.contentWindow && e.data && e.data.fucina === 'size' && e.data.h > 0) fit(e.data.h);
            };
            addEventListener('message', on);
        } else frame.addEventListener('load', () => {
            try {
                const doc = frame.contentDocument;
                const measure = () => {
                    const px = previewHeight(doc);
                    if (px > 0) fit(px);
                };
                measure();
                // Images and fonts arrive later and change the height
                if (window.ResizeObserver && doc.body) new ResizeObserver(measure).observe(doc.body);
                doc.querySelectorAll('img').forEach(img => img.addEventListener('load', measure));
            } catch (e) { /* the frame cannot be read: it keeps its height */
            }
        });
        frame.srcdoc = previewPage(family, code);
        frame.dataset.shown = '1';
        return h('div.sample-preview', h('span.pane-label', icon('eye'), t('Preview')), frame);
    }

    /** What a code sample shows rendered under it: its demo page (with the sample's rules, for CSS), or the sample itself for HTML in the web courses. */
    function sampleOf(b, family) {
        if (b.demo) return samplePreview((b.lang === 'css' ? `<style>${b.code}</style>\n` : '') + b.demo, family);
        return b.lang === 'html' && PREVIEW_FAMILIES.includes(family) ? samplePreview(b.code, family) : null;
    }

    /** A figure of the theory: an SVG drawing shown as an image, so nothing in it can run; its animations stop for those who reduce motion. */
    function figure(b) {
        if (!b.svg) return null;
        return h('figure.fig', h('img', {
                src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(b.svg),
                alt: b.alt || '',
                loading: 'lazy',
                decoding: 'async'
            }),
            b.caption ? h('figcaption', rich(b.caption)) : null);
    }

    const certUrl = code => `certificate.php?c=${code}&lang=${I18N.lang}`;
    /** The name of a language a course was taken in, written in the language in use. */
    const langName = code => ({it: t('Italian'), en: t('English')})[code] || String(code).toUpperCase();
    const certsOf = c => c.certificates || (c.certificate ? [c.certificate] : []);

    let deviceChecked = false;

    function applyState(d) {
        S.state = d;
        S.user = d.user;
        showSparks();
        if (!deviceChecked && d.user) {
            deviceChecked = true;
            refreshNativeDevice();
        }
    }

    /** The counter in the app bar stays on screen while the content below it changes. */
    function showSparks() {
        document.querySelectorAll('.sparks').forEach(x => x.lastChild.textContent = S.state.user.points);
        document.querySelectorAll('.grade').forEach(x => x.replaceWith(gradeChip()));
    }

    /**
     * The addresses one came through, like the history of the browser (each entry knows its place in it): a way back goes
     * back there instead of adding a page, and what is finished is not a place to come back to.
     */
    const here = () => location.hash || '#/home';
    let trail = [];
    let held = null; // see hold()

    /** After a change of address: true when it was a step in the history. */
    function track() {
        const at = history.state && history.state.fcAt;
        const known = Number.isInteger(at);
        const place = known ? at : trail.replacing ? trail.length - 1 : trail.length;
        trail = trail.slice(0, place);
        trail[place] = here();
        if (!known) history.replaceState({fcAt: place}, '');
        return known;
    }

    track();

    function swap(to) {
        if (to === here()) return;
        trail.replacing = true;
        location.replace(to);
    }

    const go = path => {
        const to = '#/' + path;
        const leave = () => {
            if (trail[trail.length - 2] === to) history.back();
            else if (FULL_SCREEN.includes(route().name)) swap(to);
            else location.hash = to;
        };
        if (!held) return leave();
        held.done = leave;
        history.back(); // first the entry of hold(), see popstate
    };

    /** The arrow of the inner screens: in the app the screen one came from, on the site the one above. */
    function goBack(up) {
        if (askToLeave(up)) return;
        if (APP && !held && trail.length > 1) history.back();
        else go(up);
    }

    /** The bar at the bottom of the app: from any section the way back is the home, and the section on show goes back to its top. */
    function goTab(name) {
        const to = '#/' + name;
        if (to === here()) return window.scrollTo({top: 0, behavior: 'smooth'});
        if (name === 'home' && trail.length > 1 && trail[0] === to) return history.go(1 - trail.length);
        if (trail.length > 1) swap(to);
        else location.hash = to;
    }

    /**
     * In the app, something started and not finished (a lesson, an exam, a game): the way back asks before losing it.
     * An entry with the same address takes the back gesture; release() once it is finished.
     */
    function hold(up, title, text) {
        if (!APP) return;
        if (held) return void Object.assign(held, {up, title, text, over: false}); // played again
        held = {up, title, text};
        history.pushState({fcHold: true}, '');
    }

    function release() {
        if (held) held.over = true;
    }

    /** True when the question has been asked: a yes goes on to that screen. */
    function askToLeave(path) {
        if (!held || held.over) return false;
        const now = held;
        confirm(now.title, now.text, t('Leave')).then(ok => {
            if (!ok || held !== now) return;
            now.over = true;
            setTimeout(() => go(path), 260); // once the sheet has given its history entry back
        });
        return true;
    }

    window.addEventListener('popstate', () => {
        if (!held) return;
        const now = held;
        if (now.done || now.over) {
            held = null;
            return now.done ? now.done() : go(now.up);
        }
        history.pushState({fcHold: true}, '');
        askToLeave(now.up);
    });
    document.addEventListener('click', e => { // the side bar of the tablets
        const a = held && e.target.closest && e.target.closest('a[href^="#/"]');
        if (!a) return;
        e.preventDefault();
        const path = a.getAttribute('href').slice(2);
        if (!askToLeave(path)) go(path);
    }, true);

    /** What a server response has earned: XP, a new rank and badges. */
    function celebrate(d) {
        if (d.xp > 0) toast(t('+{n} XP and Sparks', {n: d.xp}), 'ok');
        if ((d.newBadges || []).length) {
            const s = sheet({
                title: d.newBadges.length > 1 ? t('{n} new badges!', {n: d.newBadges.length}) : t('New badge!'),
                body: [h('div.badge-won', d.newBadges.map(b => h('div.badge.on', tile('icon', b.icon), h('strong', b.title), h('span', b.desc)))),
                    // Each badge pays XP and Sparks (see xp_badge in the settings)
                    d.newBadges.some(b => b.reward) ? h('p.gain', icon('spark'), t('+{n} XP and Sparks', {n: d.newBadges.reduce((s, b) => s + (b.reward || 0), 0)})) : null],
                actions: [btn(t('Great!'), {onclick: () => s.close()})]
            });
        }
        if (d.levelUp) {
            confetti();
            const s = sheet({
                title: t('Grade {n}!', {n: d.levelUp.level}),
                body: [h('div.levelup', mascot('wow', 'lg'), h('p', t('You are now: {rank}', {rank: d.levelUp.rank})))],
                actions: [btn(t('Keep forging'), {onclick: () => s.close()})]
            });
        }
    }

    // ---------------------------------------------------------------- routing and shell

    function route() {
        const parts = (location.hash.replace(/^#\/?/, '') || 'home').split('/').map(decodeURIComponent);
        return {name: parts[0], a: parts[1], b: parts[2]};
    }

    function bottomNav(active) {
        const tab = (name, label, ic) => h('a' + (active === name ? '.active' : ''), {
            href: '#/' + name,
            'aria-current': active === name ? 'page' : null,
            onclick: APP ? e => {
                e.preventDefault();
                goTab(name);
            } : null
        }, h('span.pill', icon(ic)), label);
        // An app has five sections at most: certificates are with the statistics (see progressTabs)
        if (APP) {
            if (active === 'certificates') active = 'stats';
            return h('nav.bottomnav', {'aria-label': t('Sections')}, tab('home', t('Home'), 'home'), tab('path', t('Courses'), 'book'), tab('games', t('Games'), 'game'), tab('board', t('Ranking'), 'trophy'), tab('stats', t('Progress'), 'stats'));
        }
        return h('nav.bottomnav', {'aria-label': t('Sections')}, tab('home', t('Home'), 'home'), tab('path', t('Courses'), 'book'), tab('games', t('Games'), 'game'), tab('board', t('Ranking'), 'trophy'), tab('certificates', t('Certificates'), 'cert'), tab('stats', t('Stats'), 'stats'));
    }

    /** In the app with the bar at the bottom: statistics and certificates, two halves of one section. */
    function progressTabs(at) {
        if (!APP || DESK.matches) return null;
        return seg([['stats', t('Stats')], ['certificates', t('Certificates')]], at, v => swap('#/' + v));
    }

    function sideNav(active) {
        // count: a small label after the name (how many courses and games there are, how many certificates are earned)
        const link = (name, label, ic, count = null) => h('a.sn-link' + (active === name ? '.active' : ''), {
                href: '#/' + name,
                'aria-current': active === name ? 'page' : null
            },
            icon(ic), h('span', label), count === null ? null : h('b.sn-badge', {'aria-label': t('{n} items', {n: count})}, String(count)));
        const st = S.state;
        return h('nav.sidenav', {'aria-label': t('Sections')},
            h('a.sn-brand', {href: '#/home'}, h('img', {src: LOGO, alt: ''}), h('strong', 'Fucina')),
            S.state ? gradeChip() : null,
            h('div.sn-links', link('home', t('Home'), 'home'), link('path', t('Courses'), 'book', st ? st.courses.length : null), link('games', t('Games'), 'game', st ? st.games.length : null),
                link('board', t('Ranking'), 'trophy'), link('certificates', t('Certificates'), 'cert', st ? st.courses.reduce((n, c) => n + certsOf(c).length, 0) : null), link('stats', t('Stats'), 'stats')),
            h('div.grow'),
            S.user.role >= 5 ? h('a.sn-link', {href: 'admin.html'}, icon('shield'), h('span', t('Admin portal'))) : null,
            h('a.sn-user' + (active === 'profile' ? '.active' : ''), {href: '#/profile'}, avatar(S.user.name, 'sm', myAvatar()), h('span', S.user.name)));
    }

    const TAB_OF = {
        courses: 'path',
        course: 'path',
        lesson: 'path',
        exam: 'path',
        daily: 'home',
        gym: 'home',
        game: 'games',
        play: 'games',
        friends: 'board',
        badges: 'stats'
    };
    const FULL_SCREEN = ['lesson', 'exam', 'daily', 'gym', 'play'];

    /** The shape of the page that is on its way, shown only when the data take a moment to arrive. */
    function skeleton(name) {
        const sk = (cls, style) => h('span.skeleton.' + cls, style ? {style} : null);
        const cards = n => Array.from({length: n}, () => h('div.sk-block', sk('sk-tile'), h('div.sk-body', sk('sk-title'), sk('sk-line.w-60'))));
        let body;
        if (name === 'course' && !DESK.matches) body = [sk('sk-line.w-80'), h('div.sk-trail', [50, 74, 62, 36, 28].map(x => sk('sk-node', {left: x + '%'})))];
        else if (name === 'course') body = [h('div.sk-row4', [1, 2, 3, 4].map(() => sk('sk-stat'))), cards(6)];
        else if (name === 'board' || name === 'friends') body = [sk('sk-hero'), sk('sk-seg'), Array.from({length: 5}, () => sk('sk-row'))];
        else if (FULL_SCREEN.includes(name)) body = [sk('sk-progress'), sk('sk-title.w-80'), Array.from({length: 4}, () => sk('sk-option'))];
        else body = [sk('sk-hero'), cards(3)];
        return h('div.sk-page', {'aria-busy': 'true', 'aria-label': t('Loading')}, body);
    }

    function showSkeleton(name) {
        const tab = TAB_OF[name] || name;
        const content = h('div.content', h('header.appbar' + (FULL_SCREEN.includes(name) ? '.small' : ''), h('div.titles', h('span.skeleton.sk-heading'))), h('main.view', skeleton(name)));
        if (!FULL_SCREEN.includes(name)) content.appendChild(bottomNav(tab));
        root.replaceChildren(sideNav(tab), content);
    }

    /** The language of the app, from the header of every main screen and of the sign-in. */
    function langPill(cls) {
        const label = t('Language') + ': ' + (I18N.langs.find(l => l[0] === I18N.lang) || [, I18N.lang])[1];
        return h('button.lang-pill' + (cls || ''), {
            type: 'button', title: label, 'aria-label': label, 'aria-haspopup': 'menu',
            onclick: () => UI.actionSheet(I18N.langs.map(([k, name]) => ({
                icon: 'globe',
                label: name,
                selected: k === I18N.lang,
                onclick: () => {
                    if (k !== I18N.lang) I18N.set(k);
                }
            })), t('Language'))
        }, icon('globe'), h('span', I18N.lang.toUpperCase()));
    }

    async function render() {
        if (!S.user) return renderAuth();
        if (!S.loaded) {
            root.replaceChildren(UI.skeletonScreen());
            return;
        }
        if (!S.state.user.username) return renderUsername();
        const r = route();
        const waiting = setTimeout(() => {
            if (route().name === r.name) showSkeleton(r.name);
        }, 180);
        const views = {
            home: viewHome,
            path: viewPath,
            courses: viewPath,
            course: viewCourse,
            lesson: viewLesson,
            exam: viewExam,
            daily: viewDaily,
            gym: viewGym,
            board: viewBoard,
            friends: viewFriends,
            games: viewGames,
            game: viewGame,
            play: viewPlay,
            certificates: viewCertificates,
            stats: viewStats,
            badges: viewBadges,
            profile: viewProfile
        };
        let v;
        try {
            v = await (views[r.name] || viewHome)(r.a, r.b);
        } catch (e) {
            v = {title: t('Something went wrong'), body: banner('error', 'warning', e.message), back: 'home'};
        }
        clearTimeout(waiting);
        if (route().name !== r.name) return; // the user has moved on while this was loading
        const bar = v.back
            ? h('header.appbar.small', iconBtn('back', t('Back'), () => goBack(v.back)), h('div.titles', h('h1', v.title)), S.state && !(APP && v.nav === false) ? gradeChip() : null, S.state ? sparksChip() : null, v.actions || [])
            : h('header.appbar', h('div.titles', h('h1', v.title)), gradeChip(), sparksChip(), v.actions || [], APP ? null : langPill(), // in the app the language is in the profile
                h('button.avatar-btn', {
                    type: 'button',
                    'aria-label': t('Profile and settings'),
                    onclick: () => go('profile')
                }, avatar(S.user.name, '', myAvatar())));
        const nav = v.nav !== false;
        const main = h('main.view' + (!nav ? '.no-nav' : '.no-fab'), v.body);
        const content = h('div.content', bar, main);
        if (nav) content.appendChild(bottomNav(v.tab));
        root.replaceChildren(sideNav(v.tab), content);
        document.title = (v.title ? v.title + ' · ' : '') + 'Fucina';
        // Back from an inner screen the list is where it was left
        const again = returned && spots.get(here());
        returned = false;
        drawn = here();
        window.scrollTo(0, again || 0);
        if (v.after && !again) setTimeout(v.after, 60);
    }

    let drawn = ''; // the address on show
    let returned = false; // it is a step back
    const spots = new Map(); // how far each address was scrolled
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

    async function refresh() {
        applyState(await Api.get('state'));
    }

    /** Every grade name and the level that opens it: the ones reached are lit, the current one stands out. */
    function gradeLadder() {
        const level = S.state.level.level;
        const ranks = S.state.ranks || [];
        const current = ranks.filter(r => r.from <= level).pop();
        return h('details.card.pad.ladder', h('summary', t('All grades'), h('span.muted', ` · ${ranks.filter(r => r.from <= level).length}/${ranks.length}`)),
            h('ol', ranks.map(r => h('li.r-' + r.id + (r.from <= level ? '.reached' : '') + (r === current ? '.now' : ''),
                h('b', String(r.from)), h('span', r.name), r === current ? chip(t('You are here'), 'ok') : null))));
    }

    // ---------------------------------------------------------------- home

    function rankCard() {
        const l = S.state.level;
        return h('section.rank.r-' + l.rankId, h('div.medal', h('small', t('Grade')), h('b', String(l.level))),
            h('div.rank-body',
                h('div.rank-top', h('div.grow', h('span.rank-label', t('Your grade')), h('strong', l.rank)),
                    h('div.streak' + (S.state.practicedToday ? '.lit' : ''), {title: t('Days in a row')}, icon('fire'), h('b', String(S.state.user.streak)))),
                h('div.bar', {
                    role: 'progressbar',
                    'aria-valuenow': l.into,
                    'aria-valuemax': l.need
                }, h('i', {style: {width: Math.round(l.into * 100 / l.need) + '%'}})),
                h('p.rank-xp', t('{n} XP to the next grade', {n: l.need - l.into}))));
    }

    /** Courses started and not finished yet (no exam passed), the most recently played first. */
    function startedCourses() {
        return S.state.courses.filter(c => c.done > 0 && c.done < c.lessons && !c.examScore)
            .sort((a, b) => String(b.lastAt || '').localeCompare(String(a.lastAt || '')));
    }

    /** The next thing to do: the course played last, else the first open course with lessons left. */
    function nextStep() {
        return startedCourses()[0] || S.state.courses.find(c => !c.locked && !c.examScore && c.done < c.lessons) || S.state.courses.find(c => !c.locked && !certsOf(c).length);
    }

    /** A row of the courses in progress, small cards sliding sideways; skip = a course already shown above. */
    function startedRow(skip) {
        const list = startedCourses().filter(c => c.id !== skip);
        if (!list.length) return null;
        return [h('h2.section-title', t('In progress')), h('div.started-row', list.map(c => h('a.started.fam-' + c.family, {href: '#/course/' + c.id},
            famBadge(c), h('strong', c.title),
            h('div.bar', {
                role: 'progressbar',
                'aria-valuenow': c.done,
                'aria-valuemax': c.lessons
            }, h('i', {style: {width: Math.round(c.done * 100 / Math.max(1, c.lessons)) + '%'}})),
            h('span.muted.small', t('Level {a} of {b}', {a: c.done + 1, b: c.lessons})))))];
    }

    /** The courses just added, advertised on the home page until they stop being new or the learner has finished them. */
    function newCoursesRow() {
        const list = S.state.courses.filter(c => isNew(c) && !c.examScore && !(c.lessons && c.done === c.lessons));
        if (!list.length) return null;
        return [h('h2.section-title', t('New courses')), h('div.started-row.new-row', list.map(c => h('a.started.new-course.fam-' + c.family, {href: '#/course/' + c.id},
            h('div.new-top', famBadge(c), chip(t('New'), 'new', 'spark')), h('strong', c.title), h('p.muted.small', c.desc),
            h('span.new-go', c.done ? t('Level {a} of {b}', {
                a: c.done + 1,
                b: c.lessons
            }) : c.locked ? t('To unlock') : t('Start now'), icon(c.locked && !c.done ? 'lock' : 'right')))))];
    }

    /** Favilla says one thing at a time, about what matters now. */
    function favillaSays() {
        const st = S.state;
        const line = !st.totals.lessons && !st.daily ? t('Hi, I’m Favilla! Shall we light the forge with the first level?')
            : !st.practicedToday && st.user.streak > 0 ? t('{n} days in a row: don’t let the fire go out!', {n: st.user.streak})
                : !st.daily ? t('The daily challenge is waiting: the podium is up for grabs!')
                    : t('Nice work today. See you tomorrow at the forge!');
        return h('div.pet-say', mascot(st.practicedToday ? 'happy' : 'wow', 'pet-sm'), h('p', line));
    }

    function viewHome() {
        const n = nextStep();
        const d = S.state.daily;
        return {
            title: t('Hi {name}', {name: S.user.name.split(' ')[0]}), tab: 'home', body: [
                favillaSays(),
                rankCard(),
                n ? h('a.cta.fam-' + n.family, {href: '#/course/' + n.id}, h('span.kicker', n.done ? t('Pick up where you left off') : t('Start here')), h('strong', n.title),
                    h('div.bar', h('i', {style: {width: Math.round(n.done * 100 / Math.max(1, n.lessons)) + '%'}})),
                    h('div.cta-foot', h('span', n.done < n.lessons ? t('Level {a} of {b}', {
                        a: n.done + 1,
                        b: n.lessons
                    }) : t('Ready for the exam')), h('span.cta-go', icon('play')))) : null,
                // In the app the first screen is all there is: courses and results have their own sections
                APP ? null : startedRow(n && n.id),
                newCoursesRow(),
                h('h2.section-title', t('Today')),
                h('div.quick',
                    quick('#/daily', 'calendar', 'sun', t('Daily challenge'), d ? t('Done: {a} out of {b}', {
                        a: d.correct,
                        b: d.total
                    }) : t('Five questions from all the courses'), d ? 'check' : null),
                    quick('#/gym', 'bolt', 'mint', t('Gym'), t('Six quick drills, right now')),
                    quick('#/games', 'game', 'sky', t('Play a game'), t('Extra Sparks, on top of the courses')),
                    quick('#/board', 'trophy', 'pink', t('Ranking'), S.state.board.place ? t('You are number {a} of {b}', {
                        a: S.state.board.place,
                        b: S.state.board.participants
                    }) : t('Do the daily challenge to enter'))),
                APP ? null : h('h2.section-title', t('Your results')),
                APP ? null : h('div.tiles',
                    statTile('book', S.state.totals.lessons, t('Levels done')), statTile('star', S.state.totals.stars, t('Stars')),
                    statTile('cert', S.state.totals.certificates, t('Certificates')), statTile('trophy', S.state.badges.filter(b => b.earnedAt).length, t('Badges'))),
            ]
        };
    }

    function quick(href, ic, tone, title, text, mark) {
        return h('a.quick-card.' + tone, {href}, h('span.quick-ic', icon(ic)), h('strong', title), h('span', text), mark ? icon(mark, 'quick-mark') : null);
    }

    function statTile(ic, n, label) {
        return h('div.stat', icon(ic), h('strong', String(n)), h('span', label));
    }

    // ---------------------------------------------------------------- path of courses

    /**
     * All the courses, grouped by language in the order of the path. A search (title, description, language) and a
     * category (frontend, backend…) narrow the list; only the list is redrawn while typing, so the field keeps its focus.
     */
    function viewPath(part) {
        if (APP) return part ? viewPathPart(part) : viewPathHub();
        const list = h('div.path-groups');
        const count = h('p.muted.small.path-count', {role: 'status'});
        const search = UI.input({
            type: 'search',
            class: 'path-search',
            value: S.path.q,
            placeholder: t('Search a course or a language'),
            'aria-label': t('Search a course or a language'),
            autocomplete: 'off'
        });
        const used = new Set(S.state.courses.flatMap(c => c.categories || []));
        const families = [...new Set(S.state.courses.map(c => c.family))];
        /** A row of filter chips: multiple choices can be selected, each with a check mark; tapping one toggles it. */
        const chipRow = (key, options, label) => {
            if (!S.path[key] || !(S.path[key] instanceof Set)) S.path[key] = new Set();
            const row = h('div.chips.scroll.path-chips', {role: 'group', 'aria-label': label});
            const updateChip = (b, v, text, fam) => {
                const on = S.path[key].has(v);
                b.className = 'chip' + (on ? ' sel' : '') + (fam ? ' fam-' + fam : '');
                b.setAttribute('aria-pressed', String(on));
                b.replaceChildren(...[on ? icon('check') : fam ? h('i.chip-dot') : null, text].filter(Boolean));
            };
            const chips = options.map(([v, text, fam]) => {
                const b = h('button.chip', {type: 'button'});
                b.onclick = () => {
                    if (S.path[key].has(v)) S.path[key].delete(v);
                    else S.path[key].add(v);
                    updateChip(b, v, text, fam);
                    draw();
                };
                updateChip(b, v, text, fam);
                return b;
            });
            row.replaceChildren(...chips);
            return row;
        };
        const cats = chipRow('cats', CATEGORIES.filter(([v]) => used.has(v)).map(([v, label]) => [v, t(label)]), t('Categories'));
        const langs = chipRow('fams', families.map(f => [f, familyName(f), f]), t('Languages'));
        // The languages are many: they fold away behind a button (folded at first), which shows how many are chosen
        const famsBox = h('div.path-fams', {id: 'path-fams'}, langs);
        const famsToggle = h('button.path-more', {type: 'button', 'aria-controls': 'path-fams'});
        famsToggle.onclick = () => {
            S.path.famsOpen = !S.path.famsOpen;
            syncFams();
        };

        function syncFams() {
            const open = !!S.path.famsOpen, n = S.path.fams.size;
            famsBox.hidden = !open;
            famsToggle.classList.toggle('open', open);
            famsToggle.setAttribute('aria-expanded', String(open));
            famsToggle.replaceChildren(...[icon('code'), h('span', t('Languages')), n ? h('span.path-more-n', String(n)) : null, icon('chevronDown', 'path-more-chev')].filter(Boolean));
        }

        const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

        function draw() {
            syncFams();
            const words = norm(S.path.q).split(/\s+/).filter(Boolean);
            const shown = S.state.courses.filter(c =>
                (!S.path.cats.size || (c.categories || []).some(cat => S.path.cats.has(cat)))
                && (!S.path.fams.size || S.path.fams.has(c.family))
                && words.every(w => norm([c.title, c.short, c.desc, c.level, c.family, familyName(c.family)].join(' ')).includes(w)));
            const groups = [];
            for (const c of shown) {
                let g = groups.find(x => x.family === c.family);
                if (!g) groups.push(g = {family: c.family, courses: []});
                g.courses.push(c);
            }
            count.textContent = shown.length === S.state.courses.length ? t('{n} courses', {n: shown.length}) : t('{a} of {b} courses', {
                a: shown.length,
                b: S.state.courses.length
            });
            list.replaceChildren(...(groups.length ? groups.map(g => {
                const done = g.courses.filter(c => c.lessons && c.done === c.lessons || c.examScore).length;
                return h('section.path-group.fam-' + g.family, h('header.path-head', h('i.path-dot'), h('strong', familyName(g.family)),
                    h('span.muted.small', t('{a} of {b} completed', {
                        a: done,
                        b: g.courses.length
                    }))), h('div.course-list', g.courses.map(courseCard)));
            }) : [empty(t('No course found'), t('Try another word or another category.'))]));
        }

        search.addEventListener('input', () => {
            S.path.q = search.value;
            draw();
        });
        draw();
        return {
            title: t('Courses'), tab: 'path', body: [
                h('p.lead', t('Every course is a series of levels, each harder than the last. Finish a course to open the ones that follow.')),
                startedRow(),
                h('div.path-tools', h('label.path-search-box', icon('search'), search), cats, famsToggle, famsBox, count), list,
            ]
        };
    }

    const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    /** In the app the courses are not one page with all of them: the ones in progress, a search, then a tile for each category or language. */
    function viewPathHub() {
        S.path.at = 'path';
        const st = S.state;
        const box = h('div');
        const search = UI.input({
            type: 'search',
            class: 'path-search',
            value: S.path.q,
            placeholder: t('Search a course or a language'),
            'aria-label': t('Search a course or a language'),
            enterkeyhint: 'search',
            autocapitalize: 'off',
            autocorrect: 'off',
            spellcheck: false
        });
        const doneOf = list => list.filter(c => c.lessons && c.done === c.lessons || c.examScore).length;
        const tileOf = (href, face, name, list, cls) => h('a.path-tile' + (cls || ''), {href}, face, h('strong', name),
            h('span.muted.small', doneOf(list) ? `${doneOf(list)}/${list.length}` : String(list.length)));

        function draw() {
            const words = plain(S.path.q).split(/\s+/).filter(Boolean);
            if (words.length) {
                const found = st.courses.filter(c => words.every(w => plain([c.title, c.short, c.desc, c.level, c.family, familyName(c.family)].join(' ')).includes(w)));
                return box.replaceChildren(found.length ? h('div.course-list.compact', found.map(courseCard)) : empty(t('No course found'), t('Try another word or another category.')));
            }
            const by = S.path.by || 'cat';
            const cats = CATEGORIES.map(([id, label]) => [id, label, st.courses.filter(c => (c.categories || []).includes(id))]).filter(x => x[2].length);
            const fams = [...new Set(st.courses.map(c => c.family))].map(f => [f, st.courses.filter(c => c.family === f)]);
            box.replaceChildren(...[startedRow()].flat().filter(Boolean),
                h('div.path-by', seg([['cat', t('Categories')], ['fam', t('Languages')]], by, v => {
                    S.path.by = v;
                    draw();
                })),
                h('div.path-tiles', by === 'cat' ? cats.map(([id, label, list]) => tileOf('#/path/' + id, h('span.quick-ic', icon(CATEGORY_ICONS[id])), t(label), list))
                    : fams.map(([f, list]) => tileOf('#/path/lang-' + f, famBadge(list[0]), familyName(f), list, '.fam-' + f))));
        }

        search.addEventListener('input', () => {
            S.path.q = search.value;
            draw();
        });
        draw();
        return {title: t('Courses'), tab: 'path', body: [h('label.path-search-box', icon('search'), search), box]};
    }

    /** The courses of a category or of a language. */
    function viewPathPart(part) {
        S.path.at = 'path/' + part;
        const lang = part.startsWith('lang-') ? part.slice(5) : null;
        const list = S.state.courses.filter(c => lang ? c.family === lang : (c.categories || []).includes(part));
        const cat = CATEGORIES.find(([id]) => id === part);
        const groups = [...new Set(list.map(c => c.family))];
        return {
            title: lang ? familyName(lang) : cat ? t(cat[1]) : t('Courses'), back: 'path', tab: 'path',
            body: lang ? h('div.course-list.compact', list.map(courseCard))
                : groups.map(f => h('section.path-group.fam-' + f, h('header.path-head', h('i.path-dot'), h('strong', familyName(f))),
                    h('div.course-list.compact', list.filter(c => c.family === f).map(courseCard))))
        };
    }

    function courseCard(c) {
        const after = c.locked ? S.state.courses.find(x => x.id === c.after) : null;
        const inner = [famBadge(c), h('div.grow', h('strong', c.title), h('p.muted', c.desc),
            c.locked ? h('p.lock-note', icon('lock'), t('Finish “{name}” or pass the exam', {name: after ? after.title : ''})) : h('div.bar', h('i', {style: {width: Math.round(c.done * 100 / Math.max(1, c.lessons)) + '%'}})),
            h('div.meta', isNew(c) ? chip(t('New'), 'new', 'spark') : null, chip(c.level), chip(t('{n} levels', {n: c.lessons})), certsOf(c).length ? chip(t('Certified'), 'ok', 'cert') : null))];
        return h('a.course.fam-' + c.family + (c.locked ? '.locked' : ''), {href: '#/course/' + c.id}, inner);
    }

    async function loadCourse(id) {
        const d = await Api.get('course.get&id=' + encodeURIComponent(id));
        S.course[id] = d.course;
        return d.course;
    }

    /** How a course is going, in numbers: on a large screen the levels are a table of results. */
    function courseStats(c) {
        const drills = c.items.flatMap(l => l.drills);
        const tasks = c.items.filter(l => l.task);
        const stat = (ic, a, b, label) => h('div.stat', icon(ic), h('strong', `${a}/${b}`), h('span', label));
        return h('div.tiles.course-stats',
            stat('book', c.items.filter(l => l.progress).length, c.items.length, t('Levels done')),
            stat('star', c.items.reduce((n, l) => n + (l.progress && !l.progress.skipped ? l.progress.stars : 0), 0), c.items.length * 3, t('Stars')),
            stat('bolt', drills.filter(d => d.stars > 0).length, drills.length, t('Drills')),
            stat('code', tasks.filter(l => l.progress && l.progress.taskDone).length, tasks.length, t('Exercises')));
    }

    function levelList(c, firstOpen) {
        return h('ol.levels.fam-' + c.family, c.items.map((l, i) => {
            const open = !c.locked && (l.progress || i === firstOpen || c.examScore > 0);
            const solved = l.drills.filter(d => d.stars > 0).length;
            const body = [h('span.lvl-num' + (l.progress ? '.cleared' : ''), {title: l.progress && l.progress.skipped ? t('Passed with the exam') : null}, l.progress ? icon(l.progress.skipped ? 'bolt' : 'check') : open ? String(i + 1) : icon('lock')),
                h('div.grow', h('span.kicker', t('Level {n}', {n: i + 1})), h('strong', l.title)),
                difficultyDots(l.difficulty),
                l.drills.length ? h('span.lvl-stat', {title: t('Drills')}, icon('bolt'), `${solved}/${l.drills.length}`) : null,
                l.task ? h('span.lvl-stat' + (l.progress && l.progress.taskDone ? '.yes' : ''), {title: t('Exercises')}, icon('code')) : null,
                l.progress ? progressMark(l.progress) : stars(0)];
            return h('li', open ? h('a.level' + (i === firstOpen ? '.current' : ''), {href: '#/lesson/' + c.id + '/' + l.id}, body) : h('div.level.locked', body));
        }));
    }

    /** The levels as a winding trail: the path is drawn behind nodes placed at fixed heights. */
    function levelMap(c, firstOpen) {
        const ROW = 158;
        const lanes = [50, 72, 78, 62, 38, 22, 28, 44];
        const spots = c.items.map((_, i) => ({x: lanes[i % lanes.length], y: ROW * i + 58}));
        const height = ROW * c.items.length + 8;
        const line = list => list.map((p, i) => {
            if (!i) return `M${p.x} ${p.y}`;
            const q = list[i - 1], mid = (q.y + p.y) / 2;
            return `C${q.x} ${mid} ${p.x} ${mid} ${p.x} ${p.y}`;
        }).join(' ');
        const reached = firstOpen === -1 ? spots : spots.slice(0, firstOpen + 1);
        return h('ol.map.fam-' + c.family, {style: {height: height + 'px'}},
            h('div.map-line', {
                'aria-hidden': 'true',
                html: `<svg viewBox="0 0 100 ${height}" preserveAspectRatio="none"><path class="way" d="${line(spots)}"/><path class="walked" d="${line(reached)}"/></svg>`
            }),
            c.items.map((l, i) => {
                const open = !c.locked && (l.progress || i === firstOpen || c.examScore > 0);
                const current = !c.locked && i === firstOpen;
                const face = l.progress ? icon(l.progress.skipped ? 'bolt' : 'check') : open ? String(i + 1) : icon('lock');
                const inner = [current ? h('span.node-go', i ? t('Next') : t('Start!')) : null, h('span.node-dot', face),
                    h('span.node-name', l.title), l.progress ? progressMark(l.progress) : difficultyDots(l.difficulty)];
                const cls = current ? '.current' : l.progress ? '.cleared' : '';
                return h('li.node-spot', {
                    style: {
                        left: spots[i].x + '%',
                        top: spots[i].y + 'px'
                    }
                }, open ? h('a.node' + cls, {href: '#/lesson/' + c.id + '/' + l.id}, inner) : h('div.node.locked', inner));
            }));
    }

    async function viewCourse(id) {
        const c = await loadCourse(id);
        const firstOpen = c.items.findIndex(l => !l.progress);
        const allDone = firstOpen === -1;
        return {
            // On a phone the trail is long: it opens on the level to play, or on the last one reached
            after: () => {
                if (DESK.matches) return;
                const spot = document.querySelector('.node.current') || [...document.querySelectorAll('.node.cleared')].pop();
                if (spot) spot.scrollIntoView({block: 'center'});
            },
            title: c.title, back: S.path.at || 'path', tab: 'path', body: [
                h('p.lead', c.desc),
                c.locked ? banner('warn', 'lock', t('This course is still locked'), t('Finish the previous course, or pass the final exam below to skip ahead.')) : null,
                DESK.matches ? [courseStats(c), levelList(c, firstOpen)] : levelMap(c, firstOpen),
                examCard(c, allDone),
            ]
        };
    }

    /**
     * Exam and certificate go by language: the exam is taken in the language in use, and its certificate says so.
     * A certificate earned in another language invites to take the exam in this one too.
     */
    function examCard(c, allDone) {
        const score = c.examLangScore ?? c.examScore;
        const passed = score > 0 && !c.certificate;
        const perfect = score >= 100;
        const elsewhere = certsOf(c).filter(x => x.lang !== I18N.lang);
        const text = perfect && c.certificate ? t('Passed with full marks: there is nothing left to improve.') : passed ? t('Exam passed with {n}%: unlock your certificate with {c} Sparks.', {
                n: score,
                c: S.state.costs.certificate
            })
            : elsewhere.length && !c.certificate ? t('You already have this certificate in {a}. Do you want to take the exam in {b} too?', {
                    a: elsewhere.map(x => langName(x.lang)).join(', '),
                    b: langName(I18N.lang)
                }) + ' '
                + t('{n} questions, pass with {p}%. Then unlock the certificate with {c} Sparks.', {
                    n: c.examQuestions,
                    p: c.examPass,
                    c: S.state.costs.certificate
                })
                : (allDone || c.examScore ? '' : t('Already know this? Take it now: if you pass, the course counts as finished and the next ones open.') + ' ')
                + t('{n} questions, pass with {p}%. Then unlock the certificate with {c} Sparks.', {
                    n: c.examQuestions,
                    p: c.examPass,
                    c: S.state.costs.certificate
                });
        // One button per certificate: the language goes in the label as soon as it is not the only one in the language in use
        const own = certsOf(c).slice().sort((a, b) => (b.lang === I18N.lang) - (a.lang === I18N.lang));
        const links = own.map(x => h('a.btn.btn-tonal', {
                href: certUrl(x.code),
                target: '_blank',
                rel: 'noopener'
            }, icon('cert'),
            h('span', own.length === 1 && x.lang === I18N.lang ? t('Open the certificate') : t('Certificate in {l}', {l: langName(x.lang)}))));
        const start = elsewhere.length && !c.certificate && !passed ? t('Take it in {l}', {l: langName(I18N.lang)}) : c.certificate || passed ? t('Try again') : t('Start');
        return h('section.card.exam-card', tile('icon', 'cert', 'lg'), h('div.grow', h('strong', t('Final exam')), h('p.muted', text),
                links.length ? h('div.btn-row', links) : null),
            passed ? btn(t('Unlock · {n}', {n: S.state.costs.certificate}), {
                icon: 'spark',
                onclick: () => claimCertificate(c.id, render)
            }) : null,
            perfect ? null : btn(start, {
                kind: c.certificate || passed ? 'text' : 'filled',
                disabled: !c.items.length,
                onclick: () => go('exam/' + c.id)
            }));
    }

    /** The certificate is the prize you buy with what you earned: the price is shown first. */
    async function claimCertificate(courseId, done) {
        const cost = S.state.costs.certificate, have = S.state.user.points;
        if (have < cost) {
            const s = sheet({
                title: t('{n} Sparks to go', {n: cost - have}),
                body: [h('div.levelup', mascot('sad', 'lg'), h('p', t('The certificate costs {c} Sparks and you have {m}. Games, drills and the daily challenge earn more.', {
                    c: cost,
                    m: have
                })))],
                actions: [btn(t('Later'), {kind: 'text', onclick: () => s.close()}), btn(t('Play a game'), {
                    onclick: () => {
                        s.close();
                        setTimeout(() => go('games'), 150);
                    }
                })]
            });
            return;
        }
        if (!await confirm(t('Unlock the certificate?'), t('It costs {n} Sparks. You have {m}.', {
            n: cost,
            m: have
        }), t('Use {n} Sparks', {n: cost}))) return;
        try {
            const d = await Api.post('certificate.claim', {course: courseId});
            applyState(d);
            delete S.course[courseId];
            confetti();
            toast(t('Certificate unlocked!'), 'ok');
            celebrate({...d, xp: 0});
            done(d);
        } catch (e) {
            toast(e.message, 'error');
        }
    }

    // ---------------------------------------------------------------- a lesson

    /** A hint is paid in Sparks: the price is shown before spending them. */
    async function askHint(cost, body) {
        if (S.state.user.points < cost) {
            toast(t('You need {n} Sparks: you have {m}.', {n: cost, m: S.state.user.points}), 'error');
            return null;
        }
        if (!await confirm(t('Use a hint?'), t('It costs {n} Sparks. You have {m}.', {
            n: cost,
            m: S.state.user.points
        }), t('Use {n} Sparks', {n: cost}))) return null;
        const d = await Api.post('hint.buy', body);
        S.state.user.points = d.points;
        showSparks();
        return d.hint;
    }

    async function viewLesson(courseId, slug) {
        const c = S.course[courseId] || await loadCourse(courseId);
        const lesson = c.items.find(l => l.id === slug);
        if (!lesson) throw new Error(t('Lesson not found.'));
        const stage = h('div.stage');
        const firstAnswers = {};
        let taskDone = false;

        const steps = [{kind: 'theory'}, ...lesson.drills.map(d => ({
            kind: 'drill',
            d
        })), ...lesson.quiz.map(q => ({kind: 'quiz', q})), ...(lesson.task ? [{kind: 'task'}] : [])];
        const bar = h('i');
        let step = 0;

        function show() {
            bar.style.width = Math.round(step * 100 / steps.length) + '%';
            const s = steps[step];
            if (!s) return finish();
            stage.replaceChildren(s.kind === 'theory' ? theory() : s.kind === 'drill' ? drillView(s.d, next) : s.kind === 'quiz' ? quiz(s.q) : taskView());
            window.scrollTo(0, 0);
        }

        const next = () => {
            step++;
            hold('course/' + c.id, t('Leave the level?'), t('You will start it again from the beginning.'));
            show();
        };

        function theory() {
            return h('article.theory', lesson.body.map(b => b.t === 'code' ? [codeBlock(b.code, b.lang), sampleOf(b, c.family)] : b.t === 'fig' ? figure(b) : b.t === 'tip' ? h('aside.tip', mascot('happy', 'still'), h('p', rich(b.text))) : h('p', rich(b.text))),
                h('div.step-actions', btn(lesson.drills.length ? t('Let’s play') : t('Go to the questions'), {
                    icon: 'right',
                    onclick: next
                })));
        }

        function quiz(q) {
            // Buttons keep the index of their option (answers, hints and checks speak of it), but are shown in a random order
            const order = shuffledOrder(q.options.length);
            const buttons = q.options.map((o, i) => h('button.option', {
                type: 'button',
                onclick: () => answer(i)
            }, h('b.opt-key', 'ABCDEFGH'[order.indexOf(i)]), h('span', rich(o))));
            const feedback = h('div.feedback');
            const actions = h('div.step-actions');
            const hintBtn = btn(t('Hint · {n}', {n: S.state.costs.question}), {
                kind: 'text', icon: 'bulb', onclick: async () => {
                    const hint = await askHint(S.state.costs.question, {
                        kind: 'question',
                        course: c.id,
                        question: q.id
                    }).catch(e => toast(e.message, 'error'));
                    if (!hint) return;
                    hint.remove.forEach(i => {
                        buttons[i].disabled = true;
                        buttons[i].classList.add('gone');
                    });
                    if (hint.text) feedback.replaceChildren(h('aside.tip', icon('bulb'), h('p', rich(hint.text))));
                    hintBtn.disabled = true;
                }
            });

            async function answer(i) {
                buttons.forEach(b => b.disabled = true);
                hintBtn.disabled = true;
                try {
                    const d = await Api.post('quiz.check', {course: c.id, question: q.id, answer: i});
                    firstAnswers[q.id] = i;
                    buttons[d.answer].classList.add('right');
                    if (!d.correct) buttons[i].classList.add('wrong');
                    feedback.replaceChildren(h('aside.result.' + (d.correct ? 'ok' : 'ko'), mascot(d.correct ? 'happy' : 'sad'), h('div.grow', h('strong', d.correct ? t('Correct!') : t('Not quite')), h('p', rich(d.why)))));
                    actions.replaceChildren(btn(t('Continue'), {icon: 'right', onclick: next}));
                    if (APP) feedback.scrollIntoView({block: 'nearest', behavior: 'smooth'});
                } catch (e) {
                    toast(e.message, 'error');
                    buttons.forEach(b => b.disabled = false);
                }
            }

            actions.append(hintBtn);
            return h('section.quiz', h('h2', rich(q.q)), h('div.options', order.map(i => buttons[i])), feedback, actions);
        }

        function taskView() {
            const task = lesson.task;
            const ta = h('textarea.editor', {
                spellcheck: false,
                autocapitalize: 'off',
                autocorrect: 'off',
                autocomplete: 'off',
                value: task.start,
                'aria-label': t('Your code')
            });
            const live = task.lang === 'html' || task.lang === 'css';
            const frame = live ? previewFrame(c.family, null, true) : null;
            const scripted = live && previewScripted(c.family);
            const list = h('ul.checks', task.checks.map(ch => h('li', h('span.mark', icon('check')), h('span', rich(ch.label)))));
            const hintBox = h('div');
            const page = () => task.lang === 'css' ? (scripted ? previewPage(c.family, `<style>${ta.value}</style>${task.html}`, true) : `<!doctype html><style>${ta.value}</style>${task.html}`) : previewPage(c.family, ta.value, true);
            let timer = null;

            ta.addEventListener('keydown', e => {
                if (e.key !== 'Tab') return;
                e.preventDefault();
                ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end');
                ta.dispatchEvent(new Event('input'));
            });
            /** In the app: the signs of the code over the keyboard, where they are three taps away, and on a phone code and preview in turns. */
            function appBench() {
                const signs = {html: '<>/="', css: '{}:;#.-', scss: '{}:;$&#.', sass: ':$&#.-', tailwind: '<>/="-:[]'}[task.lang] || '(){}[]=;:"\'<>._+*';
                const keys = h('div.code-keys', {role: 'toolbar', 'aria-label': t('Signs')}, ['⇥', ...signs].map(k => h('button', {
                    type: 'button',
                    'aria-label': k === '⇥' ? t('Indent') : k,
                    onpointerdown: e => e.preventDefault(), // the field keeps the keyboard open
                    onclick: () => {
                        ta.focus({preventScroll: true});
                        ta.setRangeText(k === '⇥' ? '  ' : k, ta.selectionStart, ta.selectionEnd, 'end');
                        ta.dispatchEvent(new Event('input'));
                    }
                }, k)));
                const bench = h('div.workbench.app-bench' + (live ? '' : '.single'), h('div.pane.code-pane', h('span.pane-label', icon('code'), t('Code')), ta, keys),
                    frame ? h('div.pane.view-pane', h('span.pane-label', icon('eye'), t('Preview')), frame) : null);
                if (!frame) return bench;
                const show = v => {
                    bench.dataset.on = v;
                    if (v === 'view') ta.blur();
                };
                show('code');
                return h('div', h('div.bench-tabs', seg([['code', t('Code')], ['view', t('Preview')]], 'code', show)), bench);
            }

            const refreshFrame = () => new Promise(resolve => {
                if (!frame) return resolve();
                frame.addEventListener('load', () => resolve(), {once: true});
                frame.srcdoc = page();
            });
            ta.addEventListener('input', () => {
                clearTimeout(timer);
                timer = setTimeout(refreshFrame, 300);
            });

            async function verify() {
                await refreshFrame();
                let results;
                if (scripted) {
                    // The page runs the library's scripts: its helper answers the checks with a selector
                    const answers = await frameChecks(frame, task.checks.filter(ch => !ch.re));
                    let k = 0;
                    results = task.checks.map(ch => ch.re ? runCheck(ch, ta.value, null) : !!answers[k++]);
                } else {
                    const doc = frame ? frame.contentDocument : null;
                    // The drawn placeholders of missing media are not the learner's: off while the checks read the page
                    if (doc) previewMediaUndo(doc);
                    results = task.checks.map(ch => runCheck(ch, ta.value, doc));
                    if (doc) previewMedia(doc, true);
                }
                [...list.children].forEach((li, i) => {
                    li.className = results[i] ? 'ok' : 'ko';
                    li.firstChild.replaceChildren(icon(results[i] ? 'check' : 'close'));
                });
                if (results.every(Boolean)) {
                    taskDone = true;
                    actions.replaceChildren(btn(t('Continue'), {icon: 'right', onclick: next}));
                    toast(t('Exercise solved!'), 'ok');
                } else {
                    toast(t('Not yet: check the list.'), 'error');
                    if (APP) list.scrollIntoView({block: 'center', behavior: 'smooth'});
                }
            }

            const hintBtn = btn(t('Hint · {n}', {n: S.state.costs.task}), {
                kind: 'text', icon: 'bulb', onclick: async () => {
                    const hint = await askHint(S.state.costs.task, {
                        kind: 'task',
                        course: c.id,
                        lesson: lesson.id
                    }).catch(e => toast(e.message, 'error'));
                    if (hint) hintBox.replaceChildren(hint.code ? codeBlock(hint.code, t('Hint')) : h('p.muted', t('No hint for this exercise.')));
                }
            });
            const actions = h('div.step-actions', hintBtn, btn(t('Skip'), {
                kind: 'text',
                onclick: next
            }), btn(t('Check'), {icon: 'check', onclick: verify}));
            setTimeout(refreshFrame);
            return h('section.task', h('h2', t('Now you try')), h('p', rich(task.prompt)),
                task.lang === 'css' ? h('details.page-src', h('summary', t('The page your CSS applies to')), codeBlock(task.html, 'html')) : null,
                APP ? appBench() : h('div.workbench' + (live ? '' : '.single'), h('div.pane', h('span.pane-label', icon('code'), t('Code')), ta),
                    frame ? h('div.pane', h('span.pane-label', icon('eye'), t('Preview')), frame) : null), list, hintBox, actions);
        }

        async function finish() {
            stage.replaceChildren(h('div.loader'));
            release();
            try {
                const d = await Api.post('lesson.complete', {
                    course: c.id,
                    lesson: lesson.id,
                    answers: firstAnswers,
                    taskDone
                });
                applyState(d);
                delete S.course[c.id];
                bar.style.width = '100%';
                const index = c.items.indexOf(lesson);
                const following = c.items[index + 1];
                if (d.stars === 3) confetti();
                stage.replaceChildren(h('section.done', mascot(d.stars === 3 ? 'wow' : 'happy', 'lg'), stars(d.stars), h('h2', d.stars === 3 ? t('Perfect level!') : t('Level complete')),
                    h('p', t('{a} correct answers out of {b}', {
                        a: d.correct,
                        b: d.total
                    })), h('p.gain', icon('spark'), t('+{n} XP and Sparks', {n: d.xp})),
                    h('div.step-actions', btn(t('Back to the course'), {
                            kind: 'tonal',
                            onclick: () => go('course/' + c.id)
                        }),
                        following ? btn(t('Next level'), {
                            icon: 'right',
                            onclick: () => go('lesson/' + c.id + '/' + following.id)
                        }) : btn(t('Go to the exam'), {icon: 'cert', onclick: () => go('exam/' + c.id)}))));
                celebrate({...d, xp: 0});
            } catch (e) {
                stage.replaceChildren(banner('error', 'warning', e.message));
            }
        }

        show();
        return {
            title: lesson.title,
            back: 'course/' + c.id,
            tab: 'path',
            nav: false,
            body: [h('div.bar.top', bar), stage]
        };
    }

    /** A drill, wherever it is played. The result is saved in the background: the learner goes on at once. */
    function drillView(d, next) {
        return Drills.render(d, {
            rich, cost: S.state.costs.drill, next, skip: next,
            buyHint: async () => !!await askHint(S.state.costs.drill, {
                kind: 'drill',
                drill: d.id
            }).catch(e => toast(e.message, 'error')),
            onDone(mistakes) {
                Api.post('drill.finish', {drill: d.id, mistakes}).then(r => {
                    applyState(r);
                    if (r.xp) toast(t('+{n} XP and Sparks', {n: r.xp}), 'ok');
                    celebrate({...r, xp: 0});
                }).catch(e => toast(e.message, 'error'));
            }
        });
    }

    /** One requirement of an exercise, against the written source and the rendered page. */
    function runCheck(ch, source, doc) {
        try {
            if (ch.re) return new RegExp(ch.re, 'im').test(source);
            if (!doc) return false;
            const el = doc.querySelector(ch.sel);
            if (!el) return false;
            if (ch.prop) return doc.defaultView.getComputedStyle(el).getPropertyValue(ch.prop).trim() === ch.value;
            return !ch.text || el.textContent.includes(ch.text);
        } catch (e) {
            return false;
        }
    }

    // ---------------------------------------------------------------- questions in a row: exam and daily challenge

    /** A clock that counts down to zero and calls onEnd, or counts up without end. It stops when it leaves the page. */
    function clock(seconds, down, onEnd) {
        const el = h('div.exam-clock', icon('timer'), h('b'));
        const started = Date.now();
        const show = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
        let id = 0;
        const tick = () => {
            const gone = Math.floor((Date.now() - started) / 1000);
            const value = down ? Math.max(0, seconds - gone) : seconds + gone;
            el.lastChild.textContent = show(value);
            el.classList.toggle('low', down && value <= 60);
            if (down && value === 0) {
                clearInterval(id);
                onEnd();
            } else if (gone > 1 && !el.isConnected) clearInterval(id);
        };
        tick();
        id = setInterval(tick, 500);
        el.stop = () => clearInterval(id);
        return el;
    }

    /** 0…n-1 in a random order: the options of a question are stored with the right one often first. */
    function shuffledOrder(n) {
        const a = Array.from({length: n}, (_, i) => i);
        for (let i = n - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    /** Asks the questions one by one and resolves with the answers, keyed by keyOf(question). The result ends it early. */
    function askAll(stage, bar, questions, keyOf, onDone) {
        const answers = {};
        let i = 0, closed = false;
        const finish = () => {
            if (closed) return;
            closed = true;
            onDone(answers);
        };
        const next = () => {
            bar.style.width = Math.round(i * 100 / questions.length) + '%';
            if (i >= questions.length) return finish();
            const q = questions[i];
            stage.replaceChildren(h('section.quiz', h('div.quiz-head', h('span.kicker', t('Question {a} of {b}', {
                    a: i + 1,
                    b: questions.length
                })), langChip(q.family)), h('h2', rich(q.q)),
                h('div.options', shuffledOrder(q.options.length).map((k, pos) => h('button.option', {
                    type: 'button', onclick: () => {
                        answers[keyOf(q)] = k;
                        i++;
                        next();
                    }
                }, h('b.opt-key', 'ABCDEFGH'[pos]), h('span', rich(q.options[k])))))));
            window.scrollTo(0, 0);
        };
        next();
        return finish;
    }

    function reviewList(items) {
        return items.length ? h('div.review', items.map(r => h('div.card.review-item', h('p', h('strong', rich(r.q))), h('p.ok', icon('check'), h('span', rich(r.answer))), h('p.muted', rich(r.why))))) : null;
    }

    async function viewExam(courseId) {
        const c = S.state.courses.find(x => x.id === courseId);
        const stage = h('div.stage');
        const bar = h('i', {style: {width: 0}});
        const slot = h('div.clock-slot');

        function intro() {
            bar.style.width = 0;
            if ((c.examLangScore ?? c.examScore) >= 100) {
                stage.replaceChildren(h('section.done', mascot('wow', 'lg'), h('h2', c.title), h('p', t('Passed with full marks: there is nothing left to improve.')), h('div.step-actions', btn(t('Back to the course'), {onclick: () => go('course/' + courseId)}))));
                return;
            }
            stage.replaceChildren(h('section.done', mascot('wow', 'lg'), h('h2', c.title), h('p', (c.examMinutes ?? S.state.examMinutes) > 0 ? t('No hints here: the exam is all yours. The questions are drawn at random from the course, and you have {n} minutes.', {n: c.examMinutes ?? S.state.examMinutes}) : t('No hints here: the exam is all yours. The questions are drawn at random from the course, with no time limit.')),
                h('div.step-actions', btn(t('Start the exam'), {
                    icon: 'play', onclick: async e => {
                        const d = await busy(e.currentTarget, () => Api.post('exam.start', {course: courseId})).catch(err => toast(err.message, 'error'));
                        if (!d) return;
                        let finish = () => null;
                        hold('course/' + courseId, t('Leave the exam?'), t('The answers given so far are lost.'));
                        const time = d.seconds ? clock(d.seconds, true, () => {
                            toast(t('Time is up!'), 'error');
                            finish();
                        }) : null;
                        slot.replaceChildren(...(time ? [time] : []));
                        finish = askAll(stage, bar, d.questions, q => q.id, a => {
                            if (time) time.stop();
                            slot.replaceChildren();
                            submit(d.exam, a);
                        });
                    }
                }))));
        }

        async function submit(exam, answers) {
            stage.replaceChildren(h('div.loader'));
            release();
            try {
                const d = await Api.post('exam.submit', {exam, answers});
                applyState(d);
                delete S.course[courseId];
                if (d.passed) confetti();
                stage.replaceChildren(h('section.done', mascot(d.passed ? 'wow' : 'sad', 'lg'), h('h2', d.passed ? t('You passed!') : t('Not this time')),
                    d.expired ? h('p', t('Time ran out before the answers arrived.')) : null, h('p.score', d.score + '%'), h('p', t('{a} correct answers out of {b}', {
                        a: d.correct,
                        b: d.total
                    })),
                    d.passed && d.xp ? h('p.gain', icon('spark'), t('+{n} XP and Sparks', {n: d.xp})) : null,
                    d.passed ? h('p', t('The course counts as finished: its levels are solved and the next courses are open.')) : null,
                    d.passed && d.certificate ? h('div.step-actions', h('a.btn.btn-filled', {
                        href: certUrl(d.certificate.code),
                        target: '_blank',
                        rel: 'noopener'
                    }, icon('cert'), h('span', t('Open the certificate')))) : null,
                    d.passed && !d.certificate ? h('div.step-actions', btn(t('Unlock the certificate · {n}', {n: S.state.costs.certificate}), {
                        icon: 'spark',
                        onclick: () => claimCertificate(courseId, () => go('course/' + courseId))
                    })) : null,
                    h('div.step-actions', btn(t('Back to the course'), {
                        kind: 'tonal',
                        onclick: () => go('course/' + courseId)
                    }), !d.passed ? btn(t('Try again'), {onclick: intro}) : null),
                    d.review.length ? h('h3', t('To review')) : null, reviewList(d.review)));
                celebrate({...d, xp: 0});
            } catch (e) {
                stage.replaceChildren(banner('error', 'warning', e.message));
            }
        }

        if (!c) throw new Error(t('Course not found.'));
        intro();
        return {
            title: t('Final exam'),
            back: 'course/' + courseId,
            tab: 'path',
            nav: false,
            body: [h('div.bar.top', bar), slot, stage]
        };
    }

    async function viewDaily() {
        const stage = h('div.stage');
        const bar = h('i');
        const slot = h('div.clock-slot');
        if (S.state.daily) {
            stage.replaceChildren(h('section.done', mascot('happy', 'lg'), h('h2', t('See you tomorrow')), h('p', t('Today you got {a} out of {b}.', {
                    a: S.state.daily.correct,
                    b: S.state.daily.total
                })),
                h('div.step-actions', btn(t('Play a game'), {onclick: () => go('games')}))));
        } else {
            const d = await Api.get('daily.get');
            const time = clock(d.elapsed || 0, false);
            slot.replaceChildren(time);
            stage.addEventListener('click', () => hold('home', t('Leave the challenge?'), t('The answers given so far are lost, and the clock keeps running.')), {once: true});
            askAll(stage, bar, d.questions, q => q.key, async answers => {
                time.stop();
                setTimeout(release);
                slot.replaceChildren();
                stage.replaceChildren(h('div.loader'));
                try {
                    const r = await Api.post('daily.submit', {answers});
                    applyState(r);
                    if (r.correct === r.total) confetti();
                    stage.replaceChildren(h('section.done', mascot(r.correct === r.total ? 'wow' : 'happy', 'lg'), stars(r.correct === r.total ? 3 : r.correct >= 3 ? 2 : 1), h('h2', t('{a} out of {b}', {
                            a: r.correct,
                            b: r.total
                        })), r.seconds ? h('p', t('Time: {n} seconds', {n: r.seconds})) : null, h('p.gain', icon('spark'), t('+{n} XP and Sparks', {n: r.xp})),
                        h('div.step-actions', btn(t('Back home'), {onclick: () => go('home')})), reviewList(r.review.filter(x => !x.ok))));
                    celebrate({...r, xp: 0});
                } catch (e) {
                    stage.replaceChildren(banner('error', 'warning', e.message));
                }
            });
        }
        return {
            title: t('Daily challenge'),
            back: 'home',
            tab: 'home',
            nav: false,
            body: [h('div.bar.top', bar), slot, stage]
        };
    }

    // ---------------------------------------------------------------- gym

    async function viewGym() {
        const d = await Api.get('drill.mix');
        const stage = h('div.stage');
        const bar = h('i');
        let i = 0;

        function next() {
            bar.style.width = Math.round(i * 100 / Math.max(1, d.drills.length)) + '%';
            if (i >= d.drills.length) {
                confetti();
                stage.replaceChildren(h('section.done', mascot('wow', 'lg'), h('h2', t('Workout complete!')), h('p', t('Your hands are getting faster.')),
                    h('div.step-actions', btn(t('Back home'), {
                        kind: 'tonal',
                        onclick: () => go('home')
                    }), btn(t('Again'), {icon: 'bolt', onclick: render}))));
            } else stage.replaceChildren(drillView(d.drills[i++], next));
            window.scrollTo(0, 0);
        }

        if (d.drills.length) next();
        else stage.replaceChildren(empty(t('The gym opens soon'), t('Start the first level of a course to unlock the drills.'), btn(t('Open the courses'), {
            icon: 'book',
            onclick: () => go('path')
        })));
        return {
            title: t('Gym'),
            back: 'home',
            tab: 'home',
            nav: false,
            body: [d.drills.length ? h('div.bar.top', bar) : null, stage]
        };
    }

    // ---------------------------------------------------------------- games

    function viewGames() {
        return {
            title: t('Games'), tab: 'games', body: [
                h('p.lead', t('Every game has levels that get harder. Win one to open the next.')),
                h('div.game-sparks', icon('spark'), h('div.grow', h('strong', t('Extra Sparks, on top of the courses')), h('div.bar', h('i', {style: {width: Math.round(S.state.gameSparks.today * 100 / Math.max(1, S.state.gameSparks.cap)) + '%'}}))), h('b', `${S.state.gameSparks.today}/${S.state.gameSparks.cap}`)),
                quick('#/gym', 'bolt', 'mint.wide', t('Gym'), t('Six quick drills, right now')),
                h('div.game-list', S.state.games.map(g => {
                    const won = Object.keys(g.won).length;
                    return h('a.card.game-card', {href: '#/game/' + g.id}, tile('icon', g.icon, 'lg'), h('div.grow', h('strong', g.title), h('p.muted', g.desc),
                        h('div.bar', h('i', {style: {width: Math.round(won * 100 / g.levels) + '%'}})), h('span.muted.small', t('{a} of {b} levels', {
                            a: won,
                            b: g.levels
                        }))));
                })),
            ]
        };
    }

    function viewGame(id) {
        const g = S.state.games.find(x => x.id === id);
        if (!g) throw new Error(t('Game not found.'));
        return {
            title: g.title, back: 'games', tab: 'games', body: [
                h('p.lead', g.desc),
                h('div.game-levels', Array.from({length: g.levels}, (_, i) => {
                    const n = i + 1;
                    const open = n <= g.unlocked;
                    const inner = [h('b', open ? String(n) : icon('lock')), g.won[n] ? stars(g.won[n]) : h('span.muted.small', open ? t('Play') : '')];
                    return open ? h('a.glevel', {href: `#/play/${id}/${n}`}, inner) : h('div.glevel.locked', inner);
                })),
            ]
        };
    }

    /** The guided round of a game: by itself the first time, then from the ? button (see assets/tutorials.js). */
    const gameGuide = (id, title) => Tutorials.open(id, title, S.state.costs.game);

    async function viewPlay(id, levelStr) {
        const level = parseInt(levelStr, 10) || 1;
        const d = await Api.get(`game.get&id=${encodeURIComponent(id)}&level=${level}`);
        const stage = h('div.game-stage');
        const started = Date.now();
        let finished = false;
        const hintBtn = btn(t('Help · {n}', {n: S.state.costs.game}), {kind: 'tonal', icon: 'bulb'});
        stage.addEventListener('click', () => finished || hold('game/' + id, t('Leave the game?'), t('This level will start again from the beginning.')), {once: true});
        Games[id]({
            root: stage, level, levels: d.game.levels, items: d.items, questions: d.questions, t, rich,
            /** Registers what the help button does; it is paid first. extra(): more fields for hint.buy (the question on screen). */
            onHint(fn, extra) {
                hintBtn.onclick = async () => {
                    const paid = await askHint(S.state.costs.game, {
                        kind: 'game',
                        game: id,
                        ...(extra ? extra() : {})
                    }).catch(e => toast(e.message, 'error'));
                    if (paid) fn(paid);
                };
            },
            /** Checks one answer of a game played with questions: {correct, answer, why} (the answers stay on the server). */
            check(question, answer) {
                return Api.post('game.check', {game: id, question, answer});
            },
            async finish(result) {
                if (finished) return;
                finished = true;
                release();
                try {
                    const r = await Api.post('game.finish', {
                        game: id,
                        level,
                        won: result.won,
                        stars: result.stars,
                        score: result.score || 0,
                        seconds: Math.round((Date.now() - started) / 1000)
                    });
                    applyState(r);
                    const nextLevel = result.won && level < d.game.levels;
                    const s = sheet({
                        title: result.won ? t('Level {n} won!', {n: level}) : t('Level lost'), persistent: true,
                        body: [h('div.levelup', mascot(result.won ? 'wow' : 'sad', 'lg'), result.won ? stars(result.stars) : null, result.note ? h('p', result.note) : null, r.xp ? h('p.gain', icon('spark'), t('+{n} XP and Sparks', {n: r.xp})) : h('p.muted', r.capped ? t('Daily XP limit for games reached: you can still play.') : t('No XP this time.')))],
                        actions: [btn(t('Levels'), {
                            kind: 'text', onclick: () => {
                                s.close();
                                setTimeout(() => go('game/' + id), 150);
                            }
                        }), btn(nextLevel ? t('Next level') : t('Play again'), {
                            onclick: () => {
                                s.close();
                                setTimeout(() => {
                                    const target = `play/${id}/${nextLevel ? level + 1 : level}`;
                                    if (location.hash === '#/' + target) render(); else go(target);
                                }, 150);
                            }
                        })]
                    });
                    if (result.won) confetti();
                    celebrate({...r, xp: 0});
                } catch (e) {
                    toast(e.message, 'error');
                }
            }
        });
        if (!UI.store.get('guide.' + id, false)) {
            UI.store.set('guide.' + id, true);
            setTimeout(() => gameGuide(id, d.game.title), 300);
        }
        return {
            title: t('{name} · level {n}', {name: d.game.title, n: level}),
            back: 'game/' + id,
            tab: 'games',
            nav: false,
            actions: [iconBtn('help', t('How to play'), () => gameGuide(id, d.game.title))],
            body: [stage, h('div.step-actions', hintBtn)]
        };
    }

    // ---------------------------------------------------------------- daily leaderboard

    async function viewBoard() {
        const {type, scope} = S.board;
        const d = await Api.get(`board.get&type=${type}&scope=${scope}`);
        const hours = Math.floor(d.secondsLeft / 3600), minutes = Math.floor(d.secondsLeft % 3600 / 60);
        const row = r => h('li.board-row' + (r.me ? '.you' : ''), h('b.place.p' + Math.min(r.place, 4), String(r.place)), avatar(r.name, 'sm', r.avatar), h('span.grow', r.name), h('strong', r.score));
        const prize = (n, label) => n ? h('div.prize', h('b', label), h('span', icon('spark'), String(n))) : null;
        const pick = key => v => {
            S.board[key] = v;
            render();
        };
        const daily = type === 'daily';
        return {
            title: t('Ranking'), tab: 'board', actions: APP ? [iconBtn('group', t('Friends'), () => go('friends'))] : null, body: [
                h('section.board-head', mascot(d.me && d.me.place === 1 ? 'wow' : 'happy'), h('div.grow', h('strong', daily ? t('Daily challenge') : t('Today’s forge')), h('p', d.participants === 1 ? t('1 participant') : t('{n} participants', {n: d.participants})), h('p.small', t('Closes in {h} h {m} min', {
                    h: hours,
                    m: minutes
                })))),
                seg([['daily', t('Daily challenge')], ['xp', t('Today’s XP')]], type, pick('type')),
                seg([['all', t('Everyone')], ['friends', t('Friends')]], scope, pick('scope')),
                h('p.lead', daily ? t('Most right answers first; at a tie, the fastest. The top three win Sparks: the more people take part, the bigger the prize.') : t('Who earned the most XP today. This one is just for fun: the prizes go to the daily challenge.')),
                daily && scope === 'all' && d.prizes[0] ? h('div.prizes', prize(d.prizes[0], '1°'), prize(d.prizes[1], '2°'), prize(d.prizes[2], '3°')) : null,
                d.rows.length ? h('ol.board', d.rows.map(row)) : empty(t('Nobody yet today'), daily ? t('Do the daily challenge and take the lead.') : t('Finish a level, a drill or a game and take the lead.'), daily && !S.state.daily ? btn(t('Daily challenge'), {onclick: () => go('daily')}) : null),
                d.me && d.me.place > 20 ? h('ol.board', {start: d.me.place}, row(d.me)) : null,
                !d.onBoard ? banner('info', 'info', t('You are not in the ranking'), t('You can join again from your profile.')) : null,
                APP && scope !== 'friends' ? null : h('a.btn.btn-tonal.btn-block', {href: '#/friends'}, icon('group'), h('span', t('Find and manage friends'))),
                daily && scope === 'all' && d.yesterday.length ? [h('h2.section-title', t('Yesterday’s podium')), h('ol.board', d.yesterday.map(y => h('li.board-row', h('b.place.p' + y.place, String(y.place)), avatar(y.name, 'sm', y.avatar), h('span.grow', y.name), h('strong.won', icon('spark'), '+' + y.points))))] : null,
            ]
        };
    }

    // ---------------------------------------------------------------- friends

    async function viewFriends() {
        const list = h('div.friend-list');
        const found = h('div.friend-list');
        const line = (p, action) => h('div.friend', avatar(p.name, 'sm', p.avatar), h('span.grow', p.name), action);

        async function load() {
            const d = await Api.get('friends.list');
            list.replaceChildren(...(d.friends.length ? d.friends.map(f => line(f, btn(t('Remove'), {
                kind: 'text', onclick: async () => {
                    if (!await confirm(t('Remove {name}?', {name: f.name}), t('You can add them again at any time.'), t('Remove'), true)) return;
                    await Api.post('friends.remove', {username: f.name}).catch(e => toast(e.message, 'error'));
                    load();
                    search();
                }
            }))) : [h('p.muted', t('No friends yet: search for a username.'))]));
        }

        const input = UI.input({
            autocomplete: 'off',
            autocapitalize: 'off',
            spellcheck: false,
            autocorrect: 'off',
            enterkeyhint: 'search',
            maxlength: 20,
            'aria-label': t('Search by username')
        });
        let timer = null;

        async function search() {
            const q = input.value.trim();
            if (q.length < 2) return found.replaceChildren();
            const d = await Api.get('friends.search&q=' + encodeURIComponent(q)).catch(() => ({results: []}));
            found.replaceChildren(...(d.results.length ? d.results.map(r => line(r, r.added ? chip(t('Friend'), 'ok', 'check') : btn(t('Add'), {
                icon: 'add', onclick: async () => {
                    try {
                        const a = await Api.post('friends.add', {username: r.name});
                        applyState(a);
                        toast(t('{name} added', {name: r.name}), 'ok');
                        celebrate({...a, xp: 0});
                        load();
                        search();
                    } catch (e) {
                        toast(e.message, 'error');
                    }
                }
            }))) : [h('p.muted', t('Nobody with this username.'))]));
        }

        input.addEventListener('input', () => {
            clearTimeout(timer);
            timer = setTimeout(search, 250);
        });
        await load();
        return {
            title: t('Friends'), back: 'board', tab: 'board', body: [
                h('p.lead', t('Your username is @{name}. Friends only see your username and your results in the rankings.', {name: S.state.user.username})),
                UI.field(t('Search by username'), input), found,
                h('h2.section-title', t('Your friends')), list,
            ]
        };
    }

    /** Prizes won while away, shown once. */
    function showPrizes() {
        const list = S.state.prizes || [];
        if (!list.length) return;
        const total = list.reduce((n, p) => n + p.points, 0);
        const best = Math.min(...list.map(p => p.place));
        confetti();
        const s = sheet({
            title: t('You made the podium!'),
            body: [h('div.levelup', mascot('wow', 'lg'), list.map(p => h('p', t('{day}: number {place} out of {n}', {
                day: UI.fmtDate(p.day),
                place: p.place,
                n: p.participants
            }))), h('p.gain', icon('spark'), t('+{n} Sparks', {n: total})))],
            actions: [btn(best === 1 ? t('Champion!') : t('Great!'), {onclick: () => s.close()})]
        });
        S.state.prizes = [];
        Api.post('board.seen', {}).catch(() => null);
    }

    // ---------------------------------------------------------------- statistics

    /** The last 16 weeks, one square per day: its colour grows with the XP of that day. */
    function calendar() {
        const byDay = Object.fromEntries(S.state.activity.map(a => [a.day, a]));
        const end = UI.parseDate(S.state.today);
        const start = new Date(end);
        start.setDate(start.getDate() - 111 - ((start.getDay() + 6) % 7) + 6 - ((end.getDay() + 6) % 7) * 0);
        const days = [];
        for (let i = 111; i >= 0; i--) {
            const d = new Date(end);
            d.setDate(end.getDate() - i);
            days.push(UI.dateStr(d));
        }
        return h('div.cal', {role: 'img', 'aria-label': t('Activity of the last 16 weeks')}, days.map(day => {
            const a = byDay[day];
            const xp = a ? a.xp : 0;
            return h('i.l' + (xp === 0 ? 0 : xp < 30 ? 1 : xp < 80 ? 2 : 3), {title: `${UI.fmtDate(day)} · ${xp} XP`});
        }));
    }

    function weekBars() {
        const byDay = Object.fromEntries(S.state.activity.map(a => [a.day, a.xp]));
        const days = Array.from({length: 7}, (_, i) => UI.addDays(S.state.today, i - 6));
        const max = Math.max(1, ...days.map(d => byDay[d] || 0));
        return h('div.week', days.map(d => h('div.wk', {title: `${byDay[d] || 0} XP`}, h('span', String(byDay[d] || '')), h('i', {style: {height: Math.round((byDay[d] || 0) * 100 / max) + '%'}}), h('small', UI.parseDate(d).toLocaleDateString(I18N.locale, {weekday: 'narrow'})))));
    }

    const badgeCard = b => h('div.badge' + (b.earnedAt ? '.on' : ''), {title: b.desc}, tile('icon', b.icon), h('strong', b.title), h('span', b.desc));

    /** In the app the badges, more than a hundred, have their own screen. */
    function viewBadges() {
        const all = S.state.badges, won = all.filter(b => b.earnedAt).sort((a, b) => b.earnedAt.localeCompare(a.earnedAt)), todo = all.filter(b => !b.earnedAt);
        const box = h('div.badges');
        const draw = () => box.replaceChildren(...(S.badges === 'todo' ? todo : won).map(badgeCard));
        if (!S.badges) S.badges = won.length ? 'won' : 'todo';
        draw();
        return {
            title: t('Badges'), back: 'stats', tab: 'stats', body: [
                seg([['won', t('Earned') + ' · ' + won.length], ['todo', t('To earn') + ' · ' + todo.length]], S.badges, v => {
                    S.badges = v;
                    draw();
                }),
                S.state.costs.badge ? h('p.muted.small', t('Every new badge gives +{n} XP and Sparks.', {n: S.state.costs.badge})) : null,
                box,
            ]
        };
    }

    /** In the app: the latest badges, and the way to all of them. */
    function badgesPreview() {
        const won = S.state.badges.filter(b => b.earnedAt).sort((a, b) => b.earnedAt.localeCompare(a.earnedAt));
        return h('a.card.pad.badge-strip', {href: '#/badges'}, h('div.grow', h('strong', t('Badges')), h('span.muted', ` · ${won.length}/${S.state.badges.length}`),
            h('div.badge-row', (won.length ? won : S.state.badges).slice(0, 5).map(b => h('span' + (b.earnedAt ? '.on' : ''), tile('icon', b.icon))))), icon('right'));
    }

    function viewStats() {
        const st = S.state;
        const n = st.totals;
        return {
            title: APP && !DESK.matches ? t('Progress') : t('Stats'), tab: 'stats', body: [
                progressTabs('stats'),
                rankCard(),
                APP ? badgesPreview() : null,
                gradeLadder(),
                h('div.tiles', statTile('fire', st.user.bestStreak, t('Best streak')), APP ? null : statTile('spark', st.user.points, t('Sparks')), statTile('code', n.tasks, t('Exercises')), statTile('bolt', n.drills, t('Drills')), statTile('game', n.games, t('Games played')), statTile('calendar', n.daily, t('Daily challenges')), statTile('trophy', n.wins, t('Wins'))),
                h('h2.section-title', t('This week')), h('div.card.pad', weekBars()),
                h('h2.section-title', t('Activity')), h('div.card.pad', calendar()),
                ...(APP ? [] : [
                    h('h2.section-title', t('Badges') + ` · ${st.badges.filter(b => b.earnedAt).length}/${st.badges.length}`),
                    S.state.costs.badge ? h('p.muted', t('Every new badge gives +{n} XP and Sparks.', {n: S.state.costs.badge})) : null,
                    h('div.badges', [...st.badges].sort((a, b) => !!b.earnedAt - !!a.earnedAt).map(badgeCard)),
                ]),
            ]
        };
    }

    // ---------------------------------------------------------------- certificates

    function viewCertificates() {
        const st = S.state;
        // One row per certificate: a course taken in two languages has two
        const earned = st.courses.flatMap(c => certsOf(c).map(x => ({...c, certificate: x})))
            .sort((a, b) => b.certificate.issuedAt.localeCompare(a.certificate.issuedAt));
        const ready = st.courses.filter(c => (c.examLangScore ?? c.examScore) > 0 && !c.certificate);
        // Certified in another language only: the exam can be taken in this one too
        const other = st.courses.filter(c => !c.certificate && !(c.examLangScore > 0) && certsOf(c).length);
        return {
            title: APP && !DESK.matches ? t('Progress') : t('Certificates'), tab: 'certificates', body: [
                progressTabs('certificates'),
                h('p.lead', t('Finish a course and pass its final exam to unlock its certificate with Sparks.')),
                ready.length ? [
                    h('h2.section-title', t('Ready to unlock')),
                    h('div.group', ready.map(c => h('div.cert-row', tile('icon', 'cert'),
                        h('div.grow', h('strong', c.title), h('p.muted', t('Exam passed with {n}%: unlock your certificate with {c} Sparks.', {
                            n: c.examLangScore ?? c.examScore,
                            c: st.costs.certificate
                        }))),
                        btn(t('Unlock · {n}', {n: st.costs.certificate}), {
                            icon: 'spark',
                            onclick: () => claimCertificate(c.id, render)
                        })))),
                ] : null,
                other.length ? [
                    h('h2.section-title', t('Also in {l}?', {l: langName(I18N.lang)})),
                    h('div.group', other.map(c => h('div.cert-row', tile('icon', 'cert'),
                        h('div.grow', h('strong', c.title), h('p.muted', t('You already have this certificate in {a}. Do you want to take the exam in {b} too?', {
                            a: certsOf(c).map(x => langName(x.lang)).join(', '),
                            b: langName(I18N.lang)
                        }))),
                        btn(t('Take it in {l}', {l: langName(I18N.lang)}), {
                            kind: 'tonal',
                            onclick: () => go('exam/' + c.id)
                        })))),
                ] : null,
                earned.length ? [
                    ready.length || other.length ? h('h2.section-title', t('Your certificates')) : null,
                    h('div.group', earned.map(certRow)),
                ] : empty(t('No certificates yet.'), t('Finish a course and pass its exam to earn the first one.'), btn(t('Open the courses'), {
                    icon: 'book',
                    onclick: () => go('path')
                })),
                h('a.btn.btn-tonal.btn-block', {href: 'verify.php'}, icon('cert'), h('span', t('Verify a certificate'))),
            ]
        };
    }

    function certRow(c) {
        return h('a.cert-row', {
                href: certUrl(c.certificate.code),
                target: '_blank',
                rel: 'noopener',
                title: t('Open the certificate')
            }, tile('icon', 'cert'), h('div.grow', h('strong', c.title), h('p.muted', `${c.certificate.score}% · ${t('in {l}', {l: langName(c.certificate.lang)})} · ${UI.fmtDate(c.certificate.issuedAt.slice(0, 10))} · ${c.certificate.name}`)), icon('right'));
    }

    // ---------------------------------------------------------------- profile picture

    /**
     * The picture shop: a character (or the initial), an accessory and a frame on a background. Free and bought items
     * are worn at once with Save; the others show in the preview with their price and a button to buy them with Sparks.
     */
    function openAvatarShop() {
        const now = Avatars.parse(myAvatar());
        let pick = {
            character: now.character,
            background: now.background || 'violet',
            accessory: now.accessory,
            frame: now.frame
        };
        let kind = 'character';
        const dict = {
            character: Avatars.CHARACTERS,
            accessory: Avatars.ACCESSORIES,
            frame: Avatars.FRAMES,
            background: Avatars.BACKGROUNDS
        };
        const item = id => S.state.shop.find(x => x.id === id);
        const owned = id => !id || (item(id) && item(id).owned);
        const preview = h('div.av-preview');
        const tabs = h('div');
        const grid = h('div.av-grid');
        const buyBox = h('div.av-buy');
        const save = btn(t('Save'), {icon: 'check', onclick: wear});
        const wallet = h('p.muted.small');

        function draw() {
            const topParts = [pick.character ? Avatars.name(Avatars.CHARACTERS[pick.character]) : t('Your initial')];
            if (pick.accessory) topParts.push(Avatars.name(Avatars.ACCESSORIES[pick.accessory]));
            const subParts = [Avatars.name(Avatars.BACKGROUNDS[pick.background])];
            if (pick.frame) subParts.push(Avatars.name(Avatars.FRAMES[pick.frame]));
            preview.replaceChildren(avatar(S.state.user.name, 'xl', Avatars.encode(pick)),
                h('div', h('strong', topParts.join(' · ')), h('span.muted', subParts.join(' · '))));
            tabs.replaceChildren(seg([['character', t('Characters')], ['accessory', t('Accessories')], ['frame', t('Frames')], ['background', t('Backgrounds')]], kind, v => {
                kind = v;
                draw();
            }));
            const items = S.state.shop.filter(x => x.kind === kind && dict[kind][x.id]).sort((a, b) => a.price - b.price);
            const emptyOpt = kind !== 'background' ? [{id: '', owned: true, price: 0}] : [];
            const tiles = emptyOpt.concat(items).map(x => {
                const on = pick[kind] === x.id;
                const face = Avatars.encode(Object.assign({}, pick, {[kind]: x.id}));
                const label = x.id ? Avatars.name(dict[kind][x.id]) : kind === 'character' ? t('Your initial') : t('None');
                return h('button.av-tile' + (on ? '.on' : '') + (x.owned ? '' : '.locked'), {
                        type: 'button', 'aria-pressed': String(on), onclick: () => {
                            pick[kind] = x.id;
                            draw();
                        }
                    }, avatar(S.state.user.name, 'md', face), h('span.av-name', label),
                    x.owned ? h('span.av-price.own', icon('check'), x.price ? t('Owned') : t('Free')) : h('span.av-price', icon('spark'), String(x.price)));
            });
            grid.replaceChildren(...tiles);
            // What is in the preview but not owned yet: buy it, one item at a time
            const missing = [pick.character, pick.accessory, pick.frame, pick.background].filter(id => !owned(id));
            buyBox.replaceChildren(...missing.map(id => {
                const it = item(id);
                const short = S.state.user.points < it.price;
                const label = Avatars.name(Avatars.item(id));
                const b = btn(t('Buy {name} · {n}', {name: label, n: it.price}), {
                    icon: 'spark', kind: short ? 'tonal' : 'filled', disabled: short, onclick: async () => {
                        if (!await confirm(t('Buy {name}?', {name: label}), t('It costs {n} Sparks: you have {m}.', {
                            n: it.price,
                            m: S.state.user.points
                        }), t('Buy'))) return;
                        try {
                            applyState(await busy(b, () => Api.post('avatar.buy', {item: id})));
                            toast(t('Bought: {name}', {name: label}), 'ok');
                            draw();
                        } catch (e) {
                            toast(e.message, 'error');
                        }
                    }
                });
                return h('div.av-buy-row', b, short ? h('p.muted.small', t('You need {n} more Sparks.', {n: it.price - S.state.user.points})) : null);
            }));
            save.disabled = !!missing.length;
            wallet.textContent = t('You have {n} Sparks. Earn more with levels, games, badges and the daily challenge.', {n: S.state.user.points});
        }

        async function wear() {
            try {
                applyState(await busy(save, () => Api.post('avatar.set', pick)));
                s.close();
                toast(t('Profile picture updated'), 'ok');
                render();
            } catch (e) {
                toast(e.message, 'error');
            }
        }

        const s = sheet({
            title: t('Profile picture'), body: [preview, buyBox, tabs, grid, wallet],
            actions: [btn(t('Cancel'), {kind: 'text', onclick: () => s.close()}), save]
        });
        draw();
    }

    // ---------------------------------------------------------------- profile

    function viewProfile() {
        const row = (ic, label, onclick, danger) => h('button.setting' + (danger ? '.danger' : ''), {
            type: 'button',
            onclick
        }, icon(ic), h('span', label), icon('right'));
        const u = S.state.user;
        return {
            title: t('Profile'), back: 'home', tab: 'profile', body: [
                h('div.card.pad.profile-head', h('button.avatar-edit', {
                    type: 'button',
                    'aria-label': t('Change profile picture'),
                    onclick: openAvatarShop
                }, avatar(u.name, 'lg', myAvatar()), h('i', icon('edit'))), h('div.grow', h('strong', u.name), h('p.muted', '@' + u.username), h('p.muted', u.email))),
                APP ? null : rankCard(),
                h('h2.section-title', t('Preferences')),
                seg(I18N.langs, I18N.lang, I18N.set),
                seg([['auto', t('Automatic')], ['light', t('Light')], ['dark', t('Dark')]], UI.store.get('theme', 'auto'), v => {
                    UI.store.set('theme', v);
                    UI.applyTheme();
                }),
                h('h2.section-title', t('Ranking')),
                seg([['on', t('Show me in the ranking')], ['off', t('Keep me out')]], u.onBoard ? 'on' : 'off', async v => {
                    try {
                        applyState(await Api.post('board.join', {on: v === 'on'}));
                    } catch (e) {
                        toast(e.message, 'error');
                    }
                }),
                h('p.muted.small', t('Your username is the only thing others see, next to your score.')),
                h('h2.section-title', t('Account')),
                h('div.group', row('image', t('Profile picture'), openAvatarShop), row('person', t('Change username'), () => renderUsername(true)), row('group', t('Friends'), () => go('friends')), row('bell', t('Notifications'), notificationSettings), row('edit', t('Name'), editProfile), row('lock', u.hasPassword ? t('Change password') : t('Set a password'), editPassword), window.Identity ? row('link', Identity.text('methods'), Identity.methods) : null,
                    u.role >= 5 ? h('a.setting', {href: 'admin.html'}, icon('shield'), h('span', t('Admin portal')), icon('right')) : null,
                    h('a.setting', {href: 'privacy.html', onclick: APP ? openPrivacy : null}, icon('info'), h('span', t('Privacy')), icon('right')),
                    row('logout', t('Sign out'), async () => {
                        await Api.post('auth.logout', {}).catch(() => null);
                        S.user = null;
                        S.loaded = false;
                        render();
                    }),
                    row('delete', t('Delete account'), deleteAccount, true)),
                h('h2.section-title', t('Support the project')),
                h('a.donate', {
                    href: DONATE_URL,
                    target: '_blank',
                    rel: 'noopener'
                }, h('span.quick-ic', icon('heart')), h('span.grow', h('strong', t('Donate')), h('span', t('Fucina is open source and free. A donation supports the project.'))), icon('right')),
                h('div.center.made-by', h('a.sm-credit', {
                    href: AUTHOR_URL,
                    target: '_blank',
                    rel: 'noopener'
                }, h('span', t('Developed by')), ' Saverio Morelli')),
                h('div.center', h('button.version-btn', {type: 'button', onclick: releaseNotes}, 'Fucina ' + VERSION)),
            ]
        };
    }

    /** Everyone needs a username: it is the only public data of an account, and the app stops here until it is chosen. */
    function renderUsername(changing) {
        const current = S.state.user.username || '';
        const name = UI.input({
            value: current,
            autocomplete: 'off',
            autocapitalize: 'off',
            spellcheck: false,
            maxlength: 20
        });
        const err = h('div.err-box', {hidden: true});
        const save = btn(changing ? t('Save') : t('Continue'), {type: 'submit', cls: 'btn-block'});
        const form = h('form', {
                novalidate: true, onsubmit: async e => {
                    e.preventDefault();
                    err.hidden = true;
                    try {
                        applyState(await busy(save, () => Api.post('auth.username', {username: name.value})));
                        render();
                    } catch (ex) {
                        err.textContent = ex.message;
                        err.hidden = false;
                    }
                }
            }, UI.field(t('Username'), name), h('p.muted.small', t('3 to 20 letters, numbers, dots or underscores. It is the only thing others can see about you: avoid your real name if you prefer.')), err, h('div.spacer'), save,
            changing ? h('div.center', btn(t('Cancel'), {kind: 'text', onclick: render})) : null);
        root.replaceChildren(h('div.auth', langPill('.on-auth'), h('div.auth-top', mascot('happy', 'auth-pet'), h('h1', changing ? t('Change username') : t('Choose your username')), h('p', t('This is how others find you'))), h('div.auth-body', form)));
    }

    // In the Android app notifications go through Firebase (UI.app.pushToken), in the browser through Web Push
    const nativePush = () => UI.app.pushAvailable();
    const pushReady = () => nativePush() || ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);

    function keyBytes(text) {
        const raw = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - text.length % 4) % 4));
        return Uint8Array.from(raw, c => c.charCodeAt(0));
    }

    /** This device receives notifications when the browser allows them and it is subscribed. */
    async function deviceSubscription() {
        if (nativePush()) {
            const endpoint = UI.store.get('nativeEndpoint', '');
            return endpoint && UI.app.notificationPermission() === 'granted' ? {endpoint} : null;
        }
        if (!pushReady() || Notification.permission !== 'granted') return null;
        return (await navigator.serviceWorker.ready).pushManager.getSubscription();
    }

    async function setDevice(on) {
        if (nativePush()) {
            if (!on) {
                const endpoint = UI.store.get('nativeEndpoint', '');
                if (endpoint) await Api.post('push.unsubscribe', {endpoint});
                UI.store.set('nativeEndpoint', '');
                return;
            }
            let endpoint;
            try {
                endpoint = 'fcm:' + await UI.app.pushToken();
            } catch (e) {
                throw new Error(e.message === 'denied' ? t('Permission denied: you can turn them on in the phone settings.') : t('Notifications are not available on this device.'));
            }
            await Api.post('push.subscribe', {endpoint});
            UI.store.set('nativeEndpoint', endpoint);
            return;
        }
        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();
        if (!on) {
            if (sub) {
                await Api.post('push.unsubscribe', {endpoint: sub.endpoint});
                await sub.unsubscribe();
            }
            return;
        }
        if (await Notification.requestPermission() !== 'granted') throw new Error(APP ? t('Permission denied: you can turn them on in the settings of the device.') : t('Permission denied: you can turn them on in the browser settings.'));
        const {publicKey} = await Api.get('push.key');
        if (!publicKey) throw new Error(t('Notifications are not available on this device.'));
        if (!sub) sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: keyBytes(publicKey)
        });
        await Api.post('push.subscribe', {endpoint: sub.endpoint});
    }

    /** In the app: registers the device token again at every start, since Firebase can replace it. */
    function refreshNativeDevice() {
        if (!nativePush() || !UI.store.get('nativeEndpoint', '') || UI.app.notificationPermission() !== 'granted') return;
        setDevice(true).catch(() => {
        });
    }

    /** The device is a choice of this browser; the kinds and reminder hours follow the account, on every device. */
    async function notificationSettings() {
        const kinds = [
            ['daily', 'calendar', t('Daily challenge'), t('A reminder if you have not done it yet'), true],
            ['streak', 'fire', t('Streak at risk'), t('When your streak is about to end'), true],
            ['prizes', 'trophy', t('Prizes'), t('When you make the podium'), false],
            ['friends', 'group', t('Friends'), t('When someone adds you'), false]
        ];
        const box = h('div');
        const s = sheet({
            title: t('Notifications'),
            body: [box],
            actions: [btn(t('Close'), {onclick: () => s.close()})]
        });

        const info = await Api.get('notify.get').catch(() => null);
        let off = new Set((info && info.off) || (S.state && S.state.user && S.state.user.notifyOff) || []);
        let hours = Object.assign({
            daily: 18,
            streak: 18
        }, (info && info.hours) || (S.state && S.state.user && S.state.user.notifyHours) || {});
        const serverOffset = typeof (info && (info.serverOffset ?? info.server_offset)) === 'number'
            ? (info.serverOffset ?? info.server_offset)
            : (typeof (S.state && (S.state.serverOffset ?? S.state.server_offset)) === 'number'
                ? (S.state.serverOffset ?? S.state.server_offset)
                : 1);
        const serverTz = (info && (info.serverTz || info.server_tz)) || (S.state && (S.state.serverTz || S.state.server_tz)) || 'Europe/Rome';
        const serverTime = (info && (info.serverTime || info.server_time)) || (S.state && (S.state.serverTime || S.state.server_time)) || '';
        const localOffset = -new Date().getTimezoneOffset() / 60;
        const tzDiff = Math.round(localOffset - serverOffset);

        function currentServerTimeString() {
            if (serverTime) return serverTime;
            try {
                return new Intl.DateTimeFormat([], {
                    timeZone: serverTz,
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false
                }).format(new Date());
            } catch (e) {
                const d = new Date(Date.now() + (serverOffset * 60 + new Date().getTimezoneOffset()) * 60000);
                return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
            }
        }

        async function paint() {
            const sub = await deviceSubscription().catch(() => null);

            const items = kinds.map(([key, ic, title, text, isSched]) => {
                const isOn = !off.has(key);
                let hourSelect = null;
                if (isSched) {
                    hourSelect = h('select.ctl.notify-select', {
                        disabled: !isOn || undefined,
                        'aria-label': t('Time'),
                        onchange: async e => {
                            const newH = parseInt(e.target.value, 10);
                            hours[key] = newH;
                            try {
                                const res = await Api.post('notify.save', {off: [...off], hours});
                                if (res.notifyHours) hours = res.notifyHours;
                                if (S.state.user) S.state.user.notifyHours = hours;
                                toast(t('Notification settings saved'), 'ok');
                            } catch (err) {
                                toast(err.message, 'error');
                            }
                        }
                    });
                    for (let hVal = 0; hVal < 24; hVal++) {
                        const hPad = String(hVal).padStart(2, '0');
                        let label = hPad + ':00';
                        if (hVal === 18) label += ' (' + t('default') + ')';
                        if (tzDiff !== 0) {
                            let localH = (hVal + tzDiff) % 24;
                            if (localH < 0) localH += 24;
                            label += ' · ' + t('{h}:00 on your device', {h: String(localH).padStart(2, '0')});
                        }
                        const opt = h('option', {
                            value: hVal,
                            selected: (hours[key] ?? 18) === hVal || undefined
                        }, label);
                        hourSelect.appendChild(opt);
                    }
                }

                const tag = isSched ? h('span.notify-tag.tag-sched', t('Reminder')) : h('span.notify-tag.tag-live', t('Immediate'));
                const sw = h('button.setting.toggle', {
                    type: 'button',
                    role: 'switch',
                    'aria-checked': isOn ? 'true' : 'false',
                    onclick: async () => {
                        if (off.has(key)) off.delete(key); else off.add(key);
                        try {
                            const res = await Api.post('notify.save', {off: [...off], hours});
                            off = new Set(res.notifyOff);
                            if (res.notifyHours) hours = res.notifyHours;
                            if (S.state.user) {
                                S.state.user.notifyOff = res.notifyOff;
                                S.state.user.notifyHours = hours;
                            }
                        } catch (err) {
                            toast(err.message, 'error');
                        }
                        paint();
                    }
                }, icon(ic), h('span', h('div.notify-head', h('strong', title), tag), text ? h('small', text) : null), h('i.switch' + (isOn ? '.on' : '')));

                const hourRow = isSched ? h('div.notify-hour-row' + (isOn ? '' : '.disabled'),
                    h('label', t('Time:')),
                    hourSelect
                ) : null;

                return h('div.notify-item', sw, hourRow);
            });

            const tzBox = h('div.notify-tz-box',
                icon('timer'),
                h('span', t('Times are based on the server timezone ({tz}, current server time: {time}).', {
                    tz: serverTz,
                    time: currentServerTimeString()
                }))
            );

            box.replaceChildren(
                pushReady() ? h('div.group', h('button.setting.toggle', {
                        type: 'button', role: 'switch', 'aria-checked': sub ? 'true' : 'false', onclick: async e => {
                            e.currentTarget.disabled = true;
                            await setDevice(!sub).catch(err => toast(err.message, 'error'));
                            paint();
                        }
                    }, icon('bell'), h('span', h('strong', t('On this device')), h('small', sub ? t('On') : t('Off'))), h('i.switch' + (sub ? '.on' : ''))))
                    : banner('info', 'info', t('Not available here'), APP ? t('Notifications do not reach this device yet: your choices are valid on the others.') : t('This browser cannot receive notifications. On iPhone, add Fucina to the home screen first.')),
                h('h2.section-title', t('Notify me about')),
                h('div.group', items),
                tzBox,
                h('p.muted.small', t('Your choices follow your account. The content never passes through the push services.'))
            );
        }

        paint();
    }

    /** In the app the policy opens over the screen: what was being written there stays. */
    function openPrivacy(e) {
        e.preventDefault();
        const page = h('iframe.doc-frame', {src: 'privacy.html' + (I18N.lang === 'it' ? '' : '#en'), title: t('Privacy')});
        page.addEventListener('load', () => {
            const doc = page.contentDocument;
            if (!doc) return;
            const bar = doc.querySelector('.appbar');
            if (bar) bar.remove(); // its arrow would open the app in here
            doc.querySelectorAll('a[href]').forEach(a => {
                const to = a.getAttribute('href');
                if (to[0] !== '#') a.target = '_blank';
                else a.onclick = ev => (ev.preventDefault(), doc.querySelector(to)?.scrollIntoView()); // no step more for the back gesture
            });
        });
        const s = sheet({
            title: t('Privacy'), cls: 'tall', body: [page],
            actions: [btn(t('Close'), {onclick: () => s.close()})]
        });
    }

    function releaseNotes() {
        const s = sheet({
            title: t('Release notes'),
            body: [h('div.releases', RELEASES.map(r => h('section.release', h('h3', r.v, h('small', UI.fmtDate(r.date))), h('ul', (r[I18N.lang] || r.en).map(n => h('li', n))))))],
            actions: [btn(t('Close'), {onclick: () => s.close()})]
        });
    }

    function editProfile() {
        const name = UI.input({value: S.state.user.name, maxlength: 80});
        const save = btn(t('Save'), {
            onclick: async () => {
                try {
                    applyState(await busy(save, () => Api.post('auth.profile', {name: name.value})));
                    s.close();
                    setTimeout(render, 150);
                } catch (e) {
                    toast(e.message, 'error');
                }
            }
        });
        const s = sheet({
            title: t('Name'),
            body: [UI.field(t('Name'), name), h('p.sheet-text', t('Email: {email}', {email: S.state.user.email})), h('p.muted.small', t('The email identifies your account and cannot be changed.'))],
            actions: [btn(t('Cancel'), {kind: 'text', onclick: () => s.close()}), save]
        });
    }

    function editPassword() {
        const cur = UI.input({type: 'password', autocomplete: 'current-password'});
        const pw = UI.input({type: 'password', autocomplete: 'new-password'});
        const save = btn(t('Save'), {
            onclick: async () => {
                try {
                    await busy(save, () => Api.post('auth.password', {current: cur.value, password: pw.value}));
                    await refresh();
                    s.close();
                    toast(t('Password updated'), 'ok');
                } catch (e) {
                    toast(e.message, 'error');
                }
            }
        });
        const s = sheet({
            title: t('Password'),
            body: [S.state.user.hasPassword ? UI.field(t('Current password'), cur) : null, UI.field(t('New password (min. 8 characters)'), pw)],
            actions: [btn(t('Cancel'), {kind: 'text', onclick: () => s.close()}), save]
        });
    }

    function deleteAccount() {
        const pw = UI.input({type: 'password', autocomplete: 'current-password'});
        const del = btn(t('Delete everything'), {
            kind: 'danger', onclick: async () => {
                try {
                    await busy(del, () => Api.post('auth.delete', {password: pw.value}));
                    s.close();
                    S.user = null;
                    S.loaded = false;
                    setTimeout(render, 150);
                } catch (e) {
                    toast(e.message, 'error');
                }
            }
        });
        const s = sheet({
            title: t('Delete account'),
            body: [h('p.sheet-text', t('Progress, badges and certificates are deleted for good, and your certificate links stop working.')), S.state.user.hasPassword ? UI.field(t('Password'), pw) : null],
            actions: [btn(t('Cancel'), {kind: 'text', onclick: () => s.close()}), del]
        });
    }

    // ---------------------------------------------------------------- sign in

    /**
     * After signing up: the account opens with the link of the email. The server gives the same answer
     * when the address already has an account, so the text covers that case too.
     */
    function checkEmail(address) {
        UI.store.set('authMode', 'login');
        renderAuth('login');
        const s = sheet({
            title: t('Confirm your email'),
            body: [h('p.sheet-text', t('We sent a link to {email}: open it to activate your account and sign in. It may take a minute, check spam too. If you already have an account with this address, just sign in.', {email: address}))],
            actions: [btn(t('Got it'), {onclick: () => s.close()})]
        });
    }

    function renderAuth(mode) {
        mode = mode || UI.store.get('authMode', 'register');
        document.documentElement.classList.toggle('auth-new', mode === 'register'); // the longer form has less room for the rest
        const err = h('div.err-box', {hidden: true});
        const name = UI.input({autocomplete: 'name', autocapitalize: 'words', enterkeyhint: 'next', maxlength: 80});
        const email = UI.input({type: 'email', autocomplete: 'email', inputmode: 'email', autocapitalize: 'off', enterkeyhint: 'next'});
        const pw = UI.input({type: 'password', autocomplete: mode === 'login' ? 'current-password' : 'new-password', enterkeyhint: 'go'});
        const privacy = h('input', {type: 'checkbox'});
        const gslot = h('div.google-slot');
        const sav = window.Identity ? Identity.button(S.config.savAccount) : null;
        const submit = btn(mode === 'login' ? t('Sign in') : t('Create account'), {type: 'submit', cls: 'btn-block'});
        const form = h('form', {
                novalidate: true, onsubmit: async e => {
                    e.preventDefault();
                    err.hidden = true;
                    try {
                        const d = await busy(submit, () => mode === 'login'
                            ? Api.post('auth.login', {email: email.value, password: pw.value}, {silentAuth: true})
                            : Api.post('auth.register', {
                                name: name.value,
                                email: email.value,
                                password: pw.value,
                                acceptPrivacy: privacy.checked
                            }, {silentAuth: true}));
                        if (d.checkEmail) return checkEmail(email.value.trim());
                        S.user = d.user;
                        start();
                    } catch (ex) {
                        err.textContent = ex.message;
                        err.hidden = false;
                    }
                }
            },
            mode === 'register' ? UI.field(t('Name'), name) : null, UI.field('Email', email), UI.field(mode === 'login' ? t('Password') : t('Password (min. 8 characters)'), pw),
            mode === 'register' ? h('label.check', privacy, h('span', t('I have read and accept the '), h('a', {
                href: 'privacy.html',
                target: '_blank',
                rel: 'noopener',
                onclick: APP ? openPrivacy : null
            }, t('privacy policy')))) : null,
            err, h('div.spacer'), submit,
            mode === 'login' ? h('div.center', {style: {marginTop: '6px'}}, btn(t('Forgot your password?'), {
                kind: 'text', onclick: () => {
                    const s = sheet({
                        title: t('Forgot password'),
                        body: [h('p.sheet-text', t('Write to us through the contact form, from the email address of your account: we will help you get back in.')), h('div.btn-row', h('a.btn.btn-tonal', {
                            href: CONTACT_URL,
                            target: '_blank',
                            rel: 'noopener'
                        }, h('span', t('Open the contact form'))))],
                        actions: [btn(t('Got it'), {onclick: () => s.close()})]
                    });
                }
            })) : null);
        const features = cls => h('ul.features.' + cls,
            h('li', tile('icon', 'book', 'sm'), t('From HTML to Python, Java and Rust, level after level')),
            h('li', tile('icon', 'game', 'sm'), t('Games, drills and daily challenges')),
            h('li', tile('icon', 'spark', 'sm'), t('Earn Sparks and spend them on hints')),
            h('li', tile('icon', 'cert', 'sm'), t('A certificate for every course you complete')));
        root.replaceChildren(h('div.auth', langPill('.on-auth'),
            h('div.auth-top', h('div.auth-brand', h('img', {
                src: LOGO,
                alt: ''
            }), h('h1', 'Fucina')), h('p', t('Where the code is forged')), mascot('happy', 'auth-pet'), APP ? null : features('desk-only')),
            h('div.auth-body',
                seg([['login', t('Sign in')], ['register', t('Create account')]], mode, v => {
                    UI.store.set('authMode', v);
                    renderAuth(v);
                }),
                S.config.googleClientId ? gslot : null, sav,
                S.config.googleClientId || sav ? h('div.divider-text', t('or with your email')) : null,
                form,
                h('div.auth-verify',
                    h('a.btn.btn-tonal.btn-block.auth-verify-btn', {href: 'verify.php'},
                        icon('cert'),
                        h('span', t('Verify a certificate'))
                    )
                ),
                APP ? null : features('mob-only'))));
        document.title = 'Fucina';
        if (S.config.googleClientId) UI.googleButton(gslot, S.config.googleClientId, googleSignIn, mode === 'login' ? 'continue_with' : 'signup_with');
    }

    async function googleSignIn(credential) {
        try {
            const d = await Api.post('auth.google', {credential}, {silentAuth: true});
            S.user = d.user;
            start();
        } catch (e) {
            if (window.Identity && Identity.handle(e)) return;
            if (e.code !== 'needs_signup') return toast(e.message, 'error');
            const privacy = h('input', {type: 'checkbox'});
            const ok = btn(t('Create account'), {
                onclick: async () => {
                    if (!privacy.checked) return toast(t('To continue, accept the privacy policy.'), 'error');
                    const d = await busy(ok, () => Api.post('auth.google', {
                        credential,
                        acceptPrivacy: true
                    }, {silentAuth: true}));
                    s.close();
                    S.user = d.user;
                    setTimeout(start, 150);
                }
            });
            const s = sheet({
                title: t('Create your account'),
                body: [h('p.sheet-text', e.data.email), h('label.check', privacy, h('span', t('I have read and accept the '), h('a', {
                    href: 'privacy.html',
                    target: '_blank',
                    rel: 'noopener',
                    onclick: APP ? openPrivacy : null
                }, t('privacy policy'))))],
                actions: [btn(t('Cancel'), {kind: 'text', onclick: () => s.close()}), ok]
            });
        }
    }

    function fatal(title, text, action) {
        root.replaceChildren(h('div.auth', langPill('.on-auth'), h('div.auth-top', h('div.auth-brand', h('img', {
                src: LOGO,
                alt: ''
            }), h('h1', 'Fucina')), h('p', title), mascot('sad', 'auth-pet')),
            h('div.auth-body.center', h('p', text), action || btn(t('Try again'), {onclick: start}))));
    }

    // ---------------------------------------------------------------- email check (see auth.resend and auth.verify)

    /** Until the address is confirmed the account can do nothing else: the server refuses every call. */
    function verifyGate() {
        const status = h('p.center', {role: 'status'});
        const check = btn(t('I’ve confirmed it'), {
            icon: 'check', onclick: async () => {
                try {
                    const d = await busy(check, () => Api.get('auth.me', {silentAuth: true}));
                    S.user = d.user;
                    if (!S.user || !S.user.mustVerify) return start();
                    status.textContent = t('Not confirmed yet: open the link in the email.');
                } catch (e) {
                    status.textContent = e.message;
                }
            }
        });
        const resend = btn(t('Send the link again'), {
            kind: 'tonal', onclick: async () => {
                try {
                    const d = await busy(resend, () => Api.post('auth.resend', {}, {silentAuth: true}));
                    if (d.user && !d.user.mustVerify) return start();
                    status.textContent = t('New link sent to {email}. It may take a minute: check spam too.', {email: S.user.email});
                } catch (e) {
                    status.textContent = e.message;
                }
            }
        });
        const out = btn(t('Sign out'), {
            kind: 'text', onclick: async () => {
                try {
                    await Api.post('auth.logout', {}, {silentAuth: true});
                } catch (e) { /* the cookie expires by itself */
                }
                S.user = null;
                S.loaded = false;
                render();
            }
        });
        root.replaceChildren(h('div.auth', langPill('.on-auth'), h('div.auth-top', h('div.auth-brand', h('img', {
                src: LOGO,
                alt: ''
            }), h('h1', 'Fucina')), h('p', t('Confirm your email')), mascot('happy', 'auth-pet')),
            h('div.auth-body.center', h('p', t('We sent a link to {email}. Open it to start using your account: until then the account stays locked.', {email: S.user.email})),
                status, h('div.verify-actions', check, resend, out))));
        document.title = t('Confirm your email') + ' · Fucina';
    }

    /** The link of the email: a button confirms it, so that mail scanners opening links change nothing. */
    function confirmEmailLink(token) {
        return new Promise(resolve => {
            const ok = btn(t('Confirm email'), {
                icon: 'check', onclick: async () => {
                    try {
                        const d = await busy(ok, () => Api.post('auth.verify', {token}, {silentAuth: true}));
                        S.user = d.user;
                        s.close();
                        toast(t('Email confirmed. Let’s go!'), 'ok');
                    } catch (e) {
                        toast(e.message, 'error');
                    }
                }
            });
            const s = sheet({
                title: t('Confirm your email'),
                body: [h('p.sheet-text', t('Tap the button to confirm the address of your Fucina account.'))],
                actions: [ok],
                onclose: resolve
            });
        });
    }

    // Google and SavAccount: joining an account that already exists, new accounts, ways of signing in (../identity/)
    if (window.Identity) Identity.setup({
        name: 'Fucina',
        lang: () => I18N.lang,
        accent: 'var(--primary)',
        onAccent: 'var(--on-primary)',
        google: (slot, cb) => S.config.googleClientId && UI.googleButton(slot, S.config.googleClientId, cb, 'continue_with'),
    });

    async function start() {
        const token = new URLSearchParams(location.search).get('verify');
        if (token) {
            // Out of the address bar at once: it must not stay in the history or be shared by mistake
            history.replaceState(null, '', location.pathname + location.hash);
            await confirmEmailLink(token);
        }
        try {
            const [me, cfg] = await Promise.all([Api.get('auth.me', {silentAuth: true}), Api.get('auth.config', {silentAuth: true}).catch(() => null)]);
            S.user = me.user;
            if (cfg) S.config = cfg;
            if (S.user && S.user.mustVerify) return verifyGate();
        } catch (e) {
            if (e.code === 'not_installed') return fatal(t('Installation not completed'), t('The database is not configured yet.'), h('a.btn.btn-filled', {href: 'install-db.php'}, t('Open install-db.php')));
            return fatal(t('Could not connect'), e.message);
        }
        if (!S.user) {
            S.loaded = false;
            return render();
        }
        render();
        try {
            await refresh();
            S.loaded = true;
            render();
            showPrizes();
        } catch (e) {
            if (e.code === 'email_unverified') return verifyGate();
            fatal(t('Could not load the data'), e.message);
        }
    }

    Api.onUnauthenticated(() => {
        S.user = null;
        S.loaded = false;
        UI.closeAllSheets();
        render();
    });
    window.addEventListener('hashchange', () => {
        if (UI.sheetsOpen()) UI.closeAllSheets();
        returned = track();
        held = null;
        render();
    });
    window.addEventListener('scroll', () => {
        if (drawn === here()) spots.set(drawn, window.scrollY);
    }, {passive: true});
    // A tablet that is turned: the sections change layout, a lesson or a game under way must not start again
    DESK.addEventListener('change', () => S.loaded && !FULL_SCREEN.includes(route().name) && render());
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', UI.applyTheme);

    UI.applyTheme();
    if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => null));
    start();
})();
