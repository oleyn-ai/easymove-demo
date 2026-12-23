/* C05 · Receipt — tax invoice / receipt with the full breakdown (quote lines, approved extras,
   platform fee, GST), billed to the business, download PDF, email, book again. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const fmt = EM.fmt;

  const nextMonth = (iso) => { const [y, m] = iso.split('-').map(Number); return m === 12 ? (y + 1) + '-01-01' : y + '-' + String(m + 1).padStart(2, '0') + '-01'; };

  function EmailForm({ close, o, to }) {
    const [v, setV] = useState(to);
    const [cc, setCc] = useState(true);
    const ok = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v.trim());
    return html`<div class="modal-bd col gap-12">
      <${EM.Field} label="Send to" error=${v && !ok ? 'Enter a valid email address' : null}><input class=${EM.cx('input lg', v && !ok && 'invalid')} type="email" value=${v} onInput=${(e) => setV(e.target.value)} /></${EM.Field}>
      <button type="button" class="check-row" style="border:0;background:none;padding:0;text-align:left" onClick=${() => setCc(!cc)}>
        <span class=${EM.cx('mb-check', cc && 'on')}>${cc ? EM.icon('check', 14, { stroke: 3 }) : null}</span><span class="small">Copy finance@kopilane.sg</span></button>
      <span class="tiny muted">PDF receipt ${o.id}-R1 · ${fmt.money(o.total)}</span>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
      <button type="button" class="btn btn-primary" disabled=${!ok} onClick=${() => { close(); EM.toast('Receipt sent', { sub: v.trim() + (cc ? ' and finance@kopilane.sg' : '') }); }}>${EM.icon('send', 18)}Send receipt</button></div>`;
  }

  function Receipt({ params }) {
    const MB = window.MB;
    const s = EM.useStore();
    const o = s.orders.find((x) => x.id === params.id);
    if (!o) return html`<${EM.Screen} title="Receipt" back="/app/orders">${h(EM.Empty, { icon: 'search-x', title: 'Order not found' })}</${EM.Screen}>`;
    MB.lastId = o.id;
    const c = s.company;
    const q = o.quote;
    const extras = (o.extras || []).filter((x) => x.status === 'approved');
    const cancelled = o.stage === 'cancelled';
    const final = o.stage === 'completed' || cancelled;
    const fare = EM.round2(q.fare + EM.sum(extras, (x) => x.amount));
    const v = EM.vehicle(o.vehicle);
    const credit = /credit/i.test(o.payment);
    const no = o.id + '-R1';
    const row = (a, b, sub, cls) => html`<div class=${'row between gap-12 ' + (cls || '')} style="align-items:flex-start"><span class="col"><span class="muted">${a}</span>${sub && html`<span class="tiny muted" style="margin-top:2px;font-weight:500">${sub}</span>`}</span><span class="tnum">${b}</span></div>`;
    const footer = html`<div class="g-2" style="gap:10px">
      <button type="button" class="btn btn-secondary" onClick=${() => EM.toast('Downloading ' + no + '.pdf', { tone: 'info', sub: 'Tax invoice / receipt · ' + fmt.money(o.total) })}>${EM.icon('download', 18)}Download PDF</button>
      <a class="btn btn-primary" href="#/app/orders">Done</a></div>`;
    return html`<${EM.Screen} title="Receipt" back=${'/app/orders/' + o.id + '/delivered'} footer=${footer}
      right=${html`<button type="button" class="icon-btn round" aria-label="Email receipt" onClick=${() => EM.sheet({ title: 'Email receipt', sub: no, render: (close) => h(EmailForm, { close, o, to: s.user.email }) })}>${EM.icon('mail', 20)}</button>`}>
      <div class="col gap-16">
        ${!final && html`<div class="note warn">${EM.icon('clock', 18)}<span>Provisional. The final tax invoice is issued when the order completes, including any extras you approve.</span></div>`}
        <article class="m-card col" aria-labelledby="rc-title" style="padding:20px 16px">
          <div class="row between"><${EM.Logo} height=${26} />${o.stage === 'completed' ? h(EM.Pill, { tone: 'ok' }, 'Paid') : cancelled ? h(EM.Pill, { tone: 'danger' }, 'Cancelled') : h(EM.Pill, { tone: 'info' }, 'In progress')}</div>
          <h2 id="rc-title" class="section-t" style="margin-top:14px">Tax invoice / Receipt</h2>
          <p class="col tiny muted" style="margin-top:4px;font-weight:500"><span>[EasyMove legal entity]</span><span>GST Reg. No. [TBC]</span></p>
          <dl class="g-2" style="gap:12px;margin-top:16px;padding:16px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)">
            <div class="col gap-2"><dt class="tiny muted" style="font-weight:500">Receipt no.</dt><dd class="ref" style="margin:0;font-size:14px;line-height:20px">${no}</dd></div>
            <div class="col gap-2"><dt class="tiny muted" style="font-weight:500">Date</dt><dd style="margin:0;font-size:14px;line-height:20px;font-weight:600">${fmt.date(o.date)}</dd></div>
          </dl>
          <div class="col" style="margin-top:16px"><h3 class="tiny strong muted" style="margin-bottom:4px">Billed to</h3>
            <span class="small strong" style="font-size:14px;line-height:20px">${c.name}</span><span class="tiny muted" style="font-weight:500">UEN ${c.uen}</span><span class="tiny muted" style="font-weight:500">${c.address}</span></div>
          <div class="col" style="margin-top:16px"><h3 class="tiny strong muted" style="margin-bottom:4px">Order</h3>
            <span class="small strong" style="font-size:14px;line-height:20px"><span class="ref">${o.id}</span> · ${o.department}${o.reference ? ' · ' + o.reference : ''}</span>
            <span class="tiny muted" style="font-weight:500">Booked by ${o.bookedBy} · ${fmt.date(o.date)}, ${o.time}</span>
            <span class="tiny muted" style="font-weight:500">${v.groupName === 'Light delivery' ? v.name : v.groupName + ' ' + v.name} · ${fmt.km(o.km)}${o.rider ? ' · ' + o.rider.name + ', ' + o.rider.plate : ''}</span></div>
          <div style="margin-top:14px"><${EM.RouteBlock} numbered=${o.stops.length > 1} stops=${[{ name: o.pickup.name, address: o.pickup.address, kind: 'pickup' }].concat(o.stops.map((x) => ({ name: x.name, address: x.address, right: x.deliveredAt ? html`<span class="tiny muted nowrap">${x.deliveredAt}</span>` : null })))} /></div>
          <div class="summary small" style="margin-top:16px;gap:8px;font-size:14px;line-height:20px">
            ${cancelled ? html`${row('Cancellation fee', fmt.money(o.cancelFee || 0), o.cancelReason)}
                ${row('Delivery fare', fmt.money(0), 'Not charged, the order was cancelled')}`
            : html`${q.lines.map((l, i) => html`<div key=${i}>${row(l[0], fmt.money(l[1]), null, l[1] < 0 ? 't-ok' : '')}</div>`)}
              ${extras.map((x, i) => html`<div key=${'x' + i}>${row(x.label, fmt.money(x.amount), x.by === 'Auto' ? 'Added from the rider\'s receipts' : 'Approved by ' + x.by + ' · ' + x.approved)}</div>`)}
              <div class="row between gap-12 strong" style="padding-top:8px;border-top:1px solid var(--line)"><span>Delivery fare</span><span class="tnum">${fmt.money(fare)}</span></div>
              ${row('Platform fee', fmt.money(q.fee))}
              ${row('GST 9% on platform fee', fmt.money(q.gst))}`}
            <div class="row-b between gap-12" style="margin-top:2px;padding-top:10px;border-top:1px solid var(--line)"><span class="h3">Total</span><span class="sora" style="font-size:20px;line-height:26px;font-weight:700;letter-spacing:-0.02em;color:var(--red-deep)">${fmt.money(o.total)}</span></div>
          </div>
          <div class="col" style="margin-top:16px"><h3 class="tiny strong muted" style="margin-bottom:4px">Payment</h3>
            <span class="small strong" style="font-size:14px;line-height:20px">${credit ? 'Business credit (Net 30)' : o.payment}</span>
            <span class="tiny muted" style="font-weight:500">${credit ? 'Billed to ' + c.short + ' on your monthly statement' : 'Charged when ' + (o.rider ? MB.first(o.rider.name) : 'the rider') + ' accepted' + (o.acceptedAt ? ' at ' + o.acceptedAt : '')}</span>
            ${o.tip ? html`<span class="tiny muted" style="font-weight:500;margin-top:6px">Tip ${fmt.money(o.tip)} to ${o.rider.name}, paid separately and not part of this invoice.</span>` : null}</div>
        </article>
        <div class="g-2" style="gap:10px">
          <button type="button" class="btn btn-secondary" onClick=${() => EM.sheet({ title: 'Email receipt', sub: no, render: (close) => h(EmailForm, { close, o, to: s.user.email }) })}>${EM.icon('mail', 18)}Email receipt</button>
          <button type="button" class="btn btn-secondary" onClick=${() => MB.rebook(o)}>${EM.icon('repeat', 18)}Book again</button>
        </div>
        <span class="tiny muted center-t">${credit ? 'This delivery appears on your ' + fmt.month(o.date) + ' statement, due ' + fmt.dateMed(EM.addDays(nextMonth(o.date), 30)) + '.' : 'Questions about this receipt? Contact business support.'}</span>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/orders/:id/receipt', Receipt, { code: 'C05', title: 'Receipt', flow: 'track', surface: 'app', demo: '/app/orders/EM-482913/receipt' });
})();
