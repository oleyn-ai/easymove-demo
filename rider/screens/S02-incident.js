/* S02 · Incident report — type, when/where (prefilled from location or the active trip), injury and severity,
   description, photos (EM.camera), witnesses, police report number, WICA note → s.incidents (INC-xxxx) + next steps. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const RO = window.RO;
  const fmt = EM.fmt;

  const TYPES = [
    ['Accident', 'car-front', 'Collision or near miss'], ['Injury', 'heart-pulse', 'You or someone hurt'], ['Vehicle breakdown', 'wrench', 'Truck or bike stopped'],
    ['Harassment', 'shield-alert', 'Threats or abuse'], ['Goods damaged', 'package-x', 'Load damaged or lost'], ['Other', 'circle-help', 'Anything else'],
  ];
  const SEVERITY = [
    ['Minor', 'First aid only, no time off'], ['Needs a doctor', 'Clinic visit or medical leave likely'], ['Serious', 'Hospital or ambulance needed'],
  ];

  function WitnessForm({ close, onAdd }) {
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [t, setT] = useState(false);
    const pe = RO.mobileErr(phone);
    const ne = name.trim().length < 2 ? 'Enter their name' : null;
    return html`<div class="modal-bd col gap-12">
        <${EM.Field} label="Name" required=${true} error=${t && ne}><input class="input" value=${name} placeholder="Full name" onInput=${(e) => setName(e.target.value)} /></${EM.Field}>
        <${EM.Field} label="Mobile number" required=${true} error=${t && pe} hint="So our safety team can contact them">
          <div class="prefix-wrap"><span>+65</span><input type="tel" inputmode="numeric" placeholder="8123 4567" aria-label="Witness mobile number" value=${RO.groupPhone(RO.digits(phone))} onInput=${(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 8))} /></div>
        </${EM.Field}>
      </div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" onClick=${() => { setT(true); if (pe || ne) return; onAdd({ name: name.trim(), phone: RO.fmtPhone(phone) }); close(); }}>Add witness</button></div>`;
  }

  function Incident({ query }) {
    const s = EM.useStore();
    const here = RO.here(); const trip = here.trip;
    const [type, setType] = useState(query && query.type ? query.type : null);
    const [editWhen, setEditWhen] = useState(false);
    const [time, setTime] = useState(EM.nowHM());
    const [where, setWhere] = useState(here.text);
    const [order, setOrder] = useState(trip ? trip.id : '');
    const [injured, setInjured] = useState(null);
    const [sev, setSev] = useState(null);
    const [who, setWho] = useState('Me');
    const [desc, setDesc] = useState('');
    const [photos, setPhotos] = useState([]);
    const [wits, setWits] = useState([]);
    const [police, setPolice] = useState('');
    const [plate, setPlate] = useState('');
    const [touched, setTouched] = useState(false);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(null);

    const inj = injured === true || (type === 'Injury' && injured !== false);
    const errs = {
      type: type ? null : 'Choose what happened',
      injured: type && type !== 'Injury' && injured == null ? 'Tell us if anyone was hurt' : null,
      sev: inj && !sev ? 'Choose how serious it is' : null,
      desc: desc.trim().length < 15 ? 'Describe what happened (at least 15 characters)' : null,
      time: /^\d{2}:\d{2}$/.test(time) ? null : 'Enter a time',
      where: where.trim().length < 4 ? 'Enter where it happened' : null,
      police: police && !/^[A-Za-z0-9/-]{6,24}$/.test(police.trim()) ? 'Use letters, numbers and /, like E/20261110/0042' : null,
      plate: plate && !RO.normPlate(plate) ? 'Use the plate format, like SJA 1234B' : null,
    };
    const ok = !Object.values(errs).some(Boolean);
    const addPhoto = () => EM.camera({ title: 'Incident photo', hint: 'Show the damage, the scene or the injury', kind: 'photo', onCapture: (shot) => setPhotos((p) => p.concat([shot])) });

    const submit = () => {
      setTouched(true);
      if (!ok) { EM.toast('Check the report', { tone: 'warn', sub: Object.values(errs).filter(Boolean)[0] }); return; }
      setBusy(true);
      setTimeout(() => {
        const id = RO.nextId('INC-', EM.state().incidents, 2207);
        const rec = { id, type, date: EM.TODAY, time, where: where.trim(), order: order || null, injured: inj, who: inj ? who : null, severity: inj ? sev : null, desc: desc.trim(),
          photos: photos.map((p) => p.seed), witnesses: wits, police: police.trim(), otherPlate: plate ? RO.normPlate(plate) : '', status: 'Submitted', submittedHM: EM.nowHM(), note: 'Safety team reviews within 1 working day.' };
        EM.set((st) => {
          st.incidents.unshift(rec);
          st.inbox.unshift({ id: 'IN-' + EM.uid('').slice(0, 5), unread: true, kind: 'safety', icon: 'shield-check', title: 'Incident report ' + id + ' received', body: type + (order ? ' on ' + order : '') + '. Our safety team will call you within 1 working day' + (inj ? ' and has shared it with the insurer.' : '.'), date: EM.TODAY, time: EM.nowHM(), action: { label: 'View my reports', incidents: true } });
        });
        setBusy(false); setDone(rec);
      }, 900);
    };

    if (done) {
      const steps = [
        { time: done.submittedHM, title: 'Report received', sub: 'Reference ' + done.id + ' · a copy is in your inbox', state: 'done' },
        { time: 'Today', title: 'Safety team call', sub: 'An agent calls you on ' + s.rider.phone + ' within 1 working day', state: 'current' },
        done.injured && { time: 'Soon', title: 'Work injury claim', sub: 'We share this report with the insurer under WICA. Keep medical certificates and receipts.', state: 'todo' },
        done.order && { time: 'Today', title: 'Merchant updated', sub: 'Kopi Lane is told there was an incident on ' + done.order + '. Your details stay private.', state: 'todo' },
        { time: 'Later', title: 'Outcome', sub: 'We update you in Inbox when the report is closed', state: 'todo' },
      ].filter(Boolean);
      return html`<${EM.Screen} title="Report sent" back="/me" footer=${html`<button type="button" class="btn btn-primary btn-block" onClick=${() => EM.go('/me')}>Done</button><button type="button" class="btn btn-secondary btn-block" onClick=${RO.openIncidents}>View my reports</button>`}>
        <div class="col gap-16">
          <div class="col center gap-8 center-t" style="padding-top:8px">
            <span style="width:64px;height:64px;border-radius:999px;background:var(--ok-bg);color:var(--ok);display:flex;align-items:center;justify-content:center">${EM.icon('shield-check', 30)}</span>
            <h2 class="title" style="margin-top:8px">Thanks, we've got your report</h2>
            <span class="row gap-8"><span class="ref" style="font-size:15px">${done.id}</span>${h(EM.Status, { s: 'Submitted' })}</span>
          </div>
          ${h(EM.Summary, { rows: [['Type', done.type], ['When', fmt.date(done.date) + ' · ' + done.time], ['Where', done.where], done.order && ['Job', done.order], ['Injury', done.injured ? done.severity + ' · ' + done.who : 'No one hurt'], ['Photos', String(done.photos.length)], done.witnesses.length > 0 && ['Witnesses', String(done.witnesses.length)], done.police && ['Police report', done.police]] })}
          <div class="m-card col gap-12"><b class="h3">What happens next</b>${h(EM.Timeline, { items: steps })}</div>
          ${done.injured && h(EM.Note, { tone: 'warn', title: 'See a doctor if you need to' }, 'Your medical costs and lost earnings may be covered. Upload medical certificates to this report when you have them.')}
        </div>
      </${EM.Screen}>`;
    }

    const footer = html`<button type="button" class="btn btn-primary btn-block" disabled=${busy || (touched && !ok)} onClick=${submit}>${busy ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 20)}</span>Sending report` : 'Submit report'}</button>
      ${touched && !ok && html`<span class="tiny muted center-t">${Object.values(errs).filter(Boolean)[0]}</span>`}`;

    return html`<${EM.Screen} title="Report an incident" back="/sos" footer=${footer}>
      <div class="col gap-16">
        <div class="col gap-8">
          <span class="label">What happened?</span>
          <div role="radiogroup" aria-label="Incident type" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
            ${TYPES.map(([t, ic, sub]) => html`<button type="button" role="radio" key=${t} aria-checked=${type === t} class=${EM.cx('ro-tile', type === t && 'on')} style="min-height:88px;padding:12px 10px" onClick=${() => { setType(t); if (t === 'Injury') setInjured(true); }}>
              <span class="ro-tico">${EM.icon(ic, 18)}</span><span class="col"><span class="small strong" style="line-height:16px">${t}</span><span class="micro muted" style="margin-top:2px">${sub}</span></span></button>`)}
          </div>
          ${touched && errs.type && html`<span class="err">${EM.icon('circle-alert', 14)}${errs.type}</span>`}
        </div>

        <section class="m-card col gap-12" aria-label="Time and place">
          <div class="row between"><h2 class="h3">Time and place</h2>${editWhen ? html`<button type="button" class="btn btn-link btn-sm" onClick=${() => setEditWhen(false)}>Done</button>` : html`<span class="row gap-8">${h(EM.Tag, { tone: 'ok', icon: 'locate-fixed' }, 'Auto-filled')}<button type="button" class="btn btn-link btn-sm" onClick=${() => setEditWhen(true)}>Edit</button></span>`}</div>
          ${editWhen ? html`<div class="col gap-12 anim-in">
              <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">
                <${EM.Field} label="Date"><input class="input" value=${fmt.dateMed(EM.TODAY)} disabled /></${EM.Field}>
                <${EM.Field} label="Time" error=${errs.time}><input class="input" type="time" value=${time} onInput=${(e) => setTime(e.target.value)} /></${EM.Field}>
              </div>
              <${EM.Field} label="Where" error=${errs.where}><input class="input" value=${where} onInput=${(e) => setWhere(e.target.value)} /></${EM.Field}>
            </div>`
          : html`<div class="col gap-10">
              <div class="row gap-12"><span style="color:var(--ink-soft);display:flex">${EM.icon('clock', 18)}</span><span class="col"><span class="tiny muted">When</span><span class="small strong">${fmt.date(EM.TODAY)} · ${time}</span></span></div>
              <div class="row gap-12"><span style="color:var(--ink-soft);display:flex">${EM.icon('map-pin', 18)}</span><span class="col"><span class="tiny muted">Where</span><span class="small strong">${where}</span><span class="tiny muted">${trip ? 'From your current job' : 'From your location'}</span></span></div>
            </div>`}
          <${EM.Field} label="Related job" optional=${!trip}>
            <select class="select" value=${order} onChange=${(e) => setOrder(e.target.value)} aria-label="Related job">
              <option value="">Not during a job</option>
              ${trip && html`<option value=${trip.id}>${trip.id} · ${trip.job.merchant} (current job)</option>`}
              ${s.history.map((j) => html`<option key=${j.id} value=${j.id}>${j.id} · ${j.merchant.replace(' Pte Ltd', '')} · ${fmt.dateShort(j.date)} ${j.time}</option>`)}
            </select>
          </${EM.Field}>
        </section>

        <section class="m-card col gap-12" aria-label="Injuries">
          <div class="row between gap-12"><h2 class="h3">Was anyone hurt?</h2>
            ${h(EM.Tabs, { kind: 'seg', value: inj ? 'yes' : injured === false ? 'no' : null, onChange: (v) => { setInjured(v === 'yes'); if (v === 'no') setSev(null); }, tabs: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }] })}</div>
          ${touched && errs.injured && html`<span class="err">${EM.icon('circle-alert', 14)}${errs.injured}</span>`}
          ${inj && html`<div class="col gap-10 anim-in">
            <${EM.Field} label="Who was hurt?"><div class="chips">${['Me', 'Someone else', 'Both'].map((w) => h(EM.Chip, { key: w, on: who === w, sm: true, onClick: () => setWho(w) }, w))}</div></${EM.Field}>
            <span class="label">How serious is it?</span>
            <div role="radiogroup" aria-label="Severity" class="col gap-8">${SEVERITY.map(([t, sub]) => h(RO.Option, { key: t, on: sev === t, onClick: () => setSev(t), title: t, sub, style: 'padding:10px 14px' }))}</div>
            ${touched && errs.sev && html`<span class="err">${EM.icon('circle-alert', 14)}${errs.sev}</span>`}
            ${sev === 'Serious' && h(EM.Note, { tone: 'danger', title: 'Call 995 now if someone needs an ambulance' }, html`<button type="button" class="btn btn-danger-solid btn-xs" style="margin-top:6px" onClick=${() => (RO.sosCall ? RO.sosCall('995', 'Ambulance and fire', 'ambulance', 0) : EM.go('/sos'))}>${EM.icon('phone', 14)}Call 995</button>`)}
          </div>`}
        </section>

        <${EM.Field} label="Describe what happened" required=${true} error=${touched && errs.desc} hint=${desc.length + ' / 600 · what happened, in order, and what you did after'}>
          <textarea class="textarea" rows="4" maxlength="600" placeholder=${type === 'Injury' ? 'Strained my lower back while unloading cartons at the outlet.' : 'What happened, and what you did after.'} value=${desc} onInput=${(e) => setDesc(e.target.value)}></textarea>
        </${EM.Field}>

        <div class="col gap-8">
          <div class="row between"><span class="label">Photos <span class="opt muted" style="font-weight:500">(optional)</span></span><span class="tiny muted">${photos.length} of 6</span></div>
          <div class="row wrap gap-8">
            ${photos.map((p, i) => html`<div key=${p.seed + '-' + i} style="position:relative">${h(EM.Photo, { seed: p.seed, w: 104, h: 104, stamp: p.ts + ' · GPS', onClick: () => EM.viewPhoto({ seed: p.seed, title: 'Photo ' + (i + 1), stamp: EM.TODAY_LABEL + ' · ' + p.ts }), label: 'View photo ' + (i + 1) })}
              <button type="button" class="ro-x" aria-label=${'Remove photo ' + (i + 1)} onClick=${() => setPhotos(photos.filter((_, k) => k !== i))}>${EM.icon('x', 14)}</button></div>`)}
            ${photos.length < 6 && html`<button type="button" class="photo-add" style="width:104px;height:104px" onClick=${addPhoto}>${EM.icon('camera', 22)}Add photo</button>`}
          </div>
        </div>

        <section class="m-card col gap-10" aria-label="Witnesses and police">
          <div class="row between"><h2 class="h3">Witnesses</h2><button type="button" class="btn btn-secondary btn-xs" onClick=${() => EM.sheet({ title: 'Add a witness', render: (close) => h(WitnessForm, { close, onAdd: (w) => { setWits((l) => l.concat([w])); EM.toast('Witness added', { sub: w.name }); } }) })}>${EM.icon('user-plus', 14)}Add witness</button></div>
          ${wits.length === 0 ? html`<span class="tiny muted">Anyone who saw it? Add their name and number.</span>` : wits.map((w, i) => html`<div class="row gap-10" key=${i}>${h(EM.Avatar, { name: w.name, size: 32 })}<span class="grow col"><span class="small strong">${w.name}</span><span class="tiny muted">${w.phone}</span></span><button type="button" class="btn btn-ghost btn-xs btn-icon" aria-label=${'Remove ' + w.name} onClick=${() => setWits(wits.filter((_, k) => k !== i))}>${EM.icon('trash-2', 14)}</button></div>`)}
          ${type === 'Accident' && html`<${EM.Field} label="Other vehicle number" optional=${true} error=${errs.plate}><input class="input" value=${plate} placeholder="SJA 1234B" style="text-transform:uppercase" onInput=${(e) => setPlate(e.target.value.toUpperCase())} /></${EM.Field}>`}
          <${EM.Field} label="Police report number" optional=${true} error=${errs.police} hint="If you made a police report"><input class="input" value=${police} placeholder="E/20261110/0042" onInput=${(e) => setPolice(e.target.value)} /></${EM.Field}>
        </section>

        ${h(EM.Note, { tone: 'warn', title: 'Report injuries within 10 days for your claim' }, 'Platform workers are covered for work injuries under WICA. We share this report with the insurer. Accidents on the road also need your motor insurer to be told within 24 hours.')}
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/incident', Incident, { code: 'S02', title: 'Incident report', flow: 'me' });
})();
