/* Merchant — surfaces, tabs, business web shell and start-up. Loaded after all screen files. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h } = EM;
  const MX = window.MX;
  const MW = (window.MW = window.MW || {});

  /* Business web panel shell. active = nav id. */
  MW.Shell = ({ active, children, bleed }) => {
    const s = EM.useStore();
    const live = s.orders.filter(MX.isActive).length;
    const nav = [
      { id: 'dashboard', label: 'Dashboard', icon: 'layout-dashboard', href: '/web/dashboard' },
      { id: 'new-order', label: 'New order', icon: 'circle-plus', href: '/web/new-order' },
      { id: 'bulk', label: 'Bulk upload', icon: 'upload', href: '/web/bulk-upload' },
      { id: 'orders', label: 'Orders', icon: 'package', href: '/web/orders', badge: live || null },
      { id: 'billing', label: 'Billing', icon: 'receipt', href: '/web/billing' },
      { id: 'team', label: 'Team & budgets', icon: 'users', href: '/web/team' },
      { id: 'reports', label: 'Reports & SLA', icon: 'chart-column', href: '/web/reports' },
      { id: 'developers', label: 'Developers', icon: 'code-xml', href: '/web/developers' },
    ];
    const notifs = s.notifications.slice(0, 6).map((n) => ({ title: n.title, sub: n.body, time: n.time, href: n.href ? n.href.replace('/app/orders/', '/web/orders/').replace(/\/(track|extra|delivered|receipt)$/, '') : null, read: !n.unread, icon: n.icon, tone: 'neutral' }));
    return h(EM.WebShell, {
      theme: 'light', nav, active, logoHref: '/web/dashboard',
      user: { name: s.user.name, role: s.user.role + ' · ' + s.company.short, email: s.user.email, tone: 'ink' },
      searchPlaceholder: 'Search orders, references, recipients…',
      onSearch: (q) => { const t = q.trim().toUpperCase(); const o = s.orders.find((x) => x.id === t || x.id === 'EM-' + t.replace(/^EM-?/, '')); if (o) EM.go('/web/orders/' + o.id); else EM.go('/web/orders?q=' + encodeURIComponent(q)); },
      notifications: notifs, bleed,
      topRight: html`<a class="btn btn-primary btn-sm" href="#/web/new-order">${EM.icon('plus', 16)}New order</a>`,
      sideFooter: html`<div class="row gap-10" style="padding:4px">
        <span class="avatar ink" style="width:36px;height:36px;font-size:13px;border-radius:10px">KL</span>
        <div class="col grow" style="min-width:0"><span class="small strong ellipsis">${s.company.name}</span><span class="tiny muted row gap-4">${EM.icon('badge-check', 13, { color: '#1E7F4F' })}Verified · ${s.company.terms}</span></div></div>`,
    }, children);
  };

  EM.demoAction({ surfaces: ['app', 'web'], label: 'Advance EM-482913 one step', sub: 'Rider arrives, asks for waiting time, picks up, delivers', icon: 'step-forward', run: () => { MX.advance('EM-482913'); } });

  EM.start({
    id: 'merchant', version: 4, name: 'EasyMove for Business', tagline: 'Kopi Lane books, tracks and pays for deliveries: mobile app, business web panel and the recipient tracking page.',
    layout: 'phone', home: '/app/home', clockStart: '09:20',
    surfaces: [
      { id: 'app', label: 'Mobile app', icon: 'smartphone', home: '/app/home' },
      { id: 'web', label: 'Web panel', icon: 'monitor', home: '/web/dashboard' },
      { id: 'track', label: 'Recipient', icon: 'link', home: '/track/EM-482913' },
    ],
    tabs: [
      { id: 'home', label: 'Home', icon: 'house', href: '/app/home' },
      { id: 'orders', label: 'Orders', icon: 'clipboard-list', href: '/app/orders', badge: (s) => s.orders.filter((o) => MX.isActive(o)).length },
      { id: 'billing', label: 'Billing', icon: 'receipt', href: '/app/billing' },
      { id: 'account', label: 'Account', icon: 'circle-user', href: '/app/account' },
    ],
    flows: [
      { id: 'start', label: '1 · Get started' }, { id: 'book', label: '2 · Book a delivery' }, { id: 'track', label: '3 · Track & receive' },
      { id: 'account', label: '4 · Orders, support & account' }, { id: 'recipient', label: '5 · Recipient (no app)' }, { id: 'web', label: '6 · Business web panel' },
    ],
  });
})();
