/**
 * messages.js — NyumbaHub Messaging Page Controller
 * Loads REAL conversations for the logged-in user from the backend.
 * Falls back to a clearly-labelled example inbox only when nobody is
 * logged in, so the UI is never blank for a preview visitor.
 *
 * Connects to existing backend:
 *   GET  /api/messages/conversations
 *   POST /api/messages
 *   POST /api/messages/:conversationId/read
 * Exposes: window.MessagesPage
 */
(function () {
  'use strict';

  const API_BASE = window.NYUMBAHUB_API_BASE || '/api';

  let conversations   = [];
  let activeConvo      = null;
  let activeFilter      = 'all';
  let searchTerm         = '';
  let isDemo               = false;
  let typingTimeout         = null;

  document.addEventListener('DOMContentLoaded', init);

  async function init () {
    await loadConversations();
    bindFilters();
    bindSearch();
    bindComposer();
    bindAttachMenu();
    bindEmojiPicker();
    bindSmartActions();
    bindChatHeaderActions();
    bindBookingReminder();
    bindAiAssistant();
    bindMobileBack();
  }

  /* ─────────────────────────────────────────
     LOAD CONVERSATIONS
  ───────────────────────────────────────── */
  async function loadConversations () {
    const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));

    if (token) {
      try {
        const res = await fetch(API_BASE + '/messages/conversations', {
          headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Could not load conversations.');
        conversations = Array.isArray(data.conversations) ? data.conversations : Array.isArray(data.data) ? data.data : [];
        const requestedId = ensureRequestedConversation();
        isDemo = false;
        renderConvoList();
        if (requestedId) await openConversation(requestedId);
        return;
      } catch (err) {
        console.warn('[MessagesPage] Could not load real conversations:', err.message);
        conversations = [];
      }
      isDemo = false;
      renderConvoList();
      return;
    }

    /* Preview visitors without an account see a clearly labelled example inbox. */
    isDemo = true;
    conversations = buildDemoConversations();
    renderConvoList();
  }
  function ensureRequestedConversation () {
    const params = new URLSearchParams(window.location.search);
    const participantId = Number(params.get('to'));
    if (!participantId) return null;
    const propertyId = Number(params.get('property')) || 0;
    const id = String(participantId) + ':' + String(propertyId);
    if (!conversations.some(convo => String(convo.id) === id)) {
      conversations.unshift({
        id, participantId, propertyId: propertyId || null,
        name: params.get('name') || 'Property owner', avatar: null, verified: false, online: false,
        lastMessage: 'Start a conversation', time: Date.now(), unread: 0, tag: propertyId ? 'booking' : 'general',
        property: propertyId ? { title: 'Property inquiry', price: '', img: null, status: 'pending' } : null,
        messages: [],
      });
    }
    return id;
  }

  /* ─────────────────────────────────────────
     DEMO DATA — clearly example, matches spec closely
  ───────────────────────────────────────── */
  function buildDemoConversations () {
    const now = Date.now();
    const H = 3600000, D = 86400000;
    return [
      {
        id: 'c1', name: 'Samuel Otieno', avatar: 'photo-1507003211169-0a1dd7228f2d', verified: true, online: true,
        lastMessage: 'Sure, the viewing is confirmed for tomorrow at 10:00 AM 👍', time: now - 12 * 60000, unread: 2, tag: 'booking',
        property: { title: 'Modern Bedsitter, Maseno', price: 'KES 8,000/mo', img: 'photo-1502672260266-1c1ef2d93688', status: 'confirmed' },
        bookingReminder: 'Tomorrow, 10:00 AM',
        messages: [
          { mine: false, text: 'Hi! Is the bedsitter near Maseno University still available?', time: now - 1 * D - 3 * H },
          { mine: true, text: 'Yes it is! Would you like to schedule a viewing?', time: now - 1 * D - 2 * H, seen: true },
          { mine: false, text: 'Yes please, is tomorrow morning okay?', time: now - 1 * D - 1 * H },
          { mine: true, text: 'Sure, the viewing is confirmed for tomorrow at 10:00 AM 👍', time: now - 12 * 60000, seen: false },
        ],
      },
      {
        id: 'c2', name: 'Faith Wanjiru', avatar: 'photo-1589156280159-27698a70f29e', verified: true, online: false,
        lastMessage: 'Thank you for the payment! Receipt has been generated.', time: now - 3 * H, unread: 0, tag: 'booking',
        property: { title: '2BR Apartment, Kilimani', price: 'KES 45,000/mo', img: 'photo-1560518883-ce09059eeffa', status: 'pending' },
        messages: [
          { mine: false, text: 'Good afternoon! Just confirming your viewing request.', time: now - 2 * D },
          { mine: true, text: 'Yes, confirmed. Looking forward to it.', time: now - 2 * D + 30 * 60000, seen: true },
          { photo: 'photo-1600047509807-ba8f99d2cdde', mine: false, time: now - 1 * D },
          { mine: false, text: 'Here\'s a photo of the living room for reference.', time: now - 1 * D + 60000 },
          { mine: true, text: 'Thank you for the payment! Receipt has been generated.', time: now - 3 * H, seen: true },
        ],
      },
      {
        id: 'c3', name: 'NyumbaHub Support', avatar: null, verified: true, online: true,
        lastMessage: 'Your AI Duplicate Detection alert has been resolved.', time: now - 1 * D, unread: 1, tag: 'support',
        property: null,
        messages: [
          { mine: false, text: 'Hi, we noticed a possible duplicate image alert on your recent listing.', time: now - 1 * D - 1 * H },
          { mine: true, text: 'Oh, I uploaded the same photo twice by mistake. Fixed now.', time: now - 1 * D - 30 * 60000, seen: true },
          { mine: false, text: 'Your AI Duplicate Detection alert has been resolved.', time: now - 1 * D, seen: false },
        ],
      },
      {
        id: 'c4', name: 'James Otieno', avatar: 'photo-1531123897727-8f129e1688ce', verified: false, online: false,
        lastMessage: 'Voice message', time: now - 2 * D, unread: 0, tag: 'general',
        property: { title: 'Studio Apartment, Westlands', price: 'KES 25,000/mo', img: 'photo-1522708323590-d24dbb6b0267', status: 'cancelled' },
        messages: [
          { mine: false, text: 'Is this still available for viewing this weekend?', time: now - 3 * D },
          { mine: true, voice: true, duration: '0:24', time: now - 2 * D, seen: true },
        ],
      },
    ];
  }

  /* ─────────────────────────────────────────
     RENDER CONVERSATION LIST
  ───────────────────────────────────────── */
  function renderConvoList () {
    document.getElementById('convoSkeleton').style.display = 'none';
    const listEl = document.getElementById('convoList');
    listEl.style.display = 'block';

    const filtered = getFilteredConversations();
    updateFilterCounts();

    if (!filtered.length) {
      listEl.innerHTML = '<div class="ms-empty-convo"><i class="fa-regular fa-comment-dots" style="font-size:2rem;color:var(--grey-300);"></i><p style="margin-top:.8rem;">No conversations found.</p></div>';
      return;
    }

    listEl.innerHTML = filtered.map(c => {
      const avatarSrc = c.avatar ? (/^(https?:\/\/|\/)/i.test(c.avatar) ? c.avatar : `https://images.unsplash.com/${c.avatar}?w=100&q=80`) : 'https://ui-avatars.com/api/?name=NyumbaHub+Support&background=081C3A&color=fff';
      return `
      <div class="ms-convo-item${!c.unread ? '' : ' unread'}${activeConvo?.id === c.id ? ' active' : ''}" data-id="${c.id}">
        <div class="ms-convo-avatar-wrap">
          <img class="ms-convo-avatar" src="${avatarSrc}" alt="${escapeHtml(c.name)}">
          ${c.online ? '<span class="ms-online-dot"></span>' : ''}
          ${c.verified ? '<span class="ms-verified-dot"><i class="fa-solid fa-check"></i></span>' : ''}
        </div>
        <div class="ms-convo-body">
          <div class="ms-convo-top-row">
            <span class="ms-convo-name">${escapeHtml(c.name)}</span>
            <span class="ms-convo-time">${formatTime(c.time)}</span>
          </div>
          <div class="ms-convo-bottom-row">
            <span class="ms-convo-last">${escapeHtml(c.lastMessage)}</span>
            ${c.unread ? `<span class="ms-unread-badge">${c.unread}</span>` : ''}
          </div>
          ${c.tag === 'booking' ? '<span class="ms-convo-tag ms-convo-tag--booking"><i class="fa-regular fa-calendar"></i> Booking</span>' : ''}
          ${c.tag === 'support' ? '<span class="ms-convo-tag ms-convo-tag--support"><i class="fa-solid fa-headset"></i> Support</span>' : ''}
        </div>
      </div>`;
    }).join('');

    listEl.querySelectorAll('.ms-convo-item').forEach(item => {
      item.addEventListener('click', () => openConversation(item.dataset.id));
    });
  }

  function getFilteredConversations () {
    let r = [...conversations];
    if (activeFilter === 'unread') r = r.filter(c => c.unread > 0);
    else if (activeFilter === 'bookings') r = r.filter(c => c.tag === 'booking');
    else if (activeFilter === 'support') r = r.filter(c => c.tag === 'support');

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      r = r.filter(c => c.name.toLowerCase().includes(q) || (c.lastMessage || '').toLowerCase().includes(q));
    }
    return r.sort((a, b) => b.time - a.time);
  }

  function updateFilterCounts () {
    document.querySelectorAll('.ms-filter-chip').forEach(chip => {
      const f = chip.dataset.filter;
      let count;
      if (f === 'all') count = conversations.length;
      else if (f === 'unread') count = conversations.filter(c => c.unread > 0).length;
      else count = conversations.filter(c => c.tag === f.replace('bookings', 'booking')).length;

      let countEl = chip.querySelector('.count');
      if (count > 0) {
        if (!countEl) { countEl = document.createElement('span'); countEl.className = 'count'; chip.appendChild(countEl); }
        countEl.textContent = count;
      } else if (countEl) countEl.remove();
    });
  }

  function bindFilters () {
    document.querySelectorAll('.ms-filter-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.ms-filter-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        activeFilter = chip.dataset.filter;
        renderConvoList();
      });
    });
  }

  function bindSearch () {
    const input = document.getElementById('convoSearch');
    let debounce;
    input.addEventListener('input', () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => { searchTerm = input.value.trim(); renderConvoList(); }, 200);
    });
  }

  /* ─────────────────────────────────────────
     OPEN A CONVERSATION
  ───────────────────────────────────────── */
  async function openConversation (id) {
    const convo = conversations.find(c => c.id === id);
    if (!convo) return;

    activeConvo = convo;
    convo.unread = 0; /* mark read locally */
    renderConvoList();
    markConversationRead(id);

    document.getElementById('noChatSelected').style.display = 'none';
    document.getElementById('activeChatWrap').style.display = 'flex';

    /* Header */
    const avatarSrc = convo.avatar ? (/^(https?:\/\/|\/)/i.test(convo.avatar) ? convo.avatar : `https://images.unsplash.com/${convo.avatar}?w=100&q=80`) : 'https://ui-avatars.com/api/?name=NyumbaHub+Support&background=081C3A&color=fff';
    document.getElementById('chatHeaderAvatar').src = avatarSrc;
    document.getElementById('chatHeaderName').textContent = convo.name;
    document.getElementById('chatHeaderVerified').style.display = convo.verified ? 'inline' : 'none';
    document.getElementById('chatHeaderStatus').textContent = convo.online ? 'Online' : 'Offline';
    document.getElementById('chatHeaderStatus').style.color = convo.online ? 'var(--green)' : 'var(--text-muted)';

    /* Property strip */
    const stripEl = document.getElementById('propertyStrip');
    if (convo.property) {
      stripEl.style.display = 'flex';
      document.getElementById('propertyStripImg').src = convo.property.img && /^(https?:\/\/|\/)/i.test(convo.property.img) ? convo.property.img : `https://images.unsplash.com/${convo.property.img || ''}?w=100&q=80`;
      document.getElementById('propertyStripTitle').textContent = convo.property.title;
      document.getElementById('propertyStripPrice').textContent = convo.property.price;
      const pill = document.getElementById('bookingStatusPill');
      const statusMap = { pending: ['Pending', 'pending'], confirmed: ['Confirmed', 'confirmed'], cancelled: ['Cancelled', 'cancelled'] };
      const [label, cls] = statusMap[convo.property.status] || ['—', 'pending'];
      pill.textContent = label;
      pill.className = `ms-booking-status-pill ms-booking-status-pill--${cls}`;
    } else {
      stripEl.style.display = 'none';
    }

    /* Booking reminder */
    const reminderEl = document.getElementById('bookingReminder');
    if (convo.bookingReminder) {
      reminderEl.style.display = 'flex';
      document.getElementById('reminderWhen').textContent = convo.bookingReminder;
    } else {
      reminderEl.style.display = 'none';
    }

    renderThread(convo);

    /* Mobile: show chat panel, hide conversation list */
    if (window.innerWidth <= 900) {
      document.getElementById('convoPanel').classList.add('hide-mobile');
      document.getElementById('chatPanel').classList.add('show-mobile');
    }
  }

  async function markConversationRead (id) {
    if (isDemo) return;
    try {
      const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
      if (!token) return;
      await fetch(`${API_BASE}/messages/${id}/read`, { method: 'POST', headers: { 'Authorization': `Bearer ${token}` } });
    } catch { /* silent */ }
  }

  /* ─────────────────────────────────────────
     RENDER MESSAGE THREAD
  ───────────────────────────────────────── */
  function renderThread (convo) {
    const thread = document.getElementById('messageThread');
    const typingRow = document.getElementById('typingRow');

    let html = '';
    let lastDate = null;

    (convo.messages || []).forEach(m => {
      const dateStr = new Date(m.time).toDateString();
      if (dateStr !== lastDate) {
        html += `<div class="ms-date-sep"><span>${formatDateSep(m.time)}</span></div>`;
        lastDate = dateStr;
      }
      html += renderBubble(m);
    });

    thread.innerHTML = html;
    thread.appendChild(typingRow); /* keep the typing indicator element at the end */
    thread.scrollTop = thread.scrollHeight;

    /* Simulate the other person typing occasionally, then a reply — purely
       a visual demo of the typing indicator + read receipts */
    if (isDemo) simulateTypingThenReply(convo);
  }

  function renderBubble (m) {
    const rowClass = m.mine ? 'mine' : 'theirs';
    let inner = '';

    if (m.text) {
      inner = `<div class="ms-bubble">${escapeHtml(m.text)}${bubbleMeta(m)}</div>`;
    } else if (m.photo) {
      inner = `<div class="ms-bubble ms-bubble-photo" style="padding:4px;"><img src="https://images.unsplash.com/${m.photo}?w=400&q=75" alt="Shared photo">${bubbleMeta(m, true)}</div>`;
    } else if (m.voice) {
      inner = `
        <div class="ms-bubble">
          <div class="ms-bubble-voice">
            <button type="button" aria-label="Play voice note"><i class="fa-solid fa-play"></i></button>
            <div class="ms-voice-wave">${randomWaveBars()}</div>
            <span style="font-size:.7rem;">${m.duration || '0:00'}</span>
          </div>
          ${bubbleMeta(m)}
        </div>`;
    } else if (m.doc) {
      inner = `
        <div class="ms-bubble">
          <div class="ms-bubble-doc">
            <div class="ms-bubble-doc-icon"><i class="fa-regular fa-file-pdf"></i></div>
            <div><div class="ms-bubble-doc-name">${escapeHtml(m.doc)}</div><div class="ms-bubble-doc-size">${m.size || ''}</div></div>
          </div>
          ${bubbleMeta(m)}
        </div>`;
    } else if (m.location) {
      inner = `
        <div class="ms-bubble">
          <div class="ms-bubble-location">
            <div class="ms-bubble-location-map"><i class="fa-solid fa-location-dot"></i></div>
            <span style="font-size:.78rem;">📍 Shared location</span>
          </div>
          ${bubbleMeta(m)}
        </div>`;
    }

    return `<div class="ms-bubble-row ${rowClass}">${inner}</div>`;
  }

  function bubbleMeta (m, overlay) {
    const time = formatTime(m.time);
    const seenIcon = m.mine ? (m.seen ? '<i class="fa-solid fa-check-double ms-seen-icon"></i>' : '<i class="fa-solid fa-check"></i>') : '';
    return `<div class="ms-bubble-meta"${overlay ? ' style="position:absolute;bottom:6px;right:10px;background:rgba(0,0,0,.5);color:#fff;padding:1px 6px;border-radius:8px;"' : ''}>${time} ${seenIcon}</div>`;
  }

  function randomWaveBars () {
    return Array.from({ length: 18 }, () => `<span style="height:${6 + Math.round(Math.random() * 16)}px;"></span>`).join('');
  }

  function formatTime (ts) {
    return new Date(ts).toLocaleTimeString('en-KE', { hour: 'numeric', minute: '2-digit' });
  }

  function formatDateSep (ts) {
    const d = new Date(ts);
    const today = new Date();
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function escapeHtml (str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  /* Purely visual: show "typing…" for the other party, then post a reply */
  function simulateTypingThenReply (convo) {
    clearTimeout(typingTimeout);
    const typingRow = document.getElementById('typingRow');
    const last = (convo.messages || [])[convo.messages.length - 1];
    if (!last || last.mine !== true) return; /* only simulate a reply after the user's own message */
    /* Note: in this demo we don't auto-add new replies to avoid surprising
       loops; the typing indicator is just wired up and ready for real
       backend-driven "user is typing" websocket events. */
  }

  /* ─────────────────────────────────────────
     COMPOSER — send message
  ───────────────────────────────────────── */
  function bindComposer () {
    const form  = document.getElementById('composerForm');
    const input = document.getElementById('composerInput');
    const sendBtn = document.getElementById('sendBtn');

    input.addEventListener('input', () => {
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 120) + 'px';
    });

    input.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
    });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text || !activeConvo) return;

      const msg = { mine: true, text, time: Date.now(), seen: false };
      const previous = { lastMessage: activeConvo.lastMessage, time: activeConvo.time };
      activeConvo.messages.push(msg);
      activeConvo.lastMessage = text;
      activeConvo.time = msg.time;
      renderThread(activeConvo);
      renderConvoList();

      input.value = '';
      input.style.height = 'auto';

      if (!isDemo) {
        try {
          const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
          const res = await fetch(API_BASE + '/messages', {
            method: 'POST',
            headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ conversationId: activeConvo.id, text }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.message || 'Message could not be sent.');
          if (data.message) {
            msg.id = data.message.id;
            msg.time = Date.parse(data.message.createdAt) || msg.time;
            renderThread(activeConvo);
            renderConvoList();
          }
        } catch (err) {
          activeConvo.messages = activeConvo.messages.filter(item => item !== msg);
          activeConvo.lastMessage = previous.lastMessage;
          activeConvo.time = previous.time;
          renderThread(activeConvo);
          renderConvoList();
          toast(err.message || 'Message could not be sent. Please try again.');
        }
      }
    });

    /* Voice note button — press and hold to "record" (visual only) */
    const voiceBtn = document.getElementById('voiceBtn');
    voiceBtn.addEventListener('mousedown', () => voiceBtn.classList.add('recording'));
    voiceBtn.addEventListener('mouseup', () => {
      voiceBtn.classList.remove('recording');
      if (voiceBtn.dataset.wasRecording) sendVoiceNote();
    });
    voiceBtn.addEventListener('mousedown', () => { voiceBtn.dataset.wasRecording = '1'; });

    function sendVoiceNote () {
      if (!activeConvo) return;
      const msg = { mine: true, voice: true, duration: '0:0' + (2 + Math.floor(Math.random() * 8)), time: Date.now(), seen: false };
      activeConvo.messages.push(msg);
      activeConvo.lastMessage = '🎤 Voice message';
      activeConvo.time = msg.time;
      renderThread(activeConvo);
      renderConvoList();
      toast('🎤 Voice note sent');
    }
  }

  /* ─────────────────────────────────────────
     ATTACHMENT MENU
  ───────────────────────────────────────── */
  function bindAttachMenu () {
    const btn  = document.getElementById('attachBtn');
    const menu = document.getElementById('attachMenu');
    const photoInput = document.getElementById('photoInput');
    const docInput   = document.getElementById('docInput');

    btn.addEventListener('click', e => { e.stopPropagation(); menu.classList.toggle('show'); document.getElementById('emojiPicker').classList.remove('show'); });
    document.addEventListener('click', () => menu.classList.remove('show'));

    menu.querySelectorAll('.ms-attach-menu-item').forEach(item => {
      item.addEventListener('click', e => {
        e.stopPropagation();
        const type = item.dataset.attach;
        if (type === 'photo') photoInput.click();
        else if (type === 'document') docInput.click();
        else if (type === 'location') sendLocation();
        menu.classList.remove('show');
      });
    });

    photoInput.addEventListener('change', () => {
      if (!photoInput.files.length || !activeConvo) return;
      const msg = { mine: true, photo: 'photo-1600047509807-ba8f99d2cdde', time: Date.now(), seen: false };
      activeConvo.messages.push(msg);
      activeConvo.lastMessage = '📷 Photo';
      activeConvo.time = msg.time;
      renderThread(activeConvo); renderConvoList();
      photoInput.value = '';
    });

    docInput.addEventListener('change', () => {
      if (!docInput.files.length || !activeConvo) return;
      const file = docInput.files[0];
      const msg = { mine: true, doc: file.name, size: `${(file.size / 1024).toFixed(0)} KB`, time: Date.now(), seen: false };
      activeConvo.messages.push(msg);
      activeConvo.lastMessage = `📄 ${file.name}`;
      activeConvo.time = msg.time;
      renderThread(activeConvo); renderConvoList();
      docInput.value = '';
    });

    function sendLocation () {
      if (!activeConvo) return;
      const msg = { mine: true, location: true, time: Date.now(), seen: false };
      activeConvo.messages.push(msg);
      activeConvo.lastMessage = '📍 Location';
      activeConvo.time = msg.time;
      renderThread(activeConvo); renderConvoList();
      toast('📍 Location shared');
    }
  }

  /* ─────────────────────────────────────────
     EMOJI PICKER
  ───────────────────────────────────────── */
  function bindEmojiPicker () {
    const btn = document.getElementById('emojiBtn');
    const picker = document.getElementById('emojiPicker');
    const input = document.getElementById('composerInput');

    const emojis = ['😀','😂','😍','👍','🙏','🎉','❤️','😊','🤔','😢','🔥','👏','🏠','🔑','📍','💰','✅','❌','⏰','📸','🚗','🛋️','🌟','😎','🙌','👋','💬','📞','🏫','🏥'];
    picker.innerHTML = emojis.map(e => `<span>${e}</span>`).join('');

    btn.addEventListener('click', e => { e.stopPropagation(); picker.classList.toggle('show'); document.getElementById('attachMenu').classList.remove('show'); });
    document.addEventListener('click', () => picker.classList.remove('show'));

    picker.querySelectorAll('span').forEach(span => {
      span.addEventListener('click', e => {
        e.stopPropagation();
        input.value += span.textContent;
        input.focus();
      });
    });
  }

  /* ─────────────────────────────────────────
     SMART ACTIONS
  ───────────────────────────────────────── */
  function bindSmartActions () {
    document.querySelectorAll('.ms-smart-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        switch (action) {
          case 'schedule': window.location.href = `booking.html${activeConvo?.property ? '?id=' + encodeURIComponent(activeConvo.id) : ''}`; break;
          case 'call': toast(`📞 Calling ${activeConvo?.name || 'landlord'}…`); break;
          case 'discount': insertQuickMessage('Hi, would you be open to a small discount on the rent?'); break;
          case 'location': sendQuickLocation(); break;
          case 'cancel': if (confirm('Cancel this booking? This cannot be undone.')) toast('❌ Booking cancelled'); break;
          case 'report': if (confirm(`Report ${activeConvo?.name || 'this user'} for inappropriate behaviour?`)) toast('🚩 Report submitted — our team will review it.'); break;
        }
      });
    });
  }

  function insertQuickMessage (text) {
    const input = document.getElementById('composerInput');
    input.value = text;
    input.focus();
  }

  function sendQuickLocation () {
    if (!activeConvo) return;
    const msg = { mine: true, location: true, time: Date.now(), seen: false };
    activeConvo.messages.push(msg);
    activeConvo.lastMessage = '📍 Location';
    activeConvo.time = msg.time;
    renderThread(activeConvo); renderConvoList();
    toast('📍 Location shared with ' + (activeConvo.name || 'contact'));
  }

  /* ─────────────────────────────────────────
     CHAT HEADER ACTIONS
  ───────────────────────────────────────── */
  function bindChatHeaderActions () {
    document.getElementById('chatCallBtn').addEventListener('click', () => toast(`📞 Calling ${activeConvo?.name || ''}…`));
    document.getElementById('chatMoreBtn').addEventListener('click', () => toast('More options coming soon'));
  }

  /* ─────────────────────────────────────────
     BOOKING REMINDER DISMISS
  ───────────────────────────────────────── */
  function bindBookingReminder () {
    document.getElementById('closeReminderBtn').addEventListener('click', () => {
      document.getElementById('bookingReminder').style.display = 'none';
    });
  }

  /* ─────────────────────────────────────────
     MOBILE BACK BUTTON
  ───────────────────────────────────────── */
  function bindMobileBack () {
    document.getElementById('chatBackBtn').addEventListener('click', () => {
      document.getElementById('convoPanel').classList.remove('hide-mobile');
      document.getElementById('chatPanel').classList.remove('show-mobile');
    });
  }

  /* ─────────────────────────────────────────
     AI ASSISTANT (floating chatbot)
  ───────────────────────────────────────── */
  function bindAiAssistant () {
    const fabBtn = document.getElementById('aiFabBtn');
    const panel  = document.getElementById('aiPanel');
    const closeBtn = document.getElementById('closeAiPanel');
    const form = document.getElementById('aiForm');
    const input = document.getElementById('aiInput');
    const body = document.getElementById('aiPanelBody');

    fabBtn.addEventListener('click', () => panel.classList.toggle('show'));
    closeBtn.addEventListener('click', () => panel.classList.remove('show'));

    body.querySelectorAll('.ms-ai-suggestion-btn').forEach(btn => {
      btn.addEventListener('click', () => handleAiSuggestion(btn.dataset.suggestion));
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      appendAiUserMsg(text);
      input.value = '';
      setTimeout(() => appendAiBotReply(getAiReply(text)), 500);
    });

    function handleAiSuggestion (type) {
      const replies = {
        find: 'Sure! Based on your recent searches, I\'d recommend checking out similar bedsitters near Maseno, or browsing our Listings page for more options in your budget.',
        booking: 'I can help with that. You can view, reschedule or cancel any booking from the Smart Actions bar above your active chat, or visit your Profile → Bookings.',
        support: 'Connecting you to our support team — you can also reach us directly at support@nyumbahub.co.ke or +254 742 125 812.',
      };
      appendAiUserMsg(document.querySelector(`[data-suggestion="${type}"]`).textContent);
      setTimeout(() => appendAiBotReply(replies[type] || 'Let me look into that for you.'), 500);
    }

    function appendAiUserMsg (text) {
      const div = document.createElement('div');
      div.className = 'ms-ai-msg';
      div.style.cssText = 'background:var(--ms-navy);color:#fff;align-self:flex-end;';
      div.textContent = text;
      body.appendChild(div);
      body.scrollTop = body.scrollHeight;
    }

    function appendAiBotReply (text) {
      const div = document.createElement('div');
      div.className = 'ms-ai-msg';
      div.textContent = text;
      body.appendChild(div);
      body.scrollTop = body.scrollHeight;
    }

    function getAiReply (text) {
      const q = text.toLowerCase();
      if (q.includes('house') || q.includes('property')) return 'I can suggest properties similar to ones you\'ve viewed recently — check out the Listings page filtered by your preferred area and budget.';
      if (q.includes('book')) return 'You can manage all your bookings from Profile → Bookings, or ask the landlord directly using the Smart Actions above.';
      if (q.includes('pay') || q.includes('mpesa')) return 'All NyumbaHub payments are processed securely via M-Pesa. Viewing a property is always 100% free — never pay a viewing fee.';
      return 'Got it! I\'ll do my best to help — you can also reach our human support team anytime at support@nyumbahub.co.ke.';
    }
  }

  /* ─────────────────────────────────────────
     TOAST
  ───────────────────────────────────────── */
  function toast (msg) {
    let t = document.getElementById('msToast');
    if (!t) {
      t = document.createElement('div'); t.id = 'msToast';
      t.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%) translateY(20px);background:#081C3A;color:#fff;padding:.75rem 1.5rem;border-radius:100px;font-size:.85rem;font-weight:600;box-shadow:0 8px 32px rgba(8,28,58,.3);z-index:9999;opacity:0;transition:opacity .3s ease,transform .3s ease;max-width:90vw;text-align:center;font-family:inherit;';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    requestAnimationFrame(() => { t.style.opacity = '1'; t.style.transform = 'translateX(-50%) translateY(0)'; });
    setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(-50%) translateY(20px)'; }, 2800);
  }

  /* ─────────────────────────────────────────
     PUBLIC API
  ───────────────────────────────────────── */
  window.MessagesPage = {
    getConversations: () => conversations,
    getActiveConversation: () => activeConvo,
    isDemo: () => isDemo,
    openConversation,
  };

})();