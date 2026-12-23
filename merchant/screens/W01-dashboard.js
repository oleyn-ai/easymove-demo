/* W01 · Dashboard — month-to-date KPIs, active orders, live map, spend by department, credit, quick actions. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const fmt = EM.fmt;

  function LiveMap({ orders }) {
    const MX = window.MX, MWX = window.MWX;
    const road = orders.filter((o) => o.rider && MX.isActive(o)).sort((a, b) => (b.golden ? 1 : 0) - (a.golden ? 1 : 0) || (a.date + a.time).localeCompare(b.date + b.time));
    const [sel, setSel] = useState(0);
    const [f, setF] = useState(0.1);
    const o = road[Math.min(sel, road.length - 1)];
    const key = o ? o.id + o.stage + (o.stopsDone || 0) : '';
    useEffect(() => { setF(0.1); }, [key]);
    EM.useInterval(() => setF((x) => Math.min(0.95, x + 0.015)), 1200);
    EM.useNow(30000);
    const mp = o ? MX.mapProps(o, f) : null;
    const next = o ? (o.stage === 'picked_up' ? MX.nextStop(o).name : o.pickup.name) : '';
    return html`<${window.MWX.Section} id="livemap" title="Live map" style="flex:1 1 300px"
        sub=${fmt.plural(road.length, 'order') + ' on the road · updated ' + EM.nowHM()}
        right=${road.length > 1 && html`<div class="row gap-4">${road.map((x, i) => html`<button type="button" key=${x.id} class=${'btn btn-xs ' + (i === sel ? 'btn-dark' : 'btn-secondary')} onClick=${() => setSel(i)}>${x.id.slice(3)}</button>`)}</div>`}>
      ${o ? html`
        <a href=${'#/web/orders/' + o.id} style="display:block;border-radius:12px;overflow:hidden" aria-label=${'Open ' + o.id + ' on the map'}>
          <${EM.Map} height=${236} fit=${mp.fit} pad=${{ t: 44, r: 30, b: 30, l: 30 }} routes=${mp.routes} pins=${mp.pins} ariaLabel=${'Live position of ' + o.rider.name + ' on ' + o.id} />
        </a>
        <div class="row between gap-12">
          <div class="col gap-2" style="min-width:0"><span class="small strong ellipsis">${o.rider.name} · ${o.rider.plate}</span><span class="tiny muted ellipsis">${o.id} · ${o.stage === 'picked_up' ? 'to ' : o.stage === 'at_pickup' ? 'loading at ' : 'heading to '}${next}</span></div>
          <a class="btn btn-link btn-sm" href=${'#/web/orders/' + o.id}>Open order${EM.icon('arrow-right', 15)}</a>
        </div>`
      : html`<${EM.Empty} icon="map" title="No orders on the road" sub="Riders appear here as soon as they accept." action=${html`<a class="btn btn-secondary btn-sm" href="#/web/new-order">New order</a>`} />`}
    </${window.MWX.Section}>`;
  }

  function Dashboard() {
    const s = EM.useStore();
    const MX = window.MX, MWX = window.MWX;
    EM.useNow(20000);
    const month = MX.monthOrders();
    const spend = MX.monthSpend();
    const n = month.length;
    const depts = s.departments;
    const active = s.orders.filter((o) => MX.isActive(o) || (o.stage === 'scheduled' && (o.scheduledDate || o.date) >= EM.TODAY))
      .sort((a, b) => { const rk = (o) => (o.stage === 'scheduled' ? 1 : 0); return rk(a) - rk(b) || (a.date + a.time).localeCompare(b.date + b.time); });
    const pending = s.orders.filter((o) => MX.pendingExtra(o));
    const unpaid = s.invoices.find((i) => i.status !== 'Paid');
    const latest = s.invoices[0];
    const used = MX.creditUsed();
    const avail = MX.creditAvailable();
    const golden = s.orders.find((o) => o.id === 'EM-482913');
    const deptRows = depts.map((d) => ({ d, v: MX.deptSpend(d.id) }));
    const deptTotal = EM.sum(deptRows, (x) => x.v);

    return html`<${window.MW.Shell} active="dashboard">
      <${EM.PageHeader} title=${MWX.greeting() + ', ' + s.user.first} sub=${s.company.short + ' · ' + fmt.date(EM.TODAY)}
        actions=${html`<a class="btn btn-secondary" href="#/web/bulk-upload">${EM.icon('upload', 18)}Upload CSV</a><a class="btn btn-primary" href="#/web/new-order">${EM.icon('plus', 18)}New order</a>`} />

      ${pending.map((o) => { const x = MX.pendingExtra(o); return html`<div key=${o.id} class="note warn anim-in" style="align-items:center">
        ${EM.icon('hand-coins', 20)}
        <div class="col gap-2 grow"><b>${o.rider ? o.rider.name : 'Your rider'} requests ${fmt.money(x.amount, { sign: true })} on ${o.id}</b><span>${x.label} · requested ${x.requested}. The rider waits for your answer before loading.</span></div>
        <a class="btn btn-sm btn-secondary" href=${'#/web/orders/' + o.id}>Review</a>
        <button type="button" class="btn btn-sm btn-ok" onClick=${() => { MX.approveExtra(o.id); EM.toast('Extra charge approved', { sub: o.id + ' · new total ' + fmt.money(MX.order(o.id).total) }); }}>${EM.icon('check', 16)}Approve ${fmt.money(x.amount)}</button>
      </div>`; })}

      <section aria-labelledby="mtd" class="col gap-12">
        <div class="row-b gap-12 wrap"><h2 class="h2" id="mtd">Month to date</h2><span class="small muted">1–10 Nov 2026</span></div>
        <div class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr))">
          <${EM.Kpi} label="Deliveries" value=${fmt.num(n)} sub=${'Booked across ' + depts.length + ' departments'} badge=${h(MWX.Kico, { icon: 'package' })} href="/web/orders" />
          <${EM.Kpi} label="Spend" value=${fmt.money(spend)} sub="Delivery fares and fees" badge=${h(MWX.Kico, { icon: 'wallet' })} href="/web/billing" />
          <${EM.Kpi} label="On-time" value=${fmt.pct(MX.onTimeRate())} sub="Delivered within the quoted time" badge=${h(MWX.Kico, { icon: 'clock-3' })} href="/web/reports" />
          <${EM.Kpi} label="Average cost" value=${fmt.money(n ? spend / n : 0)} sub="Per delivery, all-in" badge=${h(MWX.Kico, { icon: 'calculator' })} href="/web/reports" />
        </div>
      </section>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${MWX.Section} id="active" title="Active orders" flush style="flex:2 1 600px" badge=${html`<span class="badge grey">${active.length}</span>`}
            right=${html`<a class="btn btn-link btn-sm" href="#/web/orders?tab=active">View all orders${EM.icon('arrow-right', 15)}</a>`}>
          ${active.length ? html`<div class="table-wrap"><table class="table">
            <thead><tr><th>Order</th><th>Status</th><th>Vehicle</th><th>Department</th><th class="num">Amount</th></tr></thead>
            <tbody>${active.map((o) => html`<tr key=${o.id} class="click" tabindex="0" onClick=${() => EM.go('/web/orders/' + o.id)} onKeyDown=${(e) => e.key === 'Enter' && EM.go('/web/orders/' + o.id)}>
              <td style="height:64px"><a class="ref" style="color:var(--ink);font-size:14px" href=${'#/web/orders/' + o.id}>${o.id}</a><span class="sub" style="display:block">${MWX.routeSub(o)}</span></td>
              <td><${MWX.StatusCell} o=${o} /></td>
              <td class="nowrap">${MX.vehicleLabel(o.vehicle)}</td>
              <td>${o.department}</td>
              <td class="num strong">${fmt.money(o.total)}</td></tr>`)}</tbody></table></div>`
          : html`<${EM.Empty} icon="package-check" title="No active orders" sub="Everything booked today has been delivered." action=${html`<a class="btn btn-primary btn-sm" href="#/web/new-order">New order</a>`} />`}
        </${MWX.Section}>
        <${LiveMap} orders=${s.orders} />
      </div>

      <div class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:24px">
        <${MWX.Section} id="spend" title="Spend by department" sub="Month to date, 1–10 Nov" right=${html`<a class="btn btn-link btn-sm" href="#/web/reports">Reports${EM.icon('arrow-right', 15)}</a>`}>
          <div class="col gap-16">
            ${deptRows.slice().sort((a, b) => b.v - a.v).map(({ d, v }) => html`<a key=${d.id} href=${'#/web/orders?dept=' + encodeURIComponent(d.id)} class="col gap-6" style="color:inherit">
              <div class="row between gap-8" style="font-size:14px"><span class="strong">${d.name}</span><span class="tnum">${fmt.money(v)} <span class="muted">· ${deptTotal ? Math.round((v / deptTotal) * 100) : 0}%</span></span></div>
              <${MWX.Bar} value=${v} max=${deptTotal} />
            </a>`)}
          </div>
          <div class="row between" style="border-top:1px solid var(--line);padding-top:12px;font-size:14px"><span class="strong">Total</span><span class="price" style="font-size:16px">${fmt.money(spend)}</span></div>
        </${MWX.Section}>

        <${MWX.Section} id="credit" title="Business credit" badge=${h(EM.Pill, { tone: 'neutral' }, s.credit.terms)} right=${html`<a class="btn btn-link btn-sm" href="#/web/billing">Billing${EM.icon('arrow-right', 15)}</a>`}>
          <div class="col gap-2"><span class="label muted">Available</span><span class="kpi-n">${fmt.money(avail)}</span></div>
          <div class="col gap-6"><${MWX.Bar} value=${used} max=${s.credit.limit} tone=${used / s.credit.limit > 0.9 ? 'danger' : ''} /><span class="tiny muted">${fmt.money(used)} used of ${fmt.money(s.credit.limit)} limit</span></div>
          ${latest && html`<a href="#/web/billing" class="row between gap-12" style="border-top:1px solid var(--line);padding-top:12px;color:inherit">
            <div class="col gap-2"><span class="small strong ref">${latest.id}</span><span class="tiny muted">${fmt.money(latest.amount)} · issued ${fmt.dateMed(latest.issued)}</span></div>
            ${latest.status === 'Paid' ? h(EM.Pill, { tone: 'ok' }, 'Paid · ' + fmt.dateShort(latest.paidOn || EM.TODAY)) : h(EM.Pill, { tone: 'warn' }, 'Unpaid · due ' + fmt.dateShort(latest.due))}
          </a>`}
          ${!unpaid && html`<span class="tiny muted">All invoices are paid. Thank you.</span>`}
        </${MWX.Section}>

        <${MWX.Section} id="quick" title="Quick actions">
          <div class="col gap-8">
            ${[
              { icon: 'repeat', t: 'Rebook', sub: golden ? 'Central Kitchen to 2 outlets' : 'Your last order', onClick: () => (golden ? MWX.rebook(golden) : EM.go('/web/new-order')), arrow: true },
              { icon: 'file-down', t: 'Download October statement', sub: 'PDF · INV-2026-10-0042', onClick: () => MWX.fakeDownload('INV-2026-10-0042.pdf', 'October 2026 statement · ' + fmt.money(7914.55)) },
              { icon: 'user-plus', t: 'Invite a teammate', sub: 'Admin, Manager, Employee or Finance', onClick: () => EM.go('/web/team?invite=1'), arrow: true },
              { icon: 'upload', t: 'Book from a spreadsheet', sub: 'Up to 500 deliveries at once', onClick: () => EM.go('/web/bulk-upload'), arrow: true },
            ].map((a) => html`<button type="button" key=${a.t} class="option-card" style="padding:12px 14px" onClick=${a.onClick}>
              <span aria-hidden="true" style="width:36px;height:36px;border-radius:10px;background:var(--paper-alt);color:var(--ink-soft);display:flex;align-items:center;justify-content:center;flex:none">${EM.icon(a.icon, 18)}</span>
              <span class="col gap-2 grow"><span class="small strong">${a.t}</span><span class="tiny muted">${a.sub}</span></span>
              ${a.arrow ? EM.icon('chevron-right', 18, { color: '#9E9E9E' }) : EM.icon('download', 17, { color: '#9E9E9E' })}
            </button>`)}
          </div>
        </${MWX.Section}>
      </div>
    </${window.MW.Shell}>`;
  }

  EM.screen('/web/dashboard', Dashboard, { code: 'W01', title: 'Dashboard', flow: 'web', surface: 'web', layout: 'web' });
})();
