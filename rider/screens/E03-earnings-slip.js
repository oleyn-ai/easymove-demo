/* E03 · Earnings slip and CPF — month selector over s.slips, CPF maths for platform workers, download / share. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html } = EM;
  const RD = window.RD;
  const fmt = EM.fmt;

  function Slip({ params }) {
    const s = EM.useStore();
    const r = s.rider;
    const slips = (s.slips || []).slice().sort((a, b) => b.month.localeCompare(a.month));
    const i = Math.max(0, slips.findIndex((x) => x.month === params.month));
    const sl = slips[i];
    if (!sl) return html`<${EM.Screen} title="Earnings slip" back="/earnings">${EM.h(EM.Empty, { icon: 'file-x', title: 'No slips yet', sub: 'Your first slip arrives on the 1st of next month.' })}</${EM.Screen}>`;
    const first = sl.month + '-01';
    const last = EM.addDays(EM.addDays(first, 32).slice(0, 8) + '01', -1);
    const deduction = EM.round2(sl.gross * RD.EXPENSE_DEDUCTION);
    const netPaid = EM.round2(sl.gross - sl.cpfWorker);
    const totalCpf = EM.round2(sl.cpfWorker + sl.cpfOperator);
    const mon = fmt.month(first).split(' ')[0];
    const due = EM.addDays(sl.issued, 13);
    const go = (k) => EM.go('/earnings/slip/' + slips[k].month, { replace: true });
    const file = 'earnings-slip-' + sl.month + '.pdf';
    const share = () => { try { navigator.clipboard && navigator.clipboard.writeText('https://rider.easymove.com/slips/' + sl.month); } catch (e) { /* ignore */ } EM.toast('Share link copied', { tone: 'info', sub: 'Valid for 7 days · for loan or rental applications' }); };

    const footer = html`<div class="row gap-12">
      <button type="button" class="btn btn-secondary" style="flex:1" onClick=${() => EM.toast('Downloading ' + file, { tone: 'info', sub: sl.label + ' · ' + sl.jobs + ' jobs · signed by EasyMove' })}>${EM.icon('download', 18)}Download PDF</button>
      <button type="button" class="btn btn-primary" style="flex:1" onClick=${() => EM.back('/earnings')}>Done</button>
    </div>`;

    return html`<${EM.Screen} title="Earnings slip" back="/earnings" right=${html`<button type="button" class="icon-btn round" aria-label="Share slip" onClick=${share}>${EM.icon('share-2', 20)}</button>`} footer=${footer}>
      <div class="col gap-12">
        <div class="row gap-4">
          <button type="button" class="icon-btn round" aria-label="Previous month" disabled=${i >= slips.length - 1} style=${i >= slips.length - 1 ? 'opacity:.35' : ''} onClick=${() => go(i + 1)}>${EM.icon('chevron-left', 22)}</button>
          <div class="grow col center gap-2"><b class="sora" style="font-size:20px;line-height:26px">${sl.label}</b><span class="tiny muted">Platform work earnings slip</span></div>
          <button type="button" class="icon-btn round" aria-label="Next month" disabled=${i === 0} style=${i === 0 ? 'opacity:.35' : ''} onClick=${() => go(i - 1)}>${EM.icon('chevron-right', 22)}</button>
        </div>

        <div class="m-card col gap-12">
          <div class="row-t between gap-8">
            <div class="col gap-2"><b class="h3" style="font-size:16px">${r.name}</b><span class="tiny muted">NRIC ${r.nric} · 1 to ${fmt.dateShort(last)} ${last.slice(0, 4)}</span></div>
            <span class="pill neutral">${sl.jobs} jobs</span>
          </div>
          <div class="col gap-2"><span class="small strong">Net paid to you</span><span class="sora tnum" style="font-size:34px;line-height:40px;font-weight:800;color:#C4181E;letter-spacing:-0.03em">${fmt.money(netPaid)}</span></div>
          <${EM.Summary} rows=${[
            ['Gross earnings', fmt.money(sl.gross)],
            ['Fixed expense deduction 60%', fmt.money(-deduction)],
            html`<div class="srow sub"><span>Net earnings for CPF</span><span>${fmt.money(sl.net)}</span></div>`,
            ['CPF worker share 13%', fmt.money(-sl.cpfWorker)],
          ]} total=${['Net paid', fmt.money(netPaid)]} />
          <div class="row-t between gap-8"><span class="col gap-2"><b class="small" style="font-size:14px">CPF operator share 7%</b><span class="tiny muted">Paid by EasyMove on top, not taken from you</span></span><b class="sora nowrap" style="font-size:16px">${fmt.money(sl.cpfOperator)}</b></div>
          <div class="divider"></div>
          <div class="row between gap-8"><b class="small" style="font-size:14px">Total paid into your CPF</b><b class="sora nowrap" style="font-size:16px">${fmt.money(totalCpf)}</b></div>
          <span class="tiny muted">Sent to the CPF Board for ${mon} by ${fmt.date(due)} · slip issued ${fmt.date(sl.issued)}</span>
        </div>

        <div class="m-card row-t gap-12">
          <span class="row center none" style="width:40px;height:40px;border-radius:999px;background:var(--info-bg);color:var(--info)">${EM.icon('circle-help', 22)}</span>
          <div class="col gap-6">
            <b class="h3" style="font-size:16px">Why is CPF deducted?</b>
            <span class="small" style="color:#424242">Under the Platform Workers Act, CPF applies to riders born in or after 1995. We take off a fixed 60% for vehicle costs, set aside 13% of what's left for your CPF, and add our own 7%. Rates rise each year until 2029.</span>
            <div class="row gap-12 wrap">
              <button type="button" class="btn btn-link btn-sm" style="padding:0" onClick=${() => EM.toast('Opening the CPF app', { tone: 'info', sub: 'Your Ordinary, Special and MediSave accounts' })}>Check my CPF balance</button>
              <a class="btn btn-link btn-sm" style="padding:0" href="#/inbox">Ask a question</a>
            </div>
          </div>
        </div>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/earnings/slip/:month', Slip, { code: 'E03', title: 'Earnings slip and CPF', flow: 'money', demo: '/earnings/slip/2026-10' });
})();
