package com.saverio.fucina;

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = "fucina", START = "/fucina/", AGENT = "FucinaApp", PAPER = "streak";
    /** Asked to the site, or said by the page of the game. */
    static final boolean SITE = true;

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
        new Kind("", "streak", Widget.class, R.string.widget_name),
    };

    /** The icon of a tile, or 0. */
    static int icon(String name) {
        switch (name) {
            case "flame": return R.drawable.widget_flame;
            default: return 0;
        }
    }

    static int colour(String name, boolean night) {
        switch (name) {
            case "top": return night ? 0xFF1B1950 : 0xFF24216B;
            case "bottom": return night ? 0xFF0B0A24 : 0xFF0E0D2E;
            case "accent": return night ? 0xFFFFB020 : 0xFFFFB020;
            case "text": return night ? 0xFFFFFFFF : 0xFFFFFFFF;
            case "accentSoft": return night ? 0xFF392D4A : 0xFF403461;
            case "accentInk": return night ? 0xFFFFB020 : 0xFFFFB020;
            case "danger": return night ? 0xFFFFB4AB : 0xFFFFB4AB;
            case "dangerSoft": return night ? 0xFF392D5C : 0xFF403473;
            case "dangerInk": return night ? 0xFFFFB4AB : 0xFFFFB4AB;
            case "warn": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "warnSoft": return night ? 0xFF393258 : 0xFF40396F;
            case "warnInk": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "ok": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "okSoft": return night ? 0xFF2D345D : 0xFF353B74;
            case "okInk": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "track": return night ? 0xFF463223 : 0xFF48342B;
            case "bar": return night ? 0xFF855D22 : 0xFF875F27;
            case "muted": return night ? 0xFFC9C9CF : 0xFFCACAD1;
            default: throw new IllegalArgumentException(name);
        }
    }
}
