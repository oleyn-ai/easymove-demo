/* T08 · Job complete — payout breakdown (spec values), proof summary, rate the merchant, next job, back online / go offline. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h } = EM;
  const RD = window.RD;
  const RJ = window.RJ;
  const fmt = EM.fmt;

  const GOOD = ['Clear notes', 'Ready on time', 'Helpful staff', 'Easy loading bay'];
  const BAD = ['Goods not ready', 'Long wait', 'Hard to find', 'Poor packing'];

  function JobComplete({ params }) {
    const s = EM.useStore();
    const id = params.id;
    const job = RD.job(id);
    const lt = s.lastTrip && s.lastTrip.id === id ? s.lastTrip : null;
    const extras = lt ? lt.extras.filter((x) => x.status === 'approved') : id === RJ.GOLDEN ? [RJ.waitingExtra(id, 'approved')] : [];
    const gross = RJ.fare(job, extras);
    const e = RD.earn(gross);
    const at = lt ? lt.completedAt : RJ.TIMES.completed;
    const stops = lt ? lt.stops : { 1: Object.assign({ status: 'delivered', at: RJ.TIMES.stop1 }, RJ.samplePod(1)), 2: Object.assign({ status: 'delivered', at: RJ.TIMES.stop2 }, RJ.samplePod(2)) };
    const rating = lt ? lt.rating || 0 : 0;
    const tags = lt ? lt.compliments || [] : [];
    const rate = (v) => {
      if (!lt) { EM.toast('Thanks for rating Kopi Lane', { tone: 'info' }); return; }
      EM.set((st) => { st.lastTrip.rating = v; st.lastTrip.compliments = []; });
    };
    const tog = (tg) => EM.set((st) => { if (!st.lastTrip) return; const c = st.lastTrip.compliments || (st.lastTrip.compliments = []); const k = c.indexOf(tg); if (k >= 0) c.splice(k, 1); else c.push(tg); });
    const next = (s.board || []).filter((j) => j.day === 'Today' && !j.reserved && RJ.matches(j, RJ.filters(s))).sort((a, b) => a.start.localeCompare(b.start))[0];
    const failed = Object.keys(stops).filter((k) => stops[k].status === 'failed').length;

    const online = () => { if (!EM.state().rider.online) RJ.goOnline(); if (rating) EM.toast('Rating sent to Kopi Lane', { sub: rating + ' stars' + (tags.length ? ' · ' + tags.join(', ') : '') }); EM.go('/online'); };
    const offline = async () => {
      const ok = await EM.confirm({ title: 'Go offline?', message: "You'll stop getting job offers. Today's earnings stay in your wallet and are paid on Wed, 18 Nov.", confirmLabel: 'Go offline', confirmKind: 'dark' });
      if (!ok) return;
      if (EM.state().rider.online) RJ.goOffline();
      EM.go('/home');
      EM.toast("You're offline", { tone: 'info', sub: 'Online ' + fmt.dur(RJ.todayMins()) + ' today · ' + fmt.money(EM.sum(RD.weekJobs(), (j) => j.payout)) + ' this week' });
    };
    const footer = html`<div class="row gap-12">
      <button type="button" class="btn btn-secondary" style="flex:1" onClick=${offline}>Go offline</button>
      <button type="button" class="btn btn-primary" style="flex:1.6" onClick=${online}>${EM.icon('radio', 20)}Back online</button>
    </div>`;

    return html`<${EM.Screen} title="Job done" back="/online" right=${html`<${RJ.Sos} />`} footer=${footer}>
      <div class="col gap-12">
        <div class="row gap-14" style="gap:14px">
          <span class="row center none" style="width:52px;height:52px;border-radius:999px;background:#1E7F4F;color:#fff">${EM.icon('check', 28, { stroke: 3 })}</span>
          <div class="col gap-2"><b class="sora" style="font-size:24px;line-height:30px;font-weight:700">Job done</b><span class="small muted">${id} · completed ${at}</span><span class="tiny muted">${job.stops.length} stops · ${fmt.km(job.km)} · ${job.merchant.replace(' Pte Ltd', '')}</span></div>
        </div>

        <div class="m-card col gap-12">
          <div class="row between" style="align-items:flex-end"><span class="h3">Your payout</span><span class="sora" style="font-size:36px;line-height:40px;font-weight:800;color:#C4181E;letter-spacing:-0.03em">${fmt.money(e.payout)}</span></div>
          <${EM.Summary} rows=${[
            ['Fare (incl. helper and extra stop)', fmt.money(job.fare)],
          ].concat(extras.map((x) => [x.type === 'waiting' ? 'Waiting fee' : x.label, fmt.money(x.amount, { sign: true })])).concat([
            html`<div class="srow sub"><span>Gross fare</span><span>${fmt.money(gross)}</span></div>`,
            ['Commission 16%', fmt.money(-e.commission)],
            html`<div class="srow sub"><span>Gross earnings</span><span>${fmt.money(e.earnings)}</span></div>`,
            html`<div class="col gap-2"><div class="srow"><span>CPF worker share 13%</span><span>${fmt.money(-e.cpf)}</span></div><span class="tiny muted">On net earnings of ${fmt.money(e.net)}, after the 60% fixed expense deduction</span></div>`,
          ])} total=${['Payout for this job', fmt.money(e.payout)]} />
          <div class="row between gap-8"><span class="tiny muted">Paid on Wed, 18 Nov with this week's payout.</span><a class="btn btn-link btn-sm" href="#/earnings">View earnings</a></div>
        </div>

        <div class="m-card col gap-8">
          <b class="h3">Proof sent to Kopi Lane</b>
          ${job.stops.map((st) => { const x = stops[st.n] || {}; const f = x.status === 'failed'; return html`<div key=${st.n} class="row gap-10 small">
            <span class=${f ? 't-warn' : 't-ok'}>${EM.icon(f ? 'triangle-alert' : 'circle-check', 16)}</span>
            <span class="grow col gap-2"><span class="strong">Stop ${st.n} · ${st.name}</span><span class="tiny muted">${f ? 'Failed ' + (x.at || '') + ' · ' + (x.outcomeLabel || '') : (x.pod === 'otp' ? 'Handover code verified' : 'Signed by ' + (x.name || st.recipient)) + ' · ' + (x.at || '') + ' · photo attached'}</span></span></div>`; })}
          ${failed > 0 && html`<span class="tiny muted">Return fee added because ${fmt.plural(failed, 'stop')} could not be delivered.</span>`}
        </div>

        <div class="m-card col gap-10">
          <b class="h3">Rate Kopi Lane</b>
          ${h(EM.Stars, { value: rating, onChange: rate, size: 32 })}
          ${rating > 0 ? html`<div class="chips">${(rating >= 4 ? GOOD : BAD).map((g) => h(EM.Chip, { key: g, sm: true, on: tags.includes(g), onClick: () => tog(g) }, g))}</div>
            <span class="tiny muted">Kopi Lane sees an average of rider ratings, never your name.</span>`
          : html`<span class="tiny muted">How was the pickup and the drop-offs? Your rating is anonymous.</span>`}
        </div>

        ${next && html`<a class="m-card row gap-12" href=${'#/board?job=' + next.id} style="color:inherit">
          <div class="grow col gap-2"><span class="tiny muted">Next job near you</span><b class="h3">${next.from.name} → ${next.to.name}</b><span class="small muted">Scheduled ${next.start} · You earn ≈ <b class="price" style="font-size:15px">${fmt.money(RD.earn(next.fare).payout)}</b></span></div>
          <span class="row gap-4 small strong" style="color:var(--red-deep)">View${EM.icon('chevron-right', 18)}</span>
        </a>`}
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/trip/:id/complete', JobComplete, { code: 'T08', title: 'Job complete', flow: 'trip', demo: '/trip/EM-482913/complete' });
})();
