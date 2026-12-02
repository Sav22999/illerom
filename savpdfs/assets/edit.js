/**
 * The edit mode of the viewer, written with pdf-lib (engine.js; vendor/pdf-lib.min.js). It works on the same screen: a bar
 * of tools under the bar of the viewer, as the other editors of SavOffice, and the pages on the side become the pages of
 * the document to choose, move (drag them), rotate, duplicate, delete, extract.
 *
 * Every change is one step: the document is written again by pdf-lib and shown again by pdf.js, at the same page; undo and
 * redo go back and forth among the copies (the last UNDO_MAX, within UNDO_BYTES). Nothing reaches the file until it is
 * saved: downloaded, or saved in SavDrive (over the file it came from, or as a copy).
 *
 * What is written on a page (text, pictures, drawings, highlights, rectangles, a signature) becomes part of the page, as on
 * paper: it is no longer a separate object. «Edit text» does not rewrite the words of the PDF (its fonts often hold only the
 * letters it uses): it covers them with a box of the colour of the page and writes the new words at the same place, at
 * the same size — the interface says so.
 */
import { btn, colorPop, confirm, dialog, drop, fail, h, iconBtn, mobile, put, select, toast, unToast } from './ui.js';
import { t } from './i18n.js';
import { pageCanvas, pdfLib } from './engine.js';
import { isPdf, pdfName, pickFiles } from './files.js';

const UNDO_MAX = 30, UNDO_BYTES = 400 * 1024 * 1024;
const FONTS = [['Helvetica', 'Helvetica'], ['HelveticaBold', 'Helvetica Bold'], ['TimesRoman', 'Times'], ['TimesRomanBold', 'Times Bold'], ['Courier', 'Courier'], ['CourierBold', 'Courier Bold']];
const TOOLS = [['', 'mouse-pointer-2', 'tool_none'], ['text', 'type', 'tool_text'], ['image', 'image-plus', 'tool_image'], ['draw', 'pen-tool', 'tool_draw'], ['highlight', 'highlighter', 'tool_highlight'], ['rect', 'square', 'tool_rect'], ['sign', 'signature', 'tool_sign'], ['retext', 'text-cursor-input', 'tool_retext']];

const err = (code) => Object.assign(new Error(code), { code });
const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); const n = m ? parseInt(m[1], 16) : 0; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const rgbHex = (r, g, b) => '#' + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');

