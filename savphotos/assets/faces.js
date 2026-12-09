/**
 * Face recognition, in this browser: face-api (MIT, vendor/face-api/, with TensorFlow.js inside it) finds the faces of a
 * photo (SSD MobileNet v1), their points (68 landmarks) and what each looks like (128 numbers). Only those numbers and a
 * small picture of each face go to the server (photos.faces.set), which puts together the faces of the same person. The
 * models (about 12 MB, served by SavPhotos itself) are loaded only when there are photos to look at.
 *   kickFaces(): starts looking at the photos never looked at (photos.faces.todo), a few at a time, newest first; it stops by
 *   itself when there are no more or face recognition is turned off. Each photo looked at: a 'savphotos-faces' event
 *   {left}; at the end {left: 0, done: true}.
 */
import { api, fileUrl, previewUrl, thumbUrl } from './store.js';
import { prefs } from './account.js';

const MODELS = new URL('../vendor/face-api/model/', import.meta.url).href;
const MAX_SIDE = 1600, MIN_FACE = 40, CROP = 112;
let fa = null, loading = null, running = false, again = false;

export const facesOn = () => prefs().faces !== false;
export const facesBusy = () => running;

async function load() {
  if (fa) return fa;
  loading ??= (async () => {
    const m = await import('../vendor/face-api/face-api.esm.js');
    try { await m.tf.setBackend('webgl'); } catch { await m.tf.setBackend('cpu'); }
    await m.tf.ready();
    await Promise.all([m.nets.ssdMobilenetv1.loadFromUri(MODELS), m.nets.faceLandmark68Net.loadFromUri(MODELS), m.nets.faceRecognitionNet.loadFromUri(MODELS)]);
    fa = m;
    return m;
  })();
  try { return await loading; } catch (e) { loading = null; throw e; }
}

const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 1500 }) : setTimeout(r, 60)));

async function picture(x) {
  const get = async (url) => { const r = await fetch(url, { credentials: 'same-origin', cache: 'no-store' }); if (!r.ok) throw new Error('fetch'); return createImageBitmap(await r.blob()); };
  // the photo itself (the JPEG inside a RAW); what the browser cannot read (HEIC outside Safari): its small picture
  try { return await get(x.raw ? previewUrl(x.id) : fileUrl(x.id, true)); } catch { return get(thumbUrl(x)); }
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
  const found = await m.detectAllFaces(c, new m.SsdMobilenetv1Options({ minConfidence: 0.55, maxResults: 40 })).withFaceLandmarks().withFaceDescriptors();
  const crop = Object.assign(document.createElement('canvas'), { width: CROP, height: CROP }), g = crop.getContext('2d');
  return found.filter((f) => f.detection.box.width >= MIN_FACE && f.detection.box.height >= MIN_FACE).map((f) => {
    const b = f.detection.box, side = Math.max(b.width, b.height) * 1.5, sx = b.x + b.width / 2 - side / 2, sy = b.y + b.height / 2 - side / 2;
    g.fillStyle = '#777'; g.fillRect(0, 0, CROP, CROP);
    g.drawImage(c, sx, sy, side, side, 0, 0, CROP, CROP);
    return { b: [b.x / W, b.y / H, b.width / W, b.height / H], s: Math.round(f.detection.score * 1000) / 1000, d: b64(new Uint8Array(Float32Array.from(f.descriptor).buffer)), c: crop.toDataURL('image/jpeg', 0.85).split(',')[1] };
  });
}

export async function kickFaces() {
  if (!facesOn()) return;
  if (running) { again = true; return; }
  running = true;
  let left = 0;
  try {
    do {
      again = false;
      for (;;) {
        if (!facesOn()) return;
        const r = await api('photos.faces.todo', undefined, { limit: 8 });
        left = r.left;
        if (!r.items.length) break;
        for (const x of r.items) {
          if (!facesOn()) return;
          await idle();
          let faces = [];
          try { faces = await look(x); } catch (e) { if (!fa) throw e; } // the models did not load: stop, try another time
          await api('photos.faces.set', { id: x.id, v: x.v, faces });
          dispatchEvent(new CustomEvent('savphotos-faces', { detail: { left: --left, found: faces.length } }));
        }
      }
    } while (again);
  } catch (e) {
    if (e?.code !== 'network') console.warn('faces', e);
  } finally {
    running = false;
    dispatchEvent(new CustomEvent('savphotos-faces', { detail: { left: Math.max(0, left), done: true } }));
  }
}
