<?php
/**
 * What the status page and /api/status/ check, by project.
 *   app      database of an app with its credentials.php: [table prefix, what it keeps it, en]; its emails are checked too.
 *            An app that uses the database of another one adds [credentials of that folder, key of its version in meta,
 *            name of the constant of that version in its lib/bootstrap.php]
 *   game     database of the online games: [a table, it, en]
 *   web      more addresses of the project, besides its own page
 * Projects that are not here only have their page checked.
 */
return [
    'thinkhop' => ['app' => ['th_', 'Account e classifiche', 'Accounts and rankings']],
    'foodtrack' => ['app' => ['ft_', 'Account e dispensa', 'Accounts and pantry']],
    'mycurriculum' => ['app' => ['mc_', 'Account e CV', 'Accounts and CVs']],
    'forkville' => ['app' => ['fv_', 'Account e ristoranti', 'Accounts and restaurants']],
    'fucina' => ['app' => ['fc_', 'Account e progressi', 'Accounts and progress']],
    'giftwise' => ['app' => ['gw_', 'Account e liste', 'Accounts and lists']],
    'openbistro' => is_file(dirname(__DIR__) . '/openbistro/credentials.php') ? ['app' => ['ob_', 'Account e locali', 'Accounts and venues']] : [], // in preparation: only its page until it has a database
    'shhanta' => ['app' => ['shh_', 'Account e gruppi', 'Accounts and groups']],
    'chess' => ['game' => ['chess_rooms', 'Partite online', 'Online matches']],
    'connect-four' => ['game' => ['c4_rooms', 'Partite online', 'Online matches']],
    'faceguess' => ['game' => ['fg_rooms', 'Partite online', 'Online matches']],
    'sea-battle' => ['game' => ['sb_rooms', 'Partite online', 'Online matches']],
    'prism-mine' => ['game' => ['pm_rooms', 'Duelli online', 'Online duels']],
];
