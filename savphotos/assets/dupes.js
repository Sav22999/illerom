/**
 * The copies: photos that are the same file (the same content) or the same picture (a smaller or more compressed copy, the
 * one sent by a chat, an edit of the size), found on the server after they arrive (photos.dupes). For each group one is
 * kept, chosen by a rule (the largest file, the best quality: the default; the most pixels; the oldest; the newest) or by
 * a press on the one to keep; the others are merged into it (its albums, favourite, date and place when it has none) and
 * go to the trash of SavDrive, from where they come back with Undo. A group that is not a copy is never shown again.
 */
import { btn, bytes, confirm, dialog, empty, errText, h, icon, put, select, toast } from './ui.js';
import { t } from './i18n.js';
import { api, thumbFor } from './store.js';
import { commands, frame, go, prefs, setPrefs } from './account.js';
import { takenLabel, typeLabel } from './grid.js';
import { did } from '../../assets/savoffice/undo.js';
import { again } from './albums.js';
import { refreshSpace } from './library.js';

const RULES = ['size', 'pixels', 'oldest', 'newest'];
const pick = (rule, items) => {
  const px = (x) => (x.w || 0) * (x.h || 0), when = (x) => x.t || '9999';
  const by = { size: (a, b) => b.size - a.size || px(b) - px(a), pixels: (a, b) => px(b) - px(a) || b.size - a.size, oldest: (a, b) => when(a).localeCompare(when(b)) || b.size - a.size, newest: (a, b) => when(b).localeCompare(when(a)) || b.size - a.size }[rule];
  return [...items].sort(by)[0].id;
};

