/* Admin & operations panel — shared sample data (deterministic). "Now" = Tue, 10 Nov 2026, 09:48.
   Entities used by more than one admin area live here: orders, riders, merchants, staff, alerts, kpis.
   Area-specific data is seeded in each area's _<area>.js file with EM.seed(). */
(function () {
  'use strict';
  const EM = window.EM;
  const G = EM.geo;
  const NOW = 9 * 60 + 48;

  /* ---------------- staff ---------------- */
  const STAFF = [
    { id: 'S-001', name: 'Daniel Koh', role: 'Ops manager', team: 'Operations', email: 'daniel.koh@easymove.sg', status: 'Active', mfa: true, last: 'Now' },
    { id: 'S-002', name: 'Grace Lim', role: 'Ops agent', team: 'Operations', email: 'grace.lim@easymove.sg', status: 'Active', mfa: true, last: '09:46' },
    { id: 'S-003', name: 'Hafiz Rahman', role: 'Dispatcher', team: 'Operations', email: 'hafiz.rahman@easymove.sg', status: 'Active', mfa: true, last: '09:47' },
    { id: 'S-004', name: 'Michelle Tan', role: 'Finance lead', team: 'Finance', email: 'michelle.tan@easymove.sg', status: 'Active', mfa: true, last: '09:31' },
    { id: 'S-005', name: 'Vikram Nair', role: 'Support lead', team: 'Support', email: 'vikram.nair@easymove.sg', status: 'Active', mfa: true, last: '09:40' },
    { id: 'S-006', name: 'Joyce Ong', role: 'Support agent', team: 'Support', email: 'joyce.ong@easymove.sg', status: 'Active', mfa: true, last: '09:44' },
    { id: 'S-007', name: 'Benjamin Lee', role: 'Compliance officer', team: 'Risk & compliance', email: 'benjamin.lee@easymove.sg', status: 'Active', mfa: true, last: '08:58' },
    { id: 'S-008', name: 'Sarah Chua', role: 'Super admin', team: 'Platform', email: 'sarah.chua@easymove.sg', status: 'Active', mfa: true, last: 'Yesterday' },
    { id: 'S-009', name: 'Kenneth Yeo', role: 'Pricing analyst', team: 'Commercial', email: 'kenneth.yeo@easymove.sg', status: 'Active', mfa: true, last: '09:12' },
    { id: 'S-010', name: 'Aisha Kamal', role: 'Rider ops', team: 'Rider operations', email: 'aisha.kamal@easymove.sg', status: 'Active', mfa: true, last: '09:38' },
    { id: 'S-011', name: 'Ryan Teo', role: 'Ops agent', team: 'Operations', email: 'ryan.teo@easymove.sg', status: 'Active', mfa: false, last: '2 days ago' },
    { id: 'S-012', name: 'Felicia Ho', role: 'Finance analyst', team: 'Finance', email: 'felicia.ho@easymove.sg', status: 'Invited', mfa: false, last: '—' },
  ];

  /* ---------------- merchants ---------------- */
  const MERCH = [
    ['M-1042', 'Kopi Lane Pte Ltd', '201912345K', 'F&B distribution', 'Tai Seng', 'Business', 'Net 30', 20000, 14756.65, 86, 6842.1, 'Active', '2024-03-15', 'Siti Rahman', 'Grace Lim'],
    ['M-1007', 'Greenleaf Grocers Pte Ltd', '201604112D', 'Grocery', 'Ubi', 'Enterprise', 'Net 30', 60000, 41220.4, 412, 28410.3, 'Active', '2023-01-09', 'Jonathan Goh', 'Grace Lim'],
    ['M-1013', 'Harbour Hardware Supplies', '200811290M', 'Building materials', 'Jurong Port', 'Enterprise', 'Net 30', 80000, 52310.0, 198, 39880.75, 'Active', '2023-02-20', 'Lim Boon Huat', 'Ryan Teo'],
    ['M-1019', 'Lumen Electronics Pte Ltd', '201733018W', 'Electronics retail', 'Kallang', 'Business', 'Net 30', 25000, 9875.2, 143, 9104.6, 'Active', '2023-05-02', 'Cheryl Ng', 'Grace Lim'],
    ['M-1022', 'Sakura Bento Kitchen', '201845771G', 'F&B', 'Bugis', 'Business', 'Net 15', 8000, 2140.8, 220, 3980.4, 'Active', '2023-06-18', 'Kenji Watanabe', 'Ryan Teo'],
    ['M-1026', 'Bloom & Co Florists', '201520994E', 'Florist', 'Orchard', 'Starter', 'Prepaid', 0, 0, 96, 1720.5, 'Active', '2023-07-30', 'Amanda Lee', '—'],
    ['M-1031', 'UrbanNest Furniture', '201902287R', 'Furniture retail', 'Toa Payoh', 'Business', 'Net 30', 30000, 27940.0, 61, 11260.0, 'On hold', '2023-08-14', 'Marcus Wee', 'Ryan Teo'],
    ['M-1034', 'Pristine Pharma Distributors', '200914562C', 'Healthcare', 'Changi Business Park', 'Enterprise', 'Net 30', 50000, 18760.9, 305, 21430.85, 'Active', '2023-09-01', 'Dr Kavitha Raj', 'Grace Lim'],
    ['M-1038', 'TechHub Components', '201811904H', 'Electronics B2B', 'Ang Mo Kio', 'Business', 'Net 30', 15000, 6120.0, 88, 5940.2, 'Active', '2023-10-11', 'Eugene Pang', 'Grace Lim'],
    ['M-1045', 'Marina Bakehouse', '202011876P', 'F&B', 'Marina Bay', 'Business', 'Net 15', 6000, 1980.35, 130, 2310.0, 'Active', '2024-04-02', 'Rachel Foo', 'Ryan Teo'],
    ['M-1049', 'Coastal Seafood Trading', '201433210A', 'Seafood wholesale', 'Senoko', 'Business', 'Net 30', 20000, 11200.0, 74, 8030.6, 'Active', '2024-05-21', 'Tan Ah Kow', 'Ryan Teo'],
    ['M-1052', 'Orchid Home Living', '201967401N', 'Home goods', 'Alexandra', 'Business', 'Net 30', 12000, 4310.4, 52, 3420.9, 'Active', '2024-06-07', 'Pauline Chan', 'Grace Lim'],
    ['M-1056', 'BuildRight Materials Pte Ltd', '201288741Z', 'Construction', 'Tuas', 'Enterprise', 'Net 45', 120000, 66410.0, 141, 47210.0, 'Active', '2024-06-30', 'Rajesh Kumar', 'Ryan Teo'],
    ['M-1060', 'SwiftParts Auto', '201755503F', 'Auto parts', 'Kaki Bukit', 'Business', 'Net 30', 10000, 3305.1, 97, 4120.75, 'Active', '2024-07-15', 'Alvin Seah', 'Grace Lim'],
    ['M-1063', 'Peranakan Pantry', '202103318B', 'F&B', 'Tanjong Pagar', 'Starter', 'Prepaid', 0, 0, 38, 642.4, 'Active', '2024-08-03', 'Nonya Lim', '—'],
    ['M-1067', 'Nimbus Print Studio', '201876650J', 'Printing', 'Paya Lebar', 'Business', 'Net 15', 5000, 4890.0, 45, 1980.0, 'On hold', '2024-08-19', 'Shawn Low', 'Ryan Teo'],
    ['M-1070', 'Evergreen Office Supplies', '200722145K', 'Office supplies', 'Defu', 'Business', 'Net 30', 18000, 7740.25, 119, 7310.4, 'Active', '2024-09-02', 'Irene Toh', 'Grace Lim'],
    ['M-1074', 'FitFuel Meal Prep', '202204417C', 'F&B', 'Novena', 'Starter', 'Prepaid', 0, 0, 164, 2205.6, 'Active', '2024-09-25', 'Jared Lim', '—'],
    ['M-1078', 'Maple Toys & Gifts', '201690032L', 'Retail', 'Serangoon', 'Business', 'Net 30', 8000, 2760.0, 41, 1890.0, 'Active', '2024-10-12', 'Wendy Koh', 'Ryan Teo'],
    ['M-1081', 'Sunrise Dairy Distributors', '200518834T', 'Dairy wholesale', 'Pioneer', 'Enterprise', 'Net 30', 45000, 23490.0, 266, 18960.0, 'Active', '2024-11-04', 'Victor Ang', 'Grace Lim'],
    ['M-1085', 'Kampong Fresh Produce', '202008771S', 'Grocery', 'Pasir Panjang', 'Business', 'Net 15', 10000, 5230.0, 102, 4460.2, 'Active', '2025-01-08', 'Hamid Yusof', 'Ryan Teo'],
    ['M-1088', 'Atlas Medical Supplies', '201944128M', 'Healthcare', 'Woodlands', 'Business', 'Net 30', 20000, 8840.5, 77, 6120.0, 'Active', '2025-02-14', 'Dr Melvin Sim', 'Grace Lim'],
    ['M-1091', 'Vertex Event Rentals', '201822967G', 'Events', 'Kallang', 'Business', 'Net 30', 15000, 2210.0, 23, 3010.0, 'Active', '2025-03-03', 'Natasha Yeo', 'Ryan Teo'],
    ['M-1094', 'Lighthouse Books', '202115560D', 'Retail', 'Bukit Merah', 'Starter', 'Prepaid', 0, 0, 29, 410.0, 'Active', '2025-04-22', 'Daniel Chia', '—'],
    ['M-1097', 'Silverline Kitchenware', '201733412X', 'Wholesale', 'Toh Guan', 'Business', 'Net 30', 15000, 6410.0, 58, 4980.3, 'Active', '2025-05-30', 'Fiona Lau', 'Grace Lim'],
    ['M-1102', 'Tiong Bahru Coffee Roasters', '202201908E', 'F&B', 'Bugis', 'Starter', 'Prepaid', 0, 0, 34, 512.6, 'Active', '2025-07-07', 'Ben Quek', '—'],
    ['M-1105', 'NovaBuild Interiors', '201988044R', 'Construction', 'Eunos', 'Business', 'Net 30', 25000, 9100.0, 33, 7440.0, 'Pending KYC', '2026-10-28', 'Kelvin Ho', 'Ryan Teo'],
    ['M-1108', 'PetPal Supplies', '202309915A', 'Retail', 'Hougang', 'Starter', 'Prepaid', 0, 0, 12, 188.0, 'Pending KYC', '2026-11-06', 'Joanne Sim', '—'],
    ['M-1110', 'BrightSpark Electrical', '201577230B', 'Trade services', 'Admiralty', 'Business', 'Net 30', 10000, 10240.0, 49, 3870.0, 'Suspended', '2025-08-18', 'Ganesh Pillai', 'Grace Lim'],
    ['M-1113', 'Golden Wok Catering', '201866721Q', 'Catering', 'Ubi', 'Business', 'Net 15', 7000, 1820.0, 67, 2240.5, 'Active', '2025-09-09', 'Alice Wong', 'Ryan Teo'],
  ].map(([id, name, uen, industry, area, plan, terms, limit, used, ordersMTD, gmvMTD, status, since, contact, am]) => ({
    id, name, uen, industry, area, zone: G.zoneOf(area), plan, terms, creditLimit: limit, creditUsed: used, ordersMTD, gmvMTD, status, since, contact, accountManager: am,
    email: contact.toLowerCase().replace(/^dr /, '').replace(/[^a-z]+/g, '.').replace(/\.$/, '') + '@' + name.toLowerCase().replace(/ pte ltd| & co|&/g, '').replace(/[^a-z]+/g, '') .slice(0, 16) + '.com.sg',
    phone: '+65 6' + (3000000 + ((parseInt(id.slice(2), 10) * 7919) % 6999999)).toString().slice(0, 3) + ' ' + String(1000 + ((parseInt(id.slice(2), 10) * 104729) % 8999)),
    onTime: id === 'M-1042' ? 97.7 : 92 + ((parseInt(id.slice(2), 10) * 37) % 70) / 10,
  }));

  /* ---------------- riders ---------------- */
  const r = EM.rng(4821);
  const VW = [['moto', 22], ['car', 20], ['open7', 4], ['open9', 4], ['open12', 4], ['open14', 4], ['open16', 2], ['open18', 1], ['open20', 1], ['cov7', 6], ['cov9', 8], ['cov12', 5], ['cov14', 4], ['cov16', 2], ['cov18', 2], ['cov23', 1], ['trl20', 1], ['trl40', 1]];
  const RIDER_AREAS = ['Tai Seng', 'Ubi', 'Paya Lebar', 'Jurong East', 'Tuas', 'Woodlands', 'Ang Mo Kio', 'Tampines', 'Bedok', 'Toa Payoh', 'Kallang', 'Sengkang', 'Punggol', 'Clementi', 'Pioneer', 'Kaki Bukit', 'Bukit Merah', 'Orchard', 'Raffles Place', 'Changi Business Park', 'Admiralty', 'Serangoon', 'Hougang', 'Alexandra'];
  const riders = [];
  const ahmad = {
    id: 'R-20418', name: 'Ahmad Faizal', phone: '+65 9123 4821', vehicle: 'cov9', plate: 'GBK 4821M', status: 'On a job', job: 'EM-482913', area: 'Tai Seng', zone: 'East', loc: [1.306, 103.8488],
    rating: 4.9, trips: 1240, quality: 96, completion: 98.4, acceptance: 91.2, cancels6m: 2, joined: '2022-06-14', residency: 'Singapore Citizen', dob: '1996-03-14', licence: 'Class 3',
    docsExpiring: 0, nextDocExpiry: '2027-01-31', weekEarnings: 523.92, onlineHrs: 11.5, flags: [], bank: 'DBS •• 4410',
  };
  riders.push(ahmad);
  const usedNames = new Set(['Ahmad Faizal']);
  for (let i = 0; i < 119; i++) {
    let name; do { name = EM.personName(r); } while (usedNames.has(name)); usedNames.add(name);
    const vehicle = r.weighted(VW);
    const status = i < 3 ? 'Suspended' : r.weighted([['On a job', 45], ['Online', 25], ['Offline', 30]]);
    const area = r.pick(RIDER_AREAS);
    const exp = i % 5 === 0 ? EM.addDays(EM.TODAY, r.int(3, 29)) : EM.addDays(EM.TODAY, r.int(45, 700));
    riders.push({
      id: 'R-' + (20000 + r.int(1, 999) * 1 + i * 97).toString().slice(0, 5), name, phone: EM.sgPhone(r), vehicle, plate: vehicle === 'moto' ? r.pick(['FBH', 'FBK', 'FBL', 'FBM', 'FBN']) + ' ' + r.int(1000, 9899) + r.pick(['A', 'C', 'D', 'E', 'G', 'H', 'J', 'K']) : EM.plate(r),
      status, job: null, area, zone: G.zoneOf(area), loc: G.near(area, 2.2, r),
      rating: r.float(4.4, 5.0, 1), trips: r.int(40, 3200), quality: status === 'Suspended' ? r.int(52, 68) : r.int(72, 99), completion: r.float(90, 99.8, 1), acceptance: r.float(70, 97, 1), cancels6m: r.int(0, 9),
      joined: EM.addDays('2026-11-10', -r.int(30, 1500)), residency: r.chance(0.82) ? 'Singapore Citizen' : 'Permanent Resident', dob: `19${r.int(70, 99)}-${String(r.int(1, 12)).padStart(2, '0')}-${String(r.int(1, 28)).padStart(2, '0')}`,
      licence: vehicle === 'moto' ? 'Class 2B' : ['open16', 'open18', 'open20', 'cov16', 'cov18', 'cov23'].includes(vehicle) ? 'Class 4' : vehicle.startsWith('trl') ? 'Class 5' : 'Class 3',
      docsExpiring: i % 5 === 0 ? 1 : 0, nextDocExpiry: exp, weekEarnings: status === 'Offline' ? r.float(0, 420) : r.float(120, 980), onlineHrs: r.float(0, 26, 1),
      flags: status === 'Suspended' ? ['Suspended pending review'] : [], bank: r.pick(['DBS', 'OCBC', 'UOB', 'POSB', 'Maybank']) + ' •• ' + r.int(1000, 9999),
    });
  }
  riders.forEach((x, i) => { if (riders.findIndex((y) => y.id === x.id) !== i) x.id = 'R-' + (21000 + i); });

  /* ---------------- orders (today) ---------------- */
  const merchByWeight = MERCH.filter((m) => m.status !== 'Suspended' && m.status !== 'Pending KYC');
  const PICK_AREAS = ['Tai Seng', 'Ubi', 'Jurong Port', 'Tuas', 'Pioneer', 'Changi Business Park', 'Kallang', 'Defu', 'Senoko', 'Kaki Bukit', 'Ang Mo Kio', 'Toh Guan', 'Paya Lebar', 'Alexandra', 'Woodlands', 'Loyang'];
  const DROP_AREAS = ['Raffles Place', 'Tanjong Pagar', 'Orchard', 'Bugis', 'Novena', 'Toa Payoh', 'Bishan', 'Tampines', 'Bedok', 'Jurong East', 'Clementi', 'Sengkang', 'Punggol', 'Serangoon', 'Hougang', 'Marina Bay', 'Bukit Merah', 'Woodlands', 'Admiralty', 'Paya Lebar', 'Kallang', 'Eunos', 'Chinatown', 'Alexandra'];
  const PERSONAL = ['Jasmine Teo', 'Kumar Rajan', 'Nur Syafiqah', 'Ethan Lim', 'Charlotte Ng', 'Wei Jie Tan', 'Haris Ibrahim', 'Megan Chua', 'Daryl Ong', 'Priya Menon', 'Kevin Goh', 'Siew Mei Lau'];
  const ro = EM.rng(482913);
  const orders = [];
  const ridersFor = (veh) => riders.filter((x) => x.vehicle === veh && x.status !== 'Suspended' && x.id !== 'R-20418');
  const mkOrder = (o) => {
    const stops = o.stops;
    const km = o.km || G.roadKm([o.pickup.area].concat(stops.map((s) => s.area)));
    const q = EM.quote({ vehicle: o.vehicle, km, drops: stops.length, cbd: stops.some((s) => G.isCBD(s.area)) || G.isCBD(o.pickup.area), helpers: o.helpers || 0 });
    return Object.assign({ km, fare: q.fare, total: q.total, gst: q.gst, fee: q.fee, payment: o.account === 'Personal' ? ro.pick(['Visa •• ' + ro.int(1000, 9999), 'PayNow', 'Mastercard •• ' + ro.int(1000, 9999)]) : 'Business credit', flags: [], events: [] }, o);
  };
  for (let i = 0; i < 186; i++) {
    const created = i < 14 ? ro.int(7 * 60, 9 * 60) : ro.weighted([[ro.int(6 * 60, 7 * 60), 10], [ro.int(7 * 60, 8 * 60), 25], [ro.int(8 * 60, 9 * 60), 35], [ro.int(9 * 60, NOW - 1), 30]]);
    const scheduled = i < 14;
    const pickupAt = scheduled ? ro.int(10 * 60 + 30, 17 * 60 + 30) : created;
    const personal = ro.chance(0.28);
    const m = personal ? null : ro.pick(merchByWeight);
    const vehicle = ro.weighted(VW);
    const pArea = m && ro.chance(0.7) ? m.area : ro.pick(PICK_AREAS);
    const nStops = ro.weighted([[1, 82], [2, 13], [3, 5]]);
    const stops = Array.from({ length: nStops }, () => { const a = ro.pick(DROP_AREAS.filter((x) => x !== pArea)); return { area: a, name: a, address: G.address(a, ro), recipient: EM.personName(ro), phone: EM.sgPhone(ro) }; });
    const age = NOW - created;
    let status;
    if (scheduled) status = 'Scheduled';
    else if (age > 95) status = ro.weighted([['Delivered', 93], ['Cancelled', 5], ['Failed', 2]]);
    else if (age > 50) status = ro.weighted([['Delivered', 55], ['In transit', 40], ['At pickup', 5]]);
    else if (age > 20) status = ro.weighted([['In transit', 55], ['At pickup', 25], ['Assigned', 20]]);
    else status = ro.weighted([['Assigned', 55], ['At pickup', 10], ['Matching', 35]]);
    const pool = ridersFor(vehicle);
    const rider = ['Matching', 'Scheduled', 'Cancelled'].includes(status) || !pool.length ? null : ro.pick(pool);
    orders.push(mkOrder({
      date: EM.TODAY, created: EM.fmt.hm(created), createdMins: created, pickupAt: EM.fmt.hm(pickupAt), service: scheduled ? 'Scheduled' : 'Now',
      merchantId: m ? m.id : null, merchant: m ? m.name : PERSONAL[i % PERSONAL.length], account: m ? 'Business' : 'Personal', bookedBy: m ? m.contact : PERSONAL[i % PERSONAL.length],
      vehicle, pickup: { area: pArea, name: m && pArea === m.area ? m.name.replace(/ Pte Ltd$/, '') + ' · ' + pArea : pArea, address: G.address(pArea, ro) }, stops, helpers: vehicle !== 'moto' && vehicle !== 'car' && ro.chance(0.2) ? 1 : 0,
      status, riderId: rider ? rider.id : null, zone: G.zoneOf(pArea), delayed: false,
      cancelReason: status === 'Cancelled' ? ro.pick(['Customer changed plans', 'Booked wrong vehicle', 'Rider no-show (reassigned)', 'Goods not ready']) : null,
    }));
  }
  orders.sort((a, b) => a.createdMins - b.createdMins);
  const used = new Set();
  orders.forEach((o) => { let id = 482913 + Math.round((o.createdMins - 552) * 2.13) + ro.int(-1, 1); while (used.has(id) || [482913, 482950, 482977].includes(id)) id++; used.add(id); o.id = 'EM-' + id; });

  /* the golden order + story orders */
  const golden = mkOrder({
    id: 'EM-482913', date: EM.TODAY, created: '09:12', createdMins: 552, pickupAt: '09:12', service: 'Now', merchantId: 'M-1042', merchant: 'Kopi Lane Pte Ltd', account: 'Business', bookedBy: 'Siti Rahman',
    department: 'Outlets', reference: 'PO-OUT-1107', vehicle: 'cov9', km: 14.2, helpers: 1,
    pickup: { area: 'Tai Seng', name: 'Central Kitchen', address: '18 Tai Seng Street, #03-02, Singapore 539775' },
    stops: [
      { area: 'Raffles Place', name: 'Raffles Place outlet', address: '6 Battery Road, #01-04, Singapore 049909', recipient: 'Jason Lim', phone: '+65 9734 1180', status: 'En route', pod: 'Signature' },
      { area: 'Tanjong Pagar', name: 'Tanjong Pagar outlet', address: '7 Wallich Street, #B1-12, Singapore 078884', recipient: 'Mei Ling Ong', phone: '+65 8821 4473', status: 'Pending', pod: 'OTP 4827' },
    ],
    items: 'Pastry cartons × 24 · about 180 kg', declared: 1200, notes: 'Use loading bay B. Call Jason on arrival.',
    status: 'In transit', riderId: 'R-20418', zone: 'East', progress: 0.42,
    extras: [{ label: 'Waiting time at pickup (12 min, 10 free)', amount: 2, requested: '09:41', approved: '09:42', by: 'Siti Rahman' }],
    events: [['09:12', 'Booked by Siti Rahman (Kopi Lane)'], ['09:13', 'Offered to 6 nearby riders'], ['09:14', 'Ahmad Faizal accepted'], ['09:31', 'Arrived at pickup'], ['09:41', 'Waiting time +S$2.00 requested'], ['09:42', 'Extra charge approved by Siti Rahman'], ['09:43', 'Picked up · 24 cartons, 2 photos']],
  });
  golden.total = EM.round2(golden.total + 2);
  const unmatched = mkOrder({
    id: 'EM-482977', date: EM.TODAY, created: '09:42', createdMins: 582, pickupAt: '09:42', service: 'Now', merchantId: 'M-1013', merchant: 'Harbour Hardware Supplies', account: 'Business', bookedBy: 'Lim Boon Huat',
    vehicle: 'open14', pickup: { area: 'Jurong Port', name: 'Jurong Port · Gate 3 (secured zone)', address: '37 Jurong Port Road, Gate 3, Singapore 619110' },
    stops: [{ area: 'Tuas', name: 'BuildRight Tuas yard', address: '12 Tuas Avenue 2, Singapore 639454', recipient: 'Rajesh Kumar', phone: '+65 9177 2045' }],
    status: 'Matching', riderId: null, zone: 'West', unmatchedMins: 6, flags: ['Secured zone pass needed'], events: [['09:42', 'Booked'], ['09:42', 'Offered to 4 riders · 0 accepted'], ['09:45', 'Radius widened to 8 km'], ['09:47', 'Escalated to needs-ops queue']],
  });
  const stationary = mkOrder({
    id: 'EM-482950', date: EM.TODAY, created: '09:25', createdMins: 565, pickupAt: '09:25', service: 'Now', merchantId: 'M-1019', merchant: 'Lumen Electronics Pte Ltd', account: 'Business', bookedBy: 'Cheryl Ng',
    vehicle: 'car', pickup: { area: 'Kallang', name: 'Lumen warehouse', address: '25 Kallang Way, #04-11, Singapore 349126' },
    stops: [{ area: 'Clementi', name: 'Lumen Clementi store', address: '3155 Commonwealth Avenue West, #02-18, Singapore 129588', recipient: 'Darren Toh', phone: '+65 9611 0387' }],
    status: 'In transit', riderId: riders[7].id, zone: 'Central', delayed: true, stationaryMins: 9, flags: ['Rider stationary 9 min on AYE'], progress: 0.58,
    events: [['09:25', 'Booked'], ['09:26', 'Rider accepted'], ['09:33', 'Picked up'], ['09:39', 'Rider stationary on Ayer Rajah Expressway']],
  });
  riders[7].status = 'On a job'; riders[7].loc = [1.2985, 103.79]; riders[7].vehicle = 'car';
  const karthik = riders.find((x) => x.vehicle === 'cov9' && x.id !== 'R-20418');
  if (karthik) Object.assign(karthik, { name: 'Karthik Pillai', plate: 'GBQ 8804S', rating: 4.8, trips: 977 });
  orders.push(golden, unmatched, stationary);

  /* flag unmatched + delayed counts to match the live KPIs (7 unmatched, 12 delayed) */
  const matching = orders.filter((o) => o.status === 'Matching' && o.id !== 'EM-482977');
  matching.forEach((o, i) => { o.unmatchedMins = Math.max(1, Math.round(NOW - o.createdMins)); if (i >= 6) { o.status = 'Assigned'; const pool = ridersFor(o.vehicle); o.riderId = pool.length ? pool[i % pool.length].id : riders[10].id; } });
  let need = 6 - orders.filter((o) => o.status === 'Matching' && o.id !== 'EM-482977').length;
  orders.filter((o) => o.status === 'Assigned' && o.createdMins > NOW - 8).slice(0, Math.max(0, need)).forEach((o) => { o.status = 'Matching'; o.riderId = null; o.unmatchedMins = Math.round(NOW - o.createdMins) || 1; });
  const UNM = [1, 2, 3, 3, 4, 8];
  orders.filter((o) => o.status === 'Matching' && o.id !== 'EM-482977').forEach((o, i) => { o.unmatchedMins = UNM[i % UNM.length]; o.createdMins = NOW - o.unmatchedMins; o.created = o.pickupAt = EM.fmt.hm(o.createdMins); o.events = []; });
  orders.filter((o) => o.status === 'Matching').forEach((o) => { if (o.unmatchedMins > 5) o.flags = (o.flags || []).concat(['Unmatched ' + o.unmatchedMins + ' min']); });
  const active = orders.filter((o) => ['At pickup', 'In transit'].includes(o.status) && o.id !== 'EM-482913');
  active.filter((o) => !o.delayed).slice(0, 11).forEach((o, i) => { o.delayed = true; o.flags = (o.flags || []).concat([o.status === 'At pickup' ? 'Waiting at pickup ' + (14 + i) + ' min' : 'ETA past SLA by ' + (6 + i) + ' min']); });
  orders.forEach((o) => {
    if (o.riderId && !['Delivered', 'Cancelled', 'Failed'].includes(o.status)) { const rd = riders.find((x) => x.id === o.riderId); if (rd) { rd.status = 'On a job'; rd.job = rd.job || o.id; } }
    if (o.progress == null) o.progress = o.status === 'In transit' ? 0.3 + ((parseInt(o.id.slice(3), 10) * 13) % 60) / 100 : o.status === 'Delivered' ? 1 : 0;
    if (!o.events.length) {
      const c = o.createdMins; const ev = [[EM.fmt.hm(c), 'Booked' + (o.bookedBy ? ' by ' + o.bookedBy : '')]];
      if (o.status === 'Scheduled') ev.push([EM.fmt.hm(c + 1), 'Scheduled for ' + o.pickupAt]);
      if (o.riderId) ev.push([EM.fmt.hm(c + 2), 'Rider accepted']);
      if (['At pickup', 'In transit', 'Delivered', 'Failed'].includes(o.status)) ev.push([EM.fmt.hm(c + 18), 'Arrived at pickup']);
      if (['In transit', 'Delivered', 'Failed'].includes(o.status)) ev.push([EM.fmt.hm(c + 24), 'Picked up']);
      if (o.status === 'Delivered') ev.push([EM.fmt.hm(c + 24 + Math.round(o.km * 2.6)), 'Delivered · proof captured']);
      if (o.status === 'Failed') ev.push([EM.fmt.hm(c + 24 + Math.round(o.km * 2.6)), 'Delivery failed · recipient unreachable']);
      if (o.status === 'Cancelled') ev.push([EM.fmt.hm(c + 4), 'Cancelled · ' + o.cancelReason]);
      o.events = ev;
    }
    o.eta = ['Assigned', 'At pickup', 'In transit'].includes(o.status) ? EM.fmt.hm(NOW + 6 + ((parseInt(o.id.slice(3), 10) * 7) % 34)) : null;
  });
  orders.sort((a, b) => b.createdMins - a.createdMins);

  /* a past order referenced by claim CLM-10293 */
  const claimOrder = mkOrder({
    id: 'EM-481776', date: '2026-11-06', created: '08:05', createdMins: 485, pickupAt: '08:05', service: 'Now', merchantId: 'M-1042', merchant: 'Kopi Lane Pte Ltd', account: 'Business', bookedBy: 'Siti Rahman', department: 'Outlets',
    vehicle: 'cov9', km: 9.6, pickup: { area: 'Tai Seng', name: 'Central Kitchen', address: '18 Tai Seng Street, #03-02, Singapore 539775' },
    stops: [{ area: 'Raffles Place', name: 'Raffles Place outlet', address: '6 Battery Road, #01-04, Singapore 049909', recipient: 'Jason Lim', phone: '+65 9734 1180', pod: 'Signature' }],
    status: 'Delivered', riderId: (riders.find((x) => x.vehicle === 'cov9' && x.id !== 'R-20418') || riders[12]).id, zone: 'East', progress: 1, items: 'Pastry cartons × 18', declared: 900,
    events: [['08:05', 'Booked by Siti Rahman'], ['08:07', 'Rider accepted'], ['08:26', 'Picked up · 18 cartons, 2 photos'], ['08:51', 'Delivered · signed by Jason Lim'], ['11:20', 'Claim CLM-10293 opened: 1 carton crushed']],
  });
  claimOrder.total = 118.8;
  orders.push(claimOrder);

  /* ---------------- alerts + KPIs ---------------- */
  const ALERTS = [
    { id: 'AL-1', tone: 'danger', icon: 'circle-alert', title: 'EM-482977 unmatched for 6 min', sub: '14ft open truck · pickup Jurong Port (secured zone)', href: '/orders/EM-482977', time: '09:48', kind: 'unmatched' },
    { id: 'AL-2', tone: 'danger', icon: 'octagon-pause', title: 'EM-482950: rider stationary 9 min', sub: 'Ayer Rajah Expressway · car · Lumen Electronics', href: '/orders/EM-482950', time: '09:48', kind: 'stationary' },
    { id: 'AL-3', tone: 'warn', icon: 'file-clock', title: '23 rider documents expire within 30 days', sub: 'Insurance, road tax and licences', href: '/compliance', time: '08:00', kind: 'docs' },
    { id: 'AL-4', tone: 'info', icon: 'user-plus', title: '38 rider applications pending', sub: '12 waiting more than 48 hours', href: '/riders/applications', time: '07:30', kind: 'applications' },
    { id: 'AL-5', tone: 'warn', icon: 'flame', title: 'East zone demand +34% vs last Tuesday', sub: 'Tai Seng, Ubi and Paya Lebar · 9 riders short', href: '/control-tower', time: '09:40', kind: 'demand' },
    { id: 'AL-6', tone: 'warn', icon: 'landmark', title: 'Payout batch PB-2026-W45 has 3 on hold', sub: 'Bank details failed validation', href: '/finance/payouts/PB-2026-W45', time: '08:15', kind: 'payout' },
  ];
  const KPIS = { ordersToday: 1284, scheduledLater: 64, activeNow: 186, unmatched: 7, delayed: 12, cancelled: 38, fulfilment: 96.8, matchMedianSecs: 102, matchP90Secs: 245, onTime: 94.1, onTimePickup: 95.6, ridersOnline: 412, ridersOnJob: 268, ridersIdle: 144, gmvToday: 58420 };

  EM.seed('staff', STAFF);
  EM.seed('me', { id: 'S-001', name: 'Daniel Koh', role: 'Ops manager', email: 'daniel.koh@easymove.sg' });
  EM.seed('merchants', MERCH);
  EM.seed('riders', riders);
  EM.seed('orders', orders);
  EM.seed('alerts', ALERTS);
  EM.seed('kpis', KPIS);
  EM.seed('audit', [
    { id: 'AU-90412', at: '09:47', date: EM.TODAY, actor: 'System', action: 'Escalated to needs-ops queue', target: 'EM-482977', detail: 'Unmatched > 5 min in secured zone' },
    { id: 'AU-90411', at: '09:42', date: EM.TODAY, actor: 'Siti Rahman (merchant)', action: 'Approved extra charge', target: 'EM-482913', detail: 'Waiting time +S$2.00' },
    { id: 'AU-90408', at: '09:31', date: EM.TODAY, actor: 'Michelle Tan', action: 'Opened CPF run for review', target: 'CPF-2026-10', detail: '1,906 platform workers' },
    { id: 'AU-90405', at: '09:12', date: EM.TODAY, actor: 'Kenneth Yeo', action: 'Edited surcharge', target: 'Zone · CBD', detail: 'Peak 17:00–20:00 kept at S$3.00' },
    { id: 'AU-90401', at: '08:58', date: EM.TODAY, actor: 'Benjamin Lee', action: 'Sent document reminders', target: '23 riders', detail: 'Expiring within 30 days' },
    { id: 'AU-90396', at: '08:15', date: EM.TODAY, actor: 'System', action: 'Payout batch prepared', target: 'PB-2026-W45', detail: '1,744 riders · S$1,206,880.40' },
    { id: 'AU-90390', at: '07:52', date: EM.TODAY, actor: 'Aisha Kamal', action: 'Approved rider application', target: 'APP-77102', detail: 'Covered truck 12ft' },
    { id: 'AU-90384', at: '07:30', date: EM.TODAY, actor: 'Joyce Ong', action: 'Issued goodwill credit', target: 'EM-482310', detail: 'S$10.00 · late pickup' },
    { id: 'AU-90377', at: '18:44', date: '2026-11-09', actor: 'Sarah Chua', action: 'Changed role', target: 'Ryan Teo', detail: 'Dispatcher → Ops agent' },
    { id: 'AU-90371', at: '17:20', date: '2026-11-09', actor: 'Vikram Nair', action: 'Closed claim', target: 'CLM-10288', detail: 'Rejected · no damage on POD photos' },
  ]);

  /* helpers available to every admin screen */
  const AD = (window.AD = window.AD || {});
  AD.NOW = NOW;
  AD.order = (id) => EM.state().orders.find((o) => o.id === id);
  AD.rider = (id) => EM.state().riders.find((x) => x.id === id);
  AD.merchant = (id) => EM.state().merchants.find((m) => m.id === id);
  AD.riderName = (id) => { const x = id && AD.rider(id); return x ? x.name : '—'; };
  AD.log = (action, target, detail) => EM.set((s) => { s.audit.unshift({ id: 'AU-' + (90413 + s.audit.length), at: EM.nowHM(), date: EM.TODAY, actor: s.me.name, action, target, detail: detail || '' }); });
  AD.ORDER_STATUSES = ['Scheduled', 'Matching', 'Assigned', 'At pickup', 'In transit', 'Delivered', 'Cancelled', 'Failed'];
})();
