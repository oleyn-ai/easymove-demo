/* B06 · Finding a rider — radar over the pickup, offered-to-N-riders progress, free cancel,
   auto-advances after ~5 s (MX.advance assigns a rider) and opens live tracking. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, useState, useMemo, useEffect, useRef } = EM;
  const MX = window.MX;
  const fmt = EM.fmt;
  const DURATION = 5200;

  function Finding({ params }) {
    const MB = window.MB;
    const s = EM.useStore();
    const o = s.orders.find((x) => x.id === params.id);
    const [ms, setMs] = useState(0);
    const [paused, setPaused] = useState(false);
    const searching = o && (o.stage === 'matching' || o.golden && o.stage === 'accepted');
    const done = ms >= DURATION;
    EM.useInterval(() => {
      const n = ms + 100;
      setMs(n);
      if (n >= DURATION && o) {
        if (o.stage === 'matching') MX.advance(o.id);
        EM.go('/app/orders/' + o.id + '/track', { replace: true });
      }
    }, searching && !paused && !done ? 100 : null);
    /* a rider assigned from elsewhere (demo control) while this screen is open: show it, then open tracking */
    const first = useRef(o ? o.stage : null);
    useEffect(() => {
      if (!o || first.current !== 'matching' || o.stage !== 'accepted') return;
      const t = setTimeout(() => EM.go('/app/orders/' + o.id + '/track', { replace: true }), 1400);
      return () => clearTimeout(t);
    }, [o && o.stage]);
    const dots = useMemo(() => { const r = EM.rng(params.id.length * 31 + 7); return Array.from({ length: 6 }, () => EM.geo.near(o ? o.pickup.area : 'Tai Seng', 1.5, r)); }, [params.id]);
    if (o) MB.lastId = o.id;
    if (!o) return html`<${EM.Screen} title="Finding a rider" back="/app/home">${EM.h(EM.Empty, { icon: 'search-x', title: 'Order not found', sub: 'It may have been removed when the demo data was reset.', action: html`<a class="btn btn-primary" href="#/app/home">Back to home</a>` })}</${EM.Screen}>`;

    const offered = Math.min(6, 2 + Math.floor(ms / 900));
    const pct = Math.min(100, (ms / DURATION) * 100);
    const since = o.golden ? '09:13' : (o.timeline[1] || o.timeline[0])[0];
    const stops = o.stops.length + 1;
    const cancel = async () => { setPaused(true); const ok = await MB.cancel(o, () => EM.go('/app/home', { replace: true })); if (!ok) setPaused(false); };

    const map = html`<div class="rel" style="height:400px;flex:none">
      <${EM.Map} height=${400} fit=${{ center: o.pickup.area, km: 4.2 }} pad=${{ t: 60, r: 20, b: 120, l: 20 }} labels=${true}
        zones=${[{ center: o.pickup.area, km: 1.7, level: 'low', fillOpacity: 0.05 }]}
        pins=${dots.map((p, i) => ({ id: 'r' + i, at: p, type: 'dot', color: i < offered ? '#616161' : '#BDBDBD' })).concat([{ at: o.pickup.area, type: 'pickup' }])} ariaLabel=${'Map: searching for riders around ' + o.pickup.name} />
      ${(searching || o.stage === 'matching') && html`<span class="mb-wave" style="left:50%;top:170px"></span><span class="mb-wave" style="left:50%;top:170px;animation-delay:1.2s"></span>`}
      <button type="button" class="mb-mapbtn" style="top:12px;left:12px" aria-label="Back to home" onClick=${() => EM.go('/app/home')}>${EM.icon('chevron-left', 24)}</button>
      <span class="mb-chipmap" style="top:18px;left:50%;transform:translateX(-50%);height:32px"><span style="width:8px;height:8px;border-radius:999px;background:#212121"></span>Pickup · ${o.pickup.name}</span>
    </div>`;

    const refBtn = html`<button type="button" class="row gap-6" aria-label=${'Copy order reference ' + o.id} style="height:44px;padding:0 10px;border:1px solid var(--line);border-radius:10px;background:#fff;flex:none" onClick=${() => MB.copy(o.id, 'Order reference copied')}><span class="ref" style="font-size:13px;font-weight:700">${o.id}</span>${EM.icon('copy', 16, { color: '#616161' })}</button>`;

    let body;
    if (o.stage === 'scheduled') {
      body = html`<div class="col gap-14">
        <div class="row-t between gap-12"><div class="col gap-6" style="align-items:flex-start"><${EM.Pill} tone="neutral">Scheduled</${EM.Pill}><h1 class="title">Delivery scheduled</h1></div>${refBtn}</div>
        <div class="m-card col gap-8" style="background:var(--paper-alt);border:0">
          <div class="row gap-10">${EM.icon('calendar-clock', 20)}<span class="h3">${fmt.date(o.scheduledDate)} · ${o.scheduledAt}</span></div>
          <span class="small muted">We start offering the job to riders 30 min before pickup. ${MX.vehicleLabel(o.vehicle)} · ${fmt.plural(stops, 'stop')} · <span class="price">${fmt.money(o.total)}</span></span>
        </div>
        <div class="note info">${EM.icon('bell', 18)}<span>We'll notify you when a rider accepts. You can cancel for free until 30 min before pickup.</span></div>
        <div class="g-2" style="gap:10px"><button type="button" class="btn btn-secondary" style="height:48px" onClick=${() => MB.editOrder(o)}>${EM.icon('pencil', 18)}Edit order</button><button type="button" class="btn btn-danger" style="height:48px" onClick=${cancel}>Cancel order</button></div>
      </div>`;
    } else if (o.stage === 'cancelled') {
      body = html`<div class="col gap-14">
        <div class="row-t between gap-12"><div class="col gap-6" style="align-items:flex-start"><${EM.Pill} tone="danger">Cancelled</${EM.Pill}><h1 class="title">Order cancelled</h1></div>${refBtn}</div>
        <span class="small muted">${o.cancelReason}. ${o.cancelFee ? 'Cancellation fee ' + fmt.money(o.cancelFee) + '.' : 'No fee was charged.'}</span>
        <button type="button" class="btn btn-secondary" style="height:48px" onClick=${() => MB.rebook(o)}>${EM.icon('repeat', 18)}Book again with the same details</button>
      </div>`;
    } else {
      const found = !searching || done;
      body = html`<div class="col gap-14">
        <div class="row-t between gap-12">
          <div class="col gap-6" style="align-items:flex-start"><${EM.Pill} tone=${found ? 'ok' : 'info'} live=${!found}>${found ? 'Rider found' : 'Matching'}</${EM.Pill}><h1 class="title">${found ? (o.rider ? o.rider.name + ' accepted' : 'Rider found') : 'Finding your rider'}</h1></div>
          ${refBtn}
        </div>
        <div class="col gap-8">
          <div class="row-b between gap-12"><span class="h3">Offered to ${offered} nearby riders</span><span class="tiny muted">since ${since}</span></div>
          <${EM.Progress} value=${found ? 100 : pct} tone="red" label="Matching progress" />
          <span class="tiny muted">Your 2 favourite riders were offered first. ${MX.vehicleLabel(o.vehicle)} · ${fmt.plural(stops, 'stop')} · <span class="price">${fmt.money(o.total)}</span></span>
        </div>
        <div class="row-t gap-12" style="padding:12px 14px;background:var(--warn-bg);border-radius:12px">
          ${EM.icon('headset', 20, { color: '#8A5300' })}
          <div class="col gap-2"><span class="h3" style="font-size:14px;line-height:20px;color:var(--warn)">Taking longer than usual?</span><span class="small">Our operations team is on it. You won't be charged unless a rider accepts.</span></div>
        </div>
        <div class="g-2" style="gap:10px">
          <button type="button" class="btn btn-secondary" style="height:48px;font-size:15px" onClick=${() => MB.editOrder(o)}>${EM.icon('pencil', 18)}Edit order</button>
          <button type="button" class="btn btn-danger" style="height:48px;font-size:15px" disabled=${o.stage === 'picked_up'} onClick=${cancel}>Cancel order</button>
        </div>
        <span class="tiny muted center-t">${o.stage === 'matching' ? 'Free to cancel while we look for a rider.' : MB.cancelInfo(o).line}</span>
      </div>`;
    }

    const footer = o.stage === 'cancelled'
      ? html`<a class="btn btn-primary btn-block" href="#/app/home">Back to home</a>`
      : o.stage === 'scheduled' ? html`<a class="btn btn-primary btn-block" href=${'#/app/orders/' + o.id}>View order</a>`
      : html`<a class="btn btn-primary btn-block" href=${'#/app/orders/' + o.id + '/track'}>Track order</a>`;
    return html`<${EM.Screen} header=${map} footer=${footer} bodyStyle="margin-top:-56px;position:relative;z-index:6;background:#fff;border-radius:18px 18px 0 0;box-shadow:0 -8px 24px rgba(0,0,0,.08);padding:10px 20px 16px">
      <span class="mb-grab" style="margin-bottom:12px"></span>
      ${body}
    </${EM.Screen}>`;
  }

  EM.screen('/app/book/finding/:id', Finding, { code: 'B06', title: 'Finding a rider', flow: 'book', surface: 'app', demo: '/app/book/finding/EM-482913' });
})();
