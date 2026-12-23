/* T01 · To pickup — navigation-style map, simulated drive, pickup card, masked call/chat, Waze/Google Maps, Arrived. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useMemo } = EM;
  const RD = window.RD;
  const RJ = window.RJ;
  const fmt = EM.fmt;

  /* [progress where the step starts, icon, street instruction] */
  const STEPS = [
    [0, 'corner-up-right', 'Turn right onto MacPherson Road'],
    [0.34, 'corner-up-left', 'Turn left onto Tai Seng Avenue'],
    [0.72, 'corner-up-right', 'Turn right onto Tai Seng Street'],
    [0.92, 'map-pin', 'Central Kitchen · loading bay B on your left'],
  ];

  function ToPickup({ params }) {
    const id = params.id;
    const t = RJ.useTrip(id, 'pickup');
    const job = RD.job(id);
    EM.useNow(500);
    const route = useMemo(() => EM.geo.route([RJ.START, 'Central Kitchen']), []);
    const driving = t.stage === 'pickup';
    const p = driving ? EM.clamp((Date.now() - t.driveStart) / RJ.DRIVE_MS, 0, 1) : 1;
    const near = p >= 0.92;
    const at = EM.geo.lerp(route, p);
    const kmLeft = job.pickupKm * (1 - p);
    const minsLeft = Math.max(0, Math.ceil(17 * (1 - p)));
    const si = STEPS.reduce((acc, st, i) => (p >= st[0] ? i : acc), 0);
    const step = STEPS[si];
    const toNext = si < STEPS.length - 1 ? (STEPS[si + 1][0] - p) * job.pickupKm * 1000 : 0;
    const dist = si === STEPS.length - 1 ? 'Arriving' : toNext >= 1000 ? fmt.km(toNext / 1000) : Math.max(10, Math.round(toNext / 10) * 10) + ' m';
    const c = RJ.contactOf(job);
    const openNav = (app) => EM.toast('Opening ' + app, { tone: 'info', sub: 'Route to 18 Tai Seng Street · come back here when you arrive' });

    const footer = driving
      ? html`<button type="button" class="btn btn-primary btn-block" disabled=${!near} onClick=${() => EM.go(RJ.arrive())}>${EM.icon('map-pin', 20)}Arrived at pickup</button>
        <span class="tiny muted center-t">${near ? "You're at Central Kitchen. The waiting timer starts when you tap Arrived." : 'Your arrival is checked by location. The waiting timer starts on its own.'}</span>`
      : html`<a class="btn btn-primary btn-block" href=${'#' + RD.tripHref(t)}>${EM.icon('arrow-right', 20)}Continue the job</a>`;

    return html`<${EM.Screen} header=${null} pad=${false} footer=${footer} bodyStyle="display:flex;flex-direction:column;overflow:hidden">
      <div style="position:relative;flex:1;min-height:220px">
        <${EM.Map} height="100%" fit=${[RJ.START, 'Central Kitchen']} pad=${{ t: 150, r: 60, b: 44, l: 60 }} minSpanKm=${1.6}
          routes=${[{ pts: route, progress: p }]}
          pins=${[{ at: 'Central Kitchen', type: 'pickup', label: 'Central Kitchen', id: 'ck' }, { at, type: 'rider', id: 'me', pulse: !near }]}
          ariaLabel=${'Map: your route to Central Kitchen on Tai Seng Street, ' + fmt.km(kmLeft) + ' away.'} />
        <${RJ.MapBar} onBack=${() => RJ.jobSheet(job)} label="Go to pickup" value=${'ETA ' + RJ.TIMES.arrived} />
        <${RJ.TurnCard} icon=${step[1]} dist=${dist} text=${step[2]} />
      </div>
      <${RJ.Sheet}>
        <div class="row between gap-8">
          ${near ? html`<span class="pill ok">At pickup</span>` : html`<span class="pill info live">En route to pickup</span>`}
          <span class="small muted nowrap"><b style="color:var(--ink)">${fmt.km(kmLeft)}</b> · ${minsLeft} min · ${id}</span>
        </div>
        <div class="row-t gap-12">
          <i style="width:12px;height:12px;border-radius:999px;border:2.5px solid #EB2127;flex:none;margin-top:5px"></i>
          <div class="col gap-2"><b class="h3" style="font-size:16px">${job.pickup.name} · Loading bay B</b><span class="tiny muted">${job.pickup.address}</span></div>
        </div>
        <div class="divider"></div>
        <${RJ.Contact} c=${c} />
        <div class="row gap-10">
          <button type="button" class="btn btn-secondary" style="flex:1" onClick=${() => openNav('Waze')}>${EM.icon('external-link', 18)}Open in Waze</button>
          <button type="button" class="btn btn-secondary" style="flex:1" onClick=${() => openNav('Google Maps')}>${EM.icon('external-link', 18)}Google Maps</button>
        </div>
      </${RJ.Sheet}>
    </${EM.Screen}>`;
  }

  EM.screen('/trip/:id/pickup', ToPickup, { code: 'T01', title: 'To pickup', flow: 'trip', demo: '/trip/EM-482913/pickup' });
})();
