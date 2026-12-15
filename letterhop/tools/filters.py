import json, os, re, unicodedata, zipfile

def fold(lang, w):
    """The spelling of the game, as in check_words.py: ё -> е in Russian, accents and cedillas stripped elsewhere."""
    if lang == 'ru': return w.replace('ё', 'е')
    return ''.join(c for c in unicodedata.normalize('NFD', w) if unicodedata.category(c) != 'Mn')

EXTRA_BAD = {
 'it': 'cazzo cazzi cazzata cazzate culo culi merda merde troia troie figa fighe puttana mignotta negro negri negra negre frocio froci coglione coglioni stronzo stronza stronzi scopata sborra pompino tette zoccola zoccole minchia nazi nazista vagina vagine cesso uccidi stupro stupra',
 'en': 'nigger nigga negro faggot fagot cunts cunt bitch bitches whore whores slut sluts shit shits fuck fucks penis vagina pussy dicks cocks tits boobs nazis rapes raped rapist',
 'es': 'puta putas puto putos mierda polla pollas pene penes vagina negro negra negros negras maricon marica joder follar coger tetas culos zorra zorras nazi nazis violar violan viola',
 'fr': 'merde merdes putain putes salope salopes bite bites negre negres pedes penis vagin baiser niquer connard connasse nichon nazis nazi violer viole violee seins',
 'de': 'ficken fotze hure huren arsch neger negern nutte nutten wichser schlampe penis vagina titten nazis pornos porno lesben schwul schwule juden',
 'pt': 'porra porras merda merdas bosta bostas caralho caralhos cacete cacetes puta putas puto putos foder fodeu fodido fodida foda fodas buceta bucetas boceta xoxota xereca piroca pirocas rola rolas pinto pintos penis vagina vaginas bunda bundas cuzao cuzinho punheta broxa brocha viado viados veado bicha bichas sapatao negro negra negros negras crioulo crioula mongol nazi nazis nazista estupro estupra estuprar transar transa trepar trepada tesao tesuda gostosa safada safado vadia vadias piranha piranhas vagabunda corno cornos chifrudo babaca otario otaria retardado retardada escroto escrota peido peidar cagar cagou mijar mijou sexo sexy porno tetas peitos peitao',
 'ru': 'блядь бляди сука суки суке сукой сучка сучки хуйня хуево пизда пизды пиздец ебать ебаный ебло ебала жопа жопы жопе жопу говно говна дерьмо дерьма срать ссать насрал мудак мудаки мудила гандон гондон шлюха шлюхи шалава педик пидор пидар пидоры гомик хохол хохлы жид жиды жидов чурка чурки негр негры нацист фашист секс сексе секса сиськи сиська пенис вагина задница трахать трахал трахнуть кончил кончить дрочить дрочит',
}
# Normal words that the lists of bad words catch because of a slang meaning
SAFE = {
 'it': 'balle cagna cozza crepa ebrei ebreo monta palle pesce pompa porca porco regina tirare vacca',
 'en': 'escort eunuch snatch sucks',
 'es': 'coger concha drogas idiota maciza orina viola violan',
 'fr': 'baiser folle gerbe gueule jouir seins tanche',
 'de': 'bonze fratze kimme nackt',
 'pt': 'aborto amador aranha burro burros cerveja comer consolo frango grelho inferno mama mamar saco sacos torneira',
 'ru': 'бугор голый голая другой другая другие хрен',
}

