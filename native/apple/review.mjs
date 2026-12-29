// What App Review is told about each app: the field "Notes" of App Review Information in App Store Connect, at most 4000
// characters. It answers what Apple asks of a new app (guideline 2.1, "Information Needed"), point by point.
//
//   node native/apple/review.mjs                  checks all of them
//   node native/apple/review.mjs foodtrack ios    prints one (ios or mac)
//
// Only what the app really does: after a change to an app, read its answers again. The demo account is not here: it is typed in
// App Store Connect.

const SIGN = {
  password: 'Please do not use the email and password form of the app itself: that is a separate account, and the demo account does not exist there.',
  code: 'Please do not type the address in the email field of the app: that way sends a one-time code to the mailbox, which you could not read.',
};
const signIn = (how) => `The app is a personal service, so it needs an account. HOW TO SIGN IN: tap "Continue with SavAccount" and enter the email address and the password of the demo account given here. No code is needed. SavAccount is our own account service. ${SIGN[how]}`;
const GAME = 'No account is needed: the game opens ready to play. The optional account adds the levels, the badges and the friends.';
const OUR = 'Our own server www.illerom.eu (hosting, database and account emails by Aruba S.p.A., Italy) and our own account service SavAccount (www.savaccount.eu).';
const NONE = 'No payment processor, no AI service, no advertising, no analytics.';
const SAME = (langs) => `None: the app works in the same way in every region. Only the language changes: ${langs}. It is not offered in China mainland.`;
const FREE = 'Nothing is sold: no In-App Purchase, no subscription, no paid content, no other way to pay.';
const TWO = 'English and Italian', NINE = 'English, Italian, Spanish, French, German, Portuguese, Chinese, Russian and Arabic', FIVE = 'English, Italian, French, German and Spanish';
const ONLINE = (button = 'Create game') => `ONLINE GAME: type a name, tap "${button}" and enter its 6-character code on a second device or in a browser at www.illerom.eu.`;
const CHAT = (where) => `REPORT AND BLOCK: ${where}, the shield button reports or blocks the other player. Insults in messages and names are hidden, blocked players are never matched again, and reports are read by the developer within 24 hours.`;
const DELETE_GAME = 'With the optional account: Profile > Account > Delete account deletes it at once.';
const COINS = 'Coins are only earned by playing and cannot be bought.';

