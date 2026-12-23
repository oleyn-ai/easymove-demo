/* Rider area helpers (_onboarding.js) — join flow (O01–O09), safety (S01–S02), performance & me (P01–P05).
   Exposes window.RO. Seeds: signup (applicant draft, separate from s.rider), appeals, incidents, sos, sosLog,
   riderVehicles, and a few extra inbox messages. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const fmt = EM.fmt;
  const RO = (window.RO = window.RO || {});

  /* ------------------------------------------------------------ small styles the kit doesn't have */
  try {
    const st = document.createElement('style');
    st.setAttribute('data-ro', '');
    st.textContent = [
      '.ro-clamp2{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
      '.ro-radio{width:22px;height:22px;border-radius:999px;border:1.5px solid #616161;background:#fff;flex:none;display:flex;align-items:center;justify-content:center;color:#fff}',
      '.option-card.on .ro-radio{background:var(--red);border-color:var(--red)}',
      '.option-card.on .ro-oname{color:var(--red-deep)}',
      '.option-card.ok{border-color:var(--ok);background:var(--ok-bg)}',
      '.option-card.bad{border-color:var(--red-deep);background:var(--danger-bg)}',
      '.option-card:disabled{cursor:default}',
      '.ro-scan{position:absolute;left:14%;right:14%;height:3px;border-radius:3px;background:linear-gradient(90deg,transparent,#5FD39A,transparent);box-shadow:0 0 12px #5FD39A;animation:ro-scan 1.4s ease-in-out infinite alternate}',
      '@keyframes ro-scan{from{top:14%}to{top:82%}}',
      '.ro-acc{border-top:1px solid var(--line)}',
      '.ro-acc>button{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;padding:10px 0;border:0;background:none;text-align:left;font-weight:600;font-size:14px;cursor:pointer;color:var(--ink)}',
      '.ro-acc>button svg{transition:transform .2s}',
      '.ro-acc>button[aria-expanded=true] svg.chev{transform:rotate(180deg)}',
      '.ro-sos{position:relative;width:184px;height:184px;border-radius:999px;border:0;background:var(--red);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;cursor:pointer;box-shadow:0 18px 40px -14px rgba(196,24,30,.75);touch-action:none;user-select:none;-webkit-user-select:none;transition:transform .15s}',
      '.ro-sos.holding{transform:scale(.96);background:var(--red-deep)}',
      '.ro-tile{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:14px;border:1px solid var(--line);border-radius:14px;background:#fff;text-align:left;cursor:pointer;min-height:96px;color:var(--ink)}',
      '.ro-tile:hover{border-color:#BDBDBD}',
      '.ro-tile.on{border-color:var(--red);background:var(--red-tint)}',
      '.ro-tile.on .ro-tico{background:#fff;color:var(--red-deep)}',
      '.ro-tico{width:36px;height:36px;border-radius:10px;background:var(--paper-alt);display:flex;align-items:center;justify-content:center;color:var(--ink)}',
      '.ro-sel{position:absolute;right:6px;top:6px;width:22px;height:22px;border-radius:999px;background:var(--red);color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 2px #fff}',
      '.ro-range{width:100%;accent-color:var(--red)}',
      '.ro-otp-box{width:48px;height:56px;border:1.5px solid var(--line);border-radius:12px;display:flex;align-items:center;justify-content:center;font-family:var(--sora);font-size:22px;font-weight:700;background:#fff;transition:border-color .15s,box-shadow .15s}',
      '.ro-otp-box.on{border-color:var(--red);box-shadow:0 0 0 3px var(--red-tint)}',
      '.otp.err .ro-otp-box{border-color:var(--red-deep)}',
      '.ro-caret{display:block;width:2px;height:26px;background:var(--ink);animation:em-pulse 1s infinite}',
      '.ro-ripple{position:absolute;border-radius:999px;border:2px solid var(--red);animation:ro-ripple 2.2s ease-out infinite;pointer-events:none}',
      '@keyframes ro-ripple{0%{transform:scale(.86);opacity:.7}100%{transform:scale(1.22);opacity:0}}',
      '.ro-x{position:absolute;right:4px;top:4px;width:24px;height:24px;border-radius:999px;border:0;background:rgba(0,0,0,.6);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}',
    ].join('\n');
    document.head.appendChild(st);
  } catch (e) { /* styles are cosmetic */ }

  /* ------------------------------------------------------------ seeds */
  RO.blankSignup = () => ({
    status: 'draft', ref: null, submittedAt: null, submittedHM: null, approvedAt: null,
    phone: '', phoneVerified: false,
    group: null, vehicleId: null, licence: null,
    myinfo: null, myinfoOk: false,
    vehicle: { plate: '', make: '', unladen: '', mlw: '', cc: '', fromMyinfo: false },
    rented: false, docs: {},
    selfie: null, selfieOk: false,
    training: { done: [], quiz: null },
    payout: { method: 'paynow', bank: '', acct: '' },
    agree: { terms: false, pdpa: false }, signName: '', signed: false, readAgreement: false,
  });
  EM.seed('signup', RO.blankSignup());

  EM.seed('appeals', [
    { id: 'AP-2088', eventId: 'EV-3', order: 'EM-479880', title: 'Cancelled after accepting', eventDate: '2026-10-18', reason: 'Vehicle breakdown',
      text: 'Engine warning light came on along the KJE and the truck lost power. I stopped on the shoulder and called a tow truck, so I had to cancel.',
      evidence: ['Tow truck receipt', 'Photo of the dashboard warning'], submitted: '2026-10-19', status: 'Upheld', decided: '2026-10-28',
      outcome: 'Breakdown confirmed by the tow receipt. The cancellation was removed from your quality score.' },
    { id: 'AP-1964', eventId: null, order: 'EM-447210', title: 'Low rating (2 stars)', eventDate: '2026-04-22', reason: 'Delay caused by the merchant',
      text: 'The goods were not ready when I arrived. I waited 25 minutes at pickup.', evidence: ['Location history'], submitted: '2026-04-23', status: 'Not upheld', decided: '2026-04-27',
      outcome: 'Trip data showed the pickup was on time but the drop-off was 40 minutes late without an update to the recipient, so the rating stays.' },
  ]);

  EM.seed('incidents', [
    { id: 'INC-2207', type: 'Vehicle breakdown', date: '2026-10-18', time: '14:32', where: 'KJE towards BKE, near exit 4', order: 'EM-479880',
      injured: false, severity: null, desc: 'Engine warning light and loss of power. Stopped on the shoulder with hazard lights on and called a tow truck.',
      photos: [3, 7], witnesses: [], police: '', status: 'Closed', closed: '2026-10-20', note: 'Tow receipt received. Linked to appeal AP-2088.' },
  ]);

  EM.seed('sos', { active: false, id: null, startedHM: null, startedAt: null, shareContact: true, sharedTrip: false, calls: [] });
  EM.seed('sosLog', [
    { id: 'SOS-0112', date: '2026-08-03', time: '21:14', where: 'PIE towards Changi, near Toa Payoh exit', order: null, status: 'Cancelled', ended: '21:15', note: 'Cancelled after 40 s. You told the safety team you were safe.' },
  ]);

  EM.seed('riderVehicles', (s) => [
    { id: 'VH-1', type: s.rider.vehicle.type, plate: s.rider.vehicle.plate, make: s.rider.vehicle.make, unladen: s.rider.vehicle.unladen, status: 'Verified' },
    { id: 'VH-2', type: 'car', plate: 'SLA 3381H', make: 'Toyota Corolla Axio wagon', unladen: 1180, status: 'Verified' },
  ]);

  /* Extra inbox messages so the inbox reads full (data.js keeps its own six). */
  EM.seed('inbox', (s) => (s.inbox || []).concat([
    { id: 'IN-33', unread: false, kind: 'support', icon: 'file-pen', title: 'Platform work agreement updated', body: "We've updated the platform work agreement from 1 Dec 2026. Read what's changed.", date: '2026-11-06', time: '09:30', action: { label: "Read what's changed", legal: 'agreement' } },
    { id: 'IN-32', unread: false, kind: 'money', icon: 'circle-check', title: 'Payout sent', body: 'S$1,486.20 for 26 Oct to 1 Nov is in your DBS account ••• 4410.', date: '2026-11-04', time: '10:05' },
    { id: 'IN-31', unread: false, kind: 'promo', icon: 'gift', title: 'Refer a rider, you both get S$100', body: 'Share code AHMAD4821. You both get S$100 when they finish 20 jobs in their first 60 days.', date: '2026-10-20', time: '12:00' },
  ]));

  /* ------------------------------------------------------------ generic helpers */
  RO.copy = (text, label) => {
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(() => {}); } catch (e) { /* ignore */ }
    EM.toast((label || 'Copied') + ' copied', { tone: 'success', sub: text });
  };
  RO.nextId = (prefix, list, start) => {
    const nums = (list || []).map((x) => Number(String(x.id || '').replace(/\D/g, ''))).filter((n) => !isNaN(n));
    return prefix + String(Math.max(start || 0, ...nums) + 1).padStart(4, '0');
  };
  RO.addInbox = (m) => EM.set((s) => { s.inbox.unshift(Object.assign({ id: 'IN-' + EM.uid('').slice(0, 5), unread: true, date: EM.TODAY, time: EM.nowHM() }, m)); });

  /* phones: +65, 8 digits, mobile starts with 8 or 9 */
  RO.digits = (v) => String(v || '').replace(/^\s*\+?65\s*/, '').replace(/\D/g, '');
  RO.mobileErr = (v) => { const d = RO.digits(v); if (!d) return 'Enter a mobile number'; if (d.length !== 8) return 'Enter 8 digits, like 8123 4567'; if (!/^[89]/.test(d)) return 'Singapore mobile numbers start with 8 or 9'; return null; };
  RO.fmtPhone = (v) => { const d = RO.digits(v); return '+65 ' + d.slice(0, 4) + (d.length > 4 ? ' ' + d.slice(4, 8) : ''); };
  RO.groupPhone = (d) => (d.length > 4 ? d.slice(0, 4) + ' ' + d.slice(4, 8) : d);

  /* plates: prefix letters, 1–4 digits, checksum letter (e.g. GBK 4821M) */
  RO.normPlate = (v) => { const c = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); const m = c.match(/^([A-Z]{1,3})(\d{1,4})([A-Z])$/); return m ? m[1] + ' ' + m[2] + m[3] : null; };
  RO.plateErr = (v) => { if (!String(v || '').trim()) return 'Enter your vehicle number'; return RO.normPlate(v) ? null : 'Use the format on your log card, like GBK 4821M'; };

  /* banks and account number lengths */
  RO.BANKS = [
    { id: 'DBS', name: 'DBS Bank', len: [10] }, { id: 'POSB', name: 'POSB', len: [9] }, { id: 'OCBC', name: 'OCBC Bank', len: [10, 12] },
    { id: 'UOB', name: 'UOB', len: [10] }, { id: 'Maybank', name: 'Maybank', len: [11] }, { id: 'StanChart', name: 'Standard Chartered', len: [10] },
    { id: 'HSBC', name: 'HSBC', len: [9, 12] }, { id: 'Citibank', name: 'Citibank', len: [10] }, { id: 'CIMB', name: 'CIMB Bank', len: [10] },
  ];
  RO.bank = (id) => RO.BANKS.find((b) => b.id === id || b.name === id) || null;
  RO.acctErr = (bankId, v) => {
    const b = RO.bank(bankId); const d = String(v || '').replace(/[\s-]/g, '');
    if (!b) return 'Choose your bank first';
    if (!d) return 'Enter your account number';
    if (/\D/.test(d)) return 'Use numbers only';
    if (!b.len.includes(d.length)) return b.name + ' account numbers have ' + b.len.join(' or ') + ' digits';
    return null;
  };
  RO.maskAcct = (v) => '••• ' + String(v || '').replace(/\D/g, '').slice(-4);

  /* ------------------------------------------------------------ licence ↔ vehicle rules (Singapore) */
  RO.CLASSES = [
    { id: 'Class 2B', sub: 'Motorcycles up to 200 cc' },
    { id: 'Class 3', sub: 'Cars and goods vehicles up to 2,500 kg unladen' },
    { id: 'Class 4', sub: 'Heavy goods vehicles over 2,500 kg unladen' },
    { id: 'Class 5', sub: 'Heavy vehicles with trailers, including prime movers' },
  ];
  const COVERS = { 'Class 2B': ['Class 2B'], 'Class 3': ['Class 3'], 'Class 4': ['Class 3', 'Class 4'], 'Class 5': ['Class 3', 'Class 4', 'Class 5'] };
  /* typical unladen weight per size, used until the real log card weight is entered (O05) */
  RO.TYPICAL_UNLADEN = { car: 1250, open7: 1650, open9: 2150, open12: 2900, open14: 3500, open16: 4300, open18: 5600, open20: 7400, cov7: 1750, cov9: 2180, cov12: 3000, cov14: 3600, cov16: 4500, cov18: 5800, cov23: 8400, trl20: 7900, trl40: 8900 };
  RO.needFor = (vehicleId, unladen) => {
    const v = EM.vehicle(vehicleId);
    if (v.id === 'moto') return 'Class 2B';
    if (v.group === 'trailer') return 'Class 5';
    const w = Number(unladen) || RO.TYPICAL_UNLADEN[v.id] || 0;
    return w <= 2500 ? 'Class 3' : 'Class 4';
  };
  RO.vLabel = (id) => { const v = EM.vehicle(id); return v.group === 'light' ? v.name : v.groupName + ' ' + v.name.split(' · ')[0]; };
  /* → { state: 'ok'|'fail'|'unknown', need, title, text } */
  RO.licenceCheck = ({ vehicleId, licence, unladen, cc }) => {
    if (!vehicleId) return { state: 'unknown', need: null, title: null, text: "We'll check your licence class against your vehicle." };
    const v = EM.vehicle(vehicleId);
    const real = Number(unladen) > 0;
    const need = RO.needFor(vehicleId, unladen);
    if (!licence) return { state: 'unknown', need, title: 'You need ' + need, text: 'Choose your licence class and we will check it against your vehicle.' };
    if (v.id === 'moto') {
      if (licence !== 'Class 2B') return { state: 'fail', need, title: 'You need a motorcycle licence', text: licence + ' does not cover motorcycles. You need Class 2B or higher to deliver by motorcycle.' };
      if (Number(cc) > 200) return { state: 'fail', need: 'Class 2A', title: 'Engine too large for Class 2B', text: 'Class 2B covers motorcycles up to 200 cc. Yours is ' + fmt.num(cc) + ' cc, so you need Class 2A.' };
      return { state: 'ok', need, title: 'Licence check passed', text: 'Class 2B covers motorcycles up to 200 cc' + (Number(cc) > 0 ? '. Yours is ' + fmt.num(cc) + ' cc.' : '.') };
    }
    if (licence === 'Class 2B') return { state: 'fail', need, title: 'You need ' + need, text: 'Class 2B is for motorcycles only. A ' + RO.vLabel(vehicleId).toLowerCase() + ' needs ' + need + '.' };
    const ok = COVERS[licence].includes(need);
    const w = Number(unladen) || RO.TYPICAL_UNLADEN[v.id];
    const wTxt = fmt.kg(w);
    const noun = v.id === 'car' ? 'car' : v.group === 'trailer' ? 'trailer' : 'truck';
    if (v.group === 'trailer') return ok
      ? { state: 'ok', need, title: 'Licence check passed', text: 'Class 5 covers heavy vehicles with trailers, including your ' + v.name.split(' · ')[0] + ' trailer.' }
      : { state: 'fail', need, title: 'You need Class 5', text: licence + ' does not cover trailers. Prime movers with trailers need a Class 5 licence.' };
    if (ok) {
      if (licence === 'Class 3') return { state: 'ok', need, title: 'Licence check passed', text: 'Class 3 covers goods vehicles up to 2,500 kg unladen. ' + (real ? 'Your ' + noun + ' is ' + wTxt + '.' : 'A typical ' + RO.vLabel(vehicleId).toLowerCase() + ' is about ' + wTxt + '.') };
      return { state: 'ok', need, title: 'Licence check passed', text: licence + ' covers goods vehicles over 2,500 kg unladen. ' + (real ? 'Your ' + noun + ' is ' + wTxt + '.' : 'A typical ' + RO.vLabel(vehicleId).toLowerCase() + ' is about ' + wTxt + '.') };
    }
    return { state: 'fail', need, title: 'You need ' + need, text: 'Class 3 covers goods vehicles up to 2,500 kg unladen. ' + (real ? 'Your ' + noun + ' is ' + wTxt : 'A typical ' + RO.vLabel(vehicleId).toLowerCase() + ' is about ' + wTxt) + ', so you need a Class 4 licence.' };
  };
  RO.CheckNote = ({ check }) => {
    const tone = check.state === 'ok' ? 'ok' : check.state === 'fail' ? 'danger' : 'info';
    return h(EM.Note, { tone, title: check.title, icon: check.state === 'ok' ? 'circle-check' : check.state === 'fail' ? 'circle-x' : 'id-card' }, check.text);
  };

  /* ------------------------------------------------------------ Myinfo (simulated) */
  RO.myinfoFor = (s) => {
    const r = s.rider; const sg = s.signup;
    return {
      name: r.name, nric: r.nric, dob: r.dob, sex: 'Male', nationality: 'Singaporean', residency: r.residency, address: r.address,
      licence: sg.licence && sg.licence !== 'Class 2B' ? sg.licence : sg.licence || r.licence.cls, licenceExpiry: r.licence.expiry, suspension: 'None',
      mobile: sg.phone || r.phone, retrievedHM: EM.nowHM(),
      vehicle: { plate: r.vehicle.plate, make: r.vehicle.make, unladen: r.vehicle.unladen, mlw: r.vehicle.mlw, roadTaxExpiry: r.vehicle.roadTaxExpiry, type: 'Goods vehicle (box body)' },
    };
  };
  RO.cpfApplies = (mi) => !!mi && /citizen|permanent/i.test(mi.residency) && mi.dob >= '1995-01-01';

  /* ------------------------------------------------------------ join flow progress */
  RO.SIGNUP_STEPS = [
    { n: 1, path: '/signup/phone', label: 'Mobile number', done: (sg) => sg.phoneVerified },
    { n: 2, path: '/signup/vehicle', label: 'Vehicle type', done: (sg) => !!sg.vehicleId && !!sg.licence },
    { n: 3, path: '/signup/myinfo', label: 'Myinfo details', done: (sg) => sg.myinfoOk },
    { n: 4, path: '/signup/documents', label: 'Vehicle and documents', done: (sg) => RO.docsComplete(sg) },
    { n: 5, path: '/signup/selfie', label: 'Selfie check', done: (sg) => sg.selfieOk },
    { n: 6, path: '/signup/training', label: 'Training and quiz', done: (sg) => sg.training.done.length >= 4 && !!(sg.training.quiz && sg.training.quiz.passed) },
    { n: 7, path: '/signup/agreement', label: 'Agreement and payout', done: (sg) => sg.status !== 'draft' },
  ];
  RO.resumeStep = (sg) => RO.SIGNUP_STEPS.find((st) => !st.done(sg)) || null;
  RO.resumePath = (sg) => (sg.status !== 'draft' ? '/signup/status' : (RO.resumeStep(sg) || RO.SIGNUP_STEPS[0]).path);
  RO.DOC_TYPES = {
    logcard: { name: 'Vehicle log card', sub: 'LTA vehicle registration document', expiry: false, icon: 'file-text' },
    insurance: { name: 'Commercial vehicle insurance', sub: 'Certificate of insurance for goods carried for hire', expiry: true, icon: 'shield-check' },
    roadtax: { name: 'Road tax', sub: 'Current road tax for this vehicle', expiry: true, icon: 'receipt' },
    rental: { name: 'Rental agreement', sub: 'Signed agreement with the rental company', expiry: true, icon: 'file-pen' },
    authorisation: { name: "Owner's authorisation", sub: 'Letter allowing you to use the vehicle for deliveries', expiry: false, icon: 'file-check' },
  };
  RO.docIds = (sg) => ['logcard', 'insurance', 'roadtax'].concat(sg.rented ? ['rental', 'authorisation'] : []);
  RO.expiryErr = (iso, required) => { if (!iso) return required ? 'Enter the expiry date' : null; if (iso <= EM.TODAY) return 'This document has expired. Upload a current one.'; return null; };
  RO.docsComplete = (sg) => {
    const v = sg.vehicle || {};
    const moto = sg.vehicleId === 'moto';
    if (RO.plateErr(v.plate) || !String(v.make || '').trim()) return false;
    if (moto ? !(Number(v.cc) > 0) : !(Number(v.unladen) > 0 && Number(v.mlw) > Number(v.unladen))) return false;
    if (RO.licenceCheck({ vehicleId: sg.vehicleId || 'cov9', licence: (sg.myinfo && sg.myinfo.licence) || sg.licence || 'Class 3', unladen: v.unladen, cc: v.cc }).state !== 'ok') return false;
    return RO.docIds(sg).every((id) => { const d = sg.docs[id]; return d && d.seed != null && !RO.expiryErr(d.expiry, RO.DOC_TYPES[id].expiry); });
  };

  /* Signup header: title, "Step n of 7" and the progress bar (EM.Steps) */
  RO.Head = ({ title, step, back }) => html`<div style="flex:none;background:#fff;border-bottom:1px solid var(--line);position:relative;z-index:5">
    <header class="scr-top" style="border-bottom:0;padding-right:20px">
      <button type="button" class="back" aria-label="Back" onClick=${() => EM.back(back)}>${EM.icon('chevron-left', 26)}</button>
      <div class="ttl"><b>${title}</b></div>
      ${step ? html`<span class="tiny strong muted nowrap">Step ${step} of 7</span>` : null}
    </header>
    ${step ? html`<div style="padding:0 20px 12px">${h(EM.Steps, { n: 7, i: step })}</div>` : null}
  </div>`;

  /* Circular progress ring (SVG) */
  RO.Ring = ({ size = 120, stroke = 10, value = 0, max = 100, color = '#1E7F4F', track = '#F2F2F2', children, label }) => {
    const r = (size - stroke) / 2; const c = 2 * Math.PI * r; const off = c * (1 - EM.clamp(value / max, 0, 1));
    return html`<div role=${label ? 'img' : undefined} aria-label=${label} style=${`position:relative;width:${size}px;height:${size}px;flex:none`}>
      <svg width=${size} height=${size} viewBox=${`0 0 ${size} ${size}`} style="display:block;transform:rotate(-90deg)" aria-hidden="true">
        <circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke=${track} stroke-width=${stroke} />
        <circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke=${color} stroke-width=${stroke} stroke-linecap="round" stroke-dasharray=${c} stroke-dashoffset=${off} />
      </svg>
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center">${children}</div>
    </div>`;
  };

  /* OTP entry. Workaround for EM.Otp (its onFocus reads a stale value when onInput moves focus, so digits land in the
     wrong boxes): one real numeric input sits over six display boxes, so typing, paste and backspace all just work. */
  RO.Otp = ({ length = 6, value = '', onChange, autoFocus, error }) => {
    const ref = EM.useRef();
    const [focus, setFocus] = useState(false);
    EM.useEffect(() => { if (autoFocus && ref.current) { try { ref.current.focus({ preventScroll: true }); } catch (e) { /* ignore */ } } }, []);
    const at = Math.min(value.length, length - 1);
    return html`<div class=${EM.cx('otp', error && 'err')} style="position:relative">
      ${Array.from({ length }, (_, i) => html`<span key=${i} aria-hidden="true" class=${EM.cx('ro-otp-box', focus && i === at && 'on')}>${value[i] || (focus && i === at ? html`<i class="ro-caret"></i>` : '')}</span>`)}
      <input ref=${ref} type="text" inputmode="numeric" autocomplete="one-time-code" aria-label=${'One-time code, ' + length + ' digits'} maxlength=${length} value=${value}
        onInput=${(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, length); if (e.target.value !== d) e.target.value = d; onChange && onChange(d); }}
        onFocus=${() => setFocus(true)} onBlur=${() => setFocus(false)}
        style="position:absolute;inset:0;width:100%;height:100%;opacity:0;border:0;padding:0;margin:0;font-size:16px;cursor:text" />
    </div>`;
  };

  /* Radio-style option card (button) */
  RO.Option = ({ on, onClick, title, sub, lead, right, disabled, tone, style }) => html`<button type="button" role="radio" aria-checked=${!!on} disabled=${disabled}
      class=${EM.cx('option-card', on && !tone && 'on', tone)} style=${style} onClick=${onClick}>
    ${lead}
    <span class="grow col gap-2" style="min-width:0"><span class="ro-oname" style="font-size:15px;line-height:20px;font-weight:600">${title}</span>${sub && html`<span class="tiny muted" style="font-weight:500">${sub}</span>`}</span>
    ${right !== undefined ? right : html`<span class="ro-radio" aria-hidden="true">${on ? EM.icon('check', 14, { stroke: 3 }) : null}</span>`}
  </button>`;

  /* Accordion row */
  RO.Acc = ({ title, icon, children, open: open0 }) => {
    const [open, setOpen] = useState(!!open0);
    return html`<div class="ro-acc">
      <button type="button" aria-expanded=${open} onClick=${() => setOpen(!open)}>${icon && EM.icon(icon, 18, { color: '#616161' })}<span class="grow">${title}</span>${EM.icon('chevron-down', 18, { class: 'chev' })}</button>
      ${open && html`<div class="small muted col gap-8" style="padding:0 0 14px ${icon ? '28px' : '0'}">${children}</div>`}
    </div>`;
  };

  /* Simple info sheet */
  RO.info = (title, paras, o = {}) => EM.sheet({
    title, sub: o.sub,
    body: html`<div class="col gap-12">${paras.map((p, i) => (typeof p === 'string' ? html`<p class="body" key=${i}>${p}</p>` : html`<div key=${i}>${p}</div>`))}</div>`,
    actions: [o.action, { label: o.ok || 'Got it', kind: o.action ? 'secondary' : 'primary' }].filter(Boolean),
  });

  /* ------------------------------------------------------------ legal texts */
  RO.AGREEMENT = [
    { icon: 'briefcase', title: 'Your status as a platform worker', text: ["You're a platform worker under the Platform Workers Act, not an employee. You choose when to go online and which jobs to accept.", 'This agreement starts when your application is approved.'] },
    { icon: 'wallet', title: 'Pay, commission and payouts', text: ['Commission is 16% of the fare. Your pay for each job is shown before you accept.', 'Waiting time, extra stops and helper fees are added to the fare. Payouts are weekly: the week closes Sunday 23:59 and is paid the following Wednesday.'] },
    { icon: 'piggy-bank', title: 'CPF contributions', text: ['If you are a Singapore Citizen or PR born on or after 1 Jan 1995, CPF applies to your platform earnings.', 'Your share is worked out on net earnings after a 60% fixed expense deduction. We deduct it from each payout and pay it to CPF with our share every month. Riders born before 1995 can choose to opt in.'] },
    { icon: 'shield-check', title: 'Safety and refusing jobs', text: ['You can refuse unsafe, overweight or oversized loads and prohibited items without penalty.', 'In an emergency, hold the SOS button in the app. It alerts 999 and the EasyMove safety team.'] },
    { icon: 'heart-pulse', title: 'Work injury compensation', text: ["You're covered for work injuries while doing a job, as platform workers are under the Work Injury Compensation Act.", 'Report any injury in the app within 10 days so the insurer can process your claim.'] },
    { icon: 'gauge', title: 'Quality score, actions and appeals', text: ['Your quality score uses completion, acceptance, on-time arrival, ratings and cancellations over 6 months.', 'Actions follow a ladder: coaching, warning, temporary suspension, ban. You can appeal any decision within 14 days.'] },
    { icon: 'users', title: 'Representation', text: ["You're free to join a platform work association. We will not treat you differently for doing so."] },
    { icon: 'log-out', title: 'Ending the agreement', text: ['You can stop at any time. We give 7 days notice before deactivating an account, except for serious safety or fraud cases.'] },
  ];
  RO.LEGAL = {
    agreement: { title: 'Platform work agreement', sub: 'Version 3.2 · from 1 Dec 2026', sections: RO.AGREEMENT },
    terms: { title: 'Rider terms', sub: 'Last updated 1 Oct 2026', sections: [
      { title: 'Using the app', text: ['Keep your login to yourself. Only you may accept and do jobs on your account.'] },
      { title: 'Your vehicle', text: ['Keep your vehicle roadworthy, insured for goods carried for hire and with valid road tax. Jobs pause if a document expires.'] },
      { title: 'Goods and conduct', text: ['Handle goods with care, follow the delivery notes and treat customers with respect. Never ask customers for extra payment outside the app.'] },
    ] },
    privacy: { title: 'Privacy notice', sub: 'How we use your personal data (PDPA)', sections: [
      { title: 'What we collect', text: ['Myinfo details (name, NRIC, date of birth, residential status, address, driving licence), your vehicle and documents, selfies for identity checks, location while online and job records.'] },
      { title: 'Why we use it', text: ['To verify your identity and eligibility, match you with jobs, pay you, make CPF contributions, handle insurance claims and keep everyone safe.'] },
      { title: 'Who we share it with', text: ['CPF Board, our insurer, payment partners, and customers (only your first name, photo, vehicle and live location during a job).'] },
      { title: 'Your choices', text: ['You can ask to see or correct your data, or withdraw consent, from Me > Privacy and data. Some data must be kept by law.'] },
    ] },
  };
  RO.openLegal = (key) => {
    const d = RO.LEGAL[key]; if (!d) return;
    EM.sheet({ title: d.title, sub: d.sub, body: html`<div class="col gap-16">${d.sections.map((s, i) => html`<div class="col gap-6" key=${i}><b class="h3">${s.title}</b>${s.text.map((t, j) => html`<p class="small muted" key=${j}>${t}</p>`)}</div>`)}</div>`, actions: [{ label: 'Close', kind: 'primary' }] });
  };
  RO.LegalLink = ({ k, children }) => html`<button type="button" class="link-btn" style="font-size:inherit;color:inherit;text-decoration:underline;font-weight:600" onClick=${(e) => { e.preventDefault(); e.stopPropagation(); RO.openLegal(k); }}>${children}</button>`;

  /* ------------------------------------------------------------ trip / location (reads the jobs agent's s.trip) */
  RO.trip = () => {
    const s = EM.state(); const t = s.trip;
    if (!t || !t.id || t.stage === 'done' || t.stage === 'complete') return null;
    const job = (s.jobs || []).find((j) => j.id === t.id);
    if (!job) return null;
    const stage = String(t.stage || '');
    const atPickup = /^(pickup|arrived|loading|accepted|offer)$/.test(stage);
    const n = atPickup ? 0 : EM.clamp(Number(t.stop) || 1, 1, job.stops.length);
    const place = atPickup ? job.pickup : job.stops[n - 1];
    const there = stage === 'arrived' || stage === 'loading' || stage === 'proof' || stage === 'failed';
    const label = (there ? 'At ' : 'Heading to ') + (atPickup ? 'pickup · ' + job.pickup.name : 'stop ' + n + ' of ' + job.stops.length + ' · ' + place.name);
    const href = window.RD && RD.tripHref ? RD.tripHref(t) : null;
    return { id: job.id, job, stage, atPickup, n, place, label, href };
  };
  RO.here = () => {
    const t = RO.trip();
    if (t) return { area: t.place.area, text: 'Near ' + t.place.address.split(',')[0] + ', ' + t.place.area, full: t.place.address, trip: t };
    return { area: 'Tampines', text: 'Near Blk 512 Tampines Central 1, Tampines', full: 'Tampines Central 1, Singapore 520512', trip: null };
  };
  RO.MiniMap = ({ area, size = 96 }) => html`<div style=${`position:relative;width:${size}px;height:${size}px;flex:none;border-radius:10px;overflow:hidden`} role="img" aria-label=${'Map of your location near ' + area}>
    ${h(EM.Map, { fit: { center: area, km: 1.4 }, height: size, pad: 0, labels: false, pins: [{ at: area, type: 'rider' }] })}
  </div>`;

  /* ------------------------------------------------------------ incidents list sheet (used by P05 and S02) */
  RO.openIncidents = () => EM.sheet({
    title: 'Incident reports', sub: 'Reports you sent to the safety team',
    render: (close) => h(IncidentList, { close }),
  });
  function IncidentList({ close }) {
    const s = EM.useStore();
    const list = s.incidents || [];
    return html`<div class="modal-bd col">
        ${list.length === 0 && h(EM.Empty, { icon: 'shield-check', title: 'No reports yet', sub: 'Reports you send appear here.' })}
        <div class="list">${list.map((it) => html`<div class="list-row" key=${it.id} style="align-items:flex-start">
          <span class=${'ico ' + (it.injured ? 'red' : 'warn')}>${EM.icon(RO.INCIDENT_ICON[it.type] || 'file-warning', 20)}</span>
          <span class="grow col gap-2"><span class="row between gap-8"><b class="small">${it.type}</b>${h(EM.Pill, { tone: it.status === 'Closed' ? 'neutral' : it.status === 'Submitted' ? 'info' : 'warn' }, it.status)}</span>
            <span class="tiny muted"><span class="ref">${it.id}</span> · ${fmt.dateShort(it.date)}, ${it.time}${it.order ? ' · ' + it.order : ''}</span>
            <span class="tiny muted ro-clamp2">${it.where}</span>
            ${it.note && html`<span class="tiny" style="color:var(--ink)">${it.note}</span>`}</span>
        </div>`)}</div>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Close</button><button type="button" class="btn btn-primary" onClick=${() => { close(); EM.go('/incident'); }}>${EM.icon('plus', 18)}Report an incident</button></div>`;
  }
  RO.INCIDENT_ICON = { Accident: 'car-front', Injury: 'heart-pulse', 'Vehicle breakdown': 'wrench', Harassment: 'shield-alert', 'Goods damaged': 'package-x', Other: 'circle-help' };

  /* ------------------------------------------------------------ document review timers (P03) */
  RO.finishReviews = (silent) => {
    const now = Date.now(); const s = EM.state(); let changed = [];
    (s.documents || []).forEach((d) => { if (d.status === 'In review' && d.reviewDue && d.reviewDue <= now) changed.push(d.id); });
    if (!changed.length) return;
    EM.set((st) => {
      st.documents.forEach((d) => {
        if (!changed.includes(d.id)) return;
        d.status = d.expiry || d.pendingExpiry ? 'Valid' : 'Verified';
        if (d.pendingExpiry) {
          d.expiry = d.pendingExpiry;
          if (/^Valid to/.test(d.sub)) d.sub = 'Valid to ' + fmt.dateMed(d.expiry);
          else if (/^Expires/.test(d.sub)) d.sub = 'Expires ' + fmt.dateMed(d.expiry);
          else if (/next due/.test(d.sub)) d.sub = 'Passed ' + fmt.dateMed(EM.TODAY) + ' · next due ' + fmt.monthShort(d.expiry);
          else if (!d.sub || /^Added/.test(d.sub)) d.sub = 'Expires ' + fmt.dateMed(d.expiry);
          if (d.id === 'roadtax') { st.rider.vehicle.roadTaxExpiry = d.expiry; }
          if (d.id === 'insurance') { st.rider.vehicle.insuranceExpiry = d.expiry; st.rider.vehicle.insurance = 'Commercial policy · expires ' + fmt.dateMed(d.expiry); }
          if (d.id === 'licence') st.rider.licence.expiry = d.expiry;
        }
        d.updated = EM.TODAY; delete d.reviewDue; delete d.pendingExpiry;
        st.inbox.unshift({ id: 'IN-' + EM.uid('').slice(0, 5), unread: true, kind: 'docs', icon: 'file-check', title: d.name.split(' · ')[0] + ' verified', body: d.expiry ? 'Checked and valid to ' + fmt.dateMed(d.expiry) + '. Thanks for keeping your documents up to date.' : 'Checked and verified. Thanks for keeping your documents up to date.', date: EM.TODAY, time: EM.nowHM(), action: { label: 'Open documents', href: '/documents' } });
      });
    });
    if (!silent) changed.forEach((id) => { const d = EM.state().documents.find((x) => x.id === id); EM.toast(d.name.split(' · ')[0] + ' verified', { sub: d.expiry ? 'Valid to ' + fmt.dateMed(d.expiry) : 'Status: Verified' }); });
  };
  RO.scheduleReview = (ms) => setTimeout(() => RO.finishReviews(false), ms + 60);
})();
