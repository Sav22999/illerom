<?php
/** OpenBistro — the tables. Created by the API at its first request, and updated when SCHEMA_VERSION grows. */

declare(strict_types=1);

/** Columns that came after the first version of a table: added where they are missing. Amounts are in the smallest unit of the currency (cents). */
const LATER_COLUMNS = [
    'venues' => [
        'pin_for' => "VARCHAR(10) CHARACTER SET ascii NOT NULL DEFAULT 'managers' COMMENT 'who must have a PIN on the shared devices: nobody, managers (and owners) or everybody'",
        'slug' => "VARCHAR(60) NULL COMMENT 'the address of the public menu'",
        'about' => "VARCHAR(400) NOT NULL DEFAULT ''",
        'menu_public' => 'TINYINT UNSIGNED NOT NULL DEFAULT 0',
        'menu_index' => "TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'search engines may show the public menu'",
        'lang' => "CHAR(2) NOT NULL DEFAULT 'en' COMMENT 'the language the menu is written in'",
        'lang2' => "CHAR(2) NOT NULL DEFAULT '' COMMENT 'the second language of the menu, if any'",
        'soldout_hide' => "TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'what is proposed for a dish that runs out: 0 in grey, 1 hidden'",
        'hours' => "TEXT NULL COMMENT 'opening hours, JSON: seven lists of [from, to], Monday first'",
        'special' => "TEXT NULL COMMENT 'special openings and closings, JSON: [{from, to, hours, note}], with no hours it is closed'",
        'cover' => 'INT UNSIGNED NOT NULL DEFAULT 0',
        'fees' => "TEXT NULL COMMENT 'fixed charges beside the cover, JSON (lib/charges.php)'",
        'slip' => "TEXT NULL COMMENT 'what the printed bill says about the venue, JSON (slip_of in lib/bill.php)'",
        'tips' => "TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'the till also writes down the tips'",
        'tax_id' => "INT UNSIGNED NULL COMMENT 'the rate of what has none of its own, and of the cover charge'",
        'service' => "DECIMAL(4,1) UNSIGNED NOT NULL DEFAULT 0 COMMENT 'percent'",
        'rev' => "BIGINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'grows at every change of the daily work: the screens ask for it to know whether to read again'",
        'table_orders' => "TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'orders from the QR code of the table: 0 off, 1 the staff confirms them, 2 straight to the kitchen'",
        'colors' => "VARCHAR(200) CHARACTER SET ascii NOT NULL DEFAULT '' COMMENT 'the colours of the states of the tables that the venue has changed, JSON'",
        'look' => "VARCHAR(80) CHARACTER SET ascii NOT NULL DEFAULT '' COMMENT 'how chairs and tables are drawn, JSON; only what is not the usual one'",
        'book_on' => 'TINYINT UNSIGNED NOT NULL DEFAULT 0',
        'book_confirm' => "TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT '1: the staff confirms each booking'",
        'book_people' => 'TINYINT UNSIGNED NOT NULL DEFAULT 8',
        'book_seats' => "SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'people who can be booked at the same time (0: no limit)'",
        'book_minutes' => 'SMALLINT UNSIGNED NOT NULL DEFAULT 120',
        'book_days' => 'SMALLINT UNSIGNED NOT NULL DEFAULT 30',
        'book_hold' => "SMALLINT UNSIGNED NOT NULL DEFAULT 30 COMMENT 'minutes before a booking from which its table is no longer free (0: always free)'",
        'last_number' => "INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'the number of the last order'",
        'number_shape' => "VARCHAR(8) CHARACTER SET ascii NOT NULL DEFAULT '2-2' COMMENT 'how the numbers of the orders are written: one of NUMBER_SHAPES (lib/orders.php)'",
        'screen_code' => "VARCHAR(12) CHARACTER SET ascii NULL COMMENT 'the address of the public screen of the orders, once it has been turned on'",
        'screen_on' => 'TINYINT UNSIGNED NOT NULL DEFAULT 0',
        'screen_tables' => "TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'the screen also shows the orders of the tables'",
    ],
    'members' => ['job' => "VARCHAR(40) NOT NULL DEFAULT '' COMMENT 'what they do in their area: a code of JOBS (lib/venues.php), or a few words'",
        'figure_id' => "INT UNSIGNED NULL COMMENT 'one of the figures of the venue: it gives the name, the role is always the one of the figure'"],
    'devices' => ['keep_open' => "TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'a screen that stays on (kitchen, bar): it does not lock by itself'"],
    'tables' => ['shared' => "TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'a long table where strangers sit side by side: each party has its seats, its order and its bill'"],
    'categories' => ['tax_id' => "INT UNSIGNED NULL COMMENT 'NULL: the one of the venue'", 'times' => "TEXT NULL COMMENT 'when its dishes can be ordered, JSON; NULL: always'"],
    'items' => ['tax_id' => "INT UNSIGNED NULL COMMENT 'NULL: the one of the category'", 'ingredients' => "TEXT NULL COMMENT 'what can be left out, JSON'", 'times' => "TEXT NULL COMMENT 'when it can be ordered, JSON; []: always; NULL: as its category'"],
    'order_lines' => ['full_price' => "INT UNSIGNED NULL COMMENT 'the price before a discount on this dish; price is what is paid'", 'cut' => "VARCHAR(8) CHARACTER SET ascii NOT NULL DEFAULT '' COMMENT 'percent, amount or gift'", 'cut_reason' => "VARCHAR(120) NOT NULL DEFAULT ''", 'tax_name' => "VARCHAR(40) NOT NULL DEFAULT ''", 'tax_rate' => "DECIMAL(5,2) UNSIGNED NULL COMMENT 'percent, included in the price, when it was ordered'",
        'left_out' => "TEXT NULL COMMENT 'ingredients that are not wanted, JSON'", 'changed_at' => "DATETIME NULL COMMENT 'changed after the kitchen had seen it, until it is ready'"],
    'payments' => ['tip' => "INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'given on top: never part of the bill nor of the takings'"],
    'orders' => ['seats' => "VARCHAR(200) CHARACTER SET ascii NOT NULL DEFAULT '' COMMENT 'at a shared table: the numbers of the seats, in order (3,4,5)'",
        'joined' => "VARCHAR(160) CHARACTER SET ascii NOT NULL DEFAULT '' COMMENT 'other tables put together with this one, while the order is open'",
        'chairs' => "VARCHAR(255) CHARACTER SET ascii NOT NULL DEFAULT '' COMMENT 'chairs lent by other tables (table:how many)'",
        'tax_name' => "VARCHAR(40) NOT NULL DEFAULT ''", 'tax_rate' => "DECIMAL(5,2) UNSIGNED NULL COMMENT 'of the cover and of the fixed charges'",
        'fees' => "TEXT NULL COMMENT 'the fixed charges of the venue when it was opened, JSON'", 'waived' => "VARCHAR(80) CHARACTER SET ascii NOT NULL DEFAULT '' COMMENT 'charges taken off this bill: cover, service, f1, f2'",
        'code' => "VARCHAR(9) CHARACTER SET ascii NOT NULL DEFAULT '' COMMENT 'the number as it was written when the order was opened; empty: 00-01'",
        'ref' => "VARCHAR(64) CHARACTER SET ascii NULL COMMENT 'the number of the order in the program that sent it'"],
    'outbox' => ['from_name' => "VARCHAR(110) NOT NULL DEFAULT ''", 'reply_to' => "VARCHAR(190) NOT NULL DEFAULT ''", 'file_name' => "VARCHAR(80) NOT NULL DEFAULT ''", 'file' => "MEDIUMBLOB NULL COMMENT 'a bill as a PDF'"],
    'users' => ['can_api' => "TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'may create API keys (an administrator turns it on)'", 'google_sub' => 'VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL',
        'max_venues' => "SMALLINT UNSIGNED NULL COMMENT 'how many venues this account may own, 0 for no limit; NULL: as everybody (max_venues in meta)'"],
];

