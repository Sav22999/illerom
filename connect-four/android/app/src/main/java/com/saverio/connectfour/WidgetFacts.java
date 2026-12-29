package com.saverio.connectfour;

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = "connect-four", START = "/connect-four/", AGENT = "ConnectFourApp", PAPER = "";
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
            case "top": return night ? 0xFF35105F : 0xFF7C2BD9;
            case "bottom": return night ? 0xFF12061A : 0xFF3B1273;
            case "accent": return night ? 0xFFFFD23F : 0xFFFFD23F;
            case "text": return night ? 0xFFFFFFFF : 0xFFFFFFFF;
            case "accentSoft": return night ? 0xFF4F295B : 0xFF8D41C5;
            case "accentInk": return night ? 0xFFFFD23F : 0xFFFFD447;
            case "danger": return night ? 0xFFFFB4AB : 0xFFFFB4AB;
            case "dangerSoft": return night ? 0xFF4F2569 : 0xFF8D3DD3;
            case "dangerInk": return night ? 0xFFFFB4AB : 0xFFFFCFC9;
            case "warn": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "warnSoft": return night ? 0xFF4F2A65 : 0xFF8D42CF;
            case "warnInk": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "ok": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "okSoft": return night ? 0xFF442C6A : 0xFF8144D4;
            case "okInk": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "track": return night ? 0xFF4B3723 : 0xFF6A4067;
            case "bar": return night ? 0xFF896C2D : 0xFF9D7259;
            case "muted": return night ? 0xFFCBC8CD : 0xFFE2DCEA;
            default: throw new IllegalArgumentException(name);
        }
    }
}
