/* E02 · Wallet and payouts — balance, next payout, instant cash-out (fee), payout method, history, ledger, statements. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const RD = window.RD;
  const RJ = window.RJ;
  const fmt = EM.fmt;

  const FEE = 0.8;
  const methodLabel = (r, m) => ((m || r.payoutMethod || 'bank') === 'paynow' ? 'PayNow ' + r.paynow : r.bank.name + ' ' + r.bank.acct);

  function CashOut({ close, avail }) {
    const s = EM.useStore(); const r = s.rider;
    const [amt, setAmt] = useState(avail.toFixed(2));
    const v = Number(amt);
    const err = !(v > 0) ? 'Enter an amount' : v < 20 ? 'The minimum is S$20.00' : v > avail ? 'You can cash out up to ' + fmt.money(avail) : null;
    const go = () => {
      if (err) return;
      const id = 'PO-IC-' + String(Math.floor(Math.random() * 9000 + 1000));
      EM.set((st) => { st.payouts.unshift({ id, week: 'Instant cash-out', payDate: EM.TODAY, time: EM.nowHM(), amount: EM.round2(v - FEE), gross: EM.round2(v), fee: FEE, jobs: RD.weekJobs().length, status: 'Processing', instant: true, ms: Date.now(), to: 'PayNow ' + r.paynow }); });
      close();
      EM.toast('Cash-out on its way · ' + fmt.money(v - FEE), { sub: 'To PayNow ' + r.paynow + ' · usually within 5 minutes' });
    };
    return html`<div class="modal-bd col gap-12">
        <${EM.Field} label="Amount" error=${err} hint=${'Available now ' + fmt.money(avail) + ' · this week so far'}>
          <div class="prefix-wrap lg"><span>S$</span><input inputmode="decimal" value=${amt} onInput=${(e) => setAmt(e.target.value.replace(/[^0-9.]/g, ''))} /></div>
        </${EM.Field}>
        <${EM.Summary} rows=${[['Cash out', fmt.money(v > 0 ? v : 0)], ['Instant fee', fmt.money(-FEE)]]} total=${['You receive', fmt.money(Math.max(0, (v > 0 ? v : 0) - FEE))]} note=${'Paid to PayNow ' + r.paynow + '. The rest of this week is paid on Wed, 18 Nov as usual.'} />
      </div>
      <div class="modal-ft">
        <button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-dark" disabled=${!!err} onClick=${go}>${EM.icon('zap', 18)}Cash out now</button>
      </div>`;
  }

  function MethodSheet({ close }) {
    const s = EM.useStore(); const r = s.rider;
    const [m, setM] = useState(r.payoutMethod || 'bank');
    const opts = [['bank', 'landmark', r.bank.name + ' ' + r.bank.acct, 'Bank transfer · ' + r.bank.holder], ['paynow', 'smartphone', 'PayNow ' + r.paynow, 'Linked to your mobile number']];
    return html`<div class="modal-bd col gap-10">
        ${opts.map(([k, ic, l, sub]) => html`<label key=${k} class=${'option-card ' + (m === k ? 'on' : '')}><input type="radio" name="pm" checked=${m === k} onChange=${() => setM(k)} />${EM.icon(ic, 22)}<span class="col gap-2 grow"><b class="small" style="font-size:14px">${l}</b><span class="tiny muted">${sub}</span></span></label>`)}
        <button type="button" class="btn btn-link btn-sm" style="align-self:flex-start;padding:0" onClick=${() => EM.toast('Add a bank account', { tone: 'info', sub: 'Name must match your NRIC · verified with a S$0.01 test transfer' })}>${EM.icon('plus', 16)}Add another bank account</button>
        <span class="tiny muted">Changes apply from the next payout. We text a code to ${r.phone} to confirm.</span>
      </div>
      <div class="modal-ft">
        <button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-dark" disabled=${m === (r.payoutMethod || 'bank')} onClick=${() => { EM.set((st) => { st.rider.payoutMethod = m; }); close(); EM.toast('Payout method updated', { sub: 'From Wed, 11 Nov payouts go to ' + methodLabel(r, m) }); }}>Save</button>
      </div>`;
  }

  function payoutSheet(p, r) {
    EM.sheet({
      title: p.instant ? 'Instant cash-out' : 'Payout for ' + p.week.replace(' – ', ' to '), sub: p.id,
      body: html`<div class="col gap-12">
        <div class="row between"><span class="price-lg">${fmt.money(p.amount)}</span>${h(EM.Status, { s: p.status })}</div>
        <dl class="kv">
          <dt>${p.instant ? 'Requested' : 'Pay date'}</dt><dd>${fmt.date(p.payDate)}${p.time ? ' · ' + p.time : ''}</dd>
          <dt>Period</dt><dd>${p.instant ? 'This week so far' : p.week.replace(' – ', ' to ')}</dd>
          <dt>Jobs</dt><dd>${p.jobs}</dd>
          ${p.instant ? html`<dt>Cashed out</dt><dd>${fmt.money(p.gross)}</dd><dt>Instant fee</dt><dd>${fmt.money(-p.fee)}</dd>` : null}
          <dt>Paid to</dt><dd>${p.to || methodLabel(r)}</dd>
          <dt>Reference</dt><dd class="mono">${p.id}</dd>
        </dl>
        ${p.status === 'Scheduled' && html`<${EM.Note} tone="info">The week closed on Sun 23:59. Banks usually show the money by 18:00 on the pay date.</${EM.Note}>`}
      </div>`,
      actions: [{ label: 'Close', kind: 'secondary' }, { label: 'Download remittance', kind: 'dark', icon: 'download', onClick: (close) => { close(); EM.toast('Downloading ' + p.id + '.pdf', { tone: 'info' }); } }],
    });
  }

  function Wallet() {
    const s = EM.useStore(); const r = s.rider;
    const [allPay, setAllPay] = useState(false);
    const next = s.payouts.find((p) => p.status === 'Scheduled');
    const week = RD.weekJobs();
    const weekTotal = EM.round2(EM.sum(week, (j) => j.payout));
    const cashouts = s.payouts.filter((p) => p.instant && p.payDate >= '2026-11-09');
    const cashed = EM.round2(EM.sum(cashouts, (p) => p.gross));
    const avail = EM.round2(Math.max(0, weekTotal - cashed));
    const balance = EM.round2((next ? next.amount : 0) + avail);
    const history = allPay ? s.payouts : s.payouts.slice(0, 3);
    const golden = (s.history || []).find((j) => j.id === RJ.GOLDEN);
    const byDay = EM.groupBy(week.filter((j) => j.id !== RJ.GOLDEN), 'date');
    const days = Object.keys(byDay).sort().reverse();

    return html`<${EM.Screen} title="Wallet" back="/earnings" tab="earnings">
      <div class="col gap-12">
        <div class="m-card col gap-12">
          <div class="col gap-2"><span class="label muted">Balance</span><span class="sora tnum" style="font-size:36px;line-height:42px;font-weight:800;color:#C4181E;letter-spacing:-0.03em">${fmt.money(balance)}</span></div>
          <div class="col gap-8" style="background:var(--paper-alt);border-radius:12px;padding:12px 14px">
            ${next && html`<div class="row between gap-8 small"><span><b>Next payout · ${fmt.date(next.payDate).replace(' 2026', '')}</b> for ${next.week.replace(' – ', ' to ')}</span><b class="nowrap">${fmt.money(next.amount)}</b></div>`}
            <div class="row between gap-8 small"><span><b>Wed, 18 Nov</b> for this week so far</span><b class="nowrap">${fmt.money(avail)}</b></div>
            ${cashed > 0 && html`<div class="row between gap-8 small muted"><span>Cashed out this week</span><span class="nowrap">${fmt.money(-cashed)}</span></div>`}
          </div>
          <button type="button" class="btn btn-dark btn-block" disabled=${avail < 20} onClick=${() => EM.sheet({ title: 'Instant cash-out', sub: 'To PayNow ' + r.paynow + ' · fee ' + fmt.money(FEE), render: (close) => h(CashOut, { close, avail }) })}>${EM.icon('zap', 18)}${avail >= 20 ? 'Instant cash-out · ' + fmt.money(avail) : 'Nothing to cash out yet'}</button>
          <span class="tiny muted center-t">Arrives in minutes on PayNow · ${fmt.money(FEE)} fee · weekly payouts are free</span>
        </div>

        <div class="m-card col" style="padding:6px 16px">
          <div class="list-row">
            <span class="ico">${EM.icon((r.payoutMethod || 'bank') === 'paynow' ? 'smartphone' : 'landmark', 20)}</span>
            <span class="grow col gap-2"><b class="h3">${methodLabel(r)}</b><span class="tiny muted">Week closes Sun 23:59 · paid the next Wed</span></span>
            <button type="button" class="btn btn-link" onClick=${() => EM.sheet({ title: 'Payout method', sub: 'Where your weekly payouts go', render: (close) => h(MethodSheet, { close }) })}>Change</button>
          </div>
          <div class="list-row">
            <span class="ico">${EM.icon('banknote', 20)}</span>
            <span class="grow col gap-2"><b class="h3">Cash owed S$0.00</b><span class="tiny muted">Commission on cash jobs you collected</span></span>
            <span class="pill ok">Nothing owed</span>
          </div>
        </div>

        <div class="m-card col gap-10">
          <b class="h3" style="font-size:16px">How payouts work</b>
          ${h(EM.Timeline, { items: [{ time: 'Mon–Sun', title: 'You earn', sub: 'Every job adds its payout to this week', state: 'done' }, { time: 'Sun', title: 'Week closes at 23:59', sub: 'Extra charges approved by then are included', state: 'done' }, { time: 'Wed', title: 'Paid to ' + methodLabel(r), sub: 'Next: Wed, 11 Nov · ' + (next ? fmt.money(next.amount) : ''), state: 'current' }] })}
        </div>

        <div class="m-card col" style="padding:14px 16px 6px">
          <b class="h3" style="font-size:16px;padding-bottom:4px">Payout history</b>
          ${history.map((p) => html`<button type="button" key=${p.id} class="list-row" style="padding:10px 0" onClick=${() => payoutSheet(p, r)}>
            <span class="grow col gap-2"><b class="small" style="font-size:14px">${p.instant ? 'Instant cash-out · ' + fmt.dateShort(p.payDate) : fmt.date(p.payDate)}</b><span class="tiny muted">${p.instant ? (p.to || '') + ' · fee ' + fmt.money(p.fee) : p.week.replace(' – ', ' to ') + ' · ' + methodLabel(r)}</span></span>
            <span class="col gap-4" style="align-items:flex-end"><b class="sora nowrap" style="font-size:15px">${fmt.money(p.amount)}</b>${h(EM.Status, { s: p.status, live: p.status === 'Processing' })}</span>
          </button>`)}
          ${s.payouts.length > 3 && html`<button type="button" class="btn btn-link btn-block" style="height:44px" onClick=${() => setAllPay(!allPay)}>${allPay ? 'Show fewer' : 'See all ' + s.payouts.length + ' payouts'}</button>`}
        </div>

        <div class="m-card col gap-10">
          <div class="row between"><b class="h3" style="font-size:16px">Ledger</b><span class="tiny muted">Every credit and debit</span></div>
          ${golden && html`<div class="col gap-6" style="padding-bottom:10px;border-bottom:1px solid var(--line-soft)">
            <div class="row between tiny muted strong"><span>${fmt.dayShort(golden.date).replace(/^(\w+)/, '$1,')} · ${golden.time} · ${golden.id}</span><span>Kopi Lane</span></div>
            ${(() => { const b = RJ.jobBreakdown(golden); return html`
              <div class="row between small"><span>Fare, incl. helper and extra stop</span><span class="tnum">${fmt.money(b.fare, { sign: true })}</span></div>
              ${b.extraAmt ? html`<div class="row between small"><span>${golden.waiting ? 'Waiting fee' : 'Extra charges'}</span><span class="tnum">${fmt.money(b.extraAmt, { sign: true })}</span></div>` : null}
              <div class="row between small muted"><span>Commission 16%</span><span class="tnum">${fmt.money(-b.commission)}</span></div>
              <div class="row between small muted"><span>CPF worker share 13%</span><span class="tnum">${fmt.money(-b.cpf)}</span></div>
              <div class="row between small strong"><span>Net to wallet</span><span class="tnum">${fmt.money(b.payout, { sign: true })}</span></div>`; })()}
          </div>`}
          ${cashouts.map((p) => html`<div key=${p.id} class="row between small" style="padding-bottom:10px;border-bottom:1px solid var(--line-soft)"><span class="col gap-2"><b>Instant cash-out · ${p.time || ''}</b><span class="tiny muted">${p.to} · incl. ${fmt.money(p.fee)} fee</span></span><b class="tnum">${fmt.money(-p.gross)}</b></div>`)}
          ${days.map((d) => html`<div key=${d} class="row between small"><span class="col gap-2"><b>${fmt.dayShort(d).replace(/^(\w+)/, '$1,')} · ${fmt.plural(byDay[d].length, 'job')}</b><span class="tiny muted">Net after commission and CPF</span></span><b class="tnum">${fmt.money(EM.sum(byDay[d], (j) => j.payout), { sign: true })}</b></div>`)}
        </div>

        <div class="m-card col" style="padding:6px 16px">
          <a class="list-row" href=${'#/earnings/slip/' + ((s.slips[0] || {}).month || '2026-10')}>
            <span class="ico">${EM.icon('file-text', 20)}</span>
            <span class="grow col gap-2"><b class="h3">Earnings slips</b><span class="tiny muted">${(s.slips[0] || {}).label || 'October 2026'} slip with CPF is ready</span></span>${EM.icon('chevron-right', 20, { color: '#616161' })}
          </a>
          ${['2026-10', '2026-09'].map((m) => html`<button type="button" key=${m} class="list-row" onClick=${() => EM.toast('Downloading statement-' + m + '.pdf', { tone: 'info', sub: 'Monthly statement · ' + fmt.month(m + '-01') })}>
            <span class="ico">${EM.icon('file-down', 20)}</span>
            <span class="grow col gap-2"><b class="h3">${fmt.month(m + '-01')} statement</b><span class="tiny muted">All jobs, extras, payouts and CPF · PDF</span></span>${EM.icon('download', 20, { color: '#616161' })}
          </button>`)}
        </div>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/wallet', Wallet, { code: 'E02', title: 'Wallet and payouts', flow: 'money' });
})();
