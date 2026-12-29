/*
 * LetterHop service worker: lets the game open without a connection.
 * Network first, so nothing goes stale: the saved copy is used only when there is no connection.
 * All seven dictionaries are saved, so the language of the words can change offline too.
 */
'use strict';

const CACHE = 'letterhop-13';
const FILES = ['./', 'engine.js', 'game.js', 'i18n.js', 'releases.js', 'style.css', 'widget.js', '../gamekit/kit.js', '../gamekit/kit-i18n.js', '../gamekit/badges.js', '../gamekit/kit.css', '../gamekit/app.js', '../gamekit/app.css', '../assets/installed.js', '../identity/identity.js', '../identity/identity.css', 'manifest.webmanifest', 'icons/favicon.svg', 'icons/icon-192.png', 'fonts/fredoka-latin.woff2', 'fonts/fredoka-latin-ext.woff2', 'fonts/nunito-latin.woff2', 'fonts/nunito-latin-ext.woff2', 'words/en.json', 'words/it.json', 'words/es.json', 'words/fr.json', 'words/de.json', 'words/pt.json', 'words/ru.json'];

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil(caches.keys()
        .then(keys => Promise.all(keys.filter(key => key.startsWith('letterhop-') && key !== CACHE).map(key => caches.delete(key))))
        .then(() => self.clients.claim()));
});

// The query string only busts the browser cache (?v=): one saved copy per file
const cacheKey = (url) => url.origin + url.pathname;

self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);
    // The accounts API is never saved: its answers change and belong to one person
    if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.includes('/api/')) return;

    event.respondWith(fetch(event.request).then(response => {
        if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then(cache => cache.put(cacheKey(url), copy));
        }
        return response;
    }).catch(() => caches.match(cacheKey(url)).then(saved => saved || Response.error())));
});
