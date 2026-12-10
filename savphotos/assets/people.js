/**
 * The people found in the photos (face recognition, faces.js): the page of the people, the name of a person or of a face, the
 * contact of SavContacts each person is (chosen among the contacts, or made there when a new name is written), two people
 * that are the same one, a person hidden. The photos of one person are the library (#/person/<id>).
 */
import { btn, confirm, dialog, empty, errText, h, icon, iconBtn, put, select, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { api, faceUrl } from './store.js';
import { commands, frame, go, prefs } from './account.js';
import { facesBusy, kickFaces } from './faces.js';

// ------------------------------------------------------------------ SavContacts: the same account and session (../savcontacts/api/)

const CON = '../savcontacts/api/';
let conCsrf = '', conShared = false;
async function con(r, body, q = '') {
  const ask = async () => {
    if (body && !conCsrf) { const me = await fetch(CON + '?r=auth.me', { cache: 'no-store', credentials: 'same-origin' }).then((x) => x.json()).catch(() => null); conCsrf = me?.csrf || ''; }
    return fetch(`${CON}?r=${r}${q}`, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json', 'X-CSRF-Token': conCsrf } : {}, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', credentials: 'same-origin' }).catch(() => null);
  };
  let res = await ask();
  // a session older than SavContacts gets its cookie there from SavSchedules, once
  if ((res?.status === 401 || res?.status === 403) && !conShared) { conShared = true; conCsrf = ''; await fetch('../savschedules/api/?r=auth.me', { cache: 'no-store' }).catch(() => null); res = await ask(); }
  if (!res) throw Object.assign(new Error('network'), { code: 'network' });
  const d = await res.json().catch(() => ({}));
  if (!res.ok || d.ok === false) throw Object.assign(new Error(d.error || 'server'), { code: d.error || 'contacts' });
  return d;
}
const findContacts = (q, limit = 6) => con('con.search', null, `&limit=${limit}&q=` + encodeURIComponent(q)).then((d) => d.contacts || []).catch(() => []);
/** The card of the owner of the account in SavContacts ("this is me"), or null */
const myContact = () => con('con.me').then((d) => d.contact || null).catch(() => null);
/** Who a contact is to the owner (the words of SavContacts), in the language of the page; one written by the person as it is. */
const RELATIONS = ['partner', 'spouse', 'mother', 'father', 'sister', 'brother', 'daughter', 'son', 'grandparent', 'grandchild', 'uncle', 'cousin', 'nephew', 'inlaw', 'relative', 'friend', 'colleague', 'manager', 'classmate', 'neighbour', 'doctor'];
export const relText = (r) => (!r ? '' : RELATIONS.includes(r) ? t('rel_' + r) : r);
/** What tells two contacts apart in a list: the nickname, who the person is to you, the company. */
const conSub = (c) => [c.me ? t('you') : null, c.nickname ? '“' + c.nickname + '”' : null, relText(c.relation), c.company].filter(Boolean).join(' · ');
/** The relationship written in the contact itself (SavContacts keeps it): the contact as it is, with that one field changed. */
async function setRelation(id, relation) {
  const d = await con('con.contact', null, '&id=' + encodeURIComponent(id));
  const c = d.contact;
  if (!c || (c.relation || '') === relation) return;
  const { extra, created, updated, deleted, photo, ...rest } = c;
  await con('con.contact.save', { ...rest, relation });
}
/** The relationship of the contact a person is linked to ('' when none, or SavContacts cannot be reached). */
export const relationOf = (id) => (id ? con('con.contact', null, '&id=' + encodeURIComponent(id)).then((d) => (d.contact?.me ? 'me' : d.contact?.relation || '')).catch(() => '') : Promise.resolve(''));
/** A new contact in SavContacts with this name: its code */
async function newContact(name) {
  const w = name.trim().split(/\s+/), last = w.length > 1 ? w.pop() : '';
  const d = await con('con.contact.save', { first: w.join(' '), last });
  return d.contact?.id || null;
}

