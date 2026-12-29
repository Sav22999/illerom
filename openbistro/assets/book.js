/** Booking a table from the public page of a venue (m/<address>/book). The page brings its texts with it. */
const main = document.getElementById('book');
const C = JSON.parse(main.dataset.book), T = C.t;
const h = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== false && v !== undefined) n.setAttribute(k, v === true ? '' : v); n.append(...kids.flat().filter((x) => x !== null)); return n; };
await customElements.whenDefined('sav-date-picker');

async function call(route, body, query = {}) {
  let r;
  try {
    r = await fetch(`${C.api}?${new URLSearchParams({ r: route, ...query })}`, { method: body ? 'POST' : 'GET', headers: { 'X-Lang': C.lang, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  } catch { throw { code: 'network' }; }
  const d = await r.json().catch(() => ({ error: 'server' }));
  if (!d.ok) throw { code: d.error || 'server' };
  return d;
}
const words = (e) => T.e[e?.code] || T.e.server;

// ---- one's own booking
const cancel = main.querySelector('[data-cancel]');
if (cancel) {
  const b = h('sav-button', { variant: 'danger', appearance: 'outline', size: 'lg', icon: 'x' }, T.cancel);
  b.addEventListener('click', () => {
    const err = h('sav-alert', { variant: 'danger', hidden: true });
    const no = h('sav-button', { slot: 'footer', appearance: 'outline' }, T.no), yes = h('sav-button', { slot: 'footer', variant: 'danger', appearance: 'solid' }, T.cancel);
    const d = h('sav-dialog', { label: T.cancel_q, 'sheet-on-mobile': true, style: '--width:min(26rem, calc(100vw - 2rem))' }, h('p', {}, T.cancel_t), err, no, yes);
    no.addEventListener('click', () => d.hide());
    yes.addEventListener('click', async () => { if (yes.loading) return; yes.loading = true; try { await call('book.cancel', { token: C.token }); location.reload(); } catch (e) { err.textContent = words(e); err.hidden = false; yes.loading = false; } });
    d.addEventListener('sav-after-hide', (e) => { if (e.target === d) d.remove(); });
    document.body.append(d);
    d.show();
  });
  cancel.replaceWith(b);
}

// ---- a new one
const form = main.querySelector('.book-form');
if (form) {
  let time = '', asked = 0;
  const people = h('sav-number-input', { label: T.people, value: Math.min(2, C.people), min: 1, max: C.people, size: 'lg', help: form.dataset.more });
  const day = h('sav-date-picker', { label: T.day, locale: C.lang === 'en' ? 'en-GB' : C.lang, value: C.first, min: C.today, max: C.last, format: 'full', size: 'lg', required: true, 'sheet-on-mobile': true });
  const times = h('div', { class: 'times', role: 'group', 'aria-label': T.time });
  const name = h('sav-input', { label: T.name, required: true, maxlength: 60, autocomplete: 'name', size: 'lg' });
  const phone = h('sav-input', { label: T.phone, required: true, type: 'tel', inputmode: 'tel', maxlength: 40, autocomplete: 'tel', size: 'lg', help: T.phone_t });
  const email = h('sav-input', { label: T.email, type: 'email', inputmode: 'email', maxlength: 190, autocomplete: 'email', size: 'lg', help: T.email_t });
  const note = h('sav-textarea', { label: T.note, maxlength: 300, rows: 2, placeholder: T.note_ph });
  const trap = h('input', { name: 'website', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true', class: 'trap' });
  const err = h('sav-alert', { variant: 'danger', hidden: true });
  const send = h('sav-button', { variant: 'primary', appearance: 'solid', size: 'lg', block: true }, T.send);

  async function load() {
    const mine = ++asked;
    if (!times.children.length) times.replaceChildren(h('p', { class: 'muted' }, T.loading));
    let slots, closed, why;
    try { ({ slots, closed, note: why } = await call('book.slots', null, { venue: C.venue, day: String(day.value || C.first), people: Number(people.value) || 1 })); } catch (e) { if (mine === asked) times.replaceChildren(h('p', { class: 'note' }, words(e))); return; }
    if (mine !== asked) return;
    if (!slots.some(([x, free]) => free && x === time)) time = '';
    if (!slots.some(([, free]) => free)) { times.replaceChildren(h('p', { class: 'note' }, closed ? (why ? T.shut_note.replace('{n}', () => why) : T.shut) : T.no_times)); return; }
    const g = h('sav-chip-group', { 'aria-label': T.time, value: time }, slots.map(([x, free]) => h('sav-chip', { value: x, size: 'lg', disabled: !free, title: free ? null : T.full }, x)));
    g.addEventListener('change', () => { time = String(g.value || ''); });
    times.replaceChildren(h('strong', { class: 'small' }, T.time), g);
  }
  for (const f of [people, day]) f.addEventListener('change', load);
  const wrong = (code, at) => { err.textContent = words({ code }); err.hidden = false; err.scrollIntoView({ block: 'center' }); at?.focus?.(); };
  send.addEventListener('click', async () => {
    if (send.loading) return;
    err.hidden = true;
    if (!time) return wrong('time_required');
    if (!String(name.value).trim()) return wrong('name_required', name);
    if (String(phone.value).replace(/\D/g, '').length < 6) return wrong('phone_required', phone);
    send.loading = true;
    try {
      const d = await call('book.send', { venue: C.venue, day: day.value, time, people: Number(people.value) || 1, name: name.value, phone: phone.value, email: email.value, note: note.value, website: trap.value });
      location.replace(`?b=${d.token}&lang=${C.lang}`);
    } catch (e) { wrong(e?.code); if (e?.code === 'slot_taken') load(); send.loading = false; }
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); send.click(); });
  form.append(h('div', { class: 'two' }, people, day), times, h('div', { class: 'two' }, name, phone), email, note, trap, err, send);
  load();
}
