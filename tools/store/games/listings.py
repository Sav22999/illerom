"""
The Google Play listings of the games: writes <game>/android/store/listing.md (en-GB, the default language, and it-IT)
and checks the limits of Play (name 30, short description 80, full description 4000 characters).
    python3 tools/store/games/listings.py
The texts never name other companies' games or trademarks (keywords included).
The games translated into more languages have their other listings in listings-i18n.json ({game: {Play language: {title,
short, full}}}): checked here too and added to listing.md, with the folder of their pictures.
"""
import json
import os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')

COMMON_EN = """
LEVELS, DAILY CHALLENGE AND SURVIVAL
• 300 levels that never repeat, from Very easy to Nightmare, each a little harder than the last
• Up to three stars per level: play clean and fast to earn them all
• Daily challenge: the same {daily_what} for everyone, with today’s ranking and your streak
• Survival: one {round_what} after another, harder and harder, until you fall
• Training: pick the difficulty you want and practise at your own pace

EXPERIENCE, COINS AND BADGES
• Earn experience and coins with every game, and climb ten ranks from Beginner to Legendary
• Collect {badges} badges drawn for {name}, for wins, levels, streaks and more
• Spend your coins on tips and on emblems, colours and frames for your profile picture

FRIENDS
• Add friends by username, compare your progress and see who wins between you
• Challenge a friend to a game in one tap{online_extra}

YOUR ACCOUNT, IF YOU WANT ONE
• Play without signing up: experience and coins stay on your device
• With a free account (email, Google or SavAccount) the Levels unlock and your progress follows you on every device
• Everything you earned without an account comes with you when you create one
• Other players only see your username: never your name or your email

FREE AND RESPECTFUL
• 100% free, no ads, no trackers, no in-app purchases
• Available in English, Italian, Spanish, French and German
• Light and dark theme
• Made by Saverio Morelli, part of Illerom, a collection of open projects
"""

COMMON_IT = """
LIVELLI, SFIDA DEL GIORNO E SOPRAVVIVENZA
• 300 livelli che non si ripetono mai, da Facilissimo a Incubo, ognuno un po’ più difficile del precedente
• Fino a tre stelle per livello: gioca pulito e veloce per prenderle tutte
• Sfida del giorno: {daily_what} uguale per tutti, con la classifica di oggi e la tua serie di giorni
• Sopravvivenza: {round_what} dopo l’altra, sempre più difficili, finché non cadi
• Allenamento: scegli la difficoltà che vuoi ed esercitati con calma

ESPERIENZA, MONETE E BADGE
• Guadagna esperienza e monete a ogni partita e sali dieci gradi, da Principiante a Leggendario
• Colleziona {badges} badge disegnati per {name}, per vittorie, livelli, serie e altro
• Spendi le monete in aiuti e in emblemi, colori e cornici per la tua immagine

AMICI
• Aggiungi amici con lo username, confronta i progressi e guarda chi vince tra voi
• Sfida un amico a una partita con un tocco{online_extra}

IL TUO ACCOUNT, SE LO VUOI
• Gioca senza registrarti: esperienza e monete restano sul tuo dispositivo
• Con un account gratuito (email, Google o SavAccount) si sbloccano i Livelli e i progressi ti seguono su ogni dispositivo
• Tutto quello che hai guadagnato senza account viene con te quando ne crei uno
• Gli altri giocatori vedono solo il tuo username: mai il tuo nome né la tua email

GRATIS E RISPETTOSO
• 100% gratis, senza pubblicità, senza tracciamenti, senza acquisti in-app
• Disponibile in italiano, inglese, spagnolo, francese e tedesco
• Tema chiaro e scuro
• Realizzato da Saverio Morelli, parte di Illerom, una raccolta di progetti aperti
"""

