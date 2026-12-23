/* Rider app — tabs and start-up. Loaded after all screen files. */
(function () {
  'use strict';
  const EM = window.EM;
  const RD = window.RD;
  EM.start({
    id: 'rider', version: 4, name: 'EasyMove Rider', tagline: 'Join, take fair job offers, deliver and get paid. Follows rider Ahmad Faizal through order EM-482913.',
    layout: 'phone', home: '/home', clockStart: '09:10',
    tabs: [
      { id: 'jobs', label: 'Jobs', icon: 'briefcase', href: (s) => (s.trip && s.trip.id && s.trip.stage !== 'done' ? RD.tripHref ? RD.tripHref(s.trip) : '/home' : s.rider.online ? '/online' : '/home') },
      { id: 'earnings', label: 'Earnings', icon: 'wallet', href: '/earnings' },
      { id: 'inbox', label: 'Inbox', icon: 'inbox', href: '/inbox', badge: () => RD.unread() },
      { id: 'me', label: 'Me', icon: 'circle-user', href: '/me' },
    ],
    flows: [
      { id: 'join', label: '1 · Join EasyMove' }, { id: 'jobs', label: '2 · Go online & get jobs' }, { id: 'trip', label: '3 · Do the job' },
      { id: 'money', label: '4 · Money' }, { id: 'me', label: '5 · Safety, performance & me' },
    ],
  });
})();
