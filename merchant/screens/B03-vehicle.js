/* B03 · Choose vehicle — 4 groups / 18 vehicles with live all-in prices for this route,
   capacity check against the items, availability, size guide. Step 2 of 4. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, useState } = EM;
  const MX = window.MX;
  const fmt = EM.fmt;

  function Vehicle() {
    const MB = window.MB;
    const d = MB.useDraft();
    const cur = EM.vehicle(d.vehicle);
    const [tab, setTab] = useState(cur.group);
    const g = EM.VEHICLE_GROUPS.find((x) => x.id === tab);
    const list = EM.VEHICLES.filter((v) => v.group === tab);
    const q = MX.quote(d);
    const w = Number((d.items && d.items.weight) || 0);
    const qty = (d.items && d.items.qty) || 0;
    const unit = MB.unitOf(d.items && d.items.desc, qty);
    const state = (v) => {
      if (v.id === 'cov23' && d.when !== 'scheduled') return { off: true, why: 'No 23ft riders near ' + d.pickup.area + ' right now. Try Schedule.' };
      if (v.id === 'trl40' && d.when !== 'scheduled') return { off: true, why: '40ft trailers need at least 4 hours notice. Try Schedule.' };
      if (w > v.kg) return { off: true, why: 'Too small for about ' + fmt.kg(w) + '. Lighten the load on the next step or pick a bigger vehicle.' };
      return { off: false };
    };
    const pick = (v) => { if (state(v).off) return; MB.setVehicle(v.id); };
    const curState = state(cur);
    const header = html`<${MB.WizTop} title="Choose vehicle" step=${2} back="/app/book/route">
      <div class="mb-gtabs" role="tablist" aria-label="Vehicle group" style="border-top:0">
        ${EM.VEHICLE_GROUPS.map((x) => html`<button type="button" key=${x.id} role="tab" aria-selected=${tab === x.id} class=${tab === x.id ? 'on' : ''} onClick=${() => setTab(x.id)}>${x.name.split(' ')[0]}</button>`)}
      </div>
    </${MB.WizTop}>`;
    const footer = html`
      ${curState.off && html`<span class="tiny center-t" style="color:var(--red-deep)">${cur.name} is not available for this booking. Choose another vehicle.</span>`}
      <${MB.PriceFoot} label=${MB.vehLabel(d.vehicle)} amount=${q.fare}
        action=${html`<button type="button" class="btn btn-primary" style="padding:0 32px" disabled=${curState.off} onClick=${() => EM.go('/app/book/details')}>Continue</button>`} />`;
    return html`<${EM.Screen} header=${header} footer=${footer}>
      <div class="col gap-12">
        <div class="col gap-4">
          <p class="body strong">${g.blurb}</p>
          <p class="tiny muted">All-in price for this route: ${MB.quoteDesc(d)}. You can change add-ons next.</p>
        </div>
        <div class="col gap-8" role="radiogroup" aria-label=${g.name + ' size'}>
          ${list.map((v) => {
            const st = state(v); const on = v.id === d.vehicle;
            const price = MB.quoteFor(d, v.id).fare;
            return html`<button type="button" key=${v.id} role="radio" aria-checked=${on} aria-disabled=${st.off} class=${EM.cx('mb-opt', on && 'on', st.off && 'off')} style=${on || st.off ? 'flex-direction:column;align-items:stretch;gap:6px;padding-bottom:12px' : ''} onClick=${() => pick(v)}>
              <span class="row gap-12" style="min-height:56px">
                <img src=${EM.vehicleImg(v.id)} alt="" style="width:72px;height:52px;object-fit:contain;flex:none" />
                <span class="grow col gap-2" style="min-width:0"><span class="h3" style="font-size:15px">${v.name}</span><span class="tiny muted" style="font-weight:500">${v.cap}</span></span>
                ${st.off && !on ? html`<span class="small strong">Unavailable</span>` : html`<span class="price tnum" style="font-size:16px">${fmt.money(price)}</span>`}
                <span class=${EM.cx('mb-radio', on && 'on')} style=${st.off ? 'background:var(--neutral-bg)' : ''}></span>
              </span>
              ${on && !st.off && html`<span class="row gap-6 tiny strong" style="padding-left:84px;color:var(--red-deep)">${EM.icon('circle-check', 15)}${qty ? 'Fits ' + qty + ' ' + unit + ', about ' + fmt.kg(w) : 'Fits up to ' + fmt.kg(v.kg)}</span>`}
              ${st.off && html`<span class="tiny" style="padding-left:84px;font-weight:500;${on ? 'color:var(--red-deep)' : ''}">${st.why}</span>`}
            </button>`;
          })}
        </div>
        ${tab === 'light' && html`<div class="note neutral">${EM.icon('info', 18)}<span>Helpers and tailgate lifts are not available for cars and motorcycles.</span></div>`}
        ${tab === 'trailer' && html`<div class="note neutral">${EM.icon('info', 18)}<span>Port runs need a valid port pass. Our team checks it with the rider before pickup.</span></div>`}
        <button type="button" class="btn btn-link" style="align-self:flex-start;color:var(--red-deep);height:44px" onClick=${() => MB.sizeGuide(tab)}>${EM.icon('ruler', 18)}Not sure? See size guide</button>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/book/vehicle', Vehicle, { code: 'B03', title: 'Choose vehicle', flow: 'book', surface: 'app' });
})();
