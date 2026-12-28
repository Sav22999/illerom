/*
 * The Android app of a project, from its web pages. Shared by the projects that are on Google Play; each one adds, before </body>:
 *   <script src="../assets/getapp.js" data-app="FoodTrack" data-play="com.saverio.foodtrack" data-accent="#3D8B40" defer></script>
 * What it shows depends on where the page is open:
 *   - inside the Android app (its user agent says App/Android): after some use, once, a request to leave a review on
 *     Google Play ("Leave a review" / "Remind me later" / "No, thanks"), saying the app is free and open source
 *   - in the browser of an Android phone: a small banner to install the app from Google Play
 *   - on a computer: a card with the QR code of the Google Play page (assets/getapp/<package>.svg, made by
 *     tools/getapp-qr.py) and a button to open it
 *   - nothing in the apps for iPhone, iPad, Mac, Windows and Linux (native/), in the installed web app, on iPhone/iPad, or on small screens of other systems
 * Each project can dress them as its own cards and buttons, in its stylesheet (light and dark): --ga-bg, --ga-fg, --ga-muted,
 * --ga-line, --ga-font, --ga-title-font, --ga-radius, --ga-border, --ga-shadow, --ga-dialog-radius, --ga-dialog-shadow, --ga-icon-radius,
 * --ga-cta-bg, --ga-cta-fg, --ga-cta-radius, --ga-cta-border, --ga-cta-shadow, --ga-later-bg, --ga-later-border, --ga-later-shadow…
 * Its choices stay in localStorage, on this device only. Nothing is loaded from other sites and nothing is sent anywhere.
 */
