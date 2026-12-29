/**
 * The menu of a venue: the list with what has run out (all the staff), the pages of a dish and of the public menu (who may
 * edit). Used by the app with an account and by the shared devices: `v` is where we are ({id, base, can, currency, …}).
 */
import { h, put, add, icon, btn, primary, dialog, ask, title, item, badge, empty, field, select, toast, fail, go, money, priceField, chips, chosen, toggle, iconBtn, searchField, same, plain, loc, watch, langIn } from './ui.js';
import { timesText } from './times.js';
import { t, getLang, has } from './i18n.js';
import { code, tag } from './lang.js';
import { specialCard } from './special.js';
import { api } from './store.js';
import { route } from './app.js';
import { qrSvg } from './qr.js';

export const ALLERGENS = ['gluten', 'crustaceans', 'eggs', 'fish', 'peanuts', 'soy', 'milk', 'nuts', 'celery', 'mustard', 'sesame', 'sulphites', 'lupin', 'molluscs'];
const TAGS = ['vegetarian', 'vegan', 'spicy', 'frozen', 'homemade', 'new'];
const STATIONS = ['kitchen', 'bar', 'none'];
const LANGS = ['bg', 'cs', 'da', 'de', 'el', 'en', 'es', 'et', 'fi', 'fr', 'ga', 'hr', 'hu', 'it', 'ja', 'lt', 'lv', 'mt', 'nl', 'no', 'pl', 'pt', 'ro', 'sk', 'sl', 'sq', 'sv', 'tr', 'uk', 'zh'];
const langName = (l) => { const x = new Intl.DisplayNames([getLang()], { type: 'language' }).of(l); return x[0].toUpperCase() + x.slice(1); };
export const count = (n) => (n === 1 ? t('one_dish') : t('n_dishes', { n }));
export const thumb = (i) => (i.image ? h('img.thumb', { src: '../' + i.image, alt: '', loading: 'lazy', width: 56, height: 56 }) : h('span.thumb.none', { 'aria-hidden': 'true' }, icon('utensils')));
export const stockBadge = (i) => (i.soldOut ? badge(t(i.soldOut === 'today' ? 'sold_out_today' : 'sold_out_off'), 'danger') : null);
let copied = null; // the dish being duplicated

export async function page(box, v, sub, live) {
  const m = await api('menu', null, { venue: v.id });
  if (!live()) return;
  const edit = v.can.includes('menu.edit') && v.status === 'active';
  if (!sub) return list(box, v, m, edit);
  if (!edit) throw { code: 'not_found' };
  if (sub === 'public') return publicPage(box, v, m);
  if (/^new/.test(sub)) { const from = sub === 'new-copy' ? copied : null; return editor(box, v, m, null, from, Number(sub.slice(4)) || 0); }
  const i = m.items.find((x) => String(x.id) === sub);
  if (!i) throw { code: 'not_found' };
  editor(box, v, m, i);
}

// ------------------------------------------------------------------ the list

