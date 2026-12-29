/** The QR codes of the tables: what they allow, one by one, and the sheet to print. */
import { h, arrow, add, put, btn, primary, ask, dialog, toast, item, empty, tile, title } from './ui.js';
import { t } from './i18n.js';
import { api } from './store.js';
import { qrPicture, qrButtons } from './menu.js';
import { qrSvg } from './qr.js';

/** What the customer reads under the code, in the languages of the menu (the others read it in English). */
const PAPER = { it: ['Tavolo', 'posto', 'Inquadra per leggere il menu', 'Inquadra per leggere il menu e ordinare'], en: ['Table', 'seat', 'Scan to read the menu', 'Scan to read the menu and order'] };

export async function codes(box, v, live) {
  let d = await api('table.codes', null, { venue: v.id });
  const { page: p } = await api('menu', null, { venue: v.id });
  if (!live()) return;
  const mode = h('sav-radio-group', { label: t('qr_mode'), value: String(d.mode), appearance: 'cards', style: '--sav-choice-min:min(15rem,100%)' }, [0, 1, 2].map((n) => h('sav-radio', { value: n }, t('qr_mode_' + n), h('span', { slot: 'description' }, t(`qr_mode_${n}_t`)))));
  mode.addEventListener('change', async () => { const n = Number(mode.value); try { await api('table.settings', { venue: v.id, orders: n }); d.mode = n; toast(t('saved')); draw(); } catch (e) { mode.value = String(d.mode); throw e; } });
  const out = h('div.stack.big'), sheet = h('div.sheet', { 'aria-hidden': 'true' });
  const all = () => d.tables.flatMap((x) => (x.seats?.length ? x.seats.map((s) => ({ name: x.name, seat: s.seat, url: s.url })) : [{ name: x.name, url: x.url }]));
  const langs = [...new Set([p.lang, p.lang2].map((l) => (PAPER[l] ? l : l ? 'en' : null)).filter(Boolean))];
  const paper = (list) => {
    put(sheet, list.map((x) => { const w = langs.map((l) => PAPER[l]); const im = h('img', { src: 'data:image/svg+xml,' + encodeURIComponent(qrSvg(x.url, { dark: '#000000' })), alt: '' });
      return h('div.label', h('b', v.name), im, h('strong', `${w[0][0]} ${x.name}${x.seat ? `, ${w[0][1]} ${x.seat}` : ''}`), w.map((y) => h('span', y[d.mode ? 3 : 2]))); }));
    print();
  };
  function one(x) {
    const w = dialog({
      title: t('table_n', { name: x.name }), width: '34rem', body: h('div.stack',
        x.seats?.length ? h('p', t('qr_seats_t')) : [h('div.center', qrPicture(x.url, t('table_n', { name: x.name }))), h('div.copy', h('code', { 'data-select': '' }, x.url), h('sav-copy-button', { value: x.url, label: t('copy_link') }))],
        h('div.row.wrap', btn(t('print'), { icon: 'printer', onclick: () => { paper(all().filter((y) => y.name === x.name)); } }), x.seats?.length ? null : [btn(t('open_page'), { icon: 'external', href: x.url, target: '_blank' }), qrButtons(x.url, 'table-' + x.name)[0]],
          btn(t('qr_new'), { icon: 'refresh', onclick: () => { w.hide(); ask(t('qr_new_q', { name: x.name }), t('qr_new_t'), t('qr_new'), async () => { await api('table.code.new', { venue: v.id, id: x.id }); d = await api('table.codes', null, { venue: v.id }); draw(); toast(t('qr_new_done')); }, { danger: true }); } }))),
      actions: [{ label: t('close') }],
    });
  }
  function draw() {
    const rooms = [...new Set(d.tables.map((x) => x.room))];
    put(out, d.tables.length ? rooms.map((r) => h('section.stack.tight', title(r), h('sav-list', { appearance: 'card' }, d.tables.filter((x) => x.room === r).map((x) => item(t('table_n', { name: x.name }), { button: true, prefix: tile('qr-code', 4), description: x.seats?.length ? t('qr_seats', { n: x.seats.length }) : null, onclick: () => one(x) })))))
      : h('sav-card', empty('armchair', t('no_rooms'), t('no_rooms_text'), primary(t('rooms_edit'), { icon: 'edit', size: 'lg', href: `${v.base}/tables/edit` }))));
  }
  add(box, h('div.page-head', h('div.row.grow.tt', arrow(v.base + '/tables'), title(t('qr_tables'), 1, { subtitle: t('qr_tables_t'), class: 'say' })), d.tables.length ? primary(t('qr_print'), { icon: 'printer', size: 'lg', class: 'fab', onclick: () => { paper(all()); } }) : null),
    d.menuPublic || d.mode ? null : h('sav-alert', { variant: 'warning' }, t('qr_menu_off'), h('div.row.top', btn(t('public_page'), { icon: 'settings', href: v.base + '/menu/public' }))),
    h('sav-card', mode), out, sheet);
  draw();
}
