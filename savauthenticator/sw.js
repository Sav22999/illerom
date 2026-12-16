/*
 * SavOffice moved to https://www.savoffice.eu. This takes the app kept offline in this browser away, so its pages open there; what was
 * saved in the browser (IndexedDB, localStorage) is not touched.
 */
/** Whether this browser has work that never reached the account: the recovery page of the new address is opened then. */
async function waiting() {
  const count = (db, store, mine) => new Promise((done) => {
    const r = indexedDB.open(db);
    r.onupgradeneeded = () => r.transaction.abort(); // not there: not made now
    r.onerror = () => done(false);
    r.onsuccess = () => {
      const d = r.result, end = (x) => { d.close(); done(x); };
      if (!d.objectStoreNames.contains(store)) return end(false);
      const q = d.transaction(store).objectStore(store).getAllKeys();
      q.onsuccess = () => end(q.result.some((k) => mine(String(k))));
      q.onerror = () => end(false);
    };
  });
  const local = (k) => k.startsWith('local-'), any = () => true;
  try {
    return (await Promise.all([count('savdocuments', 'docs', local), count('savbooks', 'docs', local), count('savspreadsheets', 'docs', local),
      count('savpresentations', 'decks', any), count('savoffice-offline', 'kept', any)])).includes(true);
  } catch { return false; }
}
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('savauthenticator-') || k === 'sodata-savauthenticator') await caches.delete(k);
  await self.clients.claim();
  const open = await self.clients.matchAll({ type: 'window' });
  await self.registration.unregister();
  const to = (await waiting()) ? 'https://www.savoffice.eu/recover/' : '';
  for (const c of open) try { await c.navigate(to || c.url); } catch { /* the next visit goes there by itself */ }
})()));
