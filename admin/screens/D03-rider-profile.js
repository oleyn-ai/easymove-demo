/* D03 · Rider profile — identity, vehicle and licence check, current job, jobs, earnings and CPF, quality,
   documents, notes and activity. Account actions: message, suspend / reinstate, adjust quality, reset device, export. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const AD = window.AD;
  const AP = window.AP;
  const fmt = EM.fmt;

  const SUSPEND_REASONS = ['Document expired', 'Safety incident under investigation', 'Fraud investigation', 'Quality score below threshold', 'Repeated cancellations', 'Customer complaint under review', 'Requested by rider'];
  const DURATIONS = [['24 hours', 1], ['3 days', 3], ['7 days', 7], ['14 days', 14], ['Until reinstated', 0]];
  const ACTIVE = ['Assigned', 'At pickup', 'In transit'];

  /* ---------------------------------------------------------------- actions */
  function suspend(r) { EM.modal({ title: 'Suspend ' + r.name, sub: r.id + ' · ' + AP.vehFull(r.vehicle), render: (close) => h(SuspendForm, { r, close }) }); }
  function SuspendForm({ r, close }) {
    const [reason, setReason] = useState('');
    const [dur, setDur] = useState('');
    const [note, setNote] = useState('');
    const [notify, setNotify] = useState(true);
    const o = AP.activeOrder(r);
    const ok = reason && dur !== '' && (reason !== 'Fraud investigation' || note.trim().length >= 10);
    return html`<div class="modal-bd col gap-12">
        <p class="small muted">${r.name.split(' ')[0]} stops receiving job offers straight away. The suspension is logged to the audit trail.</p>
        ${o && h(EM.Note, { tone: 'warn', title: o.id + ' is in progress' }, 'The current job stays with the rider until it is completed. No new offers are sent.')}
        <${EM.Field} label="Reason" required><select class="select" value=${reason} onChange=${(e) => setReason(e.target.value)}><option value="">Choose a reason</option>${SUSPEND_REASONS.map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Duration" required><div class="row wrap gap-6">${DURATIONS.map(([l, d]) => html`<${EM.Chip} key=${l} sm on=${dur === String(d)} onClick=${() => setDur(String(d))}>${l}</${EM.Chip}>`)}</div></${EM.Field}>
        <${EM.Field} label="Note" required=${reason === 'Fraud investigation'} optional=${reason !== 'Fraud investigation'} hint=${reason === 'Fraud investigation' ? 'At least 10 characters for fraud cases' : 'Visible to staff only'}><textarea class="textarea" rows="2" value=${note} onInput=${(e) => setNote(e.target.value)}></textarea></${EM.Field}>
        <label class="check-row small"><input type="checkbox" checked=${notify} onChange=${(e) => setNotify(e.target.checked)} />Tell the rider by app and SMS</label>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-danger-solid" disabled=${!ok} onClick=${() => {
          const d = Number(dur); const until = d ? EM.addDays(EM.TODAY, d) : null; const label = DURATIONS.find((x) => String(x[1]) === dur)[0];
          AP.setRider(r.id, (x, s) => { x.prevStatus = x.status; x.status = 'Suspended'; x.suspension = { reason, until, label, by: s.me.name, date: EM.TODAY, at: EM.nowHM(), note: note.trim() }; x.flags = (x.flags || []).filter((f) => !/^Suspended/.test(f)).concat(['Suspended · ' + reason]); });
          AP.riderAct(r.id, 'Suspended · ' + reason + ' · ' + label + (note.trim() ? ' · ' + note.trim() : ''), 'danger');
          AD.log('Suspended rider', r.id, reason + ' · ' + label);
          close(); EM.toast(r.name + ' suspended', { tone: 'warn', sub: reason + ' · ' + label + (notify ? ' · rider notified' : '') });
        }}>${EM.icon('ban', 16)}Suspend rider</button></div>`;
  }
  async function reinstate(r) {
    const note = await EM.confirm({ title: 'Reinstate ' + r.name + '?', message: (r.suspension ? 'Suspended ' + fmt.dateShort(r.suspension.date) + ' for ' + r.suspension.reason.toLowerCase() + '. ' : '') + 'The rider can go online and receive job offers again.', input: { label: 'Reason for reinstating', placeholder: 'For example: document verified, review complete' }, confirmLabel: 'Reinstate', confirmKind: 'ok' });
    if (note === false) return;
    AP.setRider(r.id, (x) => { const back = x.prevStatus && x.prevStatus !== 'Suspended' ? x.prevStatus : 'Offline'; x.status = back === 'On a job' && !AP.activeOrder(x) ? 'Offline' : back; delete x.suspension; delete x.prevStatus; x.flags = (x.flags || []).filter((f) => !/^Suspended/.test(f)); });
    AP.riderAct(r.id, 'Reinstated · ' + note, 'ok');
    AD.log('Reinstated rider', r.id, note);
    EM.toast(r.name + ' reinstated', { sub: 'Can receive job offers again' });
  }
  function message(r) {
    AP.message({
      to: r.name, sub: r.phone + ' · calls and SMS go through EasyMove',
      templates: [['Document reminder', `Hi ${r.name.split(' ')[0]}, one of your documents expires soon. Please upload the renewed copy in the rider app under Account > Documents to keep receiving jobs.`],
        ['Quality coaching', `Hi ${r.name.split(' ')[0]}, your quality score is ${r.quality}. Accepting offers you can complete and calling customers before cancelling helps it go up. Reply here if you need help.`],
        ['Job follow-up', `Hi ${r.name.split(' ')[0]}, thanks for your job today. The merchant asked us to pass on their thanks for the careful handling.`]],
      onSent: (text, ch) => { AP.riderAct(r.id, 'Message sent by ' + ch.join(' and ') + ': ' + (text.length > 70 ? text.slice(0, 70) + '…' : text)); AD.log('Messaged rider', r.id, ch.join(', ')); EM.toast('Message sent to ' + r.name, { sub: 'By ' + ch.join(' and ') }); },
    });
  }
  function adjustQuality(r) { EM.modal({ title: 'Adjust quality score', sub: r.name + ' · current score ' + r.quality + '/100', size: 'sm', render: (close) => h(AdjustQ, { r, close }) }); }
  function AdjustQ({ r, close }) {
    const [v, setV] = useState(String(r.quality));
    const [reason, setReason] = useState('');
    const [note, setNote] = useState('');
    const n = Number(v);
    const err = v === '' || isNaN(n) || n < 0 || n > 100 || Math.round(n) !== n ? 'Enter a whole number from 0 to 100' : n === r.quality ? 'Enter a different score' : '';
    const ok = !err && reason && note.trim().length >= 5;
    return html`<div class="modal-bd col gap-12">
        <${EM.Field} label="New score" required error=${v !== String(r.quality) && err}><input class="input" type="number" min="0" max="100" value=${v} onInput=${(e) => setV(e.target.value)} /></${EM.Field}>
        <${EM.Field} label="Reason" required><select class="select" value=${reason} onChange=${(e) => setReason(e.target.value)}><option value="">Choose a reason</option>${['Appeal outcome', 'Data error corrected', 'Manual quality review', 'Device fault confirmed'].map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Note" required hint="Shown on the rider's quality history"><textarea class="textarea" rows="2" value=${note} onInput=${(e) => setNote(e.target.value)}></textarea></${EM.Field}>
        ${!err && n < 65 ? h(EM.Note, { tone: 'warn' }, 'Scores below 65 trigger a deactivation review after 4 weeks.') : null}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!ok} onClick=${() => {
          const old = r.quality;
          AP.setRider(r.id, (x) => { x.quality = n; });
          AP.updRx(r.id, (x) => { const info = AP.riderInfo(Object.assign({}, r, { quality: old })); x.qEvents = (x.qEvents || info.qEvents).slice(); x.qEvents.unshift({ date: EM.TODAY, text: 'Manual adjustment ' + old + ' → ' + n + ' · ' + reason, delta: n - old }); });
          AP.riderAct(r.id, 'Quality score adjusted ' + old + ' → ' + n + ' · ' + reason + ' · ' + note.trim());
          AD.log('Adjusted quality score', r.id, old + ' → ' + n + ' · ' + reason);
          close(); EM.toast('Quality score updated', { sub: old + ' → ' + n });
        }}>Save score</button></div>`;
  }
  async function resetDevice(r) {
    const ok = await EM.confirm({ title: 'Reset device for ' + r.name + '?', message: 'The rider is signed out on all devices and must sign in again with Singpass. Use this when a phone is lost or replaced.', confirmLabel: 'Reset device', danger: true });
    if (!ok) return;
    AP.updRx(r.id, (x) => { x.device = 'Signed out ' + fmt.dateShort(EM.TODAY) + ' ' + EM.nowHM() + ' · waiting for Singpass sign-in'; });
    AP.riderAct(r.id, 'Device reset · signed out on all devices');
    AD.log('Reset rider device', r.id);
    EM.toast('Device reset', { tone: 'info', sub: r.name + ' must sign in again with Singpass' });
  }
  function exportData(r, info) {
    const data = { exported: EM.TODAY + ' ' + EM.nowHM(), by: EM.state().me.name, rider: r, documents: info.docs, strikes: info.strikes, trips: info.trips, payouts: info.payouts, notes: info.notes };
    AD.log('Exported rider data', r.id, 'PDPA data export');
    AP.download(r.id + '-data-export.json', JSON.stringify(data, null, 2), 'application/json');
  }

  /* ---------------------------------------------------------------- tab bodies */
  function Overview({ r, info, setTab }) {
    const o = AP.activeOrder(r);
    const lc = info.lic;
    const golden = o && o.id === 'EM-482913';
    const stops = o ? [o.pickup.area].concat(o.stops.map((x) => x.area)).filter((p) => EM.geo.places[p]) : [];
    const route = o ? (golden ? EM.geo.GOLDEN : stops.length > 1 ? EM.geo.route(stops) : null) : null;
    const pins = [];
    if (route) {
      pins.push({ at: route[0], type: 'pickup', label: golden ? 'Central Kitchen' : o.pickup.area });
      (golden ? [['Raffles Place', 1], ['Tanjong Pagar', 2]] : o.stops.map((x, i) => [x.area, i + 1])).forEach(([p, i]) => EM.geo.places[p] && pins.push({ at: p, type: 'drop', n: i, label: o.stops.length > 1 ? undefined : p }));
      pins.push({ on: { route: 0, t: o.progress || 0.4 }, type: 'rider', label: r.plate, dark: true });
    } else pins.push({ at: r.loc, type: 'rider', label: r.plate, sub: r.status === 'Offline' || r.status === 'Suspended' ? 'Last seen ' + r.area : r.area, dark: true, pulse: r.status !== 'Offline' && r.status !== 'Suspended' });
    return html`<div class="col gap-24">
      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${AP.Card} title="Identity" style="flex:1 1 380px" right=${h(EM.Pill, { tone: 'ok' }, 'Myinfo verified')}>
          <dl class="g-2" style="gap:16px 20px">
            <div class="col gap-2"><dt class="tiny muted strong">Residency</dt><dd class="strong" style="margin:0">${r.residency}</dd></div>
            <div class="col gap-2"><dt class="tiny muted strong">Date of birth</dt><dd class="strong" style="margin:0">${fmt.dateMed(r.dob)}</dd><dd class="tiny muted" style="margin:0">${info.born >= 1995 ? 'Born 1995 or later · CPF mandatory' : 'Born before 1995 · CPF ' + info.cpf.toLowerCase()}</dd></div>
            <div class="col gap-2"><dt class="tiny muted strong">NRIC</dt><dd class="strong row gap-6" style="margin:0">${EM.icon('lock', 14)}${info.nric}</dd><dd class="tiny muted" style="margin:0">Full NRIC visible to Driver ops only</dd></div>
            <div class="col gap-2"><dt class="tiny muted strong">Driving licence</dt><dd class="strong" style="margin:0">${r.licence}</dd><dd class="tiny muted" style="margin:0">Valid to ${fmt.dateMed(info.licenceValid)}</dd></div>
            <div class="col gap-2"><dt class="tiny muted strong">Mobile</dt><dd class="strong" style="margin:0">${r.phone}</dd><dd class="tiny muted" style="margin:0">Masked to customers</dd></div>
            <div class="col gap-2"><dt class="tiny muted strong">Payout account</dt><dd class="strong" style="margin:0">${r.bank}</dd><dd class="tiny muted" style="margin:0">Name matches Myinfo</dd></div>
          </dl>
        </${AP.Card}>
        <${AP.Card} title="Vehicle" style="flex:1.3 1 440px">
          <div class="row-t wrap gap-16">
            <div class="center" style="flex:0 1 210px;height:130px;background:var(--paper-alt);border-radius:12px;display:flex"><img src=${EM.vehicleImg(r.vehicle)} alt=${AP.vehFull(r.vehicle)} style="max-height:110px;width:auto;max-width:90%" /></div>
            <div class="col gap-6 grow" style="min-width:220px">
              <b class="sora" style="font-size:18px">${r.plate}</b>
              <span class="strong">${AP.vehFull(r.vehicle)}</span>
              <span class="tiny muted">Unladen ${fmt.num(info.unladen)} kg · max laden ${fmt.num(info.maxLaden)} kg</span>
              <div class=${'note ' + (lc.pass ? 'ok' : 'danger')} style="padding:8px 12px">${EM.icon(lc.pass ? 'circle-check' : 'circle-x', 16)}<span><b>Licence check: ${lc.pass ? 'pass' : 'fail'}.</b> ${r.vehicle === 'moto' ? 'Class 2B covers motorcycles up to 200 cc' : lc.required === 'Class 5' ? 'Class 5 covers articulated vehicles and trailers' : lc.required === 'Class 4' ? 'Class 4 covers goods vehicles over 2,500 kg unladen' : 'Class 3 covers goods vehicles up to 2,500 kg unladen'}</span></div>
            </div>
          </div>
          <div class="g-2" style="gap:12px;border-top:1px solid var(--line);padding-top:12px">
            ${['insurance', 'roadtax'].map((k) => { const d = info.docs.find((x) => x.key === k); const st = AP.docStatus(d); return html`<div class="row between gap-8" key=${k}><div class="col gap-2"><span class="tiny muted strong">${k === 'insurance' ? 'Insurance (commercial)' : 'Road tax'}</span><span class="small">Expires ${fmt.dateMed(d.expiry)}</span></div><${EM.Pill} tone=${st.tone}>${st.tone === 'ok' ? 'Valid' : st.label.split(' · ')[0]}</${EM.Pill}></div>`; })}
          </div>
        </${AP.Card}>
      </div>
      <div class="row-t wrap gap-24" style="align-items:stretch">
        <section class="card flush" style="flex:2 1 520px;overflow:hidden" aria-labelledby="job-h">
          <div class="card-hd pad"><div class="col gap-2"><h2 class="h2" id="job-h">${o ? 'Current job · ' + o.id : 'Location'}</h2><span class="tiny muted">${o ? o.merchant + ' · ' + AP.vehFull(o.vehicle) + ' · ' + o.stops.length + (o.stops.length > 1 ? ' stops' : ' stop') : r.status === 'Offline' || r.status === 'Suspended' ? 'Last known location · ' + r.area : 'Live · ' + r.area + ' · ' + r.zone + ' zone'}</span></div>
            ${o ? html`<div class="row gap-8"><${EM.Status} s=${o.status} />${o.eta && html`<span class="tiny muted">ETA ${o.eta}</span>`}<a class="btn btn-secondary btn-sm" href=${'#/orders/' + o.id}>Open order</a></div>` : html`<a class="btn btn-secondary btn-sm" href=${'#/control-tower?zone=' + encodeURIComponent(r.zone)}>Control tower</a>`}</div>
          <${EM.Map} height=${280} fit=${route ? route : { center: r.loc, km: 6 }} pad=${40} routes=${route ? [{ pts: route, progress: o.progress || 0.4 }] : []} pins=${pins} interactive ariaLabel=${'Map of ' + r.name + "'s location"} />
          ${o ? html`<div class="row wrap gap-16 small" style="padding:12px 16px;border-top:1px solid var(--line)"><span><span class="muted">Pickup</span> <b>${o.pickup.name}</b></span><span><span class="muted">Booked</span> <b>${o.created}</b></span><span><span class="muted">Distance</span> <b>${fmt.km(o.km)}</b></span><span><span class="muted">Fare</span> <b>${fmt.money(o.fare)}</b></span></div>` : null}
        </section>
        <${Strikes} r=${r} info=${info} style="flex:1 1 300px" />
      </div>
      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${AP.Card} title="This week" style="flex:1 1 300px" right=${html`<button type="button" class="btn btn-link btn-sm" onClick=${() => setTab('earnings')}>Earnings ${EM.icon('arrow-right', 14)}</button>`}>
          <span class="price-lg">${fmt.money(r.weekEarnings)}</span><span class="tiny muted">${fmt.plural(info.jobsWeek, 'job')} · ${r.onlineHrs} h online · Mon 9 – Tue 10 Nov</span>
          <div class="summary small"><div class="srow"><span>Next payout · Wed, 11 Nov</span><span>${fmt.money(info.payouts[0].amount)}</span></div><div class="srow"><span>Acceptance</span><span>${fmt.pct(r.acceptance)}</span></div></div>
        </${AP.Card}>
        <${AP.Card} title="Account" style="flex:1 1 300px">
          <dl class="kv"><dt>Home area</dt><dd>${r.area} · ${r.zone}</dd><dt>Joined</dt><dd>${fmt.dateMed(r.joined)}</dd><dt>Device</dt><dd>${info.device}</dd><dt>App language</dt><dd>English</dd></dl>
        </${AP.Card}>
        <${AP.Card} title="Latest note" style="flex:1 1 300px" right=${html`<button type="button" class="btn btn-link btn-sm" onClick=${() => setTab('notes')}>All notes ${EM.icon('arrow-right', 14)}</button>`}>
          ${info.notes.length ? html`<div class="row-t gap-10"><${EM.Avatar} name=${info.notes[0].by} size=${30} /><div class="col gap-2"><span class="small">${info.notes[0].text}</span><span class="tiny muted">${info.notes[0].by} · ${fmt.dateMed(info.notes[0].date)}</span></div></div>` : html`<p class="small muted">No notes yet.</p>`}
        </${AP.Card}>
      </div>
    </div>`;
  }

  function Strikes({ r, info, style }) {
    const removeStrike = async (st) => {
      const why = await EM.confirm({ title: 'Remove this strike?', message: st.title + ' · ' + fmt.date(st.date), input: { type: 'select', label: 'Reason', options: ['Appeal upheld', 'Applied in error', 'Customer at fault', 'Goodwill'] }, confirmLabel: 'Remove strike' });
      if (!why) return;
      AP.updRx(r.id, (x, s) => { x.strikes = EM.clone(x.strikes || info.strikes); const y = x.strikes.find((z) => z.id === st.id); y.state = 'Removed'; y.sub = 'Strike removed by ' + s.me.name + ' · ' + why.toLowerCase(); });
      AP.riderAct(r.id, 'Strike removed · ' + st.title + ' · ' + why);
      AD.log('Removed rider strike', r.id, st.title + ' · ' + why);
      EM.toast('Strike removed', { sub: st.title });
    };
    return html`<${AP.Card} title="Strikes" style=${style} right=${html`<b class="small">${info.activeStrikes} of 3 active</b>`}>
      <div class="row gap-4" aria-hidden="true">${[0, 1, 2].map((i) => html`<span key=${i} style=${'flex:1;height:4px;border-radius:9px;background:' + (i < info.activeStrikes ? '#8A5300' : 'var(--line)')}></span>`)}</div>
      ${info.strikes.length === 0 ? html`<p class="small muted">No strikes in the last 6 months.</p>` : info.strikes.map((st) => html`<div key=${st.id} class="col gap-4" style="padding:10px 0;border-bottom:1px solid var(--line-soft)">
        <div class="row between gap-8"><span class="tiny muted strong">${fmt.date(st.date)}</span><${EM.Pill} tone=${st.state === 'Active' ? 'warn' : 'neutral'}>${st.state === 'Active' ? 'Active · 1 strike' : st.state}</${EM.Pill}></div>
        <b class="small">${st.title}</b>
        <div class="row between gap-8"><span class="tiny muted">${st.state === 'Active' ? 'Expires ' + fmt.dateMed(st.expires) : st.sub}</span>${st.state === 'Active' && html`<button type="button" class="btn btn-link btn-xs" style="min-height:0" onClick=${() => removeStrike(st)}>Remove</button>`}</div>
      </div>`)}
      <span class="tiny muted">Strikes expire after 6 months. Riders can appeal within 7 days. <a href="#/riders/appeals">Appeals queue</a></span>
    </${AP.Card}>`;
  }

  function Jobs({ r, info }) {
    const wk = info.trips.filter((t) => EM.daysBetween('2026-11-09', t.date) >= 0);
    const cols = [
      { key: 'id', label: 'Order', render: (t) => (AD.order(t.id) ? html`<a class="ref" href=${'#/orders/' + t.id}>${t.id}</a>` : html`<span class="ref">${t.id}</span>`) },
      { key: 'date', label: 'Booked', sortValue: (t) => AP.abs(t.date, t.time), render: (t) => html`<span class="nowrap">${t.date === EM.TODAY ? 'Today' : fmt.dayShort(t.date)}, ${t.time}</span>` },
      { key: 'merchant', label: 'Merchant' },
      { key: 'stops', label: 'Stops', num: true },
      { key: 'status', label: 'Status', render: (t) => h(EM.Status, { s: t.status === 'Delivered' ? 'Completed' : t.status }) },
      { key: 'payout', label: 'Payout', num: true, render: (t) => html`${fmt.money(t.payout)}${t.live && ACTIVE.includes(t.status) ? html`<span class="sub"> est.</span>` : ''}` },
    ];
    return html`<${EM.DataTable} title="Jobs" sub=${'This week · ' + fmt.plural(info.jobsWeek, 'job') + ' · ' + fmt.money(r.weekEarnings) + ' · ' + fmt.num(r.trips) + ' trips since ' + fmt.dateMed(r.joined)} columns=${cols} rows=${info.trips} pageSize=${10} initialSort=${{ key: 'date', dir: 'desc' }}
      search=${{ placeholder: 'Order or merchant', keys: ['id', 'merchant'] }} filters=${[{ key: 'status', label: 'Status', options: ['Completed', 'In transit', 'Assigned', 'At pickup', 'Delivered', 'Cancelled', 'Failed'].filter((x) => info.trips.some((t) => t.status === x)) }]}
      onRowClick=${(t) => (AD.order(t.id) ? EM.go('/orders/' + t.id) : EM.toast(t.id + ' is archived', { tone: 'info', sub: 'Older orders open from Orders search' }))}
      headerRight=${html`<a class="btn btn-secondary btn-sm" href=${'#/orders?q=' + encodeURIComponent(r.name)}>Open in Orders ${EM.icon('arrow-right', 14)}</a>`}
      empty=${r.trips === 0 ? 'No jobs yet · new rider' : 'No jobs match'} />
    ${wk.length === 0 && r.trips > 0 ? null : null}`;
  }

  function Earnings({ r, info }) {
    const o = AP.activeOrder(r) || EM.state().orders.find((x) => x.riderId === r.id);
    const ahmad = info.ahmad;
    const fare = ahmad ? 137.8 : o ? o.fare : null;
    const extra = ahmad ? 2 : 0;
    const grossFare = fare != null ? EM.round2(fare + extra) : null;
    const comm = grossFare != null ? EM.round2(grossFare * 0.16) : null;
    const grossE = grossFare != null ? EM.round2(grossFare - comm) : null;
    const net = grossE != null ? EM.round2(grossE * 0.4) : null;
    const cpfOn = info.cpf !== 'Optional';
    const cpfW = cpfOn && net != null ? EM.round2(net * 0.13) : 0;
    const payout = grossE != null ? EM.round2(grossE - cpfW) : null;
    const jobId = ahmad ? 'EM-482913' : o ? o.id : null;
    const W = ['W38', 'W39', 'W40', 'W41', 'W42', 'W43', 'W44', 'W45'];
    return html`<div class="col gap-24">
      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${AP.Card} title="Earnings and wallet" style="flex:1 1 300px">
          <div class="col gap-2"><span class="tiny muted strong">This week · Mon 9 – Tue 10 Nov</span><span class="price-lg" style="font-size:30px;line-height:36px">${fmt.money(r.weekEarnings)}</span><span class="tiny muted">${fmt.plural(info.jobsWeek, 'job')} · ${r.onlineHrs} h online</span></div>
          <ul class="list" style="margin:0;padding:0;list-style:none">
            <li class="list-row" style="min-height:0"><div class="col gap-2 grow"><b class="small">Next payout · Wed, 11 Nov 2026</b><span class="tiny muted">For 2–8 Nov · batch PB-2026-W45</span></div><b class="tnum">${fmt.money(info.payouts[0].amount)}</b></li>
            <li class="list-row" style="min-height:0"><div class="col gap-2 grow"><b class="small">Last payout · Wed, 4 Nov 2026</b><span class="tiny muted">For 26 Oct – 1 Nov · paid</span></div><b class="tnum">${fmt.money(info.payouts[1].amount)}</b></li>
            <li class="list-row" style="min-height:0"><div class="col gap-2 grow"><b class="small">Cash owed</b><span class="tiny muted">No cash orders to net off</span></div><b class="tnum">S$0.00</b></li>
          </ul>
          <a class="small strong row gap-4" href="#/finance/payouts/PB-2026-W45">View payout batch PB-2026-W45 ${EM.icon('arrow-right', 14)}</a>
        </${AP.Card}>
        <${AP.Card} title=${jobId ? jobId + ' earnings' : 'Job earnings'} style="flex:1 1 300px" right=${jobId && html`<a class="small strong" href=${'#/orders/' + jobId}>Open order</a>`}>
          ${fare == null ? html`<p class="small muted">No jobs yet. Earnings appear after the first completed job.</p>` : html`
          <span class="tiny muted">${ahmad ? 'Tue 10 Nov · Kopi Lane Pte Ltd · ' + (o && o.status !== 'Delivered' ? o.status.toLowerCase() + ' · estimate' : 'completed') : fmt.dayShort(o.date) + ' · ' + o.merchant}</span>
          <div class="summary small">
            <div class="srow"><span>Fare (incl. helper and extra stop)</span><span>${fmt.money(fare)}</span></div>
            ${extra ? html`<div class="srow"><span>Waiting fee</span><span>+${fmt.money(extra)}</span></div>` : null}
            <div class="srow sub" style="border-top:1px solid var(--line);padding-top:8px"><span>Gross fare</span><span>${fmt.money(grossFare)}</span></div>
            <div class="srow"><span>Commission 16%</span><span>${fmt.money(-comm)}</span></div>
            <div class="srow sub" style="border-top:1px solid var(--line);padding-top:8px"><span>Gross earnings</span><span>${fmt.money(grossE)}</span></div>
            ${cpfOn ? html`<div class="srow"><span>CPF worker share 13% on ${fmt.money(net)} net</span><span>${fmt.money(-cpfW)}</span></div>` : html`<div class="srow"><span>CPF (optional, not opted in)</span><span>S$0.00</span></div>`}
            <div class="stotal"><span>Payout</span><span>${fmt.money(payout)}</span></div>
          </div>
          <span class="tiny muted">Net for CPF is gross earnings after the 60% fixed expense deduction.</span>`}
        </${AP.Card}>
        <${AP.Card} title="CPF status" style="flex:1 1 300px" right=${h(EM.Pill, { tone: 'neutral' }, info.cpf + ' · born ' + info.born)}>
          ${info.cpfSlip.gross > 0 && info.cpf !== 'Optional' ? html`<div class="col gap-2"><b class="small">October 2026 earnings slip</b><span class="tiny muted">${info.cpfSlip.jobs} jobs · issued 1 Nov</span></div>
          <dl class="col" style="margin:0">${[['Gross earnings', info.cpfSlip.gross], ['Net earnings for CPF', info.cpfSlip.net], ['Worker share (13%)', info.cpfSlip.worker], ['Operator share (7%)', info.cpfSlip.operator]].map(([l, v]) => html`<div key=${l} class="row between small" style="padding:9px 0;border-bottom:1px solid var(--line-soft)"><dt>${l}</dt><dd class="strong tnum" style="margin:0">${fmt.money(v)}</dd></div>`)}</dl>
          <div class="row gap-12 wrap"><a class="small strong row gap-4" href="#/finance/cpf">Open CPF run, October 2026 ${EM.icon('arrow-right', 14)}</a><button type="button" class="btn btn-link btn-sm" onClick=${() => AP.download(r.id + '-earnings-slip-2026-10.pdf', 'Earnings slip October 2026 (demo) for ' + r.name, 'application/pdf')}>Download slip</button></div>`
          : html`<p class="small muted">${info.cpf === 'Optional' ? 'Born before 1995, so CPF contributions are optional. ' + r.name.split(' ')[0] + ' has not opted in.' : 'No earnings in October 2026.'}</p>`}
        </${AP.Card}>
      </div>
      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${AP.Card} title="Weekly earnings" sub="Gross after commission, last 8 payout weeks" style="flex:1.4 1 420px">
          ${h(EM.BarChart, { data: W.map((l, i) => ({ label: l, value: info.weekly[i] })), height: 220, format: (v) => fmt.money(v, { dp: 0 }), valueLabel: 'last', ariaLabel: 'Weekly earnings' })}
        </${AP.Card}>
        <${AP.Card} flush title="Payouts" sub="Weekly · week closes Sunday 23:59, paid Wednesday" style="flex:1 1 380px">
          <div class="table-wrap"><table class="table compact"><thead><tr><th>Batch</th><th>Period</th><th class="num">Amount</th><th>Status</th></tr></thead>
            <tbody>${info.payouts.map((p) => html`<tr key=${p.id}><td>${p.id === 'PB-2026-W45' ? html`<a class="ref" href="#/finance/payouts/PB-2026-W45">${p.id}</a>` : html`<span class="ref">${p.id}</span>`}</td><td class="nowrap">${fmt.dateShort(p.from)} – ${fmt.dateShort(p.to)}</td><td class="num">${fmt.money(p.amount)}</td><td>${h(EM.Pill, { tone: p.status === 'Paid' ? 'ok' : 'info' }, p.status === 'Paid' ? 'Paid ' + fmt.dateShort(p.pay) : 'Release ' + fmt.dateShort(p.pay))}</td></tr>`)}</tbody></table></div>
        </${AP.Card}>
      </div>
    </div>`;
  }

  function Quality({ r, info }) {
    const parts = [
      ['Completion', fmt.pct(r.completion), r.completion, 35, 'Last 6 months · target 97%'],
      ['On-time arrival', fmt.pct(info.onTime), info.onTime, 25, 'Pickup and drop-off within the window'],
      ['Acceptance', fmt.pct(r.acceptance), r.acceptance, 15, 'Offers accepted, last 30 days'],
      ['Rating', r.trips ? r.rating.toFixed(1) + ' of 5' : 'New', r.trips ? (r.rating / 5) * 100 : 100, 15, 'Last 100 rated trips'],
      ['Cancellations', fmt.plural(r.cancels6m, 'cancellation'), Math.max(0, 100 - r.cancels6m * 9), 10, 'Last 6 months · ' + info.activeStrikes + ' strike' + (info.activeStrikes === 1 ? '' : 's') + ' active'],
    ];
    const labels = Array.from({ length: 12 }, (_, i) => fmt.dateShort(EM.addDays(EM.TODAY, -7 * (11 - i))));
    return html`<div class="col gap-24">
      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${AP.Card} title="Quality score" style="flex:1 1 360px" right=${html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => adjustQuality(r)}>Adjust score</button>`}>
          <div class="row-b gap-6"><span class="kpi-n" style="font-size:40px;line-height:46px">${r.quality}</span><span class="muted">/100</span>${h(EM.Pill, { tone: r.quality >= 85 ? 'ok' : r.quality >= 65 ? 'warn' : 'danger' }, r.quality >= 85 ? 'On target' : r.quality >= 65 ? 'Below target' : 'Deactivation review')}</div>
          <span class="tiny muted">Target 85 or above · below 65 for 4 weeks starts a deactivation review</span>
          <div class="col gap-12 mt-8">${parts.map(([l, v, p, w, sub]) => html`<div key=${l} class="col gap-4">
            <div class="row between small"><span><b>${l}</b> <span class="muted">· weight ${w}%</span></span><b class="tnum">${v}</b></div>
            ${h(EM.Progress, { value: p, tone: p >= 90 ? 'ok' : p >= 75 ? 'warn' : 'danger', thin: true, label: l })}
            <span class="tiny muted">${sub}</span></div>`)}</div>
        </${AP.Card}>
        <${AP.Card} title="Score over 12 weeks" style="flex:1.4 1 440px" right=${h(EM.Legend, { items: [{ label: 'Quality score', color: '#212121', line: true }, { label: 'Target 85', color: '#9E9E9E', dashed: true }] })}>
          ${h(EM.LineChart, { labels, series: [{ name: 'Quality score', values: info.qHist, color: '#212121' }, { name: 'Target', values: labels.map(() => 85), color: '#9E9E9E', dashed: true }], height: 240, yMin: Math.min(...info.qHist) >= 45 ? 40 : 20, labelEvery: 2 })}
        </${AP.Card}>
      </div>
      <${AP.Card} title="Score events" sub="What moved the score">
        <ul class="col" style="margin:0;padding:0;list-style:none">${info.qEvents.map((e, i) => html`<li key=${i} class="row gap-12" style="padding:10px 0;border-bottom:1px solid var(--line-soft)">
          <span class="tiny muted nowrap" style="min-width:90px">${fmt.dateMed(e.date)}</span><span class="small grow">${e.text}</span>
          <b class=${'small tnum ' + (e.delta > 0 ? 't-ok' : e.delta < 0 ? 't-danger' : 'muted')}>${e.delta > 0 ? '+' + e.delta : e.delta < 0 ? '−' + Math.abs(e.delta) : '0'}</b></li>`)}</ul>
      </${AP.Card}>
    </div>`;
  }

  function Documents({ r, info }) {
    const request = async (d) => {
      const ok = await EM.confirm({ title: 'Request renewal of ' + d.name.toLowerCase(), message: r.name.split(' ')[0] + ' gets a reminder in the rider app and by SMS. Reminders repeat at 14 and 3 days before expiry.', confirmLabel: 'Send request' });
      if (!ok) return;
      AP.updRx(r.id, (x) => { x.docs = x.docs || {}; x.docs[d.key] = Object.assign({}, x.docs[d.key], { requested: EM.TODAY }); });
      AP.riderAct(r.id, 'Renewal requested · ' + d.name);
      AD.log('Requested document renewal', r.id, d.name);
      EM.toast('Renewal requested', { tone: 'info', sub: d.name });
    };
    const record = (d) => EM.modal({ title: 'Record renewal', sub: d.name + ' · expires ' + fmt.dateMed(d.expiry), size: 'sm', render: (close) => h(Renewal, { r, d, close }) });
    return html`<${AP.Card} flush title="Documents" sub="Reminders at 30, 14 and 3 days · suspended automatically on expiry">
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Document</th><th>Source</th><th class="num">Expires</th><th>Status</th><th class="num">Actions</th></tr></thead>
        <tbody>${info.docs.map((d, i) => { const st = AP.docStatus(d); return html`<tr key=${d.key}>
          <td><div class="row gap-10">${h(EM.Photo, { seed: i + 4, kind: d.kind, w: 44, h: 32, radius: 6, label: 'Open ' + d.name, onClick: () => AP.viewDoc(d, { seed: i + 4 }) })}<b class="small">${d.name}</b></div></td>
          <td class="small">${d.source}</td><td class="num">${d.expiry ? fmt.dateMed(d.expiry) : 'No expiry'}</td>
          <td><${EM.Pill} tone=${st.tone}>${st.label}</${EM.Pill}></td>
          <td class="num"><div class="row gap-4" style="justify-content:flex-end">
            <button type="button" class="btn btn-ghost btn-xs" onClick=${() => AP.viewDoc(d, { seed: i + 4 })}>View</button>
            ${d.expiry && html`<button type="button" class="btn btn-ghost btn-xs" disabled=${!!d.requested} onClick=${() => request(d)}>${d.requested ? 'Requested' : 'Request renewal'}</button>`}
            ${d.expiry && html`<button type="button" class="btn btn-secondary btn-xs" onClick=${() => record(d)}>Record renewal</button>`}
          </div></td></tr>`; })}</tbody>
      </table></div>
    </${AP.Card}>`;
  }
  function Renewal({ r, d, close }) {
    const [date, setDate] = useState('');
    const [ref, setRef] = useState('');
    const err = date && EM.daysBetween(d.expiry, date) <= 0 ? 'New expiry must be after ' + fmt.dateMed(d.expiry) : date && EM.daysBetween(EM.TODAY, date) > 3650 ? 'Check the date' : '';
    const ok = date && !err && ref.trim().length >= 4;
    return html`<div class="modal-bd col gap-12">
        <${EM.Field} label="New expiry date" required error=${err}><input class="input" type="date" value=${date} min=${EM.addDays(EM.TODAY, 1)} onInput=${(e) => setDate(e.target.value)} /></${EM.Field}>
        <${EM.Field} label=${d.key === 'insurance' ? 'Policy number' : 'Reference'} required><input class="input" value=${ref} onInput=${(e) => setRef(e.target.value)} placeholder=${d.key === 'insurance' ? 'For example GV-2291847' : 'Transaction or record number'} /></${EM.Field}>
        <span class="tiny muted">The rider's next document expiry updates straight away.</span>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!ok} onClick=${() => {
          AP.updRx(r.id, (x) => { x.docs = x.docs || {}; x.docs[d.key] = { expiry: date, requested: null, ref: ref.trim() }; });
          const info = AP.riderInfo(r); const next = info.docs.map((y) => y.expiry).filter(Boolean).sort()[0];
          AP.setRider(r.id, (x) => { x.nextDocExpiry = next; x.docsExpiring = EM.daysBetween(EM.TODAY, next) <= 30 ? 1 : 0; });
          AP.riderAct(r.id, d.name + ' renewed · expires ' + fmt.dateMed(date) + ' · ' + ref.trim(), 'ok');
          AD.log('Recorded document renewal', r.id, d.name + ' to ' + date);
          close(); EM.toast(d.name + ' renewed', { sub: 'Expires ' + fmt.dateMed(date) });
        }}>Save renewal</button></div>`;
  }

  /* ---------------------------------------------------------------- page */
  function Profile({ params, query }) {
    const s = EM.useStore();
    const r = s.riders.find((x) => x.id === params.id);
    const [tab, setTab] = useState(query.tab || 'overview');
    if (!r) return html`<${AD.Shell} active="riders"><${EM.Empty} icon="user-x" title=${'Rider ' + params.id + ' not found'} sub="Check the rider ID or search the directory." action=${html`<a class="btn btn-secondary" href="#/riders">All riders</a>`} /></${AD.Shell}>`;
    const info = AP.riderInfo(r);
    const susp = r.status === 'Suspended';
    const docsSoon = info.docs.filter((d) => d.expiry && EM.daysBetween(EM.TODAY, d.expiry) <= 30).length;
    const tabs = [
      { id: 'overview', label: 'Overview' }, { id: 'jobs', label: 'Jobs', count: info.trips.length }, { id: 'earnings', label: 'Earnings' }, { id: 'quality', label: 'Quality' },
      { id: 'documents', label: 'Documents', count: docsSoon || null }, { id: 'notes', label: 'Notes and activity', count: info.notes.length || null },
    ];
    const addNote = (text) => { AP.updRx(r.id, (x, st) => { x.notes = (x.notes || info.notes).slice(); x.notes.unshift({ by: st.me.name, date: EM.TODAY, at: EM.nowHM(), text }); }); AD.log('Added rider note', r.id, text.slice(0, 60)); EM.toast('Note added'); };

    return html`<${AD.Shell} active="riders">
      <div class="row-t gap-16">
        <${EM.Avatar} name=${r.name} size=${64} tone=${susp ? 'tint' : undefined} />
        <div class="grow" style="min-width:0">
          <${EM.PageHeader} eyebrow=${h(EM.Crumbs, { items: [['Riders', '/riders'], [r.id]] })} title=${r.name}
            sub=${'Rider ID ' + r.id + ' · joined ' + fmt.dateMed(r.joined) + ' · ' + AP.vehName(r.vehicle) + ' · ' + r.plate}
            actions=${html`
              ${susp ? html`<button type="button" class="btn btn-ok" onClick=${() => reinstate(r)}>${EM.icon('rotate-ccw', 16)}Reinstate</button>` : html`<button type="button" class="btn btn-danger" onClick=${() => suspend(r)}>${EM.icon('ban', 16)}Suspend</button>`}
              <button type="button" class="btn btn-secondary" onClick=${() => message(r)}>${EM.icon('message-square', 16)}Message</button>
              <button type="button" class="btn btn-secondary" onClick=${() => setTab('jobs')}>View trips</button>
              ${h(EM.Menu, { align: 'right', width: 230, label: 'More', btnClass: 'btn btn-secondary', items: [
                { label: 'Adjust quality score', icon: 'gauge', onClick: () => adjustQuality(r) },
                { label: 'Request document renewal', icon: 'file-clock', onClick: () => setTab('documents') },
                { label: 'Reset device', icon: 'smartphone', onClick: () => resetDevice(r) },
                '-',
                { label: 'Copy rider ID', icon: 'copy', onClick: () => AP.copy(r.id, 'Rider ID') },
                { label: 'Export rider data', icon: 'download', onClick: () => exportData(r, info) },
              ] })}`}>
            <${EM.Pill} tone=${AP.riderStatusTone(r.status)}>${r.status === 'Online' ? 'Online · idle' : r.status}</${EM.Pill}>
            <${EM.Pill} tone="ok">Verified ID</${EM.Pill}>
            <${EM.Pill} tone="neutral">CPF ${info.cpf.toLowerCase()}</${EM.Pill}>
            ${r.isNew || r.trips === 0 ? h(EM.Pill, { tone: 'info' }, 'New rider') : null}
          </${EM.PageHeader}>
        </div>
      </div>

      ${susp && h(EM.Note, { tone: 'danger', title: 'Suspended' + (r.suspension ? ' · ' + r.suspension.reason : '') }, r.suspension ? 'Since ' + fmt.date(r.suspension.date) + ', ' + r.suspension.at + ' by ' + r.suspension.by + ' · ' + (r.suspension.until ? 'until ' + fmt.date(r.suspension.until) : 'until reinstated') + (r.suspension.note ? ' · ' + r.suspension.note : '') : (r.flags || []).join(' · ') || 'Suspended pending review')}

      <section aria-label="Key figures" class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr))">
        <${EM.Kpi} label="Quality score" value=${html`${r.quality}<span class="muted" style="font-size:16px">/100</span>`} sub="Target 85 or above" onClick=${() => setTab('quality')} />
        <${EM.Kpi} label="Rating" value=${r.trips ? r.rating.toFixed(1) : '—'} sub=${r.trips ? 'Last 100 rated trips' : 'No rated trips yet'} />
        <${EM.Kpi} label="Trips" value=${fmt.num(r.trips)} sub=${'Since ' + fmt.dateMed(r.joined)} onClick=${() => setTab('jobs')} />
        <${EM.Kpi} label="Completion" value=${fmt.pct(r.completion)} sub="Last 6 months" />
        <${EM.Kpi} label="Cancellations" value=${r.cancels6m} sub=${'Last 6 months · ' + info.activeStrikes + ' strike' + (info.activeStrikes === 1 ? '' : 's') + ' active'} />
      </section>

      <${EM.Tabs} tabs=${tabs} value=${tab} onChange=${setTab} />
      ${tab === 'overview' && h(Overview, { r, info, setTab })}
      ${tab === 'jobs' && h(Jobs, { r, info })}
      ${tab === 'earnings' && h(Earnings, { r, info })}
      ${tab === 'quality' && h(Quality, { r, info })}
      ${tab === 'documents' && h(Documents, { r, info })}
      ${tab === 'notes' && html`<div class="row-t wrap gap-24">
        <${AP.Card} title="Notes" style="flex:1 1 380px"><${AP.Notes} notes=${info.notes} onAdd=${addNote} /></${AP.Card}>
        <${AP.Card} title="Activity" sub="Account changes, messages and system events" style="flex:1.3 1 440px"><${AP.Activity} items=${info.activity} /></${AP.Card}>
      </div>`}
    </${AD.Shell}>`;
  }

  EM.screen('/riders/:id', Profile, { code: 'D03', title: 'Rider profile', flow: 'riders', demo: '/riders/R-20418' });
})();
