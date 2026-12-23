/* J02 · Selfie to go online — quick face check over the home screen, then online. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const RJ = window.RJ;

  function CamBox({ shot, phase }) {
    const ok = phase === 'matched';
    const ring = ok ? '#5FD39A' : '#FFFFFF';
    return html`<div role="img" aria-label=${shot ? 'Your selfie inside the oval guide' : 'Camera view with an oval guide'} style="position:relative;height:300px;border-radius:18px;background:#1A1A1A;overflow:hidden;flex:none">
      ${shot ? h(EM.Photo, { seed: shot.seed, kind: 'selfie', w: '100%', h: '100%', radius: 0 }) : html`<div style="position:absolute;inset:0;opacity:.35">${h(EM.Photo, { seed: 1, kind: 'selfie', w: '100%', h: '100%', radius: 0 })}</div>`}
      <svg aria-hidden="true" width="100%" height="300" viewBox="0 0 350 300" preserveAspectRatio="xMidYMid meet" style="position:absolute;inset:0">
        <defs><mask id="j02m"><rect width="350" height="300" fill="#fff"/><ellipse cx="175" cy="150" rx="86" ry="110" fill="#000"/></mask></defs>
        <rect width="350" height="300" fill="rgba(0,0,0,.45)" mask="url(#j02m)"/>
        <ellipse cx="175" cy="150" rx="86" ry="110" fill="none" stroke=${ring} stroke-width="3" stroke-dasharray=${ok ? '0' : '10 8'}/>
        <path d="M24 44 V24 H44 M306 24 H326 V44 M326 256 V276 H306 M44 276 H24 V256" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      ${phase === 'checking' && html`<div style="position:absolute;left:50%;top:40px;width:172px;height:2px;margin-left:-86px;background:#5FD39A;box-shadow:0 0 12px #5FD39A;animation:j02scan 1.2s ease-in-out infinite alternate"></div>`}
      <span class="row gap-6" style="position:absolute;top:16px;left:50%;transform:translateX(-50%);height:30px;padding:0 14px;border-radius:999px;background:${ok ? 'rgba(30,127,79,.9)' : 'rgba(255,255,255,.14)'};color:#fff;font-size:13px;font-weight:600;white-space:nowrap">
        ${phase === 'checking' ? html`${EM.icon('loader-circle', 15, { class: 'spin' })}Checking it's you…` : ok ? html`${EM.icon('circle-check', 15)}It's you, Ahmad` : 'Hold still inside the oval'}
      </span>
      <span style="position:absolute;bottom:14px;left:50%;transform:translateX(-50%);font-size:12px;font-weight:500;color:rgba(255,255,255,.78);white-space:nowrap">${ok ? 'Matched · 99% · ' + EM.nowHM() : shot ? 'Photo taken ' + shot.ts : 'Front camera'}</span>
      <style>${'@keyframes j02scan{from{transform:translateY(0)}to{transform:translateY(216px)}}'}</style>
    </div>`;
  }

  function SelfieOnline() {
    const s = EM.useStore();
    const [shot, setShot] = useState(null);
    const [phase, setPhase] = useState('idle'); // idle | checking | matched
    const Home = RJ.comp('/home');
    const close = () => { if (phase !== 'idle') return; EM.go('/home'); };
    const capture = () => EM.camera({
      title: 'Face check', kind: 'selfie', hint: 'Hold still inside the oval', confirmLabel: 'Use this photo',
      onCapture: (sh) => {
        setShot(sh); setPhase('checking');
        setTimeout(() => {
          setPhase('matched');
          setTimeout(() => {
            RJ.goOnline();
            EM.go('/online');
            EM.toast("You're online", { sub: 'Face matched · offers follow your saved filters' });
          }, 1100);
        }, 1900);
      },
    });
    const footer = html`
      <button type="button" class="btn btn-primary btn-block" disabled=${phase !== 'idle'} onClick=${capture} style="height:56px;font-size:17px">
        ${phase === 'idle' ? html`${EM.icon('camera', 20)}Check and go online` : phase === 'checking' ? html`${EM.icon('loader-circle', 20, { class: 'spin' })}Checking it's you…` : html`${EM.icon('circle-check', 20)}Matched · going online`}
      </button>
      <span class="tiny muted center-t strong">Matched against your verified Myinfo photo</span>`;
    return h(RJ.SheetScreen, {
      bg: h(Home), title: 'Quick face check', sub: "We check it's you each time you go online, so no one else can use your account.",
      onClose: close, footer, maxH: '74%',
    }, html`<div class="col gap-14" style="gap:14px">
      <${CamBox} shot=${shot} phase=${phase} />
      <div class="row gap-8 wrap">
        ${['Good light', 'No hat or sunglasses', s.rider.vehicle.plate + ' is your active vehicle'].map((t) => html`<span key=${t} class="row gap-6" style="height:32px;padding:0 12px;border-radius:999px;background:var(--paper-alt);font-size:13px;font-weight:600">${EM.icon('check', 16, { color: '#1E7F4F', stroke: 2.4 })}${t}</span>`)}
      </div>
    </div>`);
  }

  EM.screen('/go-online', SelfieOnline, { code: 'J02', title: 'Selfie to go online', flow: 'jobs' });
})();
