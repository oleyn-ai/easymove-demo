/* F03 · CPF run (October 2026) — Platform Workers Act contributions: totals, rules, exceptions with resolve actions,
   opt-in sync, per-worker lines, and the Review → Approve → Generate file → Submit to CPF Board workflow. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const AF = window.AF;
  const fmt = EM.fmt;

  const ORDER = ['Ready for review', 'Reviewed', 'Approved', 'File ready', 'Submitted', 'Paid'];
  const at = (st) => ORDER.indexOf(st);
  const upd = (fn) => EM.set((st) => fn(st.cpfRun));
  const nowLabel = () => 'Tue 10 Nov ' + EM.nowHM();
  const ST_TONE = { 'Ready for review': 'warn', Reviewed: 'info', Approved: 'ok', 'File ready': 'ok', Submitted: 'info', Paid: 'ok' };
  const RunPill = ({ s }) => h(EM.Pill, { tone: ST_TONE[s] || 'neutral' }, s);

  function Cpf() {
    const s = EM.useStore();
    const run = s.cpfRun;
    const lines = AF.cpfLines();
    const open = run.exceptions.filter((x) => x.status === 'Open');
    const idx = at(run.status);
    const steps = [
      { label: 'Calculated', sub: 'Done · Mon 9 Nov 02:00', state: 'done' },
      { label: 'Reviewed', sub: run.reviewedAt ? 'Done · ' + run.reviewedAt.replace('Tue 10 Nov ', '') : 'Current step', state: idx >= 1 ? 'done' : 'current' },
      { label: 'Approved', sub: run.approvedAt ? 'Done · ' + run.approvedBy.split(' ')[0] : idx === 1 ? 'Current step' : 'After review', state: idx >= 2 ? 'done' : idx === 1 ? 'current' : 'todo' },
      { label: 'Submission file', sub: run.file ? 'Done · ' + run.file.at.replace('Tue 10 Nov ', '') : idx === 2 ? 'Current step' : 'After approval', state: idx >= 3 ? 'done' : idx === 2 ? 'current' : 'todo' },
      { label: 'Submitted to CPF Board', sub: run.submittedAt ? 'Done · ' + run.submittedAt.replace('Tue 10 Nov ', '') : idx === 3 ? 'Current step' : 'By Sat 14 Nov', state: idx >= 4 ? 'done' : idx === 3 ? 'current' : 'todo' },
      { label: 'Paid', sub: run.paidAt ? 'Done · GIRO' : 'GIRO on Sat 14 Nov', state: idx >= 5 ? 'done' : idx === 4 ? 'current' : 'todo' },
    ];
    const checks = [
      ['Totals match CPF withheld from payouts', 'October payouts W40–W44 withheld S$184,210.55', true],
      ['Opt-in status synced', 'Last sync ' + run.lastSync + (run.syncChanges ? ' · ' + run.syncChanges + ' changes to review' : ''), run.syncChanges === 0 || run.checks.syncReviewed],
      ['Exceptions cleared', open.length ? open.length + ' open' : 'All ' + run.exceptions.length + ' resolved', open.length === 0],
      ['2026 rate table loaded', 'CPF Board table effective 1 Jan 2026', true],
    ];
    const reviewReady = checks.every((c) => c[2]);

    const completeReview = async () => {
      if (!(await EM.confirm({ title: 'Complete the review?', message: 'You confirm the ' + fmt.num(run.workers) + ' worker lines, the exceptions and the totals. The run then needs approval before the file is generated.', confirmLabel: 'Complete review' }))) return;
      upd((r) => { r.status = 'Reviewed'; r.reviewedBy = AF.ME; r.reviewedAt = nowLabel(); r.checks.exceptions = true; });
      AF.log('Completed CPF run review', 'CPF-2026-10', fmt.num(run.workers) + ' workers · ' + run.exceptions.length + ' exceptions resolved');
      EM.toast('Review complete', { sub: 'Next: approve the run' });
    };
    const approve = () => EM.modal({ title: 'Approve CPF run · October 2026', sub: 'Maker-checker · prepared by ' + run.preparedBy, size: 'sm', render: (close) => h(ApproveForm, { run, close }) });
    const generate = () => EM.modal({ title: 'Generate submission file', size: 'sm', static: true, render: (close) => h(Progress, { close, steps: ['Collecting 1,906 worker lines', 'Applying the 2026 rate table', 'Formatting for CPF Board (EZPay platform file)', 'Writing checksum'], done: () => {
      const file = { name: 'CPF-PW-202610-EASYMOVE.txt', records: run.workers, checksum: 'SHA-256 ' + (AF.hash('cpf' + run.worker).toString(16) + 'c41e9a07').slice(0, 12), at: nowLabel() };
      upd((r) => { r.status = 'File ready'; r.file = file; });
      AF.log('Generated CPF submission file', 'CPF-2026-10', file.name + ' · ' + fmt.num(file.records) + ' records');
      EM.toast('Submission file ready', { sub: file.name });
    } }) });
    const submit = async () => {
      if (!(await EM.confirm({ title: 'Submit to the CPF Board?', message: fmt.num(run.workers) + ' records, ' + fmt.money(run.worker + run.operator) + ' in total. Payment is deducted by GIRO on Sat 14 Nov 2026. A submitted run can only be changed with an amendment.', confirmLabel: 'Submit to CPF Board' }))) return;
      EM.modal({ title: 'Submitting to the CPF Board', size: 'sm', static: true, render: (close) => h(Progress, { close, steps: ['Connecting to CPF EZPay for platform operators', 'Uploading ' + fmt.num(run.workers) + ' records', 'CPF Board validating the file', 'Receiving acknowledgement'], done: () => {
        const ref = 'CPFB-PW-202610-' + String(77000 + (AF.hash(EM.nowHM()) % 999)).padStart(5, '0');
        upd((r) => { r.status = 'Submitted'; r.submittedAt = nowLabel(); r.reference = ref; });
        AF.log('Submitted CPF run to CPF Board', 'CPF-2026-10', ref + ' · ' + fmt.money(run.worker + run.operator) + ' · GIRO Sat 14 Nov');
        EM.toast('Submitted to the CPF Board', { sub: 'Reference ' + ref });
      } }) });
    };
    const dlFile = () => {
      const rows = ['H|EASYMOVE PTE LTD|UEN 202418765K|PLATFORM OPERATOR|PERIOD 2026-10|RECORDS ' + run.workers + '|WORKER ' + run.worker.toFixed(2) + '|OPERATOR ' + run.operator.toFixed(2)]
        .concat(lines.map((l) => ['D', l.id, 'S****' + String(AF.hash(l.id) % 1000).padStart(3, '0') + 'ABCDEFGHIJZ'[AF.hash(l.id) % 11], l.name.toUpperCase(), l.gross.toFixed(2), l.net.toFixed(2), l.worker.toFixed(2), l.operator.toFixed(2)].join('|')))
        .concat(['T|' + lines.length + '|' + (run.worker + run.operator).toFixed(2)]);
      AF.download(run.file ? run.file.name : 'CPF-PW-202610-preview.txt', rows.join('\n'), 'text/plain;charset=utf-8');
      AF.log('Downloaded CPF file', 'CPF-2026-10', run.file ? run.file.name : 'preview');
    };
    const dlSummary = () => {
      const rows = [['Month', 'Workers', 'Mandatory', 'Opted in', 'Worker share', 'Operator share', 'Total', 'Due', 'Status', 'Reference'], ['October 2026', run.workers, run.mandatory, run.optedIn, run.worker.toFixed(2), run.operator.toFixed(2), (run.worker + run.operator).toFixed(2), run.due, run.status, run.reference || '']];
      AF.download('cpf-run-2026-10-summary.csv', AF.csv(rows));
    };

    const action = idx === 0 ? html`<button type="button" class="btn btn-primary w-full" disabled=${!reviewReady} onClick=${completeReview}>${EM.icon('clipboard-check', 18)}Complete review</button>
        <span class="tiny muted">${reviewReady ? 'All checks pass. Completing the review hands the run to the approver.' : 'Clear the checks below first: ' + checks.filter((c) => !c[2]).map((c) => c[0].toLowerCase()).join(', ') + '.'}</span>`
      : idx === 1 ? html`<button type="button" class="btn btn-primary w-full" onClick=${approve}>${EM.icon('badge-check', 18)}Approve run</button><span class="tiny muted">Prepared by ${run.preparedBy}, reviewed by ${run.reviewedBy}. You approve as the second person.</span>`
        : idx === 2 ? html`<button type="button" class="btn btn-primary w-full" onClick=${generate}>${EM.icon('file-cog', 18)}Generate submission file</button><span class="tiny muted">Due Sat, 14 Nov 2026 · approved by ${run.approvedBy}</span>`
          : idx === 3 ? html`<button type="button" class="btn btn-primary w-full" onClick=${submit}>${EM.icon('send', 18)}Submit to CPF Board</button><button type="button" class="btn btn-secondary w-full btn-sm" onClick=${dlFile}>${EM.icon('file-down', 16)}Download ${run.file.name}</button><span class="tiny muted">${fmt.num(run.file.records)} records · ${run.file.checksum}</span>`
            : html`<div class="note ok" style="align-items:center">${EM.icon('circle-check', 18)}<span class="col gap-2"><b>Submitted ${run.submittedAt}</b><span>Reference ${run.reference}</span></span></div>
              <button type="button" class="btn btn-secondary w-full btn-sm" onClick=${() => AF.copy(run.reference, 'Reference copied')}>${EM.icon('copy', 16)}Copy reference</button>
              <button type="button" class="btn btn-secondary w-full btn-sm" onClick=${dlFile}>${EM.icon('file-down', 16)}Download submitted file</button>
              <span class="tiny muted">${fmt.money(run.worker + run.operator)} will be deducted by GIRO on Sat 14 Nov.</span>`;

    return html`<${window.AD.Shell} active="cpf">
      <${EM.PageHeader} eyebrow=${h(EM.Crumbs, { items: [['Finance', '/finance'], ['CPF runs', null]] })} title="CPF run · October 2026" sub="Platform Workers Act contributions · submission due Sat, 14 Nov 2026"
        actions=${html`<button type="button" class="btn btn-secondary" onClick=${dlSummary}>${EM.icon('download', 18)}Download summary</button><a class="btn btn-secondary" href="#/finance/payouts/PB-2026-W45">Payout batch ${EM.icon('arrow-right', 16)}</a>`}>
        ${h(RunPill, { s: run.status })}
      </${EM.PageHeader}>

      <section aria-label="Run totals" class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr))">
        <${EM.Kpi} label="Platform workers" value=${fmt.num(run.workers)} sub=${fmt.num(run.mandatory) + ' mandatory + ' + fmt.num(run.optedIn) + ' opted in'} />
        <${EM.Kpi} label="Worker share" value=${fmt.money(run.worker)} sub="Withheld from weekly payouts" />
        <${EM.Kpi} label="Operator share" value=${fmt.money(run.operator)} sub="Paid by EasyMove" />
        <${EM.Kpi} label="Total payable" value=${html`<span style="color:var(--red-deep)">${fmt.money(run.worker + run.operator)}</span>`} sub="To CPF Board by Sat 14 Nov" />
      </section>

      <section class="card row-t wrap gap-24" aria-labelledby="prog-h">
        <div class="col gap-16" style="flex:3 1 520px;min-width:0">
          <h2 class="h2" id="prog-h">Run progress</h2>
          <${AF.StepBar} steps=${steps} label=${'CPF run progress, step ' + (idx + 2) + ' of 6'} />
          <ul class="list" style="margin:0;padding:0;list-style:none">${checks.map(([t, sub, ok]) => html`<li key=${t} class="list-row" style="min-height:44px;padding:8px 0">
            <span class="ico" style=${'width:30px;height:30px;' + (ok ? 'background:var(--ok-bg);color:var(--ok)' : 'background:var(--warn-bg);color:var(--warn)')}>${EM.icon(ok ? 'check' : 'clock', 15)}</span>
            <span class="grow col gap-2"><span class="small strong">${t}</span><span class="tiny muted">${sub}</span></span></li>`)}</ul>
        </div>
        <div class="col gap-10" style="flex:1 1 260px;min-width:0;gap:10px">${action}</div>
      </section>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <section class="card col gap-12" aria-labelledby="exc-h" style="flex:1 1 440px;min-width:0">
          <div class="card-hd"><h2 class="h2" id="exc-h">Exceptions (${open.length} open)</h2><span class="tiny muted">Clear before submission</span></div>
          <ul class="col" style="margin:0;padding:0;list-style:none">${run.exceptions.map((x) => html`<li key=${x.id} class="row gap-12 wrap" style="padding:12px 0;border-bottom:1px solid var(--line-soft)">
            <span class="col gap-4" style="flex:1 1 220px;min-width:0"><span class="row gap-8 wrap"><span class="small strong">${x.name}</span><span class="tiny muted">${x.rider}</span>${h(EM.Pill, { tone: x.status === 'Open' ? x.tone : 'ok' }, x.status === 'Open' ? x.kind : 'Resolved')}</span>
              <span class="tiny muted">${x.status === 'Open' ? x.text : x.resolution}</span></span>
            ${x.status === 'Open' ? html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => resolve(x, lines)}>${x.action}</button>` : html`<span class="tiny t-ok row gap-4">${EM.icon('circle-check', 14)}${x.by}</span>`}</li>`)}</ul>
        </section>
        <${OptIn} run=${run} />
      </div>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <section class="card col gap-12" aria-labelledby="calc-h" style="flex:1 1 400px;min-width:0">
          <h2 class="h2" id="calc-h">How it is calculated</h2>
          <span class="tiny muted">Example: Ahmad Faizal (R-20418), October 2026 · born 1996, age 30 · 52 jobs</span>
          <${AF.Kv} rows=${[['Gross earnings', fmt.money(5420)], ['Fixed expense deduction 60%', fmt.money(-3252)], ['Net earnings for CPF', fmt.money(2168), 'b'], ['Worker share 13%', fmt.money(281.84)], ['Operator share 7%', fmt.money(151.76)], ['Paid to CPF Board for Ahmad', html`<span style="color:var(--red-deep)">${fmt.money(433.6)}</span>`, 'b']]} />
          <div class="note info">${EM.icon('info', 18)}<span>Who is covered: Singapore Citizens and PRs doing platform work. CPF is mandatory for those born on or after 1 Jan 1995; older workers can opt in. The worker share is 13% of net earnings after a fixed 60% expense deduction, withheld from weekly payouts; EasyMove adds the operator share. Below S$50 net earnings in a month there is no contribution.</span></div>
          <a class="btn btn-link btn-sm" style="align-self:flex-start" href="#/riders/R-20418">Open Ahmad's rider profile ${EM.icon('arrow-right', 14)}</a>
        </section>
        <section class="card col gap-12" aria-labelledby="rates-h" style="flex:1.4 1 480px;min-width:0">
          <div class="card-hd"><h2 class="h2" id="rates-h">Rates by age band and year</h2><span class="row gap-6 tiny muted"><span class="af-sw" style="background:#FFF0F0"></span>Rate used in the example</span></div>
          <div class="table-wrap"><table class="table compact">
            <thead><tr><th rowspan="2" scope="col">Age band</th><th colspan="2" scope="colgroup" style="text-align:center">2026</th><th colspan="2" scope="colgroup" style="text-align:center">2027</th></tr><tr><th class="num">Worker</th><th class="num">Operator</th><th class="num">Worker</th><th class="num">Operator</th></tr></thead>
            <tbody>${AF.CPF_RATES.map((r, i) => html`<tr key=${r[0]}><th scope="row" style="font-size:13px;color:var(--ink);font-weight:500;border-bottom:1px solid var(--line-soft)">${r[0]}</th>${r.slice(1).map((v, j) => html`<td key=${j} class="num" style=${i === 0 && j < 2 ? 'background:#FFF0F0;font-weight:600' : ''}>${v.toFixed(1)}%</td>`)}</tr>`)}</tbody></table></div>
          <span class="tiny muted">Sample rates for illustration. The engine loads the CPF Board table by effective date; rates step up each year to 2029. Every worker in this run is in the 35 and under band.</span>
        </section>
      </div>

      ${h(EM.DataTable, {
        title: 'Workers in this run', sub: fmt.num(lines.length) + ' platform workers · October 2026 earnings · select a row for the calculation',
        columns: [
          { key: 'name', label: 'Worker', render: (l) => html`<div class="col" style="min-width:130px">${h(AF.RiderLink, l)}<span class="tiny muted">${l.id} · ${l.residency === 'Singapore Citizen' ? 'SC' : 'PR'}</span></div>` },
          { key: 'age', label: 'Age', num: true, render: (l) => html`<div class="col" style="align-items:flex-end"><span>${l.age}</span><span class="tiny muted">${l.dob.slice(0, 4)}</span></div>` },
          { key: 'cat', label: 'Category' },
          { key: 'jobs', label: 'Jobs', num: true },
          { key: 'gross', label: 'Gross earnings', num: true, render: (l) => fmt.money(l.gross) },
          { key: 'deduction', label: 'Expense 60%', num: true, render: (l) => fmt.money(-l.deduction) },
          { key: 'net', label: 'Net earnings', num: true, render: (l) => fmt.money(l.net) },
          { key: 'worker', label: 'Worker 13%', num: true, render: (l) => fmt.money(l.worker) },
          { key: 'operator', label: 'Operator 7%', num: true, render: (l) => fmt.money(l.operator) },
          { key: 'status', label: 'Status', render: (l) => h(EM.Pill, { tone: l.status === 'Full rate' ? 'ok' : l.status === 'Part month' ? 'info' : l.status === 'Negative earnings' ? 'danger' : 'neutral' }, l.status) },
        ],
        rows: lines, pageSize: 15, onRowClick: (l) => slip(l),
        search: { placeholder: 'Search worker name or ID', keys: ['name', 'id'] },
        tabs: { options: [{ value: 'all', label: 'All' }, { value: 'Mandatory', label: 'Mandatory' }, { value: 'Opted in', label: 'Opted in' }, { value: 'Part month', label: 'Part month' }, { value: 'zero', label: 'No contribution' }], match: (r, t) => (t === 'all' ? true : t === 'Part month' ? r.status === 'Part month' : t === 'zero' ? r.worker === 0 : r.cat === t) },
        filters: [{ key: 'residency', label: 'Residency', options: ['Singapore Citizen', 'Permanent Resident'] }],
      })}

      <section class="card flush" aria-labelledby="hist-h" style="overflow:hidden">
        <div class="card-hd pad"><h2 class="h2" id="hist-h">Run history</h2><span class="tiny muted">Select a month for the acknowledgement</span></div>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Month</th><th>Submitted</th><th class="num">Workers</th><th class="num">Worker share</th><th class="num">Operator share</th><th class="num">Total</th><th>Reference</th><th>Status</th></tr></thead>
          <tbody>
            <tr class="sel"><td class="strong">Oct 2026</td><td>${run.submittedAt ? run.submittedAt.replace('Tue ', '') : 'Due 14 Nov'}</td><td class="num">${fmt.num(run.workers)}</td><td class="num">${fmt.money(run.worker)}</td><td class="num">${fmt.money(run.operator)}</td><td class="num strong">${fmt.money(run.worker + run.operator)}</td><td class="mono">${run.reference || '—'}</td><td>${h(RunPill, { s: run.status })}</td></tr>
            ${run.history.map((r) => html`<tr key=${r.month} class="click" tabindex="0" onClick=${() => ack(r)} onKeyDown=${(e) => e.key === 'Enter' && ack(r)}><td class="strong">${r.month}</td><td>${r.submitted}</td><td class="num">${fmt.num(r.workers)}</td><td class="num">${fmt.money(r.worker)}</td><td class="num">${fmt.money(r.operator)}</td><td class="num strong">${fmt.money(r.total)}</td><td class="mono">${r.ref}</td><td>${h(EM.Pill, { tone: 'ok' }, r.status)}</td></tr>`)}
          </tbody></table></div>
      </section>
    </${window.AD.Shell}>`;
  }

  /* ---------------- opt-in sync ---------------- */
  function OptIn({ run }) {
    const [busy, setBusy] = useState(false);
    const tot = run.mandatory + run.optedIn + run.notOptedIn;
    const sync = () => {
      setBusy(true);
      AF.later(1400, () => { setBusy(false); upd((r) => { r.lastSync = 'Tue, 10 Nov 2026, ' + EM.nowHM(); }); AF.log('Synced CPF opt-in status', 'CPF Board', fmt.num(tot) + ' riders checked · no new changes'); EM.toast('Synced with the CPF Board', { sub: fmt.num(tot) + ' riders checked · no new changes' }); });
    };
    const review = () => EM.modal({ title: '3 changes since the last sync', size: 'lg', body: html`<div class="table-wrap"><table class="table compact"><thead><tr><th>Rider</th><th>Change</th><th>Effect on this run</th></tr></thead><tbody>
        <tr><td>Kavitha Raman · R-15530</td><td>Opted in on 17 Oct</td><td>Included from 17 Oct (part month)</td></tr>
        <tr><td>Ong Wei Lun · R-16207</td><td>Permanent Resident to Singapore Citizen on 12 Oct</td><td>Same rates · confirm in exceptions</td></tr>
        <tr><td>Ryan Ng · R-11094</td><td>Opted in on 3 Nov</td><td>Starts in the November run</td></tr></tbody></table></div>`,
      actions: [{ label: 'Close' }, { label: 'Mark as reviewed', kind: 'primary', onClick: (close) => { upd((r) => { r.syncChanges = 0; r.checks.syncReviewed = true; }); AF.log('Reviewed CPF opt-in changes', 'CPF-2026-10', '3 changes'); EM.toast('Opt-in changes reviewed'); close(); } }] });
    return html`<section class="card col gap-12" aria-labelledby="opt-h" style="flex:1 1 400px;min-width:0">
      <div class="card-hd"><h2 class="h2" id="opt-h">Opt-in status synced from CPF Board</h2><button type="button" class="btn btn-secondary btn-sm" disabled=${busy} onClick=${sync}>${busy ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 15)}</span>Syncing…` : html`${EM.icon('refresh-cw', 15)}Sync now`}</button></div>
      <span class="tiny muted">Last sync ${run.lastSync} via SFTP · ${fmt.num(tot)} riders checked</span>
      <${AF.Bar} parts=${[[(run.mandatory / tot) * 100, '#212121'], [(run.optedIn / tot) * 100, '#9E9E9E'], [(run.notOptedIn / tot) * 100, '#E0E0E0']]} />
      <dl class="col gap-6" style="margin:0">
        ${[['#212121', 'Mandatory (born 1995 or later)', run.mandatory], ['#9E9E9E', 'Opted in', run.optedIn], ['#E0E0E0', 'Not opted in · not in this run', run.notOptedIn]].map(([c, l, n]) => html`<div key=${l} class="row between small"><dt class="row gap-8"><span class="af-sw" style=${'background:' + c}></span>${l}</dt><dd style="margin:0" class="tnum strong">${fmt.num(n)}</dd></div>`)}
        <div class="row between small" style="border-top:1px solid var(--line);padding-top:6px"><dt>In this run</dt><dd style="margin:0" class="tnum strong">${fmt.num(run.mandatory)} + ${fmt.num(run.optedIn)} = ${fmt.num(run.workers)}</dd></div>
      </dl>
      ${run.syncChanges > 0 ? html`<div class="note warn row between" style="align-items:center"><span>${run.syncChanges} changed since the last sync</span><button type="button" class="btn btn-link btn-sm" style="color:var(--red-deep)" onClick=${review}>Review changes</button></div>`
        : html`<div class="note ok">${EM.icon('circle-check', 16)}<span>Opt-in changes reviewed.</span></div>`}
    </section>`;
  }

  /* ---------------- exceptions ---------------- */
  const done = (x, resolution) => {
    upd((r) => { const e = r.exceptions.find((y) => y.id === x.id); e.status = 'Resolved'; e.resolution = resolution; e.by = AF.ME + ' · ' + EM.nowHM(); });
    AF.log('Resolved CPF exception', x.name + ' (' + x.rider + ')', resolution);
    EM.toast('Exception resolved', { sub: x.name + ' · ' + resolution });
  };
  function resolve(x, lines) {
    const l = lines.find((y) => y.id === x.rider);
    if (x.id === 'EX-1') return EM.modal({ title: 'Fix worker record', sub: x.name + ' · ' + x.rider, size: 'sm', render: (close) => h(FixRecord, { x, close }) });
    const calc = l ? html`<${AF.Kv} rows=${[['Gross earnings', fmt.money(l.gross)], ['Fixed expense deduction 60%', fmt.money(-l.deduction)], ['Net earnings for CPF', fmt.money(l.net), 'b'], ['Worker share 13%', fmt.money(l.worker)], ['Operator share 7%', fmt.money(l.operator)]]} />` : null;
    const cfg = {
      'EX-2': ['Calculation · part month', html`<div class="col gap-12"><p class="small">${x.name} opted in on Sat 17 Oct. Only earnings from 17 to 31 Oct (${l ? l.jobs : 11} jobs) count for October.</p>${calc}</div>`, 'Mark as checked', 'Checked · part month from 17 Oct'],
      'EX-3': ['Earnings slip · October', html`<div class="col gap-12"><p class="small">${x.name} earned ${l ? fmt.money(l.gross) : 'S$105.00'} in October (${l ? l.jobs : 3} jobs). Net earnings of ${l ? fmt.money(l.net) : 'S$42.00'} are below S$50, so there is no contribution this month.</p>${calc}</div>`, 'Mark as checked', 'Checked · below S$50, no contribution'],
      'EX-4': ['Refund · September over-deduction', html`<div class="col gap-12"><p class="small">September's run used ${x.name}'s gross instead of net earnings for one week. S$12.40 was withheld too much.</p><${AF.Kv} rows=${[['Withheld in September', fmt.money(98.4)], ['Correct worker share', fmt.money(86.0)], ['Refund to rider', fmt.money(12.4), 'b'], ['Paid with', 'PB-2026-W46 · Wed 18 Nov']]} /></div>`, 'Approve refund', 'Refund S$12.40 approved · paid with W46'],
      'EX-5': ['Confirm residency', html`<div class="col gap-12"><p class="small">Myinfo shows ${x.name} became a Singapore Citizen on 12 Oct 2026 (previously Permanent Resident). Platform worker rates are the same for citizens and PRs, so October's contribution does not change.</p>${calc}</div>`, 'Confirm Singapore Citizen', 'Residency updated to Singapore Citizen from 12 Oct'],
      'EX-6': ['Negative earnings', html`<div class="col gap-12"><p class="small">A damage claim deduction (CLM-10271, S$180.00) left ${x.name}'s October earnings at −S$38.60. No contribution is due; the balance is recovered from November payouts.</p><${AF.Kv} rows=${[['Fares after commission', fmt.money(141.4)], ['Claim deduction', fmt.money(-180)], ['October earnings', fmt.money(-38.6), 'b'], ['CPF contribution', fmt.money(0)]]} /></div>`, 'Confirm zero contribution', 'Zero contribution confirmed · −S$38.60 carried to November'],
    }[x.id];
    EM.modal({ title: cfg[0], sub: x.name + ' · ' + x.rider, size: 'lg', body: cfg[1], actions: [{ label: 'Close' }, { label: cfg[2], kind: 'primary', onClick: (close) => { done(x, cfg[3]); close(); } }] });
  }
  function FixRecord({ x, close }) {
    const [nric, setNric] = useState('');
    const [dob, setDob] = useState('');
    const [tried, setTried] = useState(false);
    const nricErr = !/^[STFG]\d{7}[A-Z]$/.test(nric.trim().toUpperCase()) ? 'Format S1234567A' : null;
    const dobErr = !dob ? 'Required' : dob > '2008-11-10' ? 'Riders must be 18 or older' : dob < '1940-01-01' ? 'Check the year' : null;
    const age = dob ? AF.age(dob) : null;
    const save = () => {
      setTried(true); if (nricErr || dobErr) return;
      const mand = dob >= '1995-01-01';
      done(x, (mand ? 'Record fixed · born ' + dob.slice(0, 4) + ', mandatory' : 'Record fixed · born ' + dob.slice(0, 4) + ', not opted in') + ' · ' + (mand ? 'added to a supplementary October submission' : 'no contribution due'));
      close();
    };
    return html`<div class="modal-bd col gap-14" style="gap:14px">
      <p class="small muted">Copy the details from the rider's Myinfo profile. The record is checked against the CPF Board before it is used.</p>
      <${EM.Field} label="NRIC" error=${tried ? nricErr : null}><input class="input" style="text-transform:uppercase" placeholder="S1234567A" value=${nric} onInput=${(e) => setNric(e.target.value)} autoFocus /></${EM.Field}>
      <${EM.Field} label="Date of birth" error=${tried ? dobErr : null} hint=${age != null && !dobErr ? 'Age ' + age + (dob >= '1995-01-01' ? ' · CPF mandatory' : ' · can opt in') : ''}><input class="input" type="date" value=${dob} onInput=${(e) => setDob(e.target.value)} /></${EM.Field}>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" onClick=${save}>Save record</button></div>`;
  }

  /* ---------------- approve + progress ---------------- */
  function ApproveForm({ run, close }) {
    const [ack, setAck] = useState(false);
    return html`<div class="modal-bd col gap-14" style="gap:14px">
      <div class="summary"><div class="srow"><span>Platform workers</span><span>${fmt.num(run.workers)}</span></div><div class="srow"><span>Worker share</span><span>${fmt.money(run.worker)}</span></div><div class="srow"><span>Operator share</span><span>${fmt.money(run.operator)}</span></div><div class="stotal"><span>Total payable</span><span>${fmt.money(run.worker + run.operator)}</span></div></div>
      <label class="check-row small"><input type="checkbox" checked=${ack} onChange=${() => setAck(!ack)} /><span>I approve the October 2026 contributions. ${run.preparedBy} prepared this run; I did not.</span></label>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!ack} onClick=${() => {
      upd((r) => { r.status = 'Approved'; r.approvedBy = AF.ME; r.approvedAt = nowLabel(); });
      AF.log('Approved CPF run', 'CPF-2026-10', fmt.money(run.worker + run.operator) + ' · prepared by ' + run.preparedBy);
      EM.toast('CPF run approved', { sub: 'Next: generate the submission file' }); close();
    }}>${EM.icon('badge-check', 18)}Approve run</button></div>`;
  }
  function Progress({ steps, done: onDone, close }) {
    const [i, setI] = useState(0);
    useEffect(() => {
      if (i < steps.length) { const t = setTimeout(() => setI(i + 1), 650); return () => clearTimeout(t); }
      const t = setTimeout(() => { onDone(); close(); }, 250); return () => clearTimeout(t);
    }, [i]);
    return html`<div class="modal-bd col gap-12">${steps.map((t, j) => html`<div key=${j} class="row gap-10 small">${j < i ? html`<span class="t-ok">${EM.icon('circle-check', 18)}</span>` : j === i ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 18)}</span>` : html`<span class="faint">${EM.icon('circle', 18)}</span>`}<span class=${j > i ? 'muted' : ''}>${t}</span></div>`)}${h(EM.Progress, { value: i, max: steps.length, tone: 'red' })}</div>`;
  }

  /* ---------------- slips + acknowledgements ---------------- */
  function slip(l) {
    EM.modal({ title: 'CPF calculation · October 2026', sub: l.name + ' · ' + l.id + ' · ' + l.residency + ' · born ' + l.dob.slice(0, 4) + ', age ' + l.age, size: 'sm',
      body: html`<div class="col gap-12"><${AF.Kv} rows=${[['Category', l.cat], ['Jobs', l.jobs], ['Gross earnings', fmt.money(l.gross)], ['Fixed expense deduction 60%', fmt.money(-l.deduction)], ['Net earnings for CPF', fmt.money(l.net), 'b'], ['Worker share 13%', fmt.money(l.worker)], ['Operator share 7%', fmt.money(l.operator)], ['Paid to CPF Board', fmt.money(l.total), 'b']]} />
        ${l.worker === 0 && html`<span class="tiny muted">No contribution: net earnings below S$50 or negative.</span>`}</div>`,
      actions: [l.real ? { label: 'Rider profile', onClick: (close) => { close(); EM.go('/riders/' + l.id); } } : null, { label: 'Close', kind: 'primary' }] });
  }
  function ack(r) {
    EM.modal({ title: 'CPF Board acknowledgement · ' + r.month, sub: 'Reference ' + r.ref, size: 'sm',
      body: html`<${AF.Kv} rows=${[['Submitted', r.submitted + ' 2026'], ['Platform workers', fmt.num(r.workers)], ['Worker share', fmt.money(r.worker)], ['Operator share', fmt.money(r.operator)], ['Total', fmt.money(r.total), 'b'], ['Payment', 'GIRO · ' + r.status]]} />`,
      actions: [{ label: 'Download acknowledgement', icon: 'download', onClick: (close) => { AF.download(r.ref + '-acknowledgement.txt', ['CPF BOARD · PLATFORM WORKER CONTRIBUTIONS', 'Operator: EasyMove Pte Ltd', 'Period: ' + r.month, 'Reference: ' + r.ref, 'Workers: ' + r.workers, 'Worker share: ' + r.worker.toFixed(2), 'Operator share: ' + r.operator.toFixed(2), 'Total: ' + r.total.toFixed(2), 'Status: ' + r.status].join('\n'), 'text/plain'); close(); } }, { label: 'Close', kind: 'primary' }] });
  }

  EM.screen('/finance/cpf', Cpf, { code: 'F03', title: 'CPF run', flow: 'finance' });
})();
