/* T02 · Arrived, waiting — automatic waiting timer (10 free minutes, then billable), extra charge, start loading. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html } = EM;
  const RD = window.RD;
  const RJ = window.RJ;
  const fmt = EM.fmt;

  function Arrived({ params }) {
    const id = params.id;
    const t = RJ.useTrip(id, 'arrived');
    const job = RD.job(id);
    EM.useNow(1000);
    const secs = RJ.waitSecs(t);
    const running = !!t.waitStart && !t.waitEnd;
    const free = Math.min(secs, RJ.FREE_WAIT);
    const paid = Math.max(0, secs - RJ.FREE_WAIT);
    const fee = RJ.waitFee(secs);
    const wx = (t.extras || []).find((x) => x.type === 'waiting');
    const arrived = t.arrivedAt || RJ.TIMES.arrived;
    const freeUntil = fmt.hm(fmt.toMins(arrived) + 10);
    const scale = Math.max(900, secs + 90);
    const c = RJ.contactOf(job);

    let feeNote;
    if (wx && wx.status === 'approved') feeNote = html`<div class="note ok">${EM.icon('circle-check', 18)}<span class="grow"><b>Waiting fee ${fmt.money(wx.amount, { sign: true })} approved</b> by ${wx.by} · ${wx.approvedAt}</span></div>`;
    else if (wx) feeNote = html`<div class="note info">${EM.icon('loader-circle', 18, { class: 'spin' })}<span class="grow"><b>Waiting fee ${fmt.money(wx.amount, { sign: true })} sent ${wx.sentAt}</b> · waiting for Kopi Lane to approve</span></div>`;
    else if (fee > 0) feeNote = html`<a class="note warn" href=${'#/trip/' + id + '/extra?type=waiting'} style="text-decoration:none">${EM.icon('clock', 18)}<span class="grow"><b>Waiting fee ${fmt.money(fee, { sign: true })} can be requested</b></span>${EM.icon('chevron-right', 18)}</a>`;
    else feeNote = html`<div class="note neutral">${EM.icon('clock', 18)}<span>Free waiting until <b>${freeUntil}</b>. After that, ${fmt.money(RJ.WAIT_RATE)} per minute can be requested.</span></div>`;

    const footer = html`<div class="row gap-12">
      <a class="btn btn-secondary" style="flex:1;padding:0 10px" href=${'#/trip/' + id + '/extra' + (fee > 0 && !wx ? '?type=waiting' : '')}>Request extra charge</a>
      <button type="button" class="btn btn-primary" style="flex:1" onClick=${() => EM.go(RJ.startLoading())}>Start loading</button>
    </div>`;

    return html`<${EM.Screen} title="At pickup" back=${'/trip/' + id + '/pickup'} right=${html`<${RJ.Sos} />`} footer=${footer}>
      <div class="col gap-12">
        <div class="row between gap-8">
          <span class=${'pill ' + (running ? 'warn live' : 'info')}>${running ? 'Waiting at pickup' : 'Loading'}</span>
          <span class="small muted">Arrived <b style="color:var(--ink)">${arrived}</b> · ${id}</span>
        </div>

        <div class="m-card col gap-12" role="timer" aria-label="Waiting timer">
          <div class="row-t between gap-8">
            <div class="col gap-2"><span class="label muted">Waiting time</span><span class="sora tnum" style="font-size:56px;line-height:60px;font-weight:800;letter-spacing:-0.03em">${fmt.mmss(secs)}</span></div>
            <div class="col gap-2" style="align-items:flex-end;padding-top:24px"><span class="small muted">Free until</span><b class="sora" style="font-size:17px">${freeUntil}</b></div>
          </div>
          <div class="row" style="height:10px;border-radius:999px;background:#EFEFEF;overflow:hidden;gap:2px" aria-label=${fmt.mmss(free) + ' of free waiting used, then ' + fmt.mmss(paid) + ' of paid waiting'}>
            <span style=${'height:100%;background:#212121;border-radius:999px;width:' + (free / scale) * 100 + '%;transition:width 1s linear'}></span>
            ${paid > 0 && html`<span style=${'height:100%;background:#9C6100;border-radius:999px;width:' + (paid / scale) * 100 + '%;transition:width 1s linear'}></span>`}
          </div>
          <div class="row between tiny strong">
            <span class="row gap-6"><i style="width:8px;height:8px;border-radius:2px;background:#212121"></i>${secs >= RJ.FREE_WAIT ? '10 min free' : fmt.mmss(RJ.FREE_WAIT - secs) + ' free left'}</span>
            ${paid > 0 ? html`<span class="row gap-6" style="color:#8A5300"><i style="width:8px;height:8px;border-radius:2px;background:#9C6100"></i>${fmt.mmss(paid)} paid waiting</span>` : html`<span class="muted">Then ${fmt.money(RJ.WAIT_RATE)} / min</span>`}
          </div>
          <div class="row between gap-8" style="padding-top:10px;border-top:1px solid var(--line-soft)">
            <span class="tiny muted">${running ? 'Timer started automatically when you arrived.' : 'Timer stopped when loading started.'}</span>
            ${running && html`<button type="button" class="btn btn-ghost btn-xs" title="Demo control: skip ahead 5 minutes" style="border:1px dashed var(--line);color:var(--ink-soft)" onClick=${() => RJ.fastForward(secs + 300)}>${EM.icon('fast-forward', 14)}Demo +5 min</button>`}
          </div>
        </div>

        ${feeNote}

        <div class="m-card col gap-12">
          <div class="row-t gap-12">
            <i style="width:12px;height:12px;border-radius:999px;border:2.5px solid #EB2127;flex:none;margin-top:5px"></i>
            <div class="col gap-2"><b class="h3" style="font-size:16px">${job.pickup.name} · Loading bay B</b><span class="tiny muted">${job.pickup.address}</span></div>
          </div>
          <div class="divider"></div>
          <${RJ.Contact} c=${c} />
        </div>

        <div class="m-card col gap-4" style="padding:12px 16px"><span class="tiny strong muted">Note from Kopi Lane</span><span class="body">${job.notes}</span></div>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/trip/:id/arrived', Arrived, { code: 'T02', title: 'Arrived, waiting', flow: 'trip', demo: '/trip/EM-482913/arrived' });
})();
