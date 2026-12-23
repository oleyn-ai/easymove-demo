/* O04 · Myinfo review — "Retrieve Myinfo with Singpass" (simulated) → read-only identity, residency, address and
   licence; CPF notice for SC/PR platform workers; consent checkbox. Step 3 of 7. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const RO = window.RO;
  const fmt = EM.fmt;

  /* Full-screen Singpass hand-off: opening → approve in app → retrieving */
  function SingpassFlow({ close, onDone }) {
    const [step, setStep] = useState(0);
    useEffect(() => {
      const t1 = setTimeout(() => setStep(1), 1000);
      const t2 = setTimeout(() => setStep(2), 2300);
      const t3 = setTimeout(() => { close(); onDone(); }, 3400);
      return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
    }, []);
    const STEPS = ['Opening the Singpass app', 'Approve the request in Singpass', 'Retrieving your Myinfo'];
    return html`<div style="position:absolute;inset:0;background:#fff;display:flex;flex-direction:column">
      <div class="row between" style="height:56px;padding:0 8px 0 20px;border-bottom:1px solid var(--line)">
        <span class="row gap-8"><span style="width:28px;height:28px;border-radius:8px;background:#E4002B;color:#fff;display:flex;align-items:center;justify-content:center">${EM.icon('fingerprint', 18)}</span><b class="sora" style="font-size:16px">Singpass</b></span>
        <button type="button" class="btn btn-ghost btn-sm" onClick=${() => close()}>Cancel</button>
      </div>
      <div class="col center gap-16" style="flex:1;padding:24px;text-align:center">
        <div style="position:relative;width:96px;height:96px;display:flex;align-items:center;justify-content:center">
          <span class="ripple" style="inset:12px;border-color:#E4002B"></span>
          <span style="width:80px;height:80px;border-radius:999px;background:#FDECEE;color:#E4002B;display:flex;align-items:center;justify-content:center">${EM.icon(step === 1 ? 'smartphone' : step === 2 ? 'download' : 'fingerprint', 36)}</span>
        </div>
        <b class="h2">${STEPS[step]}</b>
        <p class="small muted" style="max-width:280px">EasyMove is asking for your name, NRIC, date of birth, residential status, address, driving licence and vehicle records.</p>
        <div class="col gap-8" style="width:100%;max-width:300px;text-align:left;margin-top:8px">
          ${STEPS.map((t, i) => html`<div class="row gap-10 small" key=${i} style=${i > step ? 'color:var(--ink-faint)' : ''}>
            ${i < step ? html`<span style="color:var(--ok);display:flex">${EM.icon('circle-check', 18)}</span>` : i === step ? html`<span class="spin" style="display:flex;color:#E4002B">${EM.icon('loader-circle', 18)}</span>` : html`<span style="display:flex">${EM.icon('circle', 18)}</span>`}
            <span>${t}</span></div>`)}
        </div>
      </div>
      <p class="tiny muted center-t" style="padding:16px 24px 24px">Simulated Singpass hand-off for this demo. No real data is requested.</p>
    </div>`;
  }

  function Row({ k, v, sub, pill }) {
    return html`<div class="row-t gap-12" style="padding:10px 0;border-top:1px solid var(--line-soft)">
      <span class="small muted" style="width:118px;flex:none">${k}</span>
      <span class="grow col gap-4" style="min-width:0"><span class="small strong" style="overflow-wrap:anywhere">${v}</span>${sub && html`<span class="tiny muted">${sub}</span>`}${pill}</span>
    </div>`;
  }

  function Myinfo() {
    const s = EM.useStore();
    const sg = s.signup;
    const mi = sg.myinfo;
    const [agree, setAgree] = useState(!!sg.myinfoOk);
    const retrieve = () => EM.fullscreen({ render: (close) => h(SingpassFlow, { close, onDone: () => { EM.set((st) => { st.signup.myinfo = RO.myinfoFor(st); }); EM.toast('Myinfo retrieved', { sub: 'Your details are filled in' }); } }) });
    const check = mi ? RO.licenceCheck({ vehicleId: sg.vehicleId || 'cov9', licence: mi.licence }) : null;
    const resOk = mi && /citizen|permanent/i.test(mi.residency);
    const passPill = (t) => html`<span style="align-self:flex-start">${h(EM.Pill, { tone: 'ok' }, t || 'Check passed')}</span>`;
    const wrong = () => RO.info('Details look wrong?', [
      'Myinfo details come from government records, so we cannot change them here.',
      html`<div class="list">${[['Name, NRIC, address, residential status', 'ICA'], ['Driving licence and suspension', 'Singapore Police Force (Traffic Police)'], ['Vehicle records', 'LTA']].map(([a, b]) => html`<div class="list-row" key=${a}><span class="ico">${EM.icon('landmark', 18)}</span><span class="col gap-2"><b class="small">${a}</b><span class="tiny muted">Update with ${b}</span></span></div>`)}</div>`,
      'After the agency updates your record, retrieve Myinfo again.',
    ]);

    const footer = mi
      ? html`<button type="button" class="btn btn-primary btn-block" disabled=${!agree || !resOk} onClick=${() => { EM.set((st) => { st.signup.myinfoOk = true; }); EM.go('/signup/documents'); }}>Confirm and continue</button>`
      : html`<button type="button" class="btn btn-primary btn-block" onClick=${retrieve}>${EM.icon('fingerprint', 20)}Retrieve Myinfo with Singpass</button><span class="tiny muted center-t">Faster sign up with no forms to fill</span>`;

    return html`<${EM.Screen} header=${h(RO.Head, { title: 'Your details', step: 3, back: '/signup/vehicle' })} footer=${footer}>
      ${!mi ? html`<div class="col gap-16">
        <div class="col gap-4"><h2 class="title">Verify your identity with Singpass</h2><p class="body muted">We use Myinfo to check you're eligible for platform work. It takes under a minute.</p></div>
        <div class="m-card col gap-4">
          <span class="label mb-4">We'll retrieve</span>
          ${[['user-round', 'Name, NRIC and date of birth'], ['flag', 'Residential status'], ['map-pin', 'Registered address'], ['id-card', 'Driving licence class, validity and suspensions'], ['truck', 'Vehicles registered to you']].map(([ic, t]) => html`<div class="row gap-12" key=${t} style="padding:8px 0;border-top:1px solid var(--line-soft)"><span style="color:var(--ink-soft);display:flex">${EM.icon(ic, 18)}</span><span class="small">${t}</span></div>`)}
        </div>
        ${h(EM.Note, { tone: 'neutral', icon: 'lock' }, 'Your details are encrypted and only used to verify you, pay you and make CPF contributions.')}
        <button type="button" class="btn btn-link btn-sm" style="align-self:flex-start" onClick=${() => RO.openLegal('privacy')}>${EM.icon('file-text', 15)}Read the Privacy notice</button>
      </div>` : html`<div class="col gap-12">
        <div class="m-card col gap-8" style="background:var(--ok-bg);border-color:#CDE9D9">
          <div class="row gap-10"><span style="color:var(--ok);display:flex">${EM.icon('shield-check', 22)}</span><h2 class="h3 grow">Retrieved from Singpass Myinfo</h2><span class="tiny muted">${mi.retrievedHM}</span></div>
          <p class="small" style="color:#145C38">These details come from government records. To change them, update them with the issuing agency.</p>
        </div>

        <section class="m-card" aria-label="Identity and licence" style="padding:14px 16px 6px">
          <div class="row between" style="padding-bottom:10px"><b class="h3">Identity and licence</b><span class="tag">${EM.icon('lock', 12)}Read only</span></div>
          <${Row} k="Name" v=${mi.name} />
          <${Row} k="NRIC" v=${mi.nric} sub="Masked for your privacy" />
          <${Row} k="Date of birth" v=${fmt.dateMed(mi.dob)} sub=${mi.sex + ' · ' + mi.nationality} />
          <${Row} k="Residential status" v=${mi.residency} pill=${resOk ? passPill() : html`<span style="align-self:flex-start">${h(EM.Pill, { tone: 'danger' }, 'Not eligible')}</span>`} />
          <${Row} k="Address" v=${mi.address} />
          <${Row} k="Driving licence" v=${mi.licence + ' · valid to ' + fmt.dateMed(mi.licenceExpiry)} pill=${check && check.state === 'ok' ? passPill('Covers your vehicle') : html`<span style="align-self:flex-start">${h(EM.Pill, { tone: 'danger' }, 'Does not cover your vehicle')}</span>`} />
          <${Row} k="Suspension" v=${mi.suspension} pill=${passPill()} />
          <${Row} k="Vehicle records" v=${mi.vehicle.plate + ' · ' + mi.vehicle.make} sub="Used to fill in your vehicle next" />
        </section>

        ${RO.cpfApplies(mi)
          ? h(EM.Note, { tone: 'info', icon: 'piggy-bank', title: 'CPF applies to your earnings' }, "As a Singapore Citizen born after 1995, CPF contributions are compulsory for your platform work. We deduct your share from each payout and pay it to CPF with ours every month.")
          : h(EM.Note, { tone: 'neutral', icon: 'piggy-bank', title: 'CPF is optional for you' }, 'You can opt in to CPF contributions on your platform earnings at any time.')}

        <label class="check-row m-card" style="align-items:flex-start">
          <input type="checkbox" checked=${agree} onChange=${(e) => setAgree(e.target.checked)} />
          <span class="small">I agree that EasyMove may use these details to verify my identity and eligibility for platform work, as set out in the ${h(RO.LegalLink, { k: 'privacy' }, 'Privacy notice')}.</span>
        </label>
        <div class="row gap-8">
          <button type="button" class="btn btn-secondary btn-sm" onClick=${wrong}>${EM.icon('circle-help', 16)}Details look wrong?</button>
          <button type="button" class="btn btn-ghost btn-sm" onClick=${retrieve}>${EM.icon('refresh-cw', 16)}Retrieve again</button>
        </div>
      </div>`}
    </${EM.Screen}>`;
  }

  EM.screen('/signup/myinfo', Myinfo, { code: 'O04', title: 'Myinfo review', flow: 'join' });
})();
