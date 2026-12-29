package com.saverio.seabattle;

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = "sea-battle", START = "/sea-battle/", AGENT = "SeaBattleApp", PAPER = "";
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
            case "top": return night ? 0xFF0B2C42 : 0xFF0F3F5C;
            case "bottom": return night ? 0xFF04101D : 0xFF06182A;
            case "accent": return night ? 0xFF2DD4BF : 0xFF2DD4BF;
            case "text": return night ? 0xFFFFFFFF : 0xFFFFFFFF;
            case "accentSoft": return night ? 0xFF0F4252 : 0xFF135269;
            case "accentInk": return night ? 0xFF2DD4BF : 0xFF2DD4BF;
            case "danger": return night ? 0xFFFFB4AB : 0xFFFFB4AB;
            case "dangerSoft": return night ? 0xFF2B3E50 : 0xFF2E4E66;
            case "dangerInk": return night ? 0xFFFFB4AB : 0xFFFFB4AB;
            case "warn": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "warnSoft": return night ? 0xFF2B424B : 0xFF2E5362;
            case "warnInk": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "ok": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "okSoft": return night ? 0xFF1F4551 : 0xFF235567;
            case "okInk": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "track": return night ? 0xFF0E3F44 : 0xFF0F454E;
            case "bar": return night ? 0xFF19726E : 0xFF1A7675;
            case "muted": return night ? 0xFFC8CACD : 0xFFC8CCD0;
            default: throw new IllegalArgumentException(name);
        }
    }
}
