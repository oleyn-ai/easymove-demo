/* O06 · Selfie check — EM.camera 'selfie' → liveness + "Matching with Myinfo photo…" → matched. Step 5 of 7. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const RO = window.RO;

  const CHECKS = ['Face detected', 'Liveness check: head turn', 'Matching with Myinfo photo'];

  function Preview({ phase, shot, step }) {
    return html`<div role="img" aria-label=${phase === 'idle' ? 'Camera preview with an oval guide. Fit your face inside the oval.' : 'Your selfie'} style="position:relative;flex:none;height:320px;border-radius:18px;background:#1A1A1A;overflow:hidden">
      ${phase === 'idle' ? html`<svg viewBox="0 0 350 320" width="100%" height="100%" aria-hidden="true" style="display:block">
          <defs><mask id="o06m"><rect width="350" height="320" fill="#fff"/><ellipse cx="175" cy="146" rx="92" ry="118" fill="#000"/></mask></defs>
          <rect width="350" height="320" fill="#2A2A2A"/>
          <circle cx="175" cy="124" r="44" fill="#4A4A4A"/><path d="M95 280c8-54 42-80 80-80s72 26 80 80z" fill="#4A4A4A"/>
          <rect width="350" height="320" fill="rgba(0,0,0,.45)" mask="url(#o06m)"/>
          <ellipse cx="175" cy="146" rx="92" ry="118" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="10 8"/>
        </svg>`
      : html`<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#2A2A2A">
          <div style="position:relative;width:184px;height:236px;margin-top:-28px">
            ${h(EM.Photo, { seed: shot ? shot.seed : 1, kind: 'selfie', w: 184, h: 236, style: 'border-radius:50%;border:3px solid ' + (phase === 'done' ? '#5FD39A' : '#fff') })}
            ${phase === 'matching' && html`<span class="ro-scan"></span>`}
            ${phase === 'done' && html`<span style="position:absolute;right:6px;bottom:10px;width:40px;height:40px;border-radius:999px;background:#1E7F4F;color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 3px #2A2A2A">${EM.icon('check', 22, { stroke: 3 })}</span>`}
          </div>
        </div>`}
      <span style="position:absolute;left:0;right:0;bottom:16px;display:flex;justify-content:center">
        <span class="row gap-8" style="height:32px;padding:0 14px;border-radius:999px;background:rgba(255,255,255,.14);color:#fff;font-size:14px;font-weight:600">
          ${phase === 'idle' ? 'Fit your face inside the oval' : phase === 'matching' ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 16)}</span>${CHECKS[Math.min(step, 2)]}…` : html`${EM.icon('circle-check', 16, { color: '#5FD39A' })}Matched with Myinfo photo`}
        </span>
      </span>
    </div>`;
  }

  function Selfie() {
    const s = EM.useStore();
    const sg = s.signup;
    const [phase, setPhase] = useState(sg.selfieOk ? 'done' : 'idle');
    const [step, setStep] = useState(sg.selfieOk ? 3 : 0);
    useEffect(() => {
      if (phase !== 'matching') return;
      if (step >= 3) { setPhase('done'); EM.set((st) => { st.signup.selfieOk = true; }); EM.toast("It's you", { sub: 'Selfie matched with your Myinfo photo' }); return; }
      const t = setTimeout(() => setStep((n) => n + 1), 1000);
      return () => clearTimeout(t);
    }, [phase, step]);
    const start = () => EM.camera({
      title: 'Selfie check', hint: 'Fit your face inside the oval', kind: 'selfie', confirmLabel: 'Use selfie',
      onCapture: (shot) => { EM.set((st) => { st.signup.selfie = shot; st.signup.selfieOk = false; }); setStep(0); setPhase('matching'); },
    });

    const footer = phase === 'done'
      ? html`<a class="btn btn-primary btn-block" href="#/signup/training">Continue</a>`
      : html`<button type="button" class="btn btn-primary btn-block" disabled=${phase === 'matching'} onClick=${start}>${phase === 'matching' ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 20)}</span>Checking your selfie` : html`${EM.icon('scan-face', 20)}Start selfie check`}</button>`;

    return html`<${EM.Screen} header=${h(RO.Head, { title: 'Selfie check', step: 5, back: '/signup/documents' })} footer=${footer}>
      <div class="col gap-12">
        <${Preview} phase=${phase} shot=${sg.selfie} step=${step} />
        ${phase === 'idle' ? html`<ul class="m-card col gap-12" style="list-style:none;margin:0">
            ${[['sun', 'Find good light. Remove hats and sunglasses.'], ['smartphone', 'Hold your phone at eye level.'], ['rotate-3d', "Turn your head slowly when asked. This checks it's really you."]].map(([ic, t]) => html`<li class="row gap-12" key=${t}>
              <span style="width:36px;height:36px;flex:none;border-radius:10px;background:var(--paper-alt);display:flex;align-items:center;justify-content:center">${EM.icon(ic, 18)}</span><span class="small" style="font-size:14px;line-height:20px">${t}</span></li>`)}
          </ul>`
        : html`<div class="m-card col gap-12">
            <div class="row between"><b class="h3">${phase === 'done' ? 'Selfie check passed' : 'Checking your selfie'}</b>${phase === 'done' ? h(EM.Pill, { tone: 'ok' }, 'Matched') : h(EM.Pill, { tone: 'info', live: true }, 'In progress')}</div>
            ${h(EM.Progress, { value: Math.min(step, 3), max: 3, tone: phase === 'done' ? 'ok' : 'red', label: 'Selfie check progress' })}
            <div class="col gap-8">${CHECKS.map((t, i) => html`<div class="row gap-10 small" key=${t} style=${i > step ? 'color:var(--ink-faint)' : ''}>
              ${i < step ? html`<span style="color:var(--ok);display:flex">${EM.icon('circle-check', 18)}</span>` : i === step ? html`<span class="spin" style="display:flex;color:var(--red)">${EM.icon('loader-circle', 18)}</span>` : html`<span style="display:flex">${EM.icon('circle', 18)}</span>`}
              <span>${t}</span></div>`)}</div>
            ${phase === 'done' && html`<div class="row gap-12" style="padding-top:12px;border-top:1px solid var(--line-soft)">
              ${h(EM.Photo, { seed: sg.selfie ? sg.selfie.seed : 1, kind: 'selfie', w: 48, h: 48, radius: 999 })}
              ${EM.icon('arrow-left-right', 18, { color: '#616161' })}
              ${h(EM.Photo, { seed: 3, kind: 'selfie', w: 48, h: 48, radius: 999 })}
              <span class="grow col gap-2"><span class="small strong">Selfie and Myinfo photo match</span><span class="tiny muted">Taken ${sg.selfie ? sg.selfie.ts : EM.nowHM()} · liveness confirmed</span></span>
            </div>`}
            ${phase === 'done' && html`<button type="button" class="btn btn-ghost btn-sm" style="align-self:flex-start" onClick=${start}>${EM.icon('rotate-ccw', 16)}Retake selfie</button>`}
          </div>`}
        <p class="row gap-8 small muted">${EM.icon('shield-check', 16)}<span>We compare this with your Myinfo photo. You'll do a quick face check each time you go online.</span></p>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/signup/selfie', Selfie, { code: 'O06', title: 'Selfie check', flow: 'join' });
})();
