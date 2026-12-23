/* O08 · Agreement and payout — platform work agreement (expandable sections), CPF notice, PDPA consent,
   PayNow or bank account (validated), e-signature (EM.SignaturePad + typed name) → Sign and submit. Step 7 of 7. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const RO = window.RO;

  function Agreement() {
    const s = EM.useStore();
    const sg = s.signup;
    const mi = sg.myinfo || RO.myinfoFor(s);
    const p = sg.payout;
    const [touched, setTouched] = useState(false);
    const [ink, setInk] = useState(false);
    const [busy, setBusy] = useState(false);
    const setP = (k, v) => EM.set((st) => { st.signup.payout[k] = v; });
    const setA = (k, v) => EM.set((st) => { st.signup.agree[k] = v; });
    const payNowNo = sg.phone || mi.mobile;
    const acctErr = p.method === 'bank' ? RO.acctErr(p.bank, p.acct) : null;
    const nameOk = sg.signName.trim().toLowerCase().replace(/\s+/g, ' ') === mi.name.toLowerCase();
    const errs = {
      bank: p.method === 'bank' && !p.bank ? 'Choose your bank' : null,
      acct: p.method === 'bank' && p.bank ? acctErr : null,
      terms: sg.agree.terms ? null : 'Agree to the platform work agreement to continue',
      pdpa: sg.agree.pdpa ? null : 'We need your consent to process your application',
      sig: ink ? null : 'Sign in the box',
      name: !sg.signName.trim() ? 'Type your full name' : nameOk ? null : 'Must match your Myinfo name: ' + mi.name,
    };
    const ok = !Object.values(errs).some(Boolean);
    const cpf = RO.cpfApplies(mi);

    const submit = () => {
      setTouched(true);
      if (!ok) { EM.toast('Almost there', { tone: 'warn', sub: Object.values(errs).filter(Boolean)[0] }); return; }
      setBusy(true);
      setTimeout(() => {
        EM.set((st) => {
          const g = st.signup;
          g.status = 'submitted'; g.signed = true; g.submittedAt = Date.now(); g.submittedHM = EM.nowHM();
          g.ref = 'APP-' + EM.TODAY.replace(/-/g, '').slice(2) + '-' + String(4180 + Math.floor(Math.random() * 90));
          if (!g.myinfo) g.myinfo = RO.myinfoFor(st);
        });
        EM.toast('Application submitted', { sub: "We'll tell you by SMS and in the app" });
        EM.go('/signup/status');
      }, 1100);
    };
    const showFull = () => { RO.openLegal('agreement'); EM.set((st) => { st.signup.readAgreement = true; }); };

    const footer = html`<button type="button" class="btn btn-primary btn-block" disabled=${busy || (touched && !ok)} onClick=${submit}>${busy ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 20)}</span>Submitting` : html`${EM.icon('pen-line', 20)}Sign and submit`}</button>
      ${touched && !ok && html`<span class="tiny muted center-t">${Object.values(errs).filter(Boolean)[0]}</span>`}`;

    return html`<${EM.Screen} header=${h(RO.Head, { title: 'Agreement and payout', step: 7, back: '/signup/training' })} footer=${footer}>
      <div class="col gap-12">
        <section class="m-card col gap-12" aria-label="Platform work agreement">
          <h2 class="section-t">Platform work agreement</h2>
          <ul style="list-style:none;margin:0;padding:0" class="col gap-10">
            ${["You're a platform worker under the Platform Workers Act.", 'You can refuse unsafe or oversized loads without penalty.', "You're free to join a platform work association.", 'Commission is 16% of the fare. Your pay is shown before you accept.'].map((t) => html`<li class="row-t gap-10 small" key=${t} style="font-size:14px;line-height:20px"><span style="color:var(--ok);display:flex;margin-top:1px">${EM.icon('circle-check', 18)}</span><span>${t}</span></li>`)}
          </ul>
          <div style="margin-top:4px">${RO.AGREEMENT.map((sec, i) => h(RO.Acc, { key: i, title: sec.title, icon: sec.icon }, sec.text.map((t, j) => html`<p key=${j}>${t}</p>`)))}</div>
          <button type="button" class="btn btn-secondary btn-sm" style="align-self:flex-start" onClick=${showFull}>${EM.icon('file-text', 16)}Read full agreement</button>
        </section>

        ${cpf ? h(EM.Note, { tone: 'info', icon: 'piggy-bank', title: 'CPF applies to your earnings' }, 'You were born after 1995, so CPF applies to your earnings. We deduct your share and pay it to CPF with ours each month.')
          : h(EM.Note, { tone: 'neutral', icon: 'piggy-bank', title: 'CPF is optional for you' }, 'You can opt in to CPF contributions from Me > Payouts after you are approved.')}

        <section class="m-card col gap-12" aria-label="Payout">
          <div class="col gap-2"><h2 class="section-t">Payout</h2><span class="tiny muted">Paid every Wednesday for the week before.</span></div>
          <div role="radiogroup" aria-label="Payout method" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">
            ${[['paynow', 'PayNow', 'smartphone-nfc'], ['bank', 'Bank account', 'landmark']].map(([id, label, ic]) => html`<${RO.Option} key=${id} on=${p.method === id} onClick=${() => setP('method', id)} title=${label} style="padding:12px" lead=${EM.icon(ic, 20)} />`)}
          </div>
          ${p.method === 'paynow' ? html`<div class="col gap-8 anim-in">
              <div class="row gap-12" style="padding:12px;border-radius:12px;background:var(--paper-alt)">
                <span class="col grow gap-2"><span class="tiny muted">PayNow to your verified mobile</span><b class="h3 tnum">${payNowNo}</b></span>${h(EM.Pill, { tone: 'ok' }, 'Verified')}
              </div>
              <span class="tiny muted">Make sure this number is registered for PayNow with your bank, in the name ${mi.name}.</span>
            </div>`
            : html`<div class="col gap-12 anim-in">
              <${EM.Field} label="Bank" required=${true} error=${touched ? errs.bank : null}>
                <select class="select" value=${p.bank} aria-label="Bank" onChange=${(e) => setP('bank', e.target.value)}>
                  <option value="">Choose your bank</option>
                  ${RO.BANKS.map((b) => html`<option key=${b.id} value=${b.id}>${b.name}</option>`)}
                </select>
              </${EM.Field}>
              <${EM.Field} label="Account number" required=${true} error=${(touched || String(p.acct).length >= 6) && errs.acct ? errs.acct : null} hint=${p.bank ? RO.bank(p.bank).len.join(' or ') + ' digits, no dashes' : null}>
                <input class="input tnum" type="text" inputmode="numeric" placeholder="0123456789" value=${p.acct} aria-label="Account number" onInput=${(e) => setP('acct', e.target.value.replace(/[^\d]/g, '').slice(0, 12))} />
              </${EM.Field}>
              <div class="row gap-8 tiny muted">${EM.icon('user-check', 14)}<span>Account name must match your Myinfo name: <b style="color:var(--ink)">${mi.name}</b></span></div>
            </div>`}
        </section>

        <section class="m-card col" aria-label="Consent and signature" style="gap:14px">
          <h2 class="section-t">Consent and signature</h2>
          <label class="check-row"><input type="checkbox" checked=${sg.agree.terms} onChange=${(e) => setA('terms', e.target.checked)} />
            <span class="small">I've read and agree to the ${h(RO.LegalLink, { k: 'agreement' }, 'Platform work agreement')} and ${h(RO.LegalLink, { k: 'terms' }, 'Rider terms')}.</span></label>
          ${touched && errs.terms && html`<span class="err">${EM.icon('circle-alert', 14)}${errs.terms}</span>`}
          <label class="check-row"><input type="checkbox" checked=${sg.agree.pdpa} onChange=${(e) => setA('pdpa', e.target.checked)} />
            <span class="small">I consent to EasyMove collecting, using and sharing my personal data for onboarding, payouts, CPF and insurance, as set out in the ${h(RO.LegalLink, { k: 'privacy' }, 'Privacy notice')} (PDPA).</span></label>
          ${touched && errs.pdpa && html`<span class="err">${EM.icon('circle-alert', 14)}${errs.pdpa}</span>`}
          <div class="col gap-6">
            <span class="label">Your signature</span>
            <${EM.SignaturePad} height=${140} onChange=${setInk} placeholder="Sign here with your finger" />
            ${touched && errs.sig && html`<span class="err">${EM.icon('circle-alert', 14)}${errs.sig}</span>`}
          </div>
          <${EM.Field} label="Type your full name to sign" required=${true} error=${(touched || sg.signName.length > 3) && errs.name ? errs.name : null}>
            <div class="input-wrap"><input class="input" type="text" placeholder=${mi.name} value=${sg.signName} aria-label="Full name" style="padding-right:40px" onInput=${(e) => EM.set((st) => { st.signup.signName = e.target.value; })} />
              ${nameOk && html`<span class="trail" style="color:var(--ok)">${EM.icon('circle-check', 20)}</span>`}</div>
          </${EM.Field}>
          <span class="tiny muted">Signed electronically on ${EM.TODAY_LABEL} at ${EM.nowHM()}. A copy is sent to your inbox.</span>
        </section>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/signup/agreement', Agreement, { code: 'O08', title: 'Agreement and payout', flow: 'join' });
})();
