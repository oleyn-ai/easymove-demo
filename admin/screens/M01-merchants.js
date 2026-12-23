/* M01 · Merchants — business accounts: KPIs, filters and saved views, credit usage, add merchant (UEN validated). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const AD = window.AD;
  const AP = window.AP;
  const fmt = EM.fmt;

  const statusView = (m) => {
    if (m.status === 'On hold') return { label: 'Credit hold', tone: 'danger', sub: AP.creditPct(m) > 100 ? 'Over limit · invoice overdue' : 'Invoice 40 days overdue' };
    if (m.status === 'Suspended') return { label: 'Suspended', tone: 'danger', sub: 'Bookings blocked' };
    return AP.verification(m);
  };
  const near = (m) => m.creditLimit > 0 && AP.creditPct(m) >= 90;

  function CreditCell({ m }) {
    if (!(m.creditLimit > 0)) return html`<span class="small muted nowrap">${m.terms === 'Prepaid' ? 'Prepaid · no credit' : 'No credit'}</span>`;
    const p = AP.creditPct(m);
    return html`<div class="col gap-4" style="min-width:210px;align-items:flex-end">
      <span class="small nowrap tnum"><b>${fmt.money(m.creditUsed)}</b> <span class="muted">/ ${fmt.money(m.creditLimit)} · ${p}%</span></span>
      <div style="width:100%">${h(EM.Progress, { value: Math.min(100, p), tone: p > 100 ? 'danger' : p >= 90 ? 'warn' : undefined, thin: true, label: 'Credit used' })}</div>
      ${m.status === 'On hold' ? html`<span class="tiny t-danger strong">Invoice 40 days overdue</span>` : null}
    </div>`;
  }

  function Merchants({ query }) {
    const s = EM.useStore();
    const M = s.merchants;
    const [q, setQ] = useState(query.q || '');
    const [plan, setPlan] = useState('');
    const [status, setStatus] = useState(query.status || '');
    const [terms, setTerms] = useState('');
    const [ind, setInd] = useState('');
    const [zone, setZone] = useState('');
    const [view, setView] = useState('all');
    const VIEWS = {
      all: { label: 'All accounts', f: () => true },
      review: { label: 'Needs review', f: (m) => m.status === 'Pending KYC' },
      near: { label: 'Near credit limit', f: near },
      hold: { label: 'On credit hold', f: (m) => m.status === 'On hold' },
      prepaid: { label: 'Prepaid or card', f: (m) => m.terms === 'Prepaid' },
      mine: { label: 'Managed by Grace Lim', f: (m) => m.accountManager === 'Grace Lim' },
    };
    const ql = q.trim().toLowerCase();
    const rows = M.filter((m) => VIEWS[view].f(m) && (!ql || [m.name, m.uen, m.contact, m.id, m.email].join(' ').toLowerCase().includes(ql))
      && (!plan || m.plan === plan) && (!status || m.status === status) && (!terms || m.terms === terms) && (!ind || m.industry === ind) && (!zone || m.zone === zone));
    const reset = () => { setQ(''); setPlan(''); setStatus(''); setTerms(''); setInd(''); setZone(''); setView('all'); };
    const dirty = q || plan || status || terms || ind || zone || view !== 'all';
    const pendingKyc = M.filter((m) => m.status === 'Pending KYC');
    const oldestKyc = pendingKyc.length ? Math.max(...pendingKyc.map((m) => EM.daysBetween(m.since, EM.TODAY))) : 0;
    const credit = M.filter((m) => m.creditLimit > 0);
    const outstanding = EM.sum(credit, (m) => m.creditUsed);
    const gmv = EM.sum(M, (m) => m.gmvMTD);
    const holds = M.filter((m) => m.status === 'On hold').length;
    const on = (v) => (view === v ? 'border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)' : '');
    const toView = (v) => setView(view === v ? 'all' : v);

    const cols = [
      { key: 'name', label: 'Merchant', render: (m) => html`<div class="col gap-2"><a class="strong" style=${m.id === 'M-1042' ? '' : 'color:var(--ink)'} href=${'#/merchants/' + m.id}>${m.name}</a><span class="sub nowrap">UEN ${m.uen}</span></div>` },
      { key: 'status', label: 'Verification', sortValue: (m) => ['Pending KYC', 'On hold', 'Suspended', 'Active'].indexOf(m.status), render: (m) => { const v = statusView(m); return html`<div class="col gap-2" style="align-items:flex-start"><div class="row gap-4 wrap"><${EM.Pill} tone=${v.tone}>${v.label}</${EM.Pill}>${near(m) && m.status === 'Active' ? h(EM.Pill, { tone: 'warn' }, 'Near limit') : null}</div>${v.sub && m.status !== 'On hold' ? html`<span class="sub nowrap">${v.sub}</span>` : null}</div>`; } },
      { key: 'creditUsed', label: 'Credit used / limit', num: true, sortValue: (m) => (m.creditLimit > 0 ? m.creditUsed / m.creditLimit : -1), render: (m) => h(CreditCell, { m }) },
      { key: 'gmvMTD', label: 'Month to date', num: true, render: (m) => html`<div class="col gap-2" style="align-items:flex-end"><b class="nowrap">${fmt.plural(m.ordersMTD, 'order')}</b><span class="sub">${fmt.money(m.gmvMTD)}</span></div>` },
      { key: 'plan', label: 'Segment', render: (m) => html`<div class="col gap-2"><span>${m.plan}</span><span class="sub nowrap">${m.industry}</span></div>` },
      { key: 'accountManager', label: 'Account manager', render: (m) => (m.accountManager && m.accountManager !== '—' ? html`<span class="row gap-8 nowrap"><${EM.Avatar} name=${m.accountManager} size=${26} />${m.accountManager}</span>` : html`<span class="muted">Unassigned</span>`) },
      { key: 'last', label: 'Last order', sortValue: (m) => AP.lastOrder(m).sort, render: (m) => html`<span class="nowrap">${AP.lastOrder(m).label}</span>` },
    ];
    const exportCols = [['Merchant ID', (m) => m.id], ['Name', (m) => m.name], ['UEN', (m) => m.uen], ['Status', (m) => m.status], ['Plan', (m) => m.plan], ['Industry', (m) => m.industry], ['Terms', (m) => m.terms], ['Credit limit', (m) => m.creditLimit], ['Credit used', (m) => m.creditUsed], ['Orders MTD', (m) => m.ordersMTD], ['GMV MTD', (m) => m.gmvMTD], ['On-time %', (m) => m.onTime], ['Contact', (m) => m.contact], ['Email', (m) => m.email], ['Phone', (m) => m.phone], ['Account manager', (m) => m.accountManager], ['Customer since', (m) => m.since]];
    const bulkAssign = (sel, clear) => EM.modal({ title: 'Assign account manager', sub: fmt.plural(sel.length, 'merchant'), size: 'sm', render: (close) => h(AssignAM, { sel, close, clear }) });

    return html`<${AD.Shell} active="merchants">
      <${EM.PageHeader} eyebrow="Merchants" title="Merchants" sub=${fmt.num(M.length) + ' business accounts · ' + pendingKyc.length + ' waiting for verification · ' + holds + ' on credit hold'}
        actions=${html`
          <button type="button" class="btn btn-secondary" onClick=${() => AP.download('merchants-' + EM.TODAY + '.csv', AP.csv(exportCols, rows))}>${EM.icon('download', 16)}Export CSV</button>
          <button type="button" class="btn btn-primary" onClick=${() => EM.modal({ title: 'Add a business account', sub: 'The account starts as Pending KYC until ACRA and director checks pass.', size: 'lg', render: (close) => h(AddMerchant, { close }) })}>${EM.icon('plus', 16)}Add merchant</button>`} />

      <section aria-label="Key figures" class="g-auto" style="grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))">
        <${EM.Kpi} label="Business accounts" value=${fmt.num(M.length)} sub=${M.filter((m) => m.status === 'Active').length + ' active · ' + M.filter((m) => EM.daysBetween(m.since, EM.TODAY) <= 31).length + ' opened in the last 30 days'} onClick=${() => toView('all')} />
        <${EM.Kpi} label="Pending verification" value=${pendingKyc.length} badge=${pendingKyc.length ? h(EM.Pill, { tone: 'warn' }, 'Oldest ' + oldestKyc + ' d') : null} sub="UEN and ACRA checks waiting for review" onClick=${() => toView('review')} style=${on('review')} />
        <${EM.Kpi} label="GMV, month to date" value=${fmt.money(gmv, { dp: 0 })} sub=${'1–10 Nov · ' + fmt.num(EM.sum(M, (m) => m.ordersMTD)) + ' business deliveries'} />
        <${EM.Kpi} label="Credit outstanding" value=${fmt.money(outstanding)} sub=${'Billed and unbilled · ' + credit.length + ' credit accounts'} href="/finance/invoices" />
        <${EM.Kpi} label="On credit hold" value=${holds} badge=${holds ? h(EM.Pill, { tone: 'danger' }, '30+ days') : null} sub="Credit bookings blocked until paid" onClick=${() => toView('hold')} style=${on('hold')} />
      </section>

      <${AP.FilterCard} onReset=${reset} resetOn=${!!dirty} view=${view} onView=${setView} views=${Object.keys(VIEWS).map((id) => ({ id, label: VIEWS[id].label, count: M.filter(VIEWS[id].f).length }))}>
        <${AP.FSearch} label="Search merchants" value=${q} onInput=${setQ} placeholder="Name, UEN or contact person" />
        <${AP.FSel} label="Segment" value=${plan} onChange=${setPlan} all="All segments" options=${['Enterprise', 'Business', 'Starter']} />
        <${AP.FSel} label="Status" value=${status} onChange=${setStatus} all="All statuses" options=${['Active', 'Pending KYC', 'On hold', 'Suspended']} />
        <${AP.FSel} label="Payment terms" value=${terms} onChange=${setTerms} all="All terms" options=${['Prepaid', 'Net 15', 'Net 30', 'Net 45']} />
        <${AP.FSel} label="Industry" value=${ind} onChange=${setInd} all="All industries" options=${Array.from(new Set(M.map((m) => m.industry))).sort()} />
        <${AP.FSel} label="Zone" value=${zone} onChange=${setZone} all="All zones" options=${['Central', 'East', 'North-East', 'North', 'West']} />
      </${AP.FilterCard}>

      <style>.merch-t .table th,.merch-t .table td{padding-left:9px;padding-right:9px}</style>
      <div class="merch-t"><${EM.DataTable} title="Business accounts" sub=${'Month-to-date volume to ' + EM.nowHM() + ' today · ' + fmt.num(rows.length) + ' shown'} columns=${cols} rows=${rows} pageSize=${10}
        initialSort=${{ key: 'last', dir: 'desc' }} selectable onRowClick=${(m) => EM.go('/merchants/' + m.id)}
        bulkActions=${[
          { label: 'Assign manager', icon: 'user-check', onClick: bulkAssign },
          { label: 'Export CSV', icon: 'download', onClick: (sel, clear) => { AP.download('merchants-selected.csv', AP.csv(exportCols, sel)); clear(); } },
        ]} /></div>
    </${AD.Shell}>`;
  }

  function AssignAM({ sel, close, clear }) {
    const s = EM.state();
    const [am, setAm] = useState('');
    const opts = s.staff.filter((x) => x.status === 'Active' && /Operations|Commercial|Finance/.test(x.team));
    return html`<div class="modal-bd col gap-12"><${EM.Field} label="Account manager" required><select class="select" value=${am} onChange=${(e) => setAm(e.target.value)}><option value="">Choose a person</option>${opts.map((x) => html`<option value=${x.name}>${x.name} · ${x.role}</option>`)}</select></${EM.Field}></div>
      <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!am} onClick=${() => { EM.set((st) => sel.forEach((x) => { const m = st.merchants.find((y) => y.id === x.id); if (m) m.accountManager = am; })); sel.forEach((m) => AP.merchantAct(m.id, 'Account manager changed to ' + am)); AD.log('Assigned account manager', fmt.plural(sel.length, 'merchant'), am); close(); clear(); EM.toast(am + ' assigned', { sub: fmt.plural(sel.length, 'merchant') }); }}>Assign</button></div>`;
  }

  function AddMerchant({ close }) {
    const s = EM.state();
    const [f, setF] = useState({ name: '', uen: '', industry: '', area: '', contact: '', email: '', phone: '', plan: 'Business', terms: 'Net 30', limit: '5000', am: '' });
    const [touched, setTouched] = useState({});
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    const blur = (k) => () => setTouched(Object.assign({}, touched, { [k]: true }));
    const uen = f.uen.trim().toUpperCase();
    const dup = s.merchants.find((m) => m.uen === uen);
    const limitN = Number(String(f.limit).replace(/[,\s]/g, ''));
    const credit = f.terms !== 'Prepaid';
    const err = {
      name: f.name.trim().length < 3 ? 'Enter the registered company name' : '',
      uen: !uen ? 'Enter the UEN' : !AP.validUEN(uen) ? 'UEN format looks wrong, for example 201912345K or 53312345A' : dup ? 'This UEN already belongs to ' + dup.name : '',
      industry: !f.industry ? 'Choose an industry' : '',
      area: !f.area ? 'Choose the main pickup area' : '',
      contact: f.contact.trim().length < 3 ? 'Enter the main contact' : '',
      email: !AP.validEmail(f.email) ? 'Enter a valid email address' : '',
      phone: !AP.validSgPhone(f.phone) ? 'Enter an 8-digit Singapore number' : '',
      limit: credit && (!(limitN > 0) || limitN > 200000) ? 'Enter a limit from S$1 to S$200,000' : '',
    };
    const ok = Object.values(err).every((x) => !x);
    const show = (k) => (touched[k] || touched._all) && err[k];
    const submit = () => {
      if (!ok) { setTouched({ _all: true }); return; }
      let id;
      EM.set((st) => {
        const max = Math.max(...st.merchants.map((m) => parseInt(m.id.slice(2), 10)));
        id = 'M-' + (max + 3);
        st.merchants.push({ id, name: f.name.trim(), uen, industry: f.industry, area: f.area, zone: EM.geo.zoneOf(f.area), plan: f.plan, terms: f.terms, creditLimit: credit ? limitN : 0, creditUsed: 0, ordersMTD: 0, gmvMTD: 0, status: 'Pending KYC', since: EM.TODAY, contact: f.contact.trim(), accountManager: f.am || '—', email: f.email.trim().toLowerCase(), phone: AP.fmtSgPhone(f.phone), onTime: 0 });
        st.pplMerchant = st.pplMerchant || {};
        st.pplMerchant[id] = { activity: [{ date: EM.TODAY, at: EM.nowHM(), actor: st.me.name, text: 'Business account created · ' + f.plan + ' · ' + f.terms + (credit ? ' · limit ' + fmt.money(limitN) : '') }] };
      });
      AD.log('Created merchant account', id, f.name.trim() + ' · UEN ' + uen);
      close();
      EM.toast(f.name.trim() + ' added', { sub: 'Pending KYC · invite sent to ' + f.email.trim().toLowerCase() });
      EM.go('/merchants/' + id);
    };
    const field = (k, label, input, o = {}) => html`<${EM.Field} label=${label} required=${!o.optional} optional=${o.optional} error=${show(k)} hint=${o.hint}>${input}</${EM.Field}>`;
    return html`<div class="modal-bd col gap-16">
        <div class="g-2">
          ${field('name', 'Registered company name', html`<input class=${'input ' + (show('name') ? 'invalid' : '')} value=${f.name} onInput=${set('name')} onBlur=${blur('name')} placeholder="As on ACRA bizfile" />`)}
          ${field('uen', 'UEN', html`<input class=${'input ' + (show('uen') ? 'invalid' : '')} value=${f.uen} onInput=${(e) => setF(Object.assign({}, f, { uen: e.target.value.toUpperCase().replace(/\s/g, '') }))} onBlur=${blur('uen')} placeholder="201912345K" maxlength="10" />`, { hint: AP.validUEN(uen) && !dup ? 'Format valid · ACRA lookup runs after saving' : 'Business, local company or other entity UEN' })}
          ${field('industry', 'Industry', html`<select class="select" value=${f.industry} onChange=${set('industry')} onBlur=${blur('industry')}><option value="">Choose an industry</option>${AP.INDUSTRIES.map((x) => html`<option value=${x}>${x}</option>`)}</select>`)}
          ${field('area', 'Main pickup area', html`<select class="select" value=${f.area} onChange=${set('area')} onBlur=${blur('area')}><option value="">Choose an area</option>${EM.geo.AREAS.slice().sort().map((x) => html`<option value=${x}>${x}</option>`)}</select>`)}
        </div>
        <div class="divider"></div>
        <div class="g-3">
          ${field('contact', 'Main contact', html`<input class="input" value=${f.contact} onInput=${set('contact')} onBlur=${blur('contact')} placeholder="Full name" />`)}
          ${field('email', 'Work email', html`<input class=${'input ' + (show('email') ? 'invalid' : '')} type="email" value=${f.email} onInput=${set('email')} onBlur=${blur('email')} placeholder="name@company.com.sg" />`)}
          ${field('phone', 'Phone', html`<div class="prefix-wrap"><span>+65</span><input inputmode="numeric" value=${f.phone} onInput=${(e) => setF(Object.assign({}, f, { phone: e.target.value.replace(/[^\d ]/g, '').slice(0, 9) }))} onBlur=${blur('phone')} placeholder="6123 4567" /></div>`)}
        </div>
        <div class="divider"></div>
        <div class="g-3">
          ${field('plan', 'Plan', html`<select class="select" value=${f.plan} onChange=${set('plan')}>${['Starter', 'Business', 'Enterprise'].map((x) => html`<option value=${x} selected=${f.plan === x}>${x}</option>`)}</select>`)}
          ${field('terms', 'Payment terms', html`<select class="select" value=${f.terms} onChange=${set('terms')}>${['Prepaid', 'Net 15', 'Net 30', 'Net 45'].map((x) => html`<option value=${x} selected=${f.terms === x}>${x}</option>`)}</select>`)}
          ${credit ? field('limit', 'Credit limit (S$)', html`<input class=${'input ' + (show('limit') ? 'invalid' : '')} inputmode="decimal" value=${f.limit} onInput=${set('limit')} onBlur=${blur('limit')} />`, { hint: limitN > 20000 ? 'Above S$20,000 needs Finance approval' : 'Starts once KYC passes' }) : html`<div class="col gap-6"><span class="label">Credit limit</span><span class="small muted" style="padding-top:10px">Prepaid accounts pay by card at booking</span></div>`}
        </div>
        ${field('am', 'Account manager', html`<select class="select" value=${f.am} onChange=${set('am')}><option value="">Unassigned</option>${s.staff.filter((x) => x.status === 'Active' && /Operations|Commercial/.test(x.team)).map((x) => html`<option value=${x.name}>${x.name} · ${x.role}</option>`)}</select>`, { optional: true })}
      </div>
      <div class="modal-ft"><span class="tiny muted grow" style="align-self:center">${ok ? 'Ready to create' : Object.values(err).filter(Boolean).length + ' field' + (Object.values(err).filter(Boolean).length === 1 ? '' : 's') + ' to complete'}</span>
        <button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button>
        <button type="button" class="btn btn-primary" disabled=${!ok} onClick=${submit}>Create account</button></div>`;
  }

  EM.screen('/merchants', Merchants, { code: 'M01', title: 'Merchants', flow: 'merchants' });
})();
