/* B05 · Review and pay — route + vehicle summary, all-in price (locked countdown), promo code,
   payment method, department + PO reference, cancellation terms, place order. Step 4 of 4. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, useState } = EM;
  const MX = window.MX;
  const fmt = EM.fmt;

  function Review() {
    const MB = window.MB;
    const s = EM.useStore();
    const d = MB.useDraft();
    const v = EM.vehicle(d.vehicle);
    const q = MX.quote(d);
    const personal = s.mb && s.mb.workspace === 'personal';
    const [code, setCode] = useState('');
    const [codeErr, setCodeErr] = useState(null);
    const [lockKey, setLockKey] = useState(0);
    const [busy, setBusy] = useState(false);
    const left = EM.useCountdown(300, { key: lockKey, onDone: () => { setLockKey(lockKey + 1); EM.toast('Price re-checked', { tone: 'info', sub: 'No change. Locked for another 5 minutes.' }); } });
    const avail = MX.creditAvailable();
    const dept = s.departments.find((x) => x.id === d.department) || s.departments[0];
    const deptUsed = MX.deptSpend(dept.id);
    const creditOff = personal || q.total > avail;
    const pay = !d.payment || (d.payment === 'credit' && creditOff) ? (creditOff ? 'visa' : 'credit') : d.payment;
    const it = d.items || {};
    const helpers = MB.helperOk(d.vehicle) ? d.helpers || 0 : 0;
    const whenTxt = d.when === 'scheduled' ? fmt.dayShort(d.scheduledDate) + ', ' + d.scheduledAt : 'Now';
    const applyCode = () => {
      const c = code.trim().toUpperCase();
      if (!c) return;
      const p = MB.PROMOS[c];
      if (!p) { setCodeErr('This code is not valid or has expired.'); return; }
      MX.setDraft({ promo: { code: p.code, label: p.label, amount: p.amount } });
      setCode(''); setCodeErr(null);
      EM.toast('Promo applied', { sub: p.sub });
    };
    const place = () => {
      if (busy) return;
      setBusy(true);
      setTimeout(() => {
        const draft = EM.clone(EM.state().draft || d);
        draft.payment = pay;
        const o = MX.placeOrder(draft);
        MB.lastId = o.id;
        EM.go('/app/book/finding/' + o.id, { replace: true });
        if (o.stage === 'scheduled') EM.toast('Booking scheduled', { sub: o.id + ' · ' + fmt.dayShort(o.scheduledDate) + ', ' + o.scheduledAt });
      }, 600);
    };
    const methods = s.payments.map((p) => ({ ...p, title: p.id === 'credit' ? 'Business credit (Net 30)' : p.label, sub: p.id === 'credit' ? (personal ? 'Only in the ' + s.company.short + ' workspace' : q.total > avail ? 'Not enough credit left · ' + fmt.money(avail) + ' available' : 'Monthly statement · ' + fmt.money(avail) + ' available') : p.sub, off: p.id === 'credit' && creditOff }));
    const footer = html`<button type="button" class="btn btn-primary btn-block" disabled=${busy} onClick=${place}>${busy ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 20)}</span>Booking…` : (d.when === 'scheduled' ? 'Schedule delivery · ' : 'Book delivery · ') + fmt.money(q.total)}</button>`;

    return html`<${EM.Screen} header=${html`<${MB.WizTop} title="Review and pay" step=${4} back="/app/book/details" />`} footer=${footer}>
      <div class="col gap-16">
        <section class="m-card col gap-14" aria-labelledby="trip">
          <div class="row between"><h2 id="trip" class="section-t">Your delivery</h2><a href="#/app/book/route" class="btn btn-link" style="color:var(--red-deep);margin:-10px 0">Edit</a></div>
          <${EM.RouteBlock} numbered=${d.stops.length > 1} stops=${[{ name: d.pickup.name, address: MB.short(d.pickup.address), kind: 'pickup' }].concat(d.stops.map((x) => ({ name: x.name, address: [MB.short(x.address).split(', ').slice(0, 2).join(', '), x.recipient, x.pod === 'otp' ? 'OTP' : x.pod === 'photo' ? 'Photo' : null].filter(Boolean).join(' · ') })))} />
          <a href="#/app/book/vehicle" class="row gap-12" style="padding-top:14px;border-top:1px solid var(--line);color:inherit">
            <img src=${EM.vehicleImg(d.vehicle)} alt="" style="width:64px;height:46px;object-fit:contain;flex:none" />
            <span class="grow col gap-2" style="min-width:0"><span class="small strong" style="font-size:14px;line-height:20px">${v.full}</span>
              <span class="tiny muted" style="font-weight:500">${whenTxt} · ${it.qty} ${String(it.desc || 'items').toLowerCase()}, about ${fmt.kg(it.weight || 0)}${helpers ? ' · ' + fmt.plural(helpers, 'helper') : ''}${(d.addons || []).length ? ' · ' + d.addons.map((id) => EM.ADDONS.find((a) => a.id === id).label.split(' to ')[0].toLowerCase()).join(', ') : ''}</span></span>
            ${EM.icon('chevron-right', 18, { color: '#9E9E9E' })}
          </a>
        </section>

        <section class="col gap-10" aria-labelledby="quote">
          <div class="row between"><h2 id="quote" class="section-t">All-in price</h2><span class="pill info nodot" style="gap:6px">${EM.icon('lock', 13)}Locked for <span class="tnum">${fmt.mmss(left)}</span></span></div>
          <div class="m-card" style="padding:6px">
            <${EM.Summary} rows=${q.lines.map((l) => [l[0], fmt.money(l[1]), l[1] < 0 ? 'promo' : '']).concat([html`<div class="srow sub" style="padding-top:10px;border-top:1px solid var(--line)" key="f"><span>Delivery fare</span><span>${fmt.money(q.fare)}</span></div>`, ['Platform fee', fmt.money(q.fee)], ['GST 9% on platform fee', fmt.money(q.gst)]])}
              total=${['Total', fmt.money(q.total)]} />
          </div>
          <span class="tiny muted">No hidden fees. If you change the order, we re-quote before you pay.</span>
        </section>

        <section class="col gap-8" aria-labelledby="promo">
          <span id="promo" class="label">Promo code</span>
          ${d.promo ? html`<div class="row gap-12" style="padding:12px 14px;background:var(--ok-bg);border-radius:12px">
              ${EM.icon('ticket-percent', 20, { color: '#1E7F4F' })}
              <span class="grow col"><span class="small strong">${d.promo.code} applied</span><span class="tiny" style="color:#145C38">${fmt.money(-d.promo.amount)} off the delivery fare</span></span>
              <button type="button" class="btn btn-link btn-sm" style="color:var(--ink)" onClick=${() => { MX.setDraft({ promo: null }); EM.toast('Promo removed', { tone: 'info' }); }}>Remove</button>
            </div>`
          : html`<div class="row gap-8">
              <div class="input-wrap grow"><span class="lead">${EM.icon('ticket-percent', 18)}</span><input class=${EM.cx('input lg', codeErr && 'invalid')} style="padding-left:40px;text-transform:uppercase" placeholder="Enter code" aria-label="Promo code" value=${code} onInput=${(e) => { setCode(e.target.value); setCodeErr(null); }} onKeyDown=${(e) => { if (e.key === 'Enter') applyCode(); }} /></div>
              <button type="button" class="btn btn-secondary" style="height:52px" disabled=${!code.trim()} onClick=${applyCode}>Apply</button>
            </div>
            ${codeErr && html`<span class="err">${EM.icon('circle-alert', 14)}${codeErr}</span>`}`}
        </section>

        <section class="col gap-8" role="radiogroup" aria-labelledby="pay">
          <h2 id="pay" class="section-t" style="margin-bottom:2px">Payment</h2>
          ${methods.map((p) => { const on = pay === p.id && !p.off; return html`<button type="button" key=${p.id} role="radio" aria-checked=${on} aria-disabled=${p.off} class=${EM.cx('mb-opt', on && 'on', p.off && 'off')} style="min-height:0;padding:14px" onClick=${() => { if (!p.off) MX.setDraft({ payment: p.id }); }}>
            <${MB.Ico} name=${p.icon} tone=${on ? 'white' : ''} />
            <span class="grow col gap-2" style="min-width:0"><span class="h3" style="font-size:15px">${p.title}</span><span class="tiny muted" style="font-weight:500">${p.sub}</span></span>
            <span class=${EM.cx('mb-radio', on && 'on')}></span>
          </button>`; })}
        </section>

        <div class="g-2" style="gap:10px">
          <${EM.Field} label="Department"><select class="select lg" value=${d.department} onChange=${(e) => MX.setDraft({ department: e.target.value })}>${s.departments.map((x) => html`<option key=${x.id} value=${x.id}>${x.name}</option>`)}</select></${EM.Field}>
          <${EM.Field} label="PO reference" optional=${!d.reference}><input class="input lg" value=${d.reference || ''} placeholder="e.g. PO-OUT-1108" onInput=${(e) => MX.setDraft({ reference: e.target.value.toUpperCase() })} /></${EM.Field}>
        </div>
        <div class="col gap-6" style="margin-top:-6px">
          <div class="row between tiny muted"><span>${dept.name} budget this month</span><span class="tnum">${fmt.money(deptUsed + q.total, { dp: 0 })} of ${fmt.money(dept.budget, { dp: 0 })}</span></div>
          <${EM.Progress} value=${deptUsed + q.total} max=${dept.budget} thin=${true} tone=${deptUsed + q.total > dept.budget ? 'danger' : deptUsed + q.total > dept.budget * 0.85 ? 'warn' : ''} />
        </div>

        <ul class="m-card col gap-10" style="list-style:none;margin:0;padding:14px 16px">
          <li class="row-t gap-10 small">${EM.icon('circle-check', 18, { color: '#1E7F4F' })}<span>Free to cancel within 9 min of a rider accepting.</span></li>
          <li class="row-t gap-10 small">${EM.icon('timer', 18, { color: '#616161' })}<span>Waiting time: the first 10 min are free. After that, the rider can request a fee for you to approve.</span></li>
        </ul>
        <div class="row gap-12" style="padding:12px 14px;background:var(--ok-bg);border-radius:12px">${EM.icon('shield-check', 20, { color: '#1E7F4F' })}<span class="strong" style="font-size:14px;line-height:20px">You're only charged once a rider accepts.</span></div>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/book/review', Review, { code: 'B05', title: 'Review and pay', flow: 'book', surface: 'app' });
})();
