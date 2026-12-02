/**
 * The places of the home: the recent files (#/), the favourites (#/starred), every bookmark (#/bookmarks) and a search of
 * the names (#/search/<words>). A file is a card with the picture of its first page, its name, when it was opened and the
 * page the reading got to; the star makes it a favourite, ⋮ (or the right click) has the rest. The recent files are sorted
 * as the person chooses (Settings › Recent files keeps it), and leave the list by themselves after the time chosen there.
 * Opening: the button and the drop zone at the top, a PDF dragged anywhere on the page (app.js), SavDrive.
 */
import { btn, confirm, drop, dropBtn, empty, fail, favBtn, h, icon, iconBtn, put, toast } from './ui.js';
import { day, t, when } from './i18n.js';
import { api, setCounts, thumbUrl } from './store.js';
import { commands, go, prefs, setPrefs } from './account.js';
import { frame, head } from './shell.js';
import { download, fromImages, isPdf, newBlank, openDevice, openDrive, openFile } from './files.js';
import { forget, getKept, hasKept } from './offline.js';

const SORTS = [['opened', 'sort_opened'], ['old', 'sort_old'], ['added', 'sort_added'], ['az', 'sort_az'], ['za', 'sort_za']];
const coll = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
export function sortFiles(list, how = prefs().sort || 'opened') {
  const by = {
    opened: (a, b) => (b.opened || '').localeCompare(a.opened || ''),
    old: (a, b) => (a.opened || '').localeCompare(b.opened || ''),
    added: (a, b) => (b.added || '').localeCompare(a.added || ''),
    az: (a, b) => coll.compare(a.name, b.name),
    za: (a, b) => coll.compare(b.name, a.name),
  }[how] || ((a, b) => (b.opened || '').localeCompare(a.opened || ''));
  return [...list].sort(by);
}

/** The drop zone and the buttons that open a PDF, at the top of the recent files. */
function opener(compact) {
  const dz = h('sav-dropzone.odz', { accept: '.pdf,.savpdf,application/pdf', label: t('drop_label'), help: t('drop_help') });
  dz.addEventListener('change', (e) => { const f = (e.detail?.files || dz.files || []).find(isPdf); if (f) openFile(f).catch(() => {}); else if ((e.detail?.files || []).length) toast(t('err_not_pdf'), 'danger'); });
  return h('div.opener' + (compact ? '.compact' : ''), dz, h('div.prow.wrap.obtns', btn(t('open_device'), { icon: 'file-up', size: 'sm', onclick: () => openDevice() }), window.SavOffice?.pickDrive ? btn(t('open_drive'), { icon: 'hard-drive', size: 'sm', onclick: () => openDrive() }) : null,
    btn(t('new_blank'), { icon: 'file-plus', size: 'sm', appearance: 'ghost', onclick: () => newBlank() }), btn(t('new_images'), { icon: 'images', size: 'sm', appearance: 'ghost', onclick: () => fromImages() })));
}

/** What can be done to one file (the ⋮ of a card, its right click). */
function fileMenu(f, { onChange, onGone } = {}) {
  return () => [
    ['book-open', t('open'), () => go('#/v/' + f.id)],
    ['star', t(f.starred ? 'unstar' : 'star'), async () => { const r = await api('pdf.update', { id: f.id, starred: !f.starred }); setCounts(r); f.starred = !f.starred; onChange?.(f); }],
    f.kept ? ['download', t('download'), async () => { const k = await getKept(f.key); if (k?.blob) download(k.blob, f.name); }] : null,
    '-',
    f.kept ? ['smartphone', t('forget_device'), async () => { await forget(f.key); f.kept = false; toast(t('forgot_device'), 'success'); onChange?.(f); }] : null,
    f.recent ? ['x', t('remove_recent'), async () => { const r = await api('pdf.remove', { ids: [f.id] }); setCounts(r); f.recent = false; onGone?.(f); }, { danger: true }] : null,
  ];
}

/** A card of a file. */
function fileCard(f, ctx) {
  const card = h('article.fcard', { 'data-id': f.id, tabindex: 0, role: 'link', 'aria-label': f.name });
  const paint = () => {
    const src = thumbUrl(f);
    const pic = h('div.fc-pic', src ? h('img', { src, alt: '', loading: 'lazy', onerror: (e) => e.target.replaceWith(icon('file-text')) }) : icon('file-text'));
    const pg = f.pages ? t('page_of', { n: f.page || 1, total: f.pages }) : '';
    const meta = h('div.fc-meta', h('span', { title: day(f.opened) }, when(f.opened)), pg ? [h('span.dot', '·'), h('span', pg)] : null);
    const where = f.kept ? null : f.driveId ? h('span.fc-where', { title: t('in_drive') }, icon('hard-drive')) : h('span.fc-where.off', { title: t('not_here_t') }, icon('smartphone'), t('not_here'));
    const prog = f.pages > 1 ? h('div.fc-prog', h('i', { style: `width:${Math.round(((f.page || 1) / f.pages) * 100)}%` })) : null;
    const more = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), fileMenu(f, { onChange: paint, onGone: () => ctx.gone(f) }), { placement: 'bottom-end', label: f.name });
    put(card, pic, prog, h('div.fc-body', h('h3.fc-name', { title: f.name }, f.name), meta, where), h('div.fc-act', favBtn(f.starred, async (v) => { const r = await api('pdf.update', { id: f.id, starred: v }); setCounts(r); f.starred = v; if (!v && ctx.view === 'starred') ctx.gone(f); }), more));
    card.soMenu = fileMenu(f, { onChange: paint, onGone: () => ctx.gone(f) });
  };
  paint();
  const open = (e) => { if (e.composedPath().some((x) => x.localName === 'sav-dropdown' || x.localName === 'sav-favourite-button' || x.classList?.contains('fc-act'))) return; go('#/v/' + f.id); };
  card.addEventListener('click', open);
  card.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === card) open(e); });
  card.repaint = paint;
  return card;
}

