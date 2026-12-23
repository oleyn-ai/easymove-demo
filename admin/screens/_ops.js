/* Live operations + orders area (_ops.js) — helpers shared by L02, L03, O01, O02, O03.
   Namespace: window.AO. Also seeds `s.ops` (dispatch state, manual dispatch log, internal notes, masked comms,
   saved order views, adjustment counters) and builds the synthetic live fleet used by the control tower map. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useRef } = EM;
  const fmt = EM.fmt;
  const AD = window.AD;
  const AO = (window.AO = window.AO || {});

  /* ------------------------------------------------------------------ scoped styles (prefixed ao-) */
  const CSS = `
.ao-split{display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start}
.ao-main{flex:999 1 480px;min-width:0;display:flex;flex-direction:column;gap:24px}
.ao-side{flex:1 1 340px;min-width:0;display:flex;flex-direction:column;gap:24px}
.ao-side.wide{flex:1 1 440px}
.ao-filters{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end}
.ao-filters>.field{flex:1 1 112px;max-width:240px}
.ao-filters>.field.wide{flex:1.6 1 210px;max-width:none}
.ao-filters .label{font-size:12px}
.ao-stat{background:var(--paper-alt);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:2px;min-width:0}
.ao-stat .k{font-size:12px;line-height:16px;font-weight:600;color:var(--ink-soft)}
.ao-stat .v{font-family:var(--sora);font-weight:700;font-size:20px;line-height:28px;letter-spacing:-.02em}
.ao-stat .s{font-size:12px;line-height:16px;font-weight:600}
.ao-alert{border:1px solid var(--line);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:8px;background:#fff}
.ao-alert.sel{border-color:var(--ink);box-shadow:0 0 0 1px var(--ink)}
.ao-alert .acts{display:flex;flex-wrap:wrap;gap:8px}
.ao-cand{border:1.5px solid var(--line);border-radius:12px;padding:12px 14px;display:flex;gap:12px;background:#fff;text-align:left;width:100%;cursor:pointer;align-items:flex-start}
.ao-cand:hover{border-color:#BDBDBD}
.ao-cand.on{border-color:var(--red);background:var(--red-tint)}
.ao-cand.off{background:var(--paper-alt);cursor:not-allowed}
.ao-cand input{margin-top:2px}
.ao-mgrid{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,.95fr) minmax(0,.85fr) minmax(0,1.2fr) minmax(0,.85fr);gap:6px 8px;margin-top:8px}
.ao-mgrid .k{font-size:11px;line-height:15px;color:var(--ink-soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ao-mgrid .v{font-weight:700;font-size:13.5px;line-height:18px}
.ao-checks{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:8px}
.ao-ck{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:600;color:var(--ok)}
.ao-ck.bad{color:var(--danger)}.ao-ck.warn{color:var(--warn)}
.ao-legend{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:12.5px;color:var(--ink-soft);align-items:center}
.ao-legend>span{display:inline-flex;align-items:center;gap:6px}
.ao-sw{width:10px;height:10px;border-radius:999px;display:inline-block;flex:none}
.ao-sw.ring{background:#fff!important;border:2.5px solid currentColor;width:11px;height:11px}
.ao-sw.dia{border-radius:2px;transform:rotate(45deg);width:9px;height:9px}
.ao-sw.line{width:16px;height:3px;border-radius:3px}
.ao-mapwrap{border-radius:12px;overflow:hidden;border:1px solid var(--line)}
.ao-live{display:inline-flex;align-items:center;gap:6px}
.ao-tbl-in>.card{border:0;border-radius:0}
.ao-q tbody tr.ao-hot td{background:#FFF7F7}
.ao-q tbody tr.ao-on td{background:var(--red-tint)}
.ao-q tbody tr.ao-auto td{color:var(--ink-soft)}
.ao-q td{padding-top:10px;padding-bottom:10px;height:auto}
.ao-q .table th,.ao-q .table td{padding-left:8px;padding-right:8px}
.ao-q .table th:first-child,.ao-q .table td:first-child{padding-left:16px}
.ao-q .table th:last-child,.ao-q .table td:last-child{padding-right:16px}
.ao-sec-row td{height:34px!important;background:var(--paper-alt);font-size:12px;font-weight:600;color:var(--ink-soft)}
.ao-route-box{background:var(--paper-alt);border-radius:12px;padding:14px 16px;display:flex;flex-direction:column;gap:10px}
.ao-req{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;border:1px solid var(--line);border-radius:999px;font-size:12.5px;font-weight:600;background:#fff}
.ao-req.bad{border-color:#F3B4B6;color:var(--danger);background:var(--danger-bg)}
.ao-pod{border:1px solid var(--line);border-radius:12px;padding:8px;display:flex;flex-direction:column;gap:6px;min-width:0;background:#fff}
.ao-pod .ph{border:1.5px dashed var(--line);border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:var(--ink-soft);font-size:12px;font-weight:600;text-align:center;padding:8px}
.ao-tile{background:var(--paper-alt);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:4px;min-width:0}
.ao-tile .k{font-size:12px;font-weight:600;color:var(--ink-soft)}
.ao-tile .v{font-size:15px;color:var(--ink-soft)}
.ao-tile .v b{font-family:var(--sora);font-size:17px;color:var(--ink);letter-spacing:-.02em}
.ao-tile .v b.neg{color:var(--red-deep)}
.ao-radio-card{display:flex;align-items:center;gap:10px;flex:1 1 130px;min-height:44px;padding:0 14px;border:1.5px solid var(--line);border-radius:10px;background:#fff;cursor:pointer;font-weight:600;font-size:14px}
.ao-radio-card.on{border-color:var(--red);background:var(--red-tint);color:var(--red-deep)}
.ao-radio-card.dis{opacity:.5;cursor:not-allowed}
.ao-approve{background:var(--warn-bg);border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:10px;color:#5C3800}
.ao-adj-line{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) 130px 36px;gap:10px;align-items:center}
@media (max-width:640px){.ao-adj-line{grid-template-columns:1fr 1fr}.ao-mgrid{grid-template-columns:repeat(3,minmax(0,1fr))}}
.ao-amount{position:relative}.ao-amount>span{position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--ink-soft);font-size:13px;pointer-events:none}.ao-amount>.input{padding-left:34px;text-align:right}
.ao-ov{position:fixed;inset:0;z-index:90;display:flex;align-items:flex-start;justify-content:center;padding:40px 16px;overflow:auto}
.ao-ov>.ov-backdrop{position:fixed}
.ao-ov>.ao-dlg{position:relative;background:#fff;border-radius:var(--r-sheet);box-shadow:var(--sh-pop);width:min(760px,100%);display:flex;flex-direction:column;animation:em-pop .2s ease-out}
.ao-dlg>.hd{display:flex;align-items:flex-start;gap:12px;padding:22px 24px 10px}
.ao-dlg>.bd{padding:8px 24px 20px;display:flex;flex-direction:column;gap:18px}
.ao-dlg>.ft{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:16px 24px;border-top:1px solid var(--line)}
.ao-call{display:flex;flex-direction:column;align-items:center;gap:10px;padding:8px 0 4px;text-align:center}
.ao-call .ring{width:72px;height:72px;border-radius:999px;background:var(--ok-bg);color:var(--ok);display:flex;align-items:center;justify-content:center;position:relative}
.ao-call .ring.on::after{content:"";position:absolute;inset:-6px;border-radius:999px;border:2px solid var(--ok);animation:em-ripple 1.8s ease-out infinite}
.ao-note{border-left:3px solid var(--line);padding:2px 0 2px 12px;display:flex;flex-direction:column;gap:2px}
.ao-kv2{display:grid;grid-template-columns:110px 1fr;gap:8px 14px;font-size:13.5px}
.ao-kv2>dt{color:var(--ink-soft);margin:0}.ao-kv2>dd{margin:0;font-weight:500;min-width:0;overflow-wrap:anywhere}
.ao-mini{display:flex;flex-direction:column;gap:0}
.ao-mini>button,.ao-mini>a{display:flex;align-items:center;gap:10px;padding:10px 4px;border:0;border-bottom:1px solid var(--line-soft);background:none;text-align:left;width:100%;color:inherit;cursor:pointer;font:inherit}
.ao-mini>button:hover,.ao-mini>a:hover{background:#FAFAFA;color:inherit}
.ao-mini>button.on{background:var(--red-tint)}
.ao-mini>:last-child{border-bottom:0}
.ao-scroll{max-height:640px;overflow:auto;scrollbar-width:thin}
.ao-chipbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.ao-sticky{position:sticky;top:88px}
.ao-overlay-msg{position:absolute;left:12px;top:12px;z-index:2;background:#fff;border-radius:10px;box-shadow:var(--sh-marker);padding:8px 12px;font-size:12.5px;font-weight:600;display:flex;align-items:center;gap:8px}
`;
  try { const st = document.createElement('style'); st.setAttribute('data-area', 'ops'); st.textContent = CSS; document.head.appendChild(st); } catch (e) { /* no DOM */ }

  /* ------------------------------------------------------------------ basics */
  const hash = (s) => { let x = 7; const t = String(s); for (let i = 0; i < t.length; i++) x = (Math.imul(x, 31) + t.charCodeAt(i)) >>> 0; return x; };
  AO.hash = hash;
  AO.FINAL = ['Delivered', 'Cancelled', 'Failed'];
  AO.ACTIVE = ['Matching', 'Assigned', 'At pickup', 'In transit'];
  AO.isFinal = (o) => AO.FINAL.includes(o.status);
  AO.isActive = (o) => AO.ACTIVE.includes(o.status);
  AO.TONE = { Scheduled: 'neutral', Matching: 'warn', Assigned: 'info', 'At pickup': 'info', 'In transit': 'info', Delivered: 'ok', Cancelled: 'danger', Failed: 'danger' };
  AO.vehShort = (id) => EM.vehicle(id).short;
  AO.vehLong = (id) => { const v = EM.vehicle(id); return v.group === 'light' ? v.name : v.groupName + ' ' + v.name; };
  AO.GROUPS = [['light', 'Light delivery'], ['open', 'Open truck'], ['covered', 'Covered truck'], ['trailer', 'Trailer']];
  AO.me = () => (EM.state().me || {}).name || 'Daniel Koh';
  AO.order = (id) => (EM.state().orders || []).find((o) => o.id === id);
  AO.money = (n) => fmt.money(n);
  AO.routeText = (o) => o.pickup.area + ' → ' + o.stops[0].area + (o.stops.length > 1 ? ' +' + (o.stops.length - 1) : '');
  AO.secs = (n) => { const s = Math.max(0, Math.floor(n)); return Math.floor(s / 60) + ' m ' + String(s % 60).padStart(2, '0') + ' s'; };
  AO.nowM = () => EM.nowMins();
  AO.orderDate = (o) => (o.date && o.date !== EM.TODAY ? fmt.dayShort(o.date) + ', ' : '') + o.created;

  /* zones: the five planning zones plus the two sub-zones the ops team watches separately */
  AO.SUBZONES = { 'Jurong and Tuas': ['Tuas', 'Pioneer', 'Jurong Port', 'Jurong West', 'Boon Lay', 'Toh Guan', 'Jurong East'], 'Changi and airport': ['Changi Business Park', 'Changi Airport', 'Loyang', 'Pasir Ris'] };
  AO.ZONE_OPTS = [['Central', 'Central and CBD'], ['East', 'East'], ['North-East', 'North-East'], ['North', 'North'], ['West', 'West'], ['Jurong and Tuas', 'Jurong and Tuas'], ['Changi and airport', 'Changi and airport']];
  AO.zoneLabel = (z) => (AO.ZONE_OPTS.find((x) => x[0] === z) || [z, z])[1];
  AO.inZone = (area, z) => !z || (AO.SUBZONES[z] ? AO.SUBZONES[z].includes(area) : EM.geo.zoneOf(area) === z);
  AO.zoneFit = (z) => (AO.SUBZONES[z] || (EM.geo.ZONES[z] || [])).filter((p) => EM.geo.places[p]);

  /* ------------------------------------------------------------------ land check (same coastline as map.js) */
  const COAST = [[1.301, 103.605], [1.332, 103.611], [1.353, 103.63], [1.37, 103.66], [1.398, 103.68], [1.425, 103.701], [1.44, 103.73], [1.448, 103.756], [1.453, 103.78], [1.448, 103.798], [1.46, 103.815], [1.468, 103.835], [1.45, 103.86], [1.425, 103.878], [1.418, 103.9], [1.406, 103.925], [1.395, 103.95], [1.392, 103.98], [1.388, 104.005], [1.365, 104.03], [1.335, 104.01], [1.315, 103.975], [1.302, 103.94], [1.296, 103.91], [1.288, 103.885], [1.274, 103.87], [1.266, 103.852], [1.262, 103.835], [1.27, 103.81], [1.282, 103.78], [1.295, 103.755], [1.3, 103.725], [1.295, 103.7], [1.288, 103.67], [1.29, 103.63]];
  const inPoly = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[0] > p[0]) !== (b[0] > p[0]) && p[1] < ((b[1] - a[1]) * (p[0] - a[0])) / (b[0] - a[0]) + a[1]) c = !c; } return c; };
  /* inset check: the point and four neighbours ~350 m away must all be on land so dots never touch the sea */
  AO.onLand = (p) => { const d = 0.0032; return [[0, 0], [d, 0], [-d, 0], [0, d], [0, -d]].every(([a, b]) => inPoly([p[0] + a, p[1] + b], COAST)); };
  const landNear = (area, km, r) => { for (let i = 0; i < 16; i++) { const p = EM.geo.near(area, km, r); if (AO.onLand(p)) return p; } return EM.geo.pt(area); };
  AO.landLoc = (rd) => (rd.loc && AO.onLand(rd.loc) ? rd.loc : EM.geo.pt(rd.area || 'Toa Payoh'));
  /* where an online rider is right now: idle truck riders wait near industrial hubs, everyone else near their base */
  const HUBS = ['Jurong Port', 'Pioneer', 'Tuas', 'Toh Guan', 'Jurong East', 'Pasir Panjang', 'Defu', 'Kaki Bukit', 'Tai Seng', 'Ubi'];
  const liveCache = {};
  AO.liveLoc = (rd) => {
    if (rd.status !== 'Online' || EM.vehicle(rd.vehicle).group === 'light') return AO.landLoc(rd);
    const k = rd.id + rd.status;
    if (!liveCache[k]) { const hh = hash(rd.id + 'hub'); const pool = EM.vehicle(rd.vehicle).kg >= 3000 ? HUBS.slice(0, 6) : HUBS; liveCache[k] = landNear(pool[hh % pool.length], 1.6, EM.rng(hh)); }
    return liveCache[k];
  };

  /* ------------------------------------------------------------------ live fleet (412 online: 268 on a job, 144 idle) */
  AO.SUPPLY = [
    { key: 'Central', areas: ['Raffles Place', 'Tanjong Pagar', 'Orchard', 'Bugis', 'Novena', 'Toa Payoh', 'Kallang', 'Bukit Merah', 'Bishan', 'Chinatown', 'Lavender', 'Tiong Bahru'], job: 64, idle: 28 },
    { key: 'East', areas: ['Tai Seng', 'Ubi', 'Paya Lebar', 'Bedok', 'Tampines', 'Kaki Bukit', 'Eunos', 'Geylang', 'MacPherson'], job: 46, idle: 30 },
    { key: 'North-East', areas: ['Ang Mo Kio', 'Sengkang', 'Punggol', 'Serangoon', 'Hougang', 'Defu'], job: 38, idle: 22 },
    { key: 'North', areas: ['Woodlands', 'Admiralty', 'Yishun', 'Sembawang', 'Kranji'], job: 24, idle: 24 },
    { key: 'West', areas: ['Clementi', 'Bukit Batok', 'Choa Chu Kang', 'Bukit Panjang', 'Queenstown', 'Alexandra', 'Bukit Timah'], job: 40, idle: 16 },
    { key: 'Jurong and Tuas', areas: ['Tuas', 'Pioneer', 'Jurong West', 'Boon Lay', 'Jurong East', 'Toh Guan'], job: 42, idle: 6 },
    { key: 'Changi and airport', areas: ['Changi Business Park', 'Loyang', 'Pasir Ris', 'Tampines'], job: 14, idle: 18 },
  ];
  const VW = [['moto', 22], ['car', 20], ['open7', 4], ['open9', 4], ['open12', 4], ['open14', 4], ['open16', 2], ['cov7', 6], ['cov9', 8], ['cov12', 5], ['cov14', 4], ['cov16', 2], ['trl20', 1]];
  let FLEET = null;
  const motion = (seed, anchor, ampKm) => {
    const r = EM.rng(seed);
    const ang = r.next() * Math.PI * 2; let amp = ampKm * (0.6 + r.next() * 0.8);
    const dir = [Math.sin(ang), Math.cos(ang)];
    for (let i = 0; i < 4 && amp > 0.05; i++) { const a = [anchor[0] + (dir[0] * amp) / 111, anchor[1] + (dir[1] * amp) / 111], b = [anchor[0] - (dir[0] * amp) / 111, anchor[1] - (dir[1] * amp) / 111]; if (AO.onLand(a) && AO.onLand(b)) break; amp /= 2; }
    return { dir, amp, period: 7 + r.next() * 9, phase: r.next() * Math.PI * 2 };
  };
  AO.fleet = () => {
    if (FLEET) return FLEET;
    const r = EM.rng(41207);
    const riders = (EM.state().riders || []);
    FLEET = [];
    AO.SUPPLY.forEach((z) => {
      const real = riders.filter((x) => z.areas.includes(x.area));
      const realJob = real.filter((x) => x.status === 'On a job').length, realIdle = real.filter((x) => x.status === 'Online').length;
      [['job', Math.max(0, z.job - realJob)], ['idle', Math.max(0, z.idle - realIdle)], ['off', Math.round(z.idle * 0.28)]].forEach(([st, n]) => {
        for (let i = 0; i < n; i++) {
          const area = r.pick(z.areas); const anchor = landNear(area, 2.3, r); const vehicle = r.weighted(VW);
          const id = 'FX-' + (3000 + FLEET.length);
          FLEET.push({ id, synthetic: true, name: EM.personName(r), vehicle, plate: vehicle === 'moto' ? r.pick(['FBH', 'FBK', 'FBL', 'FBM']) + ' ' + r.int(1000, 9899) + r.pick(['A', 'C', 'D', 'E', 'H', 'K']) : EM.plate(r), st, area, zone: z.key, anchor,
            rating: r.float(4.5, 5, 1), drop: r.pick(['Raffles Place', 'Orchard', 'Bedok', 'Tampines', 'Jurong East', 'Woodlands', 'Toa Payoh', 'Bishan', 'Sengkang', 'Clementi', 'Bugis', 'Paya Lebar']), etaAdd: r.int(4, 38),
            m: st === 'job' ? motion(hash(id), anchor, 1.3) : st === 'idle' ? motion(hash(id), anchor, 0.12) : null });
        }
      });
    });
    return FLEET;
  };
  /* position of a fleet item (synthetic or real rider) at demo time t (minutes) */
  AO.posAt = (item, t, anchor) => {
    const a = anchor || item.anchor; const m = item.m; if (!m || !m.amp) return a;
    const k = Math.sin((2 * Math.PI * (t - AD.NOW)) / m.period + m.phase);
    return [a[0] + (m.dir[0] * m.amp * k) / 111, a[1] + (m.dir[1] * m.amp * k) / 111];
  };
  const realMotion = {};
  AO.realMotion = (rd) => (realMotion[rd.id + rd.status] = realMotion[rd.id + rd.status] || motion(hash(rd.id + 'mv'), AO.liveLoc(rd), rd.status === 'On a job' ? 1.1 : 0.1));

  /* ------------------------------------------------------------------ routes, progress and rider position */
  const SPECIAL = { 'EM-482950': { stops: ['Kallang', 'Bukit Merah', [1.2985, 103.79], 'Clementi'], at: 6 } };
  const routeCache = {};
  AO.routePts = (o) => {
    if (o.id === 'EM-482913') return EM.geo.GOLDEN;
    const key = o.id + '|' + o.pickup.area + '|' + o.stops.map((s) => s.area).join(',');
    if (!routeCache[key]) routeCache[key] = EM.geo.route(SPECIAL[o.id] ? SPECIAL[o.id].stops : [o.pickup.area].concat(o.stops.map((s) => s.area)));
    return routeCache[key];
  };
  const fracAt = (pts, idx) => { let tot = 0, upto = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); tot += d; if (i <= idx) upto += d; } return tot ? upto / tot : 0; };
  AO.stopFracs = (o) => {
    const pts = AO.routePts(o);
    if (o.id === 'EM-482913') return [fracAt(pts, EM.geo.GOLDEN_STOP1), 1];
    if (SPECIAL[o.id]) return [1];
    return o.stops.map((_, i) => fracAt(pts, 3 * (i + 1)));
  };
  AO.baseProgress = (o) => (SPECIAL[o.id] && o.stationaryMins ? fracAt(AO.routePts(o), SPECIAL[o.id].at) : o.progress || 0);
  AO.stopsDone = (o) => (o.status === 'Delivered' ? o.stops.length : o.stops.filter((s) => s.status === 'Delivered').length);
  /* live (display-only) progress: in-transit orders creep along their route; nothing is written to the store */
  AO.liveProgress = (o, t) => {
    if (o.status === 'Delivered' || o.status === 'Failed') return 1;
    if (o.status !== 'In transit') return 0;
    const base = AO.baseProgress(o);
    if (o.stationaryMins) return base;
    const since = o.progressAt != null ? o.progressAt : AD.NOW;
    const el = Math.max(0, t - since);
    if (o.id === 'EM-482913') {
      const f = AO.stopFracs(o); const done = AO.stopsDone(o);
      const target = f[Math.min(done, f.length - 1)]; const etaM = done ? since + 15 : 602;
      return Math.min(target, base + ((target - base) * el) / Math.max(1, etaM - since));
    }
    return Math.min(0.97, base + el * 0.011);
  };
  AO.riderPos = (o, t) => {
    const rd = o.riderId && AD.rider(o.riderId);
    if (o.status === 'In transit') return o.stationaryMins && rd ? rd.loc : EM.geo.lerp(AO.routePts(o), AO.liveProgress(o, t));
    if (o.status === 'At pickup') return EM.geo.pt(o.pickup.area);
    if (o.status === 'Assigned' && rd) { const a = AO.liveLoc(Object.assign({}, rd, { status: 'Online' })), b = EM.geo.pt(o.pickup.area); const k = EM.clamp(0.35 + (t - AD.NOW) * 0.03, 0, 0.92); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
    return rd ? AO.landLoc(rd) : EM.geo.pt(o.pickup.area);
  };
  AO.stopEta = (o, i, t) => {
    if (o.id === 'EM-482913') return i === 0 ? '10:02' : '10:17';
    if (!o.eta) return null;
    const m = fmt.toMins(o.eta); return fmt.hm(m - (o.stops.length - 1 - i) * 14);
  };

  /* ------------------------------------------------------------------ status text + SLA */
  AO.waitSecs = (o) => {
    if (o.status !== 'Matching') return 0;
    const since = o.matchSince != null ? o.matchSince : AD.NOW - (o.unmatchedMins || 0) - (hash(o.id) % 55) / 60;
    return Math.max(0, (EM.nowMins() - since) * 60);
  };
  AO.isSecured = (o) => (o.flags || []).some((f) => /secured zone/i.test(f)) || /secured zone/i.test(o.pickup.name || '') || o.pickup.area === 'Jurong Port';
  AO.isDropped = (o) => o.status === 'Scheduled' && !o.riderId && (o.flags || []).includes('Scheduled rider dropped');
  AO.needsOps = (o) => (o.status === 'Matching' && AO.waitSecs(o) >= 300) || AO.isDropped(o);
  AO.slaText = (o) => {
    const f = (o.flags || []);
    if (o.status === 'Delivered') { const last = (o.events || []).slice().reverse().find((e) => /deliver|complet/i.test(e[1])); return ['On time · done ' + (last ? last[0] : '—'), 'ok']; }
    if (o.status === 'Matching') { const w = AO.waitSecs(o); return ['Matching ' + AO.secs(w), w >= 300 ? 'danger' : 'warn']; }
    if (o.status === 'Scheduled') return AO.isDropped(o) ? ['Rider dropped · pickup ' + o.pickupAt, 'danger'] : ['Pickup ' + o.pickupAt + (o.riderId ? ' · rider confirmed' : ''), 'neutral'];
    if (o.status === 'Cancelled') return ['“' + (o.cancelReason || 'Cancelled') + '”' + (o.cancelFee ? ' · fee ' + fmt.money(o.cancelFee) : ' · no fee'), 'neutral'];
    if (o.status === 'Failed') return ['Stop failed · return fee applies', 'danger'];
    if (o.stationaryMins) return ['Stationary ' + o.stationaryMins + ' min', 'danger'];
    const late = f.find((x) => /past SLA|Waiting at pickup/.test(x));
    if (late) return [late, /Waiting/.test(late) ? 'warn' : 'danger'];
    if (o.matchedBy === 'ops') return ['Matched by ops ' + (o.matchedAt || '') + (o.unmatchedMins ? ' · ' + o.unmatchedMins + ' m' : ''), 'warn'];
    if (o.status === 'Assigned') return ['To pickup · ETA ' + fmt.hm(Math.max(EM.nowMins() + 3, fmt.toMins(o.eta || '10:00') - 14)), 'ok'];
    if (o.status === 'At pickup') return ['At pickup · on time', 'ok'];
    return ['On time · ETA ' + (o.eta || '—'), 'ok'];
  };
  AO.StatusPill = ({ o, sub }) => html`<span class=${'pill ' + (AO.TONE[o.status] || 'neutral') + (o.status === 'Matching' || o.status === 'In transit' ? ' live' : '')}>${o.status}${sub ? html`<span style="opacity:.8;font-weight:500">· ${sub}</span>` : null}</span>`;
  AO.statusSub = (o) => {
    if (o.status === 'Matching') return 'wave ' + AO.disp(o).waves;
    if (o.status === 'In transit') { const d = AO.stopsDone(o); return o.stops.length > 1 ? 'stop ' + Math.min(d + 1, o.stops.length) + ' of ' + o.stops.length : null; }
    return null;
  };

  /* ------------------------------------------------------------------ dispatch: rider meta, fit, ranking */
  AO.meta = (rd) => {
    const hh = hash(rd.id + ':pass') % 10;
    return { pass: hh < 6 ? 'valid' : hh < 8 ? 'none' : 'expired', idle: 3 + (hash(rd.id) % 34), freeIn: 6 + (hash(rd.id + 'f') % 20) };
  };
  AO.licenceFor = (veh) => (veh === 'moto' ? 'Class 2B' : ['open16', 'open18', 'open20', 'cov16', 'cov18', 'cov23'].includes(veh) ? 'Class 4' : veh.startsWith('trl') ? 'Class 5' : 'Class 3');
  AO.fit = (rv, ov) => {
    if (rv === ov) return 'Exact';
    const a = EM.vehicle(rv), b = EM.vehicle(ov);
    if (a.group === 'light' && b.group === 'light') return a.id === 'car' ? 'Larger' : null;
    if (a.group === b.group && a.kg > b.kg && a.kg <= b.kg * 2.5) return 'Larger';
    return null;
  };
  AO.disp = (o) => {
    const d = ((EM.state().ops || {}).dispatch || {})[o.id] || {};
    const um = o.unmatchedMins || 0;
    return Object.assign({ radius: um >= 5 ? 6 : 3, waves: Math.max(1, Math.min(3, Math.ceil(um / 2))), offered: 4 + (hash(o.id) % 4) + Math.ceil(um / 2) * 3, declined: hash(o.id) % 3 === 0 ? 1 : 0, boost: 0, pending: null }, d);
  };
  AO.candidates = (o, opts = {}) => {
    const s = EM.state(); const pick = EM.geo.pt(o.pickup.area); const secured = AO.isSecured(o);
    const stuck = (r) => { const j = r.job && s.orders.find((x) => x.id === r.job); return !!(j && (j.stationaryMins || j.delayed || j.status === 'Assigned' || j.status === 'At pickup' || j.status === 'Matching')); };
    const list = s.riders.filter((r) => (r.status === 'Online' || (r.status === 'On a job' && !stuck(r))) && r.id !== o.riderId).map((r) => {
      const fit = AO.fit(r.vehicle, o.vehicle); if (!fit) return null;
      const busy = r.status === 'On a job'; const m = AO.meta(r);
      const km = EM.geo.dist(AO.liveLoc(r), pick) * 1.35;
      const eta = Math.round(3 + km * 1.6 + (busy ? m.freeIn : 0));
      const reasons = [];
      if (secured && m.pass === 'expired') reasons.push('Jurong Port pass expired on Mon, 2 Nov 2026');
      if (secured && m.pass === 'none') reasons.push('No Jurong Port pass on file');
      const score = 0.4 * EM.clamp(1 - eta / 45, 0, 1) + 0.25 * (r.quality / 100) + 0.2 * (r.acceptance / 100) + 0.15 * (busy ? 0 : EM.clamp(m.idle / 30, 0, 1));
      return { r, fit, busy, km, eta, idle: m.idle, freeIn: m.freeIn, pass: m.pass, secured, eligible: !reasons.length, reasons, score };
    }).filter(Boolean);
    let ok = list.filter((c) => c.eligible).sort((a, b) => b.score - a.score);
    if (ok.filter((c) => c.eta <= 50).length >= 3) ok = ok.filter((c) => c.eta <= 50);
    const bad = list.filter((c) => !c.eligible).sort((a, b) => a.eta - b.eta);
    const out = ok.slice(0, opts.max || 5);
    /* show the closest ineligible rider too, so ops can see why the obvious choice is not offered */
    if (bad.length && bad[0].eta < (out[1] ? out[1].eta : 99)) out.splice(Math.min(2, out.length), 0, bad[0]);
    return out.slice(0, (opts.max || 5) + 1);
  };

  /* ------------------------------------------------------------------ store mutations */
  const ev = (o, text, sub) => { o.events = o.events || []; o.events.push(sub ? [EM.nowHM(), text, sub] : [EM.nowHM(), text]); };
  AO.ev = ev;
  AO.addEvent = (id, text, sub) => EM.set((s) => { const o = s.orders.find((x) => x.id === id); if (o) ev(o, text, sub); });
  AO.audit = (actor, action, target, detail) => EM.set((s) => { s.audit.unshift({ id: 'AU-' + (90413 + s.audit.length), at: EM.nowHM(), date: EM.TODAY, actor, action, target, detail: detail || '' }); });
  const dpatch = (s, o, patch) => { s.ops.dispatch = s.ops.dispatch || {}; s.ops.dispatch[o.id] = Object.assign(AO.disp(o), s.ops.dispatch[o.id] || {}, patch); return s.ops.dispatch[o.id]; };
  const freeRider = (s, id) => { const rd = id && s.riders.find((x) => x.id === id); if (rd && rd.status === 'On a job') { rd.status = 'Online'; rd.job = null; s.kpis.ridersOnJob -= 1; s.kpis.ridersIdle += 1; } };
  const dropAlerts = (s, id) => { s.alerts = s.alerts.filter((a) => a.href !== '/orders/' + id); };

  AO.assign = (orderId, riderId, opts = {}) => {
    const s0 = EM.state(); const o0 = s0.orders.find((x) => x.id === orderId); const r0 = s0.riders.find((x) => x.id === riderId);
    if (!o0 || !r0) return false;
    const me = AO.me(); const via = opts.via || 'force'; const reason = opts.reason || '';
    const prevName = o0.riderId ? AD.riderName(o0.riderId) : null;
    const cand = AO.candidates(o0, { max: 40 }).find((c) => c.r.id === riderId);
    const etaMin = cand ? cand.eta : 12;
    EM.set((s) => {
      const o = s.orders.find((x) => x.id === orderId); const r = s.riders.find((x) => x.id === riderId);
      const reassign = !!o.riderId;
      if (reassign) freeRider(s, o.riderId);
      if (r.status === 'Online') { s.kpis.ridersOnJob += 1; s.kpis.ridersIdle -= 1; }
      r.status = 'On a job'; r.job = o.id;
      o.riderId = r.id;
      if (o.status === 'Matching') { o.status = 'Assigned'; o.matchedBy = 'ops'; o.matchedAt = EM.nowHM(); o.unmatchedMins = Math.max(o.unmatchedMins || 0, Math.round(AO.waitSecs(o0) / 60)); }
      else if (o.status === 'At pickup') o.status = 'Assigned';
      o.eta = fmt.hm(EM.nowMins() + etaMin + 18 + Math.round(o.km * 1.6));
      o.flags = (o.flags || []).filter((f) => !/^Unmatched|Scheduled rider dropped/.test(f));
      const who = r.name + ' · ' + r.plate;
      if (via === 'offer') ev(o, r.name + ' accepted the manual offer', who + ' · ' + reason + ' · accepted in ' + (opts.secs || 18) + ' s');
      else if (via === 'broadcast') ev(o, r.name + ' accepted the broadcast offer', who + ' · ETA to pickup ' + etaMin + ' min');
      else if (via === 'auto') ev(o, 'Auto-dispatched to ' + r.name, me + ' · bulk auto-dispatch · best eligible rider in ranking');
      else if (reassign) ev(o, 'Rider changed: ' + prevName + ' → ' + r.name, me + (reason ? ' · ' + reason : '') + (opts.note ? ' · “' + opts.note + '”' : ''));
      else ev(o, 'Force-assigned to ' + r.name, me + ' · ' + reason + ' · rider consent by call');
      dpatch(s, o, { pending: null });
      dropAlerts(s, o.id);
      s.ops.dispatchLog.unshift({ id: EM.uid('dl'), at: EM.nowHM(), by: via === 'broadcast' ? 'System' : me, verb: reassign ? 'reassigned' : via === 'offer' ? 'offered' : via === 'auto' ? 'auto-dispatched' : via === 'broadcast' ? 'broadcast' : 'force-assigned', orderId: o.id, rider: r.name, reason: (reason || (via === 'broadcast' ? 'Offer to all riders' : '')) + (opts.note ? ' · ' + opts.note : ''), result: via === 'offer' ? 'accepted in ' + (opts.secs || 18) + ' s' : via === 'broadcast' ? 'accepted broadcast' : via === 'auto' ? 'best eligible rider · ETA ' + etaMin + ' min' : reassign ? 'from ' + prevName : 'rider consent by call' });
    });
    AD.log(reassignLabel(via, !!prevName), orderId, r0.name + ' (' + r0.id + ')' + (reason ? ' · ' + reason : '') + (opts.note ? ' · ' + opts.note : ''));
    if (!opts.quiet) EM.toast((prevName ? 'Rider changed on ' : via === 'offer' || via === 'broadcast' ? r0.name + ' accepted ' : 'Assigned ') + orderId, { sub: (prevName ? prevName + ' → ' : '') + r0.name + ' · ETA to pickup ' + etaMin + ' min' });
    return true;
  };
  const reassignLabel = (via, re) => (re ? 'Reassigned rider' : via === 'offer' ? 'Manual offer accepted' : via === 'auto' ? 'Auto-dispatched order' : via === 'broadcast' ? 'Broadcast offer accepted' : 'Force-assigned rider');

  const offerTimers = {};
  AO.offer = (orderId, riderId, reason, note) => {
    const o0 = AO.order(orderId); const r0 = AD.rider(riderId); if (!o0 || !r0) return;
    EM.set((s) => { const o = s.orders.find((x) => x.id === orderId); ev(o, 'Offered to ' + r0.name + ' (manual)', AO.me() + ' · ' + reason + ' · 45 s to accept'); dpatch(s, o, { pending: { riderId, rider: r0.name, at: EM.nowHM() } }); });
    AD.log('Sent manual offer', orderId, r0.name + ' (' + r0.id + ') · ' + reason + (note ? ' · ' + note : ''));
    EM.toast('Offer sent to ' + r0.name, { tone: 'info', sub: '45 s to accept · you will see the answer here' });
    clearTimeout(offerTimers[orderId]);
    offerTimers[orderId] = setTimeout(() => {
      const o = AO.order(orderId); if (!o || !['Matching', 'Scheduled'].includes(o.status)) return;
      const d = AO.disp(o); if (!d.pending || d.pending.riderId !== riderId) return;
      AO.assign(orderId, riderId, { via: 'offer', reason, note, secs: 14 + (hash(riderId) % 20) });
    }, 4200);
  };
  AO.withdraw = (orderId) => {
    clearTimeout(offerTimers[orderId]);
    EM.set((s) => { const o = s.orders.find((x) => x.id === orderId); const d = dpatch(s, o, {}); if (d.pending) ev(o, 'Offer to ' + d.pending.rider + ' withdrawn', AO.me()); d.pending = null; });
    AD.log('Withdrew manual offer', orderId);
    EM.toast('Offer withdrawn', { tone: 'info' });
  };
  AO.widen = (orderId) => {
    const o0 = AO.order(orderId); const d0 = AO.disp(o0);
    const steps = [3, 6, 8, 10, 15]; const next = steps.find((x) => x > d0.radius);
    if (!next) { EM.toast('Already at the 15 km maximum', { tone: 'warn', sub: 'Try a fare boost or offer to all riders' }); return; }
    const n = 4 + (hash(orderId + next) % 6);
    EM.set((s) => { const o = s.orders.find((x) => x.id === orderId); const d = dpatch(s, o, {}); d.radius = next; d.waves += 1; d.offered += n; ev(o, 'Radius widened to ' + next + ' km · wave ' + d.waves + ' sent to ' + n + ' riders', AO.me() + ' · manual'); });
    AD.log('Widened search radius', orderId, d0.radius + ' km → ' + next + ' km · wave to ' + n + ' riders');
    EM.toast('Radius widened to ' + next + ' km', { tone: 'info', sub: 'Wave ' + (d0.waves + 1) + ' sent to ' + n + ' riders' });
  };
  AO.boost = (orderId, amt) => {
    EM.set((s) => { const o = s.orders.find((x) => x.id === orderId); o.boost = EM.round2((o.boost || 0) + amt); const d = dpatch(s, o, {}); d.boost = o.boost; ev(o, 'Rider incentive ' + fmt.money(amt, { sign: true }) + ' added', AO.me() + ' · paid by platform · customer price unchanged'); });
    AD.log('Boosted rider fare', orderId, fmt.money(amt, { sign: true }) + ' incentive · platform-funded');
    EM.toast('Incentive ' + fmt.money(amt, { sign: true }) + ' added to ' + orderId, { sub: 'Riders now see a higher earning on the offer' });
  };
  AO.broadcast = (orderId) => {
    const o0 = AO.order(orderId); const d0 = AO.disp(o0);
    const n = 14 + (hash(orderId + 'all') % 18);
    EM.set((s) => { const o = s.orders.find((x) => x.id === orderId); const d = dpatch(s, o, {}); d.waves += 1; d.offered += n; d.broadcast = true; ev(o, 'Offered to all ' + n + ' eligible riders within ' + d.radius + ' km', AO.me() + ' · broadcast · first to accept wins'); });
    AD.log('Offered to all riders', orderId, n + ' riders within ' + d0.radius + ' km');
    EM.toast('Broadcast to ' + n + ' riders', { tone: 'info', sub: 'First rider to accept gets the job' });
    clearTimeout(offerTimers[orderId]);
    offerTimers[orderId] = setTimeout(() => {
      const o = AO.order(orderId); if (!o || o.status !== 'Matching') return;
      const best = AO.candidates(o).find((c) => c.eligible && !c.busy);
      if (best) AO.assign(orderId, best.r.id, { via: 'broadcast' });
    }, 6500);
  };
  AO.autoDispatch = (ids) => {
    const used = new Set(); let ok = 0; const miss = [];
    ids.forEach((id) => {
      const o = AO.order(id); if (!o || !['Matching', 'Scheduled'].includes(o.status)) return;
      const best = AO.candidates(o, { max: 12 }).find((c) => c.eligible && !used.has(c.r.id));
      if (!best) { miss.push(id); return; }
      used.add(best.r.id);
      if (AO.assign(id, best.r.id, { via: 'auto', reason: 'Bulk auto-dispatch', quiet: true })) ok += 1;
    });
    EM.toast(ok ? fmt.plural(ok, 'order') + ' auto-dispatched' : 'No orders dispatched', { tone: ok ? 'success' : 'warn', sub: miss.length ? miss.join(', ') + ': no eligible rider yet, still in the queue' : 'Each went to the best eligible rider in the ranking' });
    return ok;
  };
  AO.doCancel = (orderId, reason, fee, note, quiet) => {
    const o0 = AO.order(orderId); if (!o0) return;
    EM.set((s) => {
      const o = s.orders.find((x) => x.id === orderId);
      if (AO.isActive(o)) s.kpis.activeNow = Math.max(0, s.kpis.activeNow - 1);
      freeRider(s, o.riderId);
      o.totalBefore = o.total; o.total = EM.round2(fee || 0); o.cancelFee = EM.round2(fee || 0);
      o.status = 'Cancelled'; o.cancelReason = reason; o.delayed = false; o.stationaryMins = 0;
      o.flags = (o.flags || []).filter((f) => !/^Unmatched|stationary|past SLA|Waiting at pickup|dropped/i.test(f));
      ev(o, 'Cancelled by ops · ' + reason, AO.me() + (fee ? ' · cancellation fee ' + fmt.money(fee) : ' · no fee') + (note ? ' · “' + note + '”' : ''));
      dropAlerts(s, o.id);
    });
    AD.log('Cancelled order', orderId, reason + (fee ? ' · fee ' + fmt.money(fee) : ' · no fee') + (note ? ' · ' + note : ''));
    if (!quiet) EM.toast(orderId + ' cancelled', { tone: 'info', sub: fee ? 'Cancellation fee ' + fmt.money(fee) + ' charged' : 'No fee charged' });
  };
  AO.setStatus = (orderId, status, reason) => {
    const o0 = AO.order(orderId); if (!o0) return; const from = o0.status;
    EM.set((s) => {
      const o = s.orders.find((x) => x.id === orderId);
      if (AO.isActive(o) && !AO.ACTIVE.includes(status)) s.kpis.activeNow = Math.max(0, s.kpis.activeNow - 1);
      if (!AO.isActive(o) && AO.ACTIVE.includes(status)) s.kpis.activeNow += 1;
      o.status = status;
      if (status === 'Delivered') { o.progress = 1; o.stops.forEach((st) => { st.status = 'Delivered'; }); o.delayed = false; o.stationaryMins = 0; freeRider(s, o.riderId); }
      if (status === 'Failed') { freeRider(s, o.riderId); }
      if (status === 'In transit' && !o.progress) { o.progress = 0.05; o.progressAt = EM.nowMins(); }
      if (status === 'Matching') { freeRider(s, o.riderId); o.riderId = null; o.matchSince = EM.nowMins(); o.unmatchedMins = 0; }
      ev(o, 'Status changed: ' + from + ' → ' + status, AO.me() + ' · ' + reason);
      if (AO.FINAL.includes(status)) dropAlerts(s, o.id);
    });
    AD.log('Changed order status', orderId, from + ' → ' + status + ' · ' + reason);
    EM.toast('Status changed to ' + status, { sub: orderId });
  };
  AO.addNote = (orderId, text) => {
    EM.set((s) => { s.ops.notes[orderId] = s.ops.notes[orderId] || []; s.ops.notes[orderId].push({ id: EM.uid('n'), by: AO.me(), at: EM.nowHM(), date: EM.TODAY, text }); });
    AD.log('Added internal note', orderId, text.length > 80 ? text.slice(0, 77) + '…' : text);
    EM.toast('Note added', { sub: 'Visible to staff only' });
  };
  AO.logComm = (orderId, c) => {
    if (!orderId) { AD.log(c.kind === 'call' ? 'Called ' + c.role.toLowerCase() + ' (masked)' : 'Sent SMS to ' + c.role.toLowerCase(), c.name, c.kind === 'call' ? fmt.mmss(c.secs || 0) : c.text || ''); return; }
    EM.set((s) => {
      s.ops.comms[orderId] = s.ops.comms[orderId] || []; s.ops.comms[orderId].push(Object.assign({ at: EM.nowHM(), by: AO.me() }, c));
      const o = s.orders.find((x) => x.id === orderId);
      if (o) ev(o, c.kind === 'call' ? 'Masked call to ' + c.role.toLowerCase() + ' ' + c.name + ' · ' + fmt.mmss(c.secs || 0) : 'SMS to ' + c.role.toLowerCase() + ' ' + c.name, AO.me() + ' · via EasyMove number' + (c.text ? ' · “' + (c.text.length > 70 ? c.text.slice(0, 67) + '…' : c.text) + '”' : ''));
    });
    AD.log(c.kind === 'call' ? 'Called ' + c.role.toLowerCase() + ' (masked)' : 'Sent SMS to ' + c.role.toLowerCase(), orderId || c.name, c.name + (c.kind === 'call' ? ' · ' + fmt.mmss(c.secs || 0) : ''));
  };

  /* ------------------------------------------------------------------ pricing (customer, rider and platform view) */
  AO.COMMISSION = 0.16;
  AO.pricing = (o) => {
    const q = EM.quote({ vehicle: o.quoteVehicle || o.vehicle, km: o.km, drops: o.stops.length, cbd: o.stops.some((x) => EM.geo.isCBD(x.area)) || EM.geo.isCBD(o.pickup.area), helpers: o.helpers || 0 });
    const extras = o.extras || [];
    const extrasTotal = EM.round2(EM.sum(extras, (x) => x.amount));
    const adj = (o.adjustments || []).filter((a) => a.status === 'Posted');
    const pending = (o.adjustments || []).filter((a) => a.status === 'Pending approval');
    const custAdj = EM.round2(EM.sum(adj, (a) => a.customerDelta));
    const riderAdj = EM.round2(EM.sum(adj, (a) => a.riderDelta));
    const platAdj = EM.round2(EM.sum(adj, (a) => a.platformDelta));
    const fareAdj = EM.round2(EM.sum(adj, (a) => a.fareDelta || 0));
    const baseTotal = o.status === 'Cancelled' ? (o.totalBefore != null ? o.totalBefore : o.total) : EM.round2(o.total - custAdj);
    const other = EM.round2(baseTotal - q.total - extrasTotal);
    const lines = q.lines.slice(); if (Math.abs(other) > 0.009) lines.push(['Add-ons and surcharges', other]);
    const fare = EM.round2(q.fare + (Math.abs(other) > 0.009 ? other : 0));
    const grossFare = EM.round2(fare + extrasTotal + fareAdj);
    const commission = EM.round2(grossFare * AO.COMMISSION);
    const gross = EM.round2(grossFare - commission);
    const incentive = EM.round2(o.boost || 0);
    const earn = EM.round2(gross + incentive + riderAdj);
    const cpf = EM.round2(EM.round2(Math.max(0, earn) * 0.4) * 0.13);
    const payout = EM.round2(earn - cpf);
    const platform = EM.round2(commission + q.fee - incentive + platAdj);
    const cancelled = o.status === 'Cancelled';
    return { q, lines, fare, fee: q.fee, gst: q.gst, extras, extrasTotal, adj, pending, custAdj, baseTotal, total: cancelled ? o.total : o.total, grossFare, commission, gross, incentive, riderAdj, earn: cancelled ? (o.cancelFee ? EM.round2(o.cancelFee * 0.84) : 0) : earn, cpf: cancelled ? 0 : cpf, payout: cancelled ? (o.cancelFee ? EM.round2(o.cancelFee * 0.84) : 0) : payout, platform: cancelled ? EM.round2((o.cancelFee || 0) * 0.16) : platform, cancelled };
  };
  AO.payoutBatch = (o) => (o.date && o.date < '2026-11-09' ? 'PB-2026-W45' : 'PB-2026-W46');

  /* ------------------------------------------------------------------ claims linked to an order */
  AO.claimFor = (o) => {
    const s = EM.state();
    const c = (s.claims || []).find((x) => x.orderId === o.id || x.order === o.id);
    if (c) return { id: c.id, status: c.status || 'In review' };
    const e = (o.events || []).find((x) => /CLM-\d+/.test(x[1]));
    return e ? { id: e[1].match(/CLM-\d+/)[0], status: 'In review' } : null;
  };

  /* ------------------------------------------------------------------ CSV download (real file) */
  AO.downloadCsv = (name, rows) => {
    const esc = (v) => { const t = v == null ? '' : String(v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    const blob = new Blob(['﻿' + rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 800);
  };
  AO.ordersCsv = (list) => [['Order', 'Date', 'Created', 'Status', 'Merchant', 'Account', 'Pickup', 'Drop-offs', 'Vehicle', 'Rider', 'Zone', 'Distance km', 'Total SGD', 'Payment', 'Flags']]
    .concat(list.map((o) => [o.id, o.date, o.created, o.status, o.merchant, o.account, o.pickup.area, o.stops.map((x) => x.area).join(' / '), AO.vehLong(o.vehicle), o.riderId ? AD.riderName(o.riderId) : '', o.zone, o.km, Number(o.total).toFixed(2), o.payment, (o.flags || []).join(' | ')]));

  /* ------------------------------------------------------------------ masked call + SMS modals */
  AO.masked = (seed) => '+65 3138 ' + String(1000 + (hash(seed) % 8999));
  function CallBody({ close, rec, role, name, phone }) {
    const [st, setSt] = useState('ringing');
    const [secs, setSecs] = useState(0);
    EM.useTimeout(() => { setSt('connected'); rec.connected = true; }, 2000);
    EM.useInterval(() => { if (st === 'connected') { setSecs((x) => { rec.secs = x + 1; return x + 1; }); } }, 1000);
    return html`<div class="modal-bd">
        <div class="ao-call">
          <span class=${'ring' + (st === 'ringing' ? ' on' : '')}>${EM.icon(st === 'connected' ? 'phone-call' : 'phone', 30)}</span>
          <b class="h2">${name}</b>
          <span class="small muted">${role} · ${st === 'ringing' ? 'Calling through EasyMove…' : 'Connected · ' + fmt.mmss(secs)}</span>
          <div class="note neutral" style="text-align:left;width:100%">${EM.icon('shield-check', 18)}<span>Both sides see the masked number ${AO.masked(name)}. Their real number (${fmt.mask(phone.replace(/\s/g, ''), 4)}) is never shown. Calls are recorded for 30 days.</span></div>
        </div></div>
      <div class="modal-ft"><button type="button" class="btn btn-danger-solid" onClick=${() => close()}>${EM.icon('phone-off', 18)}End call</button></div>`;
  }
  AO.call = ({ orderId, role, name, phone }) => {
    const rec = { connected: false, secs: 0 };
    EM.modal({ title: 'Masked call', sub: orderId ? 'About ' + orderId : null, size: 'sm', render: (close) => h(CallBody, { close, rec, role, name, phone: phone || '+65 9000 0000' }),
      onClose: () => { if (rec.connected) { AO.logComm(orderId, { kind: 'call', role, name, secs: rec.secs }); EM.toast('Call ended · ' + fmt.mmss(rec.secs), { sub: 'Logged on ' + (orderId || name) }); } else EM.toast('Call cancelled', { tone: 'info' }); } });
  };
  const SMS_T = {
    Rider: ['Please call ops on 6100 2020 as soon as it is safe.', 'Please confirm your ETA to the next stop.', 'Pickup slip is at Gate 3. Show your Jurong Port pass at the gate.'],
    Merchant: ['We are finding a rider for your order and will update you within 5 minutes.', 'Your rider is delayed by traffic. New ETA is in the app.', 'Please confirm the goods are ready at pickup.'],
    Recipient: ['Your delivery is on the way. Track it live with the link in your SMS.', 'Your rider is delayed by traffic. We are sorry for the wait.', 'Please have your OTP ready for the handover.'],
    Customer: ['We are finding a rider for your order and will update you within 5 minutes.', 'Your rider is delayed by traffic. New ETA is in the app.', 'Please confirm the goods are ready at pickup.'],
  };
  function SmsBody({ close, orderId, role, name }) {
    const [t, setT] = useState('');
    const left = 320 - t.length;
    return html`<div class="modal-bd col gap-12">
        <span class="small muted">To ${name} (${role.toLowerCase()}) through the masked number ${AO.masked(name)}.</span>
        <div class="ao-chipbar">${(SMS_T[role] || SMS_T.Customer).map((x, i) => html`<button type="button" key=${i} class="chip sm" onClick=${() => setT(x)}>Template ${i + 1}</button>`)}</div>
        <${EM.Field} label="Message" hint=${left + ' characters left'} error=${left < 0 ? 'Keep it under 320 characters' : null}>
          <textarea class="textarea" rows="4" placeholder="Write a short, plain message" value=${t} onInput=${(e) => setT(e.target.value)}></textarea>
        </${EM.Field}>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!t.trim() || left < 0} onClick=${() => { AO.logComm(orderId, { kind: 'sms', role, name, text: t.trim() }); close(); EM.toast('SMS sent to ' + name, { sub: 'Delivered to ' + AO.masked(name) }); }}>${EM.icon('send', 16)}Send SMS</button></div>`;
  }
  AO.sms = ({ orderId, role, name }) => EM.modal({ title: 'Send SMS', sub: orderId ? 'About ' + orderId : null, render: (close) => h(SmsBody, { close, orderId, role, name }) });
  /* contacts for an order: rider, merchant (booker), recipients */
  AO.contacts = (o) => {
    const m = o.merchantId && AD.merchant(o.merchantId); const rd = o.riderId && AD.rider(o.riderId);
    const out = [];
    if (rd) out.push({ role: 'Rider', name: rd.name, phone: rd.phone });
    out.push({ role: o.account === 'Business' ? 'Merchant' : 'Customer', name: o.bookedBy || o.merchant, phone: m ? m.phone : '+65 9' + String(1000000 + (hash(o.merchant) % 8999999)).slice(0, 3) + ' ' + String(1000 + (hash(o.id) % 8999)), sub: m ? m.name : 'Personal account' });
    o.stops.forEach((st, i) => out.push({ role: 'Recipient', name: st.recipient, phone: st.phone, sub: 'Stop ' + (i + 1) + ' · ' + st.name }));
    return out;
  };
  AO.contactMenu = (o) => AO.contacts(o).flatMap((c) => [
    { label: 'Call ' + c.role.toLowerCase() + ' · ' + c.name, icon: 'phone', onClick: () => AO.call({ orderId: o.id, role: c.role, name: c.name, phone: c.phone }) },
    { label: 'SMS ' + c.role.toLowerCase() + ' · ' + c.name, icon: 'message-square-text', onClick: () => AO.sms({ orderId: o.id, role: c.role, name: c.name }) },
  ]);

  /* ------------------------------------------------------------------ assign / reassign panel (inline on L03, modal elsewhere) */
  AO.DSP = ['DSP-01 · No accept after 3 waves', 'DSP-02 · Secured-zone pass needed', 'DSP-03 · Corporate SLA customer', 'DSP-04 · Merchant asked for this rider', 'DSP-05 · Rider vehicle breakdown', 'DSP-06 · Scheduled rider dropped', 'DSP-09 · Other (note required)'];
  AO.defaultReason = (o) => (AO.isSecured(o) ? AO.DSP[1] : AO.isDropped(o) ? AO.DSP[5] : AO.DSP[0]);
  AO.Ck = ({ ok, warn, children }) => html`<span class=${'ao-ck' + (ok ? '' : warn ? ' warn' : ' bad')}>${EM.icon(ok ? 'check' : warn ? 'triangle-alert' : 'x', 13, { stroke: 2.6 })}${children}</span>`;
  AO.CandidateCard = ({ c, i, on, onPick, name }) => {
    const r = c.r;
    const badge = !c.eligible ? h(EM.Pill, { tone: 'danger' }, 'Not eligible') : i === 0 ? h(EM.Pill, { tone: 'ok' }, 'Best match') : c.busy ? h(EM.Pill, { tone: 'neutral' }, 'Finishing a job') : null;
    return html`<label class=${'ao-cand' + (on ? ' on' : '') + (!c.eligible ? ' off' : '')}>
      <input type="radio" name=${name} checked=${on} disabled=${!c.eligible} onChange=${() => onPick(r.id)} />
      <div class="grow col" style="min-width:0">
        <div class="row-t between gap-8"><div class="col gap-2" style="min-width:0"><b class="small">${i + 1} · ${r.name}</b><span class="tiny muted">${AO.vehLong(r.vehicle)} · ${r.plate} · <a href=${'#/riders/' + r.id} onClick=${(e) => e.stopPropagation()}>${r.id}</a></span></div>${badge}</div>
        <div class="ao-mgrid">
          <div><div class="k">ETA</div><div class="v">${c.eta} min</div></div>
          <div><div class="k">Vehicle</div><div class="v">${c.fit}</div></div>
          <div><div class="k">Quality</div><div class="v">${r.quality}</div></div>
          <div><div class="k">Acceptance</div><div class="v">${Math.round(r.acceptance)}%</div></div>
          <div><div class="k">${c.busy ? 'Free in' : 'Idle'}</div><div class="v">${c.busy ? c.freeIn : c.idle} min</div></div>
        </div>
        <div class="ao-checks">
          <${AO.Ck} ok=${true}>${r.licence}</${AO.Ck}>
          ${c.secured && html`<${AO.Ck} ok=${c.pass === 'valid'}>${c.pass === 'valid' ? 'Port pass to 31 Mar 2027' : c.pass === 'expired' ? 'Port pass expired' : 'No port pass'}</${AO.Ck}>`}
          <${AO.Ck} ok=${!r.docsExpiring} warn=${!!r.docsExpiring}>${r.docsExpiring ? 'Document expires ' + fmt.dateShort(r.nextDocExpiry) : 'Documents valid'}</${AO.Ck}>
          <span class="tiny muted">${c.km.toFixed(1)} km away · rating ${r.rating}</span>
        </div>
        ${c.fit === 'Larger' && c.eligible && html`<span class="tiny muted mt-4">Larger vehicle at the booked price. The merchant is not charged extra.</span>`}
        ${!c.eligible && html`<span class="tiny t-danger strong mt-4">${c.reasons[0]}. Closest rider, but cannot take this job.</span>`}
      </div>
    </label>`;
  };
  AO.Requirements = ({ o }) => {
    const secured = AO.isSecured(o);
    return html`<div class="col gap-8"><span class="label">Every rider must pass</span><div class="ao-chipbar">
      <span class="ao-req">${AO.licenceFor(o.vehicle)} licence</span>
      ${secured && html`<span class="ao-req">Jurong Port pass</span>`}
      <span class="ao-req">Documents valid</span>
      <span class="ao-req">${AO.vehShort(o.vehicle)}${o.vehicle === 'moto' ? '' : ' or larger'}</span>
    </div></div>`;
  };
  AO.AssignForm = ({ orderId, mode, onDone, inModal }) => {
    const s = EM.useStore();
    const o = s.orders.find((x) => x.id === orderId);
    const list = o ? AO.candidates(o) : [];
    const firstOk = list.find((c) => c.eligible);
    const [pick, setPick] = useState(firstOk ? firstOk.r.id : null);
    const [reason, setReason] = useState(o ? (mode === 'reassign' ? 'DSP-05 · Rider vehicle breakdown' : AO.defaultReason(o)) : '');
    const [note, setNote] = useState('');
    const [consent, setConsent] = useState(false);
    if (!o) return null;
    const sel = list.find((c) => c.r.id === pick && c.eligible);
    const needNote = /DSP-09/.test(reason) && !note.trim();
    const d = AO.disp(o);
    const offer = () => { AO.offer(o.id, sel.r.id, reason, note.trim()); onDone && onDone('offer'); };
    const force = () => { AO.assign(o.id, sel.r.id, { via: mode === 'reassign' ? 'reassign' : 'force', reason, note: note.trim() }); onDone && onDone('force'); };
    const body = html`
      <fieldset class="col gap-10" style="border:0;padding:0;margin:0">
        <legend class="col gap-2 mb-8 mt-8" style="padding:0"><span class="h3">Ranked candidates</span><span class="tiny muted">ETA 40% · quality 25% · acceptance 20% · idle time 15%</span></legend>
        ${list.length === 0 && h(EM.Empty, { icon: 'search-x', title: 'No eligible riders nearby', sub: 'Widen the radius, boost the fare or offer to all riders.' })}
        ${list.map((c, i) => html`<${AO.CandidateCard} key=${c.r.id} c=${c} i=${i} on=${pick === c.r.id} onPick=${setPick} name=${'cand-' + o.id} />`)}
      </fieldset>
      <${EM.Field} label=${mode === 'reassign' ? 'Reason for changing rider' : 'Reason for manual dispatch'} required>
        <select class="select" value=${reason} onChange=${(e) => setReason(e.target.value)}>${AO.DSP.map((x) => html`<option value=${x}>${x}</option>`)}</select>
      </${EM.Field}>
      <${EM.Field} label="Note" optional=${!/DSP-09/.test(reason)} required=${/DSP-09/.test(reason)} error=${needNote ? 'Add a note for reason DSP-09' : null}>
        <textarea class="textarea" rows="2" placeholder=${AO.isSecured(o) ? 'For example: offer to Jurong Port pass holders only, pickup slip at Gate 3' : 'Anything the next shift should know'} value=${note} onInput=${(e) => setNote(e.target.value)}></textarea>
      </${EM.Field}>
      <label class="check-row small"><input type="checkbox" checked=${consent} onChange=${(e) => setConsent(e.target.checked)} /><span>The rider agreed by phone (needed to force-assign)</span></label>`;
    const offerPending = d.pending && o.status === 'Matching';
    const btns = html`
      ${mode !== 'reassign' && html`<button type="button" class="btn btn-primary" style="flex:1 1 200px" disabled=${!sel || needNote || offerPending} onClick=${offer}>${EM.icon('send', 16)}${sel ? 'Offer to ' + sel.r.name : 'Choose a rider'}</button>`}
      <button type="button" class=${'btn ' + (mode === 'reassign' ? 'btn-primary' : 'btn-danger')} style="flex:1 1 160px" disabled=${!sel || needNote || !consent} title=${!consent ? 'Confirm the rider agreed first' : ''} onClick=${force}>${mode === 'reassign' ? (sel ? 'Change to ' + sel.r.name : 'Change rider') : 'Force-assign'}</button>`;
    const foot = html`<span class="tiny muted">An offer gives the rider 45 s to accept. Force-assign skips that step, so use it only with the rider's consent. Both are logged with your name, the reason code and the ranking shown here.</span>`;
    if (inModal) return html`<div class="modal-bd col gap-14">${h(AO.Requirements, { o })}${body}${foot}</div><div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => onDone && onDone()}>Cancel</button>${btns}</div>`;
    return html`<div class="col gap-14">${h(AO.Requirements, { o })}${offerPending && html`<div class="note info">${EM.icon('loader-circle', 18, { class: 'spin' })}<div class="col gap-2 grow"><b>Waiting for ${d.pending.rider} to accept</b><span>Offer sent ${d.pending.at} · 45 s window</span></div><button type="button" class="btn btn-secondary btn-xs" onClick=${() => AO.withdraw(o.id)}>Withdraw</button></div>`}${body}<div class="row wrap gap-10">${btns}</div>${foot}</div>`;
  };
  AO.assignModal = (o, mode) => EM.modal({ size: 'lg', title: (mode === 'reassign' ? 'Change rider · ' : 'Assign rider · ') + o.id, sub: o.merchant + ' · ' + AO.vehLong(o.vehicle) + ' · pickup ' + o.pickup.area, render: (close) => h(AO.AssignForm, { orderId: o.id, mode, inModal: true, onDone: () => close() }) });

  /* ------------------------------------------------------------------ cancel, change status, change vehicle */
  AO.CANCEL_REASONS = ['Customer asked to cancel', 'No rider available after escalation', 'Goods not ready at pickup', 'Duplicate booking', 'Pickup location unreachable', 'Suspected fraud', 'Other (note required)'];
  AO.cancelFee = (o) => {
    if (!o.riderId || o.status === 'Matching' || o.status === 'Scheduled') return 0;
    const accepted = (o.events || []).find((e) => /accept|assigned/i.test(e[1]));
    const mins = accepted ? EM.nowMins() - fmt.toMins(accepted[0]) : 99;
    if (o.status === 'Assigned' && mins <= 9) return 0;
    return EM.round2(Math.min(30, EM.vehicle(o.vehicle).from * 0.25));
  };
  function CancelForm({ o, close }) {
    const [reason, setReason] = useState('');
    const [note, setNote] = useState('');
    const fee0 = AO.cancelFee(o);
    const [waive, setWaive] = useState(false);
    const fee = waive ? 0 : fee0;
    const needNote = /Other/.test(reason) && !note.trim();
    const card = o.account === 'Personal';
    return html`<div class="modal-bd col gap-14">
        <${EM.Field} label="Reason" required><select class="select" value=${reason} onChange=${(e) => setReason(e.target.value)}><option value="">Choose a reason…</option>${AO.CANCEL_REASONS.map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Note" optional=${!/Other/.test(reason)} required=${/Other/.test(reason)} error=${needNote ? 'Add a note for “Other”' : null}><textarea class="textarea" rows="2" value=${note} onInput=${(e) => setNote(e.target.value)} placeholder="What happened?"></textarea></${EM.Field}>
        <${EM.Summary} rows=${[['Order total', fmt.money(o.total)], ['Cancellation fee', fee ? fmt.money(fee) : 'Free'], ['Rider compensation', fee ? fmt.money(EM.round2(fee * 0.84)) : waive && fee0 ? fmt.money(EM.round2(fee0 * 0.84)) + ' (platform pays)' : '—'], [card ? 'Released to ' + o.payment : 'Removed from statement', fmt.money(EM.round2(o.total - fee))]]} total=${['Customer pays', fmt.money(fee)]} note=${fee0 ? 'Free to cancel within 9 min of a rider accepting. This rider accepted more than 9 min ago.' : 'No fee: no rider is committed yet, or the rider accepted under 9 min ago.'} />
        ${fee0 > 0 && html`<label class="check-row small"><input type="checkbox" checked=${waive} onChange=${(e) => setWaive(e.target.checked)} /><span>Waive the fee for the customer (the platform still pays the rider)</span></label>`}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Keep order</button>
        <button type="button" class="btn btn-danger-solid" disabled=${!reason || needNote} onClick=${() => { AO.doCancel(o.id, reason, fee, note.trim()); if (waive && fee0) AO.addEvent(o.id, 'Cancellation fee waived', AO.me() + ' · platform pays rider ' + fmt.money(EM.round2(fee0 * 0.84))); close(); }}>Cancel order</button></div>`;
  }
  AO.cancelModal = (o) => EM.modal({ title: 'Cancel ' + o.id + '?', sub: o.merchant + ' · ' + o.status, render: (close) => h(CancelForm, { o, close }) });
  function StatusForm({ o, close }) {
    const [st, setSt] = useState('');
    const [reason, setReason] = useState('');
    const opts = AD.ORDER_STATUSES.filter((x) => x !== o.status && x !== 'Cancelled');
    return html`<div class="modal-bd col gap-14">
        <${EM.Note} tone="warn">Use this only to correct a status the app got wrong (for example a rider who forgot to swipe). Every change is in the audit log.</${EM.Note}>
        <${EM.Field} label="New status" required><select class="select" value=${st} onChange=${(e) => setSt(e.target.value)}><option value="">Choose…</option>${opts.map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Reason" required hint="Shown in the order timeline and audit log"><input class="input" value=${reason} placeholder="For example: rider confirmed by phone, POD photo received" onInput=${(e) => setReason(e.target.value)} /></${EM.Field}>
        ${st === 'Matching' && o.riderId && html`<${EM.Note} tone="info">The current rider is released and the order goes back to matching.</${EM.Note}>`}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!st || reason.trim().length < 4} onClick=${() => { AO.setStatus(o.id, st, reason.trim()); close(); }}>Change status</button></div>`;
  }
  AO.statusModal = (o) => EM.modal({ title: 'Change status · ' + o.id, sub: 'Currently ' + o.status, render: (close) => h(StatusForm, { o, close }) });
  function VehicleForm({ o, close }) {
    const cur = EM.vehicle(o.vehicle);
    const opts = EM.VEHICLES.filter((v) => v.id !== cur.id && (v.group === cur.group || (cur.group === 'light' && v.group === 'open' && v.id === 'open7')));
    const [vid, setVid] = useState('');
    const [charge, setCharge] = useState('keep');
    const nq = vid ? EM.quote({ vehicle: vid, km: o.km, drops: o.stops.length, cbd: o.stops.some((x) => EM.geo.isCBD(x.area)), helpers: o.helpers || 0 }) : null;
    const oq = AO.pricing(o).q;
    const diff = nq ? EM.round2(nq.total - oq.total) : 0;
    const apply = () => {
      const nv = EM.vehicle(vid);
      EM.set((s) => {
        const x = s.orders.find((y) => y.id === o.id);
        if (charge === 'charge') { x.total = EM.round2(x.total + diff); x.fare = nq.fare; x.quoteVehicle = null; } else x.quoteVehicle = x.quoteVehicle || x.vehicle;
        x.vehicle = vid;
        ev(x, 'Vehicle changed: ' + cur.short + ' → ' + nv.short, AO.me() + ' · ' + (charge === 'charge' ? 'customer agreed to ' + fmt.money(diff, { sign: true }) : 'booked price kept, platform absorbs ' + fmt.money(Math.max(0, diff))));
      });
      AD.log('Changed vehicle size', o.id, cur.short + ' → ' + nv.short + ' · ' + (charge === 'charge' ? 'customer charged ' + fmt.money(diff, { sign: true }) : 'price kept'));
      EM.toast('Vehicle changed to ' + nv.short, { sub: 'Next offer wave goes to ' + nv.short + ' riders' });
      close();
    };
    return html`<div class="modal-bd col gap-14">
        <span class="small muted">Booked: ${AO.vehLong(o.vehicle)}. A different size widens the pool of riders. Ask the customer first if the load still fits.</span>
        <div class="col gap-8">${opts.map((v) => html`<label key=${v.id} class=${'option-card' + (vid === v.id ? ' on' : '')} style="padding:10px 14px"><input type="radio" name="veh" checked=${vid === v.id} onChange=${() => setVid(v.id)} /><img src=${EM.vehicleImg(v.id)} alt="" style="width:56px;height:36px;object-fit:contain" /><span class="grow col gap-2"><b class="small">${AO.vehLong(v.id)}</b><span class="tiny muted">${v.cap} · ${(EM.state().riders || []).filter((r) => r.vehicle === v.id && r.status === 'Online').length} idle riders online</span></span></label>`)}</div>
        ${nq && html`<div class="col gap-8"><span class="label">Price</span>
          <label class="check-row small"><input type="radio" name="chg" checked=${charge === 'keep'} onChange=${() => setCharge('keep')} /><span>Keep the booked price ${fmt.money(o.total)}${diff > 0 ? ' · platform absorbs ' + fmt.money(diff) : ''}</span></label>
          <label class="check-row small"><input type="radio" name="chg" checked=${charge === 'charge'} onChange=${() => setCharge('charge')} /><span>Charge the new price ${fmt.money(EM.round2(o.total + diff))} (${fmt.money(diff, { sign: true })}) · customer agreed</span></label></div>`}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!vid} onClick=${apply}>Change vehicle</button></div>`;
  }
  AO.vehicleModal = (o) => EM.modal({ title: 'Change vehicle size · ' + o.id, render: (close) => h(VehicleForm, { o, close }) });
  AO.boostMenu = (o) => [{ header: 'Rider incentive (platform pays)' }, { label: 'Boost +S$5.00', icon: 'circle-dollar-sign', onClick: () => AO.boost(o.id, 5) }, { label: 'Boost +S$10.00', icon: 'circle-dollar-sign', onClick: () => AO.boost(o.id, 10) }, { label: 'Boost +S$20.00', icon: 'circle-dollar-sign', onClick: () => AO.boost(o.id, 20) }];

  /* ------------------------------------------------------------------ seeded area state */
  EM.seed('ops', (s) => {
    const orders = s.orders;
    /* keep sample timelines in the past: no event later than "now" (09:48), times never go backwards */
    orders.filter((o) => o.date === EM.TODAY && o.events && o.events.length).forEach((o) => {
      let max = AD.NOW;
      for (let i = o.events.length - 1; i >= 0; i--) { const m = Math.min(fmt.toMins(o.events[i][0]), max); o.events[i][0] = fmt.hm(m); max = m; }
    });
    /* match the dashboard split of delayed orders: 5 waiting at pickup, 7 in transit */
    const lateT = orders.filter((o) => o.delayed && o.status === 'In transit' && !o.stationaryMins).sort((a, b) => a.createdMins - b.createdMins).slice(-5);
    [14, 17, 22, 26, 32].forEach((n, i) => {
      const o = lateT[i]; if (!o) return;
      o.status = 'At pickup'; o.progress = 0; o.flags = ['Waiting at pickup ' + n + ' min'];
      o.events = o.events.filter((e) => !/Picked up/.test(e[1])).map((e) => (/Arrived at pickup/.test(e[1]) ? [fmt.hm(AD.NOW - n), e[1], 'GPS inside pickup geofence · wait timer started'] : e));
      if (n > 20) o.events.push([fmt.hm(AD.NOW - n + 20), 'Waiting time over the 20 min limit', 'Merchant not answering · waiting fee running']);
    });
    const inT = orders.filter((o) => o.status === 'In transit' && o.riderId && !/^EM-4829(13|50)$/.test(o.id));
    const pickO = (i) => inT[i % Math.max(1, inT.length)] || orders[i];
    const rn = (o) => { const x = s.riders.find((r) => r.id === o.riderId); return x ? x.name : 'Rajesh Kumar'; };
    /* one scheduled order whose rider dropped out: pickup 11:00, backup declined */
    const sched = orders.filter((o) => o.status === 'Scheduled').sort((a, b) => a.pickupAt.localeCompare(b.pickupAt));
    const big = sched.find((o) => !['moto', 'car'].includes(o.vehicle)) || sched[0];
    if (big) {
      big.pickupAt = '11:00'; big.riderId = null; big.flags = (big.flags || []).concat(['Scheduled rider dropped']);
      big.events = (big.events || []).concat([['09:38', 'Scheduled rider dropped the job', 'Rider cited a vehicle issue · 82 min before pickup'], ['09:40', 'Backup offer declined', 'System · wave 1 · 3 riders']]);
    }
    const a = pickO(0), b = pickO(3), c = pickO(6);
    return {
      dispatch: { 'EM-482977': { radius: 8, waves: 3, offered: 14, declined: 0, boost: 0 } },
      dispatchLog: [
        { id: 'dl3', at: '09:31', by: 'Hafiz Rahman', verb: 'offered', orderId: a.id, rider: rn(a), reason: 'DSP-02 · Secured-zone pass needed', result: 'accepted in 22 s' },
        { id: 'dl2', at: '08:56', by: 'Hafiz Rahman', verb: 'force-assigned', orderId: b.id, rider: rn(b), reason: 'DSP-03 · Corporate SLA customer', result: 'rider consent by call' },
        { id: 'dl1', at: '08:20', by: 'Daniel Koh', verb: 'reassigned', orderId: c.id, rider: rn(c), reason: 'DSP-05 · Rider vehicle breakdown', result: 're-matched in 1 m 50 s' },
      ],
      notes: {
        'EM-482913': [{ id: 'n1', by: 'Grace Lim', at: '09:44', date: EM.TODAY, text: 'Siti asked us to keep Jason informed. He is at loading bay B from 09:55.' }],
        'EM-482977': [{ id: 'n2', by: 'Hafiz Rahman', at: '09:46', date: EM.TODAY, text: 'Harbour Hardware confirmed the pickup slip is at Gate 3. Offer to Jurong Port pass holders only.' }],
        'EM-481776': [{ id: 'n3', by: 'Joyce Ong', at: '11:24', date: '2026-11-06', text: 'Claim CLM-10293 opened by Siti. One carton crushed at Raffles Place. POD photos attached to the claim.' }],
      },
      tags: { 'EM-482913': ['Key account', 'Multi-stop'], 'EM-482977': ['Secured zone'], 'EM-481776': ['Key account', 'Claim'] },
      comms: { 'EM-482913': [{ at: '09:29', by: 'Ahmad Faizal', kind: 'call', role: 'Merchant', name: 'Siti Rahman', secs: 38 }, { at: '09:41', by: 'Ahmad Faizal', kind: 'call', role: 'Merchant', name: 'Siti Rahman', secs: 51 }] },
      settings: { favFirst: 30, wave: 5, window: 45, radius: '3 km → 6 km → 10 km', needsOps: 5, expires: 30 },
      savedViews: [],
      seq: { adj: 381, cn: 13, order: 482990, alert: 7 },
    };
  });

  /* ------------------------------------------------------------------ demo controls */
  EM.demoAction({
    label: 'New order escalates to needs ops', sub: 'Covered 14ft at Tuas, unmatched 6 min', icon: 'circle-alert',
    run: () => {
      const s = EM.state(); const n = s.ops.seq.order + 1; const id = 'EM-' + n;
      const m = AD.merchant('M-1056'); const r = EM.rng(n);
      const o = {
        id, date: EM.TODAY, created: fmt.hm(EM.nowMins() - 6), createdMins: Math.round(EM.nowMins() - 6), pickupAt: fmt.hm(EM.nowMins() - 6), service: 'Now', merchantId: m.id, merchant: m.name, account: 'Business', bookedBy: m.contact,
        vehicle: 'cov14', pickup: { area: 'Tuas', name: 'BuildRight Tuas yard', address: '12 Tuas Avenue 2, Singapore 639454' },
        stops: [{ area: 'Bukit Merah', name: 'NovaBuild site office', address: EM.geo.address('Bukit Merah', r), recipient: 'Kelvin Ho', phone: '+65 9188 4410' }],
        status: 'Matching', riderId: null, zone: 'West', unmatchedMins: 6, matchSince: EM.nowMins() - 6, flags: ['Unmatched 6 min'], delayed: false, helpers: 1, progress: 0, eta: null,
        events: [[fmt.hm(EM.nowMins() - 6), 'Booked by ' + m.contact], [fmt.hm(EM.nowMins() - 5), 'Offered to 5 riders · 0 accepted'], [fmt.hm(EM.nowMins() - 2), 'Radius widened to 6 km'], [EM.nowHM(), 'Escalated to needs-ops queue']],
      };
      o.km = EM.geo.roadKm(['Tuas', 'Bukit Merah']);
      const q = EM.quote({ vehicle: o.vehicle, km: o.km, drops: 1, cbd: false, helpers: 1 });
      Object.assign(o, { fare: q.fare, fee: q.fee, gst: q.gst, total: q.total, payment: 'Business credit' });
      EM.set((st) => { st.ops.seq.order = n; st.orders.unshift(o); st.kpis.activeNow += 1; st.ops.seq.alert += 1; st.alerts.unshift({ id: 'AL-' + st.ops.seq.alert, tone: 'danger', icon: 'circle-alert', title: id + ' unmatched for 6 min', sub: 'Covered truck 14ft · pickup Tuas · BuildRight Materials', href: '/orders/' + id, time: EM.nowHM(), kind: 'unmatched' }); });
      AO.audit('System', 'Escalated to needs-ops queue', id, 'Unmatched > 5 min');
      EM.push({ title: id + ' needs a rider', body: 'Covered 14ft at Tuas, unmatched 6 min. Open the dispatch queue.', href: '/dispatch', iconName: 'circle-alert' });
    },
  });
  EM.demoAction({
    label: 'Rider on EM-482950 starts moving again', sub: 'Clears the stationary alert', icon: 'navigation',
    run: () => {
      const o = AO.order('EM-482950'); if (!o || !o.stationaryMins) { EM.toast('EM-482950 is already moving', { tone: 'info' }); return; }
      const name = AD.riderName(o.riderId);
      EM.set((s) => {
        const x = s.orders.find((y) => y.id === 'EM-482950');
        x.progress = AO.baseProgress(x); x.progressAt = EM.nowMins(); x.stationaryMins = 0;
        x.flags = (x.flags || []).filter((f) => !/stationary/i.test(f)).concat(['ETA past SLA by 11 min']);
        ev(x, 'Rider moving again · 42 km/h on the AYE', name + ' · stopped 11 min for a tyre check');
        s.alerts = s.alerts.filter((a) => a.href !== '/orders/EM-482950');
      });
      AO.audit('System', 'Auto-resolved alert', 'EM-482950', 'Rider moving again after 11 min');
      EM.toast('EM-482950 is moving again', { sub: name + ' · stationary alert cleared' });
    },
  });
  EM.demoAction({
    label: 'Ahmad delivers stop 1 (EM-482913)', sub: 'Signed by Jason Lim at Raffles Place', icon: 'package-check',
    run: () => {
      const o = AO.order('EM-482913'); if (!o || o.status !== 'In transit' || AO.stopsDone(o) > 0) { EM.toast('Stop 1 is already done', { tone: 'info' }); return; }
      EM.set((s) => { const x = s.orders.find((y) => y.id === 'EM-482913'); x.stops[0].status = 'Delivered'; x.stops[0].doneAt = EM.nowHM(); x.stops[1].status = 'En route'; x.progress = AO.stopFracs(x)[0]; x.progressAt = EM.nowMins(); ev(x, 'Stop 1 delivered, signed by Jason Lim', 'Raffles Place outlet · signature captured'); });
      EM.toast('Stop 1 delivered on EM-482913', { sub: 'Signed by Jason Lim' });
    },
  });
  EM.demoAction({
    label: 'Complete EM-482913', sub: 'Stop 2 OTP 4827 verified, order completed', icon: 'circle-check',
    run: () => {
      const o = AO.order('EM-482913'); if (!o || o.status === 'Delivered') { EM.toast('EM-482913 is already completed', { tone: 'info' }); return; }
      EM.set((s) => {
        const x = s.orders.find((y) => y.id === 'EM-482913');
        if (x.stops[0].status !== 'Delivered') { x.stops[0].status = 'Delivered'; x.stops[0].doneAt = EM.nowHM(); ev(x, 'Stop 1 delivered, signed by Jason Lim', 'Raffles Place outlet · signature captured'); }
        x.stops[1].status = 'Delivered'; x.stops[1].doneAt = EM.nowHM(); x.status = 'Delivered'; x.progress = 1;
        ev(x, 'Stop 2 delivered, OTP 4827 verified', 'Tanjong Pagar outlet · handed to Mei Ling Ong');
        ev(x, 'Completed', 'System · final total ' + fmt.money(x.total) + ' posted to November statement');
        s.kpis.activeNow = Math.max(0, s.kpis.activeNow - 1);
        const rd = s.riders.find((r) => r.id === 'R-20418'); if (rd) { rd.status = 'Online'; rd.job = null; s.kpis.ridersOnJob -= 1; s.kpis.ridersIdle += 1; }
      });
      EM.toast('EM-482913 completed', { sub: 'Final total ' + fmt.money(o.total) });
    },
  });
})();
