/*
 * OpenBistro — the public screen of the orders (screen/<code>). It asks every two seconds whether something has changed, makes the
 * numbers as large as they fit, and calls the ones that have just become ready.
 * A plain script, in the JavaScript that the browsers of televisions understand: no modules, no ?. nor ??, no components.
 */
(function () {
  'use strict';
  var root = document.querySelector('.screen'), C = JSON.parse(root.getAttribute('data-screen'));
  var PACE = 2000, OFF_PACE = 20000, LOST_AFTER = 4, CALLED_FOR = 20000, IDLE = 5000;
  var rev = C.rev, missed = 0, loaded = Date.now(), called = {}, timer = null;
  var lists = { ready: root.querySelector('[data-list="ready"]'), preparing: root.querySelector('[data-list="preparing"]') };
  var now = { ready: C.ready, preparing: C.preparing };
  var lost = root.querySelector('.s-lost'), clock = root.querySelector('.s-clock'), tools = root.querySelector('.s-tools');

  // ---- the numbers
  function draw() {
    ['ready', 'preparing'].forEach(function (k) {
      var ul = lists[k], had = {};
      Array.prototype.forEach.call(ul.children, function (li) { had[li.textContent] = li; });
      // the ones that stay are the same elements: what was already there is not read aloud, nor moved, again
      now[k].forEach(function (code, i) {
        var li = had[code] || document.createElement('li');
        delete had[code];
        if (li.textContent !== code) li.textContent = code;
        li.className = k === 'ready' && called[code] ? 'new' + (called[code].fresh ? ' call' : '') : '';
        li.hidden = false;
        if (ul.children[i] !== li) ul.insertBefore(li, ul.children[i] || null);
      });
      Object.keys(had).forEach(function (code) { ul.removeChild(had[code]); });
      ul.nextElementSibling.hidden = now[k].length > 0;
      fit(ul);
    });
  }
  /** The largest size at which they are all in sight. When not even the smallest is enough, the last ones are only counted. */
  function fit(ul) {
    var items = Array.prototype.slice.call(ul.children).filter(function (li) { return !/rest/.test(li.className); }), i;
    var rest = ul.querySelector('.rest');
    if (rest) ul.removeChild(rest);
    items.forEach(function (li) { li.hidden = false; });
    ul.style.fontSize = '';
    if (!items.length || getComputedStyle(ul).position === 'static') return; // a phone: the page scrolls
    var over = function () { return ul.scrollHeight > ul.clientHeight + 1 || ul.scrollWidth > ul.clientWidth + 1; };
    var low = Math.max(20, Math.min(innerHeight, innerWidth) * 0.042), high = innerHeight * 0.2;
    for (i = 0; i < 9; i++) { var mid = (low + high) / 2; ul.style.fontSize = mid + 'px'; if (over()) high = mid; else low = mid; }
    ul.style.fontSize = Math.floor(low) + 'px';
    if (!over()) return;
    rest = document.createElement('li');
    rest.className = 'rest';
    ul.appendChild(rest);
    for (i = items.length - 1; i > 0 && over(); i--) { items[i].hidden = true; rest.textContent = C.more.replace('{n}', items.length - i); }
  }
  function news(d) {
    var before = {}, fresh = false;
    now.ready.forEach(function (c) { before[c] = 1; });
    d.ready.forEach(function (c) { if (!before[c]) { fresh = true; called[c] = { until: Date.now() + CALLED_FOR, fresh: true }; } });
    now = { ready: d.ready, preparing: d.preparing };
    draw();
    Object.keys(called).forEach(function (c) { called[c].fresh = false; });
    if (fresh && sound) ring();
  }
  function settle() {
    var some = false;
    Object.keys(called).forEach(function (c) { if (called[c].until < Date.now()) { delete called[c]; some = true; } });
    if (some) draw();
  }

  // ---- asking
  function say(text) { if (lost.textContent !== text) lost.textContent = text; lost.hidden = !text; }
  function ask() {
    clearTimeout(timer);
    var x = new XMLHttpRequest(), over = false;
    var done = function (wait) { if (over) return; over = true; timer = setTimeout(ask, wait); };
    x.open('GET', C.api + '?r=screen&code=' + encodeURIComponent(C.code) + '&rev=' + encodeURIComponent(rev));
    x.timeout = 10000;
    x.onload = function () {
      var d = null;
      try { d = JSON.parse(x.responseText); } catch (e) { /* not an answer of ours */ }
      if (d && d.ok) {
        missed = 0;
        say('');
        if (!d.same) { rev = d.rev; news(d); }
        done(PACE);
      } else if (x.status === 404 && d) { // turned off by the venue: it comes back by itself
        rev = '';
        now = { ready: [], preparing: [] };
        draw();
        say(C.off);
        done(OFF_PACE);
      } else fail();
    };
    var fail = function () { missed++; if (missed >= LOST_AFTER) say(C.lost); done(Math.min(PACE * (missed + 1), 15000)); };
    x.onerror = x.ontimeout = fail;
    x.send();
  }
  function wake() { if (!document.hidden) { ask(); stayOn(); } else clearTimeout(timer); }
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', ask);

  // ---- the clock, and a new copy of the page twice a day, when nobody is waiting
  function tick() {
    try { clock.textContent = new Date().toLocaleTimeString(C.locale, { hour: '2-digit', minute: '2-digit', timeZone: C.zone }); } catch (e) { clock.textContent = new Date().toTimeString().slice(0, 5); }
    settle();
    if (Date.now() - loaded > 12 * 3600000 && !now.ready.length && !now.preparing.length && !missed && !full()) location.reload();
  }

  // ---- the three buttons: they go away while nobody touches the screen
  var keep = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private window */ } };
  var kept = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var button = function (k) { return tools.querySelector('[data-do="' + k + '"]'); };
  var full = function () { return document.fullscreenElement || document.webkitFullscreenElement; };
  var html = document.documentElement, goFull = html.requestFullscreen || html.webkitRequestFullscreen;
  var Audio = window.AudioContext || window.webkitAudioContext, audio = null, sound = false;
  function ring() {
    [660, 880, 1100].forEach(function (f, i) {
      var o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + i * 0.2;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.4, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
      o.connect(g);
      g.connect(audio.destination);
      o.start(at);
      o.stop(at + 0.55);
    });
  }
  function setSound(on, quiet) {
    sound = on;
    button('sound').setAttribute('aria-pressed', String(on));
    if (!on) return;
    audio = audio || new Audio();
    if (audio.resume) audio.resume();
    if (!quiet) ring();
  }
  button('sound').onclick = function () { setSound(!sound); keep('openbistro-screen-sound', sound ? '1' : '0'); };
  button('theme').onclick = function () {
    var dark = html.classList.contains('sav-theme-dark') || (html.classList.contains('sav-theme-auto') && matchMedia('(prefers-color-scheme: dark)').matches);
    html.classList.remove('sav-theme-auto', 'sav-theme-light', 'sav-theme-dark');
    html.classList.add(dark ? 'sav-theme-light' : 'sav-theme-dark');
    keep('openbistro-screen-theme', dark ? 'light' : 'dark');
  };
  button('full').onclick = function () { if (full()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else goFull.call(html); };
  button('full').hidden = !goFull;
  button('sound').hidden = !Audio;
  tools.hidden = false;
  // a browser lets a page make a sound only after somebody has touched it
  if (Audio && kept('openbistro-screen-sound') === '1') {
    var first = function (e) { ['pointerdown', 'mousedown', 'keydown'].forEach(function (n) { document.removeEventListener(n, first, true); }); if (!sound && !(e.target.closest && e.target.closest('[data-do="sound"]'))) setSound(true, true); };
    ['pointerdown', 'mousedown', 'keydown'].forEach(function (n) { document.addEventListener(n, first, true); });
  }
  var idle = null;
  function busy() { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(function () { document.body.classList.add('idle'); }, IDLE); }
  ['mousemove', 'mousedown', 'touchstart', 'keydown'].forEach(function (n) { document.addEventListener(n, busy, { passive: true }); });

  // ---- a screen that everybody looks at does not go to sleep
  function stayOn() { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').catch(function () { /* not allowed here */ }); }

  var again = null;
  window.addEventListener('resize', function () { clearTimeout(again); again = setTimeout(draw, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  draw();
  tick();
  setInterval(tick, 5000);
  busy();
  stayOn();
  timer = setTimeout(ask, PACE);
})();
