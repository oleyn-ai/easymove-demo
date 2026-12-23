/* A03 · Verify OTP — 6-digit code, resend countdown, demo code hint. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, useState } = EM;

  function VerifyOtp() {
    const s = EM.useStore();
    const MB = window.MB;
    const auth = (s.mb && s.mb.auth) || {};
    const mode = auth.mode || 'login';
    const phone = auth.phone || s.user.phone;
    const [code, setCode] = useState('');
    const [err, setErr] = useState(null);
    const [busy, setBusy] = useState(false);
    const [round, setRound] = useState(0);
    const [tries, setTries] = useState(0);
    const left = EM.useCountdown(30, { key: round });
    const verify = () => {
      if (code.length !== 6 || busy) return;
      setBusy(true);
      setTimeout(() => {
        setBusy(false);
        if (code === '000000') { setErr('That code is not right. Check the SMS and try again.'); setCode(''); setTries(tries + 1); return; }
        if (mode === 'signup') { EM.go('/app/business'); EM.toast('Number verified', { sub: phone }); return; }
        EM.set((st) => { st.user.signedIn = true; if (st.mb) st.mb.auth = null; });
        EM.go('/app/home');
        EM.toast('Welcome back, ' + s.user.first, { sub: 'Signed in to ' + s.company.short });
      }, 700);
    };
    const resend = () => { setRound(round + 1); setTries(tries + 1); setCode(''); setErr(null); EM.toast('New code sent', { tone: 'info', sub: 'By SMS to ' + phone }); };
    const footer = html`<button type="button" class="btn btn-primary btn-block" disabled=${code.length !== 6 || busy} onClick=${verify}>${busy ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 20)}</span>Checking…` : 'Verify'}</button>`;
    return html`<${EM.Screen} white=${true} header=${html`<${MB.AuthTop} step=${2} of=${mode === 'signup' ? 3 : 2} back="/app/login" />`} footer=${footer} bodyStyle="padding-top:16px">
      <div class="col gap-24" style="gap:28px">
        <div class="col gap-8">
          <span class="label muted">Step 2 of ${mode === 'signup' ? 3 : 2}</span>
          <h1 class="display">Enter the 6-digit code</h1>
          <p class="body muted">Sent by SMS to <b class="t-ink strong">${phone}</b>. <a href="#/app/login" class="strong" style="color:var(--red-deep)">Change number</a></p>
        </div>
        <div class="col gap-12">
          <span class="label">One-time code</span>
          <${EM.Otp} key=${'otp' + tries} length=${6} value=${code} autoFocus=${true} error=${!!err} onChange=${(v) => { setCode(v); setErr(null); }} />
          ${err && html`<span class="err" style="justify-content:center">${EM.icon('circle-alert', 14)}${err}</span>`}
          <span class="row gap-6 tiny muted" style="justify-content:center">${EM.icon('info', 14)}Demo code: <b class="t-ink sora" style="letter-spacing:.08em">482913</b> (any 6 digits work)</span>
        </div>
        <div class="row between gap-12" style="padding:14px 16px;background:var(--paper-alt);border-radius:12px">
          <span class="row gap-10 muted" style="font-size:14px;line-height:20px">${EM.icon('message-square-text', 20)}
            ${left > 0 ? html`<span>Didn't get it? You can resend in <b class="sora t-ink tnum">${EM.fmt.mmss(left)}</b></span>` : html`<span>Didn't get it? Send a new code.</span>`}</span>
          <button type="button" class="btn btn-link" disabled=${left > 0} style=${left > 0 ? 'color:var(--ink-faint);background:none!important' : ''} onClick=${resend}>Resend</button>
        </div>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/otp', VerifyOtp, { code: 'A03', title: 'Verify OTP', flow: 'start', surface: 'app' });
})();
