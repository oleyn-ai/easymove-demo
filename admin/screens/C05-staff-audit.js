/* C05 · Staff and audit — staff directory (invite, edit role, reset MFA, force sign-out, deactivate), roles and access
   (module levels + permission matrix with a maker-checker queue) and the audit log (search, filters, CSV export).
   The audit log shows s.audit, so every AD.log() call from any admin page appears here. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const AD = window.AD;
  const AT = window.AT;
  const fmt = EM.fmt;
  const TODAY = EM.TODAY;
  const YDAY = EM.addDays(TODAY, -1);

  const TEAMS = ['Operations', 'Support', 'Finance', 'Rider operations', 'Commercial', 'Risk & compliance', 'Platform', 'Management'];
  const STAFF_TONE = { Active: 'ok', Invited: 'info', Deactivated: 'neutral' };
  const SECOND = 'Sarah Chua';
  const updStaff = (id, fn) => EM.set((s) => { const x = s.staff.find((y) => y.id === id); if (x) fn(x, s); });

  /* ---------------- invite + edit role ---------------- */
  function InviteForm({ close }) {
    const s = EM.useStore();
    const [f, setF] = useState({ name: '', email: '', role: '', team: '', note: '' });
    const [touched, setTouched] = useState({});
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    const touch = (k) => () => setTouched(Object.assign({}, touched, { [k]: true }));
    const email = f.email.trim().toLowerCase();
    const errs = {};
    if (f.name.trim().split(/\s+/).filter(Boolean).length < 2) errs.name = 'Enter a first and last name';
    if (!/^[a-z0-9._-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) errs.email = 'Enter a valid email address';
    else if (!email.endsWith('@easymove.sg')) errs.email = 'Staff must use an @easymove.sg address';
    else if (s.staff.some((x) => x.email.toLowerCase() === email)) errs.email = 'Someone already uses this email';
    if (!f.role) errs.role = 'Choose a role';
    if (!f.team) errs.team = 'Choose a team';
    const valid = !Object.keys(errs).length;
    const err = (k) => (touched[k] ? errs[k] : null);
    const nm = f.name.trim().toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(Boolean);
    const suggested = nm.length >= 2 ? nm[0] + '.' + nm[nm.length - 1] + '@easymove.sg' : 'name@easymove.sg';
    const save = () => {
      const st = EM.state();
      const n = Math.max(...st.staff.map((x) => parseInt(x.id.slice(2), 10))) + 1;
      const id = 'S-' + AT.pad(n, 3);
      const name = f.name.trim().replace(/\s+/g, ' ');
      EM.set((x) => { x.staff.push({ id, name, role: f.role, team: f.team, email, status: 'Invited', mfa: false, last: '—', invitedBy: x.me.name, invitedAt: EM.nowHM() }); });
      AD.log('Invited staff', name, f.role + ' · ' + f.team + ' · ' + email);
      EM.toast('Invite sent to ' + name, { sub: email + ' · link expires in 72 hours' });
      close(true);
    };
    const role = s.roles.list.find((r) => r.name === f.role);
    return html`<div class="modal-bd col gap-14">
        <div class="g-2">
          <${EM.Field} label="Full name" required error=${err('name')}><input class=${'input ' + (err('name') ? 'invalid' : '')} value=${f.name} onInput=${set('name')} onBlur=${touch('name')} placeholder="For example: Wei Ling Tan" /></${EM.Field}>
          <${EM.Field} label="Work email" required error=${err('email')} hint=${nm.length >= 2 && !f.email ? html`Must be @easymove.sg · <button type="button" class="link-btn tiny" onClick=${(e) => { e.preventDefault(); setF(Object.assign({}, f, { email: suggested })); }}>Use ${suggested}</button>` : 'Must be an @easymove.sg address'}><input class=${'input ' + (err('email') ? 'invalid' : '')} type="email" value=${f.email} onInput=${set('email')} onBlur=${touch('email')} placeholder=${suggested} /></${EM.Field}>
        </div>
        <div class="g-2">
          <${EM.Field} label="Role" required error=${err('role')}><select class="select" value=${f.role} onChange=${(e) => { set('role')(e); setTouched(Object.assign({}, touched, { role: true })); }}><option value="">Choose a role</option>${s.roles.list.map((r) => html`<option value=${r.name}>${r.name}</option>`)}</select></${EM.Field}>
          <${EM.Field} label="Team" required error=${err('team')}><select class="select" value=${f.team} onChange=${(e) => { set('team')(e); setTouched(Object.assign({}, touched, { team: true })); }}><option value="">Choose a team</option>${TEAMS.map((t) => html`<option value=${t}>${t}</option>`)}</select></${EM.Field}>
        </div>
        ${role ? html`<div class="summary"><span class="small strong">${role.name} can</span><span class="tiny muted">${AT.MODULES.filter((m) => role.access[m] !== 'None').map((m) => m + ': ' + role.access[m]).join(' · ')}</span><span class="tiny">${role.limits}</span></div>` : null}
        <label class="check-row small"><input type="checkbox" checked disabled />Multi-factor sign-in is required (authenticator app or passkey)</label>
        <${EM.Field} label="Message" optional><textarea class="textarea" style="min-height:64px" value=${f.note} onInput=${set('note')} placeholder="Added to the invite email"></textarea></${EM.Field}>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!valid} onClick=${save}>Send invite</button></div>`;
  }

  function EditRole({ id, close }) {
    const s = EM.useStore();
    const x = s.staff.find((y) => y.id === id);
    const [role, setRole] = useState(x.role);
    const [team, setTeam] = useState(x.team);
    const changed = role !== x.role || team !== x.team;
    const save = () => {
      const from = x.role + ' · ' + x.team;
      updStaff(id, (y) => { y.role = role; y.team = team; });
      AD.log('Changed role', x.name, from + ' → ' + role + ' · ' + team);
      EM.toast('Role updated for ' + x.name, { sub: role + ' · takes effect at next sign-in' });
      close(true);
    };
    const r = s.roles.list.find((y) => y.name === role);
    return html`<div class="modal-bd col gap-14">
        <div class="row gap-12">${h(EM.Avatar, { name: x.name, size: 40 })}<div class="col"><b>${x.name}</b><span class="tiny muted">${x.email}</span></div></div>
        <div class="g-2">
          <${EM.Field} label="Role"><select class="select" value=${role} onChange=${(e) => setRole(e.target.value)}>${s.roles.list.map((y) => html`<option value=${y.name}>${y.name}</option>`).concat(s.roles.list.some((y) => y.name === x.role) ? [] : [html`<option value=${x.role}>${x.role}</option>`])}</select></${EM.Field}>
          <${EM.Field} label="Team"><select class="select" value=${team} onChange=${(e) => setTeam(e.target.value)}>${TEAMS.concat(TEAMS.includes(x.team) ? [] : [x.team]).map((t) => html`<option value=${t}>${t}</option>`)}</select></${EM.Field}>
        </div>
        ${r ? html`<div class="summary"><span class="tiny muted">${AT.MODULES.filter((m) => r.access[m] !== 'None').map((m) => m + ': ' + r.access[m]).join(' · ')}</span><span class="tiny">${r.limits}</span></div>` : null}
        ${h(EM.Note, { tone: 'info' }, 'The change is logged and takes effect the next time ' + AT.first(x.name) + ' signs in.')}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!changed} onClick=${save}>Save role</button></div>`;
  }

  /* ---------------- roles: maker-checker ---------------- */
  function requestChange(ch) {
    EM.set((s) => { s.roles.pending = s.roles.pending.filter((p) => !(p.kind === ch.kind && p.role === ch.role && p.key === ch.key)); s.roles.pending.push(Object.assign({ id: EM.uid('pc'), by: s.me.name, at: EM.nowHM() }, ch)); });
    AD.log('Requested access change', ch.role, ch.label + ': ' + ch.fromLabel + ' → ' + ch.toLabel + ' · waiting for second approver');
    EM.toast('Sent for second approval', { tone: 'info', sub: ch.role + ' · ' + ch.label + ' · ' + SECOND + ' will review it' });
  }
  function applyChange(ch, s) {
    if (ch.kind === 'module') { const r = s.roles.list.find((x) => x.name === ch.role); if (r) r.access[ch.key] = ch.to; }
    else { const p = s.roles.perms.find((x) => x.id === ch.key); if (p) p.grant[ch.role] = ch.to; }
  }
  function approvePending(ch) {
    EM.set((s) => { applyChange(ch, s); s.roles.pending = s.roles.pending.filter((p) => p.id !== ch.id); });
    AT.logAs(SECOND, 'Approved access change', ch.role, ch.label + ': ' + ch.fromLabel + ' → ' + ch.toLabel + ' · requested by ' + ch.by);
    EM.toast('Change approved by ' + SECOND, { sub: ch.role + ' · ' + ch.label });
  }
  function withdrawPending(ch) {
    EM.set((s) => { s.roles.pending = s.roles.pending.filter((p) => p.id !== ch.id); });
    AD.log('Withdrew access change', ch.role, ch.label);
    EM.toast('Request withdrawn', { tone: 'info' });
  }

  function RolesCard() {
    const s = EM.useStore();
    const [view, setView] = useState('modules');
    const roles = s.roles.list;
    const pending = s.roles.pending;
    const meRole = s.me.role;
    const pendingFor = (kind, role, key) => pending.find((p) => p.kind === kind && p.role === role && p.key === key);
    const setLevel = (r, m, lv) => {
      const from = r.access[m];
      if (from === lv) return;
      const ch = { kind: 'module', role: r.name, key: m, to: lv, label: m + ' access', fromLabel: from === 'None' ? 'no access' : from, toLabel: lv === 'None' ? 'no access' : lv };
      if (AT.MONEY_MODULES.includes(m) || r.name === 'Super admin') return requestChange(ch);
      EM.set((st) => applyChange(ch, st));
      AD.log('Changed role access', r.name, ch.label + ': ' + ch.fromLabel + ' → ' + ch.toLabel);
      EM.toast(r.name + ' · ' + m + ' set to ' + ch.toLabel);
    };
    const togglePerm = (p, role) => {
      const to = !p.grant[role];
      const ch = { kind: 'perm', role, key: p.id, to, label: p.label, fromLabel: p.grant[role] ? 'allowed' : 'not allowed', toLabel: to ? 'allowed' : 'not allowed' };
      if (p.money) return requestChange(ch);
      EM.set((st) => applyChange(ch, st));
      AD.log('Changed permission', role, p.label + ': ' + ch.fromLabel + ' → ' + ch.toLabel);
      EM.toast(role + ' · ' + p.label, { sub: to ? 'Allowed' : 'Removed' });
    };
    const count = (role) => s.staff.filter((x) => x.role === role && x.status !== 'Deactivated').length;
    const groups = Array.from(new Set(s.roles.perms.map((p) => p.group)));
    return html`<section class="card col gap-14">
      <div class="card-hd"><div class="col gap-2"><h2 class="h2">Roles and access</h2><span class="tiny muted">${roles.length} roles · changes to money, prices and settings always need a second person</span></div>
        <${EM.Tabs} kind="seg" value=${view} onChange=${setView} tabs=${[{ id: 'modules', label: 'Module access' }, { id: 'perms', label: 'Permissions' }]} /></div>
      ${pending.length > 0 ? html`<div class="note warn" style="flex-direction:column;gap:8px">
        <b class="row gap-6">${EM.icon('users', 16)}Waiting for a second approver (maker-checker) · ${pending.length}</b>
        ${pending.map((p) => html`<div key=${p.id} class="row between wrap gap-8" style="width:100%;color:var(--ink)"><span class="small"><b>${p.role}</b> · ${p.label}: ${p.fromLabel} → ${p.toLabel} <span class="muted">· requested by ${p.by} at ${p.at}</span></span>
          <span class="row gap-6"><button type="button" class="btn btn-ok btn-xs" onClick=${() => approvePending(p)}>Approve as ${SECOND} (demo)</button><button type="button" class="btn btn-secondary btn-xs" onClick=${() => withdrawPending(p)}>Withdraw</button></span></div>`)}
      </div>` : null}
      ${view === 'modules' ? html`
        <div class="row wrap gap-16 tiny muted">${AT.LEVELS.map((l) => html`<span key=${l}><b class="t-ink">${l === 'None' ? '–' : l}</b> ${AT.LEVEL_SUB[l]}</span>`)}</div>
        <div class="table-wrap"><table class="table compact at-mx">
          <thead><tr><th style="min-width:150px">Role</th><th class="num">Staff</th>${AT.MODULES.map((m) => html`<th key=${m}>${m}${AT.MONEY_MODULES.includes(m) ? html` <span title="Changes need a second approver">${EM.icon('users', 11)}</span>` : null}</th>`)}<th style="min-width:180px">Limits and approvals</th></tr></thead>
          <tbody>${roles.map((r) => html`<tr key=${r.name} style=${r.name === meRole ? 'background:#FFF5F5' : ''}>
            <td class="strong nowrap">${r.name}${r.name === meRole ? html`<span class="t-red"> · you</span>` : null}</td><td class="num">${count(r.name)}</td>
            ${AT.MODULES.map((m) => { const pend = pendingFor('module', r.name, m); const lv = r.access[m];
              return html`<td key=${m}>${h(EM.Menu, { align: 'left', width: 230, items: [{ header: r.name + ' · ' + m }].concat(AT.LEVELS.map((l) => ({ label: (l === 'None' ? 'No access' : l) + ' · ' + AT.LEVEL_SUB[l], icon: l === lv ? 'check' : null, onClick: () => setLevel(r, m, l) }))),
                trigger: (toggle) => html`<button type="button" class=${'at-lvl ' + lv + (pend ? ' pending' : '')} title=${pend ? 'Pending: ' + pend.toLabel : 'Change ' + m + ' access for ' + r.name} aria-label=${r.name + ' ' + m + ': ' + lv} onClick=${toggle}>${lv === 'None' ? '–' : lv}${pend ? ' → ' + (pend.to === 'None' ? '–' : pend.to) : ''}</button>` })}</td>`; })}
            <td class="tiny muted" style="white-space:normal">${r.limits}</td></tr>`)}</tbody></table></div>`
      : html`
        <div class="row wrap gap-16 tiny muted"><span class="row gap-4">${EM.icon('users', 12)}Two-person rule: the change waits for a second approver</span><span>Super admin always has every permission</span></div>
        <div class="table-wrap"><table class="table compact at-mx">
          <thead><tr><th style="min-width:210px">Permission</th>${roles.map((r) => html`<th key=${r.name} style="text-align:center">${r.name}</th>`)}</tr></thead>
          <tbody>${groups.map((g) => html`
            <tr key=${'g' + g}><td colspan=${roles.length + 1} class="tiny strong muted" style="height:30px;background:var(--paper-alt)">${g}</td></tr>
            ${s.roles.perms.filter((p) => p.group === g).map((p) => html`<tr key=${p.id}>
              <td class="small"><span class="row gap-6">${p.label}${p.money ? html`<span title="Two-person rule" class="muted">${EM.icon('users', 12)}</span>` : null}</span></td>
              ${roles.map((r) => { const pend = pendingFor('perm', r.name, p.id); const on = pend ? pend.to : p.grant[r.name];
                return html`<td key=${r.name} style="text-align:center"><span class=${'at-chk ' + (pend ? 'pending' : '')} title=${pend ? 'Waiting for second approval' : ''}><input type="checkbox" aria-label=${p.label + ' for ' + r.name} checked=${!!on} disabled=${r.name === 'Super admin'} onChange=${() => togglePerm(p, r.name)} /></span></td>`; })}
            </tr>`)}`)}</tbody></table></div>`}
      <span class="tiny muted">Sensitive fields such as NRIC stay masked unless the role allows unmasking. In this demo every screen is shown as ${s.me.name} so reviewers can see each module.</span>
    </section>`;
  }

  /* ---------------- audit log ---------------- */
  function AuditLog() {
    const s = EM.useStore();
    const [q, setQ] = useState('');
    const [actorType, setActorType] = useState('');
    const [module, setModule] = useState('');
    const [actor, setActor] = useState('');
    const [range, setRange] = useState('7d');
    const all = s.audit.concat(s.auditArchive || []).slice().sort((a, b) => (b.date + ' ' + b.at).localeCompare(a.date + ' ' + a.at) || (parseInt(b.id.slice(3), 10) - parseInt(a.id.slice(3), 10)));
    const actors = Array.from(new Set(all.map((e) => e.actor))).sort();
    const ql = q.trim().toLowerCase();
    const rows = all.filter((e) => (!ql || [e.actor, e.action, e.target, e.detail, e.id].join(' ').toLowerCase().includes(ql))
      && (!actorType || AT.actorType(e) === actorType) && (!module || AT.moduleOf(e) === module) && (!actor || e.actor === actor)
      && (range === 'all' || (range === 'today' ? e.date === TODAY : range === '24h' ? e.date === TODAY || (e.date === YDAY && e.at >= EM.nowHM()) : EM.daysBetween(e.date, TODAY) <= 7)));
    const filtered = q || actorType || module || actor || range !== '7d';
    const exportCsv = () => AT.csv('audit-log-' + TODAY + '.csv', ['Event ID', 'Date', 'Time', 'Actor', 'Actor type', 'Role', 'Action', 'Target', 'Detail', 'Module', 'Source'],
      rows.map((e) => [e.id, e.date, e.at, e.actor, AT.actorType(e), AT.roleOf(e.actor), e.action, e.target, e.detail, AT.moduleOf(e), AT.sourceOf(e)]));
    const cols = [
      { key: 'at', label: 'Time', render: (e) => html`<div class="col"><b class="small tnum">${e.at}</b><span class="tiny muted">${e.date === TODAY ? 'Today' : AT.when(e.date)}</span></div>`, sortValue: (e) => e.date + ' ' + e.at },
      { key: 'action', label: 'Event', render: (e) => html`<div class="col" style="min-width:260px"><span class="small"><b>${e.actor}</b> · ${e.action} <span class="ref">${e.target}</span></span><span class="tiny muted">${[AT.roleOf(e.actor) || AT.actorType(e), AT.moduleOf(e), e.id].join(' · ')}</span></div>` },
      { key: 'detail', label: 'Detail', render: (e) => html`<span class="small" style="display:block;min-width:200px;max-width:380px">${e.detail || '—'}</span>` },
      { key: 'source', label: 'Source', render: (e) => html`<span class="tiny muted nowrap">${AT.sourceOf(e)}</span>`, sortValue: (e) => AT.sourceOf(e) },
    ];
    return html`<section class="card flush col" style="overflow:hidden">
      <div class="card-hd pad"><div class="col gap-2"><h2 class="h2">Audit log</h2><span class="tiny muted">Records cannot be edited or deleted · kept 5 years · ${fmt.num(all.length)} events in this demo</span></div>
        <button type="button" class="btn btn-secondary btn-sm" onClick=${exportCsv}>${EM.icon('download', 16)}Export CSV</button></div>
      <div class="tbar" style="align-items:flex-end">
        <label class="field" style="flex:2 1 240px"><span class="label">Search</span>${h(EM.Search, { value: q, onInput: setQ, placeholder: 'Staff, order ID, object or reason', sm: true })}</label>
        <label class="field" style="flex:1 1 150px"><span class="label">Module</span><select class="select sm" value=${module} onChange=${(e) => setModule(e.target.value)}><option value="">All modules</option>${AT.MODULES.map((m) => html`<option value=${m}>${m}</option>`)}</select></label>
        <label class="field" style="flex:1 1 170px"><span class="label">Actor type</span><select class="select sm" value=${actorType} onChange=${(e) => setActorType(e.target.value)}><option value="">Everyone</option><option value="Staff">Staff only</option><option value="Merchant">Merchants</option><option value="Rider">Riders</option><option value="System">System</option></select></label>
        <label class="field" style="flex:1 1 150px"><span class="label">Actor</span><select class="select sm" value=${actor} onChange=${(e) => setActor(e.target.value)}><option value="">Anyone</option>${actors.map((a) => html`<option value=${a}>${a}</option>`)}</select></label>
        <label class="field" style="flex:1 1 130px"><span class="label">Date</span><select class="select sm" value=${range} onChange=${(e) => setRange(e.target.value)}><option value="today">Today</option><option value="24h">Last 24 hours</option><option value="7d">Last 7 days</option><option value="all">All time</option></select></label>
        ${filtered ? html`<button type="button" class="btn btn-link btn-sm" onClick=${() => { setQ(''); setActorType(''); setModule(''); setActor(''); setRange('7d'); }}>Clear</button>` : null}
      </div>
      <div class="at-bare"><${EM.DataTable} key=${[q, actorType, module, actor, range].join('|')} rows=${rows} columns=${cols} pageSize=${12} empty="No events match these filters" /></div>
    </section>`;
  }

  /* ---------------- page ---------------- */
  function StaffAudit({ query }) {
    const s = EM.useStore();
    const [tab, setTab] = useState(['roles', 'audit'].includes(query.tab) ? query.tab : 'staff');
    useEffect(() => { if (query.tab) setTab(['roles', 'audit'].includes(query.tab) ? query.tab : 'staff'); }, [query.tab]);
    const me = s.me;
    const staff = s.staff;
    const active = staff.filter((x) => x.status === 'Active');
    const mfaOn = active.filter((x) => x.mfa).length;
    const invite = () => EM.modal({ title: 'Invite staff', sub: 'They get an email to set a password and multi-factor sign-in', size: 'lg', render: (close) => h(InviteForm, { close }) });
    const confirmDo = async (x, o) => {
      const ok = await EM.confirm({ title: o.title, message: o.message, confirmLabel: o.label, danger: o.danger });
      if (!ok) return;
      updStaff(x.id, o.apply);
      AD.log(o.log, x.name, o.detail || '');
      EM.toast(o.toast, { tone: o.danger ? 'warn' : 'success', sub: x.name });
    };
    const reviewAccess = async () => {
      const ok = await EM.confirm({ title: 'Start a quarterly access review?', message: 'Each team lead gets a list of their staff and roles to confirm within 7 days. Unconfirmed access is flagged.', confirmLabel: 'Start review' });
      if (!ok) return;
      EM.set((x) => { x.roles.lastReview = TODAY; x.roles.reviewOpen = true; });
      AD.log('Started access review', 'All staff', fmt.plural(active.length, 'active account') + ' · due ' + fmt.dateMed(EM.addDays(TODAY, 7)));
      EM.toast('Access review started', { sub: 'Team leads have until ' + fmt.date(EM.addDays(TODAY, 7)) });
    };
    const lastActive = (x) => (x.status === 'Deactivated' ? 'Deactivated' : x.last === 'Now' ? 'Online now' : /^\d\d:\d\d$/.test(x.last) ? 'Today ' + x.last : x.last);
    const staffCols = [
      { key: 'name', label: 'Name', render: (x) => html`<span class="row gap-10">${h(EM.Avatar, { name: x.name, size: 32, tone: x.id === me.id ? 'ink' : null })}<span class="col"><span class="small strong">${x.name}${x.id === me.id ? html`<span class="t-red"> · you</span>` : null}</span><span class="tiny muted">${x.email}</span></span></span>` },
      { key: 'role', label: 'Role', render: (x) => html`<span class="small">${x.role}</span>` },
      { key: 'team', label: 'Team', render: (x) => html`<span class="small">${x.team}</span>` },
      { key: 'mfa', label: 'MFA', render: (x) => (x.mfa ? h(EM.Pill, { tone: 'ok' }, 'On') : x.status === 'Invited' ? h(EM.Pill, { tone: 'neutral' }, 'At first sign-in') : h(EM.Pill, { tone: 'danger' }, x.mfaReset ? 'Reset · re-enrol' : 'Off')), sortValue: (x) => (x.mfa ? 1 : 0) },
      { key: 'last', label: 'Last active', render: (x) => html`<span class="small nowrap">${lastActive(x)}</span>` },
      { key: 'status', label: 'Status', render: (x) => h(EM.Pill, { tone: STAFF_TONE[x.status] || 'neutral' }, x.status) },
      { key: 'act', label: '', sort: false, render: (x) => { const self = x.id === me.id; return h(EM.Menu, { ariaLabel: 'Actions for ' + x.name, label: 'Manage', btnClass: 'btn btn-secondary btn-xs', width: 220, items: [
        { label: 'Edit role and team', icon: 'user-cog', disabled: self, onClick: () => EM.modal({ title: 'Edit role', size: 'sm', render: (close) => h(EditRole, { id: x.id, close }) }) },
        x.status === 'Invited' ? { label: 'Resend invite', icon: 'send', onClick: () => { updStaff(x.id, (y) => { y.invitedAt = EM.nowHM(); }); AD.log('Resent staff invite', x.name, x.email); EM.toast('Invite resent', { sub: x.email }); } } : null,
        x.status === 'Active' ? { label: 'Reset MFA', icon: 'key-round', disabled: self, onClick: () => confirmDo(x, { title: 'Reset MFA for ' + x.name + '?', message: 'Their authenticator is removed. They must enrol again at next sign-in. Use this for a lost or new phone.', label: 'Reset MFA', log: 'Reset MFA', detail: 'Re-enrolment required', toast: 'MFA reset', apply: (y) => { y.mfa = false; y.mfaReset = true; } }) } : null,
        x.status === 'Active' ? { label: 'Force sign-out', icon: 'log-out', disabled: self, onClick: () => confirmDo(x, { title: 'Sign ' + x.name + ' out everywhere?', message: 'All their sessions end now. Unsaved work in the admin panel is lost.', label: 'Sign out', log: 'Forced sign-out', detail: 'All sessions ended', toast: 'Signed out of all sessions', apply: (y) => { y.last = 'Signed out ' + EM.nowHM(); } }) } : null,
        '-',
        x.status === 'Deactivated' ? { label: 'Reactivate', icon: 'user-check', onClick: () => confirmDo(x, { title: 'Reactivate ' + x.name + '?', message: 'They can sign in again with their existing role. MFA must be re-enrolled.', label: 'Reactivate', log: 'Reactivated staff', detail: x.role, toast: 'Account reactivated', apply: (y) => { y.status = 'Active'; y.mfa = false; y.mfaReset = true; y.last = '—'; } }) }
          : { label: x.status === 'Invited' ? 'Revoke invite' : 'Deactivate', icon: 'user-x', danger: true, disabled: self, onClick: () => confirmDo(x, { title: (x.status === 'Invited' ? 'Revoke the invite for ' : 'Deactivate ') + x.name + '?', message: 'They lose access straight away. Their history stays in the audit log.', label: x.status === 'Invited' ? 'Revoke invite' : 'Deactivate', danger: true, log: x.status === 'Invited' ? 'Revoked staff invite' : 'Deactivated staff', detail: x.role + ' · ' + x.team, toast: x.status === 'Invited' ? 'Invite revoked' : 'Account deactivated', apply: (y) => { y.status = 'Deactivated'; y.last = 'Deactivated ' + EM.nowHM(); } }) },
      ] }); } },
    ];
    const noMfa = active.filter((x) => !x.mfa);

    return html`<${AD.Shell} active="staff">
      <${EM.PageHeader} eyebrow="Settings" title="Staff and audit"
        sub=${`${s.roles.list.length} roles · ${fmt.plural(staff.filter((x) => x.status !== 'Deactivated').length, 'staff member')} · MFA on for ${mfaOn} of ${active.length} active · last access review ${fmt.date(s.roles.lastReview)}`}
        actions=${html`<button type="button" class="btn btn-secondary" onClick=${reviewAccess}>${EM.icon('clipboard-check', 18)}Start access review</button><button type="button" class="btn btn-primary" onClick=${invite}>${EM.icon('user-plus', 18)}Invite staff</button>`} />
      <${EM.Tabs} value=${tab} onChange=${setTab} tabs=${[{ id: 'staff', label: 'Staff', count: staff.filter((x) => x.status !== 'Deactivated').length, icon: 'users' }, { id: 'roles', label: 'Roles and access', icon: 'shield', count: s.roles.pending.length || null }, { id: 'audit', label: 'Audit log', icon: 'scroll-text', count: s.audit.filter((e) => e.date === TODAY).length }]} />
      ${tab === 'staff' ? html`
        ${noMfa.length ? h(EM.Note, { tone: 'warn', title: fmt.plural(noMfa.length, 'active account') + ' without MFA' }, html`${noMfa.map((x) => x.name).join(', ')} cannot approve money or export data until MFA is on. <button type="button" class="link-btn" onClick=${() => { AD.log('Sent MFA reminder', noMfa.map((x) => x.name).join(', ')); EM.toast('MFA reminder sent', { sub: noMfa.map((x) => x.name).join(', ') }); }}>Send a reminder</button>`) : null}
        <${EM.DataTable} title="Staff" sub="Everyone with access to the admin panel" rows=${staff} columns=${staffCols} pageSize=${12}
          search=${{ placeholder: 'Search name, email, role or team', keys: ['name', 'email', 'role', 'team'] }}
          filters=${[{ key: 'role', label: 'Role', options: Array.from(new Set(staff.map((x) => x.role))).sort() }, { key: 'team', label: 'Team', options: Array.from(new Set(staff.map((x) => x.team))).sort() }, { key: 'status', label: 'Status', options: ['Active', 'Invited', 'Deactivated'] }, { key: 'mfa', label: 'MFA', all: 'MFA on or off', options: [{ value: 'on', label: 'MFA on' }, { value: 'off', label: 'MFA off' }], match: (x, v) => (v === 'on' ? x.mfa : !x.mfa) }]}
          toolbar=${html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => AT.csv('staff-' + TODAY + '.csv', ['ID', 'Name', 'Email', 'Role', 'Team', 'MFA', 'Last active', 'Status'], staff.map((x) => [x.id, x.name, x.email, x.role, x.team, x.mfa ? 'On' : 'Off', lastActive(x), x.status]))}>${EM.icon('download', 16)}Export CSV</button>`} />`
      : tab === 'roles' ? html`<${RolesCard} />` : html`<${AuditLog} />`}
    </${AD.Shell}>`;
  }

  EM.screen('/staff', StaffAudit, { code: 'C05', title: 'Staff and audit', flow: 'trust' });
})();
