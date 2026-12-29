package com.saverio.mycurriculum;

// Written by native/android/generate.mjs from native/android/Widget/WidgetFace.java: do not edit by hand.

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.text.TextUtils;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Draws a widget as a picture, because a launcher knows only few kinds of views: so all of them look as on iPhone, iPad and Mac
 * (native/apple/Widget/Face.swift, whose names are the same here). What there is to show comes ready (widgets/README.md) and
 * decides the layout. The colours are of WidgetFacts, where native/paint.mjs has measured that all that is written can be
 * read: nothing is written half transparent, and nothing is drawn behind the words.
 */
@SuppressLint("ViewConstructor") // these views are drawn here and never shown
final class WidgetFace {

    /** A row or a tile that leads somewhere: where it is in the picture, in dp, and what it says. */
    static final class Tap {
        final RectF at = new RectF();
        final String go, says;
        Tap(String go, String says) { this.go = go; this.says = says; }
    }

    private static final class Line {
        final String title, sub, label, tone, icon, go;
        Line(JSONObject o) { title = text(o, "title"); sub = text(o, "sub"); label = text(o, "label"); tone = text(o, "tone"); icon = text(o, "icon"); go = text(o, "go"); }
        String says() { return join(", ", title, sub, label); }
    }

    private static final int REGULAR = 400, MEDIUM = 500, SEMI = 600, BOLD = 700;
    private static final int WRAP = ViewGroup.LayoutParams.WRAP_CONTENT, MATCH = ViewGroup.LayoutParams.MATCH_PARENT;
    private static final float MARGIN = 16, AWNING = 14, FOLD = 22;

    private final Context c;
    private final WidgetFacts.Kind kind;
    private final float width, height, dot, font; // the first two in dp; pixels for each dp; how big the person wants the texts
    private final boolean night, rtl, small, medium, large;
    private final List<Line> items = new ArrayList<>();
    private final String title, note, tone, empty, go, value, what, bigTone;
    private final double progress;
    private final JSONArray week;
    private final Bitmap picture;
    private boolean tiny;
    private float left = MARGIN, top = MARGIN, room, tall, scale = 1; // where the words begin, and the width and the height for them
    final List<Tap> taps = new ArrayList<>();
    final Bitmap image;

