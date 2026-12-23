/* O03 · Vehicle type — every group and size from EM.VEHICLES, licence class needed per vehicle and a
   licence-to-vehicle check (Class 2B motorcycles, Class 3 up to 2,500 kg unladen, Class 4 heavier, Class 5 trailers). Step 2 of 7. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h } = EM;
  const RO = window.RO;
  const fmt = EM.fmt;

  const tonnes = (kg) => String(Math.round(kg / 100) / 10).replace(/\.0$/, '');
  const OPTS = [
    { key: 'moto', label: 'Motorcycle', ids: ['moto'] },
    { key: 'car', label: 'Car', ids: ['car'] },
    { key: 'open', label: 'Open truck', ids: EM.VEHICLES.filter((v) => v.group === 'open').map((v) => v.id) },
    { key: 'covered', label: 'Covered truck', ids: EM.VEHICLES.filter((v) => v.group === 'covered').map((v) => v.id) },
    { key: 'trailer', label: 'Trailer', ids: EM.VEHICLES.filter((v) => v.group === 'trailer').map((v) => v.id) },
  ].map((o) => {
    const vs = o.ids.map(EM.vehicle);
    const sub = vs.length === 1 ? vs[0].cap.split(' · ')[0] : tonnes(vs[0].kg) + ' to ' + tonnes(vs[vs.length - 1].kg) + ' Tonne';
    return Object.assign(o, { sub, img: vs[0].id });
  });

  function classesSheet() {
    RO.info('Licence classes', [
      html`<div class="list">${[
        ['Class 2B', 'Motorcycle', 'Motorcycles up to 200 cc.'],
        ['Class 3', 'Car, 7ft and 9ft trucks', 'Cars and goods vehicles up to 2,500 kg unladen weight. Most 7ft and 9ft trucks.'],
        ['Class 4', '12ft to 23ft trucks', 'Heavy goods vehicles over 2,500 kg unladen. Most 12ft trucks and everything larger.'],
        ['Class 5', 'Trailers', 'Heavy vehicles with trailers, such as prime movers with 20ft or 40ft trailers.'],
      ].map(([c, v, t]) => html`<div class="list-row" key=${c} style="align-items:flex-start"><span class="tag ink" style="min-width:72px;justify-content:center">${c}</span><span class="col gap-2"><b class="small">${v}</b><span class="tiny muted">${t}</span></span></div>`)}</div>`,
      'Unladen weight is printed on your vehicle log card. We check the exact weight in the next steps.',
    ], { sub: 'Which licence covers which vehicle' });
  }

  function VehicleType() {
    const s = EM.useStore();
    const sg = s.signup;
    const opt = OPTS.find((o) => o.key === sg.group);
    const vid = sg.vehicleId;
    const v = vid ? EM.vehicle(vid) : null;
    const check = RO.licenceCheck({ vehicleId: vid, licence: sg.licence });
    const pickGroup = (o) => EM.set((st) => {
      st.signup.group = o.key;
      const keep = o.ids.includes(st.signup.vehicleId);
      if (!keep) st.signup.vehicleId = o.ids.length === 1 ? o.ids[0] : o.key === 'covered' ? 'cov9' : o.key === 'open' ? 'open9' : o.ids[0];
    });
    const pickSize = (id) => EM.set((st) => { st.signup.vehicleId = id; });
    const pickLicence = (c) => EM.set((st) => { st.signup.licence = c; if (st.signup.myinfo) st.signup.myinfo.licence = c; });
    const ok = v && sg.licence && check.state === 'ok';

    const footer = html`<button type="button" class="btn btn-primary btn-block" disabled=${!ok} onClick=${() => { EM.toast(v.full + ' selected', { sub: check.need + ' licence' }); EM.go('/signup/myinfo'); }}>Continue</button>
      ${!ok && html`<span class="tiny muted center-t">${!v ? 'Choose your vehicle to continue' : !sg.licence ? 'Choose your licence class to continue' : 'Your licence must cover this vehicle'}</span>`}`;

    return html`<${EM.Screen} header=${h(RO.Head, { title: 'Your vehicle', step: 2, back: '/signup/phone' })} footer=${footer}>
      <div class="col gap-12">
        <h2 class="title">What will you drive?</h2>
        <div role="radiogroup" aria-label="Vehicle type" class="col gap-8">
          ${OPTS.map((o) => {
            const on = sg.group === o.key;
            return html`<${RO.Option} key=${o.key} on=${on} onClick=${() => pickGroup(o)} title=${o.label} sub=${o.sub} style="height:64px;padding:0 14px 0 6px"
              lead=${html`<span style=${'width:72px;height:48px;flex:none;border-radius:10px;display:flex;align-items:center;justify-content:center;background:' + (on ? '#fff' : 'var(--paper-alt)')}><img src=${EM.vehicleImg(o.img)} alt="" style="width:64px;height:42px;object-fit:contain" /></span>`} />`;
          })}
        </div>

        ${opt && opt.ids.length > 1 && html`<div role="radiogroup" aria-label=${opt.label + ' size'} class="col gap-8 anim-in">
          <span class="label">${opt.label} size</span>
          <div class="chips">${opt.ids.map((id) => h(EM.Chip, { key: id, on: vid === id, onClick: () => pickSize(id) }, EM.vehicle(id).name))}</div>
        </div>`}

        ${v && html`<div class="m-card col gap-12 anim-in">
          <div class="row gap-12">
            <span style="width:96px;height:64px;flex:none;border-radius:10px;background:var(--paper-alt);display:flex;align-items:center;justify-content:center"><img src=${EM.vehicleImg(v.id)} alt="" style="width:88px;height:56px;object-fit:contain" /></span>
            <span class="grow col gap-2"><b class="h3">${v.full}</b><span class="tiny muted">${v.cap}</span>
              ${v.group !== 'light' && html`<span class="tiny muted">Typical unladen weight about ${fmt.kg(RO.TYPICAL_UNLADEN[v.id])}</span>`}</span>
          </div>
          <div class="row between gap-8" style="padding-top:10px;border-top:1px solid var(--line-soft)">
            <span class="small muted">Licence needed</span><span class="tag ink">${RO.needFor(v.id)}${v.id === 'open12' || v.id === 'cov12' ? ' (or 3 if under 2,500 kg)' : ''}</span>
          </div>
        </div>`}

        <div class="col gap-8">
          <div class="row between"><span class="label">Your driving licence</span><button type="button" class="btn btn-link btn-sm" onClick=${classesSheet}>${EM.icon('info', 15)}Licence classes</button></div>
          ${h(EM.Tabs, { kind: 'seg', block: true, value: sg.licence, onChange: pickLicence, tabs: RO.CLASSES.map((c) => ({ id: c.id, label: c.id })) })}
          ${sg.licence && html`<span class="tiny muted">${RO.CLASSES.find((c) => c.id === sg.licence).sub}. We confirm it with Myinfo next.</span>`}
        </div>

        ${h(RO.CheckNote, { check })}
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/signup/vehicle', VehicleType, { code: 'O03', title: 'Vehicle type', flow: 'join' });
})();
