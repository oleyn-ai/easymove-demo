/* O02 · Phone and OTP — +65 mobile validation, SMS code (any 6 digits), 60 s resend countdown. Step 1 of 7. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const RO = window.RO;
  const DEMO_CODE = '738204';

  function PhoneOtp() {
    const s = EM.useStore();
    const sg = s.signup;
    const [num, setNum] = useState(sg.phone ? RO.digits(sg.phone) : '');
    const [touched, setTouched] = useState(false);
    const [stage, setStage] = useState(sg.phoneVerified ? 'verified' : 'enter'); // enter | sending | code | verifying | verified
    const [code, setCode] = useState('');
    const [rk, setRk] = useState(0);
    const [sends, setSends] = useState(0);
    const left = EM.useCountdown(60, { running: stage === 'code', key: rk });
    const err = RO.mobileErr(num);
    const pretty = RO.groupPhone(num);
    const locked = stage !== 'enter';

    const send = () => {
      setTouched(true);
      if (err) return;
      setStage('sending');
      setTimeout(() => {
        setStage('code'); setCode(''); setRk((k) => k + 1); setSends((n) => n + 1);
        EM.push({ title: 'EasyMove', body: 'Your EasyMove code is ' + DEMO_CODE + '. It expires in 5 minutes. Never share this code.', time: 'now', ms: 5000, onClick: () => setCode(DEMO_CODE) });
      }, 900);
    };
    const resend = () => { setCode(''); setRk((k) => k + 1); setSends((n) => n + 1); EM.toast('New code sent', { sub: 'To +65 ' + pretty }); EM.push({ title: 'EasyMove', body: 'Your EasyMove code is ' + DEMO_CODE + '. It expires in 5 minutes.', time: 'now', ms: 5000, onClick: () => setCode(DEMO_CODE) }); };
    const change = () => { setStage('enter'); setCode(''); if (sg.phoneVerified) EM.set((st) => { st.signup.phoneVerified = false; }); };
    const verify = () => {
      if (code.length < 6) return;
      setStage('verifying');
      setTimeout(() => {
        EM.set((st) => { st.signup.phone = RO.fmtPhone(num); st.signup.phoneVerified = true; });
        EM.toast('Number verified', { sub: '+65 ' + pretty });
        EM.go('/signup/vehicle');
      }, 800);
    };

    const footer = stage === 'verified'
      ? html`<a class="btn btn-primary btn-block" href="#/signup/vehicle">Continue</a>`
      : stage === 'code' || stage === 'verifying'
        ? html`<button type="button" class="btn btn-primary btn-block" disabled=${code.length < 6 || stage === 'verifying'} onClick=${verify}>${stage === 'verifying' ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 20)}</span>Checking code` : 'Verify and continue'}</button>`
        : html`<button type="button" class="btn btn-primary btn-block" disabled=${(touched && !!err) || stage === 'sending' || num.length < 8} onClick=${send}>${stage === 'sending' ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 20)}</span>Sending code` : 'Send code'}</button>`;

    return html`<${EM.Screen} header=${h(RO.Head, { title: 'Sign up', step: 1, back: '/welcome' })} footer=${footer}>
      <div class="col gap-16">
        <div class="col gap-4">
          <h2 class="title">What's your mobile number?</h2>
          <p class="body muted">We'll text you a code to confirm it's you.</p>
        </div>
        <${EM.Field} label="Mobile number" error=${touched && err && !locked ? err : null} hint=${!locked ? 'Singapore mobile, 8 digits' : null}>
          <div class=${'prefix-wrap lg' + (touched && err && !locked ? ' invalid' : '')} style=${touched && err && !locked ? 'border-color:var(--red-deep)' : locked ? 'background:var(--paper-alt)' : ''}>
            <span>+65</span>
            <input type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="8123 4567" aria-label="Mobile number" value=${pretty} disabled=${locked}
              onInput=${(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 8); setNum(d); e.target.value = RO.groupPhone(d); }}
              onBlur=${() => setTouched(true)} onKeyDown=${(e) => { if (e.key === 'Enter') send(); }} />
            ${stage === 'verified' && html`<span style="background:none;border:0;padding-right:12px">${h(EM.Pill, { tone: 'ok' }, 'Verified')}</span>`}
          </div>
        </${EM.Field}>

        ${stage === 'verified' && html`<div class="m-card col gap-12">
          <div class="row gap-12"><span class="list-row" style="padding:0;min-height:0;border:0;width:auto"><span class="ico ok">${EM.icon('circle-check', 20)}</span></span>
            <span class="grow col gap-2"><b class="h3">Number verified</b><span class="tiny muted">${sg.phone} is linked to your application.</span></span></div>
          <button type="button" class="btn btn-secondary btn-sm" style="align-self:flex-start" onClick=${change}>Use a different number</button>
        </div>`}

        ${(stage === 'code' || stage === 'verifying') && html`<div class="m-card col gap-16 anim-in">
          <div class="row-t gap-12">
            <span style="width:36px;height:36px;border-radius:10px;background:var(--paper-alt);display:flex;align-items:center;justify-content:center;flex:none">${EM.icon('message-square-text', 18)}</span>
            <span class="grow col gap-2"><span class="small muted">We sent a 6-digit code to</span><b class="h3">+65 ${pretty}</b></span>
            <button type="button" class="btn btn-link btn-sm" onClick=${change}>Change</button>
          </div>
          <div class="col gap-8">
            <span class="label">Enter the 6-digit code</span>
            <${RO.Otp} length=${6} value=${code} onChange=${setCode} autoFocus=${true} />
          </div>
          <div class="row between">
            ${left > 0 ? html`<span class="small muted">Resend code in <b class="tnum" style="color:var(--ink)">${EM.fmt.mmss(left)}</b></span>` : html`<button type="button" class="btn btn-link btn-sm" style="padding:0" onClick=${resend}>${EM.icon('refresh-cw', 15)}Resend code</button>`}
            ${sends > 1 && html`<span class="tiny muted">Sent ${sends} times</span>`}
          </div>
          <div class="note neutral" style="align-items:center">
            ${EM.icon('info', 18)}
            <span class="grow">Demo: any 6 digits work. Your code is <b class="tnum" style="color:var(--ink)">738 204</b>.</span>
            <button type="button" class="btn btn-secondary btn-xs" onClick=${() => setCode(DEMO_CODE)}>Fill code</button>
          </div>
        </div>`}

        <p class="row gap-8 small muted">${EM.icon('lock', 16)}<span>We never ask for your NRIC to log in.</span></p>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/signup/phone', PhoneOtp, { code: 'O02', title: 'Phone and OTP', flow: 'join' });
})();
