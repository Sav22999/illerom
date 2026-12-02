/**
 * The PDFs of SavPdfs live in SavDrive (in its folder "SavPdfs", or where they already were when opened from it): this
 * talks to SavDrive on the same site, with its own cookie, as ../../assets/savoffice/savoffice.js does (auth.me gives the
 * token, every POST carries it). Used by the home to keep the file of SavDrive in step with the list: rename, trash,
 * restore, show it in SavDrive. Nothing here asks anything: when SavDrive cannot be reached, the call fails quietly.
 */
const root = new URL('../../', import.meta.url);
const api = (r) => new URL('savdrive/api/?r=' + r, root).href;
let me = null;

/** The account of SavDrive in this browser, when it can use the drive: {csrf}, or null. */
export const driveMe = (fresh) => ((fresh || !me) ? (me = fetch(api('auth.me'), { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()).then((d) => (d.user?.activated ? d : null)).catch(() => null)) : me);

async function post(r, body) {
  const d = await driveMe();
  if (!d) throw Object.assign(new Error('no_drive'), { code: 'no_drive' });
  const res = await fetch(api(r), { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': d.csrf }, body: JSON.stringify(body) });
  const x = await res.json().catch(() => ({ ok: false, error: 'server' }));
  if (!res.ok || x.ok === false) throw Object.assign(new Error(x.error || 'server'), { code: x.error || 'server' });
  return x;
}

export const driveRename = (id, name) => post('node.rename', { id, name });
export const driveTrash = (id) => post('node.trash', { ids: [id] });
export const driveRestore = (id) => post('node.restore', { ids: [id] });

/** The file of SavDrive a PDF of this browser is linked to (SavOffice keeps the links: localStorage savoffice-drive-links). */
export function linkedDriveId(key) {
  try { return (JSON.parse(localStorage.getItem('savoffice-drive-links') || '{}') || {})['savpdfs:' + key]?.id || null; } catch { return null; }
}

/** SavDrive opened on the folder that holds the file (in a new tab). */
export async function showInDrive(id) {
  const w = window.open('about:blank', '_blank');
  let to = new URL('savdrive/', root).href;
  try {
    const r = await fetch(api('node.info') + '&id=' + encodeURIComponent(id), { credentials: 'same-origin', cache: 'no-store' }).then((x) => x.json());
    const parent = r.info?.path?.[r.info.path.length - 1]?.id;
    to += parent ? '#/f/' + encodeURIComponent(parent) : '#/';
  } catch { /* SavDrive itself */ }
  if (w) { w.opener = null; w.location.href = to; } else location.href = to;
}
