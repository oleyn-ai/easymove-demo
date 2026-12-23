/* admin area helpers (_people.js) — riders, applications, appeals and merchants.
   Seeds: applications, appeals, pplRider (per-rider extras), pplMerchant (per-merchant extras).
   Helpers + small shared components live on window.AP. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const fmt = EM.fmt;
  const AD = window.AD;
  const AP = (window.AP = window.AP || {});

  /* ------------------------------------------------------------ vehicles + licences */
  /* LTA-style unladen / max laden weights per catalogue vehicle (kg). GBK 4821M (cov9) = 2,180 / 4,500. */
  const VSPEC = {
    moto: [150, 330], car: [1320, 1900], open7: [1650, 3500], open9: [2150, 4500], open12: [2950, 6000], open14: [3650, 7500], open16: [4400, 10000],
    open18: [5600, 14000], open20: [7200, 18000], cov7: [1780, 3500], cov9: [2180, 4500], cov12: [2980, 6000], cov14: [3700, 7500], cov16: [4600, 10000],
    cov18: [5800, 12000], cov23: [8900, 22000], trl20: [7600, 26000], trl40: [8800, 40000],
  };
  AP.VSPEC = VSPEC;
  AP.CLASS3_LIMIT = 2500;
  AP.unladen = (vid, override) => override || (VSPEC[vid] || [2000])[0];
  AP.maxLaden = (vid, override) => override || (VSPEC[vid] || [0, 4000])[1];
  AP.vehName = (vid) => { const v = EM.vehicle(vid); return v.group === 'light' ? v.name : v.groupName + ' ' + v.name.split(' · ')[0]; };
  AP.vehTon = (vid) => { const v = EM.vehicle(vid); return v.group === 'light' ? '' : v.name.split(' · ')[1]; };
  AP.vehFull = (vid) => { const v = EM.vehicle(vid); return v.group === 'light' ? v.name : v.groupName + ' ' + v.name; };
  AP.requiredClass = (vid, unladen) => {
    const v = EM.vehicle(vid);
    if (vid === 'moto') return 'Class 2B';
    if (v.group === 'trailer') return 'Class 5';
    return AP.unladen(vid, unladen) <= AP.CLASS3_LIMIT ? 'Class 3' : 'Class 4';
  };
  const RANK = { 'Class 3': 3, 'Class 4': 4, 'Class 5': 5 };
  AP.licenceCovers = (lic, req) => {
    if (req === 'Class 2B') return /Class 2/.test(lic || '');
    return (RANK[lic] || 0) >= (RANK[req] || 99);
  };
  AP.licenceCheck = (vid, lic, unladenOverride) => {
    const unladen = AP.unladen(vid, unladenOverride);
    const required = AP.requiredClass(vid, unladen);
    const pass = AP.licenceCovers(lic, required);
    return { pass, required, unladen, limit: AP.CLASS3_LIMIT, over: Math.max(0, unladen - AP.CLASS3_LIMIT), heavy: required === 'Class 4' || required === 'Class 5' };
  };

  /* ------------------------------------------------------------ time */
  const BASE_DAY = '2026-11-01';
  AP.abs = (date, hm) => EM.daysBetween(BASE_DAY, date) * 1440 + fmt.toMins(hm || '00:00');
  AP.nowAbs = () => AP.abs(EM.TODAY, '00:00') + Math.floor(EM.nowMins());
  AP.fmtAge = (m) => {
    m = Math.max(0, Math.round(m));
    if (m < 60) return m + ' min';
    if (m < 1440) return Math.max(1, Math.round(m / 60)) + ' h';
    let d = Math.floor(m / 1440); let hh = Math.round((m - d * 1440) / 60);
    if (hh === 24) { d += 1; hh = 0; }
    return d + ' d ' + hh + ' h';
  };
  AP.whenShort = (date, hm) => (date === EM.TODAY ? 'Today' : fmt.dayShort(date)) + (hm ? ', ' + hm : '');
  AP.daysLeftLabel = (iso) => {
    if (!iso) return 'No expiry';
    const d = EM.daysBetween(EM.TODAY, iso);
    if (d < 0) return 'Expired ' + fmt.dateShort(iso);
    if (d >= 730) return Math.floor(d / 365) + ' yrs left';
    if (d >= 90) return Math.floor(d / 30.4) + ' months left';
    return fmt.plural(d, 'day') + ' left';
  };
  AP.docStatus = (d) => {
    if (d.review === 'Re-upload requested' || d.requested) return { label: d.requested ? 'Renewal requested' : 'Re-upload requested', tone: 'warn' };
    if (!d.expiry) return { label: d.key === 'bank' ? 'Verified' : 'Valid', tone: 'ok' };
    const days = EM.daysBetween(EM.TODAY, d.expiry);
    if (days < 0) return { label: 'Expired', tone: 'danger' };
    if (days <= 30) return { label: 'Expiring · ' + fmt.plural(days, 'day') + ' left', tone: 'warn' };
    return { label: 'Valid · ' + AP.daysLeftLabel(d.expiry), tone: 'ok' };
  };

  /* ------------------------------------------------------------ files + validation */
  AP.download = (name, text, mime) => {
    try {
      const blob = new Blob([text], { type: (mime || 'text/csv') + ';charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 800);
    } catch (e) { /* download unavailable */ }
    EM.toast('Downloading ' + name, { tone: 'info' });
  };
  AP.csv = (cols, rows) => [cols.map((c) => c[0])].concat(rows.map((r) => cols.map((c) => c[1](r))))
    .map((line) => line.map((v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\n');
  AP.copy = (text, label) => { try { navigator.clipboard && navigator.clipboard.writeText(text); } catch (e) { /* ignore */ } EM.toast((label || 'Copied') + ' copied', { tone: 'info', sub: text }); };
  /* Singapore UEN: business 8 digits + letter, local company yyyy + 5 digits + letter, others T/S/R yy + 2 letters + 4 digits + letter */
  AP.validUEN = (u) => /^(\d{8}[A-Z]|(19|20)\d{2}\d{5}[A-Z]|[TSR]\d{2}[A-Z]{2}\d{4}[A-Z])$/.test(String(u || '').trim().toUpperCase());
  AP.validEmail = (e) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(e || '').trim());
  AP.validSgPhone = (p) => /^[3689]\d{7}$/.test(String(p || '').replace(/\D/g, '').replace(/^65(?=\d{8}$)/, ''));
  AP.fmtSgPhone = (p) => { const d = String(p || '').replace(/\D/g, '').replace(/^65(?=\d{8}$)/, ''); return '+65 ' + d.slice(0, 4) + ' ' + d.slice(4); };

  /* ------------------------------------------------------------ shared UI bits */
  AP.FilterCard = ({ children, onReset, views, view, onView, resetOn }) => html`<section class="card col gap-12" aria-label="Filters">
    <div class="row-t wrap gap-12" style="align-items:flex-end">
      ${children}
      ${onReset && html`<button type="button" class="btn btn-link btn-sm" style="height:40px" disabled=${resetOn === false} onClick=${onReset}>Reset</button>`}
    </div>
    ${views && html`<div class="row wrap gap-8"><span class="tiny muted strong" style="margin-right:4px">Saved views</span>
      ${views.map((v) => html`<${EM.Chip} key=${v.id} sm on=${view === v.id} onClick=${() => onView(v.id)}>${v.label} <b class="tnum">${fmt.num(v.count)}</b></${EM.Chip}>`)}
    </div>`}
  </section>`;
  AP.FSel = ({ label, value, onChange, options, all, width }) => html`<label class="field" style=${'flex:1 1 ' + (width || 160) + 'px;max-width:240px'}>
    <span class="label">${label}</span>
    <select class="select" value=${value} onChange=${(e) => onChange(e.target.value)}>
      <option value="">${all || 'All'}</option>
      ${options.map((o) => html`<option key=${o.value || o} value=${o.value != null ? o.value : o}>${o.label || o}</option>`)}
    </select></label>`;
  AP.FSearch = ({ label, value, onInput, placeholder }) => html`<label class="field" style="flex:2 1 260px;max-width:380px">
    <span class="label">${label}</span>${h(EM.Search, { value, onInput, placeholder })}</label>`;
  AP.CheckPill = ({ c }) => html`<div class="col gap-2" style="align-items:flex-start">
    <span class=${'pill ' + ({ pass: 'ok', fail: 'danger', warn: 'warn', pending: 'warn', none: 'neutral' }[c.s] || 'neutral')}>${c.label}</span>
    ${c.sub && html`<span class="tiny t-danger strong nowrap">${c.sub}</span>`}</div>`;
  AP.Card = ({ title, right, children, flush, style, sub, id }) => html`<section class=${'card ' + (flush ? 'flush' : 'col gap-12')} style=${style} aria-labelledby=${id}>
    ${flush ? html`<div class="card-hd pad"><div class="col gap-2"><h2 class="h2" id=${id}>${title}</h2>${sub && html`<span class="tiny muted">${sub}</span>`}</div>${right}</div>`
      : html`<div class="card-hd"><div class="col gap-2"><h2 class="h2" id=${id}>${title}</h2>${sub && html`<span class="tiny muted">${sub}</span>`}</div>${right}</div>`}
    ${children}</section>`;
  AP.Activity = ({ items }) => items.length ? html`<ol class="col" style="margin:0;padding:0;list-style:none">${items.map((it, i) => html`<li key=${i} class="row-t gap-12" style="padding:10px 0;border-bottom:1px solid var(--line-soft)">
      <span class="tiny muted tnum" style="min-width:44px;padding-top:1px">${it.at || ''}</span>
      <span class="col gap-2 grow"><span class=${'small strong ' + (it.tone === 'danger' ? 't-danger' : it.tone === 'ok' ? 't-ok' : '')}>${it.text}</span><span class="tiny muted">${[it.date ? AP.whenShort(it.date) : '', it.actor].filter(Boolean).join(' · ')}</span></span>
    </li>`)}</ol>` : h(EM.Empty, { icon: 'history', title: 'No activity yet' });

  /* Notes list + composer, used on rider and merchant pages */
  AP.Notes = ({ notes, onAdd, placeholder }) => {
    const [t, setT] = useState('');
    return html`<div class="col gap-12">
      ${notes.length === 0 && html`<p class="small muted">No notes yet.</p>`}
      <ul class="col gap-12" style="margin:0;padding:0;list-style:none">${notes.map((n, i) => html`<li key=${i} class="row-t gap-10">
        <${EM.Avatar} name=${n.by} size=${32} />
        <div class="col gap-2 grow"><span class="small">${n.text}</span><span class="tiny muted">${n.by} · ${fmt.dateMed(n.date)}${n.at ? ', ' + n.at : ''}</span></div></li>`)}</ul>
      <label class="field"><span class="label">Add a note</span>
        <textarea class="textarea" rows="3" placeholder=${placeholder || 'Visible to staff only'} value=${t} onInput=${(e) => setT(e.target.value)}></textarea></label>
      <div class="row between"><span class="tiny muted">${t.trim().length}/500</span>
        <button type="button" class="btn btn-secondary btn-sm" disabled=${!t.trim() || t.length > 500} onClick=${() => { onAdd(t.trim()); setT(''); }}>Add note</button></div>
    </div>`;
  };

  /* Message composer modal (rider or merchant contact) */
  AP.message = ({ to, sub, templates, onSent, channels }) => EM.modal({
    title: 'Message ' + to, sub, size: 'lg',
    render: (close) => h(MessageForm, { close, templates: templates || [], onSent, channels: channels || ['Rider app', 'SMS'] }),
  });
  function MessageForm({ close, templates, onSent, channels }) {
    const [tpl, setTpl] = useState('');
    const [text, setText] = useState('');
    const [ch, setCh] = useState(channels.slice(0, 1));
    const ok = text.trim().length >= 5 && text.length <= 480 && ch.length > 0;
    return html`<div class="modal-bd col gap-14" style="gap:14px">
        ${templates.length > 0 && html`<label class="field"><span class="label">Template</span>
          <select class="select" value=${tpl} onChange=${(e) => { setTpl(e.target.value); const t = templates.find((x) => x[0] === e.target.value); if (t) setText(t[1]); }}>
            <option value="">Write my own</option>${templates.map((t) => html`<option value=${t[0]}>${t[0]}</option>`)}</select></label>`}
        <label class="field"><span class="label">Message<span class="req">*</span></span>
          <textarea class="textarea" rows="5" value=${text} placeholder="Write a short, clear message" onInput=${(e) => setText(e.target.value)}></textarea>
          <span class=${text.length > 480 ? 'err' : 'hint'}>${text.length}/480 characters${text.length > 160 && ch.includes('SMS') ? ' · sent as ' + Math.ceil(text.length / 153) + ' SMS' : ''}</span></label>
        <div class="col gap-6"><span class="label">Send by</span><div class="row gap-8 wrap">${channels.map((c) => html`<${EM.Chip} key=${c} sm on=${ch.includes(c)} onClick=${() => setCh(ch.includes(c) ? ch.filter((x) => x !== c) : ch.concat([c]))}>${c}</${EM.Chip}>`)}</div></div>
        <span class="tiny muted">Messages are logged to the account activity and the audit trail.</span>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!ok} onClick=${() => { close(); onSent && onSent(text.trim(), ch); }}>${EM.icon('send', 16)}Send message</button></div>`;
  }

  /* Document viewer with zoom; actions optional */
  AP.viewDoc = (d, o = {}) => EM.modal({ title: d.name, sub: [d.source, d.expiry ? 'Expires ' + fmt.dateMed(d.expiry) : 'No expiry'].filter(Boolean).join(' · '), size: 'lg', render: (close) => h(DocViewer, { d, close, o }) });
  function DocViewer({ d, close, o }) {
    const [z, setZ] = useState(1);
    return html`<div class="modal-bd col gap-12">
        <div style="overflow:auto;border-radius:12px;background:var(--paper-alt);height:380px;display:flex;align-items:center;justify-content:center">
          <div style=${'transform:scale(' + z + ');transform-origin:center;transition:transform .15s'}>${h(EM.Photo, { seed: o.seed || 3, kind: d.kind || 'paper', w: 520, h: 340 })}</div>
        </div>
        <div class="row between wrap gap-8">
          <div class="row gap-6">
            <button type="button" class="btn btn-secondary btn-sm btn-icon" aria-label="Zoom out" disabled=${z <= 1} onClick=${() => setZ(Math.max(1, z - 0.25))}>${EM.icon('zoom-out', 16)}</button>
            <span class="small tnum" style="min-width:44px;text-align:center">${Math.round(z * 100)}%</span>
            <button type="button" class="btn btn-secondary btn-sm btn-icon" aria-label="Zoom in" disabled=${z >= 2.5} onClick=${() => setZ(Math.min(2.5, z + 0.25))}>${EM.icon('zoom-in', 16)}</button>
            <button type="button" class="btn btn-ghost btn-sm" onClick=${() => setZ(1)}>Fit</button>
          </div>
          <span class="tiny muted">${d.check || d.source || ''}</span>
        </div>
      </div>
      <div class="modal-ft">
        <button type="button" class="btn btn-secondary" onClick=${() => AP.download((d.name || 'document').replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.pdf', 'EasyMove document export (demo): ' + d.name, 'application/pdf')}>${EM.icon('download', 16)}Download</button>
        ${o.onReject && html`<button type="button" class="btn btn-danger" onClick=${() => { close(); o.onReject(); }}>${o.rejectLabel || 'Request re-upload'}</button>`}
        ${o.onAccept && html`<button type="button" class="btn btn-ok" onClick=${() => { close(); o.onAccept(); }}>${EM.icon('check', 16)}${o.acceptLabel || 'Accept'}</button>`}
        ${!o.onAccept && !o.onReject && html`<button type="button" class="btn btn-dark" onClick=${() => close()}>Close</button>`}
      </div>`;
  }

  /* ================================================================ APPLICATIONS */
  const TRAINING = ['Platform rules and road safety', 'Loading and securing cargo', 'Proof of delivery and handover', 'Customer care and conduct'];
  AP.trainingModules = (vid, unladen) => {
    const v = EM.vehicle(vid);
    const last = v.group === 'light' ? (vid === 'moto' ? 'Two-wheeler safety and weather' : 'Small van loading and parking') : AP.licenceCheck(vid, 'Class 5', unladen).heavy ? 'Heavy vehicle handling' : 'Truck handling and reversing';
    return TRAINING.concat([last]);
  };
  AP.APP_REASONS = [
    { code: 'AR-01', label: 'Licence class does not cover vehicle' },
    { code: 'AR-02', label: 'Insurance use clause missing' },
    { code: 'AR-03', label: 'Document unreadable' },
    { code: 'AR-04', label: 'Vehicle photos do not match plate' },
    { code: 'AR-05', label: 'Not a Singapore Citizen or PR (report to MOM)', sub: 'Opens a MOM case and a 24-month debarment' },
    { code: 'AR-06', label: 'Liveness check failed' },
  ];
  AP.REUPLOAD_REASONS = ['Document unreadable or blurred', 'Document expired', 'Wrong document uploaded', 'Name does not match Myinfo', 'Use clause for hire or reward missing', 'Plate does not match vehicle record'];

  AP.appChecks = (a) => {
    const lic = AP.licenceCheck(a.vehicle, a.licence, a.unladen);
    const ins = (a.docs || []).find((d) => d.key === 'insurance') || {};
    const insDays = ins.expiry ? EM.daysBetween(EM.TODAY, ins.expiry) : 999;
    const c = {
      myinfo: a.myinfo ? { s: 'pass', label: 'Pass' } : { s: 'pending', label: 'Pending' },
      licence: a.licencePending ? { s: 'pending', label: 'Pending' } : lic.pass ? { s: 'pass', label: 'Pass' } : { s: 'fail', label: 'Fail', sub: 'Needs ' + lic.required },
      insurance: ins.state === 'none' ? { s: 'none', label: 'Not started' } : ins.state === 'pending' ? { s: 'pending', label: 'Pending' }
        : ins.state === 'fail' ? { s: 'fail', label: 'Fail', sub: ins.note || 'Use clause missing' } : insDays <= 60 ? { s: 'warn', label: 'Expiring ' + fmt.dateShort(ins.expiry) } : { s: 'pass', label: 'Pass' },
      liveness: a.liveness == null ? { s: 'pending', label: 'Pending' } : a.liveness >= 90 ? { s: 'pass', label: 'Pass ' + a.liveness + '%' } : { s: 'fail', label: 'Low ' + a.liveness + '%', sub: 'Below 90%' },
      training: { s: a.training >= 5 ? 'pass' : a.training === 0 ? 'none' : 'warn', label: a.training + ' of 5' },
      background: a.background === 'clear' ? { s: 'pass', label: 'Clear' } : a.background === 'flag' ? { s: 'fail', label: 'Flagged', sub: a.backgroundNote } : { s: 'pending', label: 'Pending' },
      residency: /Citizen|Permanent/.test(a.residency) ? { s: 'pass', label: 'Eligible' } : { s: 'fail', label: 'Not eligible' },
    };
    c.lic = lic;
    c.failed = ['licence', 'insurance', 'liveness', 'background', 'residency'].filter((k) => c[k].s === 'fail');
    c.pending = ['myinfo', 'licence', 'insurance', 'liveness', 'background'].filter((k) => c[k].s === 'pending' || c[k].s === 'none').concat(a.training < 5 ? ['training'] : []);
    return c;
  };
  AP.appState = (a) => {
    if (a.status === 'Approved') return { key: 'approved', label: 'Approved', tone: 'ok' };
    if (a.status === 'Rejected') return { key: 'rejected', label: 'Rejected', tone: 'danger' };
    if (a.status === 'Pending documents') return { key: 'waiting', label: 'Waiting for documents', tone: 'neutral' };
    if (a.status === 'New') return { key: 'running', label: 'Checks running', tone: 'info' };
    const c = AP.appChecks(a);
    if (c.failed.length) return { key: 'failed', label: 'Needs review', tone: 'warn' };
    if (c.pending.length) return { key: 'review', label: 'In review', tone: 'info' };
    return { key: 'ready', label: 'Ready to approve', tone: 'ok' };
  };
  AP.isPending = (a) => /pending|review|new/i.test(a.status || '');
  AP.appAge = (a) => (AP.isPending(a) ? AP.nowAbs() : AP.abs(a.decision ? a.decision.date : a.date, a.decision ? a.decision.at : a.time)) - AP.abs(a.date, a.time);
  AP.appFlags = (a) => {
    const c = AP.appChecks(a); const f = [];
    if (c.licence.s === 'fail') f.push('Licence mismatch');
    if (a.liveness != null && a.liveness < 90) f.push('Selfie low score');
    if (c.insurance.s === 'warn') f.push('Expiring insurance');
    if (c.insurance.s === 'fail') f.push('Use clause missing');
    if (c.insurance.s === 'pending' || c.insurance.s === 'none') f.push('Insurance missing');
    if (a.background === 'flag') f.push('Driving record flag');
    return f;
  };
  AP.appChecklist = (a) => {
    const c = AP.appChecks(a);
    const docsOk = (a.docs || []).every((d) => d.review === 'Accepted');
    const nAcc = (a.docs || []).filter((d) => d.review === 'Accepted').length;
    return [
      { id: 'myinfo', label: 'Identity verified with Myinfo', ok: c.myinfo.s === 'pass', auto: true, block: 'Myinfo verification is still running' },
      { id: 'residency', label: 'Singapore Citizen or PR', ok: c.residency.s === 'pass', auto: true, block: 'Applicant is not eligible for platform work' },
      { id: 'licence', label: 'Licence class covers the vehicle', ok: c.licence.s === 'pass', auto: true, block: 'licence class does not cover this vehicle' },
      { id: 'insurance', label: 'Insurance covers hire or reward', ok: c.insurance.s === 'pass' || c.insurance.s === 'warn', auto: true, block: 'commercial insurance is missing or fails the use clause' },
      { id: 'liveness', label: 'Selfie matches Myinfo photo (90% or more)', ok: c.liveness.s === 'pass', auto: true, block: 'liveness match is below 90%' },
      { id: 'training', label: 'Training complete, 5 of 5', ok: a.training >= 5, auto: true, block: 'training is not complete' },
      { id: 'background', label: 'Background and driving record clear', ok: c.background.s === 'pass', auto: true, block: 'background check is not clear' },
      { id: 'docs', label: 'Documents accepted · ' + nAcc + ' of ' + (a.docs || []).length, ok: docsOk, auto: false, block: 'accept every document first' },
      { id: 'photos', label: 'Vehicle photos match plate ' + a.plate, ok: !!a.photosOk, auto: false, block: 'confirm the vehicle photos match the plate' },
    ];
  };
  AP.app = (id) => (EM.state().applications || []).find((a) => a.id === id);
  AP.updApp = (id, fn) => EM.set((s) => { const a = (s.applications || []).find((x) => x.id === id); if (a) fn(a, s); });
  const histNow = (title, tone, by) => ({ date: EM.TODAY, at: EM.nowHM(), title, by: by || EM.state().me.name + ' · Driver ops', tone });
  AP.histNow = histNow;

  AP.approveApp = (id, o = {}) => {
    let rid = null; let name = '';
    EM.set((s) => {
      const a = (s.applications || []).find((x) => x.id === id); if (!a || a.status === 'Approved') return;
      const ids = new Set(s.riders.map((r) => r.id)); let n = 22001; while (ids.has('R-' + n)) n++; rid = 'R-' + n; name = a.name;
      const exp = (a.docs || []).map((d) => d.expiry).filter(Boolean).sort()[0] || EM.addDays(EM.TODAY, 365);
      const loc = EM.geo.places[a.area] ? EM.geo.places[a.area].slice() : [1.3521, 103.8198];
      s.riders.unshift({
        id: rid, name: a.name, phone: a.phone, vehicle: a.vehicle, plate: a.plate, status: 'Offline', job: null, area: a.area, zone: EM.geo.zoneOf(a.area), loc,
        rating: 5, trips: 0, quality: 90, completion: 100, acceptance: 100, cancels6m: 0, joined: EM.TODAY, residency: a.residency, dob: a.dob, licence: a.licence,
        docsExpiring: EM.daysBetween(EM.TODAY, exp) <= 30 ? 1 : 0, nextDocExpiry: exp, weekEarnings: 0, onlineHrs: 0, flags: [], bank: a.bank.replace('•••', '••'), appId: a.id, isNew: true,
      });
      a.docs.forEach((d) => { if (d.review !== 'Accepted') d.review = 'Accepted'; });
      a.photosOk = true;
      a.status = 'Approved'; a.riderId = rid;
      a.decision = { by: s.me.name, date: EM.TODAY, at: EM.nowHM(), outcome: 'Approved', note: o.note || '' };
      a.history.push(histNow('Approved · rider account ' + rid + ' created', 'ok'));
      s.pplRider = s.pplRider || {};
      s.pplRider[rid] = { activity: [{ date: EM.TODAY, at: EM.nowHM(), actor: s.me.name, text: 'Rider account created from application ' + a.id }], notes: o.note ? [{ by: s.me.name, date: EM.TODAY, at: EM.nowHM(), text: o.note }] : [] };
    });
    if (rid) AD.log('Approved rider application', id, AP.vehFull(AP.app(id).vehicle) + ' · rider ' + rid + ' created');
    return rid;
  };
  AP.rejectApp = (id, code, note) => {
    const r = AP.APP_REASONS.find((x) => x.code === code) || { code, label: code };
    AP.updApp(id, (a, s) => {
      a.status = 'Rejected';
      a.decision = { by: s.me.name, date: EM.TODAY, at: EM.nowHM(), outcome: 'Rejected', code: r.code, reason: r.label, note: note || '' };
      a.history.push(histNow('Rejected · ' + r.code + ' ' + r.label, 'danger'));
      if (r.code === 'AR-05') a.history.push(histNow('MOM case opened · 24-month debarment recorded', 'danger', 'System'));
    });
    AD.log('Rejected rider application', id, r.code + ' · ' + r.label + (note ? ' · ' + note : ''));
  };
  AP.requestChanges = (id, code, message) => {
    const r = AP.APP_REASONS.find((x) => x.code === code) || { code, label: 'More information needed' };
    AP.updApp(id, (a) => {
      a.status = 'Pending documents'; a.requested = { code: r.code, label: r.label, date: EM.TODAY, at: EM.nowHM(), message };
      a.history.push(histNow('Changes requested · ' + r.code + ' ' + r.label));
    });
    AD.log('Requested changes on application', id, r.code + ' · ' + r.label);
  };
  /* Simulates the applicant fixing what was asked (presenter control) */
  AP.applicantResponds = (id) => {
    const a = AP.app(id); if (!a) return;
    const lic = AP.licenceCheck(a.vehicle, a.licence, a.unladen);
    EM.set((s) => {
      const x = s.applications.find((y) => y.id === id);
      const hist = (t, tone) => x.history.push({ date: EM.TODAY, at: EM.nowHM(), title: t, by: 'Applicant · rider app', tone });
      if (!lic.pass) { x.licence = lic.required; x.licenceValid = x.licenceValid || '2033-07-02'; const d = x.docs.find((y) => y.key === 'licence'); if (d) { d.name = 'Driving licence ' + lic.required; d.review = null; d.check = 'Myinfo · covers ' + x.plate; } hist(lic.required + ' licence added via Myinfo'); x.history.push({ date: EM.TODAY, at: EM.nowHM(), title: 'Licence rule passed', by: 'System', tone: 'ok' }); }
      x.docs.forEach((d) => { if (d.state === 'pending' || d.state === 'none' || d.state === 'fail' || d.review === 'Re-upload requested') { d.state = 'ok'; d.review = null; d.reason = null; if (d.key === 'insurance') { d.expiry = d.expiry && EM.daysBetween(EM.TODAY, d.expiry) > 60 ? d.expiry : '2027-11-30'; d.check = 'Uploaded policy · use clause found: goods for hire or reward'; d.note = null; } hist(d.name + ' uploaded'); } });
      if (x.training < 5) { x.training = 5; hist('Training completed, 5 of 5'); }
      if (x.liveness == null || x.liveness < 90) { x.liveness = 97; hist('New selfie taken · match 97%'); }
      if (!x.myinfo) x.myinfo = true;
      x.licencePending = false; x.background = 'clear';
      x.status = 'In review'; x.requested = null;
    });
    AD.log('Applicant updated application', id, 'Documents and checks re-run');
    EM.toast(a.name + ' updated the application', { tone: 'info', sub: 'Checks re-ran · ready for your review' });
  };

  /* --- seed applications --- */
  const DOCS = (o) => {
    const lic = { key: 'licence', name: 'Driving licence ' + o.licence, kind: 'licence', source: 'Myinfo', expiry: o.licenceValid, state: 'ok', check: AP.licenceCheck(o.vehicle, o.licence, o.unladen).pass ? 'Myinfo · covers ' + o.plate : 'Myinfo · does not cover ' + o.plate };
    const log = { key: 'logcard', name: 'Vehicle log card', kind: 'paper', source: 'LTA', expiry: null, state: 'ok', check: 'LTA · ' + o.plate + ', unladen ' + fmt.num(AP.unladen(o.vehicle, o.unladen)) + ' kg' };
    const insState = o.ins || 'ok';
    const ins = { key: 'insurance', name: 'Commercial insurance', kind: 'paper', source: 'Uploaded policy', expiry: insState === 'pending' || insState === 'none' ? null : o.insExp, state: insState, note: o.insNote,
      check: insState === 'pending' ? 'Not uploaded yet · reminder sent' : insState === 'none' ? 'Not started' : insState === 'fail' ? 'Uploaded policy · use clause for hire or reward missing' : 'Uploaded policy · use clause found: goods for hire or reward' };
    const tax = { key: 'roadtax', name: 'Road tax', kind: 'paper', source: 'LTA', expiry: o.taxExp, state: 'ok', check: 'LTA' };
    const bank = { key: 'bank', name: 'Bank account ' + o.bank, kind: 'id', source: 'Bank', expiry: null, state: 'ok', check: 'Account name matches Myinfo' };
    return [lic, log, ins, tax, bank].map((d) => Object.assign({ review: null, reason: null }, d));
  };
  const mask = (p) => p.replace(/^\+65 (\d)\d{3} \d{2}(\d{2})$/, '+65 $1••• ••$2');
  function mkApp(o) {
    const a = Object.assign({ myinfo: true, background: 'clear', residency: 'Singapore Citizen', training: 5, liveness: 97, area: 'Tampines', assignee: null, notes: [], photosOk: false, requested: null, decision: null }, o);
    a.unladen = a.unladen || AP.unladen(a.vehicle);
    a.maxLaden = a.maxLaden || AP.maxLaden(a.vehicle);
    a.licenceValid = a.licenceValid || '2032-05-18';
    a.docs = a.docs || DOCS(a);
    a.mobileMasked = mask(a.phone);
    a.address = a.address || 'Blk ' + String(a.blk || 4)[0] + '•• ' + (EM.geo.address(a.area, EM.rng(a.blk || 7)).split(',')[0].replace(/^\d+\s/, '').replace(/\d+$/, '••')) + ', #••-••, Singapore ' + (a.postal || '52') + '••••';
    a.nric = a.nric || (Number(a.dob.slice(0, 4)) >= 2000 ? 'T' : 'S') + '••••' + String(100 + ((a.blk || 7) * 37) % 899) + 'ABCDEFGHIZJ'[(a.blk || 7) % 11];
    if (!a.history) {
      const hh = [{ date: a.date, at: a.time, title: 'Application submitted', by: 'Rider app' }];
      if (a.myinfo) hh.push({ date: a.date, at: fmt.hm(fmt.toMins(a.time) + 2), title: 'Myinfo verified', by: 'System' });
      if (a.liveness != null) hh.push({ date: a.date, at: fmt.hm(fmt.toMins(a.time) + 5), title: (a.liveness >= 90 ? 'Liveness passed, match ' : 'Liveness below threshold, match ') + a.liveness + '%', by: 'System', tone: a.liveness >= 90 ? null : 'danger' });
      if (!a.licencePending) { const lc = AP.licenceCheck(a.vehicle, a.licence, a.unladen); hh.push({ date: a.date, at: fmt.hm(fmt.toMins(a.time) + 6), title: lc.pass ? 'Licence rule passed' : 'Licence rule failed', by: 'System', tone: lc.pass ? null : 'danger' }); }
      a.history = hh.concat(a.extraHistory || []);
    }
    delete a.extraHistory;
    return a;
  }
  EM.seed('applications', () => {
    const list = [
      mkApp({ id: 'APP-77141', name: 'Lim Wei Jie', phone: '+65 9318 4042', email: 'weijie.lim@gmail.com', dob: '1998-07-02', date: '2026-11-08', time: '21:14', vehicle: 'cov12', plate: 'GBN 5126H', unladen: 2980, maxLaden: 6000, licence: 'Class 3', licenceValid: '2033-07-02', insExp: '2026-12-15', taxExp: '2027-04-30', bank: 'DBS ••• 4419', liveness: 98, training: 4, status: 'In review', assignee: 'Nadia Osman', area: 'Tampines', blk: 4, postal: '52',
        address: 'Blk 4•• Tampines Street ••, #••-••, Singapore 52••••', nric: 'S••••567D', featured: true,
        history: [
          { date: '2026-11-08', at: '21:14', title: 'Application submitted', by: 'Rider app' },
          { date: '2026-11-08', at: '21:16', title: 'Myinfo verified', by: 'System' },
          { date: '2026-11-08', at: '21:19', title: 'Liveness passed, match 98%', by: 'System' },
          { date: '2026-11-08', at: '21:20', title: 'Licence rule failed', by: 'System', tone: 'danger' },
          { date: '2026-11-09', at: '10:05', title: 'Opened by Nadia Osman', by: 'Driver ops' },
        ] }),
      mkApp({ id: 'APP-77108', name: 'Hafizah Rahim', phone: '+65 8762 1190', dob: '1993-04-21', date: '2026-11-07', time: '05:44', vehicle: 'open9', plate: 'GBM 3318E', licence: 'Class 3', ins: 'pending', taxExp: '2027-08-31', bank: 'POSB ••• 2271', liveness: 96, status: 'Pending documents', area: 'Woodlands', blk: 6, postal: '73',
        requested: { code: 'AR-02', label: 'Commercial insurance not uploaded', date: '2026-11-08', at: '06:10' },
        extraHistory: [{ date: '2026-11-08', at: '06:10', title: 'Reminder sent: upload commercial insurance', by: 'System' }, { date: '2026-11-09', at: '06:10', title: 'Second reminder sent', by: 'System' }] }),
      mkApp({ id: 'APP-77116', name: 'Tan Jun Hao', phone: '+65 9177 6620', dob: '1995-11-02', date: '2026-11-07', time: '14:52', vehicle: 'car', plate: 'SKF 6620D', licence: 'Class 3', insExp: '2027-09-14', taxExp: '2027-05-31', bank: 'OCBC ••• 0937', liveness: 99, status: 'In review', area: 'Bishan', blk: 2, postal: '57' }),
      mkApp({ id: 'APP-77127', name: 'Priya Ramasamy', phone: '+65 8344 4471', dob: '1999-02-17', date: '2026-11-08', time: '08:40', vehicle: 'moto', plate: 'FBR 4471C', licence: 'Class 2B', insExp: '2027-06-08', taxExp: '2027-03-31', bank: 'DBS ••• 5520', liveness: 97, status: 'In review', area: 'Bedok', blk: 5, postal: '46' }),
      mkApp({ id: 'APP-77135', name: 'Irfan Zulkifli', phone: '+65 9650 9054', dob: '1990-09-09', date: '2026-11-08', time: '16:20', vehicle: 'open14', plate: 'GBP 9054K', licence: 'Class 4', ins: 'fail', insNote: 'Use clause missing', insExp: '2027-04-30', taxExp: '2027-07-31', bank: 'UOB ••• 1186', liveness: 95, status: 'In review', residency: 'Permanent Resident', area: 'Jurong East', blk: 3, postal: '60' }),
      mkApp({ id: 'APP-77149', name: 'Chen Mei Fang', phone: '+65 8211 2245', dob: '1994-06-30', date: '2026-11-09', time: '08:12', vehicle: 'cov9', plate: 'GBL 2245A', licence: 'Class 3', insExp: '2027-10-31', taxExp: '2027-02-28', bank: 'DBS ••• 7714', liveness: 98, status: 'In review', area: 'Serangoon', blk: 8, postal: '55' }),
      mkApp({ id: 'APP-77156', name: 'Arun Pillai', phone: '+65 9433 7731', dob: '1988-12-12', date: '2026-11-09', time: '13:50', vehicle: 'cov14', plate: 'GBN 7731S', licence: 'Class 4', ins: 'pending', taxExp: '2027-06-30', bank: 'OCBC ••• 3302', liveness: 97, training: 2, status: 'Pending documents', area: 'Bedok', blk: 7, postal: '46',
        requested: { code: 'AR-02', label: 'Commercial insurance not uploaded', date: '2026-11-09', at: '14:00' } }),
      mkApp({ id: 'APP-77162', name: 'Goh Kai Xuan', phone: '+65 8190 1189', dob: '2000-01-25', date: '2026-11-09', time: '19:26', vehicle: 'car', plate: 'SLA 1189H', licence: 'Class 3', insExp: '2027-08-15', taxExp: '2027-01-31', bank: 'DBS ••• 6608', liveness: 97, status: 'In review', area: 'Punggol', blk: 1, postal: '82' }),
      mkApp({ id: 'APP-77171', name: 'Nurul Ain Yusof', phone: '+65 9025 5512', dob: '2001-08-14', date: '2026-11-10', time: '06:15', vehicle: 'moto', plate: 'FBS 5512M', licence: 'Class 2B', ins: 'pending', taxExp: '2027-05-31', bank: 'POSB ••• 8841', liveness: 99, training: 3, status: 'New', background: 'pending', area: 'Sengkang', blk: 2, postal: '54' }),
      mkApp({ id: 'APP-77174', name: 'Wong Zhi Hao', phone: '+65 9864 1408', dob: '1985-03-03', date: '2026-11-10', time: '07:46', vehicle: 'trl20', plate: 'GBQ 1408T', licence: 'Class 5', licencePending: true, ins: 'none', taxExp: '2027-09-30', bank: 'UOB ••• 4120', liveness: null, training: 0, status: 'New', background: 'pending', area: 'Jurong East', blk: 9, postal: '60' }),
    ];
    /* generated queue: 4 failed, 9 waiting for documents, 10 ready, 5 running + decided */
    const r = EM.rng(77141);
    const used = new Set(list.map((a) => a.name));
    const FIRST = ['Daniel', 'Siti Aisyah', 'Kumar', 'Jasmine', 'Hakim', 'Wen Hui', 'Rajesh', 'Nurul Izzah', 'Benjamin', 'Lakshmi', 'Ryan', 'Aidil', 'Michelle', 'Vijay', 'Zhi Wei', 'Aliyah', 'Sean', 'Ramesh', 'Joel', 'Hui Ling', 'Syahmi', 'Kavitha', 'Dylan', 'Faris', 'Yong Sheng', 'Anita', 'Shawn', 'Hidayat', 'Cheryl', 'Prakash', 'Ashraf', 'Melvin', 'Sabrina', 'Kenneth', 'Rosli', 'Jia Hui'];
    const LAST = ['Teo', 'Abdullah', 'Subramaniam', 'Lee', 'Osman', 'Chua', 'Krishnan', 'Ismail', 'Lau', 'Raj', 'Tan', 'Mohamed', 'Ng', 'Naidu', 'Koh', 'Bakar', 'Ong', 'Pillay', 'Sim', 'Low', 'Hamid', 'Goh', 'Yeo', 'Salleh'];
    const AREAS = ['Tampines', 'Bedok', 'Woodlands', 'Jurong East', 'Ang Mo Kio', 'Hougang', 'Sengkang', 'Punggol', 'Toa Payoh', 'Clementi', 'Serangoon', 'Bishan', 'Eunos', 'Bukit Merah', 'Admiralty'];
    const VEH_LIGHT = [['moto', 30], ['car', 26], ['open7', 4], ['open9', 6], ['cov7', 6], ['cov9', 9], ['open12', 3], ['cov12', 4], ['open14', 2], ['cov14', 3], ['cov16', 1], ['open16', 1], ['cov18', 1], ['trl40', 1]];
    const plan = []
      .concat(Array(2).fill('fail-licence')).concat(['fail-insurance', 'fail-liveness'])
      .concat(Array(9).fill('waiting')).concat(Array(10).fill('ready')).concat(Array(5).fill('running'))
      .concat(Array(5).fill('approved')).concat(Array(3).fill('rejected'));
    /* ages (minutes) chosen so 9 pending applications are over 48 h and none older than Hafizah (3 d 4 h) */
    const NOW = AP.abs('2026-11-10', '09:48');
    const ageFor = (kind, i) => {
      if (kind === 'running') return r.int(40, 11 * 60);
      if (kind === 'approved' || kind === 'rejected') return r.int(4 * 1440, 12 * 1440);
      if (kind === 'waiting' && i % 3 === 0) return r.int(50 * 60, 74 * 60);
      if (kind === 'ready' && i % 4 === 1) return r.int(49 * 60, 70 * 60);
      return r.int(13 * 60, 46 * 60);
    };
    let nOld = 0;
    plan.forEach((kind, i) => {
      let name; do { name = r.pick(FIRST) + ' ' + r.pick(LAST); } while (used.has(name)); used.add(name);
      let vehicle = r.weighted(VEH_LIGHT);
      if (kind === 'fail-licence') vehicle = i === 0 ? 'open12' : 'cov14';
      let age = ageFor(kind, i);
      const pend = !['approved', 'rejected'].includes(kind);
      if (pend && age > 48 * 60) { nOld++; if (nOld > 6) age = r.int(20 * 60, 44 * 60); }
      const t = NOW - age; const day = EM.addDays(BASE_DAY, Math.floor(t / 1440)); const time = fmt.hm(t % 1440);
      const lic = kind === 'fail-licence' ? 'Class 3' : AP.requiredClass(vehicle);
      const o = {
        name, phone: EM.sgPhone(r), dob: `19${r.int(78, 99)}-${String(r.int(1, 12)).padStart(2, '0')}-${String(r.int(1, 28)).padStart(2, '0')}`, date: day, time, vehicle,
        plate: vehicle === 'moto' ? r.pick(['FBR', 'FBS', 'FBT', 'FBU']) + ' ' + r.int(1000, 9899) + r.pick(['A', 'C', 'D', 'E', 'G', 'H', 'K']) : EM.plate(r), licence: lic,
        insExp: EM.addDays(EM.TODAY, r.int(120, 600)), taxExp: EM.addDays(EM.TODAY, r.int(80, 500)), bank: r.pick(['DBS', 'OCBC', 'UOB', 'POSB']) + ' ••• ' + r.int(1000, 9999),
        liveness: r.int(92, 99), training: 5, area: r.pick(AREAS), blk: r.int(1, 9), postal: String(r.int(10, 82)), residency: r.chance(0.8) ? 'Singapore Citizen' : 'Permanent Resident',
      };
      if (r.chance(0.12) && pend) o.insExp = EM.addDays(EM.TODAY, r.int(20, 55));
      if (kind === 'fail-licence' || kind === 'fail-insurance' || kind === 'fail-liveness') o.status = 'In review';
      if (kind === 'fail-insurance') { o.ins = 'fail'; o.insNote = 'Use clause missing'; }
      if (kind === 'fail-liveness') { o.liveness = 82; }
      if (kind === 'fail-licence') o.training = 4;
      if (kind === 'waiting') { o.status = 'Pending documents'; const w = i % 3; if (w === 0) o.ins = 'pending'; else if (w === 1) { o.ins = 'pending'; o.training = r.int(2, 4); } else o.training = r.int(1, 4); o.requested = { code: 'AR-02', label: o.ins === 'pending' ? 'Commercial insurance not uploaded' : 'Training not complete', date: day, at: fmt.hm((t + 60) % 1440) }; }
      if (kind === 'ready') o.status = 'In review';
      if (kind === 'running') { o.status = 'New'; o.background = 'pending'; o.training = r.int(0, 3); if (i % 2) o.ins = 'pending'; if (i % 3 === 0) o.liveness = null; }
      if (kind === 'approved' || kind === 'rejected') {
        o.status = kind === 'approved' ? 'Approved' : 'Rejected'; o.photosOk = true;
        const dd = EM.addDays(day, 1); const by = r.pick(['Aisha Kamal', 'Nadia Osman', 'Grace Lim']);
        if (kind === 'rejected') { const rs = r.pick([AP.APP_REASONS[0], AP.APP_REASONS[1], AP.APP_REASONS[2], AP.APP_REASONS[5]]); o.decision = { by, date: dd, at: '11:20', outcome: 'Rejected', code: rs.code, reason: rs.label, note: '' }; if (rs.code === 'AR-01') { o.vehicle = 'cov14'; o.licence = 'Class 3'; } }
        else o.decision = { by, date: dd, at: '10:40', outcome: 'Approved', note: '' };
        o.extraHistory = [{ date: dd, at: o.decision.at, title: o.decision.outcome + (o.decision.code ? ' · ' + o.decision.code + ' ' + o.decision.reason : ''), by: by + ' · Driver ops', tone: kind === 'approved' ? 'ok' : 'danger' }];
      }
      if (o.requested) o.extraHistory = [{ date: o.requested.date, at: o.requested.at, title: 'Reminder sent: ' + o.requested.label.toLowerCase(), by: 'System' }];
      o.abs = t;
      list.push(mkApp(o));
    });
    /* the application approved this morning (audit AU-90390) */
    list.push(mkApp({ id: 'APP-77102', name: 'Kelvin Ng', phone: '+65 9102 7720', dob: '1992-05-19', date: '2026-11-06', time: '19:02', vehicle: 'cov12', plate: 'GBL 7720D', licence: 'Class 4', insExp: '2027-12-31', taxExp: '2027-06-30', bank: 'DBS ••• 3381', status: 'Approved', photosOk: true, area: 'Hougang', blk: 3, postal: '53',
      decision: { by: 'Aisha Kamal', date: EM.TODAY, at: '07:52', outcome: 'Approved', note: 'Class 4 verified with LTA record' },
      extraHistory: [{ date: EM.TODAY, at: '07:52', title: 'Approved · rider account created', by: 'Aisha Kamal · Driver ops', tone: 'ok' }] }));
    /* ids: by submission time, keeping the design ids for the featured rows */
    const fixed = new Set(list.filter((a) => a.id).map((a) => a.id));
    const usedId = new Set(fixed);
    list.filter((a) => !a.id).forEach((a) => {
      const t = AP.abs(a.date, a.time);
      let n = 77108 + Math.round((t - AP.abs('2026-11-07', '05:44')) / 67);
      if (n < 77001) n = 77001 + (n % 90 + 90) % 90;
      while (usedId.has('APP-' + n)) n++;
      usedId.add('APP-' + n); a.id = 'APP-' + n; delete a.abs;
    });
    list.forEach((a) => { if (a.docs && a.status === 'Approved') a.docs.forEach((d) => { d.review = 'Accepted'; }); });
    return list;
  });

  EM.demoAction({ label: 'Applicant responds to the open request', sub: 'On an application page (default APP-77141): adds the missing licence or documents', icon: 'user-check',
    run: () => { const rt = EM.route(); const id = rt && rt.params && /^APP-/.test(rt.params.id || '') ? rt.params.id : 'APP-77141'; AP.applicantResponds(id); if (!rt || rt.path !== '/riders/applications/' + id) EM.go('/riders/applications/' + id); } });

  /* ================================================================ RIDERS */
  EM.seed('pplRider', () => ({
    'R-20418': {
      notes: [
        { by: 'Nadia Osman', date: '2026-10-02', text: 'Prefers east and central jobs. Jurong Port pass application in progress.' },
        { by: 'Rachel Teo', date: '2026-09-15', text: 'Commended by Kopi Lane for careful handling.' },
      ],
    },
  }));
  AP.rx = (id) => ((EM.state().pplRider || {})[id]) || {};
  AP.updRx = (id, fn) => EM.set((s) => { s.pplRider = s.pplRider || {}; const x = (s.pplRider[id] = s.pplRider[id] || {}); fn(x, s); });
  AP.riderAct = (id, text, tone) => AP.updRx(id, (x, s) => { x.activity = x.activity || []; x.activity.unshift({ date: EM.TODAY, at: EM.nowHM(), actor: s.me.name, text, tone }); });
  AP.setRider = (id, fn) => EM.set((s) => { const r = s.riders.find((x) => x.id === id); if (r) fn(r, s); });
  AP.riderStatusTone = (st) => ({ 'On a job': 'info', Online: 'ok', Offline: 'neutral', Suspended: 'danger' }[st] || 'neutral');
  AP.activeOrder = (r) => { const s = EM.state(); return s.orders.find((o) => o.riderId === r.id && ['Assigned', 'At pickup', 'In transit'].includes(o.status)) || (r.job ? s.orders.find((o) => o.id === r.job) : null); };

  const MERCH_HIST = ['Northpoint Furniture', 'Lumen Electronics Pte Ltd', 'FreshCart SG Pte Ltd', 'Bloom & Stem Florist', 'Greenleaf Grocers Pte Ltd', 'Harbour Hardware Supplies', 'Pristine Pharma Distributors', 'Sakura Bento Kitchen', 'Evergreen Office Supplies', 'Sunrise Dairy Distributors', 'Kopi Lane Pte Ltd', 'TechHub Components', 'BuildRight Materials Pte Ltd', 'Personal booking'];
  /* Deterministic details for any rider (identity, documents, trips, earnings, quality). */
  AP.riderInfo = (r) => {
    const x = AP.rx(r.id);
    const n = parseInt(String(r.id).replace(/\D/g, ''), 10) || 7; const rr = EM.rng(n * 31 + 7);
    const ahmad = r.id === 'R-20418';
    const born = Number(String(r.dob).slice(0, 4));
    const cpf = born >= 1995 ? 'Mandatory' : n % 3 === 0 ? 'Opted in' : 'Optional';
    const nric = ahmad ? 'S••••184G' : (born >= 2000 ? 'T' : 'S') + '••••' + rr.int(100, 999) + 'ABCDEFGHIZJ'[rr.int(0, 10)];
    const unladen = AP.unladen(r.vehicle); const maxLaden = AP.maxLaden(r.vehicle);
    const licenceValid = ahmad ? '2031-03-14' : EM.addDays(EM.TODAY, rr.int(500, 3200));
    const early = r.nextDocExpiry || EM.addDays(EM.TODAY, 200);
    const insFirst = rr.chance(0.5);
    const insurance = ahmad ? '2027-06-30' : insFirst ? early : EM.addDays(early, rr.int(20, 200));
    const roadTax = ahmad ? '2027-01-31' : insFirst ? EM.addDays(early, rr.int(20, 200)) : early;
    const docs = [
      { key: 'licence', name: 'Driving licence ' + r.licence, source: 'Myinfo', expiry: licenceValid, kind: 'licence' },
      { key: 'logcard', name: 'Vehicle log card ' + r.plate, source: 'LTA', expiry: null, kind: 'paper' },
      { key: 'insurance', name: 'Commercial insurance', source: 'Uploaded policy · use clause checked', expiry: insurance, kind: 'paper' },
      { key: 'roadtax', name: 'Road tax', source: 'LTA', expiry: roadTax, kind: 'paper' },
      { key: 'bank', name: 'Bank account ' + String(r.bank).replace('••', '•••'), source: 'Name matches Myinfo', expiry: null, kind: 'id' },
    ].map((d) => Object.assign(d, (x.docs || {})[d.key] || {}));
    const lic = AP.licenceCheck(r.vehicle, r.licence);

    /* strikes */
    let strikes = x.strikes;
    if (!strikes) {
      if (ahmad) strikes = [
        { id: 'ST-1', date: '2026-08-22', title: 'Cancelled after accepting (vehicle breakdown)', state: 'Removed', sub: 'Strike removed on appeal by Farah Iskandar' },
        { id: 'ST-2', date: '2026-06-18', title: 'Late cancellation', state: 'Active', expires: '2026-12-18' },
      ];
      else {
        const act = r.cancels6m >= 6 ? 2 : r.cancels6m >= 2 ? 1 : 0;
        strikes = Array.from({ length: act }, (_, i) => { const d = EM.addDays(EM.TODAY, -rr.int(10 + i * 40, 50 + i * 40)); return { id: 'ST-' + (i + 1), date: d, title: rr.pick(['Late cancellation', 'Cancelled after accepting', 'Late arrival at pickup', 'No-show at pickup']), state: 'Active', expires: EM.addDays(d, 182) }; });
      }
    }
    const activeStrikes = strikes.filter((s) => s.state === 'Active').length;

    /* trips */
    const live = EM.state().orders.filter((o) => o.riderId === r.id).map((o) => ({ id: o.id, date: o.date, time: o.created, merchant: o.merchant, stops: o.stops.length, status: o.status, payout: EM.round2(o.fare * 0.84 * (cpf === 'Mandatory' ? 0.948 : 1)), live: true, km: o.km }));
    let hist;
    if (ahmad) hist = [
      { id: 'EM-481588', date: '2026-11-09', time: '17:05', merchant: 'Northpoint Furniture', stops: 1, status: 'Completed', payout: 113.35 },
      { id: 'EM-481342', date: '2026-11-09', time: '14:20', merchant: 'Lumen Electronics Pte Ltd', stops: 1, status: 'Completed', payout: 96.70 },
      { id: 'EM-481120', date: '2026-11-09', time: '11:02', merchant: 'FreshCart SG Pte Ltd', stops: 3, status: 'Completed', payout: 104.15 },
      { id: 'EM-480961', date: '2026-11-09', time: '08:30', merchant: 'Bloom & Stem Florist', stops: 2, status: 'Completed', payout: 98.40 },
    ];
    else hist = [];
    const base = EM.vehicle(r.vehicle).from;
    const nHist = r.trips === 0 ? 0 : 14 - hist.length;
    let num = ahmad ? 480812 : 481700 - (n % 97) * 3;
    for (let i = 0; i < nHist; i++) {
      num -= rr.int(40, 160);
      const d = EM.addDays(ahmad ? '2026-11-08' : EM.TODAY, -Math.floor(i / 2.2) - (ahmad ? 0 : 1));
      const st = rr.weighted([['Completed', 92], ['Cancelled', 5], ['Failed', 3]]);
      hist.push({ id: 'EM-' + num, date: d, time: fmt.hm(rr.int(7 * 60, 20 * 60)), merchant: rr.pick(MERCH_HIST), stops: rr.weighted([[1, 7], [2, 2], [3, 1]]), status: st, payout: st === 'Completed' ? EM.round2((base + rr.float(4, 40)) * 0.84 * 1.1) : st === 'Cancelled' ? EM.round2(base * 0.22) : 0 });
    }
    const trips = live.concat(hist);
    const ahmadLive = live.find((t) => t.id === 'EM-482913');
    if (ahmadLive) ahmadLive.payout = 111.32;

    /* earnings + payouts */
    const wbase = Math.min(base, 160) + 22;
    const weekly = ahmad ? [1388.5, 1452.1, 1296.75, 1520.4, 1402.85, 1366.2, 1486.2, 1312.4] : Array.from({ length: 8 }, () => EM.round2(Math.max(0, wbase * rr.float(9, 16) * (r.trips ? 1 : 0))));
    const payouts = [7, 6, 5, 4, 3, 2].map((k, i) => {
      const wk = 45 - i; const pay = EM.addDays('2026-11-11', -7 * i); const from = EM.addDays(pay, -9); const to = EM.addDays(pay, -3);
      return { id: 'PB-2026-W' + wk, pay, from, to, amount: weekly[k], status: i === 0 ? 'Scheduled' : 'Paid' };
    });
    const jobsWeek = ahmad ? 5 : r.weekEarnings > 0 ? Math.max(1, Math.round(r.weekEarnings / (Math.min(base, 300) * 1.1 + 12))) : 0;
    const gross = ahmad ? 5420 : r.trips ? EM.round2(wbase * 4.3 * rr.float(9, 16)) : 0;
    const cpfSlip = { month: 'October 2026', jobs: ahmad ? 52 : rr.int(28, 70), gross, net: EM.round2(gross * 0.4), worker: EM.round2(gross * 0.4 * 0.13), operator: EM.round2(gross * 0.4 * 0.07) };

    /* quality */
    const onTime = ahmad ? 96.1 : rr.float(86, 99.2, 1);
    const qHist = Array.from({ length: 12 }, (_, i) => (i === 11 ? r.quality : Math.round(EM.clamp(r.quality + (11 - i) * (r.quality < 70 ? 1.6 : 0) + rr.int(-3, 3), 40, 100))));
    const qEvents = x.qEvents || (ahmad ? [
      { date: '2026-11-01', text: 'Monthly review · score 96, no action', delta: 0 },
      { date: '2026-10-14', text: 'Compliment from Kopi Lane Pte Ltd', delta: 1 },
      { date: '2026-08-24', text: 'Strike removed on appeal · score restored', delta: 2 },
      { date: '2026-06-18', text: 'Late cancellation strike', delta: -2 },
    ] : [
      { date: EM.addDays(EM.TODAY, -9), text: 'Monthly review · score ' + r.quality, delta: 0 },
      ...(r.quality < 75 ? [{ date: EM.addDays(EM.TODAY, -20), text: 'Completion rate below 92% for 2 weeks', delta: -4 }, { date: EM.addDays(EM.TODAY, -34), text: 'Two customer complaints in 7 days', delta: -3 }] : []),
      ...(activeStrikes ? [{ date: strikes[0].date, text: strikes[0].title + ' strike', delta: -2 }] : []),
    ]);

    /* notes + activity */
    const notes = x.notes || [];
    const seedAct = ahmad ? [
      { date: EM.TODAY, at: '09:43', actor: 'System', text: 'Picked up EM-482913 · 24 cartons, 2 photos' },
      { date: EM.TODAY, at: '09:14', actor: 'System', text: 'Accepted EM-482913 (Kopi Lane Pte Ltd)' },
      { date: '2026-11-04', at: '09:00', actor: 'System', text: 'Weekly payout PB-2026-W44 paid · S$1,486.20' },
      { date: '2026-11-01', at: '08:00', actor: 'System', text: 'October earnings slip issued · CPF S$281.84' },
      { date: '2026-08-24', at: '15:12', actor: 'Farah Iskandar', text: 'Appeal upheld · strike from 22 Aug removed' },
      { date: '2026-07-01', at: '10:20', actor: 'Aisha Kamal', text: 'Insurance renewal verified · expires 30 Jun 2027' },
    ] : r.trips === 0 ? [] : [
      { date: EM.addDays(EM.TODAY, -6), at: '09:00', actor: 'System', text: 'Weekly payout PB-2026-W44 paid · ' + fmt.money(weekly[6]) },
      { date: r.joined, at: '10:00', actor: 'Aisha Kamal', text: 'Application approved · account created' },
    ];
    const audit = (EM.state().audit || []).filter((a) => a.target === r.id).map((a) => ({ date: a.date, at: a.at, actor: a.actor, text: a.action + (a.detail ? ' · ' + a.detail : '') }));
    const own = x.activity || [];
    const activity = own.concat(audit.filter((a) => !own.some((o) => o.at === a.at && o.date === a.date && a.text.indexOf(o.text) === 0))).concat(seedAct);

    return { ahmad, born, cpf, nric, unladen, maxLaden, licenceValid, insurance, roadTax, docs, lic, strikes, activeStrikes, trips, weekly, payouts, jobsWeek, cpfSlip, onTime, qHist, qEvents, notes, activity, device: x.device || ('iPhone 14 · app 4.12.0 · ' + (ahmad ? 'signed in 14 Jun 2022' : 'signed in ' + fmt.dateMed(r.joined))) };
  };

  /* ================================================================ APPEALS */
  AP.APPEAL_REASONS = [
    'AP-01 · Rider at fault, evidence confirms', 'AP-02 · Vehicle breakdown with proof', 'AP-03 · Customer unreachable, evidence verified', 'AP-04 · Merchant cancelled first',
    'AP-05 · Traffic incident verified (LTA)', 'AP-06 · Document renewed, compliance restored', 'AP-07 · Not enough evidence', 'AP-08 · Rating not related to rider conduct', 'AP-09 · Pay calculation error confirmed',
  ];
  const pickR = (s, id, pred) => s.riders.find((r) => r.id === id) || s.riders.find(pred) || s.riders[5];
  EM.seed('appeals', (s) => {
    const kelvin = pickR(s, 'R-22795', (r) => r.vehicle === 'open9' && r.status !== 'Suspended');
    const ravi = pickR(s, 'R-24593', (r) => r.vehicle === 'car' && r.status !== 'Suspended');
    const aisyah = pickR(s, 'R-21986', (r) => /Nur Aisyah/.test(r.name));
    const teck = pickR(s, 'R-20181', (r) => r.status === 'Suspended');
    const siva = s.riders.find((r) => r.vehicle === 'open16' && r.name !== 'Marcus Tan' && r.status !== 'Suspended') || pickR(s, 'R-20640', () => true);
    const raj = pickR(s, 'R-20666', (r) => r.status === 'Suspended' && r.id !== teck.id);
    const nick = pickR(s, 'R-21040', (r) => r.vehicle === 'cov9' && r.id !== 'R-20418');
    const shu = pickR(s, 'R-25287', (r) => r.quality < 76 && r.status !== 'Suspended');
    const veh = (r) => AP.vehName(r.vehicle);
    const A = [
      { id: 'AP-2207', kind: 'strike', type: 'Cancellation strike', order: 'EM-479002', riderId: kelvin.id, filed: ['2026-11-06', '18:22'], due: '2026-11-11', suggestion: 'Uphold',
        line: veh(kelvin),
        facts: [['Order', 'EM-479002', 'Thu, 5 Nov 2026 · Tan Brothers Hardware'], ['Pickup', '27 Defu Lane 10, #01-12', 'Arrived 14:00 · cancelled 14:12'], ['Penalty', '1 cancellation strike', 'Applied automatically at 14:12']],
        statement: 'I waited at the loading bay for 12 minutes and called three times. Nobody came down, so I cancelled.',
        evidence: { calls: [['14:01', 'To pickup contact', 'Not answered', 'about 30 s'], ['14:05', 'To pickup contact', 'Not answered', 'about 30 s'], ['14:09', 'To pickup contact', 'Not answered', 'about 30 s']],
          chat: { at: '14:02', text: "I'm at loading bay 2, please come down", state: 'Delivered, not read' }, gps: { text: 'Inside the pickup geofence 14:00–14:12', badge: '12 min on site' }, geofence: true },
        policy: { text: 'Customer unreachable: a valid rider cancellation after 10 min wait and 3 call attempts. No penalty; the rider receives a share of the cancellation fee.', checks: ['Waited 12 min (needs 10)', '3 calls made (needs 3)', 'Inside geofence the whole time'] },
        outcomes: { uphold: 'Uphold: remove strike and pay cancellation-fee share S$18.75', partial: 'Partial: remove strike, no fee share', reject: 'Reject: keep strike', info: 'Request more information' },
        reason: 'AP-03 · Customer unreachable, evidence verified', comp: 18.75,
        activity: [['Strike applied by the system', 'Thu 5 Nov, 14:12'], ['Appeal filed by ' + kelvin.name, 'Fri 6 Nov, 18:22 · rider app'], ['Call log, chat and GPS attached', 'Fri 6 Nov, 18:22 · system'], ['Opened by Daniel Koh', 'Tue 10 Nov, 09:55']] },
      { id: 'AP-2208', kind: 'strike', type: 'Late arrival strike', order: 'EM-480415', riderId: ravi.id, filed: ['2026-11-06', '20:41'], due: '2026-11-11', suggestion: 'Uphold', line: veh(ravi),
        facts: [['Order', 'EM-480415', 'Fri, 6 Nov 2026 · Lumen Electronics Pte Ltd'], ['Pickup', '25 Kallang Way, #04-11', 'Due 16:30 · arrived 16:52'], ['Penalty', '1 late arrival strike', 'Applied automatically at 16:52']],
        statement: 'There was an accident on the PIE near Eunos. Traffic did not move for 20 minutes. I messaged the merchant at 16:25.',
        evidence: { gps: { text: 'Stationary on PIE (Eunos exit) 16:18–16:39', badge: '21 min stopped' }, chat: { at: '16:25', text: 'Stuck in jam on PIE due to accident, will be about 20 min late', state: 'Read 16:26' }, lines: [['LTA traffic incident', 'Accident on PIE towards Tuas, after Eunos exit · 16:11–16:47'], ['Merchant reply', 'Ok noted, thanks for the update · 16:27']] },
        policy: { text: 'Late arrival caused by a verified traffic incident, with the customer informed before the pickup time, is not penalised.', checks: ['LTA incident on the route at the time', 'Customer messaged before 16:30', 'No other late arrivals this month'] },
        outcomes: { uphold: 'Uphold: remove strike', partial: 'Partial: remove strike, keep coaching note', reject: 'Reject: keep strike', info: 'Request more information' }, reason: 'AP-05 · Traffic incident verified (LTA)',
        activity: [['Strike applied by the system', 'Fri 6 Nov, 16:52'], ['Appeal filed by ' + ravi.name, 'Fri 6 Nov, 20:41 · rider app'], ['LTA incident matched to route', 'Fri 6 Nov, 20:41 · system']] },
      { id: 'AP-2210', kind: 'rating', type: 'Rating removal', order: 'EM-480877', riderId: aisyah.id, filed: ['2026-11-07', '12:05'], due: '2026-11-11', suggestion: 'Uphold', line: '1-star rating',
        facts: [['Order', 'EM-480877', 'Sat, 7 Nov 2026 · Greenleaf Grocers Pte Ltd'], ['Rating', '1 star', '"Goods arrived late, very disappointed"'], ['Impact', 'Rating 4.8 → 4.7', 'Quality score −1']],
        statement: 'The merchant handed over the goods 35 minutes late, so the delivery was late. It was not my fault.',
        evidence: { lines: [['Arrived at pickup', '10:02 · inside geofence'], ['Goods handed over', '10:37 · waiting time 35 min (photo 10:37)'], ['Delivered', '11:05 · 28 min after pickup, within estimate'], ['Waiting fee', 'S$12.50 charged to merchant']], photos: 2 },
        policy: { text: 'Ratings caused by merchant delays that are recorded as waiting time can be removed from the rider score.', checks: ['Waiting time recorded at pickup', 'Delivery within the estimate after pickup', 'Comment refers to lateness only'] },
        outcomes: { uphold: 'Uphold: remove rating from score', partial: 'Partial: keep rating, exclude from quality score', reject: 'Reject: keep rating', info: 'Request more information' }, reason: 'AP-08 · Rating not related to rider conduct',
        activity: [['Rated 1 star by customer', 'Sat 7 Nov, 11:40'], ['Appeal filed by ' + aisyah.name, 'Sat 7 Nov, 12:05 · rider app']] },
      { id: 'AP-2214', kind: 'suspension', type: 'Suspension for document expiry', order: null, riderId: teck.id, filed: ['2026-11-09', '08:30'], due: '2026-11-12', suggestion: 'Uphold', line: 'insurance renewed 9 Nov',
        facts: [['Suspended', 'Sat, 7 Nov 2026', 'Commercial insurance expired 6 Nov'], ['Renewal', 'New policy uploaded', 'Mon, 9 Nov 2026 · valid to 8 Nov 2027'], ['Impact', 'No job offers since 7 Nov', 'Account status Suspended']],
        statement: 'My insurance was renewed on 9 Nov. I uploaded the new policy. Please reactivate my account.',
        evidence: { lines: [['New policy', 'Income Insurance · policy GV-2291847 · 9 Nov 2026 to 8 Nov 2027'], ['Use clause', 'Goods for hire or reward · found'], ['Name and plate', 'Match Myinfo and LTA record']], doc: true },
        policy: { text: 'Riders suspended for an expired document are reinstated once a valid replacement is verified.', checks: ['New policy covers today', 'Use clause found', 'Plate matches vehicle record'] },
        outcomes: { uphold: 'Uphold: verify document and reinstate', partial: 'Partial: reinstate for 14 days pending insurer letter', reject: 'Reject: keep suspended', info: 'Request more information' }, reason: 'AP-06 · Document renewed, compliance restored',
        activity: [['Suspended automatically on expiry', 'Sat 7 Nov, 00:00 · system'], ['New insurance uploaded', 'Mon 9 Nov, 08:28 · rider app'], ['Appeal filed by ' + teck.name, 'Mon 9 Nov, 08:30 · rider app']] },
      { id: 'AP-2215', kind: 'strike', type: 'Complaint strike', order: 'EM-481203', riderId: siva.id, filed: ['2026-11-09', '17:48'], due: '2026-11-12', suggestion: 'Reject', line: veh(siva),
        facts: [['Order', 'EM-481203', 'Mon, 9 Nov 2026 · BuildRight Materials Pte Ltd'], ['Complaint', 'Rude to site staff', 'Filed by merchant 15:20'], ['Penalty', '1 complaint strike', 'Applied by Joyce Ong, Support']],
        statement: 'The site supervisor asked me to unload alone without a helper. I said it was not booked. I was not rude.',
        evidence: { lines: [['Merchant complaint', '"Driver shouted at our supervisor and refused to unload."'], ['Booking', 'No helper booked · tailgate lift not booked'], ['Second report', 'Security guard statement attached by merchant']], photos: 1 },
        policy: { text: 'Complaint strikes stand when the merchant report is supported by an independent statement. Refusing unbooked work is allowed; conduct is reviewed separately.', checks: ['Rider correctly refused unbooked unloading', 'Independent statement supports conduct complaint'], fail: [1] },
        outcomes: { uphold: 'Uphold: remove strike', partial: 'Partial: replace strike with a warning', reject: 'Reject: keep strike', info: 'Request more information' }, reason: 'AP-01 · Rider at fault, evidence confirms',
        activity: [['Complaint filed by BuildRight Materials', 'Mon 9 Nov, 15:20'], ['Strike applied by Joyce Ong', 'Mon 9 Nov, 16:02 · Support'], ['Appeal filed by ' + siva.name, 'Mon 9 Nov, 17:48 · rider app']] },
      { id: 'AP-2219', kind: 'deactivation', type: 'Deactivation review', order: null, riderId: raj.id, filed: ['2026-11-10', '07:15'], due: '2026-11-13', suggestion: 'Partial', line: 'quality score ' + raj.quality,
        facts: [['Status', 'Suspended pending review', 'Quality score below 65 for 4 weeks'], ['Quality score', raj.quality + ' / 100', 'Target 85 or above'], ['History', fmt.num(raj.trips) + ' trips', 'Joined ' + fmt.dateMed(raj.joined)]],
        statement: 'My phone was faulty and kept dropping offers, which hurt my acceptance. I have a new phone now. Please give me another chance.',
        evidence: { lines: [['Acceptance', '61% (last 4 weeks) · was 88% before'], ['App crash reports', '14 crashes from 12 Oct to 2 Nov on old device'], ['New device', 'Signed in 3 Nov · 0 crashes since']], quality: true },
        policy: { text: 'Riders below 65 for 4 weeks are deactivated unless a technical cause is shown. A probation period of 30 days at score 75 can be offered.', checks: ['Crash logs support a device fault', 'Score trend improving since new device'] },
        outcomes: { uphold: 'Uphold: reinstate with no conditions', partial: 'Partial: reinstate on 30-day probation', reject: 'Reject: deactivate account', info: 'Request more information' }, reason: 'AP-02 · Vehicle breakdown with proof',
        activity: [['Suspended pending review', 'Fri 6 Nov, 00:00 · system'], ['Appeal filed by ' + raj.name, 'Tue 10 Nov, 07:15 · rider app']] },
      { id: 'AP-2220', kind: 'earnings', type: 'Earnings dispute', order: 'EM-480662', riderId: nick.id, filed: ['2026-11-10', '08:05'], due: '2026-11-13', suggestion: 'Uphold', line: 'waiting fee not paid',
        facts: [['Order', 'EM-480662', 'Sun, 8 Nov 2026 · Pristine Pharma Distributors'], ['Claimed', 'S$6.00', 'Waiting fee, 22 min at drop-off'], ['Paid', 'S$0.00', 'Waiting fee not recorded']],
        statement: 'I waited 22 minutes at the clinic loading bay. The app timer froze so the fee was not added.',
        evidence: { lines: [['Arrived at drop-off', '15:04 · inside geofence'], ['Proof of delivery', '15:26 · signed by recipient'], ['App log', 'Waiting timer stopped at 15:05 (app 4.11.2 known issue)'], ['Expected fee', '12 min over 10 free × S$0.50 = S$6.00']] },
        policy: { text: 'Waiting fees are paid when GPS and proof-of-delivery times show the wait. Known app issues are corrected in the next payout.', checks: ['GPS inside geofence 22 min', 'Known timer issue in app 4.11.2'] },
        outcomes: { uphold: 'Uphold: add S$6.00 to next payout', partial: 'Partial: add S$3.00 to next payout', reject: 'Reject: no adjustment', info: 'Request more information' }, reason: 'AP-09 · Pay calculation error confirmed', comp: 6,
        activity: [['Appeal filed by ' + nick.name, 'Tue 10 Nov, 08:05 · rider app']] },
      { id: 'AP-2221', kind: 'quality', type: 'Quality score event', order: null, riderId: shu.id, filed: ['2026-11-10', '08:40'], due: '2026-11-13', suggestion: 'Reject', line: 'score warning at ' + shu.quality,
        facts: [['Event', 'Quality warning', 'Score fell below 75 on 8 Nov'], ['Quality score', shu.quality + ' / 100', 'Target 85 or above'], ['Main driver', 'Completion 89.2%', '4 failed stops in 2 weeks']],
        statement: 'Two of the failed stops were because the recipients were not home. I should not be penalised.',
        evidence: { lines: [['Failed stops', '4 in 14 days · 2 recipient unreachable, 2 rider cancelled'], ['Call attempts', '2 of 4 failed stops had 3 calls logged'], ['Policy', 'Recipient-unreachable stops with 3 calls are excluded']], quality: true },
        policy: { text: 'Failed stops with 3 logged call attempts are excluded from the quality score. The other 2 stops count.', checks: ['2 stops qualify for exclusion', '2 stops were rider cancellations'], fail: [1] },
        outcomes: { uphold: 'Uphold: remove warning', partial: 'Partial: exclude 2 stops and recalculate', reject: 'Reject: keep warning', info: 'Request more information' }, reason: 'AP-07 · Not enough evidence',
        activity: [['Quality warning issued', 'Sun 8 Nov, 00:00 · system'], ['Appeal filed by ' + shu.name, 'Tue 10 Nov, 08:40 · rider app']] },
    ];
    /* decided recently */
    const decided = [
      ['AP-2196', 'strike', 'Cancellation strike', 'EM-478221', 'R-26841', 'Upheld', 'Farah Iskandar', '2026-11-05', 'AP-02 · Vehicle breakdown with proof'],
      ['AP-2198', 'rating', 'Rating removal', 'EM-478540', 'R-23827', 'Rejected', 'Aisha Kamal', '2026-11-06', 'AP-07 · Not enough evidence'],
      ['AP-2200', 'earnings', 'Earnings dispute', 'EM-478902', 'R-25108', 'Partially upheld', 'Daniel Koh', '2026-11-06', 'AP-09 · Pay calculation error confirmed'],
      ['AP-2202', 'strike', 'Late arrival strike', 'EM-479310', 'R-24944', 'Upheld', 'Farah Iskandar', '2026-11-09', 'AP-05 · Traffic incident verified (LTA)'],
      ['AP-2204', 'suspension', 'Suspension for document expiry', null, 'R-22385', 'Upheld', 'Aisha Kamal', '2026-11-09', 'AP-06 · Document renewed, compliance restored'],
      ['AP-2205', 'strike', 'Complaint strike', 'EM-479988', 'R-28311', 'Rejected', 'Daniel Koh', '2026-11-09', 'AP-01 · Rider at fault, evidence confirms'],
    ].map(([id, kind, type, order, rid, status, by, date, reason]) => {
      const rd = pickR(s, rid, () => true);
      return { id, kind, type, order, riderId: rd.id, filed: [EM.addDays(date, -2), '19:10'], due: EM.addDays(date, 1), status, line: AP.vehName(rd.vehicle), facts: [['Order', order || '—', ''], ['Outcome', status, reason]], statement: '', evidence: { lines: [] }, policy: null, outcomes: {},
        decision: { outcome: status, by, date, at: '15:30', reason, note: '' }, activity: [['Appeal filed', fmt.dayShort(EM.addDays(date, -2)) + ', 19:10 · rider app'], [status + ' by ' + by, fmt.dayShort(date) + ', 15:30']] };
    });
    return A.map((a) => Object.assign({ status: 'Open' }, a)).concat(decided);
  });
  AP.appealOpen = (a) => a.status === 'Open' || a.status === 'More info requested';

  /* ================================================================ MERCHANTS */
  EM.seed('pplMerchant', () => ({}));
  AP.mx = (id) => ((EM.state().pplMerchant || {})[id]) || {};
  AP.updMx = (id, key, def, fn) => EM.set((s) => {
    s.pplMerchant = s.pplMerchant || {};
    const o = (s.pplMerchant[id] = s.pplMerchant[id] || {});
    if (o[key] === undefined) o[key] = EM.clone(def);
    fn(o, s);
  });
  AP.setMerchant = (id, fn) => EM.set((s) => { const m = s.merchants.find((x) => x.id === id); if (m) fn(m, s); });
  AP.merchantAct = (id, text, tone) => EM.set((s) => { s.pplMerchant = s.pplMerchant || {}; const o = (s.pplMerchant[id] = s.pplMerchant[id] || {}); o.activity = o.activity || []; o.activity.unshift({ date: EM.TODAY, at: EM.nowHM(), actor: s.me.name, text, tone }); });
  AP.verification = (m) => (m.status === 'Pending KYC' ? { label: 'Needs review', tone: 'warn', sub: 'UEN documents uploaded' } : m.status === 'Rejected' ? { label: 'Rejected', tone: 'danger' } : { label: 'Verified', tone: 'ok', sub: 'UEN and ACRA' });
  AP.creditPct = (m) => (m.creditLimit > 0 ? Math.round((m.creditUsed / m.creditLimit) * 100) : 0);
  AP.domain = (m) => (m.id === 'M-1042' ? 'kopilane.sg' : (m.email || '').split('@')[1] || 'example.com.sg');
  AP.lastOrder = (m) => {
    const os = EM.state().orders.filter((o) => o.merchantId === m.id && o.date === EM.TODAY).sort((a, b) => b.createdMins - a.createdMins);
    if (os.length) return { label: 'Today ' + os[0].created, sort: 10000 + os[0].createdMins };
    if (m.ordersMTD === 0) return { label: 'None', sort: 0 };
    const n = parseInt(m.id.slice(2), 10); const d = 1 + (n % 4); const t = 8 * 60 + ((n * 53) % 600);
    return { label: fmt.dayShort(EM.addDays(EM.TODAY, -d)) + ' ' + fmt.hm(t), sort: 10000 - d * 1440 + t - 1440 };
  };

  /* Deterministic account details for any merchant. */
  AP.merchantInfo = (m) => {
    const x = AP.mx(m.id);
    const kopi = m.id === 'M-1042';
    const n = parseInt(m.id.slice(2), 10) || 1; const rr = EM.rng(n * 13 + 5);
    const dom = AP.domain(m);
    const mail = (nm) => nm.toLowerCase().replace(/^dr /, '').replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '') + '@' + dom;
    const termsDays = { 'Net 7': 7, 'Net 15': 15, 'Net 30': 30, 'Net 45': 45 }[m.terms] || 0;
    const credit = termsDays > 0;
    const address = kopi ? '18 Tai Seng Street, #03-02, Singapore 539775' : EM.geo.address(EM.geo.AREAS.includes(m.area) ? m.area : 'Ubi', rr);
    const departments = kopi ? ['Operations', 'Outlets', 'Catering'] : rr.chance(0.5) ? ['Operations', 'Sales'] : ['Operations'];

    /* invoices (billed months) */
    let invoices;
    if (kopi) invoices = [
      { id: 'INV-2026-10-0042', month: 'October 2026', issued: '2026-11-01', due: '2026-12-01', amount: 7914.55, status: 'Unpaid', orders: 99 },
      { id: 'INV-2026-09-0035', month: 'September 2026', issued: '2026-10-01', due: '2026-10-31', amount: 7206.9, status: 'Paid', paid: '2026-10-28', orders: 91 },
      { id: 'INV-2026-08-0029', month: 'August 2026', issued: '2026-09-01', due: '2026-10-01', amount: 6988.15, status: 'Paid', paid: '2026-09-29', orders: 88 },
      { id: 'INV-2026-07-0024', month: 'July 2026', issued: '2026-08-01', due: '2026-08-31', amount: 6512.4, status: 'Paid', paid: '2026-08-27', orders: 82 },
      { id: 'INV-2026-06-0019', month: 'June 2026', issued: '2026-07-01', due: '2026-07-31', amount: 6230.8, status: 'Paid', paid: '2026-07-30', orders: 79 },
      { id: 'INV-2026-05-0016', month: 'May 2026', issued: '2026-06-01', due: '2026-07-01', amount: 5988.25, status: 'Paid', paid: '2026-06-26', orders: 75 },
    ];
    else if (!credit) invoices = [];
    else {
      const billed = Math.max(0, EM.round2(m.creditUsed - m.gmvMTD));
      const onHold = m.status === 'On hold' || m.status === 'Suspended';
      const monthly = Math.max(400, EM.round2(m.gmvMTD * 2.9));
      invoices = [10, 9, 8, 7, 6, 5].map((mo, i) => {
        const issued = '2026-' + String(mo + 1).padStart(2, '0') + '-01';
        const due = EM.addDays(issued, termsDays);
        const seq = String(10 + ((n * 7 + mo * 3) % 89)).padStart(4, '0');
        const amt = i === 0 && billed > 0 ? billed : EM.round2(monthly * rr.float(0.82, 1.12));
        const unpaid = (i === 0 && billed > 0) || (onHold && i === 1);
        const st = unpaid ? (EM.daysBetween(due, EM.TODAY) > 0 ? 'Overdue' : 'Unpaid') : 'Paid';
        return { id: 'INV-2026-' + String(mo).padStart(2, '0') + '-' + seq, month: fmt.month('2026-' + String(mo).padStart(2, '0') + '-01'), issued, due, amount: amt, status: st, paid: st === 'Paid' ? EM.addDays(due, -rr.int(1, 6)) : null, orders: Math.max(5, Math.round(amt / (m.gmvMTD / Math.max(1, m.ordersMTD) || 60))) };
      });
      if (onHold) { invoices[1].due = EM.addDays(EM.TODAY, -40); invoices[1].status = 'Overdue'; }
    }
    /* the receivables ledger (F04) is the source of truth for the months it holds, so payments recorded there show here */
    const ledger = (EM.state().merchantInvoices || []).filter((d) => d.kind !== 'cn' && d.merchantId === m.id);
    if (ledger.length && window.AT && AT.invStatus) {
      const fromLedger = ledger.map((d) => { const last = (d.payments || []).slice(-1)[0]; return { id: d.id, month: fmt.month(d.period + '-01'), issued: d.issued, due: d.due, amount: d.total, status: AT.invStatus(d), paid: last ? last.date : null, orders: d.deliveries }; });
      const months = fromLedger.map((iv) => iv.month);
      invoices = fromLedger.concat(invoices.filter((iv) => !months.includes(iv.month))).sort((a, b) => b.issued.localeCompare(a.issued));
    }
    invoices = (x.invoiceState ? invoices.map((iv) => Object.assign({}, iv, x.invoiceState[iv.id] || {})) : invoices);
    const overdue = EM.sum(invoices.filter((iv) => iv.status === 'Overdue'), (iv) => iv.amount);

    const team = x.team || (kopi ? [
      { name: 'Siti Rahman', email: 'siti.rahman@kopilane.sg', role: 'Admin', title: 'Operations Executive', mfa: true, last: 'Today 09:42', dept: 'Operations', status: 'Active' },
      { name: 'Marcus Tan', email: 'marcus.tan@kopilane.sg', role: 'Manager', title: '', mfa: true, last: 'Mon 9 Nov 18:05', dept: 'Outlets', status: 'Active' },
      { name: 'Priya Nair', email: 'priya.nair@kopilane.sg', role: 'Finance', title: '', mfa: true, last: 'Fri 6 Nov 11:30', dept: 'Operations', status: 'Active' },
    ] : [{ name: m.contact, email: mail(m.contact), role: 'Admin', title: 'Account owner', mfa: true, last: m.ordersMTD ? 'Today 08:5' + (n % 10) : '—', dept: 'Operations', status: 'Active' }]
      .concat(m.plan === 'Starter' ? [] : [{ name: EM.personName(rr), role: 'Booker', title: '', mfa: rr.chance(0.7), last: 'Mon 9 Nov 1' + (n % 9) + ':2' + (n % 6), dept: 'Operations', status: 'Active' }])
      .concat(m.plan === 'Enterprise' ? [{ name: EM.personName(rr), role: 'Finance', title: '', mfa: true, last: 'Fri 6 Nov 10:15', dept: 'Finance', status: 'Active' }] : [])
      .map((u) => Object.assign({ email: u.email || mail(u.name) }, u)));

    const kyc = x.kyc || [
      { key: 'acra', name: 'ACRA business profile (bizfile)', meta: 'PDF · 3 pages', by: m.contact, date: m.since, kind: 'paper', status: m.status === 'Pending KYC' ? 'Needs review' : 'Verified', check: m.status === 'Pending KYC' ? 'Uploaded · UEN ' + m.uen + ' to be matched with ACRA' : 'Live company · name and UEN match' },
      { key: 'director', name: 'Director ID (Myinfo Business)', meta: 'Myinfo · ' + (kopi ? 'Tan Boon Kiat' : m.contact), by: m.contact, date: m.since, kind: 'id', status: m.status === 'Pending KYC' ? 'Needs review' : 'Verified', check: 'Director listed on ACRA profile' },
      { key: 'address', name: 'Proof of business address', meta: 'PDF · utility bill', by: m.contact, date: m.since, kind: 'paper', status: m.status === 'Pending KYC' && n % 2 ? 'Needs review' : 'Verified', check: 'Matches registered address' },
    ].concat(credit ? [{ key: 'credit', name: 'Credit application, signed', meta: 'PDF · 4 pages · ' + m.terms, by: kopi ? 'Priya Nair' : m.contact, date: kopi ? '2024-03-20' : m.since, kind: 'paper', status: m.status === 'Pending KYC' ? 'Needs review' : 'Verified', check: 'Signed by a director · credit check grade B+' }] : []);

    const rates = x.rates || (kopi ? [
      { id: 'RT-1', name: 'Volume discount', scope: 'Covered truck 9ft', type: 'Discount %', value: 5, from: '2027-01-01', to: '2027-12-31', note: 'Over 80 deliveries a month' },
      { id: 'RT-2', name: 'Launch offer', scope: 'All vehicles', type: 'Discount %', value: 10, from: '2025-02-03', to: '2025-04-30', note: 'New business account offer' },
    ] : m.plan === 'Enterprise' ? [
      { id: 'RT-1', name: 'Enterprise discount', scope: 'All vehicles', type: 'Discount %', value: 8, from: '2026-01-01', to: '2026-12-31', note: 'Annual contract' },
      { id: 'RT-2', name: 'Fixed price Tuas to CBD', scope: 'Open truck 14ft', type: 'Fixed price S$', value: 168, from: '2026-04-01', to: '2027-03-31', note: 'Zone-to-zone' },
    ] : []);

    const days = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'].map((d) => '2026-11-' + d);
    const W = [0.45, 1.15, 1.25, 1.15, 1.25, 1.4, 0.8, 0.45, 1.25, 0.7];
    let byDay = kopi ? [4, 10, 11, 10, 11, 12, 7, 4, 11, 6] : W.map((w) => Math.round((m.ordersMTD * w) / 9.85));
    if (!kopi) { const diff = m.ordersMTD - EM.sum(byDay); byDay[5] = Math.max(0, byDay[5] + diff); }

    const reminders = x.reminders || { before: true, due: true, after: true, hold: true };
    const creditLog = x.creditLog || (kopi ? [{ from: 10000, to: 20000, date: '2026-06-02', by: 'Rachel Teo', approver: 'Grace Lee, Finance' }] : credit ? [{ from: 0, to: m.creditLimit, date: m.since, by: m.accountManager !== '—' ? m.accountManager : 'Grace Lim', approver: 'Michelle Tan, Finance' }] : []);
    const api = x.api || (kopi ? { sandbox: 'em_test_••••4F2a', created: '2026-10-12', createdBy: 'Marcus Tan', lastUsed: '2026-10-14', live: null, webhooks: 0, requested: false } : { sandbox: m.plan === 'Enterprise' ? 'em_test_••••' + (n * 37 % 9000 + 1000) : null, created: m.since, createdBy: m.contact, lastUsed: '2026-11-0' + (1 + n % 8), live: m.plan === 'Enterprise' ? 'em_live_••••' + (n * 91 % 9000 + 1000) : null, webhooks: m.plan === 'Enterprise' ? 2 : 0, requested: false });
    const blacklist = x.blacklist || [];
    const notes = x.notes || (kopi ? [
      { by: 'Grace Lim', date: '2026-10-20', text: 'Quarterly review done. Siti expects volumes to grow with the new Tanjong Pagar outlet; may ask for a higher limit in Q1.' },
      { by: 'Michelle Tan', date: '2026-06-02', text: 'Credit limit raised to S$20,000 after 3 months paid on time.' },
    ] : []);
    const seedAct = kopi ? [
      { date: EM.TODAY, at: '09:42', actor: 'Siti Rahman', text: 'Approved extra charge on EM-482913 · +S$2.00' },
      { date: EM.TODAY, at: '09:12', actor: 'Siti Rahman', text: 'Booked EM-482913 · Outlets · PO-OUT-1107' },
      { date: '2026-11-01', at: '06:00', actor: 'System', text: 'Invoice INV-2026-10-0042 issued · S$7,914.55' },
      { date: '2026-10-28', at: '14:10', actor: 'System', text: 'Payment received for INV-2026-09-0035 · S$7,206.90' },
      { date: '2026-10-12', at: '16:40', actor: 'Marcus Tan', text: 'Created sandbox API key em_test_••••4F2a' },
    ] : [
      { date: EM.addDays(EM.TODAY, -9), at: '06:00', actor: 'System', text: credit ? 'Monthly statement issued' : 'Monthly receipt summary sent' },
      { date: m.since, at: '10:00', actor: m.accountManager !== '—' ? m.accountManager : 'System', text: 'Business account opened · ' + m.plan },
    ];
    const audit = (EM.state().audit || []).filter((a) => a.target === m.id || a.target === m.name).map((a) => ({ date: a.date, at: a.at, actor: a.actor, text: a.action + (a.detail ? ' · ' + a.detail : '') }));
    const own = x.activity || [];
    const activity = own.concat(audit.filter((a) => !own.some((o) => o.at === a.at && o.date === a.date && a.text.indexOf(o.text) === 0))).concat(seedAct);
    const avg = m.ordersMTD ? EM.round2(m.gmvMTD / m.ordersMTD) : 0;
    const onTimeN = Math.round((m.onTime / 100) * m.ordersMTD);
    const unbilled = credit ? Math.min(m.creditUsed, m.gmvMTD) : 0;
    const billedUnpaid = credit ? Math.max(0, EM.round2(m.creditUsed - unbilled)) : 0;
    return { kopi, credit, termsDays, address, departments, invoices, overdue, team, kyc, rates, days, byDay, reminders, creditLog, api, blacklist, notes, activity, avg, onTimeN, unbilled, billedUnpaid, nextReview: kopi ? '2027-01-15' : EM.addDays(EM.TODAY, 30 + (n % 60)), call: x.calls || [] };
  };
  AP.rateStatus = (rt) => (EM.daysBetween(EM.TODAY, rt.from) > 0 ? { label: 'Scheduled', tone: 'info' } : rt.to && EM.daysBetween(rt.to, EM.TODAY) > 0 ? { label: 'Expired', tone: 'neutral' } : { label: 'Active', tone: 'ok' });
  AP.INDUSTRIES = ['F&B distribution', 'F&B', 'Grocery', 'Building materials', 'Construction', 'Electronics retail', 'Electronics B2B', 'Healthcare', 'Furniture retail', 'Retail', 'Wholesale', 'Logistics', 'Events', 'Printing', 'Office supplies', 'Auto parts', 'Trade services', 'Catering'];
})();
