/*
 * ThinkHop — what the game does by itself when it is installed on a phone or a tablet (../assets/installed.js marks the
 * page with html[data-installed]). In a browser only IN_APP is read, and nothing here runs.
 */
(function () {
    'use strict';

    const IN_APP = !!document.documentElement.dataset.installed;
    /** The bar goes to the side and the question beside its answers: tablets and phones in landscape. */
    const SIDE = matchMedia('(min-width: 640px) and (orientation: landscape)');

    // ---------- the back gesture ----------
    // What is open over the first screen (a tab, a game, a window) is a layer: each one is a step of the history of the
    // browser, so the back gesture closes the one on top and never leaves the app from there.
    const layers = [];
    let moving = false;

    function sync() {
        if (moving) return;
        const at = (history.state && history.state.layers) || 0;
        if (layers.length < at) {
            moving = true;
            history.go(layers.length - at);
        } else for (let i = at + 1; i <= layers.length; i++) history.pushState({layers: i}, '');
    }

    /** Something opened: close() is called when one goes back. The function returned tells that it was closed in another way. */
    function layer(close) {
        if (!IN_APP) return () => null;
        const me = {close};
        layers.push(me);
        setTimeout(sync); // a window that closes while the next one opens: one step, not two
        return () => {
            const i = layers.indexOf(me);
            if (i < 0) return;
            layers.splice(i, 1);
            setTimeout(sync);
        };
    }

    /** Pulling a sheet down closes it. `box` scrolls: it follows the finger only from its top. */
    function pull(box, close) {
        let from = null, by = 0;
        box.addEventListener('touchstart', e => {
            from = e.touches.length === 1 && box.scrollTop <= 0 && !e.target.closest('textarea, input, .av-grid, .report-list') ? e.touches[0].clientY : null;
            by = 0;
        }, {passive: true});
        box.addEventListener('touchmove', e => {
            if (from === null) return;
            by = e.touches[0].clientY - from;
            if (by <= 0 || box.scrollTop > 0) {
                if (by < -4) from = null; // it is being read, not closed
                box.style.transform = '';
                return;
            }
            e.preventDefault();
            box.style.transition = 'none';
            box.style.transform = `translateY(${by}px)`;
        }, {passive: false});
        box.addEventListener('touchend', () => {
            if (from === null) return;
            from = null;
            box.style.transition = '';
            if (by > 90) return close();
            box.style.transform = '';
        });
    }

    window.ThinkHopShell = {IN_APP, SIDE, layer, pull, depth: () => layers.length};
    if (!IN_APP) return;

    addEventListener('popstate', () => {
        if (moving) {
            moving = false;
            return sync();
        }
        const at = (history.state && history.state.layers) || 0;
        while (layers.length > at) layers.pop().close();
    });
    sync(); // the page was loaded again with something open

    // iOS lays the keyboard over the page: the app takes what is left, so the field and its button stay in sight
    const view = window.visualViewport;
    if (view) view.addEventListener('resize', () => {
        const over = innerHeight - view.height > 100;
        if (over) document.documentElement.style.setProperty('--app-h', Math.round(view.height) + 'px');
        else document.documentElement.style.removeProperty('--app-h');
        if (over) scrollTo(0, 0);
        setTimeout(() => {
            const at = document.activeElement;
            if (document.documentElement.hasAttribute('data-keyboard') && at.matches('input, textarea')) at.scrollIntoView({block: 'center'});
        }, 60);
    });
})();
