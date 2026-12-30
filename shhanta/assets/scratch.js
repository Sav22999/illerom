/** A parcel to scratch off, with a finger or the mouse, to find what is under it (no SavComponent does this).
 *  Once enough of it is gone it opens by itself; open() opens it at once, for the keyboard and for who does not want to scratch. */
import { h } from './ui.js';

const RED = '#c4201f', RED2 = '#b01a1a', GOLD = '#ffd66b';
const BAND = 10;      // the gold bands at the top and the bottom, as on .wrapped
const STRIPE = 22;    // as the stripes of .wrapped
const SAMPLE = 6;     // one pixel in SAMPLE×SAMPLE is enough to know how much is gone

/** big: a parcel as large as the screen lets it be, with a larger picture and a wider finger. */
export function scratch(under, { label, hint, done = 0.45, big = false, onOpen } = {}) {
  const box = h('div.scratch.cold'); // .cold: the name stays hidden until the parcel is painted over it
  const cv = h('canvas', { role: 'img', 'aria-label': label });
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  under.setAttribute('aria-hidden', 'true');
  under.inert = true;
  box.append(under, cv);

  let w = 0, ht = 0, dpr = 1, touched = false, opened = false, last = null, pending = false;
  // The logo has only a viewBox: some browsers (Firefox) would draw it as 300×150 and squash it into the square,
  // so it is loaded with a size of its own (as a data: URL, the one the CSP allows besides 'self')
  const logo = new Image();
  fetch('icons/favicon.svg').then((r) => r.text()).then((svg) => {
    logo.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace(/<svg\b(?![^>]*\swidth=)/, '<svg width="256" height="256"'));
  }).catch(() => {});

  function paint() {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = GOLD;
    ctx.fillRect(0, 0, w, ht);
    ctx.fillStyle = RED;
    ctx.fillRect(0, BAND, w, ht - 2 * BAND);
    ctx.beginPath();
    ctx.rect(0, BAND, w, ht - 2 * BAND);
    ctx.clip();
    ctx.strokeStyle = RED2;
    // stripes at -45°, STRIPE wide every 2·STRIPE, measured across them
    const step = STRIPE * 2 * Math.SQRT2;
    ctx.lineWidth = STRIPE;
    for (let x = -ht; x < w + ht; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + ht, ht); ctx.stroke(); }
    const size = Math.min(big ? 150 : 84, ht * 0.38);
    const y = ht / 2 - size / 2 - 16;
    if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, (w - size) / 2, y, size, size);
    ctx.font = `800 ${Math.round(Math.min(big ? 30 : 22, w / 14))}px 'Bricolage Grotesque', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,.25)';
    ctx.shadowOffsetY = 2;
    ctx.fillText(hint, w / 2, y + size + 14);
    ctx.restore();
    box.classList.remove('cold');
  }

  function fit() {
    const nw = box.offsetWidth, nh = box.offsetHeight, nd = Math.min(window.devicePixelRatio || 1, 2);
    if (!nw || !nh || (nw === w && nh === ht && nd === dpr)) return;
    let old = null;
    if (touched) { old = document.createElement('canvas'); old.width = cv.width; old.height = cv.height; old.getContext('2d').drawImage(cv, 0, 0); }
    w = nw; ht = nh; dpr = nd;
    cv.width = w * dpr; cv.height = ht * dpr;
    if (old) ctx.drawImage(old, 0, 0, cv.width, cv.height); else paint();
  }
  const ro = new ResizeObserver(() => { if (!opened) fit(); });
  ro.observe(box);
  // the logo and the font come a moment later: paint again if nobody has scratched yet
  const repaint = () => { if (!touched && !opened && w) paint(); };
  logo.onload = repaint;
  document.fonts?.load("800 20px 'Bricolage Grotesque'").then(repaint, () => {});

  const brush = () => (big ? 54 : Math.max(28, Math.min(48, w * 0.09)));
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; }; // also while the box leans or grows
  function rub(p) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = brush() * dpr;
    ctx.beginPath();
    ctx.moveTo(...(last || p));
    ctx.lineTo(p[0] + (last ? 0 : 0.1), p[1]);
    ctx.stroke();
    ctx.restore();
    last = p;
    if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; if (gone() >= done) open(); }); }
  }
  function gone() {
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
    let clear = 0, all = 0;
    const s = SAMPLE * Math.round(dpr);
    for (let y = 0; y < cv.height; y += s) for (let x = 0; x < cv.width; x += s) { all++; if (d[(y * cv.width + x) * 4 + 3] < 128) clear++; }
    return all ? clear / all : 0;
  }

  cv.addEventListener('pointerdown', (e) => {
    if (opened || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    fit();
    if (!w) return; // not laid out yet: an empty canvas would count as all scratched
    cv.setPointerCapture(e.pointerId);
    touched = true;
    box.classList.add('rubbing');
    last = null;
    rub(at(e));
  });
  cv.addEventListener('pointermove', (e) => { if (!opened && cv.hasPointerCapture(e.pointerId)) for (const c of e.getCoalescedEvents?.() || [e]) rub(at(c)); });
  const stop = () => { last = null; box.classList.remove('rubbing'); };
  cv.addEventListener('pointerup', stop);
  cv.addEventListener('pointercancel', stop);

  function open() {
    if (opened) return;
    opened = true;
    ro.disconnect();
    under.removeAttribute('aria-hidden');
    under.inert = false;
    box.classList.add('open');
    const end = () => cv.remove();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) end();
    else { cv.addEventListener('transitionend', end, { once: true }); setTimeout(end, 700); }
    navigator.vibrate?.(30);
    onOpen?.();
  }
  box.open = open;
  return box;
}
