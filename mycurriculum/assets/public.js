/**
 * MyCurriculum — the public page of a CV: the CV drawn as a web page, a language menu (sav-dropdown of SavComponents:
 * mouse, touch, keyboard, a sheet on phones) and, in the languages where the owner allows it, the PDF of the language on screen.
 * The data is the public copy embedded by lib/public-page.php: the same things the PDF shows, nothing more.
 */

import {flagSrc, getLang, t} from './i18n.js';
import {buildModel, esc, fixContactSeparators, langLabel, renderCV} from './cv.js';
import {downloadPdf, pdfFileName} from './pdf.js';

const root = document.getElementById('pub');
const {cv, lang: firstLang, preview} = JSON.parse(document.getElementById('cv-data').textContent);
let lang = firstLang;
const BASE = new URL('./', location.href).href.replace(/[?#].*$/, '');
document.documentElement.dataset.ui = getLang();

const SVG = (p) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const DL = '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>';
const CHECK = '<path d="m5 12 5 5 9-10"/>';
const GLOBE = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>';
// a language added by the owner has no flag: a globe instead
const flag = (l) => (flagSrc(l) ? `<img class="flag" src="${flagSrc(l)}" alt="" width="20" height="15">` : `<span class="flag flag-globe">${SVG(GLOBE)}</span>`);

function brand() {
    return `<a class="brand" href="./"><img src="icons/favicon.svg" alt=""><span><b>My</b><u>Curriculum</u></span></a>`;
}

function foot() {
    return `<footer class="site-foot"><a href="./">${esc(t('go_home'))}</a> · <a class="credit" href="https://www.saveriomorelli.com/" target="_blank" rel="noopener"><span>${esc(t('made_by'))}</span><span class="credit-name">Saverio Morelli</span></a></footer>`;
}

if (!cv) {
    root.innerHTML = `<header class="pub-bar">${brand()}</header><div class="pub-empty"><h1 style="font-size:24px">${esc(t('not_found'))}</h1><p><sav-button href="./">${esc(t('go_home'))}</sav-button></p></div>${foot()}`;
} else {
    draw();
}

function draw() {
    const m = buildModel(cv, lang, cv.photo);
    const langs = cv.settings.langs;
    root.innerHTML = `
        <header class="pub-bar">${brand()}<span class="spacer"></span>
            ${langs.length > 1 ? `<sav-dropdown class="lang-menu" placement="bottom-end" sheet-on-mobile label="${esc(t('cv_lang'))}">
                <sav-button slot="trigger" class="lang-btn" variant="neutral" appearance="outline" caret label="${esc(langLabel(cv, lang))}">
                    ${flag(lang)}<span class="lang-name">${esc(langLabel(cv, lang))}</span>
                </sav-button>
                ${langs.map((l) => `<sav-menu-item value="${l}" lang="${l}"${l === lang ? ' aria-current="true"' : ''}><span slot="prefix">${flag(l)}</span>${esc(langLabel(cv, l))}${l === lang ? `<span slot="suffix" class="tick">${SVG(CHECK)}</span>` : ''}</sav-menu-item>`).join('')}
            </sav-dropdown>` : ''}
            ${(cv.settings.pdfLangs || []).includes(lang) ? `<sav-button class="pdf-btn" variant="primary" label="${esc(t('pdf'))}">${SVG(DL)}<span class="hide-sm">${esc(t('pdf'))}</span></sav-button>` : ''}
        </header>
        <main class="pub-main">
            ${preview ? `<div class="pub-banner">${esc(t('preview_private'))}</div>` : ''}
            ${renderCV(m, 'web')}
        </main>${foot()}`;
    document.title = (m.name || 'CV') + ' — CV';
    fixContactSeparators(root);
    document.fonts?.ready.then(() => fixContactSeparators(root));
    root.querySelector('.pdf-btn')?.addEventListener('click', async (e) => {
        const b = e.currentTarget;
        if (b.loading) return;
        b.loading = true;
        try {
            await downloadPdf(m, BASE, pdfFileName(m));
        } catch (err) {
            console.error(err);
            window.Sav ? Sav.toast(t('err_generic'), {variant: 'danger', placement: 'bottom-center'}) : alert(t('err_generic'));
        }
        b.loading = false;
    });
    root.querySelector('.lang-menu')?.addEventListener('sav-select', (e) => choose(e.detail.value));
}

function choose(l) {
    if (l === lang) return;
    lang = l;
    const u = new URL(location.href);
    u.searchParams.set('lang', l);
    history.replaceState(null, '', u);
    draw();
    root.querySelector('.lang-btn')?.focus();
}

// the contacts wrap differently at another width: put the separators right again
let resizeTimer = 0;
addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => fixContactSeparators(root), 120);
});
