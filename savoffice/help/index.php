<?php
// /savoffice/help/ — the guides of SavOffice: the page of the suite with ?page=help (savoffice/help.php)
$_GET['page'] = 'help';
unset($_GET['app'], $_GET['topic']);
require dirname(__DIR__) . '/index.php';