function list(box, v, m, edit) {
  const base = v.base + '/menu';
  let words = '', cat = '';
  const out = h('div.stack.big');
  const row = (i) => h('div.dish' + (i.soldOut || !i.active ? '.faded' : ''),
    h('button.dish-main', { type: 'button', onclick: () => (edit ? go(`${base}/${i.id}`) : stock(v, i, m, draw)) }, thumb(i),
      h('span.dish-t', h('strong', i.name), i.description ? h('span.muted.small.clamp', i.description) : null,
        h('span.badges', stockBadge(i), i.times && !alike(i.times, m.categories.find((c) => c.id === i.category).times) ? badge([icon('clock'), ' ', i.times.length ? timesText(i.times, getLang()) : t('times_always')]) : null, !i.active ? badge(t('not_on_sale')) : !i.public || !m.categories.find((c) => c.id === i.category).public ? badge(t('staff_only')) : null)),
      h('span.dish-p', money(i.price, v.currency))),
    i.active ? btn(null, { icon: i.soldOut ? 'undo' : 'ban', label: t('stock_button', { name: i.name }), title: t('stock_of'), appearance: 'ghost', size: 'lg', onclick: () => { stock(v, i, m, draw); } }) : null);
  const draw = () => {
    const shown = m.categories.filter((c) => !cat || String(c.id) === cat).map((c) => [c, m.items.filter((i) => i.category === c.id && (!words || same(i.name + ' ' + i.description).includes(words)))]).filter(([, x]) => x.length || !words);
    put(out, shown.length ? shown.map(([c, dishes]) => h('section.stack.tight', { 'aria-label': c.name },
      h('div.row', h('sav-heading', { level: 2, size: 4, subtitle: [c.description, c.times ? t('times_only', { when: timesText(c.times, getLang()) }) : '', c.public ? '' : t('staff_only')].filter(Boolean).join(' · ') || null }, c.name),
        edit ? [iconBtn('edit', `${t('category')}: ${c.name}`, () => { categoryBox(v, m, c); }), iconBtn('plus', `${t('add_dish')}: ${c.name}`, () => { go(`${base}/new-${c.id}`); })] : null),
      dishes.length ? h('div.dishes', dishes.map(row)) : h('p.muted.small', t('no_dishes_here')))) : h('p.muted', t('nothing_found')));
  };
  const online = m.page?.public;
  add(box, h('div.page-head', title(t('menu'), 1, { subtitle: edit ? t(online ? 'menu_public_t' : 'menu_private_t') : t('menu_t') }),
    edit ? h('div.row.wrap', btn(t('public_page'), { icon: 'qr-code', size: 'lg', href: `${base}/public` }), m.categories.length ? primary(t('add_dish'), { icon: 'plus', size: 'lg', href: `${base}/new` }) : null) : null));
  if (!m.categories.length) { add(box, h('sav-card', empty('utensils', t('no_dishes'), t(edit ? 'no_dishes_text' : 'no_dishes_staff'), edit ? primary(t('add_category'), { icon: 'plus', size: 'lg', onclick: () => { categoryBox(v, m, null); } }) : null))); return; }
  const pick = h('sav-chip-group.scroll', { 'aria-label': t('categories'), value: '' }, h('sav-chip', { value: '', size: 'lg' }, t('all')), m.categories.map((c) => h('sav-chip', { value: c.id, size: 'lg' }, c.name)));
  pick.addEventListener('change', () => { cat = String(pick.value || ''); draw(); });
  add(box, h('div.stack.tight', searchField(t('find_dish'), (x) => { words = same(x); draw(); }), pick), out,
    edit ? h('div.row.wrap', btn(t('add_category'), { icon: 'plus', onclick: () => { categoryBox(v, m, null); } }), m.categories.length > 1 ? btn(t('categories'), { icon: 'list', onclick: () => { sorter(v, t('categories'), 'categories', m.categories); } }) : null) : null);
  draw();
  watch(box, async () => {
    const n = await api('menu', null, { venue: v.id, rev: m.rev });
    if (n.same) return false;
    const names = (x) => JSON.stringify(x.categories.map((c) => [c.id, c.name]));
    if (names(n) !== names(m)) { go(base); return true; } // the page again
    Object.assign(m, n);
    draw();
    return true;
  });
}

/** Is it available? One tap for everybody who works. */
export function stock(v, i, m, done) {
  const hide = toggle(t('hide_it'), i.soldOut ? i.soldOutHide : m.soldOutHide, t('hide_it_help'));
  const edit = v.can.includes('menu.edit');
  const set = async (soldOut) => { Object.assign(i, (await api('item.stock', { venue: v.id, id: i.id, soldOut, hide: !!hide.checked })).item); d.hide(); toast(`${i.name}: ${soldOut ? t(soldOut === 'today' ? 'sold_out_today' : 'sold_out_off') : t('available')}`); done?.(); };
  const choice = (value, ic, color, k) => item(t({ null: 'available', today: 'sold_out_today', off: 'sold_out_off' }[value]), { button: true, description: t(k), prefix: h('span.tile.c' + color, { 'aria-hidden': 'true' }, icon(ic)), suffix: String(i.soldOut) === String(value) ? icon('check') : null, onclick: () => set(value === 'null' ? null : value).catch(fail) });
  const d = dialog({ title: i.name, body: h('div.stack', h('sav-list', choice('null', 'check', 3, 'available_t'), choice('today', 'clock', 2, 'today_t'), choice('off', 'ban', 1, 'off_t')), i.public ? hide : null, edit ? btn(t('edit_dish'), { icon: 'edit', appearance: 'ghost', href: `${v.base}/menu/${i.id}`, onclick: () => { d.hide(); } }) : null), actions: [{ label: t('close') }] });
}

