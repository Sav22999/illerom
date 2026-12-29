package com.saverio.forkville;

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = "forkville", START = "/forkville/", AGENT = "ForkvilleApp", PAPER = "tiles";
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
        new Kind("", "tiles", Widget.class, R.string.widget_name),
    };

    /** The icon of a tile, or 0. */
    static int icon(String name) {
        switch (name) {
            default: return 0;
        }
    }

    static int colour(String name, boolean night) {
        switch (name) {
            case "top": return night ? 0xFF5E2411 : 0xFFAC4322;
            case "bottom": return night ? 0xFF210F08 : 0xFF8F3216;
            case "accent": return night ? 0xFFFFDF9E : 0xFFFFDF9E;
            case "text": return night ? 0xFFFFFFFF : 0xFFFFFFFF;
            case "accentSoft": return night ? 0xFF733C23 : 0xFFB75732;
            case "accentInk": return night ? 0xFFFFDF9E : 0xFFFFE2A6;
            case "danger": return night ? 0xFFFFB4AB : 0xFFFFB4AB;
            case "dangerSoft": return night ? 0xFF733725 : 0xFFB75234;
            case "dangerInk": return night ? 0xFFFFB4AB : 0xFFFFDEDA;
            case "warn": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "warnSoft": return night ? 0xFF733C21 : 0xFFB75730;
            case "warnInk": return night ? 0xFFFFD98A : 0xFFFFE1A1;
            case "ok": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "okSoft": return night ? 0xFF673E26 : 0xFFAB5935;
            case "okInk": return night ? 0xFFA6E9B4 : 0xFFC2F0CC;
            case "track": return night ? 0xFF56412C : 0xFFAA5C37;
            case "bar": return night ? 0xFF907753 : 0xFFC7895A;
            case "muted": return night ? 0xFFCECAC9 : 0xFFF2E8E4;
            default: throw new IllegalArgumentException(name);
        }
    }
}
