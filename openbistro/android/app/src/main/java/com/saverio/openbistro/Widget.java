package com.saverio.openbistro;

// Written by native/android/generate.mjs from native/android/Widget/Widget.java: do not edit by hand.

import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.util.Log;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * A widget of the home screen, the same as the one for iPhone, iPad and Mac: what it shows is in WidgetData, how it is drawn in
 * WidgetFace. An app may have more of them (native/widgets.json): the system wants a class for each, at the end of this file.
 *
 * It is drawn again every half an hour, when it changes size, when the app is left (WidgetLink), and, with an alarm that wakes
 * nobody up, when the next frame of the answer begins. Light and dark are both drawn: the layout shows the one of the phone.
 */
public class Widget extends AppWidgetProvider {
    private static final String MOMENT = "moment";
    private static final Handler WORK;
    static {
        HandlerThread t = new HandlerThread("widget");
        t.start();
        WORK = new Handler(t.getLooper());
    }

    private WidgetFacts.Kind kind() {
        for (WidgetFacts.Kind k : WidgetFacts.KINDS) if (k.type == getClass()) return k;
        return WidgetFacts.KINDS[0];
    }

    @Override
    public void onReceive(Context c, Intent i) {
        if (MOMENT.equals(i.getAction())) later(() -> { for (WidgetFacts.Kind k : WidgetFacts.KINDS) draw(c, k, ids(c, k)); alarm(c); });
        else super.onReceive(c, i);
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        WidgetFacts.Kind k = kind();
        later(() -> {
            boolean due = WidgetData.due(c, k);
            if (!due || WidgetData.answer(c, k) != null) draw(c, k, ids); // at once, with what there is
            if (due) { WidgetData.ask(c, k); draw(c, k, ids); }
            alarm(c);
        });
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle size) {
        WidgetFacts.Kind k = kind();
        later(() -> draw(c, k, new int[]{id}));
    }

    /** The last one has been taken away: nothing of the account stays for it. */
    @Override
    public void onDisabled(Context c) {
        WidgetFacts.Kind k = kind();
        if (WidgetFacts.SITE) later(() -> WidgetData.write(c, "answer" + k.id, null));
    }

    /** After the end of onReceive(), away from the main thread. The system waits ten seconds: with a slow connection it goes on without. */
    private void later(Runnable what) {
        PendingResult r = goAsync();
        AtomicBoolean open = new AtomicBoolean(r != null);
        Runnable end = () -> { if (open.getAndSet(false)) r.finish(); };
        work(() -> { try { what.run(); } finally { end.run(); } });
        new Handler(Looper.getMainLooper()).postDelayed(end, 8000);
    }

    /** A widget that cannot be drawn never closes the app. */
    private static void work(Runnable what) {
        WORK.post(() -> { try { what.run(); } catch (RuntimeException e) { Log.w("Widget", e); } });
    }

    /** The app has been left: the widgets show what was done in it. */
    static void refresh(Context c) {
        work(() -> {
            for (WidgetFacts.Kind k : WidgetFacts.KINDS) {
                int[] ids = ids(c, k);
                if (ids.length == 0) continue;
                if (WidgetFacts.SITE) WidgetData.ask(c, k);
                draw(c, k, ids);
            }
            alarm(c);
        });
    }

