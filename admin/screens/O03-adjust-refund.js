/* O03 · Adjust and refund — line-by-line adjustments over the order page: refund / credit / extra charge / rider deduction,
   refund method, reason codes, who bears the cost, ledger preview, impact on customer / rider / platform, second approver above S$50. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const AD = window.AD;
  const AO = window.AO;
  const fmt = EM.fmt;

  const TYPES = [
    { id: 'refund', label: 'Refund', verb: 'Refund' },
    { id: 'credit', label: 'Credit', verb: 'Goodwill credit' },
    { id: 'charge', label: 'Extra charge', verb: 'Extra charge' },
    { id: 'deduction', label: 'Deduction', verb: 'Rider deduction' },
  ];
  const APPLIES = ['Delivery fare', 'Distance', 'Extra stop', 'Add-on · helper', 'Extra charge · waiting', 'Platform fee'];
  const REASONS = {
    refund: ['RF-02 · Service not provided', 'RF-05 · Late delivery', 'RF-07 · Waiting fee waived', 'RF-11 · Goods damaged, settled without claim', 'RF-14 · Pricing error'],
    credit: ['CR-01 · Goodwill credit', 'CR-03 · Service recovery', 'CR-05 · Damaged goods credit'],
    charge: ['XC-01 · Extra stop added', 'XC-03 · Extra waiting time', 'XC-05 · Extra helper on site'],
    deduction: ['DD-01 · Damage, rider at fault', 'DD-02 · Late arrival penalty', 'DD-04 · Policy breach'],
  };
  const presets = (o, type) => {
    const p = AO.pricing(o);
    if (type === 'refund') return [p.extrasTotal > 0 ? { kind: 'waive', label: 'Waive waiting fee', applies: 'Extra charge · waiting', amount: p.extrasTotal.toFixed(2), reason: 2 } : null, { kind: 'discount', label: 'Discount', applies: 'Delivery fare', amount: '10.00', reason: 1 }, { kind: 'damage', label: 'Damaged goods credit', applies: 'Delivery fare', amount: '60.00', reason: 3 }, { kind: 'custom', label: 'Other refund', applies: 'Delivery fare', amount: '' }].filter(Boolean);
    if (type === 'credit') return [{ kind: 'goodwill', label: 'Goodwill credit', applies: 'Delivery fare', amount: '10.00', reason: 0 }, { kind: 'damage', label: 'Damaged goods credit', applies: 'Delivery fare', amount: '50.00', reason: 2 }, { kind: 'custom', label: 'Other credit', applies: 'Delivery fare', amount: '' }];
    if (type === 'charge') return [{ kind: 'stop', label: 'Extra stop', applies: 'Extra stop', amount: '10.00', reason: 0 }, { kind: 'wait', label: 'Extra waiting time', applies: 'Extra charge · waiting', amount: '4.00', reason: 1 }, { kind: 'helper', label: 'Extra helper', applies: 'Add-on · helper', amount: '30.00', reason: 2 }, { kind: 'custom', label: 'Other charge', applies: 'Delivery fare', amount: '' }];
    return [{ kind: 'damage', label: 'Damage, rider at fault', applies: 'Delivery fare', amount: '50.00', reason: 0 }, { kind: 'late', label: 'Late arrival penalty', applies: 'Delivery fare', amount: '5.00', reason: 1 }, { kind: 'custom', label: 'Other deduction', applies: 'Delivery fare', amount: '' }];
  };
  const APPROVERS = [
    { name: 'Vikram Nair', role: 'Support lead / claims', limit: 1000 },
    { name: 'Michelle Tan', role: 'Finance lead', limit: 5000 },
    { name: 'Sarah Chua', role: 'Super admin', limit: Infinity },
  ];
  const MY_LIMIT = 50;
  const num = (v) => { const n = Number(String(v).replace(/[^0-9.]/g, '')); return String(v).trim() === '' || !Number.isFinite(n) ? NaN : EM.round2(n); };

  /* posting after approval happens even if the user has left this page */
  const approveLater = (orderId, adjId) => setTimeout(() => {
    const o = AO.order(orderId); const a = o && (o.adjustments || []).find((x) => x.id === adjId);
    if (!a || a.status !== 'Pending approval') return;
    EM.set((s) => {
      const x = s.orders.find((y) => y.id === orderId); const ad = x.adjustments.find((y) => y.id === adjId);
      const before = x.total; ad.status = 'Posted'; ad.approvedBy = ad.approver; ad.approvedAt = EM.nowHM();
      x.total = EM.round2(x.total + ad.customerDelta);
      AO.ev(x, ad.id + ' approved by ' + ad.approver + ' · ' + ad.typeLabel.toLowerCase() + ' ' + fmt.money(ad.customerDelta || ad.riderDelta || ad.platformDelta, { sign: true }) + ' posted', 'Maker ' + ad.by + ' · checker ' + ad.approver + (ad.customerDelta ? ' · price ' + fmt.money(before) + ' → ' + fmt.money(x.total) : '') + (ad.cn ? ' · ' + ad.cn : ''));
    });
    AO.audit(a.approver, 'Approved adjustment', orderId, a.id + ' · ' + a.typeLabel + ' ' + fmt.money(Math.abs(a.total)) + ' · ' + a.reason);
    EM.push({ title: a.id + ' approved', body: a.approver + ' approved the ' + a.typeLabel.toLowerCase() + ' of ' + fmt.money(Math.abs(a.total)) + ' on ' + orderId + '.', href: '/orders/' + orderId, iconName: 'badge-check' });
  }, 6000);

  function AdjustDialog({ o, query }) {
    const s = EM.useStore();
    const p = AO.pricing(o);
    const rd = o.riderId && AD.rider(o.riderId);
    const biz = o.account === 'Business';
    const m = o.merchantId && AD.merchant(o.merchantId);
    const t0 = TYPES.find((x) => x.id === query.type) ? query.type : 'refund';
    const firstLine = (type) => { const pr = presets(o, type)[0]; return [Object.assign({ id: EM.uid('l') }, pr)]; };
    const [type, setType] = useState(t0);
    const [lines, setLines] = useState(firstLine(t0));
    const [reason, setReason] = useState(REASONS[t0][presets(o, t0)[0].reason || 0]);
    const [bearer, setBearer] = useState('platform');
    const [method, setMethod] = useState(biz ? 'original' : 'original');
    const [note, setNote] = useState('');
    const [custNote, setCustNote] = useState('');
    const [notify, setNotify] = useState(true);
    const [approver, setApprover] = useState('');
    const [tried, setTried] = useState(false);
    const close = () => EM.go('/orders/' + o.id);
    useEffect(() => { const f = (e) => { if (e.key === 'Escape') close(); }; document.addEventListener('keydown', f); return () => document.removeEventListener('keydown', f); }, []);

    const switchType = (tp) => { setType(tp); setLines(firstLine(tp)); setReason(REASONS[tp][presets(o, tp)[0].reason || 0]); setBearer('platform'); setMethod(tp === 'credit' ? 'goodwill' : tp === 'charge' ? (biz ? 'statement' : 'original') : tp === 'deduction' ? 'wallet' : 'original'); };
    const addLine = (pr) => { setLines(lines.concat([Object.assign({ id: EM.uid('l') }, pr)])); if (pr.reason != null) setReason(REASONS[type][pr.reason]); };
    const upd = (id, k, v) => setLines(lines.map((l) => (l.id === id ? Object.assign({}, l, { [k]: v }) : l)));
    const rm = (id) => setLines(lines.filter((l) => l.id !== id));

    const amounts = lines.map((l) => num(l.amount));
    const total = EM.round2(EM.sum(amounts.filter((a) => Number.isFinite(a))));
    const maxRefund = EM.round2(o.total);
    const lineErr = (l, i) => { const a = amounts[i]; if (!Number.isFinite(a) || a <= 0) return 'Enter an amount'; if (l.kind === 'waive' && a > p.extrasTotal) return 'Max ' + fmt.money(p.extrasTotal); if ((type === 'refund') && a > maxRefund) return 'Max ' + fmt.money(maxRefund); if (a > 5000) return 'Max S$5,000.00'; return null; };
    const errs = lines.map(lineErr);
    const overRefund = type === 'refund' && total > maxRefund;
    const deltas = (() => {
      const d = { customer: 0, rider: 0, platform: 0, fare: 0 };
      if (type === 'refund') { d.customer = -total; if (bearer === 'platform') d.platform = -total; else if (bearer === 'rider') d.rider = -total; }
      else if (type === 'credit') { if (bearer === 'platform') d.platform = -total; else if (bearer === 'rider') d.rider = -total; }
      else if (type === 'charge') { d.customer = total; d.fare = total; d.rider = EM.round2(total * (1 - AO.COMMISSION)); d.platform = EM.round2(total * AO.COMMISSION); }
      else { d.rider = -total; d.platform = total; }
      return d;
    })();
    const needApproval = total > MY_LIMIT;
    const appr = APPROVERS.find((a) => a.name === approver);
    const apprErr = needApproval && (!appr ? 'Choose a second approver' : total > appr.limit ? appr.name + "'s limit is " + fmt.money(appr.limit) : null);
    const bearerOpts = type === 'refund' || type === 'credit';
    const merchantPays = bearer === 'merchant' && biz;
    const noteErr = note.trim().length < 10 ? 'Write at least 10 characters for the audit trail' : null;
    const valid = lines.length > 0 && errs.every((e) => !e) && !overRefund && reason && !noteErr && !apprErr && !(type === 'deduction' && !rd) && !merchantPays && !(bearer === 'rider' && !rd);
    const seq = s.ops.seq;
    const adjId = 'ADJ-2026-11-0' + String(seq.adj + 1).padStart(3, '0');
    const cn = 'CN-2026-11-' + String(seq.cn + 1).padStart(4, '0');
    const typeDef = TYPES.find((x) => x.id === type);
    const merchShort = m ? m.name.replace(/ Pte Ltd$/, '') : o.merchant;
    const recv = biz ? 'Corporate receivables · ' + merchShort + ', unbilled (November statement)' : 'Customer payment · ' + o.payment;
    const methodOpts = type === 'refund' ? [['original', biz ? 'Original payment · reduce the November statement' : 'Original payment · refund to ' + o.payment + ' (5–10 business days)'], biz ? ['creditnote', 'Business credit note · ' + cn + ' on the statement'] : null, ['goodwill', 'Goodwill credit · wallet balance for the next booking']].filter(Boolean)
      : type === 'charge' ? [biz ? ['statement', 'Add to the November statement'] : null, ['original', biz ? 'Charge the card on file' : 'Charge ' + o.payment]].filter(Boolean)
      : type === 'credit' ? [['goodwill', 'Goodwill credit · ' + (biz ? merchShort + ' account' : o.merchant + "'s wallet") + ', used on the next booking']] : [['wallet', 'Deduct from ' + (rd ? rd.name + "'s" : 'the rider') + ' wallet in the next payout (rider is told and can appeal)']];
    const methodLabel = (methodOpts.find((x) => x[0] === method) || methodOpts[0])[1];

    const ledger = (() => {
      const rows = []; const a = total; const ridr = 'Rider wallet · ' + (rd ? rd.name : '—');
      const credTo = method === 'creditnote' ? 'Credit note ' + cn + ' · ' + merchShort : method === 'goodwill' ? 'Customer credit balance · ' + (biz ? merchShort : o.merchant) : recv;
      if (type === 'refund') { rows.push([bearer === 'rider' ? ridr : 'Refunds expense · platform', a, null]); rows.push([credTo, null, a]); }
      else if (type === 'credit') { rows.push([bearer === 'rider' ? ridr : 'Goodwill expense · platform', a, null]); rows.push(['Customer credit balance · ' + (biz ? merchShort : o.merchant), null, a]); }
      else if (type === 'charge') { rows.push([method === 'statement' ? recv : 'Customer payment · card on file', a, null]); rows.push(['Rider earnings payable · ' + (rd ? rd.name : 'rider'), null, EM.round2(a * (1 - AO.COMMISSION))]); rows.push(['Commission revenue · platform', null, EM.round2(a * AO.COMMISSION)]); }
      else { rows.push([ridr, a, null]); rows.push(['Recoveries · platform', null, a]); }
      if (rd && !rows.some((r) => r[0].startsWith('Rider'))) rows.push([ridr, 'none', null]);
      return rows;
    })();

    const submit = () => {
      setTried(true); if (!valid) return;
      const me = AO.me();
      const adj = {
        id: adjId, type, typeLabel: typeDef.verb, lines: lines.map((l, i) => ({ label: l.label, applies: l.applies, amount: amounts[i] })), total: type === 'refund' || type === 'credit' || type === 'deduction' ? -total : total,
        customerDelta: EM.round2(deltas.customer), riderDelta: EM.round2(deltas.rider), platformDelta: EM.round2(deltas.platform), fareDelta: EM.round2(deltas.fare),
        bearer: bearerOpts ? bearer : type === 'charge' ? 'customer' : 'rider', method: methodLabel, cn: method === 'creditnote' ? cn : null, reason, note: note.trim(), customerNote: custNote.trim(), notify,
        by: me, at: EM.nowHM(), date: EM.TODAY, status: needApproval ? 'Pending approval' : 'Posted', approver: needApproval ? approver : null, approvedBy: needApproval ? null : me + ' (within limit)',
      };
      const before = o.total;
      EM.set((st) => {
        st.ops.seq.adj += 1; if (adj.cn) st.ops.seq.cn += 1;
        const x = st.orders.find((y) => y.id === o.id);
        x.adjustments = (x.adjustments || []).concat([adj]);
        const amt = fmt.money(adj.customerDelta || adj.riderDelta || adj.platformDelta, { sign: true });
        if (adj.status === 'Posted') {
          x.total = EM.round2(x.total + adj.customerDelta);
          AO.ev(x, adj.typeLabel + ' ' + amt + ' posted · ' + adj.id, me + ' · ' + reason + ' · ' + (adj.bearer === 'platform' ? 'platform bears the cost' : adj.bearer === 'rider' ? 'rider bears the cost' : adj.bearer === 'merchant' ? 'merchant bears the cost' : 'charged to customer') + (adj.customerDelta ? ' · price ' + fmt.money(before) + ' → ' + fmt.money(x.total) : ''));
        } else {
          AO.ev(x, adj.typeLabel + ' ' + fmt.money(total) + ' submitted for approval · ' + adj.id, me + ' · ' + reason + ' · approver ' + approver);
        }
        if (custNote.trim() && notify) AO.ev(x, 'Customer emailed about ' + adj.id, '“' + custNote.trim().slice(0, 80) + '”');
      });
      AD.log(needApproval ? 'Submitted adjustment for approval' : 'Posted adjustment', o.id, adj.id + ' · ' + typeDef.verb + ' ' + fmt.money(total) + ' · ' + reason + ' · ' + methodLabel + (needApproval ? ' · approver ' + approver : ''));
      if (needApproval) { EM.toast('Sent to ' + approver + ' for approval', { tone: 'info', sub: adj.id + ' · nothing is posted until approved' }); approveLater(o.id, adj.id); }
      else EM.toast(typeDef.verb + ' ' + fmt.money(total) + ' posted', { sub: adj.id + (adj.customerDelta ? ' · new total ' + fmt.money(EM.round2(before + adj.customerDelta)) : '') });
      EM.go('/orders/' + o.id);
    };

    const tile = (k, a, b, sub) => html`<div class="ao-tile"><span class="k">${k}</span><span class="v">${fmt.money(a)} → <b class=${b < 0 ? 'neg' : ''}>${fmt.money(b)}</b></span>${sub ? html`<span class="tiny muted">${sub}</span>` : null}</div>`;
    const missing = [!lines.length && 'add a line', errs.some(Boolean) && 'fix line amounts', overRefund && 'refund is more than the order total', noteErr && 'audit note', apprErr && 'second approver', merchantPays && 'merchant cannot bear its own refund', (bearer === 'rider' || type === 'deduction') && !rd && 'no rider on this order'].filter(Boolean);

    return html`<div class="ao-ov" role="dialog" aria-modal="true" aria-label=${'Adjust or refund ' + o.id}>
      <div class="ov-backdrop" onClick=${close}></div>
      <section class="ao-dlg">
        <div class="hd">
          <div class="grow col gap-2"><h2 class="h2" style="font-size:22px;line-height:30px">Adjust or refund · ${o.id}</h2><span class="small muted">${o.merchant} · ${o.status.toLowerCase()}${o.status === 'Delivered' ? ' ' + ((o.events.slice(-1)[0] || [])[0] || '') : ''} · ${fmt.money(o.total)} on ${o.payment === 'Business credit' ? 'business credit' : o.payment}</span></div>
          <a class="icon-btn" style="background:var(--paper-alt)" href=${'#/orders/' + o.id} aria-label="Close and return to the order">${EM.icon('x', 20)}</a>
        </div>
        <div class="bd">
          <fieldset class="col gap-8" style="border:0;padding:0;margin:0"><legend class="label mb-8" style="padding:0">Adjustment type</legend>
            <div class="row wrap gap-10">${TYPES.map((x) => html`<label key=${x.id} class=${'ao-radio-card' + (type === x.id ? ' on' : '') + (x.id === 'deduction' && !rd ? ' dis' : '')}><input type="radio" name="adjtype" checked=${type === x.id} disabled=${x.id === 'deduction' && !rd} onChange=${() => switchType(x.id)} />${x.label}</label>`)}</div>
            <span class="tiny muted">Every adjustment is posted as its own ledger line. The order is never cancelled and recreated.</span>
          </fieldset>

          <div class="col gap-10">
            <div class="row between wrap gap-8"><span class="label">Lines</span><div class="ao-chipbar">${presets(o, type).map((pr) => html`<button type="button" key=${pr.kind} class="chip sm" onClick=${() => addLine(pr)}>${EM.icon('plus', 14)}${pr.label}</button>`)}</div></div>
            ${lines.length === 0 && html`<div class="note neutral">${EM.icon('info', 18)}<span>Add at least one line with the buttons above.</span></div>`}
            ${lines.map((l, i) => html`<div key=${l.id} class="ao-adj-line">
              <input class="input" aria-label="Line description" value=${l.label} onInput=${(e) => upd(l.id, 'label', e.target.value)} />
              <select class="select" aria-label="Applies to" value=${l.applies} onChange=${(e) => upd(l.id, 'applies', e.target.value)}>${APPLIES.map((x) => html`<option value=${x}>${x}</option>`)}</select>
              <div class="col gap-2"><div class="ao-amount"><span>${type === 'charge' ? '+S$' : '−S$'}</span><input class=${'input' + ((tried || l.amount !== '') && errs[i] ? ' invalid' : '')} inputmode="decimal" aria-label="Amount" value=${l.amount} onInput=${(e) => upd(l.id, 'amount', e.target.value)} /></div>${(tried || l.amount !== '') && errs[i] ? html`<span class="micro t-danger strong">${errs[i]}</span>` : null}</div>
              <button type="button" class="icon-btn" aria-label=${'Remove line ' + (i + 1)} onClick=${() => rm(l.id)}>${EM.icon('trash-2', 17)}</button>
            </div>`)}
            ${lines.length > 0 && html`<div class="row between small" style="padding:0 2px"><span class="muted">${typeDef.verb} total${overRefund ? ' · more than the order total' : ''}</span><b class=${'sora ' + (overRefund ? 't-danger' : '')} style="font-size:16px">${type === 'charge' ? '+' : '−'}${fmt.money(total)}</b></div>`}
          </div>

          <div class="g-2">
            <${EM.Field} label="Reason code" required><select class="select" value=${reason} onChange=${(e) => setReason(e.target.value)}>${REASONS[type].map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
            <${EM.Field} label=${type === 'refund' ? 'Refund method' : type === 'charge' ? 'Collect by' : type === 'credit' ? 'Credit to' : 'Recover by'} required><select class="select" value=${method} onChange=${(e) => setMethod(e.target.value)}>${methodOpts.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select></${EM.Field}>
          </div>

          ${bearerOpts && html`<fieldset class="col gap-8" style="border:0;padding:0;margin:0"><legend class="label mb-8" style="padding:0">Who bears the cost</legend>
            <div class="row wrap gap-16">
              <label class="check-row small"><input type="radio" name="bearer" checked=${bearer === 'platform'} onChange=${() => setBearer('platform')} /><span>Platform · ${type === 'credit' ? 'goodwill' : 'refunds'} expense</span></label>
              <label class="check-row small" style=${rd ? '' : 'opacity:.5'}><input type="radio" name="bearer" disabled=${!rd} checked=${bearer === 'rider'} onChange=${() => setBearer('rider')} /><span>Rider · deduct from wallet (rider is told and can appeal)</span></label>
              <label class="check-row small" style=${biz ? 'opacity:.5' : ''}><input type="radio" name="bearer" disabled=${biz} checked=${bearer === 'merchant'} onChange=${() => setBearer('merchant')} /><span>Merchant · recharged on their statement${biz ? ' (not available: the merchant is the payer)' : ''}</span></label>
            </div></fieldset>`}

          <div class="g-2">
            <${EM.Field} label="Note for the audit trail" required error=${tried && noteErr ? noteErr : null} hint="Staff only. Who reported what, and what was agreed.">
              <textarea class="textarea" rows="3" value=${note} placeholder=${o.id === 'EM-482913' ? 'For example: Siti Rahman reported 2 cartons dented at Tanjong Pagar (photo in chat). Marcus Tan agreed to a refund instead of a claim.' : 'What happened and what was agreed'} onInput=${(e) => setNote(e.target.value)}></textarea>
            </${EM.Field}>
            <div class="col gap-8">
              <${EM.Field} label="Note for the customer" optional hint="Shown on the receipt and in the email"><textarea class="textarea" rows="3" value=${custNote} placeholder="For example: Sorry about the dented cartons. We have refunded S$60.00 to your statement." onInput=${(e) => setCustNote(e.target.value)}></textarea></${EM.Field}>
              <label class="check-row small"><input type="checkbox" checked=${notify} onChange=${(e) => setNotify(e.target.checked)} /><span>Email ${o.bookedBy || o.merchant} when it is posted</span></label>
            </div>
          </div>
          <div class="row wrap gap-6 tiny muted"><span>Evidence attached:</span>${(o.events.find((e) => /Picked up/.test(e[1])) ? [['Pickup proof · ' + o.events.find((e) => /Picked up/.test(e[1]))[0]]] : []).concat(AO.stopsDone(o) ? [['Stop ' + AO.stopsDone(o) + ' proof']] : []).concat([['Order timeline']]).map(([x]) => html`<span key=${x} class="tag">${x}</span>`)}</div>

          <section class="card col gap-12" aria-label="Ledger postings preview">
            <div class="card-hd"><h3 class="h3">Ledger postings preview</h3><span class="tiny muted">${adjId} · ${needApproval ? 'posts only after approval' : 'posts when you confirm'}</span></div>
            <div class="table-wrap"><table class="table compact"><thead><tr><th>Account</th><th class="num">Debit</th><th class="num">Credit</th></tr></thead><tbody>
              ${ledger.map((r, i) => html`<tr key=${i}><td class=${'small ' + (r[1] === 'none' ? 'muted' : '')}>${r[0]}</td>${r[1] === 'none' ? html`<td class="num muted small" colspan="2">No posting</td>` : html`<td class="num small">${r[1] != null ? fmt.money(r[1]) : '–'}</td><td class="num small">${r[2] != null ? fmt.money(r[2]) : '–'}</td>`}</tr>`)}
            </tbody></table></div>
            <div class="g-auto-sm" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">
              ${tile('Customer charge', o.total, EM.round2(o.total + deltas.customer), type === 'credit' ? 'Unchanged · ' + fmt.money(total) + ' credit for next time' : deltas.customer ? null : 'Unchanged')}
              ${tile('Rider earning', p.earn, EM.round2(p.earn + deltas.rider), deltas.rider ? (deltas.rider < 0 ? 'Rider is told and can appeal' : 'Paid in ' + AO.payoutBatch(o)) : 'Unchanged')}
              ${tile('Platform revenue, this order', p.platform, EM.round2(p.platform + deltas.platform))}
            </div>
          </section>

          ${needApproval ? html`<section class="ao-approve" aria-label="Approval">
            <h3 class="h3 row gap-8" style="color:#5C3800">${EM.icon('shield-check', 18)}Above S$50 needs a second approver</h3>
            <span class="small">${fmt.money(total)} is above your ${fmt.money(MY_LIMIT)} limit as ${s.me.role}. Nothing is posted until the approver signs off.</span>
            <${EM.Field} label="Second approver" required error=${tried && apprErr ? apprErr : appr && total > appr.limit ? apprErr : null} style="max-width:440px">
              <select class="select" value=${approver} onChange=${(e) => setApprover(e.target.value)}><option value="">Choose an approver…</option>${APPROVERS.map((a) => html`<option value=${a.name}>${a.name} · ${a.role} · ${a.limit === Infinity ? 'no limit' : 'limit ' + fmt.money(a.limit, { dp: 0 })}</option>`)}</select>
            </${EM.Field}>
            <span class="tiny">You can't approve your own adjustment. ${approver ? approver.split(' ')[0] + ' is' : 'The approver is'} notified in the admin inbox and by email. Maker: ${s.me.name}.</span>
          </section>` : html`<div class="note ok">${EM.icon('circle-check', 18)}<span>${fmt.money(total)} is within your ${fmt.money(MY_LIMIT)} limit as ${s.me.role}. It posts as soon as you confirm.</span></div>`}
        </div>
        <div class="ft">
          <span class="tiny muted grow" style="min-width:200px">${tried && missing.length ? html`<span class="t-danger strong">Still needed: ${missing.join(', ')}.</span>` : method === 'creditnote' ? 'Once approved, ' + merchShort + ' sees credit note ' + cn + ' on its November statement.' : 'Logged with your name, the reason code and the ledger lines above.'}</span>
          <a class="btn btn-secondary" href=${'#/orders/' + o.id}>Cancel</a>
          <button type="button" class="btn btn-primary" aria-disabled=${!valid} onClick=${submit}>${needApproval ? 'Submit for approval' : 'Confirm ' + typeDef.verb.toLowerCase()}${EM.icon('arrow-right', 17)}</button>
        </div>
      </section>
    </div>`;
  }

  function AdjustRefund({ params, query }) {
    const s = EM.useStore();
    const o = s.orders.find((x) => x.id === params.id);
    return html`${h(AO.OrderDetail, { params, query: {}, behind: true })}${o ? h(AdjustDialog, { key: o.id + (query.type || ''), o, query }) : null}`;
  }

  EM.screen('/orders/:id/adjust', AdjustRefund, { code: 'O03', title: 'Adjust and refund', flow: 'orders', demo: '/orders/EM-482913/adjust' });
})();
