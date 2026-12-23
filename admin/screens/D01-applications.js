/* D01 · Rider applications — pipeline, SLA ageing, check filters, quick actions and bulk approve. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const AD = window.AD;
  const AP = window.AP;
  const fmt = EM.fmt;

  const ageTone = (m) => (m > 48 * 60 ? 't-warn strong' : '');

  async function quickApprove(a) {
    const note = await EM.confirm({ title: 'Approve ' + a.name + '?', message: 'Every check passed. Documents are marked as accepted and a rider account is created. ' + a.name.split(' ')[0] + ' gets a welcome message in the rider app.', input: { label: 'Note', placeholder: 'Optional note for the audit trail', required: false }, confirmLabel: 'Approve', confirmKind: 'ok' });
    if (note === false) return;
    const rid = AP.approveApp(a.id, { note });
    EM.toast(a.name + ' approved', { sub: 'Rider ' + rid + ' created · welcome SMS sent' });
  }
  async function quickReject(a) {
    const code = await EM.confirm({ title: 'Reject ' + a.name + '?', message: 'The applicant is told the reason in the rider app and by SMS.', input: { type: 'select', label: 'Reason code', placeholder: 'Choose a reason', options: AP.APP_REASONS.map((r) => ({ value: r.code, label: r.code + ' · ' + r.label })) }, confirmLabel: 'Reject', danger: true });
    if (!code) return;
    AP.rejectApp(a.id, code, '');
    EM.toast(a.name + ' rejected', { tone: 'warn', sub: code + ' · applicant notified' });
  }
  const assignMe = (a) => {
    AP.updApp(a.id, (x, s) => { x.assignee = s.me.name; x.history.push(AP.histNow('Assigned to ' + s.me.name)); });
    AD.log('Took application', a.id, a.name);
    EM.toast('Assigned to you', { tone: 'info', sub: a.id + ' · ' + a.name });
  };

  function Applications({ query }) {
    const s = EM.useStore();
    const A = s.applications || [];
    const [q, setQ] = useState(query.q || '');
    const [grp, setGrp] = useState('');
    const [cls, setCls] = useState('');
    const [chk, setChk] = useState(query.check || '');
    const [flag, setFlag] = useState('');
    const [age, setAge] = useState('');
    const [view, setView] = useState('pending');
    EM.useNow(30000);

    const pend = A.filter(AP.isPending);
    const state = (a) => AP.appState(a).key;
    const cnt = (k) => pend.filter((a) => state(a) === k).length;
    const failed = pend.filter((a) => state(a) === 'failed');
    const failBy = (k) => failed.filter((a) => AP.appChecks(a).failed.includes(k)).length;
    const ages = pend.map((a) => AP.appAge(a));
    const oldest = ages.length ? Math.max(...ages) : 0;
    const VIEWS = {
      pending: { label: 'All pending', f: AP.isPending },
      failed: { label: 'Failed a check', f: (a) => AP.isPending(a) && state(a) === 'failed' },
      ready: { label: 'Ready to approve', f: (a) => AP.isPending(a) && state(a) === 'ready' },
      old: { label: 'Waiting over 48 h', f: (a) => AP.isPending(a) && AP.appAge(a) > 48 * 60 },
      big: { label: 'Trucks 12ft and up', f: (a) => AP.isPending(a) && AP.unladen(a.vehicle, a.unladen) >= 2900 },
      mine: { label: 'Assigned to me', f: (a) => AP.isPending(a) && a.assignee === s.me.name },
      decided: { label: 'Decided', f: (a) => !AP.isPending(a) },
    };
    const ql = q.trim().toLowerCase();
    const rows = A.filter((a) => VIEWS[view].f(a)
      && (!ql || a.name.toLowerCase().includes(ql) || a.id.toLowerCase().includes(ql) || a.plate.toLowerCase().replace(/\s/g, '').includes(ql.replace(/\s/g, '')) || a.phone.replace(/\D/g, '').includes(ql.replace(/\D/g, '') || '§'))
      && (!grp || EM.vehicle(a.vehicle).group === grp) && (!cls || a.licence === cls)
      && (!chk || state(a) === chk) && (!flag || AP.appFlags(a).includes(flag))
      && (!age || (age === 'u24' ? AP.appAge(a) < 1440 : age === '24-48' ? AP.appAge(a) >= 1440 && AP.appAge(a) <= 2880 : AP.appAge(a) > 2880)));
    const reset = () => { setQ(''); setGrp(''); setCls(''); setChk(''); setFlag(''); setAge(''); setView('pending'); };
    const dirty = q || grp || cls || chk || flag || age || view !== 'pending';
    const toView = (v) => { setChk(''); setView(view === v && v !== 'pending' ? 'pending' : v); };
    const on = (v) => (view === v && (v !== 'pending' || chk) ? 'border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)' : '');

    const cols = [
      { key: 'name', label: 'Applicant', sortValue: (a) => a.name, render: (a) => html`<div class="col gap-2"><a class="strong nowrap" style="color:var(--ink)" href=${'#/riders/applications/' + a.id}>${a.name}</a><span class="sub nowrap">Applied ${fmt.dayShort(a.date)}, ${a.time}</span>${a.assignee && AP.isPending(a) ? html`<span class="sub nowrap row gap-4">${EM.icon('user', 11)}${a.assignee}</span>` : null}</div>` },
      { key: 'vehicle', label: 'Vehicle', sortValue: (a) => AP.unladen(a.vehicle, a.unladen), render: (a) => html`<div class="col gap-2"><span class="nowrap">${AP.vehName(a.vehicle)}</span><span class="sub nowrap">${[AP.vehTon(a.vehicle), a.plate].filter(Boolean).join(' · ')}</span></div>` },
      { key: 'myinfo', label: 'Myinfo', sort: false, render: (a) => h(AP.CheckPill, { c: AP.appChecks(a).myinfo }) },
      { key: 'licence', label: 'Licence vs vehicle', sort: false, render: (a) => h(AP.CheckPill, { c: AP.appChecks(a).licence }) },
      { key: 'insurance', label: 'Insurance', sort: false, render: (a) => h(AP.CheckPill, { c: AP.appChecks(a).insurance }) },
      { key: 'liveness', label: 'Liveness', num: false, sortValue: (a) => a.liveness || 0, render: (a) => h(AP.CheckPill, { c: AP.appChecks(a).liveness }) },
      { key: 'training', label: 'Training', sortValue: (a) => a.training, render: (a) => h(AP.CheckPill, { c: AP.appChecks(a).training }) },
      { key: 'age', label: view === 'decided' ? 'Time to decision' : 'Age in queue', num: true, sortValue: (a) => AP.appAge(a), render: (a) => html`<span class=${'nowrap ' + (AP.isPending(a) ? ageTone(AP.appAge(a)) : '')}>${AP.fmtAge(AP.appAge(a))}</span>` },
      { key: 'status', label: 'Status', sortValue: (a) => ['failed', 'ready', 'review', 'waiting', 'running', 'approved', 'rejected'].indexOf(state(a)), render: (a) => { const st = AP.appState(a); return html`<${EM.Pill} tone=${st.tone}>${st.label}</${EM.Pill}>`; } },
      { key: 'act', label: '', sort: false, render: (a) => { const st = state(a); return html`<div class="row gap-4" style="justify-content:flex-end">
        ${h(EM.Menu, { align: 'right', width: 210, ariaLabel: 'More actions for ' + a.name, trigger: (t, o) => html`<button type="button" class="btn btn-ghost btn-xs btn-icon" aria-label=${'More actions for ' + a.name} aria-expanded=${o} onClick=${t}>${EM.icon('ellipsis', 16)}</button>`,
          items: [
            { label: 'Open review', icon: 'file-search', onClick: () => EM.go('/riders/applications/' + a.id) },
            AP.isPending(a) && a.assignee !== s.me.name ? { label: 'Assign to me', icon: 'user-check', onClick: () => assignMe(a) } : null,
            AP.isPending(a) ? { label: st === 'ready' ? 'Approve' : 'Approve (checks not passed)', icon: 'check', disabled: st !== 'ready', onClick: () => quickApprove(a) } : null,
            AP.isPending(a) ? { label: 'Reject with reason', icon: 'x', danger: true, onClick: () => quickReject(a) } : null,
            a.riderId ? { label: 'Open rider profile', icon: 'user', onClick: () => EM.go('/riders/' + a.riderId) } : null,
          ] })}</div>`; } },
    ];

    const bulkApprove = async (sel, clear) => {
      const clean = sel.filter((a) => state(a) === 'ready');
      if (!clean.length) { EM.toast('No clean applications selected', { tone: 'warn', sub: 'Only applications where every check passed can be bulk approved.' }); return; }
      const ok = await EM.confirm({ title: 'Approve ' + fmt.plural(clean.length, 'application') + '?', message: (sel.length > clean.length ? (sel.length - clean.length) + ' selected application' + (sel.length - clean.length === 1 ? '' : 's') + ' did not pass every check and will be skipped. ' : '') + 'Rider accounts are created and each applicant gets a welcome message.', confirmLabel: 'Approve ' + clean.length, confirmKind: 'ok' });
      if (!ok) return;
      clean.forEach((a) => AP.approveApp(a.id, { note: 'Bulk approved · all checks passed' }));
      clear();
      EM.toast(fmt.plural(clean.length, 'application') + ' approved', { sub: 'Rider accounts created · ' + (sel.length - clean.length) + ' skipped' });
    };
    const bulkAssign = (sel, clear) => { EM.set((st) => sel.forEach((x) => { const a = st.applications.find((y) => y.id === x.id); if (a && AP.isPending(a)) { a.assignee = st.me.name; a.history.push(AP.histNow('Assigned to ' + st.me.name)); } })); AD.log('Took applications', fmt.plural(sel.length, 'application')); clear(); EM.toast(fmt.plural(sel.length, 'application') + ' assigned to you', { tone: 'info' }); };
    const exportCols = [['Application', (a) => a.id], ['Applicant', (a) => a.name], ['Mobile', (a) => a.phone], ['Applied', (a) => a.date + ' ' + a.time], ['Vehicle', (a) => AP.vehFull(a.vehicle)], ['Plate', (a) => a.plate], ['Licence', (a) => a.licence], ['Licence check', (a) => AP.appChecks(a).licence.label], ['Insurance', (a) => AP.appChecks(a).insurance.label], ['Liveness', (a) => a.liveness == null ? 'Pending' : a.liveness + '%'], ['Training', (a) => a.training + ' of 5'], ['Age in queue', (a) => AP.fmtAge(AP.appAge(a))], ['Status', (a) => AP.appState(a).label], ['Assigned to', (a) => a.assignee || '']];

    return html`<${AD.Shell} active="applications">
      <${EM.PageHeader} eyebrow="Riders" title="Rider applications" sub=${pend.length + ' pending · oldest waiting ' + AP.fmtAge(oldest)}
        actions=${html`
          <button type="button" class="btn btn-secondary" onClick=${() => AP.download('rider-applications-' + EM.TODAY + '.csv', AP.csv(exportCols, rows))}>${EM.icon('download', 16)}Export CSV</button>
          <a class="btn btn-secondary" href=${'#/riders/applications/' + ((pend.slice().sort((a, b) => AP.appAge(b) - AP.appAge(a))[0] || {}).id || 'APP-77141')}>Review oldest ${EM.icon('arrow-right', 16)}</a>`} />

      <section aria-label="Queue summary" class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr))">
        <${EM.Kpi} label="Pending" value=${pend.length} sub=${cnt('running') + ' with checks still running'} onClick=${() => toView('pending')} style=${on('pending')} />
        <${EM.Kpi} label="Failed a check" value=${failed.length} badge=${failed.length ? h(EM.Pill, { tone: 'danger' }, 'Review') : null} sub=${'Licence ' + failBy('licence') + ' · insurance ' + failBy('insurance') + ' · liveness ' + failBy('liveness')} onClick=${() => toView('failed')} style=${on('failed')} />
        <${EM.Kpi} label="Waiting for documents" value=${cnt('waiting')} sub="Applicant reminded after 24 h" onClick=${() => { setView('pending'); setChk(chk === 'waiting' ? '' : 'waiting'); }} style=${chk === 'waiting' ? on(view) : ''} />
        <${EM.Kpi} label="Ready to approve" value=${cnt('ready')} badge=${h(EM.Pill, { tone: 'ok' }, 'All pass')} sub="Every check passed" onClick=${() => toView('ready')} style=${on('ready')} />
        <${EM.Kpi} label="Median time to decision" value="1 d 6 h" sub="Last 30 days · target under 2 d" />
      </section>

      <${AP.FilterCard} onReset=${reset} resetOn=${!!dirty} view=${view} onView=${(v) => { setChk(''); setView(v); }}
        views=${Object.keys(VIEWS).map((id) => ({ id, label: VIEWS[id].label, count: A.filter(VIEWS[id].f).length }))}>
        <${AP.FSearch} label="Search applicants" value=${q} onInput=${setQ} placeholder="Name, mobile, plate or APP ID" />
        <${AP.FSel} label="Vehicle group" value=${grp} onChange=${setGrp} all="All vehicle groups" options=${EM.VEHICLE_GROUPS.map((g) => ({ value: g.id, label: g.name }))} />
        <${AP.FSel} label="Licence class" value=${cls} onChange=${setCls} all="Any licence class" options=${['Class 2B', 'Class 3', 'Class 4', 'Class 5']} />
        <${AP.FSel} label="Check status" value=${chk} onChange=${setChk} all="Any check status" options=${[{ value: 'failed', label: 'Failed a check' }, { value: 'waiting', label: 'Waiting for documents' }, { value: 'ready', label: 'Ready to approve' }, { value: 'running', label: 'Checks running' }, { value: 'review', label: 'In review' }]} />
        <${AP.FSel} label="Flags" value=${flag} onChange=${setFlag} all="Any flag" options=${['Licence mismatch', 'Selfie low score', 'Expiring insurance', 'Use clause missing', 'Insurance missing']} />
        <${AP.FSel} label="Age in queue" value=${age} onChange=${setAge} all="Any age" options=${[{ value: 'u24', label: 'Under 24 h' }, { value: '24-48', label: '24 to 48 h' }, { value: 'o48', label: 'Over 48 h' }]} />
      </${AP.FilterCard}>

      <style>.apps-t .table th,.apps-t .table td{padding-left:5px;padding-right:5px}.apps-t .pill{padding:0 8px;gap:5px}.apps-t .table th:first-child,.apps-t .table td:first-child{padding-left:14px}.apps-t .table th:last-child,.apps-t .table td:last-child{padding-right:12px}@media (max-width:1380px){.apps-t .table th,.apps-t .table td{padding-left:4px;padding-right:4px}.apps-t .table th:nth-child(4),.apps-t .table td:nth-child(4),.apps-t .table th:nth-child(8),.apps-t .table td:nth-child(8){display:none}}</style>
      <div class="apps-t"><${EM.DataTable} key=${view} title=${view === 'decided' ? 'Decided applications' : VIEWS[view].label === 'All pending' ? 'Pending applications' : VIEWS[view].label}
        sub=${'Checks refresh as documents arrive · updated ' + EM.nowHM()} columns=${cols} rows=${rows} pageSize=${10} selectable
        initialSort=${view === 'decided' ? { key: 'age', dir: 'asc' } : null}
        tabs=${view === 'pending' ? { key: 'status', options: [{ value: 'all', label: 'All' }, { value: 'New', label: 'New' }, { value: 'In review', label: 'In review' }, { value: 'Pending documents', label: 'Pending documents' }] } : null}
        onRowClick=${(a) => EM.go('/riders/applications/' + a.id)}
        headerRight=${html`<span class="tiny muted">${fmt.num(A.filter((a) => a.status === 'Approved').length)} approved · ${fmt.num(A.filter((a) => a.status === 'Rejected').length)} rejected this fortnight</span>`}
        bulkActions=${[
          { label: 'Approve clean', icon: 'check-check', kind: 'ok', onClick: bulkApprove },
          { label: 'Assign to me', icon: 'user-check', onClick: bulkAssign },
          { label: 'Export CSV', icon: 'download', onClick: (sel, clear) => { AP.download('applications-selected.csv', AP.csv(exportCols, sel)); clear(); } },
        ]} /></div>

      ${h(EM.Note, { tone: 'neutral', icon: 'info' }, 'Licence rule: Class 3 covers goods vehicles up to 2,500 kg unladen; Class 4 above that (3,000 kg for electric vans). Checked against the LTA unladen weight.')}
    </${AD.Shell}>`;
  }

  EM.screen('/riders/applications', Applications, { code: 'D01', title: 'Applications', flow: 'riders' });
})();
