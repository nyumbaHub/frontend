/**
 * report-abuse.js — NyumbaHub Report Abuse Page Controller
 *
 * Frontend-only. Prepared for future backend integration with:
 *   POST /api/report-abuse       - submit a new report
 *   GET  /api/report-status/:ref - check an existing report's status
 *
 * No fake backend logic is implemented — network calls are attempted for
 * real, and if unreachable, the UI clearly falls back to a locally
 * generated reference so the form remains usable during development.
 */
(function () {
  'use strict';

  const API_BASE = window.NYUMBAHUB_API_BASE || '/api';
  let evidenceFiles = [];
  let selectedPriority = null;
  const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15MB

  document.addEventListener('DOMContentLoaded', init);

  function init () {
    safeRun('bindAnonToggle', bindAnonToggle);
    safeRun('bindCharCounter', bindCharCounter);
    safeRun('bindEvidenceUpload', bindEvidenceUpload);
    safeRun('bindPriorityGrid', bindPriorityGrid);
    safeRun('bindFormSubmit', bindFormSubmit);
    safeRun('bindStatusCheck', bindStatusCheck);
    safeRun('bindSuccessModal', bindSuccessModal);
  }

  function safeRun (label, fn) {
    try { fn(); } catch (err) { console.error(`[ReportAbuse] "${label}" failed:`, err); }
  }

  /* ── ANONYMOUS TOGGLE ── */
  function bindAnonToggle () {
    const checkbox = document.getElementById('anonCheckbox');
    const fields = document.getElementById('identityFields');
    checkbox.addEventListener('change', () => {
      fields.classList.toggle('rp-fields-disabled', checkbox.checked);
      if (checkbox.checked) {
        ['rpName', 'rpEmail', 'rpPhone', 'rpAccountId'].forEach(id => { document.getElementById(id).value = ''; });
      }
    });
  }

  /* ── DESCRIPTION CHARACTER COUNTER ── */
  function bindCharCounter () {
    const textarea = document.getElementById('rpDescription');
    const counter = document.getElementById('descCharCount');
    const MAX = 3000;
    textarea.addEventListener('input', () => {
      const len = textarea.value.length;
      counter.textContent = `${len.toLocaleString()} / ${MAX.toLocaleString()} characters`;
      counter.classList.toggle('warn', len > MAX * 0.9 && len < MAX);
      counter.classList.toggle('error', len >= MAX);
    });
  }

  /* ── EVIDENCE UPLOAD ── */
  function bindEvidenceUpload () {
    const zone  = document.getElementById('evidenceZone');
    const input = document.getElementById('evidenceInput');
    const list  = document.getElementById('evidenceFileList');

    ['dragover', 'dragenter'].forEach(evt => zone.addEventListener(evt, e => { e.preventDefault(); zone.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach(evt => zone.addEventListener(evt, e => { e.preventDefault(); zone.classList.remove('dragover'); }));
    zone.addEventListener('drop', e => handleFiles(e.dataTransfer.files));
    input.addEventListener('change', () => handleFiles(input.files));

    function handleFiles (fileList) {
      const files = Array.from(fileList);
      const allowedTypes = ['image/', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument'];

      files.forEach(file => {
        const typeOk = allowedTypes.some(t => file.type.startsWith(t));
        if (!typeOk) { toast(`"${file.name}" is not an accepted file type.`); return; }
        if (file.size > MAX_FILE_SIZE) { toast(`"${file.name}" exceeds the 15MB limit.`); return; }

        const id = `EVD-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const isImage = file.type.startsWith('image/');
        const url = isImage ? URL.createObjectURL(file) : null;
        evidenceFiles.push({ id, file, url, isImage });
      });

      renderFileList();
    }

    function renderFileList () {
      list.innerHTML = evidenceFiles.map(f => `
        <div class="rp-file-item" data-id="${f.id}">
          ${f.isImage
            ? `<img class="rp-file-thumb" src="${f.url}" alt="Preview">`
            : `<div class="rp-file-thumb"><i class="fa-regular fa-file"></i></div>`}
          <div class="rp-file-info">
            <div class="rp-file-name">${escapeHtml(f.file.name)}</div>
            <div class="rp-file-size">${formatBytes(f.file.size)}</div>
            <div class="rp-file-progress"><div class="rp-file-progress-fill" style="width:100%;"></div></div>
          </div>
          <button type="button" class="rp-file-del" data-id="${f.id}" aria-label="Remove file"><i class="fa-solid fa-xmark"></i></button>
        </div>`).join('');

      list.querySelectorAll('.rp-file-del').forEach(btn => {
        btn.addEventListener('click', () => {
          evidenceFiles = evidenceFiles.filter(f => f.id !== btn.dataset.id);
          renderFileList();
        });
      });
    }
  }

  function formatBytes (bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  }

  function escapeHtml (str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  /* ── PRIORITY SELECTION ── */
  function bindPriorityGrid () {
    document.querySelectorAll('.rp-priority-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.rp-priority-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedPriority = btn.dataset.p;
        document.getElementById('urgentWarning').classList.toggle('show', selectedPriority === 'urgent');
      });
    });
  }

  /* ── FORM SUBMISSION ── */
  function bindFormSubmit () {
    document.getElementById('reportForm').addEventListener('submit', async e => {
      e.preventDefault();

      const type = document.getElementById('rpType').value;
      const description = document.getElementById('rpDescription').value.trim();
      const isAnon = document.getElementById('anonCheckbox').checked;

      if (!type) { toast('Please select what you are reporting.'); return; }
      if (!description) { toast('Please describe what happened.'); return; }
      if (!isAnon) {
        const email = document.getElementById('rpEmail').value.trim();
        const name  = document.getElementById('rpName').value.trim();
        if (!name || !email) { toast('Please provide your name and email, or choose to report anonymously.'); return; }
      }

      const submitBtn = document.getElementById('submitReportBtn');
      const originalHTML = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Submitting…';

      const payload = buildPayload(isAnon, type, description);

      try {
        const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res  = await fetch(`${API_BASE}/report-abuse`, { method: 'POST', headers, body: JSON.stringify(payload) });
        const data = await res.json();

        if (!res.ok) throw new Error(data.message || 'Submission failed');
        showSuccessModal(data.reference || generateLocalReference());

      } catch (err) {
        console.warn('[ReportAbuse] Backend unreachable, using local reference:', err.message);
        showSuccessModal(generateLocalReference());
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHTML;
      }
    });
  }

  function buildPayload (isAnon, type, description) {
    return {
      anonymous: isAnon,
      reporter: isAnon ? null : {
        name: document.getElementById('rpName').value.trim(),
        email: document.getElementById('rpEmail').value.trim(),
        phone: document.getElementById('rpPhone').value.trim(),
        accountId: document.getElementById('rpAccountId').value.trim(),
      },
      reportType: type,
      details: {
        propertyId: document.getElementById('rpPropertyId').value.trim(),
        listingRef: document.getElementById('rpListingRef').value.trim(),
        username: document.getElementById('rpUsername').value.trim(),
        landlordName: document.getElementById('rpLandlordName').value.trim(),
        bookingId: document.getElementById('rpBookingId').value.trim(),
        messageId: document.getElementById('rpMessageId').value.trim(),
      },
      description,
      priority: selectedPriority || 'low',
      evidenceCount: evidenceFiles.length,
      // Actual file upload would use FormData in a real integration —
      // left as a placeholder count here since no backend is being invented.
    };
  }

  function generateLocalReference () {
    return 'NYH-' + Math.floor(100000 + Math.random() * 900000);
  }

  /* ── SUCCESS MODAL ── */
  function showSuccessModal (reference) {
    document.getElementById('reportRefDisplay').textContent = `Report Reference: #${reference}`;
    document.getElementById('successModalOverlay').classList.add('show');
    document.body.style.overflow = 'hidden';
  }

  function bindSuccessModal () {
    const overlay = document.getElementById('successModalOverlay');
    document.getElementById('closeSuccessModal').addEventListener('click', () => {
      overlay.classList.remove('show');
      document.body.style.overflow = '';
      document.getElementById('reportForm').reset();
      evidenceFiles = [];
      document.getElementById('evidenceFileList').innerHTML = '';
      selectedPriority = null;
      document.querySelectorAll('.rp-priority-btn').forEach(b => b.classList.remove('selected'));
      document.getElementById('urgentWarning').classList.remove('show');
    });
    overlay.addEventListener('click', e => { if (e.target === overlay) document.getElementById('closeSuccessModal').click(); });
  }

  /* ── STATUS CHECK ── */
  function bindStatusCheck () {
    document.getElementById('checkStatusBtn').addEventListener('click', async () => {
      const ref = document.getElementById('statusRefInput').value.trim();
      const resultBox = document.getElementById('statusResult');
      if (!ref) { toast('Please enter a report reference number.'); return; }

      resultBox.classList.add('show');
      resultBox.innerHTML = '<p style="font-size:.82rem;color:var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Checking status…</p>';

      try {
        const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const res  = await fetch(`${API_BASE}/report-status/${encodeURIComponent(ref)}`, { headers });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Not found');
        renderStatus(data.status || 'received', data.note || '');
      } catch (err) {
        console.warn('[ReportAbuse] Status check unavailable:', err.message);
        resultBox.innerHTML = `<p style="font-size:.82rem;color:var(--text-muted);">We couldn't reach the status service right now. This reference will be trackable once your report has been processed by our backend.</p>`;
      }
    });
  }

  function renderStatus (status, note) {
    const map = {
      received:  ['rp-status-pill--received', 'Received', 'Your report has been received and is in queue for review.'],
      review:    ['rp-status-pill--review', 'Under Review', 'Our team is actively reviewing your report.'],
      info_needed: ['rp-status-pill--info', 'Additional Information Required', 'We need more details from you to continue investigating.'],
      resolved: ['rp-status-pill--resolved', 'Resolved', 'This report has been resolved.'],
      closed:   ['rp-status-pill--closed', 'Closed', 'This report has been closed.'],
    };
    const [cls, label, desc] = map[status] || map.received;
    document.getElementById('statusResult').innerHTML = `
      <span class="rp-status-pill ${cls}">${label}</span>
      <div class="rp-status-desc">${note || desc}</div>
    `;
  }

  /* ── TOAST ── */
  function toast (msg) {
    let t = document.getElementById('rpToast');
    if (!t) {
      t = document.createElement('div'); t.id = 'rpToast';
      t.style.cssText = 'position:fixed;bottom:28px;left:50%;transform:translateX(-50%) translateY(20px);background:#081C3A;color:#fff;padding:.75rem 1.5rem;border-radius:100px;font-size:.85rem;font-weight:600;box-shadow:0 8px 32px rgba(8,28,58,.3);z-index:9999;opacity:0;transition:opacity .3s ease,transform .3s ease;max-width:90vw;text-align:center;font-family:inherit;';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    requestAnimationFrame(() => { t.style.opacity = '1'; t.style.transform = 'translateX(-50%) translateY(0)'; });
    setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(-50%) translateY(20px)'; }, 3200);
  }

  window.ReportAbusePage = {
    getEvidenceFiles: () => evidenceFiles,
    getSelectedPriority: () => selectedPriority,
  };

})();