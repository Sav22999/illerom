package com.saverio.thinkhop;

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = "thinkhop", START = "/thinkhop/", AGENT = "ThinkHopApp", PAPER = "";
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
            case "top": return night ? 0xFF2E2168 : 0xFF6448DE;
            case "bottom": return night ? 0xFF141127 : 0xFF432AA8;
            case "accent": return night ? 0xFFFFD54A : 0xFFFFD54A;
            case "text": return night ? 0xFFFFFFFF : 0xFFFFFFFF;
            case "accentSoft": return night ? 0xFF493864 : 0xFF785ACB;
            case "accentInk": return night ? 0xFFFFD54A : 0xFFFFE17D;
            case "danger": return night ? 0xFFFFB4AB : 0xFFFFB4AB;
            case "dangerSoft": return night ? 0xFF493471 : 0xFF7856D7;
            case "dangerInk": return night ? 0xFFFFB4AB : 0xFFFFDBD7;
            case "warn": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "warnSoft": return night ? 0xFF49396C : 0xFF785BD3;
            case "warnInk": return night ? 0xFFFFD98A : 0xFFFFDF9D;
            case "ok": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "okSoft": return night ? 0xFF3E3B72 : 0xFF6D5DD9;
            case "okInk": return night ? 0xFFA6E9B4 : 0xFFBFEFC9;
            case "track": return night ? 0xFF4C402F : 0xFF705391;
            case "bar": return night ? 0xFF8A7339 : 0xFFA18079;
            case "muted": return night ? 0xFFCBCBCF : 0xFFE8E5F4;
            default: throw new IllegalArgumentException(name);
        }
    }
}