    private static int[] ids(Context c, WidgetFacts.Kind k) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        return m == null ? new int[0] : m.getAppWidgetIds(new ComponentName(c, k.type));
    }

    /** For the next frame of any of them. Not exact, and without waking the phone: it is for who looks at it. */
    private static void alarm(Context c) {
        long at = Long.MAX_VALUE, now = System.currentTimeMillis();
        for (WidgetFacts.Kind k : WidgetFacts.KINDS) {
            JSONObject a = ids(c, k).length == 0 ? null : WidgetData.answer(c, k);
            if (a != null) at = Math.min(at, WidgetData.next(a, now));
        }
        AlarmManager m = c.getSystemService(AlarmManager.class);
        PendingIntent p = PendingIntent.getBroadcast(c, 0, new Intent(c, Widget.class).setAction(MOMENT), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (m == null) return;
        if (at == Long.MAX_VALUE) m.cancel(p); else m.setWindow(AlarmManager.RTC, at + 1000, 10 * 60_000, p);
    }

    // ------------------------------------------------------------------ drawing

    private static void draw(Context c, WidgetFacts.Kind k, int[] ids) {
        if (ids.length == 0) return;
        JSONObject answer = WidgetData.answer(c, k), frame = answer == null ? new JSONObject() : WidgetData.frame(answer, System.currentTimeMillis());
        try {
            if (answer == null) frame.put("title", c.getString(k.name)).put("empty", c.getString(WidgetData.sentence(c, k)));
        } catch (JSONException e) { return; }
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int id : ids) {
            List<SizeF> sizes = sizes(c, m.getAppWidgetOptions(id));
            for (float room = 1; room > 0.1f; room /= 2) try { // a launcher with less memory than usual: smaller pictures
                m.updateAppWidget(id, views(c, k, frame, answer == null ? null : answer.optJSONObject("pictures"), sizes, room));
                break;
            } catch (IllegalArgumentException e) { /* too big */ }
        }
    }

    /** The sizes it may have, in dp, first the one of how the phone is held now: upright it is narrower and taller. */
    @SuppressWarnings("deprecation")
    private static List<SizeF> sizes(Context c, Bundle o) {
        List<SizeF> all = Build.VERSION.SDK_INT >= 31 ? o.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES) : null;
        if (all == null || all.isEmpty()) {
            all = new ArrayList<>();
            float w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
            float w2 = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH), h2 = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT);
            all.add(w > 0 && h > 0 ? new SizeF(w, h) : new SizeF(160, 180)); // a launcher that says nothing
            all.add(w2 > 0 && h2 > 0 ? new SizeF(w2, h2) : all.get(0));
        } else all = new ArrayList<>(new LinkedHashSet<>(all));
        boolean upright = c.getResources().getConfiguration().orientation != Configuration.ORIENTATION_LANDSCAPE;
        all.sort((a, b) -> Float.compare(a.getWidth() / a.getHeight(), b.getWidth() / b.getHeight()) * (upright ? 1 : -1));
        return all;
    }

    /**
     * All the pictures of a widget may take six bytes for each pixel of the screen (AppWidgetService). The first size, the one
     * that is seen now, comes at full quality wherever it is possible, the others share what is left.
     */
    private static RemoteViews views(Context c, WidgetFacts.Kind k, JSONObject frame, JSONObject pictures, List<SizeF> sizes, float room) {
        DisplayMetrics d = c.getResources().getDisplayMetrics();
        double all = 5.5 * d.widthPixels * d.heightPixels * room, rest = 0;
        for (SizeF s : sizes) rest += bytes(s, d.density);
        Map<SizeF, RemoteViews> made = new HashMap<>();
        List<RemoteViews> two = new ArrayList<>();
        for (int i = 0; i < sizes.size(); i++) {
            double mine = bytes(sizes.get(i), d.density), may = i == 0 && sizes.size() > 1 ? Math.max(all * 0.75, all - (rest - mine)) : all * mine / rest;
            float density = d.density * (float) Math.min(1, Math.sqrt(may / mine));
            all -= bytes(sizes.get(i), density);
            rest -= mine;
            RemoteViews v = one(c, k, frame, pictures, sizes.get(i), density);
            made.put(sizes.get(i), v);
            two.add(v);
        }
        if (Build.VERSION.SDK_INT >= 31) return new RemoteViews(made);
        boolean upright = sizes.get(0).getWidth() <= sizes.get(1).getWidth();
        return new RemoteViews(two.get(upright ? 1 : 0), two.get(upright ? 0 : 1)); // on its side, upright
    }

    /** Light and dark. */
    private static double bytes(SizeF s, float density) { return 8.0 * s.getWidth() * s.getHeight() * density * density; }

    @SuppressLint("ResourceType") // android.R.id.background: what the system gives its round corners to
    private static RemoteViews one(Context c, WidgetFacts.Kind k, JSONObject frame, JSONObject pictures, SizeF s, float density) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        WidgetFace day = new WidgetFace(c, k, frame, pictures, s.getWidth(), s.getHeight(), density, false), night = new WidgetFace(c, k, frame, pictures, s.getWidth(), s.getHeight(), density, true);
        v.setInt(android.R.id.background, "setBackgroundResource", 0);
        v.setViewVisibility(R.id.widget_logo, View.GONE);
        v.setImageViewBitmap(R.id.widget_day, day.image);
        v.setImageViewBitmap(R.id.widget_night, night.image);
        v.setContentDescription(android.R.id.background, day.says());
        v.setOnClickPendingIntent(android.R.id.background, open(c, WidgetFace.text(frame, "go")));
        v.removeAllViews(R.id.widget_taps);
        float px = c.getResources().getDisplayMetrics().density;
        for (WidgetFace.Tap t : day.taps) { // over the picture there is one empty view for each row
            RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.widget_tap);
            r.setViewPadding(R.id.widget_tap, Math.round(t.at.left * px), Math.round(t.at.top * px), Math.round((s.getWidth() - t.at.right) * px), Math.round((s.getHeight() - t.at.bottom) * px));
            r.setContentDescription(R.id.widget_row, t.says);
            r.setOnClickPendingIntent(R.id.widget_row, open(c, t.go));
            v.addView(R.id.widget_taps, r);
        }
        return v;
    }

    /** The first address of the app needs no address: who is in the middle of a game stays there. */
    private static PendingIntent open(Context c, String go) {
        Intent i = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (go.startsWith("#") || go.startsWith("?")) i.setAction(Intent.ACTION_VIEW).setData(Uri.parse(WidgetData.page(go)));
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    public static class Tables extends Widget {}
    public static class Kitchen extends Widget {}
    public static class Takeaway extends Widget {}
    public static class Today extends Widget {}
    public static class Shifts extends Widget {}
    public static class Actions extends Widget {}
}
