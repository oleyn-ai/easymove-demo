/* O01 · Welcome — why ride with EasyMove, what you need, Get started / I already have an account. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h } = EM;
  const RO = window.RO;

  const PERKS = [
    { icon: 'calendar-check', t: 'Weekly payouts', s: 'Paid every Wednesday to your bank or PayNow.' },
    { icon: 'scale', t: 'Fair job offers', s: 'The best-matched rider gets the job. No grabbing race.' },
    { icon: 'shield-check', t: 'CPF and work-injury cover, handled', s: "We deduct and pay your CPF, and you're covered for work injuries." },
  ];
  const NEEDS = [
    ['Singapore Citizen or PR', 'flag'],
    ['Class 2B, 3, 4 or 5 driving licence', 'id-card'],
    ['Your own goods vehicle, car or bike', 'truck'],
  ];

  function requirements() {
    RO.info('What you need to join', [
      html`<div class="list">${[
        ['flag', 'Singapore Citizen or Permanent Resident', 'We confirm this with Singpass Myinfo. CPF applies if you were born on or after 1 Jan 1995.'],
        ['id-card', 'The right driving licence', 'Class 2B for motorcycles up to 200 cc. Class 3 for cars and goods vehicles up to 2,500 kg unladen. Class 4 for heavier trucks. Class 5 for trailers.'],
        ['truck', 'A goods vehicle you own or rent', 'With its log card, commercial vehicle insurance and current road tax. Rented vehicles need the rental agreement.'],
        ['smartphone', 'A smartphone with Singpass', 'For Myinfo, your selfie check and the rider app.'],
        ['user-check', 'Aged 18 or over', 'Class 4 and 5 licences have their own minimum age and experience rules.'],
      ].map(([ic, t, s2]) => html`<div class="list-row" key=${t} style="align-items:flex-start"><span class="ico">${EM.icon(ic, 20)}</span><span class="col gap-2"><b class="small">${t}</b><span class="tiny muted">${s2}</span></span></div>`)}</div>`,
    ], { sub: 'It takes about 15 minutes to apply' });
  }

  function Welcome() {
    const s = EM.useStore();
    const sg = s.signup;
    const step = RO.resumeStep(sg);
    const started = sg.status !== 'draft' || sg.phoneVerified;
    const go = () => EM.go(started ? RO.resumePath(sg) : '/signup/phone');
    const login = () => { EM.toast('Welcome back, ' + s.rider.first, { sub: 'Signed in as ' + s.rider.phone }); EM.go('/home'); };
    const startOver = async () => {
      if (await EM.confirm({ title: 'Start a new application?', message: 'Your saved answers on this phone will be cleared.', confirmLabel: 'Start over', danger: true })) {
        EM.set((st) => { st.signup = RO.blankSignup(); });
        EM.go('/signup/phone');
      }
    };

    return html`<div class="scr" style="background:#1A1A1A;color:#fff;position:relative">
      <img src=${EM.asset('hero.jpg')} alt="" style="position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover" />
      <div aria-hidden="true" style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(26,26,26,.62) 0%,rgba(26,26,26,.74) 38%,rgba(26,26,26,.9) 100%)"></div>
      <main class="scr-body" style="position:relative;display:flex;flex-direction:column;padding:28px 20px 4px">
        <${EM.Logo} white=${true} height=${24} style="align-self:flex-start" />
        <div style="flex:1;min-height:20px"></div>
        <div class="col gap-12">
          <span class="row gap-6" style="align-self:flex-start;height:28px;padding:0 12px;border-radius:999px;background:rgba(255,255,255,.14);font-size:12px;font-weight:600">${EM.icon('map-pin', 14)}For riders in Singapore</span>
          <h1 class="sora" style="margin:0;font-weight:700;font-size:34px;line-height:40px">Drive with EasyMove</h1>
          <p style="margin:0;font-size:15px;line-height:22px;color:rgba(255,255,255,.86)">Deliveries for local businesses, on the hours you choose. Use your own van, truck or bike.</p>
        </div>
        <ul style="list-style:none;margin:20px 0 0;padding:0;display:flex;flex-direction:column;gap:12px">
          ${PERKS.map((p) => html`<li key=${p.t} style="display:flex;gap:14px;align-items:flex-start">
            <span style="width:40px;height:40px;border-radius:12px;background:#fff;color:#212121;display:flex;align-items:center;justify-content:center;flex:none">${EM.icon(p.icon, 20)}</span>
            <span class="col gap-2"><span style="font-size:15px;line-height:22px;font-weight:600">${p.t}</span><span style="font-size:13px;line-height:18px;color:rgba(255,255,255,.8)">${p.s}</span></span>
          </li>`)}
        </ul>
        <div class="col gap-8" style="margin-top:18px;padding:12px 16px;border-radius:14px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16)">
          <div class="row between"><span class="label">What you need</span><button type="button" class="link-btn" style="color:#fff;font-size:13px;text-decoration:underline" onClick=${requirements}>All requirements</button></div>
          ${NEEDS.map(([t, ic]) => html`<div key=${t} class="row gap-10" style="font-size:13px;line-height:18px;color:rgba(255,255,255,.9)"><span style="color:#5FD39A;display:flex">${EM.icon('circle-check', 16)}</span><span>${t}</span></div>`)}
        </div>
      </main>
      <footer style="position:relative;flex:none;padding:14px 20px 18px;display:flex;flex-direction:column;gap:10px">
        ${started && html`<div class="row gap-10" style="padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.1)">
          <span style="display:flex;color:#FFC15C">${EM.icon(sg.status === 'draft' ? 'file-clock' : 'hourglass', 18)}</span>
          <span class="grow col"><span class="small strong">${sg.status === 'approved' ? 'Your application is approved' : sg.status === 'submitted' ? 'Application submitted' : 'Application in progress'}</span>
          <span class="tiny" style="color:rgba(255,255,255,.75)">${sg.status === 'draft' ? 'Next: step ' + step.n + ' of 7 · ' + step.label : sg.status === 'submitted' ? 'We are reviewing it' : 'You can go online now'}</span></span>
          ${sg.status === 'draft' && html`<button type="button" class="btn btn-xs" style="color:#fff;border-color:rgba(255,255,255,.4)" onClick=${startOver}>Start over</button>`}
        </div>`}
        <button type="button" class="btn btn-primary btn-block btn-lg" onClick=${go}>${started ? (sg.status === 'draft' ? 'Continue application' : 'View application') : 'Get started'}${EM.icon('arrow-right', 18)}</button>
        <button type="button" class="btn btn-block btn-lg" style="color:#fff;border-color:rgba(255,255,255,.6)" onClick=${login}>I already have an account</button>
        <p class="center-t" style="margin:2px 0 0;font-size:12px;line-height:16px;color:rgba(255,255,255,.78)">By continuing you agree to the ${h(RO.LegalLink, { k: 'terms' }, 'Rider terms')} and ${h(RO.LegalLink, { k: 'privacy' }, 'Privacy notice')}.</p>
      </footer>
    </div>`;
  }

  EM.screen('/welcome', Welcome, { code: 'O01', title: 'Welcome', flow: 'join' });
})();
