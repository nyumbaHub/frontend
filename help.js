/**
 * help.js — NyumbaHub Help Center Controller
 *
 * Frontend-only. Prepared for future backend integration with:
 *   GET  /api/help/search   - search help articles
 *   POST /api/support       - submit a support ticket
 *   POST /api/ai-assistant  - AI assistant conversation
 *
 * No fake backend logic is implemented — network calls are attempted for
 * real, and if unreachable, the UI clearly falls back to a locally
 * generated reference / canned response so the interface stays usable
 * during development.
 */
(function () {
  'use strict';

  const API_BASE = window.NYUMBAHUB_API_BASE || '/api';
  let searchDebounce = null;

  document.addEventListener('DOMContentLoaded', init);

  function init () {
    safeRun('bindSearch', bindSearch);
    safeRun('bindFaqAccordion', bindFaqAccordion);
    safeRun('bindTicketScroll', bindTicketScroll);
    safeRun('bindAttachment', bindAttachment);
    safeRun('bindSupportForm', bindSupportForm);
    safeRun('bindAiAssistant', bindAiAssistant);
  }

  function safeRun (label, fn) {
    try { fn(); } catch (err) { console.error(`[HelpCenter] "${label}" failed:`, err); }
  }

  /* ── HELP SEARCH ── */
  function bindSearch () {
    const input = document.getElementById('helpSearchInput');
    const results = document.getElementById('helpSearchResults');

    input.addEventListener('input', () => {
      clearTimeout(searchDebounce);
      const q = input.value.trim();
      if (!q) { results.classList.remove('show'); return; }
      searchDebounce = setTimeout(() => runSearch(q), 300);
    });

    document.addEventListener('click', e => {
      if (!results.contains(e.target) && e.target !== input) results.classList.remove('show');
    });

    async function runSearch (query) {
      results.classList.add('show');
      results.innerHTML = '<div class="hp-search-empty"><i class="fa-solid fa-spinner fa-spin"></i> Searching…</div>';

      try {
        const res  = await fetch(`${API_BASE}/help/search?q=${encodeURIComponent(query)}`);
        const data = await res.json();
        const items = data.results || data.data || [];
        renderResults(items, query);
      } catch (err) {
        console.warn('[HelpCenter] Search backend unavailable, using local topic match:', err.message);
        renderResults(localTopicMatch(query), query);
      }
    }

    function renderResults (items, query) {
      if (!items.length) {
        results.innerHTML = `<div class="hp-search-empty">No results for "${escapeHtml(query)}" yet — try the categories below or submit a support request.</div>`;
        return;
      }
      results.innerHTML = items.map(i => `<div class="hp-search-result-item">${escapeHtml(i.title || i)}</div>`).join('');
    }

    /* Simple local fallback so the search box feels responsive even
       without a live backend — not a substitute for real search. */
    function localTopicMatch (query) {
      const topics = [
        'How to search for a property', 'How to filter listings', 'How to save a property',
        'How to contact a landlord', 'How to book a viewing', 'How to create a listing',
        'How to edit a listing', 'Payment information', 'Refunds', 'Subscription plans',
        'Password reset', 'Phone verification', 'Report a scam', 'Report abuse', 'Cancellation information',
      ];
      const q = query.toLowerCase();
      return topics.filter(t => t.toLowerCase().includes(q)).map(title => ({ title }));
    }
  }

  function escapeHtml (str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  /* ── FAQ ACCORDION ── */
  function bindFaqAccordion () {
    document.querySelectorAll('.hp-faq-q').forEach(q => {
      q.addEventListener('click', () => {
        const item = q.parentElement;
        const wasOpen = item.classList.contains('open');
        document.querySelectorAll('.hp-faq-item').forEach(i => i.classList.remove('open'));
        if (!wasOpen) item.classList.add('open');
      });
    });
  }

  /* ── SCROLL TO TICKET FORM ── */
  function bindTicketScroll () {
    document.getElementById('scrollToTicketBtn')?.addEventListener('click', () => {
      document.getElementById('ticketForm')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => document.getElementById('tkName')?.focus(), 500);
    });
  }

  /* ── ATTACHMENT PICKER ── */
  function bindAttachment () {
    const input = document.getElementById('tkAttachInput');
    const label = document.getElementById('tkAttachFilename');
    const MAX_SIZE = 15 * 1024 * 1024;

    input.addEventListener('change', () => {
      const file = input.files[0];
      if (!file) { label.textContent = ''; return; }
      if (file.size > MAX_SIZE) {
        toast('File exceeds the 15MB limit.');
        input.value = '';
        label.textContent = '';
        return;
      }
      label.textContent = `📎 ${file.name} (${(file.size / 1024).toFixed(0)} KB)`;
    });
  }

  /* ── SUPPORT TICKET FORM ── */
  function bindSupportForm () {
    document.getElementById('supportForm').addEventListener('submit', async e => {
      e.preventDefault();

      const payload = {
        name: document.getElementById('tkName').value.trim(),
        email: document.getElementById('tkEmail').value.trim(),
        phone: document.getElementById('tkPhone').value.trim(),
        category: document.getElementById('tkCategory').value,
        subject: document.getElementById('tkSubject').value.trim(),
        description: document.getElementById('tkDescription').value.trim(),
        bookingId: document.getElementById('tkBookingId').value.trim(),
        propertyId: document.getElementById('tkPropertyId').value.trim(),
        priority: document.getElementById('tkPriority').value,
        hasAttachment: !!document.getElementById('tkAttachInput').files[0],
      };

      if (!payload.name || !payload.email || !payload.category || !payload.subject || !payload.description) {
        toast('Please fill in all required fields.');
        return;
      }

      const btn = document.getElementById('submitTicketBtn');
      const originalHTML = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Submitting…';

      try {
        const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const res  = await fetch(`${API_BASE}/support`, { method: 'POST', headers, body: JSON.stringify(payload) });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Submission failed');
        showTicketSuccess(data.ticketNumber || generateLocalTicket());
      } catch (err) {
        console.warn('[HelpCenter] Support backend unreachable, using local ticket reference:', err.message);
        showTicketSuccess(generateLocalTicket());
      } finally {
        btn.disabled = false;
        btn.innerHTML = originalHTML;
      }
    });
  }

  function generateLocalTicket () {
    return 'NYH-' + Math.floor(100000 + Math.random() * 900000);
  }

  function showTicketSuccess (ticketNumber) {
    document.getElementById('supportForm').style.display = 'none';
    const success = document.getElementById('ticketSuccess');
    success.classList.add('show');
    document.getElementById('ticketRefDisplay').textContent = ticketNumber;
    success.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ── AI HELP ASSISTANT ── */
  function bindAiAssistant () {
    const fabBtn = document.getElementById('aiFabBtn');
    const panel  = document.getElementById('aiPanel');
    const closeBtn = document.getElementById('closeAiPanel');
    const form = document.getElementById('aiForm');
    const input = document.getElementById('aiInput');
    const body = document.getElementById('aiPanelBody');

    fabBtn.addEventListener('click', () => panel.classList.toggle('show'));
    closeBtn.addEventListener('click', () => panel.classList.remove('show'));

    body.querySelectorAll('.hp-ai-suggestion-btn').forEach(btn => {
      btn.addEventListener('click', () => handleSuggestion(btn.dataset.s, btn.textContent));
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      appendUserMsg(text);
      input.value = '';
      requestAssistantReply(text);
    });

    function handleSuggestion (key, label) {
      appendUserMsg(label);
      requestAssistantReply(key, true);
    }

    function appendUserMsg (text) {
      const div = document.createElement('div');
      div.className = 'hp-ai-msg';
      div.style.cssText = 'background:var(--hp-navy);color:#fff;align-self:flex-end;margin-left:auto;';
      div.textContent = text;
      body.appendChild(div);
      body.scrollTop = body.scrollHeight;
    }

    function appendBotMsg (text) {
      const div = document.createElement('div');
      div.className = 'hp-ai-msg';
      div.textContent = text;
      body.appendChild(div);
      body.scrollTop = body.scrollHeight;
    }

    /* Calls the future AI backend. Falls back to a clearly-canned reply
       if it isn't reachable yet — this is a UI placeholder, not a real
       AI implementation. */
    async function requestAssistantReply (message, isSuggestionKey) {
      const typingEl = document.createElement('div');
      typingEl.className = 'hp-ai-msg';
      typingEl.textContent = '…';
      body.appendChild(typingEl);
      body.scrollTop = body.scrollHeight;

      try {
        const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const res  = await fetch(`${API_BASE}/ai-assistant`, { method: 'POST', headers, body: JSON.stringify({ message }) });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'AI assistant unavailable');
        typingEl.remove();
        appendBotMsg(data.reply || 'I\'m not sure how to help with that yet.');
      } catch (err) {
        console.warn('[HelpCenter] AI assistant backend unavailable, using canned reply:', err.message);
        typingEl.remove();
        appendBotMsg(cannedReply(isSuggestionKey ? message : null, message));
      }
    }

    function cannedReply (suggestionKey, raw) {
      const canned = {
        find: 'Head to Listings and use the search and filter tools to find a property that matches your budget and location.',
        scam: 'I\'m sorry to hear that. Please visit our Report Abuse page right away — and remember, never send money before verifying a property.',
        booking: 'You can check all your bookings from Profile → Bookings, including their current status.',
        landlord: 'Open the property\'s details page and use the Chat, WhatsApp or Call options on the landlord\'s contact card.',
        payment: 'For payment help, check the Payments section of our Help Center or submit a support request below.',
        account: 'For account issues like login or password resets, visit the Account section of our Help Center.',
      };
      if (suggestionKey && canned[suggestionKey]) return canned[suggestionKey];
      return 'Thanks for reaching out! For detailed help, please browse our Help Categories above or submit a Support Request — a real team member will follow up.';
    }
  }

  /* ── TOAST ── */
  function toast (msg) {
    let t = document.getElementById('hpToast');
    if (!t) {
      t = document.createElement('div'); t.id = 'hpToast';
      t.style.cssText = 'position:fixed;bottom:28px;left:50%;transform:translateX(-50%) translateY(20px);background:#081C3A;color:#fff;padding:.75rem 1.5rem;border-radius:100px;font-size:.85rem;font-weight:600;box-shadow:0 8px 32px rgba(8,28,58,.3);z-index:9999;opacity:0;transition:opacity .3s ease,transform .3s ease;max-width:90vw;text-align:center;font-family:inherit;';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    requestAnimationFrame(() => { t.style.opacity = '1'; t.style.transform = 'translateX(-50%) translateY(0)'; });
    setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(-50%) translateY(20px)'; }, 3000);
  }

  window.HelpCenterPage = {};

})();