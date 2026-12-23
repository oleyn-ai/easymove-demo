/* L01 · Dashboard — live KPIs, orders by hour, fulfilment, alerts, zone supply, work queues.
   Reference implementation for admin screens (see shared/KIT.md). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const AD = window.AD;
  const fmt = EM.fmt;

  const HOURS = ['00', '01', '02', '03', '04', '05', '06', '07', '08', '09'];
  const TODAY_BY_HOUR = [24, 12, 8, 8, 14, 58, 126, 282, 424, 328];
  const LAST_TUE = [22, 14, 9, 7, 16, 52, 120, 266, 410, 446];
  const DAYS7 = ['Wed 4', 'Thu 5', 'Fri 6', 'Sat 7', 'Sun 8', 'Mon 9', 'Today'];
  const BY_DAY7 = [1318, 1402, 1466, 988, 702, 1752, 1284];
  const PREV7 = [1260, 1351, 1420, 1004, 690, 1688, 1590];
  const DAYS30 = Array.from({ length: 30 }, (_, i) => fmt.dateShort(EM.addDays(EM.TODAY, i - 29)));
  const BY_DAY30 = DAYS30.map((_, i) => { const d = (i + 2) % 7; return Math.round((d === 4 ? 960 : d === 5 ? 690 : 1340) + ((i * 37) % 120) + i * 4); });
  BY_DAY30[29] = 1284;
  const FULFIL = [95.9, 96.4, 97.1, 96.2, 95.8, 96.5, 96.8];
  const MATCH = [118, 111, 107, 125, 132, 109, 102];

  const PERIODS = {
    today: { orders: 1284, ordersSub: 'Since 00:00 · 64 scheduled later', cancelled: 38, cancelledSub: '21 customer · 11 rider · 6 ops', gmv: 58420, fulfil: 96.8, match: 102, matchP90: 245, onTime: 94.1, onTimePickup: 95.6 },
    '7d': { orders: 8912, ordersSub: 'Wed 4 – Tue 10 Nov · +3.1% vs prior 7 days', cancelled: 241, cancelledSub: '132 customer · 71 rider · 38 ops', gmv: 402880, fulfil: 96.4, match: 111, matchP90: 262, onTime: 93.8, onTimePickup: 95.1 },
    '30d': { orders: 37406, ordersSub: '12 Oct – 10 Nov · +6.8% vs prior 30 days', cancelled: 1012, cancelledSub: '571 customer · 288 rider · 153 ops', gmv: 1688240, fulfil: 96.1, match: 116, matchP90: 271, onTime: 93.5, onTimePickup: 94.9 },
  };
  const ZONES = [
    { zone: 'Central and CBD', key: 'Central', prog: 46, un: 0, job: 64, idle: 28, match: 80, supply: 'Balanced' },
    { zone: 'East', key: 'East', prog: 30, un: 1, job: 46, idle: 30, match: 75, supply: 'Balanced' },
    { zone: 'North-East', key: 'North-East', prog: 26, un: 0, job: 38, idle: 22, match: 98, supply: 'Balanced' },
    { zone: 'North', key: 'North', prog: 16, un: 0, job: 24, idle: 24, match: 62, supply: 'Surplus' },
    { zone: 'West', key: 'West', prog: 28, un: 1, job: 40, idle: 16, match: 151, supply: 'Tight' },
    { zone: 'Jurong and Tuas', key: 'West', prog: 30, un: 4, job: 42, idle: 6, match: 348, supply: 'Short' },
    { zone: 'Changi and airport', key: 'East', prog: 10, un: 1, job: 14, idle: 18, match: 125, supply: 'Balanced' },
  ];
  const supplyTone = (s) => ({ Balanced: 'ok', Surplus: 'info', Tight: 'warn', Short: 'danger' }[s] || 'neutral');

  function Dashboard() {
    const s = EM.useStore();
    const [period, setPeriod] = useState('today');
    const [zone, setZone] = useState('');
    EM.useNow(15000); /* keeps "live as of" ticking */
    const P = PERIODS[period];
    const k = s.kpis;
    const unmatched = s.orders.filter((o) => o.status === 'Matching').length;
    const over5 = s.orders.filter((o) => o.status === 'Matching' && (o.unmatchedMins || 0) > 5).length;
    const delayed = s.orders.filter((o) => o.delayed && !['Delivered', 'Cancelled', 'Failed'].includes(o.status)).length;
    const alertsOpen = s.alerts.length;

    const chart = period === 'today'
      ? h(EM.BarChart, { data: HOURS.map((l, i) => ({ label: l, value: TODAY_BY_HOUR[i], color: i === 9 ? '#9E9E9E' : undefined })), compare: LAST_TUE, compareLabel: 'Last Tuesday', height: 230, ariaLabel: 'Orders by hour today versus last Tuesday' })
      : period === '7d'
        ? h(EM.BarChart, { data: DAYS7.map((l, i) => ({ label: l, value: BY_DAY7[i] })), compare: PREV7, compareLabel: 'Prior 7 days', height: 230, format: (v) => fmt.num(v) })
        : h(EM.BarChart, { data: DAYS30.map((l, i) => ({ label: l, value: BY_DAY30[i] })), height: 230, labelEvery: 5, format: (v) => fmt.num(v) });

    const zones = zone ? ZONES.filter((z) => z.key === zone) : ZONES;
    const alertCounts = [
      ['Unmatched over 5 min', over5, 'danger', '/dispatch'], ['Rider stationary on a job', s.orders.filter((o) => o.stationaryMins).length, 'danger', '/control-tower'],
      ['Waiting over limit', 1, 'warn', '/control-tower'], ['Failed stop', s.orders.filter((o) => o.status === 'Failed').length, 'warn', '/orders?status=Failed'],
      ['Scheduled job dropped', 1, 'warn', '/dispatch'], ['SOS', 0, 'neutral', '/control-tower'],
    ];

    const resolveAlert = async (a) => {
      const note = await EM.confirm({ title: 'Resolve alert', message: a.title, input: { label: 'Resolution note', placeholder: 'What was done?', multiline: true }, confirmLabel: 'Resolve' });
      if (note === false) return;
      EM.set((st) => { st.alerts = st.alerts.filter((x) => x.id !== a.id); });
      AD.log('Resolved alert', a.title, note);
      EM.toast('Alert resolved', { sub: a.title });
    };
    const assignAlert = (a) => {
      EM.set((st) => { const x = st.alerts.find((y) => y.id === a.id); if (x) x.owner = st.me.name; });
      AD.log('Took ownership of alert', a.title);
      EM.toast('Assigned to you', { tone: 'info', sub: a.title });
    };

    return html`<${AD.Shell} active="dashboard">
      <${EM.PageHeader} eyebrow="Live ops" title="Dashboard" sub=${`Tue, 10 Nov 2026 · live as of ${EM.nowHM()} · ${zone ? zone + ' zone' : 'all zones'}, all services`}
        actions=${html`
          <${EM.Tabs} kind="ink" value=${period} onChange=${setPeriod} tabs=${[{ id: 'today', label: 'Today' }, { id: '7d', label: '7 days' }, { id: '30d', label: '30 days' }]} />
          <select class="select" style="width:auto;height:41px" aria-label="Zone" value=${zone} onChange=${(e) => setZone(e.target.value)}>
            <option value="">All zones</option>${['Central', 'East', 'North-East', 'North', 'West'].map((z) => html`<option value=${z}>${z}</option>`)}
          </select>
          <a class="btn btn-secondary" href="#/control-tower">Control tower ${EM.icon('arrow-right', 16)}</a>`} />

      <section aria-label="Key figures" class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(190px,100%),1fr))">
        <${EM.Kpi} label=${period === 'today' ? 'Orders today' : 'Orders'} value=${fmt.num(P.orders)} sub=${P.ordersSub} href="/orders" />
        <${EM.Kpi} label="Active now" value=${fmt.num(k.activeNow)} sub="Matched and in progress" href="/control-tower" />
        <${EM.Kpi} label="Unmatched" value=${unmatched} badge=${over5 ? h(EM.Pill, { tone: 'warn' }, over5 + ' over 5 min') : null} href="/dispatch" sub="Open needs-ops queue" />
        <${EM.Kpi} label="Delayed" value=${delayed} badge=${h(EM.Pill, { tone: 'danger' }, 'Past SLA')} sub="5 at pickup · 7 in transit" href="/control-tower" />
        <${EM.Kpi} label=${period === 'today' ? 'Cancelled today' : 'Cancelled'} value=${fmt.num(P.cancelled)} sub=${P.cancelledSub} />
        <${EM.Kpi} label=${period === 'today' ? 'GMV today' : 'GMV'} value=${fmt.money(P.gmv, { dp: 0 })} sub="Total order value incl. fees" href="/finance" />
        <${EM.Kpi} label="Fulfilment" value=${fmt.pct(P.fulfil)} sub="Target 96.0%" />
        <${EM.Kpi} label="Median time to match" value=${fmt.ms(P.match)} sub=${'90th percentile ' + fmt.ms(P.matchP90)} />
        <${EM.Kpi} label="On-time delivery" value=${fmt.pct(P.onTime)} sub=${'On-time pickup ' + fmt.pct(P.onTimePickup)} />
        <${EM.Kpi} label="Riders online" value=${fmt.num(k.ridersOnline)} href="/control-tower">
          <div class="row gap-2" aria-hidden="true" style="height:8px;border-radius:999px;overflow:hidden;background:#F2F2F2"><span style=${'width:' + (k.ridersOnJob / k.ridersOnline) * 100 + '%;height:100%;background:#1D5FD1'}></span><span style="flex:1;height:100%;background:#1E7F4F"></span></div>
          <span class="ks">${k.ridersOnJob} on a job · ${k.ridersIdle} idle</span>
        </${EM.Kpi}>
      </section>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <section class="card col gap-12" style="flex:2 1 440px">
          <div class="card-hd"><h2 class="h2">${period === 'today' ? 'Orders by hour' : 'Orders by day'}</h2>
            ${period !== '30d' && h(EM.Legend, { items: [{ label: period === 'today' ? 'Today' : 'This week', color: '#212121' }, { label: period === 'today' ? 'Last Tuesday' : 'Prior 7 days', color: '#616161', dashed: true }] })}</div>
          ${chart}
          ${period === 'today' && html`<span class="tiny muted">The 09:00 bar (grey) is still in progress: 328 orders so far.</span>`}
        </section>
        <section class="card col gap-16" style="flex:1 1 260px">
          <h2 class="h2">Fulfilment and time to match</h2>
          <div class="col gap-4"><div class="row between"><span class="small muted">Fulfilment, last 7 days</span><b class="sora">${fmt.pct(FULFIL[6])}</b></div>
            ${h(EM.LineChart, { labels: DAYS7, series: [{ name: 'Fulfilment', values: FULFIL, color: '#212121' }, { name: 'Target', values: FULFIL.map(() => 96), color: '#9E9E9E', dashed: true }], height: 110, yMin: 95, ticks: 2, format: (v) => fmt.pct(v), labelEvery: 3 })}</div>
          <div class="col gap-4"><div class="row between"><span class="small muted">Median time to match</span><b class="sora">${fmt.ms(MATCH[6])}</b></div>
            ${h(EM.LineChart, { labels: DAYS7, series: [{ name: 'Median', values: MATCH }], height: 110, yMin: 90, ticks: 2, format: (v) => fmt.ms(v), labelEvery: 3 })}</div>
        </section>
        <section class="card col gap-12" style="flex:1 1 260px">
          <div class="card-hd"><h2 class="h2">Alerts</h2><span class="tiny muted">${alertsOpen} open · ${s.alerts.filter((a) => !a.owner).length} unowned</span></div>
          <ul class="list" style="margin:0;padding:0;list-style:none">
            ${alertCounts.map(([l, n, tone, href]) => html`<li key=${l}><a class="list-row" href=${'#' + href} style="min-height:44px;padding:8px 0"><span class="grow small">${l}</span><span class=${'pill ' + (n ? tone : 'neutral')}>${n}</span></a></li>`)}
          </ul>
          <a class="btn btn-secondary btn-sm" href="#/dispatch">Open alerts queue</a>
        </section>
      </div>

      <section class="card flush">
        <div class="card-hd pad"><h2 class="h2">Live alerts</h2><span class="row gap-6 tiny muted"><span class="live-dot pulse"></span>Updating live</span></div>
        <div class="col" style="padding:0 16px">
          ${s.alerts.length === 0 && h(EM.Empty, { icon: 'check-check', title: 'No open alerts', sub: 'Everything is running to plan.' })}
          ${s.alerts.map((a) => html`<div key=${a.id} class="list-row" style="gap:14px">
            <span class=${'pill nodot ' + a.tone} style="width:36px;height:36px;padding:0;justify-content:center;border-radius:10px">${EM.icon(a.icon, 18)}</span>
            <a href=${'#' + a.href} class="grow col gap-2" style="color:inherit"><span class="small strong">${a.title}</span><span class="tiny muted">${a.sub}${a.owner ? ' · Owner: ' + a.owner : ''}</span></a>
            <span class="tiny muted nowrap">${a.time}</span>
            ${!a.owner && html`<button type="button" class="btn btn-ghost btn-sm" onClick=${() => assignAlert(a)}>Assign to me</button>`}
            <button type="button" class="btn btn-secondary btn-sm" onClick=${() => resolveAlert(a)}>Resolve</button>
          </div>`)}
        </div>
      </section>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <section class="card flush" style="flex:2 1 520px;overflow:hidden">
          <div class="card-hd pad"><h2 class="h2">Supply and demand by zone</h2><span class="tiny muted">Live · refreshes every 30 s · select a zone to open it in the control tower</span></div>
          <div class="table-wrap"><table class="table">
            <thead><tr><th>Zone</th><th class="num">In progress</th><th class="num">Unmatched</th><th class="num">Riders on a job</th><th class="num">Riders idle</th><th class="num">Median match</th><th>Supply</th></tr></thead>
            <tbody>${zones.map((z) => html`<tr key=${z.zone} class="click" tabindex="0" onClick=${() => EM.go('/control-tower?zone=' + encodeURIComponent(z.key))} onKeyDown=${(e) => e.key === 'Enter' && EM.go('/control-tower?zone=' + encodeURIComponent(z.key))}>
              <td class="strong">${z.zone}</td><td class="num">${z.prog}</td><td class=${'num ' + (z.un > 1 ? 't-danger strong' : '')}>${z.un}</td><td class="num">${z.job}</td><td class="num">${z.idle}</td><td class="num">${fmt.ms(z.match)}</td>
              <td>${h(EM.Pill, { tone: supplyTone(z.supply) }, z.supply)}</td></tr>`)}</tbody>
          </table></div>
        </section>
        <section class="card col gap-4" style="flex:1 1 300px">
          <h2 class="h2 mb-8">Work queues</h2>
          ${(() => {
            const batch = (s.payoutBatches || []).find((b) => b.id === 'PB-2026-W45') || { status: 'Awaiting second approver' };
            const cpf = s.cpfRun || { status: 'Ready for review' };
            const docs = s.compliance && s.compliance.docs ? s.compliance.docs.filter((d) => !/renewed|valid|approved/i.test(d.status)).length : 23;
            const claimsOpen = s.claims ? s.claims.filter((c) => (window.AT && AT.CLAIM_OPEN ? AT.CLAIM_OPEN : ['Submitted', 'Evidence review', 'In review', 'Decision']).includes(c.status)).length : 12;
            const apps = (s.applications || []).filter((a) => /pending|review|new/i.test(a.status || '')).length || 38;
            return [
              ['Rider applications', 'Oldest waiting 3 d 4 h', apps, '/riders/applications', 'Open'],
              ['Documents expiring in 30 days', 'Riders are suspended automatically on expiry', docs, '/compliance', 'Open'],
              ['Open claims', '3 decisions due this week', claimsOpen, '/support', 'Open'],
              ['Payout batch PB-2026-W45', batch.status + ' · release Wed 11 Nov', null, '/finance/payouts/PB-2026-W45', /awaiting/i.test(batch.status) ? 'Approve' : 'View'],
              ['CPF run, October 2026', cpf.status + ' · due Sat 14 Nov', null, '/finance/cpf', /ready for review/i.test(cpf.status) ? 'Review' : 'View'],
            ];
          })().map(([t, sub, n, href, cta]) => html`<div key=${t} class="list-row">
            <div class="grow col gap-2"><span class="small strong">${t}</span><span class="tiny muted">${sub}</span></div>
            ${n != null && html`<b class="sora tnum" style="font-size:18px">${n}</b>`}
            <a class=${'btn btn-sm ' + (cta === 'Open' ? 'btn-ghost' : 'btn-secondary')} href=${'#' + href}>${cta}</a></div>`)}
        </section>
      </div>
    </${AD.Shell}>`;
  }

  EM.screen('/dashboard', Dashboard, { code: 'L01', title: 'Dashboard', flow: 'live' });
})();
