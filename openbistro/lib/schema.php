<?php
/** OpenBistro — the tables. Created by the API at its first request, and updated when SCHEMA_VERSION grows. */

declare(strict_types=1);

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
            `can_create` TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'may open a venue (an administrator turns it on)',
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

        // the people of a venue: with an account (user_id), with a PIN for the shared devices, or both
        "CREATE TABLE IF NOT EXISTS `{$p}members` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `venue_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NULL,
            `name` VARCHAR(60) NOT NULL,
            `role` ENUM('owner','manager','waiter','kitchen','cashier') NOT NULL,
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
    foreach ($tables as $sql) $pdo->exec($sql);
    $pdo->prepare("INSERT INTO `{$p}meta` (k, v) VALUES ('schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)SCHEMA_VERSION]);
}
