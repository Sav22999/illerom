<?php
// LetterHop has no rooms: its API is only the accounts and the progress (../../gamekit/server.php)
require dirname(__DIR__, 2) . '/gamekit/server.php';
gamekit_run(dirname(__DIR__));
