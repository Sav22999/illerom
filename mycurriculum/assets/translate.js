/**
 * MyCurriculum — automatic translation in the browser, with Bergamot (the engine of Firefox Translations, MPL-2.0,
 * vendor/bergamot) and Mozilla's translation models. Nothing leaves the device: the models are files of this site
 * (models/, fetched once by tools/fetch-models.php) and stay in the browser's cache after the first download.
 *
 * Models go from and to English; any other pair goes through English (it → en → fr). A pair needs one or two models of
 * about 20 MB each. Without models/registry.json the feature is simply not offered.
 *
 * Texts are translated line by line, so line breaks and bullet markers ("- ", "• ", "1. ") stay where they were.
 */

const REGISTRY = 'models/registry.json';
const CACHE = 'mycurriculum-models-1';

let registryPromise = null;

/** The models on this site: [{from, to, files}] (null when there are none). */
export function registry() {
    if (!registryPromise) {
        registryPromise = fetch(REGISTRY, {credentials: 'omit', cache: 'no-cache'})
            .then((r) => (r.ok ? r.json() : null))
            .then((j) => (j ? Object.entries(j).map(([key, files]) => ({from: key.slice(0, 2), to: key.slice(2, 4), files})) : null))
            .catch(() => null);
    }
    return registryPromise;
}

/** The models a pair needs (direct, or through English), or null when it cannot be translated. */
export async function modelsFor(from, to) {
    const reg = await registry();
    if (!reg || from === to) return null;
    const f = base(from);
    const t = base(to);
    const direct = reg.find((m) => m.from === f && m.to === t);
    if (direct) return [direct];
    const out = reg.find((m) => m.from === f && m.to === 'en');
    const inb = reg.find((m) => m.from === 'en' && m.to === t);
    return out && inb ? [out, inb] : null;
}

/** "pt-br" → "pt": the models know the language, not the region. */
function base(lang) {
    return String(lang || '').slice(0, 2).toLowerCase();
}

/** Bytes still to download for a pair (0 when its models are already in the browser's cache). */
export async function downloadSize(from, to) {
    const models = await modelsFor(from, to);
    if (!models) return 0;
    let total = 0;
    const cache = 'caches' in self ? await caches.open(CACHE) : null;
    for (const m of models) {
        for (const file of Object.values(m.files)) {
            if (!file?.name) continue;
            if (cache && (await cache.match(new URL(file.name, location.href).href))) continue;
            total += file.size || 0;
        }
    }
    return total;
}

let engine = null;

/** Loads the vendored engine once: a Bergamot translator whose model downloads go through the cache. */
async function getEngine() {
    if (engine) return engine;
    const mod = await import('../vendor/bergamot/translator.js');

    class CachedBacking extends mod.TranslatorBacking {
        constructor(options) {
            super(options);
            this.onprogress = null;
        }

        /** Reads a model file from the cache, or downloads it (checked against its SHA-256) and keeps it. */
        async fetch(url, checksum, extra) {
            const full = new URL(url, location.href).href;
            const cache = 'caches' in self ? await caches.open(CACHE).catch(() => null) : null;
            const hit = cache && (await cache.match(full));
            if (hit) return hit.arrayBuffer();
            const opts = {credentials: 'omit', signal: extra?.signal};
            if (checksum) opts.integrity = 'sha256-' + this.hexToBase64(checksum);
            const res = await fetch(full, opts);
            if (!res.ok) throw new Error('model ' + res.status);
            const reader = res.body?.getReader();
            let buf;
            if (reader) {
                const parts = [];
                let got = 0;
                for (; ;) {
                    const {done, value} = await reader.read();
                    if (done) break;
                    parts.push(value);
                    got += value.length;
                    this.onprogress?.(full, got);
                }
                buf = new Uint8Array(got);
                let at = 0;
                for (const p of parts) {
                    buf.set(p, at);
                    at += p.length;
                }
                buf = buf.buffer;
            } else buf = await res.arrayBuffer();
            if (cache) await cache.put(full, new Response(buf.slice(0), {headers: {'Content-Type': 'application/octet-stream'}})).catch(() => null);
            return buf;
        }
    }

    const backing = new CachedBacking({registryUrl: new URL(REGISTRY, location.href).href, pivotLanguage: 'en', downloadTimeout: 0});
    // one worker: phones have little memory, and a CV is a few dozen lines
    const translator = new mod.BatchTranslator({workers: 1, batchSize: 8}, backing);
    engine = {translator, backing};
    return engine;
}

const BULLET = /^(\s*(?:[-•*–]|\d+[.)])\s+)(.*)$/;

/**
 * Translates texts: [{id, text}] → {id: text}. onProgress({phase: 'download'|'translate', done, total}).
 * Throws when the pair has no models.
 */
export async function translateTexts(items, from, to, onProgress = () => {}) {
    const models = await modelsFor(from, to);
    if (!models) throw new Error('no_models');
    const {translator, backing} = await getEngine();
    const f = base(from);
    const t = base(to);

    // download progress over all the files the pair needs
    const sizes = new Map();
    let total = 0;
    for (const m of models) for (const file of Object.values(m.files)) if (file?.name) {
        sizes.set(new URL(file.name, location.href).href, 0);
        total += file.size || 0;
    }
    const need = await downloadSize(from, to);
    backing.onprogress = (url, got) => {
        if (!sizes.has(url)) return;
        sizes.set(url, got);
        let done = 0;
        for (const v of sizes.values()) done += v;
        onProgress({phase: 'download', done: Math.min(done, need), total: need});
    };

    // every non-empty line is one request; markers and empty lines stay as they are
    const jobs = [];
    const plan = items.map(({id, text}) => {
        const lines = String(text).split('\n').map((line) => {
            const m = line.match(BULLET);
            const head = m ? m[1] : line.match(/^\s*/)[0];
            const body = m ? m[2] : line.slice(head.length);
            if (!body.trim()) return {raw: line};
            const job = {body, out: null};
            jobs.push(job);
            return {head, job};
        });
        return {id, lines};
    });
    let done = 0;
    onProgress({phase: need ? 'download' : 'translate', done: 0, total: need || jobs.length});
    await Promise.all(jobs.map((job) => translator.translate({from: f, to: t, text: job.body, html: false}).then((r) => {
        job.out = r.target.text;
        done++;
        onProgress({phase: 'translate', done, total: jobs.length});
    })));
    backing.onprogress = null;
    const result = {};
    for (const p of plan) result[p.id] = p.lines.map((l) => ('raw' in l ? l.raw : l.head + (l.job.out ?? l.job.body))).join('\n');
    return result;
}

/** Frees the engine (the worker and the models in memory); the cache stays. */
export function releaseEngine() {
    if (!engine) return;
    engine.translator.delete();
    engine = null;
}
