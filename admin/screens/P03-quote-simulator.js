/* P03 · Quote simulator — price any trip on two rate-card versions side by side: route map, line-by-line
   customer price, rider earnings (commission, CPF), platform take, all-vehicle comparison, saved scenarios. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const AF = window.AF;
  const fmt = EM.fmt;

  const PRESETS = [
    { id: 'golden', label: 'Golden order EM-482913', note: 'Loaded from order EM-482913', pickup: 'Tai Seng', stops: ['Raffles Place', 'Tanjong Pagar'], names: [['Central Kitchen', '18 Tai Seng Street, #03-02'], ['Raffles Place outlet', '6 Battery Road, #01-04'], ['Tanjong Pagar outlet', '7 Wallich Street, #B1-12']], vehicle: 'cov9', date: '2026-11-10', time: '09:12', helpers: 1, addons: {}, wait: 0, customer: 'business', merchantId: 'M-1042', demand: 1, golden: true },
    { id: 'port', label: 'Jurong Port to Tuas (EM-482977)', note: 'Loaded from order EM-482977', pickup: 'Jurong Port', stops: ['Tuas'], names: [['Jurong Port · Gate 3', 'Secured zone'], ['BuildRight Tuas yard', '12 Tuas Avenue 2']], vehicle: 'open14', date: '2026-11-10', time: '09:42', helpers: 0, addons: {}, wait: 0, customer: 'business', merchantId: 'M-1013', demand: 1.2 },
    { id: 'lumen', label: 'Kallang to Clementi (EM-482950)', note: 'Loaded from order EM-482950', pickup: 'Kallang', stops: ['Clementi'], names: [['Lumen warehouse', '25 Kallang Way, #04-11'], ['Lumen Clementi store', '3155 Commonwealth Avenue West']], vehicle: 'car', date: '2026-11-10', time: '09:25', helpers: 0, addons: {}, wait: 0, customer: 'business', merchantId: 'M-1019', demand: 1 },
    { id: 'night', label: 'Late-night airport run', note: 'Sample trip', pickup: 'Ubi', stops: ['Changi Airport'], vehicle: 'cov12', date: '2026-11-12', time: '23:30', helpers: 1, addons: { tailgate: true }, wait: 0, customer: 'personal', merchantId: '', demand: 1 },
    { id: 'sentosa', label: 'Saturday event load to Sentosa', note: 'Sample trip', pickup: 'Kallang', stops: ['Sentosa'], vehicle: 'cov14', date: '2026-11-14', time: '11:30', helpers: 2, addons: { tailgate: true, cover: true }, wait: 15, customer: 'business', merchantId: 'M-1091', demand: 1 },
    { id: 'xmas', label: 'Christmas Day parcel', note: 'Sample trip', pickup: 'Orchard', stops: ['Punggol'], vehicle: 'moto', date: '2026-12-25', time: '14:00', helpers: 0, addons: {}, wait: 0, customer: 'new', merchantId: '', demand: 1 },
  ];
  const fromPreset = (p) => ({ preset: p.id, pickup: p.pickup, stops: p.stops.slice(), vehicle: p.vehicle, date: p.date, time: p.time, helpers: p.helpers, addons: Object.assign({}, p.addons), wait: p.wait, customer: p.customer, merchantId: p.merchantId, demand: p.demand, promoInput: '', promo: '', cpf: true });
  const DEMANDS = [[1, 'Normal'], [1.1, 'Busy ×1.10'], [1.2, 'High ×1.20'], [1.5, 'Surge ×1.50 (before caps)']];
  const timeOk = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

  function Simulator({ query }) {
    const s = EM.useStore();
    const live = AF.live(s); const d = s.rateCards.draft;
    const [f, setF] = useState(() => fromPreset(PRESETS[0]));
    const versions = (d ? [{ id: 'draft', card: d, label: 'v' + d.v + ' · ' + (d.status === 'Draft' ? 'Draft' : d.status) }] : []).concat(s.rateCards.versions.map((x) => ({ id: 'v' + x.v, card: x, label: 'v' + x.v + ' · ' + x.status })));
    const [cmp, setCmp] = useState(() => ({ a: 'v' + live.v, b: d ? 'draft' : 'v' + (s.rateCards.versions.find((x) => x.status !== 'Live') || live).v }));
    const pick = (id) => (versions.find((x) => x.id === id) || versions.find((x) => x.id === 'v' + live.v)).card;
    const A = pick(cmp.a), B = pick(cmp.b);
    const set = (k, v) => setF(Object.assign({}, f, { [k]: v }));
    const preset = PRESETS.find((p) => p.id === f.preset);
    const tOk = timeOk(f.time) && !!f.date;
    const args = (card) => ({ card, vehicle: f.vehicle, pickup: f.pickup, stops: f.stops, date: f.date || EM.TODAY, time: tOk ? f.time : '12:00', helpers: f.helpers, addons: f.addons, wait: f.wait, demand: f.demand, customer: f.customer, merchantId: f.merchantId, promo: f.promo, cpf: f.cpf, includeDraft: card === d });
    const qa = AF.price(args(A)); const qb = AF.price(args(B));
    const v = EM.vehicle(f.vehicle);
    const dow = AF.dow(f.date || EM.TODAY); const gridRow = (dow + 6) % 7; const hr = tOk ? Number(f.time.slice(0, 2)) : 12;
    const ctx = AF.HOLIDAYS[f.date] ? 'Public holiday · ' + AF.HOLIDAYS[f.date] : hr >= 22 || hr < 6 ? 'Late night' : s.peakGrid[gridRow][hr] ? 'Peak hours' : dow === 0 || dow === 6 ? 'Weekend · normal hours' : 'Weekday · normal hours';

    /* table rows: union of line keys in order */
    const keys = []; qa.lines.concat(qb.lines).forEach((l) => { if (!l.info && !keys.includes(l.key)) keys.push(l.key); });
    const rows = keys.map((k) => { const a = qa.lines.find((l) => l.key === k), b = qb.lines.find((l) => l.key === k); return { k, label: (a || b).label, a, b, changed: !a || !b || Math.abs(a.amount - b.amount) > 0.004 }; });
    const changedRows = rows.filter((r) => r.changed);
    const info = qa.lines.filter((l) => l.info);
    const diff = AF.r2(qb.total - qa.total);
    const save = async () => {
      const name = await EM.confirm({ title: 'Save scenario', message: 'Saved scenarios are shared with the pricing team.', input: { label: 'Name', value: (preset ? preset.label : AF.vehLabel(f.vehicle) + ' · ' + f.pickup + ' to ' + f.stops.join(', ')) + ' on ' + AF.cardName(B).split(' · ')[0] }, confirmLabel: 'Save' });
      if (!name) return;
      EM.set((st) => { st.savedScenarios.unshift({ id: 'SCN-' + (st.savedScenarios.length + 2), name: name.trim(), by: AF.ME, at: 'Today ' + EM.nowHM(), state: EM.clone(f), cmp: EM.clone(cmp) }); });
      AF.log('Saved quote scenario', name.trim(), fmt.money(qa.total) + ' vs ' + fmt.money(qb.total));
      EM.toast('Scenario saved', { sub: name.trim() });
    };
    const copy = () => {
      const txt = ['EasyMove quote · ' + AF.cardName(A), AF.vehLabel(f.vehicle) + ' · ' + [f.pickup].concat(f.stops).join(' → ') + ' · ' + qa.km.toFixed(1) + ' km', fmt.date(f.date) + ', ' + f.time, '']
        .concat(qa.lines.filter((l) => !l.info).map((l) => l.label + ': ' + fmt.money(l.amount)))
        .concat(['Delivery fare: ' + fmt.money(qa.fare), 'Platform fee: ' + fmt.money(qa.fee), 'GST 9% on platform fee: ' + fmt.money(qa.gst), 'Total: ' + fmt.money(qa.total)]).join('\n');
      AF.copy(txt, 'Quote copied · ' + fmt.money(qa.total));
    };

    const loadScenario = (sc) => { if (sc.state) { setF(Object.assign({}, sc.state)); if (sc.cmp) setCmp(sc.cmp); } else { setF(fromPreset(PRESETS.find((p) => p.id === sc.preset) || PRESETS[0])); if (d) setCmp({ a: 'v' + live.v, b: 'draft' }); } EM.toast('Scenario loaded', { tone: 'info', sub: sc.name }); };
    const routePts = preset && preset.golden && f.preset === 'golden' ? EM.geo.GOLDEN : EM.geo.route([f.pickup].concat(f.stops).map(AF.pt));
    const names = preset && f.preset === preset.id && preset.names ? preset.names : null;
    const stopName = (i, area) => (names && names[i] ? names[i][0] : area);

    return html`<${window.AD.Shell} active="simulator">
      <${EM.PageHeader} eyebrow="Pricing" title="Quote simulator" sub="What would this trip cost? Compare the live rate card with a draft before it goes live."
        actions=${html`
          <button type="button" class="btn btn-secondary" onClick=${copy}>${EM.icon('copy', 18)}Copy quote</button>
          <button type="button" class="btn btn-secondary" onClick=${save}>${EM.icon('bookmark-plus', 18)}Save scenario</button>
          <a class="btn btn-secondary" href="#/pricing/rate-cards">${EM.icon('table-2', 18)}Rate cards</a>`} />

      <div class="row-t wrap gap-24">
        <div class="col gap-24" style="flex:1 1 340px;min-width:0">
        <section class="card col gap-16" aria-label="Trip inputs">
          <div class="card-hd"><h2 class="h2">Trip</h2><span class="tiny muted">${preset ? preset.note + (JSON.stringify(Object.assign(fromPreset(preset), { promo: f.promo, promoInput: f.promoInput })) !== JSON.stringify(f) ? ' · edited' : '') : 'Custom trip'}</span></div>
          <${EM.Field} label="Start from"><select class="select" value=${f.preset} onChange=${(e) => { const p = PRESETS.find((x) => x.id === e.target.value); if (p) setF(fromPreset(p)); }}>
            ${PRESETS.map((p) => html`<option value=${p.id}>${p.label}</option>`)}<option value="custom" disabled>Custom trip</option></select></${EM.Field}>
          <div class="col gap-8"><span class="label">Route</span>
            <div class="route" role="group" aria-label=${'Route: pickup and ' + f.stops.length + ' stops'}>
              ${[f.pickup].concat(f.stops).map((area, i) => html`<div class="route-row" key=${i}>
                <div class="rdot"><i class=${EM.cx(i === 0 && 'pick', i > 0 && f.stops.length > 1 && 'num')}>${i > 0 && f.stops.length > 1 ? i : ''}</i></div>
                <div class="grow col gap-4" style="min-width:0">
                  <div class="row gap-6"><select class="select sm" aria-label=${i === 0 ? 'Pickup' : 'Stop ' + i} value=${area} onChange=${(e) => { const all = [f.pickup].concat(f.stops); all[i] = e.target.value; setF(Object.assign({}, f, { pickup: all[0], stops: all.slice(1), preset: 'custom' })); }}>
                    ${AF.PLACE_NAMES.map((n) => html`<option value=${n}>${n}</option>`)}</select>
                    ${i > 0 && f.stops.length > 1 && html`<button type="button" class="btn btn-ghost btn-xs btn-icon" aria-label=${'Remove stop ' + i} onClick=${() => setF(Object.assign({}, f, { stops: f.stops.filter((_, j) => j !== i - 1), preset: 'custom' }))}>${EM.icon('x', 14)}</button>`}</div>
                  <span class="raddr">${i === 0 ? 'Pickup' : 'Stop ' + i}${names && names[i] ? ' · ' + names[i][0] + ', ' + names[i][1] : ' · ' + EM.geo.zoneOf(area) + ' zone'}</span>
                </div></div>`)}
            </div>
            <div class="row between gap-8 wrap"><button type="button" class="btn btn-link btn-sm" disabled=${f.stops.length >= 5} onClick=${() => setF(Object.assign({}, f, { stops: f.stops.concat(['Bishan']), preset: 'custom' }))}>${EM.icon('plus', 14)}Add stop</button>
              <span class="small"><b class="sora">${qa.km.toFixed(1)} km</b> <span class="muted">· billed ${qa.billed} km</span></span></div>
          </div>
          <${EM.Field} label="Vehicle"><select class="select" value=${f.vehicle} onChange=${(e) => set('vehicle', e.target.value)}>
            ${AF.GROUPS.map((g) => html`<optgroup label=${g.name}>${EM.VEHICLES.filter((x) => x.group === g.id).map((x) => html`<option value=${x.id}>${x.full}</option>`)}</optgroup>`)}</select></${EM.Field}>
          <div class="g-2">
            <${EM.Field} label="Date"><input class="input" type="date" value=${f.date} onInput=${(e) => set('date', e.target.value)} /></${EM.Field}>
            <${EM.Field} label="Pickup time" error=${timeOk(f.time) ? null : 'Use 24-hour HH:MM'}><input class=${'input ' + (timeOk(f.time) ? '' : 'invalid')} inputmode="numeric" placeholder="09:12" value=${f.time} onInput=${(e) => set('time', e.target.value)} /></${EM.Field}>
          </div>
          <div class="row gap-8 wrap"><span class=${'pill ' + (ctx.startsWith('Peak') || ctx.startsWith('Late') || ctx.startsWith('Public') ? 'warn' : 'neutral')}>${ctx}</span>${f.date && html`<span class="tiny muted">${fmt.date(f.date)}</span>`}</div>
          <${EM.Field} label="Demand at pickup"><select class="select" value=${f.demand} onChange=${(e) => set('demand', Number(e.target.value))}>${DEMANDS.map(([m, l]) => html`<option value=${m}>${l}</option>`)}</select></${EM.Field}>
          <fieldset class="col gap-10" style="border:0;padding:0;margin:0"><legend class="label" style="margin-bottom:8px">Add-ons</legend>
            <div class="row between gap-8"><span class="small">Helpers <span class="muted">· ${A.rates[v.id].helper == null ? 'not offered for ' + v.short.toLowerCase() + 's' : fmt.money(A.rates[v.id].helper) + ' each'}</span></span>
              <div class="row gap-6"><button type="button" class="btn btn-secondary btn-xs btn-icon" aria-label="Fewer helpers" disabled=${f.helpers <= 0} onClick=${() => set('helpers', f.helpers - 1)}>${EM.icon('minus', 14)}</button><b class="tnum" style="min-width:16px;text-align:center">${f.helpers}</b><button type="button" class="btn btn-secondary btn-xs btn-icon" aria-label="More helpers" disabled=${f.helpers >= 3 || A.rates[v.id].helper == null} onClick=${() => set('helpers', f.helpers + 1)}>${EM.icon('plus', 14)}</button></div></div>
            ${[['door', 'Door-to-door', A.extras.door], ['tailgate', 'Tailgate lift', A.extras.tailgate], ['cover', 'Extra cover to S$5,000', A.extras.cover], ['ret', 'Return trip', null]].map(([k, l, p]) => html`<label key=${k} class="check-row small"><input type="checkbox" checked=${!!f.addons[k]} disabled=${k === 'tailgate' && v.group === 'light'} onChange=${() => set('addons', Object.assign({}, f.addons, { [k]: !f.addons[k] }))} /><span class="grow">${l}${k === 'tailgate' && v.group === 'light' ? ' · trucks only' : ''}</span><span class="muted tnum">${p != null ? '+' + fmt.money(p) : A.extras.returnPct + '% of base'}</span></label>`)}
            <div class="row between gap-8"><span class="small">Waiting at pickup</span><span class="row gap-6"><input class="input sm" style="width:72px;text-align:right" type="number" min="0" max="120" aria-label="Waiting minutes" value=${f.wait} onInput=${(e) => set('wait', Math.max(0, Math.min(120, Number(e.target.value) || 0)))} /><span class="small muted">min</span></span></div>
          </fieldset>
          <div class="col gap-8"><span class="label">Customer</span>
            ${h(EM.Tabs, { kind: 'seg', value: f.customer, onChange: (x) => set('customer', x), tabs: [{ id: 'personal', label: 'Personal' }, { id: 'new', label: 'New user' }, { id: 'business', label: 'Business' }] })}
            ${f.customer === 'business' && html`<select class="select" aria-label="Business account" value=${f.merchantId} onChange=${(e) => set('merchantId', e.target.value)}><option value="">Choose a business account…</option>${s.merchants.map((m) => html`<option value=${m.id}>${m.name}${s.rateOverrides.some((o) => o.merchantId === m.id && o.status !== 'Ended') ? ' · has business rate' : ''}</option>`)}</select>`}
            ${f.customer === 'business' && f.merchantId && html`<span class="tiny muted">${(() => { const o = s.rateOverrides.filter((x) => x.merchantId === f.merchantId && x.status !== 'Ended'); return o.length ? 'Business rate: ' + o.map((x) => x.scopeLabel + ' ' + AF.overrideLabel(x) + (x.from > (f.date || EM.TODAY) ? ' from ' + fmt.dateShort(x.from) : '')).join('; ') : 'Standard rates'; })()}</span>`}
          </div>
          <div class="col gap-6"><span class="label">Promo code</span>
            <form class="row gap-8" onSubmit=${(e) => { e.preventDefault(); set('promo', f.promoInput.trim().toUpperCase()); }}>
              <input class="input" aria-label="Promo code" placeholder="e.g. TRUCK10" value=${f.promoInput} onInput=${(e) => set('promoInput', e.target.value.toUpperCase())} />
              ${f.promo ? html`<button type="button" class="btn btn-secondary" onClick=${() => setF(Object.assign({}, f, { promo: '', promoInput: '' }))}>Remove</button>` : html`<button type="submit" class="btn btn-secondary" disabled=${!f.promoInput.trim()}>Apply</button>`}
            </form>
            ${f.promo && qa.promo && (qa.promo.ok ? html`<span class="small t-ok row gap-6">${EM.icon('circle-check', 14)}${f.promo} applied · ${qa.promo.desc} · −${fmt.money(qa.promo.amount)}</span>` : html`<span class="small t-danger row gap-6">${EM.icon('circle-alert', 14)}${qa.promo.error}</span>`)}
          </div>
          ${h(EM.Switch, { on: f.cpf, onChange: (x) => set('cpf', x), label: 'Rider pays CPF', sub: 'Citizen or PR born 1995 or later, or opted in' })}
          <div class="g-2">
            <${EM.Field} label="Compare"><select class="select" value=${cmp.a} onChange=${(e) => setCmp(Object.assign({}, cmp, { a: e.target.value }))}>${versions.map((x) => html`<option value=${x.id}>${x.label}</option>`)}</select></${EM.Field}>
            <${EM.Field} label="With"><select class="select" value=${cmp.b} onChange=${(e) => setCmp(Object.assign({}, cmp, { b: e.target.value }))}>${versions.map((x) => html`<option value=${x.id}>${x.label}</option>`)}</select></${EM.Field}>
          </div>
        </section>
        <${Saved} onLoad=${loadScenario} />
        </div>

        <div class="col gap-24" style="flex:2 1 520px;min-width:0">
          <section class="card flush" style="overflow:hidden" aria-label="Route map">
            ${h(EM.Map, { fit: [f.pickup].concat(f.stops).map(AF.pt), pad: { t: 70, r: 70, b: 50, l: 70 }, height: 300, routes: [{ pts: routePts }], ariaLabel: 'Route map',
              pins: [{ at: AF.pt(f.pickup), type: 'pickup', label: stopName(0, f.pickup), dark: true }].concat(f.stops.map((a, i) => ({ at: AF.pt(a), type: 'drop', n: i + 1, label: f.stops.length === 1 ? stopName(i + 1, a) : null }))),
              legend: html`<span>${qa.km.toFixed(1)} km · ${v.short}</span>${f.stops.length > 1 ? f.stops.map((a, i) => html`<span key=${i} class="row gap-6" style="font-weight:500"><b class="t-red">${i + 1}</b>${stopName(i + 1, a)}</span>`) : ''}` })}
          </section>
          <section class="card flush" aria-label="Simulation results" style="overflow:hidden">
            <div class="card-hd pad"><h2 class="h2">Results</h2><span class="row gap-6 tiny muted"><span class="af-sw" style="background:#FFF4E0"></span>Changed line · simulated ${EM.nowHM()}</span></div>
            <div class="table-wrap"><table class="table">
              <thead><tr><th>Line</th><th class="num">${h(EM.Pill, { tone: A.status === 'Live' ? 'ok' : 'neutral' }, AF.cardName(A))}</th><th class="num">${h(EM.Pill, { tone: B.status === 'Live' ? 'ok' : B === d ? 'neutral' : 'neutral' }, AF.cardName(B))}</th></tr></thead>
              <tbody>
                ${rows.map((r) => html`<tr key=${r.k} class=${r.changed ? 'af-row-hl' : ''}><td><div class="col"><span>${r.label}</span>${r.changed && r.a && r.b && r.a.note !== r.b.note ? html`<span class="tiny t-warn">${r.a.note} → ${r.b.note}</span>` : (r.a || r.b).note && html`<span class="tiny muted">${(r.a || r.b).note}</span>`}</div></td>
                  <td class="num">${r.a ? fmt.money(r.a.amount) : '—'}</td><td class="num">${r.b ? fmt.money(r.b.amount) : '—'}</td></tr>`)}
                <tr class="af-total"><td>Delivery fare</td><td class="num">${fmt.money(qa.fare)}</td><td class="num">${fmt.money(qb.fare)}</td></tr>
                <tr><td>Platform fee</td><td class="num">${fmt.money(qa.fee)}</td><td class="num">${fmt.money(qb.fee)}</td></tr>
                <tr><td>GST 9% on platform fee</td><td class="num">${fmt.money(qa.gst)}</td><td class="num">${fmt.money(qb.gst)}</td></tr>
                <tr class="af-total"><td>Total</td><td class="num price" style="font-size:18px" data-test="total-a">${fmt.money(qa.total)}</td><td class="num price" style="font-size:18px" data-test="total-b">${fmt.money(qb.total)}</td></tr>
              </tbody></table></div>
            ${(info.length > 0 || qa.notes.length > 0) && html`<div class="col gap-4" style="padding:10px 16px;border-top:1px solid var(--line)">${info.map((l) => html`<span class="tiny muted row gap-6">${EM.icon('info', 13)}${l.label}: ${l.note.toLowerCase()}.</span>`)}${qa.notes.map((n) => html`<span class="tiny t-warn row gap-6">${EM.icon('triangle-alert', 13)}${n}</span>`)}</div>`}
            <div class="row between gap-12 wrap" style="padding:14px 16px;border-top:1px solid var(--line);background:var(--paper-alt)">
              <span class="col gap-2"><span class="small strong">Difference for this trip</span><span class="tiny muted">${changedRows.length ? changedRows.length + (changedRows.length === 1 ? ' line changed: ' : ' lines changed: ') + changedRows.map((r) => r.label.replace(/ ×.*| \(.*| [0-9.]+ km/, '').toLowerCase()).join(' and ') : 'No line changes'}</span></span>
              <b class="sora" style=${'font-size:20px;color:' + (diff > 0 ? 'var(--red-deep)' : diff < 0 ? 'var(--ok)' : 'var(--ink)')}>${AF.signed(diff)} <span class="small muted" style="font-weight:500">(${AF.pctStr(AF.pctChange(qa.total, qb.total))})</span></b>
            </div>
            <div class="col gap-8" style="padding:16px;border-top:1px solid var(--line)">
              <h3 class="h3">Where the delivery fare goes</h3>
              <div class="table-wrap"><table class="table compact">
                <thead><tr><th>Split</th><th class="num">${AF.cardName(A)}</th><th class="num">${AF.cardName(B)}</th></tr></thead>
                <tbody>
                  ${[
                    ['Fare the rider is paid on', qa.riderBase, qb.riderBase, qa.discounts ? 'before discounts funded by EasyMove' : null],
                    ['Platform commission', -qa.commission, -qb.commission, qa.comm + '%' + (qa.comm !== qb.comm ? ' → ' + qb.comm + '%' : '')],
                    ['Rider gross earnings', qa.riderGross, qb.riderGross, 'after ' + qa.comm + '% commission', 'strong'],
                    f.cpf && ['CPF worker share', -qa.cpfWorker, -qb.cpfWorker, '13% of ' + fmt.money(qa.cpfNet) + ' net earnings after the 60% expense deduction'],
                    ['Rider payout for this job', qa.riderNet, qb.riderNet, 'rider earns ≈ this amount', 'strong'],
                    ['Platform fee', qa.fee, qb.fee, 'GST ' + fmt.money(qa.gst) + ' collected for IRAS'],
                    qa.discounts !== 0 && ['Discounts and top-ups', qa.discounts, qb.discounts, 'promo, business rate, minimum fare'],
                    f.cpf && ['CPF operator share', -qa.cpfOperator, -qb.cpfOperator, '7% paid by EasyMove'],
                    ['Platform take', qa.platform, qb.platform, 'commission + fee − discounts − operator CPF', 'strong'],
                  ].filter(Boolean).map(([l, a, b, sub, cls]) => html`<tr key=${l} class=${Math.abs(a - b) > 0.004 ? 'af-row-hl' : ''}><td><div class="col"><span class=${cls || ''}>${l}</span>${sub && html`<span class="tiny muted">${sub}</span>`}</div></td><td class=${'num ' + (cls || '')}>${fmt.money(a)}</td><td class=${'num ' + (cls || '')}>${fmt.money(b)}</td></tr>`)}
                </tbody></table></div>
              <span class="tiny muted">The platform fee and GST are not part of the rider's fare. Payouts are weekly; CPF is paid to the CPF Board in the monthly run.</span>
            </div>
          </section>
        </div>
      </div>

      <${VehicleCompare} f=${f} args=${args} A=${A} B=${B} onPick=${(id) => set('vehicle', id)} />

      <${AF.SubmitPanel} key=${d ? d.v + d.status : 'none'} compact=${true} />
    </${window.AD.Shell}>`;
  }

  function VehicleCompare({ f, args, A, B, onPick }) {
    const [group, setGroup] = useState('all');
    const list = EM.VEHICLES.filter((x) => group === 'all' || x.group === group);
    return html`<section class="card flush" style="overflow:hidden">
      <div class="card-hd pad"><div class="col gap-2"><h2 class="h2">Same trip, every vehicle</h2><span class="tiny muted">Select a row to switch the vehicle above</span></div>
        ${h(EM.Tabs, { kind: 'seg', value: group, onChange: setGroup, tabs: [{ id: 'all', label: 'All 18' }].concat(AF.GROUPS.map((g) => ({ id: g.id, label: g.name.replace(' delivery', '') }))) })}</div>
      <div class="table-wrap"><table class="table compact">
        <thead><tr><th>Vehicle</th><th class="num">Fare · ${AF.cardName(A)}</th><th class="num">Total</th><th class="num">Fare · ${AF.cardName(B)}</th><th class="num">Change</th><th class="num">Rider payout</th><th class="num">Platform take</th></tr></thead>
        <tbody>${list.map((x) => {
          const a = AF.price(Object.assign(args(A), { vehicle: x.id })); const b = AF.price(Object.assign(args(B), { vehicle: x.id })); const on = x.id === f.vehicle;
          return html`<tr key=${x.id} class=${'click ' + (on ? 'sel' : '')} tabindex="0" aria-selected=${on} onClick=${() => onPick(x.id)} onKeyDown=${(e) => e.key === 'Enter' && onPick(x.id)}>
            <td><span class="row gap-8">${on && html`<span class="t-red">${EM.icon('check', 14)}</span>`}<span class=${on ? 'strong' : ''}>${x.full}</span></span></td>
            <td class="num">${fmt.money(a.fare)}</td><td class="num strong">${fmt.money(a.total)}</td><td class="num">${fmt.money(b.fare)}</td>
            <td class=${'num ' + (b.fare > a.fare ? 't-danger' : b.fare < a.fare ? 't-ok' : 'muted')}>${Math.abs(b.fare - a.fare) < 0.005 ? '—' : AF.signed(b.fare - a.fare)}</td>
            <td class="num">${fmt.money(a.riderNet)}</td><td class="num">${fmt.money(a.platform)}</td></tr>`;
        })}</tbody></table></div>
    </section>`;
  }

  function Saved({ onLoad }) {
    const s = EM.useStore();
    const del = (sc) => { EM.set((st) => { st.savedScenarios = st.savedScenarios.filter((x) => x.id !== sc.id); }); EM.toast('Scenario deleted', { tone: 'info' }); };
    return html`<section class="card col gap-12" style="min-width:0">
      <div class="card-hd"><h2 class="h2">Saved scenarios</h2><span class="tiny muted">${s.savedScenarios.length}</span></div>
      ${s.savedScenarios.length === 0 && h(EM.Empty, { icon: 'bookmark', title: 'No saved scenarios', sub: 'Use Save scenario to keep a trip for later.' })}
      <ul class="list" style="margin:0;padding:0;list-style:none">${s.savedScenarios.map((sc) => html`<li key=${sc.id} class="list-row" style="min-height:52px">
        <span class="grow col gap-2"><span class="small strong">${sc.name}</span><span class="tiny muted">${sc.by} · ${sc.at}</span></span>
        <button type="button" class="btn btn-secondary btn-xs" onClick=${() => onLoad(sc)}>Load</button>
        <button type="button" class="btn btn-ghost btn-xs btn-icon" aria-label=${'Delete ' + sc.name} onClick=${() => del(sc)}>${EM.icon('trash-2', 14)}</button></li>`)}</ul>
    </section>`;
  }

  EM.screen('/pricing/simulator', Simulator, { code: 'P03', title: 'Quote simulator', flow: 'merchants' });
})();