// ------------------------------------------------------------------ the name of a person or of a face

/**
 * nameDialog({person, face, people}): the name of a person (person: {id, name, contact}) or of one face (face: {id, name,
 * person}). Writing shows the people already named and the contacts of SavContacts; a new name can also become a contact
 * (on unless turned off). Resolves with the person it is now, or null.
 */
/** How a person is called on screen: its name, "Me" for the owner of the account without one, or "Add a name". */
export function whoName(p) {
  return p?.name || (p?.me ? t('me') : t('add_name'));
}

/** The small "You" label next to the owner of the account. */
export function meTag(p) {
  return p?.me && p.name ? h('span.pme', t('you')) : null;
}

export function nameDialog({ person = null, face = null, title = '' } = {}) {
  return new Promise((resolve) => {
    let out = null, people = [], chosen = null, relation = null; // chosen: {kind: 'contact', id, name, relation, me}; relation: null = as the contact has it
    const cur = person || (face?.person ? { id: face.person, name: face.name, me: face.me } : null);
    const input = h('sav-input', { label: t('name'), value: cur?.name || '', maxlength: 120, autofocus: true, clearable: true });
    const list = h('div.nsugg', { role: 'listbox', 'aria-label': t('suggestions') });
    const make = h('sav-checkbox', { checked: prefs().faceContacts !== false }, t('also_contact'));
    // "This is me": the owner of the account (one person at most); no contact is made for oneself
    const isMe = h('sav-checkbox', { checked: !!cur?.me }, t('this_is_me'));
    // "This is me" with no contact chosen: your own card of SavContacts, when you marked one there
    isMe.addEventListener('change', async () => {
      if (isMe.checked && !chosen && !person?.contact) { const c = await myContact(); if (c && isMe.checked) { chosen = { kind: 'contact', id: c.id, name: c.name, me: true }; if (!String(input.value || '').trim()) input.value = c.name; showLinked(); } }
      draw();
    });
    // a contact chosen in the list of SavContacts (or among the suggestions)
    const takeContact = (c) => {
      chosen = { kind: 'contact', id: c.id, name: c.name, relation: c.relation || '', me: !!c.me };
      input.value = c.name;
      if (c.me) isMe.checked = true;
      relation = null;
      picker.hidden = true;
      showLinked(); draw();
    };
    // ---- all the contacts of SavContacts, to choose one without knowing how it is written
    const pq = h('sav-input', { placeholder: t('search_contacts'), size: 'sm', clearable: true, 'aria-label': t('search_contacts') });
    const plist = h('div.nsugg.nplist', { role: 'listbox', 'aria-label': t('from_contacts') });
    const picker = h('div.npick', { hidden: true }, pq, plist);
    let pturn = 0, pto;
    const drawPick = async () => {
      const n = ++pturn;
      put(plist, h('sav-skeleton', { style: 'height:2.4rem' }));
      const list = await findContacts(String(pq.value || '').trim(), 50);
      if (n !== pturn) return;
      const used = new Set(people.filter((p) => p.id !== cur?.id).map((p) => p.contact).filter(Boolean));
      const shown = list.filter((c) => !used.has(c.id));
      put(plist, shown.length ? shown.map((c) => h('button.nopt', { type: 'button', role: 'option', onclick: () => takeContact(c) },
        c.photo ? h('img', { src: c.photo, alt: '' }) : icon('contact'), h('span', h('b', c.name), conSub(c) ? h('small', conSub(c)) : null)))
        : h('small.muted.npnone', t(String(pq.value || '').trim() ? 'no_contacts_found' : 'no_contacts_yet')));
    };
    pq.addEventListener('input', () => { clearTimeout(pto); pto = setTimeout(drawPick, 180); });
    pq.addEventListener('keydown', (e) => e.stopPropagation());
    const pickBtn = btn(t('choose_contact'), { size: 'sm', appearance: 'ghost', icon: 'book-user', class: 'npickb', onclick: () => { picker.hidden = !picker.hidden; if (!picker.hidden) { drawPick(); setTimeout(() => pq.focus?.(), 50); } } });
    // ---- who the person is to you: written in the contact of SavContacts (a new one, or the one linked)
    const relBox = h('div.nrel');
    const drawRel = (cur0) => {
      const v = relation ?? cur0 ?? '';
      const opts = [['', t('rel_none')], ...RELATIONS.map((r) => [r, t('rel_' + r)])];
      if (v && !RELATIONS.includes(v)) opts.push([v, v]);
      put(relBox, select(t('relation'), opts, v, (x) => { relation = x; }));
    };
    const linkedId = () => (chosen?.kind === 'contact' ? chosen.id : person?.contact || null);
    let relShownFor;
    const showRel = () => {
      const willMake = !make.hidden && make.checked, id = linkedId();
      relBox.hidden = isMe.checked || (!id && !willMake) || (id && chosen?.me);
      if (relBox.hidden) return;
      const key = id || 'new';
      if (relShownFor === key) return;
      relShownFor = key;
      if (chosen?.kind === 'contact') drawRel(chosen.relation || '');
      else if (id) { drawRel(''); relationOf(id).then((r) => { if (relShownFor === key && relation === null) drawRel(r === 'me' ? '' : r); }); }
      else drawRel('');
    };
    const linked = h('div.nlinked');
    const showLinked = () => put(linked, chosen?.kind === 'contact' ? h('sav-tag', { size: 'sm', removable: true, 'onsav-remove': () => { chosen = null; relation = null; showLinked(); draw(); } }, icon('contact', { slot: 'prefix' }), t('linked_contact', { name: chosen.name })) : null);
    let turn = 0;
    async function draw() {
      const q = String(input.value || '').trim(), n = ++turn;
      make.hidden = !q || isMe.checked || chosen?.kind === 'contact' || people.some((p) => p.name && p.name.toLowerCase() === q.toLowerCase()) || !!person?.contact;
      pickBtn.hidden = chosen?.kind === 'contact';
      showRel();
      if (!q) { put(list); return; }
      const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
      const mine = people.filter((p) => p.name && p.id !== cur?.id && fold(p.name).includes(fold(q))).slice(0, 4);
      const cons = await findContacts(q);
      if (n !== turn) return;
      const used = new Set(people.map((p) => p.contact).filter(Boolean));
      put(list,
        mine.map((p) => h('button.nopt', { type: 'button', role: 'option', onclick: () => pickPerson(p) }, p.face ? h('img', { src: faceUrl(p.face), alt: '' }) : icon('user'), h('span', h('b', p.name), h('small', t(p.count === 1 ? 'n_photos_1' : 'n_photos', { n: p.count }))))),
        cons.filter((c) => !used.has(c.id) || c.id === person?.contact).map((c) => h('button.nopt', { type: 'button', role: 'option', onclick: () => takeContact(c) },
          c.photo ? h('img', { src: c.photo, alt: '' }) : icon('contact'), h('span', h('b', c.name), h('small', [t('from_contacts'), conSub(c)].filter(Boolean).join(' · '))))));
    }
    async function pickPerson(p) {
      // this face is that person; for a whole person: the two become one
      if (face) { out = (await api('photos.face.assign', { ids: [face.id], person: p.id })).person; d.hide(); return; }
      if (!(await confirm(t('merge_q', { name: p.name }), t('merge_t'), t('merge'), false))) return;
      await api('photos.person.merge', { id: person.id, into: p.id });
      out = { ...p, merged: true };
      d.hide();
    }
    let to;
    input.addEventListener('input', () => { if (chosen?.kind === 'contact' && input.value.trim() !== chosen.name) { chosen = null; showLinked(); } clearTimeout(to); to = setTimeout(draw, 180); });
    // after saving: the person marked (or no longer) as the owner of the account
    const markMe = async () => {
      const id = out?.id || cur?.id;
      if (!id || isMe.checked === !!(out ? out.me : cur?.me)) return;
      out = (await api('photos.person.me', { id, me: isMe.checked })).person;
    };
    const d = dialog({
      title: title || t(face ? 'who_is' : cur?.name ? 'rename_person' : 'add_name'), width: '28rem',
      body: h('div.nbody', face ? h('div.nface', h('img', { src: faceUrl(face.id), alt: '' })) : null, input, linked, list, pickBtn, picker, isMe, make, relBox, h('small.muted', t('name_private'))),
      actions: [
        face && face.person ? { label: t('not_this_person'), run: async () => { out = (await api('photos.face.assign', { ids: [face.id], person: null })).person; } } : null,
        { label: t('cancel') },
        { label: t('save'), primary: true, run: async () => {
          const name = String(input.value || '').trim();
          let contact = chosen?.kind === 'contact' ? chosen.id : person?.contact || null;
          if (name && !contact && !make.hidden && make.checked) { try { contact = await newContact(name); } catch (e) { toast(t('contact_failed', { e: errText(e) }), 'warning'); } }
          // the relationship chosen here goes to the contact itself (SavContacts)
          if (contact && relation !== null && !relBox.hidden) setRelation(contact, relation).catch((e) => toast(t('contact_failed', { e: errText(e) }), 'warning'));
          // a face of a group without a name: the name goes to the whole group (every face found of that person)
          if (face && face.person && !face.name && name && !people.some((p) => p.name && p.name.toLowerCase() === name.toLowerCase())) { out = (await api('photos.person.save', { id: face.person, name, contact })).person; await markMe(); return; }
          // only "This is me", without a name: the whole group of this face is the owner of the account
          if (face && !name && isMe.checked && face.person) { out = { id: face.person, me: !!face.me }; await markMe(); return; }
          if (face) { if (!name) return false; out = (await api('photos.face.assign', { ids: [face.id], name, contact })).person; await markMe(); return; }
          try { out = (await api('photos.person.save', { id: person.id, name, contact })).person; } catch (e) {
            if (e.code !== 'name_used') throw e;
            if (!(await confirm(t('merge_q', { name }), t('merge_t'), t('merge'), false))) return false;
            out = (await api('photos.person.save', { id: person.id, name, contact, merge: true })).person;
          }
          await markMe();
          if (contact && contact !== person?.contact && !chosen) toast(t('contact_made', { name }), 'success');
        } },
      ].filter(Boolean),
      onclose: () => resolve(out),
    });
    make.addEventListener('change', () => { showRel(); setTimeout(() => import('./account.js').then((a) => a.setPrefs({ faceContacts: make.checked }).catch(() => {})), 0); });
    api('photos.people').then((r) => { people = r.people; draw(); }).catch(() => {});
    if (cur?.name) draw();
  });
}

