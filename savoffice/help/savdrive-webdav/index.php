<?php
require_once dirname(__DIR__, 3) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else
// /savoffice/help/savdrive-webdav/ — SavDrive as a drive of the computer (WebDAV), step by step (savoffice/help.php)
$_GET['page'] = 'help';
$_GET['topic'] = 'savdrive-webdav';
unset($_GET['app']);
require dirname(__DIR__, 2) . '/index.php';
