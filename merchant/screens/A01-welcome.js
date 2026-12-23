/* A01 · Welcome — hero, three promises, create account / log in. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html } = EM;

  function Welcome() {
    const start = (mode) => { EM.set((s) => { s.mb = s.mb || {}; s.mb.auth = { mode, phone: mode === 'login' ? s.user.phone : '' }; }); EM.go('/app/login?mode=' + mode); };
    const points = [['receipt', 'All-in price before you book'], ['shield-check', 'Verified riders and masked calls'], ['file-text', 'One monthly statement for your team']];
    return html`<${EM.Screen} header=${null} pad=${false} style="background:#2B1A1B" bodyStyle="display:flex;flex-direction:column">
      <div style="position:relative;height:500px;flex:none;overflow:hidden">
        <img src=${EM.asset('hero.jpg')} alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" />
        <div style="position:absolute;inset:0;background:rgba(33,33,33,.68)"></div>
        <div class="col between" style="position:relative;height:100%;padding:28px 24px 56px">
          <${EM.Logo} white=${true} height=${30} />
          <div class="col gap-14" style="gap:14px">
            <span class="row gap-8" style="align-self:flex-start;height:28px;padding:0 12px;border-radius:999px;background:rgba(255,255,255,.14);color:#fff;font-size:12px;font-weight:600"><span style="width:6px;height:6px;border-radius:999px;background:#EB2127"></span>For businesses in Singapore</span>
            <h1 class="sora" style="font-size:30px;line-height:38px;font-weight:700;color:#fff">Business deliveries across Singapore, booked in under a minute.</h1>
            <p style="font-size:15px;line-height:22px;color:rgba(255,255,255,.86)">From a motorcycle to a 40ft trailer, with the all-in price shown before you book.</p>
          </div>
        </div>
      </div>
      <div class="col gap-20" style="flex:1;margin-top:-24px;position:relative;background:#fff;border-radius:18px 18px 0 0;padding:24px 20px 28px">
        <ul class="col gap-12" style="list-style:none;margin:0;padding:0">
          ${points.map(([ic, t]) => html`<li key=${ic} class="row gap-12" style="font-size:15px;line-height:22px"><${window.MB.Ico} name=${ic} tone="red" size=${36} />${t}</li>`)}
        </ul>
        <div class="col gap-12" style="margin-top:auto">
          <button type="button" class="btn btn-primary btn-lg btn-block" onClick=${() => start('signup')}>Create account</button>
          <button type="button" class="btn btn-secondary btn-lg btn-block" onClick=${() => start('login')}>Log in</button>
        </div>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/welcome', Welcome, { code: 'A01', title: 'Welcome', flow: 'start', surface: 'app' });
})();