/** Changes the order by dragging, or with the keyboard. */
function sorter(v, heading, what, rows) {
  const s = h('sav-sortable', { grip: true, handle: 'grip' }, rows.map((c) => h('div.sort', { 'data-id': c.id }, c.name)));
  dialog({ title: heading, body: h('div.stack', h('p.muted.small', t('sort_help')), s), actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => { await api('menu.sort', { venue: v.id, [what]: [...s.querySelectorAll('[data-id]')].map((x) => Number(x.dataset.id)) }); toast(t('saved')); route(); } }] });
}

const rateName = (r) => (r ? `${r.name} ${new Intl.NumberFormat(loc()).format(r.rate)}%` : t('no_rate'));
const mainRate = (m) => m.taxes.find((r) => r.main) || null;
const categoryRate = (m, id) => m.taxes.find((r) => r.id === m.categories.find((c) => String(c.id) === String(id))?.tax) || mainRate(m);
const taxSelect = (m, value, first) => select(t('tax'), String(value || 0), [['0', first()], ...m.taxes.map((r) => [String(r.id), rateName(r)])]);

const alike = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);

/** When a dish, or everything in a category, can be ordered. A dish can also follow its category: then it says what that means. */
function timesEditor(value, ofCategory = null) {
  const spans = (value || []).map((x) => ({ ...x, days: [...x.days] }));
  const what = select(t(ofCategory ? 'times' : 'times_t'), value?.length ? 'some' : ofCategory && !value ? 'category' : 'always', [ofCategory ? ['category', t('times_category')] : null, ['always', t('times_always')], ['some', t('times_some')]].filter(Boolean));
  const list = h('div.stack'), help = h('p.muted.small');
  const days = Array.from({ length: 7 }, (_, n) => [String(n), new Intl.DateTimeFormat(getLang(), { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + n)))]);
  const time = (label, s, k) => { const f = h('sav-time-picker', { label, value: s[k], step: 15, 'sheet-on-mobile': true }); f.addEventListener('change', () => { s[k] = f.value; }); return f; };
  const draw = () => {
    if (what.value === 'some' && !spans.length) spans.push({ days: [0, 1, 2, 3, 4, 5, 6], from: '12:00', to: '15:00' });
    list.hidden = what.value !== 'some';
    put(list, spans.map((s, n) => { const on = chips(t('days'), s.days.map(String), days); on.addEventListener('change', () => { s.days = chosen(on).map(Number).sort(); }); return h('fieldset.group', on, h('div.span', time(t('from'), s, 'from'), time(t('to'), s, 'to'), spans.length > 1 ? iconBtn('x', t('remove'), () => { spans.splice(n, 1); draw(); }) : null)); }),
      spans.length < 6 ? h('div.row', btn(t('add_hours'), { icon: 'plus', onclick: () => { spans.push({ days: [...spans.at(-1).days], from: '19:00', to: '23:00' }); draw(); } })) : null);
    const c = what.value === 'category' ? ofCategory() : null;
    help.textContent = c ? (c.times ? t('times_only', { when: timesText(c.times, getLang()) }) : t('times_category_always')) : t(what.value === 'some' ? 'times_help' : 'times_always_t');
  };
  what.addEventListener('change', draw);
  draw();
  return { box: h('div.stack.tight', what, help, list), draw, read: () => ({ category: null, always: [], some: spans })[what.value] };
}

