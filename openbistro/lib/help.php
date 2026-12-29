<?php
/**
 * The guides and the questions of help.php, in English and Italian. A step is [title, text, picture]; the pictures are
 * real screens of the app, one for each device: assets/help/<guide>-<picture>-<language>.webp is the phone, with -t before
 * .webp the tablet, with -d the computer. What is in <b>…</b> is written on a button or
 * a field of the app: tools/check-texts.mjs looks for it among the texts of the app, so a guide cannot fall behind;
 * {amount} is written there as in the app, and is not shown.
 */

declare(strict_types=1);

/** The groups, and the guides in each: [icon, colour of the tile]. */
const HELP = [
    'start' => ['venue' => ['store', 1], 'staff' => ['users', 2], 'roles' => ['id-card', 4], 'hours' => ['door-open', 3], 'menu' => ['utensils', 1], 'times' => ['clock', 2], 'rooms' => ['armchair', 4]],
    'service' => ['order' => ['concierge-bell', 1], 'takeaway' => ['shopping-bag', 2], 'shared' => ['rectangle-ellipsis', 3], 'kitchen' => ['chef-hat', 4], 'bill' => ['receipt', 2], 'fix' => ['undo', 1], 'move' => ['move', 3]],
    'guests' => ['bookings' => ['calendar-days', 2], 'qr' => ['qr-code', 1], 'screen' => ['monitor', 3]],
    'office' => ['shifts' => ['calendar-clock', 4], 'stats' => ['chart-column', 3], 'cover' => ['hand-coins', 1], 'settings' => ['settings', 2], 'account' => ['user', 3], 'connect' => ['webhook', 4]],
];

/** The devices the pictures are of: [icon, the end of the name of their files]. */
const HELP_DEVICES = ['phone' => ['smartphone', ''], 'tablet' => ['tablet', '-t'], 'computer' => ['monitor', '-d']];

