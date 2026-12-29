<?php
/**
 * GameKit — what the page of a game needs: gamekit_tags(__DIR__, $v) prints the stylesheet, the settings
 * (window.GAMEKIT: kit.json of the game, the shop and the rules of rules.php) and the scripts.
 * Nothing secret is in kit.json; the table prefix and the name of the environment variable are left out anyway.
 */

declare(strict_types=1);

require_once __DIR__ . '/rules.php';

const GK_VERSION = '1.3.0';

function gamekit_config(string $dir): array
{
    $kit = json_decode((string)@file_get_contents($dir . '/kit.json'), true) ?: [];
    unset($kit['prefix'], $kit['env'], $kit['rooms'], $kit['was']);
    return $kit + ['par' => [], 'tips' => [], 'daily' => true, 'lessons' => 0] + [
            'shop' => json_decode((string)file_get_contents(__DIR__ . '/shop.json'), true) ?: [],
            'rules' => ['levels' => GK_LEVELS, 'levelTiers' => GK_LEVEL_TIERS, 'coins' => GK_COINS, 'xp' => GK_XP, 'ranks' => GK_RANKS, 'modePct' => GK_MODE_PCT, 'dailyTiers' => GK_DAILY_TIERS, 'lesson' => GK_LESSON_REWARD],
        ];
}

/** In <head>: the stylesheets. */
function gamekit_head(): void
{
    $v = GK_VERSION;
    echo "<link rel=\"stylesheet\" href=\"../identity/identity.css?v=3\">\n    <link rel=\"stylesheet\" href=\"../gamekit/kit.css?v=$v\">\n    <link rel=\"stylesheet\" href=\"../gamekit/app.css?v=$v\">\n";
}

/** Before the scripts of the game: the settings and the scripts of the kit. */
function gamekit_scripts(string $dir): void
{
    $v = GK_VERSION;
    $json = json_encode(gamekit_config($dir), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
    echo "<script>window.GAMEKIT = $json;</script>\n";
    $files = ['../identity/identity.js?v=4', "../gamekit/kit-i18n.js?v=$v", "../gamekit/badges.js?v=$v", "../gamekit/kit.js?v=$v", "../gamekit/app.js?v=$v"]; // app.js: the home of the installed games
    if (!empty(gamekit_config($dir)['chat'])) $files[] = "../gamekit/safety.js?v=$v"; // who plays can write to someone: reports and blocks
    foreach ($files as $src) echo "<script src=\"$src\" defer></script>\n";
}
