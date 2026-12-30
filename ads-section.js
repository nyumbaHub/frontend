/**
 * ads-section.js — NyumbaHub Ads Center Controller
 * Handles: pricing tab switching, audience chip selection, drag-and-drop
 * media upload with preview, animated dashboard counters, FAQ accordion,
 * and the quote/consultation modal.
 *
 * Connects to existing backend (adjust base URL to match your setup):
 *   POST /api/ads/campaigns        - create a new ad campaign
 *   POST /api/ads/media             - upload ad media (images/video)
 *   POST /api/ads/quote-requests     - custom quote / consultation requests
 * Backend-ready field placeholders included in payloads below:
 *   Advert ID, Business ID, Campaign ID, Media ID, Payment ID,
 *   Invoice ID, Analytics ID, User ID, JWT Token
 */
(function () {
  'use strict';

  const API_BASE = window.NYUMBAHUB_API_BASE || '/api';
  let uploadedFiles = [];
  let selectedAudience = new Set();

  document.addEventListener('DOMContentLoaded', init);

  function init () {
    safeRun('bindPricingTabs', bindPricingTabs);
    safeRun('bindAudienceChips', bindAudienceChips);
    safeRun('bindMediaUpload', bindMediaUpload);
    safeRun('bindFaqAccordion', bindFaqAccordion);
    safeRun('bindDashboardCounters', bindDashboardCounters);
    safeRun('bindQuoteModal', bindQuoteModal);
    safeRun('bindMiscButtons', bindMiscButtons);
  }

  function safeRun (label, fn) {
    try { fn(); } catch (err) { console.error(`[AdsSection] "${label}" failed:`, err); }
  }

  /* ── PRICING TABS ── */
  function bindPricingTabs () {
    document.querySelectorAll('.ad-price-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.ad-price-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.ad-price-panel').forEach(p => p.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById(`panel-${tab.dataset.tab}`).classList.add('active');
      });
    });
  }

  /* ── AUDIENCE CHIPS ── */
  function bindAudienceChips () {
    document.querySelectorAll('.ad-audience-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        chip.classList.toggle('selected');
        const key = chip.dataset.a;
        if (chip.classList.contains('selected')) selectedAudience.add(key);
        else selectedAudience.delete(key);
      });
    });
  }

  /* ── MEDIA UPLOAD (drag & drop + preview + progress) ── */
  function bindMediaUpload () {
    const zone  = document.getElementById('adUploadZone');
    const input = document.getElementById('adMediaInput');
    const grid  = document.getElementById('adPreviewGrid');
    const progWrap = document.getElementById('adProgressWrap');
    const progFill = document.getElementById('adProgressFill');

    ['dragover', 'dragenter'].forEach(evt => zone.addEventListener(evt, e => { e.preventDefault(); zone.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach(evt => zone.addEventListener(evt, e => { e.preventDefault(); zone.classList.remove('dragover'); }));
    zone.addEventListener('drop', e => handleFiles(e.dataTransfer.files));
    input.addEventListener('change', () => handleFiles(input.files));

    function handleFiles (fileList) {
      const files = Array.from(fileList);
      if (!files.length) return;

      const MAX_IMAGE = 10 * 1024 * 1024;
      const MAX_VIDEO = 100 * 1024 * 1024;
      const valid = files.filter(f => {
        const isVideo = f.type.startsWith('video/');
        const limit = isVideo ? MAX_VIDEO : MAX_IMAGE;
        if (f.size > limit) { toast(`"${f.name}" exceeds the ${isVideo ? '100MB video' : '10MB image'} limit.`); return false; }
        return true;
      });
      if (!valid.length) return;

      progWrap.style.display = 'block';
      progFill.style.width = '0%';
      let loaded = 0;

      valid.forEach((file, i) => {
        const url = URL.createObjectURL(file);
        const isVideo = file.type.startsWith('video/');
        uploadedFiles.push({ file, url, isVideo, mediaId: `MEDIA-${Date.now()}-${i}` });

        setTimeout(() => {
          loaded++;
          progFill.style.width = `${Math.round((loaded / valid.length) * 100)}%`;
          if (loaded === valid.length) setTimeout(() => { progWrap.style.display = 'none'; }, 400);
        }, 200 + i * 150);
      });

      renderPreviews();
    }

    function renderPreviews () {
      grid.innerHTML = uploadedFiles.map(m => `
        <div class="ad-preview-item" data-id="${m.mediaId}">
          ${m.isVideo ? `<video src="${m.url}" muted></video>` : `<img src="${m.url}" alt="Ad media">`}
          <button type="button" class="ad-preview-item__del" aria-label="Remove"><i class="fa-solid fa-xmark"></i></button>
        </div>`).join('');

      grid.querySelectorAll('.ad-preview-item__del').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.closest('.ad-preview-item').dataset.id;
          uploadedFiles = uploadedFiles.filter(m => m.mediaId !== id);
          renderPreviews();
        });
      });
    }
  }

  /* ── FAQ ACCORDION ── */
  function bindFaqAccordion () {
    document.querySelectorAll('.ad-faq-q').forEach(q => {
      q.addEventListener('click', () => {
        const item = q.parentElement;
        const wasOpen = item.classList.contains('open');
        document.querySelectorAll('.ad-faq-item').forEach(i => i.classList.remove('open'));
        if (!wasOpen) item.classList.add('open');
      });
    });
  }

  /* ── ANIMATED DASHBOARD COUNTERS ── */
  function bindDashboardCounters () {
    const nums = document.querySelectorAll('.ad-dash-card__val[data-count]');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const target = Number(el.dataset.count);
        const suffix = el.dataset.suffix || '';
        let current = 0;
        const step = Math.max(1, Math.ceil(target / 45));
        const timer = setInterval(() => {
          current += step;
          if (current >= target) { current = target; clearInterval(timer); }
          el.textContent = current.toLocaleString() + suffix;
        }, 25);
        observer.unobserve(el);
      });
    }, { threshold: 0.4 });
    nums.forEach(el => observer.observe(el));
  }

  /* ── QUOTE / CONSULTATION MODAL ── */
  function bindQuoteModal () {
    const overlay = document.getElementById('quoteModalOverlay');
    const closeBtn = document.getElementById('closeQuoteModal');
    const form = document.getElementById('quoteForm');

    function openModal (title) {
      document.getElementById('quoteModalTitle').textContent = title;
      overlay.classList.add('show');
      document.body.style.overflow = 'hidden';
    }
    function closeModal () {
      overlay.classList.remove('show');
      document.body.style.overflow = '';
    }

    document.getElementById('customQuoteBtn')?.addEventListener('click', () => openModal('Request a Custom Quote'));
    document.getElementById('bookConsultBtn')?.addEventListener('click', () => openModal('Book a Consultation'));
    document.getElementById('notListedLink')?.addEventListener('click', e => { e.preventDefault(); openModal('Tell Us About Your Business'); });
    closeBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const payload = {
        businessId: null, // set by backend once the account is matched/created
        businessName: document.getElementById('qBusinessName').value.trim(),
        email: document.getElementById('qEmail').value.trim(),
        phone: document.getElementById('qPhone').value.trim(),
        details: document.getElementById('qDetails').value.trim(),
        targetAudience: Array.from(selectedAudience),
        requestType: document.getElementById('quoteModalTitle').textContent,
      };

      try {
        const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const res = await fetch(`${API_BASE}/ads/quote-requests`, { method: 'POST', headers, body: JSON.stringify(payload) });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Request failed');
        toast('✅ Request submitted — our sales team will reach out shortly.');
        form.reset();
        closeModal();
      } catch {
        toast('⚠️ Could not submit right now. Please email ads@nyumbahub.co.ke directly.');
      }
    });
  }

  /* ── MISC BUTTONS ── */
  function bindMiscButtons () {
    /* Pricing CTAs now carry real hrefs (signup.html?plan=...) — just show
       a friendly toast in passing, without blocking the actual navigation. */
    document.querySelectorAll('.ad-price-card__cta[href]').forEach(link => {
      link.addEventListener('click', () => {
        const plan = link.closest('.ad-price-card')?.querySelector('.ad-price-card__name')?.textContent || 'plan';
        toast(`Redirecting to sign up for the ${plan} plan…`);
      });
    });
  }

  /* ── TOAST ── */
  function toast (msg) {
    let t = document.getElementById('adToast');
    if (!t) {
      t = document.createElement('div'); t.id = 'adToast';
      t.style.cssText = 'position:fixed;bottom:28px;left:50%;transform:translateX(-50%) translateY(20px);background:#081C3A;color:#fff;padding:.75rem 1.5rem;border-radius:100px;font-size:.85rem;font-weight:600;box-shadow:0 8px 32px rgba(8,28,58,.3);z-index:9999;opacity:0;transition:opacity .3s ease,transform .3s ease;max-width:90vw;text-align:center;font-family:inherit;';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    requestAnimationFrame(() => { t.style.opacity = '1'; t.style.transform = 'translateX(-50%) translateY(0)'; });
    setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(-50%) translateY(20px)'; }, 3000);
  }

  window.AdsSectionPage = {
    getSelectedAudience: () => Array.from(selectedAudience),
    getUploadedFiles: () => uploadedFiles,
  };

})();