/**
 * MyCurriculum — spell check worker (module worker). Hunspell compiled to WebAssembly (vendor/hunspell, the same
 * engine as LibreOffice, LGPL/GPL/MPL) with the LibreOffice dictionaries in dict/<code>/. A dictionary is loaded the
 * first time its language is checked; loading and checking run here so typing never waits.
 *
 * Messages: {id, op: 'check', dict, words[]} → {id, bad[]};  {id, op: 'suggest', dict, word} → {id, list[]}.
 */

import {createHunspellFromStrings} from '../vendor/hunspell/dist/Hunspell.js';

const loaded = new Map(); // dict code → Promise<Hunspell>

function load(code) {
    if (!loaded.has(code)) {
        const url = (ext) => new URL(`../dict/${code}/${code}.${ext}`, import.meta.url);
        const p = Promise.all([fetch(url('aff')), fetch(url('dic'))])
            .then(async ([a, d]) => {
                if (!a.ok || !d.ok) throw new Error('no dictionary');
                return createHunspellFromStrings(await a.text(), await d.text());
            });
        p.catch(() => loaded.delete(code));
        loaded.set(code, p);
    }
    return loaded.get(code);
}

/** A word is right when Hunspell knows it whole, or knows each part around apostrophes and hyphens (dell'azienda). */
function correct(hs, w) {
    if (hs.testSpelling(w)) return true;
    const parts = w.replace(/(['’])/g, '$1\u0000').split(/\u0000|-/).filter(Boolean); // no lookbehind: older Safari
    if (parts.length < 2) return false;
    return parts.every((p) => hs.testSpelling(p) || (/['’]$/.test(p) && hs.testSpelling(p.slice(0, -1))) || p.length < 2);
}

self.addEventListener('message', async ({data}) => {
    const {id, op, dict} = data;
    try {
        const hs = await load(dict);
        if (op === 'check') self.postMessage({id, bad: data.words.filter((w) => !correct(hs, w))});
        else if (op === 'suggest') self.postMessage({id, list: hs.getSpellingSuggestions(data.word).slice(0, 6)});
        else self.postMessage({id});
    } catch (e) {
        self.postMessage({id, error: String(e.message || e)});
    }
});
