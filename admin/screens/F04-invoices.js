/* F04 · Invoices — merchant receivables: KPIs, invoices / credit notes / statements, tax-invoice drawer with
   payments and dunning, record payment (frees merchant credit), send reminder (email preview), issue and void
   credit notes, bulk reminders for overdue invoices, CSV export. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const AD = window.AD;
  const AT = window.AT;
  const fmt = EM.fmt;
  const TODAY = EM.TODAY;
  const money = fmt.money;

  const doc = (id) => EM.state().merchantInvoices.find((d) => d.id === id);
  const short = (n) => String(n).replace(/ Pte Ltd$/, '');
  const addressOf = (m) => (m.id === 'M-1042' ? '18 Tai Seng Street, #03-02, Singapore 539775' : EM.geo.address(m.area, EM.rng(parseInt(m.id.slice(2), 10) * 31)));
  const CN_REASONS = ['Service failure · late delivery', 'Waiting fee reversed', 'Billing correction · wrong vehicle charged', 'Billing correction · duplicate booking', 'Goodwill', 'Claim settlement'];

  function dunning(d) {
    const am = (AD.merchant(d.merchantId) || {}).accountManager;
    const contact = AT.billingContact(AD.merchant(d.merchantId) || { contact: '', email: '' }).name;
    const paidOn = AT.invStatus(d) === 'Paid' ? ((d.payments || []).slice(-1)[0] || {}).date : null;
    const steps = [
      [d.issued, 'Invoice emailed to ' + contact],
      [EM.addDays(d.due, -8), 'Reminder email'],
      [d.due, 'Due-date notice'],
      [EM.addDays(d.due, 7), 'Overdue 7 days · email and SMS to ' + contact],
      [EM.addDays(d.due, 14), 'Overdue 14 days · account manager ' + (am && am !== '—' ? am : 'Grace Lim') + ' calls'],
      [EM.addDays(d.due, 30), 'Overdue 30 days · credit hold applied automatically', true],
      [EM.addDays(d.due, 60), 'Overdue 60 days · collections', true],
    ];
    let nextSet = false;
    return steps.map(([date, text, bad]) => {
      let state;
      if (paidOn && date > paidOn) state = 'skip';
      else if (date <= TODAY) state = 'done';
      else if (!nextSet && !d.dunningPaused) { state = 'next'; nextSet = true; } else state = 'todo';
      return { date, text, bad, state };
    });
  }

  /* ---------------- modals ---------------- */
  function RecordPayment({ id, close }) {
    const d = doc(id);
    const bal = AT.invBalance(d);
    const [amt, setAmt] = useState(bal.toFixed(2));
    const [date, setDate] = useState(TODAY);
    const [method, setMethod] = useState('PayNow');
    const [ref, setRef] = useState('');
    const a = Number(amt);
    const errs = {};
    if (!(a > 0)) errs.amt = 'Enter the amount received';
    else if (a > bal + 0.004) errs.amt = 'More than the balance of ' + money(bal) + '. Record the extra as a separate credit.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > TODAY) errs.date = 'Date cannot be in the future';
    else if (date < d.issued) errs.date = 'Date is before the invoice was issued';
    const valid = !Object.keys(errs).length;
    const save = () => {
      const amount = EM.round2(a);
      let freed = 0, after = 0;
      EM.set((s) => {
        const x = s.merchantInvoices.find((y) => y.id === id);
        x.payments.push({ date, amount, method, ref: ref.trim() || 'PAY-' + (700000 + s.audit.length * 37), by: s.me.name, at: EM.nowHM() });
        const m = s.merchants.find((y) => y.id === x.merchantId);
        if (m) { const before = m.creditUsed; m.creditUsed = EM.round2(Math.max(0, m.creditUsed - amount)); freed = EM.round2(before - m.creditUsed); after = m.creditUsed; }
      });
      const st = AT.invStatus(doc(id));
      AD.log('Recorded payment', id, `${money(amount)} via ${method} · ${short(d.merchant)} · ${st === 'Paid' ? 'paid in full' : 'balance ' + money(AT.invBalance(doc(id)))} · credit freed ${money(freed)}`);
      EM.toast('Payment recorded · ' + money(amount), { sub: `${id} is ${st.toLowerCase()} · ${money(freed)} of credit freed for ${short(d.merchant)} (now ${money(after)} used)` });
      close(true);
    };
    return html`<div class="modal-bd col gap-14">
        <div class="summary"><div class="srow"><span>Invoice total</span><span>${money(d.total)}</span></div><div class="srow"><span>Paid and credited so far</span><span>${money(EM.round2(AT.invPaid(d) + AT.invCredited(d)))}</span></div><div class="stotal"><span>Balance due</span><span>${money(bal)}</span></div></div>
        <div class="g-2">
          <${EM.Field} label="Amount received" required error=${errs.amt}><div class="prefix-wrap"><span>S$</span><input inputmode="decimal" aria-label="Amount received" value=${amt} onInput=${(e) => setAmt(e.target.value.replace(/[^\d.]/g, ''))} /></div></${EM.Field}>
          <${EM.Field} label="Date received" required error=${errs.date}><input class="input" type="date" value=${date} max=${TODAY} min=${d.issued} onInput=${(e) => setDate(e.target.value)} /></${EM.Field}>
        </div>
        <div class="g-2">
          <${EM.Field} label="Method"><select class="select" value=${method} onChange=${(e) => setMethod(e.target.value)}>${AT.PAY_METHODS.map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
          <${EM.Field} label="Bank reference" optional><input class="input" value=${ref} onInput=${(e) => setRef(e.target.value)} placeholder=${'For example ' + id} /></${EM.Field}>
        </div>
        ${valid ? h(EM.Note, { tone: 'info' }, a >= bal - 0.004 ? 'Marks ' + id + ' as paid and frees ' + money(a) + ' of ' + short(d.merchant) + '\'s credit limit.' : 'Marks ' + id + ' as partially paid. ' + money(EM.round2(bal - a)) + ' stays outstanding.') : null}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!valid} onClick=${save}>Record ${a > 0 ? money(a) : 'payment'}</button></div>`;
  }

  function SendReminder({ id, close }) {
    const d = doc(id);
    const m = AD.merchant(d.merchantId) || {};
    const c = AT.billingContact(m);
    const st = AT.invStatus(d);
    const over = st === 'Overdue';
    const [sms, setSms] = useState(over);
    const subject = (over ? 'Overdue: ' : 'Reminder: ') + d.id + ' for ' + money(AT.invBalance(d)) + (over ? ' was due ' : ' is due ') + fmt.date(d.due);
    const body = `Hi ${AT.first(c.name)},\n\n${over ? 'Our records show that invoice ' + d.id + ' is now ' + EM.daysBetween(d.due, TODAY) + ' days overdue.' : 'This is a friendly reminder that invoice ' + d.id + ' is due on ' + fmt.date(d.due) + '.'} The balance is ${money(AT.invBalance(d))} for ${d.deliveries} deliveries in ${d.periodLabel}.\n\nYou can pay by PayNow, bank transfer or GIRO. Please quote ${d.id} as the payment reference.${over ? '\n\nIf payment is not received within 30 days of the due date, new bookings on credit terms are paused automatically.' : ''}\n\nThank you,\nEasyMove Finance`;
    const [text, setText] = useState(body);
    const send = () => {
      EM.set((s) => { const x = s.merchantInvoices.find((y) => y.id === id); x.reminders.push({ date: TODAY, at: EM.nowHM(), by: s.me.name, channel: sms ? 'Email and SMS' : 'Email', to: c.name }); });
      AD.log('Sent invoice reminder', id, (sms ? 'Email and SMS' : 'Email') + ' to ' + c.name + ' · ' + short(d.merchant) + ' · ' + money(AT.invBalance(d)));
      EM.toast('Reminder sent to ' + c.name, { sub: id + ' · ' + (sms ? 'email and SMS' : 'email') });
      close(true);
    };
    return html`<div class="modal-bd col gap-12">
        <dl class="at-dl"><dt>To</dt><dd>${c.name} · ${c.role} · ${c.email}</dd><dt>Cc</dt><dd>${m.accountManager && m.accountManager !== '—' ? m.accountManager + ' (account manager)' : 'finance@easymove.sg'}</dd><dt>Subject</dt><dd>${subject}</dd><dt>Attachment</dt><dd class="row gap-4">${EM.icon('paperclip', 14)}${d.id}.pdf</dd></dl>
        <textarea class="textarea" style="min-height:220px;font-size:13.5px" aria-label="Email message" value=${text} onInput=${(e) => setText(e.target.value)}></textarea>
        <label class="check-row small"><input type="checkbox" checked=${sms} onChange=${(e) => setSms(e.target.checked)} />Also send an SMS with the payment link</label>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!text.trim()} onClick=${send}>${EM.icon('send', 16)}Send reminder</button></div>`;
  }

  function IssueCredit({ id, close }) {
    const s = EM.useStore();
    const d = doc(id);
    const bal = AT.invBalance(d);
    const [amt, setAmt] = useState('');
    const [reason, setReason] = useState('');
    const [note, setNote] = useState('');
    const a = Number(amt);
    const err = amt && !(a > 0) ? 'Enter an amount' : a > bal + 0.004 ? 'Cannot be more than the balance of ' + money(bal) : null;
    const valid = a > 0 && !err && reason;
    const cnId = AT.nextCN(s);
    const save = () => {
      const amount = EM.round2(a);
      EM.set((st) => {
        const x = st.merchantInvoices.find((y) => y.id === id);
        x.credits.push({ id: cnId, amount });
        st.merchantInvoices.push({ kind: 'cn', id: cnId, merchantId: x.merchantId, merchant: x.merchant, issued: TODAY, invoiceId: x.id, appliesTo: null, amount, reason: reason + (note.trim() ? ' · ' + note.trim() : ''), status: 'Applied', by: st.me.name });
        const m = st.merchants.find((y) => y.id === x.merchantId); if (m) m.creditUsed = EM.round2(Math.max(0, m.creditUsed - amount));
      });
      AD.log('Issued credit note', cnId, money(amount) + ' against ' + id + ' · ' + reason);
      EM.toast('Credit note ' + cnId + ' issued', { sub: money(amount) + ' off ' + id + ' · emailed to ' + AT.billingContact(AD.merchant(d.merchantId)).name });
      close(true);
    };
    return html`<div class="modal-bd col gap-14">
        <dl class="at-dl"><dt>Credit note</dt><dd class="ref">${cnId}</dd><dt>Against</dt><dd>${id} · balance ${money(bal)}</dd></dl>
        <div class="g-2">
          <${EM.Field} label="Amount" required error=${err}><div class="prefix-wrap"><span>S$</span><input inputmode="decimal" aria-label="Credit amount" value=${amt} onInput=${(e) => setAmt(e.target.value.replace(/[^\d.]/g, ''))} placeholder="0.00" /></div></${EM.Field}>
          <${EM.Field} label="Reason" required><select class="select" value=${reason} onChange=${(e) => setReason(e.target.value)}><option value="">Choose a reason</option>${CN_REASONS.map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
        </div>
        <${EM.Field} label="Note on the credit note" optional><input class="input" value=${note} onInput=${(e) => setNote(e.target.value)} placeholder="For example: EM-482310 late by 40 min" /></${EM.Field}>
        ${h(EM.Note, { tone: 'info' }, 'Credit notes over S$500 need Finance lead approval. GST is adjusted only on the platform-fee part.')}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!valid || a > 500} onClick=${save}>${a > 500 ? 'Needs Finance lead' : 'Issue credit note'}</button></div>`;
  }

  const openPay = (id) => EM.modal({ title: 'Record payment', sub: id, size: 'sm', render: (close) => h(RecordPayment, { id, close }) });
  const openRemind = (id) => EM.modal({ title: 'Send reminder', sub: 'Preview the email before it goes out', size: 'lg', render: (close) => h(SendReminder, { id, close }) });
  const openCredit = (id) => EM.modal({ title: 'Issue credit note', sub: id, size: 'sm', render: (close) => h(IssueCredit, { id, close }) });
  const pdf = (id) => { AT.fakeDownload(id + '.pdf', 'Tax invoice PDF'); };

  /* ---------------- invoice drawer ---------------- */
  function InvoicePanel({ id, close }) {
    const s = EM.useStore();
    const d = s.merchantInvoices.find((x) => x.id === id);
    if (!d) return html`<div class="modal-bd">${h(EM.Empty, { title: 'Document not found' })}</div>`;
    const m = AD.merchant(d.merchantId) || { name: d.merchant, uen: '—', area: 'Ubi', terms: d.terms };
    const c = AT.billingContact(m);
    const st = AT.invStatus(d);
    const bal = AT.invBalance(d);
    const open = bal > 0;
    const pauseDunning = async () => {
      if (d.dunningPaused) { EM.set((x) => { x.merchantInvoices.find((y) => y.id === id).dunningPaused = null; }); AD.log('Resumed dunning', id); EM.toast('Dunning resumed', { sub: id }); return; }
      const r = await EM.confirm({ title: 'Pause dunning for ' + id + '?', message: 'No automatic reminders or credit hold until you resume it.', input: { label: 'Reason code', type: 'select', options: ['DN-01 · Dispute under review', 'DN-02 · Payment plan agreed', 'DN-03 · Awaiting purchase order', 'DN-04 · Customer bank delay confirmed'] }, confirmLabel: 'Pause dunning' });
      if (!r) return;
      EM.set((x) => { x.merchantInvoices.find((y) => y.id === id).dunningPaused = r; });
      AD.log('Paused dunning', id, r);
      EM.toast('Dunning paused', { tone: 'info', sub: r });
    };
    const IRAS = [['Supplier name and address', true], ['GST registration number', false], ['Invoice number and date', true], ['Customer name and address', true], ['Description of supply', true], ['GST rate', true], ['Amount before GST, GST and total', true], ['Issued within 30 days', true]];
    return html`<div class="modal-bd col gap-16 at-bd">
        <div class="row wrap gap-8">
          <button type="button" class="btn btn-secondary btn-sm" onClick=${() => pdf(id)}>${EM.icon('download', 16)}Download PDF</button>
          <button type="button" class="btn btn-secondary btn-sm" disabled=${!open} onClick=${() => openRemind(id)}>${EM.icon('mail', 16)}Send reminder</button>
          <button type="button" class="btn btn-secondary btn-sm" disabled=${!open} onClick=${() => openCredit(id)}>${EM.icon('file-minus', 16)}Issue credit note</button>
          <button type="button" class="btn btn-primary btn-sm" disabled=${!open} onClick=${() => openPay(id)}>${EM.icon('banknote', 16)}Record payment</button>
          <${EM.Menu} ariaLabel="More invoice actions" label="" icon="ellipsis" btnClass="btn btn-ghost btn-sm btn-icon" items=${[{ label: d.dunningPaused ? 'Resume dunning' : 'Pause dunning', icon: d.dunningPaused ? 'play' : 'pause', disabled: !open, onClick: pauseDunning }, { label: 'Copy payment reference', icon: 'copy', onClick: () => AT.copy(id, 'payment reference ' + id) }, { label: 'Open merchant account', icon: 'building-2', onClick: () => { close(); EM.go('/merchants/' + d.merchantId); } }]} />
        </div>
        <div class="row wrap gap-12 summary" style="flex-direction:row;align-items:center">
          ${h(EM.Pill, { tone: AT.INV_TONE[st] }, AT.invLabel(d))}
          <span class="small">Balance <b class="sora">${money(bal)}</b> of ${money(d.total)}</span>
          <span class="grow"></span>
          ${m.creditLimit ? html`<span class="tiny muted">${short(m.name)} credit used <b class="t-ink">${money(m.creditUsed)}</b> of ${money(m.creditLimit)}</span>` : null}
        </div>
        ${d.dunningPaused ? h(EM.Note, { tone: 'info', icon: 'pause' }, 'Dunning paused · ' + d.dunningPaused) : null}
        <article class="at-paper col gap-20" aria-label=${'Tax invoice ' + d.id}>
          <div class="row between wrap gap-12"><${EM.Logo} height=${24} /><b class="sora" style="font-size:22px">Tax invoice</b></div>
          <div class="g-2">
            <div class="col gap-2 small"><span class="tiny muted strong">From</span><b>[EasyMove legal entity]</b><span>[Registered address]</span><span>GST Reg. No. [TBC]</span></div>
            <dl class="at-dl"><dt>Invoice no</dt><dd class="ref">${d.id}</dd><dt>Invoice date</dt><dd>${fmt.dateMed(d.issued)}</dd><dt>Due date</dt><dd>${fmt.dateMed(d.due)}</dd><dt>Terms</dt><dd>${d.terms}</dd></dl>
          </div>
          <div class="col gap-2 small"><span class="tiny muted strong">Bill to</span><b>${m.name}</b><span>${addressOf(m)}</span><span>UEN ${m.uen}</span><span>Attn ${c.name}</span></div>
          <div class="table-wrap"><table class="table compact"><thead><tr><th>Description</th><th class="num">GST</th><th class="num">Amount</th></tr></thead><tbody>
            <tr><td style="height:auto;padding-top:10px;padding-bottom:10px"><div class="col"><b class="small">Delivery fares collected on behalf of riders</b><span class="tiny muted">${d.deliveries} deliveries, ${d.periodLabel}</span></div></td><td class="num"><div class="col" style="align-items:flex-end"><span class="small">Not applicable</span><span class="tiny muted">Agent model, to confirm</span></div></td><td class="num">${money(d.fares)}</td></tr>
            <tr><td style="height:auto;padding-top:10px;padding-bottom:10px"><div class="col"><b class="small">Platform fees</b><span class="tiny muted">${d.deliveries} × S$0.50</span></div></td><td class="num">9% · ${money(d.gst)}</td><td class="num">${money(d.fees)}</td></tr>
          </tbody></table></div>
          <div class="row" style="justify-content:flex-end"><div class="summary" style="width:min(340px,100%)">
            <div class="srow"><span>Amount before GST</span><span>${money(EM.round2(d.fares + d.fees))}</span></div>
            <div class="srow"><span>GST 9%</span><span>${money(d.gst)}</span></div>
            ${(d.payments || []).map((p, i) => html`<div class="srow" key=${'p' + i}><span>Paid ${fmt.dateShort(p.date)} · ${p.method}</span><span>−${money(p.amount)}</span></div>`)}
            ${(d.credits || []).map((cr) => html`<div class="srow" key=${cr.id}><span>Credit note ${cr.id}</span><span>−${money(cr.amount)}</span></div>`)}
            <div class="stotal"><span>${d.payments.length || d.credits.length ? 'Balance due' : 'Total'}</span><span>${money(d.payments.length || d.credits.length ? bal : d.total)}</span></div>
          </div></div>
          <div class="col gap-2 small" style="border-top:1px solid var(--line);padding-top:14px"><span class="tiny muted strong">Payment methods</span><span>PayNow · bank transfer · GIRO</span><span class="tiny muted">Please quote ${d.id} as the payment reference.</span></div>
        </article>
        <div class="row-t wrap gap-16">
          <section class="card col gap-10" style="flex:1 1 300px">
            <div class="card-hd"><h3 class="h3">Dunning schedule</h3><span class="tiny muted">${d.dunningPaused ? 'Paused' : st === 'Paid' ? 'Stopped · paid' : 'Automatic'}</span></div>
            <ol class="at-dun">${dunning(d).map((x, i) => html`<li key=${i} style=${x.state === 'skip' ? 'opacity:.45' : ''}><span class=${'d ' + (x.state === 'done' ? 'done' : x.state === 'next' ? 'next' : x.bad ? 'bad' : '')}></span>
              <div class="col"><span class="tiny strong">${fmt.dayShort(x.date)}${x.state === 'next' ? html` · <span class="t-info">next step</span>` : x.state === 'done' ? ' · done' : ''}</span><span class=${'small ' + (x.bad && x.state !== 'skip' ? 't-danger' : '')}>${x.text}</span></div></li>`)}</ol>
            ${(d.reminders || []).length ? html`<div class="col gap-2" style="border-top:1px solid var(--line-soft);padding-top:8px">${d.reminders.map((r, i) => html`<span key=${i} class="tiny muted">${AT.when(r.date, r.at)} · ${r.what || 'Reminder'} · ${r.channel} to ${r.to} · ${r.by}</span>`)}</div>` : null}
          </section>
          <section class="card col gap-8" style="flex:1 1 240px">
            <div class="card-hd"><h3 class="h3">IRAS checklist</h3>${h(EM.Pill, { tone: 'warn' }, '7 of 8')}</div>
            ${IRAS.map(([t, ok]) => html`<div key=${t} class="row gap-8 small" style="min-height:28px">${EM.icon(ok ? 'circle-check' : 'triangle-alert', 16, { color: ok ? 'var(--ok)' : 'var(--warn)' })}<span class="grow">${t}</span>${ok ? null : html`<span class="tag warn">[TBC]</span>`}</div>`)}
            <span class="tiny muted">Full tax invoice fields. Records are kept for 5 years.</span>
          </section>
        </div>
      </div>`;
  }

  function CreditPanel({ id }) {
    const s = EM.useStore();
    const d = s.merchantInvoices.find((x) => x.id === id);
    if (!d) return html`<div class="modal-bd">${h(EM.Empty, { title: 'Credit note not found' })}</div>`;
    const m = AD.merchant(d.merchantId) || { name: d.merchant, uen: '—', area: 'Ubi' };
    const voidIt = async () => {
      const ok = await EM.confirm({ title: 'Void ' + d.id + '?', message: money(d.amount) + ' is added back to ' + short(d.merchant) + '\'s balance. The credit note stays on record as voided.', confirmLabel: 'Void credit note', danger: true });
      if (!ok) return;
      EM.set((st) => {
        const x = st.merchantInvoices.find((y) => y.id === id); x.status = 'Voided';
        if (x.invoiceId) { const inv = st.merchantInvoices.find((y) => y.id === x.invoiceId); if (inv) inv.credits = inv.credits.filter((cr) => cr.id !== id); }
        const mm = st.merchants.find((y) => y.id === x.merchantId); if (mm) mm.creditUsed = EM.round2(mm.creditUsed + x.amount);
      });
      AD.log('Voided credit note', d.id, money(d.amount) + ' · ' + short(d.merchant));
      EM.toast('Credit note voided', { tone: 'warn', sub: d.id });
    };
    return html`<div class="modal-bd col gap-16">
        <div class="row wrap gap-8"><button type="button" class="btn btn-secondary btn-sm" onClick=${() => pdf(d.id)}>${EM.icon('download', 16)}Download PDF</button>
          ${d.status !== 'Voided' ? html`<button type="button" class="btn btn-danger btn-sm" onClick=${voidIt}>${EM.icon('ban', 16)}Void</button>` : null}
          ${d.invoiceId ? html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => openDoc(d.invoiceId)}>Open ${d.invoiceId}</button>` : null}</div>
        <article class="at-paper col gap-16">
          <div class="row between"><${EM.Logo} height=${22} /><b class="sora" style="font-size:20px">Credit note</b></div>
          <dl class="at-dl"><dt>Credit note no</dt><dd class="ref">${d.id}</dd><dt>Date</dt><dd>${fmt.dateMed(d.issued)}</dd><dt>Customer</dt><dd>${m.name} · UEN ${m.uen}</dd><dt>Applies to</dt><dd>${d.invoiceId || d.appliesTo}</dd><dt>Reason</dt><dd>${d.reason}</dd>${d.ref ? html`<dt>Reference</dt><dd>${d.ref}</dd>` : null}<dt>Issued by</dt><dd>${d.by}</dd><dt>Status</dt><dd>${h(EM.Pill, { tone: AT.INV_TONE[d.status] }, d.status)}</dd></dl>
          <div class="summary"><div class="stotal"><span>Credit</span><span>−${money(d.amount)}</span></div></div>
        </article>
      </div>`;
  }

  function openDoc(id) {
    const d = doc(id); if (!d) return EM.toast('Document ' + id + ' not found', { tone: 'warn' });
    if (d.kind === 'cn') EM.drawer({ size: 'sm', title: d.id, sub: short(d.merchant) + ' · credit note', render: (close) => h(CreditPanel, { id, close }) });
    else EM.drawer({ size: 'lg', title: d.id, sub: short(d.merchant) + ' · ' + d.periodLabel + ' · ' + d.terms, render: (close) => h(InvoicePanel, { id, close }) });
  }

  /* ---------------- page ---------------- */
  function Invoices({ query }) {
    const s = EM.useStore();
    const [tab, setTab] = useState(query.doc && /^CN-/.test(query.doc) ? 'cn' : query.tab === 'statements' ? 'statements' : 'inv');
    const qDoc = query.q && doc(String(query.q).trim().toUpperCase()) ? String(query.q).trim().toUpperCase() : null;
    useEffect(() => { const id = query.inv || query.doc || qDoc; if (id) { if (/^CN-/.test(id)) setTab('cn'); setTimeout(() => openDoc(id), 80); } }, [query.inv, query.doc, query.q]);
    const docs = s.merchantInvoices;
    const inv = docs.filter((d) => d.kind === 'inv').slice().sort((a, b) => b.issued.localeCompare(a.issued) || b.id.localeCompare(a.id));
    const cns = docs.filter((d) => d.kind === 'cn').slice().sort((a, b) => b.issued.localeCompare(a.issued) || b.id.localeCompare(a.id));
    const open = inv.filter((d) => AT.invBalance(d) > 0);
    const overdue = open.filter((d) => AT.invStatus(d) === 'Overdue');
    const week = open.filter((d) => d.due >= TODAY && d.due <= EM.addDays(TODAY, 7));
    const pays = inv.flatMap((d) => (d.payments || []).filter((p) => p.date >= '2026-11-01'));
    const sum = (l) => EM.round2(EM.sum(l, (d) => AT.invBalance(d)));
    const oldest = overdue.reduce((mx, d) => Math.max(mx, EM.daysBetween(d.due, TODAY)), 0);

    const remindOverdue = async (list) => {
      const l = list || overdue;
      if (!l.length) return EM.toast('Nothing overdue', { tone: 'info' });
      const merchants = Array.from(new Set(l.map((d) => short(d.merchant))));
      const ok = await EM.confirm({ title: 'Send ' + fmt.plural(l.length, 'reminder') + '?', message: 'Email and SMS to the billing contact at ' + merchants.join(', ') + '. Account managers are copied.', confirmLabel: 'Send reminders' });
      if (!ok) return;
      EM.set((st) => l.forEach((x) => { const d = st.merchantInvoices.find((y) => y.id === x.id); const m = st.merchants.find((y) => y.id === d.merchantId); d.reminders.push({ date: TODAY, at: EM.nowHM(), by: st.me.name, channel: 'Email and SMS', to: m ? AT.billingContact(m).name : 'billing contact' }); }));
      AD.log(list ? 'Sent invoice reminders' : 'Sent overdue reminders', fmt.plural(l.length, 'invoice'), l.map((d) => d.id).join(', '));
      EM.toast(fmt.plural(l.length, 'reminder') + ' sent', { sub: merchants.join(', ') });
    };
    const exportCsv = () => AT.csv('merchant-invoices-' + TODAY + '.csv', ['Number', 'Type', 'Merchant', 'Issued', 'Due', 'Terms', 'Deliveries', 'Fares', 'Platform fees', 'GST', 'Total', 'Paid', 'Credited', 'Balance', 'Status'],
      inv.map((d) => [d.id, 'Invoice', d.merchant, d.issued, d.due, d.terms, d.deliveries, d.fares, d.fees, d.gst, d.total, AT.invPaid(d), AT.invCredited(d), AT.invBalance(d), AT.invLabel(d)])
        .concat(cns.map((d) => [d.id, 'Credit note', d.merchant, d.issued, '', '', '', '', '', 0, -d.amount, '', '', '', d.status])));

    const invCols = [
      { key: 'id', label: 'Number', render: (d) => html`<span class="ref nowrap">${d.id}</span>` },
      { key: 'merchant', label: 'Customer', render: (d) => html`<div class="col" style="min-width:170px"><${AT.MerchantRef} id=${d.merchantId} name=${d.merchant} /><span class="tiny muted">${d.terms} · ${d.deliveries} deliveries</span></div>` },
      { key: 'issued', label: 'Issued', render: (d) => html`<span class="nowrap">${fmt.dateMed(d.issued)}</span>` },
      { key: 'due', label: 'Due', render: (d) => html`<span class=${'nowrap ' + (AT.invStatus(d) === 'Overdue' ? 't-danger strong' : '')}>${fmt.dateMed(d.due)}</span>` },
      { key: 'total', label: 'Amount', num: true, render: (d) => html`<b class="tnum">${money(d.total)}</b>` },
      { key: 'gst', label: 'GST', num: true, render: (d) => money(d.gst) },
      { key: 'balance', label: 'Balance', num: true, render: (d) => { const b = AT.invBalance(d); return html`<span class=${b > 0 ? 'strong' : 'muted'}>${money(b)}</span>`; }, sortValue: (d) => AT.invBalance(d) },
      { key: 'status', label: 'Status', render: (d) => h(EM.Pill, { tone: AT.INV_TONE[AT.invStatus(d)] }, AT.invLabel(d)), sortValue: (d) => AT.invStatus(d) },
    ];
    const cnCols = [
      { key: 'id', label: 'Number', render: (d) => html`<span class="ref nowrap">${d.id}</span>` },
      { key: 'merchant', label: 'Customer', render: (d) => h(AT.MerchantRef, { id: d.merchantId, name: d.merchant }) },
      { key: 'issued', label: 'Issued', render: (d) => html`<span class="nowrap">${fmt.dateMed(d.issued)}</span>` },
      { key: 'appliesTo', label: 'Applies to', render: (d) => html`<span class="small">${d.invoiceId || d.appliesTo}</span>`, sortValue: (d) => d.invoiceId || d.appliesTo },
      { key: 'reason', label: 'Reason', render: (d) => html`<span class="small" style="display:block;min-width:180px">${d.reason}</span>` },
      { key: 'by', label: 'Issued by', render: (d) => html`<span class="small nowrap">${d.by}</span>` },
      { key: 'amount', label: 'Amount', num: true, render: (d) => html`<b class=${d.status === 'Voided' ? 'muted' : ''} style=${d.status === 'Voided' ? 'text-decoration:line-through' : ''}>−${money(d.amount)}</b>` },
      { key: 'status', label: 'Status', render: (d) => h(EM.Pill, { tone: AT.INV_TONE[d.status] }, d.status) },
    ];
    const billed = s.merchants.filter((m) => m.plan !== 'Starter').map((m) => {
      const mine = inv.filter((d) => d.merchantId === m.id);
      const lastPay = mine.flatMap((d) => d.payments || []).sort((a, b) => b.date.localeCompare(a.date))[0];
      return { id: m.id, name: m.name, terms: m.terms, status: m.status, limit: m.creditLimit, used: m.creditUsed, outstanding: sum(mine.filter((d) => AT.invBalance(d) > 0)), overdue: sum(mine.filter((d) => AT.invStatus(d) === 'Overdue')), unbilled: m.gmvMTD, lastPay: lastPay ? lastPay.date : null, lastAmt: lastPay ? lastPay.amount : 0 };
    });
    const stCols = [
      { key: 'name', label: 'Merchant', render: (r) => html`<div class="col"><${AT.MerchantRef} id=${r.id} name=${r.name} /><span class="tiny muted">${r.terms} · ${r.status}</span></div>` },
      { key: 'used', label: 'Credit used', render: (r) => html`<div class="col gap-4" style="min-width:150px"><span class="small tnum">${money(r.used, { dp: 0 })} of ${money(r.limit, { dp: 0 })}</span>${h(EM.Progress, { value: r.used, max: r.limit, thin: true, tone: r.used / r.limit > 0.9 ? 'danger' : r.used / r.limit > 0.7 ? 'warn' : 'ok', label: 'Credit used' })}</div>`, sortValue: (r) => r.used / r.limit },
      { key: 'outstanding', label: 'Outstanding', num: true, render: (r) => money(r.outstanding) },
      { key: 'overdue', label: 'Overdue', num: true, render: (r) => html`<span class=${r.overdue > 0 ? 't-danger strong' : 'muted'}>${money(r.overdue)}</span>` },
      { key: 'unbilled', label: 'Unbilled (Nov to date)', num: true, render: (r) => money(r.unbilled) },
      { key: 'lastPay', label: 'Last payment', render: (r) => (r.lastPay ? html`<div class="col"><span class="small">${fmt.dateMed(r.lastPay)}</span><span class="tiny muted">${money(r.lastAmt)}</span></div>` : html`<span class="muted">—</span>`) },
    ];

    return html`<${AD.Shell} active="invoices">
      <${EM.PageHeader} eyebrow=${h(EM.Crumbs, { items: [['Finance', '/finance'], ['Invoices', null]] })} title="Invoices and credit notes" sub="October statements issued Sun, 1 Nov 2026 · GST applies to platform fees only (agent model, to confirm)"
        actions=${html`<button type="button" class="btn btn-secondary" onClick=${exportCsv}>${EM.icon('download', 18)}Export CSV</button>
          <button type="button" class="btn btn-dark" disabled=${!overdue.length} onClick=${() => remindOverdue()}>${EM.icon('bell-ring', 18)}Remind overdue (${overdue.length})</button>`} />

      <section aria-label="Receivables" class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))">
        <${EM.Kpi} label="Outstanding" value=${money(sum(open), { dp: 0 })} sub=${fmt.plural(open.length, 'invoice') + ' · ' + new Set(open.map((d) => d.merchantId)).size + ' merchants'} />
        <${EM.Kpi} label="Overdue" value=${money(sum(overdue), { dp: 0 })} badge=${overdue.length ? h(EM.Pill, { tone: 'danger' }, fmt.plural(overdue.length, 'invoice')) : null} sub=${overdue.length ? 'Oldest ' + oldest + ' days past due' : 'Nothing overdue'} />
        <${EM.Kpi} label="Due in 7 days" value=${money(sum(week), { dp: 0 })} sub=${fmt.plural(week.length, 'invoice') + ' by ' + fmt.dayShort(EM.addDays(TODAY, 7))} />
        <${EM.Kpi} label="Collected this month" value=${money(EM.sum(pays, (p) => p.amount), { dp: 0 })} sub=${fmt.plural(pays.length, 'payment') + ' since Sun 1 Nov'} />
      </section>

      <${EM.Tabs} value=${tab} onChange=${setTab} tabs=${[{ id: 'inv', label: 'Invoices', count: inv.length, icon: 'file-text' }, { id: 'cn', label: 'Credit notes', count: cns.length, icon: 'file-minus' }, { id: 'statements', label: 'Statements', icon: 'library' }]} />

      ${tab === 'inv' ? html`<${EM.DataTable} key=${'inv-' + (query.q || '')} initialQuery=${query.q && !qDoc ? query.q : ''} title="Invoices" sub="Latest first · select an invoice to preview it, take a payment or send a reminder" rows=${inv} columns=${invCols} pageSize=${12}
          selectable=${true} onRowClick=${(d) => openDoc(d.id)} rowClass=${(d) => (AT.invStatus(d) === 'Overdue' ? 'sel' : '')}
          search=${{ placeholder: 'Search invoice number or merchant', keys: ['id', 'merchant', 'merchantId'] }}
          filters=${[
            { key: 'status', label: 'Status', options: ['Unpaid', 'Overdue', 'Partially paid', 'Paid'], match: (d, v) => AT.invStatus(d) === v },
            { key: 'terms', label: 'Terms', options: ['Net 15', 'Net 30', 'Net 45'] },
            { key: 'period', label: 'Period', all: 'All periods', options: [{ value: '2026-10', label: 'October 2026' }, { value: '2026-09', label: 'September 2026' }, { value: '2026-08', label: 'August 2026' }] },
          ]}
          bulkActions=${[{ label: 'Send reminders', icon: 'mail', onClick: (rows, clear) => { const l = rows.filter((d) => AT.invBalance(d) > 0); if (!l.length) return EM.toast('Those invoices are already paid', { tone: 'info' }); remindOverdue(l); clear(); } },
            { label: 'Download PDFs', icon: 'download', onClick: (rows, clear) => { AT.fakeDownload(rows.length === 1 ? rows[0].id + '.pdf' : 'invoices-' + rows.length + '.zip', fmt.plural(rows.length, 'PDF')); clear(); } }]} />`
      : tab === 'cn' ? html`<${EM.DataTable} title="Credit notes" sub="Issued against an invoice or the next monthly statement" rows=${cns} columns=${cnCols} pageSize=${12} onRowClick=${(d) => openDoc(d.id)}
          search=${{ placeholder: 'Search credit note, merchant or reason', keys: ['id', 'merchant', 'reason', 'invoiceId'] }}
          filters=${[{ key: 'status', label: 'Status', options: ['Issued', 'Applied', 'Voided'] }]} />`
      : html`<${EM.DataTable} title="Statements" sub="Business accounts on credit terms · credit used includes unbilled November deliveries" rows=${billed} columns=${stCols} pageSize=${12}
          onRowClick=${(r) => EM.go('/merchants/' + r.id)} initialSort=${{ key: 'outstanding', dir: 'desc' }}
          search=${{ placeholder: 'Search merchant', keys: ['name', 'id'] }} filters=${[{ key: 'terms', label: 'Terms', options: ['Net 15', 'Net 30', 'Net 45'] }]} />`}
    </${AD.Shell}>`;
  }

  EM.screen('/finance/invoices', Invoices, { code: 'F04', title: 'Invoices', flow: 'finance' });
})();
