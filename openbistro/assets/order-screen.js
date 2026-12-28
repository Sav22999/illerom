/** The public screen of the orders (screen/<code>): on or off, what it shows, and the address to open on a television. */
import { h, add, put, btn, primary, iconBtn, toast, title, toggle, go, icon } from './ui.js';
import { t } from './i18n.js';
import { api } from './store.js';
import { qrPicture, qrButtons } from './menu.js';

export async function orderScreen(box, v) {
  let s = v.screen;
  const off = v.status === 'suspended';
  const on = toggle(t('screen_on'), s.on, t('screen_on_t')), tables = toggle(t('screen_tables'), s.tables, t('screen_tables_t'));
  const out = h('div.stack.big');
  on.disabled = tables.disabled = off;
  const save = async () => {
    try { ({ screen: s } = await api('screen.settings', { venue: v.id, on: !!on.checked, tables: !!tables.checked })); v.screen = s; toast(t('saved')); } finally { on.checked = s.on; tables.checked = s.tables; draw(); }
  };
  on.addEventListener('change', save);
  tables.addEventListener('change', save);
  function draw() {
    tables.hidden = !s.on;
    put(out, s.url ? h('sav-card', h('div.qr-row', qrPicture(s.url, t('screen')), h('div.stack', title(t('screen_link'), 2, { subtitle: t('screen_link_t') }), h('div.copy', h('code', s.url), h('sav-copy-button', { value: s.url, label: t('copy_link') })),
      h('div.row.wrap', primary(t('screen_open'), { icon: 'external', href: s.url, target: '_blank' }), qrButtons(s.url, 'screen'))))) : null,
      h('sav-card', h('div.stack', title(t('screen_how')), h('ol.screen-how', [['flame', t('screen_how_1')], ['concierge-bell', t('screen_how_2')], ['check-check', t('screen_how_3')]].map(([ic, text]) => h('li', icon(ic), h('span', text)))))));
  }
  add(box, h('div.page-head', h('div.row.grow', iconBtn('arrow-left', t('back'), () => go(v.base + '/tables')), title(t('screen'), 1, { subtitle: t('screen_t') }))), h('sav-card', h('div.stack', on, tables)), out);
  draw();
}
