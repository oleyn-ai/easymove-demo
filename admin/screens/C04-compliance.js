/* C04 · Compliance centre — rider documents expiring (reminders, auto-suspend, mark renewed), Platform Workers Act
   (CPF eligibility, WICA cover, CPF runs), work-injury register, licence-to-vehicle checks, merchant KYC, PDPA requests,
   policies, regulatory calendar and an audit-pack export. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const AD = window.AD;
  const AT = window.AT;
  const fmt = EM.fmt;
  const TODAY = EM.TODAY;

  const dl = (d) => AT.daysLeft(d.expiry);
  const dlTone = (n) => (n <= 7 ? 'danger' : n <= 14 ? 'warn' : 'neutral');
  const comp = (fn) => EM.set((s) => fn(s.compliance, s));

  function remind(docs) {
    const ids = docs.map((d) => d.id);
    comp((c) => c.docs.forEach((d) => { if (ids.includes(d.id)) { d.reminders += 1; d.lastReminder = EM.nowHM(); d.lastReminderDate = TODAY; } }));
    if (docs.length === 1) AD.log('Sent document reminder', docs[0].rider, docs[0].doc + ' · expires ' + fmt.dateMed(docs[0].expiry));
    else AD.log('Sent document reminders', fmt.plural(docs.length, 'rider'), 'Push, SMS and email · ' + docs.map((d) => d.riderId).join(', '));
    EM.toast(docs.length === 1 ? 'Reminder sent to ' + docs[0].rider : 'Reminders sent to ' + fmt.plural(docs.length, 'rider'), { sub: 'Push notification, SMS and email' });
  }

  function RenewForm({ docs, close }) {
    const def = EM.addDays(docs[0].expiry, 365);
    const [date, setDate] = useState(def);
    const [num, setNum] = useState('');
    const ok = /^\d{4}-\d{2}-\d{2}$/.test(date) && EM.daysBetween(TODAY, date) > 30;
    const save = () => {
      const ids = docs.map((d) => d.id);
      EM.set((s) => {
        s.compliance.docs.forEach((d) => { if (ids.includes(d.id)) { d.status = 'Renewed'; d.newExpiry = date; d.renewedBy = s.me.name; d.renewedAt = EM.nowHM(); if (num.trim() && docs.length === 1) d.number = num.trim(); } });
        docs.forEach((d) => { const rd = s.riders.find((x) => x.id === d.riderId); if (rd) { rd.docsExpiring = 0; rd.nextDocExpiry = date; } });
      });
      AD.log(docs.length === 1 ? 'Marked document renewed' : 'Marked documents renewed', docs.length === 1 ? docs[0].rider : fmt.plural(docs.length, 'rider'), (docs.length === 1 ? docs[0].doc + ' · ' : '') + 'new expiry ' + fmt.dateMed(date));
      EM.toast(docs.length === 1 ? docs[0].doc + ' renewed' : fmt.plural(docs.length, 'document') + ' renewed', { sub: 'Valid to ' + fmt.dateMed(date) + ' · removed from the expiry list' });
      close(true);
    };
    return html`<div class="modal-bd col gap-14">
        ${docs.length === 1 ? html`<dl class="at-dl"><dt>Rider</dt><dd>${docs[0].rider} · ${docs[0].riderId}</dd><dt>Document</dt><dd>${docs[0].doc} · ${docs[0].number}</dd><dt>Current expiry</dt><dd>${fmt.date(docs[0].expiry)}</dd></dl>`
          : html`<p class="small muted">${fmt.plural(docs.length, 'document')} selected. They all get the same new expiry date.</p>`}
        <${EM.Field} label="New expiry date" required error=${!ok ? 'Must be a date more than 30 days from today' : null}><input class="input" type="date" value=${date} min=${EM.addDays(TODAY, 31)} onInput=${(e) => setDate(e.target.value)} /></${EM.Field}>
        ${docs.length === 1 ? html`<${EM.Field} label="Document number" optional hint="Stored masked. Leave blank to keep the current number."><input class="input" value=${num} onInput=${(e) => setNum(e.target.value)} placeholder=${docs[0].number} /></${EM.Field}>` : null}
        ${h(EM.Note, { tone: 'info' }, 'Only mark a document renewed after you have checked the uploaded copy against the LTA or insurer record.')}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!ok} onClick=${save}>Mark renewed</button></div>`;
  }
  const renew = (docs) => EM.modal({ title: docs.length === 1 ? 'Mark document renewed' : 'Mark ' + docs.length + ' documents renewed', size: 'sm', render: (close) => h(RenewForm, { docs, close }) });

  function AuditPack({ close }) {
    const SECTIONS = ['Platform worker records and CPF runs', 'Work-injury register', 'Rider documents and licence checks', 'PDPA requests, breaches and retention', 'Policy acceptance logs', 'Staff audit log'];
    const [period, setPeriod] = useState('October 2026');
    const [sel, setSel] = useState(SECTIONS.slice());
    const [stage, setStage] = useState('form');
    const file = 'audit-pack-' + period.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.zip';
    const go = () => { setStage('busy'); setTimeout(() => setStage('done'), 1400); };
    const download = () => { AT.fakeDownload(file, sel.length + ' sections · CSV and PDF'); AD.log('Exported audit pack', period, sel.length + ' sections'); close(true); };
    return html`<div class="modal-bd col gap-14">
        ${stage === 'form' ? html`
          <${EM.Field} label="Period"><select class="select" value=${period} onChange=${(e) => setPeriod(e.target.value)}>${['October 2026', 'Q3 2026 (Jul–Sep)', 'Last 12 months'].map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
          <div class="col gap-8"><span class="label">Include</span>${SECTIONS.map((x) => html`<label class="check-row small" key=${x}><input type="checkbox" checked=${sel.includes(x)} onChange=${(e) => setSel(e.target.checked ? sel.concat([x]) : sel.filter((y) => y !== x))} />${x}</label>`)}</div>
          <span class="tiny muted">NRIC stays masked in the export. The pack is signed and the download is logged.</span>`
        : stage === 'busy' ? html`<div class="col center gap-12" style="padding:28px 0"><span class="spin">${EM.icon('loader', 28)}</span><span class="small muted">Collecting ${sel.length} sections for ${period}…</span></div>`
        : html`${h(EM.Note, { tone: 'ok', title: 'Audit pack ready' }, file + ' · ' + sel.length + ' sections · 4.8 MB')}`}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        ${stage === 'done' ? html`<button type="button" class="btn btn-primary" onClick=${download}>${EM.icon('download', 16)}Download</button>` : html`<button type="button" class="btn btn-primary" disabled=${!sel.length || stage === 'busy'} onClick=${go}>Generate pack</button>`}</div>`;
  }

  function LogRequest({ close }) {
    const [f, setF] = useState({ type: 'Access', from: 'Customer', name: '', email: '', detail: '' });
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    const emailOk = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(f.email.trim());
    const ok = f.name.trim().length > 1 && emailOk;
    const save = () => {
      let id;
      comp((c, s) => { const n = Math.max(...c.requests.map((r) => parseInt(r.id.slice(3), 10))) + 1; id = 'DR-' + AT.pad(n); c.requests.unshift({ id, type: f.type, from: f.from, name: f.name.trim(), email: f.email.trim(), received: TODAY, due: EM.addDays(TODAY, 14), status: 'New', detail: f.detail.trim() || f.type + ' request' }); });
      AD.log('Logged data request', id, f.type + ' · ' + f.from + ' · ' + f.name.trim());
      EM.toast('Data request ' + id + ' logged', { sub: 'Due ' + fmt.date(EM.addDays(TODAY, 14)) });
      close(true);
    };
    return html`<div class="modal-bd col gap-14">
        <div class="g-2"><${EM.Field} label="Request type"><select class="select" value=${f.type} onChange=${set('type')}>${['Access', 'Correction', 'Deletion', 'Withdraw consent'].map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
          <${EM.Field} label="From"><select class="select" value=${f.from} onChange=${set('from')}>${['Customer', 'Recipient', 'Rider', 'Merchant user'].map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}></div>
        <div class="g-2"><${EM.Field} label="Name" required><input class="input" value=${f.name} onInput=${set('name')} /></${EM.Field}>
          <${EM.Field} label="Email" required error=${f.email && !emailOk ? 'Enter a valid email address' : null}><input class="input" type="email" value=${f.email} onInput=${set('email')} placeholder="name@example.com" /></${EM.Field}></div>
        <${EM.Field} label="Details" optional><textarea class="textarea" value=${f.detail} onInput=${set('detail')} placeholder="What did they ask for?"></textarea></${EM.Field}>
        <span class="tiny muted">We confirm identity before releasing data. Target: 14 days (legal limit 30 days).</span>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!ok} onClick=${save}>Log request</button></div>`;
  }

  function Compliance() {
    const s = EM.useStore();
    const c = s.compliance;
    const me = s.me.name;
    const docsOpen = c.docs.filter((d) => d.status !== 'Renewed');
    const in7 = docsOpen.filter((d) => dl(d) <= 7).length;
    const reqOpen = c.requests.filter((r) => r.status !== 'Done');
    const wi = c.injuries.find((x) => x.status !== 'Closed');
    const wiLeft = wi ? AT.daysLeft(wi.due) : 0;
    const kyc = s.merchants.filter((m) => m.status === 'Pending KYC');
    const licOpen = c.licence.filter((l) => l.status === 'Open');
    const nextReq = reqOpen.slice().sort((a, b) => a.due.localeCompare(b.due))[0];
    const rider = (id) => AD.rider(id);

    const toggleAuto = async (v) => {
      if (!v) { const ok = await EM.confirm({ title: 'Turn off auto-suspend?', message: 'Riders whose documents expire could keep taking jobs without valid insurance or licence. This change is logged.', confirmLabel: 'Turn off', danger: true }); if (!ok) return; }
      comp((x) => { x.settings.autoSuspend = v; });
      AD.log('Changed compliance setting', 'Auto-suspend on expiry', v ? 'Turned on' : 'Turned off');
      EM.toast('Auto-suspend ' + (v ? 'on' : 'off'), { tone: v ? 'success' : 'warn', sub: v ? 'Riders are paused at 00:00 on the expiry date' : 'Expired riders stay online' });
    };
    const approveRenewal = (d) => renew([d]);
    const fileMom = async () => {
      const ok = await EM.confirm({ title: 'File ' + wi.id + ' with MOM?', message: 'Sends the iReport with the incident details, job status and GPS, and the medical certificate. You get a MOM reference number.', confirmLabel: 'File report' });
      if (!ok) return;
      const ref = 'IR-2026-' + (480000 + 3117);
      comp((x) => { const w = x.injuries.find((y) => y.id === wi.id); w.status = 'Reported'; w.ref = ref; w.reportedAt = EM.nowHM(); w.reportedBy = me; });
      AD.log('Filed work-injury report with MOM', wi.id, 'Reference ' + ref);
      EM.toast('Report filed with MOM', { sub: wi.id + ' · reference ' + ref });
    };
    const exportInsurer = () => { AT.fakeDownload(wi.id + '-insurer-pack.pdf', '90 days of earnings and job history'); AD.log('Exported insurer pack', wi.id, '90 days of earnings'); };
    const licAction = (l, status, text) => {
      comp((x, st) => { const y = x.licence.find((z) => z.id === l.id); y.status = status; y.by = me; if (status === 'Paused') { const rd = st.riders.find((z) => z.id === l.riderId); if (rd) rd.flags = (rd.flags || []).concat(['Vehicle class paused · ' + l.id]); } });
      AD.log(text, l.id, l.rider + ' · ' + l.result);
      EM.toast(text, { sub: l.rider + ' · ' + l.id });
    };
    const fulfil = async (r) => {
      const msg = { Access: 'Generates a data export for ' + r.name + ' and sends a secure download link.', Correction: 'Marks the correction as made in every system that holds the record.', Deletion: 'Deletes or anonymises personal data. Tax and accounting records are kept for 5 years.', 'Withdraw consent': 'Stops marketing messages across all channels.' }[r.type];
      const ok = await EM.confirm({ title: 'Fulfil ' + r.id + ' · ' + r.type.toLowerCase() + '?', message: msg, confirmLabel: 'Fulfil request' });
      if (!ok) return;
      comp((x) => { const y = x.requests.find((z) => z.id === r.id); y.status = 'Done'; y.closed = TODAY; y.by = me; });
      if (r.type === 'Access') AT.fakeDownload(r.id + '-data-export.zip', 'Secure link also sent to the requester');
      AD.log('Fulfilled data request', r.id, r.type + ' · ' + r.name);
      EM.toast(r.id + ' fulfilled', { sub: r.type + ' · ' + r.name });
    };
    const extend = async (r) => {
      const ok = await EM.confirm({ title: 'Extend ' + r.id + ' by 14 days?', message: 'The requester is told the new date and the reason. The legal limit is 30 days from receipt.', confirmLabel: 'Extend' });
      if (!ok) return;
      comp((x) => { const y = x.requests.find((z) => z.id === r.id); y.due = EM.addDays(y.received, 30); y.extended = true; if (y.status === 'New') y.status = 'In progress'; });
      AD.log('Extended data request', r.id, 'New due date ' + fmt.dateMed(EM.addDays(r.received, 30)));
      EM.toast(r.id + ' extended', { tone: 'info', sub: 'Due ' + fmt.dayShort(EM.addDays(r.received, 30)) });
    };
    const startReq = (r) => { comp((x) => { const y = x.requests.find((z) => z.id === r.id); y.status = 'In progress'; y.owner = me; }); AD.log('Started data request', r.id, r.type + ' · ' + r.name); EM.toast(r.id + ' in progress', { tone: 'info' }); };
    const remindPolicy = (p) => { comp((x) => { const y = x.policies.find((z) => z.id === p.id); y.reminded = EM.nowHM(); }); AD.log('Sent policy reminder', p.name, p.pending + ' riders'); EM.toast('Reminder sent to ' + p.pending + ' riders', { sub: p.name + ' · accept by Sun 15 Nov' }); };
    const acceptanceLogs = () => EM.modal({ title: 'Acceptance logs', sub: 'Who accepted which version, when and on which app', size: 'lg', body: html`<div class="table-wrap"><table class="table compact"><thead><tr><th>Policy</th><th class="num">Accepted</th><th class="num">Pending</th><th>Last acceptance</th></tr></thead><tbody>
        ${[['Rider agreement v3.2', '2,906', '31', 'Today 09:41 · rider app'], ['Merchant terms v2.4', '30', '0', 'Fri 6 Nov · PetPal Supplies'], ['Privacy policy v2.1', '41,880', '0', 'Today 09:46 · merchant app'], ['Prohibited items policy v1.3', 'Every booking', '0', 'Shown at booking']].map((r) => html`<tr key=${r[0]}><td class="strong">${r[0]}</td><td class="num">${r[1]}</td><td class="num">${r[2]}</td><td>${r[3]}</td></tr>`)}
      </tbody></table></div><button type="button" class="btn btn-secondary btn-sm mt-12" onClick=${() => AT.csv('policy-acceptance-' + TODAY + '.csv', ['Policy', 'Accepted', 'Pending'], [['Rider agreement v3.2', 2906, 31], ['Merchant terms v2.4', 30, 0], ['Privacy policy v2.1', 41880, 0]])}>${EM.icon('download', 16)}Download CSV</button>` });
    const exportDocs = () => AT.csv('rider-documents-expiring-' + TODAY + '.csv', ['Rider ID', 'Rider', 'Document', 'Number', 'Expiry', 'Days left', 'Status', 'Reminders'], c.docs.map((d) => [d.riderId, d.rider, d.doc, d.number, d.expiry, dl(d), d.status, d.reminders]));

    const docCols = [
      { key: 'rider', label: 'Rider', render: (d) => { const rd = rider(d.riderId); return html`<div class="col"><a class="at-link small" href=${'#/riders/' + d.riderId}>${d.rider}</a><span class="tiny muted">${d.riderId} · ${EM.vehicle(d.vehicle).short}${rd ? ' · ' + rd.plate : ''}</span></div>`; } },
      { key: 'doc', label: 'Document', render: (d) => html`<div class="col"><span class="small strong">${d.doc}</span><span class="tiny muted">${d.number}</span></div>` },
      { key: 'expiry', label: 'Expiry', render: (d) => html`<span class="nowrap">${fmt.date(d.status === 'Renewed' ? d.newExpiry : d.expiry)}</span>` },
      { key: 'days', label: 'Days left', num: true, render: (d) => (d.status === 'Renewed' ? html`<span class="tiny muted">Renewed</span>` : h(EM.Pill, { tone: dlTone(dl(d)) }, fmt.plural(dl(d), 'day'))), sortValue: (d) => (d.status === 'Renewed' ? 999 : dl(d)) },
      { key: 'reminders', label: 'Reminders', render: (d) => html`<div class="col"><span class="small">${fmt.plural(d.reminders, 'sent', 'sent')}</span><span class="tiny muted">Last ${AT.when(d.lastReminderDate, d.lastReminder)}</span></div>` },
      { key: 'status', label: 'Status', render: (d) => html`<div class="col">${h(EM.Pill, { tone: AT.DOC_TONE[d.status] }, d.status)}${d.uploaded && d.status === 'Renewal submitted' ? html`<span class="tiny muted">Uploaded ${d.uploaded}</span>` : null}</div>` },
      { key: 'act', label: '', sort: false, render: (d) => (d.status === 'Renewed' ? html`<span class="tiny muted">by ${d.renewedBy || 'Benjamin Lee'}</span>` : html`<div class="row gap-6" style="justify-content:flex-end">
        ${d.status === 'Renewal submitted' ? html`<button type="button" class="btn btn-ok btn-xs" onClick=${() => approveRenewal(d)}>Approve renewal</button>` : html`<button type="button" class="btn btn-secondary btn-xs" onClick=${() => remind([d])}>${EM.icon('bell-ring', 14)}Remind</button>`}
        <${EM.Menu} ariaLabel=${'More for ' + d.rider} label="" icon="ellipsis" btnClass="btn btn-ghost btn-xs btn-icon" items=${[{ label: 'Mark renewed', icon: 'file-check', onClick: () => renew([d]) }, { label: 'Send reminder', icon: 'bell-ring', onClick: () => remind([d]) }, { label: 'Open rider profile', icon: 'user', onClick: () => EM.go('/riders/' + d.riderId) }]} /></div>`) },
    ];
    const docMatch = (d, v) => (v === 'renewed' ? d.status === 'Renewed' : d.status === 'Renewed' ? false : v === 'd7' ? dl(d) <= 7 : v === 'd14' ? dl(d) > 7 && dl(d) <= 14 : v === 'd30' ? dl(d) > 14 : v === 'submitted' ? d.status === 'Renewal submitted' : true);

    const CAL = [
      ['2026-11-11', 'Payout batch PB-2026-W45 released', 'Weekly rider payouts · 1,744 riders', '/finance/payouts/PB-2026-W45'],
      ['2026-11-14', 'CPF contributions for October due', '1,906 platform workers · S$283,400.85', '/finance/cpf'],
      ['2026-11-15', (wi ? wi.id : 'WI-0031') + ' report to MOM due', '10 days from the incident · ' + (wi && wi.status === 'Reported' ? 'filed ' + wi.ref : 'not filed yet'), '#injury'],
      ['2026-11-15', 'Rider agreement v3.2 cut-off', '31 riders paused from jobs if not accepted', '#policies'],
      ['2026-11-20', 'DR-0147 data access request due', 'Bloom & Co Florists · Amanda Lee', '#pdpa'],
      ['2026-12-01', 'October merchant invoices due', 'Net 30 · S$' + fmt.num(EM.round2(EM.sum(s.merchantInvoices.filter((d) => d.kind === 'inv' && d.period === '2026-10'), (d) => AT.invBalance(d))), 2) + ' outstanding', '/finance/invoices'],
      ['2027-01-31', 'GST F5 return, Oct–Dec 2026', 'Filed by Finance with IRAS', '/finance'],
      ['2027-03-31', 'Work-injury insurance renewal', 'Policy ' + c.workers.wica.policy, null],
    ];
    const calGo = (href) => { if (!href) { EM.toast('Renewal reminder set for Mon 1 Mar 2027', { tone: 'info' }); return; } if (href[0] === '#') AT.flash(href.slice(1)); else EM.go(href); };
    const statusKpi = (label, pill, tone, sub, onClick) => html`<button type="button" class="kpi" style="text-align:left;cursor:pointer;font:inherit" onClick=${onClick}>
      <span class="kl"><span>${label}</span></span><span>${h(EM.Pill, { tone }, pill)}</span><span class="ks">${sub}</span></button>`;

    return html`<${AD.Shell} active="compliance">
      <${EM.PageHeader} eyebrow="Compliance" title="Compliance centre" sub="Platform Workers Act, work injury, PDPA and policy records · owner Benjamin Lee, Compliance officer"
        actions=${html`<button type="button" class="btn btn-secondary" onClick=${() => EM.modal({ title: 'Export audit pack', sub: 'Everything an auditor or MOM inspector asks for, in one file', size: 'sm', render: (close) => h(AuditPack, { close }) })}>${EM.icon('download', 18)}Export audit pack</button>`} />

      <section aria-label="Compliance status" class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(190px,100%),1fr))">
        ${statusKpi('Rider documents', docsOpen.length + ' expiring in 30 days', docsOpen.length ? 'warn' : 'ok', in7 + ' within 7 days · auto-suspend ' + (c.settings.autoSuspend ? 'on' : 'off'), () => AT.flash('docs'))}
        ${statusKpi('Platform Workers Act', 'On track', 'ok', 'October CPF run due Sat 14 Nov', () => AT.flash('pwa'))}
        ${statusKpi('Work injury', wi ? (wi.status === 'Reported' ? 'Reported · ' + wi.ref : '1 open · ' + fmt.plural(wiLeft, 'day') + ' left') : 'None open', wi && wi.status !== 'Reported' ? 'warn' : 'ok', wi ? 'Report due ' + fmt.dayShort(wi.due) : 'Last closed WI-0029', () => AT.flash('injury'))}
        ${statusKpi('PDPA breaches', '0 open', 'ok', 'Last closed 14 Aug 2026', () => AT.flash('pdpa'))}
        ${statusKpi('Data requests', reqOpen.length + ' open', reqOpen.length ? 'warn' : 'ok', nextReq ? 'Next due ' + fmt.dayShort(nextReq.due) : 'All fulfilled', () => AT.flash('pdpa'))}
      </section>

      <div id="docs" style="border-radius:14px">
        <${EM.DataTable} title="Rider documents expiring" sub=${docsOpen.length + ' within 30 days · reminders go out ' + c.settings.schedule}
          headerRight=${html`<div class="row gap-10"><span class="small strong">Auto-suspend on expiry</span><button type="button" role="switch" class="switch" aria-label="Auto-suspend on expiry" aria-checked=${!!c.settings.autoSuspend} onClick=${() => toggleAuto(!c.settings.autoSuspend)}></button></div>`}
          rows=${c.docs} columns=${docCols} pageSize=${8} selectable=${true} initialSort=${{ key: 'days', dir: 'asc' }}
          search=${{ placeholder: 'Search rider, ID or document', keys: ['rider', 'riderId', 'doc', 'number'] }}
          tabs=${{ options: [{ value: 'open', label: 'Expiring' }, { value: 'd7', label: 'Within 7 days' }, { value: 'd14', label: '8–14 days' }, { value: 'd30', label: '15–30 days' }, { value: 'submitted', label: 'Renewal submitted' }, { value: 'renewed', label: 'Renewed' }], match: docMatch }}
          filters=${[{ key: 'doc', label: 'Document', all: 'All documents', options: AT.DOC_TYPES }]}
          toolbar=${html`<button type="button" class="btn btn-secondary btn-sm" onClick=${exportDocs}>${EM.icon('download', 16)}Export CSV</button><button type="button" class="btn btn-dark btn-sm" onClick=${async () => { const list = docsOpen.filter((d) => d.status === 'Expiring'); if (await EM.confirm({ title: 'Remind all ' + list.length + ' riders?', message: 'Push notification, SMS and email with the upload link.', confirmLabel: 'Send reminders' })) remind(list); }}>${EM.icon('bell-ring', 16)}Remind all</button>`}
          bulkActions=${[{ label: 'Send reminder', icon: 'bell-ring', onClick: (rows, clear) => { const list = rows.filter((d) => d.status !== 'Renewed'); if (!list.length) return EM.toast('Those documents are already renewed', { tone: 'info' }); remind(list); clear(); } }, { label: 'Mark renewed', icon: 'file-check', onClick: (rows, clear) => { const list = rows.filter((d) => d.status !== 'Renewed'); if (!list.length) return; renew(list); clear(); } }]} />
      </div>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <section class="card col gap-16" id="pwa" style="flex:3 1 520px">
          <div class="card-hd"><h2 class="h2">Platform Workers Act</h2>${h(EM.Pill, { tone: 'ok' }, 'On track')}</div>
          <div class="g-auto-sm" style="grid-template-columns:repeat(auto-fit,minmax(min(170px,100%),1fr))">
            <div class="at-tile"><span class="tl">MOM notification</span><b>Ref. [MOM ref. TBC]</b><span class="tiny muted">Platform operator notice · date [TBC]</span></div>
            <div class="at-tile"><span class="tl">Platform worker records</span><b>${fmt.num(c.workers.records)} kept</b><span class="tiny muted">${fmt.num(c.workers.active)} active · ${c.workers.inactive} inactive, kept 2 years after last task</span></div>
            <div class="at-tile"><span class="tl">Earnings ledger</span><b>Write-once</b><span class="tiny muted">Corrections are added as new entries</span></div>
          </div>
          <div class="col gap-8"><h3 class="h3">CPF eligibility · active riders</h3>
            ${h(EM.HBars, { data: [{ label: 'Mandatory · born 1995+', value: c.workers.cpfMandatory, color: '#1E7F4F' }, { label: 'Opted in · born pre-1995', value: c.workers.cpfOptIn, color: '#1D5FD1' }, { label: 'Not contributing', value: c.workers.cpfNotOpted, color: '#BDBDBD' }] })}
            <span class="tiny muted">${fmt.num(c.workers.cpfMandatory + c.workers.cpfOptIn)} riders in the October CPF run. Singapore Citizens and PRs only.</span></div>
          <div class="summary" style="flex-direction:row;align-items:center;gap:12px;flex-wrap:wrap">
            <span class="at-ico ok">${EM.icon('shield-check', 18)}</span>
            <div class="col grow" style="min-width:200px"><b class="small">Work injury compensation cover</b><span class="tiny muted">${fmt.num(c.workers.wica.covered)} of ${fmt.num(c.workers.active)} active riders covered · policy ${c.workers.wica.policy} · ${c.workers.wica.insurer} · renews ${fmt.dateMed(c.workers.wica.renews)} · ${fmt.money(c.workers.wica.premium)} per job</span>
              <span class="tiny muted">${c.workers.newToday} riders activated today join the policy at the 23:00 sync.</span></div>
            ${h(EM.Pill, { tone: 'ok' }, 'Covered')}
          </div>
          <div class="col gap-8">
            <div class="row between"><h3 class="h3">CPF runs</h3><a class="btn btn-link btn-sm" href="#/finance/cpf">Open October run ${EM.icon('arrow-right', 14)}</a></div>
            <div class="table-wrap"><table class="table compact"><thead><tr><th>Month</th><th class="num">Platform workers</th><th class="num">Total payable</th><th>Status</th></tr></thead>
              <tbody>${c.cpfRuns.map(([m, n, v, st, tone]) => html`<tr key=${m} class=${m.startsWith('October') ? 'click' : ''} onClick=${() => m.startsWith('October') && EM.go('/finance/cpf')}><td class="strong">${m}</td><td class="num">${fmt.num(n)}</td><td class="num">${fmt.money(v)}</td><td>${h(EM.Pill, { tone }, st)}</td></tr>`)}</tbody></table></div>
          </div>
          <div class="summary" style="flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap"><div class="col"><b class="small">October 2026 earnings slips issued</b><span class="tiny muted">2,937 of 2,937 riders · Sun, 1 Nov 2026, 06:00 · in the rider app and archived</span></div>${h(EM.Pill, { tone: 'ok' }, 'All issued')}</div>
        </section>

        <section class="card col gap-14" id="injury" style="flex:2 1 360px">
          <div class="card-hd"><h2 class="h2">Work-injury register</h2>${h(EM.Pill, { tone: wi && wi.status !== 'Reported' ? 'warn' : 'ok' }, wi && wi.status !== 'Reported' ? '1 open' : 'Up to date')}</div>
          ${wi ? html`
            <div class="note warn" style="flex-direction:column;gap:8px">
              <div class="row between wrap gap-8" style="width:100%"><b>${wi.id} · report due ${fmt.date(wi.due)}</b><b>${wi.status === 'Reported' ? 'Filed ' + wi.reportedAt : fmt.plural(wiLeft, 'day') + ' left'}</b></div>
              <div class="at-seg10" style="width:100%" role="img" aria-label=${(10 - wiLeft) + ' of 10 days used'}>${Array.from({ length: 10 }, (_, i) => html`<span key=${i} class=${i < 10 - wiLeft ? 'on' : ''}></span>`)}</div>
              <span class="tiny">10-day reporting deadline from the incident date</span>
            </div>
            <dl class="at-dl">
              <dt>Rider</dt><dd>${h(AT.RiderRef, { id: wi.riderId, name: wi.rider })} · ${wi.riderId} · ${EM.vehicle(wi.vehicle).short}</dd>
              <dt>Incident</dt><dd>${fmt.date(wi.incident)}, ${wi.at} · ${wi.orderId} · ${wi.area}</dd>
              <dt>What happened</dt><dd>${wi.what}</dd>
              <dt>Evidence</dt><dd>${wi.evidence}</dd>
              ${wi.status === 'Reported' ? html`<dt>MOM reference</dt><dd class="ref">${wi.ref} · filed by ${wi.reportedBy}</dd>` : null}
            </dl>
            <div class="row gap-8 wrap">
              ${wi.status === 'Reported' ? h(EM.Note, { tone: 'ok' }, 'Filed with MOM. The insurer is notified automatically.') : html`<button type="button" class="btn btn-primary" onClick=${fileMom}>File report to MOM</button>`}
              <button type="button" class="btn btn-secondary" onClick=${exportInsurer}>Export for insurer · 90 days of earnings</button>
            </div>` : null}
          ${c.injuries.filter((x) => x.status === 'Closed').map((x) => html`<div key=${x.id} class="list-row" style="border-top:1px solid var(--line-soft)"><div class="grow col"><b class="small">${x.id} · ${fmt.month(x.incident)}</b><span class="tiny muted">${x.note}</span></div>${h(EM.Pill, { tone: 'neutral' }, 'Closed')}</div>`)}
        </section>
      </div>

        <section class="card flush col" style="overflow:hidden">
          <div class="card-hd pad"><div class="col gap-2"><h2 class="h2">Licence-to-vehicle checks</h2><span class="tiny muted">Nightly LTA and Myinfo check · ${fmt.num(c.licenceStats.checked)} riders · ${c.licenceStats.lastRun} · ${fmt.plural(licOpen.length, 'open issue')}</span></div></div>
          <div class="table-wrap"><table class="table">
            <thead><tr><th>Rider</th><th>Licence · vehicle</th><th>Issue</th><th>Result</th><th></th></tr></thead>
            <tbody>${c.licence.map((l) => html`<tr key=${l.id}>
              <td><div class="col"><a class="at-link small nowrap" href=${'#/riders/' + l.riderId}>${l.rider}</a><span class="tiny muted nowrap">${l.id} · found ${l.found}</span></div></td>
              <td class="nowrap"><div class="col"><span class="small">${l.licence}</span><span class="tiny muted">${EM.vehicle(l.vehicle).short}${l.unladen ? ' · ' + fmt.num(l.unladen) + ' kg' : ''}</span></div></td>
              <td class="small" style="min-width:280px;padding-top:10px;padding-bottom:10px">${l.issue}</td>
              <td>${l.status === 'Open' ? h(EM.Pill, { tone: 'danger' }, l.result) : h(EM.Pill, { tone: l.status === 'Cleared' ? 'ok' : l.status === 'Paused' ? 'neutral' : 'info' }, l.status)}</td>
              <td class="num">${l.status === 'Open' ? h(EM.Menu, { label: 'Act', btnClass: 'btn btn-secondary btn-xs', items: [{ label: 'Pause this vehicle class', icon: 'pause', onClick: () => licAction(l, 'Paused', 'Paused vehicle class') }, { label: 'Request documents', icon: 'file-up', onClick: () => licAction(l, 'Documents requested', 'Requested licence documents') }, { label: 'Clear issue (checked)', icon: 'check', onClick: () => licAction(l, 'Cleared', 'Cleared licence check') }] }) : html`<span class="tiny muted">${l.by || ''}</span>`}</td>
            </tr>`)}</tbody></table></div>
        </section>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <section class="card col gap-14" id="pdpa" style="flex:3 1 520px">
          <div class="card-hd"><h2 class="h2">PDPA</h2><div class="row gap-8"><span class="tiny muted">DPO contact is shown in all three apps</span><button type="button" class="btn btn-secondary btn-sm" onClick=${() => EM.modal({ title: 'Log a data request', size: 'sm', render: (close) => h(LogRequest, { close }) })}>${EM.icon('plus', 16)}Log request</button></div></div>
          <div class="summary" style="flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap"><div class="col"><b class="small">Breach register · ${c.breach.open} open</b><span class="tiny muted">Last incident ${c.breach.last}</span></div>${h(EM.Pill, { tone: 'ok' }, 'Clear')}</div>
          <h3 class="h3">Data requests · ${reqOpen.length} open</h3>
          <div class="table-wrap"><table class="table compact">
            <thead><tr><th>Request</th><th>Due</th><th></th></tr></thead>
            <tbody>${c.requests.map((r) => html`<tr key=${r.id}>
              <td><div class="col" style="min-width:200px"><span class="row gap-8"><span class="small strong nowrap">${r.id} · ${r.type.toLowerCase()}</span>${h(EM.Pill, { tone: r.status === 'Done' ? 'ok' : r.status === 'New' ? 'neutral' : 'info' }, r.status)}</span><span class="tiny muted">${r.from}${r.org ? ' · ' + r.org : ''} · ${r.ref && /^R-/.test(r.ref) ? html`<a class="at-link" href=${'#/riders/' + r.ref}>${r.name}</a>` : r.name}</span><span class="tiny muted ellipsis" style="max-width:300px">${r.detail}</span></div></td>
              <td class="nowrap"><div class="col">${r.status === 'Done' ? html`<span class="small muted">Closed ${fmt.dayShort(r.closed)}</span>` : html`<span class=${'small ' + (AT.daysLeft(r.due) <= 3 ? 't-danger strong' : 'strong')}>${fmt.dayShort(r.due)}</span>`}<span class="tiny muted">Received ${fmt.dayShort(r.received)}</span></div></td>
              <td class="num">${r.status !== 'Done' ? html`<div class="row gap-6" style="justify-content:flex-end">${r.status === 'New' ? html`<button type="button" class="btn btn-secondary btn-xs" onClick=${() => startReq(r)}>Start</button>` : null}<button type="button" class="btn btn-dark btn-xs" onClick=${() => fulfil(r)}>Fulfil</button>${!r.extended ? h(EM.Menu, { ariaLabel: 'More for ' + r.id, label: '', icon: 'ellipsis', btnClass: 'btn btn-ghost btn-xs btn-icon', items: [{ label: 'Extend to 30 days', icon: 'calendar-plus', onClick: () => extend(r) }] }) : null}</div>`
                : r.type === 'Access' ? html`<button type="button" class="btn btn-ghost btn-xs" onClick=${() => AT.fakeDownload(r.id + '-data-export.zip')}>${EM.icon('download', 14)}Export</button>` : null}</td>
            </tr>`)}</tbody></table></div>
          <h3 class="h3">Retention jobs · last night</h3>
          <ul class="list" style="margin:0;padding:0;list-style:none">${c.retention.map(([t, at, res]) => html`<li key=${t} class="list-row" style="min-height:44px;padding:8px 0"><span class="grow small">${t} · ${at} · ${res}</span>${h(EM.Pill, { tone: 'ok' }, 'Done')}</li>`)}</ul>
          <span class="tiny muted">Retention periods are sample values for the DPO to confirm.</span>
          ${h(EM.Note, { tone: 'ok', icon: 'shield-check' }, 'NRIC is masked across the admin panel. Only Rider ops and Compliance can unmask it, and every unmask is logged. No NRIC images are stored; identity comes from Myinfo.')}
        </section>

        <div class="col gap-24" style="flex:2 1 360px;min-width:0">
          <section class="card col gap-12" >
          <div class="card-hd"><h2 class="h2">Merchant KYC pending</h2><span class="tiny muted">${kyc.length} accounts</span></div>
          ${kyc.length === 0 ? h(EM.Empty, { icon: 'check-check', title: 'No KYC pending' }) : kyc.map((m) => html`<div key=${m.id} class="list-row" style="align-items:flex-start">
            ${h(EM.Avatar, { name: m.name, size: 36 })}
            <div class="grow col gap-4"><a class="at-link small" href=${'#/merchants/' + m.id}>${m.name}</a><span class="tiny muted">UEN ${m.uen} · ${m.plan} · signed up ${fmt.dayShort(m.since)}</span>
              <div class="row wrap gap-4">${(c.kycChecks[m.id] || ['ACRA match']).map((x) => html`<span key=${x} class=${'tag ' + (/pending|Linked/.test(x) ? 'warn' : 'ok')}>${x}</span>`)}</div></div>
            <a class="btn btn-secondary btn-xs" href=${'#/merchants/' + m.id}>Review</a></div>`)}
          <span class="tiny muted">Business accounts can book on prepaid terms while KYC is pending. Credit terms need KYC.</span>
        </section>
          <section class="card col gap-8" id="policies">
            <div class="card-hd"><h2 class="h2">Terms and policies</h2><button type="button" class="btn btn-link btn-sm" onClick=${acceptanceLogs}>Acceptance logs</button></div>
            ${c.policies.map((p) => html`<div key=${p.id} class="list-row" style="align-items:flex-start">
              <div class="grow col gap-2"><b class="small">${p.name}</b><span class="tiny muted">${p.sub}</span>
                ${p.pending ? html`<button type="button" class="btn btn-secondary btn-xs mt-4" style="align-self:flex-start" onClick=${() => remindPolicy(p)}>${p.reminded ? 'Reminded ' + p.reminded + ' · send again' : 'Remind ' + p.pending + ' riders'}</button>` : null}</div>
              ${h(EM.Pill, { tone: p.tone }, p.status)}</div>`)}
          </section>
        </div>
      </div>
      <section class="card col gap-4" id="calendar">
            <div class="card-hd mb-8"><h2 class="h2">Regulatory calendar</h2><span class="tiny muted">Next 6 months</span></div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(440px,100%),1fr));column-gap:32px">${CAL.map(([d, t, sub, href]) => { const n = AT.daysLeft(d); return html`<button type="button" key=${t} class="at-cal" style="background:none;border-left:0;border-right:0;border-top:0;text-align:left;width:100%;cursor:pointer;font:inherit;color:inherit" onClick=${() => calGo(href)}>
              <span class="day">${fmt.dow(d).toUpperCase()}<b>${Number(d.slice(8))}</b>${fmt.dateShort(d).split(' ')[1]}</span>
              <span class="col gap-2" style="min-width:0"><b class="small">${t}</b><span class="tiny muted">${sub}</span></span>
              ${h(EM.Pill, { tone: n <= 5 ? 'warn' : 'neutral' }, n === 1 ? 'Tomorrow' : 'In ' + fmt.plural(n, 'day'))}</button>`; })}</div>
          </section>
    </${AD.Shell}>`;
  }

  EM.screen('/compliance', Compliance, { code: 'C04', title: 'Compliance centre', flow: 'trust' });
})();
