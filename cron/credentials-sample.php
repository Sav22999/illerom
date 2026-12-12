<?php
/*
 * Copy this file to credentials.php and set your own keys. credentials.php is excluded from git: never commit it.
 * Generate each key with:  php -r 'echo bin2hex(random_bytes(32));'
 */
return [
    'cron_key' => 'REPLACE_WITH_A_LONG_RANDOM_KEY',

    // Backups (backup.php, run by savoffice-checks.php): the password that encrypts them, at least 16 characters.
    // Keep a copy of it somewhere else (a password manager): without it the backups cannot be opened, by anyone.
    'backup_password' => '',
    // 'backup_dir' => '/home/site/backups', // default cron/backups/ (blocked from the browser); better outside the site
    // 'backup_keep' => 7,                   // backups of each kind kept (databases, files)
    // 'backup_files' => true,               // false: only the databases
    // 'backup_hour' => 3,                   // from this hour (Europe/Rome) the backup of the day starts
    // 'backup_seconds' => 200,              // work per call at most (the hosting stops longer requests)

    // Maintenance (maintenance.php and ../include/maintenance-gate.php): who opens any page with ?maintenance=KEY
    // sees the site as usual while it is under maintenance (a cookie, until ?maintenance=off)
    'maintenance_key' => '',
];
