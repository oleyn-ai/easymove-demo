/* J05 · Job board — scheduled jobs by day, filtered by the rider's saved filters; reserve / release; details sheet. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const RD = window.RD;
  const RJ = window.RJ;
  const fmt = EM.fmt;

  const dayLabel = (j) => (j.day === 'Later' ? fmt.dayShort(j.date) : j.day);
  const sortJobs = (a, b) => (a.date + a.start).localeCompare(b.date + b.start);

  function tagFor(j) {
    if (j.tag === 'favourite') return html`<span class="pill nodot info">${EM.icon('star', 13, { fill: 'currentColor' })}Favourite rider</span>`;
    if (j.tag === 'smaller' || RJ.SMALLER.includes(j.vehicle)) return html`<span class="pill neutral">Smaller job · ${EM.vehicle(j.vehicle).short}</span>`;
    return html`<span class="pill neutral">${EM.vehicle(j.vehicle).short}</span>`;
  }

  async function reserve(j) {
    const s = EM.state();
    const clash = s.board.find((x) => x.reserved && x.id !== j.id && x.date === j.date && x.start < j.end && j.start < x.end);
    if (clash) { EM.toast('Time clash with ' + clash.id, { tone: 'warn', sub: 'You reserved ' + dayLabel(clash) + ' ' + clash.start + ' to ' + clash.end + '. Release it first.' }); return false; }
    const ok = await EM.confirm({ title: 'Reserve this job?', message: dayLabel(j) + ', pickup ' + j.start + ' to ' + j.end + ' at ' + j.from.name + '. We remind you 60 minutes before. Releasing within 2 hours of pickup counts as a late cancellation.', confirmLabel: 'Reserve job' });
    if (!ok) return false;
    EM.set((st) => { const x = st.board.find((b) => b.id === j.id); x.reserved = true; x.reservedAt = EM.nowHM(); });
    EM.toast('Job reserved · ' + j.id, { sub: dayLabel(j) + ' ' + j.start + ' · you earn ≈ ' + fmt.money(RD.earn(j.fare).payout) });
    return true;
  }
  async function release(j) {
    const ok = await EM.confirm({ title: 'Release this job?', message: 'It goes back on the board for other riders. ' + (j.day === 'Today' ? 'Pickup is today, so releasing less than 2 hours before ' + j.start + ' counts as a late cancellation.' : 'No penalty this far ahead.'), confirmLabel: 'Release job', danger: true });
    if (!ok) return false;
    EM.set((st) => { const x = st.board.find((b) => b.id === j.id); x.reserved = false; x.reservedAt = null; });
    EM.toast('Job released', { tone: 'info', sub: j.id + ' is back on the job board' });
    return true;
  }

  function JobDetail({ id, close }) {
    const s = EM.useStore();
    const j = s.board.find((x) => x.id === id);
    const e = RD.earn(j.fare);
    const f = RJ.filters(s);
    const fits = RJ.matches(j, f);
    return html`<div class="modal-bd col gap-12">
        ${h(EM.Map, { height: 170, style: 'border-radius:12px;flex:none', fit: [j.from.area, j.to.area], pad: { t: 46, r: 30, b: 20, l: 30 }, labels: false, routes: [{ stops: [j.from.area, j.to.area] }], pins: [{ at: j.from.area, type: 'pickup', label: j.from.name }, { at: j.to.area, type: 'drop', n: 1 }], ariaLabel: 'Route from ' + j.from.name + ' to ' + j.to.name })}
        <div class="row between gap-8"><div class="col gap-2"><span class="tiny muted">You earn ≈</span><span class="price" style="font-size:26px;line-height:30px">${fmt.money(e.payout)}</span></div>
          <div class="col gap-4" style="align-items:flex-end">${j.reserved ? html`<span class="pill dark">Reserved</span>` : tagFor(j)}${!fits && html`<span class="tag warn">Outside your filters</span>`}</div></div>
        <${EM.RouteBlock} stops=${[{ name: j.from.name, address: j.from.street + ', ' + j.from.area, kind: 'pickup', meta: 'Pickup ' + dayLabel(j) + ' · ' + j.start + ' to ' + j.end }, { name: j.to.name, address: j.to.street + ', ' + j.to.area, meta: j.drops > 1 ? j.drops + ' drop-offs in this area' : '1 drop-off' }]} />
        <dl class="kv"><dt>Merchant</dt><dd>${j.merchant}</dd><dt>Vehicle</dt><dd>${EM.vehicle(j.vehicle).full}</dd><dt>Items</dt><dd>${j.items}</dd><dt>Distance</dt><dd>${fmt.km(j.km)}</dd><dt>Helper</dt><dd>${j.helper ? '1 helper (S$30.00 included)' : 'No helper'}</dd><dt>Payment</dt><dd>${j.pay === 'Cash' ? 'Cash on delivery' : j.pay === 'Card' ? 'Card · no cash to collect' : 'Business order · no cash to collect'}</dd></dl>
        ${j.notes && html`<${EM.Note} tone="neutral" icon="sticky-note">${j.notes}</${EM.Note}>`}
        <${EM.Summary} rows=${[['Fare', fmt.money(j.fare)], ['Commission 16%', fmt.money(-e.commission)], ['Est. CPF worker share', fmt.money(-e.cpf)]]} total=${['You earn ≈', fmt.money(e.payout)]} />
      </div>
      <div class="modal-ft">
        <button type="button" class="btn btn-secondary" onClick=${() => close()}>Close</button>
        ${j.reserved ? html`<button type="button" class="btn btn-danger" onClick=${async () => { if (await release(j)) close(); }}>Release job</button>`
        : html`<button type="button" class="btn btn-primary" onClick=${async () => { if (await reserve(j)) close(); }}>Reserve job</button>`}
      </div>`;
  }
  const openJob = (j) => EM.sheet({ title: j.from.name + ' to ' + j.to.name, sub: j.id + ' · ' + j.merchant, render: (close) => h(JobDetail, { id: j.id, close }) });

  function ReservedList({ close }) {
    const s = EM.useStore();
    const list = s.board.filter((j) => j.reserved).sort(sortJobs);
    return html`<div class="modal-bd col">
        ${list.length === 0 && h(EM.Empty, { icon: 'calendar-x', title: 'No reserved jobs', sub: 'Reserve a scheduled job and it shows here.' })}
        ${list.map((j) => html`<div key=${j.id} class="list-row">
          <span class="ico ink">${EM.icon('calendar-check', 20)}</span>
          <button type="button" class="grow col gap-2" style="border:0;background:none;padding:0;text-align:left;cursor:pointer" onClick=${() => { close(); openJob(j); }}><b class="small">${dayLabel(j)} · ${j.start} to ${j.end}</b><span class="tiny muted">${j.from.name} to ${j.to.name} · ≈ ${fmt.money(RD.earn(j.fare).payout)}</span></button>
          <button type="button" class="btn btn-secondary btn-sm" onClick=${() => release(j)}>Release</button>
        </div>`)}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-dark" onClick=${() => close()}>Done</button></div>`;
  }

  function JobCard({ j, outside }) {
    const e = RD.earn(j.fare);
    return html`<div class="m-card col gap-12" style=${(j.reserved ? 'border-color:#212121;box-shadow:inset 0 0 0 1px #212121;' : '') + (outside ? 'opacity:.62;' : '')}>
      <button type="button" class="col gap-12" style="border:0;background:none;padding:0;text-align:left;cursor:pointer;color:inherit;font:inherit" aria-label=${'View job ' + j.id} onClick=${() => openJob(j)}>
        <div class="row-t between gap-8 w-full">
          <div class="col gap-6" style="align-items:flex-start;min-width:0"><b class="h3" style="font-size:16px">${dayLabel(j)} · ${j.start} to ${j.end}</b>${j.reserved ? html`<span class="pill dark">Reserved</span>` : outside ? html`<span class="tag warn">Outside your filters</span>` : tagFor(j)}</div>
          <div class="col gap-2" style="align-items:flex-end"><span class="price nowrap" style="font-size:22px;line-height:26px">≈ ${fmt.money(e.payout)}</span><span class="tiny muted nowrap">Fare ${fmt.money(j.fare)}</span></div>
        </div>
        <div class="col gap-6 w-full">
          <span class="row gap-10"><i style="width:10px;height:10px;border-radius:999px;border:2.5px solid #EB2127;flex:none"></i><b class="small" style="font-size:14px">${j.from.name}</b><span class="tiny muted ellipsis">${j.from.street}</span></span>
          <span class="row gap-10"><i style="width:10px;height:10px;border-radius:999px;background:#EB2127;flex:none"></i><b class="small" style="font-size:14px">${j.to.name}</b><span class="tiny muted ellipsis">${j.to.street}</span></span>
        </div>
      </button>
      <div class="row between gap-8" style="padding-top:2px">
        <span class="small muted">${fmt.km(j.km)} · ${fmt.plural(j.drops, 'drop-off')} · ${j.items}${j.helper ? ' · helper' : ''}</span>
        ${j.reserved ? html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => release(j)}>Release</button>` : html`<button type="button" class="btn btn-secondary" style="height:40px;padding:0 18px;border-color:#212121" onClick=${() => reserve(j)}>Reserve</button>`}
      </div>
    </div>`;
  }

  function JobBoard({ query }) {
    const s = EM.useStore();
    const f = RJ.filters(s);
    const [tab, setTab] = useState(['Today', 'Tomorrow', 'Later'].includes(query.day) ? query.day : 'Today');
    const [showHidden, setShowHidden] = useState(false);
    useEffect(() => { if (query.job) { const j = (EM.state().board || []).find((x) => x.id === query.job); if (j) { if (j.day !== tab) setTab(j.day); openJob(j); } } }, []);
    const counts = ['Today', 'Tomorrow', 'Later'].map((d) => RJ.board(s, d).shown.length);
    const data = RJ.board(s, tab);
    const reserved = (s.board || []).filter((j) => j.reserved).sort(sortJobs);

    return html`<${EM.Screen} title="Job board" back="/online" tab="jobs" right=${html`<a class="icon-btn round" href="#/filters" aria-label="Edit job filters">${EM.icon('sliders-horizontal', 22)}</a>`}>
      <div class="col gap-12">
        <div style="margin:-16px -20px 0;background:#fff">${h(EM.Tabs, { tabs: ['Today', 'Tomorrow', 'Later'].map((d, i) => ({ id: d, label: d, count: counts[i] })), value: tab, onChange: (d) => { setTab(d); setShowHidden(false); }, style: 'padding:0 12px' })}</div>
        <div class="row gap-8">
          <div class="chips scroll grow">${h(RJ.FilterChips, { f })}</div>
          <a class="btn btn-link btn-sm" href="#/filters">Edit</a>
        </div>
        ${reserved.length > 0 && html`<button type="button" class="m-card row gap-12" style="text-align:left;cursor:pointer;padding:12px 14px;background:#212121;color:#fff;border-color:#212121" onClick=${() => EM.sheet({ title: 'Your reserved jobs', sub: 'Reminders come 60 minutes before pickup', render: (close) => h(ReservedList, { close }) })}>
          <span class="none">${EM.icon('calendar-check', 22)}</span>
          <span class="grow col gap-2"><b class="h3">${fmt.plural(reserved.length, 'reserved job')}</b><span class="tiny" style="color:rgba(255,255,255,.75)">Next: ${dayLabel(reserved[0])} ${reserved[0].start} · ${reserved[0].from.name}</span></span>
          ${EM.icon('chevron-right', 20)}
        </button>`}
        ${!f.scheduled ? h(EM.Empty, { icon: 'calendar-off', title: 'Scheduled jobs are turned off', sub: 'Turn them on in your filters to see jobs booked ahead.', action: html`<a class="btn btn-dark btn-sm" href="#/filters">Edit filters</a>` })
        : data.shown.length === 0 && !showHidden ? h(EM.Empty, { icon: 'search-x', title: 'No jobs match your filters', sub: data.hidden.length ? data.hidden.length + ' jobs on ' + tab.toLowerCase() + "'s board are outside your filters." : 'Check back later. New scheduled jobs are added through the day.' })
        : null}
        ${f.scheduled && data.shown.slice().sort(sortJobs).map((j) => html`<${JobCard} key=${j.id} j=${j} />`)}
        ${f.scheduled && showHidden && data.hidden.slice().sort(sortJobs).map((j) => html`<${JobCard} key=${j.id} j=${j} outside=${true} />`)}
        ${f.scheduled && data.hidden.length > 0 && html`<div class="row between gap-8" style="padding:4px 2px">
          <span class="small muted">${showHidden ? 'Showing ' : ''}${fmt.plural(data.hidden.length, 'job')} outside your filters</span>
          <button type="button" class="btn btn-link btn-sm" onClick=${() => setShowHidden(!showHidden)}>${showHidden ? 'Hide' : 'Show'}</button>
        </div>`}
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/board', JobBoard, { code: 'J05', title: 'Job board', flow: 'jobs' });
})();
