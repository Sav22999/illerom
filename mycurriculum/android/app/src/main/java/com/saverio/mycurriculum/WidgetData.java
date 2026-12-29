package com.saverio.mycurriculum;

// Written by native/android/generate.mjs from native/android/Widget/WidgetData.java: do not edit by hand.

import android.content.Context;
import android.net.Uri;
import android.os.SystemClock;
import android.util.AtomicFile;
import android.webkit.CookieManager;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.Iterator;
import java.util.Locale;
import java.util.TimeZone;

/**
 * What the widgets show (widgets/README.md): the last answer of the site, asked with the session that the app has in its
 * WebView, or, for a game without an account, the last answer of its page (WidgetLink). It stays in the private folder of
 * the app, out of the backups, and is shown also without a connection.
 */
final class WidgetData {
    private static final String HOST = "https://www.illerom.eu";
    private static long again; // without a connection each widget of the app does not wait for it again

    /** The page that a "go" leads to: "#/spaces", "?daily". */
    static String page(String go) { return HOST + WidgetFacts.START + go; }

    // ------------------------------------------------------------------ what is kept: "answer…" of each widget, "page" of WidgetLink

    static JSONObject read(Context c, String name) {
        try {
            return new JSONObject(new String(file(c, name).readFully(), StandardCharsets.UTF_8));
        } catch (IOException | JSONException e) { return null; }
    }

    /** null: nothing any more. */
    static void write(Context c, String name, JSONObject what) {
        AtomicFile f = file(c, name);
        if (what == null) { f.delete(); return; }
        FileOutputStream out = null;
        try {
            out = f.startWrite();
            out.write(what.toString().getBytes(StandardCharsets.UTF_8));
            f.finishWrite(out);
        } catch (IOException e) { f.failWrite(out); }
    }

    private static AtomicFile file(Context c, String name) { return new AtomicFile(new File(c.getNoBackupFilesDir(), "widget-" + name + ".json")); }

    // ------------------------------------------------------------------ what to show

    /** The last answer for this widget, or null: then sentence() says why. */
    static JSONObject answer(Context c, WidgetFacts.Kind kind) {
        JSONObject kept = read(c, "answer" + kind.id);
        String cookies = WidgetFacts.SITE ? cookies() : null;
        if (kept == null || (cookies != null && kept.optInt("who") != who(cookies))) return null;
        JSONObject a = kept.optJSONObject("answer");
        return a == null || a.optJSONArray("frames") == null || a.optJSONArray("frames").length() == 0 ? null : a;
    }

    /** Nobody is signed in, nothing has been opened yet, or there is no connection. */
    static int sentence(Context c, WidgetFacts.Kind kind) {
        if (!WidgetFacts.SITE) return R.string.widget_first;
        JSONObject kept = read(c, "answer" + kind.id);
        return "".equals(cookies()) || (kept != null && kept.optBoolean("out")) ? R.string.widget_first : R.string.widget_offline;
    }

    /** The frame of this moment: the last one that has begun. */
    static JSONObject frame(JSONObject answer, long now) {
        JSONArray all = answer.optJSONArray("frames");
        JSONObject at = all.optJSONObject(0);
        for (int i = 1; i < all.length(); i++) if (from(all.optJSONObject(i)) <= now) at = all.optJSONObject(i);
        return at;
    }

    /** When the next frame begins, or Long.MAX_VALUE. */
    static long next(JSONObject answer, long now) {
        long at = Long.MAX_VALUE;
        JSONArray all = answer.optJSONArray("frames");
        for (int i = 0; i < all.length(); i++) if (from(all.optJSONObject(i)) > now) at = Math.min(at, from(all.optJSONObject(i)));
        return at;
    }