    /** density: pixels of the picture for each dp. */
    WidgetFace(Context c, WidgetFacts.Kind kind, JSONObject frame, JSONObject pictures, float width, float height, float density, boolean night) {
        this.c = c; this.kind = kind; this.width = width; this.height = height; this.dot = density; this.night = night;
        font = Math.max(0.9f, Math.min(1.3f, c.getResources().getConfiguration().fontScale));
        title = text(frame, "title"); note = text(frame, "note"); tone = text(frame, "tone"); empty = text(frame, "empty"); go = text(frame, "go");
        JSONArray all = frame.optJSONArray("items");
        for (int i = 0; all != null && i < all.length(); i++) if (all.optJSONObject(i) != null) items.add(new Line(all.optJSONObject(i)));
        JSONObject big = frame.optJSONObject("big");
        value = big == null ? null : text(big, "value"); what = big == null ? "" : text(big, "text"); bigTone = big == null ? "" : text(big, "tone");
        progress = frame.optDouble("progress", -1);
        week = frame.optJSONArray("week");
        picture = picture(pictures == null ? null : pictures.optJSONObject(text(frame, "picture")));
        rtl = title.codePoints().map(Character::getDirectionality).filter(d -> d >= 0 && d <= Character.DIRECTIONALITY_RIGHT_TO_LEFT_ARABIC).findFirst().orElse(0) != 0;
        small = width < 250 || (picture != null && width < height * 1.45f && height < 270);
        large = !small && height >= 270;
        medium = !small && !large;
        if (WidgetFacts.PAPER.equals("agenda")) top += 8;
        room = width - 2 * MARGIN;
        tall = height - top - MARGIN;

        image = Bitmap.createBitmap(Math.max(1, Math.round(width * dot)), Math.max(1, Math.round(height * dot)), Bitmap.Config.ARGB_8888);
        Canvas g = new Canvas(image);
        g.save();
        g.scale(dot, dot);
        paper(g);
        g.restore();
        View inside = home();
        inside.setLayoutDirection(rtl ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        inside.measure(exactly(room), exactly(tall));
        inside.layout(0, 0, inside.getMeasuredWidth(), inside.getMeasuredHeight());
        g.translate(left * dot, top * dot);
        inside.draw(g);
        collect(inside, left * dot, top * dot);
        corners(new Canvas(image));
    }

    /** All that is written, for who does not see it. */
    String says() {
        List<String> all = new ArrayList<>();
        for (Line l : items) all.add(l.says());
        return join(". ", join(", ", title, note), value == null ? "" : value + " " + what, TextUtils.join(". ", all), items.isEmpty() ? empty : "");
    }

    static String text(JSONObject o, String k) { return o.isNull(k) ? "" : o.optString(k); }

    private static String join(String with, String... parts) {
        StringBuilder s = new StringBuilder();
        for (String p : parts) if (!p.isEmpty()) s.append(s.length() == 0 ? "" : with).append(p);
        return s.toString();
    }

    private Bitmap picture(JSONObject two) {
        String s = two == null ? "" : text(two, night ? "dark" : "light");
        if (s.indexOf(',') < 0) return null;
        try {
            byte[] b = Base64.decode(s.substring(s.indexOf(',') + 1), Base64.DEFAULT);
            return BitmapFactory.decodeByteArray(b, 0, b.length);
        } catch (IllegalArgumentException e) { return null; }
    }

    // ------------------------------------------------------------------ which layout

    private View home() {
        if (picture != null) return pictured();
        if (kind.look.equals("countdown") && value != null && !items.isEmpty()) return countdown(items.get(0), items.subList(1, items.size()));
        if (value != null && !kind.rows()) return numbered();
        if (!items.isEmpty() && kind.look.equals("grid")) return grid();
        if (!items.isEmpty() && kind.look.equals("floor")) return floor();
        return fitting(more(large ? 6 : 3), (s, n) -> {
            if (items.isEmpty()) s.add(nothing()); else if (small) shorts(s, items, n); else lines(s, items, n);
        });
    }

    /** The board, the grid or the picture of a game. */
    private View pictured() {
        if (small) { // what it says comes before the number, which is in the picture too
            left -= 4; top -= 4; room += 8; tall += 8;
            Stack s = column(6), under = row(6);
            s.setGravity(Gravity.CENTER);
            Word says = word(title, 13, BOLD, "text", 1), n = value == null ? null : word(value, 13, BOLD, "accentInk", 1);
            says.least = 0.8f;
            boolean both = n != null && says.wide() + n.wide() + 6 * dot <= room * dot;
            under.add(says, 0, WRAP, 1);
            if (both) under.add(n);
            float free = tall - 6 - 19 * font, side = Math.min(room, free);
            s.add(drawn(side));
            boolean wide = room - side > 24, within = wide && says.wide() + (both ? n.wide() + 6 * dot : 0) <= side * dot; // much wider than the picture: under it
            if (wide && !within && !both) says.setGravity(Gravity.CENTER);
            s.add(under, within ? px(side) : MATCH, WRAP, 0);
            shorts(s, items, (int) ((free - side) / (40 * font))); // where the widget is taller than on an iPhone
            return s;
        }
        if (medium) {
            float side = Math.min(tall + 8, room * 0.47f), whole = room + 4;
            room = whole - side - 14;
            View beside = fitting(more(3), (s, n) -> {
                if (value != null) s.add(beside());
                if (items.isEmpty()) s.add(nothing()); else lines(s, items, n);
            });
            Stack s = row(14);
            s.add(drawn(side));
            s.add(beside, 0, WRAP, 1);
            room = whole; // the picture goes a little towards the edge
            if (!rtl) left -= 4;
            top -= 4; tall += 8;
            return s;
        }
        Line l = value == null && !items.isEmpty() ? items.get(0) : null;
        float side = Math.min(tall * 0.56f, room * 0.59f);
        return fitting(more(4), (s, n) -> {
            Stack top = row(16), says = column(12);
            top.add(drawn(side));
            if (value != null) says.add(number(44));
            if (l != null) { // without a number, the first row takes its place
                Stack one = column(3);
                one.add(word(l.title, 17, SEMI, "text", 3));
                if (!l.sub.isEmpty()) one.add(word(l.sub, 13, REGULAR, "muted", 3));
                if (!l.label.isEmpty()) one.add(word(l.label, 15, BOLD, l.tone.isEmpty() ? "accentInk" : l.tone + "Ink", 2));
                says.add(leads(one, l));
            } else if (value == null) says.add(nothing());
            if (week != null) says.add(week(14));
            top.add(says, 0, WRAP, 1);
            s.add(top);
            lines(s, items.subList(l == null ? 0 : 1, items.size()), n);
        });
    }

    /** The days left on a present, what it is for beside it, then what comes after. */
    private View countdown(Line l, List<Line> rest) {
        if (small) return fitting(more(2), (s, n) -> {
            s.add(days(n > 1 ? 44 : 36));
            Word w = word(l.title, 15, SEMI, "text", n > 1 ? 2 : 1);
            w.least = 0.85f;
            s.add(leads(w, l));
            shorts(s, rest, n - 2);
        });
        return fitting(more(large ? 5 : 2), (s, n) -> {
            Stack first = row(12), says = column(1);
            first.add(days(large ? 58 : 40));
            says.add(word(l.title, 17, SEMI, "text", 2));
            if (!l.sub.isEmpty()) says.add(word(l.sub, 13, REGULAR, "muted", 1));
            first.add(says, 0, WRAP, 1);
            s.add(leads(first, l));
            lines(s, rest, n);
        });
    }

    private View numbered() {
        if (small) return fitting(more(3), (s, n) -> {
            if (progress >= 0) {
                s.add(tiny ? ring(42, 6) : ring((n > 1 ? 74 : 62) * scale, 9 * scale));
                s.add(caption());
            } else {
                s.add(number(40));
                if (week != null && n > 1) s.add(week(11));
            }
            shorts(s, items, progress >= 0 || week != null ? n - 3 : n - 2);
        });
        if (medium) return fitting(more(3), (s, n) -> {
            Stack all = row(16), first = column(6), right = column(n > 2 ? 3 : 7);
            all.setGravity(Gravity.TOP);
            if (progress >= 0) {
                first.add(tiny ? ring(42, 6) : ring(62 * scale, 8 * scale));
                first.add(caption());
            } else {
                first.add(number(36));
                if (week != null) first.add(week(11));
            }
            if (items.isEmpty()) right.add(nothing()); else lines(right, items, n);
            all.add(first, px((value.length() > 6 ? 132 : 108) * Math.min(font, 1.15f)), WRAP, 0);
            all.add(right, 0, WRAP, 1);
            s.add(all);
        });
        return fitting(more(5), (s, n) -> {
            Stack top = row(progress >= 0 ? 16 : 18);
            if (progress >= 0) {
                top.add(ring(96, 11));
                top.add(word(what, 17, SEMI, "text", 3), 0, WRAP, 1);
            } else {
                top.add(number(52));
                if (week != null) top.add(week(16));
            }
            s.add(top);
            if (items.isEmpty()) s.add(nothing()); else lines(s, items, n);
        });
    }

    // ------------------------------------------------------------------ as much as there is room for

    private interface Rows { void fill(Stack s, int n); }

    /** How many rows are worth trying: on Android a widget is often taller than on an iPhone. */
    private int more(int rows) { return Math.min(8, rows + Math.max(0, (int) ((tall - (large ? 322 : 126)) / (large ? 44 : 36)))); }

    /** Each number of rows first at ease, then closer; where not even one has room, without the title, then all smaller. */
    private View fitting(int rows, Rows inside) {
        Stack s = null;
        for (int pass = 0; pass < 4; pass++) {
            scale = pass < 2 ? 1 : 0.88f;
            tiny = pass == 3;
            for (int k = rows * 2 + 1; k > 1; k--) {
                s = column((large ? 10f : 7f) / (k % 2 == 1 ? 1 : 2));
                if (pass == 0) s.add(head());
                inside.fill(s, k / 2);
                s.measure(exactly(room), View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED));
                if (s.getMeasuredHeight() <= tall * dot + 1) return s;
            }
        }
        return s;
    }

