package com.saverio.mycurriculum;

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = "mycurriculum", START = "/mycurriculum/", AGENT = "MyCurriculumApp", PAPER = "paper";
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
        new Kind("", "paper", Widget.class, R.string.widget_name),
    };

    /** The icon of a tile, or 0. */
    static int icon(String name) {
        switch (name) {
            default: return 0;
        }
    }

    static int colour(String name, boolean night) {
        switch (name) {
            case "top": return night ? 0xFF20263C : 0xFFFFFFFF;
            case "bottom": return night ? 0xFF14161F : 0xFFECEAF6;
            case "accent": return night ? 0xFFA5B1FF : 0xFF3D52D5;
            case "text": return night ? 0xFFECEDF5 : 0xFF1B1F3B;
            case "muted": return night ? 0xFFA3A8C0 : 0xFF5E6480;
            case "accentSoft": return night ? 0xFF313855 : 0xFFE6E9FA;
            case "accentInk": return night ? 0xFFA5B1FF : 0xFF3D52D5;
            case "danger": return night ? 0xFFFFB4AB : 0xFFBA1A1A;
            case "dangerSoft": return night ? 0xFF3D384A : 0xFFF6E1E1;
            case "dangerInk": return night ? 0xFFFFB4AB : 0xFFBA1A1A;
            case "warn": return night ? 0xFFFFD98A : 0xFF8A5A00;
            case "warnSoft": return night ? 0xFF3D3D46 : 0xFFF0EADE;
            case "warnInk": return night ? 0xFFFFD98A : 0xFF8A5A00;
            case "ok": return night ? 0xFFA6E9B4 : 0xFF2E7D32;
            case "okSoft": return night ? 0xFF313F4C : 0xFFE4EEE4;
            case "okInk": return night ? 0xFFA6E9B4 : 0xFF2C7830;
            case "track": return night ? 0xFF373B55 : 0xFFC2C6EE;
            case "bar": return night ? 0xFF5D648F : 0xFF959EE6;
            default: throw new IllegalArgumentException(name);
        }
    }
}
