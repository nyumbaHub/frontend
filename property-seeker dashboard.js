/**
 * property-seeker-dashboard.js — NyumbaHub Property Seeker Dashboard Controller
 *
 * ONE adaptive dashboard shared by all four seeker modes (Tenant,
 * Airbnb Guest, Commercial Seeker, Property Buyer). The mode is read
 * from the shared `nyumbahub_user` localStorage record (same key
 * app.js's Session module already reads/writes) — no separate
 * dashboard files exist per mode, this file just shows/hides the
 * relevant blocks and relabels shared sections.
 *
 * REUSE, NOT DUPLICATION:
 * - Favorites shown in "Saved Properties" are REAL, pulled from
 *   window.NyumbaHubApp.Favorites (the existing favorites system) —
 *   not fabricated data.
 * - Map uses window.NyumbaHubMaps.initMap() from the existing maps.js.
 * - Everything else that would require a live backend (Recommended,
 *   Upcoming Viewings, Recently Viewed, Notifications preview) is
 *   CLEARLY marked as example content in the UI itself, per project
 *   rule 6 ("clearly separate temporary frontend mock data from real
 *   API data") — see the sd-demo-note banners in the HTML.
 */
(function () {
  'use strict';

  const App = window.NyumbaHubApp || null;
  const Maps = window.NyumbaHubMaps || null;
  const toast = (msg) => App ? App.Toasts.show(msg) : console.log('[Toast]', msg);

  const MODES = {
    tenant: {
      label: 'Tenant', icon: 'fa-house',
      welcomeSub: 'Find your next home without the stress.',
      recommendedTitle: 'Recommended Rentals',
      savedTitle: 'Saved Properties',
      viewingsTitle: 'Upcoming Viewings',
      inquiriesTitle: 'Booking Requests',
      preferencesTitle: 'Housing Preferences',
      prefTypeLabel: 'Property Type',
      prefTypeOptions: ['Bedsitter', 'Single Room', 'Apartment', 'House', 'Student Hostel'],
      searchTarget: 'listings.html',
      mapCenter: { lat: -1.286389, lng: 36.817223 },
    },
    airbnb_guest: {
      label: 'Airbnb Guest', icon: 'fa-bed',
      welcomeSub: 'Find your perfect stay.',
      recommendedTitle: 'Recommended Stays',
      savedTitle: 'Saved Stays',
      viewingsTitle: 'Booking History',
      inquiriesTitle: 'Host Messages',
      preferencesTitle: 'Travel & Stay Preferences',
      prefTypeLabel: 'Stay Type',
      prefTypeOptions: ['Entire Place', 'Private Room', 'Shared Room'],
      searchTarget: 'airbnb.html',
      mapCenter: { lat: -1.286389, lng: 36.817223 },
    },
    commercial_seeker: {
      label: 'Commercial Seeker', icon: 'fa-building',
      welcomeSub: 'Find the right space for your business.',
      recommendedTitle: 'Recommended Business Spaces',
      savedTitle: 'Saved Properties',
      viewingsTitle: 'Viewing Appointments',
      inquiriesTitle: 'Property Inquiries',
      preferencesTitle: 'Business Property Preferences',
      prefTypeLabel: 'Property Type',
      prefTypeOptions: ['Shop', 'Office', 'Warehouse', 'Showroom', 'Industrial Space', 'Commercial Land'],
      searchTarget: 'listings.html',
      mapCenter: { lat: -1.286389, lng: 36.817223 },
    },
    property_buyer: {
      label: 'Property Buyer', icon: 'fa-house-flag',
      welcomeSub: 'Find a property worth investing in.',
      recommendedTitle: 'Recommended Properties',
      savedTitle: 'Saved Properties',
      viewingsTitle: 'Viewing Appointments',
      inquiriesTitle: 'Purchase Inquiries',
      preferencesTitle: 'Buying Preferences',
      prefTypeLabel: 'Property Type',
      prefTypeOptions: ['House', 'Apartment', 'Land', 'Villa', 'Commercial Property', 'Development Property'],
      searchTarget: 'listings.html',
      mapCenter: { lat: -1.286389, lng: 36.817223 },
    },
    student_hostel: {
      label: 'Student Hostel', icon: 'fa-graduation-cap',
      welcomeSub: 'Find safe, affordable housing near your campus.',
      recommendedTitle: 'Recommended Hostels',
      savedTitle: 'Saved Hostels',
      viewingsTitle: 'Upcoming Viewings',
      inquiriesTitle: 'Hostel Owner Messages',
      preferencesTitle: 'Student Housing Preferences',
      prefTypeLabel: 'Room Type',
      prefTypeOptions: ['Single Room', 'Shared Room', 'Bedsitter', 'Hostel Bed'],
      searchTarget: 'listings.html',
      mapCenter: { lat: -0.0056, lng: 34.5989 }, // Maseno area — a common student hub
      hostelSectionTitle: 'Recommended Hostels Near You',
    },
  };

  const DEMO_PROPERTIES = [
    { id: 'demo1', title: 'Modern Bedsitter, Maseno', location: 'Maseno, Kisumu', price: 8000, img: 'photo-1502672260266-1c1ef2d93688', verified: true, featured: false, lat: -0.0056, lng: 34.5989 },
    { id: 'demo2', title: '2 Bedroom Apartment', location: 'Kilimani, Nairobi', price: 45000, img: 'photo-1560518883-ce09059eeffa', verified: true, featured: true, lat: -1.2921, lng: 36.7856 },
    { id: 'demo3', title: 'Retail Shop, Moi Avenue', location: 'Nairobi CBD', price: 60000, img: 'photo-1441986300917-64674bd600d8', verified: true, featured: false, lat: -1.2833, lng: 36.8236 },
    { id: 'demo4', title: 'Villa, Karen', location: 'Karen, Nairobi', price: 8500000, img: 'photo-1600047509807-ba8f99d2cdde', verified: true, featured: true, lat: -1.3197, lng: 36.7076 },
  ];

  let currentMode = 'tenant';
  let initialized = false;

  document.addEventListener('DOMContentLoaded', init);

  function init () {
    if (initialized) return;
    initialized = true;

    safeRun('loadMode', loadMode);
    safeRun('applyMode', applyMode);
    safeRun('bindUniversalSearch', bindUniversalSearch);
    safeRun('bindFilterChips', bindFilterChips);
    safeRun('renderRecommended', renderRecommended);
    safeRun('renderHostels', renderHostels);
    safeRun('renderNearby', renderNearby);
    safeRun('renderRecentlyViewed', renderRecentlyViewed);
    safeRun('renderSavedPreview', renderSavedPreview);
    safeRun('renderViewings', renderViewings);
    safeRun('renderCurrentBooking', renderCurrentBooking);
    safeRun('renderInquiries', renderInquiries);
    safeRun('renderNotificationsPreview', renderNotificationsPreview);
    safeRun('initMapIfNeeded', initMapIfNeeded);
    safeRun('bindPreferences', bindPreferences);
    safeRun('bindChangeModeModal', bindChangeModeModal);
    safeRun('bindFavoritesButtons', () => App?.Favorites.bindAllButtons());
    safeRun('revealFadeIns', revealFadeIns);

    App?.Favorites.onChange(renderSavedPreview);
  }

  function safeRun (label, fn) {
    try { fn(); } catch (err) { console.error(`[SeekerDashboard] "${label}" failed:`, err); }
  }

  /* ═════════════════════════════════════════════════════════════
     MODE LOADING / APPLICATION
  ═════════════════════════════════════════════════════════════ */
  function loadMode () {
    // 1. A URL param (?type=student_hostel) lets any link — the type-selection
    //    page, a marketing link, a "switch and view" shortcut — bring the
    //    dashboard straight to a specific mode's content on load.
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('type');

    // 2. Otherwise fall back to the saved preference from account setup.
    const user = App?.Session.getCurrentUser();
    const fromStorage = user?.seekerType;

    const chosen = MODES[fromUrl] ? fromUrl : (MODES[fromStorage] ? fromStorage : 'tenant');
    currentMode = chosen; // sensible default, not fabricated data

    // If the URL explicitly requested a mode, remember it for next time too —
    // so a direct/shared link updates the standing preference, not just this view.
    if (MODES[fromUrl] && App) {
      let u = {};
      try { u = JSON.parse((localStorage.getItem('nyumbahub_user') || sessionStorage.getItem('nyumbahub_user')) || '{}'); } catch { u = {}; }
      u.seekerType = fromUrl;
      localStorage.setItem('nyumbahub_user', JSON.stringify(u));
    }
  }

  function applyMode () {
    const cfg = MODES[currentMode];

    document.getElementById('modeIcon').className = `fa-solid ${cfg.icon}`;
    document.getElementById('modeLabel').textContent = cfg.label;

    const user = App?.Session.getCurrentUser();
    const name = user?.name ? user.name.split(' ')[0] : null;
    document.getElementById('welcomeGreeting').textContent = name ? `Welcome back, ${name} 👋` : 'Welcome back 👋';
    document.getElementById('welcomeSub').textContent = cfg.welcomeSub;

    document.getElementById('recommendedTitle').textContent = cfg.recommendedTitle;
    document.getElementById('savedTitle').textContent = cfg.savedTitle;
    document.getElementById('viewingsTitle').textContent = cfg.viewingsTitle;
    document.getElementById('inquiriesTitle').textContent = cfg.inquiriesTitle;
    document.getElementById('preferencesTitle').textContent = cfg.preferencesTitle;
    document.getElementById('prefTypeLabel').textContent = cfg.prefTypeLabel;

    const hostelTitleEl = document.getElementById('hostelSectionTitle');
    if (hostelTitleEl) hostelTitleEl.textContent = cfg.hostelSectionTitle || 'Student Housing / Hostels';

    const typeSelect = document.getElementById('prefType');
    typeSelect.innerHTML = cfg.prefTypeOptions.map(o => `<option>${escapeHtml(o)}</option>`).join('');

    document.querySelectorAll('[data-mode-block]').forEach(el => {
      const modes = el.dataset.modeBlock.split(',').map(m => m.trim());
      el.classList.toggle('mode-active', modes.includes(currentMode));
    });

    loadSavedPreferences();
  }

  /* ═════════════════════════════════════════════════════════════
     UNIVERSAL SEARCH
  ═════════════════════════════════════════════════════════════ */
  function bindUniversalSearch () {
    document.getElementById('universalSearchForm').addEventListener('submit', e => {
      e.preventDefault();
      const q = document.getElementById('universalSearchInput').value.trim();
      const target = MODES[currentMode].searchTarget;
      window.location.href = q ? `${target}?q=${encodeURIComponent(q)}` : target;
    });
  }

  /* ═════════════════════════════════════════════════════════════
     FILTER CHIPS
  ═════════════════════════════════════════════════════════════ */
  function bindFilterChips () {
    document.querySelectorAll('.sd-filter-chips').forEach(group => {
      group.addEventListener('click', e => {
        const chip = e.target.closest('.sd-filter-chip');
        if (!chip) return;
        group.querySelectorAll('.sd-filter-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
      });
    });
  }

  /* ═════════════════════════════════════════════════════════════
     PROPERTY CARD RENDERING (shared helper)
  ═════════════════════════════════════════════════════════════ */
  function propertyCardHTML (p, priceUnit) {
    const price = App ? App.PropertyUtils.formatPrice(p.price) : `KSh ${p.price.toLocaleString()}`;
    return `
      <div class="sd-prop-card">
        <div class="sd-prop-card__img">
          <img src="https://images.unsplash.com/${p.img}?w=400&q=75" alt="${escapeHtml(p.title)}" loading="lazy">
          <div class="sd-prop-card__badges">
            ${p.verified ? '<span class="sd-badge sd-badge--verified">Verified</span>' : ''}
            ${p.featured ? '<span class="sd-badge sd-badge--featured">Featured</span>' : ''}
          </div>
          <button type="button" class="sd-prop-card__heart" data-favorite-toggle='${escapeAttr(JSON.stringify({ id: p.id, title: p.title, price: p.price, location: p.location, image: `https://images.unsplash.com/${p.img}?w=400&q=75` }))}' data-favorite-id="${escapeAttr(p.id)}" aria-label="Save property"><i class="fa-regular fa-heart"></i></button>
        </div>
        <div class="sd-prop-card__body">
          <div class="sd-prop-card__price">${price}${priceUnit ? `<span>${priceUnit}</span>` : ''}</div>
          <div class="sd-prop-card__title">${escapeHtml(p.title)}</div>
          <div class="sd-prop-card__loc"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(p.location)}</div>
          <a href="property-details.html?id=${encodeURIComponent(p.id)}" class="sd-prop-card__btn">View Property</a>
        </div>
      </div>`;
  }

  function renderRecommended () {
    const unit = currentMode === 'tenant' || currentMode === 'student_hostel' ? '/mo' : currentMode === 'airbnb_guest' ? '/night' : '';
    const source = currentMode === 'student_hostel'
      ? DEMO_PROPERTIES.slice(0, 3).map(p => ({ ...p, title: p.title.replace('Modern Bedsitter, Maseno', 'Cedar Hostel — Single Room').replace('2 Bedroom Apartment', 'Unity Hostel — Shared Room').replace('Retail Shop, Moi Avenue', 'Maseno Student Villas') }))
      : DEMO_PROPERTIES;
    document.getElementById('recommendedGrid').innerHTML = source.map(p => propertyCardHTML(p, unit)).join('');
  }

  function renderHostels () {
    const grid = document.getElementById('hostelGrid');
    if (!grid) return;
    grid.innerHTML = DEMO_PROPERTIES.slice(0, 2).map(p => propertyCardHTML({ ...p, title: p.title + ' (Hostel Room)' }, '/mo')).join('');
  }

  /* ═════════════════════════════════════════════════════════════
     NEARBY / RECENTLY VIEWED (demo, clearly labelled in the HTML)
  ═════════════════════════════════════════════════════════════ */
  function renderNearby () {
    const el = document.getElementById('nearbyList');
    if (!el) return;
    el.innerHTML = DEMO_PROPERTIES.slice(0, 3).map(p => `
      <div class="sd-list-item">
        <img class="sd-list-thumb" src="https://images.unsplash.com/${p.img}?w=100&q=75" alt="${escapeHtml(p.title)}">
        <div class="sd-list-info"><div class="sd-list-title">${escapeHtml(p.title)}</div><div class="sd-list-sub">${escapeHtml(p.location)}</div></div>
        <a href="property-details.html?id=${encodeURIComponent(p.id)}" class="sd-card__link">View</a>
      </div>`).join('');
  }

  function renderRecentlyViewed () {
    const el = document.getElementById('recentlyViewedList');
    if (!el) return;
    el.innerHTML = `<div class="sd-empty-mini"><i class="fa-regular fa-clock"></i>No recently viewed properties yet. <a href="${MODES[currentMode].searchTarget}">Start browsing</a></div>`;
    // FUTURE BACKEND INTEGRATION: GET /api/users/me/recently-viewed
  }

  /* ═════════════════════════════════════════════════════════════
     SAVED PROPERTIES — REAL data via app.js Favorites
  ═════════════════════════════════════════════════════════════ */
  function renderSavedPreview () {
    const el = document.getElementById('savedPreview');
    if (!el) return;

    if (!App) {
      el.innerHTML = `<div class="sd-empty-mini">Favorites will appear here once app.js is loaded.</div>`;
      return;
    }

    const saved = App.Favorites.getAll().slice(0, 3);
    if (!saved.length) {
      el.innerHTML = `<div class="sd-empty-mini"><i class="fa-regular fa-heart"></i>No saved properties yet. <a href="${MODES[currentMode].searchTarget}">Start exploring</a></div>`;
      return;
    }

    el.innerHTML = saved.map(p => `
      <div class="sd-list-item">
        <img class="sd-list-thumb" src="${escapeAttr(p.image || 'images/property-placeholder.jpg')}" alt="${escapeHtml(p.title)}">
        <div class="sd-list-info"><div class="sd-list-title">${escapeHtml(p.title)}</div><div class="sd-list-sub">${escapeHtml(p.location || '')}</div></div>
        <a href="property-details.html?id=${encodeURIComponent(p.id)}" class="sd-card__link">View</a>
      </div>`).join('');
  }

  /* ═════════════════════════════════════════════════════════════
     VIEWINGS / BOOKINGS / INQUIRIES (demo, clearly labelled)
  ═════════════════════════════════════════════════════════════ */
  const DEMO_VIEWINGS = {
    tenant: [{ title: 'Modern Bedsitter, Maseno', sub: 'Tomorrow, 10:00 AM', status: 'pending' }, { title: '2 Bedroom Apartment', sub: '24 Aug, 2:00 PM', status: 'confirmed' }],
    airbnb_guest: [{ title: 'Lake View Apartment — completed stay', sub: '15–17 Aug 2026', status: 'completed' }, { title: 'Beachfront Cottage — cancelled', sub: '3–4 Jul 2026', status: 'cancelled' }],
    commercial_seeker: [{ title: 'Retail Shop, Moi Avenue', sub: 'Fri, 25 Aug, 11:00 AM', status: 'pending' }],
    property_buyer: [{ title: 'Villa, Karen', sub: 'Sat, 26 Aug, 9:00 AM', status: 'confirmed' }],
    student_hostel: [{ title: 'Cedar Hostel, Maseno', sub: 'Tomorrow, 3:00 PM', status: 'pending' }],
  };

  function renderViewings () {
    const list = DEMO_VIEWINGS[currentMode] || [];
    const el = document.getElementById('viewingsList');
    if (!list.length) { el.innerHTML = `<div class="sd-empty-mini">Nothing scheduled right now.</div>`; return; }
    el.innerHTML = list.map(v => `
      <div class="sd-list-item">
        <div class="sd-list-info"><div class="sd-list-title">${escapeHtml(v.title)}</div><div class="sd-list-sub">${escapeHtml(v.sub)}</div></div>
        <span class="sd-list-status sd-list-status--${v.status.replace(' ', '')}">${capitalize(v.status)}</span>
      </div>`).join('');
  }

  function renderCurrentBooking () {
    const el = document.getElementById('currentBookingBox');
    if (!el) return;
    el.innerHTML = `
      <div class="sd-list-item" style="border-bottom:none;">
        <img class="sd-list-thumb" src="https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?w=100&q=75" alt="Current stay">
        <div class="sd-list-info"><div class="sd-list-title">Lake View Apartment, Kisumu</div><div class="sd-list-sub">Check-in 23 Aug · Check-out 26 Aug</div></div>
        <span class="sd-list-status sd-list-status--confirmed">Confirmed</span>
      </div>`;
  }

  const DEMO_INQUIRIES = {
    tenant: [{ from: 'Samuel Otieno (Landlord)', preview: 'Sure, the viewing is confirmed for tomorrow.', time: '2h ago' }],
    airbnb_guest: [{ from: 'Host — Lake View Apartment', preview: 'Looking forward to hosting you!', time: '1d ago' }],
    commercial_seeker: [{ from: 'Agent — Retail Shop', preview: 'The space is available from next month.', time: '5h ago' }],
    property_buyer: [{ from: 'Seller — Villa, Karen', preview: 'Happy to negotiate on the asking price.', time: '1d ago' }],
    student_hostel: [{ from: 'Cedar Hostel Management', preview: 'A bed just opened up for next semester!', time: '3h ago' }],
  };

  function renderInquiries () {
    const list = DEMO_INQUIRIES[currentMode] || [];
    const el = document.getElementById('inquiriesList');
    if (!list.length) { el.innerHTML = `<div class="sd-empty-mini">No messages yet.</div>`; return; }
    el.innerHTML = list.map(i => `
      <div class="sd-list-item">
        <div class="sd-list-info"><div class="sd-list-title">${escapeHtml(i.from)}</div><div class="sd-list-sub">${escapeHtml(i.preview)}</div></div>
        <div style="font-size:.68rem;color:var(--grey-500);">${escapeHtml(i.time)}</div>
      </div>`).join('') + `<div style="text-align:center;margin-top:.8rem;"><a href="messages.html" class="sd-card__link">Open Messages</a></div>`;
  }

  /* ═════════════════════════════════════════════════════════════
     NOTIFICATIONS PREVIEW (mode-specific copy)
  ═════════════════════════════════════════════════════════════ */
  const NOTIF_COPY = {
    tenant: ['New property matching your search', 'Viewing reminder: tomorrow 10:00 AM', 'Message from your landlord'],
    airbnb_guest: ['Booking confirmed for Lake View Apartment', 'Check-in reminder for your upcoming stay', 'Message from your host'],
    commercial_seeker: ['New commercial property matching your criteria', 'Viewing reminder for Retail Shop', 'Message from an agent'],
    property_buyer: ['New property matching your criteria', 'Message from a seller', 'Price change on a saved property'],
    student_hostel: ['New hostel bed available near your campus', 'Viewing reminder: tomorrow 3:00 PM', 'Message from hostel management'],
  };

  function renderNotificationsPreview () {
    const list = NOTIF_COPY[currentMode] || [];
    document.getElementById('notificationsPreview').innerHTML = list.map(text => `
      <div class="sd-list-item"><div class="sd-list-info"><div class="sd-list-title" style="font-weight:600;font-size:.8rem;">${escapeHtml(text)}</div></div></div>`).join('');
  }

  /* ═════════════════════════════════════════════════════════════
     MAP
  ═════════════════════════════════════════════════════════════ */
  async function initMapIfNeeded () {
    const mapBlock = document.getElementById('seekerMap')?.closest('[data-mode-block]');
    if (!mapBlock || !mapBlock.classList.contains('mode-active') || !Maps) return;

    const map = await Maps.initMap('seekerMap', { center: MODES[currentMode].mapCenter, zoom: 12 });
    if (map) Maps.addMultipleMarkers('seekerMap', DEMO_PROPERTIES);
  }

  /* ═════════════════════════════════════════════════════════════
     PREFERENCES
  ═════════════════════════════════════════════════════════════ */
  function prefsKey () { return `nyumbahub_seeker_prefs_${currentMode}`; }

  function loadSavedPreferences () {
    try {
      const saved = JSON.parse(localStorage.getItem(prefsKey()) || '{}');
      if (saved.location) document.getElementById('prefLocation').value = saved.location;
      if (saved.budget) document.getElementById('prefBudget').value = saved.budget;
      if (saved.type) document.getElementById('prefType').value = saved.type;
      if (saved.notify) document.getElementById('prefNotify').value = saved.notify;
      // Mode-specific extra fields — only present in the DOM for their relevant mode.
      setIfExists('campusInput', saved.campus);
      setIfExists('campusDistance', saved.campusDistance);
      setIfExists('leaseTermSelect', saved.leaseTerm);
      setIfExists('spaceSizeInput', saved.spaceSize);
    } catch { /* no saved preferences yet */ }
  }

  function setIfExists (id, value) {
    const el = document.getElementById(id);
    if (el && value) el.value = value;
  }

  function bindPreferences () {
    document.getElementById('savePrefsBtn').addEventListener('click', () => {
      const prefs = {
        location: document.getElementById('prefLocation').value.trim(),
        budget: document.getElementById('prefBudget').value.trim(),
        type: document.getElementById('prefType').value,
        notify: document.getElementById('prefNotify').value,
        campus: document.getElementById('campusInput')?.value.trim(),
        campusDistance: document.getElementById('campusDistance')?.value,
        leaseTerm: document.getElementById('leaseTermSelect')?.value,
        spaceSize: document.getElementById('spaceSizeInput')?.value.trim(),
      };
      localStorage.setItem(prefsKey(), JSON.stringify(prefs));
      toast('Preferences saved.');
      // FUTURE BACKEND INTEGRATION: PATCH /api/users/me/preferences
    });
  }

  /* ═════════════════════════════════════════════════════════════
     CHANGE SEEKER MODE
  ═════════════════════════════════════════════════════════════ */
  function bindChangeModeModal () {
    const overlay = document.getElementById('changeModeOverlay');
    let pendingSelection = currentMode;

    function openModal () {
      pendingSelection = currentMode;
      document.querySelectorAll('.sd-modal-option').forEach(o => o.classList.toggle('selected', o.dataset.mode === currentMode));
      overlay.classList.add('show');
      document.body.style.overflow = 'hidden';
    }
    function closeModal () {
      overlay.classList.remove('show');
      document.body.style.overflow = '';
    }

    document.getElementById('changeModeLink').addEventListener('click', openModal);
    document.getElementById('cancelChangeModeBtn').addEventListener('click', closeModal);
    overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });

    document.querySelectorAll('.sd-modal-option').forEach(opt => {
      opt.addEventListener('click', () => {
        document.querySelectorAll('.sd-modal-option').forEach(o => o.classList.remove('selected'));
        opt.classList.add('selected');
        pendingSelection = opt.dataset.mode;
      });
    });

    document.getElementById('confirmChangeModeBtn').addEventListener('click', () => {
      if (pendingSelection === currentMode) { closeModal(); return; }

      let user = {};
      try { user = JSON.parse((localStorage.getItem('nyumbahub_user') || sessionStorage.getItem('nyumbahub_user')) || '{}'); } catch { user = {}; }
      user.seekerType = pendingSelection; // favorites/messages/account info are untouched — only this field changes
      localStorage.setItem('nyumbahub_user', JSON.stringify(user));

      currentMode = pendingSelection;
      closeModal();
      toast(`Switched to ${MODES[currentMode].label} mode.`);

      // Re-render the whole dashboard in place for the new mode —
      // no page reload needed, and nothing else about the account changes.
      applyMode();
      renderRecommended(); renderHostels(); renderNearby(); renderRecentlyViewed();
      renderSavedPreview(); renderViewings(); renderCurrentBooking(); renderInquiries();
      renderNotificationsPreview(); initMapIfNeeded();
      // FUTURE BACKEND INTEGRATION: PATCH /api/users/me { seekerType: currentMode }
    });
  }

  /* ═════════════════════════════════════════════════════════════
     UTIL
  ═════════════════════════════════════════════════════════════ */
  function escapeHtml (str) { const d = document.createElement('div'); d.textContent = str ?? ''; return d.innerHTML; }
  function escapeAttr (str) { return escapeHtml(str).replace(/"/g, '&quot;'); }
  function capitalize (str) { return str ? str.charAt(0).toUpperCase() + str.slice(1) : ''; }

  function revealFadeIns () {
    if (typeof IntersectionObserver === 'undefined') { document.querySelectorAll('.sd-fade').forEach(el => el.classList.add('visible')); return; }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); });
    }, { threshold: 0.08 });
    document.querySelectorAll('.sd-fade').forEach(el => observer.observe(el));
  }

  window.SeekerDashboardPage = { getCurrentMode: () => currentMode };

})();