/* P02 · Zones and surcharges — map of pricing / secured / dispatch zones with an editor, surcharge rules,
   peak-hour schedule, demand multiplier caps. Edits collect as unpublished changes until published. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const AF = window.AF;
  const fmt = EM.fmt;

  const LAYERS = [
    { id: 'service', label: 'Service area', color: '#212121' },
    { id: 'surcharge', label: 'Surcharge zones', color: '#EB2127' },
    { id: 'secured', label: 'Secured zones', color: '#8E5BD6' },
    { id: 'dispatch', label: 'Dispatch zones', color: '#0A9488' },
  ];
  const colorOf = (layer) => (LAYERS.find((l) => l.id === layer) || LAYERS[0]).color;
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  const edit = (fn) => EM.set((st) => {
    if (!st.pricingEdits) st.pricingEdits = EM.clone({ zones: st.pricingZones, surcharges: st.surcharges, peakGrid: st.peakGrid, demandCaps: st.demandCaps });
    fn(st.pricingEdits);
  });
  function changesOf(s) {
    const e = s.pricingEdits; if (!e) return [];
    const out = [];
    e.zones.forEach((z) => { const o = s.pricingZones.find((x) => x.id === z.id); if (!o) out.push({ type: 'Zone added', label: z.name }); else if (!same(o, z)) out.push({ type: 'Zone edited', label: z.name, detail: [o.name !== z.name && 'renamed from ' + o.name, o.km !== z.km && 'radius ' + o.km + ' → ' + z.km + ' km', !same(o.pts, z.pts) && 'boundary ' + AF.zoneArea(o).toFixed(1) + ' → ' + AF.zoneArea(z).toFixed(1) + ' km²', o.active !== z.active && (z.active ? 'switched on' : 'switched off')].filter(Boolean).join(' · ') }); });
    e.surcharges.forEach((r) => { const o = s.surcharges.find((x) => x.id === r.id); if (!o) out.push({ type: 'Rule added', label: r.name, detail: AF.surchargeAmount(r) }); else if (!same(o, r)) out.push({ type: 'Rule edited', label: r.name, detail: [o.status !== r.status && o.status + ' → ' + r.status, (o.amount !== r.amount || o.amountType !== r.amountType) && AF.surchargeAmount(o) + ' → ' + AF.surchargeAmount(r), (o.from !== r.from || o.to !== r.to || o.days !== r.days) && 'hours changed', o.vehicles !== r.vehicles && 'vehicles changed'].filter(Boolean).join(' · ') }); });
    s.surcharges.forEach((o) => { if (!e.surcharges.find((r) => r.id === o.id)) out.push({ type: 'Rule deleted', label: o.name }); });
    let cells = 0; e.peakGrid.forEach((row, d) => row.forEach((v, i) => { if (v !== s.peakGrid[d][i]) cells++; }));
    if (cells) out.push({ type: 'Peak schedule', label: cells + (cells === 1 ? ' hour changed' : ' hours changed'), detail: EM.sum(e.peakGrid.map((r) => r.filter(Boolean).length)) + ' peak hours a week' });
    if (!same(e.demandCaps, s.demandCaps)) out.push({ type: 'Demand caps', label: 'Multiplier caps changed', detail: ['light', 'open', 'covered', 'trailer'].filter((k) => e.demandCaps[k] !== s.demandCaps[k]).map((k) => k + ' ×' + e.demandCaps[k].toFixed(2)).concat(e.demandCaps.enabled !== s.demandCaps.enabled ? [e.demandCaps.enabled ? 'switched on' : 'switched off'] : []).join(' · ') });
    return out;
  }

  function Zones() {
    const s = EM.useStore();
    const work = AF.zoneWork(s);
    const [layers, setLayers] = useState({ service: true, surcharge: true, secured: true, dispatch: false });
    const [sel, setSel] = useState('Z-CBD');
    const changes = changesOf(s);
    const zone = work.zones.find((z) => z.id === sel);

    const publish = async () => {
      const ok = await EM.confirm({
        title: 'Publish ' + changes.length + ' ' + (changes.length === 1 ? 'change' : 'changes') + '?', confirmLabel: 'Publish changes',
        content: html`<ul class="col gap-6" style="margin:0;padding:0;list-style:none">${changes.map((c, i) => html`<li key=${i} class="small"><b>${c.type}:</b> ${c.label}${c.detail ? html`<span class="muted"> · ${c.detail}</span>` : ''}</li>`)}</ul>`,
        message: 'New quotes use these zones and surcharges straight away. Quotes already issued keep their price.',
      });
      if (!ok) return;
      const list = changes.slice();
      EM.set((st) => { const e = st.pricingEdits; st.pricingZones = e.zones; st.surcharges = e.surcharges; st.peakGrid = e.peakGrid; st.demandCaps = e.demandCaps; st.pricingEdits = null; });
      list.forEach((c) => AF.log('Published ' + c.type.toLowerCase(), c.label, c.detail || ''));
      EM.toast('Zones and surcharges published', { sub: list.length + ' ' + (list.length === 1 ? 'change is' : 'changes are') + ' live for new quotes' });
    };
    const discard = async () => {
      if (!(await EM.confirm({ title: 'Discard unpublished changes?', message: changes.length + ' changes are thrown away. Live zones and surcharges stay as they are.', confirmLabel: 'Discard', danger: true }))) return;
      EM.set((st) => { st.pricingEdits = null; });
      EM.toast('Changes discarded', { tone: 'info' });
    };

    const ruleFor = (z) => work.surcharges.find((r) => r.zoneId === z.id);
    const mapZones = ['service', 'dispatch', 'surcharge', 'secured'].flatMap((layer) => (layers[layer] ? work.zones.filter((z) => z.layer === layer) : []).map((z) => {
      const r = ruleFor(z); const on = z.id === sel;
      return {
        pts: z.pts, center: z.center, km: z.km, color: colorOf(z.layer), level: on ? 'high' : 'busy', dashed: z.layer === 'service' || z.layer === 'dispatch' || !z.active || (r && r.status !== 'Live'),
        fillOpacity: z.layer === 'service' ? 0.025 : on ? 0.3 : z.layer === 'dispatch' ? 0.06 : 0.14,
        label: z.layer === 'service' ? null : z.name, sub: z.layer === 'dispatch' ? null : r ? (r.status === 'Live' ? AF.surchargeAmount(r).replace(' per ', '/') : r.status) : null,
        onClick: z.layer === 'service' ? undefined : () => setSel(z.id),
      };
    }));

    return html`<${window.AD.Shell} active="zones">
      <${EM.PageHeader} eyebrow="Pricing" title="Zones and surcharges" sub="Service area, CBD, secured and dispatch zones · changes go live for new quotes when you publish them"
        actions=${html`
          <a class="btn btn-secondary" href="#/pricing/simulator">${EM.icon('calculator', 18)}Quote simulator</a>
          ${changes.length > 0 && html`<button type="button" class="btn btn-ghost" onClick=${discard}>Discard</button>`}
          <button type="button" class="btn btn-primary" disabled=${!changes.length} onClick=${publish}>${EM.icon('upload', 18)}Publish changes${changes.length ? ' (' + changes.length + ')' : ''}</button>`} />

      ${changes.length > 0 && html`<${EM.Note} tone="warn" title=${changes.length + ' unpublished ' + (changes.length === 1 ? 'change' : 'changes')}>${changes.map((c) => c.type + ': ' + c.label).join(' · ')}</${EM.Note}>`}

      <div class="row-t wrap gap-24">
        <section class="card flush" aria-label="Zone editor" style="flex:999 1 560px;min-width:0;overflow:hidden">
          <div class="card-hd pad"><div class="col gap-2"><h2 class="h2">Zone editor</h2><span class="tiny muted">Select a zone on the map or in the list to edit it · drag to pan, scroll to zoom</span></div>
            <div class="row gap-12 wrap" role="group" aria-label="Map layers">
              ${LAYERS.map((l) => html`<label key=${l.id} class="check-row small" style="align-items:center"><input type="checkbox" checked=${layers[l.id]} onChange=${() => setLayers(Object.assign({}, layers, { [l.id]: !layers[l.id] }))} /><span class="af-sw" style=${'background:' + l.color}></span>${l.label}</label>`)}
            </div></div>
          ${h(EM.Map, { fit: 'island', height: 470, pad: 20, interactive: true, zones: mapZones, ariaLabel: 'Singapore map with pricing zones',
            legend: html`<span class="row gap-6">${zone ? html`<span class="af-sw" style=${'background:' + colorOf(zone.layer)}></span>Editing ${zone.name}${zone.pts ? ' · ' + zone.pts.length + ' points' : ' · ' + zone.km + ' km radius'}` : 'Select a zone'}</span>` })}
          <div class="row gap-8 wrap" style="padding:12px 16px;border-top:1px solid var(--line)">
            ${work.zones.filter((z) => z.layer !== 'dispatch' || layers.dispatch).map((z) => html`<${EM.Chip} key=${z.id} sm=${true} on=${z.id === sel} onClick=${() => setSel(z.id)}>${z.name}</${EM.Chip}>`)}
            ${!layers.dispatch && html`<span class="tiny muted" style="align-self:center">Dispatch zones hidden</span>`}
          </div>
        </section>
        ${zone ? html`<${ZonePanel} key=${zone.id + JSON.stringify(zone).length} zone=${zone} rule=${ruleFor(zone)} live=${s.pricingZones.find((z) => z.id === zone.id)} />` : html`<aside class="card" style="flex:1 1 300px">${h(EM.Empty, { icon: 'map', title: 'Select a zone', sub: 'Click a zone on the map to edit it.' })}</aside>`}
      </div>

      <${Rules} work=${work} grid=${work.peakGrid} />

      <div class="row-t wrap gap-24">
        <${PeakGrid} grid=${work.peakGrid} live=${s.peakGrid} rule=${work.surcharges.find((r) => r.kind === 'peak')} />
        <${Caps} caps=${work.demandCaps} />
      </div>

      <div class="row-t wrap gap-24">
        <section class="card col gap-12" style="flex:1 1 320px;min-width:0">
          <div class="card-hd"><h2 class="h2">Secured zones</h2><span class="tiny muted">Only riders holding the pass are offered these jobs</span></div>
          <ul class="list" style="margin:0;padding:0;list-style:none">
            ${work.zones.filter((z) => z.layer === 'secured').map((z) => { const r = ruleFor(z); return html`<li key=${z.id}><button type="button" class="list-row" onClick=${() => setSel(z.id)}>
              <span class="ico" style="background:#F3EDFB;color:#6B3FB0">${EM.icon('shield-check', 18)}</span>
              <span class="grow col gap-2"><span class="small strong">${z.name}</span><span class="tiny muted">Requires a ${z.pass}${z.active ? '' : ' · zone switched off'}</span></span>
              <span class="small strong nowrap">${r ? (r.status === 'Live' ? AF.surchargeAmount(r) : r.status) : 'No fee'}</span></button></li>`; })}
          </ul>
          <span class="tiny muted">EM-482977 (Jurong Port, Gate 3) is waiting for a rider with a port pass: 4 of 31 nearby riders hold one.</span>
        </section>
        <${History} />
      </div>
    </${window.AD.Shell}>`;
  }

  /* ---------------- selected zone ---------------- */
  function ZonePanel({ zone, rule, live }) {
    const [f, setF] = useState({ name: zone.name, km: zone.km, pts: zone.pts, active: zone.active });
    const draft = Object.assign({}, zone, f);
    const dirty = !same({ name: zone.name, km: zone.km, pts: zone.pts, active: zone.active }, f);
    const unpublished = live && !same(live, zone);
    const nameErr = !f.name.trim() ? 'Required' : null;
    const kmErr = zone.km != null && !(f.km >= 0.3 && f.km <= 12) ? 'Between 0.3 and 12 km' : null;
    const save = () => {
      if (nameErr || kmErr) return;
      edit((e) => { const z = e.zones.find((x) => x.id === zone.id); z.name = f.name.trim(); if (zone.km != null) z.km = Number(f.km); if (zone.pts) z.pts = f.pts; z.active = f.active; z.changedBy = AF.ME; z.changedOn = EM.TODAY; });
      EM.toast(f.name + ' saved', { sub: 'Added to unpublished changes', tone: 'info' });
    };
    const type = zone.type;
    return html`<aside class="card col gap-14" aria-label="Selected zone" style="flex:1 1 300px;min-width:0;gap:14px">
      <div class="col gap-4"><span class="tiny muted strong">Selected zone</span>
        <div class="row between gap-8 wrap"><h2 class="h2">${zone.name}</h2>${dirty ? h(EM.Pill, { tone: 'warn' }, 'Unsaved changes') : unpublished ? h(EM.Pill, { tone: 'info' }, 'Unpublished') : h(EM.Pill, { tone: zone.active ? 'ok' : 'neutral' }, zone.active ? 'Live' : 'Off')}</div></div>
      <${EM.Field} label="Zone name" error=${nameErr}><input class="input" value=${f.name} onInput=${(e) => setF(Object.assign({}, f, { name: e.target.value }))} /></${EM.Field}>
      <dl class="kv">
        <dt>Type</dt><dd>${type}</dd>
        <dt>Shape</dt><dd>${zone.pts ? 'Polygon · ' + zone.pts.length + ' points' : 'Circle around ' + (Array.isArray(zone.center) ? 'centre point' : zone.center)}</dd>
        <dt>Area</dt><dd>${AF.zoneArea(draft).toFixed(1)} km²</dd>
        ${zone.pass && html`<dt>Pass</dt><dd>${zone.pass}</dd>`}
        <dt>Rule</dt><dd>${rule ? rule.name + ' ' + AF.surchargeAmount(rule) + (rule.status !== 'Live' ? ' (' + rule.status.toLowerCase() + ')' : '') : zone.layer === 'dispatch' ? 'Dispatch only, no fee' : zone.layer === 'service' ? 'Orders outside are refused' : 'No surcharge'}</dd>
      </dl>
      ${rule && html`<p class="small muted">${AF.vehScopeLabel(rule.vehicles)} · ${AF.surchargeWhen(rule)} · ${rule.per === 'stop' ? 'charged for every stop inside the zone' : 'charged once per order when any stop is inside the zone'}.</p>`}
      ${!rule && zone.note && html`<p class="small muted">${zone.note}</p>`}
      <div class="col gap-8"><span class="label">Boundary</span>
        ${zone.km != null ? html`<div class="row gap-8"><input class=${'input ' + (kmErr ? 'invalid' : '')} style="width:110px" type="number" step="0.1" min="0.3" max="12" aria-label="Radius in km" value=${f.km} onInput=${(e) => setF(Object.assign({}, f, { km: Number(e.target.value) }))} /><span class="small muted">km radius</span></div>${kmErr && html`<span class="err small t-danger">${kmErr}</span>`}`
          : html`<div class="row gap-8 wrap"><button type="button" class="btn btn-secondary btn-sm" onClick=${() => setF(Object.assign({}, f, { pts: AF.scalePts(f.pts, 1.05) }))}>${EM.icon('maximize-2', 15)}Expand 5%</button><button type="button" class="btn btn-secondary btn-sm" onClick=${() => setF(Object.assign({}, f, { pts: AF.scalePts(f.pts, 0.95) }))}>${EM.icon('minimize-2', 15)}Shrink 5%</button></div>`}
      </div>
      ${zone.layer !== 'service' && h(EM.Switch, { on: f.active, onChange: (v) => setF(Object.assign({}, f, { active: v })), label: 'Zone active', sub: f.active ? 'Rules in this zone apply' : 'Rules in this zone are ignored' })}
      <div class="note neutral">${EM.icon('info', 18)}<span>Saving adds this edit to the unpublished changes. Publish to apply it to new quotes.</span></div>
      <div class="row gap-8 wrap">
        <button type="button" class="btn btn-primary" style="flex:1 1 140px" disabled=${!dirty || !!nameErr || !!kmErr} onClick=${save}>Save zone</button>
        <button type="button" class="btn btn-secondary" style="flex:1 1 100px" disabled=${!dirty} onClick=${() => setF({ name: zone.name, km: zone.km, pts: zone.pts, active: zone.active })}>Cancel</button>
      </div>
      <span class="tiny muted">Last changed by ${zone.changedBy} · ${fmt.dateMed(zone.changedOn)}</span>
    </aside>`;
  }

  /* ---------------- surcharge rules ---------------- */
  function Rules({ work, grid }) {
    const s = EM.useStore();
    const rules = work.surcharges;
    const isNew = (r) => { const o = s.surcharges.find((x) => x.id === r.id); return !o || !same(o, r); };
    const toggle = (r) => { const to = r.status === 'Paused' ? 'Live' : 'Paused'; edit((e) => { e.surcharges.find((x) => x.id === r.id).status = to; }); EM.toast(r.name + (to === 'Paused' ? ' paused' : ' resumed'), { tone: 'info', sub: 'Publish to apply' }); };
    const del = async (r) => {
      if (!(await EM.confirm({ title: 'Delete ' + r.name + '?', message: 'The rule is removed when you publish. Orders already priced are not affected.', confirmLabel: 'Delete rule', danger: true }))) return;
      edit((e) => { e.surcharges = e.surcharges.filter((x) => x.id !== r.id); });
      EM.toast(r.name + ' deleted', { tone: 'info', sub: 'Publish to apply' });
    };
    const open = (r) => EM.modal({ title: r ? 'Edit surcharge rule' : 'Add surcharge rule', sub: r ? r.name : 'Applied after the base fare and distance', size: 'lg', render: (close) => h(RuleForm, { rule: r, zones: work.zones, close }) });
    return html`<section class="card flush" style="min-width:0;overflow:hidden">
      <div class="card-hd pad"><div class="col gap-2"><h2 class="h2">Surcharge rules</h2><span class="tiny muted">Applied after the base fare and distance</span></div>
        <button type="button" class="btn btn-secondary btn-sm" onClick=${() => open(null)}>${EM.icon('plus', 16)}Add rule</button></div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Rule</th><th>Applies to</th><th>When</th><th>Amount</th><th>Version</th><th>Status</th><th class="num">Actions</th></tr></thead>
        <tbody>${rules.map((r) => { const z = r.zoneId && work.zones.find((x) => x.id === r.zoneId); return html`<tr key=${r.id}>
          <td style="min-width:200px"><div class="col"><span class="strong">${r.name}</span>${z && html`<span class="tiny muted">Zone · ${z.name}${z.active ? '' : ' (off)'}</span>`}${isNew(r) && html`<span class="tiny t-info strong">Unpublished</span>`}</div></td>
          <td class="small nowrap">${AF.vehScopeShort(r.vehicles)}</td><td class="small">${AF.surchargeWhen(r, grid)}</td>
          <td class="small strong nowrap">${AF.surchargeAmount(r)}</td><td class="small">${r.version}</td>
          <td>${h(EM.Pill, { tone: r.status === 'Live' ? 'ok' : r.status === 'Paused' ? 'warn' : 'neutral' }, r.status)}</td>
          <td class="num"><div class="row gap-4" style="justify-content:flex-end">
            <button type="button" class="btn btn-ghost btn-xs" onClick=${() => open(r)}>Edit</button>
            ${r.status !== 'Draft' && html`<button type="button" class="btn btn-ghost btn-xs" onClick=${() => toggle(r)}>${r.status === 'Paused' ? 'Resume' : 'Pause'}</button>`}
            <button type="button" class="btn btn-ghost btn-xs" style="color:var(--red-deep)" aria-label=${'Delete ' + r.name} onClick=${() => del(r)}>${EM.icon('trash-2', 14)}</button>
          </div></td></tr>`; })}</tbody>
      </table></div>
      <div class="row gap-12 wrap" style="padding:12px 16px;border-top:1px solid var(--line);background:var(--info-bg)">
        <span class="t-info">${EM.icon('info', 18)}</span>
        <span class="small grow" style="flex:1 1 300px;color:#123F8F">EM-482913 (Tue 09:12, stop at Raffles Place) was charged the CBD surcharge, ${fmt.money(3)}.</span>
        <a class="btn btn-link btn-sm" href="#/orders/EM-482913">Open order</a>
      </div>
    </section>`;
  }

  function RuleForm({ rule, zones, close }) {
    const s = EM.useStore();
    const [f, setF] = useState(rule ? Object.assign({}, rule, { amount: String(rule.amount), cap: rule.cap != null ? String(rule.cap) : '' }) : { name: '', kind: 'zone', zoneId: 'Z-CBD', vehicles: 'trucks', days: 'all', from: '00:00', to: '24:00', amountType: 'fixed', amount: '', cap: '', per: 'order', status: 'Live', version: 'v12' });
    const [tried, setTried] = useState(false);
    const set = (k, v) => setF(Object.assign({}, f, { [k]: v }));
    const amt = Number(f.amount);
    const err = {
      name: !f.name.trim() ? 'Give the rule a name' : null,
      amount: f.amountType === 'cost' ? null : f.amount === '' || isNaN(amt) || amt <= 0 ? 'Enter an amount above 0' : f.amountType === 'pct' && amt > 100 ? 'At most 100%' : f.amountType === 'fixed' && amt > 200 ? 'At most S$200' : null,
      cap: f.amountType === 'pct' && f.cap !== '' && (isNaN(Number(f.cap)) || Number(f.cap) <= 0) ? 'Enter a cap above 0 or leave blank' : null,
      time: f.kind === 'time' || f.kind === 'zone' ? (fmt.toMins(f.from) >= (f.to === '24:00' ? 1440 : fmt.toMins(f.to)) ? 'End must be after start' : null) : null,
      zone: f.kind === 'zone' && !f.zoneId ? 'Choose a zone' : null,
    };
    const ok = !Object.values(err).some(Boolean);
    const save = () => {
      setTried(true); if (!ok) return;
      const r = Object.assign({}, f, { name: f.name.trim(), amount: f.amountType === 'cost' ? 0 : amt, cap: f.amountType === 'pct' && f.cap !== '' ? Number(f.cap) : undefined });
      if (!rule) r.id = 'SC-' + String(12 + EM.sum([s.surcharges.length, (s.pricingEdits ? s.pricingEdits.surcharges.length : 0)])).padStart(2, '0') + EM.uid('').slice(0, 3);
      if (!rule) r.version = 'v12';
      edit((e) => { if (rule) Object.assign(e.surcharges.find((x) => x.id === rule.id), r); else e.surcharges.push(r); });
      EM.toast((rule ? 'Rule updated: ' : 'Rule added: ') + r.name, { tone: 'info', sub: 'Publish to apply it to new quotes' });
      close();
    };
    const e = (k) => (tried ? err[k] : null);
    const TIMES = AF.TIMES.concat(['24:00']);
    return html`<div class="modal-bd col gap-16">
      <${EM.Field} label="Rule name" required error=${e('name')}><input class="input" placeholder="e.g. Marina Bay events" value=${f.name} onInput=${(ev) => set('name', ev.target.value)} /></${EM.Field}>
      <div class="g-2">
        <${EM.Field} label="Type"><select class="select" value=${f.kind} disabled=${rule && (rule.kind === 'peak' || rule.kind === 'passthrough')} onChange=${(ev) => set('kind', ev.target.value)}>
          <option value="zone">Zone surcharge</option><option value="time">Time of day</option><option value="holiday">Public holiday</option>${rule && rule.kind === 'peak' && html`<option value="peak">Peak hours (schedule)</option>`}${rule && rule.kind === 'passthrough' && html`<option value="passthrough">Pass-through at cost</option>`}</select></${EM.Field}>
        <${EM.Field} label="Vehicles"><select class="select" value=${f.vehicles} onChange=${(ev) => set('vehicles', ev.target.value)}>${AF.VEH_SCOPES.map((x) => html`<option value=${x.id}>${x.label}</option>`)}</select></${EM.Field}>
      </div>
      ${f.kind === 'zone' && html`<div class="g-2">
        <${EM.Field} label="Zone" error=${e('zone')}><select class="select" value=${f.zoneId} onChange=${(ev) => set('zoneId', ev.target.value)}>${zones.filter((z) => z.layer === 'surcharge' || z.layer === 'secured').map((z) => html`<option value=${z.id}>${z.name} · ${z.type}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="Charged"><select class="select" value=${f.per} onChange=${(ev) => set('per', ev.target.value)}><option value="order">Once per order</option><option value="stop">For every stop in the zone</option></select></${EM.Field}></div>`}
      ${(f.kind === 'zone' || f.kind === 'time') && html`<div class="g-3">
        <${EM.Field} label="Days"><select class="select" value=${f.days} onChange=${(ev) => set('days', ev.target.value)}>${AF.DAY_SETS.map((d) => html`<option value=${d.id}>${d.label}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="From" error=${e('time')}><select class="select" value=${f.from} onChange=${(ev) => set('from', ev.target.value)}>${AF.TIMES.map((t) => html`<option value=${t}>${t}</option>`)}</select></${EM.Field}>
        <${EM.Field} label="To"><select class="select" value=${f.to} onChange=${(ev) => set('to', ev.target.value)}>${TIMES.map((t) => html`<option value=${t}>${t === '24:00' ? '24:00 (midnight)' : t}</option>`)}</select></${EM.Field}></div>`}
      <div class="g-3">
        <${EM.Field} label="Amount type"><select class="select" value=${f.amountType} disabled=${f.kind === 'passthrough'} onChange=${(ev) => set('amountType', ev.target.value)}><option value="fixed">Fixed (S$)</option><option value="pct">Percentage of the fare</option>${f.kind === 'passthrough' && html`<option value="cost">At cost</option>`}</select></${EM.Field}>
        ${f.amountType !== 'cost' && html`<${EM.Field} label=${f.amountType === 'pct' ? 'Percentage' : 'Amount (S$)'} error=${e('amount')}><input class=${'input ' + (e('amount') ? 'invalid' : '')} inputmode="decimal" value=${f.amount} onInput=${(ev) => set('amount', ev.target.value)} /></${EM.Field}>`}
        ${f.amountType === 'pct' && html`<${EM.Field} label="Cap (S$)" optional=${true} error=${e('cap')}><input class="input" inputmode="decimal" value=${f.cap} onInput=${(ev) => set('cap', ev.target.value)} /></${EM.Field}>`}
      </div>
      <${EM.Field} label="Status when published"><select class="select" value=${f.status} onChange=${(ev) => set('status', ev.target.value)}><option value="Live">Live</option><option value="Paused">Paused</option><option value="Draft">Draft (with rate card v13)</option></select></${EM.Field}>
      ${f.kind === 'holiday' && html`<span class="tiny muted">Gazetted holidays loaded: ${Object.values(AF.HOLIDAYS).join(', ')}.</span>`}
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${tried && !ok} onClick=${save}>${rule ? 'Save rule' : 'Add rule'}</button></div>`;
  }

  /* ---------------- peak schedule ---------------- */
  function PeakGrid({ grid, live, rule }) {
    const hours = EM.sum(grid.map((r) => r.filter(Boolean).length));
    const toggle = (d, hr) => edit((e) => { e.peakGrid[d][hr] = !e.peakGrid[d][hr]; });
    const heat = (v) => `rgba(33,33,33,${(0.04 + v * 0.3).toFixed(3)})`;
    const peakBg = (v) => `rgba(235,33,39,${(0.45 + v * 0.45).toFixed(3)})`;
    return html`<section class="card col gap-12" style="flex:2 1 560px;min-width:0">
      <div class="card-hd"><div class="col gap-2"><h2 class="h2">Peak-hour schedule</h2><span class="tiny muted">${hours} peak hours a week · ${rule ? AF.surchargeAmount(rule) : 'no peak rule'} · shading shows order demand over the last 8 weeks</span></div>
        <div class="row gap-8">
          <button type="button" class="btn btn-ghost btn-sm" disabled=${same(grid, live)} onClick=${() => edit((e) => { e.peakGrid = EM.clone(live); })}>Reset to live</button>
          <button type="button" class="btn btn-secondary btn-sm" onClick=${() => edit((e) => { e.peakGrid = e.peakGrid.map((row, d) => row.map((_, hr) => AF.DEMAND[d][hr] >= 0.8)); })}>Match busiest hours</button>
        </div></div>
      <div class="af-heat" role="grid" aria-label="Peak hours by day and hour" style="grid-template-columns:40px repeat(24,minmax(0,1fr))">
        <span></span>${Array.from({ length: 24 }, (_, hr) => html`<span key=${'h' + hr} class="hl">${hr % 3 === 0 ? String(hr).padStart(2, '0') : ''}</span>`)}
        ${DAYS.map((day, d) => html`<span key=${'d' + d} class="dl">${day}</span>${grid[d].map((on, hr) => html`<button type="button" key=${d + '-' + hr} class=${on ? 'on' : ''} aria-pressed=${on} aria-label=${day + ' ' + String(hr).padStart(2, '0') + ':00 ' + (on ? 'peak' : 'normal')}
            title=${day + ' ' + String(hr).padStart(2, '0') + ':00–' + String((hr + 1) % 24).padStart(2, '0') + ':00 · demand ' + Math.round(AF.DEMAND[d][hr] * 100) + '%' + (live[d][hr] !== on ? ' · unpublished' : '')}
            style=${'background:' + (on ? peakBg(AF.DEMAND[d][hr]) : heat(AF.DEMAND[d][hr])) + (live[d][hr] !== on ? ';outline:2px dashed #1D5FD1;outline-offset:-2px' : '')} onClick=${() => toggle(d, hr)}></button>`)}`)}
      </div>
      <div class="row gap-16 wrap tiny muted">
        <span class="row gap-6"><span class="af-sw" style="background:rgba(33,33,33,.06)"></span>Quiet</span><span class="row gap-6"><span class="af-sw" style="background:rgba(33,33,33,.32)"></span>Busy</span>
        <span class="row gap-6"><span class="af-sw" style="background:#EB2127"></span>Peak pricing on</span><span class="row gap-6"><span class="af-sw" style="outline:2px dashed #1D5FD1;outline-offset:-2px;background:#fff"></span>Unpublished</span>
        <span>Select an hour to switch peak pricing on or off.</span>
      </div>
    </section>`;
  }

  /* ---------------- demand caps ---------------- */
  function Caps({ caps }) {
    const set = (k, v) => edit((e) => { e.demandCaps[k] = v; });
    return html`<section class="card col gap-12" style="flex:1 1 320px;min-width:0">
      <h2 class="h2">Demand pricing caps</h2>
      ${h(EM.Switch, { on: caps.enabled, onChange: (v) => set('enabled', v), label: 'Dynamic demand pricing', sub: caps.enabled ? 'Fares rise when riders are short, up to the caps below' : 'Off · fares follow the rate card only' })}
      ${[['light', 'Light delivery'], ['open', 'Open trucks'], ['covered', 'Covered trucks'], ['trailer', 'Trailers']].map(([k, label]) => html`<label key=${k} class="col gap-4">
        <span class="row between small"><span class="strong">${label}</span><b class="sora tnum">×${caps[k].toFixed(2)}</b></span>
        <input type="range" min="1" max="2" step="0.05" value=${caps[k]} disabled=${!caps.enabled} aria-label=${label + ' cap'} onInput=${(e) => set(k, Number(e.target.value))} /></label>`)}
      <${EM.Field} label="Starts when orders wait unmatched for"><select class="select" value=${caps.trigger} disabled=${!caps.enabled} onChange=${(e) => set('trigger', Number(e.target.value))}>${[3, 5, 8, 10].map((m) => html`<option value=${m}>${m} min or more</option>`)}</select></${EM.Field}>
      <span class="tiny muted">The multiplier applies to base fare, distance and stops, never to add-ons. Riders keep their commission share of the extra.</span>
    </section>`;
  }

  /* ---------------- change history ---------------- */
  const PAST = [
    { at: '19 Oct 2026', actor: 'Kenneth Yeo', action: 'Paused surcharge', target: 'Tuas long return', detail: 'Supply in the West improving' },
    { at: '28 Aug 2026', actor: 'Kenneth Yeo', action: 'Edited zone', target: 'CBD', detail: 'Boundary follows the new Marina South roads · 9 points' },
    { at: '1 Jun 2026', actor: 'Kenneth Yeo', action: 'Added surcharge', target: 'Sentosa access', detail: '+S$6.00 per order · cars and trucks' },
    { at: '2 Mar 2026', actor: 'Benjamin Lee', action: 'Updated secured zones', target: 'Jurong Port, Changi Airport, Jurong Island', detail: 'Pass list synced with the port and airport operators' },
  ];
  function History() {
    const s = EM.useStore();
    const rx = /surcharge|zone|peak|demand|caps|schedule/i;
    const recent = s.audit.filter((a) => rx.test(a.action) || rx.test(a.target)).slice(0, 6).map((a) => ({ at: (a.date === EM.TODAY ? 'Today ' : fmt.dateShort(a.date) + ' ') + a.at, actor: a.actor, action: a.action, target: a.target, detail: a.detail }));
    return html`<section class="card col gap-12" style="flex:2 1 480px;min-width:0">
      <div class="card-hd"><h2 class="h2">Change history</h2><a class="btn btn-link btn-sm" href="#/staff">Full audit trail</a></div>
      <ol class="col" style="margin:0;padding:0;list-style:none">${recent.concat(PAST).slice(0, 8).map((e, i) => html`<li key=${i} class="row-t gap-12" style="padding:10px 0;border-bottom:1px solid var(--line-soft)">
        <span class="tiny muted nowrap" style="width:104px;flex:none">${e.at}</span>
        <span class="col gap-2 grow"><span class="small"><b>${e.actor}</b> · ${e.action.toLowerCase()} · ${e.target}</span>${e.detail && html`<span class="tiny muted">${e.detail}</span>`}</span></li>`)}</ol>
    </section>`;
  }

  EM.screen('/pricing/zones', Zones, { code: 'P02', title: 'Zones and surcharges', flow: 'merchants' });
})();
