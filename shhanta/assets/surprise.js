/**
 * The name drawn, on a screen of its own (the installed app): a parcel to scratch off, and under it the name. Nothing of it is
 * left on the page of the group: it closes with its button, a step back, or when the app goes to the background, where its last
 * picture is seen among the open apps.
 */
import { h, put, btn, primary, icon, money } from './ui.js';
import { t } from './i18n.js';
import { scratch } from './scratch.js';
import { layer } from './nav.js';

const NIGHT = '#0a3b2a'; // as the top of .surprise: the shell of the app takes the colour behind the clock from the page
const PAPERS = ['#ffd66b', '#c4201f', '#ffffff', '#4cc48c', '#fff3d6'];

/** g: the group, with givesTo; again: the parcel was already opened once; fresh: the draw has just been made here. */
export function surprise(g, { again = false, fresh = false, onOpen, onClose } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const theme = document.querySelector('meta[name="theme-color"]'), was = theme.content;
  const letters = [...g.givesTo].length;
  const name = h('div.unwrapped', { role: 'status' }, h('span', t('give_to')), h('strong.who', { style: `--n:${letters}` }, g.givesTo), g.budget === null ? null : h('span', `${t('budget')}: ${money(g.budget)}`));
  const say = h('p.surprise-s', { role: 'status' }, t('scratch_hint'));
  const bow = h('span.bow', { 'aria-hidden': 'true' });
  const box = scratch(name, { label: t('scratch_label'), hint: t('scratch_here'), big: true, done: 0.4, onOpen: () => {
    onOpen?.();
    say.textContent = t('shh');
    d.classList.add('found');
    const hide = primary(t('hide'), { icon: 'eye-off', block: true, size: 'lg', onclick: () => { close(); } });
    put(foot, hide);
    if (byButton) hide.focus();
    if (!calm) burst(stage);
  } });
  let byButton = false;
  const all = btn(t(again ? 'show_name' : 'reveal_all'), { icon: again ? 'eye' : 'gift', block: true, size: 'lg', onclick: () => { byButton = true; box.open(); } });
  const foot = h('div.surprise-f', all);
  const stage = h('div.surprise-p', { class: fresh ? 'fresh' : null }, box, bow);
  const d = h('dialog.surprise', { 'aria-label': t('secret_title'), tabindex: '-1' },
    h('div.snow', { 'aria-hidden': 'true' }, Array.from({ length: 16 }, (_, i) => h('i', { style: `--x:${(i * 61) % 100}%;--s:${5 + (i * 7) % 8}px;--d:${9 + (i * 5) % 9}s;--w:-${(i * 13) % 17}s;--y:${(i * 37) % 100}%` }))),
    h('header', h('div', h('span.first-g', g.name), h('h2', t(fresh ? 'fresh_title' : 'secret_title'))), h('button.surprise-x', { type: 'button', 'aria-label': t('close'), onclick: () => close() }, icon('x'))),
    stage, h('div.surprise-b', say, foot));

  let over = () => {}, closed = false;
  const away = () => { if (document.hidden && d.classList.contains('found')) close(true); };
  function close(now = false) {
    if (closed) return;
    closed = true;
    over();
    document.removeEventListener('visibilitychange', away);
    document.body.style.removeProperty('background-color');
    theme.content = was;
    const end = () => { d.close(); d.remove(); onClose?.(); };
    if (now === true || calm) end(); else d.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(24px)' }], { duration: 160, easing: 'ease-in' }).finished.then(end, end);
  }
  d.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  document.addEventListener('visibilitychange', away);
  document.body.append(d);
  document.body.style.backgroundColor = theme.content = NIGHT;
  d.showModal();
  d.focus({ preventScroll: true });
  over = layer(close, d);
}

/** Bits of paper all around, leaning like everything else here. */
function burst(stage) {
  const all = h('div.burst', { 'aria-hidden': 'true' });
  stage.append(all);
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * 2 * Math.PI, far = 130 + Math.random() * 150, size = 7 + Math.random() * 9;
    const bit = h('i', { style: `width:${size}px;height:${size}px;background:${PAPERS[i % PAPERS.length]}` });
    all.append(bit);
    const x = Math.cos(a) * far, y = Math.sin(a) * far, turn = Math.random() * 540 - 270;
    bit.animate([{ transform: 'translate(0,0) rotate(10deg)', opacity: 1 }, { transform: `translate(${x}px,${y}px) rotate(${turn}deg)`, opacity: 1, offset: 0.55 }, { transform: `translate(${x * 1.1}px,${y + 160}px) rotate(${turn * 1.6}deg)`, opacity: 0 }],
      { duration: 1300 + Math.random() * 600, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'both' });
  }
  setTimeout(() => all.remove(), 2100);
}
