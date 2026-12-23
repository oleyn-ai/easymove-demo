/* C03 · Fraud cases — risk KPIs, case queue with risk score bars, case drawer (signals, GPS trace map, account graph,
   promo redemptions, card attempts, photo matches), analyst actions (hold/freeze, re-verify, block device, reverse,
   escalate, confirm, dismiss, reopen) and the rule set (toggles, thresholds, actions). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const AD = window.AD;
  const AT = window.AT;
  const fmt = EM.fmt;
  const TODAY = EM.TODAY;

  const KIND_LABEL = { rider: 'Rider', merchant: 'Merchant', promotion: 'Promotion', customer: 'Customer' };
  const upd = (id, fn) => EM.set((s) => { const c = s.fraudCases.find((x) => x.id === id); if (c) fn(c, s); });
  const trail = (c, text) => c.trail.push({ date: TODAY, at: EM.nowHM(), text });
  const subjectHref = (c) => (c.kind === 'rider' && c.subjectId ? '/riders/' + c.subjectId : c.kind === 'merchant' && c.subjectId ? '/merchants/' + c.subjectId : c.kind === 'promotion' ? '/pricing/promotions' : null);

  function openCase(id) {
    const c = EM.state().fraudCases.find((x) => x.id === id); if (!c) return;
    EM.drawer({ size: 'lg', title: c.id + ' · ' + c.type, sub: KIND_LABEL[c.kind] + ' · raised ' + AT.when(c.raisedDate, c.raisedAt), render: (close) => h(CasePanel, { id, close }) });
  }

  /* ---------------- evidence blocks ---------------- */
  function Evidence({ c }) {
    if (c.evidence === 'gps' && c.gps) {
      const g = c.gps;
      return html`<div class="col gap-10">
        <div style="border-radius:12px;overflow:hidden;border:1px solid var(--line)">
          ${h(EM.Map, { height: 240, fit: [g.a, g.b], pad: { t: 78, r: 60, b: 40, l: 60 }, routes: [{ pts: [g.a, g.b], color: '#C4181E', dashed: true, width: 3 }],
            pins: [{ at: g.a, type: 'rider', label: 'Device GPS 09:27:09', sub: 'Last trusted fix', pulse: false }, { at: g.b, type: 'alert', label: 'Reported 09:27:12', sub: '4.2 km away, 3 s later', dark: true }], ariaLabel: 'GPS jump on the map' })}
        </div>
        <div class="table-wrap"><table class="table compact"><thead><tr><th>GPS ping</th><th class="num">Implied speed</th><th>Check</th></tr></thead><tbody>
          ${g.pings.map(([t, v]) => html`<tr key=${t}><td class="tnum">${t}</td><td class=${'num ' + (v > 200 ? 't-danger strong' : '')}>${fmt.num(v)} km/h</td><td>${v > 200 ? h(EM.Pill, { tone: 'danger' }, 'Impossible jump') : h(EM.Pill, { tone: 'ok' }, 'Plausible')}</td></tr>`)}
        </tbody></table></div></div>`;
    }
    if (c.evidence === 'graph') {
      return html`<div class="col gap-8">
        <div class="at-node"><span class="at-ico warn">${EM.icon('smartphone', 18)}</span><div class="col"><b class="small">Device ${c.device.split(' · ')[0]}</b><span class="tiny muted">Shared by ${fmt.plural(c.graph.length, 'account')}</span></div></div>
        ${c.graph.map((n) => html`<div key=${n.name}><div class="at-edge">same device, same Wi-Fi</div>
          <div class="at-node">${h(EM.Avatar, { name: n.name, size: 30 })}<div class="col grow" style="min-width:0">${n.id ? html`<a class="at-link small" href=${'#/merchants/' + n.id}>${n.name}</a>` : html`<b class="small">${n.name}</b>`}<span class="tiny muted">${n.meta}</span></div></div></div>`)}
        <div class="row wrap gap-6 mt-4">${c.shared.map((x) => html`<span class="tag warn" key=${x}>${x}</span>`)}</div></div>`;
    }
    if (c.evidence === 'promo') {
      return html`<div class="table-wrap"><table class="table compact"><thead><tr><th>New account</th><th>Redeemed</th><th>Card</th><th class="num">Discount</th></tr></thead><tbody>
        ${c.redemptions.map(([a, t, v]) => html`<tr key=${a}><td class="strong">${a}</td><td class="tnum">${t}</td><td>Visa •• 0411</td><td class="num">${fmt.money(v)}</td></tr>`)}
        <tr><td class="strong" colspan="3">Total · ${fmt.plural(c.redemptions.length, 'redemption')}${c.reversed ? ' · reversed' : ''}</td><td class="num strong">${fmt.money(EM.sum(c.redemptions, (x) => x[2]))}</td></tr>
      </tbody></table></div>`;
    }
    if (c.evidence === 'card') {
      return html`<div class="table-wrap"><table class="table compact"><thead><tr><th>Time</th><th>Card</th><th>Result</th></tr></thead><tbody>
        ${c.attempts.map(([t, card, res]) => html`<tr key=${t + card}><td class="tnum">${t}</td><td>${card}</td><td>${h(EM.Pill, { tone: /Approved/.test(res) ? 'warn' : 'danger' }, res)}</td></tr>`)}
      </tbody></table><span class="tiny muted" style="display:block;padding:8px 0 0">Showing 6 of 14 attempts · approved S$1.00 charges are typical card testing.</span></div>`;
    }
    if (c.evidence === 'plate') {
      return html`<div class="row-t gap-16 wrap">
        ${h(EM.Photo, { seed: 9, w: 200, h: 130, stamp: 'Pickup photo · Sat 7 Nov 13:02', onClick: () => EM.viewPhoto({ seed: 9, title: 'Pickup photo', stamp: 'Plate read: ' + c.plates[0] }) })}
        <dl class="at-dl" style="flex:1 1 220px"><dt>Seen in photo</dt><dd><span class="tag red">${c.plates[0]}</span></dd><dt>Registered vehicle</dt><dd><span class="tag outline">${c.plates[1]}</span></dd><dt>Plate read confidence</dt><dd>97%</dd><dt>LTA lookup</dt><dd>${c.plates[0]} belongs to another owner</dd></dl></div>`;
    }
    if (c.evidence === 'selfie') {
      return html`<div class="row gap-16 wrap">
        <figure class="col gap-4" style="margin:0">${h(EM.Photo, { seed: 1, kind: 'selfie', w: 120, h: 140, onClick: () => EM.viewPhoto({ seed: 1, kind: 'selfie', title: 'Verified selfie (onboarding)' }) })}<figcaption class="tiny muted">Verified · Myinfo</figcaption></figure>
        <figure class="col gap-4" style="margin:0">${h(EM.Photo, { seed: 2, kind: 'selfie', w: 120, h: 140, onClick: () => EM.viewPhoto({ seed: 2, kind: 'selfie', title: 'Re-check selfie, Fri 6 Nov 07:12' }) })}<figcaption class="tiny muted">Re-check · Fri 6 Nov 07:12</figcaption></figure>
        <div class="col gap-6" style="flex:1 1 160px"><span class="small muted">Face match</span><b class="sora t-danger" style="font-size:28px">41%</b>${h(EM.Progress, { value: 41, tone: 'danger', label: 'Face match 41%' })}<span class="tiny muted">Pass mark 85%</span></div></div>`;
    }
    if (c.evidence === 'pod') {
      return html`<div class="row gap-16 wrap">
        ${(c.orders.length ? c.orders : ['EM-482700', 'EM-482655']).slice(0, 2).map((o, i) => html`<figure key=${o} class="col gap-4" style="margin:0">${h(EM.Photo, { seed: 5, w: 170, h: 120, stamp: 'POD · ' + o, onClick: () => EM.viewPhoto({ seed: 5, title: 'Proof of delivery · ' + o }) })}<figcaption class="tiny muted">${i ? 'Earlier job' : 'Flagged job'} · ${o}</figcaption></figure>`)}
        <div class="col gap-4" style="flex:1 1 150px"><span class="small muted">Image match</span><b class="sora t-warn" style="font-size:28px">100%</b><span class="tiny muted">Same file hash · different job, 2 days apart</span></div></div>`;
    }
    if (c.evidence === 'cancels') {
      return html`<div class="table-wrap"><table class="table compact"><thead><tr><th>When</th><th>What happened</th></tr></thead><tbody>
        ${c.cancels.map(([t, w]) => html`<tr key=${t}><td class="nowrap">${t}</td><td>${w}</td></tr>`)}</tbody></table></div>`;
    }
    if (c.evidence === 'waiting') {
      return h(EM.HBars, { data: [{ label: 'This rider', value: 74, color: '#C4181E' }, { label: 'Fleet average', value: 9 }], format: (v) => v + '%', max: 100 });
    }
    return html`<span class="small muted">${c.outcome || 'No extra evidence attached.'}</span>`;
  }

  /* ---------------- case drawer ---------------- */
  function CasePanel({ id, close }) {
    const s = EM.useStore();
    const c = s.fraudCases.find((x) => x.id === id);
    const [reason, setReason] = useState(c ? c.reason : AT.REASONS[0]);
    if (!c) return html`<div class="modal-bd">${h(EM.Empty, { title: 'Case not found' })}</div>`;
    const me = s.me.name;
    const open = AT.caseOpen(c);
    const lvl = AT.level(c.risk);
    const rider = c.kind === 'rider' && c.subjectId ? AD.rider(c.subjectId) : null;
    const merchant = c.kind === 'merchant' && c.subjectId ? AD.merchant(c.subjectId) : null;
    const href = subjectHref(c);

    const hold = async () => {
      const label = c.kind === 'rider' ? 'Place hold and notify rider' : c.kind === 'promotion' ? 'Pause promotion' : 'Freeze account';
      const ok = await EM.confirm({ title: label + '?', message: c.kind === 'rider' ? 'A hold stops new offers. Current jobs can finish. ' + c.subject + ' is told the reason code and can appeal.' : c.kind === 'promotion' ? c.subject + ' stops working for new redemptions straight away.' : 'Bookings and payments stop for this account until the hold is lifted.', confirmLabel: label, danger: true });
      if (!ok) return;
      EM.set((st) => {
        const x = st.fraudCases.find((y) => y.id === id);
        x.status = 'Hold placed'; x.reason = reason; if (!x.owner) x.owner = st.me.name;
        trail(x, st.me.name + ' · ' + label.toLowerCase() + ' · ' + reason);
        st.riskStats.holdsToday += 1;
        if (x.kind === 'rider') { const rd = st.riders.find((y) => y.id === x.subjectId); if (rd) rd.flags = (rd.flags || []).filter((f) => !/^Risk hold/.test(f)).concat(['Risk hold · ' + x.id + ' · ' + reason.split(' · ')[0]]); }
        if (x.kind === 'merchant' && x.subjectId) { const m = st.merchants.find((y) => y.id === x.subjectId); if (m) m.status = 'On hold'; }
      });
      AD.log(c.kind === 'rider' ? 'Placed risk hold' : c.kind === 'promotion' ? 'Paused promotion' : 'Froze account', c.id, c.subject + ' · ' + reason);
      EM.toast(c.kind === 'rider' ? 'Hold placed · rider notified' : c.kind === 'promotion' ? c.subject + ' paused' : 'Account frozen', { tone: 'warn', sub: c.id + ' · ' + reason.split(' · ')[0] });
    };
    const simple = (logAction, trailText, toast, patch) => {
      upd(id, (x, st) => { if (x.status === 'Open') x.status = 'Investigating'; if (!x.owner) x.owner = st.me.name; trail(x, st.me.name + ' · ' + trailText); if (patch) patch(x, st); });
      AD.log(logAction, c.id, trailText);
      EM.toast(toast, { sub: c.id });
    };
    const reverify = () => simple(c.kind === 'rider' ? 'Requested selfie re-check' : 'Requested KYC re-check', c.kind === 'rider' ? 'asked ' + c.subject + ' for a live selfie re-check within 24 h' : 'asked for director ID and bank proof again', c.kind === 'rider' ? 'Selfie re-check requested' : 'KYC re-check requested',
      (x, st) => { if (x.kind === 'rider') { const rd = st.riders.find((y) => y.id === x.subjectId); if (rd) rd.flags = (rd.flags || []).concat(['Selfie re-check due']); } });
    const blockDevice = async () => {
      const ok = await EM.confirm({ title: 'Block device ' + (c.device || '').split(' · ')[0] + '?', message: 'Any account that signs in on this device is blocked and flagged to the risk team.', confirmLabel: 'Block device', danger: true });
      if (ok) simple('Blocked device', 'blocked device ' + (c.device || '').split(' · ')[0], 'Device blocked', (x) => { x.deviceBlocked = true; });
    };
    const reverse = async () => {
      const amt = c.evidence === 'promo' ? EM.sum(c.redemptions, (x) => x[2]) : 2;
      const ok = await EM.confirm({ title: c.evidence === 'promo' ? 'Reverse ' + c.redemptions.length + ' redemptions?' : 'Refund the approved test charges?', message: c.evidence === 'promo' ? fmt.money(amt) + ' of discounts is charged back to the accounts\' next bookings.' : 'Two approved S$1.00 charges are refunded to the card issuers.', confirmLabel: c.evidence === 'promo' ? 'Reverse ' + fmt.money(amt) : 'Refund ' + fmt.money(amt) });
      if (ok) simple(c.evidence === 'promo' ? 'Reversed promo redemptions' : 'Refunded card-test charges', c.evidence === 'promo' ? 'reversed ' + c.redemptions.length + ' redemptions · ' + fmt.money(amt) : 'refunded 2 charges · ' + fmt.money(amt), c.evidence === 'promo' ? fmt.money(amt) + ' reversed' : 'Charges refunded', (x) => { x.reversed = true; });
    };
    const escalate = async () => {
      const v = await EM.confirm({ title: 'Escalate ' + c.id, input: { label: 'Escalate to', type: 'select', options: ['Benjamin Lee · Risk and compliance', 'Sarah Chua · Super admin', 'Police report via SPF e-services'] }, confirmLabel: 'Escalate' });
      if (!v) return;
      simple('Escalated fraud case', 'escalated to ' + v, 'Case escalated', (x) => { x.escalated = v; if (!/Police/.test(v)) x.owner = v.split(' · ')[0]; });
    };
    const confirmClose = async () => {
      const v = await EM.confirm({ title: 'Confirm fraud and close ' + c.id + '?', message: 'Counts as confirmed this month. The reason code ' + reason.split(' · ')[0] + ' is stored with the outcome.', input: { label: 'Outcome', placeholder: 'For example: rider suspended, appeal window 14 days', multiline: true }, confirmLabel: 'Confirm and close' });
      if (v === false) return;
      upd(id, (x, st) => { x.status = 'Actioned'; x.reason = reason; x.outcome = v; trail(x, st.me.name + ' · confirmed fraud · ' + reason + ' · ' + v); st.riskStats.confirmedMonth += 1; });
      AD.log('Confirmed fraud case', c.id, reason + ' · ' + v);
      EM.toast('Case closed as confirmed', { sub: c.id + ' · ' + reason.split(' · ')[0] });
    };
    const dismiss = async () => {
      const v = await EM.confirm({ title: 'Dismiss ' + c.id + ' as a false positive?', message: 'Any hold is lifted and the rule owner is told so the threshold can be tuned.', input: { label: 'Why is it a false positive?', placeholder: 'For example: family members share one card', multiline: true }, confirmLabel: 'Dismiss case' });
      if (v === false) return;
      EM.set((st) => {
        const x = st.fraudCases.find((y) => y.id === id);
        x.status = 'Dismissed'; x.outcome = 'False positive · ' + v; trail(x, st.me.name + ' · dismissed as false positive · ' + v); st.riskStats.dismissedMonth += 1;
        if (x.kind === 'rider') { const rd = st.riders.find((y) => y.id === x.subjectId); if (rd) rd.flags = (rd.flags || []).filter((f) => !f.includes(x.id)); }
        if (x.kind === 'merchant' && x.subjectId) { const m = st.merchants.find((y) => y.id === x.subjectId); if (m && m.status === 'On hold') m.status = 'Pending KYC'; }
      });
      AD.log('Dismissed fraud case', c.id, 'False positive · ' + v);
      EM.toast('Case dismissed', { tone: 'info', sub: 'Hold lifted · rule owner notified' });
    };
    const reopen = () => { upd(id, (x, st) => { x.status = 'Investigating'; trail(x, st.me.name + ' · reopened the case'); }); AD.log('Reopened fraud case', c.id); EM.toast('Case reopened', { tone: 'info', sub: c.id }); };
    const takeIt = () => { upd(id, (x, st) => { x.owner = st.me.name; if (x.status === 'Open') x.status = 'Investigating'; trail(x, 'Assigned to ' + st.me.name); }); AD.log('Took fraud case', c.id); EM.toast('Assigned to you', { tone: 'info', sub: c.id }); };

    return html`<div class="modal-bd col at-bd" style="gap:18px">
        <div class="row wrap gap-6">
          ${h(EM.Pill, { tone: AT.LEVEL_TONE[lvl] }, lvl + ' risk · ' + c.risk)}
          ${h(EM.Pill, { tone: AT.CASE_TONE[c.status] }, c.status)}
          ${c.rules.map((r) => html`<span class="tag outline" key=${r}>${r}</span>`)}
          ${c.deviceBlocked ? html`<span class="tag red">Device blocked</span>` : null}${c.reversed ? html`<span class="tag ok">Reversed</span>` : null}${c.escalated ? html`<span class="tag warn">Escalated</span>` : null}
        </div>
        <div class="card alt row gap-12" style="padding:12px 14px">
          ${h(EM.Avatar, { name: c.subject, size: 40 })}
          <div class="col grow" style="min-width:0">
            ${href ? html`<a class="at-link" href=${'#' + href} onClick=${() => close()}>${c.subject}</a>` : html`<b>${c.subject}</b>`}
            <span class="tiny muted">${c.sub} · raised ${AT.when(c.raisedDate, c.raisedAt)} · owner ${c.owner || 'unassigned'}</span>
            ${rider ? html`<span class="tiny muted">${EM.vehicle(rider.vehicle).full} · ${rider.plate} · ${rider.status} · rating ${rider.rating} · ${fmt.num(rider.trips)} trips</span>` : merchant ? html`<span class="tiny muted">${merchant.plan} · ${merchant.status} · since ${fmt.dateMed(merchant.since)}</span>` : null}
          </div>
          ${open && c.owner !== me ? html`<button type="button" class="btn btn-secondary btn-sm" onClick=${takeIt}>Assign to me</button>` : null}
        </div>
        <section class="col gap-8"><h3 class="h3">Signals</h3>
          <ul class="list" style="margin:0;padding:0;list-style:none">${c.signals.map(([ic, tone, t]) => html`<li key=${t} class="list-row" style="min-height:40px;padding:8px 0"><span class=${'ico ' + (tone === 'danger' ? 'red' : tone)} style="width:30px;height:30px">${EM.icon(ic, 16)}</span><span class="small">${t}</span></li>`)}</ul>
        </section>
        <section class="col gap-8"><h3 class="h3">Evidence</h3><${Evidence} c=${c} /></section>
        <dl class="at-dl">
          <dt>Linked orders</dt><dd>${c.orders.length ? c.orders.map((o, i) => html`${i ? ', ' : ''}<a class="ref" href=${'#/orders/' + o} onClick=${() => close()}>${o}</a>`) : 'None'}</dd>
          <dt>Device</dt><dd>${c.device || '—'}</dd>
          ${c.merchantId ? html`<dt>Merchant</dt><dd>${h(AT.MerchantRef, { id: c.merchantId })}</dd>` : null}
          ${!open ? html`<dt>Outcome</dt><dd>${c.outcome || c.status}</dd>` : null}
        </dl>
        ${open ? html`<section class="card col gap-10" style="padding:14px">
          <${EM.Field} label="Reason code" hint="Holds and suspensions need a reason code; the person can appeal."><select class="select" value=${reason} onChange=${(e) => setReason(e.target.value)} aria-label="Reason code">${AT.REASONS.map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
          ${c.status !== 'Hold placed' ? html`<button type="button" class="btn btn-primary" onClick=${hold}>${EM.icon(c.kind === 'promotion' ? 'pause' : 'lock', 16)}${c.kind === 'rider' ? 'Place hold and notify rider' : c.kind === 'promotion' ? 'Pause promotion' : 'Freeze account'}</button>`
            : h(EM.Note, { tone: 'warn', icon: 'lock' }, 'Hold in place. New offers and bookings are stopped until the case is closed.')}
          <div class="g-2">
            <button type="button" class="btn btn-secondary btn-sm" onClick=${reverify}>${EM.icon(c.kind === 'rider' ? 'scan-face' : 'file-search', 16)}${c.kind === 'rider' ? 'Ask for selfie re-check' : 'Require re-verification'}</button>
            <button type="button" class="btn btn-secondary btn-sm" disabled=${!c.device || c.deviceBlocked} onClick=${blockDevice}>${EM.icon('smartphone', 16)}${c.deviceBlocked ? 'Device blocked' : 'Block device'}</button>
            ${c.evidence === 'promo' || c.evidence === 'card' ? html`<button type="button" class="btn btn-secondary btn-sm" disabled=${c.reversed} onClick=${reverse}>${EM.icon('undo-2', 16)}${c.evidence === 'promo' ? 'Reverse redemptions' : 'Refund test charges'}</button>` : null}
            <button type="button" class="btn btn-secondary btn-sm" onClick=${escalate}>${EM.icon('arrow-up-right', 16)}Escalate</button>
          </div>
          <div class="row gap-8 wrap">
            <button type="button" class="btn btn-dark btn-sm grow" onClick=${confirmClose}>${EM.icon('circle-check', 16)}Confirm and close</button>
            <button type="button" class="btn btn-link" onClick=${dismiss}>Dismiss as false positive</button>
          </div>
          <span class="tiny muted">Suspensions need a reason code; the rider can appeal. A hold stops new offers; current jobs can finish.</span>
        </section>` : html`<button type="button" class="btn btn-secondary" onClick=${reopen}>${EM.icon('rotate-ccw', 16)}Reopen case</button>`}
        <section class="col gap-8"><h3 class="h3">Audit trail</h3>
          ${h(EM.Timeline, { items: c.trail.slice().reverse().map((t, i) => ({ time: AT.when(t.date, t.at), title: t.text, state: i === 0 ? 'current' : 'done' })) })}
        </section>
      </div>`;
  }

  /* ---------------- page ---------------- */
  function Risk({ query }) {
    const s = EM.useStore();
    const [q, setQ] = useState({ v: 'open', n: 0 });
    useEffect(() => { if (query.case) setTimeout(() => openCase(query.case), 80); }, []);
    const cases = s.fraudCases;
    const open = cases.filter(AT.caseOpen);
    const high = open.filter((c) => c.risk >= 80);
    const st = s.riskStats;
    const byKind = (k) => open.filter((c) => c.kind === k).length;
    const oldestHigh = high.slice().sort((a, b) => (a.raisedDate + a.raisedAt).localeCompare(b.raisedDate + b.raisedAt))[0];

    const setRule = (id, patch, what) => {
      EM.set((x) => { const r = x.riskRules.find((y) => y.id === id); if (r) Object.assign(r, patch); });
      AD.log('Changed fraud rule', id, what);
      EM.toast('Rule ' + id + ' updated', { sub: what });
    };
    const manage = () => AT.flash('rules');
    const exportCsv = () => AT.csv('fraud-cases-' + TODAY + '.csv', ['Case', 'Type', 'Subject', 'Kind', 'Risk', 'Level', 'Raised', 'Owner', 'Status', 'Rules', 'Reason'],
      cases.map((c) => [c.id, c.type, c.subject, KIND_LABEL[c.kind], c.risk, AT.level(c.risk), c.raisedDate + ' ' + c.raisedAt, c.owner || '', c.status, c.rules.join(' '), c.reason]));

    const cols = [
      { key: 'id', label: 'ID', render: (c) => html`<span class="ref nowrap">${c.id}</span>` },
      { key: 'type', label: 'Type', render: (c) => html`<span class="small strong">${c.type}</span>` },
      { key: 'subject', label: 'Subject', render: (c) => { const href = subjectHref(c); return html`<div class="col" style="min-width:150px;max-width:260px">${href ? html`<a class="at-link small" href=${'#' + href}>${c.subject}</a>` : html`<span class="small strong">${c.subject}</span>`}<span class="tiny muted">${/^Rider /.test(c.sub) ? c.sub : KIND_LABEL[c.kind] + ' · ' + c.sub}</span></div>`; } },
      { key: 'risk', label: 'Risk', num: true, render: (c) => html`<div class="row gap-8" style="justify-content:flex-end">${h(AT.Score, { v: c.risk })}${h(EM.Pill, { tone: AT.LEVEL_TONE[AT.level(c.risk)] }, AT.level(c.risk))}</div>` },
      { key: 'raised', label: 'Raised', render: (c) => html`<span class="nowrap">${c.raisedDate === TODAY ? 'Today ' + c.raisedAt : AT.when(c.raisedDate)}</span>`, sortValue: (c) => c.raisedDate + c.raisedAt },
      { key: 'owner', label: 'Owner', render: (c) => h(AT.Person, { name: c.owner, size: 24 }), sortValue: (c) => c.owner || 'zz' },
      { key: 'status', label: 'Status', render: (c) => h(EM.Pill, { tone: AT.CASE_TONE[c.status] }, c.status) },
    ];
    const match = (c, v) => (v === 'closed' ? !AT.caseOpen(c) : !AT.caseOpen(c) ? false : v === 'high' ? c.risk >= 80 : v === 'riders' ? c.kind === 'rider' : v === 'merchants' ? c.kind === 'merchant' : v === 'promos' ? c.kind === 'promotion' : v === 'holds' ? c.status === 'Hold placed' : true);

    return html`<${AD.Shell} active="risk">
      <${EM.PageHeader} eyebrow="Risk" title="Fraud cases" sub="Rules flag cases automatically · an analyst confirms before any action"
        actions=${html`<button type="button" class="btn btn-secondary" onClick=${exportCsv}>${EM.icon('download', 18)}Export CSV</button><button type="button" class="btn btn-secondary" onClick=${manage}>${EM.icon('sliders-horizontal', 18)}Manage rules</button>`} />
      <section aria-label="Risk figures" class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))">
        <${EM.Kpi} label="Open cases" value=${open.length} sub=${byKind('rider') + ' riders · ' + byKind('merchant') + ' merchants · ' + byKind('promotion') + ' promotion'} onClick=${() => setQ({ v: 'open', n: q.n + 1 })} />
        <${EM.Kpi} label="High risk" value=${high.length} badge=${high.some((c) => c.raisedDate === TODAY) ? h(EM.Pill, { tone: 'danger' }, high.filter((c) => c.raisedDate === TODAY).length + ' new today') : null} sub=${oldestHigh ? 'Oldest raised ' + fmt.dayShort(oldestHigh.raisedDate) : 'None open'} onClick=${() => setQ({ v: 'high', n: q.n + 1 })} />
        <${EM.Kpi} label="Holds placed today" value=${st.holdsToday} sub="All with reason codes · 0 appeals yet" onClick=${() => setQ({ v: 'holds', n: q.n + 1 })} />
        <${EM.Kpi} label="Confirmed this month" value=${st.confirmedMonth} sub=${st.dismissedMonth + ' dismissed as false positives'} onClick=${() => setQ({ v: 'closed', n: q.n + 1 })} />
      </section>

      <${EM.DataTable} key=${'fq-' + q.v + q.n} title="Cases" sub="Sorted by risk, then newest · select a case to review it" rows=${cases} columns=${cols} pageSize=${10}
        initialSort=${{ key: 'risk', dir: 'desc' }} onRowClick=${(c) => openCase(c.id)} rowClass=${(c) => (c.risk >= 80 && AT.caseOpen(c) ? 'sel' : '')}
        search=${{ placeholder: 'Search case, subject, rule or owner', keys: ['id', 'type', 'subject', 'sub', 'owner', 'rules'] }}
        tabs=${{ value: q.v, options: [{ value: 'open', label: 'All open' }, { value: 'high', label: 'High risk' }, { value: 'riders', label: 'Riders' }, { value: 'merchants', label: 'Merchants' }, { value: 'promos', label: 'Promotions' }, { value: 'holds', label: 'Holds' }, { value: 'closed', label: 'Closed' }], match }}
        filters=${[{ key: 'type', label: 'Type', all: 'All case types', options: Array.from(new Set(cases.map((c) => c.type))) }, { key: 'owner', label: 'Owner', all: 'Any owner', options: [{ value: '__none', label: 'Unassigned' }].concat(Array.from(new Set(cases.map((c) => c.owner).filter(Boolean)))), match: (c, v) => (v === '__none' ? !c.owner : c.owner === v) }]} />

      <section class="card flush" id="rules" style="overflow:hidden">
        <div class="card-hd pad"><div class="col gap-2"><h2 class="h2">Rules</h2><span class="tiny muted">Rules only flag or hold · people decide · changes are logged</span></div>
          <span class="tiny muted">${s.riskRules.filter((r) => r.on).length} of ${s.riskRules.length} on · last 7 days</span></div>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Rule</th><th>Checks for</th><th>Threshold</th><th>When it fires</th><th class="num">Flagged</th><th class="num">Confirmed</th><th>On</th></tr></thead>
          <tbody>${s.riskRules.map((r) => html`<tr key=${r.id} style=${r.on ? '' : 'opacity:.6'}>
            <td class="ref nowrap">${r.id}</td><td class="small" style="min-width:220px">${r.checks}</td>
            <td>${r.threshold == null ? html`<span class="tiny muted">Any match</span>` : html`<span class="row gap-6"><input class="input sm tnum" style="width:76px" type="number" min="1" aria-label=${'Threshold for ' + r.id} value=${r.threshold}
                onChange=${(e) => { const v = Number(e.target.value); if (!(v > 0)) { EM.toast('Threshold must be above 0', { tone: 'danger' }); e.target.value = r.threshold; return; } if (v !== r.threshold) setRule(r.id, { threshold: v }, 'Threshold ' + r.threshold + ' → ' + v + ' ' + r.unit); }} /><span class="tiny muted">${r.unit}</span></span>`}</td>
            <td><select class="select sm" style="width:auto" aria-label=${'Action for ' + r.id} value=${r.action} onChange=${(e) => setRule(r.id, { action: e.target.value }, 'Action ' + r.action + ' → ' + e.target.value)}><option value="Flag">Flag only</option><option value="Flag and hold">Flag and hold</option></select></td>
            <td class="num">${r.flagged}</td><td class="num">${r.confirmed}</td>
            <td><button type="button" role="switch" class="switch" aria-checked=${!!r.on} aria-label=${'Rule ' + r.id + (r.on ? ' is on' : ' is off')} onClick=${() => setRule(r.id, { on: !r.on }, r.on ? 'Turned off' : 'Turned on')}></button></td></tr>`)}</tbody>
        </table></div>
      </section>
    </${AD.Shell}>`;
  }

  EM.screen('/risk', Risk, { code: 'C03', title: 'Fraud cases', flow: 'trust' });
})();
