/* P02 · Appeal — choose the event (or ?event=EV-2), reason, explanation, evidence (camera or trip photos) →
   s.appeals 'In review', event 'Appeal in review', inbox message. Shows existing appeals and their states. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const RO = window.RO;
  const fmt = EM.fmt;

  const REASONS = {
    cancel: ['Vehicle breakdown', 'Family or medical emergency', 'Customer unreachable', 'Wrong vehicle booked', 'Oversized or unsafe goods', 'Other'],
    rating: ['Delay caused by the merchant', 'Traffic accident or road closure', 'Rating was for another issue', 'Goods were damaged before pickup', 'Other'],
  };
  const kindOf = (e) => (/rating/i.test(e.title) ? 'rating' : 'cancel');
  const orderOf = (e) => (e.sub.match(/EM-\d+/) || [''])[0];
  const tone = (st) => (/upheld|removed/i.test(st) && !/not/i.test(st) ? 'ok' : /review/i.test(st) ? 'warn' : /not upheld/i.test(st) ? 'danger' : 'neutral');

  function TripPhotos({ close, order, onPick }) {
    const seeds = [2, 5, 8, 1, 6, 9];
    const times = ['14:02', '14:05', '14:08', '14:20', '14:21', '14:24'];
    const [sel, setSel] = useState([]);
    return html`<div class="modal-bd col gap-12">
        <span class="small muted">Photos and records from ${order}. Tap to select.</span>
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
          ${seeds.map((sd, i) => { const on = sel.includes(i); return html`<button type="button" key=${i} aria-pressed=${on} aria-label=${'Trip photo ' + (i + 1)} onClick=${() => setSel(on ? sel.filter((x) => x !== i) : sel.concat([i]))}
            style=${'position:relative;padding:0;border:2px solid ' + (on ? 'var(--red)' : 'transparent') + ';border-radius:14px;background:none;cursor:pointer'}>
            ${h(EM.Photo, { seed: sd, w: '100%', h: 96, stamp: times[i] + (i < 3 ? ' · pickup' : ' · cancel') })}
            ${on && html`<span class="ro-sel">${EM.icon('check', 14, { stroke: 3 })}</span>`}</button>`; })}
        </div>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!sel.length} onClick=${() => { onPick(sel.map((i) => ({ kind: 'photo', seed: seeds[i], label: 'Trip photo · ' + times[i] }))); close(); }}>Attach ${sel.length || ''} ${sel.length === 1 ? 'photo' : 'photos'}</button></div>`;
  }

  function AppealCard({ a, open }) {
    return html`<button type="button" class="list-row" onClick=${() => open(a)} style="align-items:flex-start">
      <span class=${'ico ' + (tone(a.status) === 'ok' ? 'ok' : tone(a.status) === 'warn' ? 'warn' : tone(a.status) === 'danger' ? 'red' : '')}>${EM.icon('scale', 18)}</span>
      <span class="grow col gap-2" style="min-width:0"><span class="row between gap-8"><b class="small">${a.title}</b>${h(EM.Pill, { tone: tone(a.status) }, a.status)}</span>
        <span class="tiny muted"><span class="ref">${a.id}</span> · ${a.order} · ${a.reason}</span>
        <span class="tiny muted">${a.status === 'In review' ? 'Decision by ' + fmt.date(a.decideBy).replace(', 2026', '') : 'Decided ' + fmt.dateMed(a.decided)}</span></span>
    </button>`;
  }
  function openAppeal(a) {
    EM.sheet({
      title: a.title, sub: a.id + ' · ' + a.order,
      body: html`<div class="col gap-12">
        <div class="row gap-8">${h(EM.Pill, { tone: tone(a.status) }, a.status)}<span class="tiny muted">${a.reason}</span></div>
        <p class="small">${a.text}</p>
        ${a.evidence && a.evidence.length > 0 && html`<div class="chips">${a.evidence.map((e, i) => h(EM.Tag, { key: i, icon: 'paperclip' }, typeof e === 'string' ? e : e.label))}</div>`}
        ${h(EM.Timeline, { items: [
          { time: fmt.dateShort(a.submitted), title: 'Submitted', state: 'done' },
          { time: a.status === 'In review' ? 'Now' : fmt.dateShort(a.decided), title: 'In review', sub: 'A person on the rider quality team checks your evidence', state: a.status === 'In review' ? 'current' : 'done' },
          { time: a.status === 'In review' ? 'By ' + fmt.dateShort(a.decideBy) : fmt.dateShort(a.decided), title: a.status === 'In review' ? 'Decision' : 'Decision: ' + a.status.toLowerCase(), sub: a.outcome || "You'll get the decision in your inbox.", state: a.status === 'In review' ? 'todo' : tone(a.status) === 'ok' ? 'done' : 'danger' },
        ] })}
      </div>`,
      actions: [{ label: 'Close', kind: 'primary' }],
    });
  }

  function Appeal({ query }) {
    const s = EM.useStore();
    const p = s.performance;
    const appeals = s.appeals || [];
    const open = p.events.filter((e) => e.appealable && e.status === 'Counted' && !appeals.some((a) => a.eventId === e.id && a.status === 'In review'));
    const qOk = query && query.event && (open.some((e) => e.id === query.event) || appeals.some((a) => a.eventId === query.event && a.status === 'In review'));
    const [evId, setEvId] = useState(qOk ? query.event : open[0] ? open[0].id : null);
    const ev = p.events.find((e) => e.id === evId) || null;
    const existing = ev ? appeals.find((a) => a.eventId === ev.id && a.status === 'In review') : null;
    const [reason, setReason] = useState('');
    const [text, setText] = useState('');
    const [evidence, setEvidence] = useState([]);
    const [touched, setTouched] = useState(false);
    const [busy, setBusy] = useState(false);
    const [sent, setSent] = useState(null);
    const kind = ev ? kindOf(ev) : 'cancel';
    const order = ev ? orderOf(ev) : '';
    const errs = { ev: ev ? null : 'Choose what to appeal', reason: reason ? null : 'Choose a reason', text: text.trim().length < 20 ? 'Tell us what happened (at least 20 characters)' : null };
    const ok = !Object.values(errs).some(Boolean);
    const pick = (id) => { setEvId(id); setReason(''); setEvidence([]); };

    const submit = () => {
      setTouched(true);
      if (!ok) { EM.toast('Check your appeal', { tone: 'warn', sub: Object.values(errs).filter(Boolean)[0] }); return; }
      setBusy(true);
      setTimeout(() => {
        const id = 'AP-' + (2100 + appeals.length + 1);
        const rec = { id, eventId: ev.id, order, title: ev.title, eventDate: ev.date, reason, text: text.trim(), evidence: [{ kind: 'auto', label: 'Location history for ' + order }].concat(evidence.map((e) => ({ kind: e.kind, label: e.label, seed: e.seed }))), submitted: EM.TODAY, submittedHM: EM.nowHM(), status: 'In review', decideBy: EM.addDays(EM.TODAY, 2) };
        EM.set((st) => {
          st.appeals.unshift(rec);
          const e = st.performance.events.find((x) => x.id === ev.id); if (e) e.status = 'Appeal in review';
          st.inbox.unshift({ id: 'IN-' + EM.uid('').slice(0, 5), unread: true, kind: 'support', icon: 'scale', title: 'Appeal ' + id + ' received', body: "We're reviewing the " + ev.title.toLowerCase() + ' on ' + fmt.dateShort(ev.date) + ' (' + order + '). Decision by ' + fmt.date(rec.decideBy).replace(', 2026', '') + '.', date: EM.TODAY, time: EM.nowHM(), action: { label: 'View performance', href: '/performance' } });
        });
        setBusy(false); setSent(rec);
        EM.toast('Appeal submitted', { sub: id + ' · decision by ' + fmt.date(rec.decideBy).replace(', 2026', '') });
      }, 900);
    };

    const view = sent || existing;
    if (view) {
      return html`<${EM.Screen} title="Appeal" sub=${view.id} back="/performance" footer=${html`<a class="btn btn-primary btn-block" href="#/performance">Done</a>`}>
        <div class="col gap-12">
          <section class="m-card col gap-8">
            <div class="row between gap-8"><span class="col gap-2"><b class="h3">${view.title}</b><span class="tiny muted"><span class="ref">${view.order}</span> · ${fmt.date(view.eventDate)}</span></span>${h(EM.Pill, { tone: 'warn' }, 'In review')}</div>
            <div class="tiny muted">Reason: <b style="color:var(--ink)">${view.reason}</b></div>
            <p class="small">${view.text}</p>
            <div class="chips">${view.evidence.map((e, i) => h(EM.Tag, { key: i, icon: e.kind === 'auto' ? 'map-pin' : 'paperclip' }, e.label))}</div>
          </section>
          <section class="m-card col gap-12"><h2 class="h3">Status</h2>
            ${h(EM.Timeline, { items: [
              { time: fmt.dateShort(view.submitted), title: 'Submitted', sub: fmt.dow(view.submitted) + ', ' + fmt.dateShort(view.submitted) + (view.submittedHM ? ' · ' + view.submittedHM : ''), state: 'done' },
              { time: 'Now', title: 'In review', sub: 'A person on the rider quality team checks your evidence', state: 'current' },
              { time: fmt.dateShort(view.decideBy), title: 'Decision', sub: 'By ' + fmt.date(view.decideBy).replace(', 2026', ''), state: 'todo' },
            ] })}
            <span class="tiny muted">You'll get the decision in your inbox. Until then, this event still shows in your score.</span>
          </section>
          ${h(EM.Note, { tone: 'info' }, 'If the appeal is upheld, the event is removed and your quality score is recalculated the next morning.')}
        </div>
      </${EM.Screen}>`;
    }

    const addPhoto = () => EM.camera({ title: 'Evidence photo', hint: 'Receipts, damage, or the scene', kind: 'doc', onCapture: (shot) => setEvidence((l) => l.concat([{ kind: 'photo', seed: shot.seed, label: 'Photo · ' + shot.ts, doc: true }])) });
    const fromTrip = () => EM.sheet({ title: 'Pick from trip photos', sub: order, render: (close) => h(TripPhotos, { close, order, onPick: (list) => { setEvidence((l) => l.concat(list)); EM.toast(fmt.plural(list.length, 'photo') + ' attached'); } }) });
    const footer = html`<button type="button" class="btn btn-primary btn-block" disabled=${busy || (touched && !ok) || !ev} onClick=${submit}>${busy ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 20)}</span>Submitting` : 'Submit appeal'}</button>
      ${touched && !ok && html`<span class="tiny muted center-t">${Object.values(errs).filter(Boolean)[0]}</span>`}`;

    return html`<${EM.Screen} title="Appeal" back="/performance" footer=${footer}>
      <div class="col gap-16">
        ${open.length === 0 && !ev ? h(EM.Empty, { icon: 'scale', title: 'Nothing to appeal right now', sub: 'Events you can appeal show here for 14 days.' }) : html`<div class="col gap-8">
          <span class="label">What are you appealing?</span>
          <div role="radiogroup" aria-label="Event" class="col gap-8">
            ${(ev && !open.includes(ev) ? [ev] : []).concat(open).map((e) => h(RO.Option, { key: e.id, on: evId === e.id, onClick: () => pick(e.id), style: 'padding:12px 14px',
              title: html`<span class="row gap-8">${kindOf(e) === 'rating' ? 'Low rating' : 'Cancellation'}<span class="ref tiny muted" style="font-weight:600">${orderOf(e)}</span></span>`,
              sub: fmt.date(e.date) + ' · ' + e.effect + ' · counted in your score' }))}
          </div>
        </div>`}

        ${ev && html`<div class="col gap-12">
          <${EM.Field} label="Reason" required=${true} error=${touched && errs.reason}>
            <select class="select" value=${reason} aria-label="Reason" onChange=${(e) => setReason(e.target.value)}>
              <option value="">Choose a reason</option>${REASONS[kind].map((r) => html`<option key=${r} value=${r}>${r}</option>`)}
            </select>
          </${EM.Field}>
          <${EM.Field} label="What happened" required=${true} error=${touched && errs.text} hint=${text.length + ' / 500'}>
            <textarea class="textarea" rows="4" maxlength="500" placeholder=${kind === 'cancel' ? 'Called the customer 3 times over 12 minutes at pickup. No answer, so I cancelled.' : 'The merchant took 25 minutes to bring the goods down, so I was late to the drop-off.'} value=${text} onInput=${(e) => setText(e.target.value)}></textarea>
          </${EM.Field}>

          <section class="m-card col gap-10" aria-label="Evidence">
            <div class="row between"><h2 class="h3">Evidence</h2><span class="tiny muted">${evidence.length + 1} attached</span></div>
            <div class="row gap-10" style="padding:10px 12px;border-radius:12px;background:var(--paper-alt)">
              <span style="color:var(--info);display:flex">${EM.icon('map-pin', 18)}</span><span class="grow small">Location history for ${order} is attached</span>${h(EM.Tag, { tone: 'info' }, 'Auto')}
            </div>
            ${evidence.map((e, i) => html`<div class="row gap-10" key=${i}>
              ${h(EM.Photo, { seed: e.seed, kind: e.doc ? 'id' : 'load', w: 48, h: 48, radius: 8, onClick: () => EM.viewPhoto({ seed: e.seed, kind: e.doc ? 'id' : 'load', title: e.label }), label: 'View ' + e.label })}
              <span class="grow small">${e.label}</span>
              <button type="button" class="btn btn-ghost btn-xs" onClick=${() => setEvidence(evidence.filter((_, k) => k !== i))}>Remove</button></div>`)}
            <div class="row gap-8">
              <button type="button" class="btn btn-secondary btn-sm grow" onClick=${addPhoto}>${EM.icon('camera', 16)}Take photo</button>
              <button type="button" class="btn btn-secondary btn-sm grow" onClick=${fromTrip}>${EM.icon('images', 16)}From trip photos</button>
            </div>
          </section>
        </div>`}

        <div class="col gap-8">
          <div class="row between"><span class="label">Your appeals</span><span class="tiny muted">${appeals.length}</span></div>
          <div class="m-card" style="padding:0 16px">${appeals.length ? appeals.map((a) => h(AppealCard, { key: a.id, a, open: openAppeal })) : html`<div class="tiny muted" style="padding:14px 0">No appeals yet.</div>`}</div>
        </div>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/performance/appeal', Appeal, { code: 'P02', title: 'Appeal', flow: 'me' });
})();
