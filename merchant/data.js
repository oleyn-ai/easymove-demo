/* Merchant (Kopi Lane Pte Ltd) — shared sample data. "Now" starts Tue, 10 Nov 2026, 09:20.
   Month to date (1–10 Nov): 86 deliveries · S$6,842.10 (Outlets 3,214.60 · Catering 2,108.30 · Operations 1,519.20).
   Area files (_booking.js, _account.js, _web.js) seed their own extra state with EM.seed(). */
(function () {
  'use strict';
  const EM = window.EM;
  const G = EM.geo;

  const PLACES = [
    { id: 'kitchen', name: 'Central Kitchen', area: 'Tai Seng', address: '18 Tai Seng Street, #03-02, Singapore 539775', contact: 'Siti Rahman', phone: '+65 9002 1188', kind: 'Pickup', notes: 'Use loading bay B.' },
    { id: 'raffles', name: 'Raffles Place outlet', area: 'Raffles Place', address: '6 Battery Road, #01-04, Singapore 049909', contact: 'Jason Lim', phone: '+65 9734 1180', kind: 'Outlet', notes: 'Call Jason on arrival.' },
    { id: 'tanjong', name: 'Tanjong Pagar outlet', area: 'Tanjong Pagar', address: '7 Wallich Street, #B1-12, Singapore 078884', contact: 'Mei Ling Ong', phone: '+65 8821 4473', kind: 'Outlet', notes: 'Basement loading, lift B.' },
    { id: 'orchard', name: 'Orchard outlet', area: 'Orchard', address: '238 Orchard Road, #B1-08, Singapore 238851', contact: 'Farah Ismail', phone: '+65 9188 2034', kind: 'Outlet', notes: 'Deliver before 10:00 via service road.' },
    { id: 'bugis', name: 'Bugis outlet', area: 'Bugis', address: '201 Victoria Street, #01-15, Singapore 188067', contact: 'Kelvin Ng', phone: '+65 8123 5590', kind: 'Outlet', notes: '' },
    { id: 'dairy', name: 'Sunrise Dairy depot', area: 'Pioneer', address: '21 Pioneer Road North, Singapore 628472', contact: 'Victor Ang', phone: '+65 6261 4410', kind: 'Supplier', notes: 'Cold chain. Bring insulated covers.' },
    { id: 'flour', name: 'Golden Grain flour depot', area: 'Jurong Port', address: '9 Jurong Port Road, Singapore 619092', contact: 'Desmond Lau', phone: '+65 6265 0921', kind: 'Supplier', notes: 'Port pass needed at Gate 2.' },
  ];
  const VENUES = [
    ['Marina Bay', 'Marina Bay office event', '10 Marina Boulevard, #22-01, Singapore 018983'], ['Changi Business Park', 'CBP conference catering', '2 Changi Business Park Avenue 1, #05-01, Singapore 486015'],
    ['Novena', 'Novena medical centre pantry', '10 Sinaran Drive, #03-01, Singapore 307506'], ['Jurong East', 'Jurong Gateway seminar', '3 Gateway Drive, #12-02, Singapore 608532'],
    ['Alexandra', 'Alexandra tech campus', '438 Alexandra Road, #08-00, Singapore 119958'], ['Kallang', 'Kallang sports hall event', '8 Stadium Walk, Singapore 397699'],
    ['Paya Lebar', 'Paya Lebar office catering', '60 Paya Lebar Road, #11-01, Singapore 409051'], ['Bukit Merah', 'Bukit Merah wedding lunch', '1 Bukit Merah Central, #02-10, Singapore 150001'],
  ];
  const TEAM = [
    { id: 'U-1', name: 'Siti Rahman', title: 'Operations Executive', role: 'Admin', dept: 'Outlets', email: 'siti.rahman@kopilane.sg', phone: '+65 9002 1188', status: 'Active', last: 'Now', limit: null, orders: 52 },
    { id: 'U-2', name: 'Marcus Tan', title: 'Operations Manager', role: 'Manager', dept: 'All departments', email: 'marcus.tan@kopilane.sg', phone: '+65 9334 7710', status: 'Active', last: 'Today 08:51', limit: null, orders: 9 },
    { id: 'U-3', name: 'Priya Nair', title: 'Finance Manager', role: 'Finance', dept: 'All departments', email: 'priya.nair@kopilane.sg', phone: '+65 9671 2045', status: 'Active', last: 'Yesterday', limit: null, orders: 0 },
    { id: 'U-4', name: 'Hui Min Tan', title: 'Catering Coordinator', role: 'Employee', dept: 'Catering', email: 'huimin.tan@kopilane.sg', phone: '+65 8722 9031', status: 'Active', last: 'Today 08:40', limit: 400, orders: 18 },
    { id: 'U-5', name: 'Daniel Wong', title: 'Outlet Supervisor', role: 'Employee', dept: 'Outlets', email: 'daniel.wong@kopilane.sg', phone: '+65 9411 6627', status: 'Active', last: 'Mon 9 Nov', limit: 300, orders: 4 },
    { id: 'U-6', name: 'Aisyah Kamal', title: 'Purchasing Executive', role: 'Employee', dept: 'Operations', email: 'aisyah.kamal@kopilane.sg', phone: '+65 8890 1453', status: 'Active', last: 'Today 07:58', limit: 500, orders: 3 },
    { id: 'U-7', name: 'Kelvin Lee', title: 'Area Manager', role: 'Manager', dept: 'Outlets', email: 'kelvin.lee@kopilane.sg', phone: '', status: 'Invited', last: '—', limit: null, orders: 0 },
  ];
  const DEPTS = [
    { id: 'Outlets', name: 'Outlets', budget: 4500, owner: 'Siti Rahman', code: 'OUT' },
    { id: 'Catering', name: 'Catering', budget: 3000, owner: 'Hui Min Tan', code: 'CAT' },
    { id: 'Operations', name: 'Operations', budget: 2500, owner: 'Aisyah Kamal', code: 'OPS' },
  ];
  const RIDERS = [
    { id: 'R-20418', name: 'Ahmad Faizal', vehicle: 'cov9', plate: 'GBK 4821M', rating: 4.9, trips: 1240 },
    { id: 'R-20577', name: 'Muhammad Hafiz', vehicle: 'cov7', plate: 'GBL 2290K', rating: 4.8, trips: 860 },
    { id: 'R-20833', name: 'Wei Ming Tan', vehicle: 'car', plate: 'SMK 4417T', rating: 4.9, trips: 2104 },
    { id: 'R-21040', name: 'Ravi Kumar', vehicle: 'open7', plate: 'GBM 7713D', rating: 4.7, trips: 645 },
    { id: 'R-21122', name: 'Jun Jie Lim', vehicle: 'moto', plate: 'FBK 3381H', rating: 4.9, trips: 3310 },
    { id: 'R-21288', name: 'Zulkifli Osman', vehicle: 'cov12', plate: 'GBN 1046B', rating: 4.8, trips: 1502 },
    { id: 'R-21301', name: 'Bryan Goh', vehicle: 'open9', plate: 'GBP 5520E', rating: 4.6, trips: 412 },
    { id: 'R-21415', name: 'Karthik Pillai', vehicle: 'cov9', plate: 'GBQ 8804S', rating: 4.8, trips: 977 },
  ];
  const riderFor = (veh, r) => { const m = RIDERS.filter((x) => x.vehicle === veh && x.id !== 'R-20418'); return m.length ? r.pick(m) : r.pick(RIDERS.slice(1)); };
  const place = (id) => PLACES.find((p) => p.id === id);
  const stopOf = (p, r, extra) => Object.assign({ name: p.name, area: p.area, address: p.address, recipient: p.contact, phone: p.phone, pod: 'signature', status: 'delivered' }, extra || {});

  /* build an order whose total is consistent with the indicative quote (residual cents shown as ERP charges) */
  function build(o, km, erp) {
    const drops = o.stops.length;
    const cbd = o.stops.some((s) => G.isCBD(s.area)) || G.isCBD(o.pickup.area);
    const q = EM.quote({ vehicle: o.vehicle, km, drops, cbd, helpers: o.helpers || 0, addons: o.addons || [] });
    const extras = (o.baseExtras || []).slice();
    if (erp) extras.push({ label: 'ERP and parking charges', amount: erp, status: 'approved', requested: o.time, approved: o.time, by: 'Auto' });
    return Object.assign(o, { km, quote: { lines: q.lines, fare: q.fare, fee: q.fee, gst: q.gst, total: q.total }, extras, total: EM.round2(q.total + EM.sum(extras.filter((x) => x.status === 'approved'), (x) => x.amount)) });
  }
  /* pick a whole-km distance (+ residual ERP cents) so the order totals exactly `target` */
  function fit(o, target, minK = 0, maxK = 60) {
    const t0 = build(o, 0.4).total;
    const per = EM.vehicle(o.vehicle).perKm;
    const room = EM.round2(target - t0);
    const k = Math.floor((room + 1e-9) / per);
    if (k < minK || k > maxK) return null;
    const erp = EM.round2(room - k * per);
    return build(o, k + 0.4, erp > 0.004 ? erp : 0);
  }

  const ITEMS = { Outlets: ['Pastry cartons', 'Bread crates', 'Chilled dessert boxes', 'Coffee bean sacks'], Catering: ['Catering trays', 'Buffet warmers and trays', 'Bento boxes', 'Beverage dispensers'], Operations: ['Flour sacks', 'Dairy crates', 'Packaging supplies', 'Kitchen equipment'] };
  const BOOKERS = { Outlets: ['Siti Rahman', 'Siti Rahman', 'Daniel Wong', 'Marcus Tan'], Catering: ['Hui Min Tan', 'Hui Min Tan', 'Siti Rahman'], Operations: ['Aisyah Kamal', 'Siti Rahman', 'Marcus Tan'] };
  const VEH = { Outlets: [['cov7', 3], ['cov9', 4], ['car', 2], ['moto', 1]], Catering: [['car', 2], ['cov7', 4], ['cov9', 3], ['cov12', 1]], Operations: [['open7', 3], ['open9', 1], ['cov9', 1], ['car', 3]] };
  const DAYS = ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08', '2026-11-09', '2026-11-10'];

  function genDept(dept, n, target, seed) {
    for (let attempt = 0; attempt < 400; attempt++) {
      const r = EM.rng(seed + attempt * 7919);
      const list = [];
      for (let i = 0; i < n; i++) {
        const date = i < 2 && dept !== 'Operations' ? '2026-11-10' : r.pick(DAYS.slice(0, 9));
        const t = date === '2026-11-10' ? r.int(6 * 60 + 30, 8 * 60 + 50) : r.int(6 * 60 + 30, 18 * 60);
        const vehicle = r.weighted(VEH[dept]);
        let pickup, stops;
        if (dept === 'Operations') { const sp = place(r.pick(['dairy', 'flour', 'dairy'])); pickup = { name: sp.name, area: sp.area, address: sp.address }; stops = [stopOf(place('kitchen'), r)]; }
        else if (dept === 'Outlets') { pickup = { name: 'Central Kitchen', area: 'Tai Seng', address: place('kitchen').address }; const k = r.weighted([[1, 6], [2, 3], [3, 1]]); stops = r.shuffle(['raffles', 'tanjong', 'orchard', 'bugis']).slice(0, k).map((id) => stopOf(place(id), r)); }
        else { pickup = { name: 'Central Kitchen', area: 'Tai Seng', address: place('kitchen').address }; const v = r.pick(VENUES); stops = [{ name: v[1], area: v[0], address: v[2], recipient: EM.personName(r), phone: EM.sgPhone(r), pod: 'photo', status: 'delivered' }]; }
        const helpers = !['moto', 'car'].includes(vehicle) && r.chance(0.3) ? 1 : 0;
        const rd = riderFor(vehicle, r);
        const qty = vehicle === 'moto' ? r.int(1, 4) : r.int(6, 36);
        const o = { date, time: EM.fmt.hm(t), bookedBy: r.pick(BOOKERS[dept]), department: dept, reference: dept.slice(0, 3).toUpperCase() === 'OUT' ? 'PO-OUT-' + r.int(1000, 1099) : dept === 'Catering' ? 'EVT-' + r.int(300, 399) : 'PO-OPS-' + r.int(500, 599),
          pickup, stops, vehicle, helpers, items: { desc: r.pick(ITEMS[dept]), qty, weight: vehicle === 'moto' ? r.int(3, 14) : r.int(40, 900) },
          payment: 'Business credit', stage: 'completed', stopsDone: stops.length, rider: rd, onTime: true, rating: r.weighted([[5, 8], [4, 2]]) };
        const km = Math.max(3, Math.round(G.roadKm([pickup.area].concat(stops.map((s) => s.area))))) + 0.4;
        list.push({ o, km, t });
      }
      const built = list.map((x) => build(x.o, x.km));
      const sum = EM.sum(built.slice(0, -1), (o) => o.total);
      const last = built[built.length - 1];
      let fitted = null;
      for (const veh of r.shuffle(VEH[dept].map((x) => x[0])).concat(['car', 'cov7', 'cov9', 'cov12', 'open9', 'cov14'])) {
        for (const hp of [0, 1]) {
          if (hp && ['moto', 'car'].includes(veh)) continue;
          last.vehicle = veh; last.helpers = hp; last.rider = riderFor(veh, r);
          fitted = fit(last, EM.round2(target - sum), 3, 38);
          if (fitted) break;
        }
        if (fitted) break;
      }
      if (!fitted) continue;
      built[built.length - 1] = fitted;
      const check = EM.round2(EM.sum(built, (o) => o.total));
      if (Math.abs(check - target) < 0.005) {
        built.forEach((o) => { const tm = EM.fmt.toMins(o.time); o.deliveredAt = EM.fmt.hm(tm + 25 + Math.round(o.km * 2.2) + (o.stops.length - 1) * 12); o.stops.forEach((s, i) => { s.deliveredAt = EM.fmt.hm(tm + 25 + Math.round(o.km * 2.2 * ((i + 1) / o.stops.length)) + i * 12); s.signedBy = s.pod === 'signature' ? s.recipient : null; });
          o.timeline = [[o.time, 'Booked by ' + o.bookedBy], [EM.fmt.hm(tm + 2), o.rider.name + ' accepted'], [EM.fmt.hm(tm + 20), 'Picked up']].concat(o.stops.map((s, i) => [s.deliveredAt, 'Stop ' + (i + 1) + ' delivered' + (s.signedBy ? ', signed by ' + s.signedBy : '')])).concat([[o.deliveredAt, 'Completed']]); });
        return built;
      }
    }
    throw new Error('could not build department ' + dept);
  }

  /* fixed story orders */
  const kitchen = { name: 'Central Kitchen', area: 'Tai Seng', address: place('kitchen').address, contact: 'Siti Rahman', phone: '+65 9002 1188', notes: 'Use loading bay B.' };
  const golden = build({
    id: 'EM-482913', date: '2026-11-10', time: '09:12', bookedBy: 'Siti Rahman', department: 'Outlets', reference: 'PO-OUT-1107', pickup: kitchen,
    stops: [stopOf(place('raffles'), null, { status: 'pending', pod: 'signature', notes: 'Call Jason on arrival.' }), stopOf(place('tanjong'), null, { status: 'pending', pod: 'otp', otp: '4827' })],
    vehicle: 'cov9', helpers: 1, items: { desc: 'Pastry cartons', qty: 24, weight: 180, declared: 1200, photo: true }, notes: 'Use loading bay B. Call Jason on arrival.',
    payment: 'Business credit', stage: 'accepted', stopsDone: 0, rider: RIDERS[0], onTime: true, golden: true, when: 'now',
    timeline: [['09:12', 'Booked by Siti Rahman'], ['09:13', 'Offered to 6 nearby riders'], ['09:14', 'Ahmad Faizal accepted']], eta: '09:31',
  }, 14.2);
  const fixed = {
    Outlets: [golden,
      fit({ id: 'EM-482961', date: '2026-11-10', time: '09:19', bookedBy: 'Daniel Wong', department: 'Outlets', reference: 'PO-OUT-1108', pickup: kitchen, stops: [stopOf(place('orchard'), null, { status: 'pending' }), stopOf(place('bugis'), null, { status: 'pending' })], vehicle: 'cov7', helpers: 1, items: { desc: 'Bread crates', qty: 16, weight: 140 }, payment: 'Business credit', stage: 'scheduled', when: 'scheduled', scheduledAt: '14:00', stopsDone: 0, rider: null, onTime: true, timeline: [['09:19', 'Scheduled by Daniel Wong for 14:00']] }, 117.8),
      fit({ id: 'EM-481776', date: '2026-11-06', time: '08:05', bookedBy: 'Siti Rahman', department: 'Outlets', reference: 'PO-OUT-1092', pickup: kitchen, stops: [stopOf(place('raffles'))], vehicle: 'cov9', helpers: 0, addons: ['door', 'cover'], items: { desc: 'Pastry cartons', qty: 18, weight: 135, declared: 900 }, payment: 'Business credit', stage: 'completed', stopsDone: 1, rider: RIDERS[7], onTime: true, claim: 'CLM-10293', deliveredAt: '08:51', timeline: [['08:05', 'Booked by Siti Rahman'], ['08:07', 'Karthik Pillai accepted'], ['08:26', 'Picked up · 18 cartons, 2 photos'], ['08:51', 'Stop 1 delivered, signed by Jason Lim'], ['08:51', 'Completed'], ['11:20', 'Claim CLM-10293 opened']] }, 118.8),
    ],
    Catering: [
      fit({ id: 'EM-482940', date: '2026-11-10', time: '09:16', bookedBy: 'Hui Min Tan', department: 'Catering', reference: 'EVT-412', pickup: kitchen, stops: [{ name: 'Paya Lebar office catering', area: 'Paya Lebar', address: '60 Paya Lebar Road, #11-01, Singapore 409051', recipient: 'Grace Chan', phone: '+65 9120 4471', pod: 'photo', status: 'pending' }], vehicle: 'car', helpers: 0, addons: ['door'], items: { desc: 'Catering trays', qty: 8, weight: 35 }, payment: 'Business credit', stage: 'accepted', when: 'now', stopsDone: 0, rider: RIDERS[2], onTime: true, eta: '09:33', timeline: [['09:16', 'Booked by Hui Min Tan'], ['09:17', 'Wei Ming Tan accepted']] }, 46.2),
      fit({ id: 'EM-482871', date: '2026-11-10', time: '07:52', bookedBy: 'Hui Min Tan', department: 'Catering', reference: 'EVT-409', pickup: kitchen, stops: [{ name: 'Catering client · Kallang', area: 'Kallang', address: '8 Stadium Walk, Singapore 397699', recipient: 'Ryan Lee', phone: '+65 9001 7720', pod: 'photo', status: 'delivered', deliveredAt: '08:40' }], vehicle: 'car', helpers: 0, items: { desc: 'Bento boxes', qty: 40, weight: 22 }, payment: 'Business credit', stage: 'completed', stopsDone: 1, rider: RIDERS[2], onTime: true, deliveredAt: '08:40', timeline: [['07:52', 'Booked by Hui Min Tan'], ['07:53', 'Wei Ming Tan accepted'], ['08:14', 'Picked up'], ['08:40', 'Completed']] }, 31.4),
    ],
    Operations: [
      fit({ id: 'EM-482955', date: '2026-11-10', time: '09:17', bookedBy: 'Aisyah Kamal', department: 'Operations', reference: 'PO-OPS-588', pickup: { name: 'Golden Grain flour depot', area: 'Jurong Port', address: place('flour').address }, stops: [stopOf(place('kitchen'), null, { status: 'pending' })], vehicle: 'open7', helpers: 0, items: { desc: 'Flour sacks', qty: 30, weight: 750 }, payment: 'Business credit', stage: 'matching', when: 'now', stopsDone: 0, rider: null, onTime: true, timeline: [['09:17', 'Booked by Aisyah Kamal'], ['09:17', 'Offered to nearby riders']] }, 71.3),
      fit({ id: 'EM-481702', date: '2026-11-05', time: '10:30', bookedBy: 'Aisyah Kamal', department: 'Operations', reference: 'PO-OPS-571', pickup: { name: 'Sunrise Dairy depot', area: 'Pioneer', address: place('dairy').address }, stops: [stopOf(place('tanjong'))], vehicle: 'open7', helpers: 0, items: { desc: 'Dairy crates', qty: 20, weight: 420 }, payment: 'Business credit', stage: 'completed', stopsDone: 1, rider: RIDERS[3], onTime: true, deliveredAt: '11:34', timeline: [['10:30', 'Booked by Aisyah Kamal'], ['10:32', 'Ravi Kumar accepted'], ['10:55', 'Picked up'], ['11:34', 'Completed']] }, 71.3),
    ],
  };
  /* totals match the design at load (golden at S$138.35); approving its S$2.00 waiting fee during the demo adds to them */
  const TARGET = { Outlets: 3214.6, Catering: 2108.3, Operations: 1519.2 };
  const COUNT = { Outlets: 40, Catering: 26, Operations: 20 };
  let orders = [];
  Object.keys(TARGET).forEach((d, di) => {
    const fx = fixed[d];
    const fxSum = EM.sum(fx, (o) => o.total);
    const gen = genDept(d, COUNT[d] - fx.length, EM.round2(TARGET[d] - fxSum), 1100 + di * 31);
    orders = orders.concat(fx, gen);
  });
  /* IDs for generated orders, roughly in time order; two late deliveries; two cancellations */
  const gen = orders.filter((o) => !o.id).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  gen.forEach((o, i) => { o.id = 'EM-' + (480900 + Math.round(i * 22.3) + (i % 3)); });
  gen.forEach((o) => { if (['EM-481776', 'EM-481702'].includes(o.id)) o.id = 'EM-48' + (Number(o.id.slice(5)) + 1); });
  gen[17].onTime = false; gen[52].onTime = false;
  const cancel = (id, base, reason, date, time) => Object.assign(EM.clone(base), { id, date, time, stage: 'cancelled', stopsDone: 0, total: 0, cancelReason: reason, onTime: null, rating: null, extras: [], rider: null, deliveredAt: null,
    stops: base.stops.map((s) => Object.assign({}, s, { status: 'pending', deliveredAt: null, signedBy: null })), timeline: [[time, 'Booked by ' + base.bookedBy], [EM.fmt.hm(EM.fmt.toMins(time) + 3), 'Cancelled · ' + reason + ' · no fee']] });
  orders.push(cancel('EM-481488', gen[30], 'Booked the wrong vehicle', '2026-11-04', '15:10'), cancel('EM-482377', gen[60], 'Event moved to tomorrow', '2026-11-08', '11:42'));
  orders.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

  EM.seed('company', { name: 'Kopi Lane Pte Ltd', short: 'Kopi Lane', uen: '201912345K', verified: true, type: 'Business account', terms: 'Net 30', industry: 'F&B distribution', address: '18 Tai Seng Street, #03-02, Singapore 539775', billingEmail: 'finance@kopilane.sg', since: '2024-03-15', gstReg: 'M90-1234567-K' });
  EM.seed('user', { id: 'U-1', name: 'Siti Rahman', first: 'Siti', role: 'Admin', title: 'Operations Executive', phone: '+65 9002 1188', email: 'siti.rahman@kopilane.sg', signedIn: true });
  EM.seed('credit', { limit: 20000, unpaidInvoice: 7914.55, terms: 'Net 30' });
  EM.seed('team', TEAM);
  EM.seed('departments', DEPTS);
  EM.seed('places', PLACES);
  EM.seed('riders', RIDERS);
  EM.seed('orders', orders);
  EM.seed('invoices', [
    { id: 'INV-2026-10-0042', month: 'October 2026', period: '1–31 Oct 2026', issued: '2026-11-01', due: '2026-12-01', deliveries: 98, amount: 7914.55, fees: 49.0, gst: 4.41, status: 'Unpaid', paidOn: null },
    { id: 'INV-2026-09-0038', month: 'September 2026', period: '1–30 Sep 2026', issued: '2026-10-01', due: '2026-10-31', deliveries: 101, amount: 8120.4, fees: 50.5, gst: 4.55, status: 'Paid', paidOn: '2026-10-27' },
    { id: 'INV-2026-08-0035', month: 'August 2026', period: '1–31 Aug 2026', issued: '2026-09-01', due: '2026-10-01', deliveries: 93, amount: 7402.1, fees: 46.5, gst: 4.19, status: 'Paid', paidOn: '2026-09-29' },
    { id: 'INV-2026-07-0031', month: 'July 2026', period: '1–31 Jul 2026', issued: '2026-08-01', due: '2026-08-31', deliveries: 88, amount: 6988.75, fees: 44.0, gst: 3.96, status: 'Paid', paidOn: '2026-08-28' },
    { id: 'INV-2026-06-0027', month: 'June 2026', period: '1–30 Jun 2026', issued: '2026-07-01', due: '2026-07-31', deliveries: 91, amount: 7215.3, fees: 45.5, gst: 4.1, status: 'Paid', paidOn: '2026-07-30' },
    { id: 'INV-2026-05-0024', month: 'May 2026', period: '1–31 May 2026', issued: '2026-06-01', due: '2026-07-01', deliveries: 84, amount: 6640.0, fees: 42.0, gst: 3.78, status: 'Paid', paidOn: '2026-06-26' },
  ]);
  EM.seed('claims', [
    { id: 'CLM-10293', order: 'EM-481776', type: 'Damaged goods', summary: '1 carton crushed', detail: 'One pastry carton arrived crushed at the Raffles Place outlet. Contents unsellable.', amount: 50.0, status: 'In review', opened: '2026-11-06', openedAt: '11:20', decideBy: '2026-11-13', evidence: ['Pickup photo 1', 'Pickup photo 2', 'Drop-off photo', 'Your photo of the carton'], timeline: [['Fri 6 Nov, 11:20', 'Claim submitted by Siti Rahman'], ['Fri 6 Nov, 11:21', 'Pickup and drop-off photos attached automatically'], ['Mon 9 Nov, 10:05', 'Assigned to the claims team (Joyce Ong)'], ['By Fri 13 Nov', 'Decision']] },
    { id: 'CLM-10241', order: 'EM-479802', type: 'Late delivery', summary: 'Arrived 42 min after the quoted time', detail: 'Catering setup started late.', amount: 20.0, status: 'Resolved · S$20.00 credited', opened: '2026-10-21', openedAt: '13:02', decideBy: '2026-10-28', resolved: '2026-10-24', evidence: ['Trip timeline'], timeline: [['Wed 21 Oct, 13:02', 'Claim submitted by Hui Min Tan'], ['Sat 24 Oct, 16:40', 'Approved · S$20.00 credit on the October statement']] },
  ]);
  EM.seed('payments', [
    { id: 'credit', label: 'Business credit · Net 30', sub: 'Billed on the monthly statement', icon: 'building-2', default: true },
    { id: 'visa', label: 'Visa •• 4242', sub: 'Charged only when a rider accepts', icon: 'credit-card' },
    { id: 'paynow', label: 'PayNow', sub: 'Scan to pay after a rider accepts', icon: 'qr-code' },
  ]);
  EM.seed('notifications', [
    { id: 'N-5', unread: true, icon: 'truck', title: 'Ahmad Faizal accepted EM-482913', body: 'On the way to Central Kitchen · ETA 09:31', time: '09:14', date: '2026-11-10', href: '/app/orders/EM-482913/track' },
    { id: 'N-4', unread: false, icon: 'shield-alert', title: 'Claim CLM-10293 is in review', body: 'We will decide by Fri, 13 Nov.', time: '10:05', date: '2026-11-09', href: '/app/claims/CLM-10293' },
    { id: 'N-3', unread: false, icon: 'file-text', title: 'October statement issued', body: 'INV-2026-10-0042 · S$7,914.55 · due 1 Dec', time: '08:00', date: '2026-11-01', href: '/app/billing' },
  ]);
  EM.seed('chats', {
    'EM-482913': [
      { from: 'system', text: 'Chat is connected through EasyMove. Phone numbers stay private.', time: '09:14' },
      { from: 'rider', text: 'Hi, this is Ahmad. On my way to Central Kitchen, about 17 min.', time: '09:15' },
    ],
  });
})();
