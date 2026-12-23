/* W07 · Team and budgets — members (invite, role, limit, deactivate, resend), roles matrix, department budgets
   (spend vs budget, alerts, edit, add), approval rules and the approval queue. ?invite=1 opens the invite modal. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const fmt = EM.fmt;
  const ROLES = ['Admin', 'Manager', 'Employee', 'Finance'];

  function MemberForm({ m, close }) {
    const s = EM.useStore();
    const [f, setF] = useState({ role: m.role, dept: m.dept, limit: m.limit == null ? '' : String(m.limit), title: m.title || '' });
    const err = { limit: f.role === 'Employee' && f.limit !== '' && !(Number(f.limit) > 0) ? 'Enter an amount above S$0, or leave blank' : null };
    const lastAdmin = m.role === 'Admin' && f.role !== 'Admin' && s.team.filter((x) => x.role === 'Admin' && x.status !== 'Deactivated').length < 2;
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    const save = () => {
      if (err.limit || lastAdmin) return;
      EM.set((st) => { const x = st.team.find((y) => y.id === m.id); x.role = f.role; x.dept = f.role === 'Finance' ? 'All departments' : f.dept; x.limit = f.role === 'Employee' && f.limit ? Number(f.limit) : null; x.title = f.title; });
      close(); EM.toast(m.name + ' updated', { sub: f.role + ' · ' + (f.role === 'Finance' ? 'All departments' : f.dept) + (f.role === 'Employee' && f.limit ? ' · limit ' + fmt.money(Number(f.limit), { dp: 0 }) : '') });
    };
    return html`<div class="modal-bd col gap-14" style="gap:14px">
      <div class="row gap-12"><${EM.Avatar} name=${m.name} size=${44} /><div class="col"><b>${m.name}</b><span class="small muted">${m.email}</span></div></div>
      <div class="g-2">
        <${EM.Field} label="Role" error=${lastAdmin ? 'Keep at least one active Admin' : null}><select class="select" value=${f.role} onChange=${set('role')}>${ROLES.map((r) => html`<option key=${r} value=${r}>${r}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Job title" optional><input class="input" value=${f.title} onInput=${set('title')} /></${EM.Field}>
      </div>
      <div class="g-2">
        <${EM.Field} label="Department"><select class="select" value=${f.role === 'Finance' ? 'All departments' : f.dept} disabled=${f.role === 'Finance'} onChange=${set('dept')}><option value="All departments">All departments</option>${s.departments.map((d) => html`<option key=${d.id} value=${d.id}>${d.name}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Per-order limit" optional error=${err.limit} hint=${f.role === 'Employee' ? 'Orders above this need approval' : 'Only Employees have a limit'}><div class="prefix-wrap"><span>S$</span><input inputmode="decimal" value=${f.role === 'Employee' ? f.limit : ''} disabled=${f.role !== 'Employee'} onInput=${set('limit')} placeholder="No limit" /></div></${EM.Field}>
      </div>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!!err.limit || lastAdmin} onClick=${save}>Save changes</button></div>`;
  }

  function BudgetForm({ d, close }) {
    const s = EM.useStore();
    const cfg = (s.webBudget || {})[d ? d.id : ''] || { alert: 80, block: false };
    const [f, setF] = useState(d ? { name: d.name, code: d.code, budget: String(d.budget), owner: d.owner, alert: String(cfg.alert), block: cfg.block } : { name: '', code: '', budget: '2000', owner: s.user.name, alert: '80', block: false });
    const [tried, setTried] = useState(false);
    const nameTaken = !d && s.departments.some((x) => x.name.toLowerCase() === f.name.trim().toLowerCase());
    const codeTaken = !d && s.departments.some((x) => x.code === f.code.trim().toUpperCase());
    const err = {
      name: !f.name.trim() ? 'Enter a department name' : nameTaken ? 'This department already exists' : null,
      code: !/^[A-Za-z]{2,4}$/.test(f.code.trim()) ? '2 to 4 letters, e.g. EVT' : codeTaken ? 'This code is taken' : null,
      budget: !(Number(f.budget) >= 100) ? 'Budgets start at S$100' : Number(f.budget) > 100000 ? 'Up to S$100,000 a month' : null,
    };
    const ok = !Object.values(err).some(Boolean);
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    const spent = d ? window.MX.deptSpend(d.id) : 0;
    const save = () => {
      setTried(true); if (!ok) return;
      EM.set((st) => {
        st.webBudget = st.webBudget || {};
        if (d) { const x = st.departments.find((y) => y.id === d.id); x.budget = Number(f.budget); x.owner = f.owner; st.webBudget[d.id] = { alert: Number(f.alert), block: f.block }; }
        else { const id = f.name.trim(); st.departments.push({ id, name: id, budget: Number(f.budget), owner: f.owner, code: f.code.trim().toUpperCase() }); st.webBudget[id] = { alert: Number(f.alert), block: f.block }; }
      });
      close(); EM.toast(d ? d.name + ' budget saved' : f.name.trim() + ' added', { sub: fmt.money(Number(f.budget)) + ' a month · alert at ' + f.alert + '%' });
    };
    return html`<div class="modal-bd col gap-14" style="gap:14px">
      ${d ? html`<${EM.Note} tone="neutral">${d.name} has spent ${fmt.money(spent)} so far in November.</${EM.Note}>` : html`<div class="row-t gap-12">
        <${EM.Field} label="Department name" required error=${tried && err.name} style="flex:2"><input class="input" value=${f.name} onInput=${set('name')} placeholder="e.g. Events" /></${EM.Field}>
        <${EM.Field} label="Code" required error=${(tried || f.code.length > 1) && err.code} hint="On invoices" style="flex:1"><input class="input" value=${f.code} onInput=${set('code')} maxlength="4" placeholder="EVT" style="text-transform:uppercase" /></${EM.Field}></div>`}
      <div class="g-2">
        <${EM.Field} label="Monthly budget" required error=${err.budget}><div class="prefix-wrap"><span>S$</span><input inputmode="numeric" value=${f.budget} onInput=${set('budget')} /></div></${EM.Field}>
        <${EM.Field} label="Alert when spend reaches"><select class="select" value=${f.alert} onChange=${set('alert')}>${['50', '60', '70', '75', '80', '90', '100'].map((v) => html`<option key=${v} value=${v}>${v}% of budget</option>`)}</select></${EM.Field}>
      </div>
      <${EM.Field} label="Budget owner" hint="Gets the alert email and approves overspend"><select class="select" value=${f.owner} onChange=${set('owner')}>${s.team.filter((m) => m.status === 'Active').map((m) => html`<option key=${m.id} value=${m.name}>${m.name} · ${m.role}</option>`)}</select></${EM.Field}>
      <${EM.Switch} on=${f.block} onChange=${(v) => setF(Object.assign({}, f, { block: v }))} label="Stop bookings when the budget is used up" sub="Otherwise bookings continue and the owner is told." />
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${tried && !ok} onClick=${save}>${d ? 'Save budget' : 'Add department'}</button></div>`;
  }

  function Team({ query }) {
    const s = EM.useStore();
    const MX = window.MX, MWX = window.MWX;
    useEffect(() => { if (query.invite) { setTimeout(() => MWX.inviteModal(), 60); EM.go('/web/team', { replace: true }); } }, []);
    const rules = s.webRules;
    const month = MX.monthOrders();
    const pending = (s.webApprovals || []).filter((a) => a.status === 'Pending');
    const setRule = (k, patch, msg) => { EM.set((st) => { Object.assign(st.webRules[k], patch); }); if (msg) EM.toast(msg, { tone: 'info' }); };
    const approvers = s.team.filter((m) => ['Admin', 'Manager'].includes(m.role) && m.status === 'Active');

    const changeRole = (m, role) => {
      if (m.role === 'Admin' && role !== 'Admin' && s.team.filter((x) => x.role === 'Admin' && x.status !== 'Deactivated').length < 2) { EM.toast('Keep at least one active Admin', { tone: 'warn' }); return; }
      EM.set((st) => { const x = st.team.find((y) => y.id === m.id); x.role = role; if (role !== 'Employee') x.limit = null; if (role === 'Finance') x.dept = 'All departments'; });
      EM.toast(m.name + ' is now ' + (role === 'Admin' ? 'an ' : 'a ') + role, { sub: 'They see the change next time they sign in' });
    };
    const memberActions = (m) => [
      { label: 'Edit role and limit', icon: 'pencil', onClick: () => EM.modal({ title: 'Edit ' + m.name, size: 'lg', render: (close) => h(MemberForm, { m, close }) }) },
      m.status === 'Invited' && { label: 'Resend invite', icon: 'send', onClick: () => { EM.set((st) => { st.team.find((y) => y.id === m.id).invited = EM.TODAY; }); EM.toast('Invite sent again to ' + m.email, { sub: 'The link is valid for 7 days' }); } },
      m.status === 'Invited' && { label: 'Copy invite link', icon: 'link', onClick: () => MWX.copy('https://business.easymove.com/join/kopi-lane/' + m.id.toLowerCase(), 'Invite link copied') },
      m.status === 'Active' && m.id !== s.user.id && { label: 'Deactivate', icon: 'user-x', danger: true, onClick: async () => {
        if (await EM.confirm({ title: 'Deactivate ' + m.name + '?', message: 'They can no longer sign in or book. Their past orders stay on record. You can reactivate them later.', danger: true, confirmLabel: 'Deactivate' })) { EM.set((st) => { st.team.find((y) => y.id === m.id).status = 'Deactivated'; }); EM.toast(m.name + ' deactivated', { tone: 'info' }); }
      } },
      m.status === 'Deactivated' && { label: 'Reactivate', icon: 'user-check', onClick: () => { EM.set((st) => { st.team.find((y) => y.id === m.id).status = 'Active'; }); EM.toast(m.name + ' reactivated'); } },
      m.status === 'Invited' && { label: 'Cancel invite', icon: 'x', danger: true, onClick: async () => { if (await EM.confirm({ title: 'Cancel the invite for ' + m.name + '?', danger: true, confirmLabel: 'Cancel invite', cancelLabel: 'Keep' })) { EM.set((st) => { st.team = st.team.filter((y) => y.id !== m.id); }); EM.toast('Invite cancelled', { tone: 'info' }); } } },
    ];

    const rows = s.team.map((m) => Object.assign({}, m, { _orders: month.filter((o) => o.bookedBy === m.name).length, _spend: EM.round2(EM.sum(month.filter((o) => o.bookedBy === m.name), (o) => o.total)) }));
    const cols = [
      { key: 'name', label: 'Member', render: (m) => html`<div class="row gap-10"><${EM.Avatar} name=${m.name} size=${34} tone=${m.id === s.user.id ? 'ink' : null} /><span class="col" style="min-width:0"><span class="strong nowrap">${m.name}${m.id === s.user.id ? html` <span class="muted" style="font-weight:400">(you)</span>` : ''}</span><span class="sub ellipsis">${m.email}</span></span></div>` },
      { key: 'role', label: 'Role', render: (m) => html`<select class="select sm" style="width:auto;min-width:118px" aria-label=${'Role for ' + m.name} value=${m.role} disabled=${m.id === s.user.id || m.status === 'Deactivated'} title=${m.id === s.user.id ? 'Ask another Admin to change your role' : ''} onChange=${(e) => changeRole(m, e.target.value)}>${ROLES.map((r) => html`<option key=${r} value=${r}>${r}</option>`)}</select>` },
      { key: 'dept', label: 'Department', render: (m) => html`<span class="nowrap">${m.dept}</span>` },
      { key: 'limit', label: 'Per-order limit', sortValue: (m) => (m.limit == null ? 1e9 : m.limit), render: (m) => (m.limit == null ? html`<span class="muted">No limit</span>` : fmt.money(m.limit, { dp: 0 })) },
      { key: '_orders', label: 'Orders (Nov)', num: true, render: (m) => html`<span class="strong">${m._orders}</span>${m._spend ? html`<span class="sub" style="display:block">${fmt.money(m._spend)}</span>` : null}` },
      { key: 'status', label: 'Status', render: (m) => html`${h(EM.Pill, { tone: m.status === 'Active' ? 'ok' : m.status === 'Invited' ? 'warn' : 'neutral' }, m.status === 'Invited' ? 'Invited · ' + (m.invited ? fmt.dateShort(m.invited) : '8 Nov') : m.status)}<span class="sub nowrap" style="display:block">${m.status === 'Invited' ? 'Not signed in yet' : 'Last active ' + (m.id === s.user.id ? 'now' : m.last.replace(/^Today/, 'today').replace(/^Yesterday/, 'yesterday'))}</span>` },
      { key: 'actions', label: html`<span class="sr-only">Actions</span>`, sort: false, render: (m) => html`<${EM.Menu} ariaLabel=${'More actions for ' + m.name} btnClass="btn btn-ghost btn-xs btn-icon" icon="ellipsis" label="" width=${200} items=${memberActions(m)} />` },
    ];

    const approve = (a) => {
      const o = MX.placeOrder(EM.clone(a.draft));
      EM.set((st) => {
        const x = st.orders.find((y) => y.id === o.id);
        if (x) { x.id = a.id; x.bookedBy = a.bookedBy; x.web = true; x.approvedBy = st.user.name; x.timeline = [[a.requested, 'Booked by ' + a.bookedBy], [a.requested, 'Sent for approval · ' + a.reason], [EM.nowHM(), 'Approved by ' + st.user.name], [EM.nowHM(), 'Scheduled for ' + fmt.dayShort(a.when) + ', ' + a.at]]; }
        const y = st.webApprovals.find((z) => z.id === a.id); y.status = 'Approved'; y.decidedBy = st.user.name; y.decidedAt = EM.nowHM();
      });
      EM.toast(a.id + ' approved', { sub: 'Scheduled for ' + fmt.dayShort(a.when) + ', ' + a.at + ' · ' + a.bookedBy + ' has been told' });
    };
    const decline = async (a) => {
      const r = await EM.confirm({ title: 'Decline ' + a.id + '?', message: a.bookedBy + ' gets your reason by email and in the app.', danger: true, confirmLabel: 'Decline', input: { label: 'Reason', placeholder: 'e.g. Use the 14ft covered truck instead', multiline: true } });
      if (r === false) return;
      EM.set((st) => { const y = st.webApprovals.find((z) => z.id === a.id); y.status = 'Declined'; y.reasonDeclined = r; y.decidedBy = st.user.name; y.decidedAt = EM.nowHM(); });
      EM.toast(a.id + ' declined', { tone: 'info', sub: a.bookedBy + ' has been told' });
    };

    const PERMS = [
      ['Book deliveries', ['Yes', 'Yes', 'Yes', 'No']], ['See orders', ['All orders', 'All orders', 'Own orders', 'No']], ['Approve orders over the limit', ['Yes', 'Yes', 'No', 'No']],
      ['View and pay invoices', ['Yes', 'No', 'No', 'Yes']], ['Reports and SLA', ['Yes', 'Yes', 'No', 'Yes']], ['Manage team, budgets and API keys', ['Yes', 'No', 'No', 'No']],
    ];

    return html`<${window.MW.Shell} active="team">
      <${EM.PageHeader} title="Team and budgets" sub="Who can book, approve and pay, and how much each department can spend."
        actions=${html`<button type="button" class="btn btn-primary" onClick=${() => MWX.inviteModal()}>${EM.icon('user-plus', 18)}Invite member</button>`} />

      ${pending.length > 0 && html`<div class="note warn" style="align-items:center">${EM.icon('clipboard-check', 18)}<span class="grow"><b>${fmt.plural(pending.length, 'order')} waiting for approval</b> · ${pending.map((a) => a.id + ' (' + fmt.money(a.amount) + ')').join(', ')}</span><a class="btn btn-secondary btn-sm" href="#/web/team" onClick=${(e) => { e.preventDefault(); const el = document.getElementById('queue'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>Review</a></div>`}

      <${EM.DataTable} title=${html`Members <span class="badge grey" style="vertical-align:middle">${s.team.length}</span>`} sub=${s.team.filter((m) => m.status === 'Active').length + ' active · ' + s.team.filter((m) => m.status === 'Invited').length + ' invited'}
        rows=${rows} columns=${cols} pageSize=${8} search=${{ placeholder: 'Search name or email', keys: ['name', 'email', 'title', 'dept'] }}
        filters=${[{ key: 'role', label: 'Roles', options: ROLES }, { key: 'status', label: 'Statuses', options: ['Active', 'Invited', 'Deactivated'] }, { key: 'dept', label: 'Departments', options: ['All departments'].concat(s.departments.map((d) => d.id)) }]}
        headerRight=${html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => MWX.download('kopi-lane-team.csv', MWX.toCSV(['Name', 'Email', 'Role', 'Department', 'Per-order limit', 'Status', 'Last active'], s.team.map((m) => [m.name, m.email, m.role, m.dept, m.limit == null ? 'No limit' : m.limit, m.status, m.last])), 'text/csv;charset=utf-8', s.team.length + ' members')}>${EM.icon('download', 16)}Export</button>`} />

      <${MWX.Section} id="budgets" title="Department budgets" sub="November · resets on 1 Dec 2026"
            right=${html`<div class="row gap-8"><a class="btn btn-link btn-sm" href="#/web/reports">See spend reports${EM.icon('arrow-right', 15)}</a><button type="button" class="btn btn-secondary btn-sm" onClick=${() => EM.modal({ title: 'Add department', sub: 'Departments group orders on the invoice and in reports', render: (close) => h(BudgetForm, { close }) })}>${EM.icon('plus', 16)}Add department</button></div>`}>
          <div class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))">
            ${s.departments.map((d) => {
              const spent = MX.deptSpend(d.id); const pct = d.budget ? (spent / d.budget) * 100 : 0; const cfg = (s.webBudget || {})[d.id] || { alert: 80 };
              const tone = pct >= 100 ? 'danger' : pct >= cfg.alert ? 'warn' : 'ok';
              const nOrders = month.filter((o) => o.department === d.id).length;
              return html`<div key=${d.id} class="col gap-10" style=${'border:1px solid ' + (tone === 'danger' ? '#F3B7B9' : tone === 'warn' ? '#F2C46D' : 'var(--line)') + ';border-radius:12px;padding:14px 16px'}>
                <div class="row between gap-12 wrap">
                  <div class="row gap-8 wrap"><span class="h3">${d.name}</span><span class="tag">${d.code}</span>${tone === 'danger' ? h(EM.Pill, { tone: 'danger' }, 'Over budget') : tone === 'warn' ? h(EM.Pill, { tone: 'warn' }, 'Near budget') : null}${cfg.block && html`<span class="tag outline">${EM.icon('lock', 11)}Stops at 100%</span>`}</div>
                  <button type="button" class="btn btn-ghost btn-xs" onClick=${() => EM.modal({ title: 'Edit ' + d.name + ' budget', render: (close) => h(BudgetForm, { d, close }) })}>${EM.icon('pencil', 14)}Edit</button>
                </div>
                <div class="row-b gap-6"><b class="sora tnum" style="font-size:22px">${fmt.money(spent)}</b><span class="small muted">of ${fmt.money(d.budget)}</span></div>
                <div style="position:relative">
                  <${MWX.Bar} value=${spent} max=${d.budget} tone=${tone === 'ok' ? '' : tone} height=${10} />
                  <span aria-hidden="true" title=${'Alert at ' + cfg.alert + '%'} style=${'position:absolute;top:-3px;bottom:-3px;width:2px;background:#9E9E9E;border-radius:2px;left:' + Math.min(99.5, cfg.alert) + '%'}></span>
                </div>
                <div class="row between tiny"><span class="strong">${Math.round(pct)}% used</span><span class=${tone === 'danger' ? 't-danger strong' : 'muted'}>${spent > d.budget ? fmt.money(spent - d.budget) + ' over' : fmt.money(d.budget - spent) + ' left'}</span></div>
                <span class="tiny muted">${fmt.plural(nOrders, 'order')} · owner ${d.owner} · alert at ${cfg.alert}%</span>
              </div>`;
            })}
          </div>
        </${MWX.Section}>

      <div class="row-t wrap gap-24" style="align-items:stretch">

        <${MWX.Section} id="approvals" title="Approval rules" sub="Applied to every booking: app, web panel, bulk upload and API" style="flex:1 1 380px">
          <div class="col gap-12">
            <div class="col gap-10" style="border:1px solid var(--line);border-radius:12px;padding:12px 14px">
              <${EM.Switch} on=${rules.overLimit.on} onChange=${(v) => setRule('overLimit', { on: v }, v ? 'Approval rule on' : 'Approval rule off')} label=${'Orders over ' + fmt.money(rules.overLimit.amount, { dp: 0 }) + ' need Manager approval'} sub="The order is sent to riders once it is approved. Employees only." />
              ${rules.overLimit.on && html`<div class="row-t gap-8">
                <${EM.Field} label="Amount" style="flex:1"><select class="select sm" value=${String(rules.overLimit.amount)} onChange=${(e) => setRule('overLimit', { amount: Number(e.target.value) }, 'Approval threshold set to ' + fmt.money(Number(e.target.value), { dp: 0 }))}>${[100, 150, 200, 300, 500, 1000].map((v) => html`<option key=${v} value=${String(v)}>Over ${fmt.money(v, { dp: 0 })}</option>`)}</select></${EM.Field}>
                <${EM.Field} label="Approver" style="flex:1.4"><select class="select sm" value=${rules.overLimit.approver} onChange=${(e) => setRule('overLimit', { approver: e.target.value }, 'Approver changed')}>${approvers.map((m) => html`<option key=${m.id} value=${m.id}>${m.name} (${m.role})</option>`)}</select></${EM.Field}>
              </div>`}
            </div>
            <div style="border:1px solid var(--line);border-radius:12px;padding:4px 14px"><${EM.Switch} on=${rules.ownDept.on} onChange=${(v) => setRule('ownDept', { on: v }, 'Rule updated')} label="Employees book only for their department" sub="Orders are billed to the booker's department." /></div>
            <div style="border:1px solid var(--line);border-radius:12px;padding:4px 14px"><${EM.Switch} on=${rules.bigTruck.on} onChange=${(v) => setRule('bigTruck', { on: v }, 'Rule updated')} label="Trucks 14ft and larger need approval" sub="Avoids booking more truck than the load needs." /></div>
            <div style="border:1px solid var(--line);border-radius:12px;padding:4px 14px"><${EM.Switch} on=${rules.afterHours.on} onChange=${(v) => setRule('afterHours', { on: v }, 'Rule updated')} label="Pickups outside 06:00–22:00 need approval" sub="Night surcharges apply after 22:00." /></div>
          </div>
        </${MWX.Section}>
        <${MWX.Section} id="queue" title="Waiting for approval" sub="Requests from Employees over their limit" badge=${pending.length ? html`<span class="badge">${pending.length}</span>` : null} style="flex:1 1 380px">
          <div class="col gap-8">
            ${pending.length === 0 && html`<div class="note ok">${EM.icon('circle-check', 18)}<span>Nothing waiting. New requests appear here and in your email.</span></div>`}
            ${pending.map((a) => html`<div key=${a.id} class="col gap-10" style="border:1px solid #F2C46D;background:#FFFBF2;border-radius:12px;padding:12px 14px">
              <div class="row between gap-8 wrap"><span class="ref">${a.id}</span><span class="price">${fmt.money(a.amount)}</span></div>
              <span class="small">${a.dept} · ${MX.vehicleLabel(a.vehicle)} · ${fmt.date(a.when)}, ${a.at}</span>
              <span class="tiny muted">${a.route} · ${a.items}</span>
              <span class="tiny muted">Booked by ${a.bookedBy} at ${a.requested} · ${a.reason}</span>
              <div class="row gap-8 between wrap">${h(EM.Pill, { tone: 'warn' }, 'Pending approval')}
                <div class="row gap-8"><button type="button" class="btn btn-secondary btn-sm" onClick=${() => decline(a)}>Decline</button><button type="button" class="btn btn-ok btn-sm" onClick=${() => approve(a)}>${EM.icon('check', 16)}Approve</button></div></div>
            </div>`)}
            ${(s.webApprovals || []).filter((a) => a.status !== 'Pending').map((a) => html`<div key=${a.id} class="row between gap-8 small" style="padding:6px 2px">
              <span>${a.status === 'Approved' ? html`<a class="ref" href=${'#/web/orders/' + a.id}>${a.id}</a>` : html`<span class="ref">${a.id}</span>`} <span class="muted">· ${fmt.money(a.amount)} · ${a.decidedBy} ${a.decidedAt}</span></span>${h(EM.Pill, { tone: a.status === 'Approved' ? 'ok' : 'danger' }, a.status)}</div>`)}
          </div>
        </${MWX.Section}>
      </div>

      <${MWX.Section} id="roles" flush title="Roles" sub="What each role can do in the Kopi Lane workspace">
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Permission</th>${[['Admin', 'Everything'], ['Manager', 'All orders, approvals'], ['Employee', 'Own orders'], ['Finance', 'View and pay invoices']].map(([r, d]) => html`<th key=${r}><span class="col"><span style="color:var(--ink)">${r} · ${s.team.filter((m) => m.role === r).length}</span><span style="font-weight:400">${d}</span></span></th>`)}</tr></thead>
          <tbody>${PERMS.map(([p, vals]) => html`<tr key=${p}><th scope="row" style="font-weight:500;color:var(--ink);font-size:13px;border-bottom:1px solid var(--line-soft)">${p}</th>${vals.map((v, i) => html`<td key=${i}>${v === 'Yes' ? html`<span class="row gap-6 t-ok strong">${EM.icon('check', 16, { stroke: 2.6 })}Yes</span>` : v === 'No' ? html`<span class="muted">No</span>` : v}</td>`)}</tr>`)}</tbody>
        </table></div>
      </${MWX.Section}>
    </${window.MW.Shell}>`;
  }

  EM.screen('/web/team', Team, { code: 'W07', title: 'Team and budgets', flow: 'web', surface: 'web', layout: 'web' });
})();
