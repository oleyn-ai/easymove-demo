/* T03 · Proof of pickup — 2+ photos (stamped), item count, loaded and secured, damage note, refuse load, confirm pickup. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h } = EM;
  const RD = window.RD;
  const RJ = window.RJ;
  const fmt = EM.fmt;

  const SLOTS = ['cartons stacked', 'cartons in truck'];
  const DAMAGE = ['Carton crushed', 'Wet packaging', 'Missing items', 'Seal broken'];

  function PickupProof({ params }) {
    const id = params.id;
    const t = RJ.useTrip(id, 'loading');
    const job = RD.job(id);
    const photos = t.photos || [];
    const count = t.count == null ? 24 : t.count;
    const expected = 24;
    const dmg = t.damage;
    const upd = (fn) => EM.set((s) => { if (s.trip && s.trip.id === id) fn(s.trip); });

    const shoot = (i) => EM.camera({
      title: 'Photo ' + (i + 1) + (SLOTS[i] ? ' · ' + SLOTS[i] : ''), kind: 'photo', hint: i === 0 ? 'Show all the cartons together' : i === 1 ? 'Show how they sit in the truck' : 'Anything else worth recording',
      onCapture: (shot) => upd((tr) => { const p = { seed: shot.seed, ts: shot.ts, label: SLOTS[i] || 'Extra photo' }; if (i < tr.photos.length) tr.photos[i] = p; else tr.photos.push(p); }),
    });
    const photoMenu = (i) => {
      const p = photos[i];
      EM.sheet({
        title: 'Photo ' + (i + 1) + ' · ' + p.label, sub: fmt.date(EM.TODAY) + ' · ' + p.ts + ' · GPS tagged at Central Kitchen',
        body: html`<div style="display:flex;justify-content:center">${h(EM.Photo, { seed: p.seed, w: '100%', h: 300 })}</div>`,
        actions: [
          { label: 'Remove', kind: 'danger', icon: 'trash-2', onClick: (close) => { close(); upd((tr) => { tr.photos.splice(i, 1); }); EM.toast('Photo removed', { tone: 'info' }); } },
          { label: 'Retake', kind: 'dark', icon: 'rotate-ccw', onClick: (close) => { close(); shoot(i); } },
        ],
      });
    };
    const refuse = async () => {
      const why = await EM.confirm({ title: 'Refuse this load?', message: 'If the goods are unsafe, badly packed or too big for your truck, you can refuse without penalty. Kopi Lane is told and the waiting fee is still paid.', input: { label: 'Why are you refusing?', type: 'select', options: ['Too heavy or too big for a covered 9ft', 'Badly packed, could be damaged', 'Dangerous goods not declared', 'Goods not ready after 30 min'] }, confirmLabel: 'Refuse load', danger: true });
      if (why) EM.go(RJ.cancelTrip('Load refused: ' + why.toLowerCase()));
    };

    const needs = [];
    if (photos.length < 2) needs.push((2 - photos.length) + ' more photo' + (photos.length === 1 ? '' : 's'));
    if (!t.secured) needs.push('tick loaded and secured');
    if (count !== expected && !(dmg && dmg.text && dmg.text.trim().length >= 6)) needs.push('a note on the count');
    if (dmg && dmg.on && !(dmg.text && dmg.text.trim().length >= 6)) needs.push('describe the damage');
    const ok = needs.length === 0;

    const tile = (i) => {
      const p = photos[i];
      if (p) return html`<div key=${i} style="position:relative;flex:1;min-width:0">
        ${h(EM.Photo, { seed: p.seed, w: '100%', h: 176, stamp: RJ.photoStamp(p, i), onClick: () => photoMenu(i), label: 'Photo ' + (i + 1) + ', ' + p.label })}
        <span class="row center" style="position:absolute;top:8px;right:8px;width:28px;height:28px;border-radius:999px;background:#fff;color:#1E7F4F;box-shadow:var(--sh-marker);pointer-events:none">${EM.icon('check', 16, { stroke: 2.8 })}</span>
      </div>`;
      return html`<button key=${i} type="button" class="photo-add" style="flex:1;min-width:0;height:176px;gap:8px" onClick=${() => shoot(i)}>${EM.icon('camera', 26)}<span>Photo ${i + 1}</span><span class="tiny muted" style="font-weight:500">${SLOTS[i]}</span></button>`;
    };

    const footer = html`<button type="button" class="btn btn-primary btn-block" disabled=${!ok} onClick=${() => EM.go(RJ.pickup({ count, damage: dmg && dmg.on ? dmg : null }))}>${EM.icon('check', 20)}Confirm pickup</button>
      ${!ok && html`<span class="tiny muted center-t">Still needed: ${needs.join(', ')}</span>`}`;

    return html`<${EM.Screen} title="Proof of pickup" back=${'/trip/' + id + '/arrived'} right=${html`<${RJ.Sos} />`} footer=${footer}>
      <div class="col gap-12">
        <div class="row between"><span class="pill info">Loading</span><span class="ref small muted">${id}</span></div>
        <div class="col gap-2"><b class="sora" style="font-size:18px;line-height:24px">Take 2 photos of the goods</b><span class="small muted">Show the cartons and how they sit in the truck.</span></div>
        <div class="row gap-10">${tile(0)}${tile(1)}</div>
        ${photos.length >= 2 && html`<div class="row gap-8 wrap">
          ${photos.slice(2).map((p, k) => html`<div key=${'x' + k}>${h(EM.Photo, { seed: p.seed, w: 64, h: 64, onClick: () => photoMenu(k + 2), label: 'Extra photo ' + (k + 1) })}</div>`)}
          ${photos.length < 5 && html`<button type="button" class="photo-add" style="width:64px;height:64px" onClick=${() => shoot(photos.length)}>${EM.icon('image-plus', 18)}<span class="micro">Add</span></button>`}
        </div>`}
        <div class="row between">
          <span class=${'row gap-6 small strong ' + (photos.length >= 2 ? 't-ok' : 'muted')}>${EM.icon(photos.length >= 2 ? 'circle-check' : 'circle-dashed', 16)}${Math.min(photos.length, 2)} of 2 photos taken${photos.length > 2 ? ' · +' + (photos.length - 2) + ' extra' : ''}</span>
          ${photos.length > 0 && html`<button type="button" class="btn btn-link btn-sm row gap-4" onClick=${() => photoMenu(photos.length - 1)}>${EM.icon('rotate-ccw', 15)}Retake</button>`}
        </div>

        <div class="m-card col gap-12">
          <div class="row-t between gap-8">
            <div class="col gap-2"><b class="h3" style="font-size:16px">Pastry cartons</b><span class="tiny muted">Count what you loaded · ${job.weight}</span></div>
            <b class="sora tnum" style="font-size:22px">${count} / ${expected}</b>
          </div>
          <div class="row gap-10">
            <button type="button" class="btn btn-secondary btn-icon" aria-label="One carton fewer" disabled=${count <= 0} onClick=${() => upd((tr) => { tr.count = Math.max(0, count - 1); })}>${EM.icon('minus', 18)}</button>
            <input class="input sora" aria-label="Cartons loaded" inputmode="numeric" value=${count} style="width:64px;height:44px;text-align:center;font-size:18px;font-weight:700" onInput=${(e) => { const v = parseInt(e.target.value.replace(/\D/g, ''), 10); upd((tr) => { tr.count = isNaN(v) ? 0 : Math.min(99, v); }); }} />
            <button type="button" class="btn btn-secondary btn-icon" aria-label="One carton more" onClick=${() => upd((tr) => { tr.count = Math.min(99, count + 1); })}>${EM.icon('plus', 18)}</button>
            ${count === expected ? html`<span class="row gap-6 small strong t-ok">${EM.icon('circle-check', 16)}Matches the order</span>`
            : html`<span class="row gap-6 small strong t-warn">${EM.icon('triangle-alert', 16)}${Math.abs(expected - count)} ${count < expected ? 'fewer' : 'more'} than the order</span>`}
          </div>
          ${count !== expected && html`<span class="tiny muted">Add a note below so Kopi Lane can check before you leave.</span>`}
        </div>

        <label class="m-card row gap-12" style="cursor:pointer;padding:14px 16px">
          <input type="checkbox" checked=${!!t.secured} onChange=${(e) => upd((tr) => { tr.secured = e.target.checked; })} style="width:22px;height:22px" />
          <span class="h3">Goods are loaded and secured.</span>
        </label>

        <div class="m-card col gap-10">
          ${h(EM.Switch, { on: !!(dmg && dmg.on) || count !== expected, onChange: (v) => upd((tr) => { tr.damage = Object.assign({ text: '', tags: [] }, tr.damage || {}, { on: v }); }), label: count !== expected ? 'Note on the count or damage' : 'Report damage or a problem', sub: 'Kopi Lane sees this before you leave' })}
          ${((dmg && dmg.on) || count !== expected) && html`
            <div class="chips">${DAMAGE.map((d) => h(EM.Chip, { key: d, sm: true, on: !!(dmg && dmg.tags && dmg.tags.includes(d)), onClick: () => upd((tr) => { tr.damage = Object.assign({ on: true, text: '', tags: [] }, tr.damage || {}); const tg = tr.damage.tags; const k = tg.indexOf(d); if (k >= 0) tg.splice(k, 1); else tg.push(d); if (!tr.damage.text) tr.damage.text = d + '. '; }) }, d))}</div>
            <textarea class="textarea" style="min-height:70px" placeholder="What did you see? e.g. 1 carton crushed on one corner" value=${(dmg && dmg.text) || ''} onInput=${(e) => upd((tr) => { tr.damage = Object.assign({ on: true, tags: [] }, tr.damage || {}, { text: e.target.value }); })}></textarea>`}
        </div>

        <div class="row-t gap-8 small" style="padding:0 2px">
          ${EM.icon('triangle-alert', 18, { color: '#616161' })}<span>Load unsafe or oversized? <button type="button" class="link-btn" style="text-decoration:underline;color:var(--red-deep)" onClick=${refuse}>Refuse it without penalty.</button></span>
        </div>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/trip/:id/pickup-proof', PickupProof, { code: 'T03', title: 'Proof of pickup', flow: 'trip', demo: '/trip/EM-482913/pickup-proof' });
})();
