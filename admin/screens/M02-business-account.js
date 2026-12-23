/* M02 · Business account — company and verification, credit, orders, invoices, team, contract rates, KYC,
   notes and activity. Actions: credit limit, terms, hold / release / suspend, account manager, log a call, message. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const AD = window.AD;
  const AP = window.AP;
  const fmt = EM.fmt;

  const TERMS = ['Prepaid', 'Net 7', 'Net 15', 'Net 30', 'Net 45'];
  const APPROVERS = ['Michelle Tan, Finance lead', 'Felicia Ho, Finance analyst'];
  const sel = (opts, v) => opts.map((o) => { const val = o.value != null ? o.value : o; return html`<option key=${val} value=${val} selected=${val === v}>${o.label || o}</option>`; });

  /* ---------------------------------------------------------------- action modals */
  function CreditForm({ m, info, close }) {
    const [v, setV] = useState('');
    const [reason, setReason] = useState('');
    const [appr, setAppr] = useState('');
    const [ref, setRef] = useState('');
    const n = Number(String(v).replace(/[,\sS$]/g, ''));
    const needsFin = n > 20000 && n > m.creditLimit;
    const err = !v ? '' : !(n > 0) ? 'Enter an amount above S$0' : n > 500000 ? 'Limits above S$500,000 need a board credit memo' : n === m.creditLimit ? 'Enter a different limit' : '';
    const ok = v && !err && reason.trim().length >= 10 && (!needsFin || (appr && ref.trim().length >= 4));
    return html`<div class="modal-bd col gap-12">
        <div class="summary small"><div class="srow"><span>Current limit</span><span>${fmt.money(m.creditLimit)}</span></div><div class="srow"><span>Used</span><span>${fmt.money(m.creditUsed)} · ${AP.creditPct(m)}%</span></div>${v && !err ? html`<div class="srow sub"><span>Available after change</span><span>${fmt.money(n - m.creditUsed)}</span></div>` : null}</div>
        <${EM.Field} label="New credit limit" required error=${err}><div class="prefix-wrap"><span>S$</span><input inputmode="decimal" value=${v} onInput=${(e) => setV(e.target.value)} placeholder="25000" /></div></${EM.Field}>
        ${!err && v && n < m.creditUsed ? h(EM.Note, { tone: 'warn' }, 'Below current usage. New credit bookings are blocked until the balance falls under the limit.') : null}
        <${EM.Field} label="Reason and approval note" required hint="At least 10 characters · shown on the credit history"><textarea class="textarea" rows="3" value=${reason} onInput=${(e) => setReason(e.target.value)} placeholder="For example: 6 months paid on time, new outlet opening"></textarea></${EM.Field}>
        ${needsFin ? html`<div class="col gap-12" style="border:1px solid var(--line);border-radius:12px;padding:12px 14px">
          <span class="small strong row gap-6">${EM.icon('shield-check', 16)}Finance approval needed above S$20,000</span>
          <div class="g-2"><${EM.Field} label="Approved by" required><select class="select" value=${appr} onChange=${(e) => setAppr(e.target.value)}><option value="">Choose approver</option>${sel(APPROVERS, appr)}</select></${EM.Field}>
          <${EM.Field} label="Approval reference" required><input class="input" value=${ref} onInput=${(e) => setRef(e.target.value)} placeholder="FIN-CR-2026-118" /></${EM.Field}></div></div>` : null}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!ok} onClick=${() => {
          const from = m.creditLimit;
          AP.setMerchant(m.id, (x) => { x.creditLimit = n; });
          AP.updMx(m.id, 'creditLog', info.creditLog, (o, s) => { o.creditLog.unshift({ from, to: n, date: EM.TODAY, by: s.me.name, approver: needsFin ? appr + ' · ' + ref.trim() : 'Within ops authority', note: reason.trim() }); });
          AP.merchantAct(m.id, 'Credit limit changed ' + fmt.money(from) + ' → ' + fmt.money(n) + ' · ' + reason.trim());
          AD.log('Changed credit limit', m.id, fmt.money(from) + ' → ' + fmt.money(n) + (needsFin ? ' · approved by ' + appr.split(',')[0] : ''));
          close(); EM.toast('Credit limit updated', { sub: m.name + ' · ' + fmt.money(from) + ' → ' + fmt.money(n) });
        }}>Save limit</button></div>`;
  }
  function TermsForm({ m, close }) {
    const [t, setT] = useState('');
    const [when, setWhen] = useState('next');
    const [lim, setLim] = useState('');
    const [reason, setReason] = useState('');
    const toCredit = t && t !== 'Prepaid' && !(m.creditLimit > 0);
    const limN = Number(lim);
    const ok = t && t !== m.terms && reason.trim().length >= 5 && (!toCredit || (limN > 0 && limN <= 20000));
    return html`<div class="modal-bd col gap-12">
        <${EM.Field} label="Payment terms" required><select class="select" value=${t} onChange=${(e) => setT(e.target.value)}><option value="">Currently ${m.terms}</option>${sel(TERMS.filter((x) => x !== m.terms), t)}</select></${EM.Field}>
        ${toCredit ? html`<${EM.Field} label="Opening credit limit (S$)" required hint="Up to S$20,000 without Finance approval"><input class="input" inputmode="decimal" value=${lim} onInput=${(e) => setLim(e.target.value.replace(/[^\d.]/g, ''))} /></${EM.Field}>` : null}
        <div class="col gap-6"><span class="label">Takes effect</span><div class="row gap-6 wrap">${[['next', 'From the next statement (1 Dec)'], ['now', 'Immediately']].map(([k, l]) => html`<${EM.Chip} key=${k} sm on=${when === k} onClick=${() => setWhen(k)}>${l}</${EM.Chip}>`)}</div></div>
        <${EM.Field} label="Reason" required><textarea class="textarea" rows="2" value=${reason} onInput=${(e) => setReason(e.target.value)}></textarea></${EM.Field}>
        ${t === 'Prepaid' && m.creditUsed > 0 ? h(EM.Note, { tone: 'info' }, 'The outstanding ' + fmt.money(m.creditUsed) + ' is still billed on the next statement.') : null}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!ok} onClick=${() => {
          const from = m.terms;
          AP.setMerchant(m.id, (x) => { x.terms = t; if (toCredit) x.creditLimit = limN; if (t === 'Prepaid') x.creditLimit = 0; });
          AP.merchantAct(m.id, 'Payment terms ' + from + ' → ' + t + (when === 'next' ? ' from 1 Dec' : ' immediately') + ' · ' + reason.trim());
          AD.log('Changed payment terms', m.id, from + ' → ' + t);
          close(); EM.toast('Payment terms updated', { sub: from + ' → ' + t + (when === 'next' ? ' · from the next statement' : '') });
        }}>Save terms</button></div>`;
  }
  async function setStatus(m, to) {
    const cfg = {
      'On hold': { title: 'Put ' + m.name + ' on credit hold?', message: 'Credit bookings are blocked. Card bookings still work. The finance contact is emailed.', opts: ['Invoice overdue 30+ days', 'Credit limit exceeded', 'Disputed invoices under review', 'Requested by the merchant'], label: 'Put on hold', danger: true, log: 'Put merchant on credit hold' },
      Suspended: { title: 'Suspend ' + m.name + '?', message: 'All bookings are blocked and users cannot sign in to the business portal. Open orders continue.', opts: ['Fraud investigation', 'Terms of service breach', 'KYC documents invalid', 'Unpaid balance after final notice'], label: 'Suspend account', danger: true, log: 'Suspended merchant' },
      Active: { title: (m.status === 'Pending KYC' ? 'Activate ' : 'Reactivate ') + m.name + '?', message: m.status === 'On hold' ? 'Credit bookings are allowed again.' : m.status === 'Pending KYC' ? 'KYC is complete. The account can book with its payment terms.' : 'Users can sign in and book again.', opts: null, label: m.status === 'On hold' ? 'Release hold' : 'Activate', danger: false, log: m.status === 'On hold' ? 'Released credit hold' : m.status === 'Pending KYC' ? 'Activated merchant account' : 'Reactivated merchant' },
    }[to];
    const r = await EM.confirm({ title: cfg.title, message: cfg.message, input: cfg.opts ? { type: 'select', label: 'Reason', placeholder: 'Choose a reason', options: cfg.opts } : { label: 'Note', placeholder: 'For example: payment received', required: m.status !== 'Pending KYC' }, confirmLabel: cfg.label, danger: cfg.danger, confirmKind: cfg.danger ? undefined : 'ok' });
    if (r === false) return;
    const from = m.status;
    AP.setMerchant(m.id, (x) => { x.status = to; });
    AP.merchantAct(m.id, cfg.log + (r ? ' · ' + r : ''), cfg.danger ? 'danger' : 'ok');
    AD.log(cfg.log, m.id, from + ' → ' + to + (r ? ' · ' + r : ''));
    EM.toast(cfg.log, { tone: cfg.danger ? 'warn' : 'success', sub: m.name + (r ? ' · ' + r : '') });
  }
  function AMForm({ m, close }) {
    const s = EM.state();
    const [am, setAm] = useState('');
    const [review, setReview] = useState(EM.addDays(EM.TODAY, 60));
    const opts = s.staff.filter((x) => x.status === 'Active' && x.name !== m.accountManager && /Operations|Commercial|Finance/.test(x.team));
    return html`<div class="modal-bd col gap-12">
        <${EM.Field} label="Account manager" required><select class="select" value=${am} onChange=${(e) => setAm(e.target.value)}><option value="">Choose a person</option>${opts.map((x) => html`<option value=${x.name}>${x.name} · ${x.role}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Next account review" required><input class="input" type="date" value=${review} min=${EM.TODAY} onInput=${(e) => setReview(e.target.value)} /></${EM.Field}>
        <span class="tiny muted">The merchant admin is emailed an introduction.</span></div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!am || !review} onClick=${() => { const from = m.accountManager; AP.setMerchant(m.id, (x) => { x.accountManager = am; }); AP.updMx(m.id, 'review', null, (o) => { o.review = review; }); AP.merchantAct(m.id, 'Account manager ' + (from && from !== '—' ? from + ' → ' : '') + am); AD.log('Assigned account manager', m.id, am); close(); EM.toast(am + ' is now the account manager', { sub: 'Next review ' + fmt.dateMed(review) }); }}>Assign</button></div>`;
  }
  function CallForm({ m, info, close }) {
    const [who, setWho] = useState(info.team[0] ? info.team[0].name : m.contact);
    const [dir, setDir] = useState('Outbound');
    const [out, setOut] = useState('');
    const [mins, setMins] = useState('5');
    const [note, setNote] = useState('');
    const [follow, setFollow] = useState(false);
    const ok = out && Number(mins) >= 1 && Number(mins) <= 240 && note.trim().length >= 5;
    return html`<div class="modal-bd col gap-12">
        <div class="g-2"><${EM.Field} label="Contact"><select class="select" value=${who} onChange=${(e) => setWho(e.target.value)}>${sel(info.team.map((u) => u.name), who)}</select></${EM.Field}>
          <${EM.Field} label="Direction"><div class="row gap-6">${['Outbound', 'Inbound'].map((d) => html`<${EM.Chip} key=${d} sm on=${dir === d} onClick=${() => setDir(d)}>${d}</${EM.Chip}>`)}</div></${EM.Field}></div>
        <div class="g-2"><${EM.Field} label="Outcome" required><select class="select" value=${out} onChange=${(e) => setOut(e.target.value)}><option value="">Choose an outcome</option>${sel(['Spoke to contact', 'Left voicemail', 'No answer', 'Wrong number'], out)}</select></${EM.Field}>
          <${EM.Field} label="Duration (minutes)" required><input class="input" type="number" min="1" max="240" value=${mins} onInput=${(e) => setMins(e.target.value)} /></${EM.Field}></div>
        <${EM.Field} label="Notes" required><textarea class="textarea" rows="3" value=${note} onInput=${(e) => setNote(e.target.value)} placeholder="What was discussed?"></textarea></${EM.Field}>
        <label class="check-row small"><input type="checkbox" checked=${follow} onChange=${(e) => setFollow(e.target.checked)} />Remind me to follow up in 3 days</label></div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!ok} onClick=${() => { AP.merchantAct(m.id, 'Call logged · ' + dir.toLowerCase() + ' · ' + who + ' · ' + mins + ' min · ' + out + ' · ' + note.trim() + (follow ? ' · follow up ' + fmt.dateShort(EM.addDays(EM.TODAY, 3)) : '')); AD.log('Logged call', m.id, dir + ' · ' + who + ' · ' + out); close(); EM.toast('Call logged', { sub: who + ' · ' + out }); }}>Save call</button></div>`;
  }
  function RateForm({ m, info, close, edit }) {
    const [f, setF] = useState(edit || { name: '', scope: 'All vehicles', type: 'Discount %', value: '', from: EM.addDays(EM.TODAY, 1), to: '', note: '' });
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    const val = Number(f.value);
    const vErr = f.value === '' ? '' : f.type === 'Discount %' ? (!(val >= 1 && val <= 30) ? 'Discounts are 1% to 30%' : '') : f.type === 'Fixed price S$' ? (!(val >= 10 && val <= 3000) ? 'Enter S$10 to S$3,000' : '') : '';
    const dErr = f.to && f.from && EM.daysBetween(f.from, f.to) <= 0 ? 'End date must be after the start date' : '';
    const ok = f.name.trim().length >= 3 && (f.type === 'Waive CBD surcharge' || (f.value !== '' && !vErr)) && f.from && !dErr;
    return html`<div class="modal-bd col gap-12">
        <${EM.Field} label="Name" required><input class="input" value=${f.name} onInput=${set('name')} placeholder="For example: Volume discount" /></${EM.Field}>
        <div class="g-2"><${EM.Field} label="Applies to"><select class="select" value=${f.scope} onChange=${set('scope')}>${sel(['All vehicles'].concat(EM.VEHICLES.map((v) => AP.vehFull(v.id))), f.scope)}</select></${EM.Field}>
          <${EM.Field} label="Type"><select class="select" value=${f.type} onChange=${set('type')}>${sel(['Discount %', 'Fixed price S$', 'Waive CBD surcharge'], f.type)}</select></${EM.Field}></div>
        ${f.type !== 'Waive CBD surcharge' ? html`<${EM.Field} label=${f.type === 'Discount %' ? 'Discount (%)' : 'Fixed price (S$, before GST)'} required error=${vErr}><input class="input" inputmode="decimal" value=${f.value} onInput=${set('value')} /></${EM.Field}>` : null}
        <div class="g-2"><${EM.Field} label="Effective from" required><input class="input" type="date" value=${f.from} onInput=${set('from')} /></${EM.Field}>
          <${EM.Field} label="Until" optional error=${dErr}><input class="input" type="date" value=${f.to} onInput=${set('to')} /></${EM.Field}></div>
        <${EM.Field} label="Note" optional><input class="input" value=${f.note} onInput=${set('note')} placeholder="Shown to finance and the account manager" /></${EM.Field}>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!ok} onClick=${() => {
          const row = Object.assign({}, f, { value: f.type === 'Waive CBD surcharge' ? 3 : val, name: f.name.trim() });
          AP.updMx(m.id, 'rates', info.rates, (o) => { if (edit) o.rates = o.rates.map((x) => (x.id === edit.id ? row : x)); else { row.id = 'RT-' + (o.rates.length + 1) + EM.uid('').slice(0, 3); o.rates.unshift(row); } });
          AP.merchantAct(m.id, (edit ? 'Contract rate edited · ' : 'Contract rate added · ') + row.name + ' · ' + row.scope);
          AD.log(edit ? 'Edited contract rate' : 'Added contract rate', m.id, row.name + ' · ' + row.scope + ' · from ' + row.from);
          close(); EM.toast(edit ? 'Contract rate updated' : 'Contract rate added', { sub: row.name });
        }}>${edit ? 'Save changes' : 'Add rate'}</button></div>`;
  }
  function InviteUser({ m, info, close }) {
    const [f, setF] = useState({ name: '', email: '', role: 'Booker', dept: info.departments[0] });
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    const dom = AP.domain(m);
    const emailErr = f.email && !AP.validEmail(f.email) ? 'Enter a valid email' : f.email && info.team.some((u) => u.email === f.email.trim().toLowerCase()) ? 'Already a user' : '';
    const ok = f.name.trim().length >= 3 && AP.validEmail(f.email) && !emailErr;
    return html`<div class="modal-bd col gap-12">
        <${EM.Field} label="Full name" required><input class="input" value=${f.name} onInput=${set('name')} /></${EM.Field}>
        <${EM.Field} label="Work email" required error=${emailErr} hint=${'Usually @' + dom}><input class="input" type="email" value=${f.email} onInput=${set('email')} placeholder=${'name@' + dom} /></${EM.Field}>
        <div class="g-2"><${EM.Field} label="Role"><select class="select" value=${f.role} onChange=${set('role')}>${sel(['Admin', 'Manager', 'Booker', 'Finance'], f.role)}</select></${EM.Field}>
          <${EM.Field} label="Department"><select class="select" value=${f.dept} onChange=${set('dept')}>${sel(info.departments, f.dept)}</select></${EM.Field}></div>
        <span class="tiny muted">They must turn on two-factor authentication at first sign-in.</span></div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!ok} onClick=${() => { AP.updMx(m.id, 'team', info.team, (o) => { o.team.push({ name: f.name.trim(), email: f.email.trim().toLowerCase(), role: f.role, title: '', mfa: false, last: '—', dept: f.dept, status: 'Invited' }); }); AP.merchantAct(m.id, 'User invited · ' + f.name.trim() + ' · ' + f.role); AD.log('Invited merchant user', m.id, f.email.trim().toLowerCase() + ' · ' + f.role); close(); EM.toast('Invite sent', { sub: f.email.trim().toLowerCase() }); }}>Send invite</button></div>`;
  }

  /* ---------------------------------------------------------------- tabs */
  function Overview({ m, info, s, setTab }) {
    const pct = AP.creditPct(m);
    const avail = EM.round2(m.creditLimit - m.creditUsed);
    const orders = s.orders.filter((o) => o.merchantId === m.id).sort((a, b) => (b.date + b.created).localeCompare(a.date + a.created)).slice(0, 5);
    const managed = s.merchants.filter((x) => x.accountManager === m.accountManager && x.id !== m.id);
    const reviewDate = AP.mx(m.id).review || info.nextReview;
    const acra = info.kyc.find((k) => k.key === 'acra');
    const toggleRem = (k) => AP.updMx(m.id, 'reminders', info.reminders, (o) => { o.reminders = Object.assign({}, o.reminders, { [k]: !o.reminders[k] }); });
    const last = info.creditLog[0];
    return html`<div class="row-t wrap gap-24" style="align-items:flex-start">
      <div class="col gap-24" style="flex:2 1 560px;min-width:0">
        <${AP.Card} title="Company and verification" right=${m.status === 'Pending KYC' ? h(EM.Pill, { tone: 'warn' }, 'ACRA check pending review') : h(EM.Pill, { tone: 'ok' }, 'ACRA check passed')}>
          <dl class="g-2" style="gap:16px 20px">
            <div class="col gap-2"><dt class="tiny muted strong">UEN</dt><dd class="strong" style="margin:0">${m.uen}</dd></div>
            <div class="col gap-2"><dt class="tiny muted strong">ACRA record</dt><dd class="strong" style="margin:0">${m.status === 'Pending KYC' ? 'Lookup returned · awaiting review' : 'Live company · name and UEN match'}</dd><dd class="tiny muted" style="margin:0">${m.status === 'Pending KYC' ? 'Submitted ' + fmt.dateMed(m.since) : 'Verified ' + fmt.dateMed(acra.date) + ' · reviewed by ' + (m.accountManager !== '—' ? m.accountManager : 'Grace Lim')}</dd></div>
            <div class="col gap-2"><dt class="tiny muted strong">Registered address</dt><dd class="strong" style="margin:0">${info.address}</dd></div>
            <div class="col gap-2"><dt class="tiny muted strong">Departments</dt><dd class="strong" style="margin:0">${info.departments.join(' · ')}</dd></div>
            <div class="col gap-2"><dt class="tiny muted strong">Main contact</dt><dd class="strong" style="margin:0">${m.contact}</dd><dd class="tiny muted" style="margin:0">${m.email} · ${m.phone}</dd></div>
            <div class="col gap-2"><dt class="tiny muted strong">Industry</dt><dd class="strong" style="margin:0">${m.industry} · ${m.area} (${m.zone})</dd></div>
          </dl>
          <div class="row gap-12 wrap" style="border:1px solid var(--line);border-radius:12px;padding:12px 14px">
            <span class="list-row" style="border:0;padding:0;min-height:0;width:auto;flex:1 1 240px"><span class="ico">${EM.icon('file-text', 18)}</span><span class="col gap-2"><b class="small">${acra.name.replace(' (bizfile)', '')}</b><span class="tiny muted">${acra.meta} · uploaded ${fmt.dateMed(acra.date)} by ${acra.by}</span></span></span>
            <button type="button" class="btn btn-secondary btn-sm" onClick=${() => AP.viewDoc({ name: acra.name, kind: 'paper', source: acra.meta, check: acra.check }, { seed: 2 })}>View document</button>
          </div>
        </${AP.Card}>
        <${AP.Card} title="Deliveries this month" sub=${'1–10 Nov · ' + fmt.plural(m.ordersMTD, 'delivery', 'deliveries') + ' · ' + fmt.money(m.gmvMTD)}>
          ${h(EM.BarChart, { data: info.days.map((d, i) => ({ label: fmt.dateShort(d).replace(' Nov', ''), value: info.byDay[i], color: i === 9 ? '#9E9E9E' : undefined })), height: 190, valueLabel: 'max', ariaLabel: 'Deliveries per day this month' })}
          <span class="tiny muted">Today (grey) is still in progress.</span>
        </${AP.Card}>
        <${AP.Card} flush title="Recent orders" sub=${fmt.plural(m.ordersMTD, 'order') + ' this month'} right=${html`<button type="button" class="btn btn-link btn-sm" onClick=${() => setTab('orders')}>All orders ${EM.icon('arrow-right', 14)}</button>`}>
          ${orders.length === 0 ? h(EM.Empty, { icon: 'package', title: 'No orders today', sub: m.ordersMTD ? 'Earlier orders are in Orders search.' : 'This account has not booked yet.' }) : html`<div class="table-wrap"><table class="table">
            <thead><tr><th>Order</th><th>Booked</th><th>Route and vehicle</th><th>Status</th><th class="num">Total</th></tr></thead>
            <tbody>${orders.map((o) => html`<tr key=${o.id} class="click" tabindex="0" onClick=${() => EM.go('/orders/' + o.id)} onKeyDown=${(e) => e.key === 'Enter' && EM.go('/orders/' + o.id)}>
              <td><a class="ref" href=${'#/orders/' + o.id}>${o.id}</a></td><td class="nowrap">${o.date === EM.TODAY ? 'Today' : fmt.dayShort(o.date)} ${o.created}</td>
              <td><div class="col gap-2"><span >${o.pickup.name.split(' · ')[0]} → ${o.stops.length > 1 ? o.stops.length + ' stops' : o.stops[0].name}</span><span class="sub">${AP.vehName(o.vehicle)}${o.riderId ? ' · ' + AD.riderName(o.riderId) : ''}</span></div></td>
              <td>${h(EM.Status, { s: o.status })}</td><td class="num">${fmt.money(o.total)}</td></tr>`)}</tbody></table></div>`}
        </${AP.Card}>
      </div>
      <div class="col gap-24" style="flex:1 1 320px;min-width:0;max-width:460px">
        <${AP.Card} title="Credit" right=${html`<span class="tiny muted">${m.terms === 'Prepaid' ? 'Prepaid · card at booking' : m.terms + ' · monthly statement'}</span>`}>
          ${m.creditLimit > 0 ? html`
            <div class="row between"><span class="small strong">Credit limit</span><span class="sora strong" style="font-size:22px" id="credit-limit">${fmt.money(m.creditLimit)}</span></div>
            ${h(EM.Progress, { value: Math.min(100, pct), tone: pct > 100 ? 'danger' : pct >= 90 ? 'warn' : undefined, label: 'Credit used' })}
            <div class="row between tiny muted"><span>${fmt.money(m.creditUsed)} used · ${pct}%</span><span>${fmt.money(m.creditLimit)}</span></div>
            <div class="g-2" style="gap:10px">
              <div class="summary" style="gap:2px"><span class="tiny muted strong">Available</span><b class="sora" style="font-size:17px">${fmt.money(Math.max(0, avail))}</b>${avail < 0 ? html`<span class="tiny t-danger strong">${fmt.money(-avail)} over limit</span>` : null}</div>
              <div class="summary" style="gap:2px"><span class="tiny muted strong">Overdue</span><b class="sora" style="font-size:17px">${fmt.money(info.overdue)}</b><span class=${'tiny strong ' + (info.overdue ? 't-danger' : 't-ok')}>${info.overdue ? 'Reminders sent' : 'Nothing overdue'}</span></div>
            </div>
            <div class="col gap-2 small"><div class="row between"><span class="muted">Billed, unpaid</span><b class="tnum">${fmt.money(info.billedUnpaid)}</b></div><div class="row between"><span class="muted">Unbilled this month</span><b class="tnum">${fmt.money(info.unbilled)}</b></div></div>
            <fieldset class="col gap-8" style="border:0;padding:0;margin:0"><legend class="label" style="margin-bottom:8px">Payment reminders</legend>
              <div class="g-2" style="gap:8px">${[['before', '7 days before due'], ['due', 'On the due date'], ['after', '7 and 14 days overdue'], ['hold', 'Hold at 30 days overdue']].map(([k, l]) => html`<label key=${k} class="check-row small"><input type="checkbox" checked=${!!info.reminders[k]} onChange=${() => toggleRem(k)} />${l}</label>`)}</div>
              <span class="tiny muted">Sent to ${(info.team.find((u) => u.role === 'Finance') || info.team[0] || {}).name} (Finance), copy to ${m.contact}</span></fieldset>
            <button type="button" class="btn btn-secondary btn-block" onClick=${() => EM.modal({ title: 'Change credit limit', sub: m.name, render: (close) => h(CreditForm, { m, info, close }) })}>Request limit change</button>
            <span class="tiny muted row gap-6">${EM.icon('info', 13)}Increases above S$20,000 need Finance approval</span>
            ${last ? html`<div class="col gap-2" style="border-top:1px solid var(--line);padding-top:10px"><span class="tiny muted strong">Last limit change</span><b class="small">${fmt.money(last.from)} → ${fmt.money(last.to)} on ${fmt.dateMed(last.date)}</b><span class="tiny muted">Requested by ${last.by} · ${/authority/.test(last.approver) ? 'within ops authority' : 'approved by ' + last.approver}</span></div>` : null}`
          : html`<p class="small muted">No credit line. ${m.name} pays by card when booking.</p>
            <button type="button" class="btn btn-secondary btn-block" onClick=${() => EM.modal({ title: 'Change payment terms', sub: m.name, size: 'sm', render: (close) => h(TermsForm, { m, close }) })}>Offer credit terms</button>`}
        </${AP.Card}>
        <${AP.Card} title="Account manager" right=${html`<button type="button" class="btn btn-link btn-sm" onClick=${() => EM.modal({ title: 'Assign account manager', sub: m.name, size: 'sm', render: (close) => h(AMForm, { m, close }) })}>Change</button>`}>
          ${m.accountManager && m.accountManager !== '—' ? html`<div class="row gap-10"><${EM.Avatar} name=${m.accountManager} size=${40} /><div class="col gap-2"><b class="small">${m.accountManager}</b><span class="tiny muted">${managed.length ? 'Also manages ' + managed[0].name + (managed.length > 1 ? ' and ' + (managed.length - 1) + ' more' : '') : 'Account manager'}</span></div></div>
            <div class="summary row between" style="flex-direction:row"><span class="small muted">Next review</span><b class="small">${fmt.date(reviewDate)}</b></div>` : html`<p class="small muted">Unassigned. Starter accounts are served by the support team.</p>`}
        </${AP.Card}>
        <${AP.Card} title="API keys and webhooks">
          ${info.api.sandbox ? html`<div class="row gap-10" style="border:1px solid var(--line);border-radius:12px;padding:12px 14px">${EM.icon('key-round', 18)}<div class="col gap-2"><span class="row gap-6"><b class="small mono">${info.api.sandbox}</b>${h(EM.Pill, { tone: 'neutral' }, 'Sandbox')}</span><span class="tiny muted">Created ${fmt.dateMed(info.api.created)} by ${info.api.createdBy} · last used ${fmt.dateMed(info.api.lastUsed)}</span></div></div>` : html`<p class="small muted">No API keys yet.</p>`}
          <dl class="kv"><dt>Live keys</dt><dd>${info.api.live ? html`<span class="mono">${info.api.live}</span>` : info.api.requested ? 'Requested · waiting for Super admin' : 'None'}</dd><dt>Webhooks</dt><dd>${info.api.webhooks || 'None'}</dd></dl>
          ${!info.api.live && html`<button type="button" class="btn btn-secondary btn-block" disabled=${info.api.requested || m.status !== 'Active'} onClick=${() => { AP.updMx(m.id, 'api', info.api, (o) => { o.api = Object.assign({}, o.api, { requested: true }); }); AP.merchantAct(m.id, 'Live API access requested'); AD.log('Requested live API access', m.id); EM.toast('Request sent to Super admin', { tone: 'info', sub: 'Sarah Chua approves live keys' }); }}>${info.api.requested ? 'Live access requested' : 'Enable live API access'}</button>
            <span class="tiny muted">Live keys are issued after a Super admin approves the request.</span>`}
        </${AP.Card}>
        <${AP.Card} title="Blacklist" sub=${info.blacklist.length + (info.blacklist.length === 1 ? ' entry' : ' entries') + ' · block a phone, device, card or address'}>
          ${info.blacklist.map((b, i) => html`<div key=${i} class="row between gap-8 small" style="padding:6px 0;border-bottom:1px solid var(--line-soft)"><span><b>${b.type}</b> · ${b.value}<span class="tiny muted"> · ${b.reason}</span></span>
            <button type="button" class="btn btn-ghost btn-xs" onClick=${() => { AP.updMx(m.id, 'blacklist', info.blacklist, (o) => { o.blacklist = o.blacklist.filter((_, j) => j !== i); }); AP.merchantAct(m.id, 'Blacklist entry removed · ' + b.type); EM.toast('Entry removed', { tone: 'info' }); }}>Remove</button></div>`)}
          <button type="button" class="btn btn-secondary btn-sm" style="align-self:flex-start" onClick=${() => EM.modal({ title: 'Add blacklist entry', sub: m.name, size: 'sm', render: (close) => h(BlacklistForm, { m, info, close }) })}>${EM.icon('plus', 16)}Add entry</button>
        </${AP.Card}>
      </div>
    </div>`;
  }
  function BlacklistForm({ m, info, close }) {
    const [type, setType] = useState('Phone');
    const [value, setValue] = useState('');
    const [reason, setReason] = useState('');
    const err = value && type === 'Phone' && !AP.validSgPhone(value) ? 'Enter an 8-digit Singapore number' : '';
    const ok = value.trim().length >= 4 && !err && reason;
    return html`<div class="modal-bd col gap-12">
        <${EM.Field} label="Type"><div class="row gap-6 wrap">${['Phone', 'Device', 'Card', 'Address'].map((t) => html`<${EM.Chip} key=${t} sm on=${type === t} onClick=${() => { setType(t); setValue(''); }}>${t}</${EM.Chip}>`)}</div></${EM.Field}>
        <${EM.Field} label=${type === 'Card' ? 'Last 4 digits and expiry' : type} required error=${err}><input class="input" value=${value} onInput=${(e) => setValue(e.target.value)} placeholder=${{ Phone: '9123 4567', Device: 'Device ID', Card: '4242 · 08/28', Address: 'Block, street, unit' }[type]} /></${EM.Field}>
        <${EM.Field} label="Reason" required><select class="select" value=${reason} onChange=${(e) => setReason(e.target.value)}><option value="">Choose a reason</option>${sel(['Abusive to riders', 'Chargeback fraud', 'Fake bookings', 'Requested by merchant'], reason)}</select></${EM.Field}></div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-danger-solid" disabled=${!ok} onClick=${() => { const v = type === 'Phone' ? AP.fmtSgPhone(value) : value.trim(); AP.updMx(m.id, 'blacklist', info.blacklist, (o) => { o.blacklist = o.blacklist.concat([{ type, value: v, reason, date: EM.TODAY }]); }); AP.merchantAct(m.id, 'Blacklisted ' + type.toLowerCase() + ' ' + v + ' · ' + reason, 'danger'); AD.log('Added blacklist entry', m.id, type + ' · ' + reason); close(); EM.toast('Added to blacklist', { tone: 'warn', sub: type + ' · ' + v }); }}>Add to blacklist</button></div>`;
  }

  function Orders({ m, s }) {
    const rows = s.orders.filter((o) => o.merchantId === m.id);
    const cols = [
      { key: 'id', label: 'Order', render: (o) => html`<a class="ref" href=${'#/orders/' + o.id}>${o.id}</a>` },
      { key: 'createdMins', label: 'Booked', render: (o) => html`<span class="nowrap">${o.date === EM.TODAY ? 'Today' : fmt.dayShort(o.date)} ${o.created}</span>` },
      { key: 'bookedBy', label: 'Booked by', render: (o) => html`<div class="col gap-2"><span class="nowrap">${o.bookedBy}</span>${o.department ? html`<span class="sub">${o.department}${o.reference ? ' · ' + o.reference : ''}</span>` : null}</div>` },
      { key: 'route', label: 'Route', sort: false, render: (o) => html`<div class="col gap-2"><span class="nowrap">${o.pickup.name.split(' · ')[0]} → ${o.stops.length > 1 ? o.stops.length + ' stops' : o.stops[0].name}</span><span class="sub nowrap">${fmt.km(o.km)}</span></div>` },
      { key: 'vehicle', label: 'Vehicle and rider', render: (o) => html`<div class="col gap-2"><span class="nowrap">${AP.vehName(o.vehicle)}</span><span class="sub nowrap">${o.riderId ? html`<a href=${'#/riders/' + o.riderId}>${AD.riderName(o.riderId)}</a>` : 'Not matched yet'}</span></div>` },
      { key: 'status', label: 'Status', render: (o) => h(EM.Status, { s: o.status }) },
      { key: 'total', label: 'Total', num: true, render: (o) => fmt.money(o.total) },
    ];
    return html`<${EM.DataTable} title="Orders" sub=${'Today and recent · ' + fmt.plural(m.ordersMTD, 'order') + ' this month · ' + fmt.money(m.gmvMTD)} columns=${cols} rows=${rows} pageSize=${10} initialSort=${{ key: 'createdMins', dir: 'desc' }}
      search=${{ placeholder: 'Order, booker or reference', keys: ['id', 'bookedBy', 'reference', 'department'] }} filters=${[{ key: 'status', label: 'Status', options: Array.from(new Set(rows.map((o) => o.status))) }]}
      onRowClick=${(o) => EM.go('/orders/' + o.id)} empty="No orders for this account today"
      headerRight=${html`<a class="btn btn-secondary btn-sm" href=${'#/orders?q=' + encodeURIComponent(m.name)}>Open in Orders ${EM.icon('arrow-right', 14)}</a>`} />`;
  }

  function Invoices({ m, info }) {
    const remind = (iv) => { AP.updMx(m.id, 'invoiceState', {}, (o) => { o.invoiceState = Object.assign({}, o.invoiceState, { [iv.id]: Object.assign({}, (o.invoiceState || {})[iv.id], { reminded: EM.TODAY }) }); }); AP.merchantAct(m.id, 'Payment reminder sent · ' + iv.id); AD.log('Sent invoice reminder', iv.id, m.name); EM.toast('Reminder sent', { tone: 'info', sub: iv.id + ' · ' + fmt.money(iv.amount) }); };
    const stLabel = (iv) => (iv.status === 'Paid' ? 'Paid ' + fmt.dateShort(iv.paid) : iv.status === 'Overdue' ? 'Overdue · ' + EM.daysBetween(iv.due, EM.TODAY) + ' days' : 'Unpaid · due in ' + EM.daysBetween(EM.TODAY, iv.due) + ' days');
    return html`<div class="col gap-16">
      ${info.credit && html`<div class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))">
        <${EM.Kpi} label="Unbilled, November" value=${fmt.money(info.unbilled)} sub="Statement issued 1 Dec 2026" />
        <${EM.Kpi} label="Billed, unpaid" value=${fmt.money(info.billedUnpaid)} sub=${info.invoices.filter((i) => i.status !== 'Paid').map((i) => i.id).join(', ') || 'Nothing outstanding'} />
        <${EM.Kpi} label="Overdue" value=${fmt.money(info.overdue)} sub=${info.overdue ? 'Reminders at 7 and 14 days overdue' : 'Nothing overdue'} />
        <${EM.Kpi} label="Average days to pay" value=${info.kopi ? '27 d' : (22 + (parseInt(m.id.slice(2), 10) % 15)) + ' d'} sub="Last 6 invoices" />
      </div>`}
      <${AP.Card} flush title="Invoices" sub=${info.credit ? 'Monthly statements · ' + m.terms : 'Prepaid account · card receipts are emailed per order'} right=${html`<a class="btn btn-secondary btn-sm" href="#/finance/invoices">All invoices ${EM.icon('arrow-right', 14)}</a>`}>
        ${info.invoices.length === 0 ? h(EM.Empty, { icon: 'receipt', title: 'No invoices', sub: 'Prepaid and card accounts pay at booking.' }) : html`<div class="table-wrap"><table class="table">
          <thead><tr><th>Invoice</th><th>Period</th><th>Issued</th><th>Due</th><th class="num">Orders</th><th class="num">Amount</th><th>Status</th><th class="num">Actions</th></tr></thead>
          <tbody>${info.invoices.map((iv) => html`<tr key=${iv.id}>
            <td><a class="ref nowrap" href=${'#/finance/invoices?q=' + iv.id}>${iv.id}</a></td><td class="nowrap">${iv.month}</td><td class="nowrap">${fmt.date(iv.issued)}</td><td class="nowrap">${fmt.date(iv.due)}</td>
            <td class="num">${iv.orders}</td><td class="num strong">${fmt.money(iv.amount)}</td>
            <td><div class="col gap-2" style="align-items:flex-start">${h(EM.Pill, { tone: iv.status === 'Paid' ? 'ok' : iv.status === 'Overdue' ? 'danger' : 'warn' }, stLabel(iv))}${iv.reminded ? html`<span class="sub">Reminder sent ${fmt.dateShort(iv.reminded)}</span>` : null}</div></td>
            <td class="num"><div class="row gap-4" style="justify-content:flex-end">
              <button type="button" class="btn btn-ghost btn-xs btn-icon" aria-label=${'Download ' + iv.id} title="Download PDF" onClick=${() => AP.download(iv.id + '.pdf', 'EasyMove tax invoice ' + iv.id + ' (demo) · ' + m.name + ' · ' + fmt.money(iv.amount), 'application/pdf')}>${EM.icon('download', 15)}</button>
              ${iv.status !== 'Paid' && html`<button type="button" class="btn btn-secondary btn-xs" onClick=${() => remind(iv)}>Send reminder</button>`}
            </div></td></tr>`)}</tbody></table></div>`}
      </${AP.Card}>
    </div>`;
  }

  function Team({ m, info }) {
    const upd = (i, fn, msg) => { AP.updMx(m.id, 'team', info.team, (o) => { o.team = o.team.map((u, j) => (j === i ? fn(Object.assign({}, u)) : u)); }); AP.merchantAct(m.id, msg); AD.log('Updated merchant user', m.id, msg); EM.toast(msg, { tone: 'info' }); };
    const remove = async (i, u) => { const ok = await EM.confirm({ title: 'Remove ' + u.name + '?', message: 'They lose access to the business portal straight away. Their past bookings stay on the account.', confirmLabel: 'Remove user', danger: true }); if (!ok) return; AP.updMx(m.id, 'team', info.team, (o) => { o.team = o.team.filter((_, j) => j !== i); }); AP.merchantAct(m.id, 'User removed · ' + u.name, 'danger'); AD.log('Removed merchant user', m.id, u.email); EM.toast(u.name + ' removed', { tone: 'warn' }); };
    const mfaAll = info.team.every((u) => u.mfa);
    return html`<${AP.Card} flush title="Team" sub=${fmt.plural(info.team.length, 'user') + (mfaAll ? ' · all sign in with two-factor authentication' : ' · ' + info.team.filter((u) => !u.mfa).length + ' without two-factor authentication')}
      right=${html`<button type="button" class="btn btn-primary btn-sm" onClick=${() => EM.modal({ title: 'Invite a user', sub: m.name, size: 'sm', render: (close) => h(InviteUser, { m, info, close }) })}>${EM.icon('user-plus', 16)}Invite user</button>`}>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>User</th><th>Role</th><th>Department</th><th>MFA</th><th>Last active</th><th class="num">Actions</th></tr></thead>
        <tbody>${info.team.map((u, i) => html`<tr key=${u.email}>
          <td><div class="row gap-10"><${EM.Avatar} name=${u.name} size=${32} /><div class="col gap-2"><b class="small">${u.name}</b><span class="sub">${u.email}</span></div></div></td>
          <td><div class="col gap-2"><span>${u.role}</span>${u.title ? html`<span class="sub">${u.title}</span>` : null}</div></td>
          <td>${u.dept}</td>
          <td>${u.status === 'Invited' ? h(EM.Pill, { tone: 'info' }, 'Invited') : h(EM.Pill, { tone: u.mfa ? 'ok' : 'warn' }, u.mfa ? 'MFA on' : 'MFA off')}</td>
          <td class="nowrap">${u.last}</td>
          <td class="num">${h(EM.Menu, { align: 'right', width: 200, ariaLabel: 'Actions for ' + u.name, trigger: (t, o) => html`<button type="button" class="btn btn-ghost btn-xs btn-icon" aria-label=${'Actions for ' + u.name} aria-expanded=${o} onClick=${t}>${EM.icon('ellipsis', 16)}</button>`, items: [
            { header: 'Change role' },
            ...['Admin', 'Manager', 'Booker', 'Finance'].filter((r) => r !== u.role).map((r) => ({ label: 'Make ' + r, icon: 'user-cog', onClick: () => upd(i, (x) => Object.assign(x, { role: r }), u.name + ' is now ' + r) })),
            '-',
            u.status === 'Invited' ? { label: 'Resend invite', icon: 'send', onClick: () => { AP.merchantAct(m.id, 'Invite resent · ' + u.email); EM.toast('Invite resent', { tone: 'info', sub: u.email }); } } : { label: 'Reset two-factor', icon: 'shield', onClick: () => upd(i, (x) => Object.assign(x, { mfa: false }), 'Two-factor reset for ' + u.name) },
            { label: 'Remove user', icon: 'user-x', danger: true, onClick: () => remove(i, u) },
          ] })}</td></tr>`)}</tbody>
      </table></div>
    </${AP.Card}>`;
  }

  function Pricing({ m, info }) {
    const remove = async (rt) => { const ok = await EM.confirm({ title: 'Remove ' + rt.name + '?', message: 'Bookings from now on use the public rate card for this scope.', confirmLabel: 'Remove rate', danger: true }); if (!ok) return; AP.updMx(m.id, 'rates', info.rates, (o) => { o.rates = o.rates.filter((x) => x.id !== rt.id); }); AP.merchantAct(m.id, 'Contract rate removed · ' + rt.name); AD.log('Removed contract rate', m.id, rt.name); EM.toast('Contract rate removed', { tone: 'info' }); };
    const valueOf = (rt) => (rt.type === 'Discount %' ? rt.value + '% off' : rt.type === 'Fixed price S$' ? fmt.money(rt.value) + ' fixed' : 'CBD surcharge waived');
    return html`<div class="col gap-24">
      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${AP.Card} title="Rate card" style="flex:1 1 320px" right=${h(EM.Pill, { tone: 'ok' }, 'Public v12')}>
          <p class="small">${m.name} books at public rate card v12 unless a contract rate below applies. Quotes always show the final price before booking.</p>
          <div class="row gap-12 wrap"><a class="small strong row gap-4" href="#/pricing/rate-cards">View rate card v12 ${EM.icon('arrow-right', 14)}</a><a class="small strong row gap-4" href="#/pricing/simulator">Quote simulator ${EM.icon('arrow-right', 14)}</a></div>
        </${AP.Card}>
        <${AP.Card} title="Example: Covered 9ft, 14.2 km, 2 stops, CBD, 1 helper" style="flex:1 1 360px">
          ${(() => { const q = EM.quote({ vehicle: 'cov9', km: 14.2, drops: 2, cbd: true, helpers: 1 }); const act = info.rates.find((rt) => AP.rateStatus(rt).label === 'Active' && rt.type === 'Discount %' && (rt.scope === 'All vehicles' || rt.scope === AP.vehFull('cov9'))); const disc = act ? EM.round2((q.fare * act.value) / 100) : 0;
            return h(EM.Summary, { rows: [['Public fare', fmt.money(q.fare)], act ? [act.name + ' (' + act.value + '%)', fmt.money(-disc)] : ['Contract discount', 'None active today'], ['Platform fee and GST', fmt.money(q.fee + q.gst)]], total: ['This account pays', fmt.money(EM.round2(q.total - disc))] }); })()}
        </${AP.Card}>
      </div>
      <${AP.Card} flush title="Contract rates" sub="Discounts, fixed zone-to-zone prices and waived surcharges with effective dates"
        right=${html`<div class="row gap-8">${h(EM.Pill, { tone: 'neutral' }, 'Phase 2 preview')}<button type="button" class="btn btn-primary btn-sm" onClick=${() => EM.modal({ title: 'Add a contract rate', sub: m.name, render: (close) => h(RateForm, { m, info, close }) })}>${EM.icon('plus', 16)}Add rate</button></div>`}>
        ${info.rates.length === 0 ? h(EM.Empty, { icon: 'tag', title: 'No contract rates', sub: 'This account uses the public rate card.' }) : html`<div class="table-wrap"><table class="table">
          <thead><tr><th>Name</th><th>Applies to</th><th>Value</th><th>Effective</th><th>Status</th><th class="num">Actions</th></tr></thead>
          <tbody>${info.rates.map((rt) => { const st = AP.rateStatus(rt); return html`<tr key=${rt.id}>
            <td><div class="col gap-2"><b class="small">${rt.name}</b>${rt.note ? html`<span class="sub">${rt.note}</span>` : null}</div></td><td>${rt.scope}</td><td class="strong nowrap">${valueOf(rt)}</td>
            <td class="nowrap">${fmt.dateMed(rt.from)} – ${rt.to ? fmt.dateMed(rt.to) : 'no end date'}</td><td>${h(EM.Pill, { tone: st.tone }, st.label)}</td>
            <td class="num"><div class="row gap-4" style="justify-content:flex-end"><button type="button" class="btn btn-ghost btn-xs" onClick=${() => EM.modal({ title: 'Edit contract rate', sub: m.name, render: (close) => h(RateForm, { m, info, close, edit: Object.assign({}, rt, { value: String(rt.value), to: rt.to || '', note: rt.note || '' }) }) })}>Edit</button><button type="button" class="btn btn-ghost btn-xs" onClick=${() => remove(rt)}>Remove</button></div></td></tr>`; })}</tbody></table></div>`}
      </${AP.Card}>
    </div>`;
  }

  function Kyc({ m, info }) {
    const setDoc = (key, status, extra) => AP.updMx(m.id, 'kyc', info.kyc, (o) => { o.kyc = o.kyc.map((d) => (d.key === key ? Object.assign({}, d, { status }, extra || {}) : d)); });
    const verify = (d) => { setDoc(d.key, 'Verified', { check: d.check.replace(/to be matched.*/, 'matches ACRA') }); AP.merchantAct(m.id, d.name + ' verified', 'ok'); AD.log('Verified KYC document', m.id, d.name); EM.toast(d.name + ' verified'); };
    const reject = async (d) => { const r = await EM.confirm({ title: 'Reject ' + d.name.toLowerCase() + '?', message: m.contact + ' is asked to upload a new copy.', input: { type: 'select', label: 'Reason', options: ['Name does not match ACRA', 'Document unreadable', 'Document older than 3 months', 'Director not listed on ACRA'] }, confirmLabel: 'Reject document', danger: true }); if (!r) return; setDoc(d.key, 'Rejected', { reason: r }); AP.merchantAct(m.id, d.name + ' rejected · ' + r, 'danger'); AD.log('Rejected KYC document', m.id, d.name + ' · ' + r); EM.toast('Document rejected', { tone: 'warn', sub: r }); };
    const allOk = info.kyc.every((d) => d.status === 'Verified');
    return html`<div class="col gap-16">
      ${m.status === 'Pending KYC' && h(EM.Note, { tone: allOk ? 'ok' : 'warn', title: allOk ? 'All documents verified' : 'Verification in progress' }, allOk ? 'Activate the account so ' + m.contact + ' can start booking.' : 'Verify each document against the ACRA record before activating the account.')}
      <${AP.Card} flush title="KYC documents" sub="ACRA bizfile, director identity, address and credit paperwork"
        right=${html`<div class="row gap-8"><button type="button" class="btn btn-secondary btn-sm" onClick=${() => { AP.merchantAct(m.id, 'ACRA check re-run · live company, name and UEN match'); AD.log('Re-ran ACRA check', m.id, m.uen); EM.toast('ACRA check passed', { sub: 'UEN ' + m.uen + ' · live company · name matches' }); }}>${EM.icon('refresh-cw', 15)}Re-run ACRA check</button>
          ${m.status === 'Pending KYC' && html`<button type="button" class="btn btn-ok btn-sm" disabled=${!allOk} onClick=${() => setStatus(m, 'Active')}>Activate account</button>`}</div>`}>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Document</th><th>Uploaded</th><th>Check</th><th>Status</th><th class="num">Actions</th></tr></thead>
          <tbody>${info.kyc.map((d, i) => html`<tr key=${d.key}>
            <td><div class="row gap-10">${h(EM.Photo, { seed: i + 1, kind: d.kind, w: 44, h: 32, radius: 6, label: 'Open ' + d.name, onClick: () => AP.viewDoc({ name: d.name, kind: d.kind, source: d.meta, check: d.check }, { seed: i + 1, onAccept: d.status !== 'Verified' ? () => verify(d) : null, acceptLabel: 'Verify', onReject: d.status !== 'Verified' ? () => reject(d) : null, rejectLabel: 'Reject' }) })}<div class="col gap-2"><b class="small">${d.name}</b><span class="sub">${d.meta}</span></div></div></td>
            <td class="nowrap"><div class="col gap-2"><span>${fmt.dateMed(d.date)}</span><span class="sub">${d.by}</span></div></td>
            <td class="small" style="min-width:180px">${d.check}${d.reason ? html`<div class="tiny t-danger">${d.reason}</div>` : null}</td>
            <td>${h(EM.Pill, { tone: d.status === 'Verified' ? 'ok' : d.status === 'Rejected' ? 'danger' : 'warn' }, d.status)}</td>
            <td class="num"><div class="row gap-4" style="justify-content:flex-end">
              <button type="button" class="btn btn-ghost btn-xs" onClick=${() => AP.viewDoc({ name: d.name, kind: d.kind, source: d.meta, check: d.check }, { seed: i + 1 })}>View</button>
              ${d.status !== 'Verified' && html`<button type="button" class="btn btn-ok btn-xs" onClick=${() => verify(d)}>Verify</button><button type="button" class="btn btn-ghost btn-xs" onClick=${() => reject(d)}>Reject</button>`}
            </div></td></tr>`)}</tbody></table></div>
      </${AP.Card}>
    </div>`;
  }

  /* ---------------------------------------------------------------- page */
  function Account({ params, query }) {
    const s = EM.useStore();
    const m = s.merchants.find((x) => x.id === params.id);
    const [tab, setTab] = useState(query.tab || 'overview');
    if (!m) return html`<${AD.Shell} active="merchants"><${EM.Empty} icon="building-2" title=${'Merchant ' + params.id + ' not found'} sub="Check the ID or search the merchant list." action=${html`<a class="btn btn-secondary" href="#/merchants">All merchants</a>`} /></${AD.Shell}>`;
    const info = AP.merchantInfo(m);
    const v = AP.verification(m);
    const ordersToday = s.orders.filter((o) => o.merchantId === m.id).length;
    const tabs = [
      { id: 'overview', label: 'Overview' }, { id: 'orders', label: 'Orders', count: ordersToday || null }, { id: 'invoices', label: 'Invoices', count: info.invoices.filter((i) => i.status !== 'Paid').length || null },
      { id: 'team', label: 'Team', count: info.team.length }, { id: 'pricing', label: 'Pricing' }, { id: 'kyc', label: 'KYC documents', count: info.kyc.filter((d) => d.status !== 'Verified').length || null }, { id: 'notes', label: 'Notes and activity' },
    ];
    const credit = () => EM.modal({ title: 'Change credit limit', sub: m.name, render: (close) => h(CreditForm, { m, info, close }) });
    const addNote = (text) => { AP.updMx(m.id, 'notes', info.notes, (o, st) => { o.notes = [{ by: st.me.name, date: EM.TODAY, at: EM.nowHM(), text }].concat(o.notes); }); AD.log('Added merchant note', m.id, text.slice(0, 60)); EM.toast('Note added'); };
    const statusAction = m.status === 'Active' ? html`<button type="button" class="btn btn-danger" onClick=${() => setStatus(m, 'On hold')}>${EM.icon('lock', 16)}Put on credit hold</button>`
      : m.status === 'On hold' ? html`<button type="button" class="btn btn-ok" onClick=${() => setStatus(m, 'Active')}>${EM.icon('lock-open', 16)}Release hold</button>`
        : m.status === 'Suspended' ? html`<button type="button" class="btn btn-ok" onClick=${() => setStatus(m, 'Active')}>${EM.icon('rotate-ccw', 16)}Reactivate</button>`
          : html`<button type="button" class="btn btn-ok" onClick=${() => setTab('kyc')}>${EM.icon('shield-check', 16)}Review KYC</button>`;

    return html`<${AD.Shell} active="merchants">
      <div class="row-t gap-16">
        <${EM.Avatar} name=${m.name.replace(/ Pte Ltd$/, '')} size=${64} />
        <div class="grow" style="min-width:0">
          <${EM.PageHeader} eyebrow=${h(EM.Crumbs, { items: [['Merchants', '/merchants'], [m.id]] })} title=${m.name}
            sub=${'UEN ' + m.uen + ' · customer since ' + fmt.dateMed(m.since) + ' · ' + m.plan + ' · ' + m.industry}
            actions=${html`
              <button type="button" class="btn btn-secondary" onClick=${() => AP.message({ to: m.contact, sub: m.name + ' · ' + m.email, channels: ['Email', 'Business portal'], templates: [['Statement reminder', 'Hi ' + m.contact.split(' ')[0] + ', a reminder that your latest EasyMove statement is due soon. You can pay by GIRO or PayNow from the billing page.'], ['Account review', 'Hi ' + m.contact.split(' ')[0] + ', I would like to set up a short account review to go through your delivery volumes and rates. Does next week work?']], onSent: (text, ch) => { AP.merchantAct(m.id, 'Message sent by ' + ch.join(' and ') + ': ' + (text.length > 70 ? text.slice(0, 70) + '…' : text)); AD.log('Messaged merchant', m.id, ch.join(', ')); EM.toast('Message sent to ' + m.contact, { sub: 'By ' + ch.join(' and ') }); } })}>${EM.icon('message-square', 16)}Message</button>
              ${statusAction}
              ${h(EM.Menu, { align: 'right', width: 240, label: 'More', btnClass: 'btn btn-secondary', items: [
                m.creditLimit > 0 ? { label: 'Change credit limit', icon: 'gauge', onClick: credit } : null,
                { label: 'Change payment terms', icon: 'calendar-clock', onClick: () => EM.modal({ title: 'Change payment terms', sub: m.name, size: 'sm', render: (close) => h(TermsForm, { m, close }) }) },
                { label: 'Assign account manager', icon: 'user-check', onClick: () => EM.modal({ title: 'Assign account manager', sub: m.name, size: 'sm', render: (close) => h(AMForm, { m, close }) }) },
                { label: 'Log a call', icon: 'phone', onClick: () => EM.modal({ title: 'Log a call', sub: m.name, render: (close) => h(CallForm, { m, info, close }) }) },
                '-',
                { label: 'Export statement CSV', icon: 'download', onClick: () => AP.download(m.id + '-orders-' + EM.TODAY + '.csv', AP.csv([['Order', (o) => o.id], ['Booked', (o) => o.date + ' ' + o.created], ['Booked by', (o) => o.bookedBy], ['Status', (o) => o.status], ['Total', (o) => o.total]], s.orders.filter((o) => o.merchantId === m.id))) },
                { label: 'Copy UEN', icon: 'copy', onClick: () => AP.copy(m.uen, 'UEN') },
                '-',
                m.status === 'Suspended' ? { label: 'Reactivate account', icon: 'rotate-ccw', onClick: () => setStatus(m, 'Active') } : { label: 'Suspend account', icon: 'ban', danger: true, onClick: () => setStatus(m, 'Suspended') },
              ] })}`}>
            <${EM.Pill} tone=${v.tone}>${v.label}${v.sub ? ' · ' + v.sub : ''}</${EM.Pill}>
            ${m.status === 'On hold' || m.status === 'Suspended' ? h(EM.Pill, { tone: 'danger' }, m.status === 'On hold' ? 'Credit hold' : 'Suspended') : null}
            <span class="tag outline">${m.plan} account</span>
            <span class="tag outline">${m.terms}</span>
          </${EM.PageHeader}>
        </div>
      </div>

      ${m.status === 'On hold' && h(EM.Note, { tone: 'danger', title: 'Credit bookings blocked' }, 'An invoice is more than 30 days overdue. Card bookings still work. Release the hold once payment is received.')}
      ${m.status === 'Suspended' && h(EM.Note, { tone: 'danger', title: 'Account suspended' }, 'All bookings are blocked and users cannot sign in to the business portal.')}

      <section aria-label="Month to date" class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))">
        <${EM.Kpi} label="Deliveries, month to date" value=${fmt.num(m.ordersMTD)} sub=${'1–10 Nov · ' + fmt.plural(info.departments.length, 'department')} onClick=${() => setTab('orders')} />
        <${EM.Kpi} label="Spend, month to date" value=${fmt.money(m.gmvMTD)} sub=${info.credit ? 'Unbilled · on the November statement' : 'Paid by card at booking'} onClick=${() => setTab('invoices')} />
        <${EM.Kpi} label="On-time delivery" value=${m.ordersMTD ? fmt.pct(m.onTime) : '—'} sub=${m.ordersMTD ? info.onTimeN + ' of ' + m.ordersMTD + ' on time' : 'No deliveries yet'} />
        <${EM.Kpi} label="Average cost" value=${m.ordersMTD ? fmt.money(info.avg) : '—'} sub="Per delivery, incl. fees" />
      </section>

      <${EM.Tabs} tabs=${tabs} value=${tab} onChange=${setTab} />
      ${tab === 'overview' && h(Overview, { m, info, s, setTab })}
      ${tab === 'orders' && h(Orders, { m, s })}
      ${tab === 'invoices' && h(Invoices, { m, info })}
      ${tab === 'team' && h(Team, { m, info })}
      ${tab === 'pricing' && h(Pricing, { m, info })}
      ${tab === 'kyc' && h(Kyc, { m, info })}
      ${tab === 'notes' && html`<div class="row-t wrap gap-24">
        <${AP.Card} title="Notes" style="flex:1 1 380px"><${AP.Notes} notes=${info.notes} onAdd=${addNote} /></${AP.Card}>
        <${AP.Card} title="Activity" sub="Bookings, billing, account changes and calls" style="flex:1.3 1 440px" right=${html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => EM.modal({ title: 'Log a call', sub: m.name, render: (close) => h(CallForm, { m, info, close }) })}>${EM.icon('phone', 15)}Log a call</button>`}><${AP.Activity} items=${info.activity} /></${AP.Card}>
      </div>`}
    </${AD.Shell}>`;
  }

  EM.screen('/merchants/:id', Account, { code: 'M02', title: 'Business account', flow: 'merchants', demo: '/merchants/M-1042' });
})();
