/* admin area helpers (_money.js) — pricing + finance.
   Seeds: rateCards, rateOverrides, pricingZones, surcharges, peakGrid, demandCaps, pricingEdits, promotions, promoLog,
          payoutBatches, cpfRun, recon, savedScenarios.
   window.AF: pricing engine (AF.price), payout / CPF line generators (exact totals), shared UI (StepBar, VehCell, SubmitPanel…). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const fmt = EM.fmt;
  const AF = (window.AF = window.AF || {});
  const r2 = EM.round2;
  AF.r2 = r2;

  /* ------------------------------------------------------------------ small styles for this area (prefixed af-) */
  const css = document.createElement('style');
  css.textContent = [
    '.af-steps{list-style:none;margin:0;padding:0;display:grid;gap:12px}',
    '.af-steps li{display:flex;flex-direction:column;gap:4px;min-width:0}',
    '.af-steps .bar{height:4px;border-radius:4px;background:var(--line)}',
    '.af-steps li.done .bar{background:var(--red)}',
    '.af-steps li.current .bar{background:#D08A00}',
    '.af-steps .sl{font-size:13px;font-weight:600}',
    '.af-steps .ss{font-size:12px;color:var(--ink-soft)}',
    '.af-steps li.done .ss{color:var(--ok)}.af-steps li.current .ss{color:var(--warn)}',
    '.af-cell{display:flex;flex-direction:column;align-items:flex-end;gap:2px}',
    'td.af-chg{background:#FFF4E0}',
    '.af-in{width:64px;height:32px;text-align:right;padding:0 6px;font-variant-numeric:tabular-nums;font-size:13px}',
    '.af-rt td,.af-rt th{padding-left:6px;padding-right:6px}.af-rt td:first-child,.af-rt th:first-child{padding-left:16px}.af-rt td:last-child,.af-rt th:last-child{padding-right:16px}',
    '.af-in.chg{border-color:#D08A00;background:#FFFBF2}',
    '.af-in.bad{border-color:var(--red-deep);background:#FFF7F7}',
    '.af-was{font-size:11px;line-height:14px;color:var(--warn);white-space:nowrap}',
    '.af-errt{font-size:11px;line-height:14px;color:var(--red-deep);white-space:nowrap}',
    '.af-diff{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 6px;border-radius:6px;background:#FFF4E0;color:var(--warn);font-size:11px;font-weight:600;white-space:nowrap}',
    '.af-grp th{background:var(--paper-alt)!important;color:var(--ink)!important;font-size:12.5px!important}',
    '.af-heat{display:grid;gap:3px;align-items:center}',
    '.af-heat button{height:26px;border:0;border-radius:5px;padding:0;cursor:pointer;min-width:0;position:relative}',
    '.af-heat button.on{box-shadow:inset 0 0 0 2px #C4181E}',
    '.af-heat button:hover{outline:2px solid var(--ink);outline-offset:-1px}',
    '.af-heat .hl{font-size:11px;color:var(--ink-soft);text-align:center}',
    '.af-heat .dl{font-size:12px;font-weight:600}',
    '.af-bar{display:flex;height:10px;border-radius:999px;overflow:hidden;background:var(--neutral-bg)}',
    '.af-bar>span{height:100%}',
    '.af-sw{width:10px;height:10px;border-radius:3px;display:inline-block;flex:none}',
    '.af-ver{border:1.5px solid var(--line);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:4px;background:#fff;text-align:left;width:100%;font:inherit;color:inherit;cursor:pointer}',
    '.af-ver:hover{border-color:#BDBDBD}',
    '.af-ver.on{border-color:var(--ink);box-shadow:0 0 0 1px var(--ink)}',
    '.af-total td{font-weight:700;border-top:1px solid var(--line)}',
    '.af-row-hl td{background:#FFF4E0}',
    '.af-row-hold td{background:#FFF7F7}',
    '.af-kv{display:flex;justify-content:space-between;gap:12px;font-size:13.5px;line-height:20px;padding:6px 0;border-bottom:1px solid var(--line-soft)}',
    '.af-kv:last-child{border-bottom:0}',
    '.af-kv>span:first-child{color:var(--ink-soft)}',
    '.af-kv>span:last-child{font-variant-numeric:tabular-nums;font-weight:500;text-align:right}',
    '.af-kv.b>span{font-weight:700;color:var(--ink)}',
    '.af-ol{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:12px}',
    '.af-ol li{display:flex;gap:12px;align-items:flex-start}',
    '.af-num{width:24px;height:24px;border-radius:999px;background:var(--ink);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex:none}',
  ].join('\n');
  document.head.appendChild(css);

  /* ------------------------------------------------------------------ people */
  AF.ME = 'Daniel Koh';
  AF.APPROVERS = [
    { name: 'Kenneth Yeo', role: 'Pricing analyst' },
    { name: 'Sarah Chua', role: 'Super admin' },
  ];
  AF.FINANCE_APPROVERS = [
    { name: 'Daniel Koh', role: 'Ops manager' },
    { name: 'Sarah Chua', role: 'Super admin' },
  ];

  /* ------------------------------------------------------------------ helpers */
  AF.money = (n, o) => fmt.money(n, o);
  AF.signed = (n) => (Math.abs(n) < 0.005 ? fmt.money(0) : fmt.money(n, { sign: true }));
  AF.pctChange = (a, b) => (a ? ((b - a) / a) * 100 : 0);
  AF.pctStr = (p, dp = 1) => (p > 0 ? '+' : p < 0 ? '−' : '') + Math.abs(p).toFixed(dp) + '%';
  AF.cents = (n) => Math.round(n * 100);
  AF.hash = (s) => { let x = 2166136261; String(s).split('').forEach((c) => { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); }); return x >>> 0; };
  AF.dow = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
  AF.logAs = (actor, action, target, detail) => EM.set((s) => { s.audit.unshift({ id: 'AU-' + (90413 + s.audit.length), at: EM.nowHM(), date: EM.TODAY, actor, action, target, detail: detail || '' }); });
  AF.log = (action, target, detail) => (window.AD && window.AD.log ? window.AD.log(action, target, detail) : AF.logAs(AF.ME, action, target, detail));
  AF.copy = (text, label) => {
    const done = () => EM.toast(label || 'Copied to clipboard', { tone: 'info' });
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done); else done(); } catch (e) { done(); }
  };
  AF.csv = (rows) => rows.map((r) => r.map((c) => { const v = c == null ? '' : String(c); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\n');
  AF.download = (name, text, mime) => {
    try {
      const blob = new Blob([text], { type: mime || 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 400);
    } catch (e) { /* download unavailable */ }
    EM.toast('Downloading ' + name, { tone: 'info' });
  };
  /* A second person acts after a short delay (simulated). */
  AF.later = (ms, fn) => setTimeout(fn, ms);
  const pending = [];
  AF.queueApproval = (job) => { pending.push(job); AF.later(job.ms || 4500, () => { const i = pending.indexOf(job); if (i < 0) return; pending.splice(i, 1); job.run(); }); };
  AF.flushApprovals = () => { const l = pending.splice(0); l.forEach((j) => j.run()); return l.length; };
  EM.demoAction({ label: 'Approvers sign off pending pricing items', sub: 'Rate card draft and coupons waiting for a second person', icon: 'badge-check', run: () => { const n = AF.flushApprovals() + AF.approveStale(); if (!n) EM.toast('Nothing is waiting for approval', { tone: 'info' }); } });

  /* ------------------------------------------------------------------ catalogue extras */
  const VEH = EM.VEHICLES;
  AF.vehLabel = (id) => { const v = EM.vehicle(id); return v.group === 'light' ? v.name.replace(' (delivery)', '') : v.groupName + ' ' + v.name.split(' · ')[0]; };
  AF.GROUPS = EM.VEHICLE_GROUPS;
  AF.EXTRA_PLACES = { Sentosa: [1.2494, 103.8303], 'Jurong Island': [1.2665, 103.6905], 'Changi Airfreight Centre': [1.3725, 103.9845] };
  AF.pt = (p) => (Array.isArray(p) ? p : AF.EXTRA_PLACES[p] || EM.geo.pt(p));
  AF.PLACE_NAMES = Object.keys(EM.geo.places).filter((n) => n !== 'Central Kitchen').concat(Object.keys(AF.EXTRA_PLACES)).sort();
  AF.HOLIDAYS = { '2026-11-09': 'Deepavali (observed)', '2026-12-25': 'Christmas Day', '2027-01-01': "New Year's Day", '2027-02-06': 'Chinese New Year', '2027-02-08': 'Chinese New Year (observed)' };
  AF.VEH_SCOPES = [
    { id: 'all', label: 'All vehicles' }, { id: 'trucks', label: 'Trucks (open, covered, trailer)' }, { id: 'no-moto', label: 'Cars and trucks' },
    { id: 'light', label: 'Light delivery' }, { id: 'open', label: 'Open trucks' }, { id: 'covered', label: 'Covered trucks' }, { id: 'trailer', label: 'Trailers' },
  ];
  AF.vehScopeShort = (id) => ({ all: 'All vehicles', trucks: 'Trucks', 'no-moto': 'Cars and trucks', light: 'Light delivery', open: 'Open trucks', covered: 'Covered trucks', trailer: 'Trailers' }[id] || id);
  AF.vehScopeLabel = (id) => (AF.VEH_SCOPES.find((x) => x.id === id) || { label: id }).label;
  AF.vehMatch = (scope, vid) => {
    const v = EM.vehicle(vid);
    if (!scope || scope === 'all') return true;
    if (scope === 'trucks') return v.group !== 'light';
    if (scope === 'no-moto') return v.id !== 'moto';
    if (Array.isArray(scope)) return scope.includes(v.id) || scope.includes(v.group);
    return v.group === scope || v.id === scope;
  };
  AF.DAY_SETS = [
    { id: 'all', label: 'Every day', days: [0, 1, 2, 3, 4, 5, 6] }, { id: 'weekdays', label: 'Mon–Fri', days: [1, 2, 3, 4, 5] },
    { id: 'monsat', label: 'Mon–Sat', days: [1, 2, 3, 4, 5, 6] }, { id: 'weekend', label: 'Sat–Sun', days: [0, 6] },
  ];
  AF.daysLabel = (id) => (AF.DAY_SETS.find((d) => d.id === id) || AF.DAY_SETS[0]).label;
  AF.dayIn = (id, dow) => (AF.DAY_SETS.find((d) => d.id === id) || AF.DAY_SETS[0]).days.includes(dow);

  /* ------------------------------------------------------------------ rate cards */
  const COMM = { moto: 20, car: 18, open7: 16, open9: 16, open12: 15, open14: 15, open16: 14, open18: 14, open20: 13, cov7: 16, cov9: 16, cov12: 15, cov14: 15, cov16: 14, cov18: 14, cov23: 13, trl20: 12, trl40: 12 };
  const STOP = { moto: 2, car: 5, open7: 8, open9: 10, open12: 12, open14: 15, open16: 18, open18: 20, open20: 25, cov7: 8, cov9: 10, cov12: 12, cov14: 15, cov16: 18, cov18: 20, cov23: 25, trl20: 40, trl40: 50 };
  const WAIT = { moto: 0.3, car: 0.5, open7: 1, open9: 1, open12: 1.2, open14: 1.2, open16: 1.5, open18: 1.5, open20: 1.8, cov7: 1, cov9: 1, cov12: 1.2, cov14: 1.2, cov16: 1.5, cov18: 1.5, cov23: 1.8, trl20: 2.5, trl40: 2.5 };
  const HELP = { moto: null, car: null, open7: 30, open9: 30, open12: 30, open14: 30, open16: 35, open18: 35, open20: 35, cov7: 30, cov9: 30, cov12: 30, cov14: 30, cov16: 35, cov18: 35, cov23: 35, trl20: 40, trl40: 40 };
  const MINF = { moto: 7, car: 22, open7: 50, open9: 68, open12: 85, open14: 108, open16: 135, open18: 170, open20: 215, cov7: 58, cov9: 76, cov12: 94, cov14: 117, cov16: 144, cov18: 180, cov23: 234, trl20: 380, trl40: 585 };
  const ratesV12 = () => { const o = {}; VEH.forEach((v) => { o[v.id] = { base: v.from, perKm: v.perKm, inclKm: v.group === 'trailer' ? 5 : 0, stop: STOP[v.id], wait: WAIT[v.id], helper: HELP[v.id], minFare: MINF[v.id], comm: COMM[v.id] }; }); return o; };
  const extrasV12 = () => ({ door: 15, tailgate: 25, cover: 8, returnPct: 50, freeLight: 5, freeTruck: 10, freeTrailer: 30 });
  const feesV12 = () => ({ platformFee: 0.5, gstPct: 9, cancelWindow: 9, cancelFee: 10, quoteHold: 5 });
  const derive = (rates, f) => { const o = EM.clone(rates); Object.keys(o).forEach((k) => f(o[k], EM.vehicle(k))); return o; };
  AF.FIELDS = {
    rates: [
      { k: 'base', label: 'Base fare', short: 'base fare', kind: 'money', min: 1, max: 2000 },
      { k: 'perKm', label: 'Per km', short: 'per km', kind: 'money', min: 0, max: 20 },
      { k: 'inclKm', label: 'Incl. km', short: 'included km', kind: 'km', min: 0, max: 50, int: true },
      { k: 'stop', label: 'Extra stop', short: 'extra stop', kind: 'money', min: 0, max: 200 },
      { k: 'wait', label: 'Waiting /min', short: 'waiting per min', kind: 'money', min: 0, max: 10 },
      { k: 'helper', label: 'Helper', short: 'helper', kind: 'money', min: 0, max: 200, na: true },
      { k: 'minFare', label: 'Min fare', short: 'min fare', kind: 'money', min: 1, max: 2000 },
    ],
    comm: [{ k: 'comm', label: 'Commission', short: 'commission', kind: 'pct', min: 5, max: 30 }],
    extras: [
      { k: 'door', label: 'Door-to-door', sub: 'Carry up to the unit, lift access', kind: 'money', min: 0, max: 200 },
      { k: 'tailgate', label: 'Tailgate lift', sub: 'Hydraulic lift for heavy pallets · trucks only', kind: 'money', min: 0, max: 200 },
      { k: 'cover', label: 'Extra cover to S$5,000', sub: 'Goods-in-transit protection', kind: 'money', min: 0, max: 100 },
      { k: 'returnPct', label: 'Return trip', sub: 'Share of the base fare when the rider returns to pickup', kind: 'pct', min: 0, max: 100 },
      { k: 'freeLight', label: 'Free waiting · light delivery', sub: 'Minutes before waiting time is charged', kind: 'min', min: 0, max: 60, int: true },
      { k: 'freeTruck', label: 'Free waiting · trucks', sub: 'Open and covered trucks', kind: 'min', min: 0, max: 60, int: true },
      { k: 'freeTrailer', label: 'Free waiting · trailers', sub: 'Port and container runs', kind: 'min', min: 0, max: 120, int: true },
    ],
    fees: [
      { k: 'platformFee', label: 'Platform fee', sub: 'Per order, charged to the customer', kind: 'money', min: 0, max: 5 },
      { k: 'gstPct', label: 'GST on platform fee', sub: 'Set by IRAS · not editable', kind: 'pct', min: 9, max: 9, locked: true },
      { k: 'cancelWindow', label: 'Free cancellation window', sub: 'Minutes after a rider accepts', kind: 'min', min: 0, max: 30, int: true },
      { k: 'cancelFee', label: 'Cancellation fee after the window', sub: 'Paid to the rider, less commission', kind: 'money', min: 0, max: 100 },
      { k: 'quoteHold', label: 'Quote hold', sub: 'Minutes a quoted price is kept', kind: 'min', min: 1, max: 30, int: true },
    ],
  };
  AF.TIMES = Array.from({ length: 48 }, (_, i) => String(Math.floor(i / 2)).padStart(2, '0') + ':' + (i % 2 ? '30' : '00'));
  AF.fmtVal = (kind, v) => (v == null ? '—' : kind === 'money' ? fmt.money(v) : kind === 'pct' ? (Number.isInteger(v) ? v : v.toFixed(1)) + '%' : kind === 'km' ? v + ' km' : kind === 'min' ? v + ' min' : String(v));
  AF.validate = (f, val, row) => {
    if (val == null) return f.na ? null : 'Required';
    if (typeof val !== 'number' || isNaN(val)) return 'Enter a number';
    if (val < f.min) return 'Min ' + AF.fmtVal(f.kind, f.min);
    if (val > f.max) return 'Max ' + AF.fmtVal(f.kind, f.max);
    if (f.int && !Number.isInteger(val)) return 'Whole number';
    if (f.kind === 'money' && Math.round(val * 100) !== Math.round(val * 1000) / 10) return 'Max 2 decimals';
    if (f.k === 'minFare' && row && val > row.base) return 'Above base fare';
    return null;
  };
  AF.cardDiff = (a, b) => {
    const out = [];
    if (!a || !b) return out;
    VEH.forEach((v) => {
      AF.FIELDS.rates.concat(AF.FIELDS.comm).forEach((f) => {
        const x = a.rates[v.id][f.k], y = b.rates[v.id][f.k];
        if (x !== y) out.push({ path: ['rates', v.id, f.k], label: AF.vehLabel(v.id) + ' · ' + f.short, from: x, to: y, kind: f.kind });
      });
    });
    AF.FIELDS.extras.forEach((f) => { if (a.extras[f.k] !== b.extras[f.k]) out.push({ path: ['extras', f.k], label: f.label, from: a.extras[f.k], to: b.extras[f.k], kind: f.kind }); });
    AF.FIELDS.fees.forEach((f) => { if (a.fees[f.k] !== b.fees[f.k]) out.push({ path: ['fees', f.k], label: f.label, from: a.fees[f.k], to: b.fees[f.k], kind: f.kind }); });
    return out;
  };
  AF.getPath = (o, p) => p.reduce((x, k) => (x == null ? x : x[k]), o);
  AF.setPath = (o, p, v) => { let x = o; for (let i = 0; i < p.length - 1; i++) x = x[p[i]]; x[p[p.length - 1]] = v; };

  EM.seed('rateCards', () => {
    const v12 = ratesV12();
    const v11 = derive(v12, (r, v) => { if (v.group !== 'light') r.perKm = r2(Math.max(0.4, r.perKm - 0.05)); if (r.helper) r.helper = r.helper - 2; if (v.id === 'car') r.comm = 19; });
    const v10 = derive(v11, (r, v) => { if (v.group !== 'light') { r.base = Math.round(r.base * 0.95); r.minFare = Math.min(r.minFare, r.base); } if (r.helper) r.helper = 25; r.stop = v.group === 'light' ? r.stop : Math.max(5, r.stop - 2); });
    const d13 = EM.clone(v12);
    d13.cov9.perKm = 0.75; d13.cov9.stop = 12; d13.cov7.perKm = 0.7; d13.open9.stop = 12; d13.cov12.perKm = 0.85; d13.moto.comm = 18;
    return {
      versions: [
        { v: 12, status: 'Live', effective: '2026-09-01', until: null, createdBy: 'Kenneth Yeo', approvedBy: 'Sarah Chua', approvedOn: '2026-08-28', note: 'Truck per-km rates up S$0.05 to follow diesel prices; helper fee S$30.', rates: v12, extras: extrasV12(), fees: feesV12() },
        { v: 11, status: 'Archived', effective: '2026-06-01', until: '2026-08-31', createdBy: 'Kenneth Yeo', approvedBy: 'Sarah Chua', approvedOn: '2026-05-26', note: 'Car commission 19%. Kept for quotes and invoices issued in that period.', rates: v11, extras: extrasV12(), fees: feesV12() },
        { v: 10, status: 'Archived', effective: '2026-02-01', until: '2026-05-31', createdBy: 'Kenneth Yeo', approvedBy: 'Sarah Chua', approvedOn: '2026-01-22', note: 'Launch pricing for the 2026 truck fleet.', rates: v10, extras: Object.assign(extrasV12(), { door: 12, freeTruck: 15 }), fees: Object.assign(feesV12(), { platformFee: 0.3 }) },
      ],
      draft: {
        v: 13, status: 'Draft', createdBy: 'Daniel Koh', created: '2026-11-06', effective: '2026-12-01', effectiveTime: '00:00', approver: 'Kenneth Yeo',
        note: 'Covered 7–12ft per-km rates and the 9ft stop fees move closer to rider costs. Motorcycle commission drops to 18% to grow supply. Golden trip EM-482913 rises by S$2.70.',
        rates: d13, extras: extrasV12(), fees: feesV12(), submittedAt: null, approvedAt: null, approvedBy: null,
      },
    };
  });
  AF.live = (s) => s.rateCards.versions.find((x) => x.status === 'Live');
  AF.version = (s, v) => (s.rateCards.draft && s.rateCards.draft.v === v ? s.rateCards.draft : s.rateCards.versions.find((x) => x.v === v));
  AF.cardName = (c) => (c ? 'v' + c.v + ' · ' + (c.status === 'Live' ? 'Live' : c.status === 'Archived' ? 'Archived' : c.status) : '—');

  EM.seed('rateOverrides', [
    { id: 'OV-1042', merchantId: 'M-1042', merchant: 'Kopi Lane Pte Ltd', scope: 'covered', scopeLabel: 'Covered trucks', kind: 'pct', value: -5, from: '2026-12-01', to: '2027-11-30', status: 'Scheduled', note: 'Volume tier from the contract renewal (80+ deliveries a month)', by: 'Grace Lim' },
    { id: 'OV-1007', merchantId: 'M-1007', merchant: 'Greenleaf Grocers Pte Ltd', scope: 'trucks', scopeLabel: 'All trucks', kind: 'pct', value: -8, from: '2026-03-01', to: '2027-02-28', status: 'Live', note: 'Enterprise agreement, 400+ deliveries a month', by: 'Grace Lim' },
    { id: 'OV-1013', merchantId: 'M-1013', merchant: 'Harbour Hardware Supplies', scope: 'all', scopeLabel: 'Secured zone fee at Jurong Port', kind: 'waive', target: 'Z-JP', value: 0, from: '2026-01-01', to: '2026-12-31', status: 'Live', note: 'Riders hold their own port passes for this account', by: 'Ryan Teo' },
    { id: 'OV-1056', merchantId: 'M-1056', merchant: 'BuildRight Materials Pte Ltd', scope: 'trl40', scopeLabel: 'Trailer 40ft', kind: 'base', value: 600, from: '2026-07-01', to: '2027-06-30', status: 'Live', note: 'Fixed base fare for Tuas yard runs', by: 'Ryan Teo' },
    { id: 'OV-1034', merchantId: 'M-1034', merchant: 'Pristine Pharma Distributors', scope: 'light', scopeLabel: 'Light delivery', kind: 'pct', value: -3, from: '2026-04-01', to: '2027-03-31', status: 'Live', note: 'Clinic deliveries, cars and motorcycles', by: 'Grace Lim' },
    { id: 'OV-1081', merchantId: 'M-1081', merchant: 'Sunrise Dairy Distributors', scope: 'covered', scopeLabel: 'Covered trucks · extra stop', kind: 'stop', value: 6, from: '2026-05-01', to: '2027-04-30', status: 'Live', note: 'Multi-drop rounds to supermarkets', by: 'Grace Lim' },
    { id: 'OV-1110', merchantId: 'M-1110', merchant: 'BrightSpark Electrical', scope: 'all', scopeLabel: 'All vehicles', kind: 'pct', value: -4, from: '2025-09-01', to: '2026-08-31', status: 'Ended', note: 'Ended with the account suspension', by: 'Grace Lim' },
  ]);
  AF.overrideLabel = (o) => (o.kind === 'pct' ? (o.value > 0 ? '+' : '−') + Math.abs(o.value) + '% on fare' : o.kind === 'base' ? 'Base fare ' + fmt.money(o.value) : o.kind === 'stop' ? 'Extra stop ' + fmt.money(o.value) : 'Fee waived');
  AF.overridesFor = (s, merchantId, vid, date) => (s.rateOverrides || []).filter((o) => o.merchantId === merchantId && o.status !== 'Ended' && o.status !== 'Paused' && date >= o.from && date <= o.to && (o.kind === 'waive' || AF.vehMatch(o.scope, vid)));

  /* ------------------------------------------------------------------ zones + surcharges */
  const CBD_PTS = [[1.3022, 103.8452], [1.3015, 103.8578], [1.2935, 103.8655], [1.2815, 103.8668], [1.2712, 103.8606], [1.2682, 103.8486], [1.2735, 103.8385], [1.2872, 103.8376], [1.2965, 103.8395]];
  const TUAS_PTS = [[1.3445, 103.6155], [1.3525, 103.6545], [1.3355, 103.6745], [1.3075, 103.6705], [1.2985, 103.6345], [1.3175, 103.6085]];
  const SENTOSA_PTS = [[1.2585, 103.8055], [1.2562, 103.8352], [1.2475, 103.8425], [1.2402, 103.8302], [1.2442, 103.8105]];
  const JI_PTS = [[1.2848, 103.6702], [1.2802, 103.7048], [1.2652, 103.7198], [1.2522, 103.7002], [1.2482, 103.6702], [1.2602, 103.6552], [1.2782, 103.6552]];
  const SERVICE_PTS = [[1.4405, 103.7305], [1.4505, 103.7905], [1.4505, 103.8605], [1.4105, 103.9205], [1.3905, 103.9805], [1.3605, 104.0155], [1.3205, 103.9805], [1.3005, 103.9205], [1.2805, 103.8705], [1.2655, 103.8205], [1.2905, 103.7605], [1.3005, 103.6405], [1.3355, 103.6205], [1.3755, 103.6655], [1.4155, 103.7005]];
  EM.seed('pricingZones', [
    { id: 'Z-CBD', name: 'CBD', type: 'Surcharge zone', layer: 'surcharge', pts: CBD_PTS, active: true, changedBy: 'Kenneth Yeo', changedOn: '2026-08-28', note: 'Raffles Place, Marina Bay, Tanjong Pagar, Chinatown and Bugis' },
    { id: 'Z-SENTOSA', name: 'Sentosa', type: 'Surcharge zone', layer: 'surcharge', pts: SENTOSA_PTS, active: true, changedBy: 'Kenneth Yeo', changedOn: '2026-06-01', note: 'Island entry by vehicle' },
    { id: 'Z-TUAS', name: 'Tuas industrial', type: 'Surcharge zone', layer: 'surcharge', pts: TUAS_PTS, active: true, changedBy: 'Kenneth Yeo', changedOn: '2026-10-19', note: 'Long empty return for trucks' },
    { id: 'Z-JP', name: 'Jurong Port', type: 'Secured zone', layer: 'secured', center: 'Jurong Port', km: 1.6, pass: 'Jurong Port pass', active: true, changedBy: 'Benjamin Lee', changedOn: '2026-03-02', note: 'Gate 3 and the container yards' },
    { id: 'Z-CHANGI', name: 'Changi Airport', type: 'Secured zone', layer: 'secured', center: 'Changi Airport', km: 2.2, pass: 'Changi Airport airside pass', active: true, changedBy: 'Benjamin Lee', changedOn: '2026-03-02', note: 'Airside and the Airfreight Centre' },
    { id: 'Z-JI', name: 'Jurong Island', type: 'Secured zone', layer: 'secured', pts: JI_PTS, pass: 'Jurong Island pass', active: true, changedBy: 'Benjamin Lee', changedOn: '2026-03-02', note: 'Chemical and energy park' },
    { id: 'Z-SA', name: 'Service area', type: 'Service area', layer: 'service', pts: SERVICE_PTS, active: true, changedBy: 'Sarah Chua', changedOn: '2026-02-01', note: 'Mainland Singapore. Offshore islands except Sentosa and Jurong Island are excluded.' },
    { id: 'Z-D-N', name: 'North', type: 'Dispatch zone', layer: 'dispatch', center: [1.428, 103.805], km: 4.6, active: true, changedBy: 'Daniel Koh', changedOn: '2026-07-14', note: 'Woodlands, Admiralty, Yishun, Senoko' },
    { id: 'Z-D-NE', name: 'North-East', type: 'Dispatch zone', layer: 'dispatch', center: [1.381, 103.888], km: 4.2, active: true, changedBy: 'Daniel Koh', changedOn: '2026-07-14', note: 'Ang Mo Kio, Sengkang, Punggol, Serangoon' },
    { id: 'Z-D-E', name: 'East', type: 'Dispatch zone', layer: 'dispatch', center: [1.338, 103.938], km: 4.8, active: true, changedBy: 'Daniel Koh', changedOn: '2026-07-14', note: 'Tai Seng, Ubi, Tampines, Bedok, Changi' },
    { id: 'Z-D-C', name: 'Central', type: 'Dispatch zone', layer: 'dispatch', center: [1.302, 103.842], km: 4.0, active: true, changedBy: 'Daniel Koh', changedOn: '2026-07-14', note: 'CBD, Orchard, Toa Payoh, Kallang' },
    { id: 'Z-D-W', name: 'West', type: 'Dispatch zone', layer: 'dispatch', center: [1.338, 103.722], km: 6.2, active: true, changedBy: 'Daniel Koh', changedOn: '2026-07-14', note: 'Jurong, Tuas, Clementi, Pioneer' },
  ]);
  EM.seed('surcharges', [
    { id: 'SC-01', name: 'CBD surcharge', kind: 'zone', zoneId: 'Z-CBD', vehicles: 'trucks', days: 'monsat', from: '06:30', to: '20:30', amountType: 'fixed', amount: 3, per: 'order', status: 'Live', version: 'v12' },
    { id: 'SC-02', name: 'Secured zone · Jurong Port', kind: 'zone', zoneId: 'Z-JP', vehicles: 'all', days: 'all', from: '00:00', to: '24:00', amountType: 'fixed', amount: 15, per: 'stop', status: 'Live', version: 'v12' },
    { id: 'SC-03', name: 'Secured zone · Changi Airport', kind: 'zone', zoneId: 'Z-CHANGI', vehicles: 'all', days: 'all', from: '00:00', to: '24:00', amountType: 'fixed', amount: 15, per: 'stop', status: 'Live', version: 'v12' },
    { id: 'SC-04', name: 'Secured zone · Jurong Island', kind: 'zone', zoneId: 'Z-JI', vehicles: 'all', days: 'all', from: '00:00', to: '24:00', amountType: 'fixed', amount: 15, per: 'stop', status: 'Live', version: 'v12' },
    { id: 'SC-05', name: 'Sentosa access', kind: 'zone', zoneId: 'Z-SENTOSA', vehicles: 'no-moto', days: 'all', from: '00:00', to: '24:00', amountType: 'fixed', amount: 6, per: 'order', status: 'Live', version: 'v12' },
    { id: 'SC-06', name: 'Tuas long return', kind: 'zone', zoneId: 'Z-TUAS', vehicles: 'trucks', days: 'all', from: '00:00', to: '24:00', amountType: 'fixed', amount: 5, per: 'order', status: 'Paused', version: 'v12', pausedNote: 'Paused by Kenneth Yeo on 19 Oct while supply in the West improves' },
    { id: 'SC-07', name: 'Peak hours', kind: 'peak', vehicles: 'all', days: 'all', from: '', to: '', amountType: 'pct', amount: 15, cap: 25, per: 'order', status: 'Live', version: 'v12' },
    { id: 'SC-08', name: 'Late night', kind: 'time', vehicles: 'all', days: 'all', from: '22:00', to: '24:00', amountType: 'pct', amount: 10, per: 'order', status: 'Live', version: 'v12' },
    { id: 'SC-09', name: 'Late night', kind: 'time', vehicles: 'all', days: 'all', from: '00:00', to: '06:00', amountType: 'pct', amount: 25, per: 'order', status: 'Live', version: 'v12' },
    { id: 'SC-10', name: 'Public holiday', kind: 'holiday', vehicles: 'all', days: 'all', from: '', to: '', amountType: 'pct', amount: 10, per: 'order', status: 'Draft', version: 'v13' },
    { id: 'SC-11', name: 'ERP charges', kind: 'passthrough', vehicles: 'all', days: 'weekdays', from: '07:30', to: '20:00', amountType: 'cost', amount: 0, per: 'order', status: 'Live', version: 'v12' },
  ]);
  /* rows Mon..Sun (index 0 = Mon), 24 hours */
  const mkGrid = () => [0, 1, 2, 3, 4, 5, 6].map((d) => Array.from({ length: 24 }, (_, hr) => (d < 5 && [7, 8, 17, 18, 19].includes(hr)) || (d === 5 && [11, 12].includes(hr))));
  EM.seed('peakGrid', mkGrid);
  EM.seed('demandCaps', { enabled: true, light: 1.5, open: 1.3, covered: 1.3, trailer: 1.2, trigger: 5 });
  EM.seed('pricingEdits', null);
  AF.DEMAND = [0, 1, 2, 3, 4, 5, 6].map((d) => Array.from({ length: 24 }, (_, hr) => {
    const wk = d < 5; const base = hr < 6 ? 0.04 + (hr === 5 ? 0.1 : 0) : hr < 7 ? 0.25 : hr < 10 ? (wk ? 0.82 + (hr === 8 ? 0.16 : 0) : 0.35) : hr < 12 ? (wk ? 0.6 : 0.55) : hr < 14 ? (wk ? 0.62 : 0.72) : hr < 17 ? (wk ? 0.58 : 0.5) : hr < 20 ? (wk ? 0.86 + (hr === 18 ? 0.12 : 0) : 0.45) : hr < 22 ? 0.32 : 0.14;
    return EM.clamp(base * (d === 6 ? 0.72 : 1) + ((d * 7 + hr * 3) % 5) * 0.012, 0, 1);
  }));
  AF.surchargeAmount = (sc) => (sc.amountType === 'cost' ? 'At cost' : sc.amountType === 'pct' ? '×' + (1 + sc.amount / 100).toFixed(2).replace(/0$/, '') + ' fare' + (sc.cap ? ', cap ' + fmt.money(sc.cap) : '') : '+' + fmt.money(sc.amount) + ' per ' + sc.per);
  AF.surchargeWhen = (sc, grid) => {
    if (sc.kind === 'peak') { const n = EM.sum((grid || mkGrid()).map((row) => row.filter(Boolean).length)); return 'Peak schedule · ' + n + ' h a week'; }
    if (sc.kind === 'holiday') return 'Gazetted public holidays';
    const all = sc.from === '00:00' && sc.to === '24:00';
    return (sc.days === 'all' ? (all ? 'Any time' : '') : AF.daysLabel(sc.days)) + (all ? '' : (sc.days === 'all' ? '' : ' ') + sc.from + '–' + (sc.to === '24:00' ? '00:00' : sc.to));
  };
  AF.zoneWork = (s) => s.pricingEdits || { zones: s.pricingZones, surcharges: s.surcharges, peakGrid: s.peakGrid, demandCaps: s.demandCaps };
  AF.inPoly = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[0] > p[0]) !== (b[0] > p[0]) && p[1] < ((b[1] - a[1]) * (p[0] - a[0])) / (b[0] - a[0]) + a[1]) c = !c; } return c; };
  AF.inZone = (z, p) => { const q = AF.pt(p); if (z.pts) return AF.inPoly(q, z.pts); return EM.geo.dist(q, AF.pt(z.center)) <= z.km; };
  AF.zoneArea = (z) => {
    if (!z.pts) return Math.PI * z.km * z.km;
    const lat0 = z.pts[0][0] * Math.PI / 180; const P = z.pts.map((p) => [p[1] * 111.32 * Math.cos(lat0), p[0] * 110.57]);
    let a = 0; for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length; a += P[i][0] * P[j][1] - P[j][0] * P[i][1]; } return Math.abs(a / 2);
  };
  AF.scalePts = (pts, f) => { const c = [EM.sum(pts, (p) => p[0]) / pts.length, EM.sum(pts, (p) => p[1]) / pts.length]; return pts.map((p) => [+(c[0] + (p[0] - c[0]) * f).toFixed(5), +(c[1] + (p[1] - c[1]) * f).toFixed(5)]); };
  const inTime = (t, from, to) => { const m = fmt.toMins(t); return m >= fmt.toMins(from) && m < (to === '24:00' ? 1440 : fmt.toMins(to)); };

  /* ------------------------------------------------------------------ pricing engine */
  /* o: {card, vehicle, pickup, stops[], km?, date, time, helpers, addons{door,tailgate,cover,ret}, wait, demand, customer, merchantId, promo, rules (surcharges), zones, grid, caps, cpf} */
  AF.price = (o) => {
    const s = EM.state();
    const card = o.card; const v = EM.vehicle(o.vehicle); const R = card.rates[v.id]; const X = card.extras; const F = card.fees;
    const pts = [o.pickup].concat(o.stops || []);
    const km = o.km != null ? o.km : EM.geo.roadKm(pts.map(AF.pt));
    const date = o.date || EM.TODAY; const time = o.time || '09:12'; const dow = AF.dow(date); const gridRow = (dow + 6) % 7; const hr = Math.floor(fmt.toMins(time) / 60) % 24;
    const lines = []; const notes = [];
    const add = (key, label, amount, note, extra) => lines.push(Object.assign({ key, label, amount: r2(amount), note }, extra || {}));
    const merchant = o.customer === 'business' && o.merchantId ? (s.merchants || []).find((m) => m.id === o.merchantId) : null;
    const ovs = merchant ? AF.overridesFor(s, merchant.id, v.id, date) : [];
    const mShort = merchant ? merchant.name.replace(/ Pte Ltd$/, '') : '';
    const ovBase = ovs.find((x) => x.kind === 'base');
    add('base', 'Base fare (' + v.short + ')', ovBase ? ovBase.value : R.base, ovBase ? 'Business rate for ' + mShort : null, { group: 'transport' });
    const billed = Math.max(0, Math.floor(km) - (R.inclKm || 0));
    add('distance', 'Distance ' + Number(km).toFixed(1) + ' km', billed * R.perKm, fmt.money(R.perKm) + ' per km × ' + billed + ' km' + (R.inclKm ? ' · first ' + R.inclKm + ' km included' : ''), { group: 'transport' });
    const extraStops = Math.max(0, (o.stops || []).length - 1);
    if (extraStops) { const ovStop = ovs.find((x) => x.kind === 'stop'); const rate = ovStop ? ovStop.value : R.stop; add('stops', 'Extra stop × ' + extraStops, extraStops * rate, fmt.money(rate) + ' per stop' + (ovStop ? ' · business rate' : ''), { group: 'transport' }); }
    const transport = EM.sum(lines, (l) => l.amount);
    const zones = o.zones || s.pricingZones; const rules = (o.rules || s.surcharges).filter((r) => r.status === 'Live' || (o.includeDraft && r.status === 'Draft'));
    rules.forEach((sc) => {
      if (!AF.vehMatch(sc.vehicles, v.id)) return;
      if (sc.kind === 'zone') {
        const z = zones.find((x) => x.id === sc.zoneId); if (!z || z.active === false) return;
        if (!AF.dayIn(sc.days, dow) || !inTime(time, sc.from, sc.to)) return;
        const n = sc.per === 'stop' ? pts.filter((p) => AF.inZone(z, p)).length : pts.some((p) => AF.inZone(z, p)) ? 1 : 0;
        if (!n) return;
        const waived = ovs.find((x) => x.kind === 'waive' && x.target === z.id);
        add(sc.id, sc.name + (n > 1 ? ' × ' + n : ''), waived ? 0 : sc.amount * n, waived ? 'Waived for ' + mShort : sc.per === 'stop' ? fmt.money(sc.amount) + ' per stop in the zone' : null, { group: 'surcharge', rule: sc.id });
      } else if (sc.kind === 'peak') {
        const grid = o.grid || s.peakGrid;
        if (!grid[gridRow][hr]) return;
        const amt = Math.min(sc.cap || 1e9, transport * sc.amount / 100);
        add(sc.id, 'Peak hours ×' + (1 + sc.amount / 100).toFixed(2), amt, (sc.cap && transport * sc.amount / 100 > sc.cap ? 'Capped at ' + fmt.money(sc.cap) : sc.amount + '% of base, distance and stops'), { group: 'surcharge', rule: sc.id });
      } else if (sc.kind === 'time') {
        if (!AF.dayIn(sc.days, dow) || !inTime(time, sc.from, sc.to)) return;
        add(sc.id, sc.name + ' ' + sc.from + '–' + (sc.to === '24:00' ? '00:00' : sc.to), sc.amountType === 'pct' ? transport * sc.amount / 100 : sc.amount, sc.amountType === 'pct' ? '×' + (1 + sc.amount / 100).toFixed(2) + ' on base, distance and stops' : null, { group: 'surcharge', rule: sc.id });
      } else if (sc.kind === 'holiday') {
        if (!AF.HOLIDAYS[date]) return;
        add(sc.id, 'Public holiday · ' + AF.HOLIDAYS[date], transport * sc.amount / 100, '×' + (1 + sc.amount / 100).toFixed(2) + ' on base, distance and stops', { group: 'surcharge', rule: sc.id });
      } else if (sc.kind === 'passthrough') {
        if (!AF.dayIn(sc.days, dow) || !inTime(time, sc.from, sc.to)) return;
        if (!pts.some((p) => AF.inZone(zones.find((z) => z.id === 'Z-CBD') || { center: 'Raffles Place', km: 2 }, p))) return;
        add(sc.id, 'ERP charges', 0, 'Passed through at cost after the trip', { group: 'surcharge', info: true, rule: sc.id });
      }
    });
    const caps = o.caps || s.demandCaps;
    if (o.demand && o.demand > 1 && caps.enabled) {
      const cap = caps[v.group] || 1.3; const m = Math.min(o.demand, cap);
      add('demand', 'Demand ×' + m.toFixed(2), transport * (m - 1), o.demand > cap ? 'Capped at ×' + cap.toFixed(2) + ' for ' + v.groupName.toLowerCase() + 's' : 'Live demand multiplier', { group: 'surcharge' });
    }
    const helpers = Number(o.helpers || 0);
    if (helpers) { if (R.helper == null) notes.push('Helpers are not offered for ' + v.short.toLowerCase() + 's'); else add('helper', 'Helper × ' + helpers, helpers * R.helper, fmt.money(R.helper) + ' each', { group: 'addon' }); }
    const ad = o.addons || {};
    if (ad.door) add('door', 'Door-to-door', X.door, null, { group: 'addon' });
    if (ad.tailgate) { if (v.group === 'light') notes.push('Tailgate lift is for trucks only'); else add('tailgate', 'Tailgate lift', X.tailgate, null, { group: 'addon' }); }
    if (ad.cover) add('cover', 'Extra cover to S$5,000', X.cover, null, { group: 'addon' });
    if (ad.ret) add('return', 'Return trip', (ovBase ? ovBase.value : R.base) * X.returnPct / 100, X.returnPct + '% of the base fare', { group: 'addon' });
    const free = v.group === 'light' ? X.freeLight : v.group === 'trailer' ? X.freeTrailer : X.freeTruck;
    const wait = Number(o.wait || 0);
    if (wait > free) add('waiting', 'Waiting time (' + wait + ' min, ' + free + ' free)', (wait - free) * R.wait, fmt.money(R.wait) + ' per min after ' + free + ' min', { group: 'addon' });
    const before = r2(EM.sum(lines, (l) => l.amount));
    let discounts = 0;
    const ovPct = ovs.find((x) => x.kind === 'pct');
    if (ovPct) { const d = r2(before * ovPct.value / 100); discounts += d; add('override', 'Business rate · ' + mShort + ' ' + (ovPct.value > 0 ? '+' : '−') + Math.abs(ovPct.value) + '%', d, ovPct.scopeLabel, { group: 'discount' }); }
    let promo = null;
    if (o.promo) {
      promo = AF.promoCheck(o.promo, { date, time, vehicle: v.id, pickup: o.pickup, customer: o.customer, merchant, fare: r2(before + discounts), helpers, addons: ad, lines });
      if (promo.ok) { discounts -= promo.amount; add('promo', 'Promo ' + promo.p.code, -promo.amount, promo.desc, { group: 'discount' }); }
    }
    let fare = r2(EM.sum(lines, (l) => l.amount));
    if (fare < R.minFare) { add('minfare', 'Minimum fare top-up', R.minFare - fare, 'Minimum fare ' + fmt.money(R.minFare), { group: 'discount' }); discounts += r2(R.minFare - fare); fare = R.minFare; }
    fare = r2(fare);
    const fee = F.platformFee; const gst = r2(fee * F.gstPct / 100 + 0.0001);
    const total = r2(fare + fee + gst);
    const riderBase = r2(fare - discounts);
    const commission = r2(riderBase * R.comm / 100); const riderGross = r2(riderBase - commission);
    const cpfOn = o.cpf !== false;
    const cpfNet = cpfOn ? r2(riderGross * 0.4) : 0; const cpfWorker = cpfOn ? r2(cpfNet * 0.13) : 0; const cpfOperator = cpfOn ? r2(cpfNet * 0.07) : 0;
    const riderNet = r2(riderGross - cpfWorker);
    const platform = r2(commission + fee + discounts - cpfOperator);
    return { lines, notes, km, billed, fare, fee, gst, total, before, discounts: r2(discounts), riderBase, comm: R.comm, commission, riderGross, cpfNet, cpfWorker, cpfOperator, riderNet, platform, promo, vehicle: v, card };
  };

  /* ------------------------------------------------------------------ last-30-days sample for "Simulate impact" */
  const VW = [['moto', 22], ['car', 20], ['open7', 4], ['open9', 4], ['open12', 4], ['open14', 4], ['open16', 2], ['open18', 1], ['open20', 1], ['cov7', 6], ['cov9', 8], ['cov12', 5], ['cov14', 4], ['cov16', 2], ['cov18', 2], ['cov23', 1], ['trl20', 1], ['trl40', 1]];
  AF.VW = VW;
  let tripCache = null;
  AF.sampleTrips = () => {
    if (tripCache) return tripCache;
    const r = EM.rng(30301);
    const PICK = ['Tai Seng', 'Ubi', 'Jurong Port', 'Tuas', 'Pioneer', 'Changi Business Park', 'Kallang', 'Defu', 'Senoko', 'Kaki Bukit', 'Ang Mo Kio', 'Toh Guan', 'Paya Lebar', 'Alexandra', 'Woodlands', 'Loyang'];
    const DROP = ['Raffles Place', 'Tanjong Pagar', 'Orchard', 'Bugis', 'Novena', 'Toa Payoh', 'Bishan', 'Tampines', 'Bedok', 'Jurong East', 'Clementi', 'Sengkang', 'Punggol', 'Serangoon', 'Hougang', 'Marina Bay', 'Bukit Merah', 'Woodlands', 'Admiralty', 'Paya Lebar', 'Kallang', 'Eunos', 'Chinatown', 'Alexandra'];
    tripCache = Array.from({ length: 720 }, () => {
      const vehicle = r.weighted(VW); const pickup = r.pick(PICK);
      const n = r.weighted([[1, 80], [2, 14], [3, 6]]);
      const stops = Array.from({ length: n }, () => r.pick(DROP.filter((x) => x !== pickup)));
      const hr = r.weighted([[7, 8], [8, 12], [9, 12], [10, 10], [11, 9], [12, 7], [13, 8], [14, 8], [15, 8], [16, 7], [17, 6], [18, 4], [19, 3], [20, 2], [22, 1]]);
      return { vehicle, pickup, stops, helpers: vehicle !== 'moto' && vehicle !== 'car' && r.chance(0.22) ? 1 : 0, date: EM.addDays(EM.TODAY, -r.int(1, 30)), time: String(hr).padStart(2, '0') + ':' + String(r.int(0, 59)).padStart(2, '0'), wait: r.chance(0.25) ? r.int(4, 22) : 0 };
    });
    return tripCache;
  };
  AF.ORDERS_30D = 37406;
  AF.impact = (a, b) => {
    const trips = AF.sampleTrips(); const k = AF.ORDERS_30D / trips.length;
    const byG = {}; AF.GROUPS.forEach((g) => { byG[g.id] = { id: g.id, name: g.name, n: 0, a: 0, b: 0, changed: 0, ra: 0, rb: 0 }; });
    let A = 0, B = 0, changed = 0, RA = 0, RB = 0, CA = 0, CB = 0; const byV = {};
    trips.forEach((t) => {
      const pa = AF.price(Object.assign({ card: a }, t)); const pb = AF.price(Object.assign({ card: b }, t));
      const g = byG[pa.vehicle.group]; g.n++; g.a += pa.fare; g.b += pb.fare; g.ra += pa.riderGross; g.rb += pb.riderGross;
      if (Math.abs(pa.fare - pb.fare) > 0.004 || Math.abs(pa.commission - pb.commission) > 0.004) { changed++; g.changed++; }
      A += pa.fare; B += pb.fare; RA += pa.riderGross; RB += pb.riderGross; CA += pa.commission; CB += pb.commission;
      const bv = (byV[t.vehicle] = byV[t.vehicle] || { id: t.vehicle, n: 0, a: 0, b: 0 }); bv.n++; bv.a += pa.fare; bv.b += pb.fare;
    });
    return {
      orders: AF.ORDERS_30D, fareA: A * k, fareB: B * k, fareDelta: (B - A) * k, farePct: AF.pctChange(A, B), changedPct: (changed / trips.length) * 100,
      avgChange: changed ? ((B - A) / changed) : 0, riderDelta: (RB - RA) * k, riderPct: AF.pctChange(RA, RB), commDelta: (CB - CA) * k, commPct: AF.pctChange(CA, CB),
      groups: Object.values(byG).map((g) => Object.assign(g, { pct: AF.pctChange(g.a, g.b), share: (g.changed / Math.max(1, g.n)) * 100 })),
      vehicles: Object.values(byV).map((x) => Object.assign(x, { pct: AF.pctChange(x.a, x.b), avg: (x.b - x.a) / x.n })).sort((x, y) => Math.abs(y.pct) - Math.abs(x.pct)),
    };
  };

  /* ------------------------------------------------------------------ promotions */
  EM.seed('promotions', [
    { code: 'NEWBIZ20', type: 'pct', value: 20, cap: 15, minSpend: 0, vehicles: 'all', zone: 'all', window: 'any', who: 'newbiz', whoLabel: 'New business accounts, first 3 orders', perUser: 3, budget: 5000, spent: 3120, spentNov: 842.5, redemptions: 208, today: 11, from: '2026-10-01', to: '2026-12-31', status: 'Live', createdBy: 'Kenneth Yeo', approvedBy: 'Sarah Chua', created: '2026-09-24' },
    { code: 'TRUCK10', type: 'fixed', value: 10, minSpend: 80, vehicles: 'trucks', zone: 'all', window: 'any', who: 'all', whoLabel: 'Trucks only · 1 per user per week', perUser: 1, perPeriod: 'week', budget: 8000, spent: 7360, spentNov: 7360, redemptions: 736, today: 92, from: '2026-11-01', to: '2026-11-30', status: 'Live', createdBy: 'Daniel Koh', approvedBy: 'Kenneth Yeo', created: '2026-10-26' },
    { code: 'FIRSTRIDE', type: 'fixed', value: 8, minSpend: 15, vehicles: 'all', zone: 'all', window: 'any', who: 'new', whoLabel: 'New personal accounts, first order', perUser: 1, budget: 24000, spent: 15912, spentNov: 1184, redemptions: 1989, today: 29, from: '2026-01-01', to: '2026-12-31', status: 'Live', createdBy: 'Kenneth Yeo', approvedBy: 'Sarah Chua', created: '2025-12-18' },
    { code: 'FREEDOOR', type: 'addon', addon: 'door', value: 15, minSpend: 0, vehicles: 'car', zone: 'all', window: 'any', who: 'personal', whoLabel: 'Personal accounts · car', perUser: 2, budget: 3000, spent: 1185, spentNov: 1185, redemptions: 79, today: 14, from: '2026-11-01', to: '2026-11-30', status: 'Live', createdBy: 'Kenneth Yeo', approvedBy: 'Daniel Koh', created: '2026-10-28' },
    { code: 'EASTMOVE', type: 'fixed', value: 5, minSpend: 30, vehicles: 'all', zone: 'East', window: 'offpeak', who: 'all', whoLabel: 'East zone pickups · weekdays 10:00–16:00', perUser: 4, budget: 4000, spent: 0, spentNov: 0, redemptions: 0, today: 0, from: '2026-11-16', to: '2026-12-13', status: 'Scheduled', createdBy: 'Daniel Koh', approvedBy: 'Kenneth Yeo', created: '2026-11-05' },
    { code: 'HELPER1', type: 'addon', addon: 'helper', value: 30, minSpend: 100, vehicles: 'covered', zone: 'all', window: 'monthu', who: 'business', whoLabel: 'Business accounts · covered trucks · Mon–Thu', perUser: 4, budget: 6000, spent: 2160, spentNov: 1350, redemptions: 72, today: 0, from: '2026-10-12', to: '2026-12-15', status: 'Paused', pausedNote: 'Paused by Kenneth Yeo on Fri 6 Nov · checking repeat use by two accounts', createdBy: 'Kenneth Yeo', approvedBy: 'Sarah Chua', created: '2026-10-05' },
    { code: 'XMAS15', type: 'pct', value: 15, cap: 25, minSpend: 0, vehicles: 'all', zone: 'all', window: 'any', who: 'all', whoLabel: 'All vehicles and zones · 1 per user per day', perUser: 1, perPeriod: 'day', budget: 12000, spent: 0, spentNov: 0, redemptions: 0, today: 0, from: '2026-12-01', to: '2026-12-26', status: 'Pending approval', submittedBy: 'Daniel Koh', submittedAt: 'Mon, 9 Nov 2026, 16:05', approver: 'Kenneth Yeo', createdBy: 'Daniel Koh', created: '2026-11-09' },
    { code: 'OUTLET5', type: 'fixed', value: 5, minSpend: 0, vehicles: 'car', zone: 'Central', window: 'morning', who: 'all', whoLabel: 'Car · CBD · Mon–Fri 06:30–10:00', perUser: 5, budget: null, spent: 0, spentNov: 0, redemptions: 0, today: 0, from: null, to: null, status: 'Draft', createdBy: 'Daniel Koh', created: '2026-11-03' },
    { code: 'CNY2027', type: 'pct', value: 12, cap: 20, minSpend: 50, vehicles: 'trucks', zone: 'all', window: 'any', who: 'all', whoLabel: 'All trucks · min spend S$50', perUser: 2, budget: 10000, spent: 0, spentNov: 0, redemptions: 0, today: 0, from: '2027-01-20', to: '2027-02-03', status: 'Draft', createdBy: 'Kenneth Yeo', created: '2026-11-08' },
    { code: 'DEEPAVALI8', type: 'pct', value: 8, cap: 10, minSpend: 0, vehicles: 'all', zone: 'all', window: 'any', who: 'all', whoLabel: 'Everyone · 1 per user', perUser: 1, budget: 4000, spent: 504.9, spentNov: 504.9, redemptions: 81, today: 0, from: '2026-11-02', to: '2026-11-09', status: 'Ended', createdBy: 'Kenneth Yeo', approvedBy: 'Sarah Chua', created: '2026-10-20' },
    { code: 'MOTO3', type: 'fixed', value: 3, minSpend: 0, vehicles: 'moto', zone: 'East', window: 'any', who: 'all', whoLabel: 'Motorcycle · East zone', perUser: 3, budget: 2000, spent: 2000, spentNov: 0, redemptions: 667, today: 0, from: '2026-09-15', to: '2026-10-31', status: 'Ended', endNote: 'Ended Sat 31 Oct 23:59 · budget fully used', createdBy: 'Daniel Koh', approvedBy: 'Kenneth Yeo', created: '2026-09-10' },
  ]);
  EM.seed('promoLog', [
    { at: 'Today 09:40', code: 'TRUCK10', text: 'passed 90% of budget · Kenneth Yeo alerted' },
    { at: 'Mon 9 Nov 16:05', code: 'XMAS15', text: 'submitted for approval by Daniel Koh' },
    { at: 'Mon 9 Nov 23:59', code: 'DEEPAVALI8', text: 'ended on schedule · S$504.90 spent' },
    { at: 'Fri 6 Nov 15:22', code: 'HELPER1', text: 'paused by Kenneth Yeo · repeat use by two accounts' },
    { at: 'Sat 31 Oct 23:59', code: 'MOTO3', text: 'ended · budget fully used' },
    { at: 'Thu 1 Oct 00:00', code: 'NEWBIZ20', text: 'went live · approved by Sarah Chua' },
  ]);
  AF.PROMO_TYPES = { pct: 'Percentage', fixed: 'Fixed amount', addon: 'Free add-on' };
  AF.ADDON_PRICE = { helper: 30, door: 15, tailgate: 25 };
  AF.ADDON_NAME = { helper: 'Free helper', door: 'Free door-to-door', tailgate: 'Free tailgate lift' };
  AF.WINDOWS = { any: 'Any time', morning: 'Weekdays 06:30–10:00', offpeak: 'Weekdays 10:00–16:00', weekend: 'Weekends only', monthu: 'Mon–Thu' };
  AF.WHO = { all: 'Everyone', new: 'New users only', newbiz: 'New business accounts', business: 'Business accounts', personal: 'Personal accounts' };
  AF.promoValue = (p) => (p.type === 'pct' ? p.value + '%' : p.type === 'fixed' ? fmt.money(p.value) + ' off' : AF.ADDON_NAME[p.addon] || 'Free add-on');
  AF.promoValueSub = (p) => (p.type === 'pct' && p.cap ? 'cap ' + fmt.money(p.cap) : p.minSpend ? 'min spend ' + fmt.money(p.minSpend) : p.type === 'addon' ? 'worth ' + fmt.money(p.value) : '');
  AF.promoValidity = (p) => {
    if (!p.from) return 'Not set';
    const a = p.from, b = p.to; const sameY = a.slice(0, 4) === b.slice(0, 4); const sameM = sameY && a.slice(0, 7) === b.slice(0, 7);
    return sameM ? Number(a.slice(8)) + '–' + fmt.dateMed(b) : sameY ? fmt.dateShort(a) + ' – ' + fmt.dateMed(b) : fmt.dateMed(a) + ' – ' + fmt.dateMed(b);
  };
  AF.windowOk = (w, date, time) => {
    const d = AF.dow(date); const m = fmt.toMins(time);
    if (w === 'morning') return d >= 1 && d <= 5 && m >= 390 && m < 600;
    if (w === 'offpeak') return d >= 1 && d <= 5 && m >= 600 && m < 960;
    if (w === 'weekend') return d === 0 || d === 6;
    if (w === 'monthu') return d >= 1 && d <= 4;
    return true;
  };
  AF.promoCheck = (code, c) => {
    const s = EM.state(); const p = (s.promotions || []).find((x) => x.code === String(code).trim().toUpperCase());
    const no = (error) => ({ ok: false, error, p });
    if (!p) return no('No coupon with this code');
    if (p.status === 'Paused') return no(p.code + ' is paused');
    if (p.status === 'Ended') return no(p.code + ' has ended');
    if (p.status === 'Draft' || p.status === 'Pending approval') return no(p.code + ' is not live yet (' + p.status.toLowerCase() + ')');
    if (p.from && (c.date < p.from || c.date > p.to)) return no('Valid ' + AF.promoValidity(p));
    if (p.budget && p.spent >= p.budget) return no('Budget fully used');
    if (!AF.vehMatch(p.vehicles, c.vehicle)) return no('Not valid for ' + EM.vehicle(c.vehicle).short.toLowerCase() + 's');
    if (p.zone !== 'all' && EM.geo.zoneOf(c.pickup) !== p.zone) return no('Pickup must be in the ' + p.zone + ' zone');
    if (!AF.windowOk(p.window, c.date, c.time)) return no('Only ' + AF.WINDOWS[p.window].toLowerCase());
    if (p.who === 'new' && c.customer !== 'new') return no('New personal accounts only');
    if (p.who === 'personal' && c.customer === 'business') return no('Personal accounts only');
    if (p.who === 'business' && c.customer !== 'business') return no('Business accounts only');
    if (p.who === 'newbiz' && !(c.customer === 'business' && c.merchant && c.merchant.since >= '2026-08-01')) return no('New business accounts only (joined in the last 90 days)');
    if (p.minSpend && c.fare < p.minSpend) return no('Minimum spend ' + fmt.money(p.minSpend));
    let amount = 0, desc = '';
    if (p.type === 'pct') { amount = Math.min(p.cap || 1e9, r2(c.fare * p.value / 100)); desc = p.value + '% off' + (p.cap ? ', cap ' + fmt.money(p.cap) : ''); }
    else if (p.type === 'fixed') { amount = Math.min(p.value, c.fare); desc = fmt.money(p.value) + ' off'; }
    else {
      const line = c.lines.find((l) => l.key === p.addon || (p.addon === 'helper' && l.key === 'helper'));
      if (!line) return no('Add ' + (p.addon === 'helper' ? 'a helper' : p.addon === 'door' ? 'door-to-door' : 'a tailgate lift') + ' to use this coupon');
      amount = p.addon === 'helper' ? Math.min(line.amount, p.value) : line.amount; desc = AF.ADDON_NAME[p.addon];
    }
    return { ok: true, p, amount: r2(amount), desc };
  };

  /* ------------------------------------------------------------------ rider population (shared by payouts + CPF) */
  const BANKS = [['DBS', 10, '7171'], ['POSB', 10, '7171'], ['OCBC', 12, '7339'], ['UOB', 10, '7375'], ['Maybank', 11, '7302'], ['Standard Chartered', 10, '9496']];
  AF.BANKS = BANKS.map(([name, len, code]) => ({ name, len, code }));
  AF.bankLen = (name) => (AF.BANKS.find((b) => b.name === name) || { len: 10 }).len;
  const FIXED_PEOPLE = [
    ['R-11872', 'Nur Aisyah', 'open9', '1997-02-11', 'Mandatory', 'POSB •• 3378'],
    ['R-12045', 'Ravi Shankar', 'cov9', '1996-08-30', 'Mandatory', 'OCBC •• 5532'],
    ['R-10233', 'Lim Teck Soon', 'open9', '1972-05-04', 'Not opted in', 'UOB •• 9014'],
    ['R-13690', 'Rajesh Kumar', 'cov9', '1993-01-19', 'Opted in', 'DBS •• 6640'],
    ['R-13318', 'Muhammad Hafiz', 'cov7', '1998-04-02', 'Mandatory', 'OCBC •• 1187'],
    ['R-10977', 'Tan Boon Huat', 'open9', '1968-10-15', 'Not opted in', 'UOB •• 4420'],
    ['R-12261', 'Siva Rajan', 'cov7', '1995-12-01', 'Mandatory', 'DBS •• 0931'],
    ['R-15530', 'Kavitha Raman', 'car', '1992-03-27', 'Opted in', 'DBS •• 7720'],
    ['R-18821', 'Jonathan Teo', 'moto', '2003-09-12', 'Mandatory', 'POSB •• 6105'],
    ['R-12904', 'Hidayat Rahim', 'cov12', '1999-06-21', 'Mandatory', 'UOB •• 2286'],
    ['R-16207', 'Ong Wei Lun', 'open12', '1997-11-08', 'Mandatory', 'OCBC •• 4019'],
    ['R-19045', 'Farid Ismail', 'car', '2001-02-17', 'Mandatory', 'DBS •• 8832'],
  ];
  const CAT_TARGET = { Mandatory: 1204, 'Opted in': 702, 'Not opted in': 1031 };
  let popCache = null;
  AF.population = () => {
    if (popCache) return popCache;
    const s = EM.state(); const r = EM.rng(29371);
    const people = []; const ids = new Set();
    (s.riders || []).forEach((rd) => {
      const by = Number(String(rd.dob).slice(0, 4));
      const cat = by >= 1995 ? 'Mandatory' : by >= 1991 && AF.hash(rd.id) % 3 !== 0 ? 'Opted in' : 'Not opted in';
      people.push({ id: rd.id, name: rd.name, vehicle: rd.vehicle, dob: rd.dob, residency: rd.residency, bank: rd.bank, cat, real: true, suspended: rd.status === 'Suspended' }); ids.add(rd.id);
    });
    FIXED_PEOPLE.forEach(([id, name, vehicle, dob, cat, bank]) => { people.push({ id, name, vehicle, dob, residency: id === 'R-16207' ? 'Singapore Citizen' : 'Singapore Citizen', bank, cat, fixed: true }); ids.add(id); });
    const left = Object.assign({}, CAT_TARGET); people.forEach((p) => { left[p.cat]--; });
    const cats = r.shuffle([].concat(...Object.keys(left).map((k) => Array(Math.max(0, left[k])).fill(k))));
    let next = 10004;
    cats.forEach((cat) => {
      do { next += r.int(1, 4); } while (ids.has('R-' + next));
      const id = 'R-' + next; ids.add(id);
      const by = cat === 'Mandatory' ? r.int(1995, 2005) : cat === 'Opted in' ? r.int(1991, 1994) : r.chance(0.85) ? r.int(1962, 1990) : r.int(1991, 1994);
      const b = r.pick(BANKS);
      people.push({ id, name: EM.personName(r), vehicle: r.weighted(VW), dob: by + '-' + String(r.int(1, 12)).padStart(2, '0') + '-' + String(r.int(1, 28)).padStart(2, '0'), residency: r.chance(0.84) ? 'Singapore Citizen' : 'Permanent Resident', bank: b[0] + ' •• ' + String(r.int(0, 9999)).padStart(4, '0'), cat });
    });
    popCache = people;
    return people;
  };
  AF.age = (dob, at) => { const a = at || '2026-10-31'; let y = Number(a.slice(0, 4)) - Number(dob.slice(0, 4)); if (a.slice(5) < dob.slice(5)) y--; return y; };
  AF.acctNo = (p) => { const bank = p.bank.split(' •• ')[0]; const len = AF.bankLen(bank); const tail = p.bank.split(' •• ')[1] || '0000'; const x = String(AF.hash(p.id + 'acct')).padStart(10, '7'); return (x + x).slice(0, len - 4) + tail; };

  /* ------------------------------------------------------------------ payout batches */
  EM.seed('payoutBatches', [
    { id: 'PB-2026-W45', week: 45, from: '2026-11-02', to: '2026-11-08', pays: '2026-11-11', riders: 1744, net: 1206880.4, status: 'Awaiting second approver', preparedBy: 'Michelle Tan', preparedAt: 'Mon 9 Nov 17:40', fileAt: 'Mon 9 Nov 17:42', approvedBy: null, approvedAt: null, sentAt: null, paidAt: null, bankRef: null, lines: {}, current: true },
    { id: 'PB-2026-W44', week: 44, from: '2026-10-26', to: '2026-11-01', pays: '2026-11-04', riders: 1731, net: 1187420.65, status: 'Paid', preparedBy: 'Michelle Tan', preparedAt: 'Mon 2 Nov 17:35', fileAt: 'Mon 2 Nov 17:38', approvedBy: 'Daniel Koh', approvedAt: 'Tue 3 Nov 10:12', sentAt: 'Wed 4 Nov 06:00', paidAt: 'Wed 4 Nov 09:20', bankRef: 'DBS-IDEAL-20261104-0044', lines: {} },
    { id: 'PB-2026-W43', week: 43, from: '2026-10-19', to: '2026-10-25', pays: '2026-10-28', riders: 1702, net: 1164905.1, status: 'Paid', preparedBy: 'Michelle Tan', preparedAt: 'Mon 26 Oct 17:31', fileAt: 'Mon 26 Oct 17:33', approvedBy: 'Sarah Chua', approvedAt: 'Tue 27 Oct 09:48', sentAt: 'Wed 28 Oct 06:00', paidAt: 'Wed 28 Oct 09:05', bankRef: 'DBS-IDEAL-20261028-0043', lines: {} },
    { id: 'PB-2026-W42', week: 42, from: '2026-10-12', to: '2026-10-18', pays: '2026-10-21', riders: 1688, net: 1139277.85, status: 'Paid', preparedBy: 'Felicia Ho', preparedAt: 'Mon 19 Oct 17:44', fileAt: 'Mon 19 Oct 17:46', approvedBy: 'Michelle Tan', approvedAt: 'Tue 20 Oct 11:02', sentAt: 'Wed 21 Oct 06:00', paidAt: 'Wed 21 Oct 09:12', bankRef: 'DBS-IDEAL-20261021-0042', lines: {} },
    { id: 'PB-2026-W41', week: 41, from: '2026-10-05', to: '2026-10-11', pays: '2026-10-14', riders: 1659, net: 1121064.3, status: 'Paid', preparedBy: 'Michelle Tan', preparedAt: 'Mon 12 Oct 17:29', fileAt: 'Mon 12 Oct 17:30', approvedBy: 'Daniel Koh', approvedAt: 'Tue 13 Oct 10:40', sentAt: 'Wed 14 Oct 06:00', paidAt: 'Wed 14 Oct 09:08', bankRef: 'DBS-IDEAL-20261014-0041', lines: {} },
    { id: 'PB-2026-W40', week: 40, from: '2026-09-28', to: '2026-10-04', pays: '2026-10-07', riders: 1640, net: 1098512.75, status: 'Paid', preparedBy: 'Michelle Tan', preparedAt: 'Mon 5 Oct 17:36', fileAt: 'Mon 5 Oct 17:38', approvedBy: 'Sarah Chua', approvedAt: 'Tue 6 Oct 09:55', sentAt: 'Wed 7 Oct 06:00', paidAt: 'Wed 7 Oct 09:15', bankRef: 'DBS-IDEAL-20261007-0040', lines: {} },
  ]);
  const AVG_FARE = { moto: 13, car: 30, open7: 62, open9: 78, open12: 98, open14: 125, open16: 155, open18: 195, open20: 245, cov7: 70, cov9: 88, cov12: 108, cov14: 133, cov16: 165, cov18: 205, cov23: 265, trl20: 430, trl40: 660 };
  /* design lines for W45 (cents exact): [id, jobs, fare, commission, adj, adjReason, hold] */
  const W45_FIXED = [
    ['R-20418', 23, 164808, 26369, 0, null, null],
    ['R-11872', 31, 121250, 19400, -1500, 'Cash owed netted', null],
    ['R-12045', 21, 187625, 30020, 0, null, null],
    ['R-10233', 14, 264000, 42240, 600, 'Late waiting fee', null],
    ['R-13690', 17, 150500, 24080, 0, null, null],
    ['R-13318', 28, 105749, 16920, 0, null, 'Name mismatch with bank record'],
    ['R-10977', 9, 85274, 13644, 0, null, 'Account closed'],
    ['R-12261', 16, 73112, 11698, 0, null, 'Invalid account number'],
  ];
  const ADJ = [['Cash owed netted', -500, -4000], ['Late waiting fee', 200, 1200], ['Damage claim deduction', -2000, -6000], ['Weekly quest bonus', 3000, 5000], ['Tolls and parking reimbursed', 300, 1800], ['Goodwill top-up', 1000, 1000]];
  const lineCache = {};
  const cpfOf = (earnC, liable) => (liable ? Math.round(Math.round(earnC * 0.4) * 13 / 100) : 0);
  AF.batchLinesBase = (b) => {
    if (lineCache[b.id]) return lineCache[b.id];
    const pop = AF.population(); const r = EM.rng(7000 + b.week);
    const byId = {}; pop.forEach((p) => { byId[p.id] = p; });
    const fixedRows = b.week === 45 ? W45_FIXED : [['R-20418', b.week === 44 ? 26 : r.int(18, 27), b.week === 44 ? 186633 : null, b.week === 44 ? 29861 : null, 0, null, null]];
    const chosen = new Set(fixedRows.map((x) => x[0]));
    const pool = r.shuffle(pop.filter((p) => !chosen.has(p.id) && !p.suspended));
    const others = pool.slice(0, b.riders - fixedRows.length);
    const lines = [];
    const mk = (p, jobs, fareC, earnC, adjC, adjReason, hold) => {
      const liable = p.cat !== 'Not opted in'; const cpfC = cpfOf(earnC, liable);
      return { id: p.id, name: p.name, vehicle: p.vehicle, group: EM.vehicle(p.vehicle).group, cat: p.cat, real: !!p.real, bank: p.bank, jobs, fare: fareC, comm: fareC - earnC, earn: earnC, cpf: cpfC, adj: adjC, adjReason, net: earnC - cpfC + adjC, hold, liable };
    };
    fixedRows.forEach(([id, jobs, fareC, commC, adjC, adjReason, hold]) => {
      const p = byId[id]; if (!p) return;
      if (fareC == null) { const v = EM.vehicle(p.vehicle); fareC = Math.round(jobs * AVG_FARE[v.id] * 100 * r.float(0.85, 1.1)); commC = Math.round(fareC * COMM[v.id] / 100); }
      lines.push(mk(p, jobs, fareC, fareC - commC, adjC, adjReason, hold));
    });
    const gen = others.map((p) => {
      const v = EM.vehicle(p.vehicle); const light = v.group === 'light';
      const tier = r.weighted([['part', 30], ['regular', 50], ['heavy', 20]]);
      let jobs = tier === 'part' ? r.int(2, 10) : tier === 'regular' ? r.int(11, 26) : r.int(27, 42);
      if (light) jobs = Math.round(jobs * 1.7);
      if (v.group === 'trailer') jobs = Math.max(2, Math.round(jobs * 0.35));
      const fareC = Math.round(jobs * AVG_FARE[v.id] * 100 * r.float(0.75, 1.25));
      const earnC = Math.round(fareC * (1 - COMM[v.id] / 100));
      let adjC = 0, adjReason = null;
      if (r.chance(0.04)) { const a = r.pick(ADJ); adjC = Math.round(r.int(a[1], a[2]) / 10) * 10; adjReason = a[0]; }
      return { p, jobs, fareC, earnC, adjC, adjReason, rate: COMM[v.id] };
    });
    /* scale generated earnings so the batch total is exact */
    const fixedNet = EM.sum(lines, (l) => l.net); const target = Math.round(b.net * 100);
    const adjSum = EM.sum(gen, (g) => g.adjC);
    const effSum = EM.sum(gen, (g) => g.earnC - cpfOf(g.earnC, g.p.cat !== 'Not opted in'));
    const k = (target - fixedNet - adjSum) / effSum;
    gen.forEach((g) => { g.earnC = Math.max(1000, Math.round(g.earnC * k)); g.fareC = Math.round(g.earnC / (1 - g.rate / 100)); });
    let rows = gen.map((g) => mk(g.p, g.jobs, g.fareC, g.earnC, g.adjC, g.adjReason, null));
    const resid = target - fixedNet - EM.sum(rows, (l) => l.net);
    const fixRow = rows.find((l) => !l.liable && !l.adj);
    if (fixRow && resid) { fixRow.earn += resid; fixRow.fare = Math.round(fixRow.earn / (1 - COMM[fixRow.vehicle] / 100)); fixRow.comm = fixRow.fare - fixRow.earn; fixRow.net = fixRow.earn - fixRow.cpf + fixRow.adj; }
    rows.forEach((l) => { l.comm = l.fare - l.earn; });
    const all = lines.concat(rows);
    lineCache[b.id] = all;
    return all;
  };
  /* lines with the batch's saved edits applied; amounts in dollars */
  AF.batchLines = (b) => AF.batchLinesBase(b).map((l) => {
    const o = (b.lines || {})[l.id] || {};
    const adj = o.adj != null ? o.adj : l.adj;
    const hold = o.hold !== undefined ? o.hold : l.hold;
    const status = b.status === 'Paid' ? 'Paid' : hold ? 'On hold' : o.released ? 'Released' : 'Ready';
    return { id: l.id, name: l.name, vehicle: l.vehicle, group: l.group, cat: l.cat, real: l.real, bank: o.bank || l.bank, jobs: l.jobs, fare: l.fare / 100, comm: l.comm / 100, earn: l.earn / 100, cpf: l.cpf / 100, adj: adj / 100, adjReason: o.adjReason !== undefined ? o.adjReason : l.adjReason, adjNote: o.adjNote, net: (l.earn - l.cpf + adj) / 100, hold, holdNote: o.holdNote, released: !!o.released, status, liable: l.liable, adjusted: adj !== 0, fixedBank: !!o.bank };
  });
  AF.batchTotals = (lines) => {
    const c = (f) => Math.round(EM.sum(lines, (l) => Math.round(f(l) * 100))) / 100;
    const held = lines.filter((l) => l.hold);
    return { riders: lines.length, fare: c((l) => l.fare), comm: c((l) => l.comm), earn: c((l) => l.earn), adjPlus: c((l) => Math.max(0, l.adj)), adjMinus: c((l) => Math.min(0, l.adj)), adj: c((l) => l.adj), cpf: c((l) => l.cpf), net: c((l) => l.net), held: held.length, heldAmt: c((l) => (l.hold ? l.net : 0)), fileLines: lines.length - held.length, fileAmt: c((l) => (l.hold ? 0 : l.net)), adjusted: lines.filter((l) => l.adjusted).length, high: lines.filter((l) => l.net > 2000).length };
  };
  AF.batch = (s, id) => (s.payoutBatches || []).find((b) => b.id === id);

  /* ------------------------------------------------------------------ CPF run (October 2026) */
  EM.seed('cpfRun', {
    month: '2026-10', label: 'October 2026', status: 'Ready for review', due: '2026-11-14', preparedBy: 'Michelle Tan', calculatedAt: 'Mon 9 Nov 02:00', openedAt: '09:31',
    workers: 1906, mandatory: 1204, optedIn: 702, notOptedIn: 1031, worker: 184210.55, operator: 99190.3,
    exceptions: [
      { id: 'EX-1', rider: 'R-20774', name: 'Daryl Seet', kind: 'Excluded', tone: 'danger', text: 'Date of birth and NRIC missing, excluded until fixed', action: 'Fix record', status: 'Open' },
      { id: 'EX-2', rider: 'R-15530', name: 'Kavitha Raman', kind: 'Part month', tone: 'info', text: 'Opted in 17 Oct, contributions start from the opt-in date', action: 'View calculation', status: 'Open' },
      { id: 'EX-3', rider: 'R-18821', name: 'Jonathan Teo', kind: 'No contribution', tone: 'neutral', text: 'Net earnings below S$50, no contribution', action: 'View slip', status: 'Open' },
      { id: 'EX-4', rider: 'R-12904', name: 'Hidayat Rahim', kind: 'Refund S$12.40', tone: 'warn', text: 'Over-deduction S$12.40 in September, refunded in this run', action: 'View refund', status: 'Open' },
      { id: 'EX-5', rider: 'R-16207', name: 'Ong Wei Lun', kind: 'Residency changed', tone: 'warn', text: 'Permanent Resident to Singapore Citizen on 12 Oct · confirm the rate', action: 'Confirm residency', status: 'Open' },
      { id: 'EX-6', rider: 'R-19045', name: 'Farid Ismail', kind: 'Negative earnings', tone: 'danger', text: 'Claim deduction left October at −S$38.60 · contribution set to S$0.00', action: 'Review', status: 'Open' },
    ],
    checks: { ledger: true, sync: true, exceptions: false, payouts: true },
    reviewedBy: null, reviewedAt: null, approvedBy: null, approvedAt: null, file: null, submittedAt: null, reference: null, paidAt: null,
    lastSync: 'Mon, 9 Nov 2026, 23:10', checked: 2937, syncChanges: 3,
    history: [
      { month: 'Sep 2026', submitted: '13 Oct', workers: 1871, worker: 174792.51, operator: 94122.89, total: 268915.4, ref: 'CPF-PW-202609-00418', status: 'Paid' },
      { month: 'Aug 2026', submitted: '12 Sep', workers: 1838, worker: 170302.72, operator: 91701.46, total: 262004.18, ref: 'CPF-PW-202608-00418', status: 'Paid' },
      { month: 'Jul 2026', submitted: '13 Aug', workers: 1796, worker: 166151.53, operator: 89466.21, total: 255617.74, ref: 'CPF-PW-202607-00418', status: 'Paid' },
      { month: 'Jun 2026', submitted: '13 Jul', workers: 1752, worker: 160818.87, operator: 86594.77, total: 247413.64, ref: 'CPF-PW-202606-00418', status: 'Paid' },
      { month: 'May 2026', submitted: '12 Jun', workers: 1709, worker: 154907.04, operator: 83411.48, total: 238318.52, ref: 'CPF-PW-202605-00418', status: 'Paid' },
    ],
  });
  let cpfCache = null;
  AF.cpfLines = () => {
    if (cpfCache) return cpfCache;
    const pop = AF.population().filter((p) => p.cat !== 'Not opted in');
    const r = EM.rng(202610);
    const W = 18421055, O = 9919030;
    const FIX = { 'R-20418': [52, 542000], 'R-15530': [11, 124000], 'R-18821': [3, 10500], 'R-19045': [2, -3860] };
    const lines = pop.map((p) => {
      const v = EM.vehicle(p.vehicle); const f = FIX[p.id];
      const tier = r.weighted([['part', 30], ['regular', 52], ['heavy', 18]]);
      const jobs = f ? f[0] : Math.max(1, Math.round((tier === 'part' ? r.int(4, 24) : tier === 'regular' ? r.int(25, 60) : r.int(61, 110)) * (v.group === 'light' ? 1.6 : v.group === 'trailer' ? 0.3 : 1)));
      const gross = f ? f[1] : Math.round(jobs * AVG_FARE[v.id] * (1 - COMM[v.id] / 100) * 100 * r.float(0.7, 1.15));
      return { id: p.id, name: p.name, real: !!p.real, dob: p.dob, age: AF.age(p.dob), residency: p.residency, cat: p.cat, vehicle: p.vehicle, jobs, gross, fixed: !!f, part: p.id === 'R-15530' };
    });
    const calc = (l) => { l.net = l.gross > 0 ? Math.round(l.gross * 0.4) : 0; const ok = l.net >= 5000; l.worker = ok ? Math.round(l.net * 13 / 100) : 0; l.operator = ok ? Math.round(l.net * 7 / 100) : 0; };
    lines.forEach(calc);
    const free = lines.filter((l) => !l.fixed);
    const fixedW = EM.sum(lines.filter((l) => l.fixed), (l) => l.worker);
    const k = ((W - fixedW) / 0.13 / 0.4) / EM.sum(free, (l) => l.gross);
    free.forEach((l) => { l.gross = Math.max(13000, Math.round(l.gross * k)); calc(l); });
    let dw = W - EM.sum(lines, (l) => l.worker), dO = O - EM.sum(lines, (l) => l.operator);
    for (let pass = 0; pass < 3 && (dw || dO); pass++) {
      for (const l of free) {
        if (!dw && !dO) break;
        let best = null;
        for (let d = -400; d <= 400; d++) {
          const g = l.gross + d; const n = Math.round(g * 0.4); const w = Math.round(n * 13 / 100), o = Math.round(n * 7 / 100);
          const nw = dw - (w - l.worker), no = dO - (o - l.operator); const sc = Math.abs(nw) * 2 + Math.abs(no) * 2 + Math.abs(d) / 1000;
          if (!best || sc < best.sc) best = { sc, g, n, w, o, nw, no };
        }
        if (best && Math.abs(best.nw) + Math.abs(best.no) < Math.abs(dw) + Math.abs(dO)) { l.gross = best.g; l.net = best.n; l.worker = best.w; l.operator = best.o; dw = best.nw; dO = best.no; }
      }
    }
    cpfCache = lines.map((l) => ({ id: l.id, name: l.name, real: l.real, dob: l.dob, age: l.age, residency: l.residency, cat: l.cat, vehicle: l.vehicle, jobs: l.jobs, gross: l.gross / 100, deduction: (l.gross - l.net) / 100, net: l.net / 100, worker: l.worker / 100, operator: l.operator / 100, total: (l.worker + l.operator) / 100, part: l.part, status: l.gross <= 0 ? 'Negative earnings' : l.worker ? (l.part ? 'Part month' : 'Full rate') : 'No contribution' }));
    return cpfCache;
  };
  AF.CPF_RATES = [
    ['35 and under', 13, 7, 15, 9.5], ['Above 35 to 45', 12.5, 6.5, 14.5, 9], ['Above 45 to 50', 12, 6, 14, 8.5], ['Above 50 to 55', 11, 5.5, 13, 7.5],
    ['Above 55 to 60', 8, 4.5, 9.5, 6], ['Above 60 to 65', 5.5, 3, 6.5, 4], ['Above 65 to 70', 3.5, 2.5, 4, 3], ['Above 70', 3, 2, 3.5, 2.5],
  ];

  /* ------------------------------------------------------------------ finance (November 2026 to date, 1–9 Nov) */
  const GMV_DAYS = [142604.1, 236812.45, 241498.3, 238915.7, 246187.25, 258402.9, 188276.6, 139714.85, 255858.45];
  const TAKE = [0.1546, 0.1529, 0.1531, 0.1529, 0.1533, 0.1527, 0.154, 0.1549, 0.1527];
  const NET_DAYS = GMV_DAYS.map((g, i) => r2(g * TAKE[i]));
  NET_DAYS[8] = r2(298412.3 - EM.sum(NET_DAYS.slice(0, 8)));
  AF.FIN = {
    days: ['Sun 1', 'Mon 2', 'Tue 3', 'Wed 4', 'Thu 5', 'Fri 6', 'Sat 7', 'Sun 8', 'Mon 9'], dates: ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08', '2026-11-09'],
    gmvDays: GMV_DAYS, netDays: NET_DAYS,
    gmv: 1948270.6, net: 298412.3, commission: 277472.3, platformFees: 20940, gst: 1884.6, orders: 41880, refunds: 6120.45, promo: 18940, promoCoupons: 12426.4, promoCredits: 6513.6,
    receivables: 539513.35, payables: 1525282.55, w46: 318402.15, cpf: 283400.85,
    byGroup: [['Light delivery', 352486.4], ['Open truck', 518236.95], ['Covered truck', 829961.45], ['Trailer', 247585.8]],
    pay: [['Business credit', 1204032.1], ['Card', 527980.45], ['PayNow', 216258.05]],
    ageing: [['0–30 days', 812, 412880.2, 76.5], ['31–60 days', 64, 96410.75, 17.9], ['61–90 days', 9, 21307.4, 3.9], ['90+ days', 3, 8915.0, 1.7]],
    gstQ: { quarter: 'Q4 2026 · 1 Oct – 31 Dec', rows: [['October', 151214, 75607, 6804.63, 4212.85], ['November to date', 41880, 20940, 1884.6, 1106.3]], due: '2027-01-31', last: 'Q3 2026 filed Mon 26 Oct · S$9,882.40 paid by GIRO' },
  };
  EM.seed('recon', {
    runs: [
      { date: '2026-11-03', status: 'Matched' }, { date: '2026-11-04', status: 'Matched' }, { date: '2026-11-05', status: 'Matched' }, { date: '2026-11-06', status: 'Matched' },
      { date: '2026-11-07', status: 'Matched' }, { date: '2026-11-08', status: 'Matched' }, { date: '2026-11-09', status: 'Matched' },
    ],
    current: { date: '2026-11-09', label: 'Mon, 9 Nov 2026', ranAt: '10 Nov 06:00', reviewedBy: 'Michelle Tan', reviewedAt: '08:30', rows: [['Stripe card payouts', 41288.15, 41288.15, 'Matched'], ['PayNow', 12904.3, 12904.3, 'Matched'], ['Bank transfers and GIRO', 86210.0, 86210.0, 'Matched'], ['Refunds out', 1104.2, 1104.2, 'Matched']], exceptions: [] },
  });
  EM.seed('savedScenarios', [
    { id: 'SCN-1', name: 'Golden order on draft v13', by: 'Daniel Koh', at: 'Mon 9 Nov 15:40', preset: 'golden', state: null },
  ]);

  /* ------------------------------------------------------------------ approvals that were waiting when the page reloaded */
  AF.approveStale = () => {
    const s = EM.state(); let n = 0;
    if (s.rateCards && s.rateCards.draft && s.rateCards.draft.status === 'Pending approval') { AF.approveDraft(); n++; }
    (s.promotions || []).filter((p) => p.status === 'Pending approval').forEach((p) => { AF.approvePromo(p.code); n++; });
    return n;
  };
  AF.approveDraft = () => {
    const s = EM.state(); const d = s.rateCards.draft; if (!d || d.status !== 'Pending approval') return;
    const who = d.approver || 'Kenneth Yeo';
    EM.set((st) => { const x = st.rateCards.draft; x.status = 'Approved'; x.approvedBy = who; x.approvedAt = EM.nowHM(); });
    AF.logAs(who, 'Approved rate card', 'Rate card v' + d.v, 'Effective ' + fmt.date(d.effective) + ' ' + d.effectiveTime);
    EM.push({ title: who + ' approved rate card v' + d.v, body: 'Scheduled to go live ' + fmt.date(d.effective) + ', ' + d.effectiveTime + '. You can also publish it now.', href: '/pricing/rate-cards', iconName: 'badge-check' });
  };
  AF.approvePromo = (code) => {
    const s = EM.state(); const p = s.promotions.find((x) => x.code === code); if (!p || p.status !== 'Pending approval') return;
    const who = p.approver || 'Kenneth Yeo'; const live = p.from <= EM.TODAY;
    EM.set((st) => { const x = st.promotions.find((y) => y.code === code); x.status = live ? 'Live' : 'Scheduled'; x.approvedBy = who; st.promoLog.unshift({ at: 'Today ' + EM.nowHM(), code, text: (live ? 'went live' : 'scheduled for ' + fmt.dateShort(p.from)) + ' · approved by ' + who }); });
    AF.logAs(who, 'Approved coupon', code, live ? 'Live now' : 'Starts ' + fmt.date(p.from));
    EM.push({ title: who + ' approved ' + code, body: live ? 'The coupon is live now.' : 'The coupon starts on ' + fmt.date(p.from) + '.', href: '/pricing/promotions', iconName: 'ticket-percent' });
  };

  /* ------------------------------------------------------------------ shared UI */
  AF.StepBar = ({ steps, label }) => html`<ol class="af-steps" aria-label=${label || 'Progress'} style=${'grid-template-columns:repeat(' + steps.length + ',minmax(0,1fr))'}>
    ${steps.map((st, i) => html`<li key=${i} class=${st.state} aria-current=${st.state === 'current' ? 'step' : undefined}><span class="bar" aria-hidden="true"></span><span class="sl">${st.label}</span><span class="ss">${st.sub}</span></li>`)}
  </ol>`;
  AF.VehCell = ({ id, sub }) => {
    const v = EM.vehicle(id);
    return html`<span class="row gap-10" style="min-width:0"><img src=${EM.vehicleImg(id)} alt="" style="width:38px;height:28px;object-fit:contain;flex:none" />
      <span class="col" style="min-width:0"><span class="small strong ellipsis">${v.group === 'light' ? v.name : v.name}</span><span class="tiny muted ellipsis">${sub || v.cap}</span></span></span>`;
  };
  AF.Kv = ({ rows }) => html`<div class="col">${rows.filter(Boolean).map((r, i) => html`<div key=${i} class=${'af-kv ' + (r[2] || '')}><span>${r[0]}</span><span>${r[1]}</span></div>`)}</div>`;
  AF.Bar = ({ parts }) => html`<div class="af-bar" aria-hidden="true">${parts.map((p, i) => html`<span key=${i} style=${'width:' + p[0] + '%;background:' + p[1]}></span>`)}</div>`;
  AF.RiderLink = ({ id, name, real }) => (real ? html`<a href=${'#/riders/' + id} class="strong" style="color:var(--ink)">${name}</a>` : html`<span class="strong">${name}</span>`);

  /* Submit a rate-card draft for approval (used on P01 and P03). */
  AF.SubmitPanel = function SubmitPanel({ compact, revert, blocked }) {
    const s = EM.useStore();
    const d = s.rateCards.draft; const live = AF.live(s);
    const [approver, setApprover] = useState(d ? d.approver || 'Kenneth Yeo' : 'Kenneth Yeo');
    const [eff, setEff] = useState(d ? d.effective : '2026-12-01');
    const [time, setTime] = useState(d ? d.effectiveTime || '00:00' : '00:00');
    const [note, setNote] = useState(d ? d.note || '' : '');
    if (!d) return html`<section class="card col gap-12"><div class="card-hd"><h2 class="h2">Rate card approval</h2>${h(EM.Pill, { tone: 'ok' }, AF.cardName(live) + ' since ' + fmt.dateMed(live.effective))}</div>
      <p class="small muted">There is no draft waiting. Start one from the live card to propose changes.</p>
      <div><button type="button" class="btn btn-secondary btn-sm" onClick=${() => AF.startDraft()}>${EM.icon('file-plus-2', 16)}Start draft v${live.v + 1}</button></div></section>`;
    const changes = AF.cardDiff(live, d);
    const bad = AF.draftErrors(d) + (blocked || 0);
    const effErr = !eff ? 'Choose a date' : eff <= EM.TODAY ? 'Choose a date after today' : eff > '2027-12-31' ? 'Within 12 months' : null;
    const noteErr = note.trim().length < 10 ? 'Explain the change (10 characters or more)' : null;
    const canSubmit = d.status === 'Draft' && changes.length > 0 && !bad && !effErr && !noteErr;
    const submit = async () => {
      const ok = await EM.confirm({ title: 'Submit v' + d.v + ' for approval?', message: changes.length + ' changes go to ' + approver + '. The draft is locked while it is with them.', confirmLabel: 'Submit for approval' });
      if (!ok) return;
      EM.set((st) => { Object.assign(st.rateCards.draft, { status: 'Pending approval', approver, effective: eff, effectiveTime: time, note: note.trim(), submittedAt: EM.nowHM() }); });
      AF.log('Submitted rate card for approval', 'Rate card v' + d.v, changes.length + ' changes · approver ' + approver + ' · effective ' + fmt.date(eff) + ' ' + time);
      EM.toast('Sent to ' + approver, { sub: 'Rate card v' + d.v + ' · ' + changes.length + ' changes' });
      AF.queueApproval({ ms: 4500, run: AF.approveDraft });
    };
    const withdraw = async () => {
      if (!(await EM.confirm({ title: 'Withdraw v' + d.v + '?', message: 'The draft goes back to you for editing. ' + d.approver + ' is told it was withdrawn.', confirmLabel: 'Withdraw' }))) return;
      EM.set((st) => { Object.assign(st.rateCards.draft, { status: 'Draft', submittedAt: null }); });
      AF.log('Withdrew rate card from approval', 'Rate card v' + d.v);
      EM.toast('Draft withdrawn', { tone: 'info' });
    };
    const publish = async () => {
      if (!(await EM.confirm({ title: 'Publish v' + d.v + ' now?', message: 'v' + d.v + ' becomes the live rate card straight away instead of ' + fmt.date(d.effective) + '. v' + live.v + ' is archived. Quotes already issued keep their price for ' + d.fees.quoteHold + ' min.', confirmLabel: 'Publish now' }))) return;
      AF.publishDraft();
    };
    const hd = html`<div class="card-hd"><h2 class="h2">${d.status === 'Draft' ? 'Submit v' + d.v + ' for approval' : d.status === 'Pending approval' ? 'v' + d.v + ' is with ' + d.approver : 'v' + d.v + ' is approved'}</h2>
      ${h(EM.Pill, { tone: d.status === 'Draft' ? 'neutral' : d.status === 'Approved' ? 'ok' : 'warn' }, d.status === 'Approved' ? 'Approved · scheduled' : d.status + ' · created by ' + d.createdBy)}</div>`;
    const list = html`<div class="card alt col gap-8" style="padding:14px 16px">
      <span class="label">${changes.length} ${changes.length === 1 ? 'change' : 'changes'} against v${live.v}</span>
      ${changes.length === 0 && html`<span class="small muted">No changes yet. Edit the draft on the rate card page.</span>`}
      <ul class="col gap-6" style="margin:0;padding:0;list-style:none">${changes.slice(0, compact ? 8 : 40).map((c) => html`<li key=${c.path.join('.')} class="row between gap-12 small"><span class="grow">${c.label}</span><span class="tnum strong nowrap">${AF.fmtVal(c.kind, c.from)} → ${AF.fmtVal(c.kind, c.to)}</span>
        ${revert && d.status === 'Draft' && html`<button type="button" class="btn btn-ghost btn-xs" aria-label=${'Undo change to ' + c.label} onClick=${() => { EM.set((st) => AF.setPath(st.rateCards.draft, c.path, AF.getPath(AF.live(st), c.path))); AF.log('Reverted draft change', 'Rate card v' + d.v, c.label); }}>${EM.icon('undo-2', 14)}Undo</button>`}</li>`)}</ul>
      ${changes.length > (compact ? 8 : 40) && html`<a class="tiny" href="#/pricing/rate-cards">and ${changes.length - 8} more on the rate card page</a>`}
    </div>`;
    if (d.status !== 'Draft') {
      return html`<section class="card col gap-16" aria-label="Rate card approval">${hd}
        <div class="row-t wrap gap-24">
          <div class="col gap-12" style="flex:1 1 320px">
            <${AF.Kv} rows=${[['Approver', d.approver + ' · ' + ((AF.APPROVERS.find((a) => a.name === d.approver) || {}).role || '')], ['Effective', fmt.date(d.effective) + ', ' + d.effectiveTime], ['Submitted', 'Today ' + (d.submittedAt || '—')], d.approvedAt && ['Approved', 'Today ' + d.approvedAt + ' by ' + d.approvedBy]]} />
            ${d.note && html`<p class="small muted" style="white-space:pre-wrap">“${d.note}”</p>`}
            ${d.status === 'Pending approval' ? html`<${EM.Note} tone="warn" title="Waiting for a second person">${d.approver} has been notified. You can't approve your own change.</${EM.Note}>`
              : html`<${EM.Note} tone="ok" title="Approved">Goes live automatically at ${d.effectiveTime} on ${fmt.date(d.effective)}. Publish now if it should apply straight away.</${EM.Note}>`}
            <div class="row gap-8 wrap">
              ${d.status === 'Pending approval' && html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => { EM.toast('Reminder sent to ' + d.approver, { tone: 'info' }); AF.queueApproval({ ms: 2500, run: AF.approveDraft }); }}>${EM.icon('bell-ring', 16)}Send reminder</button>`}
              ${d.status === 'Pending approval' && html`<button type="button" class="btn btn-ghost btn-sm" onClick=${withdraw}>Withdraw</button>`}
              ${d.status === 'Approved' && html`<button type="button" class="btn btn-primary btn-sm" onClick=${publish}>${EM.icon('rocket', 16)}Publish v${d.v} now</button>`}
              ${d.status === 'Approved' && html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => EM.toast('Kept on schedule', { tone: 'info', sub: 'Goes live ' + fmt.date(d.effective) + ', ' + d.effectiveTime })}>Keep schedule</button>`}
            </div>
          </div>
          <div class="col gap-12" style="flex:1 1 320px">${list}</div>
        </div></section>`;
    }
    return html`<section class="card col gap-16" aria-label="Submit for approval">${hd}
      <${EM.Note} tone="info"><strong>Price changes go live only after a second person approves.</strong> You can't approve your own change.</${EM.Note}>
      <div class="row-t wrap gap-24">
        <div class="col gap-12" style="flex:1 1 320px">
          <div class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr))">
            <${EM.Field} label="Approver"><select class="select" value=${approver} onChange=${(e) => setApprover(e.target.value)}>
              ${AF.APPROVERS.map((a) => html`<option value=${a.name}>${a.name} · ${a.role}</option>`)}<option disabled>Daniel Koh · you can't approve your own change</option></select></${EM.Field}>
            <${EM.Field} label="Effective date" error=${effErr} hint="Goes live at the time below"><input class=${'input ' + (effErr ? 'invalid' : '')} type="date" value=${eff} min="2026-11-11" onInput=${(e) => setEff(e.target.value)} /></${EM.Field}>
            <${EM.Field} label="Time"><select class="select" value=${time} onChange=${(e) => setTime(e.target.value)}>${AF.TIMES.map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
          </div>
          <${EM.Field} label="Note for the approver" error=${noteErr}><textarea class="textarea" rows="3" style="height:auto;padding:10px 12px" value=${note} onInput=${(e) => setNote(e.target.value)}></textarea></${EM.Field}>
        </div>
        <div class="col gap-12" style="flex:1 1 320px">
          ${list}
          ${bad > 0 && html`<span class="err small row gap-6 t-danger">${EM.icon('circle-alert', 14)}Fix ${bad} invalid ${bad === 1 ? 'value' : 'values'} in the draft first</span>`}
          <button type="button" class="btn btn-primary" disabled=${!canSubmit} onClick=${submit}>${EM.icon('send', 18)}Submit v${d.v} for approval</button>
          <span class="tiny muted">Quotes already issued keep their price for ${d.fees.quoteHold} min.</span>
        </div>
      </div></section>`;
  };
  AF.draftErrors = (d) => {
    let n = 0;
    VEH.forEach((v) => { AF.FIELDS.rates.concat(AF.FIELDS.comm).forEach((f) => { if (f.na && v.group === 'light') return; if (AF.validate(f, d.rates[v.id][f.k], d.rates[v.id])) n++; }); });
    AF.FIELDS.extras.forEach((f) => { if (AF.validate(f, d.extras[f.k])) n++; });
    AF.FIELDS.fees.forEach((f) => { if (AF.validate(f, d.fees[f.k])) n++; });
    return n;
  };
  AF.startDraft = (fromV) => {
    const s = EM.state(); const live = AF.live(s); const src = fromV ? s.rateCards.versions.find((x) => x.v === fromV) : live;
    const maxV = Math.max(...s.rateCards.versions.map((x) => x.v));
    EM.set((st) => { st.rateCards.draft = { v: maxV + 1, status: 'Draft', createdBy: AF.ME, created: EM.TODAY, effective: EM.addDays(EM.TODAY, 21), effectiveTime: '00:00', approver: 'Kenneth Yeo', note: '', rates: EM.clone(src.rates), extras: EM.clone(src.extras), fees: EM.clone(src.fees), submittedAt: null, approvedAt: null, approvedBy: null }; });
    AF.log('Started rate card draft', 'Rate card v' + (maxV + 1), fromV ? 'Copied from v' + fromV : 'Copied from live v' + live.v);
    EM.toast('Draft v' + (maxV + 1) + ' started', { sub: fromV ? 'Copied from v' + fromV : 'Copied from live v' + live.v });
  };
  AF.publishDraft = () => {
    const s = EM.state(); const d = s.rateCards.draft; const live = AF.live(s); if (!d) return;
    const n = AF.cardDiff(live, d).length;
    EM.set((st) => {
      st.rateCards.versions.forEach((x) => { if (x.status === 'Live') { x.status = 'Archived'; x.until = EM.addDays(EM.TODAY, -1) < x.effective ? EM.TODAY : EM.addDays(EM.TODAY, -1); x.note = x.note || 'Kept for quotes and invoices issued in that period.'; } });
      st.rateCards.versions.unshift({ v: d.v, status: 'Live', effective: EM.TODAY, until: null, createdBy: d.createdBy, approvedBy: d.approvedBy || 'Kenneth Yeo', approvedOn: EM.TODAY, note: d.note, rates: d.rates, extras: d.extras, fees: d.fees, publishedAt: EM.nowHM() });
      st.rateCards.draft = null;
    });
    AF.log('Published rate card', 'Rate card v' + d.v, n + ' changes · live from ' + EM.nowHM() + ' today (was scheduled for ' + fmt.date(d.effective) + ')');
    EM.toast('Rate card v' + d.v + ' is live', { sub: 'v' + live.v + ' archived · ' + n + ' changes' });
  };
})();
