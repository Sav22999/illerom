<?php
/**
 * MyCurriculum — downloads the translation models (Mozilla's Firefox Translations models, MPL-2.0) into models/,
 * which the editor uses to translate in the browser (assets/translate.js). Run it once before uploading the site:
 *
 *   php tools/fetch-models.php            all the CV languages that have models (it fr de es pt nl pl, to and from English)
 *   php tools/fetch-models.php it fr      only some languages
 *
 * About 22 MB per model, two per language (to and from English): ~310 MB for all seven. Files already there with the
 * right checksum are kept. Writes models/registry.json, the list the editor reads (without it there is no
 * "Translate" button). models/ is not in git: upload it with the rest of the folder.
 */

declare(strict_types=1);

const SOURCE = 'https://storage.googleapis.com/bergamot-models-sandbox/0.3.3';
const AVAILABLE = ['it', 'fr', 'de', 'es', 'pt', 'nl', 'pl']; // the CV languages Mozilla has models for (not ro, sv)

if (PHP_SAPI !== 'cli') exit("Run it from the command line.\n");
$want = array_slice($argv, 1) ?: AVAILABLE;
foreach ($want as $l) if (!in_array($l, AVAILABLE, true)) exit("No models for '$l'. Available: " . implode(' ', AVAILABLE) . "\n");

$dir = dirname(__DIR__) . '/models';
if (!is_dir($dir) && !mkdir($dir, 0755, true)) exit("Cannot create $dir\n");

function get(string $url): string
{
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_CONNECTTIMEOUT => 20, CURLOPT_TIMEOUT => 900]);
    $body = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    if (PHP_VERSION_ID < 80000) curl_close($ch);
    if ($body === false || $code !== 200) throw new RuntimeException("$url: HTTP $code");
    return (string)$body;
}

$all = json_decode(get(SOURCE . '/registry.json'), true);
if (!is_array($all)) exit("Bad registry\n");

$registry = [];
foreach ($want as $l) {
    foreach (["en$l", "{$l}en"] as $pair) {
        if (!isset($all[$pair])) {
            echo "  $pair: not in the registry, skipped\n";
            continue;
        }
        @mkdir("$dir/$pair", 0755);
        foreach ($all[$pair] as $part => $file) {
            if (!is_array($file) || empty($file['name'])) continue;
            $name = basename((string)$file['name']);
            $path = "$dir/$pair/$name";
            $sha = (string)($file['expectedSha256Hash'] ?? '');
            if (is_file($path) && hash_file('sha256', $path) === $sha) {
                echo "  $pair/$name: already there\n";
            } else {
                echo "  $pair/$name: downloading " . round(($file['size'] ?? 0) / 1e6, 1) . " MB… ";
                $data = get(SOURCE . "/$pair/$name");
                if ($sha !== '' && hash('sha256', $data) !== $sha) throw new RuntimeException("$pair/$name: wrong checksum");
                file_put_contents($path, $data);
                echo "ok\n";
            }
            // the editor fetches the files relative to the app's address
            $registry[$pair][$part] = ['name' => "models/$pair/$name", 'size' => (int)($file['size'] ?? filesize($path)), 'expectedSha256Hash' => $sha];
        }
    }
}
ksort($registry);
file_put_contents("$dir/registry.json", json_encode($registry, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n");
file_put_contents("$dir/README.md", "Translation models from Mozilla (Firefox Translations, https://github.com/mozilla/firefox-translations-models),\n"
    . "MPL-2.0. Downloaded by tools/fetch-models.php from " . SOURCE . ". Not in git: upload this folder with the site.\n");
echo "Done: " . count($registry) . " models in $dir\n";
