/* W06 · Billing — business credit, unbilled November, ageing, invoices + credit notes (detail drawer), tax invoice preview,
   pay by PayNow QR / bank transfer / GIRO (marks paid and frees credit), statements, payment methods, billing contacts, credit increase request. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const fmt = EM.fmt;

  const FIXED = { 'INV-2026-10-0042': [['Operations', 21, 1739.7], ['Outlets', 47, 3702.84], ['Catering', 30, 2418.6]] };
  const linesFor = (inv) => {
    if (FIXED[inv.id]) return FIXED[inv.id];
    const fares = EM.round2(inv.amount - inv.fees - inv.gst);
    const split = [['Operations', 0.22], ['Outlets', 0.47], ['Catering', 0.31]];
    let left = fares, nLeft = inv.deliveries;
    return split.map(([d, p], i) => { const last = i === split.length - 1; const amt = last ? EM.round2(left) : EM.round2(fares * p); const n = last ? nLeft : Math.round(inv.deliveries * p); left = EM.round2(left - amt); nLeft -= n; return [d, n, amt]; });
  };

  /* deterministic QR-like SVG (finder patterns + hashed modules) — illustrative only */
  function QR({ text, size = 168 }) {
    const N = 29; let hsh = 2166136261; for (let i = 0; i < text.length; i++) { hsh ^= text.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
    const r = EM.rng(hsh); const cells = [];
    const finder = (x, y) => (x >= 0 && x < 7 && y >= 0 && y < 7);
    const inF = (x, y) => finder(x, y) || finder(x - (N - 7), y) || finder(x, y - (N - 7));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (inF(x, y) || (x === 7 || y === 7 || x === N - 8 || y === N - 8) && (x < 8 || y < 8) && (x < 8 && y < 8 || x > N - 9 && y < 8 || x < 8 && y > N - 9)) continue;
      if ((x >= 12 && x <= 16 && y >= 12 && y <= 16)) continue;
      if (r.chance(0.48)) cells.push([x, y]);
    }
    const F = (x, y) => html`<g><rect x=${x} y=${y} width="7" height="7" fill="#212121"/><rect x=${x + 1} y=${y + 1} width="5" height="5" fill="#fff"/><rect x=${x + 2} y=${y + 2} width="3" height="3" fill="#212121"/></g>`;
    return html`<svg width=${size} height=${size} viewBox=${'-2 -2 ' + (N + 4) + ' ' + (N + 4)} role="img" aria-label="PayNow QR code" style="display:block;background:#fff;border-radius:8px">
      <rect x="-2" y="-2" width=${N + 4} height=${N + 4} fill="#fff"/>
      ${cells.map(([x, y], i) => html`<rect key=${i} x=${x} y=${y} width="1.02" height="1.02" fill="#212121"/>`)}
      ${F(0, 0)}${F(N - 7, 0)}${F(0, N - 7)}
      <rect x="11.5" y="11.5" width="6" height="6" rx="1.2" fill="#7B1FA2"/><text x="14.5" y="15.6" text-anchor="middle" font-size="2.6" font-weight="800" fill="#fff" font-family="Inter,sans-serif">Pay</text>
    </svg>`;
  }

  const freeCredit = (invId) => EM.set((st) => {
    const inv = st.invoices.find((x) => x.id === invId); if (!inv) return;
    inv.status = 'Paid'; inv.paidOn = EM.TODAY; inv.processing = false;
    st.credit.unpaidInvoice = EM.round2(Math.max(0, st.credit.unpaidInvoice - inv.amount));
    st.webBilling.payments = (st.webBilling.payments || []).concat([{ inv: inv.id, amount: inv.amount, on: EM.TODAY, at: EM.nowHM() }]);
    st.notifications.unshift({ id: EM.uid('N-'), unread: true, icon: 'receipt', title: inv.id + ' paid', body: fmt.money(inv.amount) + ' received · credit available again', time: EM.nowHM(), date: EM.TODAY, href: '/app/billing' });
  });

  function PayNowModal({ inv, close }) {
    const [stage, setStage] = useState('scan');
    const left = EM.useCountdown(600, { running: stage === 'scan' });
    const confirm = () => { setStage('checking'); setTimeout(() => { freeCredit(inv.id); setStage('done'); }, 1600); };
    return html`<div class="modal-bd col gap-16" style="align-items:center;text-align:center">
      ${stage === 'done' ? html`<span style="width:64px;height:64px;border-radius:99px;background:var(--ok-bg);color:var(--ok);display:flex;align-items:center;justify-content:center">${EM.icon('circle-check', 34)}</span>
        <div class="col gap-4"><b class="title">Payment received</b><span class="muted">${inv.id} · ${fmt.money(inv.amount)} · ${fmt.date(EM.TODAY)}, ${EM.nowHM()}</span></div>
        <${EM.Note} tone="ok">Your business credit is available again. A receipt was emailed to finance@kopilane.sg.</${EM.Note}>`
      : html`<div style="padding:12px;border:1px solid var(--line);border-radius:16px;position:relative">${h(QR, { text: inv.id + inv.amount, size: 188 })}
          ${stage === 'checking' && html`<div class="center col gap-8" style="position:absolute;inset:0;background:rgba(255,255,255,.88);border-radius:16px"><span class="spin" style="display:flex;color:var(--red)">${EM.icon('loader-circle', 28)}</span><span class="small strong">Confirming with your bank…</span></div>`}</div>
        <div class="col gap-2"><span class="price-lg">${fmt.money(inv.amount)}</span><span class="small muted">PayNow to UEN [TBC] · reference <b class="mono" style="color:var(--ink)">${inv.id}</b></span></div>
        <span class="tiny muted row gap-6">${EM.icon('timer', 14)}QR code valid for ${fmt.mmss(left)}</span>
        <span class="small muted">Open your bank's app, scan the code and approve. This page updates when the payment lands.</span>`}
    </div>
    <div class="modal-ft">${stage === 'done' ? html`<button type="button" class="btn btn-primary" onClick=${() => close()}>Done</button>`
      : html`<button type="button" class="btn btn-secondary" onClick=${() => close()}>Close</button><button type="button" class="btn btn-dark" disabled=${stage !== 'scan'} onClick=${confirm}>${EM.icon('smartphone', 16)}I have paid</button>`}</div>`;
  }
  const payNow = (inv) => EM.modal({ title: 'Pay ' + inv.id, sub: 'Scan with any Singapore banking app', size: 'sm', render: (close) => h(PayNowModal, { inv, close }) });

  function GiroForm({ close }) {
    const [f, setF] = useState({ bank: '', holder: 'Kopi Lane Pte Ltd', acct: '', ok: false });
    const [tried, setTried] = useState(false);
    const err = { bank: !f.bank ? 'Choose your bank' : null, holder: !f.holder.trim() ? 'Enter the account holder' : null, acct: !/^\d{9,12}$/.test(f.acct.replace(/[\s-]/g, '')) ? 'Account numbers have 9 to 12 digits' : null, ok: !f.ok ? 'Tick to authorise the deductions' : null };
    const valid = !Object.values(err).some(Boolean);
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
    const save = () => {
      setTried(true); if (!valid) return;
      const last4 = f.acct.replace(/\D/g, '').slice(-4);
      EM.set((st) => { st.webBilling.giro = { status: 'Pending bank approval', bank: f.bank, last4, since: EM.TODAY }; });
      close(); EM.toast('GIRO form sent to ' + f.bank, { sub: 'Banks approve in 2–3 weeks. Pay by PayNow until then.' });
      setTimeout(() => { EM.set((st) => { if (st.webBilling.giro.status === 'Pending bank approval') st.webBilling.giro.status = 'Active'; }); }, 6000);
    };
    return html`<div class="modal-bd col gap-14" style="gap:14px">
      <${EM.Field} label="Bank" required error=${tried && err.bank}><select class="select" value=${f.bank} onChange=${set('bank')}><option value="">Choose…</option>${['DBS Bank', 'OCBC Bank', 'UOB', 'Maybank', 'Standard Chartered', 'HSBC', 'Citibank'].map((b) => html`<option key=${b} value=${b}>${b}</option>`)}</select></${EM.Field}>
      <${EM.Field} label="Account holder" required error=${tried && err.holder}><input class="input" value=${f.holder} onInput=${set('holder')} /></${EM.Field}>
      <${EM.Field} label="Account number" required error=${(tried || f.acct.length > 8) && err.acct}><input class="input" inputmode="numeric" value=${f.acct} onInput=${set('acct')} placeholder="e.g. 072-123456-7" /></${EM.Field}>
      <label class="check-row small"><input type="checkbox" checked=${f.ok} onChange=${set('ok')} />I authorise EasyMove to deduct each monthly invoice on its due date.</label>
      ${tried && err.ok && html`<span class="err">${err.ok}</span>`}
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" onClick=${save}>Send GIRO form</button></div>`;
  }
  const setupGiro = () => EM.modal({ title: 'Set up GIRO', sub: 'Pay each invoice automatically on its due date', render: (close) => h(GiroForm, { close }) });

  function CardForm({ close }) {
    const [f, setF] = useState({ name: '', num: '', exp: '', cvc: '', def: false });
    const [tried, setTried] = useState(false);
    const digits = f.num.replace(/\D/g, '');
    const luhn = (n) => { let s = 0, alt = false; for (let i = n.length - 1; i >= 0; i--) { let d = Number(n[i]); if (alt) { d *= 2; if (d > 9) d -= 9; } s += d; alt = !alt; } return s % 10 === 0; };
    const brand = /^4/.test(digits) ? 'Visa' : /^5[1-5]|^2[2-7]/.test(digits) ? 'Mastercard' : /^3[47]/.test(digits) ? 'Amex' : 'Card';
    const em = f.exp.match(/^(\d{2})\s*\/\s*(\d{2})$/);
    const err = {
      name: !f.name.trim() ? 'Enter the name on the card' : null,
      num: digits.length < 15 || digits.length > 16 ? 'Card numbers have 15 or 16 digits' : !luhn(digits) ? 'This card number is not valid' : null,
      exp: !em ? 'Use MM/YY' : Number(em[1]) < 1 || Number(em[1]) > 12 ? 'Month must be 01–12' : (Number(em[2]) < 26 || (Number(em[2]) === 26 && Number(em[1]) < 11)) ? 'This card has expired' : null,
      cvc: !/^\d{3,4}$/.test(f.cvc) ? '3 or 4 digits' : null,
    };
    const valid = !Object.values(err).some(Boolean);
    const set = (k) => (e) => { let v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; if (k === 'num') v = v.replace(/[^\d]/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 '); if (k === 'exp') v = v.replace(/[^\d/]/g, '').replace(/^(\d{2})(\d)/, '$1/$2').slice(0, 5); setF(Object.assign({}, f, { [k]: v })); };
    const save = () => {
      setTried(true); if (!valid) return;
      const p = { id: EM.uid('card-'), label: brand + ' •• ' + digits.slice(-4), sub: 'Charged only when a rider accepts', icon: 'credit-card', exp: f.exp };
      EM.set((st) => { if (f.def) st.payments.forEach((x) => { x.default = false; }); if (f.def) p.default = true; st.payments.push(p); });
      close(); EM.toast(p.label + ' added', { sub: f.def ? 'Now the default for new orders' : 'Available at checkout' });
    };
    return html`<div class="modal-bd col gap-14" style="gap:14px">
      <${EM.Field} label="Name on card" required error=${tried && err.name}><input class="input" value=${f.name} onInput=${set('name')} placeholder="SITI RAHMAN" autocomplete="cc-name" /></${EM.Field}>
      <${EM.Field} label="Card number" required error=${(tried || digits.length >= 15) && err.num} hint="Test card: 4242 4242 4242 4242"><input class="input mono" style="font-size:14px" inputmode="numeric" value=${f.num} onInput=${set('num')} placeholder="1234 5678 9012 3456" autocomplete="cc-number" /></${EM.Field}>
      <div class="g-2"><${EM.Field} label="Expiry" required error=${(tried || f.exp.length === 5) && err.exp}><input class="input" value=${f.exp} onInput=${set('exp')} placeholder="MM/YY" autocomplete="cc-exp" /></${EM.Field}>
        <${EM.Field} label="CVC" required error=${tried && err.cvc}><input class="input" inputmode="numeric" maxlength="4" value=${f.cvc} onInput=${set('cvc')} placeholder="123" autocomplete="cc-csc" /></${EM.Field}></div>
      <label class="check-row small"><input type="checkbox" checked=${f.def} onChange=${set('def')} />Make this the default for new orders</label>
      <span class="tiny muted row gap-6">${EM.icon('lock', 13)}Card details are stored by our payment provider, not by EasyMove.</span>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" onClick=${save}>Add card</button></div>`;
  }

  function ContactForm({ c, close }) {
    const s = EM.state();
    const [f, setF] = useState(c ? Object.assign({}, c) : { name: '', email: '', role: '', invoices: true, reminders: true, primary: false });
    const [tried, setTried] = useState(false);
    const dup = s.webContacts.some((x) => x.email.toLowerCase() === f.email.trim().toLowerCase() && (!c || x.id !== c.id));
    const err = { name: !f.name.trim() ? 'Enter a name' : null, email: MWX().emailError(f.email) || (dup ? 'This email is already a contact' : null) };
    const valid = !err.name && !err.email;
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
    const save = () => {
      setTried(true); if (!valid) return;
      EM.set((st) => {
        if (f.primary) st.webContacts.forEach((x) => { x.primary = false; });
        if (c) Object.assign(st.webContacts.find((x) => x.id === c.id), f, { email: f.email.trim().toLowerCase() });
        else st.webContacts.push(Object.assign({}, f, { id: EM.uid('BC-'), email: f.email.trim().toLowerCase() }));
        if (!st.webContacts.some((x) => x.primary)) st.webContacts[0].primary = true;
      });
      close(); EM.toast(c ? 'Contact updated' : 'Billing contact added', { sub: f.name + ' · ' + f.email });
    };
    return html`<div class="modal-bd col gap-14" style="gap:14px">
      <div class="g-2"><${EM.Field} label="Name" required error=${tried && err.name}><input class="input" value=${f.name} onInput=${set('name')} /></${EM.Field}>
        <${EM.Field} label="Role" optional><input class="input" value=${f.role} onInput=${set('role')} placeholder="e.g. Accounts payable" /></${EM.Field}></div>
      <${EM.Field} label="Email" required error=${(tried || f.email.includes('@')) && err.email}><input class="input" type="email" value=${f.email} onInput=${set('email')} placeholder="name@kopilane.sg" /></${EM.Field}>
      <label class="check-row small"><input type="checkbox" checked=${f.invoices} onChange=${set('invoices')} />Email monthly invoices and statements</label>
      <label class="check-row small"><input type="checkbox" checked=${f.reminders} onChange=${set('reminders')} />Payment reminders (7 days and 1 day before due)</label>
      <label class="check-row small"><input type="checkbox" checked=${f.primary} onChange=${set('primary')} />Primary billing contact (shown on the invoice)</label>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" onClick=${save}>${c ? 'Save' : 'Add contact'}</button></div>`;
  }

  function CreditForm({ close }) {
    const s = EM.state();
    const [f, setF] = useState({ amount: '30000', reason: '', volume: '', details: '', file: '' });
    const [tried, setTried] = useState(false);
    const amt = Number(String(f.amount).replace(/[,\s]/g, ''));
    const err = { amount: !(amt > s.credit.limit) ? 'Enter more than your current limit of ' + fmt.money(s.credit.limit, { dp: 0 }) : amt > 100000 ? 'Above S$100,000, talk to your account manager' : amt % 1000 ? 'Use a multiple of S$1,000' : null, reason: !f.reason ? 'Choose a reason' : null, volume: !f.volume ? 'Choose your expected volume' : null };
    const valid = !Object.values(err).some(Boolean);
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    const submit = () => {
      setTried(true); if (!valid) return;
      EM.set((st) => { st.webBilling.creditRequest = { amount: amt, reason: f.reason, volume: f.volume, submitted: EM.TODAY, decideBy: EM.addDays(EM.TODAY, 3), status: 'In review', by: st.user.name }; });
      close(); EM.toast('Credit increase requested', { sub: fmt.money(amt, { dp: 0 }) + ' · decision by ' + fmt.date(EM.addDays(EM.TODAY, 3)) });
    };
    return html`<div class="modal-bd col gap-14" style="gap:14px">
      <${EM.Note} tone="neutral">Current limit ${fmt.money(s.credit.limit)} on ${s.credit.terms} terms. You have paid every invoice on time for 6 months.</${EM.Note}>
      <${EM.Field} label="New limit" required error=${(tried || f.amount) && err.amount}><div class="prefix-wrap"><span>S$</span><input inputmode="numeric" value=${f.amount} onInput=${set('amount')} /></div></${EM.Field}>
      <div class="g-2">
        <${EM.Field} label="Reason" required error=${tried && err.reason}><select class="select" value=${f.reason} onChange=${set('reason')}><option value="">Choose…</option>${['Seasonal peak (festive orders)', 'Opening new outlets', 'More catering events', 'Moving other couriers to EasyMove', 'Other'].map((x) => html`<option key=${x} value=${x}>${x}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Expected monthly spend" required error=${tried && err.volume}><select class="select" value=${f.volume} onChange=${set('volume')}><option value="">Choose…</option>${['S$10,000–15,000', 'S$15,000–25,000', 'S$25,000–50,000', 'Over S$50,000'].map((x) => html`<option key=${x} value=${x}>${x}</option>`)}</select></${EM.Field}>
      </div>
      <${EM.Field} label="Anything else we should know?" optional><textarea class="textarea" style="min-height:64px" value=${f.details} onInput=${set('details')} placeholder="e.g. Three new outlets open in December"></textarea></${EM.Field}>
      <${EM.Field} label="Latest financial statements" optional hint="PDF, helps us decide faster">
        <label class="btn btn-secondary" style="justify-content:flex-start">${EM.icon('paperclip', 16)}<span class="ellipsis">${f.file || 'Attach a file'}</span><input type="file" accept=".pdf,image/*" class="sr-only" onChange=${(e) => { const fl = e.target.files && e.target.files[0]; if (fl) setF(Object.assign({}, f, { file: fl.name })); }} /></label></${EM.Field}>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" onClick=${submit}>Send request</button></div>`;
  }
  const MWX = () => window.MWX;

  function InvoiceDrawer({ id, close, onPay }) {
    const s = EM.useStore();
    const inv = s.invoices.find((x) => x.id === id);
    const L = linesFor(inv);
    return html`<div class="modal-bd col gap-20">
      <div class="row between gap-12 wrap"><div class="col gap-2"><span class="tiny muted">Amount</span><span class="price-lg">${fmt.money(inv.amount)}</span></div>
        ${inv.status === 'Paid' ? h(EM.Pill, { tone: 'ok' }, 'Paid · ' + fmt.dateMed(inv.paidOn)) : inv.processing ? h(EM.Pill, { tone: 'info' }, 'Payment processing') : inv.giro ? h(EM.Pill, { tone: 'info' }, 'GIRO on ' + fmt.dateShort(inv.due)) : h(EM.Pill, { tone: 'warn' }, 'Unpaid · due ' + fmt.dateMed(inv.due))}</div>
      <dl class="kv"><dt>Period</dt><dd>${inv.period}</dd><dt>Issued</dt><dd>${fmt.date(inv.issued)}</dd><dt>Due</dt><dd>${fmt.date(inv.due)} · ${s.credit.terms}</dd><dt>Deliveries</dt><dd>${inv.deliveries}</dd><dt>Bill to</dt><dd>${s.company.name} · UEN ${s.company.uen}</dd></dl>
      <div class="table-wrap" style="border:1px solid var(--line);border-radius:12px"><table class="table compact">
        <thead><tr><th>Item</th><th class="num">Orders</th><th class="num">Amount</th></tr></thead>
        <tbody>${L.map(([d, n, a]) => html`<tr key=${d}><td>${d} · delivery fares</td><td class="num">${n}</td><td class="num">${fmt.money(a)}</td></tr>`)}
          <tr><td>Platform fee · S$0.50 per order</td><td class="num">${inv.deliveries}</td><td class="num">${fmt.money(inv.fees)}</td></tr></tbody></table></div>
      ${h(EM.Summary, { rows: [['Total excluding GST', fmt.money(EM.round2(inv.amount - inv.gst))], ['GST 9% on platform fee (' + fmt.money(inv.fees) + ')', fmt.money(inv.gst)]], total: ['Total including GST', fmt.money(inv.amount)] })}
      <div class="row gap-8 wrap">
        <button type="button" class="btn btn-secondary btn-sm" onClick=${() => MWX().fakeDownload(inv.id + '.pdf', 'Tax invoice · ' + inv.month)}>${EM.icon('file-down', 16)}Download PDF</button>
        <button type="button" class="btn btn-secondary btn-sm" onClick=${() => MWX().fakeDownload(inv.id + '-orders.csv', inv.deliveries + ' orders · ' + inv.month)}>${EM.icon('sheet', 16)}Orders (CSV)</button>
        <button type="button" class="btn btn-secondary btn-sm" onClick=${() => MWX().copy('finance@kopilane.sg', 'Invoice emailed to finance@kopilane.sg', inv.id)}>${EM.icon('mail', 16)}Email to finance</button>
      </div>
    </div>
    ${inv.status !== 'Paid' && !inv.processing && html`<div class="modal-ft"><button type="button" class="btn btn-primary" onClick=${() => { close(); onPay(inv); }}>Pay ${fmt.money(inv.amount)}</button></div>`}`;
  }

  function Billing() {
    const s = EM.useStore();
    const MX = window.MX, MW = window.MWX;
    const [tab, setTab] = useState('all');
    const [method, setMethod] = useState('paynow');
    const unpaidList = s.invoices.filter((i) => i.status !== 'Paid');
    const [selId, setSelId] = useState((unpaidList[0] || s.invoices[0]).id);
    const sel = s.invoices.find((i) => i.id === selId) || s.invoices[0];
    const used = MX.creditUsed(), avail = MX.creditAvailable(), lim = s.credit.limit;
    const spend = MX.monthSpend();
    const month = MX.monthOrders();
    const giro = s.webBilling.giro;
    const req = s.webBilling.creditRequest;
    const unpaidSum = EM.round2(EM.sum(unpaidList, (i) => i.amount));
    const overdue = unpaidList.filter((i) => i.due < EM.TODAY);
    const docs = s.invoices.map((i) => ({ kind: 'inv', id: i.id, title: 'Monthly invoice · ' + i.month, issued: i.issued, due: i.due, amount: i.amount, status: i.status === 'Paid' ? 'Paid' : i.processing ? 'Processing' : i.giro ? 'GIRO scheduled' : 'Unpaid', inv: i }))
      .concat((s.webCreditNotes || []).map((c) => ({ kind: 'cn', id: c.id, title: 'Credit note · ' + c.note.split(' · ')[0].replace(/^Adjustment/, 'adjustment'), issued: c.issued, due: null, amount: c.amount, status: c.status, cn: c })))
      .sort((a, b) => b.issued.localeCompare(a.issued));
    const shownDocs = docs.filter((d) => tab === 'all' || (tab === 'unpaid' ? !['Paid', 'Applied'].includes(d.status) : ['Paid', 'Applied'].includes(d.status)));
    const openInv = (i) => EM.drawer({ title: i.id, sub: 'Tax invoice · ' + i.month, size: 'lg', render: (close) => h(InvoiceDrawer, { id: i.id, close, onPay: (x) => { setSelId(x.id); setMethod('paynow'); payNow(x); } }) });
    const byDept = s.departments.map((d) => { const os = month.filter((o) => o.department === d.id); return { d, n: os.length, fares: EM.round2(EM.sum(os, (o) => o.total - (o.quote ? o.quote.fee + o.quote.gst : 0))), fees: EM.round2(os.length * 0.5), gst: EM.round2(EM.sum(os, (o) => (o.quote ? o.quote.gst : 0))), total: MX.deptSpend(d.id) }; });

    const bankPaid = async () => {
      const ref = await EM.confirm({ title: 'Mark ' + sel.id + ' as paid?', message: 'We match bank transfers within 1 business day. Your credit frees up once the transfer is matched.', confirmLabel: 'Mark as paid', input: { label: 'Transfer reference or date', placeholder: 'e.g. DBS FAST 10 Nov', value: 'FAST ' + fmt.dateShort(EM.TODAY) } });
      if (ref === false) return;
      EM.set((st) => { const x = st.invoices.find((y) => y.id === sel.id); x.processing = true; x.transferRef = ref; });
      EM.toast('Transfer recorded', { tone: 'info', sub: 'Matching with our bank statement…' });
      setTimeout(() => { freeCredit(sel.id); EM.toast(sel.id + ' paid', { sub: fmt.money(sel.amount) + ' matched · credit available again' }); }, 3000);
    };
    const giroPay = () => {
      if (giro.status !== 'Active') { setupGiro(); return; }
      EM.set((st) => { st.invoices.find((y) => y.id === sel.id).giro = true; });
      EM.toast('GIRO deduction scheduled', { sub: fmt.money(sel.amount) + ' on ' + fmt.date(sel.due) + ' from ' + giro.bank + ' •• ' + giro.last4 });
    };

    return html`<${window.MW.Shell} active="billing">
      <${EM.PageHeader} title="Billing" sub="One monthly invoice on business credit, with every order listed by department."
        actions=${html`<button type="button" class="btn btn-secondary" onClick=${() => MW.fakeDownload('kopi-lane-statement-of-account.pdf', 'All invoices, payments and credit notes to ' + fmt.dateMed(EM.TODAY))}>${EM.icon('file-text', 18)}Statement of account</button>
          <button type="button" class="btn btn-secondary" onClick=${() => EM.modal({ title: 'Request a higher credit limit', sub: 'Our credit team replies within 3 business days', size: 'lg', render: (close) => h(CreditForm, { close }) })}>${EM.icon('trending-up', 18)}Request credit increase</button>`} />

      ${overdue.length > 0 && html`<${EM.Note} tone="danger" title="Overdue invoice">${overdue.map((i) => i.id).join(', ')} is past due. New bookings on credit pause 14 days after the due date.</${EM.Note}>`}

      <div class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:24px">
        <${MW.Section} id="credit" title="Business credit" badge=${h(EM.Pill, { tone: 'neutral' }, s.credit.terms)}>
          <div class="col gap-2"><span class="label muted">Available</span><span class="kpi-n">${fmt.money(avail)}</span></div>
          <div class="col gap-6"><${MW.Bar} value=${used} max=${lim} tone=${used / lim > 0.9 ? 'danger' : used / lim > 0.75 ? 'warn' : ''} /><span class="tiny muted">${Math.round((used / lim) * 100)}% used</span></div>
          <dl class="g-2" style="gap:8px;font-size:13px"><div class="col"><dt class="muted">Limit</dt><dd class="strong" style="margin:0">${fmt.money(lim)}</dd></div><div class="col"><dt class="muted">Used</dt><dd class="strong" style="margin:0">${fmt.money(used)}</dd></div></dl>
          ${req ? html`<div class="row gap-8 tiny" style="border-top:1px solid var(--line);padding-top:10px">${h(EM.Pill, { tone: 'info' }, 'In review')}<span class="muted">Increase to ${fmt.money(req.amount, { dp: 0 })} · decision by ${fmt.dayShort(req.decideBy)}</span></div>`
          : html`<button type="button" class="btn btn-link btn-sm" style="align-self:flex-start;padding:0" onClick=${() => EM.modal({ title: 'Request a higher credit limit', sub: 'Our credit team replies within 3 business days', size: 'lg', render: (close) => h(CreditForm, { close }) })}>Request a higher limit</button>`}
        </${MW.Section}>
        <${MW.Section} id="unbilled" title="Unbilled November" badge=${h(EM.Pill, { tone: 'info' }, 'In progress')}>
          <div class="col gap-2"><span class="label muted">So far</span><span class="kpi-n">${fmt.money(spend)}</span></div>
          <div class="row gap-6 small">${EM.icon('calendar', 16, { color: '#616161' })}<span>Billed on 1 Dec 2026 · ${fmt.plural(month.length, 'delivery', 'deliveries')}</span></div>
          <p class="tiny muted">One invoice for the month, grouped by department, due 30 days after it is issued.</p>
        </${MW.Section}>
        <${MW.Section} id="ageing" title="Ageing" badge=${overdue.length ? h(EM.Pill, { tone: 'danger' }, 'Overdue') : h(EM.Pill, { tone: 'ok' }, 'Nothing overdue')}>
          <dl class="col" style="font-size:13px">${[['Current', unpaidSum - EM.sum(overdue, (i) => i.amount)], ['1–30 days', EM.sum(overdue, (i) => i.amount)], ['31–60 days', 0], ['Over 60 days', 0]].map(([l, v]) => html`<div key=${l} class="row between" style="padding:8px 0;border-bottom:1px solid var(--line-soft)"><dt class="muted">${l}</dt><dd class="strong tnum" style="margin:0">${fmt.money(v)}</dd></div>`)}</dl>
          <span class="tiny muted">${s.webBilling.payments.length ? 'Last payment ' + fmt.money(s.webBilling.payments[s.webBilling.payments.length - 1].amount) + ' on ' + fmt.dateMed(s.webBilling.payments[s.webBilling.payments.length - 1].on) : 'Last payment S$8,120.40 on 27 Oct 2026'}</span>
        </${MW.Section}>
      </div>

      <${MW.Section} id="docs" flush title="Statements and invoices" sub="Select an invoice to see its lines, download it or pay"
          right=${html`<${EM.Tabs} kind="seg" value=${tab} onChange=${setTab} tabs=${[{ id: 'all', label: 'All' }, { id: 'unpaid', label: 'Unpaid', count: docs.filter((d) => !['Paid', 'Applied'].includes(d.status)).length }, { id: 'paid', label: 'Paid' }]} />`}>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Document</th><th>Issued</th><th>Due</th><th class="num">Amount</th><th>Status</th><th class="num"><span class="sr-only">Download</span></th></tr></thead>
          <tbody>${shownDocs.map((d) => html`<tr key=${d.id} class=${EM.cx('click', d.kind === 'inv' && d.id === selId && 'sel')} tabindex="0" onClick=${(e) => { if (e.target.closest('button')) return; if (d.kind === 'inv') { setSelId(d.id); openInv(d.inv); } else EM.modal({ title: d.id, sub: 'Credit note', size: 'sm', body: html`<div class="col gap-12"><span class="price-lg">${fmt.money(d.amount)}</span><span class="small">${d.cn.note}</span><span class="tiny muted">Applied to the ${d.cn.month} statement on ${fmt.dateMed(d.issued)}.</span></div>`, actions: [{ label: 'Download PDF', icon: 'download', onClick: (c) => { c(); MW.fakeDownload(d.id + '.pdf'); } }, { label: 'Close', kind: 'dark' }] }); }}
              onKeyDown=${(e) => { if (e.key === 'Enter' && d.kind === 'inv') openInv(d.inv); }}>
            <td><span class="ref">${d.id}</span><span class="sub" style="display:block">${d.title}</span></td>
            <td class="nowrap">${fmt.dateMed(d.issued)}</td><td class="nowrap">${d.due ? fmt.dateMed(d.due) : html`<span class="muted">Not applicable</span>`}</td>
            <td class="num strong">${fmt.money(d.amount)}</td>
            <td>${h(EM.Pill, { tone: d.status === 'Paid' || d.status === 'Applied' ? 'ok' : d.status === 'Unpaid' ? 'warn' : 'info' }, d.status === 'Paid' && d.inv ? 'Paid · ' + fmt.dateShort(d.inv.paidOn) : d.status)}</td>
            <td class="num"><button type="button" class="icon-btn" aria-label=${'Download ' + d.id + ' as PDF'} onClick=${() => MW.fakeDownload(d.id + '.pdf', d.title)}>${EM.icon('download', 18)}</button></td></tr>`)}
            ${shownDocs.length === 0 && html`<tr><td colspan="6">${h(EM.Empty, { icon: 'receipt', title: tab === 'unpaid' ? 'Nothing to pay' : 'No documents', sub: tab === 'unpaid' ? 'Every invoice is paid. Thank you.' : '' })}</td></tr>`}</tbody>
        </table></div>
      </${MW.Section}>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${MW.Section} id="preview" title="Tax invoice preview" sub=${sel.id + ' · page 1 of 3'} style="flex:3 1 520px"
            right=${html`<div class="row gap-8"><select class="select sm" style="width:auto" aria-label="Invoice to preview" value=${selId} onChange=${(e) => setSelId(e.target.value)}>${s.invoices.map((i) => html`<option key=${i.id} value=${i.id}>${i.month}</option>`)}</select><button type="button" class="btn btn-secondary btn-sm" onClick=${() => MW.fakeDownload(sel.id + '.pdf', 'Tax invoice · ' + sel.month)}>${EM.icon('download', 16)}Download PDF</button></div>`}>
          <article aria-label=${'Tax invoice ' + sel.id} class="col gap-16" style="border:1px solid var(--line);border-radius:12px;padding:24px;background:#fff;box-shadow:0 1px 0 rgba(0,0,0,.02)">
            <div class="row-t between gap-16 wrap">
              <div class="col gap-4"><${EM.Logo} height=${22} /><span class="tiny muted">[EasyMove legal entity]</span><span class="tiny muted">[Registered address TBC]</span><span class="tiny muted">GST Reg. No. [TBC]</span></div>
              <div class="col gap-2" style="text-align:right"><span class="sora strong" style="font-size:18px">Tax invoice</span><span class="tiny"><span class="muted">Invoice no.</span> <b>${sel.id}</b></span><span class="tiny"><span class="muted">Invoice date</span> ${fmt.dateMed(sel.issued)}</span><span class="tiny"><span class="muted">Due date</span> ${fmt.dateMed(sel.due)}</span></div>
            </div>
            <div class="row-t gap-24 wrap" style="border-top:1px solid var(--line);padding-top:14px">
              <div class="col gap-2" style="flex:1 1 200px"><span class="micro muted upper strong">Bill to</span><span class="small strong">${s.company.name}</span><span class="tiny muted">UEN ${s.company.uen}</span><span class="tiny muted">${s.company.address}</span></div>
              <div class="col gap-2" style="flex:1 1 200px"><span class="micro muted upper strong">Description</span><span class="small">Delivery services, ${sel.month}, by department</span><span class="tiny muted">${sel.deliveries} orders · Terms ${s.credit.terms}</span></div>
            </div>
            <table class="table compact"><thead><tr><th>Item</th><th class="num">Orders</th><th class="num">Amount</th></tr></thead>
              <tbody>${linesFor(sel).map(([d, n, a]) => html`<tr key=${d}><td>${d} · delivery fares</td><td class="num">${n}</td><td class="num">${fmt.money(a)}</td></tr>`)}<tr><td>Platform fee · S$0.50 per order</td><td class="num">${sel.deliveries}</td><td class="num">${fmt.money(sel.fees)}</td></tr></tbody></table>
            <div class="col gap-6 small" style="align-self:flex-end;min-width:min(320px,100%)">
              <div class="row between"><span class="muted">Total excluding GST</span><span class="tnum">${fmt.money(EM.round2(sel.amount - sel.gst))}</span></div>
              <div class="row between"><span class="muted">GST 9% on platform fee (${fmt.money(sel.fees)})</span><span class="tnum">${fmt.money(sel.gst)}</span></div>
              <div class="row between" style="border-top:1px solid var(--line);padding-top:8px"><b>Total including GST</b><span class="price" style="font-size:18px">${fmt.money(sel.amount)}</span></div>
            </div>
          </article>
        </${MW.Section}>

        <${MW.Section} id="pay" title=${html`Pay <span class="price">${fmt.money(sel.amount)}</span>`} sub=${sel.id + (sel.status === 'Paid' ? ' · paid ' + fmt.dateMed(sel.paidOn) : ' · due ' + fmt.date(sel.due))} style="flex:2 1 320px">
          ${sel.status === 'Paid' ? html`<div class="col gap-12" style="align-items:flex-start">
              <${EM.Note} tone="ok" title="Paid">Received ${fmt.date(sel.paidOn)}. Thank you.</${EM.Note}>
              <button type="button" class="btn btn-secondary btn-sm" onClick=${() => MW.fakeDownload(sel.id + '-receipt.pdf', 'Payment receipt · ' + fmt.money(sel.amount))}>${EM.icon('file-down', 16)}Payment receipt</button>
              ${unpaidList.length > 0 ? html`<button type="button" class="btn btn-link btn-sm" style="padding:0" onClick=${() => setSelId(unpaidList[0].id)}>Pay ${unpaidList[0].id} instead</button>` : html`<span class="small muted">Nothing else is due.</span>`}
            </div>`
          : sel.processing ? html`<${EM.Note} tone="info" title="Payment processing">We are matching your bank transfer (${sel.transferRef || 'FAST'}). This usually takes a few minutes in this demo.</${EM.Note}>`
          : html`<fieldset class="col gap-8" style="border:0;margin:0;padding:0"><legend class="label" style="margin-bottom:8px">Pay by</legend>
              ${[['paynow', 'PayNow', 'Scan with your banking app'], ['bank', 'Bank transfer', '[Bank name TBC] · Account [TBC]'], ['giro', 'GIRO', giro.status === 'Active' ? giro.bank + ' •• ' + giro.last4 + ' · deducts on the due date' : giro.status === 'Pending bank approval' ? 'Waiting for ' + giro.bank + ' to approve' : 'Not set up · deducts automatically on the due date']].map(([id, l, sub]) => html`
                <label key=${id} class=${EM.cx('option-card', method === id && 'on')} style="padding:12px 14px;align-items:flex-start;flex-direction:column;gap:10px">
                  <span class="row gap-12 w-full"><input type="radio" name="paymethod" value=${id} checked=${method === id} onChange=${() => setMethod(id)} style="pointer-events:auto" /><span class="col gap-2 grow"><span class="small strong">${l}</span><span class="tiny muted">${sub}</span></span></span>
                  ${method === id && id === 'paynow' && html`<div class="row gap-12" style="padding-left:30px">${h(QR, { text: sel.id + sel.amount, size: 96 })}<span class="col gap-2 tiny"><span class="muted">PayNow QR · UEN [TBC]</span><span class="muted">Reference</span><b class="mono" style="font-size:12px">${sel.id}</b></span></div>`}
                  ${method === id && id === 'bank' && html`<span class="tiny muted" style="padding-left:30px">Use <b class="mono" style="color:var(--ink)">${sel.id}</b> as the reference so we can match it.</span>`}
                </label>`)}
            </fieldset>
            ${sel.giro && html`<${EM.Note} tone="info">GIRO will deduct ${fmt.money(sel.amount)} on ${fmt.date(sel.due)}.</${EM.Note}>`}
            ${method === 'paynow' && html`<button type="button" class="btn btn-primary btn-block" onClick=${() => payNow(sel)}>Pay via PayNow</button>`}
            ${method === 'bank' && html`<button type="button" class="btn btn-dark btn-block" onClick=${bankPaid}>I've made the transfer</button>`}
            ${method === 'giro' && html`<button type="button" class="btn btn-dark btn-block" disabled=${sel.giro || giro.status === 'Pending bank approval'} onClick=${giroPay}>${giro.status === 'Active' ? (sel.giro ? 'Scheduled for ' + fmt.dateShort(sel.due) : 'Deduct on ' + fmt.dateShort(sel.due)) : giro.status === 'Pending bank approval' ? 'Waiting for bank approval' : 'Set up GIRO'}</button>`}`}
          <p class="tiny muted">Priya Nair (Finance) can also view and pay invoices.</p>
        </${MW.Section}>
      </div>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${MW.Section} id="activity" flush title="Unbilled November activity" sub="1–10 Nov 2026 · goes on the invoice issued 1 Dec" style="flex:3 1 520px"
            right=${html`<div class="row gap-8"><a class="btn btn-ghost btn-sm" href="#/web/orders?tab=all">Orders</a><button type="button" class="btn btn-secondary btn-sm" onClick=${() => MW.download('kopi-lane-november-2026-unbilled.csv', MW.orderCSV(month), 'text/csv;charset=utf-8', fmt.plural(month.length, 'order') + ' · ' + fmt.money(spend))}>${EM.icon('download', 16)}CSV</button></div>`}>
          <div class="table-wrap"><table class="table">
            <thead><tr><th>Department</th><th class="num">Orders</th><th class="num">Delivery fares</th><th class="num">Platform fees</th><th class="num">GST</th><th class="num">Subtotal</th></tr></thead>
            <tbody>${byDept.map((r) => html`<tr key=${r.d.id} class="click" onClick=${() => EM.go('/web/orders?dept=' + r.d.id)}><td class="strong">${r.d.name}</td><td class="num">${r.n}</td><td class="num">${fmt.money(r.fares)}</td><td class="num">${fmt.money(r.fees)}</td><td class="num">${fmt.money(r.gst)}</td><td class="num strong">${fmt.money(r.total)}</td></tr>`)}
              <tr style="background:var(--paper-alt)"><td class="strong">Total</td><td class="num strong">${month.length}</td><td class="num">${fmt.money(EM.sum(byDept, (r) => r.fares))}</td><td class="num">${fmt.money(EM.sum(byDept, (r) => r.fees))}</td><td class="num">${fmt.money(EM.sum(byDept, (r) => r.gst))}</td><td class="num"><span class="price">${fmt.money(spend)}</span></td></tr></tbody>
          </table></div>
        </${MW.Section}>
        <${MW.Section} id="statements" title="Monthly statements" sub="Statement of account, issued on the 1st" style="flex:2 1 320px">
          <div class="col">${[{ m: 'November 2026', note: 'In progress · ' + fmt.money(spend), now: true }].concat(s.invoices.map((i) => ({ m: i.month, note: i.deliveries + ' deliveries · ' + fmt.money(i.amount) + (i.status === 'Paid' ? ' · paid' : ' · unpaid'), inv: i }))).map((r) => html`<div key=${r.m} class="list-row" style="min-height:48px;padding:8px 0">
            <span class="col gap-2 grow"><span class="small strong">${r.m}</span><span class="tiny muted">${r.note}</span></span>
            ${r.now ? html`<button type="button" class="btn btn-ghost btn-xs" onClick=${() => MW.download('kopi-lane-november-2026-so-far.csv', MW.orderCSV(month), 'text/csv;charset=utf-8', 'Month to date')}>${EM.icon('sheet', 14)}CSV</button>`
            : html`<button type="button" class="btn btn-ghost btn-xs" onClick=${() => MW.fakeDownload('statement-' + r.inv.id.slice(4, 11) + '.pdf', r.m + ' statement of account')}>${EM.icon('file-down', 14)}PDF</button>`}</div>`)}</div>
        </${MW.Section}>
      </div>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${MW.Section} id="methods" title="Payment methods" sub="Used for app bookings and when business credit is full" style="flex:1 1 380px"
            right=${html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => EM.modal({ title: 'Add a card', sub: 'Visa, Mastercard or American Express', render: (close) => h(CardForm, { close }) })}>${EM.icon('plus', 16)}Add card</button>`}>
          <div class="col">
            ${s.payments.map((p) => html`<div key=${p.id} class="list-row">
              <span class=${'ico ' + (p.default ? 'ink' : '')}>${EM.icon(p.icon, 18)}</span>
              <span class="col gap-2 grow"><span class="small strong row gap-8">${p.id === 'credit' ? 'Business credit · ' + s.credit.terms : p.label}${p.default && html`<span class="tag ink">Default</span>`}</span><span class="tiny muted">${p.sub}${p.exp ? ' · expires ' + p.exp : ''}</span></span>
              <${EM.Menu} ariaLabel=${'Actions for ' + p.label} btnClass="btn btn-ghost btn-xs btn-icon" icon="ellipsis" label="" items=${[
                !p.default && { label: 'Make default', icon: 'star', onClick: () => { EM.set((st) => { st.payments.forEach((x) => { x.default = x.id === p.id; }); }); EM.toast(p.label + ' is now the default'); } },
                p.icon === 'credit-card' && { label: 'Remove', icon: 'trash-2', danger: true, onClick: async () => { if (await EM.confirm({ title: 'Remove ' + p.label + '?', message: 'Orders already paid with this card are not affected.', danger: true, confirmLabel: 'Remove card' })) { EM.set((st) => { st.payments = st.payments.filter((x) => x.id !== p.id); if (!st.payments.some((x) => x.default)) st.payments[0].default = true; }); EM.toast('Card removed'); } } },
                p.id === 'credit' && { label: 'Request a higher limit', icon: 'trending-up', onClick: () => EM.modal({ title: 'Request a higher credit limit', size: 'lg', render: (close) => h(CreditForm, { close }) }) },
                p.id === 'paynow' && { label: 'How PayNow works', icon: 'info', onClick: () => EM.toast('PayNow', { tone: 'info', sub: 'A QR code appears after a rider accepts. Pay within 15 minutes.' }) },
              ].filter(Boolean).concat([{ label: 'View transactions', icon: 'list', onClick: () => EM.go('/web/orders') }])} />
            </div>`)}
            <div class="list-row">
              <span class="ico">${EM.icon('landmark', 18)}</span>
              <span class="col gap-2 grow"><span class="small strong">GIRO</span><span class="tiny muted">${giro.status === 'Active' ? giro.bank + ' •• ' + giro.last4 + ' · invoices deducted on the due date' : giro.status === 'Pending bank approval' ? 'Form sent to ' + giro.bank + ' · approval takes 2–3 weeks' : 'Pay invoices automatically on the due date'}</span></span>
              ${giro.status === 'Not set up' ? html`<button type="button" class="btn btn-secondary btn-xs" onClick=${setupGiro}>Set up</button>` : h(EM.Pill, { tone: giro.status === 'Active' ? 'ok' : 'warn' }, giro.status === 'Active' ? 'Active' : 'Pending')}
            </div>
          </div>
        </${MW.Section}>
        <${MW.Section} id="contacts" title="Billing contacts" sub="Who gets invoices, statements and reminders" style="flex:1 1 380px"
            right=${html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => EM.modal({ title: 'Add billing contact', render: (close) => h(ContactForm, { close }) })}>${EM.icon('plus', 16)}Add</button>`}>
          <div class="col">${s.webContacts.map((c) => html`<div key=${c.id} class="list-row">
            <${EM.Avatar} name=${c.name} size=${36} />
            <span class="col gap-2 grow" style="min-width:0"><span class="small strong row gap-8">${c.name}${c.primary && html`<span class="tag ink">Primary</span>`}</span><span class="tiny muted ellipsis">${c.email}${c.role ? ' · ' + c.role : ''}</span>
              <span class="tiny muted">${[c.invoices && 'Invoices', c.reminders && 'Reminders'].filter(Boolean).join(' · ') || 'No emails'}</span></span>
            <button type="button" class="btn btn-ghost btn-xs" onClick=${() => EM.modal({ title: 'Edit billing contact', render: (close) => h(ContactForm, { c, close }) })}>Edit</button>
            ${!c.primary && html`<button type="button" class="icon-btn" style="width:32px;height:32px" aria-label=${'Remove ' + c.name} onClick=${async () => { if (await EM.confirm({ title: 'Remove ' + c.name + '?', message: 'They stop getting invoices and reminders.', danger: true, confirmLabel: 'Remove' })) { EM.set((st) => { st.webContacts = st.webContacts.filter((x) => x.id !== c.id); }); EM.toast('Contact removed'); } }}>${EM.icon('trash-2', 16)}</button>`}
          </div>`)}</div>
        </${MW.Section}>
      </div>
    </${window.MW.Shell}>`;
  }

  EM.screen('/web/billing', Billing, { code: 'W06', title: 'Billing', flow: 'web', surface: 'web', layout: 'web' });
})();
