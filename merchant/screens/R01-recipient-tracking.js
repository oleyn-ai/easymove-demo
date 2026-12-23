/* R01 · Recipient tracking — the mobile web page a recipient opens from the SMS link (no app chrome).
   Live ETA, moving rider, progress, handover code or signature notice, masked call, delivery instructions,
   contact sender, track another delivery. ?stop=1|2 picks the recipient (default: the OTP stop, as designed). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect, useRef } = EM;
  const fmt = EM.fmt;
  const MX = window.MX;
  const MA = window.MA;

  const QUICK = ['Leave at reception', 'Call me on arrival', 'Basement, next to the lift lobby', 'Use the service lift', 'Deliver before 11:00'];

  MA.TrackHeader = ({ o, back }) => html`<header class="scr-top ma-trackhd">
    <div class="row between gap-8">
      <div class="row gap-4">${back && html`<button type="button" class="icon-btn round" style="margin-left:-10px" aria-label="Back to tracking" onClick=${back}>${EM.icon('chevron-left', 24)}</button>`}<${EM.Logo} height=${22} /></div>
      <span class="tiny muted row gap-4">${EM.icon('lock', 14)}Secure tracking link</span>
    </div>
    <span class="sora" style="font-size:16px;line-height:22px;font-weight:600">Delivery from ${EM.state().company.short} · <span class="ref">${o ? o.id : ''}</span></span>
  </header>`;

  function NoteForm({ o, k, close }) {
    const s = EM.useStore();
    const key = MA.trackKey(o, k);
    const st = o.stops[k];
    const [v, setV] = useState((s.track[key] && s.track[key].note) || st.notes || '');
    const save = () => {
      const t = v.trim();
      EM.set((st2) => {
        st2.track[key] = Object.assign({}, st2.track[key], { note: t });
        const oo = st2.orders.find((x) => x.id === o.id); const ss = oo.stops[k];
        ss.recipientNote = t;
        oo.timeline.push([MA.storyHM(oo), MA.first(ss.recipient) + ' updated delivery instructions: ' + (t || 'none')]);
        st2.notifications.unshift({ id: EM.uid('N-'), unread: true, icon: 'message-square', title: MA.first(ss.recipient) + ' updated delivery instructions', body: o.id + ' · ' + (t || 'Removed instructions'), time: EM.nowHM(), date: EM.TODAY, href: '/app/orders/' + o.id });
      });
      close(); EM.toast('Instructions saved', { sub: 'Your rider and ' + EM.state().company.short + ' can see them now.' });
    };
    return html`<div class="modal-bd col gap-12">
        ${h(EM.Field, { label: 'Instructions for the rider', hint: v.length + ' / 140' }, html`<textarea class="textarea" maxlength="140" placeholder="For example: leave at reception" value=${v} onInput=${(e) => setV(e.target.value)}></textarea>`)}
        <div class="chips">${QUICK.map((q) => h(EM.Chip, { key: q, sm: true, on: v === q, onClick: () => setV(q) }, q))}</div>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" onClick=${save}>Save instructions</button></div>`;
  }

  function TrackAnother({ close }) {
    const [v, setV] = useState('');
    const [err, setErr] = useState('');
    const go = () => {
      const id = 'EM-' + v.trim().toUpperCase().replace(/^EM-?/, '');
      if (!/^EM-\d{6}$/.test(id)) { setErr('Order numbers look like EM-482913'); return; }
      if (!EM.state().orders.find((x) => x.id === id)) { setErr('We couldn\'t find ' + id + '. Check the SMS from the sender.'); return; }
      close(); EM.go('/track/' + id);
    };
    return html`<div class="modal-bd col gap-12">
        ${h(EM.Field, { label: 'Order number', error: err, hint: 'It\'s in the SMS or email from the sender' }, html`<input class="input lg" placeholder="EM-482913" value=${v} autocapitalize="characters" onInput=${(e) => { setV(e.target.value); setErr(''); }} onKeyDown=${(e) => { if (e.key === 'Enter') go(); }} />`)}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!v.trim()} onClick=${go}>Track</button></div>`;
  }

  MA.contactSender = () => {
    const s = EM.state();
    EM.sheet({ title: 'Contact ' + s.company.short, sub: s.company.name, render: (close) => html`<div class="modal-bd col gap-12">
        <span class="small muted">Questions about what's in your delivery go to the sender. Calls are connected through EasyMove.</span>
        <div class="ma-group">
          ${h(MA.Row, { icon: 'phone', title: 'Call ' + s.company.short, sub: 'Operations · weekdays 07:00–19:00', onClick: () => { close(); MA.call(s.company.short + ' Operations', 'Sender · ' + s.company.name); } })}
          ${h(MA.Row, { icon: 'mail', title: 'Email ' + s.company.short, sub: 'ops@kopilane.sg', onClick: () => MA.copy('ops@kopilane.sg', 'Email address') })}
        </div>
      </div>` });
  };
  MA.trackPrivacy = () => EM.sheet({ title: 'Privacy', body: html`<div class="col gap-10 small"><p>This page shows the rider's live location only while your delivery is on the way. It stops when your stop is done.</p><p>Your phone number stays hidden from the rider. Calls go through a masked EasyMove line.</p><p>The link expires 7 days after delivery.</p></div>` });

  function RecipientTracking({ params, query }) {
    const s = EM.useStore();
    const o = s.orders.find((x) => x.id === params.id);
    const k = o ? MA.trackIdx(o, query) : 0;
    const key = o ? o.stage + ':' + (o.stopsDone || 0) : '';
    const [f, setF] = useState(0.12);
    const [refreshing, setRefreshing] = useState(false);
    const prev = useRef(key);
    const moving = o && (o.stage === 'accepted' || (o.stage === 'picked_up' && (o.stopsDone || 0) <= k));
    useEffect(() => { setF(0.05); }, [key]);
    EM.useInterval(() => setF((x) => Math.min(0.97, x + 0.014)), moving ? 1000 : null);
    const qs = query.stop ? '?stop=' + query.stop : '';

    /* recipient-style SMS pushes when the order moves */
    useEffect(() => {
      if (!o || prev.current === key) { prev.current = key; return; }
      prev.current = key;
      const st = o.stops[k]; const r = o.rider ? MA.first(o.rider.name) : 'Your rider';
      let body = null; let href = '/track/' + o.id + qs;
      if (st.status === 'delivered' && o.stops[k].deliveredAt && (o.stopsDone || 0) === k + 1) { body = 'Delivered at ' + st.deliveredAt + '. Tap to see the proof of delivery.'; href = '/track/' + o.id + '/delivered' + qs; }
      else if (o.stage === 'picked_up' && (o.stopsDone || 0) === k) body = r + ' is heading to you now. Arriving at ' + MA.stopEta(o, k) + '.';
      else if (o.stage === 'picked_up' && (o.stopsDone || 0) === 0) body = 'Your ' + s.company.short + ' delivery is on the way. Arriving at about ' + MA.stopEta(o, k) + '.';
      if (body) EM.push({ title: 'EasyMove', body, href, track: true, time: 'now' });
    }, [key]);

    if (!o) {
      return html`<${EM.Screen} header=${h(MA.TrackHeader, { o: null })}>
        ${h(EM.Empty, { icon: 'link-2-off', title: 'This link isn\'t working', sub: 'The delivery may have been removed or the link has expired.', action: html`<button type="button" class="btn btn-primary btn-sm" onClick=${() => EM.sheet({ title: 'Track a delivery', render: (close) => h(TrackAnother, { close }) })}>Track another delivery</button>` })}
      </${EM.Screen}>`;
    }

    const n = o.stops.length;
    const st = o.stops[k];
    const done = (o.stopsDone || 0);
    const mine = st.status === 'delivered';
    const rider = o.rider;
    const rf = rider ? MA.first(rider.name) : 'The rider';
    const eta = MA.stopEta(o, k);
    const stopLine = n > 1 ? 'Stop ' + (k + 1) + ' of ' + n : 'Single drop-off';
    let phase;
    if (o.stage === 'cancelled') phase = 'cancelled';
    else if (mine) phase = 'delivered';
    else if (o.stage === 'picked_up') phase = done === k ? 'next' : 'before';
    else phase = o.stage;
    const P = {
      scheduled: ['neutral', 'Scheduled', 'Arriving after ' + o.scheduledAt, 'Pickup at ' + o.scheduledAt + ' from ' + o.pickup.name],
      matching: ['warn', 'Finding a rider', 'Arriving at about ' + eta, s.company.short + ' just booked this delivery'],
      accepted: ['info', 'Preparing your delivery', 'Arriving at about ' + eta, stopLine + ' · ' + rf + ' is collecting it from ' + o.pickup.name],
      at_pickup: ['info', 'Being loaded', 'Arriving at about ' + eta, stopLine + ' · ' + rf + ' is loading at ' + o.pickup.name],
      before: ['info', 'On the way', 'Arriving at ' + eta, stopLine + ' · ' + fmt.plural(k - done, 'stop') + ' before yours'],
      next: ['info', 'On the way to you', 'Arriving at ' + eta, stopLine + ' · Your delivery is next'],
      delivered: ['ok', 'Delivered', 'Delivered at ' + st.deliveredAt, st.pod === 'otp' ? 'Handover code verified' : st.pod === 'photo' ? 'Photo taken at drop-off' : 'Signed by ' + (st.signedBy || st.recipient)],
      cancelled: ['danger', 'Cancelled', 'Delivery cancelled', s.company.short + ' cancelled this delivery. Contact them if you have questions.'],
    }[phase];

    /* story time for the "Updated" line */
    let tm = EM.nowMins();
    const last = o.timeline.length ? fmt.toMins(o.timeline[o.timeline.length - 1][0]) : tm;
    tm = Math.max(tm, last);
    if (o.golden && o.stage === 'picked_up') { const start = fmt.toMins(done ? o.stops[done - 1].deliveredAt : o.pickedAt || '09:43'); const end = fmt.toMins(MA.stopEta(o, done)); tm = Math.max(tm, start + f * (end - start - 2)); }
    const picked = MA.pickedAt(o);
    const bars = [
      { l: 'Picked up', t: picked || 'Est. ' + MA.pickupEta(o), on: !!picked || mine },
      { l: 'On the way', t: mine ? (st.deliveredAt ? 'Done' : '') : picked ? 'Now' : '—', on: !!picked || mine },
      { l: 'Delivered', t: mine ? st.deliveredAt : 'Est. ' + eta, on: mine },
    ];
    const mp = MA.trackMap(o, k, f);
    const rec = s.track[MA.trackKey(o, k)] || {};
    const note = rec.note != null ? rec.note : st.notes || '';
    const what = o.items ? o.items.desc : 'Items';
    const refresh = () => { setRefreshing(true); setTimeout(() => { setRefreshing(false); EM.toast('Up to date', { tone: 'info', sub: 'Updated ' + fmt.hm(tm) }); }, 700); };

    return html`<${EM.Screen} header=${h(MA.TrackHeader, { o })} pad=${false}>
      ${phase !== 'cancelled' && html`<div style="height:260px;position:relative">
        <${EM.Map} height=${260} fit=${mp.fit} routes=${mp.routes} pins=${mp.pins} pad=${{ t: 60, r: 44, b: 36, l: 44 }} ariaLabel=${'Live map for ' + o.id} />
      </div>`}
      <div class="col gap-12" style="padding:16px 20px 28px">
        <section class="ma-card col gap-12" aria-label="Delivery status" aria-live="polite">
          <div class="row">${h(EM.Pill, { tone: P[0], live: phase === 'next' || phase === 'before' }, P[1])}</div>
          <div class="col gap-4"><h2 class="sora" style="margin:0;font-size:28px;line-height:34px;font-weight:700;letter-spacing:-0.02em">${P[2]}</h2><span class="body muted">${P[3]}</span></div>
          ${phase !== 'cancelled' && html`<ol class="ma-bars" aria-label="Delivery progress" style="list-style:none;margin:0;padding:0">
            ${bars.map((b) => html`<li key=${b.l} class=${b.on ? 'on' : ''} style="display:flex;flex-direction:column;gap:6px;min-width:0"><span style=${'height:4px;border-radius:999px;background:' + (b.on ? 'var(--red)' : '#E0E0E0')}></span><span class="small strong">${b.l}</span><span class="tiny muted">${b.t}</span></li>`)}
          </ol>`}
          ${mine ? html`<a class="btn btn-primary btn-block" href=${'#/track/' + o.id + '/delivered' + qs}>${EM.icon('file-check', 18)}See proof of delivery</a>` : phase !== 'cancelled' && html`<div class="divider"></div>
            <div class="row between"><span class="tiny muted">Updated ${fmt.hm(tm)}</span><button type="button" class="btn btn-link btn-sm" onClick=${refresh} disabled=${refreshing}>${EM.icon('refresh-cw', 16, { class: refreshing ? 'spin' : '' })}Refresh</button></div>`}
        </section>

        ${!mine && phase !== 'cancelled' && st.pod === 'otp' && html`<section class="ma-card col gap-12" aria-label="Handover code">
          <h2 class="h3" style="margin:0;font-size:16px">Show this code to your rider</h2>
          <div class="ma-code" aria-label=${'Handover code ' + String(st.otp || '').split('').join(' ')}>${String(st.otp || '0000').split('').map((d, i) => html`<span key=${i}>${d}</span>`)}</div>
          <span class="small muted">Share it only when the ${o.items ? o.items.qty + ' ' + what.toLowerCase().replace(/^pastry /, '') : 'items'} are in front of you. The rider can't complete the delivery without it.</span>
        </section>`}
        ${!mine && phase !== 'cancelled' && st.pod !== 'otp' && html`<section class="ma-card row-t gap-12" aria-label="Handover">
          <span class="pill nodot neutral" style="width:40px;height:40px;padding:0;justify-content:center;border-radius:10px">${EM.icon(st.pod === 'photo' ? 'camera' : 'pen-line', 20)}</span>
          <div class="col gap-2 grow"><h2 class="h3" style="margin:0">${st.pod === 'photo' ? 'Photo on delivery' : 'Signature on delivery'}</h2>
            <span class="small muted">${st.pod === 'photo' ? 'The rider takes a photo at the drop-off point. No signature needed.' : rf + ' will ask ' + MA.first(st.recipient) + ' to sign on the rider app. Check the ' + what.toLowerCase() + ' before you sign.'}</span></div>
        </section>`}

        ${rider && !mine && phase !== 'cancelled' && html`<section class="ma-card col gap-12" aria-label="Your rider">
          <div class="row gap-12">
            ${h(EM.Avatar, { name: rider.name, size: 48 })}
            <div class="col gap-2 grow" style="min-width:0">
              <div class="row gap-8 wrap"><h2 class="h3" style="margin:0;font-size:16px">${rider.name}</h2><span class="tag ok">${EM.icon('shield-check', 13)}Verified</span></div>
              <span class="small muted">${MX.vehicleLabel(o.vehicle).replace('Covered', 'Covered truck')} · <b style="color:var(--ink)">${rider.plate}</b> · ★ ${rider.rating}</span>
            </div>
          </div>
          <button type="button" class="btn btn-primary btn-block btn-lg" onClick=${() => MA.call(rider.name, 'Your rider · ' + rider.plate)}>${EM.icon('phone', 20)}Call rider</button>
          <span class="tiny muted center-t">Calls are connected through EasyMove. Your number stays hidden.</span>
        </section>`}
        ${!rider && phase === 'matching' && html`<section class="ma-card row gap-12"><span class="pill nodot warn" style="width:40px;height:40px;padding:0;justify-content:center;border-radius:10px">${EM.icon('loader-circle', 20, { class: 'spin' })}</span><div class="col gap-2"><b class="h3">Finding a rider</b><span class="small muted">Usually under 2 minutes. This page updates by itself.</span></div></section>`}

        <section class="ma-card col gap-12" aria-label="Delivery details">
          <h2 class="small strong" style="margin:0;color:var(--ink-soft)">Delivery details</h2>
          <div class="row-t gap-10">
            <span class="badge" style="margin-top:1px">${n > 1 ? k + 1 : EM.icon('map-pin', 12)}</span>
            <div class="col gap-2 grow" style="min-width:0">
              <span class="strong">${st.name}</span>
              <span class="small muted">${st.address}</span>
              ${note ? html`<span class="small" style="margin-top:2px">${note}</span>` : html`<span class="small muted" style="margin-top:2px">No instructions yet</span>`}
            </div>
            ${!mine && phase !== 'cancelled' && html`<button type="button" class="btn btn-link btn-sm" onClick=${() => EM.sheet({ title: 'Delivery instructions', sub: st.name, render: (close) => h(NoteForm, { o, k, close }) })}>${note ? 'Edit' : 'Add'}</button>`}
          </div>
          <div class="divider"></div>
          <span class="small">${o.items ? o.items.desc : 'Items'} for <b>${st.recipient}</b></span>
          <button type="button" class="btn btn-secondary btn-block" onClick=${MA.contactSender}>${EM.icon('building-2', 18)}Contact ${s.company.short}</button>
        </section>

        <button type="button" class="btn btn-link" style="align-self:center" onClick=${() => EM.sheet({ title: 'Track a delivery', render: (close) => h(TrackAnother, { close }) })}>${EM.icon('search', 16)}Track another delivery</button>
        <span class="tiny muted center-t">Sent by ${s.company.short} with EasyMove · <button type="button" class="link-btn tiny" onClick=${MA.trackPrivacy}>Privacy</button></span>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/track/:id', RecipientTracking, { code: 'R01', title: 'Recipient tracking', flow: 'recipient', surface: 'track', demo: '/track/EM-482913' });
})();
