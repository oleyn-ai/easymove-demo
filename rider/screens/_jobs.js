/* rider area helpers (_jobs.js) — going online, job offers, the trip state machine for EM-482913, the job board,
   earnings helpers and shared phone UI for J02–J06, T01–T08 and E01–E03.
   Namespace: window.RJ (plus RD.tripHref, used by the Jobs tab in app.js). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect, useRef } = EM;
  const RD = (window.RD = window.RD || {});
  const fmt = EM.fmt;
  const RJ = (window.RJ = window.RJ || {});

  /* ================================================================ constants */
  RJ.GOLDEN = 'EM-482913';
  RJ.OFFER_SECS = 15;
  RJ.DRIVE_MS = 18000;           // simulated drive to the pickup
  RJ.LEG_MS = 22000;             // simulated drive per drop-off leg
  RJ.FREE_WAIT = 600;            // 10 free minutes at pickup
  RJ.WAIT_RATE = 1;              // S$ per full minute after the free 10
  RJ.START = [1.3245, 103.8812]; // where Ahmad is when the offer arrives (MacPherson)
  RJ.APPROVE_MS = 3000;
  /* Story times for the golden job (same as the merchant and admin mockups). */
  RJ.TIMES = { accepted: '09:14', arrived: '09:31', freeUntil: '09:41', extraSent: '09:41', extraOk: '09:42', loading: '09:43', picked: '09:43', arrive1: '10:01', stop1: '10:02', arrive2: '10:15', stop2: '10:17', completed: '10:18', eta1: '10:02', eta2: '10:17' };
  RJ.ORDER = { pickup: 0, arrived: 10, loading: 20 };
  RJ.rank = (stage, n) => (stage === 'stop' ? 30 + 2 * n : stage === 'proof' ? 31 + 2 * n : RJ.ORDER[stage] || 0);
  RJ.SMALLER = ['cov7', 'open7', 'open9'];
  RJ.ZONES = ['Central', 'East', 'North-East', 'North', 'West'];
  RJ.DEFAULT_FILTERS = { zones: ['Central', 'East'], vehicles: ['cov9'], minFare: 40, maxPickupKm: 6, scheduled: true, helperJobs: true, multiStop: true, smaller: true, from: '07:00', to: '19:00', payment: ['Business', 'Card'] };
  RJ.t = (id, key) => (id === RJ.GOLDEN && RJ.TIMES[key] ? RJ.TIMES[key] : EM.nowHM());
  RJ.first = (name) => { const w = String(name || '').split(' '); return w.length >= 3 ? w.slice(0, 2).join(' ') : w[0]; };
  RJ.maskPhone = (p) => String(p || '').replace(/^(\+65)\s*(\d{4})\s*(\d{4})$/, '$1 •••• $3');
  RJ.contactOf = (job, n) => (n ? { name: job.stops[n - 1].recipient, org: job.stops[n - 1].name, phone: job.stops[n - 1].phone, key: job.id + '-s' + n } : { name: job.pickup.contact, org: 'Kopi Lane', phone: job.pickup.phone, key: job.id + '-p' });

  /* ================================================================ job board (scheduled jobs) */
  const J = (id, day, date, start, end, from, to, vehicle, fare, km, drops, items, merchant, extra) => Object.assign({ id, day, date, start, end, from, to, vehicle, fare, km, drops, items, merchant, helper: false, tag: null, pay: 'Business', reserved: false }, extra || {});
  const P = (area, name, street) => ({ area, name: name || area, street });
  const BOARD = [
    J('EM-483021', 'Today', '2026-11-10', '11:30', '12:30', P('Tanjong Pagar', null, 'Keppel Road'), P('Jurong East', null, 'Jurong Gateway Road'), 'cov7', 78.36, 18.6, 1, '10 cartons', 'Lumen Electronics Pte Ltd', { notes: 'Fragile: monitors. Keep upright.' }),
    J('EM-483044', 'Today', '2026-11-10', '13:00', '14:00', P('Ubi', null, 'Ubi Avenue 1'), P('Changi Business Park', null, 'Changi South'), 'cov9', 96.2, 14.6, 1, '2 pallets', 'Greenleaf Grocers Pte Ltd', { tag: 'favourite', notes: 'Pallet jack available at pickup.' }),
    J('EM-483087', 'Today', '2026-11-10', '16:30', '17:30', P('Paya Lebar', null, 'Paya Lebar Road'), P('Bedok', 'Bedok North', 'Bedok North Avenue 3'), 'cov9', 90.6, 8.1, 1, '16 cartons', 'Orchid Home Living', { notes: 'Call the shop before arrival.' }),
    J('EM-483112', 'Tomorrow', '2026-11-11', '08:00', '09:00', P('Tai Seng', 'Central Kitchen', 'Tai Seng Street'), P('Orchard', null, 'Orchard Road'), 'cov9', 142.5, 12.4, 2, '30 cartons', 'Kopi Lane Pte Ltd', { helper: true, tag: 'favourite', notes: 'Use loading bay B. Two outlets on Orchard Road.' }),
    J('EM-483140', 'Tomorrow', '2026-11-11', '10:30', '11:30', P('Kallang', null, 'Kallang Way'), P('Punggol', null, 'Punggol Field'), 'cov9', 104.8, 13.9, 1, '1 sofa set, 2 boxes', 'Orchid Home Living', { helper: true, notes: 'Lift access at the drop-off. Wrap the sofa.' }),
    J('EM-483166', 'Tomorrow', '2026-11-11', '14:00', '15:00', P('Kaki Bukit', null, 'Kaki Bukit Avenue 1'), P('Toa Payoh', null, 'Lorong 8 Toa Payoh'), 'open9', 88.9, 10.2, 1, '12 cartons', 'Vertex Event Rentals', { tag: 'smaller' }),
    J('EM-483191', 'Tomorrow', '2026-11-11', '17:00', '18:00', P('Bugis', null, 'Victoria Street'), P('Tampines', null, 'Tampines Street 92'), 'cov9', 99.4, 16.3, 1, '20 cartons', 'Evergreen Office Supplies', { pay: 'Card' }),
    J('EM-483230', 'Later', '2026-11-12', '09:00', '10:00', P('Changi Business Park', null, 'Changi Business Park Central 1'), P('Novena', null, 'Thomson Road'), 'cov9', 112.6, 17.8, 1, '8 server racks (boxed)', 'Lumen Electronics Pte Ltd'),
    J('EM-483248', 'Later', '2026-11-12', '13:30', '14:30', P('Eunos', null, 'Eunos Avenue 7'), P('Bukit Merah', null, 'Bukit Merah Central'), 'cov7', 74.2, 11.5, 1, '9 cartons', 'Sunrise Dairy Distributors', { tag: 'smaller' }),
    J('EM-483262', 'Later', '2026-11-12', '15:00', '16:00', P('Jurong Port', null, 'Jurong Port Road'), P('Tuas', null, 'Tuas Avenue 2'), 'cov9', 96.4, 12.9, 1, '1 pallet', 'Harbour Hardware Supplies'),
    J('EM-483275', 'Later', '2026-11-13', '08:30', '09:30', P('Loyang', null, 'Loyang Way'), P('Marina Bay', null, 'Marina Boulevard'), 'cov9', 128.4, 21.6, 2, '26 cartons', 'Greenleaf Grocers Pte Ltd', { helper: true }),
    J('EM-483289', 'Later', '2026-11-13', '15:00', '16:00', P('Bedok', null, 'Bedok North Avenue 4'), P('Sengkang', null, 'Sengkang Square'), 'cov9', 97.3, 14.1, 1, '14 cartons', 'Sunrise Dairy Distributors'),
    J('EM-483301', 'Later', '2026-11-13', '10:00', '11:00', P('Woodlands', null, 'Woodlands Loop'), P('Yishun', null, 'Yishun Avenue 2'), 'cov9', 84.7, 9.6, 1, '6 cartons', 'Harbour Hardware Supplies', { pay: 'Cash' }),
    J('EM-483317', 'Later', '2026-11-14', '10:00', '11:00', P('Toa Payoh', null, 'Lorong 8 Toa Payoh'), P('Clementi', null, 'Clementi Avenue 3'), 'cov9', 118.9, 15.7, 2, '18 cartons', 'Evergreen Office Supplies'),
    J('EM-483330', 'Later', '2026-11-14', '14:00', '15:00', P('Kallang', null, 'Kallang Way'), P('Serangoon', null, 'Serangoon Central'), 'open9', 81.5, 8.8, 1, '5 event tables', 'Vertex Event Rentals', { tag: 'smaller' }),
  ];

  /* ================================================================ archive of earlier weeks (for E01 week browsing) */
  RJ.ARCH = [
    { mon: '2026-11-02', jobs: 17, total: 1312.4, mins: 2370 },
    { mon: '2026-10-26', jobs: 19, total: 1486.2, mins: 2640 },
    { mon: '2026-10-19', jobs: 18, total: 1392.75, mins: 2490 },
    { mon: '2026-10-12', jobs: 15, total: 1205.6, mins: 2160 },
  ];
  const PAIRS = [['Tai Seng', 'Raffles Place'], ['Ubi', 'Bedok'], ['Kallang', 'Jurong East'], ['Defu', 'Orchard'], ['Paya Lebar', 'Changi Business Park'], ['Kaki Bukit', 'Toa Payoh'], ['Eunos', 'Bukit Merah'], ['Loyang', 'Tampines'], ['Geylang', 'Novena'], ['MacPherson', 'Bugis'], ['Tampines', 'Punggol'], ['Bedok', 'Marina Bay'], ['Changi Business Park', 'Sengkang'], ['Tai Seng', 'Orchard'], ['Ubi', 'Tanjong Pagar']];
  const MERCHANTS = ['Kopi Lane Pte Ltd', 'Evergreen Office Supplies', 'Orchid Home Living', 'Lumen Electronics Pte Ltd', 'Greenleaf Grocers Pte Ltd', 'Sunrise Dairy Distributors', 'Vertex Event Rentals', 'Harbour Hardware Supplies'];
  function genArchive(s) {
    const r = EM.rng(4821); const out = [];
    const hist = s.history || [];
    RJ.ARCH.forEach((w) => {
      const sun = EM.addDays(w.mon, 6);
      const have = hist.filter((j) => j.date >= w.mon && j.date <= sun);
      const n = w.jobs - have.length;
      const target = EM.round2(w.total - EM.sum(have, (j) => j.payout));
      const raw = Array.from({ length: n }, () => r.float(68, 132));
      const k = target / EM.sum(raw); let acc = 0;
      raw.forEach((v, i) => {
        const payout = i === n - 1 ? EM.round2(target - acc) : EM.round2(v * k);
        acc = EM.round2(acc + payout);
        const pair = r.pick(PAIRS);
        out.push({ id: '', date: EM.addDays(w.mon, r.int(0, 5)), time: fmt.hm(r.int(7 * 60 + 20, 18 * 60 + 30)), merchant: r.pick(MERCHANTS), from: pair[0], to: pair[1], vehicle: r.chance(0.85) ? 'cov9' : r.pick(['cov7', 'open9']), km: r.float(6, 32, 1), gross: EM.round2(payout / 0.79632), payout, stops: r.weighted([[1, 6], [2, 3], [3, 1]]), rating: r.chance(0.85) ? 5 : 4 });
      });
    });
    out.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    let idn = 481190;
    out.forEach((j) => { idn -= r.int(40, 140); j.id = 'EM-' + idn; });
    return out;
  }

  /* ================================================================ seeds */
  EM.seed('trip', null);
  EM.seed('lastTrip', null);
  EM.seed('offers', [
    { id: 'OF-7731', job: 'EM-482610', at: '07:21', ms: 0, status: 'accepted' },
    { id: 'OF-7702', job: 'EM-482577', at: '06:58', ms: 0, status: 'declined', reason: 'Too far for the pickup time' },
  ]);
  EM.seed('shift', { weekMins: 494, todayMins: 128 }); // online earlier this week (Mon) and earlier today (07:00 to 09:08)
  EM.seed('chats', {});
  EM.seed('jobsUi', { freeze: false, freezeAt: null, clock: 0 });
  EM.seed('board', BOARD);
  EM.seed('jobArchive', (s) => genArchive(s));

  /* ================================================================ clock + online shift */
  RJ.clockTo = (hm) => {
    const m = typeof hm === 'number' ? hm : fmt.toMins(hm);
    if (EM.nowMins() < m) EM.setClock(m, EM.config().clockSpeed || 1);
    EM.set((s) => { s.jobsUi = s.jobsUi || {}; s.jobsUi.clock = Math.max(s.jobsUi.clock || 0, m); });
  };
  RJ.sessionMins = (s) => { const r = (s || EM.state()).rider; return r.online && typeof r.onlineSince === 'number' ? Math.max(0, EM.nowMins() - r.onlineSince) : 0; };
  RJ.todayMins = (s) => { s = s || EM.state(); return ((s.shift && s.shift.todayMins) || 0) + RJ.sessionMins(s); };
  RJ.weekMins = (s) => { s = s || EM.state(); return ((s.shift && s.shift.weekMins) || 0) + RJ.todayMins(s); };
  RJ.goOnline = () => EM.set((s) => { s.rider.online = true; s.rider.onlineSince = EM.nowMins(); s.rider.selfieAt = EM.nowHM(); });
  RJ.goOffline = () => {
    const mins = RJ.sessionMins();
    EM.set((s) => {
      s.shift.todayMins = (s.shift.todayMins || 0) + mins;
      s.rider.online = false; s.rider.onlineSince = null;
      s.offers.forEach((o) => { if (o.status === 'pending') o.status = 'cancelled'; });
    });
    return mins;
  };

  /* ================================================================ offers */
  RJ.pendingOffer = (s) => ((s || EM.state()).offers || []).find((o) => o.status === 'pending') || null;
  RJ.offerFor = (id, s) => ((s || EM.state()).offers || []).find((o) => o.job === id && o.status === 'pending') || null;
  RJ.offerLeft = (o, s) => {
    if (!o) return RJ.OFFER_SECS;
    const ui = (s || EM.state()).jobsUi || {};
    const now = ui.freeze && ui.freezeAt ? ui.freezeAt : Date.now();
    return EM.clamp(Math.ceil(RJ.OFFER_SECS - (now - o.ms) / 1000), 0, RJ.OFFER_SECS);
  };
  RJ.goldenDone = (s) => ((s || EM.state()).history || []).some((h0) => h0.id === RJ.GOLDEN);
  RJ.sendOffer = (id = RJ.GOLDEN, o = {}) => {
    const cur = RJ.pendingOffer();
    if (cur) return cur;
    const s = EM.state();
    const of = { id: 'OF-' + (7800 + (s.offers || []).length), job: id, at: EM.nowHM(), ms: Date.now(), status: 'pending' };
    EM.set((st) => { st.offers.unshift(of); const j = st.jobs.find((x) => x.id === id); if (j) j.status = 'Offered'; });
    if (!o.silent) {
      const j = RD.job(id);
      EM.push({ title: 'New job offer · you earn ≈ ' + fmt.money(RD.earn(j.fare).payout), body: j.pickup.area + ' to ' + j.stops.map((x) => x.area).join(' and ') + ' · ' + EM.vehicle(j.vehicle).short + ' · 15 s to accept', href: '/offer/' + id, iconName: 'bell-ring', ms: 5000 });
    }
    return of;
  };
  const closeOffer = (id, status, extra) => EM.set((s) => { s.offers.forEach((o) => { if (o.job === id && o.status === 'pending') Object.assign(o, { status }, extra || {}); }); });
  RJ.declineOffer = (id, reason) => closeOffer(id, 'declined', { reason });
  RJ.expireOffer = (id) => closeOffer(id, 'missed');
  RJ.setFreeze = (on) => EM.set((s) => {
    s.jobsUi = s.jobsUi || {};
    if (on && !s.jobsUi.freeze) { s.jobsUi.freeze = true; s.jobsUi.freezeAt = Date.now(); }
    if (!on && s.jobsUi.freeze) { const d = Date.now() - (s.jobsUi.freezeAt || Date.now()); s.offers.forEach((o) => { if (o.status === 'pending') o.ms += d; }); s.jobsUi.freeze = false; s.jobsUi.freezeAt = null; }
  });

  /* ================================================================ trip state machine */
  RD.tripHref = (t) => {
    if (!t) return '/online';
    const b = '/trip/' + t.id;
    switch (t.stage) {
      case 'pickup': return b + '/pickup';
      case 'arrived': return b + '/arrived';
      case 'loading': return b + '/pickup-proof';
      case 'stop': return b + '/stop/' + t.stop;
      case 'proof': return b + '/stop/' + t.stop + '/proof';
      default: return b + '/complete';
    }
  };
  RJ.href = RD.tripHref;
  RJ.newTrip = (id) => ({ id, stage: 'pickup', stop: 1, acceptedAt: RJ.t(id, 'accepted'), startedAt: Date.now(), driveStart: Date.now(), arrivedAt: null, waitStart: null, waitOffset: 0, waitEnd: null, extras: [], photos: [], count: 24, secured: false, damage: null, pickedAt: null, legStart: null, stops: {}, stopsDone: [], calls: {} });
  RJ.waitingExtra = (id, status) => ({ id: 'XC-' + Math.floor(Math.random() * 9000 + 1000), type: 'waiting', label: 'Waiting time', amount: 2, mins: 12, free: 10, status, sentAt: RJ.t(id, 'extraSent'), ms: Date.now(), approvedAt: status === 'approved' ? RJ.t(id, 'extraOk') : null, by: status === 'approved' ? 'Siti Rahman' : null, note: '' });
  const SAMPLE_PHOTOS = [{ seed: 3, ts: '09:43', label: 'Cartons stacked at bay B' }, { seed: 6, ts: '09:43', label: 'Cartons strapped in the truck' }];
  const samplePod = (n) => (n === 1 ? { pod: 'signature', name: 'Jason Lim', photo: { seed: 4, ts: '10:02' } } : { pod: 'otp', name: 'Mei Ling Ong', otp: '4827', photo: { seed: 8, ts: '10:16' } });
  /* Build (or bring forward) a trip so that it sits at `stage` — used when a screen is opened directly from the guide. */
  RJ.draft = (id, stage, n, base) => {
    const t = Object.assign(RJ.newTrip(id), EM.clone(base) || {});
    const rk = RJ.rank(stage, n || 1); const now = Date.now();
    if (rk >= 10 && !t.arrivedAt) { t.arrivedAt = RJ.t(id, 'arrived'); t.driveStart = now - RJ.DRIVE_MS; t.waitStart = now; t.waitOffset = 0; }
    if (rk >= 20 && !t.waitEnd) {
      t.waitStart = t.waitStart || now; t.waitEnd = now; t.waitOffset = Math.max(t.waitOffset || 0, 724 - (now - t.waitStart) / 1000);
      if (id === RJ.GOLDEN && !t.extras.some((x) => x.type === 'waiting')) t.extras.push(RJ.waitingExtra(id, 'approved'));
    }
    if (rk >= 30) {
      if (!t.pickedAt) { t.pickedAt = RJ.t(id, 'picked'); if (t.photos.length < 2) t.photos = SAMPLE_PHOTOS.slice(); t.count = 24; t.secured = true; }
      for (let k = 1; k < (n || 1); k++) if (!t.stops[k] || !/delivered|failed/.test(t.stops[k].status)) t.stops[k] = Object.assign({ status: 'delivered', at: RJ.t(id, 'stop' + k) }, samplePod(k));
      t.stopsDone = Object.keys(t.stops).filter((k) => /delivered|failed/.test(t.stops[k].status)).map(Number);
      if (t.stop !== n || t.stage !== 'stop' && t.stage !== 'proof') t.legStart = rk % 2 ? now - RJ.LEG_MS : now;
      t.stop = n || 1;
    }
    if (rk >= 31 && rk % 2 && !(t.stops[n] && t.stops[n].arrivedAt)) t.stops[n] = Object.assign({ status: 'arrived', arrivedAt: RJ.t(id, 'arrive' + n) }, t.stops[n] || {});
    t.stage = stage;
    return t;
  };
  /* Make sure s.trip exists and has reached this screen's stage (never rewinds a trip that is further along). */
  RJ.ensure = (id, stage, n) => {
    const s = EM.state();
    if (s.trip && s.trip.id === id && RJ.rank(s.trip.stage, s.trip.stop) >= RJ.rank(stage, n || 1)) return;
    const fresh = !(s.trip && s.trip.id === id);
    EM.set((st) => { st.trip = RJ.draft(id, stage, n, fresh ? null : st.trip); });
    if (id === RJ.GOLDEN) RJ.clockTo(stage === 'pickup' ? RJ.TIMES.accepted : stage === 'arrived' ? RJ.TIMES.arrived : stage === 'loading' ? RJ.TIMES.loading : stage === 'stop' ? (n === 2 ? RJ.TIMES.stop1 : RJ.TIMES.picked) : RJ.TIMES['arrive' + n]);
  };
  /* Hook used by every trip screen: returns the live trip (or a draft for the very first render). */
  RJ.useTrip = (id, stage, n) => {
    const s = EM.useStore();
    const live = s.trip && s.trip.id === id ? s.trip : null;
    const draft = useRef(null);
    if (!live && !draft.current) draft.current = RJ.draft(id, stage, n);
    useEffect(() => { if (!RJ.completing) RJ.ensure(id, stage, n); }, [id, stage, n]);
    return live || draft.current;
  };
  const upd = (fn) => EM.set((s) => { if (s.trip) fn(s.trip, s); });

  RJ.accept = (id) => {
    closeOffer(id, 'accepted');
    EM.set((s) => { s.trip = RJ.newTrip(id); const j = s.jobs.find((x) => x.id === id); if (j) j.status = 'Accepted'; });
    if (id === RJ.GOLDEN) RJ.clockTo(RJ.TIMES.accepted);
    EM.toast('Job accepted', { sub: 'Kopi Lane can see you are on the way · ETA ' + RJ.TIMES.arrived });
    return '/trip/' + id + '/pickup';
  };
  RJ.cancelTrip = (reason) => {
    const t = EM.state().trip; if (!t) return '/online';
    EM.set((s) => { s.trip = null; const j = s.jobs.find((x) => x.id === t.id); if (j) j.status = 'Offered'; });
    EM.toast('Job cancelled', { tone: 'warn', sub: (reason ? reason + ' · ' : '') + 'Kopi Lane is being matched with another rider.' });
    return '/online';
  };
  RJ.arrive = () => {
    const t = EM.state().trip; if (!t) return '/online';
    upd((tr) => { tr.stage = 'arrived'; tr.arrivedAt = RJ.t(tr.id, 'arrived'); tr.waitStart = Date.now(); tr.waitOffset = 0; tr.waitEnd = null; tr.driveStart = Math.min(tr.driveStart, Date.now() - RJ.DRIVE_MS); });
    if (t.id === RJ.GOLDEN) RJ.clockTo(RJ.TIMES.arrived);
    return '/trip/' + t.id + '/arrived';
  };
  RJ.waitSecs = (t) => (!t || !t.waitStart ? 0 : Math.max(0, (t.waitOffset || 0) + ((t.waitEnd || Date.now()) - t.waitStart) / 1000));
  RJ.waitFee = (secs) => Math.max(0, Math.floor((secs - RJ.FREE_WAIT) / 60)) * RJ.WAIT_RATE;
  RJ.fastForward = (to = 722) => {
    const t = EM.state().trip; if (!t || !t.waitStart) return;
    const cur = RJ.waitSecs(t);
    if (cur >= to) return;
    upd((tr) => { tr.waitOffset = (tr.waitOffset || 0) + (to - cur); });
    EM.setClock(EM.nowMins() + (to - cur) / 60, EM.config().clockSpeed || 1);
  };
  RJ.requestExtra = (x) => {
    const t = EM.state().trip; if (!t) return null;
    const ex = Object.assign({ id: 'XC-' + Math.floor(Math.random() * 9000 + 1000), status: 'pending', ms: Date.now(), sentAt: x.type === 'waiting' ? RJ.t(t.id, 'extraSent') : EM.nowHM() }, x);
    upd((tr) => { tr.extras.push(ex); });
    return ex;
  };
  RJ.approveExtra = (xid) => {
    let done = null;
    upd((tr) => { const x = tr.extras.find((e) => e.id === xid); if (x && x.status === 'pending') { x.status = 'approved'; x.approvedAt = x.type === 'waiting' ? RJ.t(tr.id, 'extraOk') : EM.nowHM(); x.by = 'Siti Rahman'; done = x; } });
    if (done) {
      const t = EM.state().trip;
      const fare = RJ.fare(RD.job(t.id), t.extras);
      const onScreen = /\/(extra|arrived)$/.test((EM.route() || {}).path || '');
      if (onScreen) EM.toast('Extra charge approved', { sub: 'Siti Rahman approved ' + fmt.money(done.amount, { sign: true }) + ' · fare now ' + fmt.money(fare) });
      else EM.push({ title: 'Kopi Lane approved ' + fmt.money(done.amount, { sign: true }), body: done.label + ' · approved by Siti Rahman · fare now ' + fmt.money(fare), iconName: 'circle-check' });
    }
    return done;
  };
  RJ.fare = (job, extras) => EM.round2(job.fare + EM.sum((extras || []).filter((x) => x.status === 'approved'), (x) => x.amount));
  RJ.startLoading = () => {
    const t = EM.state().trip; if (!t) return '/online';
    upd((tr) => { tr.stage = 'loading'; if (!tr.waitStart) { tr.waitStart = Date.now(); } if (!tr.waitEnd) tr.waitEnd = Date.now(); if (!tr.arrivedAt) tr.arrivedAt = RJ.t(tr.id, 'arrived'); });
    if (t.id === RJ.GOLDEN) RJ.clockTo(RJ.TIMES.loading);
    return '/trip/' + t.id + '/pickup-proof';
  };
  RJ.pickup = (p) => {
    const t = EM.state().trip; if (!t) return '/online';
    upd((tr) => { Object.assign(tr, p || {}); if (tr.photos.length < 2) tr.photos = SAMPLE_PHOTOS.slice(); tr.stage = 'stop'; tr.stop = 1; tr.pickedAt = RJ.t(tr.id, 'picked'); tr.legStart = Date.now(); tr.secured = true; });
    if (t.id === RJ.GOLDEN) RJ.clockTo(RJ.TIMES.picked);
    EM.toast('Pickup confirmed', { sub: '24 cartons on board · Kopi Lane and Jason have been told' });
    return '/trip/' + t.id + '/stop/1';
  };
  RJ.arriveStop = (n) => {
    const t = EM.state().trip; if (!t) return '/online';
    upd((tr) => { tr.stage = 'proof'; tr.stop = n; tr.legStart = Math.min(tr.legStart || Date.now(), Date.now() - RJ.LEG_MS); tr.stops[n] = Object.assign({}, tr.stops[n] || {}, { status: 'arrived', arrivedAt: RJ.t(tr.id, 'arrive' + n) }); });
    if (t.id === RJ.GOLDEN) RJ.clockTo(RJ.TIMES['arrive' + n]);
    return '/trip/' + t.id + '/stop/' + n + '/proof';
  };
  const nextAfter = (n) => {
    const t = EM.state().trip; const job = RD.job(t.id);
    if (n < job.stops.length) {
      upd((tr) => { tr.stage = 'stop'; tr.stop = n + 1; tr.legStart = Date.now(); });
      return '/trip/' + t.id + '/stop/' + (n + 1);
    }
    return RJ.complete();
  };
  RJ.deliver = (n, pod) => {
    const t = EM.state().trip; if (!t) return '/online';
    const at = RJ.t(t.id, 'stop' + n);
    upd((tr) => { tr.stops[n] = Object.assign({}, tr.stops[n] || {}, pod || {}, { status: 'delivered', at }); tr.stopsDone = Array.from(new Set((tr.stopsDone || []).concat([n]))); });
    if (t.id === RJ.GOLDEN) RJ.clockTo(at);
    const job = RD.job(t.id);
    EM.toast('Stop ' + n + ' delivered · ' + at, { sub: (pod && pod.pod === 'otp' ? 'Code verified · ' : 'Signed by ' + ((pod && pod.name) || job.stops[n - 1].recipient) + ' · ') + 'proof sent to Kopi Lane' });
    return nextAfter(n);
  };
  RJ.failStop = (n, info) => {
    const t = EM.state().trip; if (!t) return '/online';
    const at = EM.nowHM();
    upd((tr) => {
      tr.stops[n] = Object.assign({}, tr.stops[n] || {}, info || {}, { status: 'failed', at });
      tr.stopsDone = Array.from(new Set((tr.stopsDone || []).concat([n])));
      if (info && info.outcome === 'return') tr.extras.push({ id: 'XC-R' + n, type: 'return', label: 'Return to sender (stop ' + n + ')', amount: 42.5, status: 'approved', sentAt: at, approvedAt: at, by: 'EasyMove policy', ms: Date.now() });
    });
    EM.toast('Failed delivery reported', { tone: 'warn', sub: 'Stop ' + n + ' · ' + (info && info.outcomeLabel ? info.outcomeLabel : 'Kopi Lane has been told') });
    return nextAfter(n);
  };
  RJ.complete = () => {
    const t = EM.state().trip; if (!t) return '/online';
    const job = RD.job(t.id);
    const gross = RJ.fare(job, t.extras);
    const e = RD.earn(gross);
    const at = RJ.t(t.id, 'completed');
    const delivered = Object.keys(t.stops).filter((k) => t.stops[k].status === 'delivered').length;
    const entry = { id: t.id, date: EM.TODAY, time: at, merchant: job.merchant, from: job.pickup.area, to: job.stops[job.stops.length - 1].area, vehicle: job.vehicle, km: job.km, gross, payout: e.payout, stops: job.stops.length, rating: null, extras: t.extras.filter((x) => x.status === 'approved').map((x) => x.label), waiting: t.extras.some((x) => x.type === 'waiting' && x.status === 'approved') };
    RJ.completing = true;
    EM.set((s) => {
      s.history = s.history.filter((x) => x.id !== t.id);
      s.history.unshift(entry);
      s.history.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
      s.lastTrip = Object.assign(EM.clone(t), { stage: 'done', completedAt: at, gross, earn: e, delivered, rating: 0, compliments: [] });
      s.trip = null;
      const j = s.jobs.find((x) => x.id === t.id); if (j) j.status = 'Completed';
    });
    if (t.id === RJ.GOLDEN) RJ.clockTo(at);
    setTimeout(() => { RJ.completing = false; }, 600);
    return '/trip/' + t.id + '/complete';
  };
  /* Presenter shortcut: do whatever the current step needs. */
  RJ.completeStep = () => {
    const s = EM.state(); const t = s.trip;
    if (!t) {
      if (!s.rider.online) { RJ.goOnline(); EM.go('/online'); EM.toast("You're online", { sub: 'Face check skipped for the demo' }); return; }
      const p = RJ.pendingOffer(s);
      if (p) { EM.go(RJ.accept(p.job)); return; }
      RJ.sendOffer(RJ.GOLDEN, { silent: true }); EM.go('/offer/' + RJ.GOLDEN); return;
    }
    switch (t.stage) {
      case 'pickup': EM.go(RJ.arrive()); break;
      case 'arrived': EM.go(RJ.startLoading()); break;
      case 'loading': EM.go(RJ.pickup({ photos: SAMPLE_PHOTOS.slice(), count: 24, secured: true })); break;
      case 'stop': EM.go(RJ.arriveStop(t.stop)); break;
      case 'proof': EM.go(RJ.deliver(t.stop, samplePod(t.stop))); break;
      default: EM.go(RD.tripHref(t));
    }
  };
  RJ.samplePod = samplePod;

  /* ================================================================ global ticker: offer expiry, auto-approval, cash-outs, clock restore */
  let booted = false;
  setInterval(() => {
    const s = EM.state(); if (!s || !s.rider || !s.offers) return;
    if (!booted) { booted = true; const c = s.jobsUi && s.jobsUi.clock; if (c && EM.nowMins() < c) EM.setClock(c, EM.config().clockSpeed || 1); }
    const now = Date.now(); const frozen = s.jobsUi && s.jobsUi.freeze;
    let changed = false;
    s.offers.forEach((o) => {
      if (o.status === 'pending' && !frozen && now - o.ms > RJ.OFFER_SECS * 1000 + 600) {
        o.status = 'missed'; changed = true;
        if (!/^\/offer\//.test((EM.route() || {}).path || '')) EM.toast('Offer missed', { tone: 'warn', sub: 'It went to the next best rider. Stay online for more.' });
      }
    });
    (s.payouts || []).forEach((p) => { if (p.status === 'Processing' && p.ms && now - p.ms > 6000) { p.status = 'Paid'; changed = true; } });
    if (changed) EM.set(() => {});
    if (s.trip) (s.trip.extras || []).filter((x) => x.status === 'pending' && now - x.ms > RJ.APPROVE_MS).forEach((x) => RJ.approveExtra(x.id));
  }, 400);

  /* ================================================================ filters + board helpers */
  RJ.filters = (s) => Object.assign({}, RJ.DEFAULT_FILTERS, ((s || EM.state()).rider || {}).filters || {});
  RJ.matches = (j, f) => f.zones.includes(EM.geo.zoneOf(j.from.area)) && (f.vehicles.includes(j.vehicle) || (f.smaller && RJ.SMALLER.includes(j.vehicle))) && j.fare >= f.minFare && (f.multiStop || j.drops < 2) && (f.helperJobs || !j.helper) && j.start >= f.from && j.end <= f.to && f.payment.includes(j.pay);
  RJ.board = (s, day) => { const f = RJ.filters(s); const all = ((s || EM.state()).board || []).filter((j) => !day || j.day === day); return { shown: f.scheduled ? all.filter((j) => j.reserved || RJ.matches(j, f)) : all.filter((j) => j.reserved), hidden: f.scheduled ? all.filter((j) => !j.reserved && !RJ.matches(j, f)) : all.filter((j) => !j.reserved), all }; };
  RJ.zoneLabel = (f) => (f.zones.length === RJ.ZONES.length ? 'All zones' : f.zones.length === 0 ? 'No zones' : f.zones.length <= 2 ? f.zones.join(' + ') : f.zones.length + ' zones');
  RJ.vehicleLabel = (f) => { const v = f.vehicles.map((id) => EM.vehicle(id).short); return v.length ? v[0] + (v.length > 1 ? ' +' + (v.length - 1) : '') : 'No vehicle'; };
  RJ.chips = (f) => [RJ.zoneLabel(f), RJ.vehicleLabel(f), 'Min ' + fmt.money(f.minFare, { dp: 0 })];
  RJ.FilterChips = ({ f, href = '/filters', shadow }) => html`${RJ.chips(f).map((c) => html`<a key=${c} class="chip on sm" href=${'#' + href} style=${'height:34px;' + (shadow ? 'box-shadow:var(--sh-marker)' : '')}>${EM.icon('check', 14, { stroke: 2.6 })}${c}</a>`)}`;

  /* ================================================================ earnings helpers */
  RJ.allJobs = (s) => { s = s || EM.state(); const seen = {}; return (s.history || []).concat(s.jobArchive || []).filter((j) => (seen[j.id] ? false : (seen[j.id] = true))); };
  RJ.WEEK_MONS = ['2026-11-09', '2026-11-02', '2026-10-26', '2026-10-19', '2026-10-12'];
  RJ.weekLabel = (mon) => { const sun = EM.addDays(mon, 6); const a = fmt.dateShort(mon), b = fmt.dateShort(sun); return a.split(' ')[1] === b.split(' ')[1] ? 'Mon ' + a.split(' ')[0] + ' to Sun ' + b : 'Mon ' + a + ' to Sun ' + b; };
  RJ.jobsIn = (s, from, to) => RJ.allJobs(s).filter((j) => j.date >= from && j.date <= to).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  RJ.weekOnlineMins = (s, mon) => (mon === RJ.WEEK_MONS[0] ? RJ.weekMins(s) : (RJ.ARCH.find((w) => w.mon === mon) || { mins: 0 }).mins);
  /* Breakdown of a finished job. Golden / generated jobs follow RD.earn exactly; older seeded jobs derive CPF from the stored payout. */
  RJ.jobBreakdown = (j) => {
    const job = j.id === RJ.GOLDEN ? RD.job(j.id) : null;
    const commission = EM.round2(j.gross * RD.COMMISSION);
    const earnings = EM.round2(j.gross - commission);
    const cpf = EM.round2(earnings - j.payout);
    const extraAmt = job ? EM.round2(j.gross - job.fare) : 0;
    return { fare: job ? job.fare : j.gross, extraAmt, gross: j.gross, commission, earnings, net: EM.round2(earnings * (1 - RD.EXPENSE_DEDUCTION)), cpf, payout: j.payout };
  };
  RJ.jobEarnSheet = (j) => {
    const b = RJ.jobBreakdown(j);
    EM.sheet({
      title: j.from + ' to ' + j.to, sub: fmt.dayShort(j.date) + ' · ' + j.time + ' · ' + j.id,
      body: html`<div class="col gap-12">
        <div class="row gap-8 wrap"><span class="tag">${j.merchant}</span><span class="tag">${EM.vehicle(j.vehicle).short}</span><span class="tag">${fmt.km(j.km)}</span><span class="tag">${fmt.plural(j.stops, 'drop-off')}</span></div>
        <${EM.Summary} rows=${[
          ['Fare' + (b.extraAmt ? ' (incl. helper and extra stop)' : ''), fmt.money(b.fare)],
          b.extraAmt ? ['Extra charges', fmt.money(b.extraAmt, { sign: true })] : null,
          b.extraAmt ? html`<div class="srow sub"><span>Gross fare</span><span>${fmt.money(b.gross)}</span></div>` : null,
          ['Commission 16%', fmt.money(-b.commission)],
          html`<div class="srow sub"><span>Gross earnings</span><span>${fmt.money(b.earnings)}</span></div>`,
          ['CPF worker share', fmt.money(-b.cpf)],
        ]} total=${['Payout for this job', fmt.money(b.payout)]} note=${'CPF is worked out on net earnings of ' + fmt.money(b.net) + ', after the 60% fixed expense deduction.'} />
        ${j.rating ? html`<div class="row between"><span class="small muted">Merchant rated you</span>${h(EM.Stars, { value: j.rating, size: 18 })}</div>` : null}
      </div>`,
      actions: [{ label: 'Done', kind: 'secondary' }, { label: 'Report a pay issue', kind: 'ghost', onClick: (close) => { close(); EM.toast('Pay question sent to Rider support', { tone: 'info', sub: 'Ref ' + j.id + ' · we reply within 1 working day' }); } }],
    });
  };

  /* ================================================================ shared UI */
  RJ.Sos = () => html`<a class="btn btn-danger btn-sm" href="#/sos" aria-label="SOS, get emergency help" style="border-radius:999px;height:40px;padding:0 14px;font-weight:700;font-size:14px">${EM.icon('shield-alert', 18)}SOS</a>`;
  RJ.MapBar = ({ onBack, label, value }) => html`<div class="row gap-8" style="position:absolute;left:12px;right:12px;top:12px;z-index:3">
    <button type="button" class="icon-btn round" aria-label="Back" onClick=${onBack} style="background:#fff;box-shadow:var(--sh-marker);width:44px;height:44px">${EM.icon('chevron-left', 24)}</button>
    <div class="grow row center gap-8" style="height:44px;border-radius:999px;background:#212121;color:#fff;padding:0 14px;box-shadow:var(--sh-marker)"><span class="small strong" style="color:rgba(255,255,255,.82)">${label}</span><b class="sora" style="font-size:16px">${value}</b></div>
    ${h(RJ.Sos)}
  </div>`;
  RJ.TurnCard = ({ icon, dist, text }) => html`<div class="row gap-12" style="position:absolute;left:12px;right:12px;top:66px;z-index:3;background:#fff;border-radius:14px;padding:10px 14px;box-shadow:0 4px 14px rgba(0,0,0,.14)">
    <span class="none row center" style="width:44px;height:44px;border-radius:10px;background:#212121;color:#fff">${EM.icon(icon, 24)}</span>
    <span class="col gap-2 grow"><b class="sora" style="font-size:19px;line-height:24px">${dist}</b><span class="small" style="color:#424242">${text}</span></span>
  </div>`;
  RJ.Sheet = ({ children }) => html`<div class="col gap-12" style="position:relative;z-index:2;margin-top:-18px;background:#fff;border-radius:18px 18px 0 0;box-shadow:0 -8px 24px rgba(0,0,0,.08);padding:8px 20px 16px;flex:none;max-height:58%;overflow-y:auto;scrollbar-width:none">
    <span class="grab" aria-hidden="true" style="width:36px;height:4px;border-radius:999px;background:var(--line);margin:0 auto 2px;flex:none;display:block"></span>
    ${children}
  </div>`;
  RJ.Contact = ({ c, note }) => {
    const first = RJ.first(c.name);
    return html`<div class="row gap-12">
      <${EM.Avatar} name=${c.name} size=${44} />
      <div class="grow col gap-2"><b class="h3" style="line-height:20px">${c.name} · ${c.org}</b><span class="tiny muted">${note || 'Calls are connected through EasyMove'}</span></div>
      <button type="button" class="icon-btn round" style="border:1px solid var(--line);width:44px;height:44px" aria-label=${'Call ' + first} onClick=${() => RJ.call(c)}>${EM.icon('phone', 20)}</button>
      <button type="button" class="icon-btn round" style="border:1px solid var(--line);width:44px;height:44px" aria-label=${'Chat with ' + first} onClick=${() => RJ.chat(c)}>${EM.icon('message-square', 20)}</button>
    </div>`;
  };
  RJ.Ring = ({ left, total = 15, size = 80, paused }) => {
    const r = (size - 10) / 2; const c = 2 * Math.PI * r; const f = EM.clamp(left / total, 0, 1);
    return html`<div class="none" style=${`position:relative;width:${size}px;height:${size}px`} role="timer" aria-label=${left + ' of ' + total + ' seconds left to accept'}>
      <svg width=${size} height=${size} style="transform:rotate(-90deg);display:block" aria-hidden="true">
        <circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke="#FFE0E1" stroke-width="8"/>
        <circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke=${left <= 5 ? '#C4181E' : '#EB2127'} stroke-width="8" stroke-linecap="round" stroke-dasharray=${c.toFixed(2)} stroke-dashoffset=${(c * (1 - f)).toFixed(2)} style="transition:stroke-dashoffset 1s linear"/>
      </svg>
      <div class="col center" style="position:absolute;inset:0"><b class="sora" style="font-size:26px;line-height:28px">${left}</b><span class="micro muted">${paused ? 'paused' : 'of ' + total + ' s'}</span></div>
    </div>`;
  };
  /* A screen that shows another screen dimmed behind a bottom sheet (J02, J06, T06). */
  RJ.SheetScreen = ({ bg, title, sub, onClose, footer, children, maxH = '90%', label }) => html`<div class="scr" style="background:#1A1A1A">
    <div aria-hidden="true" inert style="position:absolute;inset:0;z-index:0;isolation:isolate;pointer-events:none;overflow:hidden">${bg}</div>
    <div class="ov-backdrop" style="position:absolute;inset:0;z-index:1" onClick=${onClose}></div>
    <section role="dialog" aria-modal="true" aria-label=${label || title} class="sheet" style=${'position:absolute;left:0;right:0;bottom:0;margin:0;z-index:2;max-height:' + maxH}>
      <span class="grab" aria-hidden="true"></span>
      <div class="modal-hd" style="padding:12px 20px 4px"><div class="grow col gap-2"><span class="mt" style="font-size:20px">${title}</span>${sub && html`<span class="small muted">${sub}</span>`}</div>${onClose && html`<button type="button" class="icon-btn round" style="margin:-4px -8px 0 0" aria-label="Close" onClick=${onClose}>${EM.icon('x', 22)}</button>`}</div>
      <div class="modal-bd" style="flex:1;min-height:0;overflow:auto;padding:8px 20px 16px">${children}</div>
      ${footer && html`<div class="scr-foot">${footer}</div>`}
    </section>
  </div>`;
  /* OTP boxes. Same look as EM.Otp, but keeps the current value in a ref so focus does not jump back to box 1
     when the next digit arrives before a re-render (EM.Otp's onFocus reads a stale value). */
  RJ.Otp = ({ length = 4, value = '', onChange, onComplete, error }) => {
    const refs = useRef([]); const cur = useRef(value); cur.current = value;
    const focusAt = (i) => { const el = refs.current[EM.clamp(i, 0, length - 1)]; if (el) el.focus({ preventScroll: true }); };
    const onInput = (e, i) => {
      const digits = e.target.value.replace(/\D/g, '');
      if (!digits) { e.target.value = cur.current[i] || ''; return; }
      const start = Math.min(i, cur.current.length);
      const nv = (cur.current.slice(0, start) + digits).slice(0, length);
      cur.current = nv; e.target.value = nv[i] || '';
      if (onChange) onChange(nv);
      if (nv.length === length) { if (onComplete) onComplete(nv); e.target.blur(); } else focusAt(nv.length);
    };
    const onKey = (e) => { if (e.key === 'Backspace') { e.preventDefault(); const nv = cur.current.slice(0, -1); cur.current = nv; if (onChange) onChange(nv); focusAt(nv.length); } };
    const onFocus = (i) => { const want = Math.min(cur.current.length, length - 1); if (i !== want) focusAt(want); };
    return html`<div class=${EM.cx('otp', error && 'err')} role="group" aria-label="Handover code">
      ${Array.from({ length }, (_, i) => html`<input key=${i} ref=${(el) => (refs.current[i] = el)} inputmode="numeric" autocomplete="one-time-code" aria-label=${'Digit ' + (i + 1)} value=${value[i] || ''} onFocus=${() => onFocus(i)} onInput=${(e) => onInput(e, i)} onKeyDown=${onKey} style=${error ? '' : value.length === length ? 'border-color:#1E7F4F' : ''} />`)}
    </div>`;
  };
  RJ.comp = (path) => { const r = EM.routes.find((x) => x.path === path); return r ? r.comp : () => null; };
  RJ.photoStamp = (p, i) => 'Photo ' + (i + 1) + ' · ' + p.ts;

  /* ---------- masked call */
  function CallSheet({ c, close }) {
    const [on, setOn] = useState(false); const [secs, setSecs] = useState(0);
    const [mute, setMute] = useState(false); const [spk, setSpk] = useState(false);
    EM.useTimeout(() => setOn(true), 2200);
    EM.useInterval(() => { if (on) setSecs((x) => x + 1); }, 1000);
    const end = () => { close(); EM.toast(on ? 'Call ended · ' + fmt.mmss(secs) : 'Call cancelled', { tone: 'info', sub: 'Logged on the job · both numbers stayed private' }); };
    const tog = (onv, set, icon, iconOff, label) => html`<button type="button" class="col center gap-6" style="border:0;background:none;cursor:pointer;color:var(--ink)" aria-pressed=${onv} onClick=${() => set(!onv)}>
      <span class="row center" style=${'width:56px;height:56px;border-radius:999px;' + (onv ? 'background:#212121;color:#fff' : 'background:var(--paper-alt)')}>${EM.icon(onv ? iconOff : icon, 22)}</span><span class="tiny strong">${label}</span></button>`;
    return html`<div class="modal-bd col gap-16" style="align-items:center;text-align:center;padding-top:18px">
        <div style="position:relative"><span class="ripple" style="inset:0;opacity:${on ? 0 : 1}"></span>${h(EM.Avatar, { name: c.name, size: 76, tone: 'ink' })}</div>
        <div class="col gap-4"><b class="h2">${c.name}</b><span class="small muted">${c.org} · ${RJ.maskPhone(c.phone)}</span></div>
        <span class=${'pill live ' + (on ? 'ok' : 'neutral')}>${on ? 'Connected · ' + fmt.mmss(secs) : 'Calling through EasyMove…'}</span>
        <div class="row gap-24">${tog(mute, setMute, 'mic', 'mic-off', mute ? 'Unmute' : 'Mute')}${tog(spk, setSpk, 'volume-2', 'volume-2', 'Speaker')}</div>
        <span class="tiny muted">Your number stays private. Calls are logged on the job in case of a dispute.</span>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-danger-solid" onClick=${end}>${EM.icon('phone-off', 18)}End call</button></div>`;
  }
  RJ.call = (c) => EM.sheet({ static: true, title: null, render: (close) => h(CallSheet, { c, close }) });

  /* ---------- chat */
  const QUICK = { p: ["I'm on the way.", "I've arrived at loading bay B.", 'Running about 5 minutes late.', 'Can someone help me load?'], s: ["I'm on the way.", "I've arrived. Coming up now.", 'Running about 5 minutes late.', 'Please come down to collect.'] };
  const REPLY = { 'Siti Rahman': 'Noted. The team is bringing the cartons to bay B.', 'Jason Lim': "Thanks! I'm at the front counter.", 'Mei Ling Ong': 'Ok, see you soon. I have the code ready.' };
  function ChatSheet({ c }) {
    const s = EM.useStore();
    const msgs = (s.chats && s.chats[c.key]) || [];
    const [txt, setTxt] = useState('');
    const end = useRef();
    useEffect(() => { if (end.current) end.current.scrollIntoView({ block: 'end' }); }, [msgs.length]);
    const send = (t) => {
      t = String(t || '').trim(); if (!t) return;
      EM.set((st) => { st.chats = st.chats || {}; (st.chats[c.key] = st.chats[c.key] || []).push({ me: true, text: t, at: EM.nowHM() }); });
      setTxt('');
      setTimeout(() => EM.set((st) => { (st.chats[c.key] = st.chats[c.key] || []).push({ me: false, text: REPLY[c.name] || 'Noted, thank you!', at: EM.nowHM() }); }), 1700);
    };
    const quick = /-p$/.test(c.key) ? QUICK.p : QUICK.s;
    return html`<div class="modal-bd col gap-8" style="min-height:240px;max-height:360px;background:var(--paper-alt);padding:14px 16px">
        ${msgs.length === 0 && html`<span class="tiny muted center-t" style="padding:16px 0">Messages stay with job ${RJ.GOLDEN}. ${RJ.first(c.name)} sees them in the EasyMove app.</span>`}
        ${msgs.map((m, i) => html`<div key=${i} class="col gap-2" style=${'max-width:80%;align-self:' + (m.me ? 'flex-end' : 'flex-start')}>
          <span style=${'padding:9px 12px;border-radius:14px;font-size:14px;line-height:19px;' + (m.me ? 'background:#212121;color:#fff;border-bottom-right-radius:4px' : 'background:#fff;border:1px solid var(--line);border-bottom-left-radius:4px')}>${m.text}</span>
          <span class="micro muted" style=${m.me ? 'text-align:right' : ''}>${m.at}${m.me ? ' · sent' : ''}</span></div>`)}
        <span ref=${end}></span>
      </div>
      <div class="col gap-8" style="padding:10px 16px 16px;border-top:1px solid var(--line)">
        <div class="chips scroll">${quick.map((q) => html`<button type="button" key=${q} class="chip sm" onClick=${() => send(q)}>${q}</button>`)}</div>
        <form class="row gap-8" onSubmit=${(e) => { e.preventDefault(); send(txt); }}>
          <input class="input" placeholder=${'Message ' + RJ.first(c.name)} aria-label="Message" value=${txt} onInput=${(e) => setTxt(e.target.value)} />
          <button type="submit" class="btn btn-primary btn-icon" aria-label="Send" disabled=${!txt.trim()}>${EM.icon('send-horizontal', 18)}</button>
        </form>
      </div>`;
  }
  RJ.chat = (c) => EM.sheet({ title: c.name, sub: c.org + ' · chat through EasyMove', render: (close) => h(ChatSheet, { c, close }) });

  /* ---------- job details sheet (back button on the map screens) */
  function JobSheet({ job, close }) {
    const s = EM.useStore(); const t = s.trip && s.trip.id === job.id ? s.trip : null;
    const fare = RJ.fare(job, t ? t.extras : []);
    const e = RD.earn(fare);
    const cancel = async () => {
      const why = await EM.confirm({ title: 'Cancel this job?', message: 'Cancelling after accepting counts against your quality score unless the reason is outside your control. Kopi Lane is matched with another rider.', input: { label: 'Reason', type: 'select', options: ['Vehicle breakdown', 'Accident or injury', 'Merchant asked me to cancel', 'Goods do not fit my vehicle', 'Personal emergency'] }, confirmLabel: 'Cancel job', cancelLabel: 'Keep the job', danger: true });
      if (why) { close(); EM.go(RJ.cancelTrip(why)); }
    };
    return html`<div class="modal-bd col gap-16">
        <${EM.RouteBlock} stops=${[{ name: job.pickup.name, address: job.pickup.address, kind: 'pickup', done: t && !!t.pickedAt }].concat(job.stops.map((st) => ({ name: st.name, address: st.address, n: st.n, done: t && t.stops[st.n] && /delivered|failed/.test(t.stops[st.n].status), meta: st.recipient + (st.pod === 'otp' ? ' · OTP handover' : ' · signature') })))} />
        <dl class="kv"><dt>Merchant</dt><dd>${job.merchant}</dd><dt>Items</dt><dd>${job.items} · ${job.weight}</dd><dt>Vehicle</dt><dd>${EM.vehicle(job.vehicle).full}</dd><dt>Add-on</dt><dd>${job.helper} helper</dd><dt>Distance</dt><dd>${fmt.km(job.km)}</dd><dt>Payment</dt><dd>Business order · no cash to collect</dd></dl>
        <${EM.Note} tone="neutral" icon="sticky-note" title="Note from Kopi Lane">${job.notes}</${EM.Note}>
        <${EM.Summary} rows=${job.fareLines.map((l) => [l[0], fmt.money(l[1])]).concat((t ? t.extras : []).filter((x) => x.status === 'approved').map((x) => [x.label, fmt.money(x.amount, { sign: true })])).concat([['Commission 16%', fmt.money(-e.commission)], ['Est. CPF worker share', fmt.money(-e.cpf)]])} total=${['You earn ≈', fmt.money(e.payout)]} />
      </div>
      <div class="modal-ft">
        <button type="button" class="btn btn-secondary" onClick=${() => close()}>Close</button>
        <a class="btn btn-ghost" href="#/incident" onClick=${() => close()}>${EM.icon('flag', 18)}Report a problem</a>
        ${t && !t.pickedAt && html`<button type="button" class="btn btn-ghost" style="color:var(--red-deep)" onClick=${cancel}>Cancel this job</button>`}
      </div>`;
  }
  RJ.jobSheet = (job) => EM.sheet({ title: 'Job ' + job.id, sub: job.merchant + ' · ' + EM.vehicle(job.vehicle).short, render: (close) => h(JobSheet, { job, close }) });

  /* ================================================================ presenter controls */
  EM.demoAction({ label: 'Send job offer EM-482913', sub: 'Push banner + red offer card, 15 s to accept', icon: 'bell-ring', run: () => {
    const s = EM.state();
    if (s.trip) { EM.toast('Finish the current job first', { tone: 'warn', sub: 'Use "Complete current step" to move it along.' }); EM.go(RD.tripHref(s.trip)); return; }
    if (!s.rider.online) RJ.goOnline();
    if ((EM.route() || {}).path !== '/online') EM.go('/online');
    setTimeout(() => RJ.sendOffer(RJ.GOLDEN), 350);
  } });
  EM.demoAction({ label: 'Skip to arrived at pickup', sub: 'Accepts the job if needed, waiting timer starts', icon: 'map-pin', run: () => {
    const s = EM.state();
    if (!s.rider.online) RJ.goOnline();
    if (!s.trip) RJ.accept(RJ.GOLDEN);
    const t = EM.state().trip;
    if (t.stage === 'pickup') { EM.go(RJ.arrive()); return; }
    EM.go('/trip/' + t.id + '/arrived');
  } });
  EM.demoAction({ label: 'Fast-forward waiting timer to 12 min', sub: '10 free minutes used, S$2.00 waiting fee due', icon: 'fast-forward', run: () => {
    const s = EM.state();
    if (!s.rider.online) RJ.goOnline();
    if (!s.trip) RJ.accept(RJ.GOLDEN);
    if (EM.state().trip.stage === 'pickup') RJ.arrive();
    if (!EM.state().trip.waitEnd) RJ.fastForward(722);
    EM.go('/trip/' + EM.state().trip.id + '/arrived');
  } });
  EM.demoAction({ label: 'Complete current step', sub: 'Online → offer → accept → arrive → load → deliver', icon: 'skip-forward', run: () => RJ.completeStep() });
  EM.demoAction({ label: 'Pause or resume the offer countdown', sub: 'Keeps the 15 s offer open while you talk', icon: 'pause', run: () => { const on = !(EM.state().jobsUi || {}).freeze; RJ.setFreeze(on); EM.toast(on ? 'Offer countdown paused' : 'Offer countdown running', { tone: 'info' }); } });
  EM.demoAction({ label: 'Replay job EM-482913', sub: 'Clears the trip and its earnings, back to online', icon: 'rotate-ccw', run: () => {
    EM.set((s) => { s.trip = null; s.lastTrip = null; s.history = s.history.filter((x) => x.id !== RJ.GOLDEN); s.offers.forEach((o) => { if (o.status === 'pending') o.status = 'cancelled'; }); s.rider.online = true; s.rider.onlineSince = EM.nowMins(); });
    EM.setClock('09:12'); EM.set((s) => { s.jobsUi.clock = 0; });
    EM.go('/online');
  } });
})();
