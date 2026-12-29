/**
 * MyCurriculum — what the app does by itself when it is installed on a phone or a tablet (../assets/installed.js marks the
 * page with html[data-installed]). In a browser nothing here runs, except for the few constants the app reads.
 */

export const IN_APP = !!document.documentElement.dataset.installed;
/** The preview fits beside the form: tablets in landscape. */
export const WIDE = matchMedia('(min-width: 1000px)');
/** The list of the parts of the CV fits beside the open one: tablets in portrait, phones in landscape. */
export const SPLIT = matchMedia('(min-width: 700px) and (max-width: 999.98px)');

// ---------------------------------------------------------------- the back gesture

/**
 * What is open over the first screen (an inner screen, a section, a window, a menu) is a layer: each one is a step of the
 * history of the browser, so the back gesture closes the one on top and never leaves the app from there.
 */
const layers = [];
let moving = false;

function sync() {
    if (moving) return;
    const at = history.state?.layers || 0;
    if (layers.length < at) {
        moving = true;
        history.go(layers.length - at);
    } else for (let i = at + 1; i <= layers.length; i++) history.pushState({layers: i}, '');
}

/** Something opened: close() is called when one goes back. The function returned tells that it was closed in another way. */
export function layer(close) {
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

if (IN_APP) {
    addEventListener('popstate', () => {
        if (moving) {
            moving = false;
            return sync();
        }
        const at = history.state?.layers || 0;
        while (layers.length > at) layers.pop().close();
    });
    sync(); // the page was loaded again with something open

    // the windows, the menus and the choices of SavComponents
    const open = new WeakMap();
    addEventListener('sav-show', (e) => {
        const el = e.target;
        if (e.defaultPrevented || typeof el.hide !== 'function' || el.matches('sav-tooltip, sav-alert') || open.has(el)) return;
        open.set(el, layer(() => {
            open.delete(el);
            el.hide();
        }));
    });
    addEventListener('sav-hide', (e) => {
        open.get(e.target)?.();
        open.delete(e.target);
    });
    // the windows of ../identity/, which are plain dialogs
    new MutationObserver((all) => {
        for (const m of all) for (const el of m.addedNodes) {
            if (el.localName !== 'dialog') continue;
            const done = layer(() => el.close());
            el.addEventListener('close', done);
        }
    }).observe(document.body, {childList: true});

    // "Done" on the keyboard closes it: these fields are saved while they are written, there is nothing to send
    addEventListener('keydown', (e) => {
        const el = e.composedPath()[0];
        if (e.key === 'Enter' && !e.isComposing && el.localName === 'input' && !e.target.closest('form')) el.blur();
    });

    // the bar with the clock has the colour of the bar under it
    const colour = document.querySelector('meta[name="theme-color"]');
    const dark = matchMedia('(prefers-color-scheme: dark)');
    const paint = () => (colour.content = getComputedStyle(document.body).backgroundColor);
    dark.addEventListener('change', paint);
    paint();
}

if (IN_APP && window.visualViewport) {
    // iOS lays the keyboard over the page: the app takes what is left, so its bar stays and the field is in sight
    const view = window.visualViewport;
    view.addEventListener('resize', () => {
        const over = innerHeight - view.height > 100;
        over ? document.documentElement.style.setProperty('--app-h', Math.round(view.height) + 'px') : document.documentElement.style.removeProperty('--app-h');
        if (!over) return;
        scrollTo(0, 0);
        setTimeout(() => document.activeElement?.scrollIntoView?.({block: 'nearest'}), 60);
    });
}

// ---------------------------------------------------------------- two fingers on the preview

/**
 * The sheet of the preview grows under two fingers, or with two taps, and is moved with one: the page around it stays as it is.
 * get() and set(zoom) read and write how much; box scrolls.
 */
export function pinch(box, get, set) {
    const MAX = 3;
    const to = (zoom, x, y) => {
        const was = get();
        const now = Math.min(MAX, Math.max(1, zoom));
        if (now === was) return;
        const r = box.getBoundingClientRect();
        const px = box.scrollLeft + x - r.left;
        const py = box.scrollTop + y - r.top;
        set(now);
        box.scrollLeft = px * now / was - (x - r.left);
        box.scrollTop = py * now / was - (y - r.top);
    };
    const far = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    let from = 0;
    let zoom = 1;
    let tap = 0;
    box.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 2) return;
        from = far(e);
        zoom = get();
    }, {passive: true});
    box.addEventListener('touchmove', (e) => {
        if (e.touches.length !== 2 || !from) return;
        e.preventDefault();
        to(zoom * far(e) / from, (e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2);
    }, {passive: false});
    box.addEventListener('touchend', (e) => {
        if (!e.touches.length) from = 0;
    }, {passive: true});
    box.addEventListener('click', (e) => {
        if (e.timeStamp - tap > 320) return void (tap = e.timeStamp);
        tap = 0;
        to(get() > 1 ? 1 : 2.2, e.clientX, e.clientY);
    });
}
