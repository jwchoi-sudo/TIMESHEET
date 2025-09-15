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

document.addEventListener('DOMContentLoaded', () => {
  const root = document.getElementById('md-root');
  const toc  = document.getElementById('md-toc');
  if (!root || !toc) return;

  // 1) 본문 헤딩 수집 (h1~h4)
  const headings = Array.from(root.querySelectorAll('h1, h2, h3, h4'));

  // 2) id 없으면 자동 생성 (슬러그)
  const slugify = (s) =>
    s.toLowerCase()
     .trim()
     .replace(/[^\w\uAC00-\uD7A3\s-]/g, '') // 한글 허용, 특수문자 제거
     .replace(/\s+/g, '-');

  headings.forEach(h => {
    if (!h.id) h.id = slugify(h.textContent);
  });

// 제목에서 표시용 텍스트만 추출 (#, 앵커 제거)
const getHeadingLabel = (h) => {
  // 헤딩 복제 후 안의 앵커 요소 제거
  const clone = h.cloneNode(true);
  clone.querySelectorAll('a[href^="#"], .headerlink, .anchor').forEach(el => el.remove());
  // 맨 앞 # 기호와 불필요한 공백 제거
  return (clone.textContent || '')
    .replace(/^[#\s]+/, '')     // 앞쪽 # 및 공백 제거
    .replace(/\s+/g, ' ')       // 연속 공백 정리
    .trim();
};

// 3) TOC DOM 생성
const ul = document.createElement('ul');
const getDepth = (tag) => ({H1:1,H2:2,H3:3,H4:4}[tag] || 1);

headings.forEach(h => {
  const depth = getDepth(h.tagName);
  const li = document.createElement('li');
  li.className = `depth-${depth}`;
  const a = document.createElement('a');
  a.href = `#${h.id}`;
  a.textContent = getHeadingLabel(h);  // ← 수정된 부분
  li.appendChild(a);
  ul.appendChild(li);
});

toc.innerHTML = '';
const title = document.createElement('div');
title.className = 'toc-title';
title.textContent = 'Table of Contents';
toc.appendChild(title);
toc.appendChild(ul);
  // 4) 스무스 스크롤
  toc.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    e.preventDefault();
    const target = document.getElementById(a.getAttribute('href').slice(1));
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // 5) 스크롤 스파이(현재 섹션 하이라이트)
  const links = Array.from(toc.querySelectorAll('a'));
  const byId = Object.fromEntries(headings.map(h => [h.id, h]));

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      const id = entry.target.id;
      const link = links.find(l => l.getAttribute('href') === `#${id}`);
      if (!link) return;
      if (entry.isIntersecting) {
        links.forEach(l => l.classList.remove('is-active'));
        link.classList.add('is-active');
      }
    });
  }, {
    rootMargin: '-40% 0px -55% 0px', // 화면 중앙 근처에 오면 활성화
    threshold: [0, 1.0]
  });

  headings.forEach(h => observer.observe(h));
});
