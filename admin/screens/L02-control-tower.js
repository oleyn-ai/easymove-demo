/* L02 · Control tower — live map of Singapore with 412 online riders, demand zones, alert pins, selected order route;
   alerts queue (own / acknowledge / resolve / escalate), active orders list, filters (?zone=East, ?order=EM-…), layer toggles. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const AD = window.AD;
  const AO = window.AO;
  const fmt = EM.fmt;

  const COL = { job: '#1D5FD1', idle: '#1E7F4F', off: '#9E9E9E', alert: '#C4181E' };
  const DEMAND = [
    { center: 'Tai Seng', km: 2.7, level: 'high', label: 'East +34%', sub: '9 riders short', zone: 'East' },
    { center: 'Jurong Port', km: 2.1, level: 'high', zone: 'Jurong and Tuas' },
    { center: 'Raffles Place', km: 1.7, level: 'busy', label: 'CBD', sub: 'Busy · no surge', zone: 'Central' },
    { center: 'Tuas', km: 2.4, level: 'busy', zone: 'Jurong and Tuas' },
    { center: 'Ang Mo Kio', km: 2.0, level: 'busy', zone: 'North-East' },
    { center: 'Tampines', km: 1.9, level: 'busy', zone: 'East' },
    { center: 'Woodlands', km: 2.2, level: 'low', label: 'Woodlands', sub: 'Surplus', zone: 'North' },
  ];
  const STATUS_F = [['', 'All active'], ['Matching', 'Matching'], ['needs', 'Needs ops'], ['Assigned', 'En route to pickup'], ['At pickup', 'At pickup'], ['In transit', 'In transit']];
  const alertOrderId = (a) => { const m = String(a.href || '').match(/\/orders\/(EM-\d+)/); return m ? m[1] : null; };
  const evAt = (o, re) => { const e = (o.events || []).find((x) => re.test(x[1])); return e ? fmt.toMins(e[0]) : null; };

  function Stat({ k, v, s, tone }) { return html`<div class="ao-stat"><span class="k">${k}</span><span class="v">${v}</span>${s && html`<span class=${'s t-' + (tone || 'ok')}>${s}</span>`}</div>`; }

  function OrderPanel({ o, t, onZoom }) {
    const rd = o.riderId && AD.rider(o.riderId);
    const created = fmt.toMins(o.created);
    const acc = evAt(o, /accepted|Force-assigned|Auto-dispatched/i); const arr = evAt(o, /Arrived at pickup/); const pick = evAt(o, /Picked up/);
    const done = AO.stopsDone(o); const eta = AO.stopEta(o, done, t) || o.eta;
    let stats;
    if (o.id === 'EM-482913') {
      const away = Math.max(0, Math.round(602 - t));
      stats = [h(Stat, { k: 'Time to match', v: '2 m 00 s', s: 'Within 5 m target' }), h(Stat, { k: 'Time to pickup', v: '17 m', s: 'Arrived 09:31, on time' }), h(Stat, { k: 'Wait at pickup', v: '12 m 00 s', s: '10 m free · +S$2.00 approved 09:42', tone: 'warn' }),
        done ? h(Stat, { k: 'Stop 2 ETA', v: '10:17', s: 'On track' }) : h(Stat, { k: 'Stop 1 ETA', v: '10:02', s: away ? 'On track · ' + away + ' min away' : 'Arriving now' })];
    } else if (o.status === 'Matching') {
      const d = AO.disp(o); const w = AO.waitSecs(o);
      stats = [h(Stat, { k: 'Waiting for a rider', v: AO.secs(w), s: w >= 300 ? 'Over the 5 m target' : 'Within 5 m target', tone: w >= 300 ? 'danger' : 'ok' }), h(Stat, { k: 'Offer waves', v: d.waves, s: d.offered + ' riders · radius ' + d.radius + ' km', tone: 'warn' }), h(Stat, { k: 'Eligible riders nearby', v: AO.candidates(o).filter((c) => c.eligible).length, s: AO.isSecured(o) ? 'Port pass holders only' : 'Within ' + d.radius + ' km', tone: 'warn' })];
    } else {
      stats = [h(Stat, { k: 'Time to match', v: acc != null ? AO.secs((acc - created) * 60 + 20) : '—', s: acc != null && acc - created <= 5 ? 'Within 5 m target' : o.matchedBy === 'ops' ? 'Matched by ops' : '', tone: acc != null && acc - created <= 5 ? 'ok' : 'warn' }),
        h(Stat, { k: 'Time to pickup', v: arr != null && acc != null ? Math.max(1, arr - acc) + ' m' : '—', s: arr != null ? 'Arrived ' + fmt.hm(arr) : o.status === 'Assigned' ? 'Rider on the way' : '', tone: 'ok' }),
        h(Stat, { k: 'Wait at pickup', v: arr != null ? Math.max(0, (pick != null ? pick : Math.round(t)) - arr) + ' m' : '—', s: o.status === 'At pickup' && o.delayed ? 'Over the 20 m limit' : arr != null ? '10 m free' : '', tone: o.status === 'At pickup' && o.delayed ? 'danger' : 'ok' }),
        h(Stat, { k: (o.stops.length > 1 ? 'Stop ' + (done + 1) + ' ' : '') + 'ETA', v: eta || '—', s: o.stationaryMins ? 'At risk · stationary ' + o.stationaryMins + ' min' : o.delayed ? 'Past SLA' : 'On track', tone: o.stationaryMins || o.delayed ? 'danger' : 'ok' })];
    }
    return html`<section class="card col gap-14 anim-in" aria-label="Selected order">
      <div class="row-t between wrap gap-12">
        <div class="col gap-4" style="min-width:0">
          <div class="row wrap gap-10"><b class="sora" style="font-size:20px">${o.id}</b>${h(AO.StatusPill, { o, sub: AO.statusSub(o) })}${(o.flags || []).slice(0, 2).map((f) => html`<span key=${f} class=${'pill ' + (/stationary|Unmatched|past SLA|dropped/i.test(f) ? 'danger' : 'warn')}>${f}</span>`)}</div>
          <span class="small muted">${o.merchant} · ${AO.vehLong(o.vehicle)}${rd ? ' · ' + rd.name + ' · ' + rd.plate : ' · no rider yet'}</span>
        </div>
        <div class="row wrap gap-8">
          <button type="button" class="btn btn-ghost btn-sm" onClick=${onZoom}>${EM.icon('locate-fixed', 16)}Zoom to order</button>
          <a class="btn btn-secondary btn-sm" href=${'#/orders/' + o.id}>Open order</a>
        </div>
      </div>
      <div class="row wrap gap-6 small">
        <span class="row gap-6"><span class="ao-sw ring" style="color:#EB2127"></span>${o.pickup.name.split(' · ')[0]}, ${o.pickup.area}</span>
        ${o.stops.map((st, i) => html`<span key=${i} class="row gap-6">${EM.icon('arrow-right', 14, { color: '#9E9E9E' })}<span class="ao-sw" style=${'background:' + (i < done ? '#212121' : '#EB2127')}></span>${o.stops.length > 1 ? i + 1 + ' · ' : ''}${st.name}</span>`)}
        <span class="muted">· ${fmt.km(o.km)}</span>
      </div>
      <div class="g-auto-sm" style="grid-template-columns:repeat(auto-fit,minmax(min(170px,100%),1fr))">${stats}</div>
      <div class="row wrap gap-8">
        ${o.status === 'Matching' || AO.isDropped(o) ? html`<button type="button" class="btn btn-primary btn-sm" onClick=${() => AO.assignModal(o, 'assign')}>${EM.icon('user-check', 16)}Assign rider</button>` : rd && html`<button type="button" class=${'btn btn-sm ' + (o.stationaryMins ? 'btn-primary' : 'btn-secondary')} onClick=${() => AO.call({ orderId: o.id, role: 'Rider', name: rd.name, phone: rd.phone })}>${EM.icon('phone', 16)}Call rider</button>`}
        ${h(EM.Menu, { label: html`${EM.icon('message-square-text', 16)}Contact`, btnClass: 'btn btn-secondary btn-sm', align: 'left', width: 300, up: true, items: AO.contactMenu(o) })}
        ${rd && AO.isActive(o) && html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => AO.assignModal(o, 'reassign')}>${EM.icon('repeat', 16)}Reassign</button>`}
        ${o.status === 'Matching' && h(EM.Menu, { label: html`${EM.icon('circle-dollar-sign', 16)}Boost`, btnClass: 'btn btn-secondary btn-sm', align: 'left', up: true, items: AO.boostMenu(o) })}
        ${!AO.isFinal(o) && html`<button type="button" class="btn btn-ghost btn-sm t-danger" onClick=${() => AO.cancelModal(o)}>${EM.icon('ban', 16)}Cancel</button>`}
      </div>
    </section>`;
  }

  function RiderPanel({ item, t, onPickOrder }) {
    const s = EM.useStore();
    const real = !item.synthetic;
    const rd = real ? s.riders.find((x) => x.id === item.id) : item;
    const status = real ? rd.status : item.st === 'job' ? 'On a job' : item.st === 'idle' ? 'Online' : 'Offline';
    const job = real && rd.job ? s.orders.find((o) => o.id === rd.job) : null;
    const fits = status === 'Online' && real ? s.orders.filter((o) => o.status === 'Matching' && AO.fit(rd.vehicle, o.vehicle)).slice(0, 3) : [];
    return html`<section class="card col gap-14 anim-in" aria-label="Selected rider">
      <div class="row-t between wrap gap-12">
        <div class="row gap-12">${h(EM.Avatar, { name: rd.name, size: 44, tone: status === 'On a job' ? 'ink' : null })}
          <div class="col gap-2"><div class="row gap-8"><b class="small" style="font-size:15px">${rd.name}</b>${h(EM.Status, { s: status })}</div><span class="small muted">${AO.vehLong(rd.vehicle)} · ${rd.plate}${real ? ' · ' + rd.id : ''} · rating ${rd.rating}</span></div></div>
        ${real ? html`<a class="btn btn-secondary btn-sm" href=${'#/riders/' + rd.id}>Open profile</a>` : null}
      </div>
      <div class="g-auto-sm">
        ${h(Stat, { k: 'Current job', v: job ? job.id : status === 'On a job' ? 'Delivery' : 'None', s: job ? job.status + ' · ' + job.merchant : status === 'On a job' ? 'To ' + item.drop + ' · ETA ' + fmt.hm(AD.NOW + item.etaAdd) : status === 'Online' ? 'Idle · ready for offers' : 'Logged off', tone: job && (job.delayed || job.stationaryMins) ? 'danger' : 'ok' })}
        ${h(Stat, { k: 'Zone', v: real ? AO.zoneLabel(rd.zone) : AO.zoneLabel(item.zone), s: real ? 'Base ' + rd.area : 'Near ' + item.area, tone: 'ok' })}
        ${real && h(Stat, { k: 'Quality', v: rd.quality, s: 'Acceptance ' + Math.round(rd.acceptance) + '%', tone: rd.quality >= 80 ? 'ok' : 'warn' })}
      </div>
      ${fits.length > 0 && html`<div class="col gap-6"><span class="label">Unmatched orders this rider can take</span>${fits.map((o) => html`<div key=${o.id} class="list-row" style="min-height:0;padding:8px 0"><div class="col gap-2 grow"><span class="small"><b>${o.id}</b> · ${AO.vehShort(o.vehicle)} · ${o.pickup.area}</span><span class="tiny muted">Waiting ${AO.secs(AO.waitSecs(o))}</span></div><button type="button" class="btn btn-secondary btn-xs" onClick=${() => AO.offer(o.id, rd.id, 'DSP-01 · No accept after 3 waves', 'Offered from control tower')}>Offer job</button></div>`)}</div>`}
      <div class="row wrap gap-8">
        <button type="button" class="btn btn-secondary btn-sm" onClick=${() => AO.call({ orderId: job ? job.id : null, role: 'Rider', name: rd.name, phone: rd.phone || '+65 9' + String(1000000 + (AO.hash(rd.id) % 8999999)).slice(0, 3) + ' ' + String(1000 + (AO.hash(rd.name) % 8999)) })}>${EM.icon('phone', 16)}Call rider</button>
        <button type="button" class="btn btn-secondary btn-sm" onClick=${() => AO.sms({ orderId: job ? job.id : null, role: 'Rider', name: rd.name })}>${EM.icon('message-square-text', 16)}SMS</button>
        ${job && html`<button type="button" class="btn btn-ghost btn-sm" onClick=${() => onPickOrder(job.id)}>Show ${job.id}</button>`}
      </div>
    </section>`;
  }

  function AlertCard({ a: a0, s, sel, onSelect }) {
    let a = a0;
    const oid = alertOrderId(a); const o = oid && s.orders.find((x) => x.id === oid);
    const mine = a.owner === s.me.name;
    let pill = null, detail = null, primary = null;
    if (a.kind === 'unmatched' && o) {
      const d = AO.disp(o);
      pill = h(EM.Pill, { tone: 'danger' }, o.status === 'Matching' ? 'Unmatched ' + Math.floor(AO.waitSecs(o) / 60) + ' min' : o.status);
      detail = `${AO.vehLong(o.vehicle)} · ${o.merchant}. Pickup at ${o.pickup.area}${AO.isSecured(o) ? ', a secured zone' : ''}.`;
      a = Object.assign({}, a, { sub: `${fmt.plural(d.waves, 'offer wave')} to ${d.offered} riders, 0 accepted.${AO.isSecured(o) ? ' Few nearby riders hold a Jurong Port pass.' : ''}` });
      primary = o.status === 'Matching' ? html`<button type="button" class="btn btn-primary btn-sm" onClick=${() => AO.assignModal(o, 'assign')}>Assign rider</button>` : null;
    } else if (a.kind === 'stationary' && o) {
      const rd = o.riderId && AD.rider(o.riderId);
      pill = h(EM.Pill, { tone: 'warn' }, 'Stationary ' + (o.stationaryMins || 0) + ' min');
      detail = `Rider ${rd ? rd.name : ''} · ${AO.vehLong(o.vehicle)}. Not moving on the Ayer Rajah Expressway near Clementi.`;
      a = Object.assign({}, a, { sub: `GPS signal fine, speed 0 km/h since ${fmt.hm(AD.NOW - (o.stationaryMins || 0))}. No reply to in-app chat. ${o.merchant}.` });
      primary = rd ? html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => AO.call({ orderId: o.id, role: 'Rider', name: rd.name, phone: rd.phone })}>${EM.icon('phone', 15)}Call rider</button>` : null;
    } else if (a.kind === 'demand') {
      pill = h(EM.Pill, { tone: 'warn' }, 'Demand');
      primary = html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => onSelect({ zone: 'East' })}>${EM.icon('map', 15)}Show on map</button>`;
    } else {
      pill = h(EM.Pill, { tone: a.tone === 'danger' ? 'danger' : a.tone === 'warn' ? 'warn' : 'info' }, { docs: 'Compliance', applications: 'Riders', payout: 'Finance' }[a.kind] || 'Alert');
      primary = html`<a class="btn btn-secondary btn-sm" href=${'#' + a.href}>Open</a>`;
    }
    const take = () => { EM.set((st) => { const x = st.alerts.find((y) => y.id === a.id); if (x) x.owner = st.me.name; }); AD.log('Took ownership of alert', a.title); EM.toast('You own this alert', { tone: 'info', sub: a.title }); };
    const ack = () => { EM.set((st) => { const x = st.alerts.find((y) => y.id === a.id); if (x) { x.ack = EM.nowHM(); x.owner = x.owner || st.me.name; } }); AD.log('Acknowledged alert', a.title); EM.toast('Acknowledged', { tone: 'info', sub: 'Alert stays open until resolved' }); };
    const resolve = async () => {
      const note = await EM.confirm({ title: 'Resolve alert', message: a.title, input: { label: 'Resolution note', placeholder: 'What was done?', multiline: true }, confirmLabel: 'Resolve' });
      if (note === false) return;
      EM.set((st) => { st.alerts = st.alerts.filter((x) => x.id !== a.id); });
      if (oid) AO.addEvent(oid, 'Alert resolved by ops', AO.me() + ' · ' + note);
      AD.log('Resolved alert', oid || a.title, note);
      EM.toast('Alert resolved', { sub: a.title });
    };
    const escalate = async () => {
      const to = await EM.confirm({ title: 'Escalate alert', message: a.title, input: { type: 'select', label: 'Escalate to', options: ['Hafiz Rahman · Dispatcher', 'Aisha Kamal · Rider ops', 'Vikram Nair · Support lead', 'Sarah Chua · Super admin'] }, confirmLabel: 'Escalate' });
      if (to === false) return;
      const name = to.split(' · ')[0];
      EM.set((st) => { const x = st.alerts.find((y) => y.id === a.id); if (x) { x.escalated = name; x.owner = name; } });
      if (oid) AO.addEvent(oid, 'Alert escalated to ' + name, AO.me());
      AD.log('Escalated alert', oid || a.title, 'To ' + to);
      EM.toast('Escalated to ' + name, { tone: 'info', sub: 'They are notified in the admin inbox' });
    };
    return html`<article class=${'ao-alert' + (sel ? ' sel' : '')}>
      <div class="row-t between gap-8"><b class=${oid ? 'ref' : 'small'} style=${oid ? 'font-size:15px' : 'font-size:14px'}>${oid || a.title}</b>${pill}</div>
      ${oid && o ? html`<button type="button" class="link-btn small" style="color:var(--ink);font-weight:500" onClick=${() => onSelect({ order: oid })}>${detail || a.title}</button>` : null}
      <span class="tiny muted">${a.sub}</span>
      <span class="tiny muted">Owner: <b style="color:var(--ink)">${a.owner ? (a.owner === s.me.name ? 'You' : a.owner) : 'Unowned'}</b> · ${a.owner ? 'since' : 'raised'} ${a.ack || a.time}${a.escalated ? ' · escalated' : ''}</span>
      <div class="acts">${primary}
        ${!mine && html`<button type="button" class="btn btn-secondary btn-sm" onClick=${take}>Take ownership</button>`}
        ${mine && !a.ack && html`<button type="button" class="btn btn-secondary btn-sm" onClick=${ack}>Acknowledge</button>`}
        <button type="button" class="btn btn-secondary btn-sm" onClick=${resolve}>Resolve</button>
        <button type="button" class="btn btn-ghost btn-sm" onClick=${escalate}>Escalate</button></div>
    </article>`;
  }

  function ControlTower({ query }) {
    const s = EM.useStore();
    const [paused, setPaused] = useState(false);
    const [frozen, setFrozen] = useState(null);
    EM.useNow(paused ? null : 3000);
    const t = paused && frozen != null ? frozen : EM.nowMins();
    const [zone, setZone] = useState(query.zone && AO.ZONE_OPTS.some((z) => z[0] === query.zone) ? query.zone : '');
    const [group, setGroup] = useState('');
    const [service, setService] = useState('');
    const [merchant, setMerchant] = useState('');
    const [status, setStatus] = useState('');
    const [q, setQ] = useState('');
    const [delayedOnly, setDelayedOnly] = useState(false);
    const [layers, setLayers] = useState({ riders: true, demand: true, alerts: true, routes: true });
    const [sel, setSel] = useState(query.order ? { kind: 'order', id: query.order } : { kind: 'order', id: 'EM-482913' });
    const [side, setSide] = useState('alerts');
    const [aFilter, setAFilter] = useState('all');
    const [fit, setFit] = useState(null);
    const [more, setMore] = useState(20);
    useEffect(() => { if (query.zone) { setZone(query.zone); setFit(null); } }, [query.zone]);
    useEffect(() => { if (query.order) { setSel({ kind: 'order', id: query.order }); const o = AO.order(query.order); if (o) setFit(AO.routePts(o)); } }, [query.order]);

    const togglePause = () => { if (paused) { setPaused(false); setFrozen(null); EM.toast('Live updates resumed', { tone: 'info' }); } else { setFrozen(EM.nowMins()); setPaused(true); EM.toast('Updates paused', { tone: 'info', sub: 'Positions and timers freeze until you resume' }); } };
    const toggleLayer = (k) => setLayers(Object.assign({}, layers, { [k]: !layers[k] }));
    const reset = () => { setZone(''); setGroup(''); setService(''); setMerchant(''); setStatus(''); setQ(''); setDelayedOnly(false); setFit(null); };
    const vehOk = (v) => !group || EM.vehicle(v).group === group;

    /* orders */
    const ql = q.trim().toLowerCase();
    const active = s.orders.filter((o) => AO.isActive(o) || AO.isDropped(o));
    const shown = active.filter((o) => AO.inZone(o.pickup.area, zone) && vehOk(o.vehicle) && (!service || (service === 'now' ? o.service !== 'Scheduled' : o.service === 'Scheduled')) && (!merchant || (merchant === 'personal' ? o.account === 'Personal' : o.merchantId === merchant))
      && (!status || (status === 'needs' ? AO.needsOps(o) : o.status === status)) && (!delayedOnly || o.delayed || o.stationaryMins || AO.needsOps(o))
      && (!ql || [o.id, o.merchant, o.pickup.area, o.stops.map((x) => x.area).join(' '), o.riderId ? AD.riderName(o.riderId) : '', o.riderId ? (AD.rider(o.riderId) || {}).plate : ''].join(' ').toLowerCase().includes(ql)));
    const rank = (o) => (o.status === 'Matching' ? 0 : o.stationaryMins ? 1 : o.delayed ? 2 : AO.isDropped(o) ? 3 : 4);
    const listed = shown.slice().sort((a, b) => rank(a) - rank(b) || (a.eta || '99').localeCompare(b.eta || '99'));
    const selOrder = sel.kind === 'order' ? s.orders.find((o) => o.id === sel.id) : null;

    /* fleet dots */
    const fleet = AO.fleet();
    const pins = [];
    let nJob = 0, nIdle = 0;
    if (layers.riders) {
      fleet.forEach((f) => {
        if (zone && !(f.zone === zone || AO.inZone(f.area, zone))) return; if (!vehOk(f.vehicle)) return;
        if (f.st === 'job') nJob++; else if (f.st === 'idle') nIdle++;
        pins.push({ id: f.id, at: AO.posAt(f, t), type: 'dot', r: f.st === 'off' ? 2.8 : 3.9, color: COL[f.st], selected: sel.kind === 'fleet' && sel.id === f.id, aria: f.name + ', ' + (f.st === 'job' ? 'on a job' : f.st === 'idle' ? 'idle' : 'offline'), onClick: () => setSel({ kind: 'fleet', id: f.id }) });
      });
      s.riders.forEach((r) => {
        if (r.status === 'Suspended' || (selOrder && selOrder.riderId === r.id && layers.routes)) return;
        if (zone && !AO.inZone(r.area, zone)) return; if (!vehOk(r.vehicle)) return;
        const job = r.job && s.orders.find((o) => o.id === r.job && AO.isActive(o));
        const st = r.status === 'On a job' ? 'job' : r.status === 'Online' ? 'idle' : 'off';
        if (st === 'job') nJob++; else if (st === 'idle') nIdle++;
        const at = job && (job.status === 'In transit' || job.status === 'At pickup') ? AO.riderPos(job, t) : st === 'off' ? AO.landLoc(r) : AO.posAt({ m: AO.realMotion(r) }, t, AO.liveLoc(r));
        pins.push({ id: r.id, at, type: 'dot', r: st === 'off' ? 2.8 : 4.3, color: job && job.stationaryMins ? COL.alert : COL[st], selected: sel.kind === 'rider' && sel.id === r.id, aria: r.name + ', ' + r.status, onClick: () => setSel(job ? { kind: 'order', id: job.id } : { kind: 'rider', id: r.id }) });
      });
    }
    const routes = [];
    if (layers.routes) {
      shown.filter((o) => o.status === 'In transit' && (!selOrder || o.id !== selOrder.id)).forEach((o) => routes.push({ pts: AO.routePts(o), color: o.delayed ? '#C4181E' : '#1D5FD1', width: 2, opacity: 0.22 }));
    }
    if (selOrder && layers.routes) {
      const pts = AO.routePts(selOrder);
      routes.push({ pts, progress: selOrder.status === 'In transit' ? AO.liveProgress(selOrder, t) : null, dashed: ['Matching', 'Scheduled'].includes(selOrder.status) });
      pins.push({ id: 'sel-pk', at: pts[0], type: 'pickup', aria: 'Pickup ' + selOrder.pickup.area, onClick: () => setFit(pts) });
      selOrder.stops.forEach((st, i) => pins.push({ id: 'sel-d' + i, at: selOrder.id === 'EM-482913' ? (i === 0 ? pts[EM.geo.GOLDEN_STOP1] : pts[pts.length - 1]) : EM.geo.pt(st.area), type: 'drop', n: selOrder.stops.length > 1 ? i + 1 : '', done: i < AO.stopsDone(selOrder) }));
      const rd = selOrder.riderId && AD.rider(selOrder.riderId);
      if (rd && AO.isActive(selOrder)) pins.push({ id: 'sel-rider', at: AO.riderPos(selOrder, t), type: 'rider', label: rd.name, sub: selOrder.stationaryMins ? 'Stationary ' + selOrder.stationaryMins + ' min' : selOrder.status, dark: true, pulse: !selOrder.stationaryMins, onClick: () => setSel({ kind: 'rider', id: rd.id }) });
    }
    if (layers.alerts) {
      shown.filter((o) => o.status === 'Matching').forEach((o) => {
        const al = s.alerts.find((a) => alertOrderId(a) === o.id);
        pins.push(al ? { id: 'al-' + o.id, at: EM.geo.pt(o.pickup.area), type: 'alert', label: o.id, sub: o.pickup.area + (AO.isSecured(o) ? ' · secured' : ''), onClick: () => setSel({ kind: 'order', id: o.id }), aria: o.id + ' unmatched' }
          : { id: 'um-' + o.id, at: EM.geo.pt(o.pickup.area), type: 'dot', r: 7, color: COL.alert, onClick: () => setSel({ kind: 'order', id: o.id }), aria: o.id + ' matching' });
      });
      shown.filter((o) => o.stationaryMins).forEach((o) => { const rd = AD.rider(o.riderId); if (rd) pins.push({ id: 'st-' + o.id, at: rd.loc, type: 'alert', label: o.id, sub: 'Stationary · AYE', onClick: () => setSel({ kind: 'order', id: o.id }), aria: o.id + ' rider stationary' }); });
    }
    const zones = layers.demand ? DEMAND.filter((d) => !zone || d.zone === zone || AO.inZone(d.center, zone)).map((d) => Object.assign({}, d, { onClick: () => { setZone(d.zone); setFit(null); } })) : [];
    const mapFit = fit || (zone ? AO.zoneFit(zone) : [[1.462, 103.628], [1.262, 103.995]]);

    /* side: alerts */
    const alerts = s.alerts.filter((a) => aFilter === 'all' || (aFilter === 'mine' ? a.owner === s.me.name : !a.owner));
    const oldest = s.alerts.reduce((m, a) => Math.min(m, fmt.toMins(a.time)), 9999);
    const exceptions = active.filter((o) => (o.delayed || AO.isDropped(o) || (o.status === 'Matching' && !s.alerts.some((a) => alertOrderId(a) === o.id))) && !o.stationaryMins && AO.inZone(o.pickup.area, zone))
      .sort((a, b) => rank(a) - rank(b));
    const selectFrom = (x) => { if (x.zone) { setZone(x.zone); setLayers(Object.assign({}, layers, { demand: true })); setFit(null); return; } if (x.order) { setSel({ kind: 'order', id: x.order }); const o = AO.order(x.order); if (o) setFit(AO.routePts(o)); } };
    const selFleet = sel.kind === 'fleet' ? fleet.find((f) => f.id === sel.id) : null;
    const selRider = sel.kind === 'rider' ? s.riders.find((r) => r.id === sel.id) : null;
    const merchOpts = s.merchants.filter((m) => active.some((o) => o.merchantId === m.id));
    const k = s.kpis;

    return html`<${AD.Shell} active="control-tower">
      <${EM.PageHeader} eyebrow="Live ops" title="Control tower"
        sub=${`${fmt.hm(t)} · ${fmt.num(k.activeNow)} active orders · ${fmt.num(k.ridersOnline)} riders online (${k.ridersOnJob} on a job · ${k.ridersIdle} idle) · ${fmt.plural(s.alerts.length, 'open alert')}`}
        actions=${html`<button type="button" class="btn btn-secondary" onClick=${togglePause}>${EM.icon(paused ? 'play' : 'pause', 18)}${paused ? 'Resume updates' : 'Pause updates'}</button>
          <a class="btn btn-secondary" href="#/dispatch">Dispatch queue <span class="badge">${s.orders.filter((o) => o.status === 'Matching').length}</span></a>`}>
        ${paused ? h(EM.Pill, { tone: 'neutral' }, 'Paused') : h(EM.Pill, { tone: 'ok', live: true }, 'Live')}
      </${EM.PageHeader}>

      <section class="card ao-filters" aria-label="Map filters">
        <${EM.Field} label="Zone"><select class="select sm" value=${zone} onChange=${(e) => { setZone(e.target.value); setFit(null); }}><option value="">All zones</option>${AO.ZONE_OPTS.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Vehicle"><select class="select sm" value=${group} onChange=${(e) => setGroup(e.target.value)}><option value="">All vehicles</option>${AO.GROUPS.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Service"><select class="select sm" value=${service} onChange=${(e) => setService(e.target.value)}><option value="">Immediate and scheduled</option><option value="now">Immediate only</option><option value="sched">Scheduled only</option></select></${EM.Field}>
        <${EM.Field} label="Merchant"><select class="select sm" value=${merchant} onChange=${(e) => setMerchant(e.target.value)}><option value="">All merchants</option><option value="personal">Personal accounts</option>${merchOpts.map((m) => html`<option value=${m.id}>${m.name}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Status"><select class="select sm" value=${status} onChange=${(e) => setStatus(e.target.value)}>${STATUS_F.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Find" class="wide">${h(EM.Search, { value: q, onInput: setQ, placeholder: 'Order, rider, plate or area', sm: true })}</${EM.Field}>
        <button type="button" class="btn btn-link btn-sm" style="height:36px" onClick=${reset}>Reset</button>
      </section>

      <div class="ao-split">
        <div class="ao-main">
          <section class="card col gap-12">
            <div class="card-hd">
              <div class="row gap-10 wrap"><h2 class="h2">Live map</h2><span class="tiny muted">${paused ? 'Paused at ' + fmt.hm(t) : 'Positions update every 3 s'}</span></div>
              <div class="ao-chipbar" role="group" aria-label="Map layers">
                ${[['riders', 'Riders', 'truck'], ['demand', 'Demand', 'flame'], ['alerts', 'Alerts', 'circle-alert'], ['routes', 'Routes', 'route']].map(([key, l, ic]) => h(EM.Chip, { key, sm: true, on: layers[key], icon: ic, onClick: () => toggleLayer(key) }, l))}
              </div>
            </div>
            <div class="row wrap gap-8 small">
              <span class="row gap-6"><b class="sora tnum">${fmt.num(k.ridersOnline)}</b> riders online</span><span class="muted">·</span>
              <span class="row gap-6"><span class="ao-sw" style=${'background:' + COL.job}></span><b class="tnum">${k.ridersOnJob}</b> on a job</span><span class="muted">·</span>
              <span class="row gap-6"><span class="ao-sw" style=${'background:' + COL.idle}></span><b class="tnum">${k.ridersIdle}</b> idle</span>
              ${zone || group ? html`<span class="tiny muted">· showing ${nJob} on a job and ${nIdle} idle in ${zone ? AO.zoneLabel(zone) : 'all zones'}${group ? ', ' + AO.GROUPS.find((g) => g[0] === group)[1].toLowerCase() : ''}</span>` : null}
            </div>
            <div class="ao-mapwrap rel">
              ${h(EM.Map, { height: 520, fit: mapFit, pad: fit || zone ? 40 : 6, interactive: true, routes, pins, zones, ariaLabel: 'Live map of riders and orders in Singapore' })}
              ${fit && html`<button type="button" class="btn btn-white btn-sm" style="position:absolute;left:12px;top:12px;box-shadow:var(--sh-marker)" onClick=${() => setFit(null)}>${EM.icon('maximize-2', 15)}${zone ? 'Back to ' + AO.zoneLabel(zone) : 'Whole island'}</button>`}
            </div>
            <div class="ao-legend">
              <span><span class="ao-sw" style=${'background:' + COL.job}></span>Rider on a job · ${k.ridersOnJob}</span>
              <span><span class="ao-sw" style=${'background:' + COL.idle}></span>Rider idle · ${k.ridersIdle}</span>
              <span><span class="ao-sw" style=${'background:' + COL.off}></span>Rider offline</span>
              <span><span class="ao-sw" style=${'background:' + COL.alert}></span>Unmatched order · ${s.orders.filter((o) => o.status === 'Matching').length}</span>
              <span><span class="ao-sw ring" style="color:#C4181E"></span>Alert</span>
              <span><span class="ao-sw" style="background:rgba(235,33,39,.25);border:1.5px dashed #EB2127"></span>Demand zone</span>
              <span><span class="ao-sw line" style="background:#EB2127"></span>Selected route</span>
            </div>
          </section>
          ${selOrder ? h(OrderPanel, { key: selOrder.id, o: selOrder, t, onZoom: () => setFit(AO.routePts(selOrder)) })
            : selRider ? h(RiderPanel, { key: selRider.id, item: selRider, t, onPickOrder: (id) => selectFrom({ order: id }) })
            : selFleet ? h(RiderPanel, { key: selFleet.id, item: selFleet, t, onPickOrder: () => {} })
            : html`<section class="card">${h(EM.Empty, { icon: 'mouse-pointer-click', title: 'Select a rider or order', sub: 'Click a dot on the map, an alert or an order in the list.' })}</section>`}
        </div>

        <aside class="ao-side" aria-label="Alerts queue and active orders">
          <section class="card col gap-12">
            ${h(EM.Tabs, { kind: 'seg', block: true, value: side, onChange: setSide, tabs: [{ id: 'alerts', label: 'Alerts queue', count: s.alerts.length }, { id: 'orders', label: 'Active orders', count: shown.length }] })}
            ${side === 'alerts' ? html`
              <div class="row between"><h2 class="h2">Alerts queue</h2><span class="tiny muted">${s.alerts.length} open${s.alerts.length ? ' · oldest ' + Math.max(0, Math.round(t - oldest)) + ' min' : ''}</span></div>
              <div class="ao-chipbar" role="group" aria-label="Filter alerts">
                ${h(EM.Chip, { sm: true, on: aFilter === 'all', onClick: () => setAFilter('all') }, 'All ' + s.alerts.length)}
                ${h(EM.Chip, { sm: true, on: aFilter === 'unowned', onClick: () => setAFilter('unowned') }, 'Unowned ' + s.alerts.filter((a) => !a.owner).length)}
                ${h(EM.Chip, { sm: true, on: aFilter === 'mine', onClick: () => setAFilter('mine') }, 'Mine ' + s.alerts.filter((a) => a.owner === s.me.name).length)}
              </div>
              <div class="col gap-10 ao-scroll">
                ${alerts.length === 0 && h(EM.Empty, { icon: 'check-check', title: aFilter === 'all' ? 'No open alerts' : 'Nothing here', sub: aFilter === 'all' ? 'Everything is running to plan.' : 'Try another filter.' })}
                ${alerts.map((a) => h(AlertCard, { key: a.id, a, s, sel: selOrder && alertOrderId(a) === selOrder.id, onSelect: selectFrom }))}
              </div>
              ${exceptions.length > 0 && html`<div class="col gap-4"><div class="row between"><span class="label">Order exceptions</span><span class="tiny muted">${exceptions.length} watching</span></div>
                <div class="ao-mini ao-scroll" style="max-height:300px">${exceptions.slice(0, 12).map((o) => { const [txt, tone] = AO.slaText(o); return html`<button type="button" key=${o.id} class=${selOrder && selOrder.id === o.id ? 'on' : ''} onClick=${() => selectFrom({ order: o.id })}>
                  <span class="col gap-2 grow" style="min-width:0"><b class="ref small">${o.id}</b><span class="tiny muted ellipsis">${AO.vehShort(o.vehicle)} · ${o.pickup.area} · ${o.riderId ? AD.riderName(o.riderId) : 'no rider yet'}</span></span>
                  <span class=${'pill ' + (tone === 'neutral' ? 'neutral' : tone === 'ok' ? 'ok' : tone)} style="max-width:160px;overflow:hidden;text-overflow:ellipsis">${txt}</span></button>`; })}</div></div>`}`
            : html`
              <div class="row between wrap gap-8"><h2 class="h2">Active orders</h2>${h(EM.Chip, { sm: true, on: delayedOnly, icon: 'triangle-alert', onClick: () => setDelayedOnly(!delayedOnly) }, 'At risk only')}</div>
              <span class="tiny muted">${shown.length} of ${fmt.num(k.activeNow)} active shown${zone ? ' · ' + AO.zoneLabel(zone) : ''} · select one to see it on the map</span>
              <div class="ao-mini ao-scroll">
                ${listed.length === 0 && h(EM.Empty, { icon: 'search-x', title: 'No active orders match', sub: 'Change the filters above.' })}
                ${listed.slice(0, more).map((o) => { const [txt, tone] = AO.slaText(o); return html`<button type="button" key=${o.id} class=${selOrder && selOrder.id === o.id ? 'on' : ''} onClick=${() => selectFrom({ order: o.id })}>
                  <span class="col gap-2 grow" style="min-width:0"><span class="row gap-6"><b class="ref small">${o.id}</b>${h(AO.StatusPill, { o })}</span><span class="tiny muted ellipsis">${o.merchant} · ${AO.vehShort(o.vehicle)} · ${AO.routeText(o)}</span></span>
                  <span class=${'tiny strong t-' + (tone === 'neutral' ? 'ink' : tone)} style="max-width:110px;text-align:right">${txt}</span></button>`; })}
              </div>
              ${listed.length > more && html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => setMore(more + 20)}>Show ${Math.min(20, listed.length - more)} more</button>`}`}
          </section>
        </aside>
      </div>
    </${AD.Shell}>`;
  }

  EM.screen('/control-tower', ControlTower, { code: 'L02', title: 'Control tower', flow: 'live' });
})();