/** Another person this one is the same as. */
export async function mergeDialog(person) {
  const r = await api('photos.people');
  const others = r.people.filter((p) => p.id !== person.id);
  return new Promise((resolve) => {
    let out = null;
    const d = dialog({ title: t('merge_with'), width: '34rem', body: [h('p.muted', t('merge_with_t', { name: person.name || (person.me ? t('me') : t('this_person')) })),
      others.length ? h('div.pgrid.small', others.map((p) => h('button.pcard', { type: 'button', onclick: async () => { await api('photos.person.merge', { id: person.id, into: p.id }); out = p; d.hide(); } },
        h('img', { src: faceUrl(p.face), alt: '' }), h('b', whoName(p)), h('small', t(p.count === 1 ? 'n_photos_1' : 'n_photos', { n: p.count }))))) : empty('users', t('no_people'), '')],
    actions: [{ label: t('cancel') }], onclose: () => resolve(out) });
  });
}

/**
 * "Who is this?": the faces SavPhotos is not sure of (two people almost as near, or one of two look-alikes), one at a time,
 * with the people it may be; each answer is a face chosen by hand, which SavPhotos learns from. Resolves when closed.
 */
export async function whoDialog() {
  const r = await api('photos.faces.doubts', undefined, { limit: 60 });
  let items = r.items, i = 0, answered = 0;
  if (!items.length) { toast(t('who_none'), 'success'); return 0; }
  const body = h('div.whob');
  const nm = (p) => p.name || (p.me ? t('me') : t('no_name_yet'));
  return new Promise((resolve) => {
    const d = dialog({ title: t('who_title'), width: '30rem', body, actions: [{ label: t('close') }], onclose: () => resolve(answered) });
    const answer = async (x, person) => {
      body.classList.add('busy');
      try { await api('photos.face.assign', person ? { ids: [x.face], person } : { ids: [x.face] }); answered++; next(); } catch (e) { toast(errText(e), 'danger'); } finally { body.classList.remove('busy'); }
    };
    const next = () => { i++; draw(); };
    function draw() {
      const x = items[i];
      if (!x) { put(body, empty('check', t('who_done'), t(answered === 1 ? 'who_done_t1' : 'who_done_t', { n: answered }))); return; }
      put(body, h('small.muted.whon', t('who_n', { i: i + 1, n: items.length })),
        h('a.whoface', { href: '#/photo/' + x.id, title: t('who_open'), onclick: (e) => { e.preventDefault(); window.open('#/photo/' + x.id, '_blank', 'noopener'); } }, h('img', { src: faceUrl(x.face), alt: '' })),
        h('p.whoq', t(x.people.length === 1 ? 'who_q1' : 'who_q', { name: nm(x.people[0]) })),
        h('div.whoc', x.people.map((p) => h('button.wcand', { type: 'button', onclick: () => answer(x, p.id) }, p.face ? h('img', { src: faceUrl(p.face), alt: '' }) : icon('user'), h('b', nm(p))))),
        h('div.whoa', btn(t('who_else'), { size: 'sm', appearance: 'outline', icon: 'user-plus', onclick: () => answer(x, null) }), btn(t('who_skip'), { size: 'sm', appearance: 'ghost', icon: 'arrow-right', onclick: next })));
    }
    draw();
    void d;
  });
}