/** why: point 2, use: point 3, services: point 4, regions: point 5, rules: point 6, sale: point 7 */
const APPS = {
  foodtrack: {
    first: signIn('password'),
    why: 'It helps families and flatmates to waste less food. The problem: food is forgotten at the back of the fridge and expires. FoodTrack keeps what is at home, tells what expires first, and gives recipes and shopping lists that use it. For anyone who cooks and shops at home.',
    use: 'Spaces: open Fridge and tap + to add a product from the catalogue with its expiry date, or tap Scan and point the camera at the barcode of any packaged food (the number under the bars can be typed too). Lists: create a shopping list, put items in the cart, move them to a space. Recipes: those that use what expires come first; add one to the weekly plan. Household (name at the top left): invite others with a code. DELETE THE ACCOUNT: initials at the top right > Delete my account.',
    services: 'Open Food Facts, a free public database: our server sends it only the number of a scanned barcode, to get the name, the brand and the Nutri-Score.',
    langs: TWO, regions: 'The products that a barcode finds depend on what Open Food Facts knows of that country.',
    rules: 'Not a regulated field: the app gives no medical or diet advice, and its tips on expired food are general. The recipe photos taken from Wikimedia Commons are public domain or CC0.',
  },
  giftwise: {
    first: signIn('password'),
    why: 'It makes giving presents easier among friends and families. The problem: unwanted presents, or the same one twice. Everyone keeps wish lists, and friends agree among themselves on who gives what, without the owner of the list seeing it.',
    use: 'My lists: create a list with a date and add a wish by pasting the link of a product of any shop, or by typing its name. Friends: search for a username and follow the person, open their list, mark a wish as taken, write to the others under it. DELETE THE ACCOUNT: Profile > Delete my account. REPORT AND BLOCK: Friends > search for a person > open their page > menu at the top right > "Report or block" (flag icon), also in the menu of a friend\'s list and under every message. Blocking works at once and in both directions; blocked people are listed in the Profile. Reports are emailed to our administrators, who can delete the message or disable the account. Insults are hidden automatically.',
    services: 'When a person pastes the link of a product, our server reads the title, the picture and the price from that page. We have no agreement with the shops and earn nothing from the links.',
    langs: TWO,
    rules: 'Not a regulated field. The names and pictures of the products come from the links that people add to their own lists, and each one leads to its shop.',
  },
  openbistro: {
    first: signIn('code'),
    why: 'It lets a small restaurant, bar or pub run its service without expensive software. The problem: orders on paper get lost between the dining room, the kitchen and the till. For owners and staff of any venue: it is a public, free and open-source service, not made for one company.',
    use: 'After signing in, tap New venue and give it a name (if the app shows "Open your venue" instead, please send that short request and we turn the account on during the review: while the app is in testing, new venues are approved by us). In the venue: Menu, add a dish; Tables, open a table, add dishes and send the order; Kitchen, mark them ready; back to the table, open the bill, split it and close it. Bookings, shifts and statistics are in the navigation of the venue. Staff: invite people by email and give each a role. DELETE THE ACCOUNT: picture or initials at the top right, then in the account page Your data > Delete my account.',
    services: 'None.',
    langs: TWO, regions: 'Each venue chooses its currency and its time zone.',
    rules: 'The app takes no payments and issues no fiscal receipts: it only works out the bill, and the venue keeps its own cash register. The venue is responsible for the allergens it writes in its menu.',
  },
  fucina: {
    first: signIn('password'),
    why: 'It teaches programming in short steps, on a phone too. The problem: courses are long, paid or in English only. For beginners and students who want to learn the web, Python, SQL and more, at their own pace.',
    use: 'Choose a course on the first page and open level 1: a short theory, then questions and coding exercises with a preview. The daily challenge and the small games are on the first page. Finishing the levels gives XP and Sparks, which open hints. DELETE THE ACCOUNT: Profile > Account > Delete account.',
    services: 'None. The courses are written by us; what they say about AI products is teaching material, and the app calls none of them.',
    langs: TWO,
    rules: 'Not a regulated field: the certificate of a course says that it has no legal value. The names and the free logos of the technologies only say what a course is about.',
    sale: 'Sparks are only earned by studying and cannot be bought.',
  },
  shhanta: {
    first: signIn('code'),
    why: 'It organises a Secret Santa among friends, family or colleagues. The problem: with slips of paper someone always knows too much, and people who live apart cannot take part. Nobody, the organiser included, knows who gives to whom.',
    use: 'Tap Create a group, give it a name and a budget, and copy the invitation link. A draw needs at least three people: the others join by opening the link and signing in. Then tap Draw the names, open the group and scratch the parcel to see your person. DELETE THE ACCOUNT: Profile > Delete my account.',
    services: 'None.',
    langs: TWO,
    rules: 'Not a regulated field. It is not a lottery or gambling: no money passes through the app and nothing is won, the draw only pairs people who exchange presents.',
  },
  mycurriculum: {
    first: signIn('password'),
    why: 'It writes a CV once and keeps it in many languages. The problem: every application needs another version, and they stop matching each other. For people who look for work or study, also abroad.',
    use: 'Fill in the sections (Profile, Experience, Education, Skills): the preview changes while you type. Languages: add one, titles and dates translate by themselves. Design: template, colour and typeface. Share: download the PDF, or turn on a public web page and choose what it shows. An existing CV can be imported from a PDF, which is read on the device. DELETE THE ACCOUNT: Account > Delete account.',
    services: 'None. Translation suggestions, spell check and the reading of a PDF run on the device, with free models and dictionaries that our server provides.',
    langs: TWO, regions: 'The CV itself can be written in any language.',
    rules: 'Not a regulated field. The typefaces and the dictionaries are under free licences.',
  },
  forkville: {
    first: signIn('password'),
    why: 'A calm game where you build and run a small restaurant in 3D. For people who like to decorate and manage without pressure, without ads and without paid shortcuts.',
    use: 'The first visit explains the steps: place tables and a stove, hire a cook and a waiter, choose the dishes and open the restaurant. Coins buy furniture, new rooms and dishes; the vegetable garden gives ingredients. Friends: search for a username, ask for the friendship, visit the restaurant and rate it with stars. There is no chat and nobody can write messages: others see only the username and the restaurant. DELETE THE ACCOUNT: Account > Delete account.',
    services: 'None.',
    langs: TWO,
    rules: 'Not a regulated field. The drawings and the 3D models are ours.',
    sale: COINS,
  },
  chess: {
    first: GAME,
    why: 'Chess for people who want to learn and play without ads and without signing up: short lessons for beginners, 300 levels against the computer, and games with friends.',
    use: `On the first page choose the computer, two players on this device, or online. Learn has twelve lessons; the daily challenge is the same for everyone. ${ONLINE()} ${CHAT('Next to the chat')} ${DELETE_GAME}`,
    langs: NINE, rules: 'Not a regulated field. Chess is in the public domain; the board and the pieces are drawn by us.', sale: COINS,
  },
  'connect-four': {
    first: GAME,
    why: 'The classic game of four in a row for families and friends, without ads and without signing up: against a computer that gets better, on one device, or online.',
    use: `On the first page choose the computer, two players on this device, or online, then tap a column to drop a disc. The daily challenge is the same for everyone. ${ONLINE()} ${CHAT('Next to the chat')} ${DELETE_GAME}`,
    langs: NINE, rules: 'Not a regulated field. The code and the drawings are ours; the app is not connected with any maker of board games.', sale: COINS,
  },
  'sea-battle': {
    first: GAME,
    why: 'The game of hidden fleets that people play on squared paper, for families and friends, without ads and without signing up: against the computer, on one device, or online.',
    use: `On the first page choose the computer, two players on this device, or online; place the five ships (or let the app place them) and tap a cell to fire. Learn has ten lessons. ${ONLINE()} ${CHAT('Next to the chat')} ${DELETE_GAME}`,
    langs: NINE, rules: 'Not a regulated field. The game is a traditional one; the code and the drawings are ours.', sale: COINS,
  },
  'prism-mine': {
    first: GAME,
    why: 'A puzzle of logic: beams of light go into a mine and come out in another place and colour, and you work out where the gems are. For people who like deduction, without ads and without signing up.',
    use: `Learn has nine short lessons that explain bounces and colours. In a mine tap the edge to fire a beam, draw the gems on the grid and send the answer. The daily mine is the same for everyone. ${ONLINE('Create duel')} ${CHAT('Next to the chat')} ${DELETE_GAME}`,
    langs: NINE, rules: 'Not a regulated field. The code and the drawings are ours; the app is not connected with any maker of board games.', sale: COINS,
  },
  faceguess: {
    first: GAME,
    why: 'A game of questions for families and friends: ask yes-or-no questions, turn down the faces that do not match and guess the hidden character. No ads, no signing up.',
    use: `On the first page choose the computer, a friend face to face, or online; choose a question, turn down the faces and make your guess. ${ONLINE()} ${CHAT('In the top bar')} ${DELETE_GAME}`,
    langs: NINE, rules: 'Not a regulated field. The faces are drawn by the app, piece by piece, and show no real person; the app is not connected with any maker of board games.', sale: COINS,
  },
  sudoku: {
    first: GAME,
    why: 'Sudoku for relaxing and for learning: the tips explain why a digit goes there. For everyone, without ads and without signing up, also without a connection.',
    use: `Choose a difficulty and tap Play; tap a cell and then a digit, or the pencil for notes; Tip explains the next step. Learn has eight lessons, the daily grid is the same for everyone. After the first launch it works offline too. ${DELETE_GAME}`,
    langs: NINE, rules: 'Not a regulated field. The grids are made by the app.', sale: COINS,
  },
  letterhop: {
    first: GAME,
    why: 'A word game for curious people and language learners: go from one word to another by changing one letter at a time. No ads, no signing up, also without a connection.',
    use: `Tap Play, choose a letter of the last word and type the new one: each step must be a real word, until you reach the word at the bottom. Tip shows which letter to change. The daily ladder is the same for everyone. After the first launch it works offline too. ${DELETE_GAME}`,
    langs: NINE, regions: 'The words to play with exist in English, Italian, Spanish, French, German, Portuguese and Russian: the interface in another language uses the English ones.',
    rules: 'Not a regulated field. The word lists come from free dictionaries, without vulgar words.', sale: COINS,
  },
  jigsaw: {
    first: GAME,
    why: 'Jigsaw puzzles as on a real table, for children and adults, without ads and without signing up: pieces turn freely, and any tab goes into any blank until the picture tells you that it is right.',
    use: `Free game: choose a theme and the number of pieces, drag the pieces, tap one to turn it, pinch to zoom. "Lock right pieces" makes it easier. The daily puzzle is the same for everyone. After the first launch it works offline too. ${DELETE_GAME}`,
    langs: FIVE, rules: 'Not a regulated field. The pictures are drawn by the app itself: no photos and no material of others.', sale: COINS,
  },
  thinkhop: {
    first: GAME,
    why: 'Puzzles of logic in small bites: liars, scales, codes, sequences. For teenagers and adults who like to think, without ads and without signing up, also without a connection.',
    use: `Tap Play to start from level 1 (five questions each) or choose a difficulty. "?" explains the method, and after each question the app says why the answer is right. The daily challenge has ten questions, the same for everyone. After the first launch it works offline too. With the optional account: your picture at the top right > Delete my account.`,
    langs: FIVE, rules: 'Not a regulated field. The questions and the drawings are ours.', sale: 'Points are only earned by playing and cannot be bought.',
  },
};