/** The tables of the daily work: the menu, the rooms, the orders, the bill, the bookings and the doors for other programs. */
function work_tables(string $p, string $e): array
{
    $venue = fn(string $n) => "CONSTRAINT `{$p}fk_{$n}_venue` FOREIGN KEY (`venue_id`) REFERENCES `{$p}venues` (`id`) ON DELETE CASCADE";
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}categories` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `venue_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(80) NOT NULL,
            `description` VARCHAR(300) NOT NULL DEFAULT '',
            `name2` VARCHAR(80) NOT NULL DEFAULT '' COMMENT 'in the second language of the menu',
            `description2` VARCHAR(300) NOT NULL DEFAULT '',
            `station` ENUM('kitchen','bar','none') NOT NULL DEFAULT 'kitchen' COMMENT 'who prepares its dishes',
            `course` TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'the course its dishes go out with, unless the order says otherwise',
            `public` TINYINT UNSIGNED NOT NULL DEFAULT 1,
            `sort` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            KEY `ix_venue` (`venue_id`, `sort`), {$venue('category')}
        ) $e",

        "CREATE TABLE IF NOT EXISTS `{$p}items` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `venue_id` INT UNSIGNED NOT NULL,
            `category_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(100) NOT NULL,
            `description` VARCHAR(500) NOT NULL DEFAULT '',
            `name2` VARCHAR(100) NOT NULL DEFAULT '',
            `description2` VARCHAR(500) NOT NULL DEFAULT '',
            `price` INT UNSIGNED NOT NULL DEFAULT 0,
            `image` VARCHAR(80) NULL COMMENT 'a file of storage/<venue>/',
            `allergens` VARCHAR(160) NOT NULL DEFAULT '' COMMENT 'codes of ALLERGENS (lib/menu.php)',
            `allergens_ok` TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'the venue has checked them: with an empty list it means none',
            `tags` VARCHAR(120) NOT NULL DEFAULT '',
            `options` TEXT NULL COMMENT 'variants and additions, JSON',
            `public` TINYINT UNSIGNED NOT NULL DEFAULT 1,
            `active` TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT '0: put aside, neither on the menu nor to order',
            `soldout_until` DATETIME NULL,
            `soldout_hide` TINYINT UNSIGNED NOT NULL DEFAULT 0,
            `sort` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            KEY `ix_venue` (`venue_id`), KEY `ix_category` (`category_id`, `sort`), {$venue('item')},
            CONSTRAINT `{$p}fk_item_category` FOREIGN KEY (`category_id`) REFERENCES `{$p}categories` (`id`) ON DELETE CASCADE
        ) $e",

        // the plan of the rooms: sizes and places in squares of the floor
        "CREATE TABLE IF NOT EXISTS `{$p}rooms` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `venue_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(60) NOT NULL,
            `w` TINYINT UNSIGNED NOT NULL DEFAULT 24,
            `h` TINYINT UNSIGNED NOT NULL DEFAULT 16,
            `sort` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            KEY `ix_venue` (`venue_id`, `sort`), {$venue('room')}
        ) $e",

        "CREATE TABLE IF NOT EXISTS `{$p}tables` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `venue_id` INT UNSIGNED NOT NULL,
            `room_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(20) NOT NULL,
            `places` TINYINT UNSIGNED NOT NULL DEFAULT 4 COMMENT 'people it is laid for',
            `chairs` TINYINT UNSIGNED NOT NULL DEFAULT 4 COMMENT 'chairs around it, drawn on the plan',
            `shape` ENUM('square','round','rect','oval','counter') NOT NULL DEFAULT 'square',
            `x` TINYINT UNSIGNED NOT NULL, `y` TINYINT UNSIGNED NOT NULL,
            `w` TINYINT UNSIGNED NOT NULL, `h` TINYINT UNSIGNED NOT NULL,
            `angle` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            `token` CHAR(20) CHARACTER SET ascii NOT NULL COMMENT 'the address in its QR code',
            UNIQUE KEY `uq_token` (`token`), KEY `ix_venue` (`venue_id`), KEY `ix_room` (`room_id`), {$venue('table')},
            CONSTRAINT `{$p}fk_table_room` FOREIGN KEY (`room_id`) REFERENCES `{$p}rooms` (`id`) ON DELETE CASCADE
        ) $e",

        // an order is a table (or a takeaway) from when people sit down to when they have paid. Names and prices are copied into it:
        // changing the menu, a table or the staff never changes what was ordered
        "CREATE TABLE IF NOT EXISTS `{$p}orders` (
            `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `venue_id` INT UNSIGNED NOT NULL,
            `number` INT UNSIGNED NOT NULL COMMENT 'from 1 to the last one of the shape, then 1 again',
            `kind` ENUM('table','takeaway') NOT NULL DEFAULT 'table',
            `table_id` INT UNSIGNED NULL,
            `table_name` VARCHAR(80) NOT NULL DEFAULT '',
            `name` VARCHAR(60) NOT NULL DEFAULT '',
            `phone` VARCHAR(40) NOT NULL DEFAULT '',
            `due_at` DATETIME NULL COMMENT 'when a takeaway is collected',
            `people` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            `note` VARCHAR(300) NOT NULL DEFAULT '',
            `status` ENUM('open','closed','cancelled') NOT NULL DEFAULT 'open',
            `cover` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'for each person',
            `service` DECIMAL(4,1) UNSIGNED NOT NULL DEFAULT 0 COMMENT 'percent',
            `discount_kind` ENUM('','percent','amount') NOT NULL DEFAULT '',
            `discount` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'percent, or an amount',
            `discount_reason` VARCHAR(120) NOT NULL DEFAULT '',
            `calls` ENUM('','waiter','bill') NOT NULL DEFAULT '' COMMENT 'the table is asking for something',
            `total` INT UNSIGNED NULL COMMENT 'when it is closed',
            `opened_by` VARCHAR(60) NOT NULL DEFAULT '', `opened_at` DATETIME NOT NULL,
            `closed_by` VARCHAR(60) NOT NULL DEFAULT '', `closed_at` DATETIME NULL,
            KEY `ix_open` (`venue_id`, `status`, `opened_at`), KEY `ix_closed` (`venue_id`, `closed_at`), KEY `ix_table` (`table_id`, `status`), {$venue('order')},
            CONSTRAINT `{$p}fk_order_table` FOREIGN KEY (`table_id`) REFERENCES `{$p}tables` (`id`) ON DELETE SET NULL
        ) $e",

        "CREATE TABLE IF NOT EXISTS `{$p}order_lines` (
            `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `order_id` BIGINT UNSIGNED NOT NULL,
            `venue_id` INT UNSIGNED NOT NULL,
            `item_id` INT UNSIGNED NULL,
            `name` VARCHAR(100) NOT NULL,
            `category` VARCHAR(80) NOT NULL DEFAULT '',
            `price` INT UNSIGNED NOT NULL COMMENT 'of one, additions included, when it was ordered',
            `options` TEXT NULL COMMENT 'what was chosen, JSON',
            `note` VARCHAR(200) NOT NULL DEFAULT '',
            `qty` SMALLINT UNSIGNED NOT NULL,
            `paid` SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'how many were paid by themselves',
            `person` TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '0: for everybody',
            `course` TINYINT UNSIGNED NOT NULL DEFAULT 1,
            `station` ENUM('kitchen','bar','none') NOT NULL DEFAULT 'kitchen',
            `status` ENUM('asked','held','sent','ready','served','cancelled') NOT NULL COMMENT 'asked: from the table, the staff has to say yes; held: waits for its course',
            `batch` CHAR(12) CHARACTER SET ascii NOT NULL COMMENT 'what was sent together',
            `by_name` VARCHAR(60) NOT NULL DEFAULT '',
            `reason` VARCHAR(120) NOT NULL DEFAULT '',
            `created_at` DATETIME NOT NULL, `sent_at` DATETIME NULL, `ready_at` DATETIME NULL, `served_at` DATETIME NULL, `cancelled_at` DATETIME NULL,
            KEY `ix_order` (`order_id`), KEY `ix_work` (`venue_id`, `status`, `sent_at`), KEY `ix_batch` (`batch`), {$venue('line')},
            CONSTRAINT `{$p}fk_line_order` FOREIGN KEY (`order_id`) REFERENCES `{$p}orders` (`id`) ON DELETE CASCADE,
            CONSTRAINT `{$p}fk_line_item` FOREIGN KEY (`item_id`) REFERENCES `{$p}items` (`id`) ON DELETE SET NULL
        ) $e",

        "CREATE TABLE IF NOT EXISTS `{$p}payments` (
            `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `order_id` BIGINT UNSIGNED NOT NULL,
            `venue_id` INT UNSIGNED NOT NULL,
            `amount` INT UNSIGNED NOT NULL,
            `method` ENUM('cash','card','voucher','other') NOT NULL,
            `kind` ENUM('full','share','person','dishes','amount') NOT NULL,
            `detail` TEXT NULL COMMENT 'which person, which dishes: JSON',
            `by_name` VARCHAR(60) NOT NULL DEFAULT '', `created_at` DATETIME NOT NULL,
            `voided_by` VARCHAR(60) NOT NULL DEFAULT '', `voided_at` DATETIME NULL,
            KEY `ix_order` (`order_id`), KEY `ix_day` (`venue_id`, `created_at`), {$venue('payment')},
            CONSTRAINT `{$p}fk_payment_order` FOREIGN KEY (`order_id`) REFERENCES `{$p}orders` (`id`) ON DELETE CASCADE
        ) $e",

        "CREATE TABLE IF NOT EXISTS `{$p}bookings` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `venue_id` INT UNSIGNED NOT NULL,
            `at` DATETIME NOT NULL, `minutes` SMALLINT UNSIGNED NOT NULL,
            `people` SMALLINT UNSIGNED NOT NULL,
            `name` VARCHAR(60) NOT NULL, `phone` VARCHAR(40) NOT NULL DEFAULT '', `email` VARCHAR(190) NOT NULL DEFAULT '',
            `note` VARCHAR(300) NOT NULL DEFAULT '',
            `lang` CHAR(2) NOT NULL DEFAULT 'en',
            `table_id` INT UNSIGNED NULL,
            `order_id` BIGINT UNSIGNED NULL,
            `status` ENUM('asked','confirmed','arrived','noshow','cancelled') NOT NULL,
            `source` ENUM('staff','web','api') NOT NULL,
            `token_hash` CHAR(64) CHARACTER SET ascii NULL COMMENT 'of the link with which the customer sees and cancels it',
            `by_name` VARCHAR(60) NOT NULL DEFAULT '', `created_at` DATETIME NOT NULL,
            KEY `ix_day` (`venue_id`, `at`), UNIQUE KEY `uq_token` (`token_hash`), {$venue('booking')},
            CONSTRAINT `{$p}fk_booking_table` FOREIGN KEY (`table_id`) REFERENCES `{$p}tables` (`id`) ON DELETE SET NULL,
            CONSTRAINT `{$p}fk_booking_order` FOREIGN KEY (`order_id`) REFERENCES `{$p}orders` (`id`) ON DELETE SET NULL
        ) $e",

        "CREATE TABLE IF NOT EXISTS `{$p}taxes` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `venue_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(40) NOT NULL, `rate` DECIMAL(5,2) UNSIGNED NOT NULL COMMENT 'percent',
            `sort` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            {$venue('tax')}
        ) $e",

        // the doors for other programs. A key works while who made it is an owner of the venue and may make keys
        "CREATE TABLE IF NOT EXISTS `{$p}api_keys` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `venue_id` INT UNSIGNED NOT NULL, `user_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(60) NOT NULL,
            `hint` CHAR(6) CHARACTER SET ascii NOT NULL COMMENT 'the first letters, to recognise it',
            `key_hash` CHAR(64) CHARACTER SET ascii NOT NULL,
            `scopes` VARCHAR(200) NOT NULL,
            `created_at` DATETIME NOT NULL, `last_used_at` DATETIME NULL,
            `minute_at` DATETIME NULL, `minute_n` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            UNIQUE KEY `uq_key` (`key_hash`), {$venue('key')},
            CONSTRAINT `{$p}fk_key_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",

        "CREATE TABLE IF NOT EXISTS `{$p}webhooks` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `venue_id` INT UNSIGNED NOT NULL, `user_id` INT UNSIGNED NOT NULL,
            `url` VARCHAR(400) NOT NULL,
            `events` VARCHAR(300) NOT NULL,
            `secret` CHAR(40) CHARACTER SET ascii NOT NULL,
            `active` TINYINT UNSIGNED NOT NULL DEFAULT 1,
            `fails` SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'in a row',
            `last_status` SMALLINT NULL COMMENT 'the answer of the last delivery; 0: no answer',
            `last_at` DATETIME NULL, `created_at` DATETIME NOT NULL,
            {$venue('hook')},
            CONSTRAINT `{$p}fk_hook_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",

        "CREATE TABLE IF NOT EXISTS `{$p}webhook_queue` (
            `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `webhook_id` INT UNSIGNED NOT NULL,
            `event` VARCHAR(30) NOT NULL, `body` MEDIUMTEXT NOT NULL,
            `tries` TINYINT UNSIGNED NOT NULL DEFAULT 0,
            `next_at` DATETIME NOT NULL, `created_at` DATETIME NOT NULL,
            KEY `ix_next` (`next_at`),
            CONSTRAINT `{$p}fk_queue_hook` FOREIGN KEY (`webhook_id`) REFERENCES `{$p}webhooks` (`id`) ON DELETE CASCADE
        ) $e",

        // hours are of the clock of the venue; an end that comes before the start is of the next day
        "CREATE TABLE IF NOT EXISTS `{$p}shifts` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `venue_id` INT UNSIGNED NOT NULL, `member_id` INT UNSIGNED NOT NULL,
            `day` DATE NOT NULL,
            `kind` ENUM('work','off') NOT NULL DEFAULT 'work',
            `starts` CHAR(5) NOT NULL DEFAULT '', `ends` CHAR(5) NOT NULL DEFAULT '',
            `pause` SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'minutes, not counted',
            `role` ENUM('owner','manager','waiter','kitchen','bar','cashier') NOT NULL,
            `note` VARCHAR(120) NOT NULL DEFAULT '',
            `published` TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'the staff sees it',
            KEY `ix_day` (`venue_id`, `day`), KEY `ix_member` (`member_id`, `day`), {$venue('shift')},
            CONSTRAINT `{$p}fk_shift_member` FOREIGN KEY (`member_id`) REFERENCES `{$p}members` (`id`) ON DELETE CASCADE
        ) $e",
    ];
}

function install_schema(PDO $pdo, string $p, int $from): void
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    $tables = [
        "CREATE TABLE IF NOT EXISTS `{$p}meta` (`k` VARCHAR(40) NOT NULL PRIMARY KEY, `v` VARCHAR(190) NOT NULL) $e",

        // sav_sub and sav_picture are added by ../identity/identity.php
        "CREATE TABLE IF NOT EXISTS `{$p}users` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `name` VARCHAR(60) NULL COMMENT 'NULL until the person writes it',
            `email` VARCHAR(190) NOT NULL,
            `password_hash` VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'always empty: there are no passwords (identity.php reads it)',
            `email_verified_at` DATETIME NULL,
            `terms_at` DATETIME NULL,
            `role` TINYINT UNSIGNED NOT NULL DEFAULT 1,
            `can_create` TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'may open a venue: 0 as the rule for everybody says (open_rule in meta), 1 yes, 2 never',
            `status` ENUM('active','disabled') NOT NULL DEFAULT 'active',
            `ui_lang` CHAR(2) NOT NULL DEFAULT 'en',
            `created_at` DATETIME NOT NULL,
            `last_login_at` DATETIME NULL,
            UNIQUE KEY `uq_email` (`email`)
        ) $e",

        "CREATE TABLE IF NOT EXISTS `{$p}auth_tokens` (
            `token_hash` CHAR(64) NOT NULL PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `csrf_token` CHAR(48) NOT NULL,
            `created_at` DATETIME NOT NULL,
            `last_seen_at` DATETIME NOT NULL,
            `expires_at` DATETIME NOT NULL,
            KEY `ix_user` (`user_id`), KEY `ix_expires` (`expires_at`),
            CONSTRAINT `{$p}fk_token_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",

        // the codes sent by email: each one belongs to the browser that asked for it (token_hash is of its cookie)
        "CREATE TABLE IF NOT EXISTS `{$p}codes` (
            `token_hash` CHAR(64) NOT NULL PRIMARY KEY,
            `email` VARCHAR(190) NOT NULL,
            `code_hash` CHAR(64) NOT NULL,
            `tries` TINYINT UNSIGNED NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            `expires_at` DATETIME NOT NULL,
            KEY `ix_expires` (`expires_at`)
        ) $e",

        "CREATE TABLE IF NOT EXISTS `{$p}attempts` (
            `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `kind` VARCHAR(20) NOT NULL,
            `ip` VARCHAR(45) NOT NULL COMMENT 'the IP address, the start of the hash of an email, or who the try was on',
            `created_at` DATETIME NOT NULL,
            KEY `ix_kind` (`kind`, `ip`, `created_at`), KEY `ix_time` (`created_at`)
        ) $e",

        // a venue is an instance of its own: everything it has points here and goes away with it
        "CREATE TABLE IF NOT EXISTS `{$p}venues` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `name` VARCHAR(80) NOT NULL,
            `kind` VARCHAR(20) NOT NULL,
            `status` ENUM('active','suspended') NOT NULL DEFAULT 'active',
            `address` VARCHAR(160) NOT NULL DEFAULT '',
            `city` VARCHAR(80) NOT NULL DEFAULT '',
            `phone` VARCHAR(40) NOT NULL DEFAULT '',
            `email` VARCHAR(190) NOT NULL DEFAULT '',
            `website` VARCHAR(190) NOT NULL DEFAULT '',
            `currency` CHAR(3) NOT NULL DEFAULT 'EUR',
            `timezone` VARCHAR(64) NOT NULL DEFAULT 'Europe/Rome',
            `lock_minutes` TINYINT UNSIGNED NOT NULL DEFAULT 5 COMMENT 'a shared device asks for the PIN again after this long without being used',
            `created_at` DATETIME NOT NULL,
            KEY `ix_created` (`created_at`)
        ) $e",

        // the figures a venue makes for itself (a sommelier, a rider…): a name, an icon and a colour over a role, which says what they may do
        "CREATE TABLE IF NOT EXISTS `{$p}figures` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `venue_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(40) NOT NULL,
            `description` VARCHAR(160) NOT NULL DEFAULT '',
            `icon` VARCHAR(40) NOT NULL COMMENT 'one of FIGURE_ICONS (lib/venues.php)',
            `color` CHAR(7) NOT NULL,
            `role` ENUM('manager','waiter','kitchen','bar','cashier') NOT NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_venue` (`venue_id`),
            CONSTRAINT `{$p}fk_figure_venue` FOREIGN KEY (`venue_id`) REFERENCES `{$p}venues` (`id`) ON DELETE CASCADE
        ) $e",

        // the people of a venue: with an account (user_id), with a PIN for the shared devices, or both
        "CREATE TABLE IF NOT EXISTS `{$p}members` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `venue_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NULL,
            `name` VARCHAR(60) NOT NULL,
            `role` ENUM('owner','manager','waiter','kitchen','bar','cashier') NOT NULL,
            `pin_hash` VARCHAR(255) NULL,
            `active` TINYINT UNSIGNED NOT NULL DEFAULT 1,
            `invite_hash` CHAR(64) NULL COMMENT 'SHA-256 of the token of the invitation link',
            `invite_email` VARCHAR(190) NULL,
            `invite_expires` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_user` (`venue_id`, `user_id`), UNIQUE KEY `uq_invite` (`invite_hash`), KEY `ix_user` (`user_id`),
            CONSTRAINT `{$p}fk_member_venue` FOREIGN KEY (`venue_id`) REFERENCES `{$p}venues` (`id`) ON DELETE CASCADE,
            CONSTRAINT `{$p}fk_member_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE SET NULL
        ) $e",

        // the shared devices (a tablet at the till, one in the kitchen): member_id is who unlocked it with the PIN
        "CREATE TABLE IF NOT EXISTS `{$p}devices` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `venue_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(60) NOT NULL,
            `pair_hash` CHAR(64) NULL COMMENT 'SHA-256 of the code that connects it; NULL once it is connected',
            `pair_expires` DATETIME NULL,
            `token_hash` CHAR(64) NULL,
            `csrf_token` CHAR(48) NULL,
            `member_id` INT UNSIGNED NULL,
            `used_at` DATETIME NULL COMMENT 'last request of who unlocked it',
            `created_at` DATETIME NOT NULL,
            `last_seen_at` DATETIME NULL,
            UNIQUE KEY `uq_pair` (`pair_hash`), UNIQUE KEY `uq_token` (`token_hash`), KEY `ix_venue` (`venue_id`),
            CONSTRAINT `{$p}fk_device_venue` FOREIGN KEY (`venue_id`) REFERENCES `{$p}venues` (`id`) ON DELETE CASCADE,
            CONSTRAINT `{$p}fk_device_member` FOREIGN KEY (`member_id`) REFERENCES `{$p}members` (`id`) ON DELETE SET NULL
        ) $e",

        // who asks to open a venue while OpenBistro is by invitation: one request per account
        "CREATE TABLE IF NOT EXISTS `{$p}requests` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `venue_name` VARCHAR(80) NOT NULL,
            `kind` VARCHAR(20) NOT NULL,
            `city` VARCHAR(80) NOT NULL DEFAULT '',
            `message` VARCHAR(600) NOT NULL DEFAULT '',
            `status` ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
            `created_at` DATETIME NOT NULL,
            `decided_at` DATETIME NULL,
            UNIQUE KEY `uq_user` (`user_id`), KEY `ix_status` (`status`, `created_at`),
            CONSTRAINT `{$p}fk_request_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",

        // emails waiting to leave: a row is deleted as soon as its email has been sent
        "CREATE TABLE IF NOT EXISTS `{$p}outbox` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `to_email` VARCHAR(190) NOT NULL,
            `to_name` VARCHAR(80) NOT NULL DEFAULT '',
            `subject` VARCHAR(250) NOT NULL,
            `html` MEDIUMTEXT NOT NULL,
            `text` TEXT NOT NULL,
            `tries` TINYINT UNSIGNED NOT NULL DEFAULT 0,
            `next_at` DATETIME NOT NULL,
            `expires_at` DATETIME NOT NULL,
            KEY `ix_next` (`next_at`)
        ) $e",
    ];
    foreach ([...$tables, ...work_tables($p, $e)] as $sql) $pdo->exec($sql);
    foreach (LATER_COLUMNS as $table => $columns) {
        $have = $pdo->query("SHOW COLUMNS FROM `{$p}{$table}`")->fetchAll(PDO::FETCH_COLUMN);
        foreach ($columns as $name => $def) if (!in_array($name, $have, true)) $pdo->exec("ALTER TABLE `{$p}{$table}` ADD COLUMN `$name` $def");
    }
    if ($from === 1) $pdo->exec("ALTER TABLE `{$p}members` MODIFY `role` ENUM('owner','manager','waiter','kitchen','bar','cashier') NOT NULL");
    if ($from > 0 && $from < 5) $pdo->exec("ALTER TABLE `{$p}orders` MODIFY `table_name` VARCHAR(80) NOT NULL DEFAULT ''");
    $keys = $pdo->query("SHOW INDEX FROM `{$p}venues` WHERE Key_name = 'uq_slug'")->fetchAll();
    if (!$keys) $pdo->exec("ALTER TABLE `{$p}venues` ADD UNIQUE KEY `uq_slug` (`slug`)");
    // until then the numbers began again every day: the count goes on from the last one of today
    if ($from > 0 && $from < 12) $pdo->exec("UPDATE `{$p}venues` v SET last_number = LEAST(9999, COALESCE((SELECT MAX(o.number) FROM `{$p}orders` o WHERE o.venue_id = v.id AND o.opened_at > UTC_TIMESTAMP() - INTERVAL 1 DAY), 0)) WHERE last_number = 0");
    if ($from > 0 && $from < 14) $pdo->exec("ALTER TABLE `{$p}venues` MODIFY `last_number` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'the number of the last order'"); // it stopped at 65535
    $keys = $pdo->query("SHOW INDEX FROM `{$p}venues` WHERE Key_name = 'uq_screen'")->fetchAll();
    if (!$keys) $pdo->exec("ALTER TABLE `{$p}venues` ADD UNIQUE KEY `uq_screen` (`screen_code`)");
    $keys = $pdo->query("SHOW INDEX FROM `{$p}orders` WHERE Key_name = 'uq_ref'")->fetchAll();
    if (!$keys) $pdo->exec("ALTER TABLE `{$p}orders` ADD UNIQUE KEY `uq_ref` (`venue_id`, `ref`)");
    $keys = $pdo->query("SHOW INDEX FROM `{$p}users` WHERE Key_name = 'uq_google'")->fetchAll();
    if (!$keys) $pdo->exec("ALTER TABLE `{$p}users` ADD UNIQUE KEY `uq_google` (`google_sub`)");
    $pdo->prepare("INSERT INTO `{$p}meta` (k, v) VALUES ('schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)SCHEMA_VERSION]);
}
