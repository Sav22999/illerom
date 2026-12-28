/** One dish of an order: its choices, what is left out, and how many of several equal ones change. */
import { h, btn, chips, chosen, money, stepper } from './ui.js';
import { t } from './i18n.js';

/** What was chosen and what is left out, in words. A line that has not been sent has [group, choice]; one that has been has its prices too. */
export const choicesOf = (l) => (l.options || []).map((x) => (Array.isArray(x) ? x[1] : x.name));
/** “Senza grana”, but “Senza Grana Padano” as it was written. */
const without = (x) => t('without_n', { x: /^\p{Lu}\P{Lu}*$/u.test(x) ? x[0].toLowerCase() + x.slice(1) : x });
export const outOf = (l) => (l.leftOut || []).map(without);
export const described = (l) => [...choicesOf(l), ...outOf(l)].join(' · ');
/** The same under the name of the dish, where it is prepared or served: what is left out must be noticed. */
export const changesOf = (l) => [choicesOf(l).length ? h('small', choicesOf(l).join(' · ')) : null, outOf(l).length ? h('small.note', outOf(l).join(' · ')) : null];
/** The name with its differences, where dishes are counted: two lines of the same dish have to be told apart. */
export const named = (l) => [l.name, described(l) || l.note ? h('small.muted.block', [described(l), l.note].filter(Boolean).join(' · ')) : null];

export const priceOf = (i, options) => i.price + options.reduce((s, [g, c]) => s + (i.options.find((x) => x.name === g)?.choices.find((x) => x.name === c)?.price || 0), 0);

/** A dish already ordered, as it can be changed: what it had keeps the price it had, also when it is no longer on the menu (the API does the same). */
export function asOrdered(i, l) {
  const options = (i?.options || []).map((g) => ({ ...g, choices: g.choices.map((c) => ({ ...c })) }));
  let price = l.full ?? l.price;
  for (const had of l.options) {
    price -= had.price;
    let g = options.find((x) => x.name === had.group);
    if (!g) options.push(g = { name: had.group, many: true, required: false, choices: [] });
    const c = g.choices.find((x) => x.name === had.name);
    if (c) c.price = had.price; else g.choices.push({ name: had.name, price: had.price });
  }
  return { name: l.name, price, options, ingredients: [...new Set([...(i?.ingredients || []), ...l.leftOut])] };
}

/** The fields of a dish: a group of buttons for each choice, and one for what can be left out. */
export function dishFields(i, x, cur, tell) {
  const pairs = (x.options || []).map((o) => (Array.isArray(o) ? o : [o.group, o.name]));
  const groups = i.options.map((g) => {
    const mine = pairs.filter(([n]) => n === g.name).map(([, c]) => c);
    const label = (c) => c.name + (c.price ? ` +${money(c.price, cur)}` : '');
    const f = g.many ? h('sav-chip-group', { 'aria-label': g.name, multiple: true }, g.choices.map((c) => h('sav-chip', { value: c.name, size: 'lg', selected: mine.includes(c.name) }, label(c)))) : h('sav-chip-group', { 'aria-label': g.name, value: mine[0] || '', required: g.required }, g.choices.map((c) => h('sav-chip', { value: c.name, size: 'lg' }, label(c))));
    f.addEventListener('change', () => requestAnimationFrame(tell));
    return { g, f, read: () => g.choices.filter((c) => (g.many ? chosen(f) : [String(f.value || '')]).includes(c.name)).map((c) => [g.name, c.name]) };
  });
  const can = i.ingredients || [];
  const out = can.length ? h('sav-chip-group', { 'aria-label': t('leave_out'), multiple: true }, can.map((n) => h('sav-chip', { value: n, size: 'lg', variant: 'danger', selected: (x.leftOut || []).includes(n) }))) : null;
  const say = () => { for (const c of out?.children || []) { const n = c.getAttribute('value'); c.textContent = c.hasAttribute('selected') ? without(n) : n; } }; // “No parmesan”: a tick beside “Parmesan” alone would say the opposite
  out?.addEventListener('change', () => requestAnimationFrame(say));
  say();
  const options = () => groups.flatMap((g) => g.read());
  const leftOut = () => (out ? can.filter((n) => chosen(out).includes(n)) : []);
  const before = JSON.stringify([i.options.flatMap((g) => g.choices.filter((c) => pairs.some(([a, b]) => a === g.name && b === c.name)).map((c) => [g.name, c.name])), can.filter((n) => (x.leftOut || []).includes(n))]);
  return {
    parts: [...groups.map(({ g, f }) => h('div.stack.tight', h('strong', g.name), f)), out ? h('div.stack.tight', h('strong', t('leave_out')), out) : null],
    options, leftOut,
    changed: () => JSON.stringify([options(), leftOut()]) !== before,
  };
}

/** Of several equal dishes, how many change: all of them (0), one, or some. */
export function howMany(n, left, tell) {
  const which = h('sav-chip-group', { 'aria-label': t('which_change'), value: 'all', required: true }, h('sav-chip', { value: 'all', size: 'lg' }, t('all_n', { n })), h('sav-chip', { value: 'some', size: 'lg' }, t(n > 2 ? 'only_some' : 'only_one')));
  const many = stepper(t('how_many_change'), 1, 1, Math.min(left, n - 1));
  const only = () => (which.value === 'some' ? Math.min(left, n - 1, Math.max(1, Number(many.value) || 1)) : 0);
  const sync = () => { many.hidden = n === 2 || which.value !== 'some'; tell(only()); };
  which.addEventListener('change', sync);
  many.addEventListener('change', sync);
  many.addEventListener('input', sync);
  many.hidden = true;
  return { box: h('div.stack.tight', h('strong', t('which_change')), which, many), only };
}
