/* O05 · Vehicle and documents — plate validation, unladen / max laden weight with the Class 3 (2,500 kg) check,
   log card / insurance / road tax photos (EM.camera 'paper') with expiry dates, rented-vehicle extras. Step 4 of 7. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const RO = window.RO;
  const fmt = EM.fmt;

  function DocCard({ id, doc, onShot, onExpiry, onRemove, touched, fromMyinfo }) {
    const t = RO.DOC_TYPES[id];
    const shoot = () => EM.camera({ title: t.name, hint: 'Fit the whole page inside the frame', kind: 'paper', onCapture: (shot) => onShot(shot) });
    const expErr = doc && t.expiry ? RO.expiryErr(doc.expiry, true) : null;
    const days = doc && doc.expiry ? EM.daysBetween(EM.TODAY, doc.expiry) : null;
    const has = doc && doc.seed != null;
    return html`<div class="m-card col gap-12">
      <div class="row gap-12">
        ${has ? h(EM.Photo, { seed: doc.seed, kind: 'paper', w: 64, h: 48, radius: 8, onClick: () => EM.viewPhoto({ seed: doc.seed, kind: 'paper', title: t.name, stamp: 'Taken ' + doc.ts }), label: 'View ' + t.name })
          : html`<span style="width:64px;height:48px;border-radius:8px;background:var(--paper-alt);display:flex;align-items:center;justify-content:center;color:var(--ink-soft);flex:none">${EM.icon(t.icon, 22)}</span>`}
        <span class="grow col gap-2" style="min-width:0"><b class="small">${t.name}</b><span class="tiny muted">${has ? 'Uploaded ' + doc.ts + (doc.expiry && !expErr ? ' · expires ' + fmt.dateMed(doc.expiry) : '') : t.sub}</span></span>
        ${has ? h(EM.Pill, { tone: expErr ? 'warn' : 'ok' }, expErr ? 'Add expiry' : 'Uploaded') : touched ? h(EM.Pill, { tone: 'danger' }, 'Needed') : h(EM.Pill, { tone: 'neutral' }, 'To upload')}
      </div>
      ${has && t.expiry && html`<${EM.Field} label="Expiry date" required=${true} error=${(touched || doc.expiry) && expErr ? expErr : null} hint=${fromMyinfo && doc.expiry ? 'From Myinfo vehicle records' : days != null && days < 90 && days > 0 ? 'Expires in ' + fmt.plural(days, 'day') + '. Renew soon so jobs do not pause.' : null}>
        <input class="input" type="date" min=${EM.addDays(EM.TODAY, 1)} value=${doc.expiry || ''} onInput=${(e) => onExpiry(e.target.value)} aria-label=${t.name + ' expiry date'} />
      </${EM.Field}>`}
      <div class="row gap-8">
        ${has ? html`<button type="button" class="btn btn-secondary btn-sm" onClick=${shoot}>${EM.icon('rotate-ccw', 16)}Retake</button>
          <button type="button" class="btn btn-ghost btn-sm" onClick=${() => EM.viewPhoto({ seed: doc.seed, kind: 'paper', title: t.name, stamp: 'Taken ' + doc.ts })}>${EM.icon('eye', 16)}View</button>
          <span class="grow"></span><button type="button" class="btn btn-ghost btn-sm btn-icon" aria-label=${'Remove ' + t.name} onClick=${onRemove}>${EM.icon('trash-2', 16)}</button>`
        : html`<button type="button" class="btn btn-dark btn-sm" onClick=${shoot}>${EM.icon('camera', 16)}Take photo</button>`}
      </div>
    </div>`;
  }

  function Documents() {
    const s = EM.useStore();
    const sg = s.signup;
    const vid = sg.vehicleId || 'cov9';
    const v = EM.vehicle(vid);
    const moto = vid === 'moto';
    const veh = sg.vehicle;
    const lic = (sg.myinfo && sg.myinfo.licence) || sg.licence || 'Class 3';
    const [touched, setTouched] = useState(false);
    const [blur, setBlur] = useState({});
    const show = (k) => touched || blur[k];
    const setV = (k, val) => EM.set((st) => { st.signup.vehicle[k] = val; if (k !== 'make') st.signup.vehicle.fromMyinfo = false; });
    const setDoc = (id, patch) => EM.set((st) => { st.signup.docs[id] = Object.assign({}, st.signup.docs[id] || {}, patch); });
    const mi = sg.myinfo;

    const errs = {
      plate: RO.plateErr(veh.plate),
      make: String(veh.make || '').trim() ? null : 'Enter the make and model',
      cc: moto ? (Number(veh.cc) > 0 ? null : 'Enter the engine capacity') : null,
      unladen: !moto ? (!veh.unladen ? 'Enter the unladen weight' : Number(veh.unladen) < 300 || Number(veh.unladen) > 20000 ? 'Check the weight on your log card' : null) : null,
      mlw: !moto ? (!veh.mlw ? 'Enter the maximum laden weight' : Number(veh.mlw) <= Number(veh.unladen) ? 'Must be more than the unladen weight' : null) : null,
    };
    const check = RO.licenceCheck({ vehicleId: vid, licence: lic, unladen: veh.unladen, cc: veh.cc });
    const ids = RO.docIds(sg);
    const docsOk = ids.every((id) => { const d = sg.docs[id]; return d && d.seed != null && !RO.expiryErr(d.expiry, RO.DOC_TYPES[id].expiry); });
    const allOk = !Object.values(errs).some(Boolean) && check.state === 'ok' && docsOk;
    const missing = ids.filter((id) => !(sg.docs[id] && sg.docs[id].seed != null)).map((id) => RO.DOC_TYPES[id].name.toLowerCase());

    const useMyinfo = () => {
      if (!mi) { EM.toast('Retrieve Myinfo first', { tone: 'warn', sub: 'Step 3 fills in your vehicle records' }); return; }
      EM.set((st) => {
        const m = st.signup.myinfo.vehicle;
        Object.assign(st.signup.vehicle, { plate: m.plate, make: m.make, unladen: String(m.unladen), mlw: String(m.mlw), fromMyinfo: true });
        st.signup.docs.roadtax = Object.assign({}, st.signup.docs.roadtax || {}, { expiry: m.roadTaxExpiry });
      });
      EM.toast('Vehicle filled in from Myinfo', { sub: mi.vehicle.plate + ' · ' + mi.vehicle.make });
    };
    const next = () => { setTouched(true); if (!allOk) { EM.toast('A few things are missing', { tone: 'warn', sub: missing.length ? 'Upload your ' + missing.join(', ') : 'Check the highlighted fields' }); return; } EM.set((st) => { st.signup.vehicle.plate = RO.normPlate(st.signup.vehicle.plate); }); EM.go('/signup/selfie'); };

    const num = (k, label, ph, unit) => html`<${EM.Field} label=${label} required=${true} error=${show(k) ? errs[k] : null}>
      <div class="input-wrap"><input class="input" type="text" inputmode="numeric" placeholder=${ph} value=${veh[k] ? fmt.num(veh[k]) : ''} aria-label=${label}
        onInput=${(e) => setV(k, e.target.value.replace(/\D/g, '').slice(0, 5))} onBlur=${() => setBlur(Object.assign({}, blur, { [k]: true }))} style="padding-right:40px" />
        <span class="trail small muted" style="pointer-events:none;padding-right:4px">${unit}</span></div>
    </${EM.Field}>`;

    const footer = html`<button type="button" class="btn btn-primary btn-block" disabled=${touched && !allOk} onClick=${next}>Continue</button>
      ${touched && !allOk && html`<span class="tiny muted center-t">${missing.length ? 'Still needed: ' + missing.join(', ') : check.state !== 'ok' ? 'Your licence must cover this vehicle' : 'Fix the highlighted fields'}</span>`}`;

    return html`<${EM.Screen} header=${h(RO.Head, { title: 'Vehicle and documents', step: 4, back: '/signup/myinfo' })} footer=${footer}>
      <div class="col gap-16">
        <section class="m-card col gap-12" aria-label="Your vehicle">
          <div class="row gap-12">
            <span style="width:80px;height:52px;flex:none;border-radius:10px;background:var(--paper-alt);display:flex;align-items:center;justify-content:center"><img src=${EM.vehicleImg(vid)} alt="" style="width:76px;height:48px;object-fit:contain" /></span>
            <span class="grow col gap-2"><b class="h3">${v.group === 'light' ? v.name : v.groupName}</b><span class="tiny muted">${v.group === 'light' ? v.cap.split(' · ')[0] : v.name} · needs ${RO.needFor(vid, veh.unladen)}</span></span>
            <a class="btn btn-link btn-sm" href="#/signup/vehicle">Change</a>
          </div>
          ${!veh.fromMyinfo && mi && html`<button type="button" class="btn btn-tint btn-sm" style="align-self:flex-start" onClick=${useMyinfo}>${EM.icon('download', 16)}Use Myinfo record · ${mi.vehicle.plate}</button>`}
          ${veh.fromMyinfo && html`<span class="row gap-6 tiny muted">${EM.icon('shield-check', 14, { color: '#1E7F4F' })}From Myinfo vehicle records · check and edit if needed</span>`}
          <${EM.Field} label="Vehicle number" required=${true} error=${show('plate') ? errs.plate : null} hint="As shown on your log card">
            <input class="input lg" type="text" placeholder="GBK 4821M" autocapitalize="characters" value=${veh.plate} aria-label="Vehicle number" style="font-family:var(--sora);font-weight:600;letter-spacing:.04em;text-transform:uppercase"
              onInput=${(e) => setV('plate', e.target.value.toUpperCase().slice(0, 10))} onBlur=${() => { setBlur(Object.assign({}, blur, { plate: true })); const n = RO.normPlate(veh.plate); if (n && n !== veh.plate) setV('plate', n); }} />
          </${EM.Field}>
          <${EM.Field} label="Make and model" required=${true} error=${show('make') ? errs.make : null}>
            <input class="input" type="text" placeholder=${moto ? 'Honda Wave 125' : 'Isuzu NLR 85 (box)'} value=${veh.make} aria-label="Make and model" onInput=${(e) => setV('make', e.target.value)} onBlur=${() => setBlur(Object.assign({}, blur, { make: true }))} />
          </${EM.Field}>
          ${moto ? num('cc', 'Engine capacity', '125', 'cc') : html`<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">${num('unladen', 'Unladen weight', '2,180', 'kg')}${num('mlw', 'Max laden weight', '4,500', 'kg')}</div>`}
        </section>

        ${h(RO.CheckNote, { check: (moto ? Number(veh.cc) > 0 : Number(veh.unladen) > 0) ? check : Object.assign({}, check, check.state === 'fail' ? {} : { state: 'unknown', title: 'Licence check', text: moto ? 'Enter the engine capacity. Class 2B covers motorcycles up to 200 cc.' : 'Enter the unladen weight from your log card. Class 3 covers goods vehicles up to 2,500 kg unladen.' }) })}
        ${!moto && Number(veh.mlw) > 0 && Number(veh.mlw) > Number(veh.unladen) && html`<span class="tiny muted" style="margin-top:-8px">You can carry up to ${fmt.kg(Number(veh.mlw) - Number(veh.unladen))} of goods. Jobs heavier than this are never offered to you.</span>`}

        <section class="col gap-10" aria-label="Documents">
          <div class="row between"><h2 class="section-t">Documents</h2><span class="tiny muted">${ids.filter((id) => sg.docs[id] && sg.docs[id].seed != null).length} of ${ids.length} uploaded</span></div>
          ${ids.map((id) => h(DocCard, {
            key: id, id, doc: sg.docs[id], touched, fromMyinfo: id === 'roadtax' && veh.fromMyinfo,
            onShot: (shot) => { setDoc(id, { seed: shot.seed, ts: shot.ts }); EM.toast(RO.DOC_TYPES[id].name + ' added'); },
            onExpiry: (val) => setDoc(id, { expiry: val }),
            onRemove: () => EM.set((st) => { delete st.signup.docs[id]; }),
          }))}
        </section>

        <div class="m-card">
          <${EM.Switch} on=${sg.rented} onChange=${(on) => EM.set((st) => { st.signup.rented = on; })} label="Using a rented vehicle?" sub="You'll upload the rental agreement and the owner's authorisation too." />
        </div>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/signup/documents', Documents, { code: 'O05', title: 'Vehicle and documents', flow: 'join' });
})();
