/* W03 · Bulk upload — CSV template, drag-and-drop or file picker (really parsed), sample file with errors,
   per-row validation with inline fixes and prices, schedule all, book N orders, success screen. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useRef, useEffect } = EM;
  const fmt = EM.fmt;

  const COLS = ['pickup', 'dropoff_name', 'dropoff_address', 'postal_code', 'recipient', 'phone', 'vehicle', 'weight_kg', 'items', 'quantity', 'proof', 'reference', 'notes'];
  const ALIASES = {
    pickup: ['pickup', 'pickup_place', 'from', 'pickup_name'], dropoff_name: ['dropoff_name', 'dropoff', 'drop_off', 'drop_off_name', 'to', 'place', 'stop', 'destination'],
    dropoff_address: ['dropoff_address', 'address', 'street', 'drop_off_address'], postal_code: ['postal_code', 'postcode', 'postal', 'zip', 'post_code'],
    recipient: ['recipient', 'recipient_name', 'contact', 'contact_name', 'name'], phone: ['phone', 'recipient_phone', 'mobile', 'contact_phone', 'tel'],
    vehicle: ['vehicle', 'vehicle_type', 'truck'], weight_kg: ['weight_kg', 'weight', 'kg'], items: ['items', 'item', 'description', 'goods'], quantity: ['quantity', 'qty', 'count'],
    proof: ['proof', 'pod', 'proof_of_delivery'], reference: ['reference', 'po', 'po_reference', 'ref'], notes: ['notes', 'note', 'instructions'],
  };
  const SAMPLE = [
    ['Central Kitchen', 'Raffles Place outlet', '6 Battery Road #01-04', '049909', 'Jason Lim', '+65 9734 1180', 'Covered 9ft', '180', 'Pastry cartons', '24', 'signature', 'PO-OUT-1120', 'Call Jason on arrival'],
    ['Central Kitchen', 'Novena outlet', '238 Thomson Road #01-22', '307683', 'Rachel Tan', '+65 9567 8123', 'Covered 7ft', '120', 'Bread crates', '14', 'signature', 'PO-OUT-1121', ''],
    ['Central Kitchen', 'Tampines outlet', '4 Tampines Central 5 #01-31', '529510', 'Arjun Pillai', '+65 9678 1234', 'Covered 9ft', '210', 'Pastry cartons', '28', 'signature', 'PO-OUT-1122', ''],
    ['Central Kitchen', 'Bishan outlet', '9 Bishan Place #01-40', '579837', 'Nur Aisyah', '+65 9781 2345', 'Car', '60', 'Chilled dessert boxes', '10', 'photo', 'PO-OUT-1123', ''],
    ['Central Kitchen', 'Orchard outlet', '238 Orchard Road #B1-08', '238851', 'Farah Ismail', '+65 9188 2034', 'Covered 7ft', '140', 'Bread crates', '16', 'signature', 'PO-OUT-1124', 'Service road before 10:00'],
    ['Central Kitchen', 'Bugis outlet', '201 Victoria Street #01-15', '188067', 'Kelvin Ng', '+65 8123 5590', 'Car', '85', 'Coffee bean sacks', '6', 'signature', 'PO-OUT-1125', ''],
    ['Central Kitchen', 'Tanjong Pagar outlet', '7 Wallich Street #B1-12', '07888', 'Mei Ling Ong', '+65 8821 4473', 'Covered 9ft', '160', 'Pastry cartons', '20', 'otp', 'PO-OUT-1126', 'Basement loading, lift B'],
    ['Central Kitchen', 'Paya Lebar outlet', '60 Paya Lebar Road #01-12', '409051', 'Grace Chan', '+65 9120 4471', 'Car', '45', 'Pastry cartons', '8', 'photo', 'PO-OUT-1127', ''],
    ['Central Kitchen', 'Ang Mo Kio outlet', '53 Ang Mo Kio Avenue 3 #01-40', '569933', 'Haziq Rahman', '+65 9032 7741', 'Covered 7ft', '130', 'Bread crates', '15', 'signature', 'PO-OUT-1128', ''],
    ['Central Kitchen', 'Jurong East outlet', '3 Gateway Drive #01-05', '608532', 'Kelvin Goh', '+65 9456 7812', 'Covered 9ft', '220', 'Pastry cartons', '30', 'signature', 'PO-OUT-1129', ''],
    ['Central Kitchen', 'Punggol outlet', '83 Punggol Central #01-18', '828761', 'Shu Fen Lim', '+65 9211 5530', 'Car', '70', 'Chilled dessert boxes', '12', 'photo', 'PO-OUT-1130', ''],
    ['Central Kitchen', 'Serangoon outlet', '23 Serangoon Central #B1-10', '556083', 'Divya Nair', '+65 8456 2210', 'Car', '55', 'Coffee bean sacks', '4', 'signature', 'PO-OUT-1131', ''],
    ['Central Kitchen', 'Bedok outlet', '311 New Upper Changi Road #01-58', '467360', 'Marcus Lee', '+65 9876 1022', 'Covered 7ft', '150', 'Bread crates', '18', 'signature', 'PO-OUT-1132', ''],
    ['Central Kitchen', 'Clementi outlet', '3155 Commonwealth Avenue West #02-11', '129588', 'Joanne Koh', '', 'Covered 9ft', '140', 'Pastry cartons', '18', 'signature', 'PO-OUT-1133', ''],
    ['Central Kitchen', 'Toa Payoh outlet', '490 Lorong 6 Toa Payoh #01-12', '310490', 'Eugene Teo', '+65 9345 1208', 'Car', '40', 'Pastry cartons', '6', 'photo', 'PO-OUT-1134', ''],
    ['Central Kitchen', 'Woodlands outlet', '30 Woodlands Avenue 2 #01-05', '738343', 'Liyana Aziz', '+65 8765 4433', 'Covered 9ft', '260', 'Bread crates', '32', 'signature', 'PO-OUT-1135', ''],
    ['Central Kitchen', 'Sengkang outlet', '1 Sengkang Square #01-22', '545078', 'Bryan Chua', '+65 9123 8890', 'Covered 7ft', '110', 'Pastry cartons', '14', 'signature', 'PO-OUT-1136', ''],
    ['Central Kitchen', 'Marine Parade outlet', '6 Marine Parade Central #01-60', '449411', 'Vanessa Ho', '+65 9654 3321', 'Car', '50', 'Chilled dessert boxes', '9', 'photo', 'PO-OUT-1137', ''],
    ['Central Kitchen', 'CBP conference catering', '2 Changi Business Park Avenue 1 #05-01', '486015', 'Terence Ong', '+65 9334 5612', 'Covered 9ft', '2600', 'Buffet warmers and trays', '60', 'photo', 'EVT-420', 'Event starts 11:30'],
    ['Central Kitchen', 'Queenstown outlet', '1 Queensway #01-21', '149053', 'Nicholas Yeo', '+65 8812 6677', 'Car', '35', 'Coffee bean sacks', '3', 'signature', 'PO-OUT-1138', ''],
    ['Central Kitchen', 'HarbourFront outlet', '1 HarbourFront Walk #B2-24', '098585', 'Clara Seah', '+65 9001 4455', 'Covered 7ft', '125', 'Bread crates', '15', 'signature', 'PO-OUT-1139', ''],
    ['Central Kitchen', 'Yishun outlet', '930 Yishun Avenue 2 #B1-04', '769098', 'Ganesh Kumar', '+65 9221 0098', 'Covered 9ft', '190', 'Pastry cartons', '26', 'signature', 'PO-OUT-1140', ''],
    ['Central Kitchen', 'Bukit Timah outlet', '170 Upper Bukit Timah Road #01-36', '588179', 'Pei Shan Low', '+65 8567 2201', 'Car', '65', 'Chilled dessert boxes', '11', 'photo', 'PO-OUT-1141', ''],
    ['Central Kitchen', 'Kallang outlet', '8 Stadium Walk #01-05', '397699', 'Ryan Lee', '+65 9001 7720', 'Covered 7ft', '115', 'Bread crates', '13', 'signature', 'PO-OUT-1142', ''],
  ];
  const norm = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const VMAP = (() => { const m = {}; EM.VEHICLES.forEach((v) => { [v.id, v.short, v.name, v.full, v.groupName + ' ' + v.name.split(' ')[0], v.group + ' ' + v.name.split(' ')[0], v.short.replace(' ', ' truck ')].forEach((k) => { m[norm(k)] = v.id; }); }); m.van = 'car'; m.motorbike = 'moto'; m.bike = 'moto'; return m; })();
  const TIMES = (() => { const a = []; for (let m = 5 * 60; m <= 22 * 60; m += 15) a.push(fmt.hm(m)); return a; })();

  function toRows(table) {
    if (!table.length) return { error: 'This file is empty.' };
    const head = table[0].map((x) => norm(x).replace(/^(.*)$/, '$1'));
    const idx = {};
    COLS.forEach((c) => { const al = ALIASES[c].map(norm); const i = head.findIndex((x) => al.includes(x)); if (i >= 0) idx[c] = i; });
    const need = ['dropoff_name', 'postal_code', 'recipient', 'phone', 'vehicle', 'weight_kg'].filter((c) => idx[c] == null);
    if (need.length) return { error: 'We could not find these columns: ' + need.join(', ') + '. Download the template to see the format.' };
    const body = table.slice(1);
    if (!body.length) return { error: 'The file has a header row but no deliveries.' };
    if (body.length > 500) return { error: 'Up to 500 rows per file. This one has ' + fmt.num(body.length) + '.' };
    return { rows: body.map((r, i) => { const o = { n: i + 1, id: 'r' + (i + 1) }; COLS.forEach((c) => { o[c] = idx[c] != null ? String(r[idx[c]] || '').trim() : ''; }); if (!o.pickup) o.pickup = 'Central Kitchen'; if (!o.quantity) o.quantity = '1'; if (!o.proof) o.proof = 'signature'; return o; }) };
  }

  function check(r, places) {
    const MWX = window.MWX, MX = window.MX;
    const e = {};
    const pk = places.find((p) => norm(p.name) === norm(r.pickup));
    if (!pk) e.pickup = 'Pickup "' + r.pickup + '" is not a saved place';
    if (!r.dropoff_name) e.dropoff_name = 'Drop-off name is missing';
    const pe = MWX.postalError(r.postal_code); if (pe) e.postal_code = pe === 'Enter the postal code' ? 'Postcode is missing' : pe;
    if (!r.recipient) e.recipient = 'Recipient name is missing';
    const ph = MWX.phoneError(r.phone); if (ph) e.phone = ph === 'Phone number is missing' ? 'Recipient phone is missing' : ph;
    const vid = VMAP[norm(r.vehicle)];
    if (!vid) e.vehicle = r.vehicle ? 'Vehicle "' + r.vehicle + '" is not recognised (try Car, Covered 9ft or Open 7ft)' : 'Vehicle is missing';
    const w = Number(String(r.weight_kg).replace(/[^\d.]/g, ''));
    if (!(w > 0)) e.weight_kg = 'Weight is missing';
    else if (vid && w > EM.vehicle(vid).kg) e.weight_kg = fmt.num(w) + ' kg is over the ' + EM.vehicle(vid).name + ' limit (' + fmt.num(EM.vehicle(vid).kg) + ' kg)';
    if (!(Number(r.quantity) >= 1)) e.quantity = 'Quantity must be 1 or more';
    if (r.proof && !['signature', 'photo', 'otp'].includes(r.proof.toLowerCase())) e.proof = 'Proof must be signature, photo or otp';
    const area = MWX.areaForPostal(r.postal_code);
    let price = null;
    if (pk && area && vid) price = MX.quote({ pickup: { area: pk.area }, stops: [{ area }], vehicle: vid, helpers: 0, addons: [] }).total;
    return { errors: e, ok: !Object.keys(e).length, pk, area, vid, w, price };
  }

  /* a table cell you can click to edit (defined at module level so inputs keep focus) */
  function Cell({ value, display, error, onSave, label, width, mono }) {
    const [ed, setEd] = useState(false);
    const [v, setV] = useState(value);
    useEffect(() => { if (!ed) setV(value); }, [value, ed]);
    if (ed) return html`<input class=${EM.cx('input sm', error && 'invalid')} style=${'height:32px;min-width:' + (width || 90) + 'px'} value=${v} autoFocus aria-label=${label}
      onInput=${(e) => setV(e.target.value)} onBlur=${() => { setEd(false); if (v !== value) onSave(v.trim()); }}
      onKeyDown=${(e) => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') { setV(value); setEd(false); } }} />`;
    return html`<button type="button" title=${error || 'Click to edit'} aria-label=${'Edit ' + label + (error ? ', error: ' + error : '')} onClick=${() => setEd(true)}
      style=${'border:0;background:' + (error ? 'var(--danger-bg)' : 'transparent') + ';color:' + (error ? 'var(--danger)' : 'inherit') + ';font:inherit;font-weight:' + (error ? 600 : 'inherit') + ';text-align:left;padding:4px 6px;margin:0 -6px;border-radius:6px;cursor:text;white-space:nowrap;' + (error ? 'box-shadow:inset 0 -2px 0 var(--red-deep);' : '') + (mono ? 'font-variant-numeric:tabular-nums;' : '')}>
      ${display != null ? display : value || html`<span style="color:inherit;opacity:.8">Missing</span>`}</button>`;
  }

  function Steps({ step }) {
    const L = ['Upload', 'Check', 'Book'];
    return html`<ol aria-label="Bulk upload steps" class="row gap-8" style="list-style:none;margin:0;padding:0">${L.map((l, i) => { const n = i + 1; const done = n < step; const cur = n === step; return html`<li key=${l} aria-current=${cur ? 'step' : undefined} class="row gap-8">
      ${i > 0 && html`<span aria-hidden="true" style=${'width:28px;height:2px;border-radius:2px;background:' + (done || cur ? 'var(--ink)' : 'var(--line)')}></span>`}
      <span aria-hidden="true" style=${'width:24px;height:24px;border-radius:99px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;' + (done ? 'background:var(--ink);color:#fff' : cur ? 'background:var(--red);color:#fff' : 'background:#fff;border:1.5px solid var(--line);color:var(--ink-soft)')}>${done ? EM.icon('check', 13, { stroke: 3 }) : n}</span>
      <span class=${'small ' + (cur ? 'strong' : 'muted')}>${l}${done ? html`<span class="sr-only">, done</span>` : ''}</span></li>`; })}</ol>`;
  }

  function BulkUpload() {
    const s = EM.useStore();
    const MX = window.MX, MWX = window.MWX;
    const [file, setFile] = useState(null);
    const [rows, setRows] = useState([]);
    const [fileErr, setFileErr] = useState(null);
    const [over, setOver] = useState(false);
    const [view, setView] = useState('all');
    const [page, setPage] = useState(0);
    const [opt, setOpt] = useState({ date: EM.addDays(EM.TODAY, 1), time: '06:00', gap: '10', dept: 'Outlets', payment: 'credit' });
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(null);
    const inp = useRef();

    const checked = rows.map((r) => Object.assign({ r }, check(r, s.places)));
    const bad = checked.filter((c) => !c.ok);
    const good = checked.filter((c) => c.ok);
    const est = EM.round2(EM.sum(good, (c) => c.price || 0));
    const list = (view === 'errors' ? bad : bad.concat(good));
    const PS = 10; const pages = Math.max(1, Math.ceil(list.length / PS)); const pg = Math.min(page, pages - 1);
    const shown = list.slice(pg * PS, pg * PS + PS);
    const step = done ? 3 : file ? 2 : 1;
    const dateErr = EM.daysBetween(EM.TODAY, opt.date) < 0 ? 'Pick today or later' : EM.daysBetween(EM.TODAY, opt.date) > 30 ? 'Up to 30 days ahead' : opt.date === EM.TODAY && fmt.toMins(opt.time) < EM.nowMins() + 30 ? 'Pick a time at least 30 min from now' : null;
    const pickups = EM.groupBy(good, (c) => c.pk.name);
    const mainPickup = Object.keys(pickups).sort((a, b) => pickups[b].length - pickups[a].length)[0];

    const load = (name, text, size) => {
      const res = toRows(MWX.parseCSV(text));
      if (res.error) { setFileErr({ name, msg: res.error }); return; }
      setFileErr(null); setRows(res.rows); setFile({ name, count: res.rows.length, at: EM.nowHM(), size }); setPage(0); setView('all'); setDone(null);
      const nb = res.rows.map((r) => check(r, EM.state().places)).filter((c) => !c.ok).length;
      EM.toast(name + ' uploaded', { tone: nb ? 'warn' : 'success', sub: fmt.plural(res.rows.length, 'row') + (nb ? ' · ' + fmt.plural(nb, 'error') + ' to fix' : ' · all valid') });
    };
    const readFile = (f) => {
      if (!f) return;
      if (!/\.csv$/i.test(f.name)) { setFileErr({ name: f.name, msg: /\.xlsx?$/i.test(f.name) ? 'This demo reads CSV files. In Excel choose File › Save as › CSV, then upload again.' : 'Upload a .csv file (or .xlsx saved as CSV).' }); return; }
      if (f.size > 5 * 1024 * 1024) { setFileErr({ name: f.name, msg: 'Files up to 5 MB.' }); return; }
      const rd = new FileReader();
      rd.onload = () => load(f.name, String(rd.result || ''), f.size);
      rd.onerror = () => setFileErr({ name: f.name, msg: 'We could not read this file.' });
      rd.readAsText(f);
    };
    const useSample = () => load('outlet-restock-11-nov.csv', MWX.toCSV(COLS, SAMPLE), 3120);
    const template = () => MWX.download('easymove-bulk-template.csv', MWX.toCSV(COLS, SAMPLE.slice(0, 3)), 'text/csv;charset=utf-8', 'One row per delivery · ' + COLS.length + ' columns');
    const clear = () => { setFile(null); setRows([]); setFileErr(null); setDone(null); if (inp.current) inp.current.value = ''; };
    const edit = (id, k, val) => setRows((rs) => rs.map((r) => (r.id === id ? Object.assign({}, r, { [k]: val }) : r)));
    const remove = (id) => { setRows((rs) => rs.filter((r) => r.id !== id)); EM.toast('Row removed', { tone: 'info' }); };

    const book = () => {
      if (!good.length || dateErr) return;
      setBusy(true);
      setTimeout(() => {
        const created = [];
        const t0 = fmt.toMins(opt.time); const gap = Number(opt.gap);
        const batch = 'BULK-' + EM.TODAY.replace(/-/g, '').slice(4) + '-' + String(Math.floor(Math.random() * 900) + 100);
        good.forEach((c, i) => {
          const r = c.r;
          const draft = {
            golden: false, pickup: Object.assign({}, MWX.placeToPickup(c.pk)),
            stops: [{ name: r.dropoff_name, area: c.area, address: r.dropoff_address.replace(/\s+(#[\w-]+)/, ', $1') + ', Singapore ' + r.postal_code, recipient: r.recipient, phone: MWX.normPhone(r.phone), pod: (r.proof || 'signature').toLowerCase(), notes: r.notes }],
            vehicle: c.vid, when: 'scheduled', scheduledDate: opt.date, scheduledAt: fmt.hm(t0 + gap * i), helpers: 0, addons: [],
            items: { desc: r.items || 'Goods', qty: Number(r.quantity) || 1, weight: c.w }, notes: r.notes, department: opt.dept, reference: r.reference, payment: opt.payment, promo: null,
          };
          const o = MX.placeOrder(draft);
          created.push(o);
        });
        EM.set((st) => { created.forEach((o) => { const x = st.orders.find((y) => y.id === o.id); if (x) { x.bulk = batch; x.channel = 'Bulk upload'; x.web = true; } }); });
        setDone({ created: created.map((o) => ({ id: o.id, to: o.stops[0].name, at: o.scheduledAt, vehicle: o.vehicle, total: o.total })), total: EM.round2(EM.sum(created, (o) => o.total)), skipped: bad.map((c) => c.r), batch, date: opt.date, time: opt.time, gap });
        setBusy(false);
        EM.toast(fmt.plural(created.length, 'delivery', 'deliveries') + ' booked', { sub: fmt.dayShort(opt.date) + ' from ' + opt.time + ' · ' + fmt.money(EM.round2(EM.sum(created, (o) => o.total))) });
        window.scrollTo(0, 0);
      }, 900);
    };

    if (done) {
      return html`<${window.MW.Shell} active="bulk">
        <${EM.PageHeader} eyebrow=${html`<a href="#/web/new-order" class="row gap-4">${EM.icon('arrow-left', 14)}New order</a>`} title="Bulk upload" sub="Book many deliveries at once from a CSV or Excel file."><${Steps} step=${3} /></${EM.PageHeader}>
        <section class="card col gap-20 anim-in" style="padding:28px">
          <div class="row gap-16 wrap">
            <span style="width:56px;height:56px;border-radius:99px;background:var(--ok-bg);color:var(--ok);display:flex;align-items:center;justify-content:center">${EM.icon('circle-check', 30)}</span>
            <div class="col gap-4 grow"><h2 class="title">${fmt.plural(done.created.length, 'delivery', 'deliveries')} booked</h2>
              <span class="muted">${fmt.date(done.date)} · first pickup ${done.time}${done.gap ? ', then every ' + done.gap + ' min' : ''} · batch ${done.batch}</span></div>
            <div class="col" style="align-items:flex-end"><span class="tiny muted">Estimated total</span><span class="price-lg">${fmt.money(done.total)}</span><span class="tiny muted">On business credit · ${opt.dept}</span></div>
          </div>
          ${done.skipped.length > 0 && html`<${EM.Note} tone="warn" title=${fmt.plural(done.skipped.length, 'row') + ' skipped'}>Rows ${done.skipped.map((r) => r.n).join(', ')} had errors and were not booked. Download them, fix and upload again.</${EM.Note}>`}
          <div class="table-wrap" style="border:1px solid var(--line);border-radius:12px"><table class="table compact">
            <thead><tr><th>Order</th><th>Drop-off</th><th>Pickup</th><th>Vehicle</th><th>Status</th><th class="num">Amount</th></tr></thead>
            <tbody>${done.created.slice(0, 8).map((o) => html`<tr key=${o.id} class="click" onClick=${() => EM.go('/web/orders/' + o.id)}><td><a class="ref" href=${'#/web/orders/' + o.id}>${o.id}</a></td><td>${o.to}</td><td class="tnum">${fmt.dayShort(done.date)}, ${o.at}</td><td>${MX.vehicleLabel(o.vehicle)}</td><td>${h(EM.Pill, { tone: 'neutral' }, 'Scheduled · ' + o.at)}</td><td class="num strong">${fmt.money(o.total)}</td></tr>`)}</tbody>
          </table></div>
          ${done.created.length > 8 && html`<span class="small muted">and ${fmt.plural(done.created.length - 8, 'more order')} in this batch.</span>`}
          <div class="row gap-10 wrap">
            <a class="btn btn-primary" href="#/web/orders?tab=scheduled">${EM.icon('list', 18)}View scheduled orders</a>
            ${done.skipped.length > 0 && html`<button type="button" class="btn btn-secondary" onClick=${() => MWX.download('skipped-rows.csv', MWX.toCSV(COLS, done.skipped.map((r) => COLS.map((c) => r[c]))), 'text/csv;charset=utf-8', fmt.plural(done.skipped.length, 'row') + ' to fix')}>${EM.icon('download', 18)}Download skipped rows (${done.skipped.length})</button>`}
            <button type="button" class="btn btn-ghost" onClick=${clear}>${EM.icon('upload', 18)}Upload another file</button>
          </div>
        </section>
      </${window.MW.Shell}>`;
    }

    return html`<${window.MW.Shell} active="bulk">
      <${EM.PageHeader} eyebrow=${html`<a href="#/web/new-order" class="row gap-4">${EM.icon('arrow-left', 14)}New order</a>`} title="Bulk upload" sub="Book many deliveries at once from a CSV or Excel file."><${Steps} step=${step} /></${EM.PageHeader}>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${MWX.Section} id="upload" title="Upload file" sub="One row per delivery: pickup, drop-off, recipient, phone, vehicle and weight." style="flex:2 1 520px">
          <div onDragOver=${(e) => { e.preventDefault(); setOver(true); }} onDragLeave=${() => setOver(false)} onDrop=${(e) => { e.preventDefault(); setOver(false); readFile(e.dataTransfer.files && e.dataTransfer.files[0]); }}
            class="row gap-16 wrap" style=${'border:1.5px dashed ' + (over ? 'var(--red)' : '#BDBDBD') + ';background:' + (over ? 'var(--red-tint)' : 'var(--paper-alt)') + ';border-radius:14px;padding:22px;transition:all .15s'}>
            <span aria-hidden="true" style="width:48px;height:48px;border-radius:12px;background:#fff;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;color:var(--ink-soft)">${EM.icon('file-spreadsheet', 24)}</span>
            <div class="col gap-2 grow"><b>${over ? 'Drop to upload' : 'Drag a CSV or Excel file here'}</b><span class="small muted">.csv or .xlsx · up to 500 rows, 5 MB</span></div>
            <div class="row gap-8 wrap">
              <button type="button" class="btn btn-dark btn-sm" onClick=${() => inp.current && inp.current.click()}>${EM.icon('folder-open', 16)}Browse files</button>
              <button type="button" class="btn btn-secondary btn-sm" onClick=${useSample}>${EM.icon('sparkles', 16)}Use sample file</button>
            </div>
            <input ref=${inp} type="file" accept=".csv,.xlsx,.xls,text/csv" class="sr-only" aria-label="Choose a CSV file" onChange=${(e) => readFile(e.target.files && e.target.files[0])} />
          </div>
          <div class="row between gap-8 wrap">
            <button type="button" class="btn btn-link btn-sm" onClick=${template}>${EM.icon('download', 16)}Download CSV template</button>
            <span class="tiny muted">Columns: ${COLS.slice(0, 8).join(', ')}…</span>
          </div>
          ${fileErr && html`<div class="note danger" role="alert">${EM.icon('file-x', 18)}<div class="col gap-2"><b>${fileErr.name} could not be used</b><span>${fileErr.msg}</span></div></div>`}
          ${file && html`<div class="row gap-12" style="border:1px solid var(--line);border-radius:12px;padding:12px 14px">
            <span aria-hidden="true" style="width:36px;height:36px;border-radius:10px;background:var(--ok-bg);color:var(--ok);display:flex;align-items:center;justify-content:center">${EM.icon('file-check', 18)}</span>
            <div class="col gap-2 grow"><span class="small strong">${file.name}</span><span class="tiny muted">${fmt.plural(rows.length, 'row')} · uploaded ${file.at}${file.size ? ' · ' + (file.size / 1024).toFixed(1) + ' KB' : ''}</span></div>
            <button type="button" class="icon-btn" aria-label=${'Remove ' + file.name} onClick=${clear}>${EM.icon('trash-2', 18)}</button>
          </div>`}
        </${MWX.Section}>

        <${MWX.Section} id="estimate" title="Estimate" sub=${file ? fmt.plural(good.length, 'delivery', 'deliveries') + ' · ' + fmt.date(opt.date) + ', from ' + opt.time : 'Upload a file to see the price'} style="flex:1 1 320px">
          <div class="row-t gap-8 wrap">
            <${EM.Field} label="Pickup date" error=${dateErr} style="flex:1.3 1 140px"><input type="date" class="input" min=${EM.TODAY} max=${EM.addDays(EM.TODAY, 30)} value=${opt.date} onInput=${(e) => setOpt(Object.assign({}, opt, { date: e.target.value }))} /></${EM.Field}>
            <${EM.Field} label="First pickup" style="flex:1 1 90px"><select class="select" value=${opt.time} onChange=${(e) => setOpt(Object.assign({}, opt, { time: e.target.value }))}>${TIMES.map((t) => html`<option key=${t} value=${t}>${t}</option>`)}</select></${EM.Field}>
          </div>
          <div class="row-t gap-8 wrap">
            <${EM.Field} label="Space pickups" style="flex:1 1 120px"><select class="select" value=${opt.gap} onChange=${(e) => setOpt(Object.assign({}, opt, { gap: e.target.value }))}>${[['0', 'All at once'], ['5', 'Every 5 min'], ['10', 'Every 10 min'], ['15', 'Every 15 min'], ['30', 'Every 30 min']].map(([v, l]) => html`<option key=${v} value=${v}>${l}</option>`)}</select></${EM.Field}>
            <${EM.Field} label="Department" style="flex:1 1 120px"><select class="select" value=${opt.dept} onChange=${(e) => setOpt(Object.assign({}, opt, { dept: e.target.value }))}>${s.departments.map((d) => html`<option key=${d.id} value=${d.id}>${d.name}</option>`)}</select></${EM.Field}>
          </div>
          <div class="summary">
            <div class="srow"><span>Deliveries to book</span><span class="strong">${good.length}</span></div>
            <div class="srow"><span>Pickup</span><span>${mainPickup || '—'}</span></div>
            <div class="srow"><span>Last pickup</span><span>${good.length ? fmt.hm(fmt.toMins(opt.time) + Number(opt.gap) * (good.length - 1)) : '—'}</span></div>
            <div class="srow"><span>Pay with</span><span>Business credit (${s.credit.terms})</span></div>
            <div class="stotal"><span>Estimated total</span><span>${fmt.money(est)}</span></div>
          </div>
          <div class="col gap-4"><span class="tiny muted">Indicative. The final price is confirmed per order.</span>${bad.length > 0 && html`<span class="tiny muted">Rows with errors are skipped. Fix them below, or re-upload them any time.</span>`}</div>
          ${est > MX.creditAvailable() && html`<${EM.Note} tone="danger">This batch is more than your available credit (${fmt.money(MX.creditAvailable())}).</${EM.Note}>`}
          <button type="button" class="btn btn-primary btn-block" disabled=${!good.length || !!dateErr || busy || est > MX.creditAvailable()} onClick=${book}>
            ${busy ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 18)}</span>Booking ${good.length}…` : !file ? 'Upload a file to book' : good.length ? 'Book ' + fmt.plural(good.length, 'delivery', 'deliveries') : 'Fix the rows to book'}</button>
        </${MWX.Section}>
      </div>

      ${file ? html`<${MWX.Section} id="check" flush title="Check rows" badge=${html`<span class="badge grey">${rows.length} rows</span>${h(EM.Pill, { tone: 'ok' }, good.length + ' valid')}${bad.length ? h(EM.Pill, { tone: 'danger' }, fmt.plural(bad.length, 'error')) : null}`}
          sub=${bad.length ? 'Rows with errors are listed first. Click a red cell to fix it.' : 'Every row is ready to book. Click any cell to edit.'}
          right=${html`<${EM.Tabs} kind="seg" value=${view} onChange=${(v) => { setView(v); setPage(0); }} tabs=${[{ id: 'all', label: 'All rows' }, { id: 'errors', label: 'Errors only', count: bad.length }]} />`}>
        <div class="table-wrap"><table class="table">
          <thead><tr><th style="width:52px">Row</th><th>Pickup</th><th>Drop-off</th><th>Postcode</th><th>Recipient</th><th>Vehicle</th><th class="num">Weight</th><th class="num">Price</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>
            ${shown.length === 0 && html`<tr><td colspan="10">${h(EM.Empty, { icon: 'circle-check', title: 'No errors left', sub: 'Every row is ready to book.' })}</td></tr>`}
            ${shown.map((c) => { const r = c.r; const E = c.errors; const msgs = Object.values(E); return html`
              <tr key=${r.id} style=${c.ok ? '' : 'background:#FFFAFA'}>
                <td class="tnum muted">${r.n}</td>
                <td><${Cell} value=${r.pickup} error=${E.pickup} label=${'row ' + r.n + ' pickup'} onSave=${(v) => edit(r.id, 'pickup', v)} /></td>
                <td style="max-width:220px"><${Cell} value=${r.dropoff_name} error=${E.dropoff_name} label=${'row ' + r.n + ' drop-off'} width=${160} onSave=${(v) => edit(r.id, 'dropoff_name', v)} /><span class="sub ellipsis" style="display:block">${c.area ? c.area + ' · ' + MWX.zone(c.area) : r.dropoff_address}</span></td>
                <td><${Cell} value=${r.postal_code} error=${E.postal_code} mono=${true} label=${'row ' + r.n + ' postcode'} width=${80} onSave=${(v) => edit(r.id, 'postal_code', v)} /></td>
                <td><div class="col" style="align-items:flex-start"><${Cell} value=${r.recipient} error=${E.recipient} label=${'row ' + r.n + ' recipient'} width=${120} onSave=${(v) => edit(r.id, 'recipient', v)} />
                  <span class="sub"><${Cell} value=${r.phone} error=${E.phone} mono=${true} label=${'row ' + r.n + ' phone'} width=${120} onSave=${(v) => edit(r.id, 'phone', MWX.normPhone(v))} /></span></div></td>
                <td><${Cell} value=${r.vehicle} error=${E.vehicle} label=${'row ' + r.n + ' vehicle'} width=${110} onSave=${(v) => edit(r.id, 'vehicle', v)} /></td>
                <td class="num"><${Cell} value=${r.weight_kg} display=${r.weight_kg ? fmt.num(Number(r.weight_kg)) + ' kg' : null} error=${E.weight_kg} mono=${true} label=${'row ' + r.n + ' weight in kg'} width=${70} onSave=${(v) => edit(r.id, 'weight_kg', v.replace(/[^\d.]/g, ''))} /></td>
                <td class="num strong">${c.ok && c.price != null ? fmt.money(c.price) : html`<span class="muted" title="Fix the row to see the price">—</span>`}</td>
                <td>${c.ok ? h(EM.Pill, { tone: 'ok' }, 'Ready') : h(EM.Pill, { tone: 'danger' }, msgs.length > 1 ? msgs.length + ' errors' : 'Error')}</td>
                <td style="width:44px"><button type="button" class="icon-btn" style="width:32px;height:32px" aria-label=${'Remove row ' + r.n} onClick=${() => remove(r.id)}>${EM.icon('x', 16)}</button></td>
              </tr>
              ${!c.ok && html`<tr key=${r.id + 'e'} style="background:#FFFAFA"><td></td><td colspan="9" style="height:auto;padding-bottom:10px;padding-top:0">
                <div class="col gap-2">${msgs.map((m, i) => html`<span key=${i} class="err">${EM.icon('circle-alert', 13)}Row ${r.n}: ${m}</span>`)}</div></td></tr>`}`; })}
          </tbody>
        </table></div>
        <div class="tfoot"><span>Showing ${list.length ? pg * PS + 1 : 0}–${Math.min(list.length, pg * PS + PS)} of ${fmt.plural(list.length, 'row')}</span>${pages > 1 && h(EM.Pager, { page: pg, pages, onChange: setPage })}</div>
      </${MWX.Section}>`
      : html`<${MWX.Section} id="how" title="How it works">
        <div class="g-3">
          ${[['file-down', '1. Get the template', 'Download the CSV template. Keep the header row and add one row per delivery.'], ['file-up', '2. Upload and check', 'We check every row: postal codes, phone numbers and whether the vehicle fits the weight.'], ['calendar-check', '3. Book in one go', 'Pick a date and start time. Pickups are spaced out so your loading bay stays clear.']].map(([ic, t, d]) => html`<div key=${t} class="col gap-8">
            <span aria-hidden="true" style="width:40px;height:40px;border-radius:10px;background:var(--paper-alt);display:flex;align-items:center;justify-content:center;color:var(--ink-soft)">${EM.icon(ic, 20)}</span><b class="h3">${t}</b><span class="small muted">${d}</span></div>`)}
        </div>
      </${MWX.Section}>`}
    </${window.MW.Shell}>`;
  }

  EM.screen('/web/bulk-upload', BulkUpload, { code: 'W03', title: 'Bulk upload', flow: 'web', surface: 'web', layout: 'web' });
})();
