<?php
/*
 * Copy this file to credentials.php (excluded from git: never commit it) and set your own values.
 *   admins   who may enter the admin area of Illerom (/admin/): a code is sent to the address at every sign-in
 *   secret   signs the sessions; at least 32 characters:  php -r 'echo bin2hex(random_bytes(32));'
 *            Changing it signs everybody out.
 *   savaccount_client_id, savaccount_client_secret   optional (empty = no button): signing in with SavAccount, a
 *            confidential service created on savaccount.eu, "Manage services", with
 *              redirect address  https://www.illerom.eu/admin/api.php?r=sav.callback
 *              data              email required
 *            The address SavAccount confirms must be in 'admins', as for the codes.
 * The admin area sends the codes with the SMTP settings of the site (/.mail-config.php).
 */
return [
    'admins' => ['someone@example.com'],
    'secret' => 'REPLACE_WITH_A_LONG_RANDOM_KEY',
    'savaccount_client_id' => '',
    'savaccount_client_secret' => '',
];