G = {
    'chess': dict(
        name='Chess', title='Chess: Play & Learn Offline', title_it='Scacchi: gioca e impara',
        short='Chess vs computer or friends: 300 levels, daily game, lessons, badges. No ads.',
        short_it='Scacchi con computer o amici: 300 livelli, sfida del giorno, lezioni, gratis.',
        intro='Play real chess the way you like: online with friends, face to face on one device, or against a computer that grows with you. Then learn the ideas that win games, one move at a time.',
        intro_it='Gioca a scacchi come preferisci: online con gli amici, faccia a faccia sullo stesso dispositivo, o contro un computer che cresce con te. E impara le idee che fanno vincere le partite, una mossa alla volta.',
        game='''PLAY YOUR WAY
• Online rooms: share a 6-character code or a link, or find a random opponent
• Two players on one device, with the board turned for each of you
• Against the computer: every level starts from a real opening and the computer gets a little stronger each time
• Clocks, draw offers, rematch and chat

LEARN AS YOU PLAY
• Learn: twelve short lessons, from the value of the pieces to forks, pins, skewers, discovered attacks and the first mates, each ending with a move to find
• Piece tips: see where a piece can go, which squares are safe and which pieces are left hanging
• Hints that show the best move (free without an account, a few coins with one)''',
        game_it='''GIOCA COME VUOI
• Stanze online: condividi un codice di 6 caratteri o un link, oppure trova un avversario a caso
• Due giocatori sullo stesso dispositivo, con la scacchiera girata per ciascuno
• Contro il computer: ogni livello parte da un’apertura vera e il computer diventa un po’ più forte ogni volta
• Orologi, proposte di patta, rivincita e chat

IMPARA GIOCANDO
• Apprendimento: dodici lezioni brevi, dal valore dei pezzi a forchette, inchiodature, infilate, attacchi di scoperta e primi matti, ognuna con una mossa da trovare
• Tip sui pezzi: vedi dove può andare un pezzo, quali case sono sicure e quali pezzi sono indifesi
• Aiuti che mostrano la mossa migliore (gratis senza account, qualche moneta con l’account)''',
        daily_what='game against the computer', daily_what_it='la partita del giorno contro il computer',
        round_what='game', round_what_it='una partita', badges=26,
        online_extra=', online or with a code', online_extra_it=', online o con un codice',
        languages='English, Italian, Spanish, French, German, Portuguese, Chinese, Russian and Arabic',
        languages_it='italiano, inglese, spagnolo, francese, tedesco, portoghese, cinese, russo e arabo',
        category='Game → Board (alternative: Strategy)', tags='Chess, Board game, Multiplayer, Brain games, Strategy',
        order=['Play your way', 'Real chess', 'Earn your stars', 'Learn the tricks', '300 levels', 'Who made it']),
    'sudoku': dict(
        name='Sudoku', title='Sudoku: Classic Brain Puzzle', title_it='Sudoku: rompicapo classico',
        short='Classic Sudoku: 300 levels, daily grid, lessons, notes and smart tips. No ads.',
        short_it='Sudoku classico: 300 livelli, griglia del giorno, lezioni e note. Gratis.',
        intro='Exercise your mind with the classic 9×9 number puzzle: relax with an easy grid, climb 300 levels, or learn the techniques that solve the hardest ones.',
        intro_it='Allena la mente con il classico rompicapo 9×9: rilassati con una griglia facile, sali 300 livelli o impara le tecniche che risolvono le più difficili.',
        game='''SMART TOOLS
• Pencil notes, by hand or automatic, and a pen to turn a note into a number
• Tips that explain WHY a digit goes there, not just where
• Check a cell or the whole grid, undo, and highlight of the same digits
• Timer and personal bests for each classic difficulty

LEARN TO SOLVE
• Learn: eight short lessons, from the rules to naked pairs and locked candidates, each ending with an exercise on a real grid''',
        game_it='''STRUMENTI INTELLIGENTI
• Note a matita, a mano o automatiche, e la penna per trasformare una nota in un numero
• Aiuti che spiegano PERCHÉ una cifra va lì, non solo dove
• Controlla una cella o tutta la griglia, annulla, ed evidenzia le cifre uguali
• Timer e record personali per ogni difficoltà classica

IMPARA A RISOLVERE
• Apprendimento: otto lezioni brevi, dalle regole alle coppie nude e ai candidati bloccati, ognuna con un esercizio su una griglia vera''',
        daily_what='grid', daily_what_it='la griglia', round_what='grid', round_what_it='una griglia', badges=26,
        online_extra='', online_extra_it='',
        category='Game → Puzzle (alternative: Board)', tags='Sudoku, Number puzzle, Brain training, Logic games, Offline puzzle',
        order=['Classic Sudoku', '300 levels', 'Earn your stars', 'Learn to solve', 'Every day a new grid', 'Who made it']),
    'prism-mine': dict(
        name='Prism Mine', title='Prism Mine: Logic Puzzle', title_it='Prism Mine: rompicapo logico',
        short='Send light into a dark mine and deduce where the gems hide. 300 levels, lessons.',
        short_it='Manda la luce nella miniera buia e scopri dove sono le gemme. 300 livelli.',
        intro='A deduction puzzle made of light and colour. Fire beams into a dark mine, watch where and in which colour they come out, and work out where the gems are hiding.',
        intro_it='Un rompicapo di deduzione fatto di luce e colore. Manda i raggi in una miniera buia, guarda dove e di che colore escono, e scopri dove si nascondono le gemme.',
        game='''HOW IT WORKS
• A beam travels straight, bounces back off a flat side and turns 90° off a slanted one
• Colours mix like paint: red, yellow and blue, white makes them paler; a clear gem bounces without colour, a black one swallows the light
• Ten gem shapes, mines of 6×6, 8×8 and 10×10
• Every mine is fair: the beams always tell one single answer
• Sketch your guesses and check them beam by beam before you answer

LEARN TO REASON
• Learn: nine short lessons on bounces, colours, clear and black gems and the smartest first probes, each ending with a small mine to solve
• Online duels: each player hides a mine for the other''',
        game_it='''COME FUNZIONA
• Un raggio va dritto, torna indietro su un lato piatto e gira di 90° su uno obliquo
• I colori si mescolano come la pittura: rosso, giallo e blu, il bianco li schiarisce; una gemma trasparente rimbalza senza colore, una nera inghiotte la luce
• Dieci forme di gemme, miniere 6×6, 8×8 e 10×10
• Ogni miniera è giusta: i raggi danno sempre una sola risposta
• Disegna le tue ipotesi e controllale raggio per raggio prima di rispondere

IMPARA A RAGIONARE
• Apprendimento: nove lezioni brevi su rimbalzi, colori, gemme trasparenti e nere e i primi raggi più furbi, ognuna con una piccola miniera da risolvere
• Duelli online: ogni giocatore nasconde una miniera per l’altro''',
        daily_what='mine', daily_what_it='la miniera', round_what='mine', round_what_it='una miniera', badges=26,
        online_extra=', or duel online', online_extra_it=', o sfidalo online',
        category='Game → Puzzle (alternative: Brain games)', tags='Logic puzzle, Deduction, Brain teaser, Light puzzle, Offline puzzle',
        order=['Follow the light', 'Learn to reason', '300 mines', 'Earn your stars', 'A mine every day', 'Who made it']),
    'letterhop': dict(
        name='LetterHop', title='LetterHop: Word Ladder', title_it='LetterHop: scala di parole',
        short='Word ladder: change one letter at a time. 300 levels, daily ladder. No ads.',
        short_it='Scala di parole: cambia una lettera alla volta. 300 livelli e scala del giorno.',
        intro='Hop from one word to another by changing one letter at a time: COLD → CORD → CARD → WARD → WARM. Find the shortest chain and earn all three stars.',
        intro_it='Salta da una parola all’altra cambiando una lettera alla volta: CANE → CASE → CASA → COSA. Trova la catena più corta e prendi tutte e tre le stelle.',
        game='''A WORD GAME FOR CURIOUS MINDS
• Words of five or six letters, ladders of four to eight steps
• Every puzzle has a shortest route made of everyday words
• Two-step tips: first which letter to change, then the word
• At the end, see your chain next to the shortest one
• Five languages with their own dictionaries: English, Italian, Spanish, French and German
• Works offline after the first launch''',
        game_it='''UN GIOCO DI PAROLE PER MENTI CURIOSE
• Parole di cinque o sei lettere, scale da quattro a otto passaggi
• Ogni puzzle ha una strada più corta fatta di parole comuni
• Aiuti in due passi: prima quale lettera cambiare, poi la parola
• Alla fine, la tua catena accanto alla più corta
• Cinque lingue con i loro dizionari: italiano, inglese, spagnolo, francese e tedesco
• Funziona offline dopo il primo avvio''',
        daily_what='ladder', daily_what_it='la scala', round_what='ladder', round_what_it='una scala', badges=25,
        online_extra='', online_extra_it='',
        category='Game → Word', tags='Word games, Word ladder, Brain training, Vocabulary, Offline puzzle',
        order=['Hop to the word', '300 levels', 'Earn your stars', 'Today’s ladder', 'Play your way', 'Who made it']),
    'sea-battle': dict(
        name='Sea Battle', title='Sea Battle: Naval Strategy', title_it='Battaglia Navale: strategia',
        short='Naval strategy: hide your fleet, sink theirs. 300 levels, lessons. No ads.',
        short_it='Strategia navale: nascondi la flotta, affonda la loro. 300 livelli e lezioni.',
        intro='Hide your fleet, hunt down theirs. Play online with friends, pass the device to a friend, or face an admiral that gets sharper level after level.',
        intro_it='Nascondi la tua flotta, scova la loro. Gioca online con gli amici, passa il dispositivo a un amico, o affronta un ammiraglio sempre più abile livello dopo livello.',
        game='''THE FLEET
• Five ships (5, 4, 3, 3, 2) on a 10×10 sea; ships never touch, not even at the corners
• Optional rule: hit, shoot again
• Online rooms with a code or a random opponent; fleets stay on the server, so nobody can peek
• Two players on one device, with a screen that hides each fleet
• Shot clock, chat and rematch

LEARN THE TACTICS
• Learn: ten short lessons on placing your fleet, finding a ship’s direction, the checkerboard trick, probability and reading your opponent, each ending with a cell to find''',
        game_it='''LA FLOTTA
• Cinque navi (5, 4, 3, 3, 2) su un mare 10×10; le navi non si toccano mai, neppure negli angoli
• Regola facoltativa: colpito, spara ancora
• Stanze online con un codice o un avversario a caso; le flotte restano sul server, così nessuno può sbirciare
• Due giocatori sullo stesso dispositivo, con una schermata che nasconde ogni flotta
• Tempo per colpo, chat e rivincita

IMPARA LA TATTICA
• Apprendimento: dieci lezioni brevi su come disporre la flotta, trovare la direzione di una nave, il trucco della scacchiera, la probabilità e come leggere l’avversario, ognuna con una casella da trovare''',
        daily_what='battle', daily_what_it='la battaglia', round_what='battle', round_what_it='una battaglia', badges=26,
        online_extra=', online or with a code', online_extra_it=', online o con un codice',
        category='Game → Board (alternative: Strategy)', tags='Naval battle, Board game, Strategy, 2 player, Offline game',
        order=['Command your fleet', 'Learn the tactics', '300 battles', 'Earn your stars', 'Play your way', 'Who made it']),
    'connect-four': dict(
        name='Connect Four', title='Connect Four: 4 in a Row', title_it='Forza Quattro: allinea 4',
        short='Four in a row vs computer or friends: 300 levels, daily game, online. No ads.',
        short_it='Allinea quattro contro computer o amici: 300 livelli, sfida del giorno, online.',
        intro='Drop your discs and line up four in a row before your opponent does: online with friends, on one device, or against a computer that thinks further every level.',
        intro_it='Fai cadere i dischi e allineane quattro prima dell’avversario: online con gli amici, sullo stesso dispositivo, o contro un computer che pensa più lontano a ogni livello.',
        game='''PLAY YOUR WAY
• Online rooms with a 6-character code or a link, or a random opponent
• Two players on one device
• Against the computer: from a friendly beginner to a real master that looks many moves ahead
• Disc and board colours to choose, chat and rematch
• Hints and undo against the computer''',
        game_it='''GIOCA COME VUOI
• Stanze online con un codice di 6 caratteri o un link, oppure un avversario a caso
• Due giocatori sullo stesso dispositivo
• Contro il computer: da un principiante gentile a un vero maestro che guarda molte mosse avanti
• Colori di dischi e griglia a scelta, chat e rivincita
• Aiuti e annulla contro il computer''',
        daily_what='game against the computer', daily_what_it='la partita contro il computer', round_what='game', round_what_it='una partita', badges=26,
        online_extra=', online or with a code', online_extra_it=', online o con un codice',
        category='Game → Board (alternative: Casual)', tags='Four in a row, Board game, 2 player, Strategy, Family game',
        order=['Four in a row', '300 levels', 'Earn your stars', 'Daily challenge', 'Play your way', 'Who made it']),
    'faceguess': dict(
        name='FaceGuess', title='FaceGuess: Mystery Character', title_it='FaceGuess: indovina il volto',
        short='Ask questions, flip faces, guess the hidden character first. 300 levels.',
        short_it='Fai domande, abbassa i volti e indovina per primo il personaggio. 300 livelli.',
        intro='Ask yes-or-no questions, flip down the faces that do not match and guess your opponent’s hidden character before they guess yours. Every game has a brand-new cast of faces.',
        intro_it='Fai domande a cui si risponde sì o no, abbassa i volti che non corrispondono e indovina il personaggio nascosto dell’avversario prima che lui indovini il tuo. Ogni partita ha volti tutti nuovi.',
        game='''PLAY YOUR WAY
• Against the computer: a careless guesser on the first levels, a sharp detective on the last
• Online rooms with a code or a random opponent, questions in the chat
• Face to face: ask out loud and use the board on your phone
• Faces made on the spot: hair, eyes, glasses, hats, beards and more, never the same game twice
• Tips that suggest the question that rules out the most faces''',
        game_it='''GIOCA COME VUOI
• Contro il computer: un indovino distratto nei primi livelli, un detective acuto negli ultimi
• Stanze online con un codice o un avversario a caso, domande in chat
• Faccia a faccia: chiedi a voce e usa il tabellone sul telefono
• Volti creati al momento: capelli, occhi, occhiali, cappelli, barbe e altro, mai due partite uguali
• Aiuti che suggeriscono la domanda che esclude più volti''',
        daily_what=None, daily_what_it=None, round_what='game', round_what_it='una partita', badges=22,
        online_extra=', online or with a code', online_extra_it=', online o con un codice',
        category='Game → Board (alternative: Trivia)', tags='Deduction, Board game, 2 player, Family game, Party game',
        order=['Who is it?', 'Beat the computer', '300 levels', 'Collect badges', 'Play your way', 'Who made it']),
}