    private View head() {
        Stack s = row(6);
        Word name = word(title, 13, BOLD, "accentInk", 1);
        name.least = 0.8f;
        if (!small || name.wide() * name.least <= (room - 26) * dot) s.add(new Drawn(20, 20, (g, w, h) -> {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inScaled = false;
            o.inSampleSize = Math.max(1, (int) (264 / (w * dot))); // close to its size here, or it comes out rough
            rounded(g, BitmapFactory.decodeResource(c.getResources(), R.drawable.widget_logo, o), w, 5);
        })); // the name says more than the logo, where there is no room for both
        s.add(name);
        if (WidgetFacts.PAPER.equals("countdown")) ((LinearLayout.LayoutParams) name.getLayoutParams()).setMarginEnd(px(34 * bow())); // the ribbon
        if (!small && !note.isEmpty() && (large || picture == null)) {
            Word n = word(note, 12, SEMI, ink(tone), 1);
            n.spare = true;
            if (WidgetFacts.PAPER.equals("paper")) n.setPaddingRelative(0, n.getPaddingTop(), px(FOLD - MARGIN + 6), n.getPaddingBottom());
            n.setGravity(Gravity.END);
            s.add(n, 0, WRAP, 1);
        }
        return s;
    }

    /** How tall the title is, beside its logo. */
    private float titled() { return Math.max(20, 18 * font); }

    /** The ribbon is smaller on a small widget. */
    private float bow() { return Math.min(1, Math.min(width, height) / 150); }

    // ------------------------------------------------------------------ tiles

    private interface Tile { View of(Line l); }

    /** Rows of tiles, all as big as there is room for. */
    private void tiles(Stack s, List<Line> all, int columns, float least, float room, Tile tile) {
        float gap = large ? 8 : 6;
        int rows = Math.max(1, (int) ((room + gap) / (least + gap)));
        List<Line> shown = all.subList(0, Math.min(all.size(), columns * rows));
        rows = (shown.size() + columns - 1) / columns;
        Stack box = column(gap);
        for (int r = 0; r < rows; r++) {
            Stack line = row(gap);
            for (int i = r * columns; i < (r + 1) * columns; i++)
                line.add(i < shown.size() ? leads(tile.of(shown.get(i)), shown.get(i)) : new View(c), 0, MATCH, 1);
            box.add(line, MATCH, px(Math.min(74, (room - gap * (rows - 1)) / rows)), 0);
        }
        s.add(box);
    }

