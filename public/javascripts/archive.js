/* eslint-env browser */
document.addEventListener('DOMContentLoaded', () => {
  const fileInput = document.getElementById('archive-file');
  const hashInput = document.getElementById('archive-hash');
  const progressEl = document.getElementById('hash-progress');
  const calcBtn = document.getElementById('btn-calc-hash');
  const saveBtn = document.getElementById('btn-save-record');
  const verifyBtn = document.getElementById('btn-verify-record');
  const showSaveBtn = document.getElementById('btn-show-save');
  const showVerifyBtn = document.getElementById('btn-show-verify');
  const saveResult = document.getElementById('save-result');
  const verifyResult = document.getElementById('verify-result');
  const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';

  const saveClientCode = document.getElementById('save-client-code');
  const saveProjectCode = document.getElementById('save-project-code');
  const saveSettlementDate = document.getElementById('save-settlement-date');
  const saveReportDate = document.getElementById('save-report-date');
  const saveFilePath = document.getElementById('save-file-path');
  const verifyEngCode = document.getElementById('verify-eng-code');
  const recordsBody = document.getElementById('archive-records-body');
  const verifyReportModal = document.getElementById('verify-report-modal');
  const verifyReportContent = document.getElementById('verify-report-content');
  const verifyReportCloseX = document.getElementById('verify-report-close-x');
  const verifyReportCloseBtn = document.getElementById('verify-report-close-btn');
  const verifyReportPrintBtn = document.getElementById('verify-report-print-btn');
  const modeBox = document.getElementById('archive-mode-box');
  const saveBox = document.getElementById('archive-save-box');
  const verifyBox = document.getElementById('archive-verify-box');
  const clientMap = {};
  const projectMap = {};

  Array.from(saveClientCode?.options || []).forEach((option) => {
    const code = option.value;
    if (code) clientMap[code] = option.dataset.clientName || code;
  });

  Array.from(saveProjectCode?.options || []).forEach((option) => {
    const code = option.value;
    if (code) projectMap[code] = option.dataset.projectDescription || code;
  });

  const pad2 = (n) => String(n).padStart(2, '0');

  /** Date-only fields stored as UTC midnight — show the civil date that was saved. */
  const formatUtcDate = (value) => {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
  };

  /**
   * Exact archive clock (viewer timezone) + TZ abbreviation; tooltip shows UTC ISO for policy/debug review.
   * @param {{ includeUtcLine?: boolean }} [opts] — if true, append visible UTC line (e.g. for print/PDF).
   */
  const formatArchivedAtHtml = (value, opts = {}) => {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    const display = new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      timeZoneName: 'short',
    }).format(date);
    const isoUtc = date.toISOString();
    const main = `<span class="is-family-monospace" style="white-space:nowrap" title="UTC (ISO): ${isoUtc}">${display}</span>`;
    if (opts.includeUtcLine) {
      return `${main}<br><span class="is-size-7 has-text-grey is-family-monospace">UTC: ${isoUtc}</span>`;
    }
    return main;
  };

  const complianceBadge = (status) => {
    if (status === 'within_deadline') {
      return '<span class="tag is-success is-light">Within 60 days</span>';
    }
    if (status === 'overdue') {
      return '<span class="tag is-danger is-light">Overdue</span>';
    }
    return '<span class="tag is-light">Unknown</span>';
  };

  const formatDaysAfterReport = (record) => {
    const n = record.daysAfterReportDate;
    if (n == null || Number.isNaN(n)) return '—';
    return String(n);
  };

  const renderRecords = (records) => {
    if (!recordsBody) return;
    if (!records || records.length === 0) {
      recordsBody.innerHTML = '<tr><td colspan="10" class="has-text-grey">No saved records found.</td></tr>';
      return;
    }

    recordsBody.innerHTML = records
      .map(
        (record) => `<tr>
          <td><code>${record.engCode || '-'}</code></td>
          <td>${clientMap[record.clientCode] || '-'}</td>
          <td>${projectMap[record.projectCode] || '-'}</td>
          <td>${formatUtcDate(record.settlementDate)}</td>
          <td>${formatUtcDate(record.reportDate)}</td>
          <td class="has-text-right">${formatDaysAfterReport(record)}</td>
          <td>${record.filePath || '-'}</td>
          <td>${complianceBadge(record.complianceStatus)}</td>
          <td>${formatArchivedAtHtml(record.serverTimestamp)}</td>
          <td><button class="button is-small is-light js-use-eng-code" data-eng-code="${record.engCode || ''}">Use</button></td>
        </tr>`,
      )
      .join('');
  };

  const loadRecords = async () => {
    try {
      const response = await fetch('/archive/api/records', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      const data = await response.json();
      if (!response.ok || data.ok === false) {
        throw new Error(data.message || data.error || 'Failed to load records');
      }
      renderRecords(data.records || []);
    } catch (error) {
      if (recordsBody) {
        recordsBody.innerHTML = `<tr><td colspan="10" class="has-text-danger">${error.message}</td></tr>`;
      }
    }
  };

  const setProgress = (value) => {
    progressEl.value = value;
    progressEl.textContent = `${value}%`;
  };

  const showModeSelector = () => {
    modeBox?.classList.remove('is-hidden');
  };

  const showSaveSection = () => {
    saveBox?.classList.remove('is-hidden');
    verifyBox?.classList.add('is-hidden');
  };

  const showVerifySection = () => {
    verifyBox?.classList.remove('is-hidden');
    saveBox?.classList.add('is-hidden');
  };

  const openReportModal = (reportHtml) => {
    if (!verifyReportModal || !verifyReportContent) return;
    verifyReportContent.innerHTML = reportHtml;
    verifyReportModal.classList.add('is-active');
  };

  const closeReportModal = () => {
    verifyReportModal?.classList.remove('is-active');
  };

  const buildVerificationReportHtml = (verificationData, fallbackEngCode, currentHash) => {
    const statusText =
      verificationData.status === 'authentic'
        ? 'Authentic (hash matched)'
        : 'Compromised (hash mismatch)';

    return `
      <h3 class="title is-6">Verification Summary</h3>
      <table class="table is-fullwidth is-striped">
        <tbody>
          <tr><th>Status</th><td>${statusText}</td></tr>
          <tr><th>Engagement Code</th><td><code>${verificationData.record.engCode || fallbackEngCode}</code></td></tr>
          <tr><th>Client</th><td>${clientMap[verificationData.record.clientCode] || verificationData.record.clientCode || '-'}</td></tr>
          <tr><th>Project</th><td>${projectMap[verificationData.record.projectCode] || verificationData.record.projectCode || '-'}</td></tr>
          <tr><th>Yearend</th><td>${formatUtcDate(verificationData.record.settlementDate)}</td></tr>
          <tr><th>Audit Report Date</th><td>${formatUtcDate(verificationData.record.reportDate)}</td></tr>
          <tr><th>Archived At</th><td>${formatArchivedAtHtml(verificationData.record.serverTimestamp, { includeUtcLine: true })}</td></tr>
          <tr><th>Days after report (UTC)</th><td>${formatDaysAfterReport(verificationData.record)}</td></tr>
          <tr><th>Compliance</th><td>${verificationData.record.complianceStatus || '-'}</td></tr>
          <tr><th>Archive Path</th><td>${verificationData.record.filePath || '-'}</td></tr>
          <tr><th>Current Hash (Calculated)</th><td><code>${String(currentHash || '').toUpperCase()}</code></td></tr>
          <tr><th>Archived Hash (Recorded)</th><td><code>${verificationData.record.hash || '-'}</code></td></tr>
        </tbody>
      </table>
      <h4 class="title is-6 mt-4">Procedure</h4>
      <ol class="is-size-7" style="padding-left: 1.2rem;">
        <li>Re-calculate SHA-256 from current ZIP in browser (no upload).</li>
        <li>Load archived metadata (hash, path, archived timestamp, audit report date).</li>
        <li>Compare current hash against archived hash for the selected engagement.</li>
        <li>Evaluate 60-day compliance using ArchivedAt and Audit Report Date.</li>
      </ol>
      <h4 class="title is-6 mt-4">Interpretation</h4>
      <ul class="is-size-7" style="padding-left: 1.2rem;">
        <li><strong>Authentic:</strong> Hashes match; file content is technically consistent with archived record.</li>
        <li><strong>Compromised:</strong> Hashes differ; file content differs from archived record.</li>
        <li>
          <strong>Path Independence:</strong>
          Changing path alone does not affect authenticity if file bytes are identical.
        </li>
      </ul>
      <p class="is-size-7 has-text-grey">
        This report is generated from archived metadata and current hash comparison.
      </p>
    `;
  };

  fileInput?.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file?.name && !saveFilePath.value.trim()) {
      // Keep this as a hint only; real storage path must be entered manually.
      saveFilePath.value = file.name;
    }
  });

  calcBtn?.addEventListener('click', () => {
    const file = fileInput?.files?.[0];
    if (!file) {
      alert('Select a ZIP file first.');
      return;
    }

    setProgress(0);
    hashInput.value = '';

    const worker = new Worker('/javascripts/hashWorker.js');
    worker.postMessage(file);
    worker.onmessage = (event) => {
      const { progress, hash, error } = event.data;
      if (typeof progress === 'number') {
        setProgress(progress);
      }
      if (hash) {
        hashInput.value = hash;
        showModeSelector();
        worker.terminate();
      }
      if (error) {
        alert(error);
        worker.terminate();
      }
    };
  });

  saveBtn?.addEventListener('click', async () => {
    try {
      const payload = {
        clientCode: saveClientCode.value.trim(),
        projectCode: saveProjectCode.value.trim(),
        settlementDate: saveSettlementDate.value,
        reportDate: saveReportDate.value,
        filePath: saveFilePath.value.trim(),
        hash: hashInput.value.trim(),
      };

      if (!payload.filePath || payload.filePath.toLowerCase().includes('fakepath')) {
        throw new Error('Please enter the real archive storage path manually.');
      }

      const response = await fetch('/archive/api/records', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'CSRF-Token': csrfToken,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok || data.ok === false) {
        throw new Error(data.message || data.error || 'Save failed');
      }

      saveResult.className = 'has-text-success mt-3';
      saveResult.textContent = `Saved and verified. Compliance: ${data.record.complianceStatus}.`;
      const yearendCode = (payload.settlementDate || '').replace(/-/g, '');
      verifyEngCode.value = `${payload.clientCode}-${payload.projectCode}-${yearendCode}`;
      showVerifySection();
      await loadRecords();
      if (data.verification) {
        verifyResult.className =
          data.verification.status === 'authentic' ? 'has-text-success mt-3' : 'has-text-danger mt-3';
        verifyResult.textContent =
          data.verification.status === 'authentic'
            ? 'Initial verification result: Authentic'
            : 'Initial verification result: Compromised';
        openReportModal(buildVerificationReportHtml(data.verification, verifyEngCode.value, payload.hash));
      }
    } catch (error) {
      saveResult.className = 'has-text-danger mt-3';
      saveResult.textContent = error.message;
    }
  });

  verifyBtn?.addEventListener('click', async () => {
    try {
      const payload = {
        engCode: verifyEngCode.value.trim(),
        hash: hashInput.value.trim(),
      };

      const response = await fetch('/archive/api/verify', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'CSRF-Token': csrfToken,
        },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok || data.ok === false) {
        throw new Error(data.message || data.error || 'Verification failed');
      }

      const statusText =
        data.status === 'authentic'
          ? 'Authentic (hash matched)'
          : 'Compromised (hash mismatch)';
      verifyResult.className =
        data.status === 'authentic' ? 'has-text-success mt-3' : 'has-text-danger mt-3';
      verifyResult.textContent = `${statusText} / Compliance: ${data.record.complianceStatus}`;

      openReportModal(buildVerificationReportHtml(data, payload.engCode, payload.hash));
    } catch (error) {
      verifyResult.className = 'has-text-danger mt-3';
      verifyResult.textContent = error.message;
    }
  });

  recordsBody?.addEventListener('click', (event) => {
    const button = event.target.closest('.js-use-eng-code');
    if (!button) return;
    verifyEngCode.value = button.dataset.engCode || '';
    showModeSelector();
    showVerifySection();
    verifyEngCode.focus();
  });

  showSaveBtn?.addEventListener('click', showSaveSection);
  showVerifyBtn?.addEventListener('click', showVerifySection);
  verifyReportCloseX?.addEventListener('click', closeReportModal);
  verifyReportCloseBtn?.addEventListener('click', closeReportModal);
  verifyReportModal?.querySelector('.modal-background')?.addEventListener('click', closeReportModal);
  verifyReportPrintBtn?.addEventListener('click', () => {
    const reportWindow = window.open('', '_blank', 'width=900,height=700');
    if (!reportWindow) return;

    reportWindow.document.write(`
      <html>
        <head>
          <title>Integrity Verification Report</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 24px; }
            h1 { margin-bottom: 12px; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background: #f5f5f5; width: 220px; }
          </style>
        </head>
        <body>
          <h1>Integrity Verification Report</h1>
          ${verifyReportContent?.innerHTML || ''}
        </body>
      </html>
    `);
    reportWindow.document.close();
    reportWindow.focus();
    reportWindow.print();
  });

  loadRecords();
});
