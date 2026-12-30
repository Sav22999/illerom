package com.saverio.mycurriculum;

// Written by native/android/generate.mjs from native/android/SignIn/: do not edit by hand.

import android.view.View;
import android.view.ViewTreeObserver;
import android.webkit.CookieManager;
import android.webkit.WebView;

/**
 * Who signs in is still signed in at the next start, however the app was closed. A web view writes its cookies on the phone
 * half a minute after they change, and the app asks for it when it is left (onPause). But the app is not paused yet while it is
 * shown among the recent ones, and it never is when it stops by itself: closed then, a sign-in just made was lost. A sign-in
 * is often made without opening another page, so the cookies are looked at while the app is on the screen.
 */
final class KeepSignIn implements ViewTreeObserver.OnWindowFocusChangeListener, Runnable {
    private static final int EVERY = 1000;

    private final WebView web;
    private final String url;
    private String kept;

    KeepSignIn(WebView web, String url) {
        this.web = web;
        this.url = url;
        web.getViewTreeObserver().addOnWindowFocusChangeListener(this);
    }

    /** The recent apps, a notification or another app takes the focus before the app is paused. */
    @Override
    public void onWindowFocusChanged(boolean has) {
        web.removeCallbacks(this);
        if (has) run(); else if (look()) web.postDelayed(this, EVERY); // an answer of the site may still be coming
    }

    @Override
    public void run() {
        if (look()) web.postDelayed(this, EVERY);
    }

    /** False when the app is not on the screen any more: it starts again with the focus. */
    private boolean look() {
        String now = CookieManager.getInstance().getCookie(url);
        if (now == null) now = "";
        if (!now.equals(kept)) {
            kept = now;
            new Thread(() -> CookieManager.getInstance().flush(), "keep-sign-in").start();
        }
        return web.getWindowVisibility() == View.VISIBLE;
    }
}
