/**
 * Face recognition, in this browser: face-api (MIT, vendor/face-api/, with TensorFlow.js inside it) finds the faces of a
 * photo (SSD MobileNet v1), their points (68 landmarks) and what each looks like (128 numbers). Only those numbers and a
 * small picture of each face go to the server (photos.faces.set), which puts together the faces of the same person. The
 * models (about 12 MB, served by SavPhotos itself) are loaded only when there are photos to look at.
 *   kickFaces(): starts looking at the photos never looked at (photos.faces.todo), a few at a time, newest first; it stops by
 *   itself when there are no more or face recognition is turned off. Each photo looked at: a 'savphotos-faces' event
 *   {left}; at the end {left: 0, done: true}.
 */
import { api, fileUrl, previewUrl, request, thumbBg, whenQuiet } from './store.js';
import { canDecode, decodePicture } from '../../assets/savoffice/decode.js';
import { prefs } from './account.js';

const MODELS = new URL('../vendor/face-api/model/', import.meta.url).href;
// how sure the search must be of a face: SURE_MIN alone, NEAR_MIN next to a face it is sure of
const SURE_MIN = 0.55, NEAR_MIN = 0.4;
const MAX_SIDE = 1600, MIN_FACE = 40, CROP = 112;
let fa = null, loading = null, running = false, again = false;
// photos already tried in this page (looked at, or whose answer the server did not take): never asked again in a loop,
// so a photo that cannot be read (its file gone: 404) does not make the browser ask the hosting over and over (429)
const tried = new Set();
let idleUntil = 0; // after a round that got nowhere, a new start waits (the People page asks again when one ends)

export const facesOn = () => prefs().faces !== false;
export const facesBusy = () => running;

// face-api with its TensorFlow.js, ready (the GPU when there is one): shared with animal recognition (animals.js)
let tfReady = null;
export function tfModule() {
  tfReady ??= (async () => {
    const m = await import('../vendor/face-api/face-api.esm.js');
    try { await m.tf.setBackend('webgl'); } catch { await m.tf.setBackend('cpu'); }
    await m.tf.ready();
    return m;
  })().catch((e) => { tfReady = null; throw e; });
  return tfReady;
}

async function load() {
  if (fa) return fa;
  loading ??= (async () => {
    const m = await tfModule();
    await Promise.all([m.nets.ssdMobilenetv1.loadFromUri(MODELS), m.nets.faceLandmark68Net.loadFromUri(MODELS), m.nets.faceRecognitionNet.loadFromUri(MODELS)]);
    fa = m;
    return m;
  })();
  try { return await loading; } catch (e) { loading = null; throw e; }
}

const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 1500 }) : setTimeout(r, 60)));

export async function picture(x) {
  // HEIC and TIFF the browser cannot read: decoded here (assets/savoffice), at the size looked at
  const get = async (url) => { const r = await request(url, { credentials: 'same-origin', cache: 'no-store' }, { bg: true }); if (!r.ok) throw Object.assign(new Error('fetch'), { status: r.status }); const blob = await r.blob(); try { return await createImageBitmap(blob); } catch (e) { if (x.raw || !canDecode(x.mime, x.name)) throw e; const p = await decodePicture(blob, x.mime, x.name, MAX_SIDE); return p.canvas || p.bitmap; } ; };
  // the photo itself (the JPEG inside a RAW); what cannot be read even so: its small picture.
  // A photo that is not there (404, 410) has no small picture either: not asked
  try { return await get(x.raw ? previewUrl(x.id) : fileUrl(x.id, true)); } catch (e) { if (e.status >= 400 && e.status < 500) throw e; return createImageBitmap(await thumbBg(x)); }
}

