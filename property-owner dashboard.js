/**
 * NyumbaHub property owner dashboard.
 * Booking approvals and 48-hour reservation timers use the live booking
 * service on landlord-bookings.html. This dashboard keeps sample values
 * for its analytics and listing examples; it does not approve bookings.
 */
(function () {
  'use strict';

  const App = window.NyumbaHubApp || null;
  const toast = (msg) => App ? App.Toasts.show(msg) : console.log('[Toast]', msg);

  let charts = {};
  let calDate = new Date();
  let initialized = false;

  document.addEventListener('DOMContentLoaded', init);

  function init () {
    if (initialized) return;
    initialized = true;

    safeRun('bindSidebarToggle', bindSidebarToggle);
    safeRun('bindProfileDropdown', bindProfileDropdown);
    safeRun('bindPanelNav', bindPanelNav);
    safeRun('bindLogout', bindLogout);
    safeRun('renderWelcome', renderWelcome);
    safeRun('renderVerification', renderVerification);
    safeRun('animateKpiCounters', animateKpiCounters);
    safeRun('renderInsights', renderInsights);
    safeRun('renderBookingsPreview', renderBookingsPreview);
    safeRun('renderMessagesPreview', renderMessagesPreview);
    safeRun('renderNotificationsPreview', renderNotificationsPreview);
    safeRun('renderActivityFeed', renderActivityFeed);
    safeRun('renderListings', renderListings);
    safeRun('bindListingFilters', bindListingFilters);
    safeRun('renderBookingsFullList', renderBookingsFullList);
    safeRun('bindBookingActions', bindBookingActions);
    safeRun('renderCalendar', () => renderCalendar());
    safeRun('bindCalendarNav', bindCalendarNav);
    safeRun('renderViewingsFullList', renderViewingsFullList);
    safeRun('bindViewingActions', bindViewingActions);
    safeRun('renderInquiries', renderInquiries);
    safeRun('renderTopPerforming', renderTopPerforming);
    safeRun('renderLocationTable', renderLocationTable);
    safeRun('bindPerformanceRangeTabs', bindPerformanceRangeTabs);
    safeRun('renderDiscoveryChart', renderDiscoveryChart);
    safeRun('bindPromoteButtons', bindPromoteButtons);
    safeRun('renderListingPayments', renderListingPayments);
    safeRun('bindQuickActions', bindQuickActions);
  }

  function safeRun (label, fn) {
    try { fn(); } catch (err) { console.error(`[PropertyOwnerDashboard] "${label}" failed:`, err); }
  }

  /* ═════════════════════════════════════════════════════════════
     SAMPLE DATA — clearly marked, mirrors expected backend shape
  ═════════════════════════════════════════════════════════════ */
  const SEEKER_LABELS = { tenant: 'Tenant', airbnb_guest: 'Airbnb Guest', commercial_seeker: 'Commercial Seeker', property_buyer: 'Property Buyer' };

  const SAMPLE = {
    owner: { name: 'Spencer', verified: false },

    listings: [
      { id: 'PO-001', title: '2 Bedroom Apartment', location: 'Kilimani, Nairobi', purpose: 'rent', price: 'KSh 45,000/mo', type: 'Apartment', status: 'active', views: 1800, inquiries: 62, feeStatus: 'paid', img: 'photo-1560518883-ce09059eeffa' },
      { id: 'PO-002', title: 'Retail Shop, Moi Avenue', location: 'Nairobi CBD', purpose: 'rent', price: 'KSh 60,000/mo', type: 'Commercial', status: 'active', views: 1200, inquiries: 40, feeStatus: 'paid', img: 'photo-1441986300917-64674bd600d8' },
      { id: 'PO-003', title: 'Villa, Karen', location: 'Karen, Nairobi', purpose: 'sale', price: 'KSh 8,500,000', type: 'Villa', status: 'active', views: 2400, inquiries: 44, feeStatus: 'paid', img: 'photo-1600047509807-ba8f99d2cdde' },
      { id: 'PO-004', title: '3 Bedroom Maisonette', location: 'Kitengela', purpose: 'rent', price: 'KSh 35,000/mo', type: 'Maisonette', status: 'active', views: 980, inquiries: 22, feeStatus: 'pending', img: 'photo-1613977257592-4871e5fcd7c4' },
      { id: 'PO-005', title: 'Land Parcel, Kitengela', location: 'Kitengela', purpose: 'sale', price: 'KSh 3,200,000', type: 'Land', status: 'pending', views: 0, inquiries: 0, feeStatus: 'pending', img: 'photo-1500382017468-9049fed747ef' },
      { id: 'PO-006', title: 'Studio Apartment', location: 'Westlands, Nairobi', purpose: 'rent', price: 'KSh 25,000/mo', type: 'Studio', status: 'draft', views: 0, inquiries: 0, feeStatus: 'pending', img: 'photo-1522708323590-d24dbb6b0267' },
      { id: 'PO-007', title: 'Modern Bedsitter', location: 'Maseno, Kisumu', purpose: 'rent', price: 'KSh 8,000/mo', type: 'Bedsitter', status: 'rented', views: 3200, inquiries: 88, feeStatus: 'paid', img: 'photo-1502672260266-1c1ef2d93688' },
      { id: 'PO-008', title: 'Beachfront Cottage', location: 'Mombasa', purpose: 'rent', price: 'KSh 7,800/night', type: 'Airbnb', status: 'active', views: 1600, inquiries: 30, feeStatus: 'paid', img: 'photo-1600585154340-be6161a56a0c' },
      { id: 'PO-009', title: '4 Bedroom House', location: 'Runda, Nairobi', purpose: 'sale', price: 'KSh 22,000,000', type: 'House', status: 'paused', views: 660, inquiries: 8, feeStatus: 'paid', img: 'photo-1600210491892-03d54c0aaf87' },
    ],

    // The live booking state is loaded through landlord-bookings.html.
    // No local sample action starts or resets a reservation timer.
    bookings: [
      { guest: 'Samuel Otieno', avatar: 'photo-1531123897727-8f129e1688ce', property: '2 Bedroom Apartment', seekerType: 'tenant', status: 'pending_owner', requested: '2h ago' },
      { guest: 'Grace Wanjiru', avatar: 'photo-1589156280159-27698a70f29e', property: 'Beachfront Cottage', seekerType: 'airbnb_guest', status: 'temporarily_reserved', reservationExpiresAt: Date.now() + 28 * 60 * 60 * 1000, requested: '1d ago' },
      { guest: 'David Mutua', avatar: 'photo-1507003211169-0a1dd7228f2d', property: 'Retail Shop, Moi Avenue', seekerType: 'commercial_seeker', status: 'confirmed', requested: '3d ago' },
      { guest: 'Anne Njeri', avatar: 'photo-1589156280159-27698a70f29e', property: 'Villa, Karen', seekerType: 'property_buyer', status: 'rejected', requested: '5d ago' },
      { guest: 'Brian Kiptoo', avatar: 'photo-1507003211169-0a1dd7228f2d', property: 'Modern Bedsitter', seekerType: 'tenant', status: 'completed', requested: '2w ago' },
    ],

    viewings: [
      { client: 'Samuel Otieno', avatar: 'photo-1531123897727-8f129e1688ce', property: '2 Bedroom Apartment', date: 'Tomorrow, 10:00 AM', status: 'confirmed' },
      { client: 'Anne Njeri', avatar: 'photo-1589156280159-27698a70f29e', property: 'Villa, Karen', date: 'Fri, 22 Aug, 2:00 PM', status: 'scheduled' },
      { client: 'David Mutua', avatar: 'photo-1507003211169-0a1dd7228f2d', property: 'Retail Shop, Moi Avenue', date: 'Sat, 23 Aug, 11:00 AM', status: 'scheduled' },
    ],

    inquiries: [
      { name: 'Samuel Otieno', avatar: 'photo-1531123897727-8f129e1688ce', seekerType: 'tenant', property: '2 Bedroom Apartment', message: 'Is this still available? Can I view it this weekend?', date: '1h ago' },
      { name: 'Anne Njeri', avatar: 'photo-1589156280159-27698a70f29e', seekerType: 'property_buyer', property: 'Villa, Karen', message: 'Is the asking price negotiable?', date: '4h ago' },
      { name: 'David Mutua', avatar: 'photo-1507003211169-0a1dd7228f2d', seekerType: 'commercial_seeker', property: 'Retail Shop, Moi Avenue', message: 'Does the space include parking?', date: '1d ago' },
      { name: 'Faith Mwangi', avatar: 'photo-1589156280159-27698a70f29e', seekerType: 'airbnb_guest', property: 'Beachfront Cottage', message: 'Is early check-in possible?', date: '2d ago' },
    ],

    messages: [
      { name: 'Samuel Otieno', property: '2 Bedroom Apartment', preview: 'Thanks for confirming the viewing!', time: '20m ago', avatar: 'photo-1531123897727-8f129e1688ce' },
      { name: 'Grace Wanjiru', property: 'Beachfront Cottage', preview: 'Looking forward to my stay!', time: '5h ago', avatar: 'photo-1589156280159-27698a70f29e' },
      { name: 'David Mutua', property: 'Retail Shop, Moi Avenue', preview: 'Does the space include parking?', time: '1d ago', avatar: 'photo-1507003211169-0a1dd7228f2d' },
    ],

    notifications: [
      { icon: 'fa-comment-dots', text: 'New inquiry on 2 Bedroom Apartment.' },
      { icon: 'fa-circle-check', text: 'Modern Bedsitter has been verified.' },
      { icon: 'fa-key', text: 'Modern Bedsitter marked as rented.' },
      { icon: 'fa-calendar-check', text: 'Viewing confirmed for tomorrow, 10:00 AM.' },
      { icon: 'fa-hourglass-half', text: 'A booking is awaiting your response.' },
      { icon: 'fa-bullhorn', text: 'Your Featured promotion expires in 2 days.' },
    ],

    activity: [
      { icon: 'fa-regular fa-eye', text: '48 new views on Villa, Karen', time: '10m ago' },
      { icon: 'fa-regular fa-comment-dots', text: 'New inquiry from Anne Njeri (Property Buyer)', time: '4h ago' },
      { icon: 'fa-solid fa-key', text: 'Modern Bedsitter marked as rented', time: '1d ago' },
      { icon: 'fa-regular fa-calendar-check', text: 'Viewing scheduled for Retail Shop, Moi Avenue', time: '2d ago' },
      { icon: 'fa-solid fa-bullhorn', text: 'Featured promotion started on Villa, Karen', time: '3d ago' },
      { icon: 'fa-solid fa-shield-halved', text: 'Verification submitted for Land Parcel, Kitengela', time: '4d ago' },
    ],

    insights: [
      'Your Kilimani apartment is receiving 20% more views than similar rentals.',
      'Villa, Karen has had 3 inquiries this week but no confirmed viewing yet — a follow-up may help.',
      'Adding more photos could increase engagement on your Studio Apartment listing.',
      'Properties with a paid listing fee tend to appear higher in search results.',
    ],

    topPerforming: [
      { title: 'Villa, Karen', location: 'Karen', views: 2400, img: 'photo-1600047509807-ba8f99d2cdde' },
      { title: 'Modern Bedsitter', location: 'Maseno', views: 3200, img: 'photo-1502672260266-1c1ef2d93688' },
      { title: '2 Bedroom Apartment', location: 'Kilimani', views: 1800, img: 'photo-1560518883-ce09059eeffa' },
    ],

    locations: [
      { name: 'Kilimani', views: 1800, inquiries: 62, bookings: 4 },
      { name: 'Nairobi CBD', views: 1200, inquiries: 40, bookings: 2 },
      { name: 'Karen', views: 2400, inquiries: 44, bookings: 1 },
      { name: 'Kitengela', views: 980, inquiries: 22, bookings: 1 },
      { name: 'Maseno', views: 3200, inquiries: 88, bookings: 3 },
      { name: 'Mombasa', views: 1600, inquiries: 30, bookings: 2 },
    ],

    discovery: { 'NyumbaHub Search': 41, 'Homepage': 16, 'Google': 15, 'Shared Link': 11, 'Featured Listings': 10, 'Maps': 4, 'Direct Traffic': 3 },

    calendarEvents: { 5: 'confirmed', 9: 'scheduled', 14: 'confirmed', 20: 'scheduled', 26: 'confirmed' },

    // Informational only — what the owner pays NyumbaHub to publish/keep
    // each listing live. Not a payment collection record.
    listingPayments: [
      { propertyId: 'PO-001', title: '2 Bedroom Apartment', fee: 500, status: 'paid', paidOn: '3 Aug 2026' },
      { propertyId: 'PO-002', title: 'Retail Shop, Moi Avenue', fee: 800, status: 'paid', paidOn: '15 Jul 2026' },
      { propertyId: 'PO-003', title: 'Villa, Karen', fee: 1200, status: 'paid', paidOn: '20 Jun 2026' },
      { propertyId: 'PO-004', title: '3 Bedroom Maisonette', fee: 500, status: 'pending', paidOn: null },
      { propertyId: 'PO-005', title: 'Land Parcel, Kitengela', fee: 900, status: 'pending', paidOn: null },
      { propertyId: 'PO-007', title: 'Modern Bedsitter', fee: 400, status: 'paid', paidOn: '2 Jun 2026' },
      { propertyId: 'PO-008', title: 'Beachfront Cottage', fee: 700, status: 'paid', paidOn: '10 May 2026' },
      { propertyId: 'PO-009', title: '4 Bedroom House', fee: 1200, status: 'paid', paidOn: '28 Apr 2026' },
    ],
  };

  const BOOKING_LABELS = { requested: 'Requested', pending_owner: 'Waiting for owner decision', temporarily_reserved: 'Temporarily reserved', payment_pending: 'Payment pending', confirmed: 'Confirmed', rejected: 'Declined', cancelled: 'Cancelled', completed: 'Completed', expired: 'Expired' };

  /* ═════════════════════════════════════════════════════════════
     SIDEBAR / TOPNAV / NAVIGATION
  ═════════════════════════════════════════════════════════════ */
  function bindSidebarToggle () {
    const sidebar = document.getElementById('poSidebar');
    document.getElementById('poSidebarToggle')?.addEventListener('click', () => sidebar.classList.add('open'));
    document.getElementById('poSidebarClose')?.addEventListener('click', () => sidebar.classList.remove('open'));
    document.addEventListener('click', e => {
      if (sidebar.classList.contains('open') && !sidebar.contains(e.target) && !e.target.closest('#poSidebarToggle')) {
        sidebar.classList.remove('open');
      }
    });
  }

  function bindProfileDropdown () {
    const btn = document.getElementById('poProfileBtn');
    const dropdown = document.getElementById('poProfileDropdown');
    btn.addEventListener('click', e => { e.stopPropagation(); dropdown.classList.toggle('show'); });
    document.addEventListener('click', () => dropdown.classList.remove('show'));
  }

  function bindPanelNav () {
    const sidebarBtns = document.querySelectorAll('.po-nav-item[data-panel]');
    const bottomNavBtns = document.querySelectorAll('.po-bottom-nav-item[data-panel]');
    const gotoBtns = document.querySelectorAll('[data-goto]');

    function showPanel (panelName) {
      document.querySelectorAll('.po-panel').forEach(p => p.classList.toggle('active', p.dataset.view === panelName));
      [...sidebarBtns, ...bottomNavBtns].forEach(btn => btn.classList.toggle('active', btn.dataset.panel === panelName));
      document.getElementById('poSidebar').classList.remove('open');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    sidebarBtns.forEach(btn => btn.addEventListener('click', () => showPanel(btn.dataset.panel)));
    bottomNavBtns.forEach(btn => btn.addEventListener('click', () => showPanel(btn.dataset.panel)));
    gotoBtns.forEach(btn => btn.addEventListener('click', e => { e.preventDefault(); showPanel(btn.dataset.goto); }));

    window.__poShowPanel = showPanel;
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
    const name = user?.name || SAMPLE.owner.name;
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

    document.getElementById('welcomeGreeting').textContent = `${greeting}, ${name.split(' ')[0]}.`;
    document.getElementById('ownerNameTop').textContent = name.split(' ')[0];
    document.getElementById('currentDate').textContent = new Date().toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  function renderVerification () {
    const verified = SAMPLE.owner.verified;
    const banner = document.getElementById('verifyBanner');
    banner.classList.toggle('po-verify-banner--verified', verified);
    banner.classList.toggle('po-verify-banner--pending', !verified);
    banner.querySelector('i').className = verified ? 'fa-solid fa-circle-check' : 'fa-solid fa-shield-halved';
    document.getElementById('verifyTitle').textContent = verified ? 'Verified Owner' : 'Verification Required';
    document.getElementById('verifySub').textContent = verified ? 'Your account is verified.' : 'Complete verification to increase trust and visibility.';
    document.getElementById('completeVerifyBtn').style.display = verified ? 'none' : 'inline-flex';
    document.getElementById('completeVerifyBtn').addEventListener('click', () => toast('Opening account verification…'));
    // FUTURE BACKEND INTEGRATION: GET /api/verification/status
  }

  /* ═════════════════════════════════════════════════════════════
     KPI COUNTERS
  ═════════════════════════════════════════════════════════════ */
  function animateKpiCounters () {
    const nums = document.querySelectorAll('.po-kpi-card__val[data-count]');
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
    // FUTURE BACKEND INTEGRATION: GET /api/properties/analytics/summary?owner=me
  }

  /* ═════════════════════════════════════════════════════════════
     PREVIEWS
  ═════════════════════════════════════════════════════════════ */
  function renderInsights () {
    document.getElementById('insightsList').innerHTML = SAMPLE.insights.map(text => `
      <div class="po-insight-item"><i class="fa-solid fa-circle-info"></i><p>${escapeHtml(text)}</p></div>`).join('');
  }

  function renderBookingsPreview () {
    const mount = document.getElementById('bookingsPreview');
    if (!mount) return;
    mount.innerHTML = '<div class="po-list-item"><div class="po-list-info"><div class="po-list-name">Manage incoming booking requests</div><div class="po-list-sub">See current requests, owner decisions and payment deadlines.</div></div><a href="landlord-bookings.html" class="po-list-btn">Open</a></div>';
  }
  function renderMessagesPreview () {
    document.getElementById('messagesPreview').innerHTML = SAMPLE.messages.map(m => `
      <div class="po-list-item">
        <img class="po-list-avatar" src="https://images.unsplash.com/${m.avatar}?w=80&q=80" alt="${escapeHtml(m.name)}">
        <div class="po-list-info"><div class="po-list-name">${escapeHtml(m.name)}</div><div class="po-list-sub">${escapeHtml(m.property)}</div><div class="po-list-msg">${escapeHtml(m.preview)}</div></div>
        <div class="po-list-time">${escapeHtml(m.time)}</div>
      </div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/messages?limit=3&role=owner
  }

  function renderNotificationsPreview () {
    document.getElementById('notificationsPreview').innerHTML = SAMPLE.notifications.slice(0, 4).map(n => `
      <div class="po-activity-item"><div class="po-activity-icon"><i class="fa-solid ${n.icon}"></i></div><div class="po-activity-text">${escapeHtml(n.text)}</div></div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/notifications?limit=4 — defers to the existing notification system
  }

  function renderActivityFeed () {
    document.getElementById('activityFeed').innerHTML = SAMPLE.activity.map(a => `
      <div class="po-activity-item"><div class="po-activity-icon"><i class="${a.icon}"></i></div><div><div class="po-activity-text">${escapeHtml(a.text)}</div><div class="po-activity-time">${escapeHtml(a.time)}</div></div></div>`).join('');
  }

  /* ═════════════════════════════════════════════════════════════
     MY PROPERTIES
  ═════════════════════════════════════════════════════════════ */
  let currentPurposeFilter = 'all';
  let currentStatusFilter = 'all';

  function renderListings () {
    let list = SAMPLE.listings;
    if (currentPurposeFilter !== 'all') list = list.filter(l => l.purpose === currentPurposeFilter);
    if (currentStatusFilter !== 'all') list = list.filter(l => l.status === currentStatusFilter);

    const grid = document.getElementById('listingGrid');
    if (!list.length) {
      grid.innerHTML = `<p style="grid-column:1/-1;text-align:center;color:var(--text-muted);font-size:.84rem;padding:2rem 0;">No properties match this filter yet.</p>`;
      return;
    }

    grid.innerHTML = list.map(p => `
      <div class="po-listing-card">
        <div class="po-listing-card__img">
          <span class="po-listing-card__status po-status--${p.status}">${statusLabel(p.status)}</span>
          <span class="po-listing-card__purpose po-listing-card__purpose--${p.purpose}">${p.purpose === 'rent' ? 'For Rent' : 'For Sale'}</span>
          <img src="https://images.unsplash.com/${p.img}?w=400&q=75" alt="${escapeHtml(p.title)}" loading="lazy">
        </div>
        <div class="po-listing-card__body">
          <div class="po-listing-card__price">${escapeHtml(p.price)}</div>
          <div class="po-listing-card__title">${escapeHtml(p.title)}</div>
          <div class="po-listing-card__loc"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(p.location)} · ${escapeHtml(p.type)}</div>
          <div class="po-listing-card__stats">
            <span><i class="fa-regular fa-eye"></i> ${p.views.toLocaleString()}</span>
            <span><i class="fa-regular fa-comment-dots"></i> ${p.inquiries}</span>
          </div>
          <span class="po-listing-card__fee po-listing-card__fee--${p.feeStatus}"><i class="fa-solid fa-receipt"></i> Listing Fee: ${capitalize(p.feeStatus)}</span>
          <div class="po-listing-card__btns">
            <a href="property-details.html?id=${encodeURIComponent(p.id)}" class="po-listing-card__btn" title="View"><i class="fa-regular fa-eye"></i></a>
            <a href="upload-property.html?edit=${encodeURIComponent(p.id)}" class="po-listing-card__btn" title="Edit"><i class="fa-solid fa-pen"></i></a>
            <button type="button" class="po-listing-card__btn promote-listing-btn" data-title="${escapeAttr(p.title)}" title="Promote"><i class="fa-solid fa-bullhorn"></i></button>
            <button type="button" class="po-listing-card__btn share-listing-btn" data-id="${escapeAttr(p.id)}" title="Share"><i class="fa-solid fa-share-nodes"></i></button>
            <button type="button" class="po-listing-card__btn" title="More"><i class="fa-solid fa-ellipsis"></i></button>
          </div>
        </div>
      </div>`).join('');

    grid.querySelectorAll('.promote-listing-btn').forEach(btn => btn.addEventListener('click', () => {
      window.__poShowPanel('promote');
      toast(`Opening promotion options for "${btn.dataset.title}"…`);
    }));
    grid.querySelectorAll('.share-listing-btn').forEach(btn => btn.addEventListener('click', () => {
      if (App) App.Sharing.copyLink(btn.dataset.id);
      else toast('Link copied.');
    }));
    // FUTURE BACKEND INTEGRATION: GET /api/properties?owner=me&purpose=<filter>&status=<filter>
  }

  function statusLabel (status) {
    return { active: 'Active', pending: 'Pending Verification', draft: 'Draft', paused: 'Paused', expired: 'Expired', sold: 'Sold', rented: 'Rented' }[status] || status;
  }

  function bindListingFilters () {
    document.querySelectorAll('#purposeChips .po-status-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#purposeChips .po-status-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        currentPurposeFilter = chip.dataset.purpose;
        renderListings();
      });
    });
    document.querySelectorAll('#listingStatusChips .po-status-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#listingStatusChips .po-status-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        currentStatusFilter = chip.dataset.status;
        renderListings();
      });
    });
  }

  /* ═════════════════════════════════════════════════════════════
     BOOKINGS — mirrors the real NyumbaHub booking lifecycle
  ═════════════════════════════════════════════════════════════ */
  function renderBookingsFullList () {
    const mount = document.getElementById('bookingsFullList');
    if (!mount) return;
    mount.innerHTML = '<div class="po-list-item"><div class="po-list-info"><div class="po-list-name">Live booking requests</div><div class="po-list-sub">Owner decisions and payment timers are managed by NyumbaHub.</div></div><a class="po-list-btn" href="landlord-bookings.html">Open booking requests</a></div>';
  }

  function bindBookingActions () {
    // Owner approval is handled by landlord-bookings.html and the booking API.
  }
  function renderCalendar () {
    const year = calDate.getFullYear();
    const month = calDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

    document.getElementById('calMonthLabel').textContent = calDate.toLocaleDateString('en-KE', { month: 'long', year: 'numeric' });

    const dowLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    let html = dowLabels.map(d => `<div class="po-cal-dow">${d}</div>`).join('');

    for (let i = 0; i < firstDay; i++) html += `<div class="po-cal-day empty"></div>`;

    for (let day = 1; day <= daysInMonth; day++) {
      const isPast = isCurrentMonth && day < today.getDate();
      const eventStatus = SAMPLE.calendarEvents[day];
      let cls = 'po-cal-day--available';
      let dotColor = '';
      if (isPast) { cls = 'po-cal-day--past'; }
      else if (eventStatus === 'confirmed') { cls = 'po-cal-day--confirmed'; dotColor = 'var(--green)'; }
      else if (eventStatus === 'scheduled') { cls = 'po-cal-day--scheduled'; dotColor = '#2563EB'; }

      html += `<div class="po-cal-day ${cls}" data-day="${day}" tabindex="0" role="button" aria-label="Day ${day}${eventStatus ? ', ' + eventStatus : ''}">${day}${dotColor ? `<span class="dot" style="background:${dotColor};"></span>` : ''}</div>`;
    }

    const grid = document.getElementById('calGrid');
    grid.innerHTML = html;

    grid.querySelectorAll('.po-cal-day:not(.empty):not(.po-cal-day--past)').forEach(cell => {
      cell.addEventListener('click', () => {
        const day = cell.dataset.day;
        const status = SAMPLE.calendarEvents[day];
        if (status) toast(`${calDate.toLocaleDateString('en-KE', { month: 'short' })} ${day}: viewing ${status}. See Upcoming Viewings below for details.`);
        else toast(`${calDate.toLocaleDateString('en-KE', { month: 'short' })} ${day} is open.`);
      });
    });
    // FUTURE BACKEND INTEGRATION: GET /api/properties/viewings?owner=me&month=<year>-<month>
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
      <div class="po-list-item" data-viewing-index="${i}">
        <img class="po-list-avatar" src="https://images.unsplash.com/${v.avatar}?w=80&q=80" alt="${escapeHtml(v.client)}">
        <div class="po-list-info"><div class="po-list-name">${escapeHtml(v.client)}</div><div class="po-list-sub">${escapeHtml(v.property)}</div><div class="po-list-msg">${escapeHtml(v.date)}</div></div>
        <span class="po-booking-status po-booking-status--${v.status === 'confirmed' ? 'confirmed' : 'pending'}">${capitalize(v.status)}</span>
        <div class="po-list-btns">
          ${v.status !== 'confirmed' ? `<button type="button" class="po-list-btn po-list-btn--accept" data-confirm="${i}">Confirm</button>` : ''}
          <button type="button" class="po-list-btn" data-reschedule="${i}">Reschedule</button>
          <a href="messages.html" class="po-list-btn">Contact</a>
        </div>
      </div>`).join('');
  }

  function bindViewingActions () {
    document.getElementById('viewingsFullList').addEventListener('click', e => {
      const confirmBtn = e.target.closest('[data-confirm]');
      const rescheduleBtn = e.target.closest('[data-reschedule]');
      if (confirmBtn) {
        toast('Viewing confirmed.');
        const item = confirmBtn.closest('.po-list-item');
        item.querySelector('.po-booking-status').textContent = 'Confirmed';
        confirmBtn.remove();
      }
      if (rescheduleBtn) toast('Reschedule options are coming soon.');
    });
    // FUTURE BACKEND INTEGRATION: PATCH /api/bookings/:id/confirm-viewing — connects to the existing NyumbaHub booking system
  }

  /* ═════════════════════════════════════════════════════════════
     INQUIRIES
  ═════════════════════════════════════════════════════════════ */
  function renderInquiries () {
    document.getElementById('inquiriesFullList').innerHTML = SAMPLE.inquiries.map(i => `
      <div class="po-list-item">
        <img class="po-list-avatar" src="https://images.unsplash.com/${i.avatar}?w=80&q=80" alt="${escapeHtml(i.name)}">
        <div class="po-list-info">
          <div class="po-list-name">${escapeHtml(i.name)} <span style="font-weight:500;color:var(--text-muted);">— ${escapeHtml(SEEKER_LABELS[i.seekerType] || 'Property Seeker')}</span></div>
          <div class="po-list-sub">${escapeHtml(i.property)}</div>
          <div class="po-list-msg">${escapeHtml(i.message)}</div>
        </div>
        <div class="po-list-time">${escapeHtml(i.date)}</div>
        <div class="po-list-btns">
          <a href="messages.html" class="po-list-btn">Reply</a>
          <a href="property-details.html" class="po-list-btn">View Property</a>
        </div>
      </div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/properties/inquiries?owner=me
  }

  /* ═════════════════════════════════════════════════════════════
     TOP PERFORMING / LOCATION TABLE
  ═════════════════════════════════════════════════════════════ */
  function renderTopPerforming () {
    document.getElementById('topPerformingList').innerHTML = SAMPLE.topPerforming.map((p, i) => `
      <div class="po-rank-item">
        <div class="po-rank-num">${i + 1}</div>
        <img class="po-rank-img" src="https://images.unsplash.com/${p.img}?w=100&q=75" alt="${escapeHtml(p.title)}">
        <div class="po-rank-info"><div class="po-rank-title">${escapeHtml(p.title)}</div><div class="po-rank-meta">${escapeHtml(p.location)}</div></div>
        <div class="po-rank-val">${p.views.toLocaleString()}<small>views</small></div>
      </div>`).join('');
  }

  function renderLocationTable () {
    document.getElementById('locationTableBody').innerHTML = SAMPLE.locations.map(l => `
      <tr><td>${escapeHtml(l.name)}</td><td>${l.views.toLocaleString()}</td><td>${l.inquiries}</td><td>${l.bookings}</td></tr>`).join('');
  }

  /* ═════════════════════════════════════════════════════════════
     CHARTS (Chart.js)
  ═════════════════════════════════════════════════════════════ */
  function destroyChart (id) { charts[id]?.destroy(); }

  function generateSeries (days, base, variance) {
    return Array.from({ length: Math.min(days, 30) }, () => Math.round(base + (Math.random() - 0.5) * variance));
  }

  function bindPerformanceRangeTabs () {
    const tabs = document.querySelectorAll('#perfRangeTabs .po-range-tab');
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
          { label: 'Views', data: generateSeries(days, 320, 160), borderColor: '#081C3A', backgroundColor: 'rgba(8,28,58,.08)', tension: .35, fill: true },
          { label: 'Inquiries', data: generateSeries(days, 8, 5), borderColor: '#FF6B00', backgroundColor: 'rgba(255,107,0,.08)', tension: .35, fill: true },
          { label: 'Bookings', data: generateSeries(days, 2, 2), borderColor: '#16A34A', backgroundColor: 'rgba(22,163,74,.06)', tension: .35, fill: true },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } }, scales: { x: { ticks: { maxTicksLimit: 8, font: { size: 10 } } }, y: { ticks: { font: { size: 10 } } } } },
    });
    // FUTURE BACKEND INTEGRATION: GET /api/properties/analytics?owner=me&range=<days>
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
     PROMOTE
  ═════════════════════════════════════════════════════════════ */
  function bindPromoteButtons () {
    document.querySelectorAll('.promote-select-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        toast(`"${btn.dataset.promo}" selected — choose a property to continue.`);
        // FUTURE BACKEND INTEGRATION: POST /api/promotions { propertyId, type: btn.dataset.promo, duration }
      });
    });
  }

  /* ═════════════════════════════════════════════════════════════
     LISTING PAYMENTS — informational only (no checkout)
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
      <div class="po-list-item">
        <div class="po-list-info">
          <div class="po-list-name">${escapeHtml(r.title)}</div>
          <div class="po-list-sub">${escapeHtml(r.propertyId)}${r.paidOn ? ` · Paid on ${escapeHtml(r.paidOn)}` : ''}</div>
        </div>
        <div style="font-size:.86rem;font-weight:800;color:var(--po-navy);">${App ? App.PropertyUtils.formatPrice(r.fee) : `KSh ${r.fee.toLocaleString()}`}</div>
        <span class="po-pay-status po-pay-status--${r.status}">${capitalize(r.status)}</span>
      </div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/properties/listing-payments?owner=me — read-only view onto NyumbaHub's existing payment system, not a new payment flow
  }

  /* ═════════════════════════════════════════════════════════════
     UTIL
  ═════════════════════════════════════════════════════════════ */
  function escapeHtml (str) { const d = document.createElement('div'); d.textContent = str ?? ''; return d.innerHTML; }
  function escapeAttr (str) { return escapeHtml(str).replace(/"/g, '&quot;'); }
  function capitalize (str) { return str ? str.charAt(0).toUpperCase() + str.slice(1).replace(/_/g, ' ') : ''; }

})();
