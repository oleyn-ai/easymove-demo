/* W04 · Orders — every order with tabs, search (?q=), filters, sort, paging, selection with bulk export / cancel / rebook,
   plus recurring bookings. Row click opens W05. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h } = EM;
  const fmt = EM.fmt;

  const TAB_OF = (o) => (['matching', 'accepted', 'at_pickup', 'picked_up'].includes(o.stage) ? 'active' : o.stage);
  const DATES = [
    { value: 'today', label: 'Today, 10 Nov', match: (o) => o.date === EM.TODAY },
    { value: 'yesterday', label: 'Yesterday, 9 Nov', match: (o) => o.date === EM.addDays(EM.TODAY, -1) },
    { value: '7d', label: 'Last 7 days', match: (o) => EM.daysBetween(o.date, EM.TODAY) < 7 },
    { value: 'month', label: '1–10 Nov 2026', match: (o) => o.date >= '2026-11-01' },
    { value: 'oct', label: 'October 2026', match: (o) => o.date >= '2026-10-01' && o.date < '2026-11-01' },
  ];

  function Recurring() {
    const s = EM.useStore();
    const MWX = window.MWX;
    const rec = s.recurring || [];
    const edit = (r) => EM.modal({ title: 'Edit recurring booking', sub: r.name + ' · ' + r.route, render: (close) => h(RecForm, { r, close }) });
    return html`<${MWX.Section} id="rec" flush title="Recurring bookings" sub="Booked automatically from a template. Each order still shows up above." badge=${html`<span class="badge grey">${rec.filter((r) => r.active).length} on</span>`}
        right=${html`<a class="btn btn-secondary btn-sm" href="#/web/new-order?template=TPL-1">${EM.icon('plus', 16)}New recurring</a>`}>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Booking</th><th>Repeats</th><th>Vehicle</th><th>Department</th><th>Next pickup</th><th class="num">Est. per run</th><th>On</th><th><span class="sr-only">Actions</span></th></tr></thead>
        <tbody>${rec.map((r) => html`<tr key=${r.id}>
          <td><span class="strong">${r.name}</span><span class="sub" style="display:block">${r.route}</span></td>
          <td>${r.days.length === 5 && r.days[0] === 'Mon' && r.days[4] === 'Fri' ? 'Weekdays' : r.days.join(', ')} · ${r.time}</td>
          <td class="nowrap">${window.MX.vehicleLabel(r.vehicle)}</td><td>${r.dept}</td>
          <td class="nowrap">${r.active ? fmt.dayShort(r.next) + ', ' + r.time : html`<span class="muted">Paused</span>`}</td>
          <td class="num">${fmt.money(r.est)}</td>
          <td><${EM.Switch} on=${r.active} label=${undefined} onChange=${(v) => { EM.set((st) => { const x = st.recurring.find((y) => y.id === r.id); x.active = v; }); EM.toast(r.name + (v ? ' resumed' : ' paused'), { tone: v ? 'success' : 'info', sub: v ? 'Next pickup ' + fmt.dayShort(r.next) + ', ' + r.time : 'No orders are booked until you resume' }); }} /></td>
          <td class="num"><${EM.Menu} ariaLabel=${'Actions for ' + r.name} btnClass="btn btn-ghost btn-xs btn-icon" icon="ellipsis" label="" items=${[
            { label: 'Edit schedule', icon: 'pencil', onClick: () => edit(r) },
            { label: 'Book one now', icon: 'zap', onClick: () => EM.go('/web/new-order?template=' + (r.template || 'TPL-1')) },
            '-', { label: 'Delete', icon: 'trash-2', danger: true, onClick: async () => { if (await EM.confirm({ title: 'Delete ' + r.name + '?', message: 'Future orders from this schedule stop. Orders already booked stay.', danger: true, confirmLabel: 'Delete' })) { EM.set((st) => { st.recurring = st.recurring.filter((y) => y.id !== r.id); }); EM.toast('Recurring booking deleted'); } } }]} /></td>
        </tr>`)}
        ${rec.length === 0 && html`<tr><td colspan="8">${h(EM.Empty, { icon: 'repeat', title: 'No recurring bookings', sub: 'Schedule an order and choose Repeat to add one.' })}</td></tr>`}</tbody>
      </table></div>
    </${MWX.Section}>`;
  }
  function RecForm({ r, close }) {
    const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const [days, setDays] = EM.useState(r.days.slice());
    const [time, setTime] = EM.useState(r.time);
    const ok = days.length > 0 && /^\d{2}:\d{2}$/.test(time);
    return html`<div class="modal-bd col gap-16">
      <div class="col gap-8"><span class="label">Repeat on</span><div class="chips">${DAYS.map((d) => html`<${EM.Chip} key=${d} sm on=${days.includes(d)} onClick=${() => setDays(days.includes(d) ? days.filter((x) => x !== d) : DAYS.filter((x) => days.includes(x) || x === d))}>${d}</${EM.Chip}>`)}</div>${!days.length && html`<span class="err">Pick at least one day</span>`}</div>
      <${EM.Field} label="Pickup time"><input type="time" class="input" value=${time} step="900" onInput=${(e) => setTime(e.target.value)} /></${EM.Field}>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!ok} onClick=${() => { EM.set((st) => { const x = st.recurring.find((y) => y.id === r.id); x.days = days; x.time = time; }); close(); EM.toast('Schedule updated', { sub: r.name + ' · ' + days.join(', ') + ' at ' + time }); }}>Save</button></div>`;
  }

  function Orders({ query }) {
    const s = EM.useStore();
    const MX = window.MX, MWX = window.MWX;
    EM.useNow(30000);
    const rows = s.orders.map((o) => Object.assign({}, o, {
      _tab: TAB_OF(o), _route: MWX.routeSub(o), _stops: o.stops.map((x) => x.name + ' ' + (x.recipient || '') + ' ' + (x.address || '')).join(' '),
      _veh: MX.vehicleLabel(o.vehicle), _status: MX.status(o).label, _when: o.date + ' ' + o.time,
    }));
    const people = Array.from(new Set(s.orders.map((o) => o.bookedBy))).sort();
    const exportRows = (list, name) => MWX.download(name || 'kopi-lane-orders-' + EM.TODAY + '.csv', MWX.orderCSV(list), 'text/csv;charset=utf-8', fmt.plural(list.length, 'order') + ' · ' + MWX.orderCSV(list).split('\n')[0].split(',').length + ' columns');

    const bulk = [
      { label: 'Export CSV', icon: 'download', onClick: (sel) => exportRows(sel, 'kopi-lane-orders-selected-' + sel.length + '.csv') },
      { label: 'Rebook', icon: 'repeat', onClick: async (sel, clearSel) => {
        if (sel.length === 1) { MWX.rebook(sel[0]); return; }
        const ok = await EM.confirm({ title: 'Rebook ' + sel.length + ' orders now?', message: 'Each order is booked again with the same route, vehicle, items and department, for pickup now. Total about ' + fmt.money(EM.sum(sel, (o) => (o.quote ? o.quote.total : o.total))) + '.', confirmLabel: 'Book ' + sel.length + ' orders' });
        if (!ok) return;
        const made = sel.map((o) => { const d = MWX.draftFromOrder(o); return MX.placeOrder(d); });
        EM.set((st) => { made.forEach((o) => { const x = st.orders.find((y) => y.id === o.id); if (x) x.web = true; }); });
        clearSel(); EM.toast(fmt.plural(made.length, 'order') + ' booked', { sub: made.map((o) => o.id).join(', ') });
      } },
      { label: 'Cancel', icon: 'circle-x', onClick: async (sel, clearSel) => {
        const can = sel.filter((o) => MX.isActive(o) || o.stage === 'scheduled');
        if (!can.length) { EM.toast('Nothing to cancel', { tone: 'warn', sub: 'Only scheduled and active orders can be cancelled' }); return; }
        const fees = EM.sum(can, (o) => (o.stage === 'matching' || o.stage === 'scheduled' ? 0 : MX.cancelFee(o)));
        const ok = await EM.confirm({ title: 'Cancel ' + fmt.plural(can.length, 'order') + '?', danger: true, confirmLabel: 'Cancel ' + fmt.plural(can.length, 'order'),
          message: can.map((o) => o.id).join(', ') + (sel.length > can.length ? '. ' + (sel.length - can.length) + ' completed or cancelled orders are skipped.' : '.') + (fees ? ' Cancellation fees: ' + fmt.money(fees) + '.' : ' No fees apply.') });
        if (!ok) return;
        can.forEach((o) => MX.cancel(o.id, 'Cancelled in bulk from the web panel'));
        clearSel(); EM.toast(fmt.plural(can.length, 'order') + ' cancelled', { tone: fees ? 'warn' : 'success', sub: fees ? 'Fees ' + fmt.money(fees) + ' on the November statement' : 'No fees charged' });
      } },
    ];

    const cols = [
      { key: 'id', label: 'Order', render: (o) => html`<a class="ref nowrap" style="color:var(--ink)" href=${'#/web/orders/' + o.id}>${o.id}</a><span class="sub nowrap" style="display:block">${o.reference || o.channel || '—'}</span>` },
      { key: '_when', label: 'Booked', render: (o) => html`<span class="nowrap">${fmt.dayShort(o.date)}</span><span class="sub" style="display:block">${o.time}</span>` },
      { key: '_route', label: 'Route', render: (o) => html`<span style="display:block;max-width:210px" class="ellipsis" title=${o.pickup.name + ' → ' + o.stops.map((x) => x.name).join(', ')}>${o._route}</span><span class="sub ellipsis" style="display:block;max-width:210px">${o._veh}${o.km != null ? ' · ' + fmt.km(o.km) : ''}</span>` },
      { key: 'department', label: 'Department', render: (o) => html`<span>${o.department}</span><span class="sub nowrap" style="display:block">by ${o.bookedBy}</span>` },
      { key: '_status', label: 'Status', render: (o) => h(MWX.StatusCell, { o, sub: false }) },
      { key: 'total', label: 'Amount', num: true, render: (o) => html`<span class=${o.stage === 'cancelled' ? 'muted' : 'strong'}>${fmt.money(o.total)}</span>${o.extras && o.extras.some((x) => x.status === 'approved' && x.by !== 'Auto') ? html`<span class="sub" style="display:block">incl. extras</span>` : null}` },
      { key: 'actions', label: html`<span class="sr-only">Actions</span>`, sort: false, render: (o) => html`<div class="row gap-4" style="justify-content:flex-end">
        <a class="btn btn-link btn-xs" style="min-height:28px" href=${'#/web/orders/' + o.id}>View</a>
        <${EM.Menu} ariaLabel=${'More actions for ' + o.id} btnClass="btn btn-ghost btn-xs btn-icon" icon="ellipsis" label="" width=${210} items=${[
          { label: 'Open order', icon: 'external-link', onClick: () => EM.go('/web/orders/' + o.id) },
          { label: 'Rebook', icon: 'repeat', onClick: () => MWX.rebook(o) },
          { label: 'Copy tracking link', icon: 'link', onClick: () => MWX.copy('https://track.easymove.com/' + o.id, 'Tracking link copied', 'track.easymove.com/' + o.id) },
          o.stage === 'completed' && { label: 'Download receipt', icon: 'file-down', onClick: () => MWX.fakeDownload(o.id + '-receipt.pdf', fmt.money(o.total) + ' · ' + fmt.dateMed(o.date)) },
          o.stage === 'completed' && { label: 'Report an issue', icon: 'flag', onClick: () => MWX.reportIssue(o) },
          (MX.isActive(o) || o.stage === 'scheduled') && '-',
          (MX.isActive(o) || o.stage === 'scheduled') && { label: 'Cancel order', icon: 'circle-x', danger: true, onClick: () => MWX.cancelOrder(o) },
        ]} /></div>` },
    ];
    const deptQ = query.dept && s.departments.some((d) => d.id === query.dept) ? query.dept : '';
    const tabs = { key: '_tab', value: ['all', 'active', 'scheduled', 'completed', 'cancelled'].includes(query.tab) ? query.tab : 'all', options: [{ value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'scheduled', label: 'Scheduled' }, { value: 'completed', label: 'Completed' }, { value: 'cancelled', label: 'Cancelled' }] };
    const month = s.orders.filter((o) => o.date >= '2026-11-01');

    return html`<${window.MW.Shell} active="orders">
      <${EM.PageHeader} title="Orders" sub="Every order booked by Kopi Lane, from the app, the web panel and the API."
        actions=${html`<button type="button" class="btn btn-secondary" onClick=${() => exportRows(s.orders)}>${EM.icon('download', 18)}Export CSV</button><a class="btn btn-primary" href="#/web/new-order">${EM.icon('plus', 18)}New order</a>`} />

      <div class="g-4" style="gap:12px">
        ${[['Active now', s.orders.filter(MX.isActive).length, 'active', 'truck'], ['Scheduled', s.orders.filter((o) => o.stage === 'scheduled').length, 'scheduled', 'calendar-clock'], ['Completed this month', month.filter((o) => o.stage === 'completed').length, 'completed', 'package-check'], ['Cancelled this month', month.filter((o) => o.stage === 'cancelled').length, 'cancelled', 'circle-x']].map(([l, n, t, ic]) => html`
          <a key=${t} href=${'#/web/orders?tab=' + t} class="card" style=${'display:flex;align-items:center;gap:12px;padding:12px 14px;color:inherit;' + (tabs.value === t ? 'border-color:var(--ink)' : '')}>
            <span aria-hidden="true" style="width:36px;height:36px;border-radius:10px;background:var(--paper-alt);color:var(--ink-soft);display:flex;align-items:center;justify-content:center">${EM.icon(ic, 18)}</span>
            <span class="col"><span class="tiny muted strong">${l}</span><b class="sora tnum" style="font-size:20px">${n}</b></span></a>`)}
      </div>

      <${EM.DataTable} key=${(query.q || '') + '|' + tabs.value + '|' + deptQ} rows=${rows} columns=${cols} rowKey="id" pageSize=${12} selectable=${true} bulkActions=${bulk}
        tabs=${tabs} initialQuery=${query.q || ''} initialFilters=${deptQ ? { department: deptQ } : {}} initialSort=${{ key: '_when', dir: 'desc' }}
        search=${{ placeholder: 'Reference, place or recipient', keys: ['id', 'reference', '_route', '_stops', 'bookedBy', 'department', '_veh'] }}
        filters=${[
          { key: 'date', label: 'Dates', all: 'Any date', options: DATES.map((d) => ({ value: d.value, label: d.label })), match: (o, v) => (DATES.find((d) => d.value === v) || DATES[3]).match(o) },
          { key: 'department', label: 'Departments', options: s.departments.map((d) => ({ value: d.id, label: d.name })) },
          { key: 'vehicle', label: 'Vehicles', options: Array.from(new Set(s.orders.map((o) => o.vehicle))).map((v) => ({ value: v, label: MX.vehicleLabel(v) })) },
          { key: 'bookedBy', label: 'Booked by', all: 'Anyone', options: people },
        ]}
        onRowClick=${(o) => EM.go('/web/orders/' + o.id)} empty="No orders match" />

      <${Recurring} />
    </${window.MW.Shell}>`;
  }

  EM.screen('/web/orders', Orders, { code: 'W04', title: 'Orders', flow: 'web', surface: 'web', layout: 'web' });
})();
