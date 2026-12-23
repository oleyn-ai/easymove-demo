/* D04 · Claim status — status, progress steps, evidence, messages with the claims team, callback,
   add evidence, withdraw. Also /app/claims (all claims, hidden from the guide). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useRef, useEffect } = EM;
  const fmt = EM.fmt;
  const MA = window.MA;

  const INI = (name) => { const f = String(name || '').split(',')[0].trim(); return { Nur: 'NA', Joyce: 'JO' }[f] || fmt.initials(f); };
  const SLOTS = ['Today, 14:00–16:00', 'Today, 16:00–18:00', 'Tomorrow, 09:00–11:00', 'Tomorrow, 14:00–16:00'];

  function steps(c) {
    const tl = c.timeline || [];
    const first = (tl[0] || [])[0] || MA.dow(c.opened) + ', ' + (c.openedAt || '');
    const rev = tl.find((t) => /assigned|review/i.test(t[1]));
    const since = c.reviewSince || (rev ? rev[0] : null);
    const decide = 'Decision by ' + MA.dow(c.decideBy);
    if (/withdrawn/i.test(c.status)) {
      const w = tl.find((t) => /withdrawn/i.test(t[1]));
      return [{ t: 'Submitted', sub: first, st: 'done' }, { t: 'Withdrawn', sub: w ? w[0] : MA.dow(c.withdrawn || EM.TODAY), desc: 'You withdrew this claim. You can report the issue again from the order.', st: 'bad' }];
    }
    const approved = !/submitted|review/i.test(c.status);
    const resolved = /resolved/i.test(c.status);
    const amt = c.credit != null ? c.credit : c.amount;
    if (approved) {
      const a = tl.find((t) => /approved/i.test(t[1]));
      return [
        { t: 'Submitted', sub: first, st: 'done' },
        { t: 'Reviewed', sub: since ? 'From ' + since : 'By the claims team', st: 'done' },
        { t: 'Approved · ' + fmt.money(amt), sub: a ? a[0] : MA.dow(c.resolved || EM.TODAY), st: 'done' },
        { t: 'Payout to original method', sub: resolved ? 'Credited on your ' + fmt.month(c.opened).split(' ')[0] + ' statement' : fmt.money(amt) + ' credit note on your November statement', st: resolved ? 'done' : 'cur', cur: !resolved },
      ];
    }
    if (/submitted/i.test(c.status)) {
      return [
        { t: 'Submitted', sub: first, desc: 'We\'re assigning your claim to the claims team. This usually takes a few minutes.', st: 'cur', cur: true },
        { t: 'In review', sub: 'Next', st: 'todo' },
        { t: decide, sub: 'Upcoming', st: 'todo' },
        { t: 'Payout to original method', sub: 'Credited on your business credit statement', st: 'todo' },
      ];
    }
    return [
      { t: 'Submitted', sub: first, st: 'done' },
      { t: 'In review', sub: since ? 'Since ' + since : 'Now', desc: 'Our claims team is checking the photos and the rider\'s notes.', st: 'cur', cur: true },
      { t: decide, sub: 'Upcoming', st: 'todo' },
      { t: 'Payout to original method', sub: 'Credited on your business credit statement', st: 'todo' },
    ];
  }

  function Chat({ c, chat, open }) {
    const s = EM.state();
    const [msg, setMsg] = useState('');
    const end = useRef();
    const typing = MA.typing[c.id];
    useEffect(() => { if (end.current && chat.length > 3) end.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [chat.length, typing]);
    const send = () => { if (!msg.trim()) return; MA.sendClaimMsg(c.id, msg); setMsg(''); };
    let lastDay = null;
    return html`<section class="ma-card col gap-12" aria-label="Support">
      <div class="col gap-2"><h2 class="ma-ct" style="font-size:17px">Support</h2><span class="tiny muted">${open ? 'Ticket stays open until your claim is closed' : 'This ticket is closed. Messages stay here for your records.'}</span></div>
      <div class="divider"></div>
      <div class="col gap-12" role="log" aria-live="polite">
        ${chat.map((m, i) => {
          const sep = m.day && m.day !== lastDay ? html`<span class="micro muted center-t" key=${'d' + i}>${m.day}</span>` : null;
          lastDay = m.day || lastDay;
          if (m.from === 'sys') return html`${sep}<span class="ma-bub sys" key=${i}>${m.text} · ${m.time}</span>`;
          if (m.from === 'me') return html`${sep}<div class="col gap-4" style="align-items:flex-end" key=${i}><div class="ma-bub me">${m.text}</div><span class="micro muted">${m.name || MA.first(s.user.name)} · ${m.time}</span></div>`;
          return html`${sep}<div class="row-t gap-10" key=${i}>
            <span class="avatar ink" style="width:36px;height:36px;font-size:12px">${INI(m.name)}</span>
            <div class="col gap-4 grow" style="min-width:0"><span class="tiny"><b>${m.name}</b><span class="muted"> · ${m.time}</span></span><div class="ma-bub them" style="max-width:100%">${m.text}</div></div></div>`;
        })}
        ${typing && html`<div class="row gap-10"><span class="avatar ink" style="width:36px;height:36px;font-size:12px">NA</span><span class="ma-typing" aria-label="Support is typing"><i></i><i></i><i></i></span></div>`}
        <span ref=${end}></span>
      </div>
      ${open && html`<form class="row gap-8" onSubmit=${(e) => { e.preventDefault(); send(); }}>
        <input class="input" style="height:44px;border-radius:999px;padding:0 16px" placeholder="Reply to support" aria-label="Reply to support" value=${msg} onInput=${(e) => setMsg(e.target.value)} />
        <button type="submit" class="icon-btn round" style=${'width:44px;height:44px;flex:none;' + (msg.trim() ? 'background:var(--ink);color:#fff' : 'background:var(--neutral-bg);color:var(--ink-faint)')} aria-label="Send reply" disabled=${!msg.trim()}>${EM.icon('send', 18)}</button>
      </form>`}
    </section>`;
  }

  function ClaimStatus({ params }) {
    const s = EM.useStore();
    const c = s.claims.find((x) => x.id === params.id);
    if (!c) return html`<${EM.Screen} title="Claim status" back="/app/claims">${h(EM.Empty, { icon: 'search-x', title: 'Claim not found', sub: params.id + ' is not in this account.', action: html`<a class="btn btn-secondary btn-sm" href="#/app/claims">All claims</a>` })}</${EM.Screen}>`;
    const o = s.orders.find((x) => x.id === c.order);
    const open = MA.isOpen(c);
    const chat = s.claimChats[c.id] || [];
    const ev = MA.evidence(c);
    const st = steps(c);
    const others = s.claims.filter((x) => x.id !== c.id);

    const addEvidence = () => EM.camera({ title: 'Add evidence', hint: 'Photo of the goods, packaging or an invoice', onCapture: (shot) => {
      EM.set((st2) => {
        const cc = st2.claims.find((x) => x.id === c.id);
        const n = cc.evidence.filter((e) => typeof e === 'object' ? /^Your photo/.test(e.label) : /^Your photo/.test(e)).length + 1;
        cc.evidence.push({ label: 'Your photo ' + n, kind: 'load', seed: shot.seed, ts: shot.ts });
        const i = cc.timeline.findIndex((t) => /^By /.test(t[0]));
        cc.timeline.splice(i >= 0 ? i : cc.timeline.length, 0, [MA.stamp(), 'Photo added by ' + st2.user.name]);
        (st2.claimChats[c.id] = st2.claimChats[c.id] || []).push({ from: 'sys', text: 'You added a photo', time: EM.nowHM(), day: fmt.dayShort(EM.TODAY) });
      });
      EM.toast('Photo added to ' + c.id, { sub: 'The claims team can see it now.' });
    } });
    const callback = async () => {
      if (c.callback) {
        if (await EM.confirm({ title: 'Cancel the callback?', message: 'We won\'t call you ' + c.callback.toLowerCase() + '.', confirmLabel: 'Cancel callback', cancelLabel: 'Keep it', danger: true })) {
          EM.set(() => { c.callback = null; }); EM.toast('Callback cancelled', { tone: 'info' });
        }
        return;
      }
      const slot = await EM.confirm({ title: 'Request a callback', message: 'A claims specialist will call ' + s.user.phone + '.', confirmLabel: 'Request callback', input: { label: 'When suits you?', type: 'select', options: SLOTS, placeholder: 'Choose a time' } });
      if (!slot) return;
      EM.set((st2) => {
        c.callback = slot;
        const i = c.timeline.findIndex((t) => /^By /.test(t[0]));
        c.timeline.splice(i >= 0 ? i : c.timeline.length, 0, [MA.stamp(), 'Callback requested for ' + slot.toLowerCase()]);
        (st2.claimChats[c.id] = st2.claimChats[c.id] || []).push({ from: 'sys', text: 'Callback requested · ' + slot, time: EM.nowHM(), day: fmt.dayShort(EM.TODAY) });
      });
      EM.toast('Callback requested', { sub: slot + ' · ' + s.user.phone });
    };
    const withdraw = async () => {
      if (!(await EM.confirm({ title: 'Withdraw ' + c.id + '?', message: 'We\'ll stop reviewing this claim and close the support ticket. You can report the issue again from the order.', confirmLabel: 'Withdraw claim', cancelLabel: 'Keep claim', danger: true }))) return;
      MA.withdrawClaim(c.id);
      EM.toast(c.id + ' withdrawn', { tone: 'info' });
    };

    const sub = [c.order, c.type, c.unit || c.summary, fmt.money(c.amount)].filter(Boolean);
    const footer = html`<button type="button" class="btn btn-primary btn-block" onClick=${() => EM.back(o ? '/app/orders/' + o.id : '/app/orders')}>Done</button>`;

    return html`<${EM.Screen} title="Claim status" back=${o ? '/app/orders/' + o.id : '/app/claims'} footer=${footer}>
      <div class="col gap-16">
        <div class="col gap-4">
          <div class="row gap-10 wrap"><h1 class="ma-h1" style="font-size:24px;line-height:30px">Claim ${c.id}</h1>${h(EM.Status, { s: /^Approved/.test(c.status) ? 'Approved' : /^Resolved/.test(c.status) ? 'Resolved' : c.status })}</div>
          <span class="small muted">${o ? html`<a href=${'#/app/orders/' + o.id} class="strong">${c.order}</a>` : c.order} · ${sub.slice(1).join(' · ')}</span>
        </div>

        <section class="ma-card" aria-label="Claim progress">
          ${st.map((x, i) => html`<div key=${i} class=${EM.cx('ma-cstep', x.st === 'done' && 'done', x.st === 'cur' && 'cur', x.st === 'bad' && 'bad')}>
            <span class="d">${x.st === 'done' ? EM.icon('check', 15, { stroke: 3 }) : x.st === 'bad' ? EM.icon('x', 14, { stroke: 3 }) : null}</span>
            <div class="col gap-2 grow" style="min-width:0">
              <span class="h3" style=${x.st === 'todo' ? 'color:var(--ink)' : ''}>${x.t}${x.cur ? html` <span class="muted" style="font-weight:500">(current)</span>` : null}</span>
              <span class="tiny muted">${x.sub}</span>
              ${x.desc && html`<span class="small" style="margin-top:4px">${x.desc}</span>`}
            </div></div>`)}
        </section>

        <section class="ma-card col gap-12" aria-label="Evidence">
          <div class="row between"><h2 class="ma-ct" style="font-size:17px">Evidence</h2><span class="tiny muted">${fmt.plural(ev.length, 'item')}</span></div>
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
            ${ev.map((e, i) => html`<div class="col gap-4" key=${i}>
              ${e.kind === 'doc' ? html`<button type="button" class="ma-tile" style="height:80px;cursor:pointer" onClick=${() => o && EM.sheet({ title: 'Order timeline', sub: o.id, body: h(EM.Timeline, { items: o.timeline.map(([t, x]) => ({ time: t, title: x })) }) })} aria-label=${'Open ' + e.label}>${EM.icon('file-text', 22)}Timeline</button>`
              : h(EM.Photo, { seed: e.seed, w: '100%', h: 80, onClick: () => EM.viewPhoto({ seed: e.seed, title: e.label, stamp: (e.ts ? 'Tue, 10 Nov 2026 · ' + e.ts : fmt.date(c.opened)) + ' · GPS tagged' }), label: 'Open ' + e.label })}
              <span class="micro muted ellipsis">${e.label}</span></div>`)}
          </div>
          ${open && html`<button type="button" class="btn btn-secondary btn-sm" onClick=${addEvidence}>${EM.icon('image-plus', 16)}Add more evidence</button>`}
        </section>

        <${Chat} c=${c} chat=${chat} open=${open} />

        ${open && html`<div class="col gap-6">
          <button type="button" class="btn btn-secondary btn-block" onClick=${callback}>${EM.icon(c.callback ? 'phone-forwarded' : 'phone', 18)}${c.callback ? 'Callback requested' : 'Request a callback'}</button>
          <span class="tiny muted center-t">${c.callback ? c.callback + ' on ' + s.user.phone + ' · tap to cancel' : 'We\'ll call you back on ' + s.user.phone + '.'}</span>
        </div>`}

        <section class="ma-card col gap-12" aria-label="Activity">
          <h2 class="ma-ct" style="font-size:17px">Activity</h2>
          ${h(EM.Timeline, { items: c.timeline.map(([t, x]) => ({ time: null, title: x, sub: t, state: /^By /.test(t) ? 'todo' : /withdrawn/i.test(x) ? 'danger' : 'done' })) })}
        </section>

        <div class="ma-group">
          ${h(MA.Row, { icon: 'files', title: 'All claims', sub: others.length ? fmt.plural(others.length, 'other claim') + ' · ' + others.map((x) => x.id).slice(0, 2).join(', ') : 'No other claims', href: '/app/claims' })}
          ${o && h(MA.Row, { icon: 'package', title: 'Order ' + o.id, sub: MX_route(o), href: '/app/orders/' + o.id })}
        </div>

        ${open && html`<button type="button" class="btn btn-ghost" style="color:var(--red-deep);align-self:center" onClick=${withdraw}>Withdraw claim</button>`}
      </div>
    </${EM.Screen}>`;
  }
  const MX_route = (o) => window.MX.routeLabel(o);

  function Claims() {
    const s = EM.useStore();
    const [f, setF] = useState('all');
    const list = s.claims.filter((c) => f === 'all' || (f === 'open' ? MA.isOpen(c) : !MA.isOpen(c)));
    const newClaim = () => MA.pick({
      title: 'Which order?', sub: 'Choose a completed delivery',
      onPick: (id) => EM.go('/app/orders/' + id + '/report'),
      options: s.orders.filter((x) => x.stage === 'completed').slice(0, 14).map((x) => ({ id: x.id, label: x.id + ' · ' + MA.dow(x.date), sub: window.MX.routeLabel(x), right: html`<span class="small strong">${fmt.money(x.total)}</span>` })),
    });
    return html`<${EM.Screen} title="Claims" sub=${s.company.name} back="/app/account" footer=${html`<button type="button" class="btn btn-primary btn-block" onClick=${newClaim}>${EM.icon('plus', 18)}Report an issue</button>`}>
      <div class="col gap-12">
        ${h(EM.Tabs, { kind: 'seg', block: true, value: f, onChange: setF, tabs: [{ id: 'all', label: 'All', count: s.claims.length }, { id: 'open', label: 'Open', count: s.claims.filter(MA.isOpen).length }, { id: 'closed', label: 'Closed' }] })}
        ${list.length === 0 && h(EM.Empty, { icon: 'shield-check', title: 'No claims here', sub: 'Claims you report from an order show here.' })}
        ${list.map((c) => html`<a key=${c.id} class="ma-ocard ma-omain" href=${'#/app/claims/' + c.id}>
          <div class="row between gap-8"><span class="ref" style="font-size:16px">${c.id}</span><span class="price" style="font-size:16px">${fmt.money(c.amount)}</span></div>
          <span style="font-weight:500">${c.type} · ${c.summary}</span>
          <span class="small muted">${c.order} · opened ${MA.dow(c.opened)}${MA.isOpen(c) ? ' · decision by ' + MA.dow(c.decideBy) : ''}</span>
          <div class="row gap-6 mt-4">${h(EM.Status, { s: c.status })}</div>
        </a>`)}
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/claims/:id', ClaimStatus, { code: 'D04', title: 'Claim status', flow: 'account', surface: 'app', demo: '/app/claims/CLM-10293' });
  EM.screen('/app/claims', Claims, { title: 'Claims', flow: 'account', surface: 'app', hidden: true });
})();
