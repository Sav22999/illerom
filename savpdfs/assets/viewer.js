/**
 * The viewer: a PDF on a page of its own (#/v/<id>), drawn by pdf.js.
 *
 * The pages are placeholders of the right size; only the ones in view (and their neighbours) are drawn, at the zoom of the
 * moment and the pixels of the screen, and the far ones are let go. Over each drawn page: the text of the page (the text
 * layer of pdf.js: select and copy it, find words in it) and its links (an address outside asks before it opens).
 * Scroll: down (top → bottom) or up (bottom → top), left to right or right to left; one page at a time or all of them.
 * Zoom: −/+, a pinch, Ctrl and the wheel (the trackpad's pinch too), fit the width or the page, or the automatic one.
 * The side: thumbnails, the outline of the document, the bookmarks. The dark filter (colours turned round) and the warm
 * night light, each on, off or by itself at the hours of the settings. The bar hides while reading and comes back with a
 * tap, the pointer near it or a key.
 * Where the reading got to and how the document is shown (scroll, zoom, one page) are kept in the account: it opens again
 * there, on every device. The edit mode (edit.js) works on the same screen.
 */
import { btn, confirm, copyText, dialog, drop, dropBtn, empty, errText, fail, h, icon, iconBtn, mobile, primary, put, toast, unToast } from './ui.js';
import { t } from './i18n.js';
import { S, api, setCounts } from './store.js';
import { appsButton, commands, go, prefs, setPrefs, userMenu } from './account.js';
import { bytesOf, download, openFile, pdfName, pickFiles, savpdfName, toSavpdf } from './files.js';
import { CSS_UNITS, openDoc, pageCanvas, pdfjs, thumbOf } from './engine.js';
import { keep } from './offline.js';

const ZOOMS = [10, 25, 33, 50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200, 250, 300, 400, 500];
const GAP = 12;                // between the pages (CSS pixels)
const MAX_PIXELS = 16e6;       // of one canvas (Safari on phones draws nothing beyond about 16.7 million)
const KEEP_DRAWN = 12;         // pages drawn at most at once: the farthest ones are let go

/** Is the time now (HH:MM) between from and to? (a range that goes past midnight too: 21:00 → 07:00) */
export function inHours(from, to, d = new Date()) {
  const m = (s) => { const x = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return x ? +x[1] * 60 + +x[2] : null; };
  const a = m(from), b = m(to), n = d.getHours() * 60 + d.getMinutes();
  if (a === null || b === null || a === b) return false;
  return a < b ? n >= a && n < b : n >= a || n < b;
}
/** The dark filter and the night light now: on, off, or by themselves at their hours. */
export function nightNow(p = prefs()) {
  const on = (mode, from, to) => mode === 'on' || (mode === 'auto' && inHours(from, to));
  return { dark: on(p.dark || 'off', p.darkFrom || '21:00', p.darkTo || '07:00'), warm: on(p.warm || 'off', p.warmFrom || '21:00', p.warmTo || '07:00'), level: Math.max(10, Math.min(70, p.warmLevel || 30)) };
}

/** The password of a PDF: asked in a window; null when it is closed. */
function askPassword(name, wrong) {
  return new Promise((res) => {
    let out = null;
    const pw = h('sav-input', { label: t('password'), type: 'password', 'password-toggle': true, autocomplete: 'off', autofocus: true });
    dialog({ title: t('pdf_locked'), width: '26rem', body: h('div.form', h('p.muted', t('pdf_locked_t', { name })), wrong ? h('sav-alert', { variant: 'danger' }, t('pdf_wrong_pw')) : null, pw),
      actions: [{ label: t('cancel') }, { label: t('open'), primary: true, icon: 'lock', run: () => { if (!pw.value) return false; out = pw.value; } }], onclose: () => res(out) });
  });
}

/** The page of a PDF that is not kept on this device and not in SavDrive: it is asked for again. */
function missingScreen(root, f) {
  const pick = async () => {
    const [x] = await pickFiles();
    if (x) await openFile(x);
  };
  put(root, h('div.home.setp', h('header.htop', h('a.brand', { href: '#/' }, h('img', { src: 'icons/favicon.svg', width: 38, height: 38, alt: '' }), h('span', 'Sav', h('b', 'Pdfs'))), h('div.spacer'), userMenu()),
    h('main.wait', empty('smartphone', t('not_here_title', { name: f.name }), t('not_here_long'), h('div.prow.wrap.center', primary(t('choose_again'), { icon: 'file-up', onclick: pick }), window.SavOffice?.pickDrive ? btn(t('open_drive'), { icon: 'hard-drive', onclick: async () => { const [x] = await window.SavOffice.pickDrive({ ext: ['pdf'], title: t('open_drive') }); if (x) await openFile(x, { from: 'drive' }); } }) : null, btn(t('home'), { href: '#/', appearance: 'ghost' }))))));
  document.title = f.name + ' – SavPdfs';
}

