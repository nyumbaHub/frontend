/**
 * real-estate-agent-dashboard.js — NyumbaHub Real Estate Agent Dashboard Controller
 *
 * NOTE ON SCOPE: this dashboard deliberately has NO payments, earnings,
 * or commission tracking — that system is not being built here. Deal
 * "value" fields shown in the pipeline are informational only (the
 * listing price associated with a deal), not a payment amount and not
 * anything the agent collects or processes through this page.
 *
 * INTEGRATION
 * - Loads after app.js and reuses window.NyumbaHubApp (Toasts, Session,
 *   PropertyUtils) rather than reimplementing it. Degrades gracefully
 *   if app.js isn't present.
 * - All data below is clearly marked SAMPLE DATA with a
 *   FUTURE BACKEND INTEGRATION comment showing the real endpoint shape
 *   for each section.
 * - Chart.js (loaded via CDN in real-estate-agent-dashboard.html) powers the graphs.
 */
(function () {
  'use strict';

  const App = window.NyumbaHubApp || null;
  const toast = (msg) => App ? App.Toasts.show(msg) : console.log('[Toast]', msg);

  let charts = {};
  let calDate = new Date(); // month currently shown in the viewing calendar
  let initialized = false;

  document.addEventListener('DOMContentLoaded', init);

  function init () {
    if (initialized) return; // guards against any environment that could fire DOMContentLoaded more than once
    initialized = true;

    safeRun('bindSidebarToggle', bindSidebarToggle);
    safeRun('bindProfileDropdown', bindProfileDropdown);
    safeRun('bindPanelNav', bindPanelNav);
    safeRun('bindLogout', bindLogout);
    safeRun('renderWelcome', renderWelcome);
    safeRun('renderVerification', renderVerification);
    safeRun('animateKpiCounters', animateKpiCounters);
    safeRun('renderInsights', renderInsights);
    safeRun('renderMiniPipeline', renderMiniPipeline);
    safeRun('renderViewingsPreview', renderViewingsPreview);
    safeRun('renderMessagesPreview', renderMessagesPreview);
    safeRun('renderNotificationsPreview', renderNotificationsPreview);
    safeRun('renderActivityFeed', renderActivityFeed);
    safeRun('renderListings', renderListings);
    safeRun('bindListingFilters', bindListingFilters);
    safeRun('renderClients', renderClients);
    safeRun('bindClientFilters', bindClientFilters);
    safeRun('bindAddClient', bindAddClient);
    safeRun('renderPipeline', renderPipeline);
    safeRun('bindPipelineFilters', bindPipelineFilters);
    safeRun('renderInquiries', renderInquiries);
    safeRun('renderCalendar', () => renderCalendar());
    safeRun('bindCalendarNav', bindCalendarNav);
    safeRun('renderViewingsFullList', renderViewingsFullList);
    safeRun('renderTopPerforming', renderTopPerforming);
    safeRun('renderTopClients', renderTopClients);
    safeRun('renderLocationTable', renderLocationTable);
    safeRun('renderListingPayments', renderListingPayments);
    safeRun('bindPerformanceRangeTabs', bindPerformanceRangeTabs);
    safeRun('renderDiscoveryChart', renderDiscoveryChart);
    safeRun('bindQuickActions', bindQuickActions);
  }

  function safeRun (label, fn) {
    try { fn(); } catch (err) { console.error(`[AgentDashboard] "${label}" failed:`, err); }
  }

  /* ═════════════════════════════════════════════════════════════
     SAMPLE DATA — clearly marked, mirrors expected backend shape
  ═════════════════════════════════════════════════════════════ */
  const SEEKER_LABELS = { tenant: 'Tenant Lead', airbnb_guest: 'Airbnb Guest', commercial_seeker: 'Commercial Client', property_buyer: 'Property Buyer Lead' };

  const SAMPLE = {
    agent: { name: 'Spencer', agency: 'NyumbaHub Realty Partners', verified: false },

    listings: [
      { id: 'RE-001', title: '2 Bedroom Apartment', location: 'Kilimani, Nairobi', price: 'KSh 45,000/mo', status: 'active', client: 'Grace Wanjiru (Landlord)', views: 3200, inquiries: 140, img: 'photo-1560518883-ce09059eeffa' },
      { id: 'RE-002', title: 'Retail Shop, Moi Avenue', location: 'Nairobi CBD', price: 'KSh 60,000/mo', status: 'active', client: 'James Odhiambo (Landlord)', views: 1900, inquiries: 60, img: 'photo-1441986300917-64674bd600d8' },
      { id: 'RE-003', title: 'Villa, Karen', location: 'Karen, Nairobi', price: 'KSh 8,500,000', status: 'pending', client: 'Faith Mwangi (Seller)', views: 0, inquiries: 0, img: 'photo-1600047509807-ba8f99d2cdde' },
      { id: 'RE-004', title: '3 Bedroom Maisonette', location: 'Kitengela', price: 'KSh 35,000/mo', status: 'active', client: 'Grace Wanjiru (Landlord)', views: 980, inquiries: 22, img: 'photo-1613977257592-4871e5fcd7c4' },
      { id: 'RE-005', title: 'Studio Apartment', location: 'Westlands, Nairobi', price: 'KSh 25,000/mo', status: 'draft', client: 'Brian Kiptoo (Landlord)', views: 0, inquiries: 0, img: 'photo-1522708323590-d24dbb6b0267' },
      { id: 'RE-006', title: '4 Bedroom House', location: 'Runda, Nairobi', price: 'KSh 22,000,000', status: 'sold', client: 'Faith Mwangi (Seller)', views: 2400, inquiries: 88, img: 'photo-1600585154340-be6161a56a0c' },
    ],

    clients: [
      { id: 'C-01', name: 'Grace Wanjiru', type: 'landlord', avatar: 'photo-1589156280159-27698a70f29e', properties: 2, lastContact: '2h ago' },
      { id: 'C-02', name: 'James Odhiambo', type: 'landlord', avatar: 'photo-1507003211169-0a1dd7228f2d', properties: 1, lastContact: '1d ago' },
      { id: 'C-03', name: 'Faith Mwangi', type: 'seller', avatar: 'photo-1589156280159-27698a70f29e', properties: 2, lastContact: '5h ago' },
      { id: 'C-04', name: 'Brian Kiptoo', type: 'landlord', avatar: 'photo-1507003211169-0a1dd7228f2d', properties: 1, lastContact: '3d ago' },
      { id: 'C-05', name: 'Samuel Otieno', type: 'buyer', avatar: 'photo-1531123897727-8f129e1688ce', properties: 0, lastContact: '6h ago' },
      { id: 'C-06', name: 'Anne Njeri', type: 'buyer', avatar: 'photo-1589156280159-27698a70f29e', properties: 0, lastContact: '2d ago' },
    ],

    deals: [
      { title: '2 Bedroom Apartment', client: 'Samuel Otieno · Tenant Lead', value: 'KSh 45,000/mo', type: 'rental', stage: 'new' },
      { title: 'Villa, Karen', client: 'Anne Njeri · Property Buyer Lead', value: 'KSh 8,500,000', type: 'sale', stage: 'new' },
      { title: 'Retail Shop, Moi Avenue', client: 'David Mutua · Commercial Client', value: 'KSh 60,000/mo', type: 'rental', stage: 'contacted' },
      { title: '3 Bedroom Maisonette', client: 'Peter Kamau · Tenant Lead', value: 'KSh 35,000/mo', type: 'rental', stage: 'viewing' },
      { title: '4 Bedroom House, Runda', client: 'Lucy Achieng · Property Buyer Lead', value: 'KSh 22,000,000', type: 'sale', stage: 'negotiation' },
      { title: 'Studio Apartment', client: 'Ken Mwangi · Tenant Lead', value: 'KSh 25,000/mo', type: 'rental', stage: 'negotiation' },
      { title: 'Land Parcel, Kitengela', client: 'Diana Wafula · Property Buyer Lead', value: 'KSh 3,200,000', type: 'sale', stage: 'closed' },
    ],

    inquiries: [
      { name: 'Samuel Otieno', avatar: 'photo-1531123897727-8f129e1688ce', seekerType: 'tenant', property: '2 Bedroom Apartment', message: 'Is this still available? Can I view it this weekend?', date: '1h ago', status: 'new' },
      { name: 'Anne Njeri', avatar: 'photo-1589156280159-27698a70f29e', seekerType: 'property_buyer', property: 'Villa, Karen', message: 'Is the asking price negotiable?', date: '4h ago', status: 'new' },
      { name: 'David Mutua', avatar: 'photo-1507003211169-0a1dd7228f2d', seekerType: 'commercial_seeker', property: 'Retail Shop, Moi Avenue', message: 'Does the space include parking?', date: '1d ago', status: 'contacted' },
    ],

    viewings: [
      { client: 'Samuel Otieno', avatar: 'photo-1531123897727-8f129e1688ce', property: '2 Bedroom Apartment', date: 'Tomorrow, 10:00 AM', status: 'confirmed' },
      { client: 'Anne Njeri', avatar: 'photo-1589156280159-27698a70f29e', property: 'Villa, Karen', date: 'Fri, 22 Aug, 2:00 PM', status: 'scheduled' },
      { client: 'Peter Kamau', avatar: 'photo-1507003211169-0a1dd7228f2d', property: '3 Bedroom Maisonette', date: 'Sat, 23 Aug, 11:00 AM', status: 'scheduled' },
    ],

    messages: [
      { name: 'Samuel Otieno', property: '2 Bedroom Apartment', preview: 'Thanks, see you tomorrow!', time: '15m ago', avatar: 'photo-1531123897727-8f129e1688ce' },
      { name: 'Grace Wanjiru', property: '2 Bedroom Apartment (Landlord)', preview: 'Let me know how the viewing went.', time: '3h ago', avatar: 'photo-1589156280159-27698a70f29e' },
      { name: 'David Mutua', property: 'Retail Shop, Moi Avenue', preview: 'Does the space include parking?', time: '1d ago', avatar: 'photo-1507003211169-0a1dd7228f2d' },
    ],

    notifications: [
      { icon: 'fa-comment-dots', text: 'New inquiry on 2 Bedroom Apartment from a Tenant Lead.' },
      { icon: 'fa-circle-check', text: 'Villa, Karen has been verified.' },
      { icon: 'fa-user-plus', text: 'New client added: Samuel Otieno.' },
      { icon: 'fa-calendar-check', text: 'Viewing confirmed for tomorrow, 10:00 AM.' },
      { icon: 'fa-house', text: 'Studio Apartment marked as rented.' },
      { icon: 'fa-star', text: 'You received a new client review.' },
    ],

    activity: [
      { icon: 'fa-regular fa-eye', text: '62 new views on 2 Bedroom Apartment', time: '20m ago' },
      { icon: 'fa-regular fa-comment-dots', text: 'New inquiry from Anne Njeri (Property Buyer Lead)', time: '4h ago' },
      { icon: 'fa-solid fa-handshake', text: 'Deal moved to Negotiation: 4 Bedroom House, Runda', time: '6h ago' },
      { icon: 'fa-solid fa-house', text: 'Land Parcel, Kitengela marked as sold', time: '1d ago' },
      { icon: 'fa-solid fa-user-plus', text: 'New client added: Brian Kiptoo', time: '2d ago' },
      { icon: 'fa-solid fa-shield-halved', text: 'Verification submitted for Villa, Karen', time: '3d ago' },
    ],

    insights: [
      'Your Kilimani listing is receiving 22% more views than similar apartments.',
      '3 of your deals have been in Negotiation for over a week — a follow-up may help.',
      'Listings with 6+ photos get noticeably more inquiries than those with fewer.',
      'Commercial inquiries in Nairobi CBD are trending up this month.',
    ],

    topPerforming: [
      { title: '2 Bedroom Apartment', location: 'Kilimani', views: 3200, img: 'photo-1560518883-ce09059eeffa' },
      { title: '4 Bedroom House', location: 'Runda', views: 2400, img: 'photo-1600585154340-be6161a56a0c' },
      { title: 'Retail Shop, Moi Avenue', location: 'Nairobi CBD', views: 1900, img: 'photo-1441986300917-64674bd600d8' },
    ],

    topClients: [
      { name: 'Grace Wanjiru', avatar: 'photo-1589156280159-27698a70f29e', meta: '2 active listings · Landlord' },
      { name: 'Faith Mwangi', avatar: 'photo-1589156280159-27698a70f29e', meta: '2 active listings · Seller' },
      { name: 'Samuel Otieno', avatar: 'photo-1531123897727-8f129e1688ce', meta: 'Active tenant lead · Viewing tomorrow' },
    ],

    locations: [
      { name: 'Kilimani', views: 3200, inquiries: 140, viewings: 18, closed: 3 },
      { name: 'Nairobi CBD', views: 1900, inquiries: 60, viewings: 9, closed: 1 },
      { name: 'Karen', views: 640, inquiries: 24, viewings: 5, closed: 0 },
      { name: 'Runda', views: 2400, inquiries: 88, viewings: 12, closed: 1 },
      { name: 'Kitengela', views: 980, inquiries: 22, viewings: 6, closed: 1 },
    ],

    discovery: { 'NyumbaHub Search': 38, 'Homepage': 17, 'Google': 16, 'Shared Link': 12, 'Featured Listings': 10, 'Maps': 4, 'Direct Traffic': 3 },

    // Informational only — what NyumbaHub charges to publish/keep each
    // listing live. Not a payment collection record; actual processing
    // happens through NyumbaHub's existing payment system.
    listingPayments: [
      { propertyId: 'RE-001', title: '2 Bedroom Apartment', fee: 500, status: 'paid', paidOn: '2 Aug 2026' },
      { propertyId: 'RE-002', title: 'Retail Shop, Moi Avenue', fee: 800, status: 'paid', paidOn: '10 Jul 2026' },
      { propertyId: 'RE-003', title: 'Villa, Karen', fee: 1200, status: 'pending', paidOn: null },
      { propertyId: 'RE-004', title: '3 Bedroom Maisonette', fee: 500, status: 'paid', paidOn: '28 Jun 2026' },
      { propertyId: 'RE-005', title: 'Studio Apartment', fee: 500, status: 'pending', paidOn: null },
      { propertyId: 'RE-006', title: '4 Bedroom House', fee: 1200, status: 'paid', paidOn: '15 May 2026' },
    ],

    calendarEvents: { 5: 'confirmed', 9: 'scheduled', 12: 'scheduled', 18: 'confirmed', 23: 'scheduled', 27: 'confirmed' },
  };

  const PIPELINE_STAGES = [
    { key: 'new', label: 'New Lead' },
    { key: 'contacted', label: 'Contacted' },
    { key: 'viewing', label: 'Viewing Scheduled' },
    { key: 'negotiation', label: 'Negotiation' },
    { key: 'closed', label: 'Closed' },
  ];

  /* ═════════════════════════════════════════════════════════════
     SIDEBAR / TOPNAV / NAVIGATION
  ═════════════════════════════════════════════════════════════ */
  function bindSidebarToggle () {
    const sidebar = document.getElementById('agSidebar');
    document.getElementById('agSidebarToggle')?.addEventListener('click', () => sidebar.classList.add('open'));
    document.getElementById('agSidebarClose')?.addEventListener('click', () => sidebar.classList.remove('open'));
    document.addEventListener('click', e => {
      if (sidebar.classList.contains('open') && !sidebar.contains(e.target) && !e.target.closest('#agSidebarToggle')) {
        sidebar.classList.remove('open');
      }
    });
  }

  function bindProfileDropdown () {
    const btn = document.getElementById('agProfileBtn');
    const dropdown = document.getElementById('agProfileDropdown');
    btn.addEventListener('click', e => { e.stopPropagation(); dropdown.classList.toggle('show'); });
    document.addEventListener('click', () => dropdown.classList.remove('show'));
  }

  function bindPanelNav () {
    const sidebarBtns = document.querySelectorAll('.ag-nav-item[data-panel]');
    const bottomNavBtns = document.querySelectorAll('.ag-bottom-nav-item[data-panel]');
    const gotoBtns = document.querySelectorAll('[data-goto]');

    function showPanel (panelName) {
      document.querySelectorAll('.ag-panel').forEach(p => p.classList.toggle('active', p.dataset.view === panelName));
      [...sidebarBtns, ...bottomNavBtns].forEach(btn => btn.classList.toggle('active', btn.dataset.panel === panelName));
      document.getElementById('agSidebar').classList.remove('open');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    sidebarBtns.forEach(btn => btn.addEventListener('click', () => showPanel(btn.dataset.panel)));
    bottomNavBtns.forEach(btn => btn.addEventListener('click', () => showPanel(btn.dataset.panel)));
    gotoBtns.forEach(btn => btn.addEventListener('click', e => { e.preventDefault(); showPanel(btn.dataset.goto); }));

    window.__agShowPanel = showPanel;
  }

  function bindQuickActions () {
    document.getElementById('qaVerify')?.addEventListener('click', () => toast('Redirecting to account verification…'));
  }

  function bindLogout () {
    const doLogout = () => {
      if (App) App.Session.logout('login.html');
      else { toast('Logged out.'); setTimeout(() => { window.location.href = 'login.html'; }, 500); }
    };
    document.getElementById('logoutBtn')?.addEventListener('click', doLogout);
    document.getElementById('dropdownLogoutBtn')?.addEventListener('click', doLogout);
  }

  /* ═════════════════════════════════════════════════════════════
     WELCOME + VERIFICATION
  ═════════════════════════════════════════════════════════════ */
  function renderWelcome () {
    const user = App?.Session.getCurrentUser();
    const name = user?.name || SAMPLE.agent.name;
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

    document.getElementById('welcomeGreeting').textContent = `${greeting}, ${name.split(' ')[0]}.`;
    document.getElementById('agentNameTop').textContent = name.split(' ')[0];
    document.getElementById('currentDate').textContent = new Date().toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  function renderVerification () {
    const verified = SAMPLE.agent.verified;
    const banner = document.getElementById('verifyBanner');
    banner.classList.toggle('ag-verify-banner--verified', verified);
    banner.classList.toggle('ag-verify-banner--pending', !verified);
    banner.querySelector('i').className = verified ? 'fa-solid fa-circle-check' : 'fa-solid fa-shield-halved';
    document.getElementById('verifyTitle').textContent = verified ? 'Verified Agent' : 'Verification Required';
    document.getElementById('verifySub').textContent = verified
      ? 'You are a NyumbaHub Verified Agent — clients transact with greater confidence.'
      : 'Verified agents build more trust with clients and buyers.';
    document.getElementById('completeVerifyBtn').style.display = verified ? 'none' : 'inline-flex';
    document.getElementById('completeVerifyBtn').addEventListener('click', () => toast('Opening agent verification…'));
    // FUTURE BACKEND INTEGRATION: GET /api/verification/status
  }

  /* ═════════════════════════════════════════════════════════════
     KPI COUNTERS
  ═════════════════════════════════════════════════════════════ */
  function animateKpiCounters () {
    const nums = document.querySelectorAll('.ag-kpi-card__val[data-count]');
    if (typeof IntersectionObserver === 'undefined') {
      nums.forEach(el => { el.textContent = Number(el.dataset.count).toLocaleString(); });
      return;
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const target = Number(el.dataset.count);
        let current = 0;
        const step = Math.max(1, Math.ceil(target / 40));
        const timer = setInterval(() => {
          current += step;
          if (current >= target) { current = target; clearInterval(timer); }
          el.textContent = current.toLocaleString();
        }, 22);
        observer.unobserve(el);
      });
    }, { threshold: 0.3 });
    nums.forEach(el => observer.observe(el));
    // FUTURE BACKEND INTEGRATION: GET /api/agents/me/analytics/summary → populate data-count before observing
  }

  /* ═════════════════════════════════════════════════════════════
     PREVIEWS
  ═════════════════════════════════════════════════════════════ */
  function renderInsights () {
    document.getElementById('insightsList').innerHTML = SAMPLE.insights.map(text => `
      <div class="ag-insight-item"><i class="fa-solid fa-circle-info"></i><p>${escapeHtml(text)}</p></div>`).join('');
  }

  function renderMiniPipeline () {
    const counts = {};
    PIPELINE_STAGES.forEach(s => { counts[s.key] = SAMPLE.deals.filter(d => d.stage === s.key).length; });
    document.getElementById('miniPipeline').innerHTML = `
      <div style="display:flex;gap:.6rem;flex-wrap:wrap;">
        ${PIPELINE_STAGES.map(s => `
          <div style="flex:1;min-width:90px;background:var(--off-white);border-radius:var(--radius-md);padding:.7rem;text-align:center;">
            <div style="font-size:1.1rem;font-weight:900;color:var(--ag-navy);">${counts[s.key]}</div>
            <div style="font-size:.62rem;color:var(--text-muted);font-weight:700;">${escapeHtml(s.label)}</div>
          </div>`).join('')}
      </div>`;
  }

  function renderViewingsPreview () {
    document.getElementById('viewingsPreview').innerHTML = SAMPLE.viewings.slice(0, 3).map(v => `
      <div class="ag-list-item">
        <img class="ag-list-avatar" src="https://images.unsplash.com/${v.avatar}?w=80&q=80" alt="${escapeHtml(v.client)}">
        <div class="ag-list-info"><div class="ag-list-name">${escapeHtml(v.client)}</div><div class="ag-list-sub">${escapeHtml(v.property)}</div><div class="ag-list-msg">${escapeHtml(v.date)}</div></div>
        <span class="ag-list-status ag-list-status--${v.status === 'confirmed' ? 'confirmed' : 'pending'}">${capitalize(v.status)}</span>
      </div>`).join('');
  }

  function renderMessagesPreview () {
    document.getElementById('messagesPreview').innerHTML = SAMPLE.messages.map(m => `
      <div class="ag-list-item">
        <img class="ag-list-avatar" src="https://images.unsplash.com/${m.avatar}?w=80&q=80" alt="${escapeHtml(m.name)}">
        <div class="ag-list-info"><div class="ag-list-name">${escapeHtml(m.name)}</div><div class="ag-list-sub">${escapeHtml(m.property)}</div><div class="ag-list-msg">${escapeHtml(m.preview)}</div></div>
        <div class="ag-list-time">${escapeHtml(m.time)}</div>
      </div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/messages?limit=3&role=agent
  }

  function renderNotificationsPreview () {
    document.getElementById('notificationsPreview').innerHTML = SAMPLE.notifications.slice(0, 4).map(n => `
      <div class="ag-activity-item"><div class="ag-activity-icon"><i class="fa-solid ${n.icon}"></i></div><div class="ag-activity-text">${escapeHtml(n.text)}</div></div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/notifications?limit=4 — defers to the existing notification system
  }

  function renderActivityFeed () {
    document.getElementById('activityFeed').innerHTML = SAMPLE.activity.map(a => `
      <div class="ag-activity-item"><div class="ag-activity-icon"><i class="${a.icon}"></i></div><div><div class="ag-activity-text">${escapeHtml(a.text)}</div><div class="ag-activity-time">${escapeHtml(a.time)}</div></div></div>`).join('');
  }

  /* ═════════════════════════════════════════════════════════════
     MY LISTINGS
  ═════════════════════════════════════════════════════════════ */
  function renderListings (filterStatus = 'all') {
    const list = filterStatus === 'all' ? SAMPLE.listings : SAMPLE.listings.filter(l => l.status === filterStatus);
    const grid = document.getElementById('listingGrid');

    if (!list.length) {
      grid.innerHTML = `<p style="grid-column:1/-1;text-align:center;color:var(--text-muted);font-size:.84rem;padding:2rem 0;">No listings match this filter yet.</p>`;
      return;
    }

    grid.innerHTML = list.map(p => `
      <div class="ag-listing-card">
        <div class="ag-listing-card__img">
          <span class="ag-listing-card__status ag-status--${p.status}">${statusLabel(p.status)}</span>
          <span class="ag-listing-card__client" title="${escapeAttr(p.client)}">${escapeHtml(p.client)}</span>
          <img src="https://images.unsplash.com/${p.img}?w=400&q=75" alt="${escapeHtml(p.title)}" loading="lazy">
        </div>
        <div class="ag-listing-card__body">
          <div class="ag-listing-card__price">${escapeHtml(p.price)}</div>
          <div class="ag-listing-card__title">${escapeHtml(p.title)}</div>
          <div class="ag-listing-card__loc"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(p.location)}</div>
          <div class="ag-listing-card__stats">
            <span><i class="fa-regular fa-eye"></i> ${p.views.toLocaleString()}</span>
            <span><i class="fa-regular fa-comment-dots"></i> ${p.inquiries}</span>
          </div>
          <div class="ag-listing-card__btns">
            <a href="property-details.html?id=${encodeURIComponent(p.id)}" class="ag-listing-card__btn" title="View"><i class="fa-regular fa-eye"></i></a>
            <a href="upload-property.html?edit=${encodeURIComponent(p.id)}" class="ag-listing-card__btn" title="Edit"><i class="fa-solid fa-pen"></i></a>
            <button type="button" class="ag-listing-card__btn share-listing-btn" data-id="${escapeAttr(p.id)}" title="Share"><i class="fa-solid fa-share-nodes"></i></button>
            <button type="button" class="ag-listing-card__btn" title="More"><i class="fa-solid fa-ellipsis"></i></button>
          </div>
        </div>
      </div>`).join('');

    grid.querySelectorAll('.share-listing-btn').forEach(btn => btn.addEventListener('click', () => {
      if (App) App.Sharing.copyLink(btn.dataset.id);
      else toast('Link copied.');
    }));
    // FUTURE BACKEND INTEGRATION: GET /api/properties?agent=me&status=<filter>
  }

  function statusLabel (status) {
    return { active: 'Active', pending: 'Pending Verification', draft: 'Draft', sold: 'Sold', rented: 'Rented', rejected: 'Rejected', 'under-review': 'Under Review' }[status] || status;
  }

  function bindListingFilters () {
    document.querySelectorAll('#listingStatusChips .ag-status-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#listingStatusChips .ag-status-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        renderListings(chip.dataset.status);
      });
    });
  }

  /* ═════════════════════════════════════════════════════════════
     CLIENTS
  ═════════════════════════════════════════════════════════════ */
  function renderClients (filterType = 'all') {
    const list = filterType === 'all' ? SAMPLE.clients : SAMPLE.clients.filter(c => c.type === filterType);
    const grid = document.getElementById('clientGrid');

    if (!list.length) {
      grid.innerHTML = `<p style="grid-column:1/-1;text-align:center;color:var(--text-muted);font-size:.84rem;padding:2rem 0;">No clients in this category yet.</p>`;
      return;
    }

    const typeLabel = { landlord: 'Landlord', seller: 'Seller', buyer: 'Buyer' };
    grid.innerHTML = list.map(c => `
      <div class="ag-client-card">
        <div class="ag-client-card__head">
          <img class="ag-client-avatar" src="https://images.unsplash.com/${c.avatar}?w=100&q=80" alt="${escapeHtml(c.name)}">
          <div><div class="ag-client-name">${escapeHtml(c.name)}</div><div class="ag-client-role">${typeLabel[c.type] || c.type}</div></div>
        </div>
        <div class="ag-client-stats">
          <div><strong>${c.properties}</strong>Properties</div>
          <div><strong>${escapeHtml(c.lastContact)}</strong>Last Contact</div>
        </div>
        <div class="ag-client-btns">
          <a href="messages.html" class="ag-client-btn"><i class="fa-regular fa-comment-dots"></i> Message</a>
          <button type="button" class="ag-client-btn" data-view-client="${escapeAttr(c.id)}"><i class="fa-regular fa-id-card"></i> View</button>
        </div>
      </div>`).join('');

    grid.querySelectorAll('[data-view-client]').forEach(btn => btn.addEventListener('click', () => toast('Client profile view is coming soon.')));
    // FUTURE BACKEND INTEGRATION: GET /api/agents/me/clients?type=<filter>
  }

  function bindClientFilters () {
    document.querySelectorAll('#clientTypeChips .ag-status-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#clientTypeChips .ag-status-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        renderClients(chip.dataset.type);
      });
    });
  }

  function bindAddClient () {
    document.getElementById('addClientBtn').addEventListener('click', () => toast('Add Client form is coming soon.'));
    // FUTURE BACKEND INTEGRATION: POST /api/agents/me/clients
  }

  /* ═════════════════════════════════════════════════════════════
     DEALS PIPELINE (Kanban)
  ═════════════════════════════════════════════════════════════ */
  function renderPipeline (filterType = 'all') {
    const deals = filterType === 'all' ? SAMPLE.deals : SAMPLE.deals.filter(d => d.type === filterType);
    const board = document.getElementById('pipelineBoard');

    board.innerHTML = PIPELINE_STAGES.map(stage => {
      const stageDeals = deals.filter(d => d.stage === stage.key);
      return `
        <div class="ag-pipeline-col">
          <div class="ag-pipeline-col__head"><span class="ag-pipeline-col__title">${escapeHtml(stage.label)}</span><span class="ag-pipeline-col__count">${stageDeals.length}</span></div>
          ${stageDeals.map(d => `
            <div class="ag-deal-card">
              <span class="ag-deal-card__type ag-deal-card__type--${d.type}">${d.type === 'sale' ? 'Sale' : 'Rental'}</span>
              <div class="ag-deal-card__title">${escapeHtml(d.title)}</div>
              <div class="ag-deal-card__client">${escapeHtml(d.client)}</div>
              <div class="ag-deal-card__value">${escapeHtml(d.value)}</div>
            </div>`).join('') || `<p style="font-size:.72rem;color:var(--grey-400);text-align:center;padding:1rem 0;">No deals here</p>`}
        </div>`;
    }).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/agents/me/deals?type=<filter> ; PATCH /api/agents/me/deals/:id/stage for drag-and-drop stage changes
  }

  function bindPipelineFilters () {
    document.querySelectorAll('#pipelineTypeChips .ag-status-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#pipelineTypeChips .ag-status-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        renderPipeline(chip.dataset.dealtype);
      });
    });
  }

  /* ═════════════════════════════════════════════════════════════
     PROPERTY INQUIRIES
  ═════════════════════════════════════════════════════════════ */
  function renderInquiries () {
    document.getElementById('inquiriesFullList').innerHTML = SAMPLE.inquiries.map(i => `
      <div class="ag-list-item">
        <img class="ag-list-avatar" src="https://images.unsplash.com/${i.avatar}?w=80&q=80" alt="${escapeHtml(i.name)}">
        <div class="ag-list-info">
          <div class="ag-list-name">${escapeHtml(i.name)} <span style="font-weight:500;color:var(--text-muted);">— ${escapeHtml(SEEKER_LABELS[i.seekerType] || 'Property Seeker')}</span></div>
          <div class="ag-list-sub">${escapeHtml(i.property)}</div>
          <div class="ag-list-msg">${escapeHtml(i.message)}</div>
        </div>
        <div class="ag-list-time">${escapeHtml(i.date)}</div>
        <span class="ag-list-status ag-list-status--${i.status === 'new' ? 'new' : 'confirmed'}">${capitalize(i.status)}</span>
        <div class="ag-list-btns">
          <a href="messages.html" class="ag-list-btn">Reply</a>
          <a href="property-details.html" class="ag-list-btn">View Property</a>
        </div>
      </div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/agents/me/inquiries
  }

  /* ═════════════════════════════════════════════════════════════
     VIEWING CALENDAR
  ═════════════════════════════════════════════════════════════ */
  function renderCalendar () {
    const year = calDate.getFullYear();
    const month = calDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

    document.getElementById('calMonthLabel').textContent = calDate.toLocaleDateString('en-KE', { month: 'long', year: 'numeric' });

    const dowLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    let html = dowLabels.map(d => `<div class="ag-cal-dow">${d}</div>`).join('');

    for (let i = 0; i < firstDay; i++) html += `<div class="ag-cal-day empty"></div>`;

    for (let day = 1; day <= daysInMonth; day++) {
      const isPast = isCurrentMonth && day < today.getDate();
      const eventStatus = SAMPLE.calendarEvents[day];
      let cls = 'ag-cal-day--available';
      let dotColor = '';
      if (isPast) { cls = 'ag-cal-day--past'; }
      else if (eventStatus === 'confirmed') { cls = 'ag-cal-day--confirmed'; dotColor = 'var(--green)'; }
      else if (eventStatus === 'scheduled') { cls = 'ag-cal-day--scheduled'; dotColor = '#2563EB'; }

      html += `<div class="ag-cal-day ${cls}" data-day="${day}" tabindex="0" role="button" aria-label="Day ${day}${eventStatus ? ', ' + eventStatus : ''}">${day}${dotColor ? `<span class="dot" style="background:${dotColor};"></span>` : ''}</div>`;
    }

    const grid = document.getElementById('calGrid');
    grid.innerHTML = html;

    grid.querySelectorAll('.ag-cal-day:not(.empty):not(.ag-cal-day--past)').forEach(cell => {
      cell.addEventListener('click', () => {
        const day = cell.dataset.day;
        const status = SAMPLE.calendarEvents[day];
        if (status) toast(`${calDate.toLocaleDateString('en-KE', { month: 'short' })} ${day}: viewing ${status}. See Upcoming Viewing Appointments below for details.`);
        else toast(`${calDate.toLocaleDateString('en-KE', { month: 'short' })} ${day} is open.`);
      });
    });
    // FUTURE BACKEND INTEGRATION: GET /api/agents/me/viewings?month=<year>-<month> → populate SAMPLE.calendarEvents equivalent
  }

  function bindCalendarNav () {
    // Day fixed to 1 before changing months, to avoid the classic setMonth
    // day-overflow bug (e.g. Aug 31 + 1 month silently landing on Oct 1).
    document.getElementById('calPrevBtn').addEventListener('click', () => {
      calDate = new Date(calDate.getFullYear(), calDate.getMonth() - 1, 1);
      renderCalendar();
    });
    document.getElementById('calNextBtn').addEventListener('click', () => {
      calDate = new Date(calDate.getFullYear(), calDate.getMonth() + 1, 1);
      renderCalendar();
    });
  }

  function renderViewingsFullList () {
    document.getElementById('viewingsFullList').innerHTML = SAMPLE.viewings.map((v, i) => `
      <div class="ag-list-item" data-viewing-index="${i}">
        <img class="ag-list-avatar" src="https://images.unsplash.com/${v.avatar}?w=80&q=80" alt="${escapeHtml(v.client)}">
        <div class="ag-list-info"><div class="ag-list-name">${escapeHtml(v.client)}</div><div class="ag-list-sub">${escapeHtml(v.property)}</div><div class="ag-list-msg">${escapeHtml(v.date)}</div></div>
        <span class="ag-list-status ag-list-status--${v.status === 'confirmed' ? 'confirmed' : 'pending'}">${capitalize(v.status)}</span>
        <div class="ag-list-btns">
          ${v.status !== 'confirmed' ? `<button type="button" class="ag-list-btn ag-list-btn--accept" data-confirm="${i}">Confirm</button>` : ''}
          <button type="button" class="ag-list-btn" data-reschedule="${i}">Reschedule</button>
          <a href="messages.html" class="ag-list-btn">Contact Client</a>
        </div>
      </div>`).join('');

    document.getElementById('viewingsFullList').addEventListener('click', e => {
      const confirmBtn = e.target.closest('[data-confirm]');
      const rescheduleBtn = e.target.closest('[data-reschedule]');
      if (confirmBtn) { toast('Viewing confirmed.'); confirmBtn.closest('.ag-list-item').querySelector('.ag-list-status').textContent = 'Confirmed'; confirmBtn.remove(); }
      if (rescheduleBtn) toast('Reschedule options are coming soon.');
    });
    // FUTURE BACKEND INTEGRATION: PATCH /api/agents/me/viewings/:id/confirm — connects to the existing NyumbaHub booking system
  }

  /* ═════════════════════════════════════════════════════════════
     TOP PERFORMING / TOP CLIENTS / LOCATION TABLE
  ═════════════════════════════════════════════════════════════ */
  function renderTopPerforming () {
    document.getElementById('topPerformingList').innerHTML = SAMPLE.topPerforming.map((p, i) => `
      <div class="ag-rank-item">
        <div class="ag-rank-num">${i + 1}</div>
        <img class="ag-rank-img" src="https://images.unsplash.com/${p.img}?w=100&q=75" alt="${escapeHtml(p.title)}">
        <div class="ag-rank-info"><div class="ag-rank-title">${escapeHtml(p.title)}</div><div class="ag-rank-meta">${escapeHtml(p.location)}</div></div>
        <div class="ag-rank-val">${p.views.toLocaleString()}<small>views</small></div>
      </div>`).join('');
  }

  function renderTopClients () {
    document.getElementById('topClientsList').innerHTML = SAMPLE.topClients.map((c, i) => `
      <div class="ag-rank-item">
        <div class="ag-rank-num">${i + 1}</div>
        <img class="ag-rank-img" style="border-radius:50%;" src="https://images.unsplash.com/${c.avatar}?w=100&q=75" alt="${escapeHtml(c.name)}">
        <div class="ag-rank-info"><div class="ag-rank-title">${escapeHtml(c.name)}</div><div class="ag-rank-meta">${escapeHtml(c.meta)}</div></div>
      </div>`).join('');
  }

  function renderLocationTable () {
    document.getElementById('locationTableBody').innerHTML = SAMPLE.locations.map(l => `
      <tr><td>${escapeHtml(l.name)}</td><td>${l.views.toLocaleString()}</td><td>${l.inquiries}</td><td>${l.viewings}</td><td>${l.closed}</td></tr>`).join('');
  }

  /* ═════════════════════════════════════════════════════════════
     LISTING PAYMENTS — informational display only (no checkout).
     Shows what NyumbaHub charges to publish/promote each listing, and
     whether that fee is currently paid or pending for each property.
  ═════════════════════════════════════════════════════════════ */
  function renderListingPayments () {
    const records = SAMPLE.listingPayments;
    const paid = records.filter(r => r.status === 'paid');
    const pending = records.filter(r => r.status === 'pending');
    const totalPaid = paid.reduce((sum, r) => sum + r.fee, 0);

    document.getElementById('totalListingFees').textContent = App ? App.PropertyUtils.formatPrice(totalPaid) : `KSh ${totalPaid.toLocaleString()}`;
    document.getElementById('listingsPaidCount').textContent = paid.length;
    document.getElementById('listingsPendingCount').textContent = pending.length;

    document.getElementById('listingPaymentsList').innerHTML = records.map(r => `
      <div class="ag-list-item">
        <div class="ag-list-info">
          <div class="ag-list-name">${escapeHtml(r.title)}</div>
          <div class="ag-list-sub">${escapeHtml(r.propertyId)}${r.paidOn ? ` · Paid on ${escapeHtml(r.paidOn)}` : ''}</div>
        </div>
        <div style="font-size:.86rem;font-weight:800;color:var(--ag-navy);">${App ? App.PropertyUtils.formatPrice(r.fee) : `KSh ${r.fee.toLocaleString()}`}</div>
        <span class="ag-list-status ag-list-status--${r.status === 'paid' ? 'confirmed' : 'pending'}">${capitalize(r.status)}</span>
      </div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/agents/me/listing-payments — read-only view onto NyumbaHub's existing payment system, not a new payment flow
  }

  /* ═════════════════════════════════════════════════════════════
     CHARTS (Chart.js)
  ═════════════════════════════════════════════════════════════ */
  function destroyChart (id) { charts[id]?.destroy(); }

  function generateSeries (days, base, variance) {
    return Array.from({ length: Math.min(days, 30) }, () => Math.round(base + (Math.random() - 0.5) * variance));
  }

  function bindPerformanceRangeTabs () {
    const tabs = document.querySelectorAll('#perfRangeTabs .ag-range-tab');
    tabs.forEach(tab => tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      renderPerformanceChart(Number(tab.dataset.range));
    }));
    renderPerformanceChart(30);
  }

  function renderPerformanceChart (days) {
    const ctx = document.getElementById('performanceChart');
    if (!ctx || typeof Chart === 'undefined') return;
    destroyChart('performanceChart');

    const labels = Array.from({ length: Math.min(days, 30) }, (_, i) => `Day ${i + 1}`);
    charts.performanceChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'Views', data: generateSeries(days, 700, 350), borderColor: '#081C3A', backgroundColor: 'rgba(8,28,58,.08)', tension: .35, fill: true },
          { label: 'Inquiries', data: generateSeries(days, 17, 10), borderColor: '#FF6B00', backgroundColor: 'rgba(255,107,0,.08)', tension: .35, fill: true },
          { label: 'Viewings', data: generateSeries(days, 5, 3), borderColor: '#2563EB', backgroundColor: 'rgba(37,99,235,.06)', tension: .35, fill: true },
          { label: 'Deals Closed', data: generateSeries(days, 1, 1), borderColor: '#16A34A', backgroundColor: 'rgba(22,163,74,.06)', tension: .35, fill: true },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } }, scales: { x: { ticks: { maxTicksLimit: 8, font: { size: 10 } } }, y: { ticks: { font: { size: 10 } } } } },
    });
    // FUTURE BACKEND INTEGRATION: GET /api/agents/me/analytics?range=<days> → { views:[], inquiries:[], viewings:[], closed:[] }
  }

  function renderDiscoveryChart () {
    const ctx = document.getElementById('discoveryChart');
    if (!ctx || typeof Chart === 'undefined') return;
    charts.discoveryChart = new Chart(ctx, {
      type: 'doughnut',
      data: { labels: Object.keys(SAMPLE.discovery), datasets: [{ data: Object.values(SAMPLE.discovery), backgroundColor: ['#081C3A', '#FF6B00', '#16A34A', '#2563EB', '#9333EA', '#0EA5E9', '#64748B'] }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10 } } } } },
    });
  }

  /* ═════════════════════════════════════════════════════════════
     UTIL
  ═════════════════════════════════════════════════════════════ */
  function escapeHtml (str) { const d = document.createElement('div'); d.textContent = str ?? ''; return d.innerHTML; }
  function escapeAttr (str) { return escapeHtml(str).replace(/"/g, '&quot;'); }
  function capitalize (str) { return str ? str.charAt(0).toUpperCase() + str.slice(1) : ''; }

})();