/** Who this person looks like (twins, siblings): chosen among the others; a press marks or unmarks one. done(): changed. */
export async function alikeDialog(person, done) {
  const r = await api('photos.people');
  const others = r.people.filter((p) => p.id !== person.id && !p.hidden);
  let alike = new Set((person.alike || []).map((p) => p.id));
  const grid = h('div.pgrid.small');
  const draw = () => put(grid, others.sort((a, b) => (alike.has(b.id) - alike.has(a.id)) || ((b.name ? 1 : 0) - (a.name ? 1 : 0))).map((p) => h('button.pcard' + (alike.has(p.id) ? '.on' : ''), { type: 'button', 'aria-pressed': String(alike.has(p.id)), onclick: async (e) => {
    const on = !alike.has(p.id), b = e.currentTarget;
    b.disabled = true;
    try {
      const x = await api('photos.person.alike', { id: person.id, other: p.id, on });
      if (on) alike.add(p.id); else alike.delete(p.id);
      person = x.person || person; done?.(person);
      toast(on ? (x.asked ? t(x.asked === 1 ? 'alike_on_1' : 'alike_on', { n: x.asked, name: whoName(p) }) : t('alike_on_0', { name: whoName(p) })) : t('alike_off', { name: whoName(p) }), on ? 'success' : 'neutral');
      draw();
    } catch (err) { toast(errText(err), 'danger'); b.disabled = false; }
  } }, h('img', { src: faceUrl(p.face), alt: '' }), h('b', whoName(p)), alike.has(p.id) ? h('small.pon', icon('check'), t('alike_yes')) : h('small', t(p.count === 1 ? 'n_photos_1' : 'n_photos', { n: p.count })))));
  draw();
  dialog({ title: t('alike_title', { name: whoName(person) }), width: '36rem', body: [h('p.muted', t('alike_t')), others.length ? grid : empty('users', t('no_people'), '')], actions: [{ label: t('done'), primary: true }] });
}

