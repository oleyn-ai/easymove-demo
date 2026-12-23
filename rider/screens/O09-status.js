/* O09 · Application status — submitted → documents check → background check → approved, with live progress.
   Demo control "Approve this application (ops)" flips it to Approved; then "Start driving" → /home. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useEffect, useRef } = EM;
  const RO = window.RO;
  const fmt = EM.fmt;
  const DOCS_MS = 6000;

  function approve() {
    const s = EM.state();
    EM.set((st) => {
      const g = st.signup;
      if (g.status === 'draft') { g.submittedAt = Date.now() - 60000; g.submittedHM = EM.nowHM(); g.ref = g.ref || 'APP-261110-4207'; if (!g.myinfo) g.myinfo = RO.myinfoFor(st); }
      g.status = 'approved'; g.approvedAt = Date.now(); g.approvedHM = EM.nowHM();
    });
    EM.push({ title: 'EasyMove', body: "You're approved, " + ((s.signup.myinfo && s.signup.myinfo.name.split(' ')[0]) || s.rider.first) + '. You can go online and accept jobs now.', href: '/signup/status', time: 'now' });
    if (!/signup\/status/.test(location.hash)) EM.go('/signup/status');
  }
  EM.demoAction({ label: 'Approve this application (ops)', sub: 'O09 · the ops team approves the new rider', icon: 'badge-check', run: approve });

  function Step({ state, title, sub, pill, last }) {
    const dot = state === 'done'
      ? html`<span style="width:24px;height:24px;flex:none;border-radius:999px;background:#1E7F4F;color:#fff;display:flex;align-items:center;justify-content:center">${EM.icon('check', 14, { stroke: 3 })}</span>`
      : state === 'current'
        ? html`<span style="width:24px;height:24px;flex:none;box-sizing:border-box;border-radius:999px;border:2.5px solid #8A5300;background:#FFF4E0;display:flex;align-items:center;justify-content:center"><span class="pulse" style="width:8px;height:8px;border-radius:999px;background:#8A5300"></span></span>`
        : html`<span style="width:24px;height:24px;flex:none;box-sizing:border-box;border-radius:999px;border:2px solid #E0E0E0;background:#F2F2F2"></span>`;
    return html`<li style="display:flex;gap:14px">
      <span style="width:24px;flex:none;display:flex;flex-direction:column;align-items:center">${dot}${!last && html`<span style=${'flex:1;width:2px;min-height:16px;margin:4px 0;border-radius:999px;background:' + (state === 'done' ? '#1E7F4F' : '#E0E0E0')}></span>`}</span>
      <span style=${'flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:2px 0 ' + (last ? '0' : '18px')}>
        <span style=${'font-size:15px;line-height:20px;font-weight:600;' + (state === 'todo' ? 'color:#616161' : '')}><span class="sr-only">${state === 'done' ? 'Done: ' : state === 'current' ? 'Current step: ' : 'Upcoming: '}</span>${title}</span>
        ${pill}
        <span class="tiny muted" style="font-weight:500">${sub}</span>
      </span>
    </li>`;
  }

  function Status() {
    const s = EM.useStore();
    const sg = s.signup;
    EM.useNow(1000);
    const elapsed = sg.submittedAt ? Date.now() - sg.submittedAt : 0;
    const approved = sg.status === 'approved';
    const docsDone = approved || elapsed >= DOCS_MS;
    const prevDocs = useRef(docsDone);
    useEffect(() => {
      if (sg.status === 'submitted' && docsDone && !prevDocs.current) EM.toast('Documents verified', { sub: 'Myinfo, licence, vehicle and insurance checked' });
      prevDocs.current = docsDone;
    }, [docsDone]);
    const name = (sg.myinfo && sg.myinfo.name) || s.rider.name;
    const v = EM.vehicle(sg.vehicleId || 'cov9');

    if (sg.status === 'draft') {
      const step = RO.resumeStep(sg);
      return html`<${EM.Screen} title="Application" back="/welcome" footer=${html`<a class="btn btn-primary btn-block" href=${'#' + RO.resumePath(sg)}>Continue application</a>`}>
        <div class="col gap-16">
          <div class="col center gap-8 center-t" style="padding-top:8px">
            <span style="width:64px;height:64px;border-radius:999px;background:var(--neutral-bg);color:var(--ink-soft);display:flex;align-items:center;justify-content:center">${EM.icon('file-clock', 30)}</span>
            <h2 class="title" style="margin-top:8px">Your application isn't sent yet</h2>
            <p class="body muted">Finish the steps below and sign the agreement to send it for review.</p>
          </div>
          <section class="m-card"><ol style="list-style:none;margin:0;padding:0">${RO.SIGNUP_STEPS.map((st, i) => h(Step, { key: st.n, state: st.done(sg) ? 'done' : step && step.n === st.n ? 'current' : 'todo', title: st.label, sub: st.done(sg) ? 'Done' : step && step.n === st.n ? 'Next step' : 'Step ' + st.n + ' of 7', last: i === RO.SIGNUP_STEPS.length - 1 }))}</ol></section>
        </div>
      </${EM.Screen}>`;
    }

    const steps = [
      { title: 'Submitted', sub: "We've received your details and documents." + (sg.submittedHM ? ' ' + EM.TODAY_LABEL.replace(', 2026', '') + ', ' + sg.submittedHM : ''), state: 'done' },
      { title: docsDone ? 'Documents verified' : 'Checking documents', sub: 'Myinfo, licence, vehicle and insurance checked.', state: docsDone ? 'done' : 'current', pill: !docsDone && h(EM.Pill, { tone: 'warn', live: true }, 'A few seconds') },
      { title: approved ? 'Background check passed' : 'Review in progress', sub: approved ? 'Driving record and safety history checked.' : docsDone ? 'Our team is checking your application.' : 'Driving record and safety history.', state: approved ? 'done' : docsDone ? 'current' : 'todo', pill: docsDone && !approved && h(EM.Pill, { tone: 'warn' }, 'About 1 working day') },
      { title: 'Approved', sub: approved ? 'Approved at ' + (sg.approvedHM || EM.nowHM()) + '. You can go online and accept jobs.' : 'You can go online and accept jobs.', state: approved ? 'done' : 'todo' },
    ];

    const footer = approved
      ? html`<button type="button" class="btn btn-primary btn-block" onClick=${() => { EM.toast('Welcome to EasyMove, ' + name.split(' ')[0], { sub: 'Go online when you are ready for jobs' }); EM.go('/home'); }}>${EM.icon('truck', 20)}Start driving</button>`
      : html`<a class="btn btn-primary btn-block" href="#/home">Go to home</a>`;

    return html`<${EM.Screen} title="Application" sub=${sg.ref || null} back="/signup/agreement" footer=${footer}>
      <div class="col gap-16">
        <div class="col center gap-8 center-t" style="padding-top:8px">
          <span style=${'width:64px;height:64px;border-radius:999px;display:flex;align-items:center;justify-content:center;' + (approved ? 'background:var(--ok-bg);color:var(--ok)' : 'background:var(--warn-bg);color:var(--warn)')}>${EM.icon(approved ? 'badge-check' : 'hourglass', 30)}</span>
          <h2 class="title" style="margin-top:8px">${approved ? "You're approved, " + name.split(' ')[0] : "We're reviewing your application"}</h2>
          <p class="body muted">${approved ? 'Welcome to EasyMove. Your account is ready for jobs.' : 'This usually takes about 1 working day.'}</p>
        </div>
        <section class="m-card" aria-labelledby="o09-progress" style="padding:16px">
          <h3 id="o09-progress" class="sora" style="margin:0 0 14px;font-weight:600;font-size:15px;line-height:20px">Application progress</h3>
          <ol style="list-style:none;margin:0;padding:0">${steps.map((st, i) => h(Step, Object.assign({ key: i, last: i === steps.length - 1 }, st)))}</ol>
        </section>
        <section class="m-card col gap-10" aria-label="Application summary">
          <div class="row gap-12">
            <img src=${EM.vehicleImg(v.id)} alt="" style="width:64px;height:42px;object-fit:contain" />
            <span class="grow col gap-2"><b class="small">${name}</b><span class="tiny muted">${v.full}${sg.vehicle.plate ? ' · ' + sg.vehicle.plate : ''}</span></span>
            ${h(EM.Status, { s: approved ? 'Approved' : 'In review' })}
          </div>
          <div class="row between tiny muted" style="padding-top:10px;border-top:1px solid var(--line-soft)"><span>Payout</span><span style="color:var(--ink)">${sg.payout.method === 'bank' && sg.payout.bank ? RO.bank(sg.payout.bank).name + ' ' + RO.maskAcct(sg.payout.acct) : 'PayNow ' + (sg.phone || s.rider.phone)}</span></div>
        </section>
        ${approved ? h(EM.Note, { tone: 'ok', title: 'Before your first job' }, "Do a quick face check when you go online. Keep your documents up to date in Me > Documents.")
          : h(EM.Note, { tone: 'info' }, "You'll see jobs once approved. We'll tell you by SMS and in the app.")}
        ${!approved && html`<button type="button" class="btn btn-ghost btn-sm" style="align-self:center" onClick=${() => RO.info('Contact rider support', ['Questions about your application? Our rider support team is here from 08:00 to 22:00 every day.', html`<div class="list"><div class="list-row"><span class="ico">${EM.icon('phone', 18)}</span><span class="col"><b class="small">+65 6018 2400</b><span class="tiny muted">Rider support hotline</span></span></div><div class="list-row"><span class="ico">${EM.icon('mail', 18)}</span><span class="col"><b class="small">riders@easymove.com</b><span class="tiny muted">Include your reference ${sg.ref || ''}</span></span></div></div>`])}>${EM.icon('headset', 16)}Questions? Contact rider support</button>`}
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/signup/status', Status, { code: 'O09', title: 'Application status', flow: 'join' });
})();
