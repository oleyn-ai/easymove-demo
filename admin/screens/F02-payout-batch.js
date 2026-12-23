/* F02 · Payout batch — weekly rider payout with totals, pre-release checks, maker-checker approval, on-hold lines
   (fix bank details → release), line adjustments, 1,744 rider lines (search / filter / sort / paging), real bank-file CSV. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const AF = window.AF;
  const fmt = EM.fmt;

  const pretty = (b) => (b.status === 'Approved' ? 'Approved · scheduled' : b.status);
  const toneOf = (st) => ({ 'Awaiting second approver': 'warn', Approved: 'ok', 'Sent to bank': 'info', Paid: 'ok' }[st] || 'neutral');
  const editable = (b) => b.status === 'Awaiting second approver';
  const setLine = (bid, rid, patch) => EM.set((st) => { const b = st.payoutBatches.find((x) => x.id === bid); b.lines = b.lines || {}; b.lines[rid] = Object.assign({}, b.lines[rid] || {}, patch); });
  const weekLabel = (b) => (b.from.slice(5, 7) === b.to.slice(5, 7) ? Number(b.from.slice(8)) + '–' + fmt.dateMed(b.to) : fmt.dateShort(b.from) + ' – ' + fmt.dateMed(b.to));

  function Batch({ params, query }) {
    const s = EM.useStore();
    const b = AF.batch(s, params.id);
    const [approverSel, setApprover] = useState(null);
    if (!b) return html`<${window.AD.Shell} active="payouts">${h(EM.Empty, { icon: 'search-x', title: 'No payout batch ' + params.id, sub: 'It may be older than six weeks.', action: html`<a class="btn btn-secondary" href="#/finance/payouts/PB-2026-W45">Open PB-2026-W45</a>` })}</${window.AD.Shell}>`;
    const lines = AF.batchLines(b);
    const T = AF.batchTotals(lines);
    const held = lines.filter((l) => l.hold);
    const released = lines.filter((l) => l.released);
    const approver = b.approvedBy || approverSel || 'Daniel Koh';
    const me = approver === AF.ME;

    const exportFile = (preview) => {
      const ok = lines.filter((l) => !l.hold);
      const rows = [['H', 'DBS IDEAL bulk payment', 'EasyMove Pte Ltd', 'ORG EASYMV01', 'Value date ' + b.pays.replace(/-/g, ''), b.id, preview ? 'PREVIEW · not approved' : 'Approved by ' + (b.approvedBy || '')]]
        .concat([['Type', 'Payee name', 'Rider ID', 'Bank', 'Bank code', 'Account number', 'Amount (SGD)', 'Reference']])
        .concat(ok.map((l) => { const bank = l.bank.split(' •• ')[0]; const bk = AF.BANKS.find((x) => x.name === bank) || AF.BANKS[0]; return ['D', l.name, l.id, bank, bk.code, AF.acctNo({ id: l.id, bank: l.bank }), l.net.toFixed(2), 'EASYMOVE ' + b.id + ' ' + l.id]; }))
        .concat([['T', ok.length + ' payments', '', '', '', '', (Math.round(EM.sum(ok, (l) => Math.round(l.net * 100))) / 100).toFixed(2), '']]);
      AF.download((preview ? 'preview-' : '') + b.id.toLowerCase() + '-dbs-ideal.csv', AF.csv(rows));
      AF.log(preview ? 'Downloaded payout preview' : 'Exported bank file', b.id, ok.length + ' lines · ' + fmt.money(T.fileAmt));
    };
    const approve = () => {
      if (!me) {
        EM.toast('Sent to ' + approver + ' for approval', { tone: 'info', sub: b.id + ' · ' + fmt.money(T.net) });
        AF.log('Requested payout approval', b.id, 'From ' + approver);
        AF.queueApproval({ ms: 5000, run: () => doApprove(b.id, approver) });
        return;
      }
      EM.modal({ title: 'Approve ' + b.id, sub: 'Second approver · maker-checker', size: 'sm', render: (close) => h(ApproveForm, { b, T, close }) });
    };
    const steps = [
      { label: 'Prepared', sub: 'Done · ' + b.preparedAt.replace(/^(\w+) \d+ \w+ /, '$1 '), state: 'done' },
      { label: 'Approved', sub: b.approvedAt ? 'Done · ' + b.approvedBy.split(' ')[0] : 'Pending', state: b.approvedAt ? 'done' : 'current' },
      { label: 'Sent to bank', sub: b.sentAt ? 'Done · ' + b.sentAt.replace(/^\w+ \d+ \w+ /, '') : b.approvedAt ? 'Wed 11 Nov 06:00' : 'After approval', state: b.sentAt ? 'done' : b.approvedAt ? 'current' : 'todo' },
      { label: 'Paid', sub: b.paidAt ? 'Done · ' + b.paidAt.replace(/^\w+ \d+ \w+ /, '') : fmt.dayShort(b.pays), state: b.paidAt ? 'done' : b.sentAt ? 'current' : 'todo' },
    ];
    const cols = [
      { key: 'name', label: 'Rider', render: (l) => html`<div class="col" style="min-width:130px">${h(AF.RiderLink, l)}<span class="tiny muted">${l.id} · ${EM.vehicle(l.vehicle).short}</span></div>` },
      { key: 'jobs', label: 'Jobs', num: true },
      { key: 'fare', label: 'Gross fare', num: true, render: (l) => fmt.money(l.fare) },
      { key: 'comm', label: 'Commission', num: true, render: (l) => fmt.money(-l.comm) },
      { key: 'earn', label: 'Gross earnings', num: true, render: (l) => fmt.money(l.earn) },
      { key: 'cpf', label: 'CPF', num: true, render: (l) => (l.liable ? fmt.money(-l.cpf) : html`<div class="col" style="align-items:flex-end"><span>${fmt.money(0)}</span><span class="tiny muted">Not opted in</span></div>`) },
      { key: 'adj', label: 'Adjustments', num: true, render: (l) => (l.adj ? html`<div class="col" style="align-items:flex-end"><span class=${l.adj > 0 ? 't-ok' : ''}>${AF.signed(l.adj)}</span><span class="tiny muted nowrap">${l.adjReason}</span></div>` : fmt.money(0)) },
      { key: 'net', label: 'Net payout', num: true, render: (l) => html`<b class="tnum">${fmt.money(l.net)}</b>` },
      { key: 'bank', label: 'Bank', render: (l) => html`<span class="nowrap small">${l.bank}${l.fixedBank ? html` <span class="tag ok">Updated</span>` : ''}</span>` },
      { key: 'status', label: 'Status', render: (l) => h(EM.Pill, { tone: l.hold ? 'danger' : l.status === 'Paid' ? 'ok' : l.released ? 'info' : 'ok' }, l.hold ? 'On hold' : l.released ? 'Released' : l.status === 'Paid' ? 'Paid' : 'Ready') },
    ];

    return html`<${window.AD.Shell} active="payouts">
      <${EM.PageHeader} eyebrow=${h(EM.Crumbs, { items: [['Finance', '/finance'], ['Payout batches', null]] })} title=${b.id} sub=${'Week ' + weekLabel(b) + ' · closed ' + fmt.dayShort(b.to) + ' 23:59 · pays ' + fmt.date(b.pays)}
        actions=${html`
          <select class="select" style="width:auto;height:44px" aria-label="Payout batch" value=${b.id} onChange=${(e) => EM.go('/finance/payouts/' + e.target.value)}>${s.payoutBatches.map((x) => html`<option value=${x.id}>${x.id} · ${x.status}</option>`)}</select>
          <button type="button" class="btn btn-secondary" onClick=${() => exportFile(!b.approvedAt)}>${EM.icon('file-down', 18)}${b.approvedAt ? 'Export bank file' : 'Download preview CSV'}</button>
          <a class="btn btn-secondary" href="#/finance/cpf">CPF run ${EM.icon('arrow-right', 16)}</a>`}>
        ${h(EM.Pill, { tone: toneOf(b.status) }, pretty(b))}
      </${EM.PageHeader}>

      <section aria-label="Batch totals" class="row wrap gap-16" style="align-items:stretch">
        <${EM.Kpi} style="flex:1 1 130px" label="Riders" value=${fmt.num(T.riders)} sub="At least 1 job in the week" />
        <${EM.Kpi} style="flex:1 1 250px" label="Net payout" value=${html`<span style="color:var(--red-deep)">${fmt.money(T.net)}</span>`} sub="Gross earnings minus CPF withheld, plus adjustments" />
        <${EM.Kpi} style="flex:1 1 200px" label="CPF withheld" value=${fmt.money(T.cpf)} sub="Worker share, paid in the monthly CPF run" href="/finance/cpf" />
        <${EM.Kpi} style="flex:1 1 250px" label="Gross earnings" value=${fmt.money(T.earn)} sub="Fares after commission" />
        <${EM.Kpi} style="flex:1 1 150px" label="On hold" value=${T.held} sub=${T.held ? fmt.money(T.heldAmt) + ' · bank details failed' : 'All lines in the bank file'} badge=${T.held ? h(EM.Pill, { tone: 'danger' }, 'Bank') : h(EM.Pill, { tone: 'ok' }, 'Clear')} />
      </section>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <section class="card col gap-16" aria-labelledby="mc-h" style="flex:3 1 440px;min-width:0">
          <div class="card-hd"><h2 class="h2" id="mc-h">Release approval</h2><span class="tiny muted">Maker-checker · both steps are logged to audit</span></div>
          <div class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))">
            <div class="row gap-12 card alt" style="padding:12px 14px">${h(EM.Avatar, { name: b.preparedBy, size: 36, tone: 'ink' })}
              <span class="grow col gap-2"><span class="tiny muted">Step 1 · maker</span><span class="small strong">Prepared by ${b.preparedBy} · Finance</span><span class="tiny muted">${b.preparedAt}</span></span>${h(EM.Pill, { tone: 'ok' }, 'Done')}</div>
            <div class="row gap-12 card alt" style="padding:12px 14px">${h(EM.Avatar, { name: b.approvedBy || approver, size: 36, tone: b.approvedBy ? 'ink' : 'tint' })}
              <span class="grow col gap-2"><span class="tiny muted">Step 2 · checker</span><span class="small strong">${b.approvedBy || approver}${!b.approvedBy && me ? ' (you)' : ''}</span><span class="tiny muted">${b.approvedAt || 'Not yet approved'}</span></span>${h(EM.Pill, { tone: b.approvedAt ? 'ok' : 'warn' }, b.approvedAt ? 'Approved' : 'Waiting')}</div>
          </div>
          ${editable(b) ? html`
            <p class="small muted row gap-6">${EM.icon('shield-check', 16)}Payout releases need a second approver who did not prepare the batch.</p>
            <div class="row-b gap-12 wrap">
              <${EM.Field} label="Second approver" style="flex:1 1 240px"><select class="select" value=${approver} onChange=${(e) => setApprover(e.target.value)}>
                ${AF.FINANCE_APPROVERS.map((a) => html`<option value=${a.name}>${a.name} · ${a.role}${a.name === AF.ME ? ' (you)' : ''}</option>`)}<option disabled>${b.preparedBy} · Finance (prepared this batch)</option></select></${EM.Field}>
            </div>
            <div class="row gap-8 wrap">
              <button type="button" class="btn btn-primary" onClick=${approve}>${EM.icon(me ? 'badge-check' : 'send', 18)}${me ? 'Approve release Wed 11 Nov' : 'Send to ' + approver}</button>
              <button type="button" class="btn btn-secondary" onClick=${() => exportFile(true)}>${EM.icon('file-down', 18)}Download preview CSV</button>
              <button type="button" class="btn btn-secondary" onClick=${() => holdPicker(b, lines)}>${EM.icon('hand', 18)}Hold a rider</button>
            </div>
            <span class="tiny muted">${me ? 'You approve as ' + AF.ME + '. ' : 'Needs ' + approver + "'s approval. "}The bank file is sent at 06:00 on ${fmt.date(b.pays)}.</span>`
          : html`<${EM.Note} tone=${b.status === 'Paid' ? 'ok' : 'info'} title=${b.status === 'Paid' ? 'Paid ' + b.paidAt : b.status === 'Sent to bank' ? 'Sent to DBS ' + b.sentAt : 'Approved by ' + b.approvedBy + ' · ' + b.approvedAt}>
              ${b.status === 'Approved' ? 'Lines are locked. The bank file goes to DBS at 06:00 on ' + fmt.date(b.pays) + '. Riders on hold are paid with the W46 batch once their details are fixed.' : 'Bank reference ' + b.bankRef + '.'}</${EM.Note}>
            ${b.status === 'Approved' && html`<div class="row gap-8 wrap"><button type="button" class="btn btn-primary" onClick=${() => releaseNow(b, T)}>${EM.icon('send', 18)}Release now</button><button type="button" class="btn btn-secondary" onClick=${() => exportFile(false)}>${EM.icon('file-down', 18)}Export bank file</button></div>`}`}
          <div class="card alt col gap-12">
            <div class="row between"><h3 class="h3">Bank file</h3>${h(EM.Pill, { tone: b.paidAt ? 'ok' : b.sentAt ? 'info' : 'neutral' }, b.paidAt ? 'Paid' : b.sentAt ? 'Sent' : b.approvedAt ? 'Scheduled' : 'Not sent')}</div>
            <dl class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(120px,100%),1fr));margin:0;gap:12px">
              ${[['Format', 'DBS IDEAL bulk file'], ['Lines', fmt.num(T.fileLines)], ['Amount', fmt.money(T.fileAmt)], ['Generated', b.fileAt], ['Checksum', html`<span class="t-ok row gap-4">${EM.icon('circle-check', 14)}OK</span>`]].map(([dt, dd]) => html`<div key=${dt} class="col gap-2"><dt class="tiny muted">${dt}</dt><dd class="small strong" style="margin:0">${dd}</dd></div>`)}
            </dl>
            <${AF.StepBar} steps=${steps} label="Payout progress" />
            <span class="tiny muted">${fmt.num(T.riders)} riders less ${T.held} on hold = ${fmt.num(T.fileLines)} lines.</span>
          </div>
        </section>

        <section class="card col gap-12" aria-labelledby="hold-h" style="flex:2 1 340px;min-width:0">
          <div class="card-hd"><h2 class="h2" id="hold-h">On hold, ${T.held} ${T.held === 1 ? 'rider' : 'riders'}</h2><b class="tnum">${fmt.money(T.heldAmt)}</b></div>
          <span class="tiny muted">Bank details failed checks. These amounts are left out of the bank file.</span>
          ${held.length === 0 && h(EM.Empty, { icon: 'check-check', title: 'No riders on hold', sub: 'Every line is in the bank file.' })}
          <ul class="col gap-12" style="margin:0;padding:0;list-style:none">${held.map((l) => html`<li key=${l.id} class="col gap-8" style="padding-bottom:12px;border-bottom:1px solid var(--line-soft)">
            <div class="row between gap-8"><span class="row gap-6">${h(AF.RiderLink, l)}<span class="tiny muted">${l.id}</span></span><b class="tnum">${fmt.money(l.net)}</b></div>
            <div class="row between gap-8 wrap">${h(EM.Pill, { tone: 'danger' }, l.hold)}
              <span class="row gap-6">${editable(b) && html`<button type="button" class="btn btn-ghost btn-xs" aria-label=${'Retry payout to ' + l.name} onClick=${() => retry(b, l)}>${EM.icon('rotate-cw', 14)}Retry</button><button type="button" class="btn btn-secondary btn-xs" onClick=${() => fixBank(b, l)}>Fix bank details</button>`}</span></div>
            <span class="tiny muted">${l.holdNote || 'Returned to wallet, rider asked to update bank details'} · ${l.bank}</span>
          </li>`)}</ul>
          ${released.length > 0 && html`<div class="col gap-6"><span class="tiny strong">Released today</span>${released.map((l) => html`<div key=${l.id} class="row between small"><span class="row gap-6 t-ok">${EM.icon('circle-check', 14)}<span style="color:var(--ink)">${l.name}</span></span><span class="tnum">${fmt.money(l.net)} · ${l.bank}</span></div>`)}</div>`}
        </section>
      </div>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <section class="card col gap-8" style="flex:1 1 380px;min-width:0">
          <h2 class="h2">Totals</h2>
          <${AF.Kv} rows=${[['Gross fares', fmt.money(T.fare)], ['Commission', fmt.money(-T.comm)], ['Gross earnings', fmt.money(T.earn), 'b'], ['CPF worker share withheld', fmt.money(-T.cpf)], ['Adjustments added', fmt.money(T.adjPlus, { sign: true })], ['Adjustments deducted', fmt.money(T.adjMinus)], ['Net payout', html`<span style="color:var(--red-deep)">${fmt.money(T.net)}</span>`, 'b'], ['In the bank file', fmt.num(T.fileLines) + ' lines · ' + fmt.money(T.fileAmt)], ['On hold', T.held + ' lines · ' + fmt.money(T.heldAmt)]]} />
          <span class="tiny muted">Commission 16% on most trucks (12–20% by vehicle) · CPF worker share 13% on net earnings after the 60% fixed expense deduction.</span>
        </section>
        <section class="card col gap-8" style="flex:1 1 380px;min-width:0">
          <h2 class="h2">Pre-release checks</h2>
          <ul class="list" style="margin:0;padding:0;list-style:none">${[
            ['Bank account validation', T.held ? fmt.num(T.fileLines) + ' passed · ' + T.held + ' failed' : 'All ' + fmt.num(T.riders) + ' passed', T.held ? 'danger' : 'ok', T.held ? 'Failed' : 'Passed'],
            ['Totals match the earnings ledger', fmt.money(T.earn) + ' gross earnings', 'ok', 'Passed'],
            ['CPF withholding', fmt.num(lines.filter((l) => l.liable).length) + ' CPF-liable riders · ' + fmt.money(T.cpf), 'ok', 'Passed'],
            ['Duplicate bank accounts', 'None found', 'ok', 'Passed'],
            ['Suspended riders', '3 suspended riders left out', 'ok', 'Passed'],
            ['Adjustments', fmt.num(T.adjusted) + ' lines · net ' + AF.signed(T.adj), T.adjusted > 70 ? 'warn' : 'ok', 'Reviewed'],
            ['Sanctions screening', 'Run ' + b.fileAt, 'ok', 'Passed'],
          ].map(([t, sub, tone, st]) => html`<li key=${t} class="list-row" style="min-height:48px;padding:8px 0"><span class=${'ico ' + (tone === 'ok' ? '' : 'red')} style=${tone === 'ok' ? 'background:var(--ok-bg);color:var(--ok);width:32px;height:32px' : 'width:32px;height:32px'}>${EM.icon(tone === 'ok' ? 'check' : 'x', 16)}</span>
            <span class="grow col gap-2"><span class="small strong">${t}</span><span class="tiny muted">${sub}</span></span>${h(EM.Pill, { tone }, st)}</li>`)}</ul>
        </section>
      </div>

      ${h(EM.DataTable, {
        title: 'Riders in this batch', sub: 'Commission by vehicle · CPF worker share on net earnings after the 60% fixed expense deduction · select a row for details',
        columns: cols, rows: lines, pageSize: 15, onRowClick: (l) => openLine(b.id, l.id), rowClass: (l) => (l.hold ? 'af-row-hold' : ''),
        search: { placeholder: 'Search rider, ID or bank', keys: ['name', 'id', 'bank'] },
        tabs: { value: query.tab === 'hold' ? 'hold' : 'all', options: [{ value: 'all', label: 'All' }, { value: 'hold', label: 'On hold' }, { value: 'adjusted', label: 'Adjusted' }, { value: 'high', label: 'High value' }], match: (r, t) => (t === 'hold' ? !!r.hold : t === 'adjusted' ? r.adjusted : t === 'high' ? r.net > 2000 : true) },
        filters: [{ key: 'group', label: 'Vehicle group', options: AF.GROUPS.map((g) => ({ value: g.id, label: g.name })) }, { key: 'cat', label: 'CPF status', options: ['Mandatory', 'Opted in', 'Not opted in'] }],
        headerRight: html`<span class="tiny muted">High value = net payout over ${fmt.money(2000, { dp: 0 })}</span>`,
      })}

      <section class="card flush" style="overflow:hidden">
        <div class="card-hd pad"><h2 class="h2">Payout batches</h2><span class="tiny muted">Weekly · last 6 weeks</span></div>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Batch</th><th>Week</th><th class="num">Riders</th><th class="num">Net payout</th><th>Approved by</th><th>Paid</th><th>Status</th></tr></thead>
          <tbody>${s.payoutBatches.map((x) => html`<tr key=${x.id} class=${'click ' + (x.id === b.id ? 'sel' : '')} tabindex="0" onClick=${() => EM.go('/finance/payouts/' + x.id)} onKeyDown=${(e) => e.key === 'Enter' && EM.go('/finance/payouts/' + x.id)}>
            <td><a class="ref" style="color:var(--ink)" href=${'#/finance/payouts/' + x.id}>${x.id}</a></td><td>${weekLabel(x)}</td><td class="num">${fmt.num(x.riders)}</td>
            <td class="num strong">${fmt.money(x.id === b.id ? T.net : x.net)}</td><td>${x.approvedBy || '—'}</td><td>${x.paidAt || 'Due ' + fmt.dayShort(x.pays)}</td><td>${h(EM.Pill, { tone: toneOf(x.status) }, pretty(x))}</td></tr>`)}</tbody>
        </table></div>
      </section>
    </${window.AD.Shell}>`;
  }

  /* ---------------- approval ---------------- */
  function doApprove(bid, who) {
    const s = EM.state(); const b = AF.batch(s, bid); if (!b || b.status !== 'Awaiting second approver') return;
    const T = AF.batchTotals(AF.batchLines(b));
    EM.set((st) => { const x = AF.batch(st, bid); x.status = 'Approved'; x.approvedBy = who; x.approvedAt = 'Tue 10 Nov ' + EM.nowHM(); });
    if (who === AF.ME) AF.log('Approved payout batch', bid, fmt.num(T.fileLines) + ' lines · ' + fmt.money(T.fileAmt) + ' · release ' + fmt.date(b.pays) + ' · ' + T.held + ' on hold');
    else { AF.logAs(who, 'Approved payout batch', bid, fmt.num(T.fileLines) + ' lines · ' + fmt.money(T.fileAmt)); EM.push({ title: who + ' approved ' + bid, body: fmt.num(T.fileLines) + ' payments scheduled for ' + fmt.date(b.pays) + ', 06:00.', href: '/finance/payouts/' + bid, iconName: 'badge-check' }); }
    EM.toast(bid + ' approved', { sub: 'Scheduled for release ' + fmt.date(b.pays) + ', 06:00' });
  }
  function ApproveForm({ b, T, close }) {
    const [txt, setTxt] = useState('');
    const [ack, setAck] = useState(false);
    const ok = txt.trim().toUpperCase() === 'APPROVE' && ack;
    return html`<div class="modal-bd col gap-14" style="gap:14px">
      <div class="summary"><div class="srow"><span>Payments in the bank file</span><span>${fmt.num(T.fileLines)}</span></div><div class="srow"><span>Amount</span><span>${fmt.money(T.fileAmt)}</span></div><div class="srow"><span>On hold, paid later</span><span>${T.held} · ${fmt.money(T.heldAmt)}</span></div><div class="stotal"><span>Batch net payout</span><span>${fmt.money(T.net)}</span></div></div>
      <label class="check-row small"><input type="checkbox" checked=${ack} onChange=${() => setAck(!ack)} /><span>I have reviewed the pre-release checks${T.held ? ' and the ' + T.held + ' riders on hold' : ''}. ${b.preparedBy} prepared this batch; I did not.</span></label>
      <${EM.Field} label="Type APPROVE to confirm"><input class="input" autoComplete="off" aria-label="Type APPROVE to confirm" value=${txt} onInput=${(e) => setTxt(e.target.value)} /></${EM.Field}>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!ok} onClick=${() => { doApprove(b.id, AF.ME); close(); }}>${EM.icon('badge-check', 18)}Approve release</button></div>`;
  }
  function releaseNow(b, T) {
    EM.confirm({ title: 'Release ' + b.id + ' now?', message: fmt.num(T.fileLines) + ' payments (' + fmt.money(T.fileAmt) + ') go to DBS now instead of ' + fmt.date(b.pays) + ', 06:00. Riders usually see the money within 2 hours.', confirmLabel: 'Release now' }).then((ok) => {
      if (!ok) return;
      EM.modal({ title: 'Sending ' + b.id + ' to DBS', size: 'sm', static: true, render: (close) => h(Sending, { b, T, close }) });
    });
  }
  function Sending({ b, T, close }) {
    const STEPS = ['Generating DBS IDEAL file', 'Signing with the company token', 'Uploading ' + fmt.num(T.fileLines) + ' payments', 'Waiting for bank acknowledgement'];
    const [i, setI] = useState(0);
    useEffect(() => {
      if (i < STEPS.length) { const t = setTimeout(() => setI(i + 1), 600); return () => clearTimeout(t); }
      const ref = 'DBS-IDEAL-20261110-' + String(b.week).padStart(4, '0');
      EM.set((st) => { const x = AF.batch(st, b.id); x.status = 'Sent to bank'; x.sentAt = 'Tue 10 Nov ' + EM.nowHM(); x.bankRef = ref; });
      AF.log('Released payout batch', b.id, 'Sent to DBS · ' + ref + ' · ' + fmt.money(T.fileAmt));
      EM.toast('Sent to DBS', { sub: ref });
      AF.later(6000, () => { const x = AF.batch(EM.state(), b.id); if (!x || x.status !== 'Sent to bank') return; EM.set((st) => { const y = AF.batch(st, b.id); y.status = 'Paid'; y.paidAt = 'Tue 10 Nov ' + EM.nowHM(); }); AF.logAs('System', 'Bank confirmed payout batch', b.id, fmt.num(T.fileLines) + ' payments credited'); EM.push({ title: 'DBS confirmed ' + b.id, body: fmt.num(T.fileLines) + ' payments credited to riders.', href: '/finance/payouts/' + b.id, iconName: 'landmark' }); });
      close();
    }, [i]);
    return html`<div class="modal-bd col gap-12">${STEPS.map((t, j) => html`<div key=${j} class="row gap-10 small">${j < i ? html`<span class="t-ok">${EM.icon('circle-check', 18)}</span>` : j === i ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 18)}</span>` : html`<span class="faint">${EM.icon('circle', 18)}</span>`}<span class=${j > i ? 'muted' : ''}>${t}</span></div>`)}${h(EM.Progress, { value: i, max: STEPS.length, tone: 'red' })}</div>`;
  }

  /* ---------------- on-hold lines ---------------- */
  function retry(b, l) {
    EM.toast('Validating ' + l.bank + '…', { tone: 'info' });
    AF.later(900, () => { EM.toast('Still failing: ' + l.hold.toLowerCase(), { tone: 'warn', sub: 'Fix the bank details with the rider, then release' }); AF.log('Retried bank validation', l.name + ' (' + l.id + ')', 'Failed · ' + l.hold); });
  }
  function fixBank(b, l) { EM.modal({ title: 'Fix bank details', sub: l.name + ' · ' + l.id + ' · ' + fmt.money(l.net), size: 'lg', render: (close) => h(BankForm, { b, l, close }) }); }
  function BankForm({ b, l, close }) {
    const [bank, setBank] = useState(l.bank.split(' •• ')[0]);
    const [acct, setAcct] = useState('');
    const [holder, setHolder] = useState(l.name.toUpperCase());
    const [ack, setAck] = useState(false);
    const [busy, setBusy] = useState(false);
    const [tried, setTried] = useState(false);
    const len = AF.bankLen(bank);
    const digits = acct.replace(/[\s-]/g, '');
    const norm = (x) => x.toUpperCase().replace(/[^A-Z]/g, '');
    const err = {
      acct: !digits ? 'Enter the account number' : !/^\d+$/.test(digits) ? 'Digits only' : digits.length !== len ? bank + ' account numbers have ' + len + ' digits' : l.hold === 'Account closed' && l.bank.endsWith(digits.slice(-4)) ? 'This is the closed account' : null,
      holder: !holder.trim() ? 'Enter the name on the account' : norm(holder) !== norm(l.name) ? 'Must match the rider’s NRIC name: ' + l.name : null,
      ack: !ack ? 'Confirm the rider verified the change' : null,
    };
    const ok = !Object.values(err).some(Boolean);
    const go = () => {
      setTried(true); if (!ok) return;
      setBusy(true);
      AF.later(900, () => {
        const nb = bank + ' •• ' + digits.slice(-4);
        setLine(b.id, l.id, { bank: nb, hold: null, released: true, holdNote: null });
        AF.log('Fixed bank details and released payout', l.name + ' (' + l.id + ')', b.id + ' · ' + fmt.money(l.net) + ' · ' + nb);
        const left = AF.batchLines(AF.batch(EM.state(), b.id)).filter((x) => x.hold).length;
        if (!left) EM.set((st) => { st.alerts = (st.alerts || []).filter((a) => a.id !== 'AL-6'); });
        EM.toast(l.name + ' released', { sub: fmt.money(l.net) + ' added to the bank file · ' + nb });
        close();
      });
    };
    const e = (k) => (tried ? err[k] : null);
    return html`<div class="modal-bd col gap-16">
      <${EM.Note} tone="danger" title=${l.hold}>Current details ${l.bank} were rejected by DBS bank validation on ${b.fileAt}.</${EM.Note}>
      <div class="g-2">
        <${EM.Field} label="Bank"><select class="select" value=${bank} onChange=${(ev) => setBank(ev.target.value)}>${AF.BANKS.map((x) => html`<option value=${x.name}>${x.name}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Account number" error=${e('acct')} hint=${len + ' digits'}><input class=${'input ' + (e('acct') ? 'invalid' : '')} inputmode="numeric" placeholder=${'0'.repeat(len)} value=${acct} onInput=${(ev) => setAcct(ev.target.value)} /></${EM.Field}>
      </div>
      <${EM.Field} label="Name on the account" error=${e('holder')}><input class=${'input ' + (e('holder') ? 'invalid' : '')} value=${holder} onInput=${(ev) => setHolder(ev.target.value)} /></${EM.Field}>
      <label class="check-row small"><input type="checkbox" checked=${ack} onChange=${() => setAck(!ack)} /><span>The rider confirmed the new account in the app with Singpass. ${e('ack') ? html`<span class="t-danger">${err.ack}</span>` : ''}</span></label>
      <span class="tiny muted">The account is validated with DBS before the line is released into ${b.id}. The rider is notified by SMS and in the app.</span>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${async () => { const note = await EM.confirm({ title: 'Keep ' + l.name + ' on hold?', input: { label: 'Note', placeholder: 'e.g. Waiting for the rider to visit the branch' }, confirmLabel: 'Keep on hold' }); if (note === false) return; setLine(b.id, l.id, { holdNote: 'Kept on hold by ' + AF.ME + ' · ' + note.trim() }); AF.log('Kept payout on hold', l.name + ' (' + l.id + ')', note.trim()); EM.toast('Kept on hold', { tone: 'info' }); close(); }}>Keep on hold</button>
      <button type="button" class="btn btn-primary" disabled=${busy} onClick=${go}>${busy ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 18)}</span>Validating…` : html`${EM.icon('shield-check', 18)}Validate and release`}</button></div>`;
  }
  function holdPicker(b, lines) { EM.modal({ title: 'Hold a rider', sub: 'Leave a rider out of the bank file for ' + b.id, size: 'lg', render: (close) => h(HoldForm, { b, lines, close }) }); }
  function HoldForm({ b, lines, close }) {
    const [q, setQ] = useState('');
    const [pick, setPick] = useState(null);
    const [reason, setReason] = useState('');
    const ql = q.trim().toLowerCase();
    const hits = ql.length < 2 ? [] : lines.filter((l) => !l.hold && (l.name.toLowerCase().includes(ql) || l.id.toLowerCase().includes(ql))).slice(0, 6);
    const go = () => {
      setLine(b.id, pick.id, { hold: 'Held by finance', holdNote: 'Held by ' + AF.ME + ' · ' + reason.trim(), released: false });
      AF.log('Held payout line', pick.name + ' (' + pick.id + ')', b.id + ' · ' + fmt.money(pick.net) + ' · ' + reason.trim());
      EM.toast(pick.name + ' held', { tone: 'info', sub: fmt.money(pick.net) + ' left out of the bank file' }); close();
    };
    return html`<div class="modal-bd col gap-12">
      ${!pick ? html`${h(EM.Search, { value: q, onInput: setQ, placeholder: 'Rider name or ID, e.g. Ahmad or R-20418', autoFocus: true })}
        <div class="col">${hits.map((l) => html`<button key=${l.id} type="button" class="list-row" onClick=${() => setPick(l)}><span class="grow col gap-2"><span class="small strong">${l.name}</span><span class="tiny muted">${l.id} · ${l.jobs} jobs · ${l.bank}</span></span><b class="tnum small">${fmt.money(l.net)}</b></button>`)}
          ${ql.length >= 2 && hits.length === 0 && h(EM.Empty, { icon: 'search-x', title: 'No rider found', sub: 'Try a different name or ID.' })}</div>`
        : html`<div class="row between card alt" style="padding:12px 14px"><span class="col gap-2"><b class="small">${pick.name}</b><span class="tiny muted">${pick.id} · ${pick.bank}</span></span><span class="row gap-8"><b class="tnum">${fmt.money(pick.net)}</b><button type="button" class="btn btn-ghost btn-xs" onClick=${() => setPick(null)}>Change</button></span></div>
          <${EM.Field} label="Reason" error=${reason && reason.trim().length < 5 ? 'Add a short reason' : null}><input class="input" placeholder="e.g. Open fraud case FR-2208" value=${reason} onInput=${(e) => setReason(e.target.value)} /></${EM.Field}>`}
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-danger" disabled=${!pick || reason.trim().length < 5} onClick=${go}>Hold payout</button></div>`;
  }

  /* ---------------- line drawer + adjust ---------------- */
  function openLine(bid, rid) { EM.drawer({ title: 'Payout line', sub: bid, size: 'lg', render: (close) => h(LineDrawer, { bid, rid, close }) }); }
  function LineDrawer({ bid, rid, close }) {
    const s = EM.useStore();
    const b = AF.batch(s, bid); const l = AF.batchLines(b).find((x) => x.id === rid);
    if (!l) return html`<div class="modal-bd">${h(EM.Empty, { icon: 'search-x', title: 'Line not found' })}</div>`;
    const r = EM.rng(AF.hash(bid + rid));
    const jobs = []; let left = Math.round(l.fare * 100);
    for (let i = 0; i < l.jobs; i++) { const share = i === l.jobs - 1 ? left : Math.round((left / (l.jobs - i)) * r.float(0.7, 1.3)); left -= share; jobs.push({ id: 'EM-4' + String(70000 + ((AF.hash(rid + i) % 12000))).padStart(5, '0'), day: EM.addDays(b.from, Math.floor((i * 7) / l.jobs)), fare: share / 100 }); }
    return html`<div class="modal-bd col gap-20">
      <div class="row between gap-12 wrap"><div class="row gap-12">${h(EM.Avatar, { name: l.name, size: 44, tone: 'ink' })}<span class="col gap-2"><b class="h3">${l.name}</b><span class="tiny muted">${l.id} · ${EM.vehicle(l.vehicle).full} · CPF ${l.cat.toLowerCase()}</span></span></div>
        ${h(EM.Pill, { tone: l.hold ? 'danger' : 'ok' }, l.hold ? 'On hold · ' + l.hold : l.released ? 'Released' : l.status)}</div>
      <div class="summary">
        <div class="srow"><span>Gross fare · ${l.jobs} jobs</span><span>${fmt.money(l.fare)}</span></div>
        <div class="srow"><span>Commission</span><span>${fmt.money(-l.comm)}</span></div>
        <div class="srow sub"><span>Gross earnings</span><span>${fmt.money(l.earn)}</span></div>
        <div class="srow"><span>${l.liable ? 'CPF worker share (13% of ' + fmt.money(Math.round(l.earn * 40) / 100) + ')' : 'CPF · not opted in'}</span><span>${fmt.money(-l.cpf)}</span></div>
        ${l.adj ? html`<div class="srow"><span>${l.adjReason}${l.adjNote ? ' · ' + l.adjNote : ''}</span><span>${AF.signed(l.adj)}</span></div>` : null}
        <div class="stotal"><span>Net payout</span><span>${fmt.money(l.net)}</span></div>
      </div>
      <dl class="kv"><dt>Bank</dt><dd>${l.bank}</dd><dt>Week</dt><dd>${weekLabel(b)}</dd><dt>Pays</dt><dd>${fmt.date(b.pays)}</dd>${l.holdNote && html`<dt>Note</dt><dd>${l.holdNote}</dd>`}</dl>
      <div class="col gap-8"><h3 class="h3">Jobs this week</h3>
        <div class="table-wrap"><table class="table compact"><thead><tr><th>Order</th><th>Day</th><th class="num">Fare</th></tr></thead>
          <tbody>${jobs.slice(0, 12).map((j, i) => html`<tr key=${i}><td class="ref">${j.id}</td><td>${fmt.dayShort(j.day)}</td><td class="num">${fmt.money(j.fare)}</td></tr>`)}</tbody></table></div>
        ${jobs.length > 12 && html`<span class="tiny muted">and ${jobs.length - 12} more jobs</span>`}</div>
    </div>
    <div class="modal-ft" style="justify-content:flex-start">
      ${editable(b) && html`<button type="button" class="btn btn-primary btn-sm" onClick=${() => EM.modal({ title: 'Adjust payout', sub: l.name + ' · ' + l.id, size: 'sm', render: (c) => h(AdjustForm, { b, l, close: c }) })}>${EM.icon('pencil', 15)}Adjust</button>`}
      ${editable(b) && !l.hold && html`<button type="button" class="btn btn-secondary btn-sm" onClick=${async () => { const why = await EM.confirm({ title: 'Hold ' + l.name + '?', input: { label: 'Reason', placeholder: 'e.g. Open fraud case' }, confirmLabel: 'Hold payout' }); if (why === false) return; setLine(b.id, l.id, { hold: 'Held by finance', holdNote: 'Held by ' + AF.ME + ' · ' + why.trim(), released: false }); AF.log('Held payout line', l.name + ' (' + l.id + ')', why.trim()); EM.toast(l.name + ' held', { tone: 'info' }); }}>${EM.icon('hand', 15)}Hold</button>`}
      ${editable(b) && l.hold && html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => { close(); fixBank(b, l); }}>Fix bank details</button>`}
      ${l.real && html`<a class="btn btn-ghost btn-sm" href=${'#/riders/' + l.id} onClick=${() => close()}>Rider profile ${EM.icon('arrow-right', 15)}</a>`}
      ${!editable(b) && html`<span class="tiny muted">Lines are locked once a batch is approved.</span>`}
    </div>`;
  }
  function AdjustForm({ b, l, close }) {
    const [kind, setKind] = useState('deduct');
    const [amt, setAmt] = useState('');
    const [reason, setReason] = useState('Cash owed netted');
    const [note, setNote] = useState('');
    const n = Number(amt);
    const err = amt === '' || isNaN(n) || n <= 0 ? 'Enter an amount above 0' : n > 500 ? 'At most S$500 per adjustment' : kind === 'deduct' && n > l.net ? 'More than the net payout' : null;
    const ok = !err && note.trim().length >= 5;
    const delta = kind === 'deduct' ? -n : n;
    const REASONS = kind === 'deduct' ? ['Cash owed netted', 'Damage claim deduction', 'Overpayment recovery'] : ['Late waiting fee', 'Weekly quest bonus', 'Tolls and parking reimbursed', 'Goodwill top-up'];
    const save = () => {
      const newAdj = Math.round((l.adj + (isNaN(delta) ? 0 : delta)) * 100);
      setLine(b.id, l.id, { adj: newAdj, adjReason: reason, adjNote: note.trim() });
      AF.log('Adjusted payout line', l.name + ' (' + l.id + ')', b.id + ' · ' + AF.signed(delta) + ' · ' + reason + ' · ' + note.trim());
      EM.toast('Payout adjusted', { sub: l.name + ' · ' + AF.signed(delta) + ' · new net ' + fmt.money(l.net + delta) }); close();
    };
    return html`<div class="modal-bd col gap-14" style="gap:14px">
      ${h(EM.Tabs, { kind: 'seg', block: true, value: kind, onChange: (x) => { setKind(x); setReason(x === 'deduct' ? 'Cash owed netted' : 'Late waiting fee'); }, tabs: [{ id: 'deduct', label: 'Deduction' }, { id: 'topup', label: 'Top-up' }] })}
      <${EM.Field} label="Amount (S$)" error=${amt !== '' ? err : null}><input class="input" inputmode="decimal" value=${amt} onInput=${(e) => setAmt(e.target.value)} autoFocus /></${EM.Field}>
      <${EM.Field} label="Reason"><select class="select" value=${reason} onChange=${(e) => setReason(e.target.value)}>${REASONS.map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
      <${EM.Field} label="Note for the rider's statement" error=${note && note.trim().length < 5 ? 'Add a short note' : null}><input class="input" placeholder="e.g. EM-481776 cash collected" value=${note} onInput=${(e) => setNote(e.target.value)} /></${EM.Field}>
      <div class="summary"><div class="srow"><span>Net payout now</span><span>${fmt.money(l.net)}</span></div><div class="stotal"><span>After adjustment</span><span>${fmt.money(l.net + (err ? 0 : delta))}</span></div></div>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!ok} onClick=${save}>Save adjustment</button></div>`;
  }

  EM.screen('/finance/payouts/:id', Batch, { code: 'F02', title: 'Payout batch', flow: 'finance', demo: '/finance/payouts/PB-2026-W45' });
})();
