/* W05 · Order detail — live map with animated rider, extra-charge approval, route with proof, rider card (masked call/chat),
   price breakdown, timeline, documents, cancel (fee rule), report an issue, rebook. Updates live as the order advances. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const fmt = EM.fmt;

  function Tracker({ o }) {
    const MX = window.MX;
    const steps = [['Booked', true], ['Rider assigned', !!o.rider], ['Picked up', ['picked_up', 'completed'].includes(o.stage)]]
      .concat(o.stops.map((st, i) => [o.stops.length > 1 ? 'Stop ' + (i + 1) : 'Delivered', st.status === 'delivered']))
      .concat(o.stops.length > 1 ? [['Completed', o.stage === 'completed']] : []);
    const cur = steps.findIndex((x) => !x[1]);
    return html`<ol class="row" aria-label="Progress" style="list-style:none;margin:0;padding:0;gap:0">${steps.map(([l, done], i) => html`<li key=${l} class="col gap-6 grow" style="min-width:0" aria-current=${i === cur ? 'step' : undefined}>
      <div class="row" style="gap:0"><span style=${'width:12px;height:12px;border-radius:99px;flex:none;' + (done ? 'background:var(--ink)' : i === cur && o.stage !== 'cancelled' ? 'background:var(--red);box-shadow:0 0 0 4px var(--red-tint)' : 'background:#fff;border:2px solid var(--line)')}></span>
        ${i < steps.length - 1 && html`<span style=${'height:2px;flex:1;' + (done && steps[i + 1][1] ? 'background:var(--ink)' : 'background:var(--line)')}></span>`}</div>
      <span class=${'tiny ' + (done || i === cur ? 'strong' : 'muted')} style="padding-right:6px">${l}</span></li>`)}</ol>`;
  }

  function ExtraPanel({ o }) {
    const MX = window.MX;
    const x = MX.pendingExtra(o);
    if (!x) return null;
    const approve = () => { MX.approveExtra(o.id); const n = MX.order(o.id); EM.toast('Extra charge approved', { sub: '+' + fmt.money(x.amount) + ' · new total ' + fmt.money(n.total) }); };
    const decline = async () => {
      const r = await EM.confirm({ title: 'Decline ' + fmt.money(x.amount) + '?', message: 'We let ' + (o.rider ? o.rider.name : 'the rider') + ' know. Our support team may review the waiting time with the pickup photos.', confirmLabel: 'Decline charge', danger: true,
        input: { label: 'Reason', type: 'select', placeholder: 'Choose a reason', options: ['Goods were ready on time', 'Rider arrived late', 'The charge looks wrong', 'Other'] } });
      if (r === false) return;
      MX.declineExtra(o.id, r); EM.toast('Extra charge declined', { tone: 'info', sub: r });
    };
    return html`<section class="card anim-in" aria-labelledby="xc" style="border-color:#F2C46D;background:var(--warn-bg);padding:18px 20px">
      <div class="row-t gap-16 wrap">
        <span aria-hidden="true" style="width:44px;height:44px;border-radius:12px;background:#fff;color:var(--warn);display:flex;align-items:center;justify-content:center;flex:none">${EM.icon('hand-coins', 22)}</span>
        <div class="col gap-4 grow" style="min-width:240px">
          <h2 class="h2" id="xc" style="color:#5C3800">${o.rider ? o.rider.name : 'Your rider'} requests an extra charge</h2>
          <span class="small" style="color:#5C3800"><b>${x.label}</b> · ${fmt.money(x.amount, { sign: true })}</span>
          <span class="small" style="color:var(--warn)">${x.reason || ''} Requested ${x.requested}. Loading continues once you answer.</span>
          <span class="tiny" style="color:var(--warn)">New total if approved: <b>${fmt.money(EM.round2(o.total + x.amount))}</b> (now ${fmt.money(o.total)})</span>
        </div>
        <div class="row gap-8" style="align-self:center">
          <button type="button" class="btn btn-secondary" onClick=${decline}>Decline</button>
          <button type="button" class="btn btn-ok" onClick=${approve}>${EM.icon('check', 18)}Approve ${fmt.money(x.amount)}</button>
        </div>
      </div>
    </section>`;
  }

  function OrderDetail({ params }) {
    const s = EM.useStore();
    const MX = window.MX, MWX = window.MWX;
    const o = s.orders.find((x) => x.id === params.id);
    const [f, setF] = useState(0.08);
    const key = o ? o.stage + (o.stopsDone || 0) : '';
    useEffect(() => { setF(0.08); }, [key]);
    EM.useInterval(() => setF((x) => Math.min(0.95, x + 0.012)), o && MX.isActive(o) ? 1000 : null);
    EM.useTimeout(() => { if (o && o.web && o.stage === 'matching') MX.advance(o.id); }, o && o.web && o.stage === 'matching' ? 7000 : null);
    EM.useNow(15000);

    if (!o) return html`<${window.MW.Shell} active="orders">${h(EM.Empty, { icon: 'search-x', title: 'Order ' + params.id + ' not found', sub: 'It may have been booked in another workspace.', action: html`<a class="btn btn-secondary" href="#/web/orders">Back to orders</a>` })}</${window.MW.Shell}>`;

    const st = MWX.statusLabel(o);
    const active = MX.isActive(o);
    const canCancel = ['scheduled', 'matching', 'accepted', 'at_pickup'].includes(o.stage);
    const mp = MX.mapProps(o, f);
    const fav = (s.webFavRiders || []).includes(o.rider && o.rider.id);
    const claims = s.claims.filter((c) => c.order === o.id);
    const approved = (o.extras || []).filter((x) => x.status === 'approved');
    const fare = EM.round2((o.quote ? o.quote.fare : 0) + EM.sum(approved, (x) => x.amount));
    const v = EM.vehicle(o.vehicle);
    const pickedT = o.pickedAt || (o.timeline.find((t) => /^Picked up/.test(t[1])) || [])[0];
    const trackUrl = 'https://track.easymove.com/' + o.id;
    const chip = (() => {
      if (o.stage === 'matching') return ['Finding a rider', 'Offered to 6 nearby riders · usually under 2 min'];
      if (o.stage === 'scheduled') return ['Scheduled · ' + o.scheduledAt, (o.scheduledDate && o.scheduledDate !== EM.TODAY ? fmt.dayShort(o.scheduledDate) : 'Today') + ' · released to riders 30 min before'];
      if (o.stage === 'cancelled') return ['Cancelled', o.cancelReason || ''];
      if (o.stage === 'completed') return ['Delivered · ' + (o.deliveredAt || ''), fmt.plural(o.stops.length, 'stop') + ' · proof attached'];
      return [st.label, MWX.statusSub(o)];
    })();

    const futures = (() => {
      const stops = o.stops.map((x, i) => (x.status === 'delivered' ? null : (o.stops.length > 1 ? 'Stop ' + (i + 1) + ' · ' : 'Delivered · ') + x.name)).filter(Boolean);
      const tail = stops.concat(o.stops.length > 1 || o.stage !== 'picked_up' ? ['Completed'] : []);
      if (o.stage === 'scheduled') return ['Released to riders · ' + fmt.hm(fmt.toMins(o.scheduledAt) - 30), 'Rider accepts', 'Picked up'].concat(tail);
      if (o.stage === 'matching') return ['Rider accepts', 'Arrives at pickup', 'Picked up'].concat(tail);
      if (o.stage === 'accepted') return ['Arrives at pickup · ETA ' + (o.eta || '—'), 'Picked up'].concat(tail);
      if (o.stage === 'at_pickup') return ['Picked up'].concat(tail);
      if (o.stage === 'picked_up') return stops.concat(o.stops.length > 1 ? ['Completed'] : []);
      return [];
    })();
    const tlItems = o.timeline.map((t, i) => ({ time: t[0], title: t[1], state: /requested/i.test(t[1]) && MX.pendingExtra(o) ? 'warn' : /cancel/i.test(t[1]) ? 'danger' : i === o.timeline.length - 1 && active ? 'current' : 'done' }))
      .concat(futures.map((t) => ({ time: '', title: t, state: 'todo' })));

    const share = () => MWX.copy(trackUrl, 'Tracking link copied', 'Send it to ' + o.stops.map((x) => x.recipient).filter(Boolean).join(' and '));
    const actions = [];
    if (active || o.stage === 'scheduled') actions.push(html`<${EM.Menu} label=${html`${EM.icon('share-2', 18)}Share tracking`} btnClass="btn btn-secondary" width=${240} items=${[{ label: 'Copy tracking link', icon: 'link', onClick: share }, { label: 'Open recipient view', icon: 'external-link', onClick: () => EM.go('/track/' + o.id) }, { label: 'Send by SMS to recipients', icon: 'message-square', onClick: () => EM.toast('Tracking link sent by SMS', { sub: o.stops.map((x) => x.recipient + ' · ' + x.phone).join(' · ') }) }]} />`);
    if (o.stage === 'scheduled') actions.push(html`<button type="button" class="btn btn-secondary" onClick=${() => { MX.advance(o.id); EM.toast(o.id + ' sent to riders', { sub: 'Finding a rider now' }); }}>${EM.icon('zap', 18)}Send to riders now</button>`);
    actions.push(html`<button type="button" class="btn btn-secondary" onClick=${() => MWX.rebook(o)}>${EM.icon('repeat', 18)}Rebook</button>`);
    if (o.stage === 'completed' || o.stage === 'picked_up') actions.push(html`<button type="button" class="btn btn-secondary" onClick=${() => MWX.reportIssue(o)}>${EM.icon('flag', 18)}Report an issue</button>`);
    if (canCancel) actions.push(html`<button type="button" class="btn btn-danger" onClick=${() => MWX.cancelOrder(o)}>${EM.icon('circle-x', 18)}Cancel order</button>`);
    if (o.stage === 'completed') actions.push(html`<a class="btn btn-primary" href="#/web/billing">View in billing</a>`);

    const routeRows = [{ kind: 'pickup', name: o.pickup.name, address: o.pickup.address, who: (o.pickup.contact || o.bookedBy) + (o.pickup.phone ? ' · ' + o.pickup.phone : ''), time: pickedT || o.arrivedAt || '',
      state: pickedT ? 'Picked up · ' + (o.items ? o.items.qty + ' ' + o.items.desc.toLowerCase().split(' ').pop() : 'goods') : o.stage === 'at_pickup' ? 'Rider loading now' : o.stage === 'accepted' ? 'Rider arriving · ETA ' + (o.eta || '—') : o.stage === 'cancelled' ? 'Not collected' : 'Waiting for a rider', done: !!pickedT }]
      .concat(o.stops.map((x, i) => ({ kind: 'drop', i, name: x.name, address: x.address, who: (x.recipient || '') + (x.phone ? ' · ' + x.phone : ''), time: x.deliveredAt || '',
        state: x.status === 'delivered' ? (x.pod === 'otp' ? 'Delivered · OTP verified' : x.pod === 'photo' ? 'Delivered · photo at door' : 'Delivered · signed by ' + (x.signedBy || x.recipient)) : o.stage === 'picked_up' && i === (o.stopsDone || 0) ? 'Next stop · ETA ' + MWX.etaNext(o) : o.stage === 'cancelled' ? 'Cancelled' : (x.pod === 'otp' ? 'Handover code ' + (x.otp || '—') : x.pod === 'photo' ? 'Photo at door' : 'Signature on delivery'),
        done: x.status === 'delivered', st: x })));

    const proofOn = !!pickedT;

    return html`<${window.MW.Shell} active="orders">
      <${EM.PageHeader} eyebrow=${h(EM.Crumbs, { items: [['Orders', '/web/orders'], [o.id]] })} title=${o.id}
        sub=${fmt.date(o.date) + ' · Booked by ' + o.bookedBy + ' · ' + o.department + (o.reference ? ' · ' + o.reference : '') + (o.channel ? ' · ' + o.channel : '')}
        actions=${actions}>${h(EM.Pill, { tone: st.tone, live: active }, st.label)}</${EM.PageHeader}>

      <${ExtraPanel} o=${o} />

      <div class="row-t wrap gap-24">
        <div class="col gap-24" style="flex:2 1 560px;min-width:0">
          <section class="card flush" aria-labelledby="maph" style="overflow:hidden">
            <h2 class="sr-only" id="maph">Live map</h2>
            <${EM.Map} height=${340} fit=${mp.fit} pad=${{ t: 70, r: 40, b: 40, l: 40 }} routes=${mp.routes} interactive=${true} ariaLabel=${'Map of ' + o.id}
              pins=${mp.pins.map((p) => (p.id === 'rider' ? Object.assign({}, p, { label: o.rider.name.split(' ')[0], sub: o.rider.plate }) : p.type === 'pickup' && mp.pins.some((x) => x.id === 'rider') ? Object.assign({}, p, { label: null }) : p))}>
              <div style="position:absolute;left:14px;top:14px;right:70px;display:flex">
                <div class="row gap-10" style="background:#fff;border-radius:12px;box-shadow:var(--sh-marker);padding:10px 14px;max-width:100%">
                  ${active ? html`<span class="live-dot pulse"></span>` : EM.icon(o.stage === 'completed' ? 'circle-check' : o.stage === 'cancelled' ? 'circle-x' : 'calendar-clock', 18, { color: o.stage === 'completed' ? '#1E7F4F' : '#616161' })}
                  <span class="col" style="min-width:0"><b class="small">${chip[0]}</b><span class="tiny muted ellipsis">${chip[1]}</span></span>
                </div>
              </div>
            </${EM.Map}>
            ${o.stage !== 'cancelled' && html`<div style="padding:14px 18px;border-top:1px solid var(--line)"><${Tracker} o=${o} /></div>`}
          </section>

          <${MWX.Section} id="routeh" title="Route" sub=${(o.km != null ? fmt.km(o.km) + ' · ' : '') + MWX.vehicleFull(o.vehicle) + (o.helpers ? ' · ' + fmt.plural(o.helpers, 'helper') : '')}>
            <ol class="col" style="list-style:none;margin:0;padding:0">
              ${routeRows.map((r, idx) => html`<li key=${idx} class="row-t gap-14" style="gap:14px;position:relative;padding-bottom:${idx < routeRows.length - 1 ? 18 : 0}px">
                <div aria-hidden="true" style="width:20px;display:flex;flex-direction:column;align-items:center;align-self:stretch;flex:none">
                  ${r.kind === 'pickup' ? html`<span style=${'width:14px;height:14px;border-radius:99px;margin-top:3px;border:3px solid ' + (r.done ? 'var(--ink)' : 'var(--red)') + ';background:#fff'}></span>`
                  : html`<span style=${'width:20px;height:20px;border-radius:99px;color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;background:' + (r.done ? 'var(--ink)' : 'var(--red)')}>${r.done ? EM.icon('check', 12, { stroke: 3 }) : r.i + 1}</span>`}
                  ${idx < routeRows.length - 1 && html`<span style="flex:1;border-left:2px dashed var(--line);margin-top:4px"></span>`}
                </div>
                <div class="row-t gap-12 wrap grow" style="min-width:0">
                  <div class="col gap-2" style="flex:1 1 260px;min-width:0">
                    <span class="h3"><span class="sr-only">${r.kind === 'pickup' ? 'Pickup: ' : 'Stop ' + (r.i + 1) + ': '}</span>${r.name}</span>
                    <span class="small muted">${r.address}</span>
                    <span class="small muted">${r.who}</span>
                    ${r.st && r.st.notes && html`<span class="tiny muted row gap-4">${EM.icon('sticky-note', 12)}${r.st.notes}</span>`}
                  </div>
                  <div class="col gap-6" style="align-items:flex-end;flex:none;text-align:right">
                    ${r.time && html`<span class="sora strong tnum">${r.time}</span>`}
                    <span class=${'tiny ' + (r.done ? 't-ok strong' : 'muted')}>${r.state}</span>
                    ${r.done && r.kind === 'drop' && html`<div class="row gap-6">
                      <${EM.Photo} seed=${4 + r.i} w=${48} h=${36} radius=${8} label=${'Drop-off photo at ' + r.name} onClick=${() => EM.viewPhoto({ seed: 4 + r.i, title: 'Drop-off photo · ' + r.name, stamp: fmt.date(o.date) + ' · ' + r.time + ' · GPS tagged' })} />
                      ${r.st.pod === 'signature' && html`<${EM.Photo} kind="signature" seed=${r.i} w=${64} h=${36} radius=${8} label=${'Signature at ' + r.name} onClick=${() => EM.viewPhoto({ kind: 'signature', seed: r.i, title: 'Signed by ' + (r.st.signedBy || r.st.recipient), stamp: r.time })} />`}
                    </div>`}
                  </div>
                </div>
              </li>`)}
            </ol>
          </${MWX.Section}>

          <${MWX.Section} id="timeline" title="Timeline" sub=${fmt.date(o.date) + ' · every change is recorded'}>
            <${EM.Timeline} items=${tlItems} />
          </${MWX.Section}>
        </div>

        <div class="col gap-24" style="flex:1 1 320px;min-width:0">
          <${MWX.Section} id="price" title="Price" right=${o.stage === 'completed' ? html`<button type="button" class="btn btn-link btn-sm" onClick=${() => MWX.fakeDownload(o.id + '-receipt.pdf', 'Receipt · ' + fmt.money(o.total))}>${EM.icon('file-down', 16)}Receipt (PDF)</button>` : null}>
            ${o.stage === 'cancelled' ? h(EM.Summary, { rows: [['Quoted', html`<s class="muted">${fmt.money(o.quote ? o.quote.total : 0)}</s>`], ['Cancellation fee', fmt.money(o.cancelFee || 0)]], total: ['Total', fmt.money(o.total || 0)], note: o.cancelFee ? 'Cancelled more than 9 min after the rider accepted.' : 'Cancelled before the free window ended. No fee.' })
            : html`<div class="summary">
              ${(o.quote ? o.quote.lines : []).map((l, i) => html`<div class="srow" key=${i}><span>${l[0]}</span><span>${fmt.money(l[1])}</span></div>`)}
              ${(o.extras || []).filter((x) => x.by !== 'Auto' || x.status !== 'approved').map((x, i) => html`<div class="col gap-2" key=${'x' + i}>
                <div class="srow"><span style=${x.status === 'declined' ? 'text-decoration:line-through' : ''}>${x.label}</span><span style=${x.status === 'declined' ? 'text-decoration:line-through;color:var(--ink-soft)' : ''}>${fmt.money(x.amount)}</span></div>
                <span class="tiny muted">${x.status === 'approved' ? 'Requested ' + x.requested + ' · Approved by ' + x.by + ' ' + x.approved : x.status === 'requested' ? html`${h(EM.Pill, { tone: 'warn' }, 'Waiting for your approval')}` : 'Declined ' + (x.declined || '') + (x.reason ? ' · ' + x.reason : '')}</span></div>`)}
              ${(o.extras || []).filter((x) => x.by === 'Auto' && x.status === 'approved').map((x, i) => html`<div class="srow" key=${'a' + i}><span>${x.label}</span><span>${fmt.money(x.amount)}</span></div>`)}
              <div class="srow sub"><span>Delivery fare</span><span>${fmt.money(fare)}</span></div>
              <div class="srow"><span>Platform fee</span><span>${fmt.money(o.quote ? o.quote.fee : 0.5)}</span></div>
              <div class="srow"><span>GST 9% on platform fee</span><span>${fmt.money(o.quote ? o.quote.gst : 0.05)}</span></div>
              <div class="stotal"><span>Total</span><span>${fmt.money(o.total)}</span></div>
            </div>`}
            <div class="row gap-12">
              <span aria-hidden="true" style="width:36px;height:36px;border-radius:10px;background:var(--paper-alt);display:flex;align-items:center;justify-content:center;color:var(--ink-soft)">${EM.icon(/credit/i.test(o.payment) ? 'building-2' : /visa/i.test(o.payment) ? 'credit-card' : 'qr-code', 18)}</span>
              <span class="col gap-2"><span class="small strong">${/credit/i.test(o.payment) ? 'Business credit (' + s.credit.terms + ')' : o.payment}</span><span class="tiny muted">${/credit/i.test(o.payment) ? 'On the November statement' : 'Charged when the rider accepted'}${o.costCentre ? ' · ' + o.costCentre : ''}</span></span>
            </div>
          </${MWX.Section}>

          <${MWX.Section} id="rider" title="Rider">
            ${o.rider ? html`
              <div class="row gap-12">
                <${EM.Avatar} name=${o.rider.name} size=${52} tone="ink" />
                <div class="col gap-2 grow" style="min-width:0">
                  <div class="row gap-8 wrap"><b class="h3">${o.rider.name}</b><span class="tag ok">${EM.icon('badge-check', 12)}Verified ID</span></div>
                  <span class="small row gap-4">${EM.icon('star', 14, { fill: '#F5A400', color: '#F5A400' })}<b>${o.rider.rating}</b><span class="muted">· ${fmt.num(o.rider.trips)} trips</span></span>
                  <span class="small muted">${MX.vehicleLabel(o.rider.vehicle || o.vehicle)} · <b class="mono" style="color:var(--ink)">${o.rider.plate}</b></span>
                </div>
              </div>
              ${active && html`<div class="row gap-8">
                <button type="button" class="btn btn-secondary btn-sm grow" onClick=${() => MWX.callRider(o)}>${EM.icon('phone', 16)}Call</button>
                <button type="button" class="btn btn-secondary btn-sm grow" onClick=${() => MWX.chatRider(o)}>${EM.icon('message-circle', 16)}Chat${(s.chats && s.chats[o.id] || []).some((m) => m.from === 'rider') ? html`<span class="badge" style="height:18px;min-width:18px">${(s.chats[o.id] || []).filter((m) => m.from === 'rider').length}</span>` : null}</button>
              </div>
              <span class="tiny muted row gap-6">${EM.icon('shield', 13)}Calls are connected through EasyMove. Numbers stay private.</span>`}
              ${o.stage === 'completed' && html`<div class="row between gap-8" style="border-top:1px solid var(--line);padding-top:12px"><span class="small muted">${o.rating ? 'Your rating' : 'Rate this delivery'}</span><${EM.Stars} value=${o.rating || 0} size=${20} onChange=${(n) => { MX.rate(o.id, n); EM.toast('Thanks for rating ' + o.rider.name, { sub: n + ' out of 5' }); }} /></div>`}
              <button type="button" class=${'btn btn-sm ' + (fav ? 'btn-tint' : 'btn-ghost')} style="align-self:flex-start" onClick=${() => { EM.set((st) => { st.webFavRiders = st.webFavRiders || []; st.webFavRiders = fav ? st.webFavRiders.filter((x) => x !== o.rider.id) : st.webFavRiders.concat([o.rider.id]); }); EM.toast(fav ? 'Removed from favourite riders' : o.rider.name + ' added to favourite riders', { sub: fav ? '' : 'Favourites get your orders first when they are nearby' }); }}>
                ${EM.icon('heart', 16, { fill: fav ? 'currentColor' : 'none' })}${fav ? 'Favourite rider' : 'Add to favourite riders'}</button>`
            : o.stage === 'matching' ? html`<div class="row gap-12"><span class="spin" style="display:flex;color:var(--red)">${EM.icon('loader-circle', 28)}</span><div class="col gap-2"><b class="small">Finding a rider</b><span class="tiny muted">Offered to 6 nearby riders with a ${MX.vehicleLabel(o.vehicle)} · usually under 2 min</span></div></div>`
            : o.stage === 'scheduled' ? html`<div class="row gap-12"><span aria-hidden="true" style="width:44px;height:44px;border-radius:99px;background:var(--paper-alt);display:flex;align-items:center;justify-content:center;color:var(--ink-soft)">${EM.icon('calendar-clock', 20)}</span><span class="small muted">A rider is matched 30 minutes before pickup. Favourite riders nearby get it first.</span></div>`
            : html`<span class="small muted">No rider was assigned.</span>`}
          </${MWX.Section}>

          ${proofOn && html`<${MWX.Section} id="proof" title="Proof" sub="Geotagged and timestamped">
            <div class="row gap-8 wrap">
              ${[{ seed: 0, cap: 'Pickup · ' + pickedT, t: 'Pickup photo · ' + o.pickup.name }, { seed: 1, cap: 'Pickup · ' + pickedT, t: 'Pickup photo 2 · ' + o.pickup.name }].concat(o.stops.filter((x) => x.status === 'delivered').map((x, i) => ({ seed: 4 + o.stops.indexOf(x), cap: (o.stops.length > 1 ? 'Stop ' + (o.stops.indexOf(x) + 1) : 'Drop-off') + ' · ' + x.deliveredAt, t: 'Drop-off photo · ' + x.name }))).map((p) => html`<figure key=${p.cap + p.seed} class="col gap-4" style="margin:0">
                <${EM.Photo} seed=${p.seed} w=${92} h=${70} radius=${10} label=${p.t} onClick=${() => EM.viewPhoto({ seed: p.seed, title: p.t, stamp: fmt.date(o.date) + ' · ' + p.cap.split(' · ')[1] + ' · GPS tagged' })} />
                <figcaption class="micro muted">${p.cap}</figcaption></figure>`)}
            </div>
            ${o.stops.filter((x) => x.status === 'delivered').map((x) => html`<div key=${x.name} class="row gap-12" style="border-top:1px solid var(--line);padding-top:10px">
              ${x.pod === 'otp' ? html`<span class="tag ok" style="height:30px;padding:0 10px">${EM.icon('key-round', 13)}OTP ${x.otp || ''} verified</span>` : x.pod === 'signature' ? h(EM.Photo, { kind: 'signature', seed: o.stops.indexOf(x), w: 96, h: 40, radius: 8 }) : html`<span class="tag" style="height:30px;padding:0 10px">${EM.icon('camera', 13)}Photo at door</span>`}
              <span class="col gap-2"><span class="small strong">${x.pod === 'otp' ? 'Handed to ' + x.recipient : x.pod === 'signature' ? 'Signed by ' + (x.signedBy || x.recipient) : 'Left with ' + x.recipient}</span><span class="tiny muted">${o.stops.length > 1 ? 'Stop ' + (o.stops.indexOf(x) + 1) + ' · ' : ''}${x.deliveredAt}</span></span></div>`)}
          </${MWX.Section}>`}

          <${MWX.Section} id="docs" title="Documents">
            <div class="col">
              ${[
                ['Booking confirmation', 'PDF · ' + o.id, true],
                ['Delivery note', 'PDF · for the recipient to sign', o.stage !== 'cancelled'],
                ['Proof of delivery', 'PDF · photos, signatures and GPS', o.stops.some((x) => x.status === 'delivered')],
                ['Receipt', o.stage === 'completed' ? 'PDF · ' + fmt.money(o.total) : 'Ready after delivery', o.stage === 'completed' || (o.stage === 'cancelled' && o.cancelFee)],
              ].map(([t, sub, ok]) => html`<button type="button" key=${t} class="list-row" style="min-height:48px;padding:8px 0" disabled=${!ok} onClick=${() => MWX.fakeDownload(o.id + '-' + t.toLowerCase().replace(/ /g, '-') + '.pdf', sub)}>
                <span class="ico" style="width:34px;height:34px">${EM.icon('file-text', 16)}</span><span class="col gap-2 grow"><span class=${'small strong ' + (ok ? '' : 'muted')}>${t}</span><span class="tiny muted">${sub}</span></span>
                ${ok ? EM.icon('download', 16, { color: '#616161' }) : EM.icon('clock-3', 16, { color: '#BDBDBD' })}</button>`)}
            </div>
            <span class="tiny muted">The tax invoice is the monthly statement. <a href="#/web/billing">Go to billing</a></span>
          </${MWX.Section}>

          ${claims.length > 0 && html`<${MWX.Section} id="claims" title="Claims">
            ${claims.map((c) => html`<div key=${c.id} class="col gap-6" style="border:1px solid var(--line);border-radius:12px;padding:12px">
              <div class="row between gap-8"><b class="small ref">${c.id}</b>${h(EM.Status, { s: c.status })}</div>
              <span class="small">${c.type} · ${c.summary}</span>
              <span class="tiny muted">Opened ${fmt.dateShort(c.opened)}, ${c.openedAt}${c.amount ? ' · claimed ' + fmt.money(c.amount) : ''} · decision by ${fmt.dayShort(c.decideBy)}</span>
            </div>`)}
          </${MWX.Section}>`}
        </div>
      </div>
    </${window.MW.Shell}>`;
  }

  EM.demoAction({ label: 'Advance the open order', sub: 'Moves the order on screen one step (web panel)', icon: 'fast-forward', surface: 'web', run: () => {
    const r = EM.route(); const m = r && r.path.match(/^\/web\/orders\/(EM-\d+)/);
    if (!m) { EM.toast('Open an order first', { tone: 'info', sub: 'Orders › choose an order' }); return; }
    const o = window.MX.order(m[1]);
    if (!o || o.stage === 'completed' || o.stage === 'cancelled') { EM.toast('This order has finished', { tone: 'info' }); return; }
    window.MX.advance(m[1]);
  } });

  EM.screen('/web/orders/:id', OrderDetail, { code: 'W05', title: 'Order detail', flow: 'web', surface: 'web', layout: 'web', demo: '/web/orders/EM-482913' });
})();
