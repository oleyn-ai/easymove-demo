/* P03 · Documents — s.documents with status and expiry (warns under 90 days), view in a sheet, renew/replace via
   EM.camera + new expiry → 'In review' → 'Valid' a few seconds later; add a document; expiry reminders switch.
   ?doc=roadtax opens the renew sheet straight away (from the inbox). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const RO = window.RO;
  const fmt = EM.fmt;
  const REVIEW_MS = 4000;

  const META = {
    nric: { number: 'S••••821F', issuer: 'ICA, from Singpass Myinfo', icon: 'id-card' },
    licence: { number: 'S••••821F · Class 3', issuer: 'Singapore Police Force (Traffic Police)', icon: 'id-card' },
    logcard: { number: 'GBK 4821M', issuer: 'Land Transport Authority', icon: 'file-text' },
    insurance: { number: 'CV-2026-88231045', issuer: 'Commercial vehicle policy', icon: 'shield-check' },
    roadtax: { number: 'GBK 4821M', issuer: 'Land Transport Authority', icon: 'receipt' },
    inspection: { number: 'INS-260712-4821', issuer: 'Authorised inspection centre', icon: 'clipboard-check' },
  };
  const camKind = (d) => (d.kind === 'licence' || d.kind === 'id' ? 'doc' : 'paper');
  const daysLeft = (d) => (d.expiry ? EM.daysBetween(EM.TODAY, d.expiry) : null);
  const statusOf = (d) => {
    if (d.status === 'In review') return ['In review', 'warn'];
    const n = daysLeft(d);
    if (n != null && n < 0) return ['Expired', 'danger'];
    if (n != null && n < 90) return [fmt.plural(n, 'day') + ' left', 'warn'];
    return [d.status, 'ok'];
  };

  function RenewSheet({ d, close, isNew }) {
    const [shot, setShot] = useState(null);
    const [expiry, setExpiry] = useState('');
    const [type, setType] = useState('');
    const [t, setT] = useState(false);
    const types = ['Rental agreement', "Owner's authorisation letter", 'Vocational licence', 'Food hygiene certificate', 'Other'];
    const needExp = isNew ? false : !!d.expiry;
    const expErr = expiry ? (expiry <= EM.TODAY ? 'Choose a date after today' : !isNew && d.expiry && expiry < d.expiry ? 'The new date should be after ' + fmt.dateMed(d.expiry) : null) : needExp ? 'Enter the new expiry date' : null;
    const ok = shot && !expErr && (!isNew || type);
    const take = () => EM.camera({ title: isNew ? 'New document' : d.name.split(' · ')[0], hint: 'Fit the whole document inside the frame', kind: isNew ? 'paper' : camKind(d), onCapture: setShot });
    const send = () => {
      setT(true); if (!ok) return;
      const due = Date.now() + REVIEW_MS;
      EM.set((st) => {
        if (isNew) st.documents.push({ id: 'doc-' + EM.uid('').slice(0, 5), name: type, sub: expiry ? 'Expires ' + fmt.dateMed(expiry) : 'Added ' + fmt.dateMed(EM.TODAY), status: 'In review', expiry: null, pendingExpiry: expiry || null, kind: 'paper', reviewDue: due, seed: shot.seed });
        else { const x = st.documents.find((y) => y.id === d.id); x.status = 'In review'; x.reviewDue = due; x.pendingExpiry = expiry || null; x.seed = shot.seed; }
      });
      RO.scheduleReview(REVIEW_MS);
      close();
      EM.toast('Sent for review', { tone: 'info', sub: 'Usually checked within a few minutes' });
    };
    return html`<div class="modal-bd col" style="gap:14px">
        ${isNew && html`<${EM.Field} label="Document type" required=${true} error=${t && !type ? 'Choose a type' : null}>
          <select class="select" value=${type} onChange=${(e) => setType(e.target.value)} aria-label="Document type"><option value="">Choose…</option>${types.map((x) => html`<option key=${x} value=${x}>${x}</option>`)}</select></${EM.Field}>`}
        ${shot ? html`<div class="row gap-12">
            ${h(EM.Photo, { seed: shot.seed, kind: isNew ? 'paper' : d.kind === 'id' ? 'id' : d.kind, w: 96, h: 72, radius: 10, onClick: () => EM.viewPhoto({ seed: shot.seed, kind: isNew ? 'paper' : d.kind, title: 'New photo' }), label: 'View new photo' })}
            <span class="grow col gap-2"><b class="small">Photo taken</b><span class="tiny muted">${EM.TODAY_LABEL} · ${shot.ts}</span></span>
            <button type="button" class="btn btn-secondary btn-sm" onClick=${take}>${EM.icon('rotate-ccw', 16)}Retake</button></div>`
          : html`<button type="button" class="photo-add" style="width:100%;height:120px" onClick=${take}>${EM.icon('camera', 26)}<span>Take a photo of the ${isNew ? 'document' : 'new ' + d.name.split(' · ')[0].toLowerCase()}</span></button>`}
        ${t && !shot && html`<span class="err">${EM.icon('circle-alert', 14)}Take a photo first</span>`}
        ${(needExp || isNew) && html`<${EM.Field} label=${needExp ? 'New expiry date' : 'Expiry date'} required=${needExp} optional=${!needExp} error=${(t || expiry) && expErr ? expErr : null} hint=${!isNew && d.expiry ? 'Current: ' + fmt.dateMed(d.expiry) : null}>
          <input class="input" type="date" min=${EM.addDays(EM.TODAY, 1)} value=${expiry} onInput=${(e) => setExpiry(e.target.value)} aria-label="Expiry date" /></${EM.Field}>`}
        <span class="tiny muted">We check new documents within a few minutes. You stay online while we check.</span>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" onClick=${send}>${EM.icon('upload', 18)}Submit for review</button></div>`;
  }
  const renew = (d) => EM.sheet({ title: (d.expiry ? 'Renew ' : 'Replace ') + d.name.split(' · ')[0].toLowerCase(), sub: d.sub, render: (close) => h(RenewSheet, { d, close }) });
  const addDoc = () => EM.sheet({ title: 'Add a document', sub: 'For rented vehicles, extra licences or certificates', render: (close) => h(RenewSheet, { d: {}, close, isNew: true }) });

  function view(d) {
    const m = META[d.id] || { number: '—', issuer: 'Uploaded by you', icon: 'file-text' };
    const [st, tone] = statusOf(d);
    EM.sheet({
      title: d.name, sub: d.sub,
      render: (close) => html`<div class="modal-bd col" style="gap:14px">
          ${h(EM.Photo, { seed: d.seed != null ? d.seed : d.id.length, kind: d.kind === 'id' ? 'id' : d.kind || 'paper', w: '100%', h: 200, stamp: d.updated ? 'Updated ' + fmt.dateMed(d.updated) : null })}
          <dl class="kv">
            <dt>Status</dt><dd>${h(EM.Pill, { tone }, st)}</dd>
            <dt>Number</dt><dd class="tnum">${m.number}</dd>
            <dt>Issued by</dt><dd>${m.issuer}</dd>
            <dt>Expiry</dt><dd>${d.expiry ? fmt.date(d.expiry) : 'Does not expire'}</dd>
            ${d.expiry && html`<dt>Reminders</dt><dd>${EM.state().rider.settings.docReminders === false ? 'Off' : '30, 14 and 3 days before'}</dd>`}
          </dl>
        </div>
        <div class="modal-ft">
          <button type="button" class="btn btn-secondary" onClick=${() => close()}>Close</button>
          ${d.id === 'nric' ? html`<button type="button" class="btn btn-primary" onClick=${() => { close(); EM.toast('Myinfo refreshed', { sub: 'Your NRIC details are up to date' }); }}>${EM.icon('refresh-cw', 18)}Refresh from Myinfo</button>`
            : d.status !== 'In review' && html`<button type="button" class="btn btn-primary" onClick=${() => { close(); renew(d); }}>${EM.icon('upload', 18)}${d.expiry ? 'Renew' : 'Replace'}</button>`}
        </div>`,
    });
  }

  function Documents({ query }) {
    const s = EM.useStore();
    const docs = s.documents;
    const rem = s.rider.settings.docReminders !== false;
    EM.useInterval(() => RO.finishReviews(false), docs.some((d) => d.status === 'In review') ? 1000 : null);
    useEffect(() => {
      RO.finishReviews(true);
      if (query && query.doc) { const d = EM.state().documents.find((x) => x.id === query.doc); if (d && d.status !== 'In review') setTimeout(() => renew(d), 250); }
    }, []);
    const attention = docs.filter((d) => statusOf(d)[1] !== 'ok');

    return html`<${EM.Screen} title="Documents" back="/me" right=${html`<button type="button" class="icon-btn round" aria-label="Add a document" onClick=${addDoc}>${EM.icon('plus', 22)}</button>`} footer=${html`<button type="button" class="btn btn-primary btn-block" onClick=${() => EM.back('/me')}>Done</button>`}>
      <div class="col gap-12">
        ${attention.length ? h(EM.Note, { tone: 'warn', title: attention.length === 1 ? attention[0].name.split(' · ')[0] + ' needs attention' : attention.length + ' documents need attention' }, attention.map((d) => d.name.split(' · ')[0] + ' · ' + statusOf(d)[0].toLowerCase()).join(', ') + '. Renew early so jobs do not pause.')
          : h(EM.Note, { tone: 'ok', title: 'All documents valid' }, "You're cleared for jobs with " + s.rider.vehicle.plate + '.')}
        ${docs.map((d) => {
          const [st, tone] = statusOf(d);
          const m = META[d.id] || { icon: 'file-text' };
          const n = daysLeft(d);
          return html`<div class="m-card col gap-12" key=${d.id}>
            <div class="row gap-12">
              <span class=${'pill nodot ' + (tone === 'ok' ? 'neutral' : tone)} style="width:40px;height:40px;padding:0;justify-content:center;border-radius:10px">${EM.icon(d.status === 'In review' ? 'hourglass' : m.icon, 20)}</span>
              <span class="grow col gap-2" style="min-width:0"><b class="small" style="font-size:14px">${d.name}</b><span class="tiny muted">${d.status === 'In review' ? 'New upload being checked' + (d.pendingExpiry ? ' · to ' + fmt.dateMed(d.pendingExpiry) : '') : d.sub}</span></span>
              ${h(EM.Pill, { tone, live: d.status === 'In review' }, st)}
            </div>
            ${n != null && n < 90 && n >= 0 && d.status !== 'In review' && html`<div>${h(EM.Progress, { value: 90 - n, max: 90, tone: 'warn', thin: true, label: n + ' days left' })}</div>`}
            <div class="row gap-8">
              <button type="button" class="btn btn-secondary btn-sm" onClick=${() => view(d)}>${EM.icon('eye', 16)}View</button>
              ${d.id !== 'nric' && d.status !== 'In review' && html`<button type="button" class=${'btn btn-sm ' + (tone === 'warn' || tone === 'danger' ? 'btn-primary' : 'btn-ghost')} onClick=${() => renew(d)}>${EM.icon('upload', 16)}${tone === 'warn' || tone === 'danger' ? 'Renew now' : 'Re-upload'}</button>`}
            </div>
          </div>`;
        })}
        <button type="button" class="btn btn-secondary btn-block" onClick=${addDoc}>${EM.icon('file-plus', 18)}Add a document</button>
        <section class="m-card col gap-8">
          <${EM.Switch} on=${rem} onChange=${(on) => { EM.set((st) => { st.rider.settings.docReminders = on; }); EM.toast(on ? 'Expiry reminders on' : 'Expiry reminders off', { tone: on ? 'success' : 'info', sub: on ? '30, 14 and 3 days before' : 'You will not get reminders by SMS' }); }} label="Expiry reminders at 30, 14 and 3 days" sub="By SMS and in your inbox" />
          <span class="tiny muted">Jobs pause if a document expires. Re-upload any time.</span>
        </section>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/documents', Documents, { code: 'P03', title: 'Documents', flow: 'me' });
})();
