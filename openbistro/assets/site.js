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

// the film: the player of SavComponents in place of the one of the browser, which stays for who has no scripts
const film = document.querySelector('.film video');
if (film) {
  const ICONS = { // Lucide: the player prepares the buttons of every control, also those that are not shown
    'volume-2': '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
    'volume-x': '<path d="M11 4.702a.7.7 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.7.7 0 0 0 11 19.298z"/><path d="m16.5 14.5 5-5"/><path d="m16.5 9.5 5 5"/>',
    'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>', // the end of the film: watch again
    'repeat': '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    'captions': '<rect width="18" height="14" x="3" y="5" rx="2" ry="2"/><path d="M7 15h4M15 15h2M7 11h2M13 11h4"/>',
    'picture-in-picture-2': '<path d="M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4"/><rect width="10" height="7" x="12" y="13" rx="2"/>',
  };
  for (const [k, v] of Object.entries(ICONS)) window.Sav?.registerIcon(k, v);
  const player = document.createElement('sav-video');
  for (const [k, v] of Object.entries({ src: film.getAttribute('src'), poster: film.getAttribute('poster'), ratio: '16:9', muted: '', controls: 'play seek time fullscreen', label: film.getAttribute('aria-label'), 'replay-label': film.dataset.again })) player.setAttribute(k, v);
  film.replaceWith(player);
}
