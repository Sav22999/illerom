<?php
/**
 * What the admin area of Illerom knows of each project with accounts, beyond data/projects.php. Every project keeps its
 * accounts in <prefix>users (id, email, status 'active'|'disabled', email_verified_at, created_at, last_login_at,
 * google_sub…) and its sessions in <prefix>auth_tokens (user_id, last_seen_at, expires_at): the admin area reads those
 * and works on them directly. Everything else (content, economy, deleting an account with what it owns) stays in the
 * panel of the project, which the admin area opens.
 *
 *   prefix   default prefix of the tables ($table_prefix in its credentials.php wins)
 *   user     the column with the public name of an account
 *   admin    who is an administrator there: ['role', minimum] or ['emails'] ($admin_emails of its credentials.php)
 *   roles    optional: names of the roles, from the number up
 *   log      its log of what administrators did: ['admin_log'] (admin_id, user_id, action, detail, created_at) or
 *            ['audit'] (user_id is who did it, target_type, target_id…)
 *   panel    its admin panel ('' = none) and its sections: [hash, it, en]
 */

declare(strict_types=1);

$game = fn(string $slug): array => [
    'prefix' => (json_decode((string)@file_get_contents(ROOT . "/$slug/kit.json"), true)['prefix'] ?? '') ?: "{$slug}_",
    'user' => 'username', 'admin' => ['emails'], 'log' => ['admin_log'],
    'panel' => "/$slug/admin.php", 'sections' => [['', 'Panoramica, giocatori, registro', 'Overview, players, log']],
];

$games = [];
foreach (['chess', 'sudoku', 'prism-mine', 'connect-four', 'letterhop', 'jigsaw', 'sea-battle', 'faceguess'] as $s) $games[$s] = $game($s);

return $games + [
    'thinkhop' => [
        'prefix' => 'th_', 'user' => 'username', 'admin' => ['role', 9], 'roles' => [9 => ['Admin', 'Admin']], 'log' => ['admin_log'],
        'panel' => '/thinkhop/admin.html', 'sections' => [['#/overview', 'Panoramica', 'Overview'], ['#/players', 'Giocatori', 'Players'],
            ['#/questions', 'Domande', 'Questions'], ['#/games', 'Partite', 'Games'], ['#/reports', 'Segnalazioni', 'Reports'], ['#/avatars', 'Avatar', 'Avatars']],
    ],
    'foodtrack' => [
        'prefix' => 'ft_', 'user' => 'name', 'admin' => ['role', 9], 'roles' => [5 => ['Editor', 'Editor'], 9 => ['Admin', 'Admin'], 10 => ['Master', 'Master']], 'log' => ['admin_log'],
        'panel' => '/foodtrack/admin.html', 'sections' => [['#/overview', 'Panoramica', 'Overview'], ['#/users', 'Utenti', 'Users'],
            ['#/households', 'Case', 'Households'], ['#/catalog', 'Catalogo', 'Catalogue'], ['#/recipes', 'Ricette', 'Recipes']],
    ],
    'forkville' => [
        'prefix' => 'fv_', 'user' => 'username', 'admin' => ['role', 9], 'roles' => [9 => ['Admin', 'Admin']], 'log' => ['admin_log'],
        'panel' => '/forkville/admin.html', 'sections' => [['#/overview', 'Panoramica', 'Overview'], ['#/players', 'Giocatori', 'Players'],
            ['#/catalog', 'Catalogo', 'Catalogue'], ['#/log', 'Registro', 'Log']],
    ],
    'fucina' => [
        'prefix' => 'fc_', 'user' => 'username', 'admin' => ['role', 5], 'roles' => [5 => ['Admin', 'Admin'], 10 => ['Master', 'Master']], 'log' => ['admin_log'],
        'panel' => '/fucina/admin.html', 'sections' => [['#/overview', 'Panoramica', 'Overview'], ['#/users', 'Utenti', 'Users'],
            ['#/courses', 'Corsi', 'Courses'], ['#/games', 'Giochi', 'Games'], ['#/avatars', 'Avatar', 'Avatars'], ['#/certificates', 'Certificati', 'Certificates']],
    ],
    'giftwise' => [
        'prefix' => 'gw_', 'user' => 'username', 'admin' => ['role', 9], 'roles' => [9 => ['Admin', 'Admin'], 10 => ['Master', 'Master']], 'log' => ['admin_log'],
        'panel' => '/giftwise/admin.html', 'sections' => [['#/overview', 'Panoramica', 'Overview'], ['#/users', 'Utenti', 'Users']],
    ],
    'mycurriculum' => [
        'prefix' => 'mc_', 'user' => 'name', 'admin' => [], 'log' => [],
        'panel' => '', 'sections' => [],
    ],
    'savawards' => [
        'prefix' => 'aw_', 'user' => 'name', 'admin' => ['role', 5], 'roles' => [3 => ['Moderatore', 'Moderator'], 5 => ['Admin', 'Admin'], 10 => ['Master', 'Master']], 'log' => ['audit'],
        'panel' => '/savawards/', 'sections' => [['#/staff', 'Coda', 'Queue'], ['#/staff/products', 'Prodotti', 'Products'], ['#/staff/users', 'Utenti', 'Users'],
            ['#/staff/awards', 'Premi', 'Awards'], ['#/staff/certificates', 'Certificati', 'Certificates'], ['#/staff/audit', 'Registro', 'Audit']],
    ],
    'openbistro' => [
        'prefix' => 'ob_', 'user' => 'name', 'admin' => ['role', 10], 'roles' => [10 => ['Master', 'Master']], 'log' => ['admin_log'],
        'panel' => '/openbistro/app/', 'sections' => [['#/admin/requests', 'Richieste', 'Requests'], ['#/admin/users', 'Account', 'Accounts'], ['#/admin/venues', 'Locali', 'Venues'], ['#/admin/rules', 'Regole', 'Rules']],
    ],
    'shhanta' => [
        'prefix' => 'shh_', 'user' => 'name', 'admin' => ['role', 10], 'roles' => [10 => ['Master', 'Master']], 'log' => ['admin_log'],
        'panel' => '/shhanta/', 'sections' => [['#/admin', 'Panoramica', 'Overview'], ['#/admin/users', 'Utenti', 'Users'], ['#/admin/groups', 'Gruppi', 'Groups']],
    ],
];
