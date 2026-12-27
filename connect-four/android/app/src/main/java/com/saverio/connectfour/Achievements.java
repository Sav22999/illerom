package com.saverio.connectfour;

import android.app.Activity;
import android.content.Context;
import android.util.Log;

import com.google.android.gms.games.GamesSignInClient;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.PlayGamesSdk;

import org.json.JSONArray;
import org.json.JSONException;

import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

/**
 * The achievements of Google Play Games. The page says which ones have been reached (its own ids); their Google ids are in
 * res/values/play-games.xml as achievement_ID. While game_services_project_id is empty there everything here is off.
 * All the methods run on the main thread, except on(). Nothing that happens here may stop the game: whatever Google Play
 * services throw (missing, old, switched off, badly set up) is written in the log and the achievements wait.
 */
final class Achievements {
    private static final int REQUEST_LIST = 9003;

    /** Already handed to Google since the app was opened: the page repeats the whole list every time. */
    private static final Set<String> sent = Collections.synchronizedSet(new HashSet<>());
    private static String reached = "[]";

    private Achievements() {
    }

    static boolean on(Context c) {
        return !c.getString(R.string.game_services_project_id).isEmpty();
    }

    /** At every start: Google signs in by itself who already has a Play Games profile. */
    static void start(Context c) {
        safely(() -> {
            if (on(c)) PlayGamesSdk.initialize(c.getApplicationContext());
        });
    }

    /** json: the ids reached so far. Without a Play Games profile they wait for the player to sign in. */
    static void unlock(Activity a, String json) {
        if (json == null) return;
        reached = json;
        safely(() -> {
            if (!on(a)) return;
            PlayGames.getGamesSignInClient(a).isAuthenticated().addOnCompleteListener(t -> safely(() -> {
                if (alive(a) && t.isSuccessful() && t.getResult().isAuthenticated()) send(a);
            }));
        });
    }

    /** Google's own list; asks to sign in first when needed. */
    static void show(Activity a) {
        safely(() -> {
            if (!on(a)) return;
            GamesSignInClient client = PlayGames.getGamesSignInClient(a);
            client.isAuthenticated().addOnCompleteListener(t -> safely(() -> {
                if (!alive(a)) return;
                if (t.isSuccessful() && t.getResult().isAuthenticated()) {
                    open(a);
                    return;
                }
                client.signIn().addOnCompleteListener(r -> safely(() -> {
                    if (!alive(a) || !r.isSuccessful() || !r.getResult().isAuthenticated()) return;
                    sent.clear(); // maybe another player
                    send(a);
                    open(a);
                }));
            }));
        });
    }

    private static boolean alive(Activity a) {
        return !a.isFinishing() && !a.isDestroyed();
    }

    private static void safely(Runnable what) {
        try {
            what.run();
        } catch (RuntimeException | LinkageError e) {
            Log.w("Achievements", "Play Games is not available", e);
        }
    }

    @SuppressWarnings("deprecation")
    private static void open(Activity a) {
        PlayGames.getAchievementsClient(a).getAchievementsIntent().addOnCompleteListener(t -> safely(() -> {
            if (alive(a) && t.isSuccessful()) a.startActivityForResult(t.getResult(), REQUEST_LIST);
        }));
    }

    @SuppressWarnings("DiscouragedApi")
    private static void send(Activity a) {
        try {
            JSONArray ids = new JSONArray(reached);
            for (int i = 0; i < ids.length(); i++) {
                String id = ids.getString(i);
                if (!id.matches("[a-z0-9_]{1,40}")) continue;
                int res = a.getResources().getIdentifier("achievement_" + id, "string", a.getPackageName());
                if (res == 0 || !sent.add(id)) continue;
                PlayGames.getAchievementsClient(a).unlockImmediate(a.getString(res)).addOnCompleteListener(t -> {
                    if (!t.isSuccessful()) sent.remove(id); // again with the next list
                });
            }
        } catch (JSONException ignored) {
            // not a list: nothing to unlock
        }
    }
}
