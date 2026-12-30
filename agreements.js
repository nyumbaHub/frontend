(function (window, document) {
  'use strict';
  const apiBase = window.NYUMBAHUB_API_BASE || '/api';
  let styleAdded = false;
  function addStyles() {
    if (styleAdded) return;
    styleAdded = true;
    const style = document.createElement('style');
    style.textContent = `.nh-agreement-overlay{position:fixed;inset:0;z-index:10050;background:rgba(6,18,38,.72);display:flex;align-items:center;justify-content:center;padding:18px}.nh-agreement-dialog{width:min(860px,100%);max-height:92vh;background:#fff;border-radius:18px;box-shadow:0 20px 70px rgba(0,0,0,.3);display:flex;flex-direction:column;color:#14213d;font:15px Arial,sans-serif}.nh-agreement-head{padding:20px 24px;border-bottom:1px solid #e5e9f0;display:flex;justify-content:space-between;align-items:center;gap:16px}.nh-agreement-head h2{margin:0;color:#0a1f44;font-size:1.2rem}.nh-agreement-close{border:0;border-radius:50%;width:38px;height:38px;background:#f0f3f7;font-size:23px;cursor:pointer;color:#0a1f44}.nh-agreement-body{overflow:auto;padding:8px 24px 20px}.nh-agreement-doc{padding:17px 0;border-bottom:1px solid #e5e9f0}.nh-agreement-doc h3{font-size:1rem;color:#0a1f44;margin:0 0 9px}.nh-agreement-doc p{white-space:pre-wrap;line-height:1.7;margin:0;color:#34445b}.nh-agreement-version{font-size:.72rem;color:#637086;margin-top:8px;word-break:break-all}.nh-agreement-foot{padding:16px 24px;border-top:1px solid #e5e9f0}.nh-agreement-check{display:flex;align-items:flex-start;gap:10px;line-height:1.5;margin-bottom:14px}.nh-agreement-check input{margin-top:3px;width:18px;height:18px;flex:0 0 auto}.nh-agreement-actions{display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap}.nh-agreement-actions button{border:0;border-radius:999px;padding:11px 18px;font-weight:700;cursor:pointer}.nh-agreement-decline{background:#eef1f5;color:#26354a}.nh-agreement-accept{background:#0a1f44;color:#fff}.nh-agreement-accept[hidden]{display:none!important}`;
    document.head.appendChild(style);
  }
  function currentToken() { return (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token')) || ''; }
  async function api(path, body) {
    const headers = { 'Content-Type': 'application/json' };
    const token = currentToken();
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch(apiBase + path, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || 'Could not load the current agreement.');
    return data;
  }
  function review(options) {
    options = options || {};
    addStyles();
    return api('/agreements/current?activity=' + encodeURIComponent(options.activity || 'booking') + '&role=' + encodeURIComponent(options.role || 'tenant'))
      .then((data) => new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.className = 'nh-agreement-overlay';
        const dialog = document.createElement('section');
        dialog.className = 'nh-agreement-dialog';
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-labelledby', 'nhAgreementTitle');
        const head = document.createElement('header');
        head.className = 'nh-agreement-head';
        const title = document.createElement('h2');
        title.id = 'nhAgreementTitle';
        title.textContent = 'Review NyumbaHub agreements';
        const close = document.createElement('button');
        close.className = 'nh-agreement-close';
        close.type = 'button';
        close.setAttribute('aria-label', 'Decline and close');
        close.textContent = '×';
        head.append(title, close);
        const body = document.createElement('div');
        body.className = 'nh-agreement-body';
        for (const agreement of data.agreements || []) {
          const section = document.createElement('article');
          section.className = 'nh-agreement-doc';
          const heading = document.createElement('h3');
          heading.textContent = agreement.title;
          const content = document.createElement('p');
          content.textContent = agreement.content;
          const version = document.createElement('div');
          version.className = 'nh-agreement-version';
          version.textContent = 'Version ' + agreement.version + ' · SHA-256 ' + agreement.hash;
          section.append(heading, content, version);
          body.appendChild(section);
        }
        const foot = document.createElement('footer');
        foot.className = 'nh-agreement-foot';
        const label = document.createElement('label');
        label.className = 'nh-agreement-check';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = false;
        const checkText = document.createElement('span');
        checkText.textContent = 'I have read and understood the agreements shown above, including their payment, cancellation, privacy and proposed remedy terms. I voluntarily agree to them for this activity.';
        label.append(checkbox, checkText);
        const actions = document.createElement('div');
        actions.className = 'nh-agreement-actions';
        const decline = document.createElement('button');
        decline.type = 'button';
        decline.className = 'nh-agreement-decline';
        decline.textContent = 'I do not agree';
        const accept = document.createElement('button');
        accept.type = 'button';
        accept.className = 'nh-agreement-accept';
        accept.textContent = 'AGREE AND PROCEED';
        accept.hidden = true;
        const closeDialog = async (accepted) => {
          if (!accepted && currentToken()) {
            try { await api('/agreements/decline', { activity: options.activity || 'booking', role: options.role || 'tenant', agreements: (data.agreements || []).map((item) => ({ ...item, accepted: true })), transactionRef: options.transactionRef, bookingId: options.bookingId, propertyId: options.propertyId }); } catch (_) { /* a declined agreement never authorises the action */ }
          }
          overlay.remove();
          resolve(accepted ? (data.agreements || []).map((item) => ({ type: item.type, version: item.version, hash: item.hash, accepted: true })) : null);
        };
        checkbox.addEventListener('change', () => { accept.hidden = !checkbox.checked; });
        decline.addEventListener('click', () => closeDialog(false));
        close.addEventListener('click', () => closeDialog(false));
        accept.addEventListener('click', () => { if (checkbox.checked) closeDialog(true); });
        actions.append(decline, accept);
        foot.append(label, actions);
        dialog.append(head, body, foot);
        overlay.appendChild(dialog);
        overlay.addEventListener('click', (event) => { if (event.target === overlay) closeDialog(false); });
        document.body.appendChild(overlay);
        checkbox.focus();
      }));
  }
  window.NHAgreements = { review };
})(window, document);
