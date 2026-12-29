<?php
/**
 * The old address of DiscHop: every page goes to the same one in /dischop/, with who was signed in still signed in
 * (the cookie of the session is only for this folder, and is moved to the new one).
 */
declare(strict_types=1);

const COOKIE = 'connectfour_auth';
$to = '/dischop/' . preg_replace('#^/connect-four/+(index\.php(?=$|\?))?#', '', (string)($_SERVER['REQUEST_URI'] ?? ''));
$token = $_COOKIE[COOKIE] ?? '';
if (is_string($token) && preg_match('/^[0-9a-f]{64}$/', $token)) {
    $o = ['secure' => true, 'httponly' => true, 'samesite' => 'Lax'];
    setcookie(COOKIE, $token, $o + ['expires' => time() + 60 * 60 * 24 * 60, 'path' => '/dischop/']);
    setcookie(COOKIE, '', $o + ['expires' => 1, 'path' => '/connect-four/']);
}
header('Cache-Control: no-cache');
header('Location: ' . $to, true, 301);