export async function viewerScreen(root, id) {
  const want = +((location.hash.split('?')[1] || '').match(/(?:^|&)p=(\d+)/) || [])[1] || 0;
  put(root, h('div.wait', h('sav-spinner')));
  // ------------------------------------------------------------- the file and its bytes
  let file = null, bookmarks = [], bytes = null, name = 'document.pdf';
  if (S.open && String(S.open.id) === String(id)) ({ file, bookmarks, bytes, name } = S.open);
  else if (id === 'local') { go('#/'); return null; }
  else {
    const r = await api('pdf.get', null, { id });
    file = r.file; bookmarks = r.bookmarks; name = file.name;
    bytes = await bytesOf(file);
    if (!bytes) { missingScreen(root, file); return null; }
    S.open = { id: file.id, bytes, name, key: file.key, file, bookmarks, driveId: file.driveId };
  }
  bookmarks ||= [];
  let opened;
  try { opened = await openDoc(bytes, { ask: (wrong) => askPassword(name, wrong) }); } catch (e) {
    if (e.code === 'cancelled') { go('#/'); return null; }
    put(root, h('div.wait', empty('file-text', errText(e), name, h('div.prow', primary(t('home'), { href: '#/' })))));
    return null;
  }
  const L = await pdfjs();
  const p0 = prefs(), fv = file?.view || {};
  // ------------------------------------------------------------- the state of the screen
  const V = {
    id: file?.id ?? 'local', file, name, bytes, doc: opened.doc, password: opened.password, n: opened.doc.numPages,
    sizes: [], pages: [], drawn: new Map(), text: new Map(), layers: new Map(), links: new Set(),
    dir: fv.dir || p0.defDir || 'ttb', single: fv.single ?? !!p0.defSingle, zoom: fv.zoom ?? (p0.defZoom || 'auto'), scale: 1,
    page: 1, dirty: false, editing: false, bookmarks, alive: true,
  };
  const locked = !!V.password;
  document.title = name + ' – SavPdfs';

  // ------------------------------------------------------------- the frame
  const viewer = h('div.viewer', { 'data-bar': p0.barPos || 'top' });
  const scroller = h('div.vscroll', { tabindex: -1 });
  const box = h('div.vpages');
  scroller.append(box);
  const side = h('aside.vside', { hidden: true, 'aria-label': t('side') });
  const warm = h('div.vwarm', { 'aria-hidden': 'true' });
  const pageIn = h('sav-input.vpin', { size: 'sm', value: '1', inputmode: 'numeric', 'aria-label': t('page'), autocomplete: 'off' });
  const pageOf = h('span.vpof', '/ ' + V.n);
  const pageBtn = h('button.vpbtn', { type: 'button', title: t('go_page') }, '1 / ' + V.n);
  const zoomLbl = h('span.vzl', '100%');
  const zoomBtn = drop(h('sav-button', { appearance: 'ghost', variant: 'neutral', size: 'sm', caret: true, label: t('zoom'), class: 'vzb' }, zoomLbl), () => [
    [V.zoom === 'auto' ? 'check' : null, t('z_auto'), () => zoomTo('auto')], [V.zoom === 'width' ? 'check' : null, t('z_width'), () => zoomTo('width'), { kbd: 'Mod+0' }], [V.zoom === 'page' ? 'check' : null, t('z_page'), () => zoomTo('page')], '-',
    ...[50, 75, 100, 125, 150, 200, 300, 400].map((z) => [V.zoom === z ? 'check' : null, z + '%', () => zoomTo(z)]), ['sliders-horizontal', t('z_other'), () => zoomDialog()]], { placement: 'bottom', label: t('zoom') });
  const bmBtn = iconBtn('bookmark', t('bookmark_page'), () => toggleBookmark(), { kbd: 'Mod+D' });
  const findBtn = iconBtn('search', t('find'), () => openFind(), { kbd: 'Mod+F' });
  const sideBtn = iconBtn('panel-left', t('side'), () => toggleSide(), {});
  const editBtn = btn(h('span.lbl', t('edit')), { icon: 'square-pen', size: 'sm', appearance: 'outline', label: t('edit'), class: 'vedb', onclick: () => startEdit() });
  const moreBtn = dropBtn('ellipsis-vertical', t('more'), () => moreItems(), { caret: false, placement: 'bottom-end' });
  const title = h('div.vtitle', { title: name }, h('b', name), V.dirty ? h('small', t('unsaved')) : null);
  const bar = h('header.vbar',
    h('div.vgrp', iconBtn('arrow-left', t('back'), () => go('#/')), h('a.vbrand', { href: '#/', title: 'SavPdfs' }, h('img', { src: 'icons/favicon.svg', width: 26, height: 26, alt: 'SavPdfs' })), title),
    h('div.vgrp.vmid', sideBtn, iconBtn('chevron-up', t('prev_page'), () => step(-1), { class: 'vprev' }), h('div.vpage', pageIn, pageOf), pageBtn, iconBtn('chevron-down', t('next_page'), () => step(1), { class: 'vnext' }), h('span.vsep'),
      iconBtn('zoom-out', t('zoom_out'), () => zoomStep(-1), { kbd: '-', class: 'vzo' }), zoomBtn, iconBtn('zoom-in', t('zoom_in'), () => zoomStep(1), { kbd: '+', class: 'vzi' })),
    h('div.vgrp.vend', findBtn, bmBtn, editBtn, moreBtn, h('div.vacct', S.user ? userMenu() : appsButton())));
  // the bar of the search: words, n / total, previous and next, case and whole words
  const fq = h('sav-input.vfq', { type: 'search', size: 'sm', placeholder: t('find_ph'), clearable: true, 'aria-label': t('find') }, icon('search', { slot: 'prefix' }));
  const fcount = h('span.vfc');
  const fcase = h('sav-button', { size: 'sm', appearance: 'ghost', variant: 'neutral', title: t('match_case'), 'aria-pressed': 'false', class: 'vft' }, 'Aa');
  const fword = h('sav-button', { size: 'sm', appearance: 'ghost', variant: 'neutral', title: t('whole_words'), 'aria-pressed': 'false', class: 'vft' }, h('span.ww', 'ab'));
  const find = h('div.vfind', { hidden: true }, fq, fcount, iconBtn('chevron-up', t('find_prev'), () => findStep(-1), { kbd: 'Shift+Enter' }), iconBtn('chevron-down', t('find_next'), () => findStep(1), { kbd: 'Enter' }), fcase, fword, iconBtn('x', t('close'), () => closeFind(), { kbd: 'Esc' }));
  const edbar = h('div.vedit', { hidden: true });
  const top = h('div.vtop', bar, find, edbar);
  const body = h('div.vbody', side, scroller);
  put(viewer, top, body, warm);
  put(root, viewer);
  viewer.classList.toggle('locked', locked);

  // ------------------------------------------------------------- sizes, zoom, layout
  const horiz = () => V.dir === 'ltr' || V.dir === 'rtl';
  const topSpace = () => (viewer.dataset.bar === 'top' ? top.offsetHeight : 0);
  const bottomSpace = () => (viewer.dataset.bar === 'bottom' ? top.offsetHeight : 0);
  const size = (n) => V.sizes[n] || V.sizes[1] || { w: 612, h: 792 };
  /** CSS pixels per point for a zoom: auto | width | page | a percentage. */
  function scaleFor(z, n = V.page) {
    const s = size(n), aw = Math.max(80, scroller.clientWidth - 2 * GAP), ah = Math.max(80, scroller.clientHeight - topSpace() - bottomSpace() - 2 * GAP);
    if (typeof z === 'number') return (Math.max(10, Math.min(500, z)) / 100) * CSS_UNITS;
    const fw = aw / s.w, fp = Math.min(aw / s.w, ah / s.h);
    if (z === 'width') return fw;
    if (z === 'page') return fp;
    return horiz() || V.single ? fp : Math.min(fw, 1.25 * CSS_UNITS); // auto
  }
  const pct = () => Math.round((V.scale / CSS_UNITS) * 100);
  function layout() {
    viewer.style.setProperty('--top', top.offsetHeight + 'px');
    box.style.setProperty('--gap', GAP + 'px');
    box.style.paddingTop = topSpace() + GAP + 'px';
    box.style.paddingBottom = bottomSpace() + GAP + 'px';
    for (let i = 1; i <= V.n; i++) {
      const d = V.pages[i], s = size(i);
      d.style.width = Math.round(s.w * V.scale) + 'px';
      d.style.height = Math.round(s.h * V.scale) + 'px';
      d.style.setProperty('--scale-factor', V.scale);
    }
    zoomLbl.textContent = pct() + '%';
  }
  function paintDir() {
    viewer.dataset.dir = V.dir;
    viewer.classList.toggle('single', V.single);
    const rev = V.dir === 'btt' || V.dir === 'rtl';
    for (let i = 1; i <= V.n; i++) V.pages[i].style.order = rev ? String(V.n - i) : '';
    bar.querySelector('sav-button.vprev')?.setAttribute('icon', horiz() ? 'chevron-left' : 'chevron-up');
    bar.querySelector('sav-button.vnext')?.setAttribute('icon', horiz() ? 'chevron-right' : 'chevron-down');
  }
  function buildPages() {
    V.pages = [null];
    const list = [];
    for (let i = 1; i <= V.n; i++) { const d = h('div.pg', { 'data-n': i }, h('span.pg-n', String(i))); V.pages.push(d); list.push(d); }
    put(box, list);
    V.drawn.clear(); V.layers.clear(); V.links.clear();
    paintDir();
  }

  // ------------------------------------------------------------- drawing the pages
  let pumping = false, again = false, zoomTimer = 0;
  /** The pages in view now, the most visible first. */
  function inView() {
    const r = scroller.getBoundingClientRect(), y0 = r.top + topSpace(), y1 = r.bottom - bottomSpace(), out = [];
    for (let i = 1; i <= V.n; i++) {
      if (V.single && i !== V.page) continue;
      const b = V.pages[i].getBoundingClientRect();
      const w = Math.min(b.right, r.right) - Math.max(b.left, r.left), hh = Math.min(b.bottom, y1) - Math.max(b.top, y0);
      if (w > 0 && hh > 0) out.push([i, w * hh]);
    }
    return out.sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  }
  function wanted() {
    const v = inView(), set = new Set(v);
    for (const n of v) { if (n > 1) set.add(n - 1); if (n < V.n) set.add(n + 1); }
    if (!v.length) set.add(V.page);
    return [...v, ...[...set].filter((n) => !v.includes(n))];
  }
  async function draw(n) {
    if (!V.alive) return;
    const d = V.pages[n], st = V.drawn.get(n);
    if (st && st.scale === V.scale) return;
    st?.task?.cancel?.();
    const page = await V.doc.getPage(n);
    if (!V.alive) return;
    const v1 = page.getViewport({ scale: 1 });
    if (!V.sizes[n] || Math.abs(V.sizes[n].w - v1.width) > .5 || Math.abs(V.sizes[n].h - v1.height) > .5) { V.sizes[n] = { w: v1.width, h: v1.height }; d.style.width = Math.round(v1.width * V.scale) + 'px'; d.style.height = Math.round(v1.height * V.scale) + 'px'; }
    let k = V.scale * Math.min(2.5, window.devicePixelRatio || 1);
    if (v1.width * k * v1.height * k > MAX_PIXELS) k = Math.sqrt(MAX_PIXELS / (v1.width * v1.height));
    const vp = page.getViewport({ scale: k });
    const c = h('canvas.pg-c');
    c.width = Math.max(1, Math.floor(vp.width));
    c.height = Math.max(1, Math.floor(vp.height));
    const task = page.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: vp, annotationMode: L.AnnotationMode.ENABLE });
    const scale = V.scale;
    V.drawn.set(n, { scale, task });
    try { await task.promise; } catch (e) { if (e?.name === 'RenderingCancelledException') return; V.drawn.delete(n); throw e; }
    if (V.drawn.get(n)?.task !== task) return;
    V.drawn.set(n, { scale, done: true });
    const old = d.querySelector('canvas.pg-c');
    if (old) old.replaceWith(c); else d.prepend(c);
    d.classList.add('drawn');
    if (!V.layers.has(n)) textLayer(n, page).catch(() => {});
    if (!V.links.has(n)) linkLayer(n, page).catch(() => {});
  }
  /** Lets go the drawn pages farthest from the ones wanted. */
  function letGo(keepSet) {
    if (V.drawn.size <= KEEP_DRAWN) return;
    const far = [...V.drawn.keys()].filter((n) => !keepSet.has(n)).sort((a, b) => Math.abs(b - V.page) - Math.abs(a - V.page));
    for (const n of far.slice(0, V.drawn.size - KEEP_DRAWN)) {
      V.drawn.get(n)?.task?.cancel?.();
      V.drawn.delete(n);
      const d = V.pages[n];
      d.querySelector('canvas.pg-c')?.remove();
      d.classList.remove('drawn');
      if (Math.abs(n - V.page) > 20) { V.layers.get(n)?.cancel?.(); V.layers.delete(n); d.querySelector('.textLayer')?.remove(); }
    }
  }
  async function pump() {
    if (pumping) { again = true; return; }
    pumping = true;
    try {
      do {
        again = false;
        const list = wanted();
        for (const n of list) { if (again || !V.alive) break; await draw(n).catch((e) => console.warn(e)); }
        letGo(new Set(list));
      } while (again && V.alive);
    } finally { pumping = false; }
  }

  // ------------------------------------------------------------- the text of a page, its links
  async function textLayer(n, page) {
    const d = V.pages[n];
    d.querySelector('.textLayer')?.remove();
    const div = h('div.textLayer');
    d.append(div);
    const layer = new L.TextLayer({ textContentSource: page.streamTextContent(), container: div, viewport: page.getViewport({ scale: V.scale }) });
    V.layers.set(n, layer);
    await layer.render();
    div.append(h('div.endOfContent'));
    div.addEventListener('mousedown', () => div.classList.add('selecting'));
    addEventListener('mouseup', () => div.classList.remove('selecting'), { once: true });
    paintHits(n);
  }
  async function linkLayer(n, page) {
    V.links.add(n);
    const annots = await page.getAnnotations({ intent: 'display' });
    const vp = page.getViewport({ scale: 1 });
    const links = annots.filter((a) => a.subtype === 'Link' && (a.url || a.unsafeUrl || a.dest || a.action));
    if (!links.length) return;
    const div = h('div.linkLayer');
    for (const a of links) {
      const [x1, y1, x2, y2] = vp.convertToViewportRectangle(a.rect);
      const l = Math.min(x1, x2) / vp.width * 100, tp = Math.min(y1, y2) / vp.height * 100, w = Math.abs(x2 - x1) / vp.width * 100, hh = Math.abs(y2 - y1) / vp.height * 100;
      const url = a.url || a.unsafeUrl || '';
      const el = h('a.lnk', { href: url || '#', title: url || t('link_inside'), style: `left:${l}%;top:${tp}%;width:${w}%;height:${hh}%`, rel: 'noopener noreferrer' });
      el.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); follow(a); });
      div.append(el);
    }
    V.pages[n].append(div);
  }
  async function follow(a) {
    const url = a.url || a.unsafeUrl;
    if (url) {
      if (/^(javascript|data|file|vbscript):/i.test(url)) return;
      if (await confirm(t('link_q'), h('span', t('link_t'), h('code.lurl', url)), t('link_open'), false)) window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    if (a.dest) return goDest(a.dest);
    if (a.action === 'NextPage') step(1); else if (a.action === 'PrevPage') step(-1); else if (a.action === 'FirstPage') goTo(1); else if (a.action === 'LastPage') goTo(V.n);
  }
  /** A place inside the document (a link, a line of the outline): its page, and how far down when it says so. */
  async function goDest(dest) {
    try {
      const d = typeof dest === 'string' ? await V.doc.getDestination(dest) : dest;
      if (!Array.isArray(d)) return;
      const ref = d[0], idx = typeof ref === 'object' && ref ? await V.doc.getPageIndex(ref) : Number.isInteger(ref) ? ref : 0;
      const n = idx + 1;
      let y = 0;
      if (d[1]?.name === 'XYZ' && typeof d[3] === 'number') { const page = await V.doc.getPage(n); const vp = page.getViewport({ scale: V.scale }); y = Math.max(0, vp.convertToViewportPoint(d[2] || 0, d[3])[1]); }
      else if ((d[1]?.name === 'FitH' || d[1]?.name === 'FitBH') && typeof d[2] === 'number') { const page = await V.doc.getPage(n); const vp = page.getViewport({ scale: V.scale }); y = Math.max(0, vp.convertToViewportPoint(0, d[2])[1]); }
      goTo(n, { y });
    } catch (e) { console.warn(e); }
  }

  // ------------------------------------------------------------- moving between pages
  let saveTimer = 0;
  function setPage(n) {
    if (n === V.page && pageBtn.textContent === `${n} / ${V.n}`) return;
    V.page = n;
    pageIn.value = String(n);
    pageBtn.textContent = `${n} / ${V.n}`;
    pageOf.textContent = '/ ' + V.n;
    paintBookmark();
    side.querySelectorAll('.th.on').forEach((x) => x.classList.remove('on'));
    const th = side.querySelector(`.th[data-n="${n}"]`);
    if (th) { th.classList.add('on'); if (!side.hidden) th.scrollIntoView({ block: 'nearest' }); }
    clearTimeout(saveTimer);
    if (V.file && !V.editing) saveTimer = setTimeout(() => api('pdf.update', { id: V.file.id, page: n }).catch(() => {}), 1200);
  }
  function goTo(n, o = {}) {
    n = Math.max(1, Math.min(V.n, Math.round(n) || 1));
    if (V.single) {
      V.page = 0;
      setPage(n);
      for (let i = 1; i <= V.n; i++) V.pages[i].classList.toggle('cur', i === n);
      scroller.scrollTo({ top: o.y ? Math.max(0, V.pages[n].offsetTop - topSpace() - GAP + o.y) : 0, left: 0 });
    } else {
      const d = V.pages[n];
      if (horiz()) scroller.scrollTo({ left: d.offsetLeft - GAP, top: o.y ? d.offsetTop - topSpace() - GAP + o.y : scroller.scrollTop, behavior: o.smooth ? 'smooth' : 'instant' });
      else scroller.scrollTo({ top: d.offsetTop - topSpace() - GAP / 2 + (o.y || 0), behavior: o.smooth ? 'smooth' : 'instant' });
      setPage(n);
    }
    pump();
  }
  const step = (k) => goTo(V.page + k);
  let scrollRaf = 0;
  scroller.addEventListener('scroll', () => {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      if (!V.single) { const v = inView(); if (v.length) setPage(v[0]); }
      pump();
      readingScroll();
    });
  }, { passive: true });

  // ------------------------------------------------------------- zoom
  function zoomTo(z, ax, ay) {
    const nsc = scaleFor(z);
    const r = scroller.getBoundingClientRect();
    if (ax == null) { ax = r.left + r.width / 2; ay = r.top + topSpace() + (r.height - topSpace()) / 2; }
    const pg = pageAt(ax, ay)?.el || V.pages[V.page], pr = pg.getBoundingClientRect();
    const fx = (ax - pr.left) / (pr.width || 1), fy = (ay - pr.top) / (pr.height || 1);
    V.zoom = z;
    V.scale = nsc;
    layout();
    const nr = pg.getBoundingClientRect();
    scroller.scrollLeft += nr.left + fx * nr.width - ax;
    scroller.scrollTop += nr.top + fy * nr.height - ay;
    clearTimeout(zoomTimer);
    zoomTimer = setTimeout(() => { pump(); saveView(); }, 160);
  }
  function zoomStep(k) {
    const z = pct();
    const next = k > 0 ? ZOOMS.find((x) => x > z + 1) : [...ZOOMS].reverse().find((x) => x < z - 1);
    if (next) zoomTo(next);
  }
  function zoomDialog() {
    const n = h('sav-number-input', { label: t('zoom') + ' (%)', value: pct(), min: 10, max: 500, step: 5, size: 'sm', autofocus: true });
    dialog({ title: t('zoom'), width: '22rem', body: n, actions: [{ label: t('cancel') }, { label: t('ok'), primary: true, run: () => { const v = parseFloat(n.value); if (!Number.isFinite(v)) return false; zoomTo(Math.max(10, Math.min(500, Math.round(v)))); } }] });
  }
  /** The page under a point of the screen, and where on it (CSS pixels from its top left corner). */
  function pageAt(x, y) {
    for (let i = 1; i <= V.n; i++) {
      if (V.single && i !== V.page) continue;
      const b = V.pages[i].getBoundingClientRect();
      if (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) return { n: i, el: V.pages[i], x: x - b.left, y: y - b.top, w: b.width, h: b.height };
    }
    return null;
  }
  // Ctrl and the wheel (and the pinch of a trackpad, which the browser sends as one): zoom where the pointer is
  let wheelZ = null, wheelRaf = 0;
  scroller.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const f = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0025));
    wheelZ = { f: (wheelZ?.f || 1) * f, x: e.clientX, y: e.clientY };
    if (wheelRaf) return;
    wheelRaf = requestAnimationFrame(() => { wheelRaf = 0; const w = wheelZ; wheelZ = null; zoomTo(Math.max(10, Math.min(500, Math.round(pct() * w.f))), w.x, w.y); });
  }, { passive: false });
  // two fingers: the pages follow the pinch at once (a transform), the real zoom comes when the fingers leave
  let pinch = null;
  const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  scroller.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 2 || V.tool) return;
    const [a, b] = e.touches, br = box.getBoundingClientRect();
    pinch = { d0: dist(a, b), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, r: 1 };
    box.style.transformOrigin = `${pinch.x - br.left}px ${pinch.y - br.top}px`;
  }, { passive: true });
  scroller.addEventListener('touchmove', (e) => {
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault();
    const [a, b] = e.touches;
    pinch.r = Math.max(10 / pct(), Math.min(500 / pct(), dist(a, b) / pinch.d0));
    box.style.transform = `scale(${pinch.r})`;
  }, { passive: false });
  const pinchEnd = () => {
    if (!pinch) return;
    const p = pinch;
    pinch = null;
    box.style.transform = '';
    if (Math.abs(p.r - 1) > 0.02) zoomTo(Math.max(10, Math.min(500, Math.round(pct() * p.r))), p.x, p.y);
  };
  scroller.addEventListener('touchend', (e) => { if (e.touches.length < 2) pinchEnd(); });
  scroller.addEventListener('touchcancel', pinchEnd);
  // one page at a time: a swipe turns it
  let swipe = null;
  scroller.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && V.single && !V.tool) swipe = { x: e.clientX, y: e.clientY, at: Date.now() }; });
  scroller.addEventListener('pointerup', (e) => {
    const s = swipe;
    swipe = null;
    if (!s || pinch || Date.now() - s.at > 700) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (horiz() || V.dir === 'ttb' || V.dir === 'btt') {
      if (Math.abs(dx) > 60 && Math.abs(dy) < 50 && scroller.scrollWidth <= scroller.clientWidth + 2) step((dx < 0 ? 1 : -1) * (V.dir === 'rtl' ? -1 : 1));
    }
  });

  // ------------------------------------------------------------- the view: scroll, one page, kept for the document
  function saveView() {
    if (!V.file) return;
    const view = { dir: V.dir, zoom: V.zoom, single: V.single };
    V.file.view = view;
    api('pdf.update', { id: V.file.id, view }).catch(() => {});
  }
  function setDir(d) { V.dir = d; paintDir(); V.scale = scaleFor(V.zoom); layout(); goTo(V.page); saveView(); }
  function setSingle(v) { V.single = v; paintDir(); V.scale = scaleFor(V.zoom); layout(); goTo(V.page); saveView(); }

  // ------------------------------------------------------------- the side: thumbnails, outline, bookmarks
  let thumbsIO = null;
  const thumbsPane = h('div.thumbs');
  const outlinePane = h('div.outline');
  const bmPane = h('div.bms');
  function buildThumbs() {
    thumbsIO?.disconnect();
    thumbsIO = new IntersectionObserver((list) => {
      for (const x of list) if (x.isIntersecting && !x.target.dataset.done) {
        x.target.dataset.done = '1';
        const n = +x.target.dataset.n;
        pageCanvas(V.doc, n, 120).then((c) => { x.target.querySelector('.th-pic').replaceChildren(c); }).catch(() => { delete x.target.dataset.done; });
      }
    }, { root: thumbsPane, rootMargin: '300px 0px' });
    const list = [];
    for (let i = 1; i <= V.n; i++) {
      const s = size(i);
      const b = h('button.th' + (i === V.page ? '.on' : ''), { type: 'button', 'data-n': i, title: t('page_n', { n: i }) }, h('span.th-pic', { style: `aspect-ratio:${s.w} / ${s.h}` }), h('span.th-n', String(i)));
      b.addEventListener('click', () => { goTo(i); if (mobile()) toggleSide(false); });
      list.push(b);
      thumbsIO.observe(b);
    }
    put(thumbsPane, list);
  }
  async function buildOutline() {
    let items = null;
    try { items = await V.doc.getOutline(); } catch { /* none */ }
    if (!items?.length) { put(outlinePane, empty('list-tree', t('no_outline'), t('no_outline_t'))); return; }
    const dests = [];
    const tree = h('sav-tree', { label: t('outline') });
    const add = (parent, list, depth) => {
      for (const it of list) {
        const v = String(dests.length);
        dests.push(it);
        const node = h('sav-tree-item', { label: it.title || '—', value: v, expanded: depth < 1 && it.items?.length && list.length < 12 ? true : null });
        parent.append(node);
        if (it.items?.length) add(node, it.items, depth + 1);
      }
    };
    add(tree, items, 0);
    tree.addEventListener('sav-select', (e) => {
      const it = dests[+e.detail.value];
      if (!it) return;
      if (it.dest) goDest(it.dest); else if (it.url) follow({ url: it.url });
      if (mobile()) toggleSide(false);
    });
    put(outlinePane, tree);
  }
  function buildBookmarks() {
    const addB = btn(t(isMarked() ? 'bookmark_remove' : 'bookmark_add'), { icon: isMarked() ? 'bookmark-minus' : 'bookmark-plus', size: 'sm', block: true, onclick: () => toggleBookmark() });
    if (!V.file) { put(bmPane, empty('bookmark', t('no_bookmarks'), t('bm_need_account'))); return; }
    if (!V.bookmarks.length) { put(bmPane, addB, empty('bookmark', t('no_bookmarks_here'), t('no_bookmarks_here_t'))); return; }
    put(bmPane, addB, h('div.bmi-list', V.bookmarks.map((b) => {
      const pic = h('span.bmi-pic');
      pageCanvas(V.doc, Math.min(V.n, b.page), 56).then((c) => pic.replaceChildren(c)).catch(() => {});
      const row = h('div.bmi', h('button.bmi-go', { type: 'button', onclick: () => { goTo(b.page); if (mobile()) toggleSide(false); } }, pic, h('span.bmi-t', h('b', t('page_n', { n: b.page })), b.label ? h('small', b.label) : null)),
        dropBtn('ellipsis-vertical', t('more'), [['pencil', t('rename'), () => renameBookmark(b)], ['trash', t('delete'), () => deleteBookmark(b), { danger: true }]], { caret: false, placement: 'bottom-end' }));
      return row;
    })));
  }
  const tabs = h('sav-tabs.vtabs', { appearance: 'segmented', active: 'thumbs' },
    h('sav-tab', { name: 'thumbs', label: t('thumbs') }, thumbsPane),
    h('sav-tab', { name: 'outline', label: t('outline') }, outlinePane),
    h('sav-tab', { name: 'bookmarks', label: t('bookmarks') }, bmPane));
  const sideHead = h('div.vside-h', h('b', t('side')), iconBtn('x', t('close'), () => toggleSide(false)));
  put(side, sideHead, tabs);
  let sideBuilt = false;
  function toggleSide(v = side.hidden) {
    side.hidden = !v;
    sideBtn.on(v);
    viewer.classList.toggle('sideopen', v);
    if (v && !sideBuilt) { sideBuilt = true; buildThumbs(); buildOutline(); buildBookmarks(); }
    if (v) side.querySelector(`.th[data-n="${V.page}"]`)?.scrollIntoView({ block: 'center' });
    if (!mobile()) { setPrefs({ side: v }).catch(() => {}); requestAnimationFrame(() => { if (typeof V.zoom === 'string') { V.scale = scaleFor(V.zoom); layout(); goTo(V.page); } pump(); }); }
  }
  side.addEventListener('click', (e) => { if (e.target === side && mobile()) toggleSide(false); });

  // ------------------------------------------------------------- bookmarks
  const isMarked = (n = V.page) => V.bookmarks.some((b) => b.page === n);
  function paintBookmark() { bmBtn.on(isMarked()); bmBtn.button.setAttribute('icon', isMarked() ? 'bookmark-check' : 'bookmark'); }
  async function toggleBookmark() {
    if (!V.file) { toast(t('bm_need_account'), 'neutral'); return; }
    const r = isMarked() ? await api('pdf.bm.delete', { file: V.file.id, page: V.page }) : await api('pdf.bm.add', { file: V.file.id, page: V.page });
    toast(t(isMarked() ? 'bm_removed' : 'bm_added', { n: V.page }), 'success');
    V.bookmarks = r.bookmarks;
    setCounts(r);
    paintBookmark();
    if (sideBuilt) buildBookmarks();
  }
  function renameBookmark(b) {
    const i = h('sav-input', { label: t('bm_label'), value: b.label || '', maxlength: 200, autofocus: true });
    dialog({ title: t('rename'), width: '24rem', body: i, actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => { const r = await api('pdf.bm.rename', { id: b.id, label: i.value }); V.bookmarks = r.bookmarks; buildBookmarks(); } }] });
  }
  async function deleteBookmark(b) { const r = await api('pdf.bm.delete', { id: b.id }); V.bookmarks = r.bookmarks; setCounts(r); paintBookmark(); buildBookmarks(); }

  // ------------------------------------------------------------- finding words
  const F = { q: '', cs: false, ww: false, hits: [], idx: -1, run: 0 };
  /** The text of a page as one string, with where each piece of the text layer starts in it. */
  async function pageText(n) {
    if (V.text.has(n)) return V.text.get(n);
    const page = await V.doc.getPage(n);
    const tc = await page.getTextContent();
    let str = '';
    const starts = [], items = [];
    for (const it of tc.items) { if (it.str === undefined) continue; starts.push(str.length); items.push(it.str); str += it.str; if (it.hasEOL) str += ' '; }
    const x = { str, starts, items };
    V.text.set(n, x);
    return x;
  }
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  async function runFind() {
    const run = ++F.run, q = F.q;
    clearHits();
    F.hits = []; F.idx = -1;
    if (!q) { fcount.textContent = ''; return; }
    let re;
    try { re = new RegExp((F.ww ? '(?<![\\p{L}\\p{N}_])' : '') + esc(q).replace(/\s+/g, '\\s+') + (F.ww ? '(?![\\p{L}\\p{N}_])' : ''), 'gu' + (F.cs ? '' : 'i')); } catch { return; }
    fcount.textContent = t('finding');
    for (let n = 1; n <= V.n; n++) {
      if (run !== F.run || !V.alive) return;
      const { str } = await pageText(n);
      for (const m of str.matchAll(re)) { if (!m[0].length) continue; F.hits.push({ n, a: m.index, b: m.index + m[0].length }); }
      if (n % 20 === 0) fcount.textContent = t('finding_n', { n: F.hits.length, p: n, total: V.n });
      if (F.idx < 0 && F.hits.length) { F.idx = F.hits.findIndex((x) => x.n >= V.page); if (F.idx < 0) F.idx = 0; showHit(); }
    }
    if (run !== F.run) return;
    for (const n of V.layers.keys()) paintHits(n);
    paintCount();
  }
  const paintCount = () => { fcount.textContent = F.q ? (F.hits.length ? t('n_of', { n: F.idx + 1, total: F.hits.length }) : t('no_matches')) : ''; fcount.classList.toggle('none', !!F.q && !F.hits.length); };
  /** The words found on one page, marked in its text layer (the one chosen in another colour). */
  function paintHits(n) {
    const layer = V.layers.get(n), x = V.text.get(n);
    if (!layer) return;
    const divs = layer.textDivs, strs = layer.textContentItemsStr;
    V.pages[n].querySelectorAll('.textLayer .hl').forEach((m) => { const sp = m.parentNode; if (sp && sp.dataset.i) sp.textContent = strs[+sp.dataset.i]; });
    if (!x || !F.q) return;
    const per = new Map();
    F.hits.forEach((hit, k) => {
      if (hit.n !== n) return;
      for (let i = 0; i < x.starts.length; i++) {
        const s = x.starts[i], e = s + x.items[i].length;
        if (e <= hit.a || s >= hit.b) continue;
        if (!per.has(i)) per.set(i, []);
        per.get(i).push([Math.max(0, hit.a - s), Math.min(x.items[i].length, hit.b - s), k === F.idx]);
      }
    });
    for (const [i, ranges] of per) {
      const div = divs[i];
      if (!div) continue;
      const str = strs[i];
      div.dataset.i = i;
      div.textContent = '';
      let at = 0;
      for (const [a, b, sel] of ranges.sort((p, q) => p[0] - q[0])) {
        if (a > at) div.append(str.slice(at, a));
        div.append(h('span.hl' + (sel ? '.sel' : ''), str.slice(Math.max(a, at), b)));
        at = Math.max(at, b);
      }
      if (at < str.length) div.append(str.slice(at));
    }
  }
  function clearHits() { for (const n of V.layers.keys()) { const layer = V.layers.get(n); V.pages[n].querySelectorAll('.textLayer .hl').forEach((m) => { const sp = m.parentNode; if (sp?.dataset.i) sp.textContent = layer.textContentItemsStr[+sp.dataset.i]; }); } }
  async function showHit() {
    const hit = F.hits[F.idx];
    if (!hit) return;
    paintCount();
    const old = V.page;
    if (hit.n !== V.page || V.single) goTo(hit.n);
    for (const n of new Set([old, hit.n])) paintHits(n);
    for (let i = 0; i < 40; i++) {
      const el = V.pages[hit.n].querySelector('.hl.sel');
      if (el) { el.scrollIntoView({ block: 'center', inline: 'center' }); return; }
      if (!V.layers.has(hit.n)) await new Promise((r) => setTimeout(r, 80)); else { paintHits(hit.n); await new Promise((r) => setTimeout(r, 40)); }
    }
  }
  function findStep(k) { if (!F.hits.length) return; const prev = F.hits[F.idx]?.n; F.idx = (F.idx + k + F.hits.length) % F.hits.length; if (prev && prev !== F.hits[F.idx].n) paintHits(prev); showHit(); }
  let findTimer = 0;
  fq.addEventListener('input', () => { clearTimeout(findTimer); findTimer = setTimeout(() => { F.q = String(fq.value || '').trim(); runFind(); }, 280); });
  fq.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); if (F.q !== String(fq.value || '').trim()) { F.q = String(fq.value || '').trim(); runFind(); } else findStep(e.shiftKey ? -1 : 1); } if (e.key === 'Escape') closeFind(); });
  fq.addEventListener('sav-clear', () => { F.q = ''; runFind(); });
  const toggleOpt = (b, k) => b.addEventListener('click', () => { F[k] = !F[k]; b.setAttribute('aria-pressed', String(F[k])); b.variant = F[k] ? 'primary' : 'neutral'; b.appearance = F[k] ? 'soft' : 'ghost'; runFind(); });
  toggleOpt(fcase, 'cs'); toggleOpt(fword, 'ww');
  function openFind() { find.hidden = false; findBtn.on(true); showBar(true); requestAnimationFrame(() => { fq.focus(); layout(); }); const sel = String(getSelection() || '').trim(); if (sel && sel.length < 80 && !fq.value) { fq.value = sel; F.q = sel; runFind(); } }
  function closeFind() { find.hidden = true; findBtn.on(false); F.q = ''; fq.value = ''; F.run++; clearHits(); F.hits = []; fcount.textContent = ''; layout(); }

  // ------------------------------------------------------------- dark filter, night light (with their hours)
  let nightOver = {};
  function applyNight() {
    const n = nightNow();
    const dark = nightOver.dark ?? n.dark, wm = nightOver.warm ?? n.warm;
    viewer.classList.toggle('night', dark);
    warm.hidden = !wm;
    warm.style.setProperty('--warm', String(n.level / 100));
  }
  const nightTimer = setInterval(applyNight, 30000);

  // ------------------------------------------------------------- the bar hides while reading
  let hideTimer = 0;
  const autoHide = () => prefs().autoHide !== false;
  function showBar(stay) {
    viewer.classList.remove('barhidden');
    clearTimeout(hideTimer);
    if (!stay) hideBarSoon();
  }
  function hideBarSoon() {
    clearTimeout(hideTimer);
    if (!autoHide()) return;
    hideTimer = setTimeout(() => {
      if (!find.hidden || V.editing || !side.hidden && mobile() || document.querySelector('sav-dropdown[open], sav-popover[open], sav-dialog[open]') || top.matches(':hover, :focus-within')) return;
      viewer.classList.add('barhidden');
    }, 2600);
  }
  function readingScroll() { if (autoHide() && !viewer.classList.contains('barhidden')) hideBarSoon(); }
  viewer.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !viewer.classList.contains('barhidden')) return;
    const r = viewer.getBoundingClientRect();
    if (viewer.dataset.bar === 'bottom' ? e.clientY > r.bottom - 90 : e.clientY < r.top + 90) showBar();
  });
  // a tap on the pages (not a selection, not a link) shows or hides the bar
  let tapAt = null;
  scroller.addEventListener('pointerdown', (e) => { tapAt = { x: e.clientX, y: e.clientY, t: Date.now() }; });
  scroller.addEventListener('click', (e) => {
    if (!tapAt || V.tool || Math.hypot(e.clientX - tapAt.x, e.clientY - tapAt.y) > 8 || Date.now() - tapAt.t > 400 || String(getSelection() || '') || e.target.closest('a')) return;
    if (!autoHide()) return;
    if (viewer.classList.contains('barhidden')) showBar(); else if (e.pointerType !== 'mouse') { clearTimeout(hideTimer); viewer.classList.add('barhidden'); }
  });

  // ------------------------------------------------------------- full screen
  const canFull = !!(document.fullscreenEnabled && viewer.requestFullscreen);
  const toggleFull = () => { if (!canFull) return; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else viewer.requestFullscreen().catch(() => {}); };
  const onFull = () => { requestAnimationFrame(() => { if (typeof V.zoom === 'string') { V.scale = scaleFor(V.zoom); layout(); goTo(V.page); } }); };
  document.addEventListener('fullscreenchange', onFull);

  // ------------------------------------------------------------- the file: share, print, download, its text
  const blob = () => new Blob([V.bytes], { type: 'application/pdf' });
  const fileName = () => pdfName(V.name);
  /** .savpdf: the PDF with its bookmarks and the page of now, to open again in SavPdfs anywhere */
  async function saveSavpdf() {
    try { download(await toSavpdf(V.bytes, { name: V.name, page: V.page, bookmarks: V.bookmarks }), savpdfName(V.name)); } catch (e) { fail(e); }
  }
  async function share() {
    const f = new File([V.bytes], fileName(), { type: 'application/pdf' });
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: V.name }); } catch (e) { if (e?.name !== 'AbortError') fail(e); } return; }
    download(blob(), fileName());
    toast(t('share_dl'), 'neutral');
  }
  async function printDoc() {
    if (V.n > 300 && !(await confirm(t('print_big_q'), t('print_big_t', { n: V.n }), t('print'), false))) return;
    const out = h('div.vprint');
    document.body.append(out);
    const note = toast(t('print_prep', { n: 0, total: V.n }), 'neutral', { duration: 600000 });
    const urls = [];
    try {
      for (let n = 1; n <= V.n; n++) {
        const c = await pageCanvas(V.doc, n, 800, 1.6);
        const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
        const u = URL.createObjectURL(b);
        urls.push(u);
        const im = h('img', { src: u, alt: '' });
        out.append(im);
        if (n % 5 === 0 && note) note.textContent = t('print_prep', { n, total: V.n });
      }
      await Promise.all([...out.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
    } finally { unToast(note); }
    const clean = () => { out.remove(); urls.forEach((u) => URL.revokeObjectURL(u)); };
    addEventListener('afterprint', () => setTimeout(clean, 500), { once: true });
    print();
    setTimeout(() => { if (out.isConnected && !matchMedia('print').matches) clean(); }, 120000);
  }
  async function pageTextDialog(n = V.page) {
    const page = await V.doc.getPage(n);
    const tc = await page.getTextContent();
    const text = tc.items.map((x) => (x.str || '') + (x.hasEOL ? '\n' : '')).join('').replace(/[ \t]+\n/g, '\n').trim();
    const ta = h('sav-textarea', { value: text, readonly: true, rows: 14, 'aria-label': t('page_text') });
    dialog({ title: t('page_text_n', { n }), width: '40rem', body: text ? ta : h('p.muted', t('page_no_text')), actions: [{ label: t('close') }, text ? { label: t('copy_all'), primary: true, icon: 'copy', run: () => { copyText(text); } } : null].filter(Boolean) });
  }
  function goDialog() {
    const i = h('sav-number-input', { label: t('page_of_n', { total: V.n }), value: V.page, min: 1, max: V.n, step: 1, size: 'sm', autofocus: true });
    dialog({ title: t('go_page'), width: '22rem', body: h('div.form', i, h('div.prow', btn(t('first_page'), { icon: 'chevron-first', size: 'sm', onclick: () => { goTo(1); i.closest('sav-dialog')?.hide(); } }), btn(t('last_page'), { icon: 'chevron-last', size: 'sm', onclick: () => { goTo(V.n); i.closest('sav-dialog')?.hide(); } }))),
      actions: [{ label: t('cancel') }, { label: t('go'), primary: true, run: () => { const v = parseInt(i.value, 10); if (!v) return false; goTo(v); } }] });
  }
  function info() {
    V.doc.getMetadata().then(({ info: m }) => {
      const row = (k, v) => (v ? h('div.orow', h('div.orow-t', h('b', k)), h('div.orow-c', h('span', String(v)))) : null);
      const date = (s) => { const x = /^D:(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?/.exec(s || ''); return x ? new Date(+x[1], (+x[2] || 1) - 1, +x[3] || 1, +x[4] || 0, +x[5] || 0).toLocaleString() : ''; };
      dialog({ title: t('properties'), width: '30rem', body: h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', row(t('file_name'), V.name), row(t('pages'), V.n), row(t('size'), (V.bytes.length / 1048576).toFixed(2) + ' MB'), row(t('doc_title'), m?.Title), row(t('author'), m?.Author), row(t('subject'), m?.Subject), row(t('creator'), m?.Creator), row(t('producer'), m?.Producer), row(t('created'), date(m?.CreationDate)), row(t('modified'), date(m?.ModDate)), row(t('pdf_version'), m?.PDFFormatVersion), row(t('protected'), locked ? t('yes') : null))), actions: [{ label: t('close') }] });
    }).catch(fail);
  }

  // ------------------------------------------------------------- the ⋮ menu
  function moreItems() {
    const n = nightNow(), dark = nightOver.dark ?? n.dark, wm = nightOver.warm ?? n.warm;
    const dirs = [['ttb', 'arrow-down', 'dir_ttb'], ['btt', 'arrow-up', 'dir_btt'], ['ltr', 'arrow-right', 'dir_ltr'], ['rtl', 'arrow-left', 'dir_rtl']];
    const drive = window.SavOffice?.driveItem?.(true);
    return [
      { head: t('view') },
      ...dirs.map(([d, ic, l]) => [V.dir === d ? 'check' : ic, t(l), () => setDir(d)]),
      [V.single ? 'check' : 'file', t('single_page'), () => setSingle(!V.single)],
      mobile() ? ['zoom-in', t('zoom') + ' · ' + pct() + '%', () => zoomDialog()] : null,
      mobile() ? ['move-horizontal', t('z_width'), () => zoomTo('width')] : null,
      mobile() ? ['scan', t('z_page'), () => zoomTo('page')] : null,
      [dark ? 'check' : 'moon', t('dark_pages'), () => { nightOver.dark = !dark; applyNight(); }],
      [wm ? 'check' : 'sun-moon', t('night_light'), () => { nightOver.warm = !wm; applyNight(); }],
      canFull ? ['maximize', t('full_screen'), toggleFull, { kbd: 'F' }] : null,
      '-',
      ['chevron-first', t('first_page'), () => goTo(1), { kbd: 'Home' }],
      ['chevron-last', t('last_page'), () => goTo(V.n), { kbd: 'End' }],
      ['list-ordered', t('go_page'), () => goDialog()],
      mobile() ? ['square-pen', t('edit'), () => startEdit()] : null,
      ['file-text', t('page_text'), () => pageTextDialog()],
      '-',
      ['download', t('download'), () => download(blob(), fileName())],
      ['package', t('save_savpdf'), () => saveSavpdf()],
      ['share-2', t('share'), () => share()],
      ['printer', t('print'), () => printDoc(), { kbd: 'Mod+P' }],
      drive ? ['cloud-upload', drive.label, drive.run] : null,
      ['info', t('properties'), () => info()],
      '-',
      ['settings', t('settings'), () => go('#/settings/viewer')],
    ];
  }

  // ------------------------------------------------------------- keys
  const typing = (e) => e.composedPath().some((x) => /^(input|textarea|sav-input|sav-textarea|sav-number-input|sav-select)$/.test(x.localName || '') || x.isContentEditable);
  function onKey(e) {
    if (!V.alive || document.querySelector('sav-dialog[open]')) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'f') { e.preventDefault(); openFind(); return; }
    if (mod && e.key.toLowerCase() === 'p') { e.preventDefault(); printDoc(); return; }
    if (mod && e.key.toLowerCase() === 'd' && !V.editing) { e.preventDefault(); toggleBookmark().catch(fail); return; }
    if (mod && (e.key === '0')) { e.preventDefault(); zoomTo('width'); return; }
    if (mod && (e.key === '=' || e.key === '+')) { e.preventDefault(); zoomStep(1); return; }
    if (mod && e.key === '-') { e.preventDefault(); zoomStep(-1); return; }
    if (typing(e) || mod || e.altKey) return;
    if (V.editing && V.ed?.key?.(e)) return;
    const k = e.key;
    const rtl = V.dir === 'rtl';
    if (k === 'PageDown' || (k === 'ArrowRight' && !rtl) || (k === 'ArrowLeft' && rtl) || (V.single && (k === 'ArrowDown' || k === ' '))) { e.preventDefault(); step(1); }
    else if (k === 'PageUp' || (k === 'ArrowLeft' && !rtl) || (k === 'ArrowRight' && rtl) || (V.single && k === 'ArrowUp')) { e.preventDefault(); step(-1); }
    else if (k === 'Home') { e.preventDefault(); goTo(1); }
    else if (k === 'End') { e.preventDefault(); goTo(V.n); }
    else if (k === '+' || k === '=') { e.preventDefault(); zoomStep(1); }
    else if (k === '-') { e.preventDefault(); zoomStep(-1); }
    else if (k === 'f' || k === 'F') { e.preventDefault(); toggleFull(); }
    else if (k === 'Escape') { if (!find.hidden) closeFind(); else if (!side.hidden && mobile()) toggleSide(false); else if (!V.editing && !document.fullscreenElement) go('#/'); }
    else return;
    showBar();
  }
  addEventListener('keydown', onKey);
  pageIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { const v = parseInt(pageIn.value, 10); if (v) goTo(v); pageIn.blur(); } if (e.key === 'Escape') { pageIn.value = String(V.page); pageIn.blur(); } });
  pageIn.addEventListener('change', () => { const v = parseInt(pageIn.value, 10); if (v && v !== V.page) goTo(v); });
  pageBtn.addEventListener('click', () => goDialog());

  // ------------------------------------------------------------- the window changes size: the fit zooms follow
  const ro = new ResizeObserver(() => { if (typeof V.zoom === 'string') { const s = scaleFor(V.zoom); if (Math.abs(s - V.scale) > 0.002) { const pg = V.page; V.scale = s; layout(); goTo(pg); } } else layout(); pump(); });

  // ------------------------------------------------------------- a new copy of the document (after a change of the edit mode)
  /** Shows other bytes in place of these (the edit mode, undo, redo): at the same page, as near as there is. */
  async function reload(newBytes, o = {}) {
    const keepPage = o.page ?? V.page;
    const { doc } = await openDoc(newBytes, { password: V.password });
    try { await V.doc.destroy(); } catch { /* gone */ }
    V.doc = doc; V.bytes = newBytes; V.n = doc.numPages; V.sizes = []; V.text.clear(); V.layers.clear(); V.links.clear(); V.drawn.clear();
    const p1 = await doc.getPage(1); const v1 = p1.getViewport({ scale: 1 }); V.sizes[1] = { w: v1.width, h: v1.height };
    await allSizes();
    buildPages();
    V.scale = scaleFor(V.zoom);
    layout();
    goTo(Math.min(V.n, keepPage));
    if (sideBuilt) { buildThumbs(); buildOutline(); buildBookmarks(); }
    if (F.q) runFind();
    if (S.open && String(S.open.id) === String(V.id)) S.open.bytes = newBytes;
  }
  /** The size of every page (asked in small groups, so that a long document opens at once). */
  async function allSizes(from = 2) {
    for (let i = from; i <= V.n && V.alive; i++) {
      const pg = await V.doc.getPage(i);
      const v = pg.getViewport({ scale: 1 });
      V.sizes[i] = { w: v.width, h: v.height };
      if (i % 40 === 0) await new Promise((r) => setTimeout(r, 0));
    }
  }

  // ------------------------------------------------------------- the edit mode
  const ctx = {
    V, viewer, scroller, box, side, tabs, edbar, bar, title, reload, goTo, pageAt, layout, pump, toggleSide, showBar,
    scaleFor, size, fileName, blob, download,
    viewport: async (n, scale = V.scale) => (await V.doc.getPage(n)).getViewport({ scale }),
    setDirty(v) { V.dirty = v; put(title, h('b', V.name), v ? h('small', t('unsaved')) : null); viewer.classList.toggle('dirty', v); },
    /** After a save: this version is the one the recent file opens from now on (kept on this device, its picture new). */
    async saved() {
      if (!V.file) return;
      const p = prefs();
      if (p.keepLocal !== false) await keep(V.file.key, V.name, blob(), p.localMB || 500);
      const thumb = await thumbOf(V.doc);
      api('pdf.update', { id: V.file.id, pages: V.n, size: V.bytes.length, thumb }).then((r) => { if (r.file) V.file = Object.assign(V.file, r.file); }).catch(() => {});
    },
    openPdf: (f) => openFile(f),
  };
  async function startEdit() {
    if (locked) { toast(t('edit_locked'), 'neutral'); return; }
    try {
      const m = await import('./edit.js');
      V.ed = await m.startEdit(ctx);
    } catch (e) { if (e.code === 'no_editing') { dialog({ title: t('edit'), width: '26rem', body: [h('sav-alert', { variant: 'neutral', appearance: 'soft' }, h('sav-icon', { name: 'sparkles', slot: 'icon' }), t('err_no_editing')), h('p.muted', { style: 'margin-top:.8rem' }, t('no_editing_t'))], actions: [{ label: t('ok'), primary: true }] }); return; } fail(e); }
  }
  viewer.takeFiles = (list) => V.ed?.takeFiles?.(list);

  // ------------------------------------------------------------- start
  const p1 = await V.doc.getPage(1);
  const v1 = p1.getViewport({ scale: 1 });
  V.sizes[1] = { w: v1.width, h: v1.height };
  buildPages();
  applyNight();
  if (prefs().side && !mobile()) toggleSide(true);
  await new Promise((r) => requestAnimationFrame(r));
  V.scale = scaleFor(V.zoom);
  layout();
  const startPage = Math.min(V.n, want || file?.page || 1);
  goTo(startPage);
  ro.observe(scroller);
  scroller.focus({ preventScroll: true });
  hideBarSoon();
  allSizes().then(() => { if (!V.alive) return; const pg = V.page; layout(); if (pg > 1) goTo(pg); });
  // the full screen of the settings: it needs a press of the person, so only when the document was opened by one just now
  if (p0.defFull && navigator.userActivation?.isActive && canFull) viewer.requestFullscreen().catch(() => {});
  // the picture of the first page and the number of pages, for the recent files
  if (V.file && (!V.file.thumb || V.file.pages !== V.n)) setTimeout(async () => { const thumb = await thumbOf(V.doc); if (V.alive || thumb) api('pdf.update', { id: V.file.id, thumb, pages: V.n }).catch(() => {}); }, 900);
  // the document can be saved into SavDrive (over the file it came from, or as a copy) from the ⋮ menu and ⌘J
  if (V.file && window.SavOffice?.exporter) {
    if (V.file.driveId) await linkDrive(V.file, V.bytes);
    window.SavOffice.exporter({ key: V.file.key, make: async () => ({ blob: blob(), name: fileName() }) });
  }
  commands([V.name, [['search', t('find'), () => openFind(), 'Mod+F'], ['bookmark', t('bookmark_page'), () => toggleBookmark(), 'Mod+D'], ['square-pen', t('edit'), () => startEdit()], ['download', t('download'), () => download(blob(), fileName())], ['share-2', t('share'), () => share()], ['printer', t('print'), () => printDoc(), 'Mod+P'], ['file-text', t('page_text'), () => pageTextDialog()], ['list-ordered', t('go_page'), () => goDialog()], ['moon', t('dark_pages'), () => { nightOver.dark = !(nightOver.dark ?? nightNow().dark); applyNight(); }], ['sun-moon', t('night_light'), () => { nightOver.warm = !(nightOver.warm ?? nightNow().warm); applyNight(); }], canFull ? ['maximize', t('full_screen'), toggleFull, 'F'] : null, ['info', t('properties'), () => info()]]]);
  const beforeUnload = (e) => { if (V.dirty) { e.preventDefault(); e.returnValue = ''; } };
  addEventListener('beforeunload', beforeUnload);

  // ------------------------------------------------------------- leaving
  return async () => {
    if (V.dirty && !(await confirm(t('leave_q'), t('leave_t'), t('leave_anyway')))) return false;
    V.alive = false;
    clearTimeout(saveTimer); clearTimeout(hideTimer); clearInterval(nightTimer);
    if (V.file && !V.editing) api('pdf.update', { id: V.file.id, page: V.page }).catch(() => {});
    removeEventListener('keydown', onKey);
    removeEventListener('beforeunload', beforeUnload);
    document.removeEventListener('fullscreenchange', onFull);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    ro.disconnect();
    thumbsIO?.disconnect();
    V.ed?.stop?.();
    window.SavOffice?.exporter?.(null);
    for (const [, st] of V.drawn) st.task?.cancel?.();
    try { await V.doc.destroy(); } catch { /* gone */ }
    return true;
  };
}

/**
 * A file of SavDrive among the recent files: it is linked to it in this browser (as SavOffice does when SavDrive opens a
 * file in an app: localStorage savoffice-drive-links), so «Save in SavDrive» writes over it instead of making a copy.
 */
async function linkDrive(f, bytes) {
  try {
    const app = 'savpdfs', key = app + ':' + f.key, all = JSON.parse(localStorage.getItem('savoffice-drive-links') || '{}') || {};
    if (all[key]?.id === f.driveId) return;
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    all[key] = { id: f.driveId, name: f.name, href: location.pathname + location.search + '#/v/' + f.id, h: [...d].map((x) => x.toString(16).padStart(2, '0')).join('') };
    localStorage.setItem('savoffice-drive-links', JSON.stringify(all));
  } catch { /* private mode */ }
}

