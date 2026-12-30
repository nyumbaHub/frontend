/**
 * upload-property.js — NyumbaHub Property Upload Wizard Controller
 *
 * Listing drafts are stored locally. Publishing creates a backend listing
 * and uploads selected media to the property media endpoint.
 *
 * localStorage keys used:
 *   nyumbahub_property_drafts  - in-progress, unpublished listings
 *   nyumbahub_properties       - published (temporary/local) listings
 *   nyumbahub_user             - temporary frontend user profile
 * No passwords or authentication credentials are ever stored here.
 */
(function () {
  'use strict';

  const TOTAL_STEPS = 4;
  let currentStep = 1;
  let selectedType = null;
  let selectedPurpose = null;
  let selectedCondition = null;
  let selectedAvailability = null;
  let visitedAmenities = false;
  let selectedFeatures = new Set();
  let selectedAmenities = new Set();
  let selectedHostelGender = null;
  let selectedHostelAmenities = new Set();
  let currentDraftId = null;
  let autosaveTimer = null;
  let mediaRetryState = null;

  document.addEventListener('DOMContentLoaded', init);

  function init () {
    safeRun('checkForExistingDraft', checkForExistingDraft);
    safeRun('bindStep1', bindStep1);
    safeRun('bindStep2', bindStep2);
    safeRun('bindStep3', bindStep3);
    safeRun('bindStep4', bindStep4);
    safeRun('bindStep5', bindStep5);
    safeRun('bindStep6', bindStep6);
    safeRun('bindStep7', bindStep7);
    safeRun('bindStepNav', bindStepNav);
    safeRun('bindSaveDraftButtons', bindSaveDraftButtons);
    safeRun('bindAutoSave', bindAutoSave);
    safeRun('bindSuccessScreen', bindSuccessScreen);
    safeRun('bindAiPlaceholders', bindAiPlaceholders);
    safeRun('loadLandlordProfile', loadLandlordProfile);
    selectedAvailability = 'Available Now';
    document.querySelector('#availabilityChips .up-chip[data-val="Available Now"]')?.classList.add('selected');
    goToStep(1);
  }

  function safeRun (label, fn) {
    try { fn(); } catch (err) { console.error(`[UploadProperty] "${label}" failed:`, err); }
  }

  /* ═════════════════════════════════════════════════════════════
     STEP NAVIGATION
  ═════════════════════════════════════════════════════════════ */
  function goToStep (step) {
    currentStep = Math.max(1, Math.min(TOTAL_STEPS, step));
    const visiblePanels = {
      1: [1, 2], // Type, purpose, title and short description
      2: [3, 4], // Location and the price/details that apply to this listing
      3: [6],    // Photos
      4: [7],    // Review and publish
    }[currentStep] || [1];

    document.querySelectorAll('.up-step-panel').forEach(p => p.classList.toggle('active', visiblePanels.includes(Number(p.dataset.panel))));
    document.querySelectorAll('.up-step-dot').forEach(dot => {
      const n = Number(dot.dataset.step);
      dot.classList.toggle('active', n === currentStep);
      dot.classList.toggle('done', n < currentStep);
    });

    const progressPct = ((currentStep - 1) / (TOTAL_STEPS - 1)) * 90; // track spans ~90% width
    document.getElementById('progressBar').style.width = `${progressPct}%`;

    if (currentStep === 4) renderReview();
    if (currentStep > 1) queueAutosave();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function bindStepNav () {
    for (let i = 1; i <= 5; i++) {
      document.getElementById(`prev${i}`)?.addEventListener('click', () => goToStep(currentStep - 1));
    }
    document.getElementById('prev6')?.addEventListener('click', () => goToStep(2));
    document.getElementById('prev7')?.addEventListener('click', () => goToStep(3));
  }

  /* ═════════════════════════════════════════════════════════════
     STEP 1 — PROPERTY TYPE + PURPOSE
  ═════════════════════════════════════════════════════════════ */
  function bindStep1 () {
    document.querySelectorAll('.up-type-card').forEach(card => {
      card.addEventListener('click', () => {
        document.querySelectorAll('.up-type-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        selectedType = card.dataset.type;
        clearFieldError('typeError');
      });
    });

    document.querySelectorAll('.up-purpose-card').forEach(card => {
      card.addEventListener('click', () => {
        document.querySelectorAll('.up-purpose-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        selectedPurpose = card.dataset.purpose;
        clearFieldError('purposeError');
        updateStep4Visibility();
      });
    });

    document.getElementById('next1')?.addEventListener('click', () => {
      let ok = true;
      if (!selectedType) { showFieldError('typeError'); ok = false; }
      if (!selectedPurpose) { showFieldError('purposeError'); ok = false; }
      if (!ok) { toast('Please complete both selections to continue.'); return; }
      goToStep(2);
    });
  }

  /* ═════════════════════════════════════════════════════════════
     STEP 2 — PROPERTY INFORMATION
  ═════════════════════════════════════════════════════════════ */
  function bindStep2 () {
    const desc = document.getElementById('propDescription');
    const counter = document.getElementById('descCharCount');
    const MAX = 2000;

    desc.addEventListener('input', () => {
      const len = desc.value.length;
      counter.textContent = `${len.toLocaleString()} / ${MAX.toLocaleString()} characters`;
      counter.classList.toggle('warn', len > MAX * 0.9 && len < MAX);
      counter.classList.toggle('error', len >= MAX);
      clearFieldError('grp_description');
    });

    bindChipGroup('conditionChips', val => { selectedCondition = val; });
    bindChipGroup('availabilityChips', val => {
      selectedAvailability = val;
      document.getElementById('availFromDateGroup').style.display = val === 'Available From Date' ? 'flex' : 'none';
    });

    document.getElementById('propTitle').addEventListener('input', () => clearFieldError('grp_title'));

    document.getElementById('next2').addEventListener('click', () => {
      let ok = true;
      const title = document.getElementById('propTitle').value.trim();
      if (!title) { showFieldError('grp_title'); ok = false; }
      if (!selectedType) { showFieldError('typeError'); ok = false; }
      if (!selectedPurpose) { showFieldError('purposeError'); ok = false; }

      if (!ok) { toast('Choose a property type and purpose, then add a title.'); return; }
      goToStep(2);
    });
  }

  function bindChipGroup (containerId, onSelect) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.querySelectorAll('.up-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        container.querySelectorAll('.up-chip').forEach(c => c.classList.remove('selected'));
        chip.classList.add('selected');
        onSelect(chip.dataset.val);
      });
    });
  }

  /* ═════════════════════════════════════════════════════════════
     STEP 3 — LOCATION
  ═════════════════════════════════════════════════════════════ */
  function bindStep3 () {
    document.getElementById('propCounty').addEventListener('change', () => clearFieldError('grp_county'));
    document.getElementById('propTown').addEventListener('input', () => clearFieldError('grp_town'));

    document.getElementById('useLocationBtn').addEventListener('click', () => {
      const statusEl = document.getElementById('geoStatus');
      if (!navigator.geolocation) {
        statusEl.textContent = 'Geolocation is not supported on this device or browser.';
        return;
      }
      statusEl.textContent = 'Getting your location…';
      navigator.geolocation.getCurrentPosition(
        pos => {
          statusEl.innerHTML = `📍 Location captured (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}). This will be linked to the map once our backend/map service is connected.`;
          window.__nyumbahubGeoCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        },
        () => { statusEl.textContent = 'Could not access your location. You can still enter the address manually below.'; },
        { timeout: 8000 }
      );
    });

    document.getElementById('next3').addEventListener('click', () => {
      let ok = true;
      if (!document.getElementById('propCounty').value) { showFieldError('grp_county'); ok = false; }
      if (!document.getElementById('propTown').value.trim()) { showFieldError('grp_town'); ok = false; }
      if (!ok) { toast('Please fill in the required location fields.'); return; }
      document.getElementById('rentAmount')?.focus();
    });
  }

  /* ═════════════════════════════════════════════════════════════
     STEP 4 — PROPERTY DETAILS (dynamic per type/purpose)
  ═════════════════════════════════════════════════════════════ */
  function bindStep4 () {
    document.querySelectorAll('#featureGrid .up-feature-toggle').forEach(toggle => {
      toggle.addEventListener('click', () => {
        toggle.classList.toggle('on');
        const f = toggle.dataset.f;
        if (toggle.classList.contains('on')) selectedFeatures.add(f); else selectedFeatures.delete(f);
      });
    });

    bindChipGroup('hostelGenderChips', val => { selectedHostelGender = val; });
    document.getElementById('hostelAmenityChips')?.querySelectorAll('.up-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        chip.classList.toggle('selected');
        if (chip.classList.contains('selected')) selectedHostelAmenities.add(chip.dataset.val);
        else selectedHostelAmenities.delete(chip.dataset.val);
      });
    });

    ['rentAmount', 'rentDeposit', 'rentServiceCharge'].forEach(id => {
      document.getElementById(id).addEventListener('input', updateRentalCalculator);
    });

    document.getElementById('next4').addEventListener('click', () => {
      let ok = true;
      if (!document.getElementById('propCounty').value) { showFieldError('grp_county'); ok = false; }
      if (!document.getElementById('propTown').value.trim()) { showFieldError('grp_town'); ok = false; }
      if (selectedPurpose === 'rent' && !document.getElementById('rentAmount').value) { toast('Please enter the monthly rent.'); ok = false; }
      if (selectedPurpose === 'sale' && !document.getElementById('salePrice').value) { toast('Please enter the selling price.'); ok = false; }
      if ((selectedPurpose === 'airbnb' || selectedType === 'Airbnb') && !document.getElementById('airbnbNightly').value) { toast('Please enter the nightly price.'); ok = false; }
      if ((selectedPurpose === 'student' || selectedType === 'Student Hostel') && !document.getElementById('hostelMonthlyPrice').value) { toast('Please enter the monthly hostel price.'); ok = false; }
      if (!ok) return;
      visitedAmenities = false;
      goToStep(3);
    });

    document.getElementById('goAmenities')?.addEventListener('click', () => {
      document.getElementById('amenityGrid')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    updateStep4Visibility();
  }

  function updateStep4Visibility () {
    const isRent = selectedPurpose === 'rent';
    const isSale = selectedPurpose === 'sale';
    const isAirbnb = selectedPurpose === 'airbnb' || selectedType === 'Airbnb';
    const isHostel = selectedPurpose === 'student' || selectedType === 'Student Hostel';

    document.getElementById('rentalFields').style.display = isRent ? 'block' : 'none';
    document.getElementById('saleFields').style.display = isSale ? 'block' : 'none';
    document.getElementById('hostelFields').style.display = isHostel ? 'block' : 'none';
    document.getElementById('airbnbFields').style.display = isAirbnb ? 'block' : 'none';

    const hint = document.getElementById('step4Hint');
    if (isHostel) hint.textContent = 'Add hostel specifics so students know exactly what to expect.';
    else if (isAirbnb) hint.textContent = 'Add stay pricing and house rules for your guests.';
    else if (isSale) hint.textContent = 'Add details buyers will want to know before making an offer.';
    else hint.textContent = 'Add specifics so tenants know exactly what they\'re getting.';
  }

  function updateRentalCalculator () {
    const rent = Number(document.getElementById('rentAmount').value) || 0;
    const deposit = Number(document.getElementById('rentDeposit').value) || 0;
    const service = Number(document.getElementById('rentServiceCharge').value) || 0;
    const total = rent + deposit + service;

    document.getElementById('calcRent').textContent = formatKsh(rent);
    document.getElementById('calcDeposit').textContent = formatKsh(deposit);
    document.getElementById('calcService').textContent = formatKsh(service);
    document.getElementById('calcTotal').textContent = formatKsh(total);
  }

  function formatKsh (n) { return `KSh ${Number(n).toLocaleString()}`; }

  /* ═════════════════════════════════════════════════════════════
     STEP 5 — AMENITIES
  ═════════════════════════════════════════════════════════════ */
  function bindStep5 () {
    document.querySelectorAll('#amenityGrid .up-amenity-item').forEach(item => {
      item.addEventListener('click', () => {
        item.classList.toggle('selected');
        const a = item.dataset.a;
        if (item.classList.contains('selected')) selectedAmenities.add(a); else selectedAmenities.delete(a);
        document.getElementById('amenityCount').textContent = selectedAmenities.size;
      });
    });

    document.getElementById('next5').addEventListener('click', () => goToStep(3));
  }

  /* ═════════════════════════════════════════════════════════════
     STEP 6 — MEDIA
  ═════════════════════════════════════════════════════════════ */
  function bindStep6 () {
    document.getElementById('next6').addEventListener('click', () => {
      if (window.UploadManager.getImageCount() === 0) {
        toast('Please add at least one photo before continuing.');
        return;
      }
      goToStep(4);
    });
  }

  /* ═════════════════════════════════════════════════════════════
     STEP 7 — REVIEW & PUBLISH
  ═════════════════════════════════════════════════════════════ */
  function bindStep7 () {
    document.getElementById('publishBtn').addEventListener('click', publishProperty);
    document.getElementById('listingPolicyLink')?.addEventListener('click', e => {
      e.preventDefault();
      toast('Listing Policy page coming soon.');
    });
  }

  function renderReview () {
    const data = collectFormData();
    const media = window.UploadManager.getMediaData();
    const cover = window.UploadManager.getCoverImage();

    const html = `
      <div class="up-review-section">
        <div class="up-review-section__title">Overview</div>
        <div class="up-review-grid">
          <div class="up-review-item"><strong>Title:</strong> ${escapeHtml(data.title) || '—'}</div>
          <div class="up-review-item"><strong>Type:</strong> ${escapeHtml(data.propertyType) || '—'}</div>
          <div class="up-review-item"><strong>Purpose:</strong> ${escapeHtml(purposeLabel(data.purpose))}</div>
          <div class="up-review-item"><strong>Condition:</strong> ${escapeHtml(data.condition) || '—'}</div>
          <div class="up-review-item"><strong>Availability:</strong> ${escapeHtml(data.availability) || '—'}</div>
          <div class="up-review-item"><strong>Price:</strong> ${escapeHtml(priceSummary(data))}</div>
        </div>
      </div>
      <div class="up-review-section">
        <div class="up-review-section__title">Location</div>
        <div class="up-review-item">${[data.town, data.area, data.county].filter(Boolean).join(', ') || '—'}</div>
      </div>
      <div class="up-review-section">
        <div class="up-review-section__title">Description</div>
        <div class="up-review-item">${escapeHtml(data.description) || '—'}</div>
      </div>
      <div class="up-review-section">
        <div class="up-review-section__title">Amenities</div>
        <div class="up-review-item">${data.amenities.length ? data.amenities.map(escapeHtml).join(', ') : 'None selected'}</div>
      </div>
      <div class="up-review-section">
        <div class="up-review-section__title">Photos (${media.images.length}) ${cover ? '— cover image marked' : ''}</div>
        <div class="up-review-images">${media.images.map(i => `<img src="${i.url}" alt="${escapeHtml(i.name)}" style="${i.coverImage ? 'outline:3px solid var(--up-orange);' : ''}">`).join('')}</div>
      </div>
    `;
    document.getElementById('reviewContent').innerHTML = html;
  }

  function purposeLabel (p) {
    return { rent: 'For Rent', sale: 'For Sale', airbnb: 'Airbnb', student: 'Student Accommodation' }[p] || p || '—';
  }

  function priceSummary (data) {
    if (data.purpose === 'rent' && data.rentAmount) return `${formatKsh(data.rentAmount)} / month`;
    if (data.purpose === 'sale' && data.salePrice) return formatKsh(data.salePrice);
    if (data.purpose === 'airbnb' && data.airbnbNightly) return `${formatKsh(data.airbnbNightly)} / night`;
    if (data.purpose === 'student' && data.hostelMonthlyPrice) return `${formatKsh(data.hostelMonthlyPrice)} / month`;
    return 'Not set';
  }

  /* ═════════════════════════════════════════════════════════════
     FORM DATA COLLECTION
  ═════════════════════════════════════════════════════════════ */
  function collectFormData () {
    const val = id => document.getElementById(id)?.value?.trim() || '';
    return {
      propertyType: selectedType,
      purpose: selectedPurpose,
      title: val('propTitle'),
      description: val('propDescription'),
      condition: selectedCondition,
      availability: selectedAvailability,
      availableFromDate: val('availableFromDate'),
      county: val('propCounty'),
      town: val('propTown'),
      area: val('propArea'),
      street: val('propStreet'),
      landmark: val('propLandmark'),
      building: val('propBuilding'),
      geoCoords: window.__nyumbahubGeoCoords || null,
      details: {
        bedrooms: val('detBedrooms'), bathrooms: val('detBathrooms'), toilets: val('detToilets'),
        kitchen: val('detKitchen'), livingRoom: val('detLivingRoom'), floor: val('detFloor'),
        totalFloors: val('detTotalFloors'), parking: val('detParking'), furnished: val('detFurnished'),
        features: Array.from(selectedFeatures),
      },
      rentAmount: val('rentAmount'), rentDeposit: val('rentDeposit'), rentServiceCharge: val('rentServiceCharge'),
      rentLeaseDuration: val('rentLeaseDuration'), rentAvailableFrom: val('rentAvailableFrom'), rentPaymentFrequency: val('rentPaymentFrequency'),
      salePrice: val('salePrice'), saleNegotiable: val('saleNegotiable'), salePropertySize: val('salePropertySize'),
      saleTitleDeed: val('saleTitleDeed'), saleOwnershipType: val('saleOwnershipType'), saleDevStatus: val('saleDevStatus'),
      hostelName: val('hostelName'), hostelUniversity: val('hostelUniversity'), hostelDistance: val('hostelDistance'),
      hostelRoomType: val('hostelRoomType'), hostelMonthlyPrice: val('hostelMonthlyPrice'), hostelSemesterPrice: val('hostelSemesterPrice'),
      hostelAvailableBeds: val('hostelAvailableBeds'), hostelCapacity: val('hostelCapacity'), hostelGender: selectedHostelGender,
      hostelAmenities: Array.from(selectedHostelAmenities),
      airbnbNightly: val('airbnbNightly'), airbnbWeekend: val('airbnbWeekend'), airbnbCleaningFee: val('airbnbCleaningFee'),
      airbnbMaxGuests: val('airbnbMaxGuests'), airbnbMinNights: val('airbnbMinNights'), airbnbMaxNights: val('airbnbMaxNights'),
      airbnbCheckin: val('airbnbCheckin'), airbnbCheckout: val('airbnbCheckout'), airbnbHouseRules: val('airbnbHouseRules'),
      airbnbCancellation: val('airbnbCancellation'),
      amenities: Array.from(selectedAmenities),
    };
  }

  function populateFormData (data) {
    if (!data) return;
    selectedType = data.propertyType || null;
    selectedPurpose = data.purpose || null;
    selectedCondition = data.condition || null;
    selectedAvailability = data.availability || null;
    selectedFeatures = new Set(data.details?.features || []);
    selectedAmenities = new Set(data.amenities || []);
    selectedHostelGender = data.hostelGender || null;
    selectedHostelAmenities = new Set(data.hostelAmenities || []);

    const set = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined) el.value = v; };
    set('propTitle', data.title); set('propDescription', data.description);
    set('propCounty', data.county); set('propTown', data.town); set('propArea', data.area);
    set('propStreet', data.street); set('propLandmark', data.landmark); set('propBuilding', data.building);
    set('detBedrooms', data.details?.bedrooms); set('detBathrooms', data.details?.bathrooms); set('detToilets', data.details?.toilets);
    set('detKitchen', data.details?.kitchen); set('detLivingRoom', data.details?.livingRoom); set('detFloor', data.details?.floor);
    set('detTotalFloors', data.details?.totalFloors); set('detParking', data.details?.parking); set('detFurnished', data.details?.furnished);
    set('rentAmount', data.rentAmount); set('rentDeposit', data.rentDeposit); set('rentServiceCharge', data.rentServiceCharge);
    set('rentLeaseDuration', data.rentLeaseDuration); set('rentAvailableFrom', data.rentAvailableFrom); set('rentPaymentFrequency', data.rentPaymentFrequency);
    set('salePrice', data.salePrice); set('saleNegotiable', data.saleNegotiable); set('salePropertySize', data.salePropertySize);
    set('saleTitleDeed', data.saleTitleDeed); set('saleOwnershipType', data.saleOwnershipType); set('saleDevStatus', data.saleDevStatus);
    set('hostelName', data.hostelName); set('hostelUniversity', data.hostelUniversity); set('hostelDistance', data.hostelDistance);
    set('hostelRoomType', data.hostelRoomType); set('hostelMonthlyPrice', data.hostelMonthlyPrice); set('hostelSemesterPrice', data.hostelSemesterPrice);
    set('hostelAvailableBeds', data.hostelAvailableBeds); set('hostelCapacity', data.hostelCapacity);
    set('airbnbNightly', data.airbnbNightly); set('airbnbWeekend', data.airbnbWeekend); set('airbnbCleaningFee', data.airbnbCleaningFee);
    set('airbnbMaxGuests', data.airbnbMaxGuests); set('airbnbMinNights', data.airbnbMinNights); set('airbnbMaxNights', data.airbnbMaxNights);
    set('airbnbCheckin', data.airbnbCheckin); set('airbnbCheckout', data.airbnbCheckout); set('airbnbHouseRules', data.airbnbHouseRules);
    set('airbnbCancellation', data.airbnbCancellation);

    document.querySelectorAll('.up-type-card').forEach(c => c.classList.toggle('selected', c.dataset.type === selectedType));
    document.querySelectorAll('.up-purpose-card').forEach(c => c.classList.toggle('selected', c.dataset.purpose === selectedPurpose));
    document.querySelectorAll('#conditionChips .up-chip').forEach(c => c.classList.toggle('selected', c.dataset.val === selectedCondition));
    document.querySelectorAll('#availabilityChips .up-chip').forEach(c => c.classList.toggle('selected', c.dataset.val === selectedAvailability));
    document.querySelectorAll('#featureGrid .up-feature-toggle').forEach(t => t.classList.toggle('on', selectedFeatures.has(t.dataset.f)));
    document.querySelectorAll('#amenityGrid .up-amenity-item').forEach(i => i.classList.toggle('selected', selectedAmenities.has(i.dataset.a)));
    document.getElementById('amenityCount').textContent = selectedAmenities.size;

    updateStep4Visibility();
    updateRentalCalculator();

    const descCounter = document.getElementById('descCharCount');
    if (descCounter) descCounter.textContent = `${(data.description || '').length.toLocaleString()} / 2,000 characters`;
  }

  function escapeHtml (str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  /* ═════════════════════════════════════════════════════════════
     LOCAL DRAFT SYSTEM (localStorage — temporary, pre-backend)
  ═════════════════════════════════════════════════════════════ */
  const DRAFTS_KEY = 'nyumbahub_property_drafts';
  const PROPERTIES_KEY = 'nyumbahub_properties';

  function bindSaveDraftButtons () {
    for (let i = 2; i <= 6; i++) {
      document.getElementById(`saveDraft${i}`)?.addEventListener('click', saveDraft);
    }
  }

  function bindAutoSave () {
    const form = document.getElementById('propertyForm');
    if (!form) return;
    form.addEventListener('input', queueAutosave);
    form.addEventListener('change', queueAutosave);
    form.addEventListener('click', event => {
      if (event.target.closest('.up-type-card, .up-purpose-card, .up-chip, .up-feature-toggle, .up-amenity-item')) queueAutosave();
    });
    window.UploadManager?.onChange(queueAutosave);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') saveDraft({ silent: true });
    });
    window.addEventListener('pagehide', () => saveDraft({ silent: true }));
  }

  function queueAutosave () {
    clearTimeout(autosaveTimer);
    setAutosaveStatus('Saving…', false);
    autosaveTimer = setTimeout(() => saveDraft({ silent: true }), 650);
  }

  function saveDraft (options = {}) {
    const drafts = getDrafts();
    const data = collectFormData();
    const media = window.UploadManager?.getMediaData() || { images: [], videos: [] };
    const dataValues = [
      data.propertyType, data.purpose, data.title, data.description, data.county, data.town,
      data.area, data.street, data.rentAmount, data.salePrice, data.airbnbNightly,
      data.hostelMonthlyPrice, ...Object.values(data.details || {}), ...data.amenities,
    ];
    const hasWork = dataValues.some(value => Array.isArray(value) ? value.length > 0 : String(value || '').trim().length > 0) || media.images.length > 0 || media.videos.length > 0;
    if (!hasWork) return;
    const id = currentDraftId || `draft-${Date.now()}`;
    currentDraftId = id;

    const draft = { id, savedAt: new Date().toISOString(), workflowVersion: 2, step: currentStep, ...data };
    // Note: media File objects can't be JSON-serialised into localStorage,
    // so drafts store media metadata only (name/coverImage) as a preview
    // reference; actual files must be re-attached, or in the real backend
    // version, media will already be uploaded and referenced by URL.
    draft.mediaPreview = media.images.map(i => ({ name: i.name, coverImage: i.coverImage }));
    draft.videoPreview = media.videos.map(v => v.name);

    const existingIndex = drafts.findIndex(d => d.id === id);
    if (existingIndex > -1) drafts[existingIndex] = draft; else drafts.push(draft);

    try {
      localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
      setAutosaveStatus('Saved automatically on this device', true);
      if (!options.silent) toast('Your draft has been saved.');
    } catch (_) {
      setAutosaveStatus('Auto-save is unavailable. Use Save Draft before leaving.', false);
      if (!options.silent) toast('Could not save this draft on your device.');
    }
  }

  function setAutosaveStatus (message, saved) {
    const status = document.getElementById('autoSaveStatus');
    if (!status) return;
    const text = status.querySelector('span');
    const icon = status.querySelector('i');
    if (text) text.textContent = message;
    if (icon) {
      icon.className = saved ? 'fa-solid fa-cloud-check' : 'fa-regular fa-clock';
      icon.style.color = saved ? 'var(--green)' : 'var(--text-muted)';
    }
  }

  function getDrafts () {
    try { return JSON.parse(localStorage.getItem(DRAFTS_KEY) || '[]'); } catch { return []; }
  }

  function checkForExistingDraft () {
    const drafts = getDrafts();
    if (!drafts.length) return;
    const banner = document.getElementById('draftBanner');
    if (!banner) return;
    banner.classList.add('show');

    document.getElementById('resumeDraftBtn').addEventListener('click', () => {
      const latest = drafts[drafts.length - 1];
      currentDraftId = latest.id;
      visitedAmenities = false;
      populateFormData(latest);
      const savedStep = Number(latest.step) || 1;
      const workflowStep = Number(latest.workflowVersion) >= 2
        ? savedStep
        : savedStep <= 2 ? 1 : savedStep <= 5 ? 2 : savedStep === 6 ? 3 : 4;
      goToStep(workflowStep);
      document.getElementById('draftBanner').classList.remove('show');
      toast('Draft restored — continue where you left off.');
    });

    document.getElementById('discardDraftBtn').addEventListener('click', () => {
      localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts.filter(d => d.id !== drafts[drafts.length - 1].id)));
      document.getElementById('draftBanner').classList.remove('show');
    });
  }

  function deleteDraft (id) {
    const drafts = getDrafts().filter(d => d.id !== id);
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
  }

  /* ═════════════════════════════════════════════════════════════
     PUBLISH — creates a backend listing and uploads media
  ═════════════════════════════════════════════════════════════ */
  async function publishProperty () {
    if (!document.getElementById('termsCheckbox').checked) {
      toast('Please accept the declaration before publishing.');
      return;
    }

    const btn = document.getElementById('publishBtn');
    const originalHTML = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Publishing…';

    const data = collectFormData();
    const media = window.UploadManager.getMediaData();
    const payload = {
      ...data,
      photos: [],
      videos: [],
      imageCount: media.images.length,
      videoCount: media.videos.length,
    };

    try {
      const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
      if (!token) {
        toast('Please log in as a landlord or host before publishing.');
        window.location.href = 'login.html';
        return;
      }
      const API_BASE = window.NYUMBAHUB_API_BASE || '/api';
      if (!window.NHAgreements) throw new Error('The agreement review screen is unavailable. Please refresh the page.');
      let currentUser = {};
      try { currentUser = JSON.parse((localStorage.getItem('nyumbahub_user') || sessionStorage.getItem('nyumbahub_user')) || '{}'); } catch (_) {}
      const agreementBundle = await window.NHAgreements.review({ activity: 'listing', role: currentUser.role || 'landlord' });
      if (!agreementBundle) return;
      payload.agreements = agreementBundle;
      payload.requiresOwnerApproval = document.getElementById('requiresOwnerApproval')?.checked !== false;
      const res = await fetch(`${API_BASE}/properties`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok || !body.success) throw new Error(body.message || 'Could not publish listing');
      const propertyId = body.property.electronicId || body.property.id;
      let mediaWarning = '';
      const imageFiles = [...media.images].sort((a, b) => Number(b.coverImage) - Number(a.coverImage));
      if (imageFiles.length || media.videos.length) {
        mediaRetryState = {
          propertyId,
          token,
          apiBase: API_BASE,
          images: imageFiles,
          videos: media.videos,
          batchId: window.crypto?.randomUUID?.() || `nh-upload-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        };
        updateMediaUploadProgress(0, 'Preparing photos…');
        try {
          const mediaBody = await uploadMediaWithRetry(mediaRetryState, percent => updateMediaUploadProgress(percent, 'Uploading photos…'));
          payload.photos = mediaBody.property.photos || [];
          payload.videos = mediaBody.property.videos || [];
          mediaRetryState = null;
          updateMediaUploadProgress(100, 'Photos uploaded');
        } catch (err) {
          mediaWarning = 'Your listing is saved. The photos did not finish uploading; you can retry below.';
          setMediaRetryNotice(true, mediaWarning);
        }
      }
      const properties = getProperties();
      properties.push({ id: propertyId, publishedAt: new Date().toISOString(), ...payload });
      localStorage.setItem(PROPERTIES_KEY, JSON.stringify(properties));
      if (currentDraftId) deleteDraft(currentDraftId);
      showSuccessScreen(propertyId);
      if (mediaWarning) toast(mediaWarning);
    } catch (err) {
      toast(err.message || 'Could not reach NyumbaHub. Check that the backend is running.');
    } finally {
      btn.disabled = false;
      btn.innerHTML = originalHTML;
    }
  }

  function getProperties () {
    try { return JSON.parse(localStorage.getItem(PROPERTIES_KEY) || '[]'); } catch { return []; }
  }

  async function uploadMediaWithRetry (state, onProgress) {
    await Promise.all(state.images.map(item => item.readyPromise || Promise.resolve(item.uploadFile || item.file)));
    let lastError;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const formData = new FormData();
      state.images.forEach(item => {
        const uploadFile = item.uploadFile || item.file;
        formData.append('images', uploadFile, uploadFile.name || item.name);
      });
      state.videos.forEach(item => formData.append('videos', item.file, item.name));
      try {
        return await sendMediaUpload(state, formData, onProgress);
      } catch (err) {
        lastError = err;
        if (attempt === 2) break;
        updateMediaUploadProgress(0, 'Connection interrupted. Retrying…');
        await new Promise(resolve => setTimeout(resolve, 650));
      }
    }
    throw lastError || new Error('Photo upload failed. Please retry.');
  }

  function sendMediaUpload (state, formData, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', state.apiBase + '/properties/' + encodeURIComponent(state.propertyId) + '/media');
      xhr.setRequestHeader('Authorization', 'Bearer ' + state.token);
      xhr.setRequestHeader('Idempotency-Key', state.batchId);
      xhr.timeout = 180000;
      xhr.upload.addEventListener('progress', event => {
        if (!event.lengthComputable) return;
        const percent = Math.round((event.loaded / event.total) * 100);
        if (typeof onProgress === 'function') onProgress(percent);
      });
      xhr.addEventListener('load', () => {
        let body = {};
        try { body = JSON.parse(xhr.responseText || '{}'); } catch (_) {}
        if (xhr.status >= 200 && xhr.status < 300 && body.success && body.property) resolve(body);
        else reject(new Error(body.message || 'Photo upload failed.'));
      });
      xhr.addEventListener('error', () => reject(new Error('Network interrupted during photo upload.')));
      xhr.addEventListener('timeout', () => reject(new Error('Photo upload took too long.')));
      xhr.send(formData);
    });
  }

  function updateMediaUploadProgress (percent, label) {
    const status = document.getElementById('mediaUploadStatus');
    if (!status) return;
    status.classList.add('show');
    const fill = document.getElementById('mediaUploadProgress');
    const percentText = document.getElementById('mediaUploadPercent');
    const labelText = document.getElementById('mediaUploadLabel');
    const progress = status.querySelector('[role="progressbar"]');
    const value = Math.max(0, Math.min(100, Number(percent) || 0));
    if (fill) fill.style.width = `${value}%`;
    if (percentText) percentText.textContent = `${value}%`;
    if (labelText) labelText.textContent = label || 'Uploading photos…';
    if (progress) progress.setAttribute('aria-valuenow', String(value));
    if (mediaRetryState) {
      const message = document.getElementById('mediaRetryMessage');
      if (message && document.getElementById('mediaRetryNotice')?.classList.contains('show')) message.textContent = `Retrying photo upload: ${value}%`;
    }
  }

  function setMediaRetryNotice (show, message) {
    const notice = document.getElementById('mediaRetryNotice');
    if (!notice) return;
    notice.classList.toggle('show', !!show);
    if (message) document.getElementById('mediaRetryMessage').textContent = message;
  }

  async function retryPendingMedia () {
    if (!mediaRetryState) return;
    const button = document.getElementById('retryMediaBtn');
    const original = button.innerHTML;
    button.disabled = true;
    button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Uploading…';
    try {
      const response = await uploadMediaWithRetry(mediaRetryState, percent => updateMediaUploadProgress(percent, 'Retrying photo upload…'));
      const property = response.property;
      const properties = getProperties();
      const index = properties.findIndex(item => String(item.id) === String(mediaRetryState.propertyId));
      if (index >= 0) {
        properties[index].photos = property.photos || [];
        properties[index].videos = property.videos || [];
        localStorage.setItem(PROPERTIES_KEY, JSON.stringify(properties));
      }
      mediaRetryState = null;
      setMediaRetryNotice(false);
      updateMediaUploadProgress(100, 'Photos uploaded');
      toast('Photos uploaded successfully.');
    } catch (err) {
      setMediaRetryNotice(true, err.message || 'Photo upload failed again. Check your connection and retry.');
      toast('Photos could not be uploaded yet. You can retry again.');
    } finally {
      button.disabled = false;
      button.innerHTML = original;
    }
  }

  /**
   * Generates a TEMPORARY, frontend-only Property ID.
   *
   * ⚠️ IMPORTANT: This is NOT a production database ID. Once the
   * NyumbaHub backend exists, the real Property ID will be generated
   * server-side (e.g. by MongoDB's ObjectId or a dedicated sequence)
   * and returned from the `createProperty()` API call. This local
   * generator exists purely so the frontend prototype has something
   * unique, visible and copyable to show the user right now.
   */
  function generateTemporaryPropertyId () {
    const year = new Date().getFullYear();
    const existing = getProperties().length + getDrafts().length;
    const sequence = String(existing + 1).padStart(6, '0');
    return `NH-TEMP-${year}-${sequence}`;
  }

  /* ═════════════════════════════════════════════════════════════
     SUCCESS SCREEN
  ═════════════════════════════════════════════════════════════ */
  function showSuccessScreen (propertyId) {
    document.getElementById('successPropertyId').textContent = propertyId;
    document.getElementById('successOverlay').classList.add('show');
    document.body.style.overflow = 'hidden';
    window.__nyumbahubLastPublishedId = propertyId;
  }

  function bindSuccessScreen () {
    document.getElementById('copyIdBtn').addEventListener('click', () => {
      const id = document.getElementById('successPropertyId').textContent;
      copyToClipboard(id);
      toast('Property ID copied to clipboard.');
    });

    document.getElementById('viewPropertyBtn').addEventListener('click', e => {
      e.preventDefault();
      toast('This will open the live listing once it is stored in the NyumbaHub backend.');
    });

    document.getElementById('editPropertyBtn').addEventListener('click', () => {
      document.getElementById('successOverlay').classList.remove('show');
      document.body.style.overflow = '';
      goToStep(1);
    });

    document.getElementById('uploadAnotherBtn').addEventListener('click', () => {
      document.getElementById('successOverlay').classList.remove('show');
      document.body.style.overflow = '';
      resetWizard();
    });

    document.getElementById('retryMediaBtn')?.addEventListener('click', retryPendingMedia);

    const shareId = () => window.__nyumbahubLastPublishedId || document.getElementById('successPropertyId').textContent;
    // The share URL uses the temporary ID for now; once the backend
    // exists, this should build the real public listing URL instead.
    const shareUrl = () => `${window.location.origin}/property-details.html?id=${encodeURIComponent(shareId())}`;

    document.getElementById('shareCopyBtn').addEventListener('click', () => { copyToClipboard(shareUrl()); toast('Link copied.'); });
    document.getElementById('shareWaBtn').addEventListener('click', () => window.open(`https://wa.me/?text=${encodeURIComponent('Check out this property on NyumbaHub: ' + shareUrl())}`, '_blank'));
    document.getElementById('shareFbBtn').addEventListener('click', () => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl())}`, '_blank'));
    document.getElementById('shareXBtn').addEventListener('click', () => window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl())}&text=${encodeURIComponent('Check out this property on NyumbaHub')}`, '_blank'));
    document.getElementById('shareEmailBtn').addEventListener('click', () => { window.location.href = `mailto:?subject=${encodeURIComponent('Property on NyumbaHub')}&body=${encodeURIComponent(shareUrl())}`; });
  }

  function copyToClipboard (text) {
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    else fallbackCopy(text);
  }
  function fallbackCopy (text) {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch { /* ignore */ }
    document.body.removeChild(ta);
  }

  function resetWizard () {
    document.getElementById('propertyForm').reset();
    selectedType = null; selectedPurpose = null; selectedCondition = null; selectedAvailability = 'Available Now';
    selectedFeatures = new Set(); selectedAmenities = new Set(); selectedHostelGender = null; selectedHostelAmenities = new Set();
    currentDraftId = null;
    mediaRetryState = null;
    visitedAmenities = false;
    document.querySelectorAll('.selected, .on').forEach(el => el.classList.remove('selected', 'on'));
    document.querySelector('#availabilityChips .up-chip[data-val="Available Now"]')?.classList.add('selected');
    document.getElementById('mediaUploadStatus')?.classList.remove('show');
    setMediaRetryNotice(false);
    window.UploadManager.clearMedia();
    goToStep(1);
  }

  /* ═════════════════════════════════════════════════════════════
     LANDLORD PROFILE (temporary — from localStorage, not real auth)
  ═════════════════════════════════════════════════════════════ */
  function loadLandlordProfile () {
    let user;
    try { user = JSON.parse((localStorage.getItem('nyumbahub_user') || sessionStorage.getItem('nyumbahub_user')) || 'null'); } catch { user = null; }

    // Fallback demo profile so the review step never looks broken —
    // once real authentication exists, this branch goes away entirely.
    if (!user) {
      user = { name: 'Your Name', phone: 'Add your phone in Profile', email: 'Add your email in Profile', verified: false, avatar: null };
    }

    document.getElementById('reviewLandlordName').textContent = user.name || 'Your Name';
    document.getElementById('reviewLandlordContact').textContent = [user.phone, user.email].filter(Boolean).join(' · ') || 'Add your contact details in Profile';
    document.getElementById('reviewLandlordVerified').style.display = user.verified ? 'inline' : 'none';
    if (user.avatar) document.getElementById('reviewLandlordAvatar').src = user.avatar;
  }

  /* ═════════════════════════════════════════════════════════════
     QUICK DESCRIPTION — uses only details entered in this listing
  ═════════════════════════════════════════════════════════════ */
  function bindAiPlaceholders () {
    document.getElementById('aiDescBtn')?.addEventListener('click', () => {
      const data = collectFormData();
      if (!data.title || !data.county || !data.town) {
        toast('Add a title and location first, then create a quick description.');
        return;
      }

      const location = [data.area, data.town, data.county].filter(Boolean).join(', ');
      const propertyType = data.propertyType || 'Property';
      const purpose = purposeLabel(data.purpose);
      const price = priceSummary(data);
      const facts = [];
      if (Number(data.details?.bedrooms) > 0) facts.push(`${data.details.bedrooms} bedroom${Number(data.details.bedrooms) === 1 ? '' : 's'}`);
      if (Number(data.details?.bathrooms) > 0) facts.push(`${data.details.bathrooms} bathroom${Number(data.details.bathrooms) === 1 ? '' : 's'}`);
      facts.push(...selectedFeatures, ...selectedAmenities);

      const description = [
        `${data.title} is located in ${location}.`,
        `Property type: ${propertyType}. Purpose: ${purpose}.`,
        price !== 'Not set' ? `Price: ${price}.` : '',
        facts.length ? `Details include ${facts.join(', ')}.` : '',
        'Contact or book through NyumbaHub to arrange the next step.',
      ].filter(Boolean).join(' ');
      const field = document.getElementById('propDescription');
      field.value = description.slice(0, 2000);
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.focus();
      toast('Quick description added. Review it before publishing.');
    });
  }

  /* ═════════════════════════════════════════════════════════════
     VALIDATION HELPERS
  ═════════════════════════════════════════════════════════════ */
  function showFieldError (id) { document.getElementById(id)?.classList.add('error'); }
  function clearFieldError (id) { document.getElementById(id)?.classList.remove('error'); }

  /* ═════════════════════════════════════════════════════════════
     TOAST
  ═════════════════════════════════════════════════════════════ */
  function toast (msg) {
    const wrap = document.getElementById('toastWrap');
    const t = document.createElement('div');
    t.style.cssText = 'background:#081C3A;color:#fff;padding:.75rem 1.5rem;border-radius:100px;font-size:.85rem;font-weight:600;box-shadow:0 8px 32px rgba(8,28,58,.3);margin-top:.5rem;opacity:0;transform:translateY(20px);transition:opacity .3s ease,transform .3s ease;max-width:90vw;text-align:center;font-family:inherit;';
    t.textContent = msg;
    wrap.appendChild(t);
    requestAnimationFrame(() => { t.style.opacity = '1'; t.style.transform = 'translateY(0)'; });
    setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateY(20px)'; setTimeout(() => t.remove(), 300); }, 3200);
  }

  /* ═════════════════════════════════════════════════════════════
     FUTURE BACKEND INTEGRATION
     ─────────────────────────────────────────────────────────────
     Everything below is a clearly-marked stub. None of it runs today.
     When the NyumbaHub backend exists, replace the localStorage logic
     above with real calls to these functions (or inline fetch calls
     following this same shape).
  ═════════════════════════════════════════════════════════════ */

  /**
   * Creates a property on the real backend.
   * Replace the `publishProperty()` localStorage logic above with a
   * call to this once `/api/properties` exists.
   */
  async function createProperty (propertyData) {
    // const res = await fetch('/api/properties', {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    //   body: JSON.stringify(propertyData),
    // });
    // return res.json(); // expect { property: { id, ... } } with a REAL database ID
    throw new Error('createProperty() is a placeholder — no backend is connected yet.');
  }

  /**
   * Uploads the actual image/video files for a property.
   * Should read File objects from window.UploadManager.getMediaData()
   * and send them via multipart/form-data.
   */
  async function uploadPropertyMedia (propertyId, mediaFiles) {
    // const formData = new FormData();
    // mediaFiles.images.forEach(img => formData.append('images', img.file));
    // mediaFiles.videos.forEach(vid => formData.append('videos', vid.file));
    // const res = await fetch(`/api/properties/${propertyId}/media`, { method: 'POST', body: formData });
    // return res.json();
    throw new Error('uploadPropertyMedia() is a placeholder — no backend is connected yet.');
  }

  /** Updates an existing property on the backend. */
  async function updateProperty (propertyId, changes) {
    // const res = await fetch(`/api/properties/${propertyId}`, {
    //   method: 'PATCH',
    //   headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    //   body: JSON.stringify(changes),
    // });
    // return res.json();
    throw new Error('updateProperty() is a placeholder — no backend is connected yet.');
  }

  /** Deletes a property from the backend. */
  async function deleteProperty (propertyId) {
    // const res = await fetch(`/api/properties/${propertyId}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } });
    // return res.json();
    throw new Error('deleteProperty() is a placeholder — no backend is connected yet.');
  }

  /** Requests AI/manual verification of a listed property. */
  async function verifyProperty (propertyId) {
    // const res = await fetch(`/api/properties/${propertyId}/verify`, { method: 'POST', headers: { 'Authorization': `Bearer ${token}` } });
    // return res.json();
    throw new Error('verifyProperty() is a placeholder — no backend is connected yet.');
  }

  window.UploadPropertyPage = {
    toast,
    goToStep,
    collectFormData,
    // Backend stubs exposed for future wiring:
    createProperty, uploadPropertyMedia, updateProperty, deleteProperty, verifyProperty,
  };

})();