export async function dupesPage(root) {
  let gone = false, data = null, rule = RULES.includes(prefs().dupeRule) ? prefs().dupeRule : 'size';
  const keep = new Map(); // group (its first id) -> the id kept, when chosen by hand
  const head = h('div.dhead'), note = h('div.lnote'), box = h('div.dubox');
  const main = h('main.hmain.dmain', head, note, box);
  frame(root, 'duplicates', main, { cls: 'photos' });
  document.title = t('duplicates') + ' – SavPhotos';
  commands();
  put(box, h('div.dulist', Array.from({ length: 3 }, () => h('sav-skeleton.dusk', { shape: 'rect' }))));

  async function load() {
    try {
      data = await api('photos.dupes');
      // still photos to prepare (just arrived): a few more at a time, then the groups again
      while (data.left > 0 && !gone) { put(note, h('sav-alert', { variant: 'neutral' }, h('sav-spinner', { slot: 'icon' }), t('dupes_scanning', { n: data.left }))); await api('photos.dupes.scan', {}); data = await api('photos.dupes'); }
    } catch (e) { if (!gone) put(box, h('div.dempty', empty('cloud-off', errText(e)))); return; }
    if (gone) return;
    put(note);
    draw();
  }
  const kept = (g) => keep.get(g.items[0].id) || pick(rule, g.items);
  function draw() {
    const groups = data.groups;
    const extra = groups.reduce((a, g) => a + g.items.length - 1, 0), free = groups.reduce((a, g) => a + g.items.filter((x) => x.id !== kept(g)).reduce((b, x) => b + x.size, 0), 0);
    put(head, h('h1', t('duplicates')), groups.length ? h('small.dcount', t('dupes_count', { groups: t(groups.length === 1 ? 'n_groups_1' : 'n_groups', { n: groups.length }), copies: t(extra === 1 ? 'n_copies_1' : 'n_copies', { n: extra }), size: bytes(free) })) : null, h('span.grow'),
      groups.length ? select(null, RULES.map((r) => [r, t('keep_' + r)]), rule, (v) => { rule = v; keep.clear(); setPrefs({ dupeRule: v }).catch(() => {}); draw(); }, { 'aria-label': t('keep_rule'), class: 'durule' }) : null,
      groups.length ? btn(h('span.lbl', t('merge_all')), { icon: 'merge', label: t('merge_all'), variant: 'primary', appearance: 'solid', size: 'sm', onclick: () => merge(groups) }) : null);
    if (!groups.length) { put(box, h('div.dempty', empty('check-circle', t('no_dupes'), t('no_dupes_t'), btn(t('photos'), { icon: 'images', onclick: () => go('#/') })))); return; }
    put(box, h('p.muted.small', t('dupes_hint')), h('div.dulist', groups.map((g) => group(g))));
  }
  function group(g) {
    const k = kept(g);
    const tile = (x) => {
      const on = x.id === k;
      const im = h('span.duimg');
      thumbFor(x).then((u) => { im.style.backgroundImage = `url("${u}")`; }, () => im.append(icon(x.video ? 'film' : 'image')));
      return h('button.dutile' + (on ? '.keep' : ''), { type: 'button', 'aria-pressed': String(on), title: t(on ? 'kept' : 'keep_this'), onclick: () => { keep.set(g.items[0].id, x.id); draw(); } },
        im, h('span.dutag', icon(on ? 'check' : 'trash-2'), t(on ? 'kept' : 'to_trash')),
        h('span.dutext', h('b', x.name), h('small', [typeLabel(x), bytes(x.size), x.w ? `${x.w} × ${x.h}` : ''].filter(Boolean).join(' · ')), h('small', [takenLabel(x.t), x.place].filter(Boolean).join(' · '))));
    };
    return h('section.dugroup', h('div.duhead', h('sav-badge', { variant: g.same ? 'primary' : 'neutral', appearance: 'soft', pill: true }, t(g.same ? 'dupe_same' : 'dupe_alike')), h('span.grow'),
      btn(t('not_dupes'), { size: 'sm', appearance: 'ghost', onclick: () => ignore(g) }), btn(t('merge'), { size: 'sm', icon: 'merge', onclick: () => merge([g]) })),
    h('div.dutiles', g.items.map(tile)));
  }
  async function merge(groups) {
    const plan = groups.map((g) => ({ keep: kept(g), remove: g.items.map((x) => x.id).filter((id) => id !== kept(g)) }));
    const n = plan.reduce((a, p) => a + p.remove.length, 0);
    if (groups.length > 1 && !(await confirm(t('merge_all_q', { n }), t('merge_all_t'), t('merge_all'), false))) return;
    const r = await api('photos.dupes.merge', { groups: plan });
    const ids = r.trashed || [];
    did(t(ids.length === 1 ? 'merged_1' : 'merged_n', { n: ids.length }), ids.length ? async () => { await api('node.restore', { ids }); again(); refreshSpace(); } : null, { icon: 'merge' });
    const done = new Set(groups);
    data.groups = data.groups.filter((g) => !done.has(g));
    refreshSpace();
    draw();
  }
  async function ignore(g) {
    await api('photos.dupes.ignore', { ids: g.items.map((x) => x.id) });
    data.groups = data.groups.filter((x) => x !== g);
    toast(t('not_dupes_done'), 'neutral');
    draw();
  }
  const changed = () => load();
  addEventListener('savphotos-changed', changed);
  await load();
  return () => { gone = true; removeEventListener('savphotos-changed', changed); };
}

/** After an upload (the copies on unless turned off): the photos that arrived are prepared, then a message when some are copies. */
export async function dupesAfterUpload() {
  if (prefs().dupes === false) return;
  try {
    let left = 1;
    for (let i = 0; left > 0 && i < 200; i++) left = (await api('photos.dupes.scan', {})).left;
    const r = await api('photos.dupes');
    if (!r.groups.length) return;
    dialog({ title: t('dupes_found'), width: '26rem', body: h('p', t('dupes_found_t', { n: r.groups.length, size: bytes(r.bytes) })),
      actions: [{ label: t('later') }, { label: t('review'), primary: true, run: () => { go('#/duplicates'); } }] });
  } catch { /* not important */ }
}