/** The list of files of a place: recent | starred | search. */
export async function filesScreen(root, view, words = '') {
  const p = prefs();
  const title = view === 'starred' ? t('nav_starred') : view === 'search' ? t('search_for', { q: words }) : t('nav_recent');
  document.title = title + ' – SavPdfs';
  const main = frame(root, view === 'search' ? 'search' : view, h('div.wait', h('sav-spinner')));
  let files = [];
  if (view === 'search') {
    const [a, b] = await Promise.all([api('pdf.files', null, { view: 'recent' }), api('pdf.files', null, { view: 'starred' })]);
    const seen = new Set(), w = words.toLocaleLowerCase();
    files = [...a.files, ...b.files].filter((f) => !seen.has(f.id) && seen.add(f.id) && f.name.toLocaleLowerCase().includes(w));
    setCounts(b);
  } else {
    const r = await api('pdf.files', null, { view });
    files = r.files;
    setCounts(r);
  }
  // which are kept on this device (they open with a press, also offline)
  const here = new Set(await hasKept(files.map((f) => f.key)));
  for (const f of files) f.kept = here.has(f.key);

  const grid = h('div.fgrid');
  const ctx = { view, gone: (f) => { files = files.filter((x) => x !== f); draw(); } };
  const sortBtn = dropBtn('arrow-down-wide-narrow', t('sort'), () => SORTS.map(([k, l]) => [k === (prefs().sort || 'opened') ? 'check' : null, t(l), () => { setPrefs({ sort: k }).catch(fail); draw(); }]), { text: true, placement: 'bottom-end' });
  const clearAll = async () => {
    if (!(await confirm(t('clear_q'), t('clear_t'), t('clear_all')))) return;
    const r = await api('pdf.clear', {});
    setCounts(r);
    toast(t('cleared'), 'success');
    go('#/');
  };
  const menu = view === 'recent' && files.length ? dropBtn('ellipsis-vertical', t('more'), [['x', t('clear_all'), clearAll, { danger: true }], ['settings', t('recents_settings'), () => go('#/settings/recents')]], { placement: 'bottom-end' }) : null;
  function draw() {
    const list = sortFiles(files);
    if (!list.length) {
      const e = view === 'starred' ? empty('star', t('no_starred'), t('no_starred_t')) : view === 'search' ? empty('search', t('no_results'), t('no_results_t')) : p.recents === false ? empty('clock', t('recents_off'), t('recents_off_t'), h('div.prow', btn(t('recents_on'), { onclick: async () => { await setPrefs({ recents: true }); go('#/'); } }))) : empty('file-text', t('no_recent'), t('no_recent_t'));
      put(main, head(title), view === 'recent' ? opener(false) : null, e);
      return;
    }
    put(grid, list.map((f) => fileCard(f, ctx)));
    put(main, head(title, files.length > 1 ? sortBtn : null, menu), view === 'recent' ? opener(true) : null, grid, view === 'recent' && p.recentsExpire ? h('p.muted.small.fnote', icon('clock'), ' ', t('expire_note', { d: t('exp_' + p.recentsExpire) })) : null);
  }
  draw();
  commands([t('nav_recent'), [['file-up', t('open_device'), () => openDevice()], window.SavOffice?.pickDrive ? ['hard-drive', t('open_drive'), () => openDrive()] : null, ['file-plus', t('new_blank'), () => newBlank()], ['images', t('new_images'), () => fromImages()], view === 'recent' && files.length ? ['x', t('clear_all'), clearAll] : null]]);
}

/** Every bookmark, grouped by file: a press opens the file at that page. */
export async function bookmarksScreen(root) {
  document.title = t('nav_bookmarks') + ' – SavPdfs';
  const main = frame(root, 'bookmarks', h('div.wait', h('sav-spinner')));
  const r = await api('pdf.bookmarks');
  let list = r.bookmarks;
  const draw = () => {
    if (!list.length) { put(main, head(t('nav_bookmarks')), empty('bookmark', t('no_bookmarks'), t('no_bookmarks_t'))); return; }
    const groups = new Map();
    for (const b of list) { if (!groups.has(b.file)) groups.set(b.file, { name: b.name, pages: b.pages, items: [] }); groups.get(b.file).items.push(b); }
    put(main, head(t('nav_bookmarks')), h('div.bmlist', [...groups].map(([fid, g]) => h('section.bmgroup', h('h2.bmfile', icon('file-text'), h('a', { href: '#/v/' + fid }, g.name)),
      h('div.bmrows', g.items.sort((a, b) => a.page - b.page).map((b) => h('div.bmrow', h('a.bmgo', { href: `#/v/${fid}?p=${b.page}` }, icon('bookmark'), h('b', t('page_n', { n: b.page })), b.label ? h('span.muted', b.label) : null, h('small.muted', when(b.created))),
        iconBtn('trash', t('delete'), async () => { const x = await api('pdf.bm.delete', { id: b.id }); setCounts(x); list = list.filter((y) => y.id !== b.id); draw(); }))))))));
  };
  draw();
  commands();
}

