package com.saverio.faceguess;

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = "faceguess", START = "/faceguess/", AGENT = "FaceGuessApp", PAPER = "";
    /** Asked to the site, or said by the page of the game. */
    static final boolean SITE = false;

    /** One of the widgets of the app: the first has no name of its own. */
    static final class Kind {
        final String id, look;
        final Class<? extends Widget> type;
        final int name;
        Kind(String id, String look, Class<? extends Widget> type, int name) { this.id = id; this.look = look; this.type = type; this.name = name; }
        /** The rows say it all, also when there is a number. */
        boolean rows() { return look.equals("agenda") || look.equals("shelf") || look.equals("grid") || look.equals("floor"); }
    }
    static final Kind[] KINDS = {
        new Kind("", "", Widget.class, R.string.widget_name),
    };

    /** The icon of a tile, or 0. */
    static int icon(String name) {
        switch (name) {
            default: return 0;
        }
    }

    static int colour(String name, boolean night) {
        switch (name) {
            case "top": return night ? 0xFF2C2468 : 0xFF5F4FDB;
            case "bottom": return night ? 0xFF0F0F1A : 0xFF4333B5;
            case "accent": return night ? 0xFFFFC83D : 0xFFFFC83D;
            case "text": return night ? 0xFFFFFFFF : 0xFFFFFFFF;
            case "accentSoft": return night ? 0xFF473962 : 0xFF745FC6;
            case "accentInk": return night ? 0xFFFFC83D : 0xFFFFE5A2;
            case "danger": return night ? 0xFFFFB4AB : 0xFFFFB4AB;
            case "dangerSoft": return night ? 0xFF473771 : 0xFF745CD5;
            case "dangerInk": return night ? 0xFFFFB4AB : 0xFFFFDEDA;
            case "warn": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "warnSoft": return night ? 0xFF473C6C : 0xFF7461D0;
            case "warnInk": return night ? 0xFFFFD98A : 0xFFFFE4AB;
            case "ok": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "okSoft": return night ? 0xFF3C3E72 : 0xFF6863D6;
            case "okInk": return night ? 0xFFA6E9B4 : 0xFFC6F1CF;
            case "track": return night ? 0xFF493B22 : 0xFF705798;
            case "bar": return night ? 0xFF876C2C : 0xFFA17E79;
            case "muted": return night ? 0xFFCACACD : 0xFFEBE9F7;
            default: throw new IllegalArgumentException(name);
        }
    }
}
