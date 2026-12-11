/**
 * Editing a photo, in this browser: light (brightness, contrast, saturation, warmth), crop (free or with a ratio), rotate and
 * mirror. Nothing leaves the device until it is saved: as a copy next to the original (the default), or over the original
 * (asked first: what it was cannot be brought back). A JPEG keeps its details (date, camera, place: its Exif block, with the
 * orientation reset as the pixels are already turned); other photos keep at least their date.
 *   canEdit(x): whether this photo can be edited here (not a video, a GIF or a RAW).
 *   editPhoto(x, {saved}): the editor; saved({id, replaced}) once the photo is saved.
 */
import { btn, confirm, dialog, h, iconBtn, put, toast } from './ui.js';
import { t } from './i18n.js';
import { S, api, fileUrl, request, toBase64, upload, uploadOne } from './store.js';
import { canDecode } from '../../assets/savoffice/decode.js';

const PREVIEW = 1400; // the longest side of the picture drawn while editing
const MAX_AREA = 16e6; // the biggest photo saved (pixels): Safari on phones draws no larger canvas
const RATIOS = [['free', null], ['original', 0], ['1:1', 1], ['4:3', 4 / 3], ['3:2', 3 / 2], ['16:9', 16 / 9]];

const EDITABLE = /^image\/(jpeg|png|webp|avif|bmp)$/;
// only what the browser itself reads and writes back: not HEIC, TIFF, RAW, GIF or videos
export const canEdit = (x) => !!x && !x.video && x.fmt !== 'raw' && EDITABLE.test(x.mime || '') && !canDecode(x.mime, x.name);

// ---------------------------------------------------------------- the pixels

/** The table of brightness and contrast (one value per level), then saturation and warmth per pixel. a: {b, c, s, w} in -100..100 */
function adjust(img, a) {
  if (!a.b && !a.c && !a.s && !a.w) return;
  const lut = new Uint8ClampedArray(256), kb = 1 + a.b / 100, kc = 1 + a.c / 100;
  for (let v = 0; v < 256; v++) lut[v] = ((v * kb) - 128) * kc + 128;
  const d = img.data, ks = 1 + a.s / 100, warm = a.w * 0.3;
  for (let i = 0; i < d.length; i += 4) {
    let r = lut[d[i]], g = lut[d[i + 1]], b = lut[d[i + 2]];
    if (ks !== 1) { const y = 0.299 * r + 0.587 * g + 0.114 * b; r = y + (r - y) * ks; g = y + (g - y) * ks; b = y + (b - y) * ks; }
    if (warm) { r += warm; b -= warm; }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
}

/** The source turned (0, 90, 180, 270) and mirrored, at scale k: a canvas */
function orient(src, rot, flip, k = 1) {
  const sw = Math.round(src.width * k), sh = Math.round(src.height * k), side = rot % 180 !== 0;
  const c = Object.assign(document.createElement('canvas'), { width: side ? sh : sw, height: side ? sw : sh });
  const g = c.getContext('2d');
  g.translate(c.width / 2, c.height / 2);
  g.rotate((rot * Math.PI) / 180);
  if (flip) g.scale(-1, 1);
  g.drawImage(src, -sw / 2, -sh / 2, sw, sh);
  return c;
}

/** The whole edit on a canvas: turned, cropped (crop: 0..1 of the turned picture), adjusted */
function render(src, st, k = 1) {
  const o = orient(src, st.rot, st.flip, k), cr = st.crop;
  const x = Math.round(cr.x * o.width), y = Math.round(cr.y * o.height), w = Math.max(1, Math.round(cr.w * o.width)), hh = Math.max(1, Math.round(cr.h * o.height));
  const c = Object.assign(document.createElement('canvas'), { width: w, height: hh });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(o, x, y, w, hh, 0, 0, w, hh);
  if (st.adj.b || st.adj.c || st.adj.s || st.adj.w) { const img = g.getImageData(0, 0, w, hh); adjust(img, st.adj); g.putImageData(img, 0, 0); }
  return c;
}

// ---------------------------------------------------------------- the details of a JPEG

/** The Exif block (APP1) of a JPEG, its orientation set to 1 and its small picture dropped; null when there is none */
function exifOf(buf) {
  const v = new DataView(buf);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null;
  for (let p = 2; p + 4 <= v.byteLength;) {
    const m = v.getUint16(p), len = v.getUint16(p + 2);
    if ((m & 0xff00) !== 0xff00 || m === 0xffda) break;
    if (m === 0xffe1 && len > 14 && v.getUint32(p + 4) === 0x45786966) { // "Exif"
      const seg = new Uint8Array(buf.slice(p, p + 2 + len)), s = new DataView(seg.buffer), T = 10; // the TIFF header
      const le = s.getUint16(T) === 0x4949, u16 = (o) => s.getUint16(o, le), u32 = (o) => s.getUint32(o, le);
      try {
        const ifd = T + u32(T + 4), n = u16(ifd);
        for (let i = 0; i < n; i++) { const e = ifd + 2 + i * 12; if (u16(e) === 0x0112) s.setUint16(e + 8, 1, le); }
        s.setUint32(ifd + 2 + n * 12, 0, le); // no second directory: its small picture would show the photo as it was
      } catch { return null; }
      return seg;
    }
    p += 2 + len;
  }
  return null;
}

/** A JPEG with this Exif block in place of what the canvas wrote after the start */
async function withExif(jpeg, seg) {
  const b = new Uint8Array(await jpeg.arrayBuffer());
  let p = 2;
  while (p + 4 <= b.length && b[p] === 0xff && (b[p + 1] === 0xe0 || b[p + 1] === 0xe1)) p += 2 + ((b[p + 2] << 8) | b[p + 3]); // its JFIF block goes
  return new Blob([b.subarray(0, 2), seg, b.subarray(p)], { type: 'image/jpeg' });
}

const blobOf = (c, type, q) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), type, q));

