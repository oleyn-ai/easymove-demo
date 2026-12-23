/* W08 · Reports and SLA — range presets, KPIs, deliveries per day by department, on-time vs 95% SLA, spend by vehicle,
   top routes, spend by team member, service levels, SLA breaches, CSV export (real download), scheduled email reports.
   Month to date and last 7 days come from live orders; October and 6 months use history consistent with the invoices. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const fmt = EM.fmt;
  const S = () => EM.SERIES;
  const RANGES = [{ id: 'mtd', label: 'Month to date' }, { id: '7d', label: 'Last 7 days' }, { id: 'oct', label: 'October' }, { id: '6m', label: '6 months' }];
  const RANGE_TEXT = { mtd: '1–10 Nov 2026', '7d': '4–10 Nov 2026', oct: '1–31 Oct 2026', '6m': 'Jun–Nov 2026' };
  const days = (from, to) => { const a = []; for (let d = from; d <= to; d = EM.addDays(d, 1)) a.push(d); return a; };
  const lateBy = (o) => 12 + (Number(o.id.slice(3)) % 23);

  /* October history (98 deliveries, S$7,914.55 — matches INV-2026-10-0042) */
  function octHistory(depts) {
    const r = EM.rng(2610);
    const D = days('2026-10-01', '2026-10-31');
    const w = D.map((d) => { const dw = fmt.dow(d); return dw === 'Sun' ? 0.35 : dw === 'Sat' ? 0.5 : 1 + r.float(-0.25, 0.25); });
    const tw = EM.sum(w);
    const totals = { Outlets: 47, Catering: 30, Operations: 21 };
    const per = {};
    Object.keys(totals).forEach((k) => { let left = totals[k]; per[k] = w.map((x, i) => { const v = i === w.length - 1 ? left : Math.min(left, Math.round((x / tw) * totals[k] + r.float(-0.45, 0.45))); left -= v; return Math.max(0, v); }); });
    const late = [3, 14, 22];
    const ontime = D.map((d, i) => { const n = EM.sum(Object.keys(per), (k) => per[k][i]); return n ? (late.includes(i) ? EM.round2(((n - 1) / n) * 100) : 100) : null; });
    return { labels: D.map((d) => fmt.dow(d) + ' ' + Number(d.slice(8))), dates: D, per, ontime, spend: { Outlets: 3728.46, Catering: 2434.95, Operations: 1751.14 }, deliveries: 98, late: 3 };
  }

  function build(range, s) {
    const MX = window.MX;
    const depts = s.departments;
    if (range === 'mtd' || range === '7d') {
      const from = range === 'mtd' ? '2026-11-01' : EM.addDays(EM.TODAY, -6);
      const os = s.orders.filter((o) => o.date >= from && o.date <= EM.TODAY && o.stage !== 'cancelled');
      const D = days(from, EM.TODAY);
      const done = (d) => os.filter((o) => o.date === d && o.stage === 'completed');
      const spend = EM.round2(EM.sum(os, (o) => o.total));
      const veh = EM.groupBy(os, (o) => MX.vehicleLabel(o.vehicle).replace(' (delivery)', ''));
      const routes = EM.groupBy(os, (o) => o.pickup.name.replace(' depot', '') + ' → ' + (o.stops.length > 1 ? o.stops.length + ' outlets' : o.stops[0].name));
      const people = EM.groupBy(os, (o) => o.bookedBy);
      const claims = s.claims.filter((c) => c.opened >= from);
      return {
        labels: D.map((d) => fmt.dow(d) + ' ' + Number(d.slice(8))), dates: D, live: true,
        stack: depts.map((d, i) => ({ name: d.name, color: S()[i % 5], values: D.map((day) => os.filter((o) => o.date === day && o.department === d.id).length) })),
        ontime: D.map((d) => { const c = done(d); return c.length ? EM.round2((c.filter((o) => o.onTime !== false).length / c.length) * 100) : null; }),
        deliveries: os.length, spend, onTime: os.length ? (os.filter((o) => o.onTime !== false).length / os.length) * 100 : 100, avg: os.length ? spend / os.length : 0,
        match: range === 'mtd' ? 84 : 79, claims: claims.length, claimsRate: os.length ? (claims.length / os.length) * 100 : 0, claimIds: claims.map((c) => c.order),
        byVehicle: Object.keys(veh).map((k) => ({ label: k, value: EM.round2(EM.sum(veh[k], (o) => o.total)), n: veh[k].length })).sort((a, b) => b.value - a.value),
        topRoutes: Object.keys(routes).map((k) => ({ label: k, value: routes[k].length, spend: EM.round2(EM.sum(routes[k], (o) => o.total)) })).sort((a, b) => b.value - a.value).slice(0, 6),
        byPerson: Object.keys(people).map((k) => ({ label: k, value: EM.round2(EM.sum(people[k], (o) => o.total)), n: people[k].length })).sort((a, b) => b.value - a.value),
        byDept: depts.map((d) => ({ label: d.name, value: EM.round2(EM.sum(os.filter((o) => o.department === d.id), (o) => o.total)) })),
        breaches: os.filter((o) => o.onTime === false).map((o) => ({ id: o.id, date: o.date, route: window.MWX.routeSub(o), vehicle: MX.vehicleLabel(o.vehicle), dept: o.department, delivered: o.deliveredAt, late: lateBy(o), quoted: fmt.hm(fmt.toMins(o.deliveredAt) - lateBy(o)), total: o.total, real: true })),
        pickupOnTime: range === 'mtd' ? 98.8 : 99.1, wait: range === 'mtd' ? 400 : 372, failed: 0, os,
      };
    }
    if (range === 'oct') {
      const H = octHistory(depts);
      const spend = 7914.55;
      return {
        labels: H.labels, dates: H.dates, labelEvery: 5,
        stack: depts.map((d, i) => ({ name: d.name, color: S()[i % 5], values: H.per[d.id] || H.dates.map(() => 0) })),
        ontime: H.ontime, deliveries: 98, spend, onTime: (95 / 98) * 100, avg: spend / 98, match: 96, claims: 1, claimsRate: (1 / 98) * 100, claimIds: ['EM-479802'],
        byVehicle: [{ label: 'Covered 9ft', value: 3312.6, n: 24 }, { label: 'Covered 7ft', value: 2014.85, n: 18 }, { label: 'Car', value: 1102.45, n: 37 }, { label: 'Open 7ft', value: 1189.05, n: 16 }, { label: 'Covered 12ft', value: 295.6, n: 3 }],
        topRoutes: [{ label: 'Central Kitchen → 2 outlets', value: 21 }, { label: 'Golden Grain flour → Central Kitchen', value: 11 }, { label: 'Central Kitchen → Raffles Place outlet', value: 10 }, { label: 'Sunrise Dairy → Central Kitchen', value: 9 }, { label: 'Central Kitchen → Orchard outlet', value: 8 }, { label: 'Central Kitchen → Paya Lebar office catering', value: 6 }],
        byPerson: [{ label: 'Siti Rahman', value: 3521.4, n: 44 }, { label: 'Hui Min Tan', value: 1987.25, n: 24 }, { label: 'Aisyah Kamal', value: 1204.6, n: 14 }, { label: 'Marcus Tan', value: 801.3, n: 10 }, { label: 'Daniel Wong', value: 400.0, n: 6 }],
        byDept: depts.map((d) => ({ label: d.name, value: H.spend[d.id] || 0 })),
        breaches: [{ id: 'EM-479802', date: '2026-10-21', route: 'Central Kitchen → Marina Bay office event', vehicle: 'Car', dept: 'Catering', delivered: '12:52', late: 42, quoted: '12:10', total: 34.6, credited: 'S$20.00 credited' }, { id: 'EM-479511', date: '2026-10-15', route: 'Central Kitchen → 2 outlets', vehicle: 'Covered 9ft', dept: 'Outlets', delivered: '09:31', late: 14, quoted: '09:17', total: 132.4 }, { id: 'EM-479240', date: '2026-10-04', route: 'Golden Grain flour depot → Central Kitchen', vehicle: 'Open 7ft', dept: 'Operations', delivered: '11:48', late: 19, quoted: '11:29', total: 71.3 }],
        pickupOnTime: 98.0, wait: 452, failed: 1,
      };
    }
    /* 6 months, monthly */
    const MO = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
    const inv = { Jun: 7215.3, Jul: 6988.75, Aug: 7402.1, Sep: 8120.4, Oct: 7914.55 };
    const n = { Jun: 91, Jul: 88, Aug: 93, Sep: 101, Oct: 98 };
    const mtd = build('mtd', s);
    const split = [0.47, 0.31, 0.22];
    const vals = MO.map((m) => (m === 'Nov' ? mtd.deliveries : n[m]));
    const spendM = MO.map((m) => (m === 'Nov' ? mtd.spend : inv[m]));
    const spend = EM.round2(EM.sum(spendM));
    const del = EM.sum(vals);
    return {
      labels: MO.map((m) => m + (m === 'Nov' ? ' (MTD)' : '')), monthly: true,
      stack: depts.map((d, i) => ({ name: d.name, color: S()[i % 5], values: vals.map((v, j) => (MO[j] === 'Nov' ? mtd.stack[i] ? EM.sum(mtd.stack[i].values) : 0 : i === depts.length - 1 ? v - EM.sum(split.slice(0, i), (p) => Math.round(v * p)) : Math.round(v * (split[i] || 0)))) })),
      ontime: [96.7, 97.7, 96.8, 98.0, 96.9, EM.round2(mtd.onTime)], deliveries: del, spend, onTime: 97.2, avg: spend / del, match: 92, claims: 4, claimsRate: (4 / del) * 100, claimIds: [],
      byVehicle: [{ label: 'Covered 9ft', value: 18940.2 }, { label: 'Car', value: 6620.35 }, { label: 'Covered 7ft', value: 10988.4 }, { label: 'Open 7ft', value: 6824.1 }, { label: 'Other', value: spend - 43373.05 }].sort((a, b) => b.value - a.value),
      topRoutes: [{ label: 'Central Kitchen → 2 outlets', value: 128 }, { label: 'Golden Grain flour → Central Kitchen', value: 66 }, { label: 'Central Kitchen → Raffles Place outlet', value: 61 }, { label: 'Sunrise Dairy → Central Kitchen', value: 54 }, { label: 'Central Kitchen → Orchard outlet', value: 47 }, { label: 'Central Kitchen → Bugis outlet', value: 38 }],
      byPerson: [{ label: 'Siti Rahman', value: EM.round2(spend * 0.45), n: Math.round(del * 0.45) }, { label: 'Hui Min Tan', value: EM.round2(spend * 0.24), n: Math.round(del * 0.26) }, { label: 'Aisyah Kamal', value: EM.round2(spend * 0.15), n: Math.round(del * 0.14) }, { label: 'Marcus Tan', value: EM.round2(spend * 0.1), n: Math.round(del * 0.1) }, { label: 'Daniel Wong', value: EM.round2(spend * 0.06), n: Math.round(del * 0.05) }],
      byDept: depts.map((d, i) => ({ label: d.name, value: EM.round2(spend * (split[i] || 0.1)) })),
      breaches: mtd.breaches.concat(build('oct', s).breaches), pickupOnTime: 98.4, wait: 431, failed: 2,
    };
  }

  function ScheduleForm({ close }) {
    const s = EM.useStore();
    const MWX = window.MWX;
    const [f, setF] = useState({ report: 'SLA and spend summary', freq: 'Weekly', day: 'Monday', time: '08:00', to: s.user.email, format: 'PDF' });
    const [tried, setTried] = useState(false);
    const emails = f.to.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
    const err = { to: !emails.length ? 'Add at least one email' : emails.map(MWX.emailError).find(Boolean) ? 'Check the email addresses: ' + emails.filter((e) => MWX.emailError(e)).join(', ') : emails.length > 10 ? 'Up to 10 recipients' : null };
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    const save = () => {
      setTried(true); if (err.to) return;
      EM.set((st) => { st.webSchedules = (st.webSchedules || []).concat([{ id: EM.uid('RS-'), report: f.report, freq: f.freq, day: f.freq === 'Daily' ? '' : f.day, time: f.time, to: emails, format: f.format, active: true }]); });
      close(); EM.toast('Report scheduled', { sub: f.report + ' · ' + f.freq.toLowerCase() + (f.freq === 'Daily' ? '' : ' on ' + f.day) + ' at ' + f.time + ' to ' + fmt.plural(emails.length, 'person', 'people') });
    };
    return html`<div class="modal-bd col gap-14" style="gap:14px">
      <${EM.Field} label="Report"><select class="select" value=${f.report} onChange=${set('report')}>${['SLA and spend summary', 'Orders export', 'Department budgets', 'SLA breaches only'].map((x) => html`<option key=${x} value=${x}>${x}</option>`)}</select></${EM.Field}>
      <div class="row-t gap-12 wrap">
        <${EM.Field} label="Frequency" style="flex:1 1 120px"><select class="select" value=${f.freq} onChange=${set('freq')}>${['Daily', 'Weekly', 'Monthly'].map((x) => html`<option key=${x} value=${x}>${x}</option>`)}</select></${EM.Field}>
        ${f.freq !== 'Daily' && html`<${EM.Field} label=${f.freq === 'Weekly' ? 'Day' : 'Day of month'} style="flex:1 1 120px"><select class="select" value=${f.day} onChange=${set('day')}>${(f.freq === 'Weekly' ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] : ['1st', '15th', 'Last day']).map((x) => html`<option key=${x} value=${x}>${x}</option>`)}</select></${EM.Field}>`}
        <${EM.Field} label="Time" style="flex:1 1 90px"><select class="select" value=${f.time} onChange=${set('time')}>${['06:00', '07:00', '08:00', '09:00', '12:00', '18:00'].map((x) => html`<option key=${x} value=${x}>${x}</option>`)}</select></${EM.Field}>
      </div>
      <${EM.Field} label="Send to" required error=${(tried || f.to.length > 3) && err.to} hint="Separate emails with commas"><textarea class="textarea" style="min-height:60px" value=${f.to} onInput=${set('to')}></textarea></${EM.Field}>
      <div class="col gap-8"><span class="label">Format</span><${EM.Tabs} kind="seg" value=${f.format} onChange=${(v) => setF(Object.assign({}, f, { format: v }))} tabs=${['PDF', 'CSV', 'PDF and CSV']} /></div>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" onClick=${save}>${EM.icon('calendar-clock', 16)}Schedule report</button></div>`;
  }

  function Reports() {
    const s = EM.useStore();
    const MX = window.MX, MWX = window.MWX;
    const [range, setRange] = useState('mtd');
    const R = build(range, s);
    const rt = RANGE_TEXT[range];
    const dTotal = EM.sum(R.byDept, (x) => x.value);
    const exportSummary = () => {
      const rows = R.labels.map((l, i) => [R.monthly ? l : R.dates[i]].concat(R.stack.map((st) => st.values[i] || 0)).concat([EM.sum(R.stack, (st) => st.values[i] || 0), R.ontime[i] == null ? '' : R.ontime[i]]));
      MWX.download('kopi-lane-report-' + range + '.csv', MWX.toCSV([R.monthly ? 'Month' : 'Date'].concat(R.stack.map((st) => st.name + ' deliveries')).concat(['Total deliveries', 'On-time %']), rows), 'text/csv;charset=utf-8', rt + ' · ' + fmt.plural(rows.length, 'row'));
    };
    const exportItems = [
      { label: 'Summary by day (CSV)', icon: 'sheet', onClick: exportSummary },
      R.os && { label: 'All orders in range (CSV)', icon: 'list', onClick: () => MWX.download('kopi-lane-orders-' + range + '.csv', MWX.orderCSV(R.os), 'text/csv;charset=utf-8', fmt.plural(R.os.length, 'order')) },
      { label: 'SLA breaches (CSV)', icon: 'clock-alert', onClick: () => MWX.download('kopi-lane-sla-breaches-' + range + '.csv', MWX.toCSV(['Order', 'Date', 'Route', 'Vehicle', 'Department', 'Quoted by', 'Delivered', 'Late by (min)'], R.breaches.map((b) => [b.id, b.date, b.route, b.vehicle, b.dept, b.quoted, b.delivered, b.late])), 'text/csv;charset=utf-8', fmt.plural(R.breaches.length, 'breach', 'breaches')) },
      '-', { label: 'Full report (PDF)', icon: 'file-text', onClick: () => MWX.fakeDownload('kopi-lane-report-' + range + '.pdf', 'Reports and SLA · ' + rt) },
    ];
    const claimLate = async (b) => {
      const ok = await EM.confirm({ title: 'Claim a late-delivery credit?', message: b.id + ' arrived ' + b.late + ' min after the quoted time. Our SLA gives a credit of S$10.00 for deliveries more than 10 minutes late.', confirmLabel: 'Submit claim' });
      if (!ok) return;
      const id = 'CLM-' + (Math.max(10293, ...s.claims.map((c) => Number(String(c.id).replace(/\D/g, '')) || 0)) + 1);
      EM.set((st) => { st.claims.unshift({ id, order: b.id, type: 'Late delivery', summary: 'Arrived ' + b.late + ' min after the quoted time', detail: 'SLA credit request from Reports.', amount: 10, status: 'Submitted', opened: EM.TODAY, openedAt: EM.nowHM(), decideBy: EM.addDays(EM.TODAY, 3), evidence: ['Trip timeline'], timeline: [[fmt.dayShort(EM.TODAY) + ', ' + EM.nowHM(), 'Claim submitted by ' + st.user.name]] }); });
      EM.toast('Claim ' + id + ' submitted', { sub: 'S$10.00 late-delivery credit · decision by ' + fmt.dayShort(EM.addDays(EM.TODAY, 3)) });
    };
    const claimFor = (id) => s.claims.find((c) => c.order === id && c.type === 'Late delivery');
    const scheds = s.webSchedules || [];

    return html`<${window.MW.Shell} active="reports">
      <${EM.PageHeader} title="Reports and SLA" sub=${'Volume, spend and service levels for ' + s.company.short + ' · ' + rt}
        actions=${html`<${EM.Tabs} kind="ink" value=${range} onChange=${setRange} tabs=${RANGES} />
          <${EM.Menu} label=${html`${EM.icon('download', 18)}Export`} btnClass="btn btn-secondary" width=${240} items=${exportItems} />
          <button type="button" class="btn btn-secondary" onClick=${() => EM.modal({ title: 'Schedule an email report', sub: 'Sent automatically from reports@easymove.com', render: (close) => h(ScheduleForm, { close }) })}>${EM.icon('mail', 18)}Schedule email</button>`} />

      <section aria-label="Key figures" class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(290px,100%),1fr))">
        <${EM.Kpi} label="On-time delivery" value=${fmt.pct(R.onTime)} sub="SLA target 95.0%" badge=${h(EM.Pill, { tone: R.onTime >= 95 ? 'ok' : 'danger' }, R.onTime >= 95 ? 'On track' : 'Below SLA')} />
        <${EM.Kpi} label="Deliveries" value=${fmt.num(R.deliveries)} sub=${range === 'mtd' ? '1–10 Oct: 82' : range === '6m' ? 'About ' + Math.round(R.deliveries / 5.33) + ' a month' : rt} />
        <${EM.Kpi} label="Spend" value=${fmt.money(R.spend, { dp: R.spend >= 10000 ? 0 : 2 })} sub="Fares, extras, fees and GST" />
        <${EM.Kpi} label="Average cost" value=${fmt.money(R.avg)} sub="Per delivery, all-in" />
        <${EM.Kpi} label="Avg time to match" value=${fmt.ms(R.match)} sub="Booking to rider accepted" />
        <${EM.Kpi} label="Claims rate" value=${fmt.pct(R.claimsRate)} sub=${fmt.plural(R.claims, 'claim') + ' · damage and lateness'} />
      </section>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${MWX.Section} id="perday" title=${R.monthly ? 'Deliveries per month' : 'Deliveries per day'} sub=${fmt.plural(R.deliveries, 'delivery', 'deliveries') + ' · ' + rt + ' · by department'} style="flex:2 1 520px"
            right=${h(EM.Legend, { items: R.stack.map((x) => ({ label: x.name, color: x.color })) })}>
          ${h(EM.BarChart, { labels: R.labels, stack: R.stack, height: 250, labelEvery: R.labelEvery, format: (v) => fmt.num(v), ariaLabel: 'Stacked bar chart of deliveries by department, ' + rt })}
          ${R.live && html`<span class="tiny muted">${range === 'mtd' ? 'Tue 10 is today, so far.' : 'Includes today so far.'} Hover a bar for the split by department.</span>`}
        </${MWX.Section}>
        <${MWX.Section} id="byveh" title="Spend by vehicle" sub=${rt} style="flex:1 1 400px">
          ${h(EM.Donut, { data: R.byVehicle.slice(0, 5).map((x, i) => ({ label: x.label, value: x.value, color: S()[i % 5] })), center: fmt.money(R.spend, { dp: 0 }), sub: 'total spend', format: (v) => fmt.money(v, { dp: 0 }), size: 150 })}
        </${MWX.Section}>
      </div>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${MWX.Section} id="trend" title="On-time trend" sub=${'Share of deliveries on or before the quoted ETA · ' + rt} style="flex:2 1 560px"
            right=${h(EM.Legend, { items: [{ label: 'On-time delivery', color: '#212121', line: true }, { label: 'SLA target 95%', color: '#9E9E9E', dashed: true }] })}>
          ${h(EM.LineChart, { labels: R.labels, series: [{ name: 'On-time', values: R.ontime, color: '#212121' }, { name: 'SLA target', values: R.labels.map(() => 95), color: '#9E9E9E', dashed: true }], height: 220, yMin: 85, ticks: 3, format: (v) => fmt.pct(v), labelEvery: R.labelEvery, ariaLabel: 'On-time delivery against the 95% target' })}
          <span class="tiny muted">${R.breaches.length ? fmt.plural(R.breaches.length, 'late delivery', 'late deliveries') + ' in this period. See the breaches below.' : 'No late deliveries in this period.'}</span>
        </${MWX.Section}>
        <${MWX.Section} id="sla" title="Service levels" sub=${'Measured on every delivery · ' + rt} style="flex:1 1 320px">
          <div class="col">
            ${[['On-time pickup', fmt.pct(R.pickupOnTime), 'Rider at pickup by the booked time', R.pickupOnTime >= 95 ? ['ok', 'On track'] : ['danger', 'Below SLA']],
              ['On-time delivery', fmt.pct(R.onTime), 'Delivered by the quoted ETA', R.onTime >= 95 ? ['ok', 'On track'] : ['danger', 'Below SLA']],
              ['Failed deliveries', String(R.failed), R.failed ? fmt.pct((R.failed / R.deliveries) * 100) + ' of deliveries' : 'None in this period', R.failed ? ['warn', 'Needs review'] : ['ok', 'None']],
              ['Damage rate', fmt.pct(R.claimsRate), fmt.plural(R.claims, 'claim') + (R.claimIds.length ? ', ' + R.claimIds.join(', ') : ''), R.claims ? ['warn', 'Claim in review'] : ['ok', 'None']],
              ['Average wait at pickup', fmt.ms(R.wait).replace(' m ', ' min ').replace(/ s$/, ' s'), 'The first 10 min are free', ['ok', 'Within free time']]].map(([l, v, sub, [tone, pl]]) => html`<div key=${l} class="row gap-12" style="padding:10px 0;border-bottom:1px solid var(--line-soft)">
                <span class="col gap-2 grow"><span class="small strong">${l}</span><span class="tiny muted">${sub}</span></span><b class="sora tnum" style="font-size:16px">${v}</b>${h(EM.Pill, { tone }, pl)}</div>`)}
          </div>
        </${MWX.Section}>
      </div>

      <div class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));gap:24px">
        <${MWX.Section} id="routes" title="Top routes" sub=${'By number of deliveries · ' + rt}>
          <div class="col gap-12">${R.topRoutes.map((x, i) => html`<div key=${x.label} class="col gap-6">
            <div class="row between gap-8 small"><span class="ellipsis" title=${x.label}><span class="muted tnum">${i + 1}.</span> ${x.label}</span><b class="tnum">${fmt.plural(x.value, 'trip')}</b></div>
            <${MWX.Bar} value=${x.value} max=${R.topRoutes[0].value} height=${6} /></div>`)}</div>
        </${MWX.Section}>
        <${MWX.Section} id="byperson" title="Spend by team member" sub=${'Orders booked · ' + rt}>
          ${h(EM.HBars, { data: R.byPerson.slice(0, 6).map((x) => ({ label: x.label, sub: x.n ? fmt.num(x.n) : null, value: x.value })), format: (v) => fmt.money(v, { dp: 0 }) })}
        </${MWX.Section}>
        <${MWX.Section} id="bydept" title="Spend by department" sub=${rt}>
          <div class="col gap-14" style="gap:14px">${R.byDept.map((d) => html`<div key=${d.label} class="col gap-6"><div class="row between small"><span class="strong">${d.label}</span><span class="tnum">${fmt.money(d.value)} <span class="muted">· ${dTotal ? Math.round((d.value / dTotal) * 100) : 0}%</span></span></div><${MWX.Bar} value=${d.value} max=${dTotal} /></div>`)}</div>
          <div class="row between" style="border-top:1px solid var(--line);padding-top:10px"><span class="strong small">Total</span><span class="price">${fmt.money(dTotal)}</span></div>
        </${MWX.Section}>
      </div>

      <${MWX.Section} id="breaches" flush title="SLA breaches" sub=${'Deliveries that arrived after the quoted ETA · ' + rt} badge=${html`<span class=${'badge ' + (R.breaches.length ? '' : 'grey')}>${R.breaches.length}</span>`}>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Order</th><th>Date</th><th>Route</th><th>Vehicle</th><th>Department</th><th class="num">Quoted by</th><th class="num">Delivered</th><th class="num">Late by</th><th>Credit</th></tr></thead>
          <tbody>${R.breaches.map((b) => { const c = claimFor(b.id); return html`<tr key=${b.id} class=${b.real ? 'click' : ''} onClick=${(e) => { if (b.real && !e.target.closest('button')) EM.go('/web/orders/' + b.id); }}>
            <td>${b.real ? html`<a class="ref" href=${'#/web/orders/' + b.id}>${b.id}</a>` : html`<span class="ref">${b.id}</span>`}</td><td class="nowrap">${fmt.dayShort(b.date)}</td><td>${b.route}</td><td class="nowrap">${b.vehicle}</td><td>${b.dept}</td>
            <td class="num">${b.quoted}</td><td class="num">${b.delivered}</td><td class="num"><span class="t-danger strong">${b.late} min</span></td>
            <td>${b.credited ? h(EM.Pill, { tone: 'ok' }, b.credited) : c ? h(EM.Status, { s: c.status }) : html`<button type="button" class="btn btn-secondary btn-xs" onClick=${() => claimLate(b)}>Claim S$10 credit</button>`}</td></tr>`; })}
            ${R.breaches.length === 0 && html`<tr><td colspan="9">${h(EM.Empty, { icon: 'badge-check', title: 'No SLA breaches', sub: 'Every delivery arrived on time.' })}</td></tr>`}</tbody>
        </table></div>
      </${MWX.Section}>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${MWX.Section} id="sched" title="Scheduled email reports" sub="Sent from reports@easymove.com" style="flex:2 1 480px"
            right=${html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => EM.modal({ title: 'Schedule an email report', sub: 'Sent automatically from reports@easymove.com', render: (close) => h(ScheduleForm, { close }) })}>${EM.icon('plus', 16)}New schedule</button>`}>
          <div class="col">${scheds.map((r) => html`<div key=${r.id} class="list-row">
            <span class="ico">${EM.icon('mail', 18)}</span>
            <span class="col gap-2 grow" style="min-width:0"><span class="small strong">${r.report} · ${r.format}</span><span class="tiny muted ellipsis">${r.freq}${r.day ? ' on ' + r.day : ''} at ${r.time} · ${r.to.join(', ')}</span></span>
            <button type="button" class="btn btn-ghost btn-xs" onClick=${() => EM.toast('Test report sent', { sub: r.report + ' to ' + r.to.join(', ') })}>Send now</button>
            <${EM.Switch} on=${r.active} onChange=${(v) => { EM.set((st) => { st.webSchedules.find((x) => x.id === r.id).active = v; }); EM.toast(v ? 'Schedule resumed' : 'Schedule paused', { tone: 'info' }); }} />
            <button type="button" class="icon-btn" style="width:32px;height:32px" aria-label=${'Delete schedule ' + r.report} onClick=${async () => { if (await EM.confirm({ title: 'Delete this schedule?', message: r.report + ' stops being sent.', danger: true, confirmLabel: 'Delete' })) { EM.set((st) => { st.webSchedules = st.webSchedules.filter((x) => x.id !== r.id); }); EM.toast('Schedule deleted'); } }}>${EM.icon('trash-2', 16)}</button>
          </div>`)}
          ${scheds.length === 0 && h(EM.Empty, { icon: 'mail', title: 'No scheduled reports', sub: 'Get a weekly SLA summary in your inbox.' })}</div>
        </${MWX.Section}>
        <a href="#/web/developers" class="card" style="flex:1 1 300px;display:flex;align-items:center;gap:14px;color:inherit">
          <span aria-hidden="true" style="width:44px;height:44px;border-radius:12px;background:var(--ink);color:#fff;display:flex;align-items:center;justify-content:center;flex:none">${EM.icon('code-xml', 22)}</span>
          <span class="col gap-2 grow"><span class="small strong">Pull these numbers into your own systems</span><span class="tiny muted">Order data and live status through the EasyMove API and webhooks</span></span>
          <span class="btn btn-link btn-sm">Developers${EM.icon('arrow-right', 15)}</span>
        </a>
      </div>
    </${window.MW.Shell}>`;
  }

  EM.screen('/web/reports', Reports, { code: 'W08', title: 'Reports and SLA', flow: 'web', surface: 'web', layout: 'web' });
})();
