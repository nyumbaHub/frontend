/**
 * listings.js — NyumbaHub Listings Page Controller
 * Fetches from backend: GET /api/properties
 * Exposes: window.ListingsPage
 */
(function () {
  'use strict';

  const API_BASE  = window.NYUMBAHUB_API_BASE || '/api';
  const PER_PAGE  = 12;

  /* ── State ── */
  let allProperties = [];
  let filtered      = [];
  let currentPage   = 1;
  let activeCategory= 'all';
  let activeChips   = new Set(['all']);
  let sortOrder     = 'newest';
  let searchParams  = {};

  /* ── Bootstrap ── */
  document.addEventListener('DOMContentLoaded', init);

  async function init () {
    await Promise.all([
      fetchProperties(),
    ]);
  }

  /* ─────────────────────────────────────────
     FETCH
  ───────────────────────────────────────── */
  async function fetchProperties () {
    try {
      const token   = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res  = await fetch(`${API_BASE}/properties?limit=200&status=active`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Fetch failed');
      await window.NyumbaHubApp?.Favorites?.syncFromServer?.();

      const backendProps = Array.isArray(data.properties) ? data.properties
                          : Array.isArray(data.data)        ? data.data : [];

      if (backendProps.length > 0) {
        /* Real client listings exist — replace the vision houses entirely */
        allProperties = backendProps;
        applyAll();
        renderSections();
      }
      /* else: backend has no listings yet — keep showing the static vision houses
         already in the HTML for reference, do nothing further */

    } catch (err) {
      console.warn('[ListingsPage] Fetch error:', err.message);
      /* Backend unreachable — vision houses already in the HTML stay visible */
    }
  }

  /* ─────────────────────────────────────────
     FILTER + SORT
  ───────────────────────────────────────── */
  function applyAll () {
    /* Booked properties never appear on the front page or in search results.
       They only return automatically once their booking is cancelled and the
       backend flips availability back to something other than 'booked'. */
    let r = allProperties.filter(p => (p.availability || 'available') !== 'booked');

    /* Category */
    if (activeCategory !== 'all') {
      r = r.filter(p => (p.category || '').toLowerCase() === activeCategory);
    }

    /* Search params */
    if (searchParams.county)   r = r.filter(p => (p.county||'').toLowerCase().includes(searchParams.county.toLowerCase()));
    if (searchParams.town)     r = r.filter(p => (p.town||p.location||'').toLowerCase().includes(searchParams.town.toLowerCase()));
    if (searchParams.propType) r = r.filter(p => (p.propertyType||'').toLowerCase().includes(searchParams.propType.toLowerCase()));
    if (searchParams.avail)    r = r.filter(p => (p.availability||'available') === searchParams.avail);
    if (searchParams.beds)     r = r.filter(p => String(p.bedrooms) === searchParams.beds || (p.propertyType||'').toLowerCase() === searchParams.beds.toLowerCase());
    if (searchParams.budget) {
      const [min, max] = searchParams.budget.split('-').map(Number);
      r = r.filter(p => Number(p.price||0) >= min && Number(p.price||0) <= max);
    }

    /* Chip filters */
    if (!activeChips.has('all')) {
      if (activeChips.has('verified'))    r = r.filter(p => p.verified);
      if (activeChips.has('featured'))    r = r.filter(p => p.featured);
      if (activeChips.has('new'))         r = r.filter(p => p.createdAt && (Date.now() - new Date(p.createdAt).getTime()) < 7*24*60*60*1000);
      if (activeChips.has('luxury'))      r = r.filter(p => ['villa','penthouse','mansion','luxury apartment'].some(t => (p.propertyType||'').toLowerCase().includes(t)));
      if (activeChips.has('affordable'))  r = r.filter(p => Number(p.price||0) <= 25000);
      if (activeChips.has('furnished'))   r = r.filter(p => p.amenities?.furnished);
      if (activeChips.has('pet_friendly'))r = r.filter(p => p.amenities?.petFriendly);
      if (activeChips.has('pool'))        r = r.filter(p => p.amenities?.pool);
      if (activeChips.has('parking'))     r = r.filter(p => p.amenities?.parking || Number(p.parking) > 0);
      if (activeChips.has('wifi'))        r = r.filter(p => p.amenities?.wifi);
      if (activeChips.has('garden'))      r = r.filter(p => p.amenities?.garden);
      if (activeChips.has('balcony'))     r = r.filter(p => p.amenities?.balcony);
      if (activeChips.has('commercial'))  r = r.filter(p => (p.category||'').toLowerCase() === 'commercial');
    }

    /* Sort */
    r = sortProps(r, sortOrder);
    filtered     = r;
    currentPage  = 1;
    renderMain(filtered);
  }

  function sortProps (arr, order) {
    return [...arr].sort((a, b) => {
      if (order === 'newest')     return new Date(b.createdAt) - new Date(a.createdAt);
      if (order === 'oldest')     return new Date(a.createdAt) - new Date(b.createdAt);
      if (order === 'price_asc')  return Number(a.price||0) - Number(b.price||0);
      if (order === 'price_desc') return Number(b.price||0) - Number(a.price||0);
      if (order === 'popular')    return (b.views||0) - (a.views||0);
      if (order === 'featured')   return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
      return 0;
    });
  }

  /* ─────────────────────────────────────────
     RENDER — MAIN GRID
  ───────────────────────────────────────── */
  function renderMain (props) {
    const grid   = document.getElementById('mainGrid');
    const skel   = document.getElementById('skeletonGrid');
    if (!grid) return;

    const start  = (currentPage - 1) * PER_PAGE;
    const page   = props.slice(start, start + PER_PAGE);

    if (skel) skel.style.display = 'none';
    grid.style.display = '';

    if (!page.length) {
      grid.innerHTML = typeof window.renderListingsEmpty === 'function'
        ? window.renderListingsEmpty()
        : '<p style="padding:3rem;text-align:center;color:var(--text-muted);">No properties found.</p>';

      /* Recommend newly listed properties so the visit isn't wasted */
      appendNewListingRecommendations(grid);
    } else {
      grid.innerHTML = page.map(p =>
        typeof window.renderPropertyCard === 'function' ? window.renderPropertyCard(p) : ''
      ).join('');
    }

    /* Update results text + pagination */
    const totalPages = Math.ceil(props.length / PER_PAGE);
    if (typeof window.updateListingsUI === 'function') {
      window.updateListingsUI({ total: props.length, page: currentPage, perPage: PER_PAGE });
    }
    if (totalPages > 1 && typeof window.renderPagination === 'function') {
      window.renderPagination({ page: currentPage, totalPages });
    } else {
      const pag = document.getElementById('pagination');
      if (pag) pag.style.display = 'none';
    }
  }

  /* When a search comes back empty, recommend newly-listed properties instead
     of leaving the visitor with nothing — pulls straight from the live
     "Newly Listed" section so it always reflects real, current listings. */
  function appendNewListingRecommendations (grid) {
    const sourceGrid = document.getElementById('newGrid');
    if (!sourceGrid || !sourceGrid.children.length) return;

    const wrap = document.createElement('div');
    wrap.style.cssText = 'grid-column:1/-1; margin-top:2.4rem; padding-top:2.4rem; border-top:1px solid var(--grey-100);';
    wrap.innerHTML = `
      <h3 style="font-size:1.05rem;font-weight:800;color:var(--navy);margin-bottom:1.2rem;text-align:center;">
        You might like these newly listed properties
      </h3>
      <div class="ls-grid">${sourceGrid.innerHTML}</div>
    `;
    grid.appendChild(wrap);
  }

  function showMainEmpty () {
    const skel = document.getElementById('skeletonGrid');
    const grid = document.getElementById('mainGrid');
    if (skel) skel.style.display = 'none';
    if (grid) {
      grid.style.display = '';
      grid.innerHTML = typeof window.renderListingsEmpty === 'function'
        ? window.renderListingsEmpty()
        : '';
    }
    if (typeof window.updateListingsUI === 'function') {
      window.updateListingsUI({ total: 0, page: 1, perPage: PER_PAGE });
    }
  }

  /* ─────────────────────────────────────────
     RENDER — CATEGORY SECTIONS
  ───────────────────────────────────────── */
  function renderSections () {
    const featured    = allProperties.filter(p => p.featured);
    const newListings = allProperties.filter(p => p.createdAt && (Date.now() - new Date(p.createdAt).getTime()) < 7*24*60*60*1000);
    const luxury      = allProperties.filter(p => ['villa','penthouse','mansion','luxury'].some(t => (p.propertyType||'').toLowerCase().includes(t)));
    const affordable  = allProperties.filter(p => Number(p.price||0) <= 25000 && ['bedsitter','studio','1 bedroom'].some(t => (p.propertyType||'').toLowerCase().includes(t)));
    const commercial  = allProperties.filter(p => (p.category||'').toLowerCase() === 'commercial');

    /* Only overwrite each section's demo cards once real matching data exists */
    if (featured.length)    renderGrid('featuredGrid',   featured.slice(0, 6));
    if (newListings.length) renderGrid('newGrid',        newListings.slice(0, 6));
    if (luxury.length)      renderGrid('luxuryGrid',     luxury.slice(0, 6));
    if (affordable.length)  renderGrid('affordableGrid', affordable.slice(0, 6));
    if (commercial.length)  renderGrid('commercialGrid', commercial.slice(0, 6));
  }

  function renderGrid (id, props) {
    const el = document.getElementById(id);
    if (!el || !props.length) return;
    el.innerHTML = props.map(p =>
      typeof window.renderPropertyCard === 'function' ? window.renderPropertyCard(p) : ''
    ).join('');
    /* Observe new cards */
    el.querySelectorAll('.reveal').forEach(c => {
      if (window.ro) window.ro.observe(c);
    });
  }

  /* ─────────────────────────────────────────
     FAVOURITES
  ───────────────────────────────────────── */
  async function toggleFav (id) {
    const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
    if (!token) { window.location.href = 'login.html'; return; }
    const property = allProperties.find(item => String(item.id) === String(id));
    if (!property) { toast('This property could not be saved. Please refresh and try again.'); return; }
    try {
      const saved = await window.NyumbaHubApp.Favorites.toggleRemote(property);
      toast(saved ? '❤️ Saved to favourites' : '💔 Removed from favourites');
      const btn = document.querySelector('.prop-card__fav[onclick*="' + id + '"]');
      if (btn) btn.classList.toggle('saved', saved);
    } catch (err) { toast(err.message || 'Could not save. Please try again.'); }
  }

  /* ─────────────────────────────────────────
     SHARE
  ───────────────────────────────────────── */
  function share (id) {
    const url = `${location.origin}/property-details.html?id=${id}`;
    if (navigator.share) navigator.share({ title: 'NyumbaHub Property', url });
    else navigator.clipboard.writeText(url).then(() => toast('🔗 Link copied!'));
  }

  /* ─────────────────────────────────────────
     TOAST
  ───────────────────────────────────────── */
  function toast (msg) {
    let t = document.getElementById('lsToast');
    if (!t) {
      t = document.createElement('div'); t.id = 'lsToast';
      t.style.cssText = 'position:fixed;bottom:28px;left:50%;transform:translateX(-50%) translateY(20px);background:#0A1F44;color:#fff;padding:.75rem 1.5rem;border-radius:100px;font-size:.85rem;font-weight:600;box-shadow:0 8px 32px rgba(10,31,68,.3);z-index:9999;opacity:0;transition:opacity .3s ease,transform .3s ease;white-space:nowrap;font-family:inherit;pointer-events:none;';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    requestAnimationFrame(() => { t.style.opacity = '1'; t.style.transform = 'translateX(-50%) translateY(0)'; });
    setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(-50%) translateY(20px)'; }, 3000);
  }

  /* ─────────────────────────────────────────
     PUBLIC API
  ───────────────────────────────────────── */
  window.ListingsPage = {
    setCategory (cat) {
      activeCategory = cat;
      const sortEl = document.getElementById('sSort');
      if (sortEl) sortOrder = sortEl.value;
      applyAll();
    },

    applyChipFilters () {
      activeChips.clear();
      document.querySelectorAll('.ls-chip.active').forEach(c => {
        activeChips.add(c.dataset.filter);
      });
      if (activeChips.size === 0) activeChips.add('all');
      applyAll();
    },

    search () {
      searchParams = {
        county:    document.getElementById('sCounty')?.value  || '',
        town:      document.getElementById('sTown')?.value    || '',
        propType:  document.getElementById('sPropType')?.value|| '',
        avail:     document.getElementById('sAvail')?.value   || '',
        beds:      document.getElementById('sBeds')?.value    || '',
        budget:    document.getElementById('sBudget')?.value  || '',
      };
      sortOrder = document.getElementById('sSort')?.value || 'newest';
      document.getElementById('listingsSection')?.scrollIntoView({ behavior: 'smooth' });
      applyAll();
    },

    reset () {
      searchParams  = {};
      activeCategory= 'all';
      activeChips   = new Set(['all']);
      sortOrder     = 'newest';
      applyAll();
    },

    goToPage (page) {
      currentPage = page;
      renderMain(filtered);
      document.getElementById('listingsSection')?.scrollIntoView({ behavior: 'smooth' });
    },

    toggleFav,
    share,
    refresh: fetchProperties,
  };

})();