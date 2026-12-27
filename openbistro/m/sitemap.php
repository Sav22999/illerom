<?php
/** OpenBistro — the menus that search engines may show, as a sitemap (robots.txt names it). */

declare(strict_types=1);

require dirname(__DIR__) . '/lib/public.php';

header('Content-Type: application/xml; charset=utf-8');
echo '<?xml version="1.0" encoding="UTF-8"?>', "\n", '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', "\n";
if (credentials()) foreach (q('SELECT slug FROM ' . t('venues') . " WHERE slug IS NOT NULL AND menu_public = 1 AND menu_index = 1 AND status = 'active' ORDER BY id LIMIT 50000") as $v) echo '  <url><loc>', e(public_url($v)), "</loc></url>\n";
echo "</urlset>\n";
