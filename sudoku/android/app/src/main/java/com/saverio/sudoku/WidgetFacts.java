package com.saverio.sudoku;

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = "sudoku", START = "/sudoku/", AGENT = "SudokuApp", PAPER = "";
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
            case "top": return night ? 0xFF15203A : 0xFFF7F9FE;
            case "bottom": return night ? 0xFF0B1120 : 0xFFDDE7FB;
            case "accent": return night ? 0xFF8AB4FF : 0xFF2563EB;
            case "text": return night ? 0xFFE5ECF8 : 0xFF0F172A;
            case "muted": return night ? 0xFF94A3B8 : 0xFF576073;
            case "accentSoft": return night ? 0xFF243354 : 0xFFDCE6FC;
            case "accentInk": return night ? 0xFF8AB4FF : 0xFF225BD8;
            case "danger": return night ? 0xFFFFB4AB : 0xFFBA1A1A;
            case "dangerSoft": return night ? 0xFF333349 : 0xFFEFDCE0;
            case "dangerInk": return night ? 0xFFFFB4AB : 0xFFBA1A1A;
            case "warn": return night ? 0xFFFFD98A : 0xFF8A5A00;
            case "warnSoft": return night ? 0xFF333844 : 0xFFE9E4DD;
            case "warnInk": return night ? 0xFFFFD98A : 0xFF8A5A00;
            case "ok": return night ? 0xFFA6E9B4 : 0xFF2E7D32;
            case "okSoft": return night ? 0xFF283A4A : 0xFFDDE9E3;
            case "okInk": return night ? 0xFFA6E9B4 : 0xFF2A732E;
            case "track": return night ? 0xFF293856 : 0xFFB1C7F7;
            case "bar": return night ? 0xFF4B6390 : 0xFF81A5F3;
            default: throw new IllegalArgumentException(name);
        }
    }
}