    private View grid() {
        boolean go = true; // only where to go
        for (Line l : items) if (!l.sub.isEmpty()) go = false;
        if (!go && small) return fitting(more(3), (s, n) -> {
            for (Line l : items.subList(0, Math.min(n, items.size()))) {
                Stack one = row(7);
                one.add(icon(l, 20, l.tone.isEmpty() ? "accentInk" : l.tone + "Ink"));
                one.add(named(l, null), 0, WRAP, 1);
                s.add(leads(one, l));
            }
        });
        float gap = go && small ? 8 : large || go ? 10 : 7, head = titled() + gap;
        Stack s = column(gap);
        if (go && small) {
            Line l = items.get(0);
            Stack one = column(6);
            one.setGravity(Gravity.CENTER);
            one.setBackground(shape(12, colour(l.tone.isEmpty() ? "accentSoft" : l.tone + "Soft"), 0, 0));
            boolean named = tall - head >= 66;
            one.add(icon(l, Math.min(44, tall - (named ? head : 0) - 45 * font), "accentInk"));
            Word w = word(l.title, 15, BOLD, "accentInk", 1);
            w.least = 0.8f;
            one.add(w);
            if (named) s.add(head());
            s.add(leads(one, l), MATCH, 0, 1);
        } else if (go) {
            boolean named = large || tall >= head + 114; // on an iPhone there is no room for the title too
            if (named) s.add(head());
            tiles(s, items, large ? Math.max(2, (int) (room / 150)) : Math.max(3, (int) (room / (tall < 114 ? 76 : 100))), 54, tall - (named ? head : 0), l -> {
                Stack one = column(4);
                one.setGravity(Gravity.CENTER);
                one.setPadding(px(4), 0, px(4), 0);
                one.setBackground(shape(12, colour(l.tone.isEmpty() ? "accentSoft" : l.tone + "Soft"), 0, 0));
                one.add(icon(l, 24, "accentInk"));
                Word w = word(l.title, 12, SEMI, "accentInk", 1);
                w.least = 0.85f;
                one.add(w);
                return one;
            });
        } else {
            s.add(head());
            tiles(s, items, Math.max(2, (int) (room / 150)), 46, tall - head, l -> {
                String ink = l.tone.isEmpty() ? "accentInk" : l.tone + "Ink";
                Stack one = row(8);
                one.setPadding(px(9), 0, px(9), 0);
                one.setBackground(shape(12, colour(l.tone.isEmpty() ? "accentSoft" : l.tone + "Soft"), 0, 0));
                one.add(icon(l, 24, ink));
                one.add(named(l, ink), 0, WRAP, 1);
                return one;
            });
        }
        return s;
    }

    /** What there is to say of it, or how much is in it. */
    private View named(Line l, String ink) {
        Stack s = column(0);
        s.add(word(l.title, 13, SEMI, ink == null ? "text" : ink, 1));
        Word w = word(l.label.isEmpty() ? l.sub : l.label, 12, l.label.isEmpty() ? REGULAR : SEMI, ink != null ? ink : ink(l.label.isEmpty() ? "" : l.tone), 1);
        w.least = 0.9f;
        s.add(w);
        return s;
    }

    /** The tables of a restaurant, each in the colour of what it needs, and with its word: the free ones are only outlined. */
    private View floor() {
        float gap = large ? 10 : 7;
        Stack s = column(gap);
        s.add(head());
        int columns = small ? Math.max(2, (int) ((room + 6) / (36 * font + 6))) : Math.min(8, Math.max(5, (int) ((room + 6) / 62)));
        tiles(s, items, columns, 42 * font, tall - titled() - gap, l -> {
            String ink = l.tone.isEmpty() ? "muted" : l.tone + "Ink";
            Stack one = column(0);
            one.setGravity(Gravity.CENTER);
            one.setPadding(px(2), 0, px(2), 0);
            one.setBackground(shape(10, l.tone.isEmpty() ? 0 : colour(l.tone + "Soft"), colour(l.tone.isEmpty() ? "bar" : l.tone), l.tone.isEmpty() || l.tone.equals("accent") ? 1 : 1.5f));
            Word name = word(l.title, 15, BOLD, ink, 1), says = word(l.sub, 11, SEMI, ink, 1);
            name.least = 0.7f;
            says.least = 0.85f;
            one.add(name);
            one.add(says);
            return one;
        });
        return s;
    }

    // ------------------------------------------------------------------ rows

    private float name() { return large ? 15 : 13; }

