package com.saverio.mycurriculum;

// Written by native/android/generate.mjs from native/android/SavAccount/: do not edit by hand.

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.WebView;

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
        if (!"https".equals(u.getScheme()) || !HOST.equalsIgnoreCase(u.getEncodedAuthority()) || !"/authorize".equals(u.getEncodedPath())) return false;
        String from = web.getUrl(), back = u.getQueryParameter("redirect_uri"), state = u.getQueryParameter("state");
        if (from == null || !ours.test(Uri.parse(from)) || back == null || !ours.test(Uri.parse(back)) || state == null || state.isEmpty()) return false;
        if (SystemClock.elapsedRealtime() < inside || !usable()) return false;
        try {
            activity.startActivityForResult(new Intent(ACTION, u).setPackage(APP), REQUEST);
        } catch (ActivityNotFoundException | SecurityException e) {
            return false;
        }
        page = u.toString();
        return true;
    }

    /** For onActivityResult: true when the answer was for this class. */
    boolean answered(int request, int result, Intent data) {
        if (request != REQUEST) return false;
        String asked = page;
        page = null;
        if (asked == null) return true;
        Uri before = Uri.parse(asked), u = result == Activity.RESULT_OK && data != null ? data.getData() : null;
        if (u != null) {
            String back = before.getQueryParameter("redirect_uri");
            if (ours.test(u) && u.toString().startsWith(back + (back.contains("?") ? "&" : "?")) && before.getQueryParameter("state").equals(u.getQueryParameter("state"))) load(u.toString(), 80);
            return true;
        }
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
            else web.evaluateJavascript("Promise.race([fetch(location.pathname, { method: 'HEAD', cache: 'no-store' }), new Promise(function (ok) { setTimeout(ok, 4000); })])"
                    + ".catch(function () {}).then(function () { location.href = " + JSONObject.quote(url) + "; }), 0", null);
        }, 100);
    }
}
