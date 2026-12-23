/* J01 · Home (offline) — weekly earnings, next payout, active vehicle, documents, job board, Go online.
   Reference implementation for phone screens (see shared/KIT.md). */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h } = EM;
  const RD = window.RD;
  const fmt = EM.fmt;

  function HomeOffline() {
    const s = EM.useStore();
    const r = s.rider;
    const week = RD.weekJobs();
    const weekTotal = EM.sum(week, (j) => j.payout);
    const next = s.payouts.find((p) => p.status === 'Scheduled');
    const v = EM.vehicle(r.vehicle.type);
    const docsBad = s.documents.filter((d) => !/valid|verified/i.test(d.status));
    const unread = RD.unread();
    const board = (s.board || []).filter((j) => j.day === 'Today').length || 3;

    const header = html`<header class="scr-top" style="min-height:76px;padding:8px 8px 8px 20px">
      <div class="grow col gap-2">
        <div class="row gap-8"><b class="sora nowrap" style="font-size:19px;line-height:26px">Good morning, ${r.first}</b>${h(EM.Pill, { tone: r.online ? 'ok' : 'neutral' }, r.online ? 'Online' : 'Offline')}</div>
        <span class="tiny muted">Tue, 10 Nov 2026</span>
      </div>
      <a class="icon-btn round" href="#/inbox" aria-label=${'Inbox, ' + unread + ' new'}>${EM.icon('inbox', 22)}${unread ? html`<span class="badge" style="position:absolute;top:2px;right:0;height:16px;min-width:16px;font-size:10px">${unread}</span>` : null}</a>
      <a class="icon-btn round" href="#/earnings" aria-label="Earnings">${EM.icon('wallet', 22)}</a>
    </header>`;

    const footer = r.online
      ? html`<a class="btn btn-primary btn-block" href="#/online">${EM.icon('radio', 20)}You're online · see live jobs</a>`
      : html`<a class="btn btn-dark btn-block" href="#/go-online">${EM.icon('power', 20)}Go online</a><span class="tiny muted center-t">A quick face check comes first</span>`;

    return html`<${EM.Screen} header=${header} tab="jobs" footer=${footer}>
      <div class="col gap-12">
        <a class="m-card col gap-12" href="#/earnings" style="color:inherit;background:#212121;border-color:#212121;color:#fff">
          <div class="row between"><span class="col gap-2"><span class="label" style="color:rgba(255,255,255,.8)">This week</span><span class="tiny" style="color:rgba(255,255,255,.6)">Mon 9 to Sun 15 Nov</span></span>${EM.icon('chevron-right', 20)}</div>
          <div class="row-b gap-8"><span class="sora" style="font-size:32px;line-height:38px;font-weight:700">${fmt.money(weekTotal)}</span><span class="small" style="color:rgba(255,255,255,.75)">${fmt.plural(week.length, 'job')}</span></div>
          <div class="row gap-4" aria-hidden="true">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => { const amt = i === 0 ? EM.sum(week.filter((j) => j.date === '2026-11-09'), (j) => j.payout) : i === 1 ? EM.sum(week.filter((j) => j.date === '2026-11-10'), (j) => j.payout) : 0; return html`<div key=${i} class="grow col gap-4" style="align-items:center"><div style="height:36px;width:100%;display:flex;align-items:flex-end;justify-content:center"><span style=${`display:block;width:14px;border-radius:4px 4px 0 0;background:${i === 1 ? '#EB2127' : 'rgba(255,255,255,.85)'};height:${amt ? Math.max(6, (amt / 330) * 36) : 3}px;opacity:${amt ? 1 : 0.25}`}></span></div><span class="micro" style="color:rgba(255,255,255,.6)">${d}</span></div>`; })}</div>
        </a>

        ${next && html`<a class="m-card row gap-12" href="#/wallet" style="color:inherit">
          <span class="list-row" style="padding:0;min-height:0;border:0;width:auto"><span class="ico ok">${EM.icon('landmark', 20)}</span></span>
          <span class="grow col gap-2"><span class="label">Next payout · ${fmt.date(next.payDate).replace(' 2026', '')}</span><span class="tiny muted">For ${next.week.replace(' – ', ' to ')}, to ${r.bank.name} ${r.bank.acct}</span></span>
          <span class="price" style="font-size:17px">${fmt.money(next.amount)}</span>
        </a>`}

        <div class="m-card col gap-12">
          <div class="row between"><span class="label muted">Active vehicle</span><a class="btn btn-link btn-sm" href="#/me">Change</a></div>
          <div class="row gap-12">
            <img src=${EM.vehicleImg(r.vehicle.type)} alt="" style="width:76px;height:52px;object-fit:contain" />
            <div class="col gap-2 grow"><b class="h3">${v.groupName} · ${v.name}</b><span class="tag outline" style="align-self:flex-start;font-family:var(--sora);letter-spacing:.04em">${r.vehicle.plate}</span></div>
          </div>
        </div>

        <a class="m-card row gap-12" href="#/documents" style="color:inherit">
          <span class=${'pill nodot ' + (docsBad.length ? 'warn' : 'ok')} style="width:40px;height:40px;padding:0;justify-content:center;border-radius:10px">${EM.icon(docsBad.length ? 'file-warning' : 'shield-check', 20)}</span>
          <span class="grow col gap-2"><span class="label">${docsBad.length ? 'Documents need attention' : 'Documents OK'}</span><span class="tiny muted">${docsBad.length ? docsBad.map((d) => d.name).join(', ') : 'Licence, insurance and road tax are valid'}</span></span>
          ${h(EM.Pill, { tone: docsBad.length ? 'warn' : 'ok' }, docsBad.length ? 'Action needed' : 'All valid')}
        </a>

        <a class="m-card row gap-12" href="#/board" style="color:inherit">
          <span class="pill nodot neutral" style="width:40px;height:40px;padding:0;justify-content:center;border-radius:10px">${EM.icon('calendar-days', 20)}</span>
          <span class="grow col gap-2"><span class="label">Job board</span><span class="tiny muted">${board} scheduled jobs today match your filters</span></span>
          ${EM.icon('chevron-right', 20, { color: '#616161' })}
        </a>
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/home', HomeOffline, { code: 'J01', title: 'Home (offline)', flow: 'jobs' });
})();