/** The faces of one photo: [{b: [x, y, w, h] (0..1), s, d (128 float32, base64), c (a JPEG of 112 px, base64)}] */
async function look(x) {
  const m = await load();
  let bmp;
  try { bmp = await picture(x); } catch { return []; }
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height)), W = Math.round(bmp.width * k), H = Math.round(bmp.height * k);
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  c.getContext('2d').drawImage(bmp, 0, 0, W, H);
  bmp.close?.();
  let found = await m.detectAllFaces(c, new m.SsdMobilenetv1Options({ minConfidence: NEAR_MIN, maxResults: 40 })).withFaceLandmarks().withFaceDescriptors();
  // the search sees the photo at 512 px: in a group photo each face is then small and many are missed. The photo is looked
  // at again in overlapping parts (each seen larger); a face cut by the edge of a part is left to the part next to it
  found = found.concat(await tiles(m, c));
  found.sort((p, q) => q.detection.score - p.detection.score);
  found = found.filter((f, i) => !found.slice(0, i).some((g) => iou(f.detection.box, g.detection.box) > 0.45));
  // a face found with less certainty counts only right next to a sure one, of about its size and height: a second head
  // close to the first (cheek to cheek, turned, partly hidden), which alone would be missed
  const sure = found.filter((f) => f.detection.score >= SURE_MIN).map((f) => f.detection.box);
  found = found.filter((f) => f.detection.score >= SURE_MIN || sure.some((g) => {
    const b = f.detection.box, r = b.height / g.height;
    return r > 0.6 && r < 1.65 && Math.abs(b.y + b.height / 2 - (g.y + g.height / 2)) < 0.6 * g.height && Math.abs(b.x + b.width / 2 - (g.x + g.width / 2)) < 2.2 * Math.max(b.width, g.width);
  }));
  // two heads close together (cheek to cheek) can come out as one face, a box much wider than tall (a face is taller than
  // wide) that hides the two: each half is looked at again, and two faces found there take its place
  // and any face, looked at again closer (its place, a little larger, enlarged): two heads seen as one box as tall as wide
  // (heads tilted together, hair and all) come out as two there
  const out = [];
  for (const f of found) {
    const b = f.detection.box;
    const two = (await apart(m, c, b)) || (b.width > 1.2 * b.height ? await split(m, c, b) : null);
    if (two) out.push(...two); else out.push(f);
  }
  // the same face found twice (once alone, once out of a box of two): the surer one
  out.sort((p, q) => q.detection.score - p.detection.score);
  found = out.filter((f, i) => !out.slice(0, i).some((g) => iou(f.detection.box, g.detection.box) > 0.45));
  const crop = Object.assign(document.createElement('canvas'), { width: CROP, height: CROP }), g = crop.getContext('2d');
  return found.filter((f) => f.detection.box.width >= MIN_FACE && f.detection.box.height >= MIN_FACE).map((f) => {
    const b = f.detection.box, side = Math.max(b.width, b.height) * 1.2, sx = b.x + b.width / 2 - side / 2, sy = b.y + b.height / 2 - side / 2;
    g.fillStyle = '#777'; g.fillRect(0, 0, CROP, CROP);
    g.drawImage(c, sx, sy, side, side, 0, 0, CROP, CROP);
    return { b: [b.x / W, b.y / H, b.width / W, b.height / H], s: Math.round(f.detection.score * 1000) / 1000, d: b64(new Uint8Array(Float32Array.from(f.descriptor).buffer)), c: crop.toDataURL('image/jpeg', 0.85).split(',')[1] };
  });
}

/** The faces in overlapping parts of the photo (2 or 4, by its shape), in the photo's place; none for a small photo */
async function tiles(m, c) {
  const W = c.width, H = c.height;
  if (Math.max(W, H) < 900) return [];
  const cols = W >= 900 ? 2 : 1, rows = H >= 900 && H > 0.7 * W ? 2 : 1;
  if (cols * rows < 2) return [];
  const tw = W / cols * 1.3, th = H / rows * 1.3, out = [];
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    const x0 = Math.max(0, Math.min(W - tw, q * W / cols - (tw - W / cols) / 2)), y0 = Math.max(0, Math.min(H - th, r * H / rows - (th - H / rows) / 2));
    const w = Math.min(tw, W), hh = Math.min(th, H);
    const sub = Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(hh) });
    sub.getContext('2d').drawImage(c, x0, y0, w, hh, 0, 0, sub.width, sub.height);
    const all = await m.detectAllFaces(sub, new m.SsdMobilenetv1Options({ minConfidence: NEAR_MIN, maxResults: 30 })).withFaceLandmarks().withFaceDescriptors();
    for (const f of all) {
      const b = f.detection.box, e = 3;
      // touching an inner edge of the part: only a piece of a face (the next part has it whole)
      if ((b.x < e && x0 > 0) || (b.y < e && y0 > 0) || (b.x + b.width > sub.width - e && x0 + w < W) || (b.y + b.height > sub.height - e && y0 + hh < H)) continue;
      out.push({ detection: { box: { x: x0 + b.x, y: y0 + b.y, width: b.width, height: b.height }, score: f.detection.score }, descriptor: f.descriptor });
    }
    await idle();
  }
  return out;
}

