/**
 * Analysis Tab Client-Side JavaScript
 * Handles chart rendering, client selection, and note management
 */

(function () {
  'use strict';

  // State management
  let state = {
    clients: [],
    allClients: [], // Keep original list
    selectedClientId: null,
    currentStats: null,
    chart: null,
    showZeroClients: false,
    sortBy: 'name', // 'name', 'totalHours', 'perPerson'
  };

  // DOM elements
  const elements = {
    clientList: document.getElementById('clientList'),
    clientSearch: document.getElementById('clientSearch'),
    statsPanel: document.getElementById('statsPanel'),
    toggleZeroBtn: document.getElementById('toggleZeroClients'),
    sortSelect: document.getElementById('sortClients'),
  };

  /**
   * Initialize the analysis page
   */
  async function init() {
    try {
      await loadClients();
      await loadOverallStats(); // Load overall stats by default
      setupEventListeners();
    } catch (error) {
      console.error('Error initializing analysis page:', error);
      showError('Failed to initialize page. Please refresh.');
    }
  }

  /**
   * Load all clients from API
   */
  async function loadClients() {
    try {
      const response = await fetch('/analysis/api/clients');
      const data = await response.json();

      if (!data.ok) {
        throw new Error('Failed to load clients');
      }

      state.allClients = data.clients || [];
      state.clients = filterAndSortClients();
      renderClientList(state.clients);
    } catch (error) {
      console.error('Error loading clients:', error);
      elements.clientList.innerHTML = `
        <div class="empty-state">
          <p class="has-text-danger">Failed to load clients</p>
        </div>
      `;
    }
  }

  /**
   * Filter and sort clients based on current state
   */
  function filterAndSortClients(searchQuery = '') {
    let filtered = [...state.allClients];

    // Filter by search query
    if (searchQuery) {
      const searchText = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (client) =>
          client.clientAlias.toLowerCase().includes(searchText) ||
          client.clientName.toLowerCase().includes(searchText)
      );
    }

    // Filter zero-hour clients
    if (!state.showZeroClients) {
      filtered = filtered.filter((client) => client.totalHours > 0);
    }

    // Sort clients
    filtered.sort((a, b) => {
      switch (state.sortBy) {
        case 'totalHours':
          return b.totalHours - a.totalHours; // Descending
        case 'name':
        default:
          return a.clientAlias.localeCompare(b.clientAlias); // Ascending
      }
    });

    return filtered;
  }

  /**
   * Render client list
   */
  function renderClientList(clients) {
    if (!clients || clients.length === 0) {
      const message = state.showZeroClients
        ? 'No clients found'
        : 'No clients with hours in last 24 months';
      elements.clientList.innerHTML = `
        <div class="empty-state">
          <p>${message}</p>
        </div>
      `;
      return;
    }

    const html = clients
      .map(
        (client) => `
        <div class="client-item ${client.isIncreasing ? 'has-yoy-increase' : ''}" data-client-id="${client._id}">
          <div class="client-alias">
            ${client.clientAlias}
            ${client.isIncreasing ? '<span class="icon has-text-success" title="Year-over-year increase"><i class="fas fa-arrow-trend-up"></i></span>' : ''}
          </div>
          <div class="client-name">${client.clientName}</div>
          <div class="client-stats">
            <div class="client-stats-row">
              <span class="client-stats-label">Total:</span>
              <span>${client.totalHours.toFixed(0)}h</span>
            </div>
            <div class="client-stats-row">
              <span class="client-stats-label">Avg/Mo:</span>
              <span>${client.monthlyAverage.toFixed(0)}h</span>
            </div>
          </div>
        </div>
      `
      )
      .join('');

    elements.clientList.innerHTML = html;
  }

  /**
   * Update client list display
   */
  function updateClientList(searchQuery = '') {
    state.clients = filterAndSortClients(searchQuery);
    renderClientList(state.clients);
  }

  /**
   * Toggle zero-hour clients visibility
   */
  function toggleZeroClients() {
    state.showZeroClients = !state.showZeroClients;

    // Update button
    const btn = elements.toggleZeroBtn;
    if (state.showZeroClients) {
      btn.classList.remove('is-light');
      btn.classList.add('is-info');
      btn.querySelector('span:last-child').textContent = 'Hide 0h';
    } else {
      btn.classList.remove('is-info');
      btn.classList.add('is-light');
      btn.querySelector('span:last-child').textContent = 'Show 0h';
    }

    updateClientList(elements.clientSearch.value);
  }

  /**
   * Change sort order
   */
  function changeSortOrder(sortBy) {
    state.sortBy = sortBy;
    updateClientList(elements.clientSearch.value);
  }

  /**
   * Load overall statistics (Audit vs Other)
   */
  async function loadOverallStats() {
    try {
      const response = await fetch('/analysis/api/overall');
      const data = await response.json();

      if (!data.ok) {
        throw new Error('Failed to load overall statistics');
      }

      renderOverallStats(data.data);
    } catch (error) {
      console.error('Error loading overall stats:', error);
      showError('Failed to load overall statistics. Please try again.');
    }
  }

  /**
   * Select a client and load their stats
   */
  async function selectClient(clientId) {
    // If clicking the same client, deselect and show overall stats
    if (state.selectedClientId === clientId) {
      document.querySelectorAll('.client-item').forEach((item) => {
        item.classList.remove('is-active');
      });
      state.selectedClientId = null;
      await loadOverallStats();
      return;
    }

    // Update UI selection state
    document.querySelectorAll('.client-item').forEach((item) => {
      item.classList.remove('is-active');
    });

    const selectedItem = document.querySelector(`[data-client-id="${clientId}"]`);
    if (selectedItem) {
      selectedItem.classList.add('is-active');
    }

    state.selectedClientId = clientId;

    // Show loading state
    elements.statsPanel.innerHTML = `
      <div class="loading-spinner">
        <span class="icon">
          <i class="fas fa-spinner fa-pulse"></i>
        </span>
        <p>Loading statistics...</p>
      </div>
    `;

    try {
      // Load stats
      const statsResponse = await fetch(`/analysis/api/stats/${clientId}`);
      const statsData = await statsResponse.json();

      if (!statsData.ok) {
        throw new Error('Failed to load statistics');
      }

      state.currentStats = statsData.data;
      renderStats(statsData.data);
    } catch (error) {
      console.error('Error loading client data:', error);
      showError('Failed to load client data. Please try again.');
    }
  }

  /**
   * Render overall statistics
   */
  function renderOverallStats(data) {
    const { stats } = data;

    const html = `
      <!-- Summary Cards -->
      <div class="columns">
        <div class="column">
          <div class="box has-text-centered">
            <p class="heading">Total Hours (last 12 months)</p>
            <p class="title is-4">${stats.totalHours.toFixed(0)}</p>
            <p class="help">&nbsp;</p>
          </div>
        </div>
        <div class="column">
          <div class="box has-text-centered" style="background-color: #e3f2fd;">
            <p class="heading">Chargeable Hours</p>
            <p class="title is-4">${stats.totalChargeableHours.toFixed(0)}</p>
            <p class="help">${stats.chargeablePercentage}%</p>
          </div>
        </div>
        <div class="column">
          <div class="box has-text-centered" style="background-color: #fce4ec;">
            <p class="heading">Non-Chargeable</p>
            <p class="title is-4">${stats.totalNonChargeableHours.toFixed(0)}</p>
            <p class="help">${stats.nonChargeablePercentage}%</p>
          </div>
        </div>
      </div>

      <!-- Chart and Table Side by Side -->
      <div class="chart-table-row">
        <!-- Chart Section -->
        <div class="chart-col">
          <div class="box">
            <h3 class="title is-5">24-Month Trend (Audit / Non-Audit / Non-Chargeable)</h3>
            <div class="chart-container">
              <canvas id="trendChart"></canvas>
            </div>
          </div>
        </div>

        <!-- Monthly Breakdown Table -->
        <div class="table-col">
          <div class="box" style="height: 100%;">
            <h3 class="title is-5">Monthly Breakdown (24 months)</h3>
            <div class="table-container">
              <table class="table is-fullwidth is-striped stats-table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Audit</th>
                    <th>Non-Audit</th>
                    <th>Non-Ch.</th>
                    <th>Total</th>
                    <th>YoY %</th>
                  </tr>
                </thead>
                <tbody>
                  ${stats.months
                    .slice()
                    .reverse()
                    .map(
                      (month) => `
                    <tr>
                      <td>${month.label}</td>
                      <td>${month.auditHours.toFixed(0)}</td>
                      <td>${month.otherHours.toFixed(0)}</td>
                      <td>${month.nonChargeableHours.toFixed(0)}</td>
                      <td><strong>${month.totalHours.toFixed(0)}</strong></td>
                      <td>
                        ${
                          month.yoyChange !== null
                            ? `<span class="${month.yoyChange >= 0 ? 'has-text-success' : 'has-text-danger'}">
                                ${month.yoyChange > 0 ? '+' : ''}${month.yoyChange}%
                              </span>`
                            : '—'
                        }
                      </td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    elements.statsPanel.innerHTML = html;

    // Render chart after DOM is updated
    setTimeout(() => renderOverallChart(stats), 0);
  }

  /**
   * Render statistics panel (for individual client)
   */
  function renderStats(data) {
    const { client, stats } = data;

    const html = `
      <!-- Summary Cards -->
      <div class="columns">
        <div class="column">
          <div class="box has-text-centered summary-card">
            <p class="heading">Total Hours (last 12 months)</p>
            <p class="summary-card-main">${stats.totalHours.toFixed(1)}h</p>
            <div class="summary-card-sub">
              <span class="summary-pill">
                <span class="summary-pill-label">Prev 12M</span>
                <span>${stats.previousTotalHours.toFixed(1)}h</span>
              </span>
            </div>
          </div>
        </div>
        <div class="column">
          <div class="box has-text-centered summary-card">
            <p class="heading">Avg Hours per Month</p>
            <p class="summary-card-main">${stats.averageHours.toFixed(1)}h</p>
            <div class="summary-card-sub">
              <span class="summary-pill">
                <span class="summary-pill-label">Prev 12M avg</span>
                <span>${stats.previousAverageHours.toFixed(1)}h</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Chart and Table Side by Side -->
      <div class="chart-table-row">
        <!-- Chart Section -->
        <div class="chart-col">
          <div class="box">
            <h3 class="title is-5">${client.name} - 24-Month Trend</h3>
            <div class="chart-container">
              <canvas id="trendChart"></canvas>
            </div>
          </div>
        </div>

        <!-- Monthly Breakdown Table -->
        <div class="table-col">
          <div class="box" style="height: 100%;">
            <h3 class="title is-5">Monthly Breakdown (24 months)</h3>
            <div class="table-container">
              <table class="table is-fullwidth is-striped stats-table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Hours</th>
                    <th>YoY %</th>
                  </tr>
                </thead>
                <tbody>
                  ${stats.months
                    .slice()
                    .reverse()
                    .map(
                      (month) => `
                    <tr>
                      <td>${month.label}</td>
                      <td>${month.hours.toFixed(2)}</td>
                      <td>
                        ${
                          month.yoyChange !== null
                            ? `<span class="${month.yoyChange >= 0 ? 'has-text-success' : 'has-text-danger'}">
                                ${month.yoyChange > 0 ? '+' : ''}${month.yoyChange}%
                              </span>`
                            : '—'
                        }
                      </td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

    `;

    elements.statsPanel.innerHTML = html;

    // Render chart after DOM is updated
    setTimeout(() => renderChart(stats), 0);
  }

  /**
   * Render overall chart (Audit / Non-Audit / Non-Chargeable stacked bar chart)
   */
  function renderOverallChart(stats) {
    const canvas = document.getElementById('trendChart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');

    // Destroy existing chart if exists
    if (state.chart) {
      state.chart.destroy();
    }

    const labels = stats.months.map((m) => m.label);
    const auditHours = stats.months.map((m) => m.auditHours);
    const nonAuditHours = stats.months.map((m) => m.otherHours);
    const nonChargeableHours = stats.months.map((m) => m.nonChargeableHours);

    state.chart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Audit',
            data: auditHours,
            backgroundColor: 'rgba(76, 175, 80, 0.7)',
            borderColor: 'rgb(76, 175, 80)',
            borderWidth: 1,
          },
          {
            label: 'Non-Audit',
            data: nonAuditHours,
            backgroundColor: 'rgba(33, 150, 243, 0.7)',
            borderColor: 'rgb(33, 150, 243)',
            borderWidth: 1,
          },
          {
            label: 'Non-Chargeable',
            data: nonChargeableHours,
            backgroundColor: 'rgba(233, 30, 99, 0.7)',
            borderColor: 'rgb(233, 30, 99)',
            borderWidth: 1,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'top',
          },
          tooltip: {
            mode: 'index',
            intersect: false,
            callbacks: {
              label: function (context) {
                let label = context.dataset.label || '';
                if (label) {
                  label += ': ';
                }
                if (context.parsed.y !== null) {
                  label += context.parsed.y.toFixed(0) + ' hours';
                }
                return label;
              },
              footer: function (tooltipItems) {
                let total = 0;
                tooltipItems.forEach((item) => {
                  total += item.parsed.y;
                });
                return 'Total: ' + total.toFixed(0) + ' hours';
              },
            },
          },
        },
        scales: {
          x: {
            stacked: true,
            title: {
              display: true,
              text: 'Month',
            },
          },
          y: {
            stacked: true,
            beginAtZero: true,
            title: {
              display: true,
              text: 'Hours',
            },
          },
        },
      },
    });
  }

  /**
   * Render Chart.js line chart (for individual client)
   */
  function renderChart(stats) {
    const canvas = document.getElementById('trendChart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');

    // Destroy existing chart if exists
    if (state.chart) {
      state.chart.destroy();
    }

    // Split into current year (last 12 months) and previous year (first 12 months)
    const last12Months = stats.months.slice(-12);
    const first12Months = stats.months.slice(0, 12);

    const labels = last12Months.map((m) => m.label);
    const currentYearHours = last12Months.map((m) => m.hours);
    const previousYearHours = first12Months.map((m) => m.hours);
    const averageHours = stats.averageHours;

    state.chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Current Year',
            data: currentYearHours,
            borderColor: 'rgb(75, 192, 192)',
            backgroundColor: 'rgba(75, 192, 192, 0.2)',
            fill: true,
            tension: 0.3,
          },
          {
            label: 'Previous Year',
            data: previousYearHours,
            borderColor: 'rgba(120, 120, 120, 0.65)',
            backgroundColor: 'transparent',
            fill: false,
            tension: 0.3,
            borderDash: [3, 3],
            borderWidth: 2,
          },
          {
            label: 'Average',
            data: Array(labels.length).fill(averageHours),
            borderColor: 'rgb(255, 99, 132)',
            backgroundColor: 'transparent',
            borderDash: [5, 5],
            borderWidth: 2,
            pointRadius: 0,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'top',
          },
          tooltip: {
            mode: 'index',
            intersect: false,
            callbacks: {
              label: function (context) {
                let label = context.dataset.label || '';
                if (label) {
                  label += ': ';
                }
                if (context.parsed.y !== null) {
                  label += context.parsed.y.toFixed(2) + ' hours';
                }
                return label;
              },
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: 'Hours',
            },
          },
          x: {
            title: {
              display: true,
              text: 'Month',
            },
          },
        },
      },
    });
  }

  /**
   * Setup event listeners
   */
  function setupEventListeners() {
    // Client search
    if (elements.clientSearch) {
      elements.clientSearch.addEventListener('input', (e) => {
        updateClientList(e.target.value);
      });
    }

    // Toggle zero clients
    if (elements.toggleZeroBtn) {
      elements.toggleZeroBtn.addEventListener('click', toggleZeroClients);
    }

    // Sort order
    if (elements.sortSelect) {
      elements.sortSelect.addEventListener('change', (e) => {
        changeSortOrder(e.target.value);
      });
    }

    // Client selection (event delegation)
    if (elements.clientList) {
      elements.clientList.addEventListener('click', (e) => {
        const clientItem = e.target.closest('.client-item');
        if (clientItem) {
          const clientId = clientItem.dataset.clientId;
          selectClient(clientId);
        }
      });
    }
  }

  /**
   * Show error message
   */
  function showError(message) {
    elements.statsPanel.innerHTML = `
      <div class="empty-state">
        <p class="has-text-danger">${message}</p>
      </div>
    `;
  }

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
