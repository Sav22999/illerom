/** The legal pages: Italian and English in two tabs. A link to one of the languages, or to a part of its text, opens its tab. Without this both texts are on the page, one after the other. */
await customElements.whenDefined('sav-tabs');
const tabs = document.querySelector('sav-tabs');
const said = (name) => { document.documentElement.lang = name; };

function follow() {
  const to = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  const tab = to?.closest('sav-tab');
  if (!tab) return;
  tabs.show(tab.getAttribute('name'));
  said(tab.getAttribute('name'));
  requestAnimationFrame(() => { if (to.localName === 'section') scrollTo(0, 0); else to.scrollIntoView(); });
}
tabs.addEventListener('sav-tab-show', (e) => { said(e.detail.name); if (document.getElementById(location.hash.slice(1))?.closest('sav-tab')?.getAttribute('name') !== e.detail.name) history.replaceState(null, '', e.detail.name === 'en' ? '#en' : location.pathname + location.search); });
addEventListener('hashchange', follow);
follow();
