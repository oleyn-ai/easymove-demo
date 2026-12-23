/* B01 · Home — workspace switcher, notifications, "Where is it going?", live orders, book again,
   vehicles with group prices and the business credit card. */
(function () {
  'use strict';
  const EM = window.EM;
  const { html, h, useState } = EM;
  const MX = window.MX;
  const fmt = EM.fmt;

  function Notifications({ close }) {
    const s = EM.useStore();
    const list = s.notifications;
    const unread = list.filter((n) => n.unread).length;
    const open = (n) => { EM.set(() => { n.unread = false; }); close(); if (n.href) EM.go(n.href); };
    return html`<div class="modal-bd col gap-8" style="padding-top:0">
      <div class="row between"><span class="tiny muted">${unread ? fmt.plural(unread, 'unread update') : 'You are all caught up'}</span>
        <button type="button" class="btn btn-link btn-sm" disabled=${!unread} style=${!unread ? 'background:none!important' : ''} onClick=${() => EM.set(() => list.forEach((n) => { n.unread = false; }))}>Mark all read</button></div>
      <div class="list">${list.slice(0, 20).map((n) => html`<button type="button" key=${n.id} class="list-row" style=${'align-items:flex-start;' + (n.unread ? 'background:#FFFBFB;margin:0 -20px;padding-left:20px;padding-right:20px;width:calc(100% + 40px)' : '')} onClick=${() => open(n)}>
        <span class=${'ico ' + (n.unread ? 'red' : '')}>${EM.icon(n.icon || 'bell', 20)}</span>
        <span class="grow col gap-2" style="min-width:0"><span class=${'small ' + (n.unread ? 'strong' : '')} style="font-weight:${n.unread ? 600 : 500}">${n.title}</span><span class="tiny muted">${n.body}</span></span>
        <span class="col gap-4" style="align-items:flex-end"><span class="micro muted nowrap">${n.date === EM.TODAY ? n.time : fmt.dateShort(n.date)}</span>${n.unread ? html`<span class="live-dot red"></span>` : null}</span>
      </button>`)}</div>
    </div>`;
  }

  function Workspaces({ close }) {
    const s = EM.useStore();
    const cur = (s.mb && s.mb.workspace) || 'business';
    const pick = (w) => { EM.set((st) => { st.mb = st.mb || {}; st.mb.workspace = w; if (st.draft) st.draft.payment = w === 'personal' ? 'visa' : 'credit'; }); close(); EM.toast('Switched to ' + (w === 'business' ? s.company.short : 'Personal'), { tone: 'info', sub: w === 'business' ? 'Bookings go on the monthly statement' : 'Bookings are paid by card' }); };
    const row = (w, ab, name, sub, tone) => html`<button type="button" class="list-row" onClick=${() => pick(w)}>
      <span class=${'avatar ' + tone} style="width:40px;height:40px;font-size:14px;font-family:var(--sora)">${ab}</span>
      <span class="grow col gap-2"><span class="small strong">${name}</span><span class="tiny muted">${sub}</span></span>
      ${cur === w ? EM.icon('circle-check', 22, { color: '#EB2127' }) : html`<span class="mb-radio"></span>`}
    </button>`;
    return html`<div class="modal-bd col">
      <div class="list">
        ${row('business', 'KL', s.company.name, 'Business workspace · ' + s.team.length + ' members · ' + s.company.terms, 'ink')}
        ${row('personal', fmt.initials(s.user.name), s.user.name, 'Personal · pay by card', 'tint')}
      </div>
      <button type="button" class="btn btn-secondary btn-block mt-12" onClick=${() => { close(); EM.toast('Invite link needed', { tone: 'info', sub: 'Ask a workspace admin to invite ' + s.user.email }); }}>${EM.icon('plus', 18)}Join another workspace</button>
    </div>`;
  }

  function LiveCard({ o }) {
    const MB = window.MB;
    const st = MB.stage(o);
    const href = o.stage === 'scheduled' ? '/app/orders/' + o.id : o.stage === 'matching' ? '/app/book/finding/' + o.id : '/app/orders/' + o.id + '/track';
    const prog = o.stage === 'matching' ? 8 : o.stage === 'accepted' ? 22 : o.stage === 'at_pickup' ? 40 : o.stage === 'picked_up' ? 55 + 40 * ((o.stopsDone || 0) / o.stops.length) : 0;
    return html`<a class="m-card col gap-8" href=${'#' + href} style="width:272px;flex:none;color:inherit;padding:14px">
      <div class="row between gap-8"><${EM.Pill} tone=${st.tone} live=${MX.isActive(o)}>${o.stage === 'picked_up' ? 'In transit' : st.pill}</${EM.Pill}><span class="ref small">${o.id}</span></div>
      <span class="small strong ellipsis">${MX.routeLabel(o)}</span>
      <span class="tiny muted ellipsis">${o.rider ? o.rider.name + ' · ' + MX.vehicleLabel(o.vehicle) : o.stage === 'scheduled' ? 'Pickup ' + o.scheduledAt + ' · ' + MX.vehicleLabel(o.vehicle) : 'Offered to nearby riders · ' + MX.vehicleLabel(o.vehicle)}</span>
      ${o.stage === 'scheduled' ? html`<span class="tiny muted">Booked by ${o.bookedBy}</span>` : html`<${EM.Progress} value=${prog} tone=${MX.pendingExtra(o) ? 'warn' : 'red'} thin=${true} />`}
    </a>`;
  }
  function Home() {
    const MB = window.MB;
    const s = EM.useStore();
    const d = s.draft;
    const personal = s.mb && s.mb.workspace === 'personal';
    const unread = s.notifications.filter((n) => n.unread).length;
    const [when0, setWhen] = useState('now');
    const when = d ? d.when : when0;
    const chooseWhen = (w) => { if (d) MX.setDraft({ when: w }); else setWhen(w); };
    const book = () => { MX.setDraft((dd) => { dd.when = when; if (personal) dd.payment = 'visa'; }); EM.go('/app/book/route'); };
    const addDrop = () => MB.pickPlace({
      title: 'Where is it going?', inRoute: [d ? d.pickup.name : 'Central Kitchen'],
      onPick: (p) => { EM.set((st) => { const nd = st.draft || MX.newDraft(); nd.stops = [MB.stopFrom(p)]; nd.golden = false; nd.when = when; st.draft = nd; }); EM.go('/app/book/route'); },
    });
    const pickup = d ? d.pickup : s.places.find((p) => p.id === 'kitchen');
    const RANK = { picked_up: 0, at_pickup: 1, accepted: 2, matching: 3, scheduled: 4 };
    const mine = (o) => (o.bookedBy === s.user.name ? 0 : 1);
    const live = s.orders.filter((o) => MX.isActive(o) || (o.stage === 'scheduled' && o.date >= EM.TODAY)).slice().sort((a, b) => mine(a) - mine(b) || RANK[a.stage] - RANK[b.stage]);
    /* distinct recent routes for "Book again" */
    const again = []; const seen = new Set();
    for (const o of s.orders.filter((x) => x.bookedBy === s.user.name).concat(s.orders.filter((x) => x.bookedBy !== s.user.name))) {
      if (o.stage === 'cancelled') continue;
      const k = o.pickup.name + '>' + o.stops.map((x) => x.name).join('>') + '|' + o.vehicle;
      if (seen.has(k)) continue; seen.add(k); again.push(o);
      if (again.length >= 3) break;
    }
    const againTitle = (o) => (o.stops.length > 1 ? o.pickup.name + ' to ' + o.stops.length + (o.stops.every((x) => /outlet/i.test(x.name)) ? ' outlets' : ' stops') : o.pickup.name + ' to ' + o.stops[0].name);
    const againSub = (o) => (o.stops.length > 1 ? o.stops.map((x) => x.name.replace(/ outlet$/, '')).join(', ') : MB.short(o.stops[0].address)) + ' · ' + MX.vehicleLabel(o.vehicle);
    const used = MX.creditUsed(), avail = MX.creditAvailable(), limit = s.credit.limit;

    const header = html`<header class="scr-top" style="flex-direction:column;align-items:stretch;gap:14px;padding:12px 20px 20px">
      <div class="row between">
        <button type="button" class="row gap-8" aria-label=${'Workspace: ' + (personal ? 'Personal' : s.company.short) + '. Switch workspace'} style="height:44px;padding:0 12px 0 6px;border:1px solid var(--line);border-radius:999px;background:#fff"
          onClick=${() => EM.sheet({ title: 'Switch workspace', render: (close) => h(Workspaces, { close }) })}>
          <span class=${'avatar ' + (personal ? 'tint' : 'ink')} style="width:32px;height:32px;font-size:13px;font-family:var(--sora)">${personal ? fmt.initials(s.user.name) : 'KL'}</span>
          <span class="col" style="align-items:flex-start"><span style="font-size:14px;line-height:18px;font-weight:600">${personal ? s.user.name : s.company.short}</span><span class="muted" style="font-size:11px;line-height:14px;font-weight:500">${personal ? 'Personal workspace' : 'Business workspace'}</span></span>
          ${EM.icon('chevron-down', 18, { color: '#616161' })}
        </button>
        <button type="button" class="icon-btn round" style="width:44px;height:44px;background:var(--paper-alt)" aria-label=${'Notifications, ' + unread + ' unread'} onClick=${() => EM.sheet({ title: 'Notifications', render: (close) => h(Notifications, { close }) })}>
          ${EM.icon('bell', 22)}${unread ? html`<span style="position:absolute;top:10px;right:11px;width:8px;height:8px;border-radius:999px;background:#EB2127;border:2px solid #F7F7F7"></span>` : null}
        </button>
      </div>
      <h1 class="sora" style="font-size:26px;line-height:32px;font-weight:700;letter-spacing:-0.02em">${MB.greeting()}, ${s.user.first}</h1>
    </header>`;

    return html`<${EM.Screen} header=${header} tab="home">
      <div class="col gap-20">
        <section class="col gap-14" aria-labelledby="where" style="background:#fff;border:1px solid var(--line);border-radius:18px;padding:18px 16px 16px;gap:14px">
          <div class="row between"><h2 id="where" class="section-t">Where is it going?</h2>${d ? html`<button type="button" class="btn btn-link btn-sm" style="color:var(--ink-soft)" onClick=${() => { EM.set((st) => { st.draft = null; }); EM.toast('Draft cleared', { tone: 'info' }); }}>Clear draft</button>` : null}</div>
          <div class="row gap-12" style="align-items:stretch">
            <div aria-hidden="true" class="col" style="width:14px;align-items:center;padding:23px 0">
              <span style="width:10px;height:10px;border-radius:999px;border:2.5px solid #EB2127;background:#fff;flex:none"></span>
              <span style="flex:1;border-left:2px dashed var(--line);margin:4px 0"></span>
              <span style="width:10px;height:10px;border-radius:999px;background:#EB2127;flex:none"></span>
            </div>
            <div class="grow col" style="border:1.5px solid var(--line);border-radius:10px;overflow:hidden">
              <a href="#/app/book/route" onClick=${(e) => { e.preventDefault(); book(); }} class="col" style="justify-content:center;min-height:56px;padding:8px 14px;color:var(--ink);border-bottom:1px solid var(--line)">
                <span class="small strong" style="font-size:14px;line-height:20px">${pickup.name}</span><span class="tiny muted" style="font-weight:500">${MB.short(pickup.address)}</span>
              </a>
              ${d && d.stops.length ? html`<a href="#/app/book/route" class="row between gap-8" style="min-height:56px;padding:8px 14px;color:var(--ink)">
                  <span class="col" style="min-width:0"><span class="small strong ellipsis" style="font-size:14px;line-height:20px">${d.stops[0].name}${d.stops.length > 1 ? ' + ' + (d.stops.length - 1) + ' more' : ''}</span><span class="tiny muted ellipsis">Draft · ${MB.vehLabel(d.vehicle)} · ${fmt.money(MX.quote(d).total)}</span></span>
                  ${EM.icon('chevron-right', 20, { color: '#616161' })}</a>`
              : html`<button type="button" class="row between" style="min-height:56px;padding:8px 14px;border:0;background:var(--paper-alt);color:var(--ink-soft);width:100%;text-align:left" onClick=${addDrop}>
                  <span style="font-size:15px;line-height:22px">Add drop-off address</span>${EM.icon('plus', 20)}</button>`}
            </div>
          </div>
          <div class="row gap-8" role="group" aria-label="When">
            <${EM.Chip} on=${when === 'now'} icon="zap" onClick=${() => chooseWhen('now')}>Now</${EM.Chip}>
            <${EM.Chip} on=${when === 'scheduled'} icon="calendar" onClick=${() => chooseWhen('scheduled')}>Schedule</${EM.Chip}>
            ${when === 'scheduled' ? html`<span class="tiny muted">Pick the time on step 3</span>` : null}
          </div>
          <button type="button" class="btn btn-primary btn-lg btn-block" onClick=${book}>${d ? 'Continue booking' : 'Book a delivery'}</button>
        </section>

        ${live.length > 0 && html`<section class="col gap-10" aria-labelledby="live">
          <div class="row-b between"><h2 id="live" class="section-t row gap-8">Live orders <span class="badge">${live.length}</span></h2><a class="btn btn-link btn-sm" href="#/app/orders" style="color:var(--red-deep)">See all</a></div>
          <div class="row gap-10 scroll-x" style="margin:0 -20px;padding:0 20px 2px;scrollbar-width:none">${live.map((o) => html`<${LiveCard} key=${o.id} o=${o} />`)}</div>
        </section>`}

        <section class="col gap-10" aria-labelledby="again">
          <h2 id="again" class="section-t">Book again</h2>
          ${again.map((o) => html`<div key=${o.id} class="row gap-12" style="background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 12px 14px 16px">
            <${MB.Ico} name="history" />
            <span class="grow col gap-2" style="min-width:0"><span class="small strong ellipsis" style="font-size:14px;line-height:20px">${againTitle(o)}</span><span class="tiny muted ellipsis" style="font-weight:500">${againSub(o)}</span></span>
            <button type="button" class="btn btn-link" style="color:var(--red-deep);height:44px;padding:0 8px" onClick=${() => MB.rebook(o)}>Rebook</button>
          </div>`)}
        </section>

        <section class="col gap-10" aria-labelledby="veh">
          <div class="row-b between"><h2 id="veh" class="section-t">Vehicles</h2><button type="button" class="btn btn-link btn-sm" style="color:var(--red-deep);margin:-10px 0" onClick=${() => MB.sizeGuide(d ? EM.vehicle(d.vehicle).group : 'light')}>Size guide</button></div>
          <div class="g-2" style="gap:10px">${EM.VEHICLE_GROUPS.map((g) => {
            const from = Math.min(...EM.VEHICLES.filter((v) => v.group === g.id).map((v) => v.from));
            const go = () => { MX.setDraft((dd) => { if (EM.vehicle(dd.vehicle).group !== g.id) dd.vehicle = EM.VEHICLES.find((v) => v.group === g.id && v.kg >= ((dd.items && dd.items.weight) || 0)) ? EM.VEHICLES.find((v) => v.group === g.id && v.kg >= ((dd.items && dd.items.weight) || 0)).id : EM.VEHICLES.find((v) => v.group === g.id).id; if (!MB.helperOk(dd.vehicle)) dd.helpers = 0; }); EM.go('/app/book/vehicle'); };
            return html`<button type="button" key=${g.id} class="row gap-10" style="height:76px;padding:0 10px;background:#fff;border:1px solid var(--line);border-radius:14px;text-align:left" onClick=${go}>
              <img src=${EM.vehicleImg(g.id)} alt="" style="width:56px;height:44px;object-fit:contain;flex:none" />
              <span class="col gap-2" style="min-width:0"><span class="small strong">${g.name}</span><span class="tiny muted">From <span class="price">${fmt.money(from, { dp: 0 })}</span></span></span>
            </button>`;
          })}</div>
        </section>

        ${personal ? html`<section class="m-card col gap-10">
            <div class="row between"><h2 class="label muted">Personal workspace</h2><button type="button" class="btn btn-link btn-sm" style="color:var(--red-deep)" onClick=${() => EM.sheet({ title: 'Switch workspace', render: (close) => h(Workspaces, { close }) })}>Switch</button></div>
            <div class="row gap-12"><${MB.Ico} name="credit-card" /><span class="col gap-2"><span class="h3">Visa •• 4242</span><span class="tiny muted">Charged only when a rider accepts</span></span></div>
          </section>`
        : html`<a class="m-card col gap-10" href="#/app/billing" style="color:inherit" aria-label="Business credit, open billing">
            <div class="row between"><h2 class="label muted">Business credit · ${s.credit.terms}</h2><span class="row gap-2 small strong" style="color:var(--red-deep)">Billing${EM.icon('chevron-right', 16)}</span></div>
            <div class="row-b gap-8"><span class="sora tnum" style="font-size:24px;line-height:30px;font-weight:700;letter-spacing:-0.02em">${fmt.money(avail)}</span><span class="small muted">available</span></div>
            <${EM.Progress} value=${used} max=${limit} label="Credit used" />
            <span class="tiny muted">${fmt.money(used)} used of ${fmt.money(limit)} limit</span>
          </a>`}
      </div>
    </${EM.Screen}>`;
  }

  EM.screen('/app/home', Home, { code: 'B01', title: 'Home', flow: 'book', surface: 'app' });
})();
