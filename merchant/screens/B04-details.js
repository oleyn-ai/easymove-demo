/* B04 · Time and items — Now / Schedule, item details and photos, add-ons (helpers 0–3),
   notes, rider preference, prohibited-items confirmation. Step 3 of 4. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, useState } = EM;
  const MX = window.MX;
  const fmt = EM.fmt;
  const CATS = ['Food and beverage', 'Retail stock', 'Electronics', 'Documents', 'Furniture', 'Construction materials', 'Other'];
  const PREFS = [['first', 'Favourites first', 'heart'], ['only', 'Favourites only', null], ['any', 'Any rider', null]];

  function slots(date) {
    const out = [];
    const min = date === EM.TODAY ? Math.ceil((EM.nowMins() + 30) / 30) * 30 : 0;
    for (let m = 7 * 60; m <= 21 * 60 + 30; m += 30) if (m >= min) out.push(fmt.hm(m));
    return out;
  }

  function Details() {
    const MB = window.MB;
    const d = MB.useDraft();
    const v = EM.vehicle(d.vehicle);
    const it = Object.assign({ category: 'Food and beverage', qty: 1, weight: 0, desc: '', declared: '', photos: [] }, d.items || {});
    const [agree, setAgree] = useState(true);
    const [seen, setSeen] = useState({});
    const q = MX.quote(d);
    const setItem = (k, val) => MX.setDraft((dd) => { dd.items = Object.assign({}, dd.items, { [k]: val }); });
    const num = (s) => { const n = String(s).replace(/[^\d]/g, ''); return n === '' ? '' : Number(n); };
    const days = Array.from({ length: 7 }, (_, i) => EM.addDays(EM.TODAY, i));
    const date = d.scheduledDate || EM.TODAY;
    const times = slots(date);
    const photos = (it.photos || []).slice();
    if (it.photo && !photos.length) photos.push({ seed: 2, ts: d.golden ? '09:10' : EM.nowHM(), def: true });

    const E = {};
    if (!(Number(it.qty) >= 1)) E.qty = 'At least 1';
    if (!(Number(it.weight) > 0)) E.weight = 'Add the weight'; else if (Number(it.weight) > v.kg) E.weight = 'Too heavy for ' + v.short + ' (up to ' + fmt.kg(v.kg) + ')';
    if (!String(it.desc || '').trim()) E.desc = 'Say what you are sending';
    if (d.when === 'scheduled' && !times.includes(d.scheduledAt)) E.time = 'Pick a time at least 30 min from now';
    if (Number(it.declared) > 100000) E.declared = 'Enter a value up to S$100,000';
    const ok = Object.keys(E).length === 0 && agree;
    const show = (k) => (seen[k] || k === 'weight' || k === 'time' ? E[k] : null);
    const touch = (k) => () => setSeen(Object.assign({}, seen, { [k]: true }));

    const addPhoto = () => EM.camera({ title: 'Photo of the items', hint: 'Show the goods and any labels', onCapture: (shot) => MX.setDraft((dd) => { const cur = (dd.items.photos || []).slice(); if (dd.items.photo && !cur.length) cur.push({ seed: 2, ts: dd.golden ? '09:10' : EM.nowHM() }); cur.push({ seed: shot.seed, ts: shot.ts }); dd.items = Object.assign({}, dd.items, { photos: cur, photo: true }); }) });
    const delPhoto = (i) => MX.setDraft((dd) => { const cur = photos.slice(); cur.splice(i, 1); dd.items = Object.assign({}, dd.items, { photos: cur.filter((p) => !p.def), photo: cur.length > 0 }); });
    const helperOk = MB.helperOk(d.vehicle);
    const setHelpers = (n) => MX.setDraft({ helpers: EM.clamp(n, 0, 3) });
    const toggleAddon = (id) => MX.setDraft((dd) => { const a = dd.addons || []; dd.addons = a.includes(id) ? a.filter((x) => x !== id) : a.concat([id]); });
    const addonPrice = (a) => (a.id === 'return' ? EM.round2(v.from * 0.5) : a.price);
    const pref = d.riderPref || 'first';
    const favs = 2;

    const footer = html`<${MB.PriceFoot} label="Delivery fare" amount=${q.fare} hint=${!agree ? 'Confirm the prohibited items check to continue' : Object.keys(E).length ? 'Fix the highlighted details to continue' : null}
      action=${html`<button type="button" class="btn btn-primary" style="padding:0 32px" disabled=${!ok} onClick=${() => EM.go('/app/book/review')}>Review</button>`} />`;

    return html`<${EM.Screen} header=${html`<${MB.WizTop} title="Time and items" step=${3} back="/app/book/vehicle" />`} footer=${footer}>
      <div class="col gap-16">
        <section class="col gap-8" aria-labelledby="when">
          <h2 id="when" class="section-t">Pickup time</h2>
          <div class="mb-seg" role="group" aria-label="Pickup time">
            <button type="button" aria-pressed=${d.when !== 'scheduled'} class=${d.when !== 'scheduled' ? 'on' : ''} onClick=${() => MX.setDraft({ when: 'now' })}>${EM.icon('zap', 18)}Now</button>
            <button type="button" aria-pressed=${d.when === 'scheduled'} class=${d.when === 'scheduled' ? 'on' : ''} onClick=${() => MX.setDraft((dd) => { dd.when = 'scheduled'; const ts = slots(dd.scheduledDate || EM.TODAY); if (!ts.includes(dd.scheduledAt)) dd.scheduledAt = ts.includes('14:00') ? '14:00' : ts[0] || '09:00'; if (!ts.length) dd.scheduledDate = EM.addDays(EM.TODAY, 1); })}>${EM.icon('calendar', 18)}Schedule</button>
          </div>
          ${d.when === 'scheduled' ? html`<div class="m-card col gap-12" style="padding:14px">
              <div class="chips scroll" role="group" aria-label="Pickup date">${days.map((iso, i) => html`<${EM.Chip} key=${iso} sm=${true} on=${date === iso} onClick=${() => MX.setDraft((dd) => { dd.scheduledDate = iso; const ts = slots(iso); if (!ts.includes(dd.scheduledAt)) dd.scheduledAt = ts.includes('14:00') ? '14:00' : ts[0]; })}>${i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : fmt.dayShort(iso)}</${EM.Chip}>`)}</div>
              <${EM.Field} label="Pickup at" error=${show('time')}>
                <select class="select lg" value=${d.scheduledAt} onChange=${(e) => MX.setDraft({ scheduledAt: e.target.value })}>${times.length ? times.map((t) => html`<option key=${t} value=${t}>${t}</option>`) : html`<option value="">No more slots today</option>`}</select>
              </${EM.Field}>
              <span class="tiny muted">${fmt.date(date)}, ${d.scheduledAt || '—'}. We start finding a rider 30 min before.</span>
            </div>`
          : html`<span class="tiny muted">Pickup as soon as a rider accepts. Or schedule 30 min to 30 days ahead.</span>`}
        </section>

        <section class="m-card col gap-12" aria-labelledby="items">
          <h2 id="items" class="section-t">Items</h2>
          <${EM.Field} label="Category"><select class="select lg" value=${it.category} onChange=${(e) => setItem('category', e.target.value)}>${CATS.map((c) => html`<option key=${c} value=${c}>${c}</option>`)}</select></${EM.Field}>
          <div class="g-2" style="gap:10px">
            <label class="field"><span class="label">Quantity</span>
              <span class=${EM.cx('mb-box', E.qty && 'invalid')}><input inputmode="numeric" aria-label="Quantity" value=${it.qty} style="width:40px;flex:0 1 48px" onInput=${(e) => setItem('qty', num(e.target.value))} onBlur=${touch('qty')} /><span>${MB.unitOf(it.desc, it.qty)}</span></span>
              ${E.qty && show('qty') && html`<span class="err">${EM.icon('circle-alert', 14)}${E.qty}</span>`}</label>
            <label class="field"><span class="label">Total weight</span>
              <span class=${EM.cx('mb-box', E.weight && 'invalid')}><span>about</span><input inputmode="numeric" aria-label="Total weight in kg" value=${it.weight} style="width:44px" onInput=${(e) => setItem('weight', num(e.target.value))} /><span>kg</span></span></label>
          </div>
          ${E.weight && html`<span class="err" style="margin-top:-6px">${EM.icon('circle-alert', 14)}${E.weight}.${Number(it.weight) > v.kg ? html` <a href="#/app/book/vehicle" class="strong" style="color:var(--red-deep);margin-left:2px">Change vehicle</a>` : null}</span>`}
          <${EM.Field} label="What's inside" error=${show('desc')}><input class=${EM.cx('input lg', show('desc') && 'invalid')} value=${it.desc} placeholder="e.g. Pastry cartons" onInput=${(e) => setItem('desc', e.target.value)} onBlur=${touch('desc')} /></${EM.Field}>
          <div class="col gap-6">
            <span class="label">Photos <span class="muted" style="font-weight:500">(optional)</span></span>
            <div class="row gap-8 wrap">
              ${photos.map((p, i) => html`<div key=${i + '-' + p.seed} class="rel" style="width:72px;height:72px">
                <${EM.Photo} seed=${p.seed} w=${72} h=${72} radius=${10} stamp=${p.ts} label=${'Item photo ' + (i + 1)} onClick=${() => EM.viewPhoto({ seed: p.seed, title: 'Item photo ' + (i + 1), stamp: 'Taken ' + p.ts })} />
                <button type="button" aria-label=${'Remove photo ' + (i + 1)} onClick=${() => delPhoto(i)} style="position:absolute;top:-6px;right:-6px;width:24px;height:24px;border-radius:999px;border:2px solid #fff;background:var(--ink);color:#fff;display:flex;align-items:center;justify-content:center;padding:0">${EM.icon('x', 13, { stroke: 3 })}</button>
              </div>`)}
              ${photos.length < 4 && html`<button type="button" class="photo-add" style="width:72px;height:72px;font-size:11px" onClick=${addPhoto}>${EM.icon('camera', 20)}Add photo</button>`}
            </div>
          </div>
          <label class="field"><span class="label">Declared value</span>
            <span class=${EM.cx('mb-box', E.declared && 'invalid')}><span style="font-size:15px">S$</span><input inputmode="decimal" aria-label="Declared value in Singapore dollars" value=${it.declared === '' || it.declared == null ? '' : fmt.num(it.declared)} placeholder="0" onInput=${(e) => setItem('declared', num(e.target.value))} /></span>
            ${E.declared ? html`<span class="err">${EM.icon('circle-alert', 14)}${E.declared}</span>` : html`<span class="hint">Used if you ever need to make a claim.${Number(it.declared) > 5000 && !(d.addons || []).includes('cover') ? ' Consider extra cover below.' : ''}</span>`}</label>
        </section>

        <section class="m-card col" aria-labelledby="addons" style="padding:12px 16px">
          <h2 id="addons" class="section-t" style="margin:4px 0 6px">Add-ons</h2>
          <div class="row gap-12" style="min-height:60px;border-bottom:1px solid var(--line)">
            <span class="grow col"><span class="small strong" style="font-size:14px;line-height:20px">Helper${d.helpers && helperOk ? ' × ' + d.helpers : ''}</span><span class="tiny muted">${helperOk ? 'Loads and unloads with the rider · S$30.00 each' : 'Not available for ' + v.name.toLowerCase() + 's'}</span></span>
            ${helperOk && d.helpers > 0 && html`<span class="price small">${fmt.money(30 * d.helpers, { sign: true })}</span>`}
            <span class="mb-step" role="group" aria-label="Number of helpers">
              <button type="button" aria-label="Fewer helpers" disabled=${!helperOk || !d.helpers} onClick=${() => setHelpers((d.helpers || 0) - 1)}>${EM.icon('minus', 16)}</button>
              <b class="tnum" aria-live="polite">${helperOk ? d.helpers || 0 : 0}</b>
              <button type="button" aria-label="More helpers" disabled=${!helperOk || (d.helpers || 0) >= 3} onClick=${() => setHelpers((d.helpers || 0) + 1)}>${EM.icon('plus', 16)}</button>
            </span>
          </div>
          ${EM.ADDONS.filter((a) => a.id !== 'helper').map((a, i, arr) => {
            const allowed = MB.addonOk(a, d.vehicle);
            const on = (d.addons || []).includes(a.id) && allowed;
            const sub = a.id === 'return' ? 'Back to ' + d.pickup.name + ' after the last stop' : a.sub;
            return html`<button type="button" key=${a.id} role="checkbox" aria-checked=${on} disabled=${!allowed} class="row gap-12" style=${'min-height:56px;border:0;background:none;padding:0;text-align:left;width:100%;cursor:' + (allowed ? 'pointer' : 'not-allowed') + ';' + (i < arr.length - 1 ? 'border-bottom:1px solid var(--line);' : '') + (allowed ? '' : 'opacity:.5')} onClick=${() => toggleAddon(a.id)}>
              <span class=${EM.cx('mb-check', on && 'on')}>${on ? EM.icon('check', 14, { stroke: 3 }) : null}</span>
              <span class="grow col"><span class="small strong" style="font-size:14px;line-height:20px">${a.label}</span><span class="tiny muted">${allowed ? sub : 'Only for trucks and trailers'}</span></span>
              <span class=${on ? 'price small' : 'small muted'}>${fmt.money(addonPrice(a), { sign: true })}</span>
            </button>`;
          })}
        </section>

        <${EM.Field} label="Notes to rider" optional=${true}><textarea class="textarea" rows="2" style="font-size:15px;line-height:22px;min-height:72px" value=${d.notes || ''} placeholder="Loading bay, access, who to call" onInput=${(e) => MX.setDraft({ notes: e.target.value })}></textarea></${EM.Field}>

        <div class="col gap-8" role="group" aria-labelledby="pref">
          <span id="pref" class="label">Rider preference</span>
          <div class="chips">${PREFS.map(([id, label, icon]) => html`<${EM.Chip} key=${id} sm=${false} icon=${icon} on=${pref === id} onClick=${() => MX.setDraft({ riderPref: id })}>${label}</${EM.Chip}>`)}</div>
          <span class="tiny muted">${pref === 'any' ? 'The job goes to the nearest available rider.' : pref === 'only' ? 'Only your ' + favs + ' favourite riders see this job. It may take longer.' : 'Your ' + favs + ' favourite riders see this job before anyone else.'}</span>
        </div>

        <div class="row-t gap-12" style="padding:12px 14px;background:#fff;border:1px solid var(--line);border-radius:12px">
          <button type="button" role="checkbox" aria-checked=${agree} aria-label="I confirm these items are not on the prohibited items list" class=${EM.cx('mb-check', agree && 'on')} style="margin-top:1px;cursor:pointer" onClick=${() => setAgree(!agree)}>${agree ? EM.icon('check', 14, { stroke: 3 }) : null}</button>
          <span class="small">I confirm these items are not on the prohibited items list. <button type="button" class="link-btn" style="color:var(--red-deep)" onClick=${() => MB.prohibited()}>See the list</button></span>
        </div>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/book/details', Details, { code: 'B04', title: 'Time and items', flow: 'book', surface: 'app' });
})();
