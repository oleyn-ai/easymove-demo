/* Admin & operations panel — shell, navigation and start-up. Loaded after all screen files. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h } = EM;
  const AD = window.AD;

  AD.nav = (s) => {
    const pendingApps = (s.applications || []).filter((a) => /pending|review|new/i.test(a.status || '')).length || 38;
    const unmatched = s.orders.filter((o) => o.status === 'Matching').length;
    return [
      { id: 'live', label: 'Live ops', icon: 'activity', open: true, children: [
        { id: 'dashboard', label: 'Dashboard', href: '/dashboard' },
        { id: 'control-tower', label: 'Control tower', href: '/control-tower' },
        { id: 'dispatch', label: 'Dispatch queue', href: '/dispatch', badge: unmatched, hot: true },
      ] },
      { id: 'orders', label: 'Orders', icon: 'package', href: '/orders' },
      { id: 'riders-g', label: 'Riders', icon: 'truck', badge: pendingApps, children: [
        { id: 'riders', label: 'All riders', href: '/riders' },
        { id: 'applications', label: 'Applications', href: '/riders/applications', badge: pendingApps },
        { id: 'appeals', label: 'Appeals', href: '/riders/appeals' },
      ] },
      { id: 'merchants', label: 'Merchants', icon: 'building-2', href: '/merchants' },
      { id: 'pricing', label: 'Pricing', icon: 'tag', children: [
        { id: 'rate-cards', label: 'Rate cards', href: '/pricing/rate-cards' },
        { id: 'zones', label: 'Zones & surcharges', href: '/pricing/zones' },
        { id: 'simulator', label: 'Quote simulator', href: '/pricing/simulator' },
        { id: 'promotions', label: 'Promotions', href: '/pricing/promotions' },
      ] },
      { id: 'finance', label: 'Finance', icon: 'wallet', children: [
        { id: 'finance-overview', label: 'Overview', href: '/finance' },
        { id: 'payouts', label: 'Payout batches', href: '/finance/payouts/PB-2026-W45' },
        { id: 'cpf', label: 'CPF run', href: '/finance/cpf' },
        { id: 'invoices', label: 'Invoices', href: '/finance/invoices' },
      ] },
      { id: 'support', label: 'Support & claims', icon: 'life-buoy', href: '/support' },
      { id: 'risk', label: 'Risk', icon: 'shield-alert', href: '/risk' },
      { id: 'compliance', label: 'Compliance', icon: 'scale', href: '/compliance' },
      { id: 'staff', label: 'Staff & audit', icon: 'settings', href: '/staff' },
    ];
  };

  AD.search = (q) => {
    const s = EM.state(); const t = q.trim().toUpperCase().replace(/\s+/g, ' ');
    const num = t.replace(/^EM-?/, '');
    const o = s.orders.find((x) => x.id === 'EM-' + num);
    if (o) return EM.go('/orders/' + o.id);
    const rd = s.riders.find((x) => x.plate.replace(/\s/g, '') === t.replace(/\s/g, '') || x.id === t || x.name.toUpperCase() === t || x.phone.replace(/\D/g, '').endsWith(t.replace(/\D/g, '')) && t.replace(/\D/g, '').length >= 8);
    if (rd) return EM.go('/riders/' + rd.id);
    const m = s.merchants.find((x) => x.name.toUpperCase().includes(t) || x.uen === t || x.id === t);
    if (m) return EM.go('/merchants/' + m.id);
    EM.go('/orders?q=' + encodeURIComponent(q.trim()));
  };

  /* Every admin page renders inside this. active = nav id. */
  AD.Shell = ({ active, children, bleed }) => {
    const s = EM.useStore();
    const notifs = s.alerts.slice(0, 6).map((a) => ({ title: a.title, sub: a.sub, time: a.time, href: a.href, tone: a.tone, icon: a.icon }));
    return h(EM.WebShell, {
      theme: 'dark', nav: AD.nav(s), active, logoHref: '/dashboard',
      user: { name: s.me.name, role: s.me.role, email: s.me.email },
      searchPlaceholder: 'Order ID, phone, plate, merchant…', onSearch: AD.search, notifications: notifs, bleed,
      sideFooter: html`<div class="col gap-6" style="padding:4px 4px 2px">
        <span class="row gap-8 tiny" style="color:rgba(255,255,255,.7)"><span class="live-dot pulse"></span>All systems normal</span>
        <span class="micro" style="color:rgba(255,255,255,.45)">Singapore · SGT · Tue, 10 Nov 2026</span></div>`,
    }, children);
  };

  EM.start({
    id: 'admin', version: 4, name: 'EasyMove Admin', tagline: 'Operations, finance and compliance console', layout: 'web', home: '/dashboard', clockStart: '09:48',
    flows: [
      { id: 'live', label: '1 · Live operations' }, { id: 'orders', label: '2 · Orders' }, { id: 'riders', label: '3 · Riders' },
      { id: 'merchants', label: '4 · Merchants & pricing' }, { id: 'finance', label: '5 · Finance' }, { id: 'trust', label: '6 · Support, risk & compliance' },
    ],
  });
})();
