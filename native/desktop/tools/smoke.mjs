#!/usr/bin/env node
/*
 * The automatic test of the shell with the app chosen by tools/prepare.mjs, installed (GitHub Actions) or while developing.
 * It starts the app in a profile of its own (ILLEROM_USERDATA), drives it through the DevTools protocol and takes pictures.
 *   node tools/smoke.mjs --exe <executable> [--out <folder>]      the app installed
 *   node tools/smoke.mjs                                          this folder, with the Electron of node_modules
 * Exit code 1 when a step fails.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const HERE = path.dirname(import.meta.dirname);
const require = createRequire(import.meta.url);
const APP = JSON.parse(fs.readFileSync(path.join(HERE, 'src/app.json'), 'utf8'));
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const EXE = arg('--exe') || require('electron'), DEV = !arg('--exe');
const OUT = path.resolve(arg('--out', path.join(HERE, 'smoke-out')));
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Starts the app and gives its page. */
async function start(port, more = []) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'illerom-'));
  const child = spawn(EXE, [...(DEV ? [HERE] : []), `--remote-debugging-port=${port}`, ...(process.platform === 'linux' ? ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] : []), ...more],
    { env: { ...process.env, ILLEROM_USERDATA: home, ELECTRON_ENABLE_LOGGING: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  const log = fs.createWriteStream(path.join(OUT, `app-${port}.log`));
  child.stdout.pipe(log); child.stderr.pipe(log);
  let gone = null;
  child.on('exit', (c, s) => { gone = `the app exited (code ${c}, signal ${s})`; });
  child.on('error', (e) => { gone = `the app did not start: ${e.message}`; });
  let ws;
  for (const end = Date.now() + 90000; !ws;) {
    if (gone) throw new Error(gone);
    if (Date.now() > end) throw new Error('no window after 90s');
    try {
      const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page');
      if (t) { ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); }
    } catch { ws = null; }
    if (!ws) await sleep(500);
  }
  let id = 0;
  const wait = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); wait.get(d.id)?.(d); wait.delete(d.id); };
  const send = (method, params = {}) => new Promise((r, j) => { const i = ++id; const late = setTimeout(() => j(new Error(`${method}: no answer`)), 30000); wait.set(i, (d) => { clearTimeout(late); r(d); }); ws.send(JSON.stringify({ id: i, method, params })); });
  const run = async (expression) => { const r = (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'error in the page'); return r.result.value; };
  return {
    run, home,
    async until(expression, what, ms = 60000) { let last; for (const end = Date.now() + ms; Date.now() < end; await sleep(500)) { try { last = await run(expression); if (last) return last; } catch (e) { last = e.message; } } throw new Error(`${what}: not within ${ms / 1000}s (${JSON.stringify(last)})`); },
    async shot(name) { const d = (await send('Page.captureScreenshot', { format: 'png' })).result?.data; if (d) fs.writeFileSync(path.join(OUT, name), Buffer.from(d, 'base64')); },
    async stop() { try { ws.close(); } catch { /* gone */ } child.kill(); for (let i = 0; i < 20 && !gone; i++) await sleep(250); },
  };
}

const steps = [];
async function step(name, fn) {
  try { const detail = await fn(); steps.push({ name, ok: true, detail }); console.log('✔', name, detail ?? ''); }
  catch (e) { steps.push({ name, ok: false, detail: e.message }); console.log('✘', name, e.message); }
}
const same = (a, b, what) => { if (a !== b) throw new Error(`${what}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`); };

let p;
await step('the first page of the app opens', async () => {
  p = await start(9410);
  const title = await p.until(`location.href.startsWith('https://www.illerom.eu${APP.start}') && document.readyState === 'complete' && document.body.innerText.trim().length > 40 && document.title`, 'the page');
  await sleep(2500);
  await p.shot(`${APP.slug}-1-page.png`);
  return title;
});
if (p) {
  await step('it says which app it is', async () => { const ua = await p.run('navigator.userAgent'); if (!ua.endsWith(` ${APP.name}App/Desktop ${APP.version}`) || /electron|illerom-/i.test(ua)) throw new Error(ua); return ua.slice(-60); });
  await step('no Google sign-in', async () => {
    const d = JSON.parse(await p.run(`new Response('{"googleClientId":"x","available":{"google":true,"savaccount":true}}').json().then((d) => JSON.stringify(d))`));
    same(d.googleClientId, '', 'googleClientId'); same(d.available.google, false, 'available.google'); same(d.available.savaccount, true, 'available.savaccount');
    if (await p.run(`!!document.querySelector('iframe[src*="accounts.google.com"], .g_id_signin')`)) throw new Error('there is a Google button');
  });
  await step('nothing of Node in the pages', async () => same(await p.run('typeof require + typeof process + typeof module'), 'undefinedundefinedundefined', 'globals'));
  await step('links to other sites open in the browser', async () => {
    await p.run(`setTimeout(() => { location.href = 'https://example.com/a'; }, 0); 1`);
    await sleep(1500);
    await p.run(`window.open('https://example.com/b', '_blank'); 1`);
    await sleep(1500);
    if (!(await p.run('location.href')).startsWith(`https://www.illerom.eu/${APP.slug}/`)) throw new Error('the app left its pages');
    same(fs.readFileSync(path.join(p.home, 'opened.txt'), 'utf8').trim().split('\n').join(' '), 'https://example.com/a https://example.com/b', 'opened outside');
  });
  await p.stop();
}
await step('without a connection it says so', async () => {
  const q = await start(9411, ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']);
  try {
    const said = await q.until(`location.protocol === 'file:' && document.querySelector('button')?.textContent && document.body.innerText.trim()`, 'the page without a connection');
    await q.shot(`${APP.slug}-2-offline.png`);
    return said.replace(/\s+/g, ' ');
  } finally { await q.stop(); }
});
await step('versions are compared as numbers', async () => {
  const { newer } = require('../src/updater.js');
  same([newer('1.10.0', '1.9.9'), newer('1.0.0', '1.0.0'), newer('1.0.0', '1.0.1'), newer('2.0.0', '1.9.9')].join(), 'true,false,false,true', 'newer');
});

const ok = steps.every((s) => s.ok);
const md = [`## ${APP.name} ${APP.version} · ${process.platform} ${os.release()} · ${ok ? '✅' : '❌'}`, '', '| Step | | Detail |', '|---|---|---|', ...steps.map((s) => `| ${s.name} | ${s.ok ? '✅' : '❌'} | ${String(s.detail ?? '').replace(/\|/g, '\\|').slice(0, 300)} |`), ''].join('\n');
fs.writeFileSync(path.join(OUT, 'summary.md'), md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
process.exit(ok ? 0 : 1);
