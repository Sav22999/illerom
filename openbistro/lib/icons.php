<?php
/** The icons of assets/icons.js, drawn in the pages made here: they need no script to be seen. */

declare(strict_types=1);

function icon_svg(string $name): string
{
    static $icons = null;
    if ($icons === null) {
        preg_match_all("/^  '([a-z0-9-]+)': '(.+)',$/m", (string)file_get_contents(dirname(__DIR__) . '/assets/icons.js'), $m);
        $icons = array_combine($m[1], $m[2]);
    }
    return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . ($icons[$name] ?? '') . '</svg>';
}
