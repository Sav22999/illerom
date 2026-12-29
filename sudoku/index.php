<?php
$description = 'Sudoku – the classic number puzzle, free in the browser. Four difficulty levels, pencil notes, tips that explain the next move, cell check. No sign-up.';
$v = '2.5.0.0';
require dirname(__DIR__) . '/gamekit/boot.php';
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <meta name="robots" content="index, follow">
    <title>Sudoku – Saverio Morelli</title>
    <meta name="description" content="<?= htmlspecialchars($description) ?>">
    <meta name="author" content="Saverio Morelli">
    <link rel="canonical" href="https://www.illerom.eu/sudoku/">
    <meta property="og:type" content="website">
    <meta property="og:title" content="Sudoku – Saverio Morelli">
    <meta property="og:description" content="<?= htmlspecialchars($description) ?>">
    <meta property="og:url" content="https://www.illerom.eu/sudoku/">
    <meta property="og:image" content="https://www.illerom.eu/sudoku/og-image.png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="Sudoku – classic number puzzle by Saverio Morelli">
    <meta property="og:site_name" content="Saverio Morelli">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="Sudoku – Saverio Morelli">
    <meta name="twitter:description" content="<?= htmlspecialchars($description) ?>">
    <meta name="twitter:image" content="https://www.illerom.eu/sudoku/og-image.png">
    <script type="application/ld+json">
        {
            "@context": "https://schema.org",
            "@type": ["VideoGame", "WebApplication"],
            "name": "Sudoku",
            "url": "https://www.illerom.eu/sudoku/",
            "description": <?= json_encode($description, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?>,
        "applicationCategory": "GameApplication",
        "genre": "Puzzle game",
        "operatingSystem": "Any (web browser)",
        "playMode": "SinglePlayer",
        "inLanguage": ["en", "it", "es", "fr", "de", "pt", "zh", "ru", "ar"],
        "isAccessibleForFree": true,
        "image": "https://www.illerom.eu/sudoku/og-image.png",
        "author": { "@type": "Person", "name": "Saverio Morelli", "url": "https://www.saveriomorelli.com/" },
        "offers": { "@type": "Offer", "price": "0", "priceCurrency": "EUR" }
    }
    </script>
    <meta name="theme-color" content="#F4F7FC" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#0B1120" media="(prefers-color-scheme: dark)">
    <meta name="color-scheme" content="light dark">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-title" content="Sudoku">
    <link rel="icon" href="favicon.ico" sizes="48x48">
    <link rel="icon" href="icons/favicon.svg" type="image/svg+xml">
    <link rel="icon" href="icons/favicon-32.png" sizes="32x32" type="image/png">
    <link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
    <link rel="manifest" href="manifest.webmanifest">
    <link rel="alternate" type="text/markdown" href="llms.txt" title="Sudoku for language models">
    <script src="../assets/installed.js?v=1"></script>
    <link rel="preload" href="fonts/nunito-latin.woff2" as="font" type="font/woff2" crossorigin>
    <?php gamekit_head(); ?>
    <link rel="stylesheet" href="../assets/brand/credit.css?v=1">
    <link rel="stylesheet" href="style.css?v=<?= $v ?>">
    <script>try {
            var t = JSON.parse(localStorage.getItem('sudoku.theme'));
            if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t)
        } catch (e) {
        }</script>
</head>
<body>
<div id="app">
    <noscript><p style="padding:24px">Sudoku needs JavaScript.</p></noscript>
</div>
<div id="toast" class="toast" role="status" aria-live="polite"></div>
<script src="i18n.js?v=<?= $v ?>" defer></script>
<?php gamekit_scripts(__DIR__); ?>
<script src="releases.js?v=<?= $v ?>" defer></script>
<script src="engine.js?v=<?= $v ?>" defer></script>
<script src="learn.js?v=<?= $v ?>" defer></script>
<script src="game.js?v=<?= $v ?>" defer></script>
<script src="../assets/getapp.js?v=4" data-app="Sudoku" data-play="com.saverio.sudoku" data-accent="#1D4ED8" defer></script>
<script src="../assets/games.js?v=4" data-current="sudoku" data-home=".home" defer></script>
</body>
</html>