/** The faces SavPhotos placed by itself in this person (and its look-alikes) looked at again: the doubtful ones are asked. */
async function recheck(p, done) {
  const x = await api('photos.person.recheck', { id: p.id });
  if (x.asked) { toast(t(x.asked === 1 ? 'recheck_1' : 'recheck_n', { n: x.asked }), 'warning'); await whoDialog(); }
  else toast(t('recheck_0'), 'success');
  done(x.person || p);
}

/** The menu of a person (its ⋮ and its right click). done(p | null): changed (null: gone, merged into another). */
export function personMenu(p, done) {
  return [
    ['pencil', t(p.name ? 'rename_person' : 'add_name'), async () => { const x = await nameDialog({ person: p }); if (x) done(x.merged ? null : x, x); }],
    [p.me ? 'user-x' : 'user-check', t(p.me ? 'not_me' : 'this_is_me'), async () => { const x = (await api('photos.person.me', { id: p.id, me: !p.me })).person; done(x || { ...p, me: !p.me }); }],
    p.contact ? ['contact', t('open_contact'), () => window.open('../savcontacts/#/c/' + p.contact, '_blank', 'noopener')] : null,
    ['merge', t('merge_with'), async () => { const x = await mergeDialog(p); if (x) { toast(t('merged'), 'success'); done(null, x); } }],
    ['users', t('alike_menu'), () => alikeDialog(p, (x) => done(x))],
    ['scan-face', t('recheck'), () => recheck(p, done)],
    [p.hidden ? 'eye' : 'eye-off', t(p.hidden ? 'show_person' : 'hide_person'), async () => { await api('photos.person.hide', { id: p.id, hidden: !p.hidden }); done({ ...p, hidden: !p.hidden }); }],
  ];
}

