# Widgets

Every app has a widget of its own for iPhone, iPad, Mac and Android. The native code only draws: what a widget says comes from
the site, so it can be corrected without a new version of the apps.

- **An app with an account** (FoodTrack, Giftwise, OpenBistro, Fucina, Shhanta, MyCurriculum, Forkville): `api/index.php?r=widget`
  answers, with the session of the app (`<app>/lib/widget.php`, on top of `widget.php` here). The widget asks by itself, also
  with the app closed.
- **A game without an account**: `<game>/widget.js`, a module that the app runs in its page each time it is left. It reads what
  the game keeps on the device and never changes it. The widget shows the last answer.

`"widget"` in `native/apps.json` says which of the two it is (`from`), and the colours.

## The answer

```
{
  every: 120,                      // minutes before it is worth asking again (only the site)
  frames: [{
    from: "2026-12-29T02:32:13Z",  // shown from this moment to the "from" of the next frame. The first one: now
    title: "Expiring soon",        // beside the icon of the app, at most 24 characters
    note: "1 expired", tone: "danger",             // at the right of the title, only where there is room
    big: { value: "12", text: "days in a row", tone: "ok" },   // the number that counts, at most 5 characters
    week: [1,1,0,1,1,1,0],         // the last seven days, today at the end: 1 done
    progress: 0.45,                // from 0 to 1
    picture: "board",              // one of "pictures"
    items: [{ title, sub, label, tone, go }],      // at most 8, the first is the one that matters most. "label" at most 14 characters
    empty: "Nothing expires soon.",                // instead of the items, when there is none
    go: "#/spaces"                 // where a tap leads: "#…" or "?…" after the first address of the app, or empty
  }],
  pictures: { board: { light: "data:image/png;base64,…", dark: "…" } }    // only from widget.js
}
```

Only `from` and `title` are needed. Tones: `danger`, `warn`, `ok`, or empty. A frame for each moment when something changes: a
daily challenge comes back at midnight, a streak is lost. Two frames in a row are never the same. The last answer is shown also
days later, without a connection: frames for the coming seven days, where something changes with the days.

Which fields there are decides how it looks: a `picture` fills the small widget and stands beside the text in the others; `big`
with `week` or `progress` gives the number with its dots or its ring; without them there is the list.

A picture is a square PNG of 440 pixels, drawn on a canvas with flat colours and transparent corners (radius 40), for a light and
a dark screen. At most 30 kB each, two pictures at most. It must be readable at 110 points.

Privacy: a widget is seen by whoever looks at the screen. No phone numbers, no notes, no secrets of the app (who gives a present
to whom).
