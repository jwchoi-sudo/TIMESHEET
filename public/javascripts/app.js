document.addEventListener('DOMContentLoaded', () => {
  // Functions to open and close a modal
  function openModal($el) {
    $el.classList.add('is-active');
  }

  function closeModal($el) {
    $el.classList.remove('is-active');
  }

  function closeAllModals() {
    document.querySelectorAll('.modal').forEach(($modal) => {
      closeModal($modal);
    });
  }

  // Add a click event on buttons to open a specific modal and inject the note content if available
  (document.querySelectorAll('.js-modal-trigger') || []).forEach(($trigger) => {
    const modalId = $trigger.dataset.target;
    const $modal = document.getElementById(modalId);

    $trigger.addEventListener('click', () => {
      // Inject note content if available
      const note = $trigger.getAttribute('data-note');
      if (note && $modal) {
        const modalNoteContent = $modal.querySelector('#modal-note-content');
        if (modalNoteContent) {
          modalNoteContent.textContent = note.replace(/\n/g, '\n'); // Preserves line breaks
        }
      }
      openModal($modal);
    });
  });

  // Add a click event on various child elements to close the parent modal
  (document.querySelectorAll('.modal-background, .modal-close, .modal-card-head .delete, .modal-card-foot .button') || []).forEach(($close) => {
    const $target = $close.closest('.modal');
    $close.addEventListener('click', () => {
      closeModal($target);
    });
  });

  // Add a keyboard event to close all modals
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeAllModals();
    }
  });

  // Add an input event listener to the filter input
  const filterInput = document.getElementById('table-filter');
  if (filterInput) {
    filterInput.addEventListener('input', () => {
      const filterValue = filterInput.value.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      params.set('filter', filterValue); // 필터 쿼리 추가
      params.set('page', 1); // 필터 변경 시 첫 페이지로 이동
      window.location.search = params.toString(); // URL 업데이트
    });
  }

  // Add a click event listener to the export-to-clipboard button
  const exportButton = document.getElementById('export-to-clipboard');
  if (exportButton) {
    exportButton.addEventListener('click', () => {
      exportFilteredTableToClipboard();
    });
  }

  // Filter Table - Local Filtering (Deprecated for server-side filtering)
  function filterTable(filterValue) {
    const rows = document.querySelectorAll('.table tbody tr');

    rows.forEach((row) => {
      const isModalRow = row.classList.contains('modal-row');
      if (!isModalRow) {
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(filterValue) ? '' : 'none';
      }
    });
  }

  function exportFilteredTableToClipboard() {
    const filteredTable = document.querySelector('.table tbody');
    const visibleRows = Array.from(filteredTable.rows).filter(row => row.style.display !== 'none');
    
    const textToCopy = visibleRows
      .map(row => {
        const cells = Array.from(row.cells).slice(1);
        return cells.map(cell => cell.textContent).join('\t');
      })
      .join('\n');

    navigator.clipboard.writeText(textToCopy)
      .then(() => {
        alert('Table copied to clipboard');
      })
      .catch(err => {
        alert('Unable to copy table to clipboard');
      });
  }

  // Get all "navbar-burger" elements
  const $navbarBurgers = Array.prototype.slice.call(document.querySelectorAll('.navbar-burger'), 0);

  // Add a click event on each of them
  $navbarBurgers.forEach(el => {
    el.addEventListener('click', () => {
      const target = el.dataset.target;
      const $target = document.getElementById(target);

      el.classList.toggle('is-active');
      $target.classList.toggle('is-active');
    });
  });

  // Handle scrolling navbar
  let prevScrollPos = window.pageYOffset;
  window.onscroll = function() {
    const currentScrollPos = window.pageYOffset;
    const navbar = document.querySelector('.custom-navbar');

    if (prevScrollPos > currentScrollPos) {
      navbar.classList.remove('navbar-scroll-down');
      navbar.classList.add('navbar-scroll-up');
    } else {
      navbar.classList.remove('navbar-scroll-up');
      navbar.classList.add('navbar-scroll-down');
    }

    prevScrollPos = currentScrollPos;
  };
});
