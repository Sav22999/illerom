/*
 * "Get the app": a small banner for who opens a project with the browser of an Android phone, inviting them to install
 * its app from Google Play. Shared by the projects that have an Android app; each one adds, before </body>:
 *   <script src="../assets/getapp.js" data-app="FoodTrack" data-play="com.saverio.foodtrack" data-accent="#3D8B40" defer></script>
 * Never shown inside the Android apps (their user agent says App/Android), in the installed web app, or on a computer.
 * Closing it hides it for 30 days (localStorage, on this device only). Nothing is loaded from other sites.
 */
(function () {
    'use strict';

    const me = document.currentScript;
    if (!me) return;
    const ua = navigator.userAgent || '';
    const app = me.dataset.app || '', play = me.dataset.play || '', accent = me.dataset.accent || '#2563EB';
    if (!/Android/i.test(ua) || /App\/Android/.test(ua) || !/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/.test(play)) return;
    if (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches) return;
    const KEY = 'getapp.' + play;
    try {
        if (Date.now() < Number(localStorage.getItem(KEY) || 0)) return;
    } catch (e) { /* private mode: shown */
    }

    const TEXT = {
        en: ['Better in the app', '{app} for Android: faster, full screen and always at hand.', 'Get it', 'Not now'],
        it: ['Meglio nell’app', '{app} per Android: più veloce, a tutto schermo e sempre a portata di mano.', 'Scaricala', 'Non ora'],
        es: ['Mejor en la app', '{app} para Android: más rápida, a pantalla completa y siempre a mano.', 'Descárgala', 'Ahora no'],
        fr: ['Mieux dans l’appli', '{app} pour Android : plus rapide, en plein écran et toujours à portée de main.', 'L’installer', 'Pas maintenant'],
        de: ['Besser in der App', '{app} für Android: schneller, im Vollbild und immer zur Hand.', 'Holen', 'Nicht jetzt'],
    };
    const lang = (document.documentElement.lang || navigator.language || 'en').slice(0, 2).toLowerCase();
    const [title, text, get, later] = TEXT[lang] || TEXT.en;

    function show() {
        if (document.getElementById('getapp')) return;
        const css = document.createElement('style');
        css.textContent = `
#getapp{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:99999;display:flex;align-items:center;gap:12px;
padding:12px 12px 12px 14px;border-radius:18px;background:#fff;color:#1a1a1a;box-shadow:0 10px 30px rgba(0,0,0,.22),0 0 0 1px rgba(0,0,0,.06);
font:14px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;animation:getapp-in .35s cubic-bezier(.2,.9,.3,1.2)}
#getapp img{width:44px;height:44px;border-radius:11px;flex:none}
#getapp div{flex:1;min-width:0}
#getapp strong{display:block;font-size:15px}
#getapp span{display:block;color:#555;font-size:13px}
#getapp a{flex:none;padding:10px 14px;border-radius:12px;background:var(--getapp);color:#fff;font-weight:700;text-decoration:none;white-space:nowrap}
#getapp button{flex:none;width:32px;height:32px;margin:-24px -4px 0 -6px;border:0;border-radius:50%;background:transparent;color:#777;font-size:20px;line-height:1;cursor:pointer}
#getapp a:focus-visible,#getapp button:focus-visible{outline:3px solid var(--getapp);outline-offset:2px}
@media (prefers-color-scheme:dark){#getapp{background:#1f2023;color:#f2f2f2;box-shadow:0 10px 30px rgba(0,0,0,.5),0 0 0 1px rgba(255,255,255,.08)}#getapp span{color:#b5b5b5}#getapp button{color:#aaa}}
@keyframes getapp-in{from{transform:translateY(30px);opacity:0}}
@media (prefers-reduced-motion:reduce){#getapp{animation:none}}`;
        const bar = document.createElement('aside');
        bar.id = 'getapp';
        bar.setAttribute('role', 'complementary');
        bar.setAttribute('aria-label', title);
        bar.style.setProperty('--getapp', accent);
        const icon = document.querySelector('link[rel="apple-touch-icon"]') || document.querySelector('link[rel="icon"][sizes]') || document.querySelector('link[rel="icon"]');
        if (icon) {
            const img = document.createElement('img');
            img.src = icon.href;
            img.alt = '';
            bar.append(img);
        }
        const body = document.createElement('div');
        const b = document.createElement('strong');
        b.textContent = title;
        const s = document.createElement('span');
        s.textContent = text.replace('{app}', app);
        body.append(b, s);
        const a = document.createElement('a');
        a.href = 'https://play.google.com/store/apps/details?id=' + encodeURIComponent(play) + '&referrer=' + encodeURIComponent('utm_source=illerom&utm_medium=web_banner');
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = get;
        const x = document.createElement('button');
        x.type = 'button';
        x.setAttribute('aria-label', later);
        x.title = later;
        x.textContent = '×';
        const hide = (days) => {
            try {
                localStorage.setItem(KEY, String(Date.now() + days * 864e5));
            } catch (e) { /* private mode */
            }
            bar.remove();
        };
        x.addEventListener('click', () => hide(30));
        a.addEventListener('click', () => hide(90)); // gone to the store: not asked again for a while
        bar.append(body, a, x);
        document.head.append(css);
        document.body.append(bar);
    }

    // A moment after the page is ready, so it never covers what the page shows first
    const later_ = () => setTimeout(show, 1800);
    if (document.readyState === 'complete') later_(); else addEventListener('load', later_, {once: true});
})();
