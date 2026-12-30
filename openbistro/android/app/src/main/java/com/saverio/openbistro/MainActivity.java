package com.saverio.openbistro;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

/**
 * OpenBistro for Android: the web app in a full-screen WebView, the same on every phone and tablet
 * (it does not depend on which browser is installed).
 *
 * What the WebView lacks is given to the page by assets/shell.js, through window.IlleromShell (only on the pages of OpenBistro):
 * files to save, printing, sharing, the screen that stays on. "Continue with Google" is not there: Google refuses it
 * inside a WebView. Links outside the app open in the browser.
 */
public class MainActivity extends Activity {

    private static final int REQ_FILE = 3, REQ_SAVE = 4;
    private static final String PATH_PREFIX = "/openbistro/";

    /** The pages for the customers of a venue (menu, bookings, orders from the table) open in the browser, as they see them. */
    private static final String[] OUTSIDE = {"/openbistro/m/", "/openbistro/t/"};

    private WebView web;
    private WidgetLink widget; // what the widgets of the home screen need (written by native/android/generate.mjs)
    private SavAccountApp savAccount; // the sign-in in the SavAccount app, when it is installed (as above)
    private String host;
    private String launchUrl;
    private String shell;                         // shell.js, where the WebView is too old to run it by itself
    private volatile boolean onAppPage = false;   // the bridge answers only on the pages of OpenBistro
    private ValueCallback<Uri[]> fileCallback;
    private byte[] toSave;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        host = getString(R.string.host_name);
        launchUrl = getString(R.string.launch_url);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.background));
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.background));
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        setupSystemBars(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " OpenBistroApp/Android SavAccount");
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);

        web.addJavascriptInterface(new Bridge(), "IlleromShell");
        String js = asset("shell.js");
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(web, js, Collections.singleton("https://" + host));
        } else {
            shell = js;
        }
        widget = new WidgetLink(this, web, this::isAppUrl);
        savAccount = new SavAccountApp(this, web, this::isAppUrl, savedInstanceState);
        new KeepSignIn(web, launchUrl);
        web.setWebViewClient(new AppClient());
        web.setWebChromeClient(new AppChrome());
        web.setDownloadListener((url, agent, disposition, mime, length) -> {
            Uri u = Uri.parse(url);
            if (!isAppUrl(u)) {
                if ("https".equals(u.getScheme())) openExternal(u);
                return;
            }
            web.evaluateJavascript("window.__illeromSave&&__illeromSave(" + JSONObject.quote(url) + ","
                    + JSONObject.quote(URLUtil.guessFileName(url, disposition, mime)) + ")", null);
        });

        setupBack();
        if (savedInstanceState != null && web.restoreState(savedInstanceState) != null) return;
        web.loadUrl(urlFrom(getIntent()));
    }

    private String asset(String name) {
        try (InputStream in = getAssets().open(name)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] part = new byte[8192];
            for (int n; (n = in.read(part)) > 0; ) out.write(part, 0, n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new IllegalStateException(e); // it is inside the app
        }
    }

    /** Edge-to-edge on Android 11+: the page is padded by the system bars and the keyboard. */
    private void setupSystemBars(View root) {
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(night ? 0 : light, light);
            }
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        } else {
            getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        }
    }

    /** Back goes back in the web app (sheets, screens); at the start it leaves the app. */
    private void setupBack() {
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
    }

    private void goBack() {
        if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    @SuppressWarnings("deprecation")
    @SuppressLint("GestureBackNavigation") // for the older versions, see setupBack
    @Override
    public void onBackPressed() {
        goBack(); // Android 12 and older (13+ use the callback above)
    }

    private boolean isAppUrl(Uri u) {
        if (u == null || !"https".equals(u.getScheme()) || !host.equalsIgnoreCase(u.getHost())
                || u.getPath() == null || !u.getPath().startsWith(PATH_PREFIX)) return false;
        for (String p : OUTSIDE) if (u.getPath().startsWith(p)) return false;
        return true;
    }

    private boolean isSavAccount(Uri u) {
        return u != null && "https".equals(u.getScheme()) && "www.savaccount.eu".equalsIgnoreCase(u.getHost());
    }

    /** Start URL: a link to the app (an invitation), or its first page. */
    private String urlFrom(Intent intent) {
        Uri data = intent != null ? intent.getData() : null;
        return isAppUrl(data) ? data.toString() : launchUrl;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent != null && intent.getData() != null) web.loadUrl(urlFrom(intent));
    }

    private void openExternal(Uri u) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException e) { /* no app can open it */ }
    }

    private void say(int text) {
        Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
    }

    // ------------------------------------------------------------------ WebView clients

    private class AppClient extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri u = request.getUrl();
            if (isAppUrl(u)) return false;
            if (isSavAccount(u)) return savAccount.takes(u); // sign-in with SavAccount goes there, or to its app, and comes back
            openExternal(u);
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
            onAppPage = isAppUrl(Uri.parse(url));
            if (onAppPage && shell != null) view.evaluateJavascript(shell, null);
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (!request.isForMainFrame()) return;
            // Offline: a simple page with "Try again"
            boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
            String retry = JSONObject.quote(request.getUrl().toString()).replace("'", "&#39;");
            String html = "<!doctype html><meta name=viewport content='width=device-width,initial-scale=1'>"
                    + "<body style=\"font-family:sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:90vh;text-align:center;padding:24px;background:transparent;color:" + (night ? "#B9C4BF" : "#55605B") + "\">"
                    + "<h2 style='color:" + (night ? "#F2F5F3" : "#1A1C19") + ";margin:0 0 8px'>" + getString(R.string.offline_title) + "</h2><p>" + getString(R.string.offline_text) + "</p>"
                    + "<button onclick='location.href=" + retry + "' style='margin-top:16px;padding:12px 26px;border:0;border-radius:999px;background:#1F4B57;color:#fff;font-size:16px'>"
                    + getString(R.string.offline_retry) + "</button></body>";
            view.loadDataWithBaseURL(launchUrl, html, "text/html", "UTF-8", request.getUrl().toString());
        }
    }

    private class AppChrome extends WebChromeClient {
        @Override
        public void onPermissionRequest(PermissionRequest request) {
            runOnUiThread(request::deny); // OpenBistro needs no camera or microphone
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            try {
                startActivityForResult(params.createIntent(), REQ_FILE);
                return true;
            } catch (ActivityNotFoundException e) {
                fileCallback = null;
                return false;
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (savAccount.answered(requestCode, resultCode, data)) return;
        if (requestCode == REQ_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileCallback = null;
        } else if (requestCode == REQ_SAVE) {
            byte[] bytes = toSave;
            toSave = null;
            if (resultCode != RESULT_OK || data == null || data.getData() == null) return; // changed their mind
            if (bytes == null) { say(R.string.not_saved); return; }
            try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                if (out == null) throw new IOException();
                out.write(bytes);
                say(R.string.saved);
            } catch (IOException | SecurityException e) {
                say(R.string.not_saved);
            }
        }
    }

    // ------------------------------------------------------------------ bridge for the page

    /** window.IlleromShell (methods run on a background thread). */
    private class Bridge {
        @JavascriptInterface
        public void save(String name, String mime, String base64) {
            if (!onAppPage) return;
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            runOnUiThread(() -> {
                toSave = bytes;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType(mime == null || mime.isEmpty() ? "application/octet-stream" : mime)
                            .putExtra(Intent.EXTRA_TITLE, name.replaceAll("[\\\\/:*?\"<>|]", "-")), REQ_SAVE);
                } catch (ActivityNotFoundException e) {
                    say(R.string.not_saved);
                }
            });
        }

        @JavascriptInterface
        public void notSaved() {
            if (onAppPage) runOnUiThread(() -> say(R.string.not_saved));
        }

        @JavascriptInterface
        public void share(String title, String text) {
            if (!onAppPage) return;
            runOnUiThread(() -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain")
                    .putExtra(Intent.EXTRA_SUBJECT, title).putExtra(Intent.EXTRA_TEXT, text), null)));
        }

        @JavascriptInterface
        public void print() {
            if (!onAppPage) return;
            runOnUiThread(() -> {
                PrintManager p = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                String name = web.getTitle() == null || web.getTitle().isEmpty() ? "OpenBistro" : web.getTitle();
                if (p != null) p.print(name, web.createPrintDocumentAdapter(name), new PrintAttributes.Builder().build());
            });
        }

        @JavascriptInterface
        public void awake(boolean on) {
            if (!onAppPage) return;
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
    }

    // ------------------------------------------------------------------ lifecycle

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        savAccount.save(outState);
        web.saveState(outState);
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
        widget.leaving();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
