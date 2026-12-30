/**
 * notifications.js — NyumbaHub Notification Centre Controller
 * Fetches from backend: GET /api/notifications
 * Falls back to realistic demo data so the page is never empty for reference.
 * Exposes: window.NotificationsPage
 */
(function () {
  'use strict';

  const API_BASE = window.NYUMBAHUB_API_BASE || '/api';

  /* ── State ── */
  let allNotifs   = [];
  let activeFilter = 'all';
  let searchTerm   = '';

  /* ── Demo dataset — realistic, covers every supported type ──
     Replaced automatically by backend data via fetchNotifications() */
  function buildDemoData () {
    const now = Date.now();
    const H = 3600000, D = 86400000;
    return [
      { id:'1',  type:'booking_request',   title:'New Booking Request',        desc:'Achieng O. requested to book 2BR Apartment, Kilimani for 3 nights.', time: now - 1*H,  read:false, priority:'high', refId:'bk-101', refType:'airbnb',
        avatar:'photo-1531123897727-8f129e1688ce', actions:[['Approve','approve'],['Decline','decline'],['View Booking','primary']] },
      { id:'2',  type:'new_message',       title:'New Message from Brian K.',  desc:'"Is the Karen villa still available for viewing this weekend?"', time: now - 2*H, read:false, priority:'medium', refId:'brian-k',
        avatar:'photo-1507003211169-0a1dd7228f2d', actions:[['Reply','primary'],['View Message','']] },
      { id:'3',  type:'payment_success',   title:'Payment Successful',         desc:'KSh 1,000 booking fee received via M-Pesa for Kilimani Apartment.', time: now - 3*H, read:false, priority:'low', refId:'pay-201',
        actions:[['View Payment','primary'],['Download Receipt','']] },
      { id:'4',  type:'property_approved', title:'Property Listing Approved',  desc:'Your listing "Modern Villa, Karen" has passed review and is now live.', time: now - 5*H, read:false, priority:'medium', refId:'pr-301',
        actions:[['View Property','primary']] },
      { id:'5',  type:'ai_duplicate',      title:'AI Duplicate Detection Alert', desc:'Possible duplicate images detected on "3BR Bungalow, Ruaka". Please review.', time: now - 6*H, read:false, priority:'high', refId:'pr-302',
        actions:[['View Property','primary'],['Dismiss','dismiss']] },

      { id:'6',  type:'viewing_approved',  title:'Viewing Approved',           desc:'Your viewing request for Lakefront Retreat, Naivasha was approved.', time: now - 1*D - 2*H, read:true, priority:'low', refId:'bk-102',
        actions:[['View Booking','primary']] },
      { id:'7',  type:'airbnb_booking',    title:'New Airbnb Booking',         desc:'Faith M. booked your Beach Apartment in Watamu for 4 nights.', time: now - 1*D - 4*H, read:true, priority:'medium', refId:'bk-103', refType:'airbnb',
        avatar:'photo-1589156280159-27698a70f29e', actions:[['View Booking','primary'],['Reply','']] },
      { id:'8',  type:'verify_pending',    title:'Verification Pending',       desc:'Your National ID document is under review. This usually takes 24 hours.', time: now - 1*D - 6*H, read:true, priority:'low',
        actions:[] },

      { id:'9',  type:'property_favourited', title:'Property Favourited',      desc:'3 people favourited your listing "Studio Apartment, Kilimani" this week.', time: now - 3*D, read:true, priority:'low', refId:'pr-303',
        actions:[['View Property','primary']] },
      { id:'10', type:'listing_renewed',   title:'Listing Renewed',            desc:'Your featured listing "Executive Villa, Runda" has been renewed for 30 more days.', time: now - 4*D, read:true, priority:'low', refId:'pr-304',
        actions:[['View Property','primary']] },
      { id:'11', type:'payment_failed',    title:'Payment Failed',             desc:'M-Pesa payment of KSh 3,500 for listing fee did not go through. Please retry.', time: now - 5*D, read:true, priority:'high', refId:'pay-202',
        actions:[['Retry Payment','primary'],['Dismiss','dismiss']] },
      { id:'12', type:'property_expiring', title:'Property Expiring Soon',     desc:'Your listing "2BR Apartment, Westlands" expires in 3 days. Renew to stay visible.', time: now - 6*D, read:true, priority:'medium', refId:'pr-305',
        actions:[['Renew Listing','primary']] },

      { id:'13', type:'admin_announcement',title:'NyumbaHub Platform Update',  desc:'We\'ve improved M-Pesa payment speed and added new search filters.', time: now - 9*D, read:true, priority:'low',
        actions:[['Learn More','']] },
      { id:'14', type:'login_new_device',  title:'Login From New Device',      desc:'Your account was accessed from a new device in Nairobi, Kenya.', time: now - 10*D, read:true, priority:'high',
        actions:[['Review Activity','primary'],['Dismiss','dismiss']] },
      { id:'15', type:'refund_processed',  title:'Refund Processed',           desc:'KSh 1,000 late-cancellation refund has been sent to your M-Pesa.', time: now - 12*D, read:true, priority:'low', refId:'pay-203',
        actions:[['View Payment','primary']] },
    ];
  }

  /* ── Bootstrap ── */
  document.addEventListener('DOMContentLoaded', init);

  async function init () {
    await fetchNotifications();
    bindUI();
  }

  /* ── Fetch ── */
  async function fetchNotifications () {
    const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res  = await fetch(`${API_BASE}/notifications?limit=100`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Fetch failed');

      const backendNotifs = Array.isArray(data.notifications) ? data.notifications
                           : Array.isArray(data.data)          ? data.data : [];

      if (token) {
        /* Real logged-in user — always trust the backend, even if empty.
           A brand-new account with zero notifications must see the real
           empty state, never the demo dataset. */
        allNotifs = backendNotifs;
      } else {
        /* No one logged in — this is just someone previewing the page,
           show demo data so the design isn't blank. */
        allNotifs = backendNotifs.length > 0 ? backendNotifs : buildDemoData();
      }

    } catch (err) {
      console.warn('[NotificationsPage] Fetch error —', err.message);
      /* Only show demo data on failure if nobody is logged in.
         A logged-in user should see an empty list, not fake notifications,
         if the backend is temporarily unreachable. */
      allNotifs = token ? [] : buildDemoData();
    }
    render();
  }

  /* ── Filtering ── */
  function getFiltered () {
    let r = [...allNotifs];

    if (activeFilter === 'unread') {
      r = r.filter(n => !n.read);
    } else if (activeFilter !== 'all') {
      r = r.filter(n => (window.NOTIF_TYPE_MAP[n.type]?.cat || 'system') === activeFilter);
    }

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      r = r.filter(n => (n.title||'').toLowerCase().includes(q) || (n.desc||'').toLowerCase().includes(q));
    }

    return r;
  }

  /* ── Grouping by date ── */
  function groupByDate (notifs) {
    const now = Date.now();
    const D = 86400000;
    const startOfToday     = new Date().setHours(0,0,0,0);
    const startOfYesterday = startOfToday - D;
    const startOfWeek      = startOfToday - 7*D;

    const groups = { Today: [], Yesterday: [], 'This Week': [], Earlier: [] };
    notifs.forEach(n => {
      if (n.time >= startOfToday)          groups.Today.push(n);
      else if (n.time >= startOfYesterday) groups.Yesterday.push(n);
      else if (n.time >= startOfWeek)      groups['This Week'].push(n);
      else                                  groups.Earlier.push(n);
    });
    return groups;
  }

  /* ── Render ── */
  function render () {
    const filtered = getFiltered();
    const timeline  = document.getElementById('notifTimeline');
    const emptyEl   = document.getElementById('emptyState');

    updateChipCounts();
    updateUnreadPill();
    updateSidebarSummary();

    if (!filtered.length) {
      timeline.innerHTML = '';
      emptyEl.classList.add('show');
      return;
    }
    emptyEl.classList.remove('show');

    const groups = groupByDate(filtered);
    let html = '';

    Object.entries(groups).forEach(([label, items]) => {
      if (!items.length) return;
      html += `<div class="nt-group">
        <div class="nt-group__label">${label}</div>
        <div class="nt-cards">${items.map(renderCard).join('')}</div>
      </div>`;
    });

    timeline.innerHTML = html;

    /* Bind card + action clicks */
    timeline.querySelectorAll('.nt-card').forEach(card => {
      card.addEventListener('click', e => {
        if (e.target.closest('.nt-action-btn')) return; /* action buttons/links handle their own clicks */
        markRead(card.dataset.id);
      });
    });

    /* Real navigation links — mark read in the background, let the browser navigate normally */
    timeline.querySelectorAll('a.nt-action-btn[data-navigate]').forEach(link => {
      link.addEventListener('click', e => {
        e.stopPropagation();
        markRead(link.dataset.id); /* fire-and-forget, does not block navigation */
      });
    });

    /* In-place action buttons (Approve / Decline / Dismiss / etc.) */
    timeline.querySelectorAll('button.nt-action-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        handleAction(btn.dataset.id, btn.dataset.action, btn.dataset.type);
      });
    });
  }

  /* ── Where each action label should navigate to ── */
  function resolveActionHref (label, n) {
    const id = n.refId || n.id;
    switch (label) {
      case 'View Booking':      return `booking.html?id=${id}${n.refType ? '&type='+n.refType : ''}`;
      case 'View Property':     return `property-details.html?id=${id}`;
      case 'View Payment':      return `receipts.html?id=${id}`;
      case 'Download Receipt':  return `receipts.html?id=${id}&download=1`;
      case 'View Message':      return `messages.html?id=${id}`;
      case 'Reply':             return `messages.html?to=${id}`;
      case 'Renew Listing':     return `upload-property.html?renew=${id}`;
      case 'Retry Payment':     return `booking.html?id=${id}&retry=1`;
      case 'Review Activity':   return `security.html`;
      case 'Learn More':        return `updates.html`;
      default: return null; /* Approve / Decline / Dismiss stay as JS buttons */
    }
  }

  function renderCard (n) {
    const meta = window.NOTIF_TYPE_MAP[n.type] || { icon:'check', cls:'icon-system' };
    const iconSvg = window.NOTIF_ICONS[meta.icon] || window.NOTIF_ICONS.check;
    const timeStr = formatTime(n.time);
    const priorityBadge = n.priority ? `<span class="nt-priority nt-priority--${n.priority}">${n.priority}</span>` : '';

    const iconHtml = n.avatar
      ? `<div style="position:relative;">
           <img class="nt-card__avatar" src="https://images.unsplash.com/${n.avatar}?w=90&q=80" alt="">
           ${!n.read ? '<span class="nt-card__unread-dot"></span>' : ''}
         </div>`
      : `<div style="position:relative;">
           <div class="nt-card__icon ${meta.cls}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconSvg}</svg></div>
           ${!n.read ? '<span class="nt-card__unread-dot"></span>' : ''}
         </div>`;

    const actionsHtml = (n.actions||[]).map(([label, kind]) => {
      const cls  = kind === 'primary' ? 'nt-action-btn--primary'
                 : kind === 'approve' ? 'nt-action-btn--approve'
                 : kind === 'decline' ? 'nt-action-btn--decline'
                 : kind === 'dismiss' ? 'nt-action-btn--dismiss' : '';
      const href = resolveActionHref(label, n);

      if (href) {
        /* Real navigation — plain <a> tag, works with no JS required */
        return `<a class="nt-action-btn ${cls}" href="${href}" data-id="${n.id}" data-navigate="1">${label}</a>`;
      }
      /* In-place action — handled by JS (Approve / Decline / Dismiss) */
      return `<button class="nt-action-btn ${cls}" data-id="${n.id}" data-action="${label}" data-type="${n.type}">${label}</button>`;
    }).join('');

    return `
    <div class="nt-card ${!n.read ? 'unread' : ''}" data-id="${n.id}">
      <div class="nt-card__icon-wrap">${iconHtml}</div>
      <div class="nt-card__body">
        <div class="nt-card__top-row">
          <div class="nt-card__title">${n.title}</div>
          <div class="nt-card__time">${timeStr}</div>
        </div>
        <div class="nt-card__desc">${priorityBadge}${n.desc}</div>
        ${actionsHtml ? `<div class="nt-card__actions">${actionsHtml}</div>` : ''}
      </div>
    </div>`;
  }

  /* ── Time formatting ── */
  function formatTime (ts) {
    const diff = Date.now() - ts;
    const H = 3600000, D = 86400000;
    if (diff < H) return `${Math.max(1, Math.round(diff/60000))}m ago`;
    if (diff < D) return `${Math.round(diff/H)}h ago`;
    if (diff < 7*D) return `${Math.round(diff/D)}d ago`;
    return new Date(ts).toLocaleDateString('en-KE', { day:'numeric', month:'short' });
  }

  /* ── Chip counts ── */
  function updateChipCounts () {
    document.querySelectorAll('.nt-chip').forEach(chip => {
      const f = chip.dataset.filter;
      let count;
      if (f === 'all') count = allNotifs.length;
      else if (f === 'unread') count = allNotifs.filter(n => !n.read).length;
      else count = allNotifs.filter(n => (window.NOTIF_TYPE_MAP[n.type]?.cat) === f).length;

      let countEl = chip.querySelector('.nt-chip__count');
      if (count > 0) {
        if (!countEl) {
          countEl = document.createElement('span');
          countEl.className = 'nt-chip__count';
          chip.appendChild(countEl);
        }
        countEl.textContent = count;
      } else if (countEl) {
        countEl.remove();
      }
    });
  }

  /* ── Unread pill + badge ── */
  function updateUnreadPill () {
    const unread = allNotifs.filter(n => !n.read).length;
    document.getElementById('unreadCountText').textContent = `${unread} Unread Notification${unread !== 1 ? 's' : ''}`;
    const badge = document.getElementById('notifBadge');
    if (badge) {
      if (unread > 0) { badge.textContent = unread > 9 ? '9+' : unread; badge.style.display = 'flex'; }
      else badge.style.display = 'none';
    }
  }

  /* ── Sidebar unread summary ── */
  function updateSidebarSummary () {
    const cats = { booking:0, message:0, payment:0, property:0 };
    allNotifs.filter(n => !n.read).forEach(n => {
      const cat = window.NOTIF_TYPE_MAP[n.type]?.cat;
      if (cats[cat] !== undefined) cats[cat]++;
    });
    const wrap = document.getElementById('unreadSummary');
    if (!wrap) return;
    const items = wrap.querySelectorAll('.nt-summary-item__num');
    const order = ['booking','message','payment','property'];
    items.forEach((el, i) => { el.textContent = cats[order[i]] || 0; });
  }

  /* ── Mark single as read ── */
  async function markRead (id) {
    const n = allNotifs.find(x => x.id === id);
    if (!n || n.read) return;
    n.read = true;
    render();

    try {
      const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
      if (!token) return;
      await fetch(`${API_BASE}/notifications/${id}/read`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
      });
    } catch { /* silent — UI already updated optimistically */ }
  }

  /* ── Mark all as read ── */
  async function markAllRead () {
    allNotifs.forEach(n => n.read = true);
    render();
    try {
      const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
      if (!token) return;
      await fetch(`${API_BASE}/notifications/read-all`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
      });
    } catch { /* silent */ }
  }

  /* ── Quick action handler — Approve / Decline / Dismiss only.
       Everything else is now a real <a> link handled by the browser. ── */
  function handleAction (id, label) {
    const n = allNotifs.find(x => x.id === id);
    if (!n) return;

    switch (label) {
      case 'Approve':
        toast('✅ Booking approved');
        n.desc = n.desc.replace('requested', 'confirmed');
        n.actions = [['View Booking','primary']];
        break;
      case 'Decline':
        toast('❌ Booking declined');
        n.actions = [];
        break;
      case 'Dismiss':
        allNotifs = allNotifs.filter(x => x.id !== id);
        toast('Notification dismissed');
        break;
      default:
        toast(label);
    }
    markRead(id);
    render();
  }

  /* ── Toast ── */
  function toast (msg) {
    let t = document.getElementById('ntToast');
    if (!t) {
      t = document.createElement('div'); t.id = 'ntToast';
      t.style.cssText = 'position:fixed;bottom:28px;left:50%;transform:translateX(-50%) translateY(20px);background:#0A1F44;color:#fff;padding:.75rem 1.5rem;border-radius:100px;font-size:.85rem;font-weight:600;box-shadow:0 8px 32px rgba(10,31,68,.3);z-index:9999;opacity:0;transition:opacity .3s ease,transform .3s ease;white-space:nowrap;font-family:inherit;';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    requestAnimationFrame(() => { t.style.opacity = '1'; t.style.transform = 'translateX(-50%) translateY(0)'; });
    setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(-50%) translateY(20px)'; }, 2600);
  }

  /* ── Bind static UI (filters, search, mark all) ── */
  function bindUI () {
    document.querySelectorAll('.nt-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.nt-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        activeFilter = chip.dataset.filter;
        render();
      });
    });

    const searchInput = document.getElementById('notifSearch');
    let debounce;
    searchInput.addEventListener('input', () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => {
        searchTerm = searchInput.value.trim();
        render();
      }, 220);
    });

    document.getElementById('markAllBtn').addEventListener('click', markAllRead);
  }

  /* ── Public API ── */
  window.NotificationsPage = {
    refresh: fetchNotifications,
    markRead,
    markAllRead,
  };

})();