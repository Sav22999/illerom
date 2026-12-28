/*
 * GameKit — reporting and blocking who one plays with, in the games where two people write to each other (kit.json: chat).
 * The server part, and what each action does, is in safety.php.
 *
 * In the page: <span data-gk-safety></span> where the button goes, next to what the other player writes; it is on the page
 * only during a game against someone. In the game:
 *   GameKit.safety.device()                      goes with every request to the rooms (device=…)
 *   GameKit.safety.sync({token, name, blocked})  after every answer of the server; sync(null) when the game is left
 *   GameKit.safety.start({onBlock})              only where a game cannot go on with who has been blocked
 * The chat (#chat) of who has been blocked gives way to a line that says so.
 */
(function () {
    'use strict';

    const {h, put, icon, modal, busy, t, lang, store} = GameKit.ui;
    const REASONS = ['abuse', 'threat', 'name', 'spam', 'other'];

    GameKitI18n.extend({
        en: {
            sf_button: 'Report or block', sf_title: 'Report or block {name}', sf_why: 'What happened?', sf_r_abuse: 'Insults or offensive messages', sf_r_threat: 'Threats or hate', sf_r_name: 'Offensive name', sf_r_spam: 'Spam or advertising', sf_r_other: 'Something else',
            sf_note: 'Details (optional)', sf_also: 'Block this player too', sf_also_text: 'You no longer see their messages and you will not meet them in random games.', sf_also_leave: 'You leave the game and you will not meet them in random games.',
            sf_sent_with: 'The report includes the names and the messages of this game. The other player is not told.', sf_send: 'Send report', sf_only: 'Just block', sf_sent: 'Report sent. Thank you.', sf_sent_blocked: 'Report sent, player blocked.', sf_blocked: 'Player blocked.',
            sf_line: 'You blocked {name}: you no longer see their messages.', sf_undo: 'Unblock', sf_undone: 'Player unblocked.', sf_list: 'Blocked players', sf_list_empty: 'You have not blocked anyone on this device.', sf_rules: 'Be kind: insults are hidden and can be reported.',
            sf_silenced: 'You cannot write or look for random opponents for now: other players have reported you.', sf_too_many: 'You have sent many reports: try again tomorrow.', sf_failed: 'It did not work: try again.', sf_choose: 'Choose what happened.',
        },
        it: {
            sf_button: 'Segnala o blocca', sf_title: 'Segnala o blocca {name}', sf_why: 'Che cosa è successo?', sf_r_abuse: 'Insulti o messaggi offensivi', sf_r_threat: 'Minacce o odio', sf_r_name: 'Nome offensivo', sf_r_spam: 'Spam o pubblicità', sf_r_other: 'Altro',
            sf_note: 'Dettagli (facoltativi)', sf_also: 'Blocca anche questo giocatore', sf_also_text: 'Non vedi più i suoi messaggi e non lo incontri nelle partite casuali.', sf_also_leave: 'Lasci la partita e non lo incontri nelle partite casuali.',
            sf_sent_with: 'La segnalazione comprende i nomi e i messaggi di questa partita. L’altro giocatore non viene avvisato.', sf_send: 'Invia segnalazione', sf_only: 'Blocca e basta', sf_sent: 'Segnalazione inviata. Grazie.', sf_sent_blocked: 'Segnalazione inviata, giocatore bloccato.', sf_blocked: 'Giocatore bloccato.',
            sf_line: 'Hai bloccato {name}: non vedi più i suoi messaggi.', sf_undo: 'Sblocca', sf_undone: 'Giocatore sbloccato.', sf_list: 'Giocatori bloccati', sf_list_empty: 'Su questo dispositivo non hai bloccato nessuno.', sf_rules: 'Sii gentile: gli insulti vengono nascosti e si possono segnalare.',
            sf_silenced: 'Per ora non puoi scrivere né cercare avversari casuali: altri giocatori ti hanno segnalato.', sf_too_many: 'Hai inviato molte segnalazioni: riprova domani.', sf_failed: 'Non ha funzionato: riprova.', sf_choose: 'Scegli che cosa è successo.',
        },
        es: {
            sf_button: 'Denunciar o bloquear', sf_title: 'Denunciar o bloquear a {name}', sf_why: '¿Qué ha pasado?', sf_r_abuse: 'Insultos o mensajes ofensivos', sf_r_threat: 'Amenazas u odio', sf_r_name: 'Nombre ofensivo', sf_r_spam: 'Spam o publicidad', sf_r_other: 'Otra cosa',
            sf_note: 'Detalles (opcional)', sf_also: 'Bloquear también a este jugador', sf_also_text: 'Dejas de ver sus mensajes y no te lo encontrarás en partidas aleatorias.', sf_also_leave: 'Sales de la partida y no te lo encontrarás en partidas aleatorias.',
            sf_sent_with: 'La denuncia incluye los nombres y los mensajes de esta partida. No avisamos al otro jugador.', sf_send: 'Enviar denuncia', sf_only: 'Solo bloquear', sf_sent: 'Denuncia enviada. Gracias.', sf_sent_blocked: 'Denuncia enviada, jugador bloqueado.', sf_blocked: 'Jugador bloqueado.',
            sf_line: 'Has bloqueado a {name}: ya no ves sus mensajes.', sf_undo: 'Desbloquear', sf_undone: 'Jugador desbloqueado.', sf_list: 'Jugadores bloqueados', sf_list_empty: 'No has bloqueado a nadie en este dispositivo.', sf_rules: 'Sé amable: los insultos se ocultan y se pueden denunciar.',
            sf_silenced: 'Por ahora no puedes escribir ni buscar rivales aleatorios: otros jugadores te han denunciado.', sf_too_many: 'Has enviado muchas denuncias: inténtalo mañana.', sf_failed: 'No ha funcionado: inténtalo de nuevo.', sf_choose: 'Elige qué ha pasado.',
        },
        fr: {
            sf_button: 'Signaler ou bloquer', sf_title: 'Signaler ou bloquer {name}', sf_why: 'Que s’est-il passé ?', sf_r_abuse: 'Insultes ou messages offensants', sf_r_threat: 'Menaces ou haine', sf_r_name: 'Nom offensant', sf_r_spam: 'Spam ou publicité', sf_r_other: 'Autre chose',
            sf_note: 'Détails (facultatif)', sf_also: 'Bloquer aussi ce joueur', sf_also_text: 'Tu ne vois plus ses messages et tu ne le croiseras plus dans les parties au hasard.', sf_also_leave: 'Tu quittes la partie et tu ne le croiseras plus dans les parties au hasard.',
            sf_sent_with: 'Le signalement contient les noms et les messages de cette partie. L’autre joueur n’est pas prévenu.', sf_send: 'Envoyer le signalement', sf_only: 'Bloquer seulement', sf_sent: 'Signalement envoyé. Merci.', sf_sent_blocked: 'Signalement envoyé, joueur bloqué.', sf_blocked: 'Joueur bloqué.',
            sf_line: 'Tu as bloqué {name} : tu ne vois plus ses messages.', sf_undo: 'Débloquer', sf_undone: 'Joueur débloqué.', sf_list: 'Joueurs bloqués', sf_list_empty: 'Tu n’as bloqué personne sur cet appareil.', sf_rules: 'Reste sympa : les insultes sont masquées et peuvent être signalées.',
            sf_silenced: 'Pour l’instant, tu ne peux ni écrire ni chercher d’adversaire au hasard : d’autres joueurs t’ont signalé.', sf_too_many: 'Tu as envoyé beaucoup de signalements : réessaie demain.', sf_failed: 'Ça n’a pas marché : réessaie.', sf_choose: 'Choisis ce qui s’est passé.',
        },
        de: {
            sf_button: 'Melden oder blockieren', sf_title: '{name} melden oder blockieren', sf_why: 'Was ist passiert?', sf_r_abuse: 'Beleidigungen oder anstößige Nachrichten', sf_r_threat: 'Drohungen oder Hass', sf_r_name: 'Anstößiger Name', sf_r_spam: 'Spam oder Werbung', sf_r_other: 'Etwas anderes',
            sf_note: 'Details (freiwillig)', sf_also: 'Diese Person auch blockieren', sf_also_text: 'Du siehst ihre Nachrichten nicht mehr und triffst sie nicht in Zufallsspielen.', sf_also_leave: 'Du verlässt das Spiel und triffst sie nicht in Zufallsspielen.',
            sf_sent_with: 'Die Meldung enthält die Namen und Nachrichten dieses Spiels. Die andere Person erfährt nichts davon.', sf_send: 'Meldung senden', sf_only: 'Nur blockieren', sf_sent: 'Meldung gesendet. Danke.', sf_sent_blocked: 'Meldung gesendet, Person blockiert.', sf_blocked: 'Person blockiert.',
            sf_line: 'Du hast {name} blockiert und siehst keine Nachrichten mehr.', sf_undo: 'Freigeben', sf_undone: 'Blockierung aufgehoben.', sf_list: 'Blockierte Personen', sf_list_empty: 'Du hast auf diesem Gerät niemanden blockiert.', sf_rules: 'Bleib freundlich: Beleidigungen werden ausgeblendet und können gemeldet werden.',
            sf_silenced: 'Du kannst vorerst weder schreiben noch Zufallsgegner suchen: Andere haben dich gemeldet.', sf_too_many: 'Du hast viele Meldungen gesendet: Versuch es morgen wieder.', sf_failed: 'Das hat nicht geklappt: Versuch es noch einmal.', sf_choose: 'Wähle aus, was passiert ist.',
        },
        pt: {
            sf_button: 'Denunciar ou bloquear', sf_title: 'Denunciar ou bloquear {name}', sf_why: 'O que aconteceu?', sf_r_abuse: 'Insultos ou mensagens ofensivas', sf_r_threat: 'Ameaças ou ódio', sf_r_name: 'Nome ofensivo', sf_r_spam: 'Spam ou publicidade', sf_r_other: 'Outra coisa',
            sf_note: 'Detalhes (opcional)', sf_also: 'Bloquear também este jogador', sf_also_text: 'Você não vê mais as mensagens dele e não o encontra em partidas aleatórias.', sf_also_leave: 'Você sai da partida e não o encontra em partidas aleatórias.',
            sf_sent_with: 'A denúncia inclui os nomes e as mensagens desta partida. O outro jogador não é avisado.', sf_send: 'Enviar denúncia', sf_only: 'Só bloquear', sf_sent: 'Denúncia enviada. Obrigado.', sf_sent_blocked: 'Denúncia enviada, jogador bloqueado.', sf_blocked: 'Jogador bloqueado.',
            sf_line: 'Você bloqueou {name}: não vê mais as mensagens dele.', sf_undo: 'Desbloquear', sf_undone: 'Jogador desbloqueado.', sf_list: 'Jogadores bloqueados', sf_list_empty: 'Você não bloqueou ninguém neste dispositivo.', sf_rules: 'Seja gentil: os insultos são ocultados e podem ser denunciados.',
            sf_silenced: 'Por enquanto você não pode escrever nem procurar adversários aleatórios: outros jogadores denunciaram você.', sf_too_many: 'Você enviou muitas denúncias: tente amanhã.', sf_failed: 'Não funcionou: tente de novo.', sf_choose: 'Escolha o que aconteceu.',
        },
        zh: {
            sf_button: '举报或屏蔽', sf_title: '举报或屏蔽 {name}', sf_why: '发生了什么？', sf_r_abuse: '辱骂或冒犯性消息', sf_r_threat: '威胁或仇恨言论', sf_r_name: '冒犯性名字', sf_r_spam: '垃圾信息或广告', sf_r_other: '其他',
            sf_note: '详细说明（可选）', sf_also: '同时屏蔽该玩家', sf_also_text: '你将不再看到对方的消息，随机对局中也不会再遇到对方。', sf_also_leave: '你将离开本局，随机对局中也不会再遇到对方。',
            sf_sent_with: '举报包含本局双方的名字和消息。对方不会收到通知。', sf_send: '提交举报', sf_only: '仅屏蔽', sf_sent: '举报已提交，谢谢。', sf_sent_blocked: '举报已提交，玩家已屏蔽。', sf_blocked: '玩家已屏蔽。',
            sf_line: '你已屏蔽 {name}，不再看到对方的消息。', sf_undo: '取消屏蔽', sf_undone: '已取消屏蔽。', sf_list: '已屏蔽的玩家', sf_list_empty: '你在此设备上没有屏蔽任何人。', sf_rules: '请友善交流：辱骂会被隐藏，也可以被举报。',
            sf_silenced: '你暂时不能发消息，也不能寻找随机对手：有其他玩家举报了你。', sf_too_many: '你提交的举报过多，请明天再试。', sf_failed: '操作失败，请重试。', sf_choose: '请选择发生了什么。',
        },
        ru: {
            sf_button: 'Пожаловаться или заблокировать', sf_title: '{name}: пожаловаться или заблокировать', sf_why: 'Что случилось?', sf_r_abuse: 'Оскорбления или грубые сообщения', sf_r_threat: 'Угрозы или ненависть', sf_r_name: 'Оскорбительное имя', sf_r_spam: 'Спам или реклама', sf_r_other: 'Другое',
            sf_note: 'Подробности (необязательно)', sf_also: 'Также заблокировать игрока', sf_also_text: 'Его сообщения больше не видны, и в случайных играх вы не встретитесь.', sf_also_leave: 'Игра закончится, и в случайных играх вы не встретитесь.',
            sf_sent_with: 'В жалобу входят имена и сообщения этой игры. Другой игрок о ней не узнает.', sf_send: 'Отправить жалобу', sf_only: 'Только заблокировать', sf_sent: 'Жалоба отправлена. Спасибо.', sf_sent_blocked: 'Жалоба отправлена, игрок заблокирован.', sf_blocked: 'Игрок заблокирован.',
            sf_line: 'Игрок {name} заблокирован: его сообщения больше не видны.', sf_undo: 'Разблокировать', sf_undone: 'Игрок разблокирован.', sf_list: 'Заблокированные игроки', sf_list_empty: 'На этом устройстве никто не заблокирован.', sf_rules: 'Будь вежлив: оскорбления скрываются, на них можно пожаловаться.',
            sf_silenced: 'Пока нельзя писать и искать случайных соперников: на тебя пожаловались другие игроки.', sf_too_many: 'Слишком много жалоб: попробуй завтра.', sf_failed: 'Не получилось: попробуй ещё раз.', sf_choose: 'Выбери, что случилось.',
        },
        ar: {
            sf_button: 'إبلاغ أو حظر', sf_title: 'الإبلاغ عن {name} أو حظره', sf_why: 'ماذا حدث؟', sf_r_abuse: 'إهانات أو رسائل مسيئة', sf_r_threat: 'تهديد أو كراهية', sf_r_name: 'اسم مسيء', sf_r_spam: 'رسائل مزعجة أو إعلانات', sf_r_other: 'شيء آخر',
            sf_note: 'التفاصيل (اختياري)', sf_also: 'حظر هذا اللاعب أيضًا', sf_also_text: 'لن ترى رسائله بعد الآن ولن تلتقي به في المباريات العشوائية.', sf_also_leave: 'ستغادر المباراة ولن تلتقي به في المباريات العشوائية.',
            sf_sent_with: 'يتضمن البلاغ الأسماء ورسائل هذه المباراة. لن يُخطَر اللاعب الآخر.', sf_send: 'إرسال البلاغ', sf_only: 'الحظر فقط', sf_sent: 'تم إرسال البلاغ. شكرًا.', sf_sent_blocked: 'تم إرسال البلاغ وحظر اللاعب.', sf_blocked: 'تم حظر اللاعب.',
            sf_line: 'لقد حظرت {name}: لن ترى رسائله بعد الآن.', sf_undo: 'إلغاء الحظر', sf_undone: 'تم إلغاء الحظر.', sf_list: 'اللاعبون المحظورون', sf_list_empty: 'لم تحظر أحدًا على هذا الجهاز.', sf_rules: 'كن لطيفًا: الإهانات تُخفى ويمكن الإبلاغ عنها.',
            sf_silenced: 'لا يمكنك الكتابة أو البحث عن خصوم عشوائيين حاليًا: أبلغ عنك لاعبون آخرون.', sf_too_many: 'أرسلت بلاغات كثيرة: حاول غدًا.', sf_failed: 'لم ينجح الأمر: حاول مجددًا.', sf_choose: 'اختر ما حدث.',
        },
    });

    /** The random code of this device: it lets the server keep two players apart. It says nothing about who plays. */
    function device() {
        let d = store.get('device', '');
        if (!/^[0-9a-f]{32}$/.test(d)) {
            const a = new Uint8Array(16);
            crypto.getRandomValues(a);
            d = Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
            store.set('device', d);
        }
        return d;
    }

    async function call(action, data) {
        const form = new FormData();
        for (const [k, v] of Object.entries(Object.assign({action, device: device()}, data))) form.append(k, v);
        let d;
        try {
            d = await (await fetch('api/index.php', {method: 'POST', body: form})).json();
        } catch (e) {
            d = {error: 'network'};
        }
        if (d.error) throw new Error(t(d.error === 'too_many_reports' ? 'sf_too_many' : 'sf_failed'));
        return d;
    }

    let now = null; // the game against someone: {token, name, blocked}
    let options = {};
    let drawn = '';

    function sync(game) {
        now = game && game.token && game.name ? game : null;
        const key = JSON.stringify([lang(), now && now.name, now && !!now.blocked]);
        if (key === drawn) return;
        drawn = key;
        for (const el of document.querySelectorAll('[data-gk-safety]')) {
            put(el, now ? h('button.gk-safety', {type: 'button', title: t('sf_button'), 'aria-label': t('sf_button'), onclick: open}, icon('shield')) : null);
        }
        const chat = document.getElementById('chat');
        if (!chat) return;
        const hide = !!(now && now.blocked);
        let line = chat.querySelector('.gk-chat-line');
        if (!now) {
            if (line) line.remove();
        } else {
            if (!line) chat.querySelector('ol').before(line = h('p.gk-chat-line'));
            if (hide) put(line, t('sf_line', {name: now.name}), ' ', h('button.gk-link', {type: 'button', onclick: undo}, t('sf_undo')));
            else put(line, t('sf_rules'));
        }
        chat.classList.toggle('gk-blocked', hide);
    }

    const say = (key, kind) => GameKit.toast(t(key), kind || 'ok');

    function undo() {
        const g = now;
        if (!g) return;
        call('safety_unblock', {token: g.token}).then(() => {
            if (now && now.token === g.token) sync(Object.assign({}, now, {blocked: false}));
            say('sf_undone');
        }).catch(e => GameKit.toast(e.message, 'bad'));
    }

    /** After a block: the friendship goes too (an invitation needs it), and the game does what it must. */
    function blocked(g) {
        const opp = GameKit.online.opponent();
        if (opp && opp.friend && GameKit.online.unfriend) GameKit.online.unfriend(opp.username);
        if (now && now.token === g.token) sync(Object.assign({}, now, {blocked: true}));
        if (options.onBlock) options.onBlock();
    }

    function open() {
        const g = now;
        if (!g) return;
        const note = h('textarea', {rows: 2, maxlength: 300});
        const also = h('input', {type: 'checkbox', checked: !g.blocked, disabled: g.blocked});
        const error = h('p.gk-error', {role: 'alert'});
        const run = (btn, action, data, done) => busy(btn, async () => {
            error.textContent = '';
            try {
                const d = await call(action, Object.assign({token: g.token}, data));
                m.close();
                say(done);
                if (d.blocked && !g.blocked) blocked(g);
            } catch (e) {
                error.textContent = e.message;
            }
        });
        const m = modal(h('form.gk-report', {
                onsubmit: e => {
                    e.preventDefault();
                    const reason = e.target.elements.reason.value;
                    if (!reason) return void (error.textContent = t('sf_choose'));
                    const block = !g.blocked && also.checked;
                    run(e.target.querySelector('[type=submit]'), 'safety_report', {reason, note: note.value, block: block ? 1 : ''}, block ? 'sf_sent_blocked' : 'sf_sent');
                }
            },
            h('h3', t('sf_title', {name: g.name})),
            h('fieldset', h('legend', t('sf_why')), REASONS.map(r => h('label.gk-check', h('input', {type: 'radio', name: 'reason', value: r}), h('span', t('sf_r_' + r))))),
            h('label.gk-field', h('span', t('sf_note')), note),
            g.blocked ? null : h('label.gk-check', also, h('span', h('strong', t('sf_also')), h('small.gk-muted', t(options.onBlock ? 'sf_also_leave' : 'sf_also_text')))),
            h('small.gk-muted', t('sf_sent_with')),
            error,
            h('div.gk-actions',
                g.blocked ? null : h('button.gk-btn.gk-ghost', {type: 'button', onclick: e => run(e.currentTarget, 'safety_block', {}, 'sf_blocked')}, t('sf_only')),
                h('button.gk-btn.gk-danger', {type: 'submit'}, t('sf_send'))),
            h('button.gk-link', {type: 'button', onclick: list}, t('sf_list'))), {nofocus: true});
    }

    /** Who has been blocked from this device, to change one's mind. */
    async function list() {
        const body = h('div.gk-list', t('loading'));
        modal([h('h3', t('sf_list')), body], {nofocus: true});
        const draw = async () => {
            try {
                const d = await call('safety_list');
                put(body, d.blocked.length ? d.blocked.map(x => h('div.gk-blocked-row', h('span', h('strong', x.name), h('small.gk-muted', new Date(x.day + 'T12:00:00').toLocaleDateString(lang()))),
                    h('button.gk-btn.gk-ghost', {
                        type: 'button', onclick: e => busy(e.currentTarget, async () => {
                            try {
                                await call('safety_unblock', {id: x.id});
                                say('sf_undone');
                                await draw();
                            } catch (err) {
                                GameKit.toast(err.message, 'bad');
                            }
                        })
                    }, t('sf_undo')))) : h('p.gk-muted', t('sf_list_empty')));
            } catch (e) {
                put(body, h('p.gk-error', e.message));
            }
        };
        draw();
    }

    GameKit.safety = {
        device, sync, open, list,
        start(o) {
            options = o || {};
        },
        /** The error of the rooms for who has been silenced by an administrator, in the language of the player. */
        silenced: () => GameKit.toast(t('sf_silenced'), 'bad'),
    };
})();
