package com.saverio.chess;

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = "chess", START = "/chess/", AGENT = "ChessApp", PAPER = "";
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
            case "top": return night ? 0xFF0F4029 : 0xFF176A40;
            case "bottom": return night ? 0xFF081F15 : 0xFF0F5233;
            case "accent": return night ? 0xFFF3D27A : 0xFFF3D27A;
            case "text": return night ? 0xFFFFFFFF : 0xFFFFFFFF;
            case "accentSoft": return night ? 0xFF2D5334 : 0xFF347848;
            case "accentInk": return night ? 0xFFF3D27A : 0xFFF4D685;
            case "danger": return night ? 0xFFFFB4AB : 0xFFFFB4AB;
            case "dangerSoft": return night ? 0xFF2E4F3A : 0xFF35744E;
            case "dangerInk": return night ? 0xFFFFB4AB : 0xFFFFCCC6;
            case "warn": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "warnSoft": return night ? 0xFF2E5436 : 0xFF35784A;
            case "warnInk": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "ok": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "okSoft": return night ? 0xFF23563B : 0xFF2A7B4F;
            case "okInk": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "track": return night ? 0xFF404A2D : 0xFF467144;
            case "bar": return night ? 0xFF7E7948 : 0xFF819257;
            case "muted": return night ? 0xFFC9CECC : 0xFFD2DFD9;
            default: throw new IllegalArgumentException(name);
        }
    }
}
