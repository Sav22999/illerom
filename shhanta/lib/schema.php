<?php
/** Shhanta — the tables. Created by the API at its first request, and updated when SCHEMA_VERSION grows. */

declare(strict_types=1);

function install_schema(PDO $pdo, string $p, int $from): void
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    $tables = [
        "CREATE TABLE IF NOT EXISTS `{$p}meta` (`k` VARCHAR(40) NOT NULL PRIMARY KEY, `v` VARCHAR(190) NOT NULL) $e",

        // sav_sub and sav_picture are added by ../identity/identity.php
        "CREATE TABLE IF NOT EXISTS `{$p}users` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `name` VARCHAR(30) NULL COMMENT 'username; NULL until it is chosen',
            `email` VARCHAR(190) NOT NULL,
            `password_hash` VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'always empty: there are no passwords (identity.php reads it)',
            `email_verified_at` DATETIME NULL,
            `terms_at` DATETIME NULL,
            `role` TINYINT UNSIGNED NOT NULL DEFAULT 1,
            `status` ENUM('active','disabled') NOT NULL DEFAULT 'active',
            `ui_lang` CHAR(2) NOT NULL DEFAULT 'it',
            `created_at` DATETIME NOT NULL,
            `last_login_at` DATETIME NULL,
            UNIQUE KEY `uq_email` (`email`), UNIQUE KEY `uq_name` (`name`)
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
            `ip` VARCHAR(45) NOT NULL COMMENT 'the IP address, or the start of the hash of an email',
            `created_at` DATETIME NOT NULL,
            KEY `ix_kind` (`kind`, `ip`, `created_at`), KEY `ix_time` (`created_at`)
        ) $e",

        // drawn_at is set by the draw, and back to NULL if the organiser cancels it
        "CREATE TABLE IF NOT EXISTS `{$p}groups` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `owner_id` INT UNSIGNED NULL COMMENT 'NULL: the account of the creator was deleted after the draw',
            `name` VARCHAR(60) NOT NULL,
            `code` CHAR(10) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            `budget_cents` INT UNSIGNED NULL COMMENT 'per person, in euro cents',
            `closes_at` DATETIME NULL COMMENT 'last moment to join; NULL: no limit',
            `created_at` DATETIME NOT NULL,
            `drawn_at` DATETIME NULL,
            UNIQUE KEY `uq_code` (`code`), KEY `ix_owner` (`owner_id`),
            CONSTRAINT `{$p}fk_group_owner` FOREIGN KEY (`owner_id`) REFERENCES `{$p}users` (`id`) ON DELETE SET NULL
        ) $e",

        "CREATE TABLE IF NOT EXISTS `{$p}members` (
            `group_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `gives_to` INT UNSIGNED NULL COMMENT 'the secret: shown only to user_id',
            `joined_at` DATETIME NOT NULL,
            PRIMARY KEY (`group_id`, `user_id`), KEY `ix_user` (`user_id`),
            CONSTRAINT `{$p}fk_member_group` FOREIGN KEY (`group_id`) REFERENCES `{$p}groups` (`id`) ON DELETE CASCADE,
            CONSTRAINT `{$p}fk_member_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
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
