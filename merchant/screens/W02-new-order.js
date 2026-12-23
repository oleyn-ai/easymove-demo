/* W02 · New order — single-page booking form for desk users: route with saved places or typed addresses,
   vehicle, schedule, items, add-ons, billing refs, live quote (sticky) and route preview. ?template=TPL-1 or ?rebook=EM-… prefill. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect, useRef } = EM;
  const fmt = EM.fmt;
  const MAX_STOPS = 5;
  const CATS = ['Food and beverage', 'Retail stock', 'Documents', 'Electronics', 'Furniture', 'Building materials', 'Other'];
  const PODS = [['signature', 'Signature'], ['photo', 'Photo at door'], ['otp', 'Handover code (OTP)']];
  const TIMES = (() => { const a = []; for (let m = 6 * 60; m <= 22 * 60; m += 15) a.push(fmt.hm(m)); return a; })();
  const PROHIBITED = ['Dangerous goods: gas cylinders, fuel, fireworks, explosives', 'Weapons, ammunition and replicas', 'Illegal drugs, controlled substances and contraband', 'Live animals', 'Cash, bullion and negotiable instruments', 'Human remains, organs and medical waste', 'Items needing a licence you do not hold (alcohol above 50 L, tobacco in bulk)'];

  const nextRef = (prefix) => {
    const p = String(prefix || '').replace(/\d+$/, '');
    if (!p) return '';
    const nums = EM.state().orders.map((o) => o.reference || '').filter((r) => r.startsWith(p)).map((r) => Number(r.slice(p.length)) || 0);
    return nums.length ? p + (Math.max(...nums) + 1) : p + '1001';
  };
  const withUnit = (addr, unit) => {
    const a = String(addr || ''); const u = String(unit || '').trim();
    if (!u) return a.replace(/,\s*#[\w-]+/, '');
    if (/#[\w-]+/.test(a)) return a.replace(/#[\w-]+/, u.startsWith('#') ? u : '#' + u);
    const parts = a.split(','); parts.splice(1, 0, ' ' + (u.startsWith('#') ? u : '#' + u)); return parts.join(',');
  };
  function blankDraft() {
    const MWX = window.MWX; const s = EM.state();
    const d = MWX.newDraft();
    return Object.assign(d, {
      golden: false, pickup: MWX.placeToPickup(s.places.find((p) => p.id === 'kitchen')),
      stops: [{ name: '', area: '', address: '', recipient: '', phone: '', unit: '', pod: 'signature', notes: '' }],
      vehicle: 'car', helpers: 0, addons: [], items: { category: 'Food and beverage', desc: '', qty: 1, weight: '', declared: '', photo: false }, notes: '',
      reference: nextRef('PO-OUT-'),
    });
  }
  function initDraft(query) {
    const MWX = window.MWX; const s = EM.state();
    if (query.template) {
      const t = (s.webTemplates || []).find((x) => x.id === query.template);
      if (t) { const d = Object.assign(MWX.newDraft(), EM.clone(t.draft)); d.reference = nextRef(d.reference); d.golden = MWX.isGoldenRoute(d); return { d, from: 'template "' + t.name + '"' }; }
    }
    if (query.rebook) {
      const o = s.orders.find((x) => x.id === query.rebook);
      if (o) { const d = MWX.draftFromOrder(o); d.reference = nextRef(d.reference); return { d, from: o.id }; }
    }
    if (query.blank) return { d: blankDraft(), from: null };
    return { d: MWX.newDraft(), from: null };
  }

  /* ---------- place picker (saved places or a typed address) ---------- */
  function PlacePicker({ close, onPick, mode }) {
    const s = EM.useStore();
    const MWX = window.MWX;
    const [tab, setTab] = useState('saved');
    const [q, setQ] = useState('');
    const [f, setF] = useState({ name: '', street: '', unit: '', postal: '', contact: '', phone: '', save: true });
    const [tried, setTried] = useState(false);
    const list = s.places.filter((p) => !q || (p.name + ' ' + p.address + ' ' + p.contact).toLowerCase().includes(q.toLowerCase()));
    const area = MWX.areaForPostal(f.postal);
    const err = { name: !f.name.trim() ? 'Enter a name for this place' : null, street: f.street.trim().length < 4 ? 'Enter the street address' : null, postal: MWX.postalError(f.postal), contact: !f.contact.trim() ? 'Enter a contact name' : null, phone: MWX.phoneError(f.phone) };
    const ok = !Object.values(err).some(Boolean);
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
    const use = () => {
      setTried(true); if (!ok) return;
      const u = f.unit.trim() ? (f.unit.trim().startsWith('#') ? f.unit.trim() : '#' + f.unit.trim()) : '';
      const p = { id: EM.uid('pl-'), name: f.name.trim(), area, address: f.street.trim() + (u ? ', ' + u : '') + ', Singapore ' + f.postal.trim(), contact: f.contact.trim(), phone: MWX.normPhone(f.phone), kind: 'Customer', notes: '' };
      if (f.save) { EM.set((st) => { st.places.push(p); }); EM.toast('Saved to places', { sub: p.name + ' · shared with everyone at ' + s.company.short }); }
      close(); onPick(p);
    };
    return html`<div class="modal-bd col gap-16">
      <${EM.Tabs} kind="seg" value=${tab} onChange=${setTab} tabs=${[{ id: 'saved', label: 'Saved places', icon: 'bookmark' }, { id: 'new', label: 'New address', icon: 'map-pin-plus' }]} />
      ${tab === 'saved' ? html`
        <${EM.Search} value=${q} onInput=${setQ} placeholder="Search saved places" autoFocus=${true} />
        <div class="col" style="max-height:340px;overflow:auto">
          ${list.length === 0 && h(EM.Empty, { icon: 'map-pin-off', title: 'No saved place matches', sub: 'Add it as a new address instead.', action: html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => { setTab('new'); setF(Object.assign({}, f, { name: q })); }}>Add a new address</button>` })}
          ${list.map((p) => html`<button type="button" key=${p.id} class="list-row" style="padding:10px 4px" onClick=${() => { close(); onPick(p); }}>
            <span class=${'ico ' + (p.kind === 'Pickup' ? 'ink' : p.kind === 'Supplier' ? 'info' : '')}>${EM.icon(p.kind === 'Supplier' ? 'factory' : p.kind === 'Pickup' ? 'chef-hat' : p.kind === 'Outlet' ? 'store' : 'map-pin', 18)}</span>
            <span class="col gap-2 grow" style="min-width:0"><span class="small strong">${p.name}</span><span class="tiny muted ellipsis">${p.address}</span><span class="tiny muted">${p.contact}${p.phone ? ' · ' + p.phone : ''}</span></span>
            <span class="tag">${p.kind}</span></button>`)}
        </div>`
      : html`
        <div class="g-2">
          <${EM.Field} label="Place or building name" required error=${tried && err.name}><input class="input" value=${f.name} onInput=${set('name')} placeholder="e.g. Novena medical centre pantry" /></${EM.Field}>
          <${EM.Field} label="Postal code" required error=${(tried || f.postal.length >= 6) && err.postal} hint=${area ? 'Found: ' + area + ' · ' + MWX.zone(area) : '6 digits'}><input class="input" inputmode="numeric" maxlength="6" value=${f.postal} onInput=${set('postal')} placeholder="307506" /></${EM.Field}>
        </div>
        <div class="row-t gap-12 wrap">
          <${EM.Field} label="Street address" required error=${tried && err.street} style="flex:3 1 240px"><input class="input" value=${f.street} onInput=${set('street')} placeholder="10 Sinaran Drive" /></${EM.Field}>
          <${EM.Field} label="Unit" optional style="flex:1 1 100px"><input class="input" value=${f.unit} onInput=${set('unit')} placeholder="#03-01" /></${EM.Field}>
        </div>
        <div class="g-2">
          <${EM.Field} label=${mode === 'pickup' ? 'Contact at pickup' : 'Recipient'} required error=${tried && err.contact}><input class="input" value=${f.contact} onInput=${set('contact')} placeholder="Full name" /></${EM.Field}>
          <${EM.Field} label="Phone" required error=${(tried || f.phone.length > 9) && err.phone}><input class="input" type="tel" value=${f.phone} onInput=${set('phone')} onBlur=${() => setF(Object.assign({}, f, { phone: MWX.normPhone(f.phone) }))} placeholder="+65 9123 4567" /></${EM.Field}>
        </div>
        <label class="check-row small"><input type="checkbox" checked=${f.save} onChange=${set('save')} />Save to Kopi Lane's saved places</label>`}
    </div>
    ${tab === 'new' && html`<div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${tried && !ok} onClick=${use}>Use this address</button></div>`}`;
  }
  const pickPlace = (title, mode, onPick) => EM.modal({ title, sub: 'Saved places are shared with everyone at Kopi Lane', size: 'lg', render: (close) => h(PlacePicker, { close, onPick, mode }) });

  /* ---------- the form ---------- */
  function Form({ query }) {
    const s = EM.useStore();
    const MX = window.MX, MWX = window.MWX;
    const init = EM.useMemo(() => initDraft(query), []);
    const [d, setD] = useState(init.d);
    const [from, setFrom] = useState(init.from);
    const [tried, setTried] = useState(false);
    const [touched, setTouched] = useState({});
    const [group, setGroup] = useState(EM.vehicle(init.d.vehicle).group);
    const [photo, setPhoto] = useState(null);
    const [repeat, setRepeat] = useState('none');
    const [lockN, setLockN] = useState(0);
    const [busy, setBusy] = useState(false);
    const [dragI, setDragI] = useState(null);
    const routeRef = useRef();
    const routeW = EM.useSize(routeRef).w;
    const wide = !routeW || routeW >= 640;
    const up = (fn) => setD((prev) => { const n = EM.clone(prev); fn(n); n.golden = MWX.isGoldenRoute(n); return n; });
    const touch = (k) => () => setTouched((t) => (t[k] ? t : Object.assign({}, t, { [k]: true })));

    const v = EM.vehicle(d.vehicle);
    const helperOk = !['moto', 'car'].includes(d.vehicle);
    const addonOk = (a) => (!a.notFor || !a.notFor.includes(d.vehicle)) && (!a.only || a.only.includes(v.group));
    const routeOk = d.pickup.area && d.stops.every((st) => st.area);
    const q = routeOk ? MX.quote(d) : null;
    const km = routeOk ? MX.km(d) : 0;
    const avail = MX.creditAvailable();
    const qKey = JSON.stringify([d.pickup.area, d.stops.map((x) => x.area), d.vehicle, d.helpers, d.addons, d.when, d.scheduledDate, d.scheduledAt, lockN]);
    const left = EM.useCountdown(300, { key: qKey });

    /* validation */
    const E = {};
    if (!d.pickup.name) E['pickup.place'] = 'Choose a pickup place';
    if (!String(d.pickup.contact || '').trim()) E['pickup.contact'] = 'Enter a contact name';
    if (MWX.phoneError(d.pickup.phone)) E['pickup.phone'] = MWX.phoneError(d.pickup.phone);
    d.stops.forEach((st, i) => {
      if (!st.name) E['s' + i + '.place'] = 'Choose a place for stop ' + (i + 1);
      if (!String(st.recipient || '').trim()) E['s' + i + '.recipient'] = 'Enter the recipient';
      if (MWX.phoneError(st.phone)) E['s' + i + '.phone'] = MWX.phoneError(st.phone);
    });
    if (!String(d.items.desc || '').trim()) E['items.desc'] = 'Say what you are sending';
    if (!(Number(d.items.qty) >= 1) || !Number.isInteger(Number(d.items.qty))) E['items.qty'] = 'Whole number, 1 or more';
    if (!(Number(d.items.weight) > 0)) E['items.weight'] = 'Enter the approximate weight';
    else if (Number(d.items.weight) > v.kg) E['items.weight'] = fmt.num(Number(d.items.weight)) + ' kg is over the ' + v.name + ' limit (' + fmt.num(v.kg) + ' kg)';
    if (d.items.declared !== '' && d.items.declared != null && !(Number(String(d.items.declared).replace(/[S$,]/g, '')) >= 0)) E['items.declared'] = 'Enter an amount, e.g. 1200';
    if (d.when === 'scheduled') {
      const nd = EM.daysBetween(EM.TODAY, d.scheduledDate || '');
      if (!d.scheduledDate || isNaN(nd)) E.schedule = 'Choose a date';
      else if (nd < 0) E.schedule = 'Pick today or a later date';
      else if (nd > 30) E.schedule = 'You can schedule up to 30 days ahead';
      else if (nd === 0 && fmt.toMins(d.scheduledAt) < EM.nowMins() + 30) E.schedule = 'Pick a time after ' + fmt.hm(Math.ceil((EM.nowMins() + 30) / 15) * 15) + ' (at least 30 min from now)';
    }
    if (!d.department) E.department = 'Choose a department';
    if (String(d.reference || '').length > 30) E.reference = 'Keep it under 30 characters';
    if (!d.prohibitedOk) E.prohibited = 'Confirm there are no prohibited items';
    if (q && d.payment === 'credit' && q.total > avail) E.payment = 'Not enough business credit (' + fmt.money(avail) + ' available). Pay by card or ask Finance to raise the limit.';
    const errKeys = Object.keys(E);
    const show = (k) => (tried || touched[k]) && E[k];
    const LABELS = { 'pickup.place': 'Pickup place', 'pickup.contact': 'Pickup contact', 'pickup.phone': 'Pickup phone', 'items.desc': 'Item description', 'items.qty': 'Quantity', 'items.weight': 'Weight', 'items.declared': 'Declared value', schedule: 'Pickup time', department: 'Department', reference: 'PO reference', prohibited: 'Prohibited items', payment: 'Payment' };
    const labelOf = (k) => LABELS[k] || (k.replace(/^s(\d+)\.(.*)$/, (_, i, f) => 'Stop ' + (Number(i) + 1) + ' ' + ({ place: 'place', recipient: 'recipient', phone: 'phone' }[f] || f)));
    const focusErr = (k) => { const el = document.getElementById('f-' + k); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => { try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 300); } };

    /* route edits */
    const setPickup = (p) => up((n) => { n.pickup = MWX.placeToPickup(p); });
    const setStop = (i, p) => up((n) => { n.stops[i] = MWX.placeToStop(p, { pod: n.stops[i].pod || 'signature', notes: n.stops[i].notes || p.notes || '' }); });
    const addStop = (p) => {
      if (d.stops.length >= MAX_STOPS) { EM.toast('Up to ' + MAX_STOPS + ' stops per order', { tone: 'warn', sub: 'Use bulk upload for bigger runs' }); return; }
      up((n) => { n.stops.push(p ? MWX.placeToStop(p) : { name: '', area: '', address: '', recipient: '', phone: '', unit: '', pod: 'signature', notes: '' }); });
      if (!p) setTimeout(() => pickPlace('Stop ' + (d.stops.length + 1), 'stop', (pl) => setStop(d.stops.length, pl)), 50);
    };
    const chipPlace = (p) => {
      const empty = d.stops.findIndex((x) => !x.name);
      if (empty >= 0) setStop(empty, p); else addStop(p);
    };
    const move = (from, to) => { if (to < 0 || to >= d.stops.length || from === to) return; up((n) => { const [x] = n.stops.splice(from, 1); n.stops.splice(to, 0, x); }); };
    const removeStop = (i) => up((n) => { n.stops.splice(i, 1); });
    const setVehicle = (id) => up((n) => { n.vehicle = id; if (['moto', 'car'].includes(id)) n.helpers = 0; const vv = EM.vehicle(id); n.addons = n.addons.filter((a) => { const A = EM.ADDONS.find((x) => x.id === a); return A && (!A.only || A.only.includes(vv.group)); }); });
    const toggleAddon = (id) => up((n) => { n.addons = n.addons.includes(id) ? n.addons.filter((x) => x !== id) : n.addons.concat([id]); });

    const priceFor = (vid) => {
      if (!routeOk) return null;
      const vv = EM.vehicle(vid);
      return MX.quote(Object.assign({}, d, { vehicle: vid, helpers: ['moto', 'car'].includes(vid) ? 0 : d.helpers, addons: d.addons.filter((a) => { const A = EM.ADDONS.find((x) => x.id === a); return A && (!A.only || A.only.includes(vv.group)); }) })).fare;
    };

    const saveTemplate = async () => {
      const name = await EM.confirm({ title: 'Save as template', message: 'Reuse this route, vehicle, items and billing details for your next booking.', confirmLabel: 'Save template', confirmKind: 'dark', input: { label: 'Template name', placeholder: 'e.g. Morning outlet run', value: d.stops.length > 1 ? 'Central Kitchen run · ' + d.stops.length + ' stops' : (d.stops[0].name || 'My delivery') } });
      if (name === false) return;
      const id = 'TPL-' + (Math.max(4, ...(s.webTemplates || []).map((t) => Number(t.id.slice(4)) || 0)) + 1);
      const draft = EM.clone(d); draft.reference = String(d.reference || '').replace(/\d+$/, '');
      EM.set((st) => { st.webTemplates = st.webTemplates || []; st.webTemplates.unshift({ id, name: name.trim(), used: 0, lastUsed: null, by: st.user.name, draft }); });
      EM.toast('Template saved', { sub: name.trim() + ' · find it under Templates' });
    };

    const book = () => {
      setTried(true);
      if (left <= 0) { setLockN((x) => x + 1); EM.toast('Quote refreshed', { tone: 'info', sub: 'Prices are locked for another 5 minutes' }); return; }
      if (errKeys.length) { focusErr(errKeys[0]); EM.toast('Check ' + fmt.plural(errKeys.length, 'field') + ' before booking', { tone: 'warn', sub: errKeys.slice(0, 3).map(labelOf).join(' · ') }); return; }
      setBusy(true);
      setTimeout(() => {
        const draft = EM.clone(d);
        draft.pickup.address = withUnit(draft.pickup.address, draft.pickup.unit);
        draft.stops = draft.stops.map((st) => Object.assign(st, { address: withUnit(st.address, st.unit), phone: MWX.normPhone(st.phone) }));
        draft.items.declared = draft.items.declared === '' ? null : Number(String(draft.items.declared).replace(/[S$,]/g, ''));
        draft.items.weight = Number(draft.items.weight); draft.items.qty = Number(draft.items.qty);
        const o = MX.placeOrder(draft);
        EM.set((st) => {
          const x = st.orders.find((y) => y.id === o.id);
          if (x) { x.web = true; x.channel = 'Web panel'; x.costCentre = d.costCentre; x.items.category = d.items.category; if (photo || d.items.photo) x.items.photo = true; }
          if (repeat !== 'none') {
            const days = repeat === 'weekdays' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] : [fmt.dow(d.when === 'scheduled' ? d.scheduledDate : EM.TODAY)];
            st.recurring.unshift({ id: 'REC-' + (st.recurring.length + 1), name: (d.stops[0].name || 'Delivery') + (d.stops.length > 1 ? ' + ' + (d.stops.length - 1) : ''), days, time: d.when === 'scheduled' ? d.scheduledAt : EM.nowHM(), vehicle: d.vehicle, route: MWX.routeSub(o), dept: d.department, next: EM.addDays(d.when === 'scheduled' ? d.scheduledDate : EM.TODAY, repeat === 'weekdays' ? 1 : 7), active: true, est: o.total });
          }
          if (from && from.startsWith('template')) { const t = (st.webTemplates || []).find((y) => y.id === query.template); if (t) { t.used += 1; t.lastUsed = EM.TODAY; } }
        });
        EM.toast(o.id + (d.when === 'scheduled' ? ' scheduled' : ' booked'), { sub: (d.when === 'scheduled' ? fmt.dayShort(d.scheduledDate) + ', ' + d.scheduledAt : 'Finding a rider now') + ' · ' + fmt.money(o.total) + ' billed to ' + d.department });
        EM.go('/web/orders/' + o.id);
      }, 650);
    };

    const areas = [d.pickup.area].concat(d.stops.map((x) => x.area)).filter(Boolean);
    const mapPins = [{ at: d.pickup.area, type: 'pickup' }].filter((p) => p.at).concat(d.stops.map((st, i) => st.area && { at: st.area, type: 'drop', n: d.stops.length > 1 ? i + 1 : '' }).filter(Boolean));
    const groupVehicles = EM.VEHICLES.filter((x) => x.group === group);
    const grp = EM.VEHICLE_GROUPS.find((g) => g.id === group);
    const credit = s.payments.find((p) => p.id === 'credit');
    const deptCodes = s.departments.map((x) => x.code);
    const ccOptions = deptCodes.flatMap((c) => ['CC-' + c + '-01', 'CC-' + c + '-02']);

    const RowInputs = ({ k, nameVal, onName, phoneVal, onPhone, unitVal, onUnit, who }) => html`
      <div style="flex:3 1 340px;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1.25fr) minmax(0,.7fr);gap:8px;align-items:start">
        <div class="col gap-4"><input id=${'f-' + k + (k === 'pickup' ? '.contact' : '.recipient')} class=${EM.cx('input', show(k + (k === 'pickup' ? '.contact' : '.recipient')) && 'invalid')} aria-label=${who + ' contact name'} value=${nameVal} onInput=${onName} onBlur=${touch(k + (k === 'pickup' ? '.contact' : '.recipient'))} placeholder="Contact name" />
          ${show(k + (k === 'pickup' ? '.contact' : '.recipient')) && html`<span class="err">${E[k + (k === 'pickup' ? '.contact' : '.recipient')]}</span>`}</div>
        <div class="col gap-4"><input id=${'f-' + k + '.phone'} type="tel" class=${EM.cx('input', show(k + '.phone') && 'invalid')} aria-label=${who + ' contact phone'} value=${phoneVal} onInput=${onPhone} onBlur=${(e) => { touch(k + '.phone')(); onPhone({ target: { value: MWX.normPhone(e.target.value) } }); }} placeholder="+65 9123 4567" />
          ${show(k + '.phone') && html`<span class="err">${E[k + '.phone']}</span>`}</div>
        <input class="input" aria-label=${who + ' unit'} value=${unitVal} onInput=${onUnit} placeholder="Unit" />
      </div>`;

    const PlaceCell = ({ k, p, label, onClick }) => html`
      <button type="button" id=${'f-' + k + '.place'} class="col gap-2" onClick=${onClick} title="Change place"
        style=${'flex:1 1 170px;min-width:0;text-align:left;border:1.5px ' + (p.name ? 'solid transparent' : 'dashed ' + (show(k + '.place') ? 'var(--red-deep)' : '#BDBDBD')) + ';background:' + (p.name ? 'transparent' : '#fff') + ';border-radius:10px;padding:' + (p.name ? '2px 4px' : '8px 10px') + ';cursor:pointer;margin-left:-4px'}>
        ${p.name ? html`<span class="small strong ellipsis" style="font-size:14px"><span class="sr-only">${label}: </span>${p.name} ${EM.icon('pencil', 12, { color: '#9E9E9E' })}</span><span class="tiny muted ellipsis">${MWX.shortAddr(p.address)}</span>`
        : html`<span class="small strong row gap-6" style="color:var(--red-deep)">${EM.icon('map-pin-plus', 15)}Choose a place</span><span class="tiny muted">Saved place or new address</span>`}
      </button>`;

    return html`
      <${EM.PageHeader} title="New order" sub=${left > 0 ? 'Quote locked for 5 min. Any change re-quotes.' : 'Quote expired. Refresh to lock today\'s price again.'}
        actions=${html`
          <${EM.Menu} label=${html`${EM.icon('layout-template', 18)}Templates`} btnClass="btn btn-secondary" width=${300}
            items=${[{ header: 'Start from a template' }].concat((s.webTemplates || []).map((t) => ({ label: t.name, icon: 'file-text', right: html`<span class="tiny muted">${t.used}×</span>`, onClick: () => EM.go('/web/new-order?template=' + t.id) })), ['-', { label: 'Save this form as a template', icon: 'bookmark-plus', onClick: saveTemplate }, { label: 'Start with a blank form', icon: 'eraser', onClick: () => EM.go('/web/new-order?blank=1') }])} />
          <a class="btn btn-secondary" href="#/web/bulk-upload">${EM.icon('upload', 18)}Upload CSV</a>`} />

      ${from && html`<div class="note info" style="align-items:center">${EM.icon('repeat', 18)}<span class="grow">Prefilled from ${from}. Check the contacts, time and reference, then book.</span><button type="button" class="btn btn-link btn-sm" onClick=${() => { setFrom(null); EM.go('/web/new-order?blank=1'); }}>Start blank</button></div>`}

      <div class="row-t wrap gap-24">
        <div class="col gap-24" style="flex:2 1 560px;min-width:0">
          <${MWX.Section} id="route" title="Route" sub=${routeOk ? fmt.km(km) + ' · 1 pickup, ' + fmt.plural(d.stops.length, 'drop-off') + (d.stops.length > 1 ? ' · drag a row to reorder' : '') : 'Choose where the rider picks up and drops off'}>
            <div class="col gap-8" ref=${routeRef}>
              <div aria-hidden="true" class="row gap-8 tiny strong muted" style=${'padding-left:56px;' + (wide ? '' : 'display:none')}>
                <span style="flex:1 1 170px">Place</span>
                <span style="flex:3 1 340px;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1.25fr) minmax(0,.7fr);gap:8px"><span>Contact name</span><span>Phone</span><span>Unit</span></span>
                <span style="width:32px"></span>
              </div>
              <ol class="col" style="list-style:none;margin:0;padding:0">
                <li class="row-t gap-8" style="padding:10px 0;border-bottom:1px solid var(--line-soft)">
                  <span class="icon-btn" style="width:28px;height:40px;color:#D0D0D0" title="The pickup stays first">${EM.icon('grip-vertical', 18)}</span>
                  <span aria-hidden="true" style="width:20px;display:flex;justify-content:center;padding-top:14px"><span style="width:12px;height:12px;border-radius:99px;border:3px solid var(--red);background:#fff"></span></span>
                  <div class="row-t gap-8 wrap grow" style="min-width:0">
                    ${PlaceCell({ k: 'pickup', p: d.pickup, label: 'Pickup', onClick: () => pickPlace('Pickup place', 'pickup', setPickup) })}
                    ${RowInputs({ k: 'pickup', who: 'Pickup', nameVal: d.pickup.contact, onName: (e) => up((n) => { n.pickup.contact = e.target.value; }), phoneVal: d.pickup.phone, onPhone: (e) => up((n) => { n.pickup.phone = e.target.value; }), unitVal: d.pickup.unit, onUnit: (e) => up((n) => { n.pickup.unit = e.target.value; }) })}
                  </div>
                  <span style="width:32px"></span>
                </li>
                ${d.stops.map((st, i) => html`<li key=${i} class="row-t gap-8" draggable=${d.stops.length > 1}
                    onDragStart=${(e) => { setDragI(i); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); } catch (x) { /* ignore */ } }}
                    onDragOver=${(e) => { if (dragI != null) e.preventDefault(); }} onDrop=${(e) => { e.preventDefault(); if (dragI != null) move(dragI, i); setDragI(null); }} onDragEnd=${() => setDragI(null)}
                    style=${'padding:10px 0;border-bottom:1px solid var(--line-soft);' + (dragI === i ? 'opacity:.45;' : '')}>
                  <button type="button" class="icon-btn" style="width:28px;height:40px;color:var(--ink-soft);cursor:grab" aria-label=${'Reorder stop ' + (i + 1) + ', ' + (st.name || 'empty') + '. Use arrow keys.'}
                    onKeyDown=${(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); move(i, i - 1); } if (e.key === 'ArrowDown') { e.preventDefault(); move(i, i + 1); } }}>${EM.icon('grip-vertical', 18)}</button>
                  <span aria-hidden="true" style="width:20px;display:flex;justify-content:center;padding-top:11px"><span style="width:18px;height:18px;border-radius:99px;background:var(--red);color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center">${i + 1}</span></span>
                  <div class="col gap-8 grow" style="min-width:0">
                    <div class="row-t gap-8 wrap">
                      ${PlaceCell({ k: 's' + i, p: st, label: 'Stop ' + (i + 1), onClick: () => pickPlace('Stop ' + (i + 1), 'stop', (p) => setStop(i, p)) })}
                      ${RowInputs({ k: 's' + i, who: 'Stop ' + (i + 1), nameVal: st.recipient, onName: (e) => up((n) => { n.stops[i].recipient = e.target.value; }), phoneVal: st.phone, onPhone: (e) => up((n) => { n.stops[i].phone = e.target.value; }), unitVal: st.unit, onUnit: (e) => up((n) => { n.stops[i].unit = e.target.value; }) })}
                    </div>
                    <div class="row gap-8 wrap">
                      <label class="row gap-6 tiny strong muted">Proof
                        <select class="select sm" style="width:auto;min-width:170px" value=${st.pod} onChange=${(e) => up((n) => { n.stops[i].pod = e.target.value; })} aria-label=${'Proof of delivery at stop ' + (i + 1)}>
                          ${PODS.map(([id, l]) => html`<option key=${id} value=${id}>${l}</option>`)}</select></label>
                      <input class="input sm grow" style="min-width:180px" value=${st.notes || ''} onInput=${(e) => up((n) => { n.stops[i].notes = e.target.value; })} placeholder="Note for this stop (optional)" aria-label=${'Note for stop ' + (i + 1)} />
                    </div>
                  </div>
                  <button type="button" class="icon-btn" style="width:32px" aria-label=${'Remove stop ' + (i + 1)} disabled=${d.stops.length === 1} onClick=${() => removeStop(i)}>${EM.icon('x', 18, { color: d.stops.length === 1 ? '#D0D0D0' : '#616161' })}</button>
                </li>`)}
              </ol>
            </div>
            <div class="row-t gap-16 wrap">
              <div class="col gap-12" style="flex:1 1 240px">
                <button type="button" class="btn btn-secondary" style="align-self:flex-start" disabled=${d.stops.length >= MAX_STOPS} onClick=${() => addStop()}>${EM.icon('plus', 18)}Add stop (up to ${MAX_STOPS})</button>
                <div role="group" aria-labelledby="saved" class="col gap-8">
                  <span id="saved" class="label">Saved places</span>
                  <div class="chips">${s.places.filter((p) => p.id !== 'kitchen').slice(0, 6).map((p) => html`<button type="button" key=${p.id} class="chip sm" disabled=${d.stops.some((x) => x.name === p.name)} onClick=${() => chipPlace(p)}>${EM.icon('plus', 13)}${p.name}</button>`)}</div>
                  <span class="tiny muted">Tap to add as a stop · shared with everyone at ${s.company.short}</span>
                </div>
              </div>
              <div style="flex:1 1 280px;border-radius:12px;overflow:hidden;border:1px solid var(--line)">
                ${areas.length ? h(EM.Map, { height: 210, fit: areas, pad: { t: 40, r: 26, b: 22, l: 26 }, routes: areas.length > 1 ? [{ pts: d.golden ? EM.geo.GOLDEN : EM.geo.route(areas) }] : [], pins: mapPins, ariaLabel: 'Route preview' })
                  : html`<div class="center col" style="height:210px;background:var(--paper-alt);color:var(--ink-soft)">${EM.icon('map', 22)}<span class="tiny">Route preview</span></div>`}
              </div>
            </div>
          </${MWX.Section}>

          <${MWX.Section} id="vehicle" title="Vehicle" sub=${routeOk ? 'Prices for this route: ' + fmt.km(km) + ', ' + fmt.plural(d.stops.length, 'drop-off') + (d.helpers ? ', ' + fmt.plural(d.helpers, 'helper') : '') : 'Choose the route to see prices'}
              right=${html`<button type="button" class="btn btn-link btn-sm" onClick=${() => EM.modal({ title: 'Vehicle size guide', sub: 'Pick the smallest vehicle that fits your load. Riders check weight at pickup.', size: 'xl', body: html`<div class="table-wrap"><table class="table compact"><thead><tr><th>Type</th><th>Vehicle</th><th>Capacity</th><th class="num">From</th><th class="num">Per km</th></tr></thead><tbody>${EM.VEHICLES.map((x) => html`<tr key=${x.id}><td class="muted">${x.groupName}</td><td class="strong">${x.name}</td><td>${x.cap}</td><td class="num">${fmt.money(x.from)}</td><td class="num">${fmt.money(x.perKm)}</td></tr>`)}</tbody></table></div>` })}>Not sure? See size guide</button>`}>
            <${EM.Tabs} value=${group} onChange=${setGroup} tabs=${EM.VEHICLE_GROUPS.map((g) => ({ id: g.id, label: g.name, count: g.id === v.group ? null : null }))} />
            <p class="small muted" style="margin-top:-4px">${grp.blurb}</p>
            <div role="radiogroup" aria-label=${grp.name} style="display:grid;grid-template-columns:repeat(auto-fill,minmax(min(140px,100%),1fr));gap:12px">
              ${groupVehicles.map((x) => { const on = d.vehicle === x.id; const small = Number(d.items.weight) > x.kg; const pr = priceFor(x.id); return html`<button type="button" key=${x.id} role="radio" aria-checked=${on} disabled=${small}
                  class=${EM.cx('option-card', on && 'on')} style=${'flex-direction:column;align-items:flex-start;gap:4px;padding:12px;position:relative;' + (small ? 'opacity:.5;cursor:not-allowed' : '')} onClick=${() => setVehicle(x.id)} title=${small ? 'Too small for ' + fmt.kg(Number(d.items.weight)) : x.full}>
                ${on && html`<span aria-hidden="true" style="position:absolute;right:8px;top:8px;width:20px;height:20px;border-radius:99px;background:var(--red);color:#fff;display:flex;align-items:center;justify-content:center">${EM.icon('check', 13, { stroke: 3 })}</span>`}
                <img src=${EM.vehicleImg(x.id)} alt="" style="width:100%;height:64px;object-fit:contain" />
                <span class="small strong">${x.name}</span><span class="tiny muted">${small ? 'Too small for ' + fmt.kg(Number(d.items.weight)) : x.cap}</span>
                <span class="price" style="font-size:15px">${pr != null ? fmt.money(pr) : '—'}</span></button>`; })}
            </div>
          </${MWX.Section}>

          <${MWX.Section} id="items" title="Items" sub="Helps your rider bring the right vehicle and handle the load with care.">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr));gap:12px 16px">
              <${EM.Field} label="Category"><select class="select" value=${d.items.category} onChange=${(e) => up((n) => { n.items.category = e.target.value; })}>${CATS.map((c) => html`<option key=${c} value=${c}>${c}</option>`)}</select></${EM.Field}>
              <${EM.Field} label="What is it?" required error=${show('items.desc')}><input id="f-items.desc" class="input" value=${d.items.desc} onInput=${(e) => up((n) => { n.items.desc = e.target.value; })} onBlur=${touch('items.desc')} placeholder="e.g. Pastry cartons" /></${EM.Field}>
              <${EM.Field} label="Quantity" required error=${show('items.qty')}><input id="f-items.qty" class="input" inputmode="numeric" value=${d.items.qty} onInput=${(e) => up((n) => { n.items.qty = e.target.value.replace(/\D/g, ''); })} onBlur=${touch('items.qty')} /></${EM.Field}>
              <${EM.Field} label="Approx. weight (kg)" required error=${show('items.weight') || (E['items.weight'] && Number(d.items.weight) > v.kg ? E['items.weight'] : null)}><input id="f-items.weight" class=${EM.cx('input', Number(d.items.weight) > v.kg && 'invalid')} inputmode="numeric" value=${d.items.weight} onInput=${(e) => up((n) => { n.items.weight = e.target.value.replace(/[^\d.]/g, ''); })} onBlur=${touch('items.weight')} /></${EM.Field}>
              <${EM.Field} label="Declared value" optional error=${show('items.declared')} hint="Covered up to S$3,000 by default"><div class="prefix-wrap"><span>S$</span><input id="f-items.declared" inputmode="decimal" value=${d.items.declared == null ? '' : d.items.declared} onInput=${(e) => up((n) => { n.items.declared = e.target.value; })} onBlur=${touch('items.declared')} placeholder="0" /></div></${EM.Field}>
              <div class="field"><span class="label">Photos</span>
                <div class="row gap-8">
                  ${photo ? html`<div class="photo" style="width:64px;height:40px;border-radius:10px"><img src=${photo.url} alt=${'Item photo ' + photo.name} /></div>`
                  : d.items.photo ? html`<${EM.Photo} seed=${3} w=${64} h=${40} radius=${10} label="Item photo" />` : null}
                  <label class="btn btn-secondary btn-sm grow" style="justify-content:flex-start;height:40px">${EM.icon('camera', 16)}<span class="ellipsis">${photo ? photo.name : d.items.photo ? 'Item photo' : 'Add photo'}</span>
                    <input type="file" accept="image/*" class="sr-only" onChange=${(e) => { const fl = e.target.files && e.target.files[0]; if (fl) { setPhoto({ name: fl.name, url: URL.createObjectURL(fl) }); up((n) => { n.items.photo = true; }); EM.toast('Photo attached', { sub: fl.name }); } }} /></label>
                  ${(photo || d.items.photo) && html`<button type="button" class="icon-btn" style="width:36px;height:40px" aria-label="Remove photo" onClick=${() => { setPhoto(null); up((n) => { n.items.photo = false; }); }}>${EM.icon('trash-2', 16)}</button>`}
                </div></div>
            </div>
            <div class="row between gap-12 wrap">
              <label class="check-row small" id="f-prohibited"><input type="checkbox" checked=${d.prohibitedOk} onChange=${(e) => up((n) => { n.prohibitedOk = e.target.checked; })} />I confirm there are no prohibited items</label>
              <button type="button" class="btn btn-link btn-sm" onClick=${() => EM.modal({ title: 'Prohibited items', sub: 'Riders refuse these at pickup and the order is cancelled with a fee.', body: html`<ul class="col gap-8" style="margin:0;padding-left:18px">${PROHIBITED.map((p) => html`<li key=${p} class="small">${p}</li>`)}</ul>`, actions: [{ label: 'Got it', kind: 'dark' }] })}>See prohibited items</button>
            </div>
            ${show('prohibited') && html`<span class="err">${EM.icon('circle-alert', 14)}${E.prohibited}</span>`}
          </${MWX.Section}>
        </div>

        <div class="col gap-24" style="flex:1 1 320px;min-width:0">
          <${MWX.Section} id="time" title="Pickup time">
            <div role="group" aria-labelledby="time" class="row gap-8">
              ${[['now', 'Now', 'zap'], ['scheduled', 'Schedule', 'calendar-clock']].map(([id, l, ic]) => html`<button type="button" key=${id} aria-pressed=${d.when === id} class=${EM.cx('chip', d.when === id && 'on')} style="height:40px;flex:1;justify-content:center" onClick=${() => up((n) => { n.when = id; if (id === 'scheduled' && n.scheduledDate === EM.TODAY && fmt.toMins(n.scheduledAt) < EM.nowMins() + 30) n.scheduledAt = fmt.hm(Math.ceil((EM.nowMins() + 45) / 15) * 15); })}>${EM.icon(ic, 16)}${l}</button>`)}
            </div>
            ${d.when === 'scheduled' ? html`<div class="col gap-12" id="f-schedule">
              <div class="row-t gap-8">
                <${EM.Field} label="Date" style="flex:1.3"><input type="date" class=${EM.cx('input', E.schedule && 'invalid')} min=${EM.TODAY} max=${EM.addDays(EM.TODAY, 30)} value=${d.scheduledDate} onInput=${(e) => up((n) => { n.scheduledDate = e.target.value; })} /></${EM.Field}>
                <${EM.Field} label="Time" style="flex:1"><select class="select" value=${d.scheduledAt} onChange=${(e) => up((n) => { n.scheduledAt = e.target.value; })}>${TIMES.map((t) => html`<option key=${t} value=${t}>${t}</option>`)}</select></${EM.Field}>
              </div>
              ${E.schedule && html`<span class="err">${EM.icon('circle-alert', 14)}${E.schedule}</span>`}
              <${EM.Field} label="Repeat"><select class="select" value=${repeat} onChange=${(e) => setRepeat(e.target.value)}><option value="none">Does not repeat</option><option value="weekdays">Every weekday (Mon–Fri)</option><option value="weekly">Every week on ${d.scheduledDate ? fmt.dow(d.scheduledDate) : 'this day'}</option></select></${EM.Field}>
              <span class="tiny muted">${!E.schedule ? 'Pickup ' + fmt.date(d.scheduledDate) + ', ' + d.scheduledAt + '. Released to riders 30 min before.' : ''}</span>
            </div>` : html`<p class="tiny muted">A rider is usually matched within 2 minutes. Schedule 30 min to 30 days ahead.</p>`}
          </${MWX.Section}>

          <${MWX.Section} id="addons" title="Add-ons" sub=${'Available for ' + (v.group === 'light' ? v.name.toLowerCase() : v.groupName.toLowerCase() + 's')}>
            <div role="group" aria-labelledby="addons" class="chips">
              ${helperOk ? html`<div class=${EM.cx('chip', d.helpers > 0 && 'on')} style="padding:0 4px 0 12px;gap:4px;cursor:default">
                ${EM.icon('users', 15)}<span>Helper${d.helpers ? ' × ' + d.helpers + ' · ' + fmt.money(30 * d.helpers) : ''}</span>
                <button type="button" class="icon-btn round" style="width:28px;height:28px" aria-label="Fewer helpers" disabled=${!d.helpers} onClick=${() => up((n) => { n.helpers = Math.max(0, n.helpers - 1); })}>${EM.icon('minus', 14)}</button>
                <button type="button" class="icon-btn round" style="width:28px;height:28px" aria-label="More helpers" disabled=${d.helpers >= 3} onClick=${() => up((n) => { n.helpers = Math.min(3, n.helpers + 1); })}>${EM.icon('plus', 14)}</button>
              </div>` : html`<span class="chip" style="opacity:.55;cursor:not-allowed" title="Helpers ride with trucks only">${EM.icon('users', 15)}Helper · trucks only</span>`}
              ${EM.ADDONS.filter((a) => a.id !== 'helper').map((a) => { const ok = addonOk(a); const on = d.addons.includes(a.id); const price = a.id === 'return' ? EM.round2(v.from * 0.5) : a.price; return html`<${EM.Chip} key=${a.id} on=${on} disabled=${!ok} onClick=${() => toggleAddon(a.id)}>${a.label}${on ? ' · ' + fmt.money(price) : ''}</${EM.Chip}>`; })}
            </div>
            <span class="tiny muted">${d.addons.length || d.helpers ? 'Added to the quote below.' : 'Door-to-door carries goods up to the unit. Return trip brings the rider back to pickup.'}</span>
          </${MWX.Section}>

          <${MWX.Section} id="refs" title="Billing and notes">
            <div class="row-t gap-12 wrap">
              <${EM.Field} label="Department" required error=${show('department')} style="flex:1 1 130px"><select id="f-department" class="select" value=${d.department} onChange=${(e) => up((n) => { n.department = e.target.value; const dd = s.departments.find((x) => x.id === e.target.value); if (dd) { n.costCentre = 'CC-' + dd.code + '-01'; if (/^PO-|^EVT-/.test(n.reference || '') || !n.reference) n.reference = nextRef(dd.code === 'CAT' ? 'EVT-' : 'PO-' + dd.code + '-'); } })}>
                ${s.departments.map((x) => html`<option key=${x.id} value=${x.id}>${x.name}</option>`)}</select></${EM.Field}>
              <${EM.Field} label="PO reference" optional error=${show('reference')} style="flex:1 1 130px"><input id="f-reference" class="input" value=${d.reference} onInput=${(e) => up((n) => { n.reference = e.target.value; })} onBlur=${touch('reference')} /></${EM.Field}>
            </div>
            <${EM.Field} label="Cost centre" hint="Shown on the monthly invoice"><select class="select" value=${d.costCentre} onChange=${(e) => up((n) => { n.costCentre = e.target.value; })}>${ccOptions.map((c) => html`<option key=${c} value=${c}>${c}</option>`)}</select></${EM.Field}>
            <${EM.Field} label="Notes to rider" hint="Your rider sees this before pickup."><textarea class="textarea" rows="3" style="min-height:76px" value=${d.notes} onInput=${(e) => up((n) => { n.notes = e.target.value; })} placeholder="e.g. Use loading bay B."></textarea></${EM.Field}>
          </${MWX.Section}>

          <section class="card col gap-16" aria-labelledby="quote" style="position:sticky;top:80px">
            <div class="card-hd">
              <div class="col gap-2"><h2 class="h2" id="quote">Quote</h2><span class="tiny muted">${MWX.vehicleFull(d.vehicle)}${routeOk ? ' · ' + fmt.km(km) : ''}</span></div>
              ${left > 0 ? html`<span class="pill neutral nodot">${EM.icon('lock', 13)}Locked · ${fmt.mmss(left)}</span>` : html`<button type="button" class="btn btn-xs btn-tint" onClick=${() => setLockN((x) => x + 1)}>${EM.icon('refresh-cw', 13)}Refresh quote</button>`}
            </div>
            ${q ? h(EM.Summary, { rows: q.lines.map((l) => [l[0], fmt.money(l[1])]).concat([['Delivery fare', fmt.money(q.fare), 'sub'], ['Platform fee', fmt.money(q.fee)], ['GST 9% on platform fee', fmt.money(q.gst)]]), total: ['Total', fmt.money(q.total)] })
              : html`<div class="summary"><span class="small muted">Add a place for every stop to see the price.</span></div>`}
            <fieldset class="col gap-8" style="border:0;margin:0;padding:0" id="f-payment">
              <legend class="label" style="margin-bottom:8px">Pay with</legend>
              ${s.payments.map((p) => html`<label key=${p.id} class=${EM.cx('option-card', d.payment === p.id && 'on')} style="padding:10px 12px">
                <input type="radio" name="pay" value=${p.id} checked=${d.payment === p.id} onChange=${() => up((n) => { n.payment = p.id; })} style="pointer-events:auto" />
                <span class="col gap-2 grow"><span class="small strong">${p.id === 'credit' ? 'Business credit (' + s.credit.terms + ')' : p.label}</span><span class="tiny muted">${p.id === 'credit' ? fmt.money(avail) + ' available · on the monthly statement' : p.sub}</span></span>
                ${EM.icon(p.icon, 18, { color: '#616161' })}</label>`)}
              ${show('payment') && html`<span class="err">${EM.icon('circle-alert', 14)}${E.payment}</span>`}
            </fieldset>
            <ul class="col gap-6" style="margin:0;padding:0;list-style:none">
              <li class="row gap-8 small strong">${EM.icon('shield-check', 16, { color: '#1E7F4F' })}You're only charged once a rider accepts.</li>
              <li class="row gap-8 small muted">${EM.icon('timer', 16)}Free to cancel within 9 min of a rider accepting.</li>
              <li class="row gap-8 small muted">${EM.icon('hourglass', 16)}Waiting time: first 10 min free, then S$1.00 per min.</li>
            </ul>
            ${q && s.webRules && s.webRules.overLimit.on && q.total > s.webRules.overLimit.amount && html`<${EM.Note} tone="neutral">Over ${fmt.money(s.webRules.overLimit.amount, { dp: 0 })}: Employee bookings like this wait for Manager approval. As an ${s.user.role}, yours goes straight to riders.</${EM.Note}>`}
            ${tried && errKeys.length > 0 && html`<div class="note danger" role="alert">${EM.icon('circle-alert', 18)}<div class="col gap-4"><b>Fix ${fmt.plural(errKeys.length, 'field')} to book</b>
              <div class="row gap-4 wrap">${errKeys.slice(0, 6).map((k) => html`<button type="button" key=${k} class="btn btn-link btn-xs" style="min-height:22px;padding:0;color:var(--danger);text-decoration:underline" onClick=${() => focusErr(k)}>${labelOf(k)}</button>`)}</div></div></div>`}
            <button type="button" class="btn btn-primary btn-lg btn-block" disabled=${busy || (tried && errKeys.length > 0 && left > 0)} onClick=${book}>
              ${busy ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 18)}</span>Booking…` : left <= 0 ? html`${EM.icon('refresh-cw', 18)}Refresh quote` : (d.when === 'scheduled' ? 'Schedule delivery' : 'Book delivery') + (q ? ' · ' + fmt.money(q.total) : '')}</button>
            <div class="row between gap-8 wrap">
              <span class="tiny muted">Billed to ${d.department}${d.reference ? ' · ' + d.reference : ''}</span>
              <button type="button" class="btn btn-ghost btn-xs" onClick=${saveTemplate}>${EM.icon('bookmark-plus', 14)}Save as template</button>
            </div>
          </section>
        </div>
      </div>`;
  }

  function NewOrder({ query }) {
    return html`<${window.MW.Shell} active="new-order"><${Form} key=${(query.template || '') + '|' + (query.rebook || '') + '|' + (query.blank || '')} query=${query} /></${window.MW.Shell}>`;
  }

  EM.screen('/web/new-order', NewOrder, { code: 'W02', title: 'New order', flow: 'web', surface: 'web', layout: 'web' });
})();
