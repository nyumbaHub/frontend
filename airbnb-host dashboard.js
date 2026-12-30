/**
 * airbnb-host-dashboard.js — NyumbaHub Airbnb Host Dashboard Controller
 *
 * MARKETPLACE DASHBOARD ONLY — no property-management features
 * (no maintenance, cleaning schedules, utilities, rent collection,
 * lease management, or tenant occupancy tools). This helps a host
 * list, promote, and monitor short-stay listings on the NyumbaHub
 * marketplace, and manage the booking availability calendar for that
 * marketplace activity only.
 *
 * INTEGRATION
 * - Loads after app.js and reuses window.NyumbaHubApp (Toasts,
 *   Session, PropertyUtils) rather than reimplementing it. Degrades
 *   gracefully if app.js isn't present.
 * - All data below is clearly marked SAMPLE DATA with a
 *   FUTURE BACKEND INTEGRATION comment showing the real endpoint shape
 *   for each section — nothing here pretends to be a live API response.
 * - Chart.js (loaded via CDN in airbnb-host-dashboard.html) powers
 *   every graph.
 */
(function () {
  'use strict';

  const App = window.NyumbaHubApp || null;
  const toast = (msg) => App ? App.Toasts.show(msg) : console.log('[Toast]', msg);

  let charts = {};
  let calDate = new Date(); // month currently shown in the booking calendar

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
    safeRun('renderMessagesPreview', renderMessagesPreview);
    safeRun('renderNotificationsPreview', renderNotificationsPreview);
    safeRun('renderActivityFeed', renderActivityFeed);
    safeRun('renderListings', renderListings);
    safeRun('bindListingFilters', bindListingFilters);
    safeRun('renderInquiries', renderInquiries);
    safeRun('renderBookings', renderBookings);
    safeRun('bindBookingActions', bindBookingActions);
    safeRun('renderCalendar', () => renderCalendar());
    safeRun('bindCalendarNav', bindCalendarNav);
    safeRun('renderTopPerforming', renderTopPerforming);
    safeRun('renderLocationTable', renderLocationTable);
    safeRun('bindPerformanceRangeTabs', bindPerformanceRangeTabs);
    safeRun('bindEarningsRangeTabs', bindEarningsRangeTabs);
    safeRun('renderDiscoveryChart', renderDiscoveryChart);
    safeRun('renderQualityScore', renderQualityScore);
    safeRun('renderReviews', renderReviews);
    safeRun('bindPromoteButtons', bindPromoteButtons);
    safeRun('bindQuickActions', bindQuickActions);
  }

  function safeRun (label, fn) {
    try { fn(); } catch (err) { console.error(`[AirbnbHostDashboard] "${label}" failed:`, err); }
  }

  /* ═════════════════════════════════════════════════════════════
     SAMPLE DATA — clearly marked, mirrors expected backend shape
  ═════════════════════════════════════════════════════════════ */
  const SAMPLE = {
    host: { name: 'Spencer', verified: false },

    listings: [
      { id: 'AB-001', title: 'Lake View Apartment', location: 'Kisumu', price: 'KSh 4,500/night', status: 'active', rating: 4.9, reviews: 58, views: 2850, favorites: 140, inquiries: 320, bookings: 72, conversion: '22.5%', img: 'photo-1600047509807-ba8f99d2cdde' },
      { id: 'AB-002', title: 'Cozy Studio, Westlands', location: 'Nairobi', price: 'KSh 3,200/night', status: 'active', rating: 4.7, reviews: 41, views: 2100, favorites: 96, inquiries: 240, bookings: 54, conversion: '22.5%', img: 'photo-1522708323590-d24dbb6b0267' },
      { id: 'AB-003', title: 'Beachfront Cottage', location: 'Mombasa', price: 'KSh 7,800/night', status: 'active', rating: 4.8, reviews: 27, views: 1900, favorites: 88, inquiries: 210, bookings: 38, conversion: '18.1%', img: 'photo-1600585154340-be6161a56a0c' },
      { id: 'AB-004', title: 'Garden Bungalow', location: 'Nakuru', price: 'KSh 5,000/night', status: 'pending', rating: 0, reviews: 0, views: 0, favorites: 0, inquiries: 0, bookings: 0, conversion: '—', img: 'photo-1613977257592-4871e5fcd7c4' },
      { id: 'AB-005', title: 'Maseno Guest House', location: 'Maseno', price: 'KSh 2,800/night', status: 'paused', rating: 4.6, reviews: 19, views: 980, favorites: 30, inquiries: 90, bookings: 14, conversion: '15.6%', img: 'photo-1502672260266-1c1ef2d93688' },
      { id: 'AB-006', title: 'Penthouse Suite', location: 'Nairobi', price: 'KSh 12,000/night', status: 'draft', rating: 0, reviews: 0, views: 0, favorites: 0, inquiries: 0, bookings: 0, conversion: '—', img: 'photo-1600210491892-03d54c0aaf87' },
    ],

    bookings: [
      { guest: 'Faith M.', avatar: 'photo-1589156280159-27698a70f29e', listing: 'Lake View Apartment', checkin: '23 Aug', checkout: '26 Aug', guests: 2, value: 'KSh 13,500', requested: '2h ago', status: 'pending' },
      { guest: 'James O.', avatar: 'photo-1531123897727-8f129e1688ce', listing: 'Cozy Studio, Westlands', checkin: '28 Aug', checkout: '30 Aug', guests: 1, value: 'KSh 6,400', requested: '5h ago', status: 'pending' },
      { guest: 'Grace W.', avatar: 'photo-1589156280159-27698a70f29e', listing: 'Beachfront Cottage', checkin: '1 Sep', checkout: '4 Sep', guests: 4, value: 'KSh 23,400', requested: '1d ago', status: 'confirmed' },
      { guest: 'Brian K.', avatar: 'photo-1507003211169-0a1dd7228f2d', listing: 'Maseno Guest House', checkin: '15 Aug', checkout: '17 Aug', guests: 2, value: 'KSh 5,600', requested: '4d ago', status: 'completed' },
    ],

    inquiries: [
      { name: 'Faith M.', avatar: 'photo-1589156280159-27698a70f29e', listing: 'Lake View Apartment', message: 'Is early check-in possible on the 23rd?', date: '1h ago', status: 'new' },
      { name: 'James O.', avatar: 'photo-1531123897727-8f129e1688ce', listing: 'Cozy Studio, Westlands', message: 'Does the price include cleaning fee?', date: '4h ago', status: 'replied' },
      { name: 'Grace W.', avatar: 'photo-1589156280159-27698a70f29e', listing: 'Beachfront Cottage', message: 'Is it pet friendly?', date: '1d ago', status: 'closed' },
    ],

    messages: [
      { name: 'Faith M.', listing: 'Lake View Apartment', preview: 'Perfect, see you on the 23rd!', time: '20m ago', avatar: 'photo-1589156280159-27698a70f29e' },
      { name: 'James O.', listing: 'Cozy Studio, Westlands', preview: 'Does the price include cleaning fee?', time: '4h ago', avatar: 'photo-1531123897727-8f129e1688ce' },
      { name: 'Grace W.', listing: 'Beachfront Cottage', preview: 'Thank you for confirming!', time: '1d ago', avatar: 'photo-1589156280159-27698a70f29e' },
    ],

    notifications: [
      { icon: 'fa-calendar-check', text: 'New booking request received for Lake View Apartment.' },
      { icon: 'fa-regular fa-eye', text: 'Your listing has received 120 views today.' },
      { icon: 'fa-heart', text: 'A guest saved your Beachfront Cottage.' },
      { icon: 'fa-star', text: 'Your listing has received a new 5-star review.' },
      { icon: 'fa-bullhorn', text: 'Your promotion expires tomorrow.' },
      { icon: 'fa-shield-halved', text: 'Your host verification has been approved.' },
    ],

    activity: [
      { icon: 'fa-regular fa-calendar-check', text: 'New booking request from Faith M.', time: '2h ago' },
      { icon: 'fa-regular fa-comment-dots', text: 'New inquiry on Lake View Apartment', time: '4h ago' },
      { icon: 'fa-regular fa-heart', text: '5 new favorites on Beachfront Cottage', time: '6h ago' },
      { icon: 'fa-solid fa-star', text: 'New 5-star review on Cozy Studio', time: '1d ago' },
      { icon: 'fa-solid fa-bullhorn', text: 'Featured promotion started on Lake View Apartment', time: '2d ago' },
      { icon: 'fa-solid fa-shield-halved', text: 'Host verification submitted for review', time: '3d ago' },
    ],

    insights: [
      'Your listing is receiving 18% more views than similar listings.',
      'Guests are showing high interest in your location this week.',
      'Your listing receives more bookings when photos are updated.',
      'Your current nightly price is competitive with similar listings.',
      'Adding more amenities could improve your listing quality.',
    ],

    topPerforming: [
      { title: 'Lake View Apartment', location: 'Kisumu', views: 2850, bookings: 72, earnings: 'KSh 420,000', rating: 4.9, img: 'photo-1600047509807-ba8f99d2cdde' },
      { title: 'Cozy Studio, Westlands', location: 'Nairobi', views: 2100, bookings: 54, earnings: 'KSh 240,000', rating: 4.7, img: 'photo-1522708323590-d24dbb6b0267' },
      { title: 'Beachfront Cottage', location: 'Mombasa', views: 1900, bookings: 38, earnings: 'KSh 218,000', rating: 4.8, img: 'photo-1600585154340-be6161a56a0c' },
    ],

    locations: [
      { name: 'Kisumu', views: 2850, inquiries: 320, bookings: 72, conversion: '22.5%', rating: 4.9 },
      { name: 'Maseno', views: 980, inquiries: 90, bookings: 14, conversion: '15.6%', rating: 4.6 },
      { name: 'Nairobi', views: 4100, inquiries: 240, bookings: 54, conversion: '22.5%', rating: 4.7 },
      { name: 'Mombasa', views: 1900, inquiries: 210, bookings: 38, conversion: '18.1%', rating: 4.8 },
      { name: 'Nakuru', views: 620, inquiries: 40, bookings: 0, conversion: '0%', rating: 0 },
    ],

    discovery: { 'NyumbaHub Search': 40, 'NyumbaHub Homepage': 20, 'Google': 14, 'Shared Link': 11, 'Featured Listings': 9, 'Maps': 4, 'Direct Traffic': 2 },

    qualityChecklist: [
      { label: 'High-quality photos', done: true },
      { label: 'Complete description', done: true },
      { label: 'Accurate location', done: true },
      { label: 'Amenities added', done: true },
      { label: 'Pricing added', done: true },
      { label: 'Availability configured', done: true },
      { label: 'Host verified', done: false },
      { label: 'Guest-friendly information', done: true },
    ],

    reviews: [
      { name: 'Brian K.', avatar: 'photo-1507003211169-0a1dd7228f2d', rating: 5, listing: 'Maseno Guest House', date: '3 days ago', comment: 'Spotless, well located, and the host responded within minutes. Would stay again!' },
      { name: 'Faith M.', avatar: 'photo-1589156280159-27698a70f29e', rating: 5, listing: 'Lake View Apartment', date: '1 week ago', comment: 'Incredible view and very comfortable. Exactly as pictured.' },
      { name: 'James O.', avatar: 'photo-1531123897727-8f129e1688ce', rating: 4, listing: 'Cozy Studio, Westlands', date: '2 weeks ago', comment: 'Great stay overall, just a bit noisy at night from the street.' },
    ],

    totalEarnings: 185000,

    calendarEvents: {
      // day -> status: 'request' | 'confirmed' | 'cancelled'
      // FUTURE BACKEND INTEGRATION: GET /api/airbnb/bookings?month=YYYY-MM
      3: 'confirmed', 4: 'confirmed', 5: 'confirmed',
      9: 'request', 10: 'request',
      15: 'cancelled',
      18: 'confirmed', 19: 'confirmed',
      23: 'request', 24: 'request', 25: 'request',
    },
  };

  /* ═════════════════════════════════════════════════════════════
     SIDEBAR / TOPNAV / NAVIGATION
  ═════════════════════════════════════════════════════════════ */
  function bindSidebarToggle () {
    const sidebar = document.getElementById('ahSidebar');
    document.getElementById('ahSidebarToggle')?.addEventListener('click', () => sidebar.classList.add('open'));
    document.getElementById('ahSidebarClose')?.addEventListener('click', () => sidebar.classList.remove('open'));
    document.addEventListener('click', e => {
      if (sidebar.classList.contains('open') && !sidebar.contains(e.target) && !e.target.closest('#ahSidebarToggle')) {
        sidebar.classList.remove('open');
      }
    });
  }

  function bindProfileDropdown () {
    const btn = document.getElementById('ahProfileBtn');
    const dropdown = document.getElementById('ahProfileDropdown');
    btn.addEventListener('click', e => { e.stopPropagation(); dropdown.classList.toggle('show'); });
    document.addEventListener('click', () => dropdown.classList.remove('show'));
  }

  function bindPanelNav () {
    const sidebarBtns = document.querySelectorAll('.ah-nav-item[data-panel]');
    const bottomNavBtns = document.querySelectorAll('.ah-bottom-nav-item[data-panel]');
    const gotoBtns = document.querySelectorAll('[data-goto]');

    function showPanel (panelName) {
      document.querySelectorAll('.ah-panel').forEach(p => p.classList.toggle('active', p.dataset.view === panelName));
      [...sidebarBtns, ...bottomNavBtns].forEach(btn => btn.classList.toggle('active', btn.dataset.panel === panelName));
      document.getElementById('ahSidebar').classList.remove('open');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    sidebarBtns.forEach(btn => btn.addEventListener('click', () => showPanel(btn.dataset.panel)));
    bottomNavBtns.forEach(btn => btn.addEventListener('click', () => showPanel(btn.dataset.panel)));
    gotoBtns.forEach(btn => btn.addEventListener('click', () => showPanel(btn.dataset.goto)));

    window.__ahShowPanel = showPanel;
  }

  function bindQuickActions () {
    document.getElementById('qaVerify')?.addEventListener('click', () => toast('Redirecting to account verification…'));
    document.getElementById('qaShare')?.addEventListener('click', () => {
      const listing = SAMPLE.listings[0];
      if (App) App.Sharing.copyLink(listing.id);
      else toast('Link copied.');
    });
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
    const name = user?.name || SAMPLE.host.name;
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

    document.getElementById('welcomeGreeting').textContent = `${greeting}, ${name.split(' ')[0]}.`;
    document.getElementById('hostNameTop').textContent = name.split(' ')[0];
    document.getElementById('currentDate').textContent = new Date().toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  function renderVerification () {
    const verified = SAMPLE.host.verified;
    const banner = document.getElementById('verifyBanner');
    banner.classList.toggle('ah-verify-banner--verified', verified);
    banner.classList.toggle('ah-verify-banner--pending', !verified);
    banner.querySelector('i').className = verified ? 'fa-solid fa-circle-check' : 'fa-solid fa-shield-halved';
    document.getElementById('verifyTitle').textContent = verified ? 'Verified Host' : 'Verification Required';
    document.getElementById('verifySub').textContent = verified ? 'Your host account is verified.' : 'Complete verification to build trust with guests.';
    document.getElementById('completeVerifyBtn').style.display = verified ? 'none' : 'inline-flex';
    document.getElementById('completeVerifyBtn').addEventListener('click', () => toast('Opening host verification…'));
    // FUTURE BACKEND INTEGRATION: GET /api/verification/status
  }

  /* ═════════════════════════════════════════════════════════════
     KPI COUNTERS
  ═════════════════════════════════════════════════════════════ */
  function animateKpiCounters () {
    document.getElementById('kpiEarnings').textContent = App ? App.PropertyUtils.formatPrice(SAMPLE.totalEarnings) : `KSh ${SAMPLE.totalEarnings.toLocaleString()}`;
    document.getElementById('earningsHeroVal').textContent = App ? App.PropertyUtils.formatPrice(SAMPLE.totalEarnings) : `KSh ${SAMPLE.totalEarnings.toLocaleString()}`;

    const nums = document.querySelectorAll('.ah-kpi-card__val[data-count]');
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
    // FUTURE BACKEND INTEGRATION: GET /api/airbnb/analytics/summary → populate data-count before observing
  }

  /* ═════════════════════════════════════════════════════════════
     PREVIEWS
  ═════════════════════════════════════════════════════════════ */
  function renderInsights () {
    document.getElementById('insightsList').innerHTML = SAMPLE.insights.map(text => `
      <div class="ah-insight-item"><i class="fa-solid fa-circle-info"></i><p>${escapeHtml(text)}</p></div>`).join('');
  }

  function renderMessagesPreview () {
    document.getElementById('messagesPreview').innerHTML = SAMPLE.messages.map(m => `
      <div class="ah-list-item">
        <img class="ah-list-avatar" src="https://images.unsplash.com/${m.avatar}?w=80&q=80" alt="${escapeHtml(m.name)}">
        <div class="ah-list-info"><div class="ah-list-name">${escapeHtml(m.name)}</div><div class="ah-list-sub">${escapeHtml(m.listing)}</div><div class="ah-list-msg">${escapeHtml(m.preview)}</div></div>
        <div class="ah-list-time">${escapeHtml(m.time)}</div>
      </div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/messages?limit=3&role=host
  }

  function renderNotificationsPreview () {
    document.getElementById('notificationsPreview').innerHTML = SAMPLE.notifications.slice(0, 4).map(n => `
      <div class="ah-activity-item"><div class="ah-activity-icon"><i class="fa-solid ${n.icon}"></i></div><div class="ah-activity-text">${escapeHtml(n.text)}</div></div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/notifications?limit=4 — defers to the existing notification system
  }

  function renderActivityFeed () {
    document.getElementById('activityFeed').innerHTML = SAMPLE.activity.map(a => `
      <div class="ah-activity-item"><div class="ah-activity-icon"><i class="${a.icon}"></i></div><div><div class="ah-activity-text">${escapeHtml(a.text)}</div><div class="ah-activity-time">${escapeHtml(a.time)}</div></div></div>`).join('');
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
      <div class="ah-listing-card">
        <div class="ah-listing-card__img">
          <span class="ah-listing-card__status ah-status--${p.status}">${statusLabel(p.status)}</span>
          ${p.rating ? `<span class="ah-listing-card__rating"><i class="fa-solid fa-star"></i> ${p.rating}</span>` : ''}
          <img src="https://images.unsplash.com/${p.img}?w=400&q=75" alt="${escapeHtml(p.title)}" loading="lazy">
        </div>
        <div class="ah-listing-card__body">
          <div class="ah-listing-card__price">${escapeHtml(p.price)}</div>
          <div class="ah-listing-card__title">${escapeHtml(p.title)}</div>
          <div class="ah-listing-card__loc"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(p.location)}${p.reviews ? ` · ${p.reviews} reviews` : ''}</div>
          <div class="ah-listing-card__stats">
            <span><i class="fa-regular fa-eye"></i> ${p.views.toLocaleString()}</span>
            <span><i class="fa-regular fa-heart"></i> ${p.favorites}</span>
            <span><i class="fa-regular fa-comment-dots"></i> ${p.inquiries}</span>
            <span><i class="fa-regular fa-calendar-check"></i> ${p.bookings}</span>
            <span><i class="fa-solid fa-percent"></i> ${p.conversion}</span>
          </div>
          <div class="ah-listing-card__btns">
            <a href="property-details.html?id=${encodeURIComponent(p.id)}" class="ah-listing-card__btn" title="View"><i class="fa-regular fa-eye"></i></a>
            <a href="upload-property.html?edit=${encodeURIComponent(p.id)}" class="ah-listing-card__btn" title="Edit"><i class="fa-solid fa-pen"></i></a>
            <button type="button" class="ah-listing-card__btn promote-listing-btn" data-title="${escapeAttr(p.title)}" title="Promote"><i class="fa-solid fa-bullhorn"></i></button>
            <button type="button" class="ah-listing-card__btn share-listing-btn" data-id="${escapeAttr(p.id)}" title="Share"><i class="fa-solid fa-share-nodes"></i></button>
            <button type="button" class="ah-listing-card__btn" title="More"><i class="fa-solid fa-ellipsis"></i></button>
          </div>
        </div>
      </div>`).join('');

    grid.querySelectorAll('.promote-listing-btn').forEach(btn => btn.addEventListener('click', () => {
      window.__ahShowPanel('promote');
      toast(`Opening promotion options for "${btn.dataset.title}"…`);
    }));
    grid.querySelectorAll('.share-listing-btn').forEach(btn => btn.addEventListener('click', () => {
      if (App) App.Sharing.copyLink(btn.dataset.id);
      else toast('Link copied.');
    }));
    // FUTURE BACKEND INTEGRATION: GET /api/airbnb/listings?host=me&status=<filter>
  }

  function statusLabel (status) {
    return { active: 'Active', pending: 'Pending Verification', draft: 'Draft', paused: 'Paused', expired: 'Expired', unavailable: 'Unavailable' }[status] || status;
  }

  function bindListingFilters () {
    document.querySelectorAll('#listingStatusChips .ah-status-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#listingStatusChips .ah-status-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        renderListings(chip.dataset.status);
      });
    });
  }

  /* ═════════════════════════════════════════════════════════════
     GUEST INQUIRIES
  ═════════════════════════════════════════════════════════════ */
  function renderInquiries () {
    document.getElementById('inquiriesFullList').innerHTML = SAMPLE.inquiries.map(i => `
      <div class="ah-list-item">
        <img class="ah-list-avatar" src="https://images.unsplash.com/${i.avatar}?w=80&q=80" alt="${escapeHtml(i.name)}">
        <div class="ah-list-info"><div class="ah-list-name">${escapeHtml(i.name)}</div><div class="ah-list-sub">${escapeHtml(i.listing)}</div><div class="ah-list-msg">${escapeHtml(i.message)}</div></div>
        <div class="ah-list-time">${escapeHtml(i.date)}</div>
        <span class="ah-list-status ah-list-status--${i.status === 'new' ? 'pending' : i.status === 'replied' ? 'confirmed' : 'cancelled'}">${capitalize(i.status)}</span>
        <div class="ah-list-btns">
          <a href="messages.html" class="ah-list-btn">Reply</a>
          <button type="button" class="ah-list-btn">View Conversation</button>
        </div>
      </div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/airbnb/inquiries?host=me
  }

  /* ═════════════════════════════════════════════════════════════
     BOOKING REQUESTS
  ═════════════════════════════════════════════════════════════ */
  function renderBookings () {
    document.getElementById('bookingsFullList').innerHTML = SAMPLE.bookings.map((b, i) => `
      <div class="ah-list-item" data-booking-index="${i}">
        <img class="ah-list-avatar" src="https://images.unsplash.com/${b.avatar}?w=80&q=80" alt="${escapeHtml(b.guest)}">
        <div class="ah-list-info">
          <div class="ah-list-name">${escapeHtml(b.guest)}</div>
          <div class="ah-list-sub">${escapeHtml(b.listing)} · ${escapeHtml(b.checkin)} – ${escapeHtml(b.checkout)} · ${b.guests} guest${b.guests > 1 ? 's' : ''}</div>
          <div class="ah-list-msg">Total: ${escapeHtml(b.value)}</div>
        </div>
        <div class="ah-list-time">${escapeHtml(b.requested)}</div>
        <span class="ah-list-status ah-list-status--${b.status}">${capitalize(b.status)}</span>
        <div class="ah-list-btns">
          ${b.status === 'pending' ? `
            <button type="button" class="ah-list-btn ah-list-btn--accept" data-accept="${i}">Accept</button>
            <button type="button" class="ah-list-btn ah-list-btn--decline" data-decline="${i}">Decline</button>` : ''}
          <a href="messages.html" class="ah-list-btn">Message</a>
        </div>
      </div>`).join('');
  }

  function bindBookingActions () {
    document.getElementById('bookingsFullList').addEventListener('click', e => {
      const acceptBtn = e.target.closest('[data-accept]');
      const declineBtn = e.target.closest('[data-decline]');
      if (acceptBtn) { toast('Booking request accepted.'); acceptBtn.closest('.ah-list-item').style.opacity = '.5'; }
      if (declineBtn) { toast('Booking request declined.'); declineBtn.closest('.ah-list-item').style.opacity = '.5'; }
    });
    // FUTURE BACKEND INTEGRATION: PATCH /api/airbnb/bookings/:id/accept|decline — connects to the existing NyumbaHub booking system
  }

  /* ═════════════════════════════════════════════════════════════
     BOOKING CALENDAR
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
    let html = dowLabels.map(d => `<div class="ah-cal-dow">${d}</div>`).join('');

    for (let i = 0; i < firstDay; i++) html += `<div class="ah-cal-day empty"></div>`;

    for (let day = 1; day <= daysInMonth; day++) {
      const isPast = isCurrentMonth && day < today.getDate();
      const eventStatus = SAMPLE.calendarEvents[day];
      let cls = 'ah-cal-day--available';
      let dotColor = '';
      if (isPast) { cls = 'ah-cal-day--past'; }
      else if (eventStatus === 'confirmed') { cls = 'ah-cal-day--confirmed'; dotColor = 'var(--green)'; }
      else if (eventStatus === 'request') { cls = 'ah-cal-day--request'; dotColor = '#eab308'; }
      else if (eventStatus === 'cancelled') { cls = 'ah-cal-day--cancelled'; dotColor = 'var(--red)'; }

      html += `<div class="ah-cal-day ${cls}" data-day="${day}" tabindex="0" role="button" aria-label="Day ${day}${eventStatus ? ', ' + eventStatus : ''}">${day}${dotColor ? `<span class="dot" style="background:${dotColor};"></span>` : ''}</div>`;
    }

    const grid = document.getElementById('calGrid');
    grid.innerHTML = html;

    grid.querySelectorAll('.ah-cal-day:not(.empty):not(.ah-cal-day--past)').forEach(cell => {
      cell.addEventListener('click', () => {
        const day = cell.dataset.day;
        const status = SAMPLE.calendarEvents[day];
        if (status) toast(`${calDate.toLocaleDateString('en-KE', { month: 'short' })} ${day}: booking ${status}. Open Bookings below for details.`);
        else toast(`${calDate.toLocaleDateString('en-KE', { month: 'short' })} ${day} is available.`);
      });
    });
    // FUTURE BACKEND INTEGRATION: GET /api/airbnb/bookings?month=<year>-<month> → populate SAMPLE.calendarEvents equivalent
  }

  function bindCalendarNav () {
    document.getElementById('calPrevBtn').addEventListener('click', () => {
      calDate = new Date(calDate.getFullYear(), calDate.getMonth() - 1, 1); // day fixed to 1 to avoid month-overflow on 29/30/31-day edges
      renderCalendar();
    });
    document.getElementById('calNextBtn').addEventListener('click', () => {
      calDate = new Date(calDate.getFullYear(), calDate.getMonth() + 1, 1);
      renderCalendar();
    });
  }

  /* ═════════════════════════════════════════════════════════════
     TOP PERFORMING / LOCATION TABLE
  ═════════════════════════════════════════════════════════════ */
  function renderTopPerforming () {
    document.getElementById('topPerformingList').innerHTML = SAMPLE.topPerforming.map((p, i) => `
      <div class="ah-rank-item">
        <div class="ah-rank-num">${i + 1}</div>
        <img class="ah-rank-img" src="https://images.unsplash.com/${p.img}?w=100&q=75" alt="${escapeHtml(p.title)}">
        <div class="ah-rank-info"><div class="ah-rank-title">${escapeHtml(p.title)}</div><div class="ah-rank-meta">${escapeHtml(p.location)} · ${p.bookings} bookings · <i class="fa-solid fa-star" style="color:#f59e0b;"></i> ${p.rating}</div></div>
        <div class="ah-rank-val">${escapeHtml(p.earnings)}<small>${p.views.toLocaleString()} views</small></div>
      </div>`).join('');
  }

  function renderLocationTable () {
    document.getElementById('locationTableBody').innerHTML = SAMPLE.locations.map(l => `
      <tr><td>${escapeHtml(l.name)}</td><td>${l.views.toLocaleString()}</td><td>${l.inquiries}</td><td>${l.bookings}</td><td>${escapeHtml(l.conversion)}</td><td>${l.rating ? `${l.rating} ★` : '—'}</td></tr>`).join('');
  }

  /* ═════════════════════════════════════════════════════════════
     CHARTS (Chart.js)
  ═════════════════════════════════════════════════════════════ */
  function destroyChart (id) { charts[id]?.destroy(); }

  function generateSeries (days, base, variance) {
    return Array.from({ length: Math.min(days, 30) }, () => Math.round(base + (Math.random() - 0.5) * variance));
  }

  function bindPerformanceRangeTabs () {
    const tabs = document.querySelectorAll('#perfRangeTabs .ah-range-tab');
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
          { label: 'Views', data: generateSeries(days, 600, 300), borderColor: '#081C3A', backgroundColor: 'rgba(8,28,58,.08)', tension: .35, fill: true },
          { label: 'Inquiries', data: generateSeries(days, 40, 20), borderColor: '#FF6B00', backgroundColor: 'rgba(255,107,0,.08)', tension: .35, fill: true },
          { label: 'Confirmed Bookings', data: generateSeries(days, 8, 5), borderColor: '#16A34A', backgroundColor: 'rgba(22,163,74,.08)', tension: .35, fill: true },
          { label: 'Cancelled', data: generateSeries(days, 2, 2), borderColor: '#DC2626', backgroundColor: 'rgba(220,38,38,.06)', tension: .35, fill: true },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } }, scales: { x: { ticks: { maxTicksLimit: 8, font: { size: 10 } } }, y: { ticks: { font: { size: 10 } } } } },
    });
    // FUTURE BACKEND INTEGRATION: GET /api/airbnb/analytics?range=<days> → { views:[], inquiries:[], confirmed:[], cancelled:[] }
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

  function bindEarningsRangeTabs () {
    const tabs = document.querySelectorAll('#earnRangeTabs .ah-range-tab');
    tabs.forEach(tab => tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      renderEarningsChart(Number(tab.dataset.range));
    }));
    renderEarningsChart(30);
  }

  function renderEarningsChart (days) {
    const ctx = document.getElementById('earningsChart');
    if (!ctx || typeof Chart === 'undefined') return;
    destroyChart('earningsChart');

    const labels = Array.from({ length: Math.min(days, 30) }, (_, i) => `Day ${i + 1}`);
    charts.earningsChart = new Chart(ctx, {
      type: 'line',
      data: { labels, datasets: [{ label: 'Earnings (KSh)', data: generateSeries(days, 6000, 3000), borderColor: '#FF6B00', backgroundColor: 'rgba(255,107,0,.1)', tension: .35, fill: true }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { maxTicksLimit: 8, font: { size: 10 } } }, y: { ticks: { font: { size: 10 } } } } },
    });
    // FUTURE BACKEND INTEGRATION: GET /api/airbnb/earnings?range=<days> — marketplace earnings only, never property-management expenses
  }

  /* ═════════════════════════════════════════════════════════════
     QUALITY SCORE
  ═════════════════════════════════════════════════════════════ */
  function renderQualityScore () {
    const done = SAMPLE.qualityChecklist.filter(c => c.done).length;
    const pct = Math.round((done / SAMPLE.qualityChecklist.length) * 100);
    const circumference = 264;
    const offset = circumference - (circumference * pct) / 100;

    document.getElementById('qualityScoreNum').textContent = `${pct}%`;
    const ring = document.getElementById('qualityRingFill');
    setTimeout(() => { ring.style.transition = 'stroke-dashoffset 1s ease'; ring.style.strokeDashoffset = offset; }, 150);

    document.getElementById('qualityChecklist').innerHTML = SAMPLE.qualityChecklist.map(c => `
      <div><i class="fa-solid ${c.done ? 'fa-circle-check' : 'fa-circle-xmark missing'}"></i> ${escapeHtml(c.label)}</div>`).join('');
  }

  /* ═════════════════════════════════════════════════════════════
     REVIEWS
  ═════════════════════════════════════════════════════════════ */
  function renderReviews () {
    document.getElementById('reviewsList').innerHTML = SAMPLE.reviews.map(r => `
      <div class="ah-review-item">
        <div class="ah-review-head">
          <img class="ah-review-avatar" src="https://images.unsplash.com/${r.avatar}?w=80&q=80" alt="${escapeHtml(r.name)}">
          <div><div class="ah-review-name">${escapeHtml(r.name)}</div><div class="ah-review-meta">${escapeHtml(r.listing)} · ${escapeHtml(r.date)}</div></div>
          <div class="ah-review-stars">${starString(r.rating)}</div>
        </div>
        <p class="ah-review-text">${escapeHtml(r.comment)}</p>
      </div>`).join('');

    document.getElementById('viewAllReviewsBtn').addEventListener('click', () => toast('Loading all reviews…'));
    // FUTURE BACKEND INTEGRATION: GET /api/airbnb/reviews?host=me
  }

  function starString (n) {
    return '<i class="fa-solid fa-star"></i>'.repeat(n) + '<i class="fa-regular fa-star"></i>'.repeat(Math.max(0, 5 - n));
  }

  /* ═════════════════════════════════════════════════════════════
     PROMOTE
  ═════════════════════════════════════════════════════════════ */
  function bindPromoteButtons () {
    document.querySelectorAll('.promote-select-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        toast(`"${btn.dataset.promo}" selected — choose a listing to continue.`);
        // FUTURE BACKEND INTEGRATION: POST /api/promotions { listingId, type: btn.dataset.promo, duration }
      });
    });
  }

  /* ═════════════════════════════════════════════════════════════
     UTIL
  ═════════════════════════════════════════════════════════════ */
  function escapeHtml (str) { const d = document.createElement('div'); d.textContent = str ?? ''; return d.innerHTML; }
  function escapeAttr (str) { return escapeHtml(str).replace(/"/g, '&quot;'); }
  function capitalize (str) { return str ? str.charAt(0).toUpperCase() + str.slice(1) : ''; }

})();