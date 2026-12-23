/* D06 · Account — profile, company, team, favourite riders, saved places, notifications, language, security,
   help, privacy, legal, workspace, recipient page preview, log out.
   Also /app/account/team and /app/account/places (hidden from the guide). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const fmt = EM.fmt;
  const MA = window.MA;

  const ROLES = [
    { id: 'Admin', sub: 'Everything, including billing and team' },
    { id: 'Manager', sub: 'Books and approves for their departments' },
    { id: 'Employee', sub: 'Books within a per-order limit' },
    { id: 'Finance', sub: 'Invoices, payments and reports only' },
  ];
  const DEPTS = ['All departments', 'Outlets', 'Catering', 'Operations'];
  const roleTone = (r) => (r === 'Admin' ? 'red' : r === 'Manager' ? 'info' : r === 'Finance' ? 'ok' : '');

  /* ---------------------------------------------------------------- sheets */
  function ProfileForm({ close }) {
    const s = EM.useStore();
    const [f, setF] = useState({ name: s.user.name, title: s.user.title, phone: s.user.phone, email: s.user.email });
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    const e = {};
    if (f.name.trim().length < 2) e.name = 'Enter your full name';
    if (!MA.validPhone(f.phone)) e.phone = 'Use a Singapore number, like +65 9123 4567';
    if (!MA.validEmail(f.email)) e.email = 'Enter a valid email';
    const save = () => {
      EM.set((st) => {
        Object.assign(st.user, { name: f.name.trim(), first: f.name.trim().split(' ')[0], title: f.title.trim(), phone: MA.validPhone(f.phone), email: f.email.trim() });
        const me = st.team.find((m) => m.id === st.user.id); if (me) Object.assign(me, { name: st.user.name, title: st.user.title, phone: st.user.phone, email: st.user.email });
      });
      close(); EM.toast('Profile updated');
    };
    return html`<div class="modal-bd col gap-12">
        ${h(EM.Field, { label: 'Full name', required: true, error: e.name }, html`<input class="input lg" value=${f.name} onInput=${set('name')} />`)}
        ${h(EM.Field, { label: 'Job title', optional: true }, html`<input class="input lg" value=${f.title} onInput=${set('title')} />`)}
        ${h(EM.Field, { label: 'Mobile number', required: true, error: e.phone, hint: 'Used for sign-in codes and rider calls' }, html`<input class="input lg" inputmode="tel" value=${f.phone} onInput=${set('phone')} />`)}
        ${h(EM.Field, { label: 'Work email', required: true, error: e.email }, html`<input class="input lg" type="email" value=${f.email} onInput=${set('email')} />`)}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${Object.keys(e).length > 0} onClick=${save}>Save</button></div>`;
  }

  function Switches({ group, rows }) {
    const s = EM.useStore();
    const flip = (k, v, label) => { EM.set((st) => { st.acct[group][k] = v; }); EM.toast(label + (v ? ' on' : ' off'), { tone: 'info' }); };
    return html`<div class="col">${rows.map(([k, label, sub, locked]) => html`<div key=${k} style="border-bottom:1px solid var(--line-soft);padding:6px 0">
      ${h(EM.Switch, { on: locked ? true : !!s.acct[group][k], disabled: !!locked, onChange: (v) => flip(k, v, label), label, sub: locked ? sub + ' · always on' : sub })}</div>`)}</div>`;
  }
  const notifSheet = () => EM.sheet({ title: 'Notifications', sub: 'Changes save automatically', body: html`<div class="col gap-16">
    <${Switches} group="notif" rows=${[['push', 'Push notifications', 'Rider accepted, arrived, delivered'], ['extra', 'Extra charge requests', 'You approve waiting time and other extras', true], ['sms', 'SMS updates', 'Backup texts if the app is closed'], ['delivered', 'Proof of delivery', 'Photo and signature when each stop is done'], ['email', 'Email receipts', 'One receipt per order'], ['invoices', 'Invoices and statements', 'Monthly statement on the 1st'], ['team', 'Team activity', 'When teammates book or go over budget']]} />
  </div>` });
  const securitySheet = () => EM.sheet({ title: 'Security', body: html`<div class="col gap-16">
    <${Switches} group="security" rows=${[['pin', 'App PIN', 'Ask for a 6-digit PIN when the app opens'], ['biometrics', 'Face ID or fingerprint', 'Unlock with your face or fingerprint'], ['twoStep', 'Two-step sign-in on the web panel', 'SMS code to your mobile']]} />
    <button type="button" class="btn btn-secondary" onClick=${async () => { const v = await EM.confirm({ title: 'Change PIN', message: 'Enter a new 6-digit PIN.', confirmLabel: 'Save PIN', input: { label: 'New PIN', placeholder: '6 digits' } }); if (v === false) return; if (!/^\d{6}$/.test(v)) { EM.toast('PIN not changed', { tone: 'warn', sub: 'Use exactly 6 digits' }); return; } EM.toast('PIN changed'); }}>${EM.icon('key-round', 18)}Change PIN</button>
    <div class="col gap-8"><span class="label">Signed in on</span>
      <div class="ma-group">
        <div class="ma-row" style="cursor:default"><span class="ri">${EM.icon('smartphone', 20)}</span><span class="col grow"><span>iPhone 15 · this device</span><span class="tiny muted">Singapore · now</span></span></div>
        <div class="ma-row" style="cursor:default"><span class="ri">${EM.icon('monitor', 20)}</span><span class="col grow"><span>Chrome on Windows · web panel</span><span class="tiny muted">Tai Seng · today 08:31</span></span></div>
      </div>
      <button type="button" class="btn btn-ghost" style="color:var(--red-deep)" onClick=${async () => { if (await EM.confirm({ title: 'Sign out other devices?', message: 'Chrome on Windows will need to sign in again.', confirmLabel: 'Sign out others', danger: true })) EM.toast('Signed out of 1 other device'); }}>Sign out other devices</button>
    </div>
  </div>` });
  const privacySheet = () => EM.sheet({ title: 'Privacy and data', body: html`<div class="col gap-16">
    <${Switches} group="privacy" rows=${[['marketing', 'Marketing messages', 'Offers and product news by email and SMS'], ['analytics', 'Usage analytics', 'Helps us improve the app. No delivery contents.'], ['location', 'Share location while booking', 'Suggests nearby pickup points']]} />
    <button type="button" class="btn btn-secondary" onClick=${() => EM.toast('Data export requested', { sub: 'We\'ll email ' + EM.state().user.email + ' within 24 hours' })}>${EM.icon('download', 18)}Download my data</button>
    <span class="tiny muted">Recipient phone numbers are masked and deleted 30 days after delivery. Proof-of-delivery photos are kept for 12 months for claims.</span>
  </div>` });
  const FAQ = [
    ['How is the price worked out?', 'A base fare for the vehicle, plus distance, extra stops, CBD surcharge and any helpers or add-ons. You see the all-in price before you book.'],
    ['When can I cancel for free?', 'Free to cancel within 9 min of a rider accepting. After that a S$10.00 fee applies because the rider is already on the way.'],
    ['What if goods arrive damaged?', 'Report an issue from the order within 7 days. Pickup and drop-off photos are attached automatically and we decide within 3 business days.'],
    ['How does business credit work?', 'Deliveries are added to one monthly statement, grouped by department, due 30 days after it is issued.'],
  ];
  const helpSheet = () => EM.sheet({ title: 'Help and support', body: html`<div class="col gap-12">
    <div class="ma-group">
      ${h(MA.Row, { icon: 'phone', title: 'Call business support', sub: '+65 6123 4567 · 24 hours', onClick: () => MA.call('EasyMove Support', 'Business support line · 24 hours') })}
      ${h(MA.Row, { icon: 'mail', title: 'Email us', sub: 'business@easymove.sg', onClick: () => MA.copy('business@easymove.sg', 'Support email') })}
      ${h(MA.Row, { icon: 'shield-alert', title: 'Your claims', sub: fmt.plural(EM.state().claims.length, 'claim') + ' · ' + EM.state().claims.filter(MA.isOpen).length + ' open', onClick: () => { EM.closeAll(); EM.go('/app/claims'); } })}
    </div>
    <span class="label mt-4">Common questions</span>
    <div class="ma-group">${FAQ.map(([q, a]) => html`<details key=${q} style="border-bottom:1px solid var(--line-soft);padding:12px 16px"><summary class="strong small" style="cursor:pointer">${q}</summary><p class="small muted mt-8">${a}</p></details>`)}</div>
  </div>` });
  const LEGAL = {
    'Terms of service': 'These sample terms cover bookings, prices, cancellations, claims and business credit. Indicative prices become final when a rider accepts. Extra charges such as waiting time need your approval.',
    'Privacy policy': 'We collect what we need to run deliveries: contact details, addresses, proof of delivery and payment records. Recipient numbers are masked on calls and deleted 30 days after delivery.',
    'Goods-in-transit cover': 'Standard cover protects goods up to S$1,000 per order. Add extra cover to S$5,000 when you book. Claims need photos and are decided within 3 business days.',
  };
  const legalSheet = () => EM.sheet({ title: 'Legal', body: html`<div class="ma-group">${Object.keys(LEGAL).map((k) => h(MA.Row, { key: k, icon: 'file-text', title: k, sub: 'Updated 1 Oct 2026', onClick: () => EM.modal({ title: k, sub: 'Sample text for this demo', body: html`<p class="body">${LEGAL[k]}</p>` }) }))}</div>` });

  function FavRiders() {
    const s = EM.useStore();
    const list = s.riders.filter((r) => MA.favs(s).includes(r.id));
    if (!list.length) return h(EM.Empty, { icon: 'heart', title: 'No favourite riders yet', sub: 'Tap the heart on a completed order to add its rider.' });
    return html`<div class="col gap-12"><div class="ma-group">${list.map((r) => html`<div key=${r.id} class="ma-row" style="cursor:default">
      ${h(EM.Avatar, { name: r.name, size: 40 })}
      <span class="col grow" style="min-width:0"><span style="font-weight:600">${r.name}</span><span class="tiny muted">${window.MX.vehicleLabel(r.vehicle)} · ${r.plate} · ${r.rating} rating</span></span>
      <button type="button" class="icon-btn round" aria-label=${'Remove ' + r.name + ' from favourites'} onClick=${() => { MA.toggleFav(r.id); EM.toast(r.name + ' removed', { tone: 'info' }); }}>${EM.icon('heart', 20, { fill: '#EB2127', color: '#EB2127' })}</button>
    </div>`)}</div><span class="tiny muted">Favourite riders get your jobs first when they are within 3 km of the pickup.</span></div>`;
  }

  /* ---------------------------------------------------------------- account */
  function Account() {
    const s = EM.useStore();
    const u = s.user; const c = s.company;
    const team = s.team;
    const fav = s.riders.filter((r) => MA.favs(s).includes(r.id));
    const personal = MA.workspace(s) === 'personal';
    const sec = s.acct.security;
    const lead = team.filter((m) => m.status === 'Active').slice(0, 3);

    const header = html`<header class="scr-top ma-bighd nb"><div class="row between" style="height:44px"><h1 class="ma-h1">Account</h1></div></header>`;
    const logout = async () => {
      if (!(await EM.confirm({ title: 'Log out?', message: 'You\'ll need your mobile number and a one-time code to sign in again.', confirmLabel: 'Log out', danger: true }))) return;
      EM.set((st) => { st.user.signedIn = false; });
      EM.go('/app/welcome');
    };
    const preview = () => MA.pick({
      title: 'Preview the recipient page', sub: 'EM-482913 · what each recipient sees from the SMS link',
      onPick: (id) => EM.go('/track/EM-482913?stop=' + id),
      options: [{ id: '1', label: 'Jason Lim · Raffles Place outlet', sub: 'Stop 1 · signs on delivery' }, { id: '2', label: 'Mei Ling Ong · Tanjong Pagar outlet', sub: 'Stop 2 · handover code 4827' }],
    });
    const workspace = () => MA.pick({
      title: 'Switch workspace', value: MA.workspace(s),
      onPick: (v) => { MA.setWorkspace(v); EM.toast(v === 'personal' ? 'Switched to Personal' : 'Switched to ' + c.short, { sub: v === 'personal' ? 'Bookings are charged to Visa •• 4242' : 'Bookings go on business credit' }); },
      options: [{ id: 'business', label: c.name, sub: 'Business account · business credit, Net 30' }, { id: 'personal', label: u.name + ' · Personal', sub: 'Your own deliveries · Visa •• 4242' }],
    });

    return html`<${EM.Screen} header=${header} tab="account">
      <div class="col gap-16">
        ${personal && h(EM.Note, { tone: 'info', icon: 'user', title: 'You\'re in your personal workspace' }, html`Bookings are charged to Visa •• 4242. <button type="button" class="link-btn" onClick=${workspace}>Switch back to ${c.short}</button>`)}

        <section class="ma-card row gap-14" style="gap:14px" aria-label="Profile">
          ${h(EM.Avatar, { name: u.name, size: 56, tone: 'red' })}
          <div class="col gap-2 grow" style="min-width:0"><h2 style="margin:0;font-size:18px;line-height:24px" class="sora">${u.name}</h2><span class="small muted">${u.title} · ${u.role}</span><span class="small muted">${u.phone}</span></div>
          <button type="button" class="icon-btn round" style="background:var(--paper-alt);width:44px;height:44px" aria-label="Edit profile" onClick=${() => EM.sheet({ title: 'Edit profile', render: (close) => h(ProfileForm, { close }) })}>${EM.icon('pencil', 20)}</button>
        </section>

        <section class="ma-card col gap-12" aria-label="Company" style=${personal ? 'opacity:.6' : ''}>
          <div class="row gap-12">
            <span class="pill nodot neutral" style="width:44px;height:44px;padding:0;justify-content:center;border-radius:10px">${EM.icon('building-2', 22)}</span>
            <div class="col gap-2 grow" style="min-width:0"><h2 class="h3" style="margin:0">${c.name}</h2><span class="tiny muted">UEN ${c.uen}</span></div>
            ${c.verified && h(EM.Pill, { tone: 'ok' }, 'Verified')}
          </div>
          <div class="divider"></div>
          <a class="row gap-12" style="color:inherit" href="#/app/account/team" aria-label="Team members">
            <span class="row" style="flex:none">${lead.map((m, i) => html`<span key=${m.id} style=${i ? 'margin-left:-8px' : ''}>${h(EM.Avatar, { name: m.name, size: 30, tone: i === 0 ? 'red' : undefined })}</span>`)}</span>
            <span class="col grow" style="min-width:0"><span class="strong">${fmt.plural(team.length, 'member')}</span><span class="tiny muted">${lead.map((m) => MA.first(m.name) + ' (' + m.role + ')').join(', ')}${team.length > 3 ? ' and ' + (team.length - 3) + ' more' : ''}</span></span>
            ${EM.icon('chevron-right', 20, { color: '#616161' })}
          </a>
        </section>

        <section class="ma-group" aria-label="Settings">
          ${h(MA.Row, { icon: 'repeat', title: 'Workspace', sub: personal ? 'Personal · Visa •• 4242' : c.short + ' · Business', onClick: workspace })}
          ${h(MA.Row, { icon: 'heart', title: 'Favourite riders', sub: fav.length ? fav[0].name + (fav.length > 1 ? ' and ' + (fav.length - 1) + ' more' : '') : 'None yet', onClick: () => EM.sheet({ title: 'Favourite riders', body: h(FavRiders) }) })}
          ${h(MA.Row, { icon: 'map-pin', title: 'Saved places', right: s.places.length, href: '/app/account/places' })}
          ${h(MA.Row, { icon: 'bell', title: 'Notifications', onClick: notifSheet })}
          ${h(MA.Row, { icon: 'globe', title: 'Language', right: s.acct.language, onClick: () => MA.pick({ title: 'Language', value: s.acct.language, onPick: (v) => { EM.set((st) => { st.acct.language = v; }); EM.toast('Language set to ' + v, { tone: 'info', sub: 'This demo stays in English' }); }, options: ['English', '简体中文', 'Bahasa Melayu', 'தமிழ்'].map((x) => ({ id: x, label: x })) }) })}
          ${h(MA.Row, { icon: 'lock', title: 'Security', sub: [sec.pin && 'PIN', sec.biometrics && 'Face ID'].filter(Boolean).join(' and ') + (sec.pin || sec.biometrics ? ' on' : 'PIN off'), onClick: securitySheet })}
          ${h(MA.Row, { icon: 'circle-help', title: 'Help and support', onClick: helpSheet })}
          ${h(MA.Row, { icon: 'shield', title: 'Privacy and data', sub: 'Marketing messages ' + (s.acct.privacy.marketing ? 'on' : 'off'), onClick: privacySheet })}
          ${h(MA.Row, { icon: 'scale', title: 'Legal', sub: 'Terms, privacy, goods cover', onClick: legalSheet })}
        </section>

        <section class="ma-card col gap-14" style="gap:14px" aria-label="Recipient tracking page">
          <div class="row-t gap-12">
            <span class="pill nodot danger" style="width:44px;height:44px;padding:0;justify-content:center;border-radius:10px;background:var(--red-tint)">${EM.icon('eye', 22)}</span>
            <div class="col gap-2 grow"><h2 class="h3" style="margin:0">Recipient tracking page</h2><span class="small muted">See what Jason and Mei Ling see when you share a link.</span></div>
          </div>
          <button type="button" class="btn btn-primary btn-block btn-lg" onClick=${preview}>Preview</button>
        </section>

        <button type="button" class="btn btn-ghost" style="color:var(--red-deep);align-self:center" onClick=${logout}>${EM.icon('log-out', 18)}Log out</button>
        <span class="micro muted center-t">EasyMove for Business · version 3.2.0 · Sample data for illustration</span>
      </div>
    </${EM.Screen}>`;
  }

  /* ---------------------------------------------------------------- team */
  function InviteForm({ close }) {
    const s = EM.useStore();
    const [f, setF] = useState({ name: '', email: '', role: 'Employee', dept: 'Outlets', limit: '300' });
    const [t, setT] = useState({});
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    const blur = (k) => () => setT(Object.assign({}, t, { [k]: 1 }));
    const e = {};
    if (f.name.trim().length < 2) e.name = 'Enter their full name';
    if (!MA.validEmail(f.email)) e.email = 'Enter a valid work email';
    else if (s.team.some((m) => m.email.toLowerCase() === f.email.trim().toLowerCase())) e.email = 'Already on the team';
    const limitOn = f.role === 'Employee';
    if (limitOn && !(Number(f.limit) >= 20 && Number(f.limit) <= 5000)) e.limit = 'Between S$20 and S$5,000';
    const send = () => {
      EM.set((st) => {
        const n = Math.max(...st.team.map((m) => Number(m.id.slice(2)) || 0)) + 1;
        st.team.push({ id: 'U-' + n, name: f.name.trim(), title: f.role === 'Finance' ? 'Finance' : f.role, role: f.role, dept: f.role === 'Finance' ? 'All departments' : f.dept, email: f.email.trim(), phone: '', status: 'Invited', last: '—', limit: limitOn ? Number(f.limit) : null, orders: 0, invited: EM.TODAY });
      });
      close(); EM.toast('Invite sent to ' + f.email.trim(), { sub: f.role + ' · ' + (f.role === 'Finance' ? 'All departments' : f.dept) });
    };
    return html`<div class="modal-bd col gap-12">
        ${h(EM.Field, { label: 'Full name', required: true, error: t.name && e.name }, html`<input class="input lg" value=${f.name} placeholder="For example: Farah Ismail" onInput=${set('name')} onBlur=${blur('name')} />`)}
        ${h(EM.Field, { label: 'Work email', required: true, error: t.email && e.email }, html`<input class="input lg" type="email" value=${f.email} placeholder="name@kopilane.sg" onInput=${set('email')} onBlur=${blur('email')} />`)}
        <div class="col gap-6"><span class="label">Role</span>
          <div class="ma-group">${ROLES.map((r) => html`<button type="button" key=${r.id} class=${EM.cx('ma-radio', f.role === r.id && 'on')} style="min-height:52px" aria-pressed=${f.role === r.id} onClick=${() => setF(Object.assign({}, f, { role: r.id }))}><span class="rd"></span><span class="col grow"><span>${r.id}</span><span class="tiny muted">${r.sub}</span></span></button>`)}</div></div>
        ${f.role !== 'Finance' && h(EM.Field, { label: 'Department' }, html`<select class="select lg" value=${f.dept} onChange=${set('dept')}>${DEPTS.map((d) => html`<option value=${d}>${d}</option>`)}</select>`)}
        ${limitOn && h(EM.Field, { label: 'Per-order limit', required: true, error: e.limit, hint: 'Orders above this need a manager\'s approval' }, html`<div class="prefix-wrap lg"><span>S$</span><input inputmode="numeric" value=${f.limit} onInput=${(ev) => setF(Object.assign({}, f, { limit: ev.target.value.replace(/\D/g, '') }))} /></div>`)}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${Object.keys(e).length > 0} onClick=${send}>${EM.icon('send', 18)}Send invite</button></div>`;
  }

  function MemberBody({ id, close }) {
    const s = EM.useStore();
    const m = s.team.find((x) => x.id === id);
    const [role, setRole] = useState(m ? m.role : 'Employee');
    const [limit, setLimit] = useState(m && m.limit ? String(m.limit) : '300');
    if (!m) return html`<div class="modal-bd">${h(EM.Empty, { title: 'Member removed' })}</div>`;
    const me = m.id === s.user.id;
    const limitErr = role === 'Employee' && !(Number(limit) >= 20 && Number(limit) <= 5000) ? 'Between S$20 and S$5,000' : null;
    const changed = role !== m.role || (role === 'Employee' && Number(limit) !== m.limit);
    const save = () => { EM.set(() => { m.role = role; m.limit = role === 'Employee' ? Number(limit) : null; }); close(); EM.toast(m.name + ' is now ' + (role === 'Admin' ? 'an ' : 'a ') + role); };
    const remove = async () => {
      if (!(await EM.confirm({ title: 'Remove ' + m.name + '?', message: 'They lose access to ' + s.company.short + ' right away. Their past orders stay in your history.', confirmLabel: 'Remove', danger: true }))) return;
      EM.set((st) => { st.team = st.team.filter((x) => x.id !== m.id); }); close(); EM.toast(m.name + ' removed from the team', { tone: 'info' });
    };
    return html`<div class="modal-bd col gap-14" style="gap:14px">
        <div class="row gap-12">${h(EM.Avatar, { name: m.name, size: 48, tone: me ? 'red' : undefined })}<div class="col gap-2 grow"><b class="h3">${m.name}${me ? ' (you)' : ''}</b><span class="tiny muted">${m.title || m.role} · ${m.dept}</span></div>${m.status === 'Invited' && h(EM.Pill, { tone: 'warn' }, 'Invited')}</div>
        <dl class="ma-kv">
          <dt>Email</dt><dd>${m.email}</dd>
          <dt>Mobile</dt><dd>${m.phone || 'Added when they accept'}</dd>
          <dt>Last active</dt><dd>${m.last}</dd>
          <dt>Orders this month</dt><dd>${m.orders}</dd>
        </dl>
        ${me ? h(EM.Note, { tone: 'neutral' }, 'You can\'t change your own role. Ask another admin.') : html`<div class="col gap-6"><span class="label">Role</span>
          <select class="select lg" value=${role} onChange=${(e) => setRole(e.target.value)} aria-label="Role">${ROLES.map((r) => html`<option value=${r.id}>${r.id} · ${r.sub}</option>`)}</select></div>
          ${role === 'Employee' && h(EM.Field, { label: 'Per-order limit', error: limitErr }, html`<div class="prefix-wrap lg"><span>S$</span><input inputmode="numeric" value=${limit} onInput=${(ev) => setLimit(ev.target.value.replace(/\D/g, ''))} /></div>`)}`}
        ${m.status === 'Invited' && html`<button type="button" class="btn btn-secondary" onClick=${() => { EM.set(() => { m.invited = EM.TODAY; }); EM.toast('Invite sent again', { sub: m.email }); }}>${EM.icon('send', 16)}Resend invite</button>`}
      </div>
      <div class="modal-ft">
        ${!me && html`<button type="button" class="btn btn-danger" onClick=${remove}>${m.status === 'Invited' ? 'Cancel invite' : 'Remove from team'}</button>`}
        ${me ? html`<button type="button" class="btn btn-primary" onClick=${() => close()}>Done</button>` : html`<button type="button" class="btn btn-primary" disabled=${!changed || !!limitErr} onClick=${save}>Save changes</button>`}
      </div>`;
  }

  function Team() {
    const s = EM.useStore();
    const [f, setF] = useState('all');
    const list = s.team.filter((m) => f === 'all' || (f === 'invited' ? m.status === 'Invited' : m.status !== 'Invited'));
    return html`<${EM.Screen} title="Team" sub=${s.company.name} back="/app/account" footer=${html`<button type="button" class="btn btn-primary btn-block" onClick=${() => EM.sheet({ title: 'Invite a teammate', render: (close) => h(InviteForm, { close }) })}>${EM.icon('user-plus', 18)}Invite teammate</button>`}>
      <div class="col gap-12">
        ${h(EM.Tabs, { kind: 'seg', block: true, value: f, onChange: setF, tabs: [{ id: 'all', label: 'All', count: s.team.length }, { id: 'active', label: 'Active' }, { id: 'invited', label: 'Invited', count: s.team.filter((m) => m.status === 'Invited').length }] })}
        <div class="ma-group">
          ${list.map((m) => html`<button type="button" key=${m.id} class="ma-row" onClick=${() => EM.sheet({ title: 'Team member', render: (close) => h(MemberBody, { id: m.id, close }) })}>
            ${h(EM.Avatar, { name: m.name, size: 40, tone: m.id === s.user.id ? 'red' : undefined })}
            <span class="col grow" style="min-width:0"><span class="row gap-6"><span style="font-weight:600" class="ellipsis">${m.name}${m.id === s.user.id ? ' (you)' : ''}</span></span>
              <span class="tiny muted ellipsis">${m.title || m.role} · ${m.dept}${m.limit ? ' · limit ' + fmt.money(m.limit, { dp: 0 }) : ''}</span></span>
            <span class="col" style="align-items:flex-end;gap:4px">${h(EM.Tag, { tone: roleTone(m.role) }, m.role)}${m.status === 'Invited' ? h(EM.Pill, { tone: 'warn' }, 'Invited') : html`<span class="micro muted">${m.last}</span>`}</span>
          </button>`)}
          ${list.length === 0 && h(EM.Empty, { icon: 'users', title: 'No one here', sub: 'Invite a teammate to share bookings and budgets.' })}
        </div>
        <div class="ma-card col gap-8"><span class="label">What each role can do</span>
          ${ROLES.map((r) => html`<div key=${r.id} class="row-t gap-8 small">${h(EM.Tag, { tone: roleTone(r.id) }, r.id)}<span class="muted">${r.sub}</span></div>`)}</div>
      </div>
    </${EM.Screen}>`;
  }

  /* ---------------------------------------------------------------- saved places */
  const KINDS = ['Pickup', 'Outlet', 'Supplier', 'Customer'];
  const PROTECTED = ['kitchen', 'raffles', 'tanjong'];
  function PlaceForm({ id, close }) {
    const s = EM.useStore();
    const p = id ? s.places.find((x) => x.id === id) : null;
    const m = p ? p.address.match(/^(.*), Singapore (\d{6})$/) : null;
    const [f, setF] = useState({ name: p ? p.name : '', kind: p ? p.kind : 'Outlet', line: m ? m[1] : p ? p.address : '', postal: m ? m[2] : '', area: p ? p.area : 'Bugis', contact: p ? p.contact : '', phone: p ? p.phone : '', notes: p ? p.notes : '' });
    const [t, setT] = useState({});
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    const blur = (k) => () => setT(Object.assign({}, t, { [k]: 1 }));
    const e = {};
    if (f.name.trim().length < 2) e.name = 'Give this place a name';
    else if (s.places.some((x) => x.id !== id && x.name.toLowerCase() === f.name.trim().toLowerCase())) e.name = 'You already have a place with this name';
    if (f.line.trim().length < 5) e.line = 'Enter the street address';
    if (!MA.validPostal(f.postal)) e.postal = 'Singapore postal codes have 6 digits';
    if (f.contact.trim().length < 2) e.contact = 'Who should the rider ask for?';
    if (!MA.validPhone(f.phone)) e.phone = 'Use a Singapore number, like +65 9123 4567';
    const ok = !Object.keys(e).length;
    const save = () => {
      const rec = { name: f.name.trim(), kind: f.kind, area: f.area, address: f.line.trim() + ', Singapore ' + f.postal.trim(), contact: f.contact.trim(), phone: MA.validPhone(f.phone), notes: f.notes.trim() };
      EM.set((st) => { if (p) Object.assign(st.places.find((x) => x.id === id), rec); else st.places.push(Object.assign({ id: EM.uid('pl-') }, rec)); });
      close(); EM.toast(p ? 'Place updated' : 'Place saved', { sub: rec.name });
    };
    const del = async () => {
      if (PROTECTED.includes(id)) { EM.toast('Used in your usual run', { tone: 'warn', sub: 'Central Kitchen, Raffles Place and Tanjong Pagar are in your saved route. Edit them instead.' }); return; }
      if (!(await EM.confirm({ title: 'Delete ' + p.name + '?', message: 'Past orders keep the address. It just won\'t be suggested when you book.', confirmLabel: 'Delete', danger: true }))) return;
      EM.set((st) => { st.places = st.places.filter((x) => x.id !== id); }); close(); EM.toast(p.name + ' deleted', { tone: 'info' });
    };
    const err = (k) => t[k] && e[k];
    return html`<div class="modal-bd col gap-12">
        ${h(EM.Field, { label: 'Name', required: true, error: err('name') }, html`<input class="input lg" value=${f.name} placeholder="For example: Bugis outlet" onInput=${set('name')} onBlur=${blur('name')} />`)}
        <div class="chips">${KINDS.map((k) => h(EM.Chip, { key: k, sm: true, on: f.kind === k, onClick: () => setF(Object.assign({}, f, { kind: k })) }, k))}</div>
        ${h(EM.Field, { label: 'Street address and unit', required: true, error: err('line') }, html`<input class="input lg" value=${f.line} placeholder="201 Victoria Street, #01-15" onInput=${set('line')} onBlur=${blur('line')} />`)}
        <div class="row-t gap-12">
          ${h(EM.Field, { label: 'Postal code', required: true, error: err('postal'), class: 'grow' }, html`<input class="input lg" inputmode="numeric" maxlength="6" value=${f.postal} placeholder="188067" onInput=${(ev) => setF(Object.assign({}, f, { postal: ev.target.value.replace(/\D/g, '').slice(0, 6) }))} onBlur=${blur('postal')} />`)}
          ${h(EM.Field, { label: 'Area', class: 'grow' }, html`<select class="select lg" value=${f.area} onChange=${set('area')}>${EM.geo.AREAS.slice().sort().map((a) => html`<option value=${a}>${a}</option>`)}</select>`)}
        </div>
        ${h(EM.Field, { label: 'Contact person', required: true, error: err('contact') }, html`<input class="input lg" value=${f.contact} onInput=${set('contact')} onBlur=${blur('contact')} />`)}
        ${h(EM.Field, { label: 'Contact mobile', required: true, error: err('phone') }, html`<input class="input lg" inputmode="tel" value=${f.phone} placeholder="+65 9123 4567" onInput=${set('phone')} onBlur=${blur('phone')} />`)}
        ${h(EM.Field, { label: 'Notes for the rider', optional: true }, html`<input class="input lg" value=${f.notes} placeholder="Loading bay, lift, opening hours" onInput=${set('notes')} />`)}
      </div>
      <div class="modal-ft">
        ${p && html`<button type="button" class="btn btn-danger" onClick=${del}>${EM.icon('trash-2', 18)}Delete place</button>`}
        <button type="button" class="btn btn-primary" disabled=${!ok} onClick=${save}>${p ? 'Save changes' : 'Save place'}</button>
      </div>`;
  }
  const placeSheet = (id) => EM.sheet({ title: id ? 'Edit place' : 'Add a place', render: (close) => h(PlaceForm, { id, close }) });

  function Places() {
    const s = EM.useStore();
    const [q, setQ] = useState('');
    const list = s.places.filter((p) => !q || (p.name + ' ' + p.address + ' ' + p.contact).toLowerCase().includes(q.toLowerCase()));
    return html`<${EM.Screen} title="Saved places" sub=${fmt.plural(s.places.length, 'place')} back="/app/account" footer=${html`<button type="button" class="btn btn-primary btn-block" onClick=${() => placeSheet(null)}>${EM.icon('plus', 18)}Add a place</button>`}>
      <div class="col gap-12">
        ${h(EM.Search, { value: q, onInput: setQ, placeholder: 'Search places' })}
        <div class="ma-group">
          ${list.map((p) => html`<button type="button" key=${p.id} class="ma-row" onClick=${() => placeSheet(p.id)}>
            <span class=${'pill nodot ' + (p.kind === 'Pickup' ? 'dark' : p.kind === 'Supplier' ? 'info' : 'neutral')} style="width:40px;height:40px;padding:0;justify-content:center;border-radius:10px">${EM.icon(p.kind === 'Pickup' ? 'warehouse' : p.kind === 'Supplier' ? 'factory' : p.kind === 'Customer' ? 'user' : 'store', 20)}</span>
            <span class="col grow" style="min-width:0"><span class="row gap-6"><span style="font-weight:600" class="ellipsis">${p.name}</span><span class="tag">${p.kind}</span></span>
              <span class="tiny muted ellipsis">${p.address}</span><span class="tiny muted ellipsis">${p.contact} · ${p.phone}</span></span>
            ${EM.icon('chevron-right', 18, { color: '#616161' })}
          </button>`)}
          ${list.length === 0 && h(EM.Empty, { icon: 'map-pin-off', title: 'No places match', sub: 'Try another name or add a new place.' })}
        </div>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/account', Account, { code: 'D06', title: 'Account', flow: 'account', surface: 'app' });
  EM.screen('/app/account/team', Team, { title: 'Team', flow: 'account', surface: 'app', hidden: true });
  EM.screen('/app/account/places', Places, { title: 'Saved places', flow: 'account', surface: 'app', hidden: true });
})();
