/** A discount on one dish, or the dish offered: it stays on the bill, with the price it would have had. */
import { h, dialog, field, select, stepper, money, plain, cents } from './ui.js';
import { t } from './i18n.js';
import { api } from './store.js';

/** What the bill says of a dish that costs less: "Offered", "−10%", with the reason. */
export function cutText(l, cur) {
  if (l.full === null) return null;
  const what = l.cut === 'gift' ? t('offered') : l.cut === 'percent' ? `−${Math.round(100 - (l.price / (l.full || 1)) * 100)}%` : t('off_each', { amount: money(l.full - l.price, cur) });
  return l.cutReason ? `${what} · ${l.cutReason}` : what;
}
/** The price of a line, with the old one crossed out. */
export const linePrice = (l, cur) => (l.full === null ? money(l.price * l.qty, cur) : [h('s.muted', { 'aria-label': t('full_price', { amount: money(l.full * l.qty, cur) }) }, money(l.full * l.qty, cur)), ' ', money(l.price * l.qty, cur)]);

export function lineDiscount(v, l, cur, done) {
  const left = l.qty - l.paid;
  const kind = select(t('discount'), l.cut || 'gift', [['gift', t('offer_it'), t('offer_it_t')], ['percent', t('disc_percent')], ['amount', t('disc_amount_each')]]);
  const value = field(t('value'), l.cut === 'percent' ? String(Math.round(100 - (l.price / (l.full || 1)) * 100)) : l.cut === 'amount' ? plain(l.full - l.price, cur) : '', { inputmode: 'decimal', autocomplete: 'off', required: true });
  const many = left > 1 ? stepper(t('how_many_of', { n: left }), left, 1, left) : null;
  const why = field(t('why_optional'), l.cutReason || '', { maxlength: 120, autocomplete: 'off' });
  const draw = () => { value.hidden = kind.value === 'gift'; };
  kind.addEventListener('change', draw);
  draw();
  const send = async (body) => done(await api('line.discount', { venue: v.id, id: l.id, ...body }));
  dialog({ title: l.name, body: h('div.stack', kind, value, many, why), actions: [l.cut ? { label: t('full_price_again'), run: () => send({ kind: '' }) } : { label: t('cancel') }, { label: t('apply'), primary: true, run: async () => {
    const n = kind.value === 'gift' ? 0 : kind.value === 'amount' ? cents(value.value, cur) : Number(String(value.value).replace('%', '').trim());
    if (!Number.isInteger(n) || n < 0 || (kind.value !== 'gift' && !n)) throw { code: 'discount_invalid' };
    await send({ kind: kind.value, value: n, qty: many ? Number(many.value) || 1 : left, reason: why.value });
  } }] });
}