const HELP_TEXTS = [
    'en' => [
        'title' => 'OpenBistro help: guides with pictures and questions', 'description' => 'How to use OpenBistro, step by step and with pictures for phone, tablet and computer: staff, menu, tables, orders, takeaway, kitchen, bill, bookings, QR codes, screen of the orders, shifts and statistics.',
        'h1' => 'Help', 'sub' => 'Short guides with pictures of the app, on a phone, a tablet or a computer. Each one takes a couple of minutes.',
        'groups' => ['start' => 'Get ready', 'service' => 'During service', 'guests' => 'Your customers', 'office' => 'Behind the scenes'],
        'steps' => '{n} steps', 'device' => 'Pictures on', 'devices' => ['phone' => 'Phone', 'tablet' => 'Tablet', 'computer' => 'Computer'], 'all' => 'All the guides', 'next' => 'Next guide', 'tips' => 'Good to know', 'faq_title' => 'Questions', 'other_q' => 'Looking for price, data or languages? See the <a href="{home}#faq">questions about the project</a>.',
        'missing' => 'Did not find it?', 'missing_text' => 'Write to us: the answer may become a guide.', 'write' => 'Write to us', 'demo' => 'OpenBistro in ten seconds', 'again' => 'Watch again', 'demo_text' => 'A table opens, the order goes to the kitchen, the bill is split.',
        'news_title' => 'What’s new', 'news_all' => 'Every version', 'with_film' => '{n} steps and a video', 'film_of' => 'Video: {title}', 'in_film' => 'Watch this step', 'film_text' => 'There is no sound: the words are in the picture.',
        // what the last versions brought, newest first: [version, guide, step, title], and the step is 0 for the whole guide
        'news' => [['0.20.0', 'hours', 0, 'Opening hours, with a page of their own'], ['0.20.0', 'bill', 6, 'Send the bill by email'], ['0.20.0', 'settings', 5, 'VAT number and other details on the printed bill'], ['0.20.0', 'bill', 3, 'Subtotal and percentage of the discount'], ['0.19.0', 'hours', 3, 'Special openings and closings'], ['0.19.0', 'settings', 4, 'Choose how the order numbers are written'], ['0.19.0', 'bill', 5, 'The printed bill says how they paid'], ['0.18.0', 'times', 0, 'Dishes only at some times'], ['0.18.0', 'cover', 0, 'Cover charge, service and other fixed amounts'], ['0.18.0', 'bill', 2, 'Take the cover charge off a bill']],
        'guides' => [
            'venue' => ['Open your venue', 'From signing in to the list of what to get ready first.', [
                ['Sign in', 'Write your email and type the code you receive: there is no password to remember. You can also choose <b>Continue with Google</b> or your SavAccount.', 'signin'],
                ['Ask for your venue, if you need to', 'If you see <b>New venue</b>, skip this step. If you find this form instead, venues open on request: write the name and the city, add a few words if you like, and tap <b>Send the request</b>. The answer comes by email.', 'ask'],
                ['Create it', 'Tap <b>New venue</b>; if you had to ask, you find it once the request is accepted. Check the currency and the time zone: prices and hours depend on them. You can change everything later.', 'new'],
                ['Follow the list', 'Under <b>Get ready</b> you find what to do first: contacts, opening hours, menu, tables, staff. Each line leads to its page and gets a tick when it is done.', 'steps'],
            ], ['With one account you can have more than one venue, and work in those of others.', 'Somebody has invited you to their venue? No request is needed: open the link in the email and choose <b>Join the staff</b>.']],
            'staff' => ['Add your staff and a tablet', 'Each person gets a role, which decides what they see, and uses the shared tablets with their name and, if they want, a PIN.', [
                ['Add a person', 'Open <b>Staff</b> and tap <b>Add a person</b>. Write their name and choose the role. The job, like head waiter or runner, only helps you recognise who does what.', 'person'],
                ['A PIN or an email, if you want', 'The name is enough to use the shared tablets; with a PIN nobody else can use it. With the email they receive a personal link and get in from their own phone too.', null],
                ['Connect a tablet', 'Open <b>Devices</b>, tap <b>Add a device</b> and give it a name. You get a code of 8 characters: on the tablet open the app, choose <b>Connect a shared device</b> and type it.', 'device'],
                ['Tap your name', 'From now on the tablet shows the names of the staff. Whoever picks it up taps their own: those with a key also ask for the PIN. Left alone, the tablet locks by itself.', 'lock'],
                ['Protect your name with a PIN', 'On the tablet, after you get in, tap <b>Security</b>; with an account of your own, open <b>Settings</b> and go to <b>Security</b>. From then on only you can use your name there. You can change the PIN or remove it whenever you like.', 'pin'],
                ['Decide who must have one', 'In <b>Settings</b>, under <b>Security</b>, choose <b>Who must have a PIN</b>: nobody, owners and managers, or everybody. Owners and managers need one at first, because they can give discounts and open bills again.', 'rule'],
            ], ['To take a tablet away from a person who leaves, open them in <b>Staff</b> and use <b>Remove from the staff</b>: they are out of the shared tablets at once.', 'After how many minutes a tablet locks is there too, under <b>Lock shared devices after</b>.']],
            'roles' => ['Who sees what', 'Six roles, and those you make yourself: each person finds only what they need for their work.', [
                ['The six roles', 'At the end of the <b>Staff</b> page open <b>What each role is for</b>. You choose the role when you add a person.', 'list'],
                ['In the dining room', 'A <b>Waiter</b> has tables, orders, tickets, bills and bookings. A dish that is ready, or a payment already taken, is corrected by the till or by a manager.', 'waiter'],
                ['In the kitchen and at the bar', 'A person of the <b>Kitchen</b> sees the tickets, the menu to say what has run out, and the shifts. Whoever works at the <b>Bar</b> can also take orders and bills at the counter.', 'cook'],
                ['At the till', 'A <b>Cashier</b> looks after the bills and may also give discounts, take back a payment and open a closed bill again.', null],
                ['Who runs the venue', 'A <b>Manager</b> writes menu, rooms, shifts and staff, and sees the statistics. An <b>Owner</b> can also choose managers and other owners, connect other programs and delete the venue.', null],
                ['A role of your own', 'Do you need a sommelier or a rider? On the <b>Staff</b> page tap <b>New role</b>: name, description, icon and colour are up to you, and with <b>Sees and does the same as</b> you choose which role its permissions come from. You then find it in the list when you add a person.', 'figure'],
            ], ['To change a role open the person in <b>Staff</b>. There you can also stop their access for a while, without removing them.', 'The job, like chef or sommelier, is only a description: what a person can do depends on the role.']],
            'hours' => ['Opening hours', 'When you are open, week by week, and the days that are not like the others.', [
                ['Write the week', 'Open <b>Opening hours</b>: it is in the menu of the venue, on a phone under <b>More</b>. Turn on the days when you are open and write from when to when. Lunch and dinner? <b>Add hours</b> to the same day.', 'week'],
                ['The same every day', 'Write the first day, then tap <b>Copy to every day</b>, and change only the days that are different. Tap <b>Save</b> at the end.', 'copy'],
                ['Holidays and special evenings', 'Lower down tap <b>Add a closing</b> or <b>Add an opening</b>, choose the days and say why. On those days these hours take the place of the usual ones.', 'special'],
                ['What customers see', 'The menu says whether you are open now, the hours of the week and the special days. When they book from the web they find only those times.', 'guest'],
            ], ['If the end comes before the start, the evening goes on after midnight: from 18:00 to 02:00, for example.', 'Without opening hours customers cannot book from the web: there would be no time to choose.', 'You close on a day that already has bookings? The app tells you at once: they are not cancelled by themselves.', 'A dish only at some times has <a href="help.php?guide=times">its own guide</a>.']],
            'menu' => ['Write the menu', 'Categories, dishes, photos, allergens and variants. You decide what the public sees.', [
                ['Add a dish', 'Open <b>Menu</b> and tap <b>Add a dish</b>. The name, the price and the category are enough; the rest can come later.', 'dish'],
                ['Allergens and variants', 'Touch the allergens the dish contains, or turn on <b>Checked: it contains none</b>. With <b>Add a group</b> you write the choices, like size or cooking, each with its extra price. Under <b>What can be left out</b> you list the ingredients that somebody may not want.', 'options'],
                ['When a dish runs out', 'Touch the symbol beside the price and choose <b>Sold out for today</b>: tomorrow morning it comes back by itself. On the public menu it stays in grey, or disappears if you prefer.', 'stock'],
                ['Publish it', 'In <b>Public page</b> turn on <b>Publish the menu</b>. There you find the address and the QR code to print. The opening hours are on it too: they have <a href="help.php?guide=hours">a page of their own</a>.', 'page'],
                ['In two languages', 'Still in <b>Public page</b> choose the <b>Second language</b>. Each dish then has a second name and a second description, for guests from abroad.', 'lang'],
                ['What customers see', 'Dishes, photos, prices and allergens, in the language they choose. No app and no account.', 'guest'],
            ], ['A price you change today does not touch the orders already taken.', 'Pizza at lunch only, drinks all day? See <a href="help.php?guide=times">how to give a dish its times</a>.', 'Whether a category goes to the kitchen, to the bar or to nobody is decided in the category, with the pencil beside its name.']],
            'times' => ['Dishes only at some times', 'Pizza at lunch, drinks all day: customers keep to the times, the staff can make an exception.', [
                ['The times of a category', 'In <b>Menu</b> touch the pencil beside a category. Under <b>When it can be ordered</b> choose <b>Only at some times</b>, then days and hours. Lunch and dinner? Add two times.', 'category'],
                ['A dish that is different', 'Each dish has the same choice. At first it says <b>As its category</b>: change it to <b>Only at some times</b>, or to <b>At any time</b>, and it goes its own way.', 'dish'],
                ['What customers see', 'The menu says when a dish can be ordered. Those who order from the table find “Not now” in place of the button, until its time comes.', 'guest'],
                ['The staff can make an exception', 'On the order the dish has a clock with its times, and it can be touched all the same. The app asks first: hear the kitchen, then choose <b>Add it anyway</b>.', 'force'],
            ], ['If the end comes before the start, the time goes on after midnight: from 22:00 to 02:00, for example.', 'The clock is that of the venue, whatever the phone of the customer says.', 'What has already been ordered stays: the times count only when a dish is added.']],
            'rooms' => ['Draw rooms and tables', 'The map of the app looks like your dining room, so anybody finds a table at a glance.', [
                ['Open the editor', 'In <b>Tables</b> touch the pencil at the top. Every room has its own map: add one with <b>Add a room</b>.', 'editor'],
                ['Add and drag', 'Choose a shape under the map and drag the table where it really is. With <b>Rotate</b> you turn it, with <b>Duplicate</b> you make another one like it.', null],
                ['Places and chairs', 'Touch a table to give it a name or number, its places and its chairs. A counter has the chairs on one side only.', 'table'],
                ['Long tables shared by strangers', 'Turn on <b>Shared table</b>: each party then takes only its own seats and has its own bill.', 'shared'],
                ['Colours and chairs', 'In <b>Settings</b>, under <b>Look of the tables</b>, you choose the colour of each state and how chairs and table tops are drawn.', 'look'],
            ], ['Do not forget <b>Save</b>: nothing changes for the others until then.']],
            'order' => ['Open a table and send the order', 'From the customers who sit down to the ticket in the kitchen.', [
                ['Tap a free table', 'In <b>Tables</b> white means free. The legend under the map explains the other colours.', 'map'],
                ['How many are they?', 'Set the people and tap <b>Open the table</b>. A note, like an allergy, stays in sight on the order.', 'open'],
                ['Choose the dishes', 'Under <b>Add dishes</b> one tap adds a dish. If it has variants, or you want to write a note for the kitchen, a window asks for them. A dish with a clock is out of its times: tap it and choose <b>Add it anyway</b> if the kitchen agrees.', 'dishes'],
                ['Two the same, but one different', 'Tap the dish in the list, choose <b>Only one</b> and touch what is not wanted under <b>Leave something out</b>. A choice or a note can be for one only too. The same goes for a dish already sent, until it is ready.', 'one'],
                ['Send', 'Check the list and tap <b>Send</b>. Kitchen and bar see it at once, each with its own dishes.', 'send'],
                ['One course at a time', 'The courses after the first can wait: they reach the kitchen when you tap <b>Start it now</b>.', 'course'],
            ], ['For somebody who takes the food away use <b>Takeaway</b>: a name is enough, and an hour if you like.', 'Do you remember the dish and not the table? The search above the map finds tables by what they ordered.']],
            'takeaway' => ['Takeaway', 'For those who order and come to collect: no table and no cover charge.', [
                ['Write who it is for', 'In <b>Tables</b> tap <b>Takeaway</b>. Name, phone and hour are optional: each order has its number, like <span class="nb">00-27</span>, to tell the customer.', 'new'],
                ['Choose the dishes and send', 'From here on it is an order like the others: dishes, notes, <b>Send</b>. The kitchen gets it all together, with the number, the name and the time.', 'dishes'],
                ['Find it again', 'Under the map, in <b>Takeaway and without a table</b>, you see each one with its hour and whether it is ready.', 'list'],
                ['Hand it over', 'Open it, tap <b>Bill</b>, take the payment and close. Has the customer paid when ordering? Close it only now: until then it stays in the kitchen.', 'bill'],
            ], ['With <b>Print</b>, the number is large at the top of the bill.', 'Customers can see by themselves when it is ready: there is a <a href="help.php?guide=screen">screen of the orders</a>.', 'The statistics count takeaway on its own too.', 'Does the customer decide to stay? On the order touch the three dots, then <b>Change table</b>.']],
            'shared' => ['Shared tables, seat by seat', 'When people who do not know each other sit at the same long table.', [
                ['See the free seats', 'On the map a shared table says how many seats are taken, and the chairs in use are coloured.', 'map'],
                ['Give out the seats', 'Touch the table and set <b>How many people?</b>: the app picks seats side by side. To choose others touch the numbers, then tap <b>Open the table</b>.', 'seats'],
                ['Each party has its own bill', 'The order carries the numbers of the seats. Dishes, tickets and payment stay apart from those of the others at the table.', 'order'],
            ], ['To make a table shared turn on <b>Shared table</b> in the editor of the rooms.', 'Two parties at the table know each other? <b>Change table</b> puts one together with the other: one order and one bill.']],
            'kitchen' => ['Kitchen and bar', 'The tickets arrive by themselves on the screen of whoever prepares them.', [
                ['Read the tickets', 'The oldest is first. Notes and what to leave out are in red, <b>Changed</b> marks a dish that is no longer as it was sent, and the clock says how long the table has been waiting.', 'tickets'],
                ['Say it is ready', 'Touch a dish when it is ready, or <b>All ready</b> for the whole ticket.', null],
                ['The dining room knows', 'The table turns yellow on the map of the waiters, who touch the dish once it has been served.', 'serve'],
            ], ['With <b>Kitchen</b> and <b>Bar</b> at the top each screen shows only its own dishes, and the bell turns the sound on.', 'Touched by mistake? Touch it again and the dish goes back.']],
            'bill' => ['Split and close the bill', 'In equal parts, by person, by dish or by amount: the app does the sums.', [
                ['Open the bill', 'From the table tap <b>Bill</b>. You find the dishes, the cover charge and the total, ready to print too.', 'open'],
                ['Take the cover charge off', 'It is not always needed. Touch the cross beside the cover charge, the service or another fixed charge: it leaves this bill only, and the arrow puts it back.', 'charge'],
                ['A discount, or a dish on the house', 'Beside each dish the percent sign takes something off or offers it. <b>Add a discount</b> works on the whole bill: the subtotal and the percentage are written above the total, on paper too.', 'discount'],
                ['Choose how to split it', '<b>All</b>, <b>Equal parts</b>, <b>By person</b>, <b>By dish</b> or <b>An amount</b>. In equal parts the last one is exactly what is left, to the cent.', 'split'],
                ['Take the payment', 'Choose cash, card or voucher, add a tip if there is one, and tap <b>Take {amount}</b>. Repeat for each person. With <b>Print</b> the bill says how each one paid.', 'pay'],
                ['A copy for the customer', 'Use <b>Print</b>, or tap <b>Send by email</b> and write their address: they receive a message from your venue with the bill as a PDF, in English or Italian. You can do it from a closed bill too.', 'mail'],
                ['Close', 'When everything has been paid, <b>Close the bill</b> frees the table.', 'close'],
            ], ['OpenBistro does not take money and does not print fiscal receipts: it writes down how each one paid.', 'The till, managers and owners give discounts and take charges off. Waiters and customers see them, and cannot change them.', 'What the bill says about your venue, like the VAT number, is in the <a href="help.php?guide=settings">settings</a>, and so are the words you want in the email. When customers reply to it, they write to the email of your venue.', 'Closed by mistake? Open the bill from the list and use <b>Open again</b>.']],
            'fix' => ['Correct a mistake', 'A wrong dish, a wrong payment, a bill closed too early: almost everything can be put right.', [
                ['Change a dish already sent', 'Touch it on the order. Until it is ready you can change quantity, choices and note: the kitchen sees <b>Changed</b> on its ticket.', 'dish'],
                ['Cancel a dish', 'In the same window choose <b>Cancel the dish</b>. It leaves the bill, and the kitchen is told. You can write why.', 'cancel'],
                ['Marked as served by mistake', 'Touch the dish and choose <b>Not served yet</b>: it goes back among those to bring.', null],
                ['A wrong payment', 'On the bill, beside the payment, touch <b>Take back</b>. It stays in the list, marked, and the sum has to be paid again.', 'payment'],
                ['A bill closed too early', 'In <b>Bill</b> open it from <b>Closed bills</b> and choose <b>Open again</b>. The payments stay as they are.', 'reopen'],
            ], ['Payments, closed bills and dishes already prepared are corrected by the till, by a manager or by an owner.', 'Did nobody order in the end? On the order touch the three dots, then <b>Cancel the order</b>: the table is free again.']],
            'move' => ['Move people, join tables, add chairs', 'When more friends arrive, or somebody prefers the garden.', [
                ['Change table', 'On the order touch the three dots, then <b>Change table</b>. Order and bill follow the people.', 'menu'],
                ['Move only some of them', 'With <b>Move some of the people</b> you choose how many go and which dishes they take with them.', 'some'],
                ['Join tables and add chairs', 'With <b>Join tables, add chairs</b> two tables become one for this evening, and a table can borrow the chairs of another. You can do it while opening the table too.', 'join'],
                ['See it on the map', 'Joined tables are linked, and the borrowed chairs leave their table. When the bill is closed everything goes back as before.', 'joined'],
            ], []],
            'bookings' => ['Bookings', 'By phone or from the web, with a table kept free when the time comes.', [
                ['Write a booking', 'In <b>Bookings</b> tap <b>New booking</b>: name, people, day and time. You can choose the table now, or leave it for later.', 'new'],
                ['The table keeps itself free', 'In the half hour before, the table is striped on the map and is <b>Not available</b>. The minutes can be changed in the settings of the bookings.', 'held'],
                ['Do you need it anyway?', 'Touch the table, choose <b>Other people</b> and then <b>Open it anyway</b>. Or use <b>Move the booking</b> and give them another table.', 'force'],
                ['When they arrive', 'Touch the table or the booking and choose <b>They are here</b>: the table opens with their name.', 'here'],
                ['Let customers book by themselves', 'First write your <a href="help.php?guide=hours">opening hours</a>: the times they can choose come from there. Then, in the settings of the bookings, turn on <b>Take bookings from the web</b> and save. Share the page, or print its QR code. They can choose a day in the next thirty.', 'web'],
            ], ['Holidays or a special evening? Write them in <a href="help.php?guide=hours">Opening hours</a>: they count for bookings too.', 'As long as it is off, the page to book says that you do not take bookings from the web, and shows your phone number.', 'A date further away than thirty days? You can write it down yourself, for whenever you like.', 'Name and contacts are deleted about thirty days after the booking.']],
            'qr' => ['Menu and orders from the table', 'A code on each table: customers read the menu and, if you want, order from it.', [
                ['Choose what customers can do', 'In <b>Tables</b>, touch the pencil and open <b>QR codes of the tables</b>. To begin, <b>Order, and the staff confirms</b> is the calmest choice.', 'mode'],
                ['Print the codes', '<b>Print them all</b> prepares the sheet to cut out. Each code belongs to its table, and at a shared table to its seat.', null],
                ['The customer orders', 'They frame the code, choose the dishes and send. They need no app, name or account. On the same page they follow their dishes and see the bill row by row, with the cover charge.', 'guest'],
                ['You confirm', 'The table asks for you on the map. Open it, read what they ask for and choose <b>Accept</b>, which sends it to the kitchen, or <b>Decline</b>.', 'confirm'],
                ['They call you, or ask for the bill', 'On the same page there are “Call the waiter” and “Ask for the bill”. The table turns red on your map and says <b>Is calling you</b> or <b>Asks for the bill</b>: open it and touch <b>I am on it</b>.', 'call'],
            ], ['If the customers open the table, remember to write how many they are: until then the cover charge is not in their total, and the page tells them.', 'Has a code ended up in the wrong hands? Open the table in that list and use <b>Change the code</b>.']],
            'screen' => ['The screen of the orders', 'A television or a tablet where customers see which numbers are being prepared and which are ready.', [
                ['Turn it on', 'In <b>Tables</b> touch the screen next to the pencil, then turn on <b>Show the screen</b>. Do those who sit down collect at the counter too? Add <b>Also the orders of the tables</b>.', 'on'],
                ['Open it on the television', 'Type the address you find there in its browser, or choose <b>Open the screen</b> on a computer connected to it. The three buttons at the top are for the sound, light or dark, and full screen: they go away by themselves.', 'tv'],
                ['Tell customers their number', 'It is in the title of the order, like <span class="nb">00-27</span>, and large at the top of the printed bill of a takeaway.', 'number'],
                ['The kitchen does the rest', 'With <b>All ready</b> the number goes from “Preparing” to “Now serving”. It goes away when you mark the dishes as <b>Served</b>, or close the bill.', 'ready'],
            ], ['After <span class="nb">99-99</span> the numbers begin again from <span class="nb">00-01</span> by themselves, skipping those still in use; they do not begin again every day. Would you like them longer? <a href="help.php?guide=settings">Here is how</a>.', 'On the screen there are only numbers: never names, phones or dishes.', 'Print its QR code: customers can follow the orders from their own phone while they take a walk.']],
            'shifts' => ['Shifts of the staff', 'The week of everybody, seen by the staff only when it is ready.', [
                ['Add a shift', 'In <b>Shifts</b> tap <b>New shift</b>: person, days and hours. The hours used most are one tap away.', 'new'],
                ['See the whole week', 'On a wide screen you have a row for each person, on a phone a list for each day. <b>Month</b> shows the whole month.', 'week'],
                ['Copy, publish, print', '<b>Copy the week</b> repeats it on the next ones. The staff sees the shifts only after <b>Publish</b>.', 'copy'],
            ], ['For a free day there is <b>Day off</b>, with no reason: personal and health matters do not belong here.']],
            'stats' => ['Statistics', 'They come from the bills you close: there is nothing to fill in.', [
                ['Choose the days', 'Today, the last 7 days, a month or the days you want. The arrows compare them with the same number of days before.', 'days'],
                ['What sells, and when', 'Best and worst sellers, takings by day, the busiest hours and how long tables stay taken.', 'dishes'],
                ['For your accountant', '<b>Download</b> prepares a file for a spreadsheet: bills, days, dishes, or taxes by rate.', 'files'],
            ], ['There are no figures on single members of the staff, on purpose.']],
            'cover' => ['Cover charge and fixed charges', 'What each table pays beside the dishes, and how to leave it out when it is not needed.', [
                ['Cover charge and service', 'In <b>Settings</b> write the cover charge for each person and, if you have one, the service as a percentage. Each table that opens has them by itself.', 'set'],
                ['Other fixed charges', 'Bread, live music, the terrace: with <b>Add a charge</b> give it a name and an amount, for each person or once for the whole bill. Up to eight.', 'fees'],
                ['Take one off a bill', 'On the <b>Bill</b> of a table touch the cross beside the charge: it leaves this bill only. The arrow that takes its place puts it back.', 'off'],
                ['What customers see', 'On the page of the table they read how the total is made, row by row. They cannot take anything off.', 'guest'],
                ['When customers open the table', 'With the QR code nobody has said how many they are yet. The order tells you: touch <b>Write it</b>, so the cover charge is right.', 'people'],
            ], ['These charges are written on the public menu, and are for tables only: a takeaway pays none of them.', 'A table keeps the charges of when it sat down, even if you change them later.', 'The till, managers and owners take them off; a waiter sees them, and cannot change them.', 'Whether you may ask for a cover charge depends on where you are: ask your accountant.']],
            'settings' => ['Taxes, currency, numbers and printed bill', 'What you set once, and then find on every order and every bill.', [
                ['Taxes', 'Write your rates and choose the main one. Each category or dish can have another, and you can type the price with the tax or without.', 'taxes'],
                ['Tips', 'Turn on <b>Write down the tips</b> if you want to note them when somebody pays. They stay out of the takings.', null],
                ['Currency', 'It is in <b>Settings</b>, under <b>Preferences</b>. There are all those in use in the world, each with its decimals. The prices are not converted: choose it before you write the menu.', 'currency'],
                ['Numbers of the orders', 'Also in <b>Settings</b>, under <b>Numbers of the orders</b>, choose <b>How they are written</b>: in pairs like <span class="nb">00-27</span>, all together, or longer. The orders already open keep their number.', 'numbers'],
                ['What the printed bill says', 'Under <b>Printed bill</b> write the company name and the VAT number, choose which contacts to print, and add other details or a few words at the end. The preview shows it as it comes out of the printer.', 'slip'],
            ], ['The right rates depend on where you are: ask your accountant.', 'The cover charge and the other fixed charges have <a href="help.php?guide=cover">a guide of their own</a>.']],
            'account' => ['Your account', 'Theme, language, ways to sign in, and what to do with your data.', [
                ['Theme and language', 'Touch your initials and open <b>My account</b>. Under <b>Theme and language</b> you choose how you see the app: for the others nothing changes.', 'look'],
                ['Sign in more quickly', 'Under <b>Ways to sign in</b> link Google or SavAccount. The code by email goes on working.', 'ways'],
                ['Your data', '<b>Download my data</b> gives you a file with everything OpenBistro knows about you. <b>Delete my account</b> removes it for good; the venues you work in stay.', 'data'],
            ], ['Are you the only owner of a venue? First delete the venue, or choose another owner: the app tells you which ones.']],
            'connect' => ['Connect your website or another program', 'Keys to read and write from outside, and calls that say what happens.', [
                ['Ask to be enabled', 'For now the function is turned on account by account: write to us and say what you would like to connect. Then the owner of the venue finds <b>API and webhooks</b>.', null],
                ['Create a key', 'Tap <b>New key</b>, write what it is for and choose only what that program needs. Copy it at once: it is shown only that time.', 'key'],
                ['Be told what happens', 'With <b>New webhook</b> OpenBistro calls an address of yours when an order is sent, a dish is ready or a booking arrives. <b>Try it</b> sends a test call.', 'hook'],
                ['Give the instructions to who writes the program', 'The <a href="developers.php">page for developers</a> lists every function, with examples.', null],
            ], ['One key for each program: if one is lost you delete only that, and the others go on working.', 'A key is like a password: never put it in the pages of a website, where anybody can read it.']],
        ],
        'faq' => [
            ['Do I have to refresh the page to see new orders?', 'No. Tables, tickets, bills, bookings and shifts update by themselves on every screen, in a couple of seconds.'],
            ['What happens if the connection drops?', 'What you have already sent is safe. The dishes you were choosing stay on your screen, and you can send them when the connection is back. Without a connection the app cannot receive or send orders.'],
            ['Can two people work on the same table?', 'Yes. Each one sees what the other sends.'],
            ['Why can’t customers book from the web?', 'Two things are needed: the <a href="help.php?guide=hours">opening hours</a>, and <b>Take bookings from the web</b> turned on in the settings of the bookings. Until then their page says that you do not take bookings.'],
            ['I sent a wrong dish. What now?', 'Touch it on the order and choose <b>Cancel the dish</b>: it leaves the bill and the kitchen is told.'],
            ['How are the orders numbered?', 'From <span class="nb">00-01</span> to <span class="nb">99-99</span>, then again from <span class="nb">00-01</span>, going on from one day to the next. Tables and takeaways share the same count, and a number still in use is skipped: it is never on two open orders. In the <a href="help.php?guide=settings">settings</a> you can choose longer numbers, or without the dash.'],
            ['Can I change the currency?', 'Yes. Each venue has its own, in <b>Settings</b>: euros, dollars, pounds, yen and every other in use, each with its decimals. The amounts are not converted: choose it before you write the prices.'],
            ['Can customers take the cover charge off by themselves?', 'No. On the page of the table they read it, with every other charge. Only the till, a manager or an owner can take it off a bill.'],
            ['A waiter forgot the PIN', 'An owner or a manager opens the person in <b>Staff</b> and writes a new one.'],
            ['Can I use it on my phone and on the tablet of the venue?', 'Yes. On your phone you get in with your email, on the shared tablet with a touch on your name.'],
            ['How do I install it like an app?', 'Open it in the browser and choose “Add to home screen” or “Install app” from the browser’s menu.'],
            ['Where do I change theme and language?', 'On a computer at the top and at the bottom of the page; on a phone in the window of your profile, touching your initials.'],
            ['Can I connect my website or my till?', 'Yes, with the API keys and the webhooks, once you have been enabled. The <a href="developers.php">page for developers</a> explains how.'],
        ],
    ],
    'it' => [
        'title' => 'Aiuto di OpenBistro: guide con immagini e domande', 'description' => 'Come usare OpenBistro, passo per passo e con le immagini per telefono, tablet e computer: staff, menu, tavoli, comande, asporto, cucina, conto, prenotazioni, QR code, schermo degli ordini, turni e statistiche.',
        'h1' => 'Aiuto', 'sub' => 'Guide brevi con le immagini dell’app, su telefono, tablet o computer. Per ognuna bastano un paio di minuti.',
        'groups' => ['start' => 'Per cominciare', 'service' => 'Durante il servizio', 'guests' => 'I tuoi clienti', 'office' => 'Dietro le quinte'],
        'steps' => '{n} passi', 'device' => 'Immagini su', 'devices' => ['phone' => 'Telefono', 'tablet' => 'Tablet', 'computer' => 'Computer'], 'all' => 'Tutte le guide', 'next' => 'Guida successiva', 'tips' => 'Buono a sapersi', 'faq_title' => 'Domande', 'other_q' => 'Cerchi prezzo, dati o lingue? Guarda le <a href="{home}#faq">domande sul progetto</a>.',
        'missing' => 'Non l’hai trovato?', 'missing_text' => 'Scrivici: la risposta può diventare una guida.', 'write' => 'Scrivici', 'demo' => 'OpenBistro in dieci secondi', 'again' => 'Riguarda', 'demo_text' => 'Un tavolo si apre, la comanda va in cucina, il conto si divide.',
        'news_title' => 'Novità', 'news_all' => 'Tutte le versioni', 'with_film' => '{n} passi e un video', 'film_of' => 'Video: {title}', 'in_film' => 'Guarda questo passo', 'film_text' => 'Non c’è audio: le parole sono nell’immagine.',
        'news' => [['0.20.0', 'hours', 0, 'Orari di apertura, con una pagina tutta loro'], ['0.20.0', 'bill', 6, 'Invia il conto per email'], ['0.20.0', 'settings', 5, 'Partita IVA e altri dati sul conto stampato'], ['0.20.0', 'bill', 3, 'Subtotale e percentuale dello sconto'], ['0.19.0', 'hours', 3, 'Aperture e chiusure straordinarie'], ['0.19.0', 'settings', 4, 'Scegli come sono scritti i numeri degli ordini'], ['0.19.0', 'bill', 5, 'Il conto stampato dice come hanno pagato'], ['0.18.0', 'times', 0, 'Piatti solo in certi orari'], ['0.18.0', 'cover', 0, 'Coperto, servizio e altre quote fisse'], ['0.18.0', 'bill', 2, 'Togliere il coperto da un conto']],
        'guides' => [
            'venue' => ['Apri il tuo locale', 'Dall’accesso all’elenco di quello che conviene preparare subito.', [
                ['Accedi', 'Scrivi la tua email e il codice che ricevi: non c’è una password da ricordare. Puoi anche scegliere <b>Continua con Google</b> o il tuo SavAccount.', 'signin'],
                ['Chiedi il tuo locale, se serve', 'Se vedi <b>Nuovo locale</b>, salta questo passo. Se invece trovi questo modulo, i locali si aprono su richiesta: scrivi il nome e la città, aggiungi due parole se vuoi e tocca <b>Manda la richiesta</b>. La risposta arriva via email.', 'ask'],
                ['Crealo', 'Tocca <b>Nuovo locale</b>; se hai dovuto chiedere, lo trovi quando la richiesta è accettata. Controlla la valuta e il fuso orario: da lì dipendono prezzi e orari. Potrai cambiare tutto anche dopo.', 'new'],
                ['Segui l’elenco', 'In <b>Per cominciare</b> trovi cosa fare prima: contatti, orari di apertura, menu, tavoli, staff. Ogni riga porta alla sua pagina e, quando è fatta, ha la spunta.', 'steps'],
            ], ['Con un solo account puoi avere più locali, e lavorare in quelli di altri.', 'Ti hanno invitato in un locale? Non serve una richiesta: apri il link nell’email e scegli <b>Entra nello staff</b>.']],
            'staff' => ['Aggiungi lo staff e un tablet', 'Ogni persona ha un ruolo, che decide cosa vede, e usa i tablet condivisi con il suo nome e, se vuole, un PIN.', [
                ['Aggiungi una persona', 'Apri <b>Staff</b> e tocca <b>Aggiungi una persona</b>. Scrivi il nome e scegli il ruolo. La mansione, come capo sala o runner, serve solo a riconoscere chi fa cosa.', 'person'],
                ['Un PIN o un’email, se vuoi', 'Per usare i tablet condivisi basta il nome; con un PIN non può usarlo nessun altro. Con l’email la persona riceve un link personale ed entra anche dal suo telefono.', null],
                ['Collega un tablet', 'Apri <b>Dispositivi</b>, tocca <b>Aggiungi un dispositivo</b> e dagli un nome. Ricevi un codice di 8 caratteri: sul tablet apri l’app, scegli <b>Collega un dispositivo condiviso</b> e scrivilo.', 'device'],
                ['Tocca il tuo nome', 'Da ora il tablet mostra i nomi dello staff. Chi lo prende in mano tocca il suo: quelli con la chiave chiedono anche il PIN. Se resta fermo, il tablet si blocca da solo.', 'lock'],
                ['Proteggi il tuo nome con un PIN', 'Sul tablet, una volta dentro, tocca <b>Sicurezza</b>; con un tuo account apri <b>Impostazioni</b> e vai a <b>Sicurezza</b>. Da quel momento lì solo tu puoi usare il tuo nome. Il PIN lo cambi o lo togli quando vuoi.', 'pin'],
                ['Decidi chi deve averlo', 'In <b>Impostazioni</b>, alla voce <b>Sicurezza</b>, scegli <b>Chi deve avere un PIN</b>: nessuno, titolari e responsabili, oppure tutti. All’inizio serve a titolari e responsabili, perché possono fare sconti e riaprire conti.', 'rule'],
            ], ['Se una persona va via, aprila in <b>Staff</b> e usa <b>Togli dallo staff</b>: esce subito dai tablet condivisi.', 'Dopo quanti minuti si blocca un tablet lo scegli lì, alla voce <b>Blocca i dispositivi condivisi dopo</b>.']],
            'roles' => ['Chi vede cosa', 'Sei ruoli, più quelli che crei tu: ogni persona trova solo quello che le serve per lavorare.', [
                ['I sei ruoli', 'In fondo alla pagina <b>Staff</b> apri <b>A cosa serve ogni ruolo</b>. Il ruolo lo scegli quando aggiungi una persona.', 'list'],
                ['In sala', 'Chi ha il ruolo <b>Sala</b> trova tavoli, comande, cucina, conti e prenotazioni. Un piatto già pronto, o un pagamento già preso, lo corregge la cassa o un responsabile.', 'waiter'],
                ['In cucina e al bar', 'Chi sta in <b>Cucina</b> vede le comande da preparare, il menu per segnare cosa è finito e i turni. Chi sta al <b>Bar</b> può anche prendere comande e conti al bancone.', 'cook'],
                ['Alla cassa', 'Chi sta in <b>Cassa</b> segue i conti e può anche fare sconti, annullare un pagamento e riaprire un conto chiuso.', null],
                ['Chi gestisce il locale', 'Un <b>Responsabile</b> scrive menu, sale, turni e staff, e vede le statistiche. Un <b>Titolare</b> può anche scegliere responsabili e altri titolari, collegare altri programmi ed eliminare il locale.', null],
                ['Una figura tutta tua', 'Ti serve un sommelier o un rider? Nella pagina <b>Staff</b> tocca <b>Nuova figura</b>: nome, descrizione, icona e colore li scegli tu, e con <b>Vede e fa le stesse cose di</b> decidi da quale ruolo prende i permessi. Poi la trovi nell’elenco quando aggiungi una persona.', 'figure'],
            ], ['Per cambiare un ruolo apri la persona in <b>Staff</b>. Lì puoi anche sospendere il suo accesso per un po’, senza toglierla.', 'La mansione, come chef o sommelier, è solo una descrizione: cosa può fare una persona dipende dal ruolo.']],
            'hours' => ['Orari di apertura', 'Quando sei aperto, settimana per settimana, e i giorni diversi dagli altri.', [
                ['Scrivi la settimana', 'Apri <b>Orari di apertura</b>: è nel menu del locale, sul telefono in <b>Altro</b>. Accendi i giorni in cui sei aperto e scrivi da che ora a che ora. Pranzo e cena? <b>Aggiungi orario</b> allo stesso giorno.', 'week'],
                ['Uguali tutti i giorni', 'Scrivi il primo giorno, poi tocca <b>Copia su tutti i giorni</b> e cambia solo quelli diversi. Alla fine tocca <b>Salva</b>.', 'copy'],
                ['Ferie e serate speciali', 'Più in basso tocca <b>Aggiungi una chiusura</b> o <b>Aggiungi un’apertura</b>, scegli i giorni e scrivi il motivo. In quei giorni valgono questi orari al posto dei soliti.', 'special'],
                ['Cosa vedono i clienti', 'Il menu dice se sei aperto adesso, gli orari della settimana e i giorni speciali. Chi prenota dal web trova solo quelle ore.', 'guest'],
            ], ['Se la fine viene prima dell’inizio, la serata continua dopo mezzanotte: per esempio dalle 18:00 alle 02:00.', 'Senza orari di apertura i clienti non possono prenotare dal web: non avrebbero un’ora da scegliere.', 'Chiudi in un giorno che ha già delle prenotazioni? L’app te lo dice subito: non si annullano da sole.', 'I piatti solo in certi orari hanno <a href="help.php?guide=times&amp;lang=it">la loro guida</a>.']],
            'menu' => ['Scrivi il menu', 'Categorie, piatti, foto, allergeni e varianti. Decidi tu cosa vede il pubblico.', [
                ['Aggiungi un piatto', 'Apri <b>Menu</b> e tocca <b>Aggiungi un piatto</b>. Bastano il nome, il prezzo e la categoria; il resto può arrivare dopo.', 'dish'],
                ['Allergeni e varianti', 'Tocca gli allergeni che il piatto contiene, oppure accendi <b>Controllato: non ne contiene</b>. Con <b>Aggiungi un gruppo</b> scrivi le scelte, come formato o cottura, ognuna con il suo supplemento. In <b>Cosa si può togliere</b> elenchi gli ingredienti che qualcuno può non volere.', 'options'],
                ['Quando un piatto finisce', 'Tocca il simbolo accanto al prezzo e scegli <b>Esaurito per oggi</b>: domani mattina torna da solo. Nel menu pubblico resta in grigio, oppure sparisce se preferisci.', 'stock'],
                ['Pubblicalo', 'In <b>Pagina pubblica</b> accendi <b>Pubblica il menu</b>. Lì trovi l’indirizzo e il QR code da stampare. Nel menu ci sono anche gli orari di apertura, che hanno <a href="help.php?guide=hours&amp;lang=it">una pagina tutta loro</a>.', 'page'],
                ['In due lingue', 'Sempre in <b>Pagina pubblica</b> scegli la <b>Seconda lingua</b>. Ogni piatto ha così un secondo nome e una seconda descrizione, per chi viene dall’estero.', 'lang'],
                ['Cosa vedono i clienti', 'Piatti, foto, prezzi e allergeni, nella lingua che scelgono. Senza app e senza account.', 'guest'],
            ], ['Un prezzo cambiato oggi non tocca le comande già prese.', 'La pizza solo a pranzo, le bevande sempre? Guarda <a href="help.php?guide=times&amp;lang=it">come dare i suoi orari a un piatto</a>.', 'Se una categoria va in cucina, al bar o a nessuno lo decidi nella categoria, con la matita accanto al suo nome.']],
            'times' => ['Piatti solo in certi orari', 'La pizza a pranzo, le bevande sempre: i clienti seguono gli orari, lo staff può fare un’eccezione.', [
                ['Gli orari di una categoria', 'In <b>Menu</b> tocca la matita accanto a una categoria. In <b>Quando si può ordinare</b> scegli <b>Solo in certi orari</b>, poi giorni e ore. Pranzo e cena? Aggiungi due orari.', 'category'],
                ['Un piatto diverso dagli altri', 'Ogni piatto ha la stessa scelta. All’inizio dice <b>Come la categoria</b>: cambiala in <b>Solo in certi orari</b>, o in <b>A ogni ora</b>, e fa storia a sé.', 'dish'],
                ['Cosa vedono i clienti', 'Il menu dice quando si può ordinare un piatto. Chi ordina dal tavolo trova “Non ora” al posto del pulsante, finché non arriva il momento.', 'guest'],
                ['Lo staff può fare un’eccezione', 'Nella comanda il piatto ha un orologio con i suoi orari, ma si può toccare lo stesso. L’app prima te lo chiede: senti la cucina, poi scegli <b>Aggiungi lo stesso</b>.', 'force'],
            ], ['Se la fine viene prima dell’inizio, l’orario continua dopo mezzanotte: per esempio dalle 22:00 alle 02:00.', 'L’ora è quella del locale, qualunque cosa dica il telefono del cliente.', 'Quello che è già stato ordinato resta: gli orari contano solo quando si aggiunge un piatto.']],
            'rooms' => ['Disegna sale e tavoli', 'La mappa dell’app somiglia alla tua sala, così chiunque trova un tavolo a colpo d’occhio.', [
                ['Apri l’editor', 'In <b>Tavoli</b> tocca la matita in alto. Ogni sala ha la sua mappa: ne aggiungi una con <b>Aggiungi una sala</b>.', 'editor'],
                ['Aggiungi e trascina', 'Scegli una forma sotto la mappa e trascina il tavolo dov’è davvero. Con <b>Ruota</b> lo giri, con <b>Duplica</b> ne fai un altro uguale.', null],
                ['Posti e sedie', 'Tocca un tavolo per dargli un nome o un numero, i posti e le sedie. Un bancone ha le sedie da un lato solo.', 'table'],
                ['Tavolate condivise', 'Accendi <b>Tavolata condivisa</b>: ogni gruppo occupa solo i suoi posti e ha il suo conto.', 'shared'],
                ['Colori e sedie', 'In <b>Impostazioni</b>, alla voce <b>Aspetto dei tavoli</b>, scegli il colore di ogni stato e come sono disegnati sedie e piani.', 'look'],
            ], ['Non dimenticare <b>Salva</b>: fino a quel momento per gli altri non cambia nulla.']],
            'order' => ['Apri un tavolo e manda la comanda', 'Dai clienti che si siedono al foglio in cucina.', [
                ['Tocca un tavolo libero', 'In <b>Tavoli</b> il bianco vuol dire libero. La legenda sotto la mappa spiega gli altri colori.', 'map'],
                ['Quanti sono?', 'Imposta le persone e tocca <b>Apri il tavolo</b>. Una nota, come un’allergia, resta in vista sulla comanda.', 'open'],
                ['Scegli i piatti', 'In <b>Aggiungi piatti</b> un tocco aggiunge un piatto. Se ha delle varianti, o vuoi scrivere una nota per la cucina, te le chiede una finestra. Un piatto con l’orologio è fuori orario: toccalo e scegli <b>Aggiungi lo stesso</b>, se la cucina è d’accordo.', 'dishes'],
                ['Due uguali, ma uno diverso', 'Tocca il piatto nell’elenco, scegli <b>Solo uno</b> e tocca quello che non va messo in <b>Togli un ingrediente</b>. Anche una scelta o una nota può valere per uno solo. Vale pure per un piatto già mandato, finché non è pronto.', 'one'],
                ['Manda', 'Controlla l’elenco e tocca <b>Manda</b>. Cucina e bar lo vedono subito, ognuno con i suoi piatti.', 'send'],
                ['Una portata alla volta', 'Le portate dopo la prima possono aspettare: arrivano in cucina quando tocchi <b>Fai partire</b>.', 'course'],
            ], ['Per chi porta via usa <b>Asporto</b>: basta un nome e, se vuoi, un orario.', 'Ricordi il piatto e non il tavolo? La ricerca sopra la mappa trova i tavoli da quello che hanno ordinato.']],
            'takeaway' => ['Asporto', 'Per chi ordina e passa a ritirare: senza tavolo e senza coperto.', [
                ['Scrivi per chi è', 'In <b>Tavoli</b> tocca <b>Asporto</b>. Nome, telefono e orario sono facoltativi: ogni ordine ha il suo numero, come <span class="nb">00-27</span>, da dire al cliente.', 'new'],
                ['Scegli i piatti e manda', 'Da qui in poi è una comanda come le altre: piatti, note, <b>Manda</b>. In cucina arriva tutto insieme, con il numero, il nome e l’orario.', 'dishes'],
                ['Ritrovalo', 'Sotto la mappa, in <b>Asporto e senza tavolo</b>, vedi ognuno con il suo orario e se è pronto.', 'list'],
                ['Consegnalo', 'Aprilo, tocca <b>Conto</b>, incassa e chiudi. Il cliente ha pagato quando ha ordinato? Chiudi solo adesso: fino ad allora resta in cucina.', 'bill'],
            ], ['Con <b>Stampa</b>, il numero è grande in cima al conto.', 'Il cliente può vedere da solo quando è pronto: c’è lo <a href="help.php?guide=screen&amp;lang=it">schermo degli ordini</a>.', 'Le statistiche contano l’asporto anche per conto suo.', 'Il cliente decide di fermarsi? Nella comanda tocca i tre puntini, poi <b>Cambia tavolo</b>.']],
            'shared' => ['Tavolate condivise, posto per posto', 'Quando persone che non si conoscono siedono allo stesso tavolo lungo.', [
                ['Guarda i posti liberi', 'Sulla mappa una tavolata condivisa dice quanti posti sono occupati, e le sedie in uso sono colorate.', 'map'],
                ['Assegna i posti', 'Tocca il tavolo e imposta <b>Quante persone?</b>: l’app sceglie posti vicini. Per cambiarli tocca i numeri, poi <b>Apri il tavolo</b>.', 'seats'],
                ['Ogni gruppo ha il suo conto', 'La comanda porta i numeri dei posti. Piatti, cucina e pagamento restano separati da quelli degli altri al tavolo.', 'order'],
            ], ['Per rendere condiviso un tavolo accendi <b>Tavolata condivisa</b> nell’editor delle sale.', 'Due gruppi al tavolo si conoscono? <b>Cambia tavolo</b> unisce uno all’altro: una comanda e un conto soli.']],
            'kitchen' => ['Cucina e bar', 'Le comande arrivano da sole sullo schermo di chi le prepara.', [
                ['Leggi le comande', 'La più vecchia è la prima. Le note e gli ingredienti da togliere sono in rosso, <b>Modificato</b> segna un piatto che non è più come era stato mandato, e l’orologio dice da quanto aspetta il tavolo.', 'tickets'],
                ['Segna che è pronto', 'Tocca un piatto quando è pronto, oppure <b>Tutto pronto</b> per tutta la comanda.', null],
                ['La sala lo sa', 'Il tavolo diventa giallo sulla mappa di chi serve, che tocca il piatto quando l’ha portato.', 'serve'],
            ], ['Con <b>Cucina</b> e <b>Bar</b> in alto ogni schermo mostra solo i suoi piatti, e la campanella accende il suono.', 'Toccato per sbaglio? Toccalo di nuovo e il piatto torna indietro.']],
            'bill' => ['Dividi e chiudi il conto', 'In parti uguali, per persona, per piatto o per importo: i calcoli li fa l’app.', [
                ['Apri il conto', 'Dal tavolo tocca <b>Conto</b>. Trovi i piatti, il coperto e il totale, anche da stampare.', 'open'],
                ['Togli il coperto', 'Non sempre serve. Tocca la croce accanto al coperto, al servizio o a un’altra quota fissa: esce solo da questo conto, e la freccia lo rimette.', 'charge'],
                ['Uno sconto, o un piatto offerto', 'Accanto a ogni piatto il segno di percentuale toglie qualcosa o lo offre. <b>Aggiungi uno sconto</b> vale per tutto il conto: sopra il totale leggi il subtotale e la percentuale, anche sulla carta.', 'discount'],
                ['Scegli come dividerlo', '<b>Tutto</b>, <b>Parti uguali</b>, <b>Per persona</b>, <b>Per piatto</b> o <b>Un importo</b>. In parti uguali l’ultima è esattamente ciò che resta, al centesimo.', 'split'],
                ['Incassa', 'Scegli contanti, carta o buono pasto, aggiungi la mancia se c’è e tocca <b>Incassa {amount}</b>. Ripeti per ogni persona. Con <b>Stampa</b> il conto dice come ha pagato ognuno.', 'pay'],
                ['Una copia per il cliente', 'Usa <b>Stampa</b>, oppure tocca <b>Invia per email</b> e scrivi il suo indirizzo: riceve un messaggio dal tuo locale con il conto in PDF, in italiano o in inglese. Puoi farlo anche da un conto chiuso.', 'mail'],
                ['Chiudi', 'Quando è tutto pagato, <b>Chiudi il conto</b> libera il tavolo.', 'close'],
            ], ['OpenBistro non incassa e non emette scontrini fiscali: segna come ha pagato ognuno.', 'Sconti e quote li toccano la cassa, i responsabili e i titolari. Chi serve ai tavoli e i clienti li vedono, ma non possono cambiarli.', 'Cosa dice il conto del tuo locale, come la partita IVA, lo scegli nelle <a href="help.php?guide=settings&amp;lang=it">impostazioni</a>, e così il testo dell’email. Se il cliente risponde, scrive all’email del locale.', 'Chiuso per sbaglio? Apri il conto dall’elenco e usa <b>Riapri</b>.']],
            'fix' => ['Correggi un errore', 'Un piatto sbagliato, un pagamento sbagliato, un conto chiuso troppo presto: quasi tutto si rimette a posto.', [
                ['Cambia un piatto già mandato', 'Toccalo nella comanda. Finché non è pronto puoi cambiare quantità, scelte e nota: la cucina vede <b>Modificato</b> sulla sua comanda.', 'dish'],
                ['Annulla un piatto', 'Nella stessa finestra scegli <b>Annulla il piatto</b>. Esce dal conto, e la cucina viene avvisata. Puoi scrivere il perché.', 'cancel'],
                ['Segnato servito per sbaglio', 'Tocca il piatto e scegli <b>Non ancora servito</b>: torna tra quelli da portare.', null],
                ['Un pagamento sbagliato', 'Nel conto, accanto al pagamento, tocca <b>Annulla pagamento</b>. Resta nell’elenco, segnato, e la somma torna da pagare.', 'payment'],
                ['Un conto chiuso troppo presto', 'In <b>Conto</b> aprilo da <b>Conti chiusi</b> e scegli <b>Riapri</b>. I pagamenti restano come sono.', 'reopen'],
            ], ['Pagamenti, conti chiusi e piatti già preparati li corregge la cassa, un responsabile o un titolare.', 'Alla fine non ha ordinato nessuno? Nella comanda tocca i tre puntini, poi <b>Annulla la comanda</b>: il tavolo torna libero.']],
            'move' => ['Sposta persone, unisci tavoli, aggiungi sedie', 'Quando arrivano altri amici, o qualcuno preferisce il giardino.', [
                ['Cambia tavolo', 'Nella comanda tocca i tre puntini, poi <b>Cambia tavolo</b>. Comanda e conto seguono le persone.', 'menu'],
                ['Sposta solo alcuni', 'Con <b>Sposta alcune persone</b> scegli quanti vanno via e quali piatti portano con sé.', 'some'],
                ['Unisci tavoli e aggiungi sedie', 'Con <b>Unisci tavoli, aggiungi sedie</b> due tavoli diventano uno per questa sera, e un tavolo può prendere le sedie di un altro. Puoi farlo anche mentre apri il tavolo.', 'join'],
                ['Guardalo sulla mappa', 'I tavoli uniti sono collegati, e le sedie prestate lasciano il loro tavolo. Quando il conto si chiude, tutto torna come prima.', 'joined'],
            ], []],
            'bookings' => ['Prenotazioni', 'Al telefono o dal web, con un tavolo tenuto libero quando si avvicina l’ora.', [
                ['Segna una prenotazione', 'In <b>Prenotazioni</b> tocca <b>Nuova prenotazione</b>: nome, persone, giorno e ora. Il tavolo lo scegli subito, oppure più tardi.', 'new'],
                ['Il tavolo si tiene libero da solo', 'Nella mezz’ora prima il tavolo è a strisce sulla mappa e risulta <b>Non disponibile</b>. I minuti si cambiano nelle impostazioni delle prenotazioni.', 'held'],
                ['Ti serve lo stesso?', 'Tocca il tavolo, scegli <b>Altre persone</b> e poi <b>Aprilo lo stesso</b>. Oppure usa <b>Sposta la prenotazione</b> e dai loro un altro tavolo.', 'force'],
                ['Quando arrivano', 'Tocca il tavolo o la prenotazione e scegli <b>Sono arrivati</b>: il tavolo si apre con il loro nome.', 'here'],
                ['Fai prenotare i clienti da soli', 'Prima scrivi i tuoi <a href="help.php?guide=hours&amp;lang=it">orari di apertura</a>: le ore che possono scegliere vengono da lì. Poi, nelle impostazioni delle prenotazioni, accendi <b>Accetta prenotazioni dal web</b> e salva. Condividi la pagina, o stampa il suo QR code. Possono scegliere un giorno entro i prossimi trenta.', 'web'],
            ], ['Ferie o una serata speciale? Scrivile in <a href="help.php?guide=hours&amp;lang=it">Orari di apertura</a>: valgono anche per le prenotazioni.', 'Finché è spento, la pagina per prenotare dice che non prendi prenotazioni dal web, e mostra il tuo telefono.', 'Una data oltre i trenta giorni? La puoi segnare tu, per quando vuoi.', 'Nome e contatti vengono cancellati circa trenta giorni dopo la prenotazione.']],
            'qr' => ['Menu e ordini dal tavolo', 'Un codice su ogni tavolo: i clienti leggono il menu e, se vuoi, ordinano da lì.', [
                ['Scegli cosa possono fare i clienti', 'In <b>Tavoli</b> tocca la matita e apri <b>QR code dei tavoli</b>. Per cominciare, <b>Ordinare, con la conferma dello staff</b> è la scelta più tranquilla.', 'mode'],
                ['Stampa i codici', '<b>Stampali tutti</b> prepara il foglio da ritagliare. Ogni codice è del suo tavolo e, in una tavolata condivisa, del suo posto.', null],
                ['Il cliente ordina', 'Inquadra il codice, sceglie i piatti e manda. Non servono app, nome o account. Nella stessa pagina segue i suoi piatti e vede il conto voce per voce, coperto compreso.', 'guest'],
                ['Tu confermi', 'Il tavolo ti cerca sulla mappa. Aprilo, leggi cosa chiedono e scegli <b>Accetta</b>, che manda tutto in cucina, oppure <b>Rifiuta</b>.', 'confirm'],
                ['Ti chiamano, o chiedono il conto', 'Nella stessa pagina ci sono “Chiama il cameriere” e “Chiedi il conto”. Sulla tua mappa il tavolo diventa rosso e dice <b>Ti sta chiamando</b> o <b>Chiede il conto</b>: aprilo e tocca <b>Ci penso io</b>.', 'call'],
            ], ['Se il tavolo l’hanno aperto i clienti, ricordati di scrivere quanti sono: fino ad allora il coperto non è nel loro totale, e la pagina glielo dice.', 'Un codice è finito nelle mani sbagliate? Apri il tavolo in quell’elenco e usa <b>Cambia il codice</b>.']],
            'screen' => ['Lo schermo degli ordini', 'Un televisore o un tablet dove i clienti vedono quali numeri sono in preparazione e quali sono pronti.', [
                ['Accendilo', 'In <b>Tavoli</b> tocca lo schermo accanto alla matita, poi attiva <b>Mostra lo schermo</b>. Ritira al banco anche chi si siede? Aggiungi <b>Anche gli ordini dei tavoli</b>.', 'on'],
                ['Aprilo sul televisore', 'Scrivi nel suo browser l’indirizzo che trovi lì, oppure scegli <b>Apri lo schermo</b> su un computer collegato. I tre pulsanti in alto servono per il suono, il chiaro o scuro e lo schermo intero: spariscono da soli.', 'tv'],
                ['Di’ al cliente il suo numero', 'È nel titolo della comanda, per esempio <span class="nb">00-27</span>, e grande in cima al conto stampato di un asporto.', 'number'],
                ['Al resto pensa la cucina', 'Con <b>Tutto pronto</b> il numero passa da “In preparazione” a “Stiamo servendo”. Sparisce quando segni i piatti come <b>Servito</b>, o chiudi il conto.', 'ready'],
            ], ['Dopo <span class="nb">99-99</span> i numeri ricominciano da soli da <span class="nb">00-01</span>, saltando quelli ancora in uso; non ricominciano ogni giorno. Li vuoi più lunghi? <a href="help.php?guide=settings&amp;lang=it">Ecco come</a>.', 'Sullo schermo ci sono solo numeri: mai nomi, telefoni o piatti.', 'Stampa il suo QR code: i clienti seguono gli ordini dal proprio telefono mentre fanno due passi.']],
            'shifts' => ['Turni dello staff', 'La settimana di tutti, che lo staff vede solo quando è pronta.', [
                ['Aggiungi un turno', 'In <b>Turni</b> tocca <b>Nuovo turno</b>: persona, giorni e orari. Gli orari più usati sono a un tocco.', 'new'],
                ['Guarda tutta la settimana', 'Su uno schermo largo hai una riga per persona, su un telefono un elenco per giorno. <b>Mese</b> mostra il mese intero.', 'week'],
                ['Copia, pubblica, stampa', '<b>Copia la settimana</b> la ripete su quelle dopo. Lo staff vede i turni solo dopo <b>Pubblica</b>.', 'copy'],
            ], ['Per un giorno libero c’è <b>Riposo</b>, senza un motivo: le questioni personali e di salute non vanno scritte qui.']],
            'stats' => ['Statistiche', 'Arrivano dai conti che chiudi: non c’è niente da compilare.', [
                ['Scegli i giorni', 'Oggi, gli ultimi 7 giorni, un mese o i giorni che vuoi. Le frecce li confrontano con altrettanti giorni prima.', 'days'],
                ['Cosa si vende, e quando', 'I piatti più e meno venduti, gli incassi per giorno, le ore più piene e quanto restano occupati i tavoli.', 'dishes'],
                ['Per il commercialista', '<b>Scarica</b> prepara un file per un foglio di calcolo: conti, giorni, piatti, oppure tasse per aliquota.', 'files'],
            ], ['Non ci sono numeri sulle singole persone dello staff, per scelta.']],
            'cover' => ['Coperto e quote fisse', 'Quello che ogni tavolo paga oltre ai piatti, e come toglierlo quando non serve.', [
                ['Coperto e servizio', 'In <b>Impostazioni</b> scrivi il coperto a persona e, se lo applichi, il servizio in percentuale. Ogni tavolo che si apre li ha già.', 'set'],
                ['Altre quote fisse', 'Pane, musica dal vivo, terrazza: con <b>Aggiungi una quota</b> dai un nome e un importo, a persona o una volta per tutto il conto. Fino a otto.', 'fees'],
                ['Togline una da un conto', 'Nel <b>Conto</b> di un tavolo tocca la crocetta accanto alla quota: esce solo da questo conto. La freccia che prende il suo posto la rimette.', 'off'],
                ['Cosa vedono i clienti', 'Nella pagina del tavolo leggono com’è fatto il totale, voce per voce. Non possono togliere niente.', 'guest'],
                ['Quando il tavolo lo aprono i clienti', 'Con il QR code nessuno ha ancora detto quanti sono. Te lo ricorda la comanda: tocca <b>Scrivilo</b>, così il coperto è giusto.', 'people'],
            ], ['Queste voci sono scritte nel menu pubblico e valgono solo ai tavoli: un asporto non ne paga nessuna.', 'Un tavolo tiene le quote di quando si è seduto, anche se dopo le cambi.', 'Le tolgono la cassa, i responsabili e i titolari; un cameriere le vede, ma non può cambiarle.', 'Se puoi chiedere il coperto dipende da dove sei: chiedi al commercialista.']],
            'settings' => ['Tasse, valuta, numeri e conto stampato', 'Quello che imposti una volta, e poi trovi su ogni ordine e ogni conto.', [
                ['Tasse', 'Scrivi le tue aliquote e scegli la principale. Ogni categoria o piatto può averne un’altra, e puoi scrivere il prezzo con la tassa o senza.', 'taxes'],
                ['Mance', 'Accendi <b>Segna le mance</b> se vuoi annotarle quando qualcuno paga. Restano fuori dall’incasso.', null],
                ['Valuta', 'È in <b>Impostazioni</b>, alla voce <b>Preferenze</b>. Ci sono tutte quelle in uso nel mondo, ognuna con i suoi decimali. I prezzi non vengono convertiti: sceglila prima di scrivere il menu.', 'currency'],
                ['Numeri degli ordini', 'Sempre in <b>Impostazioni</b>, alla voce <b>Numeri degli ordini</b>, scegli <b>Come sono scritti</b>: a coppie come <span class="nb">00-27</span>, tutti uniti, o più lunghi. Gli ordini già aperti tengono il loro numero.', 'numbers'],
                ['Cosa dice il conto stampato', 'In <b>Conto stampato</b> scrivi ragione sociale e partita IVA, scegli quali contatti stampare e aggiungi altri dati o due parole in fondo. L’anteprima lo mostra come esce dalla stampante.', 'slip'],
            ], ['Le aliquote giuste dipendono da dove sei: chiedi al commercialista.', 'Il coperto e le altre quote fisse hanno <a href="help.php?guide=cover&amp;lang=it">una guida tutta loro</a>.']],
            'account' => ['Il tuo account', 'Tema, lingua, modi di accedere e cosa fare con i tuoi dati.', [
                ['Tema e lingua', 'Tocca le tue iniziali e apri <b>Il mio account</b>. In <b>Tema e lingua</b> scegli come vedi l’app: per gli altri non cambia nulla.', 'look'],
                ['Accedi più in fretta', 'In <b>Modi di accedere</b> collega Google o SavAccount. Il codice via email continua a funzionare.', 'ways'],
                ['I tuoi dati', '<b>Scarica i miei dati</b> ti dà un file con tutto quello che OpenBistro sa di te. <b>Elimina il mio account</b> lo cancella per sempre; i locali in cui lavori restano.', 'data'],
            ], ['Sei l’unico titolare di un locale? Prima elimina il locale, o scegli un altro titolare: l’app ti dice quali.']],
            'connect' => ['Collega il tuo sito o un altro programma', 'Chiavi per leggere e scrivere da fuori, e chiamate che dicono cosa succede.', [
                ['Chiedi di essere abilitato', 'Per ora la funzione si attiva account per account: scrivici e racconta cosa vorresti collegare. Poi il titolare del locale trova <b>API e webhook</b>.', null],
                ['Crea una chiave', 'Tocca <b>Nuova chiave</b>, scrivi a cosa serve e scegli solo quello di cui quel programma ha bisogno. Copiala subito: si vede solo quella volta.', 'key'],
                ['Fatti dire cosa succede', 'Con <b>Nuovo webhook</b> OpenBistro chiama un tuo indirizzo quando una comanda parte, un piatto è pronto o arriva una prenotazione. <b>Provalo</b> manda una chiamata di prova.', 'hook'],
                ['Dai le istruzioni a chi scrive il programma', 'La <a href="developers.php">pagina per sviluppatori</a> elenca tutte le funzioni, con gli esempi.', null],
            ], ['Una chiave per ogni programma: se una va persa elimini solo quella, e le altre continuano a funzionare.', 'Una chiave è come una password: non metterla mai nelle pagine di un sito, dove chiunque può leggerla.']],
        ],
        'faq' => [
            ['Devo ricaricare la pagina per vedere le nuove comande?', 'No. Tavoli, comande, conti, prenotazioni e turni si aggiornano da soli su ogni schermo, in un paio di secondi.'],
            ['Cosa succede se cade la connessione?', 'Quello che hai già mandato è al sicuro. I piatti che stavi scegliendo restano sul tuo schermo e li puoi mandare quando la connessione torna. Senza connessione l’app non può ricevere o mandare comande.'],
            ['Due persone possono lavorare sullo stesso tavolo?', 'Sì. Ognuna vede quello che manda l’altra.'],
            ['Perché i clienti non possono prenotare dal web?', 'Servono due cose: gli <a href="help.php?guide=hours&amp;lang=it">orari di apertura</a>, e <b>Accetta prenotazioni dal web</b> acceso nelle impostazioni delle prenotazioni. Fino ad allora la loro pagina dice che non prendi prenotazioni.'],
            ['Ho mandato un piatto sbagliato. E adesso?', 'Toccalo nella comanda e scegli <b>Annulla il piatto</b>: esce dal conto e la cucina viene avvisata.'],
            ['Come sono numerati gli ordini?', 'Da <span class="nb">00-01</span> a <span class="nb">99-99</span>, poi di nuovo da <span class="nb">00-01</span>, continuando da un giorno all’altro. Tavoli e asporto hanno lo stesso conteggio, e un numero ancora in uso viene saltato: due ordini aperti non hanno mai lo stesso. Nelle <a href="help.php?guide=settings&amp;lang=it">impostazioni</a> puoi scegliere numeri più lunghi, o senza trattino.'],
            ['Posso cambiare la valuta?', 'Sì. Ogni locale ha la sua, in <b>Impostazioni</b>: euro, dollari, sterline, yen e tutte le altre in uso, ognuna con i suoi decimali. Gli importi non vengono convertiti: sceglila prima di scrivere i prezzi.'],
            ['I clienti possono togliersi il coperto da soli?', 'No. Nella pagina del tavolo lo leggono, insieme alle altre quote. Solo la cassa, un responsabile o un titolare può toglierlo da un conto.'],
            ['Un cameriere ha dimenticato il PIN', 'Un titolare o un responsabile apre la persona in <b>Staff</b> e ne scrive uno nuovo.'],
            ['Posso usarlo sul mio telefono e sul tablet del locale?', 'Sì. Sul tuo telefono entri con l’email, sul tablet condiviso toccando il tuo nome.'],
            ['Come lo installo come un’app?', 'Aprilo nel browser e scegli «Aggiungi alla schermata Home» o «Installa app» dal menu del browser.'],
            ['Dove cambio tema e lingua?', 'Su un computer in alto e in fondo alla pagina; su un telefono nella finestra del tuo profilo, toccando le tue iniziali.'],
            ['Posso collegare il mio sito o la mia cassa?', 'Sì, con le chiavi API e i webhook, una volta che sei stato abilitato. Lo spiega la <a href="developers.php">pagina per sviluppatori</a>.'],
        ],
    ],
];

