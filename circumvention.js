(function (window, document) {
  'use strict';
  const apiBase = window.NYUMBAHUB_API_BASE || '/api';
  const token = () => (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token')) || '';
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  async function api(path, options) {
    const headers = { 'Content-Type': 'application/json' };
    if (token()) headers.Authorization = 'Bearer ' + token();
    const response = await fetch(apiBase + path, Object.assign({}, options || {}, { headers }));
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || 'The case request could not be completed.');
    return data;
  }
  const form = document.getElementById('circumventionReportForm');
  const list = document.getElementById('circumventionCases');
  const notice = document.getElementById('caseNotice');
  let user = null;
  function setNotice(message, error) { if (notice) { notice.textContent = message; notice.style.color = error ? '#b42318' : '#166534'; } }
  function actionForm(caseItem) {
    const isSubject = Number(caseItem.subject_user_id) === Number(user?.id);
    const admin = user?.role === 'admin';
    if (admin && caseItem.case_status === 'appealed' && caseItem.appeal_status === 'pending') return `<form data-case-action="appeal-decision" data-ref="${escapeHtml(caseItem.reference)}"><label>Appeal decision <select name="outcome"><option value="upheld">Uphold</option><option value="reversed">Reverse</option></select></label><label>Decision note<textarea name="decision" minlength="10" required></textarea></label><button>Record appeal decision</button></form>`;
    if (admin && ['open', 'under_review'].includes(caseItem.case_status)) return `<form data-case-action="decision" data-ref="${escapeHtml(caseItem.reference)}"><label>Review outcome <select name="outcome"><option value="substantiated">Substantiated</option><option value="not_substantiated">Not substantiated</option></select></label><label>Written decision<textarea name="decision" minlength="10" required></textarea></label><label><input type="checkbox" name="legalReviewConfirmed"> Kenyan legal review is complete</label><label>Legal review reference<input name="legalReviewReference" placeholder="Required if review is complete"></label><button>Record written decision</button></form>`;
    if (isSubject && ['open', 'under_review'].includes(caseItem.case_status)) return `<form data-case-action="response" data-ref="${escapeHtml(caseItem.reference)}"><label>Your response<textarea name="response" minlength="10" required></textarea></label><button>Submit response</button></form>`;
    if (isSubject && caseItem.case_status === 'decided') return `<form data-case-action="appeal" data-ref="${escapeHtml(caseItem.reference)}"><label>Appeal the decision<textarea name="appeal" minlength="10" required placeholder="Explain why you are appealing"></textarea></label><button>Submit appeal within 7 days</button></form>`;
    return '';
  }
  function renderCases(items) {
    if (!list) return;
    if (!items.length) { list.innerHTML = '<p>No cases are recorded for your account.</p>'; return; }
    list.innerHTML = items.map((item) => `<article class="case-card"><h3>${escapeHtml(item.reference)} · ${escapeHtml(item.category)}</h3><p><strong>Status:</strong> ${escapeHtml(item.case_status)} · <strong>Remedy review:</strong> ${escapeHtml(item.recovery_status)}</p><p>${escapeHtml(item.allegation)}</p><p><strong>Proposed amount:</strong> KSh ${Math.round(Number(item.proposed_recovery || 0)).toLocaleString('en-KE')} (not a charge)</p>${item.decision_text ? `<p><strong>Written decision:</strong> ${escapeHtml(item.decision_text)}</p>` : ''}${item.appeal_text ? `<p><strong>Appeal:</strong> ${escapeHtml(item.appeal_text)}</p>` : ''}${actionForm(item)}</article>`).join('');
  }
  async function load() {
    if (!token()) { setNotice('Sign in to report a concern, respond to a case, or submit an appeal.', true); if (form) form.hidden = true; if (list) list.innerHTML = ''; return; }
    try {
      const [who, cases] = await Promise.all([api('/auth/me'), api('/circumvention-cases')]);
      user = who.user || null;
      renderCases(cases.cases || []);
      setNotice(user?.role === 'admin' ? 'Administrator case review is enabled. A case decision never charges the proposed amount automatically.' : 'Case reports are reviewed with evidence, notice, a response opportunity, a written decision, and an appeal route.');
    } catch (error) { setNotice(error.message, true); }
  }
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = new FormData(form);
    const evidence = String(values.get('evidence') || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    try {
      await api('/circumvention-cases', { method: 'POST', body: JSON.stringify({ category: values.get('category'), allegation: values.get('allegation'), bookingId: values.get('bookingId'), propertyId: values.get('propertyId'), subjectEid: values.get('subjectEid'), evidence }) });
      form.reset(); setNotice('Report received. This is an allegation for review; no fine or payment was created.'); await load();
    } catch (error) { setNotice(error.message, true); }
  });
  list?.addEventListener('submit', async (event) => {
    const form = event.target.closest('form[data-case-action]'); if (!form) return;
    event.preventDefault(); const values = new FormData(form); const action = form.dataset.caseAction; const ref = encodeURIComponent(form.dataset.ref); const body = Object.fromEntries(values.entries());
    body.legalReviewConfirmed = values.has('legalReviewConfirmed');
    const route = action === 'response' ? `/${ref}/response` : action === 'appeal' ? `/${ref}/appeal` : action === 'appeal-decision' ? `/${ref}/appeal-decision` : `/${ref}/decision`;
    try { await api('/circumvention-cases' + route, { method: action.endsWith('decision') ? 'PATCH' : 'POST', body: JSON.stringify(body) }); setNotice('Your case update was recorded. No automatic charge was created.'); await load(); }
    catch (error) { setNotice(error.message, true); }
  });
  load();
})(window, document);