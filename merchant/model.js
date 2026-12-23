/* Merchant order model — quotes, booking, lifecycle simulation and map helpers.
   Used by the mobile app, the business web panel and the recipient page (window.MX). */
(function () {
  'use strict';
  const EM = window.EM;
  const G = EM.geo;
  const MX = (window.MX = window.MX || {});

  /* ---------- stages ----------
     matching → accepted → at_pickup (→ pending extra charge) → picked_up (stopsDone 0..n-1) → completed
     also: scheduled, cancelled */
  MX.STAGES = ['scheduled', 'matching', 'accepted', 'at_pickup', 'picked_up', 'completed', 'cancelled'];
  MX.status = (o) => {
    if (!o) return { label: '—', tone: 'neutral' };
    if (o.stage === 'cancelled') return { label: 'Cancelled', tone: 'danger' };
    if (o.stage === 'completed') return { label: o.claim ? 'Completed' : 'Completed', tone: 'ok' };
    if (o.stage === 'scheduled') return { label: 'Scheduled · ' + (o.scheduledAt || ''), tone: 'neutral' };
    if (o.stage === 'matching') return { label: 'Finding a rider', tone: 'warn' };
    if (o.extras && o.extras.some((x) => x.status === 'requested')) return { label: 'Pending approval', tone: 'warn' };
    if (o.stage === 'accepted') return { label: 'Rider on the way', tone: 'info' };
    if (o.stage === 'at_pickup') return { label: 'At pickup', tone: 'info' };
    if (o.stage === 'picked_up') return { label: 'In transit', tone: 'info' };
    return { label: o.stage, tone: 'neutral' };
  };
  MX.isActive = (o) => ['matching', 'accepted', 'at_pickup', 'picked_up'].includes(o.stage);
  MX.order = (id) => EM.state().orders.find((o) => o.id === id);
  MX.pendingExtra = (o) => (o && o.extras ? o.extras.find((x) => x.status === 'requested') : null);
  MX.nextStop = (o) => o.stops[Math.min(o.stopsDone || 0, o.stops.length - 1)];

  /* ---------- quotes ---------- */
  MX.km = (d) => (d.golden ? 14.2 : G.roadKm([d.pickup.area].concat(d.stops.map((s) => s.area))));
  MX.quote = (d) => EM.quote({
    vehicle: d.vehicle, km: MX.km(d), drops: d.stops.length,
    cbd: d.stops.some((s) => G.isCBD(s.area)) || G.isCBD(d.pickup.area),
    helpers: d.helpers || 0, addons: (d.addons || []).filter((a) => a !== 'helper'), promo: d.promo || null,
  });
  /* A fresh booking draft, prefilled with the golden order (Siti's usual run). */
  MX.newDraft = () => {
    const P = EM.state().places;
    const p = (id) => P.find((x) => x.id === id);
    return {
      golden: true, pickup: Object.assign({}, p('kitchen')),
      stops: [Object.assign({}, p('raffles'), { recipient: 'Jason Lim', phone: '+65 9734 1180', pod: 'signature', notes: 'Call Jason on arrival.' }), Object.assign({}, p('tanjong'), { recipient: 'Mei Ling Ong', phone: '+65 8821 4473', pod: 'otp' })],
      vehicle: 'cov9', when: 'now', scheduledDate: EM.TODAY, scheduledAt: '14:00', helpers: 1, addons: [],
      items: { desc: 'Pastry cartons', qty: 24, weight: 180, declared: 1200, photo: true }, notes: 'Use loading bay B. Call Jason on arrival.',
      department: 'Outlets', reference: 'PO-OUT-1107', payment: 'credit', promo: null,
    };
  };
  MX.draft = () => { const s = EM.state(); if (!s.draft) EM.set((st) => { st.draft = MX.newDraft(); }); return EM.state().draft; };
  MX.setDraft = (fn) => EM.set((st) => { if (!st.draft) st.draft = MX.newDraft(); if (typeof fn === 'function') fn(st.draft); else Object.assign(st.draft, fn); });
  MX.resetDraft = () => EM.set((st) => { st.draft = MX.newDraft(); });
  /* any change to the route makes it a custom order (not the golden one) */
  MX.touchRoute = () => MX.setDraft((d) => { d.golden = false; });

  /* ---------- booking ---------- */
  let seq = 482990;
  MX.nextId = () => { const ids = EM.state().orders.map((o) => Number(o.id.slice(3))); seq = Math.max(seq, ...ids) + 1 + Math.floor(Math.random() * 3); return 'EM-' + seq; };
  MX.placeOrder = (d) => {
    const s = EM.state();
    const q = MX.quote(d);
    const id = MX.nextId();
    const pay = (s.payments.find((p) => p.id === d.payment) || s.payments[0]).label;
    const now = EM.nowHM();
    const o = {
      id, date: EM.TODAY, time: now, bookedBy: s.user.name, department: d.department, reference: d.reference,
      pickup: Object.assign({}, d.pickup), stops: d.stops.map((x) => Object.assign({ pod: 'signature' }, x, { status: 'pending', otp: x.pod === 'otp' ? String(1000 + Math.floor(Math.random() * 9000)) : undefined })),
      vehicle: d.vehicle, km: MX.km(d), helpers: d.helpers, addons: (d.addons || []).slice(), items: Object.assign({}, d.items), notes: d.notes,
      quote: { lines: q.lines, fare: q.fare, fee: q.fee, gst: q.gst, total: q.total }, extras: [], total: q.total,
      payment: pay, stage: d.when === 'scheduled' ? 'scheduled' : 'matching', when: d.when, scheduledAt: d.when === 'scheduled' ? d.scheduledAt : null, scheduledDate: d.scheduledDate,
      stopsDone: 0, rider: null, onTime: true, golden: false,
      timeline: [[now, 'Booked by ' + s.user.name]].concat(d.when === 'scheduled' ? [[now, 'Scheduled for ' + EM.fmt.dayShort(d.scheduledDate) + ', ' + d.scheduledAt]] : [[now, 'Offered to nearby riders']]),
    };
    if (d.golden && o.stops[1]) o.stops[1].otp = '4827';
    EM.set((st) => { st.orders.unshift(o); st.draft = null; });
    return o;
  };

  /* ---------- lifecycle ---------- */
  const GOLDEN_TIMES = { accepted: '09:14', at_pickup: '09:31', extra: '09:41', approve: '09:42', picked_up: '09:43', stop1: '10:02', stop2: '10:17', completed: '10:18' };
  const T = (o, key) => (o.golden && GOLDEN_TIMES[key] ? GOLDEN_TIMES[key] : EM.nowHM());
  const notify = (o, title, body, path) => {
    const href = path || '/app/orders/' + o.id + '/track';
    EM.push({ title, body, href, time: 'now' });
    EM.set((st) => { st.notifications.unshift({ id: EM.uid('N-'), unread: true, icon: 'truck', title, body, time: EM.nowHM(), date: EM.TODAY, href }); });
  };
  const pickRider = (o) => {
    const s = EM.state();
    const busy = s.orders.filter((x) => MX.isActive(x) && x.rider).map((x) => x.rider.id);
    const same = s.riders.filter((r) => r.vehicle === o.vehicle && !busy.includes(r.id));
    return same[0] || s.riders.find((r) => !busy.includes(r.id)) || s.riders[1];
  };
  MX.advance = (id, opts = {}) => {
    const o = MX.order(id); if (!o) return;
    const quiet = opts.quiet;
    if (o.stage === 'scheduled') {
      EM.set(() => { o.stage = 'matching'; o.timeline.push([EM.nowHM(), 'Released for matching']); });
      return;
    }
    if (o.stage === 'matching') {
      const r = pickRider(o);
      EM.set(() => { o.stage = 'accepted'; o.rider = r; o.acceptedAt = T(o, 'accepted'); o.eta = EM.fmt.hm(EM.fmt.toMins(o.acceptedAt) + 17); o.timeline.push([o.acceptedAt, r.name + ' accepted']); });
      if (!quiet) notify(o, r.name + ' accepted ' + o.id, 'On the way to ' + o.pickup.name + ' · ETA ' + o.eta);
      return;
    }
    if (o.stage === 'accepted') {
      EM.set(() => { o.stage = 'at_pickup'; o.arrivedAt = T(o, 'at_pickup'); o.timeline.push([o.arrivedAt, 'Arrived at pickup']); });
      if (!quiet) notify(o, o.rider.name + ' arrived at pickup', o.pickup.name + ' · waiting time starts after 10 free minutes');
      return;
    }
    if (o.stage === 'at_pickup') {
      if (MX.pendingExtra(o)) { EM.toast('Waiting for your approval', { tone: 'warn', sub: 'Approve or decline the extra charge first' }); return; }
      if (!o.extras.some((x) => /waiting/i.test(x.label)) && o.vehicle !== 'moto' && !opts.skipExtra) {
        MX.requestExtra(id, { label: 'Waiting time at pickup (12 min, 10 free)', amount: 2, reason: 'Loading took 12 minutes. The first 10 minutes are free.' }, quiet);
        return;
      }
      EM.set(() => { o.stage = 'picked_up'; o.pickedAt = T(o, 'picked_up'); o.timeline.push([o.pickedAt, 'Picked up' + (o.items ? ' · ' + o.items.qty + ' ' + o.items.desc.toLowerCase() + ', 2 photos' : '')]); });
      if (!quiet) notify(o, 'Picked up', o.rider.name + ' is heading to ' + o.stops[0].name);
      return;
    }
    if (o.stage === 'picked_up') {
      const i = o.stopsDone || 0; const st = o.stops[i];
      const t = o.golden ? (i === 0 ? GOLDEN_TIMES.stop1 : GOLDEN_TIMES.stop2) : EM.nowHM();
      EM.set(() => {
        st.status = 'delivered'; st.deliveredAt = t;
        if (st.pod === 'otp') { st.otpVerified = true; } else { st.signedBy = st.recipient; }
        o.stopsDone = i + 1;
        o.timeline.push([t, 'Stop ' + (i + 1) + ' delivered' + (st.pod === 'otp' ? ', OTP ' + (st.otp || '') + ' verified' : ', signed by ' + st.recipient)]);
        if (o.stopsDone >= o.stops.length) { o.stage = 'completed'; o.deliveredAt = o.golden ? GOLDEN_TIMES.completed : t; o.timeline.push([o.deliveredAt, 'Completed']); }
      });
      if (!quiet) {
        if (o.stage === 'completed') notify(o, 'Delivered · ' + o.id, 'All ' + o.stops.length + ' stops done. Proof of delivery is ready.', '/app/orders/' + o.id + '/delivered');
        else notify(o, 'Stop ' + (i + 1) + ' delivered', (st.pod === 'otp' ? 'OTP verified at ' : 'Signed by ' + st.recipient + ' at ') + st.name);
      }
    }
  };
  MX.requestExtra = (id, x, quiet) => {
    const o = MX.order(id); if (!o) return;
    const t = T(o, 'extra');
    EM.set(() => { o.extras.push(Object.assign({ status: 'requested', requested: t }, x)); o.timeline.push([t, x.label.split(' (')[0] + ' +' + EM.fmt.money(x.amount).replace('S$', 'S$') + ' requested']); });
    if (!quiet) notify(o, 'Extra charge needs your approval', x.label + ' · +' + EM.fmt.money(x.amount), '/app/orders/' + id + '/extra');
  };
  MX.approveExtra = (id) => {
    const o = MX.order(id); const x = MX.pendingExtra(o); if (!x) return;
    const t = T(o, 'approve');
    EM.set((s) => { x.status = 'approved'; x.approved = t; x.by = s.user.name; o.total = EM.round2(o.quote.total + EM.sum(o.extras.filter((e) => e.status === 'approved'), (e) => e.amount)); o.timeline.push([t, 'Extra charge approved by ' + s.user.name]); });
  };
  MX.declineExtra = (id, reason) => {
    const o = MX.order(id); const x = MX.pendingExtra(o); if (!x) return;
    EM.set((s) => { x.status = 'declined'; x.declined = EM.nowHM(); x.reason = reason || ''; o.timeline.push([EM.nowHM(), 'Extra charge declined by ' + s.user.name + (reason ? ' · ' + reason : '')]); });
  };
  MX.cancel = (id, reason) => {
    const o = MX.order(id); if (!o) return;
    const fee = o.stage === 'matching' || o.stage === 'scheduled' ? 0 : MX.cancelFee(o);
    EM.set(() => { o.stage = 'cancelled'; o.cancelReason = reason || 'Cancelled by customer'; o.cancelFee = fee; o.total = fee; o.timeline.push([EM.nowHM(), 'Cancelled · ' + o.cancelReason + (fee ? ' · fee ' + EM.fmt.money(fee) : ' · no fee')]); });
  };
  /* free within 9 minutes of a rider accepting, then S$10 */
  MX.freeCancelUntil = (o) => (o.acceptedAt || (o.golden ? '09:14' : null) ? EM.fmt.hm(EM.fmt.toMins(o.acceptedAt || '09:14') + 9) : null);
  MX.cancelFee = (o) => { const u = MX.freeCancelUntil(o); return u && EM.nowMins() > EM.fmt.toMins(u) ? 10 : 0; };
  MX.rate = (id, stars, tags, tip) => EM.set(() => { const o = MX.order(id); o.rating = stars; o.ratingTags = tags || []; if (tip) { o.tip = tip; o.timeline.push([EM.nowHM(), 'Tip ' + EM.fmt.money(tip) + ' sent to ' + o.rider.name]); } });

  /* ---------- map helpers ---------- */
  MX.routeInfo = (o) => {
    if (o.golden) {
      const pts = G.GOLDEN;
      return { pts, stopT: [frac(pts, G.GOLDEN_STOP1), 1] };
    }
    const areas = [o.pickup.area].concat(o.stops.map((s) => s.area));
    const pts = G.route(areas);
    const stopT = o.stops.map((_, i) => frac(pts, 3 * (i + 1)));
    return { pts, stopT };
  };
  function frac(pts, idx) {
    const P = pts.map(G.pt); let tot = 0, upto = 0;
    for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); tot += d; if (i <= idx) upto += d; }
    return tot ? upto / tot : 1;
  }
  /* overall route progress 0..1 for the current stage; f = 0..1 progress within the current leg */
  MX.progress = (o, f = 0) => {
    const { stopT } = MX.routeInfo(o);
    if (o.stage === 'completed') return 1;
    if (o.stage !== 'picked_up') return 0;
    const i = o.stopsDone || 0; const a = i ? stopT[i - 1] : 0; const b = stopT[i];
    return a + (b - a) * EM.clamp(f, 0, 0.97);
  };
  /* rider position: approaching pickup while accepted, at pickup, then along the route */
  MX.riderAt = (o, f = 0) => {
    if (!o.rider || o.stage === 'matching' || o.stage === 'scheduled' || o.stage === 'cancelled') return null;
    const pick = G.pt(o.pickup.area);
    if (o.stage === 'accepted') { const from = [pick[0] - 0.012, pick[1] + 0.016]; return G.lerp([from, [pick[0] - 0.012, pick[1] + 0.004], pick], EM.clamp(0.15 + f * 0.8, 0, 0.95)); }
    if (o.stage === 'at_pickup') return pick;
    const { pts } = MX.routeInfo(o);
    return G.lerp(pts, MX.progress(o, f));
  };
  MX.mapProps = (o, f = 0) => {
    const { pts } = MX.routeInfo(o);
    const pins = [{ at: o.pickup.area, type: 'pickup', label: o.stage === 'accepted' || o.stage === 'at_pickup' ? o.pickup.name : null }]
      .concat(o.stops.map((s, i) => ({ at: s.area, type: 'drop', n: o.stops.length > 1 ? i + 1 : '', done: s.status === 'delivered' })));
    const at = MX.riderAt(o, f);
    if (at) pins.push({ id: 'rider', at, type: 'rider' });
    return { routes: [{ pts, progress: o.stage === 'picked_up' || o.stage === 'completed' ? MX.progress(o, f) : null }], pins, fit: pts };
  };

  /* ---------- month-to-date figures ---------- */
  MX.monthOrders = () => EM.state().orders.filter((o) => o.date >= '2026-11-01' && o.stage !== 'cancelled');
  MX.monthSpend = () => EM.round2(EM.sum(MX.monthOrders(), (o) => o.total));
  MX.deptSpend = (dept) => EM.round2(EM.sum(MX.monthOrders().filter((o) => o.department === dept), (o) => o.total));
  MX.creditUsed = () => EM.round2(EM.state().credit.unpaidInvoice + MX.monthSpend());
  MX.creditAvailable = () => EM.round2(EM.state().credit.limit - MX.creditUsed());
  MX.onTimeRate = () => { const m = MX.monthOrders(); return m.length ? (m.filter((o) => o.onTime !== false).length / m.length) * 100 : 100; };
  MX.vehicleLabel = (id) => { const v = EM.vehicle(id); return v.group === 'light' ? v.name : v.short; };
  MX.routeLabel = (o) => o.pickup.name + ' → ' + (o.stops.length > 1 ? o.stops.length + ' stops' : o.stops[0].name);
})();
