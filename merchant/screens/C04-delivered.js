/* C04 · Delivered and proof — per-stop proof (photos, signature, OTP), enlarge photos,
   rate the rider with compliments and an optional tip, report an issue, receipt. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const MX = window.MX;
  const fmt = EM.fmt;
  const GOOD = ['Careful with goods', 'On time', 'Good communication', 'Friendly', 'Helpful'];
  const BAD = ['Late', 'Rough handling', 'Hard to reach', 'Unprofessional', 'Wrong stop order'];

  const PhotoTile = ({ seed, kind, cap, title, stamp }) => html`<div class="rel" style="height:80px">
    ${h(EM.Photo, { seed, kind: kind || 'load', w: '100%', h: 80, radius: 10, label: title + ', ' + stamp, onClick: () => EM.viewPhoto({ seed, kind: kind || 'load', title, stamp }) })}
    <span class="mb-cap" aria-hidden="true">${cap}</span></div>`;

  function ProofCard({ n, title, time, sub, children, pickup, last }) {
    return html`<li class="row-t gap-10">
      <div aria-hidden="true" class="col" style="width:18px;flex:none;align-items:center;align-self:stretch">
        ${pickup ? html`<span style="height:20px;flex:none"></span><span style="width:10px;height:10px;border-radius:999px;border:2.5px solid #EB2127;background:#fff;flex:none"></span>`
          : html`<span style="height:12px;flex:none;border-left:2px dashed var(--line);margin-bottom:4px"></span><span style="width:18px;height:18px;border-radius:999px;background:#EB2127;color:#fff;font-size:11px;line-height:18px;font-weight:700;text-align:center;flex:none">${n}</span>`}
        ${!last && html`<span style="flex:1;border-left:2px dashed var(--line);margin-top:4px"></span>`}
      </div>
      <article class="grow m-card col" style=${'min-width:0;padding:14px;' + (last ? '' : 'margin-bottom:12px')}>
        <div class="row-b between gap-8"><h3 class="h3" style="font-size:14px;line-height:20px">${title}</h3><span class="tiny muted nowrap" style="font-weight:500">${time}</span></div>
        <p class="tiny muted" style="margin-top:2px;font-weight:500">${sub}</p>
        <div class="g-2" style="gap:8px;margin-top:12px">${children}</div>
      </article>
    </li>`;
  }

  function Delivered({ params }) {
    const MB = window.MB;
    const s = EM.useStore();
    const o = s.orders.find((x) => x.id === params.id);
    const rated = o && o.rating;
    const [edit, setEdit] = useState(!rated);
    const [stars, setStars] = useState(rated || 5);
    const [tags, setTags] = useState(o && o.ratingTags ? o.ratingTags : ['Careful with goods', 'Good communication']);
    const [tip, setTip] = useState(o && o.tip ? o.tip : 0);
    if (!o) return html`<${EM.Screen} title="Delivered" back="/app/orders">${h(EM.Empty, { icon: 'search-x', title: 'Order not found' })}</${EM.Screen}>`;
    MB.lastId = o.id;
    const r = o.rider;
    const rf = r ? MB.first(r.name) : 'the rider';
    const done = o.stage === 'completed';
    const picked = o.pickedAt || (done ? fmt.hm(fmt.toMins(o.time) + 20) : null);
    const qty = o.items ? o.items.qty : 0;
    const unit = MB.unitOf(o.items && o.items.desc, qty);
    const chips = stars <= 3 ? BAD : GOOD;
    const fav = ((s.mb && s.mb.favs) || []).includes(r && r.id);
    const setStarsAnd = (n) => { if ((n <= 3) !== (stars <= 3)) setTags([]); setStars(n); };
    const toggle = (t) => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : tags.concat([t]));
    const other = async () => {
      const v = await EM.confirm({ title: 'Tip amount', message: '100% goes to ' + rf + '. Charged to ' + o.payment + '.', confirmLabel: 'Set tip', input: { label: 'Amount in S$ (1 to 50)', placeholder: 'e.g. 8' } });
      if (v === false) return;
      const n = Math.round(Number(String(v).replace(/[^\d.]/g, '')) * 100) / 100;
      if (!(n >= 1 && n <= 50)) { EM.toast('Enter an amount from S$1 to S$50', { tone: 'warn' }); return; }
      setTip(n);
    };
    const submit = () => {
      MX.rate(o.id, stars, tags, tip || 0);
      setEdit(false);
      EM.toast('Thanks for rating ' + rf, { sub: tip ? fmt.money(tip) + ' tip sent to ' + rf : stars >= 4 ? 'We pass compliments on to the rider.' : 'Our quality team will look into it.' });
      EM.go('/app/orders/' + o.id + '/receipt');
    };
    const toggleFav = () => { EM.set((st) => { st.mb.favs = st.mb.favs || []; if (fav) st.mb.favs = st.mb.favs.filter((x) => x !== r.id); else st.mb.favs.push(r.id); }); EM.toast(fav ? 'Removed from favourite riders' : rf + ' added to favourite riders', { tone: 'info', sub: fav ? '' : 'Favourites see your jobs first' }); };

    const stopsDone = o.stops.filter((x) => x.status === 'delivered').length;
    const footer = !done
      ? html`<a class="btn btn-primary btn-block" href=${'#/app/orders/' + o.id + '/track'}>Back to tracking</a>`
      : edit ? html`<button type="button" class="btn btn-primary btn-block" disabled=${!stars} onClick=${submit}>Submit rating${tip ? ' and ' + fmt.money(tip) + ' tip' : ''}</button>`
        : html`<a class="btn btn-primary btn-block" href=${'#/app/orders/' + o.id + '/receipt'}>View receipt</a>`;

    return html`<${EM.Screen} title=${done ? 'Delivered' : 'Proof of delivery'} sub=${o.id} back=${'/app/orders/' + o.id + '/track'} footer=${footer}
      right=${html`<button type="button" class="icon-btn round" aria-label="Share proof of delivery" onClick=${() => MB.copy('https://' + MB.trackLink(o.id) + '/delivered', 'Proof of delivery link copied')}>${EM.icon('share-2', 20)}</button>`}>
      <div class="col gap-16">
        ${done ? html`<div class="row gap-12" style="padding:14px 16px;background:var(--ok-bg);border-radius:14px">
            <div class="grow col gap-6" style="align-items:flex-start"><span class="pill ok" style="background:#fff">Completed</span><p class="section-t">All stops delivered · <span class="tnum">${o.deliveredAt}</span></p></div>
            <${MB.Ico} name="circle-check" tone="white" size=${44} r=${999} /></div>`
          : html`<div class="note info">${EM.icon('truck', 18)}<span>${o.stage === 'cancelled' ? 'This order was cancelled, so there is no proof of delivery.' : stopsDone + ' of ' + o.stops.length + ' stops delivered. Proof appears here as each stop is completed.'}</span></div>`}

        ${o.stage !== 'cancelled' && html`<section class="col" aria-labelledby="pod">
          <h2 id="pod" class="section-t" style="margin-bottom:12px">Proof of delivery</h2>
          <ol class="col" style="list-style:none;margin:0;padding:0">
            <${ProofCard} pickup=${true} title=${o.pickup.name} time=${picked ? 'Picked up ' + picked : 'Not picked up yet'} sub=${'Pickup · ' + (qty ? qty + ' ' + unit + ' · ' : '') + (picked ? '2 photos' : 'photos after loading')}>
              ${picked ? html`<${PhotoTile} seed=${1} cap=${'Photo 1 · ' + picked} title="Pickup photo 1" stamp=${EM.TODAY_LABEL + ' · ' + picked + ' · ' + o.pickup.name} />
                <${PhotoTile} seed=${6} cap=${'Photo 2 · ' + unit + ' loaded'} title="Pickup photo 2" stamp=${EM.TODAY_LABEL + ' · ' + picked + ' · ' + o.pickup.name} />`
              : html`<span class="mb-tile">${EM.icon('camera', 20)}<span class="tiny">Waiting</span></span><span class="mb-tile">${EM.icon('camera', 20)}<span class="tiny">Waiting</span></span>`}
            </${ProofCard}>
            ${o.stops.map((sp, i) => {
              const ok = sp.status === 'delivered';
              const t = sp.deliveredAt;
              const stamp = EM.TODAY_LABEL + ' · ' + t + ' · ' + sp.name;
              const sub = 'Stop ' + (i + 1) + ' · ' + (!ok ? 'Not delivered yet' : sp.pod === 'otp' ? 'Received by ' + sp.recipient : sp.pod === 'photo' ? 'Left with ' + sp.recipient + ', photo taken' : 'Signed by ' + (sp.signedBy || sp.recipient));
              let tiles;
              if (!ok) tiles = html`<span class="mb-tile">${EM.icon(sp.pod === 'otp' ? 'key-round' : sp.pod === 'photo' ? 'camera' : 'signature', 20)}<span class="tiny">${sp.pod === 'otp' ? 'OTP at handover' : sp.pod === 'photo' ? 'Photo at the door' : 'Signature at handover'}</span></span><span class="mb-tile">${EM.icon('camera', 20)}<span class="tiny">Drop-off photo</span></span>`;
              else if (sp.pod === 'otp') tiles = html`<div class="mb-tile line" style="gap:6px"><span class="tag ok" style="height:24px">${EM.icon('shield-check', 14)}OTP verified</span><span class="tiny muted" style="font-weight:500">Code ${sp.otp || '••••'} · <span class="tnum">${t}</span></span></div>
                <${PhotoTile} seed=${7 + i} cap=${'Drop-off photo · ' + t} title=${'Drop-off photo, stop ' + (i + 1)} stamp=${stamp} />`;
              else if (sp.pod === 'photo') tiles = html`<${PhotoTile} seed=${3 + i} cap=${'Photo 1 · ' + t} title=${'Drop-off photo 1, stop ' + (i + 1)} stamp=${stamp} /><${PhotoTile} seed=${8 + i} cap=${'Photo 2 · ' + t} title=${'Drop-off photo 2, stop ' + (i + 1)} stamp=${stamp} />`;
              else tiles = html`<button type="button" class="mb-tile line" style="gap:2px" aria-label=${'Signature by ' + (sp.signedBy || sp.recipient) + ', open'} onClick=${() => EM.viewPhoto({ seed: i, kind: 'signature', title: 'Signature · ' + (sp.signedBy || sp.recipient), stamp })}>
                  ${h(EM.Photo, { seed: i, kind: 'signature', w: '100%', h: 46, radius: 0, style: 'background:none' })}<span class="tiny muted" style="font-weight:500">Signed by ${sp.signedBy || sp.recipient}</span></button>
                <${PhotoTile} seed=${5 + i} cap=${'Drop-off photo · ' + t} title=${'Drop-off photo, stop ' + (i + 1)} stamp=${stamp} />`;
              return html`<${ProofCard} key=${i} n=${i + 1} last=${i === o.stops.length - 1} title=${sp.name} time=${ok ? 'Delivered ' + t : 'ETA ' + MB.stopEta(o, i)} sub=${sub}>${tiles}</${ProofCard}>`;
            })}
          </ol>
          <p class="row gap-6 tiny muted" style="margin-top:10px;font-weight:500">${EM.icon('map-pin', 14)}Every photo is geotagged and timestamped. Tap a photo to enlarge it.</p>
        </section>`}

        ${done && r && html`<section class="m-card col gap-14" aria-labelledby="rate">
          <div class="row gap-12">
            ${h(EM.Avatar, { name: r.name, size: 40 })}
            <div class="grow col" style="min-width:0"><h2 id="rate" class="section-t">${edit ? 'Rate ' + rf : 'You rated ' + rf}</h2><span class="tiny muted" style="font-weight:500">${MB.vehShort(o.vehicle)} · ${r.plate}</span></div>
            <button type="button" class="icon-btn round" aria-pressed=${fav} aria-label=${fav ? 'Remove from favourite riders' : 'Add to favourite riders'} onClick=${toggleFav} style=${fav ? 'color:var(--red)' : 'color:var(--ink-soft)'}>${EM.icon('heart', 22, { fill: fav ? 'currentColor' : 'none' })}</button>
          </div>
          ${edit ? html`
            <div class="row gap-8"><${EM.Stars} value=${stars} onChange=${setStarsAnd} size=${32} /><span class="small muted">${['', 'Poor', 'Not great', 'Okay', 'Good', 'Excellent'][stars]}</span></div>
            <div class="col gap-8"><h3 class="label">${stars <= 3 ? 'What went wrong?' : 'What went well?'}</h3>
              <div class="chips" role="group" aria-label="Compliments">${chips.map((c) => html`<${EM.Chip} key=${c} on=${tags.includes(c)} onClick=${() => toggle(c)}>${c}</${EM.Chip}>`)}</div></div>
            <div class="col gap-8">
              <div class="row-b between gap-8"><h3 class="label">Add a tip</h3><span class="tiny muted" style="font-weight:500">Optional. Tips go to ${rf}.</span></div>
              <div class="g-4" style="gap:8px" role="group" aria-label="Tip amount">
                ${[2, 5, 10].map((n) => html`<button type="button" key=${n} class=${EM.cx('chip', tip === n && 'on')} style="justify-content:center;padding:0 8px" aria-pressed=${tip === n} onClick=${() => setTip(tip === n ? 0 : n)}>S$${n}</button>`)}
                <button type="button" class=${EM.cx('chip', tip && ![2, 5, 10].includes(tip) && 'on')} style="justify-content:center;padding:0 8px" onClick=${other}>${tip && ![2, 5, 10].includes(tip) ? fmt.money(tip) : 'Other'}</button>
              </div>
            </div>`
          : html`<div class="row gap-8"><${EM.Stars} value=${o.rating} size=${24} /><span class="small strong">${o.rating}.0</span></div>
            ${(o.ratingTags || []).length > 0 && html`<div class="chips">${o.ratingTags.map((t) => html`<span key=${t} class="tag outline" style="height:28px;font-size:12.5px">${t}</span>`)}</div>`}
            ${o.tip ? html`<span class="small muted">${fmt.money(o.tip)} tip sent to ${rf}.</span>` : null}
            <button type="button" class="btn btn-secondary btn-sm" style="align-self:flex-start" onClick=${() => { setStars(o.rating); setTags(o.ratingTags || []); setTip(o.tip || 0); setEdit(true); }}>${EM.icon('pencil', 16)}Change rating</button>`}
        </section>`}

        ${o.stage !== 'cancelled' && html`<div class="m-card flush col">
          <a class="list-row" href=${'#/app/orders/' + o.id + '/receipt'} style="padding:12px 16px"><span class="ico">${EM.icon('receipt', 20)}</span><span class="grow col gap-2"><span class="small strong">Receipt</span><span class="tiny muted">${fmt.money(o.total)} · ${o.payment}</span></span>${EM.icon('chevron-right', 18, { color: '#9E9E9E' })}</a>
          <a class="list-row" href=${'#/app/orders/' + o.id + '/report'} style="padding:12px 16px"><span class="ico">${EM.icon('flag', 20)}</span><span class="grow col gap-2"><span class="small strong">Report an issue</span><span class="tiny muted">Damaged, missing or late items</span></span>${EM.icon('chevron-right', 18, { color: '#9E9E9E' })}</a>
        </div>`}
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/orders/:id/delivered', Delivered, { code: 'C04', title: 'Delivered and proof', flow: 'track', surface: 'app', demo: '/app/orders/EM-482913/delivered' });
})();
