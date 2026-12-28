/** The own PIN of a person: on a shared device only who knows it can use their name. Nobody has to have one, unless the venue says so. */
import { h, put, btn, dialog, toast } from './ui.js';
import { t } from './i18n.js';

const digits = (label, help) => h('sav-password', { label, help, inputmode: 'numeric', autocomplete: 'off', maxlength: 6, required: true, 'no-meter': true });
const read = (f) => String(f.value || '').trim();

/**
 * p: { has: there is one already, needed: the venue wants it for this person, ask: the one of now is asked first (on a
 * device used by everybody) }. send({ pin, current }) saves it: an empty pin removes it.
 */
export function pinDialog(p, send) {
  const now = p.has && p.ask ? digits(t('pin_now')) : null;
  const pin = digits(t('new_pin'), t('pin_rule'));
  const again = digits(t('pin_again'));
  const save = async (value, done) => { await send({ pin: value, ...(now ? { current: read(now) } : {}) }); toast(t(done)); };
  const box = dialog({
    title: t(p.has ? 'pin_change' : 'pin_set'),
    body: h('div.stack', h('p', t('pin_why')), now, pin, again,
      p.has && !p.needed ? h('div.row', btn(t('remove_pin'), { icon: 'trash', variant: 'danger', appearance: 'ghost', onclick: async () => { await save('', 'pin_removed'); box.hide(); } })) : null),
    actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => { if (read(pin) !== read(again)) throw { code: 'pin_differs' }; await save(read(pin), 'pin_saved'); } }],
  });
}

/** One line that says whether there is a PIN, and leads to it. It changes by itself: what is being written around it stays. */
export function pinRow(p, send) {
  const row = h('div.way');
  const draw = () => put(row, h('div', h('strong', t('my_pin')), h('div.muted.small', t(p.has ? 'pin_on' : p.needed ? 'pin_missing' : 'pin_off'))),
    btn(t(p.has ? 'pin_edit' : 'pin_set'), { icon: 'key', onclick: () => { pinDialog(p, async (x) => { await send(x); p.has = x.pin !== ''; draw(); }); } }));
  draw();
  return row;
}
