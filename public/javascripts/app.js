// app.js — consolidated, single DOMContentLoaded

document.addEventListener('DOMContentLoaded', () => {
  /* -----------------------------
   * Helpers: open/close modals
   * ----------------------------- */
  const openModal  = ($el) => $el?.classList.add('is-active');
  const closeModal = ($el) => $el?.classList.remove('is-active');
  const closeAllModals = () => {
    document.querySelectorAll('.modal').forEach(($m) => closeModal($m));
  };

  /* -----------------------------
   * Modal triggers (Bulma pattern)
   * .js-modal-trigger + data-target
   * ----------------------------- */
  (document.querySelectorAll('.js-modal-trigger') || []).forEach(($trigger) => {
    const modalId = $trigger.dataset.target;
    const $modal  = document.getElementById(modalId);

    $trigger.addEventListener('click', () => {
      // optional note injection (for memo-view modal)
      const note = $trigger.getAttribute('data-note');
      if (note && $modal) {
        const noteBox = $modal.querySelector('#modal-note-content');
        if (noteBox) noteBox.textContent = note.replace(/\n/g, '\n');
      }
      openModal($modal);
    });
  });

  // close modal: bg, X, bulma modal-card buttons
  (document.querySelectorAll('.modal-background, .modal-close, .modal-card-head .delete, .modal-card-foot .button') || [])
    .forEach(($close) => {
      const $target = $close.closest('.modal');
      $close.addEventListener('click', () => closeModal($target));
    });

  // ESC to close all
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllModals();
  });

  /* -----------------------------
   * Table filter (local)
   * ----------------------------- */
  const filterInput = document.getElementById('table-filter');
  const filterTable = (value) => {
    const rows = document.querySelectorAll('.table tbody tr');
    rows.forEach((row) => {
      // keep modal-row always visible (they are input rows in modal)
      if (row.classList.contains('modal-row')) return;
      const txt = row.textContent.toLowerCase();
      row.style.display = txt.includes(value) ? '' : 'none';
    });
  };
  if (filterInput) {
    filterInput.addEventListener('input', () => {
      filterTable(filterInput.value.toLowerCase());
    });
  }

  /* -----------------------------
   * Export visible table to clipboard
   * ----------------------------- */
  const exportButton = document.getElementById('export-to-clipboard');
  const exportFilteredTableToClipboard = () => {
    const tbody = document.querySelector('.table tbody');
    if (!tbody) return;
    const visibleRows = Array.from(tbody.rows).filter((r) => r.style.display !== 'none');
    const text = visibleRows
      .map((row) => {
        // skip first cell if it's action buttons
        const tds = Array.from(row.cells).slice(1);
        return tds.map((c) => c.textContent.trim()).join('\t');
      })
      .join('\n');
    navigator.clipboard.writeText(text)
      .then(() => alert('Table copied to clipboard'))
      .catch(() => alert('Unable to copy table to clipboard'));
  };
  if (exportButton) {
    exportButton.addEventListener('click', exportFilteredTableToClipboard);
  }

  /* -----------------------------
   * Navbar burger (Bulma)
   * ----------------------------- */
  Array.from(document.querySelectorAll('.navbar-burger')).forEach((el) => {
    el.addEventListener('click', () => {
      const targetId = el.dataset.target;
      const target   = document.getElementById(targetId);
      el.classList.toggle('is-active');
      target?.classList.toggle('is-active');
    });
  });

  /* -----------------------------
   * Scrolling navbar helper
   * ----------------------------- */
  let prevScroll = window.pageYOffset;
  window.addEventListener('scroll', () => {
    const cur = window.pageYOffset;
    const navbar = document.querySelector('.custom-navbar');
    if (!navbar) return;
    if (prevScroll > cur) {
      navbar.classList.remove('navbar-scroll-down');
      navbar.classList.add('navbar-scroll-up');
    } else {
      navbar.classList.remove('navbar-scroll-up');
      navbar.classList.add('navbar-scroll-down');
    }
    prevScroll = cur;
  }, { passive: true });

  /* -----------------------------
   * New Entry Modal — AJAX save
   * ----------------------------- */
  const modal     = document.getElementById('modal-new-entry');
  const form      = document.getElementById('entryModalForm'); // required in index.ejs
  const btnSave   = document.getElementById('btnModalSave');
  const btnExit   = document.getElementById('btnModalExit');
  const btnClear  = document.getElementById('btnModalClear');
  const btnCloseX = document.getElementById('btnModalClose');

  // modal summary (inside modal)
  const summaryBox = document.getElementById('modalSummary');
  const tableBody  = document.querySelector('#modalSummaryTable tbody');

  if (form) {
    // prevent default submit (we use fetch)
    form.addEventListener('submit', (e) => e.preventDefault());

    const sessionEntries = [];
    const formToParams = (f) => new URLSearchParams(new FormData(f)); // includes _csrf

    const renderSummary = () => {
      if (!summaryBox || !tableBody) return;
      tableBody.innerHTML = '';
      sessionEntries.forEach((e) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${e.timesheetDate || ''}</td>
          <td>${e.clientCode || ''}</td>
          <td>${e.projectCode || ''}</td>
          <td>${e.activityCode || ''}</td>
          <td class="has-text-right">${e.hoursWorked || ''}</td>
          <td class="is-clipped" style="max-width:280px">${(e.notes || '').replace(/\n/g,' ')}</td>
        `;
        tableBody.appendChild(tr);
      });
      summaryBox.style.display = sessionEntries.length ? '' : 'none';
    };

    // SAVE: store to DB with AJAX, keep modal open, append to summary
    btnSave?.addEventListener('click', async () => {
      try {
        const res = await fetch(form.action || '/', {
          method: 'POST',
          headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          },
          body: formToParams(form).toString(),
        });

        const ct = res.headers.get('content-type') || '';
        if (!res.ok) throw new Error(`Save failed (${res.status})`);
        const data = ct.includes('application/json') ? await res.json() : { ok: true };
        if (data.ok === false) throw new Error(data.error || 'Save failed');

        const payload = Object.fromEntries(new FormData(form).entries());
        sessionEntries.push({
          timesheetDate: payload.timesheetDate,
          clientCode:  payload.clientCode,
          projectCode: payload.projectCode,
          activityCode:payload.activityCode,
          hoursWorked: payload.hoursWorked,
          notes:       payload.notes,
        });
        renderSummary();

        // reset some fields for quick consecutive input
        form.querySelector('[name="hoursWorked"]')?.setAttribute('value', '0');
        const hours = form.querySelector('[name="hoursWorked"]');
        if (hours) hours.value = '0';
        const notes = form.querySelector('[name="notes"]');
        if (notes) notes.value = '';
        form.querySelector('[name="activityCode"]')?.focus();

      } catch (err) {
        console.error(err);
        alert('Save failed. Check server logs.');
      }
    });

    // EXIT → go back to index list
    btnExit?.addEventListener('click', () => {
      window.location.href = '/index';
    });

    // CLEAR current inputs
    btnClear?.addEventListener('click', () => form.reset());

    // close button inside modal
    btnCloseX?.addEventListener('click', () => closeModal(modal));
  }
});