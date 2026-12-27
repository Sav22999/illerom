<?php
/** OpenBistro — the version of the app, and what changed in each one: ../changelog.json, the newest first. Everything that shows a version reads it from there. */

declare(strict_types=1);

function changelog(): array
{
    static $all = null;
    return $all ??= json_decode((string)file_get_contents(dirname(__DIR__) . '/changelog.json'), true) ?: [];
}

function app_version(): string
{
    return changelog()[0]['v'] ?? '0';
}
