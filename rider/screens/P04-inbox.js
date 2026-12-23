/* P04 · Inbox — s.inbox grouped by date, filter chips, unread dots, message sheet (marks read, actions like
   "View payout" → /wallet, "Upload road tax" → /documents), mark all read, per-message menu (read/unread, delete). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const RO = window.RO;
  const fmt = EM.fmt;

  const FILTERS = [
    { id: 'all', label: 'All' }, { id: 'money', label: 'Money' }, { id: 'docs', label: 'Documents' },
    { id: 'safety', label: 'Safety' }, { id: 'promo', label: 'Promotions' }, { id: 'support', label: 'Support' },
  ];
  const KIND = { money: ['ok', 'Money'], docs: ['warn', 'Documents'], safety: ['red', 'Safety'], promo: ['info', 'Promotions'], support: ['', 'Support'] };
  const dayLabel = (d) => (d === EM.TODAY ? 'Today' : d === EM.addDays(EM.TODAY, -1) ? 'Yesterday' : fmt.date(d));

  /* What each message lets you do next */
  function actionsFor(m) {
    const t = (m.title + ' ' + m.body).toLowerCase();
    const a = [];
    if (m.action) {
      if (m.action.legal) a.push({ label: m.action.label, icon: 'file-text', run: () => RO.openLegal(m.action.legal) });
      else if (m.action.incidents) a.push({ label: m.action.label, icon: 'shield-check', run: () => RO.openIncidents() });
      else a.push({ label: m.action.label, icon: 'arrow-right', href: m.action.href });
    } else if (m.kind === 'money' && /slip/.test(t)) a.push({ label: 'View earnings slip', icon: 'file-text', href: '/earnings/slip/2026-10' });
    else if (m.kind === 'money') a.push({ label: 'View payout', icon: 'landmark', href: '/wallet' });
    else if (m.kind === 'docs' && /road tax/.test(t)) a.push({ label: 'Upload road tax', icon: 'upload', href: '/documents?doc=roadtax' });
    else if (m.kind === 'docs') a.push({ label: 'Open documents', icon: 'file-text', href: '/documents' });
    else if (/appeal/.test(t)) a.push({ label: 'View performance', icon: 'gauge', href: '/performance' });
    else if (m.kind === 'promo' && /refer/.test(t)) a.push({ label: 'Copy code AHMAD4821', icon: 'copy', run: () => RO.copy('AHMAD4821', 'Referral code') });
    else if (m.kind === 'promo') a.push({ label: 'Open job board', icon: 'calendar-days', href: '/board' });
    else if (m.kind === 'safety') a.push({ label: 'Safety and SOS', icon: 'shield-alert', href: '/sos' });
    return a;
  }
  const extra = (m, s) => {
    const t = (m.title + ' ' + m.body).toLowerCase();
    if (m.kind === 'money' && /payout on/.test(t)) { const po = s.payouts.find((p) => p.status === 'Scheduled'); return po && h(EM.Summary, { rows: [['Week', po.week], ['Jobs', String(po.jobs)], ['Pay date', fmt.date(po.payDate)], ['To', s.rider.bank.name + ' ' + s.rider.bank.acct]], total: ['Payout', fmt.money(po.amount)] }); }
    if (m.kind === 'promo' && /peak bonus/.test(t)) return h(EM.Summary, { rows: [['When', 'Fri 13 to Sun 15 Nov'], ['Target', '8 truck jobs'], ['Bonus', 'S$40.00, paid with that week']] });
    return null;
  };

  function MessageSheet({ m, close }) {
    const s = EM.useStore();
    const [tone, cat] = KIND[m.kind] || ['', 'Message'];
    const acts = actionsFor(m);
    return html`<div class="modal-bd col" style="gap:14px">
        <div class="row gap-12"><span class="list-row" style="padding:0;min-height:0;border:0;width:auto"><span class=${'ico ' + tone}>${EM.icon(m.icon || 'bell', 20)}</span></span>
          <span class="col gap-2"><span class="tiny muted">${cat} · ${dayLabel(m.date)}, ${m.time}</span><b class="h3">${m.title}</b></span></div>
        <p class="body">${m.body}</p>
        ${extra(m, s)}
      </div>
      <div class="modal-ft">
        ${acts.map((a, i) => html`<button type="button" key=${i} class="btn btn-primary" onClick=${() => { close(); if (a.href) EM.go(a.href); if (a.run) setTimeout(a.run, 60); }}>${EM.icon(a.icon, 18)}${a.label}</button>`)}
        <button type="button" class="btn btn-secondary" onClick=${() => close()}>Close</button>
      </div>`;
  }

  function Inbox() {
    const s = EM.useStore();
    const [f, setF] = useState('all');
    const all = s.inbox.slice().sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    const list = all.filter((m) => f === 'all' || m.kind === f);
    const unread = all.filter((m) => m.unread).length;
    const groups = EM.groupBy(list, 'date');
    const promosOff = s.rider.settings.promos === false;

    const open = (m) => {
      if (m.unread) EM.set((st) => { const x = st.inbox.find((y) => y.id === m.id); if (x) x.unread = false; });
      EM.sheet({ title: null, render: (close) => h(MessageSheet, { m, close }) });
    };
    const markAll = () => { EM.set((st) => st.inbox.forEach((m) => { m.unread = false; })); EM.toast('All messages marked as read'); };
    const toggleRead = (m) => EM.set((st) => { const x = st.inbox.find((y) => y.id === m.id); x.unread = !x.unread; });
    const del = async (m) => {
      if (!(await EM.confirm({ title: 'Delete this message?', message: '"' + m.title + '" will be removed from your inbox.', confirmLabel: 'Delete', danger: true }))) return;
      EM.set((st) => { st.inbox = st.inbox.filter((y) => y.id !== m.id); });
      EM.toast('Message deleted', { tone: 'info' });
    };

    const right = h(EM.Menu, {
      align: 'right', width: 220,
      trigger: (toggle) => html`<button type="button" class="icon-btn round" aria-label="Inbox options" onClick=${toggle}>${EM.icon('ellipsis-vertical', 22)}</button>`,
      items: [{ label: 'Mark all as read', icon: 'check-check', onClick: markAll, disabled: !unread }, { label: 'Notification settings', icon: 'settings', href: '/me' }],
    });

    return html`<${EM.Screen} title="Inbox" sub=${unread ? unread + ' unread' : 'All caught up'} tab="inbox" right=${right} pad=${false}>
      <div style="position:sticky;top:0;z-index:2;background:var(--paper-alt);padding:12px 20px 8px">
        <div class="chips scroll" role="tablist" aria-label="Filter messages">
          ${FILTERS.map((x) => { const n = x.id === 'all' ? unread : all.filter((m) => m.kind === x.id && m.unread).length; return h(EM.Chip, { key: x.id, sm: true, on: f === x.id, onClick: () => setF(x.id) }, html`${x.label}${n > 0 ? html`<span class="badge" style="height:16px;min-width:16px;font-size:10px;margin-left:2px">${n}</span>` : x.id === 'promo' && promosOff ? html`<span class="tiny muted" style="margin-left:2px">Muted</span>` : null}`); })}
        </div>
      </div>
      <div class="col gap-12" style="padding:4px 20px 24px">
        ${unread > 0 && f === 'all' && html`<div class="row between"><span class="tiny muted">${fmt.plural(unread, 'unread message')}</span><button type="button" class="btn btn-link btn-sm" onClick=${markAll}>${EM.icon('check-check', 15)}Mark all read</button></div>`}
        ${list.length === 0 && h(EM.Empty, { icon: 'inbox', title: 'No messages here', sub: f === 'promo' && promosOff ? 'Promotions are muted. Turn them on in Me.' : 'Messages in this category will show up here.', action: f !== 'all' && html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => setF('all')}>Show all messages</button>` })}
        ${Object.keys(groups).map((d) => html`<section class="col gap-6" key=${d} aria-label=${dayLabel(d)}>
          <span class="tiny strong muted upper" style="padding:4px 2px 0">${dayLabel(d)}</span>
          <div class="m-card" style="padding:0">${groups[d].map((m, i) => {
            const [tone] = KIND[m.kind] || [''];
            return html`<div key=${m.id} class="row-t" style=${'position:relative;' + (i ? 'border-top:1px solid var(--line-soft);' : '') + (m.unread ? 'background:#FFFBFB;' : '') + (i === 0 ? 'border-radius:14px 14px 0 0;' : '') + (i === groups[d].length - 1 ? 'border-radius:0 0 14px 14px;' : '')}>
              <button type="button" class="row-t gap-12 grow" style="border:0;background:none;padding:14px 4px 14px 16px;text-align:left;cursor:pointer;color:inherit;min-width:0" onClick=${() => open(m)} aria-label=${(m.unread ? 'Unread: ' : '') + m.title}>
                <span class="list-row" style="padding:0;min-height:0;border:0;width:auto"><span class=${'ico ' + tone}>${EM.icon(m.icon || 'bell', 20)}</span></span>
                <span class="grow col gap-2" style="min-width:0">
                  <span class="row between gap-8"><span class=${'small ellipsis ' + (m.unread ? 'bold' : 'strong')}>${m.title}</span><span class="tiny muted nowrap">${m.time}</span></span>
                  <span class="tiny muted ro-clamp2">${m.body}</span>
                </span>
              </button>
              <div style="padding:10px 6px 0 0;display:flex;flex-direction:column;align-items:center;gap:6px">
                ${h(EM.Menu, { align: 'right', width: 190,
                  trigger: (toggle) => html`<button type="button" class="icon-btn round" style="width:32px;height:32px" aria-label=${'Options for ' + m.title} onClick=${toggle}>${EM.icon('ellipsis', 18, { color: '#616161' })}</button>`,
                  items: [{ label: m.unread ? 'Mark as read' : 'Mark as unread', icon: m.unread ? 'mail-open' : 'mail', onClick: () => toggleRead(m) }, '-', { label: 'Delete', icon: 'trash-2', danger: true, onClick: () => del(m) }] })}
                ${m.unread && html`<span class="live-dot red" aria-hidden="true" style="width:8px;height:8px"></span>`}
              </div>
            </div>`;
          })}</div>
        </section>`)}
        ${promosOff && (f === 'all' || f === 'promo') && list.length > 0 && html`<div class="note neutral" style="align-items:center">${EM.icon('bell-off', 18)}<span class="grow">Promotions are muted. Operations messages always come through.</span><a class="btn btn-link btn-sm" href="#/me">Settings</a></div>`}
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/inbox', Inbox, { code: 'P04', title: 'Inbox', flow: 'me' });
})();
