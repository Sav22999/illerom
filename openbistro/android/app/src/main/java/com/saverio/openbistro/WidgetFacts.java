package com.saverio.openbistro;

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = "openbistro", START = "/openbistro/app/", AGENT = "OpenBistroApp", PAPER = "agenda";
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
        new Kind("", "agenda", Widget.class, R.string.widget_name),
        new Kind("tables", "floor", Widget.Tables.class, R.string.widget_name_tables),
        new Kind("kitchen", "agenda", Widget.Kitchen.class, R.string.widget_name_kitchen),
        new Kind("takeaway", "agenda", Widget.Takeaway.class, R.string.widget_name_takeaway),
        new Kind("today", "", Widget.Today.class, R.string.widget_name_today),
        new Kind("shifts", "", Widget.Shifts.class, R.string.widget_name_shifts),
        new Kind("actions", "grid", Widget.Actions.class, R.string.widget_name_actions),
    };

    /** The icon of a tile, or 0. */
    static int icon(String name) {
        switch (name) {
            case "armchair": return R.drawable.widget_armchair;
            case "chef-hat": return R.drawable.widget_chef_hat;
            case "wine": return R.drawable.widget_wine;
            case "receipt": return R.drawable.widget_receipt;
            case "calendar-days": return R.drawable.widget_calendar_days;
            case "utensils": return R.drawable.widget_utensils;
            case "calendar-clock": return R.drawable.widget_calendar_clock;
            case "chart-column": return R.drawable.widget_chart_column;
            default: return 0;
        }
    }

    static int colour(String name, boolean night) {
        switch (name) {
            case "top": return night ? 0xFF1D3331 : 0xFFFDF9F2;
            case "bottom": return night ? 0xFF12201F : 0xFFF3E8D4;
            case "accent": return night ? 0xFFF2C14E : 0xFF1F4B57;
            case "text": return night ? 0xFFF2EDE3 : 0xFF1B2B30;
            case "muted": return night ? 0xFFAEBCBA : 0xFF56666A;
            case "accentSoft": return night ? 0xFF394535 : 0xFFE0E2DE;
            case "accentInk": return night ? 0xFFF2C14E : 0xFF1F4B57;
            case "danger": return night ? 0xFFFFB4AB : 0xFFBA1A1A;
            case "dangerSoft": return night ? 0xFF3A4441 : 0xFFF4DCD6;
            case "dangerInk": return night ? 0xFFFFB4AB : 0xFFBA1A1A;
            case "warn": return night ? 0xFFFFD98A : 0xFF8A5A00;
            case "warnSoft": return night ? 0xFF3A493D : 0xFFEEE4D3;
            case "warnInk": return night ? 0xFFFFD98A : 0xFF8A5A00;
            case "ok": return night ? 0xFFA6E9B4 : 0xFF2E7D32;
            case "okSoft": return night ? 0xFF2F4B42 : 0xFFE2E9D9;
            case "okInk": return night ? 0xFFA6E9B4 : 0xFF2A732E;
            case "track": return night ? 0xFF48472A : 0xFFC0C2B6;
            case "bar": return night ? 0xFF827137 : 0xFF899A96;
            default: throw new IllegalArgumentException(name);
        }
    }
}
