/* A02 · Phone login — +65 mobile number with validation, Google / Apple sign-in. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, useState } = EM;

  const Google = () => html`<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;
  const Apple = () => html`<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#212121" d="M16.4 1.4c0 1.1-.5 2.3-1.2 3.1-.7.9-2 1.6-3 1.5-.1-1.1.4-2.3 1.1-3 .8-.9 2.1-1.6 3.1-1.6zm4.5 15.7c-.5 1.2-.8 1.7-1.5 2.8-1 1.5-2.4 3.4-4.1 3.4-1.5 0-1.9-1-4-1s-2.5 1-4 1C5.6 23.3 4.3 21.6 3.3 20 .6 15.8.3 10.9 2 8.3 3.2 6.4 5.1 5.4 6.9 5.4s3 1 4.5 1 2.4-1 4.6-1c1.6 0 3.3.9 4.5 2.4-4 2.2-3.3 7.9.4 9.3z"/></svg>`;

  function PhoneLogin({ query }) {
    const s = EM.useStore();
    const MB = window.MB;
    const auth = (s.mb && s.mb.auth) || {};
    const mode = query.mode || auth.mode || 'login';
    const [v, setV] = useState(MB.typeDigits(auth.phone != null ? auth.phone : mode === 'login' ? s.user.phone : ''));
    const [blur, setBlur] = useState(false);
    const [busy, setBusy] = useState('');
    const d = v.replace(/\D/g, '');
    const ok = MB.mobileOk(d);
    const err = !d ? (blur ? 'Enter your mobile number' : null) : d.length === 8 && !ok ? 'Singapore mobile numbers start with 8 or 9.' : d.length < 8 && blur ? 'Enter all 8 digits' : null;
    const next = () => {
      if (!ok) return;
      EM.set((st) => { st.mb = st.mb || {}; st.mb.auth = { mode, phone: MB.phoneFmt(d), sentAt: Date.now() }; });
      EM.go('/app/otp');
    };
    const social = (who) => {
      setBusy(who);
      setTimeout(() => {
        setBusy('');
        EM.set((st) => { st.user.signedIn = true; });
        if (mode === 'signup') { EM.go('/app/business'); EM.toast('Connected to ' + who, { sub: 'Add your business details to finish' }); }
        else { EM.go('/app/home'); EM.toast('Signed in with ' + who, { sub: s.user.email }); }
      }, 900);
    };
    const footer = html`
      <p class="tiny muted center-t">By continuing you agree to the <button type="button" class="link-btn" style="color:var(--red-deep)" onClick=${() => MB.legal('terms')}>Terms of Service</button> and <button type="button" class="link-btn" style="color:var(--red-deep)" onClick=${() => MB.legal('privacy')}>Privacy Policy</button>. We never ask for your NRIC.</p>
      <button type="button" class="btn btn-primary btn-block" disabled=${!ok} onClick=${next}>Continue</button>`;
    return html`<${EM.Screen} white=${true} header=${html`<${MB.AuthTop} step=${1} of=${mode === 'signup' ? 3 : 2} back="/app/welcome" />`} footer=${footer} bodyStyle="padding-top:16px">
      <div class="col gap-24">
        <div class="col gap-8">
          <span class="label muted">Step 1 of ${mode === 'signup' ? 3 : 2}</span>
          <h1 class="display">${mode === 'signup' ? 'Enter your mobile number' : 'Log in with your mobile'}</h1>
          <p class="body muted">We'll send a 6-digit code by SMS. Use the number your team can reach you on.</p>
        </div>
        <div class="col gap-8">
          <label for="mobile" class="label">Mobile number</label>
          <div class=${'prefix-wrap lg'} style=${'height:52px;' + (err ? 'border-color:var(--red-deep)' : '')}>
            <button type="button" aria-label="Country code, Singapore +65" class="row gap-4" style="padding:0 12px;border:0;border-right:1.5px solid var(--line);background:var(--paper-alt);font-size:15px;font-weight:600" onClick=${() => EM.toast('Singapore numbers only for now', { tone: 'info', sub: 'EasyMove operates in Singapore.' })}>+65${EM.icon('chevron-down', 16, { color: '#616161' })}</button>
            <input id="mobile" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="9123 4567" value=${v} autoFocus=${true} style="font-size:17px;letter-spacing:.02em"
              onInput=${(e) => setV(MB.typeDigits(e.target.value))} onBlur=${() => setBlur(true)} onKeyDown=${(e) => { if (e.key === 'Enter') next(); }} />
            ${ok && html`<span style="background:none;border:0;padding:0 12px;color:var(--ok)">${EM.icon('circle-check', 20)}</span>`}
          </div>
          ${err ? html`<span class="err">${EM.icon('circle-alert', 14)}${err}</span>` : html`<span class="hint">Singapore mobile numbers start with 8 or 9.</span>`}
        </div>
        <div class="row gap-12 small muted"><span class="grow" style="border-top:1px solid var(--line)"></span>or<span class="grow" style="border-top:1px solid var(--line)"></span></div>
        <div class="col gap-12">
          <button type="button" class="btn btn-secondary btn-lg btn-block" disabled=${!!busy} onClick=${() => social('Google')}>${busy === 'Google' ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 20)}</span>` : html`<${Google} />`}Continue with Google</button>
          <button type="button" class="btn btn-secondary btn-lg btn-block" disabled=${!!busy} onClick=${() => social('Apple')}>${busy === 'Apple' ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 20)}</span>` : html`<${Apple} />`}Continue with Apple</button>
        </div>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/login', PhoneLogin, { code: 'A02', title: 'Phone login', flow: 'start', surface: 'app' });
})();