function categoryBox(v, m, c) {
  const lang2 = m.page.lang2;
  const f = {
    name: field(t('cat_name'), c?.name, { maxlength: 80, required: true, autocomplete: 'off' }), description: field(t('description'), c?.description, { maxlength: 300 }),
    name2: field(t('in_lang', { field: t('name'), lang: langIn(lang2 || 'en') }), c?.name2, { maxlength: 80, autocomplete: 'off' }), description2: field(t('in_lang', { field: t('description'), lang: langIn(lang2 || 'en') }), c?.description2, { maxlength: 300 }),
    station: select(t('prepared_by'), c?.station || 'kitchen', STATIONS.map((x) => [x, t('st_' + x)])), course: select(t('course'), String(c?.course || 1), [1, 2, 3, 4, 5].map((n) => [String(n), t('course_n', { n })])),
  };
  const tax = m.taxes.length ? taxSelect(m, c?.tax, () => t('as_venue', { rate: rateName(mainRate(m)) })) : null;
  const pub = toggle(t('on_public'), c?.public !== false, t('on_public_help'));
  const mine = c ? m.items.filter((i) => i.category === c.id) : [], times = timesEditor(c?.times);
  const d = dialog({
    title: c ? c.name : t('new_category'), width: '34rem',
    body: h('div.stack', f.name, f.description, lang2 ? [f.name2, f.description2] : null, h('div.two', f.station, f.course), tax, pub, times.box, c ? h('div.row.wrap', mine.length > 1 ? btn(t('sort_dishes'), { icon: 'list', onclick: () => { d.hide(); sorter(v, c.name, 'items', mine); } }) : null,
      btn(t('delete_category'), { icon: 'trash', variant: 'danger', appearance: 'ghost', onclick: () => { d.hide(); ask(t('delete_dish_q', { name: c.name }), mine.length ? t('delete_category_text', { n: mine.length }) : t('delete_dish_text'), t('delete_category'), async () => { await api('category.delete', { venue: v.id, id: c.id }); route(); }, { danger: true }); } })) : null),
    actions: [{ label: t('cancel') }, { label: t(c ? 'save' : 'add'), primary: true, run: async () => { await api('category.save', { venue: v.id, id: c?.id, ...Object.fromEntries(Object.entries(f).map(([k, x]) => [k, x.value])), course: Number(f.course.value), tax: tax ? Number(tax.value) || null : c?.tax, public: !!pub.checked, times: times.read() }); toast(t('saved')); route(); } }],
  });
}

// ------------------------------------------------------------------ one dish

/** The photo is made smaller here already, so that it leaves quickly also from a phone. */
async function shrink(file) {
  let im;
  try { im = await createImageBitmap(file); } catch { throw { code: 'image_invalid' }; }
  const k = Math.min(1, 1600 / Math.max(im.width, im.height));
  const c = h('canvas', { width: Math.round(im.width * k), height: Math.round(im.height * k) });
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.88);
}