def common(lang, g):
    c = COMMON_EN if lang == 'en' else COMMON_IT
    sfx = '' if lang == 'en' else '_it'
    if g['daily_what'] is None:  # FaceGuess has no daily challenge
        c = '\n'.join(l for l in c.split('\n') if not (l.startswith('• Daily challenge') or l.startswith('• Sfida del giorno')))
        c = c.replace('LEVELS, DAILY CHALLENGE AND SURVIVAL', 'LEVELS AND SURVIVAL').replace('LIVELLI, SFIDA DEL GIORNO E SOPRAVVIVENZA', 'LIVELLI E SOPRAVVIVENZA')
    c = c.format(daily_what=g['daily_what' + sfx], round_what=g['round_what' + sfx], badges=g['badges'], name=g['name'], online_extra=g['online_extra' + sfx]).strip()
    if g.get('languages' + sfx):  # a game translated into more than the five usual languages
        c = c.replace('• Available in English, Italian, Spanish, French and German', '• Available in ' + g['languages'])
        c = c.replace('• Disponibile in italiano, inglese, spagnolo, francese e tedesco', '• Disponibile in ' + g.get('languages_it', ''))
    return c


MORE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'listings-i18n.json')
MORE = json.load(open(MORE_FILE, encoding='utf-8')) if os.path.exists(MORE_FILE) else {}

