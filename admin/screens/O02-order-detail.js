/* O02 · Order detail — live route map, stops + proof, parties, pricing and rider earnings, payment, timeline,
   communications, internal notes and the audit trail. Works for any order id (EM-482913 golden, EM-482977, EM-482950, EM-481776…). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const AD = window.AD;
  const AO = window.AO;
  const fmt = EM.fmt;

  /* richer sub-lines for the golden story events (exact copy from the design) */
  const SUBS = {
    'Booked by Siti Rahman (Kopi Lane)': 'Siti Rahman · merchant app · quote S$138.35 locked · business credit',
    'Offered to 6 nearby riders': 'System · wave 1 · radius 3 km',
    'Ahmad Faizal accepted': 'Ahmad Faizal · GBK 4821M · time to match 2 m 00 s',
    'Arrived at pickup': 'GPS inside Central Kitchen geofence · wait timer started',
    'Waiting time +S$2.00 requested': 'Requested by Ahmad Faizal (12 min, 10 free)',
    'Extra charge approved by Siti Rahman': 'Approved in the merchant app · price S$138.35 → S$140.35',
    'Picked up · 24 cartons, 2 photos': 'Proof of pickup · helper on board',
  };
  const evSub = (o, e) => {
    if (e[2]) return e[2];
    if (o.id === 'EM-482913' && SUBS[e[1]]) return SUBS[e[1]];
    const rd = o.riderId && AD.rider(o.riderId);
    if (/^Booked/.test(e[1])) return (o.bookedBy || o.merchant) + ' · ' + (o.account === 'Business' ? 'merchant app' : 'customer app') + ' · ' + o.payment;
    if (/accepted$/.test(e[1]) && rd) return rd.name + ' · ' + rd.plate;
    if (/^Arrived at pickup/.test(e[1])) return 'GPS inside pickup geofence · wait timer started';
    if (/^Picked up/.test(e[1])) return 'Proof of pickup · photos captured';
    if (/^Delivered/.test(e[1])) return 'Signature or OTP captured at the door';
    if (/^Scheduled for/.test(e[1])) return 'System · offers go out 45 min before pickup';
    return null;
  };
  const evTone = (t) => (/cancel|fail|stationary|dropped|declined|over the 20 min/i.test(t) ? 'danger' : /claim|waiting|extra|escalat|unmatched|incentive|radius|offered to all|flagged|adjust|refund|credit|approval|vehicle changed|status changed|rider changed/i.test(t) ? 'warn' : 'done');

  function upcoming(o, t) {
    if (AO.isFinal(o)) return [];
    const out = []; const done = AO.stopsDone(o);
    if (o.status === 'Matching') out.push({ title: 'Rider accepts', sub: 'Finding a rider · wave ' + AO.disp(o).waves });
    if (o.status === 'Scheduled') out.push({ title: (o.riderId ? 'Rider confirmed' : 'Offers go out') + ' before pickup ' + o.pickupAt, sub: AO.isDropped(o) ? 'Scheduled rider dropped · needs a new rider' : 'Scheduled job' });
    if (['Matching', 'Scheduled', 'Assigned'].includes(o.status)) out.push({ title: 'Arrive at pickup', sub: o.pickup.name });
    if (['Matching', 'Scheduled', 'Assigned', 'At pickup'].includes(o.status)) out.push({ title: 'Picked up', sub: 'Photo proof of the load' });
    o.stops.forEach((st, i) => { if (i >= done) out.push({ time: AO.stopEta(o, i, t), title: 'Stop ' + (i + 1) + ' · ' + st.name, sub: (st.pod || (i === o.stops.length - 1 && o.stops.length > 1 ? 'OTP' : 'Signature')) + ' · ' + st.recipient }); });
    out.push({ title: 'Completed', sub: 'Final total posted' });
    return out.map((x, i) => Object.assign({ state: 'todo' }, x, i === 0 && o.status !== 'Matching' && o.status !== 'Scheduled' ? { state: 'current' } : {}));
  }

  function OrderMap({ o, t }) {
    const pts = AO.routePts(o);
    const live = o.status === 'In transit';
    const prog = AO.liveProgress(o, t);
    const done = AO.stopsDone(o);
    const pkName = o.pickup.name.split(' · ')[0];
    const pins = [{ at: pts[0], type: 'pickup', label: pkName, sub: o.status === 'In transit' || o.status === 'Delivered' ? 'Picked up ' + ((o.events.find((e) => /Picked up/.test(e[1])) || [])[0] || '') : AO.isSecured(o) ? 'Pickup · secured zone' : pkName === o.pickup.area ? 'Pickup' : o.pickup.area, id: 'pk' }];
    const dropAt = (i) => (o.id === 'EM-482913' ? (i === 0 ? pts[EM.geo.GOLDEN_STOP1] : pts[pts.length - 1]) : EM.geo.pt(o.stops[i].area));
    /* stops closer than 3 km would overlap their labels: then only the next stop gets one */
    const crowded = o.stops.some((_, i) => i > 0 && EM.geo.dist(dropAt(i), dropAt(i - 1)) < 3);
    const labelled = crowded ? Math.min(done, o.stops.length - 1) : -1;
    o.stops.forEach((st, i) => {
      const lab = labelled < 0 || labelled === i;
      pins.push({ at: dropAt(i), type: 'drop', n: o.stops.length > 1 ? i + 1 : '', done: i < done, label: lab ? (o.stops.length > 1 ? i + 1 + ' · ' : '') + st.name.replace(/ outlet$/, '') : null, sub: !lab ? null : i < done ? 'Delivered ' + (st.doneAt || '') : AO.stopEta(o, i, t) ? 'ETA ' + AO.stopEta(o, i, t) : null, id: 'd' + i });
    });
    const rd = o.riderId && AD.rider(o.riderId);
    if (rd && AO.isActive(o)) pins.push({ at: AO.riderPos(o, t), type: 'rider', label: rd.name, sub: o.stationaryMins ? 'Stationary ' + o.stationaryMins + ' min' : live ? 'In transit · 38 km/h' : o.status, dark: true, id: 'rider', pulse: !o.stationaryMins });
    if (o.status === 'Matching') pins.push({ at: pts[0], type: 'alert', id: 'al' });
    const routes = [{ pts, progress: live || o.status === 'Delivered' ? prog : null, dashed: o.status === 'Matching' || o.status === 'Scheduled', color: o.status === 'Cancelled' ? '#9E9E9E' : '#EB2127' }];
    return html`<div class="ao-mapwrap rel">
      ${h(EM.Map, { height: 360, fit: pts, pad: { t: 70, r: 110, b: 40, l: 100 }, routes, pins, interactive: true, ariaLabel: 'Route map for ' + o.id })}
      ${o.status === 'Matching' && html`<div class="ao-overlay-msg"><span class="live-dot red pulse"></span>Finding a rider · ${AO.secs(AO.waitSecs(o))} · wave ${AO.disp(o).waves}</div>`}
      ${o.stationaryMins ? html`<div class="ao-overlay-msg" style="color:var(--danger)">${EM.icon('octagon-pause', 16)}Rider stationary ${o.stationaryMins} min · speed 0 km/h</div>` : live ? html`<div class="ao-overlay-msg"><span class="live-dot pulse"></span>Live GPS · last ping 2 s ago</div>` : null}
    </div>`;
  }

  function Pod({ o, t }) {
    const evs = o.events || [];
    const picked = evs.find((e) => /Picked up/.test(e[1]));
    const items = [];
    if (picked) {
      items.push({ photo: { seed: 2, kind: 'load' }, cap: 'Pickup · ' + picked[0] + (o.id === 'EM-482913' ? ' · 24 cartons' : ''), title: 'Cartons loaded at ' + o.pickup.name });
      items.push({ photo: { seed: 5, kind: 'load' }, cap: 'Pickup · ' + picked[0], title: 'Photo 2 · goods in the truck' });
    } else items.push({ ph: 'image', label: 'Pickup photos', cap: o.status === 'Cancelled' ? 'Not collected' : 'At pickup · ' + o.pickup.area });
    o.stops.forEach((st, i) => {
      const doneSt = i < AO.stopsDone(o);
      const otp = /OTP/.test(st.pod || '') || (o.stops.length > 1 && i === o.stops.length - 1);
      const when = st.doneAt || ((evs.find((e) => /Delivered|delivered/.test(e[1]) && (o.stops.length === 1 || e[1].includes('Stop ' + (i + 1)))) || [])[0]);
      if (doneSt) items.push({ photo: { seed: i + 1, kind: otp ? 'load' : 'signature' }, cap: 'Stop ' + (i + 1) + ' · ' + (when || ''), title: otp ? 'OTP ' + ((st.pod || '').replace(/\D/g, '') || 'verified') + ' · door photo' : 'Signature · ' + st.recipient });
      else items.push({ ph: otp ? 'lock' : 'pen-line', label: otp ? (st.pod || 'OTP') + ' · door photo' : 'Signature · ' + st.recipient, cap: 'Stop ' + (i + 1) + (AO.stopEta(o, i, t) && !AO.isFinal(o) ? ' · ETA ' + AO.stopEta(o, i, t) : o.status === 'Cancelled' ? ' · cancelled' : '') });
    });
    return html`<section class="card col gap-12">
      <div class="card-hd"><h2 class="h2">Proof of pickup and delivery</h2><span class="tiny muted">${items.filter((x) => x.photo).length} of ${items.length} captured · GPS and time stamped</span></div>
      <div class="g-auto-sm" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">
        ${items.map((it, i) => html`<div key=${i} class="ao-pod">
          ${it.photo ? h(EM.Photo, { seed: it.photo.seed, kind: it.photo.kind, w: '100%', h: 112, label: it.title, onClick: () => EM.viewPhoto({ seed: it.photo.seed, kind: it.photo.kind, title: it.title, stamp: it.cap + ' · GPS tagged' }) })
            : html`<div class="ph" style="height:112px">${EM.icon(it.ph, 22)}<span>${it.label}</span><span class="micro" style="font-weight:500">Awaiting</span></div>`}
          <span class="tiny muted">${it.cap}</span></div>`)}
      </div>
    </section>`;
  }

  function PriceCard({ o }) {
    const p = AO.pricing(o);
    const row = (l, v, cls, sub) => html`<div class=${'srow ' + (cls || '')}><span class="col gap-2" style="text-align:left">${l}${sub ? html`<span class="tiny t-warn strong">${sub}</span>` : null}</span><span>${v}</span></div>`;
    return html`<section class="card col gap-12">
      <div class="card-hd"><h2 class="h2">Price</h2><span class="tiny muted">Rate card v12${o.quoteVehicle ? ' · booked as ' + AO.vehShort(o.quoteVehicle) : ''}</span></div>
      <div class="summary">
        ${p.lines.map((l) => row(l[0], fmt.money(l[1])))}
        <div class="divider"></div>
        ${row('Delivery fare', fmt.money(p.fare), 'sub')}
        ${p.extras.map((x) => row('Extra charge', fmt.money(x.amount), '', x.label.replace(/ \(.*\)/, '') + ' ' + fmt.money(x.amount, { sign: true }) + (x.by ? ' · approved by ' + x.by + ' ' + x.approved : '')))}
        ${row('Platform fee', fmt.money(p.fee))}
        ${row('GST 9% on platform fee', fmt.money(p.gst))}
        ${p.adj.filter((a) => a.customerDelta).map((a) => row(a.typeLabel + ' · ' + a.id, fmt.money(a.customerDelta), '', a.reason + (a.approvedBy ? ' · approved by ' + a.approvedBy : '')))}
        ${o.status === 'Cancelled' && row('Cancelled · ' + (o.cancelReason || ''), fmt.money(EM.round2(o.total - p.baseTotal)), '', o.cancelFee ? 'Cancellation fee kept' : 'No fee')}
        <div class="stotal"><span>${o.status === 'Cancelled' ? 'Customer pays' : 'Total'}</span><span>${fmt.money(o.total)}</span></div>
      </div>
      ${p.pending.length > 0 && html`<${EM.Note} tone="warn" title=${p.pending.length + ' adjustment awaiting approval'}>${p.pending.map((a) => a.id + ' · ' + fmt.money(a.customerDelta || a.riderDelta || a.platformDelta) + ' · ' + a.approver).join(' · ')}</${EM.Note}>`}
      <dl class="ao-kv2" style="grid-template-columns:1fr auto;font-size:13px">
        <dt>Commission 16% on ${fmt.money(p.grossFare)}</dt><dd class="tnum">${fmt.money(p.commission)}</dd>
        <dt>Rider gross earnings</dt><dd class="tnum">${fmt.money(p.gross)}</dd>
        ${p.incentive > 0 && html`<dt>Platform incentive (fare boost)</dt><dd class="tnum">${fmt.money(p.incentive, { sign: true })}</dd>`}
        ${p.riderAdj !== 0 && html`<dt>Rider adjustments</dt><dd class="tnum">${fmt.money(p.riderAdj, { sign: true })}</dd>`}
        <dt>CPF worker share withheld</dt><dd class="tnum">${fmt.money(p.cpf)}</dd>
        <dt class="strong" style="color:var(--ink)">Rider payout (${AO.payoutBatch(o)})</dt><dd class="tnum strong">${o.riderId ? fmt.money(p.payout) : '—'}</dd>
        <dt>Platform revenue, this order</dt><dd class="tnum">${fmt.money(p.platform)}</dd>
      </dl>
    </section>`;
  }

  function PaymentCard({ o }) {
    const m = o.merchantId && AD.merchant(o.merchantId);
    const fin = o.status === 'Delivered' || o.status === 'Failed';
    const last = (o.events || []).slice(-1)[0];
    const credit = o.payment === 'Business credit';
    return html`<section class="card col gap-10">
      <div class="card-hd"><h2 class="h2">Payment</h2>${o.status === 'Cancelled' ? h(EM.Pill, { tone: 'neutral' }, o.cancelFee ? 'Fee charged' : 'Released') : fin ? h(EM.Pill, { tone: 'ok' }, 'Posted ' + (last ? last[0] : '')) : h(EM.Pill, { tone: 'info' }, credit ? 'Unbilled' : 'Authorised')}</div>
      <b class="small">${credit ? 'Business credit · ' + (m ? m.terms : 'Net 30') : o.payment}</b>
      <span class="small muted">${credit ? `Billed on ${m ? m.name.replace(/ Pte Ltd$/, '') + (/s$/.test(m.name.replace(/ Pte Ltd$/, '')) ? "'" : "'s") : "the merchant's"} ${fmt.month(o.date || EM.TODAY).split(' ')[0]} statement, issued Tue, 1 Dec 2026. Ledger: corporate receivables (unbilled) ${fmt.money(o.total)}.` : o.status === 'Cancelled' ? 'Pre-authorisation released' + (o.cancelFee ? ' except the ' + fmt.money(o.cancelFee) + ' cancellation fee.' : '.') : 'Charged only when a rider accepts. ' + (fin ? 'Captured ' + fmt.money(o.total) + '.' : 'Pre-authorised ' + fmt.money(o.total) + '.')}</span>
      ${(o.adjustments || []).filter((a) => a.status === 'Posted' && a.method).map((a) => html`<span key=${a.id} class="tiny muted">${a.id}: ${a.method}${a.cn ? ' · ' + a.cn : ''} · ${fmt.money(a.customerDelta || 0)}</span>`)}
    </section>`;
  }

  function Parties({ o }) {
    const s = EM.state();
    const m = o.merchantId && AD.merchant(o.merchantId);
    const rd = o.riderId && AD.rider(o.riderId);
    const comms = (s.ops.comms[o.id] || []).filter((c) => c.kind === 'call');
    return html`
      <section class="card col gap-12">
        <div class="card-hd"><h2 class="h2">${m ? 'Merchant' : 'Customer'}</h2>${m ? html`<a class="small strong" href=${'#/merchants/' + m.id}>Open account</a>` : null}</div>
        <div class="row gap-12">${h(EM.Avatar, { name: m ? m.name : o.merchant, size: 40 })}<div class="col gap-2" style="min-width:0"><b class="small">${m ? m.name : o.merchant}</b><span class="tiny muted">${m ? 'UEN ' + m.uen + ' · ' + (m.status === 'Active' ? 'verified business account' : m.status.toLowerCase()) : 'Personal account · verified phone'}</span></div></div>
        <dl class="ao-kv2">
          <dt>Booked by</dt><dd>${o.bookedBy || o.merchant}${m && o.bookedBy === m.contact ? ' · Admin' : ''}</dd>
          ${o.department && html`<dt>Department</dt><dd>${o.department}${o.reference ? ' · ' + o.reference : ''}</dd>`}
          ${m && m.creditLimit ? html`<dt>Credit</dt><dd>${fmt.money(m.creditUsed)} of ${fmt.money(m.creditLimit)} used</dd>` : null}
          ${m && html`<dt>This month</dt><dd>${m.ordersMTD} orders · on-time ${fmt.pct(m.onTime)}</dd>`}
        </dl>
        <div class="row gap-8"><button type="button" class="btn btn-secondary btn-sm" onClick=${() => AO.call({ orderId: o.id, role: m ? 'Merchant' : 'Customer', name: o.bookedBy || o.merchant, phone: m ? m.phone : '+65 9123 0000' })}>${EM.icon('phone', 15)}Call</button><button type="button" class="btn btn-secondary btn-sm" onClick=${() => AO.sms({ orderId: o.id, role: m ? 'Merchant' : 'Customer', name: o.bookedBy || o.merchant })}>${EM.icon('message-square-text', 15)}SMS</button></div>
      </section>
      <section class="card col gap-12">
        <div class="card-hd"><h2 class="h2">Rider</h2>${rd ? html`<a class="small strong" href=${'#/riders/' + rd.id}>Open profile</a>` : null}</div>
        ${rd ? html`
          <div class="row gap-12">${h(EM.Avatar, { name: rd.name, size: 40, tone: 'red' })}<div class="col gap-2"><b class="small">${rd.name}</b><span class="tiny muted">${AO.vehLong(rd.vehicle)} · ${rd.plate}</span></div></div>
          <div class="row wrap gap-6">${h(EM.Pill, { tone: 'ok' }, 'Verified ID')}<span class="tag">Rating ${rd.rating}</span><span class="tag">${fmt.num(rd.trips)} trips</span><span class="tag">Quality ${rd.quality}</span>${rd.status === 'Suspended' ? h(EM.Pill, { tone: 'danger' }, 'Suspended') : null}</div>
          <span class="tiny muted">Calls are connected through EasyMove. ${comms.length ? fmt.plural(comms.length, 'masked call') + ' on this order' + (comms.every((c) => (c.secs || 0) < 60) ? ', all under 1 min.' : '.') : 'No calls on this order yet.'}</span>
          <div class="row gap-8 wrap"><button type="button" class="btn btn-secondary btn-sm" onClick=${() => AO.call({ orderId: o.id, role: 'Rider', name: rd.name, phone: rd.phone })}>${EM.icon('phone', 15)}Call rider</button><button type="button" class="btn btn-secondary btn-sm" onClick=${() => AO.sms({ orderId: o.id, role: 'Rider', name: rd.name })}>${EM.icon('message-square-text', 15)}SMS</button>
            ${AO.isActive(o) && html`<button type="button" class="btn btn-ghost btn-sm" onClick=${() => AO.assignModal(o, 'reassign')}>${EM.icon('repeat', 15)}Change</button>`}</div>`
        : html`<div class="col gap-8"><span class="small muted">${o.status === 'Cancelled' ? 'No rider was assigned.' : 'No rider yet.'}</span>${['Matching', 'Scheduled'].includes(o.status) && html`<button type="button" class="btn btn-primary btn-sm" onClick=${() => AO.assignModal(o, 'assign')}>${EM.icon('user-check', 15)}Assign rider</button>`}</div>`}
      </section>`;
  }

  function Notes({ o, id }) {
    const s = EM.useStore();
    const [t, setT] = useState('');
    const notes = (s.ops.notes[o.id] || []);
    const tags = (s.ops.tags || {})[o.id] || [];
    const addTag = async () => {
      const v = await EM.confirm({ title: 'Add a tag', input: { type: 'select', label: 'Tag', options: ['Key account', 'Multi-stop', 'Fragile', 'VIP recipient', 'Watch list', 'Training example'] }, confirmLabel: 'Add tag' });
      if (v === false || tags.includes(v)) return;
      EM.set((st) => { st.ops.tags = st.ops.tags || {}; st.ops.tags[o.id] = (st.ops.tags[o.id] || []).concat([v]); });
      AD.log('Tagged order', o.id, v);
    };
    const rmTag = (v) => { EM.set((st) => { st.ops.tags[o.id] = st.ops.tags[o.id].filter((x) => x !== v); }); AD.log('Removed tag', o.id, v); };
    return html`<section class="card col gap-12" id=${id}>
      <div class="card-hd"><h2 class="h2">Internal notes</h2><span class="tiny muted">${fmt.plural(notes.length, 'note')} · staff only</span></div>
      <div class="ao-chipbar">${tags.map((x) => html`<span key=${x} class="tag" style="gap:2px;padding-right:2px">${x}<button type="button" class="icon-btn" style="width:20px;height:20px" aria-label=${'Remove tag ' + x} onClick=${() => rmTag(x)}>${EM.icon('x', 12)}</button></span>`)}<button type="button" class="btn btn-ghost btn-xs" onClick=${addTag}>${EM.icon('plus', 14)}Tag</button></div>
      ${notes.map((n) => html`<div key=${n.id} class="ao-note"><span class="tiny muted"><b style="color:var(--ink)">${n.by}</b> · ${n.date !== EM.TODAY ? fmt.dateShort(n.date) + ', ' : ''}${n.at}</span><span class="small">${n.text}</span></div>`)}
      <${EM.Field} label="Add a note"><textarea class="textarea" rows="3" placeholder="Visible to staff only" value=${t} onInput=${(e) => setT(e.target.value)}></textarea></${EM.Field}>
      <div class="row between"><span class="tiny muted">${t.length}/500</span><button type="button" class="btn btn-dark btn-sm" disabled=${!t.trim() || t.length > 500} onClick=${() => { AO.addNote(o.id, t.trim()); setT(''); }}>Add note</button></div>
    </section>`;
  }

  function TimelineCard({ o, t, full }) {
    const next = upcoming(o, t);
    const items = (o.events || []).map((e, i, arr) => ({ time: e[0], title: e[1], sub: evSub(o, e), state: evTone(e[1]) === 'done' && i === arr.length - 1 && AO.isActive(o) && !next.some((x) => x.state === 'current') ? 'current' : evTone(e[1]) }));
    return html`<section class="card col gap-14">
      <div class="card-hd"><h2 class="h2">Timeline</h2><span class="tiny muted">Every change records who, why, when and price impact</span></div>
      ${h(EM.Timeline, { items: items.concat(full || next.length < 5 ? next : next.slice(0, 4)) })}
    </section>`;
  }

  function CommsTab({ o }) {
    const s = EM.useStore();
    const list = (s.ops.comms[o.id] || []).slice().reverse();
    return html`<div class="ao-split">
      <section class="card flush ao-main" style="overflow:hidden">
        <div class="card-hd pad"><h2 class="h2">Calls and messages</h2><span class="tiny muted">All through masked numbers · recordings kept 30 days</span></div>
        ${list.length === 0 ? h(EM.Empty, { icon: 'phone', title: 'No calls or messages yet', sub: 'Calls and SMS from ops, riders and merchants on this order show here.' })
          : html`<div class="table-wrap"><table class="table"><thead><tr><th>Time</th><th>Type</th><th>To</th><th>By</th><th>Detail</th></tr></thead><tbody>
            ${list.map((c, i) => html`<tr key=${i}><td class="tnum">${c.at}</td><td>${h(EM.Tag, { tone: c.kind === 'call' ? 'info' : 'ok', icon: c.kind === 'call' ? 'phone' : 'message-square-text' }, c.kind === 'call' ? 'Masked call' : 'SMS')}</td><td><div class="col gap-2"><span class="small">${c.name}</span><span class="tiny muted">${c.role}</span></div></td><td class="small">${c.by}</td><td class="small muted" style="max-width:320px">${c.kind === 'call' ? fmt.mmss(c.secs || 0) + ' · recorded' : c.text}</td></tr>`)}
          </tbody></table></div>`}
      </section>
      <section class="card col gap-8 ao-side">
        <h2 class="h2">Contact</h2>
        ${AO.contacts(o).map((c, i) => html`<div key=${i} class="list-row" style="min-height:0"><div class="col gap-2 grow" style="min-width:0"><b class="small">${c.name}</b><span class="tiny muted">${c.role}${c.sub ? ' · ' + c.sub : ''}</span></div>
          <button type="button" class="btn btn-secondary btn-xs btn-icon" aria-label=${'Call ' + c.name} onClick=${() => AO.call({ orderId: o.id, role: c.role, name: c.name, phone: c.phone })}>${EM.icon('phone', 14)}</button>
          <button type="button" class="btn btn-secondary btn-xs btn-icon" aria-label=${'SMS ' + c.name} onClick=${() => AO.sms({ orderId: o.id, role: c.role, name: c.name })}>${EM.icon('message-square-text', 14)}</button></div>`)}
      </section>
    </div>`;
  }

  function AuditTab({ o }) {
    const s = EM.useStore();
    const list = s.audit.filter((a) => String(a.target).includes(o.id));
    return html`<section class="card flush" style="overflow:hidden">
      <div class="card-hd pad"><h2 class="h2">Audit trail</h2><a class="small strong" href="#/staff">Full audit log</a></div>
      ${list.length === 0 ? h(EM.Empty, { icon: 'history', title: 'No staff actions on this order yet', sub: 'Assignments, adjustments, notes and status changes are recorded here with who and why.' })
        : html`<div class="table-wrap"><table class="table"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Detail</th><th>Ref</th></tr></thead><tbody>
          ${list.map((a) => html`<tr key=${a.id}><td class="tnum nowrap">${a.date !== EM.TODAY ? fmt.dateShort(a.date) + ', ' : ''}${a.at}</td><td class="small">${a.actor}</td><td class="small strong">${a.action}</td><td class="small muted" style="max-width:380px">${a.detail}</td><td class="tiny muted mono">${a.id}</td></tr>`)}
        </tbody></table></div>`}
    </section>`;
  }

  function OrderDetail({ params, query, behind }) {
    const s = EM.useStore();
    const now = EM.useNow(behind ? 60000 : 2000);
    const t = EM.nowMins();
    const [tab, setTab] = useState(query && query.tab ? query.tab : 'overview');
    const o = s.orders.find((x) => x.id === params.id);
    if (!o) {
      return html`<${AD.Shell} active="orders"><section class="card">${h(EM.Empty, { icon: 'search-x', title: 'Order ' + params.id + ' not found', sub: 'Orders older than 90 days are archived. Check the ID or search all orders.', action: html`<a class="btn btn-secondary btn-sm" href=${'#/orders?q=' + encodeURIComponent(params.id)}>Search orders</a>` })}</section></${AD.Shell}>`;
    }
    void now;
    const fin = AO.isFinal(o);
    const p = AO.pricing(o);
    const claim = AO.claimFor(o);
    const audits = s.audit.filter((a) => String(a.target).includes(o.id)).length;
    const comms = (s.ops.comms[o.id] || []).length;
    const pendingAdj = (o.adjustments || []).filter((a) => a.status === 'Pending approval');
    const rd = o.riderId && AD.rider(o.riderId);
    const tags = [];
    (o.extras || []).forEach((x) => tags.push(['warn', 'Extra charge approved · waiting ' + fmt.money(x.amount, { sign: true })]));
    const posted = (o.adjustments || []).filter((a) => a.status === 'Posted');
    if (posted.length) tags.push(['info', 'Adjusted' + (posted.length > 1 ? ' × ' + posted.length : ' · ' + posted[0].typeLabel.toLowerCase()) + ' ' + fmt.money(EM.sum(posted, (a) => a.customerDelta || a.riderDelta || a.platformDelta), { sign: true })]);
    (o.flags || []).forEach((f) => tags.push([/stationary|Unmatched|dropped|past SLA|fraud|complaint/i.test(f) ? 'danger' : 'warn', f]));
    if (o.boost) tags.push(['ok', 'Incentive ' + fmt.money(o.boost, { sign: true })]);
    const moreItems = [
      { header: 'Contact (masked)' },
    ].concat(AO.contactMenu(o), ['-',
      { label: 'Add internal note', icon: 'notebook-pen', onClick: () => { setTab('overview'); setTimeout(() => { const el = document.getElementById('ao-notes'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); const ta = el.querySelector('textarea'); if (ta) ta.focus({ preventScroll: true }); } }, 60); } },
      { label: 'Change status', icon: 'list-checks', onClick: () => AO.statusModal(o) },
      !fin && o.status !== 'Scheduled' ? { label: 'Change vehicle size', icon: 'truck', onClick: () => AO.vehicleModal(o) } : null,
      o.status === 'Matching' ? { label: 'Boost rider fare +S$5.00', icon: 'circle-dollar-sign', onClick: () => AO.boost(o.id, 5) } : null,
      claim ? { label: 'Open claim ' + claim.id, icon: 'scale', href: '/support/claims/' + claim.id } : { label: 'Open a claim', icon: 'scale', onClick: () => EM.go('/support?order=' + o.id) },
      { label: 'Show in control tower', icon: 'map', href: '/control-tower?order=' + o.id },
      { label: 'Copy tracking link', icon: 'link', onClick: () => { const url = 'https://track.easymove.com/' + o.id; try { navigator.clipboard.writeText(url); } catch (e) { /* ignore */ } EM.toast('Tracking link copied', { sub: url }); } },
      { label: 'Download receipt', icon: 'file-down', onClick: () => EM.toast('Downloading receipt-' + o.id + '.pdf', { tone: 'info' }) },
    ]);
    const header = html`<${EM.PageHeader} eyebrow=${h(EM.Crumbs, { items: [['Orders', '/orders'], [o.id]] })} title=${o.id}
      sub=${`${o.merchant} · booked ${fmt.date(o.date || EM.TODAY)}, ${o.created} by ${o.bookedBy || o.merchant}${o.department ? ' · ' + o.department : ''}${o.reference ? ' · ' + o.reference : ''}${o.service === 'Scheduled' ? ' · pickup ' + o.pickupAt : ''}`}
      actions=${html`<div class="col gap-6" style="align-items:flex-end">
        <div class="row wrap gap-10" style="justify-content:flex-end">
          ${['Matching', 'Scheduled'].includes(o.status) && !o.riderId
            ? html`<button type="button" class="btn btn-primary" onClick=${() => AO.assignModal(o, 'assign')}>${EM.icon('user-check', 18)}Assign rider</button>`
            : html`<button type="button" class="btn btn-secondary" disabled=${fin || !o.riderId} onClick=${() => AO.assignModal(o, 'reassign')}>Change rider</button>`}
          <a class="btn btn-secondary" href=${'#/orders/' + o.id + '/adjust'}>Adjust price</a>
          <a class="btn btn-secondary" href=${'#/orders/' + o.id + '/adjust?type=refund'}>Refund</a>
          <button type="button" class="btn btn-secondary" disabled=${fin} onClick=${() => AO.cancelModal(o)}>Cancel order</button>
          ${h(EM.Menu, { label: 'More', btnClass: 'btn btn-secondary', items: moreItems, width: 290 })}
        </div>
        ${fin && html`<span class="tiny muted">Change rider and Cancel are not available after ${o.status === 'Delivered' ? 'completion' : o.status.toLowerCase() === 'cancelled' ? 'cancellation' : 'a failed delivery'}.</span>`}
      </div>`}>
      ${h(AO.StatusPill, { o, sub: AO.statusSub(o) })}
      ${tags.map(([tone, txt], i) => html`<span key=${i} class=${'pill ' + tone}>${txt}</span>`)}
      ${claim && html`<a class="pill warn" href=${'#/support/claims/' + claim.id}>Claim ${claim.id} · ${claim.status}</a>`}
    </${EM.PageHeader}>`;

    const tabs = [{ id: 'overview', label: 'Overview' }, { id: 'timeline', label: 'Timeline', count: o.events.length }, { id: 'payments', label: 'Payments' }, { id: 'comms', label: 'Communications', count: comms }, { id: 'audit', label: 'Audit', count: audits }];
    const doneStops = AO.stopsDone(o);
    const routeStops = [{ kind: 'pickup', name: o.pickup.name, address: o.pickup.address + (o.notes && /bay/i.test(o.notes) ? ' · loading bay B' : ''), done: ['In transit', 'Delivered'].includes(o.status), right: ['In transit', 'Delivered', 'Failed'].includes(o.status) ? h(EM.Pill, { tone: 'ok' }, 'Picked up') : o.status === 'At pickup' ? h(EM.Pill, { tone: o.delayed ? 'warn' : 'info' }, o.delayed ? (o.flags[0] || 'Waiting') : 'Rider here') : null }]
      .concat(o.stops.map((st, i) => ({ name: (o.stops.length > 1 ? i + 1 + ' · ' : '') + st.name, address: st.address + ' · ' + st.recipient + (st.pod && /OTP/.test(st.pod) ? ' · OTP handover' : ''), done: i < doneStops, right: i < doneStops ? h(EM.Pill, { tone: 'ok' }, 'Delivered' + (st.doneAt ? ' ' + st.doneAt : '')) : o.status === 'Failed' && i === doneStops ? h(EM.Pill, { tone: 'danger' }, 'Failed') : o.status === 'In transit' && i === doneStops ? h(EM.Pill, { tone: 'info', live: true }, 'Next · ETA ' + (AO.stopEta(o, i, t) || '—')) : null })));

    const overview = html`<div class="ao-split">
      <div class="ao-main">
        <section class="card col gap-14">
          <div class="card-hd"><h2 class="h2">Route and GPS trail</h2><span class="tiny muted">${fmt.km(o.km)} quoted${o.status === 'Delivered' ? ' · ' + fmt.km(o.km * 1.03) + ' driven' : ''} · no GPS gaps over 10 s</span></div>
          ${h(OrderMap, { o, t })}
          ${o.status === 'In transit' && html`<div class="g-auto-sm">
            <div class="ao-stat"><span class="k">Next stop ETA</span><span class="v">${AO.stopEta(o, doneStops, t) || o.eta || '—'}</span><span class=${'s ' + (o.delayed || o.stationaryMins ? 't-danger' : 't-ok')}>${o.stationaryMins ? 'At risk · stationary' : o.delayed ? 'Past SLA' : 'On track · ' + Math.max(0, Math.round(fmt.toMins(AO.stopEta(o, doneStops, t) || o.eta || EM.nowHM()) - t)) + ' min away'}</span></div>
            <div class="ao-stat"><span class="k">Route progress</span><span class="v">${Math.round(AO.liveProgress(o, t) * 100)}%</span><span class="s muted">${fmt.km(o.km * AO.liveProgress(o, t))} of ${fmt.km(o.km)}</span></div>
            <div class="ao-stat"><span class="k">Speed</span><span class="v">${o.stationaryMins ? '0' : 36 + (Math.round(t * 7) % 9)} km/h</span><span class="s muted">${o.stationaryMins ? 'since ' + fmt.hm(AD.NOW - o.stationaryMins) : 'Live GPS'}</span></div>
          </div>`}
          <div class="row-t wrap gap-24">
            <div style="flex:1 1 300px;min-width:0">${h(EM.RouteBlock, { stops: routeStops })}</div>
            <dl class="ao-kv2" style="flex:1 1 240px">
              <dt>Vehicle</dt><dd>${EM.vehicle(o.vehicle).full}</dd>
              <dt>Items</dt><dd>${o.items || 'General goods'}</dd>
              ${o.declared && html`<dt>Declared value</dt><dd>${fmt.money(o.declared)}</dd>`}
              <dt>Add-on</dt><dd>${o.helpers ? o.helpers + ' helper' : 'None'}</dd>
              <dt>Service</dt><dd>${o.service === 'Scheduled' ? 'Scheduled · pickup ' + o.pickupAt : 'Now'} · ${AO.zoneLabel(o.zone)} zone</dd>
              ${o.notes && html`<dt>Notes</dt><dd>“${o.notes}”</dd>`}
            </dl>
          </div>
        </section>
        ${h(TimelineCard, { o, t })}
        ${h(Pod, { o, t })}
      </div>
      <div class="ao-side">
        ${h(PriceCard, { o })}
        ${h(PaymentCard, { o })}
        ${h(Parties, { o })}
        ${h(Notes, { o, id: 'ao-notes' })}
      </div>
    </div>`;

    const payments = html`<div class="ao-split">
      <div class="ao-main">
        <section class="card flush" style="overflow:hidden">
          <div class="card-hd pad"><h2 class="h2">Adjustments and refunds</h2><a class="btn btn-secondary btn-sm" href=${'#/orders/' + o.id + '/adjust'}>${EM.icon('plus', 15)}New adjustment</a></div>
          ${(o.adjustments || []).length === 0 ? h(EM.Empty, { icon: 'receipt', title: 'No adjustments', sub: 'Refunds, credits, extra charges and rider deductions on this order show here as separate ledger lines.' })
            : html`<div class="table-wrap"><table class="table"><thead><tr><th>Ref</th><th>Type</th><th>Reason</th><th>Status</th><th class="num">Customer</th><th class="num">Rider</th><th class="num">Platform</th></tr></thead><tbody>
              ${o.adjustments.map((a) => html`<tr key=${a.id}><td class="mono">${a.id}</td><td class="small">${a.typeLabel}<div class="tiny muted">${a.lines.map((l) => l.label).join(', ')}</div></td><td class="small">${a.reason}<div class="tiny muted">${a.by} · ${a.at}${a.approvedBy ? ' · approved by ' + a.approvedBy : a.approver ? ' · approver ' + a.approver : ''}</div></td><td>${h(EM.Pill, { tone: a.status === 'Posted' ? 'ok' : 'warn' }, a.status)}</td><td class="num">${fmt.money(a.customerDelta, { sign: true })}</td><td class="num">${fmt.money(a.riderDelta, { sign: true })}</td><td class="num">${fmt.money(a.platformDelta, { sign: true })}</td></tr>`)}
            </tbody></table></div>`}
        </section>
        <section class="card col gap-10">
          <h2 class="h2">Rider earnings for this job</h2>
          ${h(EM.Summary, { rows: [['Fare (incl. add-ons)', fmt.money(p.fare)], p.extrasTotal ? ['Extra charges', fmt.money(p.extrasTotal, { sign: true })] : null, ['Gross fare', fmt.money(p.grossFare), 'sub'], ['Commission 16%', fmt.money(-p.commission)], ['Gross earnings', fmt.money(p.gross), 'sub'], p.incentive ? ['Platform incentive', fmt.money(p.incentive, { sign: true })] : null, p.riderAdj ? ['Rider adjustments', fmt.money(p.riderAdj, { sign: true })] : null, ['CPF worker share 13% on net earnings (' + fmt.money(EM.round2(Math.max(0, p.earn) * 0.4)) + ', after the 60% fixed expense deduction)', fmt.money(-p.cpf)]], total: ['Payout for this job', fmt.money(p.payout)], note: 'Paid in ' + AO.payoutBatch(o) + ' · weekly payout every Wednesday' })}
        </section>
      </div>
      <div class="ao-side">${h(PriceCard, { o })}${h(PaymentCard, { o })}</div>
    </div>`;

    return html`<${AD.Shell} active="orders">
      ${header}
      ${pendingAdj.map((a) => html`<div key=${a.id} class="note warn">${EM.icon('hourglass', 18)}<div class="col gap-2 grow"><b>${a.id} · ${a.typeLabel.toLowerCase()} ${fmt.money(Math.abs(a.total))} awaiting approval by ${a.approver}</b><span>Submitted by ${a.by} at ${a.at}. Nothing is posted until it is approved.</span></div><button type="button" class="btn btn-secondary btn-sm" onClick=${() => { AD.log('Reminded approver', o.id, a.id + ' · ' + a.approver); EM.toast('Reminder sent to ' + a.approver, { tone: 'info', sub: 'Admin inbox and email' }); }}>Remind approver</button></div>`)}
      ${o.stationaryMins ? html`<${EM.Note} tone="danger" title=${'Rider stationary ' + o.stationaryMins + ' min on the Ayer Rajah Expressway'}>GPS signal fine, speed 0 km/h since ${fmt.hm(AD.NOW - o.stationaryMins)}. No reply to in-app chat. Call the rider, then the merchant if the ETA slips further.</${EM.Note}>` : null}
      ${o.status === 'Matching' && AO.waitSecs(o) >= 300 ? html`<${EM.Note} tone="danger" title=${'Unmatched for ' + AO.secs(AO.waitSecs(o))}>${AO.disp(o).waves} offer waves to ${AO.disp(o).offered} riders, 0 accepted.${AO.isSecured(o) ? ' Pickup is in a secured zone: only riders with a Jurong Port pass can collect.' : ''} <a href=${'#/dispatch?order=' + o.id}>Open in dispatch queue</a></${EM.Note}>` : null}
      ${h(EM.Tabs, { tabs, value: tab, onChange: setTab })}
      ${tab === 'overview' && overview}
      ${tab === 'timeline' && html`<div class="ao-split"><div class="ao-main">${h(TimelineCard, { o, t, full: true })}</div><div class="ao-side">${h(Notes, { o, id: 'ao-notes2' })}</div></div>`}
      ${tab === 'payments' && payments}
      ${tab === 'comms' && h(CommsTab, { o })}
      ${tab === 'audit' && h(AuditTab, { o })}
    </${AD.Shell}>`;
  }
  AO.OrderDetail = OrderDetail;

  EM.screen('/orders/:id', OrderDetail, { code: 'O02', title: 'Order detail', flow: 'orders', demo: '/orders/EM-482913' });
})();
