/* merchant area helpers (_web.js) — shared by the business web panel screens (W01–W09).
   window.MWX: formatting, CSV, downloads, validation, address lookup, status cells, drafts, modals.
   Extra seeded state (prefixed "web" to stay clear of the mobile app's keys) + apiKeys / webhooks / webhookLog / apiLog / recurring. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect, useRef } = EM;
  const fmt = EM.fmt;
  const MWX = (window.MWX = window.MWX || {});
  const MX = () => window.MX;

  /* ------------------------------------------------------------------ Singapore postal sectors → map areas */
  const SECTORS = {
    1: 'Marina Bay', 2: 'Raffles Place', 3: 'Raffles Place', 4: 'Raffles Place', 5: 'Chinatown', 6: 'Raffles Place', 7: 'Tanjong Pagar', 8: 'Tanjong Pagar',
    9: 'HarbourFront', 10: 'HarbourFront', 11: 'Pasir Panjang', 12: 'Clementi', 13: 'Clementi', 14: 'Queenstown', 15: 'Bukit Merah', 16: 'Tiong Bahru',
    17: 'Bugis', 18: 'Bugis', 19: 'Bugis', 20: 'Lavender', 21: 'Lavender', 22: 'Orchard', 23: 'Orchard', 24: 'Bukit Timah', 25: 'Bukit Timah', 26: 'Bukit Timah',
    27: 'Bukit Timah', 28: 'Novena', 29: 'Novena', 30: 'Novena', 31: 'Toa Payoh', 32: 'Toa Payoh', 33: 'MacPherson', 34: 'MacPherson', 35: 'MacPherson', 36: 'MacPherson',
    37: 'MacPherson', 38: 'Geylang', 39: 'Kallang', 40: 'Paya Lebar', 41: 'Eunos', 42: 'Marine Parade', 43: 'Marine Parade', 44: 'Marine Parade', 45: 'Marine Parade',
    46: 'Bedok', 47: 'Bedok', 48: 'Changi Business Park', 49: 'Changi Airport', 50: 'Loyang', 51: 'Pasir Ris', 52: 'Tampines', 53: 'Tai Seng', 54: 'Sengkang', 55: 'Serangoon',
    56: 'Ang Mo Kio', 57: 'Bishan', 58: 'Bukit Timah', 59: 'Bukit Timah', 60: 'Jurong East', 61: 'Jurong Port', 62: 'Pioneer', 63: 'Tuas', 64: 'Jurong West', 65: 'Bukit Batok',
    66: 'Bukit Panjang', 67: 'Bukit Panjang', 68: 'Choa Chu Kang', 69: 'Choa Chu Kang', 70: 'Choa Chu Kang', 71: 'Choa Chu Kang', 72: 'Kranji', 73: 'Woodlands', 75: 'Sembawang',
    76: 'Yishun', 77: 'Mandai', 78: 'Seletar', 79: 'Seletar', 80: 'Seletar', 81: 'Loyang', 82: 'Punggol',
  };
  MWX.areaForPostal = (pc) => { const m = String(pc || '').trim(); if (!/^\d{6}$/.test(m)) return null; return SECTORS[Number(m.slice(0, 2))] || null; };
  MWX.postalError = (pc) => {
    const v = String(pc || '').trim();
    if (!v) return 'Enter the postal code';
    if (!/^\d+$/.test(v)) return 'Postal code can only contain digits';
    if (v.length !== 6) return 'Postcode ' + v + ' must have 6 digits';
    if (!MWX.areaForPostal(v)) return v + ' is not a Singapore postal code we deliver to';
    return null;
  };
  MWX.postalOf = (address) => { const m = String(address || '').match(/(\d{6})\s*$/); return m ? m[1] : ''; };
  MWX.unitOf = (address) => { const m = String(address || '').match(/#[\w-]+/); return m ? m[0] : ''; };
  MWX.streetOf = (address) => String(address || '').split(',')[0];
  MWX.shortAddr = (address) => { const pc = MWX.postalOf(address); return MWX.streetOf(address) + (pc ? ', ' + pc : ''); };
  MWX.zone = (area) => (EM.geo.zoneOf ? EM.geo.zoneOf(area) : 'Central');

  /* +65 and 8 digits starting 3, 6, 8 or 9 */
  MWX.phoneError = (p, required = true) => {
    const v = String(p || '').replace(/\s+/g, '');
    if (!v) return required ? 'Phone number is missing' : null;
    const d = v.replace(/^\+65/, '');
    if (!/^\d{8}$/.test(d)) return 'Use +65 and 8 digits, e.g. +65 9123 4567';
    if (!/^[3689]/.test(d)) return 'Singapore numbers start with 3, 6, 8 or 9';
    return null;
  };
  MWX.normPhone = (p) => { const d = String(p || '').replace(/\s+/g, '').replace(/^\+65/, ''); return /^\d{8}$/.test(d) ? '+65 ' + d.slice(0, 4) + ' ' + d.slice(4) : String(p || '').trim(); };
  MWX.emailError = (e) => { const v = String(e || '').trim(); if (!v) return 'Enter an email address'; return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v) ? null : 'Enter a valid email, e.g. name@kopilane.sg'; };
  MWX.urlError = (u) => { const v = String(u || '').trim(); if (!v) return 'Enter the endpoint URL'; if (!/^https:\/\//i.test(v)) return 'Endpoints must use https://'; try { const x = new URL(v); if (!/\./.test(x.hostname)) return 'Enter a full domain, e.g. https://ops.example.sg/hooks'; } catch (e) { return 'This is not a valid URL'; } return null; };
  MWX.ipError = (ip) => {
    const v = String(ip || '').trim(); if (!v) return 'Enter an IPv4 address or CIDR range';
    const m = v.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(\/(\d{1,2}))?$/);
    if (!m) return 'Use an IPv4 address like 203.116.42.18 or a range like 203.116.42.0/28';
    if ([1, 2, 3, 4].some((i) => Number(m[i]) > 255)) return 'Each part must be 0–255';
    if (m[6] && (Number(m[6]) < 8 || Number(m[6]) > 32)) return 'The range must be /8 to /32';
    return null;
  };

  /* ------------------------------------------------------------------ CSV, downloads, clipboard */
  const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  MWX.toCSV = (headers, rows) => [headers.map(esc).join(',')].concat(rows.map((r) => r.map(esc).join(','))).join('\r\n');
  MWX.parseCSV = (text) => {
    const rows = []; let row = [], cur = '', q = false;
    const t = String(text || '').replace(/^﻿/, '');
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((x) => x.trim() !== '')) rows.push(row); row = []; }
      else cur += c;
    }
    row.push(cur); if (row.some((x) => x.trim() !== '')) rows.push(row);
    return rows;
  };
  MWX.download = (filename, content, mime = 'text/csv;charset=utf-8', sub) => {
    try {
      const blob = new Blob([mime.startsWith('text/csv') ? '﻿' + content : content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = filename; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (e) { /* downloads blocked */ }
    EM.toast('Downloaded ' + filename, { icon: 'download', sub: sub || 'Saved to your downloads folder' });
  };
  MWX.fakeDownload = (name, sub) => EM.toast('Downloading ' + name, { tone: 'info', icon: 'download', sub: sub || 'Your file will be ready in a moment' });
  MWX.copy = (text, label, sub) => {
    try { if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {}); } catch (e) { /* ignore */ }
    EM.toast(label || 'Copied to clipboard', { icon: 'copy', sub });
  };
  MWX.orderCSV = (orders) => MWX.toCSV(
    ['Order', 'Booked date', 'Booked time', 'Status', 'Department', 'Reference', 'Booked by', 'Pickup', 'Drop-offs', 'Stops', 'Vehicle', 'Distance (km)', 'Items', 'Quantity', 'Weight (kg)', 'Rider', 'Delivered at', 'On time', 'Delivery fare (S$)', 'Extras (S$)', 'Platform fee (S$)', 'GST (S$)', 'Total (S$)', 'Payment'],
    orders.map((o) => {
      const ex = EM.sum((o.extras || []).filter((x) => x.status === 'approved'), (x) => x.amount);
      return [o.id, o.date, o.time, MX().status(o).label, o.department, o.reference || '', o.bookedBy, o.pickup.name, o.stops.map((s) => s.name).join(' | '), o.stops.length,
        MX().vehicleLabel(o.vehicle), o.km != null ? Number(o.km).toFixed(1) : '', o.items ? o.items.desc : '', o.items ? o.items.qty : '', o.items ? o.items.weight : '',
        o.rider ? o.rider.name : '', o.deliveredAt || '', o.onTime == null ? '' : o.onTime ? 'Yes' : 'No',
        o.stage === 'cancelled' ? '0.00' : (o.quote ? o.quote.fare : 0).toFixed(2), ex.toFixed(2), o.stage === 'cancelled' ? '0.00' : (o.quote ? o.quote.fee : 0).toFixed(2), o.stage === 'cancelled' ? '0.00' : (o.quote ? o.quote.gst : 0).toFixed(2), Number(o.total || 0).toFixed(2), o.payment];
    }));

  /* ------------------------------------------------------------------ order status helpers */
  MWX.etaNext = (o) => {
    const i = o.stopsDone || 0;
    if (o.golden) return i === 0 ? '10:02' : '10:17';
    const base = fmt.toMins(o.pickedAt || o.time) + 18;
    return fmt.hm(base + 14 * i + Math.round((o.km || 8) * 0.8));
  };
  MWX.minsSince = (hm) => Math.max(0, Math.floor(EM.nowMins() - fmt.toMins(hm)));
  MWX.statusLabel = (o) => {
    const st = MX().status(o);
    if (o.stage === 'matching') return { label: 'Finding a rider · ' + Math.max(1, MWX.minsSince(o.time)) + ' min', tone: st.tone };
    return st;
  };
  MWX.statusSub = (o) => {
    const x = MX().pendingExtra(o);
    if (o.stage === 'cancelled') return o.cancelReason || 'Cancelled';
    if (o.stage === 'completed') return 'Delivered ' + (o.deliveredAt || '') + (o.claim ? ' · claim ' + o.claim : '');
    if (o.stage === 'scheduled') return o.scheduledDate && o.scheduledDate !== EM.TODAY ? fmt.dayShort(o.scheduledDate) : 'Today';
    if (o.stage === 'matching') return 'Offered to nearby riders';
    if (x) return (o.rider ? o.rider.name + ' · ' : '') + x.label.split(' (')[0] + ' +' + fmt.money(x.amount);
    if (o.stage === 'accepted') return (o.rider ? o.rider.name + ' · ' : '') + 'Pickup ETA ' + (o.eta || '—');
    if (o.stage === 'at_pickup') return (o.rider ? o.rider.name + ' · ' : '') + 'Loading at ' + o.pickup.name;
    if (o.stage === 'picked_up') return (o.rider ? o.rider.name + ' · ' : '') + 'Stop ' + ((o.stopsDone || 0) + 1) + ' of ' + o.stops.length + ' · ETA ' + MWX.etaNext(o);
    return '';
  };
  MWX.StatusCell = ({ o, sub = true }) => {
    const st = MWX.statusLabel(o);
    return html`<div class="col gap-4" style="align-items:flex-start">
      <${EM.Pill} tone=${st.tone} live=${MX().isActive(o)}>${st.label}</${EM.Pill}>
      ${sub && html`<span class="tiny muted">${MWX.statusSub(o)}</span>`}
    </div>`;
  };
  MWX.routeSub = (o) => o.pickup.name + ' → ' + (o.stops.length > 1 ? o.stops.length + ' stops' : o.stops[0].name);
  MWX.vehicleFull = (id) => { const v = EM.vehicle(id); return v.group === 'light' ? v.name : v.groupName + ' ' + v.name; };

  /* ------------------------------------------------------------------ layout bits */
  MWX.Section = ({ title, sub, right, children, flush, style, id, badge, class: c }) => html`
    <section class=${EM.cx('card', flush ? 'flush' : 'col gap-16', c)} style=${(flush ? 'overflow:hidden;' : '') + (style || '')} aria-labelledby=${id}>
      ${(title || right) && html`<div class=${EM.cx('card-hd', flush && 'pad')}>
        <div class="col gap-2" style="min-width:0">
          <div class="row gap-8 wrap"><h2 class="h2" id=${id}>${title}</h2>${badge}</div>
          ${sub && html`<span class="tiny muted">${sub}</span>`}
        </div>${right}</div>`}
      ${children}
    </section>`;
  MWX.Kico = ({ icon }) => html`<span aria-hidden="true" style="width:32px;height:32px;border-radius:9px;background:var(--paper-alt);color:var(--ink-soft);display:flex;align-items:center;justify-content:center">${EM.icon(icon, 17)}</span>`;
  MWX.Bar = ({ value, max = 100, tone, height = 8 }) => html`<div aria-hidden="true" style=${'height:' + height + 'px;border-radius:999px;background:#F2F2F2;overflow:hidden'}><div style=${`width:${EM.clamp((value / (max || 1)) * 100, 0, 100)}%;height:100%;border-radius:999px;background:${tone === 'danger' ? 'var(--red-deep)' : tone === 'warn' ? '#D08A00' : tone === 'ok' ? 'var(--ok)' : 'var(--ink)'};transition:width .4s`}></div></div>`;
  MWX.Code = ({ code, label, onCopy, maxHeight }) => html`<div style="position:relative;background:#1A1A1A;border-radius:12px;overflow:hidden">
    <button type="button" class="btn btn-xs" style="position:absolute;right:8px;top:8px;background:rgba(255,255,255,.1);color:#fff;border-color:transparent" onClick=${() => (onCopy ? onCopy() : MWX.copy(code, (label || 'Code') + ' copied'))}>${EM.icon('copy', 14)}Copy</button>
    <pre class="mono" style=${'margin:0;padding:16px 18px;padding-right:84px;color:#EDEDED;font-size:12.5px;line-height:20px;overflow:auto;white-space:pre;' + (maxHeight ? 'max-height:' + maxHeight + 'px' : '')}>${code}</pre></div>`;
  MWX.greeting = () => { const m = EM.nowMins(); return m < 12 * 60 ? 'Good morning' : m < 18 * 60 ? 'Good afternoon' : 'Good evening'; };

  /* ------------------------------------------------------------------ booking drafts (web) */
  MWX.placeToStop = (p, extra) => Object.assign({ name: p.name, area: p.area, address: p.address, recipient: p.contact || '', phone: p.phone || '', unit: MWX.unitOf(p.address), pod: 'signature', notes: p.notes || '', placeId: p.id }, extra || {});
  MWX.placeToPickup = (p) => ({ name: p.name, area: p.area, address: p.address, contact: p.contact || '', phone: p.phone || '', unit: MWX.unitOf(p.address), notes: p.notes || '', placeId: p.id });
  const GOLD = ['Tai Seng', 'Raffles Place', 'Tanjong Pagar'];
  MWX.isGoldenRoute = (d) => [d.pickup.area].concat(d.stops.map((s) => s.area)).join('|') === GOLD.join('|');
  MWX.newDraft = () => {
    const d = MX().newDraft();
    d.pickup = Object.assign({ unit: MWX.unitOf(d.pickup.address) }, d.pickup);
    d.stops = d.stops.map((s) => Object.assign({ unit: MWX.unitOf(s.address) }, s));
    d.items = Object.assign({ category: 'Food and beverage' }, d.items);
    d.costCentre = 'CC-OUT-01'; d.prohibitedOk = true;
    return d;
  };
  /* a fresh draft from a past order (rebook) */
  MWX.draftFromOrder = (o) => {
    const d = MWX.newDraft();
    const places = EM.state().places;
    const findP = (name) => places.find((p) => p.name === name);
    const pk = findP(o.pickup.name);
    Object.assign(d, {
      pickup: pk ? MWX.placeToPickup(pk) : Object.assign({ contact: o.pickup.contact || EM.state().user.name, phone: o.pickup.phone || EM.state().user.phone, unit: MWX.unitOf(o.pickup.address) }, o.pickup),
      stops: o.stops.map((s) => ({ name: s.name, area: s.area, address: s.address, recipient: s.recipient || '', phone: s.phone || '', unit: MWX.unitOf(s.address), pod: s.pod || 'signature', notes: s.notes || '' })),
      vehicle: o.vehicle, helpers: o.helpers || 0, addons: (o.addons || []).slice(), when: 'now',
      items: Object.assign({ category: o.department === 'Operations' ? 'Food and beverage' : 'Food and beverage', declared: '', photo: false }, o.items), notes: o.notes || '',
      department: o.department, reference: o.reference || '', costCentre: (EM.state().departments.find((x) => x.id === o.department) || {}).code ? 'CC-' + (EM.state().departments.find((x) => x.id === o.department) || {}).code + '-01' : '',
    });
    d.golden = MWX.isGoldenRoute(d) && d.vehicle === 'cov9';
    return d;
  };

  /* ------------------------------------------------------------------ shared modals */
  function InviteForm({ close, onDone }) {
    const s = EM.useStore();
    const [f, setF] = useState({ name: '', email: '', role: 'Employee', dept: 'Outlets', limit: '300', note: '' });
    const [tried, setTried] = useState(false);
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    const dup = s.team.some((m) => m.email.toLowerCase() === f.email.trim().toLowerCase());
    const err = {
      name: !f.name.trim() ? 'Enter their full name' : null,
      email: MWX.emailError(f.email) || (dup ? 'This person is already in the team' : null),
      limit: f.role === 'Employee' && f.limit !== '' && !(Number(f.limit) > 0) ? 'Enter an amount above S$0, or leave blank for no limit' : null,
    };
    const ok = !err.name && !err.email && !err.limit;
    const ROLES = [['Admin', 'Everything, including team, budgets and API keys'], ['Manager', 'All orders and approvals'], ['Employee', 'Books and sees their own orders'], ['Finance', 'Views and pays invoices only']];
    const submit = () => {
      setTried(true); if (!ok) return;
      const m = { id: EM.uid('U-'), name: f.name.trim(), title: f.role, role: f.role, dept: f.role === 'Finance' ? 'All departments' : f.dept, email: f.email.trim().toLowerCase(), phone: '', status: 'Invited', last: '—', limit: f.role === 'Employee' && f.limit ? Number(f.limit) : null, orders: 0, invited: EM.TODAY };
      EM.set((st) => { st.team.push(m); });
      close(); EM.toast('Invite sent to ' + m.email, { sub: m.role + ' · ' + m.dept + ' · link valid for 7 days' });
      if (onDone) onDone(m);
    };
    const show = (k) => (tried || f[k] !== '') && err[k];
    return html`<div class="modal-bd col gap-16">
      <div class="g-2">
        <${EM.Field} label="Full name" required error=${tried && err.name}><input class="input" value=${f.name} onInput=${set('name')} placeholder="e.g. Rachel Tan" autofocus /></${EM.Field}>
        <${EM.Field} label="Work email" required error=${show('email')} hint="They get a sign-in link by email"><input class="input" type="email" value=${f.email} onInput=${set('email')} placeholder="name@kopilane.sg" /></${EM.Field}>
      </div>
      <div class="col gap-8"><span class="label">Role</span>
        <div class="g-2" style="gap:8px">${ROLES.map(([r, d]) => html`<button type="button" key=${r} class=${EM.cx('option-card', f.role === r && 'on')} style="padding:10px 12px" aria-pressed=${f.role === r} onClick=${() => setF(Object.assign({}, f, { role: r }))}>
          <input type="radio" checked=${f.role === r} tabindex="-1" aria-hidden="true" /><span class="col gap-2"><b class="small">${r}</b><span class="tiny muted">${d}</span></span></button>`)}</div>
      </div>
      <div class="g-2">
        <${EM.Field} label="Department"><select class="select" value=${f.role === 'Finance' ? 'All departments' : f.dept} disabled=${f.role === 'Finance'} onChange=${set('dept')}>
          <option value="All departments">All departments</option>${s.departments.map((d) => html`<option key=${d.id} value=${d.id}>${d.name}</option>`)}</select></${EM.Field}>
        ${f.role === 'Employee' ? html`<${EM.Field} label="Per-order limit" optional error=${err.limit} hint="Orders above this need approval"><div class="prefix-wrap"><span>S$</span><input inputmode="decimal" value=${f.limit} onInput=${set('limit')} placeholder="No limit" /></div></${EM.Field}>`
        : html`<${EM.Field} label="Per-order limit" hint="Admins, Managers and Finance have no limit"><input class="input" value="No limit" disabled /></${EM.Field}>`}
      </div>
      <${EM.Field} label="Message" optional><textarea class="textarea" style="min-height:64px" value=${f.note} onInput=${set('note')} placeholder="Welcome to EasyMove for Kopi Lane"></textarea></${EM.Field}>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${tried && !ok} onClick=${submit}>${EM.icon('send', 16)}Send invite</button></div>`;
  }
  MWX.inviteModal = (onDone) => EM.modal({ title: 'Invite a teammate', sub: 'They join the Kopi Lane workspace with the role you choose.', size: 'lg', render: (close) => h(InviteForm, { close, onDone }) });

  /* masked call + chat with the rider */
  MWX.callRider = (o) => EM.modal({
    title: 'Call ' + o.rider.name, sub: 'Calls are connected through EasyMove', size: 'sm',
    body: html`<div class="col gap-12" style="align-items:center;text-align:center;padding:8px 0">
      <${EM.Avatar} name=${o.rider.name} size=${64} tone="ink" />
      <div class="col gap-2"><b class="h3">${o.rider.name}</b><span class="small muted">${MWX.vehicleFull(o.rider.vehicle || o.vehicle)} · ${o.rider.plate}</span></div>
      <div class="card alt col gap-4" style="width:100%"><span class="tiny muted">Dial this masked number</span><b class="sora" style="font-size:22px">+65 6100 4821</b><span class="tiny muted">PIN ${o.id.slice(-3)}# · valid until the order is completed</span></div>
      <span class="tiny muted">Your number and the rider's number stay private.</span></div>`,
    actions: [{ label: 'Close' }, { label: 'Call from browser', kind: 'primary', icon: 'phone', onClick: (close) => { close(); EM.toast('Calling ' + o.rider.name + '…', { tone: 'info', icon: 'phone-call', sub: 'Connected through EasyMove · number hidden' }); } }],
  });
  function ChatBody({ id, close }) {
    const s = EM.useStore();
    const o = s.orders.find((x) => x.id === id);
    const msgs = (s.chats && s.chats[id]) || [{ from: 'system', text: 'Chat is connected through EasyMove. Phone numbers stay private.', time: o.acceptedAt || o.time }];
    const [t, setT] = useState('');
    const ref = useRef();
    useEffect(() => { if (ref.current) ref.current.scrollTop = ref.current.scrollHeight; }, [msgs.length]);
    const QUICK = ['Use loading bay B, please', 'How long until you arrive?', 'Please call on arrival', 'Thank you!'];
    const send = (text) => {
      const v = (text || t).trim(); if (!v) return;
      EM.set((st) => { st.chats = st.chats || {}; st.chats[id] = (st.chats[id] || msgs.slice()).concat([{ from: 'me', text: v, time: EM.nowHM() }]); });
      setT('');
      setTimeout(() => {
        const reply = /how long|eta|arrive/i.test(v) ? 'About ' + (o.stage === 'accepted' ? '10' : '15') + ' minutes. Traffic is light.' : /bay|loading/i.test(v) ? 'Noted, loading bay B.' : /call/i.test(v) ? 'OK, I will call when I arrive.' : 'Noted, thank you.';
        EM.set((st) => { st.chats[id] = st.chats[id].concat([{ from: 'rider', text: reply, time: EM.nowHM() }]); });
      }, 1400);
    };
    return html`<div class="modal-bd col gap-10" style="padding-top:8px">
      <div ref=${ref} class="col gap-8" style="height:300px;overflow:auto;background:var(--paper-alt);border-radius:12px;padding:12px">
        ${msgs.map((m, i) => m.from === 'system' ? html`<span key=${i} class="tiny muted center-t" style="padding:4px 12px">${m.text}</span>`
          : html`<div key=${i} class="col gap-2" style=${'max-width:78%;' + (m.from === 'me' ? 'align-self:flex-end;align-items:flex-end' : 'align-self:flex-start')}>
            <span class="small" style=${'padding:8px 12px;border-radius:14px;' + (m.from === 'me' ? 'background:var(--ink);color:#fff;border-bottom-right-radius:4px' : 'background:#fff;border:1px solid var(--line);border-bottom-left-radius:4px')}>${m.text}</span>
            <span class="micro muted">${m.from === 'me' ? 'You' : o.rider ? o.rider.name.split(' ')[0] : 'Rider'} · ${m.time}</span></div>`)}
      </div>
      <div class="chips">${QUICK.map((q) => html`<button type="button" key=${q} class="chip sm" onClick=${() => send(q)}>${q}</button>`)}</div>
      <form class="row gap-8" onSubmit=${(e) => { e.preventDefault(); send(); }}>
        <input class="input grow" value=${t} onInput=${(e) => setT(e.target.value)} placeholder="Message ${o.rider ? o.rider.name : 'the rider'}" aria-label="Message" />
        <button type="submit" class="btn btn-primary btn-icon" aria-label="Send" disabled=${!t.trim()}>${EM.icon('send', 18)}</button>
      </form>
    </div>`;
  }
  MWX.chatRider = (o) => EM.modal({ title: 'Chat with ' + o.rider.name, sub: o.id + ' · messages are kept with the order', size: 'sm', render: (close) => h(ChatBody, { id: o.id, close }) });

  /* rebook: go to the web booking form prefilled from an order */
  MWX.rebook = (o) => EM.go('/web/new-order?rebook=' + encodeURIComponent(o.id));

  /* cancel with the model's fee rule */
  MWX.cancelOrder = async (o) => {
    const fee = o.stage === 'matching' || o.stage === 'scheduled' ? 0 : MX().cancelFee(o);
    const until = MX().freeCancelUntil(o);
    const msg = fee ? 'More than 9 minutes have passed since ' + (o.rider ? o.rider.name : 'the rider') + ' accepted, so a ' + fmt.money(fee) + ' cancellation fee applies.'
      : o.stage === 'scheduled' ? 'This scheduled order has not been sent to riders yet. No fee applies.'
        : o.stage === 'matching' ? 'No rider has accepted yet. No fee applies.' : 'Free to cancel until ' + until + ' (9 min after the rider accepted).';
    const reason = await EM.confirm({ title: 'Cancel ' + o.id + '?', message: msg, danger: true, confirmLabel: fee ? 'Cancel and pay ' + fmt.money(fee) : 'Cancel order',
      input: { label: 'Reason', type: 'select', placeholder: 'Choose a reason', options: ['Booked by mistake', 'Booked the wrong vehicle', 'Pickup not ready', 'Recipient not available', 'Rider is taking too long', 'Event moved or cancelled', 'Other'] } });
    if (reason === false) return false;
    MX().cancel(o.id, reason);
    EM.toast(o.id + ' cancelled', { tone: fee ? 'warn' : 'success', sub: fee ? 'Cancellation fee ' + fmt.money(fee) + ' on the November statement' : 'No fee charged' });
    return true;
  };

  /* report an issue → creates a claim */
  function IssueForm({ o, close }) {
    const s = EM.useStore();
    const [f, setF] = useState({ type: '', stop: o.stops.length > 1 ? '' : '0', detail: '', amount: '', file: null });
    const [tried, setTried] = useState(false);
    const TYPES = ['Damaged goods', 'Missing items', 'Late delivery', 'Wrong address or recipient', 'Rider behaviour', 'Billing question', 'Other'];
    const err = {
      type: !f.type ? 'Choose what happened' : null,
      stop: f.stop === '' ? 'Choose the stop' : null,
      detail: f.detail.trim().length < 10 ? 'Describe what happened (at least 10 characters)' : null,
      amount: f.amount !== '' && !(Number(f.amount) > 0) ? 'Enter an amount, e.g. 50' : f.amount !== '' && Number(f.amount) > 5000 ? 'Claims above S$5,000 go through our insurer: call us' : null,
    };
    const ok = !Object.values(err).some(Boolean);
    const submit = () => {
      setTried(true); if (!ok) return;
      const n = Math.max(10293, ...s.claims.map((c) => Number(String(c.id).replace(/\D/g, '')) || 0)) + 1;
      const id = 'CLM-' + n;
      const stop = o.stops[Number(f.stop)] || o.stops[0];
      const c = { id, order: o.id, type: f.type, summary: f.detail.trim().slice(0, 60), detail: f.detail.trim(), amount: f.amount ? Number(f.amount) : 0, status: 'Submitted', opened: EM.TODAY, openedAt: EM.nowHM(), decideBy: EM.addDays(EM.TODAY, 3), stop: stop.name,
        evidence: ['Pickup photo', 'Drop-off photo'].concat(f.file ? ['Your photo: ' + f.file] : []), timeline: [[fmt.dayShort(EM.TODAY) + ', ' + EM.nowHM(), 'Claim submitted by ' + s.user.name], [fmt.dayShort(EM.TODAY) + ', ' + EM.nowHM(), 'Pickup and drop-off photos attached automatically'], ['By ' + fmt.dayShort(EM.addDays(EM.TODAY, 3)), 'Decision']] };
      EM.set((st) => { st.claims.unshift(c); const x = st.orders.find((y) => y.id === o.id); if (x) { x.claim = x.claim || id; x.timeline.push([EM.nowHM(), 'Claim ' + id + ' opened · ' + f.type]); } });
      close(); EM.toast('Claim ' + id + ' submitted', { sub: 'We will reply by ' + fmt.date(EM.addDays(EM.TODAY, 3)) });
    };
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    return html`<div class="modal-bd col gap-14" style="gap:14px">
      <div class="g-2">
        <${EM.Field} label="What happened?" required error=${tried && err.type}><select class="select" value=${f.type} onChange=${set('type')}><option value="">Choose…</option>${TYPES.map((t) => html`<option key=${t} value=${t}>${t}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Stop" required error=${tried && err.stop}><select class="select" value=${f.stop} onChange=${set('stop')}>${o.stops.length > 1 && html`<option value="">Choose…</option>`}${o.stops.map((st, i) => html`<option key=${i} value=${String(i)}>Stop ${i + 1} · ${st.name}</option>`)}</select></${EM.Field}>
      </div>
      <${EM.Field} label="Details" required error=${(tried || f.detail) && err.detail} hint="Include item counts and what you saw on arrival"><textarea class="textarea" value=${f.detail} onInput=${set('detail')} placeholder="e.g. One pastry carton arrived crushed. Contents unsellable."></textarea></${EM.Field}>
      <div class="g-2">
        <${EM.Field} label="Amount to claim" optional error=${err.amount} hint="Declared value on this order: ${o.items && o.items.declared ? fmt.money(o.items.declared, { dp: 0 }) : 'not set'}"><div class="prefix-wrap"><span>S$</span><input inputmode="decimal" value=${f.amount} onInput=${set('amount')} placeholder="0.00" /></div></${EM.Field}>
        <${EM.Field} label="Photo" optional hint="JPG or PNG, up to 10 MB">
          <label class="btn btn-secondary" style="justify-content:flex-start">${EM.icon('paperclip', 16)}<span class="ellipsis">${f.file || 'Attach a photo'}</span>
            <input type="file" accept="image/*" class="sr-only" onChange=${(e) => { const fl = e.target.files && e.target.files[0]; if (fl) setF(Object.assign({}, f, { file: fl.name })); }} /></label>
        </${EM.Field}>
      </div>
      <${EM.Note} tone="info">Pickup and drop-off photos from the rider are attached automatically. Most claims are decided within 3 business days.</${EM.Note}>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${tried && !ok} onClick=${submit}>Submit claim</button></div>`;
  }
  MWX.reportIssue = (o) => EM.modal({ title: 'Report an issue', sub: o.id + ' · ' + MWX.routeSub(o), size: 'lg', render: (close) => h(IssueForm, { o, close }) });

  /* ------------------------------------------------------------------ seeded state for the web panel */
  EM.seed('webTemplates', (s) => {
    const P = (id) => s.places.find((p) => p.id === id);
    const tpl = (id, name, used, last, d) => ({ id, name, used, lastUsed: last, by: 'Siti Rahman', draft: d });
    const base = { when: 'now', scheduledDate: EM.TODAY, scheduledAt: '14:00', addons: [], payment: 'credit', promo: null, prohibitedOk: true, notes: '' };
    return [
      tpl('TPL-1', 'Morning outlet run', 18, '2026-11-09', Object.assign({}, base, { golden: true, pickup: MWX.placeToPickup(P('kitchen')), stops: [MWX.placeToStop(P('raffles'), { pod: 'signature', notes: 'Call Jason on arrival.' }), MWX.placeToStop(P('tanjong'), { pod: 'otp' })], vehicle: 'cov9', helpers: 1, items: { category: 'Food and beverage', desc: 'Pastry cartons', qty: 24, weight: 180, declared: 1200, photo: true }, notes: 'Use loading bay B. Call Jason on arrival.', department: 'Outlets', reference: 'PO-OUT-', costCentre: 'CC-OUT-01' })),
      tpl('TPL-2', 'Orchard and Bugis restock', 9, '2026-11-06', Object.assign({}, base, { golden: false, pickup: MWX.placeToPickup(P('kitchen')), stops: [MWX.placeToStop(P('orchard'), { notes: 'Deliver before 10:00 via service road.' }), MWX.placeToStop(P('bugis'))], vehicle: 'cov7', helpers: 1, items: { category: 'Food and beverage', desc: 'Bread crates', qty: 16, weight: 140, declared: 600, photo: false }, department: 'Outlets', reference: 'PO-OUT-', costCentre: 'CC-OUT-01' })),
      tpl('TPL-3', 'Flour from Jurong Port', 6, '2026-11-05', Object.assign({}, base, { golden: false, pickup: MWX.placeToPickup(P('flour')), stops: [MWX.placeToStop(P('kitchen'), { notes: 'Loading bay B.' })], vehicle: 'open7', helpers: 0, items: { category: 'Food and beverage', desc: 'Flour sacks', qty: 30, weight: 750, declared: 900, photo: false }, notes: 'Port pass needed at Gate 2.', department: 'Operations', reference: 'PO-OPS-', costCentre: 'CC-OPS-01' })),
      tpl('TPL-4', 'Catering drop · Paya Lebar', 4, '2026-11-03', Object.assign({}, base, { golden: false, pickup: MWX.placeToPickup(P('kitchen')), stops: [{ name: 'Paya Lebar office catering', area: 'Paya Lebar', address: '60 Paya Lebar Road, #11-01, Singapore 409051', recipient: 'Grace Chan', phone: '+65 9120 4471', unit: '#11-01', pod: 'photo', notes: '' }], vehicle: 'car', helpers: 0, addons: ['door'], items: { category: 'Food and beverage', desc: 'Catering trays', qty: 8, weight: 35, declared: 400, photo: false }, department: 'Catering', reference: 'EVT-', costCentre: 'CC-CAT-01' })),
    ];
  });
  EM.seed('recurring', [
    { id: 'REC-1', name: 'Morning outlet run', template: 'TPL-1', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], time: '07:00', vehicle: 'cov9', route: 'Central Kitchen → Raffles Place, Tanjong Pagar', dept: 'Outlets', next: '2026-11-11', active: true, est: 138.35 },
    { id: 'REC-2', name: 'Saturday Orchard top-up', template: 'TPL-2', days: ['Sat'], time: '06:30', vehicle: 'cov7', route: 'Central Kitchen → Orchard, Bugis', dept: 'Outlets', next: '2026-11-14', active: true, est: 117.80 },
    { id: 'REC-3', name: 'Flour pickup', template: 'TPL-3', days: ['Mon', 'Thu'], time: '10:30', vehicle: 'open7', route: 'Golden Grain flour depot → Central Kitchen', dept: 'Operations', next: '2026-11-12', active: false, est: 71.30 },
  ]);
  EM.seed('webApprovals', (s) => {
    const P = (id) => s.places.find((p) => p.id === id);
    const mk = (id, dept, by, date, at, requested, draft, items) => {
      const q = window.MX.quote(draft);
      return { id, dept, vehicle: draft.vehicle, when: date, at, amount: q.total, bookedBy: by, route: MWX.routeSub(draft), items, reason: 'Over S$200', status: 'Pending', requested, draft };
    };
    const base = { golden: false, when: 'scheduled', addons: [], payment: 'credit', promo: null, notes: '' };
    return [
      mk('EM-482988', 'Catering', 'Hui Min Tan', '2026-11-11', '07:00', '09:05', Object.assign({}, base, { pickup: MWX.placeToPickup(P('kitchen')), stops: [{ name: 'CBP conference catering', area: 'Changi Business Park', address: '2 Changi Business Park Avenue 1, #05-01, Singapore 486015', recipient: 'Terence Ong', phone: '+65 9334 5612', pod: 'photo', notes: 'Event starts 11:30' }], vehicle: 'cov18', helpers: 0, scheduledDate: '2026-11-11', scheduledAt: '07:00', items: { desc: 'Buffet warmers and trays', qty: 30, weight: 950 }, department: 'Catering', reference: 'EVT-421' }), 'Buffet warmers and trays × 30 · 950 kg'),
      mk('EM-482979', 'Outlets', 'Daniel Wong', '2026-11-12', '06:00', '08:47', Object.assign({}, base, { pickup: MWX.placeToPickup(P('kitchen')), stops: [MWX.placeToStop(P('orchard')), MWX.placeToStop(P('bugis')), MWX.placeToStop(P('raffles'))], vehicle: 'cov14', helpers: 2, scheduledDate: '2026-11-12', scheduledAt: '06:00', items: { desc: 'Bread crates', qty: 40, weight: 520 }, department: 'Outlets', reference: 'PO-OUT-1110' }), 'Bread crates × 40 · 520 kg · 2 helpers'),
    ];
  });
  EM.seed('webRules', { overLimit: { on: true, amount: 200, approver: 'U-2' }, ownDept: { on: true }, bigTruck: { on: false, from: 'cov14' }, afterHours: { on: false } });
  EM.seed('webBudget', { Outlets: { alert: 80, block: false }, Catering: { alert: 70, block: false }, Operations: { alert: 80, block: true } });
  EM.seed('webContacts', [
    { id: 'BC-1', name: 'Priya Nair', email: 'priya.nair@kopilane.sg', role: 'Finance Manager', invoices: true, reminders: true, primary: true },
    { id: 'BC-2', name: 'Accounts payable', email: 'finance@kopilane.sg', role: 'Shared inbox', invoices: true, reminders: false, primary: false },
    { id: 'BC-3', name: 'Marcus Tan', email: 'marcus.tan@kopilane.sg', role: 'Operations Manager', invoices: false, reminders: true, primary: false },
  ]);
  EM.seed('webCreditNotes', [{ id: 'CN-2026-11-0007', month: 'November 2026', issued: '2026-11-05', amount: -8.5, status: 'Applied', note: 'Adjustment on EM-481540 · duplicate CBD surcharge' }]);
  EM.seed('webBilling', { giro: { status: 'Not set up' }, creditRequest: null, autopay: false, payments: [] });
  EM.seed('webSchedules', [{ id: 'RS-1', report: 'SLA and spend summary', freq: 'Weekly', day: 'Monday', time: '08:00', to: ['marcus.tan@kopilane.sg', 'priya.nair@kopilane.sg'], format: 'PDF', active: true }]);
  EM.seed('webFavRiders', ['R-20833']);
  EM.seed('apiKeys', [
    { id: 'key_live_a71c', name: 'Kopi Lane ERP', env: 'live', prefix: 'em_live_', last4: 'a71c', created: '2026-10-15', lastUsed: 'Today 09:12', by: 'Siti Rahman', scopes: ['quotes:write', 'orders:read', 'orders:write'], status: 'Active' },
    { id: 'key_test_3f9a', name: 'Sandbox', env: 'test', prefix: 'em_test_', last4: '3f9a', secret: 'em_test_51Hq8ZkT2vR0xN7c4b6Y9w1Lm3f9a', created: '2026-10-02', lastUsed: 'Yesterday 17:40', by: 'Siti Rahman', scopes: ['quotes:write', 'orders:read', 'orders:write', 'webhooks:manage'], status: 'Active' },
    { id: 'key_live_77d0', name: 'Old POS connector', env: 'live', prefix: 'em_live_', last4: '77d0', created: '2026-06-02', lastUsed: '14 Oct 2026', by: 'Marcus Tan', scopes: ['orders:write'], status: 'Revoked', revoked: '2026-10-15' },
  ]);
  EM.seed('webhooks', [
    { id: 'wh_ops', url: 'https://ops.kopilane.sg/hooks/easymove', events: ['order.created', 'order.status_changed', 'order.completed', 'extra_charge.requested'], status: 'Active', failing: false, secret: 'whsec_9f2c4b7e1a', created: '2026-10-15', desc: 'Ops dashboard' },
    { id: 'wh_erp', url: 'https://erp.kopilane.sg/em-events', events: ['order.completed'], status: 'Active', failing: true, secret: 'whsec_3d8e0a6c55', created: '2026-10-20', desc: 'ERP posting' },
  ]);
  EM.seed('webhookLog', [
    { id: 'evt_1Kx9', time: '09:17:42', event: 'order.created', order: 'EM-482955', hook: 'wh_ops', code: 200, ms: 88, attempt: 1 },
    { id: 'evt_1Kx8', time: '09:17:05', event: 'order.status_changed', order: 'EM-482940', hook: 'wh_ops', code: 200, ms: 92, attempt: 1 },
    { id: 'evt_1Kx7', time: '09:16:31', event: 'order.created', order: 'EM-482940', hook: 'wh_ops', code: 200, ms: 101, attempt: 1 },
    { id: 'evt_1Kx6', time: '09:14:22', event: 'order.status_changed', order: 'EM-482913', hook: 'wh_ops', code: 200, ms: 96, attempt: 1 },
    { id: 'evt_1Kx5', time: '09:13:02', event: 'order.status_changed', order: 'EM-482913', hook: 'wh_ops', code: 200, ms: 84, attempt: 1 },
    { id: 'evt_1Kx4', time: '09:12:07', event: 'order.created', order: 'EM-482913', hook: 'wh_ops', code: 200, ms: 112, attempt: 1 },
    { id: 'evt_1Kx3', time: '08:52:40', event: 'order.completed', order: 'EM-482871', hook: 'wh_erp', code: 500, ms: 3012, attempt: 3 },
    { id: 'evt_1Kx2', time: '08:41:10', event: 'order.completed', order: 'EM-482871', hook: 'wh_erp', code: 500, ms: 3008, attempt: 2 },
    { id: 'evt_1Kx1', time: '08:40:12', event: 'order.completed', order: 'EM-482871', hook: 'wh_erp', code: 500, ms: 3004, attempt: 1 },
    { id: 'evt_1Kx0', time: '08:40:11', event: 'order.completed', order: 'EM-482871', hook: 'wh_ops', code: 200, ms: 79, attempt: 1 },
    { id: 'evt_1Kw9', time: '08:14:03', event: 'order.status_changed', order: 'EM-482871', hook: 'wh_ops', code: 200, ms: 90, attempt: 1 },
    { id: 'evt_1Kw8', time: '07:52:19', event: 'order.created', order: 'EM-482871', hook: 'wh_ops', code: 200, ms: 97, attempt: 1 },
  ]);
  EM.seed('apiLog', [
    { time: '09:17:40', method: 'POST', path: '/v1/orders', code: 201, ms: 204, key: 'live' },
    { time: '09:17:31', method: 'POST', path: '/v1/quotes', code: 200, ms: 171, key: 'live' },
    { time: '09:15:02', method: 'GET', path: '/v1/orders/EM-482913', code: 200, ms: 84, key: 'live' },
    { time: '09:12:07', method: 'POST', path: '/v1/orders', code: 201, ms: 212, key: 'live' },
    { time: '09:11:52', method: 'POST', path: '/v1/quotes', code: 200, ms: 178, key: 'live' },
    { time: '08:55:10', method: 'POST', path: '/v1/orders', code: 422, ms: 64, key: 'live', note: 'Invalid postcode' },
    { time: '08:31:44', method: 'GET', path: '/v1/orders?status=active', code: 200, ms: 118, key: 'live' },
    { time: '07:52:18', method: 'POST', path: '/v1/orders', code: 201, ms: 198, key: 'live' },
  ]);
  EM.seed('webDev', { sandbox: false, ipEnforced: true, ips: [{ ip: '203.116.42.18', label: 'Tai Seng office', added: '2026-10-15' }, { ip: '203.116.42.0/28', label: 'Office network', added: '2026-10-15' }, { ip: '52.77.104.12', label: 'ERP server (AWS ap-southeast-1)', added: '2026-10-20' }], integrations: { shopify: null, woo: null }, requestsToday: 1284 });
})();
