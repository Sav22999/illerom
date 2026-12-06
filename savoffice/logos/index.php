<?php
// /savoffice/logos/ — the name and logos of SavOffice and of its apps: the page of the suite with ?page=logos (savoffice/logos.php)
$_GET['page'] = 'logos';
unset($_GET['app']);
require dirname(__DIR__) . '/index.php';
