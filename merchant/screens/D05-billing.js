/* D05 · Billing — business credit, unbilled month, latest invoice (PayNow QR / bank transfer / GIRO, mark paid,
   PDF), refund status, spend by department, payment methods, invoices, billing email.
   Also /app/billing/invoices and /app/billing/payment-methods (hidden from the guide). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const fmt = EM.fmt;
  const MX = window.MX;
  const MA = window.MA;

  const pdf = (id) => EM.toast('Downloading ' + id + '.pdf', { tone: 'info', sub: 'Itemised by department and order' });
  const BANK = { bank: 'DBS Bank Ltd', name: 'EasyMove Pte Ltd', acct: '072-123456-7', swift: 'DBSSSGSG', uen: '202418765K' };

  function markPaid(id, method) {
    EM.set((s) => {
      const inv = s.invoices.find((x) => x.id === id);
      if (!inv || inv.status === 'Paid') return;
      inv.status = 'Paid'; inv.paidOn = EM.TODAY; inv.method = method;
      s.credit.unpaidInvoice = EM.round2(EM.sum(s.invoices.filter((x) => x.status !== 'Paid'), (x) => x.amount));
      s.notifications.unshift({ id: EM.uid('N-'), unread: true, icon: 'circle-check', title: 'Payment received · ' + id, body: fmt.money(inv.amount) + ' by ' + method, time: EM.nowHM(), date: EM.TODAY, href: '/app/billing' });
    });
  }

  function Copyable({ label, value }) {
    return html`<div class="row between gap-8" style="min-height:40px;border-bottom:1px solid var(--line-soft)">
      <span class="col" style="min-width:0"><span class="tiny muted">${label}</span><span class="small strong ellipsis">${value}</span></span>
      <button type="button" class="btn btn-ghost btn-xs" onClick=${() => MA.copy(value, label)} aria-label=${'Copy ' + label}>${EM.icon('copy', 14)}Copy</button></div>`;
  }

  function PayBody({ id, close, init }) {
    const s = EM.useStore();
    const inv = s.invoices.find((x) => x.id === id);
    const only = init === 'giro';
    const [tab, setTab] = useState(init || 'paynow');
    const [phase, setPhase] = useState('pay');
    const confirm = (method) => {
      setPhase('checking');
      setTimeout(() => { markPaid(id, method); setPhase('done'); }, 1600);
    };
    if (!only && (phase === 'done' || inv.status === 'Paid')) {
      return html`<div class="modal-bd col gap-12" style="align-items:center;text-align:center;padding-top:12px">
          <span class="ma-check">${EM.icon('check', 28, { stroke: 2.6 })}</span>
          <b class="title">Payment received</b>
          <span class="small muted">${inv.id} · ${fmt.money(inv.amount)} · paid ${fmt.date(inv.paidOn || EM.TODAY)}${inv.method ? ' by ' + inv.method : ''}</span>
          <span class="small">Your available credit is now <b>${fmt.money(MX.creditAvailable())}</b>.</span>
        </div>
        <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => { pdf('Receipt-' + inv.id); }}>${EM.icon('download', 18)}Download receipt</button><button type="button" class="btn btn-primary" onClick=${() => close()}>Done</button></div>`;
    }
    return html`<div class="modal-bd col gap-14" style="gap:14px">
        ${!only && h(EM.Tabs, { kind: 'seg', block: true, value: tab, onChange: setTab, tabs: [{ id: 'paynow', label: 'PayNow' }, { id: 'bank', label: 'Bank transfer' }, { id: 'giro', label: 'GIRO' }] })}
        ${tab === 'paynow' && html`<div class="col gap-12" style="align-items:center">
          <div class="ma-qr">${h(MA.QR, { value: inv.id + inv.amount, size: 200 })}</div>
          <span class="small muted center-t">Scan with your banking app. The amount and reference fill in automatically.</span>
          <div class="w-full col">${h(Copyable, { label: 'Pay to UEN', value: BANK.uen + ' · ' + BANK.name })}${h(Copyable, { label: 'Amount', value: fmt.money(inv.amount) })}${h(Copyable, { label: 'Reference', value: inv.id })}</div>
        </div>`}
        ${tab === 'bank' && html`<div class="col">
          ${h(Copyable, { label: 'Bank', value: BANK.bank })}${h(Copyable, { label: 'Account name', value: BANK.name })}${h(Copyable, { label: 'Account number', value: BANK.acct })}${h(Copyable, { label: 'SWIFT', value: BANK.swift })}${h(Copyable, { label: 'Reference', value: inv.id })}
          <span class="tiny muted mt-8">Bank transfers can take up to 1 business day to show here. Please quote the invoice number.</span>
        </div>`}
        ${tab === 'giro' && html`<div class="col gap-12">
          ${s.acct.giro ? h(EM.Note, { tone: 'ok', title: 'GIRO is active · DBS •• 4410' }, 'We debit each invoice on its due date. ' + inv.id + ' will be debited on ' + fmt.date(inv.due) + '.')
          : h(EM.Note, { tone: 'info', title: 'Pay every invoice automatically' }, 'Set up GIRO once and we debit each monthly invoice on its due date. Approval by your bank takes about 3 weeks; this demo approves it right away.')}
          ${s.acct.giro ? html`<button type="button" class="btn btn-secondary" onClick=${async () => { if (await EM.confirm({ title: 'Stop GIRO?', message: 'You will need to pay invoices by PayNow or bank transfer.', confirmLabel: 'Stop GIRO', danger: true })) { EM.set((st) => { st.acct.giro = false; }); EM.toast('GIRO stopped', { tone: 'info' }); } }}>Stop GIRO</button>`
          : html`<button type="button" class="btn btn-dark" onClick=${() => { EM.set((st) => { st.acct.giro = true; }); EM.toast('GIRO set up', { sub: 'DBS •• 4410 · invoices debited on the due date' }); }}>${EM.icon('landmark', 18)}Set up GIRO with DBS •• 4410</button>`}
        </div>`}
        ${phase === 'checking' && html`<div class="note neutral">${EM.icon('loader-circle', 18, { class: 'spin' })}<span>Checking with your bank…</span></div>`}
      </div>
      ${tab !== 'giro' && html`<div class="modal-ft">
        <button type="button" class="btn btn-secondary" onClick=${() => close()}>Later</button>
        <button type="button" class="btn btn-primary" disabled=${phase === 'checking'} onClick=${() => confirm(tab === 'paynow' ? 'PayNow' : 'bank transfer')}>${tab === 'paynow' ? 'I\'ve paid' : 'I\'ve made the transfer'}</button>
      </div>`}`;
  }
  const pay = (id, init) => EM.sheet({ title: init === 'giro' ? 'GIRO' : 'Pay ' + id, sub: init === 'giro' ? 'Automatic payment for monthly invoices' : 'Due ' + fmt.date(EM.state().invoices.find((x) => x.id === id).due), render: (close) => h(PayBody, { id, close, init }) });

  function InvoiceBody({ id, close }) {
    const s = EM.useStore();
    const inv = s.invoices.find((x) => x.id === id);
    const fares = EM.round2(inv.amount - inv.fees - inv.gst);
    const unpaid = inv.status !== 'Paid';
    return html`<div class="modal-bd col gap-14" style="gap:14px">
        <div class="row between gap-8"><span class="price-lg">${fmt.money(inv.amount)}</span>${h(EM.Status, { s: inv.status })}</div>
        <dl class="ma-kv">
          <dt>Period</dt><dd>${inv.period}</dd>
          <dt>Issued</dt><dd>${fmt.date(inv.issued)}</dd>
          <dt>Due</dt><dd>${fmt.date(inv.due)} · ${s.company.terms}</dd>
          <dt>Deliveries</dt><dd>${fmt.num(inv.deliveries)}</dd>
          <dt>Billed to</dt><dd>${s.company.name} · UEN ${s.company.uen}</dd>
          ${inv.paidOn ? html`<dt>Paid</dt><dd>${fmt.date(inv.paidOn)}${inv.method ? ' · ' + inv.method : ''}</dd>` : null}
        </dl>
        ${h(EM.Summary, { rows: [['Delivery fares (' + fmt.num(inv.deliveries) + ')', fmt.money(fares)], ['Platform fees', fmt.money(inv.fees)], ['GST 9% on platform fees', fmt.money(inv.gst)]], total: ['Total', fmt.money(inv.amount)], note: 'GST reg. no. M90-0098765-X · EasyMove Pte Ltd' })}
      </div>
      <div class="modal-ft">
        <button type="button" class="btn btn-secondary" onClick=${() => pdf(inv.id)}>${EM.icon('download', 18)}Download PDF</button>
        ${unpaid ? html`<button type="button" class="btn btn-primary" onClick=${() => { close(); pay(inv.id); }}>${EM.icon('qr-code', 18)}Pay now</button>` : html`<button type="button" class="btn btn-primary" onClick=${() => close()}>Done</button>`}
      </div>`;
  }
  const openInvoice = (id) => EM.sheet({ title: id, sub: EM.state().invoices.find((x) => x.id === id).month + ' statement', render: (close) => h(InvoiceBody, { id, close }) });

  function EmailForm({ close }) {
    const s = EM.useStore();
    const [v, setV] = useState(s.company.billingEmail);
    const [cc, setCc] = useState(s.company.billingCc || 'priya.nair@kopilane.sg');
    const err = !MA.validEmail(v) ? 'Enter a valid email, like finance@kopilane.sg' : null;
    const errCc = cc.trim() && !MA.validEmail(cc) ? 'Enter a valid email or leave it empty' : null;
    return html`<div class="modal-bd col gap-12">
        ${h(EM.Field, { label: 'Send invoices to', required: true, error: v ? err : null }, html`<input class="input lg" type="email" value=${v} onInput=${(e) => setV(e.target.value)} />`)}
        ${h(EM.Field, { label: 'Copy to', optional: true, error: errCc, hint: 'Gets a copy of every invoice and statement' }, html`<input class="input lg" type="email" value=${cc} onInput=${(e) => setCc(e.target.value)} />`)}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!!err || !!errCc} onClick=${() => { EM.set((st) => { st.company.billingEmail = v.trim(); st.company.billingCc = cc.trim(); }); close(); EM.toast('Billing email saved', { sub: v.trim() }); }}>Save</button></div>`;
  }

  function LimitForm({ close }) {
    const [amt, setAmt] = useState('30000');
    const [why, setWhy] = useState('');
    return html`<div class="modal-bd col gap-12">
        <span class="small muted">Current limit S$20,000.00 on Net 30 terms. Our credit team replies within 2 business days.</span>
        ${h(EM.Field, { label: 'New limit', required: true }, html`<select class="select lg" value=${amt} onChange=${(e) => setAmt(e.target.value)}>${['25000', '30000', '40000', '50000'].map((x) => html`<option value=${x}>${fmt.money(Number(x))}</option>`)}</select>`)}
        ${h(EM.Field, { label: 'Why do you need more?', required: true, error: why && why.trim().length < 8 ? 'A short sentence helps us decide faster' : null }, html`<textarea class="textarea" placeholder="For example: two new outlets open in December" value=${why} onInput=${(e) => setWhy(e.target.value)}></textarea>`)}
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${why.trim().length < 8} onClick=${() => { EM.set((st) => { st.acct.limitRequest = { amount: Number(amt), date: EM.TODAY }; }); close(); EM.toast('Request sent', { sub: 'New limit ' + fmt.money(Number(amt)) + ' · reply within 2 business days' }); }}>Send request</button></div>`;
  }

  function Billing() {
    const s = EM.useStore();
    const limit = s.credit.limit;
    const used = MX.creditUsed();
    const avail = MX.creditAvailable();
    const unbilled = MX.monthSpend();
    const inv = s.invoices.find((x) => x.status !== 'Paid') || s.invoices[0];
    const unpaid = inv.status !== 'Paid';
    const refund = (s.refunds || [])[0];
    const pm = s.payments.find((p) => p.default) || s.payments[0];

    const header = html`<header class="scr-top ma-bighd nb"><div class="row between" style="height:44px"><h1 class="ma-h1">Billing</h1>
      <button type="button" class="icon-btn round" style="background:var(--paper-alt);width:44px;height:44px" aria-label="Billing help" onClick=${() => EM.sheet({ title: 'How billing works', body: html`<div class="col gap-10 small"><p>Deliveries booked on business credit are added to one monthly statement, grouped by department.</p><p>The statement is issued on the 1st and due 30 days later (Net 30). Pay by PayNow, bank transfer or GIRO.</p><p>Refunds and approved claims appear as credit notes on the next statement.</p></div>` })}>${EM.icon('circle-help', 22)}</button></div></header>`;

    return html`<${EM.Screen} header=${header} tab="billing">
      <div class="col gap-16">
        <section class="ma-card col gap-12" aria-label="Business credit">
          <h2 class="small strong" style="margin:0;color:var(--ink-soft)">Business credit · ${s.credit.terms}</h2>
          <div class="row-b gap-8 wrap"><span class="sora" style="font-size:30px;line-height:36px;font-weight:700">${fmt.money(avail)}</span><span class="small muted">available</span></div>
          ${h(EM.Progress, { value: used, max: limit, tone: used / limit > 0.9 ? 'danger' : undefined, label: 'Credit used' })}
          <div class="col gap-6">
            <div class="row between small"><span class="muted">Limit</span><b>${fmt.money(limit)}</b></div>
            <div class="row between small"><span class="muted">Used</span><b>${fmt.money(used)}</b></div>
          </div>
          ${s.acct.limitRequest ? html`<span class="tiny row gap-6" style="color:var(--info)">${EM.icon('clock', 14)}Limit increase to ${fmt.money(s.acct.limitRequest.amount)} requested · reply within 2 business days</span>`
          : html`<button type="button" class="btn btn-link btn-sm" style="align-self:flex-start;padding:0" onClick=${() => EM.sheet({ title: 'Request a higher limit', render: (close) => h(LimitForm, { close }) })}>Request a higher limit</button>`}
        </section>

        <a class="ma-card col gap-6" style="color:inherit" href="#/app/orders?tab=completed" aria-label="Unbilled for November, view orders">
          <div class="row between"><h2 class="small strong" style="margin:0;color:var(--ink-soft)">Unbilled for November</h2>${EM.icon('chevron-right', 18, { color: '#616161' })}</div>
          <span class="price" style="font-size:24px;line-height:30px">${fmt.money(unbilled)}</span>
          <span class="tiny muted">On business credit, 1–10 Nov · ${fmt.plural(MX.monthOrders().length, 'delivery', 'deliveries')}. Billed on your 1 Dec statement.</span>
        </a>

        <section class="ma-card col gap-12" aria-label="Spend by department">
          <div class="row between"><h2 class="small strong" style="margin:0;color:var(--ink-soft)">Spend by department · November</h2><span class="tiny muted">Monthly budget</span></div>
          ${s.departments.map((d) => { const sp = MX.deptSpend(d.id); const pc = sp / d.budget; return html`<a key=${d.id} class="col gap-6" style="color:inherit" href=${'#/app/orders?tab=completed&dept=' + d.id}>
            <div class="row between small"><span class="strong">${d.name}</span><span><b>${fmt.money(sp)}</b><span class="muted"> of ${fmt.money(d.budget, { dp: 0 })}</span></span></div>
            ${h(EM.Progress, { value: sp, max: d.budget, thin: true, tone: pc > 0.9 ? 'danger' : pc > 0.75 ? 'warn' : undefined, label: d.name + ' budget used' })}
            <span class="tiny muted">${Math.round(pc * 100)}% used · ${d.owner} manages this budget</span></a>`; })}
        </section>

        <section class="ma-card col gap-10" aria-label=${'Invoice ' + inv.id}>
          <div class="row between gap-8"><button type="button" class="link-btn" style="color:var(--ink)" onClick=${() => openInvoice(inv.id)}><h2 class="ref" style="margin:0;font-size:15px">${inv.id}</h2></button>${h(EM.Status, { s: inv.status })}</div>
          <span class="price" style="font-size:24px;line-height:30px">${fmt.money(inv.amount)}</span>
          <span class="small muted">Issued ${fmt.dateMed(inv.issued)} · ${unpaid ? 'Due ' + fmt.dateMed(inv.due) : 'Paid ' + fmt.dateMed(inv.paidOn) + (inv.method ? ' by ' + inv.method : '')}</span>
          ${unpaid ? html`<button type="button" class="btn btn-primary btn-block mt-4" onClick=${() => pay(inv.id)}>${EM.icon('qr-code', 18)}Pay via PayNow</button>` : html`<button type="button" class="btn btn-secondary btn-block mt-4" onClick=${() => openInvoice(inv.id)}>${EM.icon('file-text', 18)}View invoice</button>`}
          <button type="button" class="btn btn-secondary btn-block" onClick=${() => pdf(inv.id)}>${EM.icon('download', 18)}Download PDF</button>
          <span class="tiny muted center-t">${unpaid ? (s.acct.giro ? 'GIRO active: we debit DBS •• 4410 on ' + fmt.dateMed(inv.due) + '.' : 'Opens a PayNow QR. Bank transfer also accepted.') : 'Next statement issued on 1 Dec 2026.'}</span>
        </section>

        ${refund && html`<section class="ma-card col gap-12" aria-label="Refund status">
          <h2 class="small strong" style="margin:0;color:var(--ink-soft)">Refund status</h2>
          <div class="col gap-2"><div class="row between">${s.orders.some((x) => x.id === refund.order) ? html`<a class="ref" style="font-size:16px;color:var(--ink)" href=${'#/app/orders/' + refund.order}>${refund.order}</a>` : html`<span class="ref" style="font-size:16px">${refund.order}</span>`}<span class="price" style="font-size:16px">${fmt.money(refund.amount)}</span></div>
            <span class="small muted">${refund.reason}${refund.detail ? ' · ' + refund.detail : ''}</span></div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1.5fr">
            ${[['Requested', fmt.dateShort(refund.requested), 'done'], ['Approved', fmt.dateShort(refund.approved), 'done'], ['Credit note on November statement', 'In progress', 'cur']].map((x, i) => html`<div key=${i} class="col gap-6" style="min-width:0">
              <div class="ma-dots"><span class=${'c ' + x[2]}>${x[2] === 'done' ? EM.icon('check', 15, { stroke: 3 }) : null}</span>${i < 2 ? html`<span class="l done"></span>` : null}</div>
              <span class="small strong" style="padding-right:8px">${x[0]}</span><span class="tiny muted">${x[1]}</span></div>`)}
          </div>
          ${s.refunds.length > 1 && html`<span class="tiny muted">${fmt.plural(s.refunds.length - 1, 'more refund')} on this statement · ${s.refunds.slice(1).map((r) => r.order + ' ' + fmt.money(r.amount)).join(', ')}</span>`}
        </section>`}

        <section class="ma-group" aria-label="More billing">
          ${h(MA.Row, { icon: 'credit-card', title: 'Payment methods', sub: pm.label + (pm.default ? ', default' : ''), href: '/app/billing/payment-methods' })}
          ${h(MA.Row, { icon: 'file-text', title: 'Invoices and statements', sub: 'Monthly invoice, grouped by department', href: '/app/billing/invoices' })}
          ${h(MA.Row, { icon: 'mail', title: 'Billing email', sub: s.company.billingEmail, onClick: () => EM.sheet({ title: 'Billing email', render: (close) => h(EmailForm, { close }) }) })}
        </section>
      </div>
    </${EM.Screen}>`;
  }

  function Invoices() {
    const s = EM.useStore();
    const paidYtd = EM.sum(s.invoices.filter((i) => i.status === 'Paid'), (i) => i.amount);
    return html`<${EM.Screen} title="Invoices and statements" back="/app/billing">
      <div class="col gap-12">
        <div class="ma-card row gap-12">
          <div class="col grow gap-2"><span class="tiny muted">Paid in the last 6 months</span><b class="sora" style="font-size:20px">${fmt.money(paidYtd)}</b></div>
          <button type="button" class="btn btn-secondary btn-sm" onClick=${() => EM.toast('Downloading Kopi-Lane-statements-2026.csv', { tone: 'info' })}>${EM.icon('download', 16)}CSV</button>
        </div>
        <a class="ma-card row gap-12" style="color:inherit" href="#/app/orders?tab=completed">
          <span class="pill nodot info" style="width:40px;height:40px;padding:0;justify-content:center;border-radius:10px">${EM.icon('calendar-range', 20)}</span>
          <span class="col grow gap-2" style="min-width:0"><span class="strong">November 2026</span><span class="tiny muted">In progress · ${fmt.plural(MX.monthOrders().length, 'delivery', 'deliveries')} · issued 1 Dec</span></span>
          <span class="strong">${fmt.money(MX.monthSpend())}</span>
        </a>
        <div class="ma-group">
          ${s.invoices.map((inv) => html`<button type="button" key=${inv.id} class="ma-row" onClick=${() => openInvoice(inv.id)}>
            <span class="col grow" style="min-width:0"><span style="font-weight:600">${inv.month}</span><span class="tiny muted">${inv.id} · ${fmt.num(inv.deliveries)} deliveries</span></span>
            <span class="col" style="align-items:flex-end;gap:4px"><span class="small strong">${fmt.money(inv.amount)}</span>${h(EM.Status, { s: inv.status })}</span>
          </button>`)}
        </div>
        <span class="tiny muted center-t">Invoices from before May 2026 are on the web panel.</span>
      </div>
    </${EM.Screen}>`;
  }

  const luhn = (num) => { let sum = 0; let alt = false; for (let i = num.length - 1; i >= 0; i--) { let n = Number(num[i]); if (alt) { n *= 2; if (n > 9) n -= 9; } sum += n; alt = !alt; } return sum % 10 === 0; };
  function CardForm({ close }) {
    const [name, setName] = useState('');
    const [num, setNum] = useState('');
    const [exp, setExp] = useState('');
    const [cvc, setCvc] = useState('');
    const [def, setDef] = useState(false);
    const [t, setT] = useState({});
    const digits = num.replace(/\D/g, '');
    const brand = /^4/.test(digits) ? 'Visa' : /^(5[1-5]|2[2-7])/.test(digits) ? 'Mastercard' : /^3[47]/.test(digits) ? 'Amex' : null;
    const len = brand === 'Amex' ? 15 : 16;
    const [mm, yy] = exp.split('/');
    const e = {};
    if (!name.trim()) e.name = 'Enter the name on the card';
    if (!brand) e.num = 'We accept Visa, Mastercard and Amex';
    else if (digits.length !== len || !luhn(digits)) e.num = 'Check the card number';
    if (!/^\d{2}\/\d{2}$/.test(exp) || Number(mm) < 1 || Number(mm) > 12) e.exp = 'Use MM/YY';
    else if (Number(yy) < 26 || (Number(yy) === 26 && Number(mm) < 11)) e.exp = 'This card has expired';
    if (!new RegExp('^\\d{' + (brand === 'Amex' ? 4 : 3) + '}$').test(cvc)) e.cvc = brand === 'Amex' ? '4 digits' : '3 digits';
    const ok = !Object.keys(e).length;
    const fmtNum = (v) => v.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');
    const save = () => {
      const last4 = digits.slice(-4);
      EM.set((s) => {
        if (def) s.payments.forEach((p) => { p.default = false; });
        s.payments.push({ id: 'card-' + last4 + EM.uid(''), label: brand + ' •• ' + last4, sub: 'Expires ' + exp + ' · charged only when a rider accepts', icon: 'credit-card', default: def });
      });
      close(); EM.toast(brand + ' •• ' + last4 + ' added', { sub: def ? 'Set as your default' : 'Choose it when you book' });
    };
    return html`<div class="modal-bd col gap-12">
        ${h(EM.Field, { label: 'Name on card', required: true, error: t.name && e.name }, html`<input class="input lg" autocomplete="cc-name" value=${name} onInput=${(ev) => setName(ev.target.value)} onBlur=${() => setT(Object.assign({}, t, { name: 1 }))} />`)}
        ${h(EM.Field, { label: 'Card number', required: true, error: t.num && e.num, hint: 'Try 4242 4242 4242 4242' }, html`<div class="input-wrap"><input class="input lg" inputmode="numeric" autocomplete="cc-number" placeholder="1234 5678 9012 3456" value=${num} onInput=${(ev) => setNum(fmtNum(ev.target.value))} onBlur=${() => setT(Object.assign({}, t, { num: 1 }))} />${brand && html`<span class="trail tag outline">${brand}</span>`}</div>`)}
        <div class="row-t gap-12">
          ${h(EM.Field, { label: 'Expiry', required: true, error: t.exp && e.exp, class: 'grow' }, html`<input class="input lg" inputmode="numeric" placeholder="MM/YY" value=${exp} onInput=${(ev) => { const d = ev.target.value.replace(/\D/g, '').slice(0, 4); setExp(d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d); }} onBlur=${() => setT(Object.assign({}, t, { exp: 1 }))} />`)}
          ${h(EM.Field, { label: 'CVC', required: true, error: t.cvc && e.cvc, class: 'grow' }, html`<input class="input lg" inputmode="numeric" placeholder="123" value=${cvc} onInput=${(ev) => setCvc(ev.target.value.replace(/\D/g, '').slice(0, 4))} onBlur=${() => setT(Object.assign({}, t, { cvc: 1 }))} />`)}
        </div>
        <label class="check-row"><input type="checkbox" checked=${def} onChange=${(ev) => setDef(ev.target.checked)} /><span class="small">Make this my default payment method</span></label>
        <span class="tiny muted row gap-6">${EM.icon('lock', 14)}Card details are encrypted. We only charge when a rider accepts.</span>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!ok} onClick=${save}>Add card</button></div>`;
  }

  function Methods() {
    const s = EM.useStore();
    const setDefault = (id) => { EM.set((st) => { st.payments.forEach((p) => { p.default = p.id === id; }); }); EM.toast('Default payment method updated', { sub: s.payments.find((p) => p.id === id).label }); };
    const remove = async (p) => {
      if (!(await EM.confirm({ title: 'Remove ' + p.label + '?', message: 'You can add it again any time.', confirmLabel: 'Remove', danger: true }))) return;
      EM.set((st) => { st.payments = st.payments.filter((x) => x.id !== p.id); if (!st.payments.some((x) => x.default)) st.payments[0].default = true; });
      EM.toast(p.label + ' removed', { tone: 'info' });
    };
    return html`<${EM.Screen} title="Payment methods" back="/app/billing" footer=${html`<button type="button" class="btn btn-primary btn-block" onClick=${() => EM.sheet({ title: 'Add a card', render: (close) => h(CardForm, { close }) })}>${EM.icon('plus', 18)}Add a card</button>`}>
      <div class="col gap-12">
        <div class="ma-group">
          ${s.payments.map((p) => html`<div key=${p.id} class="ma-row" style="cursor:default">
            <span class="ri">${EM.icon(p.icon || 'credit-card', 22)}</span>
            <span class="col grow" style="min-width:0"><span class="row gap-8"><span style="font-weight:600">${p.label}</span>${p.default && html`<span class="tag ok">Default</span>`}</span><span class="tiny muted">${p.sub}</span></span>
            ${h(EM.Menu, { align: 'right', width: 200, ariaLabel: 'Options for ' + p.label, trigger: (toggle, open) => html`<button type="button" class="icon-btn round" aria-label=${'Options for ' + p.label} aria-expanded=${open} onClick=${toggle}>${EM.icon('ellipsis-vertical', 20)}</button>`,
              items: [{ label: 'Set as default', icon: 'circle-check', disabled: p.default, onClick: () => setDefault(p.id) }, p.id === 'credit' ? { label: 'Credit terms: Net 30', icon: 'info', onClick: () => EM.go('/app/billing') } : { label: 'Remove', icon: 'trash-2', danger: true, onClick: () => remove(p) }] })}
          </div>`)}
        </div>
        <div class="ma-group">
          ${h(MA.Row, { icon: 'landmark', title: 'GIRO for monthly invoices', sub: s.acct.giro ? 'Active · DBS •• 4410' : 'Not set up · pay invoices automatically', right: s.acct.giro ? 'On' : 'Off', onClick: () => pay((s.invoices.find((i) => i.status !== 'Paid') || s.invoices[0]).id, 'giro') })}
        </div>
        <span class="tiny muted">Bookings on business credit are billed on one monthly statement. Cards and PayNow are charged per order when a rider accepts.</span>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/billing', Billing, { code: 'D05', title: 'Billing', flow: 'account', surface: 'app' });
  EM.screen('/app/billing/invoices', Invoices, { title: 'Invoices and statements', flow: 'account', surface: 'app', hidden: true });
  EM.screen('/app/billing/payment-methods', Methods, { title: 'Payment methods', flow: 'account', surface: 'app', hidden: true });
})();
