package com.saverio.connectfour;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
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

import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;

import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import org.json.JSONObject;

/**
 * DiscHop for Android: full-screen WebView with real-time multiplayer support.
 * Deep links open room invites (?join=ABC123 or ?code=ABC123) directly inside the app.
 */
public class MainActivity extends Activity {

    private static final String PATH_PREFIX = "/dischop/";
    // the address of the game when it had another name, on the same site: its links, and the return from SavAccount
    private static final String OLD_NAME = "/connect-four/";
    // where the app lived before moving to illerom.eu: old links still open here, and the data saved there is carried over
    private static final String OLD_HOST = "www.saveriomorelli.com";
    private static final String OLD_PREFIX = "/projects/connect-four/";
    private static final String OLD_PREFIX_IT = "/projects/forza-quattro/";

    private WebView web;
    private View rootView;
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
        s.setUserAgentString(s.getUserAgentString() + " DiscHopApp/Android SavAccount");
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);

        web.addJavascriptInterface(new ThemeBridge(), "AndroidTheme");
        web.addJavascriptInterface(new GameKitBridge(), "GameKitAndroid");
        widget = new WidgetLink(this, web, this::isAppUrl);
        savAccount = new SavAccountApp(this, web, u -> isAppUrl(moved(u)), savedInstanceState);
        new KeepSignIn(web, launchUrl);
        web.setWebViewClient(new AppClient());
        web.setWebChromeClient(new AppChrome());

        setupBack();
        if (savedInstanceState != null && web.restoreState(savedInstanceState) != null) return;
        web.loadUrl(firstRun(urlFrom(getIntent())));
    }

    /** Edge-to-edge on Android 11+: system bars adapt to game background. */
    private void setupSystemBars(View root) {
        rootView = root;
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        } else {
            getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        }
        // Until the page says which theme it shows, follow the phone
        applyBars((getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES);
    }

    /** Colours of the window and of the system bars, for the theme shown by the page. */
    @SuppressWarnings("deprecation")
    private void applyBars(boolean dark) {
        int color = getColor(dark ? R.color.background_dark : R.color.background_light);
        rootView.setBackgroundColor(color);
        web.setBackgroundColor(color);
        getWindow().setStatusBarColor(color);
        getWindow().setNavigationBarColor(color);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(dark ? 0 : light, light);
            }
        } else {
            View decor = getWindow().getDecorView();
            int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= 26) light |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            int flags = decor.getSystemUiVisibility();
            decor.setSystemUiVisibility(dark ? flags & ~light : flags | light);
        }
    }

    /** Called by theme.js whenever the theme of the page changes. */
    private class ThemeBridge {
        @JavascriptInterface
        public void setDark(boolean dark) {
            runOnUiThread(() -> applyBars(dark));
        }
    }

    /** Back closes what is open in the game first (window.onAndroidBack); at the lobby it leaves the app. */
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
        if (u == null || !"https".equals(u.getScheme()) || !host.equalsIgnoreCase(u.getHost())) return false;
        String path = u.getPath();
        return path != null && path.startsWith(PATH_PREFIX);
    }

    /** A link to the old address of the app (old invites, emails): the same page at the new one. */
    private Uri moved(Uri u) {
        if (u == null || !"https".equals(u.getScheme())) return u;
        String path = u.getEncodedPath(), prefix = null;
        if (path == null) return u;
        if (host.equalsIgnoreCase(u.getHost())) prefix = path.startsWith(OLD_NAME) ? OLD_NAME : null;
        else if (OLD_HOST.equalsIgnoreCase(u.getHost())) prefix = path.startsWith(OLD_PREFIX) ? OLD_PREFIX : path.startsWith(OLD_PREFIX_IT) ? OLD_PREFIX_IT : null;
        if (prefix == null) return u;
        return u.buildUpon().encodedAuthority(host).encodedPath(PATH_PREFIX + path.substring(prefix.length())).build();
    }

    /** The two pages that carry the data saved on the device from the old address to the new one. */
    private boolean isMovePage(Uri u) {
        if (u == null || !"https".equals(u.getScheme())) return false;
        return host.equalsIgnoreCase(u.getHost()) ? "/move/".equals(u.getPath())
                : OLD_HOST.equalsIgnoreCase(u.getHost()) && "/projects/illerom.php".equals(u.getPath());
    }

    /** The first start after an update from a version of the old address passes by the page that carries the data over. */
    private String firstRun(String url) {
        android.content.SharedPreferences p = getSharedPreferences("illerom", MODE_PRIVATE);
        if (p.getBoolean("moved", false)) return url;
        boolean updated = false;
        try {
            android.content.pm.PackageInfo i = getPackageManager().getPackageInfo(getPackageName(), 0);
            updated = i.firstInstallTime != i.lastUpdateTime;
        } catch (android.content.pm.PackageManager.NameNotFoundException e) { /* never: it is this app */ }
        if (updated) return "https://" + OLD_HOST + "/projects/illerom.php?app=connect-four&to=" + Uri.encode(url);
        p.edit().putBoolean("moved", true).apply();
        return url;
    }

    private String urlFrom(Intent intent) {
        Uri data = intent != null ? intent.getData() : null;
        data = moved(data);
        return isAppUrl(data) ? data.toString() : launchUrl;
    }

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
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri u = moved(request.getUrl());
            if (isMovePage(u)) return false;
            if (isSavAccount(u)) return savAccount.takes(u); // sign-in with SavAccount goes there, or to its app, and comes back
            if (isAppUrl(u)) {
                String from = view.getUrl();
                if (from != null && isMovePage(Uri.parse(from))) getSharedPreferences("illerom", MODE_PRIVATE).edit().putBoolean("moved", true).apply();
                if (u.equals(request.getUrl())) return false;
                view.loadUrl(u.toString());
                return true;
            }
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
            String retry = JSONObject.quote(request.getUrl().toString());
            String html = "<!doctype html><meta name=viewport content='width=device-width,initial-scale=1'>"
                    + "<body style=\"font-family:sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:90vh;text-align:center;padding:24px;background:#12061A;color:#B399C2\">"
                    + "<h2 style='color:#F5EBF8;margin:0 0 8px'>" + getString(R.string.offline_title) + "</h2><p>" + getString(R.string.offline_text) + "</p>"
                    + "<button onclick='location.href=" + retry + "' style='margin-top:16px;padding:12px 26px;border:0;border-radius:999px;background:#D946EF;color:#fff;font-size:16px;font-weight:bold'>"
                    + getString(R.string.offline_retry) + "</button></body>";
            applyBars(true);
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

    // ------------------------------------------------------------------ accounts (GameKit)

    /** SavAccount: its sign-in page opens here and comes back to the game. */
    private boolean isSavAccount(Uri u) {
        return u != null && "https".equals(u.getScheme()) && "www.savaccount.eu".equalsIgnoreCase(u.getHost());
    }

    /** Calls window.GameKitNative.result(kind, value, error) in the page. */
    private void sendResult(String kind, String value, String error) {
        String js = "window.GameKitNative&&GameKitNative.result(" + JSONObject.quote(kind) + ","
                + (value == null ? "null" : JSONObject.quote(value)) + ","
                + (error == null ? "null" : JSONObject.quote(error)) + ")";
        runOnUiThread(() -> web.evaluateJavascript(js, null));
    }

    /** "Continue with Google" with the system account picker: Google sign-in does not run inside a WebView. */
    private void googleSignIn(String webClientId) {
        String page = web.getUrl();
        if (page == null || !isAppUrl(Uri.parse(page))) return; // only the game's own pages may ask
        if (webClientId == null || webClientId.isEmpty()) { sendResult("google", null, "not configured"); return; }
        // The ID token is issued for the web client: the server verifies it exactly as on the website
        GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(webClientId).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
        CredentialManager.create(this).getCredentialAsync(this, request, new CancellationSignal(), this::runOnUiThread,
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse response) {
                        Credential c = response.getCredential();
                        if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                            try {
                                sendResult("google", GoogleIdTokenCredential.createFrom(c.getData()).getIdToken(), null);
                            } catch (Exception e) {
                                sendResult("google", null, "invalid credential");
                            }
                        } else {
                            sendResult("google", null, "unexpected credential");
                        }
                    }

                    @Override
                    public void onError(GetCredentialException e) {
                        // "[16] Account reauth failed" arrives right after an account is picked when this app (package + signing
                        // SHA-1) is not an Android OAuth client in Google Cloud: not the user's doing
                        String m = e.getMessage() == null ? "" : e.getMessage();
                        if (m.contains("[16]") || m.toLowerCase(java.util.Locale.ROOT).contains("reauth")) sendResult("google", null, "error 16");
                        else if (e instanceof GetCredentialCancellationException) sendResult("google", null, "cancelled");
                        else sendResult("google", null, e.getClass().getSimpleName());
                    }
                });
    }

    /** Only the game's own pages may use the bridge. */
    private boolean onGamePage() {
        String page = web.getUrl();
        return page != null && isAppUrl(Uri.parse(page));
    }

    /** window.GameKitAndroid, used by gamekit/kit.js (its methods run on a background thread). */
    private class GameKitBridge {
        @JavascriptInterface
        public void googleSignIn(String webClientId) {
            runOnUiThread(() -> MainActivity.this.googleSignIn(webClientId));
        }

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
