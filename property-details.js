/**
 * property-details.js — NyumbaHub Property Details Page Controller
 * Loads the REAL property via ?id=XXX in the URL from the backend.
 * Falls back to a clearly-labelled example (Maseno bedsitter) only when
 * there's no id in the URL, so the page is never blank.
 *
 * Connects to existing backend:
 *   GET /api/properties/:id
 *   POST /api/favorites/:id
 *   POST /api/reports/listing
 *   POST /api/properties/:id/view   (view counter)
 * Exposes: window.PropertyDetailsPage
 */
(function () {
  'use strict';

  const API_BASE = window.NYUMBAHUB_API_BASE || '/api';

  let property   = null;
  let slides     = [];
  let currentSlide = 0;
  let isFavorited  = false;
  let isDemo       = false;

  document.addEventListener('DOMContentLoaded', init);

  async function init () {
    await loadProperty();
    bindSlider();
    bindFavoriteShare();
    bindReadMore();
    bindTourModals();
    bindReportModal();
    bindStickyBar();
    bindSaveButtons();
  }

  /* ─────────────────────────────────────────
     LOAD PROPERTY (real, or clearly-labelled demo)
  ───────────────────────────────────────── */
  async function loadProperty () {
    const params = new URLSearchParams(window.location.search);
    const propId = params.get('id');
    const token  = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));

    if (propId) {
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res  = await fetch(`${API_BASE}/properties/${encodeURIComponent(propId)}`, { headers });
        const data = await res.json();

        if (!res.ok || (!data.property && !data.data)) throw new Error(data.message || 'Not found');

        property = data.property || data.data;
        isDemo = false;
        if (token) await window.NyumbaHubApp?.Favorites?.syncFromServer?.();
        isFavorited = window.NyumbaHubApp?.Favorites?.isSaved(property.id) || false;
        renderProperty(property);
        paintFavoriteState(isFavorited);
        registerView(propId);
        revealPage();
        return;

      } catch (err) {
        console.warn('[PropertyDetailsPage] Could not load real property, showing example:', err.message);
      }
    }

    /* No id in URL, or fetch failed — show a clearly labelled example */
    isDemo = true;
    property = buildDemoProperty();
    renderProperty(property);
    showDemoNotice();
    revealPage();
  }

  function revealPage () {
    document.getElementById('skeletonLoader').style.display = 'none';
    document.getElementById('pageContent').style.display = 'block';
  }

  async function registerView (id) {
    try {
      await fetch(`${API_BASE}/properties/${encodeURIComponent(id)}/view`, { method: 'POST' });
    } catch { /* silent — view counting should never break the page */ }
  }

  function showDemoNotice () {
    const card = document.getElementById('propertyInfoCard');
    if (!card || document.getElementById('pdDemoNotice')) return;
    const notice = document.createElement('div');
    notice.id = 'pdDemoNotice';
    notice.style.cssText = 'background:rgba(255,107,0,.08);border:1.5px solid rgba(255,107,0,.28);border-radius:var(--radius-md);padding:.8rem 1rem;margin-bottom:1.2rem;font-size:.78rem;color:#9a4c00;font-weight:600;line-height:1.6;';
    notice.innerHTML = '📋 <strong>This is an example listing.</strong> Open this page from a real property on Listings or Airbnb to see its actual details here.';
    card.insertBefore(notice, card.firstChild);
  }

  /* ─────────────────────────────────────────
     DEMO PROPERTY (Maseno bedsitter, per spec)
  ───────────────────────────────────────── */
  function buildDemoProperty () {
    return {
      _id: 'demo1', reference: 'NH-BS0450',
      title: 'Modern Bedsitter', category: 'rental', propertyType: 'Bedsitter',
      county: 'Kisumu', town: 'Maseno', area: 'Maseno University Area', distanceFromCampus: '5 min walk to Maseno University',
      price: 8000, deposit: 8000, availability: 'available',
      verified: true, featured: true, aiVerified: true,
      views: 1284, listedDate: '2026-07-10',
      images: [
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=1000&q=80',
        'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1000&q=80',
        'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=1000&q=80',
        { video: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=1000&q=80' },
      ],
      description: 'This modern bedsitter offers comfortable student living just a short walk from Maseno University. The unit features a private bathroom, a compact kitchenette, ample natural light and a dedicated study nook — ideal for focused revision. The compound is fenced and gated with 24-hour security, and the neighbourhood is quiet, safe and well connected to campus, local eateries and public transport. Water and electricity are reliable, with backup arrangements during outages. This is a fantastic option for students who want an affordable, secure home base close to everything they need.',
      aiSummary: 'Perfect for students looking for an affordable, secure and quiet house within walking distance of Maseno University.',
      amenities: { wifi: true, parking: true, water: true, electricity: true, security: true, cctv: true, kitchen: true, wardrobe: true, laundry: true, studyArea: true, hotShower: true, balcony: false },
      nearby: [
        { name: 'Maseno University', icon: 'fa-graduation-cap', distance: '5 min walk' },
        { name: 'Maseno Hospital', icon: 'fa-hospital', distance: '8 min walk' },
        { name: 'Police Station', icon: 'fa-shield-halved', distance: '10 min walk' },
        { name: 'ATM Point', icon: 'fa-money-bill', distance: '3 min walk' },
        { name: 'Local Restaurant', icon: 'fa-utensils', distance: '2 min walk' },
        { name: 'Supermarket', icon: 'fa-cart-shopping', distance: '6 min walk' },
        { name: 'Bus Stage', icon: 'fa-bus', distance: '4 min walk' },
      ],
      rating: 4.6, reviewCount: 28,
      ratingBreakdown: { 5: 68, 4: 22, 3: 7, 2: 2, 1: 1 },
      reviews: [
        { name: 'Brian K.', avatar: 'photo-1507003211169-0a1dd7228f2d', stars: 5, date: '3 weeks ago', text: 'Quiet, secure and so close to campus. Water and power have never gone out since I moved in. Highly recommend for any Maseno student.', reply: 'Thank you Brian! Always happy to have you as a tenant — let me know if you ever need anything.' },
        { name: 'Faith M.', avatar: 'photo-1589156280159-27698a70f29e', stars: 4, date: '2 months ago', text: 'Good value bedsitter. The study area is a nice touch — really helped during exams. Landlord is responsive too.', reply: null },
        { name: 'James O.', avatar: 'photo-1531123897727-8f129e1688ce', stars: 5, date: '3 months ago', text: 'Been here a full semester now, no complaints. Secure compound, friendly neighbours, and it\'s genuinely a 5 minute walk to campus like advertised.', reply: 'Glad it\'s working out for you, James!' },
      ],
      similar: [
        { id: 'sim1', title: 'Cosy Studio, Maseno Town', price: 7500, loc: 'Maseno, Kisumu', img: 'photo-1522708323590-d24dbb6b0267' },
        { id: 'sim2', title: 'Single Room Near Gate B', price: 5500, loc: 'Maseno, Kisumu', img: 'photo-1502672260266-1c1ef2d93688' },
        { id: 'sim3', title: '1BR Apartment, Kisumu Rd', price: 12000, loc: 'Maseno, Kisumu', img: 'photo-1522771739844-6a9f6d5f14af' },
        { id: 'sim4', title: 'Bedsitter, Quiet Estate', price: 8500, loc: 'Maseno, Kisumu', img: 'photo-1560448204-e02f11c3d0e2' },
      ],
      owner: { name: 'Samuel Otieno', verified: true, role: 'Property Owner', photo: 'photo-1507003211169-0a1dd7228f2d', phone: '+254712345678', whatsapp: '254712345678' },
    };
  }

  /* ─────────────────────────────────────────
     RENDER PROPERTY INTO THE PAGE
  ───────────────────────────────────────── */
  function renderProperty (p) {
    const set  = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val ?? '—'; };
    const setH = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html ?? ''; };

    /* Hero badges + meta */
    document.getElementById('heroVerifiedBadge').style.display = p.verified ? 'inline-flex' : 'none';
    document.getElementById('heroFeaturedBadge').style.display = p.featured ? 'inline-flex' : 'none';
    set('viewsCount', Number(p.views || 0).toLocaleString());
    set('propertyIdMeta', p.reference || p.id || '—');
    set('listedDateMeta', formatDate(p.listedDate));

    /* Slides */
    slides = Array.isArray(p.images) && p.images.length ? p.images : ['https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=1000&q=80'];
    renderSlides();
    renderThumbs();

    /* Property info */
    setH('propTitle', `${escapeHtml(p.title)} ${p.verified ? '<i class="fa-solid fa-circle-check" style="color:var(--green);font-size:1rem;margin-left:.5rem;vertical-align:middle;"></i>' : ''}`);
    set('propArea', p.area || p.town || '—');
    set('propCounty', p.county || '—');
    set('propDistance', p.distanceFromCampus || '—');
    set('propTypePill', p.propertyType || p.category || '—');
    set('propRent', `KES ${Number(p.price || 0).toLocaleString()}`);
    set('propDeposit', `KES ${Number(p.deposit || 0).toLocaleString()}`);

    const availMap = { available: 'Available Now', reserved: 'Reserved', booked: 'Fully Booked' };
    set('propAvailability', availMap[p.availability] || 'Available Now');

    /* AI summary */
    set('aiSummaryText', `"${p.aiSummary || 'This property has been analysed by our AI for accuracy and quality.'}"`);

    /* Description */
    set('propDescription', p.description || 'No description provided.');

    /* Amenities */
    renderAmenities(p.amenities || {});

    /* Nearby places */
    renderNearby(p.nearby || []);

    /* Similar houses */
    renderSimilar(p.similar || []);

    /* Reviews */
    renderReviews(p);

    /* Contact card */
    const owner = p.owner || {};
    document.getElementById('landlordPhoto').src = owner.photo ? (/^(https?:\/\/|data:|\/)/i.test(owner.photo) ? owner.photo : `https://images.unsplash.com/${owner.photo}?w=100&q=80`) : document.getElementById('landlordPhoto').src;
    set('landlordName', owner.name || 'NyumbaHub Landlord');
    document.getElementById('landlordVerifiedIcon').style.display = owner.verified ? 'inline' : 'none';
    set('landlordRole', owner.role || 'Property Owner');
    set('sidebarPrice', `KES ${Number(p.price || 0).toLocaleString()}`);

    document.getElementById('bookViewingBtn').href = `booking.html?id=${encodeURIComponent(p.id || p.reference || '')}${p.category === 'airbnb' ? '&type=airbnb' : ''}`;
    document.getElementById('chatBtn').href = 'messages.html?to=' + encodeURIComponent(owner.id || p.ownerId || '') + '&name=' + encodeURIComponent(owner.name || 'Property owner') + '&property=' + encodeURIComponent(p.dbId || '');
    document.getElementById('callBtn').href = owner.phone ? `tel:${owner.phone}` : 'tel:';
    document.getElementById('whatsappBtn').href = owner.whatsapp ? `https://wa.me/${owner.whatsapp}?text=${encodeURIComponent('Hi, I\'m interested in your property "' + p.title + '" on NyumbaHub.')}` : '#';
  }

  function formatDate (dateStr) {
    if (!dateStr) return '—';
    try { return new Date(dateStr).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' }); }
    catch { return dateStr; }
  }

  function escapeHtml (str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  /* ─────────────────────────────────────────
     HERO SLIDER
  ───────────────────────────────────────── */
  function renderSlides () {
    const wrap = document.getElementById('slidesWrap');
    wrap.innerHTML = slides.map((s, i) => {
      const isVideo = typeof s === 'object' && s.video;
      const src = isVideo ? s.video : s;
      return `
        <div class="pd-slide${i === 0 ? ' active' : ''}" data-index="${i}">
          ${isVideo
            ? `<video src="${src}" ${i === 0 ? 'autoplay muted loop playsinline' : 'muted'}></video><div class="pd-slide__video-badge"><i class="fa-solid fa-video"></i> Video</div>`
            : `<img src="${src}" alt="Property photo ${i + 1}" loading="${i === 0 ? 'eager' : 'lazy'}">`}
        </div>`;
    }).join('');
    updateSlideCounter();
  }

  function renderThumbs () {
    const wrap = document.getElementById('thumbsWrap');
    wrap.innerHTML = slides.map((s, i) => {
      const isVideo = typeof s === 'object' && s.video;
      const src = isVideo ? s.video : s;
      return `
        <div class="pd-thumb${i === 0 ? ' active' : ''}" data-index="${i}">
          <img src="${src}" alt="Thumbnail ${i + 1}" loading="lazy">
          ${isVideo ? '<div class="pd-thumb__play"><i class="fa-solid fa-play"></i></div>' : ''}
        </div>`;
    }).join('');
    wrap.querySelectorAll('.pd-thumb').forEach(t => {
      t.addEventListener('click', () => goToSlide(Number(t.dataset.index)));
    });
  }

  function bindSlider () {
    document.getElementById('prevSlideBtn').addEventListener('click', () => goToSlide(currentSlide - 1));
    document.getElementById('nextSlideBtn').addEventListener('click', () => goToSlide(currentSlide + 1));

    /* Keyboard navigation */
    document.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') goToSlide(currentSlide - 1);
      if (e.key === 'ArrowRight') goToSlide(currentSlide + 1);
    });

    /* Swipe support */
    const slider = document.getElementById('heroSlider');
    let touchStartX = 0;
    slider.addEventListener('touchstart', e => { touchStartX = e.touches[0].clientX; }, { passive: true });
    slider.addEventListener('touchend', e => {
      const diff = e.changedTouches[0].clientX - touchStartX;
      if (diff > 50) goToSlide(currentSlide - 1);
      else if (diff < -50) goToSlide(currentSlide + 1);
    }, { passive: true });
  }

  function goToSlide (index) {
    if (!slides.length) return;
    currentSlide = (index + slides.length) % slides.length;
    document.querySelectorAll('.pd-slide').forEach((s, i) => s.classList.toggle('active', i === currentSlide));
    document.querySelectorAll('.pd-thumb').forEach((t, i) => t.classList.toggle('active', i === currentSlide));
    updateSlideCounter();
  }

  function updateSlideCounter () {
    const el = document.getElementById('slideCounter');
    if (el) el.textContent = `${currentSlide + 1} / ${slides.length}`;
  }

  /* ─────────────────────────────────────────
     FAVOURITE / SHARE
  ───────────────────────────────────────── */
  function bindFavoriteShare () {
    const favBtn = document.getElementById('favBtn');
    favBtn.addEventListener('click', toggleFavorite);

    document.getElementById('shareBtn').addEventListener('click', sharePage);
  }

  function paintFavoriteState (saved) {
    ['favBtn', 'saveBtn2'].forEach(id => {
      const button = document.getElementById(id);
      if (!button) return;
      button.classList.toggle('saved', !!saved);
      const icon = button.querySelector('i');
      if (icon) icon.className = saved ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
    });
  }

  async function toggleFavorite () {
    if (isDemo) {
      isFavorited = !isFavorited;
      paintFavoriteState(isFavorited);
      toast(isFavorited ? '❤️ Saved to your favourites' : 'Removed from favourites');
      return;
    }
    if (!(localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'))) { window.location.href = 'login.html'; return; }
    try {
      isFavorited = await window.NyumbaHubApp.Favorites.toggleRemote(property);
      paintFavoriteState(isFavorited);
      toast(isFavorited ? '❤️ Saved to your favourites' : 'Removed from favourites');
    } catch (err) { toast(err.message || 'Could not update favourites. Please try again.'); }
  }

  function sharePage () {
    const shareData = { title: property?.title || 'NyumbaHub Property', text: `Check out this property on NyumbaHub: ${property?.title || ''}`, url: window.location.href };
    if (navigator.share) navigator.share(shareData).catch(() => {});
    else { navigator.clipboard.writeText(window.location.href); toast('🔗 Link copied to clipboard'); }
  }

  function bindSaveButtons () {
    document.getElementById('saveBtn2')?.addEventListener('click', toggleFavorite);
  }

  /* ─────────────────────────────────────────
     READ MORE (description)
  ───────────────────────────────────────── */
  function bindReadMore () {
    const desc = document.getElementById('propDescription');
    const btn  = document.getElementById('readMoreBtn');
    btn.addEventListener('click', () => {
      const expanded = desc.classList.toggle('clamped') === false;
      btn.innerHTML = expanded
        ? 'Read less <i class="fa-solid fa-chevron-up"></i>'
        : 'Read more <i class="fa-solid fa-chevron-down"></i>';
    });
  }

  /* ─────────────────────────────────────────
     AMENITIES
  ───────────────────────────────────────── */
  function renderAmenities (amenities) {
    const meta = {
      wifi: ['fa-wifi', 'Wi-Fi'], parking: ['fa-square-parking', 'Parking'], water: ['fa-faucet', 'Water'],
      electricity: ['fa-bolt', 'Electricity'], security: ['fa-shield-halved', 'Security'], cctv: ['fa-video', 'CCTV'],
      kitchen: ['fa-kitchen-set', 'Kitchen'], wardrobe: ['fa-shirt', 'Wardrobe'], laundry: ['fa-soap', 'Laundry'],
      studyArea: ['fa-book', 'Study Area'], hotShower: ['fa-shower', 'Hot Shower'], balcony: ['fa-building', 'Balcony'],
    };
    const grid = document.getElementById('amenitiesGrid');
    const active = Object.keys(meta).filter(k => amenities[k]);
    grid.innerHTML = (active.length ? active : Object.keys(meta)).map(k => `
      <div class="pd-amenity">
        <div class="pd-amenity__icon"><i class="fa-solid ${meta[k][0]}"></i></div>
        <div class="pd-amenity__label">${meta[k][1]}</div>
      </div>`).join('');
  }

  /* ─────────────────────────────────────────
     NEARBY PLACES
  ───────────────────────────────────────── */
  function renderNearby (nearby) {
    const grid = document.getElementById('nearbyGrid');
    if (!nearby.length) { grid.innerHTML = '<p style="font-size:.8rem;color:var(--text-muted);">No nearby places listed for this property.</p>'; return; }
    grid.innerHTML = nearby.map(n => `
      <div class="pd-nearby-item">
        <i class="fa-solid ${n.icon || 'fa-location-dot'}"></i>
        <div>${n.name}<small>${n.distance || ''}</small></div>
      </div>`).join('');
  }

  /* ─────────────────────────────────────────
     VIRTUAL TOUR MODALS
  ───────────────────────────────────────── */
  function bindTourModals () {
    document.getElementById('tour360Btn').addEventListener('click', () => toast('🧭 Opening 360° virtual tour…'));
    document.getElementById('tourVideoBtn').addEventListener('click', () => toast('▶️ Playing property video tour…'));
  }

  /* ─────────────────────────────────────────
     SIMILAR HOUSES
  ───────────────────────────────────────── */
  function renderSimilar (similar) {
    const wrap = document.getElementById('similarGrid');
    if (!similar.length) { wrap.innerHTML = '<p style="font-size:.8rem;color:var(--text-muted);">No similar houses found yet.</p>'; return; }
    wrap.innerHTML = similar.map(s => `
      <a class="pd-similar-card" href="property-details.html?id=${encodeURIComponent(s.id)}" style="text-decoration:none;">
        <div class="pd-similar-card__img-wrap">
          <img src="https://images.unsplash.com/${s.img}?w=400&q=75" alt="${escapeHtml(s.title)}" loading="lazy">
          <span class="pd-similar-card__ai-badge"><i class="fa-solid fa-wand-magic-sparkles"></i> AI Pick</span>
        </div>
        <div class="pd-similar-card__body">
          <div class="pd-similar-card__price">KES ${Number(s.price).toLocaleString()}<small>/mo</small></div>
          <div class="pd-similar-card__title">${escapeHtml(s.title)}</div>
          <div class="pd-similar-card__loc"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(s.loc)}</div>
        </div>
      </a>`).join('');
  }

  /* ─────────────────────────────────────────
     REVIEWS
  ───────────────────────────────────────── */
  function renderReviews (p) {
    const rating = p.rating || 0;
    document.getElementById('avgRating').textContent = rating.toFixed(1);
    document.getElementById('avgStars').innerHTML = starString(rating);
    document.getElementById('reviewCount').textContent = `${p.reviewCount || 0} reviews`;

    const barsWrap = document.getElementById('ratingBars');
    const breakdown = p.ratingBreakdown || {};
    barsWrap.innerHTML = [5, 4, 3, 2, 1].map(star => `
      <div class="pd-rating-bar-row">
        <span class="stars-label">${star} star</span>
        <div class="pd-rating-bar-track"><div class="pd-rating-bar-fill" style="width:${breakdown[star] || 0}%;"></div></div>
        <span>${breakdown[star] || 0}%</span>
      </div>`).join('');

    const listWrap = document.getElementById('reviewsList');
    const reviews = p.reviews || [];
    if (!reviews.length) { listWrap.innerHTML = '<p style="font-size:.82rem;color:var(--text-muted);">No reviews yet — be the first to review this property after your stay.</p>'; return; }

    listWrap.innerHTML = reviews.map(r => `
      <div class="pd-review">
        <div class="pd-review__head">
          <img class="pd-review__avatar" src="https://images.unsplash.com/${r.avatar}?w=80&q=80" alt="${escapeHtml(r.name)}">
          <div>
            <div class="pd-review__name">${escapeHtml(r.name)}</div>
            <div class="pd-review__date">${r.date}</div>
          </div>
          <div class="pd-review__stars">${starString(r.stars)}</div>
        </div>
        <p class="pd-review__text">${escapeHtml(r.text)}</p>
        ${r.reply ? `
        <div class="pd-review__reply">
          <div class="pd-review__reply-label"><i class="fa-solid fa-reply"></i> Landlord Reply</div>
          <div class="pd-review__reply-text">${escapeHtml(r.reply)}</div>
        </div>` : ''}
      </div>`).join('');
  }

  function starString (n) {
    const full = Math.round(n);
    return '<i class="fa-solid fa-star"></i>'.repeat(full) + '<i class="fa-regular fa-star"></i>'.repeat(Math.max(0, 5 - full));
  }

  /* ─────────────────────────────────────────
     REPORT LISTING MODAL
  ───────────────────────────────────────── */
  function bindReportModal () {
    const overlay = document.getElementById('reportModalOverlay');
    const openBtn = document.getElementById('reportListingBtn');
    const closeBtn = document.getElementById('closeReportModalBtn');
    const form = document.getElementById('reportListingForm');

    openBtn.addEventListener('click', () => { overlay.classList.add('show'); document.body.style.overflow = 'hidden'; });
    function closeModal () { overlay.classList.remove('show'); document.body.style.overflow = ''; }
    closeBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const payload = {
        propertyId: property?._id || property?.reference,
        reason: document.getElementById('reportReason').value,
        details: document.getElementById('reportDetails').value.trim(),
      };
      try {
        const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;
        await fetch(`${API_BASE}/reports/listing`, { method: 'POST', headers, body: JSON.stringify(payload) });
        toast('🚩 Report submitted — our team will review this listing.');
        form.reset();
        closeModal();
      } catch {
        toast('Could not submit report. Please try again later.');
      }
    });
  }

  /* ─────────────────────────────────────────
     STICKY BOTTOM BAR (mobile)
  ───────────────────────────────────────── */
  function bindStickyBar () {
    document.getElementById('stickyBookBtn').addEventListener('click', () => {
      window.location.href = document.getElementById('bookViewingBtn').href;
    });
    document.getElementById('stickyChatBtn').addEventListener('click', () => {
      window.location.href = document.getElementById('chatBtn').href;
    });
    document.getElementById('stickySaveBtn').addEventListener('click', () => {
      toggleFavorite();
      const icon = document.querySelector('#stickySaveBtn i');
      document.getElementById('stickySaveBtn').classList.toggle('saved', isFavorited);
      icon.className = isFavorited ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
    });
    document.getElementById('stickyShareBtn').addEventListener('click', sharePage);
  }

  /* ─────────────────────────────────────────
     TOAST
  ───────────────────────────────────────── */
  function toast (msg) {
    let t = document.getElementById('pdToast');
    if (!t) {
      t = document.createElement('div'); t.id = 'pdToast';
      t.style.cssText = 'position:fixed;bottom:90px;left:50%;transform:translateX(-50%) translateY(20px);background:#081C3A;color:#fff;padding:.75rem 1.5rem;border-radius:100px;font-size:.85rem;font-weight:600;box-shadow:0 8px 32px rgba(8,28,58,.3);z-index:9999;opacity:0;transition:opacity .3s ease,transform .3s ease;max-width:90vw;text-align:center;font-family:inherit;';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    requestAnimationFrame(() => { t.style.opacity = '1'; t.style.transform = 'translateX(-50%) translateY(0)'; });
    setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(-50%) translateY(20px)'; }, 3000);
  }

  /* ─────────────────────────────────────────
     PUBLIC API
  ───────────────────────────────────────── */
  window.PropertyDetailsPage = {
    getProperty: () => property,
    goToSlide,
    isDemo: () => isDemo,
  };

})();