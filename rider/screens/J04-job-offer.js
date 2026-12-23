/* J04 · Job offer — 15 s countdown, net pay first, route map, fare breakdown, decline with reason, accept. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect, useRef } = EM;
  const RD = window.RD;
  const RJ = window.RJ;
  const fmt = EM.fmt;

  const REASONS = ['Pickup is too far', 'Fare is too low for this job', 'Goods may not fit my vehicle', "I can't take a helper job now", 'Going offline soon', 'Other reason'];

  function fareSheet(job) {
    const e = RD.earn(job.fare);
    EM.sheet({
      title: 'Fare and what you earn', sub: job.id + ' · ' + job.merchant,
      body: html`<div class="col gap-12">
        <${EM.Summary} rows=${job.fareLines.map((l) => [l[0], fmt.money(l[1])])} total=${['Fare', fmt.money(job.fare)]} />
        <${EM.Summary} rows=${[
          ['Fare', fmt.money(job.fare)],
          ['Commission 16%', fmt.money(-e.commission)],
          html`<div class="srow sub"><span>Gross earnings</span><span>${fmt.money(e.earnings)}</span></div>`,
          ['Est. CPF worker share 13%', fmt.money(-e.cpf)],
        ]} total=${['You earn ≈', fmt.money(e.payout)]} note=${'CPF is 13% of net earnings (' + fmt.money(e.net) + ') after the 60% fixed expense deduction.'} />
        <${EM.Note} tone="info">Waiting time, tolls, ERP and parking are added on top when Kopi Lane approves them.</${EM.Note}>
      </div>`,
      actions: [{ label: 'Got it', kind: 'dark' }],
    });
  }

  function DeclineSheet({ close, onDecline }) {
    const s = EM.useStore();
    const [why, setWhy] = useState('');
    return html`<div class="modal-bd col gap-8">
        <span class="small muted">This helps us send you better offers. Your acceptance rate is ${fmt.pct(s.rider.acceptance)}.</span>
        <div class="col" role="radiogroup" aria-label="Reason">
          ${REASONS.map((r0) => html`<label key=${r0} class="check-row" style="padding:12px 2px;border-bottom:1px solid var(--line-soft);align-items:center"><input type="radio" name="decl" checked=${why === r0} onChange=${() => setWhy(r0)} /><span class="body">${r0}</span></label>`)}
        </div>
      </div>
      <div class="modal-ft">
        <button type="button" class="btn btn-secondary" onClick=${() => close()}>Keep the offer</button>
        <button type="button" class="btn btn-dark" disabled=${!why} onClick=${() => { close(); onDecline(why); }}>Decline offer</button>
      </div>`;
  }

  function JobOffer({ params }) {
    const s = EM.useStore();
    const id = params.id;
    const job = RD.job(id);
    const offer = RJ.offerFor(id, s);
    const accepted = !!(s.trip && s.trip.id === id);
    const frozen = !!(s.jobsUi && s.jobsUi.freeze);
    const e = RD.earn(job.fare);
    const done = useRef(false);
    const seen = useRef(offer ? offer.id : null);
    if (offer) seen.current = offer.id;

    useEffect(() => {
      const st = EM.state();
      if (!RJ.offerFor(id) && !(st.trip && st.trip.id === id)) { if (!st.rider.online) RJ.goOnline(); seen.current = RJ.sendOffer(id, { silent: true }).id; }
    }, [id]);

    const timeout = () => {
      if (done.current || accepted) return;
      done.current = true;
      EM.closeAll();
      RJ.expireOffer(id);
      EM.go('/online');
      EM.toast('Offer expired', { tone: 'warn', sub: 'It went to the next best rider. Stay online for more.' });
    };
    const [start] = useState(() => RJ.offerLeft(RJ.offerFor(id)));
    const left = EM.useCountdown(start, { running: !frozen && !accepted, onDone: timeout });
    const mine = seen.current && (s.offers || []).find((o) => o.id === seen.current);
    useEffect(() => { if (mine && mine.status === 'missed') timeout(); }, [mine && mine.status]);

    const accept = () => { if (done.current) return; done.current = true; EM.closeAll(); EM.go(RJ.accept(id)); };
    const decline = () => EM.sheet({ title: 'Decline this offer?', render: (close) => h(DeclineSheet, { close, onDecline: (why) => { done.current = true; RJ.declineOffer(id, why); EM.go('/online'); EM.toast('Offer declined', { tone: 'info', sub: why + ' · new offers keep coming' }); } }) });

    const golden = EM.geo.GOLDEN;
    const stops = [{ name: job.pickup.name, address: job.pickup.address, kind: 'pickup' }].concat(job.stops.map((st) => ({ name: st.name, n: st.n, address: st.address.replace(', Singapore ' + st.address.split('Singapore ')[1], '') + (st.pod === 'otp' ? ' · OTP handover' : EM.geo.isCBD(st.area) ? ' · CBD' : '') })));
    const cell = (icon, k, v, i) => html`<div class="row-t gap-10" style=${'padding:14px 14px;' + (i % 2 === 0 ? 'border-right:1px solid var(--line);' : '') + (i < 2 ? 'border-bottom:1px solid var(--line);' : '')}>
      <span class="none muted" style="margin-top:1px">${EM.icon(icon, 20)}</span><span class="col gap-2"><span class="tiny muted">${k}</span><b class="h3" style="line-height:20px">${v}</b></span></div>`;

    const footer = accepted
      ? html`<a class="btn btn-primary btn-block" href=${'#' + RD.tripHref(s.trip)}>${EM.icon('navigation', 20)}You accepted · go to job</a>`
      : html`<div class="row gap-12"><button type="button" class="btn btn-secondary" style="flex:1" onClick=${decline}>Decline</button><button type="button" class="btn btn-primary" style="flex:1.8" disabled=${left <= 0} onClick=${accept}>Accept job</button></div>`;

    return html`<${EM.Screen} title="New job offer" back="/online" right=${html`<span class="ref small muted" style="padding-right:8px">${job.id}</span>`} footer=${footer}>
      <div class="col gap-16">
        <div class="row gap-12" style="align-items:center">
          <div class="grow col gap-2">
            <span class="label muted">You earn ≈</span>
            <span class="sora" style="font-size:44px;line-height:50px;font-weight:800;color:#C4181E;letter-spacing:-0.03em">${fmt.money(e.payout)}</span>
            <button type="button" class="link-btn small" style="color:var(--ink-soft);font-weight:500;text-align:left" onClick=${() => fareSheet(job)}>Fare <b style="color:var(--ink)">${fmt.money(job.fare)}</b> · after commission and est. CPF ${EM.icon('info', 14, { style: { verticalAlign: '-2px' } })}</button>
          </div>
          ${accepted ? html`<span class="pill ok">Accepted</span>` : h(RJ.Ring, { left, total: RJ.OFFER_SECS, paused: frozen })}
        </div>

        <div class="m-card col gap-12" style="padding:14px 16px">
          <div class="row gap-10"><span class="none">${EM.icon('navigation', 20)}</span><span class="grow col gap-2"><b class="h3" style="line-height:20px">Pickup ${fmt.km(job.pickupKm)} away</b><span class="tiny muted">${job.pickup.area} · about ${job.pickupMins} min from you</span></span><span class="pill info">Pickup now</span></div>
          <div style="margin:0 -4px">${h(EM.Map, { height: 168, style: 'border-radius:12px;flex:none', fit: [RJ.START, golden[0], golden[EM.geo.GOLDEN_STOP1], golden[golden.length - 1]], pad: { t: 34, r: 30, b: 18, l: 30 }, labels: false,
            routes: [{ pts: EM.geo.route([RJ.START, golden[0]]), color: '#616161', dashed: true, width: 3 }, { pts: golden }],
            pins: [{ at: RJ.START, type: 'rider', pulse: false }, { at: golden[0], type: 'pickup' }, { at: golden[EM.geo.GOLDEN_STOP1], type: 'drop', n: 1 }, { at: golden[golden.length - 1], type: 'drop', n: 2 }],
            ariaLabel: 'Route from you to Central Kitchen, then Raffles Place and Tanjong Pagar' })}</div>
          <${EM.RouteBlock} stops=${stops} />
          <div class="row between gap-8 small nowrap" style="padding-top:10px;border-top:1px solid var(--line-soft)"><span><b>${fmt.km(job.km)}</b> total</span><span><b>${job.stops.length}</b> drop-offs</span><span class="muted">${EM.vehicle(job.vehicle).short} · 2 Tonne</span></div>
        </div>

        <div class="m-card" style="padding:0;display:grid;grid-template-columns:1fr 1fr">
          ${cell('package', 'Items', '24 cartons · ~180 kg', 0)}${cell('users', 'Add-on', job.helper + ' helper', 1)}
          ${cell('building-2', 'Zone', 'CBD drop-off', 2)}${cell('briefcase', 'Business order', 'No cash to collect', 3)}
        </div>

        <div class="m-card col gap-4" style="padding:12px 16px"><span class="tiny strong muted">Note from Kopi Lane</span><span class="body">${job.notes}</span></div>

        <div class="row-t gap-10 small" style="padding:12px 14px;border-radius:12px;background:#EFEFEF">
          ${EM.icon('scale', 18)}<span>Offered to you and 5 nearby riders. <b>Best match gets it, not fastest tap.</b></span>
        </div>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/offer/:id', JobOffer, { code: 'J04', title: 'Job offer', flow: 'jobs', demo: '/offer/EM-482913' });
})();
