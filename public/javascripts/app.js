document.addEventListener('DOMContentLoaded', () => {
      
  // Functions to open and close a modal
  function openModal($el) {
    $el.classList.add('is-active');
  }

  function closeModal($el) {
    $el.classList.remove('is-active');
  }

  // Add a click event on buttons to open a specific modal
  (document.querySelectorAll('.js-modal-trigger') || []).forEach(($trigger) => {
    const modal = $trigger.dataset.target;
    const $target = document.getElementById(modal);

    $trigger.addEventListener('click', () => {
      openModal($target);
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
    if (event.code === 'Escape') {
      closeAllModals();
    }
  });
  
  // Add an input event listener to the filter input
  const filterInput = document.getElementById('table-filter');
  filterInput.addEventListener('input', () => {
    filterTable(filterInput.value.toLowerCase());
  });

  // Add a click event listener to the export-to-clipboard button
    const exportButton = document.getElementById('export-to-clipboard');
    exportButton.addEventListener('click', () => {
      exportFilteredTableToClipboard();
    });
  
  // Filter Table

  function filterTable(filterValue) {
    const rows = document.querySelectorAll('.table tbody tr');
  
    rows.forEach((row) => {
      // Check if the row has the class 'modal-row'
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
        // Exclude the first cell in each row (Edit button column)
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
  $navbarBurgers.forEach( el => {
    el.addEventListener('click', () => {

      // Get the target from the "data-target" attribute
      const target = el.dataset.target;
      const $target = document.getElementById(target);

      // Toggle the "is-active" class on both the "navbar-burger" and the "navbar-menu"
      el.classList.toggle('is-active');
      $target.classList.toggle('is-active');

    });
  });
})

var prevScrollPos = window.pageYOffset;

window.onscroll = function() {
  var currentScrollPos = window.pageYOffset;
  var navbar = document.querySelector('.custom-navbar');

  if (prevScrollPos > currentScrollPos) {
    navbar.classList.remove('navbar-scroll-down');
    navbar.classList.add('navbar-scroll-up');
  } else {
    navbar.classList.remove('navbar-scroll-up');
    navbar.classList.add('navbar-scroll-down');
  }

  prevScrollPos = currentScrollPos;
}
