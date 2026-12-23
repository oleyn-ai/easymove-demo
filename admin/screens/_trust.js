/* admin area helpers (_trust.js) — support, claims, risk, compliance, staff & audit, merchant invoices.
   Seeds: tickets, claims, fraudCases, riskRules, riskStats, compliance, merchantInvoices, roles, auditArchive.
   Helpers live on window.AT and are used by C01–C05 and F04. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h } = EM;
  const fmt = EM.fmt;
  const AT = (window.AT = window.AT || {});
  const TODAY = EM.TODAY;
  const YDAY = EM.addDays(TODAY, -1);
  const NOW = 9 * 60 + 48;

  /* ------------------------------------------------------------------ styles for this area */
  const CSS = `
.at-link{color:var(--ink);font-weight:600}
.at-link:hover{color:var(--red-deep);text-decoration:underline}
.at-thread{display:flex;flex-direction:column;gap:14px}
.at-msg{display:flex;gap:10px;align-items:flex-start;max-width:90%}
.at-msg.me{align-self:flex-end;flex-direction:row-reverse}
.at-bub{background:var(--paper-alt);border-radius:12px;padding:10px 12px;font-size:13.5px;line-height:20px;min-width:0;white-space:pre-wrap;overflow-wrap:anywhere}
.at-msg.me .at-bub{background:var(--info-bg)}
.at-msg.note .at-bub{background:#FFF8E6;border:1px dashed #E3BE6A}
.at-meta{font-size:12px;line-height:16px;color:var(--ink-soft);margin-bottom:3px;white-space:normal}
.at-sys{align-self:center;font-size:12px;color:var(--ink-soft);display:flex;align-items:center;gap:6px;text-align:center}
.at-steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(170px,100%),1fr));gap:16px;list-style:none;margin:0;padding:0}
.at-steps li{border-top:4px solid var(--line);padding-top:10px;display:flex;flex-direction:column;gap:2px;font-size:13px}
.at-steps li.done,.at-steps li.cur{border-top-color:var(--red)}
.at-steps li b{font-size:14px}
.at-tile{background:var(--paper-alt);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:4px;min-width:0}
.at-tile.line{background:#fff;border:1.5px solid var(--ink)}
.at-tile .tl{font-size:12px;font-weight:600;color:var(--ink-soft)}
.at-quote{border-left:3px solid var(--line);padding:4px 0 4px 14px;margin:0}
.at-score{display:flex;align-items:center;gap:8px;min-width:110px}
.at-score .bar{flex:1;height:6px;border-radius:999px;background:var(--neutral-bg);overflow:hidden;min-width:40px}
.at-score .bar>span{display:block;height:100%;border-radius:999px}
.at-paper{background:#fff;border:1px solid var(--line);border-radius:12px;padding:28px;box-shadow:0 1px 2px rgba(0,0,0,.04)}
.at-bare>.card{border:0;border-radius:0}
.at-dl{display:grid;grid-template-columns:auto 1fr;gap:6px 16px;font-size:13px;line-height:18px;margin:0}
.at-dl dt{color:var(--ink-soft)}
.at-dl dd{margin:0;font-weight:500;min-width:0;overflow-wrap:anywhere}
.at-lvl{border:0;background:none;padding:4px 8px;border-radius:6px;font-size:13px;cursor:pointer;color:var(--ink);font-family:inherit;min-width:44px;text-align:left}
.at-lvl:hover{background:var(--paper-alt)}
.at-lvl.Full{font-weight:700}.at-lvl.Edit{font-weight:600}.at-lvl.Draft{font-weight:600;color:var(--warn)}.at-lvl.View{color:var(--ink-soft)}.at-lvl.None{color:var(--ink-faint)}
.at-lvl.pending,.at-chk.pending{box-shadow:inset 0 0 0 1.5px #D08A00;background:var(--warn-bg)}
.at-chk{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:8px}
.at-mx th{font-size:11.5px;white-space:normal;line-height:14px;vertical-align:bottom;min-width:52px}
.at-mx td{height:44px}
.table.at-mx th,.table.at-mx td{padding-left:6px;padding-right:6px}
.table.at-mx th:first-child,.table.at-mx td:first-child{padding-left:16px}
.at-hl{animation:at-hl 1.8s ease-out}
@keyframes at-hl{0%{box-shadow:0 0 0 3px var(--red)}100%{box-shadow:0 0 0 0 rgba(235,33,39,0)}}
.at-dot{width:10px;height:10px;border-radius:999px;flex:none;display:inline-block}
.at-dun{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.at-dun li{display:flex;gap:12px;position:relative;padding-bottom:14px}
.at-dun li:last-child{padding-bottom:0}
.at-dun li:not(:last-child)::before{content:"";position:absolute;left:6px;top:16px;bottom:0;width:2px;background:var(--line)}
.at-dun .d{width:14px;height:14px;border-radius:999px;border:2px solid #BDBDBD;background:#fff;flex:none;margin-top:2px;position:relative;z-index:1}
.at-dun .d.done{background:var(--ok);border-color:var(--ok)}
.at-dun .d.next{border-color:var(--info);box-shadow:0 0 0 3px var(--info-bg)}
.at-dun .d.bad{border-color:var(--red-deep)}
.at-node{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:#fff;min-width:0}
.at-edge{font-size:11.5px;color:var(--ink-soft);padding:2px 0 2px 22px;border-left:2px dashed var(--line);margin-left:18px}
.at-cal{display:grid;grid-template-columns:64px 1fr auto;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line-soft)}
.at-cal:last-child{border-bottom:0}
.at-cal .day{display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:10px;background:var(--paper-alt);height:52px;font-size:11px;font-weight:600;color:var(--ink-soft)}
.at-cal .day b{font-family:var(--sora);font-size:18px;line-height:22px;color:var(--ink)}
.at-seg10{display:flex;gap:3px}
.at-seg10>span{flex:1;height:5px;border-radius:999px;background:rgba(138,83,0,.18)}
.at-seg10>span.on{background:#8A5300}
.at-ico{width:36px;height:36px;border-radius:10px;display:flex;align-items:center;justify-content:center;flex:none;background:var(--paper-alt);color:var(--ink-soft)}
.at-ico.ok{background:var(--ok-bg);color:var(--ok)}.at-ico.warn{background:var(--warn-bg);color:var(--warn)}.at-ico.red{background:var(--red-tint);color:var(--red-deep)}.at-ico.info{background:var(--info-bg);color:var(--info)}
/* the kit's floating Screens dock sits over the bottom-right of drawers: keep drawer actions clear of it */
.drawer .at-ft{padding-right:150px}
.drawer .at-bd{padding-bottom:76px}
.at-sec-hd{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
`;
  if (!document.getElementById('at-css')) { const st = document.createElement('style'); st.id = 'at-css'; st.textContent = CSS; document.head.appendChild(st); }

  /* ------------------------------------------------------------------ small helpers */
  AT.pad = (n, w = 4) => String(n).padStart(w, '0');
  AT.dur = (m) => {
    m = Math.max(0, Math.round(m));
    if (m < 60) return m + ' m';
    const d = Math.floor(m / 1440), hh = Math.floor((m % 1440) / 60), mm = m % 60;
    return d ? `${d} d ${hh} h` : `${hh} h ${String(mm).padStart(2, '0')} m`;
  };
  AT.span = (m) => (m < 60 ? m + ' min' : m < 1440 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' days');
  AT.when = (date, at) => (!date || date === TODAY ? at || 'Today' : date === YDAY ? 'Yesterday' + (at ? ' ' + at : '') : fmt.dayShort(date) + (at ? ' ' + at : ''));
  AT.daysLeft = (iso) => EM.daysBetween(TODAY, iso);
  AT.first = (name) => String(name || '').replace(/^Dr /, '').split(' ')[0];
  AT.absMins = (date, hm) => fmt.toMins(hm) - 1440 * EM.daysBetween(date, TODAY);
  AT.roleOf = (name) => { const x = (EM.state().staff || []).find((y) => y.name === name); return x ? x.role : ''; };
  AT.agents = (s) => s.staff.filter((x) => x.status === 'Active' && ['Support', 'Operations'].includes(x.team)).map((x) => x.name);
  AT.activeStaff = (s) => s.staff.filter((x) => x.status === 'Active').map((x) => x.name);

  /* audit entries written as someone other than the signed-in user (e.g. a second approver in the demo) */
  AT.logAs = (actor, action, target, detail) => EM.set((s) => { s.audit.unshift({ id: 'AU-' + (90413 + s.audit.length), at: EM.nowHM(), date: TODAY, actor, action, target, detail: detail || '' }); });

  /* links to other areas: only link when the record exists in this mockup */
  AT.OrderRef = ({ id, cls }) => {
    if (!id) return html`<span class="muted">—</span>`;
    const exists = window.AD && window.AD.order(id);
    return exists ? html`<a class=${'ref at-link ' + (cls || '')} href=${'#/orders/' + id}>${id}</a>` : html`<span class=${'ref ' + (cls || '')}>${id}</span>`;
  };
  AT.RiderRef = ({ id, name }) => {
    const x = id && window.AD && window.AD.rider(id);
    if (!x) return html`<span>${name || id || '—'}</span>`;
    return html`<a class="at-link" href=${'#/riders/' + x.id}>${name || x.name}</a>`;
  };
  AT.MerchantRef = ({ id, name }) => {
    const m = id && window.AD && window.AD.merchant(id);
    if (!m) return html`<span>${name || '—'}</span>`;
    return html`<a class="at-link" href=${'#/merchants/' + m.id}>${name || m.name}</a>`;
  };
  AT.Person = ({ name, sub, size = 28, empty = 'Unassigned' }) => html`<span class="row gap-8" style="min-width:0">
    ${name ? h(EM.Avatar, { name, size }) : html`<span class="avatar" style=${`width:${size}px;height:${size}px;border-style:dashed`} aria-hidden="true"></span>`}
    <span class="col" style="min-width:0"><span class=${'small nowrap ' + (name ? 'strong' : 'muted')}>${name || empty}</span>${sub && html`<span class="tiny muted ellipsis">${sub}</span>`}</span></span>`;
  AT.Score = ({ v }) => {
    const col = v >= 80 ? 'var(--red-deep)' : v >= 50 ? '#D08A00' : '#9E9E9E';
    return html`<span class="at-score" title=${'Risk score ' + v + ' of 100'}><b class="sora tnum" style="min-width:22px">${v}</b><span class="bar" aria-hidden="true"><span style=${`width:${v}%;background:${col}`}></span></span></span>`;
  };
  AT.level = (v) => (v >= 80 ? 'High' : v >= 50 ? 'Medium' : 'Low');
  AT.LEVEL_TONE = { High: 'danger', Medium: 'warn', Low: 'neutral' };

  /* downloads */
  AT.csv = (filename, header, rows) => {
    const esc = (v) => { const t = v == null ? '' : String(v); return /[",\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    const text = [header].concat(rows).map((r) => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename; a.style.display = 'none';
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
    EM.toast('Downloading ' + filename, { icon: 'download', sub: fmt.plural(rows.length, 'row') + ' · CSV' });
  };
  AT.fakeDownload = (name, sub) => EM.toast('Downloading ' + name, { icon: 'download', sub: sub || 'Generated just now' });
  AT.copy = (text, what) => { try { navigator.clipboard && navigator.clipboard.writeText(text); } catch (e) { /* ignore */ } EM.toast('Copied ' + (what || text), { tone: 'info', icon: 'copy' }); };
  AT.flash = (id) => { const el = document.getElementById(id); if (!el) return; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); el.classList.remove('at-hl'); void el.offsetWidth; el.classList.add('at-hl'); };

  /* ------------------------------------------------------------------ support tickets */
  AT.SLA = { High: [5, 240], Normal: [30, 1440], Low: [240, 4320] };
  AT.CHANNEL_ICON = { Chat: 'message-circle', Email: 'mail', Phone: 'phone', 'In-app': 'smartphone' };
  AT.TICKET_TONE = { New: 'info', Open: 'info', 'Waiting on customer': 'neutral', Escalated: 'warn', Resolved: 'ok', Closed: 'ok' };
  AT.PRIO_TONE = { High: 'danger', Normal: 'neutral', Low: 'neutral' };
  AT.CATEGORIES = ['Order issue', 'Billing and invoices', 'Rider payout', 'Rider conduct', 'Lost item', 'Damaged goods', 'App issue', 'Account and access', 'Safety'];
  AT.CHANNELS = ['Chat', 'Email', 'Phone', 'In-app'];
  AT.ticketOpen = (t) => !['Resolved', 'Closed'].includes(t.status);
  AT.sla = (t, now) => {
    if (!AT.ticketOpen(t)) return { label: t.slaMet === false ? 'Missed' : 'Met', tone: t.slaMet === false ? 'danger' : 'ok', closed: true, sort: 1e7 };
    if (t.status === 'Waiting on customer') return { label: 'Paused', tone: 'neutral', paused: true, sort: 1e6 };
    const due = t.replied ? t.resolveDue : t.firstDue;
    const left = due - now;
    if (left < 0) return { label: 'Breached ' + AT.dur(-left), tone: 'danger', breached: true, left, sort: left };
    if (!t.replied) return { label: 'First reply in ' + (left < 10 ? fmt.mmss(left * 60) : AT.dur(left)), tone: left < 15 ? 'warn' : 'neutral', left, sort: left };
    return { label: AT.dur(left) + ' left', tone: left < 60 ? 'warn' : 'neutral', left, sort: left };
  };
  AT.MACROS = [
    { id: 'ack', label: 'Acknowledge and investigate', text: 'Hi {first}, thanks for getting in touch. I am looking into {ref} now and will update you within 30 minutes.' },
    { id: 'wait', label: 'Waiting fee explained', text: 'Hi {first}, waiting time is free for the first 10 minutes at each stop. After that it is S$1.00 for every 5 minutes, and the rider requests it in the app for your approval. I have checked the timestamps on {ref} and will confirm the outcome shortly.' },
    { id: 'inv', label: 'Invoice copy attached', text: 'Hi {first}, I have attached a copy of the invoice as a PDF. You can also download every invoice from Billing in the business portal.' },
    { id: 'payout', label: 'Payout on hold: bank details', text: 'Hi {first}, your payout was held because your bank details failed validation. Please update them in the app under Earnings, then Bank account. We will release the payment in the next run.' },
    { id: 'lost', label: 'Lost item: return trip', text: 'Hi {first}, we have asked the rider to check the vehicle. If the item is found we will arrange a return trip at no cost to you.' },
    { id: 'conduct', label: 'Rider conduct apology', text: 'Hi {first}, I am sorry about your experience. I have logged this with our rider operations team, who will follow up with the rider directly.' },
    { id: 'info', label: 'Ask for photos or details', text: 'Hi {first}, could you send us a photo and a short description so we can take this forward? Once we have them we will reply within one working day.' },
    { id: 'close', label: 'Resolved: closing', text: 'Hi {first}, glad we could sort this out. I will close this ticket now. Just reply if you need anything else.' },
  ];
  AT.fillMacro = (m, t) => m.text.replace(/\{first\}/g, AT.first(t.requester.name)).replace(/\{ref\}/g, t.orderId || t.id);

  EM.seed('tickets', (s) => {
    const r = EM.rng(58231);
    const O = s.orders;
    const R = (id) => s.riders.find((x) => x.id === id);
    const ACTIVE = ['Assigned', 'At pickup', 'In transit'];
    const ord = (pred, k = 0) => { const l = O.filter(pred); return l[Math.min(k, l.length - 1)] || O[k]; };
    const out = [];
    const add = (t) => {
      const [fr, rs] = AT.SLA[t.priority];
      const date = t.date || TODAY;
      const cm = AT.absMins(date, t.created);
      const o = t.orderId ? O.find((x) => x.id === t.orderId) : null;
      const thread = (t.thread || []).map((m, i) => Object.assign({ id: 'm' + i, date: m.date || date }, m));
      out.push(Object.assign({ status: 'Open', assignee: null, replied: false, firstReplySecs: null, date, createdAbs: cm, updated: t.updated || t.created, updatedDate: t.updatedDate || date, firstDue: cm + fr, resolveDue: cm + rs, merchantId: o ? o.merchantId : null, riderId: o ? o.riderId : null }, t, { thread }));
    };
    const reqOf = (o, kind) => (kind === 'Recipient' ? { name: o.stops[0].recipient, kind, org: 'Recipient · ' + o.stops[0].name, phone: o.stops[0].phone }
      : o.account === 'Business' ? { name: o.bookedBy, kind: 'Merchant', org: o.merchant, id: o.merchantId } : { name: o.merchant, kind: 'Customer', org: 'Personal account' });

    /* hand-written tickets (the ones on the design) */
    const fo = ord((o) => o.merchantId === 'M-1026' && ACTIVE.includes(o.status));
    add({ id: 'TCK-58231', subject: 'Rider asked me to cancel', category: 'Order issue', channel: 'Chat', priority: 'High', status: 'New', created: '09:47', orderId: fo.id,
      requester: { name: 'Amanda Lee', kind: 'Merchant', org: 'Bloom & Co Florists', id: 'M-1026' }, assignee: 'Joyce Ong',
      thread: [{ kind: 'event', at: '09:36', text: 'Masked call from the rider to Amanda Lee · 1 m 12 s' },
        { kind: 'customer', who: 'Amanda Lee', at: '09:47', text: 'The rider called and asked me to cancel the booking. I still need the flowers at the hotel by 11:00.' },
        { kind: 'event', at: '09:47', text: 'Linked to ' + fo.id + ' automatically from the chat' }] });
    const ho = ord((o) => o.merchantId === 'M-1013' && o.status === 'Delivered');
    add({ id: 'TCK-58229', subject: 'Waiting fee dispute', category: 'Billing and invoices', channel: 'Phone', priority: 'Normal', status: 'New', created: '09:36', updated: '09:41', orderId: ho.id,
      requester: { name: 'Lim Boon Huat', kind: 'Merchant', org: 'Harbour Hardware Supplies', id: 'M-1013' },
      thread: [{ kind: 'customer', who: 'Lim Boon Huat', at: '09:36', text: 'Call summary: We were charged S$4.00 waiting time on this job, but the goods were ready on the loading bay when the rider arrived. Please remove the fee.' },
        { kind: 'event', at: '09:41', text: 'Call recording attached · 3 m 05 s' }] });
    add({ id: 'TCK-58224', subject: 'October invoice copy', category: 'Billing and invoices', channel: 'Email', priority: 'Low', status: 'New', created: '09:38', merchantId: 'M-1042', invoiceId: 'INV-2026-10-0042',
      requester: { name: 'Priya Nair', kind: 'Merchant', org: 'Kopi Lane Pte Ltd · Finance', id: 'M-1042', email: 'priya.nair@kopilane.com.sg' }, assignee: 'Joyce Ong',
      thread: [{ kind: 'customer', who: 'Priya Nair', at: '09:38', text: 'Hi, could you resend the October invoice INV-2026-10-0042 as a PDF? Our AP system rejected the copy from the portal. Thanks, Priya' }] });
    const pr = s.riders.filter((x) => x.status !== 'Suspended' && x.id !== 'R-20418')[40];
    add({ id: 'TCK-58219', subject: 'Payout missing', category: 'Rider payout', channel: 'In-app', priority: 'High', status: 'New', created: '09:31', updated: '09:22', riderId: pr.id,
      requester: { name: pr.name, kind: 'Rider', org: 'Rider ' + pr.id, id: pr.id, phone: pr.phone }, tags: ['Bank details failed'],
      thread: [{ kind: 'customer', who: pr.name, at: '09:31', text: 'My payout for 26 Oct to 1 Nov never came in. The app says bank details failed but I have not changed anything.' }] });
    const lo = ord((o) => o.status === 'Delivered' && o.account === 'Personal');
    add({ id: 'TCK-58215', subject: 'Item left in truck', category: 'Lost item', channel: 'In-app', priority: 'Normal', status: 'Open', created: '09:15', updated: '09:29', orderId: lo.id, replied: true, firstReplySecs: 360,
      requester: { name: lo.merchant, kind: 'Customer', org: 'Personal account' }, assignee: 'Vikram Nair',
      thread: [{ kind: 'customer', who: lo.merchant, at: '09:15', text: 'One of my bags (a blue bag with cushions) is still in the van. The rider has already left.' },
        { kind: 'agent', who: 'Vikram Nair', at: '09:21', text: 'Thanks ' + AT.first(lo.merchant) + ', I have messaged the rider to check the vehicle. I will update you as soon as I hear back.' },
        { kind: 'note', who: 'Vikram Nair', at: '09:29', text: 'Rider confirms the bag is in the van. Return trip possible at 12:30 after the current job, no charge.' }] });
    const lu = ord((o) => o.merchantId === 'M-1019' && ACTIVE.includes(o.status));
    add({ id: 'TCK-58208', subject: 'Change delivery address', category: 'Order issue', channel: 'Email', priority: 'Normal', status: 'New', created: '09:40', orderId: lu.id,
      requester: { name: 'Cheryl Ng', kind: 'Merchant', org: 'Lumen Electronics Pte Ltd', id: 'M-1019' }, assignee: 'Joyce Ong',
      thread: [{ kind: 'customer', who: 'Cheryl Ng', at: '09:40', text: 'Please change the drop-off to the loading bay at the back of our Clementi store (Block 3155, bay 2), not the front entrance.' }] });
    const ru = ord((o) => o.status === 'Delivered' && o.account === 'Business', 3);
    add({ id: 'TCK-58201', subject: 'Rider was rude', category: 'Rider conduct', channel: 'Phone', priority: 'High', status: 'Open', created: '08:52', updated: '09:03', orderId: ru.id, replied: true, firstReplySecs: 180,
      requester: reqOf(ru, 'Recipient'), assignee: 'Vikram Nair',
      thread: [{ kind: 'customer', who: ru.stops[0].recipient, at: '08:52', text: 'Call summary: The rider shouted at our receptionist when asked to use the service lift, and left the cartons at the lobby.' },
        { kind: 'agent', who: 'Vikram Nair', at: '08:55', text: 'I am sorry about this. I have logged it with our rider operations team, who will follow up with the rider today.' },
        { kind: 'note', who: 'Vikram Nair', at: '09:03', text: 'Told Aisha Kamal (rider ops). Second conduct complaint for this rider in 30 days.' }] });
    const go = ord((o) => o.merchantId === 'M-1007' && ACTIVE.includes(o.status));
    add({ id: 'TCK-58197', subject: 'Rider late for pickup', category: 'Order issue', channel: 'Chat', priority: 'Normal', status: 'New', created: '09:05', orderId: go.id,
      requester: { name: 'Jonathan Goh', kind: 'Merchant', org: 'Greenleaf Grocers Pte Ltd', id: 'M-1007' },
      thread: [{ kind: 'customer', who: 'Jonathan Goh', at: '09:05', text: 'The rider was due at 09:00 and is still not here. Our chilled goods are waiting on the dock.' }] });
    const ao = ord((o) => o.status === 'In transit' && o.account === 'Business', 6);
    const ar = R(ao.riderId) || pr;
    add({ id: 'TCK-58190', subject: 'Minor accident at loading bay', category: 'Safety', channel: 'Phone', priority: 'High', status: 'Escalated', created: '07:20', updated: '08:10', orderId: ao.id, replied: true, firstReplySecs: 170,
      requester: { name: ar.name, kind: 'Rider', org: 'Rider ' + ar.id, id: ar.id, phone: ar.phone }, assignee: 'Daniel Koh',
      thread: [{ kind: 'customer', who: ar.name, at: '07:20', text: 'Call summary: Reversed into a bollard at the pickup loading bay. No one hurt. Small dent on the tailgate.' },
        { kind: 'agent', who: 'Daniel Koh', at: '07:23', text: 'Thanks for reporting it straight away. Please send two photos of the dent and the bollard in the app, then carry on with the job if the vehicle is safe.' },
        { kind: 'note', who: 'Daniel Koh', at: '08:10', text: 'Not a work injury. Escalated to fleet insurance for the property damage at the merchant site.' }] });
    add({ id: 'TCK-58186', subject: 'Charged twice for one booking', category: 'Billing and invoices', channel: 'Email', priority: 'Normal', status: 'Open', date: YDAY, created: '08:30', updated: '16:45', updatedDate: YDAY, replied: true, firstReplySecs: 660,
      requester: { name: 'Charlotte Ng', kind: 'Customer', org: 'Personal account', email: 'charlotte.ng@gmail.com' }, assignee: 'Daniel Koh',
      thread: [{ kind: 'customer', who: 'Charlotte Ng', at: '08:30', text: 'I was charged twice for my booking yesterday (S$42.60 each). Please refund one of them.' },
        { kind: 'agent', who: 'Daniel Koh', at: '08:41', text: 'Sorry about that, Charlotte. I have asked our payments team to check the duplicate charge and will come back to you today.' },
        { kind: 'note', who: 'Daniel Koh', at: '16:45', text: 'Processor shows one authorisation reversed. Waiting for the settlement report before refunding.' }] });

    /* generated tickets so the queues look real */
    const TPL = [
      ['Wrong vehicle sent', 'Order issue', 'order-b', 'We booked a 14ft truck but a smaller one arrived and could not take the full load.'],
      ['Goods arrived wet', 'Damaged goods', 'order-b', 'Two cartons arrived wet after the rain. We asked for a covered truck.'],
      ['OTP not received by recipient', 'Order issue', 'order-r', 'I did not get the delivery code by SMS so the rider could not hand over the parcel.'],
      ['Promo code not applied', 'Billing and invoices', 'order-p', 'I entered WELCOME10 at checkout but was charged the full fare.'],
      ['Job offers keep disappearing', 'App issue', 'rider', 'Offers disappear before I can tap accept. My app is on the latest version.'],
      ['Commission higher than expected', 'Rider payout', 'rider', 'My earnings slip shows 18% commission on two jobs instead of 16%.'],
      ['Delivery marked done but not received', 'Order issue', 'order-r', 'The app says delivered but nothing arrived at our reception.'],
      ['Proof of delivery needed', 'Order issue', 'order-b', 'Our customer says the goods did not arrive. Please send the signed proof of delivery.'],
      ['Increase credit limit', 'Billing and invoices', 'merchant', 'We are opening two new outlets next month. Can we raise our credit limit by S$10,000?'],
      ['CPF deduction query', 'Rider payout', 'rider', 'Why was CPF deducted from my earnings this week? Nobody told me about it.'],
      ['Helper did not show up', 'Order issue', 'order-b', 'We paid for a helper but the rider came alone and we had to load ourselves.'],
      ['Refund not received', 'Billing and invoices', 'order-p', 'My cancelled booking was supposed to be refunded five days ago.'],
      ['Update billing address', 'Account and access', 'merchant', 'We moved office. Please update the billing address on future invoices.'],
      ['Parking fine reimbursement', 'Rider payout', 'rider', 'I got a parking summons while unloading at the drop-off because the loading bay was full.'],
      ['Cannot add team member', 'Account and access', 'merchant', 'When I invite a new colleague the email never arrives.'],
      ['Bulk upload failed', 'App issue', 'merchant', 'Our CSV of 40 drops failed with "row 12 postal code invalid" but the postal code is correct.'],
      ['Rider took a longer route', 'Billing and invoices', 'order-p', 'The fare went up because the rider took a much longer way round.'],
      ['Item damaged in transit', 'Damaged goods', 'order-b', 'A glass display shelf arrived cracked. Photos to follow.'],
      ['Rider asked for a cash tip', 'Rider conduct', 'order-r', 'The rider asked me for a cash tip before unloading.'],
      ['Change pickup time', 'Order issue', 'order-b', 'Can we push the pickup back by 45 minutes? The goods are not packed yet.'],
      ['Document upload stuck', 'App issue', 'rider', 'My insurance renewal upload has been stuck on processing since yesterday.'],
      ['Waiting time not paid', 'Rider payout', 'rider', 'I waited 25 minutes at pickup but the waiting fee was not added to my earnings.'],
    ];
    const REPLY = {
      'Order issue': 'Thanks {first}, I am checking with the rider now and will update you shortly.',
      'Billing and invoices': 'Thanks {first}. I have raised this with our billing team and will confirm any adjustment within one working day.',
      'Rider payout': 'Hi {first}, I have checked your earnings ledger and passed this to the payouts team. You will get an update in the app.',
      'Damaged goods': 'Sorry to hear that, {first}. Could you send photos of the damage and the packaging? I can open a claim for you.',
      'App issue': 'Thanks {first}. Could you tell me your app version and phone model? I have logged this with our app team.',
      'Account and access': 'Thanks {first}, I have updated this on your account. Please check and let me know if anything looks wrong.',
      'Rider conduct': 'I am sorry about this, {first}. I have passed it to our rider operations team to follow up.',
    };
    const okRiders = s.riders.filter((x) => x.status !== 'Suspended' && x.id !== 'R-20418');
    const bizM = s.merchants.filter((m) => m.status === 'Active');
    const CH = { 'order-b': ['Email', 'Chat', 'Phone'], merchant: ['Email', 'Chat'], rider: ['In-app', 'Phone'], 'order-r': ['Phone', 'Chat'], 'order-p': ['Chat', 'Email', 'In-app'] };
    const AGENTS = ['Joyce Ong', 'Vikram Nair', 'Grace Lim', 'Ryan Teo', 'Joyce Ong', 'Grace Lim'];
    const UNASSIGNED = [1, 5, 9, 14, 20, 27], MINE = [3, 11, 24];
    const pool = [];
    for (let n = 58100; n <= 58230; n++) if (!out.some((t) => t.id === 'TCK-' + n)) pool.push(n);
    const gen = [];
    for (let i = 0; i < 32; i++) {
      const [subject, category, kind, text] = TPL[(i * 7) % TPL.length];
      let priority = r.weighted([['Normal', 60], ['Low', 25], ['High', 15]]);
      let status = UNASSIGNED.includes(i) ? 'New' : r.weighted([['New', 18], ['Open', 47], ['Waiting on customer', 28], ['Escalated', 7]]);
      if (status === 'New' && priority === 'High') priority = 'Normal';
      let requester, orderId = null, riderId = null, merchantId = null;
      if (kind.startsWith('order')) {
        const o = r.pick(O.filter((x) => (kind === 'order-p' ? x.account === 'Personal' : x.account === 'Business') && (kind === 'order-r' ? x.status === 'Delivered' : x.status !== 'Scheduled')));
        orderId = o.id; requester = reqOf(o, kind === 'order-r' ? 'Recipient' : null); merchantId = o.merchantId; riderId = o.riderId;
      } else if (kind === 'rider') {
        const x = r.pick(okRiders); riderId = x.id; requester = { name: x.name, kind: 'Rider', org: 'Rider ' + x.id, id: x.id, phone: x.phone };
      } else {
        const m = r.pick(bizM); merchantId = m.id; requester = { name: m.contact, kind: 'Merchant', org: m.name, id: m.id };
      }
      const [fr, rs] = AT.SLA[priority];
      const replied = status !== 'New';
      const ago = replied ? r.int(15, Math.min(rs - 40, priority === 'Low' ? 2600 : 1300)) : r.int(1, Math.max(2, fr - 4));
      const cm = NOW - ago;
      const date = cm < 0 ? EM.addDays(TODAY, -Math.ceil(-cm / 1440)) : TODAY;
      const created = fmt.hm(cm);
      const frs = replied ? r.int(60, Math.min(fr * 60 - 20, 820)) : null;
      const first = AT.first(requester.name);
      const agent = MINE.includes(i) ? 'Daniel Koh' : UNASSIGNED.includes(i) ? null : r.pick(AGENTS);
      const thread = [{ kind: 'customer', who: requester.name, at: created, text }];
      if (replied) {
        const rm = cm + Math.round(frs / 60);
        thread.push({ kind: 'agent', who: agent || 'Joyce Ong', at: fmt.hm(rm), date: rm < 0 ? EM.addDays(TODAY, -Math.ceil(-rm / 1440)) : TODAY, text: (REPLY[category] || REPLY['Order issue']).replace('{first}', first) });
        if (status === 'Waiting on customer') thread.push({ kind: 'agent', who: agent || 'Joyce Ong', at: fmt.hm(rm + 4), date: rm + 4 < 0 ? EM.addDays(TODAY, -Math.ceil(-(rm + 4) / 1440)) : TODAY, text: 'Could you share a photo or the booking reference so I can take this forward?' });
        if (status === 'Escalated') thread.push({ kind: 'note', who: agent || 'Joyce Ong', at: fmt.hm(rm + 9), date: rm + 9 < 0 ? EM.addDays(TODAY, -Math.ceil(-(rm + 9) / 1440)) : TODAY, text: 'Escalated to Vikram Nair for a decision on compensation.' });
      }
      const last = thread[thread.length - 1];
      gen.push({ subject, category, channel: r.pick(CH[kind]), priority, status, created, date, orderId, merchantId, riderId, requester, assignee: status === 'Escalated' && !MINE.includes(i) ? 'Vikram Nair' : agent,
        replied, firstReplySecs: frs, updated: last.at, updatedDate: last.date || date, thread });
    }
    gen.sort((a, b) => AT.absMins(a.date, a.created) - AT.absMins(b.date, b.created));
    const ids = pool.slice(-gen.length - 2);
    gen.forEach((t, i) => add(Object.assign(t, { id: 'TCK-' + ids[i] })));

    /* resolved in the last 7 days (feeds CSAT and first-reply stats) */
    for (let i = 0; i < 18; i++) {
      const [subject, category, kind, text] = TPL[(i * 5 + 3) % TPL.length];
      const date = EM.addDays(TODAY, -r.int(1, 7));
      const created = fmt.hm(r.int(7 * 60, 18 * 60));
      let requester;
      if (kind === 'rider') { const x = r.pick(okRiders); requester = { name: x.name, kind: 'Rider', org: 'Rider ' + x.id, id: x.id }; }
      else { const m = r.pick(bizM); requester = { name: m.contact, kind: 'Merchant', org: m.name, id: m.id }; }
      const agent = r.pick(['Joyce Ong', 'Vikram Nair', 'Grace Lim', 'Daniel Koh', 'Ryan Teo']);
      const frs = r.int(70, 640);
      const rm = fmt.toMins(created) + Math.round(frs / 60);
      const resolvedAt = fmt.hm(fmt.toMins(created) + r.int(40, 300));
      add({ id: 'TCK-' + (57960 + i * 7), subject, category, channel: r.pick(['Chat', 'Email', 'Phone', 'In-app']), priority: r.weighted([['Normal', 6], ['Low', 3], ['High', 1]]), status: i % 4 === 0 ? 'Closed' : 'Resolved',
        date, created, updated: resolvedAt, updatedDate: date, requester, merchantId: requester.kind === 'Merchant' ? requester.id : null, riderId: requester.kind === 'Rider' ? requester.id : null,
        assignee: agent, replied: true, firstReplySecs: frs, csat: [5, 5, 4, 5, 5, 5, 4, 5, 4, 5, 5, 4, 5, 3, 5, 5, 5, 4][i], slaMet: i !== 6,
        resolution: r.pick(['Resolved · information given', 'Resolved · refund or credit issued', 'Resolved · order corrected']), resolvedDate: date, resolvedAt,
        thread: [{ kind: 'customer', who: requester.name, at: created, text },
          { kind: 'agent', who: agent, at: fmt.hm(rm), text: (REPLY[category] || REPLY['Order issue']).replace('{first}', AT.first(requester.name)) },
          { kind: 'event', at: resolvedAt, text: 'Resolved by ' + agent }] });
    }
    return out;
  });

  /* ------------------------------------------------------------------ claims */
  AT.LIMITS = { 'Super admin': 1e9, 'Finance lead': 5000, 'Support lead': 1000, 'Ops manager': 200, 'Support agent': 20, 'Ops agent': 20, Dispatcher: 20 };
  AT.myLimit = () => { const me = EM.state().me; return AT.LIMITS[me.role] != null ? AT.LIMITS[me.role] : 0; };
  AT.CLAIM_OPEN = ['Submitted', 'Evidence review', 'In review', 'Decision'];
  AT.claimOpen = (c) => AT.CLAIM_OPEN.includes(c.status);
  AT.CLAIM_TONE = { Submitted: 'neutral', 'Evidence review': 'warn', 'In review': 'warn', Decision: 'info', Approved: 'ok', 'Partially approved': 'ok', Rejected: 'danger', Paid: 'ok' };
  AT.CLAIM_STEP = { Submitted: 0, 'Evidence review': 1, 'In review': 1, Decision: 2, Approved: 3, 'Partially approved': 3, Rejected: 3, Paid: 4 };
  AT.WEEK_END = '2026-11-15';

  EM.seed('claims', (s) => {
    const o = s.orders.find((x) => x.id === 'EM-481776');
    const ok = s.riders.filter((x) => x.status !== 'Suspended' && x.id !== 'R-20418');
    const C = (c, i) => Object.assign({ notes: [], activity: [], decision: null, riderStatement: null, assignee: null, riderId: ok[(i * 11 + 5) % ok.length].id, qty: 1 }, c);
    const act = (date, at, who, text) => ({ date, at, who, text });
    return [
      C({ id: 'CLM-10293', orderId: 'EM-481776', orderDate: '2026-11-06', orderAt: '08:05', merchantId: 'M-1042', merchant: 'Kopi Lane Pte Ltd', riderId: o ? o.riderId : null, vehicle: 'cov9', golden: true,
        type: 'Damaged goods', issue: '1 carton crushed', claimed: 50, declared: 900, items: 'Pastry cartons × 18', qty: 18, route: 'Central Kitchen → Raffles Place outlet',
        filedDate: '2026-11-06', filedAt: '11:20', filedBy: 'Siti Rahman', decideBy: '2026-11-13', reviewSince: 'Mon 9 Nov 10:05', status: 'In review', assignee: 'Daniel Koh',
        statement: 'One carton was crushed on a corner and the pastries were unusable.',
        chat: { who: 'rider', at: '08:50', text: 'One carton corner got pressed when I braked hard, sorry.' },
        notes: [{ who: 'Daniel Koh', date: TODAY, at: '09:46', text: 'Rider confirms in chat. Damage matches the drop-off photo and the signature note. Stack was 6 high, above the 5-high packing guide.' }],
        activity: [act('2026-11-06', '11:20', 'Siti Rahman', 'Filed the claim in the merchant app with 1 photo'), act('2026-11-06', '11:21', 'System', 'Attached pickup and drop-off photos, GPS and telematics, signature and chat'),
          act('2026-11-09', '10:05', 'Vikram Nair', 'Assigned to Daniel Koh · moved to evidence review'), act(TODAY, '09:40', 'Daniel Koh', 'Viewed telematics · hard-braking event at 08:38 on Nicoll Highway'),
          act(TODAY, '09:46', 'Daniel Koh', 'Added an internal note')] }, 0),
      C({ id: 'CLM-10294', orderId: 'EM-481540', orderDate: '2026-11-05', orderAt: '15:10', merchantId: 'M-1019', merchant: 'Lumen Electronics Pte Ltd', vehicle: 'car', type: 'Damaged goods', issue: 'Monitor screen cracked', claimed: 420, declared: 2400, items: 'Monitors × 6', qty: 6,
        route: 'Lumen warehouse → Lumen Clementi store', filedDate: '2026-11-07', filedAt: '14:10', filedBy: 'Cheryl Ng', decideBy: '2026-11-14', status: 'Evidence review', assignee: 'Vikram Nair', statement: 'One 27-inch monitor arrived with a cracked screen. The box had a dent on one side.',
        activity: [act('2026-11-07', '14:10', 'Cheryl Ng', 'Filed the claim with 3 photos'), act('2026-11-07', '14:11', 'System', 'Attached pickup and drop-off photos, GPS and signature'), act('2026-11-08', '09:30', 'Vikram Nair', 'Took the claim · above the S$200 ops limit')] }, 1),
      C({ id: 'CLM-10291', orderId: 'EM-481588', orderDate: '2026-11-06', orderAt: '06:40', merchantId: 'M-1081', merchant: 'Sunrise Dairy Distributors', vehicle: 'cov12', type: 'Temperature', issue: 'Chilled goods warm on arrival', claimed: 86.4, declared: 640, items: 'Yoghurt trays × 24', qty: 24,
        route: 'Sunrise Pioneer depot → Novena supermarket', filedDate: '2026-11-06', filedAt: '09:30', filedBy: 'Victor Ang', decideBy: '2026-11-12', status: 'Decision', assignee: 'Daniel Koh', statement: 'Four trays were at 11°C on arrival and the store rejected them.',
        activity: [act('2026-11-06', '09:30', 'Victor Ang', 'Filed the claim with 2 photos'), act('2026-11-09', '15:20', 'Daniel Koh', 'Evidence reviewed · ready for decision')] }, 2),
      C({ id: 'CLM-10295', orderId: 'EM-481910', orderDate: '2026-11-08', orderAt: '07:15', merchantId: 'M-1007', merchant: 'Greenleaf Grocers Pte Ltd', vehicle: 'cov9', type: 'Missing item', issue: 'Missing 1 of 12 crates', claimed: 64, declared: 768, items: 'Produce crates × 12', qty: 12,
        route: 'Greenleaf Ubi DC → Tampines outlet', filedDate: '2026-11-09', filedAt: '08:40', filedBy: 'Jonathan Goh', decideBy: '2026-11-16', status: 'Evidence review', assignee: 'Joyce Ong', statement: 'Only 11 crates were received. The rider counted 12 at pickup.' }, 3),
      C({ id: 'CLM-10296', orderId: 'EM-481934', orderDate: '2026-11-08', orderAt: '10:05', merchantId: 'M-1013', merchant: 'Harbour Hardware Supplies', vehicle: 'open14', type: 'Damaged goods', issue: 'Tiles chipped (2 boxes)', claimed: 138, declared: 2760, items: 'Tile boxes × 40', qty: 40,
        route: 'Jurong Port → Bukit Merah site', filedDate: '2026-11-09', filedAt: '10:15', filedBy: 'Lim Boon Huat', decideBy: '2026-11-16', status: 'In review', assignee: 'Daniel Koh', statement: 'Two boxes of floor tiles were chipped at the edges.' }, 4),
      C({ id: 'CLM-10297', orderId: 'EM-481948', orderDate: '2026-11-08', orderAt: '13:30', merchantId: 'M-1034', merchant: 'Pristine Pharma Distributors', vehicle: 'car', type: 'Late delivery', issue: 'Delivered 2 h late, clinic slot missed', claimed: 45, declared: 300, items: 'Medical supplies × 3', qty: 3,
        route: 'Changi Business Park → Novena clinic', filedDate: '2026-11-09', filedAt: '12:30', filedBy: 'Dr Kavitha Raj', decideBy: '2026-11-16', status: 'In review', assignee: 'Vikram Nair', statement: 'The delivery arrived at 16:05 instead of 14:00, after the clinic closed for stock-taking.' }, 5),
      C({ id: 'CLM-10298', orderId: 'EM-481966', orderDate: '2026-11-09', orderAt: '11:10', merchantId: 'M-1022', merchant: 'Sakura Bento Kitchen', vehicle: 'moto', type: 'Damaged goods', issue: 'Bento order spilled', claimed: 72.5, declared: 145, items: 'Bento boxes × 10', qty: 10,
        route: 'Sakura Bugis kitchen → Raffles Place office', filedDate: '2026-11-09', filedAt: '13:05', filedBy: 'Kenji Watanabe', decideBy: '2026-11-16', status: 'Submitted', statement: 'Five bento boxes spilled inside the bag.' }, 6),
      C({ id: 'CLM-10299', orderId: 'EM-481982', orderDate: '2026-11-09', orderAt: '14:00', merchantId: 'M-1052', merchant: 'Orchid Home Living', vehicle: 'car', type: 'Damaged goods', issue: 'Ceramic vase broken', claimed: 89, declared: 89, items: 'Vase × 1', qty: 1,
        route: 'Orchid Alexandra store → Bishan home', filedDate: '2026-11-09', filedAt: '16:20', filedBy: 'Pauline Chan', decideBy: '2026-11-16', status: 'Evidence review', assignee: 'Joyce Ong', statement: 'The customer opened the box in front of the rider and the vase was in pieces.' }, 7),
      C({ id: 'CLM-10300', orderId: 'EM-481990', orderDate: '2026-11-09', orderAt: '15:20', merchantId: 'M-1070', merchant: 'Evergreen Office Supplies', vehicle: 'open9', type: 'Damaged goods', issue: 'Paper boxes wet', claimed: 36, declared: 480, items: 'Copy paper boxes × 20', qty: 20,
        route: 'Evergreen Defu warehouse → Tanjong Pagar office', filedDate: '2026-11-09', filedAt: '17:40', filedBy: 'Irene Toh', decideBy: '2026-11-17', status: 'Submitted', statement: 'Three boxes got wet in the rain on the open truck.' }, 8),
      C({ id: 'CLM-10301', orderId: 'EM-482418', orderDate: '2026-11-10', orderAt: '05:30', merchantId: 'M-1049', merchant: 'Coastal Seafood Trading', vehicle: 'cov7', type: 'Temperature', issue: 'Ice melted, seafood rejected', claimed: 186, declared: 1200, items: 'Seafood boxes × 15', qty: 15,
        route: 'Senoko fishery port → Orchard restaurant', filedDate: TODAY, filedAt: '07:55', filedBy: 'Tan Ah Kow', decideBy: '2026-11-17', status: 'Submitted', statement: 'The restaurant rejected two boxes because the ice had melted.' }, 9),
      C({ id: 'CLM-10302', orderId: 'EM-482466', orderDate: '2026-11-10', orderAt: '06:45', merchantId: 'M-1078', merchant: 'Maple Toys & Gifts', vehicle: 'car', type: 'Wrong delivery', issue: 'Delivered to the wrong unit, re-delivery cost', claimed: 28, declared: 210, items: 'Gift hampers × 3', qty: 3,
        route: 'Maple Serangoon store → Punggol home', filedDate: TODAY, filedAt: '08:30', filedBy: 'Wendy Koh', decideBy: '2026-11-17', status: 'Submitted', statement: 'The hampers went to #08-14 instead of #08-41. We paid for a second delivery.' }, 10),
      C({ id: 'CLM-10303', orderId: 'EM-482512', orderDate: '2026-11-10', orderAt: '07:20', merchantId: 'M-1088', merchant: 'Atlas Medical Supplies', vehicle: 'car', type: 'Missing item', issue: 'Box of syringes missing', claimed: 120, declared: 960, items: 'Supply boxes × 8', qty: 8,
        route: 'Atlas Woodlands store → Yishun polyclinic', filedDate: TODAY, filedAt: '09:20', filedBy: 'Dr Melvin Sim', decideBy: '2026-11-17', status: 'Submitted', statement: 'Seven boxes received, one box of syringes missing.' }, 11),
      C({ id: 'CLM-10288', orderId: 'EM-481301', orderDate: '2026-11-03', orderAt: '10:40', merchantId: 'M-1038', merchant: 'TechHub Components', vehicle: 'car', type: 'Damaged goods', issue: 'Circuit boards damaged', claimed: 260, declared: 1500, items: 'Component trays × 10', qty: 10,
        route: 'TechHub Ang Mo Kio → Kallang workshop', filedDate: '2026-11-04', filedAt: '09:15', filedBy: 'Eugene Pang', decideBy: '2026-11-10', status: 'Rejected', assignee: 'Vikram Nair', statement: 'Two trays of boards had bent pins.',
        decision: { outcome: 'reject', amount: 0, reason: 'CL-R1 · Damage not shown in delivery evidence', by: 'Vikram Nair', date: YDAY, at: '17:20' },
        activity: [act('2026-11-04', '09:15', 'Eugene Pang', 'Filed the claim'), act(YDAY, '17:20', 'Vikram Nair', 'Rejected · no damage on POD photos')] }, 12),
      C({ id: 'CLM-10284', orderId: 'EM-481122', orderDate: '2026-11-02', orderAt: '11:00', merchantId: 'M-1113', merchant: 'Golden Wok Catering', vehicle: 'cov7', type: 'Damaged goods', issue: 'Catering trays dented', claimed: 64, declared: 380, items: 'Catering trays × 12', qty: 12,
        route: 'Golden Wok Ubi kitchen → Marina Bay event hall', filedDate: '2026-11-02', filedAt: '15:40', filedBy: 'Alice Wong', decideBy: '2026-11-08', status: 'Paid', assignee: 'Joyce Ong', statement: 'Two trays were dented and the food could not be served.',
        decision: { outcome: 'approve', amount: 64, reason: 'CL-01 · Damage in transit confirmed', bearer: 'platform', method: 'credit', cn: 'CN-2026-11-0009', by: 'Vikram Nair', date: '2026-11-06', at: '11:05' } }, 13),
      C({ id: 'CLM-10279', orderId: 'EM-480988', orderDate: '2026-10-30', orderAt: '08:20', merchantId: 'M-1056', merchant: 'BuildRight Materials Pte Ltd', vehicle: 'open16', type: 'Damaged goods', issue: 'Cement bags torn on one pallet', claimed: 200, declared: 1800, items: 'Pallets × 4', qty: 4,
        route: 'Tuas yard → Punggol site', filedDate: '2026-10-31', filedAt: '10:00', filedBy: 'Rajesh Kumar', decideBy: '2026-11-06', status: 'Partially approved', assignee: 'Daniel Koh', statement: 'Twelve cement bags tore on one pallet.',
        decision: { outcome: 'partial', amount: 120, reason: 'CL-04 · Shared responsibility (packaging)', bearer: 'rider', method: 'credit', cn: 'CN-2026-11-0004', by: 'Daniel Koh', date: '2026-11-04', at: '16:30' } }, 14),
      C({ id: 'CLM-10276', orderId: 'EM-480930', orderDate: '2026-10-29', orderAt: '13:00', merchantId: 'M-1060', merchant: 'SwiftParts Auto', vehicle: 'open9', type: 'Damaged goods', issue: 'Bumper scratched', claimed: 150, declared: 450, items: 'Bumpers × 3', qty: 3,
        route: 'SwiftParts Kaki Bukit → Eunos workshop', filedDate: '2026-10-30', filedAt: '09:10', filedBy: 'Alvin Seah', decideBy: '2026-11-05', status: 'Rejected', assignee: 'Joyce Ong', statement: 'One bumper had a long scratch.',
        decision: { outcome: 'reject', amount: 0, reason: 'CL-R4 · Packaging not suitable for transport', by: 'Vikram Nair', date: '2026-11-03', at: '14:10' } }, 15),
    ];
  });

  /* ------------------------------------------------------------------ fraud and risk */
  AT.pickRiders = (s) => {
    const ok = s.riders.filter((x) => x.status !== 'Suspended' && x.id !== 'R-20418' && !x.docsExpiring);
    const onJob = ok.filter((x) => x.status === 'On a job' && x.job);
    return {
      gps: onJob[5] || ok[5], plate: ok.filter((x) => x.vehicle.startsWith('cov'))[4] || ok[6], selfie: ok.filter((x) => x.status === 'Online')[6] || ok[7],
      pod: ok[30], wait: ok[44], cxl: ok.filter((x) => x.vehicle === 'car')[9] || ok[9], injury: ok.filter((x) => x.vehicle === 'car')[14] || ok[14],
      lic1: ok.filter((x) => x.vehicle === 'cov12')[1] || ok[20], lic2: ok.filter((x) => x.vehicle === 'open12')[1] || ok[21], lic3: ok.filter((x) => x.vehicle === 'cov9')[6] || ok[22],
      dr: ok[57],
    };
  };
  AT.CASE_TONE = { Open: 'info', Investigating: 'warn', 'Hold placed': 'danger', Actioned: 'ok', Dismissed: 'neutral' };
  AT.caseOpen = (c) => !['Actioned', 'Dismissed'].includes(c.status);
  AT.REASONS = ['FR-GPS · Fake GPS app use', 'FR-DEV · Rooted or modified device', 'FR-ACC · Account sharing', 'FR-PLT · Vehicle does not match booking', 'FR-PRM · Promotion abuse', 'FR-PAY · Payment fraud or card testing', 'FR-POD · False proof of delivery', 'FR-CXL · Collusive cancellations', 'FR-FEE · False extra-charge claims'];

  EM.seed('fraudCases', (s) => {
    const P = AT.pickRiders(s);
    const jobOf = (x) => x && x.job;
    const delOf = (x, k = 0) => (s.orders.filter((o) => o.riderId === x.id && o.status === 'Delivered')[k] || {}).id;
    const near = (x, k) => s.orders.filter((o) => o.status === 'Delivered')[k].id;
    const loc = P.gps.loc;
    const tr = (date, at, text) => ({ date, at, text });
    return [
      { id: 'FR-2207', type: 'Mock GPS detected', kind: 'rider', subjectId: P.gps.id, subject: P.gps.name, sub: 'Rider ' + P.gps.id, risk: 92, raisedDate: TODAY, raisedAt: '09:31', owner: 'Benjamin Lee', status: 'Open', newToday: true,
        rules: ['R-GPS-01', 'R-DEV-03'], reason: AT.REASONS[0], device: '••• 9C21 · 0 other accounts', orders: [jobOf(P.gps), delOf(P.gps)].filter(Boolean), evidence: 'gps',
        gps: { a: loc, b: [loc[0] + 0.0378, loc[1] + 0.0042], pings: [['09:25:41', 31], ['09:26:12', 28], ['09:27:09', 0], ['09:27:12', 5040], ['09:27:44', 0], ['09:28:30', 26]] },
        signals: [['triangle-alert', 'danger', 'Mock location app detected (com.fakegps.route)'], ['triangle-alert', 'danger', 'Location jumped 4.2 km in 3 s at 09:27'], ['triangle-alert', 'danger', 'Rooted device'], ['clock', 'warn', 'Accepted 3 offers from 6 km away within 2 min']],
        trail: [tr(TODAY, '09:31', 'Case raised by rule R-GPS-01 · risk score 92'), tr(TODAY, '09:33', 'Assigned to Benjamin Lee'), tr(TODAY, '09:38', 'Benjamin Lee viewed the GPS trace'), tr(TODAY, '09:41', 'Benjamin Lee added device report: rooted, mock location on')] },
      { id: 'FR-2206', type: 'Multiple accounts on one device', kind: 'merchant', subjectId: 'M-1108', subject: 'PetPal Supplies + 2 accounts', sub: '3 merchant accounts', risk: 64, raisedDate: YDAY, raisedAt: '16:12', owner: 'Benjamin Lee', status: 'Investigating',
        rules: ['R-DEV-01'], reason: AT.REASONS[2], device: '••• 41AF · 3 accounts', orders: [], evidence: 'graph',
        graph: [{ name: 'PetPal Supplies', id: 'M-1108', meta: 'Starter · signed up Fri 6 Nov · Pending KYC' }, { name: 'Pawsome Store SG', meta: 'Starter · signed up Sat 7 Nov · 4 bookings' }, { name: 'PetPal Express', meta: 'Starter · signed up Mon 9 Nov · 2 bookings' }],
        shared: ['Device ••• 41AF', 'Wi-Fi network 51.79.x.x', 'Phone +65 8•••• 2210 on two accounts'],
        signals: [['smartphone', 'warn', '3 business accounts created on one phone in 4 days'], ['tag', 'warn', 'Each account used the welcome promotion'], ['file-warning', 'warn', 'Same director name on two KYC forms']],
        trail: [tr(YDAY, '16:12', 'Case raised by rule R-DEV-01 · risk score 64'), tr(YDAY, '16:40', 'Benjamin Lee started investigating')] },
      { id: 'FR-2205', type: 'Promo abuse', kind: 'promotion', subjectId: 'NEWBIZ20', subject: 'NEWBIZ20', sub: 'Used by 6 new accounts sharing one card', risk: 88, raisedDate: '2026-11-08', raisedAt: '20:05', owner: 'Benjamin Lee', status: 'Open',
        rules: ['R-PRM-02'], reason: AT.REASONS[4], device: '4 devices · 1 card', orders: [], evidence: 'promo',
        redemptions: [['Kedai Lim Trading', 'Sun 8 Nov 18:02', 20], ['QuickMart 88', 'Sun 8 Nov 18:20', 20], ['Ah Seng Supplies', 'Sun 8 Nov 18:41', 20], ['Fresh & Co SG', 'Sun 8 Nov 19:03', 20], ['Jade Bakery', 'Sun 8 Nov 19:30', 20], ['LKY Hardware', 'Sun 8 Nov 19:52', 20]],
        signals: [['credit-card', 'danger', 'One card (Visa •• 0411) on 6 new accounts'], ['tag', 'danger', 'S$120.00 of discounts in under 2 hours'], ['map-pin', 'warn', 'All pickups within 300 m of Geylang Lorong 24']],
        trail: [tr('2026-11-08', '20:05', 'Case raised by rule R-PRM-02 · risk score 88'), tr('2026-11-09', '09:10', 'Assigned to Benjamin Lee')] },
      { id: 'FR-2204', type: 'Plate mismatch', kind: 'rider', subjectId: P.plate.id, subject: P.plate.name, sub: 'Pickup photo shows GBL 2290E, registered ' + P.plate.plate, risk: 58, raisedDate: '2026-11-07', raisedAt: '13:22', owner: 'Aisha Kamal', status: 'Open',
        rules: ['R-PLT-01'], reason: AT.REASONS[3], device: '••• 7B02 · 0 other accounts', orders: [delOf(P.plate) || near(P.plate, 4)].filter(Boolean), evidence: 'plate', plates: ['GBL 2290E', P.plate.plate],
        signals: [['car-front', 'warn', 'Plate in 2 pickup photos differs from the registered vehicle'], ['file-check', 'ok', 'Licence and insurance valid for the registered vehicle']],
        trail: [tr('2026-11-07', '13:22', 'Case raised by rule R-PLT-01 · risk score 58'), tr('2026-11-07', '14:00', 'Assigned to Aisha Kamal')] },
      { id: 'FR-2203', type: 'Card testing', kind: 'merchant', subjectId: null, subject: 'Speedy Parts Trading', sub: 'New business account · 14 card attempts', risk: 71, raisedDate: '2026-11-07', raisedAt: '02:14', owner: null, status: 'Open',
        rules: ['R-VEL-02'], reason: AT.REASONS[5], device: '••• E7D0 · 1 account', orders: [], evidence: 'card',
        attempts: [['02:09', 'Visa •• 1182', 'Declined · do not honour'], ['02:10', 'Visa •• 7740', 'Declined · insufficient funds'], ['02:10', 'Mastercard •• 0937', 'Approved S$1.00'], ['02:11', 'Visa •• 5521', 'Declined · stolen card'], ['02:12', 'Mastercard •• 6604', 'Approved S$1.00'], ['02:13', 'Visa •• 3318', 'Declined · do not honour']],
        signals: [['credit-card', 'warn', '14 card attempts in 6 minutes, 9 declined'], ['moon', 'warn', 'All attempts between 02:08 and 02:14'], ['user-x', 'warn', 'No bookings completed']],
        trail: [tr('2026-11-07', '02:14', 'Case raised by rule R-VEL-02 · risk score 71'), tr('2026-11-07', '02:15', 'Card payments paused automatically for this account')] },
      { id: 'FR-2202', type: 'Collusive cancellations', kind: 'rider', subjectId: P.cxl.id, subject: P.cxl.name, sub: 'With Maple Toys & Gifts · 7 cancels in 5 days', risk: 55, raisedDate: '2026-11-07', raisedAt: '18:40', owner: 'Aisha Kamal', status: 'Investigating',
        rules: ['R-CXL-01'], reason: AT.REASONS[7], device: '••• 2D88 · 0 other accounts', orders: [], evidence: 'cancels', merchantId: 'M-1078',
        cancels: [['Mon 2 Nov 10:12', 'Accepted, cancelled after 1 min'], ['Tue 3 Nov 11:05', 'Accepted, cancelled after 2 min'], ['Wed 4 Nov 10:48', 'Accepted, cancelled after 1 min'], ['Thu 5 Nov 14:20', 'Accepted, cancelled after 3 min'], ['Fri 6 Nov 10:30', 'Accepted, cancelled after 1 min']],
        signals: [['repeat', 'warn', 'Same rider and merchant on 7 cancelled jobs'], ['map-pin', 'warn', 'Rider seen at the pickup 20 min later with no job'], ['phone', 'warn', '4 masked calls before each cancel']],
        trail: [tr('2026-11-07', '18:40', 'Case raised by rule R-CXL-01 · risk score 55'), tr('2026-11-08', '10:00', 'Aisha Kamal started investigating')] },
      { id: 'FR-2201', type: 'Selfie re-check failed', kind: 'rider', subjectId: P.selfie.id, subject: P.selfie.name, sub: 'Possible account sharing', risk: 85, raisedDate: '2026-11-06', raisedAt: '07:12', owner: 'Benjamin Lee', status: 'Hold placed',
        rules: ['R-SLF-02'], reason: AT.REASONS[2], device: '••• 55C1 · 0 other accounts', orders: [], evidence: 'selfie',
        signals: [['scan-face', 'danger', 'Selfie re-check matched 41% (pass mark 85%)'], ['smartphone', 'warn', 'New device two days before the re-check'], ['clock', 'warn', 'Online 19 hours a day this week']],
        trail: [tr('2026-11-06', '07:12', 'Case raised by rule R-SLF-02 · risk score 85'), tr('2026-11-06', '08:05', 'Benjamin Lee placed a hold · FR-ACC'), tr('2026-11-06', '08:06', 'Rider notified with reason code and appeal link')] },
      { id: 'FR-2200', type: 'Fake proof of delivery', kind: 'rider', subjectId: P.pod.id, subject: P.pod.name, sub: 'Same photo on two deliveries', risk: 49, raisedDate: '2026-11-05', raisedAt: '19:55', owner: 'Aisha Kamal', status: 'Open',
        rules: ['R-POD-01'], reason: AT.REASONS[6], device: '••• 0A3F · 0 other accounts', orders: [delOf(P.pod), delOf(P.pod, 1)].filter(Boolean), evidence: 'pod',
        signals: [['image', 'warn', 'Drop-off photo hash matches an earlier job'], ['map-pin', 'neutral', 'GPS at drop-off was 40 m from the address']],
        trail: [tr('2026-11-05', '19:55', 'Case raised by rule R-POD-01 · risk score 49')] },
      { id: 'FR-2199', type: 'Waiting-fee pattern', kind: 'rider', subjectId: P.wait.id, subject: P.wait.name, sub: 'Waiting fee on 31 of 42 jobs', risk: 38, raisedDate: '2026-11-05', raisedAt: '09:00', owner: null, status: 'Open',
        rules: ['R-WAI-01'], reason: AT.REASONS[8], device: '••• 9E10 · 0 other accounts', orders: [], evidence: 'waiting',
        signals: [['timer', 'warn', 'Waiting fee requested on 74% of jobs (fleet 9%)'], ['map-pin', 'neutral', 'Arrival pings 150–400 m from the pickup']],
        trail: [tr('2026-11-05', '09:00', 'Case raised by rule R-WAI-01 · risk score 38')] },
      { id: 'FR-2198', type: 'Mock GPS detected', kind: 'rider', subjectId: 'R-20181', subject: (s.riders.find((x) => x.id === 'R-20181') || {}).name || 'Rider', sub: 'Rider R-20181', risk: 90, raisedDate: '2026-11-03', raisedAt: '12:10', owner: 'Benjamin Lee', status: 'Actioned', rules: ['R-GPS-01'], reason: AT.REASONS[0], orders: [], evidence: 'none', signals: [['triangle-alert', 'danger', 'Mock location app detected']], outcome: 'Suspended · appeal rejected', trail: [tr('2026-11-03', '12:10', 'Case raised'), tr('2026-11-03', '15:00', 'Rider suspended with FR-GPS')] },
      { id: 'FR-2196', type: 'Promo abuse', kind: 'promotion', subjectId: 'WELCOME10', subject: 'WELCOME10', sub: '2 accounts on one card', risk: 52, raisedDate: '2026-11-02', raisedAt: '10:30', owner: 'Benjamin Lee', status: 'Dismissed', rules: ['R-PRM-02'], reason: AT.REASONS[4], orders: [], evidence: 'none', signals: [['credit-card', 'warn', 'Shared card']], outcome: 'False positive · family members sharing a card', trail: [tr('2026-11-02', '10:30', 'Case raised'), tr('2026-11-02', '16:20', 'Dismissed as false positive')] },
      { id: 'FR-2194', type: 'Account sharing', kind: 'rider', subjectId: 'R-20666', subject: (s.riders.find((x) => x.id === 'R-20666') || {}).name || 'Rider', sub: 'Rider R-20666', risk: 83, raisedDate: '2026-10-30', raisedAt: '08:00', owner: 'Aisha Kamal', status: 'Actioned', rules: ['R-SLF-02'], reason: AT.REASONS[2], orders: [], evidence: 'none', signals: [['scan-face', 'danger', 'Selfie mismatch']], outcome: 'Suspended pending review', trail: [tr('2026-10-30', '08:00', 'Case raised'), tr('2026-10-30', '11:30', 'Rider suspended with FR-ACC')] },
      { id: 'FR-2192', type: 'Rooted device', kind: 'rider', subjectId: P.dr.id, subject: P.dr.name, sub: 'Rider ' + P.dr.id, risk: 44, raisedDate: '2026-10-28', raisedAt: '14:45', owner: 'Benjamin Lee', status: 'Dismissed', rules: ['R-DEV-03'], reason: AT.REASONS[1], orders: [], evidence: 'none', signals: [['smartphone', 'neutral', 'Developer options on']], outcome: 'False positive · developer options only, not rooted', trail: [tr('2026-10-28', '14:45', 'Case raised'), tr('2026-10-29', '09:10', 'Dismissed as false positive')] },
    ];
  });
  EM.seed('riskStats', { holdsToday: 2, confirmedMonth: 14, dismissedMonth: 5 });
  EM.seed('riskRules', [
    { id: 'R-GPS-01', checks: 'Mock location app or setting on the rider\'s phone', threshold: null, unit: '', on: true, action: 'Flag', flagged: 4, confirmed: 3 },
    { id: 'R-GPS-02', checks: 'Location jump faster than', threshold: 200, unit: 'km/h', on: true, action: 'Flag', flagged: 5, confirmed: 3 },
    { id: 'R-DEV-01', checks: 'Accounts on one device, at least', threshold: 2, unit: 'accounts', on: true, action: 'Flag', flagged: 2, confirmed: 1 },
    { id: 'R-DEV-03', checks: 'Rooted or modified device', threshold: null, unit: '', on: true, action: 'Flag', flagged: 3, confirmed: 2 },
    { id: 'R-PRM-01', checks: 'New-account promo redemptions per card in 7 days, above', threshold: 2, unit: 'redemptions', on: true, action: 'Flag and hold', flagged: 3, confirmed: 3 },
    { id: 'R-PRM-02', checks: 'One card used by several new accounts with a coupon, at least', threshold: 3, unit: 'accounts', on: true, action: 'Flag', flagged: 6, confirmed: 5 },
    { id: 'R-VEL-01', checks: 'Bookings by a new account in its first hour, above', threshold: 5, unit: 'bookings', on: true, action: 'Flag', flagged: 1, confirmed: 0 },
    { id: 'R-VEL-02', checks: 'Card attempts per account in 10 minutes, above', threshold: 4, unit: 'attempts', on: true, action: 'Flag and hold', flagged: 1, confirmed: 1 },
    { id: 'R-CXL-01', checks: 'Same rider and merchant cancellations in 7 days, at least', threshold: 4, unit: 'cancels', on: true, action: 'Flag', flagged: 1, confirmed: 0 },
    { id: 'R-PLT-01', checks: 'Plate in the pickup photo differs from the registered plate', threshold: null, unit: '', on: true, action: 'Flag', flagged: 1, confirmed: 1 },
    { id: 'R-SLF-02', checks: 'Selfie re-check similarity below', threshold: 85, unit: '%', on: true, action: 'Flag and hold', flagged: 1, confirmed: 1 },
    { id: 'R-POD-01', checks: 'Proof-of-delivery photo reused (image match)', threshold: null, unit: '', on: true, action: 'Flag', flagged: 1, confirmed: 0 },
    { id: 'R-WAI-01', checks: 'Waiting-fee requests above this share of jobs', threshold: 40, unit: '%', on: false, action: 'Flag', flagged: 1, confirmed: 0 },
  ]);

  /* ------------------------------------------------------------------ compliance */
  AT.DOC_TYPES = ['Vehicle insurance', 'Road tax', 'Driving licence', 'LTA inspection'];
  AT.DOC_TONE = { Expiring: 'warn', 'Renewal submitted': 'info', Renewed: 'ok', Suspended: 'danger' };
  EM.seed('compliance', (s) => {
    const r = EM.rng(2301);
    const P = AT.pickRiders(s);
    const exp = s.riders.filter((x) => x.docsExpiring && x.status !== 'Suspended');
    const docs = exp.map((x, i) => {
      const doc = x.vehicle === 'moto' && i % 4 === 3 ? 'Road tax' : AT.DOC_TYPES[i % 4];
      const num = doc === 'Vehicle insurance' ? 'POL-•• ' + r.int(1000, 9999) : doc === 'Road tax' ? x.plate : doc === 'Driving licence' ? 'S•••• ' + r.int(100, 999) + r.pick(['A', 'D', 'G', 'J']) : 'VI-•• ' + r.int(1000, 9999);
      return { id: 'DOC-' + (4100 + i), riderId: x.id, rider: x.name, vehicle: x.vehicle, doc, number: num, expiry: x.nextDocExpiry, status: i === 4 || i === 11 ? 'Renewal submitted' : 'Expiring', reminders: 1, lastReminder: '08:58', lastReminderDate: TODAY, uploaded: i === 4 || i === 11 ? 'Today 08:31' : null };
    });
    const injRider = P.injury;
    return {
      settings: { autoSuspend: true, schedule: '30, 14, 7 and 1 days before expiry', graceDays: 0 },
      docs,
      licence: [
        { id: 'LV-118', riderId: P.lic1.id, rider: P.lic1.name, licence: P.lic1.licence, vehicle: P.lic1.vehicle, unladen: 2640, issue: 'Body upgrade re-registered on 6 Nov: unladen 2,640 kg. Class 3 covers goods vehicles up to 2,500 kg unladen.', result: 'Mismatch', status: 'Open', found: 'Today 02:30' },
        { id: 'LV-117', riderId: P.lic2.id, rider: P.lic2.name, licence: P.lic2.licence, vehicle: P.lic2.vehicle, unladen: 2560, issue: 'Tailgate lift fitted: unladen now 2,560 kg. Needs Class 4.', result: 'Mismatch', status: 'Open', found: 'Yesterday 02:30' },
        { id: 'LV-115', riderId: P.lic3.id, rider: P.lic3.name, licence: P.lic3.licence, vehicle: P.lic3.vehicle, unladen: 2180, issue: 'Licence suspended on the LTA record (demerit points) from Sun 8 Nov.', result: 'Licence suspended', status: 'Open', found: 'Sun 8 Nov 02:30' },
        { id: 'LV-112', riderId: P.plate.id, rider: P.plate.name, licence: P.plate.licence, vehicle: P.plate.vehicle, unladen: null, issue: 'Plate GBL 2290E seen in pickup photos is not the registered vehicle ' + P.plate.plate + '. Linked to FR-2204.', result: 'Vehicle mismatch', status: 'Open', found: 'Sat 7 Nov 13:22' },
      ],
      licenceStats: { checked: 2937, lastRun: 'Today 02:30', passed: 2933 },
      workers: { records: 3268, active: 2937, inactive: 331, cpfMandatory: 1412, cpfOptIn: 494, cpfNotOpted: 1031, wica: { insurer: '[Insurer TBC]', policy: 'WICA-PW-2026-0418', covered: 2937, renews: '2027-03-31', premium: 0.18 }, newToday: 12 },
      cpfRuns: [['October 2026', 1906, 283400.85, 'Ready for review · due 14 Nov', 'warn'], ['September 2026', 1872, 268915.4, 'Submitted 13 Oct', 'ok'], ['August 2026', 1840, 262004.18, 'Submitted 12 Sep', 'ok']],
      injuries: [
        { id: 'WI-0031', riderId: injRider.id, rider: injRider.name, vehicle: injRider.vehicle, incident: '2026-11-05', at: '15:40', orderId: 'EM-481902', area: 'Paya Lebar', what: 'Hand injury while unloading crates at drop-off', evidence: 'Reported in app 15:52 · job statuses and GPS captured · medical certificate uploaded 6 Nov (3 days)', due: '2026-11-15', status: 'Open' },
        { id: 'WI-0029', rider: 'Rider R-2•••', incident: '2026-09-14', what: 'Twisted ankle on loading ramp', due: '2026-09-24', status: 'Closed', note: 'Reported in 6 days · insurer claim settled' },
      ],
      requests: [
        { id: 'DR-0149', type: 'Correction', from: 'Rider', name: P.dr.name, ref: P.dr.id, received: TODAY, due: '2026-11-24', status: 'New', detail: 'Correct the spelling of the legal name to match Myinfo' },
        { id: 'DR-0147', type: 'Access', from: 'Merchant user', name: 'Amanda Lee', org: 'Bloom & Co Florists', ref: 'M-1026', received: '2026-11-06', due: '2026-11-20', status: 'In progress', detail: 'Copy of all personal data held, including call recordings' },
        { id: 'DR-0146', type: 'Deletion', from: 'Customer', name: 'Kevin Goh', received: '2026-10-29', due: '2026-11-12', status: 'Done', closed: '2026-11-02', detail: 'Delete account and booking history (tax records kept 5 years)' },
        { id: 'DR-0144', type: 'Access', from: 'Recipient', name: 'Megan Chua', received: '2026-10-20', due: '2026-11-03', status: 'Done', closed: '2026-10-27', detail: 'Delivery records for her address' },
        { id: 'DR-0141', type: 'Withdraw consent', from: 'Customer', name: 'Daryl Ong', received: '2026-10-12', due: '2026-10-26', status: 'Done', closed: '2026-10-14', detail: 'Stop marketing messages' },
      ],
      breach: { open: 0, last: 'BR-0004 closed 14 Aug 2026 · PDPC notified within 3 days' },
      retention: [['GPS traces older than 180 days', '02:00', '1.2 M points deleted'], ['Call recordings older than 90 days', '02:10', '3,412 deleted'], ['Recipient names and phones older than 12 months', '02:20', '8,906 anonymised']],
      policies: [
        { id: 'pol-rider', name: 'Rider agreement v3.2', sub: 'Effective Thu 1 Oct 2026 · 2,906 of 2,937 accepted · 31 riders paused from jobs after Sun 15 Nov', status: '31 pending', tone: 'warn', pending: 31 },
        { id: 'pol-merch', name: 'Merchant terms v2.4', sub: 'Effective Tue 1 Sep 2026 · accepted by every active business account', status: 'Live', tone: 'ok' },
        { id: 'pol-priv', name: 'Privacy policy v2.1', sub: 'Effective Tue 1 Sep 2026 · consent logged for every user', status: 'Live', tone: 'ok' },
        { id: 'pol-prohib', name: 'Prohibited items policy v1.3', sub: 'Effective Wed 1 Jul 2026 · shown at booking with a declaration', status: 'Live', tone: 'ok' },
        { id: 'pol-rider33', name: 'Rider agreement v3.3', sub: 'Adds fatigue-break and bad-weather wording from the WSH advisory · in legal review', status: 'Draft', tone: 'neutral' },
      ],
      kycChecks: { 'M-1105': ['ACRA match', 'Director ID (Myinfo)', 'Bank statement pending'], 'M-1108': ['ACRA match', 'Director ID pending', 'Linked to FR-2206'] },
    };
  });

  /* ------------------------------------------------------------------ merchant invoices and credit notes */
  AT.INV_TONE = { Unpaid: 'warn', Overdue: 'danger', Paid: 'ok', 'Partially paid': 'info', 'Credit note': 'neutral', Issued: 'neutral', Applied: 'ok', Voided: 'neutral' };
  AT.invPaid = (d) => EM.round2(EM.sum(d.payments || [], (p) => p.amount));
  AT.invCredited = (d) => EM.round2(EM.sum(d.credits || [], (c) => c.amount));
  AT.invBalance = (d) => (d.kind === 'cn' ? 0 : Math.max(0, EM.round2(d.total - AT.invPaid(d) - AT.invCredited(d))));
  AT.invStatus = (d) => {
    if (d.kind === 'cn') return 'Credit note';
    const b = AT.invBalance(d);
    if (b <= 0.004) return 'Paid';
    if (d.due < TODAY) return 'Overdue';
    if (AT.invPaid(d) + AT.invCredited(d) > 0) return 'Partially paid';
    return 'Unpaid';
  };
  AT.invLabel = (d) => {
    if (d.kind === 'cn') return d.status;
    const st = AT.invStatus(d);
    if (st === 'Overdue') return 'Overdue ' + fmt.plural(EM.daysBetween(d.due, TODAY), 'day');
    if (st === 'Paid') { const last = (d.payments || []).slice(-1)[0]; return last ? 'Paid ' + fmt.dateShort(last.date) : 'Credited'; }
    return st;
  };
  AT.nextCN = (s) => {
    const nov = s.merchantInvoices.filter((d) => d.kind === 'cn' && d.id.startsWith('CN-2026-11-')).map((d) => parseInt(d.id.slice(-4), 10));
    return 'CN-2026-11-' + AT.pad(Math.max(0, ...nov) + 1);
  };
  AT.billingContact = (m) => (m.id === 'M-1042' ? { name: 'Priya Nair', role: 'Finance', email: 'priya.nair@kopilane.com.sg' } : { name: m.contact, role: 'Accounts', email: m.email });
  AT.PAY_METHODS = ['PayNow', 'Bank transfer', 'GIRO', 'Cheque'];

  EM.seed('merchantInvoices', (s) => {
    const r = EM.rng(7914);
    const docs = [];
    const termDays = (t) => (t === 'Net 15' ? 15 : t === 'Net 45' ? 45 : 30);
    const billed = s.merchants.filter((m) => m.plan !== 'Starter');
    const PERIODS = [['2026-10', '2026-11-01', '1–31 Oct 2026', 42], ['2026-09', '2026-10-01', '1–30 Sep 2026', 41], ['2026-08', '2026-09-01', '1–31 Aug 2026', 40]];
    const RESERVED = { '2026-10': 42, '2026-09': 35, '2026-08': 29 };
    const seq = { '2026-10': 41, '2026-09': 41, '2026-08': 40 };
    const numFor = (m, p) => { if (m.id === 'M-1042') return RESERVED[p[0]]; let n = seq[p[0]]--; if (n === RESERVED[p[0]]) n = seq[p[0]]--; return n; };
    const make = (m, p, idx, total, deliveriesHint) => {
      const per = m.ordersMTD ? m.gmvMTD / m.ordersMTD : 80;
      const n = deliveriesHint || Math.max(3, Math.round(total / Math.max(25, per)));
      const fees = EM.round2(n * 0.5), gst = EM.round2(fees * 0.09);
      const fares = EM.round2(total - fees - gst);
      return { kind: 'inv', id: 'INV-' + p[0] + '-' + AT.pad(numFor(m, p)), merchantId: m.id, merchant: m.name, period: p[0], periodLabel: p[2], issued: p[1], due: EM.addDays(p[1], termDays(m.terms)), terms: m.terms,
        deliveries: n, fares, fees, gst, total: EM.round2(fares + fees + gst), payments: [], credits: [], reminders: [], dunningPaused: false };
    };
    const LATE = { 'M-1031': [0.58, 0.42], 'M-1067': [0.56, 0.44], 'M-1110': [0.3, 0.36], 'M-1049': [0.62, 0.38] };
    const payOn = (inv, date, amount, method) => { inv.payments.push({ date, amount: EM.round2(amount), method: method || r.pick(['GIRO', 'Bank transfer', 'PayNow', 'GIRO']), ref: 'PAY-' + r.int(100000, 999999) }); };
    billed.forEach((m, idx) => {
      const O = Math.max(0, EM.round2(m.creditUsed - m.gmvMTD));
      const month = EM.round2(m.gmvMTD * r.float(1.02, 1.2));
      const isNew = m.since >= '2026-10-01';
      let oct, sep, aug;
      if (m.id === 'M-1042') {
        oct = make(m, PERIODS[0], idx, 7914.55, 98);
        Object.assign(oct, { fares: 7861.14, fees: 49, gst: 4.41, total: 7914.55, reminders: [{ date: '2026-11-01', at: '06:00', by: 'System', channel: 'Email', to: 'Priya Nair', what: 'Invoice emailed' }] });
      } else if (isNew) {
        oct = make(m, PERIODS[0], idx, O || 1660);
      } else if (LATE[m.id]) {
        /* late payers: October unpaid, September (and for one, August) overdue */
        const [fo, fs] = LATE[m.id];
        oct = make(m, PERIODS[0], idx, EM.round2(O * fo));
        sep = make(m, PERIODS[1], idx, EM.round2(O * fs));
        const rest = EM.round2(O - oct.total - sep.total);
        if (rest > 0.5) aug = make(m, PERIODS[2], idx, rest);
        else if (rest !== 0) { sep.total = EM.round2(sep.total + rest); sep.fares = EM.round2(sep.fares + rest); }
      } else if (O >= 1000) {
        oct = make(m, PERIODS[0], idx, O);
      } else {
        oct = make(m, PERIODS[0], idx, month);
        if (O > 0) payOn(oct, EM.addDays('2026-11-02', r.int(1, 7)), oct.total - O);
        else payOn(oct, EM.addDays('2026-11-02', r.int(0, 7)), oct.total);
      }
      docs.push(oct);
      if (isNew) return;
      /* Kopi Lane history matches the business-account page (M02): Sep S$7,206.90 paid 28 Oct, Aug S$6,988.15 paid 29 Sep */
      if (!sep) { sep = make(m, PERIODS[1], idx, m.id === 'M-1042' ? 7206.9 : EM.round2(month * r.float(0.86, 1.04)), m.id === 'M-1042' ? 91 : null); payOn(sep, m.id === 'M-1042' ? '2026-10-28' : EM.addDays(sep.due, -r.int(0, 6)), sep.total, m.id === 'M-1042' ? 'GIRO' : null); }
      docs.push(sep);
      if (!aug) { aug = make(m, PERIODS[2], idx, m.id === 'M-1042' ? 6988.15 : EM.round2(sep.total * r.float(0.86, 1.04)), m.id === 'M-1042' ? 88 : null); payOn(aug, m.id === 'M-1042' ? '2026-09-29' : EM.addDays(aug.due, -r.int(0, 5)), aug.total, m.id === 'M-1042' ? 'GIRO' : null); }
      docs.push(aug);
    });
    /* credit notes: November up to CN-2026-11-0011, so the next one is CN-2026-11-0012 */
    const cnRows = [
      ['CN-2026-10-0014', 'M-1007', '2026-10-21', 38, 'Late delivery goodwill', 'INV-2026-09', 'Grace Lim'],
      ['CN-2026-10-0015', 'M-1034', '2026-10-27', 52.4, 'Waiting fee reversed', 'INV-2026-09', 'Joyce Ong'],
      ['CN-2026-10-0016', 'M-1060', '2026-10-30', 25, 'Billing correction · duplicate booking', 'INV-2026-09', 'Michelle Tan'],
      ['CN-2026-11-0001', 'M-1013', '2026-11-02', 96, 'Service failure · rider no-show', null, 'Grace Lim'],
      ['CN-2026-11-0002', 'M-1022', '2026-11-02', 18.5, 'Waiting fee reversed', null, 'Joyce Ong'],
      ['CN-2026-11-0003', 'M-1081', '2026-11-03', 42, 'Late delivery goodwill', null, 'Vikram Nair'],
      ['CN-2026-11-0004', 'M-1056', '2026-11-04', 120, 'Claim settlement · CLM-10279', null, 'Daniel Koh'],
      ['CN-2026-11-0005', 'M-1019', '2026-11-05', 30, 'Billing correction · wrong vehicle charged', null, 'Michelle Tan'],
      ['CN-2026-11-0006', 'M-1097', '2026-11-05', 15, 'Late delivery goodwill', null, 'Joyce Ong'],
      ['CN-2026-11-0007', 'M-1070', '2026-11-06', 45, 'Service failure · late delivery', null, 'Grace Lim'],
      ['CN-2026-11-0008', 'M-1088', '2026-11-06', 22, 'Waiting fee reversed', null, 'Joyce Ong'],
      ['CN-2026-11-0009', 'M-1113', '2026-11-06', 64, 'Claim settlement · CLM-10284', null, 'Vikram Nair'],
      ['CN-2026-11-0010', 'M-1045', '2026-11-09', 12, 'Promotion not applied', null, 'Grace Lim'],
      ['CN-2026-11-0011', 'M-1038', '2026-11-09', 28, 'Billing correction · extra stop removed', null, 'Michelle Tan'],
    ];
    cnRows.forEach(([id, mid, date, amount, reason, invPrefix, by]) => {
      const m = s.merchants.find((x) => x.id === mid);
      const inv = invPrefix ? docs.find((d) => d.kind === 'inv' && d.merchantId === mid && d.id.startsWith(invPrefix)) : null;
      if (inv) { inv.credits.push({ id, amount }); if (inv.payments.length) inv.payments[inv.payments.length - 1].amount = EM.round2(inv.payments[inv.payments.length - 1].amount - amount); }
      docs.push({ kind: 'cn', id, merchantId: mid, merchant: m ? m.name : mid, issued: date, invoiceId: inv ? inv.id : null, appliesTo: inv ? null : 'November 2026 statement', amount, reason, status: inv ? 'Applied' : 'Issued', by });
    });
    return docs;
  });

  /* ------------------------------------------------------------------ roles and permissions */
  AT.MODULES = ['Live ops', 'Orders', 'Riders', 'Merchants', 'Pricing', 'Finance', 'Support', 'Risk', 'Compliance', 'Settings'];
  AT.LEVELS = ['Full', 'Edit', 'Draft', 'View', 'None'];
  AT.LEVEL_SUB = { Full: 'manage and configure', Edit: 'act on records', Draft: 'propose, needs approval', View: 'read only', None: 'no access' };
  AT.MONEY_MODULES = ['Pricing', 'Finance', 'Settings'];
  EM.seed('roles', () => {
    const A = (str) => str.split(' ').map((x) => ({ F: 'Full', E: 'Edit', D: 'Draft', V: 'View', '-': 'None' }[x]));
    const roles = [
      ['Super admin', 'F F F F F F F F F F', 'Roles, settings, keys · can be any second approver'],
      ['Management', 'V V V V V V V V V -', 'Read-only dashboards and reports'],
      ['Ops manager', 'F E E V D V E - - -', 'Refunds to S$50 · claims to S$200 · dispatch settings'],
      ['Ops agent', 'V E V V - - V - - -', 'Order changes · refunds to S$20'],
      ['Dispatcher', 'E E V - - - - - - -', 'Assign and reassign · refunds to S$20'],
      ['Rider ops', 'V V F - - - - - V -', 'Applications, suspensions, broadcasts · may unmask NRIC'],
      ['Support agent', '- V V V - - E - - -', 'Tickets · small refunds to S$20'],
      ['Support lead', 'V E E V - - F - - -', 'Refunds and claims to S$1,000 · appeals'],
      ['Finance lead', '- V V E V F V - V -', 'Refunds to S$5,000 · payouts, CPF and credit need a second approver'],
      ['Finance analyst', '- V V V V E V - - -', 'Prepares payouts and invoices (maker) · cannot approve'],
      ['Pricing analyst', 'V V - V F - - - - -', 'Rate cards, zones, coupons · going live needs a second approver'],
      ['Account manager', '- V - E V V V - - -', 'Business accounts, contract rates · credit requests go to Finance'],
      ['Risk analyst', 'V V E V - - V F - -', 'Fraud cases, blacklists · holds need a reason code'],
      ['Compliance officer', '- V V V - V V V F -', 'Data requests, breach register · may unmask NRIC'],
    ].map(([name, lv, limits]) => { const a = A(lv); const access = {}; AT.MODULES.forEach((m, i) => { access[m] = a[i]; }); return { name, access, limits }; });
    const has = (role, list) => list.includes(role);
    const P = [
      ['orders.view', 'Orders', 'View orders', false, (r) => roles.find((x) => x.name === r).access.Orders !== 'None'],
      ['orders.edit', 'Orders', 'Edit and cancel orders', false, (r) => ['Full', 'Edit'].includes(roles.find((x) => x.name === r).access.Orders)],
      ['refund.20', 'Orders', 'Refund up to S$20', true, (r) => has(r, ['Super admin', 'Ops manager', 'Ops agent', 'Dispatcher', 'Support agent', 'Support lead', 'Finance lead'])],
      ['refund.50', 'Orders', 'Refund up to S$50', true, (r) => has(r, ['Super admin', 'Ops manager', 'Support lead', 'Finance lead'])],
      ['refund.1000', 'Orders', 'Refund up to S$1,000', true, (r) => has(r, ['Super admin', 'Support lead', 'Finance lead'])],
      ['riders.approve', 'Riders', 'Approve rider applications', false, (r) => has(r, ['Super admin', 'Rider ops'])],
      ['riders.suspend', 'Riders', 'Suspend riders', false, (r) => has(r, ['Super admin', 'Rider ops', 'Risk analyst'])],
      ['pii.nric', 'Riders', 'Unmask NRIC', true, (r) => has(r, ['Super admin', 'Rider ops', 'Compliance officer'])],
      ['merch.edit', 'Merchants', 'Edit business accounts', false, (r) => has(r, ['Super admin', 'Account manager', 'Finance lead'])],
      ['merch.credit', 'Merchants', 'Change credit limits', true, (r) => has(r, ['Super admin', 'Finance lead'])],
      ['pricing.edit', 'Pricing', 'Edit rate cards (draft)', false, (r) => has(r, ['Super admin', 'Pricing analyst', 'Ops manager'])],
      ['pricing.publish', 'Pricing', 'Publish rate cards', true, (r) => has(r, ['Super admin', 'Pricing analyst'])],
      ['fin.payouts', 'Finance', 'Approve payouts', true, (r) => has(r, ['Super admin', 'Finance lead'])],
      ['fin.cpf', 'Finance', 'Submit CPF run', true, (r) => has(r, ['Super admin', 'Finance lead'])],
      ['fin.payments', 'Finance', 'Record payments and credit notes', true, (r) => has(r, ['Super admin', 'Finance lead', 'Finance analyst'])],
      ['claims.200', 'Support', 'Decide claims up to S$200', true, (r) => has(r, ['Super admin', 'Ops manager', 'Support lead'])],
      ['claims.1000', 'Support', 'Decide claims up to S$1,000', true, (r) => has(r, ['Super admin', 'Support lead'])],
      ['risk.hold', 'Risk', 'Place holds and freeze accounts', false, (r) => has(r, ['Super admin', 'Risk analyst'])],
      ['data.export', 'Data', 'Export PII', true, (r) => has(r, ['Super admin', 'Compliance officer'])],
      ['audit.view', 'Data', 'View audit log', false, (r) => has(r, ['Super admin', 'Management', 'Ops manager', 'Finance lead', 'Risk analyst', 'Compliance officer'])],
      ['staff.manage', 'Settings', 'Invite and manage staff', true, (r) => has(r, ['Super admin', 'Ops manager'])],
      ['roles.edit', 'Settings', 'Edit roles and permissions', true, (r) => has(r, ['Super admin'])],
    ].map(([id, group, label, money, fn]) => { const grant = {}; roles.forEach((x) => { grant[x.name] = !!fn(x.name); }); return { id, group, label, money, grant }; });
    return { list: roles, perms: P, pending: [], lastReview: '2026-10-01' };
  });

  /* ------------------------------------------------------------------ older audit history (read-only archive shown with s.audit) */
  EM.seed('auditArchive', () => {
    const D = (d) => '2026-11-0' + d;
    const rows = [
      [D(9), '17:05', 'Michelle Tan', 'Approved payout batch (first approval)', 'PB-2026-W45', 'Maker Felicia Ho · waiting for second approver'],
      [D(9), '16:40', 'Aisha Kamal', 'Suspended rider', 'R-20455', 'Documents expired · FR-DOC'],
      [D(9), '15:58', 'Joyce Ong', 'Issued goodwill credit', 'EM-482102', 'S$8.00 · waiting time over limit'],
      [D(9), '15:22', 'Kenneth Yeo', 'Submitted rate card for approval', 'Rate card v13', '6 changes · effective Tue 1 Dec 2026'],
      [D(9), '14:10', 'Benjamin Lee', 'Unmasked NRIC', 'APP-77088', 'Reason: identity check · viewed 40 s'],
      [D(9), '12:45', 'Daniel Koh', 'Changed dispatch radius', 'Zone · West', '6 km → 8 km during peak'],
      [D(9), '11:30', 'System', 'Credit hold applied', 'M-1031', 'UrbanNest Furniture · invoice overdue 40 days'],
      [D(9), '10:05', 'Vikram Nair', 'Assigned claim', 'CLM-10293', 'To Daniel Koh · evidence review'],
      [D(9), '09:12', 'Hafiz Rahman', 'Reassigned order', 'EM-482201', 'Rider no-show · offered to 4 riders'],
      [D(9), '08:30', 'Grace Lim', 'Updated merchant contact', 'M-1019', 'Billing email changed'],
      [D(8), '20:05', 'System', 'Raised fraud case', 'FR-2205', 'Rule R-PRM-02 · risk score 88'],
      [D(8), '18:12', 'Ryan Teo', 'Cancelled order', 'EM-481955', 'Customer request · no fee'],
      [D(8), '11:40', 'Sarah Chua', 'Approved role change', 'Ryan Teo', 'Second approval · Dispatcher → Ops agent'],
      [D(8), '10:00', 'Aisha Kamal', 'Started investigation', 'FR-2202', 'Collusive cancellations'],
      [D(7), '16:30', 'Michelle Tan', 'Recorded payment', 'INV-2026-09-0041', 'Bank transfer · Greenleaf Grocers'],
      [D(7), '14:10', 'Cheryl Ng (merchant)', 'Filed claim', 'CLM-10294', 'Monitor screen cracked · S$420.00'],
      [D(7), '13:22', 'System', 'Raised fraud case', 'FR-2204', 'Rule R-PLT-01 · risk score 58'],
      [D(7), '09:00', 'Kenneth Yeo', 'Created promotion', 'NEWBIZ20', 'S$20 off first booking · new business accounts'],
      [D(6), '17:45', 'Felicia Ho', 'Prepared invoices', 'October 2026 statements', '24 invoices · S$214,880.10'],
      [D(6), '11:20', 'Siti Rahman (merchant)', 'Filed claim', 'CLM-10293', '1 carton crushed · S$50.00'],
      [D(6), '11:05', 'Vikram Nair', 'Approved claim', 'CLM-10284', 'S$64.00 · credit note CN-2026-11-0009'],
      [D(6), '08:05', 'Benjamin Lee', 'Placed hold', 'FR-2201', 'FR-ACC · account sharing'],
      [D(5), '15:52', 'Rider app', 'Reported work injury', 'WI-0031', 'Hand injury while unloading'],
      [D(5), '10:15', 'Sarah Chua', 'Reset MFA', 'Hafiz Rahman', 'New phone'],
      [D(4), '16:30', 'Daniel Koh', 'Approved claim (partial)', 'CLM-10279', 'S$120.00 of S$200.00 · rider deduction'],
      [D(4), '09:40', 'Michelle Tan', 'Submitted GST return', 'GST F5 · Jul–Sep 2026', 'Filed with IRAS'],
      [D(3), '14:10', 'Vikram Nair', 'Rejected claim', 'CLM-10276', 'Packaging not suitable for transport'],
      [D(3), '11:00', 'Sarah Chua', 'Invited staff', 'Felicia Ho', 'Finance analyst · Finance'],
      [D(2), '10:00', 'Benjamin Lee', 'Fulfilled data request', 'DR-0146', 'Deletion · tax records kept'],
      [D(1), '06:00', 'System', 'Issued invoices', 'October 2026 statements', '24 invoices emailed'],
    ];
    return rows.map(([date, at, actor, action, target, detail], i) => ({ id: 'AU-' + (90370 - i * 3), date, at, actor, action, target, detail }));
  });

  /* ------------------------------------------------------------------ audit helpers */
  AT.actorType = (e) => (e.actor === 'System' ? 'System' : /\(merchant\)/i.test(e.actor) ? 'Merchant' : /\(rider\)|^Rider app/i.test(e.actor) ? 'Rider' : 'Staff');
  AT.sourceOf = (e) => { const t = AT.actorType(e); return t === 'System' ? 'System' : t === 'Merchant' ? 'Merchant app' : t === 'Rider' ? 'Rider app' : 'Admin web · MFA'; };
  AT.moduleOf = (e) => {
    const t = String(e.target || ''), a = String(e.action || '');
    if (/role|staff|MFA|permission|signed out|invite|deactivat|reactivat/i.test(a)) return 'Settings';
    if (/credit hold|credit limit/i.test(a)) return 'Finance';
    if (/dispatch|alert|needs-ops/i.test(a)) return 'Live ops';
    if (/^CLM-|^TCK-/.test(t) || /claim|ticket/i.test(a)) return 'Support';
    if (/^FR-/.test(t) || /fraud|rule|hold|freeze|device/i.test(a)) return 'Risk';
    if (/^PB-|^CPF|^INV-|^CN-|GST|statement/i.test(t) || /payout|invoice|payment|credit note|CPF/i.test(a)) return 'Finance';
    if (/^DR-|^WI-|^DOC|^LV-|audit pack|document/i.test(t + ' ' + a) || /NRIC|data request|reminder|renewed|MOM|policy/i.test(a)) return 'Compliance';
    if (/^EM-/.test(t)) return 'Orders';
    if (/^M-\d/.test(t) || /merchant/i.test(a)) return 'Merchants';
    if (/^R-\d|^APP-/.test(t) || /rider/i.test(a)) return 'Riders';
    if (/zone|rate card|surcharge|promo|NEWBIZ|WELCOME/i.test(t + ' ' + a)) return 'Pricing';
    return 'Live ops';
  };
})();
