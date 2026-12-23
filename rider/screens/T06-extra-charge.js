/* T06 · Request extra charge — type with amount rules, evidence, note; sent to Kopi Lane, auto-approved after ~3 s. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const RD = window.RD;
  const RJ = window.RJ;
  const fmt = EM.fmt;

  const TYPES = [
    { id: 'waiting', label: 'Waiting time', icon: 'timer' },
    { id: 'stop', label: 'Extra stop', icon: 'map-pin-plus', fixed: 10, rule: 'S$10.00 per extra stop the customer adds' },
    { id: 'erp', label: 'Tolls / ERP', icon: 'receipt', max: 20, photo: true, rule: 'What you paid, up to S$20.00. Photo of the ERP or toll record needed.' },
    { id: 'parking', label: 'Parking', icon: 'circle-parking', max: 30, photo: true, rule: 'What you paid, up to S$30.00. Photo of the parking receipt needed.' },
    { id: 'helper', label: 'Extra helper', icon: 'user-plus', fixed: 30, rule: 'S$30.00 when the customer asks for a second helper' },
    { id: 'stairs', label: 'Stairs', icon: 'building', per: 5, rule: 'S$5.00 per floor carried by stairs (no lift)' },
    { id: 'other', label: 'Other', icon: 'circle-help', max: 50, photo: true, noteReq: true, rule: 'Up to S$50.00. Explain what happened and add a photo.' },
  ];

  function ExtraForm({ id, t, initType, params }) {
    const Bg = RJ.comp('/trip/:id/arrived');
    const back = () => EM.back(RD.tripHref(t));
    const wrap = (body, footer) => h(RJ.SheetScreen, { bg: h(Bg, { params }), title: 'Request extra charge', sub: 'Kopi Lane approves it in their app.', onClose: back, footer, maxH: '86%' }, body);
    const job = RD.job(id);
    EM.useNow(1000);
    const secs = RJ.waitSecs(t);
    const wx = (t.extras || []).find((x) => x.type === 'waiting');
    const [type, setType] = useState(initType && TYPES.some((x) => x.id === initType) && !(initType === 'waiting' && wx) ? initType : wx ? 'erp' : 'waiting');
    const [amt, setAmt] = useState('');
    const [floors, setFloors] = useState(2);
    const [addr, setAddr] = useState('');
    const [note, setNote] = useState('');
    const [photo, setPhoto] = useState(null);
    const [touched, setTouched] = useState(false);
    const [sentId, setSentId] = useState(null);
    const T = TYPES.find((x) => x.id === type);
    const sent = sentId && (t.extras || []).find((x) => x.id === sentId);

    let amount = 0; let err = null;
    if (type === 'waiting') { amount = RJ.waitFee(secs); if (!amount) err = 'Nothing to charge yet. Free waiting ends at ' + fmt.hm(fmt.toMins(t.arrivedAt || RJ.TIMES.arrived) + 10) + '.'; }
    else if (T.fixed) amount = T.fixed;
    else if (T.per) amount = T.per * floors;
    else { const v = Number(amt); amount = isFinite(v) ? EM.round2(v) : 0; if (!(v > 0)) err = 'Enter the amount you paid'; else if (v > T.max) err = 'The most you can claim is ' + fmt.money(T.max); }
    if (!err && type === 'stop' && addr.trim().length < 6) err = 'Add the address of the extra stop';
    if (!err && T.photo && !photo) err = 'Add a photo as evidence';
    if (!err && T.noteReq && note.trim().length < 6) err = 'Tell Kopi Lane what the charge is for';

    const send = () => {
      setTouched(true); if (err) return;
      const label = type === 'stairs' ? 'Stairs · ' + floors + ' floors' : type === 'stop' ? 'Extra stop · ' + addr.trim() : T.label;
      const ex = RJ.requestExtra({ type, label, amount, note: note.trim(), photo, mins: type === 'waiting' ? Math.floor(secs / 60) : null, free: type === 'waiting' ? 10 : null });
      setSentId(ex.id);
    };

    if (sent) {
      const ok = sent.status === 'approved';
      const fare = RJ.fare(job, t.extras);
      return wrap(html`<div class="col gap-12">
        <div class="m-card col gap-8" style="background:var(--paper-alt);border:0">
          <div class="row between"><span class="small muted">${sent.label}</span><b class="price" style="font-size:20px">${fmt.money(sent.amount, { sign: true })}</b></div>
          ${sent.note && html`<span class="small">“${sent.note}”</span>`}
        </div>
        ${ok ? html`<div class="note ok">${EM.icon('circle-check', 20)}<div class="col gap-2"><b style="font-size:14px">Approved by ${sent.by} · ${sent.approvedAt}</b><span>Sent ${sent.sentAt} · ${fmt.money(sent.amount, { sign: true })} added to this job</span></div></div>
            <div class="row between" style="padding:4px 2px"><span class="small muted">Fare now</span><b class="sora" style="font-size:18px">${fmt.money(fare)}</b></div>
            <div class="row between" style="padding:0 2px"><span class="small muted">You earn ≈</span><b class="price" style="font-size:18px">${fmt.money(RD.earn(fare).payout)}</b></div>`
        : html`<div class="note info">${EM.icon('loader-circle', 20, { class: 'spin' })}<div class="col gap-2"><b style="font-size:14px">Waiting for Kopi Lane to approve</b><span>Sent ${sent.sentAt} · Siti Rahman gets a notification in the EasyMove for Business app</span></div></div>`}
      </div>`, ok ? html`<button type="button" class="btn btn-primary btn-block" onClick=${back}>Back to pickup</button>`
        : html`<button type="button" class="btn btn-secondary btn-block" onClick=${back}>Back to pickup · approval continues</button>`);
    }

    return wrap(html`<div class="col gap-14" style="gap:14px">
      ${(t.extras || []).length > 0 && html`<div class="col gap-6"><span class="label">On this job</span>${t.extras.map((x) => html`<div key=${x.id} class="row between small" style="padding:8px 12px;border-radius:10px;background:var(--paper-alt)"><span>${x.label}</span><span class="row gap-8"><b>${fmt.money(x.amount, { sign: true })}</b>${h(EM.Status, { s: x.status === 'approved' ? 'Approved' : 'Pending' })}</span></div>`)}</div>`}
      <div class="col gap-8"><span class="label">Type</span>
        <div class="chips">${TYPES.map((x) => h(EM.Chip, { key: x.id, on: type === x.id, disabled: x.id === 'waiting' && !!wx, onClick: () => { setType(x.id); setTouched(false); } }, x.id === 'waiting' && wx ? 'Waiting time · sent' : x.label))}</div>
      </div>
      ${type === 'waiting' ? html`
        <${EM.Summary} rows=${[['Waiting at pickup', Math.floor(secs / 60) + ' min'], ['Free waiting', '−10 min']]} total=${['Extra charge', fmt.money(amount, { sign: true })]} note=${amount ? fmt.money(RJ.WAIT_RATE) + ' per full minute after the first 10 minutes' : err + ' Then ' + fmt.money(RJ.WAIT_RATE) + ' per minute.'} />
        <div class="m-card row-t gap-12" style="padding:12px 14px">
          <span class="row center none" style="width:40px;height:40px;border-radius:10px;background:var(--paper-alt)">${EM.icon('map-pin', 20)}</span>
          <div class="col gap-4"><b class="small" style="font-size:14px">Arrived ${t.arrivedAt || RJ.TIMES.arrived} inside the pickup area</b><span class="tiny muted">Location and timer recorded automatically</span><span class="pill neutral" style="align-self:flex-start">Auto-evidence</span></div>
        </div>`
      : html`
        <span class="tiny muted">${T.rule}</span>
        ${type === 'stop' && html`<${EM.Field} label="Extra stop address" required error=${touched && addr.trim().length < 6 ? 'Add the address of the extra stop' : null}><input class="input" placeholder="e.g. 1 Raffles Quay, #01-02" value=${addr} onInput=${(e) => setAddr(e.target.value)} /></${EM.Field}>`}
        ${(T.max) && html`<${EM.Field} label="Amount paid" required error=${touched && !(Number(amt) > 0 && Number(amt) <= T.max) ? (Number(amt) > T.max ? 'The most you can claim is ' + fmt.money(T.max) : 'Enter the amount you paid') : null}><div class="prefix-wrap"><span>S$</span><input inputmode="decimal" placeholder="0.00" value=${amt} onInput=${(e) => setAmt(e.target.value.replace(/[^0-9.]/g, ''))} /></div></${EM.Field}>`}
        ${type === 'stairs' && html`<div class="row between"><span class="label">Floors by stairs</span><div class="row gap-8"><button type="button" class="btn btn-secondary btn-icon btn-sm" aria-label="One floor fewer" disabled=${floors <= 1} onClick=${() => setFloors(floors - 1)}>${EM.icon('minus', 16)}</button><b class="sora" style="min-width:28px;text-align:center;font-size:18px">${floors}</b><button type="button" class="btn btn-secondary btn-icon btn-sm" aria-label="One floor more" disabled=${floors >= 10} onClick=${() => setFloors(floors + 1)}>${EM.icon('plus', 16)}</button></div></div>`}
        <div class="row between" style="padding:10px 14px;border-radius:12px;background:var(--paper-alt)"><span class="h3">Extra charge</span><b class="price" style="font-size:20px">${fmt.money(amount, { sign: true })}</b></div>
        <div class="col gap-6"><span class="label">Evidence photo${T.photo ? html`<span class="req" style="color:var(--red-deep)">*</span>` : html` <span class="muted" style="font-weight:500">(optional)</span>`}</span>
          <div class="row gap-10">
            ${photo ? h(EM.Photo, { seed: photo.seed, w: 96, h: 80, stamp: photo.ts + ' · GPS', onClick: () => EM.viewPhoto({ seed: photo.seed, title: 'Evidence photo', stamp: photo.ts }) }) : null}
            <button type="button" class="photo-add" style="width:96px;height:80px" onClick=${() => EM.camera({ title: 'Evidence photo', kind: type === 'erp' || type === 'parking' ? 'paper' : 'photo', hint: type === 'parking' ? 'Fit the whole receipt in the frame' : 'Show what the charge is for', onCapture: setPhoto })}>${EM.icon(photo ? 'rotate-ccw' : 'camera', 20)}${photo ? 'Retake' : 'Add photo'}</button>
          </div>
          ${touched && T.photo && !photo && html`<span class="err">${EM.icon('circle-alert', 14)}Add a photo as evidence</span>`}
        </div>`}
      <${EM.Field} label="Note to Kopi Lane" optional=${!T.noteReq} required=${T.noteReq} error=${touched && T.noteReq && note.trim().length < 6 ? 'Tell Kopi Lane what the charge is for' : null}>
        <textarea class="textarea" style="min-height:64px" placeholder=${type === 'waiting' ? 'e.g. Goods were not ready at bay B until 09:43' : 'Add details for the customer'} value=${note} onInput=${(e) => setNote(e.target.value)}></textarea>
      </${EM.Field}>
      ${touched && err && html`<span class="err">${EM.icon('circle-alert', 14)}${err}</span>`}
    </div>`, html`<button type="button" class="btn btn-primary btn-block" disabled=${type === 'waiting' && !amount} onClick=${send}>${EM.icon('send', 18)}Send ${amount > 0 ? fmt.money(amount, { sign: true }) + ' ' : ''}to Kopi Lane</button>`);
  }

  function ExtraCharge({ params, query }) {
    const t = RJ.useTrip(params.id, 'arrived');
    return h(ExtraForm, { id: params.id, t, initType: query.type, params });
  }

  EM.screen('/trip/:id/extra', ExtraCharge, { code: 'T06', title: 'Request extra charge', flow: 'trip', demo: '/trip/EM-482913/extra' });
})();
