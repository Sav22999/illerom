<?php
/**
 * GameKit — the rules shared by the server (server.php, which decides what a game is worth) and the app (boot.php
 * hands these numbers to kit.js, which shows the reward at once): levels, difficulties, ranks, experience and coins.
 */

declare(strict_types=1);

const GK_LANGS = ['en', 'it', 'es', 'fr', 'de', 'pt', 'zh', 'ru', 'ar'];
const GK_LEVELS = 300;
/** The last level of each of the seven difficulties. */
const GK_LEVEL_TIERS = [40, 85, 130, 180, 230, 270, 300];
const GK_COINS = [8, 12, 18, 26, 36, 48, 64];
const GK_XP = [10, 16, 24, 34, 46, 60, 80];
/** Experience needed for each rank of the player. */
const GK_RANKS = [0, 150, 500, 1200, 2500, 5000, 9000, 15000, 25000, 40000];
/** Percent of the full reward by mode. */
const GK_MODE_PCT = ['level' => 100, 'daily' => 150, 'training' => 50, 'online' => 100];
const GK_MODES = ['level', 'daily', 'survival', 'training', 'online', 'learn'];
/** The difficulty of the daily challenge by day of the week (Monday first). */
const GK_DAILY_TIERS = [1, 2, 2, 3, 3, 4, 4];
const GK_LESSON_REWARD = [20, 10];

function gk_level_tier(int $level): int
{
    foreach (GK_LEVEL_TIERS as $i => $last) if ($level <= $last) return $i;
    return 6;
}

function gk_rank(int $xp): int
{
    $r = 0;
    foreach (GK_RANKS as $i => $need) if ($xp >= $need) $r = $i;
    return $r;
}

/** 1 to 3 stars for a game won: one is lost for a tip, one for more than two mistakes, one for going over the time. */
function gk_stars(int $tier, int $seconds, int $hints, int $mistakes): int
{
    $par = (int)(((array)($GLOBALS['gamekit']['par'] ?? []))[$tier] ?? 0);
    $s = 3;
    if ($hints > 0) $s--;
    if ($mistakes > 2) $s--;
    if ($par > 0 && $seconds > $par) $s--;
    return max(1, $s);
}

/** [xp, coins] of one game. $pct: the percent of the mode. */
function gk_reward(int $tier, string $outcome, int $stars, int $pct): array
{
    $tier = max(0, min(6, $tier));
    if ($outcome === 'win') return [intdiv(GK_XP[$tier] * $pct * (70 + 10 * $stars) + 5000, 10000), intdiv(GK_COINS[$tier] * $pct * (40 + 20 * $stars) + 5000, 10000)];
    if ($outcome === 'draw') return [intdiv(GK_XP[$tier] * $pct * 50 + 5000, 10000), intdiv(GK_COINS[$tier] * $pct * 30 + 5000, 10000)];
    return [intdiv(GK_XP[$tier] * $pct * 20 + 5000, 10000), 0];
}

/** Survival: every round passed is worth 60% of a game of its difficulty, which grows every two rounds. */
function gk_survival_reward(int $rounds): array
{
    $xp = $coins = 0;
    for ($i = 0; $i < $rounds; $i++) {
        $tier = min(6, intdiv($i, 2));
        $xp += intdiv(GK_XP[$tier] * 60 + 50, 100);
        $coins += intdiv(GK_COINS[$tier] * 60 + 50, 100);
    }
    return [$xp, $coins];
}

function gk_daily_tier(string $day): int
{
    return GK_DAILY_TIERS[((int)gmdate('N', strtotime($day . ' UTC'))) - 1];
}
