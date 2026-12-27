/*
 * OpenBistro service worker: makes the app installable and keeps its pages available with a poor connection.
 * - The API always goes to the network: nothing about venues and people is ever kept here.
 * - Pages: network first, the kept copy only when offline.
 * - Static files (CSS, JS, images, fonts): the kept copy at once, refreshed in the background. Their ?v= changes with the file;
 *   the modules without it are asked to the network first, so that a page never mixes two versions.
 */
'use strict';

const CACHE = 'openbistro-' + (new URL(location.href).searchParams.get('v') || '0'); // the version of the app: a new one starts with an empty cache
const SHELL = ['app/', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'assets/fonts/inter-latin-wght-normal.woff2'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('openbistro-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

const keep = (req, res) => {
  if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
  return res;
};
const fresh = (req, other) => fetch(req).then((res) => keep(req, res)).catch(() => caches.match(req).then((r) => r || (other ? caches.match(other) : undefined) || Response.error()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return;
  // the address of an invitation, or of a sign-in that comes back, is never kept
  if (req.mode === 'navigate') { e.respondWith(url.search ? fetch(req).catch(() => caches.match('app/')) : fresh(req, 'app/')); return; }
  if (!/\.(css|js|png|jpg|webp|svg|webmanifest|woff2)$/.test(url.pathname)) return;
  if (url.pathname.endsWith('.js') && !url.search) { e.respondWith(fresh(req)); return; }
  e.respondWith(caches.match(req).then((kept) => { const net = fetch(req).then((res) => keep(req, res)); if (!kept) return net; net.catch(() => {}); return kept; }));
});
