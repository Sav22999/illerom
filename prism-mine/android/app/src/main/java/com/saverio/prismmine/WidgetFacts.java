package com.saverio.prismmine;

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = "prism-mine", START = "/prism-mine/", AGENT = "PrismMineApp", PAPER = "";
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
            case "top": return night ? 0xFF2C1F14 : 0xFF3F2D1D;
            case "bottom": return night ? 0xFF120B07 : 0xFF1D130C;
            case "accent": return night ? 0xFFF2A93B : 0xFFF2A93B;
            case "text": return night ? 0xFFFFFFFF : 0xFFFFFFFF;
            case "accentSoft": return night ? 0xFF463119 : 0xFF563D21;
            case "accentInk": return night ? 0xFFF2A93B : 0xFFF2A93B;
            case "danger": return night ? 0xFFFFB4AB : 0xFFFFB4AB;
            case "dangerSoft": return night ? 0xFF473228 : 0xFF583F2F;
            case "dangerInk": return night ? 0xFFFFB4AB : 0xFFFFB4AB;
            case "warn": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "warnSoft": return night ? 0xFF473723 : 0xFF58432B;
            case "warnInk": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "ok": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "okSoft": return night ? 0xFF3C3929 : 0xFF4C4531;
            case "okInk": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "track": return night ? 0xFF483113 : 0xFF503717;
            case "bar": return night ? 0xFF825A21 : 0xFF885E24;
            case "muted": return night ? 0xFFCBC9C8 : 0xFFCDCBCA;
            default: throw new IllegalArgumentException(name);
        }
    }
}
