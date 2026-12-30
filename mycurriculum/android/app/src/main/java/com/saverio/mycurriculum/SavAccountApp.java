package com.saverio.mycurriculum;

// Written by native/android/generate.mjs from native/android/SavAccount/: do not edit by hand.

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Outline;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.webkit.WebView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import org.json.JSONObject;

import java.security.MessageDigest;
import java.util.function.Predicate;

/**
 * "Continue with SavAccount" through the SavAccount app, when it is installed: one is signed in there once, for all the apps.
 * Without it nothing changes, and its page opens in here. It has to end in this WebView, which has the cookie of the request:
 * a browser could not do it. The other half, with the reasons of every check, is in the repository of SavAccount (native/README.md).
 */
final class SavAccountApp {
    private static final int REQUEST = 12;
    private static final String APP = "com.saverio.savaccount", ACTION = "com.saverio.savaccount.AUTHORIZE", HOST = "www.savaccount.eu";
    /** SHA-256 of the certificates of that app: native/android/SavAccount/certificates.txt. */
    private static final String[] CERTIFICATES = {
            "3A:A6:78:AE:A5:D3:01:07:59:21:76:FF:DF:F1:44:AD:6A:AD:D0:AD:DA:21:CD:36:88:DD:AC:1D:A1:7E:E5:84",
    };

    private final Activity activity;
    private final WebView web;
    private final Predicate<Uri> ours;
    /** The request without an answer yet: only its own answer is taken, once. */
    private String page;
    /** The app gave no answer: until then who tries again finds the page in here, as without the app. */
    private long inside;
    /** "Signing in…", over the page: the sign-in left behind would look, on the way back, as if nothing had happened. */
    private View cover;
    /** For how long the page has asked for nothing more, and how much it had asked for. */
    private int quiet, seen;

    SavAccountApp(Activity activity, WebView web, Predicate<Uri> ours, Bundle state) {
        this.activity = activity;
        this.web = web;
        this.ours = ours;
        if (state != null) page = state.getString("savaccount");
    }

    void save(Bundle state) { state.putString("savaccount", page); }

    /** It is installed, and it is really that one: any app can take a name that is not installed. */
    boolean usable() {
        PackageManager pm = activity.getPackageManager();
        if (pm.checkSignatures(activity.getPackageName(), APP) == PackageManager.SIGNATURE_MATCH) return true; // two debug builds
        try {
            for (String c : CERTIFICATES) {
                String[] parts = c.split(":");
                byte[] wanted = new byte[parts.length];
                for (int i = 0; i < parts.length; i++) wanted[i] = (byte) Integer.parseInt(parts[i], 16);
                if (Build.VERSION.SDK_INT >= 28) {
                    if (pm.hasSigningCertificate(APP, wanted, PackageManager.CERT_INPUT_SHA256)) return true;
                } else {
                    @SuppressWarnings("deprecation") PackageInfo p = pm.getPackageInfo(APP, PackageManager.GET_SIGNATURES);
                    if (p.signatures != null && p.signatures.length == 1 && MessageDigest.isEqual(wanted, MessageDigest.getInstance("SHA-256").digest(p.signatures[0].toByteArray()))) return true;
                }
            }
        } catch (Exception e) { /* not installed */ }
        return false;
    }

    /** True when the page of SavAccount that was about to open here is opened in its app. */
    boolean takes(Uri u) {
        if (!isPage(u)) return false;
        if ("/open-app".equals(u.getEncodedPath()) && onPage()) { // the button of its page, which carries the same request
            Uri asked = u.buildUpon().path("/authorize").build();
            if (!asks(asked) || !usable() || !opens(asked)) web.loadUrl(asked.toString());
            return true;
        }
        String from = web.getUrl();
        if (!"/authorize".equals(u.getEncodedPath()) || from == null || !ours.test(Uri.parse(from)) || !asks(u) || !usable()) return false;
        if (SystemClock.elapsedRealtime() >= inside) return opens(u);
        offer(100);
        return false;
    }

    private static boolean isPage(Uri u) { return "https".equals(u.getScheme()) && HOST.equalsIgnoreCase(u.getEncodedAuthority()); }

    private boolean onPage() { return web.getUrl() != null && isPage(Uri.parse(web.getUrl())); }

    /** A request that this app can finish. */
    private boolean asks(Uri u) {
        String back = u.getQueryParameter("redirect_uri"), state = u.getQueryParameter("state");
        return back != null && ours.test(Uri.parse(back)) && state != null && !state.isEmpty();
    }

    /** The page of SavAccount is about to open in here, with the app installed: once there, it shows the button that opens the app
     *  (assets/auth.js there). */
    private void offer(int tries) {
        web.postDelayed(() -> web.evaluateJavascript("location.host === '" + HOST + "' && document.documentElement ? (document.documentElement.dataset.savaccountInstalled = '', 1) : 0", v -> {
            if (!"1".equals(v) && tries > 0) offer(tries - 1);
        }), 200);
    }

    private boolean opens(Uri u) {
        try {
            activity.startActivityForResult(new Intent(ACTION, u).setPackage(APP), REQUEST);
        } catch (ActivityNotFoundException | SecurityException e) {
            return false;
        }
        page = u.toString();
        cover();
        return true;
    }

