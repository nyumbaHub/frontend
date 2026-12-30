(function () {
  'use strict';
  function connectBookingPanel() {
    if (!document.querySelector('a[href="my-records.html"]')) {
      const profile = document.querySelector('a[href="profile.html"]');
      if (profile?.parentElement) {
        const records = document.createElement('a');
        records.href = 'my-records.html';
        records.className = profile.className;
        records.textContent = 'My receipts and agreements';
        profile.parentElement.insertBefore(records, profile.nextSibling);
      }
    }
    const mount = document.getElementById('bookingsFullList');
    if (!mount) return;
    mount.innerHTML = '<div style="padding:1.1rem;border:1px solid #dce5f1;border-radius:12px;background:#fff"><strong style="display:block;color:#0a1f44;margin-bottom:.35rem">Manage live booking requests</strong><span style="display:block;color:#526176;line-height:1.55;margin-bottom:.8rem">Approve or decline requests from the booking service. An approved rental or stay starts its 48-hour payment deadline when NyumbaHub locks the selected inventory.</span><a href="landlord-bookings.html" style="display:inline-flex;padding:.65rem 1rem;border-radius:999px;background:#0a1f44;color:#fff;text-decoration:none;font-weight:700;margin-right:.5rem">Open booking requests</a><a href="my-records.html" style="color:#0a1f44;font-weight:700">My receipts and agreements</a></div>';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', connectBookingPanel, { once: true });
  else connectBookingPanel();
})();