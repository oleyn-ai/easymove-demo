/* J06 · Job filters — zones, vehicle classes, time window, minimum fare, pickup distance, job types, payment; saves to s.rider.filters. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const RJ = window.RJ;
  const fmt = EM.fmt;

  const MapBg = () => html`<div class="scr">${h(EM.Map, { height: '100%', fit: { center: [1.3285, 103.8885], km: 3.2 }, labels: false,
    zones: [{ center: 'Tai Seng', km: 0.62, level: 'high' }, { center: 'Paya Lebar', km: 0.5, level: 'busy' }, { center: 'Ubi', km: 0.48, level: 'busy' }],
    pins: [{ at: RJ.START, type: 'rider', pulse: false }] })}</div>`;

  const TIMES = Array.from({ length: 37 }, (_, i) => EM.fmt.hm(5 * 60 + i * 30)); // 05:00 to 23:00
  const Sec = ({ title, sub, right, children }) => html`<div class="col gap-10" style="padding:14px 0;border-bottom:1px solid var(--line-soft)">
    <div class="row between gap-8"><span class="label">${title}${sub && html`<span class="muted" style="font-weight:500"> · ${sub}</span>`}</span>${right}</div>${children}</div>`;

  function Filters() {
    const s = EM.useStore();
    const [f, setF] = useState(() => EM.clone(RJ.filters(s)));
    const set = (k, v) => setF(Object.assign({}, f, { [k]: v }));
    const tog = (k, v) => set(k, f[k].includes(v) ? f[k].filter((x) => x !== v) : f[k].concat([v]));
    const errs = {};
    if (!f.zones.length) errs.zones = 'Pick at least one zone';
    if (!f.payment.length) errs.payment = 'Pick at least one payment type';
    if (!(f.from < f.to)) errs.time = 'Start time must be before end time';
    const valid = !Object.keys(errs).length;
    const preview = Object.assign({}, s, { rider: Object.assign({}, s.rider, { filters: f }) });
    const today = RJ.board(preview, 'Today').shown.length, tomorrow = RJ.board(preview, 'Tomorrow').shown.length;
    const close = () => EM.back('/online');
    const apply = () => {
      EM.set((st) => { st.rider.filters = EM.clone(f); });
      EM.back('/online');
      EM.toast('Filters saved', { sub: fmt.plural(today, 'scheduled job') + ' today and ' + tomorrow + ' tomorrow match' });
    };
    const reset = () => { setF(EM.clone(RJ.DEFAULT_FILTERS)); EM.toast('Filters reset to your defaults', { tone: 'info', sub: 'Tap Apply filters to save' }); };
    const smallerNames = RJ.SMALLER.map((id) => EM.vehicle(id).short).join(', ');

    const footer = html`<div class="row gap-12">
      <button type="button" class="btn btn-secondary" style="flex:1" onClick=${reset}>Reset</button>
      <button type="button" class="btn btn-primary" style="flex:1.7" disabled=${!valid} onClick=${apply}>Apply filters</button>
    </div>`;

    return h(RJ.SheetScreen, { bg: h(MapBg), title: 'Job filters', onClose: close, footer, maxH: '92%' }, html`<div class="col">
      <${Sec} title="Zones" sub="where the pickup is">
        <div class="chips">${RJ.ZONES.map((z) => h(EM.Chip, { key: z, on: f.zones.includes(z), onClick: () => tog('zones', z) }, z))}</div>
        ${errs.zones && html`<span class="err">${EM.icon('circle-alert', 14)}${errs.zones}</span>`}
      </${Sec}>
      <${Sec} title="Vehicle class">
        <div class="row gap-10 wrap">${h(EM.Chip, { on: true, disabled: false, onClick: () => EM.toast('Covered 9ft is your active vehicle', { tone: 'info', sub: 'Change vehicles in Me, Vehicle and documents' }) }, 'Covered 9ft · 2 Tonne')}<span class="small muted">Your vehicle</span></div>
        ${h(EM.Switch, { on: f.smaller, onChange: (v) => set('smaller', v), label: 'Also show smaller jobs', sub: smallerNames + ' jobs that fit your truck' })}
      </${Sec}>
      <${Sec} title="Time window" sub="pickup times">
        <div class="row gap-10">
          ${[['from', 'From'], ['to', 'To']].map(([k, l]) => html`<label key=${k} class="row between gap-8" style="flex:1;height:52px;border:1.5px solid var(--line);border-radius:12px;padding:0 12px;background:#fff">
            <span class="small muted strong">${l}</span><select aria-label=${l + ' time'} value=${f[k]} onChange=${(e) => set(k, e.target.value)} style="border:0;outline:0;font:600 17px/1 var(--sora);background:transparent;cursor:pointer;text-align:right;appearance:none;-webkit-appearance:none;padding:0 2px">${TIMES.map((tm) => html`<option key=${tm} value=${tm}>${tm}</option>`)}</select></label>`)}
        </div>
        ${errs.time && html`<span class="err">${EM.icon('circle-alert', 14)}${errs.time}</span>`}
      </${Sec}>
      <${Sec} title="Minimum fare" right=${html`<b class="sora" style="font-size:17px">${fmt.money(f.minFare, { dp: 0 })}</b>`}>
        <input type="range" class="w-full" min="0" max="150" step="5" value=${f.minFare} aria-label="Minimum fare" onInput=${(e) => set('minFare', Number(e.target.value))} />
        <div class="row between micro muted"><span>Any fare</span><span>S$150</span></div>
      </${Sec}>
      <${Sec} title="Maximum distance to pickup" right=${html`<b class="sora" style="font-size:17px">${f.maxPickupKm} km</b>`}>
        <input type="range" class="w-full" min="1" max="15" step="1" value=${f.maxPickupKm} aria-label="Maximum distance to pickup" onInput=${(e) => set('maxPickupKm', Number(e.target.value))} />
        <div class="row between micro muted"><span>1 km</span><span>For on-demand offers</span><span>15 km</span></div>
      </${Sec}>
      <${Sec} title="Job types">
        ${h(EM.Switch, { on: f.scheduled, onChange: (v) => set('scheduled', v), label: 'Scheduled jobs', sub: 'Show jobs booked ahead on the job board' })}
        ${h(EM.Switch, { on: f.multiStop, onChange: (v) => set('multiStop', v), label: 'Multi-stop jobs', sub: 'Up to 5 drop-offs, S$10.00 per extra stop' })}
        ${h(EM.Switch, { on: f.helperJobs, onChange: (v) => set('helperJobs', v), label: 'Jobs with a helper', sub: 'You load and unload with a helper, S$30.00 each' })}
      </${Sec}>
      <${Sec} title="Payment type">
        <div class="chips">${['Business', 'Card', 'Cash'].map((p) => h(EM.Chip, { key: p, on: f.payment.includes(p), onClick: () => tog('payment', p) }, p))}</div>
        ${errs.payment && html`<span class="err">${EM.icon('circle-alert', 14)}${errs.payment}</span>`}
      </${Sec}>
      <div class="row gap-10 small" style="margin-top:14px;padding:12px 14px;border-radius:12px;background:var(--paper-alt)">
        ${EM.icon('bell', 18)}<span class="grow">Job alerts follow these filters. <b>${f.scheduled ? fmt.plural(today, 'scheduled job') + ' today · ' + tomorrow + ' tomorrow' : 'Scheduled jobs hidden'}</b> match.</span>
      </div>
    </div>`);
  }

  EM.screen('/filters', Filters, { code: 'J06', title: 'Job filters', flow: 'jobs' });
})();