// ------------------------------------------------------------------ the page of the people

export async function peoplePage(root) {
  let showHidden = false, gone = false;
  const head = h('div.dhead'), note = h('div.lnote'), box = h('div.pbox');
  const main = h('main.hmain.dmain', head, note, box);
  frame(root, 'people', main, { cls: 'photos' });
  document.title = t('people') + ' – SavPhotos';
  commands([t('people'), [['refresh', t('look_again'), () => kickFaces()]]]);

  let data = null;
  async function load() {
    try { data = await api('photos.people'); } catch (e) { if (!gone) put(box, h('div.dempty', empty('cloud-off', errText(e)))); return; }
    if (gone) return;
    draw();
    if (data.on && data.left > 0 && !facesBusy()) kickFaces();
  }
  function draw() {
    const list = data.people.filter((p) => showHidden || !p.hidden), hidden = data.people.filter((p) => p.hidden).length;
    put(head, h('h1', t('people')), data.people.length ? h('small.dcount', t('n_people', { n: list.length })) : null, h('span.grow'),
      hidden ? btn(h('span.lbl', t(showHidden ? 'hide_hidden' : 'show_hidden', { n: hidden })), { size: 'sm', appearance: 'ghost', icon: showHidden ? 'eye-off' : 'eye', label: t(showHidden ? 'hide_hidden' : 'show_hidden', { n: hidden }), onclick: () => { showHidden = !showHidden; draw(); } }) : null,
      iconBtn('settings', t('settings'), () => go('#/settings/photos')));
    drawNote();
    drawWho();
    if (!data.on) { put(box, h('div.dempty', empty('smile', t('faces_off'), t('faces_off_t'), btn(t('open_settings'), { icon: 'settings', onclick: () => go('#/settings/photos') })))); return; }
    if (!list.length) { put(box, h('div.dempty', empty('smile', t('no_people'), data.left ? t('no_people_wait') : t('no_people_t')))); return; }
    const named = list.filter((p) => p.name || p.me), other = list.filter((p) => !p.name && !p.me);
    const card = (p) => {
      const c = h('a.pcard' + (p.hidden ? '.phidden' : ''), { href: '#/person/' + p.id }, h('img', { src: faceUrl(p.face), alt: '', loading: 'lazy' }), h('b', whoName(p), meTag(p)), h('small', t(p.count === 1 ? 'n_photos_1' : 'n_photos', { n: p.count })), p.contact ? h('span.pcon', { title: t('in_contacts') }, icon('contact')) : null);
      c.soMenu = () => personMenu(p, () => load());
      return c;
    };
    put(box, named.length ? h('section', h('h3.dayh', h('span', t('named'))), h('div.pgrid', named.map(card))) : null,
      other.length ? h('section', h('h3.dayh', h('span', t('unnamed'))), h('p.muted.small', t('unnamed_t')), h('div.pgrid', other.map(card))) : null);
  }
  // the faces SavPhotos is not sure of: asked here, until answered
  const who = h('div.whonote');
  note.after(who);
  function drawWho() {
    if (!data?.on || !data.doubts) { put(who); return; }
    put(who, h('sav-alert', { variant: 'warning', appearance: 'soft' }, icon('help-circle', { slot: 'icon' }),
      h('span', t(data.doubts === 1 ? 'who_note_1' : 'who_note', { n: data.doubts })), ' ', btn(t('who_btn'), { size: 'sm', variant: 'warning', appearance: 'solid', icon: 'users', onclick: async () => { if (await whoDialog()) load(); } })));
  }
  function drawNote() {
    if (!data?.on || !data.left) { put(note); return; }
    put(note, h('sav-alert', { variant: 'neutral' }, h('sav-spinner', { slot: 'icon' }), t('faces_left', { n: data.left.toLocaleString(getLang()) }), h('small.muted', ' ' + t('faces_local'))));
  }
  let refresh = 0;
  const progress = (e) => {
    if (!data || gone) return;
    data.left = e.detail.left;
    drawNote();
    // the people again now and then while it looks, and at the end
    if (e.detail.done || ++refresh % 6 === 0) load();
  };
  addEventListener('savphotos-faces', progress);
  put(box, h('div.pgrid', Array.from({ length: 8 }, () => h('div.pcard', h('sav-skeleton', { shape: 'circle', style: 'width:96px;height:96px' }), h('sav-skeleton', { style: 'width:60%;height:.9rem' })))));
  await load();
  return () => { gone = true; removeEventListener('savphotos-faces', progress); };
}

/** The head of the photos of one person: the face, the name (pressed: to change it), its contact, its menu. */
export function personHead(p, changed) {
  const name = h('button.pname', { type: 'button', onclick: async () => { const x = await nameDialog({ person: p }); if (x) changed(x.merged ? null : x, x); } }, h('h1', whoName(p), meTag(p)), icon('pencil'));
  // who the person is to you, as the contact of SavContacts says
  const rel = h('sav-badge.prel', { size: 'sm', variant: 'neutral', appearance: 'soft', hidden: true });
  if (p.contact && !p.me) relationOf(p.contact).then((r) => { if (r && r !== 'me') { rel.textContent = relText(r); rel.hidden = false; } });
  const alike = (p.alike || []).length ? h('span.palike', icon('users'), t('looks_like'), ' ', ...p.alike.flatMap((a, i) => [i ? ', ' : '', h('a', { href: '#/person/' + a.id }, whoName(a))])) : null;
  return [h('img.pface', { src: faceUrl(p.face), alt: '' }), name, rel, alike,
    p.contact ? h('a.pconl', { href: '../savcontacts/#/c/' + p.contact, target: '_blank', rel: 'noopener', title: t('open_contact') }, icon('contact'), h('span.lbl', t('in_contacts'))) : null];
}

