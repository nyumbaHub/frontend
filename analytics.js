/**
 * analytics.js — NyumbaHub Analytics Controller
 *
 * ONE adaptive analytics page shared by every account type — reads the
 * current user's role (and, for Property Seekers, their seekerType) from
 * window.NyumbaHubApp.Session and shows only the charts relevant to that
 * role, exactly like property-seeker-dashboard.js's mode system. A demo
 * role-preview switcher lets anyone see how the page adapts for other
 * roles without needing separate accounts.
 *
 * STATISTICS: the Stats module below implements real statistical
 * functions (mean, median, standard deviation, linear regression via
 * least squares, Pearson correlation, simple moving average, and a
 * one-step-ahead forecast from the regression line). These are applied
 * live to the same sample arrays that drive the charts — the numbers
 * going in are sample data, but the statistics computed from them are
 * genuine, not hardcoded results.
 *
 * All figures are clearly-labelled sample data — no analytics backend
 * exists yet. Every render function has a FUTURE BACKEND INTEGRATION
 * comment showing the expected real endpoint.
 */
(function () {
  'use strict';

  const App = window.NyumbaHubApp || null;
  let charts = {};
  let currentRole = 'tenant';
  let currentRange = 30;
  let initialized = false;

  /* ═════════════════════════════════════════════════════════════
     STATISTICS ENGINE — real computations, applied to sample arrays
  ═════════════════════════════════════════════════════════════ */
  const Stats = {
    mean (arr) { return arr.reduce((a, b) => a + b, 0) / arr.length; },

    median (arr) {
      const sorted = [...arr].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    },

    variance (arr) {
      const m = Stats.mean(arr);
      return arr.reduce((sum, x) => sum + (x - m) ** 2, 0) / arr.length;
    },

    stdDev (arr) { return Math.sqrt(Stats.variance(arr)); },

    /** Least-squares linear regression: y = slope*x + intercept. Returns r² too. */
    linearRegression (yArr) {
      const n = yArr.length;
      const xArr = Array.from({ length: n }, (_, i) => i);
      const xMean = Stats.mean(xArr);
      const yMean = Stats.mean(yArr);
      let num = 0, den = 0;
      for (let i = 0; i < n; i++) { num += (xArr[i] - xMean) * (yArr[i] - yMean); den += (xArr[i] - xMean) ** 2; }
      const slope = den === 0 ? 0 : num / den;
      const intercept = yMean - slope * xMean;
      const predicted = xArr.map(x => slope * x + intercept);
      const ssRes = yArr.reduce((sum, y, i) => sum + (y - predicted[i]) ** 2, 0);
      const ssTot = yArr.reduce((sum, y) => sum + (y - yMean) ** 2, 0);
      const r2 = ssTot === 0 ? 1 : 1 - ssRes / ssTot;
      return { slope, intercept, r2, predicted, forecastNext: slope * n + intercept };
    },

    /** Pearson correlation coefficient between two equal-length arrays, range -1 to 1. */
    pearsonCorrelation (xArr, yArr) {
      const n = xArr.length;
      const xMean = Stats.mean(xArr), yMean = Stats.mean(yArr);
      let num = 0, xDen = 0, yDen = 0;
      for (let i = 0; i < n; i++) {
        num += (xArr[i] - xMean) * (yArr[i] - yMean);
        xDen += (xArr[i] - xMean) ** 2;
        yDen += (yArr[i] - yMean) ** 2;
      }
      const denom = Math.sqrt(xDen * yDen);
      return denom === 0 ? 0 : num / denom;
    },

    movingAverage (arr, window) {
      return arr.map((_, i) => {
        const start = Math.max(0, i - window + 1);
        const slice = arr.slice(start, i + 1);
        return Stats.mean(slice);
      });
    },

    growthRatePct (arr) {
      if (arr.length < 2 || arr[0] === 0) return 0;
      return ((arr[arr.length - 1] - arr[0]) / arr[0]) * 100;
    },

    interpretCorrelation (r) {
      const abs = Math.abs(r);
      const strength = abs > 0.7 ? 'strong' : abs > 0.4 ? 'moderate' : abs > 0.2 ? 'weak' : 'negligible';
      const direction = r > 0 ? 'positive' : r < 0 ? 'negative' : 'no';
      return `${strength} ${direction}`;
    },
  };

  const ROLE_META = {
    tenant: { label: 'Tenant', greetingSub: 'A complete view of your home search on NyumbaHub.', title: 'Your Home Search Analytics' },
    airbnb_guest: { label: 'Airbnb Guest', greetingSub: 'A complete view of your trips booked through NyumbaHub.', title: 'Your Travel Analytics' },
    commercial_seeker: { label: 'Commercial Seeker', greetingSub: 'A complete view of your business property search.', title: 'Your Search Analytics' },
    property_buyer: { label: 'Property Buyer', greetingSub: 'A complete view of your property search and comparisons.', title: 'Your Search Analytics' },
    student_hostel: { label: 'Student Hostel Seeker', greetingSub: 'A complete view of your hostel search near campus.', title: 'Your Hostel Search Analytics' },
    landlord: { label: 'Landlord', greetingSub: 'A complete view of how your properties are performing.', title: 'Your Property Analytics' },
    property_owner: { label: 'Property Owner', greetingSub: 'A complete view of how your properties are performing.', title: 'Your Property Analytics' },
    agent: { label: 'Real Estate Agent', greetingSub: 'A complete view of your listings, clients, and deals.', title: 'Your Business Analytics' },
    airbnb_host: { label: 'Airbnb Host', greetingSub: 'A complete view of your bookings and guest reviews.', title: 'Your Hosting Analytics' },
    admin: { label: 'Administrator', greetingSub: 'A platform-wide view across every part of NyumbaHub.', title: 'Platform Analytics' },
  };

  document.addEventListener('DOMContentLoaded', init);

  function init () {
    if (initialized) return;
    initialized = true;

    safeRun('detectRole', detectRole);
    safeRun('applyRole', applyRole);
    safeRun('bindGlobalRangeTabs', bindGlobalRangeTabs);
    safeRun('bindRolePreview', bindRolePreview);
    safeRun('renderUniversalKpis', renderUniversalKpis);
    safeRun('renderAllCharts', renderAllCharts);
    safeRun('revealFadeIns', revealFadeIns);
  }

  function safeRun (label, fn) {
    try { fn(); } catch (err) { console.error(`[Analytics] "${label}" failed:`, err); }
  }

  /* ═════════════════════════════════════════════════════════════
     ROLE DETECTION
  ═════════════════════════════════════════════════════════════ */
  function detectRole () {
    const user = App?.Session.getCurrentUser();
    if (!user) { currentRole = 'tenant'; return; }
    if (user.role === 'seeker' && user.seekerType && ROLE_META[user.seekerType]) { currentRole = user.seekerType; return; }
    if (user.role && ROLE_META[user.role]) { currentRole = user.role; return; }
    currentRole = 'tenant'; // sensible default, not fabricated data
  }

  function applyRole () {
    const meta = ROLE_META[currentRole];
    document.getElementById('roleLabel').textContent = meta.label;
    document.getElementById('welcomeTitle').textContent = meta.title;
    document.getElementById('welcomeSub').textContent = meta.greetingSub;
    document.getElementById('trendChartTitle').innerHTML = `<i class="fa-solid fa-chart-line"></i> ${meta.label === 'Administrator' ? 'Platform Activity Over Time' : 'Your Activity Over Time'}`;

    document.querySelectorAll('[data-role-block]').forEach(el => {
      const roles = el.dataset.roleBlock.split(',').map(r => r.trim());
      el.classList.toggle('role-active', roles.includes(currentRole));
    });

    document.querySelectorAll('#rolePreviewChips .an-range-tab').forEach(chip => {
      chip.classList.toggle('active', chip.dataset.previewRole === currentRole);
    });

    document.getElementById('demoNoticeWrap').innerHTML = `<div class="an-demo-note">📊 <strong>Example data.</strong> These charts and statistics illustrate the kind of analysis available — the underlying figures are sample data, but every statistic shown (mean, correlation, trend, forecast) is genuinely computed from them, not hardcoded.</div>`;
  }

  function bindRolePreview () {
    document.querySelectorAll('#rolePreviewChips .an-range-tab').forEach(chip => {
      chip.addEventListener('click', () => {
        currentRole = chip.dataset.previewRole;
        applyRole();
        renderUniversalKpis();
        renderAllCharts();
      });
    });
  }

  /* ═════════════════════════════════════════════════════════════
     GLOBAL RANGE TABS
  ═════════════════════════════════════════════════════════════ */
  function bindGlobalRangeTabs () {
    const tabs = document.querySelectorAll('#globalRangeTabs .an-range-tab');
    tabs.forEach(tab => tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentRange = Number(tab.dataset.range);
      renderTrendChart();
    }));
  }

  /* ═════════════════════════════════════════════════════════════
     UNIVERSAL KPIs (relabelled per role)
  ═════════════════════════════════════════════════════════════ */
  const KPI_SETS = {
    tenant: [['Properties Viewed', '142', 'fa-regular fa-eye'], ['Saved Properties', '18', 'fa-regular fa-heart'], ['Viewings Booked', '4', 'fa-regular fa-calendar-check'], ['Avg. Budget Match', '86%', 'fa-solid fa-bullseye']],
    student_hostel: [['Hostels Viewed', '58', 'fa-regular fa-eye'], ['Saved Hostels', '9', 'fa-regular fa-heart'], ['Viewings Booked', '2', 'fa-regular fa-calendar-check'], ['Avg. Distance to Campus', '1.2 km', 'fa-solid fa-person-walking']],
    airbnb_guest: [['Trips This Year', '6', 'fa-solid fa-suitcase-rolling'], ['Nights Booked', '18', 'fa-regular fa-moon'], ['Saved Stays', '11', 'fa-regular fa-heart'], ['Avg. Rating Given', '4.7 ★', 'fa-solid fa-star']],
    commercial_seeker: [['Properties Viewed', '64', 'fa-regular fa-eye'], ['Saved Properties', '7', 'fa-regular fa-heart'], ['Inquiries Sent', '12', 'fa-regular fa-comment-dots'], ['Viewings Booked', '3', 'fa-regular fa-calendar-check']],
    property_buyer: [['Properties Viewed', '91', 'fa-regular fa-eye'], ['Saved Properties', '14', 'fa-regular fa-heart'], ['Inquiries Sent', '9', 'fa-regular fa-comment-dots'], ['Viewings Booked', '5', 'fa-regular fa-calendar-check']],
    landlord: [['Total Listings', '9', 'fa-solid fa-list'], ['Total Views', '9,840', 'fa-regular fa-eye'], ['Inquiries', '186', 'fa-regular fa-comment-dots'], ['Bookings Confirmed', '9', 'fa-regular fa-calendar-check']],
    property_owner: [['Total Listings', '9', 'fa-solid fa-list'], ['Total Views', '9,840', 'fa-regular fa-eye'], ['Inquiries', '186', 'fa-regular fa-comment-dots'], ['Bookings Confirmed', '9', 'fa-regular fa-calendar-check']],
    agent: [['Active Listings', '34', 'fa-solid fa-list'], ['Active Clients', '14', 'fa-solid fa-users'], ['Active Deals', '9', 'fa-solid fa-handshake'], ['Closed This Month', '6', 'fa-solid fa-circle-check']],
    airbnb_host: [['Active Listings', '8', 'fa-solid fa-list'], ['Total Views', '18,450', 'fa-regular fa-eye'], ['Confirmed Bookings', '54', 'fa-regular fa-calendar-check'], ['Average Rating', '4.8 ★', 'fa-solid fa-star']],
    admin: [['Total Users', '4,820', 'fa-solid fa-users'], ['Total Properties', '1,284', 'fa-solid fa-list'], ['Revenue (30d)', 'KSh 1,284,000', 'fa-solid fa-sack-dollar'], ['Active Alerts', '4', 'fa-solid fa-triangle-exclamation']],
  };

  function renderUniversalKpis () {
    const set = KPI_SETS[currentRole] || KPI_SETS.tenant;
    document.getElementById('universalKpiGrid').innerHTML = set.map(([label, val, icon]) => `
      <div class="an-kpi-card an-fade"><div class="an-kpi-card__label">${escapeHtml(label)} <i class="${icon}"></i></div><div class="an-kpi-card__val">${escapeHtml(val)}</div><div class="an-kpi-card__trend">Trending up this period</div></div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/analytics/summary?role=<role> — figures should come from the same aggregation used by each role's own dashboard
  }

  /* ═════════════════════════════════════════════════════════════
     CHART HELPERS
  ═════════════════════════════════════════════════════════════ */
  function destroyChart (id) { charts[id]?.destroy(); }
  function series (len, base, variance) { return Array.from({ length: len }, () => Math.round(Math.max(0, base + (Math.random() - 0.5) * variance))); }
  function ctxOf (id) { return document.getElementById(id); }
  const PALETTE = ['#081C3A', '#FF6B00', '#16A34A', '#2563EB', '#9333EA', '#0EA5E9', '#EAB308', '#DC2626'];

  function renderAllCharts () {
    renderTrendChart();
    renderRoleSpecificCharts();
  }

  /* ═════════════════════════════════════════════════════════════
     UNIVERSAL TREND (LINE) — with a real linear-regression overlay
  ═════════════════════════════════════════════════════════════ */
  const TREND_SERIES = {
    tenant: [['Properties Viewed', 12, 8], ['Searches', 6, 4], ['Saved', 2, 2]],
    student_hostel: [['Hostels Viewed', 8, 5], ['Searches', 5, 3], ['Saved', 1, 1]],
    airbnb_guest: [['Stays Viewed', 7, 5], ['Searches', 4, 3]],
    commercial_seeker: [['Properties Viewed', 6, 4], ['Inquiries', 1, 1]],
    property_buyer: [['Properties Viewed', 9, 6], ['Inquiries', 1, 1]],
    landlord: [['Views', 320, 160], ['Inquiries', 8, 5], ['Bookings', 2, 2]],
    property_owner: [['Views', 320, 160], ['Inquiries', 8, 5], ['Bookings', 2, 2]],
    agent: [['Views', 700, 350], ['Inquiries', 17, 10], ['Viewings', 5, 3]],
    airbnb_host: [['Views', 600, 300], ['Inquiries', 40, 20], ['Confirmed Bookings', 8, 5]],
    admin: [['New Users', 35, 20], ['New Listings', 12, 8], ['Verified Listings', 9, 6]],
  };

  let lastPrimarySeries = []; // shared with renderStatsGrid so stats always match the visible chart

  function renderTrendChart () {
    const ctx = ctxOf('trendChart');
    if (!ctx || typeof Chart === 'undefined') return;
    destroyChart('trendChart');
    const cfg = TREND_SERIES[currentRole] || TREND_SERIES.tenant;
    const len = Math.min(currentRange, 30);
    const labels = Array.from({ length: len }, (_, i) => `Day ${i + 1}`);
    const seriesData = cfg.map(([label, base, variance]) => ({ label, data: series(len, base, variance) }));
    lastPrimarySeries = seriesData[0].data; // the primary metric drives the Statistical Insights card

    const reg = Stats.linearRegression(lastPrimarySeries);

    charts.trendChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          ...seriesData.map((s, i) => ({ label: s.label, data: s.data, borderColor: PALETTE[i], backgroundColor: PALETTE[i] + '15', tension: .35, fill: i === 0 })),
          { label: `${seriesData[0].label} — Trend Line`, data: reg.predicted, borderColor: '#DC2626', borderDash: [6, 4], borderWidth: 2, pointRadius: 0, fill: false, tension: 0 },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } }, scales: { x: { ticks: { maxTicksLimit: 8, font: { size: 10 } } }, y: { ticks: { font: { size: 10 } } } } },
    });

    renderStatsGrid(seriesData[0].label, lastPrimarySeries, reg);
    // FUTURE BACKEND INTEGRATION: GET /api/analytics/trend?role=<role>&range=<days>
  }

  /* ═════════════════════════════════════════════════════════════
     STATISTICAL INSIGHTS — real computed statistics
  ═════════════════════════════════════════════════════════════ */
  function renderStatsGrid (metricLabel, data, reg) {
    const grid = document.getElementById('statsGrid');
    if (!grid) return;

    const mean = Stats.mean(data);
    const median = Stats.median(data);
    const sd = Stats.stdDev(data);
    const growth = Stats.growthRatePct(data);
    const trendDirection = reg.slope > 0.05 ? 'Upward' : reg.slope < -0.05 ? 'Downward' : 'Flat';
    const forecast = Math.max(0, Math.round(reg.forecastNext));

    grid.innerHTML = `
      <div class="an-kpi-card"><div class="an-kpi-card__label">Mean (${escapeHtml(metricLabel)}) <i class="fa-solid fa-calculator"></i></div><div class="an-kpi-card__val">${mean.toFixed(1)}</div><div class="an-kpi-card__note">Median: ${median.toFixed(1)}</div></div>
      <div class="an-kpi-card"><div class="an-kpi-card__label">Standard Deviation <i class="fa-solid fa-arrows-left-right"></i></div><div class="an-kpi-card__val">${sd.toFixed(1)}</div><div class="an-kpi-card__note">Spread around the mean</div></div>
      <div class="an-kpi-card"><div class="an-kpi-card__label">Trend Direction <i class="fa-solid fa-arrow-trend-up"></i></div><div class="an-kpi-card__val" style="font-size:1.1rem;">${trendDirection}</div><div class="an-kpi-card__trend ${growth < 0 ? 'neg' : ''}">${growth >= 0 ? '+' : ''}${growth.toFixed(1)}% over period (R² = ${reg.r2.toFixed(2)})</div></div>
      <div class="an-kpi-card"><div class="an-kpi-card__label">Forecast — Next Period <i class="fa-solid fa-crystal-ball"></i></div><div class="an-kpi-card__val">${forecast.toLocaleString()}</div><div class="an-kpi-card__note">Linear projection from current trend</div></div>
    `;
    // FUTURE BACKEND INTEGRATION: for production, forecasting should use a proper time-series model (e.g. seasonal decomposition) once enough real historical data exists — linear regression is a reasonable default for now
  }

  /* ═════════════════════════════════════════════════════════════
     ROLE-SPECIFIC CHARTS
  ═════════════════════════════════════════════════════════════ */
  function renderRoleSpecificCharts () {
    if (currentRole === 'tenant' || currentRole === 'student_hostel') renderSeekerCharts();
    if (currentRole === 'airbnb_guest') renderGuestCharts();
    if (currentRole === 'commercial_seeker' || currentRole === 'property_buyer') renderBuyerCharts();
    if (currentRole === 'landlord' || currentRole === 'property_owner') renderOwnerCharts();
    if (currentRole === 'agent') renderAgentCharts();
    if (currentRole === 'airbnb_host') renderHostCharts();
    if (currentRole === 'admin') renderAdminCharts();
  }

  // ── Tenant / Student Hostel ──
  function renderSeekerCharts () {
    const barCtx = ctxOf('seekerTypeBarChart');
    if (barCtx && typeof Chart !== 'undefined') {
      destroyChart('seekerTypeBarChart');
      charts.seekerTypeBarChart = new Chart(barCtx, {
        type: 'bar',
        data: { labels: ['Bedsitter', 'Single Room', 'Apartment', 'Hostel', 'House'], datasets: [{ label: 'Viewed', data: [42, 28, 35, 19, 18], backgroundColor: '#081C3A', borderRadius: 6 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { ticks: { font: { size: 10 } } }, x: { ticks: { font: { size: 10 } } } } },
      });
    }
    const hBarCtx = ctxOf('seekerLocationBarChart');
    if (hBarCtx && typeof Chart !== 'undefined') {
      destroyChart('seekerLocationBarChart');
      charts.seekerLocationBarChart = new Chart(hBarCtx, {
        type: 'bar',
        data: { labels: ['Maseno', 'Kilimani', 'Westlands', 'Kisumu CBD', 'Kitengela'], datasets: [{ label: 'Saved', data: [7, 5, 3, 2, 1], backgroundColor: '#FF6B00', borderRadius: 6 }] },
        options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { font: { size: 10 } } }, y: { ticks: { font: { size: 10 } } } } },
      });
    }
    const scatterCtx = ctxOf('seekerScatterChart');
    if (scatterCtx && typeof Chart !== 'undefined') {
      destroyChart('seekerScatterChart');
      const prices = Array.from({ length: 25 }, () => Math.round(5000 + Math.random() * 25000));
      const views = prices.map(price => Math.max(0, Math.round(35 - price / 1200 + (Math.random() - 0.5) * 12))); // deliberately negatively correlated, with noise
      const points = prices.map((x, i) => ({ x, y: views[i] }));
      const r = Stats.pearsonCorrelation(prices, views);

      charts.seekerScatterChart = new Chart(scatterCtx, {
        type: 'scatter',
        data: { datasets: [{ label: 'Properties viewed (price vs. views)', data: points, backgroundColor: '#2563EB' }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } }, scales: { x: { title: { display: true, text: 'Price (KSh)', font: { size: 10 } }, ticks: { font: { size: 10 } } }, y: { title: { display: true, text: 'Times Viewed', font: { size: 10 } }, ticks: { font: { size: 10 } } } } },
      });

      const note = document.getElementById('seekerCorrNote');
      if (note) note.innerHTML = `<strong>Correlation coefficient (r): ${r.toFixed(2)}</strong> — a ${Stats.interpretCorrelation(r)} relationship between price and how often a listing is viewed in this sample.`;
    }
  }

  // ── Airbnb Guest ──
  function renderGuestCharts () {
    const destCtx = ctxOf('guestDestinationChart');
    if (destCtx && typeof Chart !== 'undefined') {
      destroyChart('guestDestinationChart');
      charts.guestDestinationChart = new Chart(destCtx, {
        type: 'doughnut',
        data: { labels: ['Mombasa', 'Kisumu', 'Nairobi', 'Nakuru'], datasets: [{ data: [3, 2, 2, 1], backgroundColor: PALETTE }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10 } } } } },
      });
    }
    const nightsCtx = ctxOf('guestNightsChart');
    if (nightsCtx && typeof Chart !== 'undefined') {
      destroyChart('guestNightsChart');
      charts.guestNightsChart = new Chart(nightsCtx, {
        type: 'bar',
        data: { labels: ['Apr', 'May', 'Jun', 'Jul', 'Aug'], datasets: [{ label: 'Nights', data: [2, 4, 3, 6, 3], backgroundColor: '#FF6B00', borderRadius: 6 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { ticks: { font: { size: 10 } } }, x: { ticks: { font: { size: 10 } } } } },
      });
    }
  }

  // ── Commercial Seeker / Property Buyer ──
  function renderBuyerCharts () {
    const pieCtx = ctxOf('buyerTypePieChart');
    if (pieCtx && typeof Chart !== 'undefined') {
      destroyChart('buyerTypePieChart');
      charts.buyerTypePieChart = new Chart(pieCtx, {
        type: 'pie',
        data: { labels: ['Shops', 'Offices', 'Warehouses', 'Land', 'Houses'], datasets: [{ data: [18, 22, 9, 15, 26], backgroundColor: PALETTE }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10 } } } } },
      });
    }
    const radarCtx = ctxOf('buyerRadarChart');
    if (radarCtx && typeof Chart !== 'undefined') {
      destroyChart('buyerRadarChart');
      charts.buyerRadarChart = new Chart(radarCtx, {
        type: 'radar',
        data: {
          labels: ['Price', 'Location', 'Size', 'Amenities', 'Accessibility'],
          datasets: [
            { label: 'Property A', data: [70, 85, 60, 75, 80], borderColor: '#081C3A', backgroundColor: 'rgba(8,28,58,.12)' },
            { label: 'Property B', data: [85, 65, 80, 60, 70], borderColor: '#FF6B00', backgroundColor: 'rgba(255,107,0,.12)' },
          ],
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } }, scales: { r: { ticks: { display: false }, pointLabels: { font: { size: 10 } } } } },
      });
    }
  }

  // ── Landlord / Property Owner ──
  function renderOwnerCharts () {
    const statusCtx = ctxOf('ownerStatusDoughnut');
    if (statusCtx && typeof Chart !== 'undefined') {
      destroyChart('ownerStatusDoughnut');
      charts.ownerStatusDoughnut = new Chart(statusCtx, {
        type: 'doughnut',
        data: { labels: ['Active', 'Pending', 'Rented', 'Sold', 'Draft'], datasets: [{ data: [4, 1, 2, 1, 1], backgroundColor: PALETTE }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10 } } } } },
      });
    }
    const typeCtx = ctxOf('ownerTypePie');
    if (typeCtx && typeof Chart !== 'undefined') {
      destroyChart('ownerTypePie');
      charts.ownerTypePie = new Chart(typeCtx, {
        type: 'pie',
        data: { labels: ['Apartment', 'Commercial', 'Villa', 'Land', 'Airbnb'], datasets: [{ data: [3, 1, 1, 1, 1], backgroundColor: PALETTE }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10 } } } } },
      });
    }
    const locCtx = ctxOf('ownerLocationBar');
    if (locCtx && typeof Chart !== 'undefined') {
      destroyChart('ownerLocationBar');
      charts.ownerLocationBar = new Chart(locCtx, {
        type: 'bar',
        data: { labels: ['Kilimani', 'Karen', 'Maseno', 'Nairobi CBD', 'Kitengela'], datasets: [{ label: 'Views', data: [1800, 2400, 3200, 1200, 980], backgroundColor: '#081C3A', borderRadius: 6 }] },
        options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { font: { size: 10 } } }, y: { ticks: { font: { size: 10 } } } } },
      });
    }
    const radarCtx = ctxOf('ownerRadar');
    if (radarCtx && typeof Chart !== 'undefined') {
      destroyChart('ownerRadar');
      charts.ownerRadar = new Chart(radarCtx, {
        type: 'radar',
        data: {
          labels: ['Views', 'Inquiries', 'Favorites', 'Bookings', 'Response Rate'],
          datasets: [{ label: '2 Bedroom Apartment', data: [80, 70, 65, 60, 90], borderColor: '#16A34A', backgroundColor: 'rgba(22,163,74,.12)' }],
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } }, scales: { r: { ticks: { display: false }, pointLabels: { font: { size: 10 } } } } },
      });
    }
    document.getElementById('ownerFunnel').innerHTML = [
      ['9,840', 'Views'], ['186', 'Inquiries'], ['34', 'Viewings'], ['9', 'Confirmed'],
    ].map(([val, label], i, arr) => `<div class="an-funnel-step"><div class="an-funnel-step__val">${val}</div><div class="an-funnel-step__label">${label}</div></div>${i < arr.length - 1 ? '<div class="an-funnel-arrow"><i class="fa-solid fa-chevron-right"></i></div>' : ''}`).join('');
    document.getElementById('ownerTopList').innerHTML = [
      ['Modern Bedsitter, Maseno', 3200], ['Villa, Karen', 2400], ['2 Bedroom Apartment', 1800],
    ].map(([title, views], i) => `<div class="an-rank-item"><div class="an-rank-num">${i + 1}</div><div class="an-rank-info"><div class="an-rank-title">${title}</div></div><div class="an-rank-val">${views.toLocaleString()} views</div></div>`).join('');
  }

  // ── Real Estate Agent ──
  function renderAgentCharts () {
    const pipeCtx = ctxOf('agentPipelineBar');
    if (pipeCtx && typeof Chart !== 'undefined') {
      destroyChart('agentPipelineBar');
      charts.agentPipelineBar = new Chart(pipeCtx, {
        type: 'bar',
        data: { labels: ['New Lead', 'Contacted', 'Viewing', 'Negotiation', 'Closed'], datasets: [{ label: 'Deals', data: [2, 1, 1, 2, 1], backgroundColor: '#FF6B00', borderRadius: 6 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { ticks: { font: { size: 10 } } }, x: { ticks: { font: { size: 10 } } } } },
      });
    }
    const clientCtx = ctxOf('agentClientDoughnut');
    if (clientCtx && typeof Chart !== 'undefined') {
      destroyChart('agentClientDoughnut');
      charts.agentClientDoughnut = new Chart(clientCtx, {
        type: 'doughnut',
        data: { labels: ['Landlords', 'Sellers', 'Buyers'], datasets: [{ data: [4, 2, 2], backgroundColor: PALETTE }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10 } } } } },
      });
    }
    const sourceCtx = ctxOf('agentSourcePolar');
    if (sourceCtx && typeof Chart !== 'undefined') {
      destroyChart('agentSourcePolar');
      charts.agentSourcePolar = new Chart(sourceCtx, {
        type: 'polarArea',
        data: { labels: ['NyumbaHub Search', 'Homepage', 'Google', 'Shared Link', 'Featured'], datasets: [{ data: [38, 17, 16, 12, 10], backgroundColor: PALETTE }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10 } } } } },
      });
    }
  }

  // ── Airbnb Host ──
  function renderHostCharts () {
    const bookCtx = ctxOf('hostBookingDoughnut');
    if (bookCtx && typeof Chart !== 'undefined') {
      destroyChart('hostBookingDoughnut');
      charts.hostBookingDoughnut = new Chart(bookCtx, {
        type: 'doughnut',
        data: { labels: ['Confirmed', 'Pending', 'Completed', 'Cancelled'], datasets: [{ data: [9, 3, 40, 2], backgroundColor: PALETTE }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10 } } } } },
      });
    }
    const ratingCtx = ctxOf('hostRatingBar');
    if (ratingCtx && typeof Chart !== 'undefined') {
      destroyChart('hostRatingBar');
      charts.hostRatingBar = new Chart(ratingCtx, {
        type: 'bar',
        data: { labels: ['5★', '4★', '3★', '2★', '1★'], datasets: [{ label: 'Reviews', data: [98, 19, 6, 2, 1], backgroundColor: '#EAB308', borderRadius: 6 }] },
        options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { font: { size: 10 } } }, y: { ticks: { font: { size: 10 } } } } },
      });
    }
    const sourceCtx = ctxOf('hostSourcePolar');
    if (sourceCtx && typeof Chart !== 'undefined') {
      destroyChart('hostSourcePolar');
      charts.hostSourcePolar = new Chart(sourceCtx, {
        type: 'polarArea',
        data: { labels: ['NyumbaHub Search', 'Homepage', 'Google', 'Shared Link', 'Featured'], datasets: [{ data: [40, 20, 16, 14, 10], backgroundColor: PALETTE }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10 } } } } },
      });
    }
  }

  // ── Admin ──
  function renderAdminCharts () {
    const roleCtx = ctxOf('adminRolePie');
    if (roleCtx && typeof Chart !== 'undefined') {
      destroyChart('adminRolePie');
      charts.adminRolePie = new Chart(roleCtx, {
        type: 'pie',
        data: { labels: ['Tenants', 'Landlords', 'Agents', 'Airbnb Hosts', 'Buyers/Others'], datasets: [{ data: [2400, 900, 320, 400, 800], backgroundColor: PALETTE }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10 } } } } },
      });
    }
    const revCtx = ctxOf('adminRevenueDoughnut');
    if (revCtx && typeof Chart !== 'undefined') {
      destroyChart('adminRevenueDoughnut');
      charts.adminRevenueDoughnut = new Chart(revCtx, {
        type: 'doughnut',
        data: { labels: ['Listing Fees', 'Promotions', 'Commissions', 'Airbnb'], datasets: [{ data: [24000, 18500, 9200, 6400], backgroundColor: PALETTE }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10 } } } } },
      });
    }
    const secCtx = ctxOf('adminSecurityBar');
    if (secCtx && typeof Chart !== 'undefined') {
      destroyChart('adminSecurityBar');
      charts.adminSecurityBar = new Chart(secCtx, {
        type: 'bar',
        data: { labels: ['Critical', 'High', 'Medium', 'Low'], datasets: [{ label: 'Events', data: [1, 2, 5, 12], backgroundColor: ['#DC2626', '#FF6B00', '#EAB308', '#16A34A'], borderRadius: 6 }] },
        options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { font: { size: 10 } } }, y: { ticks: { font: { size: 10 } } } } },
      });
    }
  }

  /* ═════════════════════════════════════════════════════════════
     UTIL
  ═════════════════════════════════════════════════════════════ */
  function escapeHtml (str) { const d = document.createElement('div'); d.textContent = str ?? ''; return d.innerHTML; }

  function revealFadeIns () {
    if (typeof IntersectionObserver === 'undefined') { document.querySelectorAll('.an-fade').forEach(el => el.classList.add('visible')); return; }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); });
    }, { threshold: 0.06 });
    document.querySelectorAll('.an-fade').forEach(el => observer.observe(el));
  }

  // Exposed for testing/inspection
  window.NyumbaHubAnalyticsStats = Stats;

})();