<?php
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else
// /savoffice/logos/ — the name and logos of SavOffice and of its apps: the page of the suite with ?page=logos (savoffice/logos.php)
$_GET['page'] = 'logos';
unset($_GET['app']);
require dirname(__DIR__) . '/index.php';
