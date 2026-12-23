/* Merchant booking + tracking helpers (window.MB) — shared by A01–A04, B01–B06 and C01–C05.
   Seeds `s.mb` (workspace, chat read counts, sign-up state), wraps the MX lifecycle so rider
   chats get system events, and adds presenter demo controls for the mobile app. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const MX = window.MX;
  const fmt = EM.fmt;
  const MB = (window.MB = window.MB || {});

  EM.seed('mb', { workspace: 'business', chatRead: { 'EM-482913': 2 }, auth: null, favs: ['R-20418', 'R-21415'] });
  /* the golden chat continues before the story clock (09:20): Siti confirms the loading bay (matches C02 design) */
  EM.seed('chats', (s) => {
    const c = EM.clone(s.chats || {});
    const g = c['EM-482913'] = c['EM-482913'] || [];
    if (!g.some((m) => m.from === 'me')) g.push(
      { from: 'me', text: 'Thanks! Please use loading bay B. The 24 cartons are at the dock.', time: '09:16' },
      { from: 'rider', text: 'Noted, loading bay B. Is there a ramp at the bay?', time: '09:17' },
      { from: 'me', text: 'Yes, ramp access, no stairs.', time: '09:18' });
    return c;
  });

  /* scoped styles for this area (base.css is shared; these only use mb- prefixed classes) */
  (function addCss() {
    if (document.getElementById('mb-css')) return;
    const el = document.createElement('style');
    el.id = 'mb-css';
    el.textContent = [
      '.mb-ico{display:inline-flex;align-items:center;justify-content:center;flex:none;background:var(--paper-alt);color:var(--ink-soft)}',
      '.mb-ico.red{background:var(--red-tint);color:var(--red)}.mb-ico.ok{background:var(--ok-bg);color:var(--ok)}.mb-ico.info{background:var(--info-bg);color:var(--info)}',
      '.mb-ico.warn{background:var(--warn-bg);color:var(--warn)}.mb-ico.white{background:#fff;color:var(--ink)}.mb-ico.ink{background:var(--ink);color:#fff}',
      '.mb-plate{display:inline-flex;align-items:center;height:28px;padding:0 10px;border:1.5px solid var(--ink);border-radius:6px;background:#fff;font-family:var(--sora);font-size:13px;font-weight:700;letter-spacing:.06em;white-space:nowrap;flex:none}',
      '.mb-bare{border:0;background:none;padding:0;margin:0;text-align:left;color:inherit;font:inherit;cursor:pointer;display:flex;flex-direction:column;min-width:0}',
      '.mb-opt{display:flex;align-items:center;gap:12px;width:100%;min-height:72px;padding:8px 14px 8px 8px;background:#fff;border:1px solid var(--line);border-radius:14px;text-align:left;cursor:pointer;color:inherit;font:inherit;transition:border-color .15s,background .15s}',
      '.mb-opt:hover{border-color:#C9C9C9}.mb-opt.on{background:var(--red-tint);border:1.5px solid var(--red)}.mb-opt.off{background:var(--paper-alt);color:var(--ink-soft);cursor:not-allowed}.mb-opt.off img{opacity:.45}',
      '.mb-radio{width:20px;height:20px;border-radius:999px;border:2px solid #BDBDBD;flex:none;background:#fff;position:relative}',
      '.mb-opt.on .mb-radio,.mb-radio.on{border-color:var(--red)}.mb-opt.on .mb-radio::after,.mb-radio.on::after{content:"";position:absolute;inset:3px;border-radius:999px;background:var(--red)}',
      '.mb-check{width:20px;height:20px;border-radius:5px;border:2px solid #BDBDBD;flex:none;background:#fff;display:flex;align-items:center;justify-content:center;color:#fff}',
      '.mb-check.on{background:var(--red);border-color:var(--red)}',
      '.mb-gtabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-bottom:1px solid var(--line);padding:0 12px}',
      '.mb-gtabs>button{height:48px;border:0;border-bottom:3px solid transparent;background:none;font-size:14px;font-weight:500;color:var(--ink-soft);cursor:pointer}',
      '.mb-gtabs>button.on{border-bottom-color:var(--red);font-weight:600;color:var(--ink)}',
      '.mb-seg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;padding:4px;background:#fff;border:1px solid var(--line);border-radius:10px}',
      '.mb-seg.alt{background:var(--paper-alt)}',
      '.mb-seg>button{display:flex;align-items:center;justify-content:center;gap:6px;height:40px;border:0;border-radius:8px;background:transparent;color:var(--ink-soft);font-size:15px;font-weight:600;cursor:pointer}',
      '.mb-seg>button.on{background:var(--red);color:#fff}',
      '.mb-box{display:flex;align-items:center;gap:6px;height:52px;border:1.5px solid var(--line);border-radius:10px;padding:0 14px;background:#fff;transition:border-color .15s,box-shadow .15s}',
      '.mb-box:focus-within{border-color:var(--red);box-shadow:0 0 0 3px var(--red-tint)}.mb-box.invalid{border-color:var(--red-deep)}',
      '.mb-box>input{flex:1;min-width:0;border:0;outline:none;font-size:15px;background:transparent;height:100%;padding:0}',
      '.mb-box>span{font-size:14px;color:var(--ink-soft);flex:none}',
      '.mb-sheet{position:relative;background:#fff;border-radius:18px 18px 0 0;box-shadow:0 -8px 24px rgba(0,0,0,.08)}',
      '.mb-grab{display:block;width:36px;height:4px;border-radius:999px;background:var(--line);margin:0 auto}',
      '.mb-mapbtn{position:absolute;width:44px;height:44px;border-radius:999px;background:#fff;color:var(--ink);display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,.25);border:0;cursor:pointer;z-index:3}',
      '.mb-chipmap{position:absolute;display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:999px;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.15);font-size:12px;font-weight:600;white-space:nowrap;z-index:3}',
      '.mb-wave{position:absolute;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:999px;background:rgba(235,33,39,.28);animation:mb-wave 2.4s ease-out infinite;pointer-events:none}',
      '@keyframes mb-wave{0%{transform:scale(.3);opacity:.9}100%{transform:scale(2.6);opacity:0}}',
      '.mb-bub{margin:0;padding:10px 12px;font-size:14px;line-height:20px;max-width:280px;overflow-wrap:anywhere}',
      '.mb-bub.them{background:#fff;border:1px solid var(--line);border-radius:16px 16px 16px 4px}',
      '.mb-bub.me{background:var(--ink);color:#fff;border-radius:16px 16px 4px 16px}',
      '.mb-sys{align-self:center;display:inline-flex;align-items:center;gap:6px;min-height:26px;padding:4px 12px;border:1px solid var(--line);border-radius:14px;background:#fff;font-size:12px;line-height:16px;font-weight:500;color:var(--ink-soft);text-align:center;max-width:100%}',
      '.mb-dots{display:inline-flex;gap:4px;padding:12px 14px;background:#fff;border:1px solid var(--line);border-radius:16px 16px 16px 4px}',
      '.mb-dots>i{width:6px;height:6px;border-radius:999px;background:#9E9E9E;animation:em-pulse 1.2s infinite}.mb-dots>i:nth-child(2){animation-delay:.2s}.mb-dots>i:nth-child(3){animation-delay:.4s}',
      '.mb-tile{height:80px;border-radius:10px;background:#F2F2F2;color:var(--ink-soft);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:6px 8px;text-align:center;border:0;font:inherit;cursor:pointer;width:100%;position:relative;overflow:hidden}',
      '.mb-tile.line{background:#fff;border:1px solid var(--line)}',
      '.mb-cap{position:absolute;left:6px;bottom:6px;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.92);font-size:12px;line-height:16px;font-weight:600;color:var(--ink);white-space:nowrap;max-width:calc(100% - 12px);overflow:hidden;text-overflow:ellipsis}',
      '.mb-step{display:inline-flex;align-items:center;border:1.5px solid var(--line);border-radius:10px;overflow:hidden;flex:none}',
      '.mb-step>button{width:36px;height:34px;border:0;background:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;color:var(--ink)}',
      '.mb-step>button:disabled{color:#C9C9C9;cursor:not-allowed}.mb-step>b{min-width:28px;text-align:center;font-size:14px}',
      '.summary .srow.promo>span{color:var(--ok)!important;font-weight:600}',
      '.mb-share{display:flex;align-items:center;justify-content:center;gap:6px;height:44px;border:1.5px solid var(--line);border-radius:10px;background:#fff;color:var(--ink);font-size:13px;font-weight:600;cursor:pointer}',
      '.mb-share:hover{border-color:var(--ink)}',
    ].join('\n');
    document.head.appendChild(el);
  })();

  /* ---------------------------------------------------------------- small helpers */
  MB.GOLDEN = 'EM-482913';
  MB.first = (name) => { const p = String(name || '').split(' '); return p.length >= 3 ? p.slice(0, 2).join(' ') : p[0]; };
  MB.digits = (p) => String(p || '').replace(/\D/g, '').replace(/^65(?=\d{8}$)/, '');
  MB.mobileOk = (p) => /^[89]\d{7}$/.test(MB.digits(p));
  MB.contactOk = (p) => /^[3689]\d{7}$/.test(MB.digits(p));
  MB.phoneFmt = (p) => { const d = MB.digits(p); return d.length === 8 ? '+65 ' + d.slice(0, 4) + ' ' + d.slice(4) : String(p || '').trim(); };
  MB.typeDigits = (v) => { const d = MB.digits(v).slice(0, 8); return d.length > 4 ? d.slice(0, 4) + ' ' + d.slice(4) : d; };
  MB.unit = (addr) => { const m = String(addr || '').match(/#[A-Z0-9]+-[A-Z0-9]+/i); return m ? m[0] : null; };
  MB.short = (addr) => String(addr || '').replace(/, Singapore \d{6}$/, '');
  MB.unitOf = (desc, qty) => {
    const t = String(desc || '').toLowerCase();
    const u = [['carton', 'cartons'], ['crate', 'crates'], ['box', 'boxes'], ['sack', 'sacks'], ['tray', 'trays'], ['pallet', 'pallets'], ['warmer', 'warmers'], ['dispenser', 'dispensers']].find(([k]) => t.includes(k)) || ['item', 'items'];
    return Number(qty) === 1 ? u[0] : u[1];
  };
  MB.vehLabel = (id) => { const v = EM.vehicle(id); return v.group === 'light' ? v.name : v.short + ' · ' + v.name.split(' · ')[1]; };
  MB.vehShort = (id) => { const v = EM.vehicle(id); return v.group === 'light' ? v.name : v.groupName + ' ' + v.name.split(' · ')[0]; };
  MB.trackLink = (id) => 'track.easymove.com/' + id;
  MB.copy = (text, msg) => {
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(() => {}); } catch (e) { /* clipboard unavailable */ }
    EM.toast(msg || 'Copied', { sub: text });
  };
  MB.greeting = () => { const m = EM.nowMins() % 1440; return m < 12 * 60 ? 'Good morning' : m < 18 * 60 ? 'Good afternoon' : 'Good evening'; };
  MB.helperOk = (vid) => !['moto', 'car'].includes(vid);
  MB.addonOk = (a, vid) => { const v = EM.vehicle(vid); if (a.notFor && a.notFor.includes(vid)) return false; if (a.only && !a.only.includes(v.group)) return false; return true; };
  /* quote as if the draft used another vehicle (helpers / tailgate dropped where they don't apply) */
  MB.quoteFor = (d, vid) => MX.quote(Object.assign({}, d, { vehicle: vid, helpers: MB.helperOk(vid) ? d.helpers || 0 : 0, addons: (d.addons || []).filter((id) => { const a = EM.ADDONS.find((x) => x.id === id); return a && MB.addonOk(a, vid); }) }));
  MB.isCbd = (d) => d.stops.some((s) => EM.geo.isCBD(s.area)) || EM.geo.isCBD(d.pickup.area);
  MB.quoteDesc = (d) => {
    const parts = [fmt.km(MX.km(d))];
    const extra = Math.max(0, d.stops.length - 1);
    if (extra) parts.push(fmt.plural(extra, 'extra stop'));
    if (MB.isCbd(d)) parts.push('CBD surcharge');
    if (d.helpers && MB.helperOk(d.vehicle)) parts.push(fmt.plural(d.helpers, 'helper'));
    const ad = (d.addons || []).length; if (ad) parts.push(fmt.plural(ad, 'add-on'));
    return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0];
  };
  MB.setVehicle = (vid) => {
    const d = MX.draft();
    const lost = [];
    MX.setDraft((dd) => {
      dd.vehicle = vid;
      if (!MB.helperOk(vid) && dd.helpers) { dd.helpers = 0; lost.push('helpers'); }
      const keep = (dd.addons || []).filter((id) => { const a = EM.ADDONS.find((x) => x.id === id); return a && MB.addonOk(a, vid); });
      if (keep.length !== (dd.addons || []).length) lost.push('tailgate lift');
      dd.addons = keep;
    });
    if (lost.length && d) EM.toast('Removed ' + lost.join(' and '), { tone: 'info', sub: 'Not available for ' + EM.vehicle(vid).name.toLowerCase() + 's' });
  };
  /* render-safe draft hook: the draft is created after the first render if it doesn't exist yet */
  MB.useDraft = () => {
    const s = EM.useStore();
    useEffect(() => { if (!EM.state().draft) MX.draft(); }, []);
    return s.draft || MX.newDraft();
  };
  MB.stopFrom = (p) => ({ id: p.id, name: p.name, area: p.area, address: p.address, recipient: p.contact || '', phone: p.phone || '', pod: 'signature', notes: p.notes || '' });
  MB.pickupFrom = (p) => ({ id: p.id, name: p.name, area: p.area, address: p.address, contact: p.contact || '', phone: p.phone || '', notes: p.notes || '' });
  MB.PROMOS = { KOPI10: { code: 'KOPI10', label: 'Promo KOPI10', amount: 10, sub: 'S$10.00 off this delivery' } };
  MB.PROHIBITED = [
    ['flame', 'Flammable or explosive goods', 'Fuel, gas cylinders, fireworks, paint thinner'],
    ['skull', 'Toxic and corrosive chemicals', 'Pesticides, acids, bleach in bulk'],
    ['banknote', 'Cash and valuables over S$5,000', 'Cash, gold, jewellery, bearer bonds'],
    ['pill', 'Controlled drugs and medicines', 'Anything that needs an HSA licence to move'],
    ['shield-ban', 'Weapons and replicas', 'Including parts, ammunition and toy guns that look real'],
    ['paw-print', 'Live animals', 'Pets and livestock'],
  ];

  /* ---------------------------------------------------------------- address book (saved places + search) */
  let BOOK = null;
  const LANDMARKS = [
    ['Marina Bay', 'Marina Bay Financial Centre Tower 1', '8 Marina Boulevard, #05-01, Singapore 018981'],
    ['Changi Airport', 'Changi Airfreight Centre', '115 Airport Cargo Road, #01-12, Singapore 819466'],
    ['Jurong East', 'JTC Summit', '8 Jurong Town Hall Road, #02-05, Singapore 609434'],
    ['Paya Lebar', 'Paya Lebar Quarter', '10 Paya Lebar Road, #B1-20, Singapore 409057'],
    ['Woodlands', 'Woodlands Industrial Park E1', '18 Woodlands Industrial Park E1, #04-02, Singapore 757440'],
    ['Ubi', 'Ubi TechPark', '10 Ubi Crescent, #03-41, Singapore 408564'],
    ['Kallang', 'Kallang Wave Mall', '1 Stadium Place, #01-55, Singapore 397628'],
    ['Novena', 'Novena Square', '238 Thomson Road, #02-30, Singapore 307683'],
    ['Changi Business Park', 'Changi City Point', '5 Changi Business Park Central 1, #01-68, Singapore 486038'],
    ['Bugis', 'Bugis Junction', '200 Victoria Street, #01-80, Singapore 188021'],
  ];
  MB.addressBook = () => {
    if (BOOK) return BOOK;
    const r = EM.rng(2026);
    BOOK = LANDMARKS.map(([area, name, address]) => ({ name, area, address }));
    EM.geo.AREAS.forEach((a) => { for (let i = 0; i < 2; i++) { const address = EM.geo.address(a, r); BOOK.push({ name: address.split(',')[0], area: a, address }); } });
    return BOOK;
  };
  const kindIcon = (k) => (k === 'Pickup' ? 'warehouse' : k === 'Supplier' ? 'factory' : k === 'Outlet' ? 'store' : 'map-pin');

  function PlacePicker({ close, onPick, inRoute = [] }) {
    const s = EM.useStore();
    const [q, setQ] = useState('');
    const ql = q.trim().toLowerCase();
    const match = (p) => !ql || (p.name + ' ' + p.address + ' ' + (p.area || '')).toLowerCase().includes(ql);
    const saved = s.places.filter(match);
    const more = ql.length >= 2 ? MB.addressBook().filter(match).slice(0, 12) : [];
    const pick = (p) => { close(); onPick(p); };
    const row = (p, i, isSaved) => {
      const used = inRoute.includes(p.name);
      return html`<button type="button" key=${(isSaved ? 's' : 'a') + i} class="list-row" disabled=${used} style=${used ? 'opacity:.55;cursor:default' : ''} onClick=${() => pick(p)}>
        <span class=${'ico ' + (isSaved ? 'red' : '')}>${EM.icon(isSaved ? kindIcon(p.kind) : 'map-pin', 20)}</span>
        <span class="grow col gap-2" style="min-width:0"><span class="small strong ellipsis">${p.name}</span><span class="tiny muted ellipsis">${p.address}</span></span>
        ${used ? h(EM.Tag, null, 'In route') : isSaved ? h(EM.Tag, null, p.kind) : null}
      </button>`;
    };
    return html`<div class="modal-bd col gap-12" style="min-height:440px">
      <${EM.Search} value=${q} onInput=${setQ} placeholder="Search address, building or postal code" autoFocus=${true} />
      ${saved.length > 0 && html`<div class="col"><span class="label muted mb-4">Saved places</span><div class="list">${saved.map((p, i) => row(p, i, true))}</div></div>`}
      ${more.length > 0 && html`<div class="col"><span class="label muted mb-4">Addresses</span><div class="list">${more.map((p, i) => row(p, i, false))}</div></div>`}
      ${ql.length >= 2 && !saved.length && !more.length && h(EM.Empty, { icon: 'map-pin-off', title: 'No matching address', sub: 'Try a street name, building or 6-digit postal code.' })}
      ${ql.length < 2 && html`<span class="tiny muted">Type at least 2 letters to search all Singapore addresses.</span>`}
    </div>`;
  }
  MB.pickPlace = (o = {}) => EM.sheet({ title: o.title || 'Choose an address', render: (close) => h(PlacePicker, Object.assign({ close }, o)) });

  /* ---------------------------------------------------------------- headers */
  MB.WizTop = ({ title, step, back, children }) => html`<header class="scr-top" style="flex-direction:column;align-items:stretch;padding:0;gap:0">
    <div class="row gap-4" style="height:56px;padding:0 8px">
      <button type="button" class="back" aria-label="Back" onClick=${() => EM.back(back || '/app/home')}>${EM.icon('chevron-left', 26)}</button>
      <b class="grow sora ellipsis" style="font-size:17px;line-height:24px;font-weight:600;letter-spacing:-0.02em">${title}</b>
      <span class="small strong muted nowrap" style="padding-right:12px">${step} of 4</span>
    </div>
    <div style="padding:0 20px 12px"><${EM.Steps} n=${4} i=${step} /></div>
    ${children}
  </header>`;
  MB.AuthTop = ({ step, of = 3, back }) => html`<header class="scr-top" style="border-bottom:0">
    <button type="button" class="back" aria-label="Back" onClick=${() => EM.back(back || '/app/welcome')}>${EM.icon('chevron-left', 26)}</button>
    <div class="grow" style="padding-right:12px"><${EM.Steps} n=${of} i=${step} /></div>
  </header>`;
  MB.PriceFoot = ({ label, amount, action, hint }) => html`
    ${hint && html`<span class="tiny center-t" style="color:var(--red-deep);margin-bottom:-2px">${hint}</span>`}
    <div class="row gap-16">
      <div class="grow col" style="min-width:0"><span class="tiny muted strong ellipsis">${label}</span><span class="price-lg tnum">${fmt.money(amount)}</span></div>
      ${action}
    </div>`;
  /* a small round icon "tile" (list icon style) */
  MB.Ico = ({ name, tone = '', size = 40, r = 10 }) => html`<span class=${'mb-ico ' + tone} style=${`width:${size}px;height:${size}px;border-radius:${r}px`}>${EM.icon(name, Math.round(size * 0.5))}</span>`;

  /* ---------------------------------------------------------------- order status helpers */
  MB.stopEta = (o, i) => {
    const s = o.stops[i];
    if (s && s.deliveredAt) return s.deliveredAt;
    if (o.golden) return ['10:02', '10:17'][i] || '10:30';
    const base = fmt.toMins(o.pickedAt || o.eta || EM.nowHM());
    const leg = Math.max(8, Math.round((o.km || 10) * 2.2 / Math.max(1, o.stops.length))) + 4;
    return fmt.hm(base + leg * (i + 1) + (o.pickedAt ? 0 : 12));
  };
  MB.stage = (o) => {
    const r = o.rider ? MB.first(o.rider.name) : 'Your rider';
    const x = MX.pendingExtra(o);
    const i = Math.min(o.stopsDone || 0, o.stops.length - 1);
    if (o.stage === 'cancelled') return { pill: 'Cancelled', tone: 'danger', title: 'Order cancelled', sub: o.cancelReason };
    if (o.stage === 'completed') return { pill: 'Delivered', tone: 'ok', title: 'Delivered · ' + (o.deliveredAt || ''), sub: 'All ' + fmt.plural(o.stops.length, 'stop') + ' done' };
    if (o.stage === 'scheduled') return { pill: 'Scheduled', tone: 'neutral', title: 'Scheduled · ' + fmt.dayShort(o.scheduledDate || o.date) + ', ' + (o.scheduledAt || ''), sub: 'We start finding a rider 30 min before pickup' };
    if (o.stage === 'matching') return { pill: 'Matching', tone: 'warn', title: 'Finding your rider', sub: 'Offered to nearby riders' };
    if (x) return { pill: 'Needs your approval', tone: 'warn', title: r + ' has arrived', sub: 'Extra charge waiting for you' };
    if (o.stage === 'accepted') return { pill: 'On the way to pickup', tone: 'info', title: 'Rider on the way · ETA ' + (o.eta || ''), sub: o.pickup.name + ' pickup' };
    if (o.stage === 'at_pickup') return { pill: 'At pickup', tone: 'info', title: r + ' has arrived', sub: 'Loading at ' + o.pickup.name };
    return { pill: 'In transit · stop ' + (i + 1) + ' of ' + o.stops.length, tone: 'info', title: 'Heading to ' + o.stops[i].name + ' · ETA ' + MB.stopEta(o, i), sub: o.stops[i].name };
  };
  MB.minsTo = (hm) => Math.round(fmt.toMins(hm) - (EM.nowMins() % 1440));

  /* ---------------------------------------------------------------- calls, share, edit, cancel */
  function CallSheet({ o, close }) {
    const [t, setT] = useState(0);
    const [mute, setMute] = useState(false);
    const [spk, setSpk] = useState(false);
    EM.useInterval(() => setT((x) => x + 1), 1000);
    const on = t >= 3;
    const end = () => { close(); EM.toast(on ? 'Call ended · ' + fmt.mmss(t - 3) : 'Call cancelled', { tone: 'info', sub: 'Connected through EasyMove' }); };
    const round = (icon, label, active, onClick, danger) => html`<div class="col gap-6" style="align-items:center">
      <button type="button" aria-label=${label} aria-pressed=${active} onClick=${onClick} style=${`width:60px;height:60px;border-radius:999px;border:0;display:flex;align-items:center;justify-content:center;background:${danger ? 'var(--red-deep)' : active ? 'var(--ink)' : 'var(--paper-alt)'};color:${danger || active ? '#fff' : 'var(--ink)'}`}>${EM.icon(icon, 24)}</button>
      <span class="tiny muted">${label}</span></div>`;
    return html`<div class="modal-bd col gap-16" style="align-items:center;text-align:center;padding-top:8px">
      <span class="rel" style="display:flex">${on ? null : html`<span class="ripple" style="inset:0;border-color:var(--ink)"></span>`}<${EM.Avatar} name=${o.rider.name} size=${76} tone="ink" /></span>
      <div class="col gap-4"><b class="title">${o.rider.name}</b>
        <span class="small muted tnum">${on ? 'Connected · ' + fmt.mmss(t - 3) : 'Calling through EasyMove…'}</span></div>
      <div class="row gap-24 center" style="padding:4px 0">
        ${round(mute ? 'mic-off' : 'mic', mute ? 'Unmute' : 'Mute', mute, () => setMute(!mute))}
        ${round('volume-2', 'Speaker', spk, () => setSpk(!spk))}
        ${round('phone-off', 'End call', false, end, true)}
      </div>
      <div class="note neutral" style="text-align:left;width:100%">${EM.icon('shield-check', 18)}<span>Calls are connected through EasyMove. Neither of you sees the other's number.</span></div>
    </div>`;
  }
  MB.call = (o) => { if (!o || !o.rider) { EM.toast('No rider yet', { tone: 'info', sub: 'You can call once a rider accepts.' }); return; } EM.sheet({ title: 'Masked call', static: true, render: (close) => h(CallSheet, { o, close }) }); };

  MB.share = (o, how) => {
    const link = MB.trackLink(o.id);
    const names = o.stops.map((s) => MB.first(s.recipient)).filter(Boolean);
    if (how === 'copy') MB.copy('https://' + link, 'Tracking link copied');
    else EM.toast(how === 'whatsapp' ? 'Opening WhatsApp…' : 'Opening Messages…', { tone: 'info', sub: 'To ' + names.join(' and ') + ': ' + link });
    EM.set(() => { o.shared = (o.shared || 0) + 1; });
  };

  function EditOrder({ o, close }) {
    const [notes, setNotes] = useState(o.notes || '');
    const [stops, setStops] = useState(o.stops.map((s) => ({ recipient: s.recipient || '', phone: s.phone || '', locked: s.status === 'delivered' })));
    const errs = stops.map((s) => (s.locked ? null : !s.recipient.trim() ? 'Enter a name' : !MB.contactOk(s.phone) ? 'Enter an 8-digit Singapore number' : null));
    const ok = errs.every((e) => !e);
    const upd = (i, k, v) => setStops(stops.map((s, j) => (j === i ? Object.assign({}, s, { [k]: v }) : s)));
    const save = () => {
      EM.set((st) => {
        o.notes = notes.trim();
        stops.forEach((s, i) => { if (!s.locked) { o.stops[i].recipient = s.recipient.trim(); o.stops[i].phone = MB.phoneFmt(s.phone); } });
        o.timeline.push([EM.nowHM(), 'Order details updated by ' + st.user.name]);
      });
      close();
      EM.toast('Changes saved', { sub: o.rider ? 'We let ' + MB.first(o.rider.name) + ' know.' : 'The rider sees them when they accept.' });
    };
    return html`<div class="modal-bd col gap-16">
      <${EM.Field} label="Notes to rider"><textarea class="textarea" rows="3" value=${notes} onInput=${(e) => setNotes(e.target.value)}></textarea></${EM.Field}>
      ${o.stops.map((st, i) => html`<div key=${i} class="col gap-8" style="padding:12px;border:1px solid var(--line);border-radius:12px">
        <div class="row between gap-8"><span class="label">Stop ${i + 1} · ${st.name}</span>${stops[i].locked ? h(EM.Pill, { tone: 'ok' }, 'Delivered') : null}</div>
        <div class="g-2" style="gap:8px">
          <${EM.Field} label="Recipient"><input class="input" value=${stops[i].recipient} disabled=${stops[i].locked} onInput=${(e) => upd(i, 'recipient', e.target.value)} /></${EM.Field}>
          <${EM.Field} label="Phone" error=${stops[i].locked ? null : errs[i] && stops[i].recipient.trim() ? errs[i] : null}><input class=${EM.cx('input', errs[i] && 'invalid')} type="tel" value=${stops[i].phone} disabled=${stops[i].locked} onInput=${(e) => upd(i, 'phone', e.target.value)} /></${EM.Field}>
        </div></div>`)}
      <span class="tiny muted">To change addresses or the vehicle, cancel and book again. Route changes are re-quoted.</span>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!ok} onClick=${save}>Save changes</button></div>`;
  }
  MB.editOrder = (o) => {
    if (o.stage === 'completed' || o.stage === 'cancelled') { EM.toast('This order is closed', { tone: 'info' }); return; }
    EM.sheet({ title: 'Edit order', sub: o.id + ' · notes and recipient details', render: (close) => h(EditOrder, { o, close }) });
  };

  MB.cancelInfo = (o) => {
    if (o.stage === 'matching' || o.stage === 'scheduled') return { fee: 0, line: o.stage === 'scheduled' ? 'Free to cancel until 30 min before pickup.' : 'Free to cancel while we look for a rider.' };
    const until = MX.freeCancelUntil(o);
    const fee = MX.cancelFee(o);
    if (o.stage === 'picked_up') return { fee: null, line: 'The goods are on board, so this order can no longer be cancelled.' };
    return { fee, until, line: fee ? 'Cancelling now costs ' + fmt.money(fee) + '. The free window ended at ' + until + '.' : 'Free to cancel until ' + until + ' (9 min after a rider accepts).' };
  };
  MB.cancel = async (o, after) => {
    const info = MB.cancelInfo(o);
    if (info.fee == null) { EM.toast('Already picked up', { tone: 'warn', sub: 'Report an issue if something is wrong.' }); return false; }
    const r = o.rider ? MB.first(o.rider.name) : null;
    const v = await EM.confirm({
      title: 'Cancel ' + o.id + '?', danger: true, cancelLabel: 'Keep order', confirmLabel: info.fee ? 'Cancel and pay ' + fmt.money(info.fee) : 'Cancel order',
      message: info.fee ? 'It has been more than 9 minutes since ' + r + ' accepted, so a ' + fmt.money(info.fee) + ' cancellation fee applies.' : o.stage === 'matching' ? 'No charge. We stop offering the job to riders right away.' : o.stage === 'scheduled' ? 'No charge. The scheduled booking is removed.' : 'No charge. ' + r + ' is told straight away.',
      input: { type: 'select', label: 'Why are you cancelling?', placeholder: 'Choose a reason', options: ['Booked by mistake', 'Pickup time changed', 'Wrong vehicle or address', 'Rider is too far away', 'Goods are not ready', 'Other'] },
    });
    if (v === false) return false;
    MX.cancel(o.id, v);
    EM.toast('Order cancelled', { tone: 'info', sub: info.fee ? 'Cancellation fee ' + fmt.money(info.fee) + ' added to your statement' : 'No fee charged' });
    if (after) after();
    return true;
  };

  /* rebook: copy an order into the draft and open the route step */
  MB.rebook = (o) => {
    const s = EM.state();
    const byName = (n) => s.places.find((p) => p.name === n);
    const d = MX.newDraft();
    const pk = byName(o.pickup.name);
    const golden = o.pickup.name === 'Central Kitchen' && o.stops.length === 2 && o.stops[0].name === 'Raffles Place outlet' && o.stops[1].name === 'Tanjong Pagar outlet';
    Object.assign(d, {
      golden: golden && o.vehicle === 'cov9',
      pickup: pk ? MB.pickupFrom(pk) : Object.assign({ contact: s.user.name, phone: s.user.phone, notes: '' }, o.pickup),
      stops: o.stops.map((st) => ({ id: (byName(st.name) || {}).id, name: st.name, area: st.area, address: st.address, recipient: st.recipient || '', phone: st.phone || '', pod: st.pod || 'signature', notes: st.notes || (byName(st.name) || {}).notes || '' })),
      vehicle: o.vehicle, helpers: o.helpers || 0, addons: (o.addons || []).slice(), when: 'now',
      items: Object.assign({ category: 'Food and beverage', declared: '' }, o.items || {}, { photo: false, photos: [] }),
      notes: o.notes || '', department: o.department || 'Outlets', reference: '', promo: null,
    });
    EM.set((st) => { st.draft = d; });
    EM.go('/app/book/route');
    EM.toast('Details copied from ' + o.id, { tone: 'info', sub: 'Check the stops, then choose a time' });
  };

  /* ---------------------------------------------------------------- sheets: size guide, prohibited items */
  MB.DIMS = { moto: '40 × 40 × 30 cm box', car: '125 × 80 × 60 cm boot', open7: '2.1 × 1.5 m deck', open9: '2.7 × 1.7 m deck', open12: '3.7 × 1.9 m deck', open14: '4.3 × 2.1 m deck', open16: '4.9 × 2.2 m deck', open18: '5.5 × 2.3 m deck', open20: '6.1 × 2.4 m deck', cov7: '2.1 × 1.5 × 1.6 m box', cov9: '2.7 × 1.7 × 1.8 m box', cov12: '3.7 × 1.9 × 2.0 m box', cov14: '4.3 × 2.1 × 2.1 m box', cov16: '4.9 × 2.2 × 2.2 m box', cov18: '5.5 × 2.3 × 2.3 m box', cov23: '7.0 × 2.4 × 2.4 m box', trl20: '20ft container or flatbed', trl40: '40ft container or flatbed' };
  MB.FITS = { moto: 'Documents, food orders, small parcels', car: 'Up to 20 cartons or a few catering trays', open7: 'About 2 pallets, construction materials', open9: 'About 4 pallets, flour or rice sacks', open12: 'About 6 pallets, small office moves', open14: 'About 8 pallets, shop fit-outs', open16: 'Machinery, long steel and timber', open18: 'Bulk building materials', open20: 'Full site deliveries', cov7: 'About 40 cartons, retail restock', cov9: 'About 80 cartons, outlet runs', cov12: 'About 6 pallets, event equipment', cov14: 'About 8 pallets, furniture', cov16: 'A 3-room flat move', cov18: 'A 4-room flat move', cov23: 'Warehouse transfers', trl20: 'One 20ft container, port runs', trl40: 'One 40ft container, full loads' };
  function SizeGuide({ group }) {
    const [g, setG] = useState(group || 'light');
    const G = EM.VEHICLE_GROUPS.find((x) => x.id === g);
    return html`<div class="modal-bd col gap-12">
      <${EM.Tabs} kind="seg" block=${true} value=${g} onChange=${setG} tabs=${EM.VEHICLE_GROUPS.map((x) => ({ id: x.id, label: x.name.split(' ')[0] }))} />
      <span class="small muted">${G.blurb}</span>
      <div class="list">${EM.VEHICLES.filter((v) => v.group === g).map((v) => html`<div class="list-row" key=${v.id}>
        <img src=${EM.vehicleImg(v.id)} alt="" style="width:64px;height:44px;object-fit:contain;flex:none" />
        <span class="grow col gap-2" style="min-width:0"><span class="small strong">${v.name}</span><span class="tiny muted">${v.cap.split(' · ')[0]} · ${MB.DIMS[v.id]}</span><span class="tiny">${MB.FITS[v.id]}</span></span>
        <span class="col" style="align-items:flex-end"><span class="micro muted">From</span><span class="price small">${fmt.money(v.from, { dp: 0 })}</span></span>
      </div>`)}</div>
      <span class="tiny muted">All rates are starting-from figures. The final price is confirmed before dispatch.</span>
    </div>`;
  }
  MB.sizeGuide = (group) => EM.sheet({ title: 'Size guide', sub: 'Which vehicle fits your load', render: () => h(SizeGuide, { group }) });
  MB.prohibited = () => EM.sheet({ title: 'Prohibited items', sub: 'Riders can refuse these, and they are not covered', body: html`<div class="list">${MB.PROHIBITED.map(([ic, t, sub]) => html`<div class="list-row" key=${t}><span class="ico red">${EM.icon(ic, 20)}</span><span class="col gap-2"><span class="small strong">${t}</span><span class="tiny muted">${sub}</span></span></div>`)}</div>` });
  MB.legal = (which) => EM.sheet({ title: which === 'privacy' ? 'Privacy Policy' : 'Terms of Service', body: html`<div class="col gap-10 small muted">
    <p>${which === 'privacy' ? 'We use your mobile number to sign you in and to connect masked calls with riders. Recipients only see the details needed to receive a delivery.' : 'Bookings are quoted all-in before you pay. Waiting time after the first 10 free minutes, and other extras, are only charged after you approve them in the app.'}</p>
    <p>${which === 'privacy' ? 'We never ask for your NRIC. Business documents are only used to verify your company with ACRA records.' : 'Free cancellation applies within 9 minutes of a rider accepting. After that a S$10.00 fee applies.'}</p>
    <p class="tiny">Summary for this demo. The full text is available at easymove.com.</p></div>` });

  /* ---------------------------------------------------------------- chat: system events, replies, unread */
  MB.typing = {};
  MB.orderEvents = (o) => {
    const r = o.rider ? MB.first(o.rider.name) : 'Rider';
    const ev = [];
    if (o.arrivedAt) ev.push({ key: 'arrived', icon: 'map-pin', text: r + ' arrived at pickup', time: o.arrivedAt });
    (o.extras || []).forEach((x, i) => {
      if (x.by === 'Auto') return;
      ev.push({ key: 'x' + i, kind: 'extra', i, time: x.requested });
      if (x.status === 'approved') ev.push({ key: 'x' + i + 'a', icon: 'circle-check', text: 'You approved ' + fmt.money(x.amount, { sign: true }), time: x.approved });
      if (x.status === 'declined') ev.push({ key: 'x' + i + 'd', icon: 'circle-x', text: 'You declined ' + fmt.money(x.amount, { sign: true }) + ' · under review', time: x.declined });
    });
    if (o.pickedAt) ev.push({ key: 'picked', icon: 'package-check', text: 'Picked up at ' + o.pickup.name, time: o.pickedAt });
    o.stops.forEach((s, i) => { if (s.status === 'delivered') ev.push({ key: 'stop' + i, icon: 'circle-check', text: 'Stop ' + (i + 1) + ' delivered · ' + s.name, time: s.deliveredAt }); });
    if (o.stage === 'completed') ev.push({ key: 'done', icon: 'flag', text: 'Order completed · chat closes in 24 hours', time: o.deliveredAt });
    if (o.stage === 'cancelled') ev.push({ key: 'cancel', icon: 'ban', text: 'Order cancelled', time: EM.nowHM() });
    return ev;
  };
  MB.syncChat = (id) => {
    const o = MX.order(id); if (!o || !o.rider) return;
    const s = EM.state();
    const arr = (s.chats && s.chats[id]) || [];
    const add = [];
    if (!arr.length) {
      const t = o.acceptedAt || EM.nowHM();
      add.push({ from: 'system', text: 'Chat is connected through EasyMove. Phone numbers stay private.', time: t });
      add.push({ from: 'rider', text: 'Hi, this is ' + MB.first(o.rider.name) + '. On my way to ' + o.pickup.name + ', about 17 min.', time: t });
    }
    MB.orderEvents(o).forEach((e) => { if (!arr.some((m) => m.key === e.key) && !add.some((m) => m.key === e.key)) add.push(Object.assign({ from: 'event' }, e)); });
    if (!add.length) return;
    EM.set((st) => { st.chats = st.chats || {}; st.chats[id] = (st.chats[id] || []).concat(add); });
  };
  /* keep chats in step with the order lifecycle (wraps the MX actions; the model itself is unchanged) */
  ['advance', 'requestExtra', 'approveExtra', 'declineExtra', 'cancel'].forEach((k) => {
    const f = MX[k];
    if (typeof f !== 'function' || f.__mb) return;
    const w = function () { const r = f.apply(this, arguments); try { MB.syncChat(arguments[0]); } catch (e) { console.error(e); } return r; };
    w.__mb = true;
    MX[k] = w;
  });
  MB.unread = (id) => {
    const s = EM.state();
    const n = ((s.chats && s.chats[id]) || []).filter((m) => m.from === 'rider').length;
    return Math.max(0, n - ((s.mb && s.mb.chatRead && s.mb.chatRead[id]) || 0));
  };
  MB.markRead = (id) => {
    const s = EM.state();
    const n = ((s.chats && s.chats[id]) || []).filter((m) => m.from === 'rider').length;
    if (((s.mb && s.mb.chatRead && s.mb.chatRead[id]) || 0) === n) return;
    EM.set((st) => { st.mb = st.mb || {}; st.mb.chatRead = st.mb.chatRead || {}; st.mb.chatRead[id] = n; });
  };
  const REPLIES = [
    [/late|delay|10 min/i, 'No problem, I will wait. Let me know when the goods are ready.'],
    [/bay|dock|loading/i, 'Noted, loading bay B. I will reverse in there.'],
    [/recipient/i, 'Okay, I will call them through the app 5 min before I reach.'],
    [/care|fragile/i, 'Sure, the cartons are strapped and upright.'],
    [/service lift|lift/i, 'Noted, I will use the service lift.'],
    [/call/i, 'Okay, I will call through the app when I reach.'],
    [/thank/i, 'You are welcome. I will update you after each drop.'],
    [/ramp|stairs|lift/i, 'Thanks, good to know. My helper will bring the trolley.'],
    [/where|eta|how long|reach/i, null],
    [/otp|code/i, 'Okay. I will ask Mei Ling for the code at the door.'],
  ];
  const replyFor = (o, msg) => {
    if (msg.photo) return 'Got the photo, thanks. I will look out for it.';
    const hit = REPLIES.find(([re]) => re.test(msg.text || ''));
    if (hit && hit[1]) return hit[1];
    if (hit) {
      if (o.stage === 'accepted') return 'About ' + Math.max(2, MB.minsTo(o.eta || EM.nowHM())) + ' min more. Traffic is okay.';
      if (o.stage === 'picked_up') return 'Heading to ' + MX.nextStop(o).name + ' now, ETA ' + MB.stopEta(o, o.stopsDone || 0) + '.';
      return 'I am at ' + o.pickup.name + ' now.';
    }
    return 'Okay, noted.';
  };
  const timers = {};
  MB.sendChat = (id, msg) => {
    EM.set((st) => { st.chats = st.chats || {}; (st.chats[id] = st.chats[id] || []).push(Object.assign({ from: 'me', time: EM.nowHM() }, msg)); });
    const o = MX.order(id);
    if (!o || !o.rider || !MX.isActive(o)) return;
    clearTimeout(timers[id + 't']); clearTimeout(timers[id]);
    timers[id + 't'] = setTimeout(() => { MB.typing[id] = true; EM.set(() => {}); }, 700);
    timers[id] = setTimeout(() => {
      MB.typing[id] = false;
      const text = replyFor(MX.order(id) || o, msg);
      MB.riderSays(id, text);
    }, 2300);
  };
  MB.riderSays = (id, text) => {
    const o = MX.order(id); if (!o || !o.rider) return;
    MB.syncChat(id);
    EM.set((st) => { (st.chats[id] = st.chats[id] || []).push({ from: 'rider', text, time: EM.nowHM() }); });
    const r = EM.route();
    if (!(r && r.path === '/app/orders/' + id + '/chat')) EM.push({ title: o.rider.name, body: text, href: '/app/orders/' + id + '/chat', time: 'now' });
  };

  /* ---------------------------------------------------------------- shared rider card */
  MB.RiderCard = ({ o }) => {
    const r = o.rider;
    const v = EM.vehicle(o.vehicle);
    return html`<div class="m-card col gap-12" style="padding:14px 16px">
      <div class="row gap-12">
        <${EM.Avatar} name=${r.name} size=${48} />
        <div class="grow col gap-2" style="min-width:0">
          <div class="row gap-8 wrap"><span class="h3" style="font-size:16px">${r.name}</span><span class="pill ok nodot" style="height:22px;padding:0 8px;gap:4px">${EM.icon('badge-check', 14)}Verified ID</span></div>
          <span class="row gap-4 small muted">${EM.icon('star', 15, { fill: '#F5A400', color: '#F5A400' })}<b class="t-ink">${r.rating}</b> · ${fmt.num(r.trips)} trips</span>
        </div>
      </div>
      <div class="row gap-10" style="padding-top:12px;border-top:1px solid var(--line)">
        ${EM.icon(v.group === 'light' && v.id === 'moto' ? 'bike' : v.id === 'car' ? 'car' : 'truck', 20, { color: '#616161' })}
        <span class="grow small strong" style="font-weight:500;font-size:14px">${MB.vehShort(o.vehicle)}</span>
        <span class="mb-plate">${r.plate}</span>
      </div>
    </div>`;
  };

  /* ---------------------------------------------------------------- presenter demo controls (mobile app) */
  MB.lastId = null;
  const openId = () => {
    const r = EM.route();
    if (r && r.params && r.params.id && MX.order(r.params.id)) return r.params.id;
    if (MB.lastId && MX.order(MB.lastId)) return MB.lastId;
    return MB.GOLDEN;
  };
  EM.demoAction({
    label: 'Book the golden order instantly', sub: 'Places Siti\'s usual run (S$138.35) and opens Finding a rider', icon: 'zap', surface: 'app',
    run: () => { const o = MX.placeOrder(MX.newDraft()); EM.go('/app/book/finding/' + o.id); },
  });
  EM.demoAction({
    label: 'Advance the order on screen', sub: 'Next step for the order you have open (new bookings too)', icon: 'fast-forward', surface: 'app',
    run: () => { const id = openId(); const o = MX.order(id); if (!MX.isActive(o) && o.stage !== 'scheduled') { EM.toast(id + ' is ' + MX.status(o).label.toLowerCase(), { tone: 'info' }); return; } MX.advance(id); },
  });
  EM.demoAction({
    label: 'Rider sends a chat message', sub: 'A message from the rider of the order on screen', icon: 'message-circle', surface: 'app',
    run: () => {
      const id = openId(); const o = MX.order(id);
      if (!o.rider || !MX.isActive(o)) { EM.toast('No rider on ' + id + ' right now', { tone: 'info' }); return; }
      const t = o.stage === 'accepted' ? 'Traffic is smooth on the PIE. Still on track for ' + o.eta + '.' : o.stage === 'at_pickup' ? 'I am at loading bay B now. Can someone open the shutter?' : 'Heading to ' + MX.nextStop(o).name + ' now. I will call when I am 5 min away.';
      MB.riderSays(id, t);
    },
  });
  EM.demoAction({
    label: 'Rider requests a parking fee', sub: 'Extra charge (+S$4.00) for the order on screen, to approve on C03', icon: 'square-parking', surface: 'app',
    run: () => {
      const id = openId(); const o = MX.order(id);
      if (!MX.isActive(o) || !o.rider) { EM.toast('The order needs a rider first', { tone: 'info' }); return; }
      if (MX.pendingExtra(o)) { EM.toast('An extra charge is already waiting', { tone: 'warn' }); return; }
      const st = o.stage === 'picked_up' ? MX.nextStop(o).name : o.pickup.name;
      MX.requestExtra(id, { label: 'Parking at ' + st + ' (S$4.00)', amount: 4, reason: 'Paid carpark at the loading bay. Receipt photo attached.', kind: 'parking' });
    },
  });
  EM.demoAction({
    label: 'Skip to delivered', sub: 'Completes the order on screen (approves any extra charge)', icon: 'flag', surface: 'app',
    run: () => {
      const id = openId(); let o = MX.order(id);
      if (!MX.isActive(o) && o.stage !== 'scheduled') { EM.toast(id + ' is already ' + MX.status(o).label.toLowerCase(), { tone: 'info' }); return; }
      for (let k = 0; k < 14 && o.stage !== 'completed'; k++) { if (MX.pendingExtra(o)) MX.approveExtra(id); else MX.advance(id, { quiet: true }); o = MX.order(id); }
      EM.go('/app/orders/' + id + '/delivered');
    },
  });
})();
