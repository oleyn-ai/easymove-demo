/* D04 · Appeals — rider appeals queue (strikes, ratings, suspensions, deactivation, earnings, quality) with SLA,
   evidence, policy check and a decision that updates the rider, notifies them and logs to audit. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const AD = window.AD;
  const AP = window.AP;
  const fmt = EM.fmt;

  const TOMORROW = EM.addDays(EM.TODAY, 1);
  const OUTCOME_STATUS = { uphold: 'Upheld', partial: 'Partially upheld', reject: 'Rejected', info: 'More info requested' };
  const statusTone = (st) => ({ Open: 'warn', 'More info requested': 'info', Upheld: 'ok', 'Partially upheld': 'ok', Rejected: 'danger' }[st] || 'neutral');
  const ref = (a) => a.order || a.type.toLowerCase();

  function preview(a, out, reason, rider) {
    const first = rider ? rider.name.split(' ')[0] : 'there';
    const r = ref(a);
    if (out === 'uphold') {
      const eff = { strike: 'The strike has been removed' + (a.comp ? ' and ' + fmt.money(a.comp) + ' will be added to your payout on Wed, 11 Nov' : ''), rating: 'The rating no longer counts towards your score', suspension: 'Your account is active again and you can go online now', deactivation: 'Your account is active again and you can go online now', earnings: fmt.money(a.comp || 0) + ' will be added to your payout on Wed, 11 Nov', quality: 'The quality warning has been removed' }[a.kind];
      return `Hi ${first}, your appeal for ${r} was successful. ${eff}. Thank you for the details you sent.`;
    }
    if (out === 'partial') return `Hi ${first}, we partly accepted your appeal for ${r}. ${(a.outcomes.partial || '').replace(/^Partial:\s*/, '').replace(/^./, (c) => c.toUpperCase())}. Details are in the app.`;
    if (out === 'reject') return `Hi ${first}, we reviewed your appeal for ${r} and the decision stands (${reason.split(' · ')[1] || reason}). If you have new evidence, reply in the app within 7 days.`;
    return `Hi ${first}, we need more information about your appeal for ${r}. Please reply in the app within 3 days with photos, receipts or messages that support it.`;
  }

  function applyEffects(a, out, s) {
    const rd = s.riders.find((x) => x.id === a.riderId); if (!rd) return [];
    const fx = [];
    if (out === 'uphold' || out === 'partial') {
      if (a.kind === 'strike') { if (out === 'uphold' || !/warning/.test(a.outcomes.partial || '')) { rd.cancels6m = Math.max(0, rd.cancels6m - 1); fx.push('strike on ' + a.order + ' removed'); } else fx.push('strike replaced with a warning'); if (a.comp && out === 'uphold') { rd.weekEarnings = EM.round2(rd.weekEarnings + a.comp); fx.push(fmt.money(a.comp) + ' added to next payout'); } }
      if (a.kind === 'rating') { rd.rating = Math.min(5, Math.round((rd.rating + 0.1) * 10) / 10); fx.push('rating on ' + a.order + ' excluded from score'); }
      if (a.kind === 'earnings') { const amt = out === 'uphold' ? a.comp : EM.round2((a.comp || 0) / 2); rd.weekEarnings = EM.round2(rd.weekEarnings + amt); fx.push(fmt.money(amt) + ' added to next payout'); }
      if (a.kind === 'quality') { rd.quality = Math.min(100, rd.quality + (out === 'uphold' ? 4 : 2)); fx.push('quality score recalculated to ' + rd.quality); }
      if (a.kind === 'suspension' || a.kind === 'deactivation') {
        if (rd.status === 'Suspended') { rd.status = 'Offline'; delete rd.suspension; delete rd.prevStatus; rd.flags = (rd.flags || []).filter((f) => !/^Suspended/.test(f)); }
        if (a.kind === 'deactivation' && out === 'partial') { rd.quality = Math.max(rd.quality, 75); rd.flags = (rd.flags || []).concat(['Probation until ' + fmt.dateShort(EM.addDays(EM.TODAY, 30))]); fx.push('reinstated on 30-day probation'); } else fx.push('account reinstated');
      }
    } else if (out === 'reject' && a.kind === 'deactivation') { fx.push('account stays suspended for deactivation'); }
    return fx;
  }

  function Geofence() {
    const x = (m) => 60 + m * 42;
    const lab = (m, t, b, anchor) => html`<text x=${x(m)} y="98" text-anchor=${anchor || 'middle'} font-size="13" fill="#616161">${t}</text>${b && html`<text x=${x(m)} y="116" text-anchor=${anchor || 'middle'} font-size="13" font-weight="700" fill="#212121">${b}</text>`}`;
    return html`<div class="col gap-8"><svg viewBox="0 0 640 124" width="100%" role="img" aria-label="Timeline: arrived 14:00, calls at 14:01, 14:05 and 14:09, chat at 14:02, cancelled 14:12, inside the geofence throughout">
      <rect x=${x(0)} y="38" width=${x(12) - x(0)} height="24" rx="6" fill="#E8F5EE" />
      <text x=${(x(0) + x(12)) / 2 - 40} y="26" text-anchor="middle" font-size="14" font-weight="700" fill="#1E7F4F">Inside pickup geofence</text>
      <line x1="24" x2="620" y1="50" y2="50" stroke="#BDBDBD" stroke-width="2" />
      <line x1=${x(10)} x2=${x(10)} y1="18" y2="74" stroke="#212121" stroke-width="1.5" stroke-dasharray="4 3" />
      <text x=${x(10)} y="14" text-anchor="middle" font-size="13" font-weight="700" fill="#212121">10 min</text>
      <circle cx=${x(0)} cy="50" r="6" fill="#212121" />
      ${[1, 5, 9].map((m, i) => html`<g key=${m}><circle cx=${x(m)} cy="50" r="11" fill="#fff" stroke="#212121" stroke-width="2" /><text x=${x(m)} y="54.5" text-anchor="middle" font-size="12" font-weight="700" fill="#212121">${i + 1}</text></g>`)}
      <rect x=${x(2) - 6} y="44" width="12" height="12" fill="#1D5FD1" transform=${`rotate(45 ${x(2)} 50)`} />
      <circle cx=${x(12)} cy="50" r="11" fill="#C4181E" /><path d=${`M${x(12) - 4.5},45.5l9,9m0,-9l-9,9`} stroke="#fff" stroke-width="2.2" stroke-linecap="round" />
      ${lab(0, '14:00', 'Arrived')}${lab(5, '14:05')}${lab(10, '14:10')}${lab(12.4, '14:12', 'Cancelled')}
    </svg>
    <div class="legend"><span><i style="border:2px solid #212121;border-radius:99px;background:#fff"></i>Call, not answered</span><span><i style="background:#1D5FD1;transform:rotate(45deg);border-radius:1px"></i>Chat message</span><span><i style="background:#E8F5EE"></i>Inside geofence</span></div></div>`;
  }

  function Evidence({ a, rider }) {
    const ev = a.evidence || {};
    const info = rider ? AP.riderInfo(rider) : null;
    return html`<div class="col gap-16">
      ${ev.calls && html`<div class="col gap-8"><h3 class="h3">Evidence: call log</h3>
        <div class="table-wrap"><table class="table compact"><thead><tr><th>Time</th><th>Call</th><th>Result</th><th class="num">Rang</th></tr></thead>
          <tbody>${ev.calls.map((c, i) => html`<tr key=${i}><td class="strong tnum">${c[0]}</td><td>${c[1]}</td><td>${h(EM.Pill, { tone: 'danger' }, c[2])}</td><td class="num">${c[3]}</td></tr>`)}</tbody></table></div>
        <span class="tiny muted">Masked calls through EasyMove. Neither side sees the other's number.</span></div>`}
      ${(ev.chat || ev.gps) && html`<div class="g-2" style="gap:12px">
        ${ev.chat && html`<div class="card col gap-6" style="padding:12px 14px"><span class="tiny muted strong row gap-6">${EM.icon('message-square', 14)}Chat · ${ev.chat.at}</span><span class="small">"${ev.chat.text}"</span>${h(EM.Pill, { tone: /not read/.test(ev.chat.state) ? 'neutral' : 'ok' }, ev.chat.state)}</div>`}
        ${ev.gps && html`<div class="card col gap-6" style="padding:12px 14px"><span class="tiny muted strong row gap-6">${EM.icon('map-pin', 14)}GPS</span><span class="small">${ev.gps.text}</span>${h(EM.Pill, { tone: 'ok' }, ev.gps.badge)}</div>`}
      </div>`}
      ${ev.geofence && h(Geofence)}
      ${ev.lines && ev.lines.length > 0 && html`<div class="col gap-8"><h3 class="h3">Evidence</h3><dl class="kv" style="grid-template-columns:minmax(140px,32%) 1fr">${ev.lines.map((l) => html`<dt key=${l[0]}>${l[0]}</dt><dd>${l[1]}</dd>`)}</dl></div>`}
      ${ev.photos && html`<div class="col gap-8"><h3 class="h3">Photos</h3><div class="row gap-8 wrap">${Array.from({ length: ev.photos }, (_, i) => h(EM.Photo, { key: i, seed: i + 3, w: 128, h: 92, stamp: (a.order || '') + ' · ' + (i ? 'drop-off' : 'pickup'), label: 'Open photo ' + (i + 1), onClick: () => EM.viewPhoto({ seed: i + 3, title: (a.order || '') + ' · photo ' + (i + 1), stamp: i ? 'Drop-off' : 'Pickup' }) }))}</div></div>`}
      ${ev.doc && html`<div class="row gap-12">${h(EM.Photo, { seed: 6, kind: 'paper', w: 120, h: 86, label: 'Open renewed policy', onClick: () => AP.viewDoc({ name: 'Commercial insurance (renewed)', kind: 'paper', source: 'Uploaded 9 Nov 2026', expiry: '2027-11-08', check: 'Use clause found: goods for hire or reward' }, { seed: 6 }) })}<div class="col gap-2"><b class="small">Commercial insurance (renewed)</b><span class="tiny muted">Uploaded Mon, 9 Nov 2026 · PDF · 2 pages</span></div></div>`}
      ${ev.quality && info && html`<div class="col gap-8"><h3 class="h3">Quality score, last 12 weeks</h3>${h(EM.LineChart, { labels: info.qHist.map((_, i) => fmt.dateShort(EM.addDays(EM.TODAY, -7 * (11 - i)))), series: [{ name: 'Score', values: info.qHist, color: '#212121' }, { name: 'Deactivation line', values: info.qHist.map(() => 65), color: '#C4181E', dashed: true }], height: 160, yMin: 40, labelEvery: 3 })}</div>`}
    </div>`;
  }

  function Detail({ a, s, keep }) {
    const rider = s.riders.find((x) => x.id === a.riderId);
    const sug = (a.suggestion || 'Uphold').toLowerCase();
    const [out, setOut] = useState(sug === 'partial' ? 'partial' : sug === 'reject' ? 'reject' : 'uphold');
    const [reason, setReason] = useState(a.reason || AP.APPEAL_REASONS[6]);
    const [note, setNote] = useState('');
    const open = AP.appealOpen(a);
    const due = a.due === TOMORROW ? 'due ' + fmt.dayShort(a.due) : 'due ' + fmt.dayShort(a.due);
    const pickOut = (o) => { setOut(o); if (o === 'reject') setReason(a.suggestion === 'Reject' ? a.reason : 'AP-07 · Not enough evidence'); else if (o !== 'info') setReason(a.reason); };
    const text = preview(a, out, reason, rider);
    const confirm = () => {
      if (out === 'reject' && !note.trim() && a.suggestion !== 'Reject') { EM.toast('Add a note when going against the system suggestion', { tone: 'warn' }); return; }
      let fx = [];
      if (keep) keep();
      EM.set((st) => {
        const x = st.appeals.find((y) => y.id === a.id);
        x.status = OUTCOME_STATUS[out];
        x.decision = { outcome: OUTCOME_STATUS[out], by: st.me.name, date: EM.TODAY, at: EM.nowHM(), reason, note: note.trim(), message: text };
        x.activity = x.activity.concat([[OUTCOME_STATUS[out] + ' by ' + st.me.name, fmt.dayShort(EM.TODAY) + ', ' + EM.nowHM() + ' · ' + reason.split(' · ')[0]]]);
        if (out !== 'info') fx = applyEffects(x, out, st);
      });
      if (rider) AP.riderAct(rider.id, 'Appeal ' + a.id + ' · ' + OUTCOME_STATUS[out].toLowerCase() + (fx.length ? ' · ' + fx.join(', ') : ''), out === 'reject' ? 'danger' : 'ok');
      AD.log('Decided appeal', a.id, OUTCOME_STATUS[out] + ' · ' + reason + (rider ? ' · ' + rider.id : ''));
      EM.toast('Decision saved · ' + OUTCOME_STATUS[out], { sub: (fx.length ? fx.join(' · ') + ' · ' : '') + 'rider notified' });
      EM.push({ title: 'Appeal update' + (a.order ? ' · ' + a.order : ''), body: text, iconName: 'scale', time: EM.nowHM(), href: rider ? '/riders/' + rider.id : null });
      setNote('');
    };
    const facts = [['Rider', rider ? rider.name + ' (' + rider.id + ')' : '—', rider ? AP.vehName(rider.vehicle) + ' · ' + rider.plate : '', rider ? '/riders/' + rider.id : null]].concat(a.facts || []);
    return html`<div class="col gap-24">
      <section class="card col gap-16" aria-labelledby="ap-h">
        <div class="col gap-8"><h2 class="h2" id="ap-h">${a.order ? a.order + ' · ' : ''}${a.type}</h2>
          <div class="row gap-8 wrap"><${EM.Pill} tone=${statusTone(a.status)}>${a.status}${open ? ' · ' + due : ''}</${EM.Pill}>${a.suggestion && open ? h(EM.Pill, { tone: 'info' }, 'System suggestion: ' + a.suggestion) : null}<span class="tiny muted">${a.id} · filed ${fmt.dayShort(a.filed[0])}, ${a.filed[1]}</span></div></div>
        <div class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:12px">
          ${facts.map((f, i) => html`<div key=${i} class="row-t gap-10" style="background:var(--paper-alt);border-radius:12px;padding:12px 14px">
            ${i === 0 && rider ? h(EM.Avatar, { name: rider.name, size: 30 }) : null}
            <div class="col gap-2" style="min-width:0"><span class="tiny muted strong">${f[0]}</span>${f[3] ? html`<a class="strong small" style="color:var(--ink)" href=${'#' + f[3]}>${f[1]}</a>` : f[0] === 'Order' && f[1] !== '—' && AD.order(f[1]) ? html`<a class="ref small" href=${'#/orders/' + f[1]}>${f[1]}</a>` : html`<b class="small">${f[1]}</b>`}${f[2] && html`<span class="tiny muted">${f[2]}</span>`}</div></div>`)}
        </div>
        ${a.statement && html`<div class="col gap-6"><span class="label">Rider statement</span><blockquote class="small" style="margin:0;background:var(--paper-alt);border-radius:12px;padding:12px 14px">"${a.statement}"</blockquote></div>`}
        <${Evidence} a=${a} rider=${rider} />
      </section>

      ${open && a.outcomes && a.outcomes.uphold ? html`<section class="card col gap-14" style="gap:14px" aria-labelledby="dec-h">
        <h2 class="h2" id="dec-h">Decision</h2>
        ${a.policy && html`<div class="summary"><span class="tiny muted strong row gap-6">${EM.icon('info', 14)}Policy</span><p class="small">${a.policy.text}</p>
          <ul class="col gap-4" style="margin:0;padding:0;list-style:none">${a.policy.checks.map((c, i) => { const bad = (a.policy.fail || []).includes(i); return html`<li key=${i} class="row gap-6 small"><span class=${bad ? 't-danger' : 't-ok'} style="display:flex">${EM.icon(bad ? 'x' : 'check', 15)}</span>${c}</li>`; })}</ul>
          <span>${h(EM.Pill, { tone: 'info' }, 'System suggestion: ' + a.suggestion)}</span></div>`}
        <fieldset class="col gap-8" style="border:0;padding:0;margin:0"><legend class="label" style="margin-bottom:8px">Outcome</legend>
          ${['uphold', 'partial', 'reject', 'info'].map((k) => html`<label key=${k} class=${'option-card ' + (out === k ? 'on' : '')} style="padding:11px 14px"><input type="radio" name=${'out-' + a.id} checked=${out === k} onChange=${() => pickOut(k)} /><span class="small strong">${a.outcomes[k]}</span></label>`)}
        </fieldset>
        ${out !== 'info' && html`<${EM.Field} label="Reason code"><select class="select" value=${reason} onChange=${(e) => setReason(e.target.value)}>${AP.APPEAL_REASONS.map((r) => html`<option key=${r} value=${r} selected=${r === reason}>${r}</option>`)}</select></${EM.Field}>`}
        <${EM.Field} label="Note" hint=${out === 'reject' && a.suggestion !== 'Reject' ? 'Required: this goes against the system suggestion' : 'Visible to staff only'}><textarea class="textarea" rows="3" placeholder="Visible to staff only" value=${note} onInput=${(e) => setNote(e.target.value)}></textarea></${EM.Field}>
        <div class="col gap-6"><span class="label">Notification to ${rider ? rider.name.split(' ')[0] : 'the rider'}</span><div class="summary" style="gap:4px"><span class="tiny muted">Preview · rider app push and inbox</span><p class="small">${text}</p></div></div>
        <button type="button" class="btn btn-primary btn-block" disabled=${out === 'reject' && a.suggestion !== 'Reject' && !note.trim()} onClick=${confirm}>Confirm decision</button>
        <p class="tiny muted center-t">Rider${a.order ? ' and merchant are' : ' is'} notified · logged to audit</p>
      </section>` : a.decision ? html`<section class="card col gap-12" aria-labelledby="dec-h">
        <div class="card-hd"><h2 class="h2" id="dec-h">Decision</h2>${h(EM.Pill, { tone: statusTone(a.status) }, a.status)}</div>
        <dl class="kv"><dt>Reason</dt><dd>${a.decision.reason}</dd><dt>Decided by</dt><dd>${a.decision.by} · ${fmt.dayShort(a.decision.date)}, ${a.decision.at}</dd>${a.decision.note ? html`<dt>Note</dt><dd>${a.decision.note}</dd>` : null}</dl>
        ${a.decision.message && html`<div class="summary"><span class="tiny muted">Sent to the rider</span><p class="small">${a.decision.message}</p></div>`}
        ${a.status === 'More info requested' && html`<button type="button" class="btn btn-secondary" onClick=${() => { EM.set((st) => { const x = st.appeals.find((y) => y.id === a.id); x.status = 'Open'; x.activity = x.activity.concat([['Rider replied with more evidence', fmt.dayShort(EM.TODAY) + ', ' + EM.nowHM() + ' · rider app']]); }); EM.toast('Appeal back in the queue', { tone: 'info', sub: 'Rider replied with more evidence' }); }}>Mark reply received</button>`}
      </section>` : null}

      <${AP.Card} title="Activity" id="act-h">
        <ol class="col" style="margin:0;padding:0;list-style:none">${a.activity.map((it, i) => html`<li key=${i} class="col gap-2" style="padding:10px 0;border-bottom:1px solid var(--line-soft)"><span class="small strong">${it[0]}</span><span class="tiny muted">${it[1]}</span></li>`)}</ol>
      </${AP.Card}>
    </div>`;
  }

  function Appeals({ query }) {
    const s = EM.useStore();
    const A = s.appeals || [];
    const [filter, setFilter] = useState('open');
    const [q, setQ] = useState('');
    const [sel, setSel] = useState(query.id || null);
    const open = A.filter(AP.appealOpen);
    const F = {
      open: { label: 'All open', f: AP.appealOpen },
      due: { label: 'Due tomorrow', f: (a) => AP.appealOpen(a) && a.due <= TOMORROW },
      strikes: { label: 'Strikes', f: (a) => AP.appealOpen(a) && a.kind === 'strike' },
      account: { label: 'Account', f: (a) => AP.appealOpen(a) && ['suspension', 'deactivation', 'quality'].includes(a.kind) },
      decided: { label: 'Decided', f: (a) => !AP.appealOpen(a) },
    };
    const nm = (a) => { const r = s.riders.find((x) => x.id === a.riderId); return r ? r.name : ''; };
    const ql = q.trim().toLowerCase();
    const list = A.filter((a) => F[filter].f(a) && (!ql || [a.id, a.order, a.type, nm(a)].join(' ').toLowerCase().includes(ql)))
      .sort((x, y) => (filter === 'decided' ? (y.decision ? AP.abs(y.decision.date, y.decision.at) : 0) - (x.decision ? AP.abs(x.decision.date, x.decision.at) : 0) : x.due.localeCompare(y.due) || AP.abs(x.filed[0], x.filed[1]) - AP.abs(y.filed[0], y.filed[1])));
    const cur = A.find((a) => a.id === sel) || list[0] || A[0];
    const exportCols = [['Appeal', (a) => a.id], ['Type', (a) => a.type], ['Order', (a) => a.order || ''], ['Rider', (a) => nm(a)], ['Rider ID', (a) => a.riderId], ['Filed', (a) => a.filed.join(' ')], ['Due', (a) => a.due], ['Status', (a) => a.status], ['Decision by', (a) => (a.decision ? a.decision.by : '')], ['Reason', (a) => (a.decision ? a.decision.reason : '')]];

    return html`<${AD.Shell} active="appeals">
      <${EM.PageHeader} eyebrow="Riders" title="Appeals" sub=${open.length + ' open · decide within 3 working days · ' + open.filter((a) => a.due <= TOMORROW).length + ' due by tomorrow'}
        actions=${html`<button type="button" class="btn btn-secondary" onClick=${() => AP.download('rider-appeals-' + EM.TODAY + '.csv', AP.csv(exportCols, A))}>${EM.icon('download', 16)}Export CSV</button>
          <a class="btn btn-secondary" href="#/riders">All riders ${EM.icon('arrow-right', 16)}</a>`} />
      <div class="row-t wrap gap-24" style="align-items:flex-start">
        <section class="card col gap-12" style="flex:0 1 340px;min-width:280px" aria-labelledby="queue-h">
          <div class="card-hd"><h2 class="h2" id="queue-h">Queue</h2><span class="tiny muted">${filter === 'decided' ? 'Latest first' : 'Oldest due first'}</span></div>
          <div class="row wrap gap-6">${Object.keys(F).map((k) => html`<${EM.Chip} key=${k} sm on=${filter === k} onClick=${() => setFilter(k)}>${F[k].label} ${A.filter(F[k].f).length}</${EM.Chip}>`)}</div>
          ${h(EM.Search, { value: q, onInput: setQ, placeholder: 'Rider, order or appeal ID', sm: true })}
          <ul class="col gap-8" style="margin:0;padding:0;list-style:none">
            ${list.length === 0 && h(EM.Empty, { icon: 'check-check', title: filter === 'decided' ? 'No decided appeals' : 'Queue clear', sub: 'Nothing matches this view.' })}
            ${list.map((a) => { const on = cur && cur.id === a.id; const late = AP.appealOpen(a) && a.due <= TOMORROW; return html`<li key=${a.id}><button type="button" aria-pressed=${on} onClick=${() => setSel(a.id)} class="card col gap-2"
              style=${'width:100%;text-align:left;cursor:pointer;padding:12px 14px;font:inherit;' + (on ? 'border-color:var(--red);background:var(--red-tint)' : '')}>
              <span class="row between gap-8"><b class="small">${a.type}</b>${a.order && html`<span class="tiny strong ref">${a.order}</span>`}</span>
              <span class="small">${nm(a)} · ${a.line}</span>
              <span class="tiny muted">Filed ${fmt.dayShort(a.filed[0])} · ${AP.appealOpen(a) ? html`<span class=${late ? 't-warn strong' : ''}>due ${fmt.dayShort(a.due)}</span>` : html`<span class=${'t-' + statusTone(a.status)}>${a.status}</span>`}</span>
            </button></li>`; })}
          </ul>
        </section>
        <div style="flex:1 1 560px;min-width:0">${cur ? h(Detail, { key: cur.id + ':' + cur.status, a: cur, s, keep: () => setSel(cur.id) }) : null}</div>
      </div>
    </${AD.Shell}>`;
  }

  EM.screen('/riders/appeals', Appeals, { code: 'D04', title: 'Appeals', flow: 'riders' });
})();
