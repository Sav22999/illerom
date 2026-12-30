<?php
/**
 * MyCurriculum — entry point.
 *   ./              the app (sign-in and CV editor, assets/app.js)
 *   ./?user=NAME    the public web page of a CV (lib/public-page.php)
 */

declare(strict_types=1);

if (isset($_GET['user'])) {
    require __DIR__ . '/lib/public-page.php';
    exit;
}

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
?><!doctype html>
<html lang="en" class="sav-theme-auto">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>MyCurriculum — your CV in every language</title>
    <meta name="description"
          content="Create your CV in minutes, in as many languages as you need: choose a template, download each version as a PDF and share it as a web page. Import your existing CV from a PDF.">
    <meta name="theme-color" content="#3D52D5">
    <link rel="icon" href="favicon.ico" sizes="48x48">
    <link rel="icon" href="icons/favicon.svg" type="image/svg+xml">
    <link rel="icon" href="icons/favicon-32.png" sizes="32x32" type="image/png">
    <link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
    <link rel="manifest" href="manifest.webmanifest">
    <link rel="alternate" type="text/markdown" href="llms.txt" title="MyCurriculum for language models">
    <meta property="og:title" content="MyCurriculum">
    <meta property="og:description"
          content="Your CV in every language you speak: templates, PDF download and a public web page.">
    <meta property="og:image" content="https://www.illerom.eu/mycurriculum/icons/og-image.png">
    <meta property="og:type" content="website">
    <!-- SavComponents (Soft style, the default): the controls of the app; app.css gives them the colours of MyCurriculum -->
    <script src="../assets/installed.js?v=1"></script>
    <link rel="stylesheet" href="../assets/sav/sav.css?v=1.3.23">
    <link rel="stylesheet" href="../identity/identity.css?v=3">
    <link rel="stylesheet" href="../assets/brand/credit.css?v=1">
    <link rel="stylesheet" href="assets/app.css?v=10">
    <link rel="stylesheet" href="assets/cv.css?v=3">
    <link rel="stylesheet" href="assets/installed.css?v=1">
    <link rel="canonical" href="https://www.illerom.eu/mycurriculum/">
    <meta property="og:site_name" content="Illerom">
    <meta property="og:url" content="https://www.illerom.eu/mycurriculum/">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="MyCurriculum">
    <meta property="og:locale" content="en_US">
    <meta name="twitter:card" content="summary_large_image">
    <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebApplication","name":"MyCurriculum","url":"https://www.illerom.eu/mycurriculum/","description":"One CV, in every language you need. Write your CV once and keep a version for each language. Each one downloads as a PDF with selectable text, or goes online as a web page that shows only what you choose.","image":"https://www.illerom.eu/mycurriculum/icons/og-image.png","applicationCategory":"BusinessApplication","operatingSystem":"Web, Android","inLanguage":["en","it"],"isAccessibleForFree":true,"offers":{"@type":"Offer","price":"0","priceCurrency":"EUR"},"author":{"@type":"Person","name":"Saverio Morelli","url":"https://www.saveriomorelli.com/"},"isPartOf":{"@type":"WebSite","name":"Illerom","url":"https://www.illerom.eu/"},"installUrl":"https://play.google.com/store/apps/details?id=com.saverio.mycurriculum","sameAs":["https://github.com/Sav22999/illerom/tree/main/mycurriculum"]}</script>
</head>
<body>
<div id="app">
    <noscript>MyCurriculum needs JavaScript.</noscript>
</div>
<script defer src="../assets/sav/sav.js?v=1.3.23"></script>
<script defer src="../identity/identity.js?v=4"></script>
<script type="module" src="assets/app.js?v=11"></script>
<!-- Android browsers: an invitation to install the app from Google Play (../assets/getapp.js) -->
<script src="../assets/getapp.js?v=3" data-app="MyCurriculum" data-play="com.saverio.mycurriculum" data-accent="#3D52D5" defer></script>
</body>
</html>
