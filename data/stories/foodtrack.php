<?php
/**
 * How FoodTrack was designed: the university project (Progettazione di Applicazioni Mobili, University of Udine)
 * from the idea to the app, shown under the screenshots of its page (pages/project.php).
 *
 *   img    the pictures in assets/projects/<slug>/design/<name>.jpg, with their width and height
 *   docs   the documents in assets/projects/<slug>/docs/ (with the watermark: foodtrack/tools/watermark-docs.py) and their pages
 *   steps  per language: heading, label, icon (of SavComponents), paragraphs, pictures as name => description
 */
return [
    'img' => [
        'sketch-1' => [688, 967], 'sketch-2' => [688, 905], 'sketch-3a' => [719, 933], 'sketch-3b' => [618, 861],
        'wire-flow' => [1203, 852], 'wire-spaces' => [1203, 526], 'wire-lists' => [1203, 532], 'wire-recipes' => [1203, 667],
        'mood-1' => [937, 831], 'mood-2' => [937, 831], 'mood-3' => [937, 831], 'mood-4' => [937, 831],
        'hifi-spaces' => [339, 755], 'hifi-lists' => [339, 755], 'hifi-list' => [339, 755], 'hifi-recipe' => [339, 755],
        'hifi-tips' => [485, 526], 'hifi-flow' => [1203, 705],
    ],
    'docs' => ['assignment-1.pdf' => 6, 'assignment-2.pdf' => 20, 'implementation-report.pdf' => 17],
    'it' => [
        'title' => 'Come è nata',
        'lede' => 'FoodTrack è nata come progetto del corso di Progettazione di Applicazioni Mobili all’Università di Udine, con un percorso di progettazione centrata sull’utente: dall’idea agli sketch su carta, dal wireframe al prototipo, con prove su persone vere a ogni passaggio.',
        'steps' => [
            ['L’idea', 'Assignment 1', 'zap', [
                'Troppo cibo finisce nella spazzatura perché ci si dimentica di cosa c’è in casa. L’idea è un’app che tenga traccia di quello che c’è in frigo, in freezer e in dispensa, avvisi prima che scada e suggerisca ricette con quello che c’è già.',
                'Il pubblico: studenti fuori sede, ricercatori, giovani lavoratori, chi ha poco tempo e chi cucina per tutta la famiglia. Da tre personas (Paolo, 19 anni, studente fuori sede; Manuela, 43 anni, dirigente con due figli; Arturo, 55 anni, domestico in una casa di sette persone) è nata la persona primaria, Luca: 32 anni, consulente sempre di corsa, che vuole sapere cosa ha in casa senza sistemi complicati.',
                'Sette app concorrenti analizzate (Cookpad, SuperCook, Bring!, Frigo Magic, Yuka, Samsung Food e Mealime) e quattordici requisiti in ordine di priorità. Quello che nessuna faceva: dire se un prodotto appena scaduto si può ancora consumare e proporre ricette con gli alimenti in scadenza.',
            ], []],
            ['Gli sketch su carta', 'Bassa fedeltà', 'edit', [
                'Tre versioni di sketch. La prima aveva in basso Ricerca, Home, Aggiungi e Impostazioni, ma Aggiungi era solo un elenco di azioni e la navigazione risultava macchinosa.',
                'La seconda toglieva Aggiungi e portava un pulsante flottante e i pannelli dal basso, per creare un alimento senza lasciare la schermata; spazi e alimenti insieme nella Home, però, si confondevano.',
                'La terza è ripartita da zero attorno a tre blocchi, nell’ordine in cui si usano: Liste della spesa, Spazi e Ricette. Si apre sugli Spazi, con in alto gli avvisi dei prodotti in scadenza, e usa schermate e componenti uguali per azioni simili.',
            ], [
                'sketch-1' => 'Primo sketch: Home, Ricerca, Aggiungi e Impostazioni',
                'sketch-2' => 'Secondo sketch: Home con pulsante flottante e pannelli dal basso',
                'sketch-3a' => 'Terzo sketch: Spazi, prodotti e liste della spesa',
                'sketch-3b' => 'Terzo sketch: ricette e dettagli',
            ]],
            ['Il wireframe', 'Media fedeltà', 'layout', [
                'Il terzo sketch è diventato un wireframe interattivo in Figma, provato da cinque persone del pubblico scelto. Ognuna aveva un solo compito reale, come «stai tornando a casa stanco e vuoi cucinare con quello che c’è», per vedere come si orienta chi apre l’app per la prima volta.',
                'Dalle prove sono arrivate modifiche concrete: il testo sotto le icone della barra, avvisi che si possono chiudere, liste della spesa divise in «da acquistare» e «acquistati», un avviso se un prodotto è già in casa, l’apertura automatica della lista o dello spazio appena creati e gli ingredienti mancanti di una ricetta aggiunti alla lista con un tocco.',
            ], [
                'wire-flow' => 'Wireframe in Figma: il flusso tra le schermate',
                'wire-spaces' => 'Wireframe: Spazi, prodotti e avvisi',
                'wire-lists' => 'Wireframe: liste della spesa',
                'wire-recipes' => 'Wireframe: ricerca e dettaglio delle ricette',
            ]],
            ['I colori', 'Mood board', 'palette', [
                'Quattro mood board, ognuna con un colore legato al cibo e alla psicologia dei colori: arancione (vitalità), marrone (terra ed equilibrio), viola (opulenza) e verde (freschezza).',
                'Ha vinto il verde, il colore del cibo fresco in ogni cultura, con un arancione scuro per le azioni, che richiama il fare e il creare. Il carattere è quello del dispositivo, così rispetta le dimensioni e gli spessori scelti da chi ne ha bisogno.',
            ], [
                'mood-1' => 'Mood board 1: arancione con accento azzurro',
                'mood-2' => 'Mood board 2: marrone con accento verde acqua',
                'mood-3' => 'Mood board 3: viola con accento arancione',
                'mood-4' => 'Mood board 4, quella scelta: verde con accento arancione',
            ]],
            ['Il prototipo', 'Alta fedeltà', 'phone', [
                'Il prototipo ad alta fedeltà, sempre in Figma, aggiunge uno stile per ogni spazio e ogni lista, il nutri-score come scala, i filtri, i tempi delle ricette e le quantità da comprare.',
                'Riprovato con le stesse persone e con persone nuove: tutte hanno portato a termine il compito da sole. L’unico dubbio, la parola «carrello», è stato chiarito con due suggerimenti che compaiono una volta sola.',
            ], [
                'hifi-spaces' => 'Prototipo: Spazi con l’avviso dei prodotti in scadenza',
                'hifi-lists' => 'Prototipo: liste della spesa',
                'hifi-list' => 'Prototipo: una lista con i prodotti da acquistare e nel carrello',
                'hifi-recipe' => 'Prototipo: dettaglio di una ricetta',
                'hifi-tips' => 'Prototipo: i due suggerimenti sul carrello',
                'hifi-flow' => 'Prototipo in Figma: il flusso tra le schermate',
            ]],
            ['Dall’università a oggi', 'Implementazione', 'code', [
                'La prima versione è stata un’app Flutter, il più possibile fedele al prototipo provato dalle persone; il report confronta ogni schermata con il prototipo e spiega ogni differenza.',
                'Quella di oggi è stata riscritta come web app, installabile anche su Android, e aggiunge quello che allora era rimasto fuori perché a bassa priorità: account e sincronizzazione, case condivise con chi vive con te, scansione del codice a barre e piano dei pasti della settimana.',
            ], []],
        ],
        'docs_title' => 'I documenti del progetto',
        'docs_text' => 'Le consegne del corso, complete, in italiano.',
        'docs' => [
            'assignment-1.pdf' => ['Assignment 1', 'Idea, pubblico, personas, analisi di sette app concorrenti e i quattordici requisiti.'],
            'assignment-2.pdf' => ['Assignment 2', 'Gli sketch, il wireframe, le mood board, il prototipo e i risultati delle prove a ogni passaggio.'],
            'implementation-report.pdf' => ['Report di implementazione', 'Ogni schermata del prototipo accanto a quella dell’app Flutter, con il perché di ogni differenza.'],
        ],
        'pages' => 'PDF · %d pagine',
        'download' => 'Scarica',
    ],
    'en' => [
        'title' => 'How it was made',
        'lede' => 'FoodTrack started as a project for the Mobile Application Design course at the University of Udine, following a user-centred design process: from the idea to paper sketches, from the wireframe to the prototype, tested with real people at every step.',
        'steps' => [
            ['The idea', 'Assignment 1', 'zap', [
                'Too much food ends up in the bin because people forget what they have at home. The idea is an app that keeps track of what is in the fridge, freezer and pantry, warns you before it expires and suggests recipes with what you already have.',
                'The audience: students living away from home, researchers, young workers, people short on time and people who cook for the whole family. Three personas (Paolo, 19, a student away from home; Manuela, 43, a manager with two children; Arturo, 55, a housekeeper in a home of seven) led to a primary persona, Luca: 32, a consultant always in a rush, who wants to know what is at home without complicated systems.',
                'Seven competing apps reviewed (Cookpad, SuperCook, Bring!, Frigo Magic, Yuka, Samsung Food and Mealime) and fourteen requirements in order of priority. What none of them did: tell you whether a product that has just expired can still be eaten, and suggest recipes with the food about to expire.',
            ], []],
            ['Paper sketches', 'Low fidelity', 'edit', [
                'Three rounds of sketches. The first had Search, Home, Add and Settings at the bottom, but Add was only a list of actions and moving around felt clumsy.',
                'The second dropped Add and brought a floating button and bottom sheets, to create a food item without leaving the screen; spaces and food items together on the Home, though, got mixed up.',
                'The third started over around three blocks, in the order you use them: Shopping lists, Spaces and Recipes. It opens on Spaces, with the alerts for food about to expire at the top, and uses the same screens and components for similar actions.',
            ], [
                'sketch-1' => 'First sketch: Home, Search, Add and Settings',
                'sketch-2' => 'Second sketch: Home with a floating button and bottom sheets',
                'sketch-3a' => 'Third sketch: Spaces, products and shopping lists',
                'sketch-3b' => 'Third sketch: recipes and details',
            ]],
            ['The wireframe', 'Medium fidelity', 'layout', [
                'The third sketch became an interactive wireframe in Figma, tried by five people from the chosen audience. Each had a single real task, such as “you are coming home tired and want to cook with what you have”, to see how someone opening the app for the first time finds their way.',
                'The tests brought concrete changes: text under the icons of the bar, alerts you can close, shopping lists split into “to buy” and “bought”, a warning when a product is already at home, the new list or space opening right after it is created, and the missing ingredients of a recipe added to a list with one tap.',
            ], [
                'wire-flow' => 'Figma wireframe: the flow between the screens',
                'wire-spaces' => 'Wireframe: Spaces, products and alerts',
                'wire-lists' => 'Wireframe: shopping lists',
                'wire-recipes' => 'Wireframe: recipe search and detail',
            ]],
            ['The colours', 'Mood boards', 'palette', [
                'Four mood boards, each with a colour tied to food and to colour psychology: orange (vitality), brown (earth and balance), purple (opulence) and green (freshness).',
                'Green won, the colour of fresh food in every culture, with a dark orange for the actions, which speaks of doing and making. The typeface is the device’s own, so it respects the sizes and weights chosen by those who need them.',
            ], [
                'mood-1' => 'Mood board 1: orange with a light blue accent',
                'mood-2' => 'Mood board 2: brown with a teal accent',
                'mood-3' => 'Mood board 3: purple with an orange accent',
                'mood-4' => 'Mood board 4, the chosen one: green with an orange accent',
            ]],
            ['The prototype', 'High fidelity', 'phone', [
                'The high-fidelity prototype, again in Figma, adds a style for each space and each list, the nutri-score as a scale, filters, recipe times and the quantities to buy.',
                'Tried again with the same people and with new ones: all of them completed their task on their own. The only doubt, the word “cart”, was cleared up with two tips that show up only once.',
            ], [
                'hifi-spaces' => 'Prototype: Spaces with the alert for food about to expire',
                'hifi-lists' => 'Prototype: shopping lists',
                'hifi-list' => 'Prototype: a list with the products to buy and in the cart',
                'hifi-recipe' => 'Prototype: recipe detail',
                'hifi-tips' => 'Prototype: the two tips about the cart',
                'hifi-flow' => 'Figma prototype: the flow between the screens',
            ]],
            ['From university to today', 'Implementation', 'code', [
                'The first version was a Flutter app, as close as possible to the prototype people had tried; the report sets every screen beside the prototype and explains each difference.',
                'Today’s version was rewritten as a web app, installable on Android too, and adds what was left out back then because of its low priority: accounts and sync, homes shared with the people you live with, barcode scanning and a weekly meal plan.',
            ], []],
        ],
        'docs_title' => 'Project documents',
        'docs_text' => 'The complete course submissions, in Italian.',
        'docs' => [
            'assignment-1.pdf' => ['Assignment 1', 'Idea, audience, personas, a review of seven competing apps and the fourteen requirements.'],
            'assignment-2.pdf' => ['Assignment 2', 'The sketches, the wireframe, the mood boards, the prototype and the results of the tests at every step.'],
            'implementation-report.pdf' => ['Implementation report', 'Every screen of the prototype beside the one of the Flutter app, with the reason for each difference.'],
        ],
        'pages' => 'PDF · %d pages',
        'download' => 'Download',
    ],
];
