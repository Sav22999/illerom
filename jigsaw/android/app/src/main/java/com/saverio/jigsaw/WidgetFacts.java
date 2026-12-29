package com.saverio.jigsaw;

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = "jigsaw", START = "/jigsaw/", AGENT = "JigsawApp", PAPER = "";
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
            case "top": return night ? 0xFF0C3B2E : 0xFF076C4E;
            case "bottom": return night ? 0xFF08150F : 0xFF065F46;
            case "accent": return night ? 0xFFFDE68A : 0xFFFDE68A;
            case "text": return night ? 0xFFFFFFFF : 0xFFFFFFFF;
            case "accentSoft": return night ? 0xFF2B513A : 0xFF277C56;
            case "accentInk": return night ? 0xFFFDE68A : 0xFFFDE68A;
            case "danger": return night ? 0xFFFFB4AB : 0xFFFFB4AB;
            case "dangerSoft": return night ? 0xFF2C4B3E : 0xFF27755A;
            case "dangerInk": return night ? 0xFFFFB4AB : 0xFFFFCFC9;
            case "warn": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "warnSoft": return night ? 0xFF2C503A : 0xFF277A56;
            case "warnInk": return night ? 0xFFFFD98A : 0xFFFFD98A;
            case "ok": return night ? 0xFFA6E9B4 : 0xFFA6E9B4;
            case "okSoft": return night ? 0xFF20523F : 0xFF1C7C5B;
            case "okInk": return night ? 0xFFA6E9B4 : 0xFFAAEAB7;
            case "track": return night ? 0xFF43472D : 0xFF417F56;
            case "bar": return night ? 0xFF837E4D : 0xFF82A368;
            case "muted": return night ? 0xFFC9CCCA : 0xFFD3E3DE;
            default: throw new IllegalArgumentException(name);
        }
    }
}
