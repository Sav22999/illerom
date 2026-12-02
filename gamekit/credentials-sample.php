<?php
/**
 * GameKit — template of <game>/credentials.php (git-ignored, blocked from the browser): copy it into the folder of a
 * game (chess/, sudoku/, …) and fill it in. Every game has its own file, so its own accounts.
 *
 * The accounts of all the games live in one database (on illerom.eu the second one, the same server and user as the
 * others), each game with its own prefix, so each game has its own accounts. The rooms of the online games stay where
 * they are (api/db.php): this file is only for the accounts.
 */

$localhost_db = "";
$username_db = "";
$password_db = "";
$database_name = "";

// Leave empty for the prefix of the game (kit.json): chess_, sudoku_, pm_, lh_, sb_, c4_, fg_, jg_
$table_prefix = "";

// Sign in with Google (optional): OAuth client ID of type "Web application", with https://www.illerom.eu among the
// authorised JavaScript origins (the same one as ThinkHop, FoodTrack and Giftwise works)
$google_client_id = "";

// Sign in with SavAccount (optional): a confidential service of its own for each game, created on savaccount.eu,
// "Manage services", with
//   redirect address  https://www.illerom.eu/<game>/api/?r=auth.sav.callback
//   data              name and email required
$savaccount_client_id = "";
$savaccount_client_secret = "";

// Optional: the SMTP server that sends the links (confirm the address, new password). Leave null to use the site's
// contact-form settings (/.mail-config.php in the site root). With neither, no email is sent: the address is not
// checked and a forgotten password cannot be reset.
// false switches email off even when the site has its settings (a local copy for tests).
$mail_config = null;
// $mail_config = [
//     'smtp_host' => 'smtp.example.com', 'smtp_port' => 465, 'smtp_encryption' => 'ssl',
//     'smtp_user' => 'noreply@example.com', 'smtp_password' => '...',
//     'from_email' => 'noreply@example.com', 'from_name' => 'Sudoku',
// ];

// The administrators of the game: these accounts, once their address is confirmed (by the link of the email, or by
// signing in with Google or SavAccount), open the admin area at https://www.illerom.eu/<game>/admin.php
$admin_emails = ['admin@example.com'];

$debug = false;
