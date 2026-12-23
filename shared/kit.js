/* EasyMove mockup kit — core runtime, components and layouts.
   Classic script (works from file://). Depends on vendor/preact-htm.js and vendor/lucide.min.js.
   See shared/KIT.md for the API guide. */
(function () {
  'use strict';
  const P = window.htmPreact;
  const { h, html, render, useState, useEffect, useRef, useMemo, useCallback, useLayoutEffect, useContext, createContext, useErrorBoundary } = P;
  const EM = (window.EM = window.EM || {});
  Object.assign(EM, { h, html, render, useState, useEffect, useRef, useMemo, useCallback, useLayoutEffect, useContext, createContext });

  /* ------------------------------------------------------------------ utils */
  EM.cx = (...a) => a.flat().filter(Boolean).join(' ');
  EM.clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
  EM.uid = (p = 'id') => p + Math.random().toString(36).slice(2, 9);
  EM.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  EM.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  EM.sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + (Number(f(x)) || 0), 0);
  EM.round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  EM.groupBy = (arr, f) => arr.reduce((m, x) => { const k = typeof f === 'function' ? f(x) : x[f]; (m[k] = m[k] || []).push(x); return m; }, {});
  EM.get = (o, path) => String(path).split('.').reduce((v, k) => (v == null ? v : v[k]), o);

  EM.rng = function (seed = 1) {
    let a = seed >>> 0;
    const next = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return {
      next,
      int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
      float: (lo, hi, dp = 2) => Number((lo + next() * (hi - lo)).toFixed(dp)),
      pick: (arr) => arr[Math.floor(next() * arr.length)],
      chance: (p) => next() < p,
      shuffle: (arr) => { const b = arr.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; },
      weighted: (pairs) => { const tot = pairs.reduce((s, p) => s + p[1], 0); let r = next() * tot; for (const p of pairs) { r -= p[1]; if (r <= 0) return p[0]; } return pairs[pairs.length - 1][0]; },
    };
  };

  /* ------------------------------------------------------------------ format */
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const pad2 = (n) => String(n).padStart(2, '0');
  const parseISO = (iso) => { const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  EM.TODAY = '2026-11-10';
  EM.addDays = (iso, n) => { const d = parseISO(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  EM.daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
  const fmt = (EM.fmt = {
    money(n, o = {}) {
      if (n == null || n === '' || isNaN(n)) return '—';
      const dp = o.dp != null ? o.dp : 2;
      const v = Number(n);
      const s = Math.abs(v).toLocaleString('en-SG', { minimumFractionDigits: dp, maximumFractionDigits: dp });
      const sign = v < 0 ? '−' : o.sign && v > 0 ? '+' : '';
      return sign + 'S$' + s;
    },
    num: (n, dp = 0) => (n == null || isNaN(n) ? '—' : Number(n).toLocaleString('en-SG', { minimumFractionDigits: dp, maximumFractionDigits: dp })),
    pct: (n, dp = 1) => (n == null || isNaN(n) ? '—' : Number(n).toFixed(dp) + '%'),
    compact(n) { const a = Math.abs(n); if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M'; if (a >= 1e3) return (n / 1e3).toFixed(a >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K'; return String(Math.round(n)); },
    date: (iso) => { const d = parseISO(iso); return `${DOW[d.getUTCDay()]}, ${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; },
    dateMed: (iso) => { const d = parseISO(iso); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; },
    dateShort: (iso) => { const d = parseISO(iso); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; },
    dayShort: (iso) => { const d = parseISO(iso); return `${DOW[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; },
    dow: (iso) => DOW[parseISO(iso).getUTCDay()],
    month: (iso) => { const d = parseISO(iso); return `${MONL[d.getUTCMonth()]} ${d.getUTCFullYear()}`; },
    monthShort: (iso) => { const d = parseISO(iso); return `${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; },
    hm: (mins) => { const m = ((Math.round(mins) % 1440) + 1440) % 1440; return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60); },
    toMins: (hm) => { const [a, b] = String(hm).split(':').map(Number); return a * 60 + (b || 0); },
    dur: (mins) => { const m = Math.max(0, Math.round(mins)); const hh = Math.floor(m / 60), mm = m % 60; return hh ? `${hh}h ${pad2(mm)}m` : `${mm} min`; },
    mmss: (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + pad2(s % 60); },
    ms: (s) => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60); return m ? `${m} m ${pad2(s % 60)} s` : `${s} s`; },
    initials: (name) => String(name || '?').replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean).filter((w) => !/^(bin|binte|bte|s\/o|d\/o|a\/l|a\/p)$/i.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase(),
    plural: (n, one, many) => `${fmt.num(n)} ${n === 1 ? one : many || one + 's'}`,
    phone: (p) => String(p).replace(/^(\+65)?\s*(\d{4})\s*(\d{4})$/, '+65 $2 $3'),
    mask: (s, keep = 4) => '•• ' + String(s).slice(-keep),
    km: (n) => Number(n).toFixed(1) + ' km',
    kg: (n) => fmt.num(n) + ' kg',
  });

  /* ------------------------------------------------------------------ demo clock */
  const clock = { start: 9 * 60 + 48, t0: Date.now(), speed: 1 };
  EM.setClock = (hm, speed = 1) => { clock.start = typeof hm === 'number' ? hm : fmt.toMins(hm); clock.t0 = Date.now(); clock.speed = speed; };
  EM.nowMins = () => clock.start + ((Date.now() - clock.t0) / 60000) * clock.speed;
  EM.nowHM = () => fmt.hm(EM.nowMins());

  /* ------------------------------------------------------------------ icons */
  const ICONS = (window.lucide && window.lucide.icons) || {};
  const pascal = (n) => String(n).replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());
  const warned = {};
  EM.Icon = function Icon({ name, size = 20, stroke = 2, color, style, fill, class: cls, label }) {
    const node = ICONS[name] || ICONS[pascal(name)];
    if (!node) { if (!warned[name]) { warned[name] = 1; console.warn('[EM] unknown icon "' + name + '"'); } return h('span', { style: `display:inline-block;width:${size}px;height:${size}px;flex:none` }); }
    const kids = node[2] || [];
    return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: fill || 'none', stroke: color || 'currentColor', 'stroke-width': stroke, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': label ? undefined : 'true', 'aria-label': label, role: label ? 'img' : undefined, class: cls, style: Object.assign({ flex: 'none' }, typeof style === 'object' ? style : {}) }, kids.map(([t, a], i) => h(t, Object.assign({ key: i }, a))));
  };
  EM.icon = (name, size = 20, extra) => h(EM.Icon, Object.assign({ name, size }, extra));
  EM.hasIcon = (name) => !!(ICONS[name] || ICONS[pascal(name)]);

  /* ------------------------------------------------------------------ store */
  const store = { s: {}, subs: new Set(), key: 'em-mockup', seeds: [], timer: null };
  EM.seed = (key, val) => { store.seeds.push([key, val]); };
  function buildInitial() {
    const s = {};
    store.seeds.forEach(([k, v]) => { const val = typeof v === 'function' ? v(s) : EM.clone(v); if (k === '*') Object.assign(s, val); else s[k] = val; });
    return s;
  }
  function persistSoon() {
    clearTimeout(store.timer);
    store.timer = setTimeout(() => { try { localStorage.setItem(store.key, JSON.stringify(store.s)); } catch (e) { /* storage unavailable */ } }, 250);
  }
  function notify() { store.subs.forEach((f) => f()); }
  EM.state = () => store.s;
  EM.set = (fn) => { if (typeof fn === 'function') fn(store.s); else if (fn) Object.assign(store.s, fn); notify(); persistSoon(); };
  EM.useStore = () => {
    const [, force] = useState(0);
    useEffect(() => { const cb = () => force((x) => x + 1); store.subs.add(cb); return () => store.subs.delete(cb); }, []);
    return store.s;
  };
  EM.resetDemo = (path) => {
    try { localStorage.removeItem(store.key); } catch (e) { /* ignore */ }
    try { sessionStorage.clear(); } catch (e) { /* ignore */ }
    location.hash = '#' + (path || CFG.home);
    location.reload();
  };

  /* ------------------------------------------------------------------ router */
  const routes = (EM.routes = []);
  EM.screen = (path, comp, meta = {}) => { routes.push({ path, comp, meta: Object.assign({}, meta), parts: path.split('/').filter(Boolean) }); };
  function parseHash() {
    const raw = location.hash.slice(1) || '/';
    const qi = raw.indexOf('?');
    const p = qi >= 0 ? raw.slice(0, qi) : raw;
    const q = qi >= 0 ? raw.slice(qi + 1) : '';
    const query = {};
    q.split('&').filter(Boolean).forEach((kv) => { const [k, v = ''] = kv.split('='); try { query[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { query[k] = v; } });
    return { path: p.startsWith('/') ? p : '/' + p, query };
  }
  function matchRoute(path) {
    const segs = path.split('/').filter(Boolean);
    let best = null, bestScore = -1;
    for (const r of routes) {
      if (r.parts.length !== segs.length) continue;
      let score = 0, ok = true; const params = {};
      for (let i = 0; i < r.parts.length; i++) {
        const p = r.parts[i];
        if (p[0] === ':') { try { params[p.slice(1)] = decodeURIComponent(segs[i]); } catch (e) { params[p.slice(1)] = segs[i]; } score += 1; }
        else if (p === segs[i]) score += 3;
        else { ok = false; break; }
      }
      if (ok && score > bestScore) { best = { route: r, params }; bestScore = score; }
    }
    return best;
  }
  let routeState = null;
  const routeSubs = new Set();
  const navStack = [];
  function computeRoute() { const { path, query } = parseHash(); const m = matchRoute(path); return { path, query, match: m, meta: m ? m.route.meta : {}, params: m ? m.params : {} }; }
  function onHash() {
    const prev = routeState;
    routeState = computeRoute();
    if (navStack.length > 1 && navStack[navStack.length - 2] === routeState.path) navStack.pop();
    else if (!prev || prev.path !== routeState.path) navStack.push(routeState.path);
    routeSubs.forEach((f) => f());
  }
  EM.go = (path, opts = {}) => {
    if (opts.replace) { history.replaceState(null, '', '#' + path); if (navStack.length) navStack[navStack.length - 1] = path.split('?')[0]; routeState = computeRoute(); routeSubs.forEach((f) => f()); }
    else if (location.hash === '#' + path) { routeSubs.forEach((f) => f()); }
    else location.hash = path;
  };
  EM.back = (fallback) => { if (navStack.length > 1) history.back(); else EM.go(fallback || CFG.home, { replace: true }); };
  EM.href = (path) => '#' + path;
  EM.route = () => routeState;
  EM.useRoute = () => { const [, f] = useState(0); useEffect(() => { const cb = () => f((x) => x + 1); routeSubs.add(cb); return () => routeSubs.delete(cb); }, []); return routeState; };

  /* ------------------------------------------------------------------ config + assets + demo actions */
  let CFG = { id: 'app', name: 'EasyMove', home: '/', layout: 'phone', assetBase: '../assets/', flows: [], tabs: [], demo: [] };
  let LAYOUT = 'phone';
  EM.config = () => CFG;
  EM.layout = () => LAYOUT;
  EM.asset = (f) => (CFG.assetBase || '../assets/') + f;
  const demoActions = [];
  EM.demoAction = (a) => { demoActions.push(a); };

  /* ------------------------------------------------------------------ hooks */
  EM.useInterval = (fn, ms) => {
    const ref = useRef(fn); ref.current = fn;
    useEffect(() => { if (ms == null || ms === false) return; const t = setInterval(() => ref.current(), ms); return () => clearInterval(t); }, [ms]);
  };
  EM.useTimeout = (fn, ms) => {
    const ref = useRef(fn); ref.current = fn;
    useEffect(() => { if (ms == null || ms === false) return; const t = setTimeout(() => ref.current(), ms); return () => clearTimeout(t); }, [ms]);
  };
  EM.useNow = (ms = 1000) => { const [n, setN] = useState(Date.now()); EM.useInterval(() => setN(Date.now()), ms); return n; };
  EM.useCountdown = (seconds, opts = {}) => {
    const { onDone, running = true } = opts;
    const [left, setLeft] = useState(seconds);
    const done = useRef(onDone); done.current = onDone;
    useEffect(() => { setLeft(seconds); }, [seconds, opts.key]);
    useEffect(() => {
      if (!running) return;
      if (left <= 0) { done.current && done.current(); return; }
      const t = setTimeout(() => setLeft((l) => l - 1), 1000);
      return () => clearTimeout(t);
    }, [left, running]);
    return left;
  };
  EM.useSize = (ref) => {
    const [s, setS] = useState({ w: 0, h: 0 });
    useLayoutEffect(() => {
      const el = ref.current; if (!el) return;
      const upd = () => setS({ w: el.clientWidth, h: el.clientHeight });
      upd();
      if (!window.ResizeObserver) return;
      const ro = new ResizeObserver(upd); ro.observe(el); return () => ro.disconnect();
    }, []);
    return s;
  };
  EM.useToggle = (init = false) => { const [v, setV] = useState(init); return [v, () => setV((x) => !x), setV]; };

  /* ------------------------------------------------------------------ overlays */
  const ov = { list: [], toasts: [], push: null, subs: new Set() };
  const ovNotify = () => ov.subs.forEach((f) => f());
  EM.modal = (o) => {
    const id = EM.uid('m'); let done = false;
    const close = (val) => { ov.list = ov.list.filter((m) => m.id !== id); ovNotify(); if (!done) { done = true; o.onClose && o.onClose(val); } };
    ov.list = ov.list.concat([Object.assign({ kind: 'modal' }, o, { id, close })]);
    ovNotify();
    return close;
  };
  EM.sheet = (o) => EM.modal(Object.assign({}, o, { kind: 'sheet' }));
  EM.drawer = (o) => EM.modal(Object.assign({}, o, { kind: 'drawer' }));
  EM.fullscreen = (o) => EM.modal(Object.assign({ static: true }, o, { kind: 'full' }));
  EM.closeAll = () => { const l = ov.list.slice(); l.forEach((m) => m.close()); };
  EM.toast = (msg, o = {}) => {
    const id = EM.uid('t');
    ov.toasts = ov.toasts.concat([Object.assign({ id, msg, tone: 'success' }, o)]).slice(-3);
    ovNotify();
    setTimeout(() => { ov.toasts = ov.toasts.filter((t) => t.id !== id); ovNotify(); }, o.ms || 3200);
  };
  EM.push = (o) => {
    const id = EM.uid('p'); ov.push = Object.assign({ id }, o); ovNotify();
    setTimeout(() => { if (ov.push && ov.push.id === id) { ov.push = null; ovNotify(); } }, o.ms || 6000);
  };
  EM.dismissPush = () => { if (ov.push) { ov.push = null; ovNotify(); } };
  EM.confirm = (o) => new Promise((res) => {
    EM.modal({
      kind: o.kind || (LAYOUT === 'phone' ? 'sheet' : 'modal'), size: o.size || 'sm', title: o.title, sub: o.sub,
      onClose: (v) => res(v == null ? false : v),
      render: (close) => h(ConfirmBody, { o, close }),
    });
  });
  function ConfirmBody({ o, close }) {
    const inp = o.input;
    const [v, setV] = useState(inp && inp.value != null ? inp.value : inp && inp.type === 'select' && inp.options ? '' : '');
    const need = inp && inp.required !== false && !String(v).trim();
    const field = !inp ? null : inp.type === 'select'
      ? html`<select class="select" value=${v} onChange=${(e) => setV(e.target.value)}><option value="">${inp.placeholder || 'Choose…'}</option>${inp.options.map((op) => html`<option value=${op.value || op}>${op.label || op}</option>`)}</select>`
      : inp.multiline
        ? html`<textarea class="textarea" placeholder=${inp.placeholder || ''} value=${v} onInput=${(e) => setV(e.target.value)}></textarea>`
        : html`<input class="input" placeholder=${inp.placeholder || ''} value=${v} onInput=${(e) => setV(e.target.value)} />`;
    return html`
      <div class="modal-bd col gap-12">
        ${o.message && html`<p class="body muted">${o.message}</p>`}
        ${o.content}
        ${inp && html`<label class="field"><span class="label">${inp.label}</span>${field}${inp.hint && html`<span class="hint">${inp.hint}</span>`}</label>`}
      </div>
      <div class="modal-ft">
        <button type="button" class="btn btn-secondary" onClick=${() => close(false)}>${o.cancelLabel || 'Cancel'}</button>
        <button type="button" class=${'btn ' + (o.danger ? 'btn-danger-solid' : o.confirmKind ? 'btn-' + o.confirmKind : 'btn-primary')} disabled=${need} onClick=${() => close(inp ? v : true)}>${o.confirmLabel || 'Confirm'}</button>
      </div>`;
  }
  EM.ModalHead = ({ title, sub, close, icon }) => html`
    <div class="modal-hd">
      ${icon}
      <div class="grow col gap-2"><span class="mt">${title}</span>${sub && html`<span class="small muted">${sub}</span>`}</div>
      ${close && html`<button type="button" class="icon-btn round mclose" aria-label="Close" onClick=${() => close()}>${EM.icon('x', 20)}</button>`}
    </div>`;

  function ModalView({ m }) {
    const ref = useRef();
    useEffect(() => {
      const el = ref.current; if (!el) return;
      const f = el.querySelector('[autofocus]') || el.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]),textarea,select');
      if (f) { try { f.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    }, []);
    if (m.kind === 'full') return html`<div class="full-ov" ref=${ref}>${m.render ? m.render(m.close) : m.body}</div>`;
    const cls = m.kind === 'sheet' ? 'sheet' : m.kind === 'drawer' ? EM.cx('drawer', m.size) : EM.cx('modal', m.size);
    const body = m.render ? m.render(m.close) : html`<div class="modal-bd">${typeof m.body === 'function' ? m.body(m.close) : m.body}</div>`;
    return html`
      <div class=${cls} role="dialog" aria-modal="true" aria-label=${m.title || 'Dialog'} ref=${ref}>
        ${m.kind === 'sheet' && html`<span class="grab" aria-hidden="true"></span>`}
        ${m.title && h(EM.ModalHead, { title: m.title, sub: m.sub, close: m.static ? null : m.close, icon: m.icon })}
        ${body}
        ${m.actions && html`<div class="modal-ft">${m.actions.filter(Boolean).map((a) => html`<button type="button" class=${'btn ' + (a.kind ? 'btn-' + a.kind : 'btn-secondary')} disabled=${a.disabled} onClick=${() => (a.onClick ? a.onClick(m.close) : m.close())}>${a.icon && EM.icon(a.icon, 18)}${a.label}</button>`)}</div>`}
      </div>`;
  }
  function OverlayHost({ fixed }) {
    const [, f] = useState(0);
    useEffect(() => { const cb = () => f((x) => x + 1); ov.subs.add(cb); return () => ov.subs.delete(cb); }, []);
    const p = ov.push;
    return html`
      ${ov.list.map((m, i) => html`
        <div class=${EM.cx('ov', fixed && 'fixed')} key=${m.id} style=${'z-index:' + (100 + i)}>
          ${m.kind !== 'full' && html`<div class="ov-backdrop" onClick=${() => !m.static && m.close()}></div>`}
          <${ModalView} m=${m} />
        </div>`)}
      <div class=${EM.cx('toasts', fixed && 'fixed')} role="status" aria-live="polite">
        ${ov.toasts.map((t) => html`<div class=${'toast ' + (t.tone || '')} key=${t.id}>
          <span class="tico">${EM.icon(t.icon || (t.tone === 'danger' ? 'circle-alert' : t.tone === 'warn' ? 'triangle-alert' : t.tone === 'info' ? 'info' : 'circle-check'), 18)}</span>
          <span class="col">${t.msg}${t.sub && html`<span class="tsub">${t.sub}</span>`}</span></div>`)}
      </div>
      ${p && html`<button type="button" class="push" key=${p.id} style=${fixed ? 'position:fixed;left:auto;right:20px;top:76px;width:380px' : ''}
          onClick=${() => { ov.push = null; ovNotify(); if (p.href) EM.go(p.href); if (p.onClick) p.onClick(); }}>
          <span class=${p.iconName ? 'pico' : 'pico app'}>${p.iconName ? html`<span style="color:#fff;display:flex">${EM.icon(p.iconName, 20)}</span>` : html`<img src=${EM.asset('icon-512.png')} alt="" />`}</span>
          <span class="grow col gap-2"><span class="row between gap-8"><b class="small">${p.title}</b><span class="micro muted">${p.time || 'now'}</span></span><span class="small muted" style="color:#424242">${p.body}</span></span>
        </button>`}`;
  }
  EM.OverlayHost = OverlayHost;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ov.list.length) { const top = ov.list[ov.list.length - 1]; if (!top.static) top.close(); }
  });

  /* ------------------------------------------------------------------ small components */
  EM.Logo = ({ white, height = 24, style }) => html`<img src=${EM.asset(white ? 'logo-white.png' : 'logo.png')} alt="EasyMove" style=${'height:' + height + 'px;width:auto;' + (style || '')} />`;
  EM.AppIcon = ({ size = 40, radius }) => html`<img src=${EM.asset('icon-512.png')} alt="" style=${`width:${size}px;height:${size}px;border-radius:${radius != null ? radius : size * 0.24}px`} />`;

  EM.toneOf = (s) => {
    const t = String(s || '').toLowerCase();
    if (/(inactive|not started|deactivat|unassigned)/.test(t)) return 'neutral';
    if (/(invalid|unverified|unmatched|unreachable)/.test(t)) return t.includes('unverified') ? 'warn' : 'danger';
    if (/(fail|cancel|overdue|sos|suspend|reject|delay|expired|block|declin|fraud|breach|late|lost|damage|banned|terminated|critical|returned|disput|error|stationary|down)/.test(t)) return 'danger';
    if (/(wait|pending|review|expir|matching|finding|need|attention|unpaid|hold|appeal|open|low|partial|due|investig|flag|escalat|warning|draft ready|requested|awaiting|queued|retry|in progress review|probation|high)/.test(t)) return 'warn';
    if (/(transit|picked|en route|assigned|accepted|confirmed|progress|arriv|on the way|heading|processing|sent|issued|on a job|to pickup|to drop|out for|busy|running|scheduled-confirmed|submitted)/.test(t)) return 'info';
    if (/(deliver|complet|approv|paid|valid|active|online|verified|pass|resolv|success|released|enabled|on time|published|ready|settled|healthy|good|cleared|available|current|idle ok|signed|refunded|credited|live|connected|normal)/.test(t)) return 'ok';
    return 'neutral';
  };
  EM.Pill = ({ tone, children, dot = true, live, title, class: c }) => html`<span class=${EM.cx('pill', tone || 'neutral', !dot && 'nodot', live && 'live', c)} title=${title}>${children}</span>`;
  EM.Status = ({ s, tone, live }) => html`<span class=${EM.cx('pill', tone || EM.toneOf(s), live && 'live')}>${s}</span>`;
  EM.Tag = ({ tone, children, icon }) => html`<span class=${EM.cx('tag', tone)}>${icon && EM.icon(icon, 12)}${children}</span>`;
  EM.Chip = ({ on, onClick, children, icon, sm, disabled }) => html`<button type="button" class=${EM.cx('chip', on && 'on', sm && 'sm')} aria-pressed=${!!on} disabled=${disabled} onClick=${onClick}>${on ? EM.icon('check', 15, { stroke: 2.6 }) : icon ? EM.icon(icon, 15) : null}${children}</button>`;
  EM.Switch = ({ on, onChange, label, sub, disabled, id }) => {
    const sw = html`<button type="button" role="switch" id=${id} aria-checked=${!!on} aria-label=${typeof label === 'string' ? label : undefined} class="switch" disabled=${disabled} onClick=${(e) => { e.stopPropagation(); onChange && onChange(!on); }}></button>`;
    if (!label) return sw;
    return html`<div class="row gap-12 between" style="min-height:44px"><div class="col gap-2 grow"><span class="h3" style="font-size:14px">${label}</span>${sub && html`<span class="tiny muted">${sub}</span>`}</div>${sw}</div>`;
  };
  EM.Field = ({ label, hint, error, children, required, optional, class: c, style }) => html`
    <label class=${EM.cx('field', c)} style=${style}>
      ${label && html`<span class="label">${label}${required && html`<span class="req" aria-hidden="true">*</span>`}${optional && html` <span class="opt">(optional)</span>`}</span>`}
      ${children}
      ${error ? html`<span class="err">${EM.icon('circle-alert', 14)}${error}</span>` : hint && html`<span class="hint">${hint}</span>`}
    </label>`;
  EM.Search = ({ value, onInput, placeholder = 'Search', sm, style, autoFocus }) => html`
    <div class="input-wrap" style=${style}>
      <span class="lead">${EM.icon('search', 18)}</span>
      <input class=${EM.cx('input', sm && 'sm')} type="search" placeholder=${placeholder} aria-label=${placeholder} value=${value} autoFocus=${autoFocus} onInput=${(e) => onInput(e.target.value)} />
    </div>`;
  EM.Avatar = ({ name, size = 32, tone, title }) => html`<span class=${EM.cx('avatar', tone)} title=${title || name} style=${`width:${size}px;height:${size}px;font-size:${Math.max(10, Math.round(size * 0.38))}px`}>${fmt.initials(name)}</span>`;
  EM.Steps = ({ n, i }) => html`<div class="steps" role="progressbar" aria-valuemin="1" aria-valuemax=${n} aria-valuenow=${i} aria-label=${'Step ' + i + ' of ' + n}>${Array.from({ length: n }, (_, k) => html`<span class=${k < i ? 'on' : ''} key=${k}></span>`)}</div>`;
  EM.Progress = ({ value, max = 100, tone, thin, label }) => html`<div class=${EM.cx('progress', tone, thin && 'thin')} role="progressbar" aria-valuenow=${value} aria-valuemax=${max} aria-label=${label}><span style=${'width:' + EM.clamp((value / max) * 100, 0, 100) + '%'}></span></div>`;
  EM.Stars = ({ value = 0, onChange, size = 28 }) => html`<div class=${EM.cx('stars', !onChange && 'ro')} role=${onChange ? 'radiogroup' : 'img'} aria-label=${'Rating ' + value + ' of 5'}>${[1, 2, 3, 4, 5].map((n) => html`<button type="button" key=${n} class=${n <= value ? 'on' : ''} aria-label=${n + ' star' + (n > 1 ? 's' : '')} disabled=${!onChange} onClick=${() => onChange && onChange(n)}>${EM.icon('star', size, { fill: n <= value ? 'currentColor' : 'none', stroke: 1.6 })}</button>`)}</div>`;
  EM.Kpi = ({ label, value, sub, badge, href, onClick, delta, children, style }) => {
    const tag = href ? 'a' : onClick ? 'button' : 'div';
    return h(tag, { class: 'kpi', href: href ? '#' + href.replace(/^#/, '') : undefined, onClick, type: onClick ? 'button' : undefined, style: (onClick ? 'text-align:left;cursor:pointer;font:inherit;' : '') + (style || '') },
      html`<span class="kl"><span>${label}</span>${badge}</span>
        <span class="row-b gap-8 wrap"><span class="kpi-n">${value}</span>${delta && html`<span class=${'delta ' + (String(delta).startsWith('-') || String(delta).startsWith('−') ? 'down' : 'up')}>${EM.icon(String(delta).startsWith('-') || String(delta).startsWith('−') ? 'trending-down' : 'trending-up', 14)}${delta}</span>`}</span>
        ${sub && html`<span class="ks">${sub}</span>`}${children}`);
  };
  EM.RouteBlock = ({ stops = [], numbered }) => {
    const drops = stops.filter((s, i) => !(s.kind === 'pickup' || (s.kind == null && i === 0))).length;
    let n = 0;
    return html`<div class="route">${stops.map((s, i) => {
      const pick = s.kind === 'pickup' || (s.kind == null && i === 0);
      if (!pick) n++;
      const num = !pick && (numbered || drops > 1) ? s.n || n : null;
      return html`<div class="route-row" key=${i}>
        <div class="rdot"><i class=${EM.cx(pick && 'pick', num && 'num', s.done && 'done')}>${num || ''}</i></div>
        <div class="grow col gap-2" style="min-width:0">
          <div class="row between gap-8"><span class="rname ellipsis">${s.name}</span>${s.right}</div>
          ${s.address && html`<span class="raddr">${s.address}</span>`}
          ${s.meta && html`<span class="raddr">${s.meta}</span>`}
          ${s.extra}
        </div></div>`;
    })}</div>`;
  };
  EM.Summary = ({ rows = [], total, note, children }) => html`
    <div class="summary">
      ${rows.filter(Boolean).map((r, i) => (Array.isArray(r) ? html`<div class=${'srow ' + (r[2] || '')} key=${i}><span>${r[0]}</span><span>${r[1]}</span></div>` : r))}
      ${total && html`<div class="stotal"><span>${total[0]}</span><span>${total[1]}</span></div>`}
      ${note && html`<div class="tiny muted">${note}</div>`}
      ${children}
    </div>`;
  EM.Timeline = ({ items = [] }) => html`<div class="tl">${items.map((it, i) => html`
    <div class=${'tl-item ' + (it.state || 'done')} key=${i}>
      <span class="tl-dot"></span>
      ${it.time != null && html`<span class="tl-time">${it.time}</span>`}
      <div class="grow col gap-2" style="min-width:0"><span class="tl-title small strong">${it.title}</span>${it.sub && html`<span class="tiny muted">${it.sub}</span>`}${it.extra}</div>
      ${it.right}
    </div>`)}</div>`;
  EM.Empty = ({ icon = 'inbox', title, sub, action }) => html`<div class="empty"><span class="eico">${EM.icon(icon, 26)}</span><span class="et">${title}</span>${sub && html`<span class="small">${sub}</span>`}${action && html`<div class="mt-8">${action}</div>`}</div>`;
  EM.Note = ({ tone = 'info', icon, children, title }) => html`<div class=${'note ' + tone}>${EM.icon(icon || (tone === 'warn' ? 'triangle-alert' : tone === 'danger' ? 'circle-alert' : tone === 'ok' ? 'circle-check' : 'info'), 18)}<div class="col gap-2">${title && html`<b>${title}</b>`}<span>${children}</span></div></div>`;
  EM.Tabs = ({ tabs, value, onChange, kind = 'underline', block, class: c, style }) => {
    const list = tabs.map((t) => (typeof t === 'string' ? { id: t, label: t } : t));
    if (kind !== 'underline') {
      const base = kind === 'ink' ? 'seg-ink' : 'seg';
      return html`<div class=${EM.cx(base, kind === 'seg-red' && 'red', block && 'block', c)} style=${style} role="tablist">${list.map((t) => html`<button type="button" key=${t.id} role="tab" aria-selected=${value === t.id} class=${value === t.id ? 'on' : ''} onClick=${() => onChange(t.id)}>${t.icon && EM.icon(t.icon, 16)}${t.label}${t.count != null && html`<span class="tiny" style="opacity:.7">${t.count}</span>`}</button>`)}</div>`;
    }
    return html`<div class=${EM.cx('tabs', c)} style=${style} role="tablist">${list.map((t) => html`<button type="button" key=${t.id} role="tab" aria-selected=${value === t.id} class=${EM.cx('tab', value === t.id && 'on')} onClick=${() => onChange(t.id)}>${t.icon && EM.icon(t.icon, 16)}${t.label}${t.count != null && html`<span class="badge">${t.count}</span>`}</button>`)}</div>`;
  };
  EM.Menu = ({ items = [], label, icon = 'chevron-down', btnClass = 'btn btn-secondary btn-sm', align = 'right', trigger, up, width, ariaLabel }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef();
    useEffect(() => {
      if (!open) return;
      const f = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
      document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f);
    }, [open]);
    const toggle = (e) => { if (e) e.stopPropagation(); setOpen((o) => !o); };
    return html`<div class="menu-wrap" ref=${ref}>
      ${trigger ? trigger(toggle, open) : html`<button type="button" class=${btnClass} aria-label=${ariaLabel} aria-haspopup="menu" aria-expanded=${open} onClick=${toggle}>${label}${icon && EM.icon(icon, 16)}</button>`}
      ${open && html`<div class=${EM.cx('menu', align, up && 'up')} role="menu" style=${width ? 'min-width:' + width + 'px' : ''}>
        ${items.filter(Boolean).map((it, i) => (it === '-' || it.divider ? html`<div class="mdiv" key=${i}></div>` : it.header ? html`<div class="mhd" key=${i}>${it.header}</div>` :
          html`<button type="button" role="menuitem" key=${i} class=${it.danger ? 'danger' : ''} disabled=${it.disabled} onClick=${(e) => { e.stopPropagation(); setOpen(false); it.onClick && it.onClick(); if (it.href) EM.go(it.href); }}>${it.icon && EM.icon(it.icon, 16)}<span class="grow">${it.label}</span>${it.right}</button>`))}
      </div>`}
    </div>`;
  };
  EM.Otp = ({ length = 6, value = '', onChange, autoFocus, error, onComplete, mask }) => {
    const refs = useRef([]);
    const cur = useRef(value);
    cur.current = value; /* latest value even inside handlers fired before the re-render */
    useEffect(() => { if (autoFocus && refs.current[0]) refs.current[Math.min(value.length, length - 1)].focus({ preventScroll: true }); }, []);
    const focusAt = (i) => { const el = refs.current[EM.clamp(i, 0, length - 1)]; if (el && document.activeElement !== el) el.focus({ preventScroll: true }); };
    const onInput = (e) => {
      const idx = refs.current.indexOf(e.target);
      const digits = e.target.value.replace(/\D/g, '');
      const before = cur.current;
      if (!digits) { e.target.value = before[idx] || ''; return; }
      const nv = (before + digits.slice(before[idx] ? 1 : 0)).slice(0, length) || before;
      cur.current = nv;
      e.target.value = nv[idx] || '';
      onChange && onChange(nv);
      if (nv.length === length) { onComplete && onComplete(nv); refs.current[length - 1] && refs.current[length - 1].blur(); } else focusAt(nv.length);
    };
    const onKey = (e) => { if (e.key === 'Backspace') { e.preventDefault(); const nv = cur.current.slice(0, -1); cur.current = nv; onChange && onChange(nv); focusAt(nv.length); } };
    return html`<div class=${EM.cx('otp', error && 'err')} role="group" aria-label="One-time code">
      ${Array.from({ length }, (_, i) => html`<input key=${i} ref=${(el) => (refs.current[i] = el)} inputmode="numeric" autocomplete="one-time-code" aria-label=${'Digit ' + (i + 1)}
        value=${mask && value[i] ? '•' : value[i] || ''} onFocus=${() => { const want = Math.min(cur.current.length, length - 1); if (i !== want) focusAt(want); }} onInput=${onInput} onKeyDown=${onKey} />`)}
    </div>`;
  };
  EM.SignaturePad = ({ height = 180, onChange, placeholder = 'Sign here' }) => {
    const cv = useRef(); const drawing = useRef(false); const last = useRef(null);
    const [inked, setInked] = useState(false);
    useLayoutEffect(() => { const c = cv.current; c.width = c.offsetWidth * 2; c.height = c.offsetHeight * 2; }, []);
    const pos = (e) => { const c = cv.current; const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * (c.width / r.width), (e.clientY - r.top) * (c.height / r.height)]; };
    const down = (e) => { drawing.current = true; last.current = pos(e); try { cv.current.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } };
    const move = (e) => {
      if (!drawing.current) return;
      const ctx = cv.current.getContext('2d'); const p = pos(e);
      ctx.strokeStyle = '#1B2A6B'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(last.current[0], last.current[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); last.current = p;
      if (!inked) { setInked(true); onChange && onChange(true); }
    };
    const up = () => { drawing.current = false; };
    const clear = () => { const c = cv.current; c.getContext('2d').clearRect(0, 0, c.width, c.height); setInked(false); onChange && onChange(false); };
    const auto = () => {
      const c = cv.current; const ctx = c.getContext('2d'); const W = c.width, H = c.height;
      ctx.strokeStyle = '#1B2A6B'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath();
      for (let t = 0; t <= 1; t += 0.01) { const x = W * (0.15 + 0.7 * t); const y = H * (0.55 + 0.18 * Math.sin(t * 14) * Math.cos(t * 3) - 0.1 * Math.sin(t * 5)); t === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.stroke(); setInked(true); onChange && onChange(true);
    };
    return html`<div class="sig" style=${'height:' + height + 'px'}>
      <canvas ref=${cv} onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerLeave=${up} aria-label="Signature pad"></canvas>
      <span class="sig-line"></span>
      ${!inked && html`<span class="sig-ph">${placeholder}</span>`}
      <div class="row gap-4" style="position:absolute;right:6px;top:6px">
        ${!inked && html`<button type="button" class="btn btn-ghost btn-xs" onClick=${auto}>Sample signature</button>`}
        ${inked && html`<button type="button" class="btn btn-secondary btn-xs" onClick=${clear}>${EM.icon('eraser', 14)}Clear</button>`}
      </div>
    </div>`;
  };

  /* photos (no stock imagery beyond the site's two photos) */
  const POS = ['15% 82%', '62% 38%', '70% 52%', '22% 68%', '58% 28%', '8% 90%', '66% 45%', '30% 78%', '55% 50%', '75% 30%'];
  const px = (v) => (typeof v === 'number' ? v + 'px' : v);
  EM.Photo = ({ seed = 0, w = 96, h: hh = 96, stamp, kind = 'load', label, onClick, radius, style }) => {
    const box = `width:${px(w)};height:${px(hh)};${radius != null ? 'border-radius:' + radius + 'px;' : ''}${style || ''}`;
    let inner;
    if (kind === 'doc' || kind === 'licence' || kind === 'id' || kind === 'paper') inner = h(DocArt, { kind, seed });
    else if (kind === 'selfie') inner = h(SelfieArt, { seed });
    else if (kind === 'signature') inner = h(SigArt, { seed });
    else {
      const p = POS[seed % POS.length]; const z = 1.35 + (seed % 4) * 0.3;
      inner = html`<img src=${EM.asset(kind === 'hero' ? 'hero.jpg' : 'loading-truck.jpg')} alt=${label || ''} style=${`object-position:${p};transform:scale(${z});transform-origin:${p}`} />`;
    }
    const tag = onClick ? 'button' : 'div';
    return h(tag, { class: 'photo', style: box + (onClick ? 'border:0;padding:0;cursor:zoom-in;' : ''), onClick, type: onClick ? 'button' : undefined, 'aria-label': onClick ? label || 'Open photo' : undefined },
      inner, stamp ? html`<span class="pstamp">${stamp}</span>` : null);
  };
  EM.viewPhoto = (p = {}) => EM.modal({ size: 'lg', title: p.title || 'Photo', sub: p.stamp, body: html`<div style="display:flex;justify-content:center">${h(EM.Photo, Object.assign({}, p, { w: '100%', h: 360, stamp: null }))}</div>` });
  function DocArt({ kind, seed }) {
    const paper = kind === 'paper';
    return html`<svg viewBox="0 0 160 110" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="display:block;background:${paper ? '#F4F1EA' : '#E9EEF5'}">
      ${paper ? html`<rect x="18" y="8" width="124" height="94" rx="3" fill="#fff" stroke="#DDD8CC"/>
        <rect x="28" y="18" width="60" height="7" rx="2" fill="#C4181E" opacity=".75"/>
        ${[34, 44, 54, 64, 74].map((y, i) => html`<rect x="28" y=${y} width=${90 - ((i + seed) % 3) * 18} height="4" rx="2" fill="#C9C9C9"/>`)}
        <rect x="96" y="80" width="36" height="12" rx="2" fill="none" stroke="#1D5FD1" stroke-width="1.5" opacity=".7"/>`
      : html`<rect x="10" y="12" width="140" height="86" rx="8" fill="#fff" stroke="#CDD6E3"/>
        <rect x="10" y="12" width="140" height="18" rx="8" fill=${seed % 2 ? '#1D5FD1' : '#C4181E'} opacity=".85"/>
        <rect x="10" y="24" width="140" height="6" fill=${seed % 2 ? '#1D5FD1' : '#C4181E'} opacity=".85"/>
        <rect x="20" y="38" width="34" height="42" rx="4" fill="#DDE3EC"/>
        <circle cx="37" cy="52" r="8" fill="#B4BFCF"/><path d="M25 78c2-10 22-10 24 0" fill="#B4BFCF"/>
        ${[40, 50, 60, 70].map((y, i) => html`<rect x="62" y=${y} width=${74 - ((i + seed) % 3) * 14} height="5" rx="2.5" fill="#C9D1DD"/>`)}
        <rect x="62" y="84" width="40" height="5" rx="2.5" fill="#212121" opacity=".55"/>`}
    </svg>`;
  }
  function SelfieArt({ seed }) {
    const bg = ['#D9DEE6', '#E4DDD3', '#D6E2DA', '#E2D8DE'][seed % 4];
    return html`<svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style=${'display:block;background:' + bg}>
      <circle cx="50" cy="40" r="18" fill="#9AA3B0"/><path d="M14 104c4-26 18-36 36-36s32 10 36 36z" fill="#9AA3B0"/>
    </svg>`;
  }
  function SigArt({ seed }) {
    return html`<svg viewBox="0 0 200 80" width="100%" height="100%" aria-hidden="true" style="display:block;background:#fff">
      <path d=${seed % 2 ? 'M20 52c12-30 22-34 26-14s-6 26 6 6 18-30 22-10-4 22 10 4 16-16 26-8 14 10 30-6' : 'M22 50c8-24 18-28 20-10s10 14 18-6 16-18 20 0 2 16 16 0 20-14 28-4 12 8 34-10'} fill="none" stroke="#1B2A6B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="16" y1="64" x2="184" y2="64" stroke="#E0E0E0"/>
    </svg>`;
  }
  EM.camera = (o = {}) => EM.fullscreen({ render: (close) => h(CameraView, Object.assign({}, o, { close })) });
  function CameraView({ title = 'Take a photo', hint, kind = 'photo', close, onCapture, confirmLabel = 'Use photo' }) {
    const [shot, setShot] = useState(null);
    const [flash, setFlash] = useState(false);
    const seed = useMemo(() => Math.floor(Math.random() * 10), []);
    const take = () => { setFlash(true); setTimeout(() => { setFlash(false); setShot({ seed, ts: EM.nowHM(), kind }); }, 260); };
    const pk = kind === 'selfie' ? 'selfie' : kind === 'doc' ? 'id' : kind === 'paper' ? 'paper' : 'load';
    const guide = kind === 'selfie' ? 'left:50%;top:44%;width:220px;height:280px;transform:translate(-50%,-50%);border-radius:50%' : kind === 'doc' || kind === 'paper' ? 'left:8%;right:8%;top:30%;height:36%' : 'left:6%;right:6%;top:12%;bottom:12%';
    return html`<div class="cam">
      <div class="row between" style="height:56px;padding:0 8px;flex:none">
        <button type="button" class="icon-btn round" style="color:#fff" aria-label="Close camera" onClick=${() => close()}>${EM.icon('x', 24)}</button>
        <b style="font-size:15px">${title}</b>
        <span class="icon-btn" style="color:#fff">${EM.icon(kind === 'selfie' ? 'scan-face' : 'zap', 20)}</span>
      </div>
      <div class="cam-view">
        ${shot ? h(EM.Photo, { seed: shot.seed, kind: pk, w: '100%', h: '100%', radius: 0 })
        : pk === 'load' ? html`<img class="live" src=${EM.asset('loading-truck.jpg')} alt="" />` : html`<div style="position:absolute;inset:0">${h(EM.Photo, { seed, kind: pk, w: '100%', h: '100%', radius: 0 })}</div>`}
        ${!shot && html`<div class="cam-guide" style=${guide}></div>`}
        ${!shot && hint && html`<div style="position:absolute;left:0;right:0;bottom:18px;text-align:center"><span style="background:rgba(0,0,0,.6);padding:8px 12px;border-radius:999px;font-size:13px">${hint}</span></div>`}
        ${shot && html`<div style="position:absolute;left:12px;bottom:12px;background:rgba(0,0,0,.6);padding:6px 10px;border-radius:8px;font-size:12px">${EM.TODAY_LABEL || 'Tue, 10 Nov 2026'} · ${shot.ts} · GPS tagged</div>`}
        ${flash && html`<div class="cam-flash"></div>`}
      </div>
      <div class="cam-bar">
        ${shot ? html`
          <button type="button" class="btn btn-lg" style="color:#fff;border-color:rgba(255,255,255,.4)" onClick=${() => setShot(null)}>${EM.icon('rotate-ccw', 18)}Retake</button>
          <button type="button" class="btn btn-primary btn-lg" onClick=${() => { close(); onCapture && onCapture(shot); }}>${EM.icon('check', 18)}${confirmLabel}</button>`
        : html`<span style="width:48px"></span><button type="button" class="shutter" aria-label="Take photo" onClick=${take}><span></span></button><span style="width:48px"></span>`}
      </div>
    </div>`;
  }
  EM.TODAY_LABEL = 'Tue, 10 Nov 2026';

  /* ------------------------------------------------------------------ data table */
  EM.DataTable = (props) => {
    const { columns, rows = [], rowKey = 'id', search, filters = [], tabs, pageSize = 10, selectable, bulkActions = [], onRowClick, toolbar, empty = 'Nothing matches these filters', title, sub, initialSort, compact, rowClass, hideFooter, headerRight } = props;
    const [q, setQ] = useState(props.initialQuery || '');
    const [fv, setFv] = useState(props.initialFilters || {});
    const [tab, setTab] = useState(tabs ? tabs.value || tabs.options[0].value : null);
    const [sort, setSort] = useState(initialSort || null);
    const [page, setPage] = useState(0);
    const [sel, setSel] = useState([]);
    const keyOf = (r) => (typeof rowKey === 'function' ? rowKey(r) : r[rowKey]);
    const matchesQ = (r) => {
      if (!q) return true; const ql = q.toLowerCase();
      const keys = (search && search.keys) || columns.map((c) => c.key).filter(Boolean);
      return keys.some((k) => String(EM.get(r, k) == null ? '' : EM.get(r, k)).toLowerCase().includes(ql));
    };
    const matchesF = (r) => filters.every((f) => { const v = fv[f.key]; if (!v) return true; return f.match ? f.match(r, v) : String(EM.get(r, f.key)) === v; });
    const matchesT = (r, t) => !tabs || t === 'all' || (tabs.match ? tabs.match(r, t) : String(EM.get(r, tabs.key)) === t);
    const base = rows.filter((r) => matchesQ(r) && matchesF(r));
    let list = base.filter((r) => matchesT(r, tab));
    if (sort) {
      const col = columns.find((c) => c.key === sort.key) || {};
      const sv = col.sortValue || ((r) => EM.get(r, sort.key));
      list = list.slice().sort((a, b) => { const x = sv(a), y = sv(b); const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true }); return sort.dir === 'desc' ? -c : c; });
    }
    const pages = Math.max(1, Math.ceil(list.length / pageSize));
    const pg = Math.min(page, pages - 1);
    const shown = list.slice(pg * pageSize, pg * pageSize + pageSize);
    useEffect(() => { setPage(0); }, [q, JSON.stringify(fv), tab]);
    const selRows = rows.filter((r) => sel.includes(keyOf(r)));
    const allOn = list.length > 0 && list.every((r) => sel.includes(keyOf(r)));
    const toggleAll = () => setSel(allOn ? [] : list.map(keyOf));
    const toggle = (k) => setSel((s) => (s.includes(k) ? s.filter((x) => x !== k) : s.concat([k])));
    const clickRow = (r, e) => { if (!onRowClick) return; if (e.target.closest('button,a,input,select,label,textarea')) return; onRowClick(r); };
    const sortBy = (c) => { if (c.sort === false || !c.key) return; setSort((s) => (!s || s.key !== c.key ? { key: c.key, dir: c.num ? 'desc' : 'asc' } : s.dir === 'asc' ? { key: c.key, dir: 'desc' } : { key: c.key, dir: 'asc' })); };
    const hasBar = search || filters.length || toolbar;
    return html`<div class="card flush" style="overflow:hidden">
      ${(title || headerRight) && html`<div class="card-hd pad"><div class="col gap-2">${title && html`<h2 class="h2">${title}</h2>`}${sub && html`<span class="tiny muted">${sub}</span>`}</div>${headerRight}</div>`}
      ${tabs && html`<div style="padding:0 8px">${h(EM.Tabs, { tabs: tabs.options.map((o) => ({ id: o.value, label: o.label, count: o.count === false ? null : base.filter((r) => matchesT(r, o.value)).length })), value: tab, onChange: setTab, class: 'no-border' })}</div>`}
      ${hasBar && html`<div class="tbar" style=${tabs ? 'border-top:1px solid var(--line)' : ''}>
        ${search && h(EM.Search, { value: q, onInput: setQ, placeholder: search.placeholder || 'Search', sm: true, style: 'flex:1 1 220px;max-width:340px' })}
        ${filters.map((f) => html`<select key=${f.key} class="select sm" style="width:auto;min-width:140px" aria-label=${f.label} value=${fv[f.key] || ''} onChange=${(e) => setFv(Object.assign({}, fv, { [f.key]: e.target.value }))}>
          <option value="">${f.all || 'All ' + f.label.toLowerCase()}</option>
          ${f.options.map((o) => html`<option value=${o.value != null ? o.value : o}>${o.label || o}</option>`)}
        </select>`)}
        ${(q || Object.values(fv).some(Boolean)) && html`<button type="button" class="btn btn-link btn-sm" onClick=${() => { setQ(''); setFv({}); }}>Clear</button>`}
        <span class="grow"></span>
        ${toolbar}
      </div>`}
      ${selectable && sel.length > 0 && html`<div class="bulkbar"><span>${sel.length} selected</span><span class="grow"></span>
        ${bulkActions.map((a) => html`<button type="button" class=${'btn btn-sm ' + (a.kind ? 'btn-' + a.kind : 'btn-secondary')} onClick=${() => a.onClick(selRows, () => setSel([]))}>${a.icon && EM.icon(a.icon, 16)}${a.label}</button>`)}
        <button type="button" class="btn btn-sm btn-ghost" style="color:#fff" onClick=${() => setSel([])}>Cancel</button></div>`}
      <div class="table-wrap"><table class=${EM.cx('table', compact && 'compact')}>
        <thead><tr>
          ${selectable && html`<th class="chk"><input type="checkbox" aria-label="Select all" checked=${allOn} onChange=${toggleAll} /></th>`}
          ${columns.map((c) => html`<th key=${c.key || c.label} class=${EM.cx((c.num || c.align === 'right') && 'num', c.key && c.sort !== false && 'sortable')} style=${c.width ? 'width:' + c.width : ''} onClick=${() => sortBy(c)} aria-sort=${sort && sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
            <span class="row gap-4" style=${c.num || c.align === 'right' ? 'justify-content:flex-end' : ''}>${c.label}${sort && sort.key === c.key && EM.icon(sort.dir === 'asc' ? 'arrow-up' : 'arrow-down', 12)}</span></th>`)}
        </tr></thead>
        <tbody>
          ${shown.map((r) => { const k = keyOf(r); return html`<tr key=${k} class=${EM.cx(onRowClick && 'click', sel.includes(k) && 'sel', rowClass && rowClass(r))} onClick=${(e) => clickRow(r, e)} tabindex=${onRowClick ? 0 : undefined} onKeyDown=${(e) => { if (onRowClick && e.key === 'Enter') onRowClick(r); }}>
            ${selectable && html`<td class="chk"><input type="checkbox" aria-label=${'Select ' + k} checked=${sel.includes(k)} onChange=${() => toggle(k)} /></td>`}
            ${columns.map((c) => html`<td key=${c.key || c.label} class=${EM.cx((c.num || c.align === 'right') && 'num', c.class, c.nowrap && 'nowrap')}>${c.render ? c.render(r) : EM.get(r, c.key)}</td>`)}
          </tr>`; })}
          ${!shown.length && html`<tr><td colspan=${columns.length + (selectable ? 1 : 0)} style="height:auto">${h(EM.Empty, { icon: 'search-x', title: empty, sub: 'Try a different search or clear the filters.' })}</td></tr>`}
        </tbody>
      </table></div>
      ${!hideFooter && html`<div class="tfoot"><span>${list.length ? `Showing ${pg * pageSize + 1}–${Math.min(list.length, pg * pageSize + pageSize)} of ${fmt.num(props.totalCount || list.length)}` : 'No results'}</span>
        ${pages > 1 && h(EM.Pager, { page: pg, pages, onChange: setPage })}</div>`}
    </div>`;
  };
  EM.Pager = ({ page, pages, onChange }) => {
    const nums = []; for (let i = 0; i < pages; i++) if (i === 0 || i === pages - 1 || Math.abs(i - page) <= 1) nums.push(i); else if (nums[nums.length - 1] !== '…') nums.push('…');
    return html`<div class="row gap-4">
      <button type="button" class="btn btn-secondary btn-xs btn-icon" aria-label="Previous page" disabled=${page === 0} onClick=${() => onChange(page - 1)}>${EM.icon('chevron-left', 16)}</button>
      ${nums.map((n, i) => (n === '…' ? html`<span key=${'e' + i} class="tiny" style="padding:0 4px">…</span>` : html`<button type="button" key=${n} class=${'btn btn-xs ' + (n === page ? 'btn-dark' : 'btn-ghost')} style="min-width:30px" onClick=${() => onChange(n)}>${n + 1}</button>`))}
      <button type="button" class="btn btn-secondary btn-xs btn-icon" aria-label="Next page" disabled=${page >= pages - 1} onClick=${() => onChange(page + 1)}>${EM.icon('chevron-right', 16)}</button>
    </div>`;
  };

  /* ------------------------------------------------------------------ phone layout */
  EM.Screen = (p) => {
    const { title, sub, back, onBack, right, header, tab, footer, white, pad = true, children, bodyClass, bodyStyle, noTop, bodyRef, topClass, style } = p;
    const backFn = onBack || (back ? () => EM.back(typeof back === 'string' ? back : CFG.home) : null);
    return html`<div class=${EM.cx('scr', white && 'white')} style=${style}>
      ${header !== undefined ? header : !noTop && html`<header class=${EM.cx('scr-top', topClass)}>
        ${backFn && html`<button type="button" class="back" aria-label="Back" onClick=${backFn}>${EM.icon('chevron-left', 26)}</button>`}
        <div class=${EM.cx('ttl', !backFn && 'pad')}>${title && html`<b>${title}</b>`}${sub && html`<span>${sub}</span>`}</div>
        ${right && html`<div class="acts">${right}</div>`}
      </header>`}
      <main class=${EM.cx('scr-body', pad && 'pad', bodyClass)} style=${bodyStyle} ref=${bodyRef}>${children}</main>
      ${footer && html`<footer class="scr-foot">${footer}</footer>`}
      ${tab && h(EM.TabBar, { active: tab })}
    </div>`;
  };
  EM.TabBar = ({ active }) => {
    const s = EM.useStore();
    return html`<nav class="tabbar" aria-label="Main">${(CFG.tabs || []).map((t) => {
      const href = typeof t.href === 'function' ? t.href(s) : t.href;
      const badge = t.badge ? t.badge(s) : 0;
      return html`<a key=${t.id} href=${'#' + href} class=${active === t.id ? 'on' : ''} aria-current=${active === t.id ? 'page' : undefined}>${EM.icon(t.icon, 24)}${t.label}${badge ? html`<span class="tdot">${badge}</span>` : null}</a>`;
    })}</nav>`;
  };

  function useScreensFor(surface) {
    return routes.filter((r) => !r.meta.hidden && r.meta.title && (!surface || !r.meta.surface || r.meta.surface === surface));
  }
  function groupFlows(list) {
    const order = (CFG.flows || []).map((f) => (typeof f === 'string' ? f : f.id));
    const g = EM.groupBy(list, (r) => r.meta.flow || 'Other');
    const keys = Object.keys(g).sort((a, b) => { const ia = order.indexOf(a), ib = order.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    return keys.map((k) => [k, g[k].slice().sort((a, b) => String(a.meta.code || '').localeCompare(String(b.meta.code || ''), undefined, { numeric: true }))]);
  }
  function flowLabel(id) { const f = (CFG.flows || []).find((x) => (typeof x === 'string' ? x : x.id) === id); return f && f.label ? f.label : id; }
  function currentSurface(r) { return (r && r.meta && r.meta.surface) || (CFG.surfaces && CFG.surfaces[0] && CFG.surfaces[0].id) || null; }
  function SurfaceSwitch({ r }) {
    if (!CFG.surfaces) return null;
    const cur = currentSurface(r);
    return html`<div class="seg block" role="tablist" aria-label="Product surface">${CFG.surfaces.map((s) => html`<button type="button" key=${s.id} class=${cur === s.id ? 'on' : ''} onClick=${() => EM.go(s.home)}>${EM.icon(s.icon, 15)}${s.label}</button>`)}</div>`;
  }
  function ScreenList({ r, onPick }) {
    const surf = currentSurface(r);
    return groupFlows(useScreensFor(surf)).map(([flow, items]) => html`<div key=${flow}>
      <div class="gflow">${flowLabel(flow)}</div>
      ${items.map((it) => { const to = it.meta.demo || it.path; return html`<a key=${it.path} href=${'#' + to} onClick=${onPick} class=${EM.cx('gitem', r && r.match && r.match.route === it && 'on')}><span class="gcode">${it.meta.code || ''}</span><span class="grow ellipsis">${it.meta.title}</span></a>`; })}
    </div>`);
  }
  function DemoActions({ r }) {
    const surf = currentSurface(r);
    const list = (CFG.demo || []).concat(demoActions).filter((a) => (!a.surface && !a.surfaces) || a.surface === surf || (a.surfaces || []).includes(surf));
    if (!list.length) return null;
    return html`<div class="col gap-8" style="padding:4px 8px 8px">
      <div class="gflow" style="padding-left:0">Demo controls</div>
      ${list.map((a, i) => html`<button type="button" key=${i} class="gaction" onClick=${() => a.run()}>${EM.icon(a.icon || 'play', 18)}<span class="col gap-2 grow"><span>${a.label}</span>${a.sub && html`<span class="gsub">${a.sub}</span>`}</span></button>`)}
    </div>`;
  }
  function PhonePresenter({ route, children }) {
    const [scale, setScale] = useState(1);
    const [clean, setClean] = useState(false);
    const [show, setShow] = useState(false);
    useLayoutEffect(() => {
      const f = () => { const wide = window.innerWidth > 860 && !clean; const H = window.innerHeight - 32; const W = window.innerWidth - (wide ? 340 : 0) - 32; setScale(Math.min(1, H / 872, W / 418)); };
      f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f);
    }, [clean]);
    return html`<div class=${EM.cx('presenter', clean && 'clean', show && 'show-guide')}>
      <div class="stage">
        <div class="phone-holder" style=${`width:${418 * scale}px;height:${872 * scale}px`}>
          <div class="phone" style=${`transform:scale(${scale})`}><div class="phone-screen" id="phone-screen">${children}<${OverlayHost} /></div></div>
        </div>
      </div>
      <aside class="guide" aria-label="Demo guide">
        <div class="guide-hd">
          <div class="row between"><${EM.Logo} height=${20} /><a class="btn btn-ghost btn-xs" href=${CFG.hubHref || '../index.html'}>${EM.icon('layout-grid', 14)}All mockups</a></div>
          <div class="col gap-2"><b class="h2" style="font-size:17px">${CFG.name}</b><span class="tiny muted">${CFG.tagline}</span></div>
          <${SurfaceSwitch} r=${route} />
        </div>
        <div class="guide-bd">
          <${DemoActions} r=${route} />
          <${ScreenList} r=${route} onPick=${() => setShow(false)} />
        </div>
        <div class="guide-ft">
          <div class="row gap-8">
            <button type="button" class="btn btn-secondary btn-sm grow" onClick=${() => setClean(true)}>${EM.icon('presentation', 16)}Present</button>
            <button type="button" class="btn btn-secondary btn-sm grow" onClick=${async () => { if (await EM.confirm({ title: 'Reset demo data?', message: 'All changes made in this mockup go back to the original sample data.', confirmLabel: 'Reset', danger: true, kind: 'modal' })) EM.resetDemo(); }}>${EM.icon('rotate-ccw', 16)}Reset data</button>
          </div>
          <span class="micro muted center-t">Sample data for illustration · ${CFG.name}</span>
        </div>
      </aside>
      ${(clean || window.innerWidth <= 860) && html`<div class="guide-toggle"><button type="button" class="dock-btn" onClick=${() => { if (clean) setClean(false); else setShow((x) => !x); }}>${EM.icon('panel-right', 16)}${clean ? 'Show guide' : show ? 'Close guide' : 'Guide'}</button></div>`}
    </div>`;
  }

  /* ------------------------------------------------------------------ web layout */
  EM.WebShell = (p) => {
    const { theme = 'light', nav = [], active, user = {}, searchPlaceholder = 'Search', onSearch, notifications = [], children, topRight, bleed, sideFooter, logoHref } = p;
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState('');
    const dark = theme === 'dark';
    const isOn = (it) => it.id === active || (it.children || []).some((c) => c.id === active);
    const unread = notifications.filter((n) => !n.read).length;
    return html`<div class=${EM.cx('shell', open && 'nav-open')}>
      <aside class=${EM.cx('side', dark && 'dark')}>
        <a class="slogo" href=${'#' + (logoHref || CFG.home)} aria-label="Home"><${EM.Logo} white=${dark} height=${22} /></a>
        <nav aria-label="Main navigation">
          ${nav.map((it, i) => {
            if (it.header) return html`<div class="nav-hd" key=${'h' + i}>${it.header}</div>`;
            const on = isOn(it); const kids = it.children || [];
            const selfOn = it.id === active || (on && !kids.length);
            return html`<div key=${it.id} class="col gap-2">
              <a href=${'#' + (it.href || (kids[0] && kids[0].href))} class=${EM.cx('nav-i', selfOn && 'on', on && kids.length && 'parent-on')} onClick=${() => setOpen(false)} aria-current=${selfOn ? 'page' : undefined}>
                ${EM.icon(it.icon, 20)}<span class="grow">${it.label}</span>${it.badge ? html`<span class=${EM.cx('badge', it.hot && 'hot')}>${it.badge}</span>` : null}
              </a>
              ${kids.length > 0 && (on || it.open) && html`<div class="nav-sub">${kids.map((c) => html`<a key=${c.id} href=${'#' + c.href} class=${EM.cx('nav-s', c.id === active && 'on')} aria-current=${c.id === active ? 'page' : undefined} onClick=${() => setOpen(false)}><span>${c.label}</span>${c.badge ? html`<span class=${EM.cx('badge', c.hot && 'hot')}>${c.badge}</span>` : null}</a>`)}</div>`}
            </div>`;
          })}
        </nav>
        ${sideFooter && html`<div class="side-ft">${sideFooter}</div>`}
      </aside>
      ${open && html`<div class="ov fixed" style="z-index:25;pointer-events:auto" onClick=${() => setOpen(false)}><div class="ov-backdrop"></div></div>`}
      <div class="main">
        <header class="topbar">
          <button type="button" class="icon-btn menu-btn" aria-label="Open navigation" onClick=${() => setOpen(true)}>${EM.icon('menu', 22)}</button>
          <form class="search" role="search" onSubmit=${(e) => { e.preventDefault(); if (onSearch && q.trim()) onSearch(q.trim()); }}>
            ${h(EM.Search, { value: q, onInput: setQ, placeholder: searchPlaceholder })}
          </form>
          <span class="grow"></span>
          ${topRight}
          ${h(BellMenu, { items: notifications })}
          ${h(EM.Menu, {
            align: 'right', width: 220,
            items: [{ header: user.email || user.role }].concat(user.menu || [{ label: 'My profile', icon: 'user', onClick: () => EM.toast('Profile opened (demo)', { tone: 'info' }) }, { label: 'Preferences', icon: 'settings', onClick: () => EM.toast('Preferences opened (demo)', { tone: 'info' }) }, '-', { label: 'Sign out', icon: 'log-out', onClick: () => EM.toast('Signed out (demo)', { tone: 'info', sub: 'You stay signed in for this demo.' }) }]),
            trigger: (toggle, isOpen) => html`<button type="button" class="user-chip" aria-expanded=${isOpen} aria-label=${'Account menu for ' + user.name} onClick=${toggle}>
              ${h(EM.Avatar, { name: user.name, size: 32, tone: user.tone })}
              <span class="col" style="align-items:flex-start;line-height:16px"><span class="small strong">${user.name}</span><span class="tiny muted">${user.role}</span></span>
              ${EM.icon('chevron-down', 16, { color: '#616161' })}</button>`,
          })}
        </header>
        ${bleed ? children : html`<main class="content anim-in">${children}</main>`}
      </div>
    </div>`;
  };
  function BellMenu({ items }) {
    const [open, setOpen] = useState(false);
    const [read, setRead] = useState([]);
    const ref = useRef();
    useEffect(() => { if (!open) return; const f = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }; document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f); }, [open]);
    const unread = items.filter((n, i) => !n.read && !read.includes(i)).length;
    return html`<div class="menu-wrap" ref=${ref}>
      <button type="button" class="icon-btn" aria-label=${'Notifications, ' + unread + ' unread'} aria-expanded=${open} onClick=${() => setOpen(!open)}>${EM.icon('bell', 22)}${unread ? html`<span class="badge" style="position:absolute;top:2px;right:0;height:18px;min-width:18px;font-size:10.5px">${unread}</span>` : null}</button>
      ${open && html`<div class="menu right" style="width:360px;padding:0;overflow:hidden">
        <div class="row between" style="padding:12px 14px;border-bottom:1px solid var(--line)"><b class="small">Notifications</b><button type="button" class="btn btn-link btn-xs" onClick=${() => setRead(items.map((_, i) => i))}>Mark all read</button></div>
        <div class="col" style="max-height:380px;overflow:auto">
          ${items.length === 0 && html`<div class="empty" style="padding:24px">You're all caught up</div>`}
          ${items.map((n, i) => html`<a key=${i} href=${n.href ? '#' + n.href : undefined} onClick=${() => { setRead(read.concat([i])); setOpen(false); }} class="row-t gap-10" style="padding:12px 14px;border-bottom:1px solid var(--line-soft);color:inherit;${!n.read && !read.includes(i) ? 'background:#FFFBFB' : ''}">
            <span class=${'pill nodot ' + (n.tone || 'neutral')} style="width:30px;height:30px;padding:0;justify-content:center;border-radius:999px">${EM.icon(n.icon || 'bell', 15)}</span>
            <span class="col gap-2 grow"><span class="small strong">${n.title}</span>${n.sub && html`<span class="tiny muted">${n.sub}</span>`}</span>
            <span class="micro muted nowrap">${n.time}</span></a>`)}
        </div></div>`}
    </div>`;
  }
  EM.PageHeader = ({ eyebrow, title, sub, actions, children }) => html`<div class="page-hd">
    <div class="col gap-4" style="min-width:min(100%,280px);flex:1 1 auto">
      ${eyebrow && html`<span class="eyebrow">${eyebrow}</span>`}
      <div class="row gap-12 wrap"><h1 class="h1">${title}</h1>${children}</div>
      ${sub && html`<p class="muted">${sub}</p>`}
    </div>
    ${actions && html`<div class="acts">${actions}</div>`}
  </div>`;
  EM.Crumbs = ({ items }) => html`<span class="row gap-6 wrap">${items.map((it, i) => html`${i > 0 && EM.icon('chevron-right', 12)}${it[1] ? html`<a href=${'#' + it[1]}>${it[0]}</a>` : html`<span>${it[0]}</span>`}`)}</span>`;

  function WebDock({ route }) {
    const [open, setOpen] = useState(false);
    const [, f] = useState(0);
    useEffect(() => { const cb = () => f((x) => x + 1); ov.subs.add(cb); return () => ov.subs.delete(cb); }, []);
    if (CFG.dock === false || ov.list.length > 0) return null;
    return html`<div class="web-dock">
      ${open && html`<div class="dock-panel">
        <div class="col gap-10" style="padding:14px 14px 12px;border-bottom:1px solid var(--line)">
          <div class="row between"><b class="small">${CFG.name} · demo</b><a class="btn btn-ghost btn-xs" href=${CFG.hubHref || '../index.html'}>${EM.icon('layout-grid', 14)}All mockups</a></div>
          <${SurfaceSwitch} r=${route} />
        </div>
        <div style="overflow:auto;padding:4px 8px 8px;flex:1"><${DemoActions} r=${route} /><${ScreenList} r=${route} onPick=${() => setOpen(false)} /></div>
        <div style="padding:10px 14px;border-top:1px solid var(--line)" class="col gap-6">
          <button type="button" class="btn btn-secondary btn-sm" onClick=${async () => { if (await EM.confirm({ title: 'Reset demo data?', message: 'All changes made in this mockup go back to the original sample data.', confirmLabel: 'Reset', danger: true })) EM.resetDemo(); }}>${EM.icon('rotate-ccw', 16)}Reset demo data</button>
          <span class="micro muted center-t">Sample data for illustration</span>
        </div>
      </div>`}
      <button type="button" class="dock-btn" aria-expanded=${open} onClick=${() => setOpen(!open)}>${EM.icon(open ? 'x' : 'layers', 16)}${open ? 'Close' : 'Screens'}</button>
    </div>`;
  }

  /* Placeholder screen (replaced by the real screen file). */
  EM.stub = (path, meta) => EM.screen(path, function Stub() {
    const body = h(EM.Empty, { icon: 'hammer', title: (meta.code ? meta.code + ' · ' : '') + meta.title, sub: 'This screen is being built.' });
    if ((meta.layout || CFG.layout) === 'phone') return h(EM.Screen, { title: meta.title, back: true }, body);
    return html`<div class="content">${body}</div>`;
  }, meta);

  /* ------------------------------------------------------------------ boot */
  function ErrorBoundary({ children }) {
    const [err, reset] = useErrorBoundary((e) => console.error('[EM] screen error:', e));
    if (err) return html`<div class="empty" style="min-height:60vh;justify-content:center;height:100%">
      <span class="eico" style="background:var(--red-tint);color:var(--red-deep)">${EM.icon('triangle-alert', 26)}</span>
      <span class="et">This screen hit a snag</span><span class="small mono">${String(err && err.message)}</span>
      <div class="row gap-8 mt-8"><button type="button" class="btn btn-secondary btn-sm" onClick=${reset}>Try again</button><button type="button" class="btn btn-primary btn-sm" onClick=${() => EM.resetDemo()}>Reset demo data</button></div></div>`;
    return children;
  }
  function Root() {
    EM.useStore();
    const r = EM.useRoute();
    useEffect(() => { if (LAYOUT === 'web') window.scrollTo(0, 0); }, [r.path]);
    if (!r.match) { setTimeout(() => EM.go(CFG.home, { replace: true }), 0); return null; }
    const meta = r.match.route.meta;
    LAYOUT = meta.layout || CFG.layout;
    document.title = (meta.title ? meta.title + ' · ' : '') + CFG.name;
    const screen = h(ErrorBoundary, { key: r.path }, h(r.match.route.comp, { params: r.match.params, query: r.query, route: r }));
    if (LAYOUT === 'phone') return h(PhonePresenter, { route: r }, screen);
    return html`<div class="web-root">${screen}<${OverlayHost} fixed=${true} /><${WebDock} route=${r} /></div>`;
  }
  EM.start = (cfg) => {
    CFG = Object.assign(CFG, cfg);
    store.key = 'em-mockup-' + CFG.id + '-v' + (CFG.version || 1);
    if (CFG.clockStart) EM.setClock(CFG.clockStart, CFG.clockSpeed || 1);
    const init = buildInitial();
    let saved = null;
    if (!/[?&]reset/.test(location.search)) { try { const raw = localStorage.getItem(store.key); if (raw) saved = JSON.parse(raw); } catch (e) { saved = null; } }
    if (saved) Object.keys(init).forEach((k) => { if (k in saved) init[k] = saved[k]; });
    store.s = init;
    if (CFG.onInit) CFG.onInit(store.s);
    if (!location.hash || location.hash === '#' || location.hash === '#/') history.replaceState(null, '', '#' + CFG.home);
    routeState = computeRoute();
    navStack.push(routeState.path);
    window.addEventListener('hashchange', onHash);
    const mount = document.getElementById('app');
    mount.innerHTML = '';
    render(h(Root), mount);
  };

  /* ------------------------------------------------------------------ shared catalogue */
  EM.VEHICLE_GROUPS = [
    { id: 'light', name: 'Light delivery', blurb: 'Parcels and small loads. Fastest to dispatch.', img: 'v1' },
    { id: 'open', name: 'Open truck', blurb: 'Open-deck trucks for cartons, pallets and construction materials.', img: 'v3' },
    { id: 'covered', name: 'Covered truck', blurb: 'Box trucks for weather-sensitive goods, electronics and retail stock.', img: 'v6' },
    { id: 'trailer', name: 'Trailer', blurb: 'Container and flatbed trailers for full loads and port runs.', img: 'v9' },
  ];
  EM.VEHICLES = [
    ['moto', 'light', 'Motorcycle', 'Motorcycle', 'Up to 15 kg · 40×40×30 cm', 15, 8, 'v1', 0.45],
    ['car', 'light', 'Car (delivery)', 'Car', 'Up to 400 kg · 125×80×60 cm', 400, 25, 'v2', 0.55],
    ['open7', 'open', '7ft · 1 Tonne', 'Open 7ft', 'Up to 1,000 kg', 1000, 55, 'v3', 0.65],
    ['open9', 'open', '9ft · 2 Tonne', 'Open 9ft', 'Up to 2,000 kg', 2000, 75, 'v3', 0.7],
    ['open12', 'open', '12ft · 3 Tonne', 'Open 12ft', 'Up to 3,000 kg', 3000, 95, 'v4', 0.8],
    ['open14', 'open', '14ft · 4 Tonne', 'Open 14ft', 'Up to 4,000 kg', 4000, 120, 'v4', 0.9],
    ['open16', 'open', '16ft · 6 Tonne', 'Open 16ft', 'Up to 6,000 kg', 6000, 150, 'v5', 1.0],
    ['open18', 'open', '18ft · 9 Tonne', 'Open 18ft', 'Up to 9,000 kg', 9000, 190, 'v5', 1.1],
    ['open20', 'open', '20ft · 12.5 Tonne', 'Open 20ft', 'Up to 12,500 kg', 12500, 240, 'v5', 1.25],
    ['cov7', 'covered', '7ft · 1 Tonne', 'Covered 7ft', 'Up to 1,000 kg', 1000, 65, 'v6', 0.65],
    ['cov9', 'covered', '9ft · 2 Tonne', 'Covered 9ft', 'Up to 2,000 kg', 2000, 85, 'v6', 0.7],
    ['cov12', 'covered', '12ft · 3 Tonne', 'Covered 12ft', 'Up to 3,000 kg', 3000, 105, 'v7', 0.8],
    ['cov14', 'covered', '14ft · 4 Tonne', 'Covered 14ft', 'Up to 4,000 kg', 4000, 130, 'v7', 0.9],
    ['cov16', 'covered', '16ft · 5 Tonne', 'Covered 16ft', 'Up to 5,000 kg', 5000, 160, 'v8', 1.0],
    ['cov18', 'covered', '18ft · 6 Tonne', 'Covered 18ft', 'Up to 6,000 kg', 6000, 200, 'v8', 1.1],
    ['cov23', 'covered', '23ft · 13 Tonne', 'Covered 23ft', 'Up to 13,000 kg', 13000, 260, 'v8', 1.3],
    ['trl20', 'trailer', '20ft · 18 Tonne', 'Trailer 20ft', 'Up to 18,000 kg', 18000, 420, 'v9', 1.8],
    ['trl40', 'trailer', '40ft · 30 Tonne', 'Trailer 40ft', 'Up to 30,000 kg', 30000, 650, 'v10', 2.4],
  ].map(([id, group, name, short, cap, kg, from, img, perKm]) => ({ id, group, groupName: EM.VEHICLE_GROUPS.find((g) => g.id === group).name, name, short, cap, kg, from, img, perKm, full: (group === 'light' ? '' : EM.VEHICLE_GROUPS.find((g) => g.id === group).name + ' · ') + name }));
  EM.vehicle = (id) => EM.VEHICLES.find((v) => v.id === id) || EM.VEHICLES[0];
  EM.vehicleImg = (id) => EM.asset('vehicles/' + (EM.VEHICLES.find((v) => v.id === id) || EM.VEHICLE_GROUPS.find((g) => g.id === id) || { img: 'v1' }).img + '.webp');
  EM.ADDONS = [
    { id: 'helper', label: 'Helper', sub: 'Loads and unloads with the rider', price: 30, per: 'each', max: 3, notFor: ['moto', 'car'] },
    { id: 'door', label: 'Door-to-door', sub: 'Carry up to the unit, lift access', price: 15 },
    { id: 'tailgate', label: 'Tailgate lift', sub: 'Hydraulic lift for heavy pallets', price: 25, only: ['open', 'covered', 'trailer'] },
    { id: 'cover', label: 'Extra cover to S$5,000', sub: 'Goods-in-transit protection', price: 8 },
    { id: 'return', label: 'Return trip', sub: 'Rider returns to pickup', price: 0.5, per: 'of base fare' },
  ];
  EM.PLATFORM_FEE = 0.5;
  EM.GST = 0.09;
  /* Indicative quote. Golden order: cov9, 14.2 km, 2 drop-offs, CBD, 1 helper → delivery fare S$137.80, total S$138.35 */
  EM.quote = (o) => {
    const v = EM.vehicle(o.vehicle);
    const lines = [];
    lines.push(['Base fare (' + v.short + ')', v.from]);
    const km = Number(o.km || 0);
    lines.push(['Distance ' + km.toFixed(1) + ' km', EM.round2(Math.floor(km) * v.perKm)]);
    const extraStops = Math.max(0, (o.drops || 1) - 1);
    if (extraStops) lines.push(['Extra stop × ' + extraStops, 10 * extraStops]);
    if (o.cbd) lines.push(['CBD surcharge', 3]);
    (o.surcharges || []).forEach((s) => lines.push([s.label, s.amount]));
    const helpers = Number(o.helpers || 0);
    if (helpers) lines.push(['Helper × ' + helpers, 30 * helpers]);
    (o.addons || []).forEach((id) => { const a = EM.ADDONS.find((x) => x.id === id); if (!a || id === 'helper') return; lines.push([a.label, id === 'return' ? EM.round2(v.from * 0.5) : a.price]); });
    if (o.promo) lines.push([o.promo.label, -Math.abs(o.promo.amount)]);
    const fare = EM.round2(EM.sum(lines, (l) => l[1]));
    const fee = EM.PLATFORM_FEE;
    const gst = EM.round2(fee * EM.GST + 0.0001);
    const extras = EM.round2(EM.sum(o.extras || [], (x) => x.amount));
    return { lines, fare, fee, gst, extras, total: EM.round2(fare + fee + gst + extras), vehicle: v };
  };

  /* name pools for generated sample data */
  EM.POOL = {
    first: ['Wei Ming', 'Siew Ling', 'Arjun', 'Nur Aisyah', 'Jun Jie', 'Hui Min', 'Ravi', 'Farah', 'Kelvin', 'Mei Xin', 'Haziq', 'Divya', 'Bryan', 'Shu Fen', 'Imran', 'Rachel', 'Zul', 'Karthik', 'Joanne', 'Syafiq', 'Vanessa', 'Hafiz', 'Pei Shan', 'Ganesh', 'Nicholas', 'Liyana', 'Desmond', 'Priyanka', 'Marcus', 'Nadia', 'Eugene', 'Aaron', 'Clara', 'Rizwan', 'Gwen', 'Faizal', 'Elaine', 'Suresh', 'Amirah', 'Terence'],
    last: ['Tan', 'Lim', 'Lee', 'Ng', 'Wong', 'Goh', 'Chua', 'Ong', 'Koh', 'Teo', 'Chan', 'Yeo', 'Ho', 'Sim', 'Low', 'Kumar', 'Rahman', 'Ismail', 'Nair', 'Pillai', 'Hassan', 'Aziz', 'Chong', 'Toh', 'Seah', 'Quek', 'Lau', 'Foo', 'Pang', 'Menon'],
    malay: ['Ahmad Faizal', 'Muhammad Hafiz', 'Nurul Huda', 'Mohd Rizal', 'Siti Nurhaliza', 'Iskandar Shah', 'Zulkifli Osman', 'Hidayah Salleh', 'Firdaus Kamal', 'Shafiq Yusof'],
  };
  EM.personName = (r) => (r.chance(0.18) ? r.pick(EM.POOL.malay) : r.pick(EM.POOL.first) + ' ' + r.pick(EM.POOL.last));
  EM.plate = (r) => r.pick(['GBK', 'GBL', 'GBM', 'GBN', 'GBP', 'GBQ', 'GBR', 'GX', 'YN', 'XD', 'FBH', 'FBK', 'FBL', 'SLA', 'SMK', 'PD']) + ' ' + r.int(1000, 9899) + r.pick(['A', 'B', 'C', 'D', 'E', 'G', 'H', 'J', 'K', 'L', 'M', 'P', 'R', 'S', 'T', 'U', 'X', 'Y', 'Z']);
  EM.sgPhone = (r) => '+65 ' + r.pick(['8', '9']) + r.int(100, 999) + ' ' + r.int(1000, 9999);
})();
