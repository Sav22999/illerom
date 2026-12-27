/** Languages as sav-language-choice wants them (it-IT), and as OpenBistro keeps them (it). */
const KNOWN = { en: 'en-GB', no: 'nb-NO', pt: 'pt-PT' };
export const tag = (l) => (l ? KNOWN[l] || `${l}-${new Intl.Locale(l).maximize().region}` : '');
export const code = (x) => Object.keys(KNOWN).find((l) => KNOWN[l] === x) || String(x || '').split('-')[0];

/** The pages that are not the app: the links that are already there become the component. box holds a link per language (hreflang), the current one with aria-current. */
export function langChoice(box) {
  const links = [...box.querySelectorAll('a[hreflang]')];
  if (links.length < 2) return;
  const now = links.find((a) => a.getAttribute('aria-current')) || links[0];
  const c = document.createElement('sav-language-choice');
  for (const [k, v] of Object.entries({ include: links.map((a) => tag(a.hreflang)).join(','), value: tag(now.hreflang), 'native-names': '', 'no-code': '', 'no-search': '', 'sheet-on-mobile': '', 'aria-label': box.getAttribute('aria-label'), placeholder: box.getAttribute('aria-label') })) c.setAttribute(k, v);
  c.addEventListener('change', () => { const a = links.find((x) => tag(x.hreflang) === c.value); if (a) location.href = a.href; });
  box.replaceChildren(c);
  box.classList.add('ready');
}
