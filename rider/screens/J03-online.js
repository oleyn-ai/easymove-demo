/* J03 · Online, waiting — demand map, online timer, filter chips, incoming offer card, Go offline. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useEffect } = EM;
  const RD = window.RD;
  const RJ = window.RJ;
  const fmt = EM.fmt;

  const ZONES = [
    { center: 'Tai Seng', km: 0.62, level: 'high', label: 'Tai Seng', sub: 'High demand', info: '9 offers in the last 15 min' },
    { center: 'Paya Lebar', km: 0.5, level: 'busy', label: 'Paya Lebar', sub: 'Busy', info: '4 offers in the last 15 min' },
    { center: 'Ubi', km: 0.48, level: 'busy', label: 'Ubi', sub: 'Busy', info: '3 offers in the last 15 min' },
  ];

  function Online() {
    const s = EM.useStore();
    const r = s.rider;
    const f = RJ.filters(s);
    EM.useNow(1000);
    useEffect(() => { if (!EM.state().rider.online) RJ.goOnline(); }, []);

    const pending = RJ.pendingOffer(s);
    const pjob = pending ? RD.job(pending.job) : null;
    const left = pending ? RJ.offerLeft(pending, s) : 0;
    const canAuto = r.online && !s.trip && !pending && !RJ.goldenDone(s);
    EM.useTimeout(() => { const st = EM.state(); if (st.rider.online && !st.trip && !RJ.pendingOffer(st) && !RJ.goldenDone(st)) RJ.sendOffer(RJ.GOLDEN); }, canAuto ? 6000 : null);

    const v = EM.vehicle(r.vehicle.type);
    const today = RJ.board(s, 'Today').shown.length;
    const tomorrow = RJ.board(s, 'Tomorrow').shown.length;
    const todayJobs = (s.history || []).filter((j) => j.date === EM.TODAY);

    const offline = async () => {
      if (s.trip) { EM.toast('Finish the current job first', { tone: 'warn', sub: 'You can go offline after ' + s.trip.id + ' is complete.' }); return; }
      const ok = await EM.confirm({ title: 'Go offline?', message: "You'll stop getting job offers. Jobs you reserved on the job board stay booked.", confirmLabel: 'Go offline', confirmKind: 'dark' });
      if (!ok) return;
      RJ.goOffline();
      EM.go('/home');
      EM.toast("You're offline", { tone: 'info', sub: 'Online ' + fmt.dur(RJ.todayMins()) + ' today' });
    };

    const header = html`<header class="scr-top" style="min-height:68px;padding:8px 12px 8px 18px;gap:10px">
      <span class="live-dot pulse" aria-hidden="true"></span>
      <div class="grow col gap-2" style="min-width:0"><b class="sora nowrap" style="font-size:19px;line-height:25px">You're online · ${fmt.dur(RJ.todayMins(s))}</b><span class="tiny muted ellipsis">${v.groupName} ${v.name.split(' · ')[0]} · ${r.vehicle.plate}</span></div>
      <button type="button" class="btn btn-secondary" onClick=${offline}>Go offline</button>
    </header>`;

    const legend = html`<div class="col gap-4" style="position:absolute;right:12px;bottom:34px;z-index:2;background:#fff;border-radius:12px;box-shadow:var(--sh-marker);padding:8px 12px">
      <span class="micro strong muted">Demand now</span>
      <span class="row gap-6 tiny strong"><i style="width:14px;height:12px;border-radius:3px;background:rgba(235,33,39,.22);border:1.5px solid #EB2127"></i>High</span>
      <span class="row gap-6 tiny strong"><i style="width:14px;height:12px;border-radius:3px;background:rgba(235,33,39,.1);border:1.5px dashed #EB2127"></i>Busy</span>
    </div>`;

    let panel;
    if (s.trip) {
      const tj = RD.job(s.trip.id);
      panel = html`<div class="col gap-4"><b class="sora" style="font-size:18px">You're on a job</b><span class="small muted">New offers pause until ${s.trip.id} is complete.</span></div>
        <a class="row gap-12" href=${'#' + RD.tripHref(s.trip)} style="background:#212121;color:#fff;border-radius:14px;padding:12px 14px">
          <span class="row center none" style="width:44px;height:44px;border-radius:999px;background:#fff;color:#212121">${EM.icon('truck', 22)}</span>
          <span class="grow col gap-2"><b class="h3">${s.trip.id} · ${tj.merchant.replace(' Pte Ltd', '')}</b><span class="small" style="color:rgba(255,255,255,.8)">Continue the job</span></span>${EM.icon('chevron-right', 22)}
        </a>`;
    } else {
      panel = html`<div class="col gap-2"><b class="sora" style="font-size:18px;line-height:24px">Looking for jobs near you</b><span class="small muted">Offers follow your saved filters. You'll hear an alert.</span></div>
        ${pending ? html`<a class="row gap-12 anim-in" href=${'#/offer/' + pending.job} style="background:#EB2127;color:#fff;border-radius:14px;padding:12px 14px">
            <span class="row center none" style="width:44px;height:44px;border-radius:999px;background:#fff;color:#EB2127">${EM.icon('bell-ring', 22)}</span>
            <span class="grow col gap-2" style="min-width:0"><b class="sora" style="font-size:17px;line-height:22px">New job offer</b><span class="small" style="color:rgba(255,255,255,.94)">You earn ≈ <b>${fmt.money(RD.earn(pjob.fare).payout)}</b> · ${pjob.pickup.area}</span></span>
            <b class="sora nowrap" style="font-size:20px">${left} s</b>${EM.icon('chevron-right', 22)}
          </a>`
        : html`<div class="row gap-12" style="padding:12px 14px;border-radius:14px;background:var(--paper-alt)">
            <span class="row center none" style="position:relative;width:44px;height:44px;border-radius:999px;background:#fff;color:#EB2127"><span class="ripple" style="inset:6px"></span>${EM.icon('radar', 22)}</span>
            <span class="grow col gap-2"><b class="h3">Searching nearby</b><span class="tiny muted">${RJ.goldenDone(s) ? fmt.plural(todayJobs.length, 'job') + ' done today · Tai Seng is still busy' : 'Tai Seng is busy right now · offers usually arrive within minutes'}</span></span>
          </div>`}
        <a class="row gap-12" href="#/board" style="color:inherit;padding:10px 2px 2px;border-top:1px solid var(--line-soft)">
          <span class="none" style="color:var(--ink)">${EM.icon('calendar-days', 22)}</span>
          <span class="grow col gap-2"><b class="h3">Job board</b><span class="tiny muted">${fmt.plural(today, 'scheduled job')} today · ${tomorrow} tomorrow</span></span>
          ${EM.icon('chevron-right', 20, { color: '#616161' })}
        </a>`;
    }

    return html`<${EM.Screen} header=${header} tab="jobs" pad=${false} bodyStyle="display:flex;flex-direction:column;overflow:hidden">
      <div style="position:relative;flex:1;min-height:200px">
        <${EM.Map} height="100%" fit=${{ center: [1.3285, 103.8885], km: 3.2 }} pad=${{ t: 60, r: 16, b: 30, l: 16 }}
          zones=${ZONES.map((z) => Object.assign({}, z, { onClick: () => EM.toast(z.label + ' · ' + z.sub.toLowerCase(), { tone: 'info', sub: z.info }) }))}
          pins=${[{ at: RJ.START, type: 'rider', id: 'me' }]} ariaLabel="Map of demand near you: high demand in Tai Seng, busy in Paya Lebar and Ubi." />
        <div class="row gap-8" style="position:absolute;left:12px;right:0;top:12px;z-index:2">
          <a class="icon-btn round none" href="#/filters" aria-label="Edit job filters" style="background:#fff;box-shadow:var(--sh-marker);width:44px;height:44px">${EM.icon('sliders-horizontal', 20)}</a>
          <div class="chips scroll grow" style="padding:4px 12px 6px 2px">${h(RJ.FilterChips, { f, shadow: true })}</div>
        </div>
        ${legend}
      </div>
      <${RJ.Sheet}>${panel}</${RJ.Sheet}>
    </${EM.Screen}>`;
  }

  EM.screen('/online', Online, { code: 'J03', title: 'Online, waiting', flow: 'jobs' });
})();
