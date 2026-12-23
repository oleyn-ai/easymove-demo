/* P05 · Profile and settings ("Me" tab) — profile header, vehicles (switch / add), links to performance, documents,
   inbox, earnings, SOS and incident reports; payout details (edit, masked); settings (language, navigation app,
   job alerts, night mode, promotions); emergency contact (validated); referral code; help, legal; log out. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const RO = window.RO;
  const fmt = EM.fmt;
  const REF = 'AHMAD4821';
  const LANGS = [['English', 'English'], ['中文', 'Chinese'], ['Bahasa Melayu', 'Malay'], ['தமிழ்', 'Tamil']];
  const NAV_APPS = ['Google Maps', 'Waze', 'Apple Maps'];
  const SOUNDS = ['Chime', 'Bell', 'Horn', 'Pulse'];

  const setSet = (k, v) => EM.set((st) => { st.rider.settings[k] = v; });

  /* ---- sheets */
  function ContactForm({ close }) {
    const r = EM.state().rider;
    const [name, setName] = useState(r.emergency.name);
    const [rel, setRel] = useState(r.emergency.relation);
    const [phone, setPhone] = useState(RO.digits(r.emergency.phone));
    const [t, setT] = useState(false);
    const errs = { name: name.trim().length < 2 ? 'Enter their name' : null, rel: rel ? null : 'Choose how you know them', phone: RO.mobileErr(phone) || (RO.digits(phone) === RO.digits(r.phone) ? "This is your own number. Add someone else's." : null) };
    const save = () => { setT(true); if (Object.values(errs).some(Boolean)) return; EM.set((st) => { st.rider.emergency = { name: name.trim(), relation: rel, phone: RO.fmtPhone(phone) }; }); close(); EM.toast('Emergency contact saved', { sub: name.trim() + ' · ' + RO.fmtPhone(phone) }); };
    return html`<div class="modal-bd col gap-12">
        <${EM.Field} label="Name" required=${true} error=${t && errs.name}><input class="input" value=${name} onInput=${(e) => setName(e.target.value)} /></${EM.Field}>
        <${EM.Field} label="Relationship" required=${true} error=${t && errs.rel}><select class="select" value=${rel} onChange=${(e) => setRel(e.target.value)}><option value="">Choose…</option>${['Spouse', 'Parent', 'Sibling', 'Child', 'Relative', 'Friend', 'Colleague'].map((x) => html`<option key=${x} value=${x}>${x}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Mobile number" required=${true} error=${(t || phone.length >= 8) && errs.phone} hint="We send them an SMS with your live location if you use SOS">
          <div class="prefix-wrap" style=${(t || phone.length >= 8) && errs.phone ? 'border-color:var(--red-deep)' : ''}><span>+65</span><input type="tel" inputmode="numeric" aria-label="Emergency contact mobile" value=${RO.groupPhone(phone)} onInput=${(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 8))} /></div>
        </${EM.Field}>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" onClick=${save}>Save contact</button></div>`;
  }

  function PayoutForm({ close }) {
    const r = EM.state().rider;
    const [method, setMethod] = useState(r.payoutMethod || 'bank');
    const [bank, setBank] = useState(RO.bank(r.bank.name) ? RO.bank(r.bank.name).id : '');
    const [acct, setAcct] = useState('');
    const [pn, setPn] = useState(RO.digits(r.paynow));
    const [t, setT] = useState(false);
    const errs = method === 'bank' ? { bank: bank ? null : 'Choose your bank', acct: RO.acctErr(bank, acct) } : { pn: RO.mobileErr(pn) };
    const save = () => {
      setT(true); if (Object.values(errs).some(Boolean)) return;
      EM.set((st) => {
        st.rider.payoutMethod = method;
        if (method === 'bank') st.rider.bank = { name: bank, acct: RO.maskAcct(acct), holder: st.rider.name.toUpperCase() };
        else st.rider.paynow = RO.fmtPhone(pn);
      });
      close();
      EM.toast('Payout details updated', { sub: 'Next payout on Wed, 11 Nov goes to ' + (method === 'bank' ? bank + ' ' + RO.maskAcct(acct) : 'PayNow ' + RO.fmtPhone(pn)) });
    };
    return html`<div class="modal-bd col gap-12">
        ${h(EM.Tabs, { kind: 'seg', block: true, value: method, onChange: setMethod, tabs: [{ id: 'bank', label: 'Bank account', icon: 'landmark' }, { id: 'paynow', label: 'PayNow', icon: 'smartphone-nfc' }] })}
        ${method === 'bank' ? html`
          <${EM.Field} label="Bank" required=${true} error=${t && errs.bank}><select class="select" value=${bank} onChange=${(e) => setBank(e.target.value)}><option value="">Choose your bank</option>${RO.BANKS.map((b) => html`<option key=${b.id} value=${b.id}>${b.name}</option>`)}</select></${EM.Field}>
          <${EM.Field} label="Account number" required=${true} error=${(t || acct.length >= 6) && errs.acct} hint=${bank ? RO.bank(bank).len.join(' or ') + ' digits · current ' + r.bank.name + ' ' + r.bank.acct : 'Current: ' + r.bank.name + ' ' + r.bank.acct}>
            <input class="input tnum" inputmode="numeric" placeholder="Enter the full account number" value=${acct} onInput=${(e) => setAcct(e.target.value.replace(/\D/g, '').slice(0, 12))} /></${EM.Field}>
          <span class="tiny muted">The account must be in your name: ${r.name.toUpperCase()}.</span>`
        : html`<${EM.Field} label="PayNow mobile" required=${true} error=${(t || pn.length >= 8) && errs.pn} hint="Registered for PayNow in your name">
            <div class="prefix-wrap"><span>+65</span><input type="tel" inputmode="numeric" aria-label="PayNow mobile" value=${RO.groupPhone(pn)} onInput=${(e) => setPn(e.target.value.replace(/\D/g, '').slice(0, 8))} /></div></${EM.Field}>`}
        ${h(EM.Note, { tone: 'neutral', icon: 'lock' }, "For your security we'll text a code to " + r.phone + ' before the first payout to new details.')}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" onClick=${save}>Save payout details</button></div>`;
  }

  function AddVehicleForm({ close }) {
    const [type, setType] = useState('');
    const [plate, setPlate] = useState('');
    const [make, setMake] = useState('');
    const [t, setT] = useState(false);
    const lic = EM.state().rider.licence.cls;
    const check = type ? RO.licenceCheck({ vehicleId: type, licence: lic }) : null;
    const errs = { type: type ? null : 'Choose a vehicle type', plate: RO.plateErr(plate) || (EM.state().riderVehicles.some((v) => v.plate === RO.normPlate(plate)) ? 'This vehicle is already on your account' : null), make: make.trim() ? null : 'Enter the make and model', lic: check && check.state === 'fail' ? check.title : null };
    const save = () => {
      setT(true); if (Object.values(errs).some(Boolean)) return;
      const id = 'VH-' + EM.uid('').slice(0, 4);
      EM.set((st) => { st.riderVehicles.push({ id, type, plate: RO.normPlate(plate), make: make.trim(), status: 'In review', reviewDue: Date.now() + 4000 }); });
      setTimeout(() => { EM.set((st) => { const v = st.riderVehicles.find((x) => x.id === id); if (v) { v.status = 'Verified'; delete v.reviewDue; } }); EM.toast('Vehicle verified', { sub: RO.normPlate(plate) + ' is ready to use' }); }, 4000);
      close(); EM.toast('Vehicle added', { tone: 'info', sub: "We're checking the LTA records for " + RO.normPlate(plate) });
    };
    return html`<div class="modal-bd col gap-12">
        <${EM.Field} label="Vehicle type" required=${true} error=${t && errs.type}>
          <select class="select" value=${type} onChange=${(e) => setType(e.target.value)}><option value="">Choose…</option>${EM.VEHICLE_GROUPS.map((g) => html`<optgroup key=${g.id} label=${g.name}>${EM.VEHICLES.filter((v) => v.group === g.id).map((v) => html`<option key=${v.id} value=${v.id}>${v.full}</option>`)}</optgroup>`)}</select>
        </${EM.Field}>
        <${EM.Field} label="Vehicle number" required=${true} error=${(t || plate.length > 6) && errs.plate}><input class="input" placeholder="GBL 2290K" value=${plate} style="text-transform:uppercase;font-family:var(--sora);font-weight:600" onInput=${(e) => setPlate(e.target.value.toUpperCase())} /></${EM.Field}>
        <${EM.Field} label="Make and model" required=${true} error=${t && errs.make}><input class="input" placeholder="Isuzu NLR 85" value=${make} onInput=${(e) => setMake(e.target.value)} /></${EM.Field}>
        ${check && h(RO.CheckNote, { check: Object.assign({}, check, { text: 'Your ' + lic + ' licence: ' + check.text }) })}
        <span class="tiny muted">You'll upload the log card, insurance and road tax for this vehicle in Documents.</span>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" onClick=${save}>Add vehicle</button></div>`;
  }

  function VehiclesSheet({ close }) {
    const s = EM.useStore();
    const cur = s.rider.vehicle.plate;
    const use = async (v) => {
      if (v.plate === cur) return;
      if (v.status !== 'Verified') { EM.toast('Still checking this vehicle', { tone: 'warn', sub: 'You can switch once it is verified' }); return; }
      const vv = EM.vehicle(v.type);
      if (!(await EM.confirm({ title: 'Switch to ' + v.plate + '?', message: 'Job offers will match your ' + vv.full + '. You can switch back at any time.', confirmLabel: 'Switch vehicle' }))) return;
      EM.set((st) => { Object.assign(st.rider.vehicle, { type: v.type, plate: v.plate, make: v.make, unladen: v.unladen || st.rider.vehicle.unladen }); });
      close(); EM.toast('Active vehicle: ' + v.plate, { sub: vv.full });
    };
    return html`<div class="modal-bd col gap-8">
        ${s.riderVehicles.map((v) => { const vv = EM.vehicle(v.type); const on = v.plate === cur; return html`<button type="button" key=${v.id} class=${EM.cx('option-card', on && 'on')} onClick=${() => use(v)} aria-pressed=${on}>
          <img src=${EM.vehicleImg(v.type)} alt="" style="width:64px;height:42px;object-fit:contain;flex:none" />
          <span class="grow col gap-2" style="min-width:0"><b class="small">${vv.full}</b><span class="row gap-6"><span class="tag outline" style="font-family:var(--sora);letter-spacing:.04em">${v.plate}</span><span class="tiny muted ellipsis">${v.make}</span></span></span>
          ${on ? h(EM.Pill, { tone: 'ok' }, 'Active') : h(EM.Pill, { tone: v.status === 'Verified' ? 'neutral' : 'warn', live: v.status !== 'Verified' }, v.status === 'Verified' ? 'Use this' : 'In review')}
        </button>`; })}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Close</button><button type="button" class="btn btn-primary" onClick=${() => { close(); EM.sheet({ title: 'Add a vehicle', render: (c) => h(AddVehicleForm, { close: c }) }); }}>${EM.icon('plus', 18)}Add a vehicle</button></div>`;
  }

  function personal(r) {
    EM.sheet({
      title: 'Personal details', sub: 'From Singpass Myinfo · verified',
      body: html`<div class="col gap-12"><dl class="kv">
          <dt>Name</dt><dd>${r.name}</dd><dt>NRIC</dt><dd>${r.nric}</dd><dt>Date of birth</dt><dd>${fmt.dateMed(r.dob)}</dd><dt>Residential status</dt><dd>${r.residency}</dd>
          <dt>Mobile</dt><dd>${r.phone}</dd><dt>Email</dt><dd>${r.email}</dd><dt>Address</dt><dd>${r.address}</dd><dt>Rider ID</dt><dd class="ref">${r.id}</dd><dt>Joined</dt><dd>${fmt.dateMed(r.joined)}</dd>
        </dl>${h(EM.Note, { tone: 'neutral', icon: 'lock' }, 'To change your name, NRIC or address, update them with ICA, then refresh Myinfo in Documents.')}</div>`,
      actions: [{ label: 'Close', kind: 'primary' }],
    });
  }
  function help() {
    EM.sheet({ title: 'Help centre', sub: 'Answers for riders', render: (close) => html`<div class="modal-bd">
        ${[['How do payouts work?', 'Each week closes on Sunday at 23:59 and is paid on the following Wednesday to your bank or PayNow. You can see every job and deduction in Earnings.'],
          ['Why was I not offered a job nearby?', 'Offers go to the best-matched rider by distance, vehicle, filters and quality score. Widen your filters to see more offers.'],
          ['What if the goods are heavier than booked?', 'You can refuse an overweight or unsafe load with no penalty. Use "Request extra charge" for extra waiting or stops.'],
          ['How is CPF worked out?', 'Your share is a percentage of net earnings after a 60% fixed expense deduction. See your monthly earnings slip for details.'],
          ['How do I appeal a decision?', 'Open Performance, tap Appeal on the event and add your evidence. Most appeals are decided within 2 working days.'],
        ].map(([q, a], i) => h(RO.Acc, { key: i, title: q }, html`<p>${a}</p>`))}
      </div><div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Close</button><button type="button" class="btn btn-primary" onClick=${() => { close(); support(); }}>${EM.icon('headset', 18)}Contact support</button></div>` });
  }
  function support() {
    EM.sheet({ title: 'Contact support', sub: 'Rider support · 08:00 to 22:00 daily', render: (close) => html`<div class="modal-bd"><div class="list">
        <button type="button" class="list-row" onClick=${() => { close(); EM.toast('Chat started', { tone: 'info', sub: 'An agent will reply in about 2 minutes' }); }}><span class="ico red">${EM.icon('message-circle', 20)}</span><span class="grow col gap-2"><b class="small">Chat with us</b><span class="tiny muted">Usually replies in 2 minutes</span></span>${EM.icon('chevron-right', 18, { color: '#9E9E9E' })}</button>
        <button type="button" class="list-row" onClick=${() => { close(); RO.sosCall ? RO.sosCall('+65 6018 2400', 'Rider support', 'headset', 0) : EM.toast('Calling rider support'); }}><span class="ico">${EM.icon('phone', 20)}</span><span class="grow col gap-2"><b class="small">Call +65 6018 2400</b><span class="tiny muted">Rider support hotline</span></span>${EM.icon('chevron-right', 18, { color: '#9E9E9E' })}</button>
        <button type="button" class="list-row" onClick=${() => RO.copy('riders@easymove.com', 'Email address')}><span class="ico">${EM.icon('mail', 20)}</span><span class="grow col gap-2"><b class="small">riders@easymove.com</b><span class="tiny muted">Tap to copy</span></span>${EM.icon('copy', 18, { color: '#9E9E9E' })}</button>
      </div></div><div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Close</button></div>` });
  }
  function legal() {
    EM.sheet({ title: 'Legal', render: (close) => html`<div class="modal-bd"><div class="list">
        ${[['agreement', 'Platform work agreement', 'file-pen'], ['terms', 'Rider terms', 'file-text'], ['privacy', 'Privacy notice', 'lock']].map(([k, t, ic]) => html`<button type="button" key=${k} class="list-row" onClick=${() => { close(); RO.openLegal(k); }}><span class="ico">${EM.icon(ic, 20)}</span><span class="grow col gap-2"><b class="small">${t}</b><span class="tiny muted">${RO.LEGAL[k].sub}</span></span>${EM.icon('chevron-right', 18, { color: '#9E9E9E' })}</button>`)}
        <button type="button" class="list-row" onClick=${() => EM.toast('Open-source licences', { tone: 'info', sub: 'Preact, htm and Lucide icons (MIT and ISC)' })}><span class="ico">${EM.icon('code', 20)}</span><span class="grow col gap-2"><b class="small">Open-source licences</b><span class="tiny muted">Software used in this app</span></span>${EM.icon('chevron-right', 18, { color: '#9E9E9E' })}</button>
      </div></div><div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Close</button></div>` });
  }
  function privacy() {
    EM.sheet({ title: 'Privacy and data', render: (close) => html`<div class="modal-bd"><div class="list">
        <button type="button" class="list-row" onClick=${() => { close(); EM.toast('Data export requested', { sub: 'We email a copy to ahmad.faizal@gmail.com within 7 days' }); }}><span class="ico">${EM.icon('download', 20)}</span><span class="grow col gap-2"><b class="small">Download my data</b><span class="tiny muted">A copy of your profile, jobs and payouts</span></span></button>
        <button type="button" class="list-row" onClick=${() => { close(); RO.openLegal('privacy'); }}><span class="ico">${EM.icon('lock', 20)}</span><span class="grow col gap-2"><b class="small">Privacy notice</b><span class="tiny muted">How we use your data (PDPA)</span></span></button>
        <button type="button" class="list-row" onClick=${async () => { close(); if (await EM.confirm({ title: 'Delete your account?', message: 'Your account closes after your last payout. CPF and tax records are kept as required by law.', confirmLabel: 'Request deletion', danger: true })) EM.toast('Deletion requested', { tone: 'info', sub: 'Rider support will call you to confirm' }); }}><span class="ico red">${EM.icon('trash-2', 20)}</span><span class="grow col gap-2"><b class="small" style="color:var(--red-deep)">Delete my account</b><span class="tiny muted">Closes your account after the final payout</span></span></button>
      </div></div><div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Close</button></div>` });
  }

  function Section({ title, right, children, flush }) {
    return html`<section class="col gap-8">
      ${title && html`<div class="row between" style="padding:0 2px"><h2 class="tiny strong muted upper">${title}</h2>${right}</div>`}
      <div class="m-card" style=${flush ? 'padding:0 16px' : ''}>${children}</div>
    </section>`;
  }
  const Link = ({ href, onClick, icon, tone, title, sub, right }) => h(href ? 'a' : 'button', { class: 'list-row', href: href ? '#' + href : undefined, type: href ? undefined : 'button', onClick },
    html`<span class=${'ico ' + (tone || '')}>${EM.icon(icon, 20)}</span><span class="grow col gap-2" style="min-width:0"><b class="small" style="font-size:14px">${title}</b>${sub && html`<span class="tiny muted ellipsis">${sub}</span>`}</span>${right}${EM.icon('chevron-right', 18, { color: '#9E9E9E' })}`);

  function Profile() {
    const s = EM.useStore();
    const r = s.rider; const st = r.settings; const p = s.performance;
    const v = EM.vehicle(r.vehicle.type);
    const docsBad = s.documents.filter((d) => d.status === 'In review' || (d.expiry && EM.daysBetween(EM.TODAY, d.expiry) < 90));
    const unread = window.RD ? RD.unread() : 0;
    const weekTotal = window.RD ? EM.sum(RD.weekJobs(), (j) => j.payout) : 0;
    const openInc = (s.incidents || []).filter((i) => i.status !== 'Closed').length;
    const method = r.payoutMethod || 'bank';
    const logout = async () => {
      if (!(await EM.confirm({ title: 'Log out?', message: "You'll go offline and stop getting job offers until you log in again.", confirmLabel: 'Log out', danger: true }))) return;
      EM.set((x) => { x.rider.online = false; });
      EM.go('/welcome'); EM.toast('Logged out', { tone: 'info', sub: 'See you soon, ' + r.first });
    };
    const lang = (l) => { setSet('language', l); EM.toast('Language: ' + l, { tone: 'info', sub: l === 'English' ? 'App text in English' : 'This demo stays in English' }); };

    return html`<${EM.Screen} title="Me" tab="me" right=${html`<button type="button" class="icon-btn round" aria-label="Personal details" onClick=${() => personal(r)}>${EM.icon('user-round', 22)}</button>`}>
      <div class="col gap-16">
        <button type="button" class="m-card row" style="gap:14px;text-align:left;cursor:pointer;color:inherit;font:inherit" onClick=${() => personal(r)}>
          ${h(EM.Avatar, { name: r.name, size: 60, tone: 'red' })}
          <span class="grow col gap-4" style="min-width:0">
            <span class="row gap-8 wrap"><b class="h2" style="font-size:19px">${r.name}</b><span class="tag ok">${EM.icon('gauge', 12)}Quality ${p.score}</span></span>
            <span class="tiny muted">Rating ${r.rating.toFixed(1)} · ${fmt.num(r.trips)} trips · Verified ID</span>
            <span class="tiny muted">Rider since ${fmt.monthShort(r.joined)} · <span class="ref">${r.id}</span></span>
          </span>
          ${EM.icon('chevron-right', 18, { color: '#9E9E9E' })}
        </button>

        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
          ${[['Rating', r.rating.toFixed(1), 'star', '/performance'], ['Quality', String(p.score), 'gauge', '/performance'], ['This week', fmt.money(weekTotal, { dp: 0 }), 'wallet', '/earnings']].map(([l, val, ic, href]) => html`<a key=${l} href=${'#' + href} class="m-card col gap-4" style="padding:12px;color:inherit"><span class="row gap-4 tiny muted">${EM.icon(ic, 13)}${l}</span><b class="sora" style="font-size:18px;line-height:24px">${val}</b></a>`)}
        </div>

        <${Section} title="Vehicle" right=${html`<button type="button" class="btn btn-link btn-sm" onClick=${() => EM.sheet({ title: 'Your vehicles', sub: 'Choose which one you drive today', render: (close) => h(VehiclesSheet, { close }) })}>Switch or add</button>`}>
          <div class="row gap-12">
            <span style="width:76px;height:52px;flex:none;border-radius:10px;background:var(--paper-alt);display:flex;align-items:center;justify-content:center"><img src=${EM.vehicleImg(r.vehicle.type)} alt="" style="width:70px;height:46px;object-fit:contain" /></span>
            <span class="grow col gap-4" style="min-width:0"><b class="h3">${RO.vLabel(v.id)}</b><span class="row gap-6"><span class="tag outline" style="font-family:var(--sora);letter-spacing:.04em">${r.vehicle.plate}</span><span class="tiny muted ellipsis">${v.name.split(' · ')[1] || v.cap.split(' · ')[0]}</span></span><span class="tiny muted ellipsis">${r.vehicle.make}</span></span>
            ${h(EM.Pill, { tone: 'ok' }, 'Active')}
          </div>
          ${s.riderVehicles.length > 1 && html`<span class="tiny muted" style="display:block;margin-top:10px">${s.riderVehicles.length - 1} more on your account · ${s.riderVehicles.filter((x) => x.plate !== r.vehicle.plate).map((x) => x.plate).join(', ')}</span>`}
        </${Section}>

        <${Section} title="Your account" flush=${true}>
          <${Link} href="/performance" icon="gauge" tone="ok" title="Performance" sub=${'Quality ' + p.score + ' · completion ' + fmt.pct(p.completion)} />
          <${Link} href="/documents" icon="file-text" tone=${docsBad.length ? 'warn' : ''} title="Documents" sub="Licence, insurance, road tax, log card" right=${docsBad.length ? h(EM.Pill, { tone: 'warn' }, docsBad.length + ' due') : null} />
          <${Link} href="/inbox" icon="inbox" title="Inbox" sub=${unread ? unread + ' unread' : 'All caught up'} right=${unread ? html`<span class="badge">${unread}</span>` : null} />
          <${Link} href="/earnings" icon="wallet" title="Earnings" sub=${'This week ' + fmt.money(weekTotal) + ' · payout Wed, 11 Nov'} />
          <${Link} href="/sos" icon="shield-alert" tone="red" title="SOS and safety" sub=${s.sos && s.sos.active ? 'SOS is on now' : 'Emergency help, live location sharing'} right=${s.sos && s.sos.active ? h(EM.Pill, { tone: 'danger', live: true }, 'Active') : null} />
          <${Link} onClick=${RO.openIncidents} icon="file-warning" title="Incident reports" sub=${fmt.plural((s.incidents || []).length, 'report') + (openInc ? ' · ' + openInc + ' open' : '')} />
        </${Section}>

        <${Section} title="Payouts" right=${html`<button type="button" class="btn btn-link btn-sm" onClick=${() => EM.sheet({ title: 'Payout details', sub: 'Where your weekly payouts go', render: (close) => h(PayoutForm, { close }) })}>Edit</button>`} flush=${true}>
          <div class="list-row"><span class=${'ico ' + (method === 'bank' ? 'ok' : '')}>${EM.icon('landmark', 20)}</span><span class="grow col gap-2"><b class="small">${r.bank.name} ${r.bank.acct}</b><span class="tiny muted">${r.bank.holder}</span></span>${method === 'bank' ? h(EM.Pill, { tone: 'ok' }, 'Default') : null}</div>
          <div class="list-row"><span class=${'ico ' + (method === 'paynow' ? 'ok' : '')}>${EM.icon('smartphone-nfc', 20)}</span><span class="grow col gap-2"><b class="small">PayNow ${r.paynow}</b><span class="tiny muted">Linked to your mobile</span></span>${method === 'paynow' ? h(EM.Pill, { tone: 'ok' }, 'Default') : null}</div>
        </${Section}>

        <${Section} title="Language">
          <div role="radiogroup" aria-label="Language" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">
            ${LANGS.map(([l, en]) => html`<${RO.Option} key=${l} on=${st.language === l} onClick=${() => lang(l)} title=${l} sub=${en} style="padding:10px 12px" />`)}
          </div>
        </${Section}>

        <${Section} title="Job alerts and navigation">
          <div class="col gap-12">
            <${EM.Field} label="Navigation app"><select class="select" value=${st.navApp} onChange=${(e) => { setSet('navApp', e.target.value); EM.toast('Navigation opens in ' + e.target.value); }}>${NAV_APPS.map((n) => html`<option key=${n} value=${n}>${n}</option>`)}</select></${EM.Field}>
            <${EM.Switch} on=${st.offerSound} onChange=${(on) => setSet('offerSound', on)} label="Job offer sound" sub="Plays when a new offer arrives" />
            ${st.offerSound && html`<div class="col gap-10 anim-in" style="padding-left:2px">
              <div class="row gap-12"><span class="small grow">Alert sound</span><select class="select sm" style="width:140px" value=${st.sound || 'Chime'} onChange=${(e) => { setSet('sound', e.target.value); EM.toast('Playing "' + e.target.value + '"', { tone: 'info', icon: 'volume-2' }); }}>${SOUNDS.map((x) => html`<option key=${x} value=${x}>${x}</option>`)}</select></div>
              <label class="col gap-6"><span class="row between small"><span class="row gap-6">${EM.icon('volume-2', 16)}Volume</span><b class="tnum">${st.volume != null ? st.volume : 80}%</b></span>
                <input type="range" class="ro-range" min="0" max="100" step="10" value=${st.volume != null ? st.volume : 80} onInput=${(e) => setSet('volume', Number(e.target.value))} aria-label="Alert volume" /></label>
            </div>`}
            <${EM.Switch} on=${st.vibration} onChange=${(on) => setSet('vibration', on)} label="Vibrate for offers" sub="Even when the sound is off" />
            <${EM.Switch} on=${st.nightMode} onChange=${(on) => { setSet('nightMode', on); EM.toast(on ? 'Night mode on' : 'Night mode off', { tone: 'info', sub: on ? 'Dark map and screens from 19:00 to 07:00' : 'Light screens all day' }); }} label="Night mode" sub="Dark map and screens from 19:00 to 07:00" />
            <${EM.Switch} on=${st.promos} onChange=${(on) => setSet('promos', on)} label="Promotions and bonuses" sub=${st.promos ? 'You get bonus and promo messages' : 'Muted. Operations messages always come through'} />
          </div>
        </${Section}>

        <${Section} title="Emergency contact" right=${html`<button type="button" class="btn btn-link btn-sm" onClick=${() => EM.sheet({ title: 'Emergency contact', sub: 'Gets your live location if you use SOS', render: (close) => h(ContactForm, { close }) })}>Edit</button>`}>
          <div class="row gap-12">${h(EM.Avatar, { name: r.emergency.name, size: 40, tone: 'tint' })}
            <span class="grow col gap-2"><b class="small">${r.emergency.name} <span class="muted" style="font-weight:500">· ${r.emergency.relation}</span></b><span class="tiny muted tnum">${r.emergency.phone}</span></span>
            <a class="btn btn-ghost btn-xs" href="#/sos">${EM.icon('shield-alert', 14)}SOS</a></div>
        </${Section}>

        <${Section} title="Invite riders">
          <div class="col gap-10">
            <span class="small">Invite a rider. You both get S$100 when they finish 20 jobs in their first 60 days.</span>
            <div class="row gap-8" style="padding:10px 12px;border-radius:12px;background:var(--paper-alt);border:1px dashed #BDBDBD">
              <span class="grow col"><span class="tiny muted">Your code</span><b class="sora" style="font-size:18px;letter-spacing:.06em">${REF}</b></span>
              <button type="button" class="btn btn-dark btn-sm" onClick=${() => RO.copy(REF, 'Referral code')}>${EM.icon('copy', 16)}Copy</button>
            </div>
          </div>
        </${Section}>

        <${Section} title="Help and legal" flush=${true}>
          <${Link} onClick=${help} icon="circle-help" title="Help centre" sub="Payouts, offers, CPF, appeals" />
          <${Link} onClick=${support} icon="headset" title="Contact support" sub="Chat, call or email · 08:00 to 22:00" />
          <${Link} onClick=${legal} icon="scale" title="Legal" sub="Agreement, terms, privacy notice" />
          <${Link} onClick=${privacy} icon="lock" title="Privacy and data" sub="Download or delete your data" />
        </${Section}>

        <button type="button" class="btn btn-danger btn-block btn-lg" onClick=${logout}>${EM.icon('log-out', 20)}Log out</button>
        <span class="tiny muted center-t">EasyMove Rider 3.12.0 · Sample data for illustration</span>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/me', Profile, { code: 'P05', title: 'Profile and settings', flow: 'me' });
})();
