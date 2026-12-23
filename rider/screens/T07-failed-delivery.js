/* T07 · Failed delivery — reason, contact attempts with "call again", photo evidence, outcome; records it and moves on. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const RD = window.RD;
  const RJ = window.RJ;
  const fmt = EM.fmt;

  const REASONS = [['unavailable', 'Recipient not available'], ['closed', 'Address closed or no access'], ['refused', 'Recipient refused the goods'], ['damaged', 'Goods damaged'], ['unsafe', 'Unsafe to deliver'], ['other', 'Other']];
  const OUTCOMES = [
    ['return', 'Return to sender', 'Take the goods back to Central Kitchen, 18 Tai Seng Street. A return fee of S$42.50 is paid to you.'],
    ['neighbour', 'Leave with a neighbour or security', 'Only if Kopi Lane agrees on the phone. Note who took the goods.'],
    ['retry', 'Retry later today', 'Keep the goods safe and try again after your other stops. Kopi Lane picks the time.'],
  ];
  const COOLDOWN = 30;

  function Failed({ params }) {
    const id = params.id;
    const n = Math.max(1, Math.min(2, Number(params.n) || 1));
    const t = RJ.useTrip(id, 'proof', n);
    const job = RD.job(id);
    const stop = job.stops[n - 1];
    const first = RJ.first(stop.recipient);
    const arrM = fmt.toMins((t.stops[n] && t.stops[n].arrivedAt) || RJ.TIMES['arrive' + n] || EM.nowHM());
    const [reason, setReason] = useState('unavailable');
    const [calls, setCalls] = useState(() => [{ at: fmt.hm(arrM + 1), ring: 38 }, { at: fmt.hm(arrM + 4), ring: 41 }]);
    useEffect(() => { if (id === RJ.GOLDEN) RJ.clockTo(arrM + 5); }, []); // the two calls above happened before now
    const [calling, setCalling] = useState(null); // ms when the current call started
    const [lastEnd, setLastEnd] = useState(Date.now() - 1000 * COOLDOWN);
    const [photos, setPhotos] = useState([]);
    const [outcome, setOutcome] = useState('return');
    const [who, setWho] = useState('');
    const [note, setNote] = useState('');
    const now = EM.useNow(500);
    const wait = Math.max(0, Math.ceil(COOLDOWN - (now - lastEnd) / 1000));
    EM.useTimeout(() => { const ring = 30 + Math.floor(Math.random() * 15); setCalls((c) => c.concat([{ at: EM.nowHM(), ring }])); setCalling(null); setLastEnd(Date.now()); EM.toast('No answer from ' + first, { tone: 'warn', sub: 'Call logged as evidence · ' + ring + ' s ringing' }); }, calling ? 4500 : null);

    const needCalls = reason === 'unavailable' || reason === 'closed';
    const errs = [];
    if (needCalls && calls.length < 2) errs.push('call ' + first + ' at least twice');
    if (photos.length < 1) errs.push('a photo');
    if (outcome === 'neighbour' && who.trim().length < 3) errs.push('who took the goods');
    if (reason === 'other' && note.trim().length < 6) errs.push('a short note');
    const ok = errs.length === 0;
    const outc = OUTCOMES.find((o) => o[0] === outcome);

    const report = async () => {
      if (!ok) return;
      const yes = await EM.confirm({ title: 'Report failed delivery?', message: 'Kopi Lane and ' + stop.recipient + ' are told right away. ' + outc[2], confirmLabel: 'Report', danger: true });
      if (!yes) return;
      EM.go(RJ.failStop(n, { reason, reasonLabel: REASONS.find((r) => r[0] === reason)[1], calls, photos, outcome, outcomeLabel: outc[1] + (outcome === 'neighbour' ? ' · ' + who.trim() : ''), neighbour: who.trim(), note: note.trim() }));
    };

    const footer = html`<button type="button" class="btn btn-danger btn-block" disabled=${!ok} onClick=${report}>${EM.icon('triangle-alert', 20)}Report failed delivery</button>
      ${!ok ? html`<span class="tiny muted center-t">Still needed: ${errs.join(', ')}</span>` : null}
      <a class="btn btn-link btn-sm" style="align-self:center;min-height:24px;color:var(--ink);text-decoration:underline" href=${'#/trip/' + id + '/stop/' + n + '/proof'}>Back to delivery</a>`;

    return html`<${EM.Screen} title="Can't deliver" back=${'/trip/' + id + '/stop/' + n + '/proof'} right=${html`<${RJ.Sos} />`} footer=${footer}>
      <div class="col gap-12">
        <div class="row gap-10"><span class="row center none" style="width:24px;height:24px;border-radius:999px;background:#EB2127;color:#fff;font-size:12px;font-weight:700">${n}</span><b class="h3" style="font-size:16px">${stop.name} · ${stop.recipient}</b></div>

        <div class="col gap-8"><span class="label">Why can't you deliver?</span>
          <div class="m-card" style="padding:0;overflow:hidden" role="radiogroup" aria-label="Reason">
            ${REASONS.map(([k, l], i) => html`<label key=${k} class="row gap-12" style=${'padding:0 16px;height:48px;cursor:pointer;' + (i ? 'border-top:1px solid var(--line-soft);' : '') + (reason === k ? 'background:var(--red-tint);color:var(--red-deep);font-weight:600' : '')}>
              <input type="radio" name="t07r" checked=${reason === k} onChange=${() => setReason(k)} style="width:20px;height:20px" /><span class="body" style="font-weight:inherit">${l}</span></label>`)}
          </div>
        </div>

        <div class="m-card col gap-10">
          <div class="row between"><b class="h3">Call attempts</b><span class=${'pill ' + (calls.length >= 2 ? 'neutral' : 'warn')}>${fmt.plural(calls.length, 'call')}</span></div>
          ${calls.map((c, i) => html`<div key=${i} class="row gap-10 small">${EM.icon('phone-missed', 16, { color: '#C4181E' })}<span><b>${c.at}</b> · No answer · ${c.ring} s ringing</span></div>`)}
          ${calling ? html`<div class="row gap-10 small t-info">${EM.icon('phone-outgoing', 16)}<span class="strong">Calling ${first} through EasyMove…</span>${EM.icon('loader-circle', 16, { class: 'spin' })}</div>` : null}
          <div class="row between gap-8" style="padding-top:8px;border-top:1px solid var(--line-soft)">
            <span class="tiny muted grow">Calls through EasyMove are attached as evidence.</span>
            <button type="button" class="btn btn-secondary btn-sm" disabled=${!!calling || wait > 0} onClick=${() => setCalling(Date.now())}>${EM.icon('phone', 16)}${calling ? 'Calling…' : wait > 0 ? 'Call again in ' + fmt.mmss(wait) : 'Call again'}</button>
          </div>
        </div>

        <div class="col gap-8"><span class="label">Photo evidence<span style="color:var(--red-deep)">*</span></span>
          <div class="row gap-10">
            ${photos.map((p, i) => html`<div key=${i} style="position:relative">${h(EM.Photo, { seed: p.seed, w: 104, h: 76, stamp: p.ts + ' · GPS', onClick: () => EM.viewPhoto({ seed: p.seed, title: 'Evidence photo ' + (i + 1), stamp: p.ts }) })}
              <button type="button" class="row center" aria-label="Remove photo" onClick=${() => setPhotos(photos.filter((_, k) => k !== i))} style="position:absolute;top:-6px;right:-6px;width:24px;height:24px;border-radius:999px;border:0;background:#212121;color:#fff;cursor:pointer">${EM.icon('x', 14)}</button></div>`)}
            ${photos.length < 3 && html`<button type="button" class="photo-add" style="width:104px;height:76px;gap:4px" onClick=${() => EM.camera({ title: photos.length ? 'More evidence' : 'Shopfront photo', kind: 'photo', hint: 'Show the closed shop, the door or the goods', onCapture: (sh) => setPhotos(photos.concat([sh])) })}>${EM.icon('image-plus', 20)}${photos.length ? 'Add photo' : 'Shopfront photo'}</button>`}
          </div>
        </div>

        <div class="col gap-8"><span class="label">What happens to the goods?</span>
          ${OUTCOMES.map(([k, l, d]) => html`<label key=${k} class=${'option-card ' + (outcome === k ? 'on' : '')} style="align-items:flex-start;padding:12px 14px">
            <input type="radio" name="t07o" checked=${outcome === k} onChange=${() => setOutcome(k)} style="margin-top:2px" />
            <span class="col gap-2"><b class="small" style="font-size:14px;color:var(--ink)">${l}</b><span class="tiny muted">${d}</span></span></label>`)}
          ${outcome === 'neighbour' && html`<${EM.Field} label="Who took the goods?" required error=${who && who.trim().length < 3 ? 'Enter a name and unit or role' : null}><input class="input" placeholder="e.g. Security desk, Mr Tan" value=${who} onInput=${(e) => setWho(e.target.value)} /></${EM.Field}>`}
        </div>

        <${EM.Field} label="Note for Kopi Lane" optional=${reason !== 'other'} required=${reason === 'other'}>
          <textarea class="textarea" style="min-height:64px" placeholder="e.g. Shutter down, no answer at the back door" value=${note} onInput=${(e) => setNote(e.target.value)}></textarea>
        </${EM.Field}>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/trip/:id/stop/:n/failed', Failed, { code: 'T07', title: 'Failed delivery', flow: 'trip', demo: '/trip/EM-482913/stop/1/failed' });
})();
