/**
 * pricing.js — NyumbaHub Pricing Page Controller
 *
 * Pricing models handled on pages/pricing.html:
 *   • Airbnb hosts   — free listing, 12% commission on gross booking value (host keeps 88%)
 *   • Residential & commercial — free listing, 10% of first month's rent (landlord/owner keeps 90%)
 *   • Student hostels — free listing, 10% of one month's rent (not the semester; deposits are not commissioned)
 *   • Optional paid plans, add-ons, promotions, and services only where listed
 *
 * Responsibilities:
 *   1. Single source of truth for the commission rates + payout helpers
 *   2. Highlight the signed-in user's current plan / model
 *   3. Track plan-selection clicks and key section views (analytics)
 *   4. Offset in-page anchors for the fixed navbar
 *
 * Exposes: window.PricingPage
 */
(function () {
  'use strict';

  /* ── Config ───────────────────────────────────────────── */
  const API_BASE  = window.NYUMBAHUB_API_BASE || '/api';
  const TOKEN_KEY = 'nyumbahub_token';
  const NAV_OFFSET = 80; // fixed navbar height + breathing room

  /** Commission rates — change here and every helper updates. */
  const COMMISSION = Object.freeze({
    airbnb:       0.12,  // 12% of gross booking value
    residential:  0.10,  // 10% of first month's rent
    commercial:   0.10,  // 10% of first month's rent
    student:      0.10,  // 10% of one month's rent; refundable deposits excluded
    sale:         0.024, // 2.4% of gross purchase price
  });

  let currentPlan = null;

  /* ── Helpers ──────────────────────────────────────────── */
  function getToken () {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  }

  function toAmount (value) {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function formatKES (amount) {
    return 'KES ' + toAmount(amount).toLocaleString('en-KE');
  }

  function parseCta (link) {
    try {
      const url = new URL(link.getAttribute('href'), location.href);
      return {
        plan:  url.searchParams.get('plan'),
        role:  url.searchParams.get('role'),
        addon: url.searchParams.get('addon'),
        boost: url.searchParams.get('boost'),
        trial: url.searchParams.get('trial'),
      };
    } catch {
      return {};
    }
  }

  /* ── Commission calculators ── */
  function calcAirbnbCommission (bookingValue) {
    const value        = toAmount(bookingValue);
    const rate         = COMMISSION.airbnb;
    const commission   = Math.round(value * rate);
    const hostReceives = value - commission;
    return { bookingValue: value, commission, hostReceives, rate };
  }

  function calcMonthlyRentCommission (monthlyRent, category = 'residential') {
    const rent = toAmount(monthlyRent);
    const rate = COMMISSION[category];
    if (rate == null || category === 'airbnb' || category === 'sale') {
      throw new Error('Choose residential, commercial, or student accommodation.');
    }
    const commission = Math.round(rent * rate);
    return { monthlyRent: rent, commission, ownerKeeps: rent - commission, rate, depositCommission: 0 };
  }

  /* ── Billing status → current plan ────────────────────── */
  async function loadBillingStatus () {
    const token = getToken();
    if (!token) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);

    try {
      const res = await fetch(`${API_BASE}/billing/status`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const data = await res.json();
      currentPlan = data.currentPlan || null;
      window.__currentPlan = currentPlan;
      return currentPlan;
    } catch (err) {
      console.warn('[PricingPage] Could not load billing status:', err.message);
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function highlightCurrentPlan () {
    if (!currentPlan) return;

    document.querySelectorAll('.pr-card__cta, .pr-agency__cta, .pr-model-cta a, .promo-banner a.btn').forEach(link => {
      const { plan } = parseCta(link);
      if (!plan || plan !== currentPlan) return;

      if (!link.dataset.originalText) link.dataset.originalText = link.textContent.trim();
      link.textContent = 'Current Plan';
      link.setAttribute('aria-disabled', 'true');
      link.style.pointerEvents = 'none';
      link.style.background = 'var(--green)';
      link.style.color = '#fff';

      const card = link.closest('.pr-card, .pr-agency');
      if (card) {
        card.style.borderColor = 'var(--green)';
        card.style.boxShadow = '0 8px 32px rgba(22,163,74,.18)';
      }
    });
  }

  /* ── Analytics ────────────────────────────────────────── */
  function pingAnalytics (event, meta) {
    try {
      const token = getToken();
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      fetch(`${API_BASE}/analytics/track`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ event, meta, page: 'pricing' }),
        keepalive: true,
      }).catch(() => {});
    } catch { /* silent */ }
  }

  function bindPlanClicks () {
    const selector = [
      '.pr-card__cta',
      '.pr-agency__cta',
      '.pr-model-cta a',
      '.promo-banner a.btn',
      '.pr-addon-card a',
      '.tier-card__cta',
      '.btn-hero-navy[href*="trial"]',
    ].join(',');

    document.querySelectorAll(selector).forEach(link => {
      link.addEventListener('click', () => {
        const meta = parseCta(link);
        if (!meta.plan && !meta.role && !meta.addon && !meta.boost && !meta.trial) return;

        // Tag which commission model (if any) was chosen
        if (meta.plan === 'commission') meta.model = 'airbnb_12_percent';
        if (meta.plan === 'residential-commission') meta.model = 'residential_first_month_rent_10_percent';
        if (meta.plan === 'commercial-commission') meta.model = 'commercial_first_month_rent_10_percent';
        if (meta.plan === 'student-hostel-commission') meta.model = 'student_one_month_rent_10_percent';

        pingAnalytics('plan_selected', meta);
      });
    });
  }

  function trackSectionViews () {
    if (!('IntersectionObserver' in window)) return;

    const sections = {
      hostels:       'student_commission_viewed',
      airbnbPricing: 'airbnb_commission_viewed',
    };

    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        pingAnalytics(sections[entry.target.id], {});
        io.unobserve(entry.target);
      });
    }, { threshold: 0.35 });

    Object.keys(sections).forEach(id => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
  }

  /* ── Anchor offset for the fixed navbar ───────────────── */
  function offsetAnchors () {
    document.querySelectorAll('section[id]').forEach(sec => {
      sec.style.scrollMarginTop = NAV_OFFSET + 'px';
    });
  }

  /* ── Init ─────────────────────────────────────────────── */
  async function init () {
    offsetAnchors();
    bindPlanClicks();
    trackSectionViews();
    await loadBillingStatus();
    highlightCurrentPlan();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /* ── Public API ───────────────────────────────────────── */
  window.PricingPage = {
    COMMISSION,
    calcAirbnbCommission,
    calcMonthlyRentCommission,
    formatKES,
    getCurrentPlan: () => currentPlan,
    refreshBillingStatus: async function () {
      await loadBillingStatus();
      highlightCurrentPlan();
      return currentPlan;
    },
  };

})();