(function () {
    'use strict';

    const me = document.currentScript;
    if (!me) return;
    const ua = navigator.userAgent || '';
    const app = me.dataset.app || '', play = me.dataset.play || '', accent = me.dataset.accent || '#2563EB';
    if (!app || !/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/.test(play)) return;
    if (/App\/(iOS|Desktop) /.test(ua)) return; // the app for iPhone, iPad, Mac, Windows or Linux (native/): it is already here

    const inApp = /App\/Android/.test(ua);
    const android = /Android/i.test(ua);
    const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
    const lang = (document.documentElement.lang || navigator.language || 'en').slice(0, 2).toLowerCase();
    const T = (all) => all[lang] || all.en;
    const fill = (s) => s.replace('{app}', app);
    const storeUrl = (medium) => 'https://play.google.com/store/apps/details?id=' + encodeURIComponent(play)
        + '&referrer=' + encodeURIComponent('utm_source=illerom&utm_medium=' + medium);

    const get = (k, d) => {
        try {
            const v = localStorage.getItem(k);
            return v == null ? d : JSON.parse(v);
        } catch (e) {
            return d;
        }
    };
    const put = (k, v) => {
        try {
            localStorage.setItem(k, JSON.stringify(v));
        } catch (e) { /* private mode: asked again next time */
        }
    };
    /** The page's own theme when it has one (data-theme), else the system's. */
    const dark = () => {
        const th = document.documentElement.getAttribute('data-theme');
        return th === 'dark' || (th !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    };
    const el = (tag, attrs, ...kids) => {
        const e = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs || {})) {
            if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
            else if (k === 'text') e.textContent = v;
            else e.setAttribute(k, v);
        }
        e.append(...kids.filter(Boolean));
        return e;
    };
    const iconUrl = () => {
        const l = document.querySelector('link[rel="apple-touch-icon"]') || document.querySelector('link[rel="icon"][sizes]') || document.querySelector('link[rel="icon"]');
        return l ? l.href : '';
    };
    let styled = false;
    const style = () => {
        if (styled) return;
        styled = true;
        document.head.append(el('style', {
            text: `
.getapp,.getapp *{box-sizing:border-box}
.getapp{--_ga-bg:#fff;--_ga-fg:#1a1a1a;--_ga-muted:#555;--_ga-line:rgba(0,0,0,.08);font-family:var(--ga-font,inherit);font-size:14px;line-height:1.4;color:var(--ga-fg,var(--_ga-fg))}
.getapp.ga-dark{--_ga-bg:#1f2023;--_ga-fg:#f2f2f2;--_ga-muted:#b5b5b5;--_ga-line:rgba(255,255,255,.1)}
.getapp a:focus-visible,.getapp button:focus-visible{outline:3px solid var(--ga-cta-bg,var(--ga));outline-offset:2px}
.getapp strong,.getapp h2{font-family:var(--ga-title-font,inherit)}
.ga-cta{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 18px;border:var(--ga-cta-border,0);border-radius:var(--ga-cta-radius,12px);background:var(--ga-cta-bg,var(--ga));color:var(--ga-cta-fg,#fff);box-shadow:var(--ga-cta-shadow,none);font:inherit;font-weight:var(--ga-cta-weight,700);text-decoration:none;white-space:nowrap;cursor:pointer;transition:transform .12s,filter .12s}
.ga-cta:hover{filter:brightness(1.05)}
.ga-cta:active{transform:translateY(1px)}
.ga-x{flex:none;width:32px;height:32px;border:0;border-radius:50%;background:transparent;color:var(--ga-muted,var(--_ga-muted));font-size:20px;line-height:1;cursor:pointer}
.ga-x:hover{background:var(--ga-line,var(--_ga-line))}
#getapp-bar{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:99999;display:flex;align-items:center;gap:12px;padding:12px 12px 12px 14px;border:var(--ga-border,0);border-radius:var(--ga-radius,18px);background:var(--ga-bg,var(--_ga-bg));box-shadow:var(--ga-shadow,0 10px 30px rgba(0,0,0,.22),0 0 0 1px var(--ga-line,var(--_ga-line)));animation:ga-up .35s cubic-bezier(.2,.9,.3,1.2)}
#getapp-bar img{width:44px;height:44px;border-radius:var(--ga-icon-radius,11px);flex:none}
#getapp-bar .ga-t{flex:1;min-width:0}
#getapp-bar strong{display:block;font-size:15px}
#getapp-bar span{display:block;color:var(--ga-muted,var(--_ga-muted));font-size:13px}
#getapp-bar .ga-cta{min-height:40px;padding:0 14px}
#getapp-bar .ga-x{margin:-24px -4px 0 -6px}
#getapp-card{position:fixed;right:20px;bottom:20px;z-index:99999;width:340px;padding:16px;border:var(--ga-border,0);border-radius:var(--ga-radius,20px);background:var(--ga-bg,var(--_ga-bg));box-shadow:var(--ga-shadow,0 18px 50px rgba(0,0,0,.25),0 0 0 1px var(--ga-line,var(--_ga-line)));animation:ga-up .35s cubic-bezier(.2,.9,.3,1.2)}
#getapp-card header{display:flex;align-items:center;gap:10px;margin-bottom:12px}
#getapp-card header img{width:36px;height:36px;border-radius:var(--ga-icon-radius,9px)}
#getapp-card header strong{flex:1;font-size:15px;line-height:1.25}
#getapp-card .ga-row{display:flex;gap:14px;align-items:center}
#getapp-card .ga-qr{flex:none;box-sizing:content-box;width:116px;height:116px;padding:1px;border:var(--ga-qr-border,0);border-radius:var(--ga-qr-radius,12px);background:#fff;box-shadow:0 0 0 1px var(--ga-line,var(--_ga-line))}
#getapp-card .ga-qr img{display:block;width:100%;height:100%;image-rendering:pixelated}
#getapp-card p{margin:0 0 12px;color:var(--ga-muted,var(--_ga-muted));font-size:13px}
#getapp-card .ga-cta{width:100%;min-height:40px;font-size:13px;padding:0 12px}
#getapp-review{position:fixed;inset:0;z-index:99999;display:grid;place-items:end center;padding:16px;padding-bottom:calc(16px + env(safe-area-inset-bottom));background:var(--ga-shade,rgba(10,12,16,.45));animation:ga-fade .2s}
#getapp-review .ga-box{width:min(100%,420px);padding:22px 20px 14px;border:var(--ga-border,0);border-radius:var(--ga-dialog-radius,var(--ga-radius,24px));background:var(--ga-bg,var(--_ga-bg));box-shadow:var(--ga-dialog-shadow,0 24px 60px rgba(0,0,0,.35));text-align:center;animation:ga-up .3s cubic-bezier(.2,.9,.3,1.2)}
#getapp-review img{width:64px;height:64px;border-radius:var(--ga-icon-radius,16px);box-shadow:0 6px 18px rgba(0,0,0,.18)}
#getapp-review .ga-stars{margin:10px 0 2px;color:var(--ga-stars,#F5A623);font-size:22px;letter-spacing:4px}
#getapp-review h2{margin:6px 0 8px;font-size:var(--ga-title-size,20px);line-height:1.25}
#getapp-review p{margin:0 0 18px;color:var(--ga-muted,var(--_ga-muted));font-size:14.5px}
#getapp-review .ga-cta{width:100%;min-height:48px;font-size:16px}
#getapp-review .ga-later{display:block;width:100%;min-height:44px;margin-top:8px;border:var(--ga-later-border,1.5px solid var(--ga-line,var(--_ga-line)));border-radius:var(--ga-cta-radius,12px);background:var(--ga-later-bg,transparent);color:var(--ga-fg,var(--_ga-fg));box-shadow:var(--ga-later-shadow,none);font:inherit;font-weight:600;cursor:pointer}
#getapp-review .ga-never{display:inline-block;margin-top:10px;padding:8px;border:0;background:none;color:var(--ga-muted,var(--_ga-muted));font:inherit;font-size:13px;text-decoration:underline;cursor:pointer}
@media (min-height:560px){#getapp-review{place-items:center}}
@keyframes ga-up{from{transform:translateY(30px);opacity:0}}
@keyframes ga-fade{from{opacity:0}}
@media (prefers-reduced-motion:reduce){#getapp-bar,#getapp-card,#getapp-review,#getapp-review .ga-box{animation:none}}`
        }));
    };
    const frame = (node) => {
        node.classList.add('getapp');
        if (dark()) node.classList.add('ga-dark');
        node.style.setProperty('--ga', accent);
        return node;
    };
    /** Shown a moment after the page is ready, so it never covers what the page shows first. */
    const soon = (fn, ms) => {
        const go = () => setTimeout(fn, ms);
        if (document.readyState === 'complete') go(); else addEventListener('load', go, {once: true});
    };

    // ------------------------------------------------------------------ inside the Android app: a review on Google Play
    if (inApp) {
        const KEY = 'getapp.review.' + play, now = Date.now();
        const s = get(KEY, {});
        if (!s.first) s.first = now;
        if (now - (s.last || 0) > 30 * 60e3) s.uses = (s.uses || 0) + 1; // a new use after half an hour away
        s.last = now;
        put(KEY, s);
        // Asked once the app has been used 5 times over at least 3 days; "later" asks again 3 uses and 10 days on
        const due = !s.done && s.uses >= (s.after || 5) && now - s.first >= 3 * 864e5 && now >= (s.next || 0);
        if (!due) return;
        const TEXT = {
            en: ['Enjoying {app}?', '{app} is free, open source and ad-free. A quick review on Google Play takes a few seconds and helps more people discover it.', 'Leave a review', 'Remind me later', 'No, thanks'],
            it: ['Ti piace {app}?', '{app} è gratuita, open source e senza pubblicità. Una recensione su Google Play richiede pochi secondi e aiuta altre persone a scoprirla.', 'Lascia una recensione', 'Ricordamelo più tardi', 'No, grazie'],
            es: ['¿Te gusta {app}?', '{app} es gratuita, de código abierto y sin anuncios. Una reseña en Google Play lleva pocos segundos y ayuda a que más personas la descubran.', 'Dejar una reseña', 'Recuérdamelo más tarde', 'No, gracias'],
            fr: ['Tu aimes {app} ?', '{app} est gratuite, open source et sans publicité. Un avis sur Google Play ne prend que quelques secondes et aide d’autres personnes à la découvrir.', 'Laisser un avis', 'Me le rappeler plus tard', 'Non, merci'],
            de: ['Gefällt dir {app}?', '{app} ist kostenlos, Open Source und werbefrei. Eine Bewertung bei Google Play dauert nur ein paar Sekunden und hilft, sie bekannter zu machen.', 'Bewertung schreiben', 'Später erinnern', 'Nein, danke'],
            pt: ['Está curtindo o {app}?', 'O {app} é gratuito, de código aberto e sem anúncios. Uma avaliação no Google Play leva poucos segundos e ajuda mais pessoas a descobri-lo.', 'Avaliar', 'Lembrar mais tarde', 'Não, obrigado'],
            zh: ['喜欢 {app} 吗？', '{app} 免费、开源、无广告。在 Google Play 上写个评价只需几秒钟，还能帮助更多人发现它。', '去评价', '稍后提醒我', '不用了，谢谢'],
            ru: ['Нравится {app}?', '{app} — бесплатное приложение с открытым кодом и без рекламы. Отзыв в Google Play займёт пару секунд и поможет другим его найти.', 'Оставить отзыв', 'Напомнить позже', 'Нет, спасибо'],
            ar: ['هل يعجبك {app}؟', '{app} مجاني ومفتوح المصدر وبلا إعلانات. تقييم سريع على Google Play يستغرق ثوانيَ قليلة ويساعد المزيد من الناس على اكتشافه.', 'اكتب تقييمًا', 'ذكّرني لاحقًا', 'لا، شكرًا'],
        };
        const [title, text, rate, later, never] = T(TEXT);
        // Never over another dialog of the page (a game, a sign-in…): it waits for a free moment, up to two minutes
        const busy = () => document.visibilityState !== 'visible'
            || [...document.querySelectorAll('[role="dialog"],[aria-modal="true"],dialog[open],.gk-modal,.modal:not(.hidden)')].some((d) => d.offsetParent || d.open);
        let tries = 0;
        const ask = () => {
            if (document.getElementById('getapp-review')) return;
            if (busy()) {
                if (++tries < 24) setTimeout(ask, 5000);
                return;
            }
            style();
            const close = (how) => {
                const st = get(KEY, {});
                if (how === 'later') {
                    st.next = Date.now() + 10 * 864e5;
                    st.after = (st.uses || 0) + 3;
                } else {
                    st.done = how; // 'rated' or 'never': not asked again
                }
                put(KEY, st);
                wrap.remove();
                removeEventListener('keydown', esc, true);
            };
            const esc = (e) => {
                if (e.key === 'Escape') close('later');
            };
            const icon = iconUrl();
            const box = el('div', {class: 'ga-box'},
                icon ? el('img', {src: icon, alt: ''}) : null,
                el('div', {class: 'ga-stars', 'aria-hidden': 'true', text: '★★★★★'}),
                el('h2', {id: 'getapp-review-t', text: fill(title)}),
                el('p', {text: fill(text)}),
                // The app opens links to other sites outside itself: this one opens the Play Store on the app's page
                el('a', {class: 'ga-cta', href: storeUrl('review_prompt'), target: '_blank', rel: 'noopener', text: rate, on: {click: () => setTimeout(() => close('rated'), 0)}}),
                el('button', {class: 'ga-later', type: 'button', text: later, on: {click: () => close('later')}}),
                el('button', {class: 'ga-never', type: 'button', text: never, on: {click: () => close('never')}}));
            const wrap = frame(el('div', {id: 'getapp-review', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'getapp-review-t'}, box));
            wrap.addEventListener('click', (e) => {
                if (e.target === wrap) close('later');
            });
            addEventListener('keydown', esc, true);
            document.body.append(wrap);
            box.querySelector('.ga-cta').focus({preventScroll: true});
        };
        soon(ask, 4000);
        return;
    }

    if (standalone) return; // the installed web app: already "installed"

    // ------------------------------------------------------------------ the browser of an Android phone: install the app
    if (android) {
        const KEY = 'getapp.' + play;
        if (Date.now() < Number(get(KEY, 0))) return;
        const TEXT = {
            en: ['Better in the app', '{app} for Android: faster, full screen and always at hand.', 'Install', 'Not now'],
            it: ['Meglio nell’app', '{app} per Android: più veloce, a tutto schermo e sempre a portata di mano.', 'Installa', 'Non ora'],
            es: ['Mejor en la app', '{app} para Android: más rápida, a pantalla completa y siempre a mano.', 'Instalar', 'Ahora no'],
            fr: ['Mieux dans l’appli', '{app} pour Android : plus rapide, en plein écran et toujours à portée de main.', 'Installer', 'Pas maintenant'],
            de: ['Besser in der App', '{app} für Android: schneller, im Vollbild und immer zur Hand.', 'Installieren', 'Nicht jetzt'],
            pt: ['Melhor no app', '{app} para Android: mais rápido, em tela cheia e sempre à mão.', 'Instalar', 'Agora não'],
            zh: ['用应用更好', '{app} Android 版：更快、全屏、随时可用。', '安装', '以后再说'],
            ru: ['В приложении удобнее', '{app} для Android: быстрее, на весь экран и всегда под рукой.', 'Установить', 'Не сейчас'],
            ar: ['أفضل في التطبيق', '{app} لأندرويد: أسرع، بملء الشاشة ودائمًا في متناول يدك.', 'تثبيت', 'ليس الآن'],
        };
        const [title, text, install, later] = T(TEXT);
        soon(() => {
            if (document.getElementById('getapp-bar')) return;
            style();
            const hide = (days) => {
                put(KEY, Date.now() + days * 864e5);
                bar.remove();
            };
            const icon = iconUrl();
            const bar = frame(el('aside', {id: 'getapp-bar', 'aria-label': title},
                icon ? el('img', {src: icon, alt: ''}) : null,
                el('div', {class: 'ga-t'}, el('strong', {text: title}), el('span', {text: fill(text)})),
                // Straight to the app's page in the Play Store (Android opens it in the Play Store app)
                el('a', {class: 'ga-cta', href: storeUrl('web_banner'), target: '_blank', rel: 'noopener', text: install, on: {click: () => hide(90)}}),
                el('button', {class: 'ga-x', type: 'button', 'aria-label': later, title: later, text: '×', on: {click: () => hide(30)}})));
            document.body.append(bar);
        }, 1800);
        return;
    }

    // ------------------------------------------------------------------ a computer: the QR code of the Play page
    if (ios || !matchMedia('(pointer: fine)').matches || innerWidth < 900) return;
    const KEY = 'getapp.desk.' + play;
    if (Date.now() < Number(get(KEY, 0))) return;
    const TEXT = {
        en: ['{app} on your phone too', 'Scan the code with your phone’s camera to get the free Android app from Google Play.', 'Open Google Play', 'Close'],
        it: ['{app} anche sul telefono', 'Inquadra il codice con la fotocamera del telefono per scaricare gratis l’app Android da Google Play.', 'Apri Google Play', 'Chiudi'],
        es: ['{app} también en tu móvil', 'Escanea el código con la cámara del móvil para descargar gratis la app de Android en Google Play.', 'Abrir Google Play', 'Cerrar'],
        fr: ['{app} aussi sur ton téléphone', 'Scanne le code avec l’appareil photo de ton téléphone pour télécharger gratuitement l’appli Android sur Google Play.', 'Ouvrir Google Play', 'Fermer'],
        de: ['{app} auch auf dem Handy', 'Scanne den Code mit der Handykamera, um die kostenlose Android-App bei Google Play zu laden.', 'Google Play öffnen', 'Schließen'],
        pt: ['{app} também no celular', 'Aponte a câmera do celular para o código e baixe grátis o app Android no Google Play.', 'Abrir o Google Play', 'Fechar'],
        zh: ['手机上也能玩 {app}', '用手机相机扫描二维码，即可从 Google Play 免费获取 Android 应用。', '打开 Google Play', '关闭'],
        ru: ['{app} и на телефоне', 'Наведи камеру телефона на код, чтобы бесплатно скачать приложение для Android из Google Play.', 'Открыть Google Play', 'Закрыть'],
        ar: ['{app} على هاتفك أيضًا', 'امسح الرمز بكاميرا هاتفك لتحصل على تطبيق أندرويد مجانًا من Google Play.', 'افتح Google Play', 'إغلاق'],
    };
    const [title, text, open, close] = T(TEXT);
    soon(() => {
        if (document.getElementById('getapp-card')) return;
        style();
        const hide = (days) => {
            put(KEY, Date.now() + days * 864e5);
            card.remove();
        };
        const icon = iconUrl();
        const qr = new URL('getapp/' + play + '.svg', me.src).href;
        const card = frame(el('aside', {id: 'getapp-card', 'aria-label': fill(title)},
            el('header', {}, icon ? el('img', {src: icon, alt: ''}) : null, el('strong', {text: fill(title)}),
                el('button', {class: 'ga-x', type: 'button', 'aria-label': close, title: close, text: '×', on: {click: () => hide(30)}})),
            el('div', {class: 'ga-row'},
                el('div', {class: 'ga-qr'}, el('img', {src: qr, alt: 'QR code: Google Play – ' + app, width: '116', height: '116'})),
                el('div', {}, el('p', {text: text}),
                    el('a', {class: 'ga-cta', href: storeUrl('web_desktop'), target: '_blank', rel: 'noopener', text: open, on: {click: () => hide(90)}})))));
        document.body.append(card);
    }, 4000);
})();