    private void lines(Stack s, List<Line> all, int n) {
        for (Line l : all.subList(0, Math.max(0, Math.min(n, all.size())))) {
            String ink = l.tone.isEmpty() ? "accentInk" : l.tone + "Ink";
            Stack one = row(8);
            View whole = one;
            switch (kind.look) {
                case "agenda": // the hour on the left, as in the book of a restaurant
                    Word hour = word(l.label, name(), SEMI, ink, 1);
                    hour.setMinWidth(px(42 * font));
                    one.add(hour);
                    one.add(bar(l), px(3), MATCH, 0);
                    one.add(words(l), 0, WRAP, 1);
                    break;
                case "shelf": // of the fridge, with its date on a label
                    if (medium) { // one line each: so there is room for more
                        Stack both = row(8);
                        Word sub = word(l.sub, 12, REGULAR, "muted", 1);
                        sub.spare = true;
                        both.add(word(l.title, name(), SEMI, "text", 1));
                        both.add(sub);
                        one.add(both, 0, WRAP, 1);
                    } else one.add(words(l), 0, WRAP, 1);
                    if (!l.label.isEmpty()) {
                        Word date = word(l.label, 12, SEMI, ink, 1);
                        date.setPadding(px(8), px(3), px(8), px(3));
                        date.setBackground(shape(99, colour(l.tone.isEmpty() ? "accentSoft" : l.tone + "Soft"), 0, 0));
                        one.add(date);
                    }
                    Stack shelf = column(3);
                    shelf.add(one);
                    shelf.add(new Drawn(0, 2, (g, w, h) -> g.drawRoundRect(0, 0, w, h, 1, 1, fill("track"))), MATCH, px(2), 0);
                    whole = shelf;
                    break;
                default:
                    one.add(bar(l), px(3), MATCH, 0);
                    if (medium && (picture != null || (value != null && !kind.look.equals("countdown")))) { // little room beside a picture or a number: when or how much goes under the name
                        Stack two = column(0);
                        two.add(word(l.title, name(), SEMI, "text", 1));
                        String under = l.label.isEmpty() ? l.sub : l.label;
                        if (!under.isEmpty()) two.add(word(under, 12, l.label.isEmpty() ? REGULAR : SEMI, ink(l.label.isEmpty() ? "" : l.tone), 1));
                        one.add(two, 0, WRAP, 1);
                    } else {
                        one.add(words(l), 0, WRAP, 1);
                        if (!l.label.isEmpty()) one.add(word(l.label, 12, SEMI, ink(l.tone), 1));
                    }
            }
            s.add(leads(whole, l));
        }
    }

    private View words(Line l) {
        Stack s = column(0);
        s.add(word(l.title, name(), SEMI, "text", 1));
        if (!l.sub.isEmpty()) s.add(word(l.sub, 12, REGULAR, "muted", large && kind.look.equals("agenda") ? 2 : 1));
        return s;
    }

    /** In the colour of what it says. */
    private View bar(Line l) { return new Drawn(3, 0, (g, w, h) -> g.drawRoundRect(0, 0, w, h, w / 2, w / 2, fill(l.tone.isEmpty() ? "bar" : l.tone))); }

    /** In the small one there is room for the name and one thing more. */
    private void shorts(Stack s, List<Line> all, int n) {
        for (Line l : all.subList(0, Math.max(0, Math.min(n, all.size())))) {
            Stack one = column(0);
            one.add(word(l.title, name(), SEMI, "text", 1));
            if (!l.label.isEmpty()) one.add(word(l.label, 12, SEMI, kind.look.equals("agenda") && l.tone.isEmpty() ? "accentInk" : ink(l.tone), 1));
            s.add(leads(one, l), MATCH, WRAP, 0);
        }
    }

    // ------------------------------------------------------------------ pieces

    private View nothing() { return word(empty, 15, REGULAR, "muted", 12); }

    private Word caption() {
        Word w = word(what, 13, MEDIUM, "muted", 2);
        w.least = 0.9f;
        return w;
    }

    private View beside() {
        Stack s = row(5);
        s.setBaselineAligned(true);
        s.setGravity(Gravity.TOP);
        s.add(word(value, 26, BOLD, "accentInk", 1));
        s.add(caption(), 0, WRAP, 1);
        return s;
    }

    private View days(float size) {
        Stack s = row(5);
        s.setBaselineAligned(true);
        s.setGravity(Gravity.TOP);
        Word n = word(value, size, BOLD, "accentInk", 1), unit = word(what, 15, SEMI, "accentInk", 1);
        unit.least = 0.75f;
        s.add(n);
        s.add(unit);
        return s;
    }

    private View number(float size) {
        Stack s = column(0), top = row(4);
        boolean streak = kind.look.equals("streak");
        if (streak) top.add(new Drawn(size * 0.72f, size * 0.72f, (g, w, h) -> drawable(g, WidgetFacts.icon("flame"), w, h, colour(bigTone.equals("ok") ? "accent" : "muted"))));
        Word n = word(value, size, BOLD, streak ? "text" : "accentInk", 1);
        n.least = 0.34f;
        top.add(n);
        s.add(top);
        s.add(caption());
        return s;
    }

