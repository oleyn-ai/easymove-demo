/* O01 · Orders — every order today: saved views, status tabs, search, filters, sorting, paging, bulk export / flag / cancel. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const AD = window.AD;
  const AO = window.AO;
  const fmt = EM.fmt;

  const STATUS_TABS = ['all', 'Matching', 'Assigned', 'At pickup', 'In transit', 'Scheduled', 'Delivered', 'Cancelled', 'Failed'];
  const VIEWS = [
    { id: 'all', label: 'All today', match: () => true },
    { id: 'needs', label: 'Needs ops', match: (o) => AO.needsOps(o) },
    { id: 'delayed', label: 'Delayed', match: (o) => o.delayed && !AO.isFinal(o) },
    { id: 'waiting', label: 'Waiting over 15 min', match: (o) => (o.flags || []).some((f) => { const m = f.match(/Waiting at pickup (\d+)/); return m && Number(m[1]) > 15; }) },
    { id: 'scheduled', label: 'Scheduled', match: (o) => o.status === 'Scheduled' },
    { id: 'kopi', label: 'Kopi Lane · key account', match: (o) => o.merchantId === 'M-1042', noCount: true },
  ];
  const FLAG_OPTS = [['delayed', 'Delayed'], ['unmatched', 'Unmatched'], ['flagged', 'Flagged for review'], ['adjusted', 'Adjusted or refunded'], ['secured', 'Secured zone']];
  const flagMatch = (o, f) => f === 'delayed' ? o.delayed && !AO.isFinal(o) : f === 'unmatched' ? o.status === 'Matching' : f === 'flagged' ? (o.flags || []).some((x) => /review|complaint|pricing|fraud/i.test(x)) : f === 'adjusted' ? (o.adjustments || []).length > 0 : f === 'secured' ? AO.isSecured(o) : true;
  const EMPTY_F = { zone: '', group: '', account: '', flag: '', merchant: '', created: 'today' };

  function Orders({ query }) {
    const s = EM.useStore();
    EM.useNow(5000);
    const validStatus = (x) => (STATUS_TABS.includes(x) ? x : 'all');
    const [q, setQ] = useState(query.q || '');
    const [f, setF] = useState(Object.assign({}, EMPTY_F, query.zone ? { zone: query.zone } : {}));
    const [status, setStatus] = useState(validStatus(query.status || 'all'));
    const [view, setView] = useState(query.view || 'all');
    useEffect(() => { if (query.q != null) setQ(query.q); }, [query.q]);
    useEffect(() => { if (query.status) setStatus(validStatus(query.status)); }, [query.status]);
    const setFv = (k, v) => setF(Object.assign({}, f, { [k]: v }));

    const custom = (s.ops.savedViews || []).map((v) => Object.assign({ custom: true }, v));
    const viewDef = VIEWS.find((v) => v.id === view);
    const pool = s.orders.filter((o) => (f.created === 'today' ? o.date === EM.TODAY : true));
    const ql = q.trim().toLowerCase();
    const matchQ = (o) => !ql || [o.id, o.merchant, o.bookedBy, o.reference, o.pickup.area, o.pickup.name, o.riderId ? AD.riderName(o.riderId) : '', o.riderId ? (AD.rider(o.riderId) || {}).plate : '', o.riderId ? (AD.rider(o.riderId) || {}).phone : '']
      .concat(o.stops.map((x) => x.area + ' ' + x.recipient + ' ' + x.phone)).some((t) => String(t || '').toLowerCase().includes(ql) || (ql.replace(/\D/g, '').length >= 4 && String(t || '').replace(/\D/g, '').includes(ql.replace(/\D/g, ''))));
    const matchF = (o) => AO.inZone(o.pickup.area, f.zone) && (!f.group || EM.vehicle(o.vehicle).group === f.group) && (!f.account || o.account === f.account) && (!f.flag || flagMatch(o, f.flag)) && (!f.merchant || (f.merchant === 'personal' ? o.account === 'Personal' : o.merchantId === f.merchant));
    const base = pool.filter((o) => (viewDef ? viewDef.match(o) : true) && matchQ(o) && matchF(o));
    const rows = base.filter((o) => status === 'all' || o.status === status);
    const filtered = !!(q || Object.keys(EMPTY_F).some((k) => f[k] !== EMPTY_F[k]) || status !== 'all' || view !== 'all');
    const clearAll = () => { setQ(''); setF(Object.assign({}, EMPTY_F)); setStatus('all'); setView('all'); };

    const applyView = (v) => {
      if (v.custom) { setQ(v.q || ''); setF(Object.assign({}, EMPTY_F, v.f || {})); setStatus(v.status || 'all'); setView('all'); EM.toast('View applied', { tone: 'info', sub: v.name }); return; }
      setView(v.id); if (v.id === 'all') { setStatus('all'); }
    };
    const saveView = async () => {
      const name = await EM.confirm({ title: 'Save current view', message: 'Saves the search, filters and status tab so you can open them in one click.', input: { label: 'View name', placeholder: 'For example: West trucks delayed' }, confirmLabel: 'Save view' });
      if (name === false) return;
      EM.set((st) => { st.ops.savedViews = (st.ops.savedViews || []).concat([{ id: EM.uid('v'), name: name.trim(), q, f: Object.assign({}, f), status }]); });
      EM.toast('View saved', { sub: name.trim() });
    };
    const removeView = (v) => { EM.set((st) => { st.ops.savedViews = st.ops.savedViews.filter((x) => x.id !== v.id); }); EM.toast('View removed', { tone: 'info', sub: v.name }); };

    const exportCsv = (list, label) => {
      if (!list.length) { EM.toast('Nothing to export', { tone: 'warn', sub: 'Change the filters first' }); return; }
      const name = 'easymove-orders-' + EM.TODAY + (label ? '-' + label : '') + '.csv';
      AO.downloadCsv(name, AO.ordersCsv(list));
      AD.log('Exported orders CSV', fmt.plural(list.length, 'order'), name);
      EM.toast('Downloading ' + name, { sub: fmt.plural(list.length, 'order') });
    };
    const bulkFlag = async (sel, clear) => {
      const flag = await EM.confirm({ title: 'Flag ' + fmt.plural(sel.length, 'order'), message: 'Flagged orders show a tag here and on the order page until someone clears it.', input: { type: 'select', label: 'Flag', options: ['Needs review', 'Customer complaint', 'Pricing check', 'Possible fraud'] }, confirmLabel: 'Flag orders' });
      if (flag === false) return;
      EM.set((st) => { sel.forEach((r) => { const o = st.orders.find((x) => x.id === r.id); if (!o.flags.includes(flag)) { o.flags = o.flags.concat([flag]); AO.ev(o, 'Flagged: ' + flag, AO.me() + ' · bulk action'); } }); });
      AD.log('Flagged orders', sel.map((r) => r.id).slice(0, 4).join(', ') + (sel.length > 4 ? ' +' + (sel.length - 4) : ''), flag);
      EM.toast(fmt.plural(sel.length, 'order') + ' flagged', { sub: flag }); clear();
    };
    const bulkCancel = async (sel, clear) => {
      const open = sel.filter((o) => !AO.isFinal(o));
      if (!open.length) { EM.toast('Nothing to cancel', { tone: 'warn', sub: 'Those orders are already delivered, cancelled or failed' }); return; }
      const reason = await EM.confirm({ title: 'Cancel ' + fmt.plural(open.length, 'order') + '?', message: (sel.length > open.length ? (sel.length - open.length) + ' finished orders are skipped. ' : '') + 'Riders are released and customers are told by SMS. Cancellation fees follow the 9-minute rule.', input: { type: 'select', label: 'Reason', options: AO.CANCEL_REASONS.filter((x) => !/Other/.test(x)) }, confirmLabel: 'Cancel orders', danger: true });
      if (reason === false) return;
      open.forEach((o) => AO.doCancel(o.id, reason, AO.cancelFee(o), '', true));
      EM.toast(fmt.plural(open.length, 'order') + ' cancelled', { tone: 'info', sub: reason }); clear();
    };

    const counts = (st) => base.filter((o) => st === 'all' || o.status === st).length;
    const viewCount = (v) => pool.filter(v.match).length;
    const merchOpts = s.merchants.filter((m) => s.orders.some((o) => o.merchantId === m.id)).map((m) => [m.id, m.name]);

    const columns = [
      { key: 'createdMins', label: 'Order · created', sortValue: (o) => (o.date || EM.TODAY) + fmt.hm(o.createdMins) + o.id, render: (o) => html`<div class="col gap-2"><a class="ref small nowrap" href=${'#/orders/' + o.id} style="color:inherit">${o.id}</a><span class="tiny muted nowrap tnum">${o.date !== EM.TODAY ? fmt.dateShort(o.date) + ', ' : ''}${o.created}${o.status === 'Scheduled' ? ' · pickup ' + o.pickupAt : ''}</span>${(o.flags || []).length || (o.adjustments || []).length ? html`<span class="row gap-4">${(o.adjustments || []).length ? html`<span class="tag info" style="height:18px;font-size:10.5px">Adjusted</span>` : null}${(o.flags || []).some((x) => /review|complaint|pricing|fraud/i.test(x)) ? html`<span class="tag red" style="height:18px;font-size:10.5px">Flagged</span>` : null}${AO.isSecured(o) ? html`<span class="tag warn" style="height:18px;font-size:10.5px">Secured</span>` : null}</span>` : null}</div>` },
      { key: 'status', label: 'Status', sortValue: (o) => AD.ORDER_STATUSES.indexOf(o.status), render: (o) => h(AO.StatusPill, { o, sub: o.status === 'In transit' ? AO.statusSub(o) : null }) },
      { key: 'merchant', label: 'Merchant', render: (o) => html`<div class="col gap-2" style="max-width:150px"><span class="small ellipsis">${o.merchant}</span><span class="tiny muted ellipsis">${o.account === 'Business' ? 'Business' + (o.bookedBy ? ' · ' + o.bookedBy : '') : 'Personal account'}</span></div>` },
      { key: 'route', label: 'Route', sortValue: (o) => AO.routeText(o), render: (o) => html`<div class="col gap-2" style="max-width:170px"><span class="small ellipsis">${o.pickup.area} → ${o.stops[0].area}</span><span class="tiny muted">${o.stops.length > 1 ? '+' + fmt.plural(o.stops.length - 1, 'stop') + ' · ' : ''}${fmt.km(o.km)}</span></div>` },
      { key: 'vehicle', label: 'Vehicle', sortValue: (o) => EM.vehicle(o.vehicle).kg, render: (o) => html`<span class="small nowrap">${AO.vehShort(o.vehicle)}</span>` },
      { key: 'rider', label: 'Rider', sortValue: (o) => (o.riderId ? AD.riderName(o.riderId) : 'zzz'), render: (o) => (o.riderId ? html`<a class="small ellipsis" style="color:inherit;display:block;max-width:120px" href=${'#/riders/' + o.riderId}>${AD.riderName(o.riderId)}</a>` : html`<span class="small muted">${o.status === 'Cancelled' ? 'None' : 'Not yet'}</span>`) },
      { key: 'sla', label: 'SLA', sort: false, render: (o) => { const [t, tone] = AO.slaText(o); return html`<span class=${'small ' + (tone === 'neutral' ? 'muted' : 't-' + tone + (tone === 'ok' ? '' : ' strong'))} style="display:inline-block;max-width:150px">${t}</span>`; } },
      { key: 'total', label: 'Amount', num: true, render: (o) => html`<span class="small strong">${fmt.money(o.total)}</span>` },
    ];

    return html`<${AD.Shell} active="orders">
      <${EM.PageHeader} eyebrow="Orders" title="Orders" sub=${`Tue, 10 Nov 2026 · ${fmt.num(s.kpis.ordersToday)} orders today · updated ${EM.nowHM()}`}
        actions=${html`
          <button type="button" class="btn btn-secondary" onClick=${() => exportCsv(rows)}>${EM.icon('download', 18)}Export CSV</button>
          <a class="btn btn-secondary" href="#/dispatch">Dispatch queue <span class="badge">${s.orders.filter((o) => o.status === 'Matching').length}</span></a>`} />

      <div class="ao-chipbar" role="group" aria-label="Saved views">
        ${VIEWS.map((v) => h(EM.Chip, { key: v.id, on: view === v.id, onClick: () => applyView(v) }, v.label + (v.noCount ? '' : ' · ' + (v.id === 'all' ? fmt.num(s.kpis.ordersToday) : viewCount(v)))))}
        ${custom.map((v) => html`<span key=${v.id} class="row gap-2">${h(EM.Chip, { icon: 'bookmark', onClick: () => applyView(v) }, v.name)}<button type="button" class="icon-btn" style="width:30px;height:30px" aria-label=${'Remove view ' + v.name} onClick=${() => removeView(v)}>${EM.icon('x', 14)}</button></span>`)}
        <button type="button" class="btn btn-link btn-sm" onClick=${saveView}>${EM.icon('bookmark-plus', 16)}Save current view</button>
      </div>

      <section class="card ao-filters" aria-label="Filters">
        <${EM.Field} label="Search" class="wide">${h(EM.Search, { value: q, onInput: setQ, placeholder: 'Order ID, phone, plate, merchant or PO reference', sm: true })}</${EM.Field}>
        <${EM.Field} label="Zone"><select class="select sm" value=${f.zone} onChange=${(e) => setFv('zone', e.target.value)}><option value="">All zones</option>${AO.ZONE_OPTS.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Vehicle"><select class="select sm" value=${f.group} onChange=${(e) => setFv('group', e.target.value)}><option value="">All vehicles</option>${AO.GROUPS.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Account"><select class="select sm" value=${f.account} onChange=${(e) => setFv('account', e.target.value)}><option value="">All accounts</option><option value="Business">Business</option><option value="Personal">Personal</option></select></${EM.Field}>
        <${EM.Field} label="Merchant"><select class="select sm" value=${f.merchant} onChange=${(e) => setFv('merchant', e.target.value)}><option value="">All merchants</option><option value="personal">Personal accounts</option>${merchOpts.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Flags"><select class="select sm" value=${f.flag} onChange=${(e) => setFv('flag', e.target.value)}><option value="">Any</option>${FLAG_OPTS.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Created"><select class="select sm" value=${f.created} onChange=${(e) => setFv('created', e.target.value)}><option value="today">Today</option><option value="week">Last 7 days</option></select></${EM.Field}>
        <button type="button" class="btn btn-link btn-sm" style="height:36px" disabled=${!filtered} onClick=${clearAll}>Clear all</button>
      </section>

      <section class="card flush" style="overflow:hidden">
        <div style="padding:0 8px">${h(EM.Tabs, { tabs: STATUS_TABS.map((t) => ({ id: t, label: t === 'all' ? 'All' : t, count: counts(t) })), value: status, onChange: setStatus })}</div>
        <div class="row between wrap gap-8" style="padding:10px 16px;border-bottom:1px solid var(--line)">
          <span class="small muted">Showing ${fmt.num(rows.length)} of ${fmt.num(pool.length)} loaded · ${fmt.num(s.kpis.ordersToday)} orders today${viewDef && view !== 'all' ? ' · view: ' + viewDef.label : ''}</span>
          <span class="tiny muted row gap-6"><span class="live-dot pulse"></span>Live · newest first · select rows for bulk actions</span>
        </div>
        <div class="ao-tbl-in ao-q">
          ${h(EM.DataTable, {
            key: 'dt-' + status + view, columns, rows, pageSize: 12, selectable: true, initialSort: { key: 'createdMins', dir: 'desc' },
            onRowClick: (o) => EM.go('/orders/' + o.id), rowClass: (o) => (AO.needsOps(o) ? 'ao-hot' : ''), empty: 'No orders match',
            bulkActions: [
              { label: 'Export CSV', icon: 'download', onClick: (sel) => exportCsv(sel, 'selected') },
              { label: 'Flag', icon: 'flag', onClick: bulkFlag },
              { label: 'Cancel orders', icon: 'ban', onClick: bulkCancel },
            ],
          })}
        </div>
      </section>
    </${AD.Shell}>`;
  }

  EM.screen('/orders', Orders, { code: 'O01', title: 'Orders', flow: 'orders' });
})();
