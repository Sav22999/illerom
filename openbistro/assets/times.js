/**
 * When a dish can be ordered (lib/menu.php, times_open): [{days: [0 = Monday … 6 = Sunday], from: '12:00', to: '15:00'}], none is always.
 * A "to" that comes before the "from" is of the next day. Used by the app and by the page of a table, which has only this and its own script.
 */
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Is it a moment when it can be ordered, on the clock of the venue? */
export function timesOpen(times, timeZone, at = new Date()) {
  if (!times?.length) return true;
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at).map((x) => [x.type, x.value]));
  const day = WEEK.indexOf(p.weekday), now = `${p.hour}:${p.minute}`;
  return times.some((s) => {
    const today = s.days.includes(day);
    return s.from < s.to ? today && now >= s.from && now < s.to : (today && now >= s.from) || (s.days.includes((day + 6) % 7) && now < s.to);
  });
}

/** To be read: "12:00–15:00", or "Mon–Fri 12:00–15:00 · Sat, Sun 19:00–23:00" (as times_text of lib/public.php). */
export function timesText(times, lang) {
  const name = (d) => { const s = new Intl.DateTimeFormat(lang, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + d))); return s[0].toUpperCase() + s.slice(1); };
  return times.map((s) => {
    const runs = [];
    for (const d of s.days) if (runs.length && runs.at(-1)[1] === d - 1) runs.at(-1)[1] = d; else runs.push([d, d]);
    const days = s.days.length === 7 ? '' : runs.map(([a, b]) => name(a) + (b === a ? '' : (b === a + 1 ? ', ' : '–') + name(b))).join(', ') + '\u00a0';
    return `${days}${s.from}–${s.to}`;
  }).join(' · ');
}
