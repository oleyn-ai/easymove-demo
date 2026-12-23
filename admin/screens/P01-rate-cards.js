/* P01 · Rate cards — per-vehicle fares, commission, add-ons and fees; versioned drafts with diff, impact simulation,
   maker-checker approval and publish; business customer overrides. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const AF = window.AF;
  const fmt = EM.fmt;

  const numStr = (f, v) => (v == null ? '' : f.kind === 'money' ? Number(v).toFixed(2) : String(v));
  const parseNum = (str) => { const t = String(str).replace(/S\$|\$|%|,|\s|km|min/gi, ''); if (t === '' || !/^-?\d*\.?\d*$/.test(t) || t === '.' || t === '-') return null; return Number(t); };

  function RateCards({ query }) {
    const s = EM.useStore();
    const live = AF.live(s);
    const d = s.rateCards.draft;
    const [viewSel, setView] = useState(query.view || 'live');
    const [tab, setTab] = useState(query.tab || 'fares');
    const [raw, setRaw] = useState({});
    const view = viewSel === 'draft' && !d ? 'live' : viewSel;
    const card = view === 'draft' ? d : view === 'live' ? live : s.rateCards.versions.find((x) => 'v' + x.v === view) || live;
    const editable = view === 'draft' && d && d.status === 'Draft';
    const changes = d ? AF.cardDiff(live, d) : [];
    const rawBad = Object.values(raw).filter((x) => parseNum(x) == null).length;
    const errors = d ? AF.draftErrors(d) + rawBad : 0;

    const setVal = (path, str) => {
      const key = path.join('.');
      setRaw((r) => Object.assign({}, r, { [key]: str }));
      const n = parseNum(str);
      if (n != null) EM.set((st) => AF.setPath(st.rateCards.draft, path, n));
    };
    const blur = (path) => { const key = path.join('.'); if (raw[key] != null && parseNum(raw[key]) != null) setRaw((r) => { const o = Object.assign({}, r); delete o[key]; return o; }); };

    /* one value cell: editable input in draft view, read-only with diff markers otherwise */
    const cell = (path, f, row, label) => {
      const val = AF.getPath(card, path);
      const liveVal = AF.getPath(live, path);
      if (f.na && val == null) return html`<span class="muted" title="Not offered">—</span>`;
      if (editable && !f.locked) {
        const key = path.join('.'); const rv = raw[key];
        const err = rv != null && parseNum(rv) == null ? (String(rv).trim() === '' ? 'Required' : 'Enter a number') : AF.validate(f, val, row);
        const chg = liveVal !== val;
        return html`<div class="af-cell"><input class=${'input af-in ' + (err ? 'bad' : chg ? 'chg' : '')} inputmode="decimal" aria-label=${label} aria-invalid=${!!err}
            value=${rv != null ? rv : numStr(f, val)} onInput=${(e) => setVal(path, e.target.value)} onBlur=${() => blur(path)} />
          ${err ? html`<span class="af-errt">${err}</span>` : chg ? html`<span class="af-was">was ${AF.fmtVal(f.kind, liveVal)}</span>` : null}</div>`;
      }
      if (view === 'live' && d) {
        const dv = AF.getPath(d, path);
        return html`<div class="af-cell"><span class="tnum">${AF.fmtVal(f.kind, val)}</span>${dv !== val && html`<span class="af-diff" title=${'Draft v' + d.v}>→ ${AF.fmtVal(f.kind, dv)}</span>`}</div>`;
      }
      return html`<div class="af-cell"><span class="tnum">${AF.fmtVal(f.kind, val)}</span>${view !== 'live' && liveVal !== val && html`<span class="af-was">live ${AF.fmtVal(f.kind, liveVal)}</span>`}</div>`;
    };
    const chgCls = (path) => (view !== 'live' && AF.getPath(card, path) !== AF.getPath(live, path) ? 'num af-chg' : view === 'live' && d && AF.getPath(d, path) !== AF.getPath(live, path) ? 'num af-chg' : 'num');

    const groupRows = (renderRow, cols) => AF.GROUPS.map((g) => html`
      <tr key=${'g' + g.id} class="af-grp"><th colspan=${cols} scope="colgroup">${g.name} <span class="tiny muted" style="font-weight:500">· ${g.blurb}</span></th></tr>
      ${EM.VEHICLES.filter((v) => v.group === g.id).map((v) => renderRow(v))}`);

    const faresTable = html`<div class="table-wrap"><table class="table af-rt">
      <thead><tr><th scope="col">Vehicle</th>${AF.FIELDS.rates.map((f) => html`<th scope="col" class="num" key=${f.k} title=${f.k === 'minFare' ? 'Lowest fare after discounts' : f.k === 'inclKm' ? 'Kilometres included in the base fare' : ''}>${f.label}</th>`)}</tr></thead>
      <tbody>${groupRows((v) => html`<tr key=${v.id}>
        <td style="min-width:150px"><${AF.VehCell} id=${v.id} /></td>
        ${AF.FIELDS.rates.map((f) => html`<td key=${f.k} class=${chgCls(['rates', v.id, f.k])}>${cell(['rates', v.id, f.k], f, card.rates[v.id], AF.vehLabel(v.id) + ' ' + f.short)}</td>`)}
      </tr>`, 8)}</tbody></table></div>`;

    const commTable = html`<div class="table-wrap"><table class="table">
      <thead><tr><th scope="col">Vehicle</th><th scope="col" class="num">Commission</th><th scope="col" class="num">Rider keeps</th><th scope="col" class="num">Example fare · 10 km</th><th scope="col" class="num">Rider gross earnings</th><th scope="col" class="num">Platform commission</th></tr></thead>
      <tbody>${groupRows((v) => { const R = card.rates[v.id]; const fare = AF.r2(R.base + 10 * R.perKm); const c = AF.r2(fare * R.comm / 100); return html`<tr key=${v.id}>
        <td style="min-width:190px"><${AF.VehCell} id=${v.id} /></td>
        <td class=${chgCls(['rates', v.id, 'comm'])}>${cell(['rates', v.id, 'comm'], AF.FIELDS.comm[0], R, AF.vehLabel(v.id) + ' commission')}</td>
        <td class="num">${(100 - R.comm).toFixed(Number.isInteger(R.comm) ? 0 : 1)}%</td><td class="num">${fmt.money(fare)}</td><td class="num">${fmt.money(fare - c)}</td><td class="num">${fmt.money(c)}</td></tr>`; }, 6)}</tbody></table></div>`;

    const listTable = (section, fields, note) => html`<div class="table-wrap"><table class="table">
      <thead><tr><th scope="col">${section === 'fees' ? 'Fee' : 'Add-on or rule'}</th><th scope="col">Details</th><th scope="col" class="num">Value</th></tr></thead>
      <tbody>${fields.map((f) => html`<tr key=${f.k}><td class="strong">${f.label}</td><td class="small muted">${f.sub}</td>
        <td class=${chgCls([section, f.k])}>${cell([section, f.k], f, null, f.label)}</td></tr>`)}
        ${note && html`<tr><td class="strong">Helper</td><td class="small muted">${note}</td><td class="num"><button type="button" class="btn btn-link btn-sm" onClick=${() => setTab('fares')}>Fares tab</button></td></tr>`}
      </tbody></table></div>`;

    const tabBody = tab === 'fares' ? faresTable : tab === 'comm' ? commTable : tab === 'extras' ? listTable('extras', AF.FIELDS.extras, 'Set per vehicle: S$30 for 7–14ft trucks, S$35 for 16–23ft, S$40 for trailers') : listTable('fees', AF.FIELDS.fees);

    const restore = async (x) => {
      const msg = d && changes.length ? 'Draft v' + d.v + ' has ' + changes.length + ' changes. They are replaced with the values from v' + x.v + '.' : 'A new draft is started with the values from v' + x.v + '.';
      if (d && d.status !== 'Draft') { EM.toast('The draft is with an approver', { tone: 'warn', sub: 'Withdraw it before restoring an older version' }); return; }
      if (!(await EM.confirm({ title: 'Restore v' + x.v + ' as a draft?', message: msg, confirmLabel: 'Restore as draft' }))) return;
      if (d) {
        EM.set((st) => { const dd = st.rateCards.draft; dd.rates = EM.clone(x.rates); dd.extras = EM.clone(x.extras); dd.fees = EM.clone(x.fees); dd.note = 'Restores v' + x.v + ' values (' + fmt.dateMed(x.effective) + ' – ' + fmt.dateMed(x.until) + ').'; });
        AF.log('Restored rate card version', 'Rate card v' + x.v, 'Copied into draft v' + d.v);
        EM.toast('v' + x.v + ' copied into draft v' + d.v, { sub: AF.cardDiff(live, EM.state().rateCards.draft).length + ' differences from live' });
      } else AF.startDraft(x.v);
      setRaw({}); setView('draft');
    };
    const discard = async () => {
      if (!(await EM.confirm({ title: 'Discard draft v' + d.v + '?', message: 'All ' + changes.length + ' changes are deleted. This cannot be undone.', confirmLabel: 'Discard draft', danger: true }))) return;
      EM.set((st) => { st.rateCards.draft = null; });
      AF.log('Discarded rate card draft', 'Rate card v' + d.v, changes.length + ' changes');
      EM.toast('Draft discarded', { tone: 'info' }); setView('live'); setRaw({});
    };
    const exportCsv = () => {
      const rows = [['Vehicle', 'Group', 'Base fare', 'Per km', 'Included km', 'Extra stop', 'Waiting per min', 'Helper', 'Min fare', 'Commission %']];
      EM.VEHICLES.forEach((v) => { const R = card.rates[v.id]; rows.push([v.full, v.groupName, R.base.toFixed(2), R.perKm.toFixed(2), R.inclKm, R.stop.toFixed(2), R.wait.toFixed(2), R.helper == null ? '' : R.helper.toFixed(2), R.minFare.toFixed(2), R.comm]); });
      AF.download('easymove-rate-card-v' + card.v + '.csv', AF.csv(rows));
      AF.log('Exported rate card', 'Rate card v' + card.v, 'CSV');
    };

    const verCard = (x, kind) => {
      const id = kind === 'draft' ? 'draft' : x.status === 'Live' ? 'live' : 'v' + x.v;
      const on = view === id;
      const tone = kind === 'draft' ? (x.status === 'Approved' ? 'ok' : x.status === 'Pending approval' ? 'warn' : 'neutral') : x.status === 'Live' ? 'ok' : 'neutral';
      return html`<div key=${id} class="col gap-6">
        <button type="button" class=${'af-ver ' + (on ? 'on' : '')} aria-pressed=${on} onClick=${() => { setView(id); setRaw({}); }}>
          <span class="row between gap-8"><b class="sora" style="font-size:16px">v${x.v}</b>${h(EM.Pill, { tone }, kind === 'draft' ? x.status : x.status)}</span>
          ${kind === 'draft' ? html`<span class="small">Proposed effective ${fmt.date(x.effective)}</span><span class="tiny muted">Created by ${x.createdBy} · ${changes.length} ${changes.length === 1 ? 'change' : 'changes'}</span>
              ${x.status === 'Draft' && html`<span class="tiny t-warn row gap-4">${EM.icon('clock', 12)}Not yet submitted for approval</span>`}
              ${x.status === 'Pending approval' && html`<span class="tiny t-warn row gap-4">${EM.icon('user-check', 12)}With ${x.approver} since ${x.submittedAt}</span>`}
              ${x.status === 'Approved' && html`<span class="tiny t-ok row gap-4">${EM.icon('badge-check', 12)}Approved by ${x.approvedBy} · goes live ${fmt.dateShort(x.effective)} ${x.effectiveTime}</span>`}`
            : x.status === 'Live' ? html`<span class="small">Effective ${fmt.date(x.effective)}${x.publishedAt ? ' · ' + x.publishedAt : ''}</span><span class="tiny muted">Approved by ${x.approvedBy} on ${fmt.dateMed(x.approvedOn)}</span>`
              : html`<span class="small">${fmt.dateShort(x.effective)} – ${fmt.dateMed(x.until)}</span><span class="tiny muted">${x.note}</span>`}
        </button>
        ${kind === 'draft' && html`<div class="row gap-8 wrap"><a class="btn btn-link btn-sm" href="#/pricing/simulator?b=draft">Test v${x.v} in the simulator ${EM.icon('arrow-right', 14)}</a>${x.status === 'Draft' && html`<button type="button" class="btn btn-link btn-sm" style="color:var(--red-deep)" onClick=${discard}>Discard</button>`}</div>`}
        ${kind !== 'draft' && x.status === 'Archived' && html`<div><button type="button" class="btn btn-ghost btn-xs" onClick=${() => restore(x)}>${EM.icon('history', 14)}Restore v${x.v} as draft</button></div>`}
      </div>`;
    };

    const title = view === 'draft' ? 'Rate card v' + d.v + ' · draft' : view === 'live' ? 'Rate card v' + live.v + ' · live' : 'Rate card ' + card.v + ' · archived';
    const legend = view === 'live' && d ? html`<span class="row gap-6 tiny muted"><span class="af-sw" style="background:#FFF4E0"></span>Compared with draft v${d.v} · ${changes.length} ${changes.length === 1 ? 'change' : 'changes'}</span>`
      : view !== 'live' ? html`<span class="row gap-6 tiny muted"><span class="af-sw" style="background:#FFF4E0"></span>Different from live v${live.v}</span>` : html`<span class="tiny muted">No draft open</span>`;

    return html`<${window.AD.Shell} active="rate-cards">
      <${EM.PageHeader} eyebrow="Pricing" title="Rate cards" sub="Starting-from fares per vehicle · every change is versioned with an effective date"
        actions=${html`
          <button type="button" class="btn btn-secondary" disabled=${!d} title=${d ? 'Reprice the last 30 days with draft v' + d.v : 'Start a draft to simulate its impact'} onClick=${() => openImpact(live, d)}>${EM.icon('chart-column', 18)}Simulate impact</button>
          <button type="button" class="btn btn-secondary" onClick=${exportCsv}>${EM.icon('download', 18)}Export</button>
          <a class="btn btn-secondary" href="#/pricing/simulator">${EM.icon('calculator', 18)}Open quote simulator</a>`} />

      ${editable && errors > 0 && html`<${EM.Note} tone="danger" title=${errors + ' invalid ' + (errors === 1 ? 'value' : 'values')}>Fix the highlighted cells before submitting v${d.v} for approval.</${EM.Note}>`}
      ${view === 'draft' && d && d.status !== 'Draft' && html`<${EM.Note} tone=${d.status === 'Approved' ? 'ok' : 'warn'} title=${'Draft v' + d.v + ' is ' + d.status.toLowerCase()}>${d.status === 'Approved' ? 'Approved by ' + d.approvedBy + '. It goes live ' + fmt.date(d.effective) + ', ' + d.effectiveTime + ', or publish it now below.' : 'Locked while ' + d.approver + ' reviews it. Withdraw it below to make more edits.'}</${EM.Note}>`}

      <div class="row-t wrap gap-24">
        <section class="card flush" style="flex:999 1 640px;min-width:0;overflow:hidden" aria-label="Rate table">
          <div class="card-hd pad"><div class="col gap-2"><h2 class="h2">${title}</h2>${legend}</div>
            ${h(EM.Tabs, { kind: 'seg', value: view === 'draft' ? 'draft' : view === 'live' ? 'live' : 'old', onChange: (v) => { setView(v === 'old' ? 'live' : v); setRaw({}); }, tabs: [{ id: 'live', label: 'Live v' + live.v }].concat(d ? [{ id: 'draft', label: (d.status === 'Draft' ? 'Edit draft v' : 'Draft v') + d.v }] : []).concat(view !== 'live' && view !== 'draft' ? [{ id: 'old', label: 'v' + card.v }] : []) })}</div>
          <div style="padding:0 8px">${h(EM.Tabs, { value: tab, onChange: setTab, class: 'no-border', tabs: [{ id: 'fares', label: 'Fares' }, { id: 'comm', label: 'Commission' }, { id: 'extras', label: 'Add-ons and waiting' }, { id: 'fees', label: 'Fees' }] })}</div>
          <div style="border-top:1px solid var(--line)">${tabBody}</div>
          <p class="tiny muted" style="padding:12px 16px;border-top:1px solid var(--line)">All rates are starting-from figures. Final price is confirmed before dispatch. Distance is billed per completed km.${editable ? ' Type a new value in any cell; changed cells are highlighted and kept in the draft.' : ''}</p>
        </section>

        <aside class="col gap-24" style="flex:1 1 280px;min-width:0" aria-label="Rate card versions">
          <section class="card col gap-12">
            <div class="card-hd"><h2 class="h2">Versions</h2><span class="tiny muted">One live, one draft at a time</span></div>
            ${d ? verCard(d, 'draft') : html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => { AF.startDraft(); setView('draft'); }}>${EM.icon('file-plus-2', 16)}Start draft v${Math.max(...s.rateCards.versions.map((x) => x.v)) + 1}</button>`}
            ${s.rateCards.versions.map((x) => verCard(x, 'ver'))}
          </section>
          <section class="card col gap-12">
            <h2 class="h2">How a change goes live</h2>
            <ol class="af-ol">
              ${[['Edit a draft', 'Changes are tracked line by line'], ['Test it in the simulator', 'Compare real trips against the live card'], ['A second person approves', "You can't approve your own change"], ['Live at the effective time', 'Every change is kept in the audit trail']].map(([t, sub], i) => html`<li key=${i}><span class="af-num">${i + 1}</span><span class="col gap-2"><span class="small strong">${t}</span><span class="tiny muted">${sub}</span></span></li>`)}
            </ol>
          </section>
        </aside>
      </div>

      ${d && html`<${AF.SubmitPanel} key=${d.v + d.status} revert=${true} blocked=${rawBad} />`}
      <${Overrides} />
    </${window.AD.Shell}>`;
  }

  /* ---------------- simulate impact on the last 30 days of orders ---------------- */
  function openImpact(live, d) {
    if (!d) return;
    const r = AF.impact(live, d);
    AF.log('Simulated rate card impact', 'Rate card v' + d.v, 'Fares ' + AF.pctStr(r.farePct, 2) + ' on the last 30 days');
    const k = (label, value, sub, tone) => html`<div class="kpi"><span class="kl">${label}</span><span class=${'kpi-n ' + (tone || '')} style="font-size:22px;line-height:28px">${value}</span><span class="ks">${sub}</span></div>`;
    EM.modal({
      title: 'Impact of draft v' + d.v + ' on the last 30 days', sub: fmt.num(r.orders) + ' orders from ' + fmt.dateMed(EM.addDays(EM.TODAY, -30)) + ' to ' + fmt.dateMed(EM.addDays(EM.TODAY, -1)) + ', repriced with v' + live.v + ' and v' + d.v, size: 'xl',
      body: html`<div class="col gap-20">
        <div class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(170px,100%),1fr))">
          ${k('Customer fares', AF.pctStr(r.farePct, 2), AF.signed(r.fareDelta) + ' over 30 days')}
          ${k('Orders affected', fmt.pct(r.changedPct, 0), 'Fare or commission changes')}
          ${k('Average change', AF.signed(r.avgChange), 'Per affected order')}
          ${k('Rider gross earnings', AF.pctStr(r.riderPct, 2), AF.signed(r.riderDelta) + ' over 30 days')}
          ${k('Platform commission', AF.pctStr(r.commPct, 2), AF.signed(r.commDelta) + ' over 30 days')}
        </div>
        <div class="row-t wrap gap-24">
          <div class="col gap-12" style="flex:1 1 300px"><h3 class="h3">Fare change by vehicle group</h3>
            ${h(EM.HBars, { data: r.groups.map((g) => ({ label: g.name, sub: fmt.pct(g.share, 0) + ' of orders affected', value: Math.max(0, g.pct) })), format: (v) => AF.pctStr(v, 2) })}
            <span class="tiny muted">Light delivery fares do not change; the motorcycle commission cut moves rider earnings only.</span></div>
          <div class="col gap-8" style="flex:1 1 320px"><h3 class="h3">Biggest movers</h3>
            <div class="table-wrap"><table class="table compact"><thead><tr><th>Vehicle</th><th class="num">Orders</th><th class="num">Avg fare change</th><th class="num">Change</th></tr></thead>
              <tbody>${r.vehicles.slice(0, 6).map((x) => html`<tr key=${x.id}><td>${AF.vehLabel(x.id)}</td><td class="num">${fmt.num(Math.round(x.n * r.orders / AF.sampleTrips().length))}</td><td class="num">${AF.signed(x.avg)}</td><td class="num strong">${AF.pctStr(x.pct, 2)}</td></tr>`)}</tbody></table></div></div>
        </div>
        <${EM.Note} tone="info" title="Golden trip EM-482913">Covered 9ft, 14.2 km, 2 stops, 1 helper: ${fmt.money(137.8)} on v${live.v}, ${fmt.money(AF.price({ card: d, vehicle: 'cov9', pickup: 'Tai Seng', stops: ['Raffles Place', 'Tanjong Pagar'], helpers: 1 }).fare)} on v${d.v}.</${EM.Note}>
      </div>`,
      actions: [{ label: 'Close', kind: 'secondary' }, { label: 'Open in simulator', kind: 'primary', onClick: (close) => { close(); EM.go('/pricing/simulator?b=draft'); } }],
    });
  }

  /* ---------------- business customer overrides ---------------- */
  function Overrides() {
    const s = EM.useStore();
    const list = s.rateOverrides;
    const setStatus = async (o, status) => {
      if (status === 'Ended' && !(await EM.confirm({ title: 'End this override?', message: o.merchant + ' goes back to standard rates from the next order.', confirmLabel: 'End override', danger: true }))) return;
      EM.set((st) => { const x = st.rateOverrides.find((y) => y.id === o.id); x.status = status; if (status === 'Ended') x.to = EM.TODAY; });
      AF.log(status === 'Paused' ? 'Paused business rate' : status === 'Ended' ? 'Ended business rate' : 'Resumed business rate', o.merchant, o.scopeLabel + ' · ' + AF.overrideLabel(o));
      EM.toast(o.merchant.replace(/ Pte Ltd$/, '') + ': override ' + status.toLowerCase(), { tone: status === 'Live' ? 'success' : 'info' });
    };
    return html`<section class="card flush" style="overflow:hidden">
      <div class="card-hd pad"><div class="col gap-2"><h2 class="h2">Business customer overrides</h2><span class="tiny muted">Negotiated rates for business accounts · applied on top of the live rate card</span></div>
        <button type="button" class="btn btn-secondary btn-sm" onClick=${() => EM.modal({ title: 'Add a business rate', sub: 'Applies to orders booked by this business account', size: 'lg', render: (close) => h(OverrideForm, { close }) })}>${EM.icon('plus', 16)}Add override</button></div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Business account</th><th>Applies to</th><th>Adjustment</th><th>Valid</th><th>Status</th><th class="num">Actions</th></tr></thead>
        <tbody>${list.map((o) => html`<tr key=${o.id}>
          <td><div class="col"><a href=${'#/merchants/' + o.merchantId} class="strong" style="color:var(--ink)">${o.merchant}</a><span class="tiny muted">${o.merchantId} · ${o.note}</span></div></td>
          <td>${o.scopeLabel}</td><td class="strong tnum">${AF.overrideLabel(o)}</td>
          <td class="nowrap">${fmt.dateShort(o.from)} ${o.from.slice(0, 4)} – ${fmt.dateMed(o.to)}</td>
          <td>${h(EM.Pill, { tone: o.status === 'Live' ? 'ok' : o.status === 'Scheduled' ? 'info' : o.status === 'Paused' ? 'warn' : 'neutral' }, o.status === 'Scheduled' ? 'Scheduled · ' + fmt.dateShort(o.from) : o.status)}</td>
          <td class="num"><div class="row gap-4" style="justify-content:flex-end">
            ${(o.status === 'Live' || o.status === 'Scheduled') && html`<button type="button" class="btn btn-ghost btn-xs" onClick=${() => setStatus(o, 'Paused')}>Pause</button>`}
            ${o.status === 'Paused' && html`<button type="button" class="btn btn-ghost btn-xs" onClick=${() => setStatus(o, o.from > EM.TODAY ? 'Scheduled' : 'Live')}>Resume</button>`}
            ${o.status !== 'Ended' && html`<button type="button" class="btn btn-ghost btn-xs" style="color:var(--red-deep)" onClick=${() => setStatus(o, 'Ended')}>End</button>`}
            <a class="btn btn-ghost btn-xs" href=${'#/merchants/' + o.merchantId}>Account</a>
          </div></td></tr>`)}</tbody>
      </table></div>
      <p class="tiny muted" style="padding:12px 16px;border-top:1px solid var(--line)">Kopi Lane's covered-truck rate starts with its contract renewal on 1 Dec, so EM-482913 today is priced at the standard ${fmt.money(AF.price({ card: AF.live(s), vehicle: 'cov9', pickup: 'Tai Seng', stops: ['Raffles Place', 'Tanjong Pagar'], helpers: 1 }).fare)} on v${AF.live(s).v}.</p>
    </section>`;
  }

  function OverrideForm({ close }) {
    const s = EM.useStore();
    const biz = s.merchants.filter((m) => m.plan !== 'Starter' && m.status !== 'Suspended');
    const [f, setF] = useState({ merchantId: '', scope: 'covered', kind: 'pct', value: '-5', from: '2026-11-11', to: '2027-11-10', note: '' });
    const [tried, setTried] = useState(false);
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    const val = Number(f.value);
    const err = {
      merchantId: !f.merchantId ? 'Choose an account' : null,
      value: f.kind === 'waive' ? null : f.value === '' || isNaN(val) ? 'Enter a number' : f.kind === 'pct' ? (val === 0 || val < -30 || val > 30 ? 'Between −30% and +30%, not 0' : null) : val <= 0 || val > 2000 ? 'Between S$0.01 and S$2,000' : null,
      from: !f.from ? 'Required' : f.from < EM.TODAY ? 'Today or later' : null,
      to: !f.to ? 'Required' : f.to <= f.from ? 'After the start date' : null,
      note: f.note.trim().length < 5 ? 'Add the reason (contract, tier…)' : null,
    };
    const ok = !Object.values(err).some(Boolean);
    const SCOPES = [['all', 'All vehicles'], ['light', 'Light delivery'], ['open', 'Open trucks'], ['covered', 'Covered trucks'], ['trucks', 'All trucks'], ['trailer', 'Trailers']].concat(EM.VEHICLES.map((v) => [v.id, AF.vehLabel(v.id)]));
    const save = () => {
      setTried(true); if (!ok) return;
      const m = s.merchants.find((x) => x.id === f.merchantId);
      const scopeLabel = f.kind === 'waive' ? 'Secured zone fee at Jurong Port' : (SCOPES.find((x) => x[0] === f.scope) || [0, f.scope])[1] + (f.kind === 'stop' ? ' · extra stop' : '');
      const o = { id: 'OV-' + f.merchantId.slice(2) + '-' + (s.rateOverrides.length + 1), merchantId: m.id, merchant: m.name, scope: f.kind === 'waive' ? 'all' : f.scope, scopeLabel, kind: f.kind, value: f.kind === 'waive' ? 0 : val, target: f.kind === 'waive' ? 'Z-JP' : undefined, from: f.from, to: f.to, status: f.from <= EM.TODAY ? 'Live' : 'Scheduled', note: f.note.trim(), by: AF.ME };
      EM.set((st) => { st.rateOverrides.unshift(o); });
      AF.log('Added business rate override', m.name, scopeLabel + ' · ' + AF.overrideLabel(o) + ' · from ' + fmt.date(f.from));
      EM.toast('Override added for ' + m.name.replace(/ Pte Ltd$/, ''), { sub: o.status === 'Live' ? 'Applies from the next order' : 'Starts ' + fmt.date(f.from) });
      close();
    };
    const e = (k) => (tried ? err[k] : null);
    return html`<div class="modal-bd col gap-16">
      <${EM.Field} label="Business account" required error=${e('merchantId')}><select class="select" value=${f.merchantId} onChange=${set('merchantId')}><option value="">Choose an account…</option>${biz.map((m) => html`<option value=${m.id}>${m.name} · ${m.plan}</option>`)}</select></${EM.Field}>
      <div class="g-2">
        <${EM.Field} label="Adjustment"><select class="select" value=${f.kind} onChange=${set('kind')}><option value="pct">Percentage on the fare</option><option value="base">Fixed base fare</option><option value="stop">Extra stop rate</option><option value="waive">Waive Jurong Port secured-zone fee</option></select></${EM.Field}>
        <${EM.Field} label="Applies to"><select class="select" value=${f.scope} disabled=${f.kind === 'waive'} onChange=${set('scope')}>${SCOPES.map(([id, l]) => html`<option value=${id}>${l}</option>`)}</select></${EM.Field}>
      </div>
      ${f.kind !== 'waive' && html`<${EM.Field} label=${f.kind === 'pct' ? 'Percentage (negative for a discount)' : 'Amount (S$)'} error=${e('value')} hint=${f.kind === 'pct' ? 'Example: −5 for 5% off' : ''}><input class=${'input ' + (e('value') ? 'invalid' : '')} inputmode="decimal" value=${f.value} onInput=${set('value')} /></${EM.Field}>`}
      <div class="g-2">
        <${EM.Field} label="Valid from" error=${e('from')}><input class="input" type="date" value=${f.from} onInput=${set('from')} /></${EM.Field}>
        <${EM.Field} label="Valid to" error=${e('to')}><input class="input" type="date" value=${f.to} onInput=${set('to')} /></${EM.Field}>
      </div>
      <${EM.Field} label="Reason" error=${e('note')}><input class="input" placeholder="e.g. Volume tier, 100+ deliveries a month" value=${f.note} onInput=${set('note')} /></${EM.Field}>
      <span class="tiny muted">Discounts are funded by EasyMove; rider earnings are worked out on the standard fare.</span>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${tried && !ok} onClick=${save}>Add override</button></div>`;
  }

  EM.screen('/pricing/rate-cards', RateCards, { code: 'P01', title: 'Rate cards', flow: 'merchants' });
})();
