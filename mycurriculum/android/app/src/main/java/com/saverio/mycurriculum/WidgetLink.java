package com.saverio.mycurriculum;

// Written by native/android/generate.mjs from native/android/Widget/WidgetLink.java: do not edit by hand.

import android.app.Activity;
import android.content.Context;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONException;
import org.json.JSONObject;
import org.json.JSONTokener;

import java.util.function.Predicate;

/**
 * Leaves to the widgets (Widget) what they need each time the app is left, and has them drawn again: with an account, the
 * language of the page, where it was left and what it adds (window.IlleromWidget); for a game without one, the whole answer of
 * its widget.js (widgets/README.md). The session stays where it is, in the WebView.
 */
final class WidgetLink {
    private static final String NAME = "WidgetAndroid";
    private final Activity app;
    private final Context c;
    private final WebView web;
    private final Predicate<Uri> own;
    private boolean asked; // only an answer to leaving() is kept

    /** Before the first page. own: whether an address is of the app. */
    WidgetLink(Activity app, WebView web, Predicate<Uri> own) {
        this.app = app;
        this.c = app.getApplicationContext();
        this.web = web;
        this.own = own;
        if (!WidgetFacts.SITE) web.addJavascriptInterface(this, NAME);
    }

    private boolean onAppPage() { return web.getUrl() != null && own.test(Uri.parse(web.getUrl())); }

    void leaving() {
        if (!onAppPage()) return;
        if (WidgetFacts.SITE) {
            // a page still loading does not know its language yet: then what it said the last time stays
            web.evaluateJavascript("document.readyState === 'complete' ? JSON.stringify(Object.assign({lang: document.documentElement.lang, hash: location.hash}, window.IlleromWidget ? IlleromWidget() : {})) : null", said -> {
                try {
                    Object s = new JSONTokener(said).nextValue();
                    if (s instanceof String) WidgetData.write(c, "page", new JSONObject((String) s));
                } catch (JSONException e) { /* as it was */ }
                Widget.refresh(c);
            });
            return;
        }
        asked = true;
        // without an answer (no connection the first time) the widget stays as it is
        web.evaluateJavascript("import(location.origin + '/" + WidgetFacts.SLUG + "/widget.js').then(m => m.default()).then(a => " + NAME + ".keep(JSON.stringify(a))).catch(() => 0); 0", null);
    }

    /** What the page of a game answers; it comes on a thread of the WebView. */
    @JavascriptInterface
    public void keep(String json) {
        if (json == null || json.length() > 1 << 20) return;
        app.runOnUiThread(() -> {
            if (!asked || !onAppPage()) return;
            asked = false;
            try {
                JSONObject a = new JSONObject(json);
                if (a.optJSONArray("frames") == null) return;
                WidgetData.write(c, "answer", new JSONObject().put("answer", a));
                Widget.refresh(c);
            } catch (JSONException e) { /* the last one stays */ }
        });
    }
}