def load(S, lang):
    data = json.load(open(f'{S}/checked-{lang}.json'))
    bad = set(x.strip().lower() for x in open(f'{S}/dl/lists/bad-{lang}.txt', encoding='utf-8')) | set(EXTRA_BAD[lang].split())
    bad = {fold(lang, w) for w in bad} - set(SAFE[lang].split())
    # Lists of first names: the shared one and, when there is one, the language's own
    names = set()
    for f in ('names.txt', f'names-{lang}.txt'):
        if os.path.exists(f'{S}/dl/lists/{f}'): names |= set(x.strip().lower() for x in open(f'{S}/dl/lists/{f}', encoding='utf-8'))
    names |= set(NAMES.get(lang, '').split())
    dics = {'en': ['en-GB', 'en']}.get(lang, [lang])
    entries = {}
    for d in dics:
        for line in open(f'{S}/dl/hun/{d}/index.dic', encoding='utf-8', errors='ignore'):
            w, _, fl = line.strip().partition('/')
            entries.setdefault(w, fl.split()[0] if fl else '')
    proper = set()   # never a start, an end or a solution word
    if lang == 'de':
        ot = set()
        for line in open(f'{S}/dl/lists/ot/openthesaurus.txt', encoding='utf-8'):
            if line.startswith('#'): continue
            for term in line.strip().split(';'):
                term = re.sub(r'\(.*?\)', '', term).strip().lower()
                if ' ' not in term: ot.add(term)
        for w, fl in entries.items():
            if w[:1].isupper() and set(fl) <= set('STm') and w.lower() not in ot: proper.add(w.lower())
    elif lang in ('pt', 'ru'):
        # Folded like the game's words (Vitória -> vitoria), except the everyday words that share a name's spelling
        proper = {fold(lang, w.lower()) for w in entries if w[:1].isupper()} - set(NOT_NAME[lang].split())
    else:
        proper = {w.lower() for w in entries if w[:1].isupper()}
    return data, bad, names, proper

def lemmas(S, lang):
    """The stems of the Hunspell dictionary (nominative, infinitive...), folded: in Russian the only start and end words."""
    out = set()
    for line in open(f'{S}/dl/hun/{lang}/index.dic', encoding='utf-8', errors='ignore'):
        w = line.strip().partition('/')[0]
        if w[:1].islower(): out.add(fold(lang, w))
    return out

# First names and surnames that are also rare words (rocha, cunha): valid steps, never a start, an end or a solution word
NAMES = {
 'pt': 'rocha cunha vieira chagas arruda marina serena',
 'ru': '',
}

# Everyday words that the dictionary also has as a capitalised name (Marta, Света, Сахара): not proper names
NOT_NAME = {
 'pt': 'mundo norte unidos unido verde natal leste acaba longa midia baixos neves servia choro balada juncao marfim indico anais croata toquem checa caira lirio amaria cocos tonico tomas',
 'ru': 'марта света сахара львов ковров',
}

