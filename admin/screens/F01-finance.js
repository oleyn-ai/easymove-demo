/* F01 · Finance overview — month-to-date KPIs, GMV vs net revenue, receivables ageing, vehicle and payment mix,
   upcoming money events, rider payables, reconciliation (with a simulated run + exception), GST summary, journal export. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const AF = window.AF;
  const fmt = EM.fmt;
  const F = AF.FIN;
  const COMM_BY_GROUP = [['Light delivery', 61685.12, 17.5], ['Open truck', 75662.59, 14.6], ['Covered truck', 115364.64, 13.9], ['Trailer', 24759.95, 10.0]];
  const AGE_COL = ['#BDBDBD', '#9E9E9E', '#616161', '#212121'];
  const k = (v) => 'S$' + (v / 1000).toFixed(1) + 'k';

  function Finance() {
    const s = EM.useStore();
    const b45 = AF.batch(s, 'PB-2026-W45');
    const T = AF.batchTotals(AF.batchLines(b45));
    const cpf = s.cpfRun;
    const coupons = EM.sum(s.promotions, (p) => p.spentNov || 0);
    const promo = AF.r2(coupons + F.promoCredits);
    const payables = AF.r2(T.net + F.w46);
    const rec = s.recon.current;
    const recOk = rec.rows.every((r) => r[3] === 'Matched');
    const best = F.gmvDays.indexOf(Math.max(...F.gmvDays));

    const exportJournal = () => {
      const tot = EM.sum(F.gmvDays); const rows = [['Date', 'Orders', 'GMV', 'Commission', 'Platform fees', 'GST on platform fees', 'Net revenue']];
      let left = F.orders;
      F.dates.forEach((d, i) => {
        const o = i === F.dates.length - 1 ? left : Math.round((F.orders * F.gmvDays[i]) / tot); left -= o;
        const fee = o * 0.5;
        rows.push([d, o, F.gmvDays[i].toFixed(2), (F.netDays[i] - fee).toFixed(2), fee.toFixed(2), (fee * 0.09).toFixed(2), F.netDays[i].toFixed(2)]);
      });
      rows.push(['Total', F.orders, F.gmv.toFixed(2), F.commission.toFixed(2), F.platformFees.toFixed(2), F.gst.toFixed(2), F.net.toFixed(2)]);
      AF.download('easymove-journal-2026-11-01-to-09.csv', AF.csv(rows));
      AF.log('Exported finance journal', 'November 2026 to date', '1–9 Nov · ' + fmt.money(F.gmv) + ' GMV');
    };

    return html`<${window.AD.Shell} active="finance-overview">
      <${EM.PageHeader} eyebrow="Finance" title="Finance overview" sub="November 2026 to date (1–9 Nov, books closed daily) · SGD"
        actions=${html`
          <button type="button" class="btn btn-secondary" onClick=${exportJournal}>${EM.icon('download', 18)}Export journal</button>
          <button type="button" class="btn btn-secondary" onClick=${runRecon}>${EM.icon('refresh-cw', 18)}Run reconciliation</button>
          <a class="btn btn-secondary" href="#/finance/invoices">${EM.icon('file-text', 18)}Invoices</a>`} />

      <section aria-label="Month-to-date figures" class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))">
        <${EM.Kpi} label="GMV" value=${fmt.money(F.gmv)} sub=${'Total order value incl. fees · ' + fmt.num(F.orders) + ' orders'} />
        <${EM.Kpi} label="Net revenue" value=${fmt.money(F.net)} sub="Commission + platform fees" badge=${h(EM.Pill, { tone: 'neutral', dot: false }, 'Take rate ' + fmt.pct((F.net / F.gmv) * 100))} />
        <${EM.Kpi} label="Platform fees" value=${fmt.money(F.platformFees)} sub=${'GST collected ' + fmt.money(F.gst) + ' · 9% on the S$0.50 fee'} />
        <${EM.Kpi} label="Refunds" value=${fmt.money(F.refunds)} sub=${fmt.pct((F.refunds / F.gmv) * 100, 2) + ' of GMV'} href="/support" />
        <${EM.Kpi} label="Promotion cost" value=${fmt.money(promo)} sub=${'Coupons ' + fmt.money(coupons) + ' · credits ' + fmt.money(F.promoCredits)} href="/pricing/promotions" />
        <${EM.Kpi} label="Receivables" value=${fmt.money(F.receivables)} sub="888 business accounts · 3 on credit hold" href="/finance/invoices" />
        <${EM.Kpi} label="Rider payables" value=${fmt.money(payables)} sub=${'W45 batch ' + (b45.status === 'Paid' ? 'paid' : 'release Wed 11 Nov') + ' + W46 accruing'} href="/finance/payouts/PB-2026-W45" />
        <${EM.Kpi} label="CPF payable" value=${fmt.money(F.cpf)} sub=${'October · due Sat 14 Nov'} badge=${h(EM.Status, { s: cpf.status })} href="/finance/cpf" />
      </section>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <section class="card col gap-12" aria-labelledby="gmv-h" style="flex:3 1 520px;min-width:0">
          <div class="card-hd"><div class="col gap-2"><h2 class="h2" id="gmv-h">Daily GMV and net revenue</h2><span class="tiny muted">Sun 1 to Mon 9 Nov · closed days only</span></div>
            ${h(EM.Legend, { items: [{ label: 'GMV', color: EM.SERIES[0], line: true }, { label: 'Net revenue', color: EM.SERIES[1], line: true }] })}</div>
          ${h(EM.LineChart, { labels: F.days, series: [{ name: 'GMV', values: F.gmvDays, color: EM.SERIES[0] }, { name: 'Net revenue', values: F.netDays, color: EM.SERIES[1] }], height: 240, format: (v) => fmt.money(v, { dp: 0 }), ariaLabel: 'Daily GMV and net revenue, 1 to 9 November 2026' })}
          <div class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr))">
            <div class="col gap-2"><span class="tiny muted">Best day</span><b class="small">${F.days[best]} Nov · ${k(F.gmvDays[best])}</b></div>
            <div class="col gap-2"><span class="tiny muted">Weekday average</span><b class="small">${k(EM.sum([1, 2, 3, 4, 5, 8].map((i) => F.gmvDays[i])) / 6)}</b></div>
            <div class="col gap-2"><span class="tiny muted">Weekend average</span><b class="small">${k(EM.sum([0, 6, 7].map((i) => F.gmvDays[i])) / 3)}</b></div>
            <div class="col gap-2"><span class="tiny muted">Take rate range</span><b class="small">${fmt.pct(Math.min(...F.netDays.map((n, i) => (n / F.gmvDays[i]) * 100)), 2)} – ${fmt.pct(Math.max(...F.netDays.map((n, i) => (n / F.gmvDays[i]) * 100)), 2)}</b></div>
          </div>
        </section>
        <section class="card col gap-12" aria-labelledby="ar-h" style="flex:2 1 380px;min-width:0">
          <div class="card-hd"><h2 class="h2" id="ar-h">Receivables ageing</h2><b class="price" style="font-size:18px">${fmt.money(F.receivables)}</b></div>
          <span class="tiny muted">Business accounts on credit · by invoice age · Net 30 terms</span>
          <${AF.Bar} parts=${F.ageing.map((a, i) => [a[3], AGE_COL[i]])} />
          <div class="table-wrap"><table class="table compact">
            <thead><tr><th>Age</th><th class="num">Accounts</th><th class="num">Amount</th><th class="num">Share</th></tr></thead>
            <tbody>${F.ageing.map((a, i) => html`<tr key=${a[0]}><td><span class="row gap-8"><span class="af-sw" style=${'background:' + AGE_COL[i]}></span>${a[0]}</span></td><td class="num">${a[1]}</td><td class="num">${fmt.money(a[2])}</td><td class="num">${a[3]}%</td></tr>`)}
              <tr class="af-total"><td>Total</td><td class="num">888</td><td class="num" style="color:var(--red-deep)">${fmt.money(F.receivables)}</td><td class="num">100%</td></tr></tbody></table></div>
          <div class="row between gap-8 wrap note warn" style="align-items:center"><span class="row gap-8">${EM.icon('triangle-alert', 16)}3 accounts are on credit hold</span><a class="btn btn-link btn-sm" href="#/finance/invoices">View invoices</a></div>
        </section>
      </div>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <section class="card col gap-12" style="flex:1 1 300px;min-width:0">
          <div class="card-hd"><h2 class="h2">GMV by vehicle group</h2><span class="tiny muted">1–9 Nov</span></div>
          ${h(EM.BarChart, { data: F.byGroup.map(([l, v]) => ({ label: l.replace(' delivery', '').replace(' truck', ''), value: v })), height: 210, valueLabel: 'all', format: (v) => k(v), ariaLabel: 'GMV by vehicle group' })}
          <span class="tiny muted">Covered trucks carry ${fmt.pct((F.byGroup[2][1] / F.gmv) * 100)} of GMV this month.</span>
        </section>
        <section class="card col gap-12" style="flex:1.3 1 360px;min-width:0">
          <div class="card-hd"><h2 class="h2">Payment mix</h2><span class="tiny muted">Share of GMV</span></div>
          ${h(EM.Donut, { data: F.pay.map(([l, v], i) => ({ label: l, value: v, color: EM.SERIES[i] })), center: fmt.pct((F.pay[0][1] / F.gmv) * 100, 0), sub: 'on credit', format: (v) => 'S$' + fmt.compact(v), size: 124 })}
          <span class="tiny muted">Business credit is billed on monthly statements (Net 15 to Net 45). Card and PayNow settle daily.</span>
        </section>
        <${Upcoming} b45=${b45} T=${T} cpf=${cpf} />
      </div>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <section class="card col gap-12" aria-labelledby="pay-h" style="flex:1 1 440px;min-width:0">
          <div class="card-hd"><h2 class="h2" id="pay-h">Payables to riders</h2><span class="tiny muted">Week closes Sun 23:59 · paid the next Wed</span></div>
          <div class="row between gap-12 wrap"><span class="col gap-2"><span class="small strong">Owed to riders now</span><span class="tiny muted">W45 batch + W46 accruing</span></span><b class="price" style="font-size:22px">${fmt.money(payables)}</b></div>
          <ul class="list" style="margin:0;padding:0;list-style:none">
            <li><a class="list-row" href="#/finance/payouts/PB-2026-W45"><span class="grow col gap-2"><span class="small strong">PB-2026-W45 · 2–8 Nov</span><span class="tiny muted">${fmt.num(T.riders)} riders · release Wed 11 Nov</span></span><span class="col gap-4" style="align-items:flex-end"><b class="tnum small">${fmt.money(T.net)}</b>${h(EM.Status, { s: b45.status })}</span></a></li>
            <li class="list-row"><span class="grow col gap-2"><span class="small strong">Accruing W46 · 9–10 Nov</span><span class="tiny muted">1,512 riders · closes Sun 15 Nov 23:59</span></span><span class="col gap-4" style="align-items:flex-end"><b class="tnum small">${fmt.money(F.w46)}</b>${h(EM.Pill, { tone: 'info' }, 'Accruing')}</span></li>
            <li><a class="list-row" href="#/finance/payouts/PB-2026-W45?tab=hold"><span class="grow col gap-2"><span class="small strong">On hold</span><span class="tiny muted">${T.held ? T.held + ' ' + (T.held === 1 ? 'rider' : 'riders') + ' · bank details failed · part of W45' : 'No riders on hold in W45'}</span></span><span class="col gap-4" style="align-items:flex-end"><b class="tnum small">${fmt.money(T.heldAmt)}</b>${h(EM.Pill, { tone: T.held ? 'danger' : 'ok' }, T.held ? 'On hold' : 'Cleared')}</span></a></li>
            <li><a class="list-row" href="#/finance/cpf"><span class="grow col gap-2"><span class="small strong">CPF payable · October</span><span class="tiny muted">Worker ${fmt.money(cpf.worker)} + operator ${fmt.money(cpf.operator)} · due Sat 14 Nov</span></span><span class="col gap-4" style="align-items:flex-end"><b class="tnum small">${fmt.money(F.cpf)}</b>${h(EM.Status, { s: cpf.status })}</span></a></li>
          </ul>
        </section>
        <section class="card col gap-12" aria-labelledby="rec-h" style="flex:1 1 520px;min-width:0">
          <div class="card-hd"><h2 class="h2" id="rec-h">Reconciliation · ${rec.label}</h2>${h(EM.Pill, { tone: recOk ? 'ok' : 'warn' }, recOk ? 'All matched' : rec.exceptions.filter((x) => !x.resolved).length + ' exception')}</div>
          <span class="tiny muted">Gateway and ledger totals checked against the bank statement</span>
          <div class="table-wrap"><table class="table compact">
            <thead><tr><th>Source</th><th class="num">Gateway / ledger</th><th class="num">Bank</th><th>Status</th></tr></thead>
            <tbody>${rec.rows.map((r) => html`<tr key=${r[0]}><td>${r[0]}</td><td class="num">${fmt.money(r[1])}</td><td class="num">${fmt.money(r[2])}</td><td>${h(EM.Pill, { tone: r[3] === 'Matched' ? 'ok' : 'warn' }, r[3])}</td></tr>`)}</tbody></table></div>
          ${rec.exceptions.map((x) => html`<div key=${x.id} class=${'note ' + (x.resolved ? 'ok' : 'warn')} style="align-items:center">${EM.icon(x.resolved ? 'circle-check' : 'triangle-alert', 16)}
            <span class="grow small">${x.text}${x.resolved ? ' · ' + x.resolved : ''}</span>${!x.resolved && html`<button type="button" class="btn btn-secondary btn-xs" onClick=${() => resolveEx(x)}>Resolve</button>`}</div>`)}
          <p class="tiny muted row gap-6">${EM.icon('clock', 13)}Run ${rec.ranAt} · ${rec.reviewedBy ? 'reviewed by ' + rec.reviewedBy + ' ' + rec.reviewedAt : 'not reviewed yet'} · ${rec.exceptions.filter((x) => !x.resolved).length} open exceptions</p>
          <div class="col gap-6"><span class="tiny strong">Last 7 runs</span>
            <ul class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(64px,100%),1fr));gap:6px;margin:0;padding:0;list-style:none">
              ${s.recon.runs.slice(-7).map((r) => html`<li key=${r.date} class=${'pill ' + (r.status === 'Matched' ? 'ok' : 'warn')} style="justify-content:center;height:28px">${fmt.dow(r.date)} ${Number(r.date.slice(8))}</li>`)}</ul>
            <span class="tiny muted">${s.recon.runs.slice(-7).every((r) => r.status === 'Matched') ? 'All 7 runs matched with no open exceptions.' : 'Open exceptions must be cleared before month-end close.'}</span></div>
        </section>
      </div>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${Gst} />
        <section class="card col gap-12" style="flex:1 1 380px;min-width:0">
          <div class="card-hd"><h2 class="h2">Net revenue breakdown</h2><span class="tiny muted">1–9 Nov</span></div>
          <div class="table-wrap"><table class="table compact">
            <thead><tr><th>Line</th><th class="num">Take</th><th class="num">Amount</th></tr></thead>
            <tbody>
              ${COMM_BY_GROUP.map(([l, v, t]) => html`<tr key=${l}><td>Commission · ${l.toLowerCase()}</td><td class="num muted">${t.toFixed(1)}%</td><td class="num">${fmt.money(v)}</td></tr>`)}
              <tr><td>Platform fees · ${fmt.num(F.orders)} orders × S$0.50</td><td class="num muted"></td><td class="num">${fmt.money(F.platformFees)}</td></tr>
              <tr class="af-total"><td>Net revenue</td><td class="num">${fmt.pct((F.net / F.gmv) * 100)}</td><td class="num">${fmt.money(F.net)}</td></tr>
              <tr><td>Refunds</td><td class="num"></td><td class="num">${fmt.money(-F.refunds)}</td></tr>
              <tr><td>Promotions and credits</td><td class="num"></td><td class="num">${fmt.money(-promo)}</td></tr>
              <tr class="af-total"><td>After refunds and promotions</td><td class="num"></td><td class="num">${fmt.money(F.net - F.refunds - promo)}</td></tr>
            </tbody></table></div>
          <span class="tiny muted">Operator CPF share (${fmt.money(cpf.operator)} for October) is booked to staff costs, not netted here.</span>
        </section>
      </div>
    </${window.AD.Shell}>`;
  }

  function Upcoming({ b45, T, cpf }) {
    const ev = [
      ['2026-11-11', 'Rider payout PB-2026-W45', fmt.num(T.riders) + ' riders · 2–8 Nov', T.net, b45.status, '/finance/payouts/PB-2026-W45'],
      ['2026-11-14', 'CPF submission · October', '1,906 platform workers', AF.FIN.cpf, cpf.status, '/finance/cpf'],
      ['2026-11-15', 'W46 earnings week closes', '23:59 · 1,512 riders so far', AF.FIN.w46, 'Accruing', null],
      ['2026-11-18', 'Rider payout PB-2026-W46', '9–15 Nov · estimate', 1214000, 'Scheduled', null],
      ['2026-12-01', 'October invoices due', '812 accounts · incl. Kopi Lane INV-2026-10-0042', 412880.2, 'Due', '/finance/invoices'],
      ['2027-01-31', 'GST F5 return · Q4 2026', 'Output tax on platform fees', 3370.08, 'Not started', null],
    ];
    return html`<section class="card col gap-8" style="flex:1.3 1 360px;min-width:0">
      <div class="card-hd"><h2 class="h2">Upcoming money events</h2></div>
      <ul class="list" style="margin:0;padding:0;list-style:none">${ev.map(([d, t, sub, amt, st, href]) => {
        const body = html`<span class="col none" style="width:44px;text-align:center"><b class="sora" style="font-size:18px;line-height:20px">${Number(d.slice(8))}</b><span class="micro muted upper">${fmt.dateShort(d).split(' ')[1]}</span></span>
          <span class="grow col gap-2" style="min-width:0"><span class="small strong ellipsis">${t}</span><span class="tiny muted ellipsis">${fmt.dow(d)} · ${sub}</span></span>
          <span class="col gap-4" style="align-items:flex-end"><b class="tnum small">${fmt.money(amt, { dp: 0 })}</b>${h(EM.Status, { s: st })}</span>`;
        return html`<li key=${t}>${href ? html`<a class="list-row" href=${'#' + href}>${body}</a>` : html`<div class="list-row">${body}</div>`}</li>`;
      })}</ul>
    </section>`;
  }

  function Gst() {
    const G = AF.FIN.gstQ;
    const tot = G.rows.reduce((a, r) => [a[0] + r[1], a[1] + r[2], a[2] + r[3], a[3] + r[4]], [0, 0, 0, 0]);
    const dl = () => {
      const rows = [['Period', 'Orders', 'Platform fees', 'Output GST', 'Input GST', 'Net GST']].concat(G.rows.map((r) => [r[0], r[1], r[2].toFixed(2), r[3].toFixed(2), r[4].toFixed(2), (r[3] - r[4]).toFixed(2)])).concat([['Q4 to date', tot[0], tot[1].toFixed(2), tot[2].toFixed(2), tot[3].toFixed(2), (tot[2] - tot[3]).toFixed(2)]]);
      AF.download('easymove-gst-q4-2026-working.csv', AF.csv(rows));
      AF.log('Downloaded GST working', 'Q4 2026', 'Net GST to date ' + fmt.money(tot[2] - tot[3]));
    };
    return html`<section class="card col gap-12" style="flex:1.3 1 520px;min-width:0">
      <div class="card-hd"><div class="col gap-2"><h2 class="h2">GST summary · Q4 2026</h2><span class="tiny muted">${G.quarter} · GST 9% on platform fees</span></div>
        <button type="button" class="btn btn-secondary btn-sm" onClick=${dl}>${EM.icon('download', 15)}GST working</button></div>
      <div class="table-wrap"><table class="table compact">
        <thead><tr><th>Period</th><th class="num">Orders</th><th class="num">Platform fees</th><th class="num">Output tax</th><th class="num">Input tax</th><th class="num">Net</th></tr></thead>
        <tbody>${G.rows.map((r) => html`<tr key=${r[0]}><td>${r[0]}</td><td class="num">${fmt.num(r[1])}</td><td class="num">${fmt.money(r[2])}</td><td class="num">${fmt.money(r[3])}</td><td class="num">${fmt.money(-r[4])}</td><td class="num">${fmt.money(r[3] - r[4])}</td></tr>`)}
          <tr class="af-total"><td>Quarter to date</td><td class="num">${fmt.num(tot[0])}</td><td class="num">${fmt.money(tot[1])}</td><td class="num">${fmt.money(tot[2])}</td><td class="num">${fmt.money(-tot[3])}</td><td class="num">${fmt.money(tot[2] - tot[3])}</td></tr></tbody></table></div>
      <div class="row between gap-8 wrap"><span class="tiny muted">${G.last}</span>${h(EM.Pill, { tone: 'neutral' }, 'F5 due ' + fmt.date(G.due))}</div>
    </section>`;
  }

  /* ---------------- reconciliation run (simulated) ---------------- */
  function runRecon() {
    const s = EM.state();
    if (s.recon.current.date === EM.TODAY) { EM.toast('Already run for today', { tone: 'info', sub: 'Next run Wed 11 Nov 06:00' }); return; }
    EM.modal({ title: 'Run reconciliation', sub: 'Tue, 10 Nov 2026 · 00:00 to ' + EM.nowHM(), size: 'sm', static: true, render: (close) => h(ReconRun, { close }) });
  }
  function ReconRun({ close }) {
    const STEPS = ['Fetching Stripe payouts', 'Fetching PayNow credits from DBS', 'Matching bank transfers and GIRO', 'Matching refunds out'];
    const [i, setI] = useState(0);
    useEffect(() => {
      if (i < STEPS.length) { const t = setTimeout(() => setI(i + 1), 650); return () => clearTimeout(t); }
      const t = setTimeout(() => {
        EM.set((st) => {
          st.recon.current = { date: EM.TODAY, label: 'Tue, 10 Nov 2026', ranAt: '10 Nov ' + EM.nowHM(), reviewedBy: null, reviewedAt: null,
            rows: [['Stripe card payouts', 18402.6, 18402.6, 'Matched'], ['PayNow', 5916.4, 6000.6, '1 unmatched'], ['Bank transfers and GIRO', 12300.0, 12300.0, 'Matched'], ['Refunds out', 312.4, 312.4, 'Matched']],
            exceptions: [{ id: 'RX-1', text: 'PayNow credit S$84.20 at 08:51 with reference "EM482931" has no matching order', amount: 84.2, resolved: null }] };
          st.recon.runs.push({ date: EM.TODAY, status: 'Exception' });
        });
        AF.log('Ran reconciliation', 'Tue, 10 Nov 2026', '1 exception · PayNow S$84.20 unmatched');
        EM.toast('Reconciliation finished', { tone: 'warn', sub: '3 of 4 sources matched · 1 PayNow exception' });
        close();
      }, 300);
      return () => clearTimeout(t);
    }, [i]);
    return html`<div class="modal-bd col gap-12">
      ${STEPS.map((t, j) => html`<div key=${j} class="row gap-10 small">${j < i ? html`<span class="t-ok">${EM.icon('circle-check', 18)}</span>` : j === i ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 18)}</span>` : html`<span class="faint">${EM.icon('circle', 18)}</span>`}<span class=${j > i ? 'muted' : ''}>${t}</span></div>`)}
      ${h(EM.Progress, { value: i, max: STEPS.length, tone: 'red' })}
    </div>`;
  }
  function resolveEx(x) {
    const s = EM.state();
    const cands = s.orders.filter((o) => /PayNow/.test(o.payment || '') && o.date === EM.TODAY).slice(0, 6);
    EM.modal({ title: 'Resolve PayNow exception', sub: x.text, size: 'lg', render: (close) => h(ResolveForm, { x, cands, close }) });
  }
  function ResolveForm({ x, cands, close }) {
    const [how, setHow] = useState('match');
    const [order, setOrder] = useState('EM-482931');
    const [note, setNote] = useState('');
    const ok = how === 'match' ? !!order : note.trim().length >= 5;
    const go = () => {
      const res = how === 'match' ? 'Matched to ' + order + ' (reference typo)' : 'Refunded to sender · ' + note.trim();
      EM.set((st) => { const c = st.recon.current; const e = c.exceptions.find((y) => y.id === x.id); e.resolved = res; c.rows = c.rows.map((r) => (r[0] === 'PayNow' ? [r[0], r[2], r[2], 'Matched'] : r)); c.reviewedBy = AF.ME; c.reviewedAt = EM.nowHM(); const run = st.recon.runs.find((r) => r.date === c.date); if (run) run.status = 'Matched'; });
      AF.log('Resolved reconciliation exception', 'PayNow ' + fmt.money(x.amount), res);
      EM.toast('Exception resolved', { sub: res }); close();
    };
    return html`<div class="modal-bd col gap-16">
      <div class="col gap-8">
        <label class="option-card ${how === 'match' ? 'on' : ''}"><input type="radio" name="rx" checked=${how === 'match'} onChange=${() => setHow('match')} /><span class="col gap-2"><b class="small">Match to an order</b><span class="tiny muted">The customer mistyped the reference</span></span></label>
        <label class="option-card ${how === 'refund' ? 'on' : ''}"><input type="radio" name="rx" checked=${how === 'refund'} onChange=${() => setHow('refund')} /><span class="col gap-2"><b class="small">Refund to sender</b><span class="tiny muted">No order matches; send the money back by PayNow</span></span></label>
      </div>
      ${how === 'match' ? html`<${EM.Field} label="Order"><select class="select" value=${order} onChange=${(e) => setOrder(e.target.value)}><option value="EM-482931">EM-482931 · PayNow · S$84.20 · suggested</option>${cands.map((o) => html`<option value=${o.id}>${o.id} · ${o.merchant} · ${fmt.money(o.total)}</option>`)}</select></${EM.Field}>`
        : html`<${EM.Field} label="Note" error=${note && note.trim().length < 5 ? 'Add a short note' : null}><input class="input" placeholder="e.g. Sender confirmed duplicate payment" value=${note} onInput=${(e) => setNote(e.target.value)} /></${EM.Field}>`}
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!ok} onClick=${go}>Resolve</button></div>`;
  }

  EM.screen('/finance', Finance, { code: 'F01', title: 'Finance overview', flow: 'finance' });
})();