function editor(box, v, m, i, from = null, category = 0) {
  if (!m.categories.length) { go(v.base + '/menu'); return; }
  const x = i || from || {};
  const lang2 = m.page.lang2;
  const back = () => go(v.base + '/menu');
  const name = field(t('dish_name'), from ? t('copy_of', { name: x.name }) : x.name, { maxlength: 100, required: true, autocomplete: 'off' });
  const price = priceField(t(m.taxes.length ? 'price_gross' : 'price'), x.price, v.currency, { required: true });
  const cat = select(t('category'), String(x.category || category || m.categories[0].id), m.categories.map((c) => [String(c.id), c.name]));
  // the tax: the price is always the one the customer pays; written without tax, it is worked out
  const rates = m.taxes;
  const tax = rates.length ? taxSelect(m, x.tax, () => t('as_category', { rate: rateName(categoryRate(m, cat.value)) })) : null;
  const net = rates.length ? priceField(t('price_net'), null, v.currency) : null;
  const taxSays = h('p.muted.small', { role: 'status' });
  if (tax) {
    let from = price; // the one written last stays, the other follows
    const rate = () => rates.find((r) => String(r.id) === String(tax.value))?.rate ?? categoryRate(m, cat.value)?.rate ?? null;
    const follow = () => {
      const k = 1 + (rate() ?? 0) / 100;
      let gross = null;
      try {
        if (String(from.value).trim() !== '') { const n = from.cents; gross = from === price ? n : Math.round(n * k); const other = from === price ? net : price; other.value = plain(from === price ? Math.round(n / k) : gross, v.currency); }
      } catch { /* being written */ }
      taxSays.textContent = rate() === null ? t('no_rate_yet') : gross === null ? '' : t('tax_says', { rate: rateName(rates.find((r) => String(r.id) === String(tax.value)) || categoryRate(m, cat.value)), amount: money(gross - Math.round(gross / k), v.currency) });
    };
    price.addEventListener('input', () => { from = price; follow(); });
    net.addEventListener('input', () => { from = net; follow(); });
    tax.addEventListener('change', follow);
    cat.addEventListener('change', () => { tax.querySelector('option').textContent = t('as_category', { rate: rateName(categoryRate(m, cat.value)) }); follow(); });
    follow();
  }
  const text = (label, value) => h('sav-textarea', { label, value: value || '', maxlength: 500, rows: 2 });
  const description = text(t('description'), x.description);
  description.setAttribute('help', t('description_help'));
  const name2 = lang2 ? field(t('in_lang', { field: t('dish_name'), lang: langIn(lang2) }), x.name2, { maxlength: 100, autocomplete: 'off' }) : null;
  const description2 = lang2 ? text(t('in_lang', { field: t('description'), lang: langIn(lang2) }), x.description2) : null;
  const al = chips(t('allergens'), x.allergens || [], ALLERGENS.map((a) => [a, t('al_' + a)]));
  const none = toggle(t('allergens_none'), x.allergensOk && !x.allergens?.length, t('allergens_none_help'));
  const sync = () => { none.hidden = chosen(al).length > 0; };
  al.addEventListener('change', sync);
  sync();
  const tags = chips(t('tags'), x.tags || [], TAGS.map((a) => [a, t('tag_' + a)]));
  const pub = toggle(t('on_public'), x.public !== false, t('on_public_help'));
  const times = timesEditor(x.times, () => m.categories.find((c) => String(c.id) === String(cat.value)));
  cat.addEventListener('change', times.draw);
  const active = toggle(t('on_sale'), x.active !== false, t('on_sale_help'));
  const groups = optionsEditor(x.options || [], v.currency);
  const parts = h('sav-chip-input', { label: t('ingredients'), help: t('ingredients_help'), placeholder: t('ingredients_ph'), 'max-terms': 30, value: (x.ingredients || []).join(',') });
  const fromText = btn(t('from_description'), { icon: 'copy', onclick: () => { parts.value = [...new Set([...parts.terms, ...listed(description.value)])].slice(0, 30); } });
  const offer = () => { fromText.hidden = !listed(description.value).length; };
  description.addEventListener('input', offer);
  offer();

  // the photo: undefined = as it is, '' = taken away, data: = a new one
  let photo;
  const pic = h('div.stack.tight');
  const drawPic = () => {
    const src = photo !== undefined ? photo : i?.image ? '../' + i.image : '';
    const drop = h('sav-dropzone', { accept: 'image/jpeg,image/png,image/webp', label: t('photo_drop'), help: t('photo_help') });
    drop.addEventListener('change', async () => { const f = drop.files?.[0]; if (!f) return; try { photo = await shrink(f); drawPic(); } catch (e) { fail(e); drawPic(); } });
    put(pic, src ? [h('img.photo', { src, alt: t('photo') }), h('div.row', btn(t('photo_remove'), { icon: 'trash', appearance: 'ghost', onclick: () => { photo = i?.image ? '' : undefined; if (i?.image) i.image = null; drawPic(); } }))] : drop);
  };
  const had = i?.image;
  drawPic();

  const save = async () => {
    const { id } = await api('item.save', { venue: v.id, id: i?.id, category: Number(cat.value), name: name.value, price: price.cents, tax: tax ? Number(tax.value) || null : x.tax, description: description.value, name2: name2?.value ?? x.name2 ?? '', description2: description2?.value ?? x.description2 ?? '', allergens: chosen(al), allergensOk: !!none.checked, tags: chosen(tags), options: groups.read(), ingredients: parts.terms, public: !!pub.checked, active: !!active.checked, times: times.read() });
    if (photo || (photo === '' && had)) await api('item.image', { venue: v.id, id, image: photo });
    toast(t('saved'));
    back();
  };
  document.title = `${i ? i.name : t('new_dish')} · OpenBistro`;
  const card = (head, ...kids) => h('sav-card', h('div.stack', head, kids));
  add(box, h('div.form.stack.big', h('div.row', iconBtn('arrow-left', t('back'), back), title(i ? i.name : t('new_dish'), 1)),
    card(null, name, h('div.two', price, cat), description, name2, description2),
    tax ? card(title(t('taxes'), 2, { subtitle: t('taxes_dish') }), h('div.two', net, tax), taxSays) : null,
    card(title(t('photo')), pic),
    card(title(t('allergens'), 2, { subtitle: t('allergens_help') }), al, none),
    card(title(t('tags')), tags),
    card(title(t('options'), 2, { subtitle: t('options_help') }), groups.box),
    card(title(t('ingredients_t')), parts, h('div.row', fromText)),
    card(title(t('times_t')), times.box),
    card(title(t('visibility')), pub, active),
    i ? h('div.row.wrap', btn(t('duplicate'), { icon: 'copy', onclick: () => { copied = { ...i }; go(v.base + '/menu/new-copy'); } }), btn(t('delete_dish'), { icon: 'trash', variant: 'danger', onclick: () => { ask(t('delete_dish_q', { name: i.name }), t('delete_dish_text'), t('delete_dish'), async () => { await api('item.delete', { venue: v.id, id: i.id }); toast(t('dish_deleted')); back(); }, { danger: true }); } })) : null,
    h('div.row.end.bar', btn(t('cancel'), { size: 'lg', onclick: back }), primary(t('save'), { size: 'lg', onclick: save }))));
}

