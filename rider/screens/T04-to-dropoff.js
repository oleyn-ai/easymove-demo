/* T04 · To drop-off (stop n of 2) — route progress on EM.geo.GOLDEN, next stop card, stop list, arrived / can't deliver. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useMemo } = EM;
  const RD = window.RD;
  const RJ = window.RJ;
  const fmt = EM.fmt;

  const LEGS = {
    1: [[0, 'arrow-up', 'Continue on the PIE towards the city'], [0.3, 'corner-up-left', 'Keep left onto the CTE towards Ayer Rajah'], [0.62, 'corner-up-right', 'Exit onto Fullerton Road'], [0.84, 'corner-up-left', 'Turn left onto Battery Road'], [0.93, 'map-pin', 'Raffles Place outlet · building loading bay']],
    2: [[0, 'corner-up-right', 'Turn right onto Robinson Road'], [0.38, 'arrow-up', 'Continue onto Anson Road'], [0.74, 'corner-up-left', 'Turn left onto Wallich Street'], [0.93, 'map-pin', 'Tanjong Pagar outlet · basement B1']],
  };
  const NOTES = { 1: ['building-2', "CBD drop-off. Use the building's loading bay. Call Jason on arrival."], 2: ['key-round', 'OTP handover. Ask Mei Ling for the 4-digit code from her SMS.'] };

  function ToDrop({ params }) {
    const id = params.id;
    const n = Math.max(1, Math.min(2, Number(params.n) || 1));
    const t = RJ.useTrip(id, 'stop', n);
    const job = RD.job(id);
    const stop = job.stops[n - 1];
    EM.useNow(500);
    const G = EM.geo.GOLDEN; const S1 = EM.geo.GOLDEN_STOP1;
    const frac = useMemo(() => { const c = [0]; for (let i = 1; i < G.length; i++) c.push(c[i - 1] + Math.hypot(G[i][0] - G[i - 1][0], G[i][1] - G[i - 1][1])); return c[S1] / c[c.length - 1]; }, []);
    const [a, b] = n === 1 ? [0, frac] : [frac, 1];
    const st = t.stops[n];
    const done = !!(st && /delivered|failed/.test(st.status));
    const here = t.stage === 'proof' && t.stop === n;
    const driving = t.stage === 'stop' && t.stop === n;
    const p = done || here || t.stop > n ? 1 : driving ? EM.clamp((Date.now() - (t.legStart || Date.now())) / RJ.LEG_MS, 0, 1) : 0;
    const T = a + (b - a) * p;
    const near = p >= 0.92;
    const at = EM.geo.lerp(G, T);
    const kmLeft = job.km * (1 - T);
    const legKm = job.km * (b - a);
    const steps = LEGS[n];
    const si = steps.reduce((acc, s0, i) => (p >= s0[0] ? i : acc), 0);
    const toNext = si < steps.length - 1 ? (steps[si + 1][0] - p) * legKm * 1000 : 0;
    const dist = si === steps.length - 1 ? 'Arriving' : toNext >= 1000 ? fmt.km(toNext / 1000) : Math.max(10, Math.round(toNext / 50) * 50) + ' m';
    const eta = RJ.TIMES['eta' + n];
    const c = RJ.contactOf(job, n);
    const prev = n > 1 ? t.stops[n - 1] : null;

    const stopRow = (s0) => {
      const ss = t.stops[s0.n];
      const sd = ss && ss.status === 'delivered'; const sf = ss && ss.status === 'failed';
      const cur = s0.n === n;
      return html`<div key=${s0.n} class="row-t gap-12" style=${cur ? '' : 'opacity:.75'}>
        <span class="row center none" style=${'width:22px;height:22px;border-radius:999px;color:#fff;font-size:12px;font-weight:700;margin-top:1px;background:' + (sd ? '#212121' : sf ? '#9E9E9E' : '#EB2127')}>${sd ? EM.icon('check', 13, { stroke: 3 }) : s0.n}</span>
        <div class="col gap-2 grow" style="min-width:0"><b class=${cur ? 'h3' : 'small strong'} style=${cur ? 'font-size:16px' : ''}>${s0.name}</b>
          <span class="tiny muted">${s0.address.split(', Singapore')[0]} · ${sd ? 'Delivered ' + ss.at : sf ? 'Failed ' + ss.at : 'ETA '}${!sd && !sf ? html`<b style="color:var(--ink)">${RJ.TIMES['eta' + s0.n]}</b>` : ''}</span></div>
      </div>`;
    };

    const footer = done
      ? html`<a class="btn btn-primary btn-block" href=${'#' + RD.tripHref(t)}>${EM.icon('arrow-right', 20)}Continue the job</a>`
      : here
        ? html`<a class="btn btn-primary btn-block" href=${'#/trip/' + id + '/stop/' + n + '/proof'}>${EM.icon('clipboard-check', 20)}Continue to proof of delivery</a>`
        : html`<button type="button" class="btn btn-primary btn-block" disabled=${!near} onClick=${() => EM.go(RJ.arriveStop(n))}>${EM.icon('map-pin', 20)}Arrived at ${stop.area}</button>
          <a class="btn btn-link btn-sm" style="align-self:center;min-height:24px" href=${'#/trip/' + id + '/stop/' + n + '/failed'}>Can't deliver to this stop?</a>`;

    return html`<${EM.Screen} header=${null} pad=${false} footer=${footer} bodyStyle="display:flex;flex-direction:column;overflow:hidden">
      <div style="position:relative;flex:1;min-height:200px">
        <${EM.Map} height="100%" fit=${n === 1 ? [G[0], G[S1], G[G.length - 1]] : [G[S1 - 3], G[S1], G[G.length - 1]]} pad=${{ t: 150, r: 54, b: 40, l: 54 }}
          routes=${[{ pts: G, progress: T }]}
          pins=${[{ at: G[0], type: 'pickup', done: true, id: 'pk' }, { at: G[S1], type: 'drop', n: 1, done: !!(t.stops[1] && t.stops[1].status === 'delivered'), id: 'd1', label: n === 1 && p < 0.7 ? 'Raffles Place' : null }, { at: G[G.length - 1], type: 'drop', n: 2, id: 'd2', label: null }, { at, type: 'rider', id: 'me', pulse: !near }]}
          ariaLabel=${'Map: your route to stop ' + n + ', ' + stop.name + '.'} />
        <${RJ.MapBar} onBack=${() => RJ.jobSheet(job)} label=${'Stop ' + n + ' of ' + job.stops.length} value=${'ETA ' + eta} />
        <${RJ.TurnCard} icon=${steps[si][1]} dist=${dist} text=${steps[si][2]} />
      </div>
      <${RJ.Sheet}>
        <div class="row between gap-8">
          <span class="pill info live">${prev ? 'Stop 1 ' + (prev.status === 'failed' ? 'reported' : 'delivered') + ' · on the way' : 'Picked up · on the way'}</span>
          <span class="small muted nowrap"><b style="color:var(--ink)">${fmt.km(kmLeft)}</b> left</span>
        </div>
        <div class="col gap-12">${job.stops.map(stopRow)}</div>
        <div class="divider"></div>
        <${RJ.Contact} c=${c} />
        <div class="row gap-10 small" style="padding:10px 12px;border-radius:12px;background:var(--paper-alt)">${EM.icon(NOTES[n][0], 18)}<span>${NOTES[n][1]}</span></div>
      </${RJ.Sheet}>
    </${EM.Screen}>`;
  }

  EM.screen('/trip/:id/stop/:n', ToDrop, { code: 'T04', title: 'To drop-off', flow: 'trip', demo: '/trip/EM-482913/stop/1' });
})();
