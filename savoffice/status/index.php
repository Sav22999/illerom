<?php
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else
// /savoffice/status/ — the service status of SavOffice: the page of the suite with ?page=status (savoffice/status.php)
$_GET['page'] = 'status';
unset($_GET['app']);
require dirname(__DIR__) . '/index.php';
