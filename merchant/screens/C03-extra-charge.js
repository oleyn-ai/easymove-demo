/* C03 · Approve extra charge — the rider's request with evidence (arrival, timer, photo),
   current vs new total, approve / decline with reason / contact support. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const MX = window.MX;
  const fmt = EM.fmt;

  function Support({ close, o }) {
    const pick = (msg, sub) => { close(); EM.toast(msg, { tone: 'info', sub }); };
    return html`<div class="modal-bd col">
      <div class="list">
        <button type="button" class="list-row" onClick=${() => pick('Connecting you to support…', 'An agent usually replies in under 2 minutes')}><span class="ico red">${EM.icon('message-square-text', 20)}</span><span class="grow col gap-2"><span class="small strong">Chat with EasyMove support</span><span class="tiny muted">About ${o.id} · 24 hours</span></span>${EM.icon('chevron-right', 18, { color: '#9E9E9E' })}</button>
        <button type="button" class="list-row" onClick=${() => pick('Calling +65 6100 2200…', 'Business support line')}><span class="ico">${EM.icon('phone', 20)}</span><span class="grow col gap-2"><span class="small strong">Call business support</span><span class="tiny muted">+65 6100 2200 · 07:00 to 23:00</span></span>${EM.icon('chevron-right', 18, { color: '#9E9E9E' })}</button>
        <a class="list-row" href=${'#/app/orders/' + o.id + '/report'} onClick=${() => close()}><span class="ico">${EM.icon('flag', 20)}</span><span class="grow col gap-2"><span class="small strong">Report a problem with this order</span><span class="tiny muted">Damage, delays, payment requests outside the app</span></span>${EM.icon('chevron-right', 18, { color: '#9E9E9E' })}</a>
      </div></div>`;
  }

  function ExtraCharge({ params }) {
    const MB = window.MB;
    const s = EM.useStore();
    const o = s.orders.find((x) => x.id === params.id);
    const [busy, setBusy] = useState(false);
    if (!o) return html`<${EM.Screen} title="Extra charge" back="/app/orders">${h(EM.Empty, { icon: 'search-x', title: 'Order not found' })}</${EM.Screen}>`;
    MB.lastId = o.id;
    const x = MX.pendingExtra(o);
    const r = o.rider;
    const rf = r ? MB.first(r.name) : 'The rider';
    const track = '/app/orders/' + o.id + '/track';
    const back = () => EM.back(track);

    if (!x) {
      const past = (o.extras || []).filter((e) => e.by !== 'Auto');
      return html`<${EM.Screen} title="Extra charges" sub=${o.id} back=${track} footer=${html`<a class="btn btn-primary btn-block" href=${'#' + track}>Back to tracking</a>`}>
        <div class="col gap-16">
          ${h(EM.Empty, { icon: 'circle-check', title: 'No extra charges waiting', sub: 'If ' + (r ? rf : 'the rider') + ' needs to add waiting time or parking, you are asked here first. Nothing is charged without your approval.' })}
          ${past.length > 0 && html`<div class="m-card col gap-8"><span class="label muted">Earlier requests</span>
            <div class="list">${past.map((e, i) => html`<div class="list-row" key=${i}>
              <${MB.Ico} name=${e.status === 'approved' ? 'circle-check' : 'circle-x'} tone=${e.status === 'approved' ? 'ok' : ''} />
              <span class="grow col gap-2" style="min-width:0"><span class="small strong">${e.label}</span><span class="tiny muted">Requested ${e.requested} · ${e.status === 'approved' ? 'approved by ' + e.by + ' ' + e.approved : 'declined ' + (e.declined || '') + (e.reason ? ' · ' + e.reason : '')}</span></span>
              <span class=${'small strong ' + (e.status === 'approved' ? '' : 'muted')} style=${e.status === 'approved' ? '' : 'text-decoration:line-through'}>${fmt.money(e.amount, { sign: true })}</span>
            </div>`)}</div></div>`}
          <div class="note neutral">${EM.icon('info', 18)}<span>Waiting time: the first 10 min at each stop are free. Never pay a rider outside the app.</span></div>
        </div>
      </${EM.Screen}>`;
    }

    const waiting = /waiting/i.test(x.label);
    const mins = (x.label.match(/(\d+) min/) || [])[1] || '12';
    const title = x.label.split(' (')[0];
    const newTotal = EM.round2(o.total + x.amount);
    const photoAt = o.arrivedAt ? fmt.hm(fmt.toMins(o.arrivedAt) + 2) : x.requested;
    const place = waiting ? o.pickup : (o.stage === 'picked_up' ? MX.nextStop(o) : o.pickup);
    const approve = () => {
      setBusy(true);
      setTimeout(() => {
        MX.approveExtra(o.id);
        EM.toast('Approved ' + fmt.money(x.amount, { sign: true }), { sub: 'New total ' + fmt.money(newTotal) + '. ' + rf + ' can carry on.' });
        EM.go(track, { replace: true });
      }, 450);
    };
    const decline = async () => {
      const v = await EM.confirm({
        title: 'Decline ' + fmt.money(x.amount, { sign: true }) + '?', confirmLabel: 'Decline request', cancelLabel: 'Go back', danger: true,
        message: 'Our team reviews the request with the rider\'s GPS and timer. ' + rf + ' carries on with the delivery either way.',
        input: { type: 'select', label: 'Reason', placeholder: 'Choose a reason', options: waiting ? ['The goods were ready on time', 'The wait was caused by the rider', 'The time looks wrong', 'Other'] : ['There was free parking', 'The amount looks wrong', 'We did not agree to this', 'Other'] },
      });
      if (v === false) return;
      MX.declineExtra(o.id, v);
      EM.toast('Request declined', { tone: 'info', sub: 'Our team reviews it within 1 working day.' });
      EM.go(track, { replace: true });
    };
    const ev = waiting
      ? [
        [html`<${MB.Ico} name="map-pin" size=${36} />`, html`Arrived <span class="tnum">${o.arrivedAt || x.requested}</span>`, 'GPS at ' + MB.short(o.pickup.address).split(',')[0]],
        [html`<${MB.Ico} name="timer" size=${36} />`, 'Waiting timer ' + mins + ' min', html`Requested <span class="tnum">${x.requested}</span>`],
        [h(EM.Photo, { seed: 4, w: 72, h: 54, radius: 8, label: 'Loading bay photo, taken ' + photoAt, onClick: () => EM.viewPhoto({ seed: 4, title: 'Loading bay at ' + o.pickup.name, stamp: EM.TODAY_LABEL + ' · ' + photoAt + ' · GPS tagged' }) }), html`Loading bay photo · <span class="tnum">${photoAt}</span>`, 'Geotagged at ' + o.pickup.name],
      ]
      : [
        [html`<${MB.Ico} name="map-pin" size=${36} />`, 'At ' + place.name, 'GPS at ' + MB.short(place.address).split(',')[0]],
        [h(EM.Photo, { seed: 0, kind: 'paper', w: 72, h: 54, radius: 8, label: 'Receipt photo', onClick: () => EM.viewPhoto({ seed: 0, kind: 'paper', title: 'Parking receipt', stamp: EM.TODAY_LABEL + ' · ' + x.requested }) }), html`Receipt photo · <span class="tnum">${x.requested}</span>`, x.reason || 'Uploaded by the rider'],
      ];

    return html`<${EM.Screen} header=${null} pad=${false} bodyStyle="position:relative;overflow:hidden">
      <div aria-hidden="true" style="position:absolute;inset:0;display:flex;flex-direction:column;pointer-events:none">
        <div class="rel" style="height:340px;flex:none"><${EM.Map} height=${340} fit=${MX.mapProps(o).fit} pad=${{ t: 60, r: 40, b: 40, l: 40 }} routes=${MX.mapProps(o).routes} pins=${MX.mapProps(o).pins} />
          <span class="mb-mapbtn" style="top:12px;left:16px">${EM.icon('chevron-left', 24)}</span></div>
        <div class="col gap-8" style="flex:1;margin-top:-24px;position:relative;background:#fff;border-radius:18px 18px 0 0;padding:8px 20px">
          <span class="mb-grab" style="margin-bottom:4px"></span>
          <span class="title">${rf} has arrived</span><span class="small muted">${o.id} · ${o.pickup.name} pickup</span>
        </div>
      </div>
      <div aria-hidden="true" style="position:absolute;inset:0;background:rgba(36,33,31,.55)"></div>
      <section role="dialog" aria-modal="true" aria-labelledby="xc-title" class="col" style="position:absolute;left:0;right:0;bottom:0;max-height:100%;overflow:auto;background:#fff;border-radius:18px 18px 0 0;box-shadow:var(--sh-pop);padding:8px 20px 20px;animation:em-up .26s cubic-bezier(.2,.9,.3,1)">
        <span class="mb-grab" style="margin-bottom:8px"></span>
        <div class="row between" style="height:44px"><${EM.Pill} tone="warn">Needs your approval</${EM.Pill}>
          <button type="button" class="icon-btn round" style="width:44px;height:44px;margin-right:-10px" aria-label="Close" onClick=${back}>${EM.icon('x', 22)}</button></div>
        <h1 id="xc-title" class="title" style="margin-top:4px">${title}</h1>
        <p class="sora" style="margin-top:4px;font-size:28px;line-height:34px;font-weight:700;letter-spacing:-0.02em;color:var(--red-deep)">${fmt.money(x.amount, { sign: true })}</p>
        <p class="body" style="margin-top:6px">${waiting ? rf + ' waited ' + mins + ' min at ' + o.pickup.name + '. The first 10 min are free.' : x.reason || rf + ' paid this on the job.'}</p>
        <h2 class="label muted" style="margin:16px 0 8px">Evidence from the rider app</h2>
        <ul class="col gap-12" style="list-style:none;margin:0;padding:14px;border:1px solid var(--line);border-radius:14px">
          ${ev.map(([ic, t1, t2], i) => html`<li key=${i} class="row gap-12">${ic}<span class="col" style="min-width:0"><span class="h3" style="font-size:14px;line-height:20px">${t1}</span><span class="tiny muted" style="font-weight:500">${t2}</span></span></li>`)}
        </ul>
        <div class="summary" style="margin-top:16px;gap:0">
          <div class="srow"><span>Current total</span><span>${fmt.money(o.total)}</span></div>
          <div class="stotal" style="margin-top:10px"><span>New total</span><span>${fmt.money(newTotal)}</span></div>
        </div>
        <button type="button" class="btn btn-primary btn-lg btn-block" style="margin-top:16px" disabled=${busy} onClick=${approve}>${busy ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 20)}</span>Approving…` : 'Approve ' + fmt.money(x.amount, { sign: true })}</button>
        <div class="g-2" style="gap:10px;margin-top:10px">
          <button type="button" class="btn btn-secondary btn-lg" disabled=${busy} onClick=${decline}>Decline</button>
          <button type="button" class="btn btn-ghost btn-lg" style="color:var(--red-deep)" onClick=${() => EM.sheet({ title: 'Contact support', sub: o.id, render: (close) => h(Support, { close, o }) })}>${EM.icon('headset', 18)}Contact support</button>
        </div>
        <p class="tiny muted center-t" style="margin-top:10px">If you decline, our team reviews the request. Report any request to pay outside the app.</p>
      </section>
    </${EM.Screen}>`;
  }

  EM.screen('/app/orders/:id/extra', ExtraCharge, { code: 'C03', title: 'Approve extra charge', flow: 'track', surface: 'app', demo: '/app/orders/EM-482913/extra' });
})();
