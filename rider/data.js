/* Rider app — shared sample data. Rider Ahmad Faizal, golden job EM-482913. "Now" starts Tue, 10 Nov 2026, 09:10.
   Area files (_onboarding.js, _jobs.js) seed their own extra state with EM.seed(). */
(function () {
  'use strict';
  const EM = window.EM;
  const RD = (window.RD = window.RD || {});

  /* Earnings maths (commission 16%; CPF worker share 13% on net earnings after the 60% fixed expense deduction).
     RD.earn(137.80) → payout 109.73 (offer estimate); RD.earn(139.80) → payout 111.32 (after +S$2.00 waiting fee). */
  RD.COMMISSION = 0.16; RD.CPF_RATE = 0.13; RD.EXPENSE_DEDUCTION = 0.6;
  RD.earn = (gross) => {
    const commission = EM.round2(gross * RD.COMMISSION);
    const earnings = EM.round2(gross - commission);
    const net = EM.round2(earnings * (1 - RD.EXPENSE_DEDUCTION));
    const cpf = EM.round2(net * RD.CPF_RATE);
    return { gross: EM.round2(gross), commission, earnings, net, cpf, payout: EM.round2(earnings - cpf) };
  };

  EM.seed('rider', {
    id: 'R-20418', name: 'Ahmad Faizal', first: 'Ahmad', phone: '+65 9123 4821', email: 'ahmad.faizal@gmail.com', dob: '1996-03-14', residency: 'Singapore Citizen',
    nric: 'S••••821F', address: 'Blk 512 Tampines Central 1, #08-214, Singapore 520512', myinfo: true, joined: '2022-06-14',
    vehicle: { type: 'cov9', plate: 'GBK 4821M', make: 'Isuzu NLR 85 (box)', colour: 'White', unladen: 2180, mlw: 4500, insurance: 'Commercial policy · expires 30 Jun 2027', insuranceExpiry: '2027-06-30', roadTaxExpiry: '2027-01-31' },
    licence: { cls: 'Class 3', expiry: '2031-03-14' },
    rating: 4.9, trips: 1240, quality: 96, completion: 98.4, acceptance: 91.2, onTime: 97.1, cancels6m: 2,
    online: false, onlineSince: null, onlineMinsBefore: 0, selfieAt: null,
    filters: { zones: ['Central', 'East'], vehicles: ['cov9'], minFare: 40, maxPickupKm: 6, scheduled: true, helperJobs: true, multiStop: true },
    bank: { name: 'DBS', acct: '••• 4410', holder: 'AHMAD FAIZAL' }, paynow: '+65 9123 4821',
    settings: { language: 'English', offerSound: true, vibration: true, promos: false, nightMode: false, navApp: 'Google Maps' },
    emergency: { name: 'Nur Aisyah', relation: 'Spouse', phone: '+65 9876 1203' },
  });

  /* Jobs known to the app: golden offer + this week's history + job board (scheduled). */
  const golden = {
    id: 'EM-482913', type: 'Now', merchant: 'Kopi Lane Pte Ltd', vehicle: 'cov9', km: 14.2, pickupKm: 1.8, pickupMins: 6, helper: 1, multiStop: true,
    items: 'Pastry cartons × 24', weight: 'about 180 kg', declared: 1200, notes: 'Use loading bay B. Call Jason on arrival.',
    pickup: { name: 'Central Kitchen', area: 'Tai Seng', address: '18 Tai Seng Street, #03-02, Singapore 539775', contact: 'Siti Rahman', phone: '+65 9002 1188', notes: 'Use loading bay B.' },
    stops: [
      { n: 1, name: 'Raffles Place outlet', area: 'Raffles Place', address: '6 Battery Road, #01-04, Singapore 049909', recipient: 'Jason Lim', phone: '+65 9734 1180', pod: 'signature', notes: 'Call Jason on arrival.' },
      { n: 2, name: 'Tanjong Pagar outlet', area: 'Tanjong Pagar', address: '7 Wallich Street, #B1-12, Singapore 078884', recipient: 'Mei Ling Ong', phone: '+65 8821 4473', pod: 'otp', otp: '4827' },
    ],
    fare: 137.8, fareLines: [['Base fare (Covered 9ft)', 85], ['Distance 14.2 km', 9.8], ['Extra stop × 1', 10], ['CBD surcharge', 3], ['Helper × 1', 30]],
    route: 'GOLDEN', expiresIn: 15, status: 'Offered',
  };
  EM.seed('jobs', [golden]);
  EM.seed('history', [
    { id: 'EM-482610', date: '2026-11-10', time: '07:35', merchant: 'Evergreen Office Supplies', from: 'Defu', to: 'Raffles Place', vehicle: 'cov9', km: 11.6, gross: 118.4, payout: 92.3, stops: 1, rating: 5 },
    { id: 'EM-482188', date: '2026-11-09', time: '15:40', merchant: 'Orchid Home Living', from: 'Alexandra', to: 'Punggol', vehicle: 'cov9', km: 24.1, gross: 155.4, payout: 121.15, stops: 1, rating: 5 },
    { id: 'EM-482044', date: '2026-11-09', time: '11:05', merchant: 'Lumen Electronics Pte Ltd', from: 'Kallang', to: 'Jurong East', vehicle: 'cov9', km: 19.3, gross: 144.65, payout: 112.75, stops: 2, rating: 4 },
    { id: 'EM-481902', date: '2026-11-09', time: '08:20', merchant: 'Greenleaf Grocers Pte Ltd', from: 'Ubi', to: 'Bedok', vehicle: 'cov9', km: 8.9, gross: 110.85, payout: 86.4, stops: 3, rating: 5 },
    { id: 'EM-481655', date: '2026-11-07', time: '13:10', merchant: 'Sunrise Dairy Distributors', from: 'Pioneer', to: 'Tampines', vehicle: 'cov9', km: 33.8, gross: 172.6, payout: 134.55, stops: 1, rating: 5 },
    { id: 'EM-481520', date: '2026-11-07', time: '09:02', merchant: 'Kopi Lane Pte Ltd', from: 'Tai Seng', to: 'Orchard', vehicle: 'cov9', km: 10.2, gross: 116.3, payout: 90.65, stops: 2, rating: 5 },
    { id: 'EM-481344', date: '2026-11-06', time: '16:25', merchant: 'Vertex Event Rentals', from: 'Kallang', to: 'Marina Bay', vehicle: 'cov9', km: 6.4, gross: 101.2, payout: 78.9, stops: 1, rating: 5 },
    { id: 'EM-481207', date: '2026-11-06', time: '10:48', merchant: 'Harbour Hardware Supplies', from: 'Jurong Port', to: 'Clementi', vehicle: 'cov9', km: 9.8, gross: 108.6, payout: 84.65, stops: 1, rating: 4 },
  ]);
  /* Weekly payouts (paid each Wednesday for the week ending Sunday) */
  EM.seed('payouts', [
    { id: 'PO-2026-W45', week: '2 – 8 Nov', payDate: '2026-11-11', amount: 1312.4, jobs: 17, status: 'Scheduled' },
    { id: 'PO-2026-W44', week: '26 Oct – 1 Nov', payDate: '2026-11-04', amount: 1486.2, jobs: 19, status: 'Paid' },
    { id: 'PO-2026-W43', week: '19 – 25 Oct', payDate: '2026-10-28', amount: 1392.75, jobs: 18, status: 'Paid' },
    { id: 'PO-2026-W42', week: '12 – 18 Oct', payDate: '2026-10-21', amount: 1205.6, jobs: 15, status: 'Paid' },
    { id: 'PO-2026-W41', week: '5 – 11 Oct', payDate: '2026-10-14', amount: 1544.1, jobs: 20, status: 'Paid' },
    { id: 'PO-2026-W40', week: '28 Sep – 4 Oct', payDate: '2026-10-07', amount: 1318.9, jobs: 17, status: 'Paid' },
  ]);
  EM.seed('slips', [
    { month: '2026-10', label: 'October 2026', jobs: 52, gross: 5420.0, net: 2168.0, cpfWorker: 281.84, cpfOperator: 151.76, issued: '2026-11-01' },
    { month: '2026-09', label: 'September 2026', jobs: 49, gross: 5106.4, net: 2042.56, cpfWorker: 265.53, cpfOperator: 142.98, issued: '2026-10-01' },
    { month: '2026-08', label: 'August 2026', jobs: 55, gross: 5688.2, net: 2275.28, cpfWorker: 295.79, cpfOperator: 159.27, issued: '2026-09-01' },
  ]);
  EM.seed('inbox', [
    { id: 'IN-9', unread: true, kind: 'money', icon: 'landmark', title: 'Payout on Wed, 11 Nov', body: 'S$1,312.40 for 2 to 8 Nov will be paid to DBS ••• 4410.', date: '2026-11-10', time: '08:00' },
    { id: 'IN-8', unread: false, kind: 'docs', icon: 'file-clock', title: 'Road tax renews on 31 Jan 2027', body: 'Renew early so you stay online. Upload the new road tax disc in Documents.', date: '2026-11-09', time: '18:30' },
    { id: 'IN-7', unread: false, kind: 'money', icon: 'file-text', title: 'October earnings slip is ready', body: '52 jobs · gross earnings S$5,420.00 · CPF worker share S$281.84.', date: '2026-11-01', time: '09:00' },
    { id: 'IN-6', unread: false, kind: 'promo', icon: 'sparkles', title: 'Weekend peak bonus', body: 'Complete 8 trucks jobs from Fri 13 to Sun 15 Nov and earn S$40 extra.', date: '2026-11-06', time: '12:00' },
    { id: 'IN-5', unread: false, kind: 'support', icon: 'scale', title: 'Your appeal was reviewed', body: 'The cancellation on 18 Oct was removed from your quality score.', date: '2026-10-28', time: '15:12' },
    { id: 'IN-4', unread: false, kind: 'safety', icon: 'cloud-rain', title: 'Wet weather this week', body: 'Allow extra braking distance on the PIE and AYE. Secure tarps on open decks.', date: '2026-10-25', time: '07:00' },
  ]);
  EM.seed('documents', [
    { id: 'nric', name: 'NRIC', sub: 'From Singpass Myinfo', status: 'Verified', expiry: null, kind: 'id' },
    { id: 'licence', name: 'Driving licence · Class 3', sub: 'Valid to 14 Mar 2031', status: 'Valid', expiry: '2031-03-14', kind: 'licence' },
    { id: 'logcard', name: 'Vehicle log card · GBK 4821M', sub: 'Covered 9ft · unladen 2,180 kg', status: 'Verified', expiry: null, kind: 'paper' },
    { id: 'insurance', name: 'Commercial vehicle insurance', sub: 'Expires 30 Jun 2027', status: 'Valid', expiry: '2027-06-30', kind: 'paper' },
    { id: 'roadtax', name: 'Road tax', sub: 'Expires 31 Jan 2027', status: 'Valid', expiry: '2027-01-31', kind: 'paper' },
    { id: 'inspection', name: 'LTA vehicle inspection', sub: 'Passed 12 Jul 2026 · next due Jul 2027', status: 'Valid', expiry: '2027-07-12', kind: 'paper' },
  ]);
  EM.seed('performance', {
    score: 96, completion: 98.4, acceptance: 91.2, onTime: 97.1, rating: 4.9, cancels6m: 2, ratingsCount: 1104,
    trend: [91, 92, 94, 93, 95, 96, 96],
    trendLabels: ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'],
    compliments: [['Careful with goods', 214], ['On time', 188], ['Friendly', 151], ['Great communication', 97]],
    events: [
      { id: 'EV-3', date: '2026-10-18', title: 'Cancelled after accepting', sub: 'EM-479880 · vehicle breakdown on KJE', effect: '−1 point', status: 'Removed on appeal', appealable: false },
      { id: 'EV-2', date: '2026-09-02', title: 'Cancelled after accepting', sub: 'EM-471204 · family emergency', effect: '−1 point', status: 'Counted', appealable: true },
      { id: 'EV-1', date: '2026-08-21', title: 'Low rating (2 stars)', sub: 'EM-468551 · "Late to pickup"', effect: '−0.5 point', status: 'Counted', appealable: true },
    ],
  });

  RD.job = (id) => EM.state().jobs.find((j) => j.id === id) || EM.state().jobs[0];
  RD.weekJobs = () => EM.state().history.filter((h) => h.date >= '2026-11-09');
  RD.unread = () => EM.state().inbox.filter((m) => m.unread).length;
})();
