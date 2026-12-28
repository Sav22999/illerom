/*
 * New versions of the shell (the pages update by themselves, on the site). Each version is a release of the repository,
 * "desktop-<app>-v<version>" (.github/workflows/desktop-release.yml), with latest.yml, written by electron-builder: the
 * name of the installer and its SHA-512, which electron-updater checks before running it.
 *   Windows  it downloads by itself and installs when the app closes
 *   Linux    the package belongs to the system: a notice opens the page with the new one
 */
const APP = require('./app.json');
const REPO = 'Sav22999/illerom';
const TAG = `desktop-${APP.slug}-v`;

const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

/** The newest version published, or null when it is this one. */
async function latest() {
  const r = await fetch(`https://api.github.com/repos/${REPO}/git/matching-refs/tags/${TAG}`, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`GitHub: ${r.status}`);
  const all = (await r.json()).map((x) => x.ref.slice(`refs/tags/${TAG}`.length)).filter((v) => /^\d+\.\d+\.\d+$/.test(v));
  const top = all.reduce((m, v) => (newer(v, m) ? v : m), APP.version);
  return top === APP.version ? null : top;
}

let ready = null; // the version already downloaded in this run

async function check({ asked = false, t, window, outside, notify }) {
  const { app, dialog } = require('electron');
  const say = (message, detail) => { if (asked) dialog.showMessageBox(window(), { type: 'info', title: APP.name, message, detail, buttons: ['OK'] }); };
  try {
    const v = ready || await latest();
    if (!v) return say(t('You have the latest version', 'Hai già l’ultima versione'), `${APP.name} ${APP.version}`);
    if (process.platform !== 'win32' || !app.isPackaged) {
      const page = () => outside(`https://github.com/${REPO}/releases/tag/${TAG}${v}`);
      if (!asked) return notify(t(`${APP.name} ${v} is out`, `È uscita ${APP.name} ${v}`), t('Open the page to download it', 'Apri la pagina per scaricarla'), page);
      const { response } = await dialog.showMessageBox(window(), { type: 'info', title: APP.name, message: t(`${APP.name} ${v} is out`, `È uscita ${APP.name} ${v}`), buttons: [t('Open the page', 'Apri la pagina'), t('Later', 'Più tardi')], cancelId: 1 });
      if (response === 0) page();
      return;
    }
    if (!ready) {
      const { NsisUpdater } = require('electron-updater');
      const up = new NsisUpdater({ provider: 'generic', url: `https://github.com/${REPO}/releases/download/${TAG}${v}/` });
      up.autoInstallOnAppQuit = true;
      up.on('error', () => {});
      const found = await up.checkForUpdates();
      await found?.downloadPromise;
      ready = v;
    }
    say(t(`${APP.name} ${v} is ready`, `${APP.name} ${v} è pronta`), t('It installs when you close the app.', 'Si installa quando chiudi l’app.'));
  } catch (e) {
    say(t('Updates cannot be checked now', 'Ora non riesco a cercare aggiornamenti'), t('Check the connection and try again.', 'Controlla la connessione e riprova.'));
  }
}
module.exports = { check, latest, newer };
