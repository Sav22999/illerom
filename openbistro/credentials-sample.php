<?php
/**
 * OpenBistro — copy as credentials.php (git-ignored, blocked from the browser) and fill it in.
 * The tables are created by the API at its first request (prefix below). The local tests read another file through the
 * OPENBISTRO_CREDENTIALS environment variable.
 */

// MySQL 5.7+ / MariaDB 10.3+
$localhost_db = 'localhost';
$username_db = '';
$password_db = '';
$database_name = '';
$table_prefix = 'ob_';

// Who becomes master administrator (every venue, every account) when they sign in
$master_emails = [''];

// Sign in with Google (optional; empty = button hidden): the OAuth client ID of a web application, with
// https://www.illerom.eu among its authorised JavaScript origins (the projects of Illerom share the same one)
$google_client_id = '';

// Sign in with SavAccount (optional; empty = button hidden): a confidential service created on savaccount.eu, "Manage
// services", with
//   redirect address  https://www.illerom.eu/openbistro/api/?r=auth.sav.callback
//   data              name and email required, picture optional
$savaccount_client_id = '';
$savaccount_client_secret = '';

// SMTP for the codes and the notices. null = the settings of the site (/.mail-config.php); false = no email at all. Same
// keys as there: smtp_host, smtp_port, smtp_encryption (ssl|tls), smtp_user, smtp_password, from_email, from_name, reply_to.
$mail_config = null;

// true: with no SMTP, the emails are written to the PHP error log (local tests only)
$debug = false;
