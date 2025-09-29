// app.js — unified DOMContentLoaded (client-side)

document.addEventListener('DOMContentLoaded', () => {
  /* =============================
   *  Helpers
   * ============================= */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const openModal  = (el) => el?.classList.add('is-active');
  const closeModal = (el) => el?.classList.remove('is-active');
  const closeAllModals = () => $$('.modal').forEach(closeModal);

  /* =============================
   *  Bulma modal triggers
   *  .js-modal-trigger + data-target
   * ============================= */
  $$('.js-modal-trigger').forEach((trigger) => {
    const modalId = trigger.dataset.target;
    const modal   = document.getElementById(modalId);
    trigger.addEventListener('click', () => {
      // optional: inject memo text for note-view modal
      const note = trigger.getAttribute('data-note');
      if (note && modal) {
        const noteBox = modal.querySelector('#modal-note-content');
        if (noteBox) noteBox.textContent = note.replace(/\n/g, '\n');
      }
      openModal(modal);
    });
  });

  // Close modal by background / X / modal-card foot buttons
  $$('.modal-background, .modal-close, .modal-card-head .delete, .modal-card-foot .button')
    .forEach((closer) => {
      const target = closer.closest('.modal');
      closer.addEventListener('click', () => closeModal(target));
    });

  // ESC closes all modals
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAllModals(); });

  /* =============================
   *  Table filter (local)
   * ============================= */
  const filterInput = $('#table-filter');
  const filterTable = (q) => {
    $$('.table tbody tr').forEach((tr) => {
      if (tr.classList.contains('modal-row')) return; // keep modal input rows untouched
      const text = tr.textContent.toLowerCase();
      tr.style.display = text.includes(q) ? '' : 'none';
    });
  };
  if (filterInput) {
    filterInput.addEventListener('input', () => filterTable(filterInput.value.toLowerCase()));
  }

  /* =============================
   *  Export visible rows to clipboard
   * ============================= */
  const exportBtn = $('#export-to-clipboard');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const tbody = $('.table tbody');
      if (!tbody) return;
      const rows = Array.from(tbody.rows).filter(r => r.style.display !== 'none');
      const text = rows.map(r => Array.from(r.cells).slice(1).map(c => c.textContent.trim()).join('\t')).join('\n');
      navigator.clipboard.writeText(text)
        .then(() => alert('Table copied to clipboard'))
        .catch(() => alert('Unable to copy table to clipboard'));
    });
  }

  /* =============================
   *  Navbar burger (Bulma)
   * ============================= */
  $$('.navbar-burger').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.target);
      btn.classList.toggle('is-active');
      target?.classList.toggle('is-active');
    });
  });

  /* =============================
   *  Scrolling navbar helper
   * ============================= */
  let prevScroll = window.pageYOffset;
  window.addEventListener('scroll', () => {
    const cur = window.pageYOffset;
    const navbar = $('.custom-navbar');
    if (!navbar) return;
    navbar.classList.toggle('navbar-scroll-up',   prevScroll > cur);
    navbar.classList.toggle('navbar-scroll-down', prevScroll <= cur);
    prevScroll = cur;
  }, { passive: true });

  /* =============================
   *  New Entry modal: AJAX Save + summary in modal
   * ============================= */
  const entryModal = document.getElementById('modal-new-entry');
  const form       = document.getElementById('entryModalForm');
  const btnSave    = document.getElementById('btnModalSave');
  const btnExit    = document.getElementById('btnModalExit');
  const btnClear   = document.getElementById('btnModalClear');
  const btnCloseX  = document.getElementById('btnModalClose');

  const summaryBox = document.getElementById('modalSummary');
  const tableBody  = $('#modalSummaryTable tbody');

  if (form) {
    form.addEventListener('submit', (e) => e.preventDefault());

    const sessionEntries = [];
    const formToParams = (f) => new URLSearchParams(new FormData(f)); // includes _csrf if present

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

        // accumulate to modal summary (use timesheetDate instead of entryDate)
        const payload = Object.fromEntries(new FormData(form).entries());
        sessionEntries.push({
          timesheetDate: payload.timesheetDate,
          clientCode:    payload.clientCode,
          projectCode:   payload.projectCode,
          activityCode:  payload.activityCode,
          hoursWorked:   payload.hoursWorked,
          notes:         payload.notes,
        });
        renderSummary();

        // quick-reset selected fields for consecutive input
        const hours = form.querySelector('[name="hoursWorked"]');
        if (hours) { hours.setAttribute('value', '0'); hours.value = '0'; }
        const notes = form.querySelector('[name="notes"]');
        if (notes) notes.value = '';
        form.querySelector('[name="activityCode"]')?.focus();

      } catch (err) {
        console.error(err);
        alert('Save failed. Check server logs.');
      }
    });

    btnExit?.addEventListener('click', () => { window.location.href = '/index'; });
    btnClear?.addEventListener('click', () => form.reset());
    btnCloseX?.addEventListener('click', () => closeModal(entryModal));
  }

  /* =============================
   *  Markdown TOC (left) + heading IDs + smooth scroll + scroll spy
   *  Requires:
   *   - #md-root : markdown container
   *   - #md-toc  : toc container
   *   - CSS: headings have scroll-margin-top set to navbar height
   * ============================= */
  const mdRoot = document.getElementById('md-root');
  const mdToc  = document.getElementById('md-toc');

  if (mdRoot && mdToc) {
    // Collect headings
    const headings = $$('.md-typeset h1, .md-typeset h2, .md-typeset h3, .md-typeset h4, h1, h2, h3, h4', mdRoot);

    // Promote <a name="..."> to parent heading id (legacy anchors)
    headings.forEach(h => {
      const a = h.querySelector('a[name]');
      if (a && !h.id) { h.id = a.getAttribute('name'); a.removeAttribute('name'); }
    });

    // Auto id if missing (slugify)
    const slugify = (s) => s.toLowerCase().trim()
      .replace(/[^\w\uAC00-\uD7A3\s-]/g, '') // allow Korean, strip specials
      .replace(/\s+/g, '-');
    headings.forEach(h => { if (!h.id) h.id = slugify(h.textContent); });

    // Visible label: strip leading '#' anchor glyphs/links shown in heading
    const getHeadingLabel = (h) => {
      const clone = h.cloneNode(true);
      clone.querySelectorAll('a[href^="#"], .headerlink, .anchor').forEach(el => el.remove());
      return (clone.textContent || '').replace(/^[#\s]+/, '').replace(/\s+/g, ' ').trim();
    };

    // Build TOC
    const ul = document.createElement('ul');
    const depthOf = (tag) => ({H1:1,H2:2,H3:3,H4:4}[tag] || 1);
    headings.forEach(h => {
      const li = document.createElement('li');
      li.className = `depth-${depthOf(h.tagName)}`;
      const a = document.createElement('a');
      a.href = `#${h.id}`;
      a.textContent = getHeadingLabel(h);
      li.appendChild(a);
      ul.appendChild(li);
    });
    mdToc.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'toc-title';
    title.textContent = 'Table of Contents';
    mdToc.appendChild(title);
    mdToc.appendChild(ul);

    // Smooth scroll (TOC clicks)
    mdToc.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      e.preventDefault();
      const target = document.getElementById(a.getAttribute('href').slice(1));
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // ----- Scroll spy (anchor-offset aware) -----
    const tocLinks = $$('a', mdToc);

    // CSS에서 설정한 --anchor-offset 읽기 (없으면 80px 가정)
    const getAnchorOffset = () => {
      const v = getComputedStyle(document.documentElement).getPropertyValue('--anchor-offset').trim();
      const n = parseInt(v, 10);
      return Number.isFinite(n) ? n : 80;
    };

    let ticking = false;
    const onScrollSpy = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const offset = getAnchorOffset();
        const pos = window.scrollY + offset + 1; // 헤더 아래 지점 기준
        // 현재 스크롤 위치를 지나간(= 화면 상단 위로 올라간) 헤딩들 중 가장 마지막 것을 활성화
        let currentId = null;
        for (const h of headings) {
          if (h.offsetTop <= pos) currentId = h.id;
          else break; // 위에서부터 정렬되어 있어 처음 초과하면 종료
        }
        // 맨 위로 올라온 경우 첫 헤딩이 화면 아래에 있으면 currentId가 null일 수 있음 → 첫 항목 활성화 방지
        tocLinks.forEach(a => a.classList.remove('is-active'));
        if (currentId) {
          const active = tocLinks.find(a => a.getAttribute('href') === `#${currentId}`);
          active?.classList.add('is-active');
        }
        ticking = false;
      });
    };

    // 스크롤/리사이즈 시 업데이트
    window.addEventListener('scroll', onScrollSpy, { passive: true });
    window.addEventListener('resize', onScrollSpy);
    onScrollSpy();

    // Re-snap when arriving with a hash (direct link/bookmark)
    const resnapToHash = () => {
      if (!location.hash) return;
      const id = decodeURIComponent(location.hash.slice(1));
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ block: 'start' }); // relies on CSS scroll-margin-top
    };
    resnapToHash();
    window.addEventListener('hashchange', resnapToHash);
  }
});
