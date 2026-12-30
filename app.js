/**
 * app.js — NyumbaHub Main Frontend Application Controller
 *
 * Reusable functionality shared across existing NyumbaHub pages:
 * navigation, user session helpers, the favorites system, property
 * utilities, search/filter helpers, notifications, toasts, modals,
 * loading/error/empty states, and property sharing.
 *
 * INTEGRATION NOTES
 * - Everything lives under the single global `window.NyumbaHubApp`
 *   namespace so it cannot collide with variables/functions already
 *   defined in existing NyumbaHub page scripts.
 * - This file does NOT assume it's the only script on the page. It only
 *   registers its own DOMContentLoaded listener for its own init tasks
 *   (mobile nav, active links) — it never overwrites `window.onload`.
 * - No passwords or credentials are stored or handled here. Auth state
 *   is read from localStorage keys that the existing NyumbaHub
 *   login/auth flow is assumed to already populate (see USER SESSION
 *   section below) — this file does not implement login itself.
 */
(function (global) {
  'use strict';

  const FAVORITES_KEY = 'nyumbaHubFavorites';
  const USER_KEY = 'nyumbahub_user';       // matches key already used elsewhere in NyumbaHub
  const TOKEN_KEY = 'nyumbahub_token';     // matches key already used elsewhere in NyumbaHub
  const API_BASE = window.NYUMBAHUB_API_BASE || '/api';

  /* ═════════════════════════════════════════════════════════════
     NAVIGATION
  ═════════════════════════════════════════════════════════════ */
  const Navigation = {
    /** Wires up any `.hamburger` + `.mobile-menu` pair already present on the page. */
    initMobileNav () {
      const hamburger = document.getElementById('hamburger') || document.querySelector('.hamburger');
      const menu = document.getElementById('mobileMenu') || document.querySelector('.mobile-menu');
      if (!hamburger || !menu) return; // page may not have this pattern — fail silently, don't break the page

      hamburger.addEventListener('click', () => {
        hamburger.classList.toggle('open');
        menu.classList.toggle('open');
      });
    },

    /** Adds an `.active` class to the nav link matching the current page filename. */
    highlightActiveLink () {
      const currentPage = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
      document.querySelectorAll('.navbar__links a, .mobile-menu a').forEach(link => {
        const href = (link.getAttribute('href') || '').toLowerCase();
        if (href && href === currentPage) link.classList.add('active');
      });
    },

    /** Goes back if there's browser history to go back to, otherwise falls back to a given URL. */
    goBack (fallbackUrl) {
      if (window.history.length > 1) window.history.back();
      else if (fallbackUrl) window.location.href = fallbackUrl;
    },

    navigateTo (url) { window.location.href = url; },
  };

  /* ═════════════════════════════════════════════════════════════
     USER SESSION
     Reads whatever the existing NyumbaHub auth flow has already
     stored — this module does not perform login/logout itself, it
     only exposes convenient readers + a logout helper.
  ═════════════════════════════════════════════════════════════ */
  const Session = {
    ROLES: ['tenant', 'landlord', 'agent', 'airbnb_host', 'admin'],

    getCurrentUser () {
      try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); }
      catch { return null; }
    },

    isLoggedIn () {
      return !!localStorage.getItem(TOKEN_KEY);
    },

    getToken () {
      return localStorage.getItem(TOKEN_KEY);
    },

    getUserRole () {
      const user = Session.getCurrentUser();
      return user?.role || null;
    },

    hasRole (role) {
      return Session.getUserRole() === role;
    },

    /** Clears session data only — never touches saved favorites or drafts. */
    logout (redirectUrl) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      Toasts.show('You have been logged out.');
      if (redirectUrl) setTimeout(() => { window.location.href = redirectUrl; }, 600);
    },
  };

  /* ═════════════════════════════════════════════════════════════
     FAVORITES SYSTEM
     Local cache (key: nyumbaHubFavorites), synced to the backend for signed-in users. Reusable
     from listings.html, property-details.html, favorites.html, and
     airbnb.html.
  ═════════════════════════════════════════════════════════════ */
  const Favorites = {
    _read () {
      try { return JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]'); }
      catch { return []; }
    },
    _write (list) {
      try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(list)); }
      catch (err) { console.error('[NyumbaHubApp.Favorites] Could not save favorites:', err); }
    },

    /**
     * Adds a property to favorites. Only stores the display fields a
     * card needs — never store full backend objects with sensitive data.
     * @param {{id:string,title:string,price:string|number,location:string,
     *          image:string,propertyType:string,verified?:boolean,
     *          featured?:boolean,bedrooms?:number,bathrooms?:number}} property
     */
    add (property) {
      if (!property || !property.id) { console.warn('[NyumbaHubApp.Favorites] add() requires a property with an id.'); return false; }
      const list = Favorites._read();
      if (list.some(p => p.id === property.id)) return false; // already saved
      list.push({ ...property, savedAt: new Date().toISOString() });
      Favorites._write(list);
      Favorites._syncButtons(property.id, true);
      Toasts.show('Property added to favorites.');
      Favorites._notifyChange();
      return true;
    },

    remove (propertyId) {
      const list = Favorites._read().filter(p => p.id !== propertyId);
      Favorites._write(list);
      Favorites._syncButtons(propertyId, false);
      Toasts.show('Property removed from favorites.');
      Favorites._notifyChange();
      return true;
    },

    /** Adds if not saved, removes if already saved. Returns the new saved state (true/false). */
    toggle (property) {
      if (Favorites.isSaved(property.id)) { Favorites.remove(property.id); return false; }
      Favorites.add(property);
      return true;
    },

    isSaved (propertyId) {
      return Favorites._read().some(p => p.id === propertyId);
    },

    replaceAll (properties) {
      const list = (Array.isArray(properties) ? properties : []).filter(p => p && (p.id || p.electronicId)).map(p => ({
        id: p.id || p.electronicId, title: p.title || 'Property', price: p.price || p.monthlyRent || 0,
        location: p.location || [p.town, p.county].filter(Boolean).join(', '),
        image: p.image || p.photos?.[0] || p.images?.[0] || '', propertyType: p.propertyType || p.category || '',
        verified: !!p.verified, featured: !!p.featured, bedrooms: p.bedrooms, bathrooms: p.bathrooms,
        savedAt: p.savedAt || new Date().toISOString(),
      }));
      Favorites._write(list);
      Favorites._notifyChange();
    },

    async toggleRemote (property) {
      if (!property || !property.id) throw new Error('A property ID is required.');
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token) return Favorites.toggle(property);
      const res = await fetch(API_BASE + '/favorites/' + encodeURIComponent(property.id), {
        method: 'POST', headers: { Authorization: 'Bearer ' + token },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not update saved properties.');
      const saved = data.saved ?? data.favorited;
      const list = Favorites._read().filter(p => String(p.id) !== String(property.id));
      if (saved) list.unshift({
        id: property.id, title: property.title || 'Property', price: property.price || 0,
        location: property.location || '', image: property.image || property.photos?.[0] || property.images?.[0] || '',
        propertyType: property.propertyType || property.category || '', verified: !!property.verified, featured: !!property.featured,
        bedrooms: property.bedrooms, bathrooms: property.bathrooms, savedAt: new Date().toISOString(),
      });
      Favorites._write(list);
      Favorites._syncButtons(property.id, !!saved);
      Favorites._notifyChange();
      return !!saved;
    },

    async syncFromServer () {
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token) return false;
      try {
        const res = await fetch(API_BASE + '/favorites', { headers: { Authorization: 'Bearer ' + token } });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || 'Could not load saved properties.');
        Favorites.replaceAll(data.properties || []);
        return true;
      } catch (err) {
        console.warn('[NyumbaHubApp.Favorites] Could not sync saved properties:', err.message);
        return false;
      }
    },

    getAll () { return Favorites._read(); },

    getCount () { return Favorites._read().length; },

    clear () { Favorites._write([]); Favorites._notifyChange(); },

    /** Updates every heart button on the current page matching a property id. */
    _syncButtons (propertyId, saved) {
      document.querySelectorAll(`[data-favorite-id="${CSS.escape(String(propertyId))}"]`).forEach(btn => {
        btn.classList.toggle('is-saved', saved);
        btn.setAttribute('aria-pressed', String(saved));
        const icon = btn.querySelector('i');
        if (icon) icon.className = saved ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
      });
    },

    /** Call this once per page to wire up every `[data-favorite-toggle]` button found in the DOM. */
    bindAllButtons () {
      document.addEventListener('click', async e => {
        const btn = e.target.closest('[data-favorite-toggle]');
        if (!btn) return;
        e.preventDefault();

        let property;
        try { property = JSON.parse(btn.dataset.favoriteToggle); }
        catch { property = { id: btn.dataset.favoriteId }; }
        if (!property?.id) return;

        try {
          const token = localStorage.getItem(TOKEN_KEY);
          if (token) {
            const saved = await Favorites.toggleRemote(property);
            Toasts.show(saved ? 'Property added to favorites.' : 'Property removed from favorites.');
          } else {
            Favorites.toggle(property);
          }
          btn.classList.add('favorite-pulse');
          setTimeout(() => btn.classList.remove('favorite-pulse'), 350);
        } catch (err) {
          Toasts.show(err.message || 'Could not update saved properties.');
        }
      });

      document.querySelectorAll('[data-favorite-id]').forEach(btn => {
        Favorites._syncButtons(btn.dataset.favoriteId, Favorites.isSaved(btn.dataset.favoriteId));
      });
    },
    /** Lets any page react live to favorite changes (e.g. update a header count badge). */
    onChange (callback) {
      document.addEventListener('nyumbahub:favorites-changed', () => callback(Favorites.getAll()));
    },
    _notifyChange () {
      document.dispatchEvent(new CustomEvent('nyumbahub:favorites-changed'));
    },
  };

  /* ═════════════════════════════════════════════════════════════
     PROPERTY UTILITIES
  ═════════════════════════════════════════════════════════════ */
  const PropertyUtils = {
    formatPrice (amount, currency = 'KSh') {
      const n = Number(amount);
      if (Number.isNaN(n)) return `${currency} —`;
      return `${currency} ${n.toLocaleString()}`;
    },

    verifiedBadgeHTML (verified) {
      return verified ? '<span class="nh-badge nh-badge--verified"><i class="fa-solid fa-circle-check"></i> Verified</span>' : '';
    },
    featuredBadgeHTML (featured) {
      return featured ? '<span class="nh-badge nh-badge--featured"><i class="fa-solid fa-star"></i> Featured</span>' : '';
    },

    availabilityLabel (status) {
      const map = { available: 'Available Now', booked: 'Booked', reserved: 'Reserved', unavailable: 'Not Available' };
      return map[status] || 'Availability Unknown';
    },

    /** Falls back to a neutral placeholder image path if a property has no photo yet. */
    resolveImage (property) {
      return property?.image || property?.coverImage || 'images/property-placeholder.jpg';
    },

    buildPropertyUrl (propertyId) {
      return `property-details.html?id=${encodeURIComponent(propertyId)}`;
    },

    /** Builds the full shareable URL for a property (relative to the current origin). */
    buildShareUrl (propertyId) {
      return `${window.location.origin}/${PropertyUtils.buildPropertyUrl(propertyId)}`;
    },
  };

  /* ═════════════════════════════════════════════════════════════
     PROPERTY SHARING
  ═════════════════════════════════════════════════════════════ */
  const Sharing = {
    async share (property) {
      const url = PropertyUtils.buildShareUrl(property.id);
      const text = `Check out "${property.title}" on NyumbaHub`;

      if (navigator.share) {
        try { await navigator.share({ title: property.title, text, url }); return; }
        catch { /* user cancelled the native share sheet — no error needed */ }
      }
      Sharing.copyLink(property.id); // fallback for browsers without native share
    },

    copyLink (propertyId) {
      const url = PropertyUtils.buildShareUrl(propertyId);
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => Toasts.show('Link copied to clipboard.'));
      else Sharing._fallbackCopy(url);
    },

    _fallbackCopy (text) {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); Toasts.show('Link copied to clipboard.'); } catch { /* ignore */ }
      document.body.removeChild(ta);
    },

    whatsapp (property) {
      const url = PropertyUtils.buildShareUrl(property.id);
      const text = encodeURIComponent(`Check out "${property.title}" on NyumbaHub: ${url}`);
      window.open(`https://wa.me/?text=${text}`, '_blank');
    },
  };

  /* ═════════════════════════════════════════════════════════════
     SEARCH & FILTERS
  ═════════════════════════════════════════════════════════════ */
  const SearchFilters = {
    /** Standard debounce utility — reused anywhere a search input needs it. */
    debounce (fn, delay = 300) {
      let timer;
      return function (...args) {
        clearTimeout(timer);
        timer = setTimeout(() => fn.apply(this, args), delay);
      };
    },

    /**
     * Filters an in-memory array of property objects by simple text match
     * across name/location/county/town/estate/type — useful for
     * client-side filtering of an already-fetched list (e.g. favorites).
     */
    byText (properties, query) {
      if (!query) return properties;
      const q = query.trim().toLowerCase();
      return properties.filter(p =>
        [p.title, p.location, p.county, p.town, p.estate, p.propertyType]
          .filter(Boolean)
          .some(field => String(field).toLowerCase().includes(q))
      );
    },

    /** Generic multi-field filter for price range, type, bedrooms, etc. */
    apply (properties, filters = {}) {
      return properties.filter(p => {
        if (filters.minPrice != null && Number(p.price) < filters.minPrice) return false;
        if (filters.maxPrice != null && Number(p.price) > filters.maxPrice) return false;
        if (filters.propertyType && p.propertyType !== filters.propertyType) return false;
        if (filters.bedrooms != null && Number(p.bedrooms) < filters.bedrooms) return false;
        if (filters.bathrooms != null && Number(p.bathrooms) < filters.bathrooms) return false;
        if (filters.location && !String(p.location || '').toLowerCase().includes(String(filters.location).toLowerCase())) return false;
        if (filters.availability && p.availability !== filters.availability) return false;
        if (filters.verifiedOnly && !p.verified) return false;
        if (filters.featuredOnly && !p.featured) return false;
        return true;
      });
    },

    sort (properties, sortBy) {
      const arr = [...properties];
      switch (sortBy) {
        case 'price_asc': return arr.sort((a, b) => Number(a.price) - Number(b.price));
        case 'price_desc': return arr.sort((a, b) => Number(b.price) - Number(a.price));
        case 'newest': return arr.sort((a, b) => new Date(b.savedAt || b.createdAt || 0) - new Date(a.savedAt || a.createdAt || 0));
        case 'distance': return arr.sort((a, b) => (Number(a.distanceKm) || Infinity) - (Number(b.distanceKm) || Infinity));
        default: return arr; // "Most Relevant" — leave in original/backend-provided order
      }
    },
  };

  /* ═════════════════════════════════════════════════════════════
     NOTIFICATIONS (helpers only — this project already has its own
     notifications.html; this module does not replace it, it just gives
     any page a consistent way to describe a notification's look/label)
  ═════════════════════════════════════════════════════════════ */
  const Notifications = {
    TYPES: {
      new_message: { icon: 'fa-regular fa-comment-dots', label: 'New Message' },
      booking_confirmation: { icon: 'fa-regular fa-calendar-check', label: 'Booking Confirmed' },
      viewing_reminder: { icon: 'fa-regular fa-clock', label: 'Viewing Reminder' },
      property_approved: { icon: 'fa-solid fa-circle-check', label: 'Property Approved' },
      property_rejected: { icon: 'fa-solid fa-circle-xmark', label: 'Property Rejected' },
      new_favorite: { icon: 'fa-solid fa-heart', label: 'New Favorite' },
      price_change: { icon: 'fa-solid fa-tag', label: 'Price Change' },
      payment_confirmation: { icon: 'fa-solid fa-credit-card', label: 'Payment Confirmed' },
      system: { icon: 'fa-solid fa-circle-info', label: 'System Notification' },
    },

    describe (type) {
      return Notifications.TYPES[type] || Notifications.TYPES.system;
    },

    /** Bumps the existing notification bell badge, if the page has one (#notifBadge). */
    bumpBadge (count) {
      const badge = document.getElementById('notifBadge');
      if (!badge) return;
      badge.textContent = count > 9 ? '9+' : String(count);
      badge.style.display = count > 0 ? 'flex' : 'none';
    },

    // FUTURE BACKEND INTEGRATION:
    // async fetchUnread() {
    //   const res = await fetch(`${API_BASE}/notifications?unread=true`, { headers: authHeaders() });
    //   return res.json();
    // }
  };

  /* ═════════════════════════════════════════════════════════════
     TOASTS
  ═════════════════════════════════════════════════════════════ */
  const Toasts = {
    show (message, variant = 'default') {
      let wrap = document.getElementById('nhToastWrap');
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'nhToastWrap';
        wrap.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;align-items:center;gap:.5rem;';
        document.body.appendChild(wrap);
      }

      const colors = { default: '#081C3A', success: '#16A34A', error: '#DC2626', warning: '#a16207' };
      const t = document.createElement('div');
      t.setAttribute('role', 'status');
      t.setAttribute('aria-live', 'polite');
      t.style.cssText = `background:${colors[variant] || colors.default};color:#fff;padding:.75rem 1.5rem;border-radius:100px;font-size:.85rem;font-weight:600;box-shadow:0 8px 32px rgba(8,28,58,.3);opacity:0;transform:translateY(20px);transition:opacity .3s ease,transform .3s ease;max-width:90vw;text-align:center;font-family:inherit;`;
      t.textContent = message;
      wrap.appendChild(t);

      requestAnimationFrame(() => { t.style.opacity = '1'; t.style.transform = 'translateY(0)'; });
      setTimeout(() => {
        t.style.opacity = '0'; t.style.transform = 'translateY(20px)';
        setTimeout(() => t.remove(), 300);
      }, 3200);
    },

    success (msg) { Toasts.show(msg, 'success'); },
    error (msg) { Toasts.show(msg, 'error'); },
    warning (msg) { Toasts.show(msg, 'warning'); },
  };

  /* ═════════════════════════════════════════════════════════════
     MODALS
  ═════════════════════════════════════════════════════════════ */
  const Modals = {
    /**
     * Opens any element by id as a modal — expects the element to already
     * exist in the page's markup (this does not inject arbitrary HTML for
     * security reasons). Adds basic focus handling and Escape-to-close.
     */
    open (modalId) {
      const modal = document.getElementById(modalId);
      if (!modal) { console.warn(`[NyumbaHubApp.Modals] No element with id "${modalId}" found.`); return; }
      modal.classList.add('show');
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';

      const focusable = modal.querySelector('button, [href], input, select, textarea, [tabindex]');
      focusable?.focus();

      Modals._escHandler = e => { if (e.key === 'Escape') Modals.close(modalId); };
      document.addEventListener('keydown', Modals._escHandler);
    },

    close (modalId) {
      const modal = document.getElementById(modalId);
      if (!modal) return;
      modal.classList.remove('show');
      modal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      if (Modals._escHandler) document.removeEventListener('keydown', Modals._escHandler);
    },
  };

  /* ═════════════════════════════════════════════════════════════
     LOADING / ERROR / EMPTY / SUCCESS STATES
     Each returns an HTML string the calling page can insert into a
     container it controls — kept generic so any page's markup/classes
     can wrap around it.
  ═════════════════════════════════════════════════════════════ */
  const States = {
    loadingHTML (message = 'Loading…') {
      return `<div class="nh-state nh-state--loading" role="status" aria-live="polite"><i class="fa-solid fa-spinner fa-spin"></i><p>${escapeHTML(message)}</p></div>`;
    },

    skeletonCardHTML (count = 3) {
      return Array.from({ length: count }).map(() => `
        <div class="nh-skeleton-card" aria-hidden="true">
          <div class="nh-skeleton nh-skeleton--img"></div>
          <div class="nh-skeleton nh-skeleton--line" style="width:70%"></div>
          <div class="nh-skeleton nh-skeleton--line" style="width:45%"></div>
        </div>`).join('');
    },

    errorHTML (message = 'Something went wrong. Please try again.', retryLabel = 'Retry') {
      return `<div class="nh-state nh-state--error" role="alert"><i class="fa-solid fa-triangle-exclamation"></i><p>${escapeHTML(message)}</p><button type="button" class="nh-state__retry-btn">${escapeHTML(retryLabel)}</button></div>`;
    },

    emptyHTML (title = 'Nothing here yet', message = '', ctaLabel, ctaHref) {
      const cta = ctaLabel ? `<a class="nh-state__cta" href="${ctaHref || '#'}">${escapeHTML(ctaLabel)}</a>` : '';
      return `<div class="nh-state nh-state--empty"><i class="fa-regular fa-folder-open"></i><h3>${escapeHTML(title)}</h3><p>${escapeHTML(message)}</p>${cta}</div>`;
    },

    successHTML (message = 'Done!') {
      return `<div class="nh-state nh-state--success" role="status"><i class="fa-solid fa-circle-check"></i><p>${escapeHTML(message)}</p></div>`;
    },
  };

  function escapeHTML (str) {
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
  }

  /* ═════════════════════════════════════════════════════════════
     BACKEND-AWARE FETCH HELPER
     A single place existing/new pages can route API calls through.
     Every specific endpoint call belongs in the page that needs it —
     this just standardises headers/error handling.
  ═════════════════════════════════════════════════════════════ */
  const Api = {
    async request (path, options = {}) {
      const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
      const token = Session.getToken();
      if (token) headers.Authorization = `Bearer ${token}`;

      try {
        const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || `Request to ${path} failed`);
        return data;
      } catch (err) {
        console.warn(`[NyumbaHubApp.Api] ${path} unreachable:`, err.message);
        throw err; // let the calling page decide the fallback — never fake a success here
      }
    },

    // Optional named wrappers for the existing endpoints used by page controllers.
    // getProperties: (query) => Api.request(`/properties?${new URLSearchParams(query)}`),
    // getFavorites: () => Api.request('/favorites'),
    // toggleFavorite: (propertyId) => Api.request('/favorites/' + encodeURIComponent(propertyId), { method: 'POST' }),
    // getUser: () => Api.request('/users/me'),
    // sendMessage: (payload) => Api.request('/messages', { method: 'POST', body: JSON.stringify(payload) }),
    // createBooking: (payload) => Api.request('/bookings', { method: 'POST', body: JSON.stringify(payload) }),
    // getNotifications: () => Api.request('/notifications'),
  };

  /* ═════════════════════════════════════════════════════════════
     INIT — runs automatically, but every step is independently
     guarded so a missing element on any given page never breaks
     the rest of this script or any other script already on the page.
  ═════════════════════════════════════════════════════════════ */
  function init () {
    safeRun(Navigation.initMobileNav);
    safeRun(Navigation.highlightActiveLink);
    safeRun(Favorites.bindAllButtons);
  }

  function safeRun (fn) {
    try { fn(); } catch (err) { console.error('[NyumbaHubApp] init step failed:', err); }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init(); // script loaded after DOMContentLoaded already fired
  }

  /* ═════════════════════════════════════════════════════════════
     PUBLIC NAMESPACE
  ═════════════════════════════════════════════════════════════ */
  global.NyumbaHubApp = {
    Navigation, Session, Favorites, PropertyUtils, Sharing,
    SearchFilters, Notifications, Toasts, Modals, States, Api,
  };

})(window);