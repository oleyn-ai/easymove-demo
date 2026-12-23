/* A04 · Business details — business / personal, company name, UEN, industry, address, role, BizFile. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, useState } = EM;

  const INDUSTRIES = ['F&B distribution', 'Restaurants and cafes', 'Retail', 'E-commerce', 'Events and catering', 'Construction', 'Manufacturing', 'Healthcare', 'Other'];
  const ROLES = ['Operations', 'Owner or director', 'Admin', 'Finance', 'Purchasing', 'Other'];
  /* UEN: business (8 digits + letter), local company (YYYY + 5 digits + letter), others (T/S/R + yy + 2 letters + 4 digits + letter) */
  const UEN_RE = /^(\d{8}[A-Z]|(19|20)\d{7}[A-Z]|[TSR]\d{2}[A-Z]{2}\d{4}[A-Z])$/;
  const GST_RE = /^([A-Z]\d{2}-?\d{7}-?[A-Z0-9]|(19|20)\d{7}[A-Z]|\d{8}[A-Z])$/;

  function BusinessDetails() {
    const s = EM.useStore();
    const MB = window.MB;
    const c = s.company;
    const [type, setType] = useState('business');
    const [f, setF] = useState({ name: c.name, uen: c.uen, industry: c.industry, address: c.address, gst: '', role: 'Operations', person: s.user.name, email: s.user.email });
    const [file, setFile] = useState({ name: 'BizFile-Kopi-Lane.pdf', meta: 'PDF · 412 KB · Uploaded' });
    const [seen, setSeen] = useState({});
    const [busy, setBusy] = useState(false);
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: k === 'uen' || k === 'gst' ? e.target.value.toUpperCase() : e.target.value }));
    const touch = (k) => () => setSeen(Object.assign({}, seen, { [k]: true }));
    const E = {};
    if (type === 'business') {
      if (f.name.trim().length < 2) E.name = 'Enter your registered company name';
      if (!f.uen.trim()) E.uen = 'Enter your UEN'; else if (!UEN_RE.test(f.uen.trim())) E.uen = 'This doesn\'t look like a UEN. It is 9 or 10 characters, for example 201912345K.';
      if (f.gst.trim() && !GST_RE.test(f.gst.trim())) E.gst = 'Check the GST number, for example M90-1234567-K';
      if (!file) E.file = 'Upload your ACRA BizFile';
    } else {
      if (f.person.trim().length < 2) E.person = 'Enter your full name';
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(f.email.trim())) E.email = 'Enter a valid email address';
    }
    if (!f.address.trim()) E.address = 'Enter your billing address'; else if (!/\b\d{6}\b/.test(f.address)) E.address = 'Include the 6-digit postal code';
    const ok = Object.keys(E).length === 0;
    const show = (k) => (seen[k] || (f[k] && String(f[k]).length > 2) ? E[k] : null);
    const upload = () => EM.camera({ title: 'Scan your BizFile', hint: 'Fit the first page in the frame', kind: 'doc', onCapture: (shot) => setFile({ name: 'BizFile-scan-' + shot.ts.replace(':', '') + '.jpg', meta: 'Photo · 1.2 MB · Uploaded ' + shot.ts }) });
    const submit = () => {
      if (!ok) { setSeen({ name: 1, uen: 1, gst: 1, address: 1, person: 1, email: 1 }); return; }
      setBusy(true);
      setTimeout(() => {
        EM.set((st) => {
          st.user.signedIn = true;
          if (type === 'business') Object.assign(st.company, { name: f.name.trim(), uen: f.uen.trim(), industry: f.industry, address: f.address.trim(), gstReg: f.gst.trim() || st.company.gstReg });
          if (st.mb) { st.mb.auth = null; st.mb.workspace = type === 'business' ? 'business' : 'personal'; }
        });
        EM.go('/app/home');
        EM.toast(type === 'business' ? 'Business details submitted' : 'Personal account ready', { sub: type === 'business' ? 'Verification takes up to 1 working day.' : 'You pay by card for each delivery.' });
      }, 800);
    };
    const inp = (k, label, extra = {}) => html`<${EM.Field} label=${label} optional=${extra.optional} error=${show(k)}>
      <input class=${EM.cx('input lg', show(k) && 'invalid')} value=${f[k]} placeholder=${extra.ph || ''} type=${extra.type || 'text'} style=${extra.style || ''} onInput=${set(k)} onBlur=${touch(k)} /></${EM.Field}>`;
    const footer = html`<button type="button" class="btn btn-primary btn-block" disabled=${busy} onClick=${submit}>${busy ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 20)}</span>Submitting…` : 'Submit and start booking'}</button>`;
    return html`<${EM.Screen} white=${true} header=${html`<${MB.AuthTop} step=${3} of=${3} back="/app/otp" />`} footer=${footer} bodyStyle="padding-top:8px">
      <div class="col gap-20">
        <div class="col gap-6"><h1 class="display">Your business details</h1><p class="body muted">${type === 'business' ? 'Shown on your tax invoices and statements.' : 'Used on your receipts.'}</p></div>
        <div class="mb-seg alt" role="group" aria-label="Account type">
          <button type="button" aria-pressed=${type === 'business'} class=${type === 'business' ? 'on' : ''} onClick=${() => setType('business')}>Business</button>
          <button type="button" aria-pressed=${type === 'personal'} class=${type === 'personal' ? 'on' : ''} onClick=${() => setType('personal')}>Personal</button>
        </div>
        ${type === 'business' ? html`<div class="col gap-12">
          ${inp('name', 'Company name')}
          ${inp('uen', 'UEN', { ph: 'e.g. 201912345K', style: 'letter-spacing:.02em' })}
          <div class="g-2" style="gap:10px">
            <${EM.Field} label="Industry"><select class="select lg" value=${f.industry} onChange=${set('industry')}>${INDUSTRIES.map((x) => html`<option key=${x} value=${x}>${x}</option>`)}</select></${EM.Field}>
            <${EM.Field} label="Your role"><select class="select lg" value=${f.role} onChange=${set('role')}>${ROLES.map((x) => html`<option key=${x} value=${x}>${x}</option>`)}</select></${EM.Field}>
          </div>
          ${inp('address', 'Billing address', { ph: 'Street, unit and postal code' })}
          ${inp('gst', 'GST registration no.', { optional: true, ph: 'Leave blank if not GST-registered' })}
        </div>
        <div class="col gap-6">
          <span class="label">ACRA BizFile</span>
          ${file ? html`<div class="row gap-12" style="height:64px;padding:0 8px 0 12px;border:1px solid var(--line);border-radius:14px">
              <${MB.Ico} name="file-check" tone="ok" />
              <span class="grow col" style="min-width:0"><span class="h3 ellipsis" style="font-size:14px;line-height:20px">${file.name}</span><span class="tiny muted">${file.meta}</span></span>
              <button type="button" class="btn btn-link" style="color:var(--red-deep);padding:0 10px" onClick=${upload}>Replace</button>
            </div>`
          : html`<button type="button" class="photo-add" style="height:64px;width:100%;flex-direction:row;gap:8px;font-size:14px" onClick=${upload}>${EM.icon('upload', 18)}Upload BizFile (PDF or photo)</button>`}
          ${E.file && seen.file ? html`<span class="err">${EM.icon('circle-alert', 14)}${E.file}</span>` : null}
        </div>
        <div class="note info" style="color:var(--ink)">${EM.icon('info', 18, { color: '#1D5FD1' })}<span>Verification takes up to 1 working day. You can book with a card meanwhile.</span></div>`
        : html`<div class="col gap-12">
          ${inp('person', 'Full name')}
          ${inp('email', 'Email for receipts', { type: 'email', ph: 'name@example.com' })}
          ${inp('address', 'Billing address', { ph: 'Street, unit and postal code' })}
          <div class="note neutral">${EM.icon('credit-card', 18)}<span>Personal accounts pay by card for each delivery. You can add a business workspace later.</span></div>
        </div>`}
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/business', BusinessDetails, { code: 'A04', title: 'Business details', flow: 'start', surface: 'app' });
})();