/**
 * A face marked by hand on a photo (box: [x, y, w, h], 0..1): looked for closely inside the box (and its box made exact);
 * when the search still sees no face there, what the box holds is read as a face as it is. {b, s, d, c} as found faces
 */
export async function readFace(x, box) {
  const m = await load();
  const bmp = await picture(x);
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height)), W = Math.round(bmp.width * k), H = Math.round(bmp.height * k);
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  c.getContext('2d').drawImage(bmp, 0, 0, W, H);
  bmp.close?.();
  const b = { x: box[0] * W, y: box[1] * H, width: Math.max(8, box[2] * W), height: Math.max(8, box[3] * H) };
  const side = Math.max(b.width, b.height), pad = side * 0.35;
  const x0 = Math.max(0, b.x - pad), y0 = Math.max(0, b.y - pad), x1 = Math.min(W, b.x + b.width + pad), y1 = Math.min(H, b.y + b.height + pad);
  const kk = Math.max(1, 400 / Math.max(x1 - x0, y1 - y0)), sub = Object.assign(document.createElement('canvas'), { width: Math.round((x1 - x0) * kk), height: Math.round((y1 - y0) * kk) });
  sub.getContext('2d').drawImage(c, x0, y0, x1 - x0, y1 - y0, 0, 0, sub.width, sub.height);
  const all = await m.detectAllFaces(sub, new m.SsdMobilenetv1Options({ minConfidence: 0.15, maxResults: 6 })).withFaceLandmarks().withFaceDescriptors();
  let best = null, bestIou = 0;
  for (const f of all) {
    const q = f.detection.box, fb = { x: x0 + q.x / kk, y: y0 + q.y / kk, width: q.width / kk, height: q.height / kk };
    const cx = fb.x + fb.width / 2, cy = fb.y + fb.height / 2;
    if (cx < b.x || cx > b.x + b.width || cy < b.y || cy > b.y + b.height) continue;
    const v = iou(fb, b);
    if (v > bestIou) { bestIou = v; best = { box: fb, score: f.detection.score, d: f.descriptor }; }
  }
  const crop = Object.assign(document.createElement('canvas'), { width: CROP, height: CROP }), g = crop.getContext('2d');
  const fb = best?.box || b, s2 = Math.max(fb.width, fb.height) * 1.2, sx = fb.x + fb.width / 2 - s2 / 2, sy = fb.y + fb.height / 2 - s2 / 2;
  g.fillStyle = '#777'; g.fillRect(0, 0, CROP, CROP);
  g.drawImage(c, sx, sy, s2, s2, 0, 0, CROP, CROP);
  let d = best?.d;
  if (!d) {
    // no face seen: the box itself, square, as the recognition reads a face (150 px)
    const sq = Object.assign(document.createElement('canvas'), { width: 150, height: 150 }), q = sq.getContext('2d');
    const s1 = Math.max(b.width, b.height);
    q.fillStyle = '#777'; q.fillRect(0, 0, 150, 150);
    q.drawImage(c, b.x + b.width / 2 - s1 / 2, b.y + b.height / 2 - s1 / 2, s1, s1, 0, 0, 150, 150);
    d = await m.nets.faceRecognitionNet.computeFaceDescriptor(sq);
  }
  return { b: [fb.x / W, fb.y / H, fb.width / W, fb.height / H], s: best ? Math.round(best.score * 1000) / 1000 : 0, d: b64(new Uint8Array(Float32Array.from(d).buffer)), c: crop.toDataURL('image/jpeg', 0.85).split(',')[1] };
}

const iou = (a, b) => {
  const ix = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)), iy = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  const i = ix * iy;
  return i / (a.width * a.height + b.width * b.height - i);
};

/**
 * The faces inside the box of one, looked at again closer (the box with a margin, enlarged to at least 480 px): two or
 * more, each clearly smaller than the box and apart from the others, take its place (two heads cheek to cheek found as
 * one face); otherwise null.
 */
