/** The presentation: the choice of the theme, the same as in the app. The page works without this. */
const box = document.querySelector('[data-theme]');
const c = document.createElement('sav-theme-choice');
for (const [k, v] of Object.entries({ apply: '', 'icons-only': '', 'sheet-on-mobile': '', value: localStorage.getItem('openbistro-theme') || 'auto', label: box.dataset.theme })) c.setAttribute(k, v);
c.addEventListener('change', () => localStorage.setItem('openbistro-theme', c.value));
box.append(c);
