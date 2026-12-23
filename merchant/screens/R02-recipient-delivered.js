/* R02 · Recipient delivered — delivered time, code verified / signed by, photo proof, rate the delivery,
   "Was anything wrong?" report, and a gentle EasyMove promo. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const fmt = EM.fmt;
  const MA = window.MA;

  const PROBLEMS = ['Something was damaged', 'Something is missing', 'Delivered to the wrong place', 'Rider was rude or unsafe', 'Something else'];

  function ReportForm({ o, k, close }) {
    const [p, setP] = useState('');
    const [t, setT] = useState('');
    const st = o.stops[k];
    const send = () => {
      EM.set((s) => {
        const key = MA.trackKey(o, k);
        s.track[key] = Object.assign({}, s.track[key], { report: p, reportText: t.trim(), reportedAt: EM.nowHM() });
        const oo = s.orders.find((x) => x.id === o.id);
        oo.timeline.push([MA.storyHM(oo), MA.first(st.recipient) + ' reported a problem: ' + p.toLowerCase()]);
        s.notifications.unshift({ id: EM.uid('N-'), unread: true, icon: 'triangle-alert', title: MA.first(st.recipient) + ' reported a problem on ' + o.id, body: p + (t.trim() ? ' · ' + t.trim() : ''), time: EM.nowHM(), date: EM.TODAY, href: '/app/orders/' + o.id + '/report' });
      });
      close(); EM.toast('Thanks, we\'ve told ' + EM.state().company.short, { sub: 'They can open a claim with the photos from this delivery.' });
    };
    return html`<div class="modal-bd col gap-12">
        <span class="small muted">We'll pass this to ${EM.state().company.short}, who sent the delivery. They can raise a claim with EasyMove.</span>
        <div class="ma-group">${PROBLEMS.map((x) => html`<button type="button" key=${x} class=${EM.cx('ma-radio', p === x && 'on')} aria-pressed=${p === x} onClick=${() => setP(x)}><span class="rd"></span>${x}</button>`)}</div>
        ${h(EM.Field, { label: 'What happened?', optional: true }, html`<textarea class="textarea" placeholder="For example: one carton was dented" value=${t} onInput=${(e) => setT(e.target.value)}></textarea>`)}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!p} onClick=${send}>Send to ${EM.state().company.short}</button></div>`;
  }

  function AppLink({ close }) {
    const [v, setV] = useState('');
    const ph = MA.validPhone(v);
    return html`<div class="modal-bd col gap-12">
        <span class="body">Book a motorcycle, car or truck in under a minute. Same-day across Singapore, with live tracking like this page.</span>
        <div class="row gap-12">${['v1', 'v2', 'v6'].map((x) => html`<div key=${x} class="ma-card grow" style="padding:8px"><img src=${EM.asset('vehicles/' + x + '.webp')} alt="" style="width:100%;height:52px;object-fit:contain" /></div>`)}</div>
        ${h(EM.Field, { label: 'Text me a download link', error: v && !ph ? 'Use a Singapore mobile number' : null, hint: 'One SMS. We won\'t use your number for anything else.' }, html`<div class="prefix-wrap lg"><span>+65</span><input inputmode="tel" placeholder="9123 4567" value=${v} onInput=${(e) => setV(e.target.value)} /></div>`)}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Not now</button><button type="button" class="btn btn-primary" disabled=${!ph} onClick=${() => { close(); EM.toast('Download link sent', { sub: ph, track: true }); }}>Send link</button></div>`;
  }
  const promo = () => EM.sheet({ title: 'Send something yourself', render: (close) => h(AppLink, { close }) });

  function RecipientDelivered({ params, query }) {
    const s = EM.useStore();
    const o = s.orders.find((x) => x.id === params.id);
    const [stars, setStars] = useState(5);
    const [text, setText] = useState('');
    const [editing, setEditing] = useState(false);
    const qs = query.stop ? '?stop=' + query.stop : '';
    const back = () => EM.go('/track/' + params.id + qs);
    if (!o) return html`<${EM.Screen} header=${h(MA.TrackHeader, { o: null, back })}>${h(EM.Empty, { icon: 'link-2-off', title: 'This link isn\'t working', sub: 'The delivery may have been removed or the link has expired.' })}</${EM.Screen}>`;
    const k = MA.trackIdx(o, query);
    const st = o.stops[k];
    const key = MA.trackKey(o, k);
    const rec = s.track[key] || {};
    const header = h(MA.TrackHeader, { o, back });

    if (st.status !== 'delivered' || o.stage === 'cancelled') {
      return html`<${EM.Screen} header=${header}>
        <div class="col gap-12">
          <section class="ma-card col gap-12" style="align-items:center;text-align:center;padding:28px 20px">
            <span class="ma-check" style="background:var(--info-bg);color:var(--info)">${EM.icon(o.stage === 'cancelled' ? 'circle-x' : 'truck', 26)}</span>
            <h1 class="title" style="margin:0">${o.stage === 'cancelled' ? 'This delivery was cancelled' : 'Not delivered yet'}</h1>
            <span class="small muted">${o.stage === 'cancelled' ? 'Contact ' + s.company.short + ' if you have questions.' : st.name + ' · arriving at ' + (o.stage === 'picked_up' ? '' : 'about ') + MA.stopEta(o, k) + '. Proof of delivery shows here once ' + MA.first(st.recipient) + '\'s stop is done.'}</span>
            <button type="button" class="btn btn-primary btn-block mt-8" onClick=${back}>${EM.icon('navigation', 18)}Back to live tracking</button>
          </section>
          <button type="button" class="btn btn-secondary" onClick=${MA.contactSender}>${EM.icon('building-2', 18)}Contact ${s.company.short}</button>
        </div>
      </${EM.Screen}>`;
    }

    const seed = MA.seed(o.id + st.name);
    const street = st.address.split(',')[0];
    const rated = rec.rating && !editing;
    const send = () => {
      EM.set((s2) => {
        s2.track[key] = Object.assign({}, s2.track[key], { rating: stars, comment: text.trim(), ratedAt: EM.nowHM() });
        const oo = s2.orders.find((x) => x.id === o.id);
        oo.stops[k].recipientRating = stars;
        oo.timeline.push([MA.storyHM(oo), MA.first(st.recipient) + ' rated the delivery ' + stars + ' star' + (stars > 1 ? 's' : '')]);
        s2.notifications.unshift({ id: EM.uid('N-'), unread: true, icon: 'star', title: MA.first(st.recipient) + ' rated ' + o.id + ' ' + stars + ' stars', body: text.trim() || st.name, time: EM.nowHM(), date: EM.TODAY, href: '/app/orders/' + o.id });
      });
      setEditing(false);
      EM.toast('Thanks for your rating', { sub: 'Shared with ' + s.company.short + ' and EasyMove' });
    };

    return html`<${EM.Screen} header=${header}>
      <div class="col gap-16">
        <section class="ma-card col gap-8" style="align-items:center;text-align:center;padding:24px 16px" aria-label="Delivered">
          <span class="ma-check">${EM.icon('check', 28, { stroke: 2.6 })}</span>
          <h1 class="sora" style="margin:4px 0 0;font-size:28px;line-height:34px;font-weight:700;letter-spacing:-0.02em">Delivered at ${st.deliveredAt}</h1>
          <span class="small muted">${fmt.date(o.date)} · ${st.name}</span>
          <span class="mt-4">${h(EM.Pill, { tone: 'ok' }, st.pod === 'otp' ? 'Handover code verified · ' + st.recipient : st.pod === 'photo' ? 'Photo at drop-off · ' + st.recipient : 'Signed by ' + (st.signedBy || st.recipient))}</span>
        </section>

        <section class="ma-card col gap-10" aria-label="Proof of delivery">
          ${h(EM.Photo, { seed, w: '100%', h: 176, stamp: 'Drop-off photo · ' + st.deliveredAt, onClick: () => EM.viewPhoto({ seed, title: 'Drop-off photo · ' + st.name, stamp: fmt.date(o.date) + ' · ' + st.deliveredAt + ' · GPS tagged' }), label: 'Proof of delivery photo: ' + (o.items ? o.items.desc.toLowerCase() : 'items') + ' at ' + st.name + ', ' + st.deliveredAt })}
          ${st.pod === 'signature' && html`<div class="row gap-10"><span class="tiny muted">Signature</span>${h(EM.Photo, { kind: 'signature', seed: MA.hash(st.recipient) % 2, w: 120, h: 44, radius: 8, style: 'border:1px solid var(--line)' })}<span class="tiny muted">${st.signedBy || st.recipient}</span></div>`}
          <span class="tiny muted row gap-6">${EM.icon('map-pin', 14)}Proof of delivery · geotagged at ${street}</span>
        </section>

        <section class="ma-card col gap-12" aria-label="Rate your delivery">
          ${rated ? html`<div class="col gap-8" style="align-items:flex-start">
              <h2 class="h2" style="margin:0">Thanks, ${MA.first(st.recipient)}</h2>
              <span class="small muted">Your rating is shared with ${s.company.short} and EasyMove.</span>
              ${h(EM.Stars, { value: rec.rating, size: 26 })}
              ${rec.comment && html`<p class="small" style="background:var(--paper-alt);border-radius:10px;padding:10px 12px;margin:0">"${rec.comment}"</p>`}
              <button type="button" class="btn btn-link btn-sm" style="padding:0" onClick=${() => { setStars(rec.rating); setText(rec.comment || ''); setEditing(true); }}>Change rating</button>
            </div>`
          : html`<div class="col gap-2"><h2 class="h2" style="margin:0">How was your delivery?</h2><span class="small muted">Your rating goes to ${s.company.short} and EasyMove.</span></div>
            <div class="ma-rate">${h(EM.Stars, { value: stars, onChange: setStars, size: 34 })}</div>
            ${h(EM.Field, { label: 'Anything to add?', optional: true }, html`<textarea class="textarea" maxlength="300" placeholder=${'All ' + (o.items ? o.items.qty + ' cartons' : 'items') + ' arrived intact. Thank you!'} value=${text} onInput=${(e) => setText(e.target.value)}></textarea>`)}
            <button type="button" class="btn btn-primary btn-block btn-lg" disabled=${!stars} onClick=${send}>Send rating</button>`}
        </section>

        ${rec.report ? h(EM.Note, { tone: 'info', title: 'Problem reported' }, rec.report + '. ' + s.company.short + ' will get back to you.')
        : html`<button type="button" class="btn btn-ghost" style="align-self:center" onClick=${() => EM.sheet({ title: 'Was anything wrong?', render: (close) => h(ReportForm, { o, k, close }) })}>${EM.icon('triangle-alert', 18)}Was anything wrong?</button>`}

        <section class="ma-card dark col gap-10" style="background:var(--ink);border-color:var(--ink);color:#fff" aria-label="EasyMove">
          <div class="row between"><${EM.Logo} white=${true} height=${20} /><span class="tag" style="background:rgba(255,255,255,.12);color:#fff">From S$8</span></div>
          <b class="sora" style="font-size:18px;line-height:24px">Send something yourself</b>
          <span class="small" style="color:rgba(255,255,255,.75)">Motorcycles, cars and trucks on demand across Singapore. Track every delivery live, just like this one.</span>
          <button type="button" class="btn btn-white" onClick=${promo}>Send something with EasyMove${EM.icon('arrow-right', 18)}</button>
        </section>
        <span class="tiny muted center-t">Sent by ${s.company.short} with EasyMove · <button type="button" class="link-btn tiny" onClick=${MA.trackPrivacy}>Privacy</button></span>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/track/:id/delivered', RecipientDelivered, { code: 'R02', title: 'Recipient delivered', flow: 'recipient', surface: 'track', demo: '/track/EM-482913/delivered' });
})();