/** The ingredients that a description names, when it is a list: “butter, sage and parmesan”. */
export function listed(text) {
  const all = String(text || '').split(/[,;·\n]|\s(?:e|and|con|with)\s/i).map((x) => x.trim().replace(/[.:]+$/, '')).filter((x) => x && x.length <= 40);
  return all.length > 1 ? all.map((x) => x[0].toUpperCase() + x.slice(1)) : [];
}

/** Groups of choices: a size (one of them), additions (as many as they like), each with what it adds to the price. */
function optionsEditor(start, cur) {
  const out = h('div.stack');
  const groups = [];
  const drop = (g) => { groups.splice(groups.indexOf(g), 1); g.box.remove(); };
  const choice = (g, c = {}) => {
    const r = { name: field(t('choice'), c.name, { maxlength: 60, autocomplete: 'off' }), price: priceField(t('choice_price'), c.price || 0, cur) };
    r.box = h('div.choice', r.name, r.price, iconBtn('x', t('remove'), () => { g.rows.splice(g.rows.indexOf(r), 1); r.box.remove(); }));
    g.rows.push(r);
    g.list.append(r.box);
    return r;
  };
  const group = (o = {}) => {
    const g = { rows: [], list: h('div.stack.tight') };
    g.name = field(t('group_name'), o.name, { maxlength: 60, placeholder: t('group_name_ph'), autocomplete: 'off' });
    g.many = select(t('group_kind'), o.many ? 'many' : 'one', [['one', t('group_one')], ['many', t('group_many')]]);
    g.required = toggle(t('group_required'), o.required);
    const sync = () => { g.required.hidden = g.many.value === 'many'; };
    g.many.addEventListener('change', sync);
    sync();
    g.box = h('fieldset.group', h('div.two', g.name, g.many), g.required, g.list, h('div.row.wrap', btn(t('add_choice'), { icon: 'plus', onclick: () => { choice(g).name.focus(); } }), btn(t('remove_group'), { icon: 'trash', onclick: () => { drop(g); } })));
    (o.choices || [{}, {}]).forEach((c) => choice(g, c));
    groups.push(g);
    out.append(g.box);
    return g;
  };
  start.forEach(group);
  return {
    box: h('div.stack', out, h('div.row', btn(t('add_group'), { icon: 'plus', onclick: () => { group().name.focus(); } }))),
    read: () => groups.map((g) => ({ name: g.name.value, many: g.many.value === 'many', required: !!g.required.checked, choices: g.rows.filter((r) => String(r.name.value).trim()).map((r) => ({ name: r.name.value, price: r.price.cents })) })),
  };
}

// ------------------------------------------------------------------ the public page

const dayName = (n) => { const s = new Intl.DateTimeFormat(getLang(), { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + n))); return s[0].toUpperCase() + s.slice(1); };
function hoursEditor(hours) {
  const days = hours.map((x) => x.map((s) => [...s]));
  const box = h('div.hours');
  const time = (label, s, k) => { const f = h('sav-time-picker', { label, value: s[k], step: 15, 'sheet-on-mobile': true }); f.addEventListener('change', () => { s[k] = f.value; }); return f; };
  const draw = () => put(box, days.map((d, n) => h('div.day', h('strong', dayName(n)), h('div.stack.tight', d.length ? d.map((s, k) => h('div.span', time(t('from'), s, 0), time(t('to'), s, 1), iconBtn('x', t('remove'), () => { d.splice(k, 1); draw(); }))) : h('span.muted', t('closed_day')),
    h('div.row.wrap', d.length < 3 ? btn(t('add_hours'), { icon: 'plus', size: 'sm', appearance: 'ghost', onclick: () => { d.push(d.length ? ['19:00', '23:00'] : ['12:00', '15:00']); draw(); } }) : null, n && !d.length && days[n - 1].length ? btn(t('copy_hours'), { icon: 'copy', size: 'sm', appearance: 'ghost', onclick: () => { days[n] = days[n - 1].map((s) => [...s]); draw(); } }) : null)))));
  draw();
  return { box, read: () => days };
}

