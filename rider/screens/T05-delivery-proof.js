/* T05 · Proof of delivery — photo + recipient signature (stop 1) or 4-digit OTP handover (stop 2, code 4827). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const RD = window.RD;
  const RJ = window.RJ;
  const fmt = EM.fmt;

  function DeliveryProof({ params }) {
    const id = params.id;
    const n = Math.max(1, Math.min(2, Number(params.n) || 1));
    const t = RJ.useTrip(id, 'proof', n);
    const job = RD.job(id);
    const stop = job.stops[n - 1];
    const st = t.stops[n] || {};
    const isOtp = stop.pod === 'otp';
    const [photo, setPhoto] = useState(st.status === 'delivered' && st.photo ? st.photo : null);
    const [name, setName] = useState(stop.recipient);
    const [signed, setSigned] = useState(false);
    const [otp, setOtp] = useState('');
    const [otpErr, setOtpErr] = useState(null);
    const [verified, setVerified] = useState(false);
    const [touched, setTouched] = useState(false);
    const prev = n > 1 ? t.stops[n - 1] : null;
    const first = RJ.first(stop.recipient);

    const take = () => EM.camera({ title: 'Drop-off photo', kind: 'photo', hint: 'Show the goods at ' + stop.name, onCapture: setPhoto });
    const check = (v) => {
      if (v === stop.otp) { setVerified(true); setOtpErr(null); EM.toast('Code verified', { sub: 'Handover to ' + stop.recipient + ' confirmed' }); }
      else { setVerified(false); setOtpErr("That code doesn't match. Ask " + first + ' to check the SMS from EasyMove.'); }
    };
    const proofOk = isOtp ? verified : signed;
    const ok = !!photo && proofOk && name.trim().length >= 2;
    const complete = () => {
      setTouched(true);
      if (!ok) return;
      EM.go(RJ.deliver(n, { pod: stop.pod, name: name.trim(), photo, otp: isOtp ? stop.otp : null, signed: !isOtp }));
    };
    const missing = [!photo && 'drop-off photo', !proofOk && (isOtp ? 'handover code' : 'signature'), name.trim().length < 2 && 'recipient name'].filter(Boolean);

    const footer = html`<button type="button" class="btn btn-primary btn-block" disabled=${!ok} onClick=${complete}>${EM.icon('check', 20)}Complete stop</button>
      <a class="btn btn-link btn-sm" style="align-self:center;min-height:24px;color:var(--red-deep)" href=${'#/trip/' + id + '/stop/' + n + '/failed'}>Can't deliver?</a>`;

    return html`<${EM.Screen} title="Proof of delivery" back=${'/trip/' + id + '/stop/' + n} right=${html`<${RJ.Sos} />`} footer=${footer}>
      <div class="col gap-12">
        ${prev && html`<div class=${'note ' + (prev.status === 'failed' ? 'warn' : 'ok')}>${EM.icon(prev.status === 'failed' ? 'triangle-alert' : 'circle-check', 18)}<span><b>Stop 1 ${prev.status === 'failed' ? 'reported failed' : 'delivered'} ${prev.at}</b> · ${prev.status === 'failed' ? prev.outcomeLabel || 'Kopi Lane told' : prev.pod === 'otp' ? 'code verified' : 'signed by ' + (prev.name || job.stops[0].recipient)}</span></div>`}
        <div class="row-t gap-10">
          <span class="row center none" style="width:24px;height:24px;border-radius:999px;background:#EB2127;color:#fff;font-size:12px;font-weight:700;margin-top:1px">${n}</span>
          <div class="col gap-2"><b class="h3" style="font-size:16px">Stop ${n} of ${job.stops.length} · ${stop.name}</b><span class="tiny muted">${stop.address.split(', Singapore')[0]}</span></div>
        </div>

        <div class="m-card col gap-10">
          <div class="row between"><b class="h3">Drop-off photo</b>${photo ? html`<span class="pill ok">Captured</span>` : html`<span class="pill neutral">Needed</span>`}</div>
          ${photo ? html`<div style="position:relative">
              ${h(EM.Photo, { seed: photo.seed, w: '100%', h: 150, stamp: 'Photo · ' + photo.ts + ' · location tagged', onClick: () => EM.sheet({ title: 'Drop-off photo', sub: fmt.date(EM.TODAY) + ' · ' + photo.ts + ' · ' + stop.name, body: html`${h(EM.Photo, { seed: photo.seed, w: '100%', h: 300 })}`, actions: [{ label: 'Remove', kind: 'danger', icon: 'trash-2', onClick: (cl) => { cl(); setPhoto(null); } }, { label: 'Retake', kind: 'dark', icon: 'rotate-ccw', onClick: (cl) => { cl(); take(); } }] }), label: 'Drop-off photo' })}
              <span class="row center" style="position:absolute;top:8px;right:8px;width:28px;height:28px;border-radius:999px;background:#fff;color:#1E7F4F;box-shadow:var(--sh-marker);pointer-events:none">${EM.icon('check', 16, { stroke: 2.8 })}</span>
            </div>`
          : html`<button type="button" class="photo-add" style="width:100%;height:130px;gap:8px" onClick=${take}>${EM.icon('camera', 26)}<span>Take a photo of the goods at the drop-off</span><span class="tiny muted" style="font-weight:500">Time and location are added automatically</span></button>`}
        </div>

        ${isOtp ? html`<div class="m-card col gap-12">
            <span class="small strong muted">Handover code from ${stop.recipient}</span>
            <div style="align-self:flex-start">${h(RJ.Otp, { length: 4, value: otp, error: !!otpErr, onChange: (v) => { setOtp(v); setOtpErr(null); if (v.length < 4) setVerified(false); }, onComplete: check })}</div>
            ${verified ? html`<span class="pill ok" style="align-self:flex-start">${EM.icon('check', 13, { stroke: 3 })}Code verified</span>`
            : otpErr ? html`<span class="err">${EM.icon('circle-alert', 14)}${otpErr}</span>`
            : html`<span class="tiny muted">${first} got this code by SMS when the job started.</span>`}
            <div class="row gap-12"><button type="button" class="btn btn-link btn-sm" style="padding:0" onClick=${() => EM.toast('Code sent again', { tone: 'info', sub: 'SMS to ' + RJ.maskPhone(stop.phone) })}>Resend code to ${first}</button>
              ${otp.length > 0 && !verified && html`<button type="button" class="btn btn-link btn-sm" style="padding:0;color:var(--ink-soft)" onClick=${() => { setOtp(''); setOtpErr(null); }}>Clear</button>`}</div>
          </div>`
        : html`<div class="m-card col gap-10">
            <div class="row between"><b class="h3">Signature from ${first}</b>${signed ? html`<span class="pill ok">Signed</span>` : html`<span class="pill neutral">Needed</span>`}</div>
            ${h(EM.SignaturePad, { height: 150, onChange: setSigned, placeholder: 'Ask ' + first + ' to sign here' })}
            <span class="tiny muted">By signing, ${first} confirms ${job.items.toLowerCase()} arrived in good condition.</span>
          </div>`}

        <${EM.Field} label="Recipient name" required error=${touched && name.trim().length < 2 ? 'Enter who received the goods' : null}>
          <input class="input lg" value=${name} onInput=${(e) => setName(e.target.value)} />
        </${EM.Field}>
        ${!ok && html`<span class="tiny muted">Still needed: ${missing.join(', ')}</span>`}
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/trip/:id/stop/:n/proof', DeliveryProof, { code: 'T05', title: 'Proof of delivery', flow: 'trip', demo: '/trip/EM-482913/stop/2/proof' });
})();
