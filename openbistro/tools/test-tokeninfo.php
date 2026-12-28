<?php
/** Stands in for the tokeninfo endpoint of Google in tools/test-api.php: the token is its own answer. Blocked on the site, as all of tools/. */
if (PHP_SAPI !== 'cli-server') exit;
header('Content-Type: application/json');
echo base64_decode(strtr(explode('.', (string)($_GET['id_token'] ?? ''))[1] ?? '', '-_', '+/'));