/** Saves a text or a picture made here. */
export function download(name, blob) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
export function qrButtons(url, name) {
  const svg = qrSvg(url, { size: 1024 });
  const png = () => new Promise((ok, no) => { const im = new Image(); im.onload = () => { const c = h('canvas', { width: 1024, height: 1024 }); c.getContext('2d').drawImage(im, 0, 0, 1024, 1024); c.toBlob((b) => { download(name + '.png', b); ok(); }, 'image/png'); }; im.onerror = () => no(new Error('svg')); im.src = 'data:image/svg+xml,' + encodeURIComponent(svg); });
  return [btn(t('qr_png'), { icon: 'download', onclick: png }), btn(t('qr_svg'), { icon: 'printer', onclick: () => { download(name + '.svg', new Blob([svg], { type: 'image/svg+xml' })); } })];
}
export const qrPicture = (url, alt) => h('img.qr', { src: 'data:image/svg+xml,' + encodeURIComponent(qrSvg(url)), alt, width: 220, height: 220 });

function publicPage(box, v, m) {
  const p = m.page;
  const root = new URL('../m/', location.href).href;
  const on = toggle(t('page_on'), p.public, t('page_on_help'));
  const index = toggle(t('page_index'), p.index, t('page_index_help'));
  const slug = field(t('page_address'), p.suggested, { maxlength: 60, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', help: p.slug ? t('page_address_help') : root });
  const about = h('sav-textarea', { label: t('about_venue'), help: t('about_help'), value: p.about, maxlength: 400, rows: 3 });
  const languages = (label, value, o) => h('sav-language-choice', { label, value: tag(value), include: LANGS.map(tag).join(','), 'no-code': true, 'sheet-on-mobile': true, ...o });
  const lang = languages(t('menu_lang'), p.lang);
  const lang2 = languages(t('menu_lang2'), p.lang2, { clearable: true, placeholder: t('none_f'), help: t('menu_lang2_help') });
  const out = h('sav-radio-group', { label: t('when_out'), value: p.soldOutHide ? 'hide' : 'grey', help: t('when_out_help') }, h('sav-radio', { value: 'grey' }, t('out_grey')), h('sav-radio', { value: 'hide' }, t('out_hide')));
  const hours = hoursEditor(p.hours);
  const save = async () => {
    const d = await api('menu.settings', { venue: v.id, public: !!on.checked, index: !!index.checked, slug: slug.value, about: about.value, lang: code(lang.value), lang2: code(lang2.value), soldOutHide: out.value === 'hide', hours: hours.read() });
    toast(t(d.page.public && !p.public ? 'page_saved_on' : 'saved'));
    route();
  };
  const back = () => go(v.base + '/menu');
  add(box, h('div.form.stack.big', h('div.row', iconBtn('arrow-left', t('back'), back), title(t('public_page'), 1, { subtitle: t('page_text') })),
    h('sav-card', h('div.stack', on, index, slug, about)),
    p.slug ? h('sav-card', h('div.qr-row', qrPicture(p.url, t('qr_title')), h('div.stack', title(t('qr_title'), 2, { subtitle: t('qr_text') }), h('div.copy', h('code', p.url), h('sav-copy-button', { value: p.url, label: t('copy_link') })),
      h('div.row.wrap', p.public ? btn(t('open_page'), { icon: 'external', href: p.url, target: '_blank' }) : null, qrButtons(p.url, p.slug)), p.public ? null : h('p.muted.small', t('page_off_note'))))) : null,
    h('sav-card', h('div.stack', title(t('langs')), h('div.two', lang, lang2))),
    h('sav-card', h('div.stack', out)),
    h('sav-card', h('div.stack', title(t('hours'), 2, { subtitle: t('hours_help') }), hours.box)),
    specialCard(v, p.special),
    h('div.row.end.bar', btn(t('cancel'), { size: 'lg', onclick: back }), primary(t('save'), { size: 'lg', onclick: save }))));
}
