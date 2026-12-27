/** The public pages of a venue. The menu is already in the page: this adds the filters, the theme, and marks the category on the screen. */
import { ICONS } from './icons.js';
import { langChoice } from './lang.js';

const make = (tag, attrs = {}, text = '') => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); n.textContent = text; return n; };
await customElements.whenDefined('sav-chip-group');
for (const [k, v] of Object.entries(ICONS)) window.Sav?.registerIcon(k, v);

const box = document.querySelector('[data-theme]');
if (box) {
  const c = make('sav-theme-choice', { apply: '', 'icons-only': '', 'sheet-on-mobile': '', value: localStorage.getItem('openbistro-theme') || 'auto', label: box.dataset.theme });
  c.addEventListener('change', () => localStorage.setItem('openbistro-theme', c.value));
  box.append(c);
}

for (const n of document.querySelectorAll('.langs')) langChoice(n);

// ---- the filters: dishes without some allergens, or only of a diet
const filters = document.querySelector('.filters');
if (filters) {
  const groups = {};
  for (const d of filters.querySelectorAll('[data-filter]')) {
    const g = make('sav-chip-group', { multiple: '', 'aria-label': d.dataset.label });
    for (const s of d.children) g.append(make('sav-chip', { value: s.dataset.value, size: 'lg' }, s.textContent));
    d.replaceWith(g);
    groups[d.dataset.filter] = g;
    g.addEventListener('change', () => apply());
  }
  const values = (g) => (Array.isArray(g.value) ? g.value : String(g.value || '').split(',')).filter(Boolean);
  const apply = () => {
    const no = values(groups.al), only = values(groups.tags);
    let left = 0;
    for (const c of document.querySelectorAll('.cat:has(.items)')) {
      let here = 0;
      for (const i of c.querySelectorAll('.item')) {
        const al = i.dataset.al.split(' '), tags = i.dataset.tags.split(' ');
        const show = !no.some((a) => al.includes(a)) && only.every((x) => tags.includes(x) || (x === 'vegetarian' && tags.includes('vegan')));
        i.hidden = !show;
        i.classList.toggle('doubt', show && no.length > 0 && al[0] === '?');
        here += show;
      }
      c.hidden = !here;
      left += here;
    }
    document.querySelector('.nothing').hidden = left > 0;
    filters.querySelector('.n').textContent = no.length + only.length || '';
  };
  filters.hidden = false;
}

// ---- the category on the screen
const links = new Map([...document.querySelectorAll('.cats a')].map((a) => [a.hash.slice(1), a]));
if (links.size) {
  const seen = new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting) {
      for (const a of links.values()) a.removeAttribute('aria-current');
      const a = links.get(e.target.id);
      a.setAttribute('aria-current', 'true');
      const row = a.parentElement;
      row.scrollTo({ left: a.offsetLeft - row.clientWidth / 2 + a.clientWidth / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }, { rootMargin: '-25% 0px -70% 0px' });
  for (const id of links.keys()) seen.observe(document.getElementById(id));
}
