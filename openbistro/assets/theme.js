/** The theme chosen here (light, dark or as the device), set before the page is drawn. */
document.documentElement.classList.add('sav-theme-' + ({ light: 'light', dark: 'dark' }[localStorage.getItem('openbistro-theme')] || 'auto'));