    private View icon(Line l, float size, String ink) {
        return new Drawn(size, size, (g, w, h) -> { if (WidgetFacts.icon(l.icon) != 0) drawable(g, WidgetFacts.icon(l.icon), w, h, colour(ink)); });
    }

    /** The last seven days, today at the end with a ring around. */
    private View week(float size) {
        int n = week.length();
        float step = size * 1.36f, r = size / 2;
        return new Drawn(size + step * (n - 1) + 6, size + 6, (g, w, h) -> {
            if (rtl) g.scale(-1, 1, w / 2, 0);
            for (int i = 0; i < n; i++) g.drawCircle(3 + r + step * i, 3 + r, r, fill(week.optInt(i) > 0 ? "accent" : "track"));
            g.drawCircle(3 + r + step * (n - 1), 3 + r, r + 2.25f, line("text", 1.5f));
        });
    }

    private View ring(float size, float thick) {
        return new Drawn(size, size, (g, w, h) -> {
            RectF in = new RectF(thick / 2, thick / 2, w - thick / 2, h - thick / 2);
            g.drawOval(in, line("track", thick));
            if (progress > 0) g.drawArc(in, -90, 360 * (float) Math.min(1, progress), false, line("accent", thick));
            Paint p = fill("text");
            p.setTypeface(face(BOLD));
            p.setTextAlign(Paint.Align.CENTER);
            p.setTextSize(20 * font * scale);
            float free = w - thick * 3.6f;
            if (p.measureText(value) > free) p.setTextSize(20 * font * scale * Math.max(0.6f, free / p.measureText(value)));
            g.drawText(value, w / 2, h / 2 - (p.ascent() + p.descent()) / 2, p);
        });
    }

    private View drawn(float side) {
        Drawn d = new Drawn(side, side, (g, w, h) -> rounded(g, picture, w, 10));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(px(side), px(side));
        p.gravity = Gravity.CENTER;
        d.setLayoutParams(p);
        return d;
    }

    /** A square picture with round corners, w dp wide. */
    private void rounded(Canvas g, Bitmap b, float w, float radius) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        BitmapShader s = new BitmapShader(b, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
        Matrix m = new Matrix();
        m.setScale(w / b.getWidth(), w / b.getHeight());
        s.setLocalMatrix(m);
        p.setShader(s);
        g.drawRoundRect(0, 0, w, w, radius, radius, p);
    }

    private void drawable(Canvas g, int id, float w, float h, int colour) {
        Drawable d = id == 0 ? null : c.getDrawable(id);
        if (d == null) return;
        d = d.mutate();
        d.setTint(colour);
        g.save();
        g.scale(1 / dot, 1 / dot); // in pixels, or it is drawn small and then enlarged
        d.setBounds(0, 0, Math.round(w * dot), Math.round(h * dot));
        d.draw(g);
        g.restore();
    }

    private View leads(View v, Line l) {
        v.setTag(new Tap(l.go.isEmpty() ? go : l.go, l.says()));
        return v;
    }

