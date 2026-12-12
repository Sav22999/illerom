/**
 * SavOffice: how long something still needs, estimated from the pace of the last minutes (uploads, recognitions, checks).
 *
 *   const e = eta({ windowMs, minMs, minUnits });
 *   e.add(done)        how much is done so far (bytes, photos, files: it only grows; a smaller number starts again)
 *   e.left(remaining)  seconds still needed for `remaining`, or null while there is not enough to judge (too early, nothing
 *                      done yet, or nothing done for longer than the window)
 *   e.reset()          forget the pace (after a pause, a while in the background, a change of what is done)
 *
 *   duration(sec)      a length of time, short: "45 s", "3 min 20 s", "1 h 05 min", "30 h 00 min" (the same in Italian and in English)
 *
 * The pace is the one of the last `windowMs` (90 s by default), not the average since the start: a slow start (files being
 * checked first, a model loading) or a change of speed (another network, the faces done and the animals going faster) is
 * forgotten after a while. A stop counts: the time since the last progress is part of the window.
 */

export function eta({ windowMs = 90000, minMs = 5000, minUnits = 0 } = {}) {
  let pts = []; // [time, done], oldest first
  return {
    reset() { pts = []; },
    add(done, now = Date.now()) {
      const last = pts[pts.length - 1];
      if (last && done < last[1]) pts = [];
      else if (last && done === last[1]) return; // nothing new: the gap counts anyway (see left)
      if (last && now - last[0] < 250 && pts.length > 1) pts[pts.length - 1] = [now, done]; // at most 4 points a second
      else pts.push([now, done]);
      // the points older than the window go, but the newest of those stays: the window always starts at its edge
      while (pts.length > 2 && pts[1][0] <= now - windowMs) pts.shift();
    },
    left(remaining, now = Date.now()) {
      if (!(remaining > 0) || pts.length < 2) return null;
      const [t0, d0] = pts[0], [t1, d1] = pts[pts.length - 1];
      const span = now - t0, units = d1 - d0;
      if (span < minMs || units <= 0 || units < minUnits || now - t1 > windowMs) return null;
      return (remaining / units) * (span / 1000);
    },
  };
}

export function duration(sec) {
  sec = Math.max(0, Math.round(sec));
  if (sec < 60) return Math.max(1, sec) + ' s';
  if (sec < 3600) return Math.floor(sec / 60) + ' min' + (sec % 60 && sec < 600 ? ' ' + (sec % 60) + ' s' : '');
  return Math.floor(sec / 3600) + ' h ' + String(Math.floor((sec % 3600) / 60)).padStart(2, '0') + ' min';
}
