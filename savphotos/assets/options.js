/**
 * The settings of SavPhotos, arranged as those of SavDrive (tabs on the side, rows in a card): which photos, the grid,
 * the look, the account (the one of SavDrive) and the data.
 */
import { btn, confirm, fail, h, mobile, put, select, toast, toggle } from './ui.js';
import { TYPE_KEYS } from './grid.js';
import { FMTS, fmtName } from './library.js';
import { getLang, setLang, t } from './i18n.js';
import { S, API, api, driveUrl } from './store.js';
import { brand, credit, go, prefs, setPrefs, signOut, userMenu } from './account.js';

export function settingsScreen(root, want = '') {
  const u = S.user, p = prefs(), md = { size: 'sm' };
  const saved = () => toast(t('settings_saved'), 'success');
  const save = (x, quiet) => setPrefs(x).then(() => { if (!quiet) saved(); }).catch(fail);
  const row = (label, help, control) => h('div.orow', h('div.orow-t', h('b', label), help ? h('small', help) : null), h('div.orow-c', control));
  const section = (title, text, ...rows) => h('div.osec', h('h2', title), text ? h('p.muted', text) : null, h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', rows.filter(Boolean))));
  const small = (label, o) => btn(label, { size: 'sm', appearance: 'outline', ...o });

  const photos = () => section(t('s_photos'), t('s_source_t'),
    row(t('s_source'), p.source !== 'all' ? t('s_folder_t') : t('s_all_t'), select(null, [['folder', t('s_folder')], ['all', t('s_all')]], p.source === 'all' ? 'all' : 'folder', (v) => save({ source: v }), { ...md, 'aria-label': t('s_source') })),
    row(t('grid_size'), t('s_size_t'), select(null, [['s', t('size_s')], ['m', t('size_m')], ['l', t('size_l')]], p.size || 'm', (v) => save({ size: v }), { ...md, 'aria-label': t('grid_size') })),
    row(t('file_types'), t('s_types_t'), checks(FMTS, Array.isArray(p.types) ? p.types : FMTS, fmtName, (v) => save({ types: v.length === FMTS.length ? undefined : v }), true)));

  /** Checkboxes, one for each kind of file; least: at least one stays on. */
  function checks(keys, on, name, done, least) {
    const box = h('div.ochecks', keys.map((k) => h('sav-checkbox', { value: k, checked: on.includes(k) || null, size: 'sm' }, name(k))));
    box.addEventListener('change', (e) => {
      const v = [...box.querySelectorAll('sav-checkbox')].filter((c) => c.checked).map((c) => c.value || c.getAttribute('value'));
      if (least && !v.length) { e.target.checked = true; return; }
      done(v);
    });
    return box;
  }

  // the label of the kind of file at the top of each photo (JPEG, PNG, HEIC, RAW, JPEG+RAW…): for the kinds chosen, all unless changed
  const labels = () => section(t('s_labels'), t('s_labels_t'),
    row(t('s_labels_show'), t('s_labels_show_t'), checks(TYPE_KEYS.map((k) => k[0]), Array.isArray(p.badges) ? p.badges : TYPE_KEYS.map((k) => k[0]), (k) => TYPE_KEYS.find((x) => x[0] === k)[1] || t('t_' + k), (v) => save({ badges: v }))));

  const sw = (label, on, fn) => { const x = toggle(null, on, fn); x.setAttribute('aria-label', label); return x; };
  // the copies and the faces: both on unless turned off; the faces found go away when it is turned off
  const smart = () => {
    // the photos said not to be copies of each other ("Don't report again"): how many pairs, and reporting them again
    const ignored = h('div.orow', { hidden: true });
    api('photos.dupes.ignored').then(({ pairs }) => {
      if (!pairs) return;
      const help = h('small', t(pairs === 1 ? 's_ignored_t1' : 's_ignored_t', { n: pairs }));
      const reset = btn(t('s_ignored_reset'), { size: 'sm', appearance: 'outline', icon: 'eye', onclick: async () => { await api('photos.dupes.unignore', { all: true }).catch(fail); toast(t('s_ignored_done'), 'success'); ignored.hidden = true; } });
      put(ignored, h('div.orow-t', h('b', t('s_ignored')), help), h('div.orow-c', reset));
      ignored.hidden = false;
    }).catch(() => {});
    const faces = sw(t('s_faces'), p.faces !== false, async (on) => {
      if (!on) {
        if (!(await confirm(t('faces_off_q'), t('faces_off_qt'), t('turn_off')))) { faces.checked = true; return; }
        await api('photos.faces.reset', {}).catch(fail);
      }
      await save({ faces: on });
      rescan.hidden = !on;
      if (on) import('./faces.js').then((m) => m.kickFaces()).catch(() => {});
    });
    // every photo looked at again for faces (a better search, or faces missed): the names and the faces chosen by hand stay
    const rescan = row(t('s_rescan'), t('s_rescan_t'), btn(t('s_rescan_btn'), { size: 'sm', appearance: 'outline', icon: 'scan-face', onclick: async () => {
      if (!(await confirm(t('rescan_q'), t('rescan_qt'), t('s_rescan_btn'), false))) return;
      const r = await api('photos.faces.rescan', {}).catch(fail);
      if (!r) return;
      toast(t('rescan_started', { n: (r.photos || 0).toLocaleString(getLang()) }), 'success', { duration: 7000 });
      import('./faces.js').then((m) => m.kickFaces(true)).catch(() => {});
    } }));
    rescan.classList.add('osub');
    rescan.hidden = p.faces === false;
    // the animals: on unless turned off; the animals found go away when it is turned off
    const animals = sw(t('s_animals'), p.animals !== false, async (on) => {
      if (!on) {
        if (!(await confirm(t('animals_off_q'), t('animals_off_qt'), t('turn_off')))) { animals.checked = true; return; }
        await api('photos.animals.reset', {}).catch(fail);
      }
      await save({ animals: on });
      arescan.hidden = !on;
      if (on) import('./animals.js').then((m) => m.kickAnimals(true)).catch(() => {});
    });
    // every photo looked at again for animals: what was found stays until each photo is looked at again
    const arescan = row(t('s_arescan'), t('s_arescan_t'), btn(t('s_rescan_btn'), { size: 'sm', appearance: 'outline', icon: 'paw-print', onclick: async () => {
      if (!(await confirm(t('arescan_q'), t('arescan_qt'), t('s_rescan_btn'), false))) return;
      const r = await api('photos.animals.rescan', {}).catch(fail);
      if (!r) return;
      toast(t('arescan_started', { n: (r.photos || 0).toLocaleString(getLang()) }), 'success', { duration: 7000 });
      import('./animals.js').then((m) => m.kickAnimals(true)).catch(() => {});
    } }));
    arescan.classList.add('osub');
    arescan.hidden = p.animals === false;
    // where the memories are: also on top of Photos, or only in their own page (Memories in the menu)
    const memHome = row(t('s_mem_home'), t('s_mem_home_t'), sw(t('s_mem_home'), p.memoriesHome !== false, (on) => save({ memoriesHome: on })));
    memHome.classList.add('osub');
    memHome.hidden = p.memories === false;
    return section(t('s_smart'), t('s_smart_t'),
      row(t('s_memories'), t('s_memories_t'), sw(t('s_memories'), p.memories !== false, (on) => { memHome.hidden = !on; save({ memories: on }); import('./memories.js').then((m) => m.forgetMemories()).catch(() => {}); })),
      memHome,
      row(t('s_dupes'), t('s_dupes_t'), sw(t('s_dupes'), p.dupes !== false, (on) => save({ dupes: on }))),
      ignored,
      row(t('s_faces'), t('s_faces_t'), faces),
      rescan,
      row(t('s_animals'), t('s_animals_t'), animals),
      arescan,
      row(t('s_face_contacts'), t('s_face_contacts_t'), sw(t('s_face_contacts'), p.faceContacts !== false, (on) => save({ faceContacts: on }))));
  };

  // the maps: drawn here (nothing leaves SavOffice) unless OpenStreetMap is chosen, which is more detailed
  const maps = () => section(t('s_maps'), null,
    row(t('s_osm'), t('s_osm_t'), sw(t('s_osm'), p.osm === true, (on) => save({ osm: on }))));

  const look = () => {
    const theme = h('sav-theme-choice', { value: p.theme || u.prefs?.theme || 'auto', appearance: 'buttons', size: 'sm', 'aria-label': t('theme') });
    theme.addEventListener('change', (e) => save({ theme: e.detail?.value ?? theme.value }, true));
    return section(t('s_look'), null, row(t('theme'), t('s_theme_t'), theme),
      row(t('language'), t('s_lang_t'), select(null, [['it', 'Italiano'], ['en', 'English']], getLang(), async (v) => { setLang(v); u.lang = v; await api('auth.profile', { lang: v }).catch(fail); go('#/settings/look'); }, { ...md, 'aria-label': t('language') })));
  };

  const account = () => section(t('s_drive'), u.email,
    row(t('s_drive'), t('s_drive_t', { email: u.email }), small(t('open_drive_settings'), { icon: 'hard-drive', href: driveUrl('#/settings') })),
    row(t('sign_out'), null, small(t('sign_out'), { icon: 'log-out', onclick: () => signOut() })));

  const data = () => section(t('s_account'), null,
    row(t('export_data'), t('export_data_t'), small(t('export_data'), { icon: 'download', href: API + '?r=photos.export', download: 'savphotos-data.json' })));

  const SECTIONS = [['photos', 'images', t('s_photos'), () => [photos(), labels(), smart(), maps()]], ['look', 'palette', t('s_look'), look], ['account', 'user', t('s_drive'), account], ['data', 'shield', t('s_account'), data]];
  const tabs = h('sav-tabs.otabs', { placement: mobile() ? null : 'start', active: SECTIONS.some((s) => s[0] === want) ? want : 'photos' }, SECTIONS.map(([k, ic, label, body]) => h('sav-tab', { name: k, label, icon: ic }, body())));
  tabs.addEventListener('sav-tab-show', (e) => history.replaceState(null, '', '#/settings/' + e.detail.name));
  put(root, h('div.home.setp', h('header.htop', brand(), h('div.spacer'), userMenu()),
    h('main.smain', h('div.shd', btn(t('back_photos'), { icon: 'arrow-left', appearance: 'ghost', onclick: () => go('#/') }), h('h1', t('settings'))), tabs), credit()));
  document.title = t('settings') + ' – SavPhotos';
}