/** The short film of the app: a table opens, the order reaches the kitchen, the bill is split. It has no sound: the words are on the picture and under it. */
function demo_film(string $lang): string
{
    $t = HELP_TEXTS[$lang];
    $v = static fn(string $f): string => $f . '?v=' . (@filemtime(dirname(__DIR__) . '/' . $f) ?: 1);
    return '<figure class="film"><video src="' . $v("assets/video/demo-$lang.mp4") . '" poster="' . $v("assets/video/demo-$lang.webp") . '" width="1920" height="1080" controls muted playsinline preload="none" aria-label="' . $t['demo'] . '" data-again="' . $t['again'] . '"></video><figcaption>' . $t['demo_text'] . '</figcaption></figure>';
}

/**
 * The film of a guide on each device: [address, poster, width, height, seconds, when each step begins]. The tablet has the one of the
 * computer. They are recorded from the real app, and lib/films.php says how long they are; not every guide has one.
 */
function help_film(string $guide, string $lang): array
{
    static $films = null;
    $films ??= require __DIR__ . '/films.php';
    $out = [];
    foreach (HELP_DEVICES as $device => $_) {
        $name = "$guide-$lang" . ($device === 'phone' ? '' : '-d');
        if (!isset($films[$name])) return [];
        $v = static fn(string $f): string => "assets/video/$f?v=" . (@filemtime(dirname(__DIR__) . "/assets/video/$f") ?: 1);
        $out[$device] = [$v("$name.mp4"), $v("$name.webp"), ...($device === 'phone' ? [810, 1440] : [1600, 900]), ...$films[$name]];
    }
    return $out;
}