    /** For onActivityResult: true when the answer was for this class. */
    boolean answered(int request, int result, Intent data) {
        if (request != REQUEST) return false;
        String asked = page;
        page = null;
        if (asked == null) {
            uncover();
            return true;
        }
        Uri before = Uri.parse(asked), u = result == Activity.RESULT_OK && data != null ? data.getData() : null;
        if (u != null) {
            String back = before.getQueryParameter("redirect_uri");
            if (ours.test(u) && u.toString().startsWith(back + (back.contains("?") ? "&" : "?")) && before.getQueryParameter("state").equals(u.getQueryParameter("state"))) {
                cover();
                load(u.toString(), 80);
            } else uncover();
            return true;
        }
        uncover();
        inside = SystemClock.elapsedRealtime() + 120_000; // cancelled there: who wants to go on finds the page in here
        if (data != null && data.getBooleanExtra("refused", false)) web.loadUrl(asked);
        return true;
    }

    /** The page itself goes to the answer, after a request that wakes its service worker: with the worker stopped, as it is after
     *  half a minute in another app, the web view (149, at least) never follows the redirect of the callback. An app that Android
     *  had closed meanwhile is opening its first page: that comes before. */
    private void load(String url, int tries) {
        web.postDelayed(() -> {
            if (web.getProgress() < 100 && tries > 0) load(url, tries - 1);
            else {
                web.evaluateJavascript("window.leaving = true; Promise.race([fetch(location.pathname, { method: 'HEAD', cache: 'no-store' }), new Promise(function (ok) { setTimeout(ok, 4000); })])"
                    + ".catch(function () {}).then(function () { location.href = " + JSONObject.quote(url) + "; }), 0", null);
                quiet = 0;
                seen = -1;
                arriving(150);
            }
        }, 100);
    }

    /** The page that comes back asks who is signed in: the cover goes when it has everything it asked for. */
    private static final String SETTLED = "(function () {"
            + "if (window.leaving) return -1;"
            + "if (!window.signingIn) { var ask = window.fetch, now = window.signingIn = { asking: 0 };"
            + "window.fetch = function () { now.asking++; return ask.apply(this, arguments).finally(function () { now.asking--; }); }; }"
            + "return document.readyState === 'complete' && !window.signingIn.asking ? performance.getEntriesByType('resource').length : -1;"
            + "})()";

    /** Asked by the clock: an answer that the change of page has lost never comes. */
    private void arriving(int tries) {
        if (cover == null) return;
        if (tries == 0 || quiet == 4) {
            uncover();
            return;
        }
        web.evaluateJavascript(SETTLED, v -> {
            int now = -1;
            try {
                now = Integer.parseInt(v);
            } catch (NumberFormatException e) { /* between a page and the other */ }
            quiet = now >= 0 && now == seen ? quiet + 1 : 0;
            seen = now;
        });
        web.postDelayed(() -> arriving(tries - 1), 100);
    }

    private void cover() {
        if (cover != null || !(web.getParent() instanceof ViewGroup)) return;
        ViewGroup over = (ViewGroup) web.getParent();
        Drawable behind = over.getBackground();
        int paper = behind instanceof ColorDrawable ? ((ColorDrawable) behind).getColor() : Color.WHITE; // of the theme of the page
        int ink = 0.299 * Color.red(paper) + 0.587 * Color.green(paper) + 0.114 * Color.blue(paper) < 128 ? 0xFFC9CDD6 : 0xFF565C6B;
        float dp = activity.getResources().getDisplayMetrics().density;

        ImageView icon = new ImageView(activity);
        icon.setImageResource(R.drawable.widget_logo);
        icon.setClipToOutline(true);
        icon.setOutlineProvider(new ViewOutlineProvider() {
            @Override
            public void getOutline(View v, Outline o) {
                o.setRoundRect(0, 0, v.getWidth(), v.getHeight(), 20 * dp);
            }
        });
        ProgressBar wheel = new ProgressBar(activity);
        wheel.setIndeterminateTintList(ColorStateList.valueOf(ink));
        TextView words = new TextView(activity);
        words.setText(R.string.savaccount_signing);
        words.setTextSize(17);
        words.setTextColor(ink);
        words.setGravity(Gravity.CENTER);

        LinearLayout box = new LinearLayout(activity);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(paper);
        box.setClickable(true); // nothing to touch under it
        box.addView(icon, new LinearLayout.LayoutParams((int) (88 * dp), (int) (88 * dp)));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams((int) (32 * dp), (int) (32 * dp));
        p.setMargins(0, (int) (28 * dp), 0, (int) (16 * dp));
        box.addView(wheel, p);
        box.addView(words, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        over.addView(box, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        cover = box;
    }

    private void uncover() {
        View old = cover;
        if (old == null) return;
        cover = null;
        web.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
        old.animate().alpha(0).setDuration(200).withEndAction(() -> {
            if (old.getParent() instanceof ViewGroup) ((ViewGroup) old.getParent()).removeView(old);
        });
    }
}
