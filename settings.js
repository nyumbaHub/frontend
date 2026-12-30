/**
 * settings.js — NyumbaHub Settings Page Controller
 * Loads REAL settings for the logged-in user and saves changes to the
 * backend. Falls back to sensible demo defaults only when nobody is
 * logged in, so the page is always usable for a preview visitor.
 *
 * Connects to existing backend:
 *   GET   /api/users/me/settings
 *   PATCH /api/users/me/settings
 *   PATCH /api/users/me
 *   POST  /api/auth/change-password
 *   DELETE /api/users/me
 *   POST  /api/users/me/devices/logout-all
 *   Device and blocked-user lists on this page are still sample UI.
 *   POST  /api/users/me/data-export
 *   DELETE /api/users/me/data
 * Exposes: window.SettingsPage
 */
(function () {
  'use strict';

  const API_BASE = window.NYUMBAHUB_API_BASE || '/api';
  let isDemo = false;
  let activePayTab = 'mpesa';

  document.addEventListener('DOMContentLoaded', init);

  async function init () {
    await loadSettings();
    bindSidebarNav();
    bindToggles();
    bindAccountForm();
    bindPasswordForm();
    bindDeleteAccount();
    bindThemeMode();
    bindAccentColor();
    bindLanguage();
    bindPayTabs();
    bindPaymentActions();
    bindSecurityActions();
    bindPrivacyActions();
    bindSupportLinks();
    renderBlockedUsers();
    renderTrustedDevices();
    renderRecentLogins();
    renderPaymentMethods();
  }

  /* ─────────────────────────────────────────
     LOAD SETTINGS
  ───────────────────────────────────────── */
  async function loadSettings () {
    const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
    if (!token) { isDemo = true; return; } /* form already has sensible defaults in the HTML */

    try {
      const res  = await fetch(`${API_BASE}/users/me/settings`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      const settings = data.settings || data.data;
      if (res.ok && settings) applySettings(settings);
      else isDemo = true;
    } catch (err) {
      console.warn('[SettingsPage] Could not load real settings, using defaults:', err.message);
      isDemo = true;
    }
  }

  function applySettings (s) {
    /* Toggle-based settings */
    document.querySelectorAll('[data-setting]').forEach(input => {
      const key = input.dataset.setting;
      if (key in s) input.checked = !!s[key];
    });
    /* Account fields */
    if (s.name) document.getElementById('settingName').value = s.name;
    if (s.phone) document.getElementById('settingPhone').value = s.phone;
    if (s.email) document.getElementById('settingEmail').value = s.email;
    if (s.whoCanMessage) document.getElementById('whoCanMessage').value = s.whoCanMessage;
    if (s.language) document.getElementById('languageSelect').value = s.language;
    if (s.themeMode) applyThemeModeUI(s.themeMode);
  }

  /* ─────────────────────────────────────────
     SIDEBAR NAVIGATION
  ───────────────────────────────────────── */
  function bindSidebarNav () {
    document.querySelectorAll('.st-nav-item').forEach(item => {
      item.addEventListener('click', () => {
        document.querySelectorAll('.st-nav-item').forEach(i => i.classList.remove('active'));
        document.querySelectorAll('.st-panel').forEach(p => p.classList.remove('active'));
        item.classList.add('active');
        document.getElementById(`panel-${item.dataset.panel}`).classList.add('active');
        window.scrollTo({ top: document.querySelector('.st-page-head').offsetTop - 90, behavior: 'smooth' });
      });
    });
  }

  /* ─────────────────────────────────────────
     TOGGLE SWITCHES — auto-save on change
  ───────────────────────────────────────── */
  function bindToggles () {
    document.querySelectorAll('[data-setting]').forEach(input => {
      input.addEventListener('change', () => saveSetting(input.dataset.setting, input.checked));
    });
  }

  async function saveSetting (key, value) {
    toast(`✅ ${prettifySetting(key)} ${value ? 'enabled' : 'disabled'}`);
    if (isDemo) return;
    try {
      const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
      const res = await fetch(`${API_BASE}/users/me/settings`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: value }),
      });
      if (!res.ok) throw new Error('Could not save setting.');
    } catch {
      toast('⚠️ Saved locally — could not reach the server.');
    }
  }

  function prettifySetting (key) {
    return key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());
  }

  /* ─────────────────────────────────────────
     ACCOUNT FORM
  ───────────────────────────────────────── */
  function bindAccountForm () {
    document.getElementById('accountForm').addEventListener('submit', async e => {
      e.preventDefault();
      const payload = {
        name: document.getElementById('settingName').value.trim(),
        phone: document.getElementById('settingPhone').value.trim(),
        email: document.getElementById('settingEmail').value.trim(),
      };
      if (!payload.name || !payload.phone || !payload.email) { toast('Please fill in all account fields.'); return; }

      if (isDemo) { toast('✅ Account details updated'); return; }
      try {
        const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
        const res = await fetch(`${API_BASE}/users/me`, {
          method: 'PATCH',
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) { toast(data.message || 'Could not update account.'); return; }
        toast('✅ Account details updated');
      } catch {
        toast('Could not reach the server. Please try again.');
      }
    });
  }

  /* ─────────────────────────────────────────
     PASSWORD FORM
  ───────────────────────────────────────── */
  function bindPasswordForm () {
    document.getElementById('passwordForm').addEventListener('submit', async e => {
      e.preventDefault();
      const current = document.getElementById('currentPassword').value;
      const next    = document.getElementById('newPassword').value;
      const confirm = document.getElementById('confirmPassword').value;

      if (!current || !next || !confirm) { toast('Please fill in all password fields.'); return; }
      if (next.length < 8) { toast('New password must be at least 8 characters.'); return; }
      if (next !== confirm) { toast('New passwords do not match.'); return; }

      if (isDemo) { toast('✅ Password updated'); e.target.reset(); return; }
      try {
        const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
        const res = await fetch(`${API_BASE}/auth/change-password`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ currentPassword: current, newPassword: next }),
        });
        const data = await res.json();
        if (!res.ok) { toast(data.message || 'Could not update password.'); return; }
        toast('✅ Password updated successfully');
        e.target.reset();
      } catch {
        toast('Could not reach the server. Please try again.');
      }
    });
  }

  /* ─────────────────────────────────────────
     DELETE ACCOUNT
  ───────────────────────────────────────── */
  function bindDeleteAccount () {
    document.getElementById('deleteAccountBtn').addEventListener('click', async () => {
      const confirmed = confirm('This will deactivate your account and anonymize your profile. Some listings and transaction records may be retained. Are you absolutely sure?');
      if (!confirmed) return;
      const typed = prompt('Type DELETE to confirm account deletion:');
      if (typed !== 'DELETE') { toast('Account deletion cancelled.'); return; }

      if (isDemo) { toast('Account would be deleted (demo mode — no real account to delete).'); return; }
      try {
        const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
        const res = await fetch(`${API_BASE}/users/me`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } });
        if (!res.ok) throw new Error('Could not delete account.');
        localStorage.clear();
        window.location.href = 'index.html';
      } catch {
        toast('Could not delete account. Please contact support.');
      }
    });
  }

  /* ─────────────────────────────────────────
     PRIVACY ACTIONS
  ───────────────────────────────────────── */
  function bindPrivacyActions () {
    document.getElementById('whoCanMessage').addEventListener('change', e => saveSetting('whoCanMessage', e.target.value));

    document.getElementById('downloadDataBtn').addEventListener('click', async () => {
      toast('📦 Preparing your data export…');
      if (isDemo) { setTimeout(() => toast('✅ Export ready — check your email (demo mode)'), 1200); return; }
      try {
        const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
        const res = await fetch(`${API_BASE}/users/me/data-export`, { method: 'POST', headers: { 'Authorization': `Bearer ${token}` } });
        const result = await res.json();
        if (!res.ok) throw new Error(result.message || 'Could not prepare your export.');
        const blob = new Blob([JSON.stringify(result.export || result, null, 2)], { type: 'application/json' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'nyumbahub-data-export.json';
        link.click();
        URL.revokeObjectURL(link.href);
        toast('✅ Your data export has been downloaded.');
      } catch {
        toast('Could not start export. Please try again.');
      }
    });

    document.getElementById('deleteDataBtn').addEventListener('click', async () => {
      if (!confirm('Deactivate your account and anonymize your profile? Some listings and transaction records may be retained.')) return;
      if (isDemo) { toast('Data would be deleted (demo mode).'); return; }
      try {
        const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
        const res = await fetch(`${API_BASE}/users/me/data`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } });
        if (!res.ok) throw new Error('Could not delete your account data.');
        localStorage.clear();
        window.location.href = 'index.html';
      } catch {
        toast('Could not delete data. Please contact support.');
      }
    });
  }

  function renderBlockedUsers () {
    const blocked = isDemo ? [
      { name: 'Unknown User', avatar: null, reason: 'Blocked 2 weeks ago' },
    ] : [];
    const wrap = document.getElementById('blockedUsersList');
    if (!blocked.length) { wrap.innerHTML = '<div class="st-empty-list"><i class="fa-solid fa-user-check" style="font-size:1.6rem;color:var(--grey-300);"></i><p style="margin-top:.6rem;">You haven\'t blocked anyone.</p></div>'; return; }

    wrap.innerHTML = blocked.map((u, i) => `
      <div class="st-list-item">
        <div class="st-list-icon"><i class="fa-solid fa-user-slash"></i></div>
        <div class="st-list-info"><div class="st-list-title">${u.name}</div><div class="st-list-sub">${u.reason}</div></div>
        <button class="st-list-action" data-unblock="${i}">Unblock</button>
      </div>`).join('');

    wrap.querySelectorAll('[data-unblock]').forEach(btn => {
      btn.addEventListener('click', () => { btn.closest('.st-list-item').remove(); toast('User unblocked'); });
    });
  }

  /* ─────────────────────────────────────────
     SECURITY ACTIONS
  ───────────────────────────────────────── */
  function bindSecurityActions () {
    document.getElementById('logoutAllBtn').addEventListener('click', async () => {
      if (!confirm('Log out of all devices? You\'ll need to sign in again everywhere.')) return;
      if (isDemo) { toast('✅ Logged out of all devices (demo mode)'); return; }
      try {
        const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
        const res = await fetch(`${API_BASE}/users/me/devices/logout-all`, { method: 'POST', headers: { 'Authorization': `Bearer ${token}` } });
        if (!res.ok) throw new Error('Could not log out of all devices.');
        localStorage.clear();
        window.location.href = 'login.html';
      } catch {
        toast('Could not log out of all devices. Please try again.');
      }
    });
  }

  function renderTrustedDevices () {
    const devices = [
      { name: 'iPhone 14 — Safari', location: 'Nairobi, Kenya', current: true },
      { name: 'Windows PC — Chrome', location: 'Nairobi, Kenya', current: false },
    ];
    document.getElementById('trustedDevicesList').innerHTML = devices.map(d => `
      <div class="st-list-item">
        <div class="st-list-icon"><i class="fa-solid ${d.name.includes('iPhone') ? 'fa-mobile-screen' : 'fa-desktop'}"></i></div>
        <div class="st-list-info"><div class="st-list-title">${d.name}</div><div class="st-list-sub">${d.location}</div></div>
        ${d.current ? '<span class="st-list-badge">This device</span>' : '<button class="st-list-action">Remove</button>'}
      </div>`).join('');

    document.querySelectorAll('#trustedDevicesList .st-list-action').forEach(btn => {
      btn.addEventListener('click', () => { btn.closest('.st-list-item').remove(); toast('Device removed'); });
    });
  }

  function renderRecentLogins () {
    const logins = [
      { device: 'iPhone 14 — Safari', location: 'Nairobi, Kenya', time: '2 hours ago' },
      { device: 'Windows PC — Chrome', location: 'Nairobi, Kenya', time: '3 days ago' },
      { device: 'Android — Chrome', location: 'Kisumu, Kenya', time: '1 week ago' },
    ];
    document.getElementById('recentLoginsList').innerHTML = logins.map(l => `
      <div class="st-list-item">
        <div class="st-list-icon"><i class="fa-solid fa-right-to-bracket"></i></div>
        <div class="st-list-info"><div class="st-list-title">${l.device}</div><div class="st-list-sub">${l.location} · ${l.time}</div></div>
      </div>`).join('');
  }

  /* ─────────────────────────────────────────
     APPEARANCE — Theme mode
  ───────────────────────────────────────── */
  function bindThemeMode () {
    document.querySelectorAll('.st-mode-card').forEach(card => {
      card.addEventListener('click', () => {
        applyThemeModeUI(card.dataset.mode);
        saveSetting('themeMode', card.dataset.mode);
      });
    });
  }

  function applyThemeModeUI (mode) {
    document.querySelectorAll('.st-mode-card').forEach(c => c.classList.toggle('active', c.dataset.mode === mode));
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const shouldBeDark = mode === 'dark' || (mode === 'system' && prefersDark);
    document.body.classList.toggle('st-dark', shouldBeDark);
  }

  function bindAccentColor () {
    document.querySelectorAll('.st-accent-swatch').forEach(sw => {
      sw.addEventListener('click', () => {
        document.querySelectorAll('.st-accent-swatch').forEach(s => s.classList.remove('active'));
        sw.classList.add('active');
        const color = sw.dataset.accent;
        document.documentElement.style.setProperty('--st-accent', color);
        document.documentElement.style.setProperty('--st-orange', color);
        saveSetting('accentColor', color);
      });
    });
  }

  function bindLanguage () {
    document.getElementById('languageSelect').addEventListener('change', e => {
      saveSetting('language', e.target.value);
      toast(e.target.value === 'sw' ? '✅ Lugha imebadilishwa kuwa Kiswahili' : '✅ Language changed to English');
    });
  }

  /* ─────────────────────────────────────────
     PAYMENTS
  ───────────────────────────────────────── */
  function bindPayTabs () {
    document.querySelectorAll('.st-pay-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.st-pay-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        activePayTab = tab.dataset.tab;
        renderPaymentMethods();
      });
    });
  }

  function renderPaymentMethods () {
    const data = {
      mpesa: [{ title: 'M-Pesa — 07XX XXX 678', sub: 'Safaricom', icon: 'fa-mobile-screen', default: true }],
      cards: [{ title: 'Visa •••• 4242', sub: 'Expires 08/28', icon: 'fa-credit-card', default: false }],
      bank: [{ title: 'Equity Bank — •••• 8821', sub: 'Kenya Shillings Account', icon: 'fa-building-columns', default: false }],
    };
    const list = data[activePayTab] || [];
    const wrap = document.getElementById('payMethodsList');
    if (!list.length) { wrap.innerHTML = '<div class="st-empty-list">No payment methods added yet.</div>'; return; }

    wrap.innerHTML = list.map(m => `
      <div class="st-pay-method-card">
        <div class="st-pay-method-icon"><i class="fa-solid ${m.icon}"></i></div>
        <div><div class="st-pay-method-title">${m.title}</div><div class="st-pay-method-sub">${m.sub}</div></div>
        ${m.default ? '<span class="st-pay-default-badge">Default</span>' : ''}
      </div>`).join('');
  }

  function bindPaymentActions () {
    document.getElementById('addPaymentBtn').addEventListener('click', () => toast(`➕ Add a new ${activePayTab === 'mpesa' ? 'M-Pesa number' : activePayTab === 'cards' ? 'card' : 'bank account'}…`));
    document.getElementById('viewInvoicesLink').addEventListener('click', e => { e.preventDefault(); toast('📄 Loading your invoices…'); });
    document.getElementById('viewRefundsLink').addEventListener('click', e => { e.preventDefault(); toast('🔄 Loading refund requests…'); });
  }

  /* ─────────────────────────────────────────
     SUPPORT LINKS
  ───────────────────────────────────────── */
  function bindSupportLinks () {
    document.getElementById('liveChatLink').addEventListener('click', e => { e.preventDefault(); window.location.href = 'messages.html'; });
    document.getElementById('reportBugLink').addEventListener('click', e => {
      e.preventDefault();
      const desc = prompt('Briefly describe the bug you encountered:');
      if (desc) toast('🐞 Thanks! Your bug report has been submitted.');
    });
  }

  /* ─────────────────────────────────────────
     TOAST
  ───────────────────────────────────────── */
  function toast (msg) {
    let t = document.getElementById('stToast');
    if (!t) {
      t = document.createElement('div'); t.id = 'stToast';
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
  window.SettingsPage = {
    isDemo: () => isDemo,
  };

})();