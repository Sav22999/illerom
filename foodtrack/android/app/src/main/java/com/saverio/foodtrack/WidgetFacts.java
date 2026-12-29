package com.saverio.foodtrack;

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = "foodtrack", START = "/foodtrack/", AGENT = "FoodTrackApp", PAPER = "shelf";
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
        new Kind("", "shelf", Widget.class, R.string.widget_name),
        new Kind("spaces", "grid", Widget.Spaces.class, R.string.widget_name_spaces),
        new Kind("shopping", "shelf", Widget.Shopping.class, R.string.widget_name_shopping),
        new Kind("meals", "", Widget.Meals.class, R.string.widget_name_meals),
        new Kind("actions", "grid", Widget.Actions.class, R.string.widget_name_actions),
    };

    /** The icon of a tile, or 0. */
    static int icon(String name) {
        switch (name) {
            case "scan": return R.drawable.widget_scan;
            case "add": return R.drawable.widget_add;
            case "list": return R.drawable.widget_list;
            case "restaurant": return R.drawable.widget_restaurant;
            case "search": return R.drawable.widget_search;
            case "calendar": return R.drawable.widget_calendar;
            case "fridge": return R.drawable.widget_fridge;
            case "freezer": return R.drawable.widget_freezer;
            case "pantry": return R.drawable.widget_pantry;
            case "kitchen": return R.drawable.widget_kitchen;
            case "cellar": return R.drawable.widget_cellar;
            case "shelf": return R.drawable.widget_shelf;
            case "garage": return R.drawable.widget_garage;
            case "laundry": return R.drawable.widget_laundry;
            case "snow": return R.drawable.widget_snow;
            case "cupboard": return R.drawable.widget_cupboard;
            case "drawer": return R.drawable.widget_drawer;
            case "basket": return R.drawable.widget_basket;
            case "microwave": return R.drawable.widget_microwave;
            case "balcony": return R.drawable.widget_balcony;
            default: return 0;
        }
    }

    static int colour(String name, boolean night) {
        switch (name) {
            case "top": return night ? 0xFF1A2519 : 0xFFFBFDFA;
            case "bottom": return night ? 0xFF0F120F : 0xFFE2EFE1;
            case "accent": return night ? 0xFF8FD694 : 0xFF2F7D32;
            case "text": return night ? 0xFFE1E4DD : 0xFF1A1C19;
            case "muted": return night ? 0xFFA9B2A5 : 0xFF5C6459;
            case "accentSoft": return night ? 0xFF1D5221 : 0xFFC8EBC5;
            case "warnSoft": return night ? 0xFF5C4200 : 0xFFFFE7AE;
            case "dangerSoft": return night ? 0xFF93000A : 0xFFFFDAD6;
            case "accentInk": return night ? 0xFF8FD694 : 0xFF296E2C;
            case "danger": return night ? 0xFFFFB4AB : 0xFFBA1A1A;
            case "dangerInk": return night ? 0xFFFFB4AB : 0xFFBA1A1A;
            case "warn": return night ? 0xFFFFD98A : 0xFF8A5A00;
            case "warnInk": return night ? 0xFFFFD98A : 0xFF8A5A00;
            case "ok": return night ? 0xFFA6E9B4 : 0xFF2E7D32;
            case "okSoft": return night ? 0xFF2C3E2D : 0xFFE0ECE0;
            case "okInk": return night ? 0xFFA6E9B4 : 0xFF2A732E;
            case "track": return night ? 0xFF2E412F : 0xFFB7D4B7;
            case "bar": return night ? 0xFF4F7452 : 0xFF89B68A;
            default: throw new IllegalArgumentException(name);
        }
    }
}
