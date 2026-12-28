/** The Chrome without a window used by capture.mjs and compose.mjs. */
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A Chrome of its own for every shot: nothing of a page, an account or a setting reaches the next one. */
let next = 9300 + Math.floor(Math.random() * 300);
// Chrome is many processes: killing only the first leaves the others running for ever. Each Chrome is a group of its own, and it is
// the whole group that is stopped, when Chrome has not closed by itself and when this script is stopped halfway.
const running = new Set();
const killAll = (chrome) => { running.delete(chrome); try { process.kill(-chrome.pid, 'SIGKILL'); } catch { /* already closed */ } };
process.on('exit', () => running.forEach(killAll));
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => process.exit(1));
export async function browser() {
  const port = next++, profile = join(process.env.STORE_TMP || tmpdir(), 'apple-store-' + port), pending = new Map();
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--hide-scrollbars', '--no-first-run', '--mute-audio', '--disable-breakpad', '--disable-crash-reporter', 'about:blank'], { stdio: 'ignore', detached: true });
  running.add(chrome);
  const closed = new Promise((r) => chrome.once('exit', r));
  let ws, seq = 0;
  for (let i = 0; i < 75 && !ws; i++) { try { ws = new WebSocket((await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl); } catch { await sleep(200); } }
  if (!ws) { killAll(chrome); throw new Error('Chrome did not start'); }
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const id = ++seq; pending.set(id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data), p = m.id && pending.get(m.id);
    if (p) { pending.delete(m.id); m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); }
    if (m.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: true }, m.sessionId).catch(() => {});
  });
  ws.addEventListener('close', () => { for (const p of pending.values()) p.no(new Error('Chrome closed')); });
  const quit = async () => {
    if (ws.readyState === 1) send('Browser.close').catch(() => {});
    await Promise.race([closed, sleep(5000)]);
    killAll(chrome);
    await sleep(200);
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* left for the system */ }
  };
  return { send, quit };
}
