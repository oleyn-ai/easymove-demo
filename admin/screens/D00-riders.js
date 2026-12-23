/* D00 · All riders — directory of every rider: status KPIs, filters, bulk message / suspend / export. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const AD = window.AD;
  const AP = window.AP;
  const fmt = EM.fmt;

  const SUSPEND_REASONS = ['Document expired', 'Safety incident under investigation', 'Fraud investigation', 'Quality score below threshold', 'Repeated cancellations', 'Customer complaint under review', 'Requested by rider'];

  function bulkSuspend(rows, clear) {
    const list = rows.filter((r) => r.status !== 'Suspended');
    if (!list.length) { EM.toast('Selected riders are already suspended', { tone: 'info' }); return; }
    EM.modal({ title: 'Suspend ' + fmt.plural(list.length, 'rider'), sub: 'They stop receiving job offers straight away.', render: (close) => h(BulkSuspend, { list, close, clear }) });
  }
  function BulkSuspend({ list, close, clear }) {
    const [reason, setReason] = useState('');
    const [note, setNote] = useState('');
    const onJob = list.filter((r) => r.status === 'On a job').length;
    return html`<div class="modal-bd col gap-12">
        <div class="row wrap gap-6">${list.slice(0, 8).map((r) => html`<span class="tag outline" key=${r.id}>${r.name}</span>`)}${list.length > 8 ? html`<span class="tag">+${list.length - 8} more</span>` : null}</div>
        ${onJob > 0 && h(EM.Note, { tone: 'warn' }, fmt.plural(onJob, 'rider') + ' on a job will finish the current job first. No new offers are sent.')}
        <${EM.Field} label="Reason" required><select class="select" value=${reason} onChange=${(e) => setReason(e.target.value)}><option value="">Choose a reason</option>${SUSPEND_REASONS.map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Note" optional><textarea class="textarea" rows="2" placeholder="Visible to staff only" value=${note} onInput=${(e) => setNote(e.target.value)}></textarea></${EM.Field}>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-danger-solid" disabled=${!reason} onClick=${() => {
          EM.set((s) => { list.forEach((x) => { const r = s.riders.find((y) => y.id === x.id); if (r) { r.prevStatus = r.status; r.status = 'Suspended'; r.suspension = { reason, until: null, by: s.me.name, date: EM.TODAY, at: EM.nowHM(), note }; r.flags = (r.flags || []).filter((f) => !/^Suspended/.test(f)).concat(['Suspended · ' + reason]); } }); });
          list.forEach((r) => AP.riderAct(r.id, 'Suspended · ' + reason, 'danger'));
          AD.log('Suspended riders', fmt.plural(list.length, 'rider'), reason);
          close(); clear(); EM.toast(fmt.plural(list.length, 'rider') + ' suspended', { tone: 'warn', sub: reason });
        }}>Suspend</button></div>`;
  }

  const exportCols = [['Rider ID', (r) => r.id], ['Name', (r) => r.name], ['Phone', (r) => r.phone], ['Status', (r) => r.status], ['Vehicle', (r) => AP.vehFull(r.vehicle)], ['Plate', (r) => r.plate], ['Licence', (r) => r.licence], ['Zone', (r) => r.zone], ['Area', (r) => r.area], ['Rating', (r) => r.rating], ['Trips', (r) => r.trips], ['Quality score', (r) => r.quality], ['Completion %', (r) => r.completion], ['Residency', (r) => r.residency], ['Joined', (r) => r.joined], ['Next document expiry', (r) => r.nextDocExpiry], ['Earnings this week', (r) => r.weekEarnings]];

  function Riders({ query }) {
    const s = EM.useStore();
    const [q, setQ] = useState(query.q || '');
    const [st, setSt] = useState(query.status || '');
    const [grp, setGrp] = useState('');
    const [zone, setZone] = useState('');
    const [res, setRes] = useState('');
    const [docs, setDocs] = useState(query.docs || '');
    const [view, setView] = useState('all');
    const R = s.riders;
    const soon = (r) => EM.daysBetween(EM.TODAY, r.nextDocExpiry) <= 30;
    const cnt = (f) => R.filter(f).length;
    const k = { online: cnt((r) => r.status === 'Online' || r.status === 'On a job'), job: cnt((r) => r.status === 'On a job'), idle: cnt((r) => r.status === 'Online'), offline: cnt((r) => r.status === 'Offline'), susp: cnt((r) => r.status === 'Suspended'), docs: cnt(soon), fresh: cnt((r) => EM.daysBetween(r.joined, EM.TODAY) <= 30) };
    const VIEWS = {
      all: { label: 'All riders', f: () => true }, top: { label: 'Top rated', f: (r) => r.rating >= 4.9 && r.trips > 100 }, low: { label: 'Quality below 75', f: (r) => r.quality < 75 },
      new: { label: 'Joined in last 30 days', f: (r) => EM.daysBetween(r.joined, EM.TODAY) <= 30 }, heavy: { label: 'Heavy vehicles (Class 4+)', f: (r) => /Class [45]/.test(r.licence) },
    };
    const ql = q.trim().toLowerCase(); const qd = ql.replace(/\D/g, '');
    const rows = R.filter((r) => (!ql || r.name.toLowerCase().includes(ql) || r.id.toLowerCase().includes(ql) || r.plate.toLowerCase().replace(/\s/g, '').includes(ql.replace(/\s/g, '')) || (qd.length >= 4 && r.phone.replace(/\D/g, '').includes(qd)))
      && (!st || (st === 'Online now' ? r.status === 'Online' || r.status === 'On a job' : r.status === st)) && (!grp || EM.vehicle(r.vehicle).group === grp) && (!zone || r.zone === zone) && (!res || r.residency === res)
      && (!docs || (docs === 'soon' ? soon(r) : !soon(r))) && VIEWS[view].f(r));
    const reset = () => { setQ(''); setSt(''); setGrp(''); setZone(''); setRes(''); setDocs(''); setView('all'); };
    const dirty = q || st || grp || zone || res || docs || view !== 'all';
    const kpi = (label, value, sub, onClick, badge, on) => h(EM.Kpi, { label, value: fmt.num(value), sub, onClick, badge, style: on ? 'border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)' : '' });

    const cols = [
      { key: 'name', label: 'Rider', render: (r) => html`<div class="row gap-10"><${EM.Avatar} name=${r.name} size=${34} tone=${r.isNew ? 'tint' : undefined} />
        <div class="col gap-2" style="min-width:0"><a class="strong nowrap" style="color:var(--ink)" href=${'#/riders/' + r.id}>${r.name}</a><span class="sub nowrap">${r.id} · ${r.phone}</span></div></div>` },
      { key: 'vehicle', label: 'Vehicle', sortValue: (r) => EM.VEHICLES.findIndex((v) => v.id === r.vehicle), render: (r) => html`<div class="col gap-2"><span class="nowrap">${AP.vehName(r.vehicle)}</span><span class="sub nowrap">${[AP.vehTon(r.vehicle), r.plate].filter(Boolean).join(' · ')}</span></div>` },
      { key: 'status', label: 'Status', sortValue: (r) => ['On a job', 'Online', 'Offline', 'Suspended'].indexOf(r.status), render: (r) => { const o = r.status === 'On a job' ? AP.activeOrder(r) : null; return html`<div class="col gap-2" style="align-items:flex-start"><${EM.Pill} tone=${AP.riderStatusTone(r.status)}>${r.status}</${EM.Pill}>${o ? html`<a class="sub ref" href=${'#/orders/' + o.id}>${o.id}</a>` : r.status === 'Suspended' && r.suspension ? html`<span class="sub nowrap">${r.suspension.reason}</span>` : null}</div>`; } },
      { key: 'zone', label: 'Zone', render: (r) => html`<div class="col gap-2"><span>${r.zone}</span><span class="sub nowrap">${r.area}</span></div>` },
      { key: 'rating', label: 'Rating', num: true, render: (r) => (r.trips === 0 ? html`<span class="tag info">New</span>` : html`<span class="row gap-4" style="justify-content:flex-end">${EM.icon('star', 13, { fill: '#F5A400', color: '#F5A400' })}${r.rating.toFixed(1)}</span>`) },
      { key: 'trips', label: 'Trips', num: true, render: (r) => fmt.num(r.trips) },
      { key: 'quality', label: 'Quality', num: true, render: (r) => html`<div class="col gap-4" style="align-items:flex-end"><b class=${'tnum ' + (r.quality < 70 ? 't-danger' : r.quality < 85 ? 't-warn' : '')}>${r.quality}</b><div style="width:56px">${h(EM.Progress, { value: r.quality, tone: r.quality < 70 ? 'danger' : r.quality < 85 ? 'warn' : 'ok', thin: true, label: 'Quality score' })}</div></div>` },
      { key: 'nextDocExpiry', label: 'Documents', render: (r) => { const d = EM.daysBetween(EM.TODAY, r.nextDocExpiry); return d <= 30 ? html`<div class="col gap-2" style="align-items:flex-start"><${EM.Pill} tone=${d < 0 ? 'danger' : 'warn'}>${d < 0 ? 'Expired' : 'Expiring ' + fmt.dateShort(r.nextDocExpiry)}</${EM.Pill}><span class="sub">${d < 0 ? '' : fmt.plural(d, 'day') + ' left'}</span></div>` : html`<${EM.Pill} tone="ok">Valid</${EM.Pill}>`; } },
      { key: 'weekEarnings', label: 'This week', num: true, render: (r) => fmt.money(r.weekEarnings) },
      { key: 'joined', label: 'Joined', render: (r) => html`<span class="nowrap">${fmt.dateMed(r.joined)}</span>` },
    ];

    const msgBulk = (rows2, clear) => AP.message({
      to: fmt.plural(rows2.length, 'rider'), sub: rows2.slice(0, 3).map((r) => r.name).join(', ') + (rows2.length > 3 ? ' and ' + (rows2.length - 3) + ' more' : ''),
      templates: [['Document reminder', 'Hi, one of your documents expires soon. Please upload the renewed copy in the rider app under Account > Documents to keep receiving jobs.'], ['East zone demand', 'Demand is high in Tai Seng, Ubi and Paya Lebar this morning. Go online now to get more job offers.'], ['Safety reminder', 'Please secure all cargo with straps before driving off. Thank you for keeping our roads safe.']],
      onSent: (text, ch) => { rows2.forEach((r) => AP.riderAct(r.id, 'Message sent by ' + ch.join(' and ') + ': ' + text.slice(0, 60) + (text.length > 60 ? '…' : ''))); AD.log('Messaged riders', fmt.plural(rows2.length, 'rider'), ch.join(', ')); clear(); EM.toast('Message sent to ' + fmt.plural(rows2.length, 'rider'), { sub: 'By ' + ch.join(' and ') }); },
    });

    return html`<${AD.Shell} active="riders">
      <${EM.PageHeader} eyebrow="Riders" title="All riders" sub=${fmt.num(R.length) + ' riders · ' + k.online + ' online now · ' + k.docs + ' with documents expiring in 30 days'}
        actions=${html`
          <button type="button" class="btn btn-secondary" onClick=${() => AP.download('riders-' + EM.TODAY + '.csv', AP.csv(exportCols, rows))}>${EM.icon('download', 16)}Export CSV</button>
          <a class="btn btn-secondary" href="#/riders/applications">Applications <span class="badge">${(s.applications || []).filter(AP.isPending).length}</span></a>
          <button type="button" class="btn btn-primary" onClick=${() => EM.modal({ title: 'Invite a rider', sub: 'They get a link to apply in the rider app.', size: 'sm', render: (close) => h(Invite, { close }) })}>${EM.icon('user-plus', 16)}Invite rider</button>`} />

      <section aria-label="Rider status" class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(170px,100%),1fr))">
        ${kpi('Online now', k.online, k.job + ' on a job · ' + k.idle + ' idle', () => { setSt(st === 'Online now' ? '' : 'Online now'); }, null, st === 'Online now')}
        ${kpi('On a job', k.job, 'Live in the control tower', () => setSt(st === 'On a job' ? '' : 'On a job'), null, st === 'On a job')}
        ${kpi('Idle', k.idle, 'Online, waiting for offers', () => setSt(st === 'Online' ? '' : 'Online'), null, st === 'Online')}
        ${kpi('Offline', k.offline, 'Not signed in now', () => setSt(st === 'Offline' ? '' : 'Offline'), null, st === 'Offline')}
        ${kpi('Suspended', k.susp, 'No job offers', () => setSt(st === 'Suspended' ? '' : 'Suspended'), k.susp ? h(EM.Pill, { tone: 'danger' }, 'Review') : null, st === 'Suspended')}
        ${kpi('Documents expiring', k.docs, 'Within 30 days · auto-suspend on expiry', () => setDocs(docs === 'soon' ? '' : 'soon'), k.docs ? h(EM.Pill, { tone: 'warn' }, '30 days') : null, docs === 'soon')}
      </section>

      <${AP.FilterCard} onReset=${reset} resetOn=${!!dirty} view=${view} onView=${setView}
        views=${Object.keys(VIEWS).map((id) => ({ id, label: VIEWS[id].label, count: R.filter(VIEWS[id].f).length }))}>
        <${AP.FSearch} label="Search riders" value=${q} onInput=${setQ} placeholder="Name, rider ID, plate or mobile" />
        <${AP.FSel} label="Status" value=${st} onChange=${setSt} all="All statuses" options=${['Online now', 'On a job', 'Online', 'Offline', 'Suspended']} />
        <${AP.FSel} label="Vehicle group" value=${grp} onChange=${setGrp} all="All vehicle groups" options=${EM.VEHICLE_GROUPS.map((g) => ({ value: g.id, label: g.name }))} />
        <${AP.FSel} label="Zone" value=${zone} onChange=${setZone} all="All zones" options=${['Central', 'East', 'North-East', 'North', 'West']} />
        <${AP.FSel} label="Residency" value=${res} onChange=${setRes} all="All residency" options=${['Singapore Citizen', 'Permanent Resident']} />
        <${AP.FSel} label="Documents" value=${docs} onChange=${setDocs} all="Any document status" options=${[{ value: 'soon', label: 'Expiring in 30 days' }, { value: 'ok', label: 'All valid' }]} />
      </${AP.FilterCard}>

      <style>.riders-t .table th,.riders-t .table td{padding-left:9px;padding-right:9px}@media (max-width:1380px){.riders-t .table th:nth-child(5),.riders-t .table td:nth-child(5),.riders-t .table th:nth-child(11),.riders-t .table td:nth-child(11){display:none}}</style>
      <div class="riders-t"><${EM.DataTable} title="Riders" sub=${fmt.num(rows.length) + ' of ' + fmt.num(R.length) + ' riders · select rows for bulk actions'} columns=${cols} rows=${rows} pageSize=${12}
        initialSort=${{ key: 'status', dir: 'asc' }} selectable onRowClick=${(r) => EM.go('/riders/' + r.id)}
        headerRight=${html`<span class="tiny muted row gap-6"><span class="live-dot pulse"></span>Status live as of ${EM.nowHM()}</span>`}
        bulkActions=${[
          { label: 'Message', icon: 'message-square', onClick: msgBulk },
          { label: 'Export CSV', icon: 'download', onClick: (rs, clear) => { AP.download('riders-selected-' + EM.TODAY + '.csv', AP.csv(exportCols, rs)); clear(); } },
          { label: 'Suspend', icon: 'ban', kind: 'danger', onClick: bulkSuspend },
        ]} /></div>
    </${AD.Shell}>`;
  }

  function Invite({ close }) {
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [veh, setVeh] = useState('');
    const [touched, setTouched] = useState(false);
    const phoneErr = phone && !AP.validSgPhone(phone) ? 'Enter an 8-digit Singapore number starting with 8 or 9' : '';
    const ok = name.trim().length >= 2 && AP.validSgPhone(phone) && /^[89]/.test(phone.replace(/\D/g, '').replace(/^65/, '')) && veh;
    return html`<div class="modal-bd col gap-12">
        <${EM.Field} label="Full name" required><input class="input" value=${name} onInput=${(e) => setName(e.target.value)} placeholder="As on NRIC" /></${EM.Field}>
        <${EM.Field} label="Mobile" required error=${touched && phoneErr}><div class="prefix-wrap"><span>+65</span><input inputmode="numeric" value=${phone} onBlur=${() => setTouched(true)} onInput=${(e) => setPhone(e.target.value.replace(/[^\d ]/g, '').slice(0, 9))} placeholder="9123 4567" /></div></${EM.Field}>
        <${EM.Field} label="Vehicle" required><select class="select" value=${veh} onChange=${(e) => setVeh(e.target.value)}><option value="">Choose a vehicle</option>${EM.VEHICLES.map((v) => html`<option value=${v.id}>${AP.vehFull(v.id)}</option>`)}</select></${EM.Field}>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!ok} onClick=${() => { close(); AD.log('Invited rider', name.trim(), AP.fmtSgPhone(phone) + ' · ' + AP.vehFull(veh)); EM.toast('Invite sent to ' + name.trim(), { sub: 'SMS to ' + AP.fmtSgPhone(phone) + ' with the rider app link' }); }}>Send invite</button></div>`;
  }

  EM.screen('/riders', Riders, { code: 'D00', title: 'All riders', flow: 'riders' });
})();
