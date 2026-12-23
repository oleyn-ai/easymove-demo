/* merchant area helpers (_account.js) — orders, claims, billing, account and the recipient page.
   window.MA: formatting, claims lifecycle, rebook, recipient tracking helpers, shared sheets (masked call, QR).
   Extra seeded state: claimChats, refunds, acct (preferences), track (recipient notes + ratings). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const fmt = EM.fmt;
  const G = EM.geo;
  const MA = (window.MA = window.MA || {});
  const MX = () => window.MX;

  /* ------------------------------------------------------------ styles for this area */
  const css = `
.ma-bighd{flex-direction:column;align-items:stretch;padding:12px 20px 0;gap:0}
.ma-bighd.nb{padding-bottom:14px}
.ma-h1{font-family:var(--sora);font-size:26px;line-height:32px;font-weight:700;letter-spacing:-0.02em;margin:0}
.ma-tabs{display:flex;justify-content:space-between;margin-top:8px}
.ma-tab{display:flex;align-items:center;gap:6px;height:44px;padding:0 2px;border:0;border-bottom:3px solid transparent;background:none;font-weight:600;font-size:14px;color:var(--ink-soft);cursor:pointer;white-space:nowrap}
.ma-tab:hover{color:var(--ink)}
.ma-tab.on{color:var(--ink);border-bottom-color:var(--red)}
.ma-cnt{min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:#EEEEEE;color:var(--ink);font-size:11px;font-weight:700;display:inline-flex;align-items:center;justify-content:center}
.ma-tab.on .ma-cnt{background:var(--red);color:#fff}
.ma-gh{font-size:13px;line-height:18px;font-weight:600;color:var(--ink-soft);margin:6px 0 0}
.ma-ocard{position:relative;background:#fff;border:1px solid var(--line);border-radius:var(--r-card);transition:border-color .15s}
.ma-ocard:hover{border-color:#BDBDBD}
.ma-omain{display:flex;flex-direction:column;gap:4px;padding:16px;color:inherit}
.ma-omain:hover{color:inherit}
.ma-oact{position:absolute;right:14px;bottom:13px}
.ma-card{background:#fff;border:1px solid var(--line);border-radius:var(--r-card);padding:16px}
.ma-card.flush{padding:0;overflow:hidden}
.ma-ct{font-family:var(--sora);font-size:18px;line-height:24px;font-weight:600;letter-spacing:-0.02em;margin:0}
.ma-sec{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600;margin:0}
.ma-sec>i{width:22px;height:22px;border-radius:999px;background:var(--ink);color:#fff;font-style:normal;font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex:none}
.ma-radio{display:flex;align-items:center;gap:12px;width:100%;min-height:44px;padding:0 14px;border:0;border-bottom:1px solid var(--line);background:#fff;text-align:left;font-size:15px;font-weight:500;color:var(--ink);cursor:pointer}
.ma-radio:last-child{border-bottom:0}
.ma-radio.on{background:var(--red-tint)}
.ma-radio>.rd{width:20px;height:20px;border-radius:999px;border:2px solid #9E9E9E;flex:none;display:flex;align-items:center;justify-content:center}
.ma-radio.on>.rd{border-color:var(--red)}
.ma-radio.on>.rd::after{content:"";width:10px;height:10px;border-radius:999px;background:var(--red)}
.ma-radio:disabled{color:var(--ink-faint);cursor:not-allowed}
.ma-group{border:1px solid var(--line);border-radius:var(--r-card);overflow:hidden;background:#fff}
.ma-row{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;padding:10px 16px;border:0;border-bottom:1px solid var(--line-soft);background:#fff;text-align:left;color:var(--ink);cursor:pointer;font-size:15px}
.ma-row:last-child{border-bottom:0}
.ma-row:hover{background:#FCFCFC;color:var(--ink)}
.ma-row .ri{color:var(--ink);display:flex;flex:none}
.ma-step{display:flex;align-items:center;border:1.5px solid var(--line);border-radius:var(--r-btn);height:52px;overflow:hidden;background:#fff}
.ma-step>button{width:44px;height:100%;border:0;background:var(--paper-alt);display:flex;align-items:center;justify-content:center;color:var(--ink);cursor:pointer;flex:none}
.ma-step>button:disabled{color:var(--ink-faint);cursor:not-allowed}
.ma-step>span{flex:1;text-align:center;font-weight:600;font-size:15px;white-space:nowrap}
.ma-ev{background:var(--ok-bg);border-radius:var(--r-card);padding:14px;display:flex;flex-direction:column;gap:12px}
.ma-tile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;border-radius:10px;background:#EEEEEE;color:var(--ink-soft);font-size:12px;font-weight:500;text-align:center;padding:8px;border:1px solid #E0E0E0}
.ma-thumb{position:relative;flex:none}
.ma-thumb>.x{position:absolute;top:-6px;right:-6px;width:24px;height:24px;border-radius:999px;border:2px solid #fff;background:var(--ink);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
.ma-add{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:56px;border:1.5px dashed #BDBDBD;border-radius:var(--r-card);background:#fff;font-size:15px;font-weight:600;color:var(--ink);cursor:pointer}
.ma-add:hover{border-color:var(--red);background:var(--red-tint)}
.ma-cstep{display:flex;gap:12px;position:relative;padding-bottom:18px}
.ma-cstep:last-child{padding-bottom:0}
.ma-cstep>.d{width:24px;height:24px;border-radius:999px;flex:none;display:flex;align-items:center;justify-content:center;position:relative;z-index:1;background:#fff;border:2px solid #BDBDBD}
.ma-cstep.done>.d{background:var(--ok);border-color:var(--ok);color:#fff}
.ma-cstep.cur>.d{border-color:var(--red);border-width:2.5px}
.ma-cstep.cur>.d::after{content:"";width:10px;height:10px;border-radius:999px;background:var(--red)}
.ma-cstep.bad>.d{background:var(--neutral-bg);border-color:#9E9E9E;color:var(--ink-soft)}
.ma-cstep:not(:last-child)::before{content:"";position:absolute;left:11px;top:24px;bottom:0;border-left:2px dashed #CFCFCF}
.ma-cstep.done:not(:last-child)::before{border-left:2px solid var(--ok)}
.ma-bub{max-width:82%;padding:10px 14px;border-radius:16px;font-size:14px;line-height:20px}
.ma-bub.them{background:var(--paper-alt);border-top-left-radius:6px}
.ma-bub.me{background:var(--ink);color:#fff;border-top-right-radius:6px;align-self:flex-end}
.ma-bub.sys{background:none;color:var(--ink-soft);font-size:12px;text-align:center;align-self:center;max-width:100%;padding:0}
.ma-typing{display:inline-flex;gap:4px;padding:12px 14px;background:var(--paper-alt);border-radius:16px;border-top-left-radius:6px;align-self:flex-start}
.ma-typing>i{width:6px;height:6px;border-radius:999px;background:#9E9E9E;animation:em-pulse 1.2s infinite}
.ma-typing>i:nth-child(2){animation-delay:.2s}.ma-typing>i:nth-child(3){animation-delay:.4s}
.ma-pstep{display:flex;flex-direction:column;align-items:flex-start;gap:6px;flex:1;min-width:0}
.ma-dots{display:flex;align-items:center}
.ma-dots>.c{width:28px;height:28px;border-radius:999px;display:flex;align-items:center;justify-content:center;flex:none;background:#fff;border:2px solid #BDBDBD}
.ma-dots>.c.done{background:var(--ok);border-color:var(--ok);color:#fff}
.ma-dots>.c.cur{border-color:var(--red);border-width:2.5px}
.ma-dots>.c.cur::after{content:"";width:12px;height:12px;border-radius:999px;background:var(--red)}
.ma-dots>.l{flex:1;height:2px;background:#BDBDBD;margin:0 4px}
.ma-dots>.l.done{background:var(--ok)}
.ma-bars{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.ma-bars>div{display:flex;flex-direction:column;gap:6px;min-width:0}
.ma-bars>div>span:first-child{height:4px;border-radius:999px;background:#E0E0E0}
.ma-bars>div.on>span:first-child{background:var(--red)}
.ma-code{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.ma-code>span{height:64px;border:1.5px solid var(--line);border-radius:12px;background:var(--paper-alt);display:flex;align-items:center;justify-content:center;font-family:var(--sora);font-size:30px;font-weight:700}
.ma-check{width:56px;height:56px;border-radius:999px;background:var(--ok-bg);color:var(--ok);display:flex;align-items:center;justify-content:center}
.ma-qr{background:#fff;border:1px solid var(--line);border-radius:16px;padding:14px;display:flex;align-items:center;justify-content:center}
.ma-trackhd{flex-direction:column;align-items:stretch;padding:10px 20px 12px;gap:6px}
.ma-mapwrap{position:relative;border-radius:var(--r-card) var(--r-card) 0 0;overflow:hidden}
.ma-mapbtn{position:absolute;right:12px;bottom:12px;z-index:3}
.ma-kv{display:grid;grid-template-columns:minmax(110px,38%) 1fr;gap:8px 12px;font-size:13.5px;line-height:19px}
.ma-kv>dt{color:var(--ink-soft);margin:0}
.ma-kv>dd{margin:0;font-weight:500;overflow-wrap:anywhere}
.ma-foot{display:flex;align-items:center;gap:10px}
.ma-foot .btn{height:52px;font-size:16px}
.ma-foot .grow,.ma-grow{flex:1 1 0;min-width:0}
`;
  try { const st = document.createElement('style'); st.setAttribute('data-area', 'account'); st.textContent = css; document.head.appendChild(st); } catch (e) { /* ignore */ }

  /* ------------------------------------------------------------ extra seeded state */
  EM.seed('claimChats', {
    'CLM-10293': [
      { from: 'sys', text: 'Support ticket opened for claim CLM-10293', time: '11:20', day: 'Fri 6 Nov' },
      { from: 'support', name: 'Nur, EasyMove Support', text: 'Hi Siti, thanks for the photos. We\'ve asked the rider for his drop-off notes and will update you by Fri, 13 Nov.', time: '10:40', day: 'Mon 9 Nov' },
      { from: 'me', name: 'Siti', text: 'Thanks. Our outlet manager can confirm by phone.', time: '10:44', day: 'Mon 9 Nov' },
    ],
    'CLM-10241': [
      { from: 'support', name: 'Joyce, EasyMove Claims', text: 'Hi Hui Min, the trip log confirms the delivery arrived 42 minutes after the quoted time. We have approved S$20.00 as a credit on your October statement.', time: '16:40', day: 'Sat 24 Oct' },
      { from: 'me', name: 'Hui Min', text: 'Thank you, noted.', time: '17:02', day: 'Sat 24 Oct' },
    ],
  });
  EM.seed('refunds', [
    { id: 'RF-2291', order: 'EM-481540', amount: 8.5, reason: 'Wrong charge adjustment', detail: 'Duplicate CBD surcharge', credit: 'CN-2026-11-0007', requested: '2026-11-03', approved: '2026-11-05', stage: 'credit' },
  ]);
  EM.seed('acct', {
    language: 'English',
    notif: { push: true, sms: true, email: true, extra: true, delivered: true, invoices: true, team: true },
    security: { pin: true, biometrics: true, twoStep: true },
    privacy: { marketing: false, analytics: true, location: true },
    giro: false, limitRequest: null,
  });
  EM.seed('track', {
    'EM-482913:1': { note: 'Call Jason on arrival.' },
    'EM-482913:2': { note: 'Basement, next to the lift lobby' },
  });

  /* Merchant notifications should not pop up on the recipient's phone (surface "track").
     Pushes meant for the recipient pass { track: true }. */
  const rawPush = EM.push;
  EM.push = (o) => {
    const r = EM.route && EM.route();
    const surf = r && r.meta && r.meta.surface;
    if (surf === 'track' && !(o && o.track)) return;
    if (surf !== 'track' && o && o.track) return;
    return rawPush(o);
  };

  /* ------------------------------------------------------------ small utils */
  MA.hash = (s) => { let x = 7; for (const ch of String(s)) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return x; };
  MA.seed = (s) => MA.hash(s) % 10;
  MA.copy = (text, label) => {
    try { if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {}); } catch (e) { /* ignore */ }
    EM.toast((label || 'Copied') + ' copied', { sub: text });
  };
  MA.dow = (iso) => fmt.dow(iso) + ', ' + fmt.dateShort(iso);
  MA.stamp = () => fmt.dayShort(EM.TODAY) + ', ' + EM.nowHM();
  MA.dayLabel = (iso, time) => {
    if (iso === EM.TODAY) return 'Today' + (time ? ', ' + time : '');
    if (iso === EM.addDays(EM.TODAY, -1)) return 'Yesterday' + (time ? ', ' + time : '');
    return MA.dow(iso);
  };
  MA.first = (name) => { const w = String(name || '').split(' '); return w.length === 3 && (EM.POOL.last || []).includes(w[2]) ? w[0] + ' ' + w[1] : w[0]; };
  MA.unit = (desc, n) => {
    const w = String(desc || 'items').split(' ').pop().toLowerCase();
    const map = { supplies: 'carton', equipment: 'item', boxes: 'box', dispensers: 'dispenser' };
    const one = map[w] || (w.endsWith('s') ? w.slice(0, -1) : 'item');
    return n + ' ' + (n === 1 ? one : one === 'box' ? 'boxes' : one + 's');
  };
  MA.validPhone = (v) => { let d = String(v || '').replace(/\D/g, ''); if (d.length === 10 && d.startsWith('65')) d = d.slice(2); return d.length === 8 && /^[3689]/.test(d) ? '+65 ' + d.slice(0, 4) + ' ' + d.slice(4) : null; };
  MA.validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim());
  MA.validPostal = (v) => /^\d{6}$/.test(String(v || '').trim());
  /* a time for new order events that never goes before the order's last event (the golden story runs ahead of the demo clock) */
  MA.storyHM = (o) => { const now = EM.nowMins(); if (!o || o.date !== EM.TODAY || !o.timeline || !o.timeline.length) return fmt.hm(now); const last = fmt.toMins(o.timeline[o.timeline.length - 1][0]); return fmt.hm(Math.max(now, last + 1)); };
  /* favourites and workspace live in the mobile app's shared `mb` state (seeded by _booking.js) */
  MA.favs = (s) => ((s || EM.state()).mb || {}).favs || [];
  MA.toggleFav = (id) => EM.set((st) => { st.mb = st.mb || {}; const f = st.mb.favs || []; st.mb.favs = f.includes(id) ? f.filter((x) => x !== id) : f.concat([id]); });
  MA.workspace = (s) => ((s || EM.state()).mb || {}).workspace || 'business';
  MA.setWorkspace = (w) => EM.set((st) => { st.mb = st.mb || {}; st.mb.workspace = w; if (st.draft) st.draft.payment = w === 'personal' ? 'visa' : 'credit'; });
  MA.payLabel = (o) => (/business credit/i.test(o.payment || '') ? 'Business credit (Net 30)' : o.payment || 'Business credit (Net 30)');

  /* ------------------------------------------------------------ orders */
  MA.tabOf = (o) => (o.stage === 'scheduled' ? 'scheduled' : o.stage === 'completed' ? 'completed' : o.stage === 'cancelled' ? 'cancelled' : 'ongoing');
  MA.pickedAt = (o) => o.pickedAt || ((o.timeline || []).find((t) => /^Picked up/.test(t[1])) || [])[0] || null;
  MA.stopEta = (o, k) => {
    const st = o.stops[k];
    if (st && st.status === 'delivered' && st.deliveredAt) return st.deliveredAt;
    if (o.golden) return ['10:00', '10:15'][k] || '10:15';
    const p = MA.pickedAt(o);
    const base = p ? fmt.toMins(p) : o.eta ? fmt.toMins(o.eta) + 10 : EM.nowMins() + 20;
    return fmt.hm(base + 18 * (k + 1));
  };
  MA.pickupEta = (o) => (o.golden ? '09:43' : o.eta ? fmt.hm(fmt.toMins(o.eta) + 10) : fmt.hm(EM.nowMins() + 20));
  MA.when = (o) => {
    if (o.stage === 'completed') return MA.dayLabel(o.date, o.deliveredAt);
    if (o.stage === 'scheduled') return MA.dayLabel(o.scheduledDate || o.date, o.scheduledAt);
    return MA.dayLabel(o.date, o.time);
  };
  MA.etaLine = (o) => {
    const r = o.rider ? MA.first(o.rider.name) : 'Rider';
    if (o.stage === 'matching') return 'Offered to 6 nearby riders';
    if (o.stage === 'scheduled') return 'Pickup at ' + o.scheduledAt + ' · rider assigned 30 min before';
    if (MX().pendingExtra(o)) return r + ' asked for an extra charge';
    if (o.stage === 'accepted') return r + ' arrives at ' + o.pickup.name + ' ' + (o.eta || '');
    if (o.stage === 'at_pickup') return r + ' is loading at ' + o.pickup.name;
    if (o.stage === 'picked_up') { const k = o.stopsDone || 0; return 'Heading to ' + o.stops[k].name + ' · ETA ' + MA.stopEta(o, k); }
    return '';
  };
  MA.orderText = (o) => [o.id, o.reference, o.pickup.name, o.pickup.area, o.department, o.bookedBy, o.items && o.items.desc, o.rider && o.rider.name]
    .concat(o.stops.map((s) => [s.name, s.area, s.recipient, s.address].join(' '))).join(' ').toLowerCase();
  MA.claimOf = (o) => { if (!o || !o.claim) return null; return EM.state().claims.find((c) => c.id === o.claim) || null; };
  MA.isOpen = (c) => !!c && /submitted|review/i.test(c.status);
  MA.claimBadge = (c) => {
    if (!c) return null;
    if (/submitted/i.test(c.status)) return { label: 'Claim submitted', tone: 'info' };
    if (/review/i.test(c.status)) return { label: 'Claim in review', tone: 'warn' };
    if (/withdrawn/i.test(c.status)) return { label: 'Claim withdrawn', tone: 'neutral' };
    if (/declin/i.test(c.status)) return { label: 'Claim declined', tone: 'danger' };
    return { label: 'Claim approved', tone: 'ok' };
  };
  MA.refundFor = (id) => (EM.state().refunds || []).find((r) => r.order === id) || null;

  /* Rebook: copy an order into the booking draft and open the review step. */
  MA.rebook = (o) => {
    const P = EM.state().places;
    const byName = (n) => P.find((p) => p.name === n);
    MX().setDraft((d) => {
      Object.keys(d).forEach((k) => delete d[k]);
      Object.assign(d, MX().newDraft(), {
        golden: !!o.golden,
        pickup: Object.assign({}, byName(o.pickup.name) || {}, EM.clone(o.pickup)),
        stops: o.stops.map((s) => ({ name: s.name, area: s.area, address: s.address, recipient: s.recipient, phone: s.phone, pod: s.pod || 'signature', notes: s.notes || '' })),
        vehicle: o.vehicle, helpers: o.helpers || 0, addons: (o.addons || []).slice(), items: EM.clone(o.items || {}), notes: o.notes || '',
        department: o.department, reference: o.reference, payment: 'credit', when: 'now', scheduledDate: EM.TODAY, scheduledAt: '14:00', promo: null,
      });
    });
    EM.toast('Details copied from ' + o.id, { tone: 'info', sub: 'Check the route and time, then book.' });
    EM.go('/app/book/review');
  };

  /* ------------------------------------------------------------ claims */
  MA.ISSUES = [
    { id: 'damaged', label: 'Damaged item', type: 'Damaged goods', items: true, amount: 'declared' },
    { id: 'missing', label: 'Missing item', type: 'Missing items', items: true, amount: 'declared' },
    { id: 'late', label: 'Late delivery', type: 'Late delivery', items: false, amount: 'total' },
    { id: 'behaviour', label: 'Rider behaviour', type: 'Rider behaviour', items: false, amount: null },
    { id: 'charge', label: 'Wrong charge', type: 'Wrong charge', items: false, amount: 'total' },
    { id: 'other', label: 'Something else', type: 'Other', items: false, amount: 'optional' },
  ];
  MA.nextClaimId = () => 'CLM-' + (Math.max(10300, ...EM.state().claims.map((c) => Number(c.id.slice(4)) || 0)) + 1);
  const addEvent = (c, text, when) => {
    const i = c.timeline.findIndex((t) => /^By /.test(t[0]));
    const row = [when || MA.stamp(), text];
    if (i >= 0) c.timeline.splice(i, 0, row); else c.timeline.push(row);
  };
  MA.evidence = (c) => (c.evidence || []).map((e, i) => {
    if (typeof e === 'object') return e;
    const doc = /timeline|log|invoice/i.test(e);
    return { label: e, kind: doc ? 'doc' : 'load', seed: MA.seed(c.id + e + i) };
  });
  MA.submitClaim = (d) => {
    const s = EM.state();
    const o = MX().order(d.order);
    const id = MA.nextClaimId();
    const now = MA.stamp();
    const decideBy = EM.addDays(EM.TODAY, 3);
    const issue = MA.ISSUES.find((x) => x.id === d.issue);
    const evidence = [{ label: 'Pickup photo', kind: 'load', seed: MA.seed(o.id + 'pick'), auto: true }]
      .concat(o.stops.filter((st, i) => d.stop == null || d.stop === i).map((st) => ({ label: 'Drop-off photo · ' + st.name, kind: 'load', seed: MA.seed(o.id + st.name), auto: true })))
      .concat([{ label: 'Order timeline', kind: 'doc', seed: 1, auto: true }])
      .concat(d.photos.map((p, i) => ({ label: 'Your photo ' + (i + 1), kind: 'load', seed: p.seed, ts: p.ts })));
    const claim = {
      id, order: o.id, type: issue.type, summary: d.summary, detail: d.desc, amount: d.amount || 0, status: 'Submitted',
      opened: EM.TODAY, openedAt: EM.nowHM(), decideBy, stop: d.stop, items: d.items || null, unit: d.unit || null, contact: d.contact, by: s.user.name, evidence,
      timeline: [[now, 'Claim submitted by ' + s.user.name], [now, 'Pickup and drop-off photos attached automatically']]
        .concat(d.photos.length ? [[now, fmt.plural(d.photos.length, 'photo') + ' added by you']] : [])
        .concat([['By ' + fmt.dayShort(decideBy), 'Decision']]),
    };
    EM.set((st) => {
      st.claims.unshift(claim);
      const oo = st.orders.find((x) => x.id === o.id);
      oo.claim = id; oo.timeline.push([MA.storyHM(oo), 'Claim ' + id + ' opened']);
      st.claimChats[id] = [{ from: 'sys', text: 'Support ticket opened for claim ' + id, time: EM.nowHM(), day: fmt.dayShort(EM.TODAY) }];
    });
    setTimeout(() => MA.toReview(id), 6000);
    return claim;
  };
  MA.toReview = (id) => {
    const c = EM.state().claims.find((x) => x.id === id);
    if (!c || c.status !== 'Submitted') return;
    EM.set((s) => {
      c.status = 'In review'; c.reviewSince = MA.stamp();
      addEvent(c, 'Assigned to the claims team (Joyce Ong)');
      (s.claimChats[id] = s.claimChats[id] || []).push({ from: 'support', name: 'Joyce, EasyMove Claims', text: 'Hi ' + MA.first(s.user.name) + ', I\'m Joyce from the claims team. I\'m reviewing ' + id + ' now and will update you by ' + MA.dow(c.decideBy) + '.', time: EM.nowHM(), day: fmt.dayShort(EM.TODAY) });
      s.notifications.unshift({ id: EM.uid('N-'), unread: true, icon: 'shield-alert', title: 'Claim ' + id + ' is in review', body: 'We will decide by ' + MA.dow(c.decideBy) + '.', time: EM.nowHM(), date: EM.TODAY, href: '/app/claims/' + id });
    });
    EM.push({ title: 'Claim ' + id + ' is in review', body: 'Joyce from the claims team is checking your evidence. Decision by ' + MA.dow(c.decideBy) + '.', href: '/app/claims/' + id });
  };
  MA.typing = {};
  const REPLIES = [
    'Thanks, I\'ve added that to the claim. Joyce from the claims team will see it today.',
    'Noted. If we need to confirm anything we\'ll call your outlet manager first.',
    'Got it. The rider\'s drop-off notes are in, and we\'re comparing them with your photos now.',
    'Thanks for the extra detail. We\'re still on track to decide by Fri, 13 Nov.',
  ];
  MA.sendClaimMsg = (id, text) => {
    const t = String(text || '').trim(); if (!t) return;
    EM.set((s) => { (s.claimChats[id] = s.claimChats[id] || []).push({ from: 'me', name: MA.first(s.user.name), text: t, time: EM.nowHM(), day: fmt.dayShort(EM.TODAY) }); });
    setTimeout(() => { MA.typing[id] = true; EM.set(() => {}); }, 700);
    setTimeout(() => {
      MA.typing[id] = false;
      EM.set((s) => {
        const list = s.claimChats[id];
        const n = list.filter((m) => m.from === 'support').length;
        list.push({ from: 'support', name: 'Nur, EasyMove Support', text: REPLIES[n % REPLIES.length], time: EM.nowHM(), day: fmt.dayShort(EM.TODAY) });
      });
    }, 2600);
  };
  MA.supportReply = (id, text) => {
    const c = EM.state().claims.find((x) => x.id === id); if (!c) return;
    EM.set((s) => {
      (s.claimChats[id] = s.claimChats[id] || []).push({ from: 'support', name: 'Joyce, EasyMove Claims', text, time: EM.nowHM(), day: fmt.dayShort(EM.TODAY) });
      s.notifications.unshift({ id: EM.uid('N-'), unread: true, icon: 'message-circle', title: 'New message on ' + id, body: text, time: EM.nowHM(), date: EM.TODAY, href: '/app/claims/' + id });
    });
    EM.push({ title: 'Claims team · ' + id, body: text, href: '/app/claims/' + id, iconName: 'message-circle' });
  };
  MA.approveClaim = (id, amount) => {
    const c = EM.state().claims.find((x) => x.id === id);
    if (!c) return;
    if (!MA.isOpen(c)) { EM.toast(id + ' is already closed', { tone: 'info', sub: c.status }); return; }
    const amt = amount != null ? amount : c.amount;
    EM.set((s) => {
      c.status = 'Approved · ' + fmt.money(amt) + ' credit'; c.resolved = EM.TODAY; c.credit = amt;
      c.timeline = c.timeline.filter((t) => !/^By /.test(t[0]));
      c.timeline.push([MA.stamp(), 'Approved · ' + fmt.money(amt) + ' credit on the November statement']);
      (s.claimChats[id] = s.claimChats[id] || []).push({ from: 'support', name: 'Joyce, EasyMove Claims', text: 'Good news: we have approved ' + fmt.money(amt) + ' for ' + id + '. It will show as a credit note on your November statement.', time: EM.nowHM(), day: fmt.dayShort(EM.TODAY) });
      s.refunds.unshift({ id: 'RF-' + (2300 + s.refunds.length), order: c.order, claim: id, amount: amt, reason: 'Claim ' + id + ' · ' + c.type, requested: c.opened, approved: EM.TODAY, stage: 'credit' });
      const o = s.orders.find((x) => x.id === c.order);
      if (o) o.timeline.push([MA.storyHM(o), 'Claim ' + id + ' approved · ' + fmt.money(amt) + ' credit']);
      s.notifications.unshift({ id: EM.uid('N-'), unread: true, icon: 'badge-check', title: 'Claim ' + id + ' approved', body: fmt.money(amt) + ' credit on your November statement', time: EM.nowHM(), date: EM.TODAY, href: '/app/claims/' + id });
    });
    EM.push({ title: 'Claim ' + id + ' approved', body: fmt.money(amt) + ' credit on your November statement.', href: '/app/claims/' + id, iconName: 'badge-check' });
  };
  MA.withdrawClaim = (id) => {
    const c = EM.state().claims.find((x) => x.id === id); if (!c) return;
    EM.set((s) => {
      c.status = 'Withdrawn'; c.withdrawn = EM.TODAY;
      c.timeline = c.timeline.filter((t) => !/^By /.test(t[0]));
      c.timeline.push([MA.stamp(), 'Withdrawn by ' + s.user.name]);
      const o = s.orders.find((x) => x.id === c.order);
      if (o) o.timeline.push([MA.storyHM(o), 'Claim ' + id + ' withdrawn']);
    });
  };

  /* ------------------------------------------------------------ recipient tracking */
  MA.trackIdx = (o, q) => {
    const n = o.stops.length; const v = Number(q && q.stop);
    if (v >= 1 && v <= n) return v - 1;
    const otp = o.stops.findIndex((s) => s.pod === 'otp');
    return otp >= 0 ? otp : n - 1;
  };
  MA.trackKey = (o, k) => o.id + ':' + (k + 1);
  function slice(pts, a, b) {
    const P = pts.map(G.pt); const cum = [0];
    for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const tot = cum[cum.length - 1] || 1; const A = a * tot, B = b * tot;
    const out = [G.lerp(P, a)];
    for (let i = 1; i < P.length - 1; i++) if (cum[i] > A && cum[i] < B) out.push(P[i]);
    out.push(G.lerp(P, b));
    return out;
  }
  MA.slice = slice;
  /* map props for one recipient's view: rider, their stop, and the road between */
  MA.trackMap = (o, k, f) => {
    const M = MX();
    const { pts, stopT } = M.routeInfo(o);
    const yourT = stopT[k] != null ? stopT[k] : 1;
    const st = o.stops[k];
    const yourPin = { at: st.area, type: 'drop', n: o.stops.length > 1 ? k + 1 : '', label: st.status === 'delivered' ? 'Delivered' : 'Your stop', done: st.status === 'delivered' };
    const rider = M.riderAt(o, f);
    if (o.stage === 'picked_up' && (o.stopsDone || 0) <= k) {
      const cur = M.progress(o, f);
      const i = o.stopsDone || 0; const legStart = i ? stopT[i - 1] : 0;
      return { fit: slice(pts, legStart, yourT), routes: [{ pts: slice(pts, cur, yourT) }], pins: [yourPin].concat(rider ? [{ id: 'rider', at: rider, type: 'rider' }] : []) };
    }
    if (o.stage === 'accepted' || o.stage === 'at_pickup' || o.stage === 'matching' || o.stage === 'scheduled') {
      const route = slice(pts, 0, yourT);
      const r0 = rider ? M.riderAt(o, 0) : null;
      return { fit: route.concat(r0 ? [r0] : []), routes: [{ pts: route, dashed: o.stage === 'matching' || o.stage === 'scheduled' }], pins: [{ at: o.pickup.area, type: 'pickup' }, yourPin].concat(rider ? [{ id: 'rider', at: rider, type: 'rider' }] : []) };
    }
    return { fit: { center: st.area, km: 2.4 }, routes: [], pins: [yourPin] };
  };

  /* ------------------------------------------------------------ shared sheets */
  function CallBody({ name, sub, close, onEnd }) {
    const [phase, setPhase] = useState('ready');
    const [secs, setSecs] = useState(0);
    EM.useInterval(() => setSecs((x) => x + 1), phase === 'live' ? 1000 : null);
    EM.useTimeout(() => setPhase('live'), phase === 'ringing' ? 1800 : null);
    const end = () => { const was = phase; close(); if (was === 'live') EM.toast('Call ended · ' + fmt.mmss(secs), { tone: 'info' }); if (onEnd) onEnd(); };
    return html`
      <div class="modal-bd col gap-16" style="align-items:center;text-align:center;padding-top:8px">
        <span class="avatar" style="width:72px;height:72px;font-size:24px">${fmt.initials(name)}</span>
        <div class="col gap-4"><b class="h2">${name}</b><span class="small muted">${sub}</span></div>
        ${phase === 'ready' ? html`<div class="note neutral" style="text-align:left">${EM.icon('shield-check', 18)}<span>Calls are connected through EasyMove. Your number stays hidden and the line closes 2 hours after delivery.</span></div>`
        : html`<div class="col gap-6" style="align-items:center"><span class="row gap-8 strong">${phase === 'live' ? html`<span class="live-dot pulse"></span>` : html`<span class="live-dot red pulse"></span>`}${phase === 'ringing' ? 'Ringing through EasyMove…' : 'Connected · ' + fmt.mmss(secs)}</span><span class="tiny muted">Masked line +65 3138 4475</span></div>`}
      </div>
      <div class="modal-ft">
        ${phase === 'ready' ? html`<button type="button" class="btn btn-secondary" onClick=${() => close()}>Not now</button><button type="button" class="btn btn-primary" onClick=${() => setPhase('ringing')}>${EM.icon('phone', 18)}Call now</button>`
        : html`<button type="button" class="btn btn-danger-solid" onClick=${end}>${EM.icon('phone-off', 18)}End call</button>`}
      </div>`;
  }
  MA.call = (name, sub, onEnd) => EM.sheet({ title: 'Call ' + MA.first(name), render: (close) => h(CallBody, { name, sub, close, onEnd }) });

  /* Fake PayNow QR (deterministic pattern, not scannable). */
  MA.QR = ({ value = 'paynow', size = 200 }) => {
    const N = 29; const r = EM.rng(MA.hash(value));
    const inF = (x, y) => (x < 8 && y < 8) || (x > N - 9 && y < 8) || (x < 8 && y > N - 9);
    const inLogo = (x, y) => x >= 10 && x <= 18 && y >= 11 && y <= 17;
    let d = '';
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (inF(x, y) || inLogo(x, y)) continue;
      const on = x === 6 || y === 6 ? (x + y) % 2 === 0 : r.chance(0.48);
      if (on) d += `M${x} ${y}h1v1h-1z`;
    }
    const finder = (x, y) => html`<rect x=${x} y=${y} width="7" height="7" fill="#212121"/><rect x=${x + 1} y=${y + 1} width="5" height="5" fill="#fff"/><rect x=${x + 2} y=${y + 2} width="3" height="3" fill="#212121"/>`;
    return html`<svg width=${size} height=${size} viewBox=${'-1 -1 ' + (N + 2) + ' ' + (N + 2)} role="img" aria-label="PayNow QR code" shape-rendering="crispEdges">
      <rect x="-1" y="-1" width=${N + 2} height=${N + 2} fill="#fff"/>
      <path d=${d} fill="#212121"/>
      ${finder(0, 0)}${finder(N - 7, 0)}${finder(0, N - 7)}
      <rect x="10.2" y="11.6" width="8.6" height="5.8" rx="1" fill="#fff" stroke="#212121" stroke-width=".35"/>
      <text x="14.5" y="15.1" text-anchor="middle" font-size="2.3" font-weight="800" font-family="Sora,Inter,sans-serif" fill="#C4181E">PayNow</text>
    </svg>`;
  };

  /* A standard select-from-list sheet. options: [{ id, label, sub, right }] */
  MA.pick = ({ title, sub, options, value, onPick }) => EM.sheet({
    title, sub,
    render: (close) => html`<div class="modal-bd" style="padding:4px 20px 20px"><div class="ma-group">
      ${options.map((op) => html`<button type="button" key=${op.id} class=${'ma-radio' + (op.id === value ? ' on' : '')} style="min-height:56px" aria-pressed=${op.id === value} onClick=${() => { close(); onPick(op.id); }}>
        <span class="rd"></span><span class="col grow" style="min-width:0"><span>${op.label}</span>${op.sub && html`<span class="tiny muted">${op.sub}</span>`}</span>${op.right}</button>`)}
    </div></div>`,
  });

  /* Section with a numbered dot (D03) */
  MA.Sec = ({ n, children }) => html`<h2 class="ma-sec"><i>${n}</i>${children}</h2>`;
  /* Row inside a grouped list */
  MA.Row = ({ icon, title, sub, right, href, onClick, chevron = true, danger }) => {
    const inner = html`${icon && html`<span class="ri" style=${danger ? 'color:var(--red-deep)' : ''}>${EM.icon(icon, 22)}</span>`}
      <span class="col grow" style="min-width:0"><span style=${'font-weight:500;' + (danger ? 'color:var(--red-deep)' : '')}>${title}</span>${sub && html`<span class="tiny muted">${sub}</span>`}</span>
      ${right != null && html`<span class="small muted nowrap">${right}</span>`}${chevron && EM.icon('chevron-right', 20, { color: '#616161' })}`;
    return href ? html`<a class="ma-row" href=${'#' + href}>${inner}</a>` : html`<button type="button" class="ma-row" onClick=${onClick}>${inner}</button>`;
  };

  /* ------------------------------------------------------------ demo controls */
  EM.demoAction({ label: 'Claims team replies on CLM-10293', sub: 'A support message arrives in the claim chat', icon: 'message-circle', surface: 'app',
    run: () => MA.supportReply('CLM-10293', 'Hi Siti, the rider confirmed the carton was dented when Jason signed. We expect to approve this claim shortly.') });
  EM.demoAction({ label: 'Approve claim CLM-10293 (S$50.00 credit)', sub: 'Claim closes; credit shows on Billing', icon: 'badge-check', surface: 'app', run: () => MA.approveClaim('CLM-10293', 50) });
  EM.demoAction({ label: 'Move EM-482913 one step (recipient view)', sub: 'Quietly advances the rider; extra charges auto-approved', icon: 'step-forward', surface: 'track',
    run: () => { const M = MX(); const o = M.order('EM-482913'); if (!o) return; if (M.pendingExtra(o)) M.approveExtra(o.id); M.advance(o.id, { quiet: true }); const o2 = M.order('EM-482913'); if (M.pendingExtra(o2)) { M.approveExtra(o2.id); M.advance(o2.id, { quiet: true }); } } });
  EM.demoAction({ label: 'Open Jason Lim\'s link (stop 1)', sub: 'Raffles Place outlet · signature on delivery', icon: 'link', surface: 'track', run: () => EM.go('/track/EM-482913?stop=1') });
  EM.demoAction({ label: 'Open Mei Ling Ong\'s link (stop 2)', sub: 'Tanjong Pagar outlet · handover code 4827', icon: 'link', surface: 'track', run: () => EM.go('/track/EM-482913?stop=2') });
})();
