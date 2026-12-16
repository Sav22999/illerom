/*
 * SavOffice moved to www.savoffice.eu: what was saved only in this browser (documents made without a connection, changes not
 * yet sent, presentations made without an account, the keys of polls and groups) belongs to this old address. The page
 * https://www.savoffice.eu/recover/ opens this one, which hands it a copy; nothing is deleted here and nothing goes to a server.
 */
(() => {
  const NEW = 'https://www.savoffice.eu';
  // database -> the stores with the person's own work (the stores of copies of the account stay here)
  const DBS = { savdocuments: ['docs', 'images'], savbooks: ['docs', 'images'], savspreadsheets: ['docs', 'images'], savpresentations: ['decks', 'media'], 'savoffice-offline': ['kept'] };
  const MINE = /^(?:sav(?!awards)[a-z]+-|sp-|on_lang$)/, NOT = /(?:-user|-kept|-nothumb)$/;
  const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  async function readDb(name, stores) {
    let fresh = false;
    const r = indexedDB.open(name); // no version: the one that is there
    r.onupgradeneeded = () => { fresh = true; r.transaction.abort(); }; // it was not there: not made now
    let db;
    try { db = await req(r); } catch (e) { if (fresh) return null; throw e; }
    try {
      const out = { name, version: db.version, stores: [] };
      for (const s of db.objectStoreNames) {
        const st = db.transaction(s, 'readonly').objectStore(s);
        const info = { name: s, keyPath: st.keyPath, autoIncrement: st.autoIncrement, rows: [] };
        if (stores.includes(s)) { const [keys, values] = await Promise.all([req(st.getAllKeys()), req(st.getAll())]); info.rows = keys.map((k, i) => [k, values[i]]); }
        out.stores.push(info);
      }
      return out;
    } finally { db.close(); }
  }
  async function collect() {
    const keys = {}, dbs = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (MINE.test(k) && !NOT.test(k)) keys[k] = localStorage.getItem(k); }
    for (const [name, stores] of Object.entries(DBS)) { const d = await readDb(name, stores); if (d) dbs.push(d); }
    return { keys, dbs };
  }
  const to = window.opener;
  if (!to) return;
  addEventListener('message', async (e) => {
    if (e.origin !== NEW || e.source !== to || e.data?.savoffice !== 'give') return;
    try { to.postMessage({ savoffice: 'data', ...(await collect()) }, NEW); } catch (x) { to.postMessage({ savoffice: 'error', text: String(x?.message || x) }, NEW); }
  });
  to.postMessage({ savoffice: 'ready' }, NEW);
})();
