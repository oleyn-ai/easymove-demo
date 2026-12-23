/* D03 · Report an issue — order, what happened, details (items, amount ≤ declared value, description),
   evidence (auto-attached photos + your photos), contact preference. Submit creates a claim and opens D04. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const fmt = EM.fmt;
  const MX = window.MX;
  const MA = window.MA;

  const money = (v) => { const n = parseFloat(String(v || '').replace(/[^\d.]/g, '')); return isNaN(n) ? null : EM.round2(n); };

  function ReportIssue({ params }) {
    const s = EM.useStore();
    const o = s.orders.find((x) => x.id === params.id);
    const existing = o ? MA.claimOf(o) : null;
    const openClaim = MA.isOpen(existing) ? existing : null;
    const openType = openClaim ? (MA.ISSUES.find((x) => x.type === openClaim.type) || {}).id : null;
    const [issue, setIssue] = useState(openClaim ? null : 'damaged');
    const [stop, setStop] = useState(o && o.stops.length === 1 ? 0 : null);
    const [items, setItems] = useState(1);
    const [amount, setAmount] = useState('');
    const [desc, setDesc] = useState('');
    const [photos, setPhotos] = useState([]);
    const [contact, setContact] = useState('chat');
    const [touched, setTouched] = useState({});
    const touch = (k) => setTouched(Object.assign({}, touched, { [k]: true }));

    if (!o) return html`<${EM.Screen} title="Report an issue" back="/app/orders">${h(EM.Empty, { icon: 'search-x', title: 'Order not found', sub: params.id + ' is not in this account.' })}</${EM.Screen}>`;

    const reportable = o.stage === 'completed' || (o.stage === 'cancelled' && o.total > 0);
    const def = MA.ISSUES.find((x) => x.id === issue);
    const qty = o.items ? o.items.qty : 1;
    const declared = o.items && o.items.declared ? o.items.declared : null;
    const cap = !def ? 0 : def.amount === 'declared' ? declared || 1000 : o.total;
    const capNote = !def || !def.amount ? '' : def.amount === 'declared' ? (declared ? 'Up to the declared value, ' + fmt.money(declared) : 'Up to ' + fmt.money(1000) + ' standard goods cover') : 'Up to the order total, ' + fmt.money(o.total);
    const amt = money(amount);
    const needAmount = def && (def.amount === 'declared' || def.amount === 'total');
    const showAmount = def && def.amount;
    const multi = o.stops.length > 1;

    const errs = {};
    if (!def) errs.issue = 'Choose what happened';
    if (def && def.id === openType) errs.issue = 'This is already open as ' + openClaim.id + '. Add evidence there instead.';
    if (multi && stop == null && def && def.items) errs.stop = 'Choose the stop where it happened';
    if (showAmount) {
      if (needAmount && (amount === '' || amt == null)) errs.amount = 'Enter the amount you are claiming';
      else if (amt != null && amt <= 0 && needAmount) errs.amount = 'Enter an amount above S$0.00';
      else if (amt != null && amt > cap) errs.amount = capNote;
    }
    if (desc.trim().length < 10) errs.desc = 'Add a few words about what happened (at least 10 characters)';
    const valid = Object.keys(errs).length === 0;

    const unitN = (n) => MA.unit(o.items ? o.items.desc : 'items', n);
    const stopsShown = stop == null ? o.stops : [o.stops[stop]].filter(Boolean);
    const picked = MA.pickedAt(o);

    const change = () => MA.pick({
      title: 'Choose an order', sub: 'Completed deliveries from the last 10 days',
      value: o.id,
      onPick: (id) => EM.go('/app/orders/' + id + '/report', { replace: true }),
      options: s.orders.filter((x) => x.stage === 'completed').slice(0, 14).map((x) => ({ id: x.id, label: x.id + ' · ' + MA.dow(x.date), sub: MX.routeLabel(x), right: html`<span class="small strong">${fmt.money(x.total)}</span>` })),
    });
    const timeline = () => EM.sheet({ title: 'Order timeline', sub: o.id + ' · attached to your claim', body: h(EM.Timeline, { items: o.timeline.map(([t, x]) => ({ time: t, title: x })) }) });
    const snap = (kind) => EM.camera({
      title: kind === 'paper' ? 'Scan an invoice' : 'Photo of the issue', kind, hint: kind === 'paper' ? 'Fit the whole invoice in the frame' : 'Show the damaged or missing items clearly',
      onCapture: (shot) => { setPhotos((p) => p.concat([shot])); EM.toast(kind === 'paper' ? 'Invoice added' : 'Photo added', { sub: shot.ts + ' · GPS tagged' }); },
    });
    const submit = () => {
      if (!valid) { setTouched({ issue: 1, stop: 1, amount: 1, desc: 1 }); return; }
      const summary = def.id === 'damaged' ? unitN(items) + ' damaged' : def.id === 'missing' ? unitN(items) + ' missing' : def.id === 'late' ? 'Delivery arrived late' : def.id === 'behaviour' ? 'Rider behaviour' : def.id === 'charge' ? 'Charge looks wrong' : desc.trim().slice(0, 40);
      const c = MA.submitClaim({ order: o.id, issue, stop: multi ? stop : 0, items: def.items ? items : null, unit: def.items ? unitN(items) : null, amount: amt || 0, desc: desc.trim(), photos, contact, summary });
      EM.toast('Claim ' + c.id + ' submitted', { sub: 'We\'ll decide by ' + MA.dow(c.decideBy) + '.' });
      EM.go('/app/claims/' + c.id, { replace: true });
    };
    const show = (k) => touched[k] && errs[k];

    const footer = reportable ? html`
      <span class="tiny muted row-t gap-6">${EM.icon('info', 15, { color: '#1D5FD1' })}<span>If approved, the payout goes to your original payment method, not as credits.</span></span>
      <button type="button" class="btn btn-primary btn-block" disabled=${!valid} onClick=${submit}>Submit claim</button>` : null;

    return html`<${EM.Screen} title="Report an issue" back=${'/app/orders/' + o.id} footer=${footer} white>
      <div class="col gap-16">
        ${openClaim && html`<div class="note warn" role="status">${EM.icon('shield-alert', 18)}<div class="col gap-8 grow">
          <b>A claim is already open for this order</b>
          <span>${openClaim.id} · ${openClaim.type} · ${fmt.money(openClaim.amount)} · ${openClaim.status}. Add photos or message the claims team there.</span>
          <a class="btn btn-secondary btn-sm" style="align-self:flex-start" href=${'#/app/claims/' + openClaim.id}>View ${openClaim.id}</a>
        </div></div>`}

        <section class="col gap-10">
          ${h(MA.Sec, { n: 1 }, 'Order')}
          <div class="ma-card row gap-12" style="padding:12px 14px">
            <div class="col gap-2 grow" style="min-width:0"><span class="row-b gap-6"><b class="ref" style="font-size:15px">${o.id}</b><span class="small muted">· ${fmt.date(o.date)}</span></span><span class="tiny muted ellipsis">${MX.routeLabel(o)}</span></div>
            <button type="button" class="btn btn-link btn-sm" onClick=${change}>Change</button>
          </div>
        </section>

        ${!reportable ? html`<div class="col gap-12">
          ${h(EM.Note, { tone: 'info', title: o.stage === 'cancelled' ? 'Nothing was charged for this order' : 'You can report an issue after delivery' }, o.stage === 'cancelled' ? 'This order was cancelled without a fee, so there is nothing to claim.' : 'For problems during the trip, message or call your rider, or call our support line.')}
          ${MX.isActive(o) && html`<a class="btn btn-secondary" href=${'#/app/orders/' + o.id + '/chat'}>${EM.icon('message-circle', 18)}Message the rider</a>`}
          <button type="button" class="btn btn-secondary" onClick=${() => MA.call('EasyMove Support', 'Business support line · 24 hours')}>${EM.icon('phone', 18)}Call support</button>
        </div>` : html`
        <section class="col gap-10">
          ${h(MA.Sec, { n: 2 }, openClaim ? 'What else happened?' : 'What happened?')}
          <div class="ma-group" role="radiogroup" aria-label="Issue type">
            ${MA.ISSUES.filter((x) => o.stage !== 'cancelled' || x.id === 'charge' || x.id === 'other').map((x) => {
              const dis = x.id === openType;
              return html`<button type="button" key=${x.id} role="radio" aria-checked=${issue === x.id} disabled=${dis} class=${EM.cx('ma-radio', issue === x.id && 'on')} onClick=${() => { setIssue(x.id); touch('issue'); }}>
                <span class="rd"></span><span class="grow">${x.label}</span>${dis ? html`<span class="tiny muted">In ${openClaim.id}</span>` : null}</button>`;
            })}
          </div>
          ${show('issue') && html`<span class="err">${EM.icon('circle-alert', 14)}${errs.issue}</span>`}
        </section>

        ${def && html`<section class="col gap-12">
          ${h(MA.Sec, { n: 3 }, 'Details')}
          ${multi && html`<div class="col gap-8"><span class="label">Which stop?</span>
            <div class="chips">${o.stops.map((x, i) => h(EM.Chip, { key: i, sm: true, on: stop === i, onClick: () => { setStop(i); touch('stop'); } }, 'Stop ' + (i + 1) + ' · ' + x.name))}
              ${!def.items && h(EM.Chip, { sm: true, on: stop == null, onClick: () => setStop(null) }, 'Whole order')}</div>
            ${show('stop') && html`<span class="err">${EM.icon('circle-alert', 14)}${errs.stop}</span>`}</div>`}
          <div class="row-t gap-12">
            ${def.items && html`<div class="col gap-6 grow"><span class="label">Items affected</span>
              <div class="ma-step" role="group" aria-label="Items affected">
                <button type="button" aria-label="Fewer items" disabled=${items <= 1} onClick=${() => setItems(items - 1)}>${EM.icon('minus', 18)}</button>
                <span>${unitN(items)}</span>
                <button type="button" aria-label="More items" disabled=${items >= qty} onClick=${() => setItems(items + 1)}>${EM.icon('plus', 18)}</button>
              </div><span class="hint">Of ${o.items ? o.items.qty : 1} sent</span></div>`}
            ${showAmount && html`<label class="field grow"><span class="label">Amount claimed${!needAmount ? html` <span class="opt">(optional)</span>` : null}</span>
              <div class="prefix-wrap lg" style=${show('amount') ? 'border-color:var(--red-deep)' : ''}><span>S$</span><input inputmode="decimal" placeholder="0.00" aria-label="Amount claimed in Singapore dollars" value=${amount}
                onInput=${(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} onBlur=${() => { touch('amount'); if (amt != null) setAmount(amt.toFixed(2)); }} /></div>
              ${show('amount') ? html`<span class="err">${EM.icon('circle-alert', 14)}${errs.amount}</span>` : html`<span class="hint">${capNote}</span>`}</label>`}
          </div>
          ${h(EM.Field, { label: 'Description', required: true, error: show('desc') ? errs.desc : null, hint: desc.length + ' / 500' }, html`<textarea class="textarea" maxlength="500" placeholder=${def.id === 'damaged' ? '1 carton crushed on arrival. Pastries could not be sold.' : def.id === 'late' ? 'The delivery arrived 40 minutes after the quoted time.' : 'Tell us what happened'} value=${desc} onInput=${(e) => setDesc(e.target.value)} onBlur=${() => touch('desc')}></textarea>`)}
        </section>`}

        ${def && html`<section class="col gap-12">
          ${h(MA.Sec, { n: 4 }, 'Evidence')}
          <div class="ma-ev">
            <span class="row gap-8 strong small" style="color:#145C38">${EM.icon('circle-check', 18)}Evidence attached automatically</span>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">
              ${picked && html`<div class="col gap-4">${h(EM.Photo, { seed: MA.seed(o.id + 'pick'), w: '100%', h: 76, onClick: () => EM.viewPhoto({ seed: MA.seed(o.id + 'pick'), title: 'Pickup photo · ' + o.pickup.name, stamp: fmt.date(o.date) + ' · ' + picked }), label: 'Open pickup photo' })}<span class="micro muted">Pickup photo · ${fmt.dateShort(o.date)}, ${picked}</span></div>`}
              ${stopsShown.filter((x) => x.status === 'delivered').map((x) => html`<div class="col gap-4" key=${x.name}>${h(EM.Photo, { seed: MA.seed(o.id + x.name), w: '100%', h: 76, onClick: () => EM.viewPhoto({ seed: MA.seed(o.id + x.name), title: 'Drop-off photo · ' + x.name, stamp: fmt.date(o.date) + ' · ' + x.deliveredAt }), label: 'Open drop-off photo' })}<span class="micro muted ellipsis">Drop-off photo · ${fmt.dateShort(o.date)}, ${x.deliveredAt}</span></div>`)}
            </div>
            <button type="button" class="chip sm" style="align-self:flex-start;background:#fff" onClick=${timeline}>${EM.icon('file-text', 15)}Order timeline</button>
          </div>
          ${photos.length > 0 && html`<div class="row gap-10 wrap" style="padding-top:6px">
            ${photos.map((p, i) => html`<div class="ma-thumb" key=${p.ts + i}>
              ${h(EM.Photo, { seed: p.seed, kind: p.kind === 'paper' ? 'paper' : 'load', w: 72, h: 72, onClick: () => EM.viewPhoto({ seed: p.seed, kind: p.kind === 'paper' ? 'paper' : 'load', title: 'Your photo ' + (i + 1), stamp: p.ts + ' · GPS tagged' }), label: 'Open your photo ' + (i + 1) })}
              <button type="button" class="x" aria-label=${'Remove photo ' + (i + 1)} onClick=${() => setPhotos(photos.filter((_, j) => j !== i))}>${EM.icon('x', 14)}</button></div>`)}
          </div>`}
          ${photos.length < 6 ? html`<button type="button" class="ma-add" onClick=${() => snap('photo')}>${EM.icon('image-plus', 20)}Add photos <span class="small muted" style="font-weight:500">or an invoice</span></button>
            <button type="button" class="btn btn-link btn-sm" style="align-self:center" onClick=${() => snap('paper')}>${EM.icon('scan-line', 16)}Scan an invoice</button>` : html`<span class="tiny muted">6 photos is the maximum.</span>`}
        </section>`}

        ${def && html`<section class="col gap-10">
          ${h(MA.Sec, { n: 5 }, 'How should we reach you?')}
          <div class="ma-group" role="radiogroup" aria-label="Contact preference">
            ${[['chat', 'Messages in the app', 'Replies show on the claim page'], ['phone', 'Phone call', s.user.phone], ['email', 'Email', s.user.email]].map(([id, l, sub]) => html`<button type="button" key=${id} role="radio" aria-checked=${contact === id} class=${EM.cx('ma-radio', contact === id && 'on')} style="min-height:56px" onClick=${() => setContact(id)}>
              <span class="rd"></span><span class="col grow"><span>${l}</span><span class="tiny muted">${sub}</span></span></button>`)}
          </div>
        </section>`}
        ${def && !valid && html`<span class="tiny muted center-t">${Object.values(errs)[0]}</span>`}`}
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/orders/:id/report', ReportIssue, { code: 'D03', title: 'Report an issue', flow: 'account', surface: 'app', demo: '/app/orders/EM-481776/report' });
})();
