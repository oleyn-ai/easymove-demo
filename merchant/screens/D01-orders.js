/* D01 · Orders — status tabs, department and date filters, search, Today / Earlier groups, track and rebook. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const fmt = EM.fmt;
  const MX = window.MX;
  const MA = window.MA;

  const TABS = [{ id: 'ongoing', label: 'Ongoing' }, { id: 'scheduled', label: 'Scheduled' }, { id: 'completed', label: 'Completed' }, { id: 'cancelled', label: 'Cancelled' }];
  const DEPTS = ['All departments', 'Outlets', 'Catering', 'Operations'];
  const RANGES = [
    { id: 'today', label: 'Today', chip: '10 Nov', from: '2026-11-10', to: '2026-11-10' },
    { id: 'week', label: 'Last 7 days', chip: '4–10 Nov', from: '2026-11-04', to: '2026-11-10' },
    { id: 'month', label: 'This month', chip: '1–10 Nov', from: '2026-11-01', to: '2026-11-10' },
    { id: 'oct', label: 'October 2026', chip: 'Oct 2026', from: '2026-10-01', to: '2026-10-31' },
  ];
  const PAGE = 15;
  /* remembered between visits (so coming back from an order keeps your place) */
  const mem = { tab: null, dept: DEPTS[0], range: 'month', q: '', search: false };

  function OrderCard({ o }) {
    const st = MX.status(o);
    const claim = MA.claimOf(o);
    const badge = MA.claimBadge(claim);
    const active = MX.isActive(o);
    const extra = MX.pendingExtra(o);
    const cancelled = o.stage === 'cancelled';
    const price = cancelled ? (o.total ? fmt.money(o.total) : 'No charge') : fmt.money(o.total);
    let act = null;
    if (extra) act = html`<a class="btn btn-tint btn-xs ma-oact" href=${'#/app/orders/' + o.id + '/extra'}>Review charge</a>`;
    else if (o.stage === 'matching') act = html`<a class="btn btn-secondary btn-xs ma-oact" href=${'#/app/book/finding/' + o.id}>View search</a>`;
    else if (active) act = html`<a class="btn btn-primary btn-xs ma-oact" href=${'#/app/orders/' + o.id + '/track'}>${EM.icon('navigation', 14)}Track</a>`;
    else if (o.stage === 'completed' || cancelled) act = html`<button type="button" class="btn btn-secondary btn-xs ma-oact" onClick=${() => MA.rebook(o)}>${EM.icon('rotate-ccw', 14)}Rebook</button>`;
    return html`<div class="ma-ocard">
      <a class="ma-omain" href=${'#/app/orders/' + o.id} aria-label=${'Order ' + o.id + ', ' + st.label}>
        <div class="row between gap-8"><span class="ref" style="font-size:16px;line-height:22px">${o.id}</span><span class=${cancelled && !o.total ? 'small strong muted' : 'price'} style=${cancelled && !o.total ? '' : 'font-size:16px;line-height:22px'}>${price}</span></div>
        <span class="ellipsis" style="font-size:15px;line-height:22px;font-weight:500">${MX.routeLabel(o)}</span>
        <span class="small muted">${MA.when(o)} · ${MX.vehicleLabel(o.vehicle)} · ${o.department}</span>
        ${active || o.stage === 'scheduled' ? html`<span class="tiny" style="color:var(--ink);font-weight:500">${MA.etaLine(o)}</span>` : null}
        <div class="row gap-6 wrap mt-4" style=${act ? 'padding-right:118px' : ''}>
          ${h(EM.Pill, { tone: st.tone, live: active && !extra }, st.label)}
          ${badge && h(EM.Pill, { tone: badge.tone }, badge.label)}
          ${cancelled && o.cancelReason ? html`<span class="tiny muted ellipsis" style="max-width:150px">${o.cancelReason}</span>` : null}
        </div>
      </a>
      ${act}
    </div>`;
  }

  function Orders({ query }) {
    const s = EM.useStore();
    const anyActive = s.orders.some(MX.isActive);
    const [tab, setTabS] = useState(query.tab || mem.tab || (anyActive ? 'ongoing' : 'completed'));
    const [dept, setDeptS] = useState(query.dept && DEPTS.includes(query.dept) ? query.dept : mem.dept);
    const [range, setRangeS] = useState(query.range || mem.range);
    const [q, setQS] = useState(query.q || mem.q);
    const [searching, setSearching] = useState(!!(query.q || mem.search));
    const [shown, setShown] = useState(PAGE);

    const setTab = (t) => { mem.tab = t; setTabS(t); setShown(PAGE); };
    const setDept = (d) => { mem.dept = d; setDeptS(d); setShown(PAGE); };
    const setRange = (r) => { mem.range = r; setRangeS(r); setShown(PAGE); };
    const setQ = (v) => { mem.q = v; setQS(v); setShown(PAGE); };
    const toggleSearch = () => { if (searching) { setQ(''); mem.search = false; setSearching(false); } else { mem.search = true; setSearching(true); } };

    const R = RANGES.find((r) => r.id === range) || RANGES[2];
    const ql = q.trim().toLowerCase();
    const base = s.orders.filter((o) => (dept === DEPTS[0] || o.department === dept) && o.date >= R.from && o.date <= R.to && (!ql || MA.orderText(o).includes(ql)));
    const counts = {}; TABS.forEach((t) => { counts[t.id] = base.filter((o) => MA.tabOf(o) === t.id).length; });
    let list = base.filter((o) => MA.tabOf(o) === tab);
    if (tab === 'scheduled') list = list.slice().sort((a, b) => ((a.scheduledDate || a.date) + a.scheduledAt).localeCompare((b.scheduledDate || b.date) + b.scheduledAt));
    else if (tab === 'completed') list = list.slice().sort((a, b) => (b.date + (b.deliveredAt || b.time)).localeCompare(a.date + (a.deliveredAt || a.time)));
    const today = list.filter((o) => (o.scheduledDate || o.date) === EM.TODAY);
    const earlier = list.filter((o) => (o.scheduledDate || o.date) !== EM.TODAY);
    const total = EM.sum(list, (o) => o.total);

    const pickDept = () => MA.pick({
      title: 'Department', sub: 'Show orders booked for one department',
      value: dept, onPick: setDept,
      options: DEPTS.map((d) => ({ id: d, label: d, sub: d === DEPTS[0] ? fmt.money(MX.monthSpend()) + ' this month' : fmt.money(MX.deptSpend(d)) + ' this month · ' + fmt.plural(s.orders.filter((o) => o.department === d && o.date >= '2026-11-01' && o.stage !== 'cancelled').length, 'order') })),
    });
    const pickRange = () => MA.pick({
      title: 'Date range', value: range, onPick: setRange,
      options: RANGES.map((r) => ({ id: r.id, label: r.label, sub: r.id === 'oct' ? '1–31 Oct · billed on INV-2026-10-0042' : r.chip })),
    });

    const header = html`<header class="scr-top ma-bighd">
      <div class="row between" style="height:44px">
        <h1 class="ma-h1">Orders</h1>
        <button type="button" class="icon-btn round" style="background:var(--paper-alt);width:44px;height:44px" aria-label=${searching ? 'Close search' : 'Search orders'} aria-expanded=${searching} onClick=${toggleSearch}>${EM.icon(searching ? 'x' : 'search', 22)}</button>
      </div>
      ${searching && html`<div class="mt-12">${h(EM.Search, { value: q, onInput: setQ, placeholder: 'Order ID, place, recipient or PO', autoFocus: !q })}</div>`}
      <div class="row gap-8 mt-12" role="group" aria-label="Filters">
        <button type="button" class=${EM.cx('chip', dept !== DEPTS[0] && 'on')} aria-haspopup="dialog" onClick=${pickDept}>${dept}${EM.icon('chevron-down', 16)}</button>
        <button type="button" class=${EM.cx('chip', range !== 'month' && 'on')} aria-haspopup="dialog" onClick=${pickRange}>${EM.icon('calendar', 16)}${R.chip}</button>
        ${(dept !== DEPTS[0] || range !== 'month' || q) && html`<button type="button" class="btn btn-link btn-sm" onClick=${() => { setDept(DEPTS[0]); setRange('month'); setQ(''); }}>Clear</button>`}
      </div>
      <div class="ma-tabs" role="tablist" aria-label="Order status">
        ${TABS.map((t) => html`<button type="button" key=${t.id} role="tab" aria-selected=${tab === t.id} class=${EM.cx('ma-tab', tab === t.id && 'on')} onClick=${() => setTab(t.id)}>${t.label}${(t.id === 'ongoing' || t.id === 'scheduled') && counts[t.id] > 0 ? html`<span class="ma-cnt">${counts[t.id]}</span>` : null}</button>`)}
      </div>
    </header>`;

    const summary = list.length === 0 ? null : tab === 'ongoing' ? fmt.plural(list.length, 'order') + ' in progress'
      : tab === 'scheduled' ? fmt.plural(list.length, 'scheduled order')
      : tab === 'completed' ? fmt.plural(list.length, 'delivery', 'deliveries') + ' · ' + fmt.money(total)
      : fmt.plural(list.length, 'cancelled order') + ' · ' + (total ? fmt.money(total) + ' in fees' : 'no fees charged');

    const emptyMsg = {
      ongoing: ['No deliveries in progress', 'Book a delivery and track it here.'],
      scheduled: ['Nothing scheduled', 'Schedule a pickup for later today or another day.'],
      completed: ['No completed orders', range === 'oct' ? 'October orders are on the October statement, INV-2026-10-0042.' : 'Completed deliveries show here with proof of delivery.'],
      cancelled: ['No cancelled orders', 'Nice. Nothing was cancelled in this period.'],
    }[tab];
    const filtered = q || dept !== DEPTS[0];

    return html`<${EM.Screen} header=${header} tab="orders">
      <div class="col gap-12" role="tabpanel" aria-label=${TABS.find((t) => t.id === tab).label + ' orders'}>
        ${summary && html`<span class="tiny muted">${summary}${dept !== DEPTS[0] ? ' · ' + dept : ''}</span>`}
        ${list.length === 0 && h(EM.Empty, {
          icon: filtered ? 'search-x' : tab === 'cancelled' ? 'circle-check' : 'package-open',
          title: filtered ? 'No orders match' : emptyMsg[0],
          sub: filtered ? 'Try another search, department or date range.' : emptyMsg[1],
          action: filtered ? html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => { setDept(DEPTS[0]); setQ(''); }}>Clear filters</button>`
            : range === 'oct' && tab === 'completed' ? html`<a class="btn btn-secondary btn-sm" href="#/app/billing/invoices">See invoices</a>`
            : tab === 'ongoing' || tab === 'scheduled' ? html`<a class="btn btn-primary btn-sm" href="#/app/book/route">${EM.icon('plus', 16)}Book a delivery</a>` : null,
        })}
        ${today.length > 0 && html`<h2 class="ma-gh">Today</h2>`}
        ${today.map((o) => html`<${OrderCard} key=${o.id} o=${o} />`)}
        ${earlier.length > 0 && html`<h2 class="ma-gh">${tab === 'scheduled' ? 'Later' : 'Earlier'}</h2>`}
        ${earlier.slice(0, shown).map((o) => html`<${OrderCard} key=${o.id} o=${o} />`)}
        ${earlier.length > shown && html`<button type="button" class="btn btn-secondary btn-block" onClick=${() => setShown(shown + PAGE)}>Show more · ${fmt.num(earlier.length - shown)} left</button>`}
        ${list.length > 0 && earlier.length <= shown && html`<span class="tiny muted center-t mt-4">${R.id === 'month' ? 'That\'s everything from 1 to 10 Nov.' : 'End of list.'}</span>`}
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/orders', Orders, { code: 'D01', title: 'Orders', flow: 'account', surface: 'app' });
})();
