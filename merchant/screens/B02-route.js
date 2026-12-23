/* B02 · Route and stops — map preview, pickup + drop-offs (edit, add, remove, reorder),
   recipient details, proof of delivery type, saved places. Step 1 of 4. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, useState } = EM;
  const MX = window.MX;
  const fmt = EM.fmt;
  const MAX = 20;
  const POD = [
    { id: 'signature', label: 'Signature', icon: 'signature', hint: (n) => n + ' signs on the rider\'s phone.' },
    { id: 'otp', label: 'Handover code (OTP)', icon: 'key-round', hint: (n) => 'For high-value goods. ' + n + ' gets the code by SMS.' },
    { id: 'photo', label: 'Photo', icon: 'camera', hint: () => 'The rider photographs the goods at the door.' },
  ];
  const podLabel = (p) => (p === 'otp' ? 'Handover code (OTP)' : p === 'photo' ? 'Photo on delivery' : 'Signature on delivery');

  /* per-stop validation: { name, phone } */
  const stopErr = (st, pickup) => {
    const e = {};
    const who = pickup ? st.contact : st.recipient;
    if (!String(who || '').trim()) e.name = pickup ? 'Add a contact name' : 'Add the recipient\'s name';
    const MB = window.MB;
    if (!String(st.phone || '').trim()) e.phone = 'Add a phone number'; else if (!MB.contactOk(st.phone)) e.phone = 'Use an 8-digit Singapore number';
    return e;
  };

  function Editor({ st, idx, pickup, err }) {
    const MB = window.MB;
    const setF = (k, v) => MX.setDraft((d) => { const t = pickup ? d.pickup : d.stops[idx]; t[k] = v; });
    const fixPhone = () => { if (MB.contactOk(st.phone)) setF('phone', MB.phoneFmt(st.phone)); };
    const nameK = pickup ? 'contact' : 'recipient';
    const who = MB.first(st[nameK]) || 'The recipient';
    return html`<div class="col gap-10" style="margin-top:10px;padding:12px;background:var(--paper-alt);border-radius:12px">
      <div class="g-2" style="gap:8px">
        <label class="field" style="gap:4px"><span class="tiny strong">${pickup ? 'Contact name' : 'Recipient name'}</span>
          <input class=${EM.cx('input', err.name && 'invalid')} style="height:44px;padding:0 10px" value=${st[nameK] || ''} placeholder="Full name" onInput=${(e) => setF(nameK, e.target.value)} /></label>
        <label class="field" style="gap:4px"><span class="tiny strong">Phone</span>
          <input class=${EM.cx('input', err.phone && st.phone && 'invalid')} style="height:44px;padding:0 10px" type="tel" inputmode="tel" value=${st.phone || ''} placeholder="+65 9123 4567" onInput=${(e) => setF('phone', e.target.value)} onBlur=${fixPhone} /></label>
      </div>
      ${(err.name || err.phone) && html`<span class="err">${EM.icon('circle-alert', 14)}${err.name || err.phone}</span>`}
      <label class="field" style="gap:4px"><span class="tiny strong">Unit and building notes</span>
        <input class="input" style="height:44px" value=${st.notes || ''} placeholder=${'e.g. ' + (MB.unit(st.address) || '#01-01') + ', loading bay, lift lobby'} onInput=${(e) => setF('notes', e.target.value)} /></label>
      ${!pickup && html`<div class="col gap-6">
        <span class="tiny strong">Proof of delivery</span>
        <div class="chips">${POD.map((p) => html`<${EM.Chip} key=${p.id} sm=${true} icon=${p.icon} on=${(st.pod || 'signature') === p.id} onClick=${() => setF('pod', p.id)}>${p.label}</${EM.Chip}>`)}</div>
        <span class="tiny muted">${POD.find((p) => p.id === (st.pod || 'signature')).hint(who)}</span>
      </div>`}
    </div>`;
  }

  function StopRow({ st, idx, pickup, last, open, onToggle, n, d }) {
    const MB = window.MB;
    const err = stopErr(st, pickup);
    const bad = Object.keys(err).length > 0;
    const who = pickup ? st.contact : st.recipient;
    const unit = MB.unit(st.address);
    const change = () => MB.pickPlace({
      title: pickup ? 'Change pickup' : 'Change drop-off ' + (idx + 1), inRoute: [d.pickup.name].concat(d.stops.map((x) => x.name)),
      onPick: (p) => { MX.setDraft((dd) => { if (pickup) dd.pickup = MB.pickupFrom(p); else dd.stops[idx] = Object.assign(MB.stopFrom(p), { pod: dd.stops[idx].pod }); dd.golden = false; }); EM.toast((pickup ? 'Pickup' : 'Drop-off ' + (idx + 1)) + ' changed', { tone: 'info', sub: p.name }); },
    });
    const move = (dir) => { MX.setDraft((dd) => { const j = idx + dir; const t = dd.stops[idx]; dd.stops[idx] = dd.stops[j]; dd.stops[j] = t; dd.golden = false; }); EM.toast('Stop order updated', { tone: 'info', sub: st.name + ' is now drop-off ' + (idx + dir + 1) }); };
    const remove = () => { MX.setDraft((dd) => { dd.stops.splice(idx, 1); dd.golden = false; }); EM.toast('Removed ' + st.name, { tone: 'info' }); };
    return html`<div class="row-t gap-10">
      <div aria-hidden="true" class="col" style="width:22px;flex:none;align-items:center;padding-top:${pickup ? 5 : 0}px;align-self:stretch">
        ${pickup ? html`<span style="width:10px;height:10px;border-radius:999px;border:2.5px solid #EB2127;background:#fff;flex:none"></span>`
          : html`<span style="width:20px;height:20px;border-radius:999px;background:#EB2127;color:#fff;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex:none">${idx + 1}</span>`}
        ${!last && html`<span style="flex:1;border-left:2px dashed var(--line);margin-top:6px"></span>`}
      </div>
      <div class="grow col" style="min-width:0;padding-bottom:${last ? 12 : 16}px">
        <button type="button" class="mb-bare gap-2" aria-expanded=${open} onClick=${onToggle}>
          <span class="tiny strong muted">${pickup ? 'Pickup' : 'Drop-off ' + (idx + 1)}</span>
          <span class="h3" style="font-size:15px">${st.name}</span>
          <span class="tiny muted" style="font-weight:500">${st.address}</span>
          ${!open && html`<span class="row gap-6 small" style="margin-top:6px;color:${who ? 'inherit' : 'var(--red-deep)'}">${EM.icon('user', 15, { color: '#616161' })}${who ? who + ' · ' + (st.phone || 'no phone') : 'Add contact details'}</span>
            <span class="row gap-6 small">${EM.icon(pickup ? 'door-open' : (st.pod === 'otp' ? 'key-round' : st.pod === 'photo' ? 'camera' : 'signature'), 15, { color: '#616161' })}${[unit ? 'Unit ' + unit : null, pickup ? (st.notes || '').replace(/^Use /, '').replace(/\.$/, '') : podLabel(st.pod)].filter(Boolean).join(' · ')}</span>
            ${bad && html`<span class="err" style="margin-top:4px">${EM.icon('circle-alert', 14)}${err.name || err.phone}</span>`}`}
        </button>
        ${open && html`<${Editor} st=${st} idx=${idx} pickup=${pickup} err=${err} />
          <div class="row gap-16" style="margin-top:8px">
            <button type="button" class="link-btn small" onClick=${change}>Change address</button>
            ${!pickup && n > 1 && html`<button type="button" class="link-btn small" style="color:var(--ink-soft)" onClick=${remove}>Remove stop</button>`}
            <span class="grow"></span>
            <button type="button" class="link-btn small" style="color:var(--ink)" onClick=${onToggle}>Done</button>
          </div>`}
      </div>
      ${pickup ? html`<button type="button" class="icon-btn" style="width:44px;height:44px;color:var(--ink-soft)" aria-label="Edit pickup" onClick=${onToggle}>${EM.icon('pencil', 18)}</button>`
        : html`<${EM.Menu} align="right" width=${190} items=${[
            { label: open ? 'Close details' : 'Edit details', icon: 'pencil', onClick: onToggle },
            { label: 'Change address', icon: 'map-pin', onClick: change },
            { label: 'Move up', icon: 'arrow-up', disabled: idx === 0, onClick: () => move(-1) },
            { label: 'Move down', icon: 'arrow-down', disabled: idx === n - 1, onClick: () => move(1) },
            '-',
            { label: 'Remove stop', icon: 'trash-2', danger: true, disabled: n < 2, onClick: remove },
          ]} trigger=${(toggle, isOpen) => html`<button type="button" class="icon-btn" style="width:44px;height:44px;color:var(--ink-soft)" aria-haspopup="menu" aria-expanded=${isOpen} aria-label=${'Reorder or edit drop-off ' + (idx + 1)} onClick=${toggle}>${EM.icon('grip-vertical', 20)}</button>`} />`}
    </div>`;
  }

  function Route() {
    const MB = window.MB;
    const s = EM.useStore();
    const d = MB.useDraft();
    const [open, setOpen] = useState(d.stops.length); /* 0 = pickup, i + 1 = drop-off i */
    const km = MX.km(d);
    const total = d.stops.length + 1;
    const areas = [d.pickup.area].concat(d.stops.map((x) => x.area));
    const errs = [stopErr(d.pickup, true)].concat(d.stops.map((x) => stopErr(x)));
    const badAt = errs.findIndex((e) => Object.keys(e).length);
    const names = [d.pickup.name].concat(d.stops.map((x) => x.name));
    const add = (p) => {
      if (names.includes(p.name)) { EM.toast('Already in this route', { tone: 'info', sub: p.name }); return; }
      if (total >= MAX) { EM.toast('Up to ' + MAX + ' stops per order', { tone: 'warn', sub: 'Split the run into two orders, or use bulk upload on the web panel.' }); return; }
      MX.setDraft((dd) => { dd.stops.push(MB.stopFrom(p)); dd.golden = false; });
      setOpen(d.stops.length + 1);
      EM.toast('Added drop-off ' + (d.stops.length + 1), { tone: 'info', sub: p.name });
    };
    const toggle = (i) => setOpen(open === i ? -1 : i);
    const footer = html`
      ${badAt >= 0 && html`<span class="tiny center-t" style="color:var(--red-deep)">${badAt === 0 ? 'Add the pickup contact' : 'Add contact details for drop-off ' + badAt} to continue</span>`}
      <button type="button" class="btn btn-primary btn-block" disabled=${badAt >= 0} onClick=${() => { MX.setDraft((dd) => { dd.pickup.phone = MB.phoneFmt(dd.pickup.phone); dd.stops.forEach((x) => { x.phone = MB.phoneFmt(x.phone); }); }); EM.go('/app/book/vehicle'); }}>Choose vehicle</button>`;
    return html`<${EM.Screen} header=${html`<${MB.WizTop} title="Route and stops" step=${1} back="/app/home" />`} footer=${footer}>
      <div class="col gap-16">
        <div class="rel" style="height:200px;border-radius:14px;overflow:hidden;border:1px solid var(--line);flex:none">
          <${EM.Map} height=${200} fit=${d.golden ? EM.geo.GOLDEN : areas} pad=${{ t: 44, r: 28, b: 24, l: 28 }} labels=${true}
            routes=${[{ pts: d.golden ? EM.geo.GOLDEN : EM.geo.route(areas) }]}
            pins=${[{ at: d.pickup.area, type: 'pickup' }].concat(d.stops.map((x, i) => ({ at: x.area, type: 'drop', n: d.stops.length > 1 ? i + 1 : '' })))} ariaLabel=${'Route map: ' + names.join(' to ')} />
          <span class="mb-chipmap" style="left:10px;top:10px;height:28px">${fmt.plural(total, 'stop')} · ${fmt.km(km)}</span>
        </div>

        <section aria-label="Stops" class="col" style="background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px 8px 12px 14px">
          <${StopRow} st=${d.pickup} idx=${0} pickup=${true} open=${open === 0} onToggle=${() => toggle(0)} n=${d.stops.length} d=${d} />
          ${d.stops.map((st, i) => html`<${StopRow} key=${i + ':' + st.name} st=${st} idx=${i} last=${i === d.stops.length - 1} open=${open === i + 1} onToggle=${() => toggle(i + 1)} n=${d.stops.length} d=${d} />`)}
          <div class="row between" style="border-top:1px solid var(--line);margin:4px 6px 0 0;padding-top:8px">
            <button type="button" class="btn btn-link" style="color:var(--red-deep);height:44px" disabled=${total >= MAX} onClick=${() => MB.pickPlace({ title: 'Add a drop-off', inRoute: names, onPick: add })}>${EM.icon('plus', 18)}Add stop</button>
            <span class="tiny muted">${total} of up to ${MAX} stops</span>
          </div>
        </section>

        <section class="col gap-10" aria-labelledby="saved">
          <h2 id="saved" class="label muted">Saved places</h2>
          <div class="chips">${s.places.map((p) => html`<${EM.Chip} key=${p.id} icon=${names.includes(p.name) ? null : 'bookmark'} on=${names.includes(p.name)} onClick=${() => (names.includes(p.name) ? EM.toast('Already in this route', { tone: 'info', sub: p.name }) : add(p))}>${p.name}</${EM.Chip}>`)}</div>
          <span class="tiny muted">Tap a saved place to add it as a drop-off.</span>
        </section>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/book/route', Route, { code: 'B02', title: 'Route and stops', flow: 'book', surface: 'app' });
})();
