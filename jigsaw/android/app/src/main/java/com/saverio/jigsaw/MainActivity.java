package com.saverio.jigsaw;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

/**
 * Jigsaw for Android: the jigsaw puzzle game in a full-screen WebView.
 * Works seamlessly in both light and dark mode, upright or on its side.
 */
public class MainActivity extends Activity {

    private static final String PATH_PREFIX = "/jigsaw/";

    private WebView web;
    private WidgetLink widget; // what the widgets of the home screen need (written by native/android/generate.mjs)
    private SavAccountApp savAccount; // the sign-in in the SavAccount app, when it is installed (as above)
    private String host;
    private String launchUrl;
    private int retries = 0;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Achievements.start(this);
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
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        // The table has its own zoom (two fingers on it): the page itself never zooms
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        // "App/Android" tells the page it runs in the app (GameKit hides what a WebView cannot do, like Google's button)
        s.setUserAgentString(s.getUserAgentString() + " JigsawApp/Android");
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);

        web.addJavascriptInterface(new GameKitBridge(), "GameKitAndroid");
        widget = new WidgetLink(this, web, this::isAppUrl);
        savAccount = new SavAccountApp(this, web, this::isAppUrl, savedInstanceState);
        if (savAccount.usable()) s.setUserAgentString(s.getUserAgentString() + " SavAccount"); // the page offers it (identity/identity.js)
        new KeepSignIn(web, launchUrl);
        web.setWebViewClient(new AppClient());
        web.setWebChromeClient(new AppChrome());

        setupBack();
        if (savedInstanceState != null && web.restoreState(savedInstanceState) != null) return;
        web.loadUrl(urlFrom(getIntent()));
    }

    /** Edge-to-edge on Android 11+: system bars adapt to light/dark themes. */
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

    /** Back closes what is open in the game first (window.onAndroidBack); at the home it leaves the app. */
    private void setupBack() {
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
    }

    private void goBack() {
        web.evaluateJavascript("window.onAndroidBack ? window.onAndroidBack() === true : false", handled -> {
            if ("true".equals(handled)) return;
            if (web.canGoBack()) web.goBack();
            else moveTaskToBack(true);
        });
    }

    /** Android 12 and older only: from 13 the callback in setupBack() handles keys and gestures. */
    @SuppressLint("GestureBackNavigation")
    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        goBack();
    }

    private boolean isAppUrl(Uri u) {
        return u != null && "https".equals(u.getScheme()) && host.equalsIgnoreCase(u.getHost())
                && u.getPath() != null && u.getPath().startsWith(PATH_PREFIX);
    }

    private String urlFrom(Intent intent) {
        Uri data = intent != null ? intent.getData() : null;
        return isAppUrl(data) ? data.toString() : launchUrl;
    }

    /** A link to the game opened while the app is running: among them, SavAccount coming back after the sign-in. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent == null) return;
        if (intent.getData() != null) web.loadUrl(urlFrom(intent));
    }

    private void openExternal(Uri u) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException e) { /* ignore */ }
    }

    private class AppClient extends WebViewClient {
        /** The game stays here, and so does the sign-in when there is the SavAccount app; everything else (the author's site, donations) opens in the browser. */
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri u = request.getUrl();
            if (isAppUrl(u)) return false;
            if (savAccount.usable() && "https".equals(u.getScheme()) && "www.savaccount.eu".equalsIgnoreCase(u.getHost())) return savAccount.takes(u);
            openExternal(u);
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (!request.isForMainFrame()) return;
            // After a cold start the first load misses the service worker: once it is up the game opens offline too
            if (retries < 3) {
                retries++;
                String url = request.getUrl().toString();
                view.postDelayed(() -> view.loadUrl(url), 400L * retries); // slow phones need more than one try
                return;
            }
            boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
            String bg = night ? "#0C1512" : "#F1FAF6";
            String titleColor = night ? "#E8F5EF" : "#10231C";
            String textColor = night ? "#9DB5AA" : "#5B7268";
            String retry = JSONObject.quote(request.getUrl().toString());
            String html = "<!doctype html><meta name=viewport content='width=device-width,initial-scale=1'>"
                    + "<body style=\"font-family:sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:90vh;text-align:center;padding:24px;background:" + bg + ";color:" + textColor + "\">"
                    + "<h2 style='color:" + titleColor + ";margin:0 0 8px'>" + getString(R.string.offline_title) + "</h2><p>" + getString(R.string.offline_text) + "</p>"
                    + "<button onclick='location.href=" + retry + "' style='margin-top:16px;padding:12px 26px;border:0;border-radius:999px;background:#047857;color:#fff;font-size:16px;font-weight:bold'>"
                    + getString(R.string.offline_retry) + "</button></body>";
            view.loadDataWithBaseURL(launchUrl, html, "text/html", "UTF-8", request.getUrl().toString());
        }
    }

    private class AppChrome extends WebChromeClient {
        @Override
        public void onPermissionRequest(PermissionRequest request) {
            runOnUiThread(request::deny);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        savAccount.answered(requestCode, resultCode, data);
    }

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

    /** Only the game's own pages may use the bridge. */
    private boolean onGamePage() {
        String page = web.getUrl();
        return page != null && isAppUrl(Uri.parse(page));
    }

    /** window.GameKitAndroid, used by gamekit/kit.js (its methods run on a background thread). */
    private class GameKitBridge {
        /** True when Google Play Games is set up in this build. */
        @JavascriptInterface
        public boolean playGames() {
            return Achievements.on(MainActivity.this);
        }

        /** The achievements reached so far: a JSON list of the ids of the page. */
        @JavascriptInterface
        public void achievements(String json) {
            runOnUiThread(() -> {
                if (onGamePage()) Achievements.unlock(MainActivity.this, json);
            });
        }

        @JavascriptInterface
        public void showAchievements() {
            runOnUiThread(() -> {
                if (onGamePage()) Achievements.show(MainActivity.this);
            });
        }
    }
}
