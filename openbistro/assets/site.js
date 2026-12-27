/** The pages of the site: the choice of the theme and of the language, the same as in the app. They work without this. */
import { langChoice } from './lang.js';

const box = document.querySelector('[data-theme]');
const c = document.createElement('sav-theme-choice');
for (const [k, v] of Object.entries({ apply: '', 'icons-only': '', 'sheet-on-mobile': '', value: localStorage.getItem('openbistro-theme') || 'auto', label: box.dataset.theme })) c.setAttribute(k, v);
c.addEventListener('change', () => localStorage.setItem('openbistro-theme', c.value));
box.append(c);

// on a phone the languages are at the end of the page, as in the app
const langs = document.querySelector('.head .langs');
if (langs) {
  document.querySelector('.foot > .in').append(langs.cloneNode(true));
  for (const n of document.querySelectorAll('.langs')) langChoice(n);
}