for slug, g in G.items():
    full_en = g['intro'] + '\n\n' + g['game'] + '\n\n' + common('en', g)
    full_it = g['intro_it'] + '\n\n' + g['game_it'] + '\n\n' + common('it', g)
    for label, text, limit in [('title', g['title'], 30), ('title_it', g['title_it'], 30), ('short', g['short'], 80), ('short_it', g['short_it'], 80), ('full', full_en, 4000), ('full_it', full_it, 4000)]:
        assert len(text) <= limit, f'{slug} {label}: {len(text)} > {limit}'
    shots = '\n'.join(f'{i + 1}. `phone-{i + 1}.png` — {t}' for i, t in enumerate(g['order']))
    md = f"""# {g['name']} — Google Play Store listing

Default language: **English (United Kingdom) – en-GB**. Italian translation below{', then ' + ', '.join(MORE.get(slug, {})) if MORE.get(slug) else ''}. Written by
`tools/store/games/listings.py` (the limits of Play are checked there); the pictures by `tools/store/games/compose.mjs`.

Store assets:

- App icon: `../play-store-icon-512.png` (512×512, 24-bit PNG without transparency)
- Feature graphic: `en-GB/feature-graphic-1024x500.png` (1024×500, 24-bit PNG){' (and one per language, in its folder)' if MORE.get(slug) else ''}
- Phone screenshots: `en-GB/phone-1.png` … `phone-6.png` (1080×1920, 24-bit PNG; the last one says who made the game){'; it-IT/ and every other language have their own' if MORE.get(slug) else ''}

---

## en-GB

**App name** (max 30): `{g['title']}`

**Short description** (max 80):
`{g['short']}`

**Full description** (max 4000, {len(full_en)} used):

```
{full_en}
```

**Category**: {g['category']} · **Tags** (up to 5): {g['tags']}
**Website**: https://www.illerom.eu/{slug}/
**Privacy policy**: https://www.illerom.eu/{slug}/privacy.html
**Account deletion** (Play Console → App content → Data safety → Data deletion): https://www.illerom.eu/{slug}/?account=delete

### Screenshot order (phone)

{shots}

### Data safety (Play Console → App content → Data safety)

- Without an account nothing personal is collected{'' if slug in ('sudoku', 'letterhop') else ', apart from the nickname and chat of online games, deleted within 48 hours'}.
- With the optional account: **Personal info → Email address, Name, User IDs** (the public username, and the identifier of
  Google or SavAccount when used to sign in); **App activity → In-app actions / Other user-generated content** (finished
  games, progress, badges, friends, coins spent). Purpose: **App functionality** and **Account management**. Not shared
  with third parties, not used for ads.
- Data encrypted in transit (HTTPS). Users can delete the account and all its data in the app (Profile → Account → Delete
  account) or from the web address above.
- No third-party ad networks, analytics or tracking SDKs.

---

## it-IT (traduzione)

**Nome dell'app**: `{g['title_it']}`

**Descrizione breve**:
`{g['short_it']}`

**Descrizione completa** ({len(full_it)} caratteri):

```
{full_it}
```
"""
    for play, x in MORE.get(slug, {}).items():
        for label, limit in (('title', 30), ('short', 80), ('full', 4000)):
            assert len(x[label]) <= limit, f'{slug} {play} {label}: {len(x[label])} > {limit}'
        md += f"""
---

## {play}

Pictures: `{play}/phone-1.png` … `phone-6.png`, `{play}/feature-graphic-1024x500.png`

**App name**: `{x['title']}`

**Short description**:
`{x['short']}`

**Full description** ({len(x['full'])} characters):

```
{x['full']}
```
"""
        print(f"{slug} {play}: title {len(x['title'])}, short {len(x['short'])}, full {len(x['full'])}")
    open(os.path.join(ROOT, slug, 'android', 'store', 'listing.md'), 'w').write(md)
    print(f"{slug}: title {len(g['title'])}/{len(g['title_it'])}, short {len(g['short'])}/{len(g['short_it'])}, full {len(full_en)}/{len(full_it)}")
