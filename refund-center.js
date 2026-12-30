(function (window, document) {
  'use strict';
  const base = window.NYUMBAHUB_API_BASE || '/api';
  const token = () => (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token')) || '';
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  async function api(path, options) {
    const headers = { 'Content-Type': 'application/json' }; if (token()) headers.Authorization = 'Bearer ' + token();
    const response = await fetch(base + path, Object.assign({}, options || {}, { headers })); const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || 'Refund request could not be completed.'); return data;
  }
  const form = document.getElementById('refundRequestForm'); const list = document.getElementById('refundRequestList'); const notice = document.getElementById('refundNotice'); let user = null;
  function message(value, bad) { if (notice) { notice.textContent = value; notice.style.color = bad ? '#b42318' : '#166534'; } }
  function render(items) {
    if (!list) return;
    if (!items.length) { list.innerHTML = '<p>No refund requests are recorded for your account.</p>'; return; }
    list.innerHTML = items.map((item) => `<article class="refund-card"><h3>${esc(item.electronic_id)} · ${esc(item.status)}</h3><p><strong>Payment:</strong> ${esc(item.payment_id)} · <strong>Amount:</strong> KSh ${Math.round(Number(item.amount || 0)).toLocaleString('en-KE')}</p><p>${esc(item.reason || '')}</p>${item.provider_ref ? `<p><strong>Provider reference:</strong> ${esc(item.provider_ref)}</p>` : ''}${user?.role === 'admin' && item.status === 'requested' ? `<form data-action="decision" data-id="${esc(item.electronic_id)}"><label>Decision<select name="decision"><option value="approve">Approve for provider processing</option><option value="reject">Reject</option></select></label><label>Review note<textarea name="note" required minlength="5"></textarea></label><button>Record decision</button></form>` : ''}${user?.role === 'admin' && item.status === 'approved_pending_provider' ? `<form data-action="provider-confirmation" data-id="${esc(item.electronic_id)}"><label>Provider refund reference<input name="providerRef" required></label><label>Provider-confirmed amount<input name="amount" type="number" min="1" step="1" value="${Math.round(Number(item.amount))}" required></label><button>Record provider confirmation</button></form>` : ''}</article>`).join('');
  }
  async function load() {
    if (!token()) { message('Sign in to request or review a refund.', true); if (form) form.hidden = true; return; }
    try { const [who, refunds] = await Promise.all([api('/auth/me'), api('/payments/refunds')]); user = who.user || null; render(refunds.refunds || []); message('Refund requests follow the booking terms and require administrator review. A refund is complete only after provider confirmation is recorded.'); }
    catch (error) { message(error.message, true); }
  }
  form?.addEventListener('submit', async (event) => {
    event.preventDefault(); const data = Object.fromEntries(new FormData(form).entries());
    if (!data.amount) delete data.amount;
    try { await api('/payments/refunds', { method: 'POST', body: JSON.stringify(data) }); form.reset(); message('Refund request submitted for review.'); await load(); }
    catch (error) { message(error.message, true); }
  });
  list?.addEventListener('submit', async (event) => {
    const actionForm = event.target.closest('form[data-action]'); if (!actionForm) return;
    event.preventDefault(); const action = actionForm.dataset.action; const values = Object.fromEntries(new FormData(actionForm).entries());
    const path = `/payments/refunds/${encodeURIComponent(actionForm.dataset.id)}/${action === 'decision' ? 'decision' : 'provider-confirmation'}`;
    try { await api(path, { method: 'PATCH', body: JSON.stringify(values) }); message(action === 'decision' ? 'Refund decision recorded.' : 'Provider-confirmed refund recorded.'); await load(); }
    catch (error) { message(error.message, true); }
  });
  load();
})(window, document);