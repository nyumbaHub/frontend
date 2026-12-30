(function () {
  'use strict';
  const base = window.NYUMBAHUB_API_BASE || '/api';
  const list = document.getElementById('records');
  const message = document.getElementById('message');
  const token = () => (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token')) || '';
  function esc(value) { return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch])); }
  function date(value) { const d = new Date(value); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-KE', { dateStyle:'medium', timeStyle:'short' }); }
  function notify(text, kind) { message.innerHTML = text ? `<div class="notice ${kind || 'info'}">${esc(text)}</div>` : ''; }
  async function load() {
    if (!token()) { notify('Sign in to access your account records.', 'info'); list.innerHTML = '<div class="empty"><strong>Sign in required</strong><a href="login.html">Sign in to view your receipts</a></div>'; return; }
    notify('Loading your records…');
    try {
      const [meResponse, response] = await Promise.all([
        fetch(base + '/auth/me', { headers: { Authorization:'Bearer ' + token() } }),
        fetch(base + '/users/me/receipts', { headers: { Authorization:'Bearer ' + token() } }),
      ]);
      const meData = await meResponse.json().catch(() => ({}));
      const dashboards = { landlord:'landlord-dashboard.html', airbnb_host:'airbnb-host dashboard.html', seller:'property-owner dashboard.html', agent:'real-estate agent dashboard.html', admin:'admin-dashboard.html', tenant:'property-seeker dashboard.html', student:'property-seeker dashboard.html', commercial_seeker:'property-seeker dashboard.html', airbnb_guest:'property-seeker dashboard.html', buyer:'property-seeker dashboard.html' };
      const back = document.querySelector('.top a');
      if (meData.user && back && dashboards[meData.user.role]) back.href = dashboards[meData.user.role];
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.success === false) throw new Error(data.message || 'Could not load account records.');
      const rows = Array.isArray(data.receipts) ? data.receipts : [];
      notify('');
      if (!rows.length) { list.innerHTML = '<div class="empty"><strong>No receipts yet</strong>Booking, payment and agreement receipts will appear here when they are issued.</div>'; return; }
      list.innerHTML = rows.map((record) => {
        const payload = record.payload || {};
        const title = payload.agreement || payload.bookingType || payload.kind || record.kind;
        const details = record.kind === 'agreement'
          ? `Agreement ${payload.version || ''} · ${payload.status || 'accepted'} · User E-ID ${payload.userEid || '—'}`
          : record.kind === 'payment'
            ? `${payload.status || 'Payment'} · ${payload.amount ? 'KSh ' + Math.round(payload.amount).toLocaleString('en-KE') : ''} · ${payload.channel || ''} · ${payload.providerRef || ''}`
            : `${payload.status || 'Booking recorded'} · ${payload.bookingType || ''} · ${payload.propertyEid || ''} · ${payload.unitEid || ''}`;
        return `<article class="card"><div class="row"><div><div class="kind">${esc(record.kind)} receipt</div><h2>${esc(title)}</h2><div class="meta">Reference: ${esc(record.electronic_id)}<br>${esc(details)}<br>Issued: ${esc(date(record.created_at))}</div></div><span class="badge">${esc(payload.status || 'Recorded')}</span></div><div style="margin-top:13px"><button class="btn" type="button" data-download="${esc(record.electronic_id)}">Download receipt</button></div></article>`;
      }).join('');
    } catch (error) { notify(error.message, 'error'); list.innerHTML = '<div class="empty"><strong>Records could not load</strong>Try again after checking your connection.</div>'; }
  }
  list.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-download]'); if (!button) return;
    button.disabled = true;
    try {
      const response = await fetch(base + '/users/me/receipts/' + encodeURIComponent(button.dataset.download) + '/download', { headers: { Authorization:'Bearer ' + token() } });
      if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.message || 'Receipt download failed.'); }
      const blob = await response.blob(); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = button.dataset.download + '.html'; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
    } catch (error) { notify(error.message, 'error'); }
    finally { button.disabled = false; }
  });
  load();
})();