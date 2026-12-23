/* W09 · Developers — API keys (create shows the secret once, reveal test keys, roll, revoke), webhooks (validated endpoints,
   events, send test → delivery log with 200/500, retry, payload drawer), API request log, quick start (curl / Node / Python),
   sandbox mode, rate limits, IP allowlist, store integrations. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const fmt = EM.fmt;
  const EVENTS = [
    ['order.created', 'An order is booked'], ['order.matched', 'A rider accepts'], ['order.status_changed', 'Any status change'], ['order.picked_up', 'Goods are picked up'],
    ['order.stop_delivered', 'A stop is delivered'], ['order.completed', 'All stops are done'], ['order.cancelled', 'An order is cancelled'],
    ['extra_charge.requested', 'A rider asks for an extra charge'], ['extra_charge.approved', 'An extra charge is approved'], ['invoice.issued', 'A monthly invoice is issued'],
  ];
  const SCOPES = [['quotes:write', 'Get quotes'], ['orders:read', 'Read orders and tracking'], ['orders:write', 'Book and cancel orders'], ['webhooks:manage', 'Manage webhooks']];
  const rand = (n) => { const c = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < n; i++) s += c[Math.floor(Math.random() * c.length)]; return s; };
  const hex = (n) => { let s = ''; for (let i = 0; i < n; i++) s += '0123456789abcdef'[Math.floor(Math.random() * 16)]; return s; };
  const nowS = () => { const d = new Date(); return EM.nowHM() + ':' + String(d.getSeconds()).padStart(2, '0'); };
  const host = (u) => { try { return new URL(u).hostname; } catch (e) { return u; } };
  const codeTone = (c) => (c < 300 ? 'ok' : c < 500 ? 'warn' : 'danger');
  const codeLabel = (c, note) => (c === 200 ? '200 OK' : c === 201 ? '201 Created' : c === 500 ? '500 · server error' : c === 422 ? '422 · ' + (note || 'Invalid request') : String(c));

  function payloadFor(e, sandbox) {
    const o = window.MX.order(e.order);
    return JSON.stringify({ id: e.id, type: e.event, created: EM.TODAY + 'T' + e.time + '+08:00', livemode: !sandbox, test: !!e.test,
      data: { order: { id: e.order, status: o ? window.MX.status(o).label.toLowerCase().replace(/ · .*/, '').replace(/ /g, '_') : 'completed', reference: o ? o.reference : null, department: o ? o.department : null, total: o ? o.total : null, currency: 'SGD', tracking_url: 'https://track.easymove.com/' + e.order } } }, null, 2);
  }

  function KeyForm({ close }) {
    const s = EM.useStore();
    const [f, setF] = useState({ name: '', env: s.webDev.sandbox ? 'test' : 'live', scopes: ['quotes:write', 'orders:read', 'orders:write'], expiry: 'never' });
    const [tried, setTried] = useState(false);
    const [made, setMade] = useState(null);
    const [stored, setStored] = useState(false);
    const err = { name: !f.name.trim() ? 'Name the key after the system that uses it' : s.apiKeys.some((k) => k.status === 'Active' && k.name.toLowerCase() === f.name.trim().toLowerCase()) ? 'An active key already has this name' : null, scopes: !f.scopes.length ? 'Choose at least one permission' : null };
    const ok = !err.name && !err.scopes;
    const create = () => {
      setTried(true); if (!ok) return;
      const secret = 'em_' + f.env + '_' + rand(28);
      const k = { id: 'key_' + f.env + '_' + secret.slice(-4), name: f.name.trim(), env: f.env, prefix: 'em_' + f.env + '_', last4: secret.slice(-4), created: EM.TODAY, lastUsed: 'Never', by: s.user.name, scopes: f.scopes.slice(), status: 'Active', expires: f.expiry === 'never' ? null : EM.addDays(EM.TODAY, f.expiry === '90' ? 90 : 365) };
      if (f.env === 'test') k.secret = secret;
      EM.set((st) => { st.apiKeys.unshift(k); });
      setMade({ k, secret });
    };
    if (made) return html`<div class="modal-bd col gap-14" style="gap:14px">
      <${EM.Note} tone="warn" title="Copy this key now">For your security we show ${made.k.env === 'live' ? 'live' : 'this'} secret only once. Store it in your password manager or secrets vault.</${EM.Note}>
      <div class="row gap-8" style="background:#1A1A1A;border-radius:12px;padding:12px 14px"><code class="mono grow" style="color:#fff;font-size:13.5px;overflow-wrap:anywhere">${made.secret}</code>
        <button type="button" class="btn btn-xs" style="background:rgba(255,255,255,.12);color:#fff" onClick=${() => MWX().copy(made.secret, 'API key copied', made.k.name)}>${EM.icon('copy', 14)}Copy</button></div>
      <dl class="kv"><dt>Name</dt><dd>${made.k.name}</dd><dt>Environment</dt><dd>${made.k.env === 'live' ? 'Live' : 'Sandbox (test)'}</dd><dt>Permissions</dt><dd>${made.k.scopes.join(', ')}</dd><dt>Expires</dt><dd>${made.k.expires ? fmt.date(made.k.expires) : 'Never'}</dd></dl>
      <label class="check-row small"><input type="checkbox" checked=${stored} onChange=${(e) => setStored(e.target.checked)} />I have stored this key safely</label>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-primary" disabled=${!stored} onClick=${() => { close(); EM.toast('API key created', { sub: made.k.name + ' · ' + made.k.prefix + '••••' + made.k.last4 }); }}>Done</button></div>`;
    const set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value }));
    return html`<div class="modal-bd col gap-16">
      <${EM.Field} label="Key name" required error=${(tried || f.name) && err.name} hint="e.g. Warehouse system, Shopify connector"><input class="input" value=${f.name} onInput=${set('name')} placeholder="e.g. Kopi Lane POS" /></${EM.Field}>
      <div class="col gap-8"><span class="label">Environment</span>
        <div class="g-2" style="gap:8px">${[['live', 'Live', 'Real orders, real riders, billed to Kopi Lane'], ['test', 'Sandbox', 'Fake riders and no charges, for testing']].map(([id, l, d]) => html`<button type="button" key=${id} class=${EM.cx('option-card', f.env === id && 'on')} style="padding:10px 12px" aria-pressed=${f.env === id} onClick=${() => setF(Object.assign({}, f, { env: id }))}>
          <input type="radio" checked=${f.env === id} tabindex="-1" aria-hidden="true" /><span class="col gap-2"><b class="small">${l}</b><span class="tiny muted">${d}</span></span></button>`)}</div></div>
      <fieldset class="col gap-8" style="border:0;margin:0;padding:0"><legend class="label" style="margin-bottom:8px">Permissions</legend>
        ${SCOPES.map(([id, l]) => html`<label key=${id} class="check-row small"><input type="checkbox" checked=${f.scopes.includes(id)} onChange=${(e) => setF(Object.assign({}, f, { scopes: e.target.checked ? f.scopes.concat([id]) : f.scopes.filter((x) => x !== id) }))} /><span><b class="mono" style="font-size:12px">${id}</b> · ${l}</span></label>`)}
        ${tried && err.scopes && html`<span class="err">${err.scopes}</span>`}</fieldset>
      <${EM.Field} label="Expires"><select class="select" value=${f.expiry} onChange=${set('expiry')}><option value="never">Never</option><option value="90">In 90 days</option><option value="365">In 1 year</option></select></${EM.Field}>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${tried && !ok} onClick=${create}>Create key</button></div>`;
  }
  const MWX = () => window.MWX;

  function HookForm({ close, hook }) {
    const s = EM.useStore();
    const [f, setF] = useState(hook ? { url: hook.url, desc: hook.desc || '', events: hook.events.slice() } : { url: 'https://', desc: '', events: ['order.created', 'order.status_changed', 'order.completed', 'extra_charge.requested'] });
    const [tried, setTried] = useState(false);
    const dup = !hook && s.webhooks.some((x) => x.url === f.url.trim());
    const err = { url: MWX().urlError(f.url) || (dup ? 'This endpoint already exists' : null), events: !f.events.length ? 'Choose at least one event' : null };
    const ok = !err.url && !err.events;
    const save = () => {
      setTried(true); if (!ok) return;
      if (hook) { EM.set((st) => { Object.assign(st.webhooks.find((x) => x.id === hook.id), { url: f.url.trim(), desc: f.desc, events: f.events }); }); close(); EM.toast('Endpoint updated', { sub: host(f.url) + ' · ' + fmt.plural(f.events.length, 'event') }); return; }
      const secret = 'whsec_' + hex(10);
      EM.set((st) => { st.webhooks.push({ id: 'wh_' + hex(4), url: f.url.trim(), desc: f.desc, events: f.events, status: 'Active', failing: false, secret, created: EM.TODAY }); });
      close();
      EM.modal({ title: 'Endpoint added', sub: host(f.url), size: 'sm', body: html`<div class="col gap-12"><span class="small">Verify each request with this signing secret. Requests carry an <span class="mono">EasyMove-Signature</span> header.</span>
        <div class="row gap-8" style="background:var(--paper-alt);border-radius:10px;padding:10px 12px"><code class="mono grow">${secret}</code><button type="button" class="btn btn-secondary btn-xs" onClick=${() => MWX().copy(secret, 'Signing secret copied')}>${EM.icon('copy', 14)}Copy</button></div>
        <span class="tiny muted">Tip: send a test event to check your endpoint responds with 2xx within 10 seconds.</span></div>`, actions: [{ label: 'Done', kind: 'primary' }] });
    };
    return html`<div class="modal-bd col gap-16">
      <${EM.Field} label="Endpoint URL" required error=${(tried || f.url.length > 9) && err.url} hint="HTTPS only. We retry failed deliveries for 3 days."><input class="input mono" style="font-size:13px" value=${f.url} onInput=${(e) => setF(Object.assign({}, f, { url: e.target.value }))} placeholder="https://ops.example.sg/hooks/easymove" /></${EM.Field}>
      <${EM.Field} label="Description" optional><input class="input" value=${f.desc} onInput=${(e) => setF(Object.assign({}, f, { desc: e.target.value }))} placeholder="e.g. Ops dashboard" /></${EM.Field}>
      <fieldset class="col gap-8" style="border:0;margin:0;padding:0"><legend class="label row between w-full" style="margin-bottom:8px;display:flex"><span>Events</span><span class="row gap-8"><button type="button" class="btn btn-link btn-xs" onClick=${() => setF(Object.assign({}, f, { events: EVENTS.map((e) => e[0]) }))}>Select all</button><button type="button" class="btn btn-link btn-xs" onClick=${() => setF(Object.assign({}, f, { events: [] }))}>Clear</button></span></legend>
        <div class="g-2" style="gap:6px 16px">${EVENTS.map(([id, d]) => html`<label key=${id} class="check-row small"><input type="checkbox" checked=${f.events.includes(id)} onChange=${(e) => setF(Object.assign({}, f, { events: e.target.checked ? f.events.concat([id]) : f.events.filter((x) => x !== id) }))} /><span class="col"><b class="mono" style="font-size:12px">${id}</b><span class="tiny muted">${d}</span></span></label>`)}</div>
        ${tried && err.events && html`<span class="err">${err.events}</span>`}</fieldset>
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" disabled=${tried && !ok} onClick=${save}>${hook ? 'Save endpoint' : 'Add endpoint'}</button></div>`;
  }

  /* send a test event — appends to the delivery log with 200 / 500 */
  const deliver = (hook, event, order, opts = {}) => {
    const fail = hook.failing && !opts.forceOk;
    const e = { id: 'evt_' + rand(4), time: nowS(), event, order: order || 'EM-482913', hook: hook.id, code: fail ? 500 : 200, ms: fail ? 3000 + Math.floor(Math.random() * 20) : 70 + Math.floor(Math.random() * 60), attempt: opts.attempt || 1, test: !!opts.test };
    EM.set((st) => { st.webhookLog.unshift(e); if (opts.test) st.apiLog.unshift({ time: e.time, method: 'POST', path: '/v1/webhooks/' + hook.id + '/test', code: 200, ms: 96, key: st.webDev.sandbox ? 'test' : 'live' }); });
    return e;
  };
  function TestForm({ close, hookId }) {
    const s = EM.useStore();
    const [hid, setHid] = useState(hookId || (s.webhooks[0] && s.webhooks[0].id));
    const hook = s.webhooks.find((x) => x.id === hid);
    const [ev, setEv] = useState(hook ? hook.events[0] : 'order.created');
    const [busy, setBusy] = useState(false);
    const [res, setRes] = useState(null);
    const send = () => { setBusy(true); setRes(null); setTimeout(() => { const e = deliver(hook, ev, 'EM-482913', { test: true }); setRes(e); setBusy(false); EM.toast(e.code === 200 ? 'Test event delivered' : 'Test event failed', { tone: e.code === 200 ? 'success' : 'danger', sub: host(hook.url) + ' answered ' + codeLabel(e.code) + ' in ' + e.ms + ' ms' }); }, 900); };
    return html`<div class="modal-bd col gap-14" style="gap:14px">
      <${EM.Field} label="Endpoint"><select class="select" value=${hid} onChange=${(e) => { setHid(e.target.value); setRes(null); }}>${s.webhooks.map((x) => html`<option key=${x.id} value=${x.id}>${host(x.url)}${x.status !== 'Active' ? ' (disabled)' : ''}</option>`)}</select></${EM.Field}>
      <${EM.Field} label="Event"><select class="select" value=${ev} onChange=${(e) => { setEv(e.target.value); setRes(null); }}>${EVENTS.map(([id]) => html`<option key=${id} value=${id}>${id}</option>`)}</select></${EM.Field}>
      <span class="tiny muted">Uses sample data from EM-482913. Test events have <span class="mono">"test": true</span>.</span>
      ${res && html`<div class=${'note ' + (res.code === 200 ? 'ok' : 'danger')}>${EM.icon(res.code === 200 ? 'circle-check' : 'circle-x', 18)}<div class="col gap-2"><b>${codeLabel(res.code)} · ${res.ms} ms</b><span class="mono" style="font-size:12px">${res.code === 200 ? '{"received": true}' : '<html><body>Internal Server Error</body></html>'}</span>${res.code !== 200 && html`<span>We will retry in 5 min, then with back-off for 3 days.</span>`}</div></div>`}
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Close</button><button type="button" class="btn btn-primary" disabled=${busy || !hook || hook.status !== 'Active'} onClick=${send}>${busy ? html`<span class="spin" style="display:flex">${EM.icon('loader-circle', 16)}</span>Sending…` : html`${EM.icon('send', 16)}Send test event`}</button></div>`;
  }
  const testModal = (hookId) => EM.modal({ title: 'Send a test event', sub: 'Check that your endpoint answers with 2xx', render: (close) => h(TestForm, { close, hookId }) });

  function ConnectForm({ close, which }) {
    const [f, setF] = useState({ url: '', paid: true, vehicle: 'car' });
    const [tried, setTried] = useState(false);
    const shop = which === 'shopify';
    const err = shop ? (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(f.url.trim()) ? 'Use your store address, e.g. kopi-lane.myshopify.com' : null) : MWX().urlError(f.url.startsWith('http') ? f.url : 'https://' + f.url);
    const go = () => { setTried(true); if (err) return; EM.set((st) => { st.webDev.integrations[which] = { store: f.url.trim().replace(/^https?:\/\//, ''), since: EM.TODAY, vehicle: f.vehicle, trigger: f.paid ? 'paid' : 'created' }; }); close(); EM.toast((shop ? 'Shopify' : 'WooCommerce') + ' connected', { sub: f.url.trim() + ' · new orders are booked automatically' }); };
    return html`<div class="modal-bd col gap-14" style="gap:14px">
      <${EM.Field} label=${shop ? 'Shopify store' : 'Store URL'} required error=${(tried || f.url.length > 6) && err}><input class="input" value=${f.url} onInput=${(e) => setF(Object.assign({}, f, { url: e.target.value }))} placeholder=${shop ? 'kopi-lane.myshopify.com' : 'https://shop.kopilane.sg'} /></${EM.Field}>
      <${EM.Field} label="Default vehicle"><select class="select" value=${f.vehicle} onChange=${(e) => setF(Object.assign({}, f, { vehicle: e.target.value }))}>${['moto', 'car', 'cov7', 'cov9'].map((v) => html`<option key=${v} value=${v}>${window.MX.vehicleLabel(v)}</option>`)}</select></${EM.Field}>
      <${EM.Switch} on=${f.paid} onChange=${(v) => setF(Object.assign({}, f, { paid: v }))} label="Book only when the order is paid" sub="Otherwise we book as soon as an order is created." />
    </div>
    <div class="modal-ft"><button type="button" class="btn btn-secondary" onClick=${() => close()}>Cancel</button><button type="button" class="btn btn-primary" onClick=${go}>Connect</button></div>`;
  }

  function Developers() {
    const s = EM.useStore();
    const MW = window.MWX;
    const dev = s.webDev;
    const sandbox = dev.sandbox;
    const [lang, setLang] = useState('curl');
    const [call, setCall] = useState('quote');
    const [logTab, setLogTab] = useState('all');
    const [ipNew, setIpNew] = useState('');
    const [ipTried, setIpTried] = useState(false);
    const [revealed, setRevealed] = useState([]);
    const base = sandbox ? 'https://sandbox.api.easymove.com/v1' : 'https://api.easymove.com/v1';
    const keys = s.apiKeys;
    const log = s.webhookLog.filter((e) => logTab === 'all' || e.code >= 300);
    const lastFor = (hid) => s.webhookLog.find((e) => e.hook === hid);
    const ipErr = MW.ipError(ipNew) || (dev.ips.some((x) => x.ip === ipNew.trim()) ? 'Already on the list' : null);

    const roll = async (k) => {
      const ok = await EM.confirm({ title: 'Roll ' + k.name + '?', message: 'We create a new secret. The old one keeps working for 24 hours so you can update your systems, then stops.', confirmLabel: 'Roll key' });
      if (!ok) return;
      const secret = k.prefix + rand(28);
      EM.set((st) => { const x = st.apiKeys.find((y) => y.id === k.id); x.last4 = secret.slice(-4); x.rolled = EM.TODAY; if (x.env === 'test') x.secret = secret; });
      EM.modal({ title: 'New secret for ' + k.name, sub: 'Shown once', size: 'sm', body: html`<div class="col gap-12"><div class="row gap-8" style="background:#1A1A1A;border-radius:12px;padding:12px 14px"><code class="mono grow" style="color:#fff;overflow-wrap:anywhere">${secret}</code><button type="button" class="btn btn-xs" style="background:rgba(255,255,255,.12);color:#fff" onClick=${() => MW.copy(secret, 'API key copied')}>${EM.icon('copy', 14)}Copy</button></div><span class="tiny muted">The previous secret stops working on ${fmt.date(EM.addDays(EM.TODAY, 1))}, ${EM.nowHM()}.</span></div>`, actions: [{ label: 'Done', kind: 'primary' }] });
    };
    const revoke = async (k) => {
      const ok = await EM.confirm({ title: 'Revoke ' + k.name + '?', message: 'Requests with this key fail straight away with 401. This cannot be undone.', danger: true, confirmLabel: 'Revoke key' });
      if (!ok) return;
      EM.set((st) => { const x = st.apiKeys.find((y) => y.id === k.id); x.status = 'Revoked'; x.revoked = EM.TODAY; delete x.secret; });
      EM.toast(k.name + ' revoked', { tone: 'warn' });
    };
    const retry = (e) => {
      const hook = s.webhooks.find((x) => x.id === e.hook);
      if (!hook) return;
      EM.set((st) => { const x = st.webhooks.find((y) => y.id === hook.id); x.failing = false; });
      const r = deliver(Object.assign({}, hook, { failing: false }), e.event, e.order, { attempt: e.attempt + 1 });
      EM.toast('Delivered on retry', { sub: host(hook.url) + ' answered 200 OK in ' + r.ms + ' ms' });
    };
    const viewEvent = (e) => {
      const hook = s.webhooks.find((x) => x.id === e.hook) || { url: '—' };
      EM.drawer({ title: e.event, sub: e.id + ' · ' + e.time, size: 'lg', body: html`<div class="col gap-16">
        <dl class="kv"><dt>Endpoint</dt><dd class="mono" style="font-size:12.5px">${hook.url}</dd><dt>Order</dt><dd><a href=${'#/web/orders/' + e.order} onClick=${() => EM.closeAll()}>${e.order}</a></dd><dt>Response</dt><dd>${h(EM.Pill, { tone: codeTone(e.code) }, codeLabel(e.code))} <span class="muted">· ${e.ms} ms · attempt ${e.attempt}</span></dd><dt>Signature</dt><dd class="mono" style="font-size:12px">t=${EM.TODAY.replace(/-/g, '')}${e.time.replace(/:/g, '')},v1=${hex(24)}…</dd></dl>
        <div class="col gap-6"><span class="label">Request body</span>${h(MW.Code, { code: payloadFor(e, sandbox), label: 'Payload' })}</div>
        <div class="col gap-6"><span class="label">Response body</span>${h(MW.Code, { code: e.code < 300 ? '{\n  "received": true\n}' : '<html><body>Internal Server Error</body></html>', label: 'Response' })}</div>
      </div>`, actions: [e.code >= 300 && { label: 'Retry now', kind: 'primary', icon: 'rotate-cw', onClick: (c) => { c(); retry(e); } }, { label: 'Close' }] });
    };
    const addIp = () => { setIpTried(true); if (ipErr) return; EM.set((st) => { st.webDev.ips.push({ ip: ipNew.trim(), label: 'Added by ' + st.user.first, added: EM.TODAY }); }); EM.toast(ipNew.trim() + ' added to the allowlist'); setIpNew(''); setIpTried(false); };

    const key = keys.find((k) => k.status === 'Active' && k.env === (sandbox ? 'test' : 'live'));
    const keyHint = key ? key.prefix + '••••' + key.last4 : 'em_live_…';
    const body = call === 'quote'
      ? { vehicle: 'covered_9ft', pickup: { postal_code: '539775', unit: '#03-02', contact: 'Siti Rahman', phone: '+6590021188' }, stops: [{ postal_code: '049909', unit: '#01-04', recipient: 'Jason Lim', phone: '+6597341180', proof: 'signature' }, { postal_code: '078884', unit: '#B1-12', recipient: 'Mei Ling Ong', phone: '+6588214473', proof: 'otp' }], helpers: 1 }
      : { quote_id: 'qt_8Hk2Lm', department: 'Outlets', reference: 'PO-OUT-1107', pickup_at: 'now', items: { description: 'Pastry cartons', quantity: 24, weight_kg: 180, declared_value: 1200 }, notes: 'Use loading bay B. Call Jason on arrival.', payment: 'business_credit' };
    const path = call === 'quote' ? '/quotes' : '/orders';
    const compact = (o) => JSON.stringify(o, null, 2).replace(/\{\n\s+("[^{}\[\]]*?)\n\s*\}/g, (m, inner) => '{ ' + inner.split(/,\n\s*/).join(', ') + ' }');
    const json = compact(body);
    const CODE = {
      curl: `curl ${base}${path} \\\n  -H "Authorization: Bearer $EASYMOVE_KEY" \\\n  -H "Content-Type: application/json" \\\n  -H "Idempotency-Key: $(uuidgen)" \\\n  -d '${json.replace(/\n/g, '\n  ')}'`,
      node: `// Node 18+  ·  export EASYMOVE_KEY=${keyHint}\nconst res = await fetch("${base}${path}", {\n  method: "POST",\n  headers: {\n    Authorization: \`Bearer \${process.env.EASYMOVE_KEY}\`,\n    "Content-Type": "application/json",\n    "Idempotency-Key": crypto.randomUUID(),\n  },\n  body: JSON.stringify(${json.replace(/\n/g, '\n  ')}),\n});\nconst ${call === 'quote' ? 'quote' : 'order'} = await res.json();\nconsole.log(${call === 'quote' ? 'quote.id, quote.total' : 'order.id, order.status, order.tracking_url'});`,
      python: `# pip install requests  ·  export EASYMOVE_KEY=${keyHint}\nimport os, uuid, requests\n\nres = requests.post(\n    "${base}${path}",\n    headers={\n        "Authorization": f"Bearer {os.environ['EASYMOVE_KEY']}",\n        "Idempotency-Key": str(uuid.uuid4()),\n    },\n    json=${json.replace(/true/g, 'True').replace(/false/g, 'False').replace(/\n/g, '\n    ')},\n    timeout=10,\n)\nres.raise_for_status()\n${call === 'quote' ? 'quote = res.json()\nprint(quote["id"], quote["total"])' : 'order = res.json()\nprint(order["id"], order["status"], order["tracking_url"])'}`,
    };
    const RESP = call === 'quote'
      ? compact({ id: 'qt_8Hk2Lm', vehicle: 'covered_9ft', distance_km: 14.2, lines: [['Base fare (Covered 9ft)', 85], ['Distance 14.2 km', 9.8], ['Extra stop × 1', 10], ['CBD surcharge', 3], ['Helper × 1', 30]].map(([l, a]) => ({ label: l, amount: a })), delivery_fare: 137.8, platform_fee: 0.5, gst: 0.05, total: 138.35, currency: 'SGD', expires_at: EM.TODAY + 'T09:25:00+08:00' })
      : JSON.stringify({ id: 'EM-482913', status: 'finding_rider', total: 138.35, currency: 'SGD', department: 'Outlets', reference: 'PO-OUT-1107', tracking_url: 'https://track.easymove.com/EM-482913', created_at: EM.TODAY + 'T09:12:07+08:00' }, null, 2);

    return html`<${window.MW.Shell} active="developers">
      <${EM.PageHeader} title="Developers" sub="Connect your systems to EasyMove: quotes, orders and live status."
        actions=${html`<div class="row gap-10" style="border:1px solid var(--line);border-radius:10px;padding:0 6px 0 12px;height:44px;background:#fff"><span class="small strong">Sandbox mode</span><${EM.Switch} on=${sandbox} onChange=${(v) => { EM.set((st) => { st.webDev.sandbox = v; }); EM.toast(v ? 'Sandbox mode on' : 'Live mode on', { tone: v ? 'info' : 'success', sub: v ? 'Code samples use your test key. No riders, no charges.' : 'Code samples use your live key.' }); }} /></div>
          <button type="button" class="btn btn-secondary" onClick=${() => EM.drawer({ title: 'API reference', sub: base, size: 'lg', body: html`<div class="col gap-12">${[['POST', '/quotes', 'Price a delivery. Quotes are locked for 5 minutes.'], ['POST', '/orders', 'Book a delivery from a quote, now or scheduled.'], ['GET', '/orders/{id}', 'Status, rider, ETA, proof of delivery.'], ['GET', '/orders', 'List orders. Filter by status, department or date.'], ['POST', '/orders/{id}/cancel', 'Cancel. Free within 9 min of a rider accepting.'], ['POST', '/orders/{id}/extra-charges/{cid}/approve', 'Approve a rider extra charge.'], ['GET', '/invoices', 'Monthly invoices and statements.'], ['POST', '/webhooks', 'Register an endpoint for events.']].map(([m, p, d]) => html`<div key=${p + m} class="row-t gap-12" style="padding:10px 0;border-bottom:1px solid var(--line-soft)"><span class=${'tag ' + (m === 'GET' ? 'info' : 'ok')} style="width:48px;justify-content:center">${m}</span><span class="col gap-2"><span class="mono strong">${p}</span><span class="small muted">${d}</span></span></div>`)}<span class="tiny muted">Authentication: Bearer token. Rate limit: 120 requests per minute per key. All times are Singapore time (UTC+8).</span></div>`, actions: [{ label: 'Open full docs', kind: 'dark', icon: 'external-link', onClick: (c) => { c(); EM.toast('Opening docs.easymove.com', { tone: 'info', sub: 'Full API reference and SDKs (demo)' }); } }] })}>${EM.icon('book-open', 18)}API documentation</button>`} />

      ${sandbox && html`<${EM.Note} tone="info" title="Sandbox mode">Requests with test keys use simulated riders and are never billed. Turn it off to see live keys in the samples.</${EM.Note}>`}

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${MW.Section} id="keys" flush title="API keys" sub="Keep live keys secret. Roll a key if you think it has been shared." style="flex:3 1 600px"
            right=${html`<button type="button" class="btn btn-primary btn-sm" onClick=${() => EM.modal({ title: 'Create API key', sub: 'For a system that books or tracks deliveries', size: 'lg', render: (close) => h(KeyForm, { close }) })}>${EM.icon('plus', 16)}Create key</button>`}>
          <div class="table-wrap"><table class="table">
            <thead><tr><th>Name</th><th>Key</th><th>Status</th><th class="num"><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>${keys.map((k) => { const on = k.status === 'Active'; const shown = revealed.includes(k.id) && k.secret; return html`<tr key=${k.id} style=${on ? '' : 'opacity:.6'}>
              <td><span class="row gap-6"><span class="strong nowrap">${k.name}</span><span class=${'tag ' + (k.env === 'live' ? 'ok' : '')}>${k.env === 'live' ? 'Live' : 'Test'}</span></span><span class="sub nowrap" style="display:block" title=${k.scopes.join(', ')}>${fmt.plural(k.scopes.length, 'permission')} · ${k.by.split(' ')[0]}, ${fmt.dateShort(k.created)}</span></td>
              <td><code class="mono nowrap" style="font-size:12px">${shown ? k.secret : k.prefix + '••••' + k.last4}</code></td>
              <td>${on ? h(EM.Pill, { tone: k.env === 'live' ? 'ok' : 'neutral' }, k.env === 'live' ? 'In use' : 'Test mode') : h(EM.Pill, { tone: 'danger' }, 'Revoked')}<span class="sub nowrap" style="display:block">${on ? 'Used ' + k.lastUsed.replace(/^Today/, 'today').replace(/^Yesterday/, 'yesterday') : 'On ' + fmt.dateShort(k.revoked)}</span></td>
              <td class="num">${on && html`<div class="row gap-2" style="justify-content:flex-end">
                <button type="button" class="icon-btn" style="width:32px;height:32px" aria-label=${(shown ? 'Hide ' : 'Reveal ') + k.name} title=${k.secret ? (shown ? 'Hide' : 'Reveal') : 'Live secrets are shown once, when created'} disabled=${!k.secret} onClick=${() => setRevealed(shown ? revealed.filter((x) => x !== k.id) : revealed.concat([k.id]))}>${EM.icon(shown ? 'eye-off' : 'eye', 17, { color: k.secret ? '#212121' : '#BDBDBD' })}</button>
                <button type="button" class="icon-btn" style="width:32px;height:32px" aria-label=${'Copy ' + k.name} onClick=${() => (k.secret ? MW.copy(k.secret, 'Test key copied', k.name) : MW.copy(k.prefix + '••••' + k.last4, 'Key ID copied', 'Live secrets are shown once. Roll the key for a new one.'))}>${EM.icon('copy', 17)}</button>
                <${EM.Menu} ariaLabel=${'More actions for ' + k.name} btnClass="icon-btn" icon="ellipsis" label="" items=${[{ label: 'Roll key', icon: 'refresh-cw', onClick: () => roll(k) }, '-', { label: 'Revoke', icon: 'ban', danger: true, onClick: () => revoke(k) }]} />
              </div>`}</td></tr>`; })}</tbody>
          </table></div>
        </${MW.Section}>

        <${MW.Section} id="limits" title="Usage and limits" sub="Live key · today" style="flex:2 1 300px">
          <div class="g-2" style="gap:12px">
            <div class="col gap-2"><span class="tiny muted strong">Requests today</span><b class="sora" style="font-size:20px">${fmt.num(dev.requestsToday + s.apiLog.length - 8)}</b><span class="tiny muted">of 50,000 a day</span></div>
            <div class="col gap-2"><span class="tiny muted strong">Rate limit</span><b class="sora" style="font-size:20px">120 / min</b><span class="tiny muted">per key · burst 20</span></div>
            <div class="col gap-2"><span class="tiny muted strong">Error rate</span><b class="sora" style="font-size:20px">0.4%</b><span class="tiny muted">5 of 1,284 · mostly 422</span></div>
            <div class="col gap-2"><span class="tiny muted strong">p95 latency</span><b class="sora" style="font-size:20px">212 ms</b><span class="tiny muted">quotes 178 ms</span></div>
          </div>
          <${MW.Bar} value=${dev.requestsToday} max=${50000} />
          <div class="col gap-8" style="border-top:1px solid var(--line);padding-top:14px">
            <div class="row between gap-8"><span class="label">IP allowlist</span><${EM.Switch} on=${dev.ipEnforced} onChange=${(v) => { EM.set((st) => { st.webDev.ipEnforced = v; }); EM.toast(v ? 'Allowlist enforced' : 'Allowlist off', { tone: v ? 'success' : 'warn', sub: v ? 'Live keys only work from these addresses' : 'Live keys work from any address' }); }} /></div>
            <span class="tiny muted">${dev.ipEnforced ? 'Live keys only work from these addresses.' : 'Off: live keys work from any address.'}</span>
            ${dev.ips.map((x) => html`<div key=${x.ip} class="row gap-8" style="padding:4px 0"><code class="mono grow">${x.ip}</code><span class="tiny muted ellipsis" style="max-width:150px">${x.label}</span><button type="button" class="icon-btn" style="width:30px;height:30px" aria-label=${'Remove ' + x.ip} onClick=${() => { EM.set((st) => { st.webDev.ips = st.webDev.ips.filter((y) => y.ip !== x.ip); }); EM.toast(x.ip + ' removed', { tone: 'info' }); }}>${EM.icon('x', 15)}</button></div>`)}
            <form class="row-t gap-8" onSubmit=${(e) => { e.preventDefault(); addIp(); }}>
              <div class="col gap-4 grow"><input class=${EM.cx('input sm mono', ipTried && ipErr && 'invalid')} value=${ipNew} onInput=${(e) => setIpNew(e.target.value)} placeholder="203.116.42.18 or 10.0.0.0/24" aria-label="IP address or range" />${ipTried && ipErr && html`<span class="err">${ipErr}</span>`}</div>
              <button type="submit" class="btn btn-secondary btn-sm">Add</button>
            </form>
          </div>
        </${MW.Section}>
      </div>

      <${MW.Section} id="hooks" flush title="Webhooks" sub="Events are sent as they happen. Failed deliveries are retried for 3 days."
          right=${html`<div class="row gap-8"><button type="button" class="btn btn-secondary btn-sm" disabled=${!s.webhooks.length} onClick=${() => testModal()}>${EM.icon('send', 16)}Send test event</button><button type="button" class="btn btn-primary btn-sm" onClick=${() => EM.modal({ title: 'Add webhook endpoint', size: 'lg', render: (close) => h(HookForm, { close }) })}>${EM.icon('plus', 16)}Add endpoint</button></div>`}>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Endpoint</th><th>Events</th><th>Last delivery</th><th>Status</th><th class="num"><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>${s.webhooks.map((wh) => { const last = lastFor(wh.id); return html`<tr key=${wh.id}>
            <td class="top"><code class="mono" style="font-size:12.5px">${wh.url}</code><span class="sub" style="display:block">${wh.desc || 'No description'} · since ${fmt.dateShort(wh.created)}</span></td>
            <td class="top" style="max-width:360px"><div class="row gap-4 wrap">${wh.events.map((e) => html`<span key=${e} class="tag mono" style="font-size:11px">${e}</span>`)}</div></td>
            <td class="top nowrap">${last ? html`${h(EM.Pill, { tone: codeTone(last.code) }, codeLabel(last.code) + ' · ' + last.time.slice(0, 5))}${last.code >= 300 && html`<span class="sub" style="display:block">Retrying · attempt ${last.attempt} of 8</span>`}` : html`<span class="muted">No deliveries yet</span>`}</td>
            <td class="top">${wh.status === 'Active' ? h(EM.Pill, { tone: 'ok' }, 'Enabled') : h(EM.Pill, { tone: 'neutral' }, 'Disabled')}</td>
            <td class="top num"><${EM.Menu} ariaLabel=${'More actions for ' + host(wh.url) + ' endpoint'} btnClass="btn btn-ghost btn-xs btn-icon" icon="ellipsis" label="" width=${210} items=${[
              { label: 'Send test event', icon: 'send', disabled: wh.status !== 'Active', onClick: () => testModal(wh.id) },
              { label: 'Edit events', icon: 'pencil', onClick: () => EM.modal({ title: 'Edit endpoint', size: 'lg', render: (close) => h(HookForm, { close, hook: wh }) }) },
              { label: 'Copy signing secret', icon: 'key-round', onClick: () => MW.copy(wh.secret, 'Signing secret copied', host(wh.url)) },
              { label: 'Rotate signing secret', icon: 'refresh-cw', onClick: async () => { if (await EM.confirm({ title: 'Rotate the signing secret?', message: 'The old secret stays valid for 24 hours.', confirmLabel: 'Rotate' })) { const sec = 'whsec_' + hex(10); EM.set((st) => { st.webhooks.find((x) => x.id === wh.id).secret = sec; }); MW.copy(sec, 'New signing secret copied', sec); } } },
              { label: wh.status === 'Active' ? 'Disable' : 'Enable', icon: wh.status === 'Active' ? 'pause' : 'play', onClick: () => { EM.set((st) => { const x = st.webhooks.find((y) => y.id === wh.id); x.status = x.status === 'Active' ? 'Disabled' : 'Active'; }); EM.toast(host(wh.url) + (wh.status === 'Active' ? ' disabled' : ' enabled'), { tone: 'info' }); } },
              '-', { label: 'Delete endpoint', icon: 'trash-2', danger: true, onClick: async () => { if (await EM.confirm({ title: 'Delete this endpoint?', message: wh.url + ' stops getting events.', danger: true, confirmLabel: 'Delete' })) { EM.set((st) => { st.webhooks = st.webhooks.filter((x) => x.id !== wh.id); }); EM.toast('Endpoint deleted'); } } },
            ]} /></td></tr>`; })}
            ${s.webhooks.length === 0 && html`<tr><td colspan="5">${h(EM.Empty, { icon: 'webhook', title: 'No endpoints yet', sub: 'Add one to get order events in your systems.' })}</td></tr>`}</tbody>
        </table></div>
      </${MW.Section}>

      <div class="row-t wrap gap-24" style="align-items:stretch">
        <${MW.Section} id="deliveries" flush title="Webhook delivery log" sub=${'Tue, 10 Nov 2026 · ' + fmt.plural(s.webhookLog.length, 'delivery', 'deliveries') + ' · select one to see the payload'} style="flex:3 1 600px"
            right=${html`<${EM.Tabs} kind="seg" value=${logTab} onChange=${setLogTab} tabs=${[{ id: 'all', label: 'All' }, { id: 'failed', label: 'Failed', count: s.webhookLog.filter((e) => e.code >= 300).length }]} />`}>
          <div class="table-wrap" style="max-height:440px;overflow:auto"><table class="table compact">
            <thead><tr><th>Time</th><th>Event</th><th>Order</th><th>Result</th><th class="num"><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>${log.slice(0, 40).map((e) => { const wh = s.webhooks.find((x) => x.id === e.hook); return html`<tr key=${e.id} class="click" tabindex="0" onClick=${(ev) => { if (!ev.target.closest('button')) viewEvent(e); }} onKeyDown=${(ev) => { if (ev.key === 'Enter') viewEvent(e); }}>
              <td class="tnum nowrap">${e.time}</td><td><span class="mono nowrap" style="font-size:12px">${e.event}</span>${e.test && html` <span class="tag">test</span>`}<span class="sub nowrap" style="display:block">${wh ? host(wh.url) : 'deleted endpoint'}</span></td><td class="nowrap">${e.order}</td>
              <td class="nowrap">${h(EM.Pill, { tone: codeTone(e.code) }, codeLabel(e.code))}<span class="sub" style="display:block">${fmt.num(e.ms)} ms${e.attempt > 1 ? ' · try ' + e.attempt : ''}</span></td>
              <td class="num">${e.code >= 300 ? html`<button type="button" class="btn btn-secondary btn-xs" onClick=${() => retry(e)}>${EM.icon('rotate-cw', 13)}Retry</button>` : html`<button type="button" class="btn btn-ghost btn-xs" onClick=${() => viewEvent(e)}>View</button>`}</td></tr>`; })}
              ${log.length === 0 && html`<tr><td colspan="5">${h(EM.Empty, { icon: 'circle-check', title: 'No failed deliveries', sub: 'Every endpoint is answering with 2xx.' })}</td></tr>`}</tbody>
          </table></div>
        </${MW.Section}>
        <${MW.Section} id="logs" flush title="Recent API requests" sub=${(sandbox ? 'Test' : 'Live') + ' key · Tue, 10 Nov 2026'} style="flex:2 1 360px">
          <div class="table-wrap" style="max-height:440px;overflow:auto"><table class="table compact">
            <thead><tr><th>Request</th><th>Result</th></tr></thead>
            <tbody>${s.apiLog.slice(0, 14).map((r, i) => html`<tr key=${i}><td><div class="row gap-6" style="min-width:0"><span class=${'tag ' + (r.method === 'GET' ? 'info' : 'ok')}>${r.method}</span><span class="mono ellipsis" style="font-size:12px;max-width:220px" title=${r.path}>${r.path}</span></div><span class="sub tnum" style="display:block">${r.time} · ${r.ms} ms</span></td><td class="nowrap">${h(EM.Pill, { tone: codeTone(r.code) }, r.code === 200 ? '200 OK' : r.code === 201 ? '201 Created' : String(r.code))}${r.note ? html`<span class="sub" style="display:block">${r.note}</span>` : null}</td></tr>`)}</tbody>
          </table></div>
        </${MW.Section}>
      </div>

      <${MW.Section} id="quick" title="Quick start" sub=${'Book the Central Kitchen run from your own system · base URL ' + base}
          right=${html`<${EM.Tabs} kind="seg" value=${call} onChange=${setCall} tabs=${[{ id: 'quote', label: '1. Get a quote' }, { id: 'order', label: '2. Create the order' }]} />`}>
        <div class="row-t wrap gap-16">
          <div class="col gap-8" style="flex:3 1 520px;min-width:0">
            <${EM.Tabs} value=${lang} onChange=${setLang} tabs=${[{ id: 'curl', label: 'curl' }, { id: 'node', label: 'Node.js' }, { id: 'python', label: 'Python' }]} />
            ${h(MW.Code, { maxHeight: 460, code: CODE[lang], label: (lang === 'curl' ? 'curl' : lang === 'node' ? 'Node.js' : 'Python') + ' sample' })}
          </div>
          <div class="col gap-8" style="flex:2 1 320px;min-width:0">
            <div class="row between" style="height:44px;border-bottom:1px solid var(--line)"><span class="small strong">Response</span>${h(EM.Pill, { tone: 'ok' }, call === 'quote' ? '200 OK' : '201 Created')}</div>
            ${h(MW.Code, { maxHeight: 460, code: RESP, label: 'Response' })}
            <span class="tiny muted">Use your ${sandbox ? 'test' : 'live'} key <span class="mono">${keyHint}</span> as <span class="mono">EASYMOVE_KEY</span>. Send an Idempotency-Key so retries never double-book.</span>
          </div>
        </div>
      </${MW.Section}>

      <${MW.Section} id="integrations" title="Integrations" sub="Send store orders to EasyMove without retyping them.">
        <div class="g-2">${[['shopify', 'Shopify', 'Book a delivery when an order is paid', 'shopping-bag'], ['woo', 'WooCommerce', 'Book deliveries from new store orders', 'store']].map(([id, n, d, ic]) => { const c = dev.integrations[id]; return html`<div key=${id} class="row gap-12" style="border:1px solid var(--line);border-radius:12px;padding:14px">
          <span aria-hidden="true" style=${'width:40px;height:40px;border-radius:10px;display:flex;align-items:center;justify-content:center;' + (c ? 'background:var(--ok-bg);color:var(--ok)' : 'background:var(--paper-alt);color:var(--ink-soft)')}>${EM.icon(ic, 20)}</span>
          <span class="col gap-2 grow" style="min-width:0"><span class="small strong row gap-8">${n}${c && h(EM.Pill, { tone: 'ok' }, 'Connected')}</span><span class="tiny muted ellipsis">${c ? c.store + ' · ' + window.MX.vehicleLabel(c.vehicle) + ' · since ' + fmt.dateShort(c.since) : d}</span></span>
          ${c ? html`<button type="button" class="btn btn-secondary btn-sm" onClick=${async () => { if (await EM.confirm({ title: 'Disconnect ' + n + '?', message: 'New store orders are no longer booked automatically.', danger: true, confirmLabel: 'Disconnect' })) { EM.set((st) => { st.webDev.integrations[id] = null; }); EM.toast(n + ' disconnected', { tone: 'info' }); } }}>Disconnect</button>`
          : html`<button type="button" class="btn btn-dark btn-sm" aria-label=${'Connect ' + n} onClick=${() => EM.modal({ title: 'Connect ' + n, sub: d, render: (close) => h(ConnectForm, { close, which: id }) })}>Connect</button>`}
        </div>`; })}</div>
      </${MW.Section}>
    </${window.MW.Shell}>`;
  }

  EM.screen('/web/developers', Developers, { code: 'W09', title: 'Developers', flow: 'web', surface: 'web', layout: 'web' });
})();
