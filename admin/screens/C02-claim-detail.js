/* C02 · Claim detail — summary, evidence gallery (enlarge + side-by-side compare), trip timeline, policy check,
   rider statement (request → simulated reply), decision panel (approve / partial / reject, reason codes, who pays,
   payout method, ledger and customer message preview, approval limit), notes, activity log, reopen. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const AD = window.AD;
  const AT = window.AT;
  const fmt = EM.fmt;
  const TODAY = EM.TODAY;

  const REASONS = {
    approve: ['CL-01 · Damage in transit confirmed', 'CL-02 · Item lost in transit', 'CL-03 · Late delivery compensation', 'CL-09 · Goodwill'],
    partial: ['CL-04 · Shared responsibility (packaging)', 'CL-05 · Claim above the evidenced loss', 'CL-06 · Depreciated or salvage value'],
    reject: ['CL-R1 · Damage not shown in delivery evidence', 'CL-R2 · Filed after the claim window', 'CL-R3 · More than the declared value', 'CL-R4 · Packaging not suitable for transport', 'CL-R5 · Prohibited or undeclared item'],
  };
  const BEARERS = { platform: 'Platform pays (claims expense)', rider: 'Deduct from rider earnings', insurer: 'Insurer (goods-in-transit policy)' };
  const EXCESS = 100;
  const upd = (id, fn) => EM.set((s) => { const c = s.claims.find((x) => x.id === id); if (c) fn(c, s); });
  const act = (c, who, text) => c.activity.push({ date: TODAY, at: EM.nowHM(), who, text });

  const STATEMENTS = {
    'CLM-10293': 'I braked hard on Nicoll Highway when a car cut into my lane. The top carton on the stack shifted and the corner got pressed. I told the customer at drop-off and he wrote it on the signature note. The stack was 6 cartons high when the kitchen loaded it.',
  };
  const statementFor = (c) => STATEMENTS[c.id] || 'The goods were loaded by the merchant. I drove normally and nothing moved during the trip. I did not see any damage at drop-off and the recipient signed without comment.';

  /* evidence for a claim: real order events when the order exists, otherwise a plausible set */
  function evidenceOf(c, o) {
    const base = c.golden
      ? [{ seed: 2, kind: 'load', title: 'Pickup photo 1', cap: '08:24 · 18 cartons, intact', stamp: 'Fri 6 Nov 08:24 · GPS' }, { seed: 6, kind: 'load', title: 'Pickup photo 2', cap: '08:25 · stacked 6 high, strapped', stamp: 'Fri 6 Nov 08:25 · GPS' },
        { seed: 7, kind: 'load', title: 'Drop-off photo', cap: '08:50 · 1 carton dented on corner', stamp: 'Fri 6 Nov 08:50 · GPS' }, { seed: 3, kind: 'load', title: 'Merchant photo', cap: 'Fri 6 Nov 11:18 · from Siti Rahman', stamp: 'Merchant app · 11:18' },
        { seed: 1, kind: 'signature', title: 'Signature', cap: '08:51 · Jason Lim · “1 carton damaged corner”', stamp: '08:51' }]
      : [{ seed: 4, kind: 'load', title: 'Pickup photo', cap: c.orderAt + ' · goods intact', stamp: fmt.dayShort(c.orderDate) + ' · GPS' }, { seed: 8, kind: 'load', title: 'Drop-off photo', cap: 'At delivery', stamp: fmt.dayShort(c.orderDate) + ' · GPS' },
        { seed: 5, kind: 'load', title: 'Merchant photo', cap: AT.when(c.filedDate, c.filedAt) + ' · from ' + c.filedBy, stamp: 'Merchant app' }, { seed: 0, kind: 'signature', title: 'Signature', cap: 'Signed at drop-off', stamp: 'Signature' }];
    return base;
  }
  function timelineOf(c, o) {
    if (o) {
      const items = o.events.map(([t, title]) => ({ time: t, title, state: /claim/i.test(title) ? 'warn' : 'done' }));
      if (c.golden) {
        items.push({ time: '08:38', title: 'Hard-braking event · Nicoll Highway', sub: 'Telematics: 0.52 g deceleration at 46 km/h', state: 'warn' });
        items.push({ time: '08:49', title: 'Arrived at Raffles Place outlet', state: 'done' });
        items.forEach((it) => { if (/^Delivered/.test(it.title)) it.sub = 'Note on signature: “1 carton damaged corner”'; });
      }
      return items.sort((a, b) => a.time.localeCompare(b.time));
    }
    const t0 = fmt.toMins(c.orderAt);
    return [{ time: fmt.hm(t0), title: 'Booked by ' + c.filedBy }, { time: fmt.hm(t0 + 3), title: 'Rider accepted' }, { time: fmt.hm(t0 + 22), title: 'Picked up · ' + c.items }, { time: fmt.hm(t0 + 58), title: 'Delivered · proof captured' }]
      .map((x) => Object.assign({ state: 'done' }, x));
  }
  function policyOf(c, o) {
    const delDate = c.orderDate;
    const days = EM.daysBetween(delDate, c.filedDate);
    const per = c.qty > 1 ? EM.round2(c.declared / c.qty) : c.declared;
    const list = [
      [days <= 7, 'Claim window', days === 0 ? 'Filed on the delivery day (window is 7 days)' : 'Filed ' + fmt.plural(days, 'day') + ' after delivery (window is 7 days)'],
      [c.claimed <= c.declared, 'Within declared value', fmt.money(c.claimed) + ' claimed of ' + fmt.money(c.declared) + ' declared'],
      [c.claimed <= 1000, 'Liability cap', 'Standard cover pays up to S$1,000 per order. Extra cover to S$5,000 was not bought.'],
    ];
    if (c.qty > 1) list.push([c.claimed <= per * Math.max(1, Math.ceil(c.claimed / per)), 'Per-item value', fmt.money(c.declared) + ' ÷ ' + c.qty + ' items = ' + fmt.money(per) + ' each' + (c.golden ? ' · claim matches 1 carton' : '')]);
    if (c.golden) {
      list.push([false, 'Packaging guidelines', 'Cartons should be stacked no more than 5 high with corner protectors. Pickup photo 2 shows 6 high, no protectors.']);
      list.push([true, 'Damage recorded at delivery', 'Drop-off photo and signature note both show the dented carton']);
      list.push([true, 'Rider involvement', 'Hard braking at 08:38 and the rider\'s own chat message support transit damage']);
    } else {
      list.push([c.type !== 'Damaged goods' || c.id.endsWith('3') === false, 'Damage recorded at delivery', c.type === 'Damaged goods' ? 'Check the drop-off photo for visible damage' : 'Not applicable for ' + c.type.toLowerCase()]);
    }
    return list;
  }

  /* apply a final decision (used for my own decision and for the second approver in the demo) */
  function applyDecision(id, d, actor) {
    let cn = null, rf = null;
    EM.set((st) => {
      const c = st.claims.find((x) => x.id === id); if (!c) return;
      if (d.outcome !== 'reject') {
        if (d.method === 'credit') {
          cn = AT.nextCN(st);
          st.merchantInvoices.push({ kind: 'cn', id: cn, merchantId: c.merchantId, merchant: c.merchant, issued: TODAY, invoiceId: null, appliesTo: 'November 2026 statement', amount: d.amount, reason: 'Claim settlement · ' + c.id, status: 'Issued', by: actor, ref: c.orderId });
          const m = st.merchants.find((x) => x.id === c.merchantId); if (m) m.creditUsed = EM.round2(Math.max(0, m.creditUsed - d.amount));
        } else rf = 'RF-2026-11-' + AT.pad(400 + st.claims.filter((x) => x.decision && x.decision.refund).length + 12);
      }
      c.status = d.outcome === 'reject' ? 'Rejected' : d.amount < c.claimed ? 'Partially approved' : 'Approved';
      c.decision = Object.assign({}, d, { cn, refund: rf, by: actor, date: TODAY, at: EM.nowHM() });
      c.pending = null;
      act(c, actor, d.outcome === 'reject' ? 'Rejected the claim · ' + d.reason : 'Approved ' + fmt.money(d.amount) + ' of ' + fmt.money(c.claimed) + ' · ' + d.reason + (cn ? ' · credit note ' + cn : rf ? ' · refund ' + rf : ''));
      if (d.outcome !== 'reject' && d.bearer === 'rider') act(c, 'System', 'Rider deduction of ' + fmt.money(d.amount) + ' scheduled for the payout on Wed 18 Nov · rider notified with appeal link');
      act(c, 'System', 'Decision message sent to ' + c.filedBy + ' by email and in the merchant app');
    });
    return { cn, rf };
  }

  function ClaimDetail({ params }) {
    const s = EM.useStore();
    const c = s.claims.find((x) => x.id === params.id);
    const [outcome, setOutcome] = useState('approve');
    const [amt, setAmt] = useState('');
    const [reason, setReason] = useState(REASONS.approve[0]);
    const [bearer, setBearer] = useState('platform');
    const [method, setMethod] = useState('credit');
    const [msg, setMsg] = useState(null);
    const [note, setNote] = useState('');
    const [touched, setTouched] = useState(false);
    if (!c) {
      return html`<${AD.Shell} active="support"><${EM.PageHeader} eyebrow=${h(EM.Crumbs, { items: [['Support', '/support'], ['Claims', '/support?tab=claims']] })} title=${params.id} />
        ${h(EM.Empty, { icon: 'search-x', title: 'Claim not found', sub: 'It may have been merged or the link is wrong.', action: html`<a class="btn btn-secondary" href="#/support?tab=claims">All claims</a>` })}</${AD.Shell}>`;
    }
    const o = AD.order(c.orderId);
    const rider = c.riderId ? AD.rider(c.riderId) : null;
    const riderName = rider ? rider.name : 'the rider';
    const me = s.me;
    const limit = AT.myLimit();
    const open = AT.claimOpen(c);
    const daysLeft = AT.daysLeft(c.decideBy);
    const step = AT.CLAIM_STEP[c.status];
    const contact = AT.first(c.filedBy);
    const mShort = c.merchant.replace(/ Pte Ltd$/, '');

    /* decision form */
    const amount = outcome === 'approve' ? c.claimed : outcome === 'partial' ? Number(amt) : 0;
    const errs = {};
    if (outcome === 'partial') { if (!(amount > 0)) errs.amt = 'Enter an amount'; else if (amount >= c.claimed) errs.amt = 'Must be less than ' + fmt.money(c.claimed) + ' (use Approve for the full amount)'; }
    if (!reason) errs.reason = 'Choose a reason code';
    if (outcome !== 'reject' && bearer === 'insurer' && amount < EXCESS) errs.bearer = 'Below the ' + fmt.money(EXCESS, { dp: 0 }) + ' policy excess. The platform or rider pays claims under ' + fmt.money(EXCESS, { dp: 0 }) + '.';
    const valid = !Object.keys(errs).length;
    const overLimit = outcome !== 'reject' && amount > limit;
    const nextCN = AT.nextCN(s);
    const template = outcome === 'reject'
      ? `Hi ${contact}, we have reviewed claim ${c.id} for ${c.orderId} and cannot approve it: ${reason ? reason.split(' · ')[1].toLowerCase() : 'see the reason below'}. If you have more evidence, reply within 14 days and we will look again.`
      : `Hi ${contact}, we have ${outcome === 'partial' ? 'partly ' : ''}approved claim ${c.id} for ${c.orderId} (“${c.issue}”): ${fmt.money(amount || 0)}${outcome === 'partial' ? ' of the ' + fmt.money(c.claimed) + ' claimed, because of ' + (reason ? reason.split(' · ')[1].toLowerCase() : 'the evidence') : ''}. ${method === 'credit' ? 'A credit note will appear on ' + mShort + '\'s November statement.' : 'The refund reaches your account within 5 working days.'} Sorry for the trouble.`;
    const message = msg == null ? template : msg;
    const pickOutcome = (v) => { setOutcome(v); setReason(v === 'reject' ? '' : REASONS[v][0]); setMsg(null); setTouched(false); };
    const debit = bearer === 'rider' ? 'Rider receivable · ' + riderName : bearer === 'insurer' ? 'Insurance receivable · goods in transit' : 'Claims expense';
    const credit = method === 'credit' ? 'Corporate receivables · ' + mShort : 'Cash at bank · refund to ' + mShort;

    const decide = async () => {
      setTouched(true);
      if (!valid) return;
      const d = { outcome, amount: outcome === 'reject' ? 0 : amount, reason, bearer, method, message };
      if (overLimit) {
        const ok = await EM.confirm({ title: 'Send for approval?', message: `${fmt.money(amount)} is above your limit of ${fmt.money(limit, { dp: 0 })}. Vikram Nair (Support lead) will be asked to approve it.`, confirmLabel: 'Send for approval' });
        if (!ok) return;
        upd(c.id, (x) => { x.status = 'Decision'; x.pending = Object.assign({}, d, { by: me.name, date: TODAY, at: EM.nowHM() }); x.assignee = 'Vikram Nair'; act(x, me.name, 'Proposed ' + fmt.money(amount) + ' · sent to Vikram Nair for approval (above S$' + limit + ' limit)'); });
        AD.log('Sent claim for approval', c.id, fmt.money(amount) + ' · above ' + me.role.toLowerCase() + ' limit · to Vikram Nair');
        EM.toast('Sent to Vikram Nair for approval', { tone: 'info', sub: c.id + ' · ' + fmt.money(amount) });
        return;
      }
      const title = outcome === 'reject' ? 'Reject claim ' + c.id + '?' : 'Approve ' + fmt.money(amount) + ' for ' + c.id + '?';
      const lines = outcome === 'reject' ? reason : [reason, BEARERS[bearer], method === 'credit' ? 'Credit note ' + nextCN + ' on the November statement' : 'Refund to ' + mShort].join(' · ');
      const ok = await EM.confirm({ title, message: lines + '. ' + c.filedBy + ' gets the message shown in the preview.', confirmLabel: outcome === 'reject' ? 'Reject claim' : 'Approve ' + fmt.money(amount), danger: outcome === 'reject', confirmKind: outcome === 'reject' ? null : 'primary' });
      if (!ok) return;
      const res = applyDecision(c.id, d, me.name);
      if (outcome === 'reject') AD.log('Rejected claim', c.id, reason + ' · ' + c.merchant + ' · ' + c.orderId);
      else AD.log(outcome === 'partial' ? 'Approved claim (partial)' : 'Approved claim', c.id, `${fmt.money(amount)} of ${fmt.money(c.claimed)} · ${reason} · ${BEARERS[bearer].toLowerCase()}${res.cn ? ' · credit note ' + res.cn : ' · refund ' + res.rf}`);
      EM.toast(outcome === 'reject' ? 'Claim rejected' : 'Claim approved · ' + fmt.money(amount), { tone: outcome === 'reject' ? 'warn' : 'success', sub: res.cn ? 'Credit note ' + res.cn + ' issued to ' + mShort : res.rf ? 'Refund ' + res.rf + ' queued' : c.filedBy + ' has been told' });
    };
    const approveAsLead = async () => {
      const p = c.pending; if (!p) return;
      const ok = await EM.confirm({ title: 'Approve as Vikram Nair?', message: 'Demo: the Support lead reviews the proposal and approves it as the second person.', confirmLabel: 'Approve ' + fmt.money(p.amount) });
      if (!ok) return;
      const res = applyDecision(c.id, p, 'Vikram Nair');
      AT.logAs('Vikram Nair', p.amount < c.claimed ? 'Approved claim (partial)' : 'Approved claim', c.id, `${fmt.money(p.amount)} of ${fmt.money(c.claimed)} · second approval for ${p.by}${res.cn ? ' · credit note ' + res.cn : ''}`);
      EM.toast('Approved by Vikram Nair', { sub: res.cn ? 'Credit note ' + res.cn : c.id });
    };
    const withdraw = () => { upd(c.id, (x) => { x.pending = null; x.status = 'In review'; x.assignee = me.name; act(x, me.name, 'Withdrew the approval request'); }); AD.log('Withdrew claim approval request', c.id); EM.toast('Approval request withdrawn', { tone: 'info' }); };
    const reopen = async () => {
      const r = await EM.confirm({ title: 'Reopen ' + c.id + '?', message: c.decision && c.decision.cn ? 'Credit note ' + c.decision.cn + ' will be voided and the amount added back to ' + mShort + '\'s balance.' : 'The claim goes back to review.', input: { label: 'Reason for reopening', placeholder: 'For example: merchant sent new evidence', multiline: true }, confirmLabel: 'Reopen claim' });
      if (r === false) return;
      const old = c.decision;
      EM.set((st) => {
        const x = st.claims.find((y) => y.id === c.id);
        if (old && old.cn) {
          const cnDoc = st.merchantInvoices.find((d) => d.id === old.cn);
          if (cnDoc && cnDoc.status !== 'Voided') { cnDoc.status = 'Voided'; const m = st.merchants.find((y) => y.id === x.merchantId); if (m) m.creditUsed = EM.round2(m.creditUsed + old.amount); }
        }
        x.history = (x.history || []).concat([old]);
        x.decision = null; x.status = 'In review'; x.assignee = st.me.name;
        act(x, st.me.name, 'Reopened the claim · ' + r + (old && old.cn ? ' · ' + old.cn + ' voided' : ''));
      });
      AD.log('Reopened claim', c.id, r + (old && old.cn ? ' · credit note ' + old.cn + ' voided' : ''));
      EM.toast('Claim reopened', { tone: 'info', sub: old && old.cn ? old.cn + ' voided' : c.id });
      setMsg(null);
    };
    const assign = async () => {
      const v = await EM.confirm({ title: 'Save and assign', message: 'Your draft (' + (outcome === 'reject' ? 'reject' : fmt.money(amount || 0)) + ') is saved on the claim for the next person.', input: { label: 'Assign to', type: 'select', options: ['Vikram Nair', 'Joyce Ong', 'Grace Lim', 'Daniel Koh'] }, confirmLabel: 'Assign' });
      if (!v) return;
      upd(c.id, (x) => { x.assignee = v; x.draft = { outcome, amount, reason, bearer, method }; act(x, me.name, 'Saved a draft decision and assigned to ' + v); });
      AD.log('Assigned claim', c.id, 'To ' + v + ' · draft ' + (outcome === 'reject' ? 'reject' : fmt.money(amount || 0)));
      EM.toast('Claim assigned to ' + v, { sub: 'Draft decision saved' });
    };
    const requestStatement = () => {
      upd(c.id, (x) => { x.riderStatement = { status: 'requested', date: TODAY, at: EM.nowHM() }; act(x, me.name, 'Asked ' + riderName + ' for a statement in the rider app'); });
      AD.log('Requested rider statement', c.id, riderName);
      EM.toast('Statement requested', { tone: 'info', sub: riderName + ' has 48 hours to reply in the app' });
      setTimeout(() => {
        const x = EM.state().claims.find((y) => y.id === c.id);
        if (!x || !x.riderStatement || x.riderStatement.status !== 'requested') return;
        upd(c.id, (y) => { y.riderStatement = { status: 'received', date: TODAY, at: EM.nowHM(), text: statementFor(c) }; act(y, riderName, 'Sent a statement from the rider app'); });
        EM.toast('Statement received', { icon: 'message-square-text', sub: 'From ' + riderName });
      }, 3500);
    };
    const addNote = () => {
      const t = note.trim(); if (!t) return;
      upd(c.id, (x) => { x.notes.push({ who: me.name, date: TODAY, at: EM.nowHM(), text: t }); act(x, me.name, 'Added an internal note'); });
      AD.log('Added note to claim', c.id, t.length > 80 ? t.slice(0, 77) + '…' : t);
      setNote(''); EM.toast('Note added', { sub: 'Visible to staff only' });
    };
    const ev = evidenceOf(c, o);
    const compare = () => EM.modal({ size: 'xl', title: 'Compare evidence · ' + c.id, sub: 'Pickup, drop-off and merchant photos side by side',
      body: html`<div class="g-3">${ev.filter((e) => e.kind === 'load').slice(0, 1).concat(ev.filter((e) => /Drop-off|Merchant/.test(e.title))).map((e) => html`<figure key=${e.title} class="col gap-6" style="margin:0">
        ${h(EM.Photo, { seed: e.seed, kind: e.kind, w: '100%', h: 240, stamp: e.stamp })}<figcaption class="col"><b class="small">${e.title}</b><span class="tiny muted">${e.cap}</span></figcaption></figure>`)}</div>
        ${c.golden ? html`<div class="mt-16">${h(EM.Note, { tone: 'info', title: 'What to look for' }, 'The top-right carton is square at pickup and dented at the corner on drop-off. The merchant photo shows the same carton opened.')}</div>` : null}` });

    const steps = [
      ['Submitted', 'Done · ' + fmt.dayShort(c.filedDate) + ' ' + c.filedAt],
      ['Evidence review', step > 1 ? 'Done' : step === 1 ? 'Current · since ' + (c.reviewSince || fmt.dayShort(EM.addDays(c.filedDate, 1)) + ' 10:00') : 'Next'],
      ['Decision', c.decision ? (c.status === 'Rejected' ? 'Rejected' : 'Approved') + ' · ' + fmt.dayShort(c.decision.date) + ' ' + c.decision.at : c.pending ? 'Waiting for Vikram Nair' : 'By ' + fmt.dayShort(c.decideBy) + ', 18:00'],
      ['Payout', c.status === 'Rejected' ? 'Not applicable' : c.decision ? (c.status === 'Paid' ? 'Paid · ' + (c.decision.cn || 'refund') : (c.decision.cn ? 'Credit note ' + c.decision.cn : 'Refund queued') + ' · within 5 working days') : 'Within 5 working days of decision'],
    ];
    const rs = c.riderStatement;

    return html`<${AD.Shell} active="support">
      <${EM.PageHeader} eyebrow=${h(EM.Crumbs, { items: [['Support', '/support'], ['Claims', '/support?tab=claims']] })} title=${c.id}
        sub=${html`Order ${h(AT.OrderRef, { id: c.orderId })} · ${h(AT.MerchantRef, { id: c.merchantId, name: c.merchant })} · filed ${fmt.date(c.filedDate)}, ${c.filedAt} by ${c.filedBy}`}
        actions=${html`<a class="btn btn-secondary" href="#/support?tab=claims">${EM.icon('chevron-left', 16)}All claims</a>
          <${EM.Menu} label="More" btnClass="btn btn-secondary" items=${[
            { label: 'Copy claim link', icon: 'link', onClick: () => AT.copy(location.href.split('#')[0] + '#/support/claims/' + c.id, 'link to ' + c.id) },
            { label: 'Ask merchant for more evidence', icon: 'mail-question', disabled: !open, onClick: () => { upd(c.id, (x) => act(x, me.name, 'Asked ' + c.filedBy + ' for more evidence')); AD.log('Requested claim evidence', c.id, 'From ' + c.filedBy); EM.toast('Request sent to ' + c.filedBy, { tone: 'info', sub: 'Decision clock keeps running' }); } },
            { label: 'Open the order', icon: 'package', disabled: !o, onClick: () => EM.go('/orders/' + c.orderId) },
            { label: 'Merchant account', icon: 'building-2', onClick: () => EM.go('/merchants/' + c.merchantId) },
          ]} />`}>
        ${h(EM.Pill, { tone: AT.CLAIM_TONE[c.status] }, c.status)}
        ${open ? h(EM.Pill, { tone: daysLeft <= 1 ? 'danger' : 'warn' }, 'Decide by ' + fmt.date(c.decideBy).replace(/ 2026$/, '')) : null}
      </${EM.PageHeader}>

      <ol class="at-steps" aria-label="Claim progress">
        ${steps.map(([t, sub], i) => html`<li key=${t} class=${i < step ? 'done' : i === step ? 'cur' : ''}><b class="row gap-6">${i < step ? EM.icon('check', 16, { color: 'var(--ok)' }) : null}${t}</b><span class="tiny muted">${sub}</span></li>`)}
      </ol>

      <div class="row-t wrap gap-24" style="align-items:flex-start">
        <div class="col gap-24" style="flex:2 1 560px;min-width:0">
          <section class="card col gap-16">
            <h2 class="h2">Claim summary</h2>
            <div class="g-auto-sm" style="grid-template-columns:repeat(auto-fit,minmax(min(140px,100%),1fr))">
              <div class="at-tile"><span class="tl">Issue</span><b>${c.issue}</b><span class="tiny muted">${c.type}</span></div>
              <div class="at-tile"><span class="tl">Claimed</span><span class="price-lg">${fmt.money(c.claimed)}</span></div>
              <div class="at-tile"><span class="tl">Items on the order</span><b>${c.items}</b></div>
              <div class="at-tile line"><span class="tl">Declared value</span><b class="sora" style="font-size:20px">${fmt.money(c.declared)}</b>
                ${c.qty > 1 ? html`<span class="tiny t-ok strong row gap-4">${EM.icon('check', 12)}${fmt.money(c.declared / c.qty)} per item${c.claimed <= c.declared / c.qty ? ' · claim matches' : ''}</span>` : null}</div>
            </div>
            <div class="card" style="padding:14px 16px">
              <dl class="at-dl" style="grid-template-columns:auto 1fr auto 1fr">
                <dt>Order</dt><dd>${h(AT.OrderRef, { id: c.orderId })} · ${fmt.date(c.orderDate)}, ${c.orderAt}</dd>
                <dt>Route</dt><dd>${o ? o.pickup.name + ' → ' + o.stops.map((x) => x.name).join(', ') : c.route}</dd>
                <dt>Rider</dt><dd>${rider ? html`${h(AT.RiderRef, { id: rider.id })} · ${rider.plate}` : '—'}</dd>
                <dt>Vehicle</dt><dd>${EM.vehicle(o ? o.vehicle : c.vehicle).full}</dd>
                <dt>Merchant</dt><dd>${h(AT.MerchantRef, { id: c.merchantId, name: c.merchant })}</dd>
                <dt>Order total</dt><dd>${o ? fmt.money(o.total) + ' · ' + o.payment : '—'}</dd>
              </dl>
            </div>
            <blockquote class="at-quote"><span class="tiny muted strong">Merchant statement · ${c.filedBy}</span><p class="body">“${c.statement}”</p></blockquote>
          </section>

          <section class="card col gap-16">
            <div class="card-hd"><div class="col gap-2"><h2 class="h2">Evidence collected automatically</h2><span class="tiny muted">Pulled from the order when the claim was filed: photos, GPS and telematics, signature and chat</span></div>
              <button type="button" class="btn btn-secondary btn-sm" onClick=${compare}>${EM.icon('columns-3', 16)}Compare side by side</button></div>
            <div class="g-auto-sm" style="grid-template-columns:repeat(auto-fill,minmax(min(118px,100%),1fr))">
              ${ev.map((e) => html`<figure key=${e.title} class="col gap-6" style="margin:0">
                ${h(EM.Photo, { seed: e.seed, kind: e.kind, w: '100%', h: 118, label: 'Enlarge ' + e.title, onClick: () => EM.viewPhoto({ seed: e.seed, kind: e.kind, title: e.title + ' · ' + c.orderId, stamp: e.cap }) })}
                <figcaption class="col"><b class="small">${e.title}</b><span class="tiny muted">${e.cap}</span></figcaption></figure>`)}
            </div>
            <div class="row-t wrap gap-24">
              <div class="col gap-10" style="flex:3 1 300px;min-width:0">
                <h3 class="h3">Trip timeline · ${fmt.dayShort(c.orderDate)}</h3>
                ${h(EM.Timeline, { items: timelineOf(c, o) })}
              </div>
              <div class="col gap-12" style="flex:2 1 230px;min-width:0">
                ${c.chat ? html`<div class="col gap-8"><h3 class="h3">Chat excerpt</h3>
                  <div class="at-msg">${h(EM.Avatar, { name: riderName, size: 30 })}<div class="col"><span class="at-meta">${riderName} · rider · ${c.chat.at}</span><div class="at-bub">“${c.chat.text}”</div></div></div>
                  <span class="tiny muted">Full transcript: 6 messages · masked call log: none</span></div>` : null}
                <div class="col gap-8"><h3 class="h3">Rider statement</h3>
                  ${!rs ? html`<span class="small muted">No statement yet from ${riderName}.</span><button type="button" class="btn btn-secondary btn-sm" disabled=${!open} onClick=${requestStatement}>${EM.icon('message-square-plus', 16)}Request statement</button>`
                  : rs.status === 'requested' ? html`<div class="row gap-8 small muted"><span class="spin">${EM.icon('loader', 16)}</span>Requested ${rs.at} · waiting for ${riderName}</div>`
                  : html`<div class="at-msg">${h(EM.Avatar, { name: riderName, size: 30 })}<div class="col"><span class="at-meta">${riderName} · statement · ${AT.when(rs.date, rs.at)}</span><div class="at-bub">${rs.text}</div></div></div>`}
                </div>
              </div>
            </div>
          </section>

          <section class="card col gap-12">
            <div class="card-hd"><h2 class="h2">Policy check</h2>${(() => { const p = policyOf(c, o); const bad = p.filter((x) => !x[0]).length; return h(EM.Pill, { tone: bad ? 'warn' : 'ok' }, bad ? fmt.plural(bad, 'point') + ' to weigh' : 'Eligible'); })()}</div>
            <ul class="list" style="margin:0;padding:0;list-style:none">
              ${policyOf(c, o).map(([ok, t, sub]) => html`<li key=${t} class="list-row" style="min-height:48px;padding:10px 0"><span class=${'ico ' + (ok ? 'ok' : 'warn')} style="width:32px;height:32px">${EM.icon(ok ? 'check' : 'triangle-alert', 16)}</span>
                <div class="grow col gap-2"><span class="small strong">${t}</span><span class="tiny muted">${sub}</span></div></li>`)}
            </ul>
            ${c.golden ? h(EM.Note, { tone: 'info', title: 'Suggested outcome' }, 'Eligible for transit damage. The stack was over the packing guide, so a partial approval (for example S$30.00, 60%) is defensible. Hard braking supports a rider deduction if you approve.') : null}
          </section>

          <section class="card col gap-12">
            <div class="card-hd"><h2 class="h2">Internal notes</h2><span class="tiny muted">Staff only · never sent to the merchant</span></div>
            ${c.notes.length === 0 ? html`<span class="small muted">No notes yet.</span>` : html`<div class="at-thread">${c.notes.map((n, i) => html`<div key=${i} class="at-msg note">${h(EM.Avatar, { name: n.who, size: 30, tone: 'ink' })}<div class="col"><span class="at-meta">${n.who} · ${AT.when(n.date, n.at)}</span><div class="at-bub">${n.text}</div></div></div>`)}</div>`}
            <div class="row-t gap-8"><textarea class="textarea" style="min-height:64px" aria-label="New internal note" placeholder="Add a note for the team" value=${note} onInput=${(e) => setNote(e.target.value)}></textarea>
              <button type="button" class="btn btn-dark btn-sm" disabled=${!note.trim()} onClick=${addNote}>Add note</button></div>
          </section>
        </div>

        <aside class="col gap-24" style="flex:1 1 340px;min-width:0">
          <section class="card col gap-14" aria-label="Decision">
            <div class="card-hd"><h2 class="h2">Decision</h2>${c.decision ? h(EM.Pill, { tone: AT.CLAIM_TONE[c.status] }, c.status) : null}</div>
            ${c.decision ? html`
              <dl class="at-dl">
                <dt>Outcome</dt><dd>${c.decision.outcome === 'reject' ? 'Rejected' : 'Approved ' + fmt.money(c.decision.amount) + ' of ' + fmt.money(c.claimed)}</dd>
                <dt>Reason</dt><dd>${c.decision.reason}</dd>
                ${c.decision.outcome !== 'reject' && c.decision.bearer ? html`<dt>Who pays</dt><dd>${BEARERS[c.decision.bearer]}</dd>` : null}
                ${c.decision.cn ? html`<dt>Credit note</dt><dd><a class="ref" href=${'#/finance/invoices?doc=' + c.decision.cn}>${c.decision.cn}</a> · November statement</dd>` : null}
                ${c.decision.refund ? html`<dt>Refund</dt><dd class="ref">${c.decision.refund}</dd>` : null}
                <dt>Decided by</dt><dd>${c.decision.by} · ${AT.when(c.decision.date, c.decision.at)}</dd>
              </dl>
              ${c.decision.message ? html`<div class="summary"><span class="tiny muted strong">Message sent to ${c.filedBy}</span><span class="small">${c.decision.message}</span></div>` : null}
              <button type="button" class="btn btn-secondary" onClick=${reopen}>${EM.icon('rotate-ccw', 16)}Reopen claim</button>`
            : c.pending ? html`
              ${h(EM.Note, { tone: 'info', title: 'Waiting for second approval' }, `${c.pending.by} proposed ${fmt.money(c.pending.amount)} (${c.pending.reason}). Vikram Nair, Support lead, needs to approve it.`)}
              <div class="row gap-8 wrap"><button type="button" class="btn btn-primary grow" onClick=${approveAsLead}>Approve as Vikram Nair (demo)</button><button type="button" class="btn btn-secondary" onClick=${withdraw}>Withdraw</button></div>`
            : html`
              <fieldset class="col gap-8" style="border:0;margin:0;padding:0"><legend class="label mb-8">Outcome</legend>
                <label class=${'option-card ' + (outcome === 'approve' ? 'on' : '')}><input type="radio" name="outcome" checked=${outcome === 'approve'} onChange=${() => pickOutcome('approve')} />
                  <span class="col gap-2"><b>Approve ${fmt.money(c.claimed)}</b><span class="tiny muted">Full amount claimed</span></span></label>
                <label class=${'option-card ' + (outcome === 'partial' ? 'on' : '')}><input type="radio" name="outcome" checked=${outcome === 'partial'} onChange=${() => pickOutcome('partial')} />
                  <span class="grow"><b>Partial</b></span>
                  <span class="prefix-wrap" style="width:130px" onClick=${() => outcome !== 'partial' && pickOutcome('partial')}><span>S$</span><input inputmode="decimal" style="pointer-events:auto" aria-label="Partial amount" placeholder="0.00" value=${amt} onInput=${(e) => { setAmt(e.target.value.replace(/[^\d.]/g, '')); if (outcome !== 'partial') pickOutcome('partial'); setMsg(null); }} /></span></label>
                ${outcome === 'partial' && touched && errs.amt ? html`<span class="err">${EM.icon('circle-alert', 14)}${errs.amt}</span>` : outcome === 'partial' && amt && errs.amt ? html`<span class="err">${EM.icon('circle-alert', 14)}${errs.amt}</span>` : null}
                <label class=${'option-card ' + (outcome === 'reject' ? 'on' : '')}><input type="radio" name="outcome" checked=${outcome === 'reject'} onChange=${() => pickOutcome('reject')} />
                  <span class="col gap-2"><b>Reject</b><span class="tiny muted">The merchant can reply with more evidence</span></span></label>
              </fieldset>
              <${EM.Field} label="Reason code" required error=${touched && errs.reason}>
                <select class="select" value=${reason} onChange=${(e) => { setReason(e.target.value); setMsg(null); }} aria-label="Reason code"><option value="">Choose a reason</option>${REASONS[outcome].map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
              ${outcome !== 'reject' ? html`
                <${EM.Field} label="Who bears the cost?" error=${errs.bearer} hint=${bearer === 'rider' ? 'A deduction is shown to ' + riderName + ' with the reason, and they can appeal within 7 days.' : bearer === 'insurer' ? 'Policy GIT-2026-118 · excess ' + fmt.money(EXCESS, { dp: 0 }) + ' per claim' : 'Booked to claims expense for the month'}>
                  <select class="select" value=${bearer} onChange=${(e) => setBearer(e.target.value)} aria-label="Who bears the cost">${Object.keys(BEARERS).map((k) => html`<option value=${k}>${BEARERS[k]}</option>`)}</select></${EM.Field}>
                <div class="field"><span class="label">Payout method</span>
                  <${EM.Tabs} kind="seg" block value=${method} onChange=${(v) => { setMethod(v); setMsg(null); }} tabs=${[{ id: 'credit', label: 'Credit note' }, { id: 'refund', label: 'Refund' }]} />
                  <span class="hint">${method === 'credit' ? 'Credit note on ' + mShort + '\'s next statement' : 'Bank transfer to ' + mShort + ' within 5 working days'}</span></div>` : null}
              ${h(EM.Note, { tone: overLimit ? 'warn' : 'info', icon: 'shield-check', title: 'Approval limit' }, `Your limit ${fmt.money(limit, { dp: 0 })} (${me.role}). ${overLimit ? 'This amount goes to Vikram Nair, Support lead, for approval.' : 'Above ' + fmt.money(limit, { dp: 0 }) + ' goes to the Support lead.'}`)}
              ${open ? h(EM.Note, { tone: daysLeft <= 1 ? 'danger' : 'warn', icon: 'clock' }, `Decision due ${fmt.date(c.decideBy)}, 18:00 · ${daysLeft < 0 ? 'overdue' : daysLeft === 0 ? 'today' : fmt.plural(daysLeft, 'day') + ' left'}`) : null}
              <div class="summary">
                <span class="small strong">Ledger preview</span>
                ${outcome === 'reject' ? html`<span class="small muted">No ledger entries. The claim closes with the reason code.</span>` : html`
                  <div class="srow"><span><b class="t-ink">Dr</b> ${debit}</span><span>${fmt.money(amount || 0)}</span></div>
                  <div class="srow"><span><b class="t-ink">Cr</b> ${credit}</span><span>${fmt.money(amount || 0)}</span></div>
                  <span class="tiny muted mono">${method === 'credit' ? 'Credit note ' + nextCN + ' · references ' + c.orderId : 'Refund by bank transfer · references ' + c.orderId}</span>`}
              </div>
              <${EM.Field} label=${'Message to ' + c.filedBy} hint=${msg != null ? html`Edited · <button type="button" class="link-btn tiny" onClick=${() => setMsg(null)}>Reset to template</button>` : 'Sent by email and in the merchant app when you confirm'}>
                <textarea class="textarea" style="min-height:108px" value=${message} onInput=${(e) => setMsg(e.target.value)} aria-label="Customer message preview"></textarea></${EM.Field}>
              <div class="row gap-8 wrap">
                <button type="button" class=${'btn grow ' + (outcome === 'reject' ? 'btn-danger-solid' : 'btn-primary')} style="flex:1 1 150px" disabled=${!open || (outcome === 'partial' && !amt)} onClick=${decide}>
                  ${outcome === 'reject' ? 'Reject claim' : overLimit ? 'Send for approval' : 'Approve ' + fmt.money(amount || 0)}</button>
                <button type="button" class="btn btn-secondary" style="flex:1 1 120px" onClick=${assign}>Save and assign</button>
              </div>`}
          </section>
        </aside>
      </div>

      <section class="card col gap-8">
        <div class="card-hd"><h2 class="h2">Activity log</h2><span class="tiny muted">Every view and change is recorded · also in Staff and audit</span></div>
        <div class="table-wrap"><table class="table compact"><tbody>
          ${c.activity.slice().reverse().map((a, i) => html`<tr key=${i}><td class="nowrap muted" style="width:150px">${AT.when(a.date, a.at)}</td><td class="strong nowrap" style="width:160px">${a.who}</td><td>${a.text}</td></tr>`)}
          ${c.activity.length === 0 ? html`<tr><td class="muted">No activity yet.</td></tr>` : null}
        </tbody></table></div>
      </section>
    </${AD.Shell}>`;
  }

  EM.screen('/support/claims/:id', ClaimDetail, { code: 'C02', title: 'Claim detail', flow: 'trust', demo: '/support/claims/CLM-10293' });
})();
