(function (window, document) {
  'use strict';
  const apiBase = window.NYUMBAHUB_API_BASE || '/api';
  const token = () => (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token')) || '';
  async function request(path, options) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options?.headers || {});
    if (token()) headers.Authorization = 'Bearer ' + token();
    const response = await fetch(apiBase + path, Object.assign({}, options || {}, { headers }));
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || 'The payment request could not be completed.');
    return data;
  }
  function closeDialog(dialog) { dialog?.remove(); }
  function open(options) {
    options = options || {};
    if (options.purpose === 'penalty') {
      const result = { status: 'blocked', resultDesc: 'Proposed case remedies are not automatic charges. Use the documented case review, response and appeal process.' };
      options.onFail?.(result);
      return Promise.resolve(null);
    }
    return new Promise(async (resolve) => {
      if (!token()) {
        options.onFail?.({ status: 'error', resultDesc: 'Log in before making a payment.' });
        resolve(null);
        return;
      }
      let agreements;
      try {
        agreements = await window.NHAgreements.review({ activity: 'payment', role: options.payerRole || 'tenant', bookingId: options.bookingId, propertyId: options.propertyId });
      } catch (err) {
        options.onFail?.({ status: 'error', resultDesc: err.message });
        resolve(null);
        return;
      }
      if (!agreements) { resolve(null); return; }
      const overlay = document.createElement('div');
      overlay.style.cssText = 'position:fixed;inset:0;z-index:10060;background:rgba(6,18,38,.72);display:flex;align-items:center;justify-content:center;padding:18px';
      const dialog = document.createElement('section');
      dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true');
      dialog.style.cssText = 'width:min(520px,100%);background:#fff;border-radius:18px;padding:24px;color:#14213d;font:15px Arial,sans-serif;box-shadow:0 20px 70px rgba(0,0,0,.3)';
      const title = document.createElement('h2'); title.textContent = 'Secure NyumbaHub checkout'; title.style.cssText = 'margin:0 0 8px;color:#0a1f44;font-size:1.2rem';
      const description = document.createElement('p'); description.textContent = options.label || 'Pay for your NyumbaHub booking.'; description.style.cssText = 'margin:0 0 12px;line-height:1.55';
      const amount = document.createElement('p'); amount.textContent = 'Amount: KSh ' + Math.round(Number(options.amount || 0)).toLocaleString('en-KE'); amount.style.cssText = 'font-size:1.2rem;font-weight:800;color:#0a1f44;margin:0 0 16px';
      const methodLabel = document.createElement('label'); methodLabel.textContent = 'Payment method'; methodLabel.style.cssText = 'display:block;font-weight:700;margin:12px 0 6px';
      const method = document.createElement('select'); method.style.cssText = 'width:100%;padding:12px;border:1px solid #cbd5e1;border-radius:8px';
      method.innerHTML = '<option value="mpesa">M-Pesa Daraja</option><option value="equity" disabled>Equity Bank (not connected yet)</option><option value="cooperative" disabled>Co-operative Bank (not connected yet)</option>';
      const phoneLabel = document.createElement('label'); phoneLabel.textContent = 'M-Pesa phone number'; phoneLabel.style.cssText = 'display:block;font-weight:700;margin:12px 0 6px';
      const phone = document.createElement('input'); phone.type = 'tel'; phone.autocomplete = 'tel'; phone.required = true; phone.value = options.phone || ''; phone.placeholder = '07XX XXX XXX'; phone.style.cssText = 'box-sizing:border-box;width:100%;padding:12px;border:1px solid #cbd5e1;border-radius:8px';
      const status = document.createElement('p'); status.setAttribute('aria-live', 'polite'); status.style.cssText = 'min-height:42px;line-height:1.5;color:#334155;margin:14px 0';
      const actions = document.createElement('div'); actions.style.cssText = 'display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap';
      const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = 'Close'; cancel.style.cssText = 'border:0;border-radius:999px;padding:11px 18px;font-weight:700;cursor:pointer;background:#eef1f5;color:#26354a';
      const pay = document.createElement('button'); pay.type = 'button'; pay.textContent = 'Continue to M-Pesa'; pay.style.cssText = 'border:0;border-radius:999px;padding:11px 18px;font-weight:700;cursor:pointer;background:#0a1f44;color:white';
      const note = document.createElement('p'); note.textContent = 'NyumbaHub confirms payment only after the payment provider verifies it. A screenshot or a development simulation is not payment proof. The 48-hour deadline continues from the original inventory lock.'; note.style.cssText = 'font-size:.78rem;line-height:1.55;color:#526176;margin:14px 0 0';
      actions.append(cancel, pay); dialog.append(title, description, amount, methodLabel, method, phoneLabel, phone, status, actions, note); overlay.appendChild(dialog); document.body.appendChild(overlay);
      cancel.addEventListener('click', () => { closeDialog(overlay); resolve(null); });
      overlay.addEventListener('click', (event) => { if (event.target === overlay) { closeDialog(overlay); resolve(null); } });
      pay.addEventListener('click', async () => {
        if (!phone.value.trim()) { phone.focus(); status.textContent = 'Enter the phone number that should receive the M-Pesa prompt.'; return; }
        pay.disabled = true; phone.disabled = true; method.disabled = true; pay.textContent = 'Connecting…';
        try {
          const started = await request('/payments/initiate', { method: 'POST', body: JSON.stringify({
            channel: method.value, amount: Number(options.amount), bookingId: options.bookingId, propertyId: options.propertyId,
            purpose: options.purpose || 'booking_payment', role: options.payerRole || 'tenant', phone: phone.value.trim(), agreements,
          }) });
          const payment = started.payment || {};
          status.textContent = started.message || 'M-Pesa prompt sent. Complete the prompt on your phone; waiting for verified provider confirmation…';
          if (started.notice) note.textContent = started.notice + ' This checkout will not mark the booking paid until the provider confirms it.';
          let finished = false;
          const finish = (callback, value) => { if (finished) return; finished = true; callback?.(value); resolve(value); closeDialog(overlay); };
          const startedAt = Date.now();
          const poll = async () => {
            if (finished) return;
            try {
              const result = await request('/payments/status/' + encodeURIComponent(payment.electronic_id || payment.id));
              const current = result.payment || {};
              if (result.status === 'success') {
                if (result.reconciliationStatus === 'manual_review' || current.reconciliation_status === 'manual_review') {
                  status.textContent = 'The provider confirms this payment. NyumbaHub is reconciling it before confirming the booking or releasing inventory.';
                  finish(options.onReview, current);
                  return;
                }
                status.textContent = 'Payment verified by the provider.';
                finish(options.onSuccess, current);
                return;
              }
              if (result.status === 'failed') {
                const failure = { status: 'failed', resultDesc: current.result_desc || 'The provider did not confirm this payment.', payment: current };
                status.textContent = failure.resultDesc;
                finish(options.onFail, failure);
                return;
              }
              if (Date.now() - startedAt > 90000) {
                status.textContent = 'No provider confirmation has arrived yet. Your booking remains pending until NyumbaHub receives the provider result.';
                finish(options.onPending, current);
                return;
              }
              setTimeout(poll, 3000);
            } catch (err) {
              if (Date.now() - startedAt > 90000) { status.textContent = err.message; finish(options.onPending, { status: 'pending', payment }); return; }
              setTimeout(poll, 5000);
            }
          };
          setTimeout(poll, 2500);
        } catch (err) {
          status.textContent = err.message; pay.disabled = false; phone.disabled = false; method.disabled = false; pay.textContent = 'Try again';
          options.onFail?.({ status: 'error', resultDesc: err.message });
        }
      });
    });
  }
  window.NHPay = Object.assign({}, window.NHPay || {}, { open });
})(window, document);