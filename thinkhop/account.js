/*
 * ThinkHop — accounts: email and password or Google, like FoodTrack and Giftwise.
 * An account is optional. When there is one, finished games are also kept on the server, so the statistics
 * are the same on every device. The questions never leave the device.
 */
(function () {
    'use strict';

    const {store, h, icon, toast, modal, confirmBox} = window.ThinkHopUI;
    const t = window.ThinkHopI18n.t;
    const lang = window.ThinkHopI18n.getLang;
    const IN_APP = !!(window.ThinkHopShell && window.ThinkHopShell.IN_APP); // installed on a phone or a tablet
    const CONTACT_URL = 'https://www.saveriomorelli.com/contact-me/email/';

    let csrf = null;
    let user = null;
    let config = store.get('config', {accounts: false, googleClientId: '', game: null});
    window.ThinkHopEngine.configure(config.game);
    let onChange = () => {
    };

    // ---------- API ----------
    class ApiError extends Error {
        constructor(code, data) {
            super(t('err_' + code));
            this.code = code;
            this.data = data || {};
        }
    }

    async function api(route, body) {
        const headers = {Accept: 'application/json', 'X-Lang': lang()};
        const init = {
            method: body === undefined ? 'GET' : 'POST',
            headers,
            credentials: 'same-origin',
            cache: 'no-store'
        };
        if (body !== undefined) {
            headers['Content-Type'] = 'application/json';
            if (user && !csrf) await api('auth.me'); // opened without a connection (see start)
            if (csrf) headers['X-CSRF-Token'] = csrf;
            init.body = JSON.stringify(body);
        }
        let res, data = null;
        try {
            res = await fetch('api/index.php?r=' + encodeURIComponent(route), init);
        } catch (e) {
            throw new ApiError('network');
        }
        try {
            data = await res.json();
        } catch (e) { /* not JSON: an error page */
        }
        if (!res.ok || !data || data.ok === false) throw new ApiError((data && data.error) || 'server', data);
        if (data.csrf) csrf = data.csrf;
        return data;
    }

    // ---------- games on the device and on the account ----------
    const games = () => store.get('games', []);

    /** Keeps a finished game; it stays in `pending` until the server has it. */
    function addGame(g) {
        store.set('games', [...games(), g].slice(-8000)); // points and stars come from this list
        store.set('pending', [...store.get('pending', []), g.uid]);
        if (user) sync();
    }

    let syncing = null;

    async function sync() {
        if (!user) return false;
        if (syncing) return syncing;
        syncing = (async () => {
            try {
                const waiting = store.get('pending', []);
                const send = games().filter(g => waiting.includes(g.uid));
                const d = await api('sync', {games: send});
                if (d.user) user = d.user;
                keepUser();
                // Games finished while the request was running are still only here
                const late = store.get('pending', []).filter(u => !waiting.includes(u));
                const known = new Set(d.games.map(g => g.uid));
                store.set('games', [...d.games, ...games().filter(g => late.includes(g.uid) && !known.has(g.uid))]);
                store.set('pending', late);
                return true;
            } catch (e) {
                if (e.code === 'unauthenticated') signedOut();
                if (e.code === 'email_unverified' && user) {
                    user.mustVerify = true;
                    showVerifyGate();
                }
                return false;
            } finally {
                syncing = null;
            }
        })();
        return syncing;
    }

    function signedOut() {
        user = null;
        csrf = null;
        keepUser();
    }

    /** Who is signed in, for a start without a connection: without an answer from the server one is not signed out. */
    function keepUser() {
        if (user && !user.mustVerify) store.set('user', user); else store.del('user');
    }

    /** Sign-out and deletion leave nothing of the account on the device. */
    function forgetDevice() {
        signedOut();
        store.del('games');
        store.del('pending');
        store.del('saved');
        store.del('avatar');
        store.del('ownedAvatars');
    }

    const myAvatar = () => user ? (user.avatar || '') : store.get('avatar', '');
    const avatarSpent = () => user ? (user.avatarSpent || 0) : Object.values(store.get('ownedAvatars', {})).reduce((a, b) => a + (+b || 0), 0);

    function shopItems() {
        if (user && Array.isArray(user.shop)) return user.shop;
        const Av = window.ThinkHopAvatars;
        const owned = store.get('ownedAvatars', {});
        return (Av ? Av.DEFAULT_ITEMS : []).map(it => ({
            id: it.id, kind: it.kind, price: it.price, owned: it.price === 0 || owned[it.id] !== undefined,
        }));
    }

    function walletBalance() {
        const s = window.ThinkHopEngine.stats(games());
        const adj = user && user.pointsAdjust ? user.pointsAdjust : 0;
        return Math.max(0, s.balance + adj - avatarSpent());
    }

    // Google and SavAccount: joining an account that already exists, new accounts, ways of signing in (../identity/)
    if (window.Identity) Identity.setup({
        name: 'ThinkHop',
        lang,
        accent: '#5B3FD6',
        google: (slot, cb) => config.googleClientId && googleButton(slot, cb, 'continue_with'),
        username: {
            it: 'Da 3 a 20 lettere, numeri o _: è il nome che vedono gli altri.',
            en: '3 to 20 letters, numbers or _: the name others see.'
        },
    });

    async function start(changed) {
        onChange = changed;
        try {
            const c = await api('auth.config');
            config = {
                accounts: !!c.accounts,
                googleClientId: c.googleClientId || '',
                savAccount: !!c.savAccount,
                game: c.game || null,
                installNeeded: !!c.installNeeded,
                needsAdmin: !!c.needsAdmin
            };
            store.set('config', config);
            window.ThinkHopEngine.configure(config.game);
            if (config.accounts) {
                const token = new URLSearchParams(location.search).get('verify');
                if (token) await confirmEmail(token);
                const me = await api('auth.me');
                user = me.user;
                keepUser();
                if (user && !user.mustVerify) await sync();
            }
        } catch (e) { // offline or no server: the game does not need it, and who was signed in still is
            user = user || store.get('user', null);
            if (user) addEventListener('online', () => sync().then(() => onChange()), {once: true});
        }
        onChange();
        if (user && user.mustVerify) return showVerifyGate();
        // An account made before usernames existed: the game asks, the admin panel doesn't get in the way
        if (user && !user.username && document.getElementById('app')) showUsernameForm();
    }

    async function afterSignIn(d) {
        user = d.user;
        if (user.mustVerify) {
            onChange();
            return showVerifyGate();
        }
        const ok = await sync();
        toast(ok ? t('synced') : t('sync_later'), ok ? 'ok' : undefined);
        onChange();
        if (!user.username) showUsernameForm();
    }

    /** The only public data of an account: it appears in the rankings and in the search for friends. */
    function showUsernameForm(parent, done) {
        const username = usernameInput(user.username);
        const err = h('p.form-error', {role: 'alert', hidden: true});
        const save = h('button.btn.btn-primary', {type: 'submit'}, t('save'));
        const m = modal([h('h3', t(user.username ? 'username_change' : 'username_title')), h('p.muted', t('username_text')), h('form.form', {
            novalidate: true, onsubmit: async e => {
                e.preventDefault();
                err.hidden = true;
                try {
                    const d = await busy(save, () => api('auth.username', {username: username.value}));
                    user = d.user;
                    m.close();
                    if (parent) parent.close();
                    toast(t('saved'), 'ok');
                    onChange();
                    if (parent) showProfile();
                    if (done) done();
                } catch (ex) {
                    err.textContent = ex.message;
                    err.hidden = false;
                }
            }
        }, usernameField(username), err, h('div.actions', h('button.btn.btn-ghost', {
            type: 'button',
            onclick: () => m.close()
        }, t('cancel')), save))]);
    }

    /**
     * Until the email is confirmed the account can do nothing else: the server refuses every call (email_unverified).
     * Signing out gives the game back, without the account.
     */
    let gate = null;

    function showVerifyGate() {
        if (gate) return;
        const status = h('p.muted.verify-status', {role: 'status'});
        const resend = h('button.btn.btn-soft.btn-block', {
            type: 'button', onclick: async () => {
                try {
                    const d = await busy(resend, () => api('auth.resend', {lang: lang()}));
                    if (d.user && !d.user.mustVerify) return verified(d.user);
                    status.textContent = t('verify_sent', {email: user.email});
                } catch (e) {
                    status.textContent = e.message;
                }
            }
        }, t('verify_resend'));
        const check = h('button.btn.btn-primary.btn-block', {
            type: 'button', onclick: async () => {
                try {
                    const d = await busy(check, () => api('auth.me'));
                    if (d.user && !d.user.mustVerify) return verified(d.user);
                    status.textContent = t('verify_not_yet');
                } catch (e) {
                    status.textContent = e.message;
                }
            }
        }, t('verify_done'));
        const out = h('button.btn.btn-ghost.btn-block', {
            type: 'button', onclick: async () => {
                try {
                    await api('auth.logout', {});
                } catch (e) { /* the cookie expires by itself */
                }
                forgetDevice();
                closeGate();
                onChange();
            }
        }, t('sign_out'));
        gate = modal([h('div.intro', h('div.verify-icon', icon('mail')), h('h3', t('verify_title')),
            h('p', t('verify_text', {email: user.email}))), status, h('div.verify-actions', check, resend, out)], {persistent: true, page: 'auth'});
    }

    function closeGate() {
        if (gate) gate.close();
        gate = null;
    }

    async function verified(u) {
        user = u;
        closeGate();
        toast(t('verify_ok'), 'ok');
        await sync();
        onChange();
        if (!user.username && document.getElementById('app')) showUsernameForm();
    }

    /** The link of the email: a button confirms it, so that mail scanners opening links change nothing. */
    function confirmEmail(token) {
        history.replaceState(history.state, '', location.pathname + location.hash);
        return new Promise(resolve => {
            const err = h('p.form-error', {role: 'alert', hidden: true});
            const ok = h('button.btn.btn-primary.btn-block', {
                type: 'button', onclick: async () => {
                    try {
                        const d = await busy(ok, () => api('auth.verify', {token}));
                        user = d.user;
                        m.close();
                        toast(t('verify_ok'), 'ok');
                        resolve();
                    } catch (e) {
                        err.textContent = e.message;
                        err.hidden = false;
                    }
                }
            }, t('verify_confirm_btn'));
            const m = modal([h('div.intro', h('div.verify-icon', icon('mail')), h('h3', t('verify_confirm_title')), h('p', t('verify_confirm_text'))), err,
                h('div.verify-actions', ok, h('button.btn.btn-ghost.btn-block', {
                    type: 'button',
                    onclick: () => m.close()
                }, t('cancel')))], {onclose: resolve, page: 'auth'});
        });
    }

    function showAccountsOff() {
        const m = modal([h('h3', t('account')), h('p.muted', t('sign_in_off')), h('div.actions',
            h('button.btn.btn-soft', {
                type: 'button', onclick: () => {
                    m.close();
                    openAvatarShop();
                }
            }, icon('image'), t('avatar_title')),
            h('button.btn.btn-primary', {type: 'button', onclick: () => m.close()}, t('close')))]);
    }

    // ---------- Sign in with Google ----------
    const native = window.ThinkHopAndroid || null;
    const nativeWait = {};
    window.ThinkHopNative = {
        // Called by the Android app: (kind, value, error)
        result(kind, value, error) {
            const w = nativeWait[kind];
            delete nativeWait[kind];
            if (w) (error ? w.reject(new Error(error)) : w.resolve(value));
        },
    };

    /** Calls the Android app, which answers later through ThinkHopNative.result(kind, …). */
    function nativeCall(kind, fn) {
        return new Promise((resolve, reject) => {
            nativeWait[kind] = {resolve, reject};
            try {
                fn();
            } catch (e) {
                delete nativeWait[kind];
                reject(e);
            }
        });
    }

    let gisPromise = null;

    function loadGis() {
        if (!gisPromise) {
            gisPromise = new Promise((resolve, reject) => {
                const sc = document.createElement('script');
                sc.src = 'https://accounts.google.com/gsi/client';
                sc.async = true;
                sc.onload = () => resolve(window.google);
                sc.onerror = () => {
                    gisPromise = null;
                    reject(new Error('Google unreachable'));
                };
                document.head.appendChild(sc);
            });
        }
        return gisPromise;
    }

    const G_LOGO = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';

    /**
     * Google's button arrives late (first its script, then a frame of its own): until that frame has loaded a disabled
     * look-alike holds its place, so the button is there from the start and the form below does not jump.
     */
    function googleHold(slot, label, dark, width) {
        const ph = document.createElement('button');
        ph.type = 'button';
        ph.className = 'g-hold' + (dark ? ' dark' : '');
        ph.disabled = true;
        ph.setAttribute('aria-busy', 'true');
        ph.style.width = width + 'px';
        ph.innerHTML = G_LOGO + '<span></span>';
        ph.lastChild.textContent = label;
        slot.replaceChildren(ph);
        return {
            // render(host) draws Google's button in host, kept invisible over the look-alike until its frame has loaded
            swap(render) {
                const host = document.createElement('div');
                host.className = 'g-host';
                slot.append(host);
                let frame = null;
                const done = () => {
                    mo.disconnect();
                    host.classList.add('ready');
                    ph.remove();
                };
                const watch = () => {
                    const f = host.querySelector('iframe');
                    if (f && f !== frame) (frame = f).addEventListener('load', done, {once: true});
                };
                const mo = new MutationObserver(watch);
                mo.observe(host, {childList: true, subtree: true});
                render(host);
                watch();
                setTimeout(done, 8000); // never wait forever on Google's frame
            },
        };
    }

    async function googleButton(slot, onCredential, text) {
        const label = t(text === 'signup_with' ? 'google_signup' : 'google_continue');
        if (native && native.googleSignIn) {
            // Android app: Google Identity Services does not run in a WebView, the system account picker does
            const b = h('button.btn.btn-google.btn-block', {
                type: 'button', onclick: async () => {
                    b.disabled = true;
                    try {
                        const token = await new Promise((resolve, reject) => {
                            nativeWait.google = {resolve, reject};
                            native.googleSignIn(config.googleClientId);
                        });
                        if (token) onCredential(token);
                    } catch (e) {
                        if (e.message !== 'cancelled') toast(t('google_off'), 'bad');
                    } finally {
                        b.disabled = false;
                    }
                }
            }, h('span.g', {html: G_LOGO}), h('span', label));
            slot.replaceChildren(b);
            return;
        }
        const root = document.documentElement;
        const dark = root.getAttribute('data-theme') === 'dark' || (!root.hasAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
        const width = Math.min(Math.max(slot.clientWidth, 220), 400);
        const hold = googleHold(slot, label, dark, width);
        try {
            const g = await loadGis();
            g.accounts.id.initialize({
                client_id: config.googleClientId,
                callback: r => onCredential(r.credential),
                ux_mode: 'popup',
                auto_select: false,
                cancel_on_tap_outside: true,
                itp_support: true,
                use_fedcm_for_button: true,
            });
            hold.swap(host => g.accounts.id.renderButton(host, {
                type: 'standard',
                theme: dark ? 'filled_black' : 'outline',
                size: 'large',
                text: text || 'continue_with',
                shape: 'pill',
                logo_alignment: 'center',
                locale: lang(),
                width,
            }));
        } catch (e) {
            slot.replaceChildren(h('p.muted.center', t('google_off')));
        }
    }

    // ---------- forms ----------
    const field = (label, input) => h('label.field', h('span', label), input);
    const input = (type, value, auto) => h('input', {type, value: value || '', autocomplete: auto, required: true});

    const usernameInput = value => h('input', {
        type: 'text',
        value: value || '',
        maxlength: 20,
        autocomplete: 'username',
        autocapitalize: 'none',
        spellcheck: 'false',
        required: true
    });
    const usernameField = el => h('label.field', h('span', t('username')), el, h('small.muted', t('username_hint')));

    const privacyCheck = () => {
        const box = h('input', {type: 'checkbox'});
        return {
            box,
            el: h('label.check', box, h('span', t('privacy_accept'), h('a', {
                href: 'privacy.html',
                target: '_blank',
                rel: 'noopener'
            }, t('privacy_policy')))),
        };
    };

    async function busy(button, work) {
        button.disabled = true;
        try {
            return await work();
        } finally {
            button.disabled = false;
        }
    }

    function showForgot() {
        const m = modal([h('h3', t('forgot')), h('p.muted', t('forgot_text')), h('div.actions',
            h('button.btn.btn-ghost', {type: 'button', onclick: () => m.close()}, t('close')),
            h('a.btn.btn-primary', {href: CONTACT_URL, target: '_blank', rel: 'noopener'}, t('forgot_open')))]);
    }

    /**
     * After signing up: the account opens with the link of the email. The server gives the same answer
     * when the address already has an account, so the text covers that case too.
     */
    function showCheckEmail(address) {
        const m = modal([h('div.intro', h('div.verify-icon', icon('mail')), h('h3', t('verify_title')),
            h('p', t('verify_signup_text', {email: address}))), h('div.verify-actions',
            h('button.btn.btn-primary.btn-block', {type: 'button', onclick: () => m.close()}, t('close')),
            h('button.btn.btn-ghost.btn-block', {
                type: 'button', onclick: () => {
                    m.close();
                    store.set('authMode', 'login');
                    showSignIn('login');
                }
            }, t('sign_in')))], {page: 'auth'});
    }

    /** `under`: installed, the sign-in screen that opened the one for a new account; it comes back when this one closes. */
    function showSignIn(mode, under) {
        mode = mode || (IN_APP ? 'login' : store.get('authMode', 'login'));
        const name = input('text', '', 'name');
        const username = usernameInput();
        const email = input('email', '', 'email');
        const pw = input('password', '', mode === 'login' ? 'current-password' : 'new-password');
        const privacy = privacyCheck();
        const err = h('p.form-error', {role: 'alert', hidden: true});
        const gslot = h('div.google-slot');
        const sav = window.Identity ? window.Identity.button(config.savAccount) : null;
        const submit = h('button.btn.btn-primary.btn-block', {type: 'submit'}, t(mode === 'login' ? 'sign_in' : 'sign_up'));
        const done = () => {
            m.close();
            if (under) under.close();
        };
        const m = modal([
            IN_APP ? h('div.auth-brand', h('img', {src: 'icons/favicon.svg', alt: ''}), h('strong', mode === 'login' ? 'ThinkHop' : t('create_title')), h('p', t('app_pitch')))
                : [h('h3', t('account')), h('p.muted', t('account_pitch'))],
            IN_APP ? null : h('div.seg.auth-seg', {role: 'tablist'}, [['login', 'sign_in'], ['register', 'sign_up']].map(([k, label]) => h('button' + (k === mode ? '.sel' : ''), {
                type: 'button', role: 'tab', 'aria-selected': String(k === mode), onclick: () => {
                    if (k === mode) return;
                    store.set('authMode', k);
                    m.close();
                    showSignIn(k);
                }
            }, t(label)))),
            config.googleClientId ? gslot : null, sav, config.googleClientId || sav ? h('div.divider', h('span', t('or_email'))) : null,
            h('form.form', {
                    novalidate: true, onsubmit: async e => {
                        e.preventDefault();
                        err.hidden = true;
                        // Nothing to ask the server yet, which would say that the password is wrong
                        const missing = (mode === 'login' ? [email, pw] : [name, username, email, pw]).find(f => !f.value.trim());
                        if (missing) return missing.focus();
                        try {
                            const d = await busy(submit, () => mode === 'login'
                                ? api('auth.login', {email: email.value, password: pw.value})
                                : api('auth.register', {
                                    lang: lang(),
                                    name: name.value,
                                    username: username.value,
                                    email: email.value,
                                    password: pw.value,
                                    acceptPrivacy: privacy.box.checked
                                }));
                            done();
                            if (d.checkEmail) return showCheckEmail(email.value.trim());
                            await afterSignIn(d);
                        } catch (ex) {
                            err.textContent = ex.message;
                            err.hidden = false;
                        }
                    }
                },
                mode === 'register' ? field(t('name'), name) : null,
                mode === 'register' ? usernameField(username) : null,
                field(t('email'), email),
                field(t(mode === 'login' ? 'password' : 'password_new'), pw),
                mode === 'register' ? privacy.el : null,
                err, submit,
                mode === 'login' ? h('button.btn.btn-ghost.btn-block', {
                    type: 'button',
                    onclick: showForgot
                }, t('forgot')) : null),
            IN_APP ? h('p.auth-switch', t(mode === 'login' ? 'app_no_account' : 'app_have_account'), h('button', {
                type: 'button', onclick: () => (under ? m.close() : showSignIn(mode === 'login' ? 'register' : 'login', m))
            }, t(mode === 'login' ? 'sign_up' : 'sign_in'))) : null,
        ], {page: 'auth'});
        if (config.googleClientId) googleButton(gslot, cred => googleSignIn(cred, {close: done}), mode === 'login' ? 'continue_with' : 'signup_with');
    }

    async function googleSignIn(credential, parent) {
        try {
            const d = await api('auth.google', {credential});
            parent.close();
            await afterSignIn(d);
        } catch (e) {
            if (window.Identity && window.Identity.handle(e)) return;
            if (e.code !== 'needs_signup') {
                toast(e.message, 'bad');
                return;
            }
            // A new account: the privacy consent comes first
            const privacy = privacyCheck();
            const username = usernameInput();
            const ok = h('button.btn.btn-primary', {
                type: 'button', onclick: async () => {
                    if (!privacy.box.checked) {
                        toast(t('privacy_needed'), 'bad');
                        return;
                    }
                    try {
                        const d = await busy(ok, () => api('auth.google', {
                            credential,
                            acceptPrivacy: true,
                            username: username.value
                        }));
                        s.close();
                        parent.close();
                        await afterSignIn(d);
                    } catch (ex) {
                        toast(ex.message, 'bad');
                    }
                }
            }, t('sign_up'));
            const s = modal([h('h3', t('create_title')), h('p.muted', [e.data.name, e.data.email].filter(Boolean).join(' · ')), usernameField(username), privacy.el,
                h('div.actions', h('button.btn.btn-ghost', {
                    type: 'button',
                    onclick: () => s.close()
                }, t('cancel')), ok)]);
        }
    }

    function showProfileForm(parent) {
        const name = input('text', user.name, 'name');
        const email = h('input', {
            type: 'email',
            value: user.email,
            readonly: true,
            disabled: true,
            'aria-readonly': 'true'
        });
        const err = h('p.form-error', {role: 'alert', hidden: true});
        const save = h('button.btn.btn-primary', {type: 'submit'}, t('save'));
        const m = modal([h('h3', t('profile_edit')), h('form.form', {
            novalidate: true, onsubmit: async e => {
                e.preventDefault();
                err.hidden = true;
                try {
                    const d = await busy(save, () => api('auth.profile', {name: name.value}));
                    user = d.user;
                    m.close();
                    parent.close();
                    toast(t('saved'), 'ok');
                    onChange();
                    showProfile();
                } catch (ex) {
                    err.textContent = ex.message;
                    err.hidden = false;
                }
            }
        }, field(t('name'), name), h('label.field', h('span', t('email')), email, h('small.muted', t('email_fixed'))), err, h('div.actions', h('button.btn.btn-ghost', {
            type: 'button',
            onclick: () => m.close()
        }, t('cancel')), save))]);
    }

    function showPasswordForm(parent) {
        const current = input('password', '', 'current-password');
        const pw = input('password', '', 'new-password');
        const err = h('p.form-error', {role: 'alert', hidden: true});
        const save = h('button.btn.btn-primary', {type: 'submit'}, t('save'));
        const m = modal([h('h3', t(user.hasPassword ? 'password_change' : 'password_set')), h('form.form', {
                novalidate: true, onsubmit: async e => {
                    e.preventDefault();
                    err.hidden = true;
                    try {
                        const d = await busy(save, () => api('auth.password', {
                            current: current.value,
                            password: pw.value
                        }));
                        user = d.user;
                        m.close();
                        parent.close();
                        toast(t('password_saved'), 'ok');
                        showProfile();
                    } catch (ex) {
                        err.textContent = ex.message;
                        err.hidden = false;
                    }
                }
            }, user.hasPassword ? field(t('password_current'), current) : null, field(t('password_new'), pw), err,
            h('div.actions', h('button.btn.btn-ghost', {
                type: 'button',
                onclick: () => m.close()
            }, t('cancel')), save))]);
    }

    async function signOut(parent) {
        if (!await confirmBox(t('sign_out_title'), t('sign_out_text'), t('sign_out'), t('cancel'))) return;
        await sync(); // what is still only here must reach the account before it leaves the device
        try {
            await api('auth.logout', {});
        } catch (e) { /* the cookie expires by itself */
        }
        forgetDevice();
        parent.close();
        onChange();
    }

    function showDelete(parent) {
        const pw = input('password', '', 'current-password');
        const err = h('p.form-error', {role: 'alert', hidden: true});
        const ok = h('button.btn.btn-danger', {type: 'submit'}, t('delete_ok'));
        const m = modal([h('h3', t('delete_title')), h('p.muted', t('delete_text')), h('form.form', {
                novalidate: true, onsubmit: async e => {
                    e.preventDefault();
                    err.hidden = true;
                    try {
                        await busy(ok, () => api('auth.delete', {password: pw.value}));
                        forgetDevice();
                        m.close();
                        parent.close();
                        toast(t('deleted'), 'ok');
                        onChange();
                    } catch (ex) {
                        err.textContent = ex.message;
                        err.hidden = false;
                    }
                }
            }, user.hasPassword ? field(t('delete_password'), pw) : null, err,
            h('div.actions', h('button.btn.btn-ghost', {type: 'button', onclick: () => m.close()}, t('cancel')), ok))]);
    }

    /** Everything is free and open source: a donation is only a way to support the project. */
    function showDonate() {
        modal([
            h('div.donate-modal-icon', icon('heart')),
            h('h3', t('donate_modal_title')),
            h('p.muted', t('donate_modal_intro')),
            h('div.donate-reasons',
                h('div.donate-reason', h('div.donate-reason-icon', icon('check')), h('div', h('strong', t('donate_reason_ads_title')), h('p', t('donate_reason_ads_desc')))),
                h('div.donate-reason', h('div.donate-reason-icon', icon('magic')), h('div', h('strong', t('donate_reason_oss_title')), h('p', t('donate_reason_oss_desc')))),
                h('div.donate-reason', h('div.donate-reason-icon', icon('globe')), h('div', h('strong', t('donate_reason_server_title')), h('p', t('donate_reason_server_desc'))))),
            h('div.actions', h('a.btn.btn-primary.btn-block.donate-cta-btn', {
                href: 'https://www.saveriomorelli.com/donate/',
                target: '_blank',
                rel: 'noopener'
            }, icon('heart'), h('span', t('donate_cta')))),
        ]);
    }

    /** Only the player's choice: staying out of the ranking changes nothing else in the game. */
    function rankingToggle() {
        const state = h('b.menu-state');
        const draw = () => {
            state.textContent = t(user.ranking ? 'yes' : 'no');
            b.setAttribute('aria-pressed', String(!!user.ranking));
        };
        const b = h('button', {
            type: 'button', title: t('ranking_hint'), onclick: async () => {
                try {
                    const d = await busy(b, () => api('auth.ranking', {visible: !user.ranking}));
                    user = d.user;
                    draw();
                    toast(t(user.ranking ? 'ranking_on' : 'ranking_off'), 'ok');
                } catch (e) {
                    toast(e.message, 'bad');
                }
            }
        }, icon('trophy'), h('span', t('ranking_show')), state);
        draw();
        return b;
    }

    function openAvatarShop(parent) {
        const Av = window.ThinkHopAvatars;
        if (!Av) return;
        if (parent) parent.close();
        const labelName = user ? (user.name || user.username || '?') : 'ThinkHop';
        const now = Av.parse(myAvatar());
        const pick = {
            character: now.character,
            background: now.background || 'violet',
            accessory: now.accessory,
            frame: now.frame
        };
        let kind = 'character';
        const dict = {
            character: Av.CHARACTERS,
            accessory: Av.ACCESSORIES,
            frame: Av.FRAMES,
            background: Av.BACKGROUNDS
        };
        const item = id => shopItems().find(x => x.id === id);
        const owned = id => !id || !!(item(id) && item(id).owned);
        const fmt = n => Number(n).toLocaleString(lang());
        const preview = h('div.av-preview');
        const buyBox = h('div.av-buy');
        const tabs = h('div');
        const grid = h('div.av-grid');
        const wallet = h('p.muted.small');
        const save = h('button.btn.btn-primary', {type: 'button', onclick: wear}, icon('tick'), t('save'));

        function draw() {
            const pts = walletBalance();
            const topParts = [pick.character ? Av.name(Av.CHARACTERS[pick.character]) : t('avatar_initial')];
            if (pick.accessory) topParts.push(Av.name(Av.ACCESSORIES[pick.accessory]));
            const subParts = [Av.name(Av.BACKGROUNDS[pick.background])];
            if (pick.frame) subParts.push(Av.name(Av.FRAMES[pick.frame]));
            preview.replaceChildren(
                Av.render(Av.encode(pick), labelName, 'xl'),
                h('div', h('strong', topParts.join(' · ')), h('span.muted', subParts.join(' · '))));
            tabs.replaceChildren(h('div.seg', [
                ['character', 'avatar_characters'],
                ['accessory', 'avatar_accessories'],
                ['frame', 'avatar_frames'],
                ['background', 'avatar_backgrounds'],
            ].map(([k, key]) => h('button' + (k === kind ? '.sel' : ''), {
                type: 'button', onclick: () => {
                    kind = k;
                    draw();
                }
            }, t(key)))));
            const items = shopItems().filter(x => x.kind === kind && dict[kind][x.id]);
            const emptyOpt = kind !== 'background' ? [{id: '', owned: true, price: 0}] : [];
            const tiles = emptyOpt.concat(items).map(x => {
                const on = pick[kind] === x.id;
                const face = Av.encode(Object.assign({}, pick, {[kind]: x.id}));
                const label = x.id ? Av.name(dict[kind][x.id]) : (kind === 'character' ? t('avatar_initial') : t('avatar_none'));
                return h('button.av-tile' + (on ? '.on' : '') + (x.owned ? '' : '.locked'), {
                        type: 'button', 'aria-pressed': String(on), onclick: () => {
                            pick[kind] = x.id;
                            draw();
                        }
                    }, Av.render(face, labelName, 'md'), h('span.av-name', label),
                    x.owned ? h('span.av-price.own', icon('tick'), x.price ? t('avatar_owned') : t('avatar_free')) : h('span.av-price', icon('star'), fmt(x.price)));
            });
            grid.replaceChildren(...tiles);
            // What is in the preview but not owned yet: buy it, one item at a time
            const missing = [pick.character, pick.accessory, pick.frame, pick.background].filter(id => !owned(id));
            buyBox.replaceChildren(...missing.map(id => {
                const it = item(id);
                if (!it) return null;
                const short = pts < it.price;
                const label = Av.name(Av.item(id));
                const b = h('button.btn.btn-block' + (short ? '.btn-soft' : '.btn-primary'), {
                    type: 'button', disabled: short || undefined, onclick: async () => {
                        if (!await confirmBox(t('avatar_buy_title', {name: label}), t('avatar_buy_text', {
                            n: fmt(it.price),
                            m: fmt(pts)
                        }), t('avatar_buy_ok'), t('cancel'))) return;
                        try {
                            await busy(b, async () => {
                                if (user) {
                                    if (store.get('pending', []).length) await sync();
                                    const d = await api('avatar.buy', {item: id});
                                    user = d.user;
                                } else {
                                    if (walletBalance() < it.price) throw new ApiError('not_enough_points');
                                    const map = store.get('ownedAvatars', {});
                                    map[id] = it.price;
                                    store.set('ownedAvatars', map);
                                }
                            });
                            toast(t('avatar_bought', {name: label}), 'ok');
                            onChange();
                            draw();
                        } catch (e) {
                            toast(e.message, 'bad');
                        }
                    }
                }, icon('star'), t('avatar_buy_btn', {name: label, n: fmt(it.price)}));
                return h('div.av-buy-row', b, short ? h('p.muted.small', t('avatar_need', {n: fmt(it.price - pts)})) : null);
            }));
            save.disabled = !!missing.length;
            wallet.textContent = t('avatar_wallet', {n: fmt(pts)});
        }

        async function wear() {
            try {
                await busy(save, async () => {
                    if (user) {
                        const d = await api('avatar.set', pick);
                        user = d.user;
                    } else {
                        const code = Av.encode(pick);
                        store.set('avatar', code === 'violet' || code === ':violet' ? '' : code);
                    }
                });
                m.close();
                toast(t('avatar_saved'), 'ok');
                onChange();
                if (parent && user) showProfile();
            } catch (e) {
                toast(e.message, 'bad');
            }
        }

        const m = modal([
            h('h3', t('avatar_title')),
            preview, buyBox, tabs, grid, wallet,
            h('div.actions',
                h('button.btn.btn-ghost', {
                    type: 'button', onclick: () => {
                        m.close();
                        if (parent && user) showProfile();
                    }
                }, t('cancel')),
                save),
        ], {page: true});
        m.box.classList.add('av-modal');
        draw();
    }

    /** Installed, the picture, the friends and the settings of the game are in the tab "Account" (game.js): here is the account itself. */
    function showAccount() {
        const row = (name, label, open, kind) => h('button' + (kind || ''), {type: 'button', onclick: open}, icon(name), h('span', label), icon('next'));
        const m = modal([h('h3', t('app_account')),
            h('p.muted.account-who', {'data-select': ''}, [user.username ? '@' + user.username : '', user.email].filter(Boolean).join(' · ')),
            h('div.menu-list.app-group',
                row('pen', t('profile_edit'), () => showProfileForm(m)),
                row('user', t(user.username ? 'username_change' : 'username_title'), () => showUsernameForm(m)),
                row('key', t(user.hasPassword ? 'password_change' : 'password_set'), () => showPasswordForm(m)),
                window.Identity ? row('shield', window.Identity.text('methods'), window.Identity.methods) : null,
                rankingToggle()),
            h('p.app-hint', t('ranking_hint')),
            h('div.menu-list.app-group',
                h('button', {type: 'button', onclick: () => signOut(m)}, icon('exit'), h('span', t('sign_out'))),
                h('button.danger', {type: 'button', onclick: () => showDelete(m)}, icon('trash'), h('span', t('delete_account'))))], {page: true});
    }

    function showProfile() {
        if (IN_APP) return showAccount();
        const Av = window.ThinkHopAvatars;
        const pic = Av ? Av.render(myAvatar(), user.name, 'lg') : h('span.avatar', (user.name || '?').slice(0, 1).toUpperCase());
        const m = modal([
            h('div.profile-head',
                h('button.avatar-edit', {
                    type: 'button', title: t('avatar_change'), 'aria-label': t('avatar_change'),
                    onclick: () => openAvatarShop(m),
                }, pic, h('i', icon('pen'))),
                h('div', h('h3', t('hello', {name: user.name.split(' ')[0]})), h('p.muted', user.username ? `@${user.username} · ${user.email}` : user.email))),
            h('div.menu-list',
                h('button', {
                    type: 'button',
                    onclick: () => openAvatarShop(m)
                }, icon('image'), h('span', t('avatar_title'))),
                h('button', {
                    type: 'button',
                    onclick: () => showProfileForm(m)
                }, icon('pen'), h('span', t('profile_edit'))),
                h('button', {
                    type: 'button',
                    onclick: () => showUsernameForm(m)
                }, icon('user'), h('span', t(user.username ? 'username_change' : 'username_title'))),
                h('button', {
                    type: 'button',
                    onclick: () => showPasswordForm(m)
                }, icon('key'), h('span', t(user.hasPassword ? 'password_change' : 'password_set'))),
                window.Identity ? h('button', {
                    type: 'button',
                    onclick: window.Identity.methods
                }, icon('user'), h('span', window.Identity.text('methods'))) : null,
                rankingToggle(),
                h('button', {
                    type: 'button',
                    onclick: () => window.ThinkHopSocial.showNotifications()
                }, icon('bell'), h('span', t('notify_title'))),
                window.ThinkHopReports ? h('button', {
                    type: 'button',
                    onclick: () => window.ThinkHopReports.showMine()
                }, icon('flag'), h('span', t('reports_mine'))) : null,
                window.ILLEROM_APP === 'apple' ? null : h('button', {type: 'button', onclick: showDonate}, icon('heart'), h('span', t('donate'))), // Apple allows no donations in the apps
                user.isAdmin ? h('a.menu-link', {href: 'admin.html'}, icon('shield'), h('span', t('admin_panel'))) : null,
                h('button', {type: 'button', onclick: () => signOut(m)}, icon('exit'), h('span', t('sign_out'))),
                h('button.danger', {
                    type: 'button',
                    onclick: () => showDelete(m)
                }, icon('trash'), h('span', t('delete_account')))),
        ]);
    }

    window.ThinkHopAccount = {
        start, addGame, games, api, nativeCall,
        enabled: () => config.accounts,
        installNeeded: () => !!config.installNeeded,
        needsAdmin: () => !!config.needsAdmin,
        user: () => user,
        avatar: myAvatar,
        avatarSpent,
        openAvatarShop,
        balance: walletBalance,
        open: () => (user ? (user.mustVerify ? showVerifyGate() : showProfile()) : (config.accounts ? showSignIn() : showAccountsOff())),
        askUsername: done => showUsernameForm(null, done),
        showDonate,
    };
})();
