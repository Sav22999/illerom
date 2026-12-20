<?php
/*
 * Copy this file to credentials.php (excluded from git: never commit it) and set your own values.
 *   admins   who may enter the admin area of Illerom (/admin/): a code is sent to the address at every sign-in
 *   secret   signs the sessions; at least 32 characters:  php -r 'echo bin2hex(random_bytes(32));'
 *            Changing it signs everybody out.
 * The admin area sends the codes with the SMTP settings of the site (/.mail-config.php).
 */
return [
    'admins' => ['someone@example.com'],
    'secret' => 'REPLACE_WITH_A_LONG_RANDOM_KEY',
];
