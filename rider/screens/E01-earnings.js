/* E01 · Earnings — today / week / month, totals from s.history (+ archive), online hours, daily bars, jobs list, payout and slips. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const RJ = window.RJ;
  const fmt = EM.fmt;

  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const hrs = (m) => (Math.round((m / 60) * 10) / 10).toFixed(1) + ' h';

  function Earnings() {
    const s = EM.useStore();
    EM.useNow(20000);
    const [mode, setMode] = useState('week');
    const [wi, setWi] = useState(0);
    const [mi, setMi] = useState(0);
    const [all, setAll] = useState(false);
    const slips = (s.slips || []).slice().sort((a, b) => b.month.localeCompare(a.month));
    const next = (s.payouts || []).find((p) => p.status === 'Scheduled');

    let jobs = [], total = 0, mins = 0, nav = null, lead = '', chart = null, slip = null, listTitle = 'Jobs';
    if (mode === 'today') {
      jobs = RJ.jobsIn(s, EM.TODAY, EM.TODAY); mins = RJ.todayMins(s);
      lead = 'Earned today, after commission and CPF'; listTitle = 'Jobs today';
      nav = html`<b class="h3">${fmt.date(EM.TODAY)}</b>`;
      const slots = [6, 8, 10, 12, 14, 16, 18];
      chart = { data: slots.map((hh) => ({ label: String(hh).padStart(2, '0'), value: EM.round2(EM.sum(jobs.filter((j) => fmt.toMins(j.time) >= hh * 60 && fmt.toMins(j.time) < hh * 60 + 120), (j) => j.payout)) })) };
    } else if (mode === 'week') {
      const mon = RJ.WEEK_MONS[wi]; const sun = EM.addDays(mon, 6);
      jobs = RJ.jobsIn(s, mon, sun); mins = RJ.weekOnlineMins(s, mon);
      lead = wi === 0 ? 'Earned this week, after commission and CPF' : 'Earned this week, after commission and CPF · paid ' + fmt.dateShort(EM.addDays(mon, 9));
      listTitle = wi === 0 ? 'Jobs this week' : 'Jobs that week';
      nav = html`<button type="button" class="icon-btn round" aria-label="Previous week" disabled=${wi >= RJ.WEEK_MONS.length - 1} onClick=${() => { setWi(wi + 1); setAll(false); }}>${EM.icon('chevron-left', 22)}</button>
        <b class="h3 grow center-t">${RJ.weekLabel(mon)}</b>
        <button type="button" class="icon-btn round" aria-label="Next week" disabled=${wi === 0} style=${wi === 0 ? 'opacity:.35' : ''} onClick=${() => { setWi(wi - 1); setAll(false); }}>${EM.icon('chevron-right', 22)}</button>`;
      chart = { data: DAYS.map((d, i) => { const day = EM.addDays(mon, i); return { label: d, value: EM.round2(EM.sum(jobs.filter((j) => j.date === day), (j) => j.payout)), color: day === EM.TODAY ? '#EB2127' : undefined }; }) };
    } else {
      const months = [{ month: '2026-11', label: 'November 2026' }].concat(slips);
      const m = months[mi];
      nav = html`<button type="button" class="icon-btn round" aria-label="Previous month" disabled=${mi >= months.length - 1} onClick=${() => { setMi(mi + 1); setAll(false); }}>${EM.icon('chevron-left', 22)}</button>
        <b class="h3 grow center-t">${m.label}${mi === 0 ? ' so far' : ''}</b>
        <button type="button" class="icon-btn round" aria-label="Next month" disabled=${mi === 0} style=${mi === 0 ? 'opacity:.35' : ''} onClick=${() => { setMi(mi - 1); setAll(false); }}>${EM.icon('chevron-right', 22)}</button>`;
      if (mi === 0) {
        jobs = RJ.jobsIn(s, '2026-11-01', '2026-11-30'); mins = RJ.weekMins(s) + RJ.ARCH[0].mins;
        lead = 'Earned in November so far, after commission and CPF'; listTitle = 'Jobs in November';
        chart = { data: Array.from({ length: 15 }, (_, i) => { const day = '2026-11-' + String(i + 1).padStart(2, '0'); return { label: String(i + 1), value: EM.round2(EM.sum(jobs.filter((j) => j.date === day), (j) => j.payout)), color: day === EM.TODAY ? '#EB2127' : undefined }; }), labelEvery: 2 };
      } else { slip = m; }
    }
    if (!slip) total = EM.round2(EM.sum(jobs, (j) => j.payout));
    const shown = all ? jobs : jobs.slice(0, 4);
    const kpi = (v, l) => html`<div class="col gap-2 grow"><b class="sora" style="font-size:18px;line-height:24px">${v}</b><span class="tiny muted">${l}</span></div>`;

    return html`<${EM.Screen} title="Earnings" back="/home" tab="earnings">
      <div class="col gap-12">
        ${h(EM.Tabs, { kind: 'seg-red', block: true, tabs: [{ id: 'today', label: 'Today' }, { id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }], value: mode, onChange: (v) => { setMode(v); setAll(false); }, style: 'background:#fff;border:1px solid var(--line);padding:4px;border-radius:14px' })}

        <div class="m-card col gap-12">
          <div class="row gap-4" style="min-height:40px;justify-content:center">${nav}</div>
          ${slip ? html`
            <span class="small muted">Net paid in ${slip.label}, after CPF</span>
            <span class="sora" style="font-size:38px;line-height:44px;font-weight:800;color:#C4181E;letter-spacing:-0.03em">${fmt.money(EM.round2(slip.gross - slip.cpfWorker))}</span>
            <div class="row gap-8" style="background:var(--paper-alt);border-radius:12px;padding:12px 14px">${kpi(slip.jobs, 'jobs')}${kpi(fmt.money(slip.gross, { dp: 0 }), 'gross earnings')}${kpi(fmt.money(slip.cpfWorker), 'CPF saved')}</div>
            <a class="btn btn-secondary btn-block" href=${'#/earnings/slip/' + slip.month}>${EM.icon('file-text', 18)}Open ${slip.label.split(' ')[0]} earnings slip</a>`
          : html`
            <span class="small muted">${lead}</span>
            <span class="sora tnum" style="font-size:38px;line-height:44px;font-weight:800;color:#C4181E;letter-spacing:-0.03em">${fmt.money(total)}</span>
            <div class="row gap-8" style="background:var(--paper-alt);border-radius:12px;padding:12px 14px">${kpi(jobs.length, jobs.length === 1 ? 'job' : 'jobs')}${kpi(hrs(mins), 'online')}${kpi(mins ? fmt.money(total / (mins / 60)) : '—', 'per hour')}</div>
            ${h(EM.BarChart, { data: chart.data, height: 150, valueLabel: 'all', labelEvery: chart.labelEvery || 1, format: (v) => (v ? fmt.money(v, { dp: 0 }) : ''), ariaLabel: 'Earnings by ' + (mode === 'today' ? 'time of day' : 'day') })}`}
        </div>

        ${next && html`<a class="m-card row gap-12" href="#/wallet" style="color:inherit">
          <span class="row center none" style="width:44px;height:44px;border-radius:12px;background:var(--paper-alt)">${EM.icon('wallet', 22)}</span>
          <span class="grow col gap-2"><b class="h3">Next payout · ${fmt.date(next.payDate).replace(' 2026', '')}</b><span class="tiny muted">For ${next.week.replace(' – ', ' to ')} · Wallet and payouts</span></span>
          <b class="sora" style="font-size:17px">${fmt.money(next.amount)}</b>${EM.icon('chevron-right', 20, { color: '#616161' })}
        </a>`}

        ${!slip && html`<div class="m-card col" style="padding:14px 16px 6px">
          <div class="row between" style="padding-bottom:6px"><b class="h3" style="font-size:16px">${listTitle}</b><span class="tiny muted">Net to you</span></div>
          ${jobs.length === 0 && h(EM.Empty, { icon: 'calendar-x', title: 'No jobs yet', sub: 'Go online to get offers.' })}
          ${shown.map((j) => html`<button type="button" key=${j.id} class="list-row" style="padding:10px 0" onClick=${() => RJ.jobEarnSheet(j)}>
            <span class="grow col gap-2" style="min-width:0"><b class="small" style="font-size:14px">${j.from} → ${j.to}</b><span class="tiny muted">${fmt.dayShort(j.date)} · ${j.time} · ${j.id}${j.waiting ? ' · incl. waiting fee' : ''}</span></span>
            <b class="sora nowrap" style="font-size:15px">${fmt.money(j.payout)}</b></button>`)}
          ${jobs.length > 4 && html`<button type="button" class="btn btn-link btn-block" style="height:44px" onClick=${() => setAll(!all)}>${all ? 'Show fewer' : 'See all ' + jobs.length + ' jobs'}</button>`}
        </div>`}

        <a class="m-card row gap-12" href=${'#/earnings/slip/' + (slips[0] ? slips[0].month : '2026-10')} style="color:inherit">
          <span class="row center none" style="width:44px;height:44px;border-radius:12px;background:var(--paper-alt)">${EM.icon('file-text', 22)}</span>
          <span class="grow col gap-2"><b class="h3">Earnings slips</b><span class="tiny muted">${slips[0] ? slips[0].label + ' slip with CPF is ready' : 'Monthly slips with CPF'}</span></span>
          ${EM.icon('chevron-right', 20, { color: '#616161' })}
        </a>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/earnings', Earnings, { code: 'E01', title: 'Earnings', flow: 'money' });
})();
