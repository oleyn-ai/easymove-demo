/* C01 · Support and claims — ticket queues with live SLA timers, ticket drawer (thread, saved replies, notes,
   status/priority/assignee, escalate, close), bulk actions, create ticket, and the claims queue (→ C02). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect, useRef } = EM;
  const AD = window.AD;
  const AT = window.AT;
  const fmt = EM.fmt;
  const TODAY = EM.TODAY;

  const tk = (id) => EM.state().tickets.find((t) => t.id === id);
  const upd = (id, fn) => EM.set((s) => { const t = s.tickets.find((x) => x.id === id); if (t) fn(t, s); });
  const stamp = (t) => { t.updated = EM.nowHM(); t.updatedDate = TODAY; };
  const addEvent = (t, text) => t.thread.push({ id: EM.uid('m'), kind: 'event', at: EM.nowHM(), date: TODAY, text });
  const PRIO_RANK = { High: 0, Normal: 1, Low: 2 };
  const STATUSES = ['New', 'Open', 'Waiting on customer', 'Escalated'];
  const RESOLUTIONS = ['Resolved · information given', 'Resolved · refund or credit issued', 'Resolved · order corrected', 'Resolved · claim opened', 'Not reproducible', 'Duplicate ticket'];
  const FOLLOW = ['Thanks, that helps.', 'Okay, noted. Thank you.', 'Great, thanks for the quick reply.'];
  const verb = (ch) => ({ Chat: 'chat', Email: 'email', Phone: 'SMS', 'In-app': 'in-app message' }[ch] || 'message');

  function linkedLine(t) {
    const o = t.orderId && AD.order(t.orderId);
    return [t.requester.org || t.requester.kind, o ? 'order ' + o.id + ' · ' + EM.vehicle(o.vehicle).full + (o.riderId ? ' · rider ' + AD.riderName(o.riderId) : '') : null].filter(Boolean).join(' · ');
  }
  function openTicket(id) {
    const t = tk(id); if (!t) return;
    EM.drawer({ size: 'lg', title: t.id + ' · ' + t.subject, sub: linkedLine(t), render: (close) => h(TicketPanel, { id, close }) });
  }
  AT.openTicket = openTicket;

  function simulateReply(id) {
    setTimeout(() => {
      const t = tk(id); if (!t || !AT.ticketOpen(t)) return;
      upd(id, (x) => { x.thread.push({ id: EM.uid('m'), kind: 'customer', who: x.requester.name, at: EM.nowHM(), date: TODAY, text: FOLLOW[x.thread.length % FOLLOW.length] }); if (x.status === 'Waiting on customer') x.status = 'Open'; stamp(x); });
      EM.toast('New reply on ' + id, { tone: 'info', icon: 'message-circle', sub: t.requester.name + ' replied' });
    }, 7000);
  }

  /* ---------------- conversation thread ---------------- */
  function Thread({ t }) {
    return html`<div class="at-thread">${t.thread.map((m) => {
      if (m.kind === 'event') return html`<div class="at-sys" key=${m.id}>${EM.icon('info', 14)}<span>${m.text} · ${AT.when(m.date, m.at)}</span></div>`;
      const mine = m.kind !== 'customer';
      return html`<div key=${m.id} class=${'at-msg ' + (m.kind === 'agent' ? 'me' : m.kind === 'note' ? 'me note' : '')}>
        ${h(EM.Avatar, { name: m.who, size: 30, tone: mine ? 'ink' : null })}
        <div class="col" style="min-width:0"><span class="at-meta" style=${mine ? 'text-align:right' : ''}>${m.kind === 'note' ? html`<b>Internal note</b> · ` : ''}${m.who} · ${AT.when(m.date, m.at)}</span><div class="at-bub">${m.text}</div></div>
      </div>`;
    })}</div>`;
  }

  /* ---------------- ticket drawer ---------------- */
  function TicketPanel({ id, close }) {
    const s = EM.useStore();
    EM.useNow(1000);
    const [mode, setMode] = useState('reply');
    const [text, setText] = useState('');
    const [waitAfter, setWaitAfter] = useState(false);
    const endRef = useRef();
    const t = s.tickets.find((x) => x.id === id);
    const count = t ? t.thread.length : 0;
    useEffect(() => { if (endRef.current) endRef.current.scrollIntoView({ block: 'nearest' }); }, [count]);
    if (!t) return html`<div class="modal-bd">${h(EM.Empty, { title: 'Ticket not found' })}</div>`;
    const sla = AT.sla(t, EM.nowMins());
    const o = t.orderId && AD.order(t.orderId);
    const open = AT.ticketOpen(t);
    const me = s.me.name;
    const agents = AT.agents(s);

    const setField = (field, v, label) => {
      const old = t[field];
      if ((old || '') === (v || '')) return;
      upd(id, (x) => { x[field] = v || null; if (field === 'status' && v !== 'New' && x.status === 'New') x.status = v; stamp(x); addEvent(x, `${label} changed from ${old || 'Unassigned'} to ${v || 'Unassigned'} by ${me}`); });
      AD.log('Updated ticket', id, `${label}: ${old || 'Unassigned'} → ${v || 'Unassigned'}`);
      EM.toast(label + ' updated', { sub: id + ' · ' + (v || 'Unassigned') });
    };
    const send = () => {
      const body = text.trim(); if (!body) return;
      const isNote = mode === 'note';
      upd(id, (x, st) => {
        x.thread.push({ id: EM.uid('m'), kind: isNote ? 'note' : 'agent', who: st.me.name, at: EM.nowHM(), date: TODAY, text: body });
        if (!isNote) {
          if (!x.replied) { x.replied = true; x.firstReplySecs = Math.max(30, Math.round((EM.nowMins() - x.createdAbs) * 60)); }
          x.status = waitAfter ? 'Waiting on customer' : x.status === 'New' || x.status === 'Waiting on customer' ? 'Open' : x.status;
          if (!x.assignee) x.assignee = st.me.name;
        }
        stamp(x);
      });
      AD.log(isNote ? 'Added internal note to ticket' : 'Replied to ticket', id, body.length > 90 ? body.slice(0, 87) + '…' : body);
      EM.toast(isNote ? 'Internal note added' : 'Reply sent', { sub: isNote ? 'Only staff can see notes' : 'By ' + verb(t.channel) + ' to ' + t.requester.name });
      setText(''); setWaitAfter(false);
      if (!isNote && (t.channel === 'Chat' || t.channel === 'In-app')) simulateReply(id);
    };
    const escalate = async () => {
      const opts = ['Support lead · Vikram Nair', 'Rider operations · Aisha Kamal', 'Risk and compliance · Benjamin Lee', 'Finance · Michelle Tan'];
      const v = await EM.confirm({ title: 'Escalate ' + id, message: 'The ticket moves to the chosen team with priority High. The customer is not notified.', input: { label: 'Escalate to', type: 'select', options: opts }, confirmLabel: 'Escalate' });
      if (!v) return;
      const who = v.split(' · ')[1];
      upd(id, (x) => { x.status = 'Escalated'; x.priority = 'High'; x.assignee = who; stamp(x); addEvent(x, 'Escalated to ' + v + ' by ' + me); });
      AD.log('Escalated ticket', id, 'To ' + v);
      EM.toast('Ticket escalated', { tone: 'warn', sub: id + ' → ' + who });
    };
    const call = () => {
      upd(id, (x) => { addEvent(x, 'Masked call to ' + x.requester.name + ' started by ' + me); stamp(x); });
      EM.toast('Calling ' + t.requester.name, { tone: 'info', icon: 'phone', sub: 'Connected through a masked EasyMove number' });
    };
    const reopen = async () => {
      const ok = await EM.confirm({ title: 'Reopen ' + id + '?', message: 'The ticket goes back to Open and the SLA timer restarts.', confirmLabel: 'Reopen' });
      if (!ok) return;
      upd(id, (x) => { x.status = 'Open'; x.resolution = null; x.replied = true; x.resolveDue = EM.nowMins() + AT.SLA[x.priority][1]; stamp(x); addEvent(x, 'Reopened by ' + me); });
      AD.log('Reopened ticket', id);
      EM.toast('Ticket reopened', { tone: 'info', sub: id });
    };
    const closeTicket = () => EM.modal({ title: 'Close ' + id, sub: t.subject, size: 'sm', render: (c) => h(CloseTicket, { id, close: c }) });

    return html`
      <div class="modal-bd col gap-16 at-bd">
        <div class="row wrap gap-6">
          ${h(EM.Pill, { tone: AT.PRIO_TONE[t.priority] }, t.priority + ' priority')}
          ${h(EM.Pill, { tone: AT.TICKET_TONE[t.status] }, t.status)}
          ${h(EM.Pill, { tone: sla.tone, live: !!sla.left && sla.left < 10 && !sla.breached }, 'SLA · ' + sla.label)}
          <span class="tag">${EM.icon(AT.CHANNEL_ICON[t.channel], 12)}${t.channel}</span>
          <span class="tag">${t.category}</span>
        </div>
        <dl class="kv">
          <dt>Requester</dt><dd class="row gap-8 wrap"><span>${t.requester.name} · ${t.requester.kind}${t.requester.org && t.requester.kind !== 'Customer' ? ' · ' + t.requester.org : ''}</span>
            ${t.requester.kind === 'Merchant' && t.requester.id ? html`<a class="btn btn-link btn-sm" href=${'#/merchants/' + t.requester.id} onClick=${() => close()}>Account</a>` : null}
            ${t.requester.kind === 'Rider' && t.requester.id ? html`<a class="btn btn-link btn-sm" href=${'#/riders/' + t.requester.id} onClick=${() => close()}>Rider profile</a>` : null}</dd>
          <dt>Linked to</dt><dd>${o ? html`<span class="row gap-8 wrap"><a class="ref" href=${'#/orders/' + o.id} onClick=${() => close()}>${o.id}</a><span class="muted small">${o.status} · ${EM.vehicle(o.vehicle).full} · ${o.pickup.area} → ${o.stops[o.stops.length - 1].area}</span></span>`
            : t.invoiceId ? html`<a class="ref" href=${'#/finance/invoices?inv=' + t.invoiceId} onClick=${() => close()}>${t.invoiceId}</a>` : t.orderId ? html`<span class="ref">${t.orderId}</span>` : html`<span class="muted">No order linked</span>`}</dd>
          <dt>Created</dt><dd>${AT.when(t.date, t.created)} · updated ${AT.when(t.updatedDate, t.updated)}${t.firstReplySecs ? ' · first reply in ' + fmt.ms(t.firstReplySecs) : ''}</dd>
          ${!open && html`<dt>Resolution</dt><dd>${t.resolution || 'Resolved'}${t.resolutionNote ? ' · ' + t.resolutionNote : ''}</dd>`}
        </dl>
        <div class="g-3">
          <${EM.Field} label="Status"><select class="select sm" value=${open ? t.status : ''} disabled=${!open} onChange=${(e) => setField('status', e.target.value, 'Status')} aria-label="Status">
            ${!open && html`<option value="">${t.status}</option>`}${STATUSES.map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
          <${EM.Field} label="Priority"><select class="select sm" value=${t.priority} disabled=${!open} onChange=${(e) => setField('priority', e.target.value, 'Priority')} aria-label="Priority">
            ${['High', 'Normal', 'Low'].map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
          <${EM.Field} label="Assignee"><select class="select sm" value=${t.assignee || ''} disabled=${!open} onChange=${(e) => setField('assignee', e.target.value, 'Assignee')} aria-label="Assignee">
            <option value="">Unassigned</option>${agents.concat(t.assignee && !agents.includes(t.assignee) ? [t.assignee] : []).map((x) => html`<option value=${x}>${x}${x === me ? ' (you)' : ''}</option>`)}</select></${EM.Field}>
        </div>
        <section class="col gap-10">
          <div class="row between"><h3 class="h3">Conversation</h3><span class="tiny muted">${fmt.plural(t.thread.filter((m) => m.kind !== 'event').length, 'message')}</span></div>
          <div class="card alt" style="max-height:340px;overflow:auto">
            <${Thread} t=${t} /><span ref=${endRef}></span>
          </div>
        </section>
        ${open ? html`<section class="card col gap-10" style="padding:12px" aria-label="Reply">
          <div class="row between wrap gap-8">
            <${EM.Tabs} kind="seg" value=${mode} onChange=${setMode} tabs=${[{ id: 'reply', label: 'Reply to customer', icon: 'reply' }, { id: 'note', label: 'Internal note', icon: 'sticky-note' }]} />
            <${EM.Menu} label="Use saved reply" icon="chevron-down" btnClass="btn btn-secondary btn-sm" width=${280}
              items=${[{ header: 'Saved replies' }].concat(AT.MACROS.map((m) => ({ label: m.label, icon: 'text-quote', onClick: () => { setMode('reply'); setText(AT.fillMacro(m, t)); } })))} />
          </div>
          <textarea class="textarea" style=${mode === 'note' ? 'background:#FFFCF2' : ''} aria-label=${mode === 'note' ? 'Internal note' : 'Reply'} placeholder=${mode === 'note' ? 'Visible to staff only' : 'Write a reply to ' + t.requester.name + ' (' + verb(t.channel) + ')'} value=${text} onInput=${(e) => setText(e.target.value)}></textarea>
          <div class="row between wrap gap-8">
            ${mode === 'reply' ? html`<label class="check-row small"><input type="checkbox" checked=${waitAfter} onChange=${(e) => setWaitAfter(e.target.checked)} />Set to waiting on customer (pauses the SLA)</label>` : html`<span class="tiny muted">Notes are never sent to the customer.</span>`}
            <button type="button" class=${'btn btn-sm ' + (mode === 'note' ? 'btn-dark' : 'btn-primary')} disabled=${!text.trim()} onClick=${send}>${EM.icon(mode === 'note' ? 'sticky-note' : 'send', 16)}${mode === 'note' ? 'Add note' : 'Send reply'}</button>
          </div>
        </section>` : html`${h(EM.Note, { tone: 'ok', title: 'Ticket resolved' }, `${t.resolution || 'Resolved'} · ${AT.when(t.resolvedDate, t.resolvedAt)}${t.csat ? ' · customer rated ' + t.csat + ' of 5' : ''}`)}`}
      </div>
      <div class="modal-ft at-ft" style="justify-content:space-between">
        <div class="row gap-8 wrap">
          <button type="button" class="btn btn-secondary btn-sm" onClick=${call}>${EM.icon('phone', 16)}Masked call</button>
          ${o ? html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => { close(); EM.go('/orders/' + o.id); }}>${EM.icon('package', 16)}Open order</button>` : null}
        </div>
        <div class="row gap-8 wrap">
          ${open ? html`<button type="button" class="btn btn-secondary btn-sm" onClick=${escalate}>${EM.icon('arrow-up-right', 16)}Escalate</button>
            <button type="button" class="btn btn-dark btn-sm" onClick=${closeTicket}>${EM.icon('circle-check', 16)}Close ticket</button>`
          : html`<button type="button" class="btn btn-secondary btn-sm" onClick=${reopen}>${EM.icon('rotate-ccw', 16)}Reopen</button>`}
        </div>
      </div>`;
  }

  function CloseTicket({ id, close }) {
    const [res, setRes] = useState('');
    const [note, setNote] = useState('');
    const [notify, setNotify] = useState(true);
    const submit = () => {
      upd(id, (x, st) => {
        const breached = !!AT.sla(x, EM.nowMins()).breached;
        if (notify) x.thread.push({ id: EM.uid('m'), kind: 'agent', who: st.me.name, at: EM.nowHM(), date: TODAY, text: AT.fillMacro(AT.MACROS.find((m) => m.id === 'close'), x) });
        x.status = 'Resolved'; x.resolution = res; x.resolutionNote = note.trim(); x.resolvedDate = TODAY; x.resolvedAt = EM.nowHM(); x.slaMet = !breached;
        if (!x.assignee) x.assignee = st.me.name;
        addEvent(x, 'Resolved by ' + st.me.name + ' · ' + res); stamp(x);
      });
      AD.log('Closed ticket', id, res + (note.trim() ? ' · ' + note.trim() : ''));
      EM.toast('Ticket closed', { sub: id + ' · ' + res });
      close(true);
    };
    return html`<div class="modal-bd col gap-14">
        <${EM.Field} label="Resolution" required>
          <select class="select" value=${res} onChange=${(e) => setRes(e.target.value)} aria-label="Resolution"><option value="">Choose a resolution</option>${RESOLUTIONS.map((x) => html`<option value=${x}>${x}</option>`)}</select>
        </${EM.Field}>
        <${EM.Field} label="Note for the record" optional><textarea class="textarea" placeholder="What was done?" value=${note} onInput=${(e) => setNote(e.target.value)}></textarea></${EM.Field}>
        <label class="check-row small"><input type="checkbox" checked=${notify} onChange=${(e) => setNotify(e.target.checked)} />Send the closing message to the customer and ask for a rating</label>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-dark" disabled=${!res} onClick=${submit}>Close ticket</button></div>`;
  }

  /* ---------------- create ticket ---------------- */
  function NewTicket({ close }) {
    const s = EM.useStore();
    const [f, setF] = useState({ kind: 'Merchant', merchantId: '', riderId: '', name: '', phone: '', channel: 'Phone', category: 'Order issue', priority: 'Normal', subject: '', orderId: '', message: '', assignee: s.me.name });
    const [touched, setTouched] = useState({});
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e && e.target ? e.target.value : e }));
    const touch = (k) => () => setTouched(Object.assign({}, touched, { [k]: true }));
    const oid = f.orderId.trim().toUpperCase().replace(/^EM-?/, 'EM-');
    const errs = {};
    if (f.kind === 'Merchant' && !f.merchantId) errs.merchantId = 'Choose a merchant';
    if (f.kind === 'Rider' && !f.riderId) errs.riderId = 'Choose a rider';
    if ((f.kind === 'Recipient' || f.kind === 'Customer') && f.name.trim().length < 2) errs.name = 'Enter the person\'s name';
    if ((f.kind === 'Recipient' || f.kind === 'Customer') && !/^[89]\d{7}$/.test(f.phone.replace(/\s/g, ''))) errs.phone = 'Enter an 8-digit mobile number starting with 8 or 9';
    if (f.subject.trim().length < 4) errs.subject = 'Add a short subject (at least 4 characters)';
    if (f.orderId.trim() && !/^EM-\d{6}$/.test(oid)) errs.orderId = 'Order IDs look like EM-482913';
    else if (f.orderId.trim() && !AD.order(oid)) errs.orderId = 'No order ' + oid + ' in the system';
    if (f.message.trim().length < 5) errs.message = 'Describe the issue in a sentence or two';
    const valid = !Object.keys(errs).length;
    const err = (k) => (touched[k] ? errs[k] : null);
    const submit = () => {
      if (!valid) { setTouched({ merchantId: 1, riderId: 1, name: 1, phone: 1, subject: 1, orderId: 1, message: 1 }); return; }
      const st = EM.state();
      const n = Math.max(...st.tickets.map((t) => parseInt(t.id.slice(4), 10))) + 1;
      const id = 'TCK-' + n;
      const m = f.kind === 'Merchant' ? AD.merchant(f.merchantId) : null;
      const rd = f.kind === 'Rider' ? AD.rider(f.riderId) : null;
      const o = f.orderId.trim() ? AD.order(oid) : null;
      const requester = m ? { name: m.contact, kind: 'Merchant', org: m.name, id: m.id } : rd ? { name: rd.name, kind: 'Rider', org: 'Rider ' + rd.id, id: rd.id, phone: rd.phone }
        : { name: f.name.trim(), kind: f.kind, org: f.kind === 'Recipient' ? 'Recipient' : 'Personal account', phone: '+65 ' + f.phone.replace(/\s/g, '').replace(/^(\d{4})(\d{4})$/, '$1 $2') };
      const now = EM.nowMins(); const [fr, rs] = AT.SLA[f.priority];
      const t = { id, subject: f.subject.trim(), category: f.category, channel: f.channel, priority: f.priority, status: 'New', requester, orderId: o ? o.id : null, merchantId: m ? m.id : o ? o.merchantId : null, riderId: rd ? rd.id : o ? o.riderId : null,
        assignee: f.assignee || null, date: TODAY, created: EM.nowHM(), createdAbs: now, updated: EM.nowHM(), updatedDate: TODAY, firstDue: now + fr, resolveDue: now + rs, replied: false, firstReplySecs: null, tags: [],
        thread: [{ id: 'm0', kind: 'customer', who: requester.name, at: EM.nowHM(), date: TODAY, text: f.message.trim() }, { id: 'm1', kind: 'event', at: EM.nowHM(), date: TODAY, text: 'Ticket created by ' + st.me.name + ' from a ' + f.channel.toLowerCase() + ' contact' }] };
      EM.set((x) => { x.tickets.unshift(t); });
      AD.log('Created ticket', id, f.subject.trim() + (o ? ' · ' + o.id : ''));
      EM.toast('Ticket ' + id + ' created', { sub: 'SLA: first reply within ' + AT.span(fr) });
      close(true);
      setTimeout(() => openTicket(id), 60);
    };
    const merchants = s.merchants.slice().sort((a, b) => a.name.localeCompare(b.name));
    const riders = s.riders.slice().sort((a, b) => a.name.localeCompare(b.name));
    return html`<div class="modal-bd col gap-14">
        <div class="field"><span class="label">Who contacted us?</span>
          <${EM.Tabs} kind="seg" block value=${f.kind} onChange=${(v) => setF(Object.assign({}, f, { kind: v }))} tabs=${['Merchant', 'Rider', 'Recipient', 'Customer']} />
        </div>
        ${f.kind === 'Merchant' && html`<${EM.Field} label="Merchant" required error=${err('merchantId')}>
          <select class="select" value=${f.merchantId} onChange=${set('merchantId')} onBlur=${touch('merchantId')}><option value="">Choose a business account</option>${merchants.map((m) => html`<option value=${m.id}>${m.name} · ${m.contact}</option>`)}</select></${EM.Field}>`}
        ${f.kind === 'Rider' && html`<${EM.Field} label="Rider" required error=${err('riderId')}>
          <select class="select" value=${f.riderId} onChange=${set('riderId')} onBlur=${touch('riderId')}><option value="">Choose a rider</option>${riders.map((x) => html`<option value=${x.id}>${x.name} · ${x.id} · ${x.plate}</option>`)}</select></${EM.Field}>`}
        ${(f.kind === 'Recipient' || f.kind === 'Customer') && html`<div class="g-2">
          <${EM.Field} label="Name" required error=${err('name')}><input class=${'input ' + (err('name') ? 'invalid' : '')} value=${f.name} onInput=${set('name')} onBlur=${touch('name')} placeholder="Full name" /></${EM.Field}>
          <${EM.Field} label="Mobile" required error=${err('phone')}><div class="prefix-wrap"><span>+65</span><input inputmode="numeric" maxlength="9" value=${f.phone} onInput=${set('phone')} onBlur=${touch('phone')} placeholder="9123 4567" aria-label="Mobile number" /></div></${EM.Field}>
        </div>`}
        <div class="g-3">
          <${EM.Field} label="Channel"><select class="select" value=${f.channel} onChange=${set('channel')}>${AT.CHANNELS.map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
          <${EM.Field} label="Category"><select class="select" value=${f.category} onChange=${set('category')}>${AT.CATEGORIES.map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
          <${EM.Field} label="Priority"><select class="select" value=${f.priority} onChange=${set('priority')}>${['High', 'Normal', 'Low'].map((x) => html`<option value=${x}>${x} · reply in ${AT.span(AT.SLA[x][0])}</option>`)}</select></${EM.Field}>
        </div>
        <${EM.Field} label="Subject" required error=${err('subject')}><input class=${'input ' + (err('subject') ? 'invalid' : '')} value=${f.subject} onInput=${set('subject')} onBlur=${touch('subject')} placeholder="For example: Goods arrived wet" /></${EM.Field}>
        <div class="g-2">
          <${EM.Field} label="Order ID" optional error=${err('orderId')} hint="Links the ticket to the order timeline"><input class=${'input ' + (err('orderId') ? 'invalid' : '')} value=${f.orderId} onInput=${set('orderId')} onBlur=${touch('orderId')} placeholder="EM-482913" /></${EM.Field}>
          <${EM.Field} label="Assign to"><select class="select" value=${f.assignee} onChange=${set('assignee')}><option value="">Unassigned</option>${AT.agents(s).map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
        </div>
        <${EM.Field} label="What did they say?" required error=${err('message')}><textarea class="textarea" value=${f.message} onInput=${set('message')} onBlur=${touch('message')} placeholder="Summary of the call, chat or email"></textarea></${EM.Field}>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!valid} onClick=${submit}>Create ticket</button></div>`;
  }


  /* ---------------- log a claim (also reached from the order page: /support?order=EM-…) ---------------- */
  const CLAIM_TYPES = ['Damaged goods', 'Missing item', 'Lost item', 'Late delivery', 'Temperature', 'Wrong delivery'];
  function NewClaim({ close, orderId }) {
    const s = EM.useStore();
    const [f, setF] = useState({ orderId: orderId || '', type: 'Damaged goods', issue: '', claimed: '', declared: '', statement: '', filedBy: '' });
    const [touched, setTouched] = useState({});
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    const touch = (k) => () => setTouched(Object.assign({}, touched, { [k]: true }));
    const oid = f.orderId.trim().toUpperCase().replace(/^EM-?/, 'EM-');
    const o = /^EM-\d{6}$/.test(oid) ? AD.order(oid) : null;
    const existing = o && s.claims.find((c) => c.orderId === o.id && AT.claimOpen(c));
    const declared = f.declared !== '' ? Number(f.declared) : o && o.declared ? o.declared : NaN;
    const claimed = Number(f.claimed);
    const errs = {};
    if (!o) errs.orderId = f.orderId.trim() ? 'No order ' + oid + ' in the system' : 'Enter the order ID';
    else if (o.account !== 'Business') errs.orderId = 'Claims are for business accounts. Use a ticket for personal bookings.';
    else if (existing) errs.orderId = existing.id + ' is already open for this order';
    if (f.issue.trim().length < 4) errs.issue = 'Describe the issue in a few words';
    if (!(declared > 0)) errs.declared = 'Enter the declared value';
    if (!(claimed > 0)) errs.claimed = 'Enter the amount claimed';
    else if (declared > 0 && claimed > declared) errs.claimed = 'Cannot be more than the declared value of ' + fmt.money(declared);
    if (f.statement.trim().length < 10) errs.statement = 'Add the merchant\'s statement';
    const valid = !Object.keys(errs).length;
    const err = (k) => (touched[k] ? errs[k] : null);
    const save = () => {
      const st = EM.state();
      const id = 'CLM-' + (Math.max(...st.claims.map((c) => parseInt(c.id.slice(4), 10))) + 1);
      const by = f.filedBy.trim() || o.bookedBy;
      const c = { id, orderId: o.id, orderDate: o.date, orderAt: o.created, merchantId: o.merchantId, merchant: o.merchant, riderId: o.riderId, vehicle: o.vehicle, type: f.type, issue: f.issue.trim(), claimed: EM.round2(claimed), declared: EM.round2(declared),
        items: o.items || 'Goods', qty: 1, route: o.pickup.name + ' → ' + o.stops.map((x) => x.name).join(', '), filedDate: TODAY, filedAt: EM.nowHM(), filedBy: by, decideBy: EM.addDays(TODAY, 6), status: 'Submitted', assignee: st.me.name,
        statement: f.statement.trim(), notes: [], decision: null, riderStatement: null,
        activity: [{ date: TODAY, at: EM.nowHM(), who: st.me.name, text: 'Logged the claim for ' + by + ' (' + o.merchant + ')' }, { date: TODAY, at: EM.nowHM(), who: 'System', text: 'Attached pickup and drop-off photos, GPS, signature and chat from ' + o.id }] };
      EM.set((x) => { x.claims.unshift(c); const ord = x.orders.find((y) => y.id === o.id); if (ord) ord.events = (ord.events || []).concat([[EM.nowHM(), 'Claim ' + id + ' opened: ' + c.issue]]); });
      AD.log('Opened claim', id, o.id + ' · ' + c.issue + ' · ' + fmt.money(c.claimed));
      EM.toast('Claim ' + id + ' opened', { sub: 'Decide by ' + fmt.date(c.decideBy) });
      close(true);
      EM.go('/support/claims/' + id);
    };
    return html`<div class="modal-bd col gap-14">
        <div class="g-2">
          <${EM.Field} label="Order ID" required error=${err('orderId') || (f.orderId && o ? null : null)} hint=${o ? o.merchant + ' · ' + fmt.dayShort(o.date) + ' ' + o.created + ' · ' + o.status : 'For example EM-481776'}>
            <input class=${'input ' + (err('orderId') ? 'invalid' : '')} value=${f.orderId} onInput=${set('orderId')} onBlur=${touch('orderId')} placeholder="EM-482913" /></${EM.Field}>
          <${EM.Field} label="Claim type"><select class="select" value=${f.type} onChange=${set('type')}>${CLAIM_TYPES.map((x) => html`<option value=${x}>${x}</option>`)}</select></${EM.Field}>
        </div>
        <${EM.Field} label="Issue" required error=${err('issue')}><input class=${'input ' + (err('issue') ? 'invalid' : '')} value=${f.issue} onInput=${set('issue')} onBlur=${touch('issue')} placeholder="For example: 2 cartons crushed" /></${EM.Field}>
        <div class="g-3">
          <${EM.Field} label="Amount claimed" required error=${err('claimed')}><div class="prefix-wrap"><span>S$</span><input inputmode="decimal" aria-label="Amount claimed" value=${f.claimed} onInput=${(e) => setF(Object.assign({}, f, { claimed: e.target.value.replace(/[^\d.]/g, '') }))} onBlur=${touch('claimed')} /></div></${EM.Field}>
          <${EM.Field} label="Declared value" required error=${err('declared')} hint=${o && o.declared && f.declared === '' ? 'From the booking' : null}><div class="prefix-wrap"><span>S$</span><input inputmode="decimal" aria-label="Declared value" value=${f.declared !== '' ? f.declared : o && o.declared ? String(o.declared) : ''} onInput=${(e) => setF(Object.assign({}, f, { declared: e.target.value.replace(/[^\d.]/g, '') }))} onBlur=${touch('declared')} /></div></${EM.Field}>
          <${EM.Field} label="Filed by" optional><input class="input" value=${f.filedBy} onInput=${set('filedBy')} placeholder=${o ? o.bookedBy : 'Merchant contact'} /></${EM.Field}>
        </div>
        <${EM.Field} label="Merchant statement" required error=${err('statement')}><textarea class="textarea" value=${f.statement} onInput=${set('statement')} onBlur=${touch('statement')} placeholder="What happened, in their words"></textarea></${EM.Field}>
        <span class="tiny muted">Photos, GPS, signature and chat are attached from the order automatically. The decision is due within 6 days.</span>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!valid} onClick=${save}>Open claim</button></div>`;
  }
  const newClaim = (orderId) => EM.modal({ title: 'Log a claim', sub: 'Damage, loss or late delivery on a business order', size: 'lg', render: (close) => h(NewClaim, { close, orderId }) });

  /* ---------------- page ---------------- */
  function Support({ query }) {
    const s = EM.useStore();
    EM.useNow(1000);
    const [tab, setTab] = useState(query.tab === 'claims' ? 'claims' : 'tickets');
    const [queue, setQueue] = useState({ v: query.queue || 'open', n: 0 });
    const [cq, setCq] = useState({ v: query.claims || 'open', n: 0 });
    useEffect(() => { if (query.ticket) setTimeout(() => openTicket(query.ticket), 80); }, [query.ticket]);
    useEffect(() => { if (query.tab) setTab(query.tab === 'claims' ? 'claims' : 'tickets'); }, [query.tab]);
    useEffect(() => { if (query.order) { setTab('claims'); setTimeout(() => newClaim(query.order), 80); } }, [query.order]);
    const now = EM.nowMins();
    const me = s.me.name;
    const tickets = s.tickets;
    const open = tickets.filter(AT.ticketOpen);
    const breaching = open.filter((t) => AT.sla(t, now).breached);
    const frs = tickets.filter((t) => t.firstReplySecs).map((t) => t.firstReplySecs).sort((a, b) => a - b);
    const median = frs.length ? frs[Math.floor(frs.length / 2)] : 0;
    const rated = tickets.filter((t) => t.csat);
    const csat = rated.length ? EM.sum(rated, (t) => t.csat) / rated.length : 0;
    const claimsOpen = s.claims.filter(AT.claimOpen);
    const dueWeek = claimsOpen.filter((c) => c.decideBy <= AT.WEEK_END).sort((a, b) => a.decideBy.localeCompare(b.decideBy));
    const limit = AT.myLimit();

    const bulkAssign = async (rows, clear) => {
      const v = await EM.confirm({ title: 'Assign ' + fmt.plural(rows.length, 'ticket'), input: { label: 'Assign to', type: 'select', options: AT.agents(s) }, confirmLabel: 'Assign' });
      if (!v) return;
      EM.set((st) => rows.forEach((r) => { const t = st.tickets.find((x) => x.id === r.id); if (t) { t.assignee = v; stamp(t); addEvent(t, 'Assigned to ' + v + ' by ' + me); } }));
      AD.log('Assigned tickets', fmt.plural(rows.length, 'ticket'), 'To ' + v + ' · ' + rows.map((r) => r.id).join(', '));
      EM.toast(fmt.plural(rows.length, 'ticket') + ' assigned', { sub: 'To ' + v }); clear();
    };
    const bulkPriority = async (rows, clear) => {
      const v = await EM.confirm({ title: 'Change priority', message: fmt.plural(rows.length, 'ticket') + ' selected.', input: { label: 'Priority', type: 'select', options: ['High', 'Normal', 'Low'] }, confirmLabel: 'Apply' });
      if (!v) return;
      EM.set((st) => rows.forEach((r) => { const t = st.tickets.find((x) => x.id === r.id); if (t) { t.priority = v; stamp(t); addEvent(t, 'Priority set to ' + v + ' by ' + me); } }));
      AD.log('Changed ticket priority', fmt.plural(rows.length, 'ticket'), v + ' · ' + rows.map((r) => r.id).join(', '));
      EM.toast('Priority updated', { sub: fmt.plural(rows.length, 'ticket') + ' set to ' + v }); clear();
    };
    const bulkClose = async (rows, clear) => {
      const live = rows.filter(AT.ticketOpen);
      if (!live.length) { EM.toast('Those tickets are already resolved', { tone: 'info' }); return; }
      const v = await EM.confirm({ title: 'Close ' + fmt.plural(live.length, 'ticket'), message: 'Each customer gets the closing message and a rating request.', input: { label: 'Resolution', type: 'select', options: RESOLUTIONS }, confirmLabel: 'Close tickets', confirmKind: 'dark' });
      if (!v) return;
      EM.set((st) => live.forEach((r) => { const t = st.tickets.find((x) => x.id === r.id); if (t) { const br = !!AT.sla(t, EM.nowMins()).breached; t.status = 'Resolved'; t.resolution = v; t.resolvedDate = TODAY; t.resolvedAt = EM.nowHM(); t.slaMet = !br; if (!t.assignee) t.assignee = me; addEvent(t, 'Resolved by ' + me + ' · ' + v); stamp(t); } }));
      AD.log('Closed tickets', fmt.plural(live.length, 'ticket'), v + ' · ' + live.map((r) => r.id).join(', '));
      EM.toast(fmt.plural(live.length, 'ticket') + ' closed', { sub: v }); clear();
    };
    const exportCsv = () => AT.csv('tickets-' + TODAY + '.csv', ['Ticket', 'Subject', 'Category', 'Channel', 'Priority', 'Status', 'SLA', 'Requester', 'Organisation', 'Order', 'Assignee', 'Created', 'Updated'],
      tickets.map((t) => [t.id, t.subject, t.category, t.channel, t.priority, t.status, AT.sla(t, now).label, t.requester.name, t.requester.org || '', t.orderId || '', t.assignee || 'Unassigned', t.date + ' ' + t.created, t.updatedDate + ' ' + t.updated]));
    const newTicket = () => EM.modal({ title: 'New ticket', sub: 'Log a call, email or walk-in so it gets an SLA timer', size: 'lg', render: (close) => h(NewTicket, { close }) });

    const linked = (t) => {
      if (t.orderId) return html`<div class="col" style="min-width:0"><${AT.OrderRef} id=${t.orderId} /><span class="tiny muted ellipsis" style="max-width:190px">${t.requester.kind === 'Merchant' ? t.requester.org : t.requester.name + ' · ' + t.requester.kind.toLowerCase()}</span></div>`;
      if (t.requester.kind === 'Rider') return html`<div class="col"><a class="at-link" href=${'#/riders/' + t.requester.id}>Rider ${t.requester.id}</a><span class="tiny muted ellipsis" style="max-width:190px">${(t.tags && t.tags[0]) || t.requester.name}</span></div>`;
      if (t.requester.kind === 'Merchant') { const [org, role] = String(t.requester.org).split(' · '); return html`<div class="col"><${AT.MerchantRef} id=${t.requester.id} name=${org} /><span class="tiny muted ellipsis" style="max-width:190px">${t.requester.name}${role ? ' · ' + role : ''}</span></div>`; }
      return html`<div class="col"><span class="strong small">${t.requester.name}</span><span class="tiny muted">${t.requester.org}</span></div>`;
    };
    const ticketCols = [
      { key: 'id', label: 'ID', render: (t) => html`<div class="col"><span class="ref">${t.id}</span><span class="tiny muted">${AT.when(t.date, t.created)}</span></div>`, sortValue: (t) => t.createdAbs },
      { key: 'subject', label: 'Subject', render: (t) => html`<div class="col" style="min-width:160px"><span class="small strong">${t.subject}</span><span class="tiny muted row gap-4">${EM.icon(AT.CHANNEL_ICON[t.channel], 12)}${t.channel} · ${t.category}</span></div>` },
      { key: 'linked', label: 'Linked to', sort: false, render: linked },
      { key: 'priority', label: 'Priority', render: (t) => h(EM.Pill, { tone: AT.PRIO_TONE[t.priority] }, t.priority), sortValue: (t) => PRIO_RANK[t.priority] },
      { key: 'sla', label: 'SLA timer', render: (t) => { const x = AT.sla(t, now); return h(EM.Pill, { tone: x.tone, live: !x.breached && x.left != null && x.left < 10 }, x.label); }, sortValue: (t) => AT.sla(t, now).sort },
      { key: 'status', label: 'Status', render: (t) => h(EM.Pill, { tone: AT.TICKET_TONE[t.status] }, t.status) },
      { key: 'assignee', label: 'Assignee', render: (t) => h(AT.Person, { name: t.assignee, size: 26 }), sortValue: (t) => t.assignee || 'zz' },
      { key: 'updated', label: 'Updated', num: true, render: (t) => html`<span class="tnum">${AT.when(t.updatedDate, t.updated)}</span>`, sortValue: (t) => AT.absMins(t.updatedDate, t.updated) },
    ];
    const queueMatch = (t, v) => {
      if (v === 'closed') return !AT.ticketOpen(t);
      if (!AT.ticketOpen(t)) return false;
      if (v === 'unassigned') return !t.assignee;
      if (v === 'breach') return !!AT.sla(t, now).breached;
      if (v === 'mine') return t.assignee === me;
      if (v === 'waiting') return t.status === 'Waiting on customer';
      return true;
    };
    const assignees = Array.from(new Set(tickets.map((t) => t.assignee).filter(Boolean))).sort();
    const byChannel = AT.CHANNELS.map((c) => ({ label: c, value: open.filter((t) => t.channel === c).length }));

    const claimCols = [
      { key: 'id', label: 'Claim', render: (c) => html`<div class="col"><a class="ref nowrap" href=${'#/support/claims/' + c.id}>${c.id}</a><span class="tiny muted nowrap">${c.orderId}</span></div>` },
      { key: 'merchant', label: 'Merchant', render: (c) => html`<div style="min-width:120px">${h(AT.MerchantRef, { id: c.merchantId, name: c.merchant.replace(/ Pte Ltd$/, '') })}</div>` },
      { key: 'issue', label: 'Issue', render: (c) => html`<div class="col" style="min-width:170px"><span class="small">“${c.issue}”</span><span class="tiny muted">${c.type} · filed ${fmt.dateShort(c.filedDate)}</span></div>`, sortValue: (c) => c.filedDate + c.filedAt },
      { key: 'claimed', label: 'Claimed', num: true, render: (c) => html`<div class="col" style="align-items:flex-end"><b class="tnum">${fmt.money(c.claimed)}</b>${AT.claimOpen(c) && c.claimed > limit ? html`<span class="tiny muted">Goes to Support lead</span>` : c.decision && c.decision.amount ? html`<span class="tiny t-ok">Paid ${fmt.money(c.decision.amount)}</span>` : null}</div>` },
      { key: 'status', label: 'Stage', render: (c) => h(EM.Pill, { tone: AT.CLAIM_TONE[c.status] }, c.status) },
      { key: 'assignee', label: 'Owner', render: (c) => h(AT.Person, { name: c.assignee, size: 24 }), sortValue: (c) => c.assignee || 'zz' },
      { key: 'decideBy', label: 'Decide by', render: (c) => { const d = AT.daysLeft(c.decideBy); return html`<div class="col"><span class="small strong nowrap">${fmt.dayShort(c.decideBy)}</span>${AT.claimOpen(c) ? html`<span class=${'tiny nowrap ' + (d <= 1 ? 't-danger strong' : d <= 3 ? 't-warn strong' : 'muted')}>${d < 0 ? 'Overdue' : d === 0 ? 'Today' : fmt.plural(d, 'day') + ' left'}</span>` : html`<span class="tiny muted">Decided</span>`}</div>`; } },
    ];
    const claimMatch = (c, v) => (v === 'all' ? true : v === 'open' ? AT.claimOpen(c) : v === 'week' ? AT.claimOpen(c) && c.decideBy <= AT.WEEK_END : v === 'limit' ? AT.claimOpen(c) && c.claimed > limit : v === 'mine' ? AT.claimOpen(c) && c.assignee === me : !AT.claimOpen(c));

    return html`<${AD.Shell} active="support">
      <${EM.PageHeader} eyebrow="Support" title="Support and claims" sub=${'Tickets linked to orders, merchants and riders · SLA timers live as of ' + EM.nowHM()}
        actions=${html`<button type="button" class="btn btn-secondary" onClick=${exportCsv}>${EM.icon('download', 18)}Export CSV</button>
          <a class="btn btn-secondary" href="#/support/claims/CLM-10293">Claim CLM-10293 ${EM.icon('arrow-right', 16)}</a>
          <button type="button" class="btn btn-primary" onClick=${newTicket}>${EM.icon('plus', 18)}New ticket</button>`} />

      <section aria-label="Support figures" class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(140px,100%),1fr))">
        <${EM.Kpi} label="Open tickets" value=${open.length} sub=${open.filter((t) => !t.assignee).length + ' unassigned · ' + open.filter((t) => t.assignee === me).length + ' mine'} onClick=${() => { setTab('tickets'); setQueue({ v: 'open', n: queue.n + 1 }); }} />
        <${EM.Kpi} label="Breaching SLA" value=${breaching.length} sub=${breaching.length ? 'Act now · oldest ' + AT.sla(breaching.slice().sort((a, b) => AT.sla(a, now).sort - AT.sla(b, now).sort)[0], now).label.toLowerCase() : 'All tickets within target'} onClick=${() => { setTab('tickets'); setQueue({ v: 'breach', n: queue.n + 1 }); }} />
        <${EM.Kpi} label="First reply" value=${fmt.ms(median)} sub="Median, last 7 days · target 30 min" />
        <${EM.Kpi} label="CSAT" value=${csat.toFixed(1) + ' / 5'} sub=${'Last 7 days · ' + fmt.plural(rated.length, 'rating')} />
        <${EM.Kpi} label="Open claims" value=${claimsOpen.length} sub=${fmt.money(EM.sum(claimsOpen, (c) => c.claimed)) + ' claimed in total'} onClick=${() => { setTab('claims'); setCq({ v: 'open', n: cq.n + 1 }); }} />
        <${EM.Kpi} label="Decisions due this week" value=${dueWeek.length} sub=${dueWeek.length ? 'Next: ' + dueWeek[0].id + ' · ' + fmt.dayShort(dueWeek[0].decideBy) : 'Nothing due by Sun 15 Nov'} onClick=${() => { setTab('claims'); setCq({ v: 'week', n: cq.n + 1 }); }} />
      </section>

      <${EM.Tabs} value=${tab} onChange=${setTab} tabs=${[{ id: 'tickets', label: 'Tickets', count: open.length, icon: 'inbox' }, { id: 'claims', label: 'Claims', count: claimsOpen.length, icon: 'shield-check' }]} />

      ${tab === 'tickets' ? html`
        <${EM.DataTable} key=${'tq-' + queue.v + queue.n} title="Tickets" sub=${'Sorted by SLA · live as of ' + EM.nowHM() + ' · select a row to open it'}
          rows=${tickets} columns=${ticketCols} pageSize=${10} selectable=${true} initialSort=${{ key: 'sla', dir: 'asc' }} onRowClick=${(t) => openTicket(t.id)}
          search=${{ placeholder: 'Search ID, subject, order or person', keys: ['id', 'subject', 'orderId', 'requester.name', 'requester.org', 'assignee', 'category'] }}
          tabs=${{ value: queue.v, options: [{ value: 'open', label: 'All open' }, { value: 'unassigned', label: 'Unassigned' }, { value: 'breach', label: 'Breaching SLA' }, { value: 'mine', label: 'Mine' }, { value: 'waiting', label: 'Waiting on customer' }, { value: 'closed', label: 'Resolved' }], match: queueMatch }}
          filters=${[
            { key: 'channel', label: 'Channel', options: AT.CHANNELS },
            { key: 'category', label: 'Category', all: 'All types', options: AT.CATEGORIES },
            { key: 'priority', label: 'Priority', options: ['High', 'Normal', 'Low'] },
            { key: 'status', label: 'Status', options: ['New', 'Open', 'Waiting on customer', 'Escalated', 'Resolved', 'Closed'] },
            { key: 'assignee', label: 'Assignee', options: [{ value: '__none', label: 'Unassigned' }].concat(assignees), match: (t, v) => (v === '__none' ? !t.assignee : t.assignee === v) },
            { key: 'linked', label: 'Linked to', all: 'Linked to anything', options: ['Order', 'Merchant', 'Rider'], match: (t, v) => (v === 'Order' ? !!t.orderId : v === 'Merchant' ? !!t.merchantId || t.requester.kind === 'Merchant' : !!t.riderId || t.requester.kind === 'Rider') },
          ]}
          bulkActions=${[{ label: 'Assign to…', icon: 'user-plus', onClick: bulkAssign }, { label: 'Set priority', icon: 'flag', onClick: bulkPriority }, { label: 'Close', icon: 'circle-check', onClick: bulkClose }]} />

        <div class="row-t wrap gap-24" style="align-items:stretch">
          <section class="card col gap-12" style="flex:1 1 320px">
            <div class="card-hd"><h2 class="h2">Claims due soon</h2><span class="tiny muted">${dueWeek.length} this week</span></div>
            ${dueWeek.length === 0 ? h(EM.Empty, { icon: 'check-check', title: 'No decisions due this week' }) : dueWeek.map((c) => html`<a key=${c.id} class="list-row" href=${'#/support/claims/' + c.id} style="align-items:flex-start">
              <div class="grow col gap-2"><span class="row gap-8"><b class="ref">${c.id}</b>${h(EM.Pill, { tone: AT.CLAIM_TONE[c.status] }, c.status)}</span>
                <span class="tiny muted">${c.orderId} · ${c.merchant.replace(/ Pte Ltd$/, '')} · “${c.issue}”</span></div>
              <div class="col" style="align-items:flex-end"><b class="price">${fmt.money(c.claimed)}</b><span class="tiny t-warn strong">Decide by ${fmt.dayShort(c.decideBy)}</span></div></a>`)}
            <button type="button" class="btn btn-secondary btn-sm" onClick=${() => { setTab('claims'); setCq({ v: 'week', n: cq.n + 1 }); }}>All claims due this week</button>
          </section>
          <section class="card col gap-12" style="flex:1 1 280px">
            <h2 class="h2">SLA targets</h2>
            <div class="table-wrap"><table class="table compact"><thead><tr><th>Priority</th><th class="num">First reply</th><th class="num">Resolve</th></tr></thead>
              <tbody>${['High', 'Normal', 'Low'].map((p) => html`<tr key=${p}><td class="strong">${p}</td><td class="num">${AT.span(AT.SLA[p][0])}</td><td class="num">${AT.span(AT.SLA[p][1])}</td></tr>`)}</tbody></table></div>
            <span class="tiny muted">Timers pause while we wait for the customer to reply.</span>
          </section>
          <section class="card col gap-12" style="flex:1 1 260px">
            <div class="card-hd"><h2 class="h2">Open by channel</h2><span class="tiny muted">${open.length} open</span></div>
            ${h(EM.HBars, { data: byChannel })}
            <span class="tiny muted">Phone tickets are logged by agents with a call summary.</span>
          </section>
        </div>` : html`
        <${EM.DataTable} key=${'cq-' + cq.v + cq.n} title="Claims" sub="Damage, loss and late-delivery claims from merchants · select a claim to decide it" headerRight=${html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => newClaim('')}>${EM.icon('plus', 16)}Log a claim</button>`}
          rows=${s.claims} columns=${claimCols} pageSize=${10} initialSort=${{ key: 'decideBy', dir: 'asc' }} onRowClick=${(c) => EM.go('/support/claims/' + c.id)}
          search=${{ placeholder: 'Search claim, order or merchant', keys: ['id', 'orderId', 'merchant', 'issue', 'type', 'assignee'] }}
          tabs=${{ value: cq.v, options: [{ value: 'open', label: 'All open' }, { value: 'week', label: 'Due this week' }, { value: 'limit', label: 'Above my limit' }, { value: 'mine', label: 'Mine' }, { value: 'decided', label: 'Decided' }, { value: 'all', label: 'All' }], match: claimMatch }}
          filters=${[{ key: 'type', label: 'Type', all: 'All claim types', options: Array.from(new Set(s.claims.map((c) => c.type))) }, { key: 'status', label: 'Stage', all: 'All stages', options: ['Submitted', 'Evidence review', 'In review', 'Decision', 'Approved', 'Partially approved', 'Rejected', 'Paid'] }]} />
        <section class="card col gap-16">
          <div class="card-hd"><h2 class="h2">How claims move</h2><span class="tiny muted">Submitted → Evidence review → Decision → Payout</span></div>
          <ol class="at-steps">
            ${[['1 · Submitted', 'Photos, GPS, chat and signature attached automatically'], ['2 · Evidence review', 'Within 3 days of filing'], ['3 · Decision', 'Within 6 days · needs the right approval limit'], ['4 · Payout', 'Credit note or refund within 5 working days']].map(([a, b]) => html`<li key=${a} class="done"><b>${a}</b><span class="muted">${b}</span></li>`)}
          </ol>
          <div class="row wrap gap-24 summary" style="flex-direction:row;align-items:center"><b class="small">Approval limits</b><span class="small">Ops manager up to S$200</span><span class="small">Support lead up to S$1,000</span><span class="small">Above S$1,000 needs Finance</span><span class="grow"></span><span class="tiny muted">Your limit: ${fmt.money(limit, { dp: 0 })} (${s.me.role})</span></div>
        </section>`}
    </${AD.Shell}>`;
  }

  EM.screen('/support', Support, { code: 'C01', title: 'Support and claims', flow: 'trust' });
})();
