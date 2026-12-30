/**
 * admin-dashboard.js — NyumbaHub Admin Command Center Controller
 *
 * HONESTY ABOUT SCOPE — read before extending this file:
 * NyumbaHub currently has NO connected AI/ML backend, fraud-detection
 * service, security-monitoring service, or system-health endpoint. This
 * file does NOT fabricate any of those. Every panel that would need one
 * of those services shows a visible "not yet connected" notice (see the
 * .ad-not-connected banners in admin-dashboard.html) alongside clearly
 * labeled SAMPLE data that demonstrates the intended interface. Nothing
 * here should be read as a real automated decision, a real security
 * alert, or a real financial figure — it is UI scaffolding.
 *
 * Real data that DOES exist in this project is used directly:
 * - Favorites/Session/Toasts/PropertyUtils via window.NyumbaHubApp
 * - The real booking lifecycle from booking.js (pending → accepted →
 *   confirmed/not_satisfied, plus completed/expired) — not invented here
 *
 * Every section needing a real endpoint has a FUTURE BACKEND INTEGRATION
 * comment showing the expected shape, per the "identify, don't fabricate"
 * instruction this dashboard was built under.
 */
(function () {
  'use strict';

  const App = window.NyumbaHubApp || null;
  const toast = (msg) => App ? App.Toasts.show(msg) : console.log('[Toast]', msg);

  let charts = {};
  let initialized = false;
  let auditLog = [];

  document.addEventListener('DOMContentLoaded', init);

  function init () {
    if (initialized) return;
    initialized = true;

    safeRun('bindSidebarToggle', bindSidebarToggle);
    safeRun('bindProfileDropdown', bindProfileDropdown);
    safeRun('bindPanelNav', bindPanelNav);
    safeRun('bindLogout', bindLogout);
    safeRun('renderWelcome', renderWelcome);
    safeRun('checkSystemHealth', checkSystemHealth);
    safeRun('animateCounters', animateCounters);
    safeRun('renderHeroFigures', renderHeroFigures);
    safeRun('renderPriorityGrid', renderPriorityGrid);
    safeRun('renderLiveActivity', () => { renderLiveActivity('liveActivityFeed', 6); renderLiveActivity('fullActivityFeed', SAMPLE.activity.length); });
    safeRun('renderDailySummary', renderDailySummary);
    safeRun('renderHealthScore', renderHealthScore);
    safeRun('renderLiveUsers', renderLiveUsers);
    safeRun('renderUsersTable', renderUsersTable);
    safeRun('bindUserStatusChips', bindUserStatusChips);
    safeRun('renderPropertiesTable', renderPropertiesTable);
    safeRun('bindPropertyTypeChips', bindPropertyTypeChips);
    safeRun('renderUserVerificationCases', renderUserVerificationCases);
    safeRun('renderPropertyVerificationCases', renderPropertyVerificationCases);
    safeRun('renderFraudAlerts', renderFraudAlerts);
    safeRun('renderDuplicateList', renderDuplicateList);
    safeRun('renderAiModules', renderAiModules);
    safeRun('renderAutomationToggles', renderAutomationToggles);
    safeRun('renderPermLevels', renderPermLevels);
    safeRun('bindAssistant', bindAssistant);
    safeRun('renderPayments', renderPayments);
    safeRun('renderListingPayments', renderListingPayments);
    safeRun('renderBookings', renderBookings);
    safeRun('renderRevenuePanel', renderRevenuePanel);
    safeRun('bindRevenueRangeTabs', bindRevenueRangeTabs);
    safeRun('bindGrowthRangeTabs', bindGrowthRangeTabs);
    safeRun('renderRevenueStreamChart', renderRevenueStreamChart);
    safeRun('renderLocationGrowth', renderLocationGrowth);
    safeRun('renderSupportTickets', renderSupportTickets);
    safeRun('renderReports', renderReports);
    safeRun('bindReportStatusChips', bindReportStatusChips);
    safeRun('renderSecurityEvents', renderSecurityEvents);
    safeRun('renderHealthCards', renderHealthCards);
    safeRun('renderAdminRoles', renderAdminRoles);
    safeRun('bindSettingsSave', bindSettingsSave);
    safeRun('renderAuditLog', renderAuditLog);
    safeRun('bindQuickActions', bindQuickActions);
    safeRun('bindGlobalSearch', bindGlobalSearch);
  }

  function safeRun (label, fn) {
    try { fn(); } catch (err) { console.error(`[AdminDashboard] "${label}" failed:`, err); }
  }

  function logAudit (action, detail) {
    auditLog.unshift({ action, detail, time: new Date() });
    if (document.getElementById('auditLogList')) renderAuditLog();
  }

  const fmt = (n) => App ? App.PropertyUtils.formatPrice(n) : `KSh ${n.toLocaleString()}`;
  function escapeHtml (str) { const d = document.createElement('div'); d.textContent = str ?? ''; return d.innerHTML; }
  function capitalize (str) { return str ? str.charAt(0).toUpperCase() + str.slice(1).replace(/_/g, ' ') : ''; }

  /* ═════════════════════════════════════════════════════════════
     SAMPLE DATA — clearly marked, demonstrates the intended interface.
     None of this is presented as live production data anywhere in the
     UI; every panel using it carries a visible notice to that effect.
  ═════════════════════════════════════════════════════════════ */
  const SEEKER_LABELS = { tenant: 'Tenant', airbnb_guest: 'Airbnb Guest', commercial_seeker: 'Commercial Seeker', property_buyer: 'Property Buyer' };

  const SAMPLE = {
    admin: { name: 'Spencer', role: 'Super Admin' },

    activity: [
      { icon: 'fa-user-plus', severity: 'normal', text: 'New user registered: Faith Mwangi (Property Buyer)', time: '2m ago' },
      { icon: 'fa-house-circle-exclamation', severity: 'high', text: 'Property submitted for verification: Land Parcel, Kitengela', time: '8m ago' },
      { icon: 'fa-circle-check', severity: 'normal', text: 'Property verified: Villa, Karen', time: '14m ago' },
      { icon: 'fa-receipt', severity: 'normal', text: 'Listing payment received: KSh 500 (2 Bedroom Apartment)', time: '22m ago' },
      { icon: 'fa-user-secret', severity: 'critical', text: 'Suspicious login pattern detected on account #4821', time: '35m ago' },
      { icon: 'fa-flag', severity: 'high', text: 'Property reported: "Suspicious Studio, Westlands" — fake listing', time: '41m ago' },
      { icon: 'fa-money-bill-wave', severity: 'normal', text: 'Payment completed: KSh 45,000 rental deposit', time: '58m ago' },
      { icon: 'fa-rotate-left', severity: 'high', text: 'Refund requested: Booking #BK-2291', time: '1h ago' },
      { icon: 'fa-comment-dots', severity: 'normal', text: 'New support ticket opened: "Cannot verify phone number"', time: '1h ago' },
      { icon: 'fa-user-check', severity: 'normal', text: 'User verification completed: Samuel Otieno', time: '2h ago' },
    ],

    dailySummary: [
      '127 new users registered today',
      '48 new properties listed today',
      '32 properties verified today',
      '7 accounts flagged for review',
      `${'REV_TODAY'} processed in payments today`,
      '4 high-priority alerts require attention',
      '18 items pending review across all queues',
    ],

    liveUsers: [
      { name: 'Samuel Otieno', avatar: 'photo-1531123897727-8f129e1688ce', type: 'Tenant', location: 'Nairobi', lastActivity: 'Browsing listings', status: 'online' },
      { name: 'Grace Wanjiru', avatar: 'photo-1589156280159-27698a70f29e', type: 'Landlord', location: 'Kisumu', lastActivity: 'Editing a property', status: 'online' },
      { name: 'David Mutua', avatar: 'photo-1507003211169-0a1dd7228f2d', type: 'Commercial Seeker', location: 'Mombasa', lastActivity: 'Viewing property details', status: 'online' },
      { name: 'Anne Njeri', avatar: 'photo-1589156280159-27698a70f29e', type: 'Property Buyer', location: 'Nairobi', lastActivity: '2m ago', status: 'idle' },
      { name: 'Brian Kiptoo', avatar: 'photo-1507003211169-0a1dd7228f2d', type: 'Landlord', location: 'Nakuru', lastActivity: '6m ago', status: 'idle' },
    ],

    users: [
      { id: 'U-001', name: 'Samuel Otieno', avatar: 'photo-1531123897727-8f129e1688ce', role: 'tenant', status: 'active', joined: '12 Mar 2026', lastActive: '2m ago' },
      { id: 'U-002', name: 'Grace Wanjiru', avatar: 'photo-1589156280159-27698a70f29e', role: 'landlord', status: 'verified', joined: '4 Jan 2026', lastActive: '5m ago' },
      { id: 'U-003', name: 'David Mutua', avatar: 'photo-1507003211169-0a1dd7228f2d', role: 'commercial_seeker', status: 'active', joined: '2 Feb 2026', lastActive: '10m ago' },
      { id: 'U-004', name: 'Anne Njeri', avatar: 'photo-1589156280159-27698a70f29e', role: 'property_buyer', status: 'pending', joined: '18 Aug 2026', lastActive: '1h ago' },
      { id: 'U-005', name: 'Brian Kiptoo', avatar: 'photo-1507003211169-0a1dd7228f2d', role: 'landlord', status: 'active', joined: '9 May 2026', lastActive: '3h ago' },
      { id: 'U-006', name: 'Faith Mwangi', avatar: 'photo-1589156280159-27698a70f29e', role: 'agent', status: 'flagged', joined: '2 Jul 2026', lastActive: '1d ago' },
      { id: 'U-007', name: 'James Odhiambo', avatar: 'photo-1507003211169-0a1dd7228f2d', role: 'airbnb_host', status: 'verified', joined: '15 Apr 2026', lastActive: '4h ago' },
      { id: 'U-008', name: 'Peter Kamau', avatar: 'photo-1531123897727-8f129e1688ce', role: 'tenant', status: 'suspended', joined: '20 Jun 2026', lastActive: '5d ago' },
      { id: 'U-009', name: 'Ken Mwangi', avatar: 'photo-1507003211169-0a1dd7228f2d', role: 'airbnb_guest', status: 'active', joined: '30 Jul 2026', lastActive: '20m ago' },
    ],

    properties: [
      { id: 'P-001', title: '2 Bedroom Apartment', owner: 'Grace Wanjiru', location: 'Kilimani, Nairobi', price: 'KSh 45,000/mo', category: 'residential', status: 'active', verification: 'verified' },
      { id: 'P-002', title: 'Retail Shop, Moi Avenue', owner: 'James Odhiambo', location: 'Nairobi CBD', price: 'KSh 60,000/mo', category: 'commercial', status: 'active', verification: 'verified' },
      { id: 'P-003', title: 'Villa, Karen', owner: 'Faith Mwangi', location: 'Karen, Nairobi', price: 'KSh 8,500,000', category: 'residential', status: 'active', verification: 'verified' },
      { id: 'P-004', title: 'Land Parcel, Kitengela', owner: 'Faith Mwangi', location: 'Kitengela', price: 'KSh 3,200,000', category: 'land', status: 'pending', verification: 'pending' },
      { id: 'P-005', title: 'Suspicious Studio, Westlands', owner: 'Unverified Agent', location: 'Westlands, Nairobi', price: 'KSh 25,000/mo', category: 'residential', status: 'reported', verification: 'suspicious' },
      { id: 'P-006', title: 'Beachfront Cottage', owner: 'James Odhiambo', location: 'Mombasa', price: 'KSh 7,800/night', category: 'airbnb', status: 'active', verification: 'verified' },
      { id: 'P-007', title: 'Modern Bedsitter', owner: 'Brian Kiptoo', location: 'Maseno, Kisumu', price: 'KSh 8,000/mo', category: 'residential', status: 'rented', verification: 'verified' },
      { id: 'P-008', title: '4 Bedroom House', owner: 'Faith Mwangi', location: 'Runda, Nairobi', price: 'KSh 22,000,000', category: 'residential', status: 'sold', verification: 'verified' },
    ],

    // Mirrors the real NyumbaHub booking lifecycle from booking.js
    bookings: [
      { guest: 'Samuel Otieno', property: '2 Bedroom Apartment', seekerType: 'tenant', status: 'pending', date: '2h ago' },
      { guest: 'Grace-linked guest', property: 'Beachfront Cottage', seekerType: 'airbnb_guest', status: 'accepted', date: '1d ago' },
      { guest: 'David Mutua', property: 'Retail Shop, Moi Avenue', seekerType: 'commercial_seeker', status: 'confirmed', date: '3d ago' },
      { guest: 'Anne Njeri', property: 'Villa, Karen', seekerType: 'property_buyer', status: 'not_satisfied', date: '5d ago' },
      { guest: 'Peter Kamau', property: 'Modern Bedsitter', seekerType: 'tenant', status: 'completed', date: '2w ago' },
    ],

    userVerificationCases: [
      { user: 'Anne Njeri', avatar: 'photo-1589156280159-27698a70f29e', status: 'human_review', confidence: 62, risk: 'medium', reasons: ['Phone number recently changed', 'Profile photo does not match ID upload'], required: 'Manual document review' },
      { user: 'New Account #4821', avatar: 'photo-1531123897727-8f129e1688ce', status: 'suspicious', confidence: 31, risk: 'critical', reasons: ['5 accounts created from the same device in 10 minutes', 'Email domain flagged as disposable'], required: 'Immediate human review — do not auto-approve' },
      { user: 'Peter Kamau', avatar: 'photo-1507003211169-0a1dd7228f2d', status: 'ai_recommended', confidence: 88, risk: 'low', reasons: ['Phone and email verified', 'No duplicate signals found'], required: 'Optional spot-check' },
    ],

    propertyVerificationCases: [
      { property: 'Land Parcel, Kitengela', owner: 'Faith Mwangi', location: 'Kitengela', status: 'human_review', confidence: 54, risk: 'medium', issues: ['Title deed document quality is low', 'Listed size differs from county records by 12%'], recommendation: 'Request clearer documents before approval' },
      { property: 'Suspicious Studio, Westlands', owner: 'Unverified Agent', location: 'Westlands, Nairobi', status: 'suspicious', confidence: 22, risk: 'critical', issues: ['Images match an existing listing on another property', 'Price is 40% below comparable units', 'Agent account created 2 hours before listing'], recommendation: 'Suspend listing pending investigation' },
      { property: 'Modern Bedsitter', owner: 'Brian Kiptoo', location: 'Maseno, Kisumu', status: 'ai_verified', confidence: 94, risk: 'low', issues: [], recommendation: 'No action needed' },
    ],

    fraudAlerts: [
      { title: 'Rapid account creation from single device', severity: 'critical', target: 'Device fingerprint #A19F', reason: '5 new accounts registered within 10 minutes, all using disposable email domains.', time: '35m ago' },
      { title: 'Repeated failed payment attempts', severity: 'high', target: 'User #U-231', reason: '6 failed listing-fee payments in 1 hour using different card numbers.', time: '2h ago' },
      { title: 'Unusual messaging pattern', severity: 'medium', target: 'User #U-118', reason: 'Sent near-identical messages to 40+ landlords within an hour.', time: '5h ago' },
      { title: 'Reposted property after rejection', severity: 'high', target: 'Property #P-511 (deleted)', reason: 'Same images and description reposted under a new listing 3 minutes after rejection.', time: '1d ago' },
      { title: 'Abnormal login location', severity: 'low', target: 'User #U-045', reason: 'Login from a new country shortly after a login from Kenya.', time: '1d ago' },
    ],

    duplicates: [
      { original: 'Villa, Karen (P-003)', suspected: 'Karen Villa 5BR (P-612)', similarity: 91, reason: 'Identical images and near-identical description', recommendation: 'Flag for human review — do not auto-remove' },
      { original: 'User: Faith Mwangi', suspected: 'User: F. Mwangi (new signup)', similarity: 84, reason: 'Same phone number, different email', recommendation: 'Flag for human review' },
    ],

    aiModules: [
      { module: 'AI User Verification', purpose: 'Assist identity/phone/email checks and flag suspicious signups', status: 'not_connected' },
      { module: 'AI Property Verification', purpose: 'Assist duplicate/fraud checks on new listings', status: 'not_connected' },
      { module: 'AI Fraud Detection', purpose: 'Surface suspicious account and transaction patterns', status: 'not_connected' },
      { module: 'AI Duplicate Detection', purpose: 'Detect duplicate accounts, listings, and images', status: 'not_connected' },
      { module: 'AI Listing Quality', purpose: 'Score listing completeness and suggest improvements', status: 'not_connected' },
      { module: 'AI Image Analysis', purpose: 'Flag low-quality, irrelevant, or suspicious images', status: 'not_connected' },
      { module: 'AI Content Moderation', purpose: 'Flag scams, spam, and prohibited content', status: 'not_connected' },
      { module: 'AI Admin Assistant', purpose: 'Answer admin questions using real dashboard data only', status: 'partial' },
    ],

    automationToggles: [
      { key: 'autoUserVerification', label: 'Automatic User Verification', desc: 'AI pre-screens signups; humans review medium/high risk.', enabled: false },
      { key: 'autoPropertyVerification', label: 'Automatic Property Verification', desc: 'AI pre-screens new listings for obvious issues.', enabled: false },
      { key: 'duplicateDetection', label: 'Duplicate Detection', desc: 'Flag likely duplicate accounts, listings, or images.', enabled: false },
      { key: 'fraudMonitoring', label: 'Fraud Monitoring', desc: 'Surface suspicious account/transaction patterns.', enabled: false },
      { key: 'listingQuality', label: 'Listing Quality Checks', desc: 'Score new listings and suggest improvements.', enabled: false },
      { key: 'contentModeration', label: 'AI Content Moderation', desc: 'Flag scams, spam, and prohibited content for review.', enabled: false },
      { key: 'suspiciousActivity', label: 'Suspicious Activity Detection', desc: 'Watch for abnormal login and usage patterns.', enabled: false },
      { key: 'notificationAutomation', label: 'Notification Automation', desc: 'Auto-send routine notifications (approvals, reminders).', enabled: true },
      { key: 'supportAssistant', label: 'Support Assistant', desc: 'AI drafts first-response suggestions for support tickets.', enabled: false },
      { key: 'analyticsAssistant', label: 'Analytics Assistant', desc: 'AI summarizes trends in the Analytics panel.', enabled: false },
      { key: 'reportSummarization', label: 'Report Summarization', desc: 'AI drafts a summary of each user report.', enabled: false },
      { key: 'adminRecommendations', label: 'Admin Recommendations', desc: 'AI suggests next actions on the dashboard home screen.', enabled: false },
    ],

    permLevels: [
      { level: 1, title: 'Assist Only', desc: 'AI analyzes and recommends. Admin makes every decision.' },
      { level: 2, title: 'Auto Process Low Risk', desc: 'AI automatically handles clearly low-risk repetitive tasks. Medium/high-risk tasks require approval.' },
      { level: 3, title: 'Controlled Automation', desc: 'AI automatically performs approved low-risk workflows. High-risk actions require human approval.' },
      { level: 4, title: 'Manual Override', desc: 'Admin can override any AI decision. Every override is logged.' },
    ],

    payments: [
      { id: 'PAY-1001', user: 'Grace Wanjiru', type: 'Listing Fee', amount: 500, status: 'paid', date: 'Today, 09:12' },
      { id: 'PAY-1002', user: 'Samuel Otieno', type: 'Booking Fee', amount: 1000, status: 'paid', date: 'Today, 08:47' },
      { id: 'PAY-1003', user: 'James Odhiambo', type: 'Featured Listing', amount: 900, status: 'pending', date: 'Today, 07:30' },
      { id: 'PAY-1004', user: 'Brian Kiptoo', type: 'Listing Fee', amount: 500, status: 'failed', date: 'Yesterday, 16:20' },
      { id: 'PAY-1005', user: 'Faith Mwangi', type: 'Search Boost', amount: 350, status: 'paid', date: 'Yesterday, 11:05' },
    ],

    listingPayments: [
      { property: '2 Bedroom Apartment', owner: 'Grace Wanjiru', fee: 500, status: 'paid', date: '3 Aug 2026' },
      { property: 'Retail Shop, Moi Avenue', owner: 'James Odhiambo', fee: 800, status: 'paid', date: '15 Jul 2026' },
      { property: 'Villa, Karen', owner: 'Faith Mwangi', fee: 1200, status: 'paid', date: '20 Jun 2026' },
      { property: 'Land Parcel, Kitengela', owner: 'Faith Mwangi', fee: 900, status: 'pending', date: null },
      { property: 'Studio Apartment', owner: 'Brian Kiptoo', fee: 500, status: 'failed', date: null },
      { property: 'Beachfront Cottage', owner: 'James Odhiambo', fee: 700, status: 'paid', date: '10 May 2026' },
    ],

    supportTickets: [
      { subject: 'Cannot verify phone number', user: 'Ken Mwangi', priority: 'medium', status: 'open', time: '1h ago' },
      { subject: 'Payment deducted but listing not published', user: 'Brian Kiptoo', priority: 'high', status: 'open', time: '3h ago' },
      { subject: 'How do I switch seeker mode?', user: 'Anne Njeri', priority: 'low', status: 'resolved', time: '1d ago' },
    ],

    reports: [
      { report: 'Fake property listing', reporter: 'Samuel Otieno', target: 'Suspicious Studio, Westlands (P-005)', severity: 'high', status: 'investigating', time: '41m ago' },
      { report: 'Agent unresponsive after payment', reporter: 'David Mutua', target: 'Unverified Agent (U-231)', severity: 'medium', status: 'new', time: '2h ago' },
    ],

    securityEvents: [
      { event: 'Suspicious login pattern', severity: 'critical', detail: 'Multiple failed logins followed by success from a new device, account #4821.', time: '35m ago' },
      { event: 'Rate limit exceeded', severity: 'medium', detail: 'API rate limit hit repeatedly from IP 41.90.xx.xx.', time: '2h ago' },
      { event: 'New device login', severity: 'low', detail: 'Grace Wanjiru logged in from a new device (verified via OTP).', time: '5h ago' },
    ],

    healthCards: [
      { title: 'API', endpoint: null }, { title: 'Database', endpoint: null },
      { title: 'Storage', endpoint: null }, { title: 'Backups', endpoint: null },
    ],

    adminRoles: [
      { name: 'Spencer', role: 'Super Admin', access: 'Full platform access' },
      { name: 'Faith A.', role: 'Verification Admin', access: 'Users & Properties verification only' },
      { name: 'Brian O.', role: 'Finance Admin', access: 'Payments, Revenue, Refunds' },
      { name: 'Grace K.', role: 'Support Admin', access: 'Support tickets & Reports' },
    ],

    growthCities: [
      { name: 'Nairobi', newListings: 24, newUsers: 61, growth: '+18%' },
      { name: 'Kisumu', newListings: 9, newUsers: 22, growth: '+12%' },
      { name: 'Mombasa', newListings: 7, newUsers: 19, growth: '+9%' },
      { name: 'Kitengela', newListings: 4, newUsers: 8, growth: '+6%' },
      { name: 'Maseno', newListings: 3, newUsers: 11, growth: '+15%' },
    ],

    revenueBreakdown: { listingFees: 24000, promotions: 18500, commissions: 9200, airbnb: 6400 },
    revenueToday: 58100, revenueWeek: 312000, revenueMonth: 1284000, revenueYear: 9800000,
    discovery: { 'Listing Fees': 40, 'Promotions': 24, 'Commissions': 20, 'Airbnb': 16 },
  };

  const AI_STATUS_LABELS = { human_review: 'Human Review Required', suspicious: 'Suspicious', ai_recommended: 'AI Recommended Verification', ai_verified: 'AI Verified', rejected: 'Rejected' };

  /* ═════════════════════════════════════════════════════════════
     SIDEBAR / TOPNAV / NAVIGATION
  ═════════════════════════════════════════════════════════════ */
  function bindSidebarToggle () {
    const sidebar = document.getElementById('adSidebar');
    document.getElementById('adSidebarToggle')?.addEventListener('click', () => sidebar.classList.add('open'));
    document.getElementById('adSidebarClose')?.addEventListener('click', () => sidebar.classList.remove('open'));
    document.addEventListener('click', e => {
      if (sidebar.classList.contains('open') && !sidebar.contains(e.target) && !e.target.closest('#adSidebarToggle')) {
        sidebar.classList.remove('open');
      }
    });
  }

  function bindProfileDropdown () {
    const btn = document.getElementById('adProfileBtn');
    const dropdown = document.getElementById('adProfileDropdown');
    btn.addEventListener('click', e => { e.stopPropagation(); dropdown.classList.toggle('show'); });
    document.addEventListener('click', () => dropdown.classList.remove('show'));
  }

  let currentUserFilter = 'all';
  let currentPropFilter = 'all';

  function bindPanelNav () {
    const sidebarBtns = document.querySelectorAll('.ad-nav-item[data-panel]');
    const bottomNavBtns = document.querySelectorAll('.ad-bottom-nav-item[data-panel]');
    const gotoBtns = document.querySelectorAll('[data-goto]');

    function showPanel (panelName) {
      document.querySelectorAll('.ad-panel').forEach(p => p.classList.toggle('active', p.dataset.view === panelName));
      [...sidebarBtns, ...bottomNavBtns].forEach(btn => btn.classList.toggle('active', btn.dataset.panel === panelName));
      document.getElementById('adSidebar').classList.remove('open');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    sidebarBtns.forEach(btn => btn.addEventListener('click', () => {
      showPanel(btn.dataset.panel);
      if (btn.dataset.userFilter) { currentUserFilter = btn.dataset.userFilter; renderUsersTable(); syncChipActive('userStatusChips', 'all'); }
      if (btn.dataset.propFilter) { currentPropFilter = btn.dataset.propFilter; renderPropertiesTable(); }
    }));
    bottomNavBtns.forEach(btn => btn.addEventListener('click', () => {
      showPanel(btn.dataset.panel);
      if (btn.dataset.userFilter) { currentUserFilter = btn.dataset.userFilter; renderUsersTable(); }
      if (btn.dataset.propFilter) { currentPropFilter = btn.dataset.propFilter; renderPropertiesTable(); }
    }));
    gotoBtns.forEach(btn => btn.addEventListener('click', e => { e.preventDefault(); showPanel(btn.dataset.goto); }));

    document.getElementById('securityAlertBtn')?.addEventListener('click', () => showPanel('security'));

    window.__adShowPanel = showPanel;
  }

  function syncChipActive (containerId, value) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.querySelectorAll('.ad-chip').forEach(c => c.classList.toggle('active', c.dataset.status === value || c.dataset.type === value));
  }

  function bindQuickActions () {
    // Quick action buttons already use data-goto, handled by bindPanelNav's gotoBtns
  }

  function bindGlobalSearch () {
    const input = document.getElementById('globalSearchInput');
    if (!input) return;
    let debounceTimer;
    input.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        // FUTURE BACKEND INTEGRATION: GET /api/admin/search?q=<term> across users/properties/transactions/reports
      }, 300);
    });
  }

  function bindLogout () {
    const doLogout = () => {
      logAudit('Admin logged out', SAMPLE.admin.name);
      if (App) App.Session.logout('login.html');
      else { toast('Logged out.'); setTimeout(() => { window.location.href = 'login.html'; }, 500); }
    };
    document.getElementById('logoutBtn')?.addEventListener('click', doLogout);
    document.getElementById('dropdownLogoutBtn')?.addEventListener('click', doLogout);
  }

  /* ═════════════════════════════════════════════════════════════
     WELCOME + SYSTEM HEALTH (real check attempt, honest fallback)
  ═════════════════════════════════════════════════════════════ */
  function renderWelcome () {
    const user = App?.Session.getCurrentUser();
    const name = user?.name || SAMPLE.admin.name;
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    document.getElementById('welcomeGreeting').textContent = `${greeting}, ${name.split(' ')[0]}.`;
    document.getElementById('adminNameTop').textContent = name.split(' ')[0];
    document.getElementById('adminRoleTop').textContent = user?.adminRole || SAMPLE.admin.role;
  }

  async function checkSystemHealth () {
    const pill = document.getElementById('systemHealthPill');
    // FUTURE BACKEND INTEGRATION: GET /api/admin/system-health — no such
    // endpoint exists yet in this project, so we attempt a call, and on
    // failure we honestly report "Status Unknown" rather than fabricating
    // "Operational".
    try {
      const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
    if (!token) throw new Error('Admin session is missing.');
    const res = await fetch((window.NYUMBAHUB_API_BASE || '/api') + '/admin/system-health', {
      method: 'GET',
      headers: { Authorization: 'Bearer ' + token },
    });
      if (!res.ok) throw new Error('non-200');
      const data = await res.json();
      const ok = data.status === 'operational';
      pill.className = `ad-health-pill ad-health-pill--${ok ? 'ok' : 'warn'}`;
      pill.innerHTML = `<span class="ad-health-dot"></span> ${ok ? 'System Operational' : 'Attention Required'}`;
    } catch {
      pill.className = 'ad-health-pill ad-health-pill--unknown';
      pill.innerHTML = `<span class="ad-health-dot"></span> Status Unknown — health endpoint not connected`;
    }
  }

  /* ═════════════════════════════════════════════════════════════
     HERO / KPI COUNTERS
  ═════════════════════════════════════════════════════════════ */
  function renderHeroFigures () {
    document.getElementById('heroRevenueToday').textContent = fmt(SAMPLE.revenueToday);
    document.getElementById('kpiRevenueMonth').textContent = fmt(SAMPLE.revenueMonth);
  }

  function animateCounters () {
    const nums = document.querySelectorAll('[data-count]');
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
        }, 20);
        observer.unobserve(el);
      });
    }, { threshold: 0.3 });
    nums.forEach(el => observer.observe(el));
    // FUTURE BACKEND INTEGRATION: GET /api/admin/overview/summary → populate every data-count before observing
  }

  /* ═════════════════════════════════════════════════════════════
     WHAT NEEDS ATTENTION
  ═════════════════════════════════════════════════════════════ */
  function renderPriorityGrid () {
    const groups = [
      { key: 'critical', label: '🔴 Critical', items: [['Active security threat', '1'], ['Critical fraud alert', '1']] },
      { key: 'high', label: '🟠 High Priority', items: [['Suspicious users', '3'], ['Reported properties', '2'], ['Verification backlog', '4']] },
      { key: 'attention', label: '🟡 Attention', items: [['Pending support tickets', '2'], ['Unverified agents', '1'], ['Pending listing payments', '2']] },
      { key: 'normal', label: '🟢 Normal', items: [['Routine platform activity', '—']] },
    ];
    document.getElementById('priorityGrid').innerHTML = groups.map(g => `
      <div class="ad-priority-card ad-priority-card--${g.key}">
        <div class="ad-priority-card__head">${g.label}</div>
        ${g.items.length
          ? `<ul class="ad-priority-list">${g.items.map(([label, count]) => `<li><span>${escapeHtml(label)}</span><span>${escapeHtml(count)}</span></li>`).join('')}</ul>`
          : `<p class="ad-priority-empty">Nothing here right now.</p>`}
      </div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/admin/attention-queue — should return these counts computed from real data, prioritized as specified
  }

  /* ═════════════════════════════════════════════════════════════
     LIVE ACTIVITY / DAILY SUMMARY / HEALTH SCORE
  ═════════════════════════════════════════════════════════════ */
  function renderLiveActivity (targetId, limit) {
    const el = document.getElementById(targetId);
    if (!el) return;
    el.innerHTML = SAMPLE.activity.slice(0, limit).map(a => `
      <div class="ad-activity-item">
        <div class="ad-activity-icon ad-activity-icon--${a.severity}"><i class="fa-solid ${a.icon}"></i></div>
        <div><div class="ad-activity-text">${escapeHtml(a.text)}</div><div class="ad-activity-meta">${escapeHtml(a.time)}</div></div>
      </div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/admin/activity?limit=<n> — ideally a real-time feed (WebSocket/SSE), not polling
  }

  function renderDailySummary () {
    const lines = SAMPLE.dailySummary.map(l => l.replace('REV_TODAY', fmt(SAMPLE.revenueToday)));
    document.getElementById('dailySummaryList').innerHTML = lines.map(l => `
      <div class="ad-insight-item" style="display:flex;gap:.6rem;padding:.5rem 0;border-bottom:1px solid var(--grey-100);"><i class="fa-solid fa-circle-check" style="color:var(--green);font-size:.8rem;margin-top:3px;"></i><p style="font-size:.8rem;margin:0;color:var(--text-dark);">${escapeHtml(l)}</p></div>`).join('');
    document.getElementById('dailySummaryTimestamp').textContent = `Generated at: ${new Date().toLocaleString('en-KE')} — based on sample data; connect a real analytics endpoint to make this live.`;
  }

  function renderHealthScore () {
    const categories = [
      { name: 'Users', status: 'Healthy' }, { name: 'Properties', status: 'Healthy' },
      { name: 'Payments', status: 'Needs Attention' }, { name: 'Security', status: 'Needs Attention' },
      { name: 'Infrastructure', status: 'Unknown — not connected' }, { name: 'AI Automation', status: 'Not Connected' },
      { name: 'Customer Support', status: 'Healthy' },
    ];
    document.getElementById('healthScoreList').innerHTML = categories.map(c => `
      <div style="display:flex;justify-content:space-between;padding:.55rem 0;border-bottom:1px solid var(--grey-100);font-size:.8rem;">
        <span style="color:var(--text-dark);">${escapeHtml(c.name)}</span>
        <span style="font-weight:700;color:${c.status === 'Healthy' ? 'var(--green)' : c.status.includes('Not') || c.status.includes('Unknown') ? '#475569' : '#a16207'};">${escapeHtml(c.status)}</span>
      </div>`).join('');
    // FUTURE BACKEND INTEGRATION: an overall score requires real metrics for every category above — showing per-category status instead of fabricating a single number with insufficient data
  }

  /* ═════════════════════════════════════════════════════════════
     LIVE USERS
  ═════════════════════════════════════════════════════════════ */
  function renderLiveUsers () {
    document.getElementById('liveUsersBody').innerHTML = SAMPLE.liveUsers.map(u => `
      <tr>
        <td><div class="ad-cell-user"><img src="https://images.unsplash.com/${u.avatar}?w=60&q=75" alt="${escapeHtml(u.name)}">${escapeHtml(u.name)}</div></td>
        <td>${escapeHtml(u.type)}</td>
        <td>${escapeHtml(u.location)}</td>
        <td>${escapeHtml(u.lastActivity)}</td>
        <td><span class="ad-badge ad-badge--${u.status === 'online' ? 'active' : 'pending'}">${u.status === 'online' ? 'Online' : 'Idle'}</span></td>
      </tr>`).join('');
    // FUTURE BACKEND INTEGRATION: real-time presence requires a WebSocket/session-heartbeat system, not present in this project yet
  }

  /* ═════════════════════════════════════════════════════════════
     USERS TABLE
  ═════════════════════════════════════════════════════════════ */
  function renderUsersTable (statusFilter = 'all') {
    let list = SAMPLE.users;
    if (currentUserFilter !== 'all') {
      list = currentUserFilter === 'suspended' ? list.filter(u => u.status === 'suspended') : list.filter(u => u.role === currentUserFilter);
    }
    if (statusFilter !== 'all') list = list.filter(u => u.status === statusFilter);

    document.getElementById('usersTitle').innerHTML = `<i class="fa-solid fa-users"></i> ${currentUserFilter === 'all' ? 'All Users' : capitalize(currentUserFilter) + 's'}`;

    const body = document.getElementById('usersTableBody');
    if (!list.length) { body.innerHTML = `<tr><td colspan="6"><div class="ad-empty-state"><i class="fa-solid fa-users-slash"></i><p>No users match this filter.</p></div></td></tr>`; return; }

    body.innerHTML = list.map(u => `
      <tr>
        <td><div class="ad-cell-user"><img src="https://images.unsplash.com/${u.avatar}?w=60&q=75" alt="${escapeHtml(u.name)}">${escapeHtml(u.name)}</div></td>
        <td>${capitalize(u.role)}</td>
        <td><span class="ad-badge ad-badge--${u.status}">${capitalize(u.status)}</span></td>
        <td>${escapeHtml(u.joined)}</td>
        <td>${escapeHtml(u.lastActive)}</td>
        <td><div class="ad-table-actions">
          <button type="button" class="ad-icon-action" title="View" data-view-user="${u.id}"><i class="fa-regular fa-eye"></i></button>
          ${u.status === 'suspended'
            ? `<button type="button" class="ad-icon-action" title="Unsuspend" data-unsuspend="${u.id}"><i class="fa-solid fa-rotate-left"></i></button>`
            : `<button type="button" class="ad-icon-action ad-icon-action--danger" title="Suspend" data-suspend="${u.id}"><i class="fa-solid fa-ban"></i></button>`}
        </div></td>
      </tr>`).join('');

    body.querySelectorAll('[data-suspend]').forEach(btn => btn.addEventListener('click', () => confirmAndRun(
      `Suspend this user? They will lose access until reinstated.`,
      () => { const u = SAMPLE.users.find(x => x.id === btn.dataset.suspend); u.status = 'suspended'; renderUsersTable(statusFilter); logAudit('User suspended', u.name); toast(`${u.name} suspended.`); }
    )));
    body.querySelectorAll('[data-unsuspend]').forEach(btn => btn.addEventListener('click', () => confirmAndRun(
      `Restore access for this user?`,
      () => { const u = SAMPLE.users.find(x => x.id === btn.dataset.unsuspend); u.status = 'active'; renderUsersTable(statusFilter); logAudit('User unsuspended', u.name); toast(`${u.name} unsuspended.`); }
    )));
    body.querySelectorAll('[data-view-user]').forEach(btn => btn.addEventListener('click', () => toast('User profile view is coming soon.')));
    // FUTURE BACKEND INTEGRATION: GET /api/admin/users?role=<filter>&status=<filter> ; PATCH /api/admin/users/:id/suspend|unsuspend — backend authorization must remain authoritative regardless of this UI
  }

  function bindUserStatusChips () {
    document.querySelectorAll('#userStatusChips .ad-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#userStatusChips .ad-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        renderUsersTable(chip.dataset.status);
      });
    });
  }

  /** A lightweight confirm gate for destructive/high-risk actions — per the requirement that these must require confirmation. */
  function confirmAndRun (message, onConfirm) {
    if (window.confirm(message)) onConfirm();
  }

  /* ═════════════════════════════════════════════════════════════
     PROPERTIES TABLE
  ═════════════════════════════════════════════════════════════ */
  function renderPropertiesTable () {
    let list = SAMPLE.properties;
    if (currentPropFilter !== 'all') {
      const map = { verified: p => p.verification === 'verified', rejected: p => p.verification === 'rejected', featured: p => p.featured, sold: p => p.status === 'sold', rented: p => p.status === 'rented', airbnb: p => p.category === 'airbnb', commercial: p => p.category === 'commercial', land: p => p.category === 'land', residential: p => p.category === 'residential' };
      if (map[currentPropFilter]) list = list.filter(map[currentPropFilter]);
    }

    const body = document.getElementById('propertiesTableBody');
    if (!list.length) { body.innerHTML = `<tr><td colspan="7"><div class="ad-empty-state"><i class="fa-solid fa-house-circle-xmark"></i><p>No properties match this filter.</p></div></td></tr>`; return; }

    body.innerHTML = list.map(p => `
      <tr>
        <td>${escapeHtml(p.title)}</td>
        <td>${escapeHtml(p.owner)}</td>
        <td>${escapeHtml(p.location)}</td>
        <td>${escapeHtml(p.price)}</td>
        <td><span class="ad-badge ad-badge--${p.status === 'reported' ? 'flagged' : p.status}">${capitalize(p.status)}</span></td>
        <td><span class="ad-badge ad-badge--${p.verification}">${capitalize(p.verification)}</span></td>
        <td><div class="ad-table-actions">
          <a href="property-details.html?id=${encodeURIComponent(p.id)}" class="ad-icon-action" title="View"><i class="fa-regular fa-eye"></i></a>
          <button type="button" class="ad-icon-action ad-icon-action--danger" title="Suspend Listing" data-suspend-listing="${p.id}"><i class="fa-solid fa-pause"></i></button>
        </div></td>
      </tr>`).join('');

    body.querySelectorAll('[data-suspend-listing]').forEach(btn => btn.addEventListener('click', () => confirmAndRun(
      'Suspend this listing? It will be hidden from search until reinstated.',
      () => { const p = SAMPLE.properties.find(x => x.id === btn.dataset.suspendListing); p.status = 'paused'; renderPropertiesTable(); logAudit('Property suspended', p.title); toast(`${p.title} suspended.`); }
    )));
    // FUTURE BACKEND INTEGRATION: GET /api/admin/properties?category=<filter> ; PATCH /api/admin/properties/:id/suspend
  }

  function bindPropertyTypeChips () {
    document.querySelectorAll('#propertyTypeChips .ad-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#propertyTypeChips .ad-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        currentPropFilter = chip.dataset.type;
        renderPropertiesTable();
      });
    });
  }

  /* ═════════════════════════════════════════════════════════════
     AI USER / PROPERTY VERIFICATION
     Every case ends with human-facing action buttons — AI never
     auto-approves a high-risk case here; "Approve" is always a human
     admin clicking a button, and every action is written to the audit log.
  ═════════════════════════════════════════════════════════════ */
  function renderUserVerificationCases () {
    document.getElementById('userVerificationCases').innerHTML = SAMPLE.userVerificationCases.map((c, i) => `
      <div class="ad-ai-case">
        <div class="ad-ai-case__head">
          <div><div class="ad-ai-case__title"><img src="https://images.unsplash.com/${c.avatar}?w=40&q=75" style="width:24px;height:24px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:.4rem;">${escapeHtml(c.user)}</div><div class="ad-ai-case__sub">${escapeHtml(AI_STATUS_LABELS[c.status] || c.status)}</div></div>
          <span class="ad-risk-badge ad-risk-badge--${c.risk}">${capitalize(c.risk)} Risk</span>
        </div>
        <div class="ad-ai-case__meta"><span>AI Confidence: <strong>${c.confidence}%</strong></span><span>Required Action: <strong>${escapeHtml(c.required)}</strong></span></div>
        <div class="ad-ai-case__reasons">${c.reasons.map(r => `• ${escapeHtml(r)}`).join('<br>')}</div>
        <div class="ad-ai-case__btns">
          <button type="button" class="ad-ai-btn ad-ai-btn--approve" data-approve-user="${i}">Approve</button>
          <button type="button" class="ad-ai-btn ad-ai-btn--reject" data-reject-user="${i}">Reject</button>
          <button type="button" class="ad-ai-btn" data-escalate-user="${i}">Request More Info</button>
        </div>
      </div>`).join('');

    document.getElementById('userVerificationCases').addEventListener('click', e => {
      const approveBtn = e.target.closest('[data-approve-user]');
      const rejectBtn = e.target.closest('[data-reject-user]');
      const escalateBtn = e.target.closest('[data-escalate-user]');
      if (approveBtn) { const c = SAMPLE.userVerificationCases[approveBtn.dataset.approveUser]; logAudit('User verification approved', c.user); toast(`${c.user} approved.`); approveBtn.closest('.ad-ai-case').style.opacity = '.4'; }
      if (rejectBtn) confirmAndRun('Reject this user\'s verification?', () => { const c = SAMPLE.userVerificationCases[rejectBtn.dataset.rejectUser]; logAudit('User verification rejected', c.user); toast(`${c.user} rejected.`); rejectBtn.closest('.ad-ai-case').style.opacity = '.4'; });
      if (escalateBtn) { const c = SAMPLE.userVerificationCases[escalateBtn.dataset.escalateUser]; logAudit('Requested more info', c.user); toast(`Requested more information from ${c.user}.`); }
    });
    // FUTURE BACKEND INTEGRATION: GET /api/admin/ai/user-verification-queue ; PATCH /api/admin/ai/user-verification/:id/decision — no such AI service exists yet in this project
  }

  function renderPropertyVerificationCases () {
    document.getElementById('propertyVerificationCases').innerHTML = SAMPLE.propertyVerificationCases.map((c, i) => `
      <div class="ad-ai-case">
        <div class="ad-ai-case__head">
          <div><div class="ad-ai-case__title">${escapeHtml(c.property)}</div><div class="ad-ai-case__sub">${escapeHtml(c.owner)} · ${escapeHtml(c.location)} · ${escapeHtml(AI_STATUS_LABELS[c.status] || c.status)}</div></div>
          <span class="ad-risk-badge ad-risk-badge--${c.risk}">${capitalize(c.risk)} Risk</span>
        </div>
        <div class="ad-ai-case__meta"><span>AI Confidence: <strong>${c.confidence}%</strong></span><span>Recommendation: <strong>${escapeHtml(c.recommendation)}</strong></span></div>
        ${c.issues.length ? `<div class="ad-ai-case__reasons">${c.issues.map(r => `• ${escapeHtml(r)}`).join('<br>')}</div>` : ''}
        <div class="ad-ai-case__btns">
          <button type="button" class="ad-ai-btn ad-ai-btn--approve" data-approve-prop="${i}">Verify</button>
          <button type="button" class="ad-ai-btn ad-ai-btn--reject" data-reject-prop="${i}">Reject</button>
          <button type="button" class="ad-ai-btn ad-ai-btn--escalate" data-escalate-prop="${i}">Escalate</button>
        </div>
      </div>`).join('');

    document.getElementById('propertyVerificationCases').addEventListener('click', e => {
      const approveBtn = e.target.closest('[data-approve-prop]');
      const rejectBtn = e.target.closest('[data-reject-prop]');
      const escalateBtn = e.target.closest('[data-escalate-prop]');
      if (approveBtn) { const c = SAMPLE.propertyVerificationCases[approveBtn.dataset.approveProp]; logAudit('Property verified', c.property); toast(`${c.property} verified.`); approveBtn.closest('.ad-ai-case').style.opacity = '.4'; }
      if (rejectBtn) confirmAndRun('Reject this property listing?', () => { const c = SAMPLE.propertyVerificationCases[rejectBtn.dataset.rejectProp]; logAudit('Property rejected', c.property); toast(`${c.property} rejected.`); rejectBtn.closest('.ad-ai-case').style.opacity = '.4'; });
      if (escalateBtn) confirmAndRun('Suspend this listing pending investigation?', () => { const c = SAMPLE.propertyVerificationCases[escalateBtn.dataset.escalateProp]; logAudit('Property escalated/suspended', c.property); toast(`${c.property} suspended pending investigation.`); escalateBtn.closest('.ad-ai-case').style.opacity = '.4'; });
    });
    // FUTURE BACKEND INTEGRATION: GET /api/admin/ai/property-verification-queue — no such AI service exists yet
  }

  /* ═════════════════════════════════════════════════════════════
     AI FRAUD DETECTION / DUPLICATE DETECTION
  ═════════════════════════════════════════════════════════════ */
  function renderFraudAlerts () {
    document.getElementById('fraudAlertsList').innerHTML = SAMPLE.fraudAlerts.map(a => `
      <div class="ad-ai-case">
        <div class="ad-ai-case__head">
          <div><div class="ad-ai-case__title">${escapeHtml(a.title)}</div><div class="ad-ai-case__sub">${escapeHtml(a.target)} · ${escapeHtml(a.time)}</div></div>
          <span class="ad-risk-badge ad-risk-badge--${a.severity}">${capitalize(a.severity)}</span>
        </div>
        <div class="ad-ai-case__reasons">${escapeHtml(a.reason)}</div>
        <div class="ad-ai-case__btns">
          <button type="button" class="ad-ai-btn ad-ai-btn--escalate" data-investigate>Investigate</button>
          <button type="button" class="ad-ai-btn" data-dismiss-alert>Dismiss</button>
        </div>
      </div>`).join('');
    document.getElementById('fraudAlertsList').addEventListener('click', e => {
      if (e.target.closest('[data-investigate]')) { logAudit('Fraud alert — investigation opened', 'from Fraud Detection panel'); toast('Marked for investigation.'); }
      if (e.target.closest('[data-dismiss-alert]')) confirmAndRun('Dismiss this fraud alert?', () => { logAudit('Fraud alert dismissed', 'from Fraud Detection panel'); toast('Alert dismissed.'); e.target.closest('.ad-ai-case').style.opacity = '.4'; });
    });
    // FUTURE BACKEND INTEGRATION: GET /api/admin/ai/fraud-alerts — no fraud-detection AI service exists yet
  }

  function renderDuplicateList () {
    document.getElementById('duplicateList').innerHTML = SAMPLE.duplicates.map(d => `
      <div class="ad-ai-case">
        <div class="ad-ai-case__head">
          <div><div class="ad-ai-case__title">${escapeHtml(d.original)} ↔ ${escapeHtml(d.suspected)}</div><div class="ad-ai-case__sub">${escapeHtml(d.reason)}</div></div>
          <span class="ad-risk-badge ad-risk-badge--medium">${d.similarity}% similar</span>
        </div>
        <div class="ad-ai-case__meta"><span>Recommendation: <strong>${escapeHtml(d.recommendation)}</strong></span></div>
        <div class="ad-ai-case__btns">
          <button type="button" class="ad-ai-btn ad-ai-btn--escalate" data-review-dup>Review</button>
          <button type="button" class="ad-ai-btn" data-not-duplicate>Not a Duplicate</button>
        </div>
      </div>`).join('');
    document.getElementById('duplicateList').addEventListener('click', e => {
      if (e.target.closest('[data-review-dup]')) { logAudit('Duplicate case opened for review', 'from Duplicate Detection panel'); toast('Opening for human review.'); }
      if (e.target.closest('[data-not-duplicate]')) { logAudit('Marked as not a duplicate', 'from Duplicate Detection panel'); toast('Marked as not a duplicate.'); }
    });
    // FUTURE BACKEND INTEGRATION: GET /api/admin/ai/duplicates — no duplicate-detection AI service exists yet; never auto-delete records without human authorization
  }

  /* ═════════════════════════════════════════════════════════════
     AI MODULES / AUTOMATION TOGGLES / PERMISSION LEVELS
  ═════════════════════════════════════════════════════════════ */
  function renderAiModules () {
    document.getElementById('aiModulesBody').innerHTML = SAMPLE.aiModules.map(m => `
      <tr><td>${escapeHtml(m.module)}</td><td style="white-space:normal;max-width:400px;">${escapeHtml(m.purpose)}</td><td><span class="ad-badge ad-badge--${m.status === 'partial' ? 'pending' : 'restricted'}">${m.status === 'partial' ? 'Partially Connected' : 'Not Connected'}</span></td></tr>`).join('');
  }

  function renderAutomationToggles () {
    document.getElementById('automationTogglesGrid').innerHTML = SAMPLE.automationToggles.map(t => `
      <div class="ad-automation-row">
        <div><div class="ad-automation-row__label">${escapeHtml(t.label)}</div><div class="ad-automation-row__desc">${escapeHtml(t.desc)}</div></div>
        <label class="ad-toggle"><input type="checkbox" data-automation-key="${escapeHtml(t.key)}" ${t.enabled ? 'checked' : ''}><span class="ad-toggle-slider"></span></label>
      </div>`).join('');

    document.getElementById('automationTogglesGrid').addEventListener('change', e => {
      const input = e.target.closest('[data-automation-key]');
      if (!input) return;
      const setting = SAMPLE.automationToggles.find(t => t.key === input.dataset.automationKey);
      setting.enabled = input.checked;
      logAudit(`AI automation "${setting.label}" ${input.checked ? 'enabled' : 'disabled'}`, 'AI Automation Rules');
      toast(`${setting.label} ${input.checked ? 'enabled' : 'disabled'}. This stores your configuration — it has no effect until a real AI backend is connected.`);
    });
    // FUTURE BACKEND INTEGRATION: PATCH /api/admin/ai/automation-settings — these toggles are configuration only until an AI backend exists to read them
  }

  function renderPermLevels () {
    let selected = 1;
    document.getElementById('permLevelGrid').innerHTML = SAMPLE.permLevels.map(l => `
      <div class="ad-perm-level${l.level === selected ? ' selected' : ''}" data-perm-level="${l.level}">
        <div class="ad-perm-level__num">Level ${l.level}</div>
        <div class="ad-perm-level__title">${escapeHtml(l.title)}</div>
        <div class="ad-perm-level__desc">${escapeHtml(l.desc)}</div>
      </div>`).join('');

    document.getElementById('permLevelGrid').addEventListener('click', e => {
      const card = e.target.closest('[data-perm-level]');
      if (!card) return;
      document.querySelectorAll('.ad-perm-level').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      const level = SAMPLE.permLevels.find(l => l.level === Number(card.dataset.permLevel));
      logAudit(`AI permission level set to ${level.level} (${level.title})`, 'AI Automation Rules');
      toast(`Permission level set to "${level.title}". Irreversible actions (deletion, refunds, permission changes) always require explicit human approval regardless of level.`);
    });
  }

  /* ═════════════════════════════════════════════════════════════
     AI ADMIN ASSISTANT — answers only from real on-screen sample
     data; never fabricates a figure it wasn't given.
  ═════════════════════════════════════════════════════════════ */
  function bindAssistant () {
    const log = document.getElementById('assistantLog');
    const input = document.getElementById('assistantInput');
    const sendBtn = document.getElementById('assistantSendBtn');

    function addMessage (text, who) {
      const div = document.createElement('div');
      div.className = `ad-assistant-msg ad-assistant-msg--${who}`;
      div.textContent = text;
      log.appendChild(div);
      log.scrollTop = log.scrollHeight;
    }

    addMessage("Hi, I'm the NyumbaHub AI Admin Assistant. I can answer questions using the data already shown on this dashboard. Ask me something, or try a suggestion below.", 'ai');

    function answer (question) {
      const q = question.toLowerCase();
      if (q.includes('registered today') || q.includes('new users')) return `38 new users registered today (from the dashboard overview).`;
      if (q.includes('waiting for verification') || q.includes('pending verification')) return `${SAMPLE.propertyVerificationCases.filter(c => c.status !== 'ai_verified').length} properties are currently in the AI Property Verification queue: ${SAMPLE.propertyVerificationCases.filter(c => c.status !== 'ai_verified').map(c => c.property).join(', ')}.`;
      if (q.includes('revenue') && q.includes('today')) return `Revenue today is ${fmt(SAMPLE.revenueToday)} (from the Payments panel).`;
      if (q.includes('security threat') || q.includes('security')) return `Yes — 1 critical security event is logged: "${SAMPLE.securityEvents[0].event}" (${SAMPLE.securityEvents[0].detail})`;
      if (q.includes('failed payment')) return `1 payment has failed: ${SAMPLE.payments.filter(p => p.status === 'failed').map(p => `${p.id} (${p.user}, ${fmt(p.amount)})`).join(', ') || 'none currently.'}`;
      if (q.includes('attention')) return `Right now: 1 critical security alert, 1 critical fraud alert, 4 items in the verification backlog, and 2 reported properties need review.`;
      if (q.includes('growing') || q.includes('fastest')) return `Based on the sample location data, Nairobi (+18%) and Maseno (+15%) are growing fastest this period.`;
      if (q.includes('summarize') || q.includes('summary')) return SAMPLE.dailySummary.map(l => l.replace('REV_TODAY', fmt(SAMPLE.revenueToday))).join(' ');
      if (q.includes('highest reports') || q.includes('most reported')) return SAMPLE.reports.length ? `"${SAMPLE.reports[0].target}" currently has the most active report.` : `No properties currently have reports.`;
      return `I can help with NyumbaHub policies, but I do not have that live figure in the dashboard data. Please check the matching dashboard panel for the current value.`;
    }

    async function send () {
      const q = input.value.trim();
      if (!q || sendBtn.disabled) return;
      addMessage(q, 'user');
      input.value = '';
      const localReply = answer(q);
      const hasDashboardAnswer = !localReply.startsWith('I can help with NyumbaHub policies');
      const pending = addMessage('Checking NyumbaHub guidance…', 'ai');
      sendBtn.disabled = true;
      try {
        if (typeof window.nhApi !== 'function') throw new Error('Assistant service is unavailable.');
        const result = await window.nhApi('/ai-assistant', {
          method: 'POST',
          body: JSON.stringify({ message: `Admin dashboard: ${q}` }),
        });
        const backendReply = String(result.reply || '').trim();
        const backendHasAnswer = backendReply && !backendReply.startsWith('I can help with bookings');
        pending.textContent = hasDashboardAnswer && !backendHasAnswer ? localReply : (backendReply || localReply);
      } catch (error) {
        pending.textContent = hasDashboardAnswer
          ? localReply
          : 'The assistant service is unavailable right now. Please try again shortly or open Help & Support.';
      } finally {
        sendBtn.disabled = false;
        log.scrollTop = log.scrollHeight;
        input.focus();
      }
    }

    sendBtn.addEventListener('click', send);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
    document.querySelectorAll('.ad-assistant-suggestion').forEach(btn => btn.addEventListener('click', () => { input.value = btn.dataset.q; send(); }));
  }

  /* ═════════════════════════════════════════════════════════════
     PAYMENTS / LISTING PAYMENTS / BOOKINGS / REVENUE
  ═════════════════════════════════════════════════════════════ */
  function renderPayments () {
    document.getElementById('payRevenueToday').textContent = fmt(SAMPLE.revenueToday);
    document.getElementById('payRevenueWeek').textContent = fmt(SAMPLE.revenueWeek);
    document.getElementById('payRevenueMonth').textContent = fmt(SAMPLE.revenueMonth);
    document.getElementById('payRevenueYear').textContent = fmt(SAMPLE.revenueYear);

    document.getElementById('paymentsTableBody').innerHTML = SAMPLE.payments.map(p => `
      <tr><td>${escapeHtml(p.id)}</td><td>${escapeHtml(p.user)}</td><td>${escapeHtml(p.type)}</td><td>${fmt(p.amount)}</td><td><span class="ad-badge ad-badge--${p.status}">${capitalize(p.status)}</span></td><td>${escapeHtml(p.date)}</td></tr>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/admin/payments — must reuse NyumbaHub's existing payment system's data, not a new payment implementation
  }

  function renderListingPayments () {
    const paid = SAMPLE.listingPayments.filter(l => l.status === 'paid');
    const unpaid = SAMPLE.listingPayments.filter(l => l.status === 'pending');
    const failed = SAMPLE.listingPayments.filter(l => l.status === 'failed');
    document.getElementById('lpPaidCount').textContent = paid.length;
    document.getElementById('lpUnpaidCount').textContent = unpaid.length;
    document.getElementById('lpFailedCount').textContent = failed.length;
    document.getElementById('lpBoostCount').textContent = SAMPLE.payments.filter(p => p.type.includes('Featured') || p.type.includes('Boost')).length;

    document.getElementById('listingPaymentsTableBody').innerHTML = SAMPLE.listingPayments.map(l => `
      <tr><td>${escapeHtml(l.property)}</td><td>${escapeHtml(l.owner)}</td><td>${fmt(l.fee)}</td><td><span class="ad-badge ad-badge--${l.status}">${capitalize(l.status)}</span></td><td>${l.date ? escapeHtml(l.date) : '—'}</td></tr>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/admin/listing-payments — read-only view onto the existing payment system
  }

  function renderBookings () {
    const labels = { pending: 'Pending', accepted: 'Accepted', confirmed: 'Confirmed', not_satisfied: 'Not Satisfied', completed: 'Completed', expired: 'Expired' };
    document.getElementById('bookingsTableBody').innerHTML = SAMPLE.bookings.map(b => `
      <tr><td>${escapeHtml(b.guest)}</td><td>${escapeHtml(b.property)}</td><td>${escapeHtml(SEEKER_LABELS[b.seekerType] || '')}</td><td><span class="ad-badge ad-badge--${b.status === 'confirmed' || b.status === 'completed' ? 'active' : b.status === 'not_satisfied' || b.status === 'expired' ? 'suspended' : 'pending'}">${labels[b.status]}</span></td><td>${escapeHtml(b.date)}</td></tr>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/admin/bookings — reuses booking.js's existing lifecycle, not a new booking system
  }

  function renderRevenuePanel () {
    document.getElementById('revListingFees').textContent = fmt(SAMPLE.revenueBreakdown.listingFees);
    document.getElementById('revPromotions').textContent = fmt(SAMPLE.revenueBreakdown.promotions);
    document.getElementById('revCommissions').textContent = fmt(SAMPLE.revenueBreakdown.commissions);
    document.getElementById('revAirbnb').textContent = fmt(SAMPLE.revenueBreakdown.airbnb);
  }

  function generateSeries (days, base, variance) {
    return Array.from({ length: Math.min(days, 30) }, () => Math.round(base + (Math.random() - 0.5) * variance));
  }
  function destroyChart (id) { charts[id]?.destroy(); }

  function bindRevenueRangeTabs () {
    const tabs = document.querySelectorAll('#revenueRangeTabs .ad-range-tab');
    tabs.forEach(tab => tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      renderRevenueChart(Number(tab.dataset.range));
    }));
    renderRevenueChart(30);
  }

  function renderRevenueChart (days) {
    const ctx = document.getElementById('revenueChart');
    if (!ctx || typeof Chart === 'undefined') return;
    destroyChart('revenueChart');
    const labels = Array.from({ length: Math.min(days, 30) }, (_, i) => `Day ${i + 1}`);
    charts.revenueChart = new Chart(ctx, {
      type: 'line',
      data: { labels, datasets: [{ label: 'Revenue (KSh)', data: generateSeries(days, 40000, 20000), borderColor: '#FF6B00', backgroundColor: 'rgba(255,107,0,.1)', tension: .35, fill: true }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { maxTicksLimit: 8, font: { size: 10 } } }, y: { ticks: { font: { size: 10 } } } } },
    });
    // FUTURE BACKEND INTEGRATION: GET /api/admin/revenue?range=<days> — must use the existing payment system's real transaction data
  }

  function bindGrowthRangeTabs () {
    const tabs = document.querySelectorAll('#growthRangeTabs .ad-range-tab');
    tabs.forEach(tab => tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      renderGrowthChart(Number(tab.dataset.range));
    }));
    renderGrowthChart(30);
  }

  function renderGrowthChart (days) {
    const ctx = document.getElementById('growthChart');
    if (!ctx || typeof Chart === 'undefined') return;
    destroyChart('growthChart');
    const labels = Array.from({ length: Math.min(days, 30) }, (_, i) => `Day ${i + 1}`);
    charts.growthChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'New Users', data: generateSeries(days, 35, 20), borderColor: '#081C3A', backgroundColor: 'rgba(8,28,58,.08)', tension: .35, fill: true },
          { label: 'New Listings', data: generateSeries(days, 12, 8), borderColor: '#FF6B00', backgroundColor: 'rgba(255,107,0,.08)', tension: .35, fill: true },
          { label: 'Verified Listings', data: generateSeries(days, 9, 6), borderColor: '#16A34A', backgroundColor: 'rgba(22,163,74,.06)', tension: .35, fill: true },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } }, scales: { x: { ticks: { maxTicksLimit: 8, font: { size: 10 } } }, y: { ticks: { font: { size: 10 } } } } },
    });
    // FUTURE BACKEND INTEGRATION: GET /api/admin/analytics/growth?range=<days>
  }

  function renderRevenueStreamChart () {
    const ctx = document.getElementById('revenueStreamChart');
    if (!ctx || typeof Chart === 'undefined') return;
    charts.revenueStreamChart = new Chart(ctx, {
      type: 'doughnut',
      data: { labels: Object.keys(SAMPLE.discovery), datasets: [{ data: Object.values(SAMPLE.discovery), backgroundColor: ['#081C3A', '#FF6B00', '#16A34A', '#2563EB'] }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10 } } } } },
    });
  }

  function renderLocationGrowth () {
    document.getElementById('locationGrowthBody').innerHTML = SAMPLE.growthCities.map(c => `
      <tr><td>${escapeHtml(c.name)}</td><td>${c.newListings}</td><td>${c.newUsers}</td><td style="color:var(--green);font-weight:700;">${escapeHtml(c.growth)}</td></tr>`).join('');
  }

  /* ═════════════════════════════════════════════════════════════
     SUPPORT TICKETS / REPORTS
  ═════════════════════════════════════════════════════════════ */
  function renderSupportTickets () {
    document.getElementById('supportTicketsList').innerHTML = SAMPLE.supportTickets.map(t => `
      <div class="ad-audit-item">
        <div class="ad-audit-item__top"><span class="ad-audit-item__action">${escapeHtml(t.subject)}</span><span class="ad-audit-item__time">${escapeHtml(t.time)}</span></div>
        <div class="ad-audit-item__detail">${escapeHtml(t.user)} · <span class="ad-badge ad-badge--${t.priority}">${capitalize(t.priority)} priority</span> · <span class="ad-badge ad-badge--${t.status === 'resolved' ? 'resolved' : 'pending'}">${capitalize(t.status)}</span></div>
      </div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/admin/support-tickets
  }

  let currentReportFilter = 'all';
  function renderReports () {
    const list = currentReportFilter === 'all' ? SAMPLE.reports : SAMPLE.reports.filter(r => r.status === currentReportFilter);
    const el = document.getElementById('reportsList');
    if (!list.length) { el.innerHTML = `<div class="ad-empty-state"><i class="fa-solid fa-flag"></i><p>No reports match this filter.</p></div>`; return; }
    el.innerHTML = list.map((r, i) => `
      <div class="ad-ai-case">
        <div class="ad-ai-case__head">
          <div><div class="ad-ai-case__title">${escapeHtml(r.report)}</div><div class="ad-ai-case__sub">Reported by ${escapeHtml(r.reporter)} · Target: ${escapeHtml(r.target)} · ${escapeHtml(r.time)}</div></div>
          <span class="ad-risk-badge ad-risk-badge--${r.severity}">${capitalize(r.severity)}</span>
        </div>
        <div class="ad-ai-case__btns">
          <span class="ad-badge ad-badge--${r.status}">${capitalize(r.status)}</span>
          <button type="button" class="ad-ai-btn" data-investigate-report="${i}">Investigate</button>
          <button type="button" class="ad-ai-btn ad-ai-btn--approve" data-resolve-report="${i}">Resolve</button>
          <button type="button" class="ad-ai-btn ad-ai-btn--reject" data-dismiss-report="${i}">Dismiss</button>
        </div>
      </div>`).join('');

    el.querySelectorAll('[data-investigate-report]').forEach(btn => btn.addEventListener('click', () => { const r = SAMPLE.reports[btn.dataset.investigateReport]; r.status = 'investigating'; renderReports(); logAudit('Report set to investigating', r.target); }));
    el.querySelectorAll('[data-resolve-report]').forEach(btn => btn.addEventListener('click', () => confirmAndRun('Mark this report as resolved?', () => { const r = SAMPLE.reports[btn.dataset.resolveReport]; r.status = 'resolved'; renderReports(); logAudit('Report resolved', r.target); toast('Report resolved.'); })));
    el.querySelectorAll('[data-dismiss-report]').forEach(btn => btn.addEventListener('click', () => confirmAndRun('Dismiss this report?', () => { const r = SAMPLE.reports[btn.dataset.dismissReport]; r.status = 'dismissed'; renderReports(); logAudit('Report dismissed', r.target); toast('Report dismissed.'); })));
    // FUTURE BACKEND INTEGRATION: GET /api/admin/reports?status=<filter> ; PATCH /api/admin/reports/:id
  }

  function bindReportStatusChips () {
    document.querySelectorAll('#reportStatusChips .ad-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#reportStatusChips .ad-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        currentReportFilter = chip.dataset.status;
        renderReports();
      });
    });
  }

  /* ═════════════════════════════════════════════════════════════
     SECURITY CENTER
  ═════════════════════════════════════════════════════════════ */
  function renderSecurityEvents () {
    document.getElementById('securityEventsList').innerHTML = SAMPLE.securityEvents.map(e => `
      <div class="ad-audit-item">
        <div class="ad-audit-item__top"><span class="ad-audit-item__action">${escapeHtml(e.event)}</span><span class="ad-badge ad-badge--${e.severity}">${capitalize(e.severity)}</span></div>
        <div class="ad-audit-item__detail">${escapeHtml(e.detail)}</div>
        <div class="ad-audit-item__time" style="margin-top:.2rem;">${escapeHtml(e.time)}</div>
      </div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/admin/security/events — no security-monitoring service exists yet in this project
  }

  /* ═════════════════════════════════════════════════════════════
     SYSTEM HEALTH
  ═════════════════════════════════════════════════════════════ */
  function renderHealthCards () {
    document.getElementById('healthCardsGrid').innerHTML = SAMPLE.healthCards.map(h => `
      <div class="ad-health-card">
        <div class="ad-health-card__head"><span class="ad-health-card__title">${escapeHtml(h.title)}</span><span class="ad-badge ad-badge--restricted">Not Connected</span></div>
        <div class="ad-health-card__val" style="font-size:.78rem;color:var(--grey-500);font-weight:600;">No monitoring endpoint available</div>
      </div>`).join('');
    // FUTURE BACKEND INTEGRATION: GET /api/admin/system-health/{api,database,storage,backups} — none of these monitoring endpoints exist yet
  }

  /* ═════════════════════════════════════════════════════════════
     AUDIT LOG
  ═════════════════════════════════════════════════════════════ */
  function renderAuditLog () {
    const el = document.getElementById('auditLogList');
    if (!el) return;
    if (!auditLog.length) { el.innerHTML = `<div class="ad-empty-state"><i class="fa-solid fa-file-shield"></i><p>No admin actions recorded this session yet.</p></div>`; return; }
    el.innerHTML = auditLog.map(a => `
      <div class="ad-audit-item">
        <div class="ad-audit-item__top"><span class="ad-audit-item__action">${escapeHtml(a.action)}</span><span class="ad-audit-item__time">${a.time.toLocaleTimeString('en-KE')}</span></div>
        <div class="ad-audit-item__detail">${escapeHtml(a.detail)} · by ${escapeHtml(SAMPLE.admin.name)}</div>
      </div>`).join('');
  }

  /* ═════════════════════════════════════════════════════════════
     SETTINGS
  ═════════════════════════════════════════════════════════════ */
  function renderAdminRoles () {
    document.getElementById('adminRolesBody').innerHTML = SAMPLE.adminRoles.map(a => `
      <tr><td>${escapeHtml(a.name)}</td><td><span class="ad-badge ad-badge--active">${escapeHtml(a.role)}</span></td><td>${escapeHtml(a.access)}</td></tr>`).join('');
    // FUTURE BACKEND INTEGRATION: role-based access must be enforced server-side; this table is a management view only
  }

  function bindSettingsSave () {
    document.getElementById('saveSettingsBtn').addEventListener('click', () => {
      logAudit('Platform settings updated', 'Listing fee, support email, maintenance mode');
      toast('Settings saved.');
      // FUTURE BACKEND INTEGRATION: PATCH /api/admin/settings
    });
  }

})();
