/* S01 · SOS — press and hold (2 s, progress ring) to alert 999 and the EasyMove safety team.
   Active state: calling-999 overlay (cancel / call now), live location, emergency contact sharing, share trip,
   the active job (reads s.trip), quick calls 999 / 995 / safety team. Every alert is logged in s.sosLog. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState, useEffect, useRef } = EM;
  const RO = window.RO;
  const fmt = EM.fmt;
  const HOLD_MS = 2000;
  const SAFETY = { number: '+65 6018 2499', label: 'EasyMove safety team', icon: 'headset' };

  /* ---- fake phone call (full screen) */
  function CallOverlay({ close, number, label, icon = 'siren', countdown = 0 }) {
    const [phase, setPhase] = useState(countdown ? 'count' : 'dial');
    const [n, setN] = useState(countdown);
    const [secs, setSecs] = useState(0);
    const [mute, setMute] = useState(false);
    const [spk, setSpk] = useState(true);
    useEffect(() => {
      if (phase === 'count') { if (n <= 0) { setPhase('dial'); return; } const t = setTimeout(() => setN(n - 1), 1000); return () => clearTimeout(t); }
      if (phase === 'dial') { const t = setTimeout(() => setPhase('live'), 1800); return () => clearTimeout(t); }
      if (phase === 'live') { const t = setTimeout(() => setSecs(secs + 1), 1000); return () => clearTimeout(t); }
    }, [phase, n, secs]);
    const end = () => {
      if (phase === 'live') EM.set((st) => { st.sos.calls = (st.sos.calls || []).concat([label + ' · ' + fmt.mmss(secs)]); });
      close();
      EM.toast(phase === 'count' ? 'Call cancelled' : 'Call ended', { tone: 'info', sub: phase === 'live' ? label + ' · ' + fmt.mmss(secs) : 'SOS stays on until you cancel it' });
    };
    const ctl = (ic, lab, on, fn) => html`<button type="button" onClick=${fn} aria-pressed=${on} class="col center gap-6" style="border:0;background:none;color:#fff;cursor:pointer;font-size:12px;font-weight:500">
      <span style=${'width:60px;height:60px;border-radius:999px;display:flex;align-items:center;justify-content:center;background:' + (on ? '#fff' : 'rgba(255,255,255,.14)') + ';color:' + (on ? '#212121' : '#fff')}>${EM.icon(ic, 24)}</span>${lab}</button>`;
    return html`<div style="position:absolute;inset:0;display:flex;flex-direction:column;color:#fff;background:linear-gradient(180deg,#5A1214 0%,#2B1A1B 55%,#1A1A1A 100%)">
      <div class="row between" style="height:56px;padding:0 20px;flex:none"><span class="row gap-6 small strong">${h(EM.Pill, { tone: 'danger', live: true }, 'SOS')}${phase === 'live' ? 'Connected' : 'Emergency call'}</span><span class="tiny" style="opacity:.7">${EM.nowHM()}</span></div>
      <div class="col center gap-12" style="flex:1;padding:0 24px;text-align:center">
        <div style="position:relative;width:120px;height:120px;display:flex;align-items:center;justify-content:center">
          ${phase !== 'live' && html`<span class="ripple" style="inset:10px;border-color:#FF8A8D"></span>`}
          <span style="width:104px;height:104px;border-radius:999px;background:rgba(255,255,255,.12);display:flex;align-items:center;justify-content:center">${EM.icon(icon, 44)}</span>
        </div>
        <b class="sora" style="font-size:40px;line-height:46px;font-weight:700">${number}</b>
        <span class="body" style="opacity:.85">${label}</span>
        <span class="h3 tnum" style="margin-top:4px">${phase === 'count' ? 'Calling in ' + n + ' s' : phase === 'dial' ? 'Calling…' : fmt.mmss(secs)}</span>
        ${phase === 'count' && html`<span class="small" style="opacity:.75;max-width:280px">Your location and job are shared with the EasyMove safety team either way.</span>`}
      </div>
      ${phase === 'count' ? html`<div class="col gap-10" style="padding:0 20px 28px;flex:none">
          <button type="button" class="btn btn-lg btn-block" style="background:#fff;color:#C4181E;border-color:#fff" onClick=${() => setPhase('dial')}>${EM.icon('phone', 20)}Call now</button>
          <button type="button" class="btn btn-lg btn-block" style="color:#fff;border-color:rgba(255,255,255,.5)" onClick=${end}>Cancel call</button>
        </div>`
      : html`<div class="col" style="padding:0 20px 32px;flex:none;gap:24px">
          <div class="row" style="justify-content:space-around">${ctl(mute ? 'mic-off' : 'mic', 'Mute', mute, () => setMute(!mute))}${ctl('volume-2', 'Speaker', spk, () => setSpk(!spk))}${ctl('map-pin', 'Location', true, () => EM.toast('Location shared on this call', { tone: 'info', sub: RO.here().text }))}</div>
          <button type="button" aria-label="End call" onClick=${end} style="align-self:center;width:72px;height:72px;border-radius:999px;border:0;background:#E53935;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer">${EM.icon('phone-off', 30)}</button>
        </div>`}
      <p class="tiny center-t" style="opacity:.55;padding:0 20px 14px;margin:0">Demo call. No real call is made.</p>
    </div>`;
  }
  const call = (number, label, icon, countdown) => EM.fullscreen({ render: (close) => h(CallOverlay, { close, number, label, icon, countdown }) });
  RO.sosCall = call;

  /* ---- press-and-hold button with progress ring */
  function HoldButton({ onDone }) {
    const [p, setP] = useState(0);
    const raf = useRef(0); const t0 = useRef(0); const on = useRef(false);
    const tick = () => {
      const v = Math.min(1, (performance.now() - t0.current) / HOLD_MS); setP(v);
      if (v >= 1) { on.current = false; setTimeout(() => setP(0), 300); onDone(); return; }
      raf.current = requestAnimationFrame(tick);
    };
    const start = (e) => { if (on.current) return; on.current = true; t0.current = performance.now(); raf.current = requestAnimationFrame(tick); if (e && e.pointerId != null) { try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } } };
    const stop = () => { if (!on.current) return; on.current = false; cancelAnimationFrame(raf.current); setP(0); };
    useEffect(() => () => cancelAnimationFrame(raf.current), []);
    return html`<div class="col center gap-12">
      <div style="position:relative">
        ${p === 0 && html`<span class="ro-ripple" style="inset:16px"></span><span class="ro-ripple" style="inset:16px;animation-delay:1.1s"></span>`}
        ${h(RO.Ring, { size: 224, stroke: 8, value: p * 100, color: '#C4181E', track: '#FFD6D7' },
          html`<button type="button" class=${EM.cx('ro-sos', p > 0 && 'holding')} aria-label="Press and hold for 2 seconds to send SOS"
            onPointerDown=${start} onPointerUp=${stop} onPointerCancel=${stop} onLostPointerCapture=${stop} onContextMenu=${(e) => e.preventDefault()}
            onKeyDown=${(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } }} onKeyUp=${stop}>
            <span class="sora" style="font-size:44px;line-height:48px;font-weight:800;letter-spacing:.02em">SOS</span>
            <span class="small strong" style="opacity:.9">${p > 0 ? 'Keep holding' : 'Press and hold'}</span>
          </button>`)}
      </div>
      <span class="small muted center-t" style="max-width:300px">${p > 0 ? 'Sending in ' + Math.max(0.1, (HOLD_MS * (1 - p)) / 1000).toFixed(1) + ' s. Let go to stop.' : 'Hold for 2 seconds. We call 999 and alert the EasyMove safety team.'}</span>
    </div>`;
  }

  function shareTrip(sos, r) {
    const link = 'https://track.easymove.com/sos/' + (sos.id || 'live');
    EM.sheet({
      title: 'Share your live trip', sub: 'Anyone with the link sees your live location until SOS ends',
      render: (close) => html`<div class="modal-bd col gap-12">
          <div class="row gap-8" style="padding:12px;border-radius:12px;background:var(--paper-alt)"><span class="grow small mono ellipsis">${link}</span><button type="button" class="btn btn-secondary btn-xs" onClick=${() => { RO.copy(link, 'Live trip link'); EM.set((st) => { st.sos.sharedTrip = true; }); }}>${EM.icon('copy', 14)}Copy</button></div>
          <button type="button" class="list-row" onClick=${() => { close(); EM.set((st) => { st.sos.sharedTrip = true; }); EM.toast('Sent to ' + r.emergency.name, { sub: 'SMS with your live trip link' }); }}>
            <span class="ico red">${EM.icon('message-square-text', 20)}</span><span class="grow col gap-2"><b class="small">Send to ${r.emergency.name}</b><span class="tiny muted">${r.emergency.relation} · ${r.emergency.phone}</span></span>${EM.icon('chevron-right', 18, { color: '#9E9E9E' })}</button>
          <button type="button" class="list-row" onClick=${() => { close(); EM.set((st) => { st.sos.sharedTrip = true; }); EM.toast('Sent to the safety team', { sub: 'They can see your trip and photos' }); }}>
            <span class="ico">${EM.icon('headset', 20)}</span><span class="grow col gap-2"><b class="small">Send to the safety team</b><span class="tiny muted">Already watching while SOS is on</span></span>${EM.icon('chevron-right', 18, { color: '#9E9E9E' })}</button>
        </div>
        <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Close</button></div>`,
    });
  }

  function Sos() {
    const s = EM.useStore();
    const sos = s.sos; const r = s.rider;
    const here = RO.here(); const trip = here.trip;
    const now = EM.useNow(1000);
    const since = sos.active && sos.startedAt ? Math.floor((now - sos.startedAt) / 1000) : 0;
    const agentCalling = since >= 8;

    const activate = () => {
      const id = RO.nextId('SOS-', s.sosLog, 112);
      EM.set((st) => {
        st.sos = Object.assign({}, st.sos, { active: true, id, startedHM: EM.nowHM(), startedAt: Date.now(), calls: [], sharedTrip: false });
        st.sosLog.unshift({ id, date: EM.TODAY, time: EM.nowHM(), where: here.text, order: trip ? trip.id : null, status: 'Active', note: 'Safety team notified' + (st.sos.shareContact ? ' · ' + r.emergency.name + ' sent your location' : '') });
      });
      if (navigator.vibrate) { try { navigator.vibrate([200, 100, 200]); } catch (e) { /* ignore */ } }
      call('999', 'Police', 'siren', 5);
    };
    const cancel = async () => {
      const ok = await EM.confirm({ title: 'Cancel SOS?', message: "Only cancel if you're safe. We'll tell the safety team" + (sos.shareContact ? ' and ' + r.emergency.name : '') + '.', confirmLabel: "Yes, I'm safe", cancelLabel: 'Keep SOS on', danger: true });
      if (!ok) return;
      const dur = fmt.ms(since);
      EM.set((st) => {
        const log = st.sosLog.find((x) => x.id === st.sos.id);
        if (log) { log.status = 'Cancelled'; log.ended = EM.nowHM(); log.note = 'Cancelled after ' + dur + (st.sos.calls && st.sos.calls.length ? ' · calls: ' + st.sos.calls.join(', ') : '') + (st.sos.sharedTrip ? ' · trip shared' : ''); }
        st.sos = Object.assign({}, st.sos, { active: false, id: null, startedAt: null, startedHM: null });
      });
      EM.toast('SOS cancelled', { tone: 'info', sub: 'The safety team will check in with you by phone' });
    };
    const toggleShare = (on) => {
      EM.set((st) => { st.sos.shareContact = on; const log = st.sos.active && st.sosLog.find((x) => x.id === st.sos.id); if (log && on && !/sent your location/.test(log.note)) log.note += ' · ' + r.emergency.name + ' sent your location'; });
      EM.toast(on ? 'Sharing with ' + r.emergency.name : 'Stopped sharing with ' + r.emergency.name, { tone: on ? 'success' : 'info', sub: on ? 'SMS sent with your live location' : 'The safety team still sees your location' });
    };

    const tripCard = trip && html`<div class="m-card col gap-10">
      <div class="row gap-12"><span class="list-row" style="padding:0;min-height:0;border:0;width:auto"><span class="ico info">${EM.icon('truck', 20)}</span></span>
        <span class="grow col gap-2"><span class="row gap-8"><b class="ref small">${trip.id}</b><span class="tiny muted">${trip.job.merchant}</span></span><span class="tiny muted">${trip.label}</span></span>
        ${trip.href && html`<a class="btn btn-ghost btn-xs" href=${'#' + trip.href}>Open</a>`}</div>
      <span class="tiny muted">${sos.active ? 'Your job is paused. The merchant sees a delay notice, and the safety team has the job details.' : 'This job is included in your SOS alert.'}</span>
    </div>`;

    if (!sos.active) {
      return html`<${EM.Screen} title="SOS" sub="Emergency help" back="/home" footer=${html`<a class="btn btn-secondary btn-block" href="#/incident">${EM.icon('file-warning', 20)}Report an incident</a>`}>
        <div class="col gap-16">
          <div class="col center gap-4 center-t"><h2 class="title">Need help now?</h2><span class="small muted">Use SOS for emergencies only. For anything else, report an incident.</span></div>
          <${HoldButton} onDone=${activate} />
          <div class="m-card row gap-12" style="padding:12px">
            ${h(RO.MiniMap, { area: here.area, size: 72 })}
            <span class="grow col gap-4"><span class="label">Your location</span><span class="small">${here.text}</span><span class="tiny muted">Shared only when SOS is on</span></span>
          </div>
          ${tripCard}
          <div class="col gap-8">
            <span class="label">Call directly</span>
            <div class="m-card" style="padding:0 16px">
              ${[['999', 'Police', 'siren', 'red'], ['995', 'Ambulance and fire', 'ambulance', 'red'], [SAFETY.number, 'Safety team', SAFETY.icon, 'ink']].map(([num, lab, ic, tone]) => html`<button type="button" key=${num} class="list-row" onClick=${() => call(num, lab === 'Safety team' ? SAFETY.label : lab, ic, 0)}>
                <span class=${'ico ' + tone}>${EM.icon(ic, 20)}</span><span class="grow col gap-2"><b class="small" style="font-size:14px">${lab}</b><span class="tiny muted tnum">${num}${lab === 'Safety team' ? ' · EasyMove, 24 hours' : ''}</span></span>${EM.icon('phone', 18, { color: '#616161' })}</button>`)}
            </div>
          </div>
          <div class="m-card col gap-10">
            <div class="row gap-12">${h(EM.Avatar, { name: r.emergency.name, size: 40, tone: 'tint' })}
              <span class="grow col gap-2"><b class="small">${r.emergency.name}</b><span class="tiny muted">${r.emergency.relation} · ${r.emergency.phone}</span></span>
              <a class="btn btn-link btn-sm" href="#/me">Edit</a></div>
            <${EM.Switch} on=${sos.shareContact} onChange=${(on) => EM.set((st) => { st.sos.shareContact = on; })} label=${'Share my location with ' + r.emergency.name.split(' ')[0]} sub="By SMS, as soon as SOS is on" />
          </div>
          ${s.sosLog.length > 0 && html`<div class="col gap-8"><span class="label">Recent alerts</span>
            <div class="m-card" style="padding:0 16px">${s.sosLog.slice(0, 3).map((l) => html`<div class="list-row" key=${l.id} style="align-items:flex-start">
              <span class="ico">${EM.icon('shield-alert', 18)}</span>
              <span class="grow col gap-2"><span class="row between gap-8"><b class="small"><span class="ref">${l.id}</span> · ${fmt.dateShort(l.date)}, ${l.time}</b>${h(EM.Pill, { tone: l.status === 'Active' ? 'danger' : 'neutral' }, l.status)}</span><span class="tiny muted">${l.where}${l.order ? ' · ' + l.order : ''}</span>${l.note && html`<span class="tiny muted">${l.note}</span>`}</span>
            </div>`)}</div></div>`}
        </div>
      </${EM.Screen}>`;
    }

    const footer = html`<a class="btn btn-secondary btn-block" href="#/incident">${EM.icon('file-warning', 20)}Report an incident</a>
      <button type="button" class="btn btn-danger btn-block" onClick=${cancel}>Cancel SOS</button>`;
    return html`<${EM.Screen} title="SOS" sub=${sos.id + ' · started ' + sos.startedHM} back="/home" footer=${footer}>
      <div class="col gap-12">
        <div class="col gap-8" style="align-items:flex-start">
          ${h(EM.Pill, { tone: 'danger', live: true }, 'SOS active · ' + fmt.mmss(since))}
          <h2 class="sora" style="font-weight:700;font-size:24px;line-height:30px">Get help now</h2>
        </div>
        <button type="button" onClick=${() => call('999', 'Police', 'siren', 0)} style="height:88px;flex:none;width:100%;border:0;border-radius:14px;background:#C4181E;color:#fff;display:flex;align-items:center;gap:16px;padding:0 20px;text-align:left;cursor:pointer">
          <span style="width:52px;height:52px;flex:none;border-radius:999px;background:rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center">${EM.icon('siren', 26)}</span>
          <span class="col"><span class="sora" style="font-weight:700;font-size:24px;line-height:30px">Call 999</span><span style="font-size:14px;line-height:20px;font-weight:500">Police</span></span>
        </button>
        <button type="button" onClick=${() => call('995', 'Ambulance and fire', 'ambulance', 0)} style="height:88px;flex:none;width:100%;border:0;border-radius:14px;background:#212121;color:#fff;display:flex;align-items:center;gap:16px;padding:0 20px;text-align:left;cursor:pointer">
          <span style="width:52px;height:52px;flex:none;border-radius:999px;background:rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center">${EM.icon('ambulance', 26)}</span>
          <span class="col"><span class="sora" style="font-weight:700;font-size:24px;line-height:30px">Call 995</span><span style="font-size:14px;line-height:20px;font-weight:500">Ambulance and fire</span></span>
        </button>
        <section aria-label="Live location" class="m-card row" style="padding:12px;gap:14px">
          ${h(RO.MiniMap, { area: here.area, size: 96 })}
          <div class="col gap-8 grow" style="align-items:flex-start">${h(EM.Pill, { tone: 'ok', live: true }, 'Live')}<span style="font-size:14px;line-height:20px;font-weight:500">Sharing your live location with the EasyMove safety team</span><span class="tiny muted">${here.text}</span></div>
        </section>
        <div class="m-card col gap-10">
          <div class="row-t gap-12">
            <span style=${'width:28px;height:28px;flex:none;border-radius:999px;display:flex;align-items:center;justify-content:center;' + (agentCalling ? 'background:var(--info-bg);color:var(--info)' : 'background:var(--ok-bg);color:var(--ok)')}>${EM.icon(agentCalling ? 'phone-call' : 'check', 16)}</span>
            <span class="grow col gap-2"><span style="font-size:15px;line-height:20px;font-weight:600">${agentCalling ? 'Farah from the safety team is calling' : 'EasyMove safety team notified'}</span>
              <span class="small muted">${agentCalling ? 'Pick up to talk. She can see your location and job.' : 'Sent at ' + sos.startedHM + '. An agent will call you within 1 minute.'}</span></span>
          </div>
          ${agentCalling && html`<button type="button" class="btn btn-ok btn-sm" style="align-self:flex-start" onClick=${() => call(SAFETY.number, 'Farah · ' + SAFETY.label, SAFETY.icon, 0)}>${EM.icon('phone', 16)}Answer</button>`}
        </div>
        <div class="m-card col gap-10">
          <div class="row-t gap-12">
            <span style=${'width:28px;height:28px;flex:none;border-radius:999px;display:flex;align-items:center;justify-content:center;' + (sos.shareContact ? 'background:var(--ok-bg);color:var(--ok)' : 'background:var(--neutral-bg);color:var(--ink-soft)')}>${EM.icon(sos.shareContact ? 'check' : 'user-round', 16)}</span>
            <span class="grow col gap-2"><span style="font-size:15px;line-height:20px;font-weight:600">${sos.shareContact ? 'Emergency contact notified' : 'Emergency contact not notified'}</span>
              <span class="small muted">${sos.shareContact ? r.emergency.name + ' (' + r.emergency.relation.toLowerCase() + ') got an SMS with your live location.' : 'Turn on to send ' + r.emergency.name + ' your live location.'}</span></span>
          </div>
          <${EM.Switch} on=${sos.shareContact} onChange=${toggleShare} label="Share live location" sub=${r.emergency.phone} />
        </div>
        ${tripCard}
        <button type="button" class="btn btn-secondary btn-block" onClick=${() => shareTrip(sos, r)}>${EM.icon('share-2', 18)}${sos.sharedTrip ? 'Trip shared · share again' : 'Share live trip'}</button>
        <button type="button" class="btn btn-ghost btn-block" onClick=${() => call(SAFETY.number, SAFETY.label, SAFETY.icon, 0)}>${EM.icon('headset', 18)}Call the safety team</button>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/sos', Sos, { code: 'S01', title: 'SOS', flow: 'me' });
})();