/** film: what is true about the recording that Apple asks for on iPhone and iPad (point 1). */
export function review(slug, platform = 'ios', film = 'The recording made on a physical iPhone is not attached yet: we will add it to the conversation of this submission in App Store Connect.') {
  const a = APPS[slug], widgets = platform === 'ios' ? 'the Home Screen and the Lock Screen' : 'the desktop and Notification Centre';
  return [
    a.first,
    platform === 'ios' ? `1. SCREEN RECORDING. ${film}` : '',
    `2. PURPOSE. ${a.why}`,
    `3. HOW TO USE IT. ${a.use} WIDGET: after opening the app once, add its widget to ${widgets}.`,
    `4. EXTERNAL SERVICES. ${OUR} ${a.services && a.services !== 'None.' ? a.services + ' ' : ''}${NONE}`,
    `5. REGIONAL DIFFERENCES. ${SAME(a.langs)}${a.regions ? ' ' + a.regions : ''}`,
    `6. REGULATED FIELDS AND MATERIAL OF OTHERS. ${a.rules}`,
    `7. PURCHASES. ${FREE}${a.sale ? ' ' + a.sale : ''}`,
  ].filter(Boolean).join('\n\n');
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const [slug, platform] = process.argv.slice(2);
  if (slug) console.log(review(slug, platform));
  else for (const s of Object.keys(APPS)) for (const p of ['ios', 'mac']) {
    const n = review(s, p).length;
    if (n > 4000) { console.error(`${s} ${p}: ${n} characters, at most 4000`); process.exitCode = 1; } else console.log(s, p, n);
  }
}