    private void collect(View v, float x, float y) {
        x += v.getLeft();
        y += v.getTop();
        if (v.getTag() instanceof Tap) {
            Tap t = (Tap) v.getTag();
            t.at.set(x / dot, y / dot, (x + v.getWidth()) / dot, (y + v.getHeight()) / dot);
            taps.add(t);
        }
        if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) collect(((ViewGroup) v).getChildAt(i), x, y);
    }

    // ------------------------------------------------------------------ colours, measures, letters

    private int colour(String name) { return WidgetFacts.colour(name, night); }
    private static String ink(String tone) { return tone.isEmpty() ? "muted" : tone + "Ink"; }
    private int px(float dp) { return Math.round(dp * dot); }
    private int exactly(float dp) { return View.MeasureSpec.makeMeasureSpec(px(dp), View.MeasureSpec.EXACTLY); }

    private Paint fill(int colour) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(colour);
        return p;
    }
    private Paint fill(String name) { return fill(colour(name)); }
    private Paint fill(String name, double alpha) { return fill((colour(name) & 0xFFFFFF) | (int) Math.round(alpha * 255) << 24); }
    private static int white(double alpha) { return 0xFFFFFF | (int) Math.round(alpha * 255) << 24; }
    private Paint line(String name, float thick) {
        Paint p = fill(name);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(thick);
        p.setStrokeCap(Paint.Cap.ROUND);
        return p;
    }

    private GradientDrawable shape(float radius, int inside, int edge, float thick) {
        GradientDrawable d = new GradientDrawable();
        d.setCornerRadius(radius * dot);
        d.setColor(inside);
        if (thick > 0) d.setStroke(Math.max(1, px(thick)), edge);
        return d;
    }

    private static Typeface face(int weight) {
        if (Build.VERSION.SDK_INT >= 28) return Typeface.create(Typeface.SANS_SERIF, weight, false);
        return weight >= BOLD ? Typeface.DEFAULT_BOLD : weight >= MEDIUM ? Typeface.create("sans-serif-medium", Typeface.NORMAL) : Typeface.DEFAULT;
    }

    private Word word(String s, float size, int weight, String ink, int lines) { return new Word(s, size, weight, colour(ink), lines); }

    /** Some words: they end with "…" where there is no room, after getting smaller down to "least". */
    private final class Word extends TextView {
        private final float size;
        float least = 1;
        boolean spare; // better nothing than two letters

        Word(String s, float dp, int weight, int colour, int lines) {
            super(c);
            size = dp * dot * font * scale;
            setText(s);
            setTextColor(colour);
            setTypeface(face(weight));
            setTextSize(TypedValue.COMPLEX_UNIT_PX, size);
            setIncludeFontPadding(false);
            setMaxLines(lines);
            setEllipsize(TextUtils.TruncateAt.END);
            setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
            if (dp < 24) setPadding(0, Math.round(size * 0.09f), 0, Math.round(size * 0.09f));
        }

        float wide() { return getPaint().measureText(getText().toString()); }

        @Override
        protected void onMeasure(int w, int h) {
            setTextSize(TypedValue.COMPLEX_UNIT_PX, size);
            if (View.MeasureSpec.getMode(w) != View.MeasureSpec.UNSPECIFIED) {
                float free = View.MeasureSpec.getSize(w) - getPaddingLeft() - getPaddingRight(), all = wide() * (getMaxLines() > 1 ? 1.12f : 1) / getMaxLines();
                if (spare && free < Math.min(all, 44 * dot)) { setMeasuredDimension(0, 0); return; }
                if (least < 1 && all > free) setTextSize(TypedValue.COMPLEX_UNIT_PX, size * Math.max(least, free / all * 0.98f)); // a little less, or the last letter may not fit
            }
            super.onMeasure(w, h);
        }
    }

    private Stack column(float gap) { return new Stack(LinearLayout.VERTICAL, gap); }
    private Stack row(float gap) { return new Stack(LinearLayout.HORIZONTAL, gap); }

    /** One thing after the other, with the same room between them. */
    private final class Stack extends LinearLayout {
        private final int gap;

        Stack(int way, float gap) {
            super(c);
            this.gap = px(gap);
            setOrientation(way);
            setBaselineAligned(false);
            setGravity(way == HORIZONTAL ? Gravity.CENTER_VERTICAL : Gravity.TOP | Gravity.START);
        }

        void add(View v) {
            ViewGroup.LayoutParams p = v.getLayoutParams();
            boolean wide = getOrientation() == VERTICAL && !(v instanceof Drawn) && getGravity() != Gravity.CENTER;
            add(v, p != null ? p.width : wide ? MATCH : WRAP, p != null ? p.height : WRAP, 0);
        }

        void add(View v, int w, int h, float weight) {
            LayoutParams p = new LayoutParams(w, h, weight);
            if (v.getLayoutParams() instanceof LayoutParams) p.gravity = ((LayoutParams) v.getLayoutParams()).gravity;
            if (getChildCount() > 0) if (getOrientation() == VERTICAL) p.topMargin = gap; else p.setMarginStart(gap);
            addView(v, p);
        }

        /** With words on one line but of different sizes, LinearLayout forgets the room under the smaller ones. */
        @Override
        protected void onMeasure(int w, int h) {
            super.onMeasure(w, h);
            if (!isBaselineAligned()) return;
            int up = 0, tall = 0;
            for (int i = 0; i < getChildCount(); i++) up = Math.max(up, getChildAt(i).getBaseline());
            for (int i = 0; i < getChildCount(); i++) tall = Math.max(tall, up - getChildAt(i).getBaseline() + getChildAt(i).getMeasuredHeight());
            setMeasuredDimension(getMeasuredWidth(), tall);
        }
    }

    private interface Pen { void draw(Canvas g, float w, float h); }

    /** Something drawn by hand, with measures in dp: smaller where there is less room. */
    private final class Drawn extends View {
        private final float w, h;
        private final Pen pen;

        Drawn(float w, float h, Pen pen) {
            super(c);
            this.w = w; this.h = h; this.pen = pen;
        }

        @Override
        protected void onMeasure(int a, int b) { setMeasuredDimension(resolveSize(px(w), a), resolveSize(px(h), b)); }

        @Override
        protected void onDraw(Canvas g) {
            float fit = w > 0 && h > 0 ? Math.min(getWidth() / (w * dot), 1) : 1;
            g.scale(dot * fit, dot * fit);
            pen.draw(g, getWidth() / dot / fit, getHeight() / dot / fit);
        }
    }

    // ------------------------------------------------------------------ behind everything

    /** The colours of the app, and something of it drawn only in the margins, where nothing is written. */
    private void paper(Canvas g) {
        float w = width, h = height;
        Paint back = new Paint();
        back.setShader(new LinearGradient(0, 0, 0, h, colour("top"), colour("bottom"), Shader.TileMode.CLAMP));
        back.setDither(true);
        g.drawRect(0, 0, w, h, back);
        Path p = new Path();
        switch (WidgetFacts.PAPER) {
            case "agenda": // the awning of the restaurant: stripes that end round
                int n = Math.max(6, Math.round(w / 24));
                float s = w / n;
                for (int i = 0; i < n; i++) g.drawRoundRect(i * s, -10, (i + 1) * s, AWNING, s * 0.42f, s * 0.42f, i % 2 == 0 ? fill("accent") : fill(white(night ? 0.9 : 1)));
                break;
            case "countdown": // a present: a ribbon across the corner, and its bow. No word goes there (head)
                float k = bow(), far = 50 * k, x = w - far / 2, y = far / 2, out = 20 * k, wide = 22 * k;
                p.moveTo(w - far - 4 * k, 0);
                p.lineTo(w - far + 5 * k, 0);
                p.lineTo(w, far - 5 * k);
                p.lineTo(w, far + 4 * k);
                p.close();
                g.drawPath(p, fill(white(0.45)));
                for (int side = -1; side <= 1; side += 2) { // the two loops, along the ribbon
                    Path loop = new Path();
                    loop.moveTo(x, y);
                    loop.cubicTo(x + side * out + wide, y + side * out - wide, x + side * out - wide, y + side * out + wide, x, y);
                    g.drawPath(loop, fill(white(0.9)));
                }
                g.drawCircle(x, y, 3.5f * k, fill("accent"));
                break;
            case "shelf": // the handle of the fridge
                g.drawRoundRect(5, h / 2 - 22, 9, h / 2 + 22, 2, 2, fill("accent", 0.45));
                break;
            case "streak": // sparks of the forge
                for (float[] o : new float[][]{{4, 0.2f, 1.4f}, {10, 0.31f, 1}, {5, 0.45f, 1.1f}, {11, 0.6f, 1.4f}, {4, 0.74f, 1}, {9, 0.86f, 1.6f}}) {
                    g.drawCircle(o[0], h * (1 - o[1]), o[2], fill("accent", 0.75));
                    g.drawCircle(w - o[0], h * o[1], o[2], fill("accent", 0.75));
                }
                break;
            case "snow": // on the ground, and some flakes
                p.moveTo(0, h);
                p.lineTo(0, h - 7);
                p.cubicTo(w * 0.3f, h - 18, w * 0.65f, h + 1, w, h - 9);
                p.lineTo(w, h);
                p.close();
                g.drawPath(p, fill(white(0.3)));
                for (float[] o : new float[][]{{6, 0.22f, 1.8f}, {11, 0.4f, 1.2f}, {5, 0.58f, 1.5f}, {10, 0.76f, 1.9f}}) {
                    g.drawCircle(o[0], h * o[1], o[2], fill(white(0.55)));
                    g.drawCircle(w - o[0], h * (0.96f - o[1]), o[2], fill(white(0.55)));
                }
                break;
            case "paper": // the corner of the sheet, folded: what is beyond the fold is cut away (corners)
                p.moveTo(w - FOLD, 0);
                p.lineTo(w - FOLD, FOLD);
                p.lineTo(w, FOLD);
                p.close();
                g.drawPath(p, fill("accent", 0.55));
                break;
            case "tiles": // the floor of the restaurant
                for (int r = 0; r < 2; r++) for (int i = r; i * 6 < w; i += 2) g.drawRect(i * 6, h - (r + 1) * 6, i * 6 + 6, h - r * 6, fill(white(0.2)));
                break;
            default:
        }
    }

    /** As round as the other widgets of the phone. */
    private void corners(Canvas g) {
        float r = c.getResources().getDimension(R.dimen.widget_radius) / c.getResources().getDisplayMetrics().density * dot;
        Path p = new Path();
        p.addRoundRect(0, 0, image.getWidth(), image.getHeight(), r, r, Path.Direction.CW);
        p.setFillType(Path.FillType.INVERSE_WINDING);
        Paint none = fill(0);
        none.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.CLEAR));
        g.drawPath(p, none);
        if (!WidgetFacts.PAPER.equals("paper")) return;
        p.rewind();
        p.setFillType(Path.FillType.WINDING);
        p.moveTo(image.getWidth() - FOLD * dot, -1);
        p.lineTo(image.getWidth() + 1, -1);
        p.lineTo(image.getWidth() + 1, FOLD * dot);
        p.close();
        g.drawPath(p, none);
    }
}