/** The same, for search engines. */
function demo_data(string $lang): array
{
    return ['@type' => 'VideoObject', 'name' => HELP_TEXTS[$lang]['demo'], 'description' => HELP_TEXTS[$lang]['demo_text'], 'inLanguage' => $lang, 'thumbnailUrl' => SITE_URL . "assets/video/demo-$lang.webp", 'contentUrl' => SITE_URL . "assets/video/demo-$lang.mp4", 'uploadDate' => '2026-12-28T12:00:00+01:00', 'duration' => 'PT11S'];
}

function help_url(string $guide, string $lang): string
{
    $q = http_build_query(array_filter(['guide' => $guide, 'lang' => $lang === 'it' ? 'it' : '']), '', '&amp;');
    return 'help.php' . ($q ? "?$q" : '');
}

/** What the visitor holds, as far as the browser says: the pictures start from there. */
function help_device(): string
{
    $asked = $_GET['device'] ?? '';
    if (is_string($asked) && isset(HELP_DEVICES[$asked])) return $asked;
    $ua = (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
    return preg_match('/iPad|Tablet|Silk|Android(?!.*Mobile)/i', $ua) ? 'tablet' : (preg_match('/Mobi|iPhone/i', $ua) ? 'phone' : 'computer');
}

/** The files of a picture, device by device: [address, width, height]. The phone is always there, and stands in for who has none. */
function help_shots(string $name, string $lang): array
{
    $out = [];
    foreach (HELP_DEVICES as $device => [, $end]) {
        $file = "assets/help/$name-$lang$end.webp";
        $size = @getimagesize(dirname(__DIR__) . '/' . $file);
        $out[$device] = $size ? [$file . '?v=' . filemtime(dirname(__DIR__) . '/' . $file), $size[0], $size[1]] : ($out['phone'] ?? null);
    }
    return array_filter($out);
}

/** What search engines are told: the questions, or the steps of a guide. */
function help_data(string $guide, string $lang): array
{
    $t = HELP_TEXTS[$lang];
    $plain = static fn(string $s): string => strip_tags(str_replace(' {amount}', '', $s));
    if ($guide === '') return ['@context' => 'https://schema.org', '@type' => 'FAQPage', 'inLanguage' => $lang, 'mainEntity' => array_map(fn($q) => ['@type' => 'Question', 'name' => $q[0], 'acceptedAnswer' => ['@type' => 'Answer', 'text' => $plain($q[1])]], $t['faq'])];
    [$title, $about, $steps] = $t['guides'][$guide];
    $url = SITE_URL . html_entity_decode(help_url($guide, $lang));
    $film = help_film($guide, $lang)['computer'] ?? null;
    $video = $film ? ['video' => ['@type' => 'VideoObject', 'name' => $title, 'description' => $about, 'inLanguage' => $lang, 'thumbnailUrl' => SITE_URL . "assets/video/$guide-$lang-d.webp", 'contentUrl' => SITE_URL . "assets/video/$guide-$lang-d.mp4", 'uploadDate' => '2026-12-29T12:00:00+01:00', 'duration' => 'PT' . round($film[4]) . 'S']] : [];
    return ['@context' => 'https://schema.org', '@type' => 'HowTo', 'name' => $title, 'description' => $about, 'inLanguage' => $lang] + $video + ['step' => array_map(fn($i) => ['@type' => 'HowToStep', 'position' => $i + 1, 'name' => $steps[$i][0], 'text' => $plain($steps[$i][1]), 'url' => "$url#step-" . ($i + 1)]
        + ($steps[$i][2] ? ['image' => SITE_URL . "assets/help/$guide-{$steps[$i][2]}-$lang.webp"] : []), array_keys($steps))];
}
