/* D02 · Order detail — status, map snapshot, route with proof per stop, rider, items, price, timeline and
   state-dependent actions (track / chat / cancel, receipt / rebook / report, claim). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const fmt = EM.fmt;
  const MX = window.MX;
  const MA = window.MA;

  const vehLong = (id) => { const v = EM.vehicle(id); return v.group === 'light' ? v.name : v.groupName + ' ' + v.name.split(' · ')[0]; };
  const rt = (label, time) => html`<span class="tiny muted nowrap">${label} <b style="color:var(--ink);font-size:13px">${time}</b></span>`;

  const REASONS = ['Booked by mistake', 'Wrong vehicle or details', 'Rider is taking too long', 'Recipient not available', 'Found another way to deliver', 'Other'];
  function CancelForm({ o, close }) {
    const [reason, setReason] = useState('');
    const [other, setOther] = useState('');
    const free = o.stage === 'matching' || o.stage === 'scheduled';
    const fee = free ? 0 : MX.cancelFee(o);
    const until = MX.freeCancelUntil(o);
    const ok = reason && (reason !== 'Other' || other.trim().length >= 3);
    const go = () => {
      MX.cancel(o.id, reason === 'Other' ? other.trim() : reason);
      close();
      EM.toast(o.id + ' cancelled', { sub: fee ? 'Cancellation fee ' + fmt.money(fee) + ' on your statement' : 'No cancellation fee' });
    };
    return html`
      <div class="modal-bd col gap-12">
        ${free ? h(EM.Note, { tone: 'ok', title: 'Free to cancel' }, o.stage === 'scheduled' ? 'No rider is assigned yet.' : 'No rider has accepted yet.')
        : fee ? h(EM.Note, { tone: 'warn', title: 'A ' + fmt.money(fee) + ' cancellation fee applies' }, 'Free cancellation ended at ' + until + ', 9 min after ' + MA.first(o.rider.name) + ' accepted. The rider is paid for the trip so far.')
        : h(EM.Note, { tone: 'ok', title: 'Free to cancel until ' + until }, 'Free to cancel within 9 min of a rider accepting. After that a S$10.00 fee applies.')}
        <span class="label">Why are you cancelling?</span>
        <div class="ma-group">${REASONS.map((r) => html`<button type="button" key=${r} class=${EM.cx('ma-radio', reason === r && 'on')} aria-pressed=${reason === r} onClick=${() => setReason(r)}><span class="rd"></span>${r}</button>`)}</div>
        ${reason === 'Other' && h(EM.Field, { label: 'Tell us more', required: true }, html`<input class="input" value=${other} placeholder="For example: the event was postponed" onInput=${(e) => setOther(e.target.value)} />`)}
      </div>
      <div class="modal-ft">
        <button type="button" class="btn btn-secondary" onClick=${() => close()}>Keep order</button>
        <button type="button" class="btn btn-danger-solid" disabled=${!ok} onClick=${go}>${fee ? 'Cancel and pay ' + fmt.money(fee) : 'Cancel order'}</button>
      </div>`;
  }

  const TAGS = ['On time', 'Careful with goods', 'Friendly', 'Helped to unload', 'Kept me updated'];
  function RateForm({ o, init, close }) {
    const [stars, setStars] = useState(init || 5);
    const [tags, setTags] = useState(['On time', 'Careful with goods']);
    const [tip, setTip] = useState(0);
    const tog = (t) => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : tags.concat([t]));
    return html`
      <div class="modal-bd col gap-16" style="align-items:center;text-align:center">
        ${h(EM.Avatar, { name: o.rider.name, size: 56 })}
        <div class="col gap-2"><b class="h3">${o.rider.name}</b><span class="tiny muted">${o.id} · ${MA.dayLabel(o.date, o.deliveredAt)}</span></div>
        ${h(EM.Stars, { value: stars, onChange: setStars, size: 34 })}
        <div class="chips" style="justify-content:center">${TAGS.map((t) => h(EM.Chip, { key: t, sm: true, on: tags.includes(t), onClick: () => tog(t) }, t))}</div>
        <div class="col gap-8 w-full" style="text-align:left"><span class="label">Add a tip <span class="muted" style="font-weight:500">(optional, 100% goes to ${MA.first(o.rider.name)})</span></span>
          <div class="seg block">${[0, 2, 5, 10].map((v) => html`<button type="button" key=${v} class=${tip === v ? 'on' : ''} onClick=${() => setTip(v)}>${v ? fmt.money(v, { dp: 0 }) : 'No tip'}</button>`)}</div></div>
      </div>
      <div class="modal-ft">
        <button type="button" class="btn btn-secondary" onClick=${() => close()}>Later</button>
        <button type="button" class="btn btn-primary" onClick=${() => { MX.rate(o.id, stars, tags, tip); close(); EM.toast('Thanks for rating ' + MA.first(o.rider.name), { sub: tip ? fmt.money(tip) + ' tip sent' : stars + ' stars' }); }}>Submit rating</button>
      </div>`;
  }
  const rate = (o, n) => EM.sheet({ title: 'Rate your rider', render: (close) => h(RateForm, { o, init: n, close }) });

  function OrderDetail({ params }) {
    const s = EM.useStore();
    const o = s.orders.find((x) => x.id === params.id);
    if (!o) {
      return html`<${EM.Screen} title="Order details" back="/app/orders">${h(EM.Empty, { icon: 'search-x', title: 'Order not found', sub: params.id + ' is not in this account.', action: html`<a class="btn btn-secondary btn-sm" href="#/app/orders">Back to orders</a>` })}</${EM.Screen}>`;
    }
    const st = MX.status(o);
    const active = MX.isActive(o);
    const done = o.stage === 'completed';
    const cancelled = o.stage === 'cancelled';
    const extra = MX.pendingExtra(o);
    const claim = MA.claimOf(o);
    const refund = MA.refundFor(o.id);
    const picked = MA.pickedAt(o);
    /* a cancelled order only keeps what really happened before it was cancelled */
    const dlv = (i) => o.stops[i].status === 'delivered' && (!cancelled || i < (o.stopsDone || 0));
    const rider = cancelled && !o.timeline.some((t) => / accepted$/.test(t[1])) ? null : o.rider;
    const fav = o.rider && MA.favs(s).includes(o.rider.id);
    const v = EM.vehicle(o.vehicle);

    /* ---- route + map */
    const mp = MX.mapProps(o, 0.45);
    if (!active) mp.pins = mp.pins.filter((p) => p.type !== 'rider');
    if (cancelled) mp.pins.forEach((p) => { p.done = false; });
    const pickRight = cancelled ? null : picked ? rt('Picked up', picked) : o.stage === 'at_pickup' ? rt('Arrived', o.arrivedAt || EM.nowHM()) : o.stage === 'accepted' ? rt('ETA', o.eta) : o.stage === 'scheduled' ? rt('Pickup', o.scheduledAt) : null;
    const pod = (x, delivered) => {
      if (delivered) return x.pod === 'otp' ? 'Received by ' + x.recipient + ' · OTP handover' : x.pod === 'photo' ? 'Photo on drop-off · ' + x.recipient : 'Received by ' + (x.signedBy || x.recipient);
      return 'For ' + x.recipient + (x.pod === 'otp' ? ' · OTP handover' : x.pod === 'photo' ? ' · photo on drop-off' : ' · signature');
    };
    const stops = [{ kind: 'pickup', name: o.pickup.name, address: o.pickup.address, right: pickRight }].concat(o.stops.map((x, i) => {
      const dl = dlv(i);
      return { name: x.name, address: x.address, right: dl ? rt('Delivered', x.deliveredAt) : active && !cancelled ? rt('ETA', MA.stopEta(o, i)) : null, meta: pod(x, dl), done: dl };
    }));

    /* ---- timeline */
    const tl = o.timeline.map(([t, text]) => ({ time: t, title: text, state: /requested/i.test(text) ? 'warn' : /^Cancelled/.test(text) ? 'danger' : 'done' }));
    if (active) {
      tl[tl.length - 1].state = 'current';
      if (o.stage === 'matching') tl.push({ time: '', title: 'A rider accepts', state: 'todo' });
      if (o.stage === 'accepted') tl.push({ time: o.eta, title: 'Arrive at ' + o.pickup.name, state: 'todo' });
      if (o.stage === 'accepted' || o.stage === 'at_pickup' || o.stage === 'matching') tl.push({ time: o.golden ? '09:43' : '', title: 'Pick up ' + (o.items ? o.items.qty + ' ' + o.items.desc.toLowerCase() : 'items'), state: 'todo' });
      o.stops.forEach((x, i) => { if (x.status !== 'delivered') tl.push({ time: MA.stopEta(o, i), title: 'Stop ' + (i + 1) + ' · ' + x.name, state: 'todo' }); });
    }

    /* ---- proof */
    const photos = [];
    if (picked) photos.push({ cap: 'Pickup · ' + picked, seed: MA.seed(o.id + 'pick'), title: 'Pickup photo · ' + o.pickup.name, stamp: fmt.date(o.date) + ' · ' + picked + ' · GPS tagged' });
    o.stops.forEach((x, i) => { if (dlv(i)) photos.push({ cap: (o.stops.length > 1 ? 'Stop ' + (i + 1) : 'Drop-off') + ' · ' + x.deliveredAt, seed: MA.seed(o.id + x.name), title: 'Drop-off photo · ' + x.name, stamp: fmt.date(o.date) + ' · ' + x.deliveredAt + ' · ' + x.address.split(',')[0] }); });
    const proofTags = o.stops.filter((x, i) => dlv(i)).map((x) => (x.pod === 'otp' ? html`<span class="tag ok">${EM.icon('check', 13)}OTP verified</span>` : x.pod === 'photo' ? html`<span class="tag">${EM.icon('camera', 13)}Photo at drop-off</span>` : html`<span class="tag">${EM.icon('pen-line', 13)}Signed by ${x.signedBy || x.recipient}</span>`));

    /* ---- price */
    const approved = (o.extras || []).filter((x) => x.status === 'approved');
    const pending = (o.extras || []).filter((x) => x.status === 'requested');
    const declined = (o.extras || []).filter((x) => x.status === 'declined');
    const fare = EM.round2(o.quote.fare + EM.sum(approved, (x) => x.amount));
    const priceRows = cancelled
      ? [['Quoted total', fmt.money(o.quote.total)], ['Cancelled', o.cancelReason || '—'], ['Cancellation fee', fmt.money(o.cancelFee || o.total || 0)]]
      : o.quote.lines.map((l) => [l[0], fmt.money(l[1])])
        .concat(approved.map((x) => [x.label, fmt.money(x.amount)]))
        .concat(pending.map((x) => html`<div class="srow" key=${'p' + x.label}><span style="color:var(--warn)">${x.label} · awaiting you</span><span style="color:var(--warn)">${fmt.money(x.amount)}</span></div>`))
        .concat(declined.map((x) => html`<div class="srow" key=${'d' + x.label}><span><s>${x.label}</s> · declined</span><span><s>${fmt.money(x.amount)}</s></span></div>`))
        .concat([['Delivery fare', fmt.money(fare), 'sub'], ['Platform fee', fmt.money(o.quote.fee)], ['GST 9% on platform fee', fmt.money(o.quote.gst)]]);

    /* ---- actions */
    const shareLink = 'track.easymove.com/' + o.id;
    const menu = h(EM.Menu, {
      align: 'right', width: 230,
      trigger: (toggle, open) => html`<button type="button" class="icon-btn round" aria-label="More actions" aria-expanded=${open} onClick=${toggle}>${EM.icon('ellipsis-vertical', 22)}</button>`,
      items: [
        { label: 'Copy order ID', icon: 'copy', onClick: () => MA.copy(o.id, 'Order ID') },
        !cancelled && { label: 'Share tracking link', icon: 'share-2', onClick: () => MA.copy('https://' + shareLink, 'Tracking link') },
        !cancelled && { label: 'Open recipient page', icon: 'external-link', onClick: () => EM.go('/track/' + o.id) },
        (done || (cancelled && o.total)) && { label: 'Download receipt (PDF)', icon: 'download', onClick: () => EM.toast('Downloading Receipt-' + o.id + '.pdf', { tone: 'info' }) },
        '-',
        { label: 'Contact support', icon: 'life-buoy', onClick: () => MA.call('EasyMove Support', 'Business support line · 24 hours') },
      ],
    });

    const cancelSheet = () => EM.sheet({ title: 'Cancel ' + o.id + '?', render: (close) => h(CancelForm, { o, close }) });
    const changeTime = async () => {
      const v2 = await EM.confirm({ title: 'Change pickup time', message: 'The rider is assigned about 30 minutes before pickup.', confirmLabel: 'Save time', input: { label: 'Pickup time today', type: 'select', options: ['12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00'].filter((t) => t !== o.scheduledAt) } });
      if (!v2) return;
      EM.set((st2) => { const x = st2.orders.find((y) => y.id === o.id); x.scheduledAt = v2; x.timeline.push([EM.nowHM(), 'Rescheduled to ' + v2 + ' by ' + st2.user.name]); });
      EM.toast('Pickup moved to ' + v2, { sub: o.id });
    };
    const bookNow = async () => {
      if (!(await EM.confirm({ title: 'Book now instead?', message: 'We\'ll offer ' + o.id + ' to nearby riders right away. The price stays ' + fmt.money(o.total) + '.', confirmLabel: 'Find a rider now' }))) return;
      MX.advance(o.id);
      EM.go('/app/book/finding/' + o.id);
    };

    let footer;
    if (done) {
      footer = html`<div class="ma-foot">
        <a class="btn btn-ghost" style="color:var(--red);padding:0 8px" href=${'#/app/orders/' + o.id + '/receipt'}>Receipt</a>
        <button type="button" class="btn btn-secondary" onClick=${() => MA.rebook(o)}>Rebook</button>
        ${claim ? html`<a class="btn btn-primary grow" href=${'#/app/claims/' + claim.id}>View claim</a>` : html`<a class="btn btn-primary grow" href=${'#/app/orders/' + o.id + '/report'}>Report an issue</a>`}
      </div>`;
    } else if (cancelled) {
      footer = html`<div class="ma-foot">
        ${o.total ? html`<a class="btn btn-ghost" style="color:var(--red);padding:0 8px" href=${'#/app/orders/' + o.id + '/receipt'}>Receipt</a>` : null}
        <button type="button" class="btn btn-primary grow" onClick=${() => MA.rebook(o)}>${EM.icon('rotate-ccw', 18)}Rebook this order</button>
      </div>`;
    } else if (o.stage === 'scheduled') {
      footer = html`<div class="ma-foot">
        <button type="button" class="btn btn-ghost" style="color:var(--red-deep);padding:0 8px" onClick=${cancelSheet}>Cancel</button>
        <button type="button" class="btn btn-secondary" onClick=${changeTime}>Change time</button>
        <button type="button" class="btn btn-primary grow" onClick=${bookNow}>Book now</button>
      </div>`;
    } else if (o.stage === 'matching') {
      footer = html`<div class="ma-foot">
        <button type="button" class="btn btn-ghost" style="color:var(--red-deep);padding:0 8px" onClick=${cancelSheet}>Cancel</button>
        <a class="btn btn-primary grow" href=${'#/app/book/finding/' + o.id}>${EM.icon('radar', 18)}View rider search</a>
      </div>`;
    } else {
      footer = html`<div class="ma-foot">
        <button type="button" class="btn btn-ghost" style="color:var(--red-deep);padding:0 8px" onClick=${cancelSheet}>Cancel</button>
        <a class="btn btn-secondary" href=${'#/app/orders/' + o.id + '/chat'}>${EM.icon('message-circle', 18)}Chat</a>
        ${extra ? html`<a class="btn btn-primary grow" href=${'#/app/orders/' + o.id + '/extra'}>Review charge</a>` : html`<a class="btn btn-primary grow" href=${'#/app/orders/' + o.id + '/track'}>${EM.icon('navigation', 18)}Track live</a>`}
      </div>`;
    }

    return html`<${EM.Screen} title="Order details" back="/app/orders" right=${menu} footer=${footer}>
      <div class="col gap-16">
        <div class="col gap-4">
          <div class="row gap-10 wrap"><h1 class="ma-h1" style="font-size:24px;line-height:30px">${o.id}</h1>${h(EM.Pill, { tone: st.tone, live: active && !extra }, st.label)}</div>
          <span class="small muted">${fmt.date(o.date)} · Booked by ${o.bookedBy} · ${o.department} · ${o.reference}</span>
        </div>

        ${extra && h(EM.Note, { tone: 'warn', title: 'Extra charge needs your approval' }, html`${extra.label} · +${fmt.money(extra.amount)}. <a href=${'#/app/orders/' + o.id + '/extra'} class="strong">Review now</a>`)}
        ${claim && h(EM.Note, { tone: MA.isOpen(claim) ? 'warn' : /withdrawn/i.test(claim.status) ? 'neutral' : 'ok', icon: 'shield-alert', title: 'Claim ' + claim.id + ' · ' + claim.status }, html`${claim.type} · ${fmt.money(claim.amount)}${MA.isOpen(claim) ? ' · decision by ' + MA.dow(claim.decideBy) : ''}. <a href=${'#/app/claims/' + claim.id} class="strong">View claim</a>`)}
        ${refund && h(EM.Note, { tone: 'ok', icon: 'receipt', title: 'Refund approved · ' + fmt.money(refund.amount) }, refund.reason + '. Credit note on your November statement.')}
        ${cancelled && h(EM.Note, { tone: 'danger', icon: 'circle-x', title: 'Cancelled' }, (o.cancelReason || 'Cancelled') + (o.cancelFee ? ' · fee ' + fmt.money(o.cancelFee) : ' · no fee'))}

        <section class="ma-card flush" aria-label="Route">
          <div class="ma-mapwrap" style="height:176px;border-radius:0">
            <${EM.Map} height=${176} fit=${mp.fit} routes=${mp.routes} pins=${mp.pins} pad=${{ t: 46, r: 30, b: 24, l: 30 }} ariaLabel=${'Route map for ' + o.id} />
            ${active && o.rider && html`<a class="btn btn-white btn-sm ma-mapbtn" style="box-shadow:var(--sh-marker)" href=${'#/app/orders/' + o.id + '/track'}><span class="live-dot pulse"></span>Track live</a>`}
          </div>
          <div style="padding:16px">${h(EM.RouteBlock, { stops })}</div>
        </section>

        ${rider ? html`<section class="ma-card col gap-12" aria-label="Rider">
          <div class="row gap-12">
            ${h(EM.Avatar, { name: o.rider.name, size: 52 })}
            <div class="col gap-4 grow" style="min-width:0">
              <div class="row gap-8 wrap"><b style="font-size:16px">${o.rider.name}</b><span class="tag ok">${EM.icon('shield-check', 13)}Verified ID</span></div>
              <span class="small row gap-4">${EM.icon('star', 15, { fill: '#212121', stroke: 0 })}<b>${o.rider.rating}</b><span class="muted">· ${fmt.num(o.rider.trips)} trips</span></span>
              <span class="small row gap-8 wrap">${vehLong(o.vehicle)}<span class="tag outline" style="font-family:var(--sora);letter-spacing:.04em">${o.rider.plate}</span></span>
            </div>
          </div>
          ${active && html`<div class="row gap-8">
            <button type="button" class="btn btn-secondary ma-grow" onClick=${() => MA.call(o.rider.name, 'Your rider · ' + o.rider.plate)}>${EM.icon('phone', 18)}Call</button>
            <a class="btn btn-secondary ma-grow" href=${'#/app/orders/' + o.id + '/chat'}>${EM.icon('message-circle', 18)}Message</a>
          </div>`}
          ${done && o.rating ? html`<div class="row gap-8 small"><span class="muted">You rated</span>${h(EM.Stars, { value: o.rating, size: 16 })}${o.ratingTags && o.ratingTags.length ? html`<span class="tiny muted ellipsis">${o.ratingTags.join(', ')}</span>` : null}</div>` : null}
          <button type="button" class="btn btn-secondary btn-block" aria-pressed=${!!fav} onClick=${() => { MA.toggleFav(o.rider.id); EM.toast(fav ? 'Removed from favourite riders' : o.rider.name + ' added to favourite riders', { tone: fav ? 'info' : 'success', sub: fav ? '' : 'Favourites get your jobs first when they are nearby.' }); }}>
            ${EM.icon('heart', 18, { fill: fav ? '#EB2127' : 'none', color: fav ? '#EB2127' : undefined })}${fav ? 'Favourite rider' : 'Add to favourite riders'}</button>
        </section>` : html`<section class="ma-card row gap-12" aria-label="Rider">
          <span class="pill nodot ${o.stage === 'matching' ? 'warn' : 'neutral'}" style="width:44px;height:44px;padding:0;justify-content:center;border-radius:12px">${EM.icon(o.stage === 'matching' ? 'radar' : cancelled ? 'circle-x' : 'calendar-clock', 22)}</span>
          <div class="col gap-2 grow"><b class="h3">${o.stage === 'matching' ? 'Finding a rider' : cancelled ? 'No rider was assigned' : 'Rider assigned before pickup'}</b>
            <span class="tiny muted">${o.stage === 'matching' ? 'Offered to 6 nearby ' + MX.vehicleLabel(o.vehicle) + ' riders. Usually under 2 minutes.' : cancelled ? 'Cancelled before a rider accepted.' : 'We start matching about 30 minutes before ' + o.scheduledAt + '.'}</span></div>
        </section>`}

        ${done && o.rider && !o.rating && html`<section class="ma-card col gap-10" aria-label="Rate your rider">
          <div class="col gap-2"><b class="h3">How was ${MA.first(o.rider.name)}?</b><span class="tiny muted">Ratings help us match good riders to ${s.company.short}.</span></div>
          ${h(EM.Stars, { value: 0, onChange: (n) => rate(o, n), size: 32 })}
        </section>`}

        <section class="ma-card col gap-12" aria-label="Items">
          <h2 class="ma-ct">Items</h2>
          <dl class="ma-kv">
            <dt>Items</dt><dd>${o.items ? o.items.desc + ' × ' + o.items.qty : '—'}</dd>
            <dt>Weight</dt><dd>${o.items ? 'About ' + fmt.kg(o.items.weight) : '—'}</dd>
            ${o.items && o.items.declared ? html`<dt>Declared value</dt><dd>${fmt.money(o.items.declared)}</dd>` : null}
            <dt>Vehicle</dt><dd>${v.full}${o.helpers ? ' · ' + fmt.plural(o.helpers, 'helper') : ''}</dd>
            ${o.addons && o.addons.length ? html`<dt>Add-ons</dt><dd>${o.addons.map((a) => (EM.ADDONS.find((x) => x.id === a) || { label: a }).label).join(', ')}</dd>` : null}
            <dt>Reference</dt><dd>${o.reference}</dd>
            ${o.notes ? html`<dt>Notes</dt><dd>${o.notes}</dd>` : null}
          </dl>
        </section>

        <section class="ma-card col gap-12" aria-label="Timeline">
          <h2 class="ma-ct">Timeline</h2>
          ${h(EM.Timeline, { items: tl })}
        </section>

        ${photos.length > 0 && html`<section class="ma-card col gap-12" aria-label="Proof of delivery">
          <div class="row between gap-8"><h2 class="ma-ct">${done ? 'Proof of delivery' : 'Photos so far'}</h2><span class="tiny muted">${fmt.plural(photos.length + (picked ? 1 : 0), 'photo')} · geotagged</span></div>
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
            ${photos.map((p, i) => html`<div key=${i} class="col gap-4">${h(EM.Photo, { seed: p.seed, w: '100%', h: 84, onClick: () => EM.viewPhoto({ seed: p.seed, title: p.title, stamp: p.stamp }), label: 'Open ' + p.title })}<span class="micro muted">${p.cap}</span></div>`)}
          </div>
          ${proofTags.length > 0 && html`<div class="row gap-6 wrap">${proofTags}</div>`}
          ${done && html`<a class="btn btn-secondary btn-sm" href=${'#/app/orders/' + o.id + '/delivered'}>${EM.icon('file-check', 16)}View proof of delivery</a>`}
        </section>`}

        <section class="ma-card col gap-12" aria-label="Price">
          <div class="row between gap-8 wrap"><h2 class="ma-ct">Price</h2><span class="tiny muted">${done ? 'Paid by' : cancelled ? 'Billed to' : 'Charged to'} ${MA.payLabel(o)}</span></div>
          ${h(EM.Summary, { rows: priceRows, total: [cancelled ? 'Total charged' : done ? 'Total' : 'Estimated total', fmt.money(o.total)], note: active ? 'Free to cancel within 9 min of a rider accepting.' : null })}
        </section>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/orders/:id', OrderDetail, { code: 'D02', title: 'Order detail', flow: 'account', surface: 'app', demo: '/app/orders/EM-482913' });
})();
