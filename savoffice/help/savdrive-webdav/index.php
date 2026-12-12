<?php
require_once dirname(__DIR__, 3) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else
// The guide to SavDrive in Finder used to be here: it is now an article of the guide of SavDrive
header('Location: /savoffice/help/savdrive/webdav/' . (isset($_GET['lang']) && in_array($_GET['lang'], ['it', 'en'], true) ? '?lang=' . $_GET['lang'] : ''), true, 301);
