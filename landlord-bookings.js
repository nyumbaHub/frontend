(function () {
  'use strict';
  const apiBase = window.NYUMBAHUB_API_BASE || '/api';
  const messageBox = document.getElementById('message');
  const listBox = document.getElementById('bookingList');
  const token = () => (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token')) || '';
  let currentUser = null;
  let currentBookings = [];
  let timerHandle = null;

  async function api(path, options) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options?.headers || {});
    if (token()) headers.Authorization = 'Bearer ' + token();
    const response = await fetch(apiBase + path, Object.assign({}, options || {}, { headers }));
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success === false) throw new Error(data.message || 'Could not load booking information.');
    return data;
  }
  function esc(value) { return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch])); }
  function money(value) { return 'KSh ' + Math.round(Number(value || 0)).toLocaleString('en-KE'); }
  function date(value) { if (!value) return '—'; const parsed = new Date(value); return Number.isNaN(parsed.getTime()) ? esc(value) : parsed.toLocaleString('en-KE', { dateStyle:'medium', timeStyle:'short' }); }
  const statusLabels = { requested:'Requested', pending_owner:'Waiting for owner decision', temporarily_reserved:'Temporarily reserved', payment_pending:'Payment pending', confirmed:'Confirmed', cancelled:'Cancelled', expired:'Expired', rejected:'Declined', completed:'Completed' };
  const typeLabels = { viewing:'Viewing', residential:'Residential rental', commercial:'Commercial rental', student:'Student accommodation', stay:'Short stay', sale:'Property sale' };
  function showMessage(text, kind) { messageBox.innerHTML = text ? `<div class="notice ${kind || 'info'}">${esc(text)}</div>` : ''; }
  function remaining(expiresAt) {
    const ms = new Date(expiresAt).getTime() - Date.now();
    if (!Number.isFinite(ms) || ms <= 0) return 'deadline reached; checking reservation status';
    const seconds = Math.floor(ms / 1000);
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${days ? days + 'd ' : ''}${hours}h ${minutes}m ${secs}s remaining`;
  }
  function render() {
    const incoming = currentBookings.filter((booking) => Number(booking.owner_id) === Number(currentUser?.id) || currentUser?.role === 'admin');
    if (!incoming.length) {
      listBox.innerHTML = '<div class="empty"><strong>No incoming booking requests</strong>Requests for your properties will appear here.</div>';
      return;
    }
    listBox.innerHTML = incoming.map((booking) => {
      const type = typeLabels[booking.booking_type] || booking.booking_type || 'Booking';
      const label = statusLabels[booking.status] || booking.status;
      const location = [booking.property_town, booking.property_county].filter(Boolean).join(', ');
      const deadline = booking.reservation?.expiresAt || booking.reservation_expires_at;
      const hasTimer = ['temporarily_reserved', 'payment_pending'].includes(booking.status) && deadline;
      const pendingOwner = ['pending_owner', 'requested'].includes(booking.status);
      const noTimerType = ['viewing', 'sale'].includes(booking.booking_type);
      const timerMarkup = hasTimer
        ? `<div class="deadline" data-deadline="${esc(deadline)}">Payment deadline: <strong>${remaining(deadline)}</strong>. The deadline comes from the original inventory lock.</div>`
        : pendingOwner && !noTimerType
          ? '<div class="deadline">The 48-hour payment deadline starts only after you approve and NyumbaHub locks this specific unit or these selected dates.</div>'
          : '';
      const amount = booking.booking_type === 'viewing' ? 'Free viewing' : (booking.amount_due ? money(booking.amount_due) + ' due if the customer proceeds' : 'Amount shown in booking details');
      const actions = pendingOwner && Number(booking.owner_id) === Number(currentUser?.id)
        ? `<div class="card-actions"><button class="btn" type="button" data-action="accept" data-id="${esc(booking.electronic_id)}">Approve request</button><button class="btn reject" type="button" data-action="decline" data-id="${esc(booking.electronic_id)}">Decline</button></div>`
        : '';
      return `<article class="card"><div class="card-head"><div><h2>${esc(booking.property_title || booking.property_eid || 'Property request')}</h2><div class="sub">${esc(type)} · ${esc(booking.electronic_id)}</div></div><span class="status ${esc(booking.status)}">${esc(label)}</span></div>
        <div class="details"><span>Customer: <strong>${esc(booking.guest_name || booking.name || 'Customer')}</strong></span><span>Customer E-ID: <strong>${esc(booking.guest_eid || '—')}</strong></span><span>Unit: <strong>${esc(booking.unit_label || booking.unit_eid || '—')}</strong></span><span>Location: <strong>${esc(location || '—')}</strong></span><span>Amount: <strong>${esc(amount)}</strong></span><span>Requested: <strong>${esc(date(booking.created_at))}</strong></span>${booking.checkin ? `<span>Check-in: <strong>${esc(date(booking.checkin))}</strong></span>` : ''}${booking.checkout ? `<span>Check-out: <strong>${esc(date(booking.checkout))}</strong></span>` : ''}${booking.view_date ? `<span>Viewing: <strong>${esc(date(booking.view_date))} ${esc(booking.view_time || '')}</strong></span>` : ''}</div>
        ${timerMarkup}${actions}</article>`;
    }).join('');
  }
  async function load() {
    if (!token()) {
      listBox.innerHTML = '<div class="empty"><strong>Sign in to manage bookings</strong>Your incoming requests are protected by your NyumbaHub account.</div>';
      showMessage('Sign in first, then return here to review requests.', 'info');
      return;
    }
    showMessage('Loading your booking requests…', 'info');
    try {
      const [me, bookings] = await Promise.all([api('/auth/me'), api('/bookings')]);
      currentUser = me.user;
      const dashboards = { landlord:'landlord-dashboard.html', airbnb_host:'airbnb-host dashboard.html', seller:'property-owner dashboard.html', agent:'real-estate agent dashboard.html', admin:'admin-dashboard.html', tenant:'property-seeker dashboard.html', student:'property-seeker dashboard.html', commercial_seeker:'property-seeker dashboard.html', airbnb_guest:'property-seeker dashboard.html', buyer:'property-seeker dashboard.html' };
      const backLink = document.querySelector('.top nav a:last-child');
      if (backLink && dashboards[currentUser.role]) backLink.href = dashboards[currentUser.role];
      currentBookings = Array.isArray(bookings.bookings) ? bookings.bookings : [];
      showMessage('', 'info');
      render();
      if (timerHandle) clearInterval(timerHandle);
      timerHandle = setInterval(() => {
        document.querySelectorAll('[data-deadline]').forEach((node) => { node.innerHTML = `Payment deadline: <strong>${remaining(node.dataset.deadline)}</strong>. The deadline comes from the original inventory lock.`; });
      }, 1000);
    } catch (error) {
      showMessage(error.message, 'error');
      listBox.innerHTML = '<div class="empty"><strong>Booking requests could not load</strong>Check your connection and try again.</div>';
    }
  }
  async function decide(button) {
    const booking = currentBookings.find((item) => item.electronic_id === button.dataset.id);
    if (!booking) return;
    if (!window.NHAgreements?.review) { showMessage('The current agreement screen is unavailable. Refresh the page and try again.', 'error'); return; }
    button.disabled = true;
    try {
      const agreements = await window.NHAgreements.review({ activity: booking.booking_type === 'viewing' ? 'viewing' : 'booking', role: currentUser.role, bookingId: booking.electronic_id, propertyId: booking.property_eid, transactionRef: booking.electronic_id });
      if (!agreements) { button.disabled = false; return; }
      const action = button.dataset.action;
      await api(`/bookings/${encodeURIComponent(booking.electronic_id)}/${action}`, { method:'PATCH', body:JSON.stringify({ agreements }) });
      showMessage(action === 'accept' ? 'Request approved. The payment deadline is now running from the inventory lock.' : 'Request declined.', 'success');
      await load();
    } catch (error) {
      button.disabled = false;
      showMessage(error.message, 'error');
    }
  }
  document.getElementById('refreshBtn').addEventListener('click', load);
  listBox.addEventListener('click', (event) => { const button = event.target.closest('[data-action]'); if (button) decide(button); });
  load();
})();