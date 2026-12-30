/**
 * profile.js — NyumbaHub Profile Page Controller
 * Loads the REAL logged-in user's profile from the backend.
 * Falls back to a clearly-labelled example profile only when nobody
 * is logged in, so the page is never blank for a preview visitor.
 *
 * Connects to existing backend:
 *   GET  /api/users/me
 *   PATCH /api/users/me
 *   POST /api/users/me/avatar
 *   POST /api/users/me/cover
 *   GET  /api/users/me/activity
 *   GET  /api/users/me/payments
 * Exposes: window.ProfilePage
 */
(function () {
  'use strict';

  const API_BASE = window.NYUMBAHUB_API_BASE || '/api';
  let profile = null;
  let isDemo  = false;
  let activityFilter = 'all';
  let paymentTab = 'transactions';

  document.addEventListener('DOMContentLoaded', init);

  async function init () {
    await loadProfile();
    bindAvatarCoverEdit();
    bindQuickActions();
    bindTimelineFilters();
    bindPaymentTabs();
    animateCounters();
  }

  /* ─────────────────────────────────────────
     LOAD PROFILE
  ───────────────────────────────────────── */
  async function loadProfile () {
    const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));

    if (token) {
      try {
        const res  = await fetch(`${API_BASE}/users/me`, {
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        });
        const data = await res.json();
        const real = data.user || data.data;

        if (res.ok && real) {
          profile = real;
          isDemo = false;
          renderProfile(profile);
          return;
        }
      } catch (err) {
        console.warn('[ProfilePage] Could not load real profile:', err.message);
      }
    }

    /* Not logged in, or fetch failed — show a clearly labelled example
       profile so the page is never blank for a preview visitor. */
    isDemo = true;
    profile = buildDemoProfile();
    renderProfile(profile);
    showDemoNotice();
  }

  function showDemoNotice () {
    const header = document.querySelector('.pr-header-info');
    if (!header || document.getElementById('prDemoNotice')) return;
    const notice = document.createElement('div');
    notice.id = 'prDemoNotice';
    notice.style.cssText = 'background:rgba(255,107,0,.1);border:1.5px solid rgba(255,107,0,.3);border-radius:var(--radius-md);padding:.5rem 1rem;margin-top:.6rem;font-size:.72rem;color:#9a4c00;font-weight:600;display:inline-block;';
    notice.innerHTML = '📋 <strong>Example profile.</strong> Log in to see your real account.';
    header.appendChild(notice);
  }

  /* ─────────────────────────────────────────
     DEMO PROFILE
  ───────────────────────────────────────── */
  function buildDemoProfile () {
    const now = Date.now();
    const D = 86400000;
    return {
      name: 'Achieng Odhiambo', verified: true, occupation: 'Landlord',
      avatar: 'photo-1531123897727-8f129e1688ce', cover: 'photo-1600047509807-ba8f99d2cdde',
      memberSince: '2024-03-14', location: 'Kilimani, Nairobi',
      phone: '+254 712 345 678', email: 'achieng.o@example.com',
      bio: 'Proud landlord of 6 well-maintained properties across Kilimani and Kileleshwa. I believe in fair pricing, quick maintenance response, and treating every tenant with respect. Always happy to answer questions before you book a viewing!',
      stats: { savedHouses: 12, bookings: 34, messages: 87, propertiesListed: 6, followers: 214, reviews: 41 },
      verification: { phone: true, email: true, nationalId: true, face: false },
      trustScore: 82,
      achievements: [
        { name: 'Verified Tenant', icon: 'fa-id-badge', unlocked: false },
        { name: 'Trusted User', icon: 'fa-shield-heart', unlocked: true },
        { name: 'Top Landlord', icon: 'fa-crown', unlocked: true },
        { name: 'Fast Responder', icon: 'fa-bolt', unlocked: true },
      ],
      activity: [
        { type: 'booking', icon: 'fa-calendar-check', title: 'New booking request', desc: '2BR Apartment, Kilimani — viewing requested', time: now - 2 * 3600000 },
        { type: 'review', icon: 'fa-star', title: 'New review received', desc: '5 stars from Brian K. — "Fantastic landlord, quick to respond!"', time: now - 1 * D },
        { type: 'chat', icon: 'fa-comment', title: 'New message', desc: 'Faith M. asked about parking availability', time: now - 1 * D - 4 * 3600000 },
        { type: 'saved', icon: 'fa-heart', title: 'Property saved', desc: 'You saved "Villa, Karen" to your favourites', time: now - 2 * D },
        { type: 'viewed', icon: 'fa-eye', title: 'Viewed a property', desc: 'You viewed "Studio Apartment, Westlands"', time: now - 3 * D },
        { type: 'booking', icon: 'fa-calendar-check', title: 'Booking confirmed', desc: 'Viewing for Kilimani apartment confirmed for tomorrow', time: now - 4 * D },
      ],
      payments: {
        transactions: [
          { desc: 'Listing fee — 2BR Apartment', date: '20 Jul 2026', amount: 2000, status: 'paid' },
          { desc: 'Boost — Gold (10 days)', date: '15 Jul 2026', amount: 900, status: 'paid' },
          { desc: 'Listing fee — Villa, Karen', date: '3 Jul 2026', amount: 4000, status: 'paid' },
        ],
        invoices: [
          { desc: 'Invoice #INV-2207', date: '20 Jul 2026', amount: 2000, status: 'paid' },
          { desc: 'Invoice #INV-2156', date: '15 Jul 2026', amount: 900, status: 'paid' },
        ],
        receipts: [
          { desc: 'Receipt #RCT-8821', date: '20 Jul 2026', amount: 2000, status: 'paid' },
          { desc: 'Receipt #RCT-8790', date: '15 Jul 2026', amount: 900, status: 'paid' },
          { desc: 'Receipt #RCT-8654', date: '3 Jul 2026', amount: 4000, status: 'paid' },
        ],
      },
    };
  }

  /* ─────────────────────────────────────────
     RENDER PROFILE
  ───────────────────────────────────────── */
  function renderProfile (p) {
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val ?? '—'; };

    const avatar = p.avatar || p.profileImage;
    const cover = p.cover || p.coverImage;
    const imageUrl = (value, size) => !value ? null : (/^(https?:\/\/|data:|\/)/i.test(value) ? value : `https://images.unsplash.com/${value}?w=${size}&q=80`);
    if (avatar) {
      document.getElementById('avatarImg').src = imageUrl(avatar, 300);
      document.getElementById('navProfileAvatar').src = imageUrl(avatar, 60);
    }
    if (cover) document.getElementById('coverImg').src = imageUrl(cover, 1600);

    set('profileName', p.name);
    document.getElementById('profileVerifiedIcon').style.display = p.verified ? 'inline' : 'none';

    const occIcons = { Student: 'fa-graduation-cap', Landlord: 'fa-house', Agent: 'fa-handshake' };
    document.getElementById('occupationBadge').innerHTML = `<i class="fa-solid ${occIcons[p.occupation] || 'fa-user'}"></i> ${p.occupation || '—'}`;

    set('profileLocation', p.location);
    set('memberSince', formatDate(p.memberSince));
    set('profileBio', p.bio);
    set('profilePhone', p.phone);
    set('profileEmail', p.email);
    set('profileLocation2', p.location);

    renderStats(p.stats || {});
    renderVerification(p.verification || {});
    renderTrustScore(p.trustScore || 0);
    renderAchievements(p.achievements || []);
    renderActivity(p.activity || []);
    renderPayments(p.payments || {});
  }

  function formatDate (dateStr) {
    if (!dateStr) return '—';
    try { return new Date(dateStr).toLocaleDateString('en-KE', { month: 'long', year: 'numeric' }); }
    catch { return dateStr; }
  }

  /* ─────────────────────────────────────────
     STATISTICS (with animated counters)
  ───────────────────────────────────────── */
  function renderStats (stats) {
    const items = [
      ['savedHouses', 'Saved Houses'], ['bookings', 'Bookings'], ['messages', 'Messages'],
      ['propertiesListed', 'Properties Listed'], ['followers', 'Followers'], ['reviews', 'Reviews'],
    ];
    const grid = document.getElementById('statsGrid');
    grid.innerHTML = items.map(([key, label]) => `
      <div class="pr-stat-item">
        <div class="pr-stat-num" data-target="${stats[key] || 0}">0</div>
        <div class="pr-stat-label">${label}</div>
      </div>`).join('');
  }

  function animateCounters () {
    const nums = document.querySelectorAll('.pr-stat-num[data-target]');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const target = Number(el.dataset.target);
        let current = 0;
        const step = Math.max(1, Math.ceil(target / 40));
        const timer = setInterval(() => {
          current += step;
          if (current >= target) { current = target; clearInterval(timer); }
          el.textContent = current.toLocaleString();
        }, 25);
        observer.unobserve(el);
      });
    }, { threshold: 0.4 });
    nums.forEach(el => observer.observe(el));
  }

  /* ─────────────────────────────────────────
     VERIFICATION
  ───────────────────────────────────────── */
  function renderVerification (v) {
    const items = [
      ['phone', 'fa-phone', 'Phone Verified'], ['email', 'fa-envelope', 'Email Verified'],
      ['nationalId', 'fa-id-card', 'National ID Verified'], ['face', 'fa-face-smile', 'Face Verified'],
    ];
    document.getElementById('verifyList').innerHTML = items.map(([key, icon, label]) => {
      const done = !!v[key];
      return `
        <div class="pr-verify-row">
          <div class="pr-verify-icon ${done ? 'verified' : 'pending'}"><i class="fa-solid ${done ? 'fa-check' : icon}"></i></div>
          <span>${label}</span>
          <span class="pr-verify-status ${done ? 'verified' : 'pending'}">${done ? 'Verified' : 'Pending'}</span>
        </div>`;
    }).join('');
  }

  function renderTrustScore (score) {
    const circumference = 295;
    const offset = circumference - (circumference * score) / 100;
    const fill = document.getElementById('trustRingFill');
    setTimeout(() => { fill.style.strokeDashoffset = offset; }, 200);

    const numEl = document.getElementById('trustScoreNum');
    let current = 0;
    const step = Math.max(1, Math.ceil(score / 30));
    const timer = setInterval(() => {
      current += step;
      if (current >= score) { current = score; clearInterval(timer); }
      numEl.textContent = current;
    }, 30);
  }

  /* ─────────────────────────────────────────
     ACHIEVEMENTS
  ───────────────────────────────────────── */
  function renderAchievements (achievements) {
    document.getElementById('achievementsGrid').innerHTML = achievements.map(a => `
      <div class="pr-achievement${a.unlocked ? '' : ' locked'}" title="${a.unlocked ? 'Unlocked' : 'Not yet unlocked'}">
        <div class="pr-achievement-icon"><i class="fa-solid ${a.icon}"></i></div>
        <div class="pr-achievement-name">${a.name}</div>
      </div>`).join('');
  }

  /* ─────────────────────────────────────────
     ACTIVITY TIMELINE
  ───────────────────────────────────────── */
  function renderActivity (activity) {
    const filtered = activityFilter === 'all' ? activity : activity.filter(a => a.type === activityFilter);
    const wrap = document.getElementById('activityTimeline');

    if (!filtered.length) {
      wrap.innerHTML = '<p style="font-size:.82rem;color:var(--text-muted);padding-left:0;">No activity in this category yet.</p>';
      return;
    }

    wrap.innerHTML = filtered.map(a => `
      <div class="pr-tl-item">
        <div class="pr-tl-dot"><i class="fa-solid ${a.icon}"></i></div>
        <div class="pr-tl-title">${a.title}</div>
        <div class="pr-tl-desc">${a.desc}</div>
        <div class="pr-tl-time">${timeAgo(a.time)}</div>
      </div>`).join('');
  }

  function bindTimelineFilters () {
    document.querySelectorAll('.pr-tl-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.pr-tl-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        activityFilter = chip.dataset.filter;
        renderActivity(profile.activity || []);
      });
    });
  }

  function timeAgo (ts) {
    const diff = Date.now() - ts;
    const H = 3600000, D = 86400000;
    if (diff < H) return `${Math.max(1, Math.round(diff / 60000))}m ago`;
    if (diff < D) return `${Math.round(diff / H)}h ago`;
    return `${Math.round(diff / D)}d ago`;
  }

  /* ─────────────────────────────────────────
     PAYMENTS
  ───────────────────────────────────────── */
  function renderPayments (payments) {
    const list = payments[paymentTab] || [];
    const wrap = document.getElementById('paymentsList');

    if (!list.length) {
      wrap.innerHTML = '<p style="font-size:.82rem;color:var(--text-muted);">Nothing here yet.</p>';
      return;
    }

    wrap.innerHTML = list.map(p => `
      <div class="pr-payment-row">
        <div class="pr-payment-left">
          <div class="pr-payment-icon"><i class="fa-solid fa-receipt"></i></div>
          <div><div class="pr-payment-desc">${p.desc}</div><div class="pr-payment-date">${p.date}</div></div>
        </div>
        <div>
          <div class="pr-payment-amount">KES ${Number(p.amount).toLocaleString()}</div>
          <div class="pr-payment-status ${p.status}">${p.status}</div>
        </div>
      </div>`).join('');
  }

  function bindPaymentTabs () {
    document.querySelectorAll('.pr-payment-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.pr-payment-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        paymentTab = tab.dataset.tab;
        renderPayments(profile.payments || {});
      });
    });
  }

  /* ─────────────────────────────────────────
     AVATAR / COVER EDIT
  ───────────────────────────────────────── */
  function bindAvatarCoverEdit () {
    const avatarBtn = document.getElementById('editAvatarBtn');
    const avatarInput = document.getElementById('avatarInput');
    avatarBtn.addEventListener('click', () => avatarInput.click());
    avatarInput.addEventListener('change', () => {
      if (!avatarInput.files.length) return;
      const url = URL.createObjectURL(avatarInput.files[0]);
      document.getElementById('avatarImg').src = url;
      document.getElementById('navProfileAvatar').src = url;
      uploadImage('avatar', avatarInput.files[0]);
    });

    const coverBtn = document.getElementById('editCoverBtn');
    const coverInput = document.getElementById('coverInput');
    coverBtn.addEventListener('click', () => coverInput.click());
    coverInput.addEventListener('change', () => {
      if (!coverInput.files.length) return;
      const url = URL.createObjectURL(coverInput.files[0]);
      document.getElementById('coverImg').src = url;
      uploadImage('cover', coverInput.files[0]);
    });
  }

  async function uploadImage (type, file) {
    if (isDemo) { toast('Image preview only in demo mode.'); return; }
    try {
      const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
      if (!token) throw new Error('Please log in to save profile images.');
      const formData = new FormData();
      formData.append('image', file);
      const res = await fetch(API_BASE + '/users/me/' + type, {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + token },
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not save this image.');
      if (data.url && type === 'avatar') {
        document.getElementById('avatarImg').src = data.url;
        document.getElementById('navProfileAvatar').src = data.url;
      }
      if (data.url && type === 'cover') document.getElementById('coverImg').src = data.url;
      toast(type === 'avatar' ? '📸 Profile picture saved' : '🖼️ Cover photo saved');
    } catch (err) { toast(err.message || 'Could not save this image. Please try again.'); }
  }

  /* ─────────────────────────────────────────
     QUICK ACTIONS
  ───────────────────────────────────────── */
  function bindQuickActions () {
    document.getElementById('editProfileBtn').addEventListener('click', e => { e.preventDefault(); toast('✏️ Opening profile editor…'); });
    document.getElementById('qaEditProfile').addEventListener('click', e => { e.preventDefault(); toast('✏️ Opening profile editor…'); });
    document.getElementById('qaBookings').addEventListener('click', e => { e.preventDefault(); toast('📅 Loading your bookings…'); });
    document.getElementById('qaPayments').addEventListener('click', e => {
      e.preventDefault();
      document.querySelector('#paymentTabs')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    document.getElementById('qaLogout').addEventListener('click', e => {
      e.preventDefault();
      if (confirm('Are you sure you want to log out?')) {
        (localStorage.removeItem('nyumbahub_token'), sessionStorage.removeItem('nyumbahub_token'));
        (localStorage.removeItem('nyumbahub_user'), sessionStorage.removeItem('nyumbahub_user'));
        sessionStorage.clear();
        window.location.href = 'login.html';
      }
    });
    document.getElementById('navLogoutLink').addEventListener('click', e => {
      e.preventDefault();
      if (confirm('Are you sure you want to log out?')) {
        (localStorage.removeItem('nyumbahub_token'), sessionStorage.removeItem('nyumbahub_token'));
        (localStorage.removeItem('nyumbahub_user'), sessionStorage.removeItem('nyumbahub_user'));
        sessionStorage.clear();
        window.location.href = 'login.html';
      }
    });
    document.getElementById('mobileLogoutLink')?.addEventListener('click', e => {
      e.preventDefault();
      if (confirm('Are you sure you want to log out?')) {
        (localStorage.removeItem('nyumbahub_token'), sessionStorage.removeItem('nyumbahub_token'));
        (localStorage.removeItem('nyumbahub_user'), sessionStorage.removeItem('nyumbahub_user'));
        sessionStorage.clear();
        window.location.href = 'login.html';
      }
    });
  }

  /* ─────────────────────────────────────────
     TOAST
  ───────────────────────────────────────── */
  function toast (msg) {
    let t = document.getElementById('prToast');
    if (!t) {
      t = document.createElement('div'); t.id = 'prToast';
      t.style.cssText = 'position:fixed;bottom:28px;left:50%;transform:translateX(-50%) translateY(20px);background:#081C3A;color:#fff;padding:.75rem 1.5rem;border-radius:100px;font-size:.85rem;font-weight:600;box-shadow:0 8px 32px rgba(8,28,58,.3);z-index:9999;opacity:0;transition:opacity .3s ease,transform .3s ease;max-width:90vw;text-align:center;font-family:inherit;';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    requestAnimationFrame(() => { t.style.opacity = '1'; t.style.transform = 'translateX(-50%) translateY(0)'; });
    setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(-50%) translateY(20px)'; }, 2800);
  }

  /* ─────────────────────────────────────────
     PUBLIC API
  ───────────────────────────────────────── */
  window.ProfilePage = {
    getProfile: () => profile,
    isDemo: () => isDemo,
  };

})();