/** The small picture of a canvas (480 px), as the uploads make it */
function thumbOf(c) {
  const k = Math.min(1, 480 / Math.max(c.width, c.height));
  const s = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(c.width * k)), height: Math.max(1, Math.round(c.height * k)) });
  s.getContext('2d').drawImage(c, 0, 0, s.width, s.height);
  return blobOf(s, 'image/jpeg', 0.82);
}

// ---------------------------------------------------------------- the editor

export async function editPhoto(x, { saved } = {}) {
  const st = { rot: 0, flip: false, crop: { x: 0, y: 0, w: 1, h: 1 }, adj: { b: 0, c: 0, s: 0, w: 0 }, ratio: null };
  let src = null, small = null, bytes = null, tab = 'adjust', closed = false;

  const view = h('canvas.edcanvas'), cropBox = h('div.edcrop', { hidden: true }, ...['nw', 'ne', 'sw', 'se'].map((k) => h('span.edh.' + k, { 'data-h': k })));
  const stage = h('div.edstage', h('div.edpic', view, cropBox), h('sav-spinner.edspin'));
  const tools = h('div.edtools');
  const tabs = h('div.edtabs', { role: 'tablist' });
  const d = dialog({
    title: t('ed_title'), width: '60rem', cls: 'eddlg',
    body: [stage, tabs, tools],
    actions: [
      { label: t('cancel') },
      { label: t('ed_replace'), icon: 'save', run: () => save(true) },
      { label: t('ed_copy'), icon: 'copy-plus', primary: true, run: () => save(false) },
    ],
    onclose: () => { closed = true; },
  });

  // ---------------------------------------------------------------- the photo, read once
  try {
    const res = await request(fileUrl(x.id, true), { credentials: 'same-origin', cache: 'no-store' });
    if (!res.ok) throw new Error('load');
    const blob = await res.blob();
    bytes = await blob.arrayBuffer();
    src = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    if (!closed) put(stage, h('p.muted', t('ed_cannot')));
    return;
  }
  if (closed) return;
  stage.querySelector('.edspin')?.remove();
  const k = Math.min(1, PREVIEW / Math.max(src.width, src.height));
  small = orient(src, 0, false, k); // the source at the size of the screen: what every change is drawn from

  // ---------------------------------------------------------------- drawing
  let frame = 0;
  function draw() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      // cropping: the whole picture with the box over it; otherwise the result
      const c = tab === 'crop' ? render(small, { ...st, crop: { x: 0, y: 0, w: 1, h: 1 } }) : render(small, st);
      view.width = c.width; view.height = c.height;
      view.getContext('2d').drawImage(c, 0, 0);
      cropBox.hidden = tab !== 'crop';
      if (tab === 'crop') placeBox();
    });
  }
  const placeBox = () => Object.assign(cropBox.style, { left: st.crop.x * 100 + '%', top: st.crop.y * 100 + '%', width: st.crop.w * 100 + '%', height: st.crop.h * 100 + '%' });

  // ---------------------------------------------------------------- the tools
  const slider = (key, ic, label) => {
    const r = h('sav-range', { label, min: -100, max: 100, step: 1, value: st.adj[key], 'show-value': true });
    r.addEventListener('input', () => { st.adj[key] = Number(r.value) || 0; draw(); });
    return h('div.edrow', h('sav-icon', { name: ic }), r);
  };
  const turned = () => st.rot % 180 !== 0;
  // the aspect of the picture as it is turned now (width / height)
  const aspect = () => (turned() ? src.height / src.width : src.width / src.height);
  /** the biggest box of this ratio in the middle of the picture (r: width / height of the box, in pixels) */
  function boxFor(r) {
    if (r === null) return { x: 0, y: 0, w: 1, h: 1 };
    const want = r === 0 ? (turned() ? src.height / src.width : src.width / src.height) : r, a = aspect();
    let w = 1, hh = a / want;
    if (hh > 1) { hh = 1; w = want / a; }
    return { x: (1 - w) / 2, y: (1 - hh) / 2, w, h: hh };
  }
  function turn(by) {
    // the box turns with the picture
    const c = st.crop;
    st.crop = by > 0 ? { x: 1 - c.y - c.h, y: c.x, w: c.h, h: c.w } : { x: c.y, y: 1 - c.x - c.w, w: c.h, h: c.w };
    st.rot = (st.rot + (by > 0 ? 90 : 270)) % 360;
    if (st.ratio && st.ratio !== 'free') st.crop = boxFor(RATIOS.find(([n]) => n === st.ratio)[1]);
    draw();
  }
  function mirror() { const c = st.crop; st.crop = { ...c, x: 1 - c.x - c.w }; st.flip = !st.flip; draw(); }
  function drawTools() {
    put(tabs, ...[['adjust', 'sliders-horizontal', t('ed_adjust')], ['crop', 'crop', t('ed_crop')]].map(([id, ic, label]) =>
      btn(label, { icon: ic, size: 'sm', appearance: tab === id ? 'soft' : 'ghost', variant: tab === id ? 'primary' : 'neutral', role: 'tab', 'aria-selected': String(tab === id), onclick: () => { tab = id; drawTools(); draw(); } })),
    h('span.grow'), btn(t('ed_reset'), { icon: 'rotate-ccw', size: 'sm', appearance: 'ghost', onclick: () => { Object.assign(st, { rot: 0, flip: false, crop: { x: 0, y: 0, w: 1, h: 1 }, adj: { b: 0, c: 0, s: 0, w: 0 }, ratio: null }); drawTools(); draw(); } }));
    if (tab === 'adjust') put(tools, h('div.edsliders', slider('b', 'sun', t('ed_bright')), slider('c', 'contrast', t('ed_contrast')), slider('s', 'droplet', t('ed_sat')), slider('w', 'thermometer', t('ed_warm'))));
    else put(tools, h('div.edcroptools',
      h('div.prow.wrap', iconBtn('rotate-ccw', t('ed_left'), () => turn(-1), { size: 'md' }), iconBtn('rotate-cw', t('ed_right'), () => turn(1), { size: 'md' }), iconBtn('mirror-rectangular', t('ed_mirror'), () => mirror(), { size: 'md' })),
      h('div.prow.wrap.edratios', RATIOS.map(([n, r]) => btn(n === 'free' ? t('ed_free') : n === 'original' ? t('ed_original') : n, {
        size: 'sm', appearance: (st.ratio || 'free') === n ? 'soft' : 'outline', variant: (st.ratio || 'free') === n ? 'primary' : 'neutral',
        onclick: () => { st.ratio = n; st.crop = boxFor(r); drawTools(); draw(); },
      })))));
  }

  // ---------------------------------------------------------------- the crop box: dragged, or by its corners
  let drag = null;
  cropBox.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    const r = view.getBoundingClientRect();
    drag = { hnd: e.target.dataset.h || 'move', x: e.clientX, y: e.clientY, W: r.width, H: r.height, c: { ...st.crop } };
    cropBox.setPointerCapture(e.pointerId);
  });
  cropBox.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = (e.clientX - drag.x) / drag.W, dy = (e.clientY - drag.y) / drag.H, c = { ...drag.c }, MIN = 0.06;
    if (drag.hnd === 'move') { c.x = Math.min(1 - c.w, Math.max(0, c.x + dx)); c.y = Math.min(1 - c.h, Math.max(0, c.y + dy)); }
    else {
      const l = drag.hnd.includes('w'), tp = drag.hnd.includes('n');
      let x0 = c.x, y0 = c.y, x1 = c.x + c.w, y1 = c.y + c.h;
      if (l) x0 = Math.min(x1 - MIN, Math.max(0, x0 + dx)); else x1 = Math.max(x0 + MIN, Math.min(1, x1 + dx));
      if (tp) y0 = Math.min(y1 - MIN, Math.max(0, y0 + dy)); else y1 = Math.max(y0 + MIN, Math.min(1, y1 + dy));
      // a ratio chosen: the height follows the width (and stays inside the picture)
      const ratio = RATIOS.find(([n]) => n === st.ratio)?.[1];
      if (ratio !== null && ratio !== undefined) {
        const want = (ratio === 0 ? (turned() ? src.height / src.width : src.width / src.height) : ratio) / aspect();
        let w = x1 - x0, hh = w / want;
        if (tp ? y1 - hh < 0 : y0 + hh > 1) { hh = tp ? y1 : 1 - y0; w = hh * want; if (l) x0 = x1 - w; else x1 = x0 + w; }
        if (tp) y0 = y1 - hh; else y1 = y0 + hh;
      }
      Object.assign(c, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
    }
    st.crop = c;
    placeBox();
  });
  const stop = () => { drag = null; };
  cropBox.addEventListener('pointerup', stop);
  cropBox.addEventListener('pointercancel', stop);

  drawTools();
  draw();

  // ---------------------------------------------------------------- saving
  async function save(replace) {
    const changed = st.rot || st.flip || st.adj.b || st.adj.c || st.adj.s || st.adj.w || st.crop.w < 0.999 || st.crop.h < 0.999;
    if (!changed) { toast(t('ed_nothing'), 'neutral'); return false; }
    if (replace && !(await confirm(t('ed_replace_q'), t('ed_replace_qt'), t('ed_replace')))) return false;
    // the whole photo, as big as a phone can draw it
    const area = src.width * src.height * st.crop.w * st.crop.h, k = Math.min(1, Math.sqrt(MAX_AREA / area));
    const out = render(src, st, k);
    const png = x.mime === 'image/png';
    let blob = await blobOf(out, png ? 'image/png' : 'image/jpeg', 0.92);
    const seg = !png && x.mime === 'image/jpeg' && bytes ? exifOf(bytes) : null;
    if (seg) blob = await withExif(blob, seg);
    const base = x.name.replace(/\.[^.]+$/, ''), ext = png ? '.png' : '.jpg';
    const it = (await api('photos.item', undefined, { id: x.id }).catch(() => null))?.item;
    const meta = { taken: it?.taken || x.t || null, src: it?.takenFrom === 'meta' ? 'meta' : it?.taken ? 'meta' : null, w: out.width, h: out.height };
    const thumb = await thumbOf(out).catch(() => null);
    let id;
    if (replace) {
      // over the original: its name, folder, albums and star stay (a HEIC or a TIFF becomes a JPEG with the same name)
      const file = new File([blob], x.name, { type: blob.type, lastModified: Date.now() });
      const r = await upload(file, null, { replace: x.id });
      id = r.item?.id || x.id;
      await api('photos.added', { id, ...meta, thumb: thumb ? await toBase64(thumb) : null }).catch(() => null);
    } else {
      const file = new File([blob], `${base} (${t('ed_suffix')})${ext}`, { type: blob.type, lastModified: Date.now() });
      const folder = it?.folder || null;
      const r = file.size <= (S.photos?.oneShot || 0)
        ? await uploadOne(file, folder, meta, thumb)
        : await (async () => { const u = await upload(file, folder); await api('photos.added', { id: u.item.id, ...meta, thumb: thumb ? await toBase64(thumb) : null }).catch(() => null); return u; })();
      id = r.item.id;
      if (r.photo) dispatchEvent(new CustomEvent('savphotos-photo', { detail: { photo: r.photo } }));
    }
    // its faces, animals and kind looked at again (the pixels changed)
    for (const [m, f] of [['./faces.js', 'kickFaces'], ['./animals.js', 'kickAnimals'], ['./cats.js', 'kickCats']]) import(m).then((x2) => x2[f]()).catch(() => {});
    toast(t(replace ? 'ed_replaced' : 'ed_copied'), 'success');
    saved?.({ id, replaced: replace });
    return true;
  }
  return d;
}
