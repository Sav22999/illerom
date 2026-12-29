/**
 * A page of text (help, what's new, privacy, terms) opened from the installed app: the bar of an app, with the way back, in place
 * of the top and the end of a site (base.css). The first thing of the body, so that nothing jumps; in a browser it does nothing.
 */
{
  const script = document.currentScript;
  if (document.documentElement.dataset.installed) {
    const it = (new URLSearchParams(location.search).get('lang') || (location.hash === '#en' ? 'en' : '') || document.documentElement.lang) === 'it';
    const bar = document.createElement('header'), back = document.createElement('button'), name = document.createElement('b');
    bar.className = 'inapp';
    back.type = 'button';
    back.setAttribute('aria-label', it ? 'Indietro' : 'Back');
    back.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>';
    // the page before; the app, when this is the first one of the window
    back.addEventListener('click', () => { if (history.length > 1 && document.referrer.startsWith(location.origin)) history.back(); else location.replace('app/'); });
    name.textContent = script.dataset[it ? 'it' : 'en'] || script.dataset.en;
    bar.append(back, name);
    script.after(bar);
    addEventListener('DOMContentLoaded', () => document.querySelector('main')?.setAttribute('data-select', '')); // these are words to read, and to copy
  }
}