export async function startEdit(ctx) {
  const { V, viewer, edbar, side, box } = ctx;
  if (V.editing) return V.ed;
  const P = await pdfLib();
  const wait = toast(t('edit_loading'), 'neutral', { duration: 60000 });
  let doc;
  try { doc = await P.PDFDocument.load(V.bytes, { updateMetadata: false }); } catch (e) {
    throw /encrypt/i.test(e?.message || '') ? err('edit_locked') : e;
  } finally { unToast(wait); }

  const st = prefsOf();
  const E = { tool: '', undo: [], redo: [], sel: new Set(), busy: false, strokes: new Map(), place: null };
  V.editing = true;
  viewer.classList.add('editing');

  // ------------------------------------------------------------- one change: written again, shown again
  async function commit(fn, o = {}) {
    if (E.busy) return;
    E.busy = true;
    viewer.classList.add('busy');
    const before = V.bytes;
    try {
      const page = await fn(doc);
      const out = await doc.save({ useObjectStreams: false });
      E.undo.push(before);
      E.redo = [];
      while (E.undo.length > UNDO_MAX || E.undo.reduce((a, b) => a + b.length, 0) > UNDO_BYTES) E.undo.shift();
      await ctx.reload(out, { page: page ?? o.page });
      ctx.setDirty(true);
      paintBar();
      paintPanel();
      if (o.done) toast(o.done, 'success');
    } catch (e) {
      // the copy of pdf-lib may be half changed: back to the last one shown
      try { doc = await P.PDFDocument.load(V.bytes, { updateMetadata: false }); } catch { /* it stays */ }
      if (/WinAnsi|cannot encode/i.test(e?.message || '')) toast(t('err_font_chars'), 'danger'); else fail(e.code ? e : Object.assign(e, { code: e.code || 'edit_failed' }));
    } finally { E.busy = false; viewer.classList.remove('busy'); }
  }
  async function undoRedo(back) {
    const from = back ? E.undo : E.redo, to = back ? E.redo : E.undo;
    if (!from.length || E.busy) return;
    E.busy = true;
    try {
      const bytes = from.pop();
      to.push(V.bytes);
      doc = await P.PDFDocument.load(bytes, { updateMetadata: false });
      await ctx.reload(bytes);
      ctx.setDirty(true);
      paintBar(); paintPanel();
    } catch (e) { fail(e); } finally { E.busy = false; }
  }
  /** The pages chosen on the side (0-based, in order), or the page shown. */
  const chosen = () => (E.sel.size ? [...E.sel].sort((a, b) => a - b) : [V.page]).map((n) => n - 1).filter((i) => i >= 0 && i < doc.getPageCount());

  // ------------------------------------------------------------- pages
  const addBlank = () => commit(async (d) => { const i = V.page - 1, { width, height } = d.getPage(i).getSize(); d.insertPage(i + 1, [width, height]); return i + 2; }, { done: t('page_added') });
  const rotate = (deg) => commit(async (d) => { for (const i of chosen()) { const p = d.getPage(i); p.setRotation(P.degrees((((p.getRotation().angle + deg) % 360) + 360) % 360)); } });
  const duplicate = () => commit(async (d) => { const list = chosen(); for (const i of [...list].reverse()) { const [c] = await d.copyPages(d, [i]); d.insertPage(i + 1, c); } E.sel.clear(); return list[list.length - 1] + 2; }, { done: t('pages_duplicated') });
  async function remove() {
    const list = chosen();
    if (list.length >= doc.getPageCount()) { toast(t('err_last_page'), 'danger'); return; }
    if (list.length > 1 && !(await confirm(t('delete_pages_q', { n: list.length }), t('delete_pages_t'), t('delete')))) return;
    await commit(async (d) => { for (const i of [...list].reverse()) d.removePage(i); E.sel.clear(); return Math.min(list[0] + 1, d.getPageCount()); }, { done: t('pages_deleted', { n: list.length }) });
  }
  const move = (from, to) => commit(async (d) => { if (from === to) return to + 1; const p = d.getPage(from); d.removePage(from); d.insertPage(to, p); E.sel.clear(); return to + 1; });
  /** The bytes of PDFs chosen on the device or in SavDrive. */
  async function choosePdfs(multiple, titleKey) {
    const where = await whereFrom(t(titleKey));
    if (!where) return [];
    return where === 'drive' ? window.SavOffice.pickDrive({ ext: ['pdf'], multiple, title: t(titleKey) }) : pickFiles('.pdf,application/pdf', multiple);
  }
  async function loadOther(f) {
    try { return await P.PDFDocument.load(new Uint8Array(await f.arrayBuffer()), { updateMetadata: false }); } catch (e) { throw /encrypt/i.test(e?.message || '') ? err('other_locked') : err('bad_pdf'); }
  }
  async function insertPdfs(files, atEnd) {
    files = (files || []).filter(isPdf);
    if (!files.length) return;
    const others = [];
    for (const f of files) others.push(await loadOther(f));
    await commit(async (d) => {
      let at = atEnd ? d.getPageCount() : V.page;
      const first = at + 1;
      for (const o of others) { const pages = await d.copyPages(o, o.getPageIndices()); for (const p of pages) d.insertPage(at++, p); }
      return first;
    }, { done: t(atEnd ? 'merged' : 'pages_inserted') });
  }
  async function insertImages(files) {
    files = (files || []).filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name));
    if (!files.length) return;
    const { toJpeg } = await import('./mini.js');
    const pics = [];
    for (const f of files) pics.push(await toJpeg(f));
    await commit(async (d) => {
      const { width, height } = d.getPage(V.page - 1).getSize();
      let at = V.page;
      const first = at + 1;
      for (const j of pics) {
        const img = await d.embedJpg(j.jpeg), m = 24;
        const W = (j.w > j.h) === (width > height) ? width : height, H = W === width ? height : width;
        const k = Math.min((W - 2 * m) / j.w, (H - 2 * m) / j.h);
        const pg = d.insertPage(at++, [W, H]);
        pg.drawImage(img, { x: (W - j.w * k) / 2, y: (H - j.h * k) / 2, width: j.w * k, height: j.h * k });
      }
      return first;
    }, { done: t('pages_inserted') });
  }
  async function extract() {
    const list = chosen();
    const out = await P.PDFDocument.create();
    const pages = await out.copyPages(doc, list);
    pages.forEach((p) => out.addPage(p));
    const bytes = await out.save();
    const name = pdfName(V.name.replace(/\.pdf$/i, '') + ' – ' + (list.length === 1 ? t('page_n', { n: list[0] + 1 }) : t('pages_n_short', { n: list.length })));
    const file = new File([bytes], name, { type: 'application/pdf' });
    dialog({ title: t('extracted'), width: '28rem', body: h('p', t('extracted_t', { n: list.length, name })), actions: [{ label: t('close') }, { label: t('download'), icon: 'download', run: () => { ctx.download(file, name); } }, { label: t('open_it'), primary: true, icon: 'book-open', run: async () => { await ctx.openPdf(file); } }] });
  }
  async function merge() { await insertPdfs(await choosePdfs(true, 'merge_pdfs'), true); }
  async function insertPdfAsk() { await insertPdfs(await choosePdfs(true, 'insert_pdf'), false); }
  async function insertImagesAsk() {
    const where = await whereFrom(t('insert_images'));
    if (!where) return;
    await insertImages(where === 'drive' ? await window.SavOffice.pickDrive({ kind: 'image', multiple: true, title: t('insert_images') }) : await pickFiles('image/*', true));
  }

  // ------------------------------------------------------------- writing on a page
  /** A point of a page (CSS pixels from its top left corner, at the zoom of now) in the space of the PDF. */
  async function toPdf(n, x, y) { const vp = await ctx.viewport(n); return vp.convertToPdfPoint(x, y); }
  const rot = (n) => doc.getPage(n - 1).getRotation().angle || 0;
  const fontOf = async (d, name) => d.embedFont(P.StandardFonts[name] || P.StandardFonts.Helvetica);
  const color = (c) => P.rgb(...hex(c));

  async function addText(n, x, y) {
    const area = h('sav-textarea', { label: t('text'), rows: 3, autofocus: true });
    const font = select(t('font'), FONTS, st.font, null);
    const size = h('sav-number-input', { label: t('size'), value: st.size, min: 4, max: 200, step: 1, size: 'sm' });
    let col = st.color;
    const cp = colorPop(t('colour'), col, (v) => { col = v || '#1c1c1c'; });
    dialog({ title: t('tool_text'), width: '28rem', body: h('div.form', area, h('div.prow.wrap', font, size, h('div.cf', h('span.flabel', t('colour')), cp)), h('p.muted.small', t('text_note'))), actions: [{ label: t('cancel') }, { label: t('add'), primary: true, run: async () => {
      const text = String(area.value || '').replace(/\r/g, '');
      if (!text.trim()) return false;
      const sz = Math.max(4, Math.min(200, parseFloat(size.value) || 14));
      Object.assign(st, { font: font.value, size: sz, color: col }); savePrefs();
      const vp = await ctx.viewport(n);
      await commit(async (d) => {
        const f = await fontOf(d, font.value), page = d.getPage(n - 1), r = rot(n);
        text.split('\n').forEach((line, i) => {
          const [X, Y] = vp.convertToPdfPoint(x, y + (0.85 + 1.25 * i) * sz * V.scale);
          page.drawText(line, { x: X, y: Y, size: sz, font: f, color: color(col), rotate: P.degrees(r) });
        });
        return n;
      });
    } }] });
  }
  /** A picture placed in a rectangle of a page (x, y, w, h: CSS pixels). */
  async function placeImage(n, x, y, w, hh, pic) {
    const vp = await ctx.viewport(n);
    await commit(async (d) => {
      const img = pic.png ? await d.embedPng(pic.png) : await d.embedJpg(pic.jpeg);
      const [X, Y] = vp.convertToPdfPoint(x, y + hh);
      d.getPage(n - 1).drawImage(img, { x: X, y: Y, width: w / V.scale, height: hh / V.scale, rotate: P.degrees(rot(n)) });
      return n;
    });
  }
  async function addRect(n, a, b, kind) {
    const vp = await ctx.viewport(n);
    const p1 = vp.convertToPdfPoint(a.x, a.y), p2 = vp.convertToPdfPoint(b.x, b.y);
    const x = Math.min(p1[0], p2[0]), y = Math.min(p1[1], p2[1]), w = Math.abs(p2[0] - p1[0]), hh = Math.abs(p2[1] - p1[1]);
    if (w < 2 || hh < 2) return;
    await commit(async (d) => {
      const page = d.getPage(n - 1);
      if (kind === 'highlight') page.drawRectangle({ x, y, width: w, height: hh, color: color(st.hl), opacity: 0.4, blendMode: P.BlendMode?.Multiply });
      else page.drawRectangle({ x, y, width: w, height: hh, borderColor: color(st.line), borderWidth: st.stroke, borderOpacity: 1 });
      return n;
    });
  }
  /** The strokes drawn on the pages (not written yet): one step for all of them. */
  async function applyStrokes() {
    if (!E.strokes.size) return;
    const all = [...E.strokes];
    E.strokes.clear();
    box.querySelectorAll('.edov svg .stroke').forEach((x) => x.remove());
    paintBar();
    const vps = new Map();
    for (const [n] of all) vps.set(n, await ctx.viewport(n, 1));
    await commit(async (d) => {
      for (const [n, list] of all) {
        const vp = vps.get(n), page = d.getPage(n - 1);
        for (const s of list) {
          if (s.pts.length < 2) s.pts.push([s.pts[0][0] + 0.3, s.pts[0][1] + 0.3]);
          const path = s.pts.map(([px, py], i) => { const [X, Y] = vp.convertToPdfPoint(px, py); return (i ? 'L' : 'M') + X.toFixed(2) + ' ' + (-Y).toFixed(2); }).join(' ');
          page.drawSvgPath(path, { x: 0, y: 0, borderColor: color(s.color), borderWidth: s.width, borderOpacity: s.opacity ?? 1, borderLineCap: P.LineCapStyle?.Round });
        }
      }
      return V.page;
    });
  }

  // ------------------------------------------------------------- «edit text»: covered, then written again
  async function retext(n, span) {
    const layer = V.layers.get(n);
    const i = layer?.textDivs.indexOf(span);
    if (!layer || i < 0) return;
    const page = await V.doc.getPage(n);
    const tc = await page.getTextContent();
    const items = tc.items.filter((x) => x.str !== undefined), it = items[i];
    if (!it) return;
    const [a, b, c, dd, e, f] = it.transform;
    if (Math.abs(b) > 0.01 || Math.abs(c) > 0.01 || a < 0) { toast(t('retext_turned'), 'neutral'); return; }
    const sz = Math.hypot(c, dd) || Math.abs(dd) || 12, w = it.width || sz * it.str.length * 0.5;
    const family = tc.styles?.[it.fontName]?.fontFamily || 'sans-serif', bold = /bold|black|heavy|semibold/i.test(it.fontName + ' ' + family);
    const guess = /mono/i.test(family) ? 'Courier' : /serif/i.test(family) && !/sans/i.test(family) ? 'TimesRoman' : 'Helvetica';
    // the colours of the page and of the words, read on the page drawn
    const { bg, fg } = sample(n, span);
    const input = h('sav-input', { label: t('retext_new'), value: it.str, autofocus: true });
    const font = select(t('font'), FONTS, guess + (bold ? 'Bold' : ''), null);
    const size = h('sav-number-input', { label: t('size'), value: Math.round(sz * 10) / 10, min: 2, max: 300, step: 0.5, size: 'sm' });
    let cbg = bg, cfg = fg;
    dialog({ title: t('tool_retext'), width: '30rem', body: h('div.form',
      h('sav-alert', { variant: 'neutral', appearance: 'soft' }, h('sav-icon', { name: 'info', slot: 'icon' }), t('retext_honest')),
      h('div.retold', h('small.muted', t('retext_old')), h('b', it.str)), input,
      h('div.prow.wrap', font, size, h('div.cf', h('span.flabel', t('retext_bg')), colorPop(t('retext_bg'), cbg, (v) => { cbg = v || cbg; }, { list: [cbg, '#ffffff', '#fdf8ef', '#f4f4f4'] })), h('div.cf', h('span.flabel', t('colour')), colorPop(t('colour'), cfg, (v) => { cfg = v || cfg; }, { list: [cfg, '#1c1c1c', '#000000', '#1d4e89'] })))),
    actions: [{ label: t('cancel') }, { label: t('retext_apply'), primary: true, run: async () => {
      const text = String(input.value || '');
      const s2 = Math.max(2, Math.min(300, parseFloat(size.value) || sz));
      await commit(async (d) => {
        const pg = d.getPage(n - 1), fnt = await fontOf(d, font.value);
        pg.drawRectangle({ x: e - sz * 0.05, y: f - sz * 0.28, width: w + sz * 0.1, height: sz * 1.22, color: color(cbg) });
        if (text.trim()) pg.drawText(text, { x: e, y: f, size: s2, font: fnt, color: color(cfg) });
        return n;
      });
    } }] });
  }
  /** The colour around a piece of text (the most common one on its border) and the colour of its letters (the farthest from it). */
  function sample(n, span) {
    const out = { bg: '#ffffff', fg: '#1c1c1c' };
    try {
      const cv = V.pages[n].querySelector('canvas.pg-c');
      if (!cv) return out;
      const cr = cv.getBoundingClientRect(), r = span.getBoundingClientRect(), k = cv.width / cr.width;
      const x0 = Math.max(0, Math.floor((r.left - cr.left) * k) - 3), y0 = Math.max(0, Math.floor((r.top - cr.top) * k) - 3);
      const w = Math.min(cv.width - x0, Math.ceil(r.width * k) + 6), hh = Math.min(cv.height - y0, Math.ceil(r.height * k) + 6);
      if (w < 2 || hh < 2) return out;
      const data = cv.getContext('2d').getImageData(x0, y0, w, hh).data;
      const counts = new Map();
      const px = (x, y) => { const o = (y * w + x) * 4; return [data[o], data[o + 1], data[o + 2]]; };
      for (let x = 0; x < w; x++) for (const y of [0, 1, hh - 2, hh - 1]) { const [r1, g, b] = px(x, y), key = (r1 >> 3) + ',' + (g >> 3) + ',' + (b >> 3); counts.set(key, [(counts.get(key)?.[0] || 0) + 1, r1, g, b]); }
      for (let y = 0; y < hh; y++) for (const x of [0, 1, w - 2, w - 1]) { const [r1, g, b] = px(x, y), key = (r1 >> 3) + ',' + (g >> 3) + ',' + (b >> 3); counts.set(key, [(counts.get(key)?.[0] || 0) + 1, r1, g, b]); }
      const best = [...counts.values()].sort((p, q) => q[0] - p[0])[0];
      if (best) out.bg = rgbHex(best[1], best[2], best[3]);
      const [br, bgc, bb] = best ? best.slice(1) : [255, 255, 255];
      let far = -1;
      for (let y = 3; y < hh - 3; y++) for (let x = 3; x < w - 3; x++) { const [r1, g, b] = px(x, y), dist = Math.abs(r1 - br) + Math.abs(g - bgc) + Math.abs(b - bb); if (dist > far) { far = dist; out.fg = rgbHex(r1, g, b); } }
    } catch { /* the defaults */ }
    return out;
  }

  // ------------------------------------------------------------- signature and pictures: chosen, then placed
  function signDialog() {
    return new Promise((res) => {
      let out = null, col = st.sign || '#1d3f8f', drawn = false;
      const cv = h('canvas.signpad', { width: 900, height: 320 });
      const g = cv.getContext('2d');
      const clear = () => { g.clearRect(0, 0, cv.width, cv.height); drawn = false; };
      let last = null;
      const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * (cv.width / r.width), (e.clientY - r.top) * (cv.height / r.height)]; };
      cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); last = at(e); drawn = true; g.fillStyle = col; g.beginPath(); g.arc(last[0], last[1], 3, 0, 7); g.fill(); });
      cv.addEventListener('pointermove', (e) => { if (!last) return; const p = at(e); g.strokeStyle = col; g.lineWidth = 6; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); last = p; });
      const up = () => { last = null; };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      let saved = null;
      try { saved = localStorage.getItem('savpdfs-sign'); } catch { /* private mode */ }
      dialog({ title: t('tool_sign'), width: '36rem', body: h('div.form', h('p.muted', t('sign_t')), cv,
        h('div.prow.wrap', btn(t('clear'), { icon: 'eraser', size: 'sm', onclick: clear }), h('div.cf', h('span.flabel', t('colour')), colorPop(t('colour'), col, (v) => { col = v || col; }, { list: ['#1d3f8f', '#1c1c1c', '#0f5f8f', '#b3261e'] })),
          saved ? btn(t('sign_last'), { icon: 'signature', size: 'sm', onclick: (ev, b) => { out = { dataUrl: saved }; b.closest('sav-dialog')?.hide(); } }) : null)),
      actions: [{ label: t('cancel') }, { label: t('sign_use'), primary: true, run: () => {
        if (!drawn) return false;
        // only the part with ink
        const d = g.getImageData(0, 0, cv.width, cv.height).data;
        let x0 = cv.width, y0 = cv.height, x1 = 0, y1 = 0;
        for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        const c2 = h('canvas', { width: x1 - x0 + 12, height: y1 - y0 + 12 });
        c2.getContext('2d').drawImage(cv, x0 - 6, y0 - 6, c2.width, c2.height, 0, 0, c2.width, c2.height);
        const url = c2.toDataURL('image/png');
        st.sign = col; savePrefs();
        try { localStorage.setItem('savpdfs-sign', url); } catch { /* private mode */ }
        out = { dataUrl: url };
      } }], onclose: () => res(out) });
    });
  }
  const dataBytes = (url) => Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0));
  async function chooseSign() {
    const s = await signDialog();
    if (!s) { setTool(''); return; }
    const im = new Image();
    im.src = s.dataUrl;
    await im.decode().catch(() => {});
    E.place = { png: dataBytes(s.dataUrl), ratio: (im.naturalWidth || 3) / (im.naturalHeight || 1), w: 180 };
    toast(t('place_t'), 'neutral');
  }
  async function chooseImage() {
    const where = await whereFrom(t('tool_image'));
    if (!where) { setTool(''); return; }
    const [f] = where === 'drive' ? await window.SavOffice.pickDrive({ kind: 'image', title: t('tool_image') }) : await pickFiles('image/*', false);
    if (!f) { setTool(''); return; }
    let pic;
    if (/png/i.test(f.type)) { const b = new Uint8Array(await f.arrayBuffer()); const im = await createImageBitmap(f); pic = { png: b, ratio: im.width / im.height, w: 240 }; }
    else { const { toJpeg } = await import('./mini.js'); const j = await toJpeg(f); pic = { jpeg: j.jpeg, ratio: j.w / j.h, w: 240 }; }
    E.place = pic;
    toast(t('place_t'), 'neutral');
  }

  // ------------------------------------------------------------- the pointer on the pages
  function overlay(n) {
    const pg = V.pages[n];
    let ov = pg.querySelector('.edov');
    if (!ov) {
      const s = V.sizes[n] || V.sizes[1];
      ov = h('div.edov', { html: `<svg viewBox="0 0 ${s.w} ${s.h}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"></svg>` });
      pg.append(ov);
    }
    return ov.querySelector('svg');
  }
  const NS = 'http://www.w3.org/2000/svg';
  let drag = null;
  function down(e) {
    if (!E.tool || E.busy || e.button > 0) return;
    if (E.tool === 'retext') {
      const span = e.target.closest?.('.textLayer span:not(.markedContent)');
      const at = ctx.pageAt(e.clientX, e.clientY);
      if (span && at) { e.preventDefault(); retext(at.n, span); }
      return;
    }
    const at = ctx.pageAt(e.clientX, e.clientY);
    if (!at) return;
    e.preventDefault();
    box.setPointerCapture?.(e.pointerId);
    const ptx = (ev) => { const r = at.el.getBoundingClientRect(); return { x: Math.max(0, Math.min(r.width, ev.clientX - r.left)), y: Math.max(0, Math.min(r.height, ev.clientY - r.top)) }; };
    const p = ptx(e), svg = overlay(at.n), k = 1 / V.scale;
    drag = { n: at.n, a: p, b: p, ptx, svg };
    if (E.tool === 'draw') {
      const s = { pts: [[p.x * k, p.y * k]], color: st.ink, width: st.pen, opacity: 1 };
      drag.stroke = s;
      drag.el = document.createElementNS(NS, 'polyline');
      drag.el.setAttribute('class', 'stroke');
      Object.entries({ fill: 'none', stroke: s.color, 'stroke-width': s.width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }).forEach(([a, v]) => drag.el.setAttribute(a, v));
      svg.append(drag.el);
    } else if (E.tool !== 'text') {
      drag.el = document.createElementNS(NS, 'rect');
      drag.el.setAttribute('class', 'ghost ' + E.tool);
      svg.append(drag.el);
    }
  }
  function moveP(e) {
    if (!drag) return;
    const p = drag.ptx(e), k = 1 / V.scale;
    drag.b = p;
    if (drag.stroke) { drag.stroke.pts.push([p.x * k, p.y * k]); drag.el.setAttribute('points', drag.stroke.pts.map((q) => q.join(',')).join(' ')); return; }
    if (!drag.el) return;
    const a = drag.a, x = Math.min(a.x, p.x) * k, y = Math.min(a.y, p.y) * k;
    let w = Math.abs(p.x - a.x) * k, hh = Math.abs(p.y - a.y) * k;
    if ((E.tool === 'image' || E.tool === 'sign') && E.place) hh = w / E.place.ratio;
    Object.entries({ x, y, width: w, height: hh }).forEach(([q, v]) => drag.el.setAttribute(q, v));
  }
  async function up() {
    const d = drag;
    drag = null;
    if (!d) return;
    const { n, a, b } = d;
    if (d.stroke) {
      if (!E.strokes.has(n)) E.strokes.set(n, []);
      E.strokes.get(n).push(d.stroke);
      paintBar();
      return;
    }
    d.el?.remove();
    if (E.tool === 'text') return addText(n, b.x, b.y);
    if (E.tool === 'highlight' || E.tool === 'rect') return addRect(n, a, b, E.tool);
    if ((E.tool === 'image' || E.tool === 'sign') && E.place) {
      let x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x);
      if (w < 12) { w = E.place.w * V.scale; x = b.x - w / 2; y = b.y - w / E.place.ratio / 2; } // a tap: its own size, around the point
      const pic = E.place;
      await placeImage(n, x, y, w, w / pic.ratio, pic);
      if (E.tool === 'image') setTool('');
    }
  }
  box.addEventListener('pointerdown', down);
  box.addEventListener('pointermove', moveP);
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', () => { drag?.el?.remove(); drag = null; });

  // ------------------------------------------------------------- the bar of the tools
  const undoB = iconBtn('undo-2', t('undo'), () => undoRedo(true), { kbd: 'Mod+Z' });
  const redoB = iconBtn('redo-2', t('redo'), () => undoRedo(false), { kbd: 'Mod+Shift+Z' });
  const toolBtns = new Map();
  for (const [k, ic, l] of TOOLS) toolBtns.set(k, iconBtn(ic, t(l), () => setTool(k)));
  const applyB = btn(t('apply_drawing'), { icon: 'check', size: 'sm', variant: 'primary', appearance: 'soft', hidden: true, onclick: () => applyStrokes() });
  const styleBox = h('div.edstyle');
  const pagesMenu = drop(h('sav-button', { icon: 'layers', size: 'sm', appearance: 'ghost', variant: 'neutral', caret: true, label: t('pages') }, h('span.lbl', t('pages'))), () => [
    ['file-plus', t('add_blank'), addBlank], ['file-up', t('insert_pdf'), insertPdfAsk], ['images', t('insert_images'), insertImagesAsk], ['combine', t('merge_pdfs'), merge], '-',
    ['copy-plus', t('duplicate'), duplicate], ['rotate-ccw', t('rotate_left'), () => rotate(-90)], ['rotate-cw', t('rotate_right'), () => rotate(90)], ['scissors', t('extract'), extract], '-',
    ['trash', t('delete_pages'), remove, { danger: true }]], { label: t('pages') });
  const saveMenu = drop(h('sav-button', { icon: 'save', size: 'sm', variant: 'primary', appearance: 'solid', caret: true }, h('span.lbl', t('save'))), () => {
    const d = window.SavOffice?.driveItem?.(true);
    return [['download', t('save_download'), () => saveDownload()], d ? ['cloud-upload', d.label, () => saveDrive(d)] : null];
  }, { placement: 'bottom-end', label: t('save') });
  const doneB = btn(t('done'), { icon: 'check', size: 'sm', onclick: () => stop() });
  function paintBar() {
    undoB.button.disabled = !E.undo.length;
    redoB.button.disabled = !E.redo.length;
    for (const [k, b] of toolBtns) b.on(k === E.tool);
    applyB.hidden = !E.strokes.size;
    applyB.textContent = t('apply_drawing') + (E.strokes.size ? ` (${[...E.strokes.values()].reduce((a, l) => a + l.length, 0)})` : '');
    const sel = E.sel.size;
    selInfo.textContent = sel ? t('n_chosen', { n: sel }) : '';
    paintStyle();
  }
  function paintStyle() {
    const k = E.tool;
    const tip = (txt) => h('span.edtip', txt);
    if (k === 'text') put(styleBox, select(null, FONTS, st.font, (v) => { st.font = v; savePrefs(); }, { 'aria-label': t('font') }), select(null, [8, 10, 11, 12, 14, 16, 18, 24, 32, 48, 72].map((v) => [String(v), v + ' pt']), String(st.size), (v) => { st.size = +v; savePrefs(); }, { 'aria-label': t('size') }), colorPop(t('colour'), st.color, (v) => { st.color = v || st.color; savePrefs(); }), tip(t('tip_text')));
    else if (k === 'draw') put(styleBox, colorPop(t('colour'), st.ink, (v) => { st.ink = v || st.ink; savePrefs(); }), select(null, [1, 2, 3, 5, 8, 12].map((v) => [String(v), v + ' pt']), String(st.pen), (v) => { st.pen = +v; savePrefs(); }, { 'aria-label': t('thickness') }), tip(t('tip_draw')));
    else if (k === 'highlight') put(styleBox, colorPop(t('colour'), st.hl, (v) => { st.hl = v || st.hl; savePrefs(); }, { list: ['#ffd166', '#a6e3a1', '#89c2ff', '#ffa8c5', '#c9b2ff', '#ffb38a'] }), tip(t('tip_drag')));
    else if (k === 'rect') put(styleBox, colorPop(t('colour'), st.line, (v) => { st.line = v || st.line; savePrefs(); }), select(null, [1, 2, 3, 5, 8].map((v) => [String(v), v + ' pt']), String(st.stroke), (v) => { st.stroke = +v; savePrefs(); }, { 'aria-label': t('thickness') }), tip(t('tip_drag')));
    else if (k === 'image' || k === 'sign') put(styleBox, tip(t(E.place ? 'place_t' : 'tip_choose')), k === 'sign' ? btn(t('sign_again'), { size: 'sm', appearance: 'ghost', onclick: () => chooseSign() }) : null);
    else if (k === 'retext') put(styleBox, tip(t('tip_retext')));
    else put(styleBox, tip(t(mobile() ? 'tip_none_m' : 'tip_none')));
  }
  async function setTool(k) {
    if (E.strokes.size && k !== 'draw') await applyStrokes();
    E.tool = k;
    V.tool = k || null;
    E.place = null;
    viewer.classList.toggle('tooling', !!k && k !== 'retext');
    viewer.classList.toggle('retexting', k === 'retext');
    paintBar();
    if (k === 'sign') await chooseSign();
    else if (k === 'image') await chooseImage();
    paintStyle();
  }
  const selInfo = h('span.edsel');
  const sep = () => h('span.vsep');
  put(edbar, h('div.edrow', h('div.edgrp', undoB, redoB), sep(), pagesMenu, iconBtn('rotate-ccw', t('rotate_left'), () => rotate(-90), { class: 'edwide' }), iconBtn('rotate-cw', t('rotate_right'), () => rotate(90), { class: 'edwide' }), iconBtn('copy-plus', t('duplicate'), duplicate, { class: 'edwide' }), iconBtn('trash', t('delete_pages'), remove, { class: 'edwide' }), sep(),
    h('div.edgrp.edtools', [...toolBtns.values()]), applyB, h('span.spacer'), selInfo, saveMenu, doneB), h('div.edrow2', styleBox));
  edbar.hidden = false;

  // ------------------------------------------------------------- the pages on the side: choose, drag to move
  const panel = h('div.edpanel');
  const tabsEl = side.querySelector('.vtabs');
  function paintPanel() {
    const n = doc.getPageCount();
    for (const x of [...E.sel]) if (x > n) E.sel.delete(x);
    const sort = h('sav-sortable.edsort', { direction: 'vertical' });
    for (let i = 1; i <= n; i++) {
      const pic = h('span.th-pic', { style: `aspect-ratio:${(V.sizes[i] || V.sizes[1]).w} / ${(V.sizes[i] || V.sizes[1]).h}` });
      const cb = h('sav-checkbox', { checked: E.sel.has(i) || null, 'aria-label': t('choose_page', { n: i }), 'data-no-drag': '' });
      cb.addEventListener('click', (e) => e.stopPropagation());
      cb.addEventListener('change', () => { if (cb.checked) E.sel.add(i); else E.sel.delete(i); el.classList.toggle('picked', cb.checked); paintBar(); });
      const el = h('div.th.edth' + (i === V.page ? '.on' : '') + (E.sel.has(i) ? '.picked' : ''), { 'data-id': String(i), 'data-n': i, tabindex: 0 }, pic, h('span.th-n', String(i)), cb);
      el.addEventListener('click', (e) => {
        if (e.shiftKey && E.sel.size) { const last = Math.max(...E.sel); for (let k = Math.min(last, i); k <= Math.max(last, i); k++) E.sel.add(k); }
        else if (e.metaKey || e.ctrlKey) { if (E.sel.has(i)) E.sel.delete(i); else E.sel.add(i); }
        else ctx.goTo(i);
        paintPanel(); paintBar();
      });
      sort.append(el);
      pageCanvas(V.doc, i, 110).then((c) => pic.replaceChildren(c)).catch(() => {});
    }
    sort.addEventListener('sav-sort', (e) => { const { from, to } = e.detail; if (from !== to && from != null && to != null) move(from, to); });
    put(panel, h('div.edph', h('b', t('pages_count', { n })), btn(t(E.sel.size === n ? 'choose_none' : 'choose_all'), { size: 'sm', appearance: 'ghost', onclick: () => { if (E.sel.size === n) E.sel.clear(); else for (let i = 1; i <= n; i++) E.sel.add(i); paintPanel(); paintBar(); } })), h('p.muted.small', t('drag_pages')), sort);
  }
  if (tabsEl) tabsEl.hidden = true;
  side.append(panel);
  if (!mobile()) ctx.toggleSide(true);
  paintPanel();
  paintBar();
  ctx.showBar(true);
  requestAnimationFrame(() => ctx.layout());

  // ------------------------------------------------------------- saving
  async function saveDownload() {
    if (E.strokes.size) await applyStrokes();
    ctx.download(ctx.blob(), ctx.fileName());
    ctx.setDirty(false);
    await ctx.saved();
  }
  async function saveDrive(d) {
    if (E.strokes.size) await applyStrokes();
    await d.run();
    ctx.setDirty(false);
    await ctx.saved();
  }

  // ------------------------------------------------------------- keys of the edit mode
  function onKey(e) {
    if (document.querySelector('sav-dialog[open]')) return;
    const typing = e.composedPath().some((x) => /^(input|textarea|sav-input|sav-textarea|sav-number-input|sav-select)$/.test(x.localName || ''));
    if (typing) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopImmediatePropagation(); undoRedo(!e.shiftKey); }
    else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); e.stopImmediatePropagation(); undoRedo(false); }
    else if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); e.stopImmediatePropagation(); saveDownload(); }
  }
  addEventListener('keydown', onKey, true);

  function stop() {
    if (!V.editing) return;
    if (E.strokes.size) applyStrokes();
    V.editing = false;
    V.tool = null;
    viewer.classList.remove('editing', 'tooling', 'retexting');
    edbar.hidden = true;
    put(edbar);
    panel.remove();
    if (tabsEl) tabsEl.hidden = false;
    box.removeEventListener('pointerdown', down);
    box.removeEventListener('pointermove', moveP);
    box.removeEventListener('pointerup', up);
    box.querySelectorAll('.edov').forEach((x) => x.remove());
    removeEventListener('keydown', onKey, true);
    V.ed = null;
    requestAnimationFrame(() => ctx.layout());
    if (V.dirty) toast(t('edit_kept'), 'neutral');
  }
  /** Files dropped on the page while editing: PDFs are inserted after the page shown, pictures become pages. */
  async function takeFiles(list) {
    const pdfs = list.filter(isPdf), pics = list.filter((f) => /^image\//.test(f.type));
    if (pdfs.length) await insertPdfs(pdfs, false);
    if (pics.length) await insertImages(pics);
  }
  return { stop, takeFiles, key: () => false };

  function prefsOf() {
    let x = {};
    try { x = JSON.parse(localStorage.getItem('savpdfs-edit') || '{}') || {}; } catch { /* private mode */ }
    return { font: 'Helvetica', size: 14, color: '#1c1c1c', ink: '#1d4e89', pen: 3, hl: '#ffd166', line: '#b3261e', stroke: 2, sign: '#1d3f8f', ...x };
  }
  function savePrefs() { try { localStorage.setItem('savpdfs-edit', JSON.stringify(st)); } catch { /* private mode */ } }
}

/** From the device or from SavDrive? (only the device when SavDrive cannot be reached) */
function whereFrom(title) {
  if (!window.SavOffice?.pickDrive) return Promise.resolve('device');
  return new Promise((res) => {
    let v = null;
    dialog({ title, width: '24rem', body: h('p.muted', t('where_from')), actions: [{ label: t('cancel') }, { label: t('from_drive'), icon: 'hard-drive', run: () => { v = 'drive'; } }, { label: t('from_device'), primary: true, icon: 'smartphone', run: () => { v = 'device'; } }], onclose: () => res(v) });
  });
}

