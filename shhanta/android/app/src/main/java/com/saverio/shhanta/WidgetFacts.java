package com.saverio.shhanta;

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = "shhanta", START = "/shhanta/", AGENT = "ShhantaApp", PAPER = "snow";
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
        new Kind("", "snow", Widget.class, R.string.widget_name),
    };

    /** The icon of a tile, or 0. */
    static int icon(String name) {
        switch (name) {
            default: return 0;
        }
    }

    static int colour(String name, boolean night) {
        switch (name) {
            case "top": return night ? 0xFF0D4630 : 0xFF0D6E48;
            case "bottom": return night ? 0xFF0C1712 : 0xFF0A5638;
            case "accent": return night ? 0xFFFFD166 : 0xFFFFD166;
            case "text": return night ? 0xFFFFFFFF : 0xFFFFFFFF;
            case "accentSoft": return night ? 0xFF2C5837 : 0xFF2C7B4C;
            case "accentInk": return night ? 0xFFFFD166 : 0xFFFFD87E;
            case "danger": return night ? 0xFFFFB4AB : 0xFFFFB4AB;
            case "dangerSoft": return night ? 0xFF2C5440 : 0xFF2C7755;
            case "dangerInk": return night ? 0xFFFFB4AB : 0xFFFFD5D0;
            case "warn": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "warnSoft": return night ? 0xFF2C593C : 0xFF2C7C51;
            case "warnInk": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "ok": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "okSoft": return night ? 0xFF215B41 : 0xFF217E56;
            case "okInk": return night ? 0xFFA6E9B4 : 0xFFADEBBA;
            case "track": return night ? 0xFF464426 : 0xFF457443;
            case "bar": return night ? 0xFF86743C : 0xFF85944F;
            case "muted": return night ? 0xFFCACCCB : 0xFFD8E4DF;
            default: throw new IllegalArgumentException(name);
        }
    }
}
