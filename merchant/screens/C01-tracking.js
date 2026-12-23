/* C01 · Live tracking — animated rider on the map, status by stage, rider card, masked call, chat,
   share tracking link, route with stop states, timeline, edit / cancel, extra-charge banner. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const MX = window.MX;
  const fmt = EM.fmt;

  function Tracking({ params }) {
    const MB = window.MB;
    const s = EM.useStore();
    const o = s.orders.find((x) => x.id === params.id);
    const [f, setF] = useState(0);
    const [all, setAll] = useState(false);
    const key = o ? o.stage + ':' + (o.stopsDone || 0) : '';
    useEffect(() => { setF(0); }, [key]);
    useEffect(() => { if (o) MB.syncChat(o.id); }, [params.id]);
    const x = o ? MX.pendingExtra(o) : null;
    const moving = o && (o.stage === 'accepted' || o.stage === 'picked_up');
    EM.useInterval(() => setF((v) => Math.min(0.97, v + 0.97 / 40)), moving ? 1000 : null);
    if (!o) return html`<${EM.Screen} title="Live tracking" back="/app/orders">${h(EM.Empty, { icon: 'search-x', title: 'Order not found', sub: 'It may have been removed when the demo data was reset.', action: html`<a class="btn btn-primary" href="#/app/orders">See orders</a>` })}</${EM.Screen}>`;
    MB.lastId = o.id;

    const st = MB.stage(o);
    const v = EM.vehicle(o.vehicle);
    const r = o.rider;
    const rf = r ? MB.first(r.name) : 'The rider';
    const mp = MX.mapProps(o, f);
    const start = MX.riderAt(o, 0);
    const fit = start ? mp.fit.concat([start]) : mp.fit;
    const pins = mp.pins.map((p) => (p.type === 'rider' ? Object.assign({}, p, { icon: v.id === 'moto' ? 'bike' : undefined }) : p));
    const unread = MB.unread(o.id);
    const active = MX.isActive(o);
    const extrasOk = (o.extras || []).filter((e) => e.status === 'approved');
    const tl = o.timeline || [];
    const last = tl[tl.length - 1] || [o.time, 'Booked'];
    const upcoming = [];
    if (['matching', 'accepted'].includes(o.stage)) upcoming.push({ time: o.eta || '', title: 'Arrive at ' + o.pickup.name, state: 'todo' });
    if (['matching', 'accepted', 'at_pickup'].includes(o.stage)) upcoming.push({ time: '', title: 'Pick up ' + (o.items ? o.items.qty + ' ' + String(o.items.desc).toLowerCase() : 'the goods'), state: 'todo' });
    if (MX.isActive(o)) o.stops.forEach((sp, i) => { if (sp.status !== 'delivered') upcoming.push({ time: MB.stopEta(o, i), title: 'Stop ' + (i + 1) + ' · ' + sp.name, state: 'todo' }); });
    const items = tl.map((t, i) => ({ time: t[0], title: t[1], state: /declin|cancel/i.test(t[1]) ? 'danger' : /requested/i.test(t[1]) && x ? 'warn' : i === tl.length - 1 && active ? 'current' : 'done' })).concat(upcoming);
    const ci = MB.cancelInfo(o);
    const minsAway = o.stage === 'accepted' && o.eta ? MB.minsTo(o.eta) : null;

    const map = html`<div class="rel" style="height:340px;flex:none;background:#EEF0F2">
      <${EM.Map} height=${340} fit=${fit} pad=${{ t: 76, r: 44, b: 48, l: 44 }} routes=${mp.routes} pins=${pins} ariaLabel=${'Live map for ' + o.id} />
      <button type="button" class="mb-mapbtn" style="top:12px;left:16px" aria-label="Back" onClick=${() => EM.back('/app/orders')}>${EM.icon('chevron-left', 24)}</button>
      ${active && html`<span class="mb-chipmap" style="top:18px;right:16px"><span class="live-dot pulse"></span>Live</span>`}
    </div>`;

    const footer = o.stage === 'completed'
      ? html`<div class="g-2" style="gap:10px"><a class="btn btn-secondary" href=${'#/app/orders/' + o.id + '/receipt'}>${EM.icon('receipt', 18)}Receipt</a><a class="btn btn-primary" href=${'#/app/orders/' + o.id + '/delivered'}>Proof of delivery</a></div>`
      : o.stage === 'cancelled'
        ? html`<div class="g-2" style="gap:10px"><a class="btn btn-secondary" href="#/app/orders">Orders</a><button type="button" class="btn btn-primary" onClick=${() => MB.rebook(o)}>Book again</button></div>`
        : html`<div class="g-2" style="gap:10px">
            <button type="button" class="btn btn-secondary" onClick=${() => MB.editOrder(o)}>${EM.icon('pencil', 18)}Edit order</button>
            ${o.stage === 'picked_up' ? html`<a class="btn btn-secondary" href=${'#/app/orders/' + o.id + '/report'}>${EM.icon('life-buoy', 18)}Get help</a>`
              : html`<button type="button" class="btn btn-danger" onClick=${() => MB.cancel(o)}>Cancel order</button>`}
          </div>
          <p class="tiny muted center-t" style=${ci.fee ? 'color:var(--red-deep)' : ''}>${ci.line}</p>`;

    return html`<${EM.Screen} header=${map} footer=${footer} bodyStyle="margin-top:-24px;position:relative;z-index:6;background:#fff;border-radius:18px 18px 0 0;box-shadow:0 -8px 24px rgba(0,0,0,.08);padding:8px 20px 20px">
      <div class="col gap-16">
        <div class="col" style="align-items:flex-start">
          <span class="mb-grab" style="margin-bottom:12px"></span>
          <span class="mb-4"><${EM.Pill} tone=${st.tone} live=${active}>${st.pill}</${EM.Pill}></span>
          <h1 class="title" style="margin:4px 0 2px">${st.title}</h1>
          <p class="small muted">${o.id} · ${o.stage === 'picked_up' ? 'Stop ' + ((o.stopsDone || 0) + 1) + ' of ' + o.stops.length : o.pickup.name + ' pickup'}${minsAway != null && minsAway > 0 ? ' · about ' + minsAway + ' min away' : ''}</p>
        </div>

        ${x && html`<a href=${'#/app/orders/' + o.id + '/extra'} class="row gap-12" style="padding:14px;background:var(--warn-bg);border-radius:14px;color:inherit">
          <${MB.Ico} name="hand-coins" tone="white" size=${36} r=${999} />
          <span class="grow col gap-2"><span class="tiny strong" style="color:var(--warn)">Needs your approval · <span class="tnum">${x.requested}</span></span><span class="h3" style="font-size:14px;line-height:20px">${rf} requested ${/waiting/i.test(x.label) ? 'a waiting fee' : 'an extra charge'}</span></span>
          <span class="col" style="align-items:flex-end"><span class="price" style="font-size:18px">${fmt.money(x.amount, { sign: true })}</span><span class="tiny strong" style="color:var(--red-deep)">Review</span></span>
        </a>`}

        ${o.stage === 'completed' && html`<a href=${'#/app/orders/' + o.id + '/delivered'} class="row gap-12" style="padding:14px 16px;background:var(--ok-bg);border-radius:14px;color:inherit">
          <span class="grow col gap-2"><span class="h3">All stops delivered · ${o.deliveredAt}</span><span class="small muted">Signatures, OTP and photos are ready${o.rating ? '' : '. Rate ' + rf + '.'}</span></span>
          <${MB.Ico} name="circle-check" tone="white" size=${44} r=${999} /></a>`}

        ${o.stage === 'matching' && html`<a href=${'#/app/book/finding/' + o.id} class="m-card row gap-12" style="color:inherit">
          <span class="spin" style="display:flex;color:var(--red)">${EM.icon('loader-circle', 24)}</span>
          <span class="grow col gap-2"><span class="h3">Offering to nearby riders</span><span class="tiny muted">${MX.vehicleLabel(o.vehicle)} · you're only charged once a rider accepts</span></span>${EM.icon('chevron-right', 18, { color: '#9E9E9E' })}</a>`}

        ${r && html`<${MB.RiderCard} o=${o} />
          <div class="col gap-8">
            <div class="g-2" style="gap:10px">
              <button type="button" class="btn btn-secondary btn-lg" disabled=${!active} onClick=${() => MB.call(o)}>${EM.icon('phone', 20)}Call</button>
              <a class="btn btn-secondary btn-lg" href=${'#/app/orders/' + o.id + '/chat'} style="position:relative">${EM.icon('message-circle', 20)}Chat${unread ? html`<span class="badge" style="position:absolute;top:8px;right:14px">${unread}</span>` : null}</a>
            </div>
            <p class="row-t gap-6 tiny muted">${EM.icon('shield-check', 14)}<span>Calls are connected through EasyMove. Neither of you sees the other's number.</span></p>
          </div>`}

        ${o.stage !== 'cancelled' && html`<div class="col gap-8" style="padding-top:14px;border-top:1px solid var(--line)">
          <div class="row between"><h2 class="label">Share tracking link</h2><a class="tiny strong row gap-4" href=${'#/track/' + o.id} style="color:var(--red-deep)">Open recipient page${EM.icon('external-link', 13)}</a></div>
          <div class="g-3" style="gap:8px">
            <button type="button" class="mb-share" onClick=${() => MB.share(o, 'whatsapp')}>${EM.icon('message-circle', 18)}WhatsApp</button>
            <button type="button" class="mb-share" onClick=${() => MB.share(o, 'sms')}>${EM.icon('message-square', 18)}SMS</button>
            <button type="button" class="mb-share" onClick=${() => MB.share(o, 'copy')}>${EM.icon('link', 18)}Copy link</button>
          </div>
          <span class="tiny muted">${MB.trackLink(o.id)} · recipients see the live map and ETA, never your account.</span>
        </div>`}

        <div class="col gap-10" style="padding-top:14px;border-top:1px solid var(--line)">
          <div class="row-b between"><h2 class="label">Route</h2><span class="tiny muted strong" style="font-weight:500">${fmt.km(o.km)} · ${fmt.plural(o.stops.length, 'stop')}</span></div>
          <${EM.RouteBlock} numbered=${o.stops.length > 1} stops=${[{
            name: o.pickup.name, address: o.pickup.address, kind: 'pickup', done: !!o.pickedAt,
            right: html`<span class="tiny muted nowrap">${o.pickedAt ? 'Picked up ' + o.pickedAt : o.arrivedAt ? 'Arrived ' + o.arrivedAt : o.eta && o.stage === 'accepted' ? 'ETA ' + o.eta : ''}</span>`,
          }].concat(o.stops.map((sp, i) => ({
            name: sp.name, address: sp.address, done: sp.status === 'delivered',
            meta: [sp.recipient, sp.pod === 'otp' ? 'OTP handover' : sp.pod === 'photo' ? 'Photo on delivery' : 'Signature'].filter(Boolean).join(' · '),
            right: sp.status === 'delivered' ? html`<span class="tiny nowrap" style="color:var(--ok);font-weight:600">Delivered ${sp.deliveredAt}</span>` : MX.isActive(o) ? html`<span class="tiny muted nowrap">${o.stage === 'picked_up' && i === (o.stopsDone || 0) ? 'Next · ' : ''}ETA ${MB.stopEta(o, i)}</span>` : null,
          })))} />
        </div>

        <div class="col gap-10" style="padding-top:14px;border-top:1px solid var(--line)">
          ${all ? html`<div class="row between"><h2 class="label">Updates</h2><button type="button" class="btn btn-link btn-sm" style="color:var(--red-deep)" aria-expanded="true" onClick=${() => setAll(false)}>Show less${EM.icon('chevron-up', 16)}</button></div>
              <${EM.Timeline} items=${items} />`
            : html`<div class="row gap-10">
              <span aria-hidden="true" style=${'width:10px;height:10px;border-radius:999px;flex:none;background:' + (st.tone === 'warn' ? '#D08A00' : st.tone === 'ok' ? 'var(--ok)' : st.tone === 'danger' ? 'var(--danger)' : 'var(--info)')}></span>
              <span class="grow" style="font-size:14px;line-height:20px;min-width:0"><b class="tnum" style="font-weight:600">${last[0]}</b> ${last[1]}</span>
              <button type="button" class="btn btn-link" style="color:var(--red-deep);height:44px" aria-expanded="false" onClick=${() => setAll(true)}>Show all ${tl.length} updates${EM.icon('chevron-down', 16)}</button>
            </div>`}
        </div>

        <div class="col gap-10" style="padding-top:14px;border-top:1px solid var(--line)">
          <div class="row between"><h2 class="label">Order</h2><a class="tiny strong" href=${'#/app/orders/' + o.id} style="color:var(--red-deep)">Order details</a></div>
          <dl class="kv">
            <dt>Booked</dt><dd>${o.bookedBy} · ${o.time}</dd>
            <dt>Vehicle</dt><dd>${v.full}${o.helpers ? ' · ' + fmt.plural(o.helpers, 'helper') : ''}</dd>
            ${o.items && html`<dt>Items</dt><dd>${o.items.qty} ${String(o.items.desc).toLowerCase()} · about ${fmt.kg(o.items.weight)}</dd>`}
            ${o.notes && html`<dt>Notes</dt><dd>${o.notes}</dd>`}
            <dt>Department</dt><dd>${o.department}${o.reference ? ' · ' + o.reference : ''}</dd>
            <dt>Total</dt><dd><span class="price">${fmt.money(o.total)}</span>${extrasOk.length ? html` <span class="tiny muted">incl. ${fmt.money(EM.sum(extrasOk, (e) => e.amount))} approved extras</span>` : null}</dd>
            <dt>Payment</dt><dd>${o.payment}</dd>
          </dl>
        </div>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/orders/:id/track', Tracking, { code: 'C01', title: 'Live tracking', flow: 'track', surface: 'app', demo: '/app/orders/EM-482913/track' });
})();
