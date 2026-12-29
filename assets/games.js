/*
 * The other games of Illerom, from inside each one (as the grid of SavOffice does for its apps): a small "Games" button at
 * the top of the game's first screen opens the list of the games and the way to Illerom. Each game adds, before </body>:
 *   <script src="../assets/games.js" data-current="chess" data-home="#screen-lobby.active" defer></script>
 * data-place="left": at the top left instead of the top centre, for a game whose own controls fill the middle.
 * data-home: the element of the game's first screen; the button shows only while it is there and visible, so it never sits
 * over a board. Not shown inside the Android apps (their user agent says App/Android) or in the installed web app: there a
 * link to another game could only open inside the same window. Plain script, nothing loaded from other sites.
 */
(function () {
    'use strict';

    const me = document.currentScript;
    if (!me) return;
    if (/App\/Android/.test(navigator.userAgent || '')) return;
    if (['standalone', 'fullscreen', 'minimal-ui'].some((m) => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true) return;
    const current = me.dataset.current || '', homeSel = me.dataset.home || '', left = me.dataset.place === 'left';

    // the games of Illerom (data/projects.php, cat "games"): folder, name, what it is
    const GAMES = [
        ['chess', 'Chess', {en: 'Board game', it: 'Scacchi', es: 'Ajedrez', fr: 'Échecs', de: 'Schach'}],
        ['sudoku', 'Sudoku', {en: 'Number puzzle', it: 'Rompicapo di numeri', es: 'Rompecabezas de números', fr: 'Casse-tête de chiffres', de: 'Zahlenrätsel'}],
        ['thinkhop', 'ThinkHop', {en: 'Logic levels', it: 'Livelli di logica', es: 'Niveles de lógica', fr: 'Niveaux de logique', de: 'Logik-Level'}],
        ['prism-mine', 'Prism Mine', {en: 'Light and gems', it: 'Luce e gemme', es: 'Luz y gemas', fr: 'Lumière et gemmes', de: 'Licht und Edelsteine'}],
        ['letterhop', 'LetterHop', {en: 'Word ladder', it: 'Scala di parole', es: 'Escalera de palabras', fr: 'Échelle de mots', de: 'Wortleiter'}],
        ['sea-battle', 'Sea Battle', {en: 'Naval battle', it: 'Battaglia navale', es: 'Batalla naval', fr: 'Bataille navale', de: 'Schiffe versenken'}],
        ['dischop', 'DiscHop', {en: 'Four in a row', it: 'Quattro in fila', es: 'Cuatro en raya', fr: 'Quatre à la suite', de: 'Vier in einer Reihe'}],
        ['faceguess', 'FaceGuess', {en: 'Mystery faces', it: 'Volti misteriosi', es: 'Caras misteriosas', fr: 'Visages mystère', de: 'Geheime Gesichter'}],
        ['forkville', 'Forkville', {en: 'Cooking town', it: 'Città in cucina', es: 'Ciudad en la cocina', fr: 'Ville en cuisine', de: 'Kochstadt'}],
        ['jigsaw', 'Jigsaw', {en: 'Jigsaw puzzles', it: 'Puzzle', es: 'Rompecabezas', fr: 'Puzzles', de: 'Puzzles'}],
    ];
    const TEXT = {
        en: ['Games', 'The games of Illerom', 'All the games on Illerom', 'Free, open, no ads', 'Close'],
        it: ['Giochi', 'I giochi di Illerom', 'Tutti i giochi su Illerom', 'Liberi, aperti, senza pubblicità', 'Chiudi'],
        es: ['Juegos', 'Los juegos de Illerom', 'Todos los juegos en Illerom', 'Libres, abiertos, sin anuncios', 'Cerrar'],
        fr: ['Jeux', 'Les jeux d’Illerom', 'Tous les jeux sur Illerom', 'Libres, ouverts, sans publicité', 'Fermer'],
        de: ['Spiele', 'Die Spiele von Illerom', 'Alle Spiele auf Illerom', 'Frei, offen, ohne Werbung', 'Schließen'],
    };
    const lang = () => {
        const l = (document.documentElement.lang || navigator.language || 'en').slice(0, 2).toLowerCase();
        return TEXT[l] ? l : 'en';
    };
    const base = new URL('../', me.src); // the games live in folders next to each other: ../chess/, ../sudoku/ …
    const dark = () => {
        const th = document.documentElement.getAttribute('data-theme');
        return th === 'dark' || (th !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    };
    // The name of Illerom, as the logo rules ask (illerom.eu/logos): the official file, never retyped or recoloured, the one
    // for light or dark backgrounds after the panel's own background, at least 12 px tall with half its height free around it
    const NAME = (onDark) => new URL('assets/brand/illerom-name' + (onDark ? '-dark' : '') + '.svg', base).href;
    const isDarkBg = (el) => {
        const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
        if (!m || (m.length > 3 && +m[3] === 0)) return dark();
        const [r, g, b] = m.slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.18; // the name in #2A1430 or #F3ECF7, whichever stands out more
    };
    const GRID = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="5" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="12" cy="19" r="2"/><circle cx="19" cy="19" r="2"/></svg>';

    // Each game can dress the button and the panel as its own controls (in its stylesheet, light and dark):
    //   --ilg-bg, --ilg-fg, --ilg-muted, --ilg-line, --ilg-pop, --ilg-hover, --ilg-cur, --ilg-accent, --ilg-font, --ilg-title-font,
    //   --ilg-btn-radius, --ilg-btn-border, --ilg-btn-shadow, --ilg-btn-weight, --ilg-btn-h, --ilg-btn-blur,
    //   --ilg-pop-radius, --ilg-pop-border, --ilg-pop-shadow, --ilg-tile-radius
    // Whatever a game leaves out falls back to a neutral look (the --_ilg-* below). The icons of the games and the name of
    // Illerom are logos: shown as they are, never cropped, rounded, recoloured or shadowed (illerom.eu/logos).
    const css = `
.ilg,.ilg *{box-sizing:border-box}
.ilg{--_ilg-bg:rgba(255,255,255,.92);--_ilg-pop:#fff;--_ilg-fg:#1d1f24;--_ilg-muted:#6b7080;--_ilg-line:rgba(0,0,0,.1);--_ilg-hover:rgba(0,0,0,.05);--_ilg-cur:rgba(0,0,0,.07);font-family:var(--ilg-font,inherit);color:var(--ilg-fg,var(--_ilg-fg))}
.ilg.ilg-dark{--_ilg-bg:rgba(30,32,38,.9);--_ilg-pop:#1e2026;--_ilg-fg:#f0f1f4;--_ilg-muted:#a6abb8;--_ilg-line:rgba(255,255,255,.12);--_ilg-hover:rgba(255,255,255,.06);--_ilg-cur:rgba(255,255,255,.1)}
#ilg-btn{position:absolute;top:calc(14px + env(safe-area-inset-top));left:50%;z-index:40;transform:translateX(-50%);display:inline-flex;align-items:center;gap:7px;height:var(--ilg-btn-h,36px);padding:0 13px 0 11px;border:var(--ilg-btn-border,1px solid var(--ilg-line,var(--_ilg-line)));border-radius:var(--ilg-btn-radius,999px);background:var(--ilg-bg,var(--_ilg-bg));-webkit-backdrop-filter:var(--ilg-btn-blur,blur(8px));backdrop-filter:var(--ilg-btn-blur,blur(8px));box-shadow:var(--ilg-btn-shadow,0 2px 10px rgba(0,0,0,.08));color:var(--ilg-fg,var(--_ilg-fg));font-family:var(--ilg-font,inherit);font-size:13px;font-weight:var(--ilg-btn-weight,600);line-height:1;cursor:pointer;transition:transform .12s,box-shadow .12s}
#ilg-btn:hover{box-shadow:var(--ilg-btn-shadow-hover,0 4px 14px rgba(0,0,0,.14))}
#ilg-btn svg{width:15px;height:15px;fill:currentColor;opacity:.75}
#ilg-btn[hidden]{display:none}
#ilg-btn:focus-visible,#ilg-pop a:focus-visible,#ilg-pop button:focus-visible{outline:3px solid var(--ilg-accent,#6b7cff);outline-offset:2px}
#ilg-pop{position:absolute;top:calc(58px + env(safe-area-inset-top));left:50%;z-index:100001;max-height:calc(100vh - 80px);overflow-y:auto;overscroll-behavior:contain;transform:translateX(-50%);width:min(380px,calc(100vw - 24px));padding:14px 12px 10px;border:var(--ilg-pop-border,0);border-radius:var(--ilg-pop-radius,20px);background:var(--ilg-pop,var(--_ilg-pop));box-shadow:var(--ilg-pop-shadow,0 20px 50px rgba(0,0,0,.25),0 0 0 1px var(--ilg-line,var(--_ilg-line)));animation:ilg-in .18s ease-out}
#ilg-pop header{display:flex;align-items:center;gap:8px;padding:0 4px 10px}
#ilg-pop header strong{flex:1;font-family:var(--ilg-title-font,inherit);font-size:15px}
#ilg-pop header button{width:30px;height:30px;border:0;border-radius:50%;background:transparent;color:var(--ilg-muted,var(--_ilg-muted));font-size:20px;line-height:1;cursor:pointer}
#ilg-pop header button:hover{background:var(--ilg-hover,var(--_ilg-hover))}
#ilg-pop .ilg-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--ilg-grid-gap,2px)}
#ilg-pop .ilg-g{display:grid;justify-items:center;align-content:start;gap:5px;padding:10px 4px 9px;border:var(--ilg-tile-border,0);border-radius:var(--ilg-tile-radius,14px);color:inherit;text-decoration:none;text-align:center;line-height:1.2}
#ilg-pop .ilg-g:hover{background:var(--ilg-hover,var(--_ilg-hover))}
#ilg-pop .ilg-g[aria-current]{background:var(--ilg-cur,var(--_ilg-cur));box-shadow:var(--ilg-cur-shadow,none)}
#ilg-pop .ilg-g img{width:42px;height:42px;object-fit:contain}
#ilg-pop .ilg-g b{font-size:12.5px;font-weight:var(--ilg-name-weight,650);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#ilg-pop .ilg-g small{font-size:10.5px;color:var(--ilg-muted,var(--_ilg-muted));max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#ilg-pop footer{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:8px;padding:10px 4px 2px;border-top:1px solid var(--ilg-line,var(--_ilg-line));font-size:12px}
#ilg-pop footer span{display:inline-flex;align-items:center;gap:8px;min-width:0;color:var(--ilg-muted,var(--_ilg-muted))}
#ilg-pop footer span img{display:block;width:auto;height:13px;margin:7px 0;flex:none}
#ilg-pop footer a{color:var(--ilg-link,inherit);font-weight:650;text-decoration:none;white-space:nowrap}
#ilg-pop footer a:hover{text-decoration:underline}
#ilg-shade{position:fixed;inset:0;z-index:100000;background:rgba(10,12,16,.35);animation:ilg-fade .18s}
#ilg-btn.ilg-left{left:calc(14px + env(safe-area-inset-left));transform:none}
#ilg-pop.ilg-left{left:calc(14px + env(safe-area-inset-left));transform:none;animation-name:ilg-in-l}
@keyframes ilg-in-l{from{opacity:0;transform:translateY(-6px)}}
@media (max-width:520px){
  #ilg-pop,#ilg-pop.ilg-left{position:fixed;top:auto;bottom:0;left:0;right:0;transform:none;width:auto;max-height:86vh;border-bottom:0;border-left-width:0;border-right-width:0;border-radius:var(--ilg-pop-radius,22px) var(--ilg-pop-radius,22px) 0 0;padding-bottom:calc(12px + env(safe-area-inset-bottom));animation:ilg-up .22s cubic-bezier(.2,.9,.3,1.1);animation-name:ilg-up}
}
@keyframes ilg-in{from{opacity:0;transform:translate(-50%,-6px)}}
@keyframes ilg-up{from{transform:translateY(40px);opacity:0}}
@keyframes ilg-fade{from{opacity:0}}
@media (prefers-reduced-motion:reduce){#ilg-pop,#ilg-shade{animation:none}}`;

    let btn = null, pop = null, shade = null;

    function close() {
        pop?.remove();
        shade?.remove();
        pop = shade = null;
        btn?.setAttribute('aria-expanded', 'false');
        removeEventListener('keydown', onKey, true);
    }

    function onKey(e) {
        if (e.key === 'Escape') {
            e.stopPropagation();
            close();
            btn?.focus();
        }
    }

    function open() {
        if (pop) return close();
        const L = lang(), [, title, all, note, closeT] = TEXT[L];
        pop = document.createElement('div');
        pop.id = 'ilg-pop';
        pop.className = 'ilg' + (dark() ? ' ilg-dark' : '') + (left ? ' ilg-left' : '');
        pop.setAttribute('role', 'dialog');
        pop.setAttribute('aria-label', title);
        const head = document.createElement('header');
        const h = document.createElement('strong');
        h.textContent = title;
        const x = document.createElement('button');
        x.type = 'button';
        x.textContent = '×';
        x.title = closeT;
        x.setAttribute('aria-label', closeT);
        x.addEventListener('click', close);
        head.append(h, x);
        const grid = document.createElement('div');
        grid.className = 'ilg-grid';
        for (const [id, name, what] of GAMES) {
            const a = document.createElement('a');
            a.className = 'ilg-g';
            a.href = new URL(id + '/', base).href;
            if (id === current) {
                a.setAttribute('aria-current', 'page');
                a.addEventListener('click', (e) => {
                    e.preventDefault();
                    close();
                });
            }
            const img = document.createElement('img');
            img.src = new URL(id + '/icons/favicon.svg', base).href;
            img.alt = '';
            img.loading = 'lazy';
            const b = document.createElement('b');
            b.textContent = name;
            const s = document.createElement('small');
            s.textContent = what[L] || what.en;
            a.title = name + ' · ' + s.textContent;
            a.append(img, b, s);
            grid.append(a);
        }
        const foot = document.createElement('footer');
        const n = document.createElement('span');
        const mark = document.createElement('img');
        mark.alt = 'Illerom';
        mark.width = 59; // 454 × 100, at 13 px tall
        mark.height = 13;
        n.append(mark, note);
        const link = document.createElement('a');
        link.href = new URL('?cat=games', base).href;
        link.textContent = all + ' →';
        foot.append(n, link);
        pop.append(head, grid, foot);
        // on a phone a sheet from the bottom over a shade; on a wider screen a panel under the button
        if (matchMedia('(max-width: 520px)').matches) {
            shade = document.createElement('div');
            shade.id = 'ilg-shade';
            shade.addEventListener('click', close);
            document.body.append(shade);
        }
        document.body.append(pop);
        mark.src = NAME(isDarkBg(pop)); // after it is in the page, so the game's own background is known
        btn.setAttribute('aria-expanded', 'true');
        addEventListener('keydown', onKey, true);
        (pop.querySelector('[aria-current]') || pop.querySelector('a')).focus({preventScroll: true});
    }

    function build() {
        if (btn) return;
        document.head.append(Object.assign(document.createElement('style'), {textContent: css}));
        btn = document.createElement('button');
        btn.id = 'ilg-btn';
        btn.type = 'button';
        btn.setAttribute('aria-haspopup', 'dialog');
        btn.setAttribute('aria-expanded', 'false');
        btn.addEventListener('click', open);
        document.body.append(btn);
        // a click outside the panel (on a wide screen, where there is no shade) closes it
        document.addEventListener('click', (e) => {
            if (pop && !pop.contains(e.target) && !btn.contains(e.target) && !shade) close();
        }, true);
    }

    // shown only on the first screen of the game, in its language and theme of the moment
    let queued = false;
    function update() {
        queued = false;
        const home = homeSel ? document.querySelector(homeSel) : document.body;
        const on = !!home && home.offsetParent !== null && !document.querySelector('.gk-modal');
        if (!on) {
            if (btn) btn.hidden = true;
            if (pop) close();
            return;
        }
        build();
        const [label] = TEXT[lang()];
        if (btn.dataset.l !== label + dark()) {
            btn.dataset.l = label + dark();
            btn.innerHTML = GRID;
            btn.append(label);
            btn.title = TEXT[lang()][1];
            btn.className = 'ilg' + (dark() ? ' ilg-dark' : '') + (left ? ' ilg-left' : '');
        }
        btn.hidden = false;
    }
    const soon = () => {
        if (!queued) {
            queued = true;
            setTimeout(update, 60); // a timer, not a frame: also right after a change in a tab in the background
        }
    };
    const start = () => {
        update();
        new MutationObserver(soon).observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'style']});
        new MutationObserver(soon).observe(document.documentElement, {attributes: true, attributeFilter: ['lang', 'data-theme']});
        matchMedia('(prefers-color-scheme: dark)').addEventListener('change', soon);
    };
    if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start, {once: true}); else start();
})();