    /** "2026-12-29T02:32:13Z" */
    private static long from(JSONObject frame) {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.ROOT);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        try {
            return f.parse(frame.optString("from")).getTime();
        } catch (ParseException | NullPointerException e) { return Long.MAX_VALUE; }
    }

    // ------------------------------------------------------------------ the site

    /** Whether it is worth asking: the answer says after how long. A little earlier, because the system comes every half an hour. */
    static boolean due(Context c, WidgetFacts.Kind kind) {
        String cookies = WidgetFacts.SITE ? cookies() : null;
        if (cookies == null || cookies.isEmpty()) return false;
        JSONObject kept = read(c, "answer" + kind.id);
        if (kept == null || kept.optInt("who") != who(cookies)) return true;
        JSONObject a = kept.optJSONObject("answer");
        long since = System.currentTimeMillis() - kept.optLong("at"), every = a == null ? 360 : Math.max(15, a.optInt("every", 120));
        return since < 0 || since > (every - 5) * 60_000;
    }

    /** Asks the site, away from the main thread. Without an answer the last one stays; signed out, it goes. */
    static void ask(Context c, WidgetFacts.Kind kind) {
        String cookies = cookies();
        if (cookies == null || SystemClock.elapsedRealtime() < again) return;
        if (cookies.isEmpty()) { write(c, "answer" + kind.id, null); return; }
        JSONObject page = read(c, "page"), kept = new JSONObject();
        String own = Locale.getDefault().getLanguage(), lang = page != null ? page.optString("lang", "en") : own.equals("it") ? "it" : "en";
        Uri.Builder u = Uri.parse(HOST + "/" + WidgetFacts.SLUG + "/api/index.php").buildUpon()
                .appendQueryParameter("r", "widget").appendQueryParameter("kind", kind.id).appendQueryParameter("tz", TimeZone.getDefault().getID());
        if (page != null) for (Iterator<String> k = page.keys(); k.hasNext(); ) {
            String name = k.next();
            if (!name.equals("lang")) u.appendQueryParameter(name, page.optString(name));
        }
        HttpURLConnection net = null;
        try {
            net = (HttpURLConnection) new URL(u.build().toString()).openConnection();
            net.setInstanceFollowRedirects(false); // the session goes to the site and nowhere else
            net.setUseCaches(false);
            net.setConnectTimeout(3500);
            net.setReadTimeout(4000);
            net.setRequestProperty("Cookie", cookies);
            net.setRequestProperty("X-Lang", lang);
            net.setRequestProperty("User-Agent", WidgetFacts.AGENT + "/Android " + version(c) + " Widget");
            int code = net.getResponseCode();
            if (code == 401 || code == 403) kept.put("out", true);
            else if (code == 200) {
                JSONObject a = new JSONObject(text(net.getInputStream()));
                if (a.optJSONArray("frames") == null) return;
                kept.put("answer", a);
            } else return;
            write(c, "answer" + kind.id, kept.put("who", who(cookies)).put("at", System.currentTimeMillis()));
        } catch (IOException | JSONException e) { // no connection
            again = SystemClock.elapsedRealtime() + 20_000;
        } finally {
            if (net != null) net.disconnect();
        }
    }

    private static String text(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] b = new byte[8192];
        for (int n; (n = in.read(b)) > 0; ) if (out.size() < 1 << 20) out.write(b, 0, n); else throw new IOException("too long");
        return out.toString("UTF-8");
    }

    /** The cookies of the app, as its pages have them. "": nobody is signed in; null: the WebView of the system cannot say it now. */
    private static String cookies() {
        try {
            String s = CookieManager.getInstance().getCookie(HOST + "/" + WidgetFacts.SLUG + "/api/index.php");
            return s != null && s.contains(WidgetFacts.SLUG + "_auth=") ? s : "";
        } catch (RuntimeException e) { return null; }
    }

    /** Whose session it is: an answer is shown only to the one it was given to. */
    private static int who(String cookies) {
        for (String one : cookies.split("; *")) if (one.startsWith(WidgetFacts.SLUG + "_auth=")) return one.hashCode();
        return 0;
    }

    private static String version(Context c) {
        try {
            return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName;
        } catch (android.content.pm.PackageManager.NameNotFoundException e) { return ""; }
    }
}
