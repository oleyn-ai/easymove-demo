/* D02 · Application review — Myinfo identity, licence-to-vehicle rule, documents, liveness, training,
   background and eligibility; a checklist gates Approve. Reject / request changes with reason codes. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const AD = window.AD;
  const AP = window.AP;
  const fmt = EM.fmt;

  const SURN = ['Lim', 'Tan', 'Goh', 'Chen', 'Wong', 'Ng', 'Lee', 'Teo', 'Chua', 'Ong', 'Koh', 'Lau', 'Low', 'Sim', 'Yeo', 'Chan', 'Ho'];
  const given = (name) => { const t = name.split(/\s+/); if (t.length >= 3 && SURN.includes(t[0])) return t.slice(1).join(' '); if (t.length >= 3 && /^(Nurul|Siti|Muhammad|Mohd)$/.test(t[0])) return t.slice(0, 2).join(' '); return t[0]; };
  const ageOf = (dob) => { const [y, m, d] = dob.split('-').map(Number); const [ty, tm, td] = EM.TODAY.split('-').map(Number); return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0); };

  function messageFor(a, code) {
    const g = given(a.name); const lc = AP.licenceCheck(a.vehicle, a.licence, a.unladen);
    const alt = EM.VEHICLES.filter((v) => v.group === EM.vehicle(a.vehicle).group && AP.unladen(v.id) <= AP.CLASS3_LIMIT).pop();
    switch (code) {
      case 'AR-01': return `Hi ${g}, your ${a.licence} licence does not cover your ${EM.vehicle(a.vehicle).group === 'light' ? EM.vehicle(a.vehicle).short.toLowerCase() : EM.vehicle(a.vehicle).groupName.toLowerCase()} ${a.plate} (${fmt.num(lc.unladen)} kg unladen). Class 3 covers goods vehicles up to 2,500 kg unladen. To continue, add a ${lc.required} licence, or register a vehicle up to 2,500 kg unladen, such as a ${alt ? AP.vehFull(alt.id).replace(/^(Open|Covered) truck /, '$1 ') : 'Covered 9ft · 2 Tonne'}. Your other checks are saved.`;
      case 'AR-02': return `Hi ${g}, your commercial insurance for ${a.plate} does not show cover for goods carried for hire or reward. Please upload a policy with this use clause; your insurer can add a commercial endorsement. Your other checks are saved.`;
      case 'AR-03': return `Hi ${g}, we could not read one of your documents. Please retake the photo in good light with all four corners visible, and upload it again in the rider app. Your other checks are saved.`;
      case 'AR-04': return `Hi ${g}, the vehicle photos you uploaded do not match plate ${a.plate}. Please upload clear photos of the front, back and both sides with the plate visible.`;
      case 'AR-05': return `Hi ${g}, platform work on EasyMove is open to Singapore Citizens and Permanent Residents only, so we are unable to approve your application.`;
      case 'AR-06': return `Hi ${g}, your selfie did not match your Myinfo photo closely enough. Please retake the selfie in the rider app in good light, without glasses or a cap.`;
      default: return `Hi ${g}, we need a little more information to finish your application. Please check the rider app for details.`;
    }
  }
  const defaultCode = (a) => { const c = AP.appChecks(a); if (c.licence.s === 'fail') return 'AR-01'; if (c.insurance.s === 'fail') return 'AR-02'; if (c.liveness.s === 'fail') return 'AR-06'; if (c.residency.s === 'fail') return 'AR-05'; return 'AR-03'; };

  function docState(d) {
    if (d.state === 'pending') return { label: 'Not uploaded', tone: 'warn' };
    if (d.state === 'none') return { label: 'Not started', tone: 'neutral' };
    if (d.state === 'fail') return { label: 'Fails check', tone: 'danger' };
    if (d.expiry && EM.daysBetween(EM.TODAY, d.expiry) <= 60) return { label: 'Expiring soon', tone: 'warn' };
    return { label: d.key === 'bank' ? 'Verified' : 'Valid', tone: 'ok' };
  }

  function Review({ params }) {
    const s = EM.useStore();
    const a = (s.applications || []).find((x) => x.id === params.id);
    const [code, setCode] = useState(null);
    const [note, setNote] = useState('');
    const [nricOpen, setNricOpen] = useState(false);
    EM.useNow(30000);
    if (!a) return html`<${AD.Shell} active="applications"><${EM.Empty} icon="search-x" title=${'Application ' + params.id + ' not found'} sub="It may have been removed or the link is wrong." action=${html`<a class="btn btn-secondary" href="#/riders/applications">Back to applications</a>`} /></${AD.Shell}>`;

    const c = AP.appChecks(a);
    const st = AP.appState(a);
    const lc = c.lic;
    const list = AP.appChecklist(a);
    const blocker = list.find((x) => !x.ok);
    const pending = AP.isPending(a);
    const reason = code || defaultCode(a);
    const msg = messageFor(a, reason);
    const g = given(a.name);
    const nav = (s.applications || []).filter((x) => AP.isPending(x) || x.id === a.id);
    const idx = nav.findIndex((x) => x.id === a.id);
    const prev = nav[idx - 1]; const next = nav[idx + 1];
    const born = Number(a.dob.slice(0, 4));
    const firstFail = c.failed[0];
    const failLabel = { licence: 'Licence check failed', insurance: 'Insurance check failed', liveness: 'Liveness below 90%', background: 'Background flag', residency: 'Not eligible' }[firstFail];

    const saveNote = (text, tag) => { if (!text.trim()) return; AP.updApp(a.id, (x, st2) => { x.notes = x.notes || []; x.notes.unshift({ by: st2.me.name, date: EM.TODAY, at: EM.nowHM(), text: text.trim(), tag }); }); };
    const acceptDoc = (d) => { AP.updApp(a.id, (x) => { const y = x.docs.find((z) => z.key === d.key); y.review = 'Accepted'; y.reason = null; x.history.push(AP.histNow(d.name + ' accepted')); }); EM.toast(d.name + ' accepted', { tone: 'success' }); };
    const reuploadDoc = async (d) => {
      const r = await EM.confirm({ title: 'Request a new ' + d.name.toLowerCase().replace(/^driving licence .*/, 'driving licence'), message: g + ' gets a message in the rider app and by SMS. The application moves to Waiting for documents.', input: { type: 'select', label: 'Reason', placeholder: 'Choose a reason', options: AP.REUPLOAD_REASONS }, confirmLabel: 'Send request' });
      if (!r) return;
      AP.updApp(a.id, (x) => { const y = x.docs.find((z) => z.key === d.key); y.review = 'Re-upload requested'; y.reason = r; x.status = 'Pending documents'; x.requested = { code: 'AR-03', label: d.name + ': ' + r, date: EM.TODAY, at: EM.nowHM() }; x.history.push(AP.histNow('Re-upload requested · ' + d.name + ' · ' + r)); });
      AD.log('Requested document re-upload', a.id, d.name + ' · ' + r);
      EM.toast('Re-upload requested', { tone: 'info', sub: d.name + ' · ' + r });
    };
    const acceptAll = () => {
      const ok = a.docs.filter((d) => d.state === 'ok' && d.review !== 'Accepted');
      if (!ok.length) return;
      AP.updApp(a.id, (x) => { x.docs.forEach((d) => { if (d.state === 'ok' && d.review !== 'Accepted') d.review = 'Accepted'; }); x.history.push(AP.histNow(fmt.plural(ok.length, 'document') + ' accepted')); });
      EM.toast(fmt.plural(ok.length, 'document') + ' accepted');
    };
    const assignMe = () => { AP.updApp(a.id, (x, st2) => { x.assignee = st2.me.name; x.history.push(AP.histNow('Assigned to ' + st2.me.name)); }); AD.log('Took application', a.id, a.name); EM.toast('Assigned to you', { tone: 'info' }); };

    const approve = async () => {
      const ok = await EM.confirm({ title: 'Approve ' + a.name + '?', message: 'A rider account is created for ' + AP.vehFull(a.vehicle) + ' · ' + a.plate + '. ' + g + ' gets a welcome message and can go online after the in-app briefing.', confirmLabel: 'Approve and create rider', confirmKind: 'ok' });
      if (!ok) return;
      const rid = AP.approveApp(a.id, { note });
      setNote('');
      EM.toast(a.name + ' approved', { sub: 'Rider ' + rid + ' created · welcome SMS sent' });
      EM.push({ title: 'Welcome to EasyMove, ' + g, body: 'Your application is approved. Finish the 5-minute briefing to go online.', iconName: 'party-popper', time: EM.nowHM(), href: '/riders/' + rid });
    };
    const requestChanges = () => EM.modal({ title: 'Request changes from ' + a.name, sub: reason + ' · ' + (AP.APP_REASONS.find((r) => r.code === reason) || {}).label, size: 'lg', render: (close) => h(RequestForm, { a, close, msg, reason, note, onDone: () => setNote('') }) });
    const reject = async () => {
      const r = AP.APP_REASONS.find((x) => x.code === reason);
      const ok = await EM.confirm({ title: 'Reject ' + a.name + '?', message: 'Reason ' + r.code + ' · ' + r.label + '. ' + (r.code === 'AR-05' ? 'A MOM case is opened and a 24-month debarment is recorded. ' : '') + 'The applicant receives this message:', content: html`<div class="summary small">${msg}</div>`, confirmLabel: 'Reject application', danger: true });
      if (!ok) return;
      if (note.trim()) saveNote(note, 'Rejection');
      AP.rejectApp(a.id, reason, note.trim());
      setNote('');
      EM.toast(a.name + ' rejected', { tone: 'warn', sub: r.code + ' · message sent by app and SMS' });
    };

    const scaleMax = Math.max(3500, Math.ceil((lc.unladen * 1.15) / 500) * 500);
    const pct = (v) => EM.clamp((v / scaleMax) * 100, 0, 100);
    const licTone = lc.pass ? 'ok' : 'danger';

    return html`<${AD.Shell} active="applications">
      <${EM.PageHeader} eyebrow=${h(EM.Crumbs, { items: [['Riders', '/riders'], ['Applications', '/riders/applications'], [a.id]] })} title=${a.name}
        sub=${'Applied ' + fmt.date(a.date) + ', ' + a.time + ' · ' + (pending ? 'in queue ' : 'decided after ') + AP.fmtAge(AP.appAge(a)) + ' · ' + AP.vehFull(a.vehicle)}
        actions=${html`
          <a class="btn btn-secondary" href="#/riders/applications">${EM.icon('arrow-left', 16)}Back to applications</a>
          <div class="row gap-4">
            <button type="button" class="btn btn-secondary btn-icon" aria-label="Previous applicant" disabled=${!prev} onClick=${() => prev && EM.go('/riders/applications/' + prev.id)}>${EM.icon('chevron-left', 18)}</button>
            <span class="small muted tnum nowrap" style="padding:0 6px">${idx + 1} of ${nav.length}</span>
            <button type="button" class="btn btn-secondary" disabled=${!next} onClick=${() => next && EM.go('/riders/applications/' + next.id)}>Next applicant ${EM.icon('chevron-right', 16)}</button>
          </div>`}>
        <${EM.Pill} tone=${st.tone}>${st.label}</${EM.Pill}>
        ${failLabel && pending ? h(EM.Pill, { tone: 'danger' }, failLabel) : null}
        ${a.riderId ? html`<a class="pill info nodot" href=${'#/riders/' + a.riderId}>Rider ${a.riderId}</a>` : null}
      </${EM.PageHeader}>

      <div class="row-t wrap gap-24" style="align-items:flex-start">
        <div class="col gap-24" style="flex:2 1 560px;min-width:0">

          <${AP.Card} title="Identity from Myinfo" id="myinfo-h" right=${a.myinfo ? h(EM.Pill, { tone: 'ok' }, 'Verified with Myinfo · ' + fmt.dateShort(a.date) + ' ' + fmt.date(a.date).slice(-4) + ', ' + fmt.hm(fmt.toMins(a.time) + 2)) : h(EM.Pill, { tone: 'warn' }, 'Myinfo pending')}>
            <dl class="g-3" style="gap:18px 20px">
              <div class="col gap-2"><dt class="tiny muted strong">Name</dt><dd class="strong" style="margin:0">${a.name}</dd></div>
              <div class="col gap-2"><dt class="tiny muted strong">NRIC</dt><dd style="margin:0" class="row gap-6 strong">${EM.icon('lock', 14)}<span class="tnum">${nricOpen ? a.nric.replace('••••', '98' + String(a.blk || 5) + '5') : a.nric}</span>
                <button type="button" class="btn btn-link btn-xs" style="min-height:0" onClick=${async () => { if (nricOpen) { setNricOpen(false); return; } const r = await EM.confirm({ title: 'Show full NRIC?', message: 'Access is logged with your name and reason. It hides again after 30 seconds.', input: { type: 'select', label: 'Reason', options: ['Identity mismatch check', 'MOM or SPF request', 'Applicant asked for help'] }, confirmLabel: 'Show NRIC' }); if (!r) return; AD.log('Viewed full NRIC', a.id, r); setNricOpen(true); setTimeout(() => setNricOpen(false), 30000); }}>${nricOpen ? 'Hide' : 'Show'}</button></dd>
                <dd class="tiny muted" style="margin:0">Full NRIC visible to Driver ops only · never stored as an image</dd></div>
              <div class="col gap-2"><dt class="tiny muted strong">Date of birth</dt><dd class="row gap-8 wrap strong" style="margin:0">${fmt.dateMed(a.dob)} ${h(EM.Pill, { tone: 'neutral' }, born >= 1995 ? 'CPF mandatory' : 'CPF optional')}</dd>
                <dd class="tiny muted" style="margin:0">${born >= 1995 ? 'Born 1995 or later' : 'Born before 1995'} · age ${ageOf(a.dob)}</dd></div>
              <div class="col gap-2"><dt class="tiny muted strong">Residency</dt><dd class="strong" style="margin:0">${a.residency}</dd><dd class=${'tiny ' + (c.residency.s === 'pass' ? 'muted' : 't-danger')} style="margin:0">${c.residency.s === 'pass' ? 'Eligible for platform work' : 'Not eligible · report to MOM'}</dd></div>
              <div class="col gap-2"><dt class="tiny muted strong">Registered address</dt><dd class="strong" style="margin:0">${a.address}</dd></div>
              <div class="col gap-2"><dt class="tiny muted strong">Mobile</dt><dd class="strong tnum" style="margin:0">${a.mobileMasked}</dd><dd class="tiny muted" style="margin:0">Matches the rider app sign-up number</dd></div>
            </dl>
          </${AP.Card}>

          <section class="card col gap-16" style=${lc.pass ? 'border-color:#BFE3CF;background:#F6FBF8' : 'border-color:#F4B7B9;background:#FFF5F5'} aria-labelledby="rule-h">
            <div class="row-t gap-10">
              <span class=${'t-' + (lc.pass ? 'ok' : 'danger')} style="margin-top:2px">${EM.icon(lc.pass ? 'circle-check' : 'circle-x', 22)}</span>
              <div class="col gap-2"><h2 class=${'h2 t-' + (lc.pass ? 'ok' : 'danger')} id="rule-h">${a.licencePending ? 'Licence-vehicle rule pending' : lc.pass ? 'Licence-vehicle rule passed' : 'Licence-vehicle rule failed'}</h2>
                <p class="strong">${a.licence} holder; ${AP.vehFull(a.vehicle)}, ${fmt.num(lc.unladen)} kg unladen, ${lc.pass ? 'covered by ' + a.licence : 'needs ' + lc.required}</p></div>
            </div>
            <div class="row-t wrap gap-16">
              <div class="center" style="flex:0 1 240px;height:170px;background:#fff;border-radius:12px;display:flex"><img src=${EM.vehicleImg(a.vehicle)} alt=${AP.vehFull(a.vehicle)} style="max-height:140px;width:auto;max-width:90%" /></div>
              <div class="col gap-14 grow" style="gap:14px;min-width:240px">
                <div class="g-2" style="gap:12px">
                  <div class="col gap-2"><span class="tiny muted strong">Licence (Myinfo)</span><b>${a.licence}</b><span class="tiny muted">Valid to ${fmt.dateMed(a.licenceValid)}</span></div>
                  <div class="col gap-2"><span class="tiny muted strong">Vehicle (LTA vehicle record)</span><b>${a.plate} · unladen ${fmt.num(lc.unladen)} kg</b><span class="tiny muted">Max laden ${fmt.num(a.maxLaden)} kg</span></div>
                </div>
                ${a.vehicle !== 'moto' ? html`<div class="col gap-6"><span class="tiny muted strong">Rule</span><b class="small">Class 3 covers goods vehicles up to 2,500 kg unladen.${lc.required === 'Class 5' ? ' Trailers need Class 5.' : ''}</b>
                  <div style="position:relative;height:12px;border-radius:999px;background:#fff;border:1px solid var(--line);margin-top:6px" role="img" aria-label=${'Unladen weight ' + fmt.num(lc.unladen) + ' kg against the 2,500 kg limit'}>
                    <span style=${'position:absolute;left:0;top:0;bottom:0;border-radius:999px;width:' + pct(lc.unladen) + '%;background:' + (!lc.pass ? 'var(--red-deep)' : lc.unladen > 2500 ? 'var(--ink)' : 'var(--ok)')}></span>
                    <span style=${'position:absolute;top:-5px;bottom:-5px;width:2px;background:var(--ink);left:' + pct(2500) + '%'}></span>
                  </div>
                  <div class="row between tiny muted"><span>0 kg</span><span class="strong t-ink">Limit 2,500 kg</span><span>${fmt.num(scaleMax)} kg</span></div>
                  ${lc.over > 0 ? html`<span class=${'tiny strong t-' + licTone}>${fmt.num(lc.over)} kg over the Class 3 limit${lc.pass ? ' · covered by ' + a.licence : ''}</span>` : html`<span class="tiny strong t-ok">${fmt.num(2500 - lc.unladen)} kg under the Class 3 limit</span>`}
                </div>` : html`<span class="small muted">Motorcycles need Class 2B, 2A or 2. ${a.licence} covers this vehicle.</span>`}
              </div>
            </div>
            ${!lc.pass && !a.licencePending ? html`<div class="card" style="border:0"><b class="small">Ways forward for the applicant</b>
              <ol class="small" style="margin:6px 0 0;padding-left:20px;line-height:24px"><li>Add a ${lc.required} licence to this application.</li><li>Register a vehicle up to 2,500 kg unladen, for example a Covered 9ft · 2 Tonne.</li></ol></div>` : null}
          </section>

          <${AP.Card} flush title="Documents" id="docs-h" sub=${a.docs.filter((d) => d.state === 'ok').length + ' on file · ' + a.docs.filter((d) => d.expiry && EM.daysBetween(EM.TODAY, d.expiry) <= 60).length + ' expiring within 60 days · ' + a.docs.filter((d) => d.review === 'Accepted').length + ' accepted'}
            right=${pending && html`<button type="button" class="btn btn-secondary btn-sm" disabled=${!a.docs.some((d) => d.state === 'ok' && d.review !== 'Accepted')} onClick=${acceptAll}>${EM.icon('check-check', 16)}Accept all on file</button>`}>
            <div class="table-wrap"><table class="table">
              <thead><tr><th>Document</th><th>Status and expiry</th><th>Source and check</th><th class="num">Review</th></tr></thead>
              <tbody>${a.docs.map((d, i) => { const ds = docState(d); const has = d.state !== 'pending' && d.state !== 'none'; return html`<tr key=${d.key}>
                <td><div class="row gap-10">${has ? h(EM.Photo, { seed: i + 2, kind: d.kind, w: 44, h: 32, radius: 6, label: 'Open ' + d.name, onClick: () => AP.viewDoc(Object.assign({}, d, { source: d.source }), { seed: i + 2, onAccept: pending && d.review !== 'Accepted' ? () => acceptDoc(d) : null, onReject: pending ? () => reuploadDoc(d) : null }) }) : html`<span class="center" style="width:44px;height:32px;border:1.5px dashed var(--line);border-radius:6px;display:flex;color:var(--ink-faint)">${EM.icon('file-question', 16)}</span>`}<b class="small" style="min-width:96px">${d.name}</b></div></td>
                <td><div class="col gap-2" style="align-items:flex-start"><${EM.Pill} tone=${ds.tone}>${ds.label}</${EM.Pill}><span class="sub nowrap">${d.expiry ? 'Expires ' + fmt.dateMed(d.expiry) : has ? 'No expiry' : 'Not on file'}</span></div></td>
                <td class="tiny" style="min-width:140px;line-height:17px">${String(d.check || d.source).split(' · ').map((p, j) => html`${j ? ' · ' : ''}<span class=${/does not cover|missing|Not uploaded/.test(p) ? 't-danger' : ''}>${p}</span>`)}${d.reason ? html`<div class="tiny t-warn">Re-upload: ${d.reason}</div>` : null}</td>
                <td class="num"><div class="row gap-4" style="justify-content:flex-end">
                  ${d.review === 'Accepted' ? h(EM.Pill, { tone: 'ok' }, 'Accepted') : d.review === 'Re-upload requested' ? h(EM.Pill, { tone: 'warn' }, 'Requested') : null}
                  ${pending && has && d.review !== 'Accepted' && html`<button type="button" class="btn btn-ok btn-xs" onClick=${() => acceptDoc(d)} disabled=${d.state === 'fail'} title=${d.state === 'fail' ? 'Fails an automatic check' : ''}>Accept</button>`}
                  ${pending && has && html`<button type="button" class="btn btn-ghost btn-xs btn-icon" aria-label=${'Request re-upload of ' + d.name} title="Request re-upload" onClick=${() => reuploadDoc(d)}>${EM.icon('rotate-ccw', 15)}</button>`}
                  ${pending && !has && html`<button type="button" class="btn btn-secondary btn-xs" onClick=${() => { AP.updApp(a.id, (x) => x.history.push(AP.histNow('Reminder sent: upload ' + d.name.toLowerCase()))); EM.toast('Reminder sent to ' + g, { tone: 'info', sub: 'Upload ' + d.name.toLowerCase() }); }}>Send reminder</button>`}
                </div></td></tr>`; })}</tbody>
            </table></div>
          </${AP.Card}>

          <div class="row-t wrap gap-24" style="align-items:stretch">
            <${AP.Card} title="Liveness" id="live-h" style="flex:1 1 260px" right=${a.liveness == null ? h(EM.Pill, { tone: 'warn' }, 'Pending') : a.liveness >= 90 ? h(EM.Pill, { tone: 'ok' }, 'Passed') : h(EM.Pill, { tone: 'danger' }, 'Below threshold')}>
              <div class="row gap-12"><${EM.Avatar} name=${a.name} size=${52} />
                <div class="col gap-2"><b>${a.liveness == null ? 'Selfie check not taken yet' : 'Match ' + a.liveness + '% with Myinfo photo'}</b><span class="tiny muted">Selfie check · ${a.liveness == null ? 'waiting for the applicant' : fmt.dateShort(a.date) + ' ' + fmt.hm(fmt.toMins(a.time) + 5)} · pass mark 90%</span></div></div>
              ${a.liveness != null && h(EM.Progress, { value: a.liveness, tone: a.liveness >= 90 ? 'ok' : 'danger', label: 'Selfie match' })}
              <p class="tiny muted">Photos are compared automatically and are not shown in the admin panel.</p>
              ${pending && a.liveness != null && a.liveness < 90 && html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => { AP.updApp(a.id, (x) => { x.status = 'Pending documents'; x.history.push(AP.histNow('New selfie requested')); }); AD.log('Requested new selfie', a.id); EM.toast('New selfie requested', { tone: 'info', sub: g + ' is asked to retake it in the app' }); }}>Request a new selfie</button>`}
            </${AP.Card}>
            <${AP.Card} title="Training" id="train-h" style="flex:1 1 260px" right=${h(EM.Pill, { tone: a.training >= 5 ? 'ok' : a.training === 0 ? 'neutral' : 'warn' }, a.training + ' of 5 complete')}>
              <ul class="col gap-6" style="margin:0;padding:0;list-style:none">${AP.trainingModules(a.vehicle, a.unladen).map((m, i) => html`<li key=${i} class="row gap-8 small">${i < a.training ? html`<span class="t-ok">${EM.icon('check', 16)}</span>` : html`<span class="faint">${EM.icon('circle', 16)}</span>`}<span class=${i < a.training ? '' : 'strong'}>${m}${i < a.training ? '' : ': not started'}</span></li>`)}</ul>
              <div class="row between small" style="border-top:1px solid var(--line-soft);padding-top:10px"><span class="muted">Final quiz</span><b>${a.training >= 5 ? (16 + ((a.blk || 3) % 5)) + ' of 20 · pass (80% needed)' : 'Unlocks after all modules'}</b></div>
            </${AP.Card}>
          </div>

          <${AP.Card} title="Background and eligibility" id="bg-h" right=${h(EM.Pill, { tone: a.background === 'clear' ? 'ok' : a.background === 'flag' ? 'danger' : 'warn' }, a.background === 'clear' ? 'All clear' : a.background === 'flag' ? 'Flagged' : 'Checks running')}>
            <div class="g-3" style="gap:16px">
              <div class="col gap-2"><span class="tiny muted strong">Criminal record (SPF)</span><b class="small">${a.background === 'pending' ? 'Check running · usually 24 h' : 'No record found'}</b><span class="tiny muted">${a.background === 'pending' ? 'Requested ' + fmt.dateShort(a.date) : 'Checked ' + fmt.dateShort(a.date)}</span></div>
              <div class="col gap-2"><span class="tiny muted strong">Driving record (LTA)</span><b class="small">${a.background === 'pending' ? 'Pending' : '0 demerit points · no suspensions'}</b><span class="tiny muted">Last 24 months</span></div>
              <div class="col gap-2"><span class="tiny muted strong">CPF and residency</span><b class="small">${c.residency.s === 'pass' ? a.residency + ' · eligible' : 'Not eligible'}</b><span class="tiny muted">${born >= 1995 ? 'CPF contributions mandatory (born 1995 or later)' : 'CPF optional · can opt in'}</span></div>
            </div>
          </${AP.Card}>
        </div>

        <div class="col gap-24" style="flex:1 1 330px;min-width:0;max-width:440px">
          ${pending ? html`<section class="card col gap-14" style="gap:14px" aria-labelledby="decision-h">
            <div class="card-hd"><h2 class="h2" id="decision-h">Decision</h2>${a.assignee === s.me.name ? h(EM.Pill, { tone: 'info' }, 'Assigned to you') : html`<button type="button" class="btn btn-ghost btn-xs" onClick=${assignMe}>${EM.icon('user-check', 14)}${a.assignee ? 'Take over from ' + a.assignee.split(' ')[0] : 'Assign to me'}</button>`}</div>
            <ul class="col gap-6" style="margin:0;padding:0;list-style:none" aria-label="Approval checklist">
              ${list.map((it) => html`<li key=${it.id} class="row gap-8 small">
                ${it.id === 'photos' ? html`<input type="checkbox" id="chk-photos" checked=${!!a.photosOk} onChange=${(e) => { const v = e.target.checked; AP.updApp(a.id, (x) => { x.photosOk = v; }); }} />`
                  : html`<span class=${it.ok ? 't-ok' : 't-danger'} style="display:flex">${EM.icon(it.ok ? 'circle-check' : 'circle-x', 18)}</span>`}
                ${it.id === 'photos' ? html`<label for="chk-photos" class=${it.ok ? '' : 'strong'} style="cursor:pointer">${it.label}</label>` : html`<span class=${it.ok ? '' : 'strong'}>${it.label}</span>`}
                ${it.id === 'photos' ? html`<button type="button" class="btn btn-link btn-xs" style="min-height:0;margin-left:auto" onClick=${() => EM.viewPhoto({ seed: (a.blk || 3) + 1, kind: 'load', title: 'Vehicle photos · ' + a.plate, stamp: 'Uploaded ' + fmt.dateShort(a.date) })}>View</button>` : null}
              </li>`)}
            </ul>
            <button type="button" id="approve-btn" class="btn btn-ok btn-block" disabled=${!!blocker} onClick=${approve} aria-describedby="approve-reason">${EM.icon('check', 18)}Approve</button>
            ${blocker ? html`<span class="tiny muted row gap-6" id="approve-reason">${EM.icon('lock', 13)}Blocked: ${blocker.block}</span>` : html`<span class="tiny t-ok row gap-6" id="approve-reason">${EM.icon('circle-check', 13)}Every check passed · ready to approve</span>`}
            <div class="divider"></div>
            <fieldset class="col gap-8" style="border:0;padding:0;margin:0"><legend class="label" style="margin-bottom:8px">Reason</legend>
              ${AP.APP_REASONS.map((r) => html`<label key=${r.code} class=${'option-card ' + (reason === r.code ? 'on' : '')} style="padding:10px 12px;align-items:flex-start">
                <input type="radio" name="reason" checked=${reason === r.code} onChange=${() => setCode(r.code)} style="margin-top:1px" />
                <span class="col gap-2 grow"><span class="small strong">${r.label}</span>${r.sub && html`<span class="tiny muted">${r.sub}</span>`}</span><span class="tiny muted">${r.code}</span></label>`)}
            </fieldset>
            <div class="col gap-6"><span class="label">Message to applicant</span>
              <div class="summary" style="gap:6px"><span class="tiny muted">Preview · sent in the rider app and by SMS</span><p class="small">${msg}</p></div></div>
            <${EM.Field} label="Internal note"><textarea class="textarea" rows="3" placeholder="Visible to staff only" value=${note} onInput=${(e) => setNote(e.target.value)}></textarea></${EM.Field}>
            <button type="button" class="btn btn-primary btn-block" disabled=${reason === 'AR-05'} onClick=${requestChanges}>${EM.icon('send', 16)}Request changes</button>
            <button type="button" class="btn btn-danger btn-block" onClick=${reject}>Reject</button>
            <span class="tiny muted row gap-6">${EM.icon('file-text', 13)}Decisions are logged with your name and reason code</span>
          </section>` : html`<section class="card col gap-12" aria-labelledby="decision-h">
            <div class="card-hd"><h2 class="h2" id="decision-h">Decision</h2>${h(EM.Pill, { tone: st.tone }, st.label)}</div>
            <dl class="kv"><dt>Outcome</dt><dd>${a.decision ? a.decision.outcome : a.status}${a.decision && a.decision.code ? ' · ' + a.decision.code : ''}</dd>
              ${a.decision && a.decision.reason ? html`<dt>Reason</dt><dd>${a.decision.reason}</dd>` : null}
              <dt>Decided by</dt><dd>${a.decision ? a.decision.by : '—'}</dd><dt>When</dt><dd>${a.decision ? fmt.date(a.decision.date) + ', ' + a.decision.at : '—'}</dd>
              ${a.decision && a.decision.note ? html`<dt>Note</dt><dd>${a.decision.note}</dd>` : null}</dl>
            ${a.riderId ? html`<a class="btn btn-dark btn-block" href=${'#/riders/' + a.riderId}>Open rider profile ${a.riderId}</a>` : null}
            ${a.status === 'Rejected' ? html`<button type="button" class="btn btn-secondary btn-block" onClick=${async () => { const r = await EM.confirm({ title: 'Reopen this application?', message: 'It goes back to In review and the applicant is told a reviewer is looking again.', input: { label: 'Reason', placeholder: 'Why reopen?' }, confirmLabel: 'Reopen' }); if (!r) return; AP.updApp(a.id, (x) => { x.status = 'In review'; x.decision = null; x.history.push(AP.histNow('Reopened · ' + r)); }); AD.log('Reopened application', a.id, r); EM.toast('Application reopened', { tone: 'info' }); }}>Reopen application</button>` : null}
            ${next ? html`<a class="btn btn-secondary btn-block" href=${'#/riders/applications/' + next.id}>Next applicant · ${next.name}</a>` : null}
          </section>`}

          <${AP.Card} title="Application history" id="hist-h">
            <ol class="col" style="margin:0;padding:0;list-style:none">${a.history.slice().sort((x, y) => AP.abs(x.date, x.at) - AP.abs(y.date, y.at)).map((it, i) => html`<li key=${i} class="row-t gap-14" style="gap:14px;padding:10px 0;border-bottom:1px solid var(--line-soft)">
              <span class="small strong tnum" style="min-width:40px">${it.at}</span>
              <span class="col gap-2"><span class=${'small strong ' + (it.tone === 'danger' ? 't-danger' : it.tone === 'ok' ? 't-ok' : '')}>${it.title}</span><span class="tiny muted">${fmt.dayShort(it.date)} · ${it.by}</span></span></li>`)}</ol>
          </${AP.Card}>

          ${(a.notes || []).length > 0 && html`<${AP.Card} title="Internal notes" id="notes-h">
            ${a.notes.map((n, i) => html`<div key=${i} class="row-t gap-10"><${EM.Avatar} name=${n.by} size=${28} /><div class="col gap-2"><span class="small">${n.text}</span><span class="tiny muted">${n.by} · ${fmt.dateShort(n.date)}, ${n.at}${n.tag ? ' · ' + n.tag : ''}</span></div></div>`)}
          </${AP.Card}>`}
        </div>
      </div>
    </${AD.Shell}>`;
  }

  function RequestForm({ a, close, msg, reason, note, onDone }) {
    const [text, setText] = useState(msg);
    const [ch, setCh] = useState(['Rider app', 'SMS']);
    const ok = text.trim().length >= 20 && ch.length;
    return html`<div class="modal-bd col gap-12">
        <p class="small muted">The application moves to Waiting for documents. ${given(a.name)} is reminded after 24 hours if nothing changes.</p>
        <${EM.Field} label="Message" hint=${text.length + ' characters' + (ch.includes('SMS') ? ' · ' + Math.ceil(text.length / 153) + ' SMS' : '')}><textarea class="textarea" rows="6" value=${text} onInput=${(e) => setText(e.target.value)}></textarea></${EM.Field}>
        <div class="row gap-8 wrap"><span class="label">Send by</span>${['Rider app', 'SMS', 'Email'].map((c) => html`<${EM.Chip} key=${c} sm on=${ch.includes(c)} onClick=${() => setCh(ch.includes(c) ? ch.filter((x) => x !== c) : ch.concat([c]))}>${c}</${EM.Chip}>`)}</div>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!ok} onClick=${() => {
          AP.requestChanges(a.id, reason, text.trim());
          if (note && note.trim()) AP.updApp(a.id, (x, s) => { x.notes = x.notes || []; x.notes.unshift({ by: s.me.name, date: EM.TODAY, at: EM.nowHM(), text: note.trim(), tag: 'Changes requested' }); });
          onDone(); close();
          EM.toast('Changes requested from ' + a.name, { sub: 'Sent by ' + ch.join(', ') + ' · status: Waiting for documents' });
        }}>${EM.icon('send', 16)}Send request</button></div>`;
  }

  EM.screen('/riders/applications/:id', Review, { code: 'D02', title: 'Application review', flow: 'riders', demo: '/riders/applications/APP-77141' });
})();