async function apart(m, c, b) {
  const side = Math.max(b.width, b.height), pad = side * 0.3;
  const x0 = Math.max(0, b.x - pad), y0 = Math.max(0, b.y - pad), x1 = Math.min(c.width, b.x + b.width + pad), y1 = Math.min(c.height, b.y + b.height + pad);
  const w = x1 - x0, h = y1 - y0;
  if (w < MIN_FACE || h < MIN_FACE) return null;
  const k = Math.max(1, 480 / Math.max(w, h)), sub = Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) });
  sub.getContext('2d').drawImage(c, x0, y0, w, h, 0, 0, sub.width, sub.height);
  const all = await m.detectAllFaces(sub, new m.SsdMobilenetv1Options({ minConfidence: NEAR_MIN, maxResults: 6 })).withFaceLandmarks().withFaceDescriptors();
  const area = b.width * b.height;
  const inside = all.map((f) => {
    const fb = f.detection.box;
    return { detection: { box: { x: x0 + fb.x / k, y: y0 + fb.y / k, width: fb.width / k, height: fb.height / k }, score: f.detection.score }, descriptor: f.descriptor };
  }).filter(({ detection: { box: q } }) => {
    const cx = q.x + q.width / 2, cy = q.y + q.height / 2;
    return cx > b.x && cx < b.x + b.width && cy > b.y && cy < b.y + b.height && q.width * q.height < 0.62 * area && q.width >= MIN_FACE * 0.6;
  });
  if (inside.length < 2 || !inside.some((f) => f.detection.score >= SURE_MIN)) return null;
  // apart from each other: not the same face seen twice
  const [p, q] = inside.map((f) => f.detection.box);
  return Math.hypot(p.x + p.width / 2 - (q.x + q.width / 2), p.y + p.height / 2 - (q.y + q.height / 2)) > 0.6 * Math.max(p.width, q.width) ? inside : null;
}

/** The two faces in a box that holds two side by side (found in its left and right halves), or null */
async function split(m, c, b) {
  const pad = b.height * 0.2, y0 = Math.max(0, b.y - pad), y1 = Math.min(c.height, b.y + b.height + pad);
  const halves = [[b.x - pad, b.x + b.width * 0.6], [b.x + b.width * 0.4, b.x + b.width + pad]];
  const two = [];
  for (let [x0, x1] of halves) {
    x0 = Math.max(0, x0); x1 = Math.min(c.width, x1);
    const w = x1 - x0, h = y1 - y0;
    if (w < MIN_FACE || h < MIN_FACE) return null;
    const k = Math.max(1, 320 / Math.min(w, h)), sub = Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) });
    sub.getContext('2d').drawImage(c, x0, y0, w, h, 0, 0, sub.width, sub.height);
    const f = await m.detectSingleFace(sub, new m.SsdMobilenetv1Options({ minConfidence: 0.5 })).withFaceLandmarks().withFaceDescriptor();
    if (!f) return null;
    const fb = f.detection.box;
    two.push({ detection: { box: { x: x0 + fb.x / k, y: y0 + fb.y / k, width: fb.width / k, height: fb.height / k }, score: f.detection.score }, descriptor: f.descriptor });
  }
  // the same face seen from both halves is not two
  const [p, q] = two.map((f) => f.detection.box);
  return Math.abs(p.x + p.width / 2 - (q.x + q.width / 2)) > b.width * 0.3 ? two : null;
}

export async function kickFaces(asked = false) {
  if (!facesOn()) return;
  if (asked) { idleUntil = 0; tried.clear(); }
  if (running) { again = true; return; }
  if (Date.now() < idleUntil) return;
  running = true;
  let left = 0, progress = false;
  try {
    do {
      again = false;
      for (;;) {
        if (!facesOn()) return;
        await whenQuiet();
        const r = await api('photos.faces.todo', undefined, { limit: 8 + Math.min(32, tried.size) }, { bg: true });
        left = r.left;
        const items = r.items.filter((x) => !tried.has(x.id + ':' + x.v));
        if (!items.length) break; // nothing new: only photos already tried (the server keeps giving them)
        for (const x of items) {
          if (!facesOn()) return;
          tried.add(x.id + ':' + x.v);
          await whenQuiet(); // what you look at first: the grid, the pages, the uploads
          await idle();
          let faces = [];
          try { faces = await look(x); } catch (e) { if (!fa) throw e; } // the models did not load: stop, try another time
          try { await api('photos.faces.set', { id: x.id, v: x.v, faces }, {}, { bg: true }); progress = true; } catch (e) { if (e.code === 'network' || e.code === 'rate_limited') throw e; continue; } // that photo only: the others go on
          dispatchEvent(new CustomEvent('savphotos-faces', { detail: { left: --left, found: faces.length } }));
        }
      }
    } while (again);
  } catch (e) {
    if (e?.code !== 'network') console.warn('faces', e);
  } finally {
    running = false;
    if (!progress) idleUntil = Date.now() + 5 * 60 * 1000; // got nowhere: not again for 5 minutes (a click on “Look again” still starts it)
    dispatchEvent(new CustomEvent('savphotos-faces', { detail: { left: Math.max(0, left), done: true } }));
  }
}
