/* C02 · Chat with rider — messages + order events, quick replies, text and photo messages,
   simulated rider replies, masked call, privacy note. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect, useRef } = EM;
  const MX = window.MX;
  const fmt = EM.fmt;
  const QUICK = {
    before: ['Loading bay B', 'Running 10 min late', 'Call me on arrival', 'Where are you now?', 'Thank you'],
    after: ['Where are you now?', 'Please handle with care', 'Call the recipient on arrival', 'Use the service lift', 'Thank you'],
  };

  function Chat({ params }) {
    const MB = window.MB;
    const s = EM.useStore();
    const o = s.orders.find((x) => x.id === params.id);
    const [text, setText] = useState('');
    const ref = useRef();
    const msgs = (s.chats && s.chats[params.id]) || [];
    const typing = MB.typing[params.id];
    useEffect(() => { if (o) MB.syncChat(o.id); }, [params.id, o && o.stage, o && (o.extras || []).length]);
    useEffect(() => { MB.markRead(params.id); const el = ref.current; if (el) el.scrollTop = el.scrollHeight; }, [msgs.length, typing]);
    if (!o) return html`<${EM.Screen} title="Chat" back="/app/orders">${h(EM.Empty, { icon: 'search-x', title: 'Order not found' })}</${EM.Screen}>`;
    MB.lastId = o.id;
    const r = o.rider;
    const rf = r ? MB.first(r.name) : 'the rider';
    const open = r && MX.isActive(o);
    const send = (t) => { const v = (t != null ? t : text).trim(); if (!v || !open) return; MB.sendChat(o.id, { text: v }); setText(''); };
    const photo = () => EM.camera({ title: 'Send a photo', hint: 'Show the rider where to go', onCapture: (shot) => MB.sendChat(o.id, { photo: shot.seed, text: '' }) });

    const header = html`<div class="col" style="flex:none;position:relative;z-index:5">
      <header class="scr-top" style="gap:8px">
        <button type="button" class="back" aria-label="Back" onClick=${() => EM.back('/app/orders/' + o.id + '/track')}>${EM.icon('chevron-left', 26)}</button>
        ${r ? h(EM.Avatar, { name: r.name, size: 36 }) : html`<${MB.Ico} name="user" size=${36} r=${999} />`}
        <div class="grow col" style="min-width:0"><b class="ellipsis" style="font-size:15px;line-height:20px">${r ? r.name : 'Rider chat'}</b><span class="tiny muted ellipsis" style="font-weight:500">${r ? r.plate + ' · ' + MX.vehicleLabel(o.vehicle) : o.id}</span></div>
        <button type="button" class="icon-btn round" style="width:44px;height:44px;margin-right:4px;background:var(--paper-alt)" aria-label=${'Call ' + rf + ' through EasyMove'} disabled=${!open} onClick=${() => MB.call(o)}>${EM.icon('phone', 20)}</button>
      </header>
      <div class="row gap-10" style="padding:10px 16px;background:var(--info-bg);border-bottom:1px solid var(--line)">
        <${MB.Ico} name="shield-check" tone="white" size=${32} r=${999} />
        <div class="col" style="min-width:0"><span class="small strong">Calls are connected through EasyMove</span><span class="tiny muted">Your number stays hidden. Chats are kept for 30 days.</span></div>
      </div>
    </div>`;

    const bubble = (m, i) => {
      if (m.from === 'system') return html`<span key=${i} class="mb-sys">${EM.icon('lock', 13)}${m.text}</span>`;
      if (m.from === 'event' && m.kind === 'extra') {
        const xx = (o.extras || [])[m.i];
        if (!xx) return null;
        if (xx.status === 'requested') return html`<div key=${i} class="col gap-12" style="align-self:stretch;background:var(--warn-bg);border-radius:14px;padding:14px">
          <div class="row-t gap-10"><${MB.Ico} name="hand-coins" tone="white" size=${32} r=${999} />
            <div class="grow col gap-2"><span class="tiny strong" style="color:var(--warn)">Needs your approval · <span class="tnum">${xx.requested}</span></span><span class="h3" style="font-size:14px;line-height:20px">${rf} requested ${/waiting/i.test(xx.label) ? 'a waiting fee' : 'an extra charge'}</span><span class="sora" style="font-size:18px;line-height:24px;font-weight:700;color:var(--red-deep)">${fmt.money(xx.amount, { sign: true })}</span></div></div>
          <a class="btn btn-primary btn-block" style="height:48px;font-size:16px" href=${'#/app/orders/' + o.id + '/extra'}>Review request</a>
        </div>`;
        return html`<span key=${i} class="mb-sys">${EM.icon('hand-coins', 13)}${xx.label.split(' (')[0]} ${fmt.money(xx.amount, { sign: true })} requested · ${xx.requested}</span>`;
      }
      if (m.from === 'event') return html`<span key=${i} class="mb-sys">${EM.icon(m.icon || 'info', 13)}${m.text} · ${m.time}</span>`;
      const me = m.from === 'me';
      return html`<div key=${i} class="col gap-4" style=${'max-width:280px;align-self:' + (me ? 'flex-end;align-items:flex-end' : 'flex-start;align-items:flex-start')}>
        ${m.photo != null ? h(EM.Photo, { seed: m.photo, w: 180, h: 135, radius: 14, stamp: 'Photo · ' + m.time, label: 'Photo sent at ' + m.time, onClick: () => EM.viewPhoto({ seed: m.photo, title: 'Photo', stamp: 'Sent ' + m.time }) }) : null}
        ${m.text ? html`<p class=${'mb-bub ' + (me ? 'me' : 'them')}>${m.text}</p>` : null}
        <span class="tiny muted tnum">${m.time}${me ? html` · ${typing || i < msgs.length - 1 ? 'Read' : 'Sent'}` : null}</span>
      </div>`;
    };

    const footer = open ? html`<div class="col gap-10" style="margin:-2px -20px -6px">
        <div class="chips scroll" role="group" aria-label="Quick replies" style="padding:0 16px">${QUICK[o.stage === 'picked_up' ? 'after' : 'before'].map((q) => html`<button type="button" key=${q} class="chip" onClick=${() => send(q)}>${q}</button>`)}</div>
        <form class="row gap-8" style="padding:0 16px" onSubmit=${(e) => { e.preventDefault(); send(); }}>
          <button type="button" class="icon-btn round" style="width:44px;height:44px;background:var(--paper-alt)" aria-label="Send a photo" onClick=${photo}>${EM.icon('camera', 20)}</button>
          <input class="input" type="text" aria-label=${'Message ' + rf} placeholder=${'Message ' + rf} value=${text} onInput=${(e) => setText(e.target.value)} style="flex:1;height:48px;border-radius:999px;padding:0 18px;font-size:15px;background:var(--paper-alt)" />
          <button type="submit" aria-label="Send" disabled=${!text.trim()} style=${'width:48px;height:48px;border:0;border-radius:999px;display:flex;align-items:center;justify-content:center;flex:none;color:#fff;background:' + (text.trim() ? 'var(--red)' : '#E0E0E0')}>${EM.icon('send', 20)}</button>
        </form>
      </div>`
      : html`<div class="note neutral">${EM.icon(r ? 'lock' : 'clock', 18)}<span>${!r ? 'Chat opens when a rider accepts your order.' : o.stage === 'completed' ? 'This order is complete, so the chat is closed. Need help? ' : 'This order was cancelled, so the chat is closed.'}${o.stage === 'completed' ? html`<a class="strong" href=${'#/app/orders/' + o.id + '/report'} style="color:var(--red-deep)">Report an issue</a>` : null}</span></div>`;

    return html`<${EM.Screen} header=${header} footer=${footer} pad=${false} bodyRef=${ref}>
      <div class="col gap-10" style="min-height:100%;justify-content:flex-end;padding:16px" aria-label=${'Messages with ' + rf} aria-live="polite">
        <span class="tiny muted strong center-t" style="font-weight:500">Today · ${o.id}</span>
        ${msgs.map(bubble)}
        ${typing ? html`<div class="col gap-4" style="align-self:flex-start"><span class="mb-dots" aria-label=${rf + ' is typing'}><i></i><i></i><i></i></span><span class="tiny muted">${rf} is typing…</span></div>` : null}
        ${!msgs.length && !typing ? h(EM.Empty, { icon: 'message-circle', title: r ? 'Say hello to ' + rf : 'No rider yet', sub: r ? 'Messages go through EasyMove. Your number stays hidden.' : 'You can chat once a rider accepts.' }) : null}
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/orders/:id/chat', Chat, { code: 'C02', title: 'Chat with rider', flow: 'track', surface: 'app', demo: '/app/orders/EM-482913/chat' });
})();
