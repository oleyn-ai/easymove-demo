/* P01 · Performance — quality score 96/100 with its inputs and how each is calculated (info sheets), trend chart,
   compliments, penalty ladder and recent events with "Appeal" on appealable ones → P02. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h } = EM;
  const RO = window.RO;
  const fmt = EM.fmt;

  /* Weighted parts of the quality score (6-month window). 96.4 rounds to 96. */
  const PARTS = [
    { key: 'completion', label: 'Completion rate', weight: 30, sub: 'Jobs completed of jobs accepted', val: (p) => fmt.pct(p.completion), pts: (p) => p.completion, bar: true,
      how: ['Jobs you completed ÷ jobs you accepted, over the last 6 months.', '478 of 486 accepted jobs were completed, which is 98.4%.', 'Cancellations with a valid reason and proof are left out, and so are jobs the merchant cancelled.'] },
    { key: 'onTime', label: 'On-time arrival', weight: 25, sub: 'Pickups and drop-offs on time', val: (p) => fmt.pct(p.onTime), pts: (p) => p.onTime, bar: true,
      how: ['Stops where you arrived within the time window ÷ all stops.', 'Delays caused by the merchant, road closures or extra waiting time you logged do not count against you.', 'There are no per-trip lateness fines.'] },
    { key: 'rating', label: 'Customer rating', weight: 25, sub: 'From 1,104 ratings', val: (p) => p.rating.toFixed(1), pts: (p) => (p.rating / 5) * 100,
      how: ['The average of the star ratings merchants and recipients gave you in the last 6 months.', 'A rating of 4.9 counts as 98 points out of 100.', 'Low ratings with a clear reason that is not your fault can be appealed.'] },
    { key: 'acceptance', label: 'Acceptance rate', weight: 10, sub: 'Offers accepted of offers received', val: (p) => fmt.pct(p.acceptance), pts: (p) => p.acceptance, bar: true,
      how: ['Offers you accepted ÷ offers you received while online.', '486 of 533 offers were accepted, which is 91.2%.', 'Offers outside your filters are never sent, so they never count. Offers that time out count as declined.'] },
    { key: 'cancels', label: 'Cancellations', weight: 10, sub: 'After accepting, last 6 months', val: (p) => String(p.cancels6m), pts: (p) => Math.max(0, 100 - 5 * p.cancels6m),
      how: ['Each cancellation after accepting takes 5 points off this part, so 2 cancellations score 90 out of 100.', 'Cancelling with a valid reason and proof carries no penalty. Appeal it and it is removed if upheld.'] },
  ];
  const label = (n) => (n >= 90 ? ['Excellent', 'ok'] : n >= 80 ? ['Good', 'ok'] : n >= 70 ? ['Fair', 'warn'] : ['Needs work', 'danger']);

  function partSheet(part, p) {
    RO.info(part.label, [
      html`<div class="row between" style="padding:12px 14px;border-radius:12px;background:var(--paper-alt)"><span class="col"><span class="tiny muted">You</span><b class="sora" style="font-size:24px;line-height:30px">${part.val(p)}</b></span>
        <span class="col" style="align-items:flex-end"><span class="tiny muted">Weight in your score</span><b class="h3">${part.weight}%</b></span></div>`,
      html`<div class="col gap-8">${part.how.map((t, i) => html`<div class="row-t gap-10 small" key=${i}><span style="color:var(--ink-soft);display:flex;margin-top:1px">${EM.icon('circle-check', 16)}</span><span>${t}</span></div>`)}</div>`,
      html`<span class="tiny muted">Counts for ${fmt.num((part.pts(p) * part.weight) / 100, 1)} of your ${p.score} points.</span>`,
    ], { sub: 'How it is calculated' });
  }
  function breakdownSheet(p) {
    const total = EM.sum(PARTS, (x) => (x.pts(p) * x.weight) / 100);
    EM.sheet({
      title: 'How your score is calculated', sub: 'Last 6 months · updated daily at 04:00',
      body: html`<div class="col gap-12">
        <div class="table-wrap"><table class="table compact"><thead><tr><th>Part</th><th class="num">You</th><th class="num">Weight</th><th class="num">Points</th></tr></thead>
          <tbody>${PARTS.map((x) => html`<tr key=${x.key}><td>${x.label}</td><td class="num">${x.val(p)}</td><td class="num">${x.weight}%</td><td class="num">${fmt.num((x.pts(p) * x.weight) / 100, 1)}</td></tr>`)}
          <tr><td><b>Quality score</b></td><td></td><td class="num">100%</td><td class="num"><b>${fmt.num(total, 1)} → ${Math.round(total)}</b></td></tr></tbody></table></div>
        <p class="small muted">Proof-of-delivery compliance and complaints do not change the score, but repeated problems can lead to coaching.</p>
      </div>`,
      actions: [{ label: 'Got it', kind: 'primary' }],
    });
  }

  function Performance() {
    const s = EM.useStore();
    const p = s.performance;
    const [lbl, tone] = label(p.score);
    const appeals = s.appeals || [];
    const evStatus = (e) => { const a = appeals.find((x) => x.eventId === e.id && x.status === 'In review'); return a ? 'Appeal in review' : e.status; };
    const evTone = (st) => (/removed|upheld/i.test(st) ? 'ok' : /review/i.test(st) ? 'warn' : 'neutral');

    return html`<${EM.Screen} title="Performance" back="/me" footer=${html`<a class="btn btn-primary btn-block" href="#/performance/appeal">Appeal a decision</a>`}>
      <div class="col gap-12">
        <section aria-label="Quality score" class="m-card row gap-16" style="padding:14px 16px">
          ${h(RO.Ring, { size: 120, stroke: 10, value: p.score, color: '#1E7F4F', label: 'Quality score ' + p.score + ' out of 100' }, html`<span class="sora" style="font-weight:700;font-size:36px;line-height:40px">${p.score}</span><span class="tiny strong muted">/100</span>`)}
          <div class="col gap-8" style="min-width:0">
            <h2 class="section-t">Quality score</h2>
            <span style="align-self:flex-start">${h(EM.Pill, { tone }, lbl)}</span>
            <span class="tiny muted" style="font-weight:500">Based on the last 6 months</span>
            <button type="button" class="btn btn-link btn-sm" style="align-self:flex-start;padding:0" onClick=${() => breakdownSheet(p)}>${EM.icon('calculator', 15)}How it's calculated</button>
          </div>
        </section>

        <section aria-labelledby="p01-inputs" class="m-card col" style="padding:14px 16px 6px">
          <div class="row between"><h2 id="p01-inputs" class="h3">What makes up your score</h2><span class="tiny muted">Tap for details</span></div>
          <ul style="list-style:none;margin:6px 0 0;padding:0">
            ${PARTS.map((x, i) => html`<li key=${x.key}><button type="button" onClick=${() => partSheet(x, p)} style=${'width:100%;border:0;background:none;padding:10px 0;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:8px;color:inherit;' + (i ? 'border-top:1px solid var(--line)' : '')}>
              <span class="row between gap-12" style="width:100%"><span class="col"><span class="row gap-6" style="font-size:14px;line-height:20px;font-weight:600">${x.label}${EM.icon('info', 14, { color: '#9E9E9E' })}</span><span class="tiny muted" style="font-weight:500">${x.sub} · ${x.weight}%</span></span>
                <span class="sora" style="font-weight:700;font-size:16px;line-height:22px">${x.val(p)}</span></span>
              ${x.bar && html`<span aria-hidden="true" style="width:100%;height:6px;border-radius:999px;background:#F2F2F2;display:flex"><span style=${'width:' + x.pts(p) + '%;border-radius:999px;background:' + (x.pts(p) >= 95 ? '#1E7F4F' : x.pts(p) >= 85 ? '#212121' : '#D08A00')}></span></span>`}
            </button></li>`)}
            ${[['Proof-of-delivery compliance', '100%', 'Photos, signatures and OTPs collected'], ['Complaints', '0', 'In the last 6 months']].map(([t, v, sub]) => html`<li key=${t} class="row between gap-12" style="padding:10px 0;border-top:1px solid var(--line)"><span class="col"><span style="font-size:14px;line-height:20px;font-weight:600">${t}</span><span class="tiny muted" style="font-weight:500">${sub} · not scored</span></span><span class="sora" style="font-weight:700;font-size:16px">${v}</span></li>`)}
          </ul>
        </section>

        <section class="m-card col gap-8" aria-label="Score trend">
          <div class="row between"><h2 class="h3">Last 7 months</h2><span class="row gap-4 tiny strong t-ok">${EM.icon('trending-up', 14)}+${p.trend[p.trend.length - 1] - p.trend[0]} since May</span></div>
          ${h(EM.LineChart, { labels: p.trendLabels, series: [{ name: 'Quality score', values: p.trend, area: true, color: '#1E7F4F' }], height: 150, yMin: 85, labelEvery: 1, ariaLabel: 'Quality score by month, May to November' })}
        </section>

        <section class="m-card col gap-10" aria-label="Compliments">
          <div class="row between"><h2 class="h3">Compliments</h2><span class="tiny muted">${fmt.num(EM.sum(p.compliments, (c) => c[1]))} in total</span></div>
          <div class="chips">${p.compliments.map(([t, n]) => html`<span key=${t} class="chip" style="cursor:default">${EM.icon('thumbs-up', 15, { color: '#1E7F4F' })}${t}<b class="tnum" style="margin-left:2px">${n}</b></span>`)}</div>
        </section>

        <section class="m-card col gap-4" aria-label="Recent events" style="padding:14px 16px 6px">
          <div class="row between"><h2 class="h3">Recent events</h2><span class="tiny muted">Affect your score</span></div>
          <div class="list">${p.events.map((e) => {
            const st = evStatus(e);
            const canAppeal = e.appealable && st === 'Counted';
            return html`<div class="list-row" key=${e.id} style="align-items:flex-start">
              <span class=${'ico ' + (evTone(st) === 'ok' ? 'ok' : evTone(st) === 'warn' ? 'warn' : '')}>${EM.icon(/rating/i.test(e.title) ? 'star' : 'circle-x', 18)}</span>
              <span class="grow col gap-4" style="min-width:0">
                <span class="row between gap-8"><b class="small">${e.title}</b><span class="tiny strong nowrap" style=${/removed/i.test(st) ? 'text-decoration:line-through;color:var(--ink-faint)' : 'color:var(--red-deep)'}>${e.effect}</span></span>
                <span class="tiny muted">${fmt.date(e.date)} · ${e.sub}</span>
                <span class="row between gap-8" style="margin-top:2px">${h(EM.Pill, { tone: evTone(st) }, st)}
                  ${canAppeal ? html`<a class="btn btn-secondary btn-xs" href=${'#/performance/appeal?event=' + e.id}>${EM.icon('scale', 14)}Appeal</a>` : /review/i.test(st) ? html`<a class="btn btn-ghost btn-xs" href=${'#/performance/appeal?event=' + e.id}>View appeal</a>` : null}</span>
              </span>
            </div>`;
          })}</div>
        </section>

        <section aria-labelledby="p01-ladder" class="m-card col gap-10" style="padding:14px 16px">
          <h2 id="p01-ladder" class="h3">Penalty ladder</h2>
          <div style="position:relative">
            <span aria-hidden="true" style="position:absolute;left:12.5%;right:12.5%;top:13px;border-top:2px solid #E0E0E0"></span>
            <ol style="position:relative;list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px">
              ${['Coaching', 'Warning', 'Temporary suspension', 'Ban'].map((t, i) => html`<li key=${t} style="display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center">
                <span style="width:28px;height:28px;border-radius:999px;background:#F2F2F2;border:2px solid #fff;box-sizing:content-box;margin-top:-2px;color:#616161;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center">${i + 1}</span>
                <span class="tiny strong">${t}</span></li>`)}
            </ol>
          </div>
          <span style="align-self:flex-start">${h(EM.Pill, { tone: 'ok' }, "You're at: no action")}</span>
        </section>

        <section aria-label="Fair rules" class="m-card col gap-10" style="padding:14px 16px">
          ${['No per-trip lateness fines.', 'Cancelling with a valid reason and proof carries no penalty.', 'You can appeal any decision within 14 days.'].map((t) => html`<div class="row-t gap-10" key=${t}><span style="color:var(--ok);display:flex">${EM.icon('shield-check', 18)}</span><span style="font-size:14px;line-height:20px">${t}</span></div>`)}
        </section>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/performance', Performance, { code: 'P01', title: 'Performance', flow: 'me' });
})();
