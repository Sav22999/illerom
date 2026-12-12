<?php
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else
// /savoffice/help/ — the guides of SavOffice: the page of the suite with ?page=help (savoffice/help.php)
$_GET['page'] = 'help';
unset($_GET['app'], $_GET['topic']);
require dirname(__DIR__) . '/index.php';
