package com.saverio.letterhop;

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = "letterhop", START = "/letterhop/", AGENT = "LetterHopApp", PAPER = "";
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
            case "top": return night ? 0xFF57240A : 0xFFAE390A;
            case "bottom": return night ? 0xFF1E1009 : 0xFF8F2E08;
            case "accent": return night ? 0xFFFFE0A8 : 0xFFFFE0A8;
            case "text": return night ? 0xFFFFFFFF : 0xFFFFFFFF;
            case "accentSoft": return night ? 0xFF6D3C1F : 0xFFB94F1F;
            case "accentInk": return night ? 0xFFFFE0A8 : 0xFFFFE0A8;
            case "danger": return night ? 0xFFFFB4AB : 0xFFFFB4AB;
            case "dangerSoft": return night ? 0xFF6D371F : 0xFFB9491F;
            case "dangerInk": return night ? 0xFFFFB4AB : 0xFFFFD5D0;
            case "warn": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "warnSoft": return night ? 0xFF6D3C1B : 0xFFB94E1B;
            case "warnInk": return night ? 0xFFFFD98A : 0xFFFFDB8F;
            case "ok": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "okSoft": return night ? 0xFF613E20 : 0xFFAD5020;
            case "okInk": return night ? 0xFFA6E9B4 : 0xFFB1ECBD;
            case "track": return night ? 0xFF54422F : 0xFFAA592E;
            case "bar": return night ? 0xFF8F7859 : 0xFFC78758;
            case "muted": return night ? 0xFFCECAC9 : 0xFFEEE0DA;
            default: throw new IllegalArgumentException(name);
        }
    }
}
