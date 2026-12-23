/* P04 · Promotions — coupons with caps, limits and budgets; create wizard with validation, maker-checker approval,
   pause / resume / end, detail drawer with redemption chart. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const AF = window.AF;
  const fmt = EM.fmt;

  const tone = (st) => ({ Live: 'ok', Scheduled: 'info', Paused: 'warn', 'Pending approval': 'warn', Draft: 'neutral', Ended: 'neutral' }[st] || 'neutral');
  const burn = (p) => (p.budget ? Math.min(100, (p.spent / p.budget) * 100) : 0);
  const whoLabel = (p) => [AF.WHO[p.who], p.vehicles !== 'all' && AF.vehScopeShort(p.vehicles), p.zone !== 'all' && p.zone + ' zone', p.window !== 'any' && AF.WINDOWS[p.window], p.perUser + ' per user' + (p.perPeriod ? ' per ' + p.perPeriod : '')].filter(Boolean).join(' · ');
  const logP = (code, text) => EM.set((st) => { st.promoLog.unshift({ at: 'Today ' + EM.nowHM(), code, text }); });

  /* daily redemptions for the drawer chart (deterministic, sums to the coupon's redemptions inside its window) */
  function series(p) {
    const end = p.status === 'Ended' ? p.to : EM.TODAY;
    const start = p.from || EM.TODAY;
    const n = Math.max(1, Math.min(14, EM.daysBetween(start, end) + 1));
    const days = Array.from({ length: n }, (_, i) => EM.addDays(end, i - n + 1));
    const r = EM.rng(AF.hash(p.code));
    const w = days.map((d) => { const dw = AF.dow(d); return (dw === 0 ? 0.55 : dw === 6 ? 0.75 : 1) * r.float(0.8, 1.2); });
    const total = p.status === 'Live' || p.status === 'Paused' || p.status === 'Ended' ? Math.min(p.redemptions, Math.round(p.redemptions * Math.min(1, n / Math.max(1, EM.daysBetween(start, end) + 1)))) : 0;
    const sw = EM.sum(w); const vals = w.map((x) => Math.round((x / sw) * total));
    if (EM.TODAY === end && p.today != null && n > 1) { const rest = total - p.today; const sw2 = EM.sum(w.slice(0, -1)); w.slice(0, -1).forEach((x, i) => { vals[i] = Math.round((x / sw2) * Math.max(0, rest)); }); vals[n - 1] = p.today; }
    return days.map((d, i) => ({ label: fmt.dateShort(d), value: vals[i] }));
  }

  function Promotions() {
    const s = EM.useStore();
    const list = s.promotions;
    const live = list.filter((p) => p.status === 'Live');
    const pend = list.filter((p) => p.status === 'Pending approval');
    const near = live.filter((p) => burn(p) >= 90);
    const cost = EM.sum(list, (p) => p.spentNov || 0);
    const today = EM.sum(list, (p) => p.today || 0);
    const STAT = ['Live', 'Scheduled', 'Paused', 'Pending approval', 'Draft', 'Ended'];
    const cols = [
      { key: 'code', label: 'Code', render: (p) => html`<div class="col"><span class="ref">${p.code}</span><span class="tiny muted nowrap">by ${p.createdBy}</span></div>` },
      { key: 'type', label: 'Type', render: (p) => html`<span class="nowrap">${AF.PROMO_TYPES[p.type]}</span>` },
      { key: 'value', label: 'Value', sortValue: (p) => p.value, render: (p) => html`<div class="col"><span class="strong">${AF.promoValue(p)}</span>${AF.promoValueSub(p) && html`<span class="tiny muted">${AF.promoValueSub(p)}</span>`}</div>` },
      { key: 'whoLabel', label: 'Limits', render: (p) => html`<span class="small" style="display:inline-block;max-width:230px;white-space:normal">${p.whoLabel}</span>` },
      { key: 'from', label: 'Validity', render: (p) => html`<span class="small nowrap">${AF.promoValidity(p)}</span>` },
      { key: 'spent', label: 'Budget burn', sortValue: (p) => burn(p), render: (p) => (p.budget ? html`<div class="col gap-4" style="min-width:180px">
          <div class="row gap-8">${h(EM.Progress, { value: burn(p), tone: burn(p) >= 100 ? 'neutral' : burn(p) >= 90 ? 'warn' : '', label: 'Budget used' })}<span class="tiny strong tnum" style="min-width:32px;text-align:right">${Math.round(burn(p))}%</span></div>
          <span class="tiny nowrap"><b class="tnum">${fmt.money(p.spent)}</b> <span class="muted">of ${fmt.money(p.budget, { dp: 0 })}</span></span>
          ${p.status === 'Live' && burn(p) >= 90 && html`<span class="tiny t-warn row gap-4">${EM.icon('triangle-alert', 12)}Budget almost spent</span>`}</div>` : html`<span class="small muted">No budget set</span>`) },
      { key: 'redemptions', label: 'Redemptions', num: true, render: (p) => html`<div class="col" style="align-items:flex-end"><span class="tnum">${fmt.num(p.redemptions)}</span>${p.today > 0 && html`<span class="tiny muted">${p.today} today</span>`}</div>` },
      { key: 'status', label: 'Status', render: (p) => h(EM.Pill, { tone: tone(p.status) }, p.status) },
    ];
    return html`<${window.AD.Shell} active="promotions">
      <${EM.PageHeader} eyebrow="Pricing" title="Promotions" sub="Coupons with caps, limits and budgets · every coupon is approved by a second person before it goes live"
        actions=${html`<a class="btn btn-secondary" href="#/pricing/simulator">${EM.icon('calculator', 18)}Test a code</a><button type="button" class="btn btn-primary" onClick=${() => openWizard()}>${EM.icon('plus', 18)}New coupon</button>`} />
      <section aria-label="Promotion figures" class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))">
        <${EM.Kpi} label="Live coupons" value=${live.length} sub=${near.length ? near.length + ' close to its budget' : 'All within budget'} badge=${near.length ? h(EM.Pill, { tone: 'warn' }, near.map((p) => p.code).join(', ')) : null} />
        <${EM.Kpi} label="Pending approval" value=${pend.length} sub=${pend.length ? pend.map((p) => p.code).join(', ') + ' · with ' + (pend[0].approver || 'Kenneth Yeo') : 'Nothing waiting'} />
        <${EM.Kpi} label="Promotion cost, November" value=${fmt.money(cost)} sub="Booked to promotion expense" href="/finance" />
        <${EM.Kpi} label="Redemptions today" value=${fmt.num(today)} sub=${'Since 00:00 · ' + Math.round((today / 1284) * 100) + '% of orders'} />
      </section>
      ${h(EM.DataTable, {
        title: 'Coupons', sub: 'Budgets pause a coupon automatically at 100% · select a coupon for details',
        columns: cols, rows: list, rowKey: 'code', pageSize: 12, onRowClick: (p) => openDrawer(p.code),
        search: { placeholder: 'Search code or limits', keys: ['code', 'whoLabel', 'createdBy'] },
        tabs: { key: 'status', options: [{ value: 'all', label: 'All' }].concat(STAT.map((x) => ({ value: x, label: x }))) },
        filters: [{ key: 'type', label: 'Type', options: [{ value: 'pct', label: 'Percentage' }, { value: 'fixed', label: 'Fixed amount' }, { value: 'addon', label: 'Free add-on' }] }],
        rowClass: (p) => (p.status === 'Live' && burn(p) >= 90 ? 'af-row-hl' : ''),
      })}
      <div class="row-t wrap gap-24">
        <section class="card col gap-12" style="flex:1 1 320px;min-width:0">
          <h2 class="h2">Waiting for approval</h2>
          ${pend.length === 0 && h(EM.Empty, { icon: 'check-check', title: 'Nothing waiting', sub: 'Coupons you submit appear here until they are approved.' })}
          ${pend.map((p) => html`<div key=${p.code} class="col gap-10" style="padding-bottom:12px;border-bottom:1px solid var(--line-soft)">
            <div class="row between gap-8"><button type="button" class="link-btn ref" style="color:var(--ink);font-size:16px" onClick=${() => openDrawer(p.code)}>${p.code}</button>${h(EM.Pill, { tone: 'warn' }, 'Pending approval')}</div>
            <p class="small">${AF.promoValue(p)}${p.cap ? ', cap ' + fmt.money(p.cap) : ''} · budget ${fmt.money(p.budget)} · ${AF.promoValidity(p)}</p>
            <dl class="kv"><dt>Submitted by</dt><dd>${p.submittedBy} · ${p.submittedAt}</dd><dt>Approver</dt><dd>${p.approver} · Pricing analyst</dd><dt>Risk screening</dt><dd>Shared device and card rules on</dd></dl>
            <div class="row gap-8 wrap"><button type="button" class="btn btn-secondary btn-sm" onClick=${() => withdraw(p)}>Withdraw</button><button type="button" class="btn btn-ghost btn-sm" onClick=${() => remind(p)}>${EM.icon('bell-ring', 15)}Send reminder</button>
              <span class="tiny muted" style="align-self:center">You can't approve a coupon you created.</span></div>
          </div>`)}
        </section>
        <section class="card col gap-12" style="flex:1 1 320px;min-width:0">
          <h2 class="h2">Recent changes</h2>
          <ol class="col" style="margin:0;padding:0;list-style:none">${s.promoLog.slice(0, 8).map((e, i) => html`<li key=${i} class="row-t gap-12" style="padding:9px 0;border-bottom:1px solid var(--line-soft)">
            <span class="tiny muted nowrap" style="width:104px;flex:none">${e.at}</span><span class="small"><b>${e.code}</b> ${e.text}</span></li>`)}</ol>
        </section>
      </div>
    </${window.AD.Shell}>`;
  }

  /* ---------------- actions ---------------- */
  const upd = (code, fn) => EM.set((st) => { fn(st.promotions.find((p) => p.code === code)); });
  async function withdraw(p) {
    if (!(await EM.confirm({ title: 'Withdraw ' + p.code + '?', message: 'It goes back to draft. ' + (p.approver || 'The approver') + ' is told it was withdrawn.', confirmLabel: 'Withdraw' }))) return;
    upd(p.code, (x) => { x.status = 'Draft'; x.submittedAt = null; });
    logP(p.code, 'withdrawn from approval by ' + AF.ME); AF.log('Withdrew coupon from approval', p.code);
    EM.toast(p.code + ' is back in draft', { tone: 'info' });
  }
  function remind(p) { EM.toast('Reminder sent to ' + (p.approver || 'Kenneth Yeo'), { tone: 'info', sub: p.code }); AF.queueApproval({ ms: 3000, run: () => AF.approvePromo(p.code) }); }
  async function pause(p) {
    const why = await EM.confirm({ title: 'Pause ' + p.code + '?', message: 'Customers see "This code is not available right now". Redemptions already made are kept.', input: { label: 'Reason', placeholder: 'e.g. Unusual repeat use from shared devices' }, confirmLabel: 'Pause coupon' });
    if (why === false) return;
    upd(p.code, (x) => { x.status = 'Paused'; x.pausedNote = 'Paused by ' + AF.ME + ' today ' + EM.nowHM() + ' · ' + why.trim(); });
    logP(p.code, 'paused by ' + AF.ME + ' · ' + why.trim()); AF.log('Paused coupon', p.code, why.trim());
    EM.toast(p.code + ' paused', { tone: 'info' });
  }
  function resume(p) {
    const st = p.from > EM.TODAY ? 'Scheduled' : p.to < EM.TODAY ? 'Ended' : 'Live';
    upd(p.code, (x) => { x.status = st; x.pausedNote = null; });
    logP(p.code, 'resumed by ' + AF.ME); AF.log('Resumed coupon', p.code, st);
    EM.toast(p.code + (st === 'Live' ? ' is live again' : ' is ' + st.toLowerCase()));
  }
  async function end(p) {
    if (!(await EM.confirm({ title: 'End ' + p.code + ' now?', message: 'The code stops working straight away and cannot be restarted. Spent so far: ' + fmt.money(p.spent) + '.', confirmLabel: 'End coupon', danger: true }))) return;
    upd(p.code, (x) => { x.status = 'Ended'; x.endNote = 'Ended early by ' + AF.ME + ' today ' + EM.nowHM(); x.to = EM.TODAY < x.to ? EM.TODAY : x.to; });
    logP(p.code, 'ended early by ' + AF.ME); AF.log('Ended coupon', p.code, 'Spent ' + fmt.money(p.spent));
    EM.toast(p.code + ' ended', { tone: 'info' });
  }
  async function topUp(p) {
    const v = await EM.confirm({ title: 'Increase the budget for ' + p.code, message: 'Current budget ' + fmt.money(p.budget) + ', ' + fmt.money(p.spent) + ' spent. The new budget needs ' + (p.approver || 'Kenneth Yeo') + "'s approval above S$20,000.", input: { label: 'New total budget (S$)', value: String(p.budget + 2000) }, confirmLabel: 'Update budget' });
    if (v === false) return;
    const n = Number(String(v).replace(/[^0-9.]/g, ''));
    if (!(n > p.budget) || n > 100000) { EM.toast('Enter an amount above ' + fmt.money(p.budget) + ' and up to S$100,000', { tone: 'warn' }); return; }
    upd(p.code, (x) => { x.budget = n; });
    logP(p.code, 'budget raised to ' + fmt.money(n) + ' by ' + AF.ME); AF.log('Raised coupon budget', p.code, fmt.money(p.budget) + ' → ' + fmt.money(n));
    EM.toast('Budget updated', { sub: p.code + ' · ' + fmt.money(n) });
  }
  async function del(p, close) {
    if (!(await EM.confirm({ title: 'Delete draft ' + p.code + '?', confirmLabel: 'Delete', danger: true }))) return;
    EM.set((st) => { st.promotions = st.promotions.filter((x) => x.code !== p.code); });
    AF.log('Deleted coupon draft', p.code); EM.toast('Draft deleted', { tone: 'info' }); close && close();
  }
  function duplicate(p, close) {
    const s = EM.state(); let code = p.code.replace(/\d+$/, '') + '2'; let i = 2; while (s.promotions.some((x) => x.code === code)) code = p.code.replace(/\d+$/, '') + ++i;
    const c = Object.assign(EM.clone(p), { code, status: 'Draft', spent: 0, spentNov: 0, redemptions: 0, today: 0, from: null, to: null, createdBy: AF.ME, created: EM.TODAY, approvedBy: null, endNote: null, pausedNote: null });
    EM.set((st) => { st.promotions.unshift(c); });
    logP(code, 'drafted from ' + p.code + ' by ' + AF.ME); AF.log('Duplicated coupon', p.code, 'New draft ' + code);
    close && close(); openWizard(c);
  }

  /* ---------------- drawer ---------------- */
  function openDrawer(code) { EM.drawer({ title: code, sub: 'Coupon details', size: 'lg', render: (close) => h(PromoDrawer, { code, close }) }); }
  function PromoDrawer({ code, close }) {
    const s = EM.useStore();
    const p = s.promotions.find((x) => x.code === code);
    if (!p) return html`<div class="modal-bd">${h(EM.Empty, { icon: 'ticket-x', title: 'Coupon removed' })}</div>`;
    const data = series(p);
    const btn = (label, fn, kind, icon) => html`<button type="button" class=${'btn btn-sm ' + (kind || 'btn-secondary')} onClick=${fn}>${icon && EM.icon(icon, 15)}${label}</button>`;
    return html`<div class="modal-bd col gap-20">
      <div class="row between gap-12 wrap"><div class="row gap-12"><span class="ref" style="font-size:24px">${p.code}</span>${h(EM.Pill, { tone: tone(p.status) }, p.status)}</div>
        <button type="button" class="btn btn-ghost btn-sm" onClick=${() => AF.copy(p.code, p.code + ' copied')}>${EM.icon('copy', 15)}Copy code</button></div>
      ${p.pausedNote && p.status === 'Paused' && html`<${EM.Note} tone="warn">${p.pausedNote}</${EM.Note}>`}
      ${p.endNote && p.status === 'Ended' && html`<${EM.Note} tone="neutral">${p.endNote}</${EM.Note}>`}
      <div class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr))">
        <div class="kpi"><span class="kl">Offer</span><span class="kpi-n" style="font-size:22px">${AF.promoValue(p)}</span><span class="ks">${AF.promoValueSub(p) || AF.PROMO_TYPES[p.type]}</span></div>
        <div class="kpi"><span class="kl">Redemptions</span><span class="kpi-n" style="font-size:22px">${fmt.num(p.redemptions)}</span><span class="ks">${p.today || 0} today</span></div>
        <div class="kpi"><span class="kl">Spent</span><span class="kpi-n" style="font-size:22px">${fmt.money(p.spent, { dp: 0 })}</span><span class="ks">${p.budget ? 'of ' + fmt.money(p.budget, { dp: 0 }) + ' budget' : 'No budget set'}</span></div>
      </div>
      ${p.budget ? html`<div class="col gap-6">${h(EM.Progress, { value: burn(p), tone: burn(p) >= 90 ? 'warn' : '' })}<span class="tiny muted">${Math.round(burn(p))}% used · ${fmt.money(Math.max(0, p.budget - p.spent))} left · pauses automatically at 100%</span></div>` : null}
      <div class="col gap-8"><div class="row between"><h3 class="h3">Redemptions per day</h3><span class="tiny muted">${data.length > 1 ? data[0].label + ' – ' + data[data.length - 1].label : ''}</span></div>
        ${EM.sum(data, (x) => x.value) > 0 ? h(EM.BarChart, { data, height: 180, valueLabel: 'max', ariaLabel: 'Redemptions per day for ' + p.code }) : h(EM.Empty, { icon: 'chart-column', title: 'No redemptions yet', sub: p.status === 'Scheduled' ? 'Starts ' + fmt.date(p.from) : 'The chart fills in once the coupon is live.' })}</div>
      <dl class="kv">
        <dt>Who can use it</dt><dd>${AF.WHO[p.who]}</dd><dt>Vehicles</dt><dd>${AF.vehScopeLabel(p.vehicles)}</dd><dt>Zones</dt><dd>${p.zone === 'all' ? 'All zones' : p.zone}</dd>
        <dt>Time window</dt><dd>${AF.WINDOWS[p.window]}</dd><dt>Per-user limit</dt><dd>${p.perUser}${p.perPeriod ? ' per ' + p.perPeriod : ''}</dd><dt>Minimum spend</dt><dd>${p.minSpend ? fmt.money(p.minSpend) : 'None'}</dd>
        <dt>Valid</dt><dd>${p.from ? fmt.date(p.from) + ' to ' + fmt.date(p.to) : 'Not set'}</dd><dt>Created</dt><dd>${p.createdBy} · ${fmt.dateMed(p.created)}</dd>
        <dt>Approved by</dt><dd>${p.approvedBy || (p.status === 'Pending approval' ? 'Waiting for ' + p.approver : '—')}</dd><dt>November cost</dt><dd>${fmt.money(p.spentNov || 0)}</dd>
      </dl>
    </div>
    <div class="modal-ft" style="justify-content:flex-start">
      ${p.status === 'Live' && html`${btn('Pause', () => pause(p), 'btn-dark', 'pause')}${btn('Increase budget', () => topUp(p), 'btn-secondary', 'circle-dollar-sign')}${btn('End now', () => end(p), 'btn-danger')}`}
      ${p.status === 'Paused' && html`${btn('Resume', () => resume(p), 'btn-primary', 'play')}${btn('End now', () => end(p), 'btn-danger')}`}
      ${p.status === 'Scheduled' && html`${btn('Pause', () => pause(p), 'btn-secondary', 'pause')}${btn('Cancel coupon', () => end(p), 'btn-danger')}`}
      ${p.status === 'Pending approval' && html`${btn('Withdraw', () => withdraw(p))}${btn('Send reminder', () => remind(p), 'btn-secondary', 'bell-ring')}`}
      ${p.status === 'Draft' && html`${btn('Edit and submit', () => { close(); openWizard(p); }, 'btn-primary', 'pencil')}${btn('Delete', () => del(p, close), 'btn-danger')}`}
      ${p.status === 'Ended' && btn('Duplicate as draft', () => duplicate(p, close), 'btn-secondary', 'copy-plus')}
    </div>`;
  }

  /* ---------------- create / edit wizard ---------------- */
  function openWizard(existing) { EM.modal({ title: existing ? 'Edit ' + existing.code : 'New coupon', sub: 'Going live needs approval by Kenneth Yeo (Pricing)', size: 'lg', render: (close) => h(Wizard, { existing, close }) }); }
  function Wizard({ existing, close }) {
    const s = EM.useStore();
    const e0 = existing || {};
    const [step, setStep] = useState(1);
    const [tried, setTried] = useState({});
    const [f, setF] = useState({
      code: e0.code || '', type: e0.type || 'pct', value: e0.type === 'addon' ? '' : e0.value != null ? String(e0.value) : '12', addon: e0.addon || 'helper', cap: e0.cap != null ? String(e0.cap) : '20', minSpend: e0.minSpend != null ? String(e0.minSpend) : '50',
      vehicles: e0.vehicles || 'trucks', zone: e0.zone || 'all', window: e0.window || 'any', who: e0.who || 'all', perUser: String(e0.perUser || 2), budget: e0.budget != null ? String(e0.budget) : '10000',
      from: e0.from || EM.TODAY, to: e0.to || '2026-11-30',
    });
    const set = (k) => (ev) => setF(Object.assign({}, f, { [k]: ev.target.value }));
    const num = (x) => Number(x);
    const code = f.code.trim().toUpperCase();
    const taken = s.promotions.some((p) => p.code === code && p.code !== e0.code);
    const err = {
      code: !code ? 'Enter a code' : !/^[A-Z0-9]{4,16}$/.test(code) ? '4–16 letters or digits, no spaces' : taken ? code + ' already exists' : null,
      value: f.type === 'addon' ? null : f.value === '' || isNaN(num(f.value)) ? 'Enter a value' : f.type === 'pct' && (num(f.value) < 1 || num(f.value) > 50) ? 'Between 1% and 50%' : f.type === 'fixed' && (num(f.value) < 1 || num(f.value) > 100) ? 'Between S$1 and S$100' : null,
      cap: f.type !== 'pct' ? null : f.cap === '' || isNaN(num(f.cap)) || num(f.cap) <= 0 || num(f.cap) > 100 ? 'A cap between S$1 and S$100 is required' : null,
      minSpend: f.minSpend !== '' && (isNaN(num(f.minSpend)) || num(f.minSpend) < 0 || num(f.minSpend) > 1000) ? 'Between S$0 and S$1,000' : f.type === 'fixed' && num(f.minSpend) > 0 && num(f.value) >= num(f.minSpend) ? 'Must be more than the discount' : null,
      perUser: !/^\d+$/.test(f.perUser) || num(f.perUser) < 1 || num(f.perUser) > 20 ? 'Whole number from 1 to 20' : null,
      budget: f.budget === '' || isNaN(num(f.budget)) || num(f.budget) < 100 || num(f.budget) > 100000 ? 'Between S$100 and S$100,000' : null,
      from: !f.from ? 'Choose a start date' : f.from < EM.TODAY ? 'Today or later' : null,
      to: !f.to ? 'Choose an end date' : f.from && f.to < f.from ? 'On or after the start date' : f.from && EM.daysBetween(f.from, f.to) > 366 ? 'At most 12 months' : null,
    };
    const STEP_KEYS = { 1: ['code', 'value', 'cap', 'minSpend'], 2: ['perUser'], 3: ['budget', 'from', 'to'] };
    const stepOk = (n) => STEP_KEYS[n].every((k) => !err[k]);
    const e = (k) => (tried[step] || tried.all ? err[k] : null);
    const build = (status) => {
      const p = Object.assign({}, e0, {
        code, type: f.type, value: f.type === 'addon' ? AF.ADDON_PRICE[f.addon] : num(f.value), addon: f.type === 'addon' ? f.addon : undefined, cap: f.type === 'pct' ? num(f.cap) : undefined, minSpend: num(f.minSpend || 0),
        vehicles: f.vehicles, zone: f.zone, window: f.window, who: f.who, perUser: num(f.perUser), perPeriod: undefined, budget: num(f.budget), from: f.from, to: f.to, status,
        spent: e0.spent || 0, spentNov: e0.spentNov || 0, redemptions: e0.redemptions || 0, today: e0.today || 0, createdBy: e0.createdBy || AF.ME, created: e0.created || EM.TODAY,
      });
      p.whoLabel = whoLabel(p);
      if (status === 'Pending approval') { p.submittedBy = AF.ME; p.submittedAt = 'Today, ' + EM.nowHM(); p.approver = 'Kenneth Yeo'; }
      return p;
    };
    const commit = (p) => EM.set((st) => { const i = st.promotions.findIndex((x) => x.code === (e0.code || p.code)); if (i >= 0) st.promotions[i] = p; else st.promotions.unshift(p); });
    const saveDraft = () => {
      setTried({ all: true }); if (err.code) { setStep(1); return; }
      const p = build('Draft'); commit(p);
      logP(p.code, (existing ? 'draft updated by ' : 'drafted by ') + AF.ME); AF.log(existing ? 'Updated coupon draft' : 'Created coupon draft', p.code, AF.promoValue(p));
      EM.toast(p.code + ' saved as draft', { tone: 'info' }); close();
    };
    const submit = () => {
      setTried({ all: true });
      const bad = [1, 2, 3].find((n) => !stepOk(n)); if (bad) { setStep(bad); return; }
      const p = build('Pending approval'); commit(p);
      logP(p.code, 'submitted for approval by ' + AF.ME); AF.log('Submitted coupon for approval', p.code, AF.promoValue(p) + ' · budget ' + fmt.money(p.budget) + ' · ' + AF.promoValidity(p));
      EM.toast(p.code + ' sent to Kenneth Yeo', { sub: 'Pricing approval needed before it goes live' });
      AF.queueApproval({ ms: 4500, run: () => AF.approvePromo(p.code) });
      close();
    };
    const next = () => { setTried(Object.assign({}, tried, { [step]: true })); if (stepOk(step)) setStep(step + 1); };
    const preview = build('Draft');
    return html`<div class="modal-bd col gap-16">
      <div class="col gap-6"><${EM.Steps} n=${3} i=${step} /><span class="tiny muted">Step ${step} of 3 · ${['Offer', 'Who and where', 'Budget and dates'][step - 1]}</span></div>
      ${step === 1 && html`<div class="col gap-16">
        <${EM.Field} label="Code" required error=${e('code')} hint="Customers type this at checkout"><input class=${'input ' + (e('code') ? 'invalid' : '')} style="text-transform:uppercase;font-family:var(--sora);font-weight:600" placeholder="e.g. CNY2027" value=${f.code} onInput=${set('code')} autoFocus /></${EM.Field}>
        <div class="col gap-6"><span class="label">Type</span>${h(EM.Tabs, { kind: 'ink', value: f.type, onChange: (x) => setF(Object.assign({}, f, { type: x, value: x === 'fixed' ? '10' : x === 'pct' ? '12' : '' })), tabs: [{ id: 'fixed', label: 'Fixed amount' }, { id: 'pct', label: 'Percentage' }, { id: 'addon', label: 'Free add-on' }] })}</div>
        <div class="g-2">
          ${f.type === 'addon' ? html`<${EM.Field} label="Add-on"><select class="select" value=${f.addon} onChange=${set('addon')}><option value="helper">Free helper (S$30.00)</option><option value="door">Free door-to-door (S$15.00)</option><option value="tailgate">Free tailgate lift (S$25.00)</option></select></${EM.Field}>`
            : html`<${EM.Field} label=${f.type === 'pct' ? 'Value (%)' : 'Value (S$)'} error=${e('value')}><input class=${'input ' + (e('value') ? 'invalid' : '')} inputmode="decimal" value=${f.value} onInput=${set('value')} /></${EM.Field}>`}
          ${f.type === 'pct' && html`<${EM.Field} label="Cap (S$)" error=${e('cap')}><input class=${'input ' + (e('cap') ? 'invalid' : '')} inputmode="decimal" value=${f.cap} onInput=${set('cap')} /></${EM.Field}>`}
          <${EM.Field} label="Minimum spend (S$)" error=${e('minSpend')}><input class=${'input ' + (e('minSpend') ? 'invalid' : '')} inputmode="decimal" value=${f.minSpend} onInput=${set('minSpend')} /></${EM.Field}>
        </div></div>`}
      ${step === 2 && html`<div class="col gap-16">
        <div class="g-2">
          <${EM.Field} label="Vehicles"><select class="select" value=${f.vehicles} onChange=${set('vehicles')}>${AF.VEH_SCOPES.concat([{ id: 'moto', label: 'Motorcycle' }, { id: 'car', label: 'Car' }]).map((x) => html`<option value=${x.id}>${x.label}</option>`)}</select></${EM.Field}>
          <${EM.Field} label="Zones"><select class="select" value=${f.zone} onChange=${set('zone')}><option value="all">All zones</option>${['Central', 'East', 'North-East', 'North', 'West'].map((z) => html`<option value=${z}>${z}</option>`)}</select></${EM.Field}>
          <${EM.Field} label="Time window"><select class="select" value=${f.window} onChange=${set('window')}>${Object.keys(AF.WINDOWS).map((k) => html`<option value=${k}>${AF.WINDOWS[k]}</option>`)}</select></${EM.Field}>
          <${EM.Field} label="Per-user limit" error=${e('perUser')}><input class=${'input ' + (e('perUser') ? 'invalid' : '')} inputmode="numeric" value=${f.perUser} onInput=${set('perUser')} /></${EM.Field}>
        </div>
        <fieldset class="col gap-8" style="border:0;padding:0;margin:0"><legend class="label" style="margin-bottom:8px">Who can use it</legend>
          ${Object.keys(AF.WHO).map((k) => html`<label key=${k} class="check-row small"><input type="radio" name="cp-who" checked=${f.who === k} onChange=${() => setF(Object.assign({}, f, { who: k }))} />${AF.WHO[k]}</label>`)}</fieldset>
        <span class="tiny muted">Coupons on new accounts are screened by risk rules for shared devices and cards.</span></div>`}
      ${step === 3 && html`<div class="col gap-16">
        <${EM.Field} label="Total budget (S$)" error=${e('budget')} hint="The coupon pauses automatically when the budget is used"><input class=${'input ' + (e('budget') ? 'invalid' : '')} inputmode="decimal" value=${f.budget} onInput=${set('budget')} /></${EM.Field}>
        <div class="g-2">
          <${EM.Field} label="Valid from" error=${e('from')}><input class=${'input ' + (e('from') ? 'invalid' : '')} type="date" min=${EM.TODAY} value=${f.from} onInput=${set('from')} /></${EM.Field}>
          <${EM.Field} label="Valid to" error=${e('to')}><input class=${'input ' + (e('to') ? 'invalid' : '')} type="date" min=${f.from || EM.TODAY} value=${f.to} onInput=${set('to')} /></${EM.Field}>
        </div>
        <div class="summary"><div class="srow"><span>Code</span><span class="ref">${code || '—'}</span></div><div class="srow"><span>Offer</span><span>${AF.promoValue(preview)}${AF.promoValueSub(preview) ? ' · ' + AF.promoValueSub(preview) : ''}</span></div>
          <div class="srow"><span>Limits</span><span>${preview.whoLabel}</span></div><div class="srow"><span>Valid</span><span>${f.from && f.to && f.to >= f.from ? AF.promoValidity(preview) : '—'}</span></div>
          <div class="srow"><span>Starts as</span><span>${f.from && f.from <= EM.TODAY ? 'Live once approved' : 'Scheduled once approved'}</span></div></div>
        <${EM.Note} tone="info">Going live needs approval by Pricing (Kenneth Yeo). You can't approve a coupon you created.</${EM.Note}></div>`}
    </div>
    <div class="modal-ft">
      ${step > 1 ? html`<button type="button" class="btn btn-ghost" onClick=${() => setStep(step - 1)}>Back</button>` : html`<button type="button" class="btn btn-ghost" onClick=${() => close()}>Cancel</button>`}
      <span class="grow"></span>
      <button type="button" class="btn btn-secondary" onClick=${saveDraft}>Save draft</button>
      ${step < 3 ? html`<button type="button" class="btn btn-dark" onClick=${next}>Next</button>` : html`<button type="button" class="btn btn-primary" onClick=${submit}>${EM.icon('send', 16)}Submit for approval</button>`}
    </div>`;
  }

  EM.screen('/pricing/promotions', Promotions, { code: 'P04', title: 'Promotions', flow: 'merchants' });
})();
