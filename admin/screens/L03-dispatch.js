/* L03 · Dispatch queue — orders that need a human: unmatched over 5 min, secured zones, dropped scheduled jobs.
   Ranked riders, manual offer / force-assign, widen radius, fare boost, broadcast, vehicle change, cancel, bulk auto-dispatch. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect } = EM;
  const AD = window.AD;
  const AO = window.AO;
  const fmt = EM.fmt;

  function SettingsForm({ close }) {
    const s = EM.state();
    const [v, setV] = useState(Object.assign({}, s.ops.settings));
    const num = (k, lo, hi) => { const n = Number(v[k]); return Number.isFinite(n) && n >= lo && n <= hi; };
    const ok = num('favFirst', 0, 120) && num('wave', 1, 20) && num('window', 15, 120) && num('needsOps', 2, 15);
    const field = (k, label, unit, lo, hi) => html`<${EM.Field} label=${label} error=${num(k, lo, hi) ? null : 'Enter ' + lo + '–' + hi}><div class="ao-amount"><input class="input" inputmode="numeric" style="padding-left:12px;text-align:left" value=${v[k]} onInput=${(e) => setV(Object.assign({}, v, { [k]: e.target.value }))} /></div><span class="hint">${unit}</span></${EM.Field}>`;
    const save = () => {
      const before = s.ops.settings; const changes = ['favFirst', 'wave', 'window', 'needsOps'].filter((k) => String(before[k]) !== String(v[k])).map((k) => k + ' ' + before[k] + ' → ' + v[k]);
      EM.set((st) => { ['favFirst', 'wave', 'window', 'needsOps'].forEach((k) => { st.ops.settings[k] = Number(v[k]); }); });
      AD.log('Changed dispatch settings', 'Jurong and Tuas · trucks', changes.join(', ') || 'No change');
      EM.toast('Dispatch settings saved', { sub: changes.length ? changes.length + ' change(s) · live from the next wave' : 'Nothing changed' });
      close();
    };
    return html`<div class="modal-bd col gap-14">
        <div class="g-2">${field('favFirst', 'Favourite riders first', 'seconds before the open wave', 0, 120)}${field('wave', 'Wave size', 'riders per wave', 1, 20)}${field('window', 'Accept window', 'seconds per offer', 15, 120)}${field('needsOps', 'Needs ops after', 'minutes unmatched', 2, 15)}</div>
        <${EM.Note} tone="info">Changes apply to Jurong and Tuas truck orders from the next offer wave. They are logged with your name.</${EM.Note}>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${!ok} onClick=${save}>Save settings</button></div>`;
  }
  const openSettings = () => EM.modal({ title: 'Dispatch settings', sub: 'Jurong and Tuas · trucks', render: (close) => h(SettingsForm, { close }) });

  const rowMenu = (o) => [
    { label: 'Open order', icon: 'external-link', href: '/orders/' + o.id },
    '-',
    { label: 'Widen radius', icon: 'radar', onClick: () => AO.widen(o.id) },
    { label: 'Boost +S$5.00', icon: 'circle-dollar-sign', onClick: () => AO.boost(o.id, 5) },
    { label: 'Boost +S$10.00', icon: 'circle-dollar-sign', onClick: () => AO.boost(o.id, 10) },
    { label: 'Offer to all riders', icon: 'megaphone', onClick: () => AO.broadcast(o.id) },
    { label: 'Change vehicle size', icon: 'truck', onClick: () => AO.vehicleModal(o) },
    '-',
    { header: 'Contact' },
  ].concat(AO.contactMenu(o).filter((m) => !/Recipient|recipient/.test(m.label)), ['-', { label: 'Cancel order', icon: 'ban', danger: true, onClick: () => AO.cancelModal(o) }]);

  function WaitPill({ o }) {
    if (o.status === 'Scheduled') return html`<span class="pill warn">Pickup ${o.pickupAt}</span>`;
    const w = AO.waitSecs(o);
    return html`<span class=${'pill tnum ' + (w >= 390 ? 'danger' : w >= 300 ? 'warn' : 'neutral')}>${AO.secs(w)}</span>`;
  }

  function AssignPanel({ o, onClose }) {
    const d = AO.disp(o);
    const p = AO.pricing(o);
    const secured = AO.isSecured(o);
    return html`<section class="card col gap-16 anim-in" aria-label=${'Assign rider to ' + o.id} style="padding:20px">
      <div class="row-t between gap-12">
        <div class="col gap-2" style="min-width:0"><h2 class="h2" style="font-size:20px">Assign rider · <a href=${'#/orders/' + o.id} style="color:inherit">${o.id}</a></h2>
          <span class="small muted">${o.merchant} · booked ${o.created} · ${fmt.money(o.total)}</span></div>
        <button type="button" class="icon-btn" style="background:var(--paper-alt)" aria-label="Close assign panel" onClick=${onClose}>${EM.icon('x', 20)}</button>
      </div>
      <div class="ao-route-box">
        ${h(EM.RouteBlock, { stops: [{ name: o.pickup.name, address: o.pickup.address + (secured ? ' · secured zone, pass required' : ''), kind: 'pickup' }].concat(o.stops.map((st) => ({ name: st.name, address: st.address + ' · ' + st.recipient }))) })}
        <span class="small">${AO.vehLong(o.vehicle)}${o.helpers ? ' · ' + o.helpers + ' helper' : ''} · ${fmt.km(o.km)}${o.status === 'Scheduled' ? ' · pickup ' + o.pickupAt : ''}</span>
      </div>
      <div class="col gap-8">
        <div class="row between wrap gap-8"><span class="label">Matching so far</span><span class="tiny muted">${o.status === 'Scheduled' ? 'Scheduled job · rider dropped' : fmt.plural(d.waves, 'wave') + ' · ' + d.offered + ' riders · ' + (d.declined ? d.declined + ' declined' : '0 accepted') + ' · radius ' + d.radius + ' km'}${o.boost ? ' · incentive ' + fmt.money(o.boost, { sign: true }) : ''}</span></div>
        <div class="row wrap gap-8">
          <button type="button" class="btn btn-secondary btn-sm" onClick=${() => AO.widen(o.id)}>${EM.icon('radar', 16)}Widen radius</button>
          ${h(EM.Menu, { label: html`${EM.icon('circle-dollar-sign', 16)}Boost fare`, btnClass: 'btn btn-secondary btn-sm', align: 'left', items: AO.boostMenu(o) })}
          <button type="button" class="btn btn-secondary btn-sm" onClick=${() => AO.broadcast(o.id)}>${EM.icon('megaphone', 16)}Offer to all</button>
          <button type="button" class="btn btn-secondary btn-sm" onClick=${() => AO.vehicleModal(o)}>${EM.icon('truck', 16)}Change vehicle</button>
          ${h(EM.Menu, { label: html`${EM.icon('phone', 16)}Contact customer`, btnClass: 'btn btn-secondary btn-sm', align: 'left', width: 280, items: AO.contactMenu(o).filter((m) => !/rider/.test(m.label)) })}
          <button type="button" class="btn btn-ghost btn-sm t-danger" onClick=${() => AO.cancelModal(o)}>${EM.icon('ban', 16)}Cancel</button>
        </div>
        ${p.incentive > 0 && html`<span class="tiny muted">Riders see about ${fmt.money(EM.round2(p.gross + p.incentive))} earnings on this offer (incl. ${fmt.money(p.incentive)} platform incentive).</span>`}
      </div>
      <div class="divider"></div>
      ${h(AO.AssignForm, { key: o.id, orderId: o.id, mode: 'assign' })}
    </section>`;
  }

  function Dispatch({ query }) {
    const s = EM.useStore();
    EM.useNow(1000);
    const [sel, setSel] = useState(query.order || null);
    const [closed, setClosed] = useState(false);
    const [checked, setChecked] = useState([]);
    const all = s.orders.filter((o) => o.status === 'Matching' || AO.isDropped(o));
    const needs = all.filter((o) => AO.needsOps(o) || (o.status === 'Matching' && AO.isSecured(o)))
      .sort((a, b) => (a.status === 'Scheduled') - (b.status === 'Scheduled') || AO.waitSecs(b) - AO.waitSecs(a));
    const auto = all.filter((o) => !needs.includes(o)).sort((a, b) => AO.waitSecs(b) - AO.waitSecs(a));
    const queue = needs.concat(auto);
    const ids = queue.map((o) => o.id);
    const alertOrder = (s.alerts.find((a) => a.kind === 'unmatched' && /\/orders\//.test(a.href)) || {}).href;
    const cur = !closed && (queue.find((o) => o.id === sel) || needs.find((o) => alertOrder === '/orders/' + o.id) || needs[0] || null);
    useEffect(() => { setChecked((c) => c.filter((x) => ids.includes(x))); }, [ids.join(',')]);
    const pick = (o) => { setSel(o.id); setClosed(false); };
    const toggle = (id) => setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.concat([id])));
    const allOn = queue.length > 0 && queue.every((o) => checked.includes(o.id));
    const autoAll = async () => {
      const ok = await EM.confirm({ title: 'Auto-dispatch ' + fmt.plural(needs.length, 'order') + '?', message: 'Each order goes to the best eligible rider in its ranking, as a force-assign logged under your name. Orders with no eligible rider stay in the queue.', confirmLabel: 'Auto-dispatch' });
      if (ok) AO.autoDispatch(needs.map((o) => o.id));
    };
    const st = s.ops.settings;

    const row = (o, kind) => {
      const d = AO.disp(o); const on = cur && cur.id === o.id;
      return html`<tr key=${o.id} class=${EM.cx('click', on ? 'ao-on' : kind === 'auto' ? 'ao-auto' : AO.waitSecs(o) >= 390 ? 'ao-hot' : '')} tabindex="0" aria-selected=${on} onClick=${(e) => { if (!e.target.closest('button,a,input,label')) pick(o); }} onKeyDown=${(e) => { if (e.key === 'Enter') pick(o); }}>
        <td class="chk"><input type="checkbox" aria-label=${'Select ' + o.id} checked=${checked.includes(o.id)} onChange=${() => toggle(o.id)} /></td>
        <td><div class="col gap-2"><a class="ref small" href=${'#/orders/' + o.id} style="color:inherit">${o.id}</a><span class="tiny muted ellipsis" style="max-width:150px">${o.merchant}</span></div></td>
        <td><${WaitPill} o=${o} /></td>
        <td><div class="col gap-2"><span class="small nowrap">${AO.vehShort(o.vehicle)}</span>${o.boost ? html`<span class="tiny t-ok strong">Incentive ${fmt.money(o.boost, { sign: true })}</span>` : null}</div></td>
        <td><div class="col gap-2"><span class="small">${o.pickup.area}</span>${AO.isSecured(o) ? html`<span class="tiny t-warn strong">Secured zone</span>` : null}</div></td>
        <td><div class="col gap-2">${o.status === 'Scheduled' ? html`<span class="small t-danger strong">Rider dropped</span><span class="tiny muted">Backup declined</span>` : d.pending ? html`<span class="small t-info strong">Offer to ${d.pending.rider}…</span><span class="tiny muted">Sent ${d.pending.at}</span>` : html`<span class="small nowrap">${fmt.plural(d.waves, 'wave')} · ${d.offered} riders</span><span class="tiny muted">${d.declined ? d.declined + ' declined' : '0 accepted'} · ${d.radius} km</span>`}</div></td>
        <td class="num" style="width:44px">${h(EM.Menu, { items: rowMenu(o), width: 250, trigger: (tg, op) => html`<button type="button" class="icon-btn" aria-label=${'Actions for ' + o.id} aria-expanded=${op} onClick=${tg}>${EM.icon('ellipsis', 18)}</button>` })}</td>
      </tr>`;
    };

    return html`<${AD.Shell} active="dispatch">
      <${EM.PageHeader} eyebrow="Live ops" title="Dispatch queue"
        sub=${`Needs ops · ${fmt.plural(needs.length, 'order')} not matched within ${st.needsOps} min (immediate) or 90 min before pickup (scheduled) · ${EM.nowHM()}`}
        actions=${html`
          <button type="button" class="btn btn-secondary" onClick=${openSettings}>${EM.icon('sliders-horizontal', 18)}Dispatch settings</button>
          <button type="button" class="btn btn-dark" disabled=${!needs.length} onClick=${autoAll}>${EM.icon('wand-sparkles', 18)}Auto-dispatch all</button>
          <a class="btn btn-secondary" href="#/control-tower">Control tower ${EM.icon('arrow-right', 16)}</a>`} />

      <div class="ao-split">
        <div class="ao-main">
          <section class="card flush" style="overflow:hidden">
            <div class="card-hd pad"><div class="row gap-10"><h2 class="h2">Needs ops</h2><span class="ao-live tiny muted"><span class="live-dot pulse"></span>Live</span></div><span class="tiny muted">${needs.length} in queue · ${auto.length} more still matching under ${st.needsOps} min</span></div>
            ${checked.length > 0 && html`<div class="bulkbar"><span>${checked.length} selected</span><span class="grow"></span>
              <button type="button" class="btn btn-sm btn-secondary" onClick=${() => { const n = AO.autoDispatch(checked); if (n) setChecked([]); }}>${EM.icon('wand-sparkles', 16)}Auto-dispatch selected</button>
              <button type="button" class="btn btn-sm btn-secondary" onClick=${() => { checked.forEach((id) => AO.boost(id, 5)); }}>${EM.icon('circle-dollar-sign', 16)}Boost +S$5.00</button>
              <button type="button" class="btn btn-sm btn-secondary" onClick=${() => { checked.filter((id) => (AO.order(id) || {}).status === 'Matching').forEach((id) => AO.widen(id)); }}>${EM.icon('radar', 16)}Widen radius</button>
              <button type="button" class="btn btn-sm btn-ghost" style="color:#fff" onClick=${() => setChecked([])}>Clear</button></div>`}
            <div class="table-wrap"><table class="table ao-q">
              <thead><tr><th class="chk"><input type="checkbox" aria-label="Select all" checked=${allOn} onChange=${() => setChecked(allOn ? [] : ids)} /></th><th>Order</th><th>Waiting</th><th>Vehicle</th><th>Pickup</th><th>Offers</th><th class="num"><span class="sr-only">Actions</span></th></tr></thead>
              <tbody>
                ${queue.length === 0 && html`<tr><td colspan="7" style="height:auto">${h(EM.Empty, { icon: 'check-check', title: 'Queue is clear', sub: 'Every order matched within ' + st.needsOps + ' minutes. New exceptions appear here automatically.', action: html`<a class="btn btn-secondary btn-sm" href="#/control-tower">Open control tower</a>` })}</td></tr>`}
                ${needs.length === 0 && auto.length > 0 && html`<tr><td colspan="7" style="height:auto;padding:14px 16px"><span class="row gap-8 small">${EM.icon('circle-check', 18, { color: '#1E7F4F' })}<span><b>Nothing needs ops right now.</b> <span class="muted">${fmt.plural(auto.length, 'order')} still matching automatically.</span></span></span></td></tr>`}
                ${needs.map((o) => row(o, 'needs'))}
                ${auto.length > 0 && html`<tr class="ao-sec-row"><td colspan="7">Matching automatically · under ${st.needsOps} min · no action needed yet</td></tr>`}
                ${auto.map((o) => row(o, 'auto'))}
              </tbody>
            </table></div>
          </section>

          <section class="card col gap-16">
            <div class="card-hd"><h2 class="h2">Dispatch settings · Jurong and Tuas · trucks</h2><div class="row gap-8"><span class="pill ok">Live since 1 Sep</span><button type="button" class="btn btn-ghost btn-sm" onClick=${openSettings}>${EM.icon('pencil', 15)}Edit</button></div></div>
            <div class="g-2">
              <div class="ao-stat"><span class="k">Favourite riders first</span><span class="v" style="font-size:16px">${st.favFirst} s</span></div>
              <div class="ao-stat"><span class="k">Wave size · accept window</span><span class="v" style="font-size:16px">${st.wave} riders · ${st.window} s</span></div>
              <div class="ao-stat"><span class="k">Search radius</span><span class="v" style="font-size:16px">${st.radius}</span></div>
              <div class="ao-stat"><span class="k">Needs ops after</span><span class="v" style="font-size:16px">${st.needsOps} min · expires at ${st.expires} min</span></div>
            </div>
            <div class="col gap-6"><span class="label">Ranking weights</span>
              <div class="row gap-2" aria-hidden="true" style="height:10px;border-radius:999px;overflow:hidden"><span style="width:40%;height:100%;background:#212121"></span><span style="width:25%;height:100%;background:#616161"></span><span style="width:20%;height:100%;background:#9E9E9E"></span><span style="flex:1;height:100%;background:#D6D6D6"></span></div>
              <span class="tiny muted">ETA 40% · quality score 25% · acceptance rate 20% · idle time 15%</span></div>
          </section>

          <section class="card col gap-8">
            <div class="card-hd"><h2 class="h2">Manual dispatches today</h2><a class="small strong" href="#/staff">Open audit log</a></div>
            <ul class="list" style="margin:0;padding:0;list-style:none">
              ${s.ops.dispatchLog.map((x) => html`<li key=${x.id} class="list-row" style="align-items:flex-start;min-height:0">
                <div class="col gap-2 grow"><span class="small"><b class="tnum">${x.at} · ${x.by}</b> ${x.verb} <a href=${'#/orders/' + x.orderId}>${x.orderId}</a> ${x.verb === 'reassigned' ? 'to' : x.verb === 'broadcast' ? '·' : 'to'} ${x.rider}</span>
                  <span class="tiny muted">Reason: ${x.reason || '—'} · ${x.result}</span></div></li>`)}
            </ul>
          </section>
        </div>

        <aside class="ao-side wide">
          ${cur ? h(AssignPanel, { key: cur.id, o: cur, onClose: () => setClosed(true) })
            : html`<section class="card">${h(EM.Empty, { icon: queue.length ? 'mouse-pointer-click' : 'check-check', title: queue.length ? 'Select an order' : 'Nothing to assign', sub: queue.length ? 'Pick an order in the queue to see ranked riders and dispatch actions.' : 'No order needs a manual dispatch right now.', action: queue.length ? html`<button type="button" class="btn btn-secondary btn-sm" onClick=${() => pick(queue[0])}>Open ${queue[0].id}</button>` : null })}</section>`}
        </aside>
      </div>
    </${AD.Shell}>`;
  }

  EM.screen('/dispatch', Dispatch, { code: 'L03', title: 'Dispatch queue', flow: 'live' });
})();
