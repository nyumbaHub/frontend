/**
 * airbnb.js — NyumbaHub Airbnb Page Controller
 * Fetches from backend, shows live listings above featured panels
 * Exposes: window.AirbnbPage
 */
(function () {
  'use strict';

  const API_BASE = window.NYUMBAHUB_API_BASE || '/api';

  let allListings     = [];
  let filtered        = [];
  let activeCategory  = 'all';
  let activeDest      = null;
  let sortOrder       = 'rating';
  const filters       = { guests:false, beds:false, pool:false, wifi:false, superhost:false };

  document.addEventListener('DOMContentLoaded', init);

  async function init () { await fetchListings(); }

  async function fetchListings () {
    try {
      const token   = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res  = await fetch(`${API_BASE}/properties?category=airbnb&limit=100`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed');
      await window.NyumbaHubApp?.Favorites?.syncFromServer?.();

      allListings = Array.isArray(data.properties) ? data.properties
                  : Array.isArray(data.data)       ? data.data : [];
      applyAll();
    } catch (err) {
      console.warn('[AirbnbPage]', err.message);
      updateUI();
    }
  }

  function applyAll () {
    let r = [...allListings];
    if (activeCategory !== 'all') r = r.filter(p => p.category === activeCategory || p.propertyType === activeCategory);
    if (activeDest) {
      const d = activeDest.toLowerCase();
      r = r.filter(p => (p.location||'').toLowerCase().includes(d) || (p.county||'').toLowerCase().includes(d));
    }
    if (filters.pool)      r = r.filter(p => p.amenities?.pool);
    if (filters.wifi)      r = r.filter(p => p.amenities?.wifi);
    if (filters.superhost) r = r.filter(p => p.superHost);
    if (filters.beds)      r = r.filter(p => (p.bedrooms||0) >= 2);
    if (filters.guests)    r = r.filter(p => (p.guests||0)   >= 2);
    filtered = sortListings(r, sortOrder);
    render(filtered);
    updateUI();
  }

  function sortListings (arr, order) {
    return [...arr].sort((a, b) => {
      if (order === 'rating')     return (b.rating||0)         - (a.rating||0);
      if (order === 'price_asc')  return (a.pricePerNight||0)  - (b.pricePerNight||0);
      if (order === 'price_desc') return (b.pricePerNight||0)  - (a.pricePerNight||0);
      if (order === 'newest')     return new Date(b.createdAt)  - new Date(a.createdAt);
      return 0;
    });
  }

  function render (listings) {
    const backendGrid = document.getElementById('backendGrid');
    if (!backendGrid) return;

    if (!listings || listings.length === 0) {
      backendGrid.style.display = 'none';
      return;
    }

    /* Show live listings above the featured panels */
    backendGrid.innerHTML =
      '<div style="margin-bottom:.75rem;padding:.5rem .75rem;background:rgba(10,31,68,.06);border-radius:8px;font-size:.78rem;font-weight:700;color:var(--navy);">🟢 Live listings from hosts</div>' +
      '<div class="ab-grid">' +
      listings.map(p => typeof window.renderAirbnbCard === 'function' ? window.renderAirbnbCard(p) : '').join('') +
      '</div>';
    backendGrid.style.display = 'block';
  }

  function updateUI () {
    const destCounts = {};
    ['Diani','Watamu','Naivasha','Kilimani','Kileleshwa','Kisumu'].forEach(dest => {
      const d = dest.toLowerCase();
      destCounts[dest] = allListings.filter(p =>
        (p.location||'').toLowerCase().includes(d) || (p.county||'').toLowerCase().includes(d)
      ).length;
    });
    if (typeof window.updateAirbnbUI === 'function') {
      window.updateAirbnbUI({ totalCount: filtered.length || allListings.length, destinationCounts: destCounts });
    }
  }

  /* Save */
  async function saveProperty (id) {
    const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
    if (!token) { window.location.href = 'login.html'; return; }
    const property = allListings.find(item => String(item.id) === String(id));
    if (!property) { showToast('This property could not be saved. Please refresh and try again.'); return; }
    try {
      const saved = await window.NyumbaHubApp.Favorites.toggleRemote(property);
      showToast(saved ? '❤️ Saved to favourites' : '💔 Removed from favourites');
    } catch (err) { showToast(err.message || 'Could not save.'); }
  }

  /* Share */
  function shareProperty (id) {
    const url = `${location.origin}/property-details.html?id=${id}&type=airbnb`;
    if (navigator.share) navigator.share({ title:'NyumbaHub Stay', url });
    else navigator.clipboard.writeText(url).then(() => showToast('🔗 Link copied!'));
  }

  /* Message */
  function messageHost (hostId, propertyId) {
    if (!hostId) { showToast('Host details are not available.'); return; }
    window.location.href = 'messages.html?to=' + encodeURIComponent(hostId) + '&property=' + encodeURIComponent(propertyId || '');
  }

  /* Toast */
  function showToast (msg) {
    let t = document.getElementById('abToast');
    if (!t) {
      t = document.createElement('div'); t.id = 'abToast';
      t.style.cssText='position:fixed;bottom:28px;left:50%;transform:translateX(-50%) translateY(20px);background:#0A1F44;color:#fff;padding:.75rem 1.5rem;border-radius:100px;font-size:.85rem;font-weight:600;box-shadow:0 8px 32px rgba(10,31,68,.3);z-index:9999;opacity:0;transition:opacity .3s ease,transform .3s ease;white-space:nowrap;font-family:inherit;';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    requestAnimationFrame(() => { t.style.opacity='1'; t.style.transform='translateX(-50%) translateY(0)'; });
    setTimeout(() => { t.style.opacity='0'; t.style.transform='translateX(-50%) translateY(20px)'; }, 3000);
  }

  /* Sort button */
  const sortBtn    = document.getElementById('sortBtn');
  const sortCycles = [
    {key:'rating',     label:'Sort: Top Rated'},
    {key:'price_asc',  label:'Sort: Price Low–High'},
    {key:'price_desc', label:'Sort: Price High–Low'},
    {key:'newest',     label:'Sort: Newest First'},
  ];
  let sortIdx = 0;
  if (sortBtn) {
    sortBtn.addEventListener('click', () => {
      sortIdx   = (sortIdx + 1) % sortCycles.length;
      sortOrder = sortCycles[sortIdx].key;
      sortBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px;"><path d="M3 6h18M8 12h8M11 18h2"/></svg> ${sortCycles[sortIdx].label}`;
      applyAll();
    });
  }

  window.AirbnbPage = {
    filterByCategory(cat) { activeCategory = cat; activeDest = null; applyAll(); },
    filterByDestination(dest) { activeDest = dest; applyAll(); },
    applyFilters() {
      const g = id => document.getElementById(id)?.classList.contains('active') || false;
      filters.pool      = g('filterPool');
      filters.wifi      = g('filterWifi');
      filters.superhost = g('filterSuperhost');
      filters.beds      = g('filterBeds');
      filters.guests    = g('filterGuests');
      applyAll();
    },
    saveProperty,
    shareProperty,
    messageHost,
    refresh: fetchListings,
  };
})();