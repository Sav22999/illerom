/** The theme chosen here (light, dark or as the device), set before the page is drawn. data-key: a page with a theme of its own. */
document.documentElement.classList.add('sav-theme-' + ({ light: 'light', dark: 'dark' }[localStorage.getItem(document.currentScript.dataset.key || 'openbistro-theme')] || 'auto'));
