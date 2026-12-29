package com.saverio.giftwise;

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = "giftwise", START = "/giftwise/", AGENT = "GiftwiseApp", PAPER = "countdown";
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
        new Kind("", "countdown", Widget.class, R.string.widget_name),
    };

    /** The icon of a tile, or 0. */
    static int icon(String name) {
        switch (name) {
            default: return 0;
        }
    }

    static int colour(String name, boolean night) {
        switch (name) {
            case "top": return night ? 0xFF6A1539 : 0xFFC2255C;
            case "bottom": return night ? 0xFF2A0A18 : 0xFF8C1843;
            case "accent": return night ? 0xFFFFE3A3 : 0xFFFFE3A3;
            case "text": return night ? 0xFFFFFFFF : 0xFFFFFFFF;
            case "accentSoft": return night ? 0xFF7D3047 : 0xFFCA3E65;
            case "accentInk": return night ? 0xFFFFE3A3 : 0xFFFFE6AE;
            case "danger": return night ? 0xFFFFB4AB : 0xFFFFB4AB;
            case "dangerSoft": return night ? 0xFF7D2A48 : 0xFFCA3866;
            case "dangerInk": return night ? 0xFFFFB4AB : 0xFFFFE4E1;
            case "warn": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "warnSoft": return night ? 0xFF7D2E44 : 0xFFCA3C62;
            case "warnInk": return night ? 0xFFFFD98A : 0xFFFFE7B4;
            case "ok": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "okSoft": return night ? 0xFF723149 : 0xFFBE3E67;
            case "okInk": return night ? 0xFFA6E9B4 : 0xFFCAF2D2;
            case "track": return night ? 0xFF5D3E39 : 0xFFA8495A;
            case "bar": return night ? 0xFF95775E : 0xFFC67E73;
            case "muted": return night ? 0xFFD0C9CC : 0xFFF5EBEF;
            default: throw new IllegalArgumentException(name);
        }
    }
}
