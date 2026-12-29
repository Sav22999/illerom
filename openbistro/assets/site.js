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
const film = document.querySelector('.film video'), films = film?.dataset.films && JSON.parse(film.dataset.films);
let player = film;
const play = (f) => {
  if (player.getAttribute('src') === f.src && player !== film) return;
  const n = document.createElement('sav-video');
  for (const [k, v] of Object.entries({ src: f.src, poster: f.poster, ratio: f.ratio, muted: '', controls: 'play seek time fullscreen', label: film.getAttribute('aria-label'), 'replay-label': film.dataset.again })) n.setAttribute(k, v);
  player.parentElement.dataset.shape = f.ratio === '9:16' ? 'tall' : 'wide';
  player.replaceWith(n);
  player = n;
};
if (film && !films) play({ src: film.getAttribute('src'), poster: film.getAttribute('poster'), ratio: '16:9' });

// a guide: its pictures become those of the device chosen, all together. The choice stays for the other guides
const devices = document.querySelector('.device'), walk = document.querySelector('.walk');
if (devices && walk) {
  const KEY = 'openbistro-help-device', kept = localStorage.getItem(KEY), links = [...devices.querySelectorAll('a')];
  const pictures = [...walk.querySelectorAll('[data-shots]')].map((img) => {
    const el = document.createElement('sav-image'), shots = JSON.parse(img.dataset.shots);
    for (const [k, v] of Object.entries({ alt: img.alt, zoom: '' })) el.setAttribute(k, v);
    img.replaceWith(el);
    return [el, shots];
  });
  const show = (device) => {
    // the step in the middle of the window stays there, whatever the height of the pictures: its title where it was, or the same point of its picture
    const middle = innerHeight / 2, step = [...walk.children].findLast((li) => li.getBoundingClientRect().top < middle), was = step?.getBoundingClientRect();
    walk.dataset.device = device;
    for (const [el, shots] of pictures) { const [src, w, h] = shots[device]; el.setAttribute('ratio', `${w}:${h}`); el.setAttribute('src', src); }
    if (films) play(films[device]);
    if (!step) return;
    const now = step.getBoundingClientRect(), top = was.top >= 0 ? was.top : middle - Math.min(1, (middle - was.top) / was.height) * now.height;
    scrollBy({ top: now.top - top, behavior: 'instant' });
  };
  const known = (x) => links.some((a) => a.dataset.value === x);
  const ipad = /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1; // it says it is a computer
  const start = new URLSearchParams(location.search).has('device') ? walk.dataset.device : known(kept) ? kept : ipad ? 'tablet' : walk.dataset.device;
  const group = document.createElement('sav-radio-group');
  for (const [k, v] of Object.entries({ appearance: 'buttons', 'aria-label': devices.getAttribute('aria-label'), value: start })) group.setAttribute(k, v);
  group.append(...links.map((a) => { const r = document.createElement('sav-radio'); r.setAttribute('value', a.dataset.value); r.append(...a.childNodes); return r; }));
  links.forEach((a) => a.remove());
  devices.append(group);
  group.addEventListener('change', () => { localStorage.setItem(KEY, group.value); show(group.value); });
  show(start);
  // a step of the guide, in the film
  walk.addEventListener('click', (e) => {
    const link = e.target.closest('.watch');
    if (!link || !films) return;
    e.preventDefault();
    const video = player.video, at = films[walk.dataset.device].at[link.dataset.step] || 0;
    const go = () => { video.currentTime = at; };
    if (video.readyState) go(); else video.addEventListener('loadedmetadata', go, { once: true });
    player.play();
    player.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });
}