# Reviewed by hand. DROP: names, places and vulgar words, out of the game. LOAN: valid, but never a start, an end or a solution word.
DROP = {
 'it': 'alter anglo bossi carpi cipro corea dante guido india libia longo luigi malta marco nepal rizzo rocco romeo tesla tibet seghe sfiga fotte frega porno xviii xxiii apollo aquino biella castel castro cristo fausto foggia france martin mattia mauro cesena mozart newton orsini palmer panama piceno rivera stuart tullio uffizi cagate sperma fighi figata stupri sbarre faust ardea dildo tamil boeri vitro urano orali anale anali pippa pippe scoreggia',
 'en': 'nazi jesus satan fucked fucker fucks fucking shitty shite pissed pisses arses asses bitchy dildo wanker wanks horny sperm semen anal anus rectum nudes',
 'es': 'castro pilar rocio kelvin linden pascal ringo japon pubis cagar cagas meado mear pedos dildo anal ano',
 'fr': 'japon nique niques niquer prout baise baises baisee bander pisse pisser chier chie cul culs couille couilles enculer dildo anal anale pede',
 'de': 'aalen adams athen bayer china chile donau emden fritz freud georg ghana grimm genua horst japan jemen jesus kairo karls kenia kongo korea lloyd louis mainz malta milan mosel nepal oscar paris peter pfalz polen rhein simon syrer tokio verdi wales weber wiens asien aachen afrika ankara apollo bagdad bayern berlin bremen bremer carlos chinas dachau dublin europa goethe hannes hawaii hermes indien irland island israel japans jochen kanada kosovo libyen london madrid merkur mexiko monaco moskau ostsee passau peking peters polens prager syrien taiwan trumps wagner werder zypern basler bonner genfer kieler wiener elsass tirol worms colmar haifa dalai dildo fickt geile geilen geiler geiles hoden kotzt kotzen sperma penner busen kondom kokain heroin satan stasi',
 'pt': 'aires amaro andes anita apolo avila bento braga brito bruna bruno cairo cesar congo couto dante douro fraga gates goias jones lauro lobao lopes lucas maria marta marte mauro moura nobel paris paula paulo penha peres romeu silas silva sousa timor teles mante jesus pedro jorge gomes souza vasco laura chico miami diana belem piaui nunes celso viana jonas angel roque lucio paiva judas luana helio irene simao luzia leila reyes adele doria weber veiga livia guido nando erica rojas irina tulio nadal dimas berta alana juana rolim zorro tales angus mafra petra souto leone greco maura magda italo sucre otelo delia manel bruni vanda midas simas verne simba jango lorca ponce serpa crato macae padua greta alepo tatui cotia araxa berna siena quito gales alpes tamil lunda dalai sampa omaha sinai argel papua babel zaire parma angra ceara volvo ibope funai lumia rambo tesla bianca havana matias medina mendes molina parana regina sobral vargas nevada curtis coreia bastos caldas farias cristo africa castro manuel recife renato soares mateus amanda filipe camila manaus caxias amaral guedes lorena teresa moises marcio toledo freire alicia monica maceio luanda marisa pequim renata acores tijuca macedo amorim veloso caribe arabia fialho ramona taipei jaques albano varzim seixal donato helene cuenca vedras huambo altino sagres dorado silves meriti elisio calais lumiar rosita gamboa lamego navajo cronos garros melina olinto ituano romani inter infra intra supra ultra multi hiper psico neuro hidro proto arqui magna alter anglo monde vitae sensu modus campi tutti quale libre amore punta cardi diplo pariu chupa chupou fezes sexos fodam fodem orgia semen trepa mijei gozam gozou gozei gozada gozado mamas mamada nudez tanga zorra troia haxixe sativa veados mulato tarado hermes seixas burgos gastao lages',
 'ru': 'путин путина путину путине путиным генри донна донны волго девон морзе папуа пепси тесла ферми статс факто матем примеч рабоче давным петров попов попова попову бордо марко франц билли волги волгу волге волгой бобби криса крису крисом конго реала реале амура амуре ханты перси аллах греко контр горно водно русско русски учебно красно татаро опорно итало арабо папье кибер макси перми вебер вебера далай фомин фомина форда опель шкода катар каина насте марли рунет рунета рыков литов осман бонне канта просп гражд филол худож обком главк лавров франко николь николя картер кларка рустам глинка глинки громов пушков тойота тойоты фидель фиделя честер лужков морено гаване гаваны малага ванька обухов резник бугаев зозуля рябков сосок соски соска сосков сосет сосать минет дебил дебилы кретин девка девки девок девку телка телки телок киска киску попка попку понос рвота жрать матка матки яички яичко убить бойня резня чертов хренов хрена фигня фигню фигни тварь твари шлюху шлюшка сексу сексом сисек сучку жопой отсос отсоси мента менты ментов падла гнида геями негра негров стояк бомжа бомжи уроды урода уродов уродом лохов дрянь дряни стерва стервы сатана сатаны сатане сперма спермы сперму говном похоть похоти притон отвали засунь садист бляха рожей дурдом падаль',
}
LOAN = {
 'it': 'alias blitz blues bonus check click clown coach cover crack dance derby drink drive ebook email focus frame front facto indie input jeans jolly lobby manga match metal model modus monde mouse ninja party pixel poker promo queen rally range ratio relax round rugby scout shirt shock snack sound space spray staff stage stand stars start stock suite super sushi trans trend troll trust tutor tweet water yacht assist backup banner basket bikini bridge budget buffet bunker bureau camper campus canyon casual chance client corner corpus design diesel driver editor empire escort export gadget garage garden gossip hacker hockey horror jersey junior killer leader madame market marine master medium office online poster prince puzzle racing random ranger rapper record remake script secret selfie senior sequel serial server signor single sketch slogan spider spread spring status stereo summit tablet target tennis ticket troupe tunnel yogurt zombie',
 'en': '',
 'es': '',
 'fr': '',
 'de': 'basic blogs bands chefs clips clubs cafes deals first least rates tools mails shops shows songs bring facto excel linux major rapid royal stars teams tests hobbys partys sports sounds trends summer future police office double player review spring',
 'pt': 'adobe bones boxes brave break bytes cable cache cases center chats chili chips clear colon color corpus crack delete drive enter error false files fixes flame focus force future gajas gajos games garage grunge guide insta later laser links login maxim memes misses mobile modem mouse ninja noise notes novel oasis olive patrol petite poster prime pulse quote rebel remix robot rogue roses rouge rules score secure serial sites slide suite suites tease trace trade trial triple versus vogue volts facto factos tecto recta seccao sector vector diccao ecras',
 'ru': '',
}
