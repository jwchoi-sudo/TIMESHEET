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
  const FUTURE_ENTRY_MESSAGE = '휴가(CKP / 000 / 605) 이외에는 미래 일정을 넣을 수 없습니다.';

  function chicagoToday() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());
  }

  function futureEntryBlock(entryForm) {
    const data = Object.fromEntries(new FormData(entryForm).entries());
    const hours = Number(data.hoursWorked);
    const day = String(data.timesheetDate || '').slice(0, 10);
    const vacation = String(data.clientCode || '').trim() === 'CKP'
      && String(data.projectCode || '').trim() === '000'
      && String(data.activityCode || '').trim() === '605';
    if (!(hours > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day <= chicagoToday() || vacation) {
      return '';
    }
    return FUTURE_ENTRY_MESSAGE;
  }

  /* =============================
   *  Bulma modal triggers
   *  .js-modal-trigger + data-target
   * ============================= */
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('.js-modal-trigger');
    if (!trigger) return;
    const modal = document.getElementById(trigger.dataset.target);
    const note = trigger.getAttribute('data-note');
    if (note && modal) {
      const noteBox = modal.querySelector('#modal-note-content');
      if (noteBox) noteBox.textContent = note;
    }
    openModal(modal);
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
    $$('.js-timesheet-entry').forEach((entry) => {
      const text = entry.textContent.toLowerCase();
      entry.style.display = text.includes(q) ? '' : 'none';
    });
  };
  if (filterInput) {
    filterInput.addEventListener('input', () => filterTable(filterInput.value.toLowerCase()));
  }

  const projectSelect = document.getElementById('projectcode');
  const activitySelect = document.getElementById('activitycode');
  const activityClientSelect = projectSelect?.form?.querySelector('[name="clientCode"]');
  if (projectSelect && activitySelect && typeof activityVisibleForProject === 'function') {
    const applyActivityOptions = () => {
      const clientCode = activityClientSelect?.value || '';
      let firstVisible = null;
      Array.from(activitySelect.options).forEach((option) => {
        const show = activityVisibleForProject(projectSelect.value, option.value, clientCode);
        option.hidden = !show;
        option.disabled = !show;
        if (show && !firstVisible) firstVisible = option;
      });
      const selected = activitySelect.options[activitySelect.selectedIndex];
      if (firstVisible && (!selected || selected.disabled)) firstVisible.selected = true;
    };
    projectSelect.addEventListener('change', applyActivityOptions);
    activityClientSelect?.addEventListener('change', applyActivityOptions);
    projectSelect.form?.addEventListener('reset', () => { setTimeout(applyActivityOptions, 0); });
    applyActivityOptions();
  }

  const applyClientProjectLock = (clientSelect, projectField) => {
    if (!clientSelect || !projectField || typeof projectVisibleForClient !== 'function') return;
    const previous = projectField.value;
    Array.from(projectField.options).forEach((option) => {
      const show = projectVisibleForClient(clientSelect.value, option.value);
      option.hidden = !show;
      option.disabled = !show;
    });
    const visible = Array.from(projectField.options).filter((option) => !option.disabled);
    const selected = projectField.options[projectField.selectedIndex];
    const client = String(clientSelect.value || '').trim();
    if (client === 'CKP') {
      const internal = visible.find((option) => option.value === '000');
      if (internal) internal.selected = true;
    } else if (client === 'IND') {
      const individual = visible.find((option) => option.value === '201');
      if (individual) individual.selected = true;
    } else if (!selected || selected.disabled) {
      if (visible[0]) visible[0].selected = true;
    }
    if (projectField.value !== previous || client === 'IND' || client === 'CKP') {
      projectField.dispatchEvent(new Event('change'));
    }
  };

  const entryForm = document.getElementById('entryModalForm');
  let renderEntryClients = () => {};
  if (entryForm && typeof projectVisibleForClient === 'function') {
    const clientSelect = entryForm.querySelector('[name="clientCode"]');
    const entryProjectSelect = entryForm.querySelector('[name="projectCode"]');
    const baseClientOptions = [];
    const seenClients = new Set();
    clientSelect?.querySelectorAll('option').forEach((option) => {
      if (seenClients.has(option.value)) return;
      seenClients.add(option.value);
      baseClientOptions.push({ value: option.value, text: option.textContent });
    });

    const applyProjectOptions = () => {
      applyClientProjectLock(clientSelect, entryProjectSelect);
    };

    renderEntryClients = (recentCodes) => {
      if (!clientSelect) return;
      const codes = (recentCodes || []).filter((code) => seenClients.has(code));
      clientSelect.replaceChildren();
      const addOption = (parent, item) => {
        const option = document.createElement('option');
        option.value = item.value;
        option.textContent = item.text;
        parent.appendChild(option);
      };
      if (codes.length) {
        const recentGroup = document.createElement('optgroup');
        recentGroup.label = 'Recent';
        codes.forEach((code) => {
          const item = baseClientOptions.find((option) => option.value === code);
          if (item) addOption(recentGroup, item);
        });
        clientSelect.appendChild(recentGroup);
        const allGroup = document.createElement('optgroup');
        allGroup.label = 'All';
        baseClientOptions.forEach((item) => addOption(allGroup, item));
        clientSelect.appendChild(allGroup);
      } else {
        baseClientOptions.forEach((item) => addOption(clientSelect, item));
      }
      if (clientSelect.options.length) {
        clientSelect.selectedIndex = 0;
        Array.from(clientSelect.options).forEach((option, index) => {
          option.defaultSelected = index === 0;
        });
      }
      applyProjectOptions();
    };

    clientSelect?.addEventListener('change', applyProjectOptions);
    entryForm.addEventListener('reset', () => { setTimeout(applyProjectOptions, 0); });
    applyProjectOptions();
  }

  $$('form').forEach((form) => {
    if (form.id === 'entryModalForm') return;
    const clientSelect = form.querySelector('[name="clientCode"]');
    const formProjectSelect = form.querySelector('[name="projectCode"]');
    if (!clientSelect || !formProjectSelect) return;
    const applyProjectOptions = () => applyClientProjectLock(clientSelect, formProjectSelect);
    clientSelect.addEventListener('change', applyProjectOptions);
    form.addEventListener('reset', () => { setTimeout(applyProjectOptions, 0); });
    applyProjectOptions();
  });

  const navLoading = document.getElementById('nav-loading');
  let entriesAbort = null;

  const applyEmployeeSelection = (selected, returnUrl) => {
    $$('[aria-label="Employee filter"] a').forEach((link) => {
      const code = link.dataset.employee || '';
      const on = code === selected;
      link.classList.toggle('is-outlined', !on);
      link.classList.remove('is-loading');
      link.removeAttribute('aria-busy');
      if (on && selected) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });

    const select = document.getElementById('employeecode');
    if (select) {
      Array.from(select.options).forEach((option, index) => {
        const on = selected ? option.value === selected : index === 0;
        option.defaultSelected = on;
        option.selected = on;
      });
    }

    const form = document.getElementById('entryModalForm');
    if (form && returnUrl) form.action = returnUrl;
    const exit = document.getElementById('btnModalExit');
    if (exit && returnUrl) exit.dataset.returnUrl = returnUrl;

    let recentCodes = [];
    const results = document.getElementById('timesheet-results');
    if (results?.dataset.recentClients) {
      try {
        const parsed = JSON.parse(results.dataset.recentClients);
        if (Array.isArray(parsed)) recentCodes = parsed;
      } catch (error) {
        recentCodes = [];
      }
    }
    renderEntryClients(recentCodes);
  };

  const loadTimesheetEntries = async (href, { push }) => {
    const results = document.getElementById('timesheet-results');
    if (!results) {
      window.location.href = href;
      return;
    }

    entriesAbort?.abort();
    const abort = new AbortController();
    entriesAbort = abort;
    if (navLoading) navLoading.hidden = false;

    try {
      const response = await fetch(href, {
        headers: { 'X-Timesheet-Partial': 'entries' },
        signal: abort.signal,
      });
      if (response.redirected) {
        window.location.href = response.url;
        return;
      }
      if (!response.ok) throw new Error('Failed to load entries');
      const html = await response.text();
      const template = document.createElement('template');
      template.innerHTML = html.trim();
      const next = template.content.querySelector('#timesheet-results');
      if (!next) throw new Error('Missing timesheet results');
      results.replaceWith(next);
      if (push) history.pushState(null, '', href);
      applyEmployeeSelection(next.dataset.selectedEmployee || '', next.dataset.returnUrl || href);
      if (filterInput && filterInput.value) filterTable(filterInput.value.toLowerCase());
    } catch (error) {
      if (error.name === 'AbortError') return;
      window.location.href = href;
    } finally {
      if (entriesAbort === abort && navLoading) navLoading.hidden = true;
    }
  };

  if (document.getElementById('timesheet-results')) {
    document.addEventListener('click', (event) => {
      const link = event.target.closest('[aria-label="Employee filter"] a, #timesheet-results .pagination-previous, #timesheet-results .pagination-next');
      if (!link) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      if (link.hasAttribute('disabled')) {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      link.classList.add('is-loading');
      link.setAttribute('aria-busy', 'true');
      loadTimesheetEntries(link.href, { push: true });
    });

    window.addEventListener('popstate', () => {
      loadTimesheetEntries(window.location.href, { push: false });
    });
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
          <td data-label="Date">${e.timesheetDate || ''}</td>
          <td data-label="Client">${e.clientCode || ''}</td>
          <td data-label="Project">${e.projectCode || ''}</td>
          <td data-label="Activity">${e.activityCode || ''}</td>
          <td class="has-text-right" data-label="Hours">${e.hoursWorked || ''}</td>
          <td class="is-clipped" data-label="Memo">${(e.notes || '').replace(/\n/g,' ')}</td>
        `;
        tableBody.appendChild(tr);
      });
      summaryBox.style.display = sessionEntries.length ? '' : 'none';
    };

    btnSave?.addEventListener('click', async () => {
      const futureMsg = futureEntryBlock(form);
      if (futureMsg) {
        alert(futureMsg);
        return;
      }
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
        const data = ct.includes('application/json') ? await res.json() : { ok: true };
        if (!res.ok || data.ok === false) {
          const msg = data.errors && data.errors[0] && data.errors[0].msg;
          throw new Error(msg || data.message || `Save failed (${res.status})`);
        }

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
        alert(err.message || 'Save failed. Check server logs.');
      }
    });

    btnExit?.addEventListener('click', () => {
      window.location.href = btnExit.dataset.returnUrl || '/index';
    });
    btnClear?.addEventListener('click', () => form.reset());
    btnCloseX?.addEventListener('click', () => closeModal(entryModal));
  }

  $$('form[action*="/edit/"]').forEach((editForm) => {
    editForm.addEventListener('submit', (event) => {
      const futureMsg = futureEntryBlock(editForm);
      if (!futureMsg) return;
      event.preventDefault();
      alert(futureMsg);
    });
  });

